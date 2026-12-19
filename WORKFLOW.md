# Workflow — building, validating and evidencing the simulator

This is the reproducible operating manual for Phase 0. Commands assume the repository is at:

```text
/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/perkeso-keningau-office-simulator
```

and the shared tool cache is at:

```text
/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools
```

---

## 1. Environment bootstrap

### Required tools

- **Blender 5.3.x** (`/usr/bin/blender` here) with Cycles CPU.
- **Node.js ≥ 20**, npm or pnpm. This workspace used Node 26.13.1 / npm 12.2.3.
- **Chromium/Chrome** for browser checks. Here: `/home/walt/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome` and system Chromium/Chrome 159.
- **Python 3** with PIL and numpy for texture generation and cast-board compositing.
- ffmpeg/ImageMagick optionally for contact sheets.

### Workspace-specific setup

```bash
export npm_config_cache=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/cache/npm
export BLENDER_USER_RESOURCES=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/blender-user
```

- The home directory is read-only; do not use the default npm cache.
- The Blender user profile contains **MPFB 2.0.18** and the 280 MB **CC0 MakeHuman system asset pack**. It is outside the repo so the repository stays lean. To rebuild it, install `add-on-mpfb-v2.0.18.zip` from <https://extensions.blender.org/add-ons/mpfb/> into that profile and extract the asset pack from MakeHuman Community (<https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html>) into the MPFB user data directory. See `docs/ASSET_LICENSES.md`.
- Host GPU access is not available inside the build sandbox. Cycles CPU and SwiftShader are used for all Phase 0 evidence. Do not state that an RTX 4080 run happened unless it was observed on a GPU-enabled host.

Install web dependencies once:

```bash
cd app
export npm_config_cache=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/cache/npm
npm install
```

---

## 2. Repository pipeline overview

```
tools/textures/make_*.py
        │  original PNG/JPG textures (signs, floor, fabric, badges, clothing recolours)
        ▼
tools/blender/office_spec.py  ──►  docs/data/office_layout.json ──► app/src/data/office_layout.json
        │
        ▼
tools/blender/build_office.py ──► assets/source/blender/environment/perkeso_keningau_office.blend
        │                          assets/gltf/environment/perkeso_keningau_office.glb
        │                          docs/data/environment_export_stats.json
        ▼
tools/blender/generate_characters.py (MPFB) ──► assets/source/blender/characters/*.blend
        │                                     assets/gltf/characters/*.glb
        │                                     docs/data/character_export_stats.json
        ▼
app/src/data/roster.ts  +  app/src/sim/queue/*  +  app/src/game/ShiftGame.ts  (pure domain/game logic)
        │
        ▼
app/src/scene/*  (Three.js)
        │
        ▼
app/src/main.ts  (console UI, Shift UI, onboarding/help, render loop)
        │  Vite dev/build (publicDir = ../assets/gltf)
        ▼
browser app at http://127.0.0.1:4173/
        │
        ├─ unit tests (Vitest)      app/tests/*.test.ts
        ├─ E2E checks               app/scripts/e2e_check.mjs, ui_check.mjs
        ├─ onboarding/game checks   app/scripts/{onboarding,shift,shift_tabs,shift_records}_check.mjs
        ├─ capture                  app/scripts/capture.mjs, capture_showcase.mjs
        ├─ benchmark                app/scripts/benchmark.mjs
        └─ validation               app/scripts/validate_assets.mjs
        ▼
renders/ (evidence), docs/ (reports), PROGRESS.md / HANDOVER.md
```

---

## 3. The normal inner loop (web)

```bash
cd app
export npm_config_cache=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/cache/npm
npm run dev        # leave running as a managed background job; http://127.0.0.1:4173/
# edit app/src/**, tests...
npx tsc --noEmit
npm test
npm run build
node scripts/e2e_check.mjs
node scripts/ui_check.mjs
node scripts/onboarding_check.mjs
node scripts/shift_check.mjs
node scripts/shift_tabs_check.mjs
node scripts/shift_records_check.mjs
```

Quality gates before committing:

1. TypeScript clean.
2. All unit tests pass (queue/nav/roster/shift) and any new tests for new features.
3. Browser e2e, UI, onboarding and Shift checks pass with zero console/page errors.
4. Screenshot inspection for visual changes — the actual image, not just "the test passed".
5. Docs updated: `PROGRESS.md` always; `HANDOVER.md`/`TECH_STACK.md` for architecture changes; `PRD.md` for new open questions.

Development URL parameters are useful for reproducible states: `?autoplay=0&scenario=busy&view=counters&tab=queue&labels=1&quality=balanced`, or `?tab=shift&autoplay=0&quality=high` for the Shift briefing. The debug API `window.__OFFICE__` exposes `setView`, `setTab`, `selectScenario`, `setPaused`, `setSpeed`, `step`, `settle`, `reset`, `setCutaway`, `setLabels`, `setQuality`, `getSnapshot`, `getEvents`, `getStats`, `runBenchmark`, plus `getShiftState`, `startShift`, `rotateShift`.

**Note on software rendering:** at ~1 fps, CSS fades may not complete before an automated screenshot. The app hides the loading overlay via a timeout; capture scripts also remove `#loading`. Use `await page.evaluate(() => window.__OFFICE__.settle(seconds))` to advance actor movement without waiting for real-time frames.

---

## 4. Environment pipeline

### Modify geometry/spec

- Layout constants: `tools/blender/office_spec.py` (authoritative coordinates, seat IDs, desk map, zone sizes, lighting patterns, manager nameplate, etc.).
- Building shell: `office_architecture.py`; public zone: `office_public.py`; staff floor/pods/wings: `office_staff.py`; pantry/manager/archive: `office_rear.py`; shared furniture helpers: `office_furniture.py`; primitives/materials/plants: `office_lib.py`; assembly: `build_office.py`; export: `office_export.py`.
- After editing, regenerate:

```bash
cd /mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/perkeso-keningau-office-simulator
export BLENDER_USER_RESOURCES=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/blender-user
blender -b --python tools/blender/build_office.py
python3 - <<'PY'   # mirror the layout JSON into the app
import shutil; shutil.copyfile('docs/data/office_layout.json', 'app/src/data/office_layout.json')
PY
```

`build_office.py` takes roughly 35 s (build + save + join + export). Verify the log for `BUILD_OK` and `ENV_EXPORT`. The export summary is written to `docs/data/environment_export_stats.json`. If geometry changed, rebuild the web assets: with Vite's `publicDir` pointing at `../assets/gltf`, the dev server serves the new GLB; for production, re-run `npm run build`.

**Do not save the `.blend` after joining/export** — the editable scene is saved before joining. Use `--no-export` to iterate quickly on visuals.

### Original texture generation

```bash
python3 tools/textures/make_environment_textures.py   # floor, wood, fabrics, kiosk UI, displays, posters, etc.
python3 tools/textures/make_signs.py                  # sign sheets, certificates, main sign, archive labels, art
python3 tools/textures/make_character_textures.py     # recoloured clothing, hair, skin, eyes, badges
```

Check the script paths/config before running; the sign generator uses local font files and Pillow rather than a remote service. Re-run `build_office.py` after environment texture changes so the `.blend`/GLB embed the new images; re-run `generate_characters.py` after character texture changes.

### Render stills

```bash
# Fast look-dev preview (960×540, 16 samples), Cycles CPU
blender -b --python tools/blender/render_preview.py -- entrance ../.tools/cache/renders/test.png 16

# Final still, optional populated cast, 1600×900
blender -b --python tools/blender/render_final_environment.py -- entrance renders/environment/01_entrance_hero_populated.png 52 1

# Full reproducible evidence set (~11–15 min on 16 threads, 10 images + timing JSONL)
./scripts/render_environment_set.sh
```

- Camera presets are defined in `render_final_environment.py` (`VIEWS`); preview cameras in `render_preview.py`.
- Populated renders import GLB characters and apply synthetic starting cast positions. Imported GLBs need `arm.rotation_mode = 'XYZ'` before setting rotation, and mirror the web offset for counter staff (0.28 m to the right, +0.13 m lift). Counter monitors are built offset −0.30 m local X for the same visibility reason.
- `render_final_environment.py` hides `COL_Arch_Ceiling` for the top view; the web does the same for its top camera.

---

## 5. Character pipeline

1. Edit `tools/blender/char_specs.py` (identity, age/weight, hair, outfit, badge, scale) or `character_lib.py` (assembly, badge geometry, visibility masks, cleanup, export, songkok).
2. If textures/badges change: `python3 tools/textures/make_character_textures.py` (reads MPFB data from the profile; see `MPFB_DATA` env/config inside the script).
3. Generate characters:

```bash
export BLENDER_USER_RESOURCES=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/blender-user
blender -b --python tools/blender/generate_characters.py                        # all 21, ~2 min
blender -b --python tools/blender/generate_characters.py -- staff_daniel        # subset
```

4. Update `app/src/data/roster.ts` for identity/assignment changes, copy JSON data, run tests.
5. Render cards/boards if visual evidence is required:

```bash
blender -b --python tools/blender/render_character_cards.py -- renders/characters/cards 18
python3 scripts/compose_cast_boards.py   # requires cards + metadata
blender -b --python tools/blender/render_animation_storyboard.py -- renders/characters/animation_storyboard.png
```

6. Validate and (if required) add to the character stats doc.

`character_lib.py` currently: applies MPFB target macros, removes teeth/tongue meshes, swaps eyes to a single brown eye texture, simplifies shoes, applies MPFB hair/visibility masks, adds UV layers to badges so text maps correctly, creates unique badge materials, adds lanyard geometry for staff, supports an optional songkok (disabled for Rahman in Phase 0 after fit testing), packs images, applies modifiers, and exports GLB with actions at the rig's final scale. Hair textures are per-style UV atlases (see `char_specs.py`'s `HAIR_TEXTURES`); never point two hair styles at the same atlas. Customer outfits are office-casual blazer/shirt sets so no stock T-shirt graphic appears. Build logs show export success (`DONE <id> ...`).

---

## 6. Queue domain workflow

1. Change policy only in `app/src/sim/queue/` (`types.ts`, `scenarios.ts`, `QueueSimulation.ts`). No Three.js/DOM imports are allowed there.
2. Preserve the staffing invariant unless a domain requirement explicitly changes it (record in `PRD.md` + tests).
3. Update/add tests in `app/tests/queue.test.ts`; run `npm test`.
4. If snapshot shape changes, update `CustomerSystem` and the UI (`main.ts`) deliberately; keep UI state derived from snapshots.
5. Re-run e2e checks.

---

## 7. Validation and evidence pipeline

| Step | Command | Output |
| --- | --- | --- |
| TypeScript | `cd app && npx tsc --noEmit` | console |
| Unit tests | `cd app && npm test` | console (Vitest) |
| Production build | `cd app && npm run build` | `app/dist` |
| glTF validation | `cd app && node scripts/validate_assets.mjs` | `renders/bench/gltf_validation.json` (0 errors expected) |
| E2E workflow | `node app/scripts/e2e_check.mjs` (server running) | console; PASS/FAIL |
| UI controls | `node app/scripts/ui_check.mjs` | console |
| Onboarding & help | `node app/scripts/onboarding_check.mjs` | console; QA images under ignored `renders/qa/` |
| Shift gameplay | `node app/scripts/shift_check.mjs` | console; QA images under ignored `renders/qa/` |
| Shift/Queue/Cast interplay | `node app/scripts/shift_tabs_check.mjs` | console |
| Shift best records | `node app/scripts/shift_records_check.mjs` | console |
| Web benchmark | `cd app && node scripts/benchmark.mjs ../renders/bench/<name>.json '<query>' <seconds>` | JSON with fps, frame ms, draw calls, triangle counts, quality, renderer, load time |
| Environment renders | `./scripts/render_environment_set.sh` | `renders/environment/*.png`, `renders/bench/blender_cpu_renders.jsonl` |
| Character cards | `render_character_cards.py` + `scripts/compose_cast_boards.py` | `renders/characters/*.png` |
| Web screenshots | `app/scripts/capture.mjs` / `capture_showcase.mjs` | curated `renders/web/*.png`; QA-only shots in ignored `renders/qa/` |

### Benchmark protocol

- Use the same viewport (1440×900) and scenario when comparing quality levels.
- Record the renderer string. This sandbox reports `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device ...), SwiftShader driver)` and `software: true`; a host RTX run should report the NVIDIA renderer instead.
- The benchmark gathers main-loop frame intervals for N seconds and separately times 12 synchronous renders with `gl.finish()`. It also records draw calls/triangles from the renderer after a render and whether the scene is in lite/balanced/high quality.
- On a GPU host: use a real (non-headless or GPU-accelerated headless) Chromium with hardware acceleration, confirm `window.__OFFICE__.gpu.software === false`, run with `autoplay=1&scenario=busy`, and measure at 1440×900 for lite, balanced and high. Optionally record a populated run (use `SETTLE_SIM=60`). Save JSON under `renders/bench/`.
- Never compare software numbers directly to GPU expectations; report them separately.

### Screenshot protocol

- Set the intended scenario/tab/view/quality; wait for `window.__OFFICE__.ready === true`.
- Remove/hide the loading overlay (scripts do this).
- For static queue states use the pause/step/settle helpers; ensure 3D actors are settled where the simulation snapshot says they should be.
- Save at 1440×900 (UI) or the renderer's target resolution; inspect the PNG before citing it.
- Prefer labels off for beauty/UX shots, labels on for instructional/top-down shots; preserve the disclaimer chips "Fictional prototype" / "Synthetic data only" in UI screenshots.

---

## 8. Research and source hygiene

- Use primary sources (Khronos glTF spec, Blender manual, Three.js docs, project repos, MakeHuman/MPFB pages, MDN) and record URLs + access date in `docs/RESEARCH.md`.
- Cite sources in `TECH_STACK.md` and asset/licence docs. Do not invent citations or claim licence terms that have not been checked.
- Licence status of each asset family is tracked in `docs/ASSET_LICENSES.md`; code/UI/library notices go in `THIRD_PARTY_NOTICES.md`.

---

## 9. Git and release hygiene

- `.gitignore` excludes `app/node_modules`, `app/dist`, `.tools`, caches, temporary logs. Binary assets under `assets/` and evidence under `renders/` are committed intentionally (Phase 0 handover) unless a size policy is later adopted.
- Commit in coherent units: environment assets, character assets, app implementation/tests, evidence, docs. Keep commit messages factual; never claim verification that did not happen.
- No remote is configured; the handover is the local repository. If pushing later, remove unneeded duplicates and confirm large-file policy.
- Before finishing a task: `git status`, `git diff --stat`, run the checks above, ensure no stray files (e.g., duplicate `app/` at workspace root) and update `PROGRESS.md`.

---

## 10. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| `npm install` fails with permission/cache errors | Home is read-only; export `npm_config_cache` to the workspace cache and retry. |
| Blender MPFB operations fail | `BLENDER_USER_RESOURCES` points at the profile with MPFB + asset pack; check `../.tools/blender-user/extensions/.user/user_default/mpfb/data`. |
| GLB import renders arms/head rotated | Imported armatures may be in quaternion mode; set `rotation_mode='XYZ'` before Euler rotation. |
| Characters face the wrong way | Blender default front is −Y; Three.js yaw 0 faces +Z. Ensure sign conventions and use `rotation_mode` correctly. |
| Web screenshot looks milky/hazy | The loading overlay may still be fading under software rendering; remove/hide `#loading` in automation, or wait for display:none. |
| WebGL uses SwiftShader unexpectedly | No GPU device nodes in sandbox; check footer/`gpu` debug. On host, ensure GPU acceleration flags/environment. |
| App fails to load GLBs from `dist` | `npm run build` must be re-run after GLB changes; `dist` copies `../assets/gltf` via `publicDir`. |
| Recast/nav tests | Phase 0 uses custom grid nav, not Recast; see `TECH_STACK.md` for upgrade path. |
| Blender render out of GPU memory | Not reachable here (no GPU); on host lower samples/resolution or use CPU fallback. |

---

## 11. Phase 0 evidence produced through this workflow

- Environment: 10 final renders in `renders/environment/` at 1600×900, 44–52 samples, plus render timings in `renders/bench/blender_cpu_renders.jsonl` (Cycles CPU).
- Characters: 21 studio cards, staff and customer boards, animation storyboard; all regenerated after the hair-atlas, customer-outfit and songkok fixes.
- Web: 19 curated images in `renders/web/` — 01–12 cover Explore/Queue/Cast and the raw scene, 13–18 cover onboarding/help and the Shift briefing, in-progress, rotated and passed states. The earlier set was regenerated against the current four-tab UI. Benchmark JSONs are in `renders/bench/`; validation output is `renders/bench/gltf_validation.json`.
- App checks: TypeScript, 38 Vitest tests, production build, e2e/UI/onboarding/Shift/records checks against the production build (Shift check also covers difficulty presets; records check covers localStorage persistence). Logs/results are summarised in `docs/EVIDENCE.md` and `PROGRESS.md`. QA-only screenshots go to `renders/qa/` (git-ignored).

See `docs/EVIDENCE.md` for the full index and exact interpretations.
