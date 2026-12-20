// End-to-end campaign proof using the production build and exact UI/ShiftGame APIs.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'qa');
mkdirSync(out, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  const glbs = [];
  page.on('request', r => { if (/\.glb(?:$|\?)/i.test(r.url())) glbs.push(r.url()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('perkeso-sim-tutorial-v1', '1'));
  await page.goto(base + '?mode=2d&intro=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready || window.__OFFICE__?.error, null, { timeout: 90000 });
  assert.equal(await page.evaluate(() => window.__OFFICE__.error), null);
  await page.evaluate(() => document.querySelector('#loading')?.remove());
  assert.equal(await page.evaluate(() => window.__OFFICE__.scene), null);
  assert.equal(glbs.length, 0);
  await page.screenshot({ path: join(out, 'story-welcome.png'), timeout: 90000 });
  await page.click('#intro-story-choice');
  assert.equal(await page.locator('#story-select').inputValue(), 'first-day');
  assert.match(await page.locator('#story-briefing').innerText(), /Pintu terbuka/);
  assert.match(await page.locator('#shift-difficulty-note').innerText(), /Latihan/);
  await page.screenshot({ path: join(out, 'story-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(out, 'story-mobile.png') });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click('#shift-start');
  const outcome = await page.evaluate(() => {
    const a = window.__OFFICE__;
    a.setPaused(true);
    const first = new Set(), second = new Set();
    for (let ticks = 0; a.getShiftState().phase === 'running' && ticks < 500; ticks++) {
      const st = a.getShiftState();
      for (const c of st.counters) {
        const eligible = (pool, time) => !pool.has(c.id) && c.stamina < 58 && st.elapsedSeconds > time && a.getShiftState().rotationsLeft >= 1;
        if (eligible(first, 15) || eligible(second, 85)) {
          const pool = first.has(c.id) ? second : first;
          const score = o => st.waitingGuests.filter(g => o.expertise.some(cat => g.categoryLabel.toLowerCase().includes(cat))).length * 2
            + (st.staff.find(s => s.id === o.id)?.stamina ?? 0) / 20;
          const best = [...c.options].sort((x,y) => score(y) - score(x))[0];
          if (best && a.rotateShift(c.id,best.id).ok) pool.add(c.id);
        }
      }
      const urgent = st.waitingGuests.filter(g => !g.prioritized && g.patience < 55).sort((x,y) => x.patience-y.patience)[0];
      if (urgent && a.getShiftState().priorityLeft > 0) a.prioritizeShift(urgent.ticketId);
      a.step(1.5);
    }
    return a.getShiftState().result;
  });
  assert.equal(outcome.passed, true);
  assert.match(await page.locator('.story-debrief h4').innerText(), /Misi selesai/);
  assert.match(await page.locator('#story-progress').innerText(), /1 \/ 4 selesai/);
  assert.equal(await page.evaluate(() => localStorage.getItem('perkeso-keningau.service-stories.v1')), '["first-day"]');
  await page.locator('#story-share').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, 'story-result.png') });
  await page.click('#story-share');
  const text = await page.locator('#story-share-output').inputValue();
  assert.match(text, /Pintu terbuka/);
  assert.match(text, /\?tab=shift&mode=2d&story=first-day/);
  await page.click('#story-next');
  assert.equal(await page.locator('#story-select').inputValue(), 'care-for-team');
  await page.goto(base + '?tab=shift&story=community&mode=2d', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready || window.__OFFICE__?.error, null, { timeout: 90000 });
  assert.equal(await page.evaluate(() => window.__OFFICE__.error), null);
  await page.evaluate(() => document.querySelector('#loading')?.remove());
  assert.equal(await page.locator('#story-select').inputValue(), 'community');
  assert.match(await page.locator('#shift-difficulty-note').innerText(), /Puncak/);
  assert.match(await page.locator('#story-progress').innerText(), /1 \/ 4 selesai/);
  await page.click('#shift-start');
  const loss = await page.evaluate(() => {
    const a = window.__OFFICE__; a.setPaused(true); a.step(120); return a.getShiftState().result;
  });
  assert.equal(loss.passed, false);
  assert.match(await page.locator('.story-debrief h4').innerText(), /Misi belum selesai/);
  assert.match(await page.locator('#story-progress').innerText(), /1 \/ 4 selesai/);
  assert.equal(await page.evaluate(() => localStorage.getItem('perkeso-keningau.shift.records.v2')), null);
  await page.locator('#story-select').selectOption('');
  assert.equal(await page.locator('#story-select').inputValue(), '');
  assert.equal(await page.locator('#shift-difficulty [data-difficulty="standard"]').isEnabled(), true);
  await page.setViewportSize({ width:390, height:844 });
  await page.goto(base + '?tab=shift&story=care-for-team', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__OFFICE__?.ready || window.__OFFICE__?.error, null, {timeout:90000});
  assert.equal(await page.evaluate(() => document.body.dataset.mode), '2d');
  assert.equal(glbs.length, 0);
  assert.deepEqual(errors, []);
  console.log('SERVICE_STORIES_RESULT PASS', JSON.stringify({ served:outcome.served, stars:outcome.stars, walkouts:outcome.walkouts, minEnergy:outcome.minCounterEnergy }));
} finally { await browser.close(); }
