/**
 * Domain types for the isolated customer-queue prototype.
 *
 * This module deliberately knows nothing about Three.js, meshes or DOM. All policies
 * (ticket categories, service durations, queue/seat allocation) are synthetic training
 * placeholders and must not be read as verified PERKESO operating procedures.
 */

export type CounterRole = 'officer' | 'clerk';
export type TicketCategory = 'faedah' | 'majikan' | 'penguatkuasaan';
export type TicketState = 'checkin' | 'waiting' | 'called' | 'serving' | 'leaving';
export type CounterPhase = 'idle' | 'approach' | 'service' | 'closing';

/**
 * Synthetic guest patience mood, derived from the ticket's remaining patience:
 * calm above `restlessAt`, restless between `angryAt` and `restlessAt`, angry below `angryAt`.
 * This is invented gameplay flavor, not a model of real visitor behaviour.
 */
export type GuestMood = 'calm' | 'restless' | 'angry';

/** Synthetic patience tuning for scenarios that enable it. All values are invented gameplay rules. */
export interface PatienceConfig {
  /** Patience points lost per second while in the waiting state; drawn uniformly per guest. */
  drainMin: number;
  drainMax: number;
  /** Below this remaining patience the guest is restless. */
  restlessAt: number;
  /** Below this remaining patience the guest is angry; at zero they walk out unserved. */
  angryAt: number;
}

export interface CounterDefinition {
  id: string;
  label: string;
  role: CounterRole;
  staffId: string;
}

export interface QueueSimConfig {
  counters: CounterDefinition[];
  /** Ordered synthetic seat IDs available in the waiting area. */
  seatIds: string[];
  queueCapacity: number;
  overflowCapacity: number;
}

export type WaitingLocation =
  | { kind: 'queue'; index: number }
  | { kind: 'seat'; seatId: string }
  | { kind: 'overflow'; index: number };

export type TicketLocation =
  | { kind: 'entry' }
  | WaitingLocation
  | { kind: 'counter'; counterId: string }
  | { kind: 'exit' };

export interface ServiceRange {
  min: number;
  max: number;
}

export interface BurstDefinition {
  afterSeconds: number;
  count: number;
  intervalMin: number;
  intervalMax: number;
}

export interface ScenarioDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  /** Present only for synthetic gameplay scenarios used by the Shift mode. */
  gameOnly?: boolean;
  seed: number;
  initialWaiting: number;
  initialWaitingSpacingSeconds: number;
  initialDelaySeconds: number;
  arrivalInterval: ServiceRange;
  burst?: BurstDefinition;
  maxTickets: number;
  arrivalWindowSeconds: number;
  categoryWeights: Record<TicketCategory, number>;
  serviceRanges: Record<TicketCategory, ServiceRange>;
  checkinSeconds: number;
  approachSeconds: number;
  leaveSeconds: number;
  assistedChance: number;
  assistedMultiplier: number;
  /** Fraction of guests with synthetic priority needs (warga emas / OKU / keperluan khas); zero disables. */
  priorityNeedChance?: number;
  /** When present, waiting guests lose patience and can walk out angry. Absent means infinite patience. */
  patience?: PatienceConfig;
}

export type WalkIn = 'lost' | 'officer';
export type QmsResponse = 'guide' | 'refer' | 'wait' | 'bypass';
export interface QmsIncident {
  visitorId: string;
  kind: WalkIn;
  opensAt: number;
  endsAt: number;
  witnessIds: string[];
  corrected: boolean;
}

export interface Ticket {
  id: string;
  sequence: number;
  number: string;
  category: TicketCategory;
  categoryLabel: string;
  syntheticName: string;
  /** Unnumbered arrivals approaching the lobby instead of the kiosk. */
  walkIn: WalkIn | null;
  officerNote: boolean;
  state: TicketState;
  location: TicketLocation;
  assisted: boolean;
  seeded: boolean;
  arrivedAt: number;
  checkinEndsAt: number;
  waitingSince: number | null;
  calledAt: number | null;
  serviceStartsAt: number | null;
  serviceEndsAt: number | null;
  leavingEndsAt: number | null;
  counterId: string | null;
  timings: {
    checkin: number;
    approach: number;
    service: number;
    leave: number;
  };
  heldForCapacity: boolean;
  /** Remaining patience points (starts at 100); only meaningful when the scenario enables patience. */
  patience: number;
  /** Patience points lost per second while waiting for this particular guest. */
  patienceDrainPerSecond: number;
  /** Highest mood level already announced through an event (0 none, 1 restless, 2 angry). */
  moodEventLevel: number;
  /** Legacy field records a reassurance action. No effect on QMS order. */
  priorityRank: number;
  /** True when the guest left angry because patience ran out before being served. */
  walkout: boolean;
  /**
   * Synthetic referral state of the service: 'check' when the counter staff lacks the ticket's
   * category expertise (slower, consulting colleagues), 'deep' when the case needed a full
   * referral; 'none' otherwise. Only meaningful once the ticket is called.
   */
  consultKind: 'none' | 'check' | 'deep';
  /** Synthetic priority-needs guest (warga emas / OKU / keperluan khas). Cosmetic in demos; scored in the Shift game. */
  priorityNeed: boolean;
  /** Optional player-routed counter ID (triage mechanic in Shift game). */
  preferredCounterId: string | null;
  /** Multiplicative fast-service boost from Tap-to-Assist (<= 1; 1 means normal speed). */
  serviceBoost: number;
  /** True once called to preferredCounterId matching counter expertise. */
  triageMatched: boolean;
}

export interface CounterRuntime extends CounterDefinition {
  phase: CounterPhase;
  ticketId: string | null;
  since: number;
  served: number;
}

export interface CounterSnapshot {
  id: string;
  label: string;
  role: CounterRole;
  staffId: string;
  phase: CounterPhase;
  ticketId: string | null;
  ticketNumber: string | null;
  ticketCategory: TicketCategory | null;
  ticketState: TicketState | null;
  since: number;
  served: number;
}

export interface TicketSnapshot {
  id: string;
  sequence: number;
  number: string;
  category: TicketCategory;
  categoryLabel: string;
  syntheticName: string;
  /** Unnumbered arrivals approaching the lobby instead of the kiosk. */
  walkIn: WalkIn | null;
  officerNote: boolean;
  state: TicketState;
  location: TicketLocation;
  assisted: boolean;
  seeded: boolean;
  arrivedAt: number;
  checkinEndsAt: number;
  waitingSince: number | null;
  calledAt: number | null;
  serviceStartsAt: number | null;
  serviceEndsAt: number | null;
  leavingEndsAt: number | null;
  counterId: string | null;
  timings: Ticket['timings'];
  heldForCapacity: boolean;
  patience: number;
  patienceDrainPerSecond: number;
  priorityRank: number;
  walkout: boolean;
  consultKind: 'none' | 'check' | 'deep';
  priorityNeed: boolean;
  preferredCounterId: string | null;
  serviceBoost: number;
  triageMatched: boolean;
  /** Derived mood for display; always 'calm' when the scenario does not enable patience. */
  mood: GuestMood;
}

export interface QueueStats {
  elapsedSeconds: number;
  arrived: number;
  scheduledArrivals: number;
  completed: number;
  active: number;
  waiting: number;
  queueWaiting: number;
  seatedWaiting: number;
  overflowWaiting: number;
  checkingIn: number;
  withCounter: number;
  leaving: number;
  arrivalsComplete: boolean;
  avgWaitSeconds: number | null;
  maxWaitSeconds: number | null;
  /** Guests who left angry because their patience ran out while waiting. */
  walkouts: number;
  /** Guests removed without completing service (angry walkouts that finished their exit walk). */
  unservedDepartures: number;
  /** Guests currently waiting whose mood is angry. */
  angryWaiting: number;
  /** Sum of the remaining patience of every guest at the moment they were called (mood bonus pool). */
  patienceAtCallTotal: number;
  /** Priority-needs guests called while their patience was still healthy (served mesra). */
  priorityNeedServedWell: number;
  /** Priority-needs guests who walked out angry. */
  priorityNeedWalkouts: number;
}

export interface QueueSnapshot {
  incident: QmsIncident | null;
  qms: { helped: number; missed: number; mistakes: number };
  time: number;
  scenarioId: string;
  scenarioName: string;
  counters: CounterSnapshot[];
  tickets: TicketSnapshot[];
  stats: QueueStats;
  staffing: {
    counterStaffCount: number;
    officerStaffId: string;
    clerkStaffId: string;
    invariant: string;
  };
}

export type SimEventType =
  | 'qms_protest'
  | 'qms_mistake'
  | 'qms_helped'
  | 'qms_timeout'
  | 'arrival'
  | 'checkin_complete'
  | 'held_for_capacity'
  | 'called'
  | 'service_start'
  | 'service_complete'
  | 'exit'
  | 'staff_change'
  | 'guest_restless'
  | 'guest_angry'
  | 'walkout'
  | 'prioritized'
  | 'routed'
  | 'consult'
  | 'reset';

export interface SimEvent {
  id: number;
  time: number;
  type: SimEventType;
  message: string;
  ticketId?: string;
  ticketNumber?: string;
  counterId?: string;
}

export const TICKET_CATEGORY_META: Record<TicketCategory, { label: string; prefix: string }> = {
  faedah: { label: 'Faedah', prefix: 'A' },
  majikan: { label: 'Majikan', prefix: 'B' },
  penguatkuasaan: { label: 'Penguatkuasaan', prefix: 'C' },
};

export const COUNTER_ROLE_LABEL: Record<CounterRole, string> = {
  officer: 'Officer',
  clerk: 'Clerk',
};
