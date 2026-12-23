// Counter-duty rotation check — grades + units in Cast, fair 2-session (morning/afternoon)
// rotation persisted between shifts, one officer + one clerk per session.
import { chromium } from 'playwright-core';

const base = process.env.APP_URL || 'http://127.0.0.1:4173/';
const executablePath = process.env.CHROME_PATH || '/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const browser = await chromium.launch({
  headless: true, executablePath,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
const problems = [];
const check = (cond, msg) => { if (!cond) problems.push(msg); };
const load = async () => {
  await page.goto(`${base}?tab=cast&panel=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  await page.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
};
const briefing = async () => {
  await page.click('#tab-btn-shift');
  await page.waitForSelector('#shift-start');
  return page.evaluate(() => ({
    note: document.getElementById('shift-duty-note')?.textContent ?? '',
    counters: window.__OFFICE__.getSnapshot().counters.map((c) => ({ id: c.id, role: c.role, staffId: c.staffId, staffName: c.staffName || '' })),
  }));
};

await load();
const cast = await page.evaluate(() => ({
  rows: document.querySelectorAll('.roster-row').length,
  grades: [...document.querySelectorAll('.roster-row .badge-grade')].map((e) => e.textContent.trim()),
  roles: [...document.querySelectorAll('.roster-row .roster-role')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
  duty: document.getElementById('cast-duty')?.textContent ?? '',
  duties: [...document.querySelectorAll('.roster-row .roster-duty')].map((e) => e.textContent.trim()),
  overflow: document.documentElement.scrollWidth - innerWidth,
}));
check(cast.rows === 17, `expected 17 roster rows, got ${cast.rows}`);
check(cast.grades.length === 17 && cast.grades.every((g) => /^G\d+(KUP|K)?$/.test(g)), `bad grades: ${cast.grades.join(',')}`);
check(cast.roles.every((r) => /·/.test(r.split('giliran')[0])), 'every roster row should show role · unit');
check(cast.duties.length === 17, `expected 17 duty/holiday chips (15 eligible + manager + unit head), got ${cast.duties.length}`);
check(cast.duties.some((d) => /HBP/.test(d)), 'manager/unit head should show Hari Bertemu Pelanggan duty');
check(/HBP seterusnya|Hari Bertemu Pelanggan/.test(cast.duty), 'cast duty summary should mention Hari Bertemu Pelanggan');
check(/sesi sehari/i.test(cast.duty) && /sesi pagi/i.test(cast.duty) && /sesi petang/i.test(cast.duty), `cast duty summary missing sessions: ${cast.duty}`);
check(cast.overflow <= 0, `horizontal overflow ${cast.overflow}`);

const first = await briefing();
check(/Sesi pagi/.test(first.note), `first session should be morning: ${first.note}`);
const firstOfficer = first.counters.find((c) => c.id === 'counter_1');
const firstClerk = first.counters.find((c) => c.id === 'counter_2');
check(firstOfficer?.role === 'officer' && firstClerk?.role === 'clerk', 'counters must be one officer and one clerk');
check(firstOfficer?.staffId !== firstClerk?.staffId, 'officer and clerk must be distinct');
check(first.note.includes(firstOfficer.staffName.split(' ').pop()) && first.note.includes(firstClerk.staffName.split(' ').pop()), `note does not match scheduled staff: ${first.note}`);

await page.click('#shift-start');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
const afterFirst = await page.evaluate(() => ({
  rotation: JSON.parse(localStorage.getItem('perkeso-keningau.counter-rotation.v1') || '{}'),
  counters: window.__OFFICE__.getSnapshot().counters.map((c) => c.staffId),
}));
check(afterFirst.rotation.next === 1, `rotation next should be 1, got ${afterFirst.rotation.next}`);
check(afterFirst.rotation.served?.[firstOfficer.staffId] === 1 && afterFirst.rotation.served?.[firstClerk.staffId] === 1, 'served counts not recorded for first pair');
check(afterFirst.counters.includes(firstOfficer.staffId) && afterFirst.counters.includes(firstClerk.staffId), 'running counters do not match scheduled pair');

// Reload with the saved ledger: next session must be afternoon with a different pair.
await load();
const second = await briefing();
check(/Sesi petang/.test(second.note), `second session should be afternoon: ${second.note}`);
const secondOfficer = second.counters.find((c) => c.id === 'counter_1');
const secondClerk = second.counters.find((c) => c.id === 'counter_2');
check(secondOfficer.staffId !== firstOfficer.staffId, 'officer should rotate to someone else');
check(secondClerk.staffId !== firstClerk.staffId, 'clerk should rotate to someone else');
check(second.note.includes(secondOfficer.staffName.split(' ').pop()) && second.note.includes(secondClerk.staffName.split(' ').pop()), `second note mismatch: ${second.note}`);
await page.click('#shift-start');
await page.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
const afterSecond = await page.evaluate(() => JSON.parse(localStorage.getItem('perkeso-keningau.counter-rotation.v1') || '{}'));
check(afterSecond.next === 2, `rotation next should be 2, got ${afterSecond.next}`);
check(afterSecond.served?.[secondOfficer.staffId] === 1 && afterSecond.served?.[secondClerk.staffId] === 1, 'second pair not recorded');

check(errors.length === 0, `page errors: ${errors.slice(0, 3).join(' | ')}`);

// Hari Bertemu Pelanggan (first Thursday): simulated 3 Dec 2026.
// Morning -> manager Diana at Counter 1; afternoon -> unit head Adrian at Counter 1.
const hbpCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const hbpPage = await hbpCtx.newPage();
const hbpErrors = [];
hbpPage.on('pageerror', (e) => hbpErrors.push(String(e)));
await hbpPage.addInitScript(() => {
  const RealDate = Date;
  const BASE = new RealDate('2026-12-03T08:30:00+08:00').getTime();
  const START = RealDate.now();
  class FakeDate extends RealDate {
    constructor(...args) { if (args.length === 0) super(BASE); else super(...args); }
    static now() { return BASE + (RealDate.now() - START); }
  }
  window.Date = FakeDate;
});
const hbpLoad = async () => {
  await hbpPage.goto(`${base}?tab=cast&panel=1`, { waitUntil: 'domcontentloaded' });
  await hbpPage.waitForFunction(() => window.__OFFICE__?.ready === true, null, { timeout: 180000 });
  await hbpPage.evaluate(() => document.querySelectorAll('#loading').forEach((e) => e.remove()));
};
await hbpLoad();
const hbpCast = await hbpPage.evaluate(() => ({
  duty: document.getElementById('cast-duty')?.textContent ?? '',
  heads: [...document.querySelectorAll('.roster-duty')].map((e) => e.textContent).filter((x) => /HBP/.test(x)),
}));
check(/Hari Bertemu Pelanggan hari ini/.test(hbpCast.duty), `HBP cast summary missing: ${hbpCast.duty}`);
check(/Sesi pagi: Diana \(G22\)/.test(hbpCast.duty) && /Sesi petang: Adrian \(G20KUP\)/.test(hbpCast.duty), `HBP schedule should pair Diana then Adrian: ${hbpCast.duty}`);
check(hbpCast.heads.length === 2 && hbpCast.heads.every((x) => /HBP hari ini/.test(x)), `HBP head chips missing: ${hbpCast.heads.join(' | ')}`);
await hbpPage.click('#tab-btn-shift');
await hbpPage.waitForSelector('#shift-duty-note');
const hbpBrief = await hbpPage.evaluate(() => document.getElementById('shift-duty-note')?.textContent ?? '');
check(/Hari Bertemu Pelanggan/.test(hbpBrief) && /Kaunter 1 Diana/.test(hbpBrief), `HBP briefing note mismatch: ${hbpBrief}`);
await hbpPage.click('#shift-start');
await hbpPage.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
const hbpMorning = await hbpPage.evaluate(() => window.__OFFICE__.getSnapshot().counters.map((c) => c.staffId));
check(hbpMorning.includes('staff_diana'), `HBP morning officer should be Diana, got ${hbpMorning.join(',')}`);
await hbpLoad();
await hbpPage.click('#tab-btn-shift');
await hbpPage.waitForSelector('#shift-duty-note');
const hbpAfternoonNote = await hbpPage.evaluate(() => document.getElementById('shift-duty-note')?.textContent ?? '');
check(/Sesi petang/.test(hbpAfternoonNote) && /Kaunter 1 Adrian/.test(hbpAfternoonNote), `HBP afternoon should be Adrian: ${hbpAfternoonNote}`);
await hbpPage.click('#shift-start');
await hbpPage.waitForFunction(() => window.__OFFICE__.getShiftState()?.phase === 'running', null, { timeout: 15000 });
const hbpAfternoon = await hbpPage.evaluate(() => ({
  counters: window.__OFFICE__.getSnapshot().counters.map((c) => c.staffId),
  rotation: JSON.parse(localStorage.getItem('perkeso-keningau.counter-rotation.v1') || '{}'),
}));
check(hbpAfternoon.counters.includes('staff_adrian'), `HBP afternoon officer should be Adrian, got ${hbpAfternoon.counters.join(',')}`);
check(hbpAfternoon.rotation.served?.staff_diana === 1 && hbpAfternoon.rotation.served?.staff_adrian === 1, 'HBP served counts not recorded');
check(hbpErrors.length === 0, `HBP page errors: ${hbpErrors.slice(0, 3).join(' | ')}`);
await hbpCtx.close();


console.log(JSON.stringify({
  ok: problems.length === 0,
  cast: { rows: cast.rows, grades: [...new Set(cast.grades)], dutyChips: cast.duties.length, hbpChips: cast.duties.filter((d) => /HBP/.test(d)), schedule: cast.duty },
  session1: { session: 'morning', officer: firstOfficer.staffId, clerk: firstClerk.staffId },
  session2: { session: 'afternoon', officer: secondOfficer.staffId, clerk: secondClerk.staffId },
  hbp: { morning: 'staff_diana', afternoon: 'staff_adrian', schedule: hbpCast.duty },
  problems,
}));
await browser.close();
if (problems.length) process.exit(1);
