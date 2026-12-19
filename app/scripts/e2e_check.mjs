// Headless workflow check: boots the real app, advances the queue in chunks, validates actor
// placement/animations against the isolated simulation, and exercises the console controls.
import { chromium } from 'playwright-core';
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + String(e)));
page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });
await page.goto(base + '?autoplay=0&scenario=busy', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__?.ready === true || window.__OFFICE__?.error, null, { timeout: 180000 });
const boot = await page.evaluate(() => ({ ready: window.__OFFICE__.ready, error: window.__OFFICE__.error }));
console.log('BOOT', JSON.stringify(boot));
if (!boot.ready) { console.log(errors); await browser.close(); process.exit(1); }

const initial = await page.evaluate(() => {
  const a = window.__OFFICE__; const st = a.getStats();
  return { staffActors: st.staffActors, customers: st.customerActors, tabs: [...document.querySelectorAll('.tab')].map(b => b.textContent.trim()), views: [...document.querySelectorAll('.view-btn')].filter((b) => !b.hidden).length, cards: document.querySelectorAll('.counter-card').length, rosterRows: document.querySelectorAll('.roster-row').length };
});
console.log('INITIAL', JSON.stringify(initial));

// Advance the queue in 5 s chunks and let visual actors settle after each step.
const results = [];
for (const chunk of [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]) {
  const r = await page.evaluate((sec) => {
    const a = window.__OFFICE__; a.setPaused(true); a.step(sec); a.settle(sec + 2.0);
    const snap = a.getSnapshot();
    const scene = a.scene; const cs = scene.customerSystem; const actors = [...cs.actors.values()];
    const seatPlans = scene.navPlan.seats;
    let seatedOk = 0, seatedBad = 0, queueOk = 0, counterOk = 0; const problems = [];
    for (const t of snap.tickets) {
      const actor = actors.find(x => x.id === t.id);
      if (!actor) { if (t.state !== 'leaving') problems.push('missing actor for ' + t.number + ' ' + t.state); continue; }
      const p = actor.container.position;
      const d = (q) => Math.hypot(p.x - q.x, p.z - q.z);
      if (t.state === 'waiting' && t.location.kind === 'seat') {
        const plan = seatPlans.get(t.location.seatId);
        if (plan && d(plan.seat) < 0.08 && actor.animator.current === 'SitIdle' && actor.seated) seatedOk++; else { seatedBad++; if (seatedBad < 3) problems.push('seat mismatch ' + t.number + ' d=' + d(plan ? plan.seat : p).toFixed(2) + ' clip=' + actor.animator.current + ' seated=' + actor.seated); }
      } else if (t.state === 'waiting' && t.location.kind === 'queue') {
        const target = scene.navPlan.queueSpots[t.location.index];
        if (d(target) < 0.08 && actor.animator.current === 'Idle') queueOk++; else if (problems.length < 5) problems.push('queue mismatch ' + t.number + ' d=' + d(target).toFixed(2) + ' clip=' + actor.animator.current);
      } else if (t.state === 'called' || t.state === 'serving') {
        const stand = t.counterId === 'counter_2' ? scene.navPlan.counterStands.counter_2 : scene.navPlan.counterStands.counter_1;
        const wantClip = t.state === 'serving' ? 'Talk' : 'Idle';
        if (d(stand) < 0.08 && actor.animator.current === wantClip) counterOk++; else if (problems.length < 5) problems.push('counter mismatch ' + t.number + ' ' + t.state + ' d=' + d(stand).toFixed(2) + ' clip=' + actor.animator.current);
      }
    }
    return { time: snap.time, waiting: snap.stats.waiting, seated: snap.stats.seatedWaiting, queue: snap.stats.queueWaiting, completed: snap.stats.completed, active: snap.stats.active, actors: actors.length, seatedOk, seatedBad, queueOk, counterOk, problems, clips: actors.reduce((acc, x) => { acc[x.animator.current || 'none'] = (acc[x.animator.current || 'none'] || 0) + 1; return acc; }, {}) };
  }, chunk);
  results.push(r);
}
console.log('SIM_CHUNKS');
for (const r of results) console.log(JSON.stringify(r));
const finalState = await page.evaluate(() => window.__OFFICE__.getStats());
console.log('FINAL_SIM', JSON.stringify({ simTime: finalState.simTime, scenario: finalState.scenarioId, customers: finalState.customerActors }));
console.log('ERRORS', JSON.stringify(errors.slice(0, 8)));
const ok = errors.length === 0 && results.some(r => r.completed > 0) && results.every(r => r.seatedBad === 0 && r.problems.length === 0) && initial.staffActors === 17 && initial.views === 10 && initial.cards === 2 && initial.rosterRows === 17;
console.log('E2E_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
