// Run from app with the production preview already listening. See PERFORMANCE_REPORT.md.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const quality = process.env.BENCH_QUALITY;
const id = process.env.BENCH_PROFILE || quality || 'after';
if (!/^[\w-]+$/.test(id)) throw new Error('Invalid benchmark name');
const output = '../renders/qa/perf_community_' + id;
mkdirSync('../renders/qa', { recursive: true });
const viewport = { width: 390, height: 844 };
const result = {
  status: 'FAIL', id, viewport, quality: quality || 'auto',
  revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  timestamp: new Date().toISOString(),
  errors: [],
};
const save = () => writeFileSync(output + '.json', JSON.stringify(result, null, 2));
save();
const cached = join(homedir(), '.cache/ms-playwright/chromium-1259/chrome-linux64/chrome');
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || (existsSync(chromium.executablePath()) ? chromium.executablePath() : cached),
  args: ['--enable-gpu', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
try {
  result.browser = browser.version();
  const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => result.errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const heap = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'JSHeapUsedSize').value;
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:4173/');
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  result.load = await page.evaluate(() => ({
    ms: performance.now(),
    bytes: performance.getEntriesByType('resource').reduce((sum, r) => sum + r.transferSize, 0),
    bundle: document.querySelector('script[type=module]').src,
  }));
  if (quality) await page.evaluate((q) => window.__OFFICE__.setQuality(q), quality);
  await page.tap('#intro-shift-choice');
  await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running' && window.__OFFICE__.scene.controls.enabled);
  await page.waitForTimeout(1200);
  result.before = await heap();
  result.stats = await page.evaluate(async () => {
    const game = window.__OFFICE__;
    const start = game.getShiftState().elapsedSeconds;
    const sample = await game.runBenchmark(12);
    const sim = game.getShiftState().elapsedSeconds;
    return {
      fps: sample.fps, frames: sample.frames, p95: sample.p95FrameMs, low: sample.onePercentLowFps,
      scene: game.scene.getStats(), gpu: game.gpu, sim, simulatedSeconds: sim - start,
    };
  });
  result.after = await heap();
  await page.screenshot({ path: output + '.png' });
  const { frames, scene, simulatedSeconds, fps } = result.stats;
  if (quality && scene.quality !== quality) result.errors.push('Unexpected quality');
  if (scene.frameCap && fps > scene.frameCap + 1) result.errors.push('Frame budget exceeded');
  if (frames <= 0 || simulatedSeconds < 10 || scene.contextLost) result.errors.push('Inactive rendering or simulation');
  if (result.errors.length) throw new Error(result.errors.join(', '));
  result.status = 'PASS';
  console.log(result);
} catch (error) {
  result.failure = String(error);
  throw error;
} finally {
  save();
  await browser.close();
}
