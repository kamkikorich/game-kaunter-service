// The ultimate proof: a bot plays a full shift using the exact same API the UI buttons use
// (rotateShift / prioritizeShift) and must PASS — evidence the game is winnable by skill.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const QA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'renders', 'qa');
mkdirSync(QA_DIR, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => { try { localStorage.setItem('perkeso-sim-tutorial-v1', '1'); } catch {} });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + String(e)));
page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push('console: ' + m.text()); });
await page.goto(base + '?tab=shift&autoplay=0&quality=lite', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));

const outcome = await page.evaluate(() => {
  const api = window.__OFFICE__;
  document.getElementById('shift-start').click();
  const log = [];
  const ROTATE_OUT = 52;   // swap out below this stamina (mirrors the HUD warning)
  const RETURN_AT = 85;    // bring staff back once recovered
  const PRIO_AT = 36;      // reassure at/below this patience
  const catKey = (label) => {
    const l = String(label).toLowerCase();
    if (l.includes('faedah')) return 'faedah';
    if (l.includes('majikan')) return 'majikan';
    return 'penguatkuasaan';
  };

  let guard = 0;
  while (api.getShiftState()?.phase === 'running' && guard < 90) {
    guard += 1;
    const st = api.getShiftState();
    if (!st) break;
    const t = Math.round(st.elapsedSeconds);

    if (st.activeMoment?.incident) api.resolveShiftMoment('cb_best');
    const issue = api.getSnapshot().incident;
    if (issue) {
      const action = issue.kind === 'lost' ? 'guide' : 'refer';
      api.respondQms(issue.visitorId, action);
    }
    // 1) urgent triage: save whoever is closest to walking out
    if (st.priorityLeft > 0) {
      const urgent = st.waitingGuests
        .filter((g) => !g.prioritized && g.patience <= PRIO_AT)
        .sort((a, b) => a.patience - b.patience)[0];
      if (urgent) {
        const r = api.prioritizeShift(urgent.ticketId);
        if (r.ok) log.push(`t${t}: prioritize ${urgent.number} @${Math.round(urgent.patience)}%`);
      }
    }

    // 2) rotation management per counter
    for (const counter of st.counters) {
      if (st.rotationsLeft <= 0) break;
      const staffNow = st.staff.find((x) => x.id === counter.staffId);
      // 2a) is there a rested eligible replacement significantly fresher than the incumbent?
      const tired = counter.stamina <= ROTATE_OUT;
      if (tired) {
        const waitingCats = new Set(st.waitingGuests.map((g) => catKey(g.categoryLabel)));
        const best = counter.options
          .map((o) => {
            const rested = st.staff.find((x) => x.id === o.id);
            const cover = (o.expertise ?? []).filter((x) => waitingCats.has(x)).length;
            return { id: o.id, stamina: rested?.stamina ?? 100, cover, expertise: o.expertise ?? [] };
          })
          // must be meaningfully fresher than the incumbent to be worth a rotation
          .filter((o) => o.stamina >= counter.stamina + 25)
          .sort((a, b) => (b.cover - a.cover) || (b.stamina - a.stamina))[0];
        if (best) {
          const r = api.rotateShift(counter.id, best.id);
          if (r.ok) {
            log.push(`t${t}: rotate ${counter.id} -> ${best.id} (stamina ${Math.round(best.stamina)}, cover ${best.cover}/${waitingCats.size})`);
            continue;
          }
        }
      }
      // 2b) opportunistic return: if the incumbent is fresh and healthy, nothing to do — the
      // counter naturally rotates back when its operator tires, completing the cycle.
    }
    api.step(2);
  }
  const final = api.getShiftState();
  return { log, result: final?.result ?? null, phase: final?.phase ?? null };
});
console.log(JSON.stringify({ outcome, errors }, null, 1));
const r = outcome.result;
const ok = r && r.passed === true && errors.length === 0;
console.log('PLAYTHROUGH_RESULT', ok ? 'PASS' : 'FAIL', r ? `(score ${r.score.total}, ${r.stars} stars, minEnergy ${r.minCounterEnergy}%, walkouts ${r.walkouts}, rotations ${r.rotationsUsed})` : '(no result)');
await browser.close();
process.exit(ok ? 0 : 1);
