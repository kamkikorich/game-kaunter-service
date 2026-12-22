// Run against npm run dev. USE_GPU=1 enables hardware ANGLE where available.
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../renders/qa/', import.meta.url));
mkdirSync(dir, { recursive: true });
const report = { result: 'FAIL', scenarios: [] };
const save = () => writeFileSync(dir + 'qms_check.json', JSON.stringify(report, null, 2));
save();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
  args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage',
    ...(process.env.USE_GPU === '1' ? ['--enable-gpu', '--use-angle=gl'] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kuching', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:4173/');
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 120000 });
  const shot = name => page.screenshot({ path: dir + 'qms_' + name + '.png', scale: 'css' });
  const snap = () => page.evaluate(() => window.__OFFICE__.getSnapshot());
  const issue = () => page.waitForSelector('#qms-case', {timeout: 18000});
  const resize = async (width, height) => {
    await page.setViewportSize({width, height});
    await page.waitForTimeout(320);
    assert(await page.locator('.qms-actions button').evaluateAll(buttons => buttons.length === 2 && buttons.every(b => {
      const r = b.getBoundingClientRect();
      return r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
        document.elementFromPoint(r.x+r.width/2, r.y+r.height/2) === b;
    })));
    await shot('case_' + width);
  };
  await page.tap('#intro-fullscreen');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.tap('#intro-shift-choice');
  await page.waitForSelector('#qms-board');
  assert.equal(await page.textContent('#qms-next'), 'A-003');
  await shot('board');
  await issue();
  const first = await snap();
  const visitor = first.incident.visitorId;
  assert(first.stats.angryWaiting > 0);
  assert.equal(first.tickets.find(t => t.id === visitor).number, '');
  assert(first.counters.every(c => c.ticketId !== visitor));
  await resize(390,844);
  await resize(568,320);
  await resize(320,568);
  await page.tap('[data-action="wait"]');
  await page.waitForSelector('[data-action="wait"]:disabled');
  assert.equal((await snap()).qms.mistakes, 1);
  await shot('object');
  await page.tap('[data-action="guide"]');
  await page.waitForSelector('#qms-reply');
  const after = await snap();
  assert.equal(after.stats.angryWaiting, 0);
  assert.equal(after.qms.helped, 1);
  await page.waitForTimeout(280);
  await shot('thanks');
  report.scenarios.push({visitor, angry:first.stats.angryWaiting, after:after.stats.angryWaiting});
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(() => window.__OFFICE__.setSpeed(2));
  // Verify actual 3D motion back to a kiosk before issuance, not just the HUD text.
  await page.waitForFunction(id => {
    const api = window.__OFFICE__;
    const pos = api.scene.customerSystem.getActorWorldPosition(id);
    return pos && api.scene.navPlan.kioskStands.some(k => Math.hypot(pos.x-k.x, pos.z-k.z) < 0.2) &&
      api.getSnapshot().tickets.find(t => t.id === id)?.number === '';
  }, visitor, { timeout: 7000 });
  report.reachedKioskUnnumbered = true;
  await page.waitForFunction(id => !!window.__OFFICE__.getSnapshot().tickets.find(t => t.id === id)?.number, visitor);
  const numbered = (await snap()).tickets.find(t => t.id === visitor);
  await page.waitForFunction(number => document.getElementById('qms-reply').textContent.includes(number), numbered.number);
  await page.waitForTimeout(300);
  await shot('issued');
  assert(numbered.waitingSince >= after.time + 7.6);
  await page.evaluate(() => window.__OFFICE__.setSpeed(4));
  await issue();
  await page.evaluate(() => window.__OFFICE__.setSpeed(1));
  const second = (await snap()).incident;
  assert.equal(second.kind, 'officer');
  await page.waitForTimeout(300);
  await shot('officer');
  await page.tap('[data-action="bypass"]');
  await page.waitForSelector('[data-action="bypass"]:disabled');
  assert((await snap()).counters.every(c => c.ticketId !== second.visitorId));
  await page.tap('[data-action="refer"]');
  const resolved = await snap();
  assert.equal(resolved.qms.helped, 2);
  assert(resolved.tickets.find(t => t.id === second.visitorId).officerNote);
  await page.evaluate(() => window.__OFFICE__.setSpeed(4));
  await page.waitForFunction(id => window.__OFFICE__.sim.getEvents(120).some(e => e.type === 'called' && e.ticketId === id), visitor, {timeout:18000});
  const events = await page.evaluate(() => window.__OFFICE__.sim.getEvents(120));
  const call = events.find(e => e.type === 'called' && e.ticketId === visitor);
  assert.equal(call.ticketNumber, numbered.number);
  assert(call.time >= numbered.waitingSince);
  report.scenarios.push({ number:numbered.number, issued:numbered.waitingSince, called:call.time, counter:call.counterId, ...resolved.qms });
  assert.deepEqual(errors, []);
  report.result = 'PASS';
  save();
  console.log('QMS_RESULT', report);
} finally {
  await browser.close();
}
