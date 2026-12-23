/**
 * ShiftGame — the small, synthetic gameplay layer over the isolated queue simulation.
 *
 * A two-minute shift: keep both counters staffed (one officer + one clerk), serve the target number
 * of guests, and rotate tired counter staff before fatigue slows service. All rules, names and
 * numbers are invented for the fictional training prototype and must not be read as PERKESO policy.
 */
import { mulberry32, qmsOrder } from '../sim/queue/QueueSimulation';
import type { QmsResponse, CounterRole, CounterSnapshot, QueueSimulation, QueueSnapshot } from '../sim/queue';
import {
  SHIFT_MOMENT_DEFINITIONS,
  buildShiftDebrief,
  type ShiftDebriefItem,
  type ShiftMoment,
  type ShiftMomentOutcome,
  type ShiftMomentQuality,
} from './shiftMoments';

import {
  SHIFT_ASSIST_TEMPLATES,
  SHIFT_ASSIST_TRIGGER_TIMES,
  type ShiftAssistTask,
} from './shiftAssists';
import { openFile, reviewSheet, temperament, type FileReview, type ReviewTap } from './fileReview';
import { IncidentResponse, CLEAR_DESK_AFTER } from './incidentResponse';
import { counterIncident } from './counterIncident';
import { QuickEvents, type QuickTask, type TapResult } from './quickEvents';
import type { StaffTraitDef } from './staffTraits';
import {
  PUSH_POOR_FEEDBACK,
  STAFF_COMPOSURE_OPTIONS,
  composureThresholds,
  staffComposureEventCopy,
  timedOutStaffFeedback,
  type StaffComposureEvent,
  type StaffComposureMood,
  type StaffComposureOption,
  type StaffComposureResolution,
} from './staffComposure';

export type { ShiftDebriefItem, ShiftMoment, ShiftMomentOutcome, ShiftMomentQuality, ShiftAssistTask, StaffTraitDef };

export interface ShiftEligibleStaff {
  id: string;
  name: string;
  shortName: string;
  role: string;
  badge: string;
  /** Synthetic category expertise for the referral mechanic; derived from the roster unit. */
  expertise: readonly string[];
  /** Optional synthetic personality trait; undefined keeps neutral legacy balance. */
  trait?: StaffTraitDef;
}

export interface ShiftGameConfig {
  durationSeconds: number;
  targetServed: number;
  maxRotations: number;
  staminaMax: number;
  counterDrainPerSecond: number;
  offCounterRecoveryPerSecond: number;
  /** Below this stamina, service pace softens. */
  fatigueSoftAt: number;
  fatigueSoftPace: number;
  /** Below this stamina, service pace softens further. */
  fatigueHardAt: number;
  fatigueHardPace: number;
  /** Pass requires the lowest energy recorded by any counter staff member during the shift to be at least this value. */
  minEnergyToPass: number;
  /** Pass requires no more than this many angry walkouts during the shift. */
  maxWalkouts: number;
  /** Number of reassurance actions the player may use in one shift. */
  priorityBudget: number;
  /** "Calm" star thresholds shown on the result screen. */
  calmWaitTarget: number;
  calmEnergyTarget: number;
  /** Score rules: base points per completed guest, plus the guest's remaining patience as a bonus. */
  serveScore: number;
  /** Score penalty per angry walkout. */
  walkoutPenalty: number;
  /** Bonus per priority-needs guest served while their patience was still healthy. */
  priorityNeedBonus: number;
  /** Extra penalty when a priority-needs guest walks out (on top of the normal walkout penalty). */
  priorityNeedWalkoutPenalty: number;
  /** Optional campaign/upgrade multiplier for Tap-to-Assist score rewards (default 1). */
  assistScoreMultiplier?: number;
  /** Optional campaign override for Tap-to-Assist trigger timestamps. */
  assistTriggerTimes?: readonly number[];
  eventSeed?: number;
  /** Alternate safety scenes across campaign runs, even if the player also changes day. */
  incidentSeed?: number;
  rank?: number;
}

export const SHIFT_GAME_CONFIG: ShiftGameConfig = {
  durationSeconds: 120,
  // Tuned against the 'shift' scenario; see tests/shift.test.ts for the live simulation checks.
  targetServed: 9,
  maxRotations: 4,
  staminaMax: 100,
  counterDrainPerSecond: 1.1,
  offCounterRecoveryPerSecond: 2.2,
  fatigueSoftAt: 45,
  fatigueSoftPace: 1.3,
  fatigueHardAt: 20,
  fatigueHardPace: 1.7,
  minEnergyToPass: 35,
  maxWalkouts: 2,
  priorityBudget: 3,
  calmWaitTarget: 45,
  calmEnergyTarget: 45,
  serveScore: 100,
  walkoutPenalty: 150,
  priorityNeedBonus: 40,
  priorityNeedWalkoutPenalty: 100,
};

export type ShiftDifficultyId = 'practice' | 'standard' | 'peak';

export interface ShiftDifficultyDefinition {
  id: ShiftDifficultyId;
  label: string;
  /** One-line summary derived from the config values at display time. */
  config: ShiftGameConfig;
}

/**
 * Three synthetic difficulty presets. They share the same shift scenario, drain/recovery and
 * fatigue rules; they differ in guest target, minimum-energy requirements and rotation budget.
 * They are gameplay tuning, not HR policy.
 */
export const SHIFT_DIFFICULTIES: readonly ShiftDifficultyDefinition[] = [
  {
    id: 'practice',
    label: 'Latihan',
    config: {
      ...SHIFT_GAME_CONFIG,
      targetServed: 8,
      minEnergyToPass: 30,
      maxWalkouts: 3,
      priorityBudget: 4,
      calmWaitTarget: 50,
      calmEnergyTarget: 40,
    },
  },
  {
    id: 'standard',
    label: 'Piawai',
    config: { ...SHIFT_GAME_CONFIG },
  },
  {
    id: 'peak',
    label: 'Puncak',
    config: {
      ...SHIFT_GAME_CONFIG,
      targetServed: 10,
      minEnergyToPass: 40,
      maxRotations: 4,
      maxWalkouts: 1,
      priorityBudget: 2,
      calmWaitTarget: 45,
      calmEnergyTarget: 45,
    },
  },
];

export function shiftDifficulty(id: string): ShiftDifficultyDefinition {
  return SHIFT_DIFFICULTIES.find((d) => d.id === id) ?? SHIFT_DIFFICULTIES.find((d) => d.id === 'standard')!;
}

export type ShiftPhase = 'briefing' | 'running' | 'ended';
export type ShiftFatigue = 'fresh' | 'tired' | 'exhausted';

export interface ShiftStaffStatus {
  id: string;
  stamina: number;
  atCounter: boolean;
  counterId: string | null;
}

export interface ShiftCounterView {
  id: string;
  label: string;
  role: CounterRole;
  staffId: string;
  staffName: string;
  stamina: number;
  pace: number;
  fatigue: ShiftFatigue;
  phase: string;
  ticketNumber: string | null;
  served: number;
  /** Synthetic expertise of the current occupant; empty for generalists. */
  expertise: readonly string[];
  /** Optional synthetic personality trait of the current occupant. */
  trait?: StaffTraitDef;
  /** Referral state of the service in progress at this counter. */
  consultKind: 'none' | 'check' | 'deep';
  /** Human composure mood derived from stamina and recent stress. */
  mood: StaffComposureMood;
  /** Eligible relief staff for this counter, excluding its current occupant. */
  options: ShiftEligibleStaff[];
}

/** One synthetic commendation on the result card; medals are cosmetic feedback, not policy. */
export interface ShiftMedal {
  id: 'mesra' | 'kpis' | 'tenaga' | 'sempurna';
  label: string;
  description: string;
  earned: boolean;
}

export interface ShiftScoreBreakdown {
  /** serveScore × completed guests. */
  servePoints: number;
  /** Sum of the remaining patience of every completed guest at the moment they were called. */
  moodBonus: number;
  /** −walkoutPenalty × walkouts. */
  walkoutPenalty: number;
  /** +priorityNeedBonus × priority-needs guests served mesra, −extra for their walkouts. */
  priorityNeedAdjustment: number;
  /** Bonus/penalty from Hiver-inspired training moments (HEARD, Curveball, Branch Point). */
  serviceSkillBonus: number;
  total: number;
}

export interface ShiftResult {
  xp?: number;
  quickCompleted?: number;
  quickPerfect?: number;
  filesDelivered?: number;
  filesPerfect?: number;
  qms?: QueueSnapshot["qms"];
  safetyReport?: string;
  privacyBonus?: number;
  served: number;
  targetServed: number;
  passed: boolean;
  stars: number;
  rotationsUsed: number;
  avgWaitSeconds: number | null;
  maxWaitSeconds: number | null;
  /** Lowest stamina recorded by any counter staff member while the shift was running. */
  minCounterEnergy: number;
  energyRequired: number;
  elapsedSeconds: number;
  activeRemaining: number;
  walkouts: number;
  walkoutsAllowed: number;
  score: ShiftScoreBreakdown;
  medals: ShiftMedal[];
  momentsAnswered: number;
  momentsBest: number;
  debrief: ShiftDebriefItem[];
}

/** Waiting-guest row for the queue panel: what the player needs to decide on. */
export interface ShiftWaitingView {
  ticketId: string;
  number: string;
  category: string;
  categoryLabel: string;
  patience: number;
  mood: 'calm' | 'restless' | 'angry';
  prioritized: boolean;
  priorityNeed: boolean;
  preferredCounterId: string | null;
  needsAssist: boolean;
}

export interface ShiftState {
  phase: ShiftPhase;
  elapsedSeconds: number;
  remainingSeconds: number;
  durationSeconds: number;
  rotationsLeft: number;
  rotationsUsed: number;
  targetServed: number;
  served: number;
  waiting: number;
  avgWaitSeconds: number | null;
  /** Lowest stamina recorded by any counter staff member so far in this shift. */
  minCounterEnergy: number;
  walkouts: number;
  walkoutsAllowed: number;
  angryWaiting: number;
  priorityLeft: number;
  /** Live projected score (before end-of-shift finalisation). */
  liveScore: number;
  /** Waiting guests in call order (QMS), capped for display. */
  waitingGuests: ShiftWaitingView[];
  counters: ShiftCounterView[];
  staff: ShiftStaffStatus[];
  quickTask: QuickTask | null;
  quickCompleted: number;
  quickPerfect: number;
  xp: number;
  safetyReport: string;
  activeMoment: ShiftMoment | null;
  /** Staff breaking-point card (Had Sabar Staf) when a counter colleague is overwhelmed. */
  staffEvent: StaffComposureEvent | null;
  staffEventsTotal: number;
  staffEventsSupported: number;
  activeAssist: ShiftAssistTask | null;
  triageMatches: number;
  assistsCompleted: number;
  momentsAnswered: number;
  momentsBest: number;
  result: ShiftResult | null;
}

export interface ShiftRouteResult {
  ok: boolean;
  matched: boolean;
  scoreDelta: number;
  message: string;
}

export interface ShiftAssistResolution {
  ok: boolean;
  message: string;
  scoreDelta?: number;
  patienceDelta?: number;
  label?: string;
  ticketNumber?: string;
}

export interface ShiftMomentResolution {
  ok: boolean;
  message: string;
  quality?: ShiftMomentQuality;
  scoreDelta?: number;
  patienceDelta?: number;
  technique?: string;
}

export interface ShiftRotationResult {
  ok: boolean;
  message: string;
}

interface EligibilityMap {
  officer: ShiftEligibleStaff[];
  clerk: ShiftEligibleStaff[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class ShiftGame {
  readonly sim: QueueSimulation;
  readonly config: ShiftGameConfig;
  private readonly eligible: EligibilityMap;
  private readonly stamina = new Map<string, number>();
  private phaseValue: ShiftPhase = 'briefing';
  private elapsed = 0;
  private quick: QuickEvents | null = null;
  private readonly delivered = new Set<string>();
  private file: FileReview | null = null;
  private filesPerfect = 0;

  get fileReview(): Readonly<FileReview> | null { return this.file; }

  get carryingFile(): string | null { return this.file?.ticketId ?? null; }
  hasDelivered(ticketId: string): boolean { return this.delivered.has(ticketId); }
  private rotationsUsed = 0;
  private priorityUsed = 0;
  private minCounterEnergy = 0;
  private triggeredMoments = new Set<string>();
  private response = new IncidentResponse();
  get intervention(): Readonly<Pick<IncidentResponse, 'dispatch' | 'witness' | 'privacyBonus'>> { return this.response; }
  private safetyReport = '';
  private activeMomentValue: ShiftMoment | null = null;
  private momentOutcomes: ShiftMomentOutcome[] = [];
  private momentBonusScore = 0;
  private triageBonusScore = 0;
  private assistBonusScore = 0;
  private traitServeBonus = 0;
  private lastCounterServed = new Map<string, number>();
  private triageMatches = 0;
  private assistsCompleted = 0;
  private triageRewardedTickets = new Set<string>();
  private triggeredAssistSlots = new Set<number>();
  private activeAssistValue: ShiftAssistTask | null = null;
  private staffStressSeconds = new Map<string, number>();
  private staffEventValue: StaffComposureEvent | null = null;
  private staffEventDone = new Set<string>();
  private staffSupported = new Set<string>();
  private staffCareScore = 0;
  private staffEventsTotal = 0;
  private staffEventsSupported = 0;
  private resultValue: ShiftResult | null = null;

  constructor(sim: QueueSimulation, eligible: EligibilityMap, config: ShiftGameConfig = SHIFT_GAME_CONFIG) {
    this.sim = sim;
    this.eligible = {
      officer: eligible.officer.map((s) => ({ ...s })),
      clerk: eligible.clerk.map((s) => ({ ...s })),
    };
    this.config = { ...config };
    this.minCounterEnergy = this.config.staminaMax;
    if (this.eligible.officer.length === 0 || this.eligible.clerk.length === 0) {
      throw new Error('Shift game needs at least one eligible officer and one eligible clerk');
    }
    const ids = this.allEligible().map((s) => s.id);
    if (new Set(ids).size !== ids.length) throw new Error('Eligible counter staff IDs must be distinct');
    // The starting pair must be members of their respective relief pools.
    for (const c of sim.getSnapshot().counters) {
      if (!this.findEligible(c.role, c.staffId)) {
        throw new Error(`Shift game starting counter staff ${c.staffId} is not in the ${c.role} relief pool`);
      }
    }
    for (const s of this.allEligible()) this.stamina.set(s.id, this.config.staminaMax);
  }

  get phase(): ShiftPhase {
    return this.phaseValue;
  }

  get elapsedSeconds(): number {
    return this.elapsed;
  }

  get rotationsLeft(): number {
    return Math.max(0, this.config.maxRotations - this.rotationsUsed);
  }

  get priorityLeft(): number {
    return Math.max(0, this.config.priorityBudget - this.priorityUsed);
  }

  private allEligible(): ShiftEligibleStaff[] {
    return [...this.eligible.officer, ...this.eligible.clerk];
  }

  private findEligible(role: CounterRole, id: string): ShiftEligibleStaff | undefined {
    return this.eligible[role].find((s) => s.id === id);
  }

  private staffOf(snap: QueueSnapshot, counterId: string): CounterSnapshot {
    const c = snap.counters.find((x) => x.id === counterId);
    if (!c) throw new Error(`Unknown counter: ${counterId}`);
    return c;
  }

  private fatigueFor(stamina: number): ShiftFatigue {
    if (stamina < this.config.fatigueHardAt) return 'exhausted';
    if (stamina < this.config.fatigueSoftAt) return 'tired';
    return 'fresh';
  }

  private paceFor(stamina: number): number {
    if (stamina < this.config.fatigueHardAt) return this.config.fatigueHardPace;
    if (stamina < this.config.fatigueSoftAt) return this.config.fatigueSoftPace;
    return 1;
  }

  private currentStamina(id: string): number {
    return this.stamina.get(id) ?? this.config.staminaMax;
  }

  /** Track the lowest energy any counter staff member has reached while on a counter. */
  private observeCounterEnergy(snap: QueueSnapshot): void {
    for (const c of snap.counters) {
      const value = this.currentStamina(c.staffId);
      if (value < this.minCounterEnergy) this.minCounterEnergy = value;
    }
  }

  private applyPaces(snap = this.sim.getSnapshot()): void {
    let totalCalmAura = 0;
    for (const c of snap.counters) {
      const staff = this.findEligible(c.role, c.staffId);
      const speedMult = staff?.trait?.serviceSpeedMult ?? 1;
      totalCalmAura += staff?.trait?.calmAura ?? 0;
      this.sim.setCounterServiceMultiplier(c.id, this.paceFor(this.currentStamina(c.staffId)) * speedMult);
    }
    this.sim.setPatienceDrainMultiplier(1 - Math.min(0.3, Math.max(0, totalCalmAura)));
  }

  /** Start (or restart) a fresh shift. Resets the attached simulation to t=0. */
  start(): void {
    this.sim.reset();
    for (const s of this.allEligible()) this.stamina.set(s.id, this.config.staminaMax);
    this.elapsed = 0;
    this.delivered.clear();
    this.filesPerfect = 0;
    this.file = null;
    this.quick = new QuickEvents(this.config.eventSeed ?? this.sim.scenario.seed, this.config.rank ?? 0);
    this.rotationsUsed = 0;
    this.priorityUsed = 0;
    this.minCounterEnergy = this.config.staminaMax;
    this.triggeredMoments.clear();
    this.safetyReport = '';
    this.response = new IncidentResponse();
    this.activeMomentValue = null;
    this.momentOutcomes = [];
    this.momentBonusScore = 0;
    this.triageBonusScore = 0;
    this.assistBonusScore = 0;
    this.traitServeBonus = 0;
    this.lastCounterServed.clear();
    for (const c of this.sim.getSnapshot().counters) this.lastCounterServed.set(c.id, c.served);
    this.triageMatches = 0;
    this.assistsCompleted = 0;
    this.triageRewardedTickets.clear();
    this.triggeredAssistSlots.clear();
    this.activeAssistValue = null;
    this.staffStressSeconds.clear();
    this.staffEventValue = null;
    this.staffEventDone.clear();
    this.staffSupported.clear();
    this.staffCareScore = 0;
    this.staffEventsTotal = 0;
    this.staffEventsSupported = 0;
    this.resultValue = null;
    this.phaseValue = 'running';
    this.applyPaces();
    this.applyExpertise();
  }

  /** Push each counter occupant's synthetic expertise into the simulation. */
  private applyExpertise(): void {
    for (const c of this.sim.getSnapshot().counters) {
      const staff = this.findEligible(c.role, c.staffId);
      this.sim.setCounterExpertise(c.id, staff?.expertise ?? []);
    }
  }

  /**
   * Advance the shift and its simulation. Only does anything while running. The simulation never
   * advances past the shift duration, so the result snapshot is taken at the final shift moment.
   */
  tick(deltaSeconds: number): QueueSnapshot | undefined {
    if (this.phaseValue !== 'running' || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    // Start, swaps and the previous tick already applied the current fatigue.
    const remaining = Math.max(0, this.config.durationSeconds - this.elapsed);
    const used = Math.min(deltaSeconds, remaining);
    if (used > 0) this.sim.tick(used);
    this.elapsed = Math.min(this.config.durationSeconds, this.elapsed + used);
    const snap = this.sim.getSnapshot();
    const atCounter = new Map<string, string>();
    for (const c of snap.counters) {
      atCounter.set(c.staffId, c.id);
      const prevServed = this.lastCounterServed.get(c.id) ?? 0;
      if (c.served > prevServed) {
        const staff = this.findEligible(c.role, c.staffId);
        const bonus = staff?.trait?.serveBonus ?? 0;
        if (bonus > 0) this.traitServeBonus += bonus * (c.served - prevServed);
      }
      this.lastCounterServed.set(c.id, c.served);
    }
    for (const s of this.allEligible()) {
      const onCounter = atCounter.has(s.id);
      const drainMult = onCounter ? (s.trait?.drainMult ?? 1) : 1;
      const rate = onCounter ? -this.config.counterDrainPerSecond * drainMult : this.config.offCounterRecoveryPerSecond;
      this.stamina.set(s.id, clamp(this.currentStamina(s.id) + rate * used, 0, this.config.staminaMax));
    }
    this.observeCounterEnergy(snap);
    this.applyPaces(snap);
    this.updateStaffComposure(snap, used);
    if (this.carryingFile && !snap.tickets.some(t => t.id === this.carryingFile &&
        (t.state === 'waiting' || t.state === 'called' || t.state === 'serving'))) this.file = null;
    this.updateMoments(snap);
    this.response.advance(snap, this.elapsed);
    this.quick?.update(this.elapsed, Boolean(this.activeMomentValue));
    this.updateAssists(snap, used);
    const everyoneGone = snap.stats.arrivalsComplete && snap.stats.active === 0;
    if (this.elapsed >= this.config.durationSeconds - 1e-6 || everyoneGone) this.finish(snap);
    return snap;
  }

  /** Contact with a waiting guest starts one delivery. The walk is controlled by the scene. */
  collectFile(ticketId: string): boolean {
    if (this.phaseValue !== 'running' || this.carryingFile || this.delivered.has(ticketId)) return false;
    const guest = this.sim.getSnapshot().tickets.find(t => t.id === ticketId);
    if (!guest || guest.state !== 'waiting' || guest.location.kind !== 'queue') return false;
    this.file = openFile(guest, this.config.eventSeed ?? this.sim.scenario.seed, this.delivered.size);
    return true;
  }

  inspectSheet(ticketId: string, index: number): ReviewTap {
    if (this.phaseValue !== 'running' || !this.file || this.file.ticketId !== ticketId) return 'inactive';
    return reviewSheet(this.file, index);
  }

  deliverFile(counterId: string) {
    if (this.phaseValue !== 'running' || !this.file?.ready) return null;
    const snap = this.sim.getSnapshot();
    const guest = snap.tickets.find(t => t.id === this.carryingFile);
    const counter = snap.counters.find(c => c.id === counterId);
    if (!guest || !counter) return null;
    const personality = temperament(guest.sequence);
    if (guest.state === 'waiting') {
      if (!this.sim.routeTicket(guest.id, counterId)) return null;
      this.sim.adjustTicketPatience(guest.id, personality === 'careful' ? 20 : 12);
      if (personality === 'hurried') this.sim.boostTicketService(guest.id, 0.85);
    } else if (guest.counterId !== counterId || (guest.state !== 'called' && guest.state !== 'serving')) {
      return null;
    }
    if (personality === 'helpful') {
      for (const t of snap.tickets) {
        if (t.id !== guest.id && t.state === 'waiting') this.sim.adjustTicketPatience(t.id, 3);
      }
    }
    const seconds = this.sim.expediteCounter(counterId, 4);
    const before = this.currentStamina(counter.staffId);
    const energy = Math.min(6, this.config.staminaMax - before);
    this.stamina.set(counter.staffId, before + energy);
    this.applyPaces(snap);
    const perfect = this.file.errors === 0;
    if (perfect) this.filesPerfect++;
    this.delivered.add(guest.id);
    this.file = null;
    return { number: guest.number, seconds, energy, points: perfect ? 90 : 60, perfect };
  }

  respondQms(visitorId: string, action: QmsResponse): boolean {
    return this.phaseValue === 'running' && this.sim.respondQms(visitorId, action);
  }

  tapQuickTask(slot: number, index: number): TapResult {
    if (this.phaseValue !== 'running' || !this.quick) return 'inactive';
    const reward = this.quick.tap(slot, index);
    if (typeof reward !== 'object') return reward;
    if (reward.energy) {
      const snap = this.sim.getSnapshot();
      for (const c of snap.counters) {
        this.stamina.set(c.staffId, Math.min(this.config.staminaMax, this.currentStamina(c.staffId) + reward.energy));
      }
      // A recovery never changes the lowest energy already recorded.
      this.applyPaces(snap);
    }
    if (reward.patience) this.sim.adjustAllWaitingPatience(reward.patience);
    if (reward.kind === 'signal') {
      for (const ticket of this.sim.getSnapshot().tickets) {
        if (ticket.state === 'waiting' || ticket.state === 'checkin') this.sim.boostTicketService(ticket.id, 0.8);
      }
    }
    return reward;
  }

  private xpFor(snap: QueueSnapshot): number {
    const decisions = this.momentOutcomes.reduce((n, o) => n + (o.quality === 'best' ? 50 : o.quality === 'ok' ? 20 : 0), 0);
    return 25 * snap.qms.helped + 10 * this.filesPerfect + 20 * this.delivered.size + 25 * snap.stats.completed + 15 * (this.rotationsUsed + this.triageMatches)
      + 20 * this.assistsCompleted + decisions + 30 * (this.quick?.completed ?? 0) + 20 * (this.quick?.perfect ?? 0);
  }

  private get incidentSeed(): number {
    return this.config.incidentSeed ?? this.config.eventSeed ?? this.sim.scenario.seed;
  }

  private escalate(moment: ShiftMoment, start: number): void {
    const guest = this.sim.getSnapshot().tickets.find(t => t.id === moment.ticketId);
    if (!guest || guest.state !== 'serving' || this.elapsed >= Math.min(70, start + 8) - 1e-6) {
      this.closeIncident('Masa tamat. Staf mengaktifkan amaran keselamatan.', Math.min(70, start + 8));
      return;
    }
    this.activeMomentValue = counterIncident('fist', guest, start, this.elapsed, this.incidentSeed);
    this.sim.holdService(guest.id, Math.min(70, start + 8) + CLEAR_DESK_AFTER);
  }

  requestPrivacy(id: string): boolean {
    return this.phaseValue === 'running' && this.response.requestPrivacy(id);
  }

  private closeIncident(report: string, timeoutAt?: number): void {
    const incident = this.activeMomentValue;
    this.sim.releaseService();
    if (incident?.ticketId && incident.incident) {
      const started = timeoutAt ?? this.elapsed;
      this.response.call(incident, started, timeoutAt !== undefined);
      // Keep just this station occupied while help walks up. The other desk keeps working.
      this.sim.holdService(incident.ticketId, started + CLEAR_DESK_AFTER);
    }
    this.safetyReport = report;
    this.activeMomentValue = null;
  }

  private updateMoments(snap: QueueSnapshot): void {
    if (this.staffEventValue) return;
    const current = this.activeMomentValue;
    if (current) {
      current.remainingSeconds = current.triggerAt + current.durationSeconds - this.elapsed;
      if (current.remainingSeconds > 1e-6) return;
      if (current.incident === 'fist') {
        this.closeIncident('Masa tamat. Staf mengaktifkan amaran keselamatan.', current.triggerAt + current.durationSeconds);
      } else if (current.incident) {
        this.momentBonusScore -= 40;
        this.escalate(current, current.triggerAt + current.durationSeconds);
        if (this.activeMomentValue) return;
      } else {
        this.activeMomentValue = null;
      }
    }
    const waiting = snap.tickets
      .filter((t) => t.state === 'waiting')
      .sort((a, b) => a.patience - b.patience);
    for (const def of SHIFT_MOMENT_DEFINITIONS) {
      if (this.triggeredMoments.has(def.id)) continue;
      if (this.elapsed + 1e-6 < def.triggerAt) continue;
      const left = def.triggerAt + def.durationSeconds - this.elapsed;
      if (left <= 1e-6) {
        this.triggeredMoments.add(def.id);
        continue;
      }
      if (def.kind === 'curveball') {
        // Use the customer actually at a desk. Wait for service if both desks are between calls.
        const guest = snap.tickets.filter(t => t.state === 'serving')
          .sort((a, b) => (b.serviceEndsAt ?? 0) - (a.serviceEndsAt ?? 0))[0];
        if (snap.incident || (!guest && left > 9)) continue;
        if (guest && left > 8) {
          const seed = this.incidentSeed;
          this.triggeredMoments.add(def.id);
          this.activeMomentValue = counterIncident(seed % 2 ? 'papers' : 'threat', guest, this.elapsed, this.elapsed, seed);
          if (guest.counterId) this.response.observe(snap, guest.counterId);
          this.sim.holdService(guest.id, def.triggerAt + def.durationSeconds + CLEAR_DESK_AFTER);
          return;
        }
      }
      if (def.scope === 'target' && waiting.length === 0) continue;
      this.triggeredMoments.add(def.id);
      const target = def.scope === 'target' ? waiting[0] : undefined;
      // Vary answer positions without consuming randomness from the queue.
      const rand = mulberry32((this.config.eventSeed ?? this.sim.scenario.seed) + def.triggerAt);
      const options = def.options.map(o => ({ ...o }));
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      this.activeMomentValue = {
        id: def.id,
        kind: def.kind,
        badge: def.badge,
        title: def.title,
        emotionTag: def.emotionTag,
        prompt: target ? `[${target.number}] ${def.prompt}` : def.prompt,
        triggerAt: def.triggerAt,
        durationSeconds: def.durationSeconds,
        scope: def.scope,
        ticketId: target?.id,
        ticketNumber: target?.number,
        remainingSeconds: Math.min(def.durationSeconds, left),
        options,
      };
      break;
    }
  }

  private updateAssists(snap: QueueSnapshot, usedSeconds: number): void {
    if (this.activeAssistValue) {
      const target = snap.tickets.find((t) => t.id === this.activeAssistValue?.ticketId);
      if (!target || (target.state !== 'checkin' && target.state !== 'waiting')) {
        this.activeAssistValue = null;
        return;
      }
      this.activeAssistValue = {
        ...this.activeAssistValue,
        remainingSeconds: Math.max(0, this.activeAssistValue.remainingSeconds - usedSeconds),
      };
      if (this.activeAssistValue.remainingSeconds <= 1e-6) this.activeAssistValue = null;
      return;
    }
    if (this.activeMomentValue || this.staffEventValue) return;
    const triggerTimes = this.config.assistTriggerTimes ?? SHIFT_ASSIST_TRIGGER_TIMES;
    for (let i = 0; i < triggerTimes.length; i += 1) {
      if (this.triggeredAssistSlots.has(i)) continue;
      if (this.elapsed + 1e-6 < triggerTimes[i]) continue;
      const checkinGuest = snap.tickets.find((t) => t.state === 'checkin' && !t.walkIn);
      const restlessGuest = snap.tickets
        .filter((t) => t.state === 'waiting' && t.mood !== 'calm')
        .sort((a, b) => a.patience - b.patience)[0];
      const waitingGuest = snap.tickets
        .filter((t) => t.state === 'waiting')
        .sort((a, b) => a.patience - b.patience)[0];
      const candidate = checkinGuest ?? restlessGuest ?? waitingGuest;
      if (!candidate) continue;
      const kind = checkinGuest
        ? 'kiosk_help'
        : restlessGuest
          ? 'quick_calm'
          : 'form_check';
      const tpl = SHIFT_ASSIST_TEMPLATES[kind];
      const scoreMult = this.config.assistScoreMultiplier ?? 1;
      this.triggeredAssistSlots.add(i);
      this.activeAssistValue = {
        id: `assist_${i}_${candidate.id}`,
        kind: tpl.kind,
        ticketId: candidate.id,
        ticketNumber: candidate.number,
        label: tpl.label,
        badge: tpl.badge,
        remainingSeconds: tpl.durationSeconds,
        durationSeconds: tpl.durationSeconds,
        scoreDelta: Math.round(tpl.scoreDelta * scoreMult),
        patienceDelta: tpl.patienceDelta,
        serviceBoost: tpl.serviceBoost,
      };
      break;
    }
  }

  private moodFor(staffId: string): StaffComposureMood {
    if (this.staffEventValue?.staffId === staffId) return 'breaking';
    if (this.staffSupported.has(staffId)) return 'recovered';
    const stamina = this.currentStamina(staffId);
    const { stressed, breaking } = composureThresholds(this.config);
    const stress = this.staffStressSeconds.get(staffId) ?? 0;
    if (stamina <= breaking || stress >= 11) return 'breaking';
    if (stamina <= stressed) return 'stressed';
    if (stamina <= this.config.fatigueSoftAt) return 'tired';
    return 'ready';
  }

  private updateStaffComposure(snap: QueueSnapshot, usedSeconds: number): void {
    if (this.phaseValue !== 'running') return;
    if (this.staffEventValue) {
      const ev = this.staffEventValue;
      ev.remainingSeconds = Math.max(0, ev.remainingSeconds - usedSeconds);
      if (ev.remainingSeconds <= 1e-6) {
        const relief = STAFF_COMPOSURE_OPTIONS.find((o) => o.id === 'relief')!;
        this.applyStaffEventChoice(relief, true);
      }
      return;
    }
    const { stressed, breaking } = composureThresholds(this.config);
    const atCounter = new Map(snap.counters.map((c) => [c.staffId, c]));
    for (const s of this.allEligible()) {
      if (!atCounter.has(s.id) || this.staffSupported.has(s.id) || this.staffEventDone.has(s.id)) {
        this.staffStressSeconds.set(s.id, 0);
        continue;
      }
      const stamina = this.currentStamina(s.id);
      const prev = this.staffStressSeconds.get(s.id) ?? 0;
      this.staffStressSeconds.set(s.id, stamina <= stressed ? prev + usedSeconds : Math.max(0, prev - usedSeconds));
    }
    if (this.activeMomentValue || this.activeAssistValue || this.elapsed < 12) return;
    for (const c of snap.counters) {
      if (this.staffEventDone.has(c.staffId) || this.staffSupported.has(c.staffId)) continue;
      const stamina = this.currentStamina(c.staffId);
      const stress = this.staffStressSeconds.get(c.staffId) ?? 0;
      if (stamina <= breaking || stress >= 11) {
        this.triggerStaffEvent(c.id, c.label, c.role, c.staffId);
        break;
      }
    }
  }

  private triggerStaffEvent(counterId: string, counterLabel: string, role: CounterRole, staffId: string): void {
    const staff = this.findEligible(role, staffId);
    if (!staff) return;
    this.staffEventDone.add(staff.id);
    this.staffEventsTotal += 1;
    const copy = staffComposureEventCopy(staff.name, counterLabel);
    this.staffEventValue = {
      id: `comp_${staff.id}_${Math.round(this.elapsed * 10)}`,
      staffId: staff.id,
      staffName: staff.name,
      staffRole: staff.role,
      counterId,
      counterLabel,
      title: copy.title,
      titleEn: copy.titleEn,
      prompt: copy.prompt,
      promptEn: copy.promptEn,
      triggerAt: this.elapsed,
      durationSeconds: 10,
      remainingSeconds: 10,
      options: STAFF_COMPOSURE_OPTIONS.map((o) => ({ ...o })),
    };
  }

  /** Answer the active staff breaking-point card. Supports relief, listening, pushing on, or blaming. */
  resolveStaffEvent(optionId: string): StaffComposureResolution {
    if (this.phaseValue !== 'running' || !this.staffEventValue) return { ok: false, message: 'Tiada kejadian staf aktif.' };
    const option = this.staffEventValue.options.find((o) => o.id === optionId);
    if (!option) return { ok: false, message: 'Pilihan tidak sah.' };
    return this.applyStaffEventChoice(option, false);
  }

  private applyStaffEventChoice(option: StaffComposureOption, timedOut: boolean): StaffComposureResolution {
    const ev = this.staffEventValue;
    if (!ev) return { ok: false, message: 'Tiada kejadian staf aktif.' };
    const { breaking } = composureThresholds(this.config);
    const stamina = this.currentStamina(ev.staffId);
    let quality = option.quality;
    let scoreDelta = option.scoreDelta;
    let staminaDelta = option.staminaDelta;
    let message = option.feedback;
    if (timedOut) {
      quality = 'ok';
      scoreDelta = 0;
      staminaDelta = 8;
      message = timedOutStaffFeedback().ms;
    } else if (option.id === 'push' && stamina <= breaking + 3) {
      quality = 'poor';
      scoreDelta = -25;
      staminaDelta = 0;
      message = PUSH_POOR_FEEDBACK.ms;
    }
    const supportive = quality !== 'poor' && option.id !== 'blame';
    if (supportive) {
      this.staffSupported.add(ev.staffId);
      if (!timedOut) this.staffEventsSupported += 1;
    }
    this.staffCareScore += scoreDelta;
    if (staminaDelta) this.stamina.set(ev.staffId, clamp(stamina + staminaDelta, 0, this.config.staminaMax));
    this.staffEventValue = null;
    this.staffStressSeconds.set(ev.staffId, 0);
    this.applyPaces();
    return { ok: true, message, quality, scoreDelta, timedOut };
  }

  /** Complete the active timed Tap-to-Assist task for instant score, patience, and optional service boost. */
  resolveAssist(ticketId?: string): ShiftAssistResolution {
    if (this.phaseValue !== 'running' || !this.activeAssistValue) {
      return { ok: false, message: 'Tiada bantuan aktif.' };
    }
    const task = this.activeAssistValue;
    if (ticketId && task.ticketId !== ticketId) {
      return { ok: false, message: 'Pelanggan tidak sepadan dengan bantuan aktif.' };
    }
    this.sim.adjustTicketPatience(task.ticketId, task.patienceDelta);
    if (task.serviceBoost) this.sim.boostTicketService(task.ticketId, task.serviceBoost);
    this.assistBonusScore += task.scoreDelta;
    this.assistsCompleted += 1;
    this.activeAssistValue = null;
    return {
      ok: true,
      message: `${task.label} · ${task.ticketNumber} selesai!`,
      scoreDelta: task.scoreDelta,
      patienceDelta: task.patienceDelta,
      label: task.label,
      ticketNumber: task.ticketNumber,
    };
  }

  /** Route a waiting guest to a preferred counter; awards +40 once on specialist match. */
  routeGuest(ticketId: string, counterId: string): ShiftRouteResult {
    if (this.phaseValue !== 'running') {
      return { ok: false, matched: false, scoreDelta: 0, message: 'Syif tidak sedang berjalan.' };
    }
    const snap = this.sim.getSnapshot();
    const ticket = snap.tickets.find((t) => t.id === ticketId);
    const counter = snap.counters.find((c) => c.id === counterId);
    if (!ticket || !counter) {
      return { ok: false, matched: false, scoreDelta: 0, message: 'Pelanggan atau kaunter tidak dijumpai.' };
    }
    if (ticket.state !== 'waiting') {
      return { ok: false, matched: false, scoreDelta: 0, message: ticket.state === 'checkin' ? 'Ambil nombor QMS dahulu.' : 'Pelanggan sudah dipanggil.' };
    }
    const ok = this.sim.routeTicket(ticketId, counterId);
    if (!ok) {
      return { ok: false, matched: false, scoreDelta: 0, message: 'Gagal mengarahkan pelanggan.' };
    }
    const staff = this.findEligible(counter.role, counter.staffId);
    const matched = Boolean(staff?.expertise.includes(ticket.category));
    let scoreDelta = 0;
    if (matched && !this.triageRewardedTickets.has(ticketId)) {
      this.triageRewardedTickets.add(ticketId);
      scoreDelta = 40;
      this.triageBonusScore += scoreDelta;
      this.triageMatches += 1;
      this.sim.adjustTicketPatience(ticketId, 8);
    }
    return {
      ok: true,
      matched,
      scoreDelta,
      message: matched
        ? `Padanan pakar! ${ticket.number} → ${counter.label}${scoreDelta ? ' (+40)' : ''}`
        : `Fail ${ticket.number} dirujuk ke ${counter.label}. Giliran QMS kekal.`,
    };
  }

  /** Answer the active Hiver training moment (HEARD Hot Seat, Curveball, or Branch Point). */
  resolveMoment(optionId: string): ShiftMomentResolution {
    if (this.phaseValue !== 'running' || !this.activeMomentValue) {
      return { ok: false, message: 'Tiada kad keputusan aktif.' };
    }
    const moment = this.activeMomentValue;
    const option = moment.options.find((o) => o.id === optionId);
    if (!option) return { ok: false, message: 'Pilihan tidak sah.' };
    if (moment.scope === 'all_waiting') {
      this.sim.adjustAllWaitingPatience(option.patienceDelta);
    } else if (moment.ticketId) {
      const updated = this.sim.adjustTicketPatience(moment.ticketId, option.patienceDelta);
      if (!updated) this.sim.adjustAllWaitingPatience(Math.round(option.patienceDelta * 0.5));
    }
    this.momentBonusScore += option.scoreDelta;
    if (moment.incident && moment.incident !== 'fist' && option.quality === 'poor') {
      this.escalate(moment, this.elapsed);
      return { ok: true, quality: 'poor', scoreDelta: option.scoreDelta, message: option.feedback };
    }
    if (moment.incident) this.closeIncident(option.feedback);
    if (moment.kind === 'heard' && optionId !== 'heard_ok') this.response.call(moment, this.elapsed);
    this.momentOutcomes.push({
      momentId: moment.id,
      title: moment.title,
      technique: option.toneTag,
      quality: option.quality,
      scoreDelta: option.scoreDelta,
      patienceDelta: option.patienceDelta,
      coachTip: option.coachTip,
    });
    this.activeMomentValue = null;
    return {
      ok: true,
      message: option.feedback,
      quality: option.quality,
      scoreDelta: option.scoreDelta,
      patienceDelta: option.patienceDelta,
      technique: option.toneTag,
    };
  }

  /** Projected score for any snapshot; the same formula is used live and at the end of the shift. */
  private scoreFor(snap: QueueSnapshot): ShiftScoreBreakdown {
    const servePoints = snap.stats.completed * this.config.serveScore;
    const moodBonus = Math.round(snap.stats.patienceAtCallTotal);
    const walkoutPenalty = -snap.stats.walkouts * this.config.walkoutPenalty;
    const priorityNeedAdjustment =
      snap.stats.priorityNeedServedWell * this.config.priorityNeedBonus -
      snap.stats.priorityNeedWalkouts * this.config.priorityNeedWalkoutPenalty;
    const qmsBonus = 80 * snap.qms.helped - 40 * snap.qms.mistakes - 50 * snap.qms.missed;
    const serviceSkillBonus = this.response.privacyBonus + qmsBonus + this.momentBonusScore + this.triageBonusScore + this.assistBonusScore + this.traitServeBonus + this.staffCareScore + 30 * this.filesPerfect + 60 * this.delivered.size + (this.quick?.points ?? 0);
    return {
      servePoints,
      moodBonus,
      walkoutPenalty,
      priorityNeedAdjustment,
      serviceSkillBonus,
      total: servePoints + moodBonus + walkoutPenalty + priorityNeedAdjustment + serviceSkillBonus,
    };
  }

  private medalsFor(passed: boolean, walkouts: number, avgWait: number | null, counterEnergy: number): ShiftMedal[] {
    const mesra = walkouts === 0;
    const pantas = avgWait !== null && avgWait <= this.config.calmWaitTarget;
    const tenaga = counterEnergy >= this.config.calmEnergyTarget;
    return [
      { id: 'mesra', label: 'Mesra Pelanggan', description: 'Tiada pelanggan beredar marah sepanjang syif', earned: mesra },
      { id: 'kpis', label: 'KPI Pantas', description: `Purata menunggu tidak melebihi ${this.config.calmWaitTarget} saat`, earned: pantas },
      { id: 'tenaga', label: 'Tenaga Terjaga', description: `Tenaga terendah sekurang-kurangnya ${this.config.calmEnergyTarget}%`, earned: tenaga },
      { id: 'sempurna', label: 'Syif Sempurna', description: 'Lulus dengan ketiga-tiga kecemerlangan di atas', earned: passed && mesra && pantas && tenaga },
    ];
  }

  private finish(snap: QueueSnapshot): void {
    this.phaseValue = 'ended';
    this.sim.releaseService();
    this.file = null;
    this.activeMomentValue = null;
    this.activeAssistValue = null;
    this.staffEventValue = null;
    this.observeCounterEnergy(snap);
    const counterEnergy = this.minCounterEnergy;
    const avgWait = snap.stats.avgWaitSeconds;
    const servedEnough = snap.stats.completed >= this.config.targetServed;
    const energyEnough = counterEnergy >= this.config.minEnergyToPass;
    const walkoutsOk = snap.stats.walkouts <= this.config.maxWalkouts;
    const passed = servedEnough && energyEnough && walkoutsOk;
    let stars = 0;
    if (passed) {
      stars = 1;
      if (avgWait !== null && avgWait <= this.config.calmWaitTarget) stars += 1;
      if (counterEnergy >= this.config.calmEnergyTarget) stars += 1;
    }
    const momentsAnswered = this.momentOutcomes.length;
    const momentsBest = this.momentOutcomes.filter((o) => o.quality === 'best').length;
    const debrief = buildShiftDebrief({
      passed,
      served: snap.stats.completed,
      targetServed: this.config.targetServed,
      minCounterEnergy: counterEnergy,
      energyRequired: this.config.minEnergyToPass,
      walkouts: snap.stats.walkouts,
      walkoutsAllowed: this.config.maxWalkouts,
      avgWaitSeconds: avgWait,
      calmWaitTarget: this.config.calmWaitTarget,
      outcomes: this.momentOutcomes,
    });
    this.resultValue = {
      filesDelivered: this.delivered.size,
      filesPerfect: this.filesPerfect,
      qms: snap.qms,
      safetyReport: this.safetyReport,
      privacyBonus: this.response.privacyBonus,
      xp: this.xpFor(snap),
      quickCompleted: this.quick?.completed ?? 0,
      quickPerfect: this.quick?.perfect ?? 0,
      served: snap.stats.completed,
      targetServed: this.config.targetServed,
      passed,
      stars,
      rotationsUsed: this.rotationsUsed,
      avgWaitSeconds: avgWait,
      maxWaitSeconds: snap.stats.maxWaitSeconds,
      minCounterEnergy: Math.round(counterEnergy * 10) / 10,
      energyRequired: this.config.minEnergyToPass,
      elapsedSeconds: Math.round(this.elapsed * 10) / 10,
      activeRemaining: snap.stats.active,
      walkouts: snap.stats.walkouts,
      walkoutsAllowed: this.config.maxWalkouts,
      score: this.scoreFor(snap),
      medals: this.medalsFor(passed, snap.stats.walkouts, avgWait, counterEnergy),
      momentsAnswered,
      momentsBest,
      debrief,
    };
  }

  canRotate(counterId: string, staffId: string): ShiftRotationResult {
    if (this.phaseValue !== 'running') return { ok: false, message: 'Syif tidak sedang berjalan.' };
    if (this.rotationsLeft <= 0) return { ok: false, message: 'Had pertukaran untuk syif ini sudah habis.' };
    const snap = this.sim.getSnapshot();
    const counter = snap.counters.find((c) => c.id === counterId);
    if (!counter) return { ok: false, message: 'Kaunter tidak dijumpai.' };
    const candidate = this.findEligible(counter.role, staffId);
    if (!candidate) return { ok: false, message: 'Staf ini tidak layak untuk peranan kaunter tersebut.' };
    if (counter.staffId === staffId) return { ok: false, message: 'Staf ini sudah berada di kaunter tersebut.' };
    if (snap.counters.some((c) => c.id !== counterId && c.staffId === staffId)) {
      return { ok: false, message: 'Staf ini sedang bertugas di kaunter lain.' };
    }
    return { ok: true, message: 'Pertukaran tersedia.' };
  }

  /** Swap the person on a counter, consuming one rotation. Keeps the 1-officer + 1-clerk invariant. */
  rotate(counterId: string, staffId: string): ShiftRotationResult {
    const check = this.canRotate(counterId, staffId);
    if (!check.ok) return check;
    const counter = this.sim.getSnapshot().counters.find((c) => c.id === counterId)!;
    const candidate = this.findEligible(counter.role, staffId)!;
    if (this.staffEventValue?.counterId === counterId) {
      this.staffSupported.add(this.staffEventValue.staffId);
      this.staffEventsSupported += 1;
      this.staffEventValue = null;
    }
    this.sim.setCounterStaff(counterId, staffId);
    this.rotationsUsed += 1;
    this.applyPaces();
    this.sim.setCounterExpertise(counterId, candidate.expertise);
    return { ok: true, message: `${candidate.name} mengambil alih ${counter.label}.` };
  }

  /** Legacy action name retained for the console API. Reassurance never changes QMS order. */
  prioritize(ticketId: string): ShiftRotationResult {
    if (this.phaseValue !== 'running') return { ok: false, message: 'Syif tidak sedang berjalan.' };
    if (this.priorityLeft <= 0) return { ok: false, message: 'Bantuan menenangkan untuk syif ini sudah habis.' };
    const snap = this.sim.getSnapshot();
    const ticket = snap.tickets.find((t) => t.id === ticketId);
    if (!ticket) return { ok: false, message: 'Pelanggan tidak dijumpai.' };
    if (ticket.state !== 'waiting') return { ok: false, message: 'Pelanggan ini tidak sedang menunggu.' };
    if (ticket.priorityRank > 0) return { ok: false, message: 'Pelanggan ini sudah ditenangkan.' };
    this.sim.prioritizeTicket(ticketId);
    this.priorityUsed += 1;
    return { ok: true, message: `${ticket.number} lebih tenang. Giliran QMS kekal.` };
  }

  getState(): ShiftState {
    const snap = this.sim.getSnapshot();
    const counters: ShiftCounterView[] = snap.counters.map((c) => {
      const stamina = this.currentStamina(c.staffId);
      const current = this.findEligible(c.role, c.staffId);
      const options = this.eligible[c.role].filter((s) => s.id !== c.staffId);
      return {
        id: c.id,
        label: c.label,
        role: c.role,
        staffId: c.staffId,
        staffName: current?.name ?? c.staffId,
        stamina: Math.round(stamina * 10) / 10,
        pace: this.paceFor(stamina),
        fatigue: this.fatigueFor(stamina),
        phase: c.phase,
        ticketNumber: c.ticketNumber,
        served: c.served,
        expertise: current?.expertise ?? [],
        trait: current?.trait,
        consultKind: c.ticketId ? (snap.tickets.find((t) => t.id === c.ticketId)?.consultKind ?? 'none') : 'none',
        mood: this.moodFor(c.staffId),
        options,
      };
    });
    const atCounter = new Map(snap.counters.map((c) => [c.staffId, c.id]));
    const waitingGuests: ShiftWaitingView[] = snap.tickets
      .filter((t) => t.state === 'waiting')
      .sort(qmsOrder)
      .slice(0, 10)
      .map((t) => ({
        ticketId: t.id,
        number: t.number,
        category: t.category,
        categoryLabel: t.categoryLabel,
        patience: t.patience,
        mood: t.mood,
        prioritized: t.priorityRank > 0,
        priorityNeed: t.priorityNeed,
        preferredCounterId: t.preferredCounterId,
        needsAssist: this.activeAssistValue?.ticketId === t.id,
      }));
    return {
      phase: this.phaseValue,
      elapsedSeconds: Math.round(this.elapsed * 10) / 10,
      remainingSeconds: Math.max(0, Math.round((this.config.durationSeconds - this.elapsed) * 10) / 10),
      durationSeconds: this.config.durationSeconds,
      rotationsLeft: this.rotationsLeft,
      rotationsUsed: this.rotationsUsed,
      targetServed: this.config.targetServed,
      served: snap.stats.completed,
      waiting: snap.stats.waiting,
      avgWaitSeconds: snap.stats.avgWaitSeconds,
      minCounterEnergy: Math.round(this.minCounterEnergy * 10) / 10,
      walkouts: snap.stats.walkouts,
      walkoutsAllowed: this.config.maxWalkouts,
      angryWaiting: snap.stats.angryWaiting,
      priorityLeft: this.priorityLeft,
      liveScore: this.scoreFor(snap).total,
      waitingGuests,
      counters,
      staff: this.allEligible().map((s) => ({
        id: s.id,
        stamina: Math.round(this.currentStamina(s.id) * 10) / 10,
        atCounter: atCounter.has(s.id),
        counterId: atCounter.get(s.id) ?? null,
      })),
      xp: this.xpFor(snap),
      quickTask: this.phaseValue === 'running' ? this.quick?.snapshot() ?? null : null,
      quickCompleted: this.quick?.completed ?? 0,
      quickPerfect: this.quick?.perfect ?? 0,
      safetyReport: this.safetyReport,
      activeMoment: this.activeMomentValue ? { ...this.activeMomentValue, options: this.activeMomentValue.options.map((o) => ({ ...o })) } : null,
      staffEvent: this.staffEventValue ? { ...this.staffEventValue, options: this.staffEventValue.options.map((o) => ({ ...o })) } : null,
      staffEventsTotal: this.staffEventsTotal,
      staffEventsSupported: this.staffEventsSupported,
      activeAssist: this.activeAssistValue ? { ...this.activeAssistValue } : null,
      triageMatches: this.triageMatches,
      assistsCompleted: this.assistsCompleted,
      momentsAnswered: this.momentOutcomes.length,
      momentsBest: this.momentOutcomes.filter((o) => o.quality === 'best').length,
      result: this.resultValue,
    };
  }
}
