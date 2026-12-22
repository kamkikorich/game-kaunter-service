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
  STAFF_ROSTER,
  shiftExpertiseFor,
} from '../src/data/roster';
import { ShiftGame } from '../src/game/ShiftGame';
import {
  STAFF_TRAITS,
  pickGuestLine,
  pickStaffLine,
  staffTraitFor,
  type GuestLineKind,
  type StaffLineKind,
  type StaffTraitDef,
} from '../src/game/staffTraits';

function makeSim(): QueueSimulation {
  return new QueueSimulation(scenarioById('shift'), {
    counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
    seatIds: [...ORDERED_SEAT_IDS],
    queueCapacity: DEFAULT_QUEUE_CAPACITY,
    overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
  });
}

function makeEligibility(overrideTrait?: StaffTraitDef) {
  return {
    officer: SHIFT_ELIGIBLE_OFFICERS.map((m) => ({
      ...m,
      expertise: shiftExpertiseFor(m),
      trait: overrideTrait,
    })),
    clerk: SHIFT_ELIGIBLE_CLERKS.map((m) => ({
      ...m,
      expertise: shiftExpertiseFor(m),
      trait: overrideTrait,
    })),
  };
}

describe('staffTraits', () => {
  it('assigns every member of the 17-person roster to a valid trait', () => {
    expect(STAFF_ROSTER).toHaveLength(17);
    const validIds = new Set(Object.keys(STAFF_TRAITS));
    for (const member of STAFF_ROSTER) {
      const trait = staffTraitFor(member.id);
      expect(validIds.has(trait.id)).toBe(true);
      expect(trait.label.length).toBeGreaterThan(0);
      expect(trait.short.length).toBeGreaterThan(0);
    }
  });

  it('applies pantas speed boost, stamina drain reduction, tenang calm aura, and mesra serve bonus', () => {
    const neutral = new ShiftGame(makeSim(), makeEligibility(undefined));
    const pantas = new ShiftGame(makeSim(), makeEligibility(STAFF_TRAITS.pantas));
    const stamina = new ShiftGame(makeSim(), makeEligibility(STAFF_TRAITS.stamina));
    const tenang = new ShiftGame(makeSim(), makeEligibility(STAFF_TRAITS.tenang));
    const mesra = new ShiftGame(makeSim(), makeEligibility(STAFF_TRAITS.mesra));

    for (const g of [neutral, pantas, stamina, tenang, mesra]) {
      g.start();
      for (let i = 0; i < 45; i += 1) g.tick(1);
    }

    // Stamina trait drains noticeably less than neutral.
    expect(stamina.getState().counters[0].stamina).toBeGreaterThan(neutral.getState().counters[0].stamina + 4);
    // Pantas trait completes at least as many (usually more) guests faster than neutral.
    const pantasSnap = pantas.sim.getSnapshot();
    const neutralSnap = neutral.sim.getSnapshot();
    const firstServedPantas = pantasSnap.counters.reduce((sum, c) => sum + c.served, 0);
    const firstServedNeutral = neutralSnap.counters.reduce((sum, c) => sum + c.served, 0);
    expect(firstServedPantas).toBeGreaterThanOrEqual(firstServedNeutral);

    // Tenang trait keeps waiting guests more patient than neutral.
    const tenangAvgPatience = tenang.getState().waitingGuests.reduce((s, g) => s + g.patience, 0) / Math.max(1, tenang.getState().waitingGuests.length);
    const neutralAvgPatience = neutral.getState().waitingGuests.reduce((s, g) => s + g.patience, 0) / Math.max(1, neutral.getState().waitingGuests.length);
    expect(tenangAvgPatience).toBeGreaterThan(neutralAvgPatience);

    // Mesra trait adds +15 bonus per served guest.
    const mesraServed = mesra.getState().served;
    expect(mesraServed).toBeGreaterThan(0);
    const expectedMesraBase =
      mesraServed * mesra.config.serveScore +
      Math.round(mesra.sim.getSnapshot().stats.patienceAtCallTotal) -
      mesra.sim.getSnapshot().stats.walkouts * mesra.config.walkoutPenalty +
      mesra.sim.getSnapshot().stats.priorityNeedServedWell * mesra.config.priorityNeedBonus -
      mesra.sim.getSnapshot().stats.priorityNeedWalkouts * mesra.config.priorityNeedWalkoutPenalty -
      mesra.sim.getSnapshot().qms.missed * 50;
    expect(mesra.getState().liveScore).toBeGreaterThanOrEqual(expectedMesraBase + mesraServed * 15);
  });

  it('produces clean Malay dialogue lines with zero Chinese characters', () => {
    const cjk = /[\u3400-\u9fff]/;
    const staffKinds: StaffLineKind[] = ['call', 'complete', 'swap_in', 'tired'];
    const guestKinds: GuestLineKind[] = ['assist', 'triage', 'restless', 'angry', 'happy'];
    for (const traitId of Object.keys(STAFF_TRAITS) as Array<keyof typeof STAFF_TRAITS>) {
      for (const kind of staffKinds) {
        const line = pickStaffLine(kind, traitId, 'K1', 3);
        expect(line.length).toBeGreaterThan(3);
        expect(cjk.test(line)).toBe(false);
        expect(line.includes('{C}')).toBe(false);
      }
    }
    for (const kind of guestKinds) {
      const line = pickGuestLine(kind, 2);
      expect(line.length).toBeGreaterThan(3);
      expect(cjk.test(line)).toBe(false);
    }
  });
});
