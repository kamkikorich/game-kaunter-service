// A fictional matching puzzle. Records never determine liability or entitlement.
type Copy = readonly [ms: string, en: string];
type Premises = {
  name: string;
  location: readonly [number, number];
  workers: number;
  hint: Copy;
  owner: Copy;
  documents: readonly [Issue, Issue];
};
type Issue = 'same' | 'count' | 'batch';

export const premises: readonly Premises[] = [
  {
    name: 'Kedai Runcit Rimba', location: [53, 89], workers: 6, documents: ['count', 'same'],
    hint: ['Syif baharu bermula semalam.', 'A new shift started yesterday.'],
    owner: ['Adik saya baru masuk kerja. Namanya ada dalam salinan yang saya hantar?',
      'My sister just started work. Did I include her in the copy I sent?'],
  },
  {
    name: 'Restoran Dua Bukit', location: [146, 73], workers: 12, documents: ['same', 'batch'],
    hint: ['Dua versi fail dapur diterima.', 'Two versions of the kitchen file arrived.'],
    owner: ['Saya jaga dapur sejak ibu sakit. Saya takut tersalah hantar fail lama.',
      'I took over the kitchen when Mum fell ill. I may have sent an old file.'],
  },
  {
    name: 'Bengkel Awan', location: [265, 77], workers: 8, documents: ['same', 'same'],
    hint: ['Fail disalin selepas banjir.', 'Records were copied after a flood.'],
    owner: ['Air naik sampai ke laci. Kami salin semuanya semula. Ada yang tertinggal?',
      'The flood reached our drawers. We copied everything again. Did we miss anything?'],
  },
  {
    name: 'Kebun Tiga Musim', location: [356, 92], workers: 19, documents: ['batch', 'count'],
    hint: ['Senarai pemetik tiba lewat.', 'The harvest crew list arrived late.'],
    owner: ['Pemetik kami baru balik dari kebun. Sempatkah nama mereka dimasukkan?',
      'Our pickers just returned from the orchard. Did we get them on the list in time?'],
  },
  {
    name: 'Tapak Niaga Embun', location: [351, 183], workers: 4, documents: ['batch', 'same'],
    hint: ['Pengurus tapak bertukar.', 'The market has a new manager.'],
    owner: ['Pengurus lama tinggalkan dua sampul. Mana satu yang terkini?',
      'The old manager left two envelopes. Which one is current?'],
  },
  {
    name: 'Bina Lembah', location: [254, 199], workers: 27, documents: ['count', 'batch'],
    hint: ['Dua pasukan binaan bergabung.', 'Two construction crews merged.'],
    owner: ['Pasukan tapak sebelah kini dengan kami. Saya risau rekod mereka tercicir.',
      'The crew next door joined us. I’m worried their records were left behind.'],
  },
  {
    name: 'Hotel Bukit Biru', location: [139, 188], workers: 23, documents: ['same', 'count'],
    hint: ['Jadual malam berubah.', 'The night roster changed.'],
    owner: ['Staf malam tanya kenapa bilangan dalam fail berubah. Boleh kita semak?',
      'The night team asked why the headcount changed. Can we check?'],
  },
  {
    name: 'PKS Tenun Pagi', location: [44, 176], workers: 9, documents: ['same', 'same'],
    hint: ['Bengkel tenun beralih ke rekod digital.', 'The weaving studio switched to digital files.'],
    owner: ['Ini kali pertama nenek guna komputer di bengkel. Dia mahu kita semak bersama.',
      'Gran used the studio computer for the first time. She wants us to check together.'],
  },
];

export const acts = [4, 800] as const;
type Act = typeof acts[number];
export type Inspector = 'staff_farhan' | 'staff_johan';
export type InspectionState = {
  stage: 'map' | 'meet' | 'compare' | 'correct' | 'report' | 'chief' | 'manager' | 'done';
  site: number;
  staffId: Inspector;
  day: number;
  findings: Partial<Record<Act, boolean>>;
  mistakes: Act[];
  feedback?: 'rushed' | 'recheck' | 'assumed' | 'unverified';
  score: number;
};
export type InspectionAction =
  | { type: 'site'; site: number }
  | { type: 'staff'; staffId: Inspector }
  | { type: 'mark'; act: Act; match: boolean }
  | { type: 'depart' | 'listen' | 'rush' | 'check' | 'explain' | 'assume' | 'report' | 'review' | 'follow' | 'skip' };

export function beginInspection(day: number): InspectionState {
  if (!Number.isSafeInteger(day) || day < 1) day = 1;
  return {
    stage: 'map', site: (day - 1) % premises.length, staffId: 'staff_farhan',
    day, findings: {}, mistakes: [], score: 0,
  };
}

export function evidence(state: InspectionState, act: Act) {
  const site = premises[state.site];
  // Alternate which file gets a discrepancy so repeated visits still need reading.
  // The first shop remains a stable example for practice.
  const reversed = state.site !== 0 && (state.day + state.site) % 2 === 1;
  const issue = site.documents[(act === 4) !== reversed ? 0 : 1];
  const batch = (state.day * 17 + state.site * 7 + act) % 90 + 10;
  const payroll = { count: site.workers, batch: 'G' + batch };
  const copy = {
    count: site.workers - (issue === 'count' ? 1 : 0),
    batch: 'G' + (issue === 'batch' ? batch + 1 : batch),
  };
  return { payroll, copy, match: copy.count === payroll.count && copy.batch === payroll.batch };
}

// Rechecking always allows recovery. Only the first assessment of each file earns full credit.
export function inspect(state: InspectionState, action: InspectionAction): InspectionState {
  const advance = (stage: InspectionState['stage'], points = 0): InspectionState =>
    ({ ...state, stage, score: state.score + points, feedback: undefined });

  switch (state.stage) {
    case 'map':
      if (action.type === 'site' && premises[action.site]) return { ...state, site: action.site };
      if (action.type === 'staff') return { ...state, staffId: action.staffId };
      if (action.type === 'depart') return advance('meet');
      break;
    case 'meet':
      if (action.type === 'rush') return { ...state, feedback: 'rushed' };
      if (action.type === 'listen') return advance('compare', state.feedback ? 5 : 15);
      break;
    case 'compare': {
      if (action.type === 'mark') {
        return { ...state, findings: { ...state.findings, [action.act]: action.match } };
      }
      if (action.type !== 'check' || acts.some(a => state.findings[a] === undefined)) break;
      const wrong = acts.filter(a => evidence(state, a).match !== state.findings[a]);
      if (!wrong.length) return advance('correct', 50 - 15 * state.mistakes.length);
      const findings = { ...state.findings };
      for (const a of wrong) delete findings[a];
      return { ...state, findings, mistakes: [...new Set([...state.mistakes, ...wrong])], feedback: 'recheck' };
    }
    case 'correct':
      if (action.type === 'assume') return { ...state, feedback: 'assumed' };
      if (action.type === 'explain') return advance('report', state.feedback ? 5 : 20);
      break;
    case 'report':
      if (action.type === 'report') return advance('chief');
      break;
    case 'chief':
      if (action.type === 'review') return advance('manager');
      break;
    case 'manager':
      if (action.type === 'skip') return { ...state, feedback: 'unverified' };
      if (action.type === 'follow') return advance('done', state.feedback ? 5 : 15);
      break;
  }
  return state;
}
