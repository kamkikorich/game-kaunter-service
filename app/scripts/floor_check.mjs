// Run against npm run dev. USE_GPU=1 enables hardware ANGLE where available.
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../renders/qa/', import.meta.url));
mkdirSync(dir, { recursive: true });
const report = { result:'FAIL' };
const save = () => writeFileSync(dir + 'floor_check.json', JSON.stringify(report, null, 2));
save();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
  args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage',
    ...(process.env.USE_GPU === '1' ? ['--enable-gpu', '--use-angle=gl'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kuching', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  // File delivery requires an active shift. The first-run coach pauses it.
  await page.addInitScript(() => localStorage.setItem('perkeso-sim-tutorial-v1', '1'));
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:4173/');
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  const shot = name => page.screenshot({ path: dir + 'floor_' + name + '.png', scale: 'css' });
  const stat = () => page.evaluate(() => {
    const api = window.__OFFICE__;
    const state = api.getShiftState();
    const actor = api.scene.player;
    return {
      pos: actor.rig.container.position.toArray(), folder: actor.folder.visible,
      xp: state.xp, points: state.liveScore, elapsed: state.elapsedSeconds,
      waiting: api.getSnapshot().tickets.find(t => t.number === 'A-003')?.preferredCounterId,
      ends: api.getSnapshot().tickets.find(t => t.number === 'A-001')?.serviceEndsAt,
    };
  });
  await page.tap('#intro-shift-choice');
  await page.waitForFunction(() => window.__OFFICE__.scene.controls.enabled && !document.querySelector('#take-file').hidden);
  await page.waitForTimeout(350);
  const initial = await stat();
  await shot('arrival');
  const point = await page.evaluate(() => {
    const s = window.__OFFICE__.scene;
    return s.project(s.camera.position.clone().set(1.35, 0, 4.55));
  });
  await page.touchscreen.tap(point.x, point.y);
  await page.waitForFunction(() => window.__OFFICE__.scene.player.destination?.kind === 'floor', null, {timeout: 3000});
  await page.evaluate(() => window.__OFFICE__.setPaused(true));
  const paused = await stat();
  await page.waitForTimeout(200);
  assert.deepEqual((await stat()).pos, paused.pos);
  await page.evaluate(() => window.__OFFICE__.setPaused(false));
  await page.waitForFunction(() => !window.__OFFICE__.scene.player.destination);
  assert((await stat()).pos[0] > 1);
  await page.tap('#take-file');
  await page.waitForSelector('#papers', {timeout: 5000});
  await page.waitForTimeout(240);
  await shot('papers');
  assert(await page.isHidden('#file-dispatch'));
  await page.tap('#paper-tray [data-kind=original]');
  await page.waitForSelector('#paper-tray .rejected');
  await shot('mistake');
  assert(await page.isHidden('#file-dispatch'));
  // The QMS interruption takes priority without losing the mistake or the file.
  await page.waitForSelector('#qms-case');
  assert(await page.isHidden('#papers'));
  await page.tap('[data-action=guide]');
  await page.waitForSelector('#paper-tray .rejected');
  const match = page.locator('#paper-tray [data-kind=copy]').filter({hasText:'A-003'});
  await match.tap();
  await page.waitForSelector('#file-dispatch', {timeout: 5000});
  assert((await stat()).folder);
  await page.waitForTimeout(280);
  await shot('choose');
  await page.tap('[data-deliver="counter_1"]');
  await page.waitForFunction(() => !window.__OFFICE__.scene.player.folder.visible, null, {timeout: 6000});
  const sent = await stat();
  assert.equal(sent.points - initial.points, 80 + 60);
  assert.equal(sent.xp - initial.xp, 25 + 20);
  assert.equal(sent.ends, initial.ends - 4);
  assert.equal(sent.waiting, 'counter_1');
  await page.waitForSelector('#hud-combo');
  await shot('sent');
  await page.evaluate(() => window.__OFFICE__.startShift());
  await page.setViewportSize({width: 568, height: 320});
  await page.waitForTimeout(450);
  await shot('landscape');
  // Both actions must remain reachable during a timed challenge, including after rotation.
  await page.waitForSelector('#quick-task');
  await page.setViewportSize({width: 320, height: 568});
  await page.waitForTimeout(350);
  await shot('compact');
  await page.tap('#take-file', {timeout: 2000});
  await page.waitForSelector('#papers', {timeout: 4000});
  await page.waitForTimeout(260);
  await shot('small_papers');
  await page.setViewportSize({width: 568, height: 320});
  await page.waitForTimeout(300);
  await shot('wide_papers');
  assert(await page.locator('#paper-tray button').evaluateAll(buttons => buttons.every(button => {
    const r = button.getBoundingClientRect();
    return r.width >= 44 && r.height >= 44 && document.elementFromPoint(r.x + r.width/2,r.y + r.height/2)?.closest('button') === button;
  })));
  await match.tap();
  await page.waitForSelector('#file-dispatch', {timeout: 5000});
  await page.waitForTimeout(350);
  await shot('compact_choose');
  for (const selector of ['#quick-keys button', '#file-dispatch button']) {
    assert(await page.locator(selector).evaluateAll(buttons => buttons.every(button => {
      const r = button.getBoundingClientRect();
      return r.width >= 44 && r.height >= 44 &&
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === button;
    })), selector);
  }
  await page.tap('[data-deliver="counter_2"]');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState().xp === 30, null, {timeout: 5000});
  assert.equal((await stat()).waiting, 'counter_2');
  await shot('compact_sent');
  report.perfectXp = (await stat()).xp;
  await page.evaluate(() => {
    const a = window.__OFFICE__;
    a.startShift();
    a.setSpeed(4);
  });
  await page.waitForFunction(() => window.__OFFICE__.getShiftState().served >= 2, null, {timeout: 18000});
  assert(await page.isHidden('#hud-combo'), 'Automatic service must never grant a combo');
  assert.deepEqual(errors, []);
  Object.assign(report,{result:'PASS', initial, sent, errors});
  save();
  console.log('FLOOR_RESULT PASS', JSON.stringify({initial, sent, errors}));
} finally {
  await browser.close();
}
