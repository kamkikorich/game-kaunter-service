import { guestName, temperament, type FileReview } from './game/fileReview';
import type { Lang } from './i18n';

const lines = {
  ms: {
    copy: ['“Ini saja yang asal. Saya mau simpan.”', 'Pilih salinan dengan nombor yang sama', '“Lega saya. Yang asal masih ada!”'],
    order: ['“Tadi jatuh semua masa saya turun bas.”', 'Ketik halaman ikut urutan 1 → 2 → 3', '“Terima kasih susunkan balik!”'],
    mixed: ['“Eh, ada satu slip orang lain dalam fail saya!”', 'Keluarkan slip yang berlainan nombor', '“Nasib baik kita perasan tadi.”'],
    missing: ['“Saya dah kira dua kali. Mana satu yang hilang?”', 'Isi ruang kosong', '“Cukup lima halaman. Terima kasih!”'],
    wrongCopy: '“Jangan ambil yang asal. Cari salinan saya.”',
    wrongNumber: '“Itu bukan nombor saya. Cuba tengok lagi.”',
    wrongSlip: '“Itu saya punya! Yang lain nombor tu.”',
    wrongPage: '“Cuba semak nombor halaman sekali lagi.”',
    careful: 'Teliti', hurried: 'Mengejar masa', helpful: 'Suka membantu',
    carefulReply: '“Sekarang baru saya lega!”', hurriedReply: '“Sempat saya kejar bas!”', helpfulReply: '“Biar saya bantu yang lain pula.”',
    first: 'Tepat', checked: 'Disemak', game: 'Fail rekaan', next: 'Seterusnya',
    labels: { copy: 'Salinan', original: 'Asal', page: 'Halaman', slip: 'Slip' },
  },
  en: {
    copy: ['“This is my only original. I need to keep it.”', 'Pick the copy with the matching number', '“I still have my original. What a relief!”'],
    order: ['“I dropped all the pages getting off the bus.”', 'Tap the pages in order 1 → 2 → 3', '“Thanks for putting those back in order!”'],
    mixed: ['“Someone else’s slip is in my folder!”', 'Remove the slip with a different number', '“I’m glad we caught that!”'],
    missing: ['“I counted twice. Which page is missing?”', 'Fill the gap', '“All five pages. Thank you!”'],
    wrongCopy: '“Please leave the original. Find my copy.”',
    wrongNumber: '“That’s not my number. Check again.”',
    wrongSlip: '“That one is mine! Find a different number.”',
    wrongPage: '“Could you check the page numbers again?”',
    careful: 'Careful', hurried: 'In a rush', helpful: 'Helpful',
    carefulReply: '“That’s a relief!”', hurriedReply: '“I can still catch my bus!”', helpfulReply: '“Let me help the others too.”',
    first: 'Perfect', checked: 'Checked', game: 'Fictional file', next: 'Next',
    labels: { copy: 'Copy', original: 'Original', page: 'Page', slip: 'Slip' },
  },
};

// Small vector portraits share the guest model's four-way rotation.
function portrait(sequence: number, mood: 'ask' | 'worried' | 'happy'): string {
  const i = sequence % 4;
  const hair = ['M7 41V22C5 -2 42 -3 41 22V41H7Z', '', 'M4 35Q9 -8 29 4Q44 10 44 40L31 43H12Z', ''][i];
  const fringe = [
    'M10 24Q5 1 24 3Q43 4 39 25L34 17L29 11Q23 20 10 19Z',
    'M10 23Q5 7 14 8L12 3L23 5Q41 0 38 23L34 13Q23 18 15 14Z',
    'M9 21Q9 1 25 3Q41 4 39 26Q33 14 24 11Q17 18 9 21Z',
    'M9 22Q5 11 14 8L13 4L21 6Q43 -2 38 22L33 13Q19 11 14 16Z',
  ][i];
  const skin = ['#eca979','#bb704a','#fcc096','#d78a5e'][i];
  const shirt = ['#6dbbad','#c0d4e4','#df9b89','#b09378'][i];
  const eyes = mood === 'happy' ? '<path d="M15 23q3-4 6 0m6 0q3-4 6 0"/>' :
    '<path d="M18 22v2m12-2v2"/><path stroke-width="1.6" d="' +
    (mood === 'worried' ? 'M14 19l6-3m8 0l6 3' : 'M14 18l6-1m8 1l6-2') + '"/>';
  return `<svg viewBox="0 0 48 48" fill="#302731"><path d="${hair}"/><path fill="${shirt}" d="M3 49Q6 36 24 36T45 49Z"/>
    <path fill="${skin}" d="M20 32h8v7q-4 6-8 0z"/><rect x="10" y="7" width="28" height="30" rx="13" fill="${skin}"/>
    <path d="${fringe}"/><g stroke="#39282a" stroke-width="2.7" stroke-linecap="round" fill="none">${eyes}
    <path stroke-width="1.8" d="${mood === 'happy' ? 'M19 29q5 6 10 0' : mood === 'worried' ? 'M21 31q3-4 6 0' : 'M22 30h4'}"/></g></svg>`;
}

const el = (id: string) => document.getElementById(id)!;

export class FileUi {
  readonly panel = el('papers');
  private readonly buttons = Array.from(el('paper-tray').querySelectorAll('button'));
  private last = '';
  constructor(tap: (id: string, index: number) => void) {
    this.buttons.forEach((button, index) => button.addEventListener('click', () => {
      if (!this.panel.hidden) tap(button.dataset.ticket!, index);
    }));
  }

  render(file: Readonly<FileReview> | null, lang: Lang, interrupted: boolean) {
    const show = file && !file.ready && !interrupted;
    if (this.panel.hidden === !!show) this.panel.hidden = !show;
    if (!file) { this.last = ''; return; }
    const key = [lang,file.ticketId,file.errors,file.selected.length].join('/');
    if (this.last === key) return;
    this.last = key;
    const c = lines[lang];
    const [request, action, reply] = c[file.kind];
    const name = guestName(file.sequence);
    const trait = temperament(file.sequence);
    if (file.ready) {
      el('paper-thanks').innerHTML = portrait(file.sequence, 'happy') + '<span></span><b></b>';
      el('paper-thanks').querySelector('span')!.textContent = name + '  ' + (file.errors ? reply : c[`${trait}Reply`]);
      el('paper-thanks').querySelector('b')!.textContent = file.errors ? c.checked : c.first;
      return;
    }
    const wrong = file.lastWrong !== null;
    const i = file.lastWrong;
    const reaction = file.kind === 'copy' ? (file.sheets[i ?? 0].kind === 'original' ? c.wrongCopy : c.wrongNumber)
      : file.kind === 'mixed' ? c.wrongSlip : c.wrongPage;
    el('paper-face').innerHTML = portrait(file.sequence, wrong ? 'worried' : 'ask');
    el('paper-title').textContent = name + ' · ' + file.number + ' · ' + c[trait];
    el('paper-fiction').textContent = c.game;
    el('paper-line').textContent = wrong ? reaction : request;
    el('paper-hint').textContent = file.kind === 'missing'
      ? action + '   ' + [1,2,3,4,5].map(n => n === file.gap ? '?' : n).join(' · ')
      : file.kind === 'order' && file.selected.length ? c.next + ' → ' + (file.selected.length + 1) : action;
    for (const [index, button] of this.buttons.entries()) {
      const sheet = file.sheets[index];
      button.dataset.ticket = file.ticketId;
      button.dataset.kind = sheet.kind;
      button.disabled = file.selected.includes(index);
      button.classList.toggle('rejected', i === index);
      if (button.dataset.content !== lang + sheet.kind + sheet.value) {
        button.dataset.content = lang + sheet.kind + sheet.value;
        button.innerHTML = '<small></small><strong class="mono"></strong><i aria-hidden="true"></i>';
        button.querySelector('small')!.textContent = c.labels[sheet.kind];
        button.querySelector('strong')!.textContent = sheet.value;
      }
    }
  }
}
