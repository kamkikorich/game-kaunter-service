// Offline PWA check: after one online load, turn the network off and reload.
// Requires preview/build server on 127.0.0.1:4173 (service worker only runs on production build).
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({
  headless: true, executablePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };

await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));

// Service worker must exist and finish precaching the shell + GLBs.
const swReady = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return { supported: false };
  const reg = await navigator.serviceWorker.ready;
  return { supported: true, active: Boolean(reg.active), scope: reg.scope };
});
check(swReady.supported && swReady.active, `service worker not ready: ${JSON.stringify(swReady)}`);

let cached = 0;
for (let i = 0; i < 40; i++) {
  cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    if (!keys.length) return 0;
    const cache = await caches.open(keys[0]);
    return (await cache.keys()).length;
  });
  if (cached >= 30) break;
  await page.waitForTimeout(1000);
}
check(cached >= 30, `offline cache not populated (${cached} entries)`);

// Go offline and reload with a fresh URL; the game must start from cache.
await context.setOffline(true);
let offlineReady = false;
try {
  await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  offlineReady = true;
} catch (e) {
  problems.push('offline reload failed: ' + String(e).slice(0, 160));
}
const offline = offlineReady
  ? await page.evaluate(() => {
      document.querySelectorAll('#loading').forEach((e) => e.remove());
      return {
        title: document.title,
        ready: window.__OFFICE__?.ready === true,
        canvas: Boolean(document.querySelector('canvas')),
        introVisible: !document.getElementById('intro')?.hidden,
        community: Boolean(document.getElementById('intro-community-btn')),
      };
    })
  : null;
check(Boolean(offline?.ready && offline.canvas), 'game did not start offline');
await context.setOffline(false);

check(errors.length === 0, `page errors: ${errors.slice(0, 3).join(' | ')}`);
console.log(JSON.stringify({ ok: problems.length === 0, sw: swReady, cachedEntries: cached, offline, problems }));
await browser.close();
if (problems.length) process.exit(1);
