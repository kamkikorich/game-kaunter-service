import { chromium } from 'playwright-core';
const browser = await chromium.launch({ headless: true, executablePath: '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:4173/?autoplay=0&panel=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach(e => e.remove()));
const log = (name, value) => console.log(name, JSON.stringify(value));
// tabs by click
await page.getByRole('tab', { name: /Queue demo/ }).click();
log('queue_tab', await page.evaluate(() => ({ active: document.querySelector('.tab.is-active')?.textContent.trim(), paneVisible: !document.getElementById('pane-queue').hidden, timer: document.getElementById('scenario-timer').textContent })));
// scenario select
await page.selectOption('#scenario-select', 'surge');
log('scenario', await page.evaluate(() => ({ id: window.__OFFICE__.getSnapshot().scenarioId, paused: window.__OFFICE__.getStats().paused })));
// pause
await page.click('#btn-play');
log('paused', await page.evaluate(() => ({ paused: window.__OFFICE__.getStats().paused, label: document.getElementById('btn-play-label').textContent })));
// speed 4x
await page.getByRole('button', { name: 'Quadruple speed' }).click();
log('speed', await page.evaluate(() => window.__OFFICE__.getStats().speed));
// step +5
const t0 = await page.evaluate(() => window.__OFFICE__.getSnapshot().time);
await page.click('#btn-step');
const t1 = await page.evaluate(() => window.__OFFICE__.getSnapshot().time);
log('step', { t0, t1 });
// reset
await page.click('#btn-reset');
log('reset', await page.evaluate(() => ({ time: window.__OFFICE__.getSnapshot().time, state: window.__OFFICE__.getSnapshot().counters.map(c => c.phase), label: document.getElementById('btn-play-label').textContent })));
// explore view buttons
await page.getByRole('tab', { name: /Explore/ }).click();
await page.locator('.view-btn[data-view="counters"]').click();
log('view', await page.evaluate(() => ({ view: window.__OFFICE__.getStats().view, hudTitle: document.getElementById('hud-mode-title')?.textContent, activeBtn: document.querySelector('.view-btn.is-active')?.dataset.view })));
// labels toggle with keyboard/space
await page.locator('#toggle-labels').check({ force: true });
log('labels', await page.evaluate(() => ({ labels: window.__OFFICE__.getStats().labels, layerOff: document.getElementById('labels').classList.contains('is-off') })));
// cutaway toggle
await page.locator('#toggle-cutaway').check({ force: true });
log('cutaway', await page.evaluate(() => ({ cutaway: window.__OFFICE__.getStats().cutaway })));
// quality select
await page.selectOption('#quality-select', 'medium');
log('quality', await page.evaluate(() => ({ q: window.__OFFICE__.getStats().scene.quality })));
// top view resets cutaway true
await page.locator('.view-btn[data-view="top"]').click();
log('top', await page.evaluate(() => ({ view: window.__OFFICE__.getStats().view, cutaway: window.__OFFICE__.getStats().cutaway, cut: document.getElementById('toggle-cutaway').checked })));
// cast tab
await page.getByRole('tab', { name: /Cast/ }).click();
log('cast', await page.evaluate(() => ({ rows: document.querySelectorAll('.roster-row').length, summary: document.getElementById('cast-summary').textContent.replace(/\s+/g,' ').trim(), visible: !document.getElementById('pane-cast').hidden })));
// Escape collapses panel
await page.keyboard.press('Escape');
log('collapsed', await page.evaluate(() => document.querySelector('.panel').classList.contains('is-collapsed')));
await page.keyboard.press('Escape');
log('errors', errors.slice(0,5));
await browser.close();
