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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:4173/');
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  const shot = name => page.screenshot({ path: dir + 'phone_' + name + '.png', scale: 'css' });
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
  await page.tap('#intro-difficulty [data-difficulty="practice"]');
  assert.match(await page.textContent('#intro-goals'), /8 pelanggan/);
  await page.tap('#intro-difficulty [data-difficulty="standard"]');
  assert.match(await page.textContent('#intro-goals'), /9 pelanggan/);
  assert.notEqual(await page.evaluate(() => window.__OFFICE__.getSnapshot().scenarioId), 'shift');
  await shot('title');
  await page.tap('#intro-fullscreen');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.tap('#intro-shift-choice');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running' &&
    window.__OFFICE__.scene.controls.enabled);
  // Optional 8 s live sample, kept separate from the accelerated checks below.
  if (process.env.MEASURE === '1') {
    await page.waitForTimeout(1200);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
    const before = await metrics();
    const sample = await page.evaluate(async () => {
      const api = window.__OFFICE__;
      const sim = api.sim;
      const get = sim.getSnapshot;
      let snapshots = 0;
      let mutations = 0;
      sim.getSnapshot = () => { snapshots++; return get.call(sim); };
      const observer = new MutationObserver(records => { mutations += records.length; });
      observer.observe(document.body, { attributes: true, childList: true, subtree: true });
      try {
        const { frames, fps, p95FrameMs, quality, renderer } = await api.runBenchmark(8);
        return { frames, fps, p95FrameMs, quality, renderer, snapshots, mutations };
      } finally {
        observer.disconnect();
        sim.getSnapshot = get;
      }
    });
    const after = await metrics();
    console.log({ ...sample, layouts: after.LayoutCount - before.LayoutCount });
    await page.evaluate(() => window.__OFFICE__.startShift());
  }
  await page.evaluate(() => window.__OFFICE__.settle(6));
  const point = await page.evaluate(() => {
    const a = window.__OFFICE__;
    const guest = a.getSnapshot().tickets.find(t => t.state === 'waiting');
    const pos = a.scene.customerSystem.getActorWorldPosition(guest.id);
    pos.y = 1.25;
    return a.scene.project(pos);
  });
  assert(point.visible);
  await page.touchscreen.tap(point.x + 14, point.y);
  await page.waitForSelector('#dock-guest-popover', { timeout: 5000 });
  await page.tap('#dgp-close');
  await page.tap('#dock-c1');
  const option = await page.waitForSelector('#dsp-list button');
  await page.waitForTimeout(650);
  assert(await option.evaluate(el => el.isConnected), 'A HUD refresh replaced the pressed swap button');
  await page.tap('#dsp-close');
  await page.tap('#hud-btn-fullscreen');
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.evaluate(() => window.__OFFICE__.setPaused(true));
  for (const [w, h] of [[844, 390], [320, 568], [360, 800], [430, 932], [390, 844]]) {
    await resize(w, h);
    const frame = await page.evaluate(() => {
      const a = window.__OFFICE__;
      const scene = a.scene;
      const p = scene.camera.position.clone();
      const edges = [-2.42, 2.42].map(x => scene.project(p.set(x, 1.55, 2.72)).x);
      const clock = document.querySelector('.hud-clock-row').getBoundingClientRect();
      const toolbar = document.querySelector('.hud-top-right').getBoundingClientRect();
      return { edges, cutaway: scene.cutaway, clear: clock.right <= toolbar.left };
    });
    assert.equal(frame.cutaway, w < h, 'Rotation after tapping a guest must reframe the counters');
    assert(frame.edges[0] > 18 && frame.edges[1] < w - 18, JSON.stringify({ w, ...frame }));
    assert(frame.clear, 'Clock and tools overlap');
    await shot('shift_' + w);
  }
  await resize(568, 320);
  await page.evaluate(() => {
    const a = window.__OFFICE__;
    for (let i = 0; i < 23 && a.getShiftState().elapsedSeconds < 23; i++) a.step(1);
  });
  await page.waitForSelector('#shift-moment', { timeout: 5000 });
  await shot('decision');
  await page.evaluate(() => window.__OFFICE__.step(120));
  await page.waitForSelector('#end-replay');
  await shot('result');
  const replay = await page.locator('#end-replay').boundingBox();
  assert(replay && replay.y >= 0 && replay.y + replay.height <= 320, 'Replay is below the landscape viewport');
  await page.tap('#end-replay');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState().phase === 'running');
  await resize(390, 844);
  const samples = await page.evaluate(async () => {
    const a = window.__OFFICE__;
    const counts = [];
    for (let i = 0; i < 5; i++) {
      a.startShift();
      a.setPaused(true);
      a.settle(5);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      counts.push(a.scene.renderer.info.memory.textures);
    }
    return counts;
  });
  assert(samples[4] <= samples[1] + 1, 'GPU textures accumulated across restarts');
  assert.deepEqual(errors, []);
  console.log('PHONE_RESULT PASS', await page.evaluate(() => window.__OFFICE__.gpu.renderer), samples);
} finally {
  await browser.close();
}
