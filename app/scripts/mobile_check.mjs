// Validates Strada-style full-screen mobile portrait (390x844), landscape (844x390), and desktop (1440x900) UX,
// centered zero-miring camera, FOV clamp, quick-swap popover, drawer toggle, and decision cards.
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

await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true || window.__OFFICE__?.error, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await page.waitForTimeout(450);

const intro = await page.evaluate(() => {
  const cam = window.__OFFICE__.scene.camera;
  const panelCollapsed = document.querySelector('.panel').classList.contains('is-collapsed');
  const canvas = document.querySelector('#scene canvas').getBoundingClientRect();
  const dayPills = document.querySelectorAll('#intro-campaign .day-pill').length;
  return {
    visible: !document.getElementById('intro').hidden,
    panelCollapsed,
    canvasFull: canvas.width >= 389 && canvas.height >= 843,
    camX: Number(cam.position.x.toFixed(3)),
    fov: Number(cam.fov.toFixed(2)),
    dayPills,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  };
});
await page.screenshot({ path: join(QA_DIR, 'mobile_intro.png') });

// Test Daily Challenge toggle & bilingual BM/EN switch on intro
await page.click('#intro-daily-btn');
await page.waitForTimeout(150);
const dailyActive = await page.evaluate(() => window.__OFFICE__.getCampaignState().dailyMode === true && document.getElementById('intro-daily-btn').classList.contains('is-active'));
await page.click('#intro-lang-btn');
await page.waitForTimeout(200);
const langEn = await page.evaluate(() => ({
  htmlLang: document.documentElement.lang,
  playText: document.getElementById('intro-shift-choice')?.textContent ?? '',
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_intro_en.png') });
await page.click('#intro-lang-btn');
await page.click('#intro-daily-btn');
await page.waitForTimeout(150);

// Open Upgrade Shop modal from intro and capture mobile_shop.png
await page.click('#intro-shop-btn');
await page.waitForTimeout(250);
const shopCheck = await page.evaluate(() => ({
  visible: !document.getElementById('shop-modal').hidden,
  upgrades: document.querySelectorAll('#shop-list .shop-item').length,
  careerStats: document.querySelectorAll('#shop-career .career-stat').length,
  hasShareBtn: Boolean(document.getElementById('end-share')),
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_shop.png') });
await page.click('#shop-close');
await page.waitForTimeout(150);

await page.click('#intro-shift-choice');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
await page.waitForTimeout(1000);

const shiftPortrait = await page.evaluate(() => {
  const cam = window.__OFFICE__.scene.camera;
  const panel = document.querySelector('.panel');
  const dock = document.getElementById('game-dock');
  const dockRect = dock.getBoundingClientRect();
  const c1 = document.getElementById('dock-c1').getBoundingClientRect();
  const prio = document.getElementById('dock-priority').getBoundingClientRect();
  const c2 = document.getElementById('dock-c2').getBoundingClientRect();
  return {
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    panelCollapsed: panel.classList.contains('is-collapsed'),
    dockVisible: !document.getElementById('dock-shift-live').hidden,
    dockBottomHeight: Math.round(window.innerHeight - dockRect.top),
    c1Width: Math.round(c1.width),
    prioWidth: Math.round(prio.width),
    c2Width: Math.round(c2.width),
    camX: Number(cam.position.x.toFixed(3)),
    fov: Number(cam.fov.toFixed(2)),
    hudVisible: !document.getElementById('hud-shift-readout').hidden,
    tutorialAutoOpened: Boolean(document.querySelector('.coach-layer')),
  };
});
await page.screenshot({ path: join(QA_DIR, 'mobile_shift.png') });

// Test quick-swap popover & rotation
await page.click('#dock-c1');
await page.waitForTimeout(250);
const swapOpen = await page.evaluate(() => ({
  visible: !document.getElementById('dock-swap-popover').hidden,
  optionCount: document.querySelectorAll('[data-swap-staff]').length,
  traitCount: document.querySelectorAll('#dsp-list .dsp-trait').length,
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_swap.png') });

await page.click('[data-swap-staff]');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.rotationsUsed === 1, null, { timeout: 15000 });
await page.waitForTimeout(350);
const swapClosed = await page.evaluate(() => document.getElementById('dock-swap-popover').hidden);
const speechAfterSwap = await page.evaluate(() => document.querySelectorAll('#speech-layer .speech-bubble').length);
await page.screenshot({ path: join(QA_DIR, 'mobile_speech.png') });

// Test Tap-to-Assist task (spawns around t=10s)
await page.evaluate(() => {
  window.__OFFICE__.setPaused(true);
  let guard = 0;
  while (!window.__OFFICE__.getShiftState()?.activeAssist && guard < 10) {
    window.__OFFICE__.step(2);
    guard += 1;
  }
});
await page.waitForTimeout(300);
const assistBefore = await page.evaluate(() => ({
  hasAssist: Boolean(window.__OFFICE__.getShiftState()?.activeAssist),
  dockState: document.getElementById('dock-priority')?.dataset.state ?? '',
  label: document.querySelector('#dock-priority [data-field="label"]')?.textContent ?? '',
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_assist.png') });
await page.evaluate(() => {
  window.__OFFICE__.setPaused(false);
  document.getElementById('dock-priority')?.click();
});
await page.waitForTimeout(250);
const assistAfter = await page.evaluate(() => ({
  assistsCompleted: window.__OFFICE__.getShiftState()?.assistsCompleted ?? 0,
  cleared: !window.__OFFICE__.getShiftState()?.activeAssist,
}));

// Test Triage guest popover routing
await page.evaluate(() => {
  window.__OFFICE__.setPaused(true);
  let guard = 0;
  while ((window.__OFFICE__.getShiftState()?.waitingGuests?.filter((g) => !g.preferredCounterId)?.length ?? 0) === 0 && guard < 10) {
    window.__OFFICE__.step(2);
    guard += 1;
  }
  window.__OFFICE__.setPaused(false);
  document.getElementById('dock-priority')?.click();
});
await page.waitForTimeout(250);
const triageOpen = await page.evaluate(() => ({
  visible: !document.getElementById('dock-guest-popover').hidden,
  title: document.getElementById('dgp-title')?.textContent ?? '',
}));
await page.screenshot({ path: join(QA_DIR, 'mobile_triage.png') });
let triageRouted = { ok: false };
if (triageOpen.visible) {
  await page.click('#dgp-route-k1');
  await page.waitForTimeout(200);
  triageRouted = await page.evaluate(() => ({
    ok: document.getElementById('dock-guest-popover').hidden,
    routedCount: window.__OFFICE__.getSnapshot().tickets.filter((t) => t.preferredCounterId === 'counter_1').length,
  }));
}

// Test slide-over menu drawer open/close
await page.click('#hud-btn-menu');
await page.waitForTimeout(300);
const drawerOpened = await page.evaluate(() => !document.querySelector('.panel').classList.contains('is-collapsed'));
await page.click('#btn-panel-collapse');
await page.waitForTimeout(300);
const drawerClosed = await page.evaluate(() => document.querySelector('.panel').classList.contains('is-collapsed'));

// Test explore mode on mobile portrait
await page.evaluate(() => window.__OFFICE__.setTab('explore'));
await page.waitForTimeout(450);
await page.screenshot({ path: join(QA_DIR, 'mobile_explore.png') });
const explorePortrait = await page.evaluate(() => ({
  dockVisible: !document.getElementById('dock-explore').hidden,
  overflowX: document.documentElement.scrollWidth > window.innerWidth,
}));

// Landscape phone check (844x390) back in shift mode
await page.evaluate(() => {
  window.__OFFICE__.setTab('shift');
  window.__OFFICE__.setView('shift', { instant: true });
});
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(500);
const landscape = await page.evaluate(() => {
  const cam = window.__OFFICE__.scene.camera;
  return {
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    panelCollapsed: document.querySelector('.panel').classList.contains('is-collapsed'),
    camX: Number(cam.position.x.toFixed(3)),
    fov: Number(cam.fov.toFixed(2)),
  };
});
await page.screenshot({ path: join(QA_DIR, 'mobile_landscape.png') });

// Advance to decision moment on portrait mobile
await page.setViewportSize({ width: 390, height: 844 });
await page.evaluate(() => {
  window.__OFFICE__.setView('shift', { instant: true });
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
    optionCount: document.querySelectorAll('[data-moment-option]').length,
    withinWidth: r ? (r.left >= 0 && r.right <= window.innerWidth + 1 && r.width >= 300) : false,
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
  }));
}

// Advance to Rush Hour (t >= 95s -> <= 25s remaining) and capture mobile_rush.png
await page.evaluate(() => {
  window.__OFFICE__.setPaused(false);
  let guard = 0;
  while ((window.__OFFICE__.getShiftState()?.elapsedSeconds ?? 0) < 95 && guard < 40) {
    window.__OFFICE__.step(2);
    guard += 1;
  }
});
await page.waitForTimeout(350);
const rushActive = await page.evaluate(() => document.body.classList.contains('is-rush'));
await page.screenshot({ path: join(QA_DIR, 'mobile_rush.png') });

// Upgraded 3D office visuals check on mobile portrait
const upgradePage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
upgradePage.on('pageerror', (e) => errors.push('upgrade pageerror: ' + String(e)));
await upgradePage.addInitScript(() => {
  localStorage.setItem('perkeso-keningau.campaign.v1', JSON.stringify({
    coins: 1200,
    unlockedDay: 5,
    dayStars: { day_1: 3 },
    upgrades: { coffee_bar: 3, comfy_seats: 3, fast_kiosk: 3, priority_pro: 2 },
  }));
});
await upgradePage.goto(base + '?tab=shift', { waitUntil: 'domcontentloaded' });
await upgradePage.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await upgradePage.evaluate(() => {
  document.querySelectorAll('#loading').forEach((e) => e.remove());
  window.__OFFICE__.startShift();
  window.__OFFICE__.step(6);
  window.__OFFICE__.settle(2);
});
await upgradePage.waitForTimeout(450);
const upgradesCheck = await upgradePage.evaluate(() => ({
  activeUpgradeVisuals: window.__OFFICE__.getStats().scene.activeUpgradeVisuals,
  drawCalls: window.__OFFICE__.getStats().scene.drawCalls,
}));
await upgradePage.screenshot({ path: join(QA_DIR, 'mobile_upgrades_3d.png') });
await upgradePage.close();

// Desktop full-screen captures (1440x900)
const deskPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
deskPage.on('pageerror', (e) => errors.push('desk pageerror: ' + String(e)));
await deskPage.goto(base + '?quality=high&intro=1', { waitUntil: 'domcontentloaded' });
await deskPage.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await deskPage.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await deskPage.waitForTimeout(450);
await deskPage.screenshot({ path: join(QA_DIR, 'desktop_intro.png') });

await deskPage.click('#intro-shift-choice');
await deskPage.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
await deskPage.evaluate(() => {
  window.__OFFICE__.step(8);
  window.__OFFICE__.settle(2.5);
});
await deskPage.waitForTimeout(400);
const desktopShift = await deskPage.evaluate(() => ({
  panelCollapsed: document.querySelector('.panel').classList.contains('is-collapsed'),
  camX: Number(window.__OFFICE__.scene.camera.position.x.toFixed(3)),
  fov: Number(window.__OFFICE__.scene.camera.fov.toFixed(2)),
  hudVisible: !document.getElementById('hud-shift-readout').hidden,
  dockVisible: !document.getElementById('dock-shift-live').hidden,
}));
await deskPage.screenshot({ path: join(QA_DIR, 'desktop_shift.png') });
await deskPage.close();

console.log(JSON.stringify({ intro, dailyActive, langEn, shopCheck, shiftPortrait, swapOpen, swapClosed, speechAfterSwap, assistBefore, assistAfter, triageOpen, triageRouted, drawerOpened, drawerClosed, explorePortrait, landscape, momentShown, momentResolved, rushActive, upgradesCheck, desktopShift, errors }, null, 2));

const ok = intro.visible && intro.panelCollapsed && intro.canvasFull && intro.dayPills === 5 && dailyActive && langEn.htmlLang === 'en' && langEn.playText.includes('Play Now') && shopCheck.visible && shopCheck.upgrades === 4 && shopCheck.careerStats === 3 && shopCheck.hasShareBtn && !intro.overflowX && Math.abs(intro.camX) < 0.35 && intro.fov <= 68.5
  && !shiftPortrait.overflowX && shiftPortrait.panelCollapsed && shiftPortrait.dockVisible && shiftPortrait.hudVisible && !shiftPortrait.tutorialAutoOpened
  && Math.abs(shiftPortrait.camX) < 0.05 && shiftPortrait.fov <= 68.5
  && shiftPortrait.dockBottomHeight <= 90
  && swapOpen.visible && swapOpen.optionCount > 0 && swapOpen.traitCount === swapOpen.optionCount && swapClosed && speechAfterSwap >= 1
  && assistBefore.hasAssist && assistBefore.dockState === 'assist' && assistAfter.assistsCompleted === 1 && assistAfter.cleared
  && triageOpen.visible && triageRouted.ok && triageRouted.routedCount >= 1
  && drawerOpened && drawerClosed
  && explorePortrait.dockVisible && !explorePortrait.overflowX
  && !landscape.overflowX && landscape.panelCollapsed && Math.abs(landscape.camX) < 0.05 && landscape.fov <= 68.5
  && momentShown.visible && momentShown.optionCount === 3 && momentShown.withinWidth
  && momentResolved.ok && momentResolved.momentsBest === 1 && rushActive
  && upgradesCheck.activeUpgradeVisuals === 4
  && desktopShift.panelCollapsed && Math.abs(desktopShift.camX) < 0.05 && desktopShift.hudVisible && desktopShift.dockVisible
  && errors.length === 0;

console.log('MOBILE_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
