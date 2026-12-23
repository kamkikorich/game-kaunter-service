// P0 clarity + Had Sabar Staf browser check: new-player hint, next-goal strip, automatic
// first-shift tutorial, and the staff breaking-point card with supportive recovery.
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({
  headless: true, executablePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };

await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => {
  document.querySelectorAll('#loading').forEach((e) => e.remove());
  try { localStorage.removeItem('perkeso-sim-tutorial-v1'); } catch { /* ignore */ }
});
await page.waitForTimeout(300);

const intro = await page.evaluate(() => ({
  nextGoal: document.getElementById('intro-next-goal')?.textContent ?? '',
  newbieVisible: !document.getElementById('intro-practice-btn')?.hidden,
  newbieText: document.getElementById('intro-practice-btn')?.textContent ?? '',
  overflow: document.documentElement.scrollWidth - innerWidth,
}));
check(/Matlamat seterusnya/.test(intro.nextGoal) && /pelanggan/.test(intro.nextGoal), `next-goal strip missing: ${intro.nextGoal}`);
check(intro.newbieVisible && /Latihan/.test(intro.newbieText), `new-player hint missing: ${intro.newbieText}`);
check(intro.overflow <= 0, `horizontal overflow ${intro.overflow}`);

await page.click('#intro-shift-choice');
await page.waitForTimeout(700);
const tut = await page.evaluate(() => ({
  coach: Boolean(document.querySelector('.coach-layer')),
  count: document.querySelector('.coach-tip-count')?.textContent ?? '',
  phase: window.__OFFICE__.getShiftState()?.phase,
  paused: window.__OFFICE__.getStats().paused,
}));
check(tut.coach && /1 \/ 6/.test(tut.count), `auto tutorial did not start: ${JSON.stringify(tut)}`);
check(tut.phase === 'running' && tut.paused === true, 'tutorial should pause the running shift');
await page.evaluate(() => document.querySelector('.coach-skip')?.click());
await page.waitForFunction(() => !document.querySelector('.coach-layer') && window.__OFFICE__.getStats().paused === false, null, { timeout: 10000 });

// Drive a long tick without swapping: staff reach breaking point and the card must open.
await page.evaluate(() => { window.__OFFICE__.setPaused(true); window.__OFFICE__.step(80); });
await page.waitForTimeout(300);
const ev = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return {
    staffEvent: s.staffEvent ? { title: s.staffEvent.title, staffId: s.staffEvent.staffId, counter: s.staffEvent.counterLabel, options: s.staffEvent.options.map((o) => o.id) } : null,
    total: s.staffEventsTotal,
    cardHidden: document.getElementById('staff-event')?.hidden,
    cardOptions: [...document.querySelectorAll('#staff-event-options [data-staff-option]')].map((b) => b.dataset.staffOption),
    title: document.getElementById('staff-event-title')?.textContent ?? '',
  };
});
check(Boolean(ev.staffEvent) && !ev.cardHidden, 'staff breaking-point card did not open');
check(ev.cardOptions.join(',') === 'relief,listen,push,blame', `unexpected options: ${ev.cardOptions.join(',')}`);
check(/terdesak/.test(ev.title), `event title missing context: ${ev.title}`);
await page.screenshot({ path: '../renders/qa/staff_composure_390.png' });

await page.click('#staff-event-options [data-staff-option="relief"]');
await page.waitForTimeout(300);
const after = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return {
    event: s.staffEvent,
    supported: s.staffEventsSupported,
    total: s.staffEventsTotal,
    moods: s.counters.map((c) => ({ id: c.id, mood: c.mood })),
    toast: document.getElementById('shift-moment-toast')?.textContent ?? '',
    labels: [...document.querySelectorAll('.shift-counter [data-field="fatigue-label"]')].map((e) => e.textContent ?? ''),
    cardHidden: document.getElementById('staff-event')?.hidden,
  };
});
check(after.event === null && after.cardHidden === true, 'staff event did not close after relief');
check(after.supported === 1 && after.total === 1, `support counters wrong: ${after.supported}/${after.total}`);
check(after.moods.some((m) => m.mood === 'recovered'), 'no recovered mood after supportive choice');
check(after.labels.some((l) => /Sokongan diterima/.test(l)), `mood label missing in counter card: ${after.labels.join(' | ')}`);
check(/mengambil alih|tarik nafas/i.test(after.toast), `feedback toast missing: ${after.toast}`);
check(errors.length === 0, `page errors: ${errors.slice(0, 3).join(' | ')}`);

console.log(JSON.stringify({ ok: problems.length === 0, intro, tutorial: tut.count, event: ev.staffEvent?.title ?? null, after: { supported: after.supported, total: after.total, moods: after.moods }, problems }));
await browser.close();
if (problems.length) process.exit(1);
