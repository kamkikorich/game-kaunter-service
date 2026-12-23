// Staff composure under pressure ("Had Sabar Staf"). Pure data + helpers, no DOM/Three.js.
// Staff are human: sustained low energy with no relief or recognition can push them to a
// breaking point. The player can respond supportively and the staff recovers; no permanent
// penalty and no shaming. All lines are synthetic fictional training content.

export type StaffComposureMood = 'ready' | 'tired' | 'stressed' | 'breaking' | 'recovered';
export type StaffComposureQuality = 'best' | 'ok' | 'poor';
export type StaffComposureOptionId = 'relief' | 'listen' | 'push' | 'blame';

export interface StaffComposureOption {
  readonly id: StaffComposureOptionId;
  readonly label: string;
  readonly labelEn: string;
  readonly quality: StaffComposureQuality;
  readonly scoreDelta: number;
  readonly staminaDelta: number;
  readonly feedback: string;
  readonly feedbackEn: string;
}

export interface StaffComposureEvent {
  readonly id: string;
  readonly staffId: string;
  readonly staffName: string;
  readonly staffRole: string;
  readonly counterId: string;
  readonly counterLabel: string;
  readonly title: string;
  readonly titleEn: string;
  readonly prompt: string;
  readonly promptEn: string;
  readonly triggerAt: number;
  readonly durationSeconds: number;
  remainingSeconds: number;
  readonly options: readonly StaffComposureOption[];
}

export interface StaffComposureResolution {
  ok: boolean;
  message: string;
  quality?: StaffComposureQuality;
  scoreDelta?: number;
  timedOut?: boolean;
}

export interface ComposureThresholds {
  /** Below this stamina the staff member is visibly stressed. */
  stressed: number;
  /** Below this stamina (or after sustained stress) the breaking-point card opens. */
  breaking: number;
}

export function composureThresholds(config: {
  minEnergyToPass: number;
  fatigueHardAt: number;
  fatigueSoftAt: number;
}): ComposureThresholds {
  const stressed = Math.max(24, Math.min(config.fatigueSoftAt, config.minEnergyToPass - 4));
  const breaking = Math.max(10, Math.min(stressed - 8, config.fatigueHardAt));
  return { stressed, breaking };
}

export const PUSH_POOR_FEEDBACK: { ms: string; en: string } = {
  ms: 'Mereka cuba bertahan, tetapi badan sudah terlalu letih. Staf mengetap gigi dan kehilangan sabar sebentar — kaunter tergendala.',
  en: 'They tried to hold on, but they were already too drained. Their composure slipped for a moment and the counter stalled.',
};

export const STAFF_COMPOSURE_OPTIONS: readonly StaffComposureOption[] = [
  {
    id: 'relief',
    label: 'Ambil alih & suruh tarik nafas',
    labelEn: 'Take over & let them breathe',
    quality: 'best',
    scoreDelta: 15,
    staminaDelta: 12,
    feedback: 'Anda mengambil alih kaunter. Staf menarik nafas, minum air dan kembali lebih tenang. Beban mereka terasa didengari.',
    feedbackEn: 'You took over the counter. They caught their breath, had some water and came back calmer. Their workload felt heard.',
  },
  {
    id: 'listen',
    label: 'Dengar luahan mereka dulu',
    labelEn: 'Listen to them first',
    quality: 'best',
    scoreDelta: 10,
    staminaDelta: 6,
    feedback: 'Anda berhenti sekejap untuk mendengar. Staf bercerita tentang pelanggan dan kesesakan — beban terasa lebih ringan.',
    feedbackEn: 'You paused to listen. They talked through the guests and the crowd — the load felt lighter.',
  },
  {
    id: 'push',
    label: 'Tahan sikit lagi, kita hampir habis',
    labelEn: 'Hold on a little longer, we are nearly done',
    quality: 'ok',
    scoreDelta: 0,
    staminaDelta: 2,
    feedback: 'Mereka mengangguk dan meneruskan tugas. Nampak masih mampu bertahan buat masa ini.',
    feedbackEn: 'They nodded and carried on. They seem able to hold on for now.',
  },
  {
    id: 'blame',
    label: 'Salah awak, bukan pelanggan',
    labelEn: 'That is on you, not the guest',
    quality: 'poor',
    scoreDelta: -20,
    staminaDelta: 0,
    feedback: 'Staf terdiam dan hilang keyakinan. Teguran itu tidak membantu — cuba dengar dan bantu atur beban selepas ini.',
    feedbackEn: 'They went quiet and lost confidence. That response did not help — try listening and sharing the load next time.',
  },
];

export function staffComposureEventCopy(
  staffName: string,
  counterLabel: string,
): { title: string; titleEn: string; prompt: string; promptEn: string } {
  return {
    title: `${staffName} terdesak di ${counterLabel}`,
    titleEn: `${staffName} is overwhelmed at ${counterLabel}`,
    prompt: `“Pelanggan bertambah, saya belum sempat berehat…” — ${staffName} hampir kehilangan sabar. Apa tindak balas anda?`,
    promptEn: `“The queue keeps growing and I have not had a break…” — ${staffName} is close to losing patience. How do you respond?`,
  };
}

export function timedOutStaffFeedback(): { ms: string; en: string } {
  return {
    ms: 'Anda sempat menukar giliran. Staf berundur sekejap dan berehat — tiada hukuman, tetapi peluang menyokong mereka terlepas.',
    en: 'You stepped in just in time. The staff member stepped back to rest — no penalty, but the chance to support them was missed.',
  };
}
