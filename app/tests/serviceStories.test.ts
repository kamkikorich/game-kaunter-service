import { describe, expect, it } from 'vitest';
import {
  SERVICE_STORIES,
  completeStory,
  evaluateServiceStory,
  parseStoryProgress,
  scenarioForServiceStory,
  serviceGoalTarget,
  serviceStory,
  serviceStoryShare,
  type ServiceStory,
} from '../src/game/serviceStories';
import { ShiftGame, shiftDifficulty, type ShiftResult } from '../src/game/ShiftGame';
import {
  COUNTER_STAFF_CONFIG,
  DEFAULT_OVERFLOW_CAPACITY,
  DEFAULT_QUEUE_CAPACITY,
  QueueSimulation,
  scenarioById,
} from '../src/sim/queue';
import { ORDERED_SEAT_IDS } from '../src/data/layout';
import { SHIFT_ELIGIBLE_CLERKS, SHIFT_ELIGIBLE_OFFICERS, shiftExpertiseFor } from '../src/data/roster';

function makeGame(difficulty: string, story?: ServiceStory): ShiftGame {
  return new ShiftGame(
    new QueueSimulation(scenarioForServiceStory(story), {
      counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
      seatIds: [...ORDERED_SEAT_IDS],
      queueCapacity: DEFAULT_QUEUE_CAPACITY,
      overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
    }),
    {
      officer: SHIFT_ELIGIBLE_OFFICERS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
      clerk: SHIFT_ELIGIBLE_CLERKS.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) })),
    },
    shiftDifficulty(difficulty).config,
  );
}

/** Replay the existing validated adaptive strategy to guard against impossible campaign goals. */
function adaptivePlay(difficulty: string, story?: ServiceStory): ShiftResult {
  const game = makeGame(difficulty, story);
  game.start();
  const firstSwap = new Set<string>();
  const secondSwap = new Set<string>();
  for (let ticks = 0; game.phase === 'running' && ticks < 500; ticks++) {
    const st = game.getState();
    for (const c of st.counters) {
      const canSwap = (pool: Set<string>, minTime: number) =>
        !pool.has(c.id) && c.stamina < 58 && st.elapsedSeconds > minTime && game.rotationsLeft >= 1;
      if (canSwap(firstSwap, 15) || canSwap(secondSwap, 85)) {
        const pool = firstSwap.has(c.id) ? secondSwap : firstSwap;
        const score = (id: string, expertise: readonly string[]) =>
          st.waitingGuests.filter((g) => expertise.some((cat) => g.categoryLabel.toLowerCase().includes(cat))).length * 2
          + (st.staff.find((s) => s.id === id)?.stamina ?? 0) / 20;
        const best = [...c.options].sort((a, b) => score(b.id, b.expertise) - score(a.id, a.expertise))[0];
        if (best && game.rotate(c.id, best.id).ok) pool.add(c.id);
      }
    }
    const urgent = st.waitingGuests
      .filter((guest) => !guest.prioritized && guest.patience < 55)
      .sort((a, b) => a.patience - b.patience)[0];
    if (urgent && game.priorityLeft > 0) game.prioritize(urgent.ticketId);
    game.tick(1.5);
  }
  expect(game.phase).toBe('ended');
  return game.getState().result!;
}

describe('fictional service stories', () => {
  it('defines four uniquely identified chapters with goals and clear instructions', () => {
    expect(SERVICE_STORIES.map((story) => story.id)).toEqual(['first-day', 'care-for-team', 'waiting-together', 'community']);
    for (const story of SERVICE_STORIES) {
      expect(serviceStory(story.id)).toBe(story);
      expect(story.briefing.length).toBeGreaterThan(0);
      expect(story.reflection.length).toBeGreaterThan(0);
      expect(story.goals.length).toBeGreaterThanOrEqual(3);
      for (const goal of story.goals) expect(serviceGoalTarget(goal)).toMatch(/^[≥≤] /);
    }
    expect(serviceStory('not-a-real-chapter')).toBeUndefined();
  });

  it('defines distinct campaign workloads without changing the free shift or mutating base settings', () => {
    const base = scenarioById('shift');
    const presets = SERVICE_STORIES.map((story) => scenarioForServiceStory(story));
    expect(scenarioForServiceStory()).toEqual(base);
    expect(presets[0]).toEqual(base);
    expect(new Set(presets.map((preset) => preset.seed)).size).toBe(4);
    expect(presets.every((preset) => preset.id === 'shift' && preset.gameOnly === true)).toBe(true);
    expect(presets[1].categoryWeights).not.toEqual(base.categoryWeights);
    expect(presets[2].priorityNeedChance).toBeGreaterThan(base.priorityNeedChance!);
    expect(presets[3].categoryWeights).not.toEqual(base.categoryWeights);
    presets[0].categoryWeights.faedah = 0;
    expect(scenarioById('shift').categoryWeights.faedah).toBe(0.5);
    expect(scenarioForServiceStory(SERVICE_STORIES[1])).toEqual(presets[1]);
  });

  it('makes every chapter achievable through actual deterministic shift play', () => {
    for (const story of SERVICE_STORIES) {
      const result = adaptivePlay(story.difficulty, story);
      const evaluation = evaluateServiceStory(story, result);
      expect(evaluation.completed, JSON.stringify({ story: story.id, goals: evaluation.goals })).toBe(true);
      expect(evaluation.goals.every((g) => g.met)).toBe(true);
      expect(evaluation.reflection).toBe(story.reflection);
      expect(serviceStoryShare(story, result)).toContain(story.title);
    }
  });

  it('does not complete a passed shift when its extra goal fails, a measurement is unknown, or the difficulty is mismatched', () => {
    const story = serviceStory('waiting-together')!;
    const standard = adaptivePlay('standard', story);
    const slow = { ...standard, avgWaitSeconds: 99 };
    expect(evaluateServiceStory(story, slow).completed).toBe(false);
    expect(evaluateServiceStory(story, slow).goals.find((g) => g.label.includes('Purata'))?.met).toBe(false);
    expect(evaluateServiceStory(story, { ...standard, avgWaitSeconds: null }).completed).toBe(false);
    expect(evaluateServiceStory(story, { ...standard, avgWaitSeconds: NaN }).completed).toBe(false);
    expect(evaluateServiceStory(story, adaptivePlay('practice')).completed).toBe(false);
    expect(evaluateServiceStory(story, { ...standard, passed: false }).completed).toBe(false);
    expect(serviceStoryShare(story, slow)).toBe('');
  });

  it('stores only known chapter IDs, removes duplicates, and preserves successes on retries', () => {
    expect(parseStoryProgress(null)).toEqual([]);
    expect(parseStoryProgress('{ broken')).toEqual([]);
    expect(parseStoryProgress('{"first-day":true}')).toEqual([]);
    expect(parseStoryProgress('["community","unknown",null,"first-day","first-day"]')).toEqual(['first-day', 'community']);
    const story = serviceStory('first-day')!;
    const result = adaptivePlay('practice', story);
    const before = parseStoryProgress(null);
    const after = completeStory(before, story, result);
    expect(before).toEqual([]);
    expect(after).toEqual(['first-day']);
    expect(completeStory(after, story, { ...result, passed: false })).toEqual(after);
    expect(completeStory(after, story, result)).toEqual(after);
  });
});
