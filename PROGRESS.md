# Progress — Phase 0 foundation

- **Status date:** 2026-12-20
- **Phase:** 0 (foundation) — delivered; post-handover follow-up delivered onboarding + a minimal Shift game preview; full Phase 1 not started
- **Repository:** `/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/perkeso-keningau-office-simulator`
- **Headline:** The office, 21 rigged characters, six animation clips, navigation, queue prototype, browser app, tests, performance baselines, renders and required documentation are in place. A follow-up pass now adds first-run onboarding/help and a playable two-minute **Shift Challenge** mini-game. The only Phase 0 item that could not be fully completed is direct RTX 4080 measurement inside this sandbox (GPU device nodes are unavailable); a host rerun procedure is documented.

---

## 2026-12-29 — Readable shift instructions and smoother edges

- Replaced the light theme overrides that gave answer text and button backgrounds nearly identical colours. The navy menu and HUD frame solid ivory instruction cards. The instruction banner now yields to active decisions.
- Checked the tutorial, banner and first customer decision in Chromium at 1366×768, 390×844, 844×390 and 320×568. The narrowest portrait now fits all three answers. [Screenshots and contrast measurements](docs/visual-reference/readability/README.md)
- Raised adaptive resolution limits, enabled antialiasing on standard phones and softened light transitions on the character materials. Budget and software profiles retain the low-cost path. No GLBs changed.
- Passed 154 unit tests, production build, onboarding, shift, tabs, records, staff composure, incident response, mobile layout and all four renderer preset checks.

## 2026-12-29 — Distinct character designs

- Recast the 17 staff and four guest prototypes with individually authored facial proportions, a broader range of hair silhouettes, selected glasses and more varied clothing.
- Added a dedicated player coordinator model. Cast and file review now use lightweight portraits rendered from the corresponding in-game models.
- Compared the previous GLBs with the re-exports and retained their original node order, six clips and animation channels. The 22 compressed character models total 13.21 MB. [Staff comparison](docs/visual-reference/cast-variety/staff-before-after.webp)
- The 180-second queue replay, touch file handoff, all four quality presets and the 152-test suite passed. The High Busy sample at 1440×900 reported 28.44 fps and 50 ms p95 on the AMD integrated GPU. The 22 portraits add 59.9 kB.

## 2026-12-29 — Staff ID lanyard fit

- Fixed the strap that crossed the Shift coordinator's cheek. The staff lanyards now start at each rig's collar and follow the clothing. The ID cards sit on the chest.
- Re-exported all 17 staff sources and optimized GLBs. Compared their node order, skin joints, six clips and animation channels with the preceding release. In the browser, all 17 staff and the coordinator clone passed the head-clearance check in six animation clips.
- Verified the original Shift scene and inspected front and side close-ups, walking, seated work and service poses. All 22 GLBs validated with zero errors. [Before](docs/visual-reference/badge-fit/coordinator-before.webp) · [After](docs/visual-reference/badge-fit/coordinator-after.webp)

## 2026-12-29 — Office visual polish

- Refocused the entrance and counter cameras, preserved the navy-and-cream contrast of the printed signs, and capped foreground ticket chips so the counters remain visible.
- Shortened daylight shadows and added floor contact and warm bounce anchored to the public furniture. Added shared wood and terrazzo roughness maps on Medium through Ultra and normal maps on High and Ultra.
- Added brief, world-space feedback when the player routes a guest, assists a guest or delivers a file. Reduced-motion mode suppresses the burst and chip bobbing.
- Compared a populated Busy queue and a running Shift at matching simulation times. The High counter benchmark averaged 38.0 ms before and 37.5 ms after on the AMD integrated GPU. See [benchmark and visual evidence](docs/BENCHMARK.md#10-office-visual-polish-2026-12-29).

## 1. Deliverables checklist

- [x] Project documentation: `AGENTS.md`, `PRD.md`, `HANDOVER.md`, `PROGRESS.md`, `GAME_DESIGN.md`, `OFFICE_LAYOUT.md`, `CHARACTERS.md`, `CUSTOMER_SCENARIOS.md`, `WORKFLOW.md`, `TECH_STACK.md`, plus `README.md`, `docs/SHIFT_GAME.md`, `docs/RESEARCH.md`, `docs/PERFORMANCE.md`, `docs/ASSET_LICENSES.md`, `docs/EVIDENCE.md`, `THIRD_PARTY_NOTICES.md`.
- [x] Repository structure: `references/`, `docs/`, `assets/{source,gltf}`, `tools/{blender,textures}`, `app/`, `scripts/`, `renders/`.
- [x] Original 3D office environment built and exported: 24 × 18 × 3.3 m, 18 GLB nodes, 395,872 tris, 19.9 MB; editable `.blend` and generator scripts.
- [x] Reusable 17 staff + 4 customer prototypes: 21 rigged GLBs, unique staff badges, 6 animation clips each; validation 0 errors.
- [x] Animation foundations: procedural clips, runtime animator with crossfades, storyboard evidence.
- [x] Navigation foundations: 0.2 m grid, A* + smoothing, public nav plan, seat/kiosk/counter/exit integration, tests.
- [x] Isolated queue prototype: pure domain, deterministic scenarios, staffing invariant, snapshot/events, 3D actors, UI.
- [x] Post-handover onboarding, in-app help and playable Shift Challenge mini-game; Steps 3–4 add a whole-shift minimum-energy rule, three difficulty presets and locally saved best records (see §8).
- [x] Blender / Three.js / WebGL / WebGPU evaluation: decisions and sources in `TECH_STACK.md` + `docs/RESEARCH.md`.
- [ ] **RTX 4080 performance numbers measured on the GPU** — blocked in sandbox; baseline CPU/software numbers + host rerun instructions delivered; see `docs/PERFORMANCE.md`.
- [x] Screenshots and visible evidence: 10 Blender environment renders, cast boards, animation storyboard, browser screenshots (final set: 18 numbered images plus a raw scene, including onboarding, help and Shift gameplay).
- [x] Detailed technical handover.

---

## 2. Verification evidence

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `cd app && npx tsc --noEmit` | pass |
| Unit tests | `cd app && npm test` | 5 files, 38 tests pass (queue, nav, roster, shift, shift records) |
| Production build | `cd app && npm run build` | pass (JS ~1,001 kB / gzip ~298 kB; CSS ~39.4 kB / gzip ~11.6 kB) |
| glTF validation | `cd app && node scripts/validate_assets.mjs` | 22 GLBs, 0 errors, 164 warnings (all `NODE_SKINNED_MESH_NON_ROOT`) |
| E2E browser workflow | `node app/scripts/e2e_check.mjs` | PASS: 17 staff actors, busy scenario over 180 s; 10 completed, 22 guest actors; every simulated seat/lane/counter matched actor position/clip; 0 errors |
| UI controls | `node app/scripts/ui_check.mjs` | PASS: tabs, scenario, pause, speed, +5 s, reset, views, labels, cutaway, quality, cast, Esc; 0 errors |
| Onboarding & help | `node app/scripts/onboarding_check.mjs` | PASS: welcome card, primary Shift CTA, focus trap, Escape, help button and `?` shortcut |
| Shift gameplay | `node app/scripts/shift_check.mjs` | PASS: start, pause, real UI rotation, debug-stepped finish, replay, main-loop 4× finish at 120 s, plus Latihan/Piawai/Puncak switching and the live minimum-energy tile |
| Shift best records | `node app/scripts/shift_records_check.mjs` | PASS: local record saved after a passed Latihan run, survives reload, is per-difficulty, and is not created by a failed Puncak run |
| Shift/Queue/Cast interplay | `node app/scripts/shift_tabs_check.mjs` | PASS: live relief names, roster locations, scenario switching, direct `?tab=shift&difficulty=peak` |
| Web benchmark | `node app/scripts/benchmark.mjs` | Lite 1440×900 1.09 fps; Balanced 0.89 fps; High 0.91 fps; Lite 1280×720 1.62 fps (SwiftShader; not RTX data) |
| Blender final renders | `./scripts/render_environment_set.sh` | 10 stills, Cycles CPU; timings recorded (see `renders/bench/blender_cpu_renders.jsonl`) |
| Character evidence | `./scripts/render_character_evidence.sh` | 21 cards, staff board, customer board, storyboard (rendered 22:14; Rahman card refreshed after songkok removal) |

**Validator warning interpretation:** all 164 warnings are the expected `NODE_SKINNED_MESH_NON_ROOT` notice for skinned meshes parented under an armature (normal Blender glTF structure). Environment GLB has 0 warnings.

---

## 3. Metrics snapshot

| Item | Value |
| --- | --- |
| Interior | 24 × 18 × 3.3 m, 432 m² |
| Counters | 2 (Queue demo: Daniel officer / Farah clerk; Shift can rotate among 9 officer + 6 clerk relief candidates); 16 pod desks + 1 manager desk |
| Shift Challenge | 2 min; presets Latihan (8 guests, whole-shift min ≥30%, 3 rotations), Piawai (9, ≥35%, 3), Puncak (10, ≥40%, 2); 3 stars; local best record per preset; 9 officer + 6 clerk candidates |
| Waiting seats / queue places / overflow | 16 / 3 / 4 |
| Staff prototypes | 17 (9F/8M), avg 22,602 tris, 30.29 MB total |
| Customer prototypes | 4, avg 21,640 tris, 7.03 MB total |
| All character GLBs | 37.33 MB, avg 1.78 MB, 470,794 tris total, 6 clips each |
| Environment GLB | 19.91 MB, 395,872 tris, 18 mesh nodes, 107 materials, 42 images |
| Busy scenario peak observed in e2e run | 24 active tickets around 170 s; 16 seated + 3 lane + overflow at peak |
| Software WebGL (Lite, 1440×900) | 1.09 fps, avg 922 ms/frame, 541 draw calls, 942k tris, load 7.0 s |
| Software WebGL (Balanced, 1440×900) | 0.89 fps, 1055 draw calls (shadow pass), 1.85M tris, load 9.0 s |
| Software WebGL (High, 1440×900) | 0.91 fps, 1055 draw calls, 1.85M tris |
| Software WebGL (Lite, 1280×720) | 1.62 fps, avg 617 ms/frame |
| GPU (RTX 4080) | **Not measurable inside the sandbox**; host protocol available |
| Blender final stills | 1600×900, 44–52 samples, Cycles CPU (times vary 25–106 s incl. GLB import) |

---

## 4. Decisions taken in Phase 0

| Decision | Rationale | Record |
| --- | --- | --- |
| Static Three.js + Vite + TypeScript client, no backend | Fast, local, auditable; no personal data or production systems needed | PRD, TECH_STACK |
| WebGL2 WebGLRenderer; WebGPU deferred | GPU unavailable for benchmarking; WebGL path mature/testable | TECH_STACK, RESEARCH |
| Custom deterministic nav grid for public zone | Simple, testable; public layout is flat/static; Recast planned for Phase 1 | TECH_STACK, OFFICE_LAYOUT |
| MPFB/MakeHuman CC0 characters + procedural clips | Rigged adults in office attire; clean licence; reproducible | CHARACTERS, RESEARCH |
| Queue domain isolated from rendering | Deterministic tests, reusable simulation, clean separation | CUSTOMER_SCENARIOS |
| Right-hand glass console with left-shifted camera framing | Keeps UI legible without hiding the office focal points | main.ts/cameraViews, AGENTS notes |
| Staff lifts/offsets for readability | Seated staff hidden behind counters/monitors otherwise | AGENTS gotchas, OFFICE_LAYOUT |
| Scene labels limited to 5 public labels + 5 top-view room labels | Avoided label clutter over foreground objects | main.ts labels |
| Environment: remove free-standing welcome lectern | Blocked kiosk camera; welcome floor decal retains message | office_public.py |
| Use AgX tone mapping in Three.js | Closer to Blender's AgX look, avoids blown highlights | OfficeScene.ts → README/HANDOVER |

---

## 5. Known defects and honest limitations

### Environment/rendering
- No `/dev/nvidia*`; all Blender renders are Cycles CPU and all browser results are SwiftShader. No RTX 4080 numbers were measured.
- WebGL HDR/tonemapping differs from Cycles; browser images look flatter than final Blender renders. Characters at counters are small and partly hidden by monitors (lifted in app for readability).
- Front facade, low-poly outdoor trees/hills and sky are simple. Some low-poly plants/trees are repeated; exterior view is not a hero render.
- `scripts/render_environment_set.sh` hung once on the exterior step of the background job (no active Blender process; three renders remained). It was resumed with `SKIP_EXISTING=1`; if a background job appears stalled again, inspect logs and rerun skipped views. The root cause was not diagnosed.
- Glass uses simple alpha blending; sorting artifacts may appear at some angles (not observed in key views).

### Characters/animation
- Semi-realistic, generic faces; no facial expressions, blinking, lip-sync or hijab/glasses/older/wheelchair prototypes yet. Hair of women covers one eye for some staff.
- Clothes use MPFB suit/shirt meshes recoloured; badges flatten via planar projection. Customer outfits are clean office-casual blazer/shirt sets because the CC0 T-shirt source textures contained a stock chest graphic; the experimental T-shirt textures were removed.
- Seated staff/customers are lifted slightly to clear counters or sit low within chair backs; side views may show slight floating.
- Walking foot-sliding; no sit/stand transitions; all clips loop procedurally.

### Queue/actors
- Visitor animation uses real-time walking. At 4× simulation speed, visual actors can lag behind simulation state; pause/step and settle helpers are used for screenshots.
- No visitor abandonment, appointments, skips/no-shows, priorities, role restrictions, or capacity-overflow policy beyond holding guests at kiosk check-in.
- Guests at kiosks may queue at a holding point; kiosk stand reservation is visual-only and not in the simulation domain.
- Only the fixed public-zone nav grid; staff/back-of-house navigation absent; seat approach/slide is scripted.

### App/UI
- The Shift mini-game now has objectives/result feedback, three difficulty presets and local best records per preset; still no full session save/load, record export/clear, free-roam avatar, audio or settings persistence.
- Shift weaknesses (after Step 4): the whole-shift minimum energy is scored and the three presets now keep local best records; records are stored only in this browser profile with no clear/export or sync UI; the game is still deterministic with one scenario shared by all presets; rotation is allowed mid-service; 3D actors lag at 4× speeds; the Shift tab shares the Queue simulation lane, so switching to a Queue scenario abandons an active shift.
- Software WebGL is extremely slow (~1–2 fps); loading takes ~7 s from local dev server. GPU host performance is unknown.
- Extreme viewport sizes not fully audited; right console covers ~28% of a 1440 px screen. Mobile layout is responsive at basic CSS breakpoints but not tested on devices.
- A11y: keyboard/ARIA basics implemented, reduced-motion CSS, but no formal WCAG/axe audit. Labels have pointer-events disabled; fine.
- Debug API `window.__OFFICE__` is always exposed (acceptable for prototype; gate before public release).
- Browsers without WebGL2 fall back to a fatal overlay; Safari/Firefox not tested here.

### Docs/maintenance
- Some scripts in the tool folders (`render_cast_lineup.py`, `render_character_test.py`, `render_preview.py`) are exploratory and not part of the final evidence pipeline; `render_cast_lineup.py` still targets the older 14-character prototype set. Do not treat them as canonical.
- The songkok accessory was removed from Rahman for Phase 0 (cap sat incorrectly once hair/head transforms were fixed); the generator code remains for future fit work. Customers use clean office-casual outfits instead of the experimental T-shirt textures, which retained a stock graphic and two-tone mask issues.
- Character hair uses stock MPFB caps with side-swept fringes that can cover one eye; lanyard geometry can read as thin straps in close-up boards. Hair textures, songkok fit and customer T-shirt textures were all checked and corrected/removed before the final cast boards.
- Automated screenshot comparison/regression is not set up; images were reviewed manually.
- GitHub remotes configured on 2026-12-20 during the remaster. Canonical owner-designated repo: public `kamkikorich/game-kaunter-service` (remote `gamekaunter`); mirror/backup: private `kamkikorich/perkeso-keningau-office-simulator` (remote `origin`). `master` and `remaster/stylized-3d-optimization` are pushed to both. Before that date all work was local-only.

---

## 6. Exact next steps (prioritized)

### P0 — before anyone calls Phase 0 "GPU-validated"
1. On a host with `/dev/nvidia*`, verify `nvidia-smi`, then set `CYCLES_DEVICE=OPTIX` (or CUDA) and render one populated view with `tools/blender/render_final_environment.py`; record times.
2. Serve the built app on the same host, run `cd app && USE_GPU=1 npm run bench -- ../renders/bench/web_rtx4080_high_1440x900.json '?scenario=busy&autoplay=1&labels=0' 30` (try `HEADED=1`/xvfb if headless Chromium reports a software renderer), and confirm `window.__OFFICE__.gpu.software === false` / non-SwiftShader renderer. Repeat for `balanced` and `lite` and a populated 1440p window. Record in `docs/PERFORMANCE.md`.
3. If 60 fps @ 1440p High is not met, profile before optimizing (shadows, character count, materials).

### P1 — Phase 1 playable core
4. Requirements workshop using `PRD.md` §6 (real categories, procedures, accessibility, legal use of name). Do not implement statutory logic until signed off.
5. Extend the Shift relief prototype into a fuller rotation/break system (breaks, per-staff preferences/constraints, Queue demo rotation); preserve the one officer + one clerk invariant and desk ↔ counter transitions. Whole-shift minimum-energy tracking now exists.
6. Extend the Shift game: more scenarios/difficulty variety, record clear/export and full session save/load, scenario editor, deeper briefing/debrief, and playtest with target users for clarity and fairness. Three difficulty presets and local best records now exist.
7. Upgrade navigation to Recast Navigation JS for staff/back-of-house, dynamic gate/doors, crowd avoidance; keep grid tests until parity proven.
8. Character/animation upgrades: sit/stand one-shots, facial expressions/blinking/lip-sync, more guest/staff diversity (hijab, glasses, age, body size), cleanup any residual emblem, better walk foot planting.
9. Performance work after host baseline: merge materials/primitives, LODs, KTX2, texture atlases, instancing, shadow tuning; evaluate WebGPU branch.

### P2 — Productization
10. Accessibility audit (WCAG), mobile testing, localization (BM/EN) and copy review.
11. Asset/dependency licence audit; decide project licence; legal sign-off for fictional use of the name/identity.
12. CI: typecheck, unit tests, validator, headless e2e with a GPU-enabled runner, visual regression of key screenshots.
13. Clean up exploratory scripts/folders (`render_cast_lineup.py` etc. or update them to 21-character roster); add missing README for `scripts/`.
14. If audio/narrative/dialogue is planned, define scope and licensing and keep all records fictional.

---

## 7. Open business requirements (mirror of PRD §6)

Real org structure/roles; real categories/priority/eligibility routing; counter operating/rotation/break model; verified procedures; accessibility needs; verified floor plan/accessibility/fire/security requirements; purpose of the game and assessment criteria; sensitive-content policy; performance/deployment targets and whether WebGPU is required; legal/licence sign-off for the fictionalised name and marks; language/audio requirements; session/reporting data schema. **None of these have been invented as fact.**


---

## 8. Follow-up usability work (after initial handover)

The owner reported that the Phase 0 prototype did not feel like a working game. A follow-up pass is being added sequentially.

- [x] **Step 1 — First-run onboarding and in-app help (2026-12-19).** Bare URL now opens a Malay-first welcome card explaining that this is a prototype (not a full game yet) with two choices: **Tengok simulasi pelanggan** (opens Queue demo and starts the simulation) or **Teroka pejabat**. Simulation is frozen while the welcome card is open. A persistent **?** button / **?** key opens a bilingual-leaning guide describing Explore, Queue demo, Cast and the current limits. Focus is moved into overlays, Tab is trapped, Escape closes an overlay before it collapses the console. Tested by new `app/scripts/onboarding_check.mjs` (pass). All existing UI/E2E/type/tests still pass.
- [x] **Step 2 — Playable Shift Challenge mode (2026-12-19; energy rule later superseded by Step 3).** A new **Shift** tab provided a two-minute deterministic game: complete at least 9 guests and finish with the lower of the two counter-staff energy values at ≥35%. **Step 3 replaces the final-energy measure with the whole-shift minimum and adds difficulty presets.** Staff lose 0.85 energy/second on a counter and recover 1.5/second off it; below 45%/20% service pace becomes 12%/28% slower for new tickets; the player has up to 3 relief swaps from the eligible pools (9 officers, 6 clerks; manager/head excluded). Rotation updates the live `QueueSimulation` staffing, the 3D staff positions (`StaffSystem.applyCounters`), the counter cards, the roster tab and a very brief scene wipe. The Shift tab shows a briefing, countdown/progress, metrics, two generated counter cards with energy bars and relief dropdowns, pause/replay, 1×/2×/4× speeds, a pass/fail result card with reasons, stars based on average wait ≤45 s and final energy ≥60% (both star/energy rules superseded by Step 3), and a synthetic-only footnote. The 120 s timer follows a separate simulation clock so slow/software rendering still advances near wall time.
  - **Files:** `app/src/game/ShiftGame.ts` (new game state/rules), `app/src/sim/queue/{types,scenarios,QueueSimulation}.ts` (game-only scenario, live staffing and service-pace hooks), `app/src/data/roster.ts` (eligibility pools), `app/src/scene/StaffSystem.ts` (live counter placement), `app/src/main.ts`, `app/index.html`, `app/src/styles.css`, tests `app/tests/{shift,queue,roster}.test.ts`, browser checks `scripts/{onboarding,shift,shift_tabs}_check.mjs`, final capture `scripts/capture_showcase.mjs`.
  - **Balance evidence (deterministic, as measured at Step 2; superseded by the whole-shift minimum rule):** no rotation → 10/9 served but final energy 0% → fail; both counters relieved around 80–84 s → pass with 3 stars; both at 55 s → pass 2 stars; counter 1 at 40 s + counter 2 at 60 s → fail; both at 30 s plus one at 70 s → fail. Up-to-date rules/balance are in `docs/SHIFT_GAME.md` §3.
  - **Verification:** all 30 Vitest tests pass (7 new Shift tests plus queue/roster hook tests); `onboarding_check`, `shift_check` and `shift_tabs_check` pass on the production build; TypeScript and production build pass. `shift_check` covers real UI clicks for pause/rotation/resume plus a live-loop 4× finish; `shift_tabs_check` verifies clearing/rebuilding through tab and scenario changes. Screenshots: `renders/web/13_onboarding_welcome.png`, `14_help_guide.png`, `15_shift_briefing.png`, `16_shift_in_progress.png`, `17_shift_rotated.png`, `18_shift_passed.png`. Full rules and limits: `docs/SHIFT_GAME.md`.
  - **Decisions/limits:** gameplay, energy, energy thresholds, star targets and relief eligibility are synthetic prototypes, not HR policy. The Step 2 final-energy loophole was closed in Step 3; remaining limits are listed in `docs/SHIFT_GAME.md` §6.


- [x] **Step 3 — Fair energy rule + difficulty presets (2026-12-20).**
  - **Whole-shift minimum energy:** `ShiftGame` now tracks the lowest energy reached by any counter staff member while on a counter and uses that value for pass/fail and the energy star. A late swap (for example at 80 s) no longer erases the earlier dip; Piawai at 80 s now fails with a recorded minimum of 32%. The Shift tab's summary includes a live **Tenaga min** tile (highlighted red below the requirement), and the result card labels the metric "Tenaga terendah syif".
  - **Three difficulty presets:** **Latihan** (8 guests, minimum ≥30%, 3 swaps, stars at avg wait ≤50 s and minimum ≥40%), **Piawai** (9, ≥35%, 3, ≤45 s and ≥45%) and **Puncak** (10, ≥40%, 2, ≤45 s and ≥45%). Presets are selected with segmented buttons, locked while running, can be deep-linked with `?difficulty=`, and choosing a different preset between shifts resets to a new briefing. Shared drain/recovery/fatigue rules and the deterministic `shift` scenario are unchanged.
  - **Files:** `app/src/game/ShiftGame.ts` (min-energy tracking, config rename `minEnergyToPass`, `SHIFT_DIFFICULTIES`/`shiftDifficulty`), `app/src/main.ts` (difficulty state/buttons, live minimum tile, result/difficulty labels, `setShiftDifficulty` debug API), `app/index.html`/`app/src/styles.css`, `app/tests/shift.test.ts`, `app/scripts/shift_check.mjs`, `app/scripts/capture_showcase.mjs`, docs and evidence. The old `minEndEnergyToPass` config field and `counterEnergy` result field were replaced (no compatibility shim).
  - **Balance evidence (deterministic):** no rotation fails on all presets (minimum 0%); Piawai at 55 s passes with 2 stars (minimum 44.8%), at 60 s passes with 3 stars (minimum 49%), at 80 s fails (minimum 32%); Latihan at 50 s passes 3 stars (minimum 40.5%); Puncak at 45 s fails (36.3% <40%) but at 60 s passes 3 stars with its 2-swap budget. Full table in `docs/SHIFT_GAME.md` §3.
  - **Verification:** 34 Vitest tests (11 Shift tests), TypeScript and production build pass; `onboarding_check`, `shift_check`, `shift_tabs_check`, `ui_check` and `e2e_check` pass. `shift_check` now also switches Latihan/Piawai/Puncak through real buttons, checks the 8/9/10 targets and 3/3/2 rotation budgets, the live minimum tile and its danger state, and the difficulty label on the result card. Screenshots 13–18 were refreshed.
  - **Limits:** at Step 3 there were still no saved records or leaderboard (Step 4 adds local best records); the three presets share one deterministic scenario; no playtesting yet. See `docs/SHIFT_GAME.md` §6.

- [x] **Step 4 — Local best records per difficulty (2026-12-20).**
  - **Persistence:** `app/src/game/shiftRecords.ts` converts passed results to compact records, validates/parses stored JSON defensively, ranks candidates and handles unavailable/throwing storage. `main.ts` loads records from `localStorage` at boot, commits completed runs at both end transitions (live loop and debug step), and saves only passed runs that beat the existing record for that preset. Ranking is stars → whole-shift minimum energy → lower average wait → served. Failed runs and worse scores do not overwrite a record.
  - **UI:** the Shift briefing and result card show the active preset's local record (`Rekod terbaik …` / `Rekod setempat …`), the help and footnote explain that records stay in this browser, and the footer note is retained. Switching difficulty updates the record line; a new record is shown immediately after a passed run.
  - **Files:** `app/src/game/shiftRecords.ts`, `app/src/main.ts`, `app/index.html`, `app/src/styles.css`, `app/tests/shiftRecords.test.ts`, `app/scripts/shift_records_check.mjs`, docs/evidence. Storage key: `perkeso-keningau.shift.records.v1`; record timestamps are ISO strings; no personal data.
  - **Verification:** 38 Vitest tests across 5 files (4 new record-helper tests; 11 Shift tests total), TypeScript, production build, `validate_assets`, e2e, UI, onboarding, Shift, Shift-tab and new `shift_records_check` all pass on the production build. `shift_records_check` produces a winning Latihan run, checks the record text and stored JSON, reloads the page and verifies persistence, verifies Puncak has no record, forces a failed Puncak run and confirms it is not stored, and switches back to Latihan to confirm its record remains. Final web benchmarks were re-measured: Lite 1.09 fps, Balanced 0.89, High 0.91, Lite 1280×720 1.62 fps (SwiftShader; not GPU). Screenshots 13–18 were refreshed; the winning showcase now includes the local-record line.
  - **Limits:** records are local to the browser profile; no clear/export, cross-device sync, leaderboard or full save/load; only passed runs are stored; clearing site data removes them. See `docs/SHIFT_GAME.md` §6.

- [x] **Step 5 — Triage-game rework: patience, expertise, scoring, clarity (2026-12-20).** The owner's verdict on Steps 1–4: *"saya sendiri tidak faham apa yang diperlukan"* — the game did not explain itself and had no emotional stakes. This step turns the mini-game into a real triage game, researched against queue-management/time-management games on GitHub (`docs/repo-research.md`).
  - **Guest patience & mood:** every waiting guest drains patience (1.6–2.2 pts/s, random per guest); below 60 restless, below 30 angry, at zero they **walk out angry** — visible in the world, counted against the shift, never counted as served. Serving a guest while patient pays a patience bonus, so patience is literally points.
  - **Staff expertise:** roster-derived expertise over the three case categories (F/M/P); mismatched cases serve 30% slower and some escalate to longer referrals (`consultKind`). Empty expertise means *no expertise* — the generalist is never perversely optimal. Relief dropdowns display expertise letters so matching is a real decision.
  - **Utamakan (priority action):** limited budget per shift (2–4 by preset) pulls a waiting guest to the front of dispatch. Priority-need guests (♥, synthetic elderly/OKU/pregnant) pay +40 when served patient and cost an extra −100 adjustment when they walk out.
  - **Scoring & medals:** 100/serve + patience-at-call bonus − 150/walkout ± ♥ adjustment; four cosmetic medals (Mesra Pelanggan, KPI Pantas, Tenaga Terjaga, Syif Sempurna); stars unchanged in spirit. Records storage bumped to v2 for the new result shape.
  - **Pass contract:** served target AND whole-shift min energy AND walkouts within allowance — all three shown live in a new objective strip with ok/warn/fail colors.
  - **Balance root cause found & fixed:** the original scenario ran ~149% arrival/capacity utilization, so waits exploded no matter what the player did (proven with an infinite-energy probe). Retuned to ~7.1 arrivals/min against slightly-higher fresh capacity, with fatigue and expertise mismatch as the player-controlled degradation. Verified contract on all three presets: no input → fail; adaptive expertise-aware play → pass 3★. Encoded in `tests/shift.test.ts` and proven end-to-end by `scripts/shift_playthrough_check.mjs` (a bot playing through the real UI API passes Piawai with 1070 points, minEnergy 51.6%, 2/2 walkouts, 4/4 rotations).
  - **Clarity UI:** objective strip; queue triage panel with live patience bars, mood words, ♥ badges and working Utamakan buttons; expertise tags and consult indicators on counter cards; urgent-first state-driven nudge copy; score-breakdown + medal result card; rewritten briefing/how-to/help text.
  - **3D mood chips:** canvas sprite floating over every waiting guest — vector mood face, ticket number, patience bar, ♥ badge, blue halo when prioritized; angry chips pulse, walkout guests carry the angry chip to the exit. Verified in `scripts/moodchip_check.mjs` and `renders/qa/moodchips_wide.png`.
  - **Synth audio:** `app/src/audio.ts` — WebAudio-only cues for call/restless/angry/walkout/prioritize/rotate/complete/pass/fail/medal, per-name throttling, mute toggle persisted in localStorage, gesture-gated AudioContext.
  - **First-shift tutorial:** five coach-mark steps with spotlight ring + tooltip, auto-pauses the game, skippable, persisted (`perkeso-sim-tutorial-v1`); blocks manual unpause while active.
  - **Files:** `app/src/sim/queue/{types,scenarios,QueueSimulation}.ts`, `app/src/game/ShiftGame.ts`, `app/src/game/shiftRecords.ts`, `app/src/data/roster.ts`, `app/src/scene/CustomerSystem.ts`, `app/src/audio.ts` (new), `app/src/main.ts`, `app/index.html`, `app/src/styles.css`, tests `app/tests/{shift,patience,queue,shiftRecords}.test.ts`, checks `scripts/{shift_check,shift_playthrough_check,moodchip_check}.mjs`, `docs/SHIFT_GAME.md` rewritten, `docs/repo-research.md` (new).
  - **Verification:** 50 Vitest tests across 6 files pass; TypeScript clean; production build passes; `shift_check` PASS (incl. clarity probes and a tutorial walkthrough section), `shift_playthrough_check` PASS, `moodchip_check` PASS. Screenshots in `renders/qa/`.
  - **Limits:** one deterministic scenario still; Mesra Pelanggan (zero walkouts) may be very hard even for perfect play — flagged for human playtesting; rotation remains an instant fade swap; audio is synthetic cues only, no ambience/dialogue. Full list in `docs/SHIFT_GAME.md` §7.

- [x] **Step 6 — Sitting-pose rework regenerated into all 21 characters (2026-12-20).** The half-finished `char_animations.py` rework from an earlier session was completed, verified and rolled out.
  - **Poses:** `seated_base()` is parameterized for arm/forearm/hand placement; SitIdle rests hands on thighs with richer subtle movement, SitType reaches arms forward toward a keyboard, Serve uses a revised counter-service reach. Previously SitIdle and SitType exported byte-identical arm quaternions — seated guests and typing clerks shared one stiff arm pose.
  - **Rollout:** all 21 character GLBs regenerated (17 staff + 4 customers) plus their `.blend` sources. Byte-level proof per bone channel: `upperarm_l`/`lowerarm_l` rotation quaternions differ from the pre-rework originals in all 21 files, and SitIdle ≠ SitType as designed. Structure unchanged (8 meshes/11 materials/7 images per staff GLB; all six clips present); `validate_assets` reports 0 errors with the same 164 benign warnings as the original exports.
  - **Pipeline lessons (recorded for the next agent):** use the *absolute* `BLENDER_USER_RESOURCES` path — a relative one silently drops MPFB assets and exports a 2-mesh stub; never pipe blender output through `head` (SIGPIPE kills the batch mid-run — redirect to a file); a full 21-character batch in one Blender process takes ≈2 minutes.
  - **Verification:** in-app captures `renders/qa/sit_waiting.png` / `sit_staff_floor.png` / `sit_counters.png` show guests correctly seated in the waiting rows and staff at their desks with no floating or clipping; full verification suite green: 50/50 Vitest, TypeScript clean, production build, `e2e_check` PASS (view-count gate fixed to ignore the hidden gameOnly Shift view), `ui_check` errors-empty, `onboarding`/`shift`/`shift_tabs`/`shift_records`/`moodchip`/`shift_playthrough` all PASS on the final build.

- [x] **Step 7 — Stylized 3D conversion and performance remaster foundation (2026-12-20).** Branch `remaster/stylized-3d-optimization` implements the technical conversion requested for the later Codex Cloud art pass, without changing the approved layout, storyline, queue/Shift gameplay, audio hooks, roster or six animation clips.
  - **Rendering architecture:** canonical `low`/`medium`/`high`/`ultra` presets in `app/src/scene/quality.ts` now control real pixel-ratio caps, adaptive-resolution floors/targets, sun-shadow mode/resolution/update stride, RectAreaLight budgets, environment caster sets, exposure, environment intensity, material scales, anisotropy, roughness ranges, blob-shadow opacity, stylized band/rim/saturation values and animation stride. `lite`/`balanced` remain compatibility aliases only.
  - **Stylized semi-realistic shading:** `app/src/scene/stylizedMaterials.ts` patches existing standard materials instead of replacing them, preserving skinning/textures/alpha/emissive behaviour while adding a restrained diffuse band ramp, saturation lift and cool rim. No proprietary Mobile Legends asset or content is used.
  - **Lighting/shadow/runtime cost:** quality-scaled sun shadows and light budgets; environment casters are restricted to key props at MEDIUM; LOW uses shadow-map-free rendering; all actor contact shadows are batched into one dynamic `InstancedMesh` in `BlobShadowSystem.ts`; LOW updates skeletal animation every second frame with staggered phases.
  - **Assets:** `app/scripts/optimize_gltf_assets.mjs` performs idempotent copy-first programmatic gltf-transform SDK optimization with meshopt compression, quantization/welding, WebP textures (1024 px cap), conservative simplification (ratio 0.5, error 0.002), animation resampling and hard invariants. All 22/22 GLBs pass the validator with 0 errors. Payload is **57.31→15.15 MB (−73.6%)**; static source triangles are **866,666→483,269 (−44.2%)**; all six clips and all animation channels per character are preserved.
  - **Runtime sharing:** `CharacterLibrary` now installs `MeshoptDecoder` and deduplicates repeated named character texture variants/materials after loading the self-contained GLBs. Measured live sharing: character texture objects **143→43**, material instances **215→96**. Unnamed textures are never deduplicated; badge/name uniqueness is preserved.
  - **Measured controlled comparison (SwiftShader software WebGL, not GPU):** 60 s populated busy scenario, 1440×900, entrance view, 8 s measurement. Harness RAF fps improved **1.11→8.33 (LOW, 7.50×)**, **0.79→3.13 (MEDIUM, 3.96×)** and **0.68→2.17 (HIGH, 3.19×)**. Corresponding draw calls fell **39.5%/41.8%/36.5%**, rendered triangles **47.6%/52.0%/46.2%**, load-to-ready **44.4%/41.7%/41.0%**, and forced-GC JS heap **5.8%/8.2%/7.5%**. Effective decoded texture memory is estimated at **≈436→219 MB (−49.7%)** after runtime sharing. Exact caveats/raw JSON are in `docs/BENCHMARK.md` and `renders/bench/remaster/`.
  - **Evidence and docs:** official before/after captures are in `docs/visual-reference/`; the new handover set is `docs/GRAPHICS_ARCHITECTURE.md`, `docs/ART_DIRECTION.md`, `docs/ASSET_INVENTORY.md`, `docs/BENCHMARK.md` and `docs/KNOWN_ISSUES.md`. `AGENTS.md` and `HANDOVER.md` now point Codex Cloud to the exact files to modify.
  - **Verification:** 50/50 Vitest tests pass; production build/typecheck pass; `validate_assets` 22 files/0 errors/141 benign skinned-node warnings; browser `e2e`, `ui`, `onboarding`, `shift`, `shift_tabs`, `shift_records`, `moodchip`, adaptive `shift_playthrough` and `quality_check` pass. `capture_showcase` now uses the same real rotate/prioritize APIs as the adaptive playthrough and produces a genuine 3★ passed Shift screenshot set (`SHOWCASE_RESULT PASS`, score 1070, minEnergy 51.6%). Visual inspection confirms the office, signage, staff, customers, labels, mood chips and animations still render.
  - **Dependency hardening:** the first experimental pass used the gltf-transform CLI, whose transitive `glob`/`minimatch` chain produced moderate npm-audit findings. The final pipeline was rewritten against the programmatic `@gltf-transform/core`/`extensions`/`functions` SDK plus `keyframe-resample`; exact dependency versions are pinned, a sample original environment+character reproduces the same audited output metrics, and final `npm audit` reports **0 vulnerabilities**.
  - **Defects fixed during remaster:** shift results panel now renders immediately at the live-loop end instead of waiting for the 0.25 s UI refresh; UI smoke tests handle hidden states more robustly; benchmark memory reporting uses the forced-GC CDP heap before falling back to `performance.memory`; showcase captures suppress the first-run coachmark so the evidence shows the game itself.
  - **Remaining limitations:** hardware GPU validation is still **BLOCKED** (no `/dev/nvidia*`/`/dev/dri` in the sandbox); SwiftShader numbers are comparative, not hardware predictions. HIGH is cleaner but somewhat flatter than the original realistic lighting; no true lightmapped AO, KTX2/Basis textures, post-process grading or final character art pass exists. Hair/garment simplification artifacts remain in close-up, top-down shadows are broad/soft, and decoded texture memory (≈219 MB) is still high. See `docs/KNOWN_ISSUES.md` for the complete list.


- [x] **Step 8 — Strada-inspired full-screen UX, level camera & direct 3D interaction overhaul (2026-12-22).** Transformed the phone and desktop experience from a text-heavy docked-panel layout into a full-viewport, graphics-first 3D game.
  - **Level, centered cameras (fixed "miring" & fisheye):** centered `entrance`, `counters`, `shift`, `top` on `x = 0` (`app/src/scene/cameraViews.ts`, `OfficeScene.ts`), capped portrait vertical FOV at `68°` (`62°` top-down), removed right-panel X-offsets, upgraded tween easing to smooth quartic ease-out (`760 ms`), added subtle horizontal `titleIdleMode` breathing on the title splash, and added `visualViewport` / `orientationchange` resize handling.
  - **Crisper mobile graphics:** changed hardware mobile default quality from `'low'` to `'medium'` (`main.ts`) while keeping `'low'` only for software WebGL, and enabled `antialias: !this.gpu.software`.
  - **Full-screen Strada shell:** added `app/src/strada.css` and rebuilt `app/index.html` with a minimal typographic top-left HUD, translucent top-right icon bar (camera/speed/sound/fullscreen/pause/menu), compact bottom thumb dock (`K1` swap, smart center `Utamakan`, `K2` swap; Explore viewpoint pills; Queue demo controls), quick-swap popover (`#dock-swap-popover`), cinematic bottom-scrim `#intro` splash (hiding HUD/dock via `body.is-intro`), centered `#shift-end-modal`, and default-collapsed right slide-over `.panel` drawer on all viewports. Removed automatic first-shift tutorial hijack (manual replay preserved).
  - **Direct 3D interaction & sleeker mood chips:** added `OfficeScene.pickInteractiveTarget()` raycasting so tapping waiting guests prioritizes them and tapping counters opens quick-swap. Shrunk floating customer sprites (`0.42×0.18 m`, `y=1.90/1.44 m`) with concise status glyphs (`↗`, `→ K1`/`→ K2`, `✓`).
  - **Verification:** 54/54 Vitest unit tests, `tsc --noEmit && vite build`, `quality_check.mjs` (all 4 presets + texture/material sharing), `e2e_check.mjs`, `mobile_check.mjs`, `onboarding_check.mjs`, `ui_check.mjs`, `shift_tabs_check.mjs`, `shift_records_check.mjs`, and `shift_check.mjs` verified with 0 console/page errors. Screenshots inspected in `renders/qa/` (`mobile_intro`, `mobile_shift`, `mobile_swap`, `mobile_landscape`, `mobile_explore`, `mobile_moment_card`, `desktop_intro`, `desktop_shift`).

- [x] **Step 9 — Tahap 1 (Triage Pintar & Tap-to-Assist) + Mobile-First Portrait 3/4 Camera & PWA (2026-12-22).**
  - **Queue & ShiftGame core loop:** added `routeTicket()` & `boostTicketService()` in `QueueSimulation.ts`, routing affinity sorting & `0.82×` specialist speed boost; created `app/src/game/shiftAssists.ts` with timed micro-tasks (`kiosk_help`, `form_check`, `quick_calm`) spaced between HEARD/Curveball/Branch moments (`[10, 28, 46, 66, 84, 102]`); added `ShiftGame.routeGuest()` (`+40` once on specialist match + `+8` patience) and `ShiftGame.resolveAssist()` (instant bonus, patience & fast-service boost; neutral expiry if ignored); added `'assist'` and `'triage'` Web Audio synth cues in `app/src/audio.ts`.
  - **3D visual beacons & guest popover:** enhanced `CustomerSystem.ts` chips with color-coded `F`/`M`/`P` badges, `→K1`/`→K2` tags, and pulsing golden `!` (`BANTU !`) assist beacon; added `#dock-guest-popover` (`→ K1`, `→ K2`, `⚡ Utamakan`) with specialist match highlighting, smart center dock hierarchy (assist → urgent → triage → calm), and 3D tap resolution/routing.
  - **Mobile-first portrait diorama camera & PWA:** updated `OfficeScene.resolveViewPose()` so portrait `shift` (`pos (0, 6.8, 8.75) -> target (0, 0.4, 2.2), fov 64, cutaway: true`) and `entrance` (`pos (0, 5.8, 8.75) -> target (0, 0.5, 2.4), fov 64, cutaway: true`) hide the empty AC ceiling and frame both counters symmetrically (`camX = 0`). Added `assets/gltf/manifest.webmanifest` (standalone PWA), iOS fullscreen meta tags, `user-select: none` touch polish, `54px` thumb targets, non-truncating `A-003 (F) [Arah]` dock labels, and subtle `navigator.vibrate()` haptic feedback.
  - **Verification:** 58/58 Vitest unit tests (4 new in `app/tests/triageAssist.test.ts`), `tsc --noEmit && vite build`, `mobile_check.mjs` (incl. Tap-to-Assist & Triage popover assertions), `quality_check.mjs`, `e2e_check.mjs`, and `shift_check.mjs` all PASS with 0 errors. Screenshots visually inspected in `renders/qa/` (`mobile_intro`, `mobile_shift`, `mobile_assist`, `mobile_triage`, `mobile_landscape`).

- [x] **Step 10 — Tahap 2 (Game Juice & Audio Hidup) (2026-12-22).**
  - **Live 3D walk-swap (`app/src/scene/StaffSystem.ts`):** `applyCounters(counters, animate)` now smoothly walks swapping staff via the central corridor (`z=0.15`, `'Walk'` clip, smooth yaw interpolation, `2.35 m/s`) instead of fading/teleporting, while updating logical `actor.location` synchronously for roster/invariant checks.
  - **Web Audio soundscape (`app/src/audio.ts`):** upgraded `'call'` to an authentic two-tone service-counter ding-dong (`E5 → C5`), added `playCombo(streak)` ascending pentatonic chimes, `'rush'` stinger, `'tick'` 10s final countdown pulse, and procedural lo-fi office beat (`setMusicState('off'|'calm'|'rush')`, `104 BPM` → `132 BPM` during final 30s).
  - **Camera micro-juice, Rush Hour & call pill (`OfficeScene.ts`, `index.html`, `strada.css`, `main.ts`):** added drift-free `punchCamera()` rendered purely as a temporary offset, `#call-banner` (`🔔 A-005 → K1`), `body.is-rush` subtle warm pulse vignette & glowing clock, `body.is-final-ten` heartbeat clock, and hot combo pill (`4×+`).
  - **Verification:** 58/58 Vitest unit tests, `tsc --noEmit && vite build`, `mobile_check.mjs` (incl. `rushActive: true`), `quality_check.mjs`, `e2e_check.mjs`, `shift_check.mjs`, and `shift_tabs_check.mjs` all PASS with 0 errors. Screenshots inspected (`mobile_rush.png`, `mobile_shift.png`).

- [x] **Step 11 — Tahap 3 (Kempen Hari 1–5 & Naik Taraf Pejabat) (2026-12-22).**
  - **Pure campaign & upgrades engine (`app/src/game/campaign.ts`, `ShiftGame.ts`):** added 5 distinct synthetic campaign days (`H1 Pagi Pembukaan`, `H2 Hari Gaji Majikan`, `H3 Kiosk Sibuk`, `H4 Hari Mesra ♥`, `H5 Puncak Jumaat`) and 4 persistent upgrades (`coffee_bar` recovery up to `1.8×`, `comfy_seats` patience drain down to `−30%`, `fast_kiosk` faster check-in & assist score up to `1.5×`, `priority_pro` up to `+2` priority budget), coin rewards (`+25` min, `score/10 + stars*40`), day unlocking, highest-star retention, and defensive JSON persistence (`perkeso-keningau.campaign.v1`).
  - **Mobile-first progression UI (`index.html`, `strada.css`, `main.ts`):** added compact `H1–H5` selector pills & `🏪` coin shop trigger on `#intro`, tiny `#hud-day-badge` next to clock, `#shift-end-modal` coin/unlock reward pills with smart `Hari Seterusnya →`, and `#shop-modal` upgrade cards with level pips.
  - **Verification:** 63/63 Vitest unit tests (5 new in `app/tests/campaign.test.ts`), `tsc --noEmit && vite build`, `mobile_check.mjs` (incl. `dayPills: 5`, `shopCheck: 4 upgrades`), `quality_check.mjs`, `e2e_check.mjs`, `shift_check.mjs`, `shift_tabs_check.mjs`, and `shift_records_check.mjs` all PASS with 0 errors. Screenshots inspected (`mobile_intro.png`, `mobile_shop.png`).

- [x] **Step 12 — Global Device Auto-Tuning + Tahap 4 (Personaliti Staf, Gelembung Dialog & Visual 3D Naik Taraf) (2026-12-22).**
  - **Worldwide cross-device auto-tuning (`app/src/scene/deviceProfile.ts`, `OfficeScene.ts`, `audio.ts`, `strada.css`, `main.ts`):** classifies `software` (`low`, no MSAA), `budget-mobile` (`deviceMemory <= 3`, `hardwareConcurrency <= 4`, `saveData`, or Mali-G5/T, Adreno 3/4/5/60/61 incl. `(TM)`, PowerVR, Apple A10–A12 → `low`, no MSAA), `mobile` (`medium`, MSAA disabled on DPR `>= 2` for TBDR bandwidth/thermal savings), and `desktop` (`high`, MSAA on). Saves manual `#quality-select` picks (`perkeso-keningau.quality.v1`). Adds sustained thermal/load auto-downgrade (`>1.55×` target frame time at floor scale for 6 s), `webglcontextlost`/`webglcontextrestored` recovery, `prefers-reduced-motion` support, `overscroll-behavior: none` / `touch-action: none`, iOS Safari 1-sample silent `AudioContext` unlock + `touchend`, and `visibilitychange`/`pagehide` auto-pause & audio suspend.
  - **Tahap 4A — Staff Traits (`app/src/game/staffTraits.ts`, `QueueSimulation.ts`, `ShiftGame.ts`):** 4 synthetic traits (`pantas` `⚡ +10%` speed / `+8%` drain, `tenang` `☕` calm aura `−12%` guest patience drain, `stamina` `🔋 −15%` drain, `mesra` `♥ +15 PTS/tetamu` + small speed/drain/aura blend) mapped across all 17 roster members. Kept optional on `ShiftEligibleStaff` for zero regression on legacy tests. Displayed on `#dock-swap-popover`, `#dock-c1`/`#dock-c2`, and Cast roster rows.
  - **Tahap 4B — World-Projected Speech Bubbles (`#speech-layer`, `CustomerSystem.ts`, `StaffSystem.ts`, `main.ts`):** comic pill bubbles anchored to actor head positions with max 2 active, global/per-key throttling, viewport clamping, and triggers for calls, completions, restless/angry guests, swap-ins, assists, triage matches, and low-stamina warnings.
  - **Tahap 4C — 3D Office Upgrade Visuals (`app/src/scene/OfficeUpgradesVisuals.ts`):** lightweight procedural meshes (`<= 8` draw calls, zero external GLBs, full disposal) for `coffee_bar` (barista station + espresso machine + steam + halo between K1/K2 and pantry), `comfy_seats` (single 16-instance `InstancedMesh` upgraded cushions), `fast_kiosk` (pulsing express chevrons & kiosk rings), and `priority_pro` (gold VIP emblem, counter accent bars, Lv2 brass stanchions).
  - **Verification:** 71/71 Vitest unit tests (8 new in `deviceProfile.test.ts` & `staffTraits.test.ts`), `tsc --noEmit && vite build`, `mobile_check.mjs` (`traitCount: 8`, `speechAfterSwap: 1`, `activeUpgradeVisuals: 4`, `drawCalls: 294`), `quality_check.mjs`, `e2e_check.mjs`, `shift_check.mjs`, `shift_tabs_check.mjs`, and `shift_records_check.mjs` all PASS with 0 errors. Screenshots inspected (`mobile_swap.png`, `mobile_speech.png`, `mobile_upgrades_3d.png`, `mobile_shift.png`, `desktop_shift.png`).

- [x] **Step 13 — Tahap 5 (Bilingual BM/EN, Shareable Score Card, Daily Challenge & Career Stats) (2026-12-22).**
  - **Bilingual i18n (`app/src/i18n.ts`, `staffTraits.ts`, `main.ts`):** pure BM/EN dictionary with exact key parity and zero CJK characters, persisted (`perkeso-keningau.lang.v1`), defaulting to `'ms'` for 100% compatibility with existing tests. Covers splash, campaign days, upgrades, traits, dock/popovers, end modal, shop, help, drawer headers, and English speech bubbles. Compact `BM · EN` toggle on both `#intro` and the drawer header.
  - **Daily Challenge & Career Stats (`app/src/game/campaign.ts`, `index.html`, `strada.css`, `main.ts`):** deterministic 32-bit FNV-1a daily seed (`perkeso-daily:YYYY-MM-DD`) so every player worldwide gets the same shift per day, plus `+50` first-pass daily coin bonus and backwards-compatible lifetime stats (`totalShiftsPlayed`, `totalGuestsServed`, `bestScore`, `dailyBest`) displayed as a 3-column strip inside `#shop-modal`.
  - **Shareable Score Card (`app/src/game/shareCard.ts`):** zero-PII emoji scorecard formatter in BM/EN with Web Share API, Clipboard API, and LAN HTTP `<textarea>` copy fallback wired to `#end-share` inside the stacked `#shift-end-modal` action layout.
  - **Verification:** 77/77 Vitest unit tests (6 new in `i18n.test.ts` & `shareAndDaily.test.ts`), `tsc --noEmit && vite build`, `mobile_check.mjs` (`dailyActive: true`, `langEn: Play Now →`, `careerStats: 3`, `hasShareBtn: true`), `quality_check.mjs`, `e2e_check.mjs`, `shift_check.mjs`, `shift_tabs_check.mjs`, and `shift_records_check.mjs` all PASS with 0 errors. Screenshots inspected (`mobile_intro.png`, `mobile_intro_en.png`, `mobile_shop.png`, `mobile_shift.png`, `desktop_intro.png`).

- [x] **Step 14 — Phone fullscreen and live Shift performance (2026-12-22).**
  - Added a title-screen fullscreen action, HUD exit, BM/EN fallback guidance for iOS, home-screen icons, and a preview of the actual synthetic mission targets. Low energy now prompts the player to swap at the affected counter.
  - Fixed portrait clipping, overhead signs covering staff, speech overlapping energy chips, and a replay action that fell below the fold at 568×320. The numbered lane remains visible. Touch selection now covers the guest and their marker. A tap no longer disables portrait/landscape reframing.
  - Reduced repeated queue snapshots, layout work, menu animation cost and shadow passes. Kept swap buttons stable while the game clock advances. Released guest skeleton and marker textures on exit and restart.
  - Verified TypeScript, Vite build, 77 tests, mobile, onboarding, Shift UI, Shift tabs, Shift records, UI, E2E and four quality presets. All 22 GLBs validated with zero errors and 141 pre-existing warnings. Inspected HIGH entrance, counters, top and LOW entrance. Phone QA screenshots are under the ignored renders/qa directory.
  - New phone_check.mjs passed on hardware ANGLE and SwiftShader. Texture counts stayed at 312 and 301 respectively through five restarts. See docs/BENCHMARK.md §8 for the scope of the performance sample. Physical phone testing remains open.

- [x] **Step 15 — Touch challenges, career progression and friendly Daily play (2026-12-22).**
  - Added three optional seeded shape and ticket challenges with real queue, energy and score rewards. Preserved the minimum energy rule and both counter roles. Corrected countdowns that could stall at 60 fps, skipped expired decisions on long steps, and varied answer positions without disturbing the queue.
  - Added six fictional career ranks, cumulative campaign perks, old-save XP credit and a browser-local top five for passing campaign shifts. Results now offer a replay tip, career details, a working home action and a fresh configuration on replay.
  - Daily passes can generate a same-date, same-difficulty target link. Target comparisons are local, editable and grant no rewards. No messages were sent. Office upgrades still apply. There is no online ranking or live multiplayer.
  - Screenshot review caught horizontal movement after a touch, transient effects covering buttons on short screens and stale feedback on the title. Clipped the root, gave the quick keys priority and cleared the old messages.
  - Verified the production build and 87 unit tests. Browser coverage included mobile, onboarding, shift play, tabs, records, UI, E2E, quality, phone and arcade checks. The touch test served ten guests in practice, solved three challenges, earned 460 XP, checked promotion and reload, and replayed a Daily link. Hardware ANGLE and SwiftShader both kept stable texture counts over five restarts.
  - See docs/SHIFT_GAME.md §8 and docs/BENCHMARK.md §9. Physical-device performance and voluntary player return remain unmeasured.

- [x] **Step 16 — Workstation monitor orientation (2026-12-22).**
  - Before the fix, both rows in each staff pod showed monitor backs to the seated operators and placed keyboards beyond the screens. Derived each desk frame from its chair position and kept the staff and chairs in place. Angled the two offset counter monitors toward their operators. The smaller ticket displays still face visitors.
  - Rebuilt the editable Blender environment and the compressed runtime office. Reviewed both desk rows, the manager and a counter from the operator side. Local before and after images are in `renders/qa/monitor_*.png`.
  - Added a test of screen triangle orientation in the shipping GLB. It failed on the old asset at desk A1 and now passes on all 19 computers and both counter ticket displays. All 88 tests, the production build and four graphics presets passed. All 22 GLBs validated with zero errors and the existing 141 character warnings. The office remains at 105 primitives.

- [x] **Step 17 — Playable lobby coordinator and first delivery (2026-12-22).**
  - Added tap-to-walk, a hand-carried file and a choice of two counter destinations. The ring changes colour upon collection. Delivery has a visible effect on service time, energy, patience, score and XP. Background service no longer triggers combo praise.
  - Screenshot and touch checks caught a clipped character on short displays and a challenge blocking pickup at 320 × 568. Adjusted the camera and anchored the pickup above the live dock. Verified simultaneous challenge and counter controls after rotation to 568 × 320.
  - The first verified delivery moved K1 completion from 15.1 to 11.1 seconds and earned 60 points and 20 XP. K2 delivery also passed. All 91 unit tests, production build and browser checks for quality, onboarding, mobile, shift, tabs, records, UI, E2E, arcade, floor and phone passed.
  - Chromium fullscreen touch emulation at 390 × 844 on AMD desktop graphics, medium quality, recorded 480 frames in eight seconds with a 16.8 ms p95 frame time. Five restarts held at 324 textures. Physical phones and voluntary replay still require human testing. See HANDOVER.md §13 and docs/SHIFT_GAME.md §9.

- [x] **Step 18 — QMS order, walk-ins and guest reactions (2026-12-22).**
  - Separated arrivals from issued numbers. Replaced queue jumps with reassurance and removed desk preference from dispatch ordering. All waiting guests use the same QMS order across categories. Early guests protest when an unnumbered visitor approaches the desks.
  - Added a newcomer who needs kiosk guidance and a visitor who asks to see an officer. Both return to a kiosk before joining the queue. The player can recover from one mistaken response per incident. Waiting guests lose patience and the shift loses points if a situation is ignored. See HANDOVER.md §14 and docs/SHIFT_GAME.md §10.
  - Reviewed touch captures at 390 × 844, 320 × 568 and 568 × 320. Moved the puzzle windows away from QMS encounters, corrected the floating marker and aligned kiosk walking with accelerated play. Updated the smart-button check to use a calm queue because the action changes during a protest.
  - Verified 97 unit tests and the production build. QMS, floor, phone, arcade, mobile, onboarding, shift, playthrough, tab, record, graphics preset, UI and E2E checks passed including reruns. In the fullscreen QMS run two witnesses protested, both settled, the redirected visitor reached the kiosk unnumbered, received C-001 at 14.9 s and was called at 37.8 s to K1. Evidence is in local renders/qa/qms_check.json and qms_*.png.
  - Automated standard play served 10, earned 2,055 points and three stars with zero walkouts and minimum energy of 50.1%. The eight-second Chromium touch sample on AMD desktop graphics reached 60 fps at medium quality with a 16.7 ms p95 frame time. Physical phone performance, actual local procedures and voluntary replay remain unverified.

- [x] **Step 19 — File checks and guest personalities (2026-12-23).**
  - Added four bilingual paper tasks, fictional nicknames, illustrated reactions and three temperaments. A correct check unlocks the counter buttons. A first-try delivery earns 90 points and 30 XP. A corrected delivery earns 60 points and 20 XP. A file that expires before handoff earns nothing. Every case preserves QMS order.
  - Kept selected pages across QMS interruptions and screen rotation. Adjusted folded page corners and short-screen layout after screenshot review. Verified 44-pixel or larger paper targets beside the timed challenge at 568 × 320.
  - All 100 unit tests and the production build passed. Browser touch checks covered each puzzle, including a three-page sequence interrupted by a walk-in. The browser test also confirmed a wrong original could be corrected and delivered, and a fresh error-free delivery awarded 30 XP. Local evidence is in renders/qa/floor_check.json and floor_*.png.
  - See HANDOVER.md §15 and docs/SHIFT_GAME.md §11. Actual enjoyment and sustained physical phone performance still need player testing.
  - Mobile, Shift, onboarding, tab, record, QMS, UI, E2E and phone checks passed. The Daily test initially lost four guests. Updated its automated strategy to use the existing limited reassurance action during fast-forward. The arcade replay then passed without any changes to win thresholds. An eight-second phone emulation sample during high GPU contention measured 2.09 fps. An isolated repeat of the same build recorded 480 frames, 60 fps, p95 16.8 ms and stable texture counts over five restarts. Both measurements used desktop AMD graphics.

- [x] **Step 20 — Complaint and counter safety decisions (2026-12-23).**
  - Added a supervisor complaint, thrown paper, verbal threat and a raised-fist escalation. A timely response protects the staff and preserves the order of QMS calls. Results include a fictional safety report.
  - A first pass obscured the actor on compact phones. The short landscape card now sits opposite the affected desk and compact portrait buttons remain at least 44 CSS pixels high.
  - Updated the automated shift player to respond to safety incidents without changing score targets. All 104 tests passed. Browser checks covered a full three-star shift, QMS, arcade tasks, local records, and prevention and recovery on touch layouts. These are desktop browser simulations.
  - Added a release check for both public game URLs. See HANDOVER.md §16 and docs/SHIFT_GAME.md §12.

- [x] **Step 21 — Supervisor, security response and simulated phones (2026-12-23).**
  - Added visible responders, an animated witness phone and an optional 25-point privacy action. The new roles use already loaded assets. Existing QMS order and counter staffing remain intact.
  - Fixed an early arrival message, overlapping compact labels and an obscured file button after screenshot review. Corrected automatic alerts after fast-forwarding past the decision window.
  - All 110 tests and the production build passed. Touch tests covered 390 × 844, 320 × 568 and 568 × 320. Shift playthrough, phone, QMS, floor and arcade checks passed on desktop Chromium. The automated shift earned 2,128 points, three stars and zero walkouts. Physical phone performance is unverified.

- [x] **Step 22 — Community upgrade Wave 0 baseline and repository safety (2026-12-23).**
  - Committed the pending living-office work (staff rounds, community hub, staff routes, mobile runtime) and the graphics/AI provenance docs as `cd841ef` and `f6935d5`; pushed `feature/world-class-community-simulator` to `origin` as a backup without touching `master` or the public Pages deployment.
  - Baseline recorded on this branch before any community-upgrade work: 129 unit tests across 22 files, production build, `e2e_check.mjs` PASS (busy scenario, 180 s sim), `quality_check.mjs` ok across LOW/MEDIUM/HIGH/ULTRA, and SwiftShader benchmark `renders/bench/web.json` at 8.01 fps, p95 166.7 ms, 309 draw calls, 486,117 triangles, 0 errors. These are software-WebGL numbers; physical-device validation remains pending.
  - Master and both public game URLs were left untouched; ChatGPT Sites was not re-enabled. The `skbbk-local` LINDUNG 24 JAM entry stays `REQUIRES_DOMAIN_REVIEW` until an official source is supplied.

- [x] **Step 23 — Milestone A knowledge provenance check (2026-12-23).**
  - Re-fetched every official PERKESO page and PDF behind the 16 records in `app/src/community/knowledge.ts` (HTML needed a browser User-Agent; bare curl gets 403). All governing Acts and commencement dates matched: Akta 789 1 Jun 2017 / 1 Jan 2020, Akta 800 1 Jan 2018, Akta 838 1 Dis 2022, pekerja domestik 1 Jun 2021, pekerja asing 1 Jan 2019 / 1 Jul 2024, Akta 4 A1788 1 Jun 2026 (P.U.(B) 196/2026).
  - Added `PERKESO_KNOWLEDGE_SOURCES.md` with the source table, status of all 16 records and the method. No rate, benefit amount or section number was added.
  - Open item unchanged: `skbbk-local` stays `REQUIRES_DOMAIN_REVIEW`. FAQ LINDUNG 24 JAM v2.3 says local-worker participation became voluntary on 8 Julai 2026 with opt-out until 31 Ogos 2026, while Q12 says Jun 2026 contributions were mandatory; needs an official circular before promoting to VERIFIED.
  - No runtime code changed; no tests needed re-run but the previous 129/22 result still stands.

- [x] **Step 24 — Community hub wired into the app (2026-12-23).**
  - The community modules were reachable only from tests: `hub.ts` imported a missing `hub.css` and was never imported by `main.ts`, so the build never saw it. Added `app/src/community/hub.css` (mobile full-screen sheet, desktop dialog, navy/cream/gold palette), a `<dialog id="community">` plus the `Protect the Community →` title-screen button in `index.html`, and the wiring in `main.ts`: `openCommunity()`, `#community[open]` in `visibleOverlay()`, field-trip `travel` → `staffSystem.setFieldTrip`, `afterShift` reputation hook, `createMobileRuntime` with WebGL context recovery and a 2D fallback when WebGL2 is unavailable.
  - Added `app/scripts/community_check.mjs`: opens the hub from the title screen, checks 26 day buttons / 6 chapters / zero horizontal overflow, roster 17, field guide 16, a practice dialogue day 6 to "Misi selesai · 100/100", and day-11 inspection where sending Johan sets his 3D activity to `inspection`. Reviewed home/result/inspection screenshots at 390 × 844 and the desktop dialog at 1440 × 900.
  - `npm run build`, 129 unit tests, `e2e_check.mjs`, `ui_check.mjs` and `community_check.mjs` all passed with zero console errors.
  - Open items unchanged: `skbbk-local` stays flagged; physical-device validation pending; campaign unlock still requires passing Day 5 at the counter.

- [x] **Step 25 — Milestone D: human stories and outreach locked in (2026-12-23).**
  - Audited `app/src/community/stories.ts`: 20 bilingual cases already cover all 11 hub topics and the requested archetypes (workplace accident, personal accident under LINDUNG 24 JAM, e-hailing driver, homemaker, job loss, invalidity, new employer, small trader, foreign worker, survivor, rehabilitation). Days 6–25 map to cases and 26–30 are return visits to 21/19/20/16/17.
  - Added `app/tests/stories.test.ts` (4 tests): complete bilingual fields, valid units/topics, every hub topic covered, days 6–30 resolve, inspection days 11–15 and 28 only, return visits in range, and the listen → route → action → done state machine including internal-office routing and score bounds.
  - Extended `app/scripts/community_check.mjs` with a public outreach day 16 run that asserts the routing stage ("Topik mana perlu dijelaskan?" with 3 choices) finishes at a result screen. Browser run: `{"ok":true,"outreach":"Misi selesai · 76/100","errors":0}`.
  - No story text or scoring rules changed. `npm test` 133 passed / 23 files; production build passed.

- [x] **Step 26 — Milestone E: campaign unlock path verified and in-game entry added (2026-12-23).**
  - Seeded a local save with Day 5 passed (`perkeso-keningau.campaign.v1` → `day_5: 2`): the hub opened at "Sambung · Hari 6", the briefing showed "Hari 6 · Kempen", a completed day scored 100/100 and persisted `keningau-community-v2` with 1/25 and "Sambung · Hari 7". Follow-up `afterShift` hook keeps shift results in the same community reputation save.
  - Added a `Protect the Community` button to the help overlay (`#help-open-community`), wired to open the same hub from inside the game, not only from the title screen. Verified via DOM click: help closes and the hub opens with zero errors.
  - Extended `app/scripts/community_check.mjs` with the Day 5 unlock flow in a separate browser context. Output: `{"ok":true,...,"campaign":"Sambung · Hari 7 →","errors":0}`.
  - `npm test` 133 passed / 23 files; production build passed. Daily/weekly missions, replay and career stats remain intact; no new virtual currency or real-money hooks.

- [x] **Step 27 — Milestone F: mobile QA and performance reports (2026-12-23).**
  - Raised the community entry button to a 44 px minimum height. Added `app/scripts/mobile_qa_check.mjs` and ran it at 320 × 568, 390 × 844 and 568 × 320: zero horizontal overflow, hub fills the viewport and scrolls, every visible button is at least 44 px, inspection map reachable, zero page errors. `onboarding_check.mjs` still passes after the intro/help additions.
  - Wrote `MOBILE_QA_REPORT.md` (flows, viewports, runtime features, explicit `PHYSICAL_DEVICE_VALIDATION_PENDING`) and `PERFORMANCE_REPORT.md` (SwiftShader baseline 8.01 fps / 309 draws / 486k tris, four quality-preset rows, Milestone B–F cost table, unchanged renderer pipeline).
  - No rendering preset, shader, lighting, asset or quality contract was changed; visual output is unchanged apart from the new hub dialog and title/help buttons. Real-GPU benchmark and 30-minute soak remain for Milestone G.

- [x] **Step 28 — Milestone G: final audit and release candidate (2026-12-23).**
  - Final suite passed on the branch: 133 unit tests / 23 files, `npm run build`, `validate_assets` (0 errors), `quality_check` ok, `e2e_check`, `ui_check`, `onboarding_check`, `staff_rounds_check`, `community_check`, `mobile_qa_check`; 60 s SwiftShader soak recorded 0 errors.
  - Runtime audit: no `fetch`/XHR/WebSocket/EventSource or external hosts in `src`, `index.html` or `dist`; no AI provider names or SDKs. Dialogue is data + FSM only.
  - Wrote `HEALTH_OF_PROJECT.md`, `GAME_DESIGN_V2.md` and `FINAL_RELEASE_REPORT.md` (verdict **CONDITIONAL GO**). Remaining conditions: owner approval to merge/publish, `PHYSICAL_DEVICE_VALIDATION_PENDING` (Reno 11 5G), host real-GPU benchmark, full 30-minute soak, decision on `skbbk-local`.
  - `master`, both public URLs and ChatGPT Sites were not touched.

- [x] **Step 29 — Release: merge to master and GitHub Pages deploy (2026-12-23).**
  - Updated `.github/workflows/deploy-pages.yml` so the verify job checks only the GitHub Pages release; ChatGPT Sites was intentionally not re-enabled and remains at the old `51fe031` build.
  - Fast-forwarded `master` in both `game-kaunter-service` and `perkeso-keningau-office-simulator` to `9e42ed1`, pushed; workflow run `51228336413` (build → deploy → verify) succeeded in ~1 minute.
  - Live URL `https://kamkikorich.github.io/game-kaunter-service/` now serves `game-revision=9e42ed1a6fa443f9b1d94b7b614c11056ba35453` with assets `index-DUZyD7yx.js` / `index-C-RWEogm.css`. `community_check.mjs` run against the live URL passed: hub, 26 days, 6 chapters, day 6 100/100, day 11 inspection travel, day 16 outreach 76/100, campaign unlock to Hari 7, 0 errors.

- [x] **Step 30 — Grades, units, fair counter rotation, leave and tired moods (2026-12-23).**
  - Added a `grade` field to all 17 fictional staff in `app/src/data/roster.ts` (G22, G20KUP ×3, G19 ×7, G16KUP ×3, G14 ×2, G10KUP) alongside their existing unit; Cast rows now show name, badge, grade, role · unit, duty count and mood, and the Hub team page shows the roster unit + grade. No real names were added — only the public-service grade/unit structure attached to the existing fictional characters.
  - New pure module `app/src/game/counterRotation.ts` + 4 unit tests: two sessions per day (morning/afternoon), one officer + one clerk per session, least-served staff picked first (ties broken by longest since last duty), one officer and one clerk on rotating daily leave, tired/ready/leave moods, safe localStorage ledger `perkeso-keningau.counter-rotation.v1`.
  - Wired into Shift: counters come from `shiftSimConfig()` using the scheduled pair (the old scenario-only override was ignored by `QueueSimulation`); the pair is committed once per shift in `startShift()`; the briefing shows the fair rotation line; Cast shows the two-session schedule and each member's leave/tired state.
  - New browser check `app/scripts/rotation_check.mjs` passed: 17 rows/17 grades, 15 duty chips, morning pair Johan + Farah, reload shows afternoon pair Daniel + Azlan, ledger `next` 1 → 2, 0 errors. `npm test` 137 passed / 24 files; build passed; `shift_check`, `shift_tabs_check`, `ui_check`, `onboarding_check`, `community_check` all passed.

- [x] **Step 31 — Hari Bertemu Pelanggan (HBP): manager and enforcement head serve on the first Thursday (2026-12-23).**
  - Checked the official PERKESO Hari Bertemu Pelanggan pages: HBP is held at every PERKESO office on the **first Thursday of each month** (8.30 pagi – 4.30 petang) so the public can meet senior management.
  - Added `isHariBertemuPelanggan(date)` and `nextHariBertemuPelanggan(from)` to `counterRotation.ts`. On an HBP day the two counter sessions are served by the management pair: **Pengurus Diana (G22)** at Kaunter 1 in the morning and **Ketua Unit Penguatkuasaan Adrian (G20KUP)** in the afternoon, each with a fairly rotated clerk; regular officers skip HBP. `shiftEligibility()` adds the scheduled head to the relief pool so `ShiftGame` accepts the pair.
  - Cast roster now shows an HBP chip for Diana/Adrian (`HBP hari ini` / `HBP: Khamis pertama`) and the schedule line shows today's HBP or the next HBP date; the Shift briefing note is prefixed "Hari Bertemu Pelanggan".
  - Added unit + browser coverage: `counterRotation.test.ts` (5 tests incl. 2026 first Thursdays and next HBP 7/1/2027), `rotation_check.mjs` simulates 3 Dec 2026 and verifies Cast schedule, briefing, Diana morning shift and Adrian afternoon shift across reload. `npm test` **138 passed / 24 files**, build passed, `rotation_check`, `shift_check`, `shift_tabs_check`, `ui_check`, `onboarding_check`, `community_check` all passed.

- [x] **Step 32 — Staff profile labels above heads in 3D (2026-12-23).**
  - Added floating profile labels for all 17 fictional staff in the `#labels` layer: name · grade on the first line, position (jawatan) below (e.g. "Farhan G19 / Pegawai Penguatkuasaan"). They follow each actor's 3D head position every frame (seated staff lower, walkers at head height) and respect the existing labels toggle, now worded "Room & staff labels".
  - Decluttered rendering: nearest staff keep their label and overlapping farther labels fade out (7 of 17 visible in the default Entrance view instead of a 17-label pile-up); in the Shift view only the serving counter pair gets a floating profile. Verified in Chromium (`?labels=1&autoplay=0`): 17 label nodes, 7 non-overlapping visible, 0 errors; `ui_check` passed, 138 tests passed.

- [x] **Step 33 — Engagement research and roadmap (2026-12-23).**
  - Researched global retention benchmarks, Self-Determination Theory, the "one more turn" loop, Stardew Valley's non-coercive retention systems, cozy management comparisons, game feel/juice, FTUE practices, ethical/dark-pattern literature and Darkest Dungeon's stress/affliction model; checked PWA and IndexedDB docs through Context7 (`/vite-pwa/vite-plugin-pwa`, `/jakearchibald/idb`).
  - Wrote `docs/ENGAGEMENT_RESEARCH.md`: honest play-test diagnosis (onboarding clarity, early punishment toast, missing "tomorrow reason", staff lacking emotional layer, quiet feedback, no offline play), evidence with sources, a detailed design for the requested "Had Sabar Staf" (stressed → breaking point → supportive player response → recovery, with morning debrief and a rare virtue moment), a P0/P1/P2 roadmap and privacy-first local success metrics. No gameplay code changed in this step.

- [x] **Step 34 — P0 clarity pass + Had Sabar Staf (2026-12-23).**
  - P0: new-player one-tap practice button on the title (fresh profile only), next-goal strip (`Matlamat seterusnya · H1 … — 9 pelanggan · tenaga ≥35% · rekod …`), auto coach-mark tutorial on first shift start from the intro (Step 1/6, now includes a step on quick tasks and ticketless QMS guests), clearer QMS missed reason text.
  - Had Sabar Staf: new pure module `app/src/game/staffComposure.ts` (4 options, thresholds per difficulty, bilingual copy) wired into `ShiftGame.ts` (`updateStaffComposure`, `resolveStaffEvent`, stamina +12/+6/+2, stress tracking, supportive recovery, timeout auto-relief, score effects, mood in counter cards). New `#staff-event` glass card in 390×844 layout; counter labels show Tertekan / Nyaris pecah / Sokongan diterima; audio/haptic feedback and toast.
  - Tests: `app/tests/staffComposure.test.ts` (5 tests) — 143 tests / 25 files pass; `shift_check` updated for 1/6 tutorial; `shift_tabs_check`, `rotation_check`, `community_check`, `ui_check`, `onboarding_check`, `mobile_qa_check` all pass. New `app/scripts/staff_composure_check.mjs` passes: intro hint/goal, tutorial 1/6, break-point card, relief → recovered + supported count. Reviewed screenshots at 390×844.

- [x] **Step 35 — P1: Kisah Keningau journal, staff moments, story-day mapping fix (2026-12-23).**
  - Fixed `atDay()` in `stories.ts`: days 6–10 map to cases 0–4 and days 16–30 to cases 5–19, so all 20 stories are reachable (the old formula repeated cases 0–4 and never reached the last 5). Added `app/src/community/journal.ts`: local 20-card journal (`perkeso-keningau.journal.v1`), safe restore/save, five protection pillars, `caseIndexForDay()`.
  - Hub now has a **Kisah Keningau · N/20** button on home → journal screen grouped by pillar; locked cards show their day; passing a dialogue story collects its card with a "Kad kisah baharu dikumpul" hint. `staffMoments.ts` adds 17 bilingual fictional staff lines shown on the Hub team page when XP ≥ 80 or a repeated bond ≥ 2.
  - Tests: `journal.test.ts` + `staffMoments.test.ts` + stories mapping assertion → **149 tests / 27 files pass**. New `app/scripts/journal_check.mjs` passes (5 pillars, 20 locked → day 6 collects "Dua fail serupa", storage `{"heard":[0]}`, 2 staff moments after seeded XP/bond); `community_check`, `ui_check`, build all pass; screenshots reviewed at 390×844.

- [x] **Step 36 — P1/P2: offline PWA + juice pass (2026-12-23).**
  - `vite.config.ts` now has a build-only `keningau-offline-sw` plugin generating `dist/sw.js` with a content-hashed cache (`perkeso-keningau-<hash>`): precaches 35 app-shell/GLB/asset entries (~17 MB), network-first navigation with cached index fallback, cache-first assets with `ignoreVary`. `main.ts` registers it only in production; no new dependency added.
  - Added `app/scripts/offline_check.mjs`: online load → SW ready → 35 cached entries → `context.setOffline(true)` → reload still reaches `__OFFICE__.ready === true` on mobile viewport. Passed on preview and verified against live URL.
  - Juice pass: end-of-shift `#end-next-step` near-miss hint (e.g. "Kurang 1 pelanggan untuk lulus · Tenaga terendah 0% — perlu ≥35%. Tukar staf lebih awal.") and reduced-motion-safe pop animation for the result score/stars.
  - `npm test` 149 tests / 27 files; `shift_check` and `offline_check` pass; build generated new SW; screenshots reviewed.

- [x] **Step 37 — P2: office theme days + weekly Community Mission strip (2026-12-23).**
  - Added `app/src/game/officeCalendar.ts` (`officeThemeFor`, `nextOfficeTheme`): fictional office theme notes for Hari Pekerja (1 May), Kaamatan (30–31 May), Gawai (1–2 Jun), Merdeka (31 Aug), Hari Malaysia (16 Sep), labelled as fictional themes in-game.
  - Title screen now shows `#intro-theme` on a theme day and `#intro-weekly` with the weekly Community Mission progress (unlock message before Day 5; N/3 new days, "tiada penalti jika terlepas" / ★ Rakan komuniti after), refreshed when the hub closes. No network, no alerts/push.
  - Tests: `officeCalendar.test.ts` → 151 tests / 28 files pass. Browser check: fresh profile shows weekly unlock line + no theme; simulated 30 May 2026 shows "Hari Kaamatan", 0 overflow, 0 errors. Build passes.

- [x] **Step 38 — Visible Kisah Keningau board in the 3D office (2026-12-23).**
  - Added a procedural freestanding wall board in `OfficeUpgradesVisuals` (`upgrade_kisah_board`) on the left public wall beside the kiosks: dark navy frame + gold posts + five coloured panels; hidden at 0 cards and lights one panel per journal milestone (heard cards 1/5/9/14/20). Wired via `OfficeScene.applyCommunityProgress()` from `main.ts` on boot and whenever a story card is collected.
  - `journal_check.mjs` now also asserts `upgradeVisuals.communityLevel` 0 before collecting and 1 after day 6. Reviewed `renders/qa/board_public_left.png` (Kiosks view) with all five panels lit.
  - 151 tests / 28 files pass; build passes; refreshed `FINAL_RELEASE_REPORT.md` §7 and `docs/ENGAGEMENT_RESEARCH.md` status.

- [x] **Step 39 — Fix staff labels hidden by declutter, Hub jawatan, outdoor customers & passers-by (2026-12-23).**
  - Labels above heads: removed the overlap-deletion (which hid 10 of 17 labels). All 17 staff labels are always visible; overlapping labels stack upward with a teal leader line to the head (`--lead`), no overlaps in the entrance view; works in Shift view too.
  - Hub › Pasukan now shows **jawatan · unit · grade** per staff (e.g. "Diana · Pengurus · Pengurusan · G22").
  - Exterior: ticketed guests spawn along the outdoor path (z 11.9–15.5) and walk through the porch/door instead of appearing at the doorway; after leaving they walk out past the porch to z≈15.4 before removal. Added 3 low-cost ambient walkers (cloned existing customer prototypes + blob shadows) strolling on the path and across the porch, pausing at ends.
  - New `app/scripts/exterior_labels_check.mjs` passes; `e2e_check`, `shift_check`, 151 tests / 28 files pass; screenshots `renders/qa/labels_stacked_1440.png` and `exterior_walkers.png` reviewed.

- [x] **Step 40 — Exterior people flow rebuilt from open-source crowd research (2026-12-23).**
  - Reviewed the top 10 GitHub repositories for pedestrian/crowd flow (SUMO, pedsim_ros, PySocialForce, Menge, CrowdMaster, Horde, JuPedSim, Crowd.lab, unity-pedestrian-sim, cellular_automata) and documented the common principles in `docs/EXTERIOR_FLOW_RESEARCH.md`: flows between sources and sinks, distinct routes/speeds/phases, walking pairs, pauses at points of interest, leaving view before returning.
  - Rebuilt `CustomerSystem` ambient flow with 5 walkers: west→east frontage pass-by, east→west walking pair (staggered lanes), and two far-path visitors who walk to the porch, pause looking in, then walk back out and return. Recycled walkers hide off-screen then re-enter at the route start; guests also walk out to z≈15.4 before removal.
  - Updated `exterior_labels_check.mjs` to expect 5 exterior walkers. Verified movement over time (positions logged, visitor reversed at the door), screenshots `exterior_flow_1.png` / `exterior_flow_2.png` reviewed; 151 tests pass.

- [x] **Skala pemain di lobi dan warna pejabat (2026-12-29).**
  - Ukuran kotak pembatas selepas skinning meliputi 17 staf, empat model pelanggan dan pemain. Dengan skala pemain 0.95 sahaja, beza maksimum ketika berdiri masih 9.76%. Selepas pelarasan skala pelanggan, beza maksimum ialah 3.14% dalam 20 kombinasi tiket. Skala staf dan semua GLB kekal.
  - Fail emas berjalur biru tua dipasang pada tulang tangan kanan. Label mengikut skala, halo berjejari 0.30 dalam koordinat setempat dan ketinggian kasut pelanggan mengikut peralihan animasi duduk. Cahaya lobi lebih neutral.
  - `npm test` lulus 154 ujian dalam 29 fail. `npm run build` berjaya. Ujian empat tahap grafik, 17 label staf, bayang, navigasi dan penghantaran fail mudah alih lulus. Untuk ujian mudah alih, gunakan `USE_GPU=1 APP_URL='http://127.0.0.1:4173/?quality=low&intro=1' node scripts/floor_check.mjs` dari `app`. Pada tetapan lalai, masa tangkapan skrin boleh melepasi tempoh respons QMS.
  - [Jadual ukuran dan bukti visual](docs/visual-reference/coordinator/README.md) menyertakan perbandingan kamera tetap, pose berjalan dan semakan tempat duduk.
  - Versi GitHub menggunakan tema biru muda dan pencahayaan neutral. Kedua-dua repositori menjalankan ujian dan binaan. Hanya `game-kaunter-service` menerbitkan permainan melalui GitHub Pages.

- [x] **Tutorial syif pertama (2026-12-29).** Panel yang tertutup menyembunyikan tutorial ketika syif dijeda. Panel kini dibuka sepanjang tutorial dan kembali ke keadaan asal selepas langkah terakhir atau selepas pemain menekan Langkau. Semakan pelayar pada binaan produksi mengesahkan enam langkah di desktop, Langkau di telefon dan pengambilan fail di kedua-dua paparan. Ujian mudah alih menggunakan ketikan sebenar pada butang Langkau.
