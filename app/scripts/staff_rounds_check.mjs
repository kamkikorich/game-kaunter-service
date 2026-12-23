// Render real GLBs at deterministic points in each walk, keeping the camera
// completely independent of staff timing. Use APP_URL for an isolated preview.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const dir = '../renders/qa';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
  args: ['--no-sandbox','--enable-gpu','--use-angle=gl','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
try {
  const page = await browser.newPage({ viewport: { width: 774, height: 480 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto((process.env.APP_URL || 'http://127.0.0.1:4173/') + '?tab=queue&quality=medium&autoplay=0&labels=0');
  await page.waitForFunction(() => window.__OFFICE__?.ready, null, { timeout: 60000 });
  await page.addStyleTag({content:'body *:not(canvas):not(:has(canvas)){display:none!important}'});
  await page.evaluate(() => {
    const api = window.__OFFICE__;
    const system = api.scene.staffSystem;
    api.setPaused(true);
    api.setView('staff', {instant:true});
    window.advance = system.update.bind(system);
    system.update = () => {};
  });
  const capture = async (name, seconds, view, id, expected) => {
    const state = await page.evaluate(({seconds, view, id}) => {
      const api = window.__OFFICE__;
      for (let i=0; i<seconds*20; i++) window.advance(.05);
      api.setView(view, {instant:true});
      if (view === 'entrance') {
        api.scene.camera.position.set(.5, 2.35, 4.5);
        api.scene.controls.target.set(2.1, 1.18, 8);
        api.scene.controls.update();
      }
      const actor = api.scene.staffSystem.actors.find(a => a.member.id===id);
      return {clip:actor.animator.current, pos:actor.container.position.toArray(), visible:actor.container.visible};
    },{seconds,view,id});
    console.log(name,state);
    assert.equal(state.clip, expected);
    assert.equal(state.visible, name!=='away');
    await page.waitForTimeout(200);
    await page.screenshot({path:dir+'/rounds_'+name+'.png'});
  };
  const trip = away => page.evaluate(away => window.__OFFICE__.scene.staffSystem.setFieldTrip('staff_farhan',away),away);
  await capture('briefing',14,'staff','staff_diana','Talk');
  await capture('reply',3.2,'staff','staff_adrian','Talk');
  await capture('break',12,'pantry','staff_linda','Idle');
  await trip(true);
  await capture('gate',9.45,'top','staff_farhan','Walk');
  await capture('departure',4.65,'entrance','staff_farhan','Walk');
  await capture('away',3.65,'top','staff_farhan','Idle');
  await trip(false);
  await capture('return',2.65,'entrance','staff_farhan','Walk');
  await capture('desk',15,'staff','staff_farhan','SitType');
  assert.deepEqual(errors,[]);
  console.log('STAFF_ROUNDS PASS');
} finally {
  await browser.close();
}
