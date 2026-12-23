# AGENTS.md — working instructions for the next agent

You are continuing the **PERKESO Keningau 3D Office Simulator**, a fictional training prototype. Phase 0 (foundation) is complete; a post-handover follow-up added first-run onboarding and a playable **Shift Challenge** preview. The `world-class-community-simulator` upgrade (merged to `master`, live on GitHub Pages) added the wired **Protect the Community** hub: 30-day campaign, human stories, employer inspections, outreach, knowledge engine and mobile runtime. Branch `remaster/stylized-3d-optimization` adds a stylized, optimized rendering foundation intended for Codex Cloud artistic refinement. Full Phase 1 is not started. Read this file first, then `PROGRESS.md`, `HANDOVER.md`, and the document relevant to your task: `docs/GRAPHICS_ARCHITECTURE.md`, `docs/ART_DIRECTION.md`, `docs/ASSET_INVENTORY.md`, `docs/BENCHMARK.md` and `docs/KNOWN_ISSUES.md` for graphics/performance work, or `docs/SHIFT_GAME.md` for gameplay.

## Non-negotiable rules

1. **Synthetic only.** Never add real employee/customer names, NRIC/IC numbers, addresses, phone numbers, case data, photos, or production records. All 17 staff and all guests are fictional. Badge codes and ticket numbers are synthetic.
2. **No production integration.** Do not connect to ASSIST, PERKESO, payroll, statutory, banking or identity systems. Do not add API calls, credentials or scraping.
3. **No unverified statutory logic.** Do not implement eligibility, contribution, benefit or enforcement decisions. If a future feature needs such logic, stop and record it in `PRD.md` as an unresolved business requirement requiring an authoritative source and sign-off.
4. **Do not present invented procedures as facts.** The queue categories, FIFO/alternating-counter policy, timings, layout dimensions and signage are Phase 0 placeholders. Label new synthetic rules clearly in-game and in docs.
5. **Do not overwrite unrelated projects or the supplied references.** `references/` is the user-supplied concept baseline (commit `48980fc`). Keep it untouched.
6. **Visual quality is mandatory.** After any visual change, render or screenshot, inspect the actual image, list defects and iterate. Do not use primitive humanoids as final-quality characters.
7. **Update docs with the work.** Every meaningful change updates `PROGRESS.md`; architectural decisions go in `TECH_STACK.md` or `HANDOVER.md`; new open questions go in `PRD.md`.
8. **Keep the invariant.** Exactly two counters are staffed at all times: **one officer + one clerk**, two distinct staff. See `app/src/sim/queue/QueueSimulation.ts` (`validateCounterStaffing`). Never silently relax it — including during Shift-game relief swaps.
9. **The Shift game is synthetic too.** Energy rates, fatigue thresholds, difficulty presets (Latihan/Piawai/Puncak), whole-shift minimum-energy rule, relief eligibility (officer = `Pegawai`; clerk = `Kerani`/general assistant; manager and unit head excluded), stars and rotation budget are invented game rules, not HR or operating policy. A late swap must not be able to erase an early energy dip: pass/stars use the minimum energy reached while serving, not final energy.
10. **Do not undo the rendering contract.** The canonical quality levels are `low`, `medium`, `high`, `ultra` (`lite`/`balanced` are compatibility aliases). Shipping GLBs are meshopt/WebP optimized and must retain all six character clips, animation channels, node order and validator-clean output. Any simplification, texture atlasing, shader or lighting change requires actual screenshot inspection plus `validate_assets`/`quality_check`.

## Environment facts (discovered 2026-12-19)

- Linux (CachyOS), kernel 7.3.9-2-cachyos, 16 threads (AMD Ryzen 7 7800X3D), ~30 GiB RAM.
- **NVIDIA RTX 4080 16 GB** is visible on PCI (`01:00.0`, AD103) and host kernel modules 620.85.02 are loaded. However the agent sandbox has **no `/dev/nvidia*` and no `/dev/dri`**, no `nvidia-smi` access and no capability to create device nodes. OpenGL is Mesa `llvmpipe`; CUDA devices are not available. Blender renders used **Cycles CPU**; browser tests used SwiftShader.
- Blender **5.3.1**, Node **26.13.1**, npm **12.2.3**, pnpm **12.16.1**, Python **3.14.10**, Git **2.56.1**, Chromium/Chrome **159**, Firefox **162**, ffmpeg, ImageMagick, rsvg-convert. Python has PIL and numpy but not bpy/trimesh/playwright.
- The home directory is read-only; npm's default cache fails. **Always export `npm_config_cache=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/cache/npm`** before installing npm packages (absolute path; repo is at `/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/perkeso-keningau-office-simulator`).
- Tool caches and the Blender user profile live outside the repo at `../.tools/` (sibling of the repo, in the workspace root). The repo itself is self-contained except for regenerating characters, which needs the MPFB profile and CC0 asset pack.

## Canonical conventions

### Coordinates

- Blender: X east(+)/west(−), Y rear(+)/entrance(−), Z up. Interior: X ∈ [−12, 12], Y ∈ [−9, 9], height 3.3 m. Interior floor at Z = 0.
- glTF / Three.js: `(x_three, y_three, z_three) = (x_blender, z_blender, −y_blender)`.
- Blender characters face **−Y** at rotation 0; in Three.js their model front is **+Z**. Yaw to face a direction `(dx, dz)` is `atan2(dx, dz)`. Yaw 0 faces the entrance (+Z), yaw π faces the counters (−Z).
- JSON layout data is in Blender coordinates and converted with `b2t()` in `app/src/data/layout.ts`. `app/src/data/office_layout.json` is a copy of `docs/data/office_layout.json`; regenerate both from `tools/blender/office_spec.py` after layout changes.

### Layout (authoritative summary; full details in `OFFICE_LAYOUT.md`)

- Entrance: centre X = 0, at Y = −9, 2.9 m wide.
- Public zone: Y ∈ [−9, −1.55]. Glazed screen at Y = −1.55; staff gate X ∈ [5.25, 6.20].
- Counters: X ∈ [−4.75, 4.75], centre Y = −1.78, top Z = 1.02. Counter 1 at X = −2.42 (officer); Counter 2 at X = +2.42 (clerk). Counter staff sit at Y = −0.70 and are drawn 0.28 m to the right of the station centre so they remain visible beside the monitors. Customers stand at Y = −2.72 facing +Y.
- Kiosks: (−11.30, −7.85) and (−11.30, −6.55), facing +X.
- Waiting seats: 16 linked seats, banks centred X = ±3.60, rows at Y = −4.75 (front) and Y = −6.65 (rear), four seats per row.
- Consultation tables: (−8.35, −4.75) and (−8.35, −3.10), radius 0.62 m, 3 chairs each.
- Workstations: 16 desks in 4 pods, centres X = ±2.70, Y = 0.55 and 2.95. Desk footprint 1.28 × 0.62 m at Z = 0.74. See `office_spec.py` for the exact desk/chair IDs.
- Rear: manager office X ∈ [−12, −6], Y ∈ [4.95, 9]; archive X ∈ [6, 12], Y ∈ [4.95, 9]; pantry X ∈ [−6, 6], Y ∈ [5.15, 9].
- Glass screen line and counter line block public movement; public navigation exists only in the public zone plus the entrance/doorway/porch.

### Queue domain

- `app/src/sim/queue/` is pure TypeScript and must stay independent of Three.js/DOM. It has four Queue demo scenarios (`calm`, `busy`, `surge`, `assisted`) plus a game-only `shift` scenario for the Shift Challenge, deterministic seeds, fixed 0.1 s time steps, base counters Daniel (officer) and Farah (clerk), FIFO waiting order and a work-conserving dispatcher that alternates between idle counters. Live relief staffing (`setCounterStaff`) and fatigue pacing (`setCounterServiceMultiplier`) are game hooks; `reset()` restores the base pair/paces.
- Ticket state machine: `checkin → waiting → called (approach) → serving → leaving → removed`. Waiting places: 3 lane places, then 16 seats, then 4 overflow places; if all are full the ticket waits in `checkin` with `heldForCapacity = true`.
- State is in `QueueSimulation`; 3D actors are driven by snapshots in `app/src/scene/CustomerSystem.ts`. Do not let 3D code mutate simulation state.

### Visual/asset conventions

- Environment GLB: `assets/gltf/environment/perkeso_keningau_office.glb` with 18 nodes named `OFC_*`. `OFC_Arch_Ceiling` hides for cutaway; `OFC_Arch_Glass` / glass materials use alpha blending; the rest are joined opaque collections. Node list in `docs/data/environment_export_stats.json`.
- Characters: 21 GLBs in `assets/gltf/characters/` named exactly after roster IDs (`staff_*`: 17, `customer_*`: 4). Each has 6 clips named `Idle`, `Walk`, `SitIdle`, `SitType`, `Talk`, `Serve`, a 53-bone `game_engine` rig, and alpha-clipped hair/brow/lash materials.
- Use reusable GLB assets, not primitives. Keep real-world metres and Z-up in Blender. All assets are local; no runtime CDN dependencies.
- UI palette: navy `#10243e`-ish glass, cream `#f7f1e4`, gold `#e2b665`; Manrope font (bundled via `@fontsource-variable/manrope`). Icons are CSS/Unicode-free shapes. Keep disclaimers visible.

## Commands you will need

### Web app

```bash
cd app
export npm_config_cache=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/cache/npm
npm install                 # already installed
npm run dev                 # http://127.0.0.1:4173/ (must be run as a managed background job if used by scripts)
npm run build               # tsc --noEmit + vite build → app/dist (copies GLBs into dist)
npm test                    # Vitest: 151 tests / 28 files (queue, nav, roster, shift, records, community, stories, inspection, knowledge)
node scripts/community_check.mjs    # Protect the Community hub: guide, team, practice, inspection travel, outreach, unlock
node scripts/rotation_check.mjs     # grades/units in Cast + fair morning/afternoon counter rotation
node scripts/staff_composure_check.mjs # newbie hint, next goal, auto tutorial, Had Sabar Staf card
node scripts/journal_check.mjs       # Kisah Keningau journal cards + staff moments
node scripts/offline_check.mjs      # service worker precache + offline reload (production build)
node scripts/exterior_labels_check.mjs # all 17 staff labels visible (no overlap) + exterior walkers + Hub jawatan/grade
node scripts/mobile_qa_check.mjs    # 320×568 / 390×844 / 568×320: overflow + 44 px targets
node scripts/staff_rounds_check.mjs # manager rounds, breaks, field-trip route
node scripts/e2e_check.mjs  # requires dev/preview server at 127.0.0.1:4173
node scripts/ui_check.mjs
node scripts/onboarding_check.mjs   # bare URL + help overlay
node scripts/shift_check.mjs        # Shift game UI flow + live-loop end
node scripts/shift_tabs_check.mjs   # Shift/Queue/Cast interplay and ?tab=shift&difficulty=peak
node scripts/shift_records_check.mjs # local best record persistence/reload/per-difficulty/failed run
node scripts/capture_showcase.mjs   # onboarding/help/Shift final screenshots
node scripts/benchmark.mjs ../renders/bench/web.json '?scenario=busy&autoplay=1&labels=0' 10
USE_GPU=1 node scripts/benchmark.mjs ../renders/bench/web_rtx.json '?scenario=busy&autoplay=1&labels=0' 30  # host RTX run
node scripts/validate_assets.mjs
node scripts/quality_check.mjs          # verifies real LOW/MEDIUM/HIGH/ULTRA renderer states + resource sharing
node scripts/optimize_gltf_assets.mjs   # copy-first meshopt/WebP optimization; skips already optimized files
node scripts/capture.mjs ../renders/web/shot.png '?autoplay=0' --view=counters --pause=1
```

Playwright scripts use `/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome` with SwiftShader flags; override with `CHROME_PATH`, `APP_URL`. They remove the loading overlay manually because under ~1 fps software rendering CSS fade transitions may not finish before screenshots.

### Blender environment

```bash
export BLENDER_USER_RESOURCES=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/blender-user
blender -b --python tools/blender/build_office.py          # build + save .blend + export office GLB (~35 s)
blender -b --python tools/blender/render_preview.py -- entrance ../.tools/cache/renders/test.png 16
blender -b --python tools/blender/render_final_environment.py -- entrance renders/environment/01_entrance_hero_populated.png 52 1
./scripts/render_environment_set.sh                         # full 10-render final evidence set (~15 min CPU)
```

Environment edits belong in `tools/blender/office_*.py` / `office_lib.py`; never hand-edit the joined export. After layout changes run `build_office.py` and copy `docs/data/office_layout.json` → `app/src/data/office_layout.json`.

### Textures (original, generated with PIL/numpy)

```bash
python3 tools/textures/make_environment_textures.py
python3 tools/textures/make_signs.py
python3 tools/textures/make_character_textures.py   # needs MPFB_DATA or ../.tools/.../mpfb/data
```

### Characters (MPFB)

The Blender profile with MPFB 2.0.18 and the 280 MB CC0 system asset pack is at `../.tools/blender-user`. If it is lost, download `add-on-mpfb-v2.0.18.zip` from the Blender extensions page and the asset pack from MakeHuman Community (see `docs/ASSET_LICENSES.md`), install/extract, then:

```bash
blender -b --python tools/blender/generate_characters.py                       # all 21 (~2 min)
blender -b --python tools/blender/generate_characters.py -- staff_daniel       # one
blender -b --python tools/blender/render_character_cards.py -- renders/characters/cards 18
python3 scripts/compose_cast_boards.py                                         # after cards exist
./scripts/render_character_evidence.sh                                        # cards + boards + storyboard
```

`tools/blender/character_lib.py` handles MPFB assembly, synthetic texture substitution, garment visibility masks, hair/scalp handling, lanyard+ID badge geometry, optional songkok geometry (present but disabled for Phase 0), and GLB export (modifiers applied, no teeth/tongue meshes, simplified shoes, 512 px hair, 256 px eyes).

## Repository map (where to change what)

- `app/src/main.ts` — UI wiring, loading, render loop, debug API, benchmark.
- `app/src/styles.css`, `app/index.html` — console design and static markup.
- `app/src/scene/OfficeScene.ts` — renderer, camera, lighting, quality application, adaptive resolution, environment loading/materials, view switching, memory stats.
- `app/src/scene/quality.ts` — functional LOW/MEDIUM/HIGH/ULTRA preset definitions.
- `app/src/scene/stylizedMaterials.ts` — shared semi-realistic band/rim/saturation shader patch.
- `app/src/scene/BlobShadowSystem.ts` — one instanced mesh for actor contact shadows.
- `app/src/scene/cameraViews.ts` — camera presets and descriptions.
- `app/src/scene/CharacterLibrary.ts` — character loading/cloning, animator, blob shadows.
- `app/src/scene/StaffSystem.ts` — placement of 17 staff with `Serve`/`SitType`/`SitIdle`.
- `app/src/scene/CustomerSystem.ts` — simulation-driven guest actors, path following, seating slides, kiosk spot reservations, exit/orphan cleanup, light separation. Guests spawn along the outdoor path and walk out past the porch to z≈15.4. Five ambient walkers follow external flow routes: frontage pass-by (recycled off-screen), a walking pair, and two path visitors pausing at the door then walking back out (`loop: reverse` / `recycle`). See `docs/EXTERIOR_FLOW_RESEARCH.md`.
- Staff labels are never hidden: overlapping labels stack upward with a leader line (`updateLabels` in main.ts); Hub › Pasukan shows role · unit · grade.
- `app/src/scene/navGrid.ts`, `publicNav.ts` — generic A* grid + public-zone walkability/obstacles/waypoints.
- `app/src/sim/queue/*` — isolated domain (never import Three.js here). Includes game-only `shift` scenario and live counter staffing/pace hooks.
- `app/src/game/ShiftGame.ts` — Shift Challenge rules, difficulty presets, whole-shift minimum energy, rotation/result state machine; pure logic over `QueueSimulation` (no DOM/Three.js imports). While a shift is running, `ShiftGame.tick` owns advancing its attached simulation; do not also `sim.tick` in the same frame.
- `app/src/scene/OfficeUpgradesVisuals.ts` — procedural 3D upgrades plus the `Kisah Keningau` wall board (`applyCommunity(heardCards)`): hidden at 0, panels light at 1/5/9/14/20 collected cards; wired via `scene.applyCommunityProgress()` from `main.ts`. Hidden by default, ~11 extra draws only when shown.
- `app/src/game/officeCalendar.ts` — fictional office theme days (Hari Pekerja, Kaamatan, Gawai, Merdeka, Malaysia) shown on the title screen; weekly Community Mission line (`#intro-weekly`, `#intro-theme`).
- `app/src/game/staffComposure.ts` — Had Sabar Staf (stressed → breaking point → supportive response → recovery), pure data/helpers; integrated in `ShiftGame.ts` and rendered as `#staff-event`.
- `app/src/game/counterRotation.ts` — fair counter-duty rotation (2 sessions pagi/petang, 1 officer + 1 clerk, rotating daily leave, tired/ready/leave mood, Hari Bertemu Pelanggan = first Thursday when manager (morning) and unit head (afternoon) take Kaunter 1); save `perkeso-keningau.counter-rotation.v1`.
- `app/src/game/shiftRecords.ts` — pure/safe local best-record conversion, ranking, parsing and storage helpers; main.ts wires it to `localStorage`.
- `app/src/data/roster.ts`, `layout.ts`, `office_layout.json` — roster, invariants, typed layout.
- `app/tests/*.test.ts` — queue/nav/roster invariants, 11 Shift-game tests and 4 Shift-record helper tests.
- `app/src/community/journal.ts` — Kisah Keningau journal (20 collectible story cards, `perkeso-keningau.journal.v1`); `stories.ts` maps dialogue days 6–10→cases 0–4 and 16–30→cases 5–19 (was dropping 5 cases). `staffMoments.ts` — 17 short bilingual staff moments unlocked by XP≥80 or a bond≥2.
- `app/src/community/` — Protect the Community: `knowledge.ts` (16 sourced records), `stories.ts` (20 bilingual cases + dialogue FSM), `inspectionGame.ts`/`inspection.ts` (8 fictional premises, Akta 4/800), `progression.ts` (units, energy, bonds; save `keningau-community-v2`), `hub.ts`/`hub.css` (dialog UI), `mobileRuntime.ts` (context-loss overlay + 2D fallback). Save for the shift campaign stays `perkeso-keningau.campaign.v1`.
- `app/scripts/*.mjs` — capture, e2e, ui, benchmark, validate, quality preset verification, GLB optimization, plus `community_check.mjs`, `mobile_qa_check.mjs`, `staff_rounds_check.mjs`, `staff_composure_check.mjs`, `journal_check.mjs`, `offline_check.mjs`.
- `app/vite.config.ts` — build-time `keningau-offline-sw` plugin writes `dist/sw.js` (cache name `perkeso-keningau-<hash>`, precaches app shell + GLBs + assets, network-first navigation); `main.ts` registers it only in production. Regenerate with `npm run build`; never hand-edit `dist/sw.js`.
- `tools/blender/office_lib.py` — primitives, materials, plant/leaf/_frond helpers, `LB` local-space builder.
- `tools/blender/office_architecture.py`, `office_public.py`, `office_staff.py`, `office_rear.py`, `office_furniture.py`, `office_spec.py`, `office_export.py`.
- `tools/blender/char_animations.py` — all six clips.
- `docs/data/*` — machine-generated layout/stats JSON used by docs and tests.
- `renders/bench/*` — benchmark and validator outputs; `renders/qa/` is git-ignored QA-only screenshots.
- `docs/SHIFT_GAME.md` — single source of truth for the game's rules, tuning, evidence and limitations.
- `docs/RENDERING_TECHNIQUES.md`, `docs/AI_MODEL_NOTES.md` — how the approved look is produced (do not change it casually) and the Codex Astra model notes.
- `PERKESO_KNOWLEDGE_SOURCES.md`, `GAME_DESIGN_V2.md`, `HEALTH_OF_PROJECT.md`, `MOBILE_QA_REPORT.md`, `PERFORMANCE_REPORT.md`, `FINAL_RELEASE_REPORT.md` — community knowledge provenance, design, health and QA/release evidence.

## Gotchas learned in Phase 0

- **Web camera framing**: the right console overlays ~28% of a 1440 px viewport. Service-counter and top-down presets are shifted to keep the scene left of the console. Check new views at 1440×900 and 1280×800.
- **Software WebGL loading overlay**: `.loading.is-done` transition can remain visible under extreme slow rendering; `main.ts` removes/hides the overlay after 900 ms, and automation also removes `#loading`. Do not treat milky screenshots as lighting bugs without checking overlay presence.
- **Counter staff visibility**: seated actors are short relative to counters; in Three.js staff are lifted 0.10–0.13 m and the counter pair sits 0.28 m right of their station centre. In Blender populating renders, apply the same offsets, set `arm.rotation_mode = 'XYZ'` before setting rotation on imported GLBs, and remember imported GLBs face −Y at rotation 0.
- **Blender-imported GLB actions**: imported armatures may be in quaternion rotation mode; always set `rotation_mode='XYZ'` before `rotation_euler`. Animations land in NLA tracks; mute NLA tracks and assign the desired action as active (helper `set_clip` in the render scripts).
- **Blender leaks / edits**: `build_office.py` saves the editable `.blend` and then joins / exports, so the joined state is not saved. Never save after `export_glb()`.
- **Glass and emissive materials in Three.js**: `OfficeScene` lowers sign emissive intensity and makes leaf materials double-sided; keep this when changing the exporter.
- **Character GLB size**: huge MPFB teeth/tongue/shoe textures were the main payload. They are deliberately dropped. Don't reintroduce them without size checks.
- **Hair atlases**: each hair style (short01–04, long01, ponytail01, bob02) needs its own recoloured atlas. Sharing one texture across styles produced bald/transparent patches; the mapping lives at the end of `char_specs.py` and in the `make_character_textures.py` hair loop. Customer outfits are office-casual blazer/shirt sets; unused casual T-shirt textures contain a stock graphic and are not used. `songkok=False` for Rahman after fit issues.
- **Evidence scripts**: `scripts/render_environment_set.sh`, `scripts/render_character_evidence.sh`, `scripts/compose_cast_boards.py`, `scripts/compose_animation_storyboard.py`, `app/scripts/capture.mjs`, `benchmark.mjs`, `e2e_check.mjs`, `ui_check.mjs`, `validate_assets.mjs` are the canonical evidence pipeline. Background render jobs in this sandbox once stalled without an active Blender process; run long render sets in the foreground or be ready to resume with `SKIP_EXISTING=1`.
- **No homepage/API endpoints**: all functionality is client-side; there is no server or database. Don't add one without a PRD update.
- **Shift timing**: the render loop uses a 0.1 s visual animation dt but a separate simulation dt (capped 1 s) so the 120 s shift clock stays near wall time under software WebGL. With a Shift running, the queue advances only through `shiftGame.tick(...)`; `scene.staffSystem.applyCounters(snapshot.counters)` keeps the 3D actors, counter cards and Cast labels aligned after a relief swap. Pass and star logic use `minCounterEnergy` (lowest energy while serving during the whole shift), not final energy.
- **Shift records**: best records are saved locally under `perkeso-keningau.shift.records.v2` and only for passed runs that beat the existing record (stars → minimum energy → lower average wait → served). `main.ts` calls `recordShiftCompletion()` at both end transitions (live loop and `stepSimulation`). `shiftRecords.ts` must keep validating untrusted stored data and degrading safely when storage is missing/throwing. There is no clear/export UI; synthetic scores only, no personal data.
- **Shift scenario visibility**: `shift` has `gameOnly: true`; the Queue dropdown is built from `SCENARIOS.filter(s => !s.gameOnly)` plus a disabled entry. If you add a new scenario, decide whether it belongs in the Queue demo or only the game. Difficulty is a game-layer config (`SHIFT_DIFFICULTIES`, `shiftDifficulty(id).config`), selected in the Shift tab or via `?difficulty=`; the selected preset is locked while running and buttons reset to a briefing when changed between shifts.
- **Follow-up checks**: `onboarding_check.mjs`, `shift_check.mjs`, `shift_tabs_check.mjs` and `shift_records_check.mjs` are required after touching overlays, Shift UI, roster labels, scenario selection, difficulty presets, the minimum-energy rule, records or the game loop. QA screenshots are intentionally written to ignored `renders/qa/`; curated evidence is `renders/web/13`–`18` from `capture_showcase.mjs`.
- **Meshopt/WebP assets**: GLB loaders must call `loader.setMeshoptDecoder(MeshoptDecoder)`. `optimize_gltf_assets.mjs` is idempotent and refuses replacement when clips/channels/node order or validator status regress. Runtime character texture/material sharing is fingerprint-based; unnamed textures are never deduplicated.
- **Graphics regression checks**: after changing `quality.ts`, `stylizedMaterials.ts`, lighting, shadows, asset compression or resource sharing, run `quality_check.mjs`, inspect entrance/counters/top screenshots at HIGH plus entrance at LOW, and update `docs/BENCHMARK.md` / `docs/visual-reference/` when the intended look changes.
- **WebGL MSAA limitation**: the antialias context attribute is fixed at renderer creation. Runtime quality changes cannot truly toggle MSAA; use pixel ratio, shadows, lights and material settings instead.

## Protect the Community upgrade gotchas

- `hub.ts` must stay imported from `main.ts` (via `launchCommunity`) — if it is dropped, Vite never resolves `hub.css` and the hub silently disappears from the build.
- Hub entry points: `#intro-community-btn` (title) and `#help-open-community` (help overlay); `visibleOverlay()` must include `#community[open]` so gameplay pauses correctly.
- Hub unlock = `campaignProgress.dayStars.day_5 > 0` (passing Day 5 at the counter). Shift reputation hook is `afterShift(...)` in `recordShiftCompletion()`.
- Field trips call `staffSystem.setFieldTrip(id, away)` through the hub `travel` callback; Johan/Farhan are the only inspectors.
- `hub.css` is a separate dialog layer; never restyle the 3D scene to fit it.
- Counter rotation: the Shift's counters come from `shiftSimConfig()` (not `scenario.counters`, which `QueueSimulation` ignores); `activeDutyPair` is picked at shift initialisation and committed once in `startShift()`. On Hari Bertemu Pelanggan (first Thursday of the month) the pair is Diana/Adrian and `shiftEligibility()` adds the scheduled head to the relief pool.
- Community save is `keningau-community-v2`, shift campaign save is `perkeso-keningau.campaign.v1`; tests cover malformed/blocked storage.

## Current state and next steps

Phase 0 is complete, the follow-up usability pass provides onboarding + the playable Shift mini-game, the remaster branch provides an optimized stylized rendering foundation, and **Protect the Community** is live on GitHub Pages (`kamkikorich.github.io/game-kaunter-service/`; `master` and `feature/world-class-community-simulator` match). **Host-level real-GPU validation is still the top open verification step**: all current browser numbers are SwiftShader software-WebGL comparisons. Read `HEALTH_OF_PROJECT.md` and `FINAL_RELEASE_REPORT.md` first; security/statutory claims live in `PERKESO_KNOWLEDGE_SOURCES.md` (`skbbk-local` stays `REQUIRES_DOMAIN_REVIEW`). Codex Cloud should begin with `docs/GRAPHICS_ARCHITECTURE.md`, `docs/ART_DIRECTION.md`, `docs/ASSET_INVENTORY.md`, `docs/BENCHMARK.md`, `docs/KNOWN_ISSUES.md` and `docs/RENDERING_TECHNIQUES.md`, then refine art without breaking gameplay, assets or the rendering contract. Keep docs truthful when you change things: update status, metrics, defects and evidence.
