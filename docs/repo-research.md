# Riset Repo — permainan giliran/kaunter dengan kesabaran pelanggan

Kata kunci: `queue management game`, `customer service simulator game`, `diner dash`, `overcooked`, `theme hospital`, `papers please`, `cafe/shop tycoon godot/unity/js`, `queue ticket display system`, `three.js simulation game`, `phaser tycoon`
Tarikh: 2026-12-20

| # | Repo | ★ | Push | Lesen | Idea diambil | Ditolak / sebab |
| ---: | --- | ---: | --- | --- | --- | --- |
| 1 | CorsixTH/CorsixTH (clone Theme Hospital) | 4783 | 2026-12-19 | MIT-ish | Rujukan utama: `fatigue` 0..1 naik semasa bekerja, pulih semasa rehat; `setMood('tired')` — **ikon mood terapung di atas kepala**; pesakit `fed_up` → `goHome` (walkout); `patient_happiness` direkod untuk skor hujung; ambang polisi rehat | Kesihatan/maut/penyakit — tiada dalam konteks pejabat awam; sistem keperluan (thirst/toilet) berlebihan untuk syif 2 minit |
| 2 | jenyu7/MottSt (restaurant Diner-Dash-like) | 1 | 2017-07-02 | tiada lesen | Mood pelanggan **menurun semasa menunggu**; pelanggan yang marah keluar; **tip/ganjaran sepadan mood** — khidmat cepat = ganjaran lebih; had 5 walkout = tamat permainan | Drag-and-drop pelanggan bukan corak permainan kita (pemain tidak mengawal pelanggan secara langsung) |
| 3 | moizahmed97/Diner-Dash-Like-Game | 5 | 2020-02-22 | tiada lesen | Setiap pelanggan ada **jangkaan masa**; marah dan keluar jika terlepas → **mata ditolak**; leaderboard skor | Java Swing; tiada struktur berulang — hanya corak skor diambil |
| 4 | daltonbr/Undercooked (Overcooked fan-made) | 164 | 2026-09-19 | tiada lesen nyata | Tekanan masa sebagai pendorong cabaran; visual order/pesanan jelas di atas pelanggan | Tiada mekanik patience tersendiri ditemui dalam kod; fokus memasak bukan kaunter |
| 5 | Gab2006/Papers-Please3ds | 74 | 2026-11-11 | tiada lesen | Struktur hari/syif dengan **ringkasan akhir per hari**; eskalasi peraturan berperingkat | Semakan dokumen/keputusan adjudikasi — **dilarang dalam projek ini** (tiada logik berkanun); hanya struktur syif diambil |
| 6 | duonghieu7104/StackQueue-Burger-Game-Godot | 2 | 2025-11-01 | tiada lesen | Visualisasi struktur giliran FIFO secara eksplisit — pemain nampak siapa depan/belakang | Edukasi struktur data; bukan pengurusan perkhidmatan sebenar |
| 7 | anter-vip/queue-sim | 0 | 2026-10-24 | tiada lesen | Simulasi kaunter perkhidmatan M/M/c bersepadu — mengesahkan model domain kita sudah betul secara akademik | Penyelidikan operasi, bukan permainan; tiada interaksi pemain |
| 8 | Gamez0/lemonade-tycoon | 6 | 2026-12-06 | MIT-ish | Maklum balas kepuasan pelanggan yang mudah dibaca (senyum/marah berulang) | Ekonomi harga/jualan tidak relevan |
| 9 | vhmns14/Juragan-Warteg | 1 | 2026-10-19 | tiada lesen | Tema perkhidmatan Asia Tenggara yang mesra dan bermaruah — nada visual yang sesuai | Pixel-art 2D; tiada mekanik boleh pinjam langsung |
| 10 | matthew-kissinger/sds (three.js sheep herding) | 12 | 2026-12-18 | tiada lesen | Corak prestasi three.js untuk banyak pelakon bergerak dalam browser | Genra berbeza; hanya rujukan teknikal rendering |

Nota kejujuran: landscape GitHub untuk genre "pengurusan kaunter + kesabaran pelanggan" sangat nipis — kebanyakan repo kecil/tidak aktif. CorsixTH ialah satu-satunya rujukan besar yang hidup; corak utamanya disahkan dengan membaca kod sebenar (`staff.lua`, `patient.lua`), bukan deskripsi.

## Keputusan (diambil daripada kajian)

1. **Model kesabaran**: setiap pelanggan ada `patience` 0–100 yang menyusut semasa `waiting` sahaja (bukan semasa dilayan — echo CorsixTH/Diner Dash). Pada 0 → walkout marah (tidak dikira selesai, mata ditolak). Kadar drain rawak per pelanggan (deterministik melalui seed) supaya watak terasa berbeza.
2. **Ikon mood terapung di dunia 3D** (bukan hanya panel) — chip kecil di atas pelanggan resah/marah, warna kuning→merah, kerana CorsixTH membuktikan pemain membaca keadaan melalui ikon atas kepala, bukan jadual.
3. **Nombor tiket sebagai identiti**: pemain mengenali pelanggan melalui nombor (A-003) yang sama dalam dunia 3D, senarai giliran dan mesej peristiwa — menjawab keperluan "pemain tahu ada pelanggan sedang marah".
4. **Ganjaran berasaskan mood**: mata per pelanggan selesai diskala mengikut baki kesabaran semasa dipanggil (khidmat pantas = pelanggan gembira = mata lebih); walkout menolak mata — echo tip Diner Dash tanpa ekonomi wang.
5. **Pemain tidak melayan pelanggan secara langsung** — corak agensi kekal "penyelaras lantai": pertukaran staf + keutamaan mesra (tarik pelanggan marah ke hadapan giliran, dengan baki terhad). Ini membezakan permainan daripada Diner Dash dan kekal setia pada peranan koordinator.
6. **Sengaja tidak diikut**: sebarang mekanik adjudikasi/dokumen ala Papers Please (dilarang oleh peraturan projek — tiada keputusan berkanun), keperluan fizikal (thirst/toilet), dan kematian/mudarat.
