import { describe, expect, it } from 'vitest';
import {
  LANG_STORAGE_KEY,
  UI_STRINGS,
  normalizeLang,
  readSavedLang,
  saveLangPreference,
  t,
} from '../src/i18n';
import {
  STAFF_TRAITS,
  pickGuestLine,
  pickStaffLine,
  type GuestLineKind,
  type StaffLineKind,
} from '../src/game/staffTraits';
import type { StorageLike } from '../src/game/shiftRecords';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

describe('i18n', () => {
  it('normalizes and persists language preferences defensively', () => {
    expect(normalizeLang('ms')).toBe('ms');
    expect(normalizeLang('BM')).toBe('ms');
    expect(normalizeLang('ms-MY')).toBe('ms');
    expect(normalizeLang('en')).toBe('en');
    expect(normalizeLang('en-US')).toBe('en');
    expect(normalizeLang('fr')).toBeNull();
    expect(normalizeLang(null)).toBeNull();

    const store = memoryStorage();
    expect(readSavedLang(store)).toBeNull();
    expect(saveLangPreference('en', store)).toBe(true);
    expect(store.data.get(LANG_STORAGE_KEY)).toBe('en');
    expect(readSavedLang(store)).toBe('en');
    expect(readSavedLang(null)).toBeNull();
    expect(saveLangPreference('ms', null)).toBe(false);
  });

  it('keeps BM and EN dictionaries in exact key parity with zero empty strings or CJK', () => {
    const cjk = /[\u3400-\u9fff]/;
    const msKeys = Object.keys(UI_STRINGS.ms).sort();
    const enKeys = Object.keys(UI_STRINGS.en).sort();
    expect(enKeys).toEqual(msKeys);

    for (const key of msKeys) {
      expect(UI_STRINGS.ms[key].trim().length).toBeGreaterThan(0);
      expect(UI_STRINGS.en[key].trim().length).toBeGreaterThan(0);
      expect(cjk.test(UI_STRINGS.ms[key])).toBe(false);
      expect(cjk.test(UI_STRINGS.en[key])).toBe(false);
    }

    expect(t('en', 'swapsLeft', { n: 3 })).toBe('3 swaps');
    expect(t('ms', 'swapsLeft', { n: 3 })).toBe('3 tukar');
  });

  it('returns clean English dialogue lines without placeholders or CJK characters', () => {
    const cjk = /[\u3400-\u9fff]/;
    const staffKinds: StaffLineKind[] = ['call', 'complete', 'swap_in', 'tired'];
    const guestKinds: GuestLineKind[] = ['assist', 'triage', 'restless', 'angry', 'happy'];
    for (const traitId of Object.keys(STAFF_TRAITS) as Array<keyof typeof STAFF_TRAITS>) {
      for (const kind of staffKinds) {
        const line = pickStaffLine(kind, traitId, 'K2', 1, 'en');
        expect(line.length).toBeGreaterThan(3);
        expect(line.includes('{C}')).toBe(false);
        expect(cjk.test(line)).toBe(false);
      }
    }
    for (const kind of guestKinds) {
      const line = pickGuestLine(kind, 1, 'en');
      expect(line.length).toBeGreaterThan(3);
      expect(cjk.test(line)).toBe(false);
    }
  });
});
