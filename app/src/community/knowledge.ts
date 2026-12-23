// Educational reference only. URLs are provenance, never runtime data endpoints.
type Text = Readonly<{ ms: string; en: string }>;
export interface KnowledgeRecord {
  readonly id: string;
  readonly name: Text;
  readonly description: Text;
  readonly law: string;
  readonly source: string;
  readonly supporting?: readonly string[];
  readonly reviewed: string;
  /** Start of the programme or extension discussed, never a claimant's start date. */
  readonly effective: string | null;
  readonly status: 'VERIFIED' | 'REQUIRES_DOMAIN_REVIEW';
}

const reviewed = '2026-12-23';
const services = 'https://www.perkeso.gov.my/perkhidmatan-kami/';
const protection = services + 'perlindungan/';
const employers = services + 'majikan-pekerja/';
const lawIndex = 'https://perkeso.gov.my/mengenai-kami/rujukan/akta-peraturan.html';
const injury = protection + 'skim-bencana-pekerjaan.html';
const invalidity = protection + 'skim-keilatan.html';
const selfEmployed = protection + 'pekerjaan-sendiri.html';
const foreign = protection + 'pekerja-asing.html';
const skbbk = 'https://perkeso.gov.my/skim-kemalangan-bukan-bencana-kerja-lindung-24-jam.html';
const faq = 'https://perkeso.gov.my/images/lindung/lindung-24-jam/FAQ_LINDUNG24Jam_v_2.3%20.pdf';
const commencement = 'https://perkeso.gov.my/images/akta/ACT%204/P.U.%28B%29/PUB_196_2026_-_PENETAPAN_TARIKH_PERMULAAN_KUAT_KUASA.pdf';
const act4 = 'Akta 4';
const act24h = 'Akta 4 · A1788';
const both = 'Akta 4 · Akta 800';

export const knowledge: readonly KnowledgeRecord[] = [
  {
    id: 'pekerja', law: act4, source: injury, reviewed, effective: null, status: 'VERIFIED',
    name: { ms: 'LINDUNG PEKERJA · Skim Bencana Pekerjaan', en: 'LINDUNG PEKERJA · Employment Injury Scheme' },
    description: {
      ms: 'Tanya apa yang berlaku dan kaitannya dengan tugas. Kemalangan semasa bekerja, perjalanan tertentu dan penyakit khidmat boleh dirujuk untuk semakan.',
      en: 'Ask what happened and how it relates to work. Work accidents, certain journeys and occupational diseases can be referred for review.',
    },
  },
  {
    id: 'invalidity', law: act4, source: invalidity, reviewed, effective: null, status: 'VERIFIED',
    name: { ms: 'LINDUNG PEKERJA · Skim Keilatan', en: 'LINDUNG PEKERJA · Invalidity Scheme' },
    description: {
      ms: 'Jika keuzuran berkekalan menjejaskan keupayaan mencari nafkah, rujuk penilaian keilatan. Tanya tentang Pencen Ilat atau Bantuan Ilat sekali bayar.',
      en: 'If a lasting condition affects the ability to earn a living, seek an invalidity assessment. Ask about the Invalidity Pension or the one-off Invalidity Grant.',
    },
  },
  {
    id: 'survivors', law: act4, source: invalidity, supporting: [injury], reviewed, effective: null, status: 'VERIFIED',
    name: { ms: 'LINDUNG PEKERJA · Keluarga yang kehilangan insan tersayang', en: 'LINDUNG PEKERJA · Bereaved families' },
    description: {
      ms: 'Beri keluarga masa. Jika kematian akibat bencana pekerjaan, semak Faedah Orang Tanggungan. Bagi kematian di luar pekerjaan, tanya tentang Pencen Penakat di bawah Skim Keilatan.',
      en: 'Give the family time. Ask about Dependants’ Benefit for a death due to employment injury. For a death unrelated to work, check the Invalidity Scheme’s Survivors’ Pension.',
    },
  },
  {
    id: 'rehabilitation', law: act4, source: services + 'perubatan/program-pengurusan-hilang-upaya-perkeso.html',
    supporting: [injury], reviewed, effective: null, status: 'VERIFIED',
    name: { ms: 'LINDUNG PEKERJA · Kembali bekerja', en: 'LINDUNG PEKERJA · Return to Work' },
    description: {
      ms: 'Tanya tugas yang sukar dilakukan selepas kecederaan. Bincangkan rujukan untuk pemulihan jasmani atau vokasional bagi membantu pekerja kembali berdikari dan bekerja.',
      en: 'Ask which tasks are difficult after the injury. Discuss referral for physical or vocational rehabilitation to help regain independence and return to work.',
    },
  },
  {
    id: 'employer', law: both, source: employers + 'pendaftaran-majikan.html',
    supporting: [employers + 'caruman.html', employers + 'penguatkuasaan.html'], reviewed, effective: null, status: 'VERIFIED',
    name: { ms: 'Majikan · Pendaftaran dan caruman', en: 'Employers · Registration and contributions' },
    description: {
      ms: 'Bantu majikan menyemak pendaftaran dan bayaran caruman bagi setiap pekerja. Semak rekod Akta 4 dan Akta 800 secara berasingan. Minta penjelasan jika ada perbezaan.',
      en: 'Help the employer check each worker’s registration and contributions. Review Act 4 and Act 800 records separately. Ask about any discrepancies.',
    },
  },
  {
    id: 'kerjaya', law: 'Akta 800', source: protection + 'insurans-pekerjaan.html', reviewed, effective: '2018-01-01', status: 'VERIFIED',
    name: { ms: 'LINDUNG KERJAYA · Sistem Insurans Pekerjaan', en: 'LINDUNG KERJAYA · Employment Insurance System' },
    description: {
      ms: 'Selepas kehilangan pekerjaan, semak bantuan mencari kerja dan sokongan pendapatan. Tawarkan rujukan MYFutureJobs untuk padanan kerja dan bincang latihan dengan pegawai pekerjaan.',
      en: 'After job loss, explore job search and income support. Offer a MYFutureJobs referral for job matching and discuss skills training with an employment officer.',
    },
  },
  {
    id: 'kendiri', law: 'Akta 789', source: selfEmployed, reviewed, effective: '2017-06-01', status: 'VERIFIED',
    name: { ms: 'LINDUNG KENDIRI · Pekerjaan sendiri', en: 'LINDUNG KENDIRI · Self-employment' },
    description: {
      ms: 'Skim ini bermula dengan pengangkutan penumpang termasuk e-hailing. Semak resit caruman dan kaitan kecederaan dengan pekerjaan sendiri. Tanggungan juga boleh bertanya tentang bantuan.',
      en: 'The scheme began with passenger transport, including e-hailing. Check the contribution receipt and how the injury relates to self-employment. Dependants can also ask about support.',
    },
  },
  {
    id: 'kendiri-sectors', law: 'Akta 789', source: selfEmployed, supporting: [lawIndex], reviewed, effective: '2020-01-01', status: 'VERIFIED',
    name: { ms: 'LINDUNG KENDIRI · Peluasan sektor', en: 'LINDUNG KENDIRI · Additional sectors' },
    description: {
      ms: 'Petani, pekebun, peniaga kecil dan penghantar makanan boleh bertanya tentang perlindungan. Untuk pekerja bebas, semak aktiviti sebenar seperti seni atau perkhidmatan profesional.',
      en: 'Farmers, growers, small traders and food couriers can ask about protection. For freelancers, check the actual activity, such as arts or professional services.',
    },
  },
  {
    id: 'kasih', law: 'Akta 838', source: protection + 'suri-rumah.html',
    supporting: ['https://perkeso.gov.my/en/our-services/protection/housewife.html'], reviewed, effective: '2022-12-01', status: 'VERIFIED',
    name: { ms: 'LINDUNG KASIH · Keselamatan sosial suri rumah', en: 'LINDUNG KASIH · Housewives’ social security' },
    description: {
      ms: 'Terangkan bencana domestik dan keilatan kepada suri rumah. Bincangkan rawatan bagi kecederaan atau Elaun Keuzuran bagi keilatan. Semak tarikh tamat sebelum memperbaharui perlindungan.',
      en: 'Discuss domestic injuries and invalidity with the homemaker. Ask about treatment for injuries or the Morbid Allowance for invalidity. Check the end date before renewing coverage.',
    },
  },
  {
    id: 'lindung24', law: act24h, source: skbbk, supporting: [commencement, faq, injury], reviewed, effective: '2026-06-01', status: 'VERIFIED',
    name: { ms: 'LINDUNG 24 JAM · Kemalangan bukan bencana kerja', en: 'LINDUNG 24 JAM · Non-employment injury' },
    description: {
      ms: 'Semak kaitan dengan kerja, termasuk perjalanan. Untuk kemalangan peribadi, semak perlindungan SKBBK dan pengecualian. Faedah boleh merangkumi rawatan, hilang upaya dan pemulihan.',
      en: 'Check links to work, including journeys. For a personal accident, check SKBBK coverage and exclusions. Benefits may include treatment, disablement support and rehabilitation.',
    },
  },
  {
    id: 'skbbk-contribution', law: act24h, source: skbbk, supporting: [faq, commencement], reviewed, effective: '2026-06-01', status: 'VERIFIED',
    name: { ms: 'LINDUNG 24 JAM · Peranan majikan dan pekerja', en: 'LINDUNG 24 JAM · Employer and employee roles' },
    description: {
      ms: 'Bagi caruman SKBBK yang perlu dibayar, pekerja menanggung caruman dan majikan membayarnya bagi pihak pekerja. Semak rekod jika terdapat percanggahan.',
      en: 'Where an SKBBK contribution is due, the employee bears the cost and the employer remits it on their behalf. Check the records if they differ.',
    },
  },
  {
    id: 'skbbk-local', law: act24h, source: skbbk,
    supporting: [faq, 'https://www.perkeso.gov.my/images/borang/lindung24jam/SoalanLazimLindung24Jam.pdf'],
    reviewed, effective: null, status: 'REQUIRES_DOMAIN_REVIEW',
    name: { ms: 'LINDUNG 24 JAM · Pekerja tempatan', en: 'LINDUNG 24 JAM · Local employees' },
    description: {
      ms: 'Panduan peralihan 2026 membezakan pekerja sedia ada dengan pekerja baharu. Semak tarikh mula kerja dan rekod pilihan terdahulu dengan PERKESO sebelum mengesahkan status.',
      en: 'The 2026 transition guidance distinguishes existing and new employees. Check the employment start date and any previous election with PERKESO before confirming status.',
    },
  },
  {
    id: 'domestic', law: both, source: protection + 'pekerja-domestik.html', supporting: [foreign], reviewed, effective: '2021-06-01', status: 'VERIFIED',
    name: { ms: 'Pekerja domestik · Perlindungan pekerja', en: 'Domestic employees · Worker protection' },
    description: {
      ms: 'Untuk pekerja yang digaji oleh isi rumah, semak pendaftaran dan caruman bersama majikan. Jadual PERKESO mengecualikan pekerja domestik asing daripada Sistem Insurans Pekerjaan.',
      en: 'For employees hired by a household, check registration and contributions with the employer. PERKESO’s table excludes foreign domestic employees from the Employment Insurance System.',
    },
  },
  {
    id: 'foreign', law: act4, source: foreign, reviewed, effective: '2019-01-01', status: 'VERIFIED',
    name: { ms: 'Pekerja asing · Bencana pekerjaan', en: 'Foreign employees · Employment injury' },
    description: {
      ms: 'Bagi pekerja asing, semak pasport, pas kerja dan pendaftaran. Bincangkan kemalangan berkaitan tugas atau penyakit khidmat di bawah Skim Bencana Pekerjaan.',
      en: 'For a foreign employee, check passport, work pass and registration. Discuss work-related accidents or occupational diseases under the Employment Injury Scheme.',
    },
  },
  {
    id: 'foreign-invalidity', law: act4, source: foreign, reviewed, effective: '2024-07-01', status: 'VERIFIED',
    name: { ms: 'Pekerja asing · Keilatan', en: 'Foreign employees · Invalidity' },
    description: {
      ms: 'Perlindungan keilatan turut diperluas kepada pekerja asing. Jika keuzuran berpanjangan menjejaskan mata pencarian, bantu dapatkan semakan PERKESO.',
      en: 'Invalidity protection was extended to foreign employees. If a lasting condition affects their livelihood, help them seek a PERKESO review.',
    },
  },
  {
    id: 'skbbk-foreign', law: act24h, source: foreign, supporting: [skbbk, faq, commencement], reviewed, effective: '2026-06-01', status: 'VERIFIED',
    name: { ms: 'LINDUNG 24 JAM · Pekerja asing', en: 'LINDUNG 24 JAM · Foreign employees' },
    description: {
      ms: 'PERKESO menetapkan caruman SKBBK wajib bagi pekerja asing yang tertakluk kepada skim ini. Semak pas kerja dan keadaan kemalangan sebelum merujuk kes.',
      en: 'PERKESO requires SKBBK contributions for foreign employees subject to the scheme. Check the work pass and circumstances of the accident before referral.',
    },
  },
];
