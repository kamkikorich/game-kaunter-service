// Usage: node scripts/capture.mjs <outfile> [query] [--tab=queue] [--view=counters] [--labels=1] [--cutaway=1] [--step=30] [--pause=1] [--quality=balanced] [--hideui=0]
import { chromium } from 'playwright-core';
const args = process.argv.slice(2);
const out = args[0] || '../renders/web/capture.png';
const query = args[1] && !args[1].startsWith('--') ? args[1] : '';
const opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const url = base + (query ? (query.startsWith('?') ? query : '?' + query) : '');
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({ headless: true, executablePath, args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: Number(opt.width) || 1440, height: Number(opt.height) || 900 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 400)));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE_ERROR', m.text().slice(0, 300)); });
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__ && (window.__OFFICE__.ready === true || window.__OFFICE__.error), null, { timeout: 180000 });
const state = await page.evaluate(() => ({ ready: window.__OFFICE__?.ready, error: window.__OFFICE__?.error, gpu: window.__OFFICE__?.gpu?.renderer }));
if (!state.ready) { console.log('NOT_READY', JSON.stringify(state)); await browser.close(); process.exit(1); }
await page.evaluate(() => { document.querySelectorAll('#loading').forEach(e => e.remove()); });
if (opt.quality) await page.evaluate(q => window.__OFFICE__.setQuality(q), opt.quality);
if (opt.pause === '1') await page.evaluate(() => window.__OFFICE__.setPaused(true));
if (opt.tab) await page.evaluate(t => window.__OFFICE__.setTab(t), opt.tab);
if (opt.view) await page.evaluate(v => window.__OFFICE__.setView(v, { instant: true }), opt.view);
if (opt.labels !== undefined) await page.evaluate(l => window.__OFFICE__.setLabels(l === '1'), opt.labels);
if (opt.cutaway !== undefined && !opt.view) await page.evaluate(c => window.__OFFICE__.setCutaway(c === '1'), opt.cutaway);
if (opt.step) { await page.evaluate(s => { const a = window.__OFFICE__; a.setPaused(true); a.step(Number(s)); }, opt.step); }
if (opt.sim) { await page.evaluate(chunk => { const a = window.__OFFICE__; a.setPaused(true); const total = Number(chunk); for (let t = 0; t < total; t += 10) { a.step(10); a.settle(11); } a.settle(4); }, opt.sim); }
if (opt.settle) { await page.evaluate(s => { window.__OFFICE__.settle(Number(s)); }, opt.settle); }
if (opt.hideui === '1') await page.addStyleTag({ content: '.brand,.chips,.panel,.caption,.labels{display:none!important}' });
// let a few animation frames render (important under software WebGL)
await page.evaluate(() => new Promise(r => { let n = 0; const tick = () => { if (++n >= 4) r(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
await page.waitForTimeout(350);
await page.screenshot({ path: out });
const fin = await page.evaluate(() => ({ stats: window.__OFFICE__.getStats(), snap: (() => { const s = window.__OFFICE__.getSnapshot(); return { time: s.time, stats: s.stats, counters: s.counters.map(c => c.label + ':' + c.phase + ':' + c.ticketNumber) }; })() }));
console.log('SAVED', out, JSON.stringify({ gpu: state.gpu, fps: fin.stats.liveFps, calls: fin.stats.scene?.drawCalls, tris: fin.stats.scene?.triangles, simTime: fin.snap.time, waiting: fin.snap.stats.waiting, completed: fin.snap.stats.completed }));
await browser.close();
