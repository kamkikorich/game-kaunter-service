import { knowledge } from './knowledge';
import { answer, atDay, begin, inspectionDay, returnVisits, type Dialogue, type Pair } from './stories';
import { cases } from './stories';
import { caseIndexForDay, JOURNAL_PILLARS } from './journal';
import { staffMomentFor } from './staffMoments';
import { complete, members, nameOf, nextDay, readiness, team, units, weekKey, type Office, type Unit } from './progression';
import { startInspection } from './inspection';
import { STAFF_ROSTER } from '../data/roster';
import './hub.css';

interface Options {
  lang:'ms'|'en'; office:Office; passedFive:boolean;
  travel:(id:string,away:boolean)=>void; save:(s:Office)=>boolean;
  sound:(clip:'click'|'pass'|'complete'|'assist')=>void;
  journal?: number[];
  collect?: (index:number)=>boolean;
}
const topics=['kasih','kendiri','lindung24','kerjaya','employer','pekerja','invalidity','domestic','survivors','rehabilitation','foreign'];
const lookup=(key:string)=>knowledge.find(r=>r.id===key)!;
export function launch(dialog:HTMLDialogElement, opts:Options) {
  const {lang,passedFive,travel,sound}=opts;
  let journalHeard:number[]=[...(opts.journal ?? [])];
  const l=lang==='ms'?0:1;
  const t=(ms:string,en:string)=>l?en:ms;
  const phases:Pair[]=[['Operasi pejabat','Office operations'],['Pemeriksaan majikan','Employer inspections'],['Turun padang','Outreach'],['Kisah di kaunter','Personal stories'],['Terajui Keningau','Lead Keningau']];
  const label=(n:number)=>t('Hari ','Day ')+n;
  let s=opts.office, day=nextDay(s,passedFive)||6;
  let away='', primary='', partner='', fieldScore=0, fieldNote='';
  const current=()=>passedFive&&s.scores.length<25?s.scores.length+6:0;
  const note=()=>day===current()?t('Kempen','Campaign'):t('Latihan','Practice');
  const recall=()=>{if(away)travel(away,false);away='';};
  dialog.lang=lang;
  dialog.innerHTML=`<div class="pc-bar"><button data-back aria-label="${t('Kembali','Back')}">‹</button><strong>PERKESO <span>Keningau</span></strong><button data-close aria-label="${t('Tutup','Close')}">×</button></div>
    <div class="pc-scroll"><div class="pc-sheet"></div></div>`;
  const sheet=dialog.querySelector<HTMLElement>('.pc-sheet')!;
  const back=dialog.querySelector<HTMLButtonElement>('[data-back]')!;
  dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick=()=>dialog.close();
  dialog.onclose=()=>{recall();dialog.replaceChildren();dialog.onclick=null;dialog.onclose=null;};
  dialog.onclick=e=>{if((e.target as Element).closest('button'))sound('click');};
  dialog.showModal();
  function show(content:string,prev:()=>void=home){
    sheet.innerHTML=content;
    sheet.parentElement!.scrollTop=0;
    back.onclick=prev;
    back.style.visibility=prev===close?'hidden':'visible';
  }
  const bind=(key:string,fn:(key:string)=>void)=>sheet.querySelectorAll<HTMLButtonElement>('[data-'+key+']').forEach(b=>b.onclick=()=>fn(b.getAttribute('data-'+key)!));
  const header=(title:string)=>`<div class="pc-sub">${label(day)} · ${note()}</div><h2>${title}</h2>`;
  const stats=()=>`<div class="pc-row pc-stats"><span>★ ${s.reputation} · ${t('Reputasi','Reputation')}</span><span>${s.outreach} · ${t('Sesi difahami','Clear briefings')}</span></div>`;
  function home(){
    recall();
    const count=s.week===weekKey(new Date())?s.goals.length:0;
    const focus=current()||16;
    show(`<section class="pc-valley"><div class="pc-sub">Keningau · Sabah</div>
      <h2>Protect the<br>Community</h2>
      <button class="pc-gold" data-day="${focus}">${current()?t('Sambung','Continue')+' · '+label(focus):t('Cuba misi di tamu','Try the market mission')} →</button></section>
      ${stats()}
      <div class="pc-row"><button data-team>${t('Pasukan','Team')} · 17</button><button data-guide>${t('Panduan skim','Field guide')} ↗</button></div>
      <button class="pc-wide" data-journal>📖 ${t('Kisah Keningau','Kisah Keningau')} · ${journalHeard.length} / ${cases.length}</button>
      <div class="pc-row pc-section"><h3>${t('Perjalanan anda','Your journey')}</h3><small>${s.scores.length} / 25</small></div>
      <p>${!passedFive?t('Lulus Hari 5 di kaunter untuk membuka kempen. Cuba mana-mana misi sebagai latihan.','Pass Day 5 at the counter to unlock the campaign. Try any mission as practice.'):current()?t('Pilih hari lain untuk latihan. Markah kempen kekal.','Other days are for practice. Your campaign scores stay intact.'):t('Tamat 30 hari! Main semula dalam mod latihan.','30 days complete! Replay in practice mode.')}</p>
      <div class="pc-grid">${phases.map((phase,i)=>`<div class="pc-chapter"><b>${phase[l]}</b><div class="pc-days">${Array.from({length:5},(_,j)=>{
        const n=6+i*5+j;
        return `<button aria-label="${label(n)}" data-day="${n}" class="${n===current()?'pc-gold':s.scores[n-6]?'pc-earned':''}">${n}${s.scores[n-6]?'<small>★ '+s.scores[n-6]+'</small>':''}</button>`;
      }).join('')}</div></div>`).join('')}
      <div class="pc-chapter"><b>${t('Misi minggu ini','Weekly mission')} · ${Math.min(3,count)}/3</b>
      <p>${count>=3?t('★ Rakan komuniti','★ Community ally'):t('Selesaikan tiga hari kempen baharu. Tiada penalti jika terlepas.','Finish three new campaign days. No missed-week penalty.')}</p></div></div>
      <small>${t('Simulasi fiksyen untuk pembelajaran. Tiada keputusan rasmi.','Fictional learning simulation. No official decisions.')}</small>`,close);
    bind('day',v=>start(Number(v)));bind('team',roster);bind('guide',guide);bind('journal',journalScreen);
  }
  function guide(){
    show(`<h2>${t('Panduan skim','Field guide')}</h2><p>${t('Rujuk PERKESO untuk pengesahan kes individu. Pautan membuka laman rasmi.','Refer individual cases to PERKESO. Links open official pages.')}</p>`+
      knowledge.map(k=>`<details><summary>${k.name[lang]}</summary><p>${k.description[lang]}</p>
        <small>${k.law} · ${t('Semakan','Reviewed')} ${k.reviewed} ${k.effective?' · '+t('Berkuat kuasa','Effective')+' '+k.effective:''} · ${k.status}</small>
        <a href="${k.source}" target="_blank" rel="noopener noreferrer">${t('Sumber rasmi','Official source')} ↗</a></details>`).join(''));
  }
  function journalScreen(){
    const dayForIndex=(i:number)=>i<5?i+6:i+11;
    const groups=JOURNAL_PILLARS.map(p=>{
      const items=cases.map((c,i)=>({c,i})).filter(({c})=>p.topics.includes(c.topic));
      const got=items.filter(({i})=>journalHeard.includes(i)).length;
      return `<div class="pc-chapter jr-group"><b>${p.label[lang]} · ${got}/${items.length}</b>
        <div class="pc-grid jr-grid">${items.map(({c,i})=>{
          if(!journalHeard.includes(i)) return `<article class="jr-card jr-locked"><b>${t('Cerita belum didengar','Story not heard yet')}</b><small>${t('Hari','Day')} ${dayForIndex(i)}</small></article>`;
          const k=lookup(c.topic);
          return `<article class="jr-card"><b>${c.title[l]}</b><small>${c.name} · ${k?.name[lang] ?? c.topic}</small><p>${c.need[l]}</p><blockquote>“${c.reply[l]}”</blockquote></article>`;
        }).join('')}</div></div>`;
    }).join('');
    show(`<h2>📖 ${t('Kisah Keningau','Kisah Keningau')}</h2>
      <p>${t('Setiap pelanggan ada cerita. Dengar dan fahami untuk mengumpul kad — tiada hadiah wang, hanya memori.','Every guest has a story. Listen and understand to collect cards — no money rewards, only memory.')}</p>
      <div class="pc-row pc-stats"><span>${journalHeard.length} / ${cases.length} ${t('kad dikumpul','cards collected')}</span></div>
      ${groups}`,home);
  }
  function roster(){
    show(`<h2>${t('Pasukan Diana','Diana’s team')}</h2><p>${t('Yang bertugas menggunakan tenaga. Ahli lain berehat. Pasangan tetap membina kerjasama.','Duty uses energy. Others rest. Repeat partners build rapport.')}</p><div class="pc-grid">`+
      members.map(id=>{
        const w=s.staff[id];
        const meta=STAFF_ROSTER.find(m=>m.id===id);
        return `<div class="pc-chapter"><b>${nameOf(id)}</b> · ${meta?.role ? `${meta.role} · ` : ''}${meta?.unit ?? units[team(id)][l]}${meta?.grade ? ` · ${meta.grade}` : ''}<p>⚡ ${w.energy} · ${t('Moral','Morale')} ${w.morale} · XP ${w.xp} · ${t('Beban','Load')} ${w.load}</p>
          <small>${Object.entries(w.bonds).map(([k,v])=>nameOf(k)+' ×'+v).join(' · ')||t('Belum berpasangan','No partner yet')}</small>${(()=>{const m=staffMomentFor(id,w);return m?`<blockquote class="staff-moment">${m[lang]}</blockquote>`:''})()}</div>`;
      }).join('')+'</div>');
  }
  function start(n:number){
    day=n;fieldNote='';fieldScore=0;
    if(!inspectionDay(day)){brief();return;}
    show(header(phases[1][l])+'<div id="pc-inspect"></div>');
    startInspection(sheet.querySelector('#pc-inspect')!,{day,lang,
      travel:(id,out)=>{away=out?id:'';travel(id,out);},
      finish:r=>{
        fieldScore=r.score;fieldNote=r.title+' · '+r.followUp;
        primary=r.staffId;partner='staff_adrian';
        if(day===28)brief();else finish(r.score,'audit',fieldNote);
      }});
  }
  function brief(){
    const c=atDay(day), prev=returnVisits[day], past=s.scores[prev-6];
    const sorted=members.slice().sort((a,b)=>Number(team(b)===c.unit)-Number(team(a)===c.unit)||s.staff[b].energy-s.staff[a].energy);
    primary=sorted[0];partner=sorted[1];
    const options=(selected:string)=>sorted.map(id=>`<option value="${id}" ${selected===id?'selected':''}>${nameOf(id)} · ${units[team(id)][l]} · ⚡${s.staff[id].energy}</option>`).join('');
    show(header(c.title[l])+`<div class="pc-sub">${t('Taklimat pagi','Morning briefing')} · ${units[c.unit][l]}</div>
      ${fieldNote?'<p>'+fieldNote+'</p>':''}
      ${prev?`<p class="pc-hint">↳ ${label(prev)} · ${c.name} · ${past?(past>=80?t('Kepercayaan sudah terjalin.','You earned their trust.'):t('Perjelas semula perkara yang diragui.','Revisit any doubts.')):t('Lawatan susulan','Follow-up visit')}</p>`:''}
      <blockquote><b>${c.name}</b>${c.line[l]}</blockquote>
      <p>${t('Padankan kepakaran dengan tugas. Staf yang tidak ditugaskan pulih 15 tenaga.','Match skills to the task. Unassigned staff recover 15 energy.')}</p>
      <div class="pc-grid"><label>${t('Ketua tugas','Lead')} · −24<select id="pc-lead">${options(primary)}</select></label>
      <label>${t('Rakan','Partner')} · −12<select id="pc-buddy">${options(partner)}</select></label></div>
      <p id="pc-bonus"></p><button data-go class="pc-gold">${t('Mulakan perbualan','Start conversation')} →</button>`);
    const lead=sheet.querySelector<HTMLSelectElement>('#pc-lead')!,buddy=sheet.querySelector<HTMLSelectElement>('#pc-buddy')!;
    const refresh=()=>{
      primary=lead.value;partner=buddy.value;
      sheet.querySelector<HTMLButtonElement>('[data-go]')!.disabled=primary===partner;
      const bonus=readiness(s,primary,partner,c.unit);
      sheet.querySelector('#pc-bonus')!.textContent=primary===partner?t('Pilih dua orang berbeza.','Select two different people.'):
        t('Kesediaan pasukan ','Team readiness ')+(bonus>=0?'+':'')+bonus+' · '+t('Sasaran 60','Target 60');
    };
    lead.onchange=buddy.onchange=refresh;refresh();
    bind('go',()=>talk(begin()));
  }
  function talk(d:Dialogue){
    const c=atDay(day), k=lookup(c.topic), internal=day<=10;
    const choice=(key:string,text:string)=>`<button data-answer="${key}">${text}</button>`;
    let choices='',prompt='',feedback='';
    if(d.stage==='listen'){
      prompt=t('Bagaimana anda mulakan?','How do you start?');
      choices=choice('listen',t('Saya dengar. Apa yang paling merisaukan sekarang?','I’m listening. What concerns you most right now?'))+choice('rush',t('Kita teruskan dahulu. Nanti boleh tanya.','Let’s proceed. We can take questions later.'));
    }else if(d.stage==='route'){
      prompt=t('Topik mana perlu dijelaskan?','Which topic would you explain?');
      const others=topics.filter(id=>id!==c.topic);
      const ids=[others[day%10],others[(day+4)%10]];
      ids.splice(day%3,0,c.topic);
      choices=ids.map(id=>choice(id,lookup(id).name[lang])).join('');
    }else{
      prompt=t('Apa langkah seterusnya?','What comes next?');
      feedback=internal?'':`<div class="pc-hint"><b>${d.understood?'✓ ':t('Semak semula · ','Review · ')}${k.name[lang]}</b><p>${k.description[lang]}</p></div>`;
      const actions=[choice('act',c.act[l]),choice('rush',c.rush[l])];
      choices=(day%2?actions.reverse():actions).join('');
    }
    const heard=d.stage==='listen'?'':d.heard?t('Didengari','Heard'):t('Masih ragu · dengar dahulu','Unsure · listen first');
    show(header(c.title[l])+`<blockquote><b>${c.name} · ${heard||t('Bimbang','Worried')}</b>${d.stage==='listen'?c.line[l]:c.need[l]}</blockquote>
      ${feedback}<h3>${prompt}</h3><div class="pc-choices">${choices}</div>`);
    bind('answer',key=>{
      const next=answer(d,d.stage,key==='listen'||key==='act'||key===c.topic,internal);
      if(next.stage!=='done'){talk(next);return;}
      const prior=s.scores[returnVisits[day]-6];
      const points=next.score+(prior>=80&&next.heard?5:0);
      const reply=next.corrected?c.name+' · “'+c.reply[l]+'”':t('Diana mencadangkan langkah ini. ','Diana suggests this step. ')+c.act[l];
      finish(day===28?Math.round((fieldScore+points)/2):points,c.unit,reply,next);
    });
  }
  function finish(points:number,unit:Unit,reply:string,d?:Dialogue){
    const earned=complete(s,{day,primary,partner,points,unit,outreach:!!d&&day>=16&&d.understood&&d.corrected},passedFive,weekKey(new Date()));
    const {score,bonus,practice}=earned, pass=score>=60;
    const saved=earned.state===s||opts.save(earned.state);
    s=earned.state;
    let newCard=false;
    if(d && pass){
      const idx=caseIndexForDay(day);
      if(idx>=0 && !journalHeard.includes(idx)){
        const added=opts.collect ? opts.collect(idx) : false;
        if(added){ journalHeard=[...journalHeard, idx].sort((a,b)=>a-b); newCard=true; }
      }
    }
    sound(pass?'pass':'assist');
    const follow=Object.entries(returnVisits).find(([,v])=>v===day)?.[0];
    const next=pass&&!practice&&day<30?day+1:day;
    show(`<div class="pc-sub">${label(day)} · ${practice?t('Latihan','Practice'):t('Kempen','Campaign')}</div>
      <h2>${pass?(day===30&&!practice?t('30 hari bersama Keningau','30 days with Keningau'):t('Misi selesai','Mission complete')):t('Cuba lagi','Try again')} · ${score}/100</h2>
      ${newCard?`<p class="pc-hint">📖 ${t('Kad kisah baharu dikumpul','New story card collected')} · ${journalHeard.length} / ${cases.length}</p>`:''}
      <blockquote>${reply}</blockquote>
      <p>${nameOf(primary)} + ${nameOf(partner)} · ${t('Kesediaan','Readiness')} ${bonus>=0?'+':''}${bonus} · ${t('Sasaran','Target')} 60</p>
      ${d?`<p>${d.heard?'✓':'○'} ${t('Empati','Empathy')} · ${day>10?(d.understood?'✓':'○')+t(' Penerangan · ',' Guidance · '):''}${d.corrected?'✓':'○'} ${t('Susulan','Follow-up')}</p>`:''}
      ${follow?`<p>↳ ${t('Jumpa lagi pada ','Meet again on ')}${label(+follow)}</p>`:''}
      ${stats()}<p>${!saved?t('Storan disekat. Kemajuan untuk sesi ini sahaja.','Storage blocked. Progress lasts for this session only.'):practice?t('Latihan tidak mengubah rekod.','Practice leaves records intact.'):pass?t('Kemajuan disimpan pada peranti ini.','Progress saved on this device.'):t('Ulang tanpa kehilangan tenaga atau reputasi.','Retry without losing energy or reputation.')}</p>
      <div class="pc-row"><button data-home>${t('Semua misi','All missions')}</button><button class="pc-gold" data-next>${next===day?t('Main lagi','Replay'):label(next)} →</button></div>`);
    bind('home',home);bind('next',()=>start(next));
  }
  home();
}
