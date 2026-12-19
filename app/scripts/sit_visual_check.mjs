// Visual validation of the reworked sitting animations: capture seated staff at desks
// and seated guests in the waiting area with the regenerated GLBs.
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
await page.goto(base + '?tab=queue&autoplay=1&quality=lite&scenario=busy', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
// Fill the waiting seats, then freeze for a clean capture.
await page.evaluate(() => { window.__OFFICE__.step(40); window.__OFFICE__.settle(8); window.__OFFICE__.setPaused(true); });
// 1) staff work floor — seated desk staff with SitType
await page.evaluate(() => window.__OFFICE__.setView('staff', { instant: true }));
await page.evaluate(() => window.__OFFICE__.settle(2));
await page.waitForTimeout(500);
await page.screenshot({ path: join(QA_DIR, 'sit_staff_floor.png') });
// 2) counters view — counter staff in Serve pose + guests
await page.evaluate(() => window.__OFFICE__.setView('counters', { instant: true }));
await page.evaluate(() => window.__OFFICE__.settle(2));
await page.waitForTimeout(500);
await page.screenshot({ path: join(QA_DIR, 'sit_counters.png') });
// 3) waiting area from the public side — seated guests in SitIdle
await page.evaluate(() => window.__OFFICE__.setView('public_left', { instant: true }));
await page.evaluate(() => window.__OFFICE__.settle(2));
await page.waitForTimeout(500);
await page.screenshot({ path: join(QA_DIR, 'sit_waiting.png') });
const info = await page.evaluate(() => ({
  actors: window.__OFFICE__.getStats().customerActors,
  seated: window.__OFFICE__.getSnapshot().stats.seatedWaiting,
}));
console.log(JSON.stringify({ info, errors }));
console.log('SEAT_VISUAL', errors.length === 0 ? 'CAPTURED' : 'ERRORS');
await browser.close();
