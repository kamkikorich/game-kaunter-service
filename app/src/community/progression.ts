import { STAFF_ROSTER } from '../data/roster';

export const SAVE = 'keningau-community-v2';
export const units = {
  lead: ['Pengurusan', 'Management'],
  audit: ['Penguatkuasaan', 'Enforcement'],
  care: ['Faedah', 'Benefits'],
  jobs: ['Pekerjaan', 'Employment'],
  admin: ['Akaun & pentadbiran', 'Accounts & administration'],
} as const;
export type Unit = keyof typeof units;
const teams: Record<Unit,string[]> = {
  lead:['diana'], audit:['adrian','farhan','johan','rizal'],
  care:['daniel','melissa','nadia','amira','farah','azlan'],
  jobs:['natasha','alicia','hakim'], admin:['linda','marina','rahman'],
};
export const team = (id:string):Unit => (Object.keys(teams) as Unit[]).find(u=>teams[u].includes(id.slice(6)))!;
export const members = STAFF_ROSTER.map(m=>m.id);
export const nameOf = (id:string) => STAFF_ROSTER.find(m=>m.id===id)?.shortName ?? '';
export interface Worker {
  energy:number; morale:number; xp:number; load:number; bonds:Record<string,number>;
}
export type Office = {
  staff:Record<string,Worker>; reputation:number; scores:number[]; outreach:number;
  week:string; goals:number[]; shifts:number; lastShift:'support'|'thanks'|'quiet';
};
const bounded = (v:unknown, fallback=0, max=100) =>
  typeof v==='number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : fallback;

export function restore(data:string|null):Office {
  let raw:Partial<Office> = {};
  try { raw=JSON.parse(data||'{}')??{}; } catch { /* damaged or unavailable save */ }
  const staff:Office['staff']={};
  members.forEach((id,i)=>{
    const s=raw.staff?.[id];
    const bonds:Worker['bonds']={};
    for (const other of members) {
      const bond=bounded(s?.bonds?.[other]);
      if (id!==other && bond) bonds[other]=bond;
    }
    staff[id]={energy:bounded(s?.energy,86-i%4*6),morale:bounded(s?.morale,74+i%3*7),
      xp:bounded(s?.xp,0,9999),load:bounded(s?.load,i%3,9),bonds};
  });
  const scores:number[]=[];
  if (Array.isArray(raw.scores)) for(const score of raw.scores.slice(0,25)){
    if (bounded(score)<60) break;
    scores.push(bounded(score));
  }
  return {staff,scores,reputation:bounded(raw.reputation,50),outreach:bounded(raw.outreach,0,scores.length),
    week:typeof raw.week==='string' ? raw.week.slice(0,10):'',
    goals:Array.isArray(raw.goals)?[...new Set(raw.goals.filter(n=>Number.isInteger(n)&&n>=6&&n<=30))]:[],
    shifts:bounded(raw.shifts,0,999999),lastShift:raw.lastShift==='thanks'||raw.lastShift==='support'?raw.lastShift:'quiet'};
}
export function readOffice(storage:Storage|null){
  try {return restore(storage?.getItem(SAVE)??null);}catch{return restore(null);}
}
export function saveOffice(storage:Storage|null,state:Office){
  if (!storage) return false;
  try {storage.setItem(SAVE,JSON.stringify(state));return true;}catch{return false;}
}
export function weekKey(now:Date){
  const monday=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()));
  monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
  return monday.toISOString().slice(0,10);
}
export const nextDay=(s:Office,passedFive:boolean)=>passedFive? Math.min(30,6+s.scores.length):0;
export function readiness(state:Office,primary:string,partner:string,unit:Unit) {
  const a=state.staff[primary], b=state.staff[partner];
  return (team(primary)===unit?6:0)+(team(partner)===unit?3:0)
    + Math.min(4,Math.floor(a.xp/50)) + Math.min(4, a.bonds[partner]||0)
    - (a.energy<45?6:0) - (a.load>3?4:0) - (b.energy<40?3:0)
    + (a.morale>=85?2:0);
}
export interface Debrief {
  day:number; points:number; primary:string; partner:string; unit:Unit; outreach:boolean;
}
// One award per unlocked day. Free play, including repeats, cannot farm progression.
export function complete(state:Office,action:Debrief,passedFive:boolean,week:string){
  const {day,points,primary,partner,unit}=action;
  if (!Number.isInteger(day)||day<6||day>30||primary===partner||!members.includes(primary)||!members.includes(partner)) throw Error('Invalid briefing');
  const bonus=readiness(state,primary,partner,unit);
  const score=bounded(points+bonus);
  const practice=!passedFive || day!==6+state.scores.length;
  if (practice || score<60) return {state,score,practice,bonus};
  const s=restore(JSON.stringify(state));
  s.scores.push(score);
  s.reputation=bounded(s.reputation+(score>=85?3:score>=70?1:-1));
  if(action.outreach&&score>=80) s.outreach++;
  for(const id of members){
    const w=s.staff[id], assigned=id===primary||id===partner;
    w.energy=bounded(w.energy+(id===primary?-24:assigned?-12:15));
    w.load=bounded(w.load+(assigned?1:-1),0,9);
    w.morale=bounded(w.morale+(w.energy<35?-6:assigned&&score>=80?5:1));
    if(assigned){
      w.xp+=id===primary?Math.round(score/4):10;
      const other=id===primary?partner:primary;
      w.bonds[other]=(w.bonds[other]||0)+1;
    }
  }
  if(s.week!==week){s.week=week;s.goals=[];}
  if(!s.goals.includes(day))s.goals.push(day);
  return {state:s,score,practice,bonus};
}
export function afterShift(s:Office,passed:boolean,walkouts:number,daily:boolean){
  if(daily)return s;
  const value=passed&&walkouts===0?'thanks':'support';
  return {...s,lastShift:value as Office['lastShift'],shifts:s.shifts+1,
    reputation:bounded(s.reputation+(s.shifts<5?(value==='thanks'?1:-1):0))};
}
