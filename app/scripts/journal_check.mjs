// Kisah Keningau journal + staff moments browser check.
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({
  headless: true, executablePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };

await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await page.click('#intro-community-btn');
await page.waitForSelector('#community[open]');
const boardBefore = await page.evaluate(() => window.__OFFICE__?.scene?.upgradeVisuals?.communityLevel ?? -1);
check(boardBefore === 0, `community board should start hidden (level ${boardBefore})`);

const before = await page.evaluate(() => document.querySelector('#community [data-journal]')?.textContent?.trim() ?? '');
check(/0 \/ 20/.test(before), `journal count should start at 0/20: ${before}`);
await page.click('#community [data-journal]');
const journal = await page.evaluate(() => ({
  groups: document.querySelectorAll('#community .jr-group').length,
  cards: document.querySelectorAll('#community .jr-card').length,
  locked: document.querySelectorAll('#community .jr-locked').length,
  overflow: document.documentElement.scrollWidth - innerWidth,
}));
check(journal.groups === 5, `expected 5 pillars, got ${journal.groups}`);
check(journal.cards === 20 && journal.locked === 20, `expected 20 locked cards, got ${journal.cards}/${journal.locked}`);
check(journal.overflow <= 0, `horizontal overflow ${journal.overflow}`);
await page.click('#community [data-back]');

// Day 6 practice: correct listen + action answers complete the story and collect card #0.
await page.click('#community [data-day="6"]');
await page.click('#community [data-go]');
await page.click('#community [data-answer="listen"]');
await page.waitForTimeout(80);
await page.click('#community [data-answer="act"]');
await page.waitForTimeout(120);
const result = await page.evaluate(() => ({
  hint: [...document.querySelectorAll('#community .pc-hint')].map((e) => e.textContent.trim()).join(' | '),
  stored: localStorage.getItem('perkeso-keningau.journal.v1'),
  board: window.__OFFICE__?.scene?.upgradeVisuals?.communityLevel ?? -1,
}));
check(/Kad kisah baharu dikumpul · 1 \/ 20/.test(result.hint), `missing new-card hint: ${result.hint}`);
check(result.stored === '{"heard":[0]}', `unexpected journal storage: ${result.stored}`);
check(result.board === 1, `community board should light level 1 after first card (got ${result.board})`);
await page.click('#community [data-home]');
const after = await page.evaluate(() => document.querySelector('#community [data-journal]')?.textContent?.trim() ?? '');
check(/1 \/ 20/.test(after), `journal count should be 1/20: ${after}`);
await page.click('#community [data-journal]');
const unlocked = await page.evaluate(() => ({
  cards: document.querySelectorAll('#community .jr-card').length,
  locked: document.querySelectorAll('#community .jr-locked').length,
  title: document.querySelector('#community .jr-card:not(.jr-locked) b')?.textContent ?? '',
}));
check(unlocked.cards === 20 && unlocked.locked === 19 && /Dua fail serupa/.test(unlocked.title), `journal unlocked card wrong: ${JSON.stringify(unlocked)}`);
await page.click('#community [data-close]');

// Staff moment appears in the Hub team page when a worker has XP or a repeated bond.
await page.evaluate(() => {
  try {
    localStorage.setItem('keningau-community-v2', JSON.stringify({ staff: { staff_diana: { xp: 100, bonds: {} }, staff_farhan: { xp: 0, bonds: { staff_johan: 2 } } } }));
  } catch { /* ignore */ }
});
await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
await page.click('#intro-community-btn');
await page.waitForSelector('#community[open]');
await page.click('#community [data-team]');
const moments = await page.evaluate(() => [...document.querySelectorAll('#community .staff-moment')].map((e) => e.textContent.trim().slice(0, 40)));
check(moments.length === 2, `expected 2 staff moments, got ${moments.length}`);
check(moments.some((m) => /Diana/.test(m)) && moments.some((m) => /Farhan/.test(m)), `staff moments missing: ${moments.join(' | ')}`);
check(errors.length === 0, `page errors: ${errors.slice(0, 3).join(' | ')}`);

console.log(JSON.stringify({ ok: problems.length === 0, journal, result, unlocked, moments, problems }));
await browser.close();
if (problems.length) process.exit(1);
