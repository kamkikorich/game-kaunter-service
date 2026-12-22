// Checks scenario/tab interplay for the Shift game, live relief cast labels and direct ?tab=shift&difficulty=peak entry.
import { chromium } from 'playwright-core';
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const errors = [];
const newPage = async (url) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
  return page;
};
const page = await newPage(base + '?autoplay=0&tab=queue&scenario=busy&panel=1');
const initial = await page.evaluate(() => ({
  tab: window.__OFFICE__.getStats().tab,
  paused: window.__OFFICE__.getStats().paused,
  scenario: window.__OFFICE__.getSnapshot().scenarioId,
  shift: window.__OFFICE__.getShiftState(),
  select: document.getElementById('scenario-select').value,
}));
await page.click('#tab-btn-shift');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'briefing', null, { timeout: 15000 });
const briefing = await page.evaluate(() => {
  const s = window.__OFFICE__.getShiftState(); const sel = document.getElementById('scenario-select');
  return {
    tab: window.__OFFICE__.getStats().tab, phase: s.phase, paused: window.__OFFICE__.getStats().paused,
    scenario: window.__OFFICE__.getSnapshot().scenarioId, selectValue: sel.value,
    shiftOptionPresent: [...sel.options].some((o) => o.value === 'shift' && o.disabled),
    startVisible: !document.getElementById('shift-start').hidden,
    briefVisible: !document.getElementById('shift-brief').hidden,
    startLabel: document.getElementById('shift-start').textContent,
  };
});
await page.click('#shift-start');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
await page.evaluate(() => window.__OFFICE__.setPaused(true));
const rotation = await page.evaluate(() => window.__OFFICE__.rotateShift('counter_1', 'staff_melissa'));
await page.click('#tab-btn-cast');
const roster = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.roster-row')].map((r) => r.innerText.replace(/\s+/g, ' ').trim());
  return {
    melissa: rows.find((r) => r.includes('Melissa')) ?? null,
    daniel: rows.find((r) => r.includes('Daniel')) ?? null,
    farah: rows.find((r) => r.includes('Farah')) ?? null,
  };
});
await page.click('#tab-btn-queue');
const inQueue = await page.evaluate(() => {
  const sel = document.getElementById('scenario-select');
  return {
    tab: window.__OFFICE__.getStats().tab, scenario: window.__OFFICE__.getSnapshot().scenarioId,
    selectValue: sel.value, selectedText: sel.options[sel.selectedIndex]?.textContent ?? null,
    shiftStillThere: Boolean(window.__OFFICE__.getShiftState()),
    counterNames: [...document.querySelectorAll('.counter-staff')].map((e) => e.textContent),
    playLabel: document.getElementById('btn-play-label').textContent,
  };
});
await page.selectOption('#scenario-select', 'busy');
await page.waitForFunction(() => window.__OFFICE__.getSnapshot().scenarioId === 'busy', null, { timeout: 5000 });
const afterSwitch = await page.evaluate(() => ({
  scenario: window.__OFFICE__.getSnapshot().scenarioId, shift: window.__OFFICE__.getShiftState(),
  staffCounterNames: window.__OFFICE__.scene.staffSystem.actors.filter((a) => a.location.kind === 'counter').map((a) => a.member.name),
  tab: window.__OFFICE__.getStats().tab,
}));
await page.click('#tab-btn-shift');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'briefing', null, { timeout: 15000 });
const reEntered = await page.evaluate(() => ({ tab: window.__OFFICE__.getStats().tab, phase: window.__OFFICE__.getShiftState().phase, paused: window.__OFFICE__.getStats().paused }));
await page.close();
// Direct URL entry
const direct = await newPage(base + '?tab=shift&difficulty=peak&panel=1');
const directState = await direct.evaluate(() => ({
  tab: window.__OFFICE__.getStats().tab, phase: window.__OFFICE__.getShiftState()?.phase ?? null,
  paused: window.__OFFICE__.getStats().paused, introHidden: document.getElementById('intro').hidden,
  startVisible: !document.getElementById('shift-start').hidden,
  targetServed: window.__OFFICE__.getShiftState()?.targetServed ?? null,
  activeDifficulty: document.querySelector('#shift-difficulty .is-active')?.getAttribute('data-difficulty') ?? null,
}));
await direct.close();
console.log(JSON.stringify({ initial, briefing, rotation, roster, inQueue, afterSwitch, reEntered, directState, errors }, null, 1));
const ok = initial.tab === 'queue' && initial.shift === null && initial.scenario === 'busy'
  && briefing.tab === 'shift' && briefing.phase === 'briefing' && briefing.paused && briefing.scenario === 'shift' && briefing.selectValue === 'shift'
  && briefing.shiftOptionPresent && briefing.startVisible && briefing.briefVisible && briefing.startLabel.includes('Mula Syif')
  && rotation.ok && roster.melissa?.includes('Kaunter 1') && roster.melissa?.includes('Officer') && roster.daniel?.includes('Pod B') && roster.daniel?.includes('Desk B1') && roster.farah?.includes('Kaunter 2')
  && inQueue.scenario === 'shift' && inQueue.selectValue === 'shift' && inQueue.selectedText?.includes('Shift Challenge') && inQueue.shiftStillThere
  && inQueue.counterNames[0] === 'Puan Melissa R.' && inQueue.counterNames[1] === 'Puan Farah N.' && inQueue.playLabel === 'Resume'
  && afterSwitch.scenario === 'busy' && afterSwitch.shift === null
  && afterSwitch.staffCounterNames.length === 2 && afterSwitch.staffCounterNames.includes('Encik Daniel M.') && afterSwitch.staffCounterNames.includes('Puan Farah N.')
  && reEntered.tab === 'shift' && reEntered.phase === 'briefing' && reEntered.paused
  && directState.tab === 'shift' && directState.phase === 'briefing' && directState.paused && directState.introHidden && directState.startVisible && directState.targetServed === 10 && directState.activeDifficulty === 'peak'
  && errors.length === 0;
console.log('SHIFT_TABS_RESULT', ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
