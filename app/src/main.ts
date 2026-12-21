import '@fontsource-variable/manrope';
import './styles.css';
import type * as Three from 'three';
import type { OfficeScene, detectGpu } from './scene/OfficeScene';
import { normalizeQuality, QUALITY_LABELS, type QualityInput, type QualityLevel } from './scene/quality';
import { LiteWorld } from './scene/LiteWorld';
import './cloud-lite.css';
let Vector3: typeof Three.Vector3;
import { CAMERA_VIEWS, VIEW_BY_ID } from './scene/cameraViews';
import {
  ALL_CHARACTER_ARCHETYPES,
  SHIFT_ELIGIBLE_CLERKS,
  SHIFT_ELIGIBLE_OFFICERS,
  STAFF_BY_ID,
  STAFF_ROSTER,
  STAFF_SUMMARY,
  assertRosterInvariants,
  shiftExpertiseFor,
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
import { SoundSystem } from './audio';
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
import { staffLocation } from './data/staffLocation';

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
  setQuality: (quality: QualityInput) => void;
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
  prioritizeShift: (ticketId: string) => { ok: boolean; message: string };
  resolveShiftMoment: (optionId: string) => { ok: boolean; message: string; quality?: string; scoreDelta?: number; patienceDelta?: number };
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
const QUALITIES: QualityLevel[] = ['low', 'medium', 'high', 'ultra'];

const params = new URLSearchParams(window.location.search);
// Cloud-safe visual mode is the default; explicit 3D links and benchmarks stay available.
const lightweightMode = params.get('mode') === '2d' || (params.get('mode') !== '3d'
  && !normalizeQuality(params.get('quality')) && !params.has('view') && params.get('tab') !== 'explore');
let liteWorld: LiteWorld | null = null;
const requestedTab = TABS.includes(params.get('tab') as TabId) ? params.get('tab') as TabId : null;
const initialTab: TabId = lightweightMode ? (requestedTab === 'queue' || requestedTab === 'cast' ? requestedTab : 'shift') : requestedTab ?? 'explore';
const initialView = VIEW_BY_ID.has(params.get('view') ?? '') ? (params.get('view') as string) : 'entrance';
const initialScenario = initialTab === 'shift'
  ? 'shift'
  : SCENARIOS.some((s) => s.id === params.get('scenario') && !s.gameOnly)
    ? (params.get('scenario') as string)
    : 'busy';
const initialSpeed = [1, 2, 4].includes(Number(params.get('speed'))) ? Number(params.get('speed')) : 1;
/** Show the welcome screen only on a bare URL (or when explicitly requested). Scripts use query params and skip it. */
const MOBILE_QUICK_QUERY = '(max-width: 880px) and (orientation: portrait), (max-width: 1024px) and (max-height: 500px) and (orientation: landscape)';
const introPending = (params.get('intro') === '1' || (params.toString() === '' && !(lightweightMode && window.matchMedia(MOBILE_QUICK_QUERY).matches))) && params.get('intro') !== '0';
let labelsEnabled = params.get('labels') === '1';
let activeTab: TabId = initialTab;
let paused = initialTab === 'shift' || initialScenario === 'shift' || params.get('autoplay') === '0' || introPending;
let speed = initialSpeed;
let scenarioId = initialScenario;
const initialDifficulty = params.get('difficulty');
const startingDifficulty: ShiftDifficultyId = SHIFT_DIFFICULTIES.some((d) => d.id === initialDifficulty)
  ? (initialDifficulty as ShiftDifficultyId)
  : lightweightMode && window.matchMedia(MOBILE_QUICK_QUERY).matches ? 'practice' : 'standard';
let activeShiftDifficultyId: ShiftDifficultyId = startingDifficulty;
let mobileSelectedTicket: string | null = null;
let scene: OfficeScene | null = null;
let sim: QueueSimulation | null = null;
let snapshot: QueueSnapshot | null = null;
let shiftGame: ShiftGame | null = null;
let shiftRecords: ShiftRecordTable = {};
let shiftRotating = false;
let shiftMessageText = '';
const sounds = new SoundSystem();
let lastHeardEventId = 0;
let momentToastTimer: number | null = null;
let shiftCombo = 0;
let shiftXp = 0;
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

function withExpertise(members: typeof SHIFT_ELIGIBLE_OFFICERS) {
  return members.map((m) => ({ ...m, expertise: shiftExpertiseFor(m) }));
}

const SHIFT_ELIGIBILITY = { officer: withExpertise(SHIFT_ELIGIBLE_OFFICERS), clerk: withExpertise(SHIFT_ELIGIBLE_CLERKS) };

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

/** Lead time (simulated seconds) before the pass threshold at which a counter card starts warning the player. */
const RELIEF_WARN_LEAD_SECONDS = 25;
/** Camera preset used while playing the Shift game (kept out of the Explore viewpoint list). */
const SHIFT_VIEW_ID = 'shift';
let viewBeforeShift: string | null = null;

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
    if (v.gameOnly) btn.hidden = true;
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
  document.querySelectorAll<HTMLButtonElement>('[data-shift-cam]').forEach((btn) => {
    const active = btn.dataset.shiftCam === id;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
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
  const defs: Array<{ text: string; pos: [number, number, number]; accent?: boolean; topOnly?: boolean }> = [
    { text: 'Entrance', pos: [0, 2.55, 8.9] },
    { text: 'Customer kiosks', pos: [-10.05, 2.35, 7.2] },
    { text: 'Consultation', pos: [-8.3, 2.35, 3.9] },
    { text: 'Counter 1 · Officer', pos: [-2.42, 2.5, 1.95], accent: true },
    { text: 'Counter 2 · Clerk', pos: [2.42, 2.5, 1.95], accent: true },
    // Room tags are only shown in the cutaway plan, where they do not overlap foreground objects.
    { text: 'Staff workstations', pos: [0, 1.2, -1.8], topOnly: true },
    { text: 'Manager office', pos: [-9.0, 1.2, -6.4], topOnly: true },
    { text: 'Document archive', pos: [9.0, 1.2, -6.8], topOnly: true },
    { text: 'Staff pantry', pos: [0, 1.2, -7.4], topOnly: true },
  ];
  const layer = $('labels');
  layer.innerHTML = '';
  for (const def of defs) {
    const el = document.createElement('div');
    el.className = `scene-label${def.accent ? ' scene-label-accent' : ''}${def.topOnly ? ' scene-label-top' : ''}`;
    el.textContent = def.text;
    el.dataset.anchor = `${def.pos.join(",")}`;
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
    const p = scene.project(new Vector3(x, y, z));
    if (!p.visible) {
      el.style.opacity = '0';
      continue;
    }
    el.style.opacity = '1';
    el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
}

/** World anchors (Three.js coords) for the two floating counter chips shown during the Shift game. */
const SHIFT_HUD_ANCHORS: Record<string, [number, number, number]> = {
  counter_1: [-2.42, 1.72, 1.95],
  counter_2: [2.42, 1.72, 1.95],
};

function isMobileLayout(): boolean {
  return window.innerWidth <= 880 || window.matchMedia(MOBILE_QUICK_QUERY).matches;
}

function isQuickMobile(): boolean {
  return lightweightMode && window.matchMedia(MOBILE_QUICK_QUERY).matches;
}

function setPanelCollapsed(collapsed: boolean): void {
  if (isQuickMobile()) document.body.dataset.mobileDetails = collapsed ? '0' : '1';
  const panel = document.querySelector<HTMLElement>('.panel');
  if (!panel) return;
  panel.classList.toggle('is-collapsed', collapsed);
  const fab = document.getElementById('btn-panel-open');
  if (fab) fab.hidden = !collapsed;
  if (collapsed && isMobileLayout()) setSheetExpanded(false);
}

function setSheetExpanded(expanded: boolean): void {
  const panel = document.querySelector<HTMLElement>('.panel');
  if (!panel) return;
  panel.classList.toggle('is-expanded', expanded);
  const toggle = document.getElementById('btn-sheet-toggle');
  if (toggle) toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  const label = document.getElementById('sheet-handle-label');
  if (label) label.textContent = expanded ? 'Kecilkan panel' : 'Tarik / ketik untuk besarkan';
}

function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function syncFullscreenControl(): void {
  const active = Boolean(document.fullscreenElement) || isStandalone();
  const button = document.getElementById('mobile-fullscreen');
  button?.setAttribute('aria-pressed', String(active));
  button?.setAttribute('aria-label', active ? 'Keluar skrin penuh' : 'Skrin penuh');
  button?.setAttribute('title', active ? 'Keluar skrin penuh' : 'Skrin penuh');
  document.getElementById('fullscreen-icon')?.setAttribute('d', active
    ? 'M3 9h6V3M21 9h-6V3M15 21v-6h6M9 21v-6H3'
    : 'M9 3H3v6M15 3h6v6M21 15v6h-6M3 15v6h6');
}

function showFullscreenNotice(message: string): void {
  $('fullscreen-notice-text').textContent = message;
  $('fullscreen-notice').hidden = false;
}

/** Request only during a real user gesture and keep the game state in place. */
async function toggleMobileFullscreen(quiet = false): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (isStandalone()) {
      if (!quiet) showFullscreenNotice('Permainan sudah dibuka sebagai aplikasi skrin penuh. Gunakan kawalan telefon untuk keluar.');
    } else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    } else if (!quiet) {
      showFullscreenNotice('Pelayar ini tidak menyokong skrin penuh secara langsung. Buka menu Kongsi atau menu pelayar, pilih Tambah ke Skrin Utama, kemudian buka ikon permainan.');
    }
  } catch {
    if (!quiet) showFullscreenNotice('Skrin penuh tidak dibenarkan oleh pelayar ini. Buka pautan dalam pelayar telefon atau tambah permainan ke Skrin Utama.');
  }
  syncFullscreenControl();
}

function bindMobilePanelControls(): void {
  document.getElementById('mobile-fullscreen')?.addEventListener('click', () => { void toggleMobileFullscreen(); });
  document.getElementById('fullscreen-notice-close')?.addEventListener('click', () => { $('fullscreen-notice').hidden = true; });
  document.addEventListener('fullscreenchange', syncFullscreenControl);
  syncFullscreenControl();
  const panel = document.querySelector<HTMLElement>('.panel');
  document.getElementById('btn-sheet-toggle')?.addEventListener('click', () => {
    setSheetExpanded(!panel?.classList.contains('is-expanded'));
  });
  document.getElementById('btn-panel-collapse')?.addEventListener('click', () => {
    setPanelCollapsed(true);
  });
  document.getElementById('btn-panel-open')?.addEventListener('click', () => {
    setPanelCollapsed(false);
  });
  const bindSwipe = (el: HTMLElement | null): void => {
    if (!el) return;
    let startY: number | null = null;
    el.addEventListener('touchstart', (e) => {
      startY = e.touches.length === 1 ? e.touches[0].clientY : null;
    }, { passive: true });
    el.addEventListener('touchend', (e) => {
      if (startY === null || !isMobileLayout() || !e.changedTouches.length) return;
      const deltaY = e.changedTouches[0].clientY - startY;
      startY = null;
      if (deltaY < -36) {
        if (!panel?.classList.contains('is-expanded')) setSheetExpanded(true);
      } else if (deltaY > 36) {
        if (panel?.classList.contains('is-expanded')) setSheetExpanded(false);
        else setPanelCollapsed(true);
      }
    }, { passive: true });
  };
  bindSwipe(document.getElementById('sheet-bar'));
  bindSwipe(document.querySelector<HTMLElement>('.tabbar'));
  document.getElementById('mobile-shift-action')?.addEventListener('click', () => {
    if (!shiftGame || shiftGame.phase !== 'running') {
      if (isQuickMobile() && !document.fullscreenElement && !isStandalone()) void toggleMobileFullscreen(true);
      startShift();
    }
    else toggleShiftPause();
  });
  document.getElementById('mobile-btn-help')?.addEventListener('click', () => openOverlay('help'));
  window.addEventListener('resize', () => {
    if (shiftGame && activeTab === 'shift') renderShiftUI();
    if (!isMobileLayout() && panel?.classList.contains('is-expanded')) setSheetExpanded(false);
    if (!isQuickMobile() && document.body.dataset.mobileDetails === '0') {
      delete document.body.dataset.mobileDetails;
      setPanelCollapsed(false);
    }
  });
}

function updateShiftHud(): void {
  const layer = document.getElementById('shift-hud');
  if (!layer) return;
  const on = activeTab === 'shift' && Boolean(shiftGame) && Boolean(scene);
  layer.classList.toggle('is-on', on);
  if (!on || !scene) return;
  const panel = document.querySelector<HTMLElement>('.panel');
  const panelCollapsed = Boolean(panel?.classList.contains('is-collapsed'));
  const mobile = isMobileLayout();
  const landscapeSide = mobile && window.innerHeight <= 480;
  const panelGuard = landscapeSide
    ? (panelCollapsed ? 0 : Math.round((panel?.getBoundingClientRect().width ?? 340) + 16))
    : (mobile ? 0 : (panelCollapsed ? 0 : 420));
  const topGuard = mobile ? 68 : 90;
  const bottomLimit = mobile && !landscapeSide
    ? (panelCollapsed ? window.innerHeight - 56 : Math.max(topGuard + 24, (panel?.getBoundingClientRect().top ?? window.innerHeight) - 10))
    : window.innerHeight - 70;
  layer.querySelectorAll<HTMLElement>('.shift-hud-chip').forEach((chip) => {
    const anchor = SHIFT_HUD_ANCHORS[chip.dataset.hudCounter ?? ''];
    if (!anchor) return;
    const p = scene!.project(new Vector3(anchor[0], anchor[1], anchor[2]));
    const chipHalfW = mobile ? 56 : 66;
    const maxCenterX = window.innerWidth - panelGuard - chipHalfW - 6;
    const minCenterX = chipHalfW + 6;
    const offscreen = !p.visible || p.y < topGuard || p.y > bottomLimit || (landscapeSide ? p.x > window.innerWidth - panelGuard + 20 : false);
    const clampedX = mobile ? Math.max(minCenterX, Math.min(maxCenterX, p.x)) : p.x;
    const clipped = offscreen || (!mobile && (p.x > window.innerWidth - panelGuard || p.x < 70));
    chip.style.opacity = clipped ? '0' : '1';
    chip.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  });
}

// ----------------------------------------------------------------------------- tabs & controls
function setTab(tab: TabId): void {
  if (lightweightMode && tab === 'explore') tab = 'shift';
  if (tab === 'shift' && activeTab !== 'shift' && scene && activeViewId !== SHIFT_VIEW_ID) {
    viewBeforeShift = activeViewId;
    officeSetView(SHIFT_VIEW_ID);
  } else if (tab !== 'shift' && activeTab === 'shift' && scene && activeViewId === SHIFT_VIEW_ID) {
    officeSetView(viewBeforeShift ?? 'entrance');
    viewBeforeShift = null;
  }
  activeTab = tab;
  if (isQuickMobile() && tab !== 'shift') setPanelCollapsed(false);
  document.body.dataset.tab = tab;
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

function switchVisualMode(mode: '2d' | '3d', keepTab = true): void {
  if (shiftGame?.phase === 'running' && !window.confirm('Tukar grafik dan mulakan syif semula?')) return;
  const url = new URL(window.location.href);
  url.searchParams.set('mode', mode);
  if (mode === '2d') { url.searchParams.delete('quality'); url.searchParams.delete('view'); }
  else if (!url.searchParams.has('quality')) url.searchParams.set('quality','low');
  url.searchParams.set('tab', keepTab && activeTab !== 'explore' ? activeTab : mode === '3d' ? 'explore' : 'shift');
  url.searchParams.set('intro','0');
  window.location.assign(url.href);
}
function dismissIntro(mode: 'queue' | 'explore'): void {
  if (lightweightMode && mode === 'explore') { switchVisualMode('3d', false); return; }
  hideOverlay('intro', false);
  if (mode === 'queue') {
    setTab('queue');
    paused = false;
    updatePlayUi();
  } else {
    setTab('explore');
    paused = false;
    updatePlayUi();
  }
  document.getElementById(mode === 'queue' ? 'tab-btn-queue' : 'tab-btn-explore')?.focus();
}

function startShiftFromIntro(): void {
  if (isQuickMobile() && !document.fullscreenElement && !isStandalone()) void toggleMobileFullscreen(true);
  hideOverlay('intro', false);
  if (isQuickMobile()) setPanelCollapsed(true);
  setTab('shift');
  startShift();
  document.getElementById('tab-btn-shift')?.focus();
}

function bindOnboarding(): void {
  $('mode-switch').addEventListener('click', () => switchVisualMode(lightweightMode ? '3d' : '2d'));
  $('loading-mode-switch').addEventListener('click', () => switchVisualMode('2d'));
  $('fatal-mode-switch').addEventListener('click', () => switchVisualMode('2d'));
  $('btn-help').addEventListener('click', () => openOverlay('help'));
  const soundBtn = document.getElementById('btn-sound') as HTMLButtonElement | null;
  const syncSoundBtn = (): void => {
    if (!soundBtn) return;
    soundBtn.classList.toggle('is-muted', sounds.muted);
    const waves = soundBtn.querySelector('#sound-on-waves') as SVGGElement | null;
    const x = soundBtn.querySelector('#sound-off-x') as SVGGElement | null;
    if (waves) waves.style.display = sounds.muted ? 'none' : '';
    if (x) x.style.display = sounds.muted ? '' : 'none';
  };
  soundBtn?.addEventListener('click', () => {
    sounds.unlock();
    sounds.setMuted(!sounds.muted);
    syncSoundBtn();
    if (!sounds.muted) sounds.play('click');
  });
  syncSoundBtn();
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
  document.getElementById('help-replay-tutorial')?.addEventListener('click', () => {
    hideOverlay('help', false);
    replayTutorial();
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
  $('shift-rule-target').textContent = `Selesaikan ${cfg.targetServed} pelanggan, pastikan tenaga terendah mana-mana staf kaunter sepanjang syif tidak jatuh bawah ${cfg.minEnergyToPass}%, dan jangan biarkan lebih ${cfg.maxWalkouts} pelanggan beredar marah.`;
  $('shift-rule-energy').textContent = `Di kaunter: −${cfg.counterDrainPerSecond}% sesaat. Di meja: +${cfg.offCounterRecoveryPerSecond}% sesaat. Bawah ${cfg.fatigueSoftAt}% → perkhidmatan ${Math.round((cfg.fatigueSoftPace - 1) * 100)}% lebih perlahan; bawah ${cfg.fatigueHardAt}% → ${Math.round((cfg.fatigueHardPace - 1) * 100)}% lebih perlahan. Anda ada ${cfg.maxRotations} pertukaran — staf yang keluar berehat dan pulih, bawa masuk semula kemudian.`;
  const patienceRule = document.getElementById('shift-rule-patience');
  if (patienceRule) {
    patienceRule.textContent = `Setiap pelanggan ada bar kesabaran yang menyusut semasa menunggu. Bawah 60 → resah (kuning); bawah 30 → marah (merah); habis → beredar marah, anda hilang ${cfg.walkoutPenalty} mata dan satu matlamat terancam. Melayan pelanggan semasa kesabaran masih tinggi memberi bonus mata.`;
  }
  const priorityRule = document.getElementById('shift-rule-priority');
  if (priorityRule) {
    priorityRule.textContent = `Anda ada ${cfg.priorityBudget} tindakan Utamakan untuk memanggil pelanggan menunggu terus ke barisan hadapan. Tetamu berkeperluan khas (♥) yang dilayan semasa kesabaran masih sihat memberi bonus; jika mereka beredar marah, penaltinya lebih berat.`;
  }
  $('shift-rule-stars').textContent = `Skor = ${cfg.serveScore} mata setiap pelanggan selesai + baki kesabaran mereka − ${cfg.walkoutPenalty} setiap walkout. 1 bintang untuk lulus; +1 jika purata menunggu ≤${cfg.calmWaitTarget} s; +1 jika tenaga terendah ≥${cfg.calmEnergyTarget}%. Pingat: Mesra Pelanggan, KPI Pantas, Tenaga Terjaga, Syif Sempurna.`;
  $('shift-target').textContent = String(cfg.targetServed);
  $('shift-difficulty-note').textContent = `${def.label}: sasaran ${cfg.targetServed} pelanggan · tenaga min ≥${cfg.minEnergyToPass}% · ≤${cfg.maxWalkouts} beredar marah · ${minutes} minit`;
  $('shift-progress').setAttribute('aria-valuemax', String(cfg.durationSeconds));
  syncShiftDifficultyButtons(def);
  const helpCopy = document.getElementById('help-shift-copy');
  if (helpCopy) {
    helpCopy.innerHTML = `Tab Shift (tahap <b>${esc(def.label)}</b>): tekan <b>Mula Syif</b>. Anda ada ${minutes} minit untuk menyelesaikan <b>${cfg.targetServed} pelanggan</b>, memastikan tenaga terendah mana-mana staf kaunter sepanjang syif <b>≥${cfg.minEnergyToPass}%</b>, dan tidak melebihi <b>${cfg.maxWalkouts} pelanggan beredar marah</b>. Tiga perkara penting: (1) <b>kitaran rehat</b> — tukar staf sebelum bar tenaga jatuh ke garis had, staf yang keluar pulih di meja dan boleh masuk semula; anda ada ${cfg.maxRotations} pertukaran. (2) <b>Kepakaran</b> — kes di luar kepakaran staf dilayan lebih perlahan; padankan huruf F/M/P staf dengan jenis kes. (3) <b>Kesabaran pelanggan</b> — bar kesabaran menyusut semasa menunggu; pelanggan marah akan beredar dan menelan mata. Gunakan <b>Utamakan</b> (${cfg.priorityBudget} kali) untuk menyelamatkan pelanggan yang hampir beredar; tetamu ♥ memberi bonus. Skor tinggi dan pingat menanti syif yang cekap. Rekod terbaik setiap tahap disimpan secara setempat dalam pelayar ini sahaja.`;
  }
}

function syncSceneToSim(resetCustomers: boolean): void {
  if (!sim) return;
  if (snapshot) liteWorld?.render(snapshot);
  if (resetCustomers) scene?.resetCustomers();
  if (snapshot) scene?.syncCustomers(snapshot);
  scene?.staffSystem?.applyCounters(snapshot?.counters ?? sim.getSnapshot().counters);
}

function spawnGameFx(opts: {
  text: string;
  subtext?: string;
  tone: 'gold' | 'emerald' | 'sky' | 'coral';
  anchor?: [number, number, number];
  offsetY?: number;
  burst?: boolean;
}): void {
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  while (layer.children.length >= 10) {
    layer.firstElementChild?.remove();
  }
  const mobile = isMobileLayout();
  let x = mobile ? window.innerWidth * 0.5 : Math.max(180, (window.innerWidth - 400) * 0.5);
  let y = mobile ? window.innerHeight * 0.28 : window.innerHeight * 0.36;
  if (opts.anchor && scene) {
    const p = scene.project(new Vector3(opts.anchor[0], opts.anchor[1], opts.anchor[2]));
    const maxX = mobile ? window.innerWidth - 52 : window.innerWidth - 430;
    const minY = mobile ? 96 : 110;
    const maxY = mobile ? window.innerHeight * 0.48 : window.innerHeight - 130;
    if (p.visible && p.x >= 48 && p.x <= maxX && p.y >= minY && p.y <= maxY) {
      x = p.x;
      y = p.y;
    }
  }
  y += opts.offsetY ?? 0;

  const el = document.createElement('div');
  el.className = 'fx-pop';
  el.dataset.tone = opts.tone;
  el.style.left = `${x.toFixed(1)}px`;
  el.style.top = `${y.toFixed(1)}px`;
  el.innerHTML = `<span class="fx-main">${esc(opts.text)}</span>${opts.subtext ? `<span class="fx-sub">${esc(opts.subtext)}</span>` : ''}`;
  if (opts.burst) {
    const sparks = document.createElement('span');
    sparks.className = 'fx-sparks';
    for (let i = 0; i < 6; i += 1) {
      const s = document.createElement('span');
      s.className = 'fx-spark';
      s.style.setProperty('--a', `${i * 60}deg`);
      sparks.appendChild(s);
    }
    el.appendChild(sparks);
  }
  layer.appendChild(el);
  window.setTimeout(() => el.remove(), 1250);
}

function initializeShiftSimulation(): void {
  lastHeardEventId = 0;
  scenarioId = 'shift';
  sim = new QueueSimulation(scenarioById('shift'), simConfig);
  snapshot = sim.getSnapshot();
  shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, currentShiftDifficulty().config);
  shiftRotating = false;
  shiftMessageText = '';
  shiftCombo = 0;
  shiftXp = 0;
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
  mobileSelectedTicket = null;
  shiftRotating = false;
  shiftMessageText = '';
  shiftCombo = 0;
  shiftXp = 0;
  paused = false;
  if (scene && activeViewId !== SHIFT_VIEW_ID) {
    viewBeforeShift = activeViewId;
    officeSetView(SHIFT_VIEW_ID);
  }
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  snapshot = sim.getSnapshot();
  syncSceneToSim(true);
  queueDirty = true;
  updatePlayUi();
  renderQueueUI();
  renderShiftUI();
  if (!isQuickMobile() && !tutorialSeen() && !tutorialActive) {
    paused = true;
    updatePlayUi();
    startTutorial();
  }
}

function toggleShiftPause(): void {
  if (!shiftGame || shiftGame.phase !== 'running') return;
  if (tutorialActive) return;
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
      liteWorld?.render(snapshot);
      sounds.play('rotate');
      shiftXp += 15;
      spawnGameFx({
        text: '⚡ STAF SEGAR!',
        subtext: '+15 XP',
        tone: 'emerald',
        anchor: counterId === 'counter_2' ? [2.42, 2.08, 1.95] : [-2.42, 2.08, 1.95],
      });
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

// Audio can only start inside a user gesture; the first one anywhere unlocks the synth.
window.addEventListener('pointerdown', () => sounds.unlock(), { passive: true });
window.addEventListener('keydown', () => sounds.unlock());

function bindShiftControls(): void {
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(([entry]) => {
      if (entry?.target instanceof HTMLElement && entry.target.offsetHeight) {
        document.body.style.setProperty('--mobile-dock-height', entry.target.offsetHeight + 'px');
      }
    }).observe($('mobile-play'));
  }
  $('mp-details').addEventListener('click', () => { setPanelCollapsed(false); setSheetExpanded(true); });
  $('mp-difficulty').addEventListener('click', (event) => {
    const b = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-mp-level]');
    if (b && !b.disabled) selectShiftDifficulty(b.dataset.mpLevel ?? 'practice');
  });
  for (const i of [0,1]) $('mp-rotate-'+i).addEventListener('click', () => {
    const b = $<HTMLButtonElement>('mp-rotate-'+i);
    if (!b.disabled && b.dataset.staff && b.dataset.counter) void rotateShiftStaff(b.dataset.counter, b.dataset.staff);
  });
  $('mp-priority').addEventListener('click', () => {
    const b = $<HTMLButtonElement>('mp-priority');
    if (!b.disabled && b.dataset.ticket && shiftGame) {
      const result = shiftGame.prioritize(b.dataset.ticket);
      shiftMessageText = result.message;
      if (result.ok) sounds.play('prioritize');
      renderShiftUI();
    }
  });
  $('shift-start').addEventListener('click', () => {
    if (shiftGame?.phase === 'running') return;
    startShift();
  });
  $('shift-pause').addEventListener('click', () => toggleShiftPause());
  document.getElementById('shift-replay-tutorial')?.addEventListener('click', () => replayTutorial());
  $('shift-difficulty').addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-difficulty]');
    if (!button || button.disabled) return;
    selectShiftDifficulty(button.dataset.difficulty ?? 'standard');
  });
  $('shift-queue-list').addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-prioritize]');
    if (!button || button.disabled || !shiftGame) return;
    const result = shiftGame.prioritize(button.dataset.prioritize ?? '');
    shiftMessageText = result.message;
    if (result.ok) {
      sounds.play('prioritize');
      spawnGameFx({
        text: '⚡ UTAMAKAN!',
        subtext: 'DIPANGGIL DAHULU',
        tone: 'sky',
        anchor: [0, 2.0, 4.4],
      });
    }
    renderShiftUI();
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
  document.getElementById('shift-cam-bar')?.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-shift-cam]');
    if (!button || !scene) return;
    officeSetView(button.dataset.shiftCam ?? 'shift');
  });
  document.getElementById('moment-options')?.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-moment-option]');
    if (!button || !shiftGame || button.disabled) return;
    handleShiftMomentChoice(button.dataset.momentOption ?? '');
  });
}

function showMomentToast(text: string, quality: 'best' | 'ok' | 'poor'): void {
  const toast = document.getElementById('shift-moment-toast');
  if (!toast) return;
  toast.textContent = text;
  toast.dataset.quality = quality;
  toast.hidden = false;
  if (momentToastTimer !== null) window.clearTimeout(momentToastTimer);
  momentToastTimer = window.setTimeout(() => {
    toast.hidden = true;
    momentToastTimer = null;
  }, 3800);
}

function handleShiftMomentChoice(optionId: string): void {
  if (!shiftGame || !sim) return;
  const res = shiftGame.resolveMoment(optionId);
  if (!res.ok) return;
  if (res.quality === 'best') {
    sounds.play('complete');
    shiftXp += 50;
    spawnGameFx({
      text: `PERFECT! +${res.scoreDelta} PTS`,
      subtext: `+50 XP · ${res.technique ?? 'HEARD'}`,
      tone: 'gold',
      anchor: [0, 2.15, 3.2],
      burst: true,
    });
  } else if (res.quality === 'ok') {
    sounds.play('prioritize');
    shiftXp += 20;
    spawnGameFx({
      text: `BAGUS! +${res.scoreDelta} PTS`,
      subtext: '+20 XP',
      tone: 'sky',
      anchor: [0, 2.15, 3.2],
    });
  } else {
    sounds.play('angry');
    spawnGameFx({
      text: `${res.scoreDelta} PTS`,
      subtext: 'NADA KURANG SESUAI',
      tone: 'coral',
      anchor: [0, 2.15, 3.2],
    });
  }
  const scorePart = typeof res.scoreDelta === 'number'
    ? ` (${res.scoreDelta >= 0 ? '+' : ''}${res.scoreDelta} skor)`
    : '';
  showMomentToast(`${res.message}${scorePart}`, res.quality ?? 'ok');
  shiftMessageText = `${res.message}${scorePart}`;
  snapshot = sim.getSnapshot();
  scene?.syncCustomers(snapshot);
  liteWorld?.render(snapshot);
  queueDirty = true;
  renderShiftUI();
}

function renderShiftMoment(state: ShiftState): void {
  const card = document.getElementById('shift-moment');
  if (!card) return;
  const m = state.activeMoment;
  const show = activeTab === 'shift' && state.phase === 'running' && Boolean(m);
  card.hidden = !show;
  if (!show || !m) {
    card.dataset.momentId = '';
    return;
  }
  const timerFill = document.getElementById('moment-timer-fill');
  if (timerFill) {
    const frac = Math.max(0, Math.min(1, m.remainingSeconds / Math.max(1, m.durationSeconds)));
    timerFill.style.width = `${Math.round(frac * 100)}%`;
  }
  if (card.dataset.momentId === m.id) return;
  card.dataset.momentId = m.id;
  const badge = document.getElementById('moment-badge');
  const emotion = document.getElementById('moment-emotion');
  const title = document.getElementById('moment-title');
  const prompt = document.getElementById('moment-prompt');
  const options = document.getElementById('moment-options');
  if (badge) badge.textContent = m.badge;
  if (emotion) emotion.textContent = m.emotionTag;
  if (title) title.textContent = m.title;
  if (prompt) prompt.textContent = m.prompt;
  if (options) {
    options.innerHTML = m.options
      .map(
        (o) => `
      <button class="moment-option" type="button" data-moment-option="${esc(o.id)}">
        <span class="moment-option-tag">${esc(o.toneTag)}</span>
        <span class="moment-option-label">${esc(o.label)}</span>
      </button>`,
      )
      .join('');
  }
}

function buildShiftCounters(): void {
  const host = $('shift-counters');
  host.innerHTML = '';
  const hud = document.getElementById('shift-hud');
  if (hud) {
    hud.innerHTML = COUNTER_STAFF_CONFIG.map((c) => `
      <div class="shift-hud-chip" data-hud-counter="${c.id}" data-warn="none">
        <span class="shift-hud-name">${esc(c.label)}</span>
        <span class="shift-hud-value" data-field="hud-value">100%</span>
        <span class="shift-hud-track"><span class="shift-hud-fill" data-field="hud-fill"></span><span class="shift-hud-mark" data-field="hud-mark"></span></span>
      </div>`).join('');
  }
  for (const c of COUNTER_STAFF_CONFIG) {
    const article = document.createElement('article');
    article.className = 'shift-counter';
    article.dataset.shiftCounter = c.id;
    article.dataset.phase = 'idle';
    article.dataset.fatigue = 'fresh';
    article.innerHTML = `
      <div class="counter-top">
        <span class="counter-label">${esc(c.label.toUpperCase())}</span>
        <span class="role-pill role-${c.role}">${c.role === 'officer' ? 'Pegawai' : 'Kerani'}</span>
      </div>
      <div class="shift-worker"><span data-field="staff">—</span><span data-field="expertise"></span></div>
      <div class="shift-energy-row">
        <div class="shift-energy-track"><div class="shift-energy-fill" data-field="energy-bar"></div><div class="shift-energy-threshold" data-field="energy-threshold"></div></div>
        <span class="shift-energy-value" data-field="energy-value">—</span>
      </div>
      <div class="shift-fatigue-label" data-field="fatigue-label">Tenaga penuh</div>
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
  const minPass = shiftGame?.config.minEnergyToPass ?? 35;
  const warnAt = minPass + (shiftGame?.config.counterDrainPerSecond ?? 0.85) * RELIEF_WARN_LEAD_SECONDS;
  for (const cv of state.counters) {
    const card = document.querySelector<HTMLElement>(`.shift-counter[data-shift-counter="${cv.id}"]`);
    if (!card) continue;
    card.dataset.phase = cv.phase;
    card.dataset.fatigue = cv.fatigue;
    const belowPass = state.phase !== 'briefing' && cv.stamina < minPass;
    const nearPass = state.phase === 'running' && !belowPass && cv.stamina <= warnAt;
    card.dataset.warn = belowPass ? 'below' : nearPass ? 'near' : 'none';
    const chip = document.querySelector<HTMLElement>(`.shift-hud-chip[data-hud-counter="${cv.id}"]`);
    if (chip) {
      chip.dataset.warn = card.dataset.warn;
      const hudValue = chip.querySelector<HTMLElement>('[data-field="hud-value"]');
      if (hudValue) hudValue.textContent = `${Math.round(cv.stamina)}%`;
      const hudFill = chip.querySelector<HTMLElement>('[data-field="hud-fill"]');
      if (hudFill) hudFill.style.width = `${Math.max(0, Math.min(100, cv.stamina))}%`;
      const hudMark = chip.querySelector<HTMLElement>('[data-field="hud-mark"]');
      if (hudMark) hudMark.style.left = `${Math.max(0, Math.min(100, minPass))}%`;
    }
    const staff = card.querySelector<HTMLElement>('[data-field="staff"]');
    if (staff) staff.textContent = cv.staffName;
    const bar = card.querySelector<HTMLElement>('[data-field="energy-bar"]');
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, cv.stamina))}%`;
    const threshold = card.querySelector<HTMLElement>('[data-field="energy-threshold"]');
    if (threshold) threshold.style.left = `${Math.max(0, Math.min(100, minPass))}%`;
    const value = card.querySelector<HTMLElement>('[data-field="energy-value"]');
    if (value) value.textContent = `${Math.round(cv.stamina)}%`;
    const fatigue = card.querySelector<HTMLElement>('[data-field="fatigue-label"]');
    if (fatigue) {
      fatigue.textContent = belowPass
        ? `Bawah had ${minPass}% — tukar sekarang`
        : nearPass
          ? `Hampir had ${minPass}% — sedia pengganti`
          : cv.fatigue === 'fresh'
            ? 'Cergas'
            : cv.fatigue === 'tired'
              ? 'Letih — layan lebih lambat'
              : 'Sangat letih — layan paling lambat';
    }
    const expHost = card.querySelector<HTMLElement>('[data-field="expertise"]');
    if (expHost) {
      const expSig = cv.expertise.join(',');
      if (expHost.dataset.sig !== expSig) {
        expHost.dataset.sig = expSig;
        expHost.innerHTML = expertiseTagsHtml(cv.expertise);
      }
    }
    const ticket = card.querySelector<HTMLElement>('[data-field="ticket"]');
    if (ticket) {
      ticket.innerHTML = '';
      const num = document.createTextNode(cv.ticketNumber ?? 'Tiada pelanggan');
      ticket.appendChild(num);
      if (cv.consultKind === 'deep') {
        const tag = document.createElement('span');
        tag.className = 'shift-consult';
        tag.textContent = ' · merujuk rakan…';
        ticket.appendChild(tag);
      } else if (cv.consultKind === 'check') {
        const tag = document.createElement('span');
        tag.className = 'shift-consult';
        tag.textContent = ' · semak rujukan';
        ticket.appendChild(tag);
      }
    }
    const status = card.querySelector<HTMLElement>('[data-field="status"]');
    if (status) status.textContent = shiftCardStatus(cv.phase);
    const select = card.querySelector<HTMLSelectElement>('[data-field="relief"]');
    const button = card.querySelector<HTMLButtonElement>('[data-field="relief-button"]');
    if (select && button) {
      const sig = cv.options.map((o) => o.id).join('|');
      if (select.dataset.sig !== sig) {
        select.innerHTML = cv.options
          .map((o) => {
            const exp = o.expertise.length ? o.expertise.map((cat) => SHIFT_EXP_LETTER[cat] ?? '?').join('') : '–';
            return `<option value="${esc(o.id)}">${esc(o.shortName)} · ${exp}</option>`;
          })
          .join('');
        select.dataset.sig = sig;
        if (cv.options.length) select.value = cv.options[0].id;
      }
      document.body.dataset.shiftPhase = state.phase;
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
  if (result.served < result.targetServed) reasons.push(`Sasaran pelanggan belum cukup (${result.served}/${result.targetServed})`);
  if (result.minCounterEnergy < result.energyRequired) reasons.push(`tenaga terendah ${result.minCounterEnergy}% (perlu ≥${result.energyRequired}%)`);
  if (result.walkouts > result.walkoutsAllowed) reasons.push(`${result.walkouts} pelanggan beredar marah (had ${result.walkoutsAllowed})`);
  const body = result.passed
    ? (result.stars >= 3
        ? 'Cemerlang — ketiga-tiga matlamat dicapai dengan tenaga dan ketenangan terjaga.'
        : 'Anda mencapai ketiga-tiga matlamat syif. Cuba lagi untuk pingat dan skor lebih tinggi.')
    : `Belum lulus: ${reasons.join(' · ')}.`;
  const avg = result.avgWaitSeconds === null ? '–' : `${Math.round(result.avgWaitSeconds)} s`;
  const skillBonusRow = result.score.serviceSkillBonus !== 0
    ? `<div class="shift-score-row"><span>Kemahiran layanan (HEARD / Branch)</span><strong class="${result.score.serviceSkillBonus >= 0 ? 'is-positive' : 'is-negative'}">${result.score.serviceSkillBonus >= 0 ? '+' : ''}${result.score.serviceSkillBonus}</strong></div>`
    : '';
  const scoreRows = `
    <div class="shift-score-rows">
      <div class="shift-score-row"><span>${result.served} pelanggan selesai × ${cfg.serveScore}</span><strong class="is-positive">+${result.score.servePoints}</strong></div>
      <div class="shift-score-row"><span>Bonus kesabaran pelanggan</span><strong class="is-positive">+${result.score.moodBonus}</strong></div>
      <div class="shift-score-row"><span>Tetamu keutamaan (&#9829;)</span><strong class="${result.score.priorityNeedAdjustment >= 0 ? 'is-positive' : 'is-negative'}">${result.score.priorityNeedAdjustment >= 0 ? '+' : ''}${result.score.priorityNeedAdjustment}</strong></div>
      ${skillBonusRow}
      <div class="shift-score-row"><span>${result.walkouts} beredar marah × −${cfg.walkoutPenalty}</span><strong class="is-negative">${result.score.walkoutPenalty}</strong></div>
      <div class="shift-score-row is-total"><span>Skor syif</span><strong>${result.score.total}</strong></div>
    </div>`;
  const debrief = result.debrief?.length
    ? `<div class="shift-debrief">
        <div class="shift-debrief-title">Debrief Latihan</div>
        ${result.debrief
          .map(
            (item) => `
          <div class="shift-debrief-item" data-kind="${item.kind}">
            <span class="shift-debrief-icon" aria-hidden="true">${item.kind === 'good' ? '✓' : '→'}</span>
            <div><strong>${esc(item.title)}</strong><small>${esc(item.detail)}</small></div>
          </div>`,
          )
          .join('')}
      </div>`
    : '';
  const medals = `
    <div class="shift-medals">
      ${result.medals
        .map(
          (m) => `
        <div class="shift-medal${m.earned ? ' is-earned' : ''}">
          <div class="shift-medal-name"><span class="shift-medal-dot"></span>${esc(m.label)}</div>
          <div class="shift-medal-desc">${esc(m.description)}</div>
        </div>`,
        )
        .join('')}
    </div>`;
  el.innerHTML = `
    <div class="shift-result-kicker">Keputusan syif · ${esc(difficultyLabel)}</div>
    <h3>${result.passed ? 'Syif lulus' : 'Belum lulus'}</h3>
    <p>${esc(body)}</p>
    <div class="shift-stars" role="img" aria-label="${result.stars} daripada 3 bintang">${stars}</div>
    ${scoreRows}
    ${debrief}
    ${medals}
    <div class="shift-result-grid">
      <div><span>Purata menunggu</span><strong>${avg}</strong></div>
      <div><span>Tenaga terendah syif</span><strong>${result.minCounterEnergy}% · perlu ≥${result.energyRequired}%</strong></div>
      <div><span>Beredar marah</span><strong>${result.walkouts} · had ${result.walkoutsAllowed}</strong></div>
      <div><span>Pertukaran digunakan</span><strong>${result.rotationsUsed} / ${cfg.maxRotations}</strong></div>
    </div>
    <div class="shift-record-line${record ? '' : ' is-empty'}"><span>Rekod setempat ${esc(difficultyLabel)}</span><strong>${esc(formatShiftRecord(record))}</strong></div>`;
}

/** One short, state-driven instruction: what the player should do right now. */
function shiftNudge(state: ShiftState, cfg: ShiftGameConfig, isPaused: boolean): string {
  if (state.phase === 'briefing') {
    return `Tekan <b>Mula Syif</b>. Tiga matlamat di atas menentukan lulus — layani pelanggan, jaga tenaga staf, jangan biar pelanggan beredar marah.`;
  }
  if (state.phase === 'ended') {
    return 'Syif tamat. Semak keputusan di atas, kemudian tekan <b>Cuba Lagi</b>.';
  }
  if (isPaused) return 'Dijeda. Tekan <b>Sambung</b> untuk teruskan.';
  // Most urgent first: someone is about to walk out angry.
  const critical = state.waitingGuests.filter((g) => !g.prioritized && g.patience < 25).sort((a, b) => a.patience - b.patience)[0];
  if (critical && state.priorityLeft > 0) {
    return `<b>${esc(critical.number)}</b> hampir beredar marah! Tekan <b>Utamakan</b> pada barisnya dalam panel giliran sekarang.`;
  }
  if (state.angryWaiting > 0 && state.priorityLeft === 0) {
    return `${state.angryWaiting} pelanggan marah dalam giliran tetapi keutamaan mesra habis — cepatkan perkhidmatan dengan staf segar.`;
  }
  if (state.minCounterEnergy < cfg.minEnergyToPass) {
    return `Tenaga terendah sudah ${Math.round(state.minCounterEnergy)}% (bawah had ${cfg.minEnergyToPass}%). Syif ini tidak akan lulus — cuba lagi selepas tamat.`;
  }
  const warnAt = cfg.minEnergyToPass + cfg.counterDrainPerSecond * RELIEF_WARN_LEAD_SECONDS;
  const mostTired = [...state.counters].sort((a, b) => a.stamina - b.stamina)[0];
  if (state.rotationsLeft > 0 && mostTired && mostTired.stamina <= warnAt) {
    return `<b>${esc(mostTired.label)}</b> tinggal ${Math.round(mostTired.stamina)}%. Pilih pengganti di kad itu — padankan kepakaran dengan giliran — dan tekan <b>Ganti</b>.`;
  }
  const restless = state.waitingGuests.filter((g) => g.mood !== 'calm').length;
  if (restless > 0) {
    return `${restless} pelanggan mula resah. Perhatikan bar kesabaran dalam panel giliran — jangan tunggu sampai merah.`;
  }
  if (state.rotationsLeft === 0) return 'Pertukaran habis. Jaga baki masa dan sasaran pelanggan.';
  return 'Kedua-dua kaunter cergas dan giliran tenang. Kekal berjaga-jaga.';
}

/** Category letter key for the synthetic expertise display. */
function shiftCatLetter(catLabel: string): string {
  const l = catLabel.toLowerCase();
  if (l.includes('faedah')) return 'F';
  if (l.includes('majikan')) return 'M';
  return 'P';
}

const SHIFT_EXP_LETTER: Record<string, string> = { faedah: 'F', majikan: 'M', penguatkuasaan: 'P' };

function expertiseTagsHtml(expertise: readonly string[]): string {
  if (expertise.length === 0) return '<span class="shift-exp-none">tiada kepakaran</span>';
  return `<span class="shift-exp-tags">${expertise
    .map((cat) => `<span class="shift-exp-tag" data-cat="${esc(cat)}" title="Pakar ${esc(cat)}">${SHIFT_EXP_LETTER[cat] ?? '?'}</span>`)
    .join('')}</span>`;
}

/** Live objective strip: the three pass conditions plus score, always visible. */
function updateShiftObjectives(state: ShiftState, cfg: ShiftGameConfig): void {
  const host = document.getElementById('shift-objectives');
  if (!host) return;
  const servedObj = host.querySelector<HTMLElement>('[data-obj="served"]');
  if (servedObj) {
    const frac = Math.min(1, state.served / Math.max(1, state.targetServed));
    servedObj.dataset.status = state.served >= state.targetServed ? 'ok' : state.phase === 'ended' ? 'fail' : 'warn';
    const v = servedObj.querySelector<HTMLElement>('[data-field="obj-served"]');
    if (v) v.textContent = `${state.served}/${state.targetServed}`;
    const f = servedObj.querySelector<HTMLElement>('[data-field="obj-served-fill"]');
    if (f) f.style.width = `${Math.round(frac * 100)}%`;
  }
  const energyObj = host.querySelector<HTMLElement>('[data-obj="energy"]');
  if (energyObj) {
    const below = state.phase !== 'briefing' && state.minCounterEnergy < cfg.minEnergyToPass;
    const near = !below && state.phase === 'running' && state.minCounterEnergy < cfg.minEnergyToPass + 12;
    energyObj.dataset.status = below ? 'fail' : near ? 'warn' : 'ok';
    const v = energyObj.querySelector<HTMLElement>('[data-field="obj-energy"]');
    if (v) v.textContent = `${Math.round(state.minCounterEnergy)}%`;
    const f = energyObj.querySelector<HTMLElement>('[data-field="obj-energy-fill"]');
    if (f) f.style.width = `${Math.max(0, Math.min(100, state.minCounterEnergy))}%`;
  }
  const walkObj = host.querySelector<HTMLElement>('[data-obj="walkout"]');
  if (walkObj) {
    const over = state.walkouts > state.walkoutsAllowed;
    const atLimit = !over && state.walkouts === state.walkoutsAllowed;
    walkObj.dataset.status = over ? 'fail' : atLimit ? 'warn' : 'ok';
    const v = walkObj.querySelector<HTMLElement>('[data-field="obj-walkouts"]');
    if (v) v.textContent = `${state.walkouts}/${state.walkoutsAllowed}`;
    const f = walkObj.querySelector<HTMLElement>('[data-field="obj-walkouts-fill"]');
    if (f) f.style.width = `${Math.min(100, (state.walkouts / Math.max(1, state.walkoutsAllowed)) * 100)}%`;
  }
  const scoreObj = host.querySelector<HTMLElement>('[data-field="obj-score"]');
  if (scoreObj) scoreObj.textContent = String(Math.max(0, Math.round(state.liveScore)));

  const mServed = document.getElementById('mobile-obj-served');
  if (mServed) {
    mServed.textContent = `${state.served}/${state.targetServed}`;
    mServed.dataset.status = state.served >= state.targetServed ? 'ok' : state.phase === 'ended' ? 'fail' : 'warn';
  }
  const mEnergy = document.getElementById('mobile-obj-energy');
  if (mEnergy) {
    const below = state.phase !== 'briefing' && state.minCounterEnergy < cfg.minEnergyToPass;
    const near = !below && state.phase === 'running' && state.minCounterEnergy < cfg.minEnergyToPass + 12;
    mEnergy.textContent = `${Math.round(state.minCounterEnergy)}%`;
    mEnergy.dataset.status = below ? 'fail' : near ? 'warn' : 'ok';
  }
  const mWalk = document.getElementById('mobile-obj-walkouts');
  if (mWalk) {
    const over = state.walkouts > state.walkoutsAllowed;
    const atLimit = !over && state.walkouts === state.walkoutsAllowed;
    mWalk.textContent = `${state.walkouts}/${state.walkoutsAllowed}`;
    mWalk.dataset.status = over ? 'fail' : atLimit ? 'warn' : 'ok';
  }

  const pctServed = Math.min(100, Math.round((state.served / Math.max(1, state.targetServed)) * 100));
  const msbFill = document.getElementById('msb-progress-fill');
  if (msbFill) msbFill.style.width = `${pctServed}%`;
  const arcadeScore = document.getElementById('arcade-score');
  if (arcadeScore) arcadeScore.textContent = Math.max(0, Math.round(state.liveScore)).toLocaleString('en-US');
  const arcadeXp = document.getElementById('arcade-xp');
  if (arcadeXp) arcadeXp.textContent = `+${shiftXp} XP`;
  const difficulty = currentShiftDifficulty();
  const arcadeLevel = document.getElementById('arcade-level');
  if (arcadeLevel) {
    arcadeLevel.textContent = difficulty.id === 'practice' ? 'TAHAP 1' : difficulty.id === 'peak' ? 'TAHAP 3' : 'TAHAP 2';
  }
  const arcadeFill = document.getElementById('arcade-progress-fill');
  if (arcadeFill) arcadeFill.style.width = `${pctServed}%`;
  const arcadeTrack = arcadeFill?.parentElement;
  if (arcadeTrack) arcadeTrack.setAttribute('aria-valuenow', String(pctServed));
  document.getElementById('arcade-trophy')?.classList.toggle('is-earned', state.served >= state.targetServed);
  const comboEl = document.getElementById('arcade-combo');
  if (comboEl) {
    comboEl.hidden = shiftCombo < 2;
    if (shiftCombo >= 2) comboEl.textContent = `🔥 ${shiftCombo}× COMBO!`;
  }

  const mcLevel = document.getElementById('mc-level-label');
  if (mcLevel) mcLevel.textContent = `Misi · ${difficulty.label}`;
  const mcServed = document.getElementById('mc-served');
  if (mcServed) {
    mcServed.dataset.state = state.served >= state.targetServed ? 'done' : state.phase === 'ended' ? 'fail' : 'pending';
    const txt = mcServed.querySelector('.mc-text');
    if (txt) txt.textContent = `Layani ${state.served}/${state.targetServed} pelanggan`;
  }
  const mcEnergy = document.getElementById('mc-energy');
  if (mcEnergy) {
    const failed = state.phase !== 'briefing' && state.minCounterEnergy < cfg.minEnergyToPass;
    mcEnergy.dataset.state = failed ? 'fail' : 'done';
    const txt = mcEnergy.querySelector('.mc-text');
    if (txt) txt.textContent = `Tenaga staf ≥${cfg.minEnergyToPass}%`;
  }
  const mcWalk = document.getElementById('mc-walkout');
  if (mcWalk) {
    mcWalk.dataset.state = state.walkouts > state.walkoutsAllowed ? 'fail' : 'done';
    const txt = mcWalk.querySelector('.mc-text');
    if (txt) txt.textContent = `Elak marah ${state.walkouts}/${state.walkoutsAllowed}`;
  }
}

/** Triage panel: every waiting guest with a live patience bar and an Utamakan action. */
function renderShiftQueue(state: ShiftState): void {
  const list = document.getElementById('shift-queue-list');
  const empty = document.getElementById('shift-queue-empty');
  if (!list || !empty) return;
  const budget = document.getElementById('shift-priority-budget');
  if (budget) budget.textContent = `Keutamaan mesra: ${state.priorityLeft}`;
  empty.hidden = state.waitingGuests.length > 0;
  document.body.dataset.shiftPhase = state.phase;
  const canAct = state.phase === 'running' && state.priorityLeft > 0 && !paused;
  const sig = state.waitingGuests.map((g) => `${g.ticketId}:${g.prioritized ? 1 : 0}`).join('|');
  if (list.dataset.sig !== sig) {
    list.dataset.sig = sig;
    list.innerHTML = state.waitingGuests
      .map(
        (g) => `
      <div class="shift-queue-row" data-mood="${g.mood}" data-ticket="${esc(g.ticketId)}">
        <div class="shift-queue-id">
          <span class="shift-queue-number">${g.priorityNeed ? '<span class="shift-queue-heart" title="Tetamu berkeperluan khas"></span>' : ''}${esc(g.number)}</span>
          <span class="shift-queue-cat">${esc(g.categoryLabel)}</span>
        </div>
        <div class="shift-queue-mid">
          <span class="shift-queue-patience-track"><span class="shift-queue-patience-fill" data-field="patience-fill"></span></span>
          <span class="shift-queue-moodline" data-field="moodline"></span>
        </div>
        ${g.prioritized
          ? '<span class="shift-queue-prio-flag">DIUTAMAKAN</span>'
          : `<button class="btn-utamakan" type="button" data-prioritize="${esc(g.ticketId)}">Utamakan</button>`}
      </div>`,
      )
      .join('');
  }
  for (const g of state.waitingGuests) {
    const row = list.querySelector<HTMLElement>(`[data-ticket="${g.ticketId}"]`);
    if (!row) continue;
    row.dataset.mood = g.mood;
    const fill = row.querySelector<HTMLElement>('[data-field="patience-fill"]');
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, g.patience))}%`;
    const moodline = row.querySelector<HTMLElement>('[data-field="moodline"]');
    if (moodline) {
      moodline.textContent = g.mood === 'angry'
        ? `MARAH — ${Math.round(g.patience)}% lagi`
        : g.mood === 'restless'
          ? `Resah — ${Math.round(g.patience)}%`
          : `Sabar — ${Math.round(g.patience)}%`;
    }
    const btn = row.querySelector<HTMLButtonElement>('[data-prioritize]');
    if (btn) btn.disabled = !canAct;
  }
}

/** First-shift coach-mark tutorial: pauses the game and walks the key controls in order. */
const TUTORIAL_KEY = 'perkeso-sim-tutorial-v1';
interface TutorialStep {
  target: string;
  title: string;
  body: string;
  placement: 'below' | 'above';
}
const TUTORIAL_STEPS: TutorialStep[] = [
  {
    target: '#shift-objectives',
    title: 'Matlamat syif anda',
    body: 'Tiga perkara ini menentukan lulus atau tidak — layani cukup pelanggan, jaga tenaga staf, dan jangan biarkan pelanggan beredar marah. Matanya berubah mengikut keadaan.',
    placement: 'below',
  },
  {
    target: '#shift-counters',
    title: 'Bar tenaga staf',
    body: 'Tenaga susut semasa staf bekerja. Garis menegak pada bar ialah had lulus — jika tenaga terendah sepanjang syif jatuh bawahnya, syif gagal.',
    placement: 'above',
  },
  {
    target: '[data-shift-counter="counter_1"] [data-field="relief"]',
    title: 'Kitaran rehat',
    body: 'Pilih pengganti di sini dan tekan Ganti sebelum staf keletihan. Staf yang keluar pulih di meja — bawa masuk semula kemudian. Huruf F/M/P menunjukkan kepakaran: padankan dengan jenis kes.',
    placement: 'above',
  },
  {
    target: '#shift-queue',
    title: 'Kesabaran pelanggan',
    body: 'Setiap pelanggan menunggu ada bar kesabaran. Kuning bermakna resah, merah bermakna marah — bila habis, mereka beredar dan anda hilang mata.',
    placement: 'above',
  },
  {
    target: '#shift-priority-budget',
    title: 'Utamakan',
    body: 'Bila seseorang hampir beredar marah, tekan butang Utamakan pada barisnya untuk memanggilnya dahulu. Bilangannya terhad — tetamu ♥ memberi mata bonus.',
    placement: 'below',
  },
];

let tutorialActive = false;

function tutorialSeen(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_KEY) === '1';
  } catch {
    return true;
  }
}

function markTutorialSeen(): void {
  try {
    localStorage.setItem(TUTORIAL_KEY, '1');
  } catch {
    /* storage unavailable */
  }
}

function endTutorial(root: HTMLElement): void {
  tutorialActive = false;
  root.remove();
  document.querySelectorAll('.coach-target').forEach((el) => el.classList.remove('coach-target'));
  if (isMobileLayout()) setSheetExpanded(false);
  if (isQuickMobile()) setPanelCollapsed(true);
  if (shiftGame?.phase === 'running' && paused) {
    paused = false;
    updatePlayUi();
  }
}

function replayTutorial(): void {
  setPanelCollapsed(false);
  setTab('shift');
  if (!shiftGame || shiftGame.phase !== 'running') {
    markTutorialSeen();
    startShift();
  }
  paused = true;
  updatePlayUi();
  renderShiftUI();
  startTutorial();
}

/** Run the coach-mark sequence. Assumes the shift just started and the game is paused. */
function startTutorial(): void {
  const pane = document.getElementById('pane-shift');
  if (!pane || tutorialActive) return;
  tutorialActive = true;
  if (isMobileLayout()) { setPanelCollapsed(false); setSheetExpanded(true); }
  const root = document.createElement('div');
  root.className = 'coach-layer';
  pane.appendChild(root);
  let index = 0;

  const showStep = (): void => {
    if (index >= TUTORIAL_STEPS.length) {
      markTutorialSeen();
      endTutorial(root);
      return;
    }
    const step = TUTORIAL_STEPS[index];
    const target = document.querySelector<HTMLElement>(step.target);
    document.querySelectorAll('.coach-target').forEach((el) => el.classList.remove('coach-target'));
    root.innerHTML = '';
    if (!target) {
      index += 1;
      showStep();
      return;
    }
    target.classList.add('coach-target');
    // Bring the target into view inside the scrollable panel before measuring it.
    target.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    const rect = target.getBoundingClientRect();
    const paneRect = pane.getBoundingClientRect();
    const ring = document.createElement('div');
    ring.className = 'coach-ring';
    ring.style.left = `${rect.left - paneRect.left - 6}px`;
    ring.style.top = `${rect.top - paneRect.top - 6}px`;
    ring.style.width = `${rect.width + 12}px`;
    ring.style.height = `${rect.height + 12}px`;
    root.appendChild(ring);
    const tip = document.createElement('div');
    tip.className = 'coach-tip';
    tip.innerHTML = `
      <div class="coach-tip-count">Langkah ${index + 1} / ${TUTORIAL_STEPS.length}</div>
      <div class="coach-tip-title">${esc(step.title)}</div>
      <div class="coach-tip-body">${esc(step.body)}</div>
      <div class="coach-tip-actions">
        <button type="button" class="coach-skip">Langkau</button>
        <button type="button" class="coach-next btn btn-primary">${index === TUTORIAL_STEPS.length - 1 ? 'Faham!' : 'Seterusnya'}</button>
      </div>`;
    root.appendChild(tip);
    // Position after layout so the tip size is measurable.
    requestAnimationFrame(() => {
      const tipH = tip.offsetHeight;
      const tipW = tip.offsetWidth;
      let top = step.placement === 'below'
        ? rect.bottom - paneRect.top + 14
        : rect.top - paneRect.top - tipH - 14;
      top = Math.max(8, Math.min(top, paneRect.height - tipH - 8));
      let left = rect.left - paneRect.left + rect.width / 2 - tipW / 2;
      left = Math.max(8, Math.min(left, Math.max(8, paneRect.width - tipW - 8)));
      tip.style.top = `${top}px`;
      tip.style.left = `${left}px`;
      tip.classList.add('is-placed');
      tip.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    tip.querySelector('.coach-next')?.addEventListener('click', () => {
      sounds.play('click');
      index += 1;
      showStep();
    });
    tip.querySelector('.coach-skip')?.addEventListener('click', () => {
      sounds.play('click');
      markTutorialSeen();
      endTutorial(root);
    });
  };
  showStep();
}

function updateFlowTicker(text: string): void {
  const ticker = document.getElementById('flow-ticker');
  const label = document.getElementById('flow-ticker-text');
  if (!ticker || !label) return;
  label.textContent = text;
  ticker.hidden = false;
}

/** Play a synth cue for every new simulation event and update the live entrance/exit ticker. */
function hearShiftEvents(): void {
  if (!sim) return;
  const isShift = sim.scenario.id === 'shift';
  const events = sim.getEvents(24);
  const fresh = events.filter((e) => e.id > lastHeardEventId).sort((a, b) => a.id - b.id);
  for (const e of fresh) {
    if (e.type === 'arrival') updateFlowTicker(`↗ Masuk: ${e.ticketNumber ?? 'Tetamu'}`);
    else if (e.type === 'called') updateFlowTicker(`→ Dipanggil: ${e.ticketNumber ?? 'Tetamu'}`);
    else if (e.type === 'service_complete') updateFlowTicker(`↙ Selesai & keluar: ${e.ticketNumber ?? 'Tetamu'} ✓`);
    else if (e.type === 'walkout') updateFlowTicker(`↙ Keluar marah: ${e.ticketNumber ?? 'Tetamu'}`);
    else if (e.type === 'exit') updateFlowTicker(`↙ Keluar pintu: ${e.ticketNumber ?? 'Tetamu'}`);
    if (isShift) {
      switch (e.type) {
        case 'called': sounds.play('call'); break;
        case 'guest_restless': sounds.play('restless'); break;
        case 'guest_angry': sounds.play('angry'); break;
        case 'walkout': {
          sounds.play('walkout');
          shiftCombo = 0;
          spawnGameFx({
            text: '−150 PTS',
            subtext: 'PELANGGAN MARAH!',
            tone: 'coral',
            anchor: [0, 1.9, 6.2],
          });
          break;
        }
        case 'prioritized': sounds.play('prioritize'); break;
        case 'service_complete': {
          sounds.play('complete');
          shiftCombo += 1;
          shiftXp += 25;
          const anchor: [number, number, number] = e.counterId === 'counter_2' ? [2.42, 2.08, 1.95] : [-2.42, 2.08, 1.95];
          spawnGameFx({
            text: '+100 PTS!',
            subtext: shiftCombo >= 2 ? 'PERFECT! ★★★★★' : 'GREAT! ★★★★★',
            tone: 'gold',
            anchor,
            burst: true,
          });
          if (shiftCombo >= 2) {
            spawnGameFx({
              text: `🔥 ${shiftCombo}× COMBO!`,
              tone: 'emerald',
              anchor,
              offsetY: -36,
            });
          }
          break;
        }
        default: break;
      }
    }
    lastHeardEventId = Math.max(lastHeardEventId, e.id);
  }
}

function renderQuickMobile(state: ShiftState): void {
  if (!isQuickMobile()) return;
  document.body.dataset.shiftPhase = state.phase;
  const canAct = state.phase === 'running' && !paused && !shiftRotating && !state.activeMoment;
  $('mp-level').textContent = currentShiftDifficulty().label;
  $('mp-goals').textContent = 'Layani '+state.targetServed+' · Tenaga ≥'+(shiftGame?.config.minEnergyToPass ?? 35)+'% · Marah ≤'+state.walkoutsAllowed;
  $('mp-score').textContent = state.liveScore + ' mata';
  $('mp-rotations').textContent = state.rotationsLeft + ' pertukaran lagi';
  $('mp-priorities').textContent = state.priorityLeft + ' keutamaan lagi';
  $('mp-message').textContent = state.result
    ? (state.result.passed ? 'Syabas! Syif lulus' : 'Syif tamat, cuba lagi') + ' · ' + '★'.repeat(state.result.stars) + ' · ' + state.served + '/' + state.targetServed + ' pelanggan'
    : shiftMessageText || (state.phase === 'briefing' ? 'Tekan Mula. Pelanggan dilayan automatik.' : 'Pelanggan dilayan automatik.');
  $('mp-difficulty').hidden = state.phase === 'running';
  document.querySelectorAll<HTMLButtonElement>('[data-mp-level]').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.mpLevel === activeShiftDifficultyId));
    b.disabled = state.phase === 'running';
  });
  const stamina = new Map(state.staff.map(s => [s.id, s]));
  for (const [i,c] of state.counters.entries()) {
    const b=$<HTMLButtonElement>('mp-rotate-'+i);
    const category = snapshot?.tickets.find(t => t.number === c.ticketNumber)?.category;
    const options = c.options.filter(o => !stamina.get(o.id)?.atCounter && shiftGame?.canRotate(c.id,o.id).ok)
      .sort((a,b) => {
        const rank=(o: typeof a) => (stamina.get(o.id)?.stamina ?? 0) + (category && o.expertise.includes(category) ? 15 : 0);
        return rank(b)-rank(a);
      });
    const relief=options[0];
    b.dataset.counter=c.id; b.dataset.staff=relief?.id ?? '';
    b.dataset.warn= c.stamina < (shiftGame?.config.minEnergyToPass ?? 35)+15 ? 'yes' : 'no';
    $('mp-energy-'+i).textContent=Math.round(c.stamina)+'%';
    $('mp-fill-'+i).style.width=Math.max(0,Math.min(100,c.stamina))+'%';
    $('mp-relief-'+i).textContent=relief ? 'Ganti · '+relief.shortName : 'Ganti staf';
    b.disabled=!canAct || state.rotationsLeft<=0 || !relief;
  }
  const waiting = state.waitingGuests.filter(g=>!g.prioritized);
  const picked = waiting.find(g => g.ticketId===mobileSelectedTicket);
  if(!picked) mobileSelectedTicket=null;
  const guest=picked ?? waiting.sort((a,b)=>a.patience-b.patience || Number(b.priorityNeed)-Number(a.priorityNeed))[0];
  const priority=$<HTMLButtonElement>('mp-priority');
  priority.dataset.ticket=guest?.ticketId??'';
  priority.disabled=!canAct || state.priorityLeft<=0 || !guest;
  priority.dataset.warn=guest && guest.patience<40?'yes':'no';
  $('mp-guest').textContent=guest ? (picked?'Dipilih: ':'')+guest.number+' · '+Math.round(guest.patience)+'% sabar' : 'Tiada pelanggan menunggu';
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
  const mobileClock = document.getElementById('mobile-shift-clock');
  if (mobileClock) mobileClock.textContent = formatClock(clockSeconds);
  const mobileAction = document.getElementById('mobile-shift-action') as HTMLButtonElement | null;
  if (mobileAction) {
    mobileAction.textContent = isRunning ? (paused ? 'Sambung' : 'Jeda') : (state.phase === 'ended' ? 'Ulang' : 'Mula');
    mobileAction.disabled = shiftRotating;
  }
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
  const howto = document.getElementById('shift-howto');
  if (howto) howto.hidden = state.phase !== 'briefing';
  const setup = document.getElementById('shift-setup');
  // Difficulty stays visible in the ended state — that is exactly when the player picks another tier.
  if (setup) setup.hidden = state.phase === 'running';
  document.querySelectorAll<HTMLButtonElement>('#shift-difficulty [data-difficulty]').forEach((button) => {
    button.disabled = state.phase === 'running' || shiftRotating;
  });
  $('shift-intro-copy').innerHTML = shiftNudge(state, cfg, paused);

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
  updateShiftObjectives(state, cfg);
  renderShiftQueue(state);
  renderShiftMoment(state);
  renderQuickMobile(state);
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
  lastHeardEventId = 0;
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
  lastHeardEventId = 0;
  if (!sim) return;
  sim.reset();
  if (shiftGame && sim.scenario.id === 'shift') {
    shiftGame = new ShiftGame(sim, SHIFT_ELIGIBILITY, currentShiftDifficulty().config);
    shiftRotating = false;
    shiftMessageText = '';
    shiftCombo = 0;
    shiftXp = 0;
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
    liteWorld?.render(snapshot);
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
  liteWorld?.render(snapshot);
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

function setQuality(input: QualityInput): void {
  const quality = normalizeQuality(input);
  if (!quality || !QUALITIES.includes(quality)) return;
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
  bindMobilePanelControls();
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  if (isTouchDevice) {
    const hint = document.querySelector<HTMLElement>('.caption-hint');
    if (hint) hint.textContent = 'Seret 1 jari untuk pusing · cubit 2 jari untuk zum';
  }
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

  document.body.dataset.mode = lightweightMode ? '2d' : '3d';
  $('mode-switch').textContent = lightweightMode ? 'Paparan 3D (GPU)' : 'Grafik ringan';
  if (lightweightMode) {
    $('tab-btn-explore').hidden = true;
    $('btn-panel-collapse').textContent = 'Lihat ruang';
    $('btn-panel-collapse').setAttribute('aria-label','Sorok panel untuk melihat ruang permainan');
    $('perf-fps').parentElement?.setAttribute('hidden','');
    $('intro-explore-choice').querySelector('strong')!.textContent = 'Paparan 3D (GPU)';
    $('perf-gpu').textContent = 'Canvas 2D · tanpa WebGL';
    $('perf-calls').textContent = '0 GLB dimuat';
    $('perf-tri').textContent = 'Grafik ringan';
    $('loading-mode-switch').hidden = true;
    const host = document.createElement('div'); host.className='cloud-world';
    const frame = document.createElement('div'); frame.className='cloud-world-frame'; host.append(frame);
    const caption = document.createElement('p'); caption.className='cloud-world-caption';
    caption.textContent = 'Pilih pelanggan atau kaunter untuk melihat tindakan. Simulasi fiksyen.';
    host.append(caption); $('scene').append(host);
    const focusControl = (selector: string) => {
      if (activeTab !== 'shift') setTab('shift');
      const el = document.querySelector<HTMLElement>(selector);
      if (el) { setPanelCollapsed(false); el.scrollIntoView({block:'center'}); el.focus({preventScroll:true}); }
    };
    liteWorld = new LiteWorld(frame, {
      onGuest: id => {
        if (isQuickMobile() && activeTab==='shift' && document.body.dataset.mobileDetails!=='1') {
          mobileSelectedTicket=id; renderShiftUI(); $('mp-priority').focus({preventScroll:true}); return;
        }
        focusControl('[data-ticket="' + CSS.escape(id) + '"] [data-prioritize]');
      },
      onCounter: id => {
        if (isQuickMobile() && activeTab==='shift' && document.body.dataset.mobileDetails!=='1') {
          const index=shiftGame?.getState().counters.findIndex(c=>c.id===id)??-1;
          if(index>=0) $('mp-rotate-'+index).focus({preventScroll:true});
          return;
        }
        focusControl('[data-shift-counter="' + CSS.escape(id) + '"] [data-field="relief"]');
      },
    });
    if (snapshot) liteWorld.render(snapshot);
    if (frame.dataset.canvasFallback === 'true') caption.textContent='Grafik Canvas tidak tersedia. Gunakan panel kawalan untuk bermain.';
  } else {
  try {
  const engine = await import('./scene/OfficeScene');
  const [three, chars] = await Promise.all([import('three'), import('./scene/CharacterLibrary')]);
  Vector3 = three.Vector3;
  const probe = engine.detectGpu();
  if (debugApi) debugApi.gpu = probe;
  if (!probe.webgl2) throw new Error('WebGL2 tidak tersedia');
  const qParam = normalizeQuality(params.get('quality'));
  const mobileLike = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (navigator.maxTouchPoints > 0 && Math.min(window.screen.width, window.screen.height) < 900);
  const initialQuality: QualityLevel = qParam ?? (probe.software || mobileLike ? 'low' : 'high');
  updateLoading(probe.software || mobileLike ? 'Software/mobile WebGL detected — using adaptive LOW defaults…' : 'Hardware WebGL detected — preparing HIGH quality…', 0.04);

  const sceneEl = $('scene');
  scene = new engine.OfficeScene(sceneEl, initialQuality);
  $<HTMLSelectElement>('quality-select').value = initialQuality;
  scene.onViewChanged = (id, cutaway) => applyViewUi(id, cutaway);
  scene.onOrbitStart = () => {
    $('caption-kicker').textContent = 'Free orbit · drag to explore';
  };

  updateLoading('Loading office environment (GLB)…', 0.08);
  await scene.loadEnvironment((f) => updateLoading('Loading office environment (GLB)…', 0.08 + 0.4 * f));
  updateLoading('Loading 21 character prototypes (17 staff + 4 guests)…', 0.5);
  const library = await chars.loadCharacterLibrary(ALL_CHARACTER_ARCHETYPES, (loaded, total) => {
    updateLoading(`Loading character prototypes ${loaded} / ${total}…`, 0.5 + 0.45 * (loaded / total));
  });
  scene.initActors(library);
  updateLoading('Placing staff, opening counters and preparing the floor…', 0.97);

  scene.setView(activeViewId, { instant: true, silent: true });
  if (activeTab === 'shift' && !params.get('view')) {
    scene.setView(SHIFT_VIEW_ID, { instant: true, silent: true });
    activeViewId = SHIFT_VIEW_ID;
  }
  const currentView = VIEW_BY_ID.get(activeViewId)!;
  applyViewUi(activeViewId, Boolean(currentView.cutaway));
  scene.syncCustomers(snapshot);
  scene.staffSystem?.applyCounters(snapshot.counters);
  setSpeed(speed);
  updatePlayUi();
  scene.render();
  scene.update(0.016);
  refreshPerfLabels(true);
  } catch (error) {
    console.warn('3D unavailable; returning to lightweight mode', error);
    const url = new URL(window.location.href);
    url.searchParams.set('mode','2d'); url.searchParams.delete('quality'); url.searchParams.delete('view');
    url.searchParams.set('tab','shift'); url.searchParams.set('intro','1');
    window.location.replace(url.href); return;
  }
  }

  updateLoading('Sedia', 1);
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
        if (lightweightMode) liteWorld?.render(snapshot);
        queueDirty = true;
        hearShiftEvents();
      }
      if (shiftFinished) {
        paused = true;
        shiftMessageText = '';
        recordShiftCompletion();
        updatePlayUi();
        queueDirty = true;
        renderShiftUI();
        const result = shiftGame?.getState().result;
        if (result) {
          sounds.play(result.passed ? 'pass' : 'fail');
          if (result.medals.some((m) => m.earned)) window.setTimeout(() => sounds.play('medal'), 700);
        }
      }
    }
    scene?.noteFrameTime(realDt * 1000);
    scene?.update(dt, paused ? 1 : speed);
    scene?.render();
    if (scene) { updateLabels(); updateShiftHud(); }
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
      if (scene) $('perf-fps').textContent = liveFps >= 100 ? String(Math.round(liveFps)) : liveFps.toFixed(liveFps < 10 ? 1 : 0);
      frameCounter = 0;
      fpsWindowTime = 0;
    }
    scheduleLoop();
  };
  function scheduleLoop(): void {
    if (lightweightMode) window.setTimeout(() => loop(performance.now()), 100);
    else window.requestAnimationFrame(loop);
  }
  scheduleLoop();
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
  // 1% low FPS: mean reciprocal frame time of the slowest 1% of frames (minimum one frame).
  const descending = [...valid].sort((a, b) => b - a);
  const lowCount = Math.max(1, Math.ceil(descending.length * 0.01));
  const lowMeanMs = descending.slice(0, lowCount).reduce((a, b) => a + b, 0) / lowCount;
  const onePercentLowFps = lowMeanMs > 0 ? 1000 / lowMeanMs : 0;
  const meanMs = valid.length ? elapsed / valid.length : 0;
  const variance = valid.length ? valid.reduce((a, b) => a + (b - meanMs) ** 2, 0) / valid.length : 0;
  const frameMsStdDev = Math.sqrt(variance);
  const chromeMemory = (performance as Performance & {
    memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number };
  }).memory;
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
    onePercentLowFps: Number(onePercentLowFps.toFixed(2)),
    frameMsStdDev: Number(frameMsStdDev.toFixed(2)),
    browserMemory: chromeMemory ? {
      usedJSHeapSize: chromeMemory.usedJSHeapSize,
      totalJSHeapSize: chromeMemory.totalJSHeapSize,
      jsHeapSizeLimit: chromeMemory.jsHeapSizeLimit,
    } : null,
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
    resolutionScale: stats.resolutionScale,
    adaptiveFrameMs: stats.adaptiveFrameMs,
    shadowMapSize: stats.shadowMapSize,
    shadowUpdateStride: stats.shadowUpdateStride,
    rectLightsActive: stats.rectLightsActive,
    animationStride: stats.animationStride,
    blobShadowInstances: stats.blobShadowInstances,
    characterTexturesBeforeSharing: stats.characterTexturesBeforeSharing,
    characterTexturesAfterSharing: stats.characterTexturesAfterSharing,
    characterMaterialsBeforeSharing: stats.characterMaterialsBeforeSharing,
    characterMaterialsAfterSharing: stats.characterMaterialsAfterSharing,
    geometries: stats.geometries,
    textures: stats.textures,
    estimatedGeometryBytes: stats.estimatedGeometryBytes,
    estimatedTextureBytes: stats.estimatedTextureBytes,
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
      liteWorld?.render(snapshot);
        queueDirty = true;
        renderQueueUI();
        renderShiftUI();
      }
      return result;
    },
    prioritizeShift: (ticketId) => {
      if (!shiftGame || !sim || sim.scenario.id !== 'shift') return { ok: false, message: 'Tiada syif aktif.' };
      const result = shiftGame.prioritize(ticketId);
      if (result.ok) {
        queueDirty = true;
        renderShiftUI();
      }
      return result;
    },
    resolveShiftMoment: (optionId) => {
      if (!shiftGame || !sim || sim.scenario.id !== 'shift') return { ok: false, message: 'Tiada syif aktif.' };
      const result = shiftGame.resolveMoment(optionId);
      if (result.ok) {
        snapshot = sim.getSnapshot();
        scene?.syncCustomers(snapshot);
        if (lightweightMode) liteWorld?.render(snapshot);
        queueDirty = true;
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
debugApi.gpu = null;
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
    if (panel) setPanelCollapsed(!panel.classList.contains('is-collapsed'));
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
