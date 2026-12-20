// Final showcase captures for onboarding, help and the Shift Challenge game (production build).
import { chromium } from 'playwright-core';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'web');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const errors = [];
const open = async (url) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // Showcase evidence should present the game itself, not the first-run coach-mark overlay.
  await page.addInitScript(() => { try { localStorage.setItem('perkeso-sim-tutorial-v1', '1'); } catch {} });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
  return page;
};
const frames = (page, n = 3) => page.evaluate((count) => new Promise((resolve) => { let i = 0; const tick = () => { if (++i >= count) resolve(true); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), n);
const shot = async (page, name) => { await frames(page, 3); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/${name}` }); };

// 1. Welcome card on a bare URL, then the help overlay.
const introPage = await open(base);
await introPage.evaluate(() => window.__OFFICE__.setQuality('high'));
await shot(introPage, '13_onboarding_welcome.png');
await introPage.click('#intro-explore-choice');
await introPage.click('#btn-help');
await shot(introPage, '14_help_guide.png');
await introPage.close();

// 2. Shift briefing, a mid-shift running state, a real skill-based rotation and a winning result.
// The showcase bot uses the same rotate/prioritize APIs as the UI. It mirrors the adaptive
// playthrough proof instead of teleporting staff with debug-only shortcuts or rotating at a
// fixed bad moment.
const page = await open(base + '?tab=shift&view=entrance&autoplay=0&labels=0&quality=high');
await shot(page, '15_shift_briefing.png');
await page.evaluate(() => {
  const a = window.__OFFICE__;
  const ROTATE_OUT = 52;
  const PRIO_AT = 36;
  const catKey = (label) => {
    const l = String(label).toLowerCase();
    if (l.includes('faedah')) return 'faedah';
    if (l.includes('majikan')) return 'majikan';
    return 'penguatkuasaan';
  };
  window.__showcaseLog = [];
  window.__showcaseRotations = [];
  window.__showcaseBotStep = () => {
    const st = a.getShiftState();
    if (!st || st.phase !== 'running') return;
    const t = Math.round(st.elapsedSeconds);
    if (st.priorityLeft > 0) {
      const urgent = st.waitingGuests
        .filter((g) => !g.prioritized && g.patience <= PRIO_AT)
        .sort((x, y) => x.patience - y.patience)[0];
      if (urgent) {
        const r = a.prioritizeShift(urgent.ticketId);
        if (r.ok) window.__showcaseLog.push(`t${t}: prioritize ${urgent.number} @${Math.round(urgent.patience)}%`);
      }
    }
    for (const counter of st.counters) {
      if (st.rotationsLeft <= 0) break;
      if (counter.stamina > ROTATE_OUT) continue;
      const waitingCats = new Set(st.waitingGuests.map((g) => catKey(g.categoryLabel)));
      const best = counter.options
        .map((o) => {
          const rested = st.staff.find((x) => x.id === o.id);
          const cover = (o.expertise ?? []).filter((x) => waitingCats.has(x)).length;
          return { id: o.id, stamina: rested?.stamina ?? 100, cover };
        })
        .filter((o) => o.stamina >= counter.stamina + 25)
        .sort((x, y) => (y.cover - x.cover) || (y.stamina - x.stamina))[0];
      if (best) {
        const before = counter.staffName;
        const r = a.rotateShift(counter.id, best.id);
        if (r.ok) {
          const after = a.getShiftState().counters.find((c) => c.id === counter.id);
          const event = { elapsed: st.elapsedSeconds, counterId: counter.id, before, after: after?.staffName, stamina: best.stamina, cover: best.cover, result: r };
          window.__showcaseRotations.push(event);
          window.__showcaseLog.push(`t${t}: rotate ${counter.id} -> ${best.id}`);
        }
      }
    }
    a.step(2);
  };
  window.__showcaseRunUntil = (targetElapsed, requireRotation = false) => {
    let guard = 0;
    const rotationCount = window.__showcaseRotations.length;
    while (a.getShiftState()?.phase === 'running' && guard++ < 90) {
      const st = a.getShiftState();
      if (st.elapsedSeconds >= targetElapsed && (!requireRotation || window.__showcaseRotations.length > rotationCount)) break;
      window.__showcaseBotStep();
    }
    return a.getShiftState();
  };
  a.startShift();
  a.setPaused(true);
});
const runState = await page.evaluate(() => {
  const a = window.__OFFICE__;
  const state = window.__showcaseRunUntil(35, false);
  a.settle(6);
  return { elapsed: state.elapsedSeconds, energy: state.counters.map((c) => c.stamina), log: window.__showcaseLog.slice() };
});
await frames(page, 4);
await page.evaluate(() => window.__OFFICE__.setPaused(true));
await shot(page, '16_shift_in_progress.png');
const rotatedState = await page.evaluate(() => {
  const a = window.__OFFICE__;
  const beforeCount = window.__showcaseRotations.length;
  let guard = 0;
  while (a.getShiftState()?.phase === 'running' && window.__showcaseRotations.length === beforeCount && guard++ < 40) window.__showcaseBotStep();
  const state = a.getShiftState();
  a.settle(7);
  return { elapsed: state.elapsedSeconds, rotations: window.__showcaseRotations.slice(), counters: state.counters.map((c) => ({ id: c.id, staffName: c.staffName, stamina: c.stamina })), minEnergy: state.minCounterEnergy, log: window.__showcaseLog.slice() };
});
await frames(page, 3);
await shot(page, '17_shift_rotated.png');
const finishedState = await page.evaluate(() => {
  const a = window.__OFFICE__;
  let guard = 0;
  while (a.getShiftState()?.phase === 'running' && guard++ < 90) window.__showcaseBotStep();
  a.settle(9);
  return { state: a.getShiftState(), elapsed: a.getShiftState().elapsedSeconds, log: window.__showcaseLog.slice(), rotations: window.__showcaseRotations.slice() };
});
await frames(page, 4);
await shot(page, '18_shift_passed.png');
console.log(JSON.stringify({ runState, rotatedState, result: finishedState.state.result, errors }, null, 1));
console.log('SHOWCASE_RESULT', finishedState.state.result?.passed ? 'PASS' : 'FAIL_OR_NOT_PASSED');
await browser.close();
process.exit(errors.length === 0 ? 0 : 1);
