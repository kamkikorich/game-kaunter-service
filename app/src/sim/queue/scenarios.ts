import type { QueueSimConfig, ScenarioDefinition, TicketCategory } from './types';

/**
 * Synthetic workload presets. Arrival rates, service ranges and category mixes are invented
 * for the prototype and are NOT measured PERKESO Keningau data.
 */
export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'calm',
    name: 'Calm morning',
    shortName: 'Calm',
    description: 'Light synthetic arrivals with two priority counters open. Good for inspecting the flow.',
    seed: 20260119,
    initialWaiting: 2,
    initialWaitingSpacingSeconds: 1.4,
    initialDelaySeconds: 3.5,
    arrivalInterval: { min: 12, max: 18 },
    maxTickets: 12,
    arrivalWindowSeconds: 150,
    categoryWeights: { faedah: 0.5, majikan: 0.3, penguatkuasaan: 0.2 },
    serviceRanges: { faedah: { min: 16, max: 24 }, majikan: { min: 12, max: 18 }, penguatkuasaan: { min: 18, max: 28 } },
    checkinSeconds: 7.8,
    approachSeconds: 4.2,
    leaveSeconds: 5.5,
    assistedChance: 0.14,
    assistedMultiplier: 1.4,
  },
  {
    id: 'busy',
    name: 'Busy mid-morning',
    shortName: 'Busy',
    description: 'A steady synthetic rush that fills the lane and most of the 16 waiting seats.',
    seed: 20260207,
    initialWaiting: 6,
    initialWaitingSpacingSeconds: 1.1,
    initialDelaySeconds: 2.0,
    arrivalInterval: { min: 5.2, max: 8.0 },
    maxTickets: 26,
    arrivalWindowSeconds: 210,
    categoryWeights: { faedah: 0.48, majikan: 0.28, penguatkuasaan: 0.24 },
    serviceRanges: { faedah: { min: 18, max: 27 }, majikan: { min: 14, max: 21 }, penguatkuasaan: { min: 22, max: 33 } },
    checkinSeconds: 7.8,
    approachSeconds: 4.2,
    leaveSeconds: 5.5,
    assistedChance: 0.2,
    assistedMultiplier: 1.45,
  },
  {
    id: 'surge',
    name: 'Late-morning surge',
    shortName: 'Surge',
    description: 'A short synthetic burst of arrivals tests queue compaction, overflow and seat reuse.',
    seed: 20260331,
    initialWaiting: 4,
    initialWaitingSpacingSeconds: 1.0,
    initialDelaySeconds: 1.4,
    arrivalInterval: { min: 7.5, max: 11.0 },
    burst: { afterSeconds: 24, count: 6, intervalMin: 2.2, intervalMax: 3.4 },
    maxTickets: 28,
    arrivalWindowSeconds: 220,
    categoryWeights: { faedah: 0.46, majikan: 0.29, penguatkuasaan: 0.25 },
    serviceRanges: { faedah: { min: 19, max: 28 }, majikan: { min: 15, max: 22 }, penguatkuasaan: { min: 22, max: 34 } },
    checkinSeconds: 7.8,
    approachSeconds: 4.2,
    leaveSeconds: 5.5,
    assistedChance: 0.18,
    assistedMultiplier: 1.5,
  },
  {
    id: 'assisted',
    name: 'Assisted-visitor morning',
    shortName: 'Assisted',
    description: 'More synthetic visitors need extra time; counter roles and queue order stay unchanged.',
    seed: 20260412,
    initialWaiting: 4,
    initialWaitingSpacingSeconds: 1.2,
    initialDelaySeconds: 2.5,
    arrivalInterval: { min: 8.5, max: 13.0 },
    maxTickets: 18,
    arrivalWindowSeconds: 190,
    categoryWeights: { faedah: 0.55, majikan: 0.25, penguatkuasaan: 0.2 },
    serviceRanges: { faedah: { min: 17, max: 25 }, majikan: { min: 13, max: 20 }, penguatkuasaan: { min: 19, max: 29 } },
    checkinSeconds: 7.8,
    approachSeconds: 4.2,
    leaveSeconds: 5.5,
    assistedChance: 0.48,
    assistedMultiplier: 1.55,
  },
  {
    // Shadow-work scenario for the interactive Shift game (see app/src/game/ShiftGame.ts).
    // The numbers are tuned for a 120-second fictional training challenge, not measured service data.
    id: 'shift',
    name: 'Keningau morning shift (game)',
    shortName: 'Shift',
    description: 'A two-minute fictional shift challenge: serve the target number of guests while rotating tired counter staff.',
    gameOnly: true,
    seed: 20260521,
    initialWaiting: 4,
    initialWaitingSpacingSeconds: 1.0,
    initialDelaySeconds: 1.5,
    arrivalInterval: { min: 7.0, max: 10.0 },
    maxTickets: 14,
    arrivalWindowSeconds: 100,
    categoryWeights: { faedah: 0.5, majikan: 0.3, penguatkuasaan: 0.2 },
    serviceRanges: { faedah: { min: 10, max: 15 }, majikan: { min: 8, max: 12 }, penguatkuasaan: { min: 12, max: 17 } },
    checkinSeconds: 5.0,
    approachSeconds: 3.5,
    leaveSeconds: 4.5,
    assistedChance: 0.16,
    assistedMultiplier: 1.35,
    // Synthetic patience rules: each guest draws a drain rate in this range at creation.
    // Tuned so impatient guests threaten to walk out during the busiest minute of the 120 s
    // shift unless the player keeps service fast or pulls them forward; see docs/SHIFT_GAME.md.
    patience: { drainMin: 1.6, drainMax: 2.2, restlessAt: 60, angryAt: 30 },
    priorityNeedChance: 0.2,
  },
];

/** Fixed counter staffing: exactly two staff, one officer and one clerk. */
export const COUNTER_STAFF_CONFIG: QueueSimConfig['counters'] = [
  { id: 'counter_1', label: 'Kaunter 1', role: 'officer', staffId: 'staff_daniel' },
  { id: 'counter_2', label: 'Kaunter 2', role: 'clerk', staffId: 'staff_farah' },
];

export const DEFAULT_QUEUE_CAPACITY = 3;
export const DEFAULT_OVERFLOW_CAPACITY = 4;

export function scenarioById(id: string): ScenarioDefinition {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}

export function categoryOrder(): TicketCategory[] {
  return ['faedah', 'majikan', 'penguatkuasaan'];
}
