import { expect, it } from 'vitest';
import { openFile, reviewSheet, reviewKinds } from '../src/game/fileReview';

const guest = {id:'guest', number:'C-009', sequence:7};

it('cycles four solvable paper tasks with a stable shuffle across seeds', () => {
  for (let seed = 0; seed < 40; seed++) {
    const kinds = new Set();
    for (let count = 0; count < 4; count++) {
      const f = openFile(guest, seed, count);
      expect(f).toEqual(openFile(guest, seed, count));
      kinds.add(f.kind);
      const answer = f.kind === 'order' ? ['1','2','3'].map(n => f.sheets.findIndex(s => s.value === n))
        : [f.sheets.findIndex(s => f.kind === 'copy' ? s.kind === 'copy' && s.value === guest.number
          : f.kind === 'mixed' ? s.value !== guest.number : +s.value === f.gap)];
      expect(reviewSheet(f, 3)).toBe('inactive');
      expect(reviewSheet(f, (answer[0]+1)%3)).toBe('wrong');
      expect(f.ready).toBe(false);
      for (const [i, slot] of answer.entries()) {
        expect(reviewSheet(f, slot)).toBe(i === answer.length - 1 ? 'ready' : 'correct');
        expect(reviewSheet(f, slot)).toBe('inactive');
      }
      expect(f.errors).toBe(1);
      expect(f.ready).toBe(true);
    }
    expect(kinds.size).toBe(reviewKinds.length);
  }
});
