import { describe, it, expect } from 'vitest';
import { nextOfficeTheme, officeThemeFor } from '../src/game/officeCalendar';

describe('Office theme days', () => {
  it('detects the fictional Malaysian theme days', () => {
    expect(officeThemeFor(new Date(2026, 4, 1))?.id).toBe('pekerja');
    expect(officeThemeFor(new Date(2026, 4, 30))?.id).toBe('kaamatan');
    expect(officeThemeFor(new Date(2026, 4, 31))?.id).toBe('kaamatan');
    expect(officeThemeFor(new Date(2026, 5, 1))?.id).toBe('gawai');
    expect(officeThemeFor(new Date(2026, 5, 2))?.id).toBe('gawai');
    expect(officeThemeFor(new Date(2026, 7, 31))?.id).toBe('merdeka');
    expect(officeThemeFor(new Date(2026, 8, 16))?.id).toBe('malaysia');
    expect(officeThemeFor(new Date(2026, 11, 23))).toBeNull();
    expect(officeThemeFor(new Date(2026, 4, 29))).toBeNull();
  });

  it('keeps billingual copy for each theme and finds the next one across a year boundary', () => {
    const samples = [new Date(2026, 4, 1), new Date(2026, 4, 30), new Date(2026, 5, 1), new Date(2026, 7, 31), new Date(2026, 8, 16)];
    for (const d of samples) {
      const t = officeThemeFor(d)!;
      expect(t.name.ms.length).toBeGreaterThan(3);
      expect(t.name.en.length).toBeGreaterThan(3);
      expect(t.line.ms.length).toBeGreaterThan(15);
      expect(t.line.en.length).toBeGreaterThan(15);
    }
    const next = nextOfficeTheme(new Date(2026, 11, 23));
    expect(next?.theme.id).toBe('pekerja');
    expect(next?.date.getFullYear()).toBe(2027);
    expect(next?.date.getMonth()).toBe(4);
    expect(next?.date.getDate()).toBe(1);
  });
});
