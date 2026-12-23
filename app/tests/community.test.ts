import {describe,it,expect} from 'vitest';
import {restore,complete,team,members,weekKey,readOffice,saveOffice,afterShift,nextDay,readiness} from '../src/community/progression';
const pick={primary:'staff_linda',partner:'staff_marina',day:6,unit:'admin' as const,points:87,outreach:false};
describe('Community career',()=>{
  it('retains the 17 people and recovers from malformed or blocked storage',()=>{
    const s=restore('{bad');
    expect(members).toHaveLength(17);
    expect(members.every(id=>!!team(id)&&!!s.staff[id])).toBe(true);
    expect(restore('{"scores":[75,12,90],"staff":{"staff_linda":{"energy":-5}}}').scores).toEqual([75]);
    const storage={getItem(){throw Error()},setItem(){throw Error()}} as unknown as Storage;
    expect(readOffice(storage)).toEqual(s);
    expect(saveOffice(storage,s)).toBe(false);
  });
  it('locks rewards until day five, isolates daily challenges, practice and failures',()=>{
    const s=restore(null);
    expect(afterShift(s,true,0,true)).toBe(s);
    expect(afterShift(s,false,2,false).lastShift).toBe('support');
    expect(nextDay(s,false)).toBe(0);
    expect(complete(s,pick,false,'w').state).toBe(s);
    expect(complete(s,{...pick,day:30},true,'w').state).toBe(s);
    expect(complete(s,{...pick,points:15},true,'w').state).toBe(s);
    expect(()=>complete(s,{...pick,primary:pick.partner},true,'w')).toThrow();
  });
  it('can finish 30, carries relationships and workload through reload, never pays a repeat',()=>{
    let s=restore(null);
    for(let day=6;day<=30;day++){
      expect(nextDay(s,true)).toBe(day);
      s=restore(JSON.stringify(complete(s,{...pick,day,outreach:day===16},true,day<29?'a':'b').state));
      expect(complete(s,{...pick,day},true,'b').state).toBe(s);
    }
    expect(s.scores).toHaveLength(25);
    expect(s.goals).toEqual([29,30]);
    expect(s.staff.staff_linda.bonds.staff_marina).toBe(25);
    expect(s.staff.staff_linda.energy).toBe(0);
    expect(s.staff.staff_diana.energy).toBe(100);
    expect(readiness(s,pick.primary,pick.partner,pick.unit)).toBeLessThan(9);
  });
  it('uses the local Monday even across a year boundary',()=>{
    expect(weekKey(new Date(2027,0,3))).toBe('2026-12-28');
    expect(weekKey(new Date(2027,0,4))).toBe('2027-01-04');
  });
});
