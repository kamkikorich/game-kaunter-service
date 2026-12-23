// Short fictional staff moments unlocked through trust and experience in Protect the Community.
// All lines are synthetic training content for the game's 17 fictional staff.

export interface StaffMoment {
  readonly id: string;
  readonly ms: string;
  readonly en: string;
}

export const STAFF_MOMENTS: Readonly<Record<string, StaffMoment>> = {
  staff_diana: {
    id: 'staff_diana',
    ms: 'Diana menyimpan senarai kecil nama staf yang pernah dia bantu bangun semula selepas hari yang berat.',
    en: 'Diana keeps a small list of staff she has helped back on their feet after a hard day.',
  },
  staff_adrian: {
    id: 'staff_adrian',
    ms: 'Adrian percaya pemeriksaan yang baik bermula dengan mendengar sebelum bertanya.',
    en: 'Adrian believes a good inspection starts with listening before asking.',
  },
  staff_farhan: {
    id: 'staff_farhan',
    ms: 'Farhan membawa buku nota kecil untuk mencatat setiap janji susulan di lapangan.',
    en: 'Farhan carries a small notebook to record every follow-up promise made in the field.',
  },
  staff_johan: {
    id: 'staff_johan',
    ms: 'Johan suka menyusun fail mengikut cerita pemiliknya, bukan sekadar nombor.',
    en: 'Johan likes to sort files by the owner’s story, not just the number.',
  },
  staff_rizal: {
    id: 'staff_rizal',
    ms: 'Rizal hafal nama majikan kecil di Keningau yang selalu datang awal sebelum pejabat dibuka.',
    en: 'Rizal knows the small employers who always arrive before the office opens.',
  },
  staff_daniel: {
    id: 'staff_daniel',
    ms: 'Daniel menyimpan gambar pasukan pertama yang dia bimbing di kaunter.',
    en: 'Daniel keeps a photo of the first counter team he mentored.',
  },
  staff_melissa: {
    id: 'staff_melissa',
    ms: 'Melissa sentiasa ingat bahawa setiap nombor QMS ada nama dan cerita di belakangnya.',
    en: 'Melissa always remembers that every QMS number has a name and a story behind it.',
  },
  staff_nadia: {
    id: 'staff_nadia',
    ms: 'Nadia menulis nota terima kasih kecil untuk rakan sekaunter selepas syif yang sibuk.',
    en: 'Nadia writes small thank-you notes for counter partners after a busy shift.',
  },
  staff_amira: {
    id: 'staff_amira',
    ms: 'Amira suka mengemas meja sebelum syif supaya semua orang mula dengan tenang.',
    en: 'Amira tidies the desks before a shift so everyone starts calm.',
  },
  staff_farah: {
    id: 'staff_farah',
    ms: 'Farah tahu bila rakan sekaunter perlukan senyuman sebelum mula bercakap.',
    en: 'Farah knows when a counter partner needs a smile before anyone speaks.',
  },
  staff_azlan: {
    id: 'staff_azlan',
    ms: 'Azlan masih ingat nombor giliran yang pernah terlepas — dan belajar daripada itu.',
    en: 'Azlan still remembers a missed queue number — and learns from it.',
  },
  staff_natasha: {
    id: 'staff_natasha',
    ms: 'Natasha menyimpan senarai kursus yang pernah membantu pencari kerja kembali berdiri.',
    en: 'Natasha keeps a list of courses that helped job seekers find their footing again.',
  },
  staff_alicia: {
    id: 'staff_alicia',
    ms: 'Alicia percaya soalan pertama yang baik membuka jalan kepada cerita yang sebenar.',
    en: 'Alicia believes a good first question opens the way to the real story.',
  },
  staff_hakim: {
    id: 'staff_hakim',
    ms: 'Hakim mencatat kata-kata pelanggan yang paling bermakna dalam diari kerjanya.',
    en: 'Hakim writes the most meaningful guest words in his work diary.',
  },
  staff_linda: {
    id: 'staff_linda',
    ms: 'Linda yakin fail yang kemas menunjukkan hormat kepada masa orang lain.',
    en: 'Linda believes tidy files are a sign of respect for other people’s time.',
  },
  staff_marina: {
    id: 'staff_marina',
    ms: 'Marina memastikan kerusi menunggu sentiasa cukup untuk tetamu warga emas.',
    en: 'Marina makes sure there are always enough seats for older visitors.',
  },
  staff_rahman: {
    id: 'staff_rahman',
    ms: 'Rahman tahu waktu paling sesuai untuk menghidangkan kopi kepada pasukan.',
    en: 'Rahman knows the best moment to bring coffee to the team.',
  },
};

export interface StaffMomentProgress {
  xp: number;
  bonds: Record<string, number>;
}

/** Unlocked after enough shared work (XP) or after repeating duties with the same partner. */
export function staffMomentFor(id: string, worker: StaffMomentProgress): StaffMoment | null {
  const moment = STAFF_MOMENTS[id];
  if (!moment) return null;
  const bonded = Object.values(worker.bonds ?? {}).some((value) => value >= 2);
  return worker.xp >= 80 || bonded ? moment : null;
}
