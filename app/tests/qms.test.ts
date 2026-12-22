import { describe, expect, it } from 'vitest';
import { QueueSimulation, COUNTER_STAFF_CONFIG, scenarioById, qmsOrder } from '../src/sim/queue';
import { ORDERED_SEAT_IDS } from '../src/data/layout';

function shift(seed = 20260521) {
  return new QueueSimulation({ ...scenarioById('shift'), seed,
    burst: seed < 13 ? { afterSeconds: 40, count: 3, intervalMin: 3, intervalMax: 4.2 } : undefined,
  }, {
    counters: COUNTER_STAFF_CONFIG.map(c => ({ ...c })), seatIds: [...ORDERED_SEAT_IDS],
    queueCapacity: 3, overflowCapacity: 4,
  });
}

describe('synthetic QMS', () => {
  it('keeps an unnumbered walk-in away from both counters, then issues a number at the kiosk', () => {
    const sim = shift();
    sim.tick(5.5);
    const before = sim.getSnapshot();
    const q = before.incident!;
    const id = q.visitorId;
    const visitor = () => sim.getSnapshot().tickets.find(t => t.id === id)!;
    expect(visitor()).toMatchObject({ number: '', state: 'checkin', walkIn: 'lost', waitingSince: null });
    expect(sim.routeTicket(id, 'counter_1')).toBe(false);
    expect(() => sim.prioritizeTicket(id)).toThrow();
    expect(before.stats.angryWaiting).toBe(2);
    expect(sim.respondQms('wrong', 'guide')).toBe(false);
    expect(sim.respondQms(id, 'guide')).toBe(true);
    expect(sim.respondQms(id, 'guide')).toBe(false);
    expect(sim.getSnapshot().stats.angryWaiting).toBe(0);
    sim.tick(7.7);
    expect(visitor().number).toBe('');
    sim.tick(0.1);
    expect(visitor().number).toMatch(/^[A-Z]-\d{3}$/);
    expect(visitor().waitingSince).toBe(13.3);
    expect(sim.getSnapshot().qms).toEqual({ helped: 1, missed: 0, mistakes: 0 });
    sim.reset();
    expect(sim.getSnapshot().qms).toEqual({ helped: 0, missed: 0, mistakes: 0 });
  });

  it('allows one correction without allowing an officer bypass or repeat scoring', () => {
    const sim = shift();
    sim.tick(6);
    let q = sim.getSnapshot().incident!;
    expect(sim.respondQms(q.visitorId, 'wait')).toBe(true);
    expect(sim.respondQms(q.visitorId, 'wait')).toBe(false);
    expect(sim.respondQms(q.visitorId, 'guide')).toBe(true);
    sim.tick(38);
    q = sim.getSnapshot().incident!;
    expect(q.kind).toBe('officer');
    expect(sim.respondQms(q.visitorId, 'bypass')).toBe(true);
    expect(sim.getSnapshot().counters.every(c => c.ticketId !== q.visitorId)).toBe(true);
    expect(sim.respondQms(q.visitorId, 'refer')).toBe(true);
    const visitor = sim.getSnapshot().tickets.find(t => t.id === q.visitorId);
    expect(visitor).toMatchObject({ number: '', officerNote: true, counterId: null });
    expect(sim.getSnapshot().qms).toEqual({ helped: 2, missed: 0, mistakes: 2 });
  });

  it('times out even during large time steps and places the visitor behind earlier ticket holders', () => {
    const sim = shift();
    sim.tick(12);
    const no = sim.getSnapshot().tickets.find(t => t.sequence === 5)!;
    expect(no.number).toBe('');
    expect(sim.getSnapshot().qms.missed).toBe(1);
    expect(sim.respondQms(no.id, 'guide')).toBe(false);
    sim.tick(8);
    const order = sim.getEvents(120).filter(e => e.type === 'checkin_complete').map(e => e.ticketId);
    expect(order.indexOf('t_0006')).toBeGreaterThan(0);
    expect(order.indexOf(no.id)).toBeGreaterThan(order.indexOf('t_0006'));
    sim.tick(100);
    expect(sim.getSnapshot().qms.missed).toBe(2);
  });

  it('keeps the QMS head first even after a later guest receives help and a desk preference', () => {
    const sim = shift();
    const waiting = sim.getSnapshot().tickets.filter(t => t.state === 'waiting').sort(qmsOrder);
    sim.prioritizeTicket(waiting[1].id);
    sim.routeTicket(waiting[1].id, 'counter_1');
    sim.routeTicket(waiting[0].id, 'counter_2');
    sim.tick(24);
    expect(sim.getEvents(120).filter(e => e.type === 'called')[2].ticketId).toBe(waiting[0].id);
  });

  it('never serves without issue and call, including during a burst', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const sim = shift(seed);
      const issued: string[] = [];
      const called = new Set<string>();
      let last = 0;
      for (let i = 0; i < 120; i++) {
        sim.tick(1);
        const q = sim.getSnapshot().incident;
        if (q && seed % 2) sim.respondQms(q.visitorId, q.kind === 'lost' ? 'guide' : 'refer');
        for (const e of sim.getEvents(40).filter(e => e.id > last)) {
          last = e.id;
          if (e.type === 'checkin_complete') issued.push(e.ticketId!);
          if (e.type === 'walkout') {
            expect(issued).toContain(e.ticketId);
            issued.splice(issued.indexOf(e.ticketId!), 1);
          }
          if (e.type === 'called') {
            expect(e.ticketNumber).toBeTruthy();
            expect(e.ticketId).toBe(issued.shift());
            called.add(e.ticketId!);
          }
          if (e.type === 'service_start') expect(called.has(e.ticketId!)).toBe(true);
        }
      }
    }
  });
});
