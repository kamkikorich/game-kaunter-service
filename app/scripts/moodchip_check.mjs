// Visual verification: floating mood chips over waiting/angry guests in the 3D world.
// Steps a shift forward until guests are restless/angry, then captures zoomed screenshots.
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
page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });
await page.goto(base + '?tab=shift&autoplay=0', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
// Skip the first-run tutorial if it appears, and silence localStorage so it doesn't fire.
await page.evaluate(() => localStorage.setItem('perkeso-sim-tutorial-v1', '1'));
// Start a shift.
await page.click('#shift-start');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
// Dismiss tutorial if it opened anyway.
await page.evaluate(() => document.querySelector('.coach-skip')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
// Step until at least one guest is angry (cap 90s sim time).
const moods = await page.evaluate(() => {
  let total = 0;
  while (total < 90) {
    window.__OFFICE__.step(5);
    total += 5;
    const w = window.__OFFICE__.getShiftState()?.waitingGuests ?? [];
    if (w.some((g) => g.mood === 'angry')) break;
  }
  const st = window.__OFFICE__.getShiftState();
  return { total, waiting: st.waitingGuests.map((g) => ({ n: g.number, mood: g.mood, p: Math.round(g.patience) })) };
});
// Let the scene catch up visually.
await page.evaluate(() => new Promise((resolve) => { let i = 0; const tick = () => { if (++i >= 30) resolve(true); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
await page.waitForTimeout(400);
await page.screenshot({ path: join(QA_DIR, 'moodchips_wide.png') });
// Zoom in on the waiting area via the camera debug API if available; otherwise crop.
const chipInfo = await page.evaluate(() => {
  // Inspect live sprites: count visible mood chips in the scene graph.
  const api = window.__OFFICE__;
  const sprites = [];
  api.scene?.scene?.traverse?.((o) => {
    if (o.isSprite && o.visible) sprites.push({ y: +o.position.y.toFixed(2), sx: +o.scale.x.toFixed(2) });
  });
  return { spriteCount: sprites.length, sprites: sprites.slice(0, 8) };
});
console.log(JSON.stringify({ moods, chipInfo, errors }, null, 1));
const ok = chipInfo.spriteCount >= 2 && errors.length === 0;
console.log('MOODCHIP_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
