import { describe, expect, it } from 'vitest';
import { STAFF_ROSTER } from '../src/data/roster';
import { acts, beginInspection, evidence, inspect, premises, type InspectionState, type InspectionAction } from '../src/community/inspectionGame';

function play(state: InspectionState, ...actions: InspectionAction[]) {
  return actions.reduce(inspect, state);
}
const markCorrectly = (state: InspectionState) => play(state,
  ...acts.map(act => ({ type:'mark' as const, act, match:evidence(state, act).match })),
  { type:'check' });
const close = (state: InspectionState) => play(state,
  { type:'explain' }, { type:'report' }, { type:'review' }, { type:'follow' });

describe('fictional employer inspections', () => {
  it('offers eight distinct employers and all four independent comparison outcomes', () => {
    expect(new Set(premises.map(p => p.name)).size).toBe(8);
    const combinations = new Set<string>();
    for (const [site, p] of premises.entries()) {
      const state = inspect(beginInspection(11), { type:'site', site });
      combinations.add(acts.map(a => Number(evidence(state, a).match)).join(''));
      for (const a of acts) {
        const { payroll, copy, match } = evidence(state, a);
        expect(payroll.count).toBe(p.workers);
        expect(copy.count).toBeGreaterThan(0);
        expect(match).toBe(payroll.batch === copy.batch && payroll.count === copy.count);
      }
    }
    expect([...combinations].sort()).toEqual(['00', '01', '10', '11']);
  });

  it('awards full marks even when no inconsistencies are found and honours roster assignments', () => {
    for (const staffId of ['staff_farhan','staff_johan'] as const) {
      const member = STAFF_ROSTER.find(m => m.id === staffId);
      expect(member?.role).toBe('Pegawai Penguatkuasaan');
      expect(member?.counterRole).toBeUndefined();
      for (let day = 1; day <= 30; day++) {
        const visit = play(beginInspection(day), { type:'staff', staffId }, { type:'depart' }, { type:'listen' });
        const report = markCorrectly(visit);
        expect(report.stage).toBe('correct');
        const result = close(report);
        expect(result).toMatchObject({ stage:'done', score:100, staffId });
        expect(close(result)).toEqual(result);
      }
    }
  });

  it('requires both comparisons before reporting and preserves the correct mark during a retry', () => {
    const visit = play(beginInspection(1), { type:'depart' }, { type:'listen' }, { type:'mark', act:4, match:false });
    expect(close(inspect(visit, { type:'check' }))).toEqual(visit);
    const retest = play(visit, { type:'mark', act:800, match:false }, { type:'check' });
    expect(retest).toMatchObject({ stage:'compare', findings:{4:false}, mistakes:[800], feedback:'recheck' });
    expect(retest.findings[800]).toBeUndefined();
    expect(visit.mistakes).toEqual([]);
    expect(close(markCorrectly(retest)).score).toBe(85);
  });

  it('keeps coaching available without stacking repeated penalties or rewarding guesses', () => {
    let s = play(beginInspection(1), { type:'depart' }, { type:'rush' }, { type:'rush' }, { type:'listen' });
    for (let i = 0; i < 10; i++) {
      s = play(s, { type:'mark', act:4, match:true }, { type:'mark', act:800, match:false }, { type:'check' });
    }
    expect(s.mistakes).toEqual([4,800]);
    const review = play(markCorrectly(s), { type:'assume' }, { type:'explain' }, { type:'report' }, { type:'follow' });
    expect(review.stage).toBe('chief');
    const manager = play(review, { type:'review' }, { type:'skip' });
    expect(manager.feedback).toBe('unverified');
    expect(inspect(manager, { type:'follow' })).toMatchObject({ stage:'done', score:35 });
  });

  it('prevents reassignment, early review and site switching once dispatched', () => {
    const initial = beginInspection(13);
    expect(inspect(initial, { type:'site', site:-1 })).toEqual(initial);
    const visit = inspect(initial, { type:'depart' });
    expect(play(visit, { type:'staff', staffId:'staff_johan' }, { type:'site', site:1 }, { type:'review' })).toEqual(visit);
  });
});
