// Validates mobile portrait (390x844) and landscape (844x390) layouts, bottom sheet, touch targets, and tutorial bounds.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const QA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'qa');
mkdirSync(QA_DIR, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const chromePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';

const browser = await chromium.launch({
  headless: true,
  executablePath: chromePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});

const errors = [];
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
});
const page = await context.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });

await page.addInitScript(() => {
  try { localStorage.setItem('perkeso-sim-tutorial-v1', '1'); } catch {}
});

await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true || window.__OFFICE__?.error, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await page.waitForTimeout(450);

const intro = await page.evaluate(() => ({
  visible: !document.getElementById('intro').hidden,
  missionCount: document.querySelectorAll('.intro-mission').length,
  overflowX: document.documentElement.scrollWidth > window.innerWidth,
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_intro.png') });

await page.click('#intro-shift-choice');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
await page.waitForTimeout(1200);

const shiftPortrait = await page.evaluate(() => {
  const bar = document.getElementById('mobile-shift-bar');
  const barStyle = bar ? getComputedStyle(bar) : null;
  const counterCards = [...document.querySelectorAll('.shift-counter')];
  const select = document.querySelector('.shift-replace .select');
  const pauseBtn = document.getElementById('shift-pause');
  const reliefBtn = document.querySelector('[data-field="relief-button"]');
  const sheetBtn = document.getElementById('btn-sheet-toggle');
  const hudChips = [...document.querySelectorAll('.shift-hud-chip')].map((c) => {
    const r = c.getBoundingClientRect();
    return { id: c.dataset.hudCounter, opacity: getComputedStyle(c).opacity, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
  });
  return {
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    mobileBarVisible: barStyle ? barStyle.display !== 'none' : false,
    counterCardWidths: counterCards.map((c) => Math.round(c.getBoundingClientRect().width)),
    selectFontSize: select ? parseFloat(getComputedStyle(select).fontSize) : 0,
    pauseHeight: pauseBtn ? Math.round(pauseBtn.getBoundingClientRect().height) : 0,
    reliefHeight: reliefBtn ? Math.round(reliefBtn.getBoundingClientRect().height) : 0,
    sheetBtnHeight: sheetBtn ? Math.round(sheetBtn.getBoundingClientRect().height) : 0,
    hudChips,
  };
});
await page.screenshot({ path: join(QA_DIR, 'mobile_shift.png') });

// Test bottom sheet expand, minimize, reopen.
await page.click('#btn-sheet-toggle');
await page.waitForTimeout(350);
const expanded = await page.evaluate(() => document.querySelector('.panel').classList.contains('is-expanded'));

await page.click('#btn-panel-collapse');
await page.waitForTimeout(350);
const collapsed = await page.evaluate(() => ({
  panelCollapsed: document.querySelector('.panel').classList.contains('is-collapsed'),
  fabVisible: !document.getElementById('btn-panel-open').hidden,
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_shift_collapsed.png') });

await page.click('#btn-panel-open');
await page.waitForTimeout(350);
const reopened = await page.evaluate(() => ({
  panelCollapsed: document.querySelector('.panel').classList.contains('is-collapsed'),
  fabHidden: document.getElementById('btn-panel-open').hidden,
}));

// Check overflow on other tabs.
const tabOverflow = {};
for (const tab of ['explore', 'queue', 'cast', 'shift']) {
  await page.click(`#tab-btn-${tab}`);
  await page.waitForTimeout(150);
  tabOverflow[tab] = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
}

// Replay tutorial and verify tip stays inside viewport.
await page.click('#shift-replay-tutorial');
await page.waitForTimeout(450);
const tutorial = await page.evaluate(() => {
  const tip = document.querySelector('.coach-tip');
  if (!tip) return { visible: false };
  const r = tip.getBoundingClientRect();
  return {
    visible: true,
    left: Math.round(r.left),
    right: Math.round(r.right),
    withinWidth: r.left >= 0 && r.right <= window.innerWidth + 1,
  };
});
await page.click('.coach-skip');
await page.waitForTimeout(200);

// Landscape phone check (844x390).
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(500);
const landscape = await page.evaluate(() => {
  const panel = document.querySelector('.panel');
  const r = panel.getBoundingClientRect();
  return {
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    panelRightSide: r.left > window.innerWidth * 0.45,
    panelWidth: Math.round(r.width),
  };
});
await page.screenshot({ path: join(QA_DIR, 'mobile_landscape.png') });

// Portrait lobby_flow camera & Hiver moment card check.
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.click('[data-shift-cam="lobby_flow"]');
await page.waitForTimeout(1300);
await page.evaluate(() => {
  window.__OFFICE__.step(6);
  window.__OFFICE__.settle(2.5);
});
await page.waitForTimeout(250);
const lobbyFlow = await page.evaluate(() => ({
  view: window.__OFFICE__.getStats().view,
  customers: window.__OFFICE__.getStats().customerActors,
  overflowX: document.documentElement.scrollWidth > window.innerWidth,
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_lobby_flow.png') });

// Advance to t=23s so m_heard HEARD Hot Seat decision card opens on portrait mobile.
await page.evaluate(() => {
  let guard = 0;
  while ((window.__OFFICE__.getShiftState()?.elapsedSeconds ?? 0) < 23 && guard < 12) {
    window.__OFFICE__.step(2);
    guard += 1;
  }
});
await page.waitForTimeout(300);
const momentShown = await page.evaluate(() => {
  const card = document.getElementById('shift-moment');
  const r = card ? card.getBoundingClientRect() : null;
  return {
    visible: card ? !card.hidden : false,
    momentId: card?.dataset.momentId ?? '',
    optionCount: document.querySelectorAll('[data-moment-option]').length,
    withinWidth: r ? (r.left >= 0 && r.right <= window.innerWidth + 1 && r.width >= 300) : false,
    width: r ? Math.round(r.width) : 0,
  };
});
await page.screenshot({ path: join(QA_DIR, 'mobile_moment_card.png') });
let momentResolved = { ok: false };
if (momentShown.visible) {
  await page.click('[data-moment-option="heard_best"]');
  await page.waitForTimeout(250);
  momentResolved = await page.evaluate(() => ({
    ok: document.getElementById('shift-moment').hidden && !document.getElementById('shift-moment-toast').hidden,
    momentsBest: window.__OFFICE__.getShiftState()?.momentsBest ?? 0,
    toastText: document.getElementById('shift-moment-toast')?.textContent ?? '',
  }));
}

// Desktop lobby_flow + arcade HUD + FX popup capture for visual QA (1440x900).
const deskPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await deskPage.addInitScript(() => {
  try { localStorage.setItem('perkeso-sim-tutorial-v1', '1'); } catch {}
});
await deskPage.goto(base + '?tab=shift&autoplay=0&quality=high', { waitUntil: 'domcontentloaded' });
await deskPage.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await deskPage.evaluate(() => {
  document.querySelectorAll('#loading').forEach((e) => e.remove());
  window.__OFFICE__.startShift();
  window.__OFFICE__.setView('lobby_flow', { instant: true });
  window.__OFFICE__.step(6);
  window.__OFFICE__.settle(2.5);
});
await deskPage.waitForTimeout(400);
const desktopHud = await deskPage.evaluate(() => {
  const brand = document.querySelector('.brand')?.getBoundingClientRect();
  const arcade = document.getElementById('arcade-hud')?.getBoundingClientRect();
  const mc = document.getElementById('mission-checklist')?.getBoundingClientRect();
  const panel = document.querySelector('.panel')?.getBoundingClientRect();
  const overlap = (a, b) => a && b ? !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom) : false;
  return {
    arcadeVisible: Boolean(arcade && arcade.width > 0 && arcade.height > 0),
    mcVisible: Boolean(mc && mc.width > 0 && mc.height > 0),
    arcadeHitsBrand: overlap(arcade, brand),
    arcadeHitsPanel: overlap(arcade, panel),
    mcHitsBrand: overlap(mc, brand),
  };
});
await deskPage.screenshot({ path: join(QA_DIR, 'desktop_lobby_flow.png') });

await deskPage.evaluate(() => {
  let guard = 0;
  while ((window.__OFFICE__.getShiftState()?.elapsedSeconds ?? 0) < 23 && guard < 12) {
    window.__OFFICE__.step(2);
    guard += 1;
  }
});
await deskPage.waitForTimeout(250);
const deskMomentVisible = await deskPage.evaluate(() => !document.getElementById('shift-moment').hidden);
if (deskMomentVisible) {
  await deskPage.click('[data-moment-option="heard_best"]');
  await deskPage.waitForTimeout(220);
}
await deskPage.screenshot({ path: join(QA_DIR, 'desktop_arcade_juice.png') });
await deskPage.close();

console.log(JSON.stringify({ intro, shiftPortrait, expanded, collapsed, reopened, tabOverflow, tutorial, landscape, lobbyFlow, momentShown, momentResolved, desktopHud, deskMomentVisible, errors }, null, 2));

const ok = intro.visible && intro.missionCount === 3 && !intro.overflowX
  && !shiftPortrait.overflowX
  && shiftPortrait.mobileBarVisible
  && shiftPortrait.counterCardWidths.every((w) => w > 280)
  && shiftPortrait.selectFontSize >= 16
  && shiftPortrait.pauseHeight >= 40
  && shiftPortrait.reliefHeight >= 40
  && shiftPortrait.sheetBtnHeight >= 36
  && expanded
  && collapsed.panelCollapsed && collapsed.fabVisible
  && !reopened.panelCollapsed && reopened.fabHidden
  && Object.values(tabOverflow).every((v) => !v)
  && tutorial.visible && tutorial.withinWidth
  && !landscape.overflowX && landscape.panelRightSide
  && lobbyFlow.view === 'lobby_flow' && lobbyFlow.customers > 0 && !lobbyFlow.overflowX
  && momentShown.visible && momentShown.optionCount === 3 && momentShown.withinWidth
  && momentResolved.ok && momentResolved.momentsBest === 1
  && desktopHud.arcadeVisible && desktopHud.mcVisible
  && !desktopHud.arcadeHitsBrand && !desktopHud.arcadeHitsPanel && !desktopHud.mcHitsBrand
  && errors.length === 0;

console.log('MOBILE_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
