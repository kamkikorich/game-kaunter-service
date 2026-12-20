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
import { ShiftGame } from '../src/game/ShiftGame';
import { buildShiftDebrief } from '../src/game/shiftMoments';

function makeGame(): ShiftGame {
  const sim = new QueueSimulation(scenarioById('shift'), {
    counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
    seatIds: [...ORDERED_SEAT_IDS],
    queueCapacity: DEFAULT_QUEUE_CAPACITY,
    overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
  });
  return new ShiftGame(sim, {
    officer: SHIFT_ELIGIBLE_OFFICERS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
    clerk: SHIFT_ELIGIBLE_CLERKS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
  });
}

function advanceTo(game: ShiftGame, targetSeconds: number): void {
  let guard = 0;
  while (game.phase === 'running' && game.elapsedSeconds < targetSeconds - 1e-9 && guard < 2000) {
    game.tick(0.5);
    guard += 1;
  }
}

describe('shift Hiver training moments & debrief', () => {
  it('triggers HEARD, Curveball, and Branch Point moments at scheduled times', () => {
    const game = makeGame();
    game.start();
    expect(game.getState().activeMoment).toBeNull();

    advanceTo(game, 22.5);
    expect(game.getState().activeMoment?.id).toBe('m_heard');
    expect(game.resolveMoment('heard_best').ok).toBe(true);
    expect(game.getState().activeMoment).toBeNull();

    advanceTo(game, 54.5);
    expect(game.getState().activeMoment?.id).toBe('m_curveball');
    expect(game.resolveMoment('cb_best').ok).toBe(true);

    advanceTo(game, 86.5);
    expect(game.getState().activeMoment?.id).toBe('m_branch');
    expect(game.resolveMoment('br_best').ok).toBe(true);

    const state = game.getState();
    expect(state.momentsAnswered).toBe(3);
    expect(state.momentsBest).toBe(3);
  });

  it('adjusts patience and skill bonus score when a moment is resolved', () => {
    const game = makeGame();
    game.start();
    advanceTo(game, 22.5);
    const before = game.getState();
    const targetId = before.activeMoment?.ticketId;
    const targetBefore = before.waitingGuests.find((g) => g.ticketId === targetId)?.patience ?? 0;

    const res = game.resolveMoment('heard_best');
    expect(res.ok).toBe(true);
    expect(res.scoreDelta).toBe(80);
    const after = game.getState();
    const targetAfter = after.waitingGuests.find((g) => g.ticketId === targetId)?.patience ?? 0;
    expect(targetAfter).toBeGreaterThanOrEqual(targetBefore);
    expect(after.liveScore - before.liveScore).toBe(80);
  });

  it('expires unanswered moments neutrally with zero score penalty', () => {
    const game = makeGame();
    game.start();
    advanceTo(game, 22.5);
    expect(game.getState().activeMoment?.id).toBe('m_heard');
    const scoreWhileOpen = game.getState().liveScore;
    advanceTo(game, 40);
    expect(game.getState().activeMoment).toBeNull();
    expect(game.getState().momentsAnswered).toBe(0);
    expect(game.resolveMoment('heard_best').ok).toBe(false);
    expect(game.getState().liveScore).toBeGreaterThanOrEqual(scoreWhileOpen);
  });

  it('produces distinct debrief feedback for strong vs weak runs', () => {
    const strong = buildShiftDebrief({
      passed: true,
      served: 10,
      targetServed: 9,
      minCounterEnergy: 48,
      energyRequired: 35,
      walkouts: 0,
      walkoutsAllowed: 2,
      avgWaitSeconds: 28,
      calmWaitTarget: 45,
      outcomes: [
        { momentId: 'm_heard', title: 'Test', technique: 'HEARD', quality: 'best', scoreDelta: 80, patienceDelta: 22, coachTip: 'tip' },
      ],
    });
    expect(strong.some((i) => i.kind === 'good')).toBe(true);
    expect(strong.every((i) => i.kind === 'good')).toBe(true);

    const weak = buildShiftDebrief({
      passed: false,
      served: 6,
      targetServed: 9,
      minCounterEnergy: 12,
      energyRequired: 35,
      walkouts: 3,
      walkoutsAllowed: 2,
      avgWaitSeconds: 58,
      calmWaitTarget: 45,
      outcomes: [
        { momentId: 'm_heard', title: 'Pelanggan resah', technique: 'Defensif', quality: 'poor', scoreDelta: -40, patienceDelta: -16, coachTip: 'Elak defensif' },
      ],
    });
    expect(weak.some((i) => i.kind === 'tip')).toBe(true);
    expect(weak.some((i) => i.detail.includes('Elak defensif'))).toBe(true);
  });
});
