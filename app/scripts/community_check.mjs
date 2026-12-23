// Community hub (Protect the Community) wiring check — requires the preview/dev server on 127.0.0.1:4173.
// Opens the hub from the title screen, walks the field guide, team roster, a practice dialogue
// and an employer-inspection departure (which must move the named inspector to the gate route).
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });

const fail = (msg) => { throw new Error(msg); };
const assert = (cond, msg) => { if (!cond) fail(msg); };

await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));

assert(await page.locator('#intro-community-btn').isVisible(), 'community button not visible on title screen');
await page.click('#intro-community-btn');
await page.waitForSelector('#community[open]', { timeout: 10000 });

const home = await page.evaluate(() => ({
  title: document.querySelector('#community h2')?.textContent ?? '',
  days: document.querySelectorAll('#community [data-day]').length,
  chapters: document.querySelectorAll('#community .pc-chapter').length,
  overflowX: document.documentElement.scrollWidth - innerWidth,
}));
assert(home.title.includes('Protect the'), 'hub title missing');
assert(home.days >= 25, `expected 25 day buttons, got ${home.days}`);
assert(home.overflowX <= 0, `horizontal overflow ${home.overflowX}px`);

await page.click('#community [data-team]');
assert((await page.locator('#community .pc-chapter').count()) === 17, 'roster should show 17 staff');
await page.click('#community [data-back]');
await page.click('#community [data-guide]');
assert((await page.locator('#community details').count()) >= 16, 'field guide should list knowledge records');
await page.click('#community [data-back]');

// Day 6 is a practice briefing (not an inspection day): dialogue FSM listen -> action -> done.
await page.click('#community [data-day="6"]');
assert(await page.locator('#community [data-go]').isEnabled(), 'briefing start button disabled');
await page.click('#community [data-go]');
for (let i = 0; i < 4; i++) {
  if (!(await page.locator('#community [data-answer]').count())) break;
  await page.click('#community [data-answer]');
  await page.waitForTimeout(100);
}
const result = await page.evaluate(() => ({
  heading: document.querySelector('#community h2')?.textContent ?? '',
  hasHome: !!document.querySelector('#community [data-home]'),
}));
assert(/Misi selesai|Cuba lagi/.test(result.heading), `unexpected result heading: ${result.heading}`);
assert(result.hasHome, 'result screen missing home button');
await page.click('#community [data-home]');

// Day 11 opens the inspection map; sending officer Johan must trigger the 3D field trip.
await page.click('#community [data-day="11"]');
await page.waitForSelector('#community .insp [data-site]');
assert((await page.locator('#community .insp [data-site]').count()) === 8, 'inspection map should show 8 premises');
await page.click('#community [data-site="0"]');
await page.click('#community [data-staff="staff_johan"]');
await page.click('#community [data-inspect="depart"]');
await page.waitForTimeout(150);
const trip = await page.evaluate(() => ({
  activity: window.__OFFICE__.scene.staffSystem.actors.find((a) => a.member.id === 'staff_johan')?.activity ?? null,
  heading: document.querySelector('#community .insp h3')?.textContent ?? '',
}));
assert(trip.activity === 'inspection', `inspector not travelling (activity=${trip.activity})`);
assert(trip.heading.length > 0, 'inspection meeting heading missing');

await page.click('#community [data-close]');
assert(await page.evaluate(() => document.querySelector('#community').open) === false, 'dialog did not close');

// Reopen: day 16 is a public outreach day with the extra routing stage.
await page.click('#intro-community-btn');
await page.waitForSelector('#community[open]');
await page.click('#community [data-day="16"]');
await page.click('#community [data-go]');
await page.click('#community [data-answer="listen"]');
await page.waitForTimeout(120);
const route = await page.evaluate(() => ({
  heading: document.querySelector('#community h3')?.textContent ?? '',
  choices: document.querySelectorAll('#community [data-answer]').length,
}));
assert(route.heading.includes('Topik') || route.heading.includes('topic'), `route stage missing: ${route.heading}`);
assert(route.choices >= 3, `expected topic choices, got ${route.choices}`);
for (let i = 0; i < 4; i++) {
  if (!(await page.locator('#community [data-answer]').count())) break;
  await page.click('#community [data-answer]');
  await page.waitForTimeout(100);
}
const outreach = await page.evaluate(() => document.querySelector('#community h2')?.textContent ?? '');
assert(/Misi selesai|Cuba lagi/.test(outreach), `unexpected outreach result: ${outreach}`);
await page.click('#community [data-close]');
await page.waitForFunction(() => { const d = document.querySelector('#community'); return d && !d.open && d.children.length === 0; }, null, { timeout: 5000 }).catch(() => {});
const closed = await page.evaluate(() => ({ open: document.querySelector('#community').open, children: document.querySelector('#community').children.length }));
assert(!closed.open && closed.children === 0, 'dialog did not close cleanly');
assert(errors.length === 0, `console/page errors: ${errors.slice(0, 3).join(' | ')}`);

console.log(JSON.stringify({ ok: true, days: home.days, chapters: home.chapters, result: result.heading, outreach: outreach, inspector: trip.activity, errors: 0 }));
await browser.close();
