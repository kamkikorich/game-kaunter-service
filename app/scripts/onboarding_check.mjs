// Validates the first-run full-screen welcome splash, slide-over menu, and help overlay.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const QA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'qa');
mkdirSync(QA_DIR, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => errors.push('pageerror: ' + String(e)));
page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });
await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach(e => e.remove()));
await page.waitForTimeout(600);
const introBefore = await page.evaluate(() => ({
  introVisible: !document.getElementById('intro').hidden,
  helpVisible: !document.getElementById('help').hidden,
  paused: window.__OFFICE__.getStats().paused,
  focused: document.activeElement?.id,
  tab: window.__OFFICE__.getStats().tab,
  panelCollapsed: document.querySelector('.panel').classList.contains('is-collapsed'),
  tabs: document.querySelectorAll('.tab').length,
}));
await page.screenshot({ path: join(QA_DIR, 'onboarding.png') });
await page.click('#intro-queue-choice');
await page.waitForTimeout(350);
const afterQueue = await page.evaluate(() => ({
  introVisible: !document.getElementById('intro').hidden,
  paused: window.__OFFICE__.getStats().paused,
  tab: window.__OFFICE__.getStats().tab,
  panelCollapsed: document.querySelector('.panel').classList.contains('is-collapsed'),
  dockQueueVisible: !document.getElementById('dock-queue').hidden,
}));
await page.waitForTimeout(700);
const simMoves = await page.evaluate(() => window.__OFFICE__.getSnapshot().time > 0);
// Open menu drawer -> Help overlay via ? button
await page.click('#hud-btn-menu');
await page.waitForTimeout(200);
await page.click('#btn-help');
await page.waitForTimeout(300);
const helpOpen = await page.evaluate(() => ({
  helpVisible: !document.getElementById('help').hidden,
  focusedInside: document.getElementById('help').contains(document.activeElement),
}));
await page.screenshot({ path: join(QA_DIR, 'help.png') });
await page.keyboard.press('Escape');
const afterEsc = await page.evaluate(() => ({
  helpVisible: !document.getElementById('help').hidden,
  panelCollapsed: document.querySelector('.panel').classList.contains('is-collapsed'),
}));
await page.keyboard.press('?');
await page.waitForTimeout(150);
const helpViaKey = await page.evaluate(() => !document.getElementById('help').hidden);
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');
const panelAfterEscape = await page.evaluate(() => document.querySelector('.panel').classList.contains('is-collapsed'));
console.log(JSON.stringify({ introBefore, afterQueue, simMoves, helpOpen, afterEsc, helpViaKey, panelAfterEscape, errors }, null, 1));
const ok = introBefore.introVisible && introBefore.paused && introBefore.focused === 'intro-shift-choice' && introBefore.tab === 'explore' && introBefore.panelCollapsed && introBefore.tabs === 4
  && !afterQueue.introVisible && !afterQueue.paused && afterQueue.tab === 'queue' && afterQueue.panelCollapsed && afterQueue.dockQueueVisible && simMoves
  && helpOpen.helpVisible && helpOpen.focusedInside && !afterEsc.helpVisible && !afterEsc.panelCollapsed && helpViaKey && panelAfterEscape && errors.length === 0;
console.log('ONBOARDING_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
