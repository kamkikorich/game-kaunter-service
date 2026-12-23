import type { TicketCategory } from '../sim/queue/types';
import type { Unit } from './progression';

// Fictional conversations. A referral is a topic for discussion, never an eligibility decision.
export type Pair = readonly [string,string];
interface Story {
  name:string; unit:Unit; topic:string; title:Pair; line:Pair; need:Pair;
  act:Pair; rush:Pair; reply:Pair;
}
const story=(name:string,unit:Unit,topic:string,title:Pair,line:Pair,need:Pair,act:Pair,rush:Pair,reply:Pair):Story=>
  ({name,unit,topic,title,line,need,act,rush,reply});
export const cases = [
  story('Farah','admin','employer',['Dua fail serupa','Two similar files'],
    ['Dua fail ada tanda yang sama. Mana satu sudah disemak?','Both folders have the same mark. Which was checked?'],
    ['Jika tersalah susun, seorang lagi perlu datang semula.','A mix-up would mean another trip for someone.'],
    ['Padankan log bersama kerani sebelum serahan.','Match the log together before handover.'],
    ['Susun ikut tarikh terima sahaja.','Sort by arrival date alone.'],
    ['Kami jumpa rekod pendua sebelum pelanggan pulang.','We found a duplicate before the visitor left.']),
  story('Daniel','care','pekerja',['Bas terakhir','The last bus'],
    ['Beliau memegang tiket QMS. Bas terakhir hampir tiba.','They have a QMS ticket. The last bus is almost here.'],
    ['Orang di sebelah sudah menunggu lebih lama.','The person next to them has waited longer.'],
    ['Semak dokumen awal sambil kekalkan giliran.','Check papers early while keeping the queue order.'],
    ['Panggil beliau dahulu tanpa semak giliran.','Call them first without checking the queue.'],
    ['Dia tahu apa yang perlu disediakan. Giliran kekal adil.','They know what to prepare. The queue stayed fair.']),
  story('Hakim','jobs','kerjaya',['Dua kerusi kosong','Two empty seats'],
    ['Dua peserta tak datang ke bengkel kerja pagi tadi.','Two people missed our job workshop this morning.'],
    ['Mereka berkongsi kenderaan dari kampung.','They share a lift from their village.'],
    ['Bincang waktu sesuai sebelum jadualkan semula.','Agree a suitable time before rescheduling.'],
    ['Tempah masa yang sama esok.','Reserve the same time tomorrow.'],
    ['Kedua-duanya boleh hadir selepas tengah hari.','Both can make the afternoon session.']),
  story('Adrian','audit','employer',['Angka tak sepadan','A mismatch'],
    ['Jumlah dalam dua senarai majikan berbeza.','Two employer records show different totals.'],
    ['Satu senarai mungkin dari bulan lalu.','One list may be from last month.'],
    ['Minta tempoh yang sepadan dan catat perbezaan.','Request matching periods and log the difference.'],
    ['Gunakan senarai yang lebih panjang.','Use the longer list.'],
    ['Kami jumpa dua tempoh berbeza. Tiada kesimpulan terburu-buru.','Two different periods. We avoided a hasty conclusion.']),
  story('Diana','lead','domestic',['Suara di lobi','A voice in the lobby'],
    ['Pelanggan mahu membuat aduan kepada saya.','A visitor wants to make a complaint to me.'],
    ['Beliau takut didengari majikan yang turut hadir.','They are afraid their employer might overhear.'],
    ['Tawarkan ruang sulit dan rekodkan kebimbangan.','Offer privacy and record the concern.'],
    ['Bincang terus di lobi supaya cepat.','Keep the discussion in the lobby to save time.'],
    ['Beliau boleh bersuara tanpa rasa takut.','They could speak without fear.']),
  story('Lina','care','kasih',['Gerai di tamu','A stall at the tamu'],
    ['Saya jatuh semasa mengemas rumah. Jiran suruh saya ke sini.','I fell while cleaning at home. My neighbour sent me here.'],
    ['Saya suri rumah. Saya lupa bila perlindungan perlu diperbaharui.','I am a homemaker. I lost track of my renewal date.'],
    ['Bantu semak status dan pilihan pembaharuan.','Help check status and renewal options.'],
    ['Terus isi pendaftaran baharu.','Start a new registration immediately.'],
    ['Sekarang saya tahu apa yang perlu disemak dahulu.','Now I know what I need to check first.']),
  story('Jali','audit','kendiri',['Selepas musim tuaian','After the harvest'],
    ['Saya berkebun sendiri. Pendapatan saya ikut musim.','I farm on my own. My income is seasonal.'],
    ['Kawan saya berniaga di tamu. Bolehkah dia tanya juga?','My friend trades at the market. Can they ask too?'],
    ['Kenal pasti aktiviti setiap orang untuk semakan.','Ask about each person’s work for review.'],
    ['Samakan rekod kedua-duanya untuk jimat masa.','Combine both work profiles to save time.'],
    ['Saya akan bawa catatan kerja kami secara berasingan.','I will bring separate notes about our work.']),
  story('Mira','care','lindung24',['Selepas wisel tamat','After the final whistle'],
    ['Buku lali saya cedera sewaktu bermain bola.','I hurt my ankle playing football.'],
    ['Hari itu saya cuti. Ini perlawanan bersama keluarga.','It was my day off. We played as a family.'],
    ['Bezakan aktiviti peribadi dan tugas untuk rujukan.','Distinguish personal activity from duties for review.'],
    ['Catat sebagai tugasan kerana beliau pekerja.','Record it as work because she has a job.'],
    ['Saya boleh terangkan keadaan sebenar kepada pegawai.','I can explain the circumstances to the officer.']),
  story('Sani','jobs','kerjaya',['Pintu kedai ditutup','Shutters down'],
    ['Kedai kami tutup. Saya tak tahu mahu mula dari mana.','Our shop closed. I do not know where to start.'],
    ['Saya mahu kerja lagi, tapi cuma biasa dengan mesin jahit.','I want to work again. I only know sewing machines.'],
    ['Tawarkan semakan dan carian kerja melalui MYFutureJobs.','Offer a review and a MYFutureJobs job search.'],
    ['Serah senarai kerja tanpa tanya kemahiran.','Hand over job listings without asking about skills.'],
    ['Rupanya pengalaman menjahit boleh saya tulis dalam profil.','I can put my sewing experience on my profile.']),
  story('Wen','audit','employer',['Pekerja pertama','First employee'],
    ['Saya buka bengkel kecil bersama adik.','I opened a small workshop with my sister.'],
    ['Minggu ini kami ambil pekerja pertama. Apa perlu kami semak?','We hired our first worker this week. What should we check?'],
    ['Tunjuk rujukan pendaftaran dan caruman majikan.','Show the registration and contribution references.'],
    ['Berikan risalah carian kerja sahaja.','Give only a job search leaflet.'],
    ['Kami boleh mula semak rekod bengkel bersama.','We can start reviewing the workshop records together.']),
  story('Ayu','care','pekerja',['Lengan berbalut','An arm in a sling'],
    ['Saya cedera mengangkat kotak di stor.','I was hurt lifting a box at the warehouse.'],
    ['Saya sedang bekerja. Saya takut perlu ulang cerita ini lagi.','I was on duty. I dread having to tell this again.'],
    ['Dengan izin, ringkaskan kejadian untuk rujukan.','Ask permission to summarise what happened for review.'],
    ['Minta beliau ceritakan di hadapan barisan.','Ask for an account in front of the queue.'],
    ['Terima kasih kerana mendengar tanpa mendesak.','Thank you for listening without pushing me.']),
  story('Ben','care','invalidity',['Hari yang berat','A difficult day'],
    ['Sudah lama saya tidak mampu bekerja seperti dulu.','I have been unable to work as I used to for a long time.'],
    ['Saya bimbang jika tidak ada jalan untuk keluarga saya.','I worry there is no way forward for my family.'],
    ['Rujuk untuk penilaian tanpa menjanjikan keputusan.','Offer assessment without predicting a decision.'],
    ['Pilihkan jenis pencen sebelum penilaian.','Choose a pension before assessment.'],
    ['Saya akan bincang pilihan ini dengan keluarga.','I will discuss the options with my family.']),
  story('Rafi','care','kendiri',['Perjalanan pulang','The ride home'],
    ['Saya bawa penumpang melalui aplikasi.','I drive passengers through an app.'],
    ['Saya bekerja sendiri. Anak saya selalu menunggu saya pulang.','I am self-employed. My daughter always waits up for me.'],
    ['Semak pilihan ikut aktiviti e-hailing beliau.','Check options with his e-hailing work in mind.'],
    ['Anggap aplikasi sudah mengurus semuanya.','Assume the app has arranged everything.'],
    ['Saya akan semak status sendiri dan simpan rekod.','I will check my status and keep a record.']),
  story('Ana','admin','domestic',['Satu rumah, dua peranan','One home, two roles'],
    ['Saya menjaga rumah sebuah keluarga.','I look after a family’s home.'],
    ['Mereka menggaji saya. Saya mahu faham rekod pekerjaan saya.','They employ me. I want to understand my employment record.'],
    ['Semak hubungan pekerjaan secara sulit.','Review the employment relationship in private.'],
    ['Anggap beliau suri rumah tanpa bertanya.','Assume she is a homemaker without asking.'],
    ['Kini saya tahu soalan yang mahu saya ajukan.','Now I know what questions to ask.']),
  story('Noor','care','survivors',['Satu kerusi sunyi','An empty chair'],
    ['Sejak suami tiada, saya urus semuanya sendiri.','Since my husband passed away I handle everything alone.'],
    ['Saya belum bersedia cerita panjang. Boleh saya datang semula?','I am not ready to talk at length. Can I come back?'],
    ['Beri ruang dan tawarkan semakan susulan sulit.','Allow time and offer a private follow-up.'],
    ['Minta semua butiran di sini sekarang.','Ask for every detail here and now.'],
    ['Saya akan kembali bersama kakak apabila bersedia.','I will come back with my sister when ready.']),
  story('Ayu','care','rehabilitation',['Langkah seterusnya','The next step'],
    ['Lengan saya beransur pulih. Saya rindu bekerja.','My arm is healing. I miss work.'],
    ['Saya risau mengangkat barang berat semula.','I worry about lifting heavy things again.'],
    ['Tawarkan rujukan pemulihan dan Return to Work.','Offer rehabilitation and Return to Work information.'],
    ['Tetapkan tarikh kembali tanpa penilaian.','Set a return date without an assessment.'],
    ['Saya boleh bincang tugasan yang sesuai semasa semakan.','I can discuss suitable duties at the review.']),
  story('Sani','jobs','kerjaya',['Bengkel baharu','A new workshop'],
    ['Saya jumpa kerja yang perlukan kemahiran tambahan.','I found a job that needs one more skill.'],
    ['Saya mahu belajar, tapi saya jaga ibu waktu pagi.','I want to learn, but care for Mum in the morning.'],
    ['Semak pilihan latihan yang sesuai dengan masanya.','Explore training that fits his schedule.'],
    ['Tempah sesi pagi yang terawal.','Book the earliest morning session.'],
    ['Kali ini saya sendiri boleh pilih masa yang sesuai.','This time I can choose a suitable time.']),
  story('Wen','audit','foreign',['Pasukan baharu','A growing team'],
    ['Bengkel kami kini ada pekerja asing.','We now have a foreign worker at the workshop.'],
    ['Saya mahu semak rekodnya secara berasingan.','I want to review the records separately.'],
    ['Semak rujukan pekerja asing terkini bersama majikan.','Review current foreign worker references together.'],
    ['Salin butiran pekerja lain.','Copy another worker’s details.'],
    ['Kami akan semak satu demi satu bersama pekerja.','We will review the records with each worker.']),
  story('Lina','care','kasih',['Kembali ke tamu','Back to the tamu'],
    ['Jiran saya mahu dengar penerangan di sini.','My neighbour would like to hear about this here.'],
    ['Dia belum pasti mahu mendaftar dan malu bertanya.','She is unsure about registration and shy to ask.'],
    ['Tawarkan penerangan peribadi tanpa sebarang tekanan.','Offer a private explanation with no pressure.'],
    ['Minta keputusan di hadapan kumpulan.','Ask for a decision in front of the group.'],
    ['Dia mahu baca dahulu. Terima kasih kerana beri masa.','She wants to read first. Thank you for giving her time.']),
  story('Jali','lead','kendiri',['Pulang ke lembah','Home to the valley'],
    ['Hari ini kami datang bersama peniaga dan penghantar.','Today we came with traders and delivery riders.'],
    ['Masing-masing mahu tahu cara untuk membuat semakan sendiri.','Each wants to know how to check independently.'],
    ['Pecah kumpulan ikut aktiviti dan semak kefahaman.','Split by activity and check understanding.'],
    ['Kira bilangan risalah sebagai bukti kefahaman.','Count leaflets as proof of understanding.'],
    ['Kini setiap orang boleh terangkan langkah sendiri.','Now everyone can explain their own next step.']),
];
export const returnVisits:Record<number,number>={26:21,27:19,28:20,29:16,30:17};
export const inspectionDay=(day:number)=>day>=11&&day<=15||day===28;
export const atDay=(day:number)=>day>=6&&day<=10?cases[day-6]:day>=16&&day<=30?cases[day-11]:cases[0];
const byCategory={faedah:[10,11,14,5,7],majikan:[9,13,17],penguatkuasaan:[3,9,17]};
export function ticketStory(cat:TicketCategory,sequence:number,lang:'ms'|'en'){
  const pool=byCategory[cat];
  const c=cases[pool[sequence%pool.length]];
  return c.line[lang==='ms'?0:1];
}

export type Stage='listen'|'route'|'action'|'done';
export interface Dialogue {stage:Stage; score:number; heard:boolean; understood:boolean; corrected:boolean}
export const begin=():Dialogue=>({stage:'listen',score:0,heard:false,understood:false,corrected:false});
export function answer(d:Dialogue,stage:Stage,correct:boolean,internal=false):Dialogue {
  if(stage!==d.stage||stage==='done') return d;
  if(stage==='listen')return {...d,heard:correct,score:correct?25:0,stage:internal?'action':'route'};
  if(stage==='route')return {...d,understood:correct,score:d.score+(correct?30:0),stage:'action'};
  return {...d,stage:'done',corrected:correct,score:d.score+(correct?(internal?70:40):5)};
}
