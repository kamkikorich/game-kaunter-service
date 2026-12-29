// Run against a clean game session on a dev, preview or Pages URL.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const dir = process.env.SHOTS || '../renders/qa/readable/latest';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
  args: ['--no-sandbox','--disable-dev-shm-usage','--enable-webgl','--ignore-gpu-blocklist',
    ...(process.env.USE_GPU === '1' ? ['--use-angle=gl','--enable-gpu'] : ['--use-angle=swiftshader','--enable-unsafe-swiftshader'])],
});
const failures = [];
try {
  for (const [width,height] of [[1366,768],[390,844],[844,390],[320,568]]) {
    const mobile = width < 900;
    const page = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile ? 2 : 1});
    page.on('console', m => {
      if (m.type() === 'error' && /WebGL|shader/i.test(m.text())) failures.push(m.text());
    });
    page.on('pageerror', e => failures.push(String(e)));
    const shot = async (name) => {
      await page.waitForTimeout(420);
      await page.screenshot({path:dir+'/'+width+'-'+name+'.png', scale:'css'});
    };
    const check = async (selector) => {
      const ratios = await page.locator(selector).evaluateAll(nodes => {
        const rgb = s => s.match(/[\d.]+/g).map(Number);
        const luminance = color => {
          const [r,g,b] = color.slice(0,3).map(x => x/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
          return .2126*r + .7152*g + .0722*b;
        };
        return nodes.filter(n => n.getClientRects().length && n.textContent.trim()).map(n => {
          const fg = rgb(getComputedStyle(n).color);
          const box = n.getBoundingClientRect();
          if (!n.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
              box.left < -1 || box.right > innerWidth+1) return [n.className || n.id,0];
          let el = n;
          while (el && rgb(getComputedStyle(el).backgroundColor)[3] === 0) el = el.parentElement;
          if (!el) return [n.className || n.id,0];
          const bg = rgb(getComputedStyle(el).backgroundColor);
          // Require an opaque base, since the camera moves behind the UI.
          if ((bg[3] ?? 1) !== 1) return [n.className || n.id,0];
          const alpha = fg[3] ?? 1;
          const a = luminance(bg.map((v,i) => v + (fg[i]-v)*alpha)), b = luminance(bg);
          return [n.className || n.id, +((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)];
        });
      });
      console.log(width, selector, JSON.stringify(ratios));
      if (!ratios.length || ratios.some(([,ratio]) => ratio < 4.5)) failures.push({width, selector, ratios});
    };
    await page.goto(process.env.APP_URL || 'http://127.0.0.1:4173/', {waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__OFFICE__?.ready, null, {timeout:120000});
    await page.waitForTimeout(700);
    await shot('intro');
    const overflow = await page.locator('#intro').evaluate(e=>e.scrollWidth-e.clientWidth);
    if (overflow > 1) failures.push({width,overflow});

    await page.click('#intro-shift-choice');
    await shot('tutorial');
    await check('.coach-tip-body,.coach-skip');
    await page.click('.coach-skip');
    await page.waitForFunction(()=>window.__OFFICE__.getShiftState().elapsedSeconds > .2);
    await shot('play');
    await check('#shift-moment-toast');
    console.log(width,await page.evaluate(()=>{
      const s=window.__OFFICE__.scene;
      return [s.quality, s.renderer.getPixelRatio(), s.renderer.getContext().getContextAttributes().antialias];
    }));
    await page.evaluate(()=>{
      const a = window.__OFFICE__;
      a.setPaused(true);
      for(let i=0; i<36 && !a.getShiftState().activeMoment; i++) a.step(1);
    });
    await page.waitForSelector('.moment-option-label',{timeout:7000});
    await shot('choices');
    if (await page.isVisible('#shift-moment-toast')) failures.push({width,overlap:true});
    const clipped = await page.locator('#shift-moment').evaluate(el => el.scrollHeight > el.clientHeight + 1);
    if (clipped) failures.push({width,clipped});
    await check('.moment-option-label,.moment-option-tag,.moment-title,.moment-prompt');
    await page.evaluate(()=>window.__OFFICE__.step(100));
    await shot('end');
    await page.close();
  }
  assert.deepEqual(failures,[]);
} finally { await browser.close(); }
