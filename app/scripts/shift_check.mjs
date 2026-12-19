// Browser check for the Shift Challenge mini-game: welcome screen -> start -> pause -> rotate -> finish -> replay.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const QA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'qa');
mkdirSync(QA_DIR, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + String(e)));
page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });
const frames = (n = 4) => page.evaluate((count) => new Promise((resolve) => { let i = 0; const tick = () => { if (++i >= count) resolve(true); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }), n);
const shot = async (name) => { await frames(3); await page.waitForTimeout(250); await page.screenshot({ path: name }); };
await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true || window.__OFFICE__?.error, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await page.waitForTimeout(400);
const intro = await page.evaluate(() => ({
  visible: !document.getElementById('intro').hidden,
  focused: document.activeElement?.id,
  tabs: [...document.querySelectorAll('.tab')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
  phase: window.__OFFICE__.getShiftState()?.phase ?? null,
  paused: window.__OFFICE__.getStats().paused,
}));
await shot(join(QA_DIR, 'onboarding.png'));
await page.click('#intro-shift-choice');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
const started = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return {
    tab: window.__OFFICE__.getStats().tab,
    phase: s.phase, paused: window.__OFFICE__.getStats().paused,
    startHidden: document.getElementById('shift-start').hidden,
    pauseHidden: document.getElementById('shift-pause').hidden,
    tabs: [...document.querySelectorAll('.tab')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
    counters: s.counters.map((c) => ({ id: c.id, staff: c.staffName, stamina: c.stamina, options: c.options.length })),
  };
});
await shot(join(QA_DIR, 'shift_started.png'));
await page.click('#shift-pause');
await page.waitForFunction(() => window.__OFFICE__.getStats().paused === true, null, { timeout: 5000 });
const paused = await page.evaluate(() => ({
  phaseLabel: document.getElementById('shift-phase-label').textContent,
  pauseLabel: document.getElementById('shift-pause').textContent,
  simPaused: window.__OFFICE__.getStats().paused,
  preCounters: window.__OFFICE__.getShiftState().counters.map((c) => c.staffId),
}));
// Pick the first relief option and rotate Counter 1 through the actual UI.
const selectValue = await page.locator('.shift-counter[data-shift-counter="counter_1"] [data-field="relief"]').inputValue();
await page.click('.shift-counter[data-shift-counter="counter_1"] [data-field="relief-button"]');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.rotationsUsed === 1, null, { timeout: 15000 });
await page.waitForTimeout(350);
const rotated = await page.evaluate((chosenId) => {
  const api = window.__OFFICE__; const s = api.getShiftState();
  const actor = api.scene.staffSystem.actors.find((a) => a.member.id === chosenId);
  return {
    rotationsUsed: s.rotationsUsed, rotationsLeft: s.rotationsLeft,
    counter1Staff: s.counters.find((c) => c.id === 'counter_1')?.staffName,
    counter1StaffId: s.counters.find((c) => c.id === 'counter_1')?.staffId,
    chosenId,
    actorLocation: actor ? actor.location : null,
    counter1ActorIsAtCounter: actor ? actor.location.kind === 'counter' && actor.location.counterId === 'counter_1' : null,
    message: document.getElementById('shift-message').textContent,
    queueStaffing: api.getSnapshot().staffing,
  };
}, selectValue);
await shot(join(QA_DIR, 'shift_rotated.png'));
// Advance the shift to its end using the debug time-step helper (keeps the normal pause state).
await page.evaluate(() => { window.__OFFICE__.setPaused(true); window.__OFFICE__.step(130); });
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'ended', null, { timeout: 15000 });
const ended = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return {
    phase: s.phase, elapsed: s.elapsedSeconds, paused: window.__OFFICE__.getStats().paused,
    result: s.result,
    resultVisible: !document.getElementById('shift-result').hidden,
    resultText: document.getElementById('shift-result').innerText.replace(/\s+/g, ' ').trim(),
    startLabel: document.getElementById('shift-start').textContent,
    startHidden: document.getElementById('shift-start').hidden,
    clock: document.getElementById('shift-clock').textContent,
  };
});
await shot(join(QA_DIR, 'shift_result.png'));
await page.click('#shift-start');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
const replay = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return { phase: s.phase, rotationsLeft: s.rotationsLeft, elapsed: s.elapsedSeconds, paused: window.__OFFICE__.getStats().paused, resultHidden: document.getElementById('shift-result').hidden };
});
await page.evaluate(() => window.__OFFICE__.setPaused(true));
// Help overlay still opens and points to the game.
await page.click('#btn-help');
await page.waitForTimeout(200);
const help = await page.evaluate(() => ({ visible: !document.getElementById('help').hidden, hasShiftCopy: Boolean(document.getElementById('help-shift-copy')?.textContent), hasShiftButton: Boolean(document.getElementById('help-open-shift')) }));
await page.keyboard.press('Escape');
// Real main-loop finish check: resume at 4x and wait for the loop (not the debug stepper) to end the shift.
await page.evaluate(() => { window.__OFFICE__.setSpeed(4); window.__OFFICE__.setPaused(false); });
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'ended', null, { timeout: 90000 });
const loopEnded = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return { phase: s.phase, elapsedSeconds: s.elapsedSeconds, paused: window.__OFFICE__.getStats().paused, resultVisible: !document.getElementById('shift-result').hidden, result: s.result };
});
console.log(JSON.stringify({ intro, started, paused, selectValue, rotated, ended, replay, help, loopEnded, errors }, null, 1));
const ok = intro.visible && intro.focused === 'intro-shift-choice' && intro.tabs.length === 4 && intro.paused
  && started.tab === 'shift' && started.phase === 'running' && started.paused === false && started.startHidden && !started.pauseHidden
  && started.counters.length === 2 && started.counters.every((c) => c.options > 0)
  && paused.phaseLabel === 'Dijeda' && paused.simPaused && paused.pauseLabel === 'Sambung'
  && rotated.rotationsUsed === 1 && rotated.rotationsLeft === 2 && rotated.counter1ActorIsAtCounter && rotated.queueStaffing.officerStaffId === rotated.chosenId
  && ended.phase === 'ended' && ended.resultVisible && ended.startLabel === 'Cuba Lagi' && ended.startHidden === false && ended.result && errors.length === 0
  && replay.phase === 'running' && replay.rotationsLeft === 3 && replay.resultHidden && replay.paused === false
  && help.visible && help.hasShiftCopy && help.hasShiftButton
  && loopEnded.phase === 'ended' && loopEnded.paused === true && loopEnded.resultVisible && errors.length === 0;
console.log('SHIFT_UI_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
