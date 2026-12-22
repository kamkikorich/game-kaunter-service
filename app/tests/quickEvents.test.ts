import { describe, expect, it } from 'vitest';
import { careerRank, QuickEvents, type QuickTask } from '../src/game/quickEvents';

function solution(t: QuickTask): number[] {
  return t.kind === 'twins'
    ? t.keys.map((_, i) => i).filter(i => t.keys.indexOf(t.keys[i]) !== t.keys.lastIndexOf(t.keys[i]))
    : t.sequence.map(n => t.keys.indexOf(n));
}

function solve(q: QuickEvents) {
  const t = q.snapshot()!;
  return solution(t).map(i => q.tap(t.slot, i)).at(-1);
}

describe('quick challenges', () => {
  it('cycles three different solvable puzzles and awards each perfect streak once', () => {
    for (let seed = 0; seed < 30; seed++) {
      const q = new QuickEvents(seed, 0);
      const kinds = new Set<string>();
      [12, 72, 103].forEach((s, i) => {
        q.update(s, false);
        const t = q.snapshot()!;
        kinds.add(t.kind);
        if (t.kind === 'signal') expect(t.sequence.every((n, j) => n !== t.sequence[j-1])).toBe(true);
        if (t.kind === 'tickets') expect(t.keys).not.toEqual(t.sequence);
        if (t.kind === 'twins') expect(solution(t)).toHaveLength(2);
        expect(q.tap(i, -1)).toBe('inactive');
        expect(solve(q)).toMatchObject({ points: 100 + 25 * i, perfect: true });
        expect(q.tap(i, 0)).toBe('inactive');
      });
      expect(kinds.size).toBe(3);
      expect([q.points, q.perfect, q.completed]).toEqual([375, 3, 3]);
    }
  });

  it('uses the same seed for repeatable tasks and skips stale or blocked windows', () => {
    const q = new QuickEvents(8, 0);
    const other = new QuickEvents(8, 0);
    q.update(12, false);
    other.update(12, false);
    expect(q.snapshot()).toEqual(other.snapshot());
    q.update(21, false);
    expect(q.snapshot()).toBeNull();
    q.update(72, true);
    q.update(73, false);
    expect(q.snapshot()).toBeNull();
    q.update(103, false);
    other.update(103, false);
    expect(q.snapshot()).toEqual(other.snapshot());
    expect(q.tap(1, 0)).toBe('inactive');
    expect(solve(q)).toMatchObject({ points: 100 });
  });

  it('forgives just one error with the shield, then allows a lower-scoring retry', () => {
    const q = new QuickEvents(2, 2);
    q.update(12, false);
    const t = q.snapshot()!;
    const [first] = solution(t);
    const different = t.keys.findIndex(n => n !== t.keys[first]);
    for (const expected of ['shield', 'wrong']) {
      expect(q.tap(0, first)).toBe('correct');
      expect(q.tap(0, first)).toBe('inactive');
      expect(q.tap(0, different)).toBe(expected);
    }
    expect(solve(q)).toMatchObject({ perfect: false, points: 60, energy: 8 });
    q.update(72, false);
    expect(solve(q)).toMatchObject({ perfect: true, points: 100 });
  });

  it('applies cumulative perks at the exact promotion thresholds', () => {
    expect([0, 319, 320, 900, 1800, 3100, 4800, 99999].map(careerRank)).toEqual([0, 0, 1, 2, 3, 4, 5, 5]);
    const q = new QuickEvents(1, careerRank(4800));
    q.update(12, false);
    expect(q.snapshot()?.duration).toBe(10);
    expect(solve(q)).toMatchObject({ patience: 20, points: 125 });
    q.update(72, false);
    expect(solve(q)).toMatchObject({ energy: 12, points: 150 });
  });
});
