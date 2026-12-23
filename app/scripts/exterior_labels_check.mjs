// Regression check for the owner-reported issues:
// 1) every one of the 17 staff keeps a visible role + grade label above the head (stacked, never hidden)
// 2) Hub team list shows position (jawatan) + unit + grade
// 3) outside atmosphere: passers-by walk on the exterior path / porch
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({
  headless: true, executablePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };

// 1 + 3) labels and exterior atmosphere
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${base}?tab=explore&view=exterior&panel=0&autoplay=0&labels=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
  await page.waitForTimeout(2600);
  const data = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.scene-label-staff')];
    const visible = els.filter((e) => e.style.opacity === '1' && e.offsetParent !== null);
    const rects = visible.map((e) => e.getBoundingClientRect());
    let overlaps = 0;
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j];
      if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) overlaps++;
    }
    return {
      totalLabels: els.length,
      visibleLabels: visible.length,
      overlaps,
      sample: visible.slice(0, 3).map((e) => e.innerText.replace(/\n/g, ' | ')),
      ambient: (window.__OFFICE__?.scene?.customerSystem?.ambientWalkers ?? []).map((w) => ({ x: +w.container.position.x.toFixed(2), z: +w.container.position.z.toFixed(2) })),
    };
  });
  check(data.totalLabels === 17, `expected 17 staff label nodes, got ${data.totalLabels}`);
  check(data.visibleLabels === 17, `expected all 17 labels visible, got ${data.visibleLabels}`);
  check(data.overlaps === 0, `staff labels overlap: ${data.overlaps}`);
  check(data.sample.every((s) => /G\d+/.test(s) && /\|/.test(s)), `label text missing grade/role: ${data.sample.join(' ; ')}`);
  check(data.ambient.length >= 5, `expected at least 5 outside walkers (flow routes), got ${data.ambient.length}`);
  check(data.ambient.every((w) => w.z > 10), `walkers should be outside the entrance: ${JSON.stringify(data.ambient)}`);
  check(errors.length === 0, `page errors: ${errors.slice(0, 3).join(' | ')}`);
  console.log('labels', JSON.stringify({ visible: data.visibleLabels, overlaps: data.overlaps, ambient: data.ambient }));
  await page.screenshot({ path: '../renders/qa/verify_exterior_labels.png' });
  await page.close();
}

// 2) hub team shows jawatan + unit + grade
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(`${base}?intro=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
  await page.click('#intro-community-btn');
  await page.waitForSelector('#community[open]');
  await page.evaluate(() => document.querySelector('#community [data-team]')?.click());
  await page.waitForTimeout(300);
  const team = await page.evaluate(() => [...document.querySelectorAll('#community .pc-chapter')].slice(0, 3).map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
  check(team.length === 3 && /Diana · Pengurus · Pengurusan · G22/.test(team[0]), `Diana team entry missing role/unit/grade: ${team[0]}`);
  check(/Adrian · Ketua Unit Penguatkuasaan · Penguatkuasaan · G20KUP/.test(team[1] ?? ''), `Adrian team entry missing role/unit/grade: ${team[1]}`);
  console.log('team', JSON.stringify(team.map((t) => t.slice(0, 70))));
  await page.close();
}

console.log(JSON.stringify({ ok: problems.length === 0, problems }));
await browser.close();
if (problems.length) process.exit(1);
