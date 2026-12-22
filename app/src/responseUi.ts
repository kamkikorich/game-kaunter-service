import { Vector3 } from 'three';
import type { ShiftGame } from './game/ShiftGame';
import type { OfficeScene } from './scene/OfficeScene';
import type { Lang } from './i18n';

const label = (id: string) => document.getElementById(id)!;
const lines = {
  ms: { supervisor: 'Penyelia', guard: 'Pengawal', coming: 'Dalam perjalanan', report: 'Saya catat aduan.', calm: 'Mari kita bincang.', safe: 'Beri ruang, ya.', filming: 'Merakam', stop: 'Minta henti rakaman', done: 'Telefon disimpan · +25' },
  en: { supervisor: 'Supervisor', guard: 'Security', coming: 'On the way', report: 'I’ll log your complaint.', calm: 'Let’s talk.', safe: 'Please step back.', filming: 'Filming', stop: 'Ask to stop filming', done: 'Phone put away · +25' },
};

export class ResponseUi {
  private readonly role = label('response-role');
  private readonly witness = label('response-witness');
  private readonly privacy = label('response-privacy');
  private readonly head = new Vector3();
  private game: ShiftGame | null = null;

  constructor(private scene: OfficeScene, onPrivacy: () => void) {
    this.privacy.addEventListener('click', () => {
      if (!this.privacy.hidden && this.game?.requestPrivacy(this.privacy.dataset.id!)) {
        this.privacy.hidden = true;
        onPrivacy();
      }
    });
  }

  private tag(node: HTMLElement, message: string, pos: Vector3 | null, lift = 0) {
    const p = pos && this.scene.project(pos);
    if (!p?.visible) {
      if (!node.hidden) node.hidden = true;
      return;
    }
    if (node.hidden) node.hidden = false;
    if (node.textContent !== message) node.textContent = message;
    const short = innerHeight <= 500 && innerWidth > innerHeight;
    const margin = node === this.role && !short ? 82 : 50;
    const offset = short && node === this.role ? Math.sign(p.x - innerWidth / 2) * 29 : 0;
    const x = Math.round(Math.min(innerWidth-margin, Math.max(margin, p.x + offset)));
    const transform = 'translate3d(' + x + 'px,' + Math.round(Math.max(short ? 87 : 56, p.y - lift)) + 'px,0)';
    if (node.style.transform !== transform) node.style.transform = transform;
  }

  update(game: ShiftGame | null, lang: Lang, interactive: boolean) {
    const response = game?.intervention;
    const call = response?.dispatch ?? null;
    const people = this.scene.customerSystem;
    const team = this.scene.responseTeam;
    const filming = response?.witness ?? null;
    people?.setWitness(filming);
    const guest = call && people?.getActorWorldPosition(call.ticketId);
    team?.sync(call, game?.elapsedSeconds ?? 0, guest ?? null);
    const c = lines[lang];
    const short = innerHeight <= 500 && innerWidth > innerHeight;
    this.game = interactive ? game : null;
    if (team?.active && call && team.phase !== 'returning') {
      this.head.copy(team.active.container.position).y = short ? 0 : 1.93;
      const phrase = team.phase === 'coming' ? c.coming : call.role === 'guard' ? c.safe : call.counterId ? c.calm : c.report;
      if (this.role.dataset.role !== call.role) this.role.dataset.role = call.role;
      this.tag(this.role, short ? c[call.role] : c[call.role] + ' · ' + phrase, this.head,
        short ? -29 : call.counterId ? 12 : 55);
    } else this.tag(this.role, '', null);
    const seen = filming && people?.phone.prop.visible && people.getActorWorldPosition(filming.id);
    if (seen && short) seen.y = 0;
    this.tag(this.witness, c.filming, seen || null, short ? -25 : innerHeight < 700 ? 30 : 0);
    const offer = !!(seen && call?.counterId && interactive);
    if (this.privacy.hidden === offer) this.privacy.hidden = !offer;
    if (offer) {
      if (this.privacy.dataset.id !== filming.id) this.privacy.dataset.id = filming.id;
      if (this.privacy.textContent !== c.stop) this.privacy.textContent = c.stop;
    }
  }
}
export const privacyFeedback = (lang: Lang) => lines[lang].done;
