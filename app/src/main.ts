import '@fontsource-variable/manrope';
import './styles.css';
import * as THREE from 'three';
import { OfficeScene, detectGpu, QUALITY_LABELS, type QualityLevel } from './scene/OfficeScene';
import { CAMERA_VIEWS, VIEW_BY_ID } from './scene/cameraViews';
import { loadCharacterLibrary } from './scene/CharacterLibrary';
import {
  ALL_CHARACTER_ARCHETYPES,
  STAFF_BY_ID,
  STAFF_ROSTER,
  STAFF_SUMMARY,
  assertRosterInvariants,
} from './data/roster';
import { ORDERED_SEAT_IDS } from './data/layout';
import {
  COUNTER_ROLE_LABEL,
  COUNTER_STAFF_CONFIG,
  DEFAULT_OVERFLOW_CAPACITY,
  DEFAULT_QUEUE_CAPACITY,
  QueueSimulation,
  SCENARIOS,
  scenarioById,
  validateCounterStaffing,
  type CounterRole,
  type QueueSimConfig,
  type QueueSnapshot,
  type SimEvent,
  type TicketSnapshot,
} from './sim/queue';
import { staffLocation } from './scene/StaffSystem';

declare global {
  interface Window {
    __OFFICE__?: OfficeDebugApi;
  }
}

interface OfficeDebugApi {
  ready: boolean;
  error: string | null;
  gpu: ReturnType<typeof detectGpu> | null;
  setView: (id: string, opts?: { instant?: boolean }) => void;
  setTab: (tab: TabId) => void;
  setQuality: (quality: QualityLevel) => void;
  setCutaway: (hidden: boolean) => void;
  setLabels: (enabled: boolean) => void;
  setPaused: (paused: boolean) => void;
  setSpeed: (speed: number) => void;
  selectScenario: (id: string) => void;
  reset: () => void;
  step: (seconds: number) => void;
  getSnapshot: () => QueueSnapshot;
  getEvents: (limit?: number) => SimEvent[];
  getStats: () => Record<string, unknown>;
  settle: (seconds?: number) => number;
  runBenchmark: (seconds?: number) => Promise<Record<string, unknown>>;
  scene: OfficeScene | null;
  sim: QueueSimulation | null;
}

type TabId = 'explore' | 'queue' | 'cast';
const TABS: TabId[] = ['explore', 'queue', 'cast'];
const QUALITIES: QualityLevel[] = ['high', 'balanced', 'lite'];

const params = new URLSearchParams(window.location.search);
const initialTab = TABS.includes(params.get('tab') as TabId) ? (params.get('tab') as TabId) : 'explore';
const initialView = VIEW_BY_ID.has(params.get('view') ?? '') ? (params.get('view') as string) : 'entrance';
const initialScenario = SCENARIOS.some((s) => s.id === params.get('scenario')) ? (params.get('scenario') as string) : 'busy';
const initialSpeed = [1, 2, 4].includes(Number(params.get('speed'))) ? Number(params.get('speed')) : 1;
/** Show the welcome screen only on a bare URL (or when explicitly requested). Scripts use query params and skip it. */
const introPending = (params.toString() === '' || params.get('intro') === '1') && params.get('intro') !== '0';
let labelsEnabled = params.get('labels') === '1';
let activeTab: TabId = initialTab;
let paused = params.get('autoplay') === '0' || introPending;
let speed = initialSpeed;
let scenarioId = initialScenario;
let scene: OfficeScene | null = null;
let sim: QueueSimulation | null = null;
let snapshot: QueueSnapshot | null = null;
let queueDirty = true;
let ready = false;
let fatalError: string | null = null;
let frameCounter = 0;
let fpsWindowTime = 0;
let liveFps = 0;
let uiRefreshTimer = 0;
let activeViewId = initialView;
let cutawayState = Boolean(VIEW_BY_ID.get(initialView)?.cutaway);
let benchmark: { active: boolean; start: number; intervals: number[] } | null = null;
let debugApi: OfficeDebugApi | null = null;
let overlayReturnFocus: HTMLElement | null = null;

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element #${id}`);
  return el as T;
};

function esc(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function initialsFor(name: string): string {
  const words = name.replace(/^(Puan|Encik)\s+/i, '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0][0] ?? '';
  const last = words.length > 1 ? words[words.length - 1][0] ?? '' : '';
  return `${first}${last}`.toUpperCase();
}

function validateConfigAgainstRoster(): void {
  assertRosterInvariants();
  validateCounterStaffing(COUNTER_STAFF_CONFIG);
  for (const c of COUNTER_STAFF_CONFIG) {
    const staff = STAFF_BY_ID.get(c.staffId);
    if (!staff) throw new Error(`Counter staff ${c.staffId} is missing from the roster`);
    if (staff.assignment.kind !== 'counter' || staff.assignment.counterId !== c.id) {
      throw new Error(`Counter ${c.id} staff assignment does not match the roster`);
    }
    if (staff.counterRole !== c.role) throw new Error(`Counter role mismatch for ${staff.id}`);
  }
}

const simConfig: QueueSimConfig = {
  counters: COUNTER_STAFF_CONFIG.map((c) => ({ ...c })),
  seatIds: [...ORDERED_SEAT_IDS],
  queueCapacity: DEFAULT_QUEUE_CAPACITY,
  overflowCapacity: DEFAULT_OVERFLOW_CAPACITY,
};

// ----------------------------------------------------------------------------- static UI
function buildViewButtons(): void {
  const grid = $('view-grid');
  grid.innerHTML = '';
  for (const v of CAMERA_VIEWS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'view-btn';
    btn.dataset.view = v.id;
    btn.title = v.description;
    btn.innerHTML = `<span class="view-dot" aria-hidden="true"></span><span>${esc(v.short)}</span>`;
    btn.addEventListener('click', () => {
      if (!scene) return;
      officeSetView(v.id);
    });
    grid.appendChild(btn);
  }
}

function officeSetView(id: string, opts?: { instant?: boolean }): void {
  const view = VIEW_BY_ID.get(id);
  if (!view || !scene) return;
  scene.setView(id, opts);
}

function applyViewUi(id: string, cutaway: boolean): void {
  const def = VIEW_BY_ID.get(id);
  if (!def) return;
  activeViewId = id;
  cutawayState = cutaway;
  document.querySelectorAll<HTMLButtonElement>('.view-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === id);
    btn.setAttribute('aria-pressed', btn.dataset.view === id ? 'true' : 'false');
  });
  $('caption-title').textContent = def.name;
  $('caption-desc').textContent = def.description;
  $('caption-kicker').textContent = def.top ? 'Cutaway floor plan · ceiling hidden' : 'Viewpoint';
  $('chip-view').textContent = def.short;
  ($('toggle-cutaway') as HTMLInputElement).checked = cutaway;
}

function buildScenarioSelect(): void {
  const sel = $<HTMLSelectElement>('scenario-select');
  sel.innerHTML = SCENARIOS.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  sel.value = scenarioId;
  sel.addEventListener('change', () => selectScenario(sel.value));
}

function buildCounterCards(): void {
  const grid = $('counter-grid');
  grid.innerHTML = COUNTER_STAFF_CONFIG.map((c) => {
    const staff = STAFF_BY_ID.get(c.staffId);
    return `
      <article class="counter-card" data-counter="${esc(c.id)}">
        <div class="counter-top">
          <span class="counter-label">${esc(c.label.toUpperCase())}</span>
          <span class="role-pill role-${c.role}">${COUNTER_ROLE_LABEL[c.role]}</span>
        </div>
        <div class="counter-staff">${esc(staff?.name ?? c.staffId)}</div>
        <div class="counter-ticket-row">
          <span class="counter-ticket" data-field="ticket">—</span>
          <span class="counter-state" data-field="status">Ready</span>
        </div>
        <div class="counter-foot">
          <span data-field="category">No guest at counter</span>
          <span class="counter-served" data-field="served">0 served</span>
        </div>
      </article>`;
  }).join('');
}

function buildRosterList(): void {
  const list = $('roster-list');
  const summary = $('cast-summary');
  summary.innerHTML = `
    <span class="mini-chip"><strong>${STAFF_SUMMARY.total}</strong> staff</span>
    <span class="mini-chip">${STAFF_SUMMARY.female} female · ${STAFF_SUMMARY.male} male</span>
    <span class="mini-chip"><strong>${STAFF_SUMMARY.counterStaff}</strong> at counters</span>
    <span class="mini-chip"><strong>${STAFF_SUMMARY.managers}</strong> manager</span>
    <span class="mini-chip"><strong>${STAFF_SUMMARY.deskStaff}</strong> at pod desks</span>`;
  $('cast-summary-meta').textContent = `${STAFF_SUMMARY.total} fictional people · 4 customer prototypes`;
  list.innerHTML = STAFF_ROSTER.map((s, i) => {
    const loc = staffLocation(s);
    const roleTag = loc.label;
    return `
      <div class="roster-row" style="--i:${i}">
        <div class="avatar" aria-hidden="true">${esc(initialsFor(s.name))}</div>
        <div class="roster-main">
          <div class="roster-name">${esc(s.name)} <span class="badge-code">${esc(s.badge)}</span></div>
          <div class="roster-role">${esc(s.role)} · ${esc(s.unit)}</div>
        </div>
        <div class="roster-loc">${esc(roleTag)}</div>
      </div>`;
  }).join('');
}

function buildLabels(): void {
  const defs: Array<{ text: string; pos: THREE.Vector3; accent?: boolean; topOnly?: boolean }> = [
    { text: 'Entrance', pos: new THREE.Vector3(0, 2.55, 8.9) },
    { text: 'Customer kiosks', pos: new THREE.Vector3(-10.05, 2.35, 7.2) },
    { text: 'Consultation', pos: new THREE.Vector3(-8.3, 2.35, 3.9) },
    { text: 'Counter 1 · Officer', pos: new THREE.Vector3(-2.42, 2.5, 1.95), accent: true },
    { text: 'Counter 2 · Clerk', pos: new THREE.Vector3(2.42, 2.5, 1.95), accent: true },
    // Room tags are only shown in the cutaway plan, where they do not overlap foreground objects.
    { text: 'Staff workstations', pos: new THREE.Vector3(0, 1.2, -1.8), topOnly: true },
    { text: 'Manager office', pos: new THREE.Vector3(-9.0, 1.2, -6.4), topOnly: true },
    { text: 'Document archive', pos: new THREE.Vector3(9.0, 1.2, -6.8), topOnly: true },
    { text: 'Staff pantry', pos: new THREE.Vector3(0, 1.2, -7.4), topOnly: true },
  ];
  const layer = $('labels');
  layer.innerHTML = '';
  for (const def of defs) {
    const el = document.createElement('div');
    el.className = `scene-label${def.accent ? ' scene-label-accent' : ''}${def.topOnly ? ' scene-label-top' : ''}`;
    el.textContent = def.text;
    el.dataset.anchor = `${def.pos.x},${def.pos.y},${def.pos.z}`;
    if (def.topOnly) el.dataset.topOnly = '1';
    layer.appendChild(el);
  }
}

function updateLabels(): void {
  const layer = $('labels');
  layer.classList.toggle('is-off', !labelsEnabled);
  if (!labelsEnabled || !scene) return;
  const els = layer.children;
  for (let i = 0; i < els.length; i += 1) {
    const el = els[i] as HTMLElement;
    if (el.dataset.topOnly === '1' && activeViewId !== 'top') {
      el.style.opacity = '0';
      continue;
    }
    const [x, y, z] = (el.dataset.anchor ?? '0,0,0').split(',').map(Number);
    const p = scene.project(new THREE.Vector3(x, y, z));
    if (!p.visible) {
      el.style.opacity = '0';
      continue;
    }
    el.style.opacity = '1';
    el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
}

// ----------------------------------------------------------------------------- tabs & controls
function setTab(tab: TabId): void {
  activeTab = tab;
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((b) => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  for (const id of TABS) {
    const pane = $(`pane-${id}`);
    pane.hidden = id !== tab;
    pane.classList.toggle('is-active', id === tab);
  }
  $('panel-body').scrollTop = 0;
  if (tab === 'queue') {
    renderQueueUI();
    queueDirty = false;
  }
}

function bindTabs(): void {
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab as TabId));
  });
}

// ----------------------------------------------------------------------------- onboarding & help
function visibleOverlay(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.overlay:not([hidden])');
}

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'),
  ).filter((el) => el.offsetParent !== null);
}

function openOverlay(id: string): void {
  const el = $(id);
  if (!el.hidden) return;
  const active = document.activeElement;
  overlayReturnFocus = active instanceof HTMLElement && !el.contains(active) ? active : null;
  el.hidden = false;
  const preferred = el.querySelector<HTMLElement>('[data-autofocus]') ?? focusableIn(el)[0];
  preferred?.focus();
}

function hideOverlay(id: string, restoreFocus = true): void {
  const el = $(id);
  if (el.hidden) return;
  el.hidden = true;
  if (restoreFocus && overlayReturnFocus && document.contains(overlayReturnFocus)) {
    overlayReturnFocus.focus();
  }
  if (!visibleOverlay()) overlayReturnFocus = null;
}

function trapOverlayFocus(event: KeyboardEvent, overlay: HTMLElement): void {
  const items = focusableIn(overlay);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function dismissIntro(startQueue: boolean): void {
  hideOverlay('intro', false);
  if (startQueue) {
    setTab('queue');
    paused = false;
    updatePlayUi();
  } else {
    setTab('explore');
  }
  const tab = document.getElementById(startQueue ? 'tab-btn-queue' : 'tab-btn-explore');
  tab?.focus();
}

function bindOnboarding(): void {
  $('btn-help').addEventListener('click', () => openOverlay('help'));
  $('help-close').addEventListener('click', () => hideOverlay('help'));
  $('help-close-2').addEventListener('click', () => hideOverlay('help'));
  $('help-open-queue').addEventListener('click', () => {
    hideOverlay('help');
    setTab('queue');
    document.getElementById('tab-btn-queue')?.focus();
  });
  $('help').addEventListener('click', (event) => {
    if (event.target === $('help')) hideOverlay('help');
  });
  $('intro-queue-choice').addEventListener('click', () => dismissIntro(true));
  $('intro-explore-choice').addEventListener('click', () => dismissIntro(false));
}

function updatePlayUi(): void {
  const btn = $('btn-play');
  const label = $('btn-play-label');
  label.textContent = paused ? 'Play' : 'Pause';
  btn.classList.toggle('is-paused', paused);
  btn.setAttribute('aria-label', paused ? 'Play simulation' : 'Pause simulation');
  $('tab-pulse').classList.toggle('is-paused', paused);
}

function selectScenario(id: string): void {
  const sc = scenarioById(id);
  scenarioId = sc.id;
  sim = new QueueSimulation(sc, simConfig);
  paused = false;
  snapshot = sim.getSnapshot();
  scene?.resetCustomers();
  scene?.syncCustomers(snapshot);
  $<HTMLSelectElement>('scenario-select').value = sc.id;
  updatePlayUi();
  renderQueueUI();
}

function resetSimulation(): void {
  if (!sim) return;
  sim.reset();
  snapshot = sim.getSnapshot();
  scene?.resetCustomers();
  scene?.syncCustomers(snapshot);
  renderQueueUI();
}

function stepSimulation(seconds: number): void {
  if (!sim) return;
  sim.advance(seconds);
  snapshot = sim.getSnapshot();
  scene?.syncCustomers(snapshot);
  renderQueueUI();
}

function bindSimulationControls(): void {
  $('btn-play').addEventListener('click', () => {
    paused = !paused;
    updatePlayUi();
  });
  $('btn-step').addEventListener('click', () => {
    paused = true;
    updatePlayUi();
    stepSimulation(5);
  });
  $('btn-reset').addEventListener('click', () => resetSimulation());
  document.querySelectorAll<HTMLButtonElement>('.speed').forEach((btn) => {
    btn.addEventListener('click', () => setSpeed(Number(btn.dataset.speed) || 1));
  });
}

function setSpeed(next: number): void {
  speed = [1, 2, 4].includes(next) ? next : 1;
  document.querySelectorAll<HTMLButtonElement>('.speed').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.speed) === speed);
  });
}

function bindExploreControls(): void {
  const cut = $<HTMLInputElement>('toggle-cutaway');
  cut.addEventListener('change', () => {
    if (!scene) return;
    scene.setCutaway(cut.checked);
  });
  const labels = $<HTMLInputElement>('toggle-labels');
  labels.checked = labelsEnabled;
  labels.addEventListener('change', () => {
    labelsEnabled = labels.checked;
  });
  const q = $<HTMLSelectElement>('quality-select');
  q.addEventListener('change', () => {
    setQuality(q.value as QualityLevel);
  });
}

function setQuality(quality: QualityLevel): void {
  if (!QUALITIES.includes(quality)) return;
  if (scene) scene.setQuality(quality);
  $<HTMLSelectElement>('quality-select').value = quality;
  queueDirty = true;
  refreshPerfLabels(true);
}

// ----------------------------------------------------------------------------- queue rendering
function stateLabel(ticket: TicketSnapshot): string {
  switch (ticket.state) {
    case 'checkin':
      return 'At kiosk';
    case 'waiting': {
      const loc = ticket.location;
      if (loc.kind === 'queue') return `Waiting · lane ${loc.index + 1}`;
      if (loc.kind === 'seat') return 'Waiting · seated';
      if (loc.kind === 'overflow') return 'Waiting · overflow';
      return 'Waiting';
    }
    case 'called':
      return `Called → ${ticket.counterId === 'counter_2' ? 'Counter 2' : 'Counter 1'}`;
    case 'serving':
      return `Serving · ${ticket.counterId === 'counter_2' ? 'Counter 2' : 'Counter 1'}`;
    case 'leaving':
      return 'Leaving';
    default:
      return ticket.state;
  }
}

function phaseLabel(phase: string): string {
  switch (phase) {
    case 'idle': return 'Ready';
    case 'approach': return 'Guest walking';
    case 'service': return 'Serving';
    case 'closing': return 'Closing';
    default: return phase;
  }
}

function renderQueueUI(): void {
  if (!snapshot) return;
  const snap = snapshot;
  const sc = scenarioById(snap.scenarioId);
  $('scenario-desc').textContent = sc.description;
  $('scenario-timer').textContent = formatClock(snap.stats.elapsedSeconds);
  $<HTMLSelectElement>('scenario-select').value = sc.id;

  // Counters
  for (const c of snap.counters) {
    const card = document.querySelector<HTMLElement>(`.counter-card[data-counter="${c.id}"]`);
    if (!card) continue;
    const phase = c.phase;
    card.dataset.phase = phase;
    const ticketEl = card.querySelector<HTMLElement>('[data-field="ticket"]')!;
    const statusEl = card.querySelector<HTMLElement>('[data-field="status"]')!;
    const catEl = card.querySelector<HTMLElement>('[data-field="category"]')!;
    const servedEl = card.querySelector<HTMLElement>('[data-field="served"]')!;
    ticketEl.textContent = c.ticketNumber ?? '—';
    statusEl.textContent = phaseLabel(phase);
    catEl.textContent = c.ticketId
      ? `${snap.tickets.find((t) => t.id === c.ticketId)?.categoryLabel ?? c.ticketCategory ?? 'Guest'} · ${COUNTER_ROLE_LABEL[c.role]}`
      : `${COUNTER_ROLE_LABEL[c.role]} ready for next guest`;
    servedEl.textContent = `${c.served} served`;
  }
  $('staffing-text').textContent = `Validated · ${snap.staffing.counterStaffCount} counter staff · 1 officer + 1 clerk`;

  // Stats
  const st = snap.stats;
  $('stat-waiting').textContent = String(st.waiting);
  $('stat-waiting-sub').textContent = `${st.queueWaiting} in lane · ${st.overflowWaiting} overflow`;
  $('stat-seated').textContent = String(st.seatedWaiting);
  $('stat-seated-sub').textContent = 'of 16 seats';
  $('stat-completed').textContent = String(st.completed);
  $('stat-completed-sub').textContent = `of ${st.arrived} arrived`;
  $('stat-wait').textContent = st.avgWaitSeconds === null ? '–' : `${Math.round(st.avgWaitSeconds)} s`;
  $('stat-wait-sub').textContent = st.maxWaitSeconds === null ? 'synthetic' : `max ${Math.round(st.maxWaitSeconds)} s · synthetic`;

  // Active tickets
  const tickets = [...snap.tickets].sort((a, b) => a.sequence - b.sequence);
  $('ticket-count').textContent = `${tickets.length} active`;
  const ticketList = $('ticket-list');
  if (tickets.length === 0) {
    ticketList.innerHTML = '<div class="empty-row">No active guests — the queue is clear.</div>';
  } else {
    ticketList.innerHTML = tickets
      .map((t) => `
        <div class="ticket-row">
          <span class="ticket-dot cat-${t.category}" aria-hidden="true"></span>
          <span class="ticket-num">${esc(t.number)}</span>
          <span class="ticket-cat">${esc(t.categoryLabel)}</span>
          <span class="ticket-state state-${t.state}">${esc(stateLabel(t))}</span>
        </div>`)
      .join('');
  }

  // Events (newest first)
  const events = sim ? sim.getEvents(5).reverse() : [];
  const eventList = $('event-list');
  eventList.innerHTML = events
    .map((e) => `<div class="event-row"><span class="event-time mono">${formatClock(e.time)}</span><span class="event-msg">${esc(e.message)}</span></div>`)
    .join('');
  $('tab-pulse').classList.toggle('is-paused', paused);
  updatePlayUi();
}

// ----------------------------------------------------------------------------- performance footer
function cleanRendererName(raw: string): string {
  const s = raw.replace(/^ANGLE \(([^)]*)\)$/i, '$1').replace(/\s+/g, ' ').trim();
  if (/swiftshader/i.test(s)) return 'SwiftShader · software';
  if (/llvmpipe/i.test(s)) return 'LLVMpipe · software';
  if (/nvidia|geforce|rtx/i.test(s)) return s.replace(/^.*?(NVIDIA|GeForce|RTX)/i, '$1').slice(0, 44);
  return s.slice(0, 36) || 'WebGL';
}

function refreshPerfLabels(force = false): void {
  if (!scene) return;
  if (!force && activeTab === 'cast') return;
  const stats = scene.getStats();
  const gpuEl = $('perf-gpu');
  gpuEl.textContent = cleanRendererName(String(stats.renderer ?? ''));
  gpuEl.title = `${stats.renderer ?? ''} · ${stats.webgl2 ? 'WebGL2' : 'WebGL1'} · ${QUALITY_LABELS[scene.quality]} quality`;
  $('perf-calls').textContent = `${stats.drawCalls ?? 0} calls`;
  $('perf-tri').textContent = `${Math.round(Number(stats.triangles ?? 0) / 1000)}k tris`;
}

function updateLoading(stage: string, fraction: number): void {
  const pct = Math.max(0, Math.min(100, Math.round(fraction * 100)));
  $('load-stage').textContent = stage;
  $('load-pct').textContent = `${pct}%`;
  $('load-bar').style.width = `${pct}%`;
  const progress = document.querySelector<HTMLElement>('.progress');
  progress?.setAttribute('aria-valuenow', String(pct));
}

function showFatal(error: unknown): void {
  fatalError = error instanceof Error ? error.message : String(error);
  console.error('[PERKESO office] fatal:', error);
  if (debugApi) {
    debugApi.error = fatalError;
    debugApi.ready = false;
  }
  const ld = document.getElementById('loading');
  if (ld) { ld.classList.add('is-done'); ld.style.display = 'none'; }
  const fatal = $('fatal');
  fatal.hidden = false;
  $('fatal-message').textContent = fatalError;
}

// ----------------------------------------------------------------------------- boot
async function boot(): Promise<void> {
  validateConfigAgainstRoster();
  buildViewButtons();
  buildScenarioSelect();
  buildCounterCards();
  buildRosterList();
  buildLabels();
  bindTabs();
  bindOnboarding();
  bindSimulationControls();
  bindExploreControls();
  setTab(initialTab);
  setSpeed(initialSpeed);

  const probe = detectGpu();
  const qParam = params.get('quality') as QualityLevel | null;
  const initialQuality: QualityLevel = qParam && QUALITIES.includes(qParam) ? qParam : probe.software ? 'lite' : 'high';
  updateLoading(probe.software ? 'Software WebGL detected — using Lite defaults…' : 'Hardware WebGL detected — preparing High quality…', 0.04);

  sim = new QueueSimulation(scenarioById(scenarioId), simConfig);
  snapshot = sim.getSnapshot();
  updatePlayUi();
  renderQueueUI();

  const sceneEl = $('scene');
  scene = new OfficeScene(sceneEl, initialQuality);
  $<HTMLSelectElement>('quality-select').value = initialQuality;
  scene.onViewChanged = (id, cutaway) => applyViewUi(id, cutaway);
  scene.onOrbitStart = () => {
    $('caption-kicker').textContent = 'Free orbit · drag to explore';
  };

  updateLoading('Loading office environment (GLB)…', 0.08);
  await scene.loadEnvironment((f) => updateLoading('Loading office environment (GLB)…', 0.08 + 0.4 * f));
  updateLoading('Loading 21 character prototypes (17 staff + 4 guests)…', 0.5);
  const library = await loadCharacterLibrary(ALL_CHARACTER_ARCHETYPES, (loaded, total) => {
    updateLoading(`Loading character prototypes ${loaded} / ${total}…`, 0.5 + 0.45 * (loaded / total));
  });
  scene.initActors(library);
  updateLoading('Placing staff, opening counters and starting the queue demo…', 0.97);

  scene.setView(activeViewId, { instant: true, silent: true });
  const currentView = VIEW_BY_ID.get(activeViewId)!;
  applyViewUi(activeViewId, Boolean(currentView.cutaway));
  scene.syncCustomers(snapshot);
  setSpeed(speed);
  updatePlayUi();
  scene.render();
  scene.update(0.016);
  refreshPerfLabels(true);

  updateLoading('Ready', 1);
  await new Promise((resolve) => window.setTimeout(resolve, 220));
  $('loading').classList.add('is-done');
  window.setTimeout(() => { const el = document.getElementById('loading'); if (el) el.style.display = 'none'; }, 900);
  if (introPending) openOverlay('intro');
  ready = true;
  if (debugApi) debugApi.ready = true;
  let lastTime = performance.now();
  const loop = (now: number): void => {
    const realDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(0.1, Math.max(0, realDt));
    if (benchmark?.active) benchmark.intervals.push(realDt * 1000);
    if (sim && !paused) {
      const before = snapshot?.time ?? 0;
      sim.tick(dt * speed);
      const next = sim.getSnapshot();
      if (next.time !== before) {
        snapshot = next;
        scene?.syncCustomers(snapshot);
        if (activeTab === 'queue') {
          queueDirty = true;
        } else {
          queueDirty = true;
        }
      }
    }
    scene?.update(dt);
    scene?.render();
    updateLabels();
    frameCounter += 1;
    fpsWindowTime += realDt;
    uiRefreshTimer += realDt;
    if (uiRefreshTimer >= 0.25) {
      uiRefreshTimer = 0;
      if (queueDirty) {
        if (activeTab === 'queue') {
          renderQueueUI();
          queueDirty = false;
        }
      }
      refreshPerfLabels();
    }
    if (fpsWindowTime >= 0.5) {
      liveFps = frameCounter / fpsWindowTime;
      $('perf-fps').textContent = liveFps >= 100 ? String(Math.round(liveFps)) : liveFps.toFixed(liveFps < 10 ? 1 : 0);
      frameCounter = 0;
      fpsWindowTime = 0;
    }
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
}

async function runBenchmark(seconds = 8): Promise<Record<string, unknown>> {
  if (!scene || !ready) throw new Error('Scene is not ready');
  const duration = Math.max(2, Math.min(60, seconds));
  benchmark = { active: true, start: performance.now(), intervals: [] };
  await new Promise((resolve) => window.setTimeout(resolve, duration * 1000));
  const bench = benchmark;
  benchmark = null;
  const intervals = bench?.intervals ?? [];
  const valid = intervals.filter((v) => Number.isFinite(v) && v > 0);
  const elapsed = valid.reduce((a, b) => a + b, 0);
  const sorted = [...valid].sort((a, b) => a - b);
  const pct = (p: number): number => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : 0);
  const fps = elapsed > 0 ? valid.length / (elapsed / 1000) : 0;
  // Synchronous draw timing (forces GPU completion with gl.finish).
  const gl = scene.renderer.getContext();
  const renderTimes: number[] = [];
  for (let i = 0; i < 12; i += 1) {
    const t0 = performance.now();
    scene.update(0);
    scene.render();
    gl.finish();
    renderTimes.push(performance.now() - t0);
  }
  const rt = renderTimes.sort((a, b) => a - b);
  const stats = scene.getStats();
  return {
    ok: true,
    measuredAt: new Date().toISOString(),
    durationSeconds: duration,
    frames: valid.length,
    fps: Number(fps.toFixed(2)),
    avgFrameMs: Number((valid.length ? elapsed / valid.length : 0).toFixed(2)),
    p50FrameMs: Number(pct(0.5).toFixed(2)),
    p95FrameMs: Number(pct(0.95).toFixed(2)),
    p99FrameMs: Number(pct(0.99).toFixed(2)),
    syncRenderMsAvg: Number((rt.reduce((a, b) => a + b, 0) / rt.length).toFixed(2)),
    syncRenderMsP95: Number(rt[Math.min(rt.length - 1, Math.floor(rt.length * 0.95))].toFixed(2)),
    quality: scene.quality,
    renderer: stats.renderer,
    software: stats.software,
    webgl2: stats.webgl2,
    viewport: { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio },
    pixelRatio: stats.pixelRatio,
    drawCalls: stats.drawCalls,
    triangles: stats.triangles,
    geometries: stats.geometries,
    textures: stats.textures,
    actorCount: scene.customerSystem?.actorCount ?? 0,
    staffCount: scene.staffSystem?.actors.length ?? 0,
    simTime: snapshot?.time ?? 0,
    scenarioId: snapshot?.scenarioId ?? null,
    currentView: scene.currentViewId,
    userAgent: navigator.userAgent,
  };
}

function buildDebugApi(): OfficeDebugApi {
  const api: OfficeDebugApi = {
    ready: false,
    error: null,
    gpu: null,
    setView: (id, opts) => officeSetView(id, opts),
    setTab: (tab) => setTab(tab),
    setQuality: (quality) => setQuality(quality),
    setCutaway: (hidden) => scene?.setCutaway(hidden),
    setLabels: (enabled) => {
      labelsEnabled = enabled;
      $<HTMLInputElement>('toggle-labels').checked = enabled;
    },
    setPaused: (value) => {
      paused = value;
      updatePlayUi();
    },
    setSpeed: (value) => setSpeed(value),
    selectScenario: (id) => selectScenario(id),
    reset: () => resetSimulation(),
    step: (secondsValue) => stepSimulation(secondsValue),
    getSnapshot: () => sim!.getSnapshot(),
    getEvents: (limit = 12) => sim!.getEvents(limit),
    getStats: () => ({
      ready,
      tab: activeTab,
      view: activeViewId,
      cutaway: cutawayState,
      paused,
      speed,
      scenarioId,
      liveFps: Number(liveFps.toFixed(2)),
      simTime: snapshot?.time ?? 0,
      pausedRuntime: paused,
      scene: scene?.getStats() ?? null,
      customerActors: scene?.customerSystem?.actorCount ?? 0,
      staffActors: scene?.staffSystem?.actors.length ?? 0,
      labels: labelsEnabled,
    }),
    settle: (seconds = 10) => {
      if (!scene) return 0;
      const steps = Math.max(1, Math.ceil(seconds / 0.05));
      for (let i = 0; i < steps; i += 1) scene.update(0.05);
      return steps;
    },
    runBenchmark: (seconds = 8) => runBenchmark(seconds),
    scene: null,
    sim: null,
  };
  return api;
}

// ----------------------------------------------------------------------------- start
debugApi = buildDebugApi();
window.__OFFICE__ = debugApi;
debugApi.gpu = detectGpu();
Object.defineProperty(debugApi, 'sim', { get: () => sim, configurable: true });
Object.defineProperty(debugApi, 'scene', { get: () => scene, configurable: true });

boot().catch((error) => {
  showFatal(error);
});

window.addEventListener('keydown', (event) => {
  const open = visibleOverlay();
  if (event.key === 'Escape') {
    if (open) {
      event.preventDefault();
      hideOverlay(open.id, open.id !== 'intro');
      return;
    }
    const panel = document.querySelector<HTMLElement>('.panel');
    if (panel) panel.classList.toggle('is-collapsed');
    return;
  }
  if (event.key === 'Tab' && open) {
    trapOverlayFocus(event, open);
    return;
  }
  if (!open && event.key === '?') {
    const target = event.target as HTMLElement | null;
    if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    openOverlay('help');
  }
});
