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
check(cast.duties.length === 15, `expected 15 counter-eligible duty chips, got ${cast.duties.length}`);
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
console.log(JSON.stringify({
  ok: problems.length === 0,
  cast: { rows: cast.rows, grades: [...new Set(cast.grades)], dutyChips: cast.duties.length, schedule: cast.duty },
  session1: { session: 'morning', officer: firstOfficer.staffId, clerk: firstClerk.staffId },
  session2: { session: 'afternoon', officer: secondOfficer.staffId, clerk: secondClerk.staffId },
  problems,
}));
await browser.close();
if (problems.length) process.exit(1);
