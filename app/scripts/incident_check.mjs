// Browser acceptance for the public build. Use a fresh profile so H1 starts with the paper incident.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const dir = new URL('../../renders/qa/', import.meta.url);
mkdirSync(dir, {recursive:true});
const report = { result: 'FAIL', sizes: [], errors: [], url: process.env.APP_URL || 'http://127.0.0.1:4173/' };
const save = () => writeFileSync(new URL('incident.json', dir), JSON.stringify(report, null, 2));
save();
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
  args: ['--no-sandbox','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage',
    ...(process.env.USE_GPU === '1' ? ['--enable-gpu','--use-angle=gl'] : ['--enable-unsafe-swiftshader','--use-angle=swiftshader'])],
});
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) report.errors.push([r.status(), r.url()]); });
  await page.goto(report.url, { timeout:90000 });
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout:120000 });
  report.bundle = await page.locator('script[type=module]').first().getAttribute('src');
  const shot = name => page.screenshot({path: new URL('incident_' + name + '.png',dir).pathname,scale:'css'});
  const advance = target => page.evaluate(t => {
    const api = window.__OFFICE__;
    while (api.getShiftState().phase === 'running' && api.getShiftState().elapsedSeconds < t - .01) {
      const q = api.getSnapshot().incident;
      if (q) api.respondQms(q.visitorId, q.kind === 'lost' ? 'guide' : 'refer');
      api.step(Math.min(1, t - api.getShiftState().elapsedSeconds));
      api.settle(1);
    }
  }, target);
  const tap = action => page.tap('[data-moment-option="' + action + '"]',{timeout:5000});
  await page.tap('#intro-shift-choice');
  await page.tap('.coach-skip');
  await page.waitForSelector('#take-file');
  await advance(23);
  await shot('complaint');
  await tap('heard_best');
  const observe = async name => {
    await page.waitForTimeout(210);
    await shot(name);
    const data = await page.evaluate(() => {
      const api = window.__OFFICE__, team = api.scene.responseTeam;
      const root = team.active?.container;
      return { phase: team.phase, role: root?.name, pos: root?.position.toArray(),
        phone: api.scene.customerSystem.phone.prop.visible, time: api.getShiftState().elapsedSeconds,
        points: api.getShiftState().liveScore, privacy: !document.getElementById('response-privacy').hidden,
        tickets: api.getSnapshot().tickets.filter(t=>t.state==='waiting').map(t=>t.number) };
    });
    report[name] = data;
    return data;
  };
  const walking = await observe('supervisor_walk');
  assert.equal(walking.role, 'response_supervisor');
  assert.equal(walking.phase, 'coming');
  await advance(26);
  const supervisor = await observe('supervisor');
  assert.equal(supervisor.phase, 'helping');
  assert(Math.abs(supervisor.pos[0]) < Math.abs(walking.pos[0]));
  await advance(33);
  await page.waitForFunction(() => window.__OFFICE__.scene.responseTeam.active === null, null, {timeout:3000});
  await advance(55);
  await page.waitForSelector('[data-incident="papers"]',{ timeout:4000 });
  await shot('papers');
  await tap('cb_poor');
  await page.waitForSelector('[data-incident="fist"]',{timeout:3000});
  await page.waitForTimeout(450);
  for (const [width,height] of [[390,844],[320,568],[568,320]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(250);
    await shot('alert_' + width);
    const ok = await page.locator('#moment-options button').evaluateAll(btns => btns.length === 3 && btns.every(b=>{
      const r = b.getBoundingClientRect();
      return r.height >= 44 && r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
        b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    assert(ok, 'Unreachable choice at width ' + width);
    report.sizes.push([width,height]);
  }
  await tap('alert_best');
  await page.waitForSelector('#shift-moment',{state:'hidden'});
  const approach = await observe('guard_walk');
  assert.equal(approach.role, 'response_guard');
  assert.equal(approach.phase, 'coming');
  await page.evaluate(() => window.__OFFICE__.setPaused(true));
  const paused = await observe('paused');
  await page.waitForTimeout(170);
  assert.deepEqual(await page.evaluate(() => window.__OFFICE__.scene.responseTeam.active.container.position.toArray()), paused.pos);
  await page.evaluate(() => window.__OFFICE__.setPaused(false));
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(() => window.__OFFICE__.step(2.4));
  const arrived = await observe('guard_arrived');
  assert.equal(arrived.phase, 'helping');
  assert(arrived.phone && arrived.privacy);
  assert(Math.abs(arrived.pos[0]) < Math.abs(approach.pos[0]));
  await page.tap('#response-privacy', {timeout:2000});
  const after = await observe('privacy');
  assert(!after.phone && !after.privacy);
  await advance(67);
  await page.waitForFunction(() => window.__OFFICE__.scene.responseTeam.active === null);
  await advance(120);
  await page.waitForFunction(() => window.__OFFICE__.getShiftState().phase === "ended", null, {timeout:4000});
  report.safety = await page.evaluate(()=>window.__OFFICE__.getShiftState().result.safetyReport);
  assert.equal(await page.evaluate(()=>window.__OFFICE__.getShiftState().result.privacyBonus), 25);
  assert.match(report.safety,/Tiada sesiapa/);
  // The next campaign shift changes the incident, even if the day also changes.
  await page.setViewportSize({width:568,height:320});
  await page.reload({timeout:90000});
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout:120000 });
  await page.tap('#intro-shift-choice');
  await page.waitForSelector('#take-file');
  await advance(55);
  await page.waitForSelector('[data-incident="threat"]',{timeout:6000});
  await shot('threat');
  await tap('cb_best');
  await page.waitForSelector('#shift-moment',{state:'hidden'});
  await page.evaluate(() => window.__OFFICE__.step(2.5));
  assert.deepEqual(page.viewportSize(), {width:568,height:320});
  const prevention = await observe('guard_landscape');
  assert.equal(prevention.role, 'response_guard');
  assert.equal(prevention.phase, 'helping');
  assert(await page.isVisible('#response-privacy'));
  await page.tap('#response-privacy', {timeout:2000});
  await page.waitForSelector('#response-witness',{state:'hidden'});
  report.prevented = await page.evaluate(()=>window.__OFFICE__.getShiftState().momentsBest);
  assert.equal(report.prevented, 1);
  assert.deepEqual(report.errors,[]);
  report.result = 'PASS';
} finally {
  save();
  console.log(report);
  await browser.close();
}
