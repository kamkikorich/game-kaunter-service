import { describe, expect, it } from 'vitest';
import {
  COUNTER_STAFF_CONFIG,
  DEFAULT_OVERFLOW_CAPACITY,
  DEFAULT_QUEUE_CAPACITY,
  QueueSimulation,
  SCENARIOS,
  scenarioById,
} from '../src/sim/queue';
import { ORDERED_SEAT_IDS } from '../src/data/layout';
import {
  SHIFT_ELIGIBLE_CLERKS,
  SHIFT_ELIGIBLE_OFFICERS,
  STAFF_BY_ID,
} from '../src/data/roster';
import { SHIFT_DIFFICULTIES, SHIFT_GAME_CONFIG, ShiftGame, shiftDifficulty } from '../src/game/ShiftGame';

function makeShiftSim(): QueueSimulation {
  return new QueueSimulation(scenarioById('shift'), {
    counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
    seatIds: [...ORDERED_SEAT_IDS],
    queueCapacity: DEFAULT_QUEUE_CAPACITY,
    overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
  });
}

const eligibility = { officer: SHIFT_ELIGIBLE_OFFICERS, clerk: SHIFT_ELIGIBLE_CLERKS };

function advanceTo(game: ShiftGame, seconds: number): void {
  let guard = 0;
  while (game.phase === 'running' && game.elapsedSeconds < seconds - 1e-9 && guard < 5000) {
    game.tick(0.1);
    guard += 1;
  }
  expect(guard).toBeLessThan(5000);
}

function finish(game: ShiftGame): void {
  let guard = 0;
  while (game.phase === 'running' && guard < 5000) {
    game.tick(0.1);
    guard += 1;
  }
  expect(game.phase).toBe('ended');
}

describe('shift challenge game', () => {
  it('registers a dedicated game-only scenario with the expected preset shape', () => {
    const shift = SCENARIOS.find((s) => s.id === 'shift');
    expect(shift).toBeDefined();
    expect(shift?.gameOnly).toBe(true);
    expect(shift?.initialWaiting).toBeGreaterThan(0);
    expect(SHIFT_GAME_CONFIG.targetServed).toBeGreaterThan(0);
    expect(SHIFT_GAME_CONFIG.durationSeconds).toBe(120);
  });

  it('starts in briefing, freezes the simulation before start, and resets cleanly', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    expect(game.phase).toBe('briefing');
    const t0 = sim.getSnapshot().time;
    game.tick(1);
    expect(sim.getSnapshot().time).toBe(t0);
    expect(game.elapsedSeconds).toBe(0);
    game.start();
    expect(game.phase).toBe('running');
    expect(sim.getSnapshot().time).toBe(0);
    expect(game.getState().counters[0].stamina).toBe(100);
    game.tick(5);
    expect(sim.getSnapshot().time).toBeCloseTo(5, 1);
    expect(game.elapsedSeconds).toBeCloseTo(5, 1);
    expect(game.getState().counters[0].stamina).toBeLessThan(100);
    // Restart returns the simulation to its original counter pair and clears progress.
    game.start();
    const snap = sim.getSnapshot();
    expect(snap.counters.map((c) => c.staffId).sort()).toEqual(['staff_daniel', 'staff_farah']);
    expect(game.getState().elapsedSeconds).toBe(0);
    expect(game.rotationsLeft).toBe(SHIFT_GAME_CONFIG.maxRotations);
  });

  it('validates rotations: eligibility, role, distinctness, current occupant and budget', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    expect(game.canRotate('counter_1', 'staff_melissa').ok).toBe(false); // briefing: shift not started
    game.start();
    expect(game.canRotate('counter_1', 'staff_melissa').ok).toBe(true);
    expect(game.rotate('counter_1', 'staff_azlan').ok).toBe(false); // clerk cannot fill officer counter
    expect(game.rotate('counter_2', 'staff_adrian').ok).toBe(false); // officer cannot fill clerk counter
    expect(game.rotate('counter_1', 'staff_daniel').ok).toBe(false); // already on counter
    expect(game.rotate('counter_9', 'staff_melissa').ok).toBe(false);
    expect(game.rotationsLeft).toBe(SHIFT_GAME_CONFIG.maxRotations);

    const first = game.rotate('counter_1', 'staff_melissa');
    expect(first.ok).toBe(true);
    expect(game.rotationsLeft).toBe(2);
    expect(game.getState().counters.find((c) => c.id === 'counter_1')?.staffName).toBe('Puan Melissa R.');
    // The simulation snapshot must keep the 1 officer + 1 clerk invariant and update the live staff.
    const snap = sim.getSnapshot();
    expect(snap.staffing.officerStaffId).toBe('staff_melissa');
    expect(snap.staffing.clerkStaffId).toBe('staff_farah');
    expect(snap.counters.map((c) => c.role).sort()).toEqual(['clerk', 'officer']);
    expect(new Set(snap.counters.map((c) => c.staffId)).size).toBe(2);

    expect(game.rotate('counter_1', 'staff_nadia').ok).toBe(true);
    expect(game.rotate('counter_1', 'staff_natasha').ok).toBe(true);
    expect(game.rotationsLeft).toBe(0);
    expect(game.rotate('counter_1', 'staff_alicia').ok).toBe(false);
    expect(game.rotate('counter_2', 'staff_azlan').ok).toBe(false);
  });

  it('offers the correct relief options for each counter', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    const state = game.getState();
    const c1 = state.counters.find((c) => c.id === 'counter_1')!;
    const c2 = state.counters.find((c) => c.id === 'counter_2')!;
    expect(c1.options.map((o) => o.id)).not.toContain('staff_daniel');
    expect(c1.options.some((o) => o.id === 'staff_azlan')).toBe(false);
    expect(c2.options.map((o) => o.id)).not.toContain('staff_farah');
    expect(c2.options.some((o) => o.id === 'staff_farah')).toBe(false);
    expect(c2.options.map((o) => o.id)).toContain('staff_azlan');
    // Managers and the enforcement head are not part of the relief pool.
    expect(c1.options.some((o) => o.id === 'staff_diana' || o.id === 'staff_adrian')).toBe(false);
    expect(c2.options).toHaveLength(SHIFT_ELIGIBLE_CLERKS.length - 1);
    expect(c1.options).toHaveLength(SHIFT_ELIGIBLE_OFFICERS.length - 1);
    expect(STAFF_BY_ID.get('staff_daniel')?.role).toBe('Pegawai Kanan Faedah');
  });

  it('fails a no-rotation shift on counter energy even when the guest target is met', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    finish(game);
    const state = game.getState();
    const result = state.result!;
    expect(result.served).toBeGreaterThanOrEqual(result.targetServed);
    expect(result.minCounterEnergy).toBeLessThan(result.energyRequired);
    expect(result.passed).toBe(false);
    expect(result.stars).toBe(0);
    expect(result.rotationsUsed).toBe(0);
    expect(state.phase).toBe('ended');
  });

  it('passes with three stars when both counters are relieved at the right time', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    advanceTo(game, 60);
    expect(game.rotate('counter_1', 'staff_melissa').ok).toBe(true);
    expect(game.rotate('counter_2', 'staff_azlan').ok).toBe(true);
    finish(game);
    const result = game.getState().result!;
    expect(result.passed).toBe(true);
    expect(result.served).toBeGreaterThanOrEqual(result.targetServed);
    expect(result.minCounterEnergy).toBeGreaterThanOrEqual(result.energyRequired);
    expect(result.rotationsUsed).toBe(2);
    expect(result.stars).toBe(3);
    expect(result.minCounterEnergy).toBeCloseTo(49, 0);
  });

  it('keeps the lowest energy for the whole shift, so a late relief cannot hide an energy dip', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    advanceTo(game, 80);
    // Live minimum after 80 s with the original pair: 100 - 0.85 * 80 = 32%.
    expect(game.getState().minCounterEnergy).toBeCloseTo(32, 0);
    expect(game.rotate('counter_1', 'staff_melissa').ok).toBe(true);
    expect(game.rotate('counter_2', 'staff_azlan').ok).toBe(true);
    finish(game);
    const result = game.getState().result!;
    expect(result.served).toBeGreaterThanOrEqual(result.targetServed);
    expect(result.minCounterEnergy).toBeCloseTo(32, 0);
    expect(result.passed).toBe(false);
    expect(result.stars).toBe(0);
  });

  it('defines three difficulty presets with distinct targets, energy requirements and rotation budgets', () => {
    expect(SHIFT_DIFFICULTIES.map((d) => d.id)).toEqual(['practice', 'standard', 'peak']);
    const practice = shiftDifficulty('practice');
    const standard = shiftDifficulty('standard');
    const peak = shiftDifficulty('peak');
    expect(standard.config).toEqual(SHIFT_GAME_CONFIG);
    expect(shiftDifficulty('unknown').id).toBe('standard');
    expect(practice.label).toBe('Latihan');
    expect(peak.label).toBe('Puncak');
    expect(practice.config.targetServed).toBeLessThan(standard.config.targetServed);
    expect(peak.config.targetServed).toBeGreaterThan(standard.config.targetServed);
    expect(practice.config.minEnergyToPass).toBeLessThan(standard.config.minEnergyToPass);
    expect(peak.config.minEnergyToPass).toBeGreaterThan(standard.config.minEnergyToPass);
    expect(peak.config.maxRotations).toBeLessThan(standard.config.maxRotations);
    for (const def of SHIFT_DIFFICULTIES) {
      expect(def.config.minEnergyToPass).toBeLessThanOrEqual(def.config.calmEnergyTarget);
      expect(def.config.targetServed).toBeGreaterThan(0);
    }
  });

  it('makes each difficulty playable and makes a no-rotation shift fail on every difficulty', () => {
    for (const def of SHIFT_DIFFICULTIES) {
      const sim = makeShiftSim();
      const game = new ShiftGame(sim, eligibility, def.config);
      game.start();
      advanceTo(game, 60);
      expect(game.rotate('counter_1', 'staff_melissa').ok).toBe(true);
      expect(game.rotate('counter_2', 'staff_azlan').ok).toBe(true);
      finish(game);
      const result = game.getState().result!;
      expect(result.passed).toBe(true);
      expect(result.served).toBeGreaterThanOrEqual(def.config.targetServed);
      expect(result.minCounterEnergy).toBeGreaterThanOrEqual(def.config.minEnergyToPass);
      expect(result.stars).toBe(3);
    }
    for (const def of SHIFT_DIFFICULTIES) {
      const sim = makeShiftSim();
      const game = new ShiftGame(sim, eligibility, def.config);
      game.start();
      finish(game);
      const result = game.getState().result!;
      expect(result.passed).toBe(false);
      expect(result.minCounterEnergy).toBeLessThan(def.config.minEnergyToPass);
    }
  });

  it('makes the peak preset stricter than the standard preset', () => {
    const standard = makeShiftSim();
    const standardGame = new ShiftGame(standard, eligibility, shiftDifficulty('standard').config);
    standardGame.start();
    advanceTo(standardGame, 45);
    expect(standardGame.rotate('counter_1', 'staff_melissa').ok).toBe(true);
    expect(standardGame.rotate('counter_2', 'staff_azlan').ok).toBe(true);
    finish(standardGame);
    expect(standardGame.getState().result?.passed).toBe(true);

    const peak = makeShiftSim();
    const peakGame = new ShiftGame(peak, eligibility, shiftDifficulty('peak').config);
    peakGame.start();
    advanceTo(peakGame, 45);
    expect(peakGame.rotate('counter_1', 'staff_melissa').ok).toBe(true);
    expect(peakGame.rotate('counter_2', 'staff_azlan').ok).toBe(true);
    finish(peakGame);
    expect(peakGame.getState().result?.passed).toBe(false);
  });

  it('clamps the shift at its duration and stops accepting rotations afterwards', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    game.tick(1000);
    expect(game.phase).toBe('ended');
    expect(game.elapsedSeconds).toBeCloseTo(120, 1);
    expect(sim.getSnapshot().time).toBeCloseTo(120, 1);
    expect(game.rotate('counter_1', 'staff_melissa').ok).toBe(false);
    expect(game.getState().result?.elapsedSeconds).toBeCloseTo(120, 1);
  });
});
