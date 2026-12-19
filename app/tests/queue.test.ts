import { describe, expect, it } from 'vitest';
import {
  COUNTER_STAFF_CONFIG,
  DEFAULT_OVERFLOW_CAPACITY,
  DEFAULT_QUEUE_CAPACITY,
  QueueSimulation,
  SCENARIOS,
  scenarioById,
  validateCounterStaffing,
  type QueueSimConfig,
  type QueueSnapshot,
  type ScenarioDefinition,
  type TicketLocation,
} from '../src/sim/queue';
import { ORDERED_SEAT_IDS } from '../src/data/layout';

function makeConfig(overrides: Partial<QueueSimConfig> = {}): QueueSimConfig {
  return {
    counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
    seatIds: [...ORDERED_SEAT_IDS],
    queueCapacity: DEFAULT_QUEUE_CAPACITY,
    overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
    ...overrides,
  };
}

function customScenario(overrides: Partial<ScenarioDefinition>): ScenarioDefinition {
  return { ...scenarioById('calm'), ...overrides };
}

function assertInvariants(snap: QueueSnapshot, config: QueueSimConfig): void {
  // Staffing: exactly two counters, one officer and one clerk, always distinct.
  expect(snap.counters).toHaveLength(2);
  expect(snap.counters.map((c) => c.role).sort()).toEqual(['clerk', 'officer']);
  expect(new Set(snap.counters.map((c) => c.staffId)).size).toBe(2);
  expect(snap.staffing.counterStaffCount).toBe(2);
  expect(snap.staffing.invariant).toMatch(/Exactly 2 counter staff/i);

  const byId = new Map(snap.tickets.map((t) => [t.id, t]));
  expect(byId.size).toBe(snap.tickets.length);
  expect(new Set(snap.tickets.map((t) => t.sequence)).size).toBe(snap.tickets.length);

  // Counter <-> ticket consistency.
  const countersByTicket = new Map<string, number>();
  for (const c of snap.counters) {
    if (c.phase === 'idle') {
      expect(c.ticketId).toBeNull();
      expect(c.ticketNumber).toBeNull();
      continue;
    }
    expect(c.ticketId).not.toBeNull();
    const t = byId.get(c.ticketId!);
    expect(t).toBeDefined();
    expect(t!.counterId).toBe(c.id);
    expect(t!.state).toBe(c.phase === 'approach' ? 'called' : c.phase === 'service' ? 'serving' : 'leaving');
    countersByTicket.set(t!.id, (countersByTicket.get(t!.id) ?? 0) + 1);
  }
  for (const [ticketId, count] of countersByTicket) {
    expect(count, `ticket ${ticketId} referenced by more than one counter`).toBe(1);
  }

  // Waiting slots are unique and in range.
  const queueSeen = new Set<number>();
  const seatSeen = new Set<string>();
  const overflowSeen = new Set<number>();
  for (const t of snap.tickets) {
    expect(t.checkinEndsAt + 1e-6).toBeGreaterThanOrEqual(t.arrivedAt);
    if (t.state === 'checkin') {
      expect(['entry', 'kiosk', 'queue', 'seat', 'overflow']).toContain(t.location.kind);
    } else if (t.state === 'waiting') {
      expect(t.waitingSince).not.toBeNull();
      const loc = t.location as TicketLocation;
      if (loc.kind === 'queue') {
        expect(loc.index).toBeGreaterThanOrEqual(0);
        expect(loc.index).toBeLessThan(config.queueCapacity);
        expect(queueSeen.has(loc.index)).toBe(false);
        queueSeen.add(loc.index);
      } else if (loc.kind === 'seat') {
        expect(config.seatIds).toContain(loc.seatId);
        expect(seatSeen.has(loc.seatId)).toBe(false);
        seatSeen.add(loc.seatId);
      } else if (loc.kind === 'overflow') {
        expect(loc.index).toBeGreaterThanOrEqual(0);
        expect(loc.index).toBeLessThan(config.overflowCapacity);
        expect(overflowSeen.has(loc.index)).toBe(false);
        overflowSeen.add(loc.index);
      } else {
        throw new Error(`Unexpected waiting location: ${JSON.stringify(loc)}`);
      }
    } else if (t.walkout) {
      // Angry walkout path: never reached a counter, walks straight to the exit.
      expect(t.state).toBe('leaving');
      expect(t.counterId).toBeNull();
      expect(t.leavingEndsAt).not.toBeNull();
      expect(t.location.kind).toBe('exit');
    } else {
      expect(t.counterId).not.toBeNull();
      expect(t.calledAt).not.toBeNull();
      expect(t.serviceStartsAt).not.toBeNull();
      expect(t.serviceEndsAt).not.toBeNull();
      expect(t.calledAt!).toBeGreaterThanOrEqual(t.waitingSince ?? -Infinity);
      expect(t.serviceStartsAt!).toBeGreaterThan(t.calledAt!);
      expect(t.serviceEndsAt!).toBeGreaterThan(t.serviceStartsAt!);
      if (t.state === 'leaving') {
        expect(t.leavingEndsAt).not.toBeNull();
        expect(t.leavingEndsAt!).toBeGreaterThan(t.serviceEndsAt!);
        expect(t.location.kind).toBe('exit');
      }
      expect(countersByTicket.get(t.id)).toBe(1);
    }
  }

  // Stats consistency.
  const st = snap.stats;
  expect(st.active).toBe(snap.tickets.length);
  expect(st.waiting).toBe(snap.tickets.filter((t) => t.state === 'waiting').length);
  expect(st.queueWaiting).toBe(queueSeen.size);
  expect(st.seatedWaiting).toBe(seatSeen.size);
  expect(st.overflowWaiting).toBe(overflowSeen.size);
  // Every arrival either completes, departs unserved (angry walkout) or is still active.
  expect(st.completed + st.unservedDepartures + st.active).toBe(st.arrived);
  expect(st.unservedDepartures).toBeLessThanOrEqual(st.walkouts);
  expect(st.completed).toBe(snap.counters.reduce((sum, c) => sum + c.served, 0));
  expect(st.withCounter).toBe(snap.counters.filter((c) => c.phase === 'approach' || c.phase === 'service').length);

  // Work-conserving dispatch: if anyone is waiting, no counter may sit idle after a fixed step.
  if (st.waiting > 0) {
    for (const c of snap.counters) expect(c.phase).not.toBe('idle');
  }
}

describe('counter staffing invariant', () => {
  it('accepts the configured 2-counter roster (1 officer + 1 clerk)', () => {
    expect(() => validateCounterStaffing(makeConfig().counters)).not.toThrow();
  });

  it('rejects any staffing that is not exactly two counters with one officer and one clerk', () => {
    const base = makeConfig().counters;
    expect(() => validateCounterStaffing([base[0]])).toThrow(/exactly 2 counters/);
    expect(() => validateCounterStaffing([...base, { ...base[0], id: 'counter_3', staffId: 'staff_other' }])).toThrow(/exactly 2 counters/);
    expect(() => validateCounterStaffing([base[0], { ...base[0], id: 'counter_2', staffId: 'staff_second' }])).toThrow(/one officer and one clerk/);
    expect(() => validateCounterStaffing([base[1], { ...base[0], id: 'counter_2' }])).toThrow(/unique/);
    expect(() => validateCounterStaffing([base[0], { ...base[1], staffId: base[0].staffId }])).toThrow(/distinct staff/);
    expect(() => validateCounterStaffing([base[0], { ...base[1], staffId: 'guest_not_staff' }])).toThrow(/roster/);
  });

  it('never changes counter staff identities while the simulation runs', () => {
    const config = makeConfig();
    const sim = new QueueSimulation(scenarioById('busy'), config);
    for (let i = 0; i < 240; i += 1) {
      sim.advance(1);
      const snap = sim.getSnapshot();
      expect(snap.counters.map((c) => [c.id, c.role, c.staffId])).toEqual([
        ['counter_1', 'officer', 'staff_daniel'],
        ['counter_2', 'clerk', 'staff_farah'],
      ]);
      assertInvariants(snap, config);
    }
  });
});

describe('QueueSimulation', () => {
  it('starts busy scenarios with warm pre-seeded guests and two called tickets', () => {
    const config = makeConfig();
    const sim = new QueueSimulation(scenarioById('busy'), config);
    const snap = sim.getSnapshot();
    assertInvariants(snap, config);
    expect(snap.tickets.filter((t) => t.seeded).length).toBe(6);
    expect(snap.counters.every((c) => c.phase === 'approach')).toBe(true);
    expect(snap.tickets.filter((t) => t.state === 'called').length).toBe(2);
    expect(snap.tickets.filter((t) => t.state === 'waiting').length).toBe(4);
    // 6 pre-seeded guests: 2 already called from the lane, leaving 1 in the lane + 3 seated.
    expect(snap.stats.queueWaiting).toBe(1);
    expect(snap.stats.seatedWaiting).toBe(3);
  });

  it('keeps FIFO call order, alternates idle counters and completes all guests', () => {
    const config = makeConfig();
    const scenario = customScenario({
      id: 'fifo-test', name: 'FIFO test', initialWaiting: 5, initialDelaySeconds: 50,
      maxTickets: 0, arrivalWindowSeconds: 0, initialWaitingSpacingSeconds: 1,
      checkinSeconds: 1, approachSeconds: 2, leaveSeconds: 1, assistedChance: 0,
      serviceRanges: { faedah: { min: 4, max: 4 }, majikan: { min: 4, max: 4 }, penguatkuasaan: { min: 4, max: 4 } },
    });
    const sim = new QueueSimulation(scenario, config);
    sim.advance(200);
    const snap = sim.getSnapshot();
    assertInvariants(snap, config);
    const calledEvents = sim.getEvents(200).filter((e) => e.type === 'called');
    expect(calledEvents.map((e) => e.ticketId)).toEqual(['t_0001', 't_0002', 't_0003', 't_0004', 't_0005']);
    expect(calledEvents.map((e) => e.counterId)).toEqual(['counter_1', 'counter_2', 'counter_1', 'counter_2', 'counter_1']);
    expect(snap.stats.completed).toBe(5);
    expect(snap.stats.active).toBe(0);
    expect(snap.counters.every((c) => c.phase === 'idle')).toBe(true);
    expect(snap.counters.reduce((sum, c) => sum + c.served, 0)).toBe(5);
    expect(snap.stats.avgWaitSeconds).not.toBeNull();
  });

  it('is deterministic for a given scenario seed and can be reset reproducibly', () => {
    const config = makeConfig();
    const simA = new QueueSimulation(scenarioById('surge'), config);
    const simB = new QueueSimulation(scenarioById('surge'), config);
    for (let i = 0; i < 400; i += 1) {
      simA.advance(0.5);
      simB.advance(0.5);
      if (i % 20 === 0) {
        expect(simA.getSnapshot()).toEqual(simB.getSnapshot());
      }
    }
    expect(simA.getSnapshot()).toEqual(simB.getSnapshot());
    const before = simA.getSnapshot();
    simA.reset();
    simA.advance(200);
    simB.reset();
    simB.advance(200);
    expect(simA.getSnapshot()).toEqual(simB.getSnapshot());
    expect(simA.getSnapshot().stats.elapsedSeconds).toBe(before.stats.elapsedSeconds);
  });

  it('runs every scenario for four minutes while satisfying all invariants', () => {
    for (const scenario of SCENARIOS) {
      const config = makeConfig();
      const sim = new QueueSimulation(scenario, config);
      for (let step = 0; step < 2400; step += 1) {
        sim.advance(0.1);
        if (step % 10 === 0) {
          assertInvariants(sim.getSnapshot(), config);
        }
      }
      const snap = sim.getSnapshot();
      expect(snap.stats.completed, `${scenario.id} served someone`).toBeGreaterThan(3);
      expect(snap.stats.arrived).toBeGreaterThanOrEqual(scenario.initialWaiting);
      expect(snap.tickets.filter((t) => t.seeded).length).toBe(0);
    }
  });

  it('holds check-ins when all waiting slots are full and recovers without losing guests', () => {
    const config = makeConfig({ seatIds: ['s1'], queueCapacity: 1, overflowCapacity: 0 });
    const scenario = customScenario({
      id: 'capacity-test', name: 'Capacity test', initialWaiting: 2, initialDelaySeconds: 1,
      arrivalInterval: { min: 1, max: 1 }, maxTickets: 3, arrivalWindowSeconds: 100,
      checkinSeconds: 1, approachSeconds: 30, leaveSeconds: 5, assistedChance: 0,
      serviceRanges: { faedah: { min: 30, max: 30 }, majikan: { min: 30, max: 30 }, penguatkuasaan: { min: 30, max: 30 } },
    });
    const sim = new QueueSimulation(scenario, config);
    let sawHeld = false;
    for (let step = 0; step < 3000; step += 1) {
      sim.advance(0.1);
      const snap = sim.getSnapshot();
      if (step % 5 === 0) {
        assertInvariants(snap, config);
        expect(snap.stats.waiting).toBeLessThanOrEqual(2);
        if (snap.tickets.some((t) => t.heldForCapacity)) sawHeld = true;
      }
    }
    const snap = sim.getSnapshot();
    expect(sawHeld).toBe(true);
    expect(snap.stats.completed).toBe(5);
    expect(snap.stats.active).toBe(0);
  });

  it('applies the synthetic assisted-visitor multiplier', () => {
    const config = makeConfig();
    const scenario = customScenario({
      id: 'assisted-test', name: 'Assisted test', initialWaiting: 4, initialDelaySeconds: 30,
      maxTickets: 0, assistedChance: 1, assistedMultiplier: 1.6,
    });
    const sim = new QueueSimulation(scenario, config);
    const snap = sim.getSnapshot();
    for (const t of snap.tickets) {
      expect(t.assisted).toBe(true);
      const range = scenario.serviceRanges[t.category];
      // Base service is rounded to 0.1 s and then multiplied, so allow a small rounding margin.
      expect(t.timings.service).toBeGreaterThanOrEqual(range.min * scenario.assistedMultiplier - 0.16);
      expect(t.timings.service).toBeLessThanOrEqual(range.max * scenario.assistedMultiplier + 0.16);
    }
  });

  it('never mutates a previously returned snapshot when time advances', () => {
    const sim = new QueueSimulation(scenarioById('busy'), makeConfig());
    const snap = sim.getSnapshot();
    const frozen = JSON.stringify(snap);
    sim.advance(30);
    expect(JSON.stringify(snap)).toBe(frozen);
  });
});

describe('shift-game simulation hooks', () => {
  it('reassigns counter staff while preserving one officer + one clerk and the roster invariant', () => {
    const sim = new QueueSimulation(scenarioById('calm'), makeConfig());
    sim.setCounterStaff('counter_1', 'staff_melissa');
    let snap = sim.getSnapshot();
    expect(snap.staffing.officerStaffId).toBe('staff_melissa');
    expect(snap.counters.find((c) => c.id === 'counter_1')?.staffId).toBe('staff_melissa');
    expect(snap.staffing.clerkStaffId).toBe('staff_farah');
    assertInvariants(snap, makeConfig());
    sim.setCounterStaff('counter_2', 'staff_azlan');
    snap = sim.getSnapshot();
    expect(snap.counters.map((c) => c.role).sort()).toEqual(['clerk', 'officer']);
    expect(new Set(snap.counters.map((c) => c.staffId)).size).toBe(2);
    expect(() => sim.setCounterStaff('counter_1', 'staff_azlan')).toThrow(/distinct/);
    expect(() => sim.setCounterStaff('counter_1', 'not_a_staff_id')).toThrow(/staff roster/);
    expect(() => sim.setCounterStaff('counter_9', 'staff_melissa')).toThrow(/Unknown counter/);
    sim.reset();
    snap = sim.getSnapshot();
    expect(snap.counters.map((c) => c.staffId).sort()).toEqual(['staff_daniel', 'staff_farah']);
  });

  it('applies a counter service multiplier to tickets called after it is set, and resets it', () => {
    const sim = new QueueSimulation(scenarioById('busy'), makeConfig());
    const initial = sim.getSnapshot();
    const initialCalled = new Set(initial.tickets.filter((t) => t.counterId).map((t) => t.id));
    expect(initialCalled.size).toBe(2);
    sim.setCounterServiceMultiplier('counter_1', 2);
    sim.advance(60);
    const snap = sim.getSnapshot();
    const delayed = snap.tickets.filter((t) => t.counterId === 'counter_1' && !initialCalled.has(t.id));
    expect(delayed.length).toBeGreaterThan(0);
    for (const t of delayed) {
      expect(t.serviceEndsAt! - t.serviceStartsAt!).toBeCloseTo(Math.round(t.timings.service * 2 * 10) / 10, 1);
    }
    expect(() => sim.setCounterServiceMultiplier('counter_9', 2)).toThrow(/Unknown counter/);
    sim.reset();
    const afterReset = sim.getSnapshot();
    const called1 = afterReset.tickets.find((t) => t.counterId === 'counter_1' && t.state !== 'leaving')!;
    expect(called1.serviceEndsAt! - called1.serviceStartsAt!).toBeCloseTo(called1.timings.service, 1);
  });
});
