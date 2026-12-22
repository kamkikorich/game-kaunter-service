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

function makeSim(): QueueSimulation {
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

describe('QueueSimulation triage routing & service boost', () => {
  it('routes a waiting guest to the preferred counter and applies specialist speed boost', () => {
    const sim = makeSim();
    sim.setCounterExpertise('counter_1', ['faedah']);
    sim.setCounterExpertise('counter_2', ['majikan']);
    sim.advance(6);
    const waiting = sim.getSnapshot().tickets.filter((t) => t.state === 'waiting');
    expect(waiting.length).toBeGreaterThan(0);

    const target = waiting[waiting.length - 1];
    expect(sim.routeTicket(target.id, 'counter_1')).toBe(true);
    expect(sim.boostTicketService(target.id, 0.85)).toBe(true);
    // Clamped to >= 0.65
    expect(sim.boostTicketService(target.id, 0.1)).toBe(true);

    const updated = sim.getSnapshot().tickets.find((t) => t.id === target.id)!;
    expect(updated.preferredCounterId).toBe('counter_1');
    expect(updated.serviceBoost).toBe(0.65);

    const routedEvent = sim.getEvents(10).find((e) => e.type === 'routed' && e.ticketId === target.id);
    expect(routedEvent).toBeTruthy();
  });

  it('rejects invalid counter or non-waiting ticket cleanly', () => {
    const sim = makeSim();
    expect(sim.routeTicket('missing', 'counter_1')).toBe(false);
    const first = sim.getSnapshot().tickets[0];
    expect(sim.routeTicket(first.id, 'counter_99')).toBe(false);
  });
});

describe('ShiftGame triage routing & Tap-to-Assist', () => {
  it('awards +40 once for specialist triage match and 0 for mismatch', () => {
    const sim = makeSim();
    const game = new ShiftGame(sim, eligibility);
    game.start();
    game.tick(5);

    const st = game.getState();
    const c1 = st.counters.find((c) => c.id === 'counter_1')!;
    const guest = st.waitingGuests.find((g) => c1.expertise.includes(g.category)) ?? st.waitingGuests[0];
    expect(guest).toBeTruthy();

    const beforeScore = game.getState().liveScore;
    const isMatch = c1.expertise.includes(guest.category);
    const r1 = game.routeGuest(guest.ticketId, 'counter_1');
    expect(r1.ok).toBe(true);
    expect(r1.matched).toBe(isMatch);
    expect(r1.scoreDelta).toBe(isMatch ? 40 : 0);

    // Calling routeGuest again on the same ticket must never double-count score.
    const r2 = game.routeGuest(guest.ticketId, 'counter_1');
    expect(r2.ok).toBe(true);
    expect(r2.scoreDelta).toBe(0);

    const after = game.getState();
    expect(after.triageMatches).toBe(isMatch ? 1 : 0);
    expect(after.liveScore).toBe(beforeScore + (isMatch ? 40 : 0));
  });

  it('spawns Tap-to-Assist at t=10s, awards score on tap, and expires neutrally if ignored', () => {
    const sim1 = makeSim();
    const g1 = new ShiftGame(sim1, eligibility);
    g1.start();
    g1.tick(10.5);

    const s1 = g1.getState();
    expect(s1.activeAssist).not.toBeNull();
    const task = s1.activeAssist!;
    const beforeScore = s1.liveScore;
    const res = g1.resolveAssist(task.ticketId);
    expect(res.ok).toBe(true);
    expect(res.scoreDelta).toBe(task.scoreDelta);

    const after1 = g1.getState();
    expect(after1.activeAssist).toBeNull();
    expect(after1.assistsCompleted).toBe(1);
    expect(after1.liveScore).toBe(beforeScore + task.scoreDelta);

    // Ignored assist expires with zero penalty.
    const sim2 = makeSim();
    const g2 = new ShiftGame(sim2, eligibility);
    g2.start();
    g2.tick(10.5);
    expect(g2.getState().activeAssist).not.toBeNull();
    const scoreWhileOpen = g2.getState().liveScore;
    g2.tick(10);
    expect(g2.getState().activeAssist).toBeNull();
    expect(g2.getState().assistsCompleted).toBe(0);
    expect(g2.getState().liveScore).toBeGreaterThanOrEqual(scoreWhileOpen);
  });
});
