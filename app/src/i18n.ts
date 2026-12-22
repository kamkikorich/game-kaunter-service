/**
 * Lightweight bilingual (BM / EN) i18n layer for global players.
 * Pure module (zero DOM / Three.js imports). Default language stays 'ms' for full compatibility.
 */
import type { CampaignDayId, UpgradeId } from './game/campaign';
import type { ShiftDifficultyId } from './game/ShiftGame';
import type { StaffTraitId } from './game/staffTraits';
import type { StorageLike } from './game/shiftRecords';

export const LANG_STORAGE_KEY = 'perkeso-keningau.lang.v1';

export type Lang = 'ms' | 'en';

export function normalizeLang(input: string | null | undefined): Lang | null {
  if (!input) return null;
  const v = input.trim().toLowerCase();
  if (v === 'ms' || v === 'bm' || v === 'my' || v.startsWith('ms-')) return 'ms';
  if (v === 'en' || v.startsWith('en-')) return 'en';
  return null;
}

export function readSavedLang(storage: StorageLike | null | undefined): Lang | null {
  if (!storage) return null;
  try {
    return normalizeLang(storage.getItem(LANG_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveLangPreference(lang: Lang, storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LANG_STORAGE_KEY, lang);
    return true;
  } catch {
    return false;
  }
}

export const UI_STRINGS: Record<Lang, Record<string, string>> = {
  ms: {
    tagline: 'Simulasi Kaunter 3D',
    goalsPreview: '{served} pelanggan · Tenaga ≥{energy}% · Beredar ≤{max}',
    swapNow: 'Ganti {id}',
    fullscreen: 'Skrin penuh',
    exitFullscreen: 'Keluar skrin penuh',
    homeScreen: 'Untuk skrin penuh, pilih Kongsi → Tambah ke Skrin Utama. Buka permainan melalui ikon itu.',
    screenDenied: 'Skrin penuh tidak tersedia dalam pelayar ini.',
    playNow: 'Mula Bermain →',
    explore3d: 'Teroka 3D',
    queueDemo: 'Demo Giliran',
    legal: 'Prototaip fiksyen · Data sintetik sahaja',
    dayPrefix: 'Hari',
    dailyBadge: 'Harian',
    inviteBtn: 'Cabar rakan',
    inviteNote: 'Cabaran rakan · Lulus dan atasi {score} mata',
    inviteExpired: 'Cabaran rakan sudah tamat · Main cabaran hari ini',
    targetWin: 'Menang dengan kelebihan {n} mata',
    targetMiss: 'Perlu {n} mata lagi untuk menang',
    targetPass: 'Atasi {n} mata dan lulus syif',
    replayEnergy: 'Ganti staf K1 dan K2 sebelum tenaga jatuh di bawah {n}%.',
    replayPatience: 'Tenangkan pelanggan dengan bar kesabaran merah.',
    replayServe: 'Padankan pelanggan dengan kepakaran staf untuk servis lebih pantas.',
    dailyTagline: 'Cabaran global hari ini · seed sama seluruh dunia',
    dailyDone: 'Selesai hari ini',
    'diff.practice': 'Latihan',
    'diff.standard': 'Piawai',
    'diff.peak': 'Puncak',
    'day.day_1.short': 'H1',
    'day.day_1.title': 'Pagi Pembukaan',
    'day.day_1.tagline': 'Hari biasa · panaskan badan',
    'day.day_2.short': 'H2',
    'day.day_2.title': 'Hari Gaji Majikan',
    'day.day_2.tagline': 'Ramai urusan Majikan (M)',
    'day.day_3.short': 'H3',
    'day.day_3.title': 'Kiosk Sibuk',
    'day.day_3.tagline': 'Bantu kiosk & borang kerap',
    'day.day_4.short': 'H4',
    'day.day_4.title': 'Hari Mesra ♥',
    'day.day_4.tagline': 'Ramai warga emas & tetamu khas',
    'day.day_5.short': 'H5',
    'day.day_5.title': 'Puncak Jumaat',
    'day.day_5.tagline': 'Gelombang puncak · cabaran penuh!',
    'upgrade.coffee_bar.title': 'Mesin Kopi Pantri',
    'upgrade.coffee_bar.effect': 'Pulih tenaga staf lebih laju',
    'upgrade.comfy_seats.title': 'Kerusi Selesa',
    'upgrade.comfy_seats.effect': 'Kesabaran pelanggan tahan lama',
    'upgrade.fast_kiosk.title': 'Kiosk Ekspres',
    'upgrade.fast_kiosk.effect': 'Check-in laju & bonus Bantu',
    'upgrade.priority_pro.title': 'Penenang Pro',
    'upgrade.priority_pro.effect': 'Tambah had Tenangkan syif',
    'trait.pantas.label': 'Kilat',
    'trait.pantas.short': 'Laju +10%',
    'trait.tenang.label': 'Penyabar',
    'trait.tenang.short': 'Sabar +12%',
    'trait.stamina.label': 'Tahan',
    'trait.stamina.short': 'Jimat −15%',
    'trait.mesra.label': 'Mesra',
    'trait.mesra.short': '+15 PTS/tetamu',
    shopKicker: 'Kempen & Ganjaran',
    shopTitle: 'Naik Taraf Pejabat',
    shopNote: 'Syiling diperoleh selepas setiap syif — semua naik taraf disimpan automatik dalam peranti ini.',
    maxLabel: 'MAKS',
    careerShifts: 'Syif',
    careerServed: 'Dilayan',
    careerBest: 'Rekod Skor',
    route: 'Fail',
    calm: 'Tenang',
    queueCount: 'Giliran {n}',
    swapCounterTitle: 'Ganti {label} · {role}',
    officer: 'Pegawai',
    clerk: 'Kerani',
    swapsLeft: '{n} tukar',
    energy: 'Tenaga',
    expert: '✓ Pakar',
    selected: 'Dipilih',
    prioritize: 'Tenangkan',
    prioritized: 'Ditenangkan',
    left: '{n} baki',
    roof: 'Bumbung',
    pausedToast: '⏸ Syif dijeda sebentar — tekan ▶ untuk sambung',
    shiftPassed: 'Syif Lulus',
    shiftFailed: 'Belum Lulus',
    servedShort: 'Layani {a}/{b}',
    energyShort: 'Tenaga {a}%',
    walkoutsShort: 'Marah {a}/{b}',
    playAgain: 'Main Lagi',
    nextDay: 'Hari Seterusnya →',
    upgradesBtn: '🏪 Naik Taraf',
    detailsBtn: 'Butiran',
    shareBtn: '📤 Kongsi',
    copiedToast: '📋 Skor disalin — sedia dikongsi!',
    shareFailedToast: 'Gagal menyalin skor.',
    helpKicker: 'Panduan ringkas',
    helpTitle: 'Cara main',
    helpGoalTitle: 'Tiga syarat lulus',
    helpControlsTitle: 'Kawalan 3D terus',
    helpControlsBody: 'Seret untuk pusing kamera, cubit/skrol untuk zum. Ketik <b>Kaunter 1/2</b> untuk tukar staf, ketik <b>pelanggan menunggu</b> untuk Tenangkan.',
    close: 'Tutup',
    replayTutorial: 'Ulang Tutorial',
    startShift: 'Mula Syif',
    shiftChallenge: 'Cabaran Syif',
    twoMin: '2 minit',
    pause: 'Jeda',
    resume: 'Sambung',
    retry: 'Cuba Lagi',
    briefing: 'Briefing',
    running: 'Sedang berjalan',
    paused: 'Dijeda',
    passed: 'Lulus',
    ended: 'Tamat',
    servedSub: 'pelanggan selesai',
    closeMenu: 'Tutup ×',
    rushBanner: '🔥 30 SAAT TERAKHIR!',
  },
  en: {
    tagline: '3D Service Counter Sim',
    goalsPreview: '{served} served · Energy ≥{energy}% · Walkouts ≤{max}',
    swapNow: 'Swap {id}',
    fullscreen: 'Full screen',
    exitFullscreen: 'Exit full screen',
    homeScreen: 'For full screen, choose Share → Add to Home Screen, then launch from that icon.',
    screenDenied: 'Full screen is unavailable in this browser.',
    playNow: 'Play Now →',
    explore3d: 'Explore 3D',
    queueDemo: 'Queue Demo',
    legal: 'Fictional prototype · Synthetic data only',
    dayPrefix: 'Day',
    dailyBadge: 'Daily',
    inviteBtn: 'Challenge',
    inviteNote: 'Friend challenge · Pass and beat {score} points',
    inviteExpired: 'Friend challenge expired · Play today’s shift',
    targetWin: 'You won by {n} points',
    targetMiss: 'Earn {n} more points to win',
    targetPass: 'Beat {n} points and pass the shift',
    replayEnergy: 'Swap staff at both counters before energy falls below {n}%.',
    replayPatience: 'Reassure guests with red patience bars.',
    replayServe: 'Match guests to staff expertise for faster service.',
    dailyTagline: 'Global daily challenge · same seed worldwide',
    dailyDone: 'Cleared today',
    'diff.practice': 'Practice',
    'diff.standard': 'Standard',
    'diff.peak': 'Peak',
    'day.day_1.short': 'D1',
    'day.day_1.title': 'Opening Morning',
    'day.day_1.tagline': 'Steady pace · warm up',
    'day.day_2.short': 'D2',
    'day.day_2.title': 'Employer Payday',
    'day.day_2.tagline': 'Heavy Employer (M) traffic',
    'day.day_3.short': 'D3',
    'day.day_3.title': 'Busy Kiosk',
    'day.day_3.tagline': 'Frequent kiosk & form assists',
    'day.day_4.short': 'D4',
    'day.day_4.title': 'Care Day ♥',
    'day.day_4.tagline': 'More seniors & priority guests',
    'day.day_5.short': 'D5',
    'day.day_5.title': 'Friday Peak',
    'day.day_5.tagline': 'Rush wave · full challenge!',
    'upgrade.coffee_bar.title': 'Pantry Coffee Bar',
    'upgrade.coffee_bar.effect': 'Staff recover stamina faster',
    'upgrade.comfy_seats.title': 'Comfy Seats',
    'upgrade.comfy_seats.effect': 'Guests stay patient longer',
    'upgrade.fast_kiosk.title': 'Express Kiosk',
    'upgrade.fast_kiosk.effect': 'Faster check-in & Assist bonus',
    'upgrade.priority_pro.title': 'Calm Pro',
    'upgrade.priority_pro.effect': 'Extra reassurance actions per shift',
    'trait.pantas.label': 'Swift',
    'trait.pantas.short': 'Speed +10%',
    'trait.tenang.label': 'Calm',
    'trait.tenang.short': 'Patience +12%',
    'trait.stamina.label': 'Steady',
    'trait.stamina.short': 'Drain −15%',
    'trait.mesra.label': 'Warm',
    'trait.mesra.short': '+15 PTS/guest',
    shopKicker: 'Campaign & Rewards',
    shopTitle: 'Office Upgrades',
    shopNote: 'Coins are earned after every shift — upgrades are saved automatically on this device.',
    maxLabel: 'MAX',
    careerShifts: 'Shifts',
    careerServed: 'Served',
    careerBest: 'Best Score',
    route: 'File',
    calm: 'Calm',
    queueCount: 'Queue {n}',
    swapCounterTitle: 'Swap {label} · {role}',
    officer: 'Officer',
    clerk: 'Clerk',
    swapsLeft: '{n} swaps',
    energy: 'Energy',
    expert: '✓ Expert',
    selected: 'Selected',
    prioritize: 'Reassure',
    prioritized: 'Reassured',
    left: '{n} left',
    roof: 'Roof',
    pausedToast: '⏸ Shift paused — tap ▶ to resume',
    shiftPassed: 'Shift Passed',
    shiftFailed: 'Try Again',
    servedShort: 'Served {a}/{b}',
    energyShort: 'Energy {a}%',
    walkoutsShort: 'Walkouts {a}/{b}',
    playAgain: 'Play Again',
    nextDay: 'Next Day →',
    upgradesBtn: '🏪 Upgrades',
    detailsBtn: 'Details',
    shareBtn: '📤 Share',
    copiedToast: '📋 Score copied — ready to share!',
    shareFailedToast: 'Could not copy score.',
    helpKicker: 'Quick guide',
    helpTitle: 'How to play',
    helpGoalTitle: 'Three pass goals',
    helpControlsTitle: 'Direct 3D controls',
    helpControlsBody: 'Drag to orbit, pinch/scroll to zoom. Tap <b>Counter 1/2</b> to swap staff, tap a <b>waiting guest</b> to prepare a file or reassure them.',
    close: 'Close',
    replayTutorial: 'Replay Tutorial',
    startShift: 'Start Shift',
    shiftChallenge: 'Shift Challenge',
    twoMin: '2 mins',
    pause: 'Pause',
    resume: 'Resume',
    retry: 'Retry',
    briefing: 'Briefing',
    running: 'Running',
    paused: 'Paused',
    passed: 'Passed',
    ended: 'Ended',
    servedSub: 'guests served',
    closeMenu: 'Close ×',
    rushBanner: '🔥 FINAL 30 SECONDS!',
  },
};

export function t(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const dict = UI_STRINGS[lang] ?? UI_STRINGS.ms;
  let value = dict[key] ?? UI_STRINGS.ms[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      value = value.replaceAll(`{${k}}`, String(v));
    }
  }
  return value;
}

export function difficultyLabel(id: ShiftDifficultyId, lang: Lang): string {
  return t(lang, `diff.${id}`);
}

export function campaignDayText(dayId: CampaignDayId, lang: Lang): { short: string; title: string; tagline: string } {
  return {
    short: t(lang, `day.${dayId}.short`),
    title: t(lang, `day.${dayId}.title`),
    tagline: t(lang, `day.${dayId}.tagline`),
  };
}

export function upgradeText(id: UpgradeId, lang: Lang): { title: string; effectLabel: string } {
  return {
    title: t(lang, `upgrade.${id}.title`),
    effectLabel: t(lang, `upgrade.${id}.effect`),
  };
}

export function traitText(id: StaffTraitId, lang: Lang): { label: string; short: string } {
  return {
    label: t(lang, `trait.${id}.label`),
    short: t(lang, `trait.${id}.short`),
  };
}
