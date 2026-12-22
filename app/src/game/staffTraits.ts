/**
 * Synthetic staff personality traits and short Malay dialogue lines for Shift gameplay juice.
 * Pure module (zero DOM / Three.js imports). All names, traits, and lines are fictional.
 */

export type StaffTraitId = 'pantas' | 'tenang' | 'stamina' | 'mesra';

export interface StaffTraitDef {
  id: StaffTraitId;
  icon: string;
  label: string;
  short: string;
  /** Multiplier on counter service duration (< 1 is faster). */
  serviceSpeedMult: number;
  /** Multiplier on stamina drain rate while staffed at a counter (< 1 drains slower). */
  drainMult: number;
  /** Passive patience-drain reduction aura contributed while on a counter (0..0.3 total). */
  calmAura: number;
  /** Extra score awarded per completed guest served by this staff member. */
  serveBonus: number;
}

export const STAFF_TRAITS: Record<StaffTraitId, StaffTraitDef> = {
  pantas: {
    id: 'pantas',
    icon: '⚡',
    label: 'Kilat',
    short: 'Laju +10%',
    serviceSpeedMult: 0.9,
    drainMult: 1.08,
    calmAura: 0,
    serveBonus: 0,
  },
  tenang: {
    id: 'tenang',
    icon: '☕',
    label: 'Penyabar',
    short: 'Sabar +12%',
    serviceSpeedMult: 1.0,
    drainMult: 1.0,
    calmAura: 0.12,
    serveBonus: 0,
  },
  stamina: {
    id: 'stamina',
    icon: '🔋',
    label: 'Tahan',
    short: 'Jimat −15%',
    serviceSpeedMult: 1.0,
    drainMult: 0.85,
    calmAura: 0,
    serveBonus: 0,
  },
  mesra: {
    id: 'mesra',
    icon: '♥',
    label: 'Mesra',
    short: '+15 PTS/tetamu',
    serviceSpeedMult: 0.96,
    drainMult: 0.96,
    calmAura: 0.06,
    serveBonus: 15,
  },
};

const STAFF_TRAIT_MAP: Record<string, StaffTraitId> = {
  // Officers
  staff_daniel: 'mesra',
  staff_melissa: 'tenang',
  staff_nadia: 'pantas',
  staff_amira: 'stamina',
  staff_farhan: 'pantas',
  staff_johan: 'stamina',
  staff_natasha: 'mesra',
  staff_alicia: 'tenang',
  staff_hakim: 'pantas',
  // Clerks
  staff_farah: 'tenang',
  staff_azlan: 'pantas',
  staff_rizal: 'stamina',
  staff_linda: 'mesra',
  staff_marina: 'tenang',
  staff_rahman: 'stamina',
  // Non-counter staff
  staff_diana: 'mesra',
  staff_adrian: 'stamina',
};

export function staffTraitFor(staffId: string): StaffTraitDef {
  return STAFF_TRAITS[STAFF_TRAIT_MAP[staffId] ?? 'tenang'];
}

export type StaffLineKind = 'call' | 'complete' | 'swap_in' | 'tired';
export type GuestLineKind = 'assist' | 'triage' | 'restless' | 'angry' | 'happy';

const STAFF_LINES: Record<StaffTraitId, Record<StaffLineKind, readonly string[]>> = {
  pantas: {
    call: ['Giliran seterusnya, silakan!', 'Cepat masuk ke {C}!'],
    complete: ['Siap pantas!', 'Selesai, jaga diri!'],
    swap_in: ['Serah pada saya!', 'Mode laju aktif!'],
    tired: ['Fuh, laju sangat tadi…', 'Perlukan rehat sekejap!'],
  },
  tenang: {
    call: ['Silakan duduk di {C}.', 'Sila ke {C}, jangan risau.'],
    complete: ['Tenang dan selesai.', 'Terima kasih bersabar!'],
    swap_in: ['Saya ambil alih dengan tenang.', 'Jom kita urus elok-elok.'],
    tired: ['Aduh, perlukan kopi…', 'Bahu dah lenguh sikit.'],
  },
  stamina: {
    call: ['Sila ke {C}, kami sedia.', 'Boleh maju ke {C}!'],
    complete: ['Beres! Siapa seterusnya?', 'Masih bertenaga lagi!'],
    swap_in: ['Bateri penuh, jom!', 'Saya jaga kaunter ni.'],
    tired: ['Dah lama berdiri ni…', 'Minta tukar sekejap ya?'],
  },
  mesra: {
    call: ['Selamat datang ke {C}!', 'Silakan ya, kami bantu!'],
    complete: ['Semoga hari ceria!', 'Senang dapat membantu!'],
    swap_in: ['Senyum selalu, jom!', 'Saya gantikan dengan senang hati!'],
    tired: ['Masih senyum, tapi letih…', 'Kopi satu sebelum habis!'],
  },
};

const GUEST_LINES: Record<GuestLineKind, readonly string[]> = {
  assist: ['Wah, terima kasih bantu!', 'Jelas sekarang, syukur!'],
  triage: ['Baik, saya ke kaunter tu!', 'Oh senang, terima kasih!'],
  restless: ['Lamanya giliran ni…', 'Ada kopi ke sementara tunggu?'],
  angry: ['Aduh, lambat betul!', 'Saya dah tunggu lama ni!'],
  happy: ['Laju & mesra, terbaik!', 'Terima kasih banyak!'],
};

const STAFF_LINES_EN: Record<StaffTraitId, Record<StaffLineKind, readonly string[]>> = {
  pantas: {
    call: ['Next guest, right this way!', 'Step up to {C}, quick!'],
    complete: ['Done in a flash!', 'All set, take care!'],
    swap_in: ['Leave it to me!', 'Turbo mode on!'],
    tired: ['Whew, fast shift…', 'Need a quick breather!'],
  },
  tenang: {
    call: ['Please come to {C}.', 'Welcome to {C}, no rush.'],
    complete: ['Smooth and sorted.', 'Thanks for waiting!'],
    swap_in: ['I got this calmly.', 'Let us handle this smoothly.'],
    tired: ['Time for coffee…', 'Getting a little tired.'],
  },
  stamina: {
    call: ['{C} is ready for you.', 'Come on over to {C}!'],
    complete: ['Sorted! Who is next?', 'Still going strong!'],
    swap_in: ['Full battery, let us go!', 'Taking the counter now.'],
    tired: ['Long shift standing…', 'Swap me out soon?'],
  },
  mesra: {
    call: ['Welcome to {C}!', 'Happy to help at {C}!'],
    complete: ['Have a wonderful day!', 'Glad I could help!'],
    swap_in: ['Big smile, ready!', 'Happy to step in!'],
    tired: ['Still smiling, bit tired…', 'Coffee before the bell!'],
  },
};

const GUEST_LINES_EN: Record<GuestLineKind, readonly string[]> = {
  assist: ['Thanks for the help!', 'So clear now, awesome!'],
  triage: ['Got it, heading there!', 'Easy, thank you!'],
  restless: ['Queue is moving slow…', 'Hope it is my turn soon!'],
  angry: ['Way too slow!', 'I waited ages here!'],
  happy: ['Fast and friendly!', 'Thank you so much!'],
};

function pick<T>(items: readonly T[], seed: number): T {
  const idx = Math.abs(Math.floor(seed)) % items.length;
  return items[idx];
}

export function pickStaffLine(
  kind: StaffLineKind,
  traitId: StaffTraitId,
  counterLabel = 'kaunter',
  seed = 0,
  lang: 'ms' | 'en' = 'ms',
): string {
  const pool = lang === 'en' ? STAFF_LINES_EN : STAFF_LINES;
  const line = pick(pool[traitId][kind], seed);
  return line.replace('{C}', counterLabel);
}

export function pickGuestLine(kind: GuestLineKind, seed = 0, lang: 'ms' | 'en' = 'ms'): string {
  const pool = lang === 'en' ? GUEST_LINES_EN : GUEST_LINES;
  return pick(pool[kind], seed);
}
