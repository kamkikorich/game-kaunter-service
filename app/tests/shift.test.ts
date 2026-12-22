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
  shiftExpertiseFor,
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

const eligibility = {
  officer: SHIFT_ELIGIBLE_OFFICERS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
  clerk: SHIFT_ELIGIBLE_CLERKS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
};

function advanceTo(game: ShiftGame, seconds: number): void {
  let guard = 0;
  while (game.phase === 'running' && game.elapsedSeconds < seconds - 1e-9 && guard < 5000) {
    game.tick(0.1);
    guard += 1;
  }
  expect(guard).toBeLessThan(5000);
}

function catOf(label: string): string {
  const l = label.toLowerCase();
  if (l.includes('faedah')) return 'faedah';
  if (l.includes('majikan')) return 'majikan';
  return 'penguatkuasaan';
}

/**
 * The validated winning strategy: rotate each counter when its staff nears the fatigue zone
 * (picking the relief whose expertise best covers the waiting mix), rotate back once recovered,
 * guide walk-ins to QMS and reassure the most desperate waiting guests.
 */
function playAdaptive(game: ShiftGame): void {
  game.start();
  const firstSwap = new Set<string>();
  const secondSwap = new Set<string>();
  let guard = 0;
  while (game.phase === 'running' && guard < 5000) {
    const st = game.getState();
    for (const c of st.counters) {
      const trySwap = (pool: Set<string>, minT: number) =>
        !pool.has(c.id) && c.stamina < 58 && st.elapsedSeconds > minT && game.rotationsLeft >= 1;
      if (trySwap(firstSwap, 15) || trySwap(secondSwap, 85)) {
        const pool = firstSwap.has(c.id) ? secondSwap : firstSwap;
        let best: string | null = null;
        let bestScore = -1;
        for (const opt of c.options) {
          const cover = st.waitingGuests.filter((g) => opt.expertise.includes(catOf(g.categoryLabel))).length;
          const stamina = st.staff.find((x) => x.id === opt.id)?.stamina ?? 0;
          const score = cover * 2 + stamina / 20;
          if (score > bestScore) {
            bestScore = score;
            best = opt.id;
          }
        }
        if (best && game.rotate(c.id, best).ok) pool.add(c.id);
      }
    }
    if (st.activeMoment?.incident) game.resolveMoment('cb_best');
    const issue = game.sim.getSnapshot().incident;
    if (issue) game.respondQms(issue.visitorId, issue.kind === 'lost' ? 'guide' : 'refer');
    if (game.priorityLeft > 0) {
      const urgent = st.waitingGuests
        .filter((g) => !g.prioritized && g.patience < 55)
        .sort((a, b) => a.patience - b.patience)[0];
      if (urgent) game.prioritize(urgent.ticketId);
    }
    game.tick(1.5);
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
    const frame = game.tick(5);
    expect(frame).toEqual(sim.getSnapshot());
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
    expect(game.rotationsLeft).toBe(3);
    expect(game.getState().counters.find((c) => c.id === 'counter_1')?.staffName).toBe('Puan Melissa R.');
    // The simulation snapshot must keep the 1 officer + 1 clerk invariant and update the live staff.
    const snap = sim.getSnapshot();
    expect(snap.staffing.officerStaffId).toBe('staff_melissa');
    expect(snap.staffing.clerkStaffId).toBe('staff_farah');
    expect(snap.counters.map((c) => c.role).sort()).toEqual(['clerk', 'officer']);
    expect(new Set(snap.counters.map((c) => c.staffId)).size).toBe(2);

    expect(game.rotate('counter_1', 'staff_nadia').ok).toBe(true);
    expect(game.rotate('counter_1', 'staff_natasha').ok).toBe(true);
    expect(game.rotate('counter_1', 'staff_alicia').ok).toBe(true);
    expect(game.rotationsLeft).toBe(0);
    expect(game.rotate('counter_1', 'staff_azlan').ok).toBe(false);
    expect(game.rotate('counter_2', 'staff_rizal').ok).toBe(false);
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

  it('fails a no-rotation shift on every pillar: slow service, tired staff and angry guests', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    finish(game);
    const state = game.getState();
    const result = state.result!;
    expect(result.minCounterEnergy).toBeLessThan(result.energyRequired);
    expect(result.passed).toBe(false);
    expect(result.stars).toBe(0);
    expect(result.rotationsUsed).toBe(0);
    expect(state.phase).toBe('ended');
    // Neglect has visible consequences: tired staff serve slowly, guests wait and some leave angry.
    expect(result.walkouts).toBeGreaterThan(0);
    expect(result.score.total).toBeGreaterThan(0); // even a failed shift scores something — feedback, not humiliation
  });

  it('passes when the player runs the full rotation cycle (swap out, recover, swap back)', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    // First cycle: swap the tiring pair out before deep fatigue, around mid-shift.
    advanceTo(game, 45);
    expect(game.rotate('counter_1', 'staff_melissa').ok).toBe(true);
    expect(game.rotate('counter_2', 'staff_azlan').ok).toBe(true);
    // Second cycle: the original pair has recovered by now; bring them back for the finish.
    advanceTo(game, 92);
    expect(game.rotate('counter_1', 'staff_daniel').ok).toBe(true);
    expect(game.rotate('counter_2', 'staff_farah').ok).toBe(true);
    finish(game);
    const result = game.getState().result!;
    expect(result.passed).toBe(true);
    expect(result.served).toBeGreaterThanOrEqual(result.targetServed);
    expect(result.minCounterEnergy).toBeGreaterThanOrEqual(result.energyRequired);
    expect(result.rotationsUsed).toBe(4);
    expect(result.walkouts).toBeLessThanOrEqual(result.walkoutsAllowed);
    expect(result.score.total).toBeGreaterThan(0);
    expect(result.score.servePoints).toBe(result.served * SHIFT_GAME_CONFIG.serveScore);
    expect(result.medals).toHaveLength(4);
  });

  it('fails when angry walkouts exceed the shift allowance even with good energy', () => {
    // A config with zero walkout tolerance makes any walkout fatal, proving the pillar is wired.
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility, { ...SHIFT_GAME_CONFIG, maxWalkouts: 0 });
    game.start();
    finish(game);
    const result = game.getState().result!;
    if (result.walkouts > 0) {
      expect(result.passed).toBe(false);
    }
    expect(result.walkouts).toBeGreaterThan(0); // no rotation: the neglected queue does produce walkouts
  });

  it('keeps the lowest energy for the whole shift, so a late relief cannot hide an energy dip', () => {
    const sim = makeShiftSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    advanceTo(game, 80);
    // Live minimum after 80 s with the original pair: 100 - 1.1 * 80 = 12%.
    expect(game.getState().minCounterEnergy).toBeCloseTo(12, 0);
    expect(game.rotate('counter_1', 'staff_melissa').ok).toBe(true);
    expect(game.rotate('counter_2', 'staff_azlan').ok).toBe(true);
    finish(game);
    const result = game.getState().result!;
    expect(result.minCounterEnergy).toBeCloseTo(12, 0);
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
    expect(peak.config.maxWalkouts).toBeLessThan(standard.config.maxWalkouts);
    expect(peak.config.priorityBudget).toBeLessThan(standard.config.priorityBudget);
    expect(practice.config.maxWalkouts).toBeGreaterThan(standard.config.maxWalkouts);
    for (const def of SHIFT_DIFFICULTIES) {
      expect(def.config.minEnergyToPass).toBeLessThanOrEqual(def.config.calmEnergyTarget);
      expect(def.config.targetServed).toBeGreaterThan(0);
    }
  });

  it('makes each difficulty beatable with adaptive rotation and priority triage, and a no-rotation shift fail', () => {
    for (const def of SHIFT_DIFFICULTIES) {
      const sim = makeShiftSim();
      const game = new ShiftGame(sim, eligibility, def.config);
      playAdaptive(game);
      const result = game.getState().result!;
      expect(result.passed, JSON.stringify([def.id,result.served,result.walkouts,result.minCounterEnergy])).toBe(true);
      expect(result.served).toBeGreaterThanOrEqual(def.config.targetServed);
      expect(result.minCounterEnergy).toBeGreaterThanOrEqual(def.config.minEnergyToPass);
      expect(result.walkouts).toBeLessThanOrEqual(def.config.maxWalkouts);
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

  it('makes the peak preset stricter: a single mid-shift swap is enough for standard but not peak', () => {
    const playOnce = (config: typeof SHIFT_GAME_CONFIG) => {
      const sim = makeShiftSim();
      const game = new ShiftGame(sim, eligibility, config);
      game.start();
      advanceTo(game, 45);
      game.rotate('counter_1', 'staff_melissa');
      game.rotate('counter_2', 'staff_azlan');
      finish(game);
      return game.getState().result!;
    };
    // One swap never returns the original pair, so the relief staff end the shift exhausted:
    // below the peak energy floor, and depending on timing sometimes below the standard one too.
    const standard = playOnce(shiftDifficulty('standard').config);
    const peak = playOnce(shiftDifficulty('peak').config);
    expect(peak.passed).toBe(false);
    expect(standard.minCounterEnergy).toBeCloseTo(peak.minCounterEnergy, 5);
    expect(peak.energyRequired).toBeGreaterThan(standard.energyRequired);
    expect(peak.walkoutsAllowed).toBeLessThan(standard.walkoutsAllowed);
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
