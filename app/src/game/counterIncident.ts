import type { ShiftMoment, ShiftMomentOption } from './shiftMoments';

export type CounterIncident = 'papers' | 'threat' | 'fist';
type Choice = Pick<ShiftMomentOption, 'label' | 'toneTag' | 'feedback'>;
type Script = { title: string; prompt: string; tip: string; choices: Choice[] };

// Fictional situations and responses. A complaint alone never triggers a safety incident.
const scripts: Record<CounterIncident, Script> = {
  papers: {
    title: 'Kertas dibaling ke kaunter',
    prompt: '“Tiga kali saya datang! Nah, ambil semua borang ni!”',
    tip: 'Jeda urusan dan panggil bantuan sebelum mengemas dokumen.',
    choices: [
      { toneTag: 'Jeda urusan', label: 'Beri ruang dan panggil penyelia', feedback: 'Penyelia tiba. Petugas berundur dan pelanggan bertenang.' },
      { toneTag: 'Jaga jarak', label: 'Minta orang lain berundur', feedback: 'Laluan lapang. Rakan anda memanggil penyelia.' },
      { toneTag: 'Kejar masa', label: 'Terus desak dia isi borang', feedback: 'Dia makin marah dan mengangkat tangan.' },
    ],
  },
  threat: {
    title: 'Petugas diugut',
    prompt: '“Kalau kau tak selesaikan sekarang, siap kau lepas kerja!”',
    tip: 'Ambil serius ugutan terhadap petugas. Hentikan urusan dan hubungi keselamatan.',
    choices: [
      { toneTag: 'Lindungi staf', label: 'Jeda urusan dan panggil keselamatan', feedback: 'Bantuan tiba. Petugas selamat dan ugutan direkodkan.' },
      { toneTag: 'Beri ruang', label: 'Undurkan staf dan panggil penyelia', feedback: 'Staf selamat. Penyelia memanggil keselamatan.' },
      { toneTag: 'Sambung kerja', label: 'Abaikan ugutan dan terus berdebat', feedback: 'Suara makin tinggi. Dia mengepal tangan.' },
    ],
  },
  fist: {
    title: 'Dia cuba menumbuk petugas!',
    prompt: 'Petugas mengelak. Pelanggan masih mengangkat penumbuk.',
    tip: 'Dalam simulasi ini, utamakan amaran keselamatan dan jarakkan orang ramai.',
    choices: [
      { toneTag: 'Amaran', label: 'Panggil keselamatan dan berundur', feedback: 'Bantuan tiba. Tiada sesiapa cedera.' },
      { toneTag: 'Beri ruang', label: 'Jauhkan orang ramai dari kaunter', feedback: 'Pelanggan lain selamat. Staf mengaktifkan amaran.' },
      { toneTag: 'Tunggu', label: 'Tunggu dia reda sendiri', feedback: 'Rakan anda terpaksa mengaktifkan amaran.' },
    ],
  },
};

export function counterIncident(kind: CounterIncident, ticket: { id: string; number: string; counterId: string | null },
    start: number, now: number, seed: number): ShiftMoment {
  const script = scripts[kind];
  const urgent = kind === 'fist';
  const duration = Math.min(8, 70 - start);
  const options: ShiftMomentOption[] = script.choices.map((choice, i) => ({
    ...choice,
    id: (urgent ? 'alert_' : 'cb_') + ['best', 'ok', 'poor'][i],
    quality: i === 2 ? 'poor' : urgent || i === 1 ? 'ok' : 'best',
    patienceDelta: (urgent ? [8, 3, -6] : [18, 8, -10])[i],
    scoreDelta: (urgent ? [25, 10, 0] : [90, 25, -40])[i],
    coachTip: script.tip,
  }));
  const rotation = (seed + (urgent ? 1 : 0)) % 3;
  return {
    id: urgent ? 'm_alert' : 'm_curveball', kind: 'curveball', incident: kind, counterId: ticket.counterId,
    badge: 'Simulasi · K' + (ticket.counterId === 'counter_1' ? 1 : 2) + ' · ' + ticket.number,
    emotionTag: urgent ? '−40 · Bahaya' : 'Insiden', title: script.title, prompt: script.prompt,
    scope: 'all_waiting', ticketId: ticket.id, ticketNumber: ticket.number,
    triggerAt: start, durationSeconds: duration, remainingSeconds: start + duration - now,
    options: [...options.slice(rotation), ...options.slice(0, rotation)],
  };
}
