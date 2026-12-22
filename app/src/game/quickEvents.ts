// Optional, fictional arcade tasks. Their clock follows the shift (including pause and speed).
import { mulberry32 } from '../sim/queue/QueueSimulation';

export const RANK_XP = [0, 320, 900, 1800, 3100, 4800];
export function careerRank(xp: number): number {
  return RANK_XP.filter(cost => cost <= xp).length - 1;
}

// Keep the walk-ins and the three decision cards clear of simultaneous puzzles.
const WINDOWS = [12, 72, 103];
const TYPES = ['signal', 'tickets', 'twins'] as const;
export type EventKind = typeof TYPES[number];
export interface QuickTask {
  slot: number;
  kind: EventKind;
  keys: number[];
  sequence: number[];
  selected: number[];
  errors: number;
  duration: number;
  remaining: number;
}
export interface QuickReward {
  kind: EventKind;
  points: number;
  perfect: boolean;
  streak: number;
  energy: number;
  patience: number;
}
export type TapResult = 'inactive' | 'correct' | 'wrong' | 'shield' | QuickReward;

function makeTask(slot: number, seed: number, rank: number): QuickTask {
  const rand = mulberry32(seed + slot * 7919);
  const kind = TYPES[(slot + (seed >>> 0) % 3) % 3];
  const base = 100 + Math.floor(rand() * 850);
  const keys = kind === 'signal' ? [0, 1, 2, 3] : [base, base + 3, base + 7, base + 11];
  const sequence = kind === 'signal' ? Array.from({ length: slot + 3 }, () => Math.floor(rand() * 4))
    : kind === 'tickets' ? [...keys] : [];
  for (let i = 1; kind === 'signal' && i < sequence.length; i++) {
    if (sequence[i] === sequence[i - 1]) sequence[i] = (sequence[i] + 1 + Math.floor(rand() * 3)) % 4;
  }
  if (kind === 'twins') keys[3] = keys[Math.floor(rand() * 3)];
  if (kind !== 'signal') {
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    if (kind === 'tickets' && keys.every((key, i) => key === sequence[i])) keys.reverse();
  }
  const duration = 9 + (rank >= 1 ? 1 : 0);
  return { slot, kind, keys, sequence, selected: [], errors: 0, duration, remaining: duration };
}

export class QuickEvents {
  private next = 0;
  private task: QuickTask | null = null;
  private streak = 0;
  private shield: boolean;
  completed = 0;
  perfect = 0;
  points = 0;
  constructor(private readonly seed: number, private readonly rank: number) {
    this.shield = rank >= 2;
  }

  update(elapsed: number, blocked: boolean): void {
    if (this.task) {
      this.task.remaining = WINDOWS[this.task.slot] + this.task.duration - elapsed;
      if (this.task.remaining <= 1e-6 || blocked) {
        this.task = null;
        this.streak = 0;
      }
    }
    while (this.next < WINDOWS.length && elapsed + 1e-6 >= WINDOWS[this.next]) {
      const task = makeTask(this.next++, this.seed, this.rank);
      task.remaining = Math.min(task.duration, WINDOWS[task.slot] + task.duration - elapsed);
      if (!blocked && task.remaining > 1e-6) this.task = task;
      else this.streak = 0;
    }
  }

  snapshot(): QuickTask | null {
    const t = this.task;
    return t && { ...t, keys: [...t.keys], sequence: [...t.sequence], selected: [...t.selected] };
  }

  tap(slot: number, keyIndex: number): TapResult {
    const t = this.task;
    if (!t || t.slot !== slot || !Number.isInteger(keyIndex) || keyIndex < 0 || keyIndex >= t.keys.length) return 'inactive';
    if (t.kind !== 'signal' && t.selected.includes(keyIndex)) return 'inactive';
    const correct = t.kind === 'twins'
      ? !t.selected.length || t.keys[t.selected[0]] === t.keys[keyIndex]
      : t.keys[keyIndex] === t.sequence[t.selected.length];
    if (!correct) {
      if (t.kind === 'twins') t.selected = [];
      if (this.shield) {
        this.shield = false;
        return 'shield';
      }
      t.errors++;
      return 'wrong';
    }
    t.selected.push(keyIndex);
    if (t.selected.length < (t.kind === 'twins' ? 2 : t.sequence.length)) return 'correct';
    const perfect = t.errors === 0;
    this.streak = perfect ? this.streak + 1 : 0;
    const points = (perfect ? 100 + 25 * (this.streak - 1) : 60) + (this.rank >= 5 ? 25 : 0);
    this.points += points;
    this.completed++;
    if (perfect) this.perfect++;
    this.task = null;
    return {
      kind: t.kind, perfect, points, streak: this.streak,
      patience: t.kind === 'tickets' ? (this.rank >= 3 ? 20 : 12) : 0,
      energy: t.kind === 'twins' ? (this.rank >= 4 ? 12 : 8) : 0,
    };
  }
}
