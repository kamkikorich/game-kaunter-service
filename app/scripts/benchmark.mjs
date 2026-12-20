// Reproducible web benchmark. Usage: node scripts/benchmark.mjs <out.json> ["?query"] [seconds]
// Environment overrides: VIEW, TAB, QUALITY, WIDTH, HEIGHT, CHROME_PATH, APP_URL, SETTLE_SIM
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const out = process.argv[2] || '../renders/bench/web_benchmark.json';
const query = process.argv[3] || '?scenario=busy&autoplay=1';
const seconds = Number(process.argv[4] || 10);
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const useGpu = process.env.USE_GPU === '1';
const headless = process.env.HEADED !== '1';
const browser = await chromium.launch({ headless, executablePath, args: useGpu ? ['--no-sandbox','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage','--enable-gpu'] : ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.WIDTH) || 1440, height: Number(process.env.HEIGHT) || 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(m.text()); });
const t0 = Date.now();
await page.goto(base + query, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__?.ready === true || window.__OFFICE__?.error, null, { timeout: 180000 });
const loadMs = Date.now() - t0;
await page.evaluate(() => document.querySelectorAll('#loading').forEach(e => e.remove()));
const boot = await page.evaluate(() => ({ ready: window.__OFFICE__.ready, error: window.__OFFICE__.error, gpu: window.__OFFICE__.gpu }));
if (!boot.ready) { console.error('not ready', boot, errors); await browser.close(); process.exit(1); }
if (process.env.QUALITY) await page.evaluate(q => window.__OFFICE__.setQuality(q), process.env.QUALITY);
if (process.env.VIEW) await page.evaluate(v => window.__OFFICE__.setView(v, { instant: true }), process.env.VIEW);
if (process.env.TAB) await page.evaluate(t => window.__OFFICE__.setTab(t), process.env.TAB);
// Optionally settle a populated queue state before measuring.
if (process.env.SETTLE_SIM) await page.evaluate((total) => { const a = window.__OFFICE__; for (let t = 0; t < total; t += 10) { a.setPaused(true); a.step(10); a.settle(11); } a.setPaused(true); a.settle(3); }, Number(process.env.SETTLE_SIM));
else { await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); }
// CDP metrics work in headless Chromium even when non-standard performance.memory is hidden.
// They are harness measurements of browser memory, not renderer-internal GPU allocations.
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable').catch(() => {});
await cdp.send('HeapProfiler.enable').catch(() => {});
const readBrowserMemory = async (collectGarbage = false) => {
  try {
    if (collectGarbage) await cdp.send('HeapProfiler.collectGarbage').catch(() => {});
    const perf = await cdp.send('Performance.getMetrics');
    const metrics = Object.fromEntries((perf.metrics || []).map((m) => [m.name, m.value]));
    let dom = null;
    let processInfo = null;
    try { dom = await cdp.send('Memory.getDOMCounts'); } catch {}
    try { processInfo = await cdp.send('SystemInfo.getProcessInfo'); } catch {}
    return {
      jsHeapUsedSize: metrics.JSHeapUsedSize ?? null,
      jsHeapTotalSize: metrics.JSHeapTotalSize ?? null,
      documents: metrics.Documents ?? dom?.documents ?? null,
      nodes: metrics.Nodes ?? dom?.nodes ?? null,
      jsEventListeners: metrics.JSEventListeners ?? dom?.jsEventListeners ?? null,
      processInfo,
    };
  } catch {
    return null;
  }
};
const browserMemoryBefore = await readBrowserMemory(true);
// Harness-side RAF sampling lets us calculate the same fps/1%-low statistics even when
// benchmarking the historical baseline build, whose runBenchmark did not yet expose them.
await page.evaluate(() => {
  const w = window;
  if (!w.__benchHarnessPatched) {
    const original = window.requestAnimationFrame.bind(window);
    let last = null;
    w.__benchHarnessIntervals = [];
    window.requestAnimationFrame = (callback) => original((timestamp) => {
      if (last !== null) w.__benchHarnessIntervals.push(timestamp - last);
      last = timestamp;
      callback(timestamp);
    });
    w.__benchHarnessPatched = true;
  }
  w.__benchHarnessIntervals.length = 0;
});
const result = await page.evaluate(s => window.__OFFICE__.runBenchmark(s), seconds);
const harnessIntervals = await page.evaluate(() => window.__benchHarnessIntervals ?? []);
const validHarness = harnessIntervals.filter((v) => Number.isFinite(v) && v > 0);
const harnessElapsed = validHarness.reduce((a, b) => a + b, 0);
const harnessSorted = [...validHarness].sort((a, b) => a - b);
const harnessDescending = [...validHarness].sort((a, b) => b - a);
const harnessLowCount = Math.max(1, Math.ceil(harnessDescending.length * 0.01));
const harnessLowMeanMs = harnessDescending.slice(0, harnessLowCount).reduce((a, b) => a + b, 0) / harnessLowCount;
const harnessFrameStats = {
  frames: validHarness.length,
  fps: validHarness.length && harnessElapsed ? Number((validHarness.length / (harnessElapsed / 1000)).toFixed(2)) : 0,
  avgFrameMs: validHarness.length ? Number((harnessElapsed / validHarness.length).toFixed(2)) : 0,
  p95FrameMs: harnessSorted.length ? Number(harnessSorted[Math.min(harnessSorted.length - 1, Math.floor(harnessSorted.length * 0.95))].toFixed(2)) : 0,
  onePercentLowFps: harnessLowMeanMs > 0 ? Number((1000 / harnessLowMeanMs).toFixed(2)) : 0,
};
const browserMemoryAfter = await readBrowserMemory(true);
const finalStats = await page.evaluate(() => window.__OFFICE__.getStats());
const payload = { ...result, harnessFrameStats, loadMs, errors, browserMode: useGpu ? (headless ? 'headless-gpu-requested' : 'headed-gpu-requested') : 'headless-swiftshader', testHarness: 'playwright-core headless Chromium 159 (SwiftShader unless CHROME_PATH/APP_URL point at a GPU-enabled host)', query, appUrl: base, browserMemoryBefore, browserMemoryAfter, finalStats };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ out, fps: payload.fps, onePercentLowFps: payload.onePercentLowFps, p95: payload.p95FrameMs, syncMsAvg: payload.syncRenderMsAvg, loadMs, drawCalls: payload.drawCalls, triangles: payload.triangles, browserMemoryBytes: payload.browserMemoryAfter?.jsHeapUsedSize ?? payload.browserMemory?.usedJSHeapSize ?? null, quality: payload.quality, renderer: payload.renderer, errors: errors.length }));
await browser.close();
