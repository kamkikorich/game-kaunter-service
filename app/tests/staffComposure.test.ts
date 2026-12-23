import { describe, expect, it } from 'vitest';
import {
  COUNTER_STAFF_CONFIG,
  DEFAULT_OVERFLOW_CAPACITY,
  DEFAULT_QUEUE_CAPACITY,
  QueueSimulation,
  scenarioById,
} from '../src/sim/queue';
import { ORDERED_SEAT_IDS } from '../src/data/layout';
import {
  SHIFT_ELIGIBLE_CLERKS,
  SHIFT_ELIGIBLE_OFFICERS,
  shiftExpertiseFor,
} from '../src/data/roster';
import { SHIFT_DIFFICULTIES, ShiftGame } from '../src/game/ShiftGame';
import {
  STAFF_COMPOSURE_OPTIONS,
  composureThresholds,
  staffComposureEventCopy,
} from '../src/game/staffComposure';

const eligibility = {
  officer: SHIFT_ELIGIBLE_OFFICERS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
  clerk: SHIFT_ELIGIBLE_CLERKS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
};

function makeGame(difficulty = 'standard'): ShiftGame {
  const sim = new QueueSimulation(scenarioById('shift'), {
    counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
    seatIds: [...ORDERED_SEAT_IDS],
    queueCapacity: DEFAULT_QUEUE_CAPACITY,
    overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
  });
  const def = SHIFT_DIFFICULTIES.find((d) => d.id === difficulty)!;
  return new ShiftGame(sim, eligibility, def.config);
}

function runUntilStaffEvent(game: ShiftGame): boolean {
  let guard = 0;
  while (game.phase === 'running' && guard < 1300) {
    if (game.getState().staffEvent) return true;
    game.tick(0.1);
    guard += 1;
  }
  return Boolean(game.getState().staffEvent);
}

describe('Staff composure (Had Sabar Staf)', () => {
  it('telegraphs thresholds safely for every difficulty preset', () => {
    expect(STAFF_COMPOSURE_OPTIONS).toHaveLength(4);
    expect(STAFF_COMPOSURE_OPTIONS.some((o) => o.quality === 'best')).toBe(true);
    expect(STAFF_COMPOSURE_OPTIONS.some((o) => o.quality === 'poor')).toBe(true);
    for (const def of SHIFT_DIFFICULTIES) {
      const t = composureThresholds(def.config);
      expect(t.stressed).toBeGreaterThan(t.breaking);
      expect(t.breaking).toBeGreaterThanOrEqual(10);
      expect(t.stressed).toBeLessThanOrEqual(def.config.fatigueSoftAt);
    }
    const copy = staffComposureEventCopy('Puan Farah N.', 'Kaunter 2');
    expect(copy.title).toContain('Farah');
    expect(copy.titleEn).toContain('Farah');
  });

  it('opens a breaking-point card under sustained pressure and recovers when supported', () => {
    const game = makeGame('standard');
    game.start();
    expect(game.getState().staffEvent).toBeNull();
    const opened = runUntilStaffEvent(game);
    expect(opened).toBe(true);
    const st = game.getState();
    const ev = st.staffEvent!;
    expect(['counter_1', 'counter_2']).toContain(ev.counterId);
    expect(ev.options.map((o) => o.id)).toContain('relief');
    expect(ev.remainingSeconds).toBeGreaterThan(0);
    const staffBefore = ev.staffId;
    const counter = st.counters.find((c) => c.id === ev.counterId)!;
    expect(counter.mood).toBe('breaking');
    const before = st.staff.find((s) => s.id === staffBefore)?.stamina ?? 0;

    const res = game.resolveStaffEvent('relief');
    expect(res.ok).toBe(true);
    expect(res.quality).toBe('best');
    expect(res.scoreDelta).toBeGreaterThan(0);
    const after = game.getState();
    expect(after.staffEvent).toBeNull();
    expect(after.staffEventsTotal).toBe(1);
    expect(after.staffEventsSupported).toBe(1);
    const afterCounter = after.counters.find((c) => c.id === ev.counterId)!;
    expect(afterCounter.mood).toBe('recovered');
    const afterStamina = after.staff.find((s) => s.id === staffBefore)?.stamina ?? 0;
    expect(afterStamina).toBeGreaterThan(before);
  });

  it('penalises blaming or pushing someone who is already at the edge', () => {
    const game = makeGame('standard');
    game.start();
    expect(runUntilStaffEvent(game)).toBe(true);
    const beforeScore = game.getState().liveScore;
    const res = game.resolveStaffEvent('blame');
    expect(res.ok).toBe(true);
    expect(res.quality).toBe('poor');
    expect(res.scoreDelta).toBe(-20);
    expect(game.getState().staffEvent).toBeNull();
    expect(game.getState().staffEventsSupported).toBe(0);
    expect(game.getState().liveScore).toBeLessThanOrEqual(beforeScore);
  });

  it('auto-resolves supportively when the card times out (no harsh punishment for novices)', () => {
    const game = makeGame('standard');
    game.start();
    expect(runUntilStaffEvent(game)).toBe(true);
    const ev = game.getState().staffEvent!;
    // Advance past the 10-second card window.
    for (let i = 0; i < 110; i++) game.tick(0.1);
    const after = game.getState();
    expect(after.staffEvent).toBeNull();
    expect(after.counters.find((c) => c.id === ev.counterId)?.mood).toBe('recovered');
    expect(after.staffEventsSupported).toBe(0);
  });

  it('does not trigger when the player relieves staff before they are stressed', () => {
    const game = makeGame('standard');
    game.start();
    // Rotate the most tired counter out before the stressed threshold.
    for (let i = 0; i < 500; i++) {
      const s = game.getState();
      if (s.staffEvent) break;
      if (s.elapsedSeconds > 20) {
        const tired = [...s.counters].sort((a, b) => a.stamina - b.stamina)[0];
        if (tired.stamina < 60 && s.rotationsLeft > 0) {
          const relief = tired.options.find((o) => (s.staff.find((x) => x.id === o.id)?.stamina ?? 0) > 90);
          if (relief) game.rotate(tired.id, relief.id);
        }
      }
      game.tick(0.5);
    }
    expect(game.getState().staffEventsTotal).toBe(0);
  });
});
