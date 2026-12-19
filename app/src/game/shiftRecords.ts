/**
 * Local best-record helpers for the Shift Challenge.
 *
 * Records contain only synthetic game scores and are stored in the browser's localStorage.
 * This module has no DOM/flavour dependencies beyond the optional StorageLike interface, so
 * parsing and ranking can be unit-tested without a browser.
 */
import { SHIFT_DIFFICULTIES, type ShiftDifficultyId, type ShiftResult } from './ShiftGame';

// v2: records gained a score/walkouts shape when the patience-scoring rules were added;
// v1 entries are intentionally not migrated (prototype-local, synthetic scores only).
export const SHIFT_RECORDS_KEY = 'perkeso-keningau.shift.records.v2';

export interface ShiftRecord {
  difficulty: ShiftDifficultyId;
  stars: number;
  served: number;
  targetServed: number;
  minCounterEnergy: number;
  avgWaitSeconds: number | null;
  rotationsUsed: number;
  score: number;
  walkouts: number;
  passed: true;
  achievedAt: string;
}

export type ShiftRecordTable = Partial<Record<ShiftDifficultyId, ShiftRecord>>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const DIFFICULTY_IDS = SHIFT_DIFFICULTIES.map((d) => d.id);

/** Only passed runs (which always have at least one star) become records. */
export function shiftRecordFromResult(
  difficulty: ShiftDifficultyId,
  result: ShiftResult,
  achievedAt: string = new Date().toISOString(),
): ShiftRecord | null {
  if (!result.passed || result.stars < 1) return null;
  return {
    difficulty,
    stars: result.stars,
    served: result.served,
    targetServed: result.targetServed,
    minCounterEnergy: result.minCounterEnergy,
    avgWaitSeconds: result.avgWaitSeconds,
    rotationsUsed: result.rotationsUsed,
    score: result.score.total,
    walkouts: result.walkouts,
    passed: true,
    achievedAt,
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRecordFor(value: unknown, difficulty: ShiftDifficultyId): value is ShiftRecord {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.difficulty !== difficulty || candidate.passed !== true) return false;
  if (!Number.isInteger(candidate.stars) || (candidate.stars as number) < 1 || (candidate.stars as number) > 3) return false;
  if (!Number.isInteger(candidate.served) || (candidate.served as number) < 0) return false;
  if (!Number.isInteger(candidate.targetServed) || (candidate.targetServed as number) <= 0) return false;
  if (!isFiniteNumber(candidate.minCounterEnergy) || candidate.minCounterEnergy < 0 || candidate.minCounterEnergy > 100) return false;
  if (candidate.avgWaitSeconds !== null && (!isFiniteNumber(candidate.avgWaitSeconds) || candidate.avgWaitSeconds < 0)) return false;
  if (!Number.isInteger(candidate.rotationsUsed) || (candidate.rotationsUsed as number) < 0) return false;
  if (!isFiniteNumber(candidate.score)) return false;
  if (!Number.isInteger(candidate.walkouts) || (candidate.walkouts as number) < 0) return false;
  if (typeof candidate.achievedAt !== 'string') return false;
  return true;
}

/** Parse raw JSON defensively; invalid or unknown entries are ignored. */
export function parseShiftRecords(raw: string | null): ShiftRecordTable {
  const table: ShiftRecordTable = {};
  if (!raw) return table;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return table;
  }
  if (!parsed || typeof parsed !== 'object') return table;
  for (const id of DIFFICULTY_IDS) {
    const value = (parsed as Record<string, unknown>)[id];
    if (isRecordFor(value, id)) table[id] = value;
  }
  return table;
}

export function serializeShiftRecords(records: ShiftRecordTable): string {
  const safe: ShiftRecordTable = {};
  for (const id of DIFFICULTY_IDS) {
    if (records[id]) safe[id] = records[id];
  }
  return JSON.stringify(safe);
}

/** Ranking: stars, then score, then whole-shift minimum energy, then average wait (lower is better), then served. */
export function isBetterShiftRecord(candidate: ShiftRecord, existing: ShiftRecord | undefined): boolean {
  if (!existing) return true;
  if (candidate.stars !== existing.stars) return candidate.stars > existing.stars;
  if (candidate.score !== existing.score) return candidate.score > existing.score;
  if (candidate.minCounterEnergy !== existing.minCounterEnergy) {
    return candidate.minCounterEnergy > existing.minCounterEnergy;
  }
  const candidateWait = candidate.avgWaitSeconds ?? Number.POSITIVE_INFINITY;
  const existingWait = existing.avgWaitSeconds ?? Number.POSITIVE_INFINITY;
  if (candidateWait !== existingWait) return candidateWait < existingWait;
  return candidate.served > existing.served;
}

export function readShiftRecords(storage: StorageLike | null | undefined): ShiftRecordTable {
  if (!storage) return {};
  try {
    return parseShiftRecords(storage.getItem(SHIFT_RECORDS_KEY));
  } catch {
    return {};
  }
}

export function saveShiftRecords(records: ShiftRecordTable, storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SHIFT_RECORDS_KEY, serializeShiftRecords(records));
    return true;
  } catch {
    return false;
  }
}
