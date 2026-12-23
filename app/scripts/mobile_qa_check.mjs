// Mobile viewport QA — checks overflow and touch targets for intro + community hub + inspection map
// at small portrait, Reno-11-class portrait and short landscape sizes. Requires 127.0.0.1:4173.
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
const sizes = [[320, 568], [390, 844], [568, 320]];
const rows = [];
const problems = [];

for (const [w, h] of sizes) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
  await page.waitForTimeout(300);

  const intro = await page.evaluate(() => {
    const b = document.getElementById('intro-community-btn').getBoundingClientRect();
    return { overflowX: document.documentElement.scrollWidth - innerWidth, btn: [Math.round(b.width), Math.round(b.height)] };
  });
  await page.evaluate(() => document.getElementById('intro-community-btn').click());
  await page.waitForSelector('#community[open]');
  const hub = await page.evaluate(() => {
    const d = document.getElementById('community');
    const dlg = d.getBoundingClientRect();
    const small = [...d.querySelectorAll('button')].filter((b) => b.offsetParent)
      .map((b) => { const r = b.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); });
    const s = d.querySelector('.pc-scroll');
    return { overflowX: document.documentElement.scrollWidth - innerWidth, dialog: [Math.round(dlg.width), Math.round(dlg.height)], scrollable: s.scrollHeight > s.clientHeight, minBtn: Math.min(...small) };
  });
  await page.evaluate(() => document.querySelector('#community [data-day="11"]').click());
  await page.waitForSelector('#community .insp [data-site]');
  const insp = await page.evaluate(() => {
    const d = document.getElementById('community');
    const small = [...d.querySelectorAll('button')].filter((b) => b.offsetParent)
      .map((b) => { const r = b.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); });
    return { overflowX: document.documentElement.scrollWidth - innerWidth, minBtn: Math.min(...small), stage: d.querySelector('.insp')?.dataset.stage };
  });

  const row = { size: `${w}x${h}`, intro, hub, insp, errors: errors.length };
  rows.push(row);
  if (intro.overflowX > 0 || hub.overflowX > 0 || insp.overflowX > 0) problems.push(`${row.size}: horizontal overflow`);
  if (intro.btn[1] < 44 || hub.minBtn < 44 || insp.minBtn < 44) problems.push(`${row.size}: touch target below 44px`);
  if (intro.btn[0] > w || hub.dialog[0] > w || hub.dialog[1] > h) problems.push(`${row.size}: dialog exceeds viewport`);
  if (hub.dialog[0] < w || hub.dialog[1] < h) problems.push(`${row.size}: hub does not fill the mobile viewport`);
  if (errors.length) problems.push(`${row.size}: page errors`);
  await page.screenshot({ path: `../renders/qa/mobile_qa_${w}x${h}_insp.png` });
  await page.close();
}

console.log(JSON.stringify({ ok: problems.length === 0, rows, problems }));
await browser.close();
if (problems.length) process.exit(1);
