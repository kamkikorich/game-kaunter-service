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
import { ShiftGame, SHIFT_GAME_CONFIG } from '../src/game/ShiftGame';
import { buildShiftDebrief } from '../src/game/shiftMoments';

function makeGame(eventSeed?: number, longLine = false): ShiftGame {
  const shift = scenarioById('shift');
  const sim = new QueueSimulation(longLine ? { ...shift, initialWaiting: 5 } : shift, {
    counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
    seatIds: [...ORDERED_SEAT_IDS],
    queueCapacity: longLine ? 5 : DEFAULT_QUEUE_CAPACITY,
    overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
  });
  return new ShiftGame(sim, {
    officer: SHIFT_ELIGIBLE_OFFICERS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
    clerk: SHIFT_ELIGIBLE_CLERKS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
  }, { ...SHIFT_GAME_CONFIG, eventSeed });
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

describe('live shift clock and challenge rewards', () => {
  it('varies the best answer position without changing the outcome or daily repeatability', () => {
    const play = (seed: number) => {
      const game = makeGame(seed);
      game.start();
      advanceTo(game, 22.5);
      const ids = game.getState().activeMoment!.options.map(o => o.id);
      expect(game.resolveMoment('heard_best').scoreDelta).toBe(80);
      return ids;
    };
    expect(play(6)).toEqual(play(6));
    expect(new Set([1, 2, 3, 4, 5, 6].map(seed => play(seed).indexOf('heard_best'))).size).toBeGreaterThan(1);
  });

  it('decrements assist and decision timers at 60 fps and clears expired decisions', () => {
    const game = makeGame();
    game.start();
    const frames = (n: number) => { for (let i = 0; i < n; i++) game.tick(1 / 60); };
    frames(600);
    const assist = game.getState().activeAssist!;
    frames(6);
    expect(game.getState().activeAssist?.remainingSeconds).toBeCloseTo(assist.durationSeconds - 0.1, 4);
    frames(714);
    expect(game.getState().activeMoment?.id).toBe('m_heard');
    frames(60);
    expect(game.getState().activeMoment?.remainingSeconds).toBeCloseTo(15);
    frames(960);
    expect(game.getState().quickTask).toBeNull();
    frames(1980);
    expect(game.getState().activeMoment).toBeNull();
    expect(game.getState().quickTask?.slot).toBe(1);
  });

  it('preserves the historic minimum energy when a pair restores both staff', () => {
    const game = makeGame(2);
    game.start();
    game.tick(13);
    const before = game.getState();
    const t = before.quickTask!;
    const pair = t.keys.map((_, i) => i).filter(i => t.keys.indexOf(t.keys[i]) !== t.keys.lastIndexOf(t.keys[i]));
    expect(game.tapQuickTask(0, pair[0])).toBe('correct');
    expect(game.tapQuickTask(0, pair[1])).toMatchObject({ energy: 8 });
    const after = game.getState();
    expect(after.minCounterEnergy).toBe(before.minCounterEnergy);
    expect(after.staff.filter(s => s.atCounter && s.stamina > before.minCounterEnergy)).toHaveLength(2);
    expect(after.xp - before.xp).toBe(50);
    expect(after.liveScore - before.liveScore).toBe(100);
    game.tick(59);
    expect(game.getState().activeMoment).toBeNull();
    expect(game.getState().quickTask?.slot).toBe(1);
    game.tick(120);
    expect(game.getState().result?.quickPerfect).toBe(1);
    expect(game.tapQuickTask(0, pair[1])).toBe('inactive');
  });
});

describe('floor coordinator', () => {
  it('shortens only the chosen service, rewards a single handoff and preserves the energy floor', () => {
    const game = makeGame();
    game.start();
    game.tick(5);
    const before = game.getState();
    const tickets = game.sim.getSnapshot().tickets;
    const guest = tickets.find(t => t.state === 'waiting' && t.location.kind === 'queue')!;
    expect(game.collectFile('missing')).toBe(false);
    expect(game.collectFile(guest.id)).toBe(true);
    expect(game.collectFile(guest.id)).toBe(false);
    expect(game.deliverFile('missing')).toBeNull();
    expect(game.carryingFile).toBe(guest.id);
    expect(game.deliverFile('counter_1')).toBeNull();
    const pages = game.fileReview!.sheets;
    expect(game.inspectSheet('stale', 0)).toBe('inactive');
    expect(game.inspectSheet(guest.id, pages.findIndex(s => s.kind === 'original'))).toBe('wrong');
    expect(game.inspectSheet(guest.id, pages.findIndex(s => s.kind === 'copy' && s.value === guest.number))).toBe('ready');
    expect(game.inspectSheet(guest.id, 0)).toBe('inactive');
    expect(game.deliverFile('counter_1')).toMatchObject({points: 60, seconds: 4});
    expect(game.deliverFile('counter_1')).toBeNull();
    expect(game.collectFile(guest.id)).toBe(false);
    const after = game.getState();
    const updated = game.sim.getSnapshot().tickets;
    for (const old of tickets.filter(t => t.serviceEndsAt !== null)) {
      expect(updated.find(t => t.id === old.id)?.serviceEndsAt).toBeCloseTo(old.serviceEndsAt! - (old.counterId === 'counter_1' ? 4 : 0));
    }
    expect(updated.find(t => t.id === guest.id)?.preferredCounterId).toBe('counter_1');
    expect(after.liveScore - before.liveScore).toBe(60);
    expect(after.xp - before.xp).toBe(20);
    expect(after.minCounterEnergy).toBe(before.minCounterEnergy);
    expect(after.counters[0].stamina).toBeGreaterThan(before.counters[0].stamina);
    expect(after.counters[1].stamina).toBe(before.counters[1].stamina);
    game.tick(120);
    expect(game.getState().result?.filesDelivered).toBe(1);
    game.start();
    expect(game.collectFile(guest.id)).toBe(true);
  });

  it('grants the first-try bonus only at handoff and never changes the QMS order', () => {
    const game = makeGame();
    game.start();
    const before = game.getState();
    const file = before.waitingGuests[0];
    expect(game.collectFile(file.ticketId)).toBe(true);
    const review = game.fileReview!;
    const correct = review.sheets.findIndex(s => s.kind === 'copy' && s.value === file.number);
    expect(game.inspectSheet(file.ticketId, correct)).toBe('ready');
    expect(game.getState().xp).toBe(before.xp);
    expect(game.deliverFile('counter_2')).toMatchObject({points:90, perfect:true});
    expect(game.getState().xp).toBe(before.xp + 30);
    expect(game.getState().liveScore).toBe(before.liveScore + 90);
    expect(game.getState().waitingGuests[0].ticketId).toBe(file.ticketId);
    game.tick(120);
    expect(game.getState().result?.filesPerfect).toBe(1);
    game.start();
    expect(game.getState().xp).toBe(0);
    expect(game.fileReview).toBeNull();
  });

  it('applies three distinct guest reactions without reordering the waiting line', () => {
    for (const seq of [3, 4, 5]) {
      const game = makeGame(1, true);
      game.start();
      game.tick(10);
      const snapshot = game.sim.getSnapshot();
      const ticket = snapshot.tickets.find(t => t.sequence === seq)!;
      const byId = (id: string) => game.sim.getSnapshot().tickets.find(t => t.id === id)!;
      const before = game.getState().waitingGuests.map(t => t.ticketId);
      expect(game.collectFile(ticket.id)).toBe(true);
      const slot = game.fileReview!.sheets.findIndex(s => s.kind === 'copy' && s.value === ticket.number);
      expect(game.inspectSheet(ticket.id, slot)).toBe('ready');
      expect(game.deliverFile('counter_1')).toBeTruthy();
      const after = byId(ticket.id);
      expect(after.patience).toBeCloseTo(Math.min(100, ticket.patience + (seq === 3 ? 20 : 12)), 1);
      expect(after.serviceBoost).toBe(seq === 4 ? 0.85 : 1);
      for (const other of snapshot.tickets.filter(t => t.id !== ticket.id && t.state === 'waiting')) {
        expect(byId(other.id).patience).toBeCloseTo(other.patience + (seq === 5 ? 3 : 0), 1);
      }
      expect(game.getState().waitingGuests.map(t => t.ticketId)).toEqual(before);
    }
  });

  it('requires the assigned counter after a call and discards abandoned files', () => {
    const game = makeGame();
    game.start();
    const getGuest = () => game.sim.getSnapshot().tickets.find(t => t.id === id);
    const id = game.sim.getSnapshot().tickets.find(t => t.location.kind === 'queue')!.id;
    expect(game.collectFile(id)).toBe(true);
    const index = game.fileReview!.sheets.findIndex(s => s.kind === 'copy' && s.value === getGuest()!.number);
    expect(game.inspectSheet(id, index)).toBe('ready');
    for (let t = 0; t < 60 && !getGuest()?.counterId; t++) game.tick(1);
    const counter = getGuest()!.counterId;
    expect(counter).toBeTruthy();
    expect(game.deliverFile(counter === 'counter_1' ? 'counter_2' : 'counter_1')).toBeNull();
    game.tick(70);
    expect(game.carryingFile).toBeNull();
    expect(game.deliverFile(counter!)).toBeNull();
  });
});

describe('QMS scoring and replay', () => {
  it('charges one mistake, credits one recovery and clears the incident on replay', () => {
    const game = makeGame();
    game.start();
    game.tick(6);
    const first = game.sim.getSnapshot().incident!;
    const base = game.getState();
    expect(game.respondQms(first.visitorId, 'wait')).toBe(true);
    expect(game.respondQms(first.visitorId, 'wait')).toBe(false);
    expect(game.getState().liveScore).toBe(base.liveScore - 40);
    expect(game.respondQms(first.visitorId, 'guide')).toBe(true);
    expect(game.respondQms(first.visitorId, 'guide')).toBe(false);
    expect(game.getState().liveScore).toBe(base.liveScore + 40);
    expect(game.getState().xp).toBe(base.xp + 25);
    game.tick(120);
    expect(game.getState().result?.qms).toEqual({ helped: 1, missed: 1, mistakes: 1 });
    game.start();
    expect(game.getState().xp).toBe(0);
    expect(game.sim.getSnapshot().incident).toBeNull();
    expect(game.respondQms(first.visitorId, 'guide')).toBe(false);
  });
});

describe('counter safety incidents', () => {
  function arrive(seed: number) {
    const game = makeGame(seed);
    game.start();
    advanceTo(game, 54);
    return game;
  }

  it.each([[1, 'papers'], [2, 'threat']] as const)('keeps the real customer at their desk, seed %i', (seed, kind) => {
    const game = arrive(seed);
    const m = game.getState().activeMoment!;
    expect(m.incident).toBe(kind);
    const before = game.sim.getSnapshot();
    expect(before.tickets.find(t => t.id === m.ticketId)).toMatchObject({ state: 'serving', number: m.ticketNumber });
    expect(game.resolveMoment('alert_best').ok).toBe(false);
    expect(game.resolveMoment('cb_best')).toMatchObject({ ok: true, scoreDelta: 90 });
    expect(game.resolveMoment('cb_best').ok).toBe(false);
    expect(game.sim.getSnapshot().counters).toEqual(before.counters);
    advanceTo(game, 65);
    expect(game.getState().activeMoment).toBeNull();
    expect(game.getState().momentsBest).toBe(1);
    advanceTo(game, 120);
    expect(game.getState().result?.safetyReport).toBeTruthy();
  });

  it('escalates once, rejects stale taps, and awards less for recovery than prevention', () => {
    const game = arrive(2);
    const before = game.getState();
    expect(game.resolveMoment('cb_poor').scoreDelta).toBe(-40);
    expect(game.getState().activeMoment).toMatchObject({ incident: 'fist', ticketId: before.activeMoment!.ticketId });
    expect(game.resolveMoment('cb_poor').ok).toBe(false);
    expect(game.resolveMoment('cb_best').ok).toBe(false);
    expect(game.resolveMoment('alert_best').scoreDelta).toBe(25);
    expect(game.getState().liveScore - before.liveScore).toBe(-15);
    expect(game.getState().momentsAnswered).toBe(1);
    expect(game.getState().momentsBest).toBe(0);
    expect(game.resolveMoment('alert_best').ok).toBe(false);
  });

  it('keeps the other desk running, clears the alert on timeout and resets on replay', () => {
    const game = arrive(1);
    const id = game.getState().activeMoment!.ticketId!;
    const desk = game.sim.getSnapshot().counters.find(c => c.ticketId === id)!;
    const other = () => game.sim.getSnapshot().counters.find(c => c.id !== desk.id)!;
    const initial = other();
    advanceTo(game, 69.5);
    expect(game.getState().activeMoment?.incident).toBe('fist');
    expect(game.sim.getSnapshot().tickets.find(t => t.id === id)?.state).toBe('serving');
    expect(other()).not.toEqual(initial);
    advanceTo(game, 72);
    expect(game.getState().quickTask?.slot).toBe(1);
    expect(game.resolveMoment('alert_best').ok).toBe(false);
    advanceTo(game, 120);
    expect(game.getState().result?.safetyReport).toContain('amaran');
    game.start();
    expect(game.getState().activeMoment).toBeNull();
    expect(game.getState().result).toBeNull();
  });
});

describe('lobby response and bystanders', () => {
  it('sends the supervisor only when a complaint is referred and clears the arrival after the visit', () => {
    for (const option of ['heard_best', 'heard_ok', 'heard_poor']) {
      const game = makeGame();
      game.start();
      advanceTo(game, 22.5);
      const incident = game.getState().activeMoment!;
      const before = game.sim.getSnapshot().counters;
      expect(game.resolveMoment(option).ok).toBe(true);
      if (option === 'heard_ok') expect(game.intervention.dispatch).toBeNull();
      else expect(game.intervention.dispatch).toMatchObject({ role:'supervisor', ticketId:incident.ticketId, counterId:null });
      expect(game.sim.getSnapshot().counters).toEqual(before);
      expect(game.intervention.witness).toBeNull();
      advanceTo(game, 32);
      expect(game.intervention.dispatch).toBeNull();
    }
  });

  it.each([[1,'supervisor'],[2,'guard']] as const)('handles seed %i with a %s and one optional privacy bonus', (seed, role) => {
    const game = makeGame(seed);
    game.start();
    advanceTo(game, 54);
    const incident = game.getState().activeMoment!;
    const witness = game.intervention.witness!;
    const before = game.sim.getSnapshot();
    expect(before.tickets.find(t=>t.id === witness.id)?.state).toBe('waiting');
    expect(game.requestPrivacy(witness.id)).toBe(false);
    expect(game.resolveMoment('cb_best').ok).toBe(true);
    expect(game.intervention.dispatch).toMatchObject({ role, ticketId:incident.ticketId, counterId:incident.counterId });
    const points = game.getState().liveScore;
    expect(game.requestPrivacy('wrong')).toBe(false);
    expect(game.requestPrivacy(witness.id)).toBe(true);
    expect(game.requestPrivacy(witness.id)).toBe(false);
    expect(game.getState().liveScore - points).toBe(25);
    expect(game.sim.getSnapshot().counters).toEqual(before.counters);
    expect(game.intervention.witness).toBeNull();
    advanceTo(game, 120);
    expect(game.getState().result?.privacyBonus).toBe(25);
    game.start();
    expect(game.intervention.privacyBonus).toBe(0);
    expect(game.intervention.dispatch).toBeNull();
  });

  it('dispatches a guard after escalation and ends filming on a QMS call or the response deadline', () => {
    const game = makeGame(1);
    game.start();
    advanceTo(game, 54);
    const witness = game.intervention.witness!.id;
    game.resolveMoment('cb_poor');
    expect(game.intervention.dispatch).toBeNull();
    game.resolveMoment('alert_best');
    expect(game.intervention.dispatch?.role).toBe('guard');
    for (let i = 0; i < 18; i++) {
      game.tick(.5);
      const t = game.sim.getSnapshot().tickets.find(t=>t.id===witness);
      if (t?.state !== 'waiting' || game.elapsedSeconds >= 60.4) expect(game.intervention.witness).toBeNull();
    }
    expect(game.requestPrivacy(witness)).toBe(false);
    expect(game.intervention.dispatch).toBeNull();
  });
});

it('uses the original alert deadline even if fast-forwarding past both decisions', () => {
  const game = makeGame(1);
  game.start();
  advanceTo(game, 54);
  const id = game.getState().activeMoment!.ticketId;
  game.tick(17);
  expect(game.intervention.dispatch).toMatchObject({ started:70, role:'guard', ticketId:id });
  expect(game.sim.getSnapshot().tickets.find(t => t.id === id)?.state).toBe('serving');
  game.tick(9);
  expect(game.intervention.dispatch).toBeNull();
  expect(game.sim.getSnapshot().counters.every(c => c.ticketId !== id)).toBe(true);
});
