# Final Release Report — Protect the Community upgrade (Milestone A–G)

**Date:** 2026-12-23 · **Branch:** `feature/world-class-community-simulator` → pushed to `origin`
**Head at audit:** after `47eba7a` (+ this report's commit) · **Base master:** `51fe031` (live sites unchanged)

## 1. Verdict

**CONDITIONAL GO** — ready for owner review and a controlled merge to `master`, conditional on:

1. Owner approval to merge/publish (release gate, per directive).
2. Physical device validation on OPPO Reno 11 5G (currently `PHYSICAL_DEVICE_VALIDATION_PENDING`).
3. Host real-GPU benchmark (not possible in this sandbox; RTX 4080 device node absent).
4. Full 30-minute soak (only a 60-second soak was run here).
5. Decision on the flagged `skbbk-local` record (leave flagged or supply official circular).

No privacy, statutory-claim, runtime-network or AI-API violation was found.

## 2. What was delivered

| Deliverable | Status |
| --- | --- |
| `HEALTH_OF_PROJECT.md` | written |
| `PERKESO_KNOWLEDGE_SOURCES.md` | written (16 records checked against official pages/PDFs) |
| `GAME_DESIGN_V2.md` | written (design + implemented/pending map) |
| `MOBILE_QA_REPORT.md` | written (3 mobile viewports, emulation only) |
| `PERFORMANCE_REPORT.md` | written (SwiftShader baseline + 4 presets + change cost) |
| `FINAL_RELEASE_REPORT.md` | this file |

Code delivered on the branch: hub wired into the app (`hub.css`, dialog, title + help buttons,
field-trip travel, context recovery, 2D fallback), story data/FSM tests, campaign-unlock check,
permanent browser checks (`community_check.mjs`, `mobile_qa_check.mjs`), PROGRESS Steps 22–28.

## 3. Evidence matrix

| Requirement | Evidence | Result |
| --- | --- | --- |
| Unit tests | `npm test` | 133 passed / 23 files |
| Type check + production build | `npm run build` | pass |
| Asset integrity | `validate_assets.mjs` | 22 files, 0 errors, 141 pre-existing warnings |
| Quality presets | `quality_check.mjs` | `ok: true`, LOW/MEDIUM/HIGH/ULTRA rows verified |
| End-to-end 3D | `e2e_check.mjs` | `E2E_RESULT PASS`, 0 errors |
| UI panels/cast | `ui_check.mjs` | pass, 0 errors |
| Onboarding/help | `onboarding_check.mjs` | `ONBOARDING_RESULT PASS` |
| Living office rounds | `staff_rounds_check.mjs` | `STAFF_ROUNDS PASS` |
| Community hub + inspection + outreach + unlock | `community_check.mjs` | pass, 0 errors |
| Mobile viewports 320×568, 390×844, 568×320 | `mobile_qa_check.mjs` | 0 overflow, 44 px targets, 0 errors |
| Inspection workflow | browser + unit tests | pass (map → depart → meet; 8 premises) |
| Outreach workflow | browser day 16 | pass (routing stage 3 choices, 76/100) |
| Campaign progression | seeded Day 5 save → day 6 → saved 1/25 → Hari 7 | pass |
| Save/load | localStorage round-trip in browser + unit tests | pass (malformed/blocked storage degrades safely) |
| Runtime network audit | grep `src`, `index.html`, `dist` for fetch/XHR/WebSocket/EventSource/external hosts | **none found**; only official PERKESO source strings and the GitHub Pages URL constant |
| AI API audit | grep for openai/anthropic/gemini/deepseek/claude/chatgpt in `src`, `index.html`, `dist` | **none found**; dialogue is data + FSM |
| Short stability | 60 s SwiftShader soak | 0 errors, memory 24.2 MB (draw calls 326) |
| 30-min stability | not run | **pending** |
| Physical Reno 11 5G | not possible here | **`PHYSICAL_DEVICE_VALIDATION_PENDING`** |
| Real GPU benchmark | not possible here | **pending** |

## 4. Risks and honest limitations

- All browser numbers are headless Chromium + SwiftShader on this PC; no claim is made about
  phone or desktop GPU frame rates.
- The hub is a separate dialog UI; the 3D office keeps rendering underneath it. Performance
  impact measured only indirectly (bundle size +21.5 kB gzip; no per-frame work added).
- Rendering/visual contract untouched; the new visual surface is the hub dialog and inspection
  map illustration, both reviewed as screenshots at 390×844 and 1440×900.
- `docs/GRAPHICS_ARCHITECTURE.md` and `HANDOVER.md` predate the community modules and `deviceProfile`
  pacing; they remain accurate for the 3D remaster but not a full current map.
- One flagged knowledge record awaits domain review.

## 5. Release steps (once approved)

1. Owner reviews and approves merge of `feature/world-class-community-simulator` into `master`.
2. Run `npm test && npm run build` on `master`; workflow `.github/workflows/deploy-pages.yml`
   publishes to both public URLs and verifies the `game-revision` meta.
3. Re-enable nothing on ChatGPT Sites (per directive).
4. After deploy, run `community_check.mjs` / `mobile_qa_check.mjs` against the public URL with `APP_URL`.

## 6. Deployment record — 2026-12-23

- Merged `feature/world-class-community-simulator` into `master` (fast-forward) in both
  `kamkikorich/game-kaunter-service` (Pages source) and
  `kamkikorich/perkeso-keningau-office-simulator`; pushed at `9e42ed1`.
- GitHub Actions run `51228336413` (build → deploy → verify) completed **success**.
- `https://kamkikorich.github.io/game-kaunter-service/` serves
  `game-revision=9e42ed1a6fa443f9b1d94b7b614c11056ba35453`, assets `index-DUZyD7yx.js` /
  `index-C-RWEogm.css`.
- `APP_URL=https://kamkikorich.github.io/game-kaunter-service/ node scripts/community_check.mjs`
  passed with 0 errors: hub, 26 day buttons, 6 chapters, practice day 6 (100/100), day 11
  inspection travel, day 16 outreach routing (76/100), Day 5 unlock → Hari 7.
- The workflow verify step now checks only the GitHub Pages URL; ChatGPT Sites was not
  updated or re-enabled (still `51fe031`).
- Remaining conditions from §1 are unchanged: physical Reno 11 5G validation, host real-GPU
  benchmark, full 30-minute soak, decision on `skbbk-local`.


## 7. Post-release updates (same day, 2026-12-23)

After the first `master` release (`d7e72f7`), the following passed tests, were deployed to the same
GitHub Pages release and verified live (each push ran the build → test → deploy → verify workflow):

- **Hari Bertemu Pelanggan (HBP)**: first Thursday of each month; Pengurus Diana (morning) and
  Ketua Unit Penguatkuasaan Adrian (afternoon) take Kaunter 1 with a fairly rotated clerk.
- **Grades, units, fair counter rotation**: all 17 fictional staff show grade + unit; two sessions
  (pagi/petang), one officer + one clerk, least-served first, rotating daily leave, tired/ready/leave
  moods; ledger `perkeso-keningau.counter-rotation.v1`.
- **Staff profile labels above heads**: name · grade + position (jawatan) floating in 3D with
  decluttering; toggle renamed "Room & staff labels".
- **P0 clarity**: new-player Latihan button, next-goal strip, automatic 6-step tutorial on first
  intro shift, reason text for missed QMS visitors.
- **Had Sabar Staf**: stressed → breaking point → four human responses → supportive recovery;
  10-second card, timeout auto-relief, moods in counter cards; 5 unit tests + browser check.
- **Kisah Keningau journal**: 20 collectible story cards grouped in 5 protection pillars
  (`perkeso-keningau.journal.v1`); fixed the story-day mapping so all 20 stories are reachable;
  staff moments unlock at XP ≥ 80 or bond ≥ 2; 3D Kisah Keningau board lights panels with journal
  progress.
- **Offline PWA**: build-time `sw.js` (35 precached entries, ~17 MB) verified with an offline reload.
- **Juice + theme days**: end-of-shift near-miss next-step hint, reduced-motion pop, fictional
  theme days (Hari Pekerja, Kaamatan, Gawai, Merdeka, Hari Malaysia), weekly Community Mission strip.

**Current verification snapshot:** 151 Vitest tests / 28 files; build; `validate_assets`
(0 errors); `quality_check`; `e2e_check`; `ui_check`; `onboarding_check`; `staff_rounds_check`;
`community_check`; `rotation_check`; `staff_composure_check`; `journal_check`; `offline_check`;
`mobile_qa_check`; `shift_check`; `shift_tabs_check`. Live deployment verified on every push.
Still open and unchanged: physical Reno 11 5G validation (`PHYSICAL_DEVICE_VALIDATION_PENDING`),
host real-GPU benchmark, full 30-minute soak, `skbbk-local` review.
