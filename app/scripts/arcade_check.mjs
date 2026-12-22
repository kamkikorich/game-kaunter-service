// Run against npm run dev. USE_GPU=1 enables hardware ANGLE where available.
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../renders/qa/', import.meta.url));
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
  args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage',
    ...(process.env.USE_GPU === '1' ? ['--enable-gpu', '--use-angle=gl'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kuching', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:4173/');
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  const shot = name => page.screenshot({ path: dir + 'arcade_' + name + '.png', scale: 'css' });
  const resize = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h &&
      Math.abs(window.__OFFICE__.scene.camera.aspect - w / h) < 1e-6, [width, height]);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await page.evaluate(() => {
      const rect = document.querySelector('#scene canvas').getBoundingClientRect();
      return [rect.width, rect.height, document.documentElement.scrollWidth];
    }), [width, height, width]);
  };
  const state = () => page.evaluate(() => window.__OFFICE__.getShiftState());
  const advance = async target => page.evaluate(seconds => {
    const api = window.__OFFICE__;
    let st = api.getShiftState();
    while (st.phase === 'running' && st.elapsedSeconds < seconds - 0.05) {
      if (st.activeMoment?.incident) api.resolveShiftMoment('cb_best');
      // The Daily run must pass before a link can be tested. Use the same limited
      // reassurance action as the player while fast-forwarding between touch checks.
      const urgent = st.waitingGuests.filter(g => !g.prioritized && g.patience < 30)
        .sort((a, b) => a.patience - b.patience)[0];
      if (urgent && st.priorityLeft) api.prioritizeShift(urgent.ticketId);
      for (const counter of st.counters) {
        if (counter.stamina > 52 || !st.rotationsLeft) continue;
        const replacement = counter.options.find(o => st.staff.some(p => p.id === o.id && p.stamina > 85));
        if (replacement) api.rotateShift(counter.id, replacement.id);
      }
      api.step(Math.min(2, seconds - st.elapsedSeconds));
      st = api.getShiftState();
    }
    return st;
  }, target);
  const tapKey = i => page.tap('#quick-keys [data-key="' + i + '"]', { timeout: 4500 });
  await page.tap('#intro-career');
  assert.equal(await page.locator('#career-ranks li').count(), 6);
  await page.tap('#career-close');
  await page.tap('#intro-difficulty [data-difficulty="practice"]');
  await page.tap('#intro-shift-choice');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running' &&
    window.__OFFICE__.scene.controls.enabled);
  const kinds = new Set();
  for (const target of [12.3, 72.4, 103.4]) {
    const { quickTask: task } = await advance(target);
    assert(task);
    kinds.add(task.kind);
    await page.waitForSelector('#quick-task:not([hidden])');
    if (task.slot === 1) await resize(568, 320);
    if (task.slot === 2) await resize(320, 568);
    await page.waitForTimeout(300);
    await shot(task.kind);
    assert(await page.locator('#quick-keys button').evaluateAll(keys => keys.length === 4 && keys.every(key => {
      const r = key.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top > 0 && r.bottom <= innerHeight &&
        r.width >= 44 && r.height >= 44 && key.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })), 'Keys must be on-screen and tappable');
    const seq = task.kind === 'twins'
      ? task.keys.map((_, i) => i).filter(i => task.keys.indexOf(task.keys[i]) !== task.keys.lastIndexOf(task.keys[i]))
      : task.sequence.map(n => task.keys.indexOf(n));
    for (const i of seq) await tapKey(i);
    assert.equal((await state()).quickCompleted, task.slot + 1);
    assert(await page.isHidden('#quick-task'));
  }
  assert.equal(kinds.size, 3);
  const { result } = await advance(121);
  assert.equal(result.quickPerfect, 3);
  assert(result.passed && result.xp >= 320, JSON.stringify(result));
  await page.waitForSelector('#end-replay');
  await page.waitForTimeout(380);
  await shot('promoted');
  await page.tap('#end-career');
  assert.match(await page.textContent('#career-board'), /Latihan/);
  await page.tap('#career-close');
  await resize(568, 320);
  await shot('promoted_landscape');
  const share = () => page.evaluate(() => window.__OFFICE__.getShareSummary());
  const before = await share();
  await page.tap('#end-difficulty [data-difficulty="peak"]');
  assert.equal(await share(), before);
  await page.tap('#end-home');
  assert(await page.isHidden('#shift-moment-toast'));
  await shot('home');
  await page.reload();
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  assert((await page.textContent('#intro-career')).includes(result.xp + ' XP'));
  await page.tap('#intro-career');
  assert.match(await page.textContent('#career-board'), /Latihan/);
  await page.waitForSelector('#loading', { state: 'hidden' });
  await shot('career');
  await page.tap('#career-close');
  await page.tap('#intro-shift-choice');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running');
  const { quickTask: next } = await advance(12.5);
  assert.equal(next.duration, 10);
  assert.equal(next.kind, 'tickets');
  await tapKey(next.keys.indexOf(next.sequence.at(-1)));
  assert.equal(await page.textContent('#quick-feedback'), 'Cuba lagi');
  // Test the public challenge URL in a clean navigation without sending anything externally.
  // Pin only the calendar, leaving animation and game timers live.
  await page.clock.setFixedTime(new Date('2026-12-22T12:00:00+08:00'));
  const entry = new URL(page.url());
  entry.search = '?intro=1&mode=daily&difficulty=practice';
  await page.goto(entry.toString());
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  await page.tap('#intro-shift-choice');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running');
  async function guideDailyArrivals() {
    await advance(6);
    await page.tap('[data-action="guide"]');
    const first = await advance(13);
    await advance(44);
    await page.tap('[data-action="refer"]');
    return first;
  }
  const firstDaily = await guideDailyArrivals();
  assert.equal(firstDaily.quickTask.duration, 9);
  const daily = (await advance(121)).result;
  assert(daily.passed, JSON.stringify(daily));
  const invite = new URL((await share()).split('\n').at(-1));
  assert.equal(invite.origin, entry.origin);
  assert.equal(invite.searchParams.get('beat'), String(Math.round(daily.score.total)));
  assert.equal(invite.searchParams.get('difficulty'), 'practice');
  await page.goto(invite.toString());
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  await page.waitForSelector('#loading', { state: 'hidden' });
  assert.match(await page.textContent('#intro-day-note'), /Cabaran rakan/);
  await shot('invitation');
  await page.tap('#intro-difficulty [data-difficulty="peak"]');
  assert.doesNotMatch(await page.textContent('#intro-day-note'), /Cabaran rakan/);
  await page.tap('#intro-difficulty [data-difficulty="practice"]');
  await page.tap('#intro-shift-choice');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running');
  assert.deepEqual((await guideDailyArrivals()).quickTask.keys, firstDaily.quickTask.keys);
  const rematch = (await advance(121)).result;
  assert(rematch.passed);
  await page.waitForSelector('#end-replay');
  assert.match(await page.textContent('.replay-tip'), /mata/);
  await page.waitForTimeout(550);
  await shot('duel');
  assert.deepEqual(errors, []);
  console.log('ARCADE_RESULT PASS', { xp: result.xp, served: result.served, energy: result.minCounterEnergy });
} finally {
  await browser.close();
}
