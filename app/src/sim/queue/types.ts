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
}

export interface Ticket {
  id: string;
  sequence: number;
  number: string;
  category: TicketCategory;
  categoryLabel: string;
  syntheticName: string;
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
}

export interface QueueSnapshot {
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
  | 'arrival'
  | 'checkin_complete'
  | 'held_for_capacity'
  | 'called'
  | 'service_start'
  | 'service_complete'
  | 'exit'
  | 'staff_change'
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
