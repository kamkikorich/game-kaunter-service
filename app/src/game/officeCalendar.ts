// Fictional office theme days for the title screen. These are cosmetic, non-policy notes
// inspired by Malaysian calendar dates; they do not declare holidays or office closures.

export interface OfficeTheme {
  readonly id: string;
  readonly name: { readonly ms: string; readonly en: string };
  readonly line: { readonly ms: string; readonly en: string };
}

interface ThemeRule extends OfficeTheme {
  /** 0-based month (JS Date). */
  readonly month: number;
  readonly days: readonly number[];
}

const RULES: readonly ThemeRule[] = [
  {
    id: 'pekerja', month: 4, days: [1],
    name: { ms: 'Hari Pekerja', en: 'Labour Day' },
    line: { ms: 'Pejabat menghargai setiap pekerja yang datang ke kaunter dan ke tempat kerja.', en: 'The office thanks every worker who comes to the counter and to work.' },
  },
  {
    id: 'kaamatan', month: 4, days: [30, 31],
    name: { ms: 'Hari Kaamatan', en: 'Kaamatan Festival' },
    line: { ms: 'Pejabat menghormati tuaian dan komuniti tani Keningau. (Tema fiksyen)', en: 'The office honours the harvest and Keningau’s farming community. (Fictional theme)' },
  },
  {
    id: 'gawai', month: 5, days: [1, 2],
    name: { ms: 'Hari Gawai', en: 'Gawai Dayak' },
    line: { ms: 'Pejabat meraikan tetamu dari kampung dan keluarga yang berkumpul. (Tema fiksyen)', en: 'The office welcomes guests from the villages and families gathering together. (Fictional theme)' },
  },
  {
    id: 'merdeka', month: 7, days: [31],
    name: { ms: 'Hari Merdeka', en: 'Merdeka Day' },
    line: { ms: 'Pejabat memperingati semangat perpaduan rakyat Malaysia. (Tema fiksyen)', en: 'The office marks the spirit of unity among Malaysians. (Fictional theme)' },
  },
  {
    id: 'malaysia', month: 8, days: [16],
    name: { ms: 'Hari Malaysia', en: 'Malaysia Day' },
    line: { ms: 'Pejabat meraikan rakyat Sabah dan Sarawak bersama seluruh Malaysia. (Tema fiksyen)', en: 'The office celebrates Sabah and Sarawak together with all of Malaysia. (Fictional theme)' },
  },
];

export function officeThemeFor(date: Date): OfficeTheme | null {
  const month = date.getMonth();
  const day = date.getDate();
  const rule = RULES.find((r) => r.month === month && r.days.includes(day));
  if (!rule) return null;
  return { id: rule.id, name: rule.name, line: rule.line };
}

/** The next theme day on or after `from` (scans up to 400 days). */
export function nextOfficeTheme(from: Date): { theme: OfficeTheme; date: Date } | null {
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i < 400; i++) {
    const theme = officeThemeFor(cursor);
    if (theme) return { theme, date: new Date(cursor) };
    cursor.setDate(cursor.getDate() + 1);
  }
  return null;
}
