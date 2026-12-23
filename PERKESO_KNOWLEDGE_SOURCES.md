# PERKESO Knowledge Sources — verification log

**Scope.** Provenance for every record in `app/src/community/knowledge.ts` (16 records, review date
`2026-12-23`). Every source below was fetched and read on **2026-12-23** during Milestone A.
This file is documentation only; the game reads `knowledge.ts` at runtime and never calls a network
endpoint (`source`/`supporting` fields are provenance strings, not fetch URLs).

## 1. Method

- Pages fetched from `perkeso.gov.my` with a desktop browser User-Agent (the site returns 403 to
  bare `curl`). PDFs fetched directly and read with `pdftotext`.
- Only the fields the official page states were confirmed: programme name, governing Act,
  commencement/effective date, scope. **No contribution rate, benefit amount, eligibility
  threshold or section number was added or "corrected" from memory.**
- Anything contradictory or unconfirmed stays `REQUIRES_DOMAIN_REVIEW` (see §4).

## 2. Official sources checked (2026-12-23)

| Source | URL | Result |
| --- | --- | --- |
| Skim Bencana Pekerjaan | `perkeso.gov.my/perkhidmatan-kami/perlindungan/skim-bencana-pekerjaan.html` | 200, matches Akta 4 (1969) |
| Skim Keilatan | `…/perlindungan/skim-keilatan.html` | 200 |
| Program Pengurusan Hilang Upaya | `…/perkhidmatan-kami/perubatan/program-pengurusan-hilang-upaya-perkeso.html` | 200 |
| Pekerjaan Sendiri (LINDUNG KENDIRI) | `…/perlindungan/pekerjaan-sendiri.html` | 200 — Akta 789; 1 Jun 2017; sektor diperluas 1 Jan 2020 |
| Suri Rumah (LINDUNG KASIH) | `…/perlindungan/suri-rumah.html` | 200 — Akta 838; berkuat kuasa 1 Disember 2022 |
| Pekerja Asing | `…/perlindungan/pekerja-asing.html` | 200 — Bencana Pekerjaan 1 Januari 2019; Keilatan 1 Julai 2024; LINDUNG 24 JAM (asing) |
| Pekerja Domestik | `…/perlindungan/pekerja-domestik.html` | 200 — 1 Jun 2021, Akta 4 + Akta 800 |
| Sistem Insurans Pekerjaan (LINDUNG KERJAYA) | `…/perlindungan/insurans-pekerjaan.html` | 200 — 1 Januari 2018 |
| Pendaftaran Majikan | `…/majikan-pekerja/pendaftaran-majikan.html` | 200 |
| Penguatkuasaan | `…/majikan-pekerja/penguatkuasaan.html` | 200 (Pemeriksaan majikan) |
| Skim Kemalangan Bukan Bencana Kerja (LINDUNG 24 JAM) | `perkeso.gov.my/skim-kemalangan-bukan-bencana-kerja-lindung-24-jam.html` | 200 — Akta 4, pindaan A1788 |
| Akta & Peraturan | `perkeso.gov.my/mengenai-kami/rujukan/akta-peraturan.html` | 200 — Akta 4 / 789 / 800 / 838 disenaraikan |
| FAQ LINDUNG 24 JAM v2.3 (JUN26) | `perkeso.gov.my/images/lindung/lindung-24-jam/FAQ_LINDUNG24Jam_v_2.3%20.pdf` | 200, 20 ms, dibaca |
| P.U. (B) 196/2026 — tarikh kuat kuasa | `perkeso.gov.my/images/akta/ACT%204/P.U.%28B%29/PUB_196_2026_-_PENETAPAN_TARIKH_PERMULAAN_KUAT_KUASA.pdf` | 200 — 1 Jun 2026; Fasa Pertama 1 Jun 2026 – 31 Mei 2028 |

## 3. Record status (16)

| id | Skim / modul | Asas | Effective (per sumber) | Status |
| --- | --- | --- | --- | --- |
| `pekerja` | LINDUNG PEKERJA · Skim Bencana Pekerjaan | Akta 4 | — | VERIFIED |
| `invalidity` | LINDUNG PEKERJA · Skim Keilatan | Akta 4 | — | VERIFIED |
| `survivors` | LINDUNG PEKERJA · Keluarga/penakat | Akta 4 | — | VERIFIED |
| `rehabilitation` | Pemulihan / Return to Work | Akta 4 | — | VERIFIED |
| `employer` | Majikan · Pendaftaran & caruman | Akta 4 · Akta 800 | — | VERIFIED |
| `kerjaya` | LINDUNG KERJAYA · SIP | Akta 800 | 2018-01-01 ✓ | VERIFIED |
| `kendiri` | LINDUNG KENDIRI · Pekerjaan sendiri | Akta 789 | 2017-06-01 ✓ | VERIFIED |
| `kendiri-sectors` | LINDUNG KENDIRI · Peluasan sektor | Akta 789 | 2020-01-01 ✓ | VERIFIED |
| `kasih` | LINDUNG KASIH · Suri rumah | Akta 838 | 2022-12-01 ✓ (1 Dis 2022) | VERIFIED |
| `lindung24` | LINDUNG 24 JAM · Kemalangan bukan bencana kerja | Akta 4 · A1788 | 2026-06-01 ✓ | VERIFIED |
| `skbbk-contribution` | LINDUNG 24 JAM · Peranan majikan & pekerja | Akta 4 · A1788 | 2026-06-01 ✓ | VERIFIED |
| `skbbk-local` | LINDUNG 24 JAM · Pekerja tempatan | Akta 4 · A1788 | — | **REQUIRES_DOMAIN_REVIEW** |
| `domestic` | Pekerja domestik | Akta 4 · Akta 800 | 2021-06-01 ✓ | VERIFIED |
| `foreign` | Pekerja asing · Bencana pekerjaan | Akta 4 | 2019-01-01 ✓ | VERIFIED |
| `foreign-invalidity` | Pekerja asing · Keilatan | Akta 4 | 2024-07-01 ✓ | VERIFIED |
| `skbbk-foreign` | LINDUNG 24 JAM · Pekerja asing | Akta 4 · A1788 | 2026-06-01 ✓ | VERIFIED |

## 4. Open item — `skbbk-local` (kekal flagged)

The official FAQ v2.3 (JUN26) contains conflicting dates for **local employees**:

- Act A1788 commencement: **1 Jun 2026**, and FAQ Q12 says June 2026 contributions were
  **mandatory** and non-refundable ("Semua CARUMAN BULAN JUN 2026 adalah MANDATORI mengikut
  undang-undang sebelum keputusan Kabinet bertarikh 8 Julai 2026").
- FAQ Q3 states LINDUNG 24 JAM is **mandatory for foreign workers and voluntary for local
  workers effective 8 Julai 2026**; local workers may opt out by **31 Ogos 2026**; new first-time
  contributors are mandatory (Q27).

Because these statements cross-reference a Cabinet decision that post-dates the commencement
gazette, the record stays `REQUIRES_DOMAIN_REVIEW` and its `effective` stays `null`.
**Decision needed from the project owner:** either supply an official circular that resolves the
local-worker transition, or keep the record flagged (current state is safe — the in-game text
tells staff to confirm status with PERKESO before promising anything).

## 5. Not claimed / deliberately absent

- No contribution percentages, benefit amounts, waiting periods, age caps, section numbers or
  fines were taken from FAQs or invented.
- No new programme was added — all 16 ids already existed before this review.
- Inspection content (Akta 4 vs Akta 800 checks) cites no statutory penalty amounts; the
  `penguatkuasaan` page confirms inspections exist but this game's inspection flow is an invented
  educational simulation and is labelled as such in-game.
