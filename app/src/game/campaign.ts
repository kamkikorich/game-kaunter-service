/**
 * Campaign & Office Upgrades — pure progression layer for the Shift Challenge.
 * All days, names, coin rewards, and upgrades are synthetic gameplay tuning only.
 */
import type { ScenarioDefinition, TicketCategory } from '../sim/queue/types';
import type { ShiftDifficultyId, ShiftGameConfig, ShiftResult } from './ShiftGame';
import type { StorageLike } from './shiftRecords';

export const CAMPAIGN_STORAGE_KEY = 'perkeso-keningau.campaign.v1';

export type CampaignDayId = 'day_1' | 'day_2' | 'day_3' | 'day_4' | 'day_5';
export type UpgradeId = 'coffee_bar' | 'comfy_seats' | 'fast_kiosk' | 'priority_pro';

export interface CampaignDayDef {
  id: CampaignDayId;
  index: number; // 1..5
  short: string; // H1..H5
  title: string;
  tagline: string;
  seed: number;
  categoryWeights?: Record<TicketCategory, number>;
  arrivalInterval?: { min: number; max: number };
  checkinSeconds?: number;
  patienceDrainScale?: number;
  priorityNeedChance?: number;
  assistedChance?: number;
  burst?: { afterSeconds: number; count: number; intervalMin: number; intervalMax: number };
  targetDelta?: number;
  priorityBudgetDelta?: number;
  assistTriggerTimes?: readonly number[];
}

export const CAMPAIGN_DAYS: readonly CampaignDayDef[] = [
  {
    id: 'day_1',
    index: 1,
    short: 'H1',
    title: 'Pagi Pembukaan',
    tagline: 'Hari biasa · panaskan badan',
    seed: 20260521,
  },
  {
    id: 'day_2',
    index: 2,
    short: 'H2',
    title: 'Hari Gaji Majikan',
    tagline: 'Ramai urusan Majikan (M)',
    seed: 20260522,
    categoryWeights: { faedah: 0.3, majikan: 0.55, penguatkuasaan: 0.15 },
    arrivalInterval: { min: 6.2, max: 8.8 },
  },
  {
    id: 'day_3',
    index: 3,
    short: 'H3',
    title: 'Kiosk Sibuk',
    tagline: 'Bantu kiosk & borang kerap',
    seed: 20260523,
    checkinSeconds: 7.2,
    patienceDrainScale: 1.12,
    assistTriggerTimes: [8, 22, 36, 52, 68, 84, 98],
  },
  {
    id: 'day_4',
    index: 4,
    short: 'H4',
    title: 'Hari Mesra ♥',
    tagline: 'Ramai warga emas & tetamu khas',
    seed: 20260524,
    priorityNeedChance: 0.55,
    assistedChance: 0.35,
    priorityBudgetDelta: 1,
  },
  {
    id: 'day_5',
    index: 5,
    short: 'H5',
    title: 'Puncak Jumaat',
    tagline: 'Gelombang puncak · cabaran penuh!',
    seed: 20260525,
    categoryWeights: { faedah: 0.35, majikan: 0.35, penguatkuasaan: 0.3 },
    burst: { afterSeconds: 35, count: 4, intervalMin: 2.8, intervalMax: 4.0 },
    targetDelta: 1,
  },
];

export interface OfficeUpgradeDef {
  id: UpgradeId;
  icon: string;
  title: string;
  effectLabel: string;
  maxLevel: number;
  costs: readonly number[];
  /** Human-readable stat per level (index = level 0..maxLevel). */
  valuesLabel: readonly string[];
}

export const OFFICE_UPGRADES: readonly OfficeUpgradeDef[] = [
  {
    id: 'coffee_bar',
    icon: '☕',
    title: 'Mesin Kopi Pantri',
    effectLabel: 'Pulih tenaga staf lebih laju',
    maxLevel: 3,
    costs: [120, 260, 460],
    valuesLabel: ['1.0×', '1.25×', '1.5×', '1.8×'],
  },
  {
    id: 'comfy_seats',
    icon: '💺',
    title: 'Kerusi Selesa',
    effectLabel: 'Kesabaran pelanggan tahan lama',
    maxLevel: 3,
    costs: [120, 260, 460],
    valuesLabel: ['100%', '−10%', '−20%', '−30%'],
  },
  {
    id: 'fast_kiosk',
    icon: '⚡',
    title: 'Kiosk Ekspres',
    effectLabel: 'Check-in laju & bonus Bantu',
    maxLevel: 3,
    costs: [150, 300, 520],
    valuesLabel: ['1.0×', '1.15×', '1.3×', '1.5×'],
  },
  {
    id: 'priority_pro',
    icon: '🌟',
    title: 'Penenang Pro',
    effectLabel: 'Tambah had Tenangkan syif',
    maxLevel: 2,
    costs: [220, 450],
    valuesLabel: ['+0', '+1', '+2'],
  },
];

const COFFEE_RECOVERY_MULT = [1, 1.25, 1.5, 1.8];
const SEATS_DRAIN_MULT = [1, 0.9, 0.8, 0.7];
const KIOSK_CHECKIN_MULT = [1, 0.85, 0.72, 0.6];
const KIOSK_ASSIST_MULT = [1, 1.15, 1.3, 1.5];
const PRIORITY_BONUS_COUNT = [0, 1, 2];

export interface DailyBestRecord {
  dateKey: string;
  score: number;
  stars: number;
}

export interface PersonalScore {
  day: CampaignDayId;
  difficulty: ShiftDifficultyId;
  points: number;
  stars: number;
}

function topFive(entries: PersonalScore[]): PersonalScore[] {
  return entries.sort((a, b) => b.points - a.points || b.stars - a.stars).slice(0, 5);
}

export interface CampaignProgress {
  xp: number;
  perfectEvents: number;
  scores: PersonalScore[];
  coins: number;
  unlockedDay: number; // 1..5
  dayStars: Partial<Record<CampaignDayId, number>>;
  upgrades: Record<UpgradeId, number>;
  totalShiftsPlayed: number;
  totalGuestsServed: number;
  bestScore: number;
  dailyBest: DailyBestRecord | null;
}

export function defaultCampaignProgress(): CampaignProgress {
  return {
    xp: 0,
    perfectEvents: 0,
    scores: [],
    coins: 0,
    unlockedDay: 1,
    dayStars: {},
    upgrades: {
      coffee_bar: 0,
      comfy_seats: 0,
      fast_kiosk: 0,
      priority_pro: 0,
    },
    totalShiftsPlayed: 0,
    totalGuestsServed: 0,
    bestScore: 0,
    dailyBest: null,
  };
}

/** Local YYYY-MM-DD key used to seed the worldwide Daily Challenge consistently per day. */
export function dailyDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Deterministic 32-bit FNV-1a seed so every player worldwide gets the identical Daily Challenge. */
export function dailyChallengeSeed(dateKey: string): number {
  const input = `perkeso-daily:${dateKey}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function campaignDayById(id: string | null | undefined): CampaignDayDef {
  return CAMPAIGN_DAYS.find((d) => d.id === id) ?? CAMPAIGN_DAYS[0];
}

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export function parseCampaignProgress(raw: string | null): CampaignProgress {
  const base = defaultCampaignProgress();
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<CampaignProgress> | null;
    if (!parsed || typeof parsed !== 'object') return base;
    base.coins = clampInt(parsed.coins, 0, 9_999_999);
    base.unlockedDay = clampInt(parsed.unlockedDay, 1, CAMPAIGN_DAYS.length);
    if (parsed.dayStars && typeof parsed.dayStars === 'object') {
      for (const day of CAMPAIGN_DAYS) {
        const st = (parsed.dayStars as Record<string, unknown>)[day.id];
        if (typeof st === 'number' && st >= 1 && st <= 3) base.dayStars[day.id] = Math.floor(st);
      }
    }
    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const up of OFFICE_UPGRADES) {
        const lvl = (parsed.upgrades as Record<string, unknown>)[up.id];
        base.upgrades[up.id] = clampInt(lvl, 0, up.maxLevel);
      }
    }
    base.totalShiftsPlayed = clampInt(parsed.totalShiftsPlayed, 0, 9_999_999);
    base.totalGuestsServed = clampInt(parsed.totalGuestsServed, 0, 99_999_999);
    // Credit pre-career saves for the guests they already served.
    base.xp = clampInt(parsed.xp ?? base.totalGuestsServed * 25, 0, 99_999_999);
    base.perfectEvents = clampInt(parsed.perfectEvents, 0, 9_999_999);
    if (Array.isArray(parsed.scores)) {
      base.scores = topFive(parsed.scores.slice(0, 5).flatMap(row => {
        if (!row || !CAMPAIGN_DAYS.some(day => day.id === row.day)
          || !['practice', 'standard', 'peak'].includes(row.difficulty)
          || !Number.isInteger(row.stars) || row.stars < 1 || row.stars > 3
          || !Number.isInteger(row.points) || row.points < 0 || row.points > 9_999_999) return [];
        return [{ day: row.day, difficulty: row.difficulty, points: row.points, stars: row.stars }];
      }));
    }
    base.bestScore = clampInt(parsed.bestScore, 0, 9_999_999);
    if (
      parsed.dailyBest &&
      typeof parsed.dailyBest === 'object' &&
      typeof parsed.dailyBest.dateKey === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.dailyBest.dateKey)
    ) {
      base.dailyBest = {
        dateKey: parsed.dailyBest.dateKey,
        score: clampInt(parsed.dailyBest.score, 0, 9_999_999),
        stars: clampInt(parsed.dailyBest.stars, 0, 3),
      };
    }
  } catch {
    return defaultCampaignProgress();
  }
  return base;
}

export function readCampaignProgress(storage: StorageLike | null | undefined): CampaignProgress {
  if (!storage) return defaultCampaignProgress();
  try {
    return parseCampaignProgress(storage.getItem(CAMPAIGN_STORAGE_KEY));
  } catch {
    return defaultCampaignProgress();
  }
}

export function saveCampaignProgress(progress: CampaignProgress, storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    storage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

/** Pure builder: returns a new ScenarioDefinition reflecting day rules + office upgrades. */
export function buildCampaignScenario(
  baseScenario: ScenarioDefinition,
  dayId: CampaignDayId,
  upgrades: Record<UpgradeId, number>,
): ScenarioDefinition {
  const day = campaignDayById(dayId);
  const seatsLvl = clampInt(upgrades.comfy_seats, 0, 3);
  const kioskLvl = clampInt(upgrades.fast_kiosk, 0, 3);
  const drainMult = SEATS_DRAIN_MULT[seatsLvl] * (day.patienceDrainScale ?? 1);
  const checkinBase = day.checkinSeconds ?? baseScenario.checkinSeconds;
  const checkinSeconds = Math.round(checkinBase * KIOSK_CHECKIN_MULT[kioskLvl] * 10) / 10;

  return {
    ...baseScenario,
    seed: day.seed,
    categoryWeights: day.categoryWeights ? { ...day.categoryWeights } : { ...baseScenario.categoryWeights },
    serviceRanges: {
      faedah: { ...baseScenario.serviceRanges.faedah },
      majikan: { ...baseScenario.serviceRanges.majikan },
      penguatkuasaan: { ...baseScenario.serviceRanges.penguatkuasaan },
    },
    arrivalInterval: day.arrivalInterval ? { ...day.arrivalInterval } : { ...baseScenario.arrivalInterval },
    checkinSeconds,
    priorityNeedChance: day.priorityNeedChance ?? baseScenario.priorityNeedChance,
    assistedChance: day.assistedChance ?? baseScenario.assistedChance,
    burst: day.burst ? { ...day.burst } : baseScenario.burst ? { ...baseScenario.burst } : undefined,
    patience: baseScenario.patience
      ? {
          ...baseScenario.patience,
          drainMin: Math.round(baseScenario.patience.drainMin * drainMult * 100) / 100,
          drainMax: Math.round(baseScenario.patience.drainMax * drainMult * 100) / 100,
        }
      : undefined,
  };
}

/** Pure builder: returns a new ShiftGameConfig reflecting day rules + office upgrades. */
export function applyCampaignToShiftConfig(
  baseConfig: ShiftGameConfig,
  dayId: CampaignDayId,
  upgrades: Record<UpgradeId, number>,
): ShiftGameConfig {
  const day = campaignDayById(dayId);
  const coffeeLvl = clampInt(upgrades.coffee_bar, 0, 3);
  const kioskLvl = clampInt(upgrades.fast_kiosk, 0, 3);
  const prioLvl = clampInt(upgrades.priority_pro, 0, 2);

  return {
    ...baseConfig,
    targetServed: Math.max(1, baseConfig.targetServed + (day.targetDelta ?? 0)),
    priorityBudget: Math.max(1, baseConfig.priorityBudget + (day.priorityBudgetDelta ?? 0) + PRIORITY_BONUS_COUNT[prioLvl]),
    offCounterRecoveryPerSecond: Math.round(baseConfig.offCounterRecoveryPerSecond * COFFEE_RECOVERY_MULT[coffeeLvl] * 100) / 100,
    assistScoreMultiplier: KIOSK_ASSIST_MULT[kioskLvl],
    assistTriggerTimes: day.assistTriggerTimes ? [...day.assistTriggerTimes] : undefined,
  };
}

/** Pure builder: deterministic worldwide Daily Challenge scenario reflecting office upgrades. */
export function buildDailyScenario(
  baseScenario: ScenarioDefinition,
  dateKey: string,
  upgrades: Record<UpgradeId, number>,
): ScenarioDefinition {
  const seed = dailyChallengeSeed(dateKey);
  const focus = seed % 3;
  const weights: Record<TicketCategory, number> =
    focus === 0
      ? { faedah: 0.5, majikan: 0.3, penguatkuasaan: 0.2 }
      : focus === 1
        ? { faedah: 0.28, majikan: 0.5, penguatkuasaan: 0.22 }
        : { faedah: 0.3, majikan: 0.3, penguatkuasaan: 0.4 };
  const seatsLvl = clampInt(upgrades.comfy_seats, 0, 3);
  const kioskLvl = clampInt(upgrades.fast_kiosk, 0, 3);
  const drainMult = SEATS_DRAIN_MULT[seatsLvl] * (focus === 2 ? 1.06 : 1);
  const checkinSeconds = Math.round(baseScenario.checkinSeconds * KIOSK_CHECKIN_MULT[kioskLvl] * 10) / 10;

  return {
    ...baseScenario,
    seed,
    categoryWeights: weights,
    serviceRanges: {
      faedah: { ...baseScenario.serviceRanges.faedah },
      majikan: { ...baseScenario.serviceRanges.majikan },
      penguatkuasaan: { ...baseScenario.serviceRanges.penguatkuasaan },
    },
    arrivalInterval: { min: 6.4, max: 9.0 },
    checkinSeconds,
    priorityNeedChance: focus === 0 ? 0.45 : baseScenario.priorityNeedChance,
    burst: { afterSeconds: 40, count: 3, intervalMin: 3.0, intervalMax: 4.2 },
    patience: baseScenario.patience
      ? {
          ...baseScenario.patience,
          drainMin: Math.round(baseScenario.patience.drainMin * drainMult * 100) / 100,
          drainMax: Math.round(baseScenario.patience.drainMax * drainMult * 100) / 100,
        }
      : undefined,
  };
}

/** Pure builder: returns ShiftGameConfig for today's Daily Challenge with player upgrades. */
export function applyDailyToShiftConfig(
  baseConfig: ShiftGameConfig,
  dateKey: string,
  upgrades: Record<UpgradeId, number>,
): ShiftGameConfig {
  const seed = dailyChallengeSeed(dateKey);
  const coffeeLvl = clampInt(upgrades.coffee_bar, 0, 3);
  const kioskLvl = clampInt(upgrades.fast_kiosk, 0, 3);
  const prioLvl = clampInt(upgrades.priority_pro, 0, 2);

  return {
    ...baseConfig,
    targetServed: Math.max(1, baseConfig.targetServed + (seed % 5 === 0 ? 1 : 0)),
    priorityBudget: Math.max(1, baseConfig.priorityBudget + PRIORITY_BONUS_COUNT[prioLvl]),
    offCounterRecoveryPerSecond: Math.round(baseConfig.offCounterRecoveryPerSecond * COFFEE_RECOVERY_MULT[coffeeLvl] * 100) / 100,
    assistScoreMultiplier: KIOSK_ASSIST_MULT[kioskLvl],
    assistTriggerTimes: [10, 24, 42, 60, 78, 96],
  };
}

export function buyUpgrade(
  progress: CampaignProgress,
  upgradeId: UpgradeId,
): { ok: boolean; progress: CampaignProgress; message: string } {
  const def = OFFICE_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, progress, message: 'Naik taraf tidak sah.' };
  const currentLvl = clampInt(progress.upgrades[upgradeId], 0, def.maxLevel);
  if (currentLvl >= def.maxLevel) {
    return { ok: false, progress, message: `${def.title} sudah tahap maksimum.` };
  }
  const cost = def.costs[currentLvl];
  if (progress.coins < cost) {
    return { ok: false, progress, message: `Syiling tidak cukup (perlu ${cost}).` };
  }
  const next: CampaignProgress = {
    ...progress,
    coins: progress.coins - cost,
    dayStars: { ...progress.dayStars },
    upgrades: { ...progress.upgrades, [upgradeId]: currentLvl + 1 },
    dailyBest: progress.dailyBest ? { ...progress.dailyBest } : null,
  };
  return { ok: true, progress: next, message: `${def.title} naik ke Tahap ${currentLvl + 1}!` };
}

export function recordCampaignShift(
  progress: CampaignProgress,
  dayId: CampaignDayId,
  result: ShiftResult,
  dailyKey?: string | null,
  difficulty: ShiftDifficultyId = 'standard',
): { progress: CampaignProgress; coinsEarned: number; unlockedNewDay: CampaignDayId | null; dailyBonus: number } {
  const day = campaignDayById(dayId);
  const clampedScore = Math.max(0, Math.round(result.score.total));
  let coinsEarned = Math.max(25, Math.round(clampedScore / 10) + result.stars * 40);
  const nextStars = { ...progress.dayStars };
  let unlockedDay = progress.unlockedDay;
  let unlockedNewDay: CampaignDayId | null = null;
  let dailyBest = progress.dailyBest ? { ...progress.dailyBest } : null;
  let dailyBonus = 0;

  if (dailyKey) {
    if (result.passed) {
      const sameDay = dailyBest && dailyBest.dateKey === dailyKey;
      if (!sameDay) {
        dailyBonus = 50;
        coinsEarned += dailyBonus;
        dailyBest = { dateKey: dailyKey, score: clampedScore, stars: result.stars };
      } else if (clampedScore > dailyBest!.score || result.stars > dailyBest!.stars) {
        dailyBest = {
          dateKey: dailyKey,
          score: Math.max(dailyBest!.score, clampedScore),
          stars: Math.max(dailyBest!.stars, result.stars),
        };
      }
    }
  } else if (result.passed) {
    const prev = nextStars[day.id] ?? 0;
    nextStars[day.id] = Math.max(prev, result.stars);
    if (day.index === unlockedDay && unlockedDay < CAMPAIGN_DAYS.length) {
      unlockedDay += 1;
      unlockedNewDay = CAMPAIGN_DAYS[unlockedDay - 1].id;
    }
  }

  return {
    progress: {
      xp: progress.xp + (result.xp ?? 0),
      perfectEvents: progress.perfectEvents + (result.quickPerfect ?? 0),
      scores: !dailyKey && result.passed
        ? topFive([{ day: dayId, difficulty, points: clampedScore, stars: result.stars }, ...progress.scores])
        : [...progress.scores],
      coins: progress.coins + coinsEarned,
      unlockedDay,
      dayStars: nextStars,
      upgrades: { ...progress.upgrades },
      totalShiftsPlayed: progress.totalShiftsPlayed + 1,
      totalGuestsServed: progress.totalGuestsServed + Math.max(0, Math.floor(result.served)),
      bestScore: Math.max(progress.bestScore, clampedScore),
      dailyBest,
    },
    coinsEarned,
    unlockedNewDay,
    dailyBonus,
  };
}
