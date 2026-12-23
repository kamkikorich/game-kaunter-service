import { chromium } from 'playwright-core';
const browser = await chromium.launch({ headless: true, executablePath: '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors=[]; page.on('pageerror', e=>errors.push(String(e)));
await page.goto('http://127.0.0.1:4173/?labels=1&autoplay=0&panel=0&quality=high', { waitUntil:'domcontentloaded' });
await page.waitForFunction(()=>window.__OFFICE__?.ready===true, null, {timeout:180000});
await page.evaluate(()=>document.querySelectorAll('#loading').forEach(e=>e.remove()));
await page.waitForTimeout(700);
const info = await page.evaluate(() => {
  const els = [...document.querySelectorAll('.scene-label-staff')];
  const vis = els.filter(e => e.style.opacity === '1');
  const rects = vis.map(e => { const r = e.getBoundingClientRect(); return { t: e.innerText.replace(/\n/g,' | '), x: r.x, y: r.y, w: r.width, h: r.height, lead: e.style.getPropertyValue('--lead') }; });
  let overlaps = 0;
  for (let i=0;i<rects.length;i++) for (let j=i+1;j<rects.length;j++) {
    const a=rects[i], b=rects[j];
    if (a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y) overlaps++;
  }
  return { total: els.length, visible: vis.length, overlaps, leads: rects.map(r=>r.lead), sample: rects.slice(0,6).map(r=>r.t) };
});
console.log(JSON.stringify(info).slice(0,900));
await page.screenshot({ path: '../renders/qa/labels_stacked_1440.png' });
console.log('errors', errors.slice(0,3));
await browser.close();
