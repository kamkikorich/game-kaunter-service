import '@fontsource-variable/manrope';
import './styles.css';
import * as THREE from 'three';
import { OfficeScene, detectGpu, QUALITY_LABELS, type QualityLevel } from './scene/OfficeScene';
import { CAMERA_VIEWS, VIEW_BY_ID } from './scene/cameraViews';
import { loadCharacterLibrary } from './scene/CharacterLibrary';
import {
  ALL_CHARACTER_ARCHETYPES,
  SHIFT_ELIGIBLE_CLERKS,
  SHIFT_ELIGIBLE_OFFICERS,
  STAFF_BY_ID,
  STAFF_ROSTER,
  STAFF_SUMMARY,
  assertRosterInvariants,
} from './data/roster';
import { OFFICE_LAYOUT, ORDERED_SEAT_IDS } from './data/layout';
import {
  SHIFT_DIFFICULTIES,
  ShiftGame,
  shiftDifficulty,
  type ShiftDifficultyDefinition,
  type ShiftDifficultyId,
  type ShiftGameConfig,
  type ShiftResult,
  type ShiftState,
} from './game/ShiftGame';
import {
  isBetterShiftRecord,
  readShiftRecords,
  saveShiftRecords,
  shiftRecordFromResult,
  type ShiftRecord,
  type ShiftRecordTable,
} from './game/shiftRecords';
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
  getShiftState: () => ReturnType<ShiftGame['getState']> | null;
  startShift: () => void;
  rotateShift: (counterId: string, staffId: string) => { ok: boolean; message: string };
  setShiftDifficulty: (id: string) => void;
  getEvents: (limit?: number) => SimEvent[];
  getStats: () => Record<string, unknown>;
  settle: (seconds?: number) => number;
  runBenchmark: (seconds?: number) => Promise<Record<string, unknown>>;
  scene: OfficeScene | null;
  sim: QueueSimulation | null;
}

type TabId = 'shift' | 'explore' | 'queue' | 'cast';
const TABS: TabId[] = ['shift', 'explore', 'queue', 'cast'];
const QUALITIES: QualityLevel[] = ['high', 'balanced', 'lite'];

const params = new URLSearchParams(window.location.search);
const initialTab = TABS.includes(params.get('tab') as TabId) ? (params.get('tab') as TabId) : 'explore';
const initialView = VIEW_BY_ID.has(params.get('view') ?? '') ? (params.get('view') as string) : 'entrance';
const initialScenario = initialTab === 'shift'
  ? 'shift'
  : SCENARIOS.some((s) => s.id === params.get('scenario') && !s.gameOnly)
    ? (params.get('scenario') as string)
    : 'busy';
const initialSpeed = [1, 2, 4].includes(Number(params.get('speed'))) ? Number(params.get('speed')) : 1;
/** Show the welcome screen only on a bare URL (or when explicitly requested). Scripts use query params and skip it. */
const introPending = (params.toString() === '' || params.get('intro') === '1') && params.get('intro') !== '0';
let labelsEnabled = params.get('labels') === '1';
let activeTab: TabId = initialTab;
let paused = initialTab === 'shift' || initialScenario === 'shift' || params.get('autoplay') === '0' || introPending;
let speed = initialSpeed;
let scenarioId = initialScenario;
const initialDifficulty = params.get('difficulty');
const startingDifficulty: ShiftDifficultyId = SHIFT_DIFFICULTIES.some((d) => d.id === initialDifficulty)
  ? (initialDifficulty as ShiftDifficultyId)
  : 'standard';
let activeShiftDifficultyId: ShiftDifficultyId = startingDifficulty;
let scene: OfficeScene | null = null;
let sim: QueueSimulation | null = null;
let snapshot: QueueSnapshot | null = null;
let shiftGame: ShiftGame | null = null;
let shiftRecords: ShiftRecordTable = {};
let shiftRotating = false;
let shiftMessageText = '';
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

const SHIFT_ELIGIBILITY = { officer: SHIFT_ELIGIBLE_OFFICERS, clerk: SHIFT_ELIGIBLE_CLERKS };

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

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
  const normal = SCENARIOS.filter((s) => !s.gameOnly);
  sel.innerHTML = normal.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')
    + '<option value="shift" disabled>Shift Challenge (game tab)</option>';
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
  const liveCounters = snapshot?.counters ?? [];
  list.innerHTML = STAFF_ROSTER.map((s, i) => {
    const liveCounter = liveCounters.find((c) => c.staffId === s.id);
    let roleTag: string;
    if (liveCounter) {
      roleTag = `${liveCounter.label} · ${COUNTER_ROLE_LABEL[liveCounter.role]}`;
    } else if (s.assignment.kind === 'counter') {
      const desk = OFFICE_LAYOUT.desks.find((d) => d.id === s.deskId);
      roleTag = desk ? `Pod ${desk.pod} · Desk ${s.deskId}` : 'Pod desk';
    } else {
      roleTag = staffLocation(s).label;
    }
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
  if (tab === 'shift') {
    if (ready) ensureShiftSetup();
    renderShiftUI();
    queueDirty = false;
  } else if (tab === 'queue') {
    renderQueueUI();
    queueDirty = false;
  } else if (tab === 'cast') {
    buildRosterList();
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

function dismissIntro(mode: 'queue' | 'explore'): void {
  hideOverlay('intro', false);
  if (mode === 'queue') {
    setTab('queue');
    paused = false;
    updatePlayUi();
  } else {
    setTab('explore');
  }
  document.getElementById(mode === 'queue' ? 'tab-btn-queue' : 'tab-btn-explore')?.focus();
}

function startShiftFromIntro(): void {
  hideOverlay('intro', false);
  setTab('shift');
  startShift();
  document.getElementById('tab-btn-shift')?.focus();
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
  $('help-open-shift').addEventListener('click', () => {
    hideOverlay('help');
    setTab('shift');
    document.getElementById('tab-btn-shift')?.focus();
  });
  $('help').addEventListener('click', (event) => {
    if (event.target === $('help')) hideOverlay('help');
  });
  $('intro-shift-choice').addEventListener('click', () => startShiftFromIntro());
  $('intro-queue-choice').addEventListener('click', () => dismissIntro('queue'));
  $('intro-explore-choice').addEventListener('click', () => dismissIntro('explore'));
}

// ----------------------------------------------------------------------------- shift challenge
function currentShiftDifficulty(): ShiftDifficultyDefinition {
  return shiftDifficulty(activeShiftDifficultyId);
}

function shiftStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function loadShiftRecords(): void {
  shiftRecords = readShiftRecords(shiftStorage());
}

function formatShiftRecord(record: ShiftRecord | undefined): string {
  if (!record) return 'belum ada';
  const stars = '★'.repeat(record.stars) + '☆'.repeat(Math.max(0, 3 - record.stars));
  const avg = record.avgWaitSeconds === null ? '–' : `${Math.round(record.avgWaitSeconds)} s`;
  return `${stars} · tenaga min ${record.minCounterEnergy}% · purata ${avg}`;
}

/** Persist a new local best after a passed shift. Failed runs and worse scores do not overwrite records. */
function recordShiftCompletion(): void {
  if (!shiftGame) return;
  const result = shiftGame.getState().result;
  if (!result || !result.passed) return;
  const def = currentShiftDifficulty();
  const record = shiftRecordFromResult(def.id, result);
  if (!record) return;
  if (!isBetterShiftRecord(record, shiftRecords[def.id])) return;
  shiftRecords = { ...shiftRecords, [def.id]: record };
  saveShiftRecords(shiftRecords, shiftStorage());
}

function buildShiftDifficultyButtons(): void {
  const host = $('shift-difficulty');
  host.innerHTML = SHIFT_DIFFICULTIES.map((def) => {
    const cfg = def.config;
    const title = `${def.label}: sasaran ${cfg.targetServed} pelanggan, tenaga min ≥${cfg.minEnergyToPass}%, ${cfg.maxRotations} pertukaran`;
    return `<button class="shift-diff" type="button" data-difficulty="${esc(def.id)}" aria-pressed="false" title="${esc(title)}">${esc(def.label)}</button>`;
  }).join('');
  syncShiftDifficultyButtons(currentShiftDifficulty());
}

function syncShiftDifficultyButtons(def: ShiftDifficultyDefinition): void {
  document.querySelectorAll<HTMLButtonElement>('#shift-difficulty [data-difficulty]').forEach((button) => {
    const active = button.dataset.difficulty === def.id;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function applyShiftConfigTexts(def: ShiftDifficultyDefinition): void {
  const cfg = def.config;
  const minutes = cfg.durationSeconds / 60;
  $('shift-rule-target').textContent = `Selesaikan ${cfg.targetServed} pelanggan dan pastikan tenaga terendah mana-mana staf kaunter sepanjang syif tidak jatuh bawah ${cfg.minEnergyToPass}%.`;
  $('shift-rule-energy').textContent = `Di kaunter: −${cfg.counterDrainPerSecond}% sesaat. Di meja: +${cfg.offCounterRecoveryPerSecond}% sesaat. Bawah ${cfg.fatigueSoftAt}% → perkhidmatan ${Math.round((cfg.fatigueSoftPace - 1) * 100)}% lebih perlahan; bawah ${cfg.fatigueHardAt}% → ${Math.round((cfg.fatigueHardPace - 1) * 100)}% lebih perlahan.`;
  $('shift-rule-turns').textContent = `Anda ada ${cfg.maxRotations} pertukaran. Pilih pengganti yang layak dan tekan Ganti. Kaunter mesti kekal 1 pegawai + 1 kerani.`;
  $('shift-rule-stars').textContent = `1 bintang untuk lulus; +1 jika purata menunggu ≤${cfg.calmWaitTarget} s; +1 jika tenaga terendah sepanjang syif ≥${cfg.calmEnergyTarget}%.`;
  $('shift-target').textContent = String(cfg.targetServed);
  $('shift-difficulty-note').textContent = `${def.label}: sasaran ${cfg.targetServed} pelanggan · tenaga min ≥${cfg.minEnergyToPass}% · ${cfg.maxRotations} pertukaran · ${minutes} minit`;
  $('shift-progress').setAttribute('aria-valuemax', String(cfg.durationSeconds));
  syncShiftDifficultyButtons(def);
  const helpCopy = document.getElementById('help-shift-copy');
  if (helpCopy) {
    helpCopy.innerHTML = `Tab Shift (tahap <b>${esc(def.label)}</b>): tekan <b>Mula Syif</b>. Anda ada ${minutes} minit untuk menyelesaikan <b>${cfg.targetServed} pelanggan</b> dan memastikan tenaga terendah mana-mana staf kaunter sepanjang syif <b>≥${cfg.minEnergyToPass}%</b>. Tenaga turun semasa di kaunter dan pulih di meja; di bawah ${cfg.fatigueSoftAt}% perkhidmatan jadi lebih perlahan. Anda ada <b>${cfg.maxRotations} pertukaran</b> — pilih pengganti dan tekan <b>Ganti</b>. Kaunter sentiasa 1 pegawai + 1 kerani. Bintang: 1 untuk lulus, +1 jika purata menunggu ≤${cfg.calmWaitTarget} s, +1 jika tenaga terendah sepanjang syif ≥${cfg.calmEnergyTarget}%. Pilih tahap Latihan, Piawai atau Puncak sebelum syif bermula. Rekod terbaik setiap tahap disimpan secara setempat dalam pelayar ini sahaja.`;
  }
}

function syncSceneToSim(resetCustomers: boolean): void {
  if (!sim) return;
  if (resetCustomers) scene?.resetCustomers();
  if (snapshot) scene?.syncCustomers(snapshot);
  scene?.staffSystem?.applyCounters(snapshot?.counters ?? sim.getSnapshot().counters);
}

function initializeShiftSimulation(): void {
  scenarioId = 'shift';
  sim = new QueueSimulation(scenarioById('shift'), simConfig);
  snapshot = sim.getSnapshot();
  shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, currentShiftDifficulty().config);
  shiftRotating = false;
  shiftMessageText = '';
  paused = true;
  queueDirty = true;
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  const sel = document.getElementById('scenario-select') as HTMLSelectElement | null;
  if (sel) sel.value = 'shift';
  syncSceneToSim(true);
}

function ensureShiftSetup(): ShiftGame | null {
  if (!sim) return null;
  if (sim.scenario.id !== 'shift') {
    initializeShiftSimulation();
  } else if (!shiftGame) {
    shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, currentShiftDifficulty().config);
    shiftRotating = false;
    shiftMessageText = '';
    paused = true;
  }
  updatePlayUi();
  return shiftGame;
}

function selectShiftDifficulty(id: string): void {
  if (!sim) return;
  if (shiftGame?.phase === 'running') return;
  const def = shiftDifficulty(id);
  activeShiftDifficultyId = def.id;
  if (sim.scenario.id !== 'shift') {
    initializeShiftSimulation();
  } else {
    sim.reset();
    shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, def.config);
    shiftRotating = false;
    shiftMessageText = '';
    paused = true;
    document.getElementById('scene-wipe')?.classList.remove('is-on');
    snapshot = sim.getSnapshot();
    syncSceneToSim(true);
  }
  queueDirty = true;
  applyShiftConfigTexts(def);
  updatePlayUi();
  renderQueueUI();
  renderShiftUI();
}

function setShiftMessage(text: string): void {
  shiftMessageText = text;
  const el = document.getElementById('shift-message');
  if (el) el.textContent = text;
}

function startShift(): void {
  const game = ensureShiftSetup();
  if (!game || !sim) return;
  game.start();
  shiftRotating = false;
  shiftMessageText = '';
  paused = false;
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  snapshot = sim.getSnapshot();
  syncSceneToSim(true);
  queueDirty = true;
  updatePlayUi();
  renderQueueUI();
  renderShiftUI();
}

function toggleShiftPause(): void {
  if (!shiftGame || shiftGame.phase !== 'running') return;
  paused = !paused;
  updatePlayUi();
  renderShiftUI();
}

async function rotateShiftStaff(counterId: string, staffId: string): Promise<void> {
  if (!shiftGame || !sim || shiftRotating || shiftGame.phase !== 'running') return;
  const check = shiftGame.canRotate(counterId, staffId);
  if (!check.ok) {
    setShiftMessage(check.message);
    return;
  }
  const gameRef = shiftGame;
  const simRef = sim;
  shiftRotating = true;
  setShiftMessage('Menukar staf…');
  renderShiftUI();
  document.getElementById('scene-wipe')?.classList.add('is-on');
  await delay(160);
  let message = '';
  if (shiftGame === gameRef && sim === simRef && gameRef.phase === 'running') {
    const result = gameRef.rotate(counterId, staffId);
    message = result.message;
    if (result.ok) {
      snapshot = simRef.getSnapshot();
      scene?.staffSystem?.applyCounters(snapshot.counters);
    }
  }
  await delay(90);
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  if (shiftGame === gameRef) {
    shiftRotating = false;
    shiftMessageText = message;
    renderShiftUI();
  }
}

function bindShiftControls(): void {
  $('shift-start').addEventListener('click', () => {
    if (shiftGame?.phase === 'running') return;
    startShift();
  });
  $('shift-pause').addEventListener('click', () => toggleShiftPause());
  $('shift-difficulty').addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-difficulty]');
    if (!button || button.disabled) return;
    selectShiftDifficulty(button.dataset.difficulty ?? 'standard');
  });
  $('shift-counters').addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-field="relief-button"]');
    if (!button || button.disabled) return;
    const card = button.closest<HTMLElement>('[data-shift-counter]');
    const select = card?.querySelector<HTMLSelectElement>('[data-field="relief"]');
    if (!card || !select || !select.value) return;
    void rotateShiftStaff(card.dataset.shiftCounter ?? '', select.value);
  });
}

function buildShiftCounters(): void {
  const host = $('shift-counters');
  host.innerHTML = '';
  for (const c of COUNTER_STAFF_CONFIG) {
    const article = document.createElement('article');
    article.className = 'shift-counter';
    article.dataset.shiftCounter = c.id;
    article.dataset.phase = 'idle';
    article.dataset.fatigue = 'fresh';
    article.innerHTML = `
      <div class="counter-top">
        <span class="counter-label">${esc(c.label.toUpperCase())}</span>
        <span class="role-pill role-${c.role}">${esc(COUNTER_ROLE_LABEL[c.role])}</span>
      </div>
      <div class="shift-worker" data-field="staff">—</div>
      <div class="shift-energy-row">
        <div class="shift-energy-track"><div class="shift-energy-fill" data-field="energy-bar"></div></div>
        <span class="shift-energy-value" data-field="energy-value">—</span>
      </div>
      <div class="shift-fatigue-label" data-field="fatigue-label">Tenaga penuh · tempo 100%</div>
      <div class="shift-ticket-line"><span data-field="ticket">Tiada pelanggan</span><span data-field="status">Sedia</span></div>
      <div class="shift-replace">
        <select class="select" data-field="relief" aria-label="Staf pengganti ${esc(c.label)}"></select>
        <button class="btn" type="button" data-field="relief-button">Ganti</button>
      </div>`;
    host.appendChild(article);
  }
}

function shiftCardStatus(phase: string): string {
  switch (phase) {
    case 'idle': return 'Sedia';
    case 'approach': return 'Ke kaunter';
    case 'service': return 'Melayan';
    case 'closing': return 'Menutup';
    default: return phase;
  }
}

function updateShiftCounters(state: ShiftState): void {
  for (const cv of state.counters) {
    const card = document.querySelector<HTMLElement>(`.shift-counter[data-shift-counter="${cv.id}"]`);
    if (!card) continue;
    card.dataset.phase = cv.phase;
    card.dataset.fatigue = cv.fatigue;
    const staff = card.querySelector<HTMLElement>('[data-field="staff"]');
    if (staff) staff.textContent = cv.staffName;
    const bar = card.querySelector<HTMLElement>('[data-field="energy-bar"]');
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, cv.stamina))}%`;
    const value = card.querySelector<HTMLElement>('[data-field="energy-value"]');
    if (value) value.textContent = `${Math.round(cv.stamina)}%`;
    const fatigue = card.querySelector<HTMLElement>('[data-field="fatigue-label"]');
    if (fatigue) {
      const pace = Math.round(cv.pace * 100);
      fatigue.textContent = cv.fatigue === 'fresh'
        ? `Cergas · tempo ${pace}%`
        : cv.fatigue === 'tired'
          ? `Letih · tempo ${pace}%`
          : `Sangat letih · tempo ${pace}%`;
    }
    const ticket = card.querySelector<HTMLElement>('[data-field="ticket"]');
    if (ticket) ticket.textContent = cv.ticketNumber ?? 'Tiada pelanggan';
    const status = card.querySelector<HTMLElement>('[data-field="status"]');
    if (status) status.textContent = shiftCardStatus(cv.phase);
    const select = card.querySelector<HTMLSelectElement>('[data-field="relief"]');
    const button = card.querySelector<HTMLButtonElement>('[data-field="relief-button"]');
    if (select && button) {
      const sig = cv.options.map((o) => o.id).join('|');
      if (select.dataset.sig !== sig) {
        select.innerHTML = cv.options.map((o) => `<option value="${esc(o.id)}">${esc(o.shortName)} · ${esc(o.badge)}</option>`).join('');
        select.dataset.sig = sig;
        if (cv.options.length) select.value = cv.options[0].id;
      }
      const canAct = state.phase === 'running' && state.rotationsLeft > 0 && !shiftRotating && cv.options.length > 0;
      select.disabled = !canAct;
      button.disabled = !canAct;
    }
  }
}

function renderShiftResult(result: ShiftResult, cfg: ShiftGameConfig, difficultyLabel: string, record: ShiftRecord | undefined): void {
  const el = $('shift-result');
  el.hidden = false;
  el.classList.toggle('is-fail', !result.passed);
  const stars = [1, 2, 3]
    .map((n) => `<span${n <= result.stars ? '' : ' class="is-empty"'}>★</span>`)
    .join('');
  const reasons: string[] = [];
  if (result.served < result.targetServed) reasons.push(`Sasaran pelanggan belum cukup (${result.served} / ${result.targetServed}).`);
  if (result.minCounterEnergy < result.energyRequired) reasons.push(`Tenaga terendah sepanjang syif ialah ${result.minCounterEnergy}%; perlu sekurang-kurangnya ${result.energyRequired}%.`);
  const body = result.passed
    ? (result.stars >= 3
        ? 'Cemerlang — sasaran dicapai dan tenaga kaunter kekal tinggi sepanjang syif.'
        : 'Anda mencapai sasaran dan memastikan tiada staf kaunter kehabisan tenaga sebelum syif tamat.')
    : reasons.join(' ');
  const avg = result.avgWaitSeconds === null ? '–' : `${Math.round(result.avgWaitSeconds)} s`;
  el.innerHTML = `
    <div class="shift-result-kicker">Keputusan syif · ${esc(difficultyLabel)}</div>
    <h3>${result.passed ? 'Syif lulus' : 'Belum lulus'}</h3>
    <p>${esc(body)}</p>
    <div class="shift-stars" role="img" aria-label="${result.stars} daripada 3 bintang">${stars}</div>
    <div class="shift-result-grid">
      <div><span>Selesai</span><strong>${result.served} / ${result.targetServed} pelanggan</strong></div>
      <div><span>Purata menunggu</span><strong>${avg}</strong></div>
      <div><span>Tenaga terendah syif</span><strong>${result.minCounterEnergy}% · perlu ≥${result.energyRequired}%</strong></div>
      <div><span>Pertukaran digunakan</span><strong>${result.rotationsUsed} / ${cfg.maxRotations}</strong></div>
    </div>
    <div class="shift-record-line${record ? '' : ' is-empty'}"><span>Rekod setempat ${esc(difficultyLabel)}</span><strong>${esc(formatShiftRecord(record))}</strong></div>`;
}

function renderShiftUI(): void {
  if (!sim || !shiftGame || sim.scenario.id !== 'shift') return;
  const state = shiftGame.getState();
  const cfg = shiftGame.config;
  const difficulty = currentShiftDifficulty();
  const result = state.result;
  const isRunning = state.phase === 'running';
  const clockSeconds = state.phase === 'briefing' ? state.durationSeconds : state.phase === 'ended' ? 0 : Math.ceil(state.remainingSeconds);
  $('shift-clock').textContent = formatClock(clockSeconds);
  $('shift-phase-label').textContent = state.phase === 'briefing'
    ? 'Briefing'
    : state.phase === 'running'
      ? (paused ? 'Dijeda' : 'Sedang berjalan')
      : (result?.passed ? 'Lulus' : 'Tamat');
  $('shift-served-headline').textContent = `${state.served} / ${state.targetServed}`;
  const elapsedFraction = state.phase === 'briefing' ? 0 : state.phase === 'ended' ? 1 : state.elapsedSeconds / state.durationSeconds;
  $('shift-progress-fill').style.width = `${Math.round(Math.max(0, Math.min(1, elapsedFraction)) * 100)}%`;
  const progress = $('shift-progress');
  progress.setAttribute('aria-valuemax', String(state.durationSeconds));
  progress.setAttribute('aria-valuenow', String(Math.max(0, Math.round(state.remainingSeconds))));
  $('shift-target').textContent = String(state.targetServed);
  $('shift-served').textContent = String(state.served);
  $('shift-avg-wait').textContent = state.avgWaitSeconds === null ? '–' : `${Math.round(state.avgWaitSeconds)}s`;
  $('shift-min-energy').textContent = `${Math.round(state.minCounterEnergy)}%`;
  $('shift-min-metric').classList.toggle(
    'is-danger',
    state.phase !== 'briefing' && state.minCounterEnergy < cfg.minEnergyToPass,
  );
  $('shift-turns').textContent = String(state.rotationsLeft);
  $('shift-brief').hidden = state.phase !== 'briefing';
  document.querySelectorAll<HTMLButtonElement>('#shift-difficulty [data-difficulty]').forEach((button) => {
    button.disabled = state.phase === 'running' || shiftRotating;
  });
  $('shift-intro-copy').innerHTML = state.phase === 'briefing'
    ? `Pilih tahap, kemudian tekan <b>Mula Syif</b>. Dua kaunter mesti sentiasa ada seorang <b>pegawai</b> dan seorang <b>kerani</b>; tenaga terendah sepanjang syif menentukan kelulusan (perlu ≥${cfg.minEnergyToPass}%).`
    : state.phase === 'running'
      ? `Kaunter sedang berjalan. Jangan biarkan tenaga mana-mana staf kaunter jatuh bawah ${cfg.minEnergyToPass}%. Bawah ${cfg.fatigueSoftAt}% perkhidmatan jadi lebih perlahan. Anda masih ada ${state.rotationsLeft} pertukaran.`
      : 'Syif tamat. Semak keputusan di atas dan tekan <b>Cuba Lagi</b> untuk mencuba semula.';

  const start = $<HTMLButtonElement>('shift-start');
  const pause = $<HTMLButtonElement>('shift-pause');
  if (isRunning) {
    start.hidden = true;
    pause.hidden = false;
    pause.textContent = paused ? 'Sambung' : 'Jeda';
    pause.disabled = shiftRotating;
  } else {
    start.hidden = false;
    pause.hidden = true;
    start.textContent = state.phase === 'ended' ? 'Cuba Lagi' : 'Mula Syif';
    start.disabled = shiftRotating;
  }

  const record = shiftRecords[difficulty.id];
  const recordLine = $('shift-record');
  recordLine.textContent = `Rekod terbaik ${difficulty.label}: ${formatShiftRecord(record)}`;
  recordLine.classList.toggle('is-empty', !record);
  if (state.phase === 'ended' && result) renderShiftResult(result, cfg, difficulty.label, record);
  else {
    $('shift-result').hidden = true;
    $('shift-result').innerHTML = '';
  }
  updateShiftCounters(state);
  $('shift-message').textContent = shiftMessageText;
}

function updatePlayUi(): void {
  const btn = $<HTMLButtonElement>('btn-play');
  const label = $('btn-play-label');
  const inShift = Boolean(shiftGame && sim?.scenario.id === 'shift');
  if (inShift && shiftGame) {
    btn.disabled = false;
    if (shiftGame.phase === 'briefing') {
      label.textContent = 'Start';
      btn.classList.add('is-paused');
      btn.setAttribute('aria-label', 'Start shift challenge');
    } else if (shiftGame.phase === 'ended') {
      label.textContent = 'Done';
      btn.classList.add('is-paused');
      btn.disabled = true;
      btn.setAttribute('aria-label', 'Shift finished');
    } else {
      label.textContent = paused ? 'Resume' : 'Pause';
      btn.classList.toggle('is-paused', paused);
      btn.setAttribute('aria-label', paused ? 'Resume shift' : 'Pause shift');
    }
  } else {
    btn.disabled = false;
    label.textContent = paused ? 'Play' : 'Pause';
    btn.classList.toggle('is-paused', paused);
    btn.setAttribute('aria-label', paused ? 'Play simulation' : 'Pause simulation');
  }
  $('tab-pulse').classList.toggle('is-paused', paused);
  const shiftPause = document.getElementById('shift-pause') as HTMLButtonElement | null;
  if (shiftPause) shiftPause.textContent = paused ? 'Sambung' : 'Jeda';
}

function selectScenario(id: string): void {
  const sc = scenarioById(id);
  scenarioId = sc.id;
  sim = new QueueSimulation(sc, simConfig);
  shiftGame = null;
  shiftRotating = false;
  shiftMessageText = '';
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  paused = Boolean(sc.gameOnly);
  snapshot = sim.getSnapshot();
  if (sc.gameOnly) shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, currentShiftDifficulty().config);
  syncSceneToSim(true);
  const sel = $<HTMLSelectElement>('scenario-select');
  sel.value = sc.id;
  queueDirty = true;
  updatePlayUi();
  renderQueueUI();
  if (shiftGame) renderShiftUI();
}

function resetSimulation(): void {
  if (!sim) return;
  sim.reset();
  if (shiftGame && sim.scenario.id === 'shift') {
    shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, currentShiftDifficulty().config);
    shiftRotating = false;
    shiftMessageText = '';
    paused = true;
    document.getElementById('scene-wipe')?.classList.remove('is-on');
  }
  snapshot = sim.getSnapshot();
  syncSceneToSim(true);
  queueDirty = true;
  updatePlayUi();
  renderQueueUI();
  if (shiftGame) renderShiftUI();
}

function stepSimulation(seconds: number): void {
  if (!sim) return;
  if (shiftGame && sim.scenario.id === 'shift') {
    if (shiftGame.phase !== 'running') return;
    shiftGame.tick(seconds);
    snapshot = sim.getSnapshot();
    scene?.syncCustomers(snapshot);
    if ((shiftGame.phase as string) === 'ended') {
      shiftMessageText = '';
      recordShiftCompletion();
      if (!paused) {
        paused = true;
        updatePlayUi();
      }
    }
    queueDirty = true;
    renderQueueUI();
    renderShiftUI();
    return;
  }
  sim.advance(seconds);
  snapshot = sim.getSnapshot();
  scene?.syncCustomers(snapshot);
  queueDirty = true;
  renderQueueUI();
}

function bindSimulationControls(): void {
  $('btn-play').addEventListener('click', () => {
    if (shiftGame && sim?.scenario.id === 'shift') {
      if (shiftGame.phase === 'briefing') {
        startShift();
        return;
      }
      if (shiftGame.phase === 'ended') return;
      toggleShiftPause();
      return;
    }
    paused = !paused;
    updatePlayUi();
  });
  $('btn-step').addEventListener('click', () => {
    if (shiftGame && sim?.scenario.id === 'shift' && shiftGame.phase !== 'running') return;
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
    const staffEl = card.querySelector<HTMLElement>('.counter-staff');
    if (staffEl) staffEl.textContent = STAFF_BY_ID.get(c.staffId)?.name ?? c.staffId;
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
  buildShiftCounters();
  buildShiftDifficultyButtons();
  buildRosterList();
  buildLabels();
  bindTabs();
  bindOnboarding();
  bindSimulationControls();
  bindShiftControls();
  bindExploreControls();
  setSpeed(initialSpeed);
  loadShiftRecords();
  applyShiftConfigTexts(currentShiftDifficulty());

  sim = new QueueSimulation(scenarioById(scenarioId), simConfig);
  snapshot = sim.getSnapshot();
  if (sim.scenario.id === 'shift') {
    shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, currentShiftDifficulty().config);
    paused = true;
    $<HTMLSelectElement>('scenario-select').value = 'shift';
  }
  updatePlayUi();
  renderQueueUI();
  if (shiftGame) renderShiftUI();
  setTab(initialTab);

  const probe = detectGpu();
  const qParam = params.get('quality') as QualityLevel | null;
  const initialQuality: QualityLevel = qParam && QUALITIES.includes(qParam) ? qParam : probe.software ? 'lite' : 'high';
  updateLoading(probe.software ? 'Software WebGL detected — using Lite defaults…' : 'Hardware WebGL detected — preparing High quality…', 0.04);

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
  updateLoading('Placing staff, opening counters and preparing the floor…', 0.97);

  scene.setView(activeViewId, { instant: true, silent: true });
  const currentView = VIEW_BY_ID.get(activeViewId)!;
  applyViewUi(activeViewId, Boolean(currentView.cutaway));
  scene.syncCustomers(snapshot);
  scene.staffSystem?.applyCounters(snapshot.counters);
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
    // The simulation clock follows wall time more closely than animations do, so a slow or
    // software-rendered browser still advances the shift timer/queue in near real time.
    const simDt = Math.min(1, Math.max(0, realDt));
    if (benchmark?.active) benchmark.intervals.push(realDt * 1000);
    if (sim && !paused) {
      const before = snapshot?.time ?? 0;
      let shiftFinished = false;
      if (shiftGame && sim.scenario.id === 'shift') {
        if (shiftGame.phase === 'running') {
          shiftGame.tick(simDt * speed);
          if ((shiftGame.phase as string) === 'ended') shiftFinished = true;
        }
      } else {
        sim.tick(simDt * speed);
      }
      const next = sim.getSnapshot();
      if (next.time !== before) {
        snapshot = next;
        scene?.syncCustomers(snapshot);
        queueDirty = true;
      }
      if (shiftFinished) {
        paused = true;
        shiftMessageText = '';
        recordShiftCompletion();
        updatePlayUi();
        queueDirty = true;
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
        } else if (activeTab === 'shift') {
          renderShiftUI();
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
      if (shiftGame) renderShiftUI();
    },
    setSpeed: (value) => setSpeed(value),
    selectScenario: (id) => selectScenario(id),
    reset: () => resetSimulation(),
    step: (secondsValue) => stepSimulation(secondsValue),
    getSnapshot: () => sim!.getSnapshot(),
    getShiftState: () => (shiftGame && sim?.scenario.id === 'shift' ? shiftGame.getState() : null),
    startShift: () => startShift(),
    rotateShift: (counterId, staffId) => {
      if (!shiftGame || !sim || sim.scenario.id !== 'shift') return { ok: false, message: 'Tiada syif aktif.' };
      const result = shiftGame.rotate(counterId, staffId);
      if (result.ok) {
        snapshot = sim.getSnapshot();
        scene?.staffSystem?.applyCounters(snapshot.counters);
        queueDirty = true;
        renderQueueUI();
        renderShiftUI();
      }
      return result;
    },
    setShiftDifficulty: (id) => selectShiftDifficulty(id),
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
      shiftPhase: shiftGame?.phase ?? null,
      shiftElapsed: shiftGame?.phase === 'running' ? shiftGame.elapsedSeconds : null,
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
