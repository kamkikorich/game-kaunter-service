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

// 2. Shift briefing, a mid-shift running state, a timely rotation and a winning result.
const page = await open(base + '?tab=shift&view=entrance&autoplay=0&labels=0&quality=high');
await shot(page, '15_shift_briefing.png');
const runState = await page.evaluate(() => {
  const a = window.__OFFICE__;
  a.startShift();
  a.setPaused(true);
  let guard = 0;
  while (a.getShiftState().phase === 'running' && a.getShiftState().elapsedSeconds < 35 && guard++ < 60) a.step(5);
  a.settle(6);
  a.setPaused(false);
  return a.getShiftState().elapsedSeconds;
});
await frames(page, 4);
await page.evaluate(() => window.__OFFICE__.setPaused(true));
await shot(page, '16_shift_in_progress.png');
const rotatedState = await page.evaluate(() => {
  const a = window.__OFFICE__;
  let guard = 0;
  while (a.getShiftState().phase === 'running' && a.getShiftState().elapsedSeconds < 60 && guard++ < 60) a.step(5);
  const before = a.getShiftState().counters.map((c) => c.staffName);
  const r1 = a.rotateShift('counter_1', 'staff_melissa');
  const r2 = a.rotateShift('counter_2', 'staff_azlan');
  a.settle(7);
  return { elapsed: a.getShiftState().elapsedSeconds, before, results: [r1, r2], after: a.getShiftState().counters.map((c) => c.staffName), energy: a.getShiftState().counters.map((c) => c.stamina), minEnergy: a.getShiftState().minCounterEnergy };
});
await frames(page, 3);
await shot(page, '17_shift_rotated.png');
const finishedState = await page.evaluate(() => {
  const a = window.__OFFICE__;
  let guard = 0;
  while (a.getShiftState().phase === 'running' && guard++ < 60) a.step(5);
  a.settle(9);
  return { state: a.getShiftState(), elapsed: a.getShiftState().elapsedSeconds };
});
await frames(page, 4);
await shot(page, '18_shift_passed.png');
console.log(JSON.stringify({ runState, rotatedState, result: finishedState.state.result, errors }, null, 1));
console.log('SHOWCASE_RESULT', finishedState.state.result?.passed ? 'PASS' : 'FAIL_OR_NOT_PASSED');
await browser.close();
process.exit(errors.length === 0 ? 0 : 1);
