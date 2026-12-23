import { describe, it, expect } from 'vitest';
import {
  advanceDutyPair,
  dayFor,
  dutyCount,
  dutyMood,
  emptyRotation,
  isHariBertemuPelanggan,
  nextHariBertemuPelanggan,
  onLeaveForDay,
  peekDutyPair,
  readRotation,
  restoreRotation,
  ROTATION_KEY,
  saveRotation,
  sessionFor,
  upcomingSessions,
} from '../src/game/counterRotation';

const officers = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'o9'].map((id) => ({ id }));
const clerks = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'].map((id) => ({ id }));

describe('Fair counter-duty rotation', () => {
  it('alternates morning and afternoon sessions and skips the daily leave pair', () => {
    const s0 = emptyRotation();
    const first = peekDutyPair(s0, officers, clerks);
    expect(first.session).toBe('morning');
    expect(first.officerId).toBe('o2'); // o1 is on leave on day 1
    expect(first.clerkId).toBe('c2'); // c1 is on leave on day 1
    const s1 = advanceDutyPair(s0, first);
    expect(s1.next).toBe(1);
    const second = peekDutyPair(s1, officers, clerks);
    expect(second.session).toBe('afternoon');
    expect(second.officerId).not.toBe(first.officerId);
    expect(second.clerkId).not.toBe(first.clerkId);
    const s2 = advanceDutyPair(s1, second);
    expect(peekDutyPair(s2, officers, clerks).session).toBe('morning');
    expect(dayFor(0)).toBe(0);
    expect(dayFor(1)).toBe(0);
    expect(dayFor(2)).toBe(1);
    expect(sessionFor(2)).toBe('morning');
  });

  it('rotates leave fairly through each pool and never assigns someone on leave', () => {
    const seenOfficerLeave = new Set<string>();
    const seenClerkLeave = new Set<string>();
    for (let day = 0; day < 9; day++) {
      const lo = onLeaveForDay(officers, day);
      seenOfficerLeave.add(lo);
      seenClerkLeave.add(onLeaveForDay(clerks, day));
    }
    expect(seenOfficerLeave.size).toBe(9);
    expect(seenClerkLeave.size).toBe(6);

    let state = emptyRotation();
    for (let i = 0; i < 18; i++) {
      const pair = peekDutyPair(state, officers, clerks);
      expect(pair.officerId).not.toBe(pair.leaveOfficerId);
      expect(pair.clerkId).not.toBe(pair.leaveClerkId);
      expect(pair.officerId).not.toBe(pair.clerkId);
      state = advanceDutyPair(state, pair);
    }
    // Fairness after 18 sessions: nobody served more than two turns apart.
    const officerCounts = officers.map((o) => dutyCount(state, o.id));
    const clerkCounts = clerks.map((c) => dutyCount(state, c.id));
    expect(Math.max(...officerCounts) - Math.min(...officerCounts)).toBeLessThanOrEqual(2);
    expect(Math.max(...clerkCounts) - Math.min(...clerkCounts)).toBeLessThanOrEqual(2);
    expect(officerCounts.every((n) => n >= 1)).toBe(true);
    expect(clerkCounts.every((n) => n >= 1)).toBe(true);
  });

  it('reuses the least-served staff first and shows tired/leave/ready moods', () => {
    const state = emptyRotation();
    const pair = peekDutyPair(state, officers, clerks);
    expect(dutyMood(state, pair.officerId, officers)).not.toBe('leave');
    expect(dutyMood(state, pair.leaveOfficerId, officers)).toBe('leave');
    expect(dutyMood(state, 'o9', officers)).toBe('ready');
    const next = advanceDutyPair(state, pair);
    expect(dutyMood(next, pair.officerId, officers)).toBe('tired');
    expect(dutyMood(next, pair.clerkId, clerks)).toBe('tired');
    const upcoming = upcomingSessions(state, officers, clerks, 2);
    expect(upcoming).toHaveLength(2);
    expect(upcoming[0].session).toBe('morning');
    expect(upcoming[1].session).toBe('afternoon');
    expect(state.next).toBe(0); // look-ahead never mutates the ledger
  });

  it('restores malformed ledgers safely and saves around blocked storage', () => {
    const clean = restoreRotation('{bad');
    expect(clean).toEqual(emptyRotation());
    const restored = restoreRotation(JSON.stringify({ served: { o1: 2, o2: -3, bad: 'x' }, last: { o1: 4 }, next: 6 }));
    expect(restored.served).toEqual({ o1: 2, o2: 0 });
    expect(restored.last).toEqual({ o1: 4 });
    expect(restored.next).toBe(6);

    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as unknown as Storage;
    expect(saveRotation(storage, restored)).toBe(true);
    expect(store.has(ROTATION_KEY)).toBe(true);
    expect(readRotation(storage)).toEqual(restored);
    const blocked = { getItem() { throw Error(); }, setItem() { throw Error(); } } as unknown as Storage;
    expect(readRotation(blocked)).toEqual(emptyRotation());
    expect(saveRotation(blocked, restored)).toBe(false);
  });

  it('gives the manager and enforcement unit head the counter on Hari Bertemu Pelanggan', () => {
    // PERKESO Hari Bertemu Pelanggan = first Thursday of each month.
    expect(isHariBertemuPelanggan(new Date(2026, 0, 1))).toBe(true); // Thu 1 Jan 2026
    expect(isHariBertemuPelanggan(new Date(2026, 0, 8))).toBe(false);
    expect(isHariBertemuPelanggan(new Date(2026, 1, 5))).toBe(true); // Thu 5 Feb 2026
    expect(isHariBertemuPelanggan(new Date(2026, 11, 3))).toBe(true); // Thu 3 Dec 2026
    expect(isHariBertemuPelanggan(new Date(2026, 11, 23))).toBe(false); // Wednesday
    const next = nextHariBertemuPelanggan(new Date(2026, 11, 23));
    expect([next.getFullYear(), next.getMonth(), next.getDate(), next.getDay()]).toEqual([2027, 0, 7, 4]);

    const options = { hbpSlots: [0, 1], managerId: 'staff_diana', unitHeadId: 'staff_adrian' };
    const morning = peekDutyPair(emptyRotation(), officers, clerks, options);
    expect(morning.hbp).toBe(true);
    expect(morning.session).toBe('morning');
    expect(morning.officerId).toBe('staff_diana');
    const afterMorning = advanceDutyPair(emptyRotation(), morning);
    const afternoon = peekDutyPair(afterMorning, officers, clerks, options);
    expect(afternoon.hbp).toBe(true);
    expect(afternoon.session).toBe('afternoon');
    expect(afternoon.officerId).toBe('staff_adrian');
    // Clerks still rotate fairly; regular officers keep their turn counts.
    expect(afternoon.clerkId).not.toBe(morning.clerkId);
    expect(afterMorning.served['staff_diana']).toBe(1);
    expect(afterMorning.served['o1'] ?? 0).toBe(0);
    // The next day (slot 2) returns to the regular officer rotation.
    const afterDay = advanceDutyPair(afterMorning, afternoon);
    const nextDay = peekDutyPair(afterDay, officers, clerks, options);
    expect(nextDay.hbp).toBe(false);
    expect(nextDay.officerId).not.toBe('staff_diana');
    expect(nextDay.officerId).not.toBe('staff_adrian');
    // Outside HBP the manager/unit head are never picked.
    const normal = upcomingSessions(emptyRotation(), officers, clerks, 4);
    expect(normal.every((p) => !p.hbp)).toBe(true);
    expect(normal.every((p) => p.officerId !== 'staff_diana' && p.officerId !== 'staff_adrian')).toBe(true);
  });
});
