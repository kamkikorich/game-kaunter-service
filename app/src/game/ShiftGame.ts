/**
 * ShiftGame — the small, synthetic gameplay layer over the isolated queue simulation.
 *
 * A two-minute shift: keep both counters staffed (one officer + one clerk), serve the target number
 * of guests, and rotate tired counter staff before fatigue slows service. All rules, names and
 * numbers are invented for the fictional training prototype and must not be read as PERKESO policy.
 */
import type { CounterRole, CounterSnapshot, QueueSimulation, QueueSnapshot } from '../sim/queue';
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
import type { StaffTraitDef } from './staffTraits';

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
  /** Number of "keutamaan mesra" queue-pulls the player may use in one shift. */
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
  /** Waiting guests in call order (prioritised first), capped for display. */
  waitingGuests: ShiftWaitingView[];
  counters: ShiftCounterView[];
  staff: ShiftStaffStatus[];
  activeMoment: ShiftMoment | null;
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
  private rotationsUsed = 0;
  private priorityUsed = 0;
  private minCounterEnergy = 0;
  private triggeredMoments = new Set<string>();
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

  private applyPaces(): void {
    const snap = this.sim.getSnapshot();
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
    this.rotationsUsed = 0;
    this.priorityUsed = 0;
    this.minCounterEnergy = this.config.staminaMax;
    this.triggeredMoments.clear();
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
  tick(deltaSeconds: number): void {
    if (this.phaseValue !== 'running' || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;
    // Apply current fatigue to tickets called during this interval.
    this.applyPaces();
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
    this.applyPaces();
    this.updateMoments(snap, used);
    this.updateAssists(snap, used);
    const everyoneGone = snap.stats.arrivalsComplete && snap.stats.active === 0;
    if (this.elapsed >= this.config.durationSeconds - 1e-6 || everyoneGone) this.finish(snap);
  }

  private updateMoments(snap: QueueSnapshot, usedSeconds: number): void {
    if (this.activeMomentValue) {
      this.activeMomentValue = {
        ...this.activeMomentValue,
        remainingSeconds: Math.max(0, Math.round((this.activeMomentValue.remainingSeconds - usedSeconds) * 10) / 10),
      };
      // Expired unanswered moments close neutrally (no penalty) so passive balance stays intact.
      if (this.activeMomentValue.remainingSeconds <= 0) this.activeMomentValue = null;
      return;
    }
    const waiting = snap.tickets
      .filter((t) => t.state === 'waiting')
      .sort((a, b) => a.patience - b.patience);
    for (const def of SHIFT_MOMENT_DEFINITIONS) {
      if (this.triggeredMoments.has(def.id)) continue;
      if (this.elapsed + 1e-6 < def.triggerAt) continue;
      if (def.scope === 'target' && waiting.length === 0) continue;
      this.triggeredMoments.add(def.id);
      const target = def.scope === 'target' ? waiting[0] : undefined;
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
        remainingSeconds: def.durationSeconds,
        options: def.options.map((o) => ({ ...o })),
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
        remainingSeconds: Math.max(0, Math.round((this.activeAssistValue.remainingSeconds - usedSeconds) * 10) / 10),
      };
      if (this.activeAssistValue.remainingSeconds <= 0) this.activeAssistValue = null;
      return;
    }
    if (this.activeMomentValue) return;
    const triggerTimes = this.config.assistTriggerTimes ?? SHIFT_ASSIST_TRIGGER_TIMES;
    for (let i = 0; i < triggerTimes.length; i += 1) {
      if (this.triggeredAssistSlots.has(i)) continue;
      if (this.elapsed + 1e-6 < triggerTimes[i]) continue;
      const checkinGuest = snap.tickets.find((t) => t.state === 'checkin');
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

  /** Route a checkin/waiting guest to a preferred counter; awards +40 once on specialist match. */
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
    if (ticket.state !== 'checkin' && ticket.state !== 'waiting') {
      return { ok: false, matched: false, scoreDelta: 0, message: 'Pelanggan sudah dipanggil.' };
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
        : `${ticket.number} diarahkan ke ${counter.label}.`,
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
    const serviceSkillBonus = this.momentBonusScore + this.triageBonusScore + this.assistBonusScore + this.traitServeBonus;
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
    this.activeMomentValue = null;
    this.activeAssistValue = null;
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
    this.sim.setCounterStaff(counterId, staffId);
    this.rotationsUsed += 1;
    this.applyPaces();
    this.sim.setCounterExpertise(counterId, candidate.expertise);
    return { ok: true, message: `${candidate.name} mengambil alih ${counter.label}.` };
  }

  /**
   * Synthetic "keutamaan mesra": move a waiting guest to the front of the queue.
   * Each pull consumes one of the shift's limited priority budget.
   */
  prioritize(ticketId: string): ShiftRotationResult {
    if (this.phaseValue !== 'running') return { ok: false, message: 'Syif tidak sedang berjalan.' };
    if (this.priorityLeft <= 0) return { ok: false, message: 'Keutamaan mesra untuk syif ini sudah habis.' };
    const snap = this.sim.getSnapshot();
    const ticket = snap.tickets.find((t) => t.id === ticketId);
    if (!ticket) return { ok: false, message: 'Pelanggan tidak dijumpai.' };
    if (ticket.state !== 'waiting') return { ok: false, message: 'Pelanggan ini tidak sedang menunggu.' };
    if (ticket.priorityRank > 0) return { ok: false, message: 'Pelanggan ini sudah diberi keutamaan.' };
    this.sim.prioritizeTicket(ticketId);
    this.priorityUsed += 1;
    return { ok: true, message: `${ticket.number} diutamakan — dipanggil dahulu.` };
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
        options,
      };
    });
    const atCounter = new Map(snap.counters.map((c) => [c.staffId, c.id]));
    const waitingGuests: ShiftWaitingView[] = snap.tickets
      .filter((t) => t.state === 'waiting')
      .sort((a, b) =>
        b.priorityRank - a.priorityRank ||
        (a.waitingSince ?? Infinity) - (b.waitingSince ?? Infinity) ||
        a.sequence - b.sequence,
      )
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
      activeMoment: this.activeMomentValue ? { ...this.activeMomentValue, options: this.activeMomentValue.options.map((o) => ({ ...o })) } : null,
      activeAssist: this.activeAssistValue ? { ...this.activeAssistValue } : null,
      triageMatches: this.triageMatches,
      assistsCompleted: this.assistsCompleted,
      momentsAnswered: this.momentOutcomes.length,
      momentsBest: this.momentOutcomes.filter((o) => o.quality === 'best').length,
      result: this.resultValue,
    };
  }
}
