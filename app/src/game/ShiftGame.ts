/**
 * ShiftGame — the small, synthetic gameplay layer over the isolated queue simulation.
 *
 * A two-minute shift: keep both counters staffed (one officer + one clerk), serve the target number
 * of guests, and rotate tired counter staff before fatigue slows service. All rules, names and
 * numbers are invented for the fictional training prototype and must not be read as PERKESO policy.
 */
import type { CounterRole, CounterSnapshot, QueueSimulation, QueueSnapshot } from '../sim/queue';

export interface ShiftEligibleStaff {
  id: string;
  name: string;
  shortName: string;
  role: string;
  badge: string;
}

export interface ShiftGameConfig {
  durationSeconds: number;
  targetServed: number;
  maxRotations: number;
  staminaMax: number;
  counterDrainPerSecond: number;
  offCounterRecoveryPerSecond: number;
  /** Below this stamina, service pace softens. */
  fatigueSoftAt: number;
  fatigueSoftPace: number;
  /** Below this stamina, service pace softens further. */
  fatigueHardAt: number;
  fatigueHardPace: number;
  /** Pass requires the lowest energy recorded by any counter staff member during the shift to be at least this value. */
  minEnergyToPass: number;
  /** "Calm" star thresholds shown on the result screen. */
  calmWaitTarget: number;
  calmEnergyTarget: number;
}

export const SHIFT_GAME_CONFIG: ShiftGameConfig = {
  durationSeconds: 120,
  // Tuned against the 'shift' scenario; see tests/shift.test.ts for the live simulation checks.
  targetServed: 9,
  maxRotations: 3,
  staminaMax: 100,
  counterDrainPerSecond: 0.85,
  offCounterRecoveryPerSecond: 1.5,
  fatigueSoftAt: 45,
  fatigueSoftPace: 1.12,
  fatigueHardAt: 20,
  fatigueHardPace: 1.28,
  minEnergyToPass: 35,
  calmWaitTarget: 45,
  calmEnergyTarget: 45,
};

export type ShiftDifficultyId = 'practice' | 'standard' | 'peak';

export interface ShiftDifficultyDefinition {
  id: ShiftDifficultyId;
  label: string;
  /** One-line summary derived from the config values at display time. */
  config: ShiftGameConfig;
}

/**
 * Three synthetic difficulty presets. They share the same shift scenario, drain/recovery and
 * fatigue rules; they differ in guest target, minimum-energy requirements and rotation budget.
 * They are gameplay tuning, not HR policy.
 */
export const SHIFT_DIFFICULTIES: readonly ShiftDifficultyDefinition[] = [
  {
    id: 'practice',
    label: 'Latihan',
    config: {
      ...SHIFT_GAME_CONFIG,
      targetServed: 8,
      minEnergyToPass: 30,
      calmWaitTarget: 50,
      calmEnergyTarget: 40,
    },
  },
  {
    id: 'standard',
    label: 'Piawai',
    config: { ...SHIFT_GAME_CONFIG },
  },
  {
    id: 'peak',
    label: 'Puncak',
    config: {
      ...SHIFT_GAME_CONFIG,
      targetServed: 10,
      minEnergyToPass: 40,
      maxRotations: 2,
      calmWaitTarget: 45,
      calmEnergyTarget: 45,
    },
  },
];

export function shiftDifficulty(id: string): ShiftDifficultyDefinition {
  return SHIFT_DIFFICULTIES.find((d) => d.id === id) ?? SHIFT_DIFFICULTIES.find((d) => d.id === 'standard')!;
}

export type ShiftPhase = 'briefing' | 'running' | 'ended';
export type ShiftFatigue = 'fresh' | 'tired' | 'exhausted';

export interface ShiftStaffStatus {
  id: string;
  stamina: number;
  atCounter: boolean;
  counterId: string | null;
}

export interface ShiftCounterView {
  id: string;
  label: string;
  role: CounterRole;
  staffId: string;
  staffName: string;
  stamina: number;
  pace: number;
  fatigue: ShiftFatigue;
  phase: string;
  ticketNumber: string | null;
  served: number;
  /** Eligible relief staff for this counter, excluding its current occupant. */
  options: ShiftEligibleStaff[];
}

export interface ShiftResult {
  served: number;
  targetServed: number;
  passed: boolean;
  stars: number;
  rotationsUsed: number;
  avgWaitSeconds: number | null;
  maxWaitSeconds: number | null;
  /** Lowest stamina recorded by any counter staff member while the shift was running. */
  minCounterEnergy: number;
  energyRequired: number;
  elapsedSeconds: number;
  activeRemaining: number;
}

export interface ShiftState {
  phase: ShiftPhase;
  elapsedSeconds: number;
  remainingSeconds: number;
  durationSeconds: number;
  rotationsLeft: number;
  rotationsUsed: number;
  targetServed: number;
  served: number;
  waiting: number;
  avgWaitSeconds: number | null;
  /** Lowest stamina recorded by any counter staff member so far in this shift. */
  minCounterEnergy: number;
  counters: ShiftCounterView[];
  staff: ShiftStaffStatus[];
  result: ShiftResult | null;
}

export interface ShiftRotationResult {
  ok: boolean;
  message: string;
}

interface EligibilityMap {
  officer: ShiftEligibleStaff[];
  clerk: ShiftEligibleStaff[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class ShiftGame {
  readonly sim: QueueSimulation;
  readonly config: ShiftGameConfig;
  private readonly eligible: EligibilityMap;
  private readonly stamina = new Map<string, number>();
  private phaseValue: ShiftPhase = 'briefing';
  private elapsed = 0;
  private rotationsUsed = 0;
  private minCounterEnergy = 0;
  private resultValue: ShiftResult | null = null;

  constructor(sim: QueueSimulation, eligible: EligibilityMap, config: ShiftGameConfig = SHIFT_GAME_CONFIG) {
    this.sim = sim;
    this.eligible = {
      officer: eligible.officer.map((s) => ({ ...s })),
      clerk: eligible.clerk.map((s) => ({ ...s })),
    };
    this.config = { ...config };
    this.minCounterEnergy = this.config.staminaMax;
    if (this.eligible.officer.length === 0 || this.eligible.clerk.length === 0) {
      throw new Error('Shift game needs at least one eligible officer and one eligible clerk');
    }
    const ids = this.allEligible().map((s) => s.id);
    if (new Set(ids).size !== ids.length) throw new Error('Eligible counter staff IDs must be distinct');
    // The starting pair must be members of their respective relief pools.
    for (const c of sim.getSnapshot().counters) {
      if (!this.findEligible(c.role, c.staffId)) {
        throw new Error(`Shift game starting counter staff ${c.staffId} is not in the ${c.role} relief pool`);
      }
    }
    for (const s of this.allEligible()) this.stamina.set(s.id, this.config.staminaMax);
  }

  get phase(): ShiftPhase {
    return this.phaseValue;
  }

  get elapsedSeconds(): number {
    return this.elapsed;
  }

  get rotationsLeft(): number {
    return Math.max(0, this.config.maxRotations - this.rotationsUsed);
  }

  private allEligible(): ShiftEligibleStaff[] {
    return [...this.eligible.officer, ...this.eligible.clerk];
  }

  private findEligible(role: CounterRole, id: string): ShiftEligibleStaff | undefined {
    return this.eligible[role].find((s) => s.id === id);
  }

  private staffOf(snap: QueueSnapshot, counterId: string): CounterSnapshot {
    const c = snap.counters.find((x) => x.id === counterId);
    if (!c) throw new Error(`Unknown counter: ${counterId}`);
    return c;
  }

  private fatigueFor(stamina: number): ShiftFatigue {
    if (stamina < this.config.fatigueHardAt) return 'exhausted';
    if (stamina < this.config.fatigueSoftAt) return 'tired';
    return 'fresh';
  }

  private paceFor(stamina: number): number {
    if (stamina < this.config.fatigueHardAt) return this.config.fatigueHardPace;
    if (stamina < this.config.fatigueSoftAt) return this.config.fatigueSoftPace;
    return 1;
  }

  private currentStamina(id: string): number {
    return this.stamina.get(id) ?? this.config.staminaMax;
  }

  /** Track the lowest energy any counter staff member has reached while on a counter. */
  private observeCounterEnergy(snap: QueueSnapshot): void {
    for (const c of snap.counters) {
      const value = this.currentStamina(c.staffId);
      if (value < this.minCounterEnergy) this.minCounterEnergy = value;
    }
  }

  private applyPaces(): void {
    const snap = this.sim.getSnapshot();
    for (const c of snap.counters) {
      this.sim.setCounterServiceMultiplier(c.id, this.paceFor(this.currentStamina(c.staffId)));
    }
  }

  /** Start (or restart) a fresh shift. Resets the attached simulation to t=0. */
  start(): void {
    this.sim.reset();
    for (const s of this.allEligible()) this.stamina.set(s.id, this.config.staminaMax);
    this.elapsed = 0;
    this.rotationsUsed = 0;
    this.minCounterEnergy = this.config.staminaMax;
    this.resultValue = null;
    this.phaseValue = 'running';
    this.applyPaces();
  }

  /**
   * Advance the shift and its simulation. Only does anything while running. The simulation never
   * advances past the shift duration, so the result snapshot is taken at the final shift moment.
   */
  tick(deltaSeconds: number): void {
    if (this.phaseValue !== 'running' || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    // Apply current fatigue to tickets called during this interval.
    this.applyPaces();
    const remaining = Math.max(0, this.config.durationSeconds - this.elapsed);
    const used = Math.min(deltaSeconds, remaining);
    if (used > 0) this.sim.tick(used);
    this.elapsed = Math.min(this.config.durationSeconds, this.elapsed + used);
    const snap = this.sim.getSnapshot();
    const atCounter = new Map<string, string>();
    for (const c of snap.counters) atCounter.set(c.staffId, c.id);
    for (const s of this.allEligible()) {
      const onCounter = atCounter.has(s.id);
      const rate = onCounter ? -this.config.counterDrainPerSecond : this.config.offCounterRecoveryPerSecond;
      this.stamina.set(s.id, clamp(this.currentStamina(s.id) + rate * used, 0, this.config.staminaMax));
    }
    this.observeCounterEnergy(snap);
    this.applyPaces();
    const everyoneGone = snap.stats.arrivalsComplete && snap.stats.active === 0;
    if (this.elapsed >= this.config.durationSeconds - 1e-6 || everyoneGone) this.finish(snap);
  }

  private finish(snap: QueueSnapshot): void {
    this.phaseValue = 'ended';
    this.observeCounterEnergy(snap);
    const counterEnergy = this.minCounterEnergy;
    const avgWait = snap.stats.avgWaitSeconds;
    const servedEnough = snap.stats.completed >= this.config.targetServed;
    const energyEnough = counterEnergy >= this.config.minEnergyToPass;
    const passed = servedEnough && energyEnough;
    let stars = 0;
    if (passed) {
      stars = 1;
      if (avgWait !== null && avgWait <= this.config.calmWaitTarget) stars += 1;
      if (counterEnergy >= this.config.calmEnergyTarget) stars += 1;
    }
    this.resultValue = {
      served: snap.stats.completed,
      targetServed: this.config.targetServed,
      passed,
      stars,
      rotationsUsed: this.rotationsUsed,
      avgWaitSeconds: avgWait,
      maxWaitSeconds: snap.stats.maxWaitSeconds,
      minCounterEnergy: Math.round(counterEnergy * 10) / 10,
      energyRequired: this.config.minEnergyToPass,
      elapsedSeconds: Math.round(this.elapsed * 10) / 10,
      activeRemaining: snap.stats.active,
    };
  }

  canRotate(counterId: string, staffId: string): ShiftRotationResult {
    if (this.phaseValue !== 'running') return { ok: false, message: 'Syif tidak sedang berjalan.' };
    if (this.rotationsLeft <= 0) return { ok: false, message: 'Had pertukaran untuk syif ini sudah habis.' };
    const snap = this.sim.getSnapshot();
    const counter = snap.counters.find((c) => c.id === counterId);
    if (!counter) return { ok: false, message: 'Kaunter tidak dijumpai.' };
    const candidate = this.findEligible(counter.role, staffId);
    if (!candidate) return { ok: false, message: 'Staf ini tidak layak untuk peranan kaunter tersebut.' };
    if (counter.staffId === staffId) return { ok: false, message: 'Staf ini sudah berada di kaunter tersebut.' };
    if (snap.counters.some((c) => c.id !== counterId && c.staffId === staffId)) {
      return { ok: false, message: 'Staf ini sedang bertugas di kaunter lain.' };
    }
    return { ok: true, message: 'Pertukaran tersedia.' };
  }

  /** Swap the person on a counter, consuming one rotation. Keeps the 1-officer + 1-clerk invariant. */
  rotate(counterId: string, staffId: string): ShiftRotationResult {
    const check = this.canRotate(counterId, staffId);
    if (!check.ok) return check;
    const counter = this.sim.getSnapshot().counters.find((c) => c.id === counterId)!;
    const candidate = this.findEligible(counter.role, staffId)!;
    this.sim.setCounterStaff(counterId, staffId);
    this.rotationsUsed += 1;
    this.applyPaces();
    return { ok: true, message: `${candidate.name} mengambil alih ${counter.label}.` };
  }

  getState(): ShiftState {
    const snap = this.sim.getSnapshot();
    const counters: ShiftCounterView[] = snap.counters.map((c) => {
      const stamina = this.currentStamina(c.staffId);
      const current = this.findEligible(c.role, c.staffId);
      const options = this.eligible[c.role].filter((s) => s.id !== c.staffId);
      return {
        id: c.id,
        label: c.label,
        role: c.role,
        staffId: c.staffId,
        staffName: current?.name ?? c.staffId,
        stamina: Math.round(stamina * 10) / 10,
        pace: this.paceFor(stamina),
        fatigue: this.fatigueFor(stamina),
        phase: c.phase,
        ticketNumber: c.ticketNumber,
        served: c.served,
        options,
      };
    });
    const atCounter = new Map(snap.counters.map((c) => [c.staffId, c.id]));
    return {
      phase: this.phaseValue,
      elapsedSeconds: Math.round(this.elapsed * 10) / 10,
      remainingSeconds: Math.max(0, Math.round((this.config.durationSeconds - this.elapsed) * 10) / 10),
      durationSeconds: this.config.durationSeconds,
      rotationsLeft: this.rotationsLeft,
      rotationsUsed: this.rotationsUsed,
      targetServed: this.config.targetServed,
      served: snap.stats.completed,
      waiting: snap.stats.waiting,
      avgWaitSeconds: snap.stats.avgWaitSeconds,
      minCounterEnergy: Math.round(this.minCounterEnergy * 10) / 10,
      counters,
      staff: this.allEligible().map((s) => ({
        id: s.id,
        stamina: Math.round(this.currentStamina(s.id) * 10) / 10,
        atCounter: atCounter.has(s.id),
        counterId: atCounter.get(s.id) ?? null,
      })),
      result: this.resultValue,
    };
  }
}
