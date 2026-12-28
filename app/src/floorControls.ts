import { FileUi } from './fileUi';
import { guestName } from './game/fileReview';
import { Vector3 } from 'three';
import type { ShiftGame } from './game/ShiftGame';
import type { OfficeScene } from './scene/OfficeScene';
import type { QueueSnapshot, TicketSnapshot } from './sim/queue';
import type { Lang } from './i18n';

const label = (id: string) => document.getElementById(id)!;
const copy = {
  ms: { you: 'ANDA', take: 'Ambil fail', send: 'Hantar', held: 'FAIL', going: 'Dalam perjalanan', choose: 'Pilih kaunter', time: 'lebih cepat', done: 'diserah', gone: 'Urusan pelanggan sudah tamat' },
  en: { you: 'YOU', take: 'Pick up file', send: 'Send to', held: 'FILE', going: 'On the way', choose: 'Choose counter', time: 'faster', done: 'delivered', gone: 'Guest has left' },
};

export type FloorFeedback = (kind: 'pick' | 'done' | 'miss' | 'correct' | 'wrong' | 'ready', message: string) => void;

/** Projected controls stay anchored to live actors and keep the original guest tap area available. */
export class FloorControls {
  private readonly papers: FileUi;
  private readonly root = label('floor-play');
  private readonly tag = label('coordinator-label');
  private readonly take = label('take-file');
  private readonly dispatch = label('file-dispatch');
  private readonly buttons = Array.from(this.dispatch.querySelectorAll('button'));
  private readonly head = new Vector3();
  private offer: string | null = null;
  private previousFile: string | null = null;
  private current: ShiftGame | null = null;
  private language: Lang = 'ms';
  private nextOfferAt = 0;
  private dockTop = Infinity;
  private shown = '';

  constructor(private readonly scene: OfficeScene, private feedback: FloorFeedback) {
    this.papers = new FileUi((id, index) => {
      if (this.root.hidden || !this.current) return;
      const result = this.current.inspectSheet(id, index);
      if (result !== 'inactive') this.feedback(result, '');
    });
    // Measure on dock changes only. A timed challenge can cover a guest on small phones.
    const dock = label('game-dock');
    new ResizeObserver(() => {
      this.dockTop = dock.getBoundingClientRect().top;
    }).observe(dock);
    this.take.addEventListener('click', () => {
      const id = this.offer;
      if (!id || this.root.hidden || this.take.hidden || this.current?.carryingFile) return;
      const guest = this.scene.customerSystem?.getActorWorldPosition(id);
      const actor = this.scene.player!;
      if (!guest) return;
      const side = actor.rig.container.position.x < 0 ? -1 : 1;
      actor.walk({x: side * 0.67, z: guest.z}, {kind: 'collect', ticketId: id});
    });
    for (const button of this.buttons) {
      button.addEventListener('click', () => this.send(button.dataset.deliver!));
    }
  }

  reset(): void {
    this.scene.player?.reset();
    this.offer = this.previousFile = null;
    this.nextOfferAt = 0;
    this.scene.player?.halo.material.color.setHex(0x2af1db);
    this.shown = '';
    this.papers.render(null, this.language, false);
    this.root.hidden = this.dispatch.hidden = this.take.hidden = true;
  }

  send(counterId: string): boolean {
    if (this.root.hidden || !this.current?.carryingFile) return false;
    if (!this.current.fileReview?.ready) return true;
    const stand = this.scene.navPlan.counterStands[counterId];
    if (!stand) return false;
    if (this.buttons.some(b => b.dataset.deliver === counterId && b.disabled)) return true;
    return this.scene.player!.walk({ x: stand.x - Math.sign(stand.x) * 0.78, z: stand.z },
      {kind: 'deliver', counterId});
  }

  walk(x: number, y: number): void {
    if (this.root.hidden) return;
    const p = this.scene.pickFloor(x, y);
    if (p && p.z >= 2.5 && p.z <= 8.3 && Math.abs(p.x) <= 4.7) {
      this.scene.player!.walk(p, {kind: 'floor'});
    }
  }

  private guestPosition(t: TicketSnapshot) {
    if (t.location.kind !== 'queue' || t.state !== 'waiting') return null;
    const p = this.scene.customerSystem?.getActorWorldPosition(t.id);
    const spot = this.scene.navPlan.queueSpots[t.location.index];
    return p && spot && Math.hypot(p.x - spot.x, p.z - spot.z) < 0.25 ? p : null;
  }

  private updateOffer(game: ShiftGame, snap: QueueSnapshot): void {
    let pos = null;
    this.offer = null;
    if (snap.time >= this.nextOfferAt && !game.carryingFile && this.scene.player?.destination?.kind !== 'collect') {
      for (const guest of snap.tickets) {
        if (game.hasDelivered(guest.id)) continue;
        pos = this.guestPosition(guest);
        if (!pos) continue;
        this.offer = guest.id;
        const key = guest.id + this.language;
        if (key !== this.shown) {
          this.shown = key;
          label('take-label').textContent = copy[this.language].take;
          label('take-number').textContent = guestName(guest.sequence) + ' · ' + guest.number;
        }
        break;
      }
    }
    if (!pos) {
      if (!this.take.hidden) this.take.hidden = true;
      return;
    }
    const p = this.scene.project(pos);
    const compact = innerHeight <= 500 && innerWidth > innerHeight;
    const left = compact && !label('quick-task').hidden;
    this.take.classList.toggle('on-left', left);
    const x = left ? Math.max(10, p.x - 215) : Math.min(innerWidth - 122, p.x + 27);
    const desired = Math.max(compact ? 145 : 104, p.y - 27);
    const y = Math.min(desired, left ? innerHeight - 130 : this.dockTop - 58);
    this.take.classList.toggle('above-dock', !left && y < desired);
    const hide = !p.visible || y < 85 || x < 0;
    if (this.take.hidden !== hide) this.take.hidden = hide;
    if (!hide) this.position(this.take, x, y);
  }

  private position(el: HTMLElement, x: number, y: number): void {
    const transform = 'translate3d(' + Math.round(x) + 'px, ' + Math.round(y) + 'px, 0px)';
    if (el.style.transform !== transform) el.style.transform = transform;
  }

  update(game: ShiftGame | null, snap: QueueSnapshot | null, seconds: number, lang: Lang, controls: boolean): void {
    const player = this.scene.player!;
    if (game !== this.current) {
      this.reset();
      this.current = game;
    }
    const active = !!game && game.phase === 'running' && !!snap;
    if (player.rig.container.visible !== active) player.rig.container.visible = active;
    if (this.root.hidden !== (!active || !controls)) this.root.hidden = !active || !controls;
    if (!active) {
      player.marker.visible = false;
      return;
    }
    this.language = lang;
    const c = copy[lang];
    if (this.previousFile && !game.carryingFile) {
      player.stop();
      this.feedback('miss', c.gone);
    }
    const target = player.destination;
    if (game.carryingFile && target?.kind === 'deliver') {
      const calledTo = snap.tickets.find(t => t.id === game.carryingFile)?.counterId;
      if (calledTo && target.counterId !== calledTo) player.stop();
    }
    const reached = seconds > 0 ? player.update(seconds) : null;
    if (reached?.kind === 'collect') {
      const guest = snap.tickets.find(t => t.id === reached.ticketId);
      const pos = guest && this.guestPosition(guest);
      if (pos && Math.hypot(pos.x - player.rig.container.position.x, pos.z - player.rig.container.position.z) < 1 &&
          game.collectFile(reached.ticketId)) this.feedback('pick', '');
      else this.feedback('miss', lang === 'ms' ? 'Pelanggan sudah bergerak.' : 'The guest has moved.');
    } else if (reached?.kind === 'deliver') {
      const result = game.deliverFile(reached.counterId);
      if (result) {
        this.nextOfferAt = snap.time + 1.5;
        this.scene.showCounterFeedback(reached.counterId, 'gold');
        const saved = result.seconds >= 0.1 ? result.seconds.toFixed(1).replace(/\.0$/, '') + 's ' + c.time : c.done;
        const desk = reached.counterId === 'counter_1' ? 'K1' : 'K2';
        this.feedback('done', (result.seconds >= 0.1 ? desk : result.number) + ' · ' + saved + ' · +' + result.points + ' PTS');
      }
    }
    const file = game.carryingFile;
    if (this.previousFile !== file) player.halo.material.color.setHex(file ? 0xffcf65 : 0x2af1db);
    player.showFile(!!file);
    this.previousFile = file;
    if (!controls) return;
    const guest = file ? snap.tickets.find(t => t.id === file) : null;
    const tag = guest ? c.held + ' ' + guest.number : c.you;
    if (this.tag.textContent !== tag) this.tag.textContent = tag;
    this.tag.classList.toggle('has-file', !!file);
    this.head.copy(player.rig.container.position).y = innerWidth > innerHeight ? 1.79 : 2.05;
    const p = this.scene.project(this.head);
    if (this.tag.hidden === p.visible) this.tag.hidden = !p.visible;
    this.position(this.tag, p.x, p.y - 4);
    this.updateOffer(game, snap);
    this.papers.render(game.fileReview, lang, !!snap.incident || !label('shift-moment').hidden);
    const ready = !!guest && !!game.fileReview?.ready;
    if (this.dispatch.hidden === ready) this.dispatch.hidden = !ready;
    if (!guest || !ready) return;
    const dest = player.destination;
    const status = dest?.kind === 'deliver' ? c.going : c.choose;
    if (label('file-status').textContent !== status) label('file-status').textContent = status;
    for (const [i, button] of this.buttons.entries()) {
      const counter = snap.counters[i];
      const active = snap.tickets.find(t => t.id === counter.ticketId);
      const left = Math.ceil((active?.serviceEndsAt ?? 0) - snap.time);
      const title = c.send + ' K' + (i + 1) + (left > 0 ? ' · ' + left + 's' : '');
      if (button.textContent !== title) button.textContent = title;
      const disabled = guest.counterId !== null && guest.counterId !== button.dataset.deliver;
      if (button.disabled !== disabled) button.disabled = disabled;
      button.classList.toggle('chosen', dest?.kind === 'deliver' && dest.counterId === button.dataset.deliver);
    }
  }
}
