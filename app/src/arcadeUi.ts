import { careerRank, RANK_XP, type QuickReward, type QuickTask } from './game/quickEvents';
import type { CampaignProgress } from './game/campaign';
import type { ShiftResult } from './game/ShiftGame';
import { campaignDayText, difficultyLabel, type Lang } from './i18n';

const copy = {
  ms: {
    files: 'Fail', career: 'Kerjaya saya', board: '5 syif kempen terbaik di peranti ini', empty: 'Lulus satu syif kempen untuk merekodkan skor pertama.',
    ranks: ['Pelatih', 'Kerani', 'Pegawai', 'Penyelia', 'Pengurus', 'Legenda Kaunter'],
    perks: ['Tiga cabaran pantas setiap syif', 'Masa cabaran bertambah 1 saat', 'Kesilapan pertama dimaafkan setiap syif',
      'Susun tiket memberi 20 kesabaran', 'Tiket kembar memberi 12 tenaga', 'Bonus 25 mata setiap cabaran selesai'],
    hint: 'Pangkat permainan fiksyen. Kelebihan pangkat hanya untuk kempen.',
    perfect: 'Sempurna', done: 'Berjaya', promotion: 'Naik pangkat', newBest: 'Rekod baharu', close: 'Tutup', home: 'Menu utama',
    challenge: 'Cabaran', again: 'Cuba lagi', shield: 'Dilindungi', next: 'Seterusnya', max: 'Pangkat tertinggi',
    signal: ['Isyarat pengimbas', 'Ikut urutan simbol', 'Servis dipercepat'],
    tickets: ['Tiket berselerak', 'Tekan dari kecil ke besar', 'Kesabaran'],
    twins: ['Cetakan berganda', 'Pilih dua nombor yang sama', 'Tenaga'],
    shapes: ['Bulat', 'Segi tiga', 'Berlian', 'Segi empat'],
  },
  en: {
    files: 'Files', career: 'My career', board: 'Top 5 campaign shifts on this device', empty: 'Pass a campaign shift to record your first score.',
    ranks: ['Trainee', 'Clerk', 'Officer', 'Supervisor', 'Manager', 'Counter Legend'],
    perks: ['Three quick challenges per shift', 'One extra second per challenge', 'First mistake forgiven each shift',
      'Ticket sorting grants 20 patience', 'Twin tickets grant 12 energy', '25 bonus points per completed challenge'],
    hint: 'Fictional game ranks. Rank perks apply to campaign shifts only.',
    perfect: 'Perfect', done: 'Success', promotion: 'Promoted', newBest: 'New best', close: 'Close', home: 'Main menu',
    challenge: 'Challenge', again: 'Try again', shield: 'Protected', next: 'Next', max: 'Highest rank',
    signal: ['Scanner signal', 'Repeat the symbols in order', 'Faster service'],
    tickets: ['Shuffled tickets', 'Tap from lowest to highest', 'Patience'],
    twins: ['Double print', 'Pick the two matching numbers', 'Energy'],
    shapes: ['Circle', 'Triangle', 'Diamond', 'Square'],
  },
};

const el = (id: string) => document.getElementById(id)!;
const badge = (level: number) => `<span class="rank-shield" aria-hidden="true">${level + 1}</span>`;

export function showCareer(progress: CampaignProgress, lang: Lang): void {
  const c = copy[lang];
  const level = careerRank(progress.xp);
  const next = RANK_XP[level + 1];
  const fraction = next ? (progress.xp - RANK_XP[level]) / (next - RANK_XP[level]) : 1;
  el('intro-career').innerHTML = `${badge(level)}<span>${c.ranks[level]}<small>${progress.xp} XP</small></span>`;
  el('intro-career').setAttribute('aria-label', c.career + ' · ' + c.ranks[level]);
  el('career-close').setAttribute('aria-label', c.close);
  el('end-home').setAttribute('aria-label', c.home);
  el('end-home').title = c.home;
  el('career-title').textContent = c.career;
  el('career-summary').innerHTML = `${badge(level)}<div><b>${c.ranks[level]}</b> · ${progress.xp} XP
    <div class="rank-track"><i style="transform:scaleX(${fraction})"></i></div>
    <small>${next ? c.next + ' · ' + c.ranks[level + 1] + ' (' + (next - progress.xp) + ' XP)' : c.max}</small></div>`;
  el('career-ranks').innerHTML = RANK_XP.map((xp, i) =>
    `<li class="${i === level ? 'current' : i < level ? 'earned' : ''}">${badge(i)}<div><strong>${c.ranks[i]}</strong><small>${c.perks[i]}</small></div><b>${xp} XP</b></li>`
  ).join('');
  el('career-board-title').textContent = c.board;
  el('career-board').innerHTML = progress.scores.length ? progress.scores.map((row, i) =>
    `<li><b>#${i + 1}</b><span>${campaignDayText(row.day, lang).short} · ${difficultyLabel(row.difficulty, lang)}</span>
      <span class="rank-stars">${'★'.repeat(row.stars)}</span><strong>${row.points.toLocaleString('en-US')}</strong></li>`
  ).join('') : `<li>${c.empty}</li>`;
  el('career-note').textContent = c.hint;
}

export function showCareerReward(progress: CampaignProgress, result: ShiftResult, best: boolean, lang: Lang): void {
  const c = copy[lang];
  const level = careerRank(progress.xp);
  const promoted = level > careerRank(progress.xp - (result.xp ?? 0));
  const prefix = promoted ? c.promotion : best ? c.newBest : c.ranks[level];
  const button = el('end-career');
  button.classList.toggle('promoted', promoted);
  const files = result.filesDelivered ? ' · ' + c.files + ' ' + result.filesDelivered : '';
  button.innerHTML = `${badge(level)}<span>${prefix} · +${result.xp ?? 0} XP<small>${promoted ? c.ranks[level] + ' · ' : ''}${c.challenge} ${result.quickCompleted ?? 0}/3 · ${c.perfect} ${result.quickPerfect ?? 0}${files}</small></span><b>›</b>`;
}

function symbol(n: number, lang: Lang): string {
  return `<i class="key-shape shape-${n}" role="img" aria-label="${copy[lang].shapes[n]}"></i>`;
}

export function renderTask(task: QuickTask | null, lang: Lang, paused: boolean): void {
  const card = el('quick-task');
  if (!task || paused) {
    if (!card.hidden) card.hidden = true;
    if (card.dataset.id) card.dataset.id = '';
    return;
  }
  const c = copy[lang];
  const id = lang + task.slot + task.kind;
  if (card.dataset.id !== id) {
    card.dataset.id = id;
    el('quick-feedback').textContent = '';
    card.hidden = false;
    card.dataset.kind = task.kind;
    el('quick-no').textContent = `${c.challenge} 0${task.slot + 1} / 03`;
    el('quick-title').textContent = c[task.kind][0];
    el('quick-guide').textContent = c[task.kind][1];
    el('quick-code').innerHTML = task.kind === 'signal' ? task.sequence.map(n => symbol(n, lang)).join('') : '';
    el('quick-keys').innerHTML = task.keys.map((n, i) =>
      `<button type="button" data-key="${i}" data-slot="${task.slot}">${task.kind === 'signal' ? symbol(n, lang) : n}</button>`
    ).join('');
  }
  const seconds = Math.ceil(task.remaining) + 's';
  if (el('quick-time').textContent !== seconds) el('quick-time').textContent = seconds;
  el('quick-fill').style.transform = `scaleX(${(task.remaining / task.duration).toFixed(3)})`;
  card.classList.toggle('urgent', task.remaining <= 3);
  Array.from(el('quick-code').children).forEach((icon, i) => {
    icon.classList.toggle('past', i < task.selected.length);
    icon.classList.toggle('next', i === task.selected.length);
  });
  el('quick-keys').querySelectorAll('button').forEach((btn, i) => {
    const selected = task.kind !== 'signal' && task.selected.includes(i);
    if (btn.disabled !== selected) btn.disabled = selected;
  });
}

export function taskFeedback(reward: QuickReward | 'wrong' | 'shield', lang: Lang): string {
  const c = copy[lang];
  if (reward === 'wrong') return c.again;
  if (reward === 'shield') return c.shield;
  const value = reward.energy || reward.patience;
  const bonus = c[reward.kind][2] + (value ? ' +' + value : '');
  const title = reward.perfect ? c.perfect + (reward.streak > 1 ? ' ×' + reward.streak : '') : c.done;
  return `${title} · +${reward.points} PTS · ${bonus}`;
}
