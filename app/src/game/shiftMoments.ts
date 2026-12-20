/**
 * ShiftMoments — interactive customer-service training micro-events inspired by Hiver's
 * training game mechanics (HEARD Hot Seat, Curveball / Yes We Can, Branch Point, and Debrief).
 *
 * All scenarios and phrases are synthetic training content for this fictional prototype.
 */

export type ShiftMomentKind = 'heard' | 'curveball' | 'branch';
export type ShiftMomentQuality = 'best' | 'ok' | 'poor';

export interface ShiftMomentOption {
  id: string;
  label: string;
  toneTag: string;
  quality: ShiftMomentQuality;
  patienceDelta: number;
  scoreDelta: number;
  feedback: string;
  coachTip: string;
}

export interface ShiftMomentDefinition {
  id: string;
  kind: ShiftMomentKind;
  badge: string;
  title: string;
  emotionTag: string;
  prompt: string;
  triggerAt: number;
  durationSeconds: number;
  scope: 'target' | 'all_waiting';
  options: ShiftMomentOption[];
}

export interface ShiftMoment {
  id: string;
  kind: ShiftMomentKind;
  badge: string;
  title: string;
  emotionTag: string;
  prompt: string;
  triggerAt: number;
  durationSeconds: number;
  scope: 'target' | 'all_waiting';
  ticketId?: string;
  ticketNumber?: string;
  remainingSeconds: number;
  options: ShiftMomentOption[];
}

export interface ShiftMomentOutcome {
  momentId: string;
  title: string;
  technique: string;
  quality: ShiftMomentQuality;
  scoreDelta: number;
  patienceDelta: number;
  coachTip: string;
}

export interface ShiftDebriefItem {
  kind: 'good' | 'tip';
  title: string;
  detail: string;
}

export const SHIFT_MOMENT_DEFINITIONS: readonly ShiftMomentDefinition[] = [
  {
    id: 'm_heard',
    kind: 'heard',
    badge: 'HEARD HOT SEAT',
    title: 'Pelanggan mula hilang sabar',
    emotionTag: '😤 Resah',
    prompt: 'Seorang pelanggan menunggu mengadu barisan lambat dan mempersoalkan mengapa kaunter mengambil masa lama.',
    triggerAt: 22,
    durationSeconds: 16,
    scope: 'target',
    options: [
      {
        id: 'heard_best',
        label: 'Dengar tanpa mencelah, akui kesukarannya, mohon maaf ikhlas & beri anggaran giliran.',
        toneTag: 'HEARD · Empati',
        quality: 'best',
        patienceDelta: 22,
        scoreDelta: 80,
        feedback: 'HEARD tepat! Pelanggan rasa didengari dan kembali tenang.',
        coachTip: 'Kekalkan langkah HEARD (Hear → Empathize → Apologize → Resolve → Diagnose) bila berhadapan aduan.',
      },
      {
        id: 'heard_ok',
        label: 'Jelaskan secara ringkas bahawa nombor dipanggil ikut turutan sistem.',
        toneTag: 'Ikut Polisi',
        quality: 'ok',
        patienceDelta: 6,
        scoreDelta: 20,
        feedback: 'Maklumat jelas, tetapi emosi pelanggan masih belum dipujuk sepenuhnya.',
        coachTip: 'Untuk aduan menunggu, dahulukan empati & permohonan maaf sebelum menerangkan proses sistem.',
      },
      {
        id: 'heard_poor',
        label: 'Balas bahawa semua pelanggan juga sedang menunggu dan staf memang sibuk.',
        toneTag: 'Defensif',
        quality: 'poor',
        patienceDelta: -16,
        scoreDelta: -40,
        feedback: 'Nada defensif memburukkan suasana — kesabaran pelanggan menjunam.',
        coachTip: 'Elakkan frasa defensif ("semua orang pun tunggu"); ia menaikkan ketegangan.',
      },
    ],
  },
  {
    id: 'm_curveball',
    kind: 'curveball',
    badge: 'CURVEBALL · YES WE CAN',
    title: 'Tetamu mahu pintas & jumpa pengurus',
    emotionTag: '⚡ Kejutan',
    prompt: 'Seorang tetamu tergesa-gesa cuba memintas barisan dan mendesak berjumpa pengurus serta-merta.',
    triggerAt: 54,
    durationSeconds: 16,
    scope: 'all_waiting',
    options: [
      {
        id: 'cb_best',
        label: 'Elak kata "tidak" — tawarkan semakan awal borang di tepi & laluan keutamaan bagi kes layak.',
        toneTag: 'Yes We Can',
        quality: 'best',
        patienceDelta: 18,
        scoreDelta: 90,
        feedback: 'Yes We Can! Ruang lobi kekal harmoni dan tetamu nampak jalan keluar.',
        coachTip: 'Teknik "Yes We Can": tolak permintaan secara berhemah sambil menawarkan alternatif segera.',
      },
      {
        id: 'cb_ok',
        label: 'Jemput tetamu duduk di ruang konsultasi sementara anda memanggil pengurus.',
        toneTag: 'Rujuk Pengurus',
        quality: 'ok',
        patienceDelta: 8,
        scoreDelta: 25,
        feedback: 'Situasi terkawal, cuma pengurus mungkin terbeban jika isu boleh diselesai awal.',
        coachTip: 'Cuba saring isu di ruang konsultasi dahulu sebelum terus eskalasi kepada pengurus.',
      },
      {
        id: 'cb_poor',
        label: 'Beritahu "Tidak boleh" dengan tegas dan suruh dia beratur di belakang.',
        toneTag: 'Tolak Keras',
        quality: 'poor',
        patienceDelta: -14,
        scoreDelta: -40,
        feedback: 'Penolakan keras mencetuskan ketegangan di hadapan pelanggan lain.',
        coachTip: 'Elakkan penolakan mentah di khalayak ramai; tawarkan ruang berbincang & pilihan alternatif.',
      },
    ],
  },
  {
    id: 'm_branch',
    kind: 'branch',
    badge: 'BRANCH POINT',
    title: 'Dokumen tuntutan faedah mengelirukan',
    emotionTag: '😟 Keliru',
    prompt: 'Pelanggan kelihatan bimbang sama ada dokumen tuntutannya mencukupi dan risau terpaksa pulang tangan kosong.',
    triggerAt: 86,
    durationSeconds: 16,
    scope: 'target',
    options: [
      {
        id: 'br_best',
        label: 'Tenangkan pelanggan, sahkan dokumen yang sudah lengkap & beri senarai ringkas sebelum tiba di kaunter.',
        toneTag: 'Empati & Semak Awal',
        quality: 'best',
        patienceDelta: 22,
        scoreDelta: 80,
        feedback: 'Branch Point terbaik! Pelanggan bersedia & urusan kaunter lebih lancar.',
        coachTip: 'Semakan awal dokumen mengurangkan masa di kaunter dan mencegah pelanggan kecewa.',
      },
      {
        id: 'br_ok',
        label: 'Arahkan pelanggan membaca senarai dokumen pada kiosk layan diri.',
        toneTag: 'Tunjuk Papan Info',
        quality: 'ok',
        patienceDelta: 8,
        scoreDelta: 20,
        feedback: 'Membantu secara asas, namun tetamu yang cemas lebih yakin bila dibantu secara peribadi.',
        coachTip: 'Gabungkan arahan kiosk dengan pengesahan lisan ringkas untuk tetamu yang kelihatan keliru.',
      },
      {
        id: 'br_poor',
        label: 'Maklumkan borang tak lengkap tak boleh dilayan dan minta datang semula esok.',
        toneTag: 'Minta Balik',
        quality: 'poor',
        patienceDelta: -16,
        scoreDelta: -40,
        feedback: 'Pelanggan kecewa dan hilang keyakinan sebelum sempat dibantu.',
        coachTip: 'Sentiasa sahkan apa yang sudah lengkap dahulu sebelum meminta dokumen tambahan.',
      },
    ],
  },
];

export interface ShiftDebriefInput {
  passed: boolean;
  served: number;
  targetServed: number;
  minCounterEnergy: number;
  energyRequired: number;
  walkouts: number;
  walkoutsAllowed: number;
  avgWaitSeconds: number | null;
  calmWaitTarget: number;
  outcomes: readonly ShiftMomentOutcome[];
}

export function buildShiftDebrief(input: ShiftDebriefInput): ShiftDebriefItem[] {
  const items: ShiftDebriefItem[] = [];

  if (input.outcomes.length > 0) {
    const bestCount = input.outcomes.filter((o) => o.quality === 'best').length;
    if (bestCount === input.outcomes.length) {
      items.push({
        kind: 'good',
        title: `Respons empati cemerlang (${bestCount}/${input.outcomes.length})`,
        detail: 'Semua situasi HEARD, Curveball dan Branch Point ditangani dengan tenang serta berhemah.',
      });
    } else {
      const weakest = input.outcomes.find((o) => o.quality === 'poor') ?? input.outcomes.find((o) => o.quality === 'ok');
      if (weakest) {
        items.push({
          kind: 'tip',
          title: `Latihan ${weakest.technique}: ${weakest.title}`,
          detail: weakest.coachTip,
        });
      }
      if (bestCount > 0) {
        items.push({
          kind: 'good',
          title: `${bestCount} respons tepat dipilih`,
          detail: 'Pilihan empati berjaya menenangkan pelanggan dan menambah bonus kemahiran.',
        });
      }
    }
  } else {
    items.push({
      kind: 'tip',
      title: 'Kad keputusan tidak sempat dijawab',
      detail: 'Cuba jawab kad HEARD, Curveball & Branch Point semasa syif untuk tenangkan pelanggan dan raih bonus skor.',
    });
  }

  if (input.minCounterEnergy < input.energyRequired) {
    items.push({
      kind: 'tip',
      title: `Tenaga staf jatuh ke ${Math.round(input.minCounterEnergy)}%`,
      detail: `Tukar staf lebih awal sebelum menyentuh had ${input.energyRequired}% — staf yang berehat di meja akan pulih semula.`,
    });
  } else if (input.passed && input.minCounterEnergy >= input.energyRequired + 10) {
    items.push({
      kind: 'good',
      title: 'Pengurusan tenaga staf kemas',
      detail: `Tenaga terendah kekal pada ${Math.round(input.minCounterEnergy)}% — perkhidmatan di kaunter tidak pernah perlahan.`,
    });
  }

  if (input.walkouts === 0 && input.served >= input.targetServed) {
    items.push({
      kind: 'good',
      title: 'Sifar pelanggan beredar marah',
      detail: 'Gabungan giliran pantas dan keutamaan mesra mengekalkan suasana lobi yang tenang.',
    });
  } else if (input.walkouts > input.walkoutsAllowed) {
    items.push({
      kind: 'tip',
      title: `${input.walkouts} pelanggan beredar marah (had ${input.walkoutsAllowed})`,
      detail: 'Gunakan butang Utamakan sebelum bar kesabaran bertukar merah dan padankan kepakaran F/M/P staf.',
    });
  } else if (input.avgWaitSeconds !== null && input.avgWaitSeconds <= input.calmWaitTarget && items.length < 4) {
    items.push({
      kind: 'good',
      title: `Purata menunggu pantas (${Math.round(input.avgWaitSeconds)}s)`,
      detail: `Berjaya mengekalkan masa menunggu bawah sasaran ${input.calmWaitTarget}s.`,
    });
  }

  return items.slice(0, 4);
}
