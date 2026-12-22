import { mulberry32, type TicketSnapshot } from '../sim/queue';

// Fictional paper puzzles. No real forms, identity fields or benefit decisions.
export const reviewKinds = ['copy', 'order', 'mixed', 'missing'] as const;
export type ReviewKind = typeof reviewKinds[number];
export type Sheet = { kind: 'copy' | 'original' | 'page' | 'slip'; value: string };
export type ReviewTap = 'inactive' | 'wrong' | 'correct' | 'ready';
const names = ['Lia', 'Jo', 'Mira', 'Rian', 'Ika', 'Niko', 'Tia', 'Dan', 'Ana', 'Edi', 'Sue', 'Ray', 'Mia', 'Remy', 'Ida', 'Kai', 'Nia', 'Ben'];

export function guestName(sequence: number): string {
  return names[sequence % names.length];
}

// Temperaments belong to people, independent of the shuffled task.
export const temperaments = ['careful', 'hurried', 'helpful'] as const;
export function temperament(sequence: number) {
  return temperaments[sequence % temperaments.length];
}

export interface FileReview {
  ticketId: string;
  number: string;
  sequence: number;
  kind: ReviewKind;
  sheets: Sheet[];
  gap: number;
  selected: number[];
  lastWrong: number | null;
  errors: number;
  ready: boolean;
}

export function openFile(guest: Pick<TicketSnapshot, 'id' | 'number' | 'sequence'>, seed: number, count: number): FileReview {
  const { number, sequence } = guest;
  const random = mulberry32(seed + sequence * 1877 + count * 31);
  const kind = reviewKinds[((seed >>> 0) + 3 + count) % reviewKinds.length];
  const other = number.slice(0, -1) + ((Number(number.slice(-1)) + 1 + Math.floor(random() * 9)) % 10);
  const gap = 2 + Math.floor(random() * 3);
  const sheets: Sheet[] = kind === 'copy'
    ? [{kind:'copy', value:number}, {kind:'original', value:number}, {kind:'copy', value:other}]
    : kind === 'mixed'
      ? [{kind:'slip', value:number}, {kind:'slip', value:other}, {kind:'slip', value:number}]
      : [1, 2, 3].map(i => ({kind:'page', value:String(i + (kind === 'missing' ? 1 : 0))}));
  for (let i = sheets.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [sheets[i], sheets[j]] = [sheets[j], sheets[i]];
  }
  if (kind === 'order' && sheets.every((s, i) => Number(s.value) === i + 1)) sheets.reverse();
  return { ticketId: guest.id, sequence, number, kind, sheets, gap, selected: [], lastWrong: null, errors: 0, ready: false };
}

export function reviewSheet(file: FileReview, index: number): ReviewTap {
  const sheet = file.sheets[index];
  if (!Number.isInteger(index) || !sheet || file.ready || file.selected.includes(index)) return 'inactive';
  const correct = file.kind === 'copy' ? sheet.kind === 'copy' && sheet.value === file.number
    : file.kind === 'order' ? Number(sheet.value) === file.selected.length + 1
    : file.kind === 'missing' ? Number(sheet.value) === file.gap
    : sheet.value !== file.number;
  if (!correct) {
    file.lastWrong = index;
    file.errors++;
    return 'wrong';
  }
  file.lastWrong = null;
  file.selected.push(index);
  file.ready = file.kind !== 'order' || file.selected.length === file.sheets.length;
  return file.ready ? 'ready' : 'correct';
}
