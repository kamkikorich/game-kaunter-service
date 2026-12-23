import { describe, it, expect } from 'vitest';
import { answer, atDay, begin, cases, inspectionDay, returnVisits } from '../src/community/stories';
import { knowledge } from '../src/community/knowledge';
import { units } from '../src/community/progression';
import { caseIndexForDay } from '../src/community/journal';

const validTopics = new Set(knowledge.map((k) => k.id));
const hubTopics = ['kasih', 'kendiri', 'lindung24', 'kerjaya', 'employer', 'pekerja', 'invalidity', 'domestic', 'survivors', 'rehabilitation', 'foreign'];

describe('Human stories engine', () => {
  it('keeps 20 bilingual cases with complete fields and valid units and topics', () => {
    expect(cases.length).toBe(20);
    for (const c of cases) {
      expect(c.name.length).toBeGreaterThan(1);
      expect(units[c.unit]).toBeDefined();
      expect(validTopics.has(c.topic), `${c.name}: unknown topic ${c.topic}`).toBe(true);
      for (const pair of [c.title, c.line, c.need, c.act, c.rush, c.reply]) {
        expect(pair).toHaveLength(2);
        expect(pair[0].trim().length).toBeGreaterThan(4);
        expect(pair[1].trim().length).toBeGreaterThan(4);
        expect(pair[0]).not.toEqual(pair[1]);
      }
    }
  });

  it('covers every knowledge topic with at least one story and resolves days 6 to 30', () => {
    const covered = new Set(cases.map((c) => c.topic));
    for (const id of hubTopics) expect(covered.has(id), `topic ${id} has no story`).toBe(true);
    for (const topic of covered) expect(validTopics.has(topic), `unknown topic ${topic}`).toBe(true);
    for (let day = 6; day <= 30; day++) {
      const source = returnVisits[day] ?? day;
      const story = atDay(source);
      expect(story, `day ${day} has no story`).toBeTruthy();
      expect(story.name.length).toBeGreaterThan(1);
    }
    for (let day = 6; day <= 30; day++) {
      const idx = caseIndexForDay(day);
      if (idx >= 0) expect(atDay(day)).toBe(cases[idx]);
    }
  });

  it('keeps inspection days and return visits inside the campaign range', () => {
    for (let day = 1; day <= 40; day++) {
      const isInspection = day >= 11 && day <= 15 || day === 28;
      expect(inspectionDay(day)).toBe(isInspection);
    }
    for (const [day, visit] of Object.entries(returnVisits)) {
      expect(Number(day)).toBeGreaterThanOrEqual(26);
      expect(Number(day)).toBeLessThanOrEqual(30);
      expect(visit).toBeGreaterThanOrEqual(16);
      expect(visit).toBeLessThanOrEqual(25);
    }
  });

  it('uses the dialogue state machine: listen, route, action, done', () => {
    expect(begin()).toEqual({ stage: 'listen', score: 0, heard: false, understood: false, corrected: false });
    const correctListen = answer(begin(), 'listen', true, false);
    expect(correctListen.stage).toBe('route');
    expect(correctListen.heard).toBe(true);
    expect(correctListen.score).toBe(25);
    const wrongRoute = answer(correctListen, 'route', false, false);
    expect(wrongRoute.stage).toBe('action');
    expect(wrongRoute.understood).toBe(false);
    expect(wrongRoute.score).toBe(25);
    expect(answer(wrongRoute, 'action', true, false)).toMatchObject({ stage: 'done', corrected: true, score: 65 });
    // Internal office days skip the public routing step.
    const internal = answer(begin(), 'listen', true, true);
    expect(internal.stage).toBe('action');
    expect(answer(internal, 'action', true, true).score).toBe(95);
    // Wrong listening or a repeated answer never advances or inflates the score.
    expect(answer(begin(), 'listen', false, false).stage).toBe('route');
    expect(answer(begin(), 'listen', false, false).score).toBe(0);
    const done = answer(answer(begin(), 'listen', true, true), 'action', true, true);
    expect(done.stage).toBe('done');
    expect(answer(done, 'action', true, true)).toBe(done);
  });
});
