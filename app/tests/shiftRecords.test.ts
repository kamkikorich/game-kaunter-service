import { describe, expect, it } from 'vitest';
import { SHIFT_DIFFICULTIES, type ShiftResult } from '../src/game/ShiftGame';
import {
  SHIFT_RECORDS_KEY,
  isBetterShiftRecord,
  parseShiftRecords,
  readShiftRecords,
  saveShiftRecords,
  serializeShiftRecords,
  shiftRecordFromResult,
  type ShiftRecord,
  type ShiftRecordTable,
  type StorageLike,
} from '../src/game/shiftRecords';

function result(overrides: Partial<ShiftResult> = {}): ShiftResult {
  return {
    served: 10,
    targetServed: 9,
    passed: true,
    stars: 3,
    rotationsUsed: 2,
    avgWaitSeconds: 41,
    maxWaitSeconds: 70,
    minCounterEnergy: 49,
    energyRequired: 35,
    elapsedSeconds: 120,
    activeRemaining: 10,
    walkouts: 0,
    walkoutsAllowed: 2,
    score: { servePoints: 1000, moodBonus: 500, walkoutPenalty: 0, priorityNeedAdjustment: 0, serviceSkillBonus: 0, total: 1500 },
    medals: [],
    momentsAnswered: 0,
    momentsBest: 0,
    debrief: [],
    ...overrides,
  };
}

const FIXED_DATE = '2026-12-20T00:00:00.000Z';

function record(overrides: Partial<ShiftRecord> = {}): ShiftRecord {
  return {
    difficulty: 'standard',
    stars: 3,
    served: 10,
    targetServed: 9,
    minCounterEnergy: 49,
    avgWaitSeconds: 41,
    rotationsUsed: 2,
    score: 1500,
    walkouts: 0,
    passed: true,
    achievedAt: FIXED_DATE,
    ...overrides,
  };
}

class MemoryStorage implements StorageLike {
  private data = new Map<string, string>();
  public writes = 0;
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.writes += 1;
    this.data.set(key, value);
  }
}

describe('shift local records', () => {
  it('builds a record only from a passed shift', () => {
    const built = shiftRecordFromResult('standard', result(), FIXED_DATE);
    expect(built).toEqual(record());
    expect(built?.achievedAt).toBe(FIXED_DATE);
    expect(shiftRecordFromResult('standard', result({ passed: false, stars: 0 }), FIXED_DATE)).toBeNull();
    expect(shiftRecordFromResult('standard', result({ stars: 0 }), FIXED_DATE)).toBeNull();
  });

  it('ranks records by stars, minimum energy, wait and served', () => {
    expect(isBetterShiftRecord(record(), undefined)).toBe(true);
    expect(isBetterShiftRecord(record({ stars: 2 }), record({ stars: 3 }))).toBe(false);
    expect(isBetterShiftRecord(record({ stars: 3 }), record({ stars: 2 }))).toBe(true);
    expect(isBetterShiftRecord(record({ minCounterEnergy: 50 }), record({ minCounterEnergy: 49 }))).toBe(true);
    expect(isBetterShiftRecord(record({ minCounterEnergy: 48 }), record({ minCounterEnergy: 49 }))).toBe(false);
    expect(isBetterShiftRecord(record({ avgWaitSeconds: 40 }), record({ avgWaitSeconds: 41 }))).toBe(true);
    expect(isBetterShiftRecord(record({ avgWaitSeconds: 42 }), record({ avgWaitSeconds: 41 }))).toBe(false);
    expect(isBetterShiftRecord(record({ avgWaitSeconds: 41 }), record({ avgWaitSeconds: null }))).toBe(true);
    expect(isBetterShiftRecord(record({ avgWaitSeconds: null }), record({ avgWaitSeconds: 41 }))).toBe(false);
    expect(isBetterShiftRecord(record({ served: 11 }), record({ served: 10 }))).toBe(true);
  });

  it('parses valid tables and ignores malformed JSON, unknown difficulties and bad entries', () => {
    expect(parseShiftRecords(null)).toEqual({});
    expect(parseShiftRecords('not json')).toEqual({});
    expect(parseShiftRecords('[]')).toEqual({});
    const good: ShiftRecordTable = { standard: record() };
    expect(parseShiftRecords(serializeShiftRecords(good))).toEqual(good);
    const mixed = JSON.stringify({
      standard: record(),
      peak: { ...record({ difficulty: 'peak' }), stars: 4 },
      practice: { ...record({ difficulty: 'practice' }), passed: false },
      unknown: record({ difficulty: 'standard' }),
    });
    expect(parseShiftRecords(mixed)).toEqual({ standard: record() });
    expect(parseShiftRecords(JSON.stringify({ standard: { ...record(), minCounterEnergy: 101 } }))).toEqual({});
    expect(parseShiftRecords(JSON.stringify({ standard: { ...record(), avgWaitSeconds: '41' } }))).toEqual({});
  });

  it('round-trips through storage and survives storage failures', () => {
    const storage = new MemoryStorage();
    expect(readShiftRecords(storage)).toEqual({});
    const table: ShiftRecordTable = { standard: record(), practice: record({ difficulty: 'practice', targetServed: 8, stars: 2 }) };
    expect(saveShiftRecords(table, storage)).toBe(true);
    expect(storage.writes).toBe(1);
    expect(readShiftRecords(storage)).toEqual(table);
    expect(parseShiftRecords(storage.getItem(SHIFT_RECORDS_KEY))).toEqual(table);
    const failing: StorageLike = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(readShiftRecords(failing)).toEqual({});
    expect(saveShiftRecords(table, failing)).toBe(false);
    expect(readShiftRecords(null)).toEqual({});
    expect(saveShiftRecords(table, undefined)).toBe(false);
    expect(parseShiftRecords(storage.getItem(SHIFT_RECORDS_KEY))).toHaveProperty('standard');
    expect(SHIFT_DIFFICULTIES.map((d) => d.id)).toContain('standard');
  });
});
