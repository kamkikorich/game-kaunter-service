import { describe, it, expect } from 'vitest';
import { STAFF_MOMENTS, staffMomentFor } from '../src/community/staffMoments';
import { STAFF_ROSTER } from '../src/data/roster';

describe('Staff moments', () => {
  it('has one bilingual fictional moment for every one of the 17 staff', () => {
    const rosterIds = STAFF_ROSTER.map((s) => s.id).sort();
    expect(Object.keys(STAFF_MOMENTS).sort()).toEqual(rosterIds);
    for (const id of rosterIds) {
      const moment = STAFF_MOMENTS[id];
      expect(moment.ms.trim().length).toBeGreaterThan(20);
      expect(moment.en.trim().length).toBeGreaterThan(20);
    }
  });

  it('unlocks only with shared experience or a repeated duty bond', () => {
    expect(staffMomentFor('staff_diana', { xp: 0, bonds: {} })).toBeNull();
    expect(staffMomentFor('staff_diana', { xp: 79, bonds: { staff_farhan: 1 } })).toBeNull();
    expect(staffMomentFor('staff_diana', { xp: 80, bonds: {} })?.id).toBe('staff_diana');
    expect(staffMomentFor('staff_diana', { xp: 0, bonds: { staff_farhan: 2 } })?.id).toBe('staff_diana');
    expect(staffMomentFor('unknown', { xp: 999, bonds: {} })).toBeNull();
  });
});
