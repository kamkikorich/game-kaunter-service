import { qmsOrder, type QueueSnapshot, type QmsResponse, type SimEvent } from './sim/queue';
import type { OfficeScene } from './scene/OfficeScene';
import type { Lang } from './i18n';

const el = (id: string) => document.getElementById(id)!;
function showText(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}

const messages = {
  ms: {
    next: 'Seterusnya', lost: 'Tanpa nombor', officer: 'Minta jumpa pegawai',
    lostLine: '“Pertama kali datang. Terus sini ka?”',
    officerLine: '“Saya cuma mau jumpa pegawai. Sekejap saja.”',
    protest: '“Saya dulu! Kenapa dia di depan?”',
    upset: '“Habis, buat apa kami ambil nombor?”',
    wait: 'Suruh tunggu', guide: 'Bantu di kios', refer: 'Catat & ke kios', bypass: 'Panggil pegawai',
    need: 'Masih tiada nombor. Bantu di kios.', blocked: 'QMS menolak pintasan. Catat permintaan.',
    thanks: '“Oh, ambil nombor dulu. Terima kasih!”',
    noted: '“Baik, saya ambil nombor dan tunggu giliran.”',
    missed: 'Staf tunjukkan kios. Pelanggan lain kecewa — tetamu perlu ambil nombor dahulu.',
    ticket: 'Nombor saya', called: 'Giliran saya!', note: 'Minta pegawai', kiosk: 'Belum ambil nombor',
  },
  en: {
    next: 'Next', lost: 'No ticket', officer: 'Officer requested',
    lostLine: '“It’s my first time. Do I go straight here?”',
    officerLine: '“I just need a minute with an officer.”',
    protest: '“I was here first! Why are they up front?”',
    upset: '“Why did we even get tickets?”',
    wait: 'Ask to wait', guide: 'Show kiosk', refer: 'Note & guide', bypass: 'Call officer',
    need: 'Still no ticket. Show the kiosk.', blocked: 'Skip refused. Note the request first.',
    thanks: '“Oh, a ticket first. Thanks for showing me!”',
    noted: '“All right. I’ll take a number and wait.”',
    missed: 'Staff stepped in. The queue is upset — guests need a ticket first.',
    ticket: 'My ticket', called: 'My turn!', note: 'Officer requested', kiosk: 'No ticket yet',
  },
};

export class QmsUi {
  private readonly root = el('qms');
  private readonly card = el('qms-case');
  private readonly reply = el('qms-reply');
  private readonly protest = el('qms-protest');
  private readonly mark = el('qms-mark');
  private readonly track = this.card.querySelector<HTMLElement>('.qms-track i')!;
  private readonly actions = Array.from(this.card.querySelectorAll('button'));
  private readonly redirected = new Set<string>();
  private witnessId: string | null = null;
  private until = 0;
  private lastTime = -1;
  private lastLang: Lang | null = null;

  constructor(private scene: OfficeScene, respond: (id: string, action: QmsResponse) => void) {
    for (const b of this.actions) b.addEventListener('click', () => {
      if (!this.root.hidden && !this.card.hidden && !b.disabled) respond(b.dataset.visitor!, b.dataset.action as QmsResponse);
    });
  }

  reset() {
    this.redirected.clear();
    this.witnessId = null;
    this.protest.hidden = true;
    this.root.hidden = this.card.hidden = this.reply.hidden = this.mark.hidden = true;
    this.until = 0;
    this.lastTime = -1;
  }

  event(e: SimEvent, snap: QueueSnapshot, lang: Lang) {
    const c = messages[lang];
    if (!e.ticketId) return;
    const id = e.ticketId;
    const ticket = snap.tickets.find(t => t.id === id);
    let line = '';
    if (e.type === 'qms_helped' || e.type === 'qms_timeout') {
      this.redirected.add(id);
      line = e.type === 'qms_timeout' ? c.missed + '  −50' :
        (ticket?.officerNote ? c.noted : c.thanks) + '  +80';
    } else if (this.redirected.has(id)) {
      if (e.type === 'checkin_complete') line = c.ticket + ' · ' + e.ticketNumber;
      if (e.type === 'called') line = (ticket?.officerNote ? c.note : c.called) + '  ' + e.ticketNumber + ' → ' + (e.counterId === 'counter_1' ? 'K1' : 'K2');
    }
    if (line) {
      this.reply.textContent = line;
      this.reply.classList.toggle('missed', e.type === 'qms_timeout');
      this.until = e.time + 3;
      this.lastTime = -1;
    }
  }

  private anchor(element: HTMLElement, id: string | null | undefined, height: number) {
    const pos = id && this.scene.customerSystem?.getActorWorldPosition(id);
    if (!pos) {
      if (!element.hidden) element.hidden = true;
      return;
    }
    pos.y = height;
    const p = this.scene.project(pos);
    const at = 'translate3d(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px,0)';
    if (element.style.transform !== at) element.style.transform = at;
    if (element.hidden === p.visible) element.hidden = !p.visible;
  }

  update(snap: QueueSnapshot | null, lang: Lang, visible: boolean) {
    if (!snap || !visible) {
      if (!this.root.hidden) this.root.hidden = true;
      return;
    }
    if (this.root.hidden) this.root.hidden = false;
    const q = snap.incident;
    this.anchor(this.mark, q?.visitorId, 1.78);
    this.anchor(this.protest, q ? this.witnessId : null, 2.18);
    if (this.lastTime === snap.time && this.lastLang === lang) return;
    this.lastLang = lang;
    this.lastTime = snap.time;
    const c = messages[lang];
    const waiting = snap.tickets.filter(t => t.state === 'waiting').sort(qmsOrder);
    for (const [i, node] of [el('qms-one'), el('qms-two')].entries()) {
      const desk = snap.counters[i];
      showText(node, desk.ticketState === 'leaving' ? '—' : desk.ticketNumber ?? '—');
      node.classList.toggle('calling', desk.ticketState === 'called');
    }
    showText(el('qms-next-label'), c.next);
    showText(el('qms-next'), waiting[0]?.number ?? '—');
    if (this.card.hidden === !!q) this.card.hidden = !q;
    const reply = !q && snap.time < this.until;
    if (this.reply.hidden === reply) this.reply.hidden = !reply;
    if (!q) { this.witnessId = null; return; }
    const officer = q.kind === 'officer';
    const witness = waiting.find(t => q.witnessIds.includes(t.id));
    this.witnessId = witness?.id ?? null;
    showText(this.protest, lang === 'ms'
      ? (q.corrected ? 'Mana boleh begini!' : officer ? 'Saya pun ada urusan!' : 'Saya dah lama tunggu!')
      : (q.corrected ? 'That’s unfair!' : officer ? 'I have a meeting too!' : 'I’ve been waiting!'));
    const left = Math.max(0, q.endsAt - snap.time);
    showText(el('qms-title'), c[q.kind] + ' · QMS');
    showText(el('qms-clock'), Math.ceil(left) + 's');
    this.track.style.transform = 'scaleX(' + left / (q.endsAt - q.opensAt) + ')';
    showText(el('qms-request'), q.corrected ? '−40 · ' + (officer ? c.blocked : c.need) : officer ? c.officerLine : c.lostLine);
    showText(el('qms-objection'), witness ? witness.number + '  ' + (q.corrected ? c.upset : c.protest) : c.kiosk);
    const options: QmsResponse[] = officer ? ['bypass', 'refer'] : ['guide', 'wait'];
    for (const [i, b] of this.actions.entries()) {
      const option = options[i];
      if (b.dataset.visitor !== q.visitorId || b.dataset.action !== option) {
        b.dataset.visitor = q.visitorId;
        b.dataset.action = option;
      }
      const disabled = q.corrected && (option === 'wait' || option === 'bypass');
      if (b.disabled !== disabled) b.disabled = disabled;
      showText(b, c[option]);
    }
  }
}
