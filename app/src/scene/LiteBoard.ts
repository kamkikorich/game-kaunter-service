import type { ShiftState } from '../game/ShiftGame';
import type { QueueSnapshot, TicketSnapshot } from '../sim/queue/types';
import { STAFF_BY_ID } from '../data/roster';
import '../lite-board.css';

const PHASES = { idle: 'Sedia', approach: 'Memanggil', service: 'Melayani', closing: 'Selesai' } as const;
const MOODS = { calm: 'Tenang', restless: 'Gelisah', angry: 'Hampir beredar' } as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function clock(seconds: number): string {
  const sec = Math.max(0, Math.ceil(seconds));
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}
function percent(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : 0;
}
function renderMeter(node: HTMLElement, value: number): void {
  const bounded = percent(value);
  node.style.setProperty('--meter-fill', bounded + '%');
  node.setAttribute('aria-valuenow', String(bounded));
}

/**
 * Read-only browser DOM game board for low-power and WebGL-unavailable devices.
 * Uses the same exact queue/shift snapshots as the 3D viewport. It does not dispatch,
 * advance time, modify scores or create a new simulation.
 */
export class LiteBoard {
  private readonly root: HTMLElement;
  private readonly status: HTMLElement;
  private readonly time: HTMLElement;
  private readonly timeLabel: HTMLElement;
  private readonly served: HTMLElement;
  private readonly waiting: HTMLElement;
  private readonly walkouts: HTMLElement;
  private readonly counterArea: HTMLElement;
  private readonly waitingArea: HTMLElement;
  private readonly arrivalNote: HTMLElement;
  private counterKey = '';
  private waitingKey = '';

  constructor(container: HTMLElement) {
    this.root = el('section', 'lite-board');
    this.root.setAttribute('aria-label', 'Pelan operasi kaunter 2D');
    this.root.innerHTML = `
      <div class="lb-topline">
        <div><h2>Ruang khidmat</h2><p>Pandangan 2D · simulasi fiksyen</p></div>
        <span class="lb-status">Sedia</span>
      </div>
      <div class="lb-stats" role="group" aria-label="Ringkasan operasi">
        <div><span data-lb-time-label>Masa</span><strong class="lb-time">00:00</strong></div>
        <div><span>Dibantu</span><strong class="lb-served">0</strong></div>
        <div><span>Menunggu</span><strong class="lb-waiting">0</strong></div>
        <div><span>Beredar</span><strong class="lb-walkouts">0</strong></div>
      </div>
      <div class="lb-floor">
        <div class="lb-room-label"><span>Kaunter perkhidmatan</span><small>Pegawai + kerani</small></div>
        <div class="lb-counters"></div>
        <div class="lb-room-divider" aria-hidden="true"></div>
        <div class="lb-wait-label">
          <div><span>Ruang menunggu</span><small>Turutan panggilan simulasi</small></div>
          <small>Bar = kesabaran</small>
        </div>
        <div class="lb-wait-list" role="list" aria-label="Pelanggan menunggu"></div>
        <div class="lb-entrance">
          <div class="lb-entrance-icon" aria-hidden="true"></div><span class="lb-arrival-note">0 sedang daftar masuk</span>
        </div>
      </div>
    `;
    container.appendChild(this.root);
    this.status = this.root.querySelector('.lb-status')!;
    this.time = this.root.querySelector('.lb-time')!;
    this.timeLabel = this.root.querySelector('[data-lb-time-label]')!;
    this.served = this.root.querySelector('.lb-served')!;
    this.waiting = this.root.querySelector('.lb-waiting')!;
    this.walkouts = this.root.querySelector('.lb-walkouts')!;
    this.counterArea = this.root.querySelector('.lb-counters')!;
    this.waitingArea = this.root.querySelector('.lb-wait-list')!;
    this.arrivalNote = this.root.querySelector('.lb-arrival-note')!;
  }

  render(snapshot: QueueSnapshot, shiftState?: ShiftState | null): void {
    this.status.textContent = shiftState
      ? shiftState.phase === 'running' ? 'Syif berjalan' : shiftState.phase === 'ended' ? 'Syif tamat' : 'Sedia untuk syif'
      : 'Demo giliran';
    this.status.dataset.phase = shiftState?.phase ?? 'demo';
    this.timeLabel.textContent = shiftState ? 'Baki masa' : 'Masa';
    this.time.textContent = clock(shiftState?.remainingSeconds ?? snapshot.time);
    this.served.textContent = shiftState
      ? `${shiftState.served}/${shiftState.targetServed}` : String(snapshot.stats.completed);
    this.waiting.textContent = String(snapshot.stats.waiting);
    this.walkouts.textContent = String(snapshot.stats.walkouts);
    this.arrivalNote.textContent = `${snapshot.stats.checkingIn} sedang daftar masuk · ${snapshot.stats.leaving} menuju keluar`;

    const counterData = snapshot.counters.map(counter => {
      const shiftCounter = shiftState?.counters.find(item => item.id === counter.id);
      return {
        ...counter,
        name: shiftCounter?.staffName ?? STAFF_BY_ID.get(counter.staffId)?.shortName ?? 'Petugas',
        stamina: shiftCounter ? percent(shiftCounter.stamina) : null,
        fatigue: shiftCounter?.fatigue ?? 'fresh',
        consultKind: shiftCounter?.consultKind ?? 'none',
      };
    });
    const counterKey = JSON.stringify(counterData.map(c => [c.id, c.name, c.role, c.phase, c.ticketNumber, c.served, c.stamina, c.fatigue, c.consultKind]));
    if (counterKey !== this.counterKey) {
      const fragment = document.createDocumentFragment();
      counterData.forEach((counter, index) => {
        const card = el('article', 'lb-counter');
        card.dataset.phase = counter.phase;
        const head = el('div', 'lb-counter-head');
        const label = el('span', 'lb-counter-label', `KAUNTER ${index + 1}`);
        const phase = el('span', 'lb-counter-state', PHASES[counter.phase]);
        head.append(label, phase);
        const person = el('div', 'lb-person');
        const avatar = el('span', 'lb-person-medallion', counter.name.replace(/^(Puan|Encik)\s+/i, '').slice(0, 1).toUpperCase());
        avatar.setAttribute('aria-hidden', 'true');
        const identity = el('div', 'lb-person-identity');
        identity.append(el('strong', '', counter.name), el('small', '', counter.role === 'officer' ? 'Pegawai' : 'Kerani'));
        person.append(avatar, identity);
        card.append(head, person);
        if (counter.stamina !== null) {
          const energy = el('div', 'lb-energy');
          energy.dataset.fatigue = counter.fatigue;
          const energyText = el('div', 'lb-energy-row');
          energyText.append(el('span', '', 'Tenaga'), el('strong', '', String(counter.stamina) + '%'));
          const meter = el('div', 'lb-meter');
          meter.setAttribute('role', 'meter');
          meter.setAttribute('aria-label', `Tenaga ${counter.name}`);
          meter.setAttribute('aria-valuemin', '0');
          meter.setAttribute('aria-valuemax', '100');
          renderMeter(meter, counter.stamina);
          energy.append(energyText, meter);
          card.appendChild(energy);
        }
        const desk = el('div', 'lb-desk');
        const customer = el('div', 'lb-desk-ticket');
        customer.append(el('small', '', counter.ticketNumber ? 'Tiket semasa' : 'Kaunter kosong'), el('strong', '', counter.ticketNumber ?? '—'));
        if (counter.consultKind !== 'none') customer.appendChild(el('small', 'lb-consult', 'Rujukan'));
        const served = el('span', 'lb-counter-served', `${counter.served} selesai`);
        desk.append(customer, served);
        card.appendChild(desk);
        fragment.appendChild(card);
      });
      this.counterArea.replaceChildren(fragment);
      this.counterKey = counterKey;
    }

    // Display every waiting guest, using the simulation's documented call order.
    const tickets = snapshot.tickets.filter(ticket => ticket.state === 'waiting').sort((a, b) =>
      b.priorityRank - a.priorityRank || (a.waitingSince ?? Infinity) - (b.waitingSince ?? Infinity) || a.sequence - b.sequence);
    const waitingKey = JSON.stringify(tickets.map(t => [t.id, t.number, t.category, percent(t.patience), t.mood, t.priorityNeed, t.priorityRank]));
    if (waitingKey !== this.waitingKey) {
      const fragment = document.createDocumentFragment();
      for (const ticket of tickets) fragment.appendChild(this.createTicket(ticket));
      if (!tickets.length) {
        fragment.appendChild(el('div', 'lb-empty', 'Ruang menunggu kosong.'));
      }
      this.waitingArea.replaceChildren(fragment);
      this.waitingKey = waitingKey;
    }
  }

  private createTicket(ticket: TicketSnapshot): HTMLElement {
    const token = el('div', 'lb-ticket');
    token.setAttribute('role', 'listitem');
    token.dataset.category = ticket.category;
    token.dataset.mood = ticket.mood;
    const top = el('div', 'lb-ticket-top');
    top.append(el('strong', '', ticket.number), el('span', 'lb-mood', MOODS[ticket.mood]));
    const detail = el('div', 'lb-ticket-detail', ticket.categoryLabel);
    token.append(top, detail);
    if (ticket.priorityRank > 0) token.appendChild(el('span', 'lb-priority', 'Diutamakan'));
    else if (ticket.priorityNeed) token.appendChild(el('span', 'lb-priority', 'Perlu perhatian'));
    const meter = el('div', 'lb-meter');
    meter.setAttribute('role', 'meter');
    meter.setAttribute('aria-label', `Kesabaran tiket ${ticket.number}`);
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', '100');
    renderMeter(meter, ticket.patience);
    token.appendChild(meter);
    return token;
  }
}
