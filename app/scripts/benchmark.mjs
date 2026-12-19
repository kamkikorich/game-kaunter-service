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
const result = await page.evaluate(s => window.__OFFICE__.runBenchmark(s), seconds);
const finalStats = await page.evaluate(() => window.__OFFICE__.getStats());
const payload = { ...result, loadMs, errors, browserMode: useGpu ? (headless ? 'headless-gpu-requested' : 'headed-gpu-requested') : 'headless-swiftshader', testHarness: 'playwright-core headless Chromium 159 (SwiftShader unless CHROME_PATH/APP_URL point at a GPU-enabled host)', query, appUrl: base, finalStats };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(payload, null, 2));
console.log(JSON.stringify({ out, fps: payload.fps, p95: payload.p95FrameMs, syncMsAvg: payload.syncRenderMsAvg, loadMs, drawCalls: payload.drawCalls, triangles: payload.triangles, quality: payload.quality, renderer: payload.renderer, errors: errors.length }));
await browser.close();
