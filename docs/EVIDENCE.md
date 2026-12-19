# Evidence Index — Phase 0 + follow-up

- **Compiled:** 2026-12-19 (Asia/Kuching), refreshed after the onboarding + Shift game follow-up.
- **Status:** Final Phase 0 evidence set plus the follow-up preview (onboarding, help, Shift Challenge with difficulty presets, whole-shift minimum energy and locally saved best records); web captures regenerated against the current production build. QA-only screenshots from check scripts live in git-ignored `renders/qa/`.
- **Raw files:** `renders/` and `renders/bench/`.
- **Software-only caveat:** all browser evidence uses **headless Chromium with SwiftShader software WebGL**; all Blender evidence uses **Cycles CPU**. The RTX 4080 was not accessible in the sandbox. See `docs/PERFORMANCE.md`.

---

## 1. Environment stills (Blender 5.3.1, Cycles CPU, 1600×900)

All final renders were inspected. Populated renders use synthetic staff at their assigned places plus the busy-demo guest arrangement. Earlier character renders had visible hair-atlas defects; those files were re-rendered after the fixes in `tools/blender/char_specs.py`, `character_lib.py` and `tools/textures/make_character_textures.py`.

| # | File | View | Populated | Samples | Wall / Cycles time |
| --- | --- | --- | --- | --- | --- |
| 1 | [renders/environment/01_entrance_hero_populated.png](../renders/environment/01_entrance_hero_populated.png) | Entrance hero | 17 staff + 8 guests | 52 | 106 s / 56.1 s |
| 2 | [renders/environment/02_public_left_kiosks_consult.png](../renders/environment/02_public_left_kiosks_consult.png) | Public left views | — | 52 | 51 s / 49.7 s |
| 3 | [renders/environment/03_staff_floor_populated.png](../renders/environment/03_staff_floor_populated.png) | Staff floor | Staff | 48 | 92 s / 42.3 s |
| 4 | [renders/environment/04_counter_service_populated.png](../renders/environment/04_counter_service_populated.png) | Counter service | Staff + guests | 48 | 97 s / 45.4 s |
| 5 | [renders/environment/05_manager_office.png](../renders/environment/05_manager_office.png) | Manager office | — | 52 | 44 s / 42.5 s |
| 6 | [renders/environment/06_document_archive.png](../renders/environment/06_document_archive.png) | Document archive | — | 52 | 45 s / 44.1 s |
| 7 | [renders/environment/07_cutaway_floorplan_populated.png](../renders/environment/07_cutaway_floorplan_populated.png) | Cutaway floor plan | Staff + guests | 44 | 75 s / 24.5 s |
| 8 | [renders/environment/08_exterior_entrance.png](../renders/environment/08_exterior_entrance.png) | Exterior approach | — | 52 | 37 s / 35.5 s |
| 9 | [renders/environment/09_consultation_tables.png](../renders/environment/09_consultation_tables.png) | Consultation corner | — | 44 | 49 s / 47.7 s |
| 10 | [renders/environment/10_staff_pantry.png](../renders/environment/10_staff_pantry.png) | Pantry kitchen run | — | 44 | 41 s / 40.1 s |

Notes:
- The hero and counter stills show the two-counter layout, the central queue lane, and the seating/greeting positions. Customers at the counters are synthetic guests in office-casual clothing (no real people, no T-shirt graphic).
- `05_manager_office.png` and `03_staff_floor_populated.png` were rendered with the final empty office and staff set respectively; Diana is not imported in the empty manager still (she is present in the web manager view `renders/web/07_explore_manager.png`).
- The floor plan renders the full footprint after the orthographic camera was widened (ortho scale 33.5 m) to include the rear rooms and entrance.
- Timing file: `renders/bench/blender_cpu_renders.jsonl`. Because a background job stalled between renders in this sandbox, four earlier entries were restored from their logs and the file was rebuilt; all ten images exist and were reviewed.

---

## 2. Character evidence

| Output | Details |
| --- | --- |
| [renders/characters/staff_prototypes_17.png](../renders/characters/staff_prototypes_17.png) | 2398×2196 roster board: all 17 front-row staff cards with names, roles, synthetic badges and placement; summary counts (9 female, 8 male, 1 manager, 2 counter staff, 14 pod desks). |
| [renders/characters/customer_prototypes_4.png](../renders/characters/customer_prototypes_4.png) | 1798×989 board: Tetamu A–D in office-casual blazer/shirt outfits (no lanyards, no stock T-shirt graphics). |
| [renders/characters/animation_storyboard.png](../renders/characters/animation_storyboard.png) | 1800×1000 six-frame storyboard: Idle, Walk, SitIdle, SitType, Talk, Serve with durations and one-line descriptions, exported clip names. |
| `renders/characters/cards/*.png` | 21 individual 420×600 studio cards used to compose the boards (one per staff/customer GLB); `cards/timings.json` lists per-card render seconds. |
| Character regeneration log | `../.tools/cache/generate_all.log` (outside repo) records 21 successful `DONE` lines (178 s), plus harmless missing-thumbnail-cache and MeshOptimizer notices. |

**Review findings resolved in this final pass**
1. **Hair UV atlas mismatch:** `hair_black.png` had been overwritten by multiple source hair atlases, and short/long styles sampled the wrong texture — producing sparse/bald-looking hair in early cards. Fixed with one recoloured atlas per hair style and `HAIR_TEXTURES` mapping in `char_specs.py`; all staff/customer cards and populated renders were regenerated.
2. **Customer T-shirt graphic:** CC0 casual T-shirts retained a stock chest graphic and misclassified UV islands. Customers were switched to clean office-casual blazer/shirt outfits; final boards/screenshots show no stock graphic.
3. **Songkok fit:** a songkok on Rahman was tested with head-bone placement; even after attachment fixes it did not sit naturally with the stock hair, so it was disabled for Phase 0. Rahman now wears the standard short hairstyle.
4. **Asset validation:** still 22 GLBs with 0 errors and only structural skinned-mesh warnings (164 `NODE_SKINNED_MESH_NON_ROOT`).

**Still visible (prototype-level) limitations**: stock MPFB side-swept fringes can cover one eye; faces are generic; lanyard geometry can read as thin straps across the neck/ear area; hair uses alpha cards that can look speckled in close-up browser views; no facial animation. These are documented in `CHARACTERS.md` and `PROGRESS.md`.

---

## 3. Web screenshots (production build, 1440×900, Chromium 159 / SwiftShader)

All UI screenshots were captured from `npm run build` output served by `vite preview` with the final GLBs. The raw scene image hides the console. Console state: production build, `High` quality forced for screenshot consistency, SwiftShader renderer; no page errors.

| # | File | What it shows |
| --- | --- | --- |
| 1 | [renders/web/01_explore_entrance.png](../renders/web/01_explore_entrance.png) | Default Explore tab / Entrance view, labels off, requirements checklist, final cast in the office. |
| 2 | [renders/web/02_explore_kiosks.png](../renders/web/02_explore_kiosks.png) | Left public side: kiosks, consultation tables, waiting banks. |
| 3 | [renders/web/03_explore_counters.png](../renders/web/03_explore_counters.png) | Service counters with customers and the two counter staff visible above/beside monitors. |
| 4 | [renders/web/04_explore_topdown_labels.png](../renders/web/04_explore_topdown_labels.png) | Cutaway floor plan with public labels and top-only room labels. |
| 5 | [renders/web/05_queue_demo_busy.png](../renders/web/05_queue_demo_busy.png) | Queue demo at 60 s simulated in the busy scenario: 10 waiting, 7 seated, 2 completed, 13 active, 2 counters staffed by Daniel (officer) and Farah (clerk); 3D guests in lane, seats and at counters. |
| 6 | [renders/web/06_cast_roster.png](../renders/web/06_cast_roster.png) | Cast tab roster cards, counts and assigned locations. |
| 7 | [renders/web/07_explore_manager.png](../renders/web/07_explore_manager.png) | Manager's office with Diana seated at the desk. |
| 8 | [renders/web/08_explore_archive.png](../renders/web/08_explore_archive.png) | Archive interior with synthetic boxes/files and ladder. |
| 9 | [renders/web/09_explore_staff_floor.png](../renders/web/09_explore_staff_floor.png) | Staff workstation floor, pantry and lockers. |
| 10 | [renders/web/10_explore_exterior.png](../renders/web/10_explore_exterior.png) | Exterior approach view. |
| 11 | [renders/web/11_explore_pantry.png](../renders/web/11_explore_pantry.png) | Pantry view. |
| 12 | [renders/web/12_explore_consult.png](../renders/web/12_explore_consult.png) | Consultation tables view. |
| 13 | [renders/web/13_onboarding_welcome.png](../renders/web/13_onboarding_welcome.png) | Bare-URL welcome card in Malay: primary **Main Shift Challenge** CTA (2 minutes, 3 difficulty levels), Queue demo and Explore choices, synthetic/fictional notice. The scene is blurred behind the focus-trapped overlay. |
| 14 | [renders/web/14_help_guide.png](../renders/web/14_help_guide.png) | In-app help guide (`?` button/key): Shift rules including the whole-shift minimum and difficulty presets, Explore, Queue demo, Cast, prototype limits and buttons to open Queue/Shift. |
| 15 | [renders/web/15_shift_briefing.png](../renders/web/15_shift_briefing.png) | Shift tab at 02:00 briefing with Latihan / Piawai / Puncak difficulty buttons (Piawai active): objective for Piawai (9 guests, whole-shift minimum ≥35%), whole-shift minimum wording, energy and rotation rules, a star-criteria row, Mula Syif, five metric tiles (including Tenaga min), the local-record line, both counter cards and relief dropdowns. |
| 16 | [renders/web/16_shift_in_progress.png](../renders/web/16_shift_in_progress.png) | Mid-shift, paused for a staged capture: 01:21 left, 2/9 served, both counters at 67% energy (Cergas), live whole-shift minimum 67%, Piawai difficulty locked, three rotations left. |
| 17 | [renders/web/17_shift_rotated.png](../renders/web/17_shift_rotated.png) | Mid-shift after two timely relief swaps (at 64 s): Puan Melissa R. (officer) and Encik Azlan H. (clerk) at the counters, fresh energy bars, 4/9 served, whole-shift minimum 46%, 1 rotation left, 00:56 on the clock (paused). |
| 18 | [renders/web/18_shift_passed.png](../renders/web/18_shift_passed.png) | Winning result on Piawai: **Syif lulus**, 3 stars, 10/9 served, avg wait 41 s, whole-shift minimum energy 45.6% (required ≥35%), 2/3 rotations used; the result card and briefing show the updated local best record (★★★ · min 45.6% · avg 41 s). 3D scene shows the relieved pair at 52% current energy. |
| 19 | [renders/web/raw_web_scene_entrance.png](../renders/web/raw_web_scene_entrance.png) | Console hidden: raw runtime scene at entrance view. |

Earlier exploratory/probe screenshots were removed so the evidence folder contains only curated images (18 numbered screenshots plus the raw scene). UI panels restate "Fictional prototype", "Synthetic data only" and the not-official-plan note; the renderer/fps footer honestly reports SwiftShader software rendering. Screenshots 16–18 were staged with debug time-stepping and debug `rotateShift` calls (paused state visible in 16/17) to obtain deterministic evidence; `shift_check.mjs` separately exercises real UI clicks and a live main-loop finish, and switches the three difficulty presets through their real buttons. `shift_records_check.mjs` verifies local record persistence and failed-run rejection (no screenshots).

**Runtime state note:** in the queue screenshot the simulation is paused at 60 s (Play button visible) after the capture script advanced the scenario in 10 s chunks and settled the visual actors. At 4× playback, actor animation time does not match simulation speed (documented limitation).

---

## 4. Benchmarks and validation outputs

| Artifact | Content |
| --- | --- |
| `renders/bench/web_swiftshader_lite_1440x900.json` | 1.09 fps avg, 921.63 ms avg frame, p95 999.9 ms, 541 draw calls, 941,804 tris, load-to-ready 7.05 s. |
| `renders/bench/web_swiftshader_balanced_1440x900.json` | 0.89 fps, 1128.51 ms avg frame, 1383.2 ms p95, 1055 draw calls (shadows), 1,848,234 tris, load 8.96 s. |
| `renders/bench/web_swiftshader_high_1440x900.json` | 0.91 fps, 1097.57 ms avg frame, 1055 draw calls, 1,848,234 tris, load 7.38 s. |
| `renders/bench/web_swiftshader_lite_1280x720.json` | 1.62 fps, 616.64 ms avg frame, 547 draw calls, 943,488 tris, load 6.70 s. |
| `renders/bench/gltf_validation.json` | Khronos glTF Validator report for 22 GLBs: 0 errors, 164 warnings (all `NODE_SKINNED_MESH_NON_ROOT`), plus info fields. |
| `renders/bench/hardware_probe.txt` | GPU/device/CPU/kernel/tool version evidence showing the RTX 4080 at PCI `01:00.0` but no `/dev/nvidia*` or `/dev/dri`, and Cycles listing CPU only. |
| `renders/bench/blender_cpu_renders.jsonl` | Final 10-render timing table. |
| `renders/bench/tsc_check.txt` | `npx tsc --noEmit` → EXIT=0. |
| `renders/bench/vitest_run.txt` | 5 test files, 38 tests passed, EXIT=0. |
| `renders/bench/e2e_check.txt` | Full E2E log; ends `E2E_RESULT PASS`. 17 staff actors, busy scenario over 180 s: 10 completed, 22 guest actors, no misplaced actors, no errors. |
| `renders/bench/ui_check.txt` | Full UI control log; ends with `errors []` (tabs, scenario, play/pause, +5 s, speed, reset, views, labels/cutaway, quality, top view, cast, Esc collapse). |
| `renders/bench/onboarding_check.txt` | Bare-URL welcome, focus trap, help button/Escape and `?` shortcut; ends `ONBOARDING_RESULT PASS`. |
| `renders/bench/shift_check.txt` | Shift start, pause, real UI relief rotation, debug-stepped finish, replay, live main-loop 120 s finish at 4×, and Latihan/Piawai/Puncak selection through real buttons (targets 8/9/10, rotation budgets 3/3/2, live minimum tile); ends `SHIFT_UI_RESULT PASS`. |
| `renders/bench/shift_tabs_check.txt` | Shift/Queue/Cast interplay, live relief names, roster location labels, scenario switch and direct `?tab=shift&difficulty=peak` (target 10); ends `SHIFT_TABS_RESULT PASS`. |
| `renders/bench/shift_records_check.txt` | Passed Latihan run creates and displays a local record, survives reload, Puncak has no record and a failed Puncak run does not create one; ends `SHIFT_RECORDS_RESULT PASS`. |
| `renders/bench/capture_showcase_step4.txt` | Final production capture run log; winning Piawai showcase with 3 stars, minimum 45.6% and local-record line. |

The web numbers are **SwiftShader software** measurements and do not validate the RTX performance target. The host RTX 4080 protocol is in `docs/PERFORMANCE.md` §5.

---

## 5. Evidence of requirements coverage (quick map)

| Requirement | Evidence |
| --- | --- |
| Entrance directly faces waiting seats and counters | Render 01/04, screenshot 01/05, `OFFICE_LAYOUT.md` |
| Exactly two counter staff: one officer + one clerk | Runtime counter cards in screenshot 05, tests (`queue.test.ts`, `roster.test.ts`), code invariant |
| Kiosks left of entrance | Render 02, screenshot 02, `publicNav` kiosk points |
| Consultation tables on the left | Render 09, screenshot 02/12 |
| Staff workstations middle/rear | Render 03, screenshot 09; 16 pod desks + manager |
| Manager office rear | Render 05, screenshot 07 |
| Archive/file storage rear | Render 06, screenshot 08 |
| 9F/8M staff roster with roles | `CHARACTERS.md`, staff board, Cast UI screenshot 06 |
| Reusable staff/customer characters | 21 GLBs + 21 cards + boards; `CHARACTERS.md` |
| Animations/navigation foundations | Storyboard, `app/tests/nav.test.ts`, E2E actor checks |
| Isolated queue prototype | `sim/queue`, 38 tests total, screenshot 05, E2E log |
| Onboarding/help | Screenshots 13–14, `onboarding_check.txt`, `app/index.html`/`main.ts` |
| Playable Shift preview + difficulties + whole-shift minimum + local records | Screenshots 15–18, `docs/SHIFT_GAME.md`, `tests/shift.test.ts` (11 tests), `tests/shiftRecords.test.ts` (4 tests), `shift_check.txt`, `shift_tabs_check.txt`, `shift_records_check.txt` |
| Counter relief hook (synthetic) | `QueueSimulation.setCounterStaff`, Shift `rotate()` tests, screenshots 17–18 |
| Visual evidence | 10 environment renders, 3 boards/sheet, 18 numbered web screenshots + raw scene (19 files) |
| Performance evaluation | `docs/PERFORMANCE.md` (CPU/software complete; host GPU open) |
| Honest unresolved business requirements | `PRD.md` §6, `CUSTOMER_SCENARIOS.md` §8, `PROGRESS.md` §7 |

---

## 6. What is not evidenced

- No real RTX 4080 fps measurement (blocked by sandbox device isolation); no CUDA/OptiX/EEVEE timings.
- No real-world correctness validation of office procedures, categorisation or timings — they are fictional.
- No formal accessibility audit (WCAG/axe), cross-browser Firefox/Safari test, mobile-device test, or load testing.
- No automated screenshot-diff regression suite; images were inspected manually.
- No audio, voice, dialogue or narrative content.
- No usability testing with real users; no approval of the fictional PERKESO framing. The Shift balance was tuned on deterministic runs, not playtests; the winning screenshots were staged with debug time-steps and debug rotation calls rather than manual play.
- Local records were verified only in Chromium with a normal localStorage profile; storage-blocked/private-mode behaviour is unit-tested at the helper level, and no cross-browser or cross-device persistence is evidenced.
- No RTX 4080 performance, no production integration, no real-data correctness validation.
