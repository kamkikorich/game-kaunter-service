// Checks that Shift Challenge best records are stored locally, survive a reload, and ignore failed runs.
import { chromium } from 'playwright-core';
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const RECORDS_KEY = 'perkeso-keningau.shift.records.v1';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });
const ready = async () => {
  await page.waitForFunction(() => window.__OFFICE__?.ready === true || window.__OFFICE__?.error, null, { timeout: 180000 });
  await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
  await page.waitForTimeout(250);
};
await page.goto(base + '?tab=shift&autoplay=0&difficulty=practice&quality=lite', { waitUntil: 'domcontentloaded', timeout: 120000 });
await ready();
const readState = async () => page.evaluate((key) => {
  const s = window.__OFFICE__.getShiftState();
  const active = document.querySelector('#shift-difficulty .is-active');
  return {
    phase: s?.phase ?? null,
    difficulty: active?.getAttribute('data-difficulty') ?? null,
    recordText: document.getElementById('shift-record')?.textContent ?? '',
    recordEmpty: document.getElementById('shift-record')?.classList.contains('is-empty') ?? null,
    storage: window.localStorage.getItem(key),
    result: s?.result ?? null,
  };
}, RECORDS_KEY);
const before = await readState();
const win = await page.evaluate(() => {
  const a = window.__OFFICE__;
  a.startShift();
  a.setPaused(true);
  let guard = 0;
  while (a.getShiftState().phase === 'running' && a.getShiftState().elapsedSeconds < 60 && guard < 30) { a.step(5); guard += 1; }
  const rotated1 = a.rotateShift('counter_1', 'staff_melissa');
  const rotated2 = a.rotateShift('counter_2', 'staff_azlan');
  guard = 0;
  while (a.getShiftState().phase === 'running' && guard < 30) { a.step(5); guard += 1; }
  return {
    phase: a.getShiftState().phase,
    result: a.getShiftState().result,
    rotated1, rotated2,
    recordText: document.getElementById('shift-record').textContent,
    storage: window.localStorage.getItem('perkeso-keningau.shift.records.v1'),
  };
});
// Reload the same page to verify the record is loaded from localStorage and displayed.
await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
await ready();
const afterReload = await readState();
// Switch to the other presets and confirm records are per-difficulty.
await page.click('#shift-difficulty [data-difficulty="peak"]');
const peakBefore = await readState();
// A failed Puncak run must not create a record.
const failed = await page.evaluate(() => {
  const a = window.__OFFICE__;
  a.startShift();
  a.setPaused(true);
  a.step(130);
  return {
    phase: a.getShiftState().phase,
    result: a.getShiftState().result,
    recordText: document.getElementById('shift-record').textContent,
    storage: window.localStorage.getItem('perkeso-keningau.shift.records.v1'),
  };
});
const peakAfterFail = await readState();
await page.click('#shift-difficulty [data-difficulty="practice"]');
const practiceAgain = await readState();
console.log(JSON.stringify({ before, win, afterReload, peakBefore, failed, peakAfterFail, practiceAgain, errors }, null, 1));
const storedPractice = afterReload.storage ? JSON.parse(afterReload.storage).practice : null;
const ok = before.phase === 'briefing' && before.difficulty === 'practice' && before.recordText.includes('belum ada') && before.storage === null
  && win.phase === 'ended' && win.result?.passed === true && win.result?.stars === 3 && win.rotated1.ok && win.rotated2.ok
  && win.recordText.includes('Rekod terbaik Latihan') && win.recordText.includes('★★★') && Boolean(win.storage)
  && afterReload.phase === 'briefing' && afterReload.difficulty === 'practice' && afterReload.recordText.includes('Rekod terbaik Latihan') && afterReload.recordText.includes('★★★')
  && storedPractice?.difficulty === 'practice' && storedPractice?.stars === 3 && storedPractice?.passed === true && typeof storedPractice?.achievedAt === 'string'
  && peakBefore.difficulty === 'peak' && peakBefore.recordText.includes('belum ada') && !(JSON.parse(peakBefore.storage ?? '{}').peak)
  && failed.phase === 'ended' && failed.result?.passed === false && peakAfterFail.recordText.includes('belum ada')
  && !(JSON.parse(peakAfterFail.storage ?? '{}').peak) && Boolean(JSON.parse(peakAfterFail.storage ?? '{}').practice)
  && practiceAgain.difficulty === 'practice' && practiceAgain.recordText.includes('Rekod terbaik Latihan') && practiceAgain.recordText.includes('★★★')
  && errors.length === 0;
console.log('SHIFT_RECORDS_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
