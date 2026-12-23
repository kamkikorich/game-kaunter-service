// Fair counter-duty rotation for the Shift game. Pure logic (no DOM, no Three.js).
// Every shift attempt is one counter session; sessions alternate morning / afternoon.
// One officer (Kaunter 1) and one clerk (Kaunter 2) are picked from the eligible pools:
// the person with the fewest completed sessions goes first, then whoever served longest ago.
// Each day one officer and one clerk are on leave (rotating through the pool); they skip
// that day and return to the counter pool the next day.

export type DutySession = 'morning' | 'afternoon';
export type DutyMood = 'leave' | 'tired' | 'ready';

export const ROTATION_KEY = 'perkeso-keningau.counter-rotation.v1';

export const DUTY_SESSION_LABEL: Record<DutySession, { ms: string; en: string }> = {
  morning: { ms: 'Sesi pagi', en: 'Morning session' },
  afternoon: { ms: 'Sesi petang', en: 'Afternoon session' },
};

export interface DutyPoolItem {
  readonly id: string;
}

export interface RotationState {
  /** Completed counter sessions per staff id. */
  served: Record<string, number>;
  /** Slot number of the staff member's last counter session. */
  last: Record<string, number>;
  /** Next session slot; 0 = morning of day 1, 1 = afternoon of day 1, 2 = morning of day 2… */
  next: number;
}

export interface DutyPair {
  slot: number;
  day: number;
  session: DutySession;
  officerId: string;
  clerkId: string;
  leaveOfficerId: string;
  leaveClerkId: string;
  /** True on Hari Bertemu Pelanggan (first Thursday of the month): manager + unit head serve. */
  hbp: boolean;
}

export interface DutyOptions {
  /**
   * Slot numbers that fall on Hari Bertemu Pelanggan (first Thursday of the month): the manager
   * takes the morning counter session, the enforcement unit head the afternoon session.
   */
  hbpSlots?: readonly number[];
  managerId?: string;
  unitHeadId?: string;
}

/** PERKESO Hari Bertemu Pelanggan: the first Thursday of every month. */
export function isHariBertemuPelanggan(date: Date): boolean {
  return date.getDay() === 4 && date.getDate() <= 7;
}

/** The next HBP date on or after `from` (local calendar). */
export function nextHariBertemuPelanggan(from: Date): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i < 62; i++) {
    if (isHariBertemuPelanggan(d)) return d;
    d.setDate(d.getDate() + 1);
  }
  return d;
}

export function emptyRotation(): RotationState {
  return { served: {}, last: {}, next: 0 };
}

function nonNegativeInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

function sanitizeCounterMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== 'object') return out;
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (id.length > 40 || typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    out[id] = Math.max(0, Math.min(1_000_000, Math.floor(raw)));
  }
  return out;
}

export function restoreRotation(raw: string | null): RotationState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw || '{}') ?? {};
  } catch {
    return emptyRotation();
  }
  if (!parsed || typeof parsed !== 'object') return emptyRotation();
  const data = parsed as Record<string, unknown>;
  return {
    served: sanitizeCounterMap(data.served),
    last: sanitizeCounterMap(data.last),
    next: Math.min(1_000_000, nonNegativeInt(data.next)),
  };
}

export function readRotation(storage: Storage | null): RotationState {
  try {
    return restoreRotation(storage?.getItem(ROTATION_KEY) ?? null);
  } catch {
    return emptyRotation();
  }
}

export function saveRotation(storage: Storage | null, state: RotationState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ROTATION_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function sessionFor(slot: number): DutySession {
  return slot % 2 === 0 ? 'morning' : 'afternoon';
}

export function dayFor(slot: number): number {
  return Math.floor(slot / 2);
}

/** Daily leave rotates through each pool so every member gets the same number of leave days. */
export function onLeaveForDay(pool: readonly DutyPoolItem[], day: number): string {
  if (pool.length < 2) return '';
  return pool[((day % pool.length) + pool.length) % pool.length].id;
}

function pickFair(pool: readonly DutyPoolItem[], state: RotationState, skipId: string): string {
  let best = '';
  let bestServed = Number.POSITIVE_INFINITY;
  let bestLast = Number.POSITIVE_INFINITY;
  for (const item of pool) {
    if (item.id === skipId) continue;
    const served = state.served[item.id] ?? 0;
    const last = state.last[item.id] ?? -1;
    if (served < bestServed || (served === bestServed && last < bestLast)) {
      best = item.id;
      bestServed = served;
      bestLast = last;
    }
  }
  if (best) return best;
  // Degenerate pool (one member): fall back to that member rather than failing the shift.
  return pool[0]?.id ?? '';
}

/** The next fair officer + clerk pair, without changing the ledger. */
export function peekDutyPair(
  state: RotationState,
  officers: readonly DutyPoolItem[],
  clerks: readonly DutyPoolItem[],
  options: DutyOptions = {},
): DutyPair {
  const slot = nonNegativeInt(state.next);
  const day = dayFor(slot);
  const session = sessionFor(slot);
  const leaveOfficerId = onLeaveForDay(officers, day);
  const leaveClerkId = onLeaveForDay(clerks, day);
  const hbp = Boolean(options.hbpSlots?.includes(slot) && options.managerId && options.unitHeadId);
  // Hari Bertemu Pelanggan: the manager takes the morning counter session, the enforcement
  // unit head the afternoon session; regular officers are not rotated that day.
  const officerId = hbp
    ? (session === 'morning' ? options.managerId! : options.unitHeadId!)
    : pickFair(officers, state, leaveOfficerId);
  return {
    slot,
    day,
    session,
    officerId,
    clerkId: pickFair(clerks, state, leaveClerkId),
    leaveOfficerId,
    leaveClerkId,
    hbp,
  };
}

/** Record a completed session and advance to the next slot. */
export function advanceDutyPair(state: RotationState, pair: DutyPair): RotationState {
  const served = { ...state.served };
  const last = { ...state.last };
  for (const id of [pair.officerId, pair.clerkId]) {
    served[id] = (served[id] ?? 0) + 1;
    last[id] = pair.slot;
  }
  return { served, last, next: pair.slot + 1 };
}

/** Look ahead without mutating the saved ledger (used for the on-screen schedule). */
export function upcomingSessions(
  state: RotationState,
  officers: readonly DutyPoolItem[],
  clerks: readonly DutyPoolItem[],
  count = 2,
  options: DutyOptions = {},
): DutyPair[] {
  const out: DutyPair[] = [];
  let current = state;
  for (let i = 0; i < count; i++) {
    const pair = peekDutyPair(current, officers, clerks, options);
    out.push(pair);
    current = advanceDutyPair(current, pair);
  }
  return out;
}

export function dutyCount(state: RotationState, id: string): number {
  return state.served[id] ?? 0;
}

/** Visual mood for a staff member: on leave today, tired after a recent counter turn, or ready. */
export function dutyMood(state: RotationState, id: string, pool: readonly DutyPoolItem[]): DutyMood {
  const slot = nonNegativeInt(state.next);
  const day = dayFor(slot);
  if (pool.length > 1 && onLeaveForDay(pool, day) === id) return 'leave';
  const last = state.last[id];
  if (last !== undefined && slot - last <= 2) return 'tired';
  return 'ready';
}
