import {
  COUNTER_ROLE_LABEL,
  TICKET_CATEGORY_META,
  type BurstDefinition,
  type CounterDefinition,
  type CounterRuntime,
  type CounterSnapshot,
  type QmsIncident,
  type QmsResponse,
  type QueueSimConfig,
  type QueueSnapshot,
  type QueueStats,
  type ScenarioDefinition,
  type ServiceRange,
  type SimEvent,
  type SimEventType,
  type Ticket,
  type TicketCategory,
  type TicketLocation,
  type TicketSnapshot,
  type WaitingLocation,
} from './types';

export const SIM_STEP_SECONDS = 0.1;
const EPSILON = 1e-7;

// Synthetic Shift-game referral constants: how much slower a non-expert serves (they consult
// colleagues), the chance a consult becomes a deep referral, and its extra seconds.
const SHIFT_EXPERTISE_MISMATCH_PACE = 1.3;
const SHIFT_DEEP_CONSULT_CHANCE = 0.25;
const SHIFT_DEEP_CONSULT_EXTRA_MIN = 4;
const SHIFT_DEEP_CONSULT_EXTRA_MAX = 7;

/** Deterministic 32-bit PRNG (Mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type QueueEntry = Pick<Ticket, 'waitingSince' | 'sequence'>;
export function qmsOrder(a: QueueEntry, b: QueueEntry): number {
  return (a.waitingSince ?? Infinity) - (b.waitingSince ?? Infinity) || a.sequence - b.sequence;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Enforce the project invariant: exactly two staffed counters at all times, one officer
 * and one clerk, with two distinct staff IDs. Throws on any violation.
 */
export function validateCounterStaffing(counters: CounterDefinition[]): void {
  if (counters.length !== 2) {
    throw new Error(`Counter staffing invariant violated: expected exactly 2 counters, got ${counters.length}`);
  }
  const roles = counters.map((c) => c.role).sort();
  if (roles[0] !== 'clerk' || roles[1] !== 'officer') {
    throw new Error('Counter staffing invariant violated: expected exactly one officer and one clerk');
  }
  const staffIds = counters.map((c) => c.staffId);
  if (new Set(staffIds).size !== 2) {
    throw new Error('Counter staffing invariant violated: the officer and clerk must be two distinct staff members');
  }
  if (new Set(counters.map((c) => c.id)).size !== 2) {
    throw new Error('Counter staffing invariant violated: counter IDs must be unique');
  }
  if (!counters.every((c) => c.staffId.startsWith('staff_'))) {
    throw new Error('Counter staffing invariant violated: every counter staff member must come from the staff roster');
  }
}

/**
 * QueueSimulation is a fully isolated, deterministic queue model.
 *
 * Time advances only through tick(dt), which accumulates dt and runs fixed 0.1 s steps.
 * Scenario data is synthetic. Ticket state progression:
 *   checkin -> waiting -> called (approach) -> serving -> leaving -> (removed)
 */
export class QueueSimulation {
  readonly scenario: ScenarioDefinition;
  readonly config: QueueSimConfig;
  private rng!: () => number;
  private time = 0;
  private accumulator = 0;
  private tickets = new Map<string, Ticket>();
  private counters: CounterRuntime[] = [];
  private events: SimEvent[] = [];
  private eventSeq = 0;
  private ticketSeq = 0;
  private heldService: { id: string; until: number } | null = null;
  private incident: QmsIncident | null = null;
  private qms = { helped: 0, missed: 0, mistakes: 0 };
  private officerRequested = false;
  private categorySeq: Record<TicketCategory, number> = { faedah: 0, majikan: 0, penguatkuasaan: 0 };
  private queueUsed = new Set<number>();
  private seatUsed = new Set<string>();
  private overflowUsed = new Set<number>();
  private lastCounterIndex = -1;
  private scheduledArrivals = 0;
  private nextArrivalAt = Infinity;
  private burstLeft = 0;
  private arrivalScheduleComplete = false;
  private counterServiceMultipliers = new Map<string, number>();
  private counterExpertise = new Map<string, ReadonlySet<string>>();
  private patienceDrainMultiplier = 1;
  private prioritySeq = 0;
  private stats = {
    arrivedTotal: 0,
    completed: 0,
    totalWait: 0,
    maxWait: 0,
    waitSamples: 0,
    walkouts: 0,
    unservedDepartures: 0,
    patienceAtCallTotal: 0,
    priorityNeedServedWell: 0,
    priorityNeedWalkouts: 0,
  };

  constructor(scenario: ScenarioDefinition, config: QueueSimConfig) {
    validateCounterStaffing(config.counters);
    if (config.queueCapacity < 0 || config.overflowCapacity < 0) {
      throw new Error('Queue capacities must be non-negative');
    }
    if (new Set(config.seatIds).size !== config.seatIds.length) {
      throw new Error('Seat IDs must be unique');
    }
    this.scenario = scenario;
    this.config = config;
    this.reset();
  }

  reset(): void {
    this.rng = mulberry32(this.scenario.seed);
    this.time = 0;
    this.accumulator = 0;
    this.tickets.clear();
    this.incident = null;
    this.heldService = null;
    this.officerRequested = false;
    this.qms = { helped: 0, missed: 0, mistakes: 0 };
    this.events = [];
    this.eventSeq = 0;
    this.ticketSeq = 0;
    this.categorySeq = { faedah: 0, majikan: 0, penguatkuasaan: 0 };
    this.queueUsed.clear();
    this.seatUsed.clear();
    this.overflowUsed.clear();
    this.lastCounterIndex = -1;
    this.scheduledArrivals = 0;
    this.burstLeft = this.scenario.burst?.count ?? 0;
    this.arrivalScheduleComplete = false;
    this.counterServiceMultipliers = new Map();
    this.counterExpertise = new Map();
    this.patienceDrainMultiplier = 1;
    this.prioritySeq = 0;
    this.stats = { arrivedTotal: 0, completed: 0, totalWait: 0, maxWait: 0, waitSamples: 0, walkouts: 0, unservedDepartures: 0, patienceAtCallTotal: 0, priorityNeedServedWell: 0, priorityNeedWalkouts: 0 };
    this.counters = this.config.counters.map((c) => ({ ...c, phase: 'idle', ticketId: null, since: 0, served: 0 }));
    this.seedInitialWaiting();
    this.nextArrivalAt = this.scenario.initialDelaySeconds;
    this.recordEvent('reset', `Simulation reset · ${this.scenario.name}`, undefined, undefined, undefined, 0);
    this.dispatchIdleCounters();
  }

  private issueNumber(category: TicketCategory): string {
    return TICKET_CATEGORY_META[category].prefix + '-' + String(++this.categorySeq[category]).padStart(3, '0');
  }

  private makeTicket(arrivalTime: number, seeded: boolean): Ticket {
    const category = this.pickCategory();
    const meta = TICKET_CATEGORY_META[category];
    this.ticketSeq += 1;
    const seq = this.ticketSeq;
    const number = seeded ? this.issueNumber(category) : '';
    const range = this.scenario.serviceRanges[category];
    const baseService = round1(this.uniform(range));
    const assisted = this.rng() < this.scenario.assistedChance;
    const service = round1(baseService * (assisted ? this.scenario.assistedMultiplier : 1));
    const checkin = round1(this.scenario.checkinSeconds);
    return {
      id: `t_${String(seq).padStart(4, '0')}`,
      sequence: seq,
      number,
      category,
      categoryLabel: meta.label,
      walkIn: null,
      officerNote: false,
      syntheticName: `Synthetic guest ${String(seq).padStart(2, '0')}`,
      state: 'checkin',
      location: { kind: 'entry' },
      assisted,
      seeded,
      arrivedAt: round2(arrivalTime),
      checkinEndsAt: round2(arrivalTime + checkin),
      waitingSince: null,
      calledAt: null,
      serviceStartsAt: null,
      serviceEndsAt: null,
      leavingEndsAt: null,
      counterId: null,
      timings: {
        checkin,
        approach: round1(this.scenario.approachSeconds),
        service,
        leave: round1(this.scenario.leaveSeconds),
      },
      heldForCapacity: false,
      patience: 100,
      patienceDrainPerSecond: this.scenario.patience
        ? round2(this.scenario.patience.drainMin + this.rng() * (this.scenario.patience.drainMax - this.scenario.patience.drainMin))
        : 0,
      moodEventLevel: 0,
      priorityRank: 0,
      walkout: false,
      consultKind: 'none',
      priorityNeed: (this.scenario.priorityNeedChance ?? 0) > 0 && this.rng() < (this.scenario.priorityNeedChance ?? 0),
      preferredCounterId: null,
      serviceBoost: 1,
      triageMatched: false,
    };
  }

  private uniform(range: ServiceRange): number {
    return range.min + this.rng() * (range.max - range.min);
  }

  private pickCategory(): TicketCategory {
    const weights = this.scenario.categoryWeights;
    const total = weights.faedah + weights.majikan + weights.penguatkuasaan;
    let roll = this.rng() * total;
    if ((roll -= weights.faedah) < 0) return 'faedah';
    if ((roll -= weights.majikan) < 0) return 'majikan';
    return 'penguatkuasaan';
  }

  private seedInitialWaiting(): void {
    const n = Math.max(0, Math.floor(this.scenario.initialWaiting));
    for (let i = 0; i < n; i += 1) {
      const ticket = this.makeTicket(0, true);
      ticket.state = 'waiting';
      ticket.waitingSince = round2(-(n - i) * this.scenario.initialWaitingSpacingSeconds);
      if (this.assignWaitingLocation(ticket)) {
        this.tickets.set(ticket.id, ticket);
        this.stats.arrivedTotal += 1;
        this.recordEvent('checkin_complete', `${ticket.number} waiting · ${ticket.categoryLabel}`, ticket.id, ticket.number, undefined, 0);
      } else {
        // Initial guests beyond capacity are simply not seeded; capacity is validated in tests.
        this.rollbackTicketIdentity(ticket);
      }
    }
  }

  /** Undo ticket numbering if an initial guest could not be placed. */
  private rollbackTicketIdentity(ticket: Ticket): void {
    this.ticketSeq -= 1;
    this.categorySeq[ticket.category] -= 1;
  }

  private assignWaitingLocation(ticket: Ticket): boolean {
    for (let i = 0; i < this.config.queueCapacity; i += 1) {
      if (!this.queueUsed.has(i)) {
        this.queueUsed.add(i);
        ticket.location = { kind: 'queue', index: i };
        return true;
      }
    }
    for (const seatId of this.config.seatIds) {
      if (!this.seatUsed.has(seatId)) {
        this.seatUsed.add(seatId);
        ticket.location = { kind: 'seat', seatId };
        return true;
      }
    }
    for (let i = 0; i < this.config.overflowCapacity; i += 1) {
      if (!this.overflowUsed.has(i)) {
        this.overflowUsed.add(i);
        ticket.location = { kind: 'overflow', index: i };
        return true;
      }
    }
    return false;
  }

  private releaseWaitingLocation(loc: TicketLocation): void {
    if (loc.kind === 'queue') this.queueUsed.delete(loc.index);
    else if (loc.kind === 'seat') this.seatUsed.delete(loc.seatId);
    else if (loc.kind === 'overflow') this.overflowUsed.delete(loc.index);
  }

  private recordEvent(
    type: SimEventType,
    message: string,
    ticketId?: string,
    ticketNumber?: string,
    counterId?: string,
    atTime: number = this.time,
  ): void {
    this.eventSeq += 1;
    this.events.push({
      id: this.eventSeq,
      time: round2(atTime),
      type,
      message,
      ticketId,
      ticketNumber,
      counterId,
    });
    if (this.events.length > 120) this.events.splice(0, this.events.length - 120);
  }

  private orderedTickets(): Ticket[] {
    return [...this.tickets.values()].sort((a, b) => a.sequence - b.sequence);
  }

  private nextInterval(afterTime: number): number {
    const burst: BurstDefinition | undefined = this.scenario.burst;
    if (burst && this.burstLeft > 0 && afterTime + EPSILON >= burst.afterSeconds) {
      this.burstLeft -= 1;
      return round1(burst.intervalMin + this.rng() * (burst.intervalMax - burst.intervalMin));
    }
    let interval = this.uniform(this.scenario.arrivalInterval);
    if (burst && this.burstLeft > 0 && afterTime < burst.afterSeconds) {
      // Avoid scheduling a non-burst arrival so far ahead that the burst window is skipped.
      const untilBurst = burst.afterSeconds - afterTime;
      if (interval > untilBurst + 0.35) interval = untilBurst;
    }
    return round1(interval);
  }

  private processArrivals(): void {
    if (this.arrivalScheduleComplete) return;
    let guard = 0;
    while (this.time + EPSILON >= this.nextArrivalAt && guard < 4) {
      guard += 1;
      const arrivalTime = this.nextArrivalAt;
      if (
        this.scheduledArrivals >= this.scenario.maxTickets ||
        arrivalTime > this.scenario.arrivalWindowSeconds + EPSILON
      ) {
        this.arrivalScheduleComplete = true;
        this.nextArrivalAt = Infinity;
        return;
      }
      const ticket = this.makeTicket(arrivalTime, false);
      ticket.checkinEndsAt = round2(arrivalTime + ticket.timings.checkin);
      // The first newcomer misses the kiosk. A later visitor requests an officer.
      // Both are normal scheduled arrivals. Neither has a place in the queue yet.
      if (this.scenario.gameOnly && !this.incident &&
          (!this.scheduledArrivals || (!this.officerRequested && arrivalTime >= 30))) {
        ticket.walkIn = this.scheduledArrivals ? 'officer' : 'lost';
        this.officerRequested = ticket.walkIn === 'officer';
        const opensAt = round2(Math.max(this.officerRequested ? 38.2 : 0, arrivalTime + 3.8));
        this.incident = { visitorId: ticket.id, kind: ticket.walkIn, opensAt,
          endsAt: round2(opensAt + (this.officerRequested ? 9 : 6.7)), witnessIds: [], corrected: false };
      }
      this.tickets.set(ticket.id, ticket);
      this.stats.arrivedTotal += 1;
      this.scheduledArrivals += 1;
      this.recordEvent('arrival', 'Visitor arrived without a number', ticket.id, undefined, undefined, arrivalTime);
      const nextTime = round2(arrivalTime + this.nextInterval(arrivalTime));
      if (
        this.scheduledArrivals >= this.scenario.maxTickets ||
        nextTime > this.scenario.arrivalWindowSeconds + EPSILON
      ) {
        this.arrivalScheduleComplete = true;
        this.nextArrivalAt = Infinity;
        return;
      }
      this.nextArrivalAt = nextTime;
    }
  }

  private processIncident(): void {
    const q = this.incident;
    if (!q || this.time < q.opensAt) return;
    if (this.time >= q.endsAt) {
      this.resolveIncident(q, false);
      return;
    }
    // Only witnesses already waiting when the interruption began can protest.
    if (this.time - q.opensAt < SIM_STEP_SECONDS - EPSILON) {
      const waiting = this.orderedTickets().filter(t => t.state === 'waiting').sort(qmsOrder);
      q.witnessIds = waiting.map(t => t.id);
      this.recordEvent('qms_protest', 'Visitor bypassed kiosk', q.visitorId);
      for (const t of waiting) this.changePatience(t, -10);
    }
  }

  private changePatience(t: Ticket, amount: number): void {
    if (t.state !== 'waiting') return;
    // processPatience owns departures and mood transitions on the next fixed step.
    t.patience = round2(Math.max(0, Math.min(100, t.patience + amount)));
  }

  respondQms(visitorId: string, action: QmsResponse): boolean {
    const q = this.incident;
    if (!q || q.visitorId !== visitorId || this.time < q.opensAt || this.time >= q.endsAt) return false;
    if (action === (q.kind === 'officer' ? 'refer' : 'guide')) {
      this.tickets.get(visitorId)!.officerNote = action === 'refer';
      this.resolveIncident(q, true);
      return true;
    }
    if (q.corrected || action !== (q.kind === 'lost' ? 'wait' : 'bypass')) return false;
    q.corrected = true;
    this.qms.mistakes++;
    this.recordEvent('qms_mistake', 'Visitor still needs a QMS number', visitorId);
    for (const t of this.tickets.values()) if (q.witnessIds.includes(t.id)) this.changePatience(t, -12);
    return true;
  }

  private resolveIncident(q: QmsIncident, helped: boolean): void {
    const visitor = this.tickets.get(q.visitorId)!;
    visitor.walkIn = null;
    // Walk back to the west kiosks. Arrivals that check in earlier keep their turn.
    visitor.checkinEndsAt = round2(this.time + Math.max(7.8, visitor.timings.checkin));
    if (helped) this.qms.helped++;
    else this.qms.missed++;
    for (const t of this.tickets.values()) {
      if (q.witnessIds.includes(t.id)) this.changePatience(t, helped ? 12 : -9);
    }
    this.recordEvent(helped ? 'qms_helped' : 'qms_timeout', 'Visitor redirected to kiosk', visitor.id);
    this.incident = null;
  }

  private processCheckinCompletions(): void {
    for (const ticket of this.orderedTickets()) {
      if (ticket.state !== 'checkin' || ticket.walkIn || this.time + EPSILON < ticket.checkinEndsAt) continue;
      if (this.assignWaitingLocation(ticket)) {
        ticket.number = this.issueNumber(ticket.category);
        ticket.state = 'waiting';
        ticket.waitingSince = this.time;
        ticket.heldForCapacity = false;
        this.recordEvent('checkin_complete', `${ticket.number} joined queue · ${ticket.categoryLabel}`, ticket.id, ticket.number);
      } else if (!ticket.heldForCapacity) {
        ticket.heldForCapacity = true;
        this.recordEvent('held_for_capacity', `${ticket.number} waiting for a free waiting slot`, ticket.id, ticket.number);
      }
    }
  }

  /** Derived display mood for a ticket; always calm when the scenario has no patience rules. */
  private moodFor(ticket: Ticket): 'calm' | 'restless' | 'angry' {
    const cfg = this.scenario.patience;
    if (ticket.state === 'waiting' && this.incident?.witnessIds.includes(ticket.id)) return 'angry';
    if (!cfg) return 'calm';
    if (ticket.patience < cfg.angryAt) return 'angry';
    if (ticket.patience < cfg.restlessAt) return 'restless';
    return 'calm';
  }

  /**
   * Drain patience for guests in the waiting state, announce mood transitions once per guest
   * and walk out guests whose patience reaches zero. A walkout guest is never counted as served.
   */
  private processPatience(): void {
    const cfg = this.scenario.patience;
    if (!cfg) return;
    for (const ticket of this.orderedTickets()) {
      if (ticket.state !== 'waiting') continue;
      ticket.patience = round2(Math.max(0, ticket.patience - ticket.patienceDrainPerSecond * this.patienceDrainMultiplier * SIM_STEP_SECONDS));
      if (ticket.patience <= 0) {
        this.releaseWaitingLocation(ticket.location);
        ticket.state = 'leaving';
        ticket.walkout = true;
        ticket.counterId = null;
        ticket.location = { kind: 'exit' };
        ticket.leavingEndsAt = round2(this.time + ticket.timings.leave);
        this.stats.walkouts += 1;
        if (ticket.priorityNeed) this.stats.priorityNeedWalkouts += 1;
        this.recordEvent('walkout', `${ticket.number} left angry · patience ran out`, ticket.id, ticket.number);
        continue;
      }
      if (ticket.patience < cfg.angryAt && ticket.moodEventLevel < 2) {
        ticket.moodEventLevel = 2;
        this.recordEvent('guest_angry', `${ticket.number} is angry · waiting too long`, ticket.id, ticket.number);
      } else if (ticket.patience < cfg.restlessAt && ticket.moodEventLevel < 1) {
        ticket.moodEventLevel = 1;
        this.recordEvent('guest_restless', `${ticket.number} is getting restless`, ticket.id, ticket.number);
      }
    }
  }

  /** Remove walkout (and any other non-counter) leaving tickets once their exit walk finishes. */
  private processWalkoutDepartures(): void {
    for (const ticket of this.orderedTickets()) {
      if (ticket.state !== 'leaving' || ticket.counterId !== null) continue;
      if (this.time + EPSILON >= (ticket.leavingEndsAt ?? Infinity)) {
        this.tickets.delete(ticket.id);
        this.stats.unservedDepartures += 1;
        this.recordEvent('exit', `${ticket.number} exited unserved`, ticket.id, ticket.number);
      }
    }
  }

  // A safety scene can hold completion at one occupied desk only. Never stop QMS dispatch.
  holdService(id: string, until: number): void {
    if (this.scenario.gameOnly && this.tickets.get(id)?.state === 'serving') {
      this.heldService = { id, until };
    }
  }

  releaseService(): void {
    this.heldService = null;
  }

  private processCounterPhases(): void {
    for (const counter of this.counters) {
      if (!counter.ticketId) continue;
      const ticket = this.tickets.get(counter.ticketId);
      if (!ticket) {
        counter.phase = 'idle';
        counter.ticketId = null;
        continue;
      }
      if (counter.phase === 'approach' && this.time + EPSILON >= (ticket.serviceStartsAt ?? Infinity)) {
        ticket.state = 'serving';
        counter.phase = 'service';
        this.recordEvent('service_start', `${ticket.number} service started · ${counter.label}`, ticket.id, ticket.number, counter.id);
      } else if (counter.phase === 'service' && this.time + EPSILON >= (ticket.serviceEndsAt ?? Infinity)) {
        if (this.heldService?.id === ticket.id && this.time < this.heldService.until) continue;
        ticket.state = 'leaving';
        ticket.leavingEndsAt = round2(this.time + ticket.timings.leave);
        ticket.location = { kind: 'exit' };
        counter.phase = 'closing';
        this.recordEvent('service_complete', `${ticket.number} service complete · leaving`, ticket.id, ticket.number, counter.id);
      } else if (counter.phase === 'closing' && this.time + EPSILON >= (ticket.leavingEndsAt ?? Infinity)) {
        this.tickets.delete(ticket.id);
        this.stats.completed += 1;
        counter.phase = 'idle';
        counter.ticketId = null;
        counter.since = this.time;
        counter.served += 1;
        this.recordEvent('exit', `${ticket.number} exited · ${counter.label} free`, ticket.id, ticket.number, counter.id);
      }
    }
  }

  private callNextForCounter(counter: CounterRuntime): boolean {
    if (counter.phase !== 'idle') return false;
    const next = [...this.tickets.values()]
      .filter(t => t.state === 'waiting' && t.number && t.waitingSince !== null)
      .sort(qmsOrder)[0];
    if (!next) return false;
    this.releaseWaitingLocation(next.location);
    next.state = 'called';
    next.counterId = counter.id;
    next.calledAt = this.time;
    next.location = { kind: 'counter', counterId: counter.id };
    next.serviceStartsAt = round2(this.time + next.timings.approach);
    const pace = this.counterServiceMultipliers.get(counter.id) ?? 1;
    // Synthetic expertise resolution (Shift game): a counter whose staff lacks the ticket's
    // category expertise serves more slowly because they must consult colleagues; some cases
    // become a deep referral. Deterministic through the scenario RNG. Ignored when the game
    // never declares expertise (queue demos).
    let serviceSeconds = round1(next.timings.service * pace * next.serviceBoost);
    const expertise = this.counterExpertise.get(counter.id);
    if (expertise && !expertise.has(next.category)) {
      serviceSeconds = round1(serviceSeconds * SHIFT_EXPERTISE_MISMATCH_PACE);
      next.consultKind = 'check';
      if (this.rng() < SHIFT_DEEP_CONSULT_CHANCE) {
        serviceSeconds = round1(serviceSeconds + SHIFT_DEEP_CONSULT_EXTRA_MIN + this.rng() * (SHIFT_DEEP_CONSULT_EXTRA_MAX - SHIFT_DEEP_CONSULT_EXTRA_MIN));
        next.consultKind = 'deep';
      }
    } else if (next.preferredCounterId === counter.id && expertise?.has(next.category)) {
      next.triageMatched = true;
      serviceSeconds = round1(serviceSeconds * 0.82);
    }
    next.serviceEndsAt = round2(next.serviceStartsAt + serviceSeconds);
    next.leavingEndsAt = null;
    counter.phase = 'approach';
    counter.ticketId = next.id;
    counter.since = this.time;
    if (next.waitingSince !== null) {
      const wait = Math.max(0, this.time - next.waitingSince);
      this.stats.totalWait += wait;
      this.stats.maxWait = Math.max(this.stats.maxWait, wait);
      this.stats.waitSamples += 1;
    }
    if (this.scenario.patience) {
      this.stats.patienceAtCallTotal += next.patience;
      if (next.priorityNeed && next.patience >= 50) this.stats.priorityNeedServedWell += 1;
    }
    this.recordEvent('called', `${next.number} called to ${counter.label} (${COUNTER_ROLE_LABEL[counter.role]})`, next.id, next.number, counter.id);
    return true;
  }

  /** Suggest a specialist for preparation only. The oldest issued ticket is always called first. */
  routeTicket(ticketId: string, counterId: string): boolean {
    const ticket = this.tickets.get(ticketId);
    const counter = this.counters.find((c) => c.id === counterId);
    if (!ticket || !counter) return false;
    if (ticket.state !== 'waiting' || !ticket.number) return false;
    ticket.preferredCounterId = counterId;
    this.recordEvent('routed', `Fail ${ticket.number} dirujuk ke ${counter.label}`, ticket.id, ticket.number, counter.id);
    return true;
  }

  /** Synthetic paperwork help. Shorten the current service, preserving approach and exit. */
  expediteCounter(counterId: string, seconds: number): number {
    const counter = this.counters.find(c => c.id === counterId);
    const ticket = counter?.ticketId ? this.tickets.get(counter.ticketId) : undefined;
    if (!ticket || (ticket.state !== 'called' && ticket.state !== 'serving') ||
        ticket.serviceStartsAt === null || ticket.serviceEndsAt === null || !Number.isFinite(seconds) || seconds <= 0) return 0;
    const before = ticket.serviceEndsAt;
    const earliest = Math.max(ticket.serviceStartsAt, this.time) + 0.5;
    ticket.serviceEndsAt = Math.min(before, round2(Math.max(earliest, before - seconds)));
    return round2(before - ticket.serviceEndsAt);
  }

  /** Apply a fast-service multiplier (<= 1) to a checkin/waiting guest from Tap-to-Assist. */
  boostTicketService(ticketId: string, multiplier: number): boolean {
    const ticket = this.tickets.get(ticketId);
    if (!ticket || !Number.isFinite(multiplier)) return false;
    if (ticket.state !== 'checkin' && ticket.state !== 'waiting') return false;
    const clamped = Math.min(1, Math.max(0.65, multiplier));
    ticket.serviceBoost = Math.min(ticket.serviceBoost, clamped);
    return true;
  }

  prioritizeTicket(ticketId: string): void {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) throw new Error(`Unknown ticket: ${ticketId}`);
    if (ticket.state !== 'waiting') throw new Error(`Ticket ${ticket.number} is not waiting and cannot be prioritised`);
    if (ticket.priorityRank) return;
    this.adjustTicketPatience(ticketId, 32);
    this.prioritySeq += 1;
    ticket.priorityRank = this.prioritySeq;
    this.recordEvent('prioritized', `${ticket.number} reassured without changing QMS order`, ticket.id, ticket.number);
  }

  private dispatchIdleCounters(): void {
    const n = this.counters.length;
    let guard = 0;
    while (guard < n * 2) {
      guard += 1;
      let dispatched = false;
      for (let offset = 1; offset <= n; offset += 1) {
        const idx = (this.lastCounterIndex + offset + n * 4) % n;
        const counter = this.counters[idx];
        if (counter.phase === 'idle' && this.callNextForCounter(counter)) {
          this.lastCounterIndex = idx;
          dispatched = true;
          break;
        }
      }
      if (!dispatched) break;
    }
  }

  private stepOnce(): void {
    this.time = round2(this.time + SIM_STEP_SECONDS);
    this.processArrivals();
    this.processIncident();
    this.processCheckinCompletions();
    this.processCounterPhases();
    this.processWalkoutDepartures();
    this.processPatience();
    this.dispatchIdleCounters();
  }

  /** Advance simulated time in fixed 0.1 s steps. */
  tick(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    this.accumulator += deltaSeconds;
    let guard = 0;
    while (this.accumulator + EPSILON >= SIM_STEP_SECONDS && guard < 10000) {
      guard += 1;
      this.accumulator -= SIM_STEP_SECONDS;
      this.stepOnce();
    }
    if (this.accumulator < 0) this.accumulator = 0;
  }

  /** Advance by an exact number of fixed steps (used by tests and benchmark scripts). */
  advance(seconds: number): void {
    const steps = Math.round(seconds / SIM_STEP_SECONDS);
    for (let i = 0; i < steps; i += 1) this.stepOnce();
  }

  /**
   * Affects the service duration of tickets that are called after this call. It is intended for the
   * synthetic Shift game (tired staff work slower); the queue demo leaves it at 1.
   */
  /**
   * Declare the serving staff member's synthetic expertise categories for a counter (game hook).
   * Tickets outside the expertise are served more slowly (referral simulation). An empty list is
   * a true generalist: every ticket mismatches. Pass null to clear the hook entirely (legacy demos).
   */
  setCounterExpertise(counterId: string, categories: readonly string[] | null): void {
    if (!this.counters.some((c) => c.id === counterId)) throw new Error(`Unknown counter: ${counterId}`);
    if (categories) this.counterExpertise.set(counterId, new Set(categories));
    else this.counterExpertise.delete(counterId);
  }

  /** Adjust a waiting ticket's patience (used by Shift training moments). Clamped to [8, 100]. */
  adjustTicketPatience(ticketId: string, delta: number): boolean {
    const ticket = this.tickets.get(ticketId);
    if (!ticket || ticket.state !== 'waiting' || !Number.isFinite(delta)) return false;
    ticket.patience = round2(Math.max(8, Math.min(100, ticket.patience + delta)));
    const cfg = this.scenario.patience;
    if (cfg) {
      if (ticket.patience < cfg.angryAt) ticket.moodEventLevel = 2;
      else if (ticket.patience < cfg.restlessAt) ticket.moodEventLevel = 1;
      else ticket.moodEventLevel = 0;
    }
    return true;
  }

  /** Adjust patience for every currently waiting guest; returns the count of affected guests. */
  adjustAllWaitingPatience(delta: number): number {
    let count = 0;
    for (const ticket of this.tickets.values()) {
      if (ticket.state === 'waiting' && this.adjustTicketPatience(ticket.id, delta)) count += 1;
    }
    return count;
  }

  /** Global multiplier on waiting guest patience drain (e.g. calm staff aura). Clamped to [0.5, 2]. */
  setPatienceDrainMultiplier(multiplier: number): void {
    this.patienceDrainMultiplier = Number.isFinite(multiplier) ? Math.min(2, Math.max(0.5, multiplier)) : 1;
  }

  setCounterServiceMultiplier(counterId: string, multiplier: number): void {
    if (!this.counters.some((c) => c.id === counterId)) throw new Error(`Unknown counter: ${counterId}`);
    const clamped = Number.isFinite(multiplier) ? Math.min(3, Math.max(0.7, multiplier)) : 1;
    if (Math.abs(clamped - 1) < 1e-9) this.counterServiceMultipliers.delete(counterId);
    else this.counterServiceMultipliers.set(counterId, clamped);
  }

  /**
   * Move a relief staff member onto a counter. The officer/clerk roles stay attached to their
   * counters, so changing the person cannot change the role mix; distinctness and roster IDs
   * are still validated. The base queue demo keeps its original staffing on reset().
   */
  setCounterStaff(counterId: string, staffId: string): void {
    const counter = this.counters.find((c) => c.id === counterId);
    if (!counter) throw new Error(`Unknown counter: ${counterId}`);
    if (!staffId.startsWith('staff_')) {
      throw new Error('Counter staffing invariant violated: every counter staff member must come from the staff roster');
    }
    const other = this.counters.find((c) => c.id !== counterId);
    if (other && other.staffId === staffId) {
      throw new Error('Counter staffing invariant violated: the officer and clerk must be two distinct staff members');
    }
    const previous = counter.staffId;
    if (previous === staffId) return;
    counter.staffId = staffId;
    validateCounterStaffing(this.counters.map((c) => ({ id: c.id, label: c.label, role: c.role, staffId: c.staffId })));
    this.recordEvent('staff_change', `${counter.label}: relief staff changed`, undefined, undefined, counter.id);
  }

  getEvents(limit = 12): SimEvent[] {
    return this.events.slice(-limit).map((e) => ({ ...e }));
  }

  getSnapshot(): QueueSnapshot {
    const tickets = this.orderedTickets();
    const waiting = tickets.filter((t) => t.state === 'waiting');
    const stats: QueueStats = {
      elapsedSeconds: round2(this.time),
      arrived: this.stats.arrivedTotal,
      scheduledArrivals: this.scheduledArrivals,
      completed: this.stats.completed,
      active: tickets.length,
      waiting: waiting.length,
      queueWaiting: waiting.filter((t) => t.location.kind === 'queue').length,
      seatedWaiting: waiting.filter((t) => t.location.kind === 'seat').length,
      overflowWaiting: waiting.filter((t) => t.location.kind === 'overflow').length,
      checkingIn: tickets.filter((t) => t.state === 'checkin').length,
      withCounter: tickets.filter((t) => t.state === 'called' || t.state === 'serving').length,
      leaving: tickets.filter((t) => t.state === 'leaving').length,
      arrivalsComplete:
        this.arrivalScheduleComplete ||
        (this.scheduledArrivals >= this.scenario.maxTickets) ||
        (this.nextArrivalAt > this.scenario.arrivalWindowSeconds + EPSILON && this.scheduledArrivals > 0),
      avgWaitSeconds: this.stats.waitSamples > 0 ? round1(this.stats.totalWait / this.stats.waitSamples) : null,
      maxWaitSeconds: this.stats.waitSamples > 0 ? round1(this.stats.maxWait) : null,
      walkouts: this.stats.walkouts,
      unservedDepartures: this.stats.unservedDepartures,
      angryWaiting: waiting.filter((t) => this.moodFor(t) === 'angry').length,
      patienceAtCallTotal: round1(this.stats.patienceAtCallTotal),
      priorityNeedServedWell: this.stats.priorityNeedServedWell,
      priorityNeedWalkouts: this.stats.priorityNeedWalkouts,
    };
    const counterSnaps: CounterSnapshot[] = this.counters.map((c) => {
      const t = c.ticketId ? this.tickets.get(c.ticketId) : undefined;
      return {
        id: c.id,
        label: c.label,
        role: c.role,
        staffId: c.staffId,
        phase: c.phase,
        ticketId: c.ticketId,
        ticketNumber: t?.number ?? null,
        ticketCategory: t?.category ?? null,
        ticketState: t?.state ?? null,
        since: c.since,
        served: c.served,
      };
    });
    const ticketSnaps: TicketSnapshot[] = tickets.map((t) => ({
      ...t,
      location: { ...t.location },
      timings: { ...t.timings },
      patience: round1(t.patience),
      mood: this.moodFor(t),
    }));
    const officer = this.counters.find((c) => c.role === 'officer')!;
    const clerk = this.counters.find((c) => c.role === 'clerk')!;
    return {
      incident: this.incident && this.time >= this.incident.opensAt
        ? { ...this.incident, witnessIds: [...this.incident.witnessIds] } : null,
      qms: { ...this.qms },
      time: round2(this.time),
      scenarioId: this.scenario.id,
      scenarioName: this.scenario.name,
      counters: counterSnaps,
      tickets: ticketSnaps,
      stats,
      staffing: {
        counterStaffCount: 2,
        officerStaffId: officer.staffId,
        clerkStaffId: clerk.staffId,
        invariant: 'Exactly 2 counter staff at all times: 1 officer + 1 clerk',
      },
    };
  }
}
