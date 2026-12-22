import { describe, expect, it } from 'vitest';
import { scenarioById } from '../src/sim/queue';
import { SHIFT_GAME_CONFIG, type ShiftResult } from '../src/game/ShiftGame';
import {
  CAMPAIGN_DAYS,
  OFFICE_UPGRADES,
  applyCampaignToShiftConfig,
  buildCampaignScenario,
  buyUpgrade,
  defaultCampaignProgress,
  parseCampaignProgress,
  recordCampaignShift,
} from '../src/game/campaign';

function fakeResult(passed: boolean, stars: number, total: number): ShiftResult {
  return {
    served: 9,
    targetServed: 9,
    passed,
    stars,
    rotationsUsed: 2,
    avgWaitSeconds: 30,
    maxWaitSeconds: 45,
    minCounterEnergy: 45,
    energyRequired: 35,
    elapsedSeconds: 120,
    activeRemaining: 0,
    walkouts: 0,
    walkoutsAllowed: 2,
    score: {
      servePoints: 900,
      moodBonus: 300,
      walkoutPenalty: 0,
      priorityNeedAdjustment: 0,
      serviceSkillBonus: 0,
      total,
    },
    medals: [],
    momentsAnswered: 0,
    momentsBest: 0,
    debrief: [],
  };
}

describe('Campaign days & office upgrades', () => {
  it('defines 5 distinct campaign days and 4 upgrades', () => {
    expect(CAMPAIGN_DAYS).toHaveLength(5);
    expect(new Set(CAMPAIGN_DAYS.map((d) => d.seed)).size).toBe(5);
    expect(OFFICE_UPGRADES).toHaveLength(4);
  });

  it('builds campaign scenarios & shift configs without mutating base definitions', () => {
    const base = scenarioById('shift');
    const origSeed = base.seed;
    const origCheckin = base.checkinSeconds;
    const origTarget = SHIFT_GAME_CONFIG.targetServed;

    const upgraded = { coffee_bar: 2, comfy_seats: 2, fast_kiosk: 2, priority_pro: 1 };
    const sc5 = buildCampaignScenario(base, 'day_5', upgraded);
    const cfg5 = applyCampaignToShiftConfig(SHIFT_GAME_CONFIG, 'day_5', upgraded);

    expect(base.seed).toBe(origSeed);
    expect(base.checkinSeconds).toBe(origCheckin);
    expect(SHIFT_GAME_CONFIG.targetServed).toBe(origTarget);

    expect(sc5.seed).toBe(20260525);
    expect(sc5.burst).toBeTruthy();
    expect(sc5.checkinSeconds).toBeLessThan(base.checkinSeconds);
    expect(sc5.patience!.drainMin).toBeLessThan(base.patience!.drainMin);
    expect(cfg5.targetServed).toBe(SHIFT_GAME_CONFIG.targetServed + 1);
    expect(cfg5.priorityBudget).toBe(SHIFT_GAME_CONFIG.priorityBudget + 1);
    expect(cfg5.offCounterRecoveryPerSecond).toBeGreaterThan(SHIFT_GAME_CONFIG.offCounterRecoveryPerSecond);
    expect(cfg5.assistScoreMultiplier).toBe(1.3);
  });

  it('awards coins, unlocks next day on pass, and keeps highest stars', () => {
    let p = defaultCampaignProgress();
    const r1 = recordCampaignShift(p, 'day_1', fakeResult(true, 2, 1200));
    expect(r1.coinsEarned).toBe(200);
    expect(r1.unlockedNewDay).toBe('day_2');
    expect(r1.progress.unlockedDay).toBe(2);
    expect(r1.progress.dayStars.day_1).toBe(2);

    // Lower star replay must not downgrade saved stars.
    const r2 = recordCampaignShift(r1.progress, 'day_1', fakeResult(true, 1, 900));
    expect(r2.progress.dayStars.day_1).toBe(2);
    expect(r2.unlockedNewDay).toBeNull();

    // Failed run still gives consolation coins (>=25) and never unlocks a day.
    const r3 = recordCampaignShift(r2.progress, 'day_2', fakeResult(false, 0, 100));
    expect(r3.coinsEarned).toBe(25);
    expect(r3.unlockedNewDay).toBeNull();
    expect(r3.progress.unlockedDay).toBe(2);
  });

  it('enforces upgrade costs and max level caps', () => {
    let p = defaultCampaignProgress();
    const fail = buyUpgrade(p, 'coffee_bar');
    expect(fail.ok).toBe(false);

    p = { ...p, coins: 2000 };
    for (let i = 0; i < 3; i += 1) {
      const res = buyUpgrade(p, 'coffee_bar');
      expect(res.ok).toBe(true);
      p = res.progress;
    }
    expect(p.upgrades.coffee_bar).toBe(3);
    const over = buyUpgrade(p, 'coffee_bar');
    expect(over.ok).toBe(false);
  });

  it('defensively parses invalid or out-of-range JSON storage', () => {
    expect(parseCampaignProgress('not-json')).toEqual(defaultCampaignProgress());
    const clamped = parseCampaignProgress(
      JSON.stringify({
        coins: -50,
        unlockedDay: 99,
        dayStars: { day_1: 3, day_2: 9 },
        upgrades: { coffee_bar: 99, comfy_seats: -1 },
      }),
    );
    expect(clamped.coins).toBe(0);
    expect(clamped.unlockedDay).toBe(5);
    expect(clamped.dayStars.day_1).toBe(3);
    expect(clamped.dayStars.day_2).toBeUndefined();
    expect(clamped.upgrades.coffee_bar).toBe(3);
    expect(clamped.upgrades.comfy_seats).toBe(0);
  });
});

describe('local career', () => {
  it('credits legacy saves and rejects malformed scores', () => {
    const saved = parseCampaignProgress(JSON.stringify({
      totalGuestsServed: 14, scores: [null, { day: 'day_1', difficulty: 'standard', stars: 9, points: 100 }],
    }));
    expect(saved.xp).toBe(350);
    expect(saved.scores).toEqual([]);
    expect(parseCampaignProgress(JSON.stringify(saved))).toEqual(saved);
  });
  it('keeps the five best campaign passes, while all completed shifts can earn XP', () => {
    let progress = defaultCampaignProgress();
    for (const points of [140, 101, 110, 150, 130, 120, 160, 170]) {
      const result = { ...fakeResult(points !== 160, 2, points), xp: 145, quickPerfect: 2 };
      progress = recordCampaignShift(progress, 'day_1', result, points === 170 ? '2026-12-22' : null, 'peak').progress;
    }
    expect(progress.scores.map(s => s.points)).toEqual([150, 140, 130, 120, 110]);
    expect(progress.xp).toBe(1160);
    expect(progress.perfectEvents).toBe(16);
    expect(parseCampaignProgress(JSON.stringify(progress))).toEqual(progress);
  });
});
