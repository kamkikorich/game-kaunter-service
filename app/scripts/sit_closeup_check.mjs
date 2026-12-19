// Close-up capture of seated guests to validate the reworked SitIdle pose
// (hands on thighs, natural posture) in the regenerated character GLBs.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const QA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'qa');
mkdirSync(QA_DIR, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base + '?tab=queue&autoplay=1&quality=lite&scenario=busy', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await page.evaluate(() => { window.__OFFICE__.step(40); window.__OFFICE__.settle(8); window.__OFFICE__.setPaused(true); });
await page.evaluate(() => window.__OFFICE__.setView('public_left', { instant: true }));
await page.evaluate(() => window.__OFFICE__.settle(2));
await page.waitForTimeout(400);
// Zoom toward the seated rows with the wheel over the canvas center.
for (let i = 0; i < 9; i++) {
  await page.mouse.move(620, 450);
  await page.mouse.wheel(0, -240);
  await page.waitForTimeout(120);
}
await page.waitForTimeout(500);
await page.screenshot({ path: join(QA_DIR, 'sit_closeup_waiting.png') });
// Staff desks close-up: switch view and zoom into a typing clerk.
await page.evaluate(() => window.__OFFICE__.setView('staff', { instant: true }));
await page.evaluate(() => window.__OFFICE__.settle(2));
await page.waitForTimeout(400);
for (let i = 0; i < 7; i++) {
  await page.mouse.move(500, 500);
  await page.mouse.wheel(0, -240);
  await page.waitForTimeout(120);
}
await page.waitForTimeout(500);
await page.screenshot({ path: join(QA_DIR, 'sit_closeup_staff.png') });
console.log('CLOSEUP_CAPTURED');
await browser.close();
