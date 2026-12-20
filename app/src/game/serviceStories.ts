/**
 * Service Stories — fictional, deterministic campaign goals over the existing Shift Challenge.
 * No statutory, HR or entitlement rules: this layer interprets synthetic game results only.
 */
import { shiftDifficulty, type ShiftDifficultyId, type ShiftResult } from './ShiftGame';
import { scenarioById, type ScenarioDefinition } from '../sim/queue';

export type ServiceStoryId = 'first-day' | 'care-for-team' | 'waiting-together' | 'community';

export type ServiceGoalMetric = 'served' | 'minCounterEnergy' | 'walkouts' | 'avgWaitSeconds';

export interface ServiceGoal {
  readonly metric: ServiceGoalMetric;
  readonly label: string;
  readonly direction: 'atLeast' | 'atMost';
  readonly value: number;
}

export interface ServiceStory {
  readonly id: ServiceStoryId;
  readonly title: string;
  readonly subtitle: string;
  readonly briefing: string;
  readonly hint: string;
  readonly reflection: string;
  readonly difficulty: ShiftDifficultyId;
  readonly goals: readonly ServiceGoal[];
}

export interface ServiceGoalResult {
  readonly label: string;
  readonly actual: string;
  readonly target: string;
  readonly met: boolean;
}

export interface ServiceStoryEvaluation {
  readonly completed: boolean;
  readonly goals: readonly ServiceGoalResult[];
  readonly reflection: string;
}

function goal(metric: ServiceGoalMetric, label: string, direction: ServiceGoal['direction'], value: number): ServiceGoal {
  return { metric, label, direction, value };
}

function baseGoals(difficulty: ShiftDifficultyId): ServiceGoal[] {
  const config = shiftDifficulty(difficulty).config;
  return [
    goal('served', 'Pelanggan selesai', 'atLeast', config.targetServed),
    goal('minCounterEnergy', 'Tenaga terendah sepanjang syif', 'atLeast', config.minEnergyToPass),
    goal('walkouts', 'Pelanggan beredar marah', 'atMost', config.maxWalkouts),
  ];
}

function withTeamCare(difficulty: ShiftDifficultyId): ServiceGoal[] {
  return baseGoals(difficulty).map((g) =>
    g.metric === 'minCounterEnergy' ? { ...g, value: shiftDifficulty(difficulty).config.calmEnergyTarget } : g,
  );
}

/** Chapters have distinct, deterministic workloads and objectives. All values are invented game tuning. */
export const SERVICE_STORIES: readonly ServiceStory[] = [
  {
    id: 'first-day',
    title: 'Pintu terbuka',
    subtitle: 'Bab 1 · Setiap nombor ada insan',
    briefing: 'Pagi pertama anda sebagai penyelaras lantai. Ada yang datang dengan banyak persoalan, ada yang cuma mahu tahu langkah seterusnya. Pastikan kedua-dua kaunter terus berkhidmat dengan tertib.',
    difficulty: 'practice',
    hint: 'Perhatikan bar tenaga dan tahap kesabaran. Jangan tunggu staf keletihan untuk membuat pertukaran.',
    reflection: 'Di sebalik setiap nombor giliran ada insan dengan masa dan harapan. Khidmat yang baik merangkumi kepantasan, kesabaran dan perhatian.',
    goals: baseGoals('practice'),
  },
  {
    id: 'care-for-team',
    title: 'Jaga yang menjaga',
    subtitle: 'Bab 2 · Tenaga pasukan',
    briefing: 'Pasukan bekerja tanpa henti sejak pintu dibuka, tetapi setiap staf ada had tenaga. Buktikan bahawa kita boleh membantu pelanggan sambil menjaga kesejahteraan rakan sekerja.',
    difficulty: 'practice',
    hint: 'Tukar staf lebih awal, pilih pengganti yang sesuai dengan kategori pelanggan, dan beri staf asal masa berehat sebelum kembali.',
    reflection: 'Pasukan yang mendapat ruang untuk pulih lebih mampu mendengar dan membantu. Menjaga staf ialah sebahagian daripada menjaga pelanggan.',
    goals: withTeamCare('practice'),
  },
  {
    id: 'waiting-together',
    title: 'Masa juga berharga',
    subtitle: 'Bab 3 · Giliran yang adil',
    briefing: 'Ruang menunggu semakin sibuk. Ada pelanggan yang perlukan bantuan tambahan, sementara yang lain juga telah lama menunggu. Urus masa mereka dengan penuh pertimbangan.',
    difficulty: 'standard',
    hint: 'Gunakan keutamaan dengan cermat. Membantu seorang pelanggan dahulu tidak sepatutnya membuat kita lupa pelanggan lain dalam giliran.',
    reflection: 'Keputusan yang penuh empati turut mengambil kira kesannya kepada semua yang sedang menunggu. Purata masa ialah petunjuk permainan, bukan ukuran tunggal pengalaman seseorang.',
    goals: [
      ...baseGoals('standard'),
      goal('avgWaitSeconds', 'Purata masa menunggu', 'atMost', shiftDifficulty('standard').config.calmWaitTarget),
    ],
  },
  {
    id: 'community',
    title: 'Amanah satu komuniti',
    subtitle: 'Bab 4 · Khidmat yang seimbang',
    briefing: 'Hari yang paling mencabar: pertanyaan berbeza, kesabaran menipis dan masa terhad. Gunakan semua kemahiran yang telah dipelajari tanpa mengorbankan manusia demi skor.',
    difficulty: 'peak',
    hint: 'Baca keadaan giliran, padankan kepakaran, putarkan staf yang penat dan simpan keutamaan untuk saat yang benar-benar memerlukan.',
    reflection: 'Kepercayaan dibina apabila pelanggan dilayan secara wajar dan pasukan disokong. Kejayaan tidak semestinya bermaksud semua urusan selesai; setiap urusan tertangguh masih perlukan perhatian.',
    goals: baseGoals('peak'),
  },
];

/**
 * Workload presets are local to the campaign. Keep id=shift/gameOnly so the existing
 * UI, staffing invariants and queue model continue to recognise a Shift game.
 * The first chapter intentionally matches the validated introductory free shift.
 */
export function scenarioForServiceStory(story?: ServiceStory): ScenarioDefinition {
  const base = scenarioById('shift');
  const scenario: ScenarioDefinition = {
    ...base,
    arrivalInterval: { ...base.arrivalInterval },
    categoryWeights: { ...base.categoryWeights },
    serviceRanges: {
      faedah: { ...base.serviceRanges.faedah },
      majikan: { ...base.serviceRanges.majikan },
      penguatkuasaan: { ...base.serviceRanges.penguatkuasaan },
    },
    patience: base.patience ? { ...base.patience } : undefined,
  };
  switch (story?.id) {
    case 'care-for-team':
      return {
        ...scenario,
        seed: 20260522,
        categoryWeights: { faedah: 0.35, majikan: 0.45, penguatkuasaan: 0.20 },
        arrivalInterval: { min: 7.8, max: 10.6 },
      };
    case 'waiting-together':
      return {
        ...scenario,
        seed: 20260523,
        initialWaiting: 5,
        arrivalInterval: { min: 8.5, max: 11.5 },
        assistedChance: 0.24,
        priorityNeedChance: 0.45,
      };
    case 'community':
      return {
        ...scenario,
        seed: 20260524,
        categoryWeights: { faedah: 0.35, majikan: 0.40, penguatkuasaan: 0.25 },
        arrivalInterval: { min: 7.8, max: 10.0 },
        priorityNeedChance: 0.30,
      };
    default:
      return scenario;
  }
}

export function serviceStory(id: string): ServiceStory | undefined {
  return SERVICE_STORIES.find((story) => story.id === id);
}

function displayMetric(metric: ServiceGoalMetric, value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const displayed = Number.isInteger(value) ? String(value) : value.toFixed(1);
  if (metric === 'minCounterEnergy') return displayed + '%';
  if (metric === 'avgWaitSeconds') return displayed + ' s';
  return displayed;
}

export function serviceGoalTarget(g: ServiceGoal): string {
  return (g.direction === 'atLeast' ? '≥ ' : '≤ ') + displayMetric(g.metric, g.value);
}

export function evaluateServiceStory(story: ServiceStory, result: ShiftResult): ServiceStoryEvaluation {
  const goals = story.goals.map((g): ServiceGoalResult => {
    const actual = result[g.metric];
    // Unknown waits (e.g. no customers served) cannot satisfy a time goal.
    const met = actual !== null && Number.isFinite(actual) && actual >= 0 &&
      (g.direction === 'atLeast' ? actual >= g.value : actual <= g.value);
    return { label: g.label, actual: displayMetric(g.metric, actual), target: serviceGoalTarget(g), met };
  });
  const config = shiftDifficulty(story.difficulty).config;
  const correctDifficulty = result.targetServed === config.targetServed &&
    result.energyRequired === config.minEnergyToPass && result.walkoutsAllowed === config.maxWalkouts;
  const completed = correctDifficulty && result.passed && goals.every((g) => g.met);
  const missed = goals.filter((g) => !g.met).map((g) => g.label.toLowerCase());
  const reflection = completed
    ? story.reflection
    : !correctDifficulty
      ? 'Pilih tahap syif yang ditetapkan untuk bab ini, kemudian cuba lagi apabila bersedia.'
      : missed.length > 0
        ? 'Fokus pada ' + missed.join(', ') + '. ' + story.hint
        : 'Syif belum memenuhi semua syarat asas. ' + story.hint;
  return { completed, goals, reflection };
}

/** Fictional result; no names, tickets, URLs, identities, or policy claims. */
export function serviceStoryShare(story: ServiceStory, result: ShiftResult): string {
  if (!evaluateServiceStory(story, result).completed) return '';
  return [
    'Saya menamatkan bab “' + story.title + '” dalam Khidmat Bermakna!',
    'Pelanggan selesai: ' + result.served + ' · Tenaga minimum: ' + displayMetric('minCounterEnergy', result.minCounterEnergy) +
      ' · Pelanggan beredar marah: ' + result.walkouts,
    'Setiap nombor ada insan. Jom cuba simulasi fiksyen khidmat pelanggan ini.',
  ].join('\n');
}

export const SERVICE_STORY_PROGRESS_KEY = 'perkeso-keningau.service-stories.v1';
export type ServiceStoryProgress = ServiceStoryId[];

/** Parse a small local-only list of completion IDs; invalid and unknown values are discarded. */
export function parseStoryProgress(raw: string | null): ServiceStoryProgress {
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return SERVICE_STORIES.filter((story) => parsed.includes(story.id)).map((story) => story.id);
  } catch {
    return [];
  }
}

/** Retry freely: a successful chapter is recorded once and never erased by a failed retry. */
export function completeStory(progress: readonly ServiceStoryId[], story: ServiceStory, result: ShiftResult): ServiceStoryProgress {
  const ids = new Set<ServiceStoryId>(progress);
  if (evaluateServiceStory(story, result).completed) ids.add(story.id);
  return SERVICE_STORIES.filter((s) => ids.has(s.id)).map((s) => s.id);
}
