import { describe, it, expect } from 'vitest';
import {
  JOURNAL_KEY,
  JOURNAL_PILLARS,
  caseIndexForDay,
  collectStory,
  emptyJournal,
  isStoryHeard,
  readJournal,
  restoreJournal,
  saveJournal,
} from '../src/community/journal';
import { cases } from '../src/community/stories';

describe('Kisah Keningau journal', () => {
  it('maps every dialogue day to a unique case and covers all 20 stories', () => {
    const dialogueDays = [...Array(5)].map((_, i) => i + 6).concat([...Array(15)].map((_, i) => i + 16));
    const seen = new Set<number>();
    for (const day of dialogueDays) {
      const idx = caseIndexForDay(day);
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThan(cases.length);
      seen.add(idx);
    }
    expect(seen.size).toBe(20);
    for (let i = 0; i < 20; i++) expect(seen.has(i)).toBe(true);
    // Inspection-only days do not collect a story.
    expect(caseIndexForDay(11)).toBe(-1);
    expect(caseIndexForDay(15)).toBe(-1);
  });

  it('groups all 20 topics into the five protection pillars without losing a story', () => {
    const grouped = JOURNAL_PILLARS.flatMap((p) => p.topics);
    for (const c of cases) expect(grouped).toContain(c.topic);
  });

  it('collects once, keeps the list sorted and rejects invalid indices', () => {
    let state = emptyJournal();
    const first = collectStory(state, 7);
    expect(first.added).toBe(true);
    state = first.state;
    expect(collectStory(state, 7).added).toBe(false);
    const second = collectStory(state, 2);
    expect(second.added).toBe(true);
    state = second.state;
    expect(state.heard).toEqual([2, 7]);
    expect(isStoryHeard(state, 7)).toBe(true);
    expect(collectStory(state, 99).added).toBe(false);
    expect(collectStory(state, -1).added).toBe(false);
  });

  it('restores malformed data safely and survives blocked storage', () => {
    expect(restoreJournal('{bad')).toEqual(emptyJournal());
    expect(restoreJournal(JSON.stringify({ heard: [3, 3, 99, -2, 'x', 1.5, 8] }))).toEqual({ heard: [3, 8] });
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as unknown as Storage;
    const state = { heard: [0, 4, 19] };
    expect(saveJournal(storage, state)).toBe(true);
    expect(store.has(JOURNAL_KEY)).toBe(true);
    expect(readJournal(storage)).toEqual(state);
    const blocked = { getItem() { throw Error(); }, setItem() { throw Error(); } } as unknown as Storage;
    expect(readJournal(blocked)).toEqual(emptyJournal());
    expect(saveJournal(blocked, state)).toBe(false);
  });
});
