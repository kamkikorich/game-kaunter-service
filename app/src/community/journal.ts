// Kisah Keningau journal — collectible cards for the 20 human stories. Pure helpers.
// Stored locally; never sends anything and degrades safely when storage is blocked.
import { cases } from './stories';

export const JOURNAL_KEY = 'perkeso-keningau.journal.v1';

export interface JournalState {
  /** Indices into `cases` that the player has heard (0..19). */
  heard: number[];
}

export function emptyJournal(): JournalState {
  return { heard: [] };
}

export function restoreJournal(raw: string | null): JournalState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw || '{}') ?? {};
  } catch {
    return emptyJournal();
  }
  if (!parsed || typeof parsed !== 'object') return emptyJournal();
  const list = (parsed as { heard?: unknown }).heard;
  if (!Array.isArray(list)) return emptyJournal();
  const heard = [...new Set(list.filter((n): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < cases.length))].sort((a, b) => a - b);
  return { heard };
}

export function readJournal(storage: Storage | null): JournalState {
  try {
    return restoreJournal(storage?.getItem(JOURNAL_KEY) ?? null);
  } catch {
    return emptyJournal();
  }
}

export function saveJournal(storage: Storage | null, state: JournalState): boolean {
  if (!storage) return false;
  try {
    storage.setItem(JOURNAL_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function collectStory(state: JournalState, index: number): { state: JournalState; added: boolean } {
  if (!Number.isInteger(index) || index < 0 || index >= cases.length) return { state, added: false };
  if (state.heard.includes(index)) return { state, added: false };
  return { state: { heard: [...state.heard, index].sort((a, b) => a - b) }, added: true };
}

export function isStoryHeard(state: JournalState, index: number): boolean {
  return state.heard.includes(index);
}

/**
 * Which case index belongs to a campaign day. Dialogue days are 6–10 and 16–30
 * (11–15 and 28 are inspection flows; 28 also runs its dialogue after the visit).
 * Days 6–10 map to cases 0–4, days 16–30 map to cases 5–19.
 */
export function caseIndexForDay(day: number): number {
  if (Number.isInteger(day) && day >= 6 && day <= 10) return day - 6;
  if (Number.isInteger(day) && day >= 16 && day <= 30) return day - 11;
  return -1;
}

/** The five fictional protection pillars used to group journal cards. */
export const JOURNAL_PILLARS: readonly { id: string; label: { ms: string; en: string }; topics: readonly string[] }[] = [
  { id: 'pekerja', label: { ms: 'LINDUNG PEKERJA', en: 'WORKER PROTECTION' }, topics: ['pekerja', 'invalidity', 'survivors', 'rehabilitation', 'employer', 'domestic', 'foreign'] },
  { id: 'kerjaya', label: { ms: 'LINDUNG KERJAYA', en: 'CAREER PROTECTION' }, topics: ['kerjaya'] },
  { id: 'kendiri', label: { ms: 'LINDUNG KENDIRI', en: 'SELF-PROTECTION' }, topics: ['kendiri'] },
  { id: 'kasih', label: { ms: 'LINDUNG KASIH', en: 'HOMEMAKER PROTECTION' }, topics: ['kasih'] },
  { id: 'lindung24', label: { ms: 'LINDUNG 24 JAM', en: '24-HOUR PROTECTION' }, topics: ['lindung24'] },
];
