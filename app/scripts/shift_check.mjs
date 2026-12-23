// Browser check for the Shift Challenge mini-game: welcome -> start/pause/rotate -> finish -> replay -> live-loop end -> difficulty presets.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const QA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'qa');
mkdirSync(QA_DIR, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => { try { localStorage.setItem('perkeso-sim-tutorial-v1', '1'); } catch {} });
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
await page.click('#hud-btn-menu');
await page.waitForTimeout(250);
const started = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return {
    tab: window.__OFFICE__.getStats().tab,
    phase: s.phase, paused: window.__OFFICE__.getStats().paused,
    startHidden: document.getElementById('shift-start').hidden,
    pauseHidden: document.getElementById('shift-pause').hidden,
    tabs: [...document.querySelectorAll('.tab')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
    difficultyDisabled: [...document.querySelectorAll('#shift-difficulty [data-difficulty]')].every((b) => b.disabled),
    minMetric: document.getElementById('shift-min-energy')?.textContent,
    counters: s.counters.map((c) => ({ id: c.id, staff: c.staffName, stamina: c.stamina, options: c.options.length })),
  };
});
await shot(join(QA_DIR, 'shift_started.png'));
// New clarity UI: objective strip + queue triage panel must render live data.
// Step in increments until at least two guests are waiting (cap ~70s of sim time).
await page.evaluate(() => {
  let total = 0;
  while (total < 70) {
    window.__OFFICE__.step(5);
    total += 5;
    if ((window.__OFFICE__.getShiftState()?.waitingGuests?.length ?? 0) >= 2) break;
  }
});
await page.waitForTimeout(250);
const clarity = await page.evaluate(() => {
  const txt = (sel) => document.querySelector(sel)?.textContent ?? null;
  const objs = [...document.querySelectorAll('#shift-objectives .shift-obj')].map((o) => ({
    obj: o.getAttribute('data-obj'), status: o.getAttribute('data-status') ?? null, value: o.querySelector('.shift-obj-value')?.textContent ?? '',
  }));
  const rows = [...document.querySelectorAll('#shift-queue-list .shift-queue-row')].map((r) => ({
    mood: r.getAttribute('data-mood'),
    hasBar: Boolean(r.querySelector('[data-field="patience-fill"]')),
    hasButton: Boolean(r.querySelector('[data-prioritize]')) || Boolean(r.querySelector('.shift-queue-prio-flag')),
  }));
  return {
    objCount: objs.length, objs,
    score: txt('[data-field="obj-score"]'),
    budget: txt('#shift-priority-budget'),
    queueRows: rows.length, rows,
    emptyHidden: document.getElementById('shift-queue-empty')?.hidden ?? null,
    expTags: document.querySelectorAll('.shift-exp-tag').length,
  };
});
await shot(join(QA_DIR, 'shift_clarity.png'));
// Exercise the Utamakan action through the real UI when a waiting guest exists.
let prioritize = { clicked: false };
const hasPrioBtn = await page.evaluate(() => Boolean(document.querySelector('#shift-queue-list [data-prioritize]:not([disabled])')));
if (hasPrioBtn) {
  await page.click('#shift-queue-list [data-prioritize]');
  await page.waitForTimeout(250);
  prioritize = await page.evaluate(() => {
    const s = window.__OFFICE__.getShiftState();
    return {
      clicked: true,
      priorityLeft: s.priorityLeft,
      flagged: document.querySelectorAll('#shift-queue-list .shift-queue-prio-flag').length,
      message: document.getElementById('shift-message').textContent,
    };
  });
}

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
    kicker: document.querySelector('.shift-result-kicker')?.textContent,
    minMetric: document.getElementById('shift-min-energy')?.textContent,
    minMetricDanger: document.getElementById('shift-min-metric')?.classList.contains('is-danger'),
    minLive: s.minCounterEnergy,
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
const help = await page.evaluate(() => ({ visible: !document.getElementById('help').hidden, hasShiftCopy: Boolean(document.getElementById('help-shift-copy')?.textContent), hasShiftButton: Boolean(document.getElementById('help-open-shift')), mentionsDifficulty: /Latihan|Piawai|Puncak/.test(document.getElementById('help-shift-copy')?.textContent ?? '') }));
await page.keyboard.press('Escape');
// Real main-loop finish check: resume at 4x and wait for the loop (not the debug stepper) to end the shift.
await page.evaluate(() => { window.__OFFICE__.setSpeed(4); window.__OFFICE__.setPaused(false); });
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'ended', null, { timeout: 90000 });
const loopEnded = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  return { phase: s.phase, elapsedSeconds: s.elapsedSeconds, paused: window.__OFFICE__.getStats().paused, resultVisible: !document.getElementById('shift-result').hidden, result: s.result };
});
// Close the busy main page before loading a second page under software WebGL.
await page.close();
// Separate briefing page: exercise the three difficulty presets before starting.
const diffPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await diffPage.addInitScript(() => { try { localStorage.setItem('perkeso-sim-tutorial-v1', '1'); } catch {} });
diffPage.on('pageerror', (e) => errors.push('diff pageerror: ' + String(e)));
diffPage.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('diff console: ' + m.text()); });
await diffPage.goto(base + '?tab=shift&autoplay=0&quality=lite&panel=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
await diffPage.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await diffPage.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
const diffPageState = async () => diffPage.evaluate(() => {
  const s = window.__OFFICE__.getShiftState();
  const active = document.querySelector('#shift-difficulty .is-active');
  return {
    active: active?.getAttribute('data-difficulty') ?? null,
    activeLabel: active?.textContent ?? null,
    targetText: document.getElementById('shift-target')?.textContent,
    note: document.getElementById('shift-difficulty-note')?.textContent ?? '',
    phase: s?.phase ?? null,
    targetServed: s?.targetServed ?? null,
    rotationsLeft: s?.rotationsLeft ?? null,
    startLabel: document.getElementById('shift-start')?.textContent ?? null,
    disabled: [...document.querySelectorAll('#shift-difficulty [data-difficulty]')].map((b) => b.disabled),
    buttons: [...document.querySelectorAll('#shift-difficulty [data-difficulty]')].map((b) => b.textContent),
  };
});
const diffInitial = await diffPageState();
await diffPage.click('#shift-difficulty [data-difficulty="peak"]');
const diffPeak = await diffPageState();
await diffPage.click('#shift-difficulty [data-difficulty="practice"]');
const diffPractice = await diffPageState();
await diffPage.click('#shift-start');
await diffPage.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
const diffStarted = await diffPageState();
await diffPage.close();
// Tutorial check: manual tutorial replay from the Shift drawer pauses the game,
// walks the steps, and resumes after completion.
const tctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const tpage = await tctx.newPage();
tpage.on('pageerror', (e) => errors.push('tutorial pageerror: ' + String(e)));
await tpage.goto(base + '?tab=shift&autoplay=0&quality=lite&panel=1', { waitUntil: 'domcontentloaded', timeout: 120000 });
await tpage.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await tpage.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await tpage.click('#shift-replay-tutorial');
// The tip is positioned inside requestAnimationFrame; under software WebGL frames can take seconds.
await tpage.waitForFunction(() => Boolean(document.querySelector('.coach-tip.is-placed')), null, { timeout: 20000 }).catch(() => {});
await tpage.waitForTimeout(300);
const tutFirst = await tpage.evaluate(() => ({
  layerVisible: Boolean(document.querySelector('.coach-layer')),
  tipVisible: Boolean(document.querySelector('.coach-tip.is-placed')),
  title: document.querySelector('.coach-tip-title')?.textContent ?? null,
  count: document.querySelector('.coach-tip-count')?.textContent ?? null,
  paused: window.__OFFICE__.getStats().paused,
  ringVisible: Boolean(document.querySelector('.coach-ring')),
}));
// Advance through all steps with the real button.
for (let i = 0; i < 6; i += 1) {
  const more = await tpage.evaluate(() => Boolean(document.querySelector('.coach-next')));
  if (!more) break;
  const before = await tpage.evaluate(() => document.querySelector('.coach-tip-count')?.textContent ?? '');
  await tpage.click('.coach-next');
  await tpage.waitForFunction((prev) => {
    if (!document.querySelector('.coach-layer')) return true;
    return (document.querySelector('.coach-tip-count')?.textContent ?? '') !== prev;
  }, before, { timeout: 15000 }).catch(() => {});
}
const tutAfter = await tpage.evaluate(() => ({
  layerGone: !document.querySelector('.coach-layer'),
  paused: window.__OFFICE__.getStats().paused,
  seen: localStorage.getItem('perkeso-sim-tutorial-v1'),
  targetsCleared: document.querySelectorAll('.coach-target').length,
}));
await tctx.close();
console.log(JSON.stringify({ intro, started, clarity, prioritize, tutFirst, tutAfter, paused, selectValue, rotated, ended, replay, help, loopEnded, diffInitial, diffPeak, diffPractice, diffStarted, errors }, null, 1));
const ok = intro.visible && intro.focused === 'intro-shift-choice' && intro.tabs.length === 4 && intro.paused
  && started.tab === 'shift' && started.phase === 'running' && started.paused === false && started.startHidden && !started.pauseHidden && started.difficultyDisabled
  && started.counters.length === 2 && started.counters.every((c) => c.options > 0) && parseFloat(started.minMetric) >= 95
  && clarity.objCount === 4 && clarity.objs.every((o) => o.status) && clarity.expTags > 0
  && clarity.queueRows > 0 && clarity.rows.every((r) => r.hasBar && r.hasButton) && clarity.emptyHidden === true
  && prioritize.clicked === true && prioritize.priorityLeft === 2 && prioritize.flagged === 1
  && paused.phaseLabel === 'Dijeda' && paused.simPaused && paused.pauseLabel === 'Sambung'
  && rotated.rotationsUsed === 1 && rotated.rotationsLeft === 3 && rotated.counter1ActorIsAtCounter && rotated.queueStaffing.officerStaffId === rotated.chosenId
  && ended.phase === 'ended' && ended.resultVisible && ended.startLabel === 'Cuba Lagi' && ended.startHidden === false && ended.result && errors.length === 0
  && ended.result.minCounterEnergy === 0 && ended.kicker?.includes('Piawai') && ended.minMetric === '0%' && ended.minMetricDanger === true
  && replay.phase === 'running' && replay.rotationsLeft === 4 && replay.resultHidden && replay.paused === false
  && help.visible && help.hasShiftCopy && help.hasShiftButton && help.mentionsDifficulty
  && loopEnded.phase === 'ended' && loopEnded.paused === true && loopEnded.resultVisible && loopEnded.result.minCounterEnergy === 0
  && diffInitial.active === 'standard' && diffInitial.targetText === '9' && diffInitial.phase === 'briefing' && diffInitial.disabled.every((d) => d === false)
  && diffPeak.active === 'peak' && diffPeak.targetText === '10' && diffPeak.targetServed === 10 && diffPeak.rotationsLeft === 4 && diffPeak.note.includes('Puncak') && diffPeak.note.includes('40%')
  && diffPractice.active === 'practice' && diffPractice.targetText === '8' && diffPractice.targetServed === 8 && diffPractice.note.includes('Latihan') && diffPractice.note.includes('30%')
  && diffStarted.phase === 'running' && diffStarted.targetServed === 8 && diffStarted.note.includes('Latihan') && diffStarted.disabled.every((d) => d === true)
  && tutFirst.layerVisible && tutFirst.tipVisible && tutFirst.ringVisible && tutFirst.paused === true && tutFirst.count?.includes('1 / 6')
  && tutAfter.layerGone && tutAfter.paused === false && tutAfter.seen === '1' && tutAfter.targetsCleared === 0
  && errors.length === 0;
console.log('SHIFT_UI_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
