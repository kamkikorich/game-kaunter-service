import { describe, expect, it } from 'vitest';
import { scenarioById } from '../src/sim/queue';
import { SHIFT_GAME_CONFIG, type ShiftResult } from '../src/game/ShiftGame';
import {
  applyDailyToShiftConfig,
  buildDailyScenario,
  dailyChallengeSeed,
  dailyDateKey,
  defaultCampaignProgress,
  parseCampaignProgress,
  recordCampaignShift,
} from '../src/game/campaign';
import { buildShareSummary, dailyInviteUrl, dailyTarget } from '../src/game/shareCard';

function sampleResult(overrides: Partial<ShiftResult> = {}): ShiftResult {
  return {
    served: 10,
    targetServed: 9,
    passed: true,
    stars: 3,
    rotationsUsed: 3,
    avgWaitSeconds: 29,
    maxWaitSeconds: 45,
    minCounterEnergy: 52,
    energyRequired: 35,
    elapsedSeconds: 120,
    activeRemaining: 2,
    walkouts: 0,
    walkoutsAllowed: 2,
    score: {
      servePoints: 1000,
      moodBonus: 420,
      walkoutPenalty: 0,
      priorityNeedAdjustment: 40,
      serviceSkillBonus: 120,
      total: 1580,
    },
    medals: [
      { id: 'mesra', label: 'Mesra Pelanggan', description: '', earned: true },
      { id: 'kpis', label: 'KPI Pantas', description: '', earned: true },
      { id: 'tenaga', label: 'Tenaga Terjaga', description: '', earned: true },
      { id: 'sempurna', label: 'Syif Sempurna', description: '', earned: true },
    ],
    momentsAnswered: 2,
    momentsBest: 2,
    debrief: [],
    ...overrides,
  };
}

describe('daily challenge, career stats & share card', () => {
  it('generates deterministic global Daily Challenge seeds per date', () => {
    const keyA = dailyDateKey(new Date(2026, 11, 22));
    expect(keyA).toBe('2026-12-22');
    expect(dailyChallengeSeed('2026-12-22')).toBe(dailyChallengeSeed('2026-12-22'));
    expect(dailyChallengeSeed('2026-12-22')).not.toBe(dailyChallengeSeed('2026-12-23'));

    const base = scenarioById('shift');
    const sc = buildDailyScenario(base, '2026-12-22', {
      coffee_bar: 0,
      comfy_seats: 2,
      fast_kiosk: 2,
      priority_pro: 1,
    });
    expect(sc.seed).toBe(dailyChallengeSeed('2026-12-22'));
    expect(sc.checkinSeconds).toBeLessThan(base.checkinSeconds);

    const cfg = applyDailyToShiftConfig(SHIFT_GAME_CONFIG, '2026-12-22', {
      coffee_bar: 2,
      comfy_seats: 0,
      fast_kiosk: 2,
      priority_pro: 1,
    });
    expect(cfg.offCounterRecoveryPerSecond).toBeGreaterThan(SHIFT_GAME_CONFIG.offCounterRecoveryPerSecond);
    expect(cfg.priorityBudget).toBe(SHIFT_GAME_CONFIG.priorityBudget + 1);
  });

  it('tracks career stats, daily bonus, and parses legacy v1 campaign saves cleanly', () => {
    const legacy = parseCampaignProgress(JSON.stringify({
      coins: 300,
      unlockedDay: 2,
      dayStars: { day_1: 3 },
      upgrades: { coffee_bar: 1, comfy_seats: 0, fast_kiosk: 0, priority_pro: 0 },
    }));
    expect(legacy.coins).toBe(300);
    expect(legacy.totalShiftsPlayed).toBe(0);
    expect(legacy.totalGuestsServed).toBe(0);
    expect(legacy.bestScore).toBe(0);
    expect(legacy.dailyBest).toBeNull();

    const first = recordCampaignShift(defaultCampaignProgress(), 'day_1', sampleResult(), '2026-12-22');
    expect(first.dailyBonus).toBe(50);
    expect(first.progress.totalShiftsPlayed).toBe(1);
    expect(first.progress.totalGuestsServed).toBe(10);
    expect(first.progress.bestScore).toBe(1580);
    expect(first.progress.dailyBest).toEqual({ dateKey: '2026-12-22', score: 1580, stars: 3 });

    const second = recordCampaignShift(first.progress, 'day_1', sampleResult({
      served: 11,
      score: { ...sampleResult().score, total: 1700 },
    }), '2026-12-22');
    expect(second.dailyBonus).toBe(0);
    expect(second.progress.totalShiftsPlayed).toBe(2);
    expect(second.progress.totalGuestsServed).toBe(21);
    expect(second.progress.bestScore).toBe(1700);
    expect(second.progress.dailyBest?.score).toBe(1700);
  });

  it('formats zero-PII bilingual shareable scorecards cleanly', () => {
    const result = sampleResult();
    const url = 'https://kamkikorich.github.io/game-kaunter-service/';
    const msCard = buildShareSummary({ lang: 'ms', modeLabel: 'H1', difficultyLabel: 'Piawai', result, url });
    const enCard = buildShareSummary({ lang: 'en', modeLabel: 'D1', difficultyLabel: 'Standard', result, url });

    expect(msCard).toContain('PERKESO Keningau 3D · H1 (Piawai)');
    expect(msCard).toContain('★★★ · 1,580 PTS · Lulus!');
    expect(msCard).toContain('0 marah');
    expect(msCard).toContain(url);

    expect(enCard).toContain('PERKESO Keningau 3D · D1 (Standard)');
    expect(enCard).toContain('★★★ · 1,580 PTS · Passed!');
    expect(enCard).toContain('0 walkouts');
    expect(enCard).toContain(url);
  });
});

describe('friendly Daily links', () => {
  it('keeps the path, date, difficulty and integer score for one local day', () => {
    const date = '2026-12-22';
    const link = new URL(dailyInviteUrl('https://example.com/play/', date, 'peak', 2054.7));
    expect(link.pathname).toBe('/play/');
    expect(link.searchParams.get('intro')).toBe('1');
    expect(dailyTarget(link.searchParams, date, 'peak')).toBe(2055);
    expect(dailyTarget(link.searchParams, date, 'practice')).toBeNull();
    expect(dailyTarget(link.searchParams, '2026-12-23', 'peak')).toBeNull();
    for (const bad of ['0', '-5', '1e4', 'anything', '10000000', '3.2']) {
      link.searchParams.set('beat', bad);
      expect(dailyTarget(link.searchParams, date, 'peak')).toBeNull();
    }
  });
});
