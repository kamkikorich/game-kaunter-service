import '@fontsource-variable/manrope';
import './styles.css';
import './strada.css';
import './arcade.css';
import './floor.css';
import './qms.css';
import './incident.css';
import { ResponseUi, privacyFeedback } from './responseUi';
import { QmsUi } from './qmsUi';
import { FloorControls } from './floorControls';
import { renderTask, showCareer, showCareerReward, taskFeedback } from './arcadeUi';
import { careerRank } from './game/quickEvents';
import * as THREE from 'three';
import { OfficeScene, detectGpu, normalizeQuality, QUALITY_LABELS, type QualityInput, type QualityLevel } from './scene/OfficeScene';
import { classifyDeviceProfile, detectRuntimeSignals, readSavedQuality, saveQualityPreference } from './scene/deviceProfile';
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
  characterPortraitUrl,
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
import {
  CAMPAIGN_DAYS,
  OFFICE_UPGRADES,
  applyCampaignToShiftConfig,
  applyDailyToShiftConfig,
  buildCampaignScenario,
  buildDailyScenario,
  buyUpgrade,
  campaignDayById,
  dailyDateKey,
  defaultCampaignProgress,
  readCampaignProgress,
  recordCampaignShift,
  saveCampaignProgress,
  type CampaignDayId,
  type CampaignProgress,
  type UpgradeId,
} from './game/campaign';
import { buildShareSummary, dailyInviteUrl, dailyTarget, shareScoreText } from './game/shareCard';
import {
  campaignDayText,
  difficultyLabel as i18nDiffLabel,
  normalizeLang,
  readSavedLang,
  saveLangPreference,
  t,
  traitText,
  upgradeText,
  type Lang,
} from './i18n';
import { pickGuestLine, pickStaffLine, staffTraitFor } from './game/staffTraits';
import { SoundSystem } from './audio';
import {
  advanceDutyPair,
  dutyCount,
  dutyMood,
  DUTY_SESSION_LABEL,
  emptyRotation,
  isHariBertemuPelanggan,
  nextHariBertemuPelanggan,
  peekDutyPair,
  readRotation,
  saveRotation,
  upcomingSessions,
  type DutyOptions,
  type DutyPair,
  type DutyPoolItem,
  type RotationState,
} from './game/counterRotation';
import { launch as launchCommunity } from './community/hub';
import { afterShift, readOffice, saveOffice, weekKey, type Office as CommunityOffice } from './community/progression';
import { officeThemeFor } from './game/officeCalendar';
import { createMobileRuntime } from './community/mobileRuntime';
import { collectStory, emptyJournal, readJournal, saveJournal, type JournalState } from './community/journal';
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
// Keep the scene controls and instructions legible over the moving office.
import './theme.css';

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
  respondQms: (visitorId: string, action: import('./sim/queue').QmsResponse) => boolean;
  prioritizeShift: (ticketId: string) => { ok: boolean; message: string };
  routeShift: (ticketId: string, counterId: string) => { ok: boolean; matched: boolean; scoreDelta: number; message: string };
  resolveAssist: (ticketId?: string) => { ok: boolean; message: string; scoreDelta?: number };
  resolveShiftMoment: (optionId: string) => { ok: boolean; message: string; quality?: string; scoreDelta?: number; patienceDelta?: number };
  resolveStaffEvent: (optionId: string) => { ok: boolean; message: string; quality?: string; scoreDelta?: number; timedOut?: boolean };
  setShiftDifficulty: (id: string) => void;
  getCampaignState: () => { dayId: CampaignDayId; dailyMode: boolean; progress: CampaignProgress };
  setCampaignDay: (id: string) => void;
  setDailyMode: (enabled: boolean) => void;
  getLang: () => Lang;
  setLang: (lang: string) => void;
  getShareSummary: () => string | null;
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
let completedDifficultyId: ShiftDifficultyId = startingDifficulty;
const initialDayParam = params.get('day');
let activeCampaignDayId: CampaignDayId = CAMPAIGN_DAYS.some((d) => d.id === initialDayParam)
  ? (initialDayParam as CampaignDayId)
  : 'day_1';
let activeLang: Lang = 'ms';
let dailyMode = params.get('mode') === 'daily';
let shiftDate = dailyDateKey();
let campaignProgress: CampaignProgress = defaultCampaignProgress();
let lastShiftReward: { coinsEarned: number; unlockedNewDay: CampaignDayId | null; dailyBonus: number } | null = null;
let scene: OfficeScene | null = null;
let qms: QmsUi | null = null;
let responseUi: ResponseUi | null = null;
let floor: FloorControls | null = null;
let sim: QueueSimulation | null = null;
let snapshot: QueueSnapshot | null = null;
let shiftGame: ShiftGame | null = null;
let shiftRecords: ShiftRecordTable = {};
let shiftRotating = false;
let shiftMessageText = '';
const sounds = new SoundSystem();
let communityOffice: CommunityOffice | null = null;
let communityRuntime: ReturnType<typeof createMobileRuntime> | null = null;
let journalState: JournalState = emptyJournal();
let rotationState: RotationState = emptyRotation();
let activeDutyPair: DutyPair | null = null;
let dutyCommitted = false;
const DUTY_OFFICERS: readonly DutyPoolItem[] = SHIFT_ELIGIBLE_OFFICERS;
const DUTY_CLERKS: readonly DutyPoolItem[] = SHIFT_ELIGIBLE_CLERKS;
let lastHeardEventId = 0;
let momentToastTimer: number | null = null;
let callBannerTimer: number | null = null;
let shiftCombo = 0;
let newPersonalBest = false;
let rushAnnounced = false;
let lastTickSecond = -1;
let autoPausedByVisibility = false;
let lastSpeechAt = 0;
const lastSpeechByKey = new Map<string, number>();
const tiredBubbleSent = new Set<string>();
let completeSpeechFlip = 0;
interface ActiveSpeechBubble {
  el: HTMLDivElement;
  key: string;
  anchor: () => THREE.Vector3 | null;
  expiresAt: number;
  fading: boolean;
}
const activeSpeechBubbles: ActiveSpeechBubble[] = [];
let openSwapCounterId: string | null = null;
let openGuestTicketId: string | null = null;
let panelCollapsed = params.get('panel') !== '1';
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
  return members.map((m) => ({ ...m, expertise: shiftExpertiseFor(m), trait: staffTraitFor(m.id) }));
}

const SHIFT_ELIGIBILITY = { officer: withExpertise(SHIFT_ELIGIBLE_OFFICERS), clerk: withExpertise(SHIFT_ELIGIBLE_CLERKS) };

/** Hari Bertemu Pelanggan: add the scheduled manager / unit-head officer to the relief pool. */
function shiftEligibility() {
  const pair = activeDutyPair;
  if (!pair?.hbp) return SHIFT_ELIGIBILITY;
  const head = STAFF_BY_ID.get(pair.officerId);
  if (!head || SHIFT_ELIGIBILITY.officer.some((o) => o.id === head.id)) return SHIFT_ELIGIBILITY;
  return { officer: [...SHIFT_ELIGIBILITY.officer, ...withExpertise([head])], clerk: SHIFT_ELIGIBILITY.clerk };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element #${id}`);
  return el as T;
};

const maybe = <T extends HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;

function haptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* ignore unsupported haptic engines */
  }
}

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
  document.querySelectorAll<HTMLButtonElement>('[data-dock-view]').forEach((btn) => {
    const active = btn.dataset.dockView === id;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.querySelectorAll<HTMLButtonElement>('[data-shift-cam]').forEach((btn) => {
    const active = btn.dataset.shiftCam === id;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  const dockCut = maybe<HTMLButtonElement>('dock-cutaway-btn');
  if (dockCut) dockCut.setAttribute('aria-pressed', cutaway ? 'true' : 'false');
  const capTitle = maybe('caption-title');
  if (capTitle) capTitle.textContent = def.name;
  const capDesc = maybe('caption-desc');
  if (capDesc) capDesc.textContent = def.description;
  const capKicker = maybe('caption-kicker');
  if (capKicker) capKicker.textContent = def.top ? 'Cutaway floor plan · ceiling hidden' : 'Viewpoint';
  const chipView = maybe('chip-view');
  if (chipView) chipView.textContent = def.short;
  const modeTitle = maybe('hud-mode-title');
  if (modeTitle && activeTab !== 'shift') {
    modeTitle.textContent = activeTab === 'explore' ? def.short : activeTab === 'queue' ? 'Demo Giliran' : '17 Staf';
  }
  const toggleCut = maybe<HTMLInputElement>('toggle-cutaway');
  if (toggleCut) toggleCut.checked = cutaway;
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
    const trait = staffTraitFor(s.id);
    const trTxt = traitText(trait.id, activeLang);
    const pool = dutyPoolFor(s.id);
    const mood = pool.length ? dutyMood(rotationState, s.id, pool) : 'ready';
    let duty = '';
    if (s.id === 'staff_diana' || s.id === 'staff_adrian') {
      const hbpToday = isHariBertemuPelanggan(new Date());
      const label = hbpToday
        ? (activeLang === 'ms' ? 'HBP hari ini' : 'HBP today')
        : (activeLang === 'ms' ? 'HBP: Khamis pertama' : 'HBP: first Thursday');
      duty = `<span class="roster-duty roster-duty--leave">${label} · ${activeLang === 'ms' ? 'giliran' : 'turns'} ${dutyCount(rotationState, s.id)}</span>`;
    } else if (pool.length) {
      duty = `<span class="roster-duty roster-duty--${mood}">${activeLang === 'ms' ? 'giliran' : 'turns'} ${dutyCount(rotationState, s.id)} · ${esc(dutyMoodLabel(mood))}</span>`;
    }
    return `
      <div class="roster-row" style="--i:${i}">
        <img class="avatar" src="${esc(characterPortraitUrl(s.archetype))}" alt="" loading="lazy" width="32" height="32" />
        <div class="roster-main">
          <div class="roster-name">${esc(s.name)} <span class="badge-code">${esc(s.badge)}</span> <span class="badge-code badge-grade">${esc(s.grade)}</span></div>
          <div class="roster-role">${esc(s.role)} · ${esc(s.unit)}${duty} <span class="roster-trait">${esc(trait.icon)} ${esc(trTxt.label)}</span></div>
        </div>
        <div class="roster-loc">${esc(roleTag)}</div>
      </div>`;
  }).join('');
  renderCastDuty();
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
  // Floating staff profiles: position (jawatan) + grade above each head; updated per frame.
  for (const member of STAFF_ROSTER) {
    const el = document.createElement('div');
    el.className = 'scene-label scene-label-staff';
    el.dataset.staffId = member.id;
    el.innerHTML = `<b>${esc(member.shortName)}<em>${esc(member.grade)}</em></b><small>${esc(member.role)}</small><span class="scene-label-lead" aria-hidden="true"></span>`;
    layer.appendChild(el);
  }
}

function updateLabels(): void {
  const layer = $('labels');
  layer.classList.toggle('is-off', !labelsEnabled);
  if (!labelsEnabled || !scene) return;
  const actors = scene.staffSystem ? new Map(scene.staffSystem.actors.map((a) => [a.member.id, a])) : null;
  const els = layer.children;
  const pendingStaff: Array<{ el: HTMLElement; x: number; y: number; w: number; h: number; dist: number }> = [];
  for (let i = 0; i < els.length; i += 1) {
    const el = els[i] as HTMLElement;
    if (el.dataset.staffId) {
      const actor = actors?.get(el.dataset.staffId);
      if (!actor) {
        el.style.opacity = '0';
        continue;
      }
      const clip = actor.animator.current;
      const seated = clip === 'SitIdle' || clip === 'SitType';
      const pos = actor.container.position;
      const p = scene.project(new THREE.Vector3(pos.x, pos.y + (seated ? 1.5 : 1.95), pos.z));
      if (!p.visible) {
        el.style.opacity = '0';
        continue;
      }
      const w = Number(el.dataset.w || el.offsetWidth || 84);
      const h = Number(el.dataset.h || el.offsetHeight || 26);
      if (!el.dataset.w) {
        el.dataset.w = String(w);
        el.dataset.h = String(h);
      }
      pendingStaff.push({ el, x: p.x, y: p.y, w, h, dist: pos.distanceTo(scene.camera.position) });
      continue;
    }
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
  // Keep every staff profile visible: when labels overlap, stack them upward with a leader line
  // instead of deleting any of them. Nearest staff keep the lowest slot.
  pendingStaff.sort((a, b) => a.dist - b.dist);
  const placed: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
  for (const s of pendingStaff) {
    const x0 = s.x - s.w / 2 - 2;
    const x1 = s.x + s.w / 2 + 2;
    const step = s.h + 3;
    let offset = 0;
    for (let attempt = 0; attempt < 9; attempt++) {
      const y0 = s.y - offset - s.h - 2;
      const y1 = s.y - offset + 2;
      const hit = placed.some((r) => x0 < r.x1 && x1 > r.x0 && y0 < r.y1 && y1 > r.y0);
      if (!hit || y0 < 4) break;
      offset += step;
    }
    const y0 = s.y - offset - s.h - 2;
    const y1 = s.y - offset + 2;
    placed.push({ x0, y0, x1, y1 });
    s.el.style.opacity = '1';
    s.el.style.setProperty('--lead', `${offset}px`);
    s.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${(s.y - offset).toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
}

/** World anchors (Three.js coords) for the two floating counter chips shown during the Shift game. */
const SHIFT_HUD_ANCHORS: Record<string, [number, number, number]> = {
  counter_1: [-2.42, 1.72, 1.95],
  counter_2: [2.42, 1.72, 1.95],
};

function isMobileLayout(): boolean {
  return window.innerWidth <= 880;
}

function setPanelCollapsed(collapsed: boolean): void {
  panelCollapsed = collapsed;
  const panel = document.querySelector<HTMLElement>('.panel');
  if (panel) panel.classList.toggle('is-collapsed', collapsed);
  const backdrop = maybe('drawer-backdrop');
  if (backdrop) backdrop.hidden = collapsed;
  const menuBtn = maybe('hud-btn-menu');
  if (menuBtn) {
    menuBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    menuBtn.classList.toggle('is-active', !collapsed);
  }
  if (!collapsed) {
    closeSwapPopover();
    closeGuestPopover();
    if (activeTab === 'shift' && shiftGame?.phase === 'running') renderShiftUI();
    refreshPerfLabels(true);
  }
}

function setSheetExpanded(_expanded: boolean): void {
  /* Slide-over drawer is full height on all viewports; kept as a safe no-op for legacy callers. */
}

function closeSwapPopover(): void {
  openSwapCounterId = null;
  const pop = maybe('dock-swap-popover');
  if (pop) pop.hidden = true;
}

function closeGuestPopover(): void {
  openGuestTicketId = null;
  const pop = maybe('dock-guest-popover');
  if (pop) pop.hidden = true;
}

function openGuestPopover(ticketId: string): void {
  if (!shiftGame || shiftGame.phase !== 'running') return;
  if (openGuestTicketId === ticketId) {
    closeGuestPopover();
    return;
  }
  closeSwapPopover();
  openGuestTicketId = ticketId;
  renderGuestPopover();
}

function renderGuestPopover(): void {
  const pop = maybe('dock-guest-popover');
  if (!pop) return;
  if (!openGuestTicketId || !shiftGame || !sim || shiftGame.phase !== 'running' || activeTab !== 'shift') {
    pop.hidden = true;
    return;
  }
  const snap = sim.getSnapshot();
  const ticket = snap.tickets.find((t) => t.id === openGuestTicketId);
  if (!ticket || (ticket.state !== 'waiting')) {
    openGuestTicketId = null;
    pop.hidden = true;
    return;
  }
  const state = shiftGame.getState();
  pop.hidden = false;
  const letter = shiftCatLetter(ticket.categoryLabel);
  const title = maybe('dgp-title');
  if (title) title.textContent = `${ticket.number} · ${ticket.categoryLabel} (${letter})`;
  const patience = maybe('dgp-patience');
  if (patience) patience.textContent = `${Math.round(ticket.patience)}%`;

  for (const [btnId, counterId] of [
    ['dgp-route-k1', 'counter_1'],
    ['dgp-route-k2', 'counter_2'],
  ] as const) {
    const btn = maybe<HTMLButtonElement>(btnId);
    const cv = state.counters.find((c) => c.id === counterId);
    if (!btn || !cv) continue;
    const matched = cv.expertise.includes(ticket.category);
    btn.classList.toggle('is-match', matched);
    const badge = btn.querySelector<HTMLElement>('[data-field="badge"]');
    if (badge) {
      badge.hidden = !matched;
      badge.textContent = t(activeLang, 'expert');
    }
    const shortName = cv.staffName.replace(/^(Encik|Puan)\s+/i, '').split(/\s+/)[0] ?? cv.staffName;
    const sub = btn.querySelector<HTMLElement>('[data-field="staff"]');
    if (sub) sub.textContent = ticket.preferredCounterId === counterId ? `${shortName} · ${t(activeLang, 'selected')}` : shortName;
  }

  const prioBtn = maybe<HTMLButtonElement>('dgp-prioritize');
  if (prioBtn) {
    const canPrio = ticket.state === 'waiting' && ticket.priorityRank === 0 && state.priorityLeft > 0 && !paused;
    prioBtn.disabled = !canPrio;
    const prioTop = prioBtn.querySelector<HTMLElement>('.dgp-btn-top span');
    if (prioTop) prioTop.textContent = `⚡ ${t(activeLang, 'prioritize')}`;
    const sub = prioBtn.querySelector<HTMLElement>('[data-field="budget"]');
    if (sub) sub.textContent = ticket.priorityRank > 0 ? t(activeLang, 'prioritized') : t(activeLang, 'left', { n: state.priorityLeft });
  }
}

function showCallBanner(text: string): void {
  const el = maybe('call-banner');
  const toast = maybe('shift-moment-toast');
  if (!el || activeTab !== 'shift' || visibleOverlay() || (toast && !toast.hidden)) return;
  el.textContent = text;
  el.hidden = false;
  if (callBannerTimer !== null) window.clearTimeout(callBannerTimer);
  callBannerTimer = window.setTimeout(() => {
    el.hidden = true;
    callBannerTimer = null;
  }, 2200);
}

function clearSpeechBubbles(): void {
  while (activeSpeechBubbles.length > 0) {
    activeSpeechBubbles.pop()?.el.remove();
  }
}

function spawnSpeechBubble(opts: {
  key: string;
  speaker: 'staff' | 'guest';
  tone?: 'normal' | 'happy' | 'angry';
  text: string;
  anchor: () => THREE.Vector3 | null;
  durationMs?: number;
  interactive?: boolean;
}): void {
  const layer = maybe('speech-layer');
  if (!layer || !scene || activeTab !== 'shift' || visibleOverlay()) return;
  const now = performance.now();
  const minGlobal = opts.interactive ? 600 : 2200;
  if (now - lastSpeechAt < minGlobal) return;
  const lastKey = lastSpeechByKey.get(opts.key) ?? -Infinity;
  if (now - lastKey < 5000) return;
  const pos = opts.anchor();
  if (!pos) return;
  while (activeSpeechBubbles.length >= 2) {
    activeSpeechBubbles.shift()?.el.remove();
  }
  const el = document.createElement('div');
  el.className = 'speech-bubble';
  el.dataset.speaker = opts.speaker;
  el.dataset.tone = opts.tone ?? 'normal';
  el.textContent = opts.text;
  layer.appendChild(el);
  lastSpeechAt = now;
  lastSpeechByKey.set(opts.key, now);
  activeSpeechBubbles.push({
    el,
    key: opts.key,
    anchor: opts.anchor,
    expiresAt: now + (opts.durationMs ?? 2400),
    fading: false,
  });
}

function updateSpeechBubbles(): void {
  if (activeSpeechBubbles.length === 0) return;
  if (!scene || activeTab !== 'shift' || visibleOverlay()) {
    clearSpeechBubbles();
    return;
  }
  const now = performance.now();
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (let i = activeSpeechBubbles.length - 1; i >= 0; i -= 1) {
    const b = activeSpeechBubbles[i];
    if (now >= b.expiresAt) {
      b.el.remove();
      activeSpeechBubbles.splice(i, 1);
      continue;
    }
    if (!b.fading && b.expiresAt - now <= 360) {
      b.fading = true;
      b.el.classList.add('is-fading');
    }
    const worldPos = b.anchor();
    if (!worldPos) {
      b.el.style.opacity = '0';
      continue;
    }
    const p = scene.project(worldPos);
    if (!p.visible) {
      b.el.style.opacity = '0';
      continue;
    }
    const clampedX = Math.max(92, Math.min(w - 92, p.x));
    const staffOffset = b.el.dataset.speaker === 'staff' && w < h && activeViewId === SHIFT_VIEW_ID ? 56 : 0;
    const clampedY = Math.max(96, Math.min(h - 138, p.y - staffOffset));
    b.el.style.opacity = '';
    b.el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
}

function handleResolveAssist(ticketId?: string): void {
  if (!shiftGame || !sim || shiftGame.phase !== 'running') return;
  const guestTicketId = ticketId ?? shiftGame.getState().activeAssist?.ticketId;
  const res = shiftGame.resolveAssist(ticketId);
  if (!res.ok) return;
  shiftCombo += 1;
  sounds.play('assist');
  if (shiftCombo >= 2) sounds.playCombo(shiftCombo);
  if (shiftCombo >= 3) scene?.punchCamera(0.035, 170);
  haptic([14, 24, 22]);
  shiftMessageText = res.message;
  spawnGameFx({
    text: `✨ +${res.scoreDelta ?? 50} PTS`,
    subtext: `${res.label ?? 'BANTUAN'} · ${res.ticketNumber ?? ''}`,
    tone: 'gold',
    anchor: [0, 2.0, 4.0],
  });
  snapshot = sim.getSnapshot();
  scene?.customerSystem?.setAssistTicketId(null);
  scene?.syncCustomers(snapshot);
  if (guestTicketId) {
    scene?.showGuestFeedback(guestTicketId);
    spawnSpeechBubble({
      key: `assist:${guestTicketId}`,
      speaker: 'guest',
      tone: 'happy',
      text: pickGuestLine('assist', shiftCombo, activeLang),
      anchor: () => scene?.customerSystem?.getActorWorldPosition(guestTicketId) ?? null,
      interactive: true,
    });
  }
  queueDirty = true;
  renderShiftUI();
}

function handleRouteGuest(ticketId: string, counterId: string): void {
  if (!shiftGame || !sim || shiftGame.phase !== 'running') return;
  const res = shiftGame.routeGuest(ticketId, counterId);
  if (!res.ok) return;
  closeGuestPopover();
  sounds.play('triage');
  haptic(res.matched ? [12, 24, 16] : 10);
  shiftMessageText = res.message;
  const anchor: [number, number, number] = counterId === 'counter_2' ? [2.42, 2.0, 2.2] : [-2.42, 2.0, 2.2];
  scene?.showCounterFeedback(counterId, res.matched ? 'gold' : 'sky');
  if (res.matched && res.scoreDelta > 0) {
    shiftCombo += 1;
    if (shiftCombo >= 2) sounds.playCombo(shiftCombo);
    spawnGameFx({
      text: `🎯 +${res.scoreDelta} PTS`,
      subtext: 'PADANAN PAKAR!',
      tone: 'gold',
      anchor,
    });
  } else {
    spawnGameFx({
      text: counterId === 'counter_2' ? '→ K2' : '→ K1',
      subtext: res.matched ? 'PAKAR' : 'FAIL DISEDIAKAN',
      tone: 'sky',
      anchor,
    });
  }
  snapshot = sim.getSnapshot();
  scene?.syncCustomers(snapshot);
  if (res.matched) {
    spawnSpeechBubble({
      key: `triage:${ticketId}`,
      speaker: 'guest',
      tone: 'happy',
      text: pickGuestLine('triage', shiftCombo, activeLang),
      anchor: () => scene?.customerSystem?.getActorWorldPosition(ticketId) ?? null,
      interactive: true,
    });
  }
  queueDirty = true;
  renderShiftUI();
}

function openSwapPopover(counterId: string): void {
  if (!shiftGame || shiftGame.phase !== 'running') return;
  if (openSwapCounterId === counterId) {
    closeSwapPopover();
    return;
  }
  closeGuestPopover();
  openSwapCounterId = counterId;
  renderSwapPopover();
}

function renderSwapPopover(): void {
  const pop = maybe('dock-swap-popover');
  if (!pop) return;
  if (!openSwapCounterId || !shiftGame || shiftGame.phase !== 'running' || activeTab !== 'shift') {
    pop.hidden = true;
    return;
  }
  const state = shiftGame.getState();
  const cv = state.counters.find((c) => c.id === openSwapCounterId);
  if (!cv) {
    pop.hidden = true;
    return;
  }
  pop.hidden = false;
  const title = maybe('dsp-title');
  if (title) {
    const roleText = cv.role === 'officer' ? t(activeLang, 'officer') : t(activeLang, 'clerk');
    title.textContent = t(activeLang, 'swapCounterTitle', { label: cv.label, role: roleText });
  }
  const turns = maybe('dsp-turns');
  if (turns) turns.textContent = t(activeLang, 'swapsLeft', { n: state.rotationsLeft });
  const list = maybe('dsp-list');
  if (!list) return;
  // Preserve the pressed button and the scroll position while stamina updates.
  const key = [activeLang, cv.id, ...cv.options.map(o => o.id)].join('|');
  const staminaMap = new Map(state.staff.map((s) => [s.id, Math.round(s.stamina)]));
  const canAct = state.rotationsLeft > 0 && !shiftRotating;
  if (list.dataset.key === key) {
    for (const btn of list.querySelectorAll<HTMLButtonElement>('[data-swap-staff]')) {
      btn.disabled = !canAct;
      const value = btn.querySelector('strong');
      const text = `${staminaMap.get(btn.dataset.swapStaff!) ?? 100}%`;
      if (value && value.textContent !== text) value.textContent = text;
    }
    return;
  }
  list.dataset.key = key;
  list.innerHTML = cv.options
    .map((o) => {
      const exp = o.expertise.length ? o.expertise.map((cat) => SHIFT_EXP_LETTER[cat] ?? '?').join('') : '–';
      const stam = staminaMap.get(o.id) ?? 100;
      const traitHtml = o.trait
        ? `<span class="dsp-trait">${esc(o.trait.icon)} ${esc(traitText(o.trait.id, activeLang).short)}</span>`
        : '';
      return `<button class="dsp-item" type="button" data-swap-staff="${esc(o.id)}"${canAct ? '' : ' disabled'}>
        <span class="dsp-item-top"><span>${esc(o.shortName)}</span><span class="dsp-exp">${esc(exp)}</span></span>
        ${traitHtml}
        <span class="dsp-item-meta"><span>${esc(t(activeLang, 'energy'))}</span><strong class="mono">${stam}%</strong></span>
      </button>`;
    })
    .join('');
}

function bindMobilePanelControls(): void {
  maybe('btn-panel-collapse')?.addEventListener('click', () => setPanelCollapsed(true));
  maybe('drawer-backdrop')?.addEventListener('click', () => setPanelCollapsed(true));
  maybe('hud-btn-menu')?.addEventListener('click', () => setPanelCollapsed(!panelCollapsed));
  maybe('dsp-close')?.addEventListener('click', () => closeSwapPopover());
  maybe('dgp-close')?.addEventListener('click', () => closeGuestPopover());
  maybe('dgp-route-k1')?.addEventListener('click', () => {
    if (openGuestTicketId) handleRouteGuest(openGuestTicketId, 'counter_1');
  });
  maybe('dgp-route-k2')?.addEventListener('click', () => {
    if (openGuestTicketId) handleRouteGuest(openGuestTicketId, 'counter_2');
  });
  maybe('dgp-prioritize')?.addEventListener('click', () => {
    if (!openGuestTicketId || !shiftGame) return;
    const tid = openGuestTicketId;
    closeGuestPopover();
    const res = shiftGame.prioritize(tid);
    shiftMessageText = res.message;
    if (res.ok) {
      sounds.play('prioritize');
      spawnGameFx({ text: '⚡ LEBIH TENANG!', subtext: 'GILIRAN QMS KEKAL', tone: 'sky', anchor: [0, 1.9, 4.2] });
      snapshot = sim?.getSnapshot() ?? snapshot;
      if (snapshot) scene?.syncCustomers(snapshot);
    }
    renderShiftUI();
  });
  maybe('dsp-list')?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-swap-staff]');
    if (!btn || btn.disabled || !openSwapCounterId) return;
    const cid = openSwapCounterId;
    const sid = btn.dataset.swapStaff ?? '';
    closeSwapPopover();
    void rotateShiftStaff(cid, sid);
  });
  maybe('dock-c1')?.addEventListener('click', () => openSwapPopover('counter_1'));
  maybe('dock-c2')?.addEventListener('click', () => openSwapPopover('counter_2'));
  maybe('dock-start-shift')?.addEventListener('click', () => startShift());
  maybe('dock-priority')?.addEventListener('click', () => triggerSmartPriority());
  maybe('shift-hud')?.addEventListener('click', (event) => {
    const chip = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-hud-counter]');
    if (!chip) return;
    openSwapPopover(chip.dataset.hudCounter ?? '');
  });
  maybe('end-replay')?.addEventListener('click', () => {
    hideOverlay('shift-end-modal', false);
    if (!dailyMode && lastShiftReward?.unlockedNewDay) {
      activeCampaignDayId = lastShiftReward.unlockedNewDay;
      lastShiftReward = null;
      initializeShiftSimulation();
    }
    startShift();
  });
  maybe('end-share')?.addEventListener('click', async () => {
    const summary = buildCurrentShareSummary();
    if (!summary) return;
    const url = currentShareUrl();
    const outcome = await shareScoreText({ title: 'PERKESO Keningau 3D', text: summary, url });
    if (outcome === 'copied') showMomentToast(t(activeLang, 'copiedToast'), 'best');
    else if (outcome === 'failed') showMomentToast(t(activeLang, 'shareFailedToast'), 'poor');
  });
  maybe('end-details')?.addEventListener('click', () => {
    hideOverlay('shift-end-modal', false);
    setTab('shift');
    setPanelCollapsed(false);
  });
  maybe('dock-cutaway-btn')?.addEventListener('click', () => {
    if (!scene) return;
    scene.setCutaway(!cutawayState);
  });
  maybe('dock-queue-play')?.addEventListener('click', () => {
    paused = !paused;
    updatePlayUi();
  });
  maybe('dock-queue-step')?.addEventListener('click', () => {
    paused = true;
    updatePlayUi();
    stepSimulation(5);
  });
  maybe('dock-queue-speed')?.addEventListener('click', () => cycleSpeed());
  maybe('dock-queue-reset')?.addEventListener('click', () => resetSimulation());
  maybe('hud-btn-cam')?.addEventListener('click', () => cycleCameraView());
  maybe('hud-btn-speed')?.addEventListener('click', () => cycleSpeed());
  maybe('hud-btn-pause')?.addEventListener('click', () => {
    if (activeTab === 'shift') {
      if (!shiftGame || shiftGame.phase !== 'running') startShift();
      else toggleShiftPause();
    } else {
      paused = !paused;
      updatePlayUi();
    }
  });
  bindFullscreen();
}

function syncFullscreen(): void {
  const installed = matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  const active = Boolean(document.fullscreenElement);
  const available = !installed && (active || document.fullscreenEnabled);
  const label = t(activeLang, active ? 'exitFullscreen' : 'fullscreen');
  for (const id of ['intro-fullscreen', 'hud-btn-fullscreen']) {
    const btn = $(id);
    btn.hidden = !available;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }
  $('intro-fs-label').textContent = label;
  $('hud-fs-enter').style.display = active ? 'none' : '';
  $('hud-fs-exit').style.display = active ? '' : 'none';
  const help = $('intro-fs-help');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  help.hidden = Boolean(available || installed || !ios);
  help.textContent = t(activeLang, 'homeScreen');
}

function bindFullscreen(): void {
  const toggle = async (): Promise<void> => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      const message = t(activeLang, 'screenDenied');
      if (!$('intro').hidden) {
        $('intro-fs-help').textContent = message;
        $('intro-fs-help').hidden = false;
      } else showMomentToast(message, 'ok');
    }
  };
  $('intro-fullscreen').addEventListener('click', toggle);
  $('hud-btn-fullscreen').addEventListener('click', toggle);
  document.addEventListener('fullscreenchange', syncFullscreen);
}

function cycleSpeed(): void {
  const next = speed === 1 ? 2 : speed === 2 ? 4 : 1;
  setSpeed(next);
}

function cycleCameraView(): void {
  if (!scene) return;
  const list = activeTab === 'shift'
    ? ['shift', 'counters', 'lobby_flow', 'top']
    : CAMERA_VIEWS.filter((v) => !v.gameOnly).map((v) => v.id);
  const idx = list.indexOf(activeViewId);
  officeSetView(list[(idx + 1) % list.length]);
}

function buildExploreDockViews(): void {
  const host = maybe('dock-explore-views');
  if (!host) return;
  host.innerHTML = CAMERA_VIEWS.filter((v) => !v.gameOnly)
    .map((v) => `<button class="dock-chip${v.id === activeViewId ? ' is-active' : ''}" type="button" data-dock-view="${esc(v.id)}" aria-pressed="${v.id === activeViewId ? 'true' : 'false'}">${esc(v.short)}</button>`)
    .join('');
  host.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-dock-view]');
    if (!btn || !scene) return;
    officeSetView(btn.dataset.dockView ?? 'entrance');
  });
}

function respondQms(visitorId: string, action: import('./sim/queue').QmsResponse): boolean {
  if (paused || visibleOverlay() || activeTab !== 'shift' || !sim || !shiftGame?.respondQms(visitorId, action)) return false;
  snapshot = sim.getSnapshot();
  scene?.syncCustomers(snapshot);
  hearShiftEvents();
  queueDirty = true;
  renderShiftUI(panelCollapsed);
  return true;
}

function triggerSmartPriority(): void {
  if (!shiftGame || shiftGame.phase !== 'running' || paused) return;
  const state = shiftGame.getState();
  if (state.activeAssist) {
    handleResolveAssist(state.activeAssist.ticketId);
    return;
  }
  const urgent = state.waitingGuests
    .filter((g) => !g.prioritized && g.mood !== 'calm')
    .sort((a, b) => a.patience - b.patience)[0];
  if (urgent && state.priorityLeft > 0) {
    const res = shiftGame.prioritize(urgent.ticketId);
    shiftMessageText = res.message;
    if (res.ok) {
      sounds.play('prioritize');
      haptic(12);
      spawnGameFx({
        text: `⚡ ${urgent.number}!`,
        subtext: 'DITENANGKAN',
        tone: 'sky',
        anchor: [0, 1.9, 4.2],
      });
      snapshot = sim?.getSnapshot() ?? snapshot;
      if (snapshot) scene?.syncCustomers(snapshot);
    }
    renderShiftUI();
    return;
  }
  const unrouted = state.waitingGuests.find((g) => !g.preferredCounterId);
  if (unrouted) {
    openGuestPopover(unrouted.ticketId);
    return;
  }
  const fallback = state.waitingGuests
    .filter((g) => !g.prioritized)
    .sort((a, b) => a.patience - b.patience)[0];
  if (!fallback || state.priorityLeft <= 0) {
    if (state.priorityLeft <= 0) showMomentToast('Bantuan menenangkan sudah habis.', 'poor');
    return;
  }
  const res = shiftGame.prioritize(fallback.ticketId);
  shiftMessageText = res.message;
  if (res.ok) {
    sounds.play('prioritize');
    spawnGameFx({
      text: `⚡ ${fallback.number}!`,
      subtext: 'DITENANGKAN',
      tone: 'sky',
      anchor: [0, 1.9, 4.2],
    });
    snapshot = sim?.getSnapshot() ?? snapshot;
    if (snapshot) scene?.syncCustomers(snapshot);
  }
  renderShiftUI();
}

function bindCanvasTap(): void {
  const sceneEl = maybe('scene');
  if (!sceneEl) return;
  let downX = 0;
  let downY = 0;
  let downTime = 0;
  let downId: number | null = null;
  sceneEl.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button > 0) {
      downId = null;
      return;
    }
    downId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    downTime = performance.now();
  });
  sceneEl.addEventListener('pointercancel', () => { downId = null; });
  sceneEl.addEventListener('pointermove', (e) => {
    if (e.pointerId === downId && Math.hypot(e.clientX - downX, e.clientY - downY) > 8) downId = null;
  });
  sceneEl.addEventListener('pointerup', (e) => {
    if (downId !== e.pointerId) return;
    downId = null;
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    const dt = performance.now() - downTime;
    if (dist > 8 || dt > 350) return;
    if (activeTab !== 'shift' || !shiftGame || shiftGame.phase !== 'running' || paused || !scene) return;
    if (visibleOverlay()) return;
    // Prioritise small actionable guests and their floating icons on touch screens.
    if (e.pointerType === 'touch' && snapshot && scene.customerSystem) {
      let nearest: string | undefined;
      let radius = 24;
      for (const ticket of snapshot.tickets) {
        if (ticket.state !== 'waiting' && ticket.state !== 'checkin') continue;
        const pos = scene.customerSystem.getActorWorldPosition(ticket.id);
        if (!pos) continue;
        const head = scene.project(pos);
        pos.y *= 0.42;
        const body = scene.project(pos);
        if (!head.visible && !body.visible) continue;
        const dx = body.x - head.x;
        const dy = body.y - head.y;
        const fraction = THREE.MathUtils.clamp(((e.clientX - head.x) * dx + (e.clientY - head.y) * dy) / Math.max(1, dx * dx + dy * dy), 0, 1);
        const distance = Math.hypot(e.clientX - head.x - fraction * dx, e.clientY - head.y - fraction * dy);
        if (distance < radius) {
          nearest = ticket.id;
          radius = distance;
        }
      }
      if (nearest) {
        if (shiftGame.getState().activeAssist?.ticketId === nearest) handleResolveAssist(nearest);
        else openGuestPopover(nearest);
        return;
      }
    }
    const hit = scene.pickInteractiveTarget(e.clientX, e.clientY);
    if (!hit) {
      closeSwapPopover();
      closeGuestPopover();
      floor?.walk(e.clientX, e.clientY);
      return;
    }
    if (hit.kind === 'counter') {
      if (floor?.send(hit.counterId)) return;
      openSwapPopover(hit.counterId);
      return;
    }
    if (hit.kind === 'customer') {
      const state = shiftGame.getState();
      if (state.activeAssist?.ticketId === hit.ticketId) {
        handleResolveAssist(hit.ticketId);
        return;
      }
      const snap = sim?.getSnapshot();
      const t = snap?.tickets.find((x) => x.id === hit.ticketId);
      if (!t || (t.state !== 'waiting')) return;
      openGuestPopover(hit.ticketId);
    }
  });
}

function updateDockVisibility(): void {
  const inShift = activeTab === 'shift';
  const shiftPhase = shiftGame?.phase ?? 'briefing';
  const shiftReadout = maybe('hud-shift-readout');
  const modeReadout = maybe('hud-mode-readout');
  if (shiftReadout) shiftReadout.hidden = !inShift;
  if (modeReadout) modeReadout.hidden = inShift;
  if (!inShift && modeReadout) {
    const kicker = maybe('hud-mode-kicker');
    const title = maybe('hud-mode-title');
    if (kicker) kicker.textContent = 'PERKESO KENINGAU';
    if (title) {
      const def = VIEW_BY_ID.get(activeViewId);
      title.textContent = activeTab === 'explore' ? (def?.short ?? 'Explore') : activeTab === 'queue' ? 'Demo Giliran' : '17 Staf';
    }
  }
  const dockBrief = maybe('dock-shift-brief');
  const dockLive = maybe('dock-shift-live');
  const dockExplore = maybe('dock-explore');
  const dockQueue = maybe('dock-queue');
  if (dockBrief) dockBrief.hidden = !(inShift && shiftPhase !== 'running');
  if (dockLive) dockLive.hidden = !(inShift && shiftPhase === 'running');
  if (dockExplore) dockExplore.hidden = activeTab !== 'explore';
  if (dockQueue) dockQueue.hidden = activeTab !== 'queue';
  const hudSpeed = maybe('hud-btn-speed');
  if (hudSpeed) hudSpeed.hidden = activeTab === 'explore' || activeTab === 'cast';
  const hudPause = maybe('hud-btn-pause');
  if (hudPause) hudPause.hidden = activeTab === 'explore' || activeTab === 'cast';
  if (!(inShift && shiftPhase === 'running')) {
    renderTask(null, activeLang, paused);
    $('shift-moment').hidden = true;
    closeSwapPopover();
    closeGuestPopover();
  }
}

function updateShiftHud(): void {
  const layer = document.getElementById('shift-hud');
  if (!layer) return;
  const on = activeTab === 'shift' && Boolean(shiftGame) && Boolean(scene) && !visibleOverlay();
  layer.classList.toggle('is-on', on);
  if (!on || !scene) return;
  const mobile = isMobileLayout();
  const portraitShift = activeViewId === SHIFT_VIEW_ID && window.innerWidth < window.innerHeight;
  const panelGuard = panelCollapsed ? 0 : Math.min(404, Math.round(window.innerWidth * 0.94) + 12);
  const topGuard = 72;
  const bottomLimit = window.innerHeight - 92;
  layer.querySelectorAll<HTMLElement>('.shift-hud-chip').forEach((chip) => {
    const anchor = SHIFT_HUD_ANCHORS[chip.dataset.hudCounter ?? ''];
    if (!anchor) return;
    const p = scene!.project(new THREE.Vector3(anchor[0], anchor[1], portraitShift ? 0.12 : anchor[2]));
    const chipHalfW = mobile ? 46 : 54;
    const maxCenterX = window.innerWidth - panelGuard - chipHalfW - 8;
    const minCenterX = chipHalfW + 8;
    const offscreen = !p.visible || p.y < topGuard || p.y > bottomLimit;
    const clampedX = Math.max(minCenterX, Math.min(maxCenterX, p.x));
    const clipped = offscreen || p.x > window.innerWidth - panelGuard + 20 || p.x < -20;
    chip.hidden = clipped;
    chip.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  });
}

// ----------------------------------------------------------------------------- tabs & controls
function setTab(tab: TabId): void {
  if (tab === 'shift' && activeTab !== 'shift' && scene && activeViewId !== SHIFT_VIEW_ID) {
    viewBeforeShift = activeViewId;
    officeSetView(SHIFT_VIEW_ID);
  } else if (tab !== 'shift' && activeTab === 'shift' && scene && activeViewId === SHIFT_VIEW_ID) {
    officeSetView(viewBeforeShift ?? 'entrance');
    viewBeforeShift = null;
  }
  activeTab = tab;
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
    document.body.classList.remove('is-rush', 'is-final-ten');
    sounds.setMusicState('off');
    renderQueueUI();
    queueDirty = false;
  } else if (tab === 'cast') {
    document.body.classList.remove('is-rush', 'is-final-ten');
    sounds.setMusicState('off');
    buildRosterList();
  } else {
    document.body.classList.remove('is-rush', 'is-final-ten');
    sounds.setMusicState('off');
  }
  updateDockVisibility();
}

function bindTabs(): void {
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab as TabId));
  });
}

// ----------------------------------------------------------------------------- onboarding & help
function visibleOverlay(): HTMLElement | null {
  // A shop or career sheet can be opened above the title or results.
  return document.querySelector<HTMLElement>('#career-modal:not([hidden]), #shop-modal:not([hidden]), #help:not([hidden]), #community[open]')
    ?? document.querySelector<HTMLElement>('.overlay:not([hidden])');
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
  if (id === 'intro') document.body.classList.add('is-intro');
  const preferred = el.querySelector<HTMLElement>('[data-autofocus]') ?? focusableIn(el)[0];
  preferred?.focus();
}

function hideOverlay(id: string, restoreFocus = true): void {
  const el = $(id);
  if (el.hidden) return;
  el.hidden = true;
  if (id === 'intro') document.body.classList.remove('is-intro');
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
  scene?.setTitleIdleMode(false);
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
  updateDockVisibility();
}

function startShiftFromIntro(): void {
  scene?.setTitleIdleMode(false);
  hideOverlay('intro', false);
  setPanelCollapsed(true);
  setTab('shift');
  startShift();
  if (!tutorialSeen()) {
    paused = true;
    updatePlayUi();
    renderShiftUI();
    startTutorial();
  }
}

function openCommunity(): void {
  const dialog = maybe<HTMLDialogElement>('community');
  if (!dialog || dialog.open) return;
  communityOffice ??= readOffice(shiftStorage());
  launchCommunity(dialog, {
    lang: activeLang,
    office: communityOffice,
    passedFive: (campaignProgress.dayStars.day_5 ?? 0) > 0,
    travel: (id, away) => {
      scene?.staffSystem?.setFieldTrip(id, away);
    },
    save: (state) => {
      communityOffice = state;
      return saveOffice(shiftStorage(), state);
    },
    sound: (clip) => sounds.play(clip),
    journal: journalState.heard,
    collect: (index) => {
      const next = collectStory(journalState, index);
      if (!next.added) return false;
      journalState = next.state;
      saveJournal(shiftStorage(), journalState);
      scene?.applyCommunityProgress(journalState.heard.length);
      return true;
    },
  });
}

function bindOnboarding(): void {
  $('btn-help').addEventListener('click', () => openOverlay('help'));
  const soundBtn = document.getElementById('btn-sound') as HTMLButtonElement | null;
  const hudSoundBtn = document.getElementById('hud-btn-sound') as HTMLButtonElement | null;
  const syncSoundBtn = (): void => {
    for (const [btn, waveId, xId] of [
      [soundBtn, 'sound-on-waves', 'sound-off-x'],
      [hudSoundBtn, 'hud-sound-waves', 'hud-sound-x'],
    ] as const) {
      if (!btn) continue;
      btn.classList.toggle('is-muted', sounds.muted);
      const waves = document.getElementById(waveId);
      const x = document.getElementById(xId);
      if (waves) waves.style.display = sounds.muted ? 'none' : '';
      if (x) x.style.display = sounds.muted ? '' : 'none';
    }
  };
  const toggleSound = (): void => {
    sounds.unlock();
    sounds.setMuted(!sounds.muted);
    syncSoundBtn();
    if (!sounds.muted) sounds.play('click');
  };
  soundBtn?.addEventListener('click', toggleSound);
  hudSoundBtn?.addEventListener('click', toggleSound);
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
  maybe('help-open-community')?.addEventListener('click', () => {
    hideOverlay('help');
    openCommunity();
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
  maybe('intro-community-btn')?.addEventListener('click', openCommunity);
  maybe('community')?.addEventListener('close', () => {
    communityOffice = readOffice(shiftStorage());
    updateMissionPreview();
  });
  maybe('intro-practice-btn')?.addEventListener('click', () => {
    selectShiftDifficulty('practice');
    startShiftFromIntro();
  });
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

function currentShareUrl(): string {
  try {
    const base = window.location.origin + window.location.pathname;
    const result = shiftGame?.getState().result;
    return dailyMode && result?.passed
      ? dailyInviteUrl(base, shiftDate, completedDifficultyId, result.score.total)
      : base;
  } catch {
    return 'https://kamkikorich.github.io/game-kaunter-service/';
  }
}

function buildCurrentShareSummary(): string | null {
  const result = shiftGame?.getState().result;
  if (!result) return null;
  const dayText = campaignDayText(activeCampaignDayId, activeLang);
  const modeLabel = dailyMode ? `📅 ${t(activeLang, 'dailyBadge')} ${shiftDate}` : dayText.short;
  return buildShareSummary({
    lang: activeLang,
    modeLabel,
    difficultyLabel: i18nDiffLabel(completedDifficultyId, activeLang),
    result,
    url: currentShareUrl(),
  });
}

function setLanguage(langInput: string): void {
  const next = normalizeLang(langInput);
  if (!next) return;
  activeLang = next;
  saveLangPreference(next, shiftStorage());
  applyLanguageUi();
}

function toggleLanguage(): void {
  sounds.play('click');
  haptic(8);
  setLanguage(activeLang === 'ms' ? 'en' : 'ms');
}

function applyLanguageUi(): void {
  document.documentElement.lang = activeLang;
  syncFullscreen();
  const langLabel = activeLang === 'ms' ? 'BM · EN' : 'EN · BM';
  const introLangBtn = maybe('intro-lang-btn');
  if (introLangBtn) introLangBtn.textContent = langLabel;
  const panelLangBtn = maybe('panel-lang-btn');
  if (panelLangBtn) panelLangBtn.textContent = langLabel;
  const setText = (id: string, key: string) => {
    const el = maybe(id);
    if (el) el.textContent = t(activeLang, key);
  };
  setText('intro-tagline', 'tagline');
  setText('intro-shift-choice', 'playNow');
  setText('intro-explore-choice', 'explore3d');
  setText('intro-queue-choice', 'queueDemo');
  const communityBtn = maybe('intro-community-btn');
  if (communityBtn) communityBtn.textContent = 'Protect the Community →';
  const introLegal = document.querySelector<HTMLElement>('.intro-legal');
  if (introLegal) introLegal.textContent = t(activeLang, 'legal');
  setText('end-shop', 'upgradesBtn');
  setText('end-details', 'detailsBtn');
  setText('end-share', 'shareBtn');
  setText('btn-panel-collapse', 'closeMenu');
  setText('dock-cutaway-btn', 'roof');
  setText('shop-title', 'shopTitle');
  const shopKicker = document.querySelector<HTMLElement>('#shop-modal .intro-kicker');
  if (shopKicker) shopKicker.textContent = t(activeLang, 'shopKicker');
  const shopNote = document.querySelector<HTMLElement>('#shop-modal .shop-note');
  if (shopNote) shopNote.textContent = t(activeLang, 'shopNote');
  const helpKicker = document.querySelector<HTMLElement>('#help .intro-kicker');
  if (helpKicker) helpKicker.textContent = t(activeLang, 'helpKicker');
  setText('help-title', 'helpTitle');
  setText('help-close-2', 'close');
  setText('help-replay-tutorial', 'replayTutorial');
  setText('help-open-queue', 'queueDemo');
  setText('help-open-shift', 'startShift');
  const helpCommunity = maybe('help-open-community');
  if (helpCommunity) helpCommunity.textContent = 'Protect the Community';
  const helpArticles = document.querySelectorAll<HTMLElement>('#help .help-grid article');
  if (helpArticles[0]) {
    const h3 = helpArticles[0].querySelector('h3');
    if (h3) h3.textContent = t(activeLang, 'helpGoalTitle');
  }
  if (helpArticles[1]) {
    const h3 = helpArticles[1].querySelector('h3');
    const p = helpArticles[1].querySelector('p');
    if (h3) h3.textContent = t(activeLang, 'helpControlsTitle');
    if (p) p.innerHTML = t(activeLang, 'helpControlsBody');
  }
  document.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach((btn) => {
    const id = btn.dataset.difficulty as ShiftDifficultyId;
    btn.textContent = i18nDiffLabel(id, activeLang);
  });
  const dockStart = maybe('dock-start-shift');
  if (dockStart) dockStart.textContent = t(activeLang, 'startShift');
  renderCampaignUi();
  buildRosterList();
  renderDutyNote();
  if (shiftGame) renderShiftUI();
}

function dutyRotationOptions(): DutyOptions {
  const today = new Date();
  if (!isHariBertemuPelanggan(today)) return {};
  const morning = rotationState.next - (rotationState.next % 2);
  return { hbpSlots: [morning, morning + 1], managerId: 'staff_diana', unitHeadId: 'staff_adrian' };
}

function ensureDutyPair(): DutyPair {
  if (!activeDutyPair) activeDutyPair = peekDutyPair(rotationState, DUTY_OFFICERS, DUTY_CLERKS, dutyRotationOptions());
  return activeDutyPair;
}

function dutyPoolFor(id: string): readonly DutyPoolItem[] {
  if (DUTY_OFFICERS.some((o) => o.id === id)) return DUTY_OFFICERS;
  if (DUTY_CLERKS.some((c) => c.id === id)) return DUTY_CLERKS;
  return [];
}

function dutySessionLabel(session: DutyPair['session']): string {
  return DUTY_SESSION_LABEL[session][activeLang === 'ms' ? 'ms' : 'en'];
}

function dutyMoodLabel(mood: 'leave' | 'tired' | 'ready'): string {
  if (mood === 'leave') return activeLang === 'ms' ? 'Cuti hari ini' : 'On leave today';
  if (mood === 'tired') return activeLang === 'ms' ? 'Penat' : 'Tired';
  return activeLang === 'ms' ? 'Cergas' : 'Ready';
}

function renderDutyNote(): void {
  const note = maybe('shift-duty-note');
  if (!note) return;
  const pair = ensureDutyPair();
  const o = STAFF_BY_ID.get(pair.officerId);
  const c = STAFF_BY_ID.get(pair.clerkId);
  const lo = STAFF_BY_ID.get(pair.leaveOfficerId);
  const lc = STAFF_BY_ID.get(pair.leaveClerkId);
  const session = dutySessionLabel(pair.session);
  const prefix = pair.hbp
    ? (activeLang === 'ms' ? 'Hari Bertemu Pelanggan · ' : 'Hari Bertemu Pelanggan (Customer Day) · ')
    : '';
  note.textContent = activeLang === 'ms'
    ? `${prefix}Penggilan kaunter adil · ${session}: Kaunter 1 ${o?.shortName} (${o?.grade}) · Kaunter 2 ${c?.shortName} (${c?.grade}) · Cuti hari ini: ${lo?.shortName}, ${lc?.shortName}`
    : `${prefix}Fair counter rotation · ${session}: Counter 1 ${o?.shortName} (${o?.grade}) · Counter 2 ${c?.shortName} (${c?.grade}) · On leave today: ${lo?.shortName}, ${lc?.shortName}`;
}

function renderCastDuty(): void {
  const host = maybe('cast-duty');
  if (!host) return;
  const sessions = upcomingSessions(rotationState, DUTY_OFFICERS, DUTY_CLERKS, 2, dutyRotationOptions());
  const describe = (pair: DutyPair) => {
    const o = STAFF_BY_ID.get(pair.officerId);
    const c = STAFF_BY_ID.get(pair.clerkId);
    return `${dutySessionLabel(pair.session)}: ${o?.shortName} (${o?.grade}) + ${c?.shortName} (${c?.grade})`;
  };
  const leave = sessions[0];
  const lo = STAFF_BY_ID.get(leave.leaveOfficerId);
  const lc = STAFF_BY_ID.get(leave.leaveClerkId);
  const hbpToday = isHariBertemuPelanggan(new Date());
  const nextHbp = nextHariBertemuPelanggan(new Date());
  const hbpDate = `${nextHbp.getDate()}/${nextHbp.getMonth() + 1}`;
  const hbpNote = hbpToday
    ? (activeLang === 'ms' ? ' · Hari Bertemu Pelanggan hari ini' : ' · Hari Bertemu Pelanggan today')
    : (activeLang === 'ms' ? ` · HBP seterusnya ${hbpDate}` : ` · Next HBP ${hbpDate}`);
  host.textContent = activeLang === 'ms'
    ? `Penggilan kaunter adil (2 sesi sehari) · ${sessions.map(describe).join(' · ')} · Cuti: ${lo?.shortName}, ${lc?.shortName}${hbpNote}`
    : `Fair counter rotation (2 sessions a day) · ${sessions.map(describe).join(' · ')} · On leave: ${lo?.shortName}, ${lc?.shortName}${hbpNote}`;
}

function commitDutySession(): void {
  if (dutyCommitted || !activeDutyPair) return;
  rotationState = advanceDutyPair(rotationState, activeDutyPair);
  saveRotation(shiftStorage(), rotationState);
  dutyCommitted = true;
}

/** Shift config: counters come from the fair rotation, one officer + one clerk. */
function shiftSimConfig(): QueueSimConfig {
  const pair = ensureDutyPair();
  return {
    ...simConfig,
    counters: [
      { id: 'counter_1', label: 'Kaunter 1', role: 'officer', staffId: pair.officerId },
      { id: 'counter_2', label: 'Kaunter 2', role: 'clerk', staffId: pair.clerkId },
    ],
  };
}

function buildShiftScenario() {
  if (dailyMode) {
    shiftDate = dailyDateKey();
    return buildDailyScenario(scenarioById('shift'), shiftDate, campaignProgress.upgrades);
  }
  return buildCampaignScenario(scenarioById('shift'), activeCampaignDayId, campaignProgress.upgrades);
}

function buildShiftConfig(): ShiftGameConfig {
  if (dailyMode) return applyDailyToShiftConfig(currentShiftDifficulty().config, dailyDateKey(), campaignProgress.upgrades);
  return {
    ...applyCampaignToShiftConfig(currentShiftDifficulty().config, activeCampaignDayId, campaignProgress.upgrades),
    rank: careerRank(campaignProgress.xp),
    eventSeed: campaignDayById(activeCampaignDayId).seed + campaignProgress.totalShiftsPlayed,
    incidentSeed: 1 + campaignProgress.totalShiftsPlayed,
  };
}

function renderCampaignUi(): void {
  showCareer(campaignProgress, activeLang);
  const day = campaignDayById(activeCampaignDayId);
  const dayTxt = campaignDayText(day.id, activeLang);
  const todayKey = dailyDateKey();
  const dailyDone = Boolean(campaignProgress.dailyBest && campaignProgress.dailyBest.dateKey === todayKey);
  const host = maybe('intro-campaign');
  if (host) {
    host.innerHTML = CAMPAIGN_DAYS.map((d) => {
      const unlocked = d.index <= campaignProgress.unlockedDay;
      const active = !dailyMode && d.id === day.id;
      const stars = campaignProgress.dayStars[d.id] ?? 0;
      const dTxt = campaignDayText(d.id, activeLang);
      const starText = unlocked ? (stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '•••') : '🔒';
      return `<button class="day-pill${active ? ' is-active' : ''}${unlocked ? '' : ' is-locked'}" type="button" data-campaign-day="${d.id}"${unlocked ? '' : ' disabled'} title="${esc(dTxt.title)}">
        <span>${esc(dTxt.short)}</span>
        <span class="day-pill-stars" aria-hidden="true">${starText}</span>
      </button>`;
    }).join('');
  }
  const dailyBtn = maybe('intro-daily-btn');
  if (dailyBtn) {
    dailyBtn.classList.toggle('is-active', dailyMode);
    dailyBtn.classList.toggle('is-done', dailyDone);
    dailyBtn.setAttribute('aria-pressed', dailyMode ? 'true' : 'false');
  }
  const dailyLbl = maybe('intro-daily-label');
  if (dailyLbl) dailyLbl.textContent = dailyDone ? `${t(activeLang, 'dailyBadge')} ✓` : t(activeLang, 'dailyBadge');
  const dailyDate = maybe('intro-daily-date');
  if (dailyDate) dailyDate.textContent = todayKey.slice(5);
  const note = maybe('intro-day-note');
  if (note) {
    if (dailyMode) {
      const target = dailyTarget(params, todayKey, activeShiftDifficultyId);
      if (target) note.textContent = t(activeLang, 'inviteNote', { score: target.toLocaleString('en-US') });
      else if (params.has('beat') && params.get('date') !== todayKey) note.textContent = t(activeLang, 'inviteExpired');
      else note.textContent = dailyDone
        ? `${t(activeLang, 'dailyBadge')} · ${todayKey} — ${t(activeLang, 'dailyDone')} (★${campaignProgress.dailyBest!.stars} · ${campaignProgress.dailyBest!.score.toLocaleString('en-US')})`
        : `${t(activeLang, 'dailyBadge')} · ${todayKey} — ${t(activeLang, 'dailyTagline')}`;
    } else {
      note.textContent = `${t(activeLang, 'dayPrefix')} ${day.index} · ${dayTxt.title} — ${dayTxt.tagline}`;
    }
  }
  updateMissionPreview();
  const introCoins = maybe('intro-coins');
  if (introCoins) introCoins.textContent = String(campaignProgress.coins);
  const dayBadge = maybe('hud-day-badge');
  if (dayBadge) dayBadge.textContent = dailyMode ? '📅' : dayTxt.short;
  const shopCoins = maybe('shop-coins');
  if (shopCoins) shopCoins.textContent = `🪙 ${campaignProgress.coins}`;
  renderShopCareer();
  renderShopList();
}

function renderShopCareer(): void {
  const host = maybe('shop-career');
  if (!host) return;
  host.innerHTML = `
    <div class="career-stat"><span class="career-stat-val mono">${campaignProgress.totalShiftsPlayed}</span><span class="career-stat-lbl">${esc(t(activeLang, 'careerShifts'))}</span></div>
    <div class="career-stat"><span class="career-stat-val mono">${campaignProgress.totalGuestsServed}</span><span class="career-stat-lbl">${esc(t(activeLang, 'careerServed'))}</span></div>
    <div class="career-stat"><span class="career-stat-val mono">${campaignProgress.bestScore.toLocaleString('en-US')}</span><span class="career-stat-lbl">${esc(t(activeLang, 'careerBest'))}</span></div>
  `;
}

function renderShopList(): void {
  const list = maybe('shop-list');
  if (!list) return;
  list.innerHTML = OFFICE_UPGRADES.map((u) => {
    const lvl = campaignProgress.upgrades[u.id] ?? 0;
    const isMax = lvl >= u.maxLevel;
    const cost = isMax ? 0 : u.costs[lvl];
    const canBuy = !isMax && campaignProgress.coins >= cost;
    const uTxt = upgradeText(u.id, activeLang);
    const pips = Array.from({ length: u.maxLevel }, (_, i) => `<span class="shop-pip${i < lvl ? ' is-on' : ''}"></span>`).join('');
    return `<div class="shop-item">
      <div class="shop-icon" aria-hidden="true">${u.icon}</div>
      <div class="shop-info">
        <div class="shop-item-title">${esc(uTxt.title)}</div>
        <div class="shop-item-desc">${esc(uTxt.effectLabel)}</div>
        <div class="shop-pips">${pips}<span class="shop-val">${esc(u.valuesLabel[lvl])}</span></div>
      </div>
      <button class="shop-buy-btn mono" type="button" data-buy-upgrade="${u.id}"${canBuy ? '' : ' disabled'}>${isMax ? esc(t(activeLang, 'maxLabel')) : `🪙 ${cost}`}</button>
    </div>`;
  }).join('');
}

function setDailyMode(enabled: boolean): void {
  dailyMode = enabled;
  if (shiftGame?.phase === 'running') {
    renderCampaignUi();
    return;
  }
  if (sim?.scenario.id === 'shift') {
    initializeShiftSimulation();
    renderQueueUI();
    renderShiftUI();
  }
  renderCampaignUi();
}

function selectCampaignDay(dayId: string): void {
  const def = campaignDayById(dayId);
  if (def.index > campaignProgress.unlockedDay) return;
  dailyMode = false;
  activeCampaignDayId = def.id;
  if (shiftGame?.phase === 'running') {
    renderCampaignUi();
    return;
  }
  if (sim?.scenario.id === 'shift') {
    initializeShiftSimulation();
    renderQueueUI();
    renderShiftUI();
  }
  renderCampaignUi();
}

function handleBuyUpgrade(upgradeId: UpgradeId): void {
  const res = buyUpgrade(campaignProgress, upgradeId);
  if (!res.ok) {
    showMomentToast(res.message, 'poor');
    return;
  }
  campaignProgress = res.progress;
  saveCampaignProgress(campaignProgress, shiftStorage());
  scene?.applyOfficeUpgrades(campaignProgress.upgrades);
  sounds.play('medal');
  haptic([12, 24, 18]);
  showMomentToast(`✅ ${res.message}`, 'best');
  renderCampaignUi();
  if (sim?.scenario.id === 'shift' && shiftGame?.phase === 'briefing') {
    initializeShiftSimulation();
    renderShiftUI();
  }
}

function bindCampaignControls(): void {
  for (const id of ['intro-career', 'end-career']) {
    $(id).addEventListener('click', () => {
      sounds.play('click');
      openOverlay('career-modal');
    });
  }
  $('career-close').addEventListener('click', () => hideOverlay('career-modal'));
  $('career-modal').addEventListener('click', e => {
    if (e.target === $('career-modal')) hideOverlay('career-modal');
  });
  $('end-home').addEventListener('click', () => {
    hideOverlay('shift-end-modal', false);
    setTab('explore');
    selectScenario('busy');
    applyShiftConfigTexts(currentShiftDifficulty());
    renderCampaignUi();
    $('shift-moment-toast').hidden = true;
    $('call-banner').hidden = true;
    $('fx-layer').replaceChildren();
    clearSpeechBubbles();
    paused = true;
    updatePlayUi();
    officeSetView('entrance', { instant: true });
    scene?.setTitleIdleMode(true);
    openOverlay('intro');
  });
  $('quick-keys').addEventListener('click', event => {
    const key = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-key]');
    if (!key || !shiftGame || !sim || paused || activeTab !== 'shift' || visibleOverlay()) return;
    const res = shiftGame.tapQuickTask(Number(key.dataset.slot), Number(key.dataset.key));
    if (res === 'inactive') return;
    if (typeof res === 'object') {
      shiftCombo++;
      sounds.playCombo(Math.max(2, shiftCombo));
      haptic([12, 25, 22]);
      snapshot = sim.getSnapshot();
      scene?.syncCustomers(snapshot);
      showMomentToast(taskFeedback(res, activeLang), res.perfect ? 'best' : 'ok');
      spawnGameFx({ text: '+' + (res.perfect ? 50 : 30) + ' XP', tone: 'gold', anchor: [0, 1, 4], burst: true });
    } else {
      const good = res === 'correct';
      $('quick-feedback').textContent = good ? '' : taskFeedback(res, activeLang);
      sounds.play(good ? 'click' : 'restless');
      haptic(good ? 8 : [15, 30, 15]);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        key.animate(good ? [{ transform: 'scale(.88)' }, { transform: 'scale(1)' }]
          : [{ transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], 170);
      }
    }
    renderShiftUI(panelCollapsed);
  });
  maybe('intro-campaign')?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-campaign-day]');
    if (!btn || btn.disabled) return;
    sounds.play('click');
    haptic(10);
    selectCampaignDay(btn.dataset.campaignDay ?? 'day_1');
  });
  maybe('intro-daily-btn')?.addEventListener('click', () => {
    sounds.play('click');
    haptic(10);
    setDailyMode(!dailyMode);
  });
  maybe('intro-lang-btn')?.addEventListener('click', () => toggleLanguage());
  maybe('panel-lang-btn')?.addEventListener('click', () => toggleLanguage());
  maybe('intro-shop-btn')?.addEventListener('click', () => {
    sounds.play('click');
    renderCampaignUi();
    openOverlay('shop-modal');
  });
  maybe('end-shop')?.addEventListener('click', () => {
    sounds.play('click');
    renderCampaignUi();
    openOverlay('shop-modal');
  });
  maybe('shop-close')?.addEventListener('click', () => hideOverlay('shop-modal'));
  maybe('shop-modal')?.addEventListener('click', (event) => {
    if (event.target === maybe('shop-modal')) hideOverlay('shop-modal');
  });
  maybe('shop-list')?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-buy-upgrade]');
    if (!btn || btn.disabled) return;
    handleBuyUpgrade(btn.dataset.buyUpgrade as UpgradeId);
  });
}

function loadShiftRecords(): void {
  shiftRecords = readShiftRecords(shiftStorage());
  campaignProgress = readCampaignProgress(shiftStorage());
  activeLang = normalizeLang(params.get('lang')) ?? readSavedLang(shiftStorage()) ?? 'ms';
}

function formatShiftRecord(record: ShiftRecord | undefined): string {
  if (!record) return 'belum ada';
  const stars = '★'.repeat(record.stars) + '☆'.repeat(Math.max(0, 3 - record.stars));
  const avg = record.avgWaitSeconds === null ? '–' : `${Math.round(record.avgWaitSeconds)} s`;
  return `${stars} · tenaga min ${record.minCounterEnergy}% · purata ${avg}`;
}

/** Persist a new local best + campaign coins/unlock/daily/career stats after any finished shift. */
function recordShiftCompletion(): void {
  if (!shiftGame) return;
  const result = shiftGame.getState().result;
  if (!result) return;
  completedDifficultyId = activeShiftDifficultyId;
  $('shift-moment-toast').hidden = true;
  $('call-banner').hidden = true;
  newPersonalBest = result.score.total > campaignProgress.bestScore;
  const camp = recordCampaignShift(campaignProgress, activeCampaignDayId, result, dailyMode ? shiftDate : null, activeShiftDifficultyId);
  campaignProgress = camp.progress;
  lastShiftReward = { coinsEarned: camp.coinsEarned, unlockedNewDay: camp.unlockedNewDay, dailyBonus: camp.dailyBonus };
  saveCampaignProgress(campaignProgress, shiftStorage());
  communityOffice ??= readOffice(shiftStorage());
  communityOffice = afterShift(communityOffice, result.passed, result.walkouts, dailyMode);
  saveOffice(shiftStorage(), communityOffice);
  renderCampaignUi();
  if (!result.passed) return;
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
  for (const [id, cls] of [
    ['dock-diff-group', 'dock-diff-btn'],
    ['intro-difficulty', 'intro-diff-btn'],
    ['end-difficulty', 'intro-diff-btn'],
  ] as const) {
    const target = maybe(id);
    if (!target) continue;
    target.innerHTML = SHIFT_DIFFICULTIES.map((def) => `<button class="${cls}" type="button" data-difficulty="${esc(def.id)}" aria-pressed="false">${esc(def.label)}</button>`).join('');
    target.addEventListener('click', (event) => {
      const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-difficulty]');
      if (!btn || btn.disabled) return;
      selectShiftDifficulty(btn.dataset.difficulty ?? 'standard');
    });
  }
  syncShiftDifficultyButtons(currentShiftDifficulty());
}

function syncShiftDifficultyButtons(def: ShiftDifficultyDefinition): void {
  document.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach((button) => {
    const active = button.dataset.difficulty === def.id;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function updateMissionPreview(): void {
  const cfg = buildShiftConfig();
  $('intro-goals').textContent = t(activeLang, 'goalsPreview', {
    served: cfg.targetServed, energy: cfg.minEnergyToPass, max: cfg.maxWalkouts,
  });
  const goal = maybe('intro-next-goal');
  if (goal) {
    const day = campaignDayById(activeCampaignDayId);
    const dayTxt = campaignDayText(day.id, activeLang);
    const rec = shiftRecords[activeShiftDifficultyId];
    goal.textContent = activeLang === 'ms'
      ? `Matlamat seterusnya · ${dayTxt.short} ${dayTxt.title} — ${cfg.targetServed} pelanggan · tenaga ≥${cfg.minEnergyToPass}%${rec ? ` · rekod ${rec.score}` : ''}`
      : `Next goal · ${dayTxt.short} ${dayTxt.title} — ${cfg.targetServed} guests · energy ≥${cfg.minEnergyToPass}%${rec ? ` · record ${rec.score}` : ''}`;
  }
  const newbie = maybe('intro-practice-btn');
  if (newbie) {
    const fresh = campaignProgress.totalShiftsPlayed === 0 && Object.keys(shiftRecords).length === 0;
    newbie.hidden = !fresh;
    newbie.textContent = activeLang === 'ms' ? 'Baru di sini? Cuba Latihan 2 minit →' : 'New here? Try the 2-minute practice →';
  }
  const weekly = maybe('intro-weekly');
  if (weekly) {
    const passedFive = (campaignProgress.dayStars.day_5 ?? 0) > 0;
    const office = communityOffice ?? readOffice(shiftStorage());
    if (!passedFive) {
      weekly.textContent = activeLang === 'ms'
        ? 'Misi Komuniti mingguan · lulus Hari 5 di kaunter untuk membuka'
        : 'Weekly Community Mission · pass Day 5 at the counter to unlock';
    } else {
      const count = office.week === weekKey(new Date()) ? office.goals.length : 0;
      const n = Math.min(3, count);
      weekly.textContent = activeLang === 'ms'
        ? `Misi Komuniti minggu ini · ${n}/3 hari baharu${n >= 3 ? ' · ★ Rakan komuniti' : ' · tiada penalti jika terlepas'}`
        : `Community Mission this week · ${n}/3 new days${n >= 3 ? ' · ★ Community ally' : ' · no penalty if missed'}`;
    }
  }
  const themeEl = maybe('intro-theme');
  if (themeEl) {
    const theme = officeThemeFor(new Date());
    themeEl.hidden = !theme;
    if (theme) themeEl.textContent = `${theme.name[activeLang]} · ${theme.line[activeLang]}`;
  }
}

function applyShiftConfigTexts(def: ShiftDifficultyDefinition): void {
  const cfg = buildShiftConfig();
  updateMissionPreview();
  const minutes = cfg.durationSeconds / 60;
  $('shift-rule-target').textContent = `Selesaikan ${cfg.targetServed} pelanggan, pastikan tenaga terendah mana-mana staf kaunter sepanjang syif tidak jatuh bawah ${cfg.minEnergyToPass}%, dan jangan biarkan lebih ${cfg.maxWalkouts} pelanggan beredar marah.`;
  $('shift-rule-energy').textContent = `Di kaunter: −${cfg.counterDrainPerSecond}% sesaat. Di meja: +${cfg.offCounterRecoveryPerSecond}% sesaat. Bawah ${cfg.fatigueSoftAt}% → perkhidmatan ${Math.round((cfg.fatigueSoftPace - 1) * 100)}% lebih perlahan; bawah ${cfg.fatigueHardAt}% → ${Math.round((cfg.fatigueHardPace - 1) * 100)}% lebih perlahan. Anda ada ${cfg.maxRotations} pertukaran — staf yang keluar berehat dan pulih, bawa masuk semula kemudian.`;
  const patienceRule = document.getElementById('shift-rule-patience');
  if (patienceRule) {
    patienceRule.textContent = `Setiap pelanggan ada bar kesabaran yang menyusut semasa menunggu. Bawah 60 → resah (kuning); bawah 30 → marah (merah); habis → beredar marah, anda hilang ${cfg.walkoutPenalty} mata dan satu matlamat terancam. Melayan pelanggan semasa kesabaran masih tinggi memberi bonus mata.`;
  }
  const priorityRule = document.getElementById('shift-rule-priority');
  if (priorityRule) {
    priorityRule.textContent = `Anda ada ${cfg.priorityBudget} tindakan Tenangkan untuk memulihkan 32 mata kesabaran. QMS memanggil nombor mengikut masa ia dikeluarkan. Tetamu berkeperluan khas (♥) yang dilayan semasa kesabaran masih sihat memberi bonus; jika mereka beredar marah, penaltinya lebih berat.`;
  }
  $('shift-rule-stars').textContent = `Skor = ${cfg.serveScore} mata setiap pelanggan selesai + baki kesabaran mereka − ${cfg.walkoutPenalty} setiap walkout. 1 bintang untuk lulus; +1 jika purata menunggu ≤${cfg.calmWaitTarget} s; +1 jika tenaga terendah ≥${cfg.calmEnergyTarget}%. Pingat: Mesra Pelanggan, KPI Pantas, Tenaga Terjaga, Syif Sempurna.`;
  $('shift-target').textContent = String(cfg.targetServed);
  $('shift-difficulty-note').textContent = `${def.label}: sasaran ${cfg.targetServed} pelanggan · tenaga min ≥${cfg.minEnergyToPass}% · ≤${cfg.maxWalkouts} beredar marah · ${minutes} minit`;
  $('shift-progress').setAttribute('aria-valuemax', String(cfg.durationSeconds));
  syncShiftDifficultyButtons(def);
  const helpCopy = document.getElementById('help-shift-copy');
  if (helpCopy) {
    helpCopy.innerHTML = `Tab Shift (tahap <b>${esc(def.label)}</b>): tekan <b>Mula Syif</b>. Anda ada ${minutes} minit untuk menyelesaikan <b>${cfg.targetServed} pelanggan</b>, memastikan tenaga terendah mana-mana staf kaunter sepanjang syif <b>≥${cfg.minEnergyToPass}%</b>, dan tidak melebihi <b>${cfg.maxWalkouts} pelanggan beredar marah</b>. Tiga perkara penting: (1) <b>kitaran rehat</b> — tukar staf sebelum bar tenaga jatuh ke garis had, staf yang keluar pulih di meja dan boleh masuk semula; anda ada ${cfg.maxRotations} pertukaran. (2) <b>Kepakaran</b> — kes di luar kepakaran staf dilayan lebih perlahan; padankan huruf F/M/P staf dengan jenis kes. (3) <b>Kesabaran pelanggan</b> — bar kesabaran menyusut semasa menunggu; pelanggan marah akan beredar dan menelan mata. Gunakan <b>Tenangkan</b> (${cfg.priorityBudget} kali) untuk menyelamatkan pelanggan yang hampir beredar; tetamu ♥ memberi bonus. Skor tinggi dan pingat menanti syif yang cekap. Rekod terbaik setiap tahap disimpan secara setempat dalam pelayar ini sahaja.`;
  }
}

function syncSceneToSim(resetCustomers: boolean): void {
  if (!sim) return;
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
    const p = scene.project(new THREE.Vector3(opts.anchor[0], opts.anchor[1], opts.anchor[2]));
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
  scenarioId = 'shift';
  activeDutyPair = null;
  dutyCommitted = false;
  sim = new QueueSimulation(buildShiftScenario(), shiftSimConfig());
  snapshot = sim.getSnapshot();
  shiftGame = new ShiftGame(sim, shiftEligibility(), buildShiftConfig());
  shiftRotating = false;
  shiftMessageText = '';
  shiftCombo = 0;
  paused = true;
  queueDirty = true;
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  const sel = document.getElementById('scenario-select') as HTMLSelectElement | null;
  if (sel) sel.value = 'shift';
  syncSceneToSim(true);
  renderDutyNote();
}

function ensureShiftSetup(): ShiftGame | null {
  if (!sim) return null;
  if (sim.scenario.id !== 'shift') {
    initializeShiftSimulation();
  } else if (!shiftGame) {
    shiftGame = new ShiftGame(sim, shiftEligibility(), buildShiftConfig());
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
  if (!$('shift-end-modal').hidden) {
    syncShiftDifficultyButtons(def);
    return;
  }
  // Picking a difficulty on the title must leave Explore and Queue on the demo.
  if (!$('intro').hidden && sim.scenario.id !== 'shift') {
    applyShiftConfigTexts(def);
    if (dailyMode) renderCampaignUi();
    return;
  }
  if (sim.scenario.id !== 'shift') {
    initializeShiftSimulation();
  } else {
    activeDutyPair = null;
    dutyCommitted = false;
    sim = new QueueSimulation(buildShiftScenario(), shiftSimConfig());
    shiftGame = new ShiftGame(sim, shiftEligibility(), buildShiftConfig());
    shiftRotating = false;
    shiftMessageText = '';
    paused = true;
    document.getElementById('scene-wipe')?.classList.remove('is-on');
    snapshot = sim.getSnapshot();
    syncSceneToSim(true);
    renderDutyNote();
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
  // Replays must use the latest earned rank, purchases and challenge order.
  if (shiftGame?.phase === 'ended' || (dailyMode && shiftDate !== dailyDateKey())) initializeShiftSimulation();
  const game = ensureShiftSetup();
  if (!game || !sim) return;
  commitDutySession();
  renderDutyNote();
  buildRosterList();
  hideOverlay('shift-end-modal', false);
  closeSwapPopover();
  closeGuestPopover();
  applyShiftConfigTexts(currentShiftDifficulty());
  game.start();
  floor?.reset();
  qms?.reset();
  lastHeardEventId = 0;
  lastSpeechByKey.clear();
  lastSpeechAt = 0;
  lastShiftReward = null;
  $('shift-moment-toast').hidden = true;
  $('call-banner').hidden = true;
  shiftRotating = false;
  shiftMessageText = '';
  shiftCombo = 0;
  rushAnnounced = false;
  lastTickSecond = -1;
  autoPausedByVisibility = false;
  tiredBubbleSent.clear();
  clearSpeechBubbles();
  paused = false;
  document.body.classList.remove('is-rush', 'is-final-ten');
  scene?.setTitleIdleMode(false);
  if (scene && activeViewId !== SHIFT_VIEW_ID) {
    viewBeforeShift = activeViewId;
    officeSetView(SHIFT_VIEW_ID);
  }
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  snapshot = sim.getSnapshot();
  syncSceneToSim(true);
  queueDirty = true;
  sounds.setMusicState('calm');
  showMomentToast(activeLang === 'ms' ? 'Semak fail pelanggan. QMS akan panggil giliran.' : 'Check guest files. QMS calls each number.', 'ok');
  updateDockVisibility();
  updatePlayUi();
  renderQueueUI();
  renderShiftUI();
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
  const result = gameRef.rotate(counterId, staffId);
  let message = result.message;
  if (result.ok) {
    snapshot = simRef.getSnapshot();
    // Live 3D walk-swap: staff visibly stand up and walk via the corridor instead of teleporting.
    scene?.staffSystem?.applyCounters(snapshot.counters, true);
    sounds.play('rotate');
    haptic(14);
    const trait = staffTraitFor(staffId);
    spawnSpeechBubble({
      key: `swap:${counterId}`,
      speaker: 'staff',
      tone: 'normal',
      text: pickStaffLine('swap_in', trait.id, counterId === 'counter_2' ? 'K2' : 'K1', gameRef.getState().xp, activeLang),
      anchor: () => scene?.staffSystem?.getCounterStaffWorldPosition(counterId) ?? null,
      interactive: true,
    });
    spawnGameFx({
      text: '⚡ STAF SEGAR!',
      subtext: '+15 XP',
      tone: 'emerald',
      anchor: counterId === 'counter_2' ? [2.42, 2.08, 1.95] : [-2.42, 2.08, 1.95],
    });
  }
  shiftMessageText = message;
  renderShiftUI();
  await delay(180);
  if (shiftGame === gameRef) {
    shiftRotating = false;
    renderShiftUI();
  }
}

// Audio can only start inside a user gesture; the first one anywhere unlocks the synth.
window.addEventListener('pointerdown', () => sounds.unlock(), { passive: true });
window.addEventListener('touchend', () => sounds.unlock(), { passive: true });
window.addEventListener('keydown', () => sounds.unlock());

function bindShiftControls(): void {
  $('shift-start').addEventListener('click', () => {
    if (shiftGame?.phase === 'running') return;
    startShift();
  });
  $('shift-pause').addEventListener('click', () => toggleShiftPause());
  document.getElementById('staff-event-options')?.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-staff-option]') : null;
    if (!target) return;
    handleStaffEventChoice(target.dataset.staffOption ?? '');
  });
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
        text: '⚡ LEBIH TENANG!',
        subtext: 'GILIRAN QMS KEKAL',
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
    if (!button || !shiftGame || button.disabled || paused || visibleOverlay()) return;
    handleShiftMomentChoice(button.dataset.momentOption ?? '');
  });
}

function showMomentToast(text: string, quality: 'best' | 'ok' | 'poor'): void {
  const toast = document.getElementById('shift-moment-toast');
  if (!toast) return;
  const cb = maybe('call-banner');
  if (cb) cb.hidden = true;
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
  if (res.quality === 'poor' && shiftGame.getState().activeMoment?.incident === 'fist') {
    shiftCombo = 0;
    snapshot = sim.getSnapshot();
    renderShiftUI();
    return;
  }
  if (res.quality === 'best') {
    shiftCombo++;
    if (shiftCombo >= 2) sounds.playCombo(shiftCombo);
    sounds.play('complete');
    spawnGameFx({
      text: `PERFECT! +${res.scoreDelta} PTS`,
      subtext: `+50 XP · ${res.technique ?? 'HEARD'}`,
      tone: 'gold',
      anchor: [0, 2.15, 3.2],
      burst: true,
    });
  } else if (res.quality === 'ok') {
    sounds.play('prioritize');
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
  const team = shiftGame.intervention.dispatch;
  const sent = team && team.started === shiftGame.elapsedSeconds;
  const pending = team?.role === 'guard' ? 'Pengawal dipanggil.' : 'Penyelia dipanggil.';
  showMomentToast(`${sent ? pending : res.message}${scorePart}`, res.quality ?? 'ok');
  shiftMessageText = `${res.message}${scorePart}`;
  snapshot = sim.getSnapshot();
  scene?.syncCustomers(snapshot);
  queueDirty = true;
  renderShiftUI();
}

function setMeter(el: HTMLElement | null, fraction: number): void {
  if (el) el.style.transform = `scaleX(${THREE.MathUtils.clamp(fraction, 0, 1).toFixed(3)})`;
}

function staffMoodLabel(mood: string): string {
  if (activeLang === 'ms') {
    return mood === 'breaking' ? 'Nyaris pecah — bantu sekarang'
      : mood === 'stressed' ? 'Tertekan — perlu rehat'
        : mood === 'recovered' ? 'Sokongan diterima'
          : '';
  }
  return mood === 'breaking' ? 'Breaking point — help now'
    : mood === 'stressed' ? 'Stressed — needs a break'
      : mood === 'recovered' ? 'Supported'
        : '';
}

function renderStaffComposure(state: ShiftState): void {
  const card = document.getElementById('staff-event');
  if (!card) return;
  const ev = state.staffEvent;
  const show = activeTab === 'shift' && state.phase === 'running' && Boolean(ev);
  card.hidden = !show;
  if (!show || !ev) {
    card.dataset.eventId = '';
    return;
  }
  const timerFill = document.getElementById('staff-event-timer-fill');
  if (timerFill) setMeter(timerFill, Math.max(0, Math.min(1, ev.remainingSeconds / Math.max(1, ev.durationSeconds))));
  const timer = document.getElementById('staff-event-timer');
  if (timer) timer.textContent = `${Math.ceil(ev.remainingSeconds)}s`;
  if (card.dataset.eventId === ev.id) return;
  card.dataset.eventId = ev.id;
  const ms = activeLang === 'ms';
  const grade = STAFF_BY_ID.get(ev.staffId)?.grade ?? '';
  const badge = document.getElementById('staff-event-badge');
  if (badge) badge.textContent = `${ms ? 'HAD SABAR STAF' : 'STAFF BREAKING POINT'}${grade ? ' · ' + grade : ''}`;
  const title = document.getElementById('staff-event-title');
  if (title) title.textContent = ms ? ev.title : ev.titleEn;
  const prompt = document.getElementById('staff-event-prompt');
  if (prompt) prompt.textContent = ms ? ev.prompt : ev.promptEn;
  const options = document.getElementById('staff-event-options');
  if (options) {
    options.innerHTML = ev.options
      .map((o) => `<button class="moment-option" type="button" data-staff-option="${esc(o.id)}"><span class="moment-option-label">${esc(ms ? o.label : o.labelEn)}</span></button>`)
      .join('');
  }
  sounds.play('assist');
  haptic([18, 22, 16]);
}

function handleStaffEventChoice(optionId: string): void {
  if (!shiftGame || !sim) return;
  const res = shiftGame.resolveStaffEvent(optionId);
  if (!res.ok) return;
  snapshot = sim.getSnapshot();
  renderShiftUI();
  if (res.quality === 'best') {
    shiftCombo++;
    if (shiftCombo >= 2) sounds.playCombo(shiftCombo);
    sounds.play('complete');
  } else if (res.quality === 'ok') {
    sounds.play('prioritize');
  } else {
    shiftCombo = 0;
    sounds.play('restless');
  }
  haptic(res.quality === 'best' ? [18, 22, 15] : res.quality === 'poor' ? [18, 20, 18] : 8);
  showMomentToast(res.message, res.quality === 'best' ? 'best' : res.quality === 'ok' ? 'ok' : 'poor');
}

function renderShiftMoment(state: ShiftState): void {
  const card = document.getElementById('shift-moment');
  if (!card) return;
  const m = state.activeMoment;
  const show = activeTab === 'shift' && state.phase === 'running' && Boolean(m);
  card.hidden = !show;
  scene?.customerSystem?.setIncident(show && m?.incident ? m.ticketId : undefined, show ? m?.incident : undefined);
  if (!show || !m) {
    if (card.dataset.incident === 'fist' && state.phase === 'running' && activeTab === 'shift' && !m && state.safetyReport && $('shift-moment-toast').hidden) {
      showMomentToast(state.safetyReport, 'poor');
    }
    delete card.dataset.incident;
    card.dataset.momentId = '';
    return;
  }
  const timerFill = document.getElementById('moment-timer-fill');
  if (timerFill) {
    const frac = Math.max(0, Math.min(1, m.remainingSeconds / Math.max(1, m.durationSeconds)));
    setMeter(timerFill, frac);
  }
  const secs = Math.ceil(m.remainingSeconds);
  if (m.incident) $('moment-emotion').textContent = m.emotionTag + ' · ' + secs + 's';
  if (card.dataset.momentId === m.id) return;
  card.dataset.momentId = m.id;
  card.scrollTop = 0;
  if (m.incident) {
    card.dataset.incident = m.incident;
    card.dataset.desk = m.counterId ?? '';
    sounds.play('angry');
    haptic(m.incident === 'fist' ? [55, 45, 55] : [30, 35, 20]);
    $('shift-moment-toast').hidden = true;
  } else {
    delete card.dataset.incident;
  }
  const badge = document.getElementById('moment-badge');
  const emotion = document.getElementById('moment-emotion');
  const title = document.getElementById('moment-title');
  const prompt = document.getElementById('moment-prompt');
  const options = document.getElementById('moment-options');
  if (badge) badge.textContent = m.badge;
  if (emotion && !m.incident) emotion.textContent = m.emotionTag;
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

function updateShiftCounters(state: ShiftState, hudOnly: boolean): void {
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
      const chipName = chip.querySelector('.shift-hud-name');
      const id = cv.id === 'counter_1' ? 'K1' : 'K2';
      const label = (nearPass || belowPass) && state.rotationsLeft > 0
        ? t(activeLang, 'swapNow', { id }) : cv.label;
      if (chipName && chipName.textContent !== label) chipName.textContent = label;
      const hudValue = chip.querySelector<HTMLElement>('[data-field="hud-value"]');
      if (hudValue) hudValue.textContent = `${Math.round(cv.stamina)}%`;
      const hudFill = chip.querySelector<HTMLElement>('[data-field="hud-fill"]');
      setMeter(hudFill, cv.stamina / 100);
      const hudMark = chip.querySelector<HTMLElement>('[data-field="hud-mark"]');
      if (hudMark) hudMark.style.left = `${Math.max(0, Math.min(100, minPass))}%`;
    }
    if (hudOnly) continue;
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
      const baseLabel = belowPass
        ? `Bawah had ${minPass}% — tukar sekarang`
        : nearPass
          ? `Hampir had ${minPass}% — sedia pengganti`
          : cv.fatigue === 'fresh'
            ? 'Cergas'
            : cv.fatigue === 'tired'
              ? 'Letih — layan lebih lambat'
              : 'Sangat letih — layan paling lambat';
      const moodSuffix = staffMoodLabel(cv.mood);
      card.dataset.mood = cv.mood;
      fatigue.textContent = moodSuffix ? `${baseLabel} · ${moodSuffix}` : baseLabel;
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
    ? `<div class="shift-score-row"><span>Kemahiran layanan dan QMS</span><strong class="${result.score.serviceSkillBonus >= 0 ? 'is-positive' : 'is-negative'}">${result.score.serviceSkillBonus >= 0 ? '+' : ''}${result.score.serviceSkillBonus}</strong></div>`
    : '';
  const scoreRows = `
    <div class="shift-score-rows">
      <div class="shift-score-row"><span>${result.served} pelanggan selesai × ${cfg.serveScore}</span><strong class="is-positive">+${result.score.servePoints}</strong></div>
      <div class="shift-score-row"><span>Bonus kesabaran pelanggan</span><strong class="is-positive">+${result.score.moodBonus}</strong></div>
      <div class="shift-score-row"><span>${activeLang === 'ms' ? 'Fail tepat / dihantar' : 'Perfect files / sent'}</span><strong>${result.filesPerfect ?? 0} / ${result.filesDelivered ?? 0}</strong></div>
      <div class="shift-score-row"><span>QMS · ${activeLang === 'ms' ? 'Dibantu / Terlepas' : 'Helped / Missed'}</span><strong>${result.qms?.helped ?? 0} / ${result.qms?.missed ?? 0}</strong></div>
      <div class="shift-score-row"><span>Tetamu keutamaan (&#9829;)</span><strong class="${result.score.priorityNeedAdjustment >= 0 ? 'is-positive' : 'is-negative'}">${result.score.priorityNeedAdjustment >= 0 ? '+' : ''}${result.score.priorityNeedAdjustment}</strong></div>
      ${skillBonusRow}
      <div class="shift-score-row"><span>${result.walkouts} beredar marah × −${cfg.walkoutPenalty}</span><strong class="is-negative">${result.score.walkoutPenalty}</strong></div>
      <div class="shift-score-row is-total"><span>Skor syif</span><strong>${result.score.total}</strong></div>
    </div>`;
  const debrief = result.debrief?.length
    ? `<div class="shift-debrief">
        <div class="shift-debrief-title">Debrief Latihan</div>
        ${result.privacyBonus ? `<p class="safety-report">${esc(privacyFeedback(activeLang))}</p>` : ''}
        ${result.safetyReport ? `<p class="safety-report">Insiden kaunter · ${esc(result.safetyReport)}</p>` : ''}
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
    return `<b>${esc(critical.number)}</b> hampir beredar marah! Tekan <b>Tenangkan</b> pada barisnya dalam panel giliran sekarang.`;
  }
  if (state.angryWaiting > 0 && state.priorityLeft === 0) {
    return `${state.angryWaiting} pelanggan marah dalam giliran tetapi bantuan menenangkan habis — cepatkan perkhidmatan dengan staf segar.`;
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
  if (arcadeXp) arcadeXp.textContent = `+${state.xp} XP`;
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

function updateLiveDock(state: ShiftState, cfg: ShiftGameConfig): void {
  const minPass = shiftGame?.config.minEnergyToPass ?? 35;
  const warnAt = minPass + (shiftGame?.config.counterDrainPerSecond ?? 0.85) * RELIEF_WARN_LEAD_SECONDS;
  for (const cv of state.counters) {
    const dockBtn = maybe(cv.id === 'counter_2' ? 'dock-c2' : 'dock-c1');
    if (dockBtn) {
      const below = state.phase !== 'briefing' && cv.stamina < minPass;
      const near = state.phase === 'running' && !below && cv.stamina <= warnAt;
      dockBtn.dataset.warn = below ? 'below' : near ? 'near' : 'none';
      const shortName = cv.staffName.replace(/^(Encik|Puan)\s+/i, '').split(/\s+/)[0] ?? cv.staffName;
      const nEl = dockBtn.querySelector<HTMLElement>('[data-field="name"]');
      if (nEl) nEl.textContent = cv.trait ? `${cv.trait.icon} ${shortName}` : shortName;
      if (state.phase === 'running' && cv.stamina < 42 && !tiredBubbleSent.has(cv.staffId)) {
        tiredBubbleSent.add(cv.staffId);
        spawnSpeechBubble({
          key: `tired:${cv.id}`,
          speaker: 'staff',
          tone: 'angry',
          text: pickStaffLine('tired', cv.trait?.id ?? 'tenang', cv.id === 'counter_2' ? 'K2' : 'K1', Math.round(cv.stamina), activeLang),
          anchor: () => scene?.staffSystem?.getCounterStaffWorldPosition(cv.id) ?? null,
        });
      }
      const fEl = dockBtn.querySelector<HTMLElement>('[data-field="fill"]');
      setMeter(fEl, cv.stamina / 100);
      const mEl = dockBtn.querySelector<HTMLElement>('[data-field="mark"]');
      if (mEl) mEl.style.left = `${Math.max(0, Math.min(100, minPass))}%`;
      const pEl = dockBtn.querySelector<HTMLElement>('[data-field="pct"]');
      if (pEl) pEl.textContent = `${Math.round(cv.stamina)}%`;
    }
  }
  const prioBtn = maybe<HTMLButtonElement>('dock-priority');
  if (prioBtn) {
    const assist = state.activeAssist;
    const urgent = state.waitingGuests
      .filter((g) => !g.prioritized && g.mood !== 'calm')
      .sort((a, b) => a.patience - b.patience)[0];
    const unrouted = state.waitingGuests.find((g) => !g.preferredCounterId);
    const lbl = prioBtn.querySelector<HTMLElement>('[data-field="label"]');
    const bdg = prioBtn.querySelector<HTMLElement>('[data-field="budget"]');
    const fill = prioBtn.querySelector<HTMLElement>('[data-field="fill"]');
    if (assist && state.phase === 'running') {
      prioBtn.dataset.state = 'assist';
      prioBtn.disabled = paused;
      if (lbl) lbl.textContent = `✨ ${assist.label}`;
      if (bdg) bdg.textContent = `${Math.ceil(assist.remainingSeconds)}s`;
      setMeter(fill, assist.remainingSeconds / Math.max(1, assist.durationSeconds));
    } else if (urgent && state.priorityLeft > 0) {
      prioBtn.dataset.state = urgent.mood;
      prioBtn.disabled = state.phase !== 'running' || paused;
      if (lbl) lbl.textContent = `${urgent.number} · ${Math.round(urgent.patience)}%`;
      if (bdg) bdg.textContent = `⚡${state.priorityLeft}`;
      setMeter(fill, urgent.patience / 100);
    } else if (unrouted && state.phase === 'running') {
      const catLetter = shiftCatLetter(unrouted.categoryLabel);
      prioBtn.dataset.state = 'triage';
      prioBtn.disabled = paused;
      if (lbl) lbl.textContent = `${unrouted.number} (${catLetter})`;
      if (bdg) bdg.textContent = t(activeLang, 'route');
      setMeter(fill, unrouted.patience / 100);
    } else {
      prioBtn.dataset.state = 'calm';
      prioBtn.disabled = true;
      if (lbl) lbl.textContent = state.waiting > 0 ? t(activeLang, 'queueCount', { n: state.waiting }) : t(activeLang, 'calm');
      if (bdg) bdg.textContent = `⚡${state.priorityLeft}`;
      setMeter(fill, 1);
    }
  }
  if (openSwapCounterId) renderSwapPopover();
  if (openGuestTicketId) renderGuestPopover();
  scene?.customerSystem?.setAssistTicketId(state.phase === 'running' ? (state.activeAssist?.ticketId ?? null) : null);
  const hudServed = maybe('hud-stat-served');
  if (hudServed) {
    hudServed.dataset.status = state.served >= state.targetServed ? 'ok' : state.phase === 'ended' ? 'fail' : 'warn';
    const v = hudServed.querySelector('[data-val]');
    if (v) v.textContent = `${state.served}/${state.targetServed}`;
  }
  const hudEnergy = maybe('hud-stat-energy');
  if (hudEnergy) {
    const below = state.phase !== 'briefing' && state.minCounterEnergy < cfg.minEnergyToPass;
    const near = !below && state.phase === 'running' && state.minCounterEnergy < cfg.minEnergyToPass + 12;
    hudEnergy.dataset.status = below ? 'fail' : near ? 'warn' : 'ok';
    const v = hudEnergy.querySelector('[data-val]');
    if (v) v.textContent = `${Math.round(state.minCounterEnergy)}%`;
  }
  const hudWalk = maybe('hud-stat-walkouts');
  if (hudWalk) {
    const over = state.walkouts > state.walkoutsAllowed;
    const atLimit = !over && state.walkouts === state.walkoutsAllowed;
    hudWalk.dataset.status = over ? 'fail' : atLimit ? 'warn' : 'ok';
    const v = hudWalk.querySelector('[data-val]');
    if (v) v.textContent = `${state.walkouts}/${state.walkoutsAllowed}`;
  }
  const hudScore = maybe('hud-stat-score');
  if (hudScore) {
    const v = hudScore.querySelector('[data-val]');
    if (v) v.textContent = Math.max(0, Math.round(state.liveScore)).toLocaleString('en-US');
  }
  const hudCombo = maybe('hud-combo');
  if (hudCombo) {
    hudCombo.hidden = shiftCombo < 2;
    hudCombo.classList.toggle('is-hot', shiftCombo >= 4);
    if (shiftCombo >= 2) hudCombo.textContent = shiftCombo >= 4 ? `🔥 ${shiftCombo}× COMBO` : `${shiftCombo}× COMBO`;
  }
}

/** Triage panel: every waiting guest with a live patience bar and an Tenangkan action. */
function renderShiftQueue(state: ShiftState): void {
  const list = document.getElementById('shift-queue-list');
  const empty = document.getElementById('shift-queue-empty');
  if (!list || !empty) return;
  const budget = document.getElementById('shift-priority-budget');
  if (budget) budget.textContent = `Bantuan menenangkan: ${state.priorityLeft}`;
  empty.hidden = state.waitingGuests.length > 0;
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
          ? '<span class="shift-queue-prio-flag">DITENANGKAN</span>'
          : `<button class="btn-utamakan" type="button" data-prioritize="${esc(g.ticketId)}">Tenangkan</button>`}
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
    title: 'Tenangkan',
    body: 'Bila seseorang hampir beredar marah, tekan butang Tenangkan pada barisnya untuk menambah kesabaran tanpa mengubah giliran QMS. Bilangannya terhad — tetamu ♥ memberi mata bonus.',
    placement: 'below',
  },
  {
    target: '#shift-objectives',
    title: 'Cabaran pantas & tetamu tanpa nombor',
    body: 'Kad Cabaran di tengah bawah memberi mata dan tenaga jika dijawab tepat. Tetamu yang terus ke kaunter belum ambil nombor: pilih Bantu di kios atau Catat & ke kios. Jika terlepas, giliran kecewa (−50).',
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

function endTutorial(root: HTMLElement, wasCollapsed: boolean): void {
  tutorialActive = false;
  root.remove();
  document.querySelectorAll('.coach-target').forEach((el) => el.classList.remove('coach-target'));
  if (wasCollapsed) setPanelCollapsed(true);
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
  // The coach lives inside the drawer. Reveal it while the first shift is paused.
  const wasCollapsed = panelCollapsed;
  setPanelCollapsed(false);
  const root = document.createElement('div');
  root.className = 'coach-layer';
  pane.appendChild(root);
  let index = 0;

  const showStep = (): void => {
    if (index >= TUTORIAL_STEPS.length) {
      markTutorialSeen();
      endTutorial(root, wasCollapsed);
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
      endTutorial(root, wasCollapsed);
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
    if (e.type === 'checkin_complete') updateFlowTicker(`QMS · ${e.ticketNumber} ambil nombor`);
    else if (e.type === 'arrival') updateFlowTicker(`↗ Masuk: ${e.ticketNumber ?? 'Tetamu'}`);
    else if (e.type === 'called') updateFlowTicker(`→ Dipanggil: ${e.ticketNumber ?? 'Tetamu'}`);
    else if (e.type === 'service_complete') updateFlowTicker(`↙ Selesai & keluar: ${e.ticketNumber ?? 'Tetamu'} ✓`);
    else if (e.type === 'walkout') updateFlowTicker(`↙ Keluar marah: ${e.ticketNumber ?? 'Tetamu'}`);
    else if (e.type === 'exit') updateFlowTicker(`↙ Keluar pintu: ${e.ticketNumber ?? 'Tetamu'}`);
    if (isShift) {
      if (snapshot) qms?.event(e, snapshot, activeLang);
      switch (e.type) {
        case 'qms_protest':
          sounds.play('angry');
          haptic([20, 40, 20]);
          break;
        case 'qms_mistake':
        case 'qms_timeout':
          shiftCombo = 0;
          sounds.play('restless');
          haptic([30, 25, 30]);
          break;
        case 'qms_helped':
          shiftCombo++;
          sounds.play('assist');
          if (shiftCombo >= 2) sounds.playCombo(shiftCombo);
          haptic([12, 22, 20]);
          break;
        case 'called': {
          sounds.play('call');
          const cShort = e.counterId === 'counter_2' ? 'K2' : 'K1';
          if (e.ticketNumber) showCallBanner(`🔔 ${e.ticketNumber} → ${cShort}`);
          if (e.counterId) {
            const cSnap = snapshot?.counters.find((c) => c.id === e.counterId);
            const trait = staffTraitFor(cSnap?.staffId ?? '');
            spawnSpeechBubble({
              key: `call:${e.counterId}`,
              speaker: 'staff',
              tone: 'normal',
              text: pickStaffLine('call', trait.id, cShort, e.id, activeLang),
              anchor: () => scene?.staffSystem?.getCounterStaffWorldPosition(e.counterId!) ?? null,
            });
          }
          break;
        }
        case 'guest_restless':
          sounds.play('restless');
          if (e.ticketId) {
            spawnSpeechBubble({
              key: `restless:${e.ticketId}`,
              speaker: 'guest',
              tone: 'normal',
              text: pickGuestLine('restless', e.id, activeLang),
              anchor: () => scene?.customerSystem?.getActorWorldPosition(e.ticketId!) ?? null,
            });
          }
          break;
        case 'guest_angry':
          sounds.play('angry');
          if (e.ticketId) {
            spawnSpeechBubble({
              key: `angry:${e.ticketId}`,
              speaker: 'guest',
              tone: 'angry',
              text: pickGuestLine('angry', e.id, activeLang),
              anchor: () => scene?.customerSystem?.getActorWorldPosition(e.ticketId!) ?? null,
            });
          }
          break;
        case 'walkout': {
          sounds.play('walkout');
          scene?.punchCamera(0.09, 260);
          haptic([35, 30, 35]);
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
          // Background service is routine. Celebrate deliberate player actions only.
          sounds.play('complete');
          completeSpeechFlip += 1;
          if (completeSpeechFlip % 2 === 1 && e.counterId) {
            const cSnap = snapshot?.counters.find((c) => c.id === e.counterId);
            const trait = staffTraitFor(cSnap?.staffId ?? '');
            spawnSpeechBubble({
              key: `done:${e.counterId}`,
              speaker: 'staff',
              tone: 'normal',
              text: pickStaffLine('complete', trait.id, e.counterId === 'counter_2' ? 'K2' : 'K1', completeSpeechFlip, activeLang),
              anchor: () => scene?.staffSystem?.getCounterStaffWorldPosition(e.counterId!) ?? null,
            });
          } else if (e.ticketId) {
            spawnSpeechBubble({
              key: `happy:${e.ticketId}`,
              speaker: 'guest',
              tone: 'happy',
              text: pickGuestLine('happy', completeSpeechFlip, activeLang),
              anchor: () => scene?.customerSystem?.getActorWorldPosition(e.ticketId!) ?? null,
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

function shiftNextStepHint(result: ShiftResult, cfg: ShiftGameConfig): string {
  const ms = activeLang === 'ms';
  if (result.passed && result.stars >= 3) return ms ? 'Syif sempurna ★★★ — tiada apa lagi untuk diperbaiki.' : 'Perfect shift ★★★ — nothing left to improve.';
  if (!result.passed) {
    const bits: string[] = [];
    if (result.served < result.targetServed) {
      bits.push(ms ? `Kurang ${result.targetServed - result.served} pelanggan untuk lulus.` : `${result.targetServed - result.served} more guests to pass.`);
    }
    if (result.minCounterEnergy < result.energyRequired) {
      bits.push(ms ? `Tenaga terendah ${Math.round(result.minCounterEnergy)}% — perlu ≥${result.energyRequired}%. Tukar staf lebih awal.` : `Lowest energy ${Math.round(result.minCounterEnergy)}% — need ≥${result.energyRequired}%. Swap staff earlier.`);
    }
    if (result.walkouts > result.walkoutsAllowed) {
      bits.push(ms ? `${result.walkouts - result.walkoutsAllowed} walkout perlu dielakkan.` : `Prevent ${result.walkouts - result.walkoutsAllowed} more walkout(s).`);
    }
    return bits.join(' · ');
  }
  const bits: string[] = [];
  if (result.avgWaitSeconds !== null && result.avgWaitSeconds > cfg.calmWaitTarget) {
    bits.push(ms ? `purata menunggu ≤${cfg.calmWaitTarget}s (anda ${Math.round(result.avgWaitSeconds)}s)` : `average wait ≤${cfg.calmWaitTarget}s (you had ${Math.round(result.avgWaitSeconds)}s)`);
  }
  if (result.minCounterEnergy < cfg.calmEnergyTarget) {
    bits.push(ms ? `tenaga terendah ≥${cfg.calmEnergyTarget}% (anda ${Math.round(result.minCounterEnergy)}%)` : `lowest energy ≥${cfg.calmEnergyTarget}% (you had ${Math.round(result.minCounterEnergy)}%)`);
  }
  if (bits.length === 0 && result.walkouts > 0) {
    bits.push(ms ? 'tiada walkout untuk syif sempurna' : 'no walkouts for a perfect shift');
  }
  const head = ms ? `Anda di ${result.stars}★ — satu langkah ke ${Math.min(3, result.stars + 1)}★: ` : `You are at ${result.stars}★ — one step to ${Math.min(3, result.stars + 1)}★: `;
  return bits.length ? head + bits.join(' · ') : head + (ms ? 'teruskan.' : 'keep going.');
}

function renderShiftEndModal(result: ShiftResult, difficultyLabel: string): void {
  const modal = maybe('shift-end-modal');
  if (!modal) return;
  showCareerReward(campaignProgress, result, newPersonalBest, activeLang);
  const kicker = maybe('end-kicker');
  if (kicker) kicker.textContent = dailyMode ? `📅 ${t(activeLang, 'dailyBadge')} · ${i18nDiffLabel(completedDifficultyId, activeLang)}` : i18nDiffLabel(completedDifficultyId, activeLang);
  const title = maybe('end-title');
  if (title) title.textContent = result.passed ? t(activeLang, 'shiftPassed') : t(activeLang, 'shiftFailed');
  const starsEl = maybe('end-stars');
  if (starsEl) {
    starsEl.innerHTML = [1, 2, 3]
      .map((n) => `<span${n <= result.stars ? '' : ' class="is-empty"'}>★</span>`)
      .join('');
    starsEl.setAttribute('aria-label', `${result.stars} / 3`);
  }
  const scoreEl = maybe('end-score');
  if (scoreEl) scoreEl.textContent = `${Math.max(0, Math.round(result.score.total)).toLocaleString('en-US')} PTS`;
  const goalsEl = maybe('end-goals');
  if (goalsEl) {
    goalsEl.innerHTML = `
      <span class="end-goal-pill" data-ok="${result.served >= result.targetServed ? 1 : 0}">${esc(t(activeLang, 'servedShort', { a: result.served, b: result.targetServed }))}</span>
      <span class="end-goal-pill" data-ok="${result.minCounterEnergy >= result.energyRequired ? 1 : 0}">${esc(t(activeLang, 'energyShort', { a: Math.round(result.minCounterEnergy) }))}</span>
      <span class="end-goal-pill" data-ok="${result.walkouts <= result.walkoutsAllowed ? 1 : 0}">${esc(t(activeLang, 'walkoutsShort', { a: result.walkouts, b: result.walkoutsAllowed }))}</span>`;
  }
  const nextHint = shiftNextStepHint(result, shiftDifficulty(completedDifficultyId).config);
  let nextEl = document.getElementById('end-next-step');
  if (!nextEl && goalsEl) {
    nextEl = document.createElement('p');
    nextEl.id = 'end-next-step';
    nextEl.className = 'end-next-step';
    goalsEl.insertAdjacentElement('afterend', nextEl);
  }
  if (nextEl) nextEl.textContent = nextHint;
  $('end-share').textContent = t(activeLang, dailyMode && result.passed ? 'inviteBtn' : 'shareBtn');
  const target = dailyMode ? dailyTarget(params, shiftDate, completedDifficultyId) : null;
  if (goalsEl && (target || !result.passed)) {
    const tip = document.createElement('small');
    tip.className = 'replay-tip';
    if (target && result.passed) {
      const delta = Math.round(result.score.total) - target;
      tip.textContent = t(activeLang, delta > 0 ? 'targetWin' : 'targetMiss', { n: delta > 0 ? delta : 1 - delta });
    } else if (result.minCounterEnergy < result.energyRequired) {
      tip.textContent = t(activeLang, 'replayEnergy', { n: result.energyRequired });
    } else if (target) {
      tip.textContent = t(activeLang, 'targetPass', { n: target });
    } else {
      tip.textContent = t(activeLang, result.walkouts > result.walkoutsAllowed ? 'replayPatience' : 'replayServe');
    }
    goalsEl.appendChild(tip);
  }
  const medalsEl = maybe('end-medals');
  if (medalsEl) {
    const earned = result.medals.filter((m) => m.earned);
    medalsEl.innerHTML = earned.map((m) => `<span class="end-medal">${esc(m.label)}</span>`).join('');
  }
  const rewardEl = maybe('end-reward-row');
  if (rewardEl) {
    const parts: string[] = [];
    if (lastShiftReward) {
      parts.push(`<span class="end-reward-pill mono">+🪙 ${lastShiftReward.coinsEarned}</span>`);
      if (lastShiftReward.dailyBonus > 0) {
        parts.push(`<span class="end-reward-pill is-unlock">📅 +${lastShiftReward.dailyBonus}</span>`);
      }
      if (!dailyMode && lastShiftReward.unlockedNewDay) {
        const nextDayTxt = campaignDayText(lastShiftReward.unlockedNewDay, activeLang);
        parts.push(`<span class="end-reward-pill is-unlock">🔓 ${esc(nextDayTxt.short)} · ${esc(nextDayTxt.title)}</span>`);
      }
    }
    rewardEl.innerHTML = parts.join('');
  }
  const replayBtn = maybe('end-replay');
  if (replayBtn) {
    replayBtn.textContent = !dailyMode && lastShiftReward?.unlockedNewDay ? t(activeLang, 'nextDay') : t(activeLang, 'playAgain');
  }
  if (panelCollapsed && modal.hidden) openOverlay('shift-end-modal');
}

function renderShiftUI(hudOnly = false): void {
  if (!sim || !shiftGame || sim.scenario.id !== 'shift') return;
  const state = shiftGame.getState();
  const cfg = shiftGame.config;
  const difficulty = currentShiftDifficulty();
  const result = state.result;
  const isRunning = state.phase === 'running';
  const isRush = isRunning && state.remainingSeconds <= 30 && state.remainingSeconds > 0;
  const isFinalTen = isRunning && state.remainingSeconds <= 10 && state.remainingSeconds > 0;
  document.body.classList.toggle('is-rush', isRush);
  document.body.classList.toggle('is-final-ten', isFinalTen);
  if (activeTab === 'shift' && isRunning && !paused) {
    sounds.setMusicState(isRush ? 'rush' : 'calm');
    if (isRush && !rushAnnounced) {
      rushAnnounced = true;
      sounds.play('rush');
      haptic([18, 35, 18]);
      showCallBanner(t(activeLang, 'rushBanner'));
    }
    if (isFinalTen) {
      const sec = Math.ceil(state.remainingSeconds);
      if (sec !== lastTickSecond) {
        lastTickSecond = sec;
        sounds.play('tick');
      }
    }
  } else {
    sounds.setMusicState('off');
  }
  const clockSeconds = state.phase === 'briefing' ? state.durationSeconds : state.phase === 'ended' ? 0 : Math.ceil(state.remainingSeconds);
  const hudClock = maybe('hud-clock');
  if (hudClock) hudClock.textContent = formatClock(clockSeconds);
  const remainFraction = state.phase === 'briefing' ? 1 : state.phase === 'ended' ? 0 : Math.max(0, Math.min(1, state.remainingSeconds / Math.max(1, state.durationSeconds)));
  const hudTimeFill = maybe('hud-time-fill');
  setMeter(hudTimeFill, remainFraction);
  hudTimeFill?.parentElement?.setAttribute('aria-valuenow', String(clockSeconds));
  updateShiftCounters(state, hudOnly);
  updateLiveDock(state, cfg);
  renderShiftMoment(state);
  renderStaffComposure(state);
  renderTask(activeTab === 'shift' ? state.quickTask : null, activeLang, paused);
  if (hudOnly && isRunning) return;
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
  document.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach((button) => {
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
  if (state.phase === 'ended' && result) {
    renderShiftResult(result, cfg, difficulty.label, record);
    renderShiftEndModal(result, difficulty.label);
  } else {
    $('shift-result').hidden = true;
    $('shift-result').innerHTML = '';
    const endModal = maybe('shift-end-modal');
    if (endModal && !endModal.hidden) hideOverlay('shift-end-modal', false);
  }
  updateDockVisibility();
  updateShiftObjectives(state, cfg);
  renderShiftQueue(state);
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
  const hudIconPause = maybe('hud-icon-pause');
  const hudIconPlay = maybe('hud-icon-play');
  if (hudIconPause) hudIconPause.style.display = paused ? 'none' : '';
  if (hudIconPlay) hudIconPlay.style.display = paused ? '' : 'none';
  const dockQPlay = maybe('dock-queue-play');
  if (dockQPlay) dockQPlay.textContent = paused ? 'Play' : 'Pause';
}

function selectScenario(id: string): void {
  const sc = scenarioById(id);
  scenarioId = sc.id;
  sim = new QueueSimulation(sc, sc.id === 'shift' ? shiftSimConfig() : simConfig);
  shiftGame = null;
  shiftRotating = false;
  shiftMessageText = '';
  document.getElementById('scene-wipe')?.classList.remove('is-on');
  paused = Boolean(sc.gameOnly);
  snapshot = sim.getSnapshot();
  if (sc.gameOnly) shiftGame = new ShiftGame(sim, shiftEligibility(), buildShiftConfig());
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
    shiftGame = new ShiftGame(sim, shiftEligibility(), buildShiftConfig());
    shiftRotating = false;
    shiftMessageText = '';
    shiftCombo = 0;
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
    snapshot = shiftGame.tick(seconds) ?? sim.getSnapshot();
    hearShiftEvents();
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
  const hudSpd = maybe('hud-btn-speed');
  if (hudSpd) hudSpd.textContent = `${speed}×`;
  const dockSpd = maybe('dock-queue-speed');
  if (dockSpd) dockSpd.textContent = `${speed}×`;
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
    const picked = normalizeQuality(q.value);
    if (picked) {
      saveQualityPreference(picked, shiftStorage());
      setQuality(picked);
    }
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
      return ticket.walkIn ? 'No QMS ticket' : 'Kiosk check-in';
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
          <span class="ticket-num">${esc(t.number || "—")}</span>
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
  if (!force && (panelCollapsed || activeTab === 'cast')) return;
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
  rotationState = readRotation(shiftStorage());
  journalState = readJournal(shiftStorage());
  communityOffice = readOffice(shiftStorage());
  buildViewButtons();
  buildExploreDockViews();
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
  bindCampaignControls();
  bindExploreControls();
  bindMobilePanelControls();
  bindCanvasTap();
  setPanelCollapsed(panelCollapsed);
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  if (isTouchDevice) {
    const hint = document.querySelector<HTMLElement>('.caption-hint');
    if (hint) hint.textContent = 'Seret 1 jari untuk pusing · cubit 2 jari untuk zum';
  }
  setSpeed(initialSpeed);
  loadShiftRecords();
  applyLanguageUi();
  communityRuntime = createMobileRuntime(() => activeLang, openCommunity);
  applyShiftConfigTexts(currentShiftDifficulty());

  sim = new QueueSimulation(scenarioId === 'shift' ? buildShiftScenario() : scenarioById(scenarioId), scenarioId === 'shift' ? shiftSimConfig() : simConfig);
  snapshot = sim.getSnapshot();
  if (sim.scenario.id === 'shift') {
    shiftGame = new ShiftGame(sim, shiftEligibility(), buildShiftConfig());
    paused = true;
    $<HTMLSelectElement>('scenario-select').value = 'shift';
  }
  updatePlayUi();
  renderQueueUI();
  if (shiftGame) renderShiftUI();
  setTab(initialTab);

  const probe = detectGpu();
  if (!probe.webgl2) {
    communityRuntime?.fallback();
    return;
  }
  const signals = detectRuntimeSignals(probe);
  const profile = classifyDeviceProfile(signals);
  const qParam = normalizeQuality(params.get('quality'));
  const savedQuality = qParam ? null : readSavedQuality(shiftStorage());
  const initialQuality: QualityLevel = qParam ?? savedQuality ?? profile.quality;
  updateLoading(`Device profile: ${profile.tier} — preparing ${QUALITY_LABELS[initialQuality]} quality…`, 0.04);

  const sceneEl = $('scene');
  scene = new OfficeScene(sceneEl, initialQuality, {
    gpu: probe,
    antialias: profile.antialias,
    allowAutoDowngrade: !qParam,
    reducedMotion: signals.reducedMotion,
    onQualityAutoChanged: (nextQ) => {
      const qSel = maybe<HTMLSelectElement>('quality-select');
      if (qSel) qSel.value = nextQ;
      showMomentToast(`⚡ Kualiti dilaraskan ke ${QUALITY_LABELS[nextQ]} untuk kelancaran`, 'ok');
      refreshPerfLabels(true);
    },
    onContextLostChange: (lost) => {
      communityRuntime?.contextChanged(lost);
      if (lost) showMomentToast('⚠ Grafik tergendala — memulihkan WebGL…', 'poor');
      else showMomentToast('✅ Grafik WebGL pulih', 'best');
    },
  });
  $<HTMLSelectElement>('quality-select').value = initialQuality;
  scene.onViewChanged = (id, cutaway) => applyViewUi(id, cutaway);
  scene.onOrbitStart = () => {
    const ck = maybe('caption-kicker');
    if (ck) ck.textContent = 'Free orbit · drag to explore';
  };

  updateLoading('Loading office environment (GLB)…', 0.08);
  await scene.loadEnvironment((f) => updateLoading('Loading office environment (GLB)…', 0.08 + 0.4 * f));
  updateLoading(`Loading ${ALL_CHARACTER_ARCHETYPES.length} character models…`, 0.5);
  const library = await loadCharacterLibrary(ALL_CHARACTER_ARCHETYPES, (loaded, total) => {
    updateLoading(`Loading character prototypes ${loaded} / ${total}…`, 0.5 + 0.45 * (loaded / total));
  });
  scene.initActors(library);
  qms = new QmsUi(scene, respondQms);
  responseUi = new ResponseUi(scene, () => {
    sounds.play('assist');
    haptic([15]);
    showMomentToast(privacyFeedback(activeLang), 'best');
    renderShiftUI(panelCollapsed);
  });
  floor = new FloorControls(scene, (kind, message) => {
    if (kind === 'miss') {
      showMomentToast(message, 'ok');
      return;
    }
    if (kind === 'wrong' || kind === 'correct' || kind === 'ready') {
      sounds.play(kind === 'wrong' ? 'restless' : kind === 'ready' ? 'triage' : 'click');
      haptic(kind === 'wrong' ? [18, 20, 18] : kind === 'ready' ? [10, 18, 16] : 8);
      return;
    }
    if (kind === 'pick') {
      sounds.play('click');
      haptic(12);
      return;
    }
    shiftCombo++;
    sounds.play('assist');
    if (shiftCombo >= 2) sounds.playCombo(shiftCombo);
    haptic([18, 22, 15]);
    showMomentToast(message, 'best');
    snapshot = sim!.getSnapshot();
    scene!.syncCustomers(snapshot);
    renderShiftUI(panelCollapsed);
  });
  scene.applyOfficeUpgrades(campaignProgress.upgrades);
  scene.applyCommunityProgress(journalState.heard.length);
  updateLoading('Placing staff, opening counters and preparing the floor…', 0.97);

  scene.setView(activeViewId, { instant: true, silent: true });
  if (activeTab === 'shift' && !params.get('view')) {
    scene.setView(SHIFT_VIEW_ID, { instant: true, silent: true });
    activeViewId = SHIFT_VIEW_ID;
  }
  applyViewUi(activeViewId, scene.cutaway);
  scene.syncCustomers(snapshot);
  scene.staffSystem?.applyCounters(snapshot.counters);
  setSpeed(speed);
  updatePlayUi();
  scene.render();
  scene.update(0.016);
  refreshPerfLabels(true);

  updateLoading('Ready', 1);
  $('loading').classList.add('is-done');
  window.setTimeout(() => { const el = document.getElementById('loading'); if (el) el.style.display = 'none'; }, 900);
  if (introPending) {
    scene.setTitleIdleMode(true);
    openOverlay('intro');
  }
  updateDockVisibility();
  ready = true;
  if (debugApi) debugApi.ready = true;
  let lastTime = performance.now();
  let wasIdle = false;
  const handleVisibilityHidden = (): void => {
    sounds.suspendForBackground();
    if (shiftGame?.phase === 'running' && !paused) {
      paused = true;
      autoPausedByVisibility = true;
      updatePlayUi();
      renderShiftUI();
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      handleVisibilityHidden();
    } else {
      lastTime = performance.now();
      sounds.resumeFromBackground();
      if (autoPausedByVisibility) {
        autoPausedByVisibility = false;
        showMomentToast(t(activeLang, 'pausedToast'), 'ok');
      }
    }
  });
  window.addEventListener('pagehide', handleVisibilityHidden);
  const loop = (now: number): void => {
    if (document.hidden) {
      lastTime = now;
      window.requestAnimationFrame(loop);
      return;
    }
    // Limit background motion behind mobile menus without penalising adaptive quality.
    const idle = signals.mobileLike && paused && !benchmark?.active && Boolean(visibleOverlay());
    if (scene && !scene.shouldRenderFrame(now, idle)) {
      window.requestAnimationFrame(loop);
      return;
    }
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
      let next: QueueSnapshot | undefined;
      if (shiftGame && sim.scenario.id === 'shift') {
        if (shiftGame.phase === 'running') {
          next = shiftGame.tick(simDt * speed);
          if ((shiftGame.phase as string) === 'ended') shiftFinished = true;
        }
      } else {
        sim.tick(simDt * speed);
        next = sim.getSnapshot();
      }
      if (next && next.time !== before) {
        snapshot = next;
        scene?.syncCustomers(snapshot);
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
    if (!idle && !wasIdle) scene?.noteFrameTime(realDt * 1000);
    wasIdle = idle;
    qms?.update(snapshot, activeLang, activeTab === 'shift' && shiftGame?.phase === 'running'
      && !paused && !visibleOverlay() && (panelCollapsed || !isMobileLayout()));
    floor?.update(activeTab === 'shift' ? shiftGame : null, snapshot, paused ? 0 : simDt * speed,
      activeLang, !paused && !visibleOverlay() && (panelCollapsed || !isMobileLayout()));
    responseUi?.update(activeTab === 'shift' && shiftGame?.phase === 'running' ? shiftGame : null,
      activeLang, !paused && !visibleOverlay() && (panelCollapsed || !isMobileLayout()));
    scene?.update(dt, paused ? (shiftGame?.phase === 'running' ? 0 : 1) : speed);
    scene?.render();
    updateLabels();
    updateShiftHud();
    updateSpeechBubbles();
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
          renderShiftUI(panelCollapsed && shiftGame?.phase === 'running');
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
        queueDirty = true;
        renderQueueUI();
        renderShiftUI();
      }
      return result;
    },
    respondQms,
    prioritizeShift: (ticketId) => {
      if (!shiftGame || !sim || sim.scenario.id !== 'shift') return { ok: false, message: 'Tiada syif aktif.' };
      const result = shiftGame.prioritize(ticketId);
      if (result.ok) {
        queueDirty = true;
        renderShiftUI();
      }
      return result;
    },
    routeShift: (ticketId, counterId) => {
      if (!shiftGame || !sim || sim.scenario.id !== 'shift') {
        return { ok: false, matched: false, scoreDelta: 0, message: 'Tiada syif aktif.' };
      }
      const result = shiftGame.routeGuest(ticketId, counterId);
      if (result.ok) {
        snapshot = sim.getSnapshot();
        scene?.syncCustomers(snapshot);
        queueDirty = true;
        renderShiftUI();
      }
      return result;
    },
    resolveAssist: (ticketId) => {
      if (!shiftGame || !sim || sim.scenario.id !== 'shift') return { ok: false, message: 'Tiada syif aktif.' };
      const result = shiftGame.resolveAssist(ticketId);
      if (result.ok) {
        snapshot = sim.getSnapshot();
        scene?.customerSystem?.setAssistTicketId(null);
        scene?.syncCustomers(snapshot);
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
        queueDirty = true;
        renderShiftUI();
      }
      return result;
    },
    resolveStaffEvent: (optionId) => {
      if (!shiftGame || !sim || sim.scenario.id !== 'shift') return { ok: false, message: 'Tiada syif aktif.' };
      const result = shiftGame.resolveStaffEvent(optionId);
      if (result.ok) {
        snapshot = sim.getSnapshot();
        scene?.syncCustomers(snapshot);
        queueDirty = true;
        renderShiftUI();
      }
      return result;
    },
    setShiftDifficulty: (id) => selectShiftDifficulty(id),
    getCampaignState: () => ({
      dayId: activeCampaignDayId,
      dailyMode,
      progress: {
        ...campaignProgress,
        dayStars: { ...campaignProgress.dayStars },
        upgrades: { ...campaignProgress.upgrades },
        dailyBest: campaignProgress.dailyBest ? { ...campaignProgress.dailyBest } : null,
      },
    }),
    setCampaignDay: (id) => selectCampaignDay(id),
    setDailyMode: (enabled) => setDailyMode(enabled),
    getLang: () => activeLang,
    setLang: (lang) => setLanguage(lang),
    getShareSummary: () => buildCurrentShareSummary(),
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

function registerOfflineWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline caching is optional; the game still runs without it.
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

boot().catch((error) => {
  showFatal(error);
});
registerOfflineWorker();

window.addEventListener('keydown', (event) => {
  const open = visibleOverlay();
  if (event.key === 'Escape') {
    if (openGuestTicketId) {
      event.preventDefault();
      closeGuestPopover();
      return;
    }
    if (openSwapCounterId) {
      event.preventDefault();
      closeSwapPopover();
      return;
    }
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
