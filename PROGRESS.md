# Progress — Phase 0 foundation

- **Status date:** 2026-12-19
- **Phase:** 0 (foundation) — delivered; Phase 1 not started
- **Repository:** `/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/perkeso-keningau-office-simulator`
- **Headline:** The office, 21 rigged characters, six animation clips, navigation, queue prototype, browser app, tests, performance baselines, renders and required documentation are in place. The only Phase 0 item that could not be fully completed is direct RTX 4080 measurement inside this sandbox (GPU device nodes are unavailable); a host rerun procedure is documented.

---

## 1. Deliverables checklist

- [x] Project documentation: `AGENTS.md`, `PRD.md`, `HANDOVER.md`, `PROGRESS.md`, `GAME_DESIGN.md`, `OFFICE_LAYOUT.md`, `CHARACTERS.md`, `CUSTOMER_SCENARIOS.md`, `WORKFLOW.md`, `TECH_STACK.md`, plus `README.md`, `docs/RESEARCH.md`, `docs/PERFORMANCE.md`, `docs/ASSET_LICENSES.md`, `docs/EVIDENCE.md`, `THIRD_PARTY_NOTICES.md`.
- [x] Repository structure: `references/`, `docs/`, `assets/{source,gltf}`, `tools/{blender,textures}`, `app/`, `scripts/`, `renders/`.
- [x] Original 3D office environment built and exported: 24 × 18 × 3.3 m, 18 GLB nodes, 395,872 tris, 19.9 MB; editable `.blend` and generator scripts.
- [x] Reusable 17 staff + 4 customer prototypes: 21 rigged GLBs, unique staff badges, 6 animation clips each; validation 0 errors.
- [x] Animation foundations: procedural clips, runtime animator with crossfades, storyboard evidence.
- [x] Navigation foundations: 0.2 m grid, A* + smoothing, public nav plan, seat/kiosk/counter/exit integration, tests.
- [x] Isolated queue prototype: pure domain, deterministic scenarios, staffing invariant, snapshot/events, 3D actors, UI.
- [x] Blender / Three.js / WebGL / WebGPU evaluation: decisions and sources in `TECH_STACK.md` + `docs/RESEARCH.md`.
- [ ] **RTX 4080 performance numbers measured on the GPU** — blocked in sandbox; baseline CPU/software numbers + host rerun instructions delivered; see `docs/PERFORMANCE.md`.
- [x] Screenshots and visible evidence: 10 Blender environment renders, cast boards, animation storyboard, browser screenshots (final set).
- [x] Detailed technical handover.

---

## 2. Verification evidence

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `cd app && npx tsc --noEmit` | pass |
| Unit tests | `cd app && npm test` | 3 files, 20 tests pass (queue, nav, roster) |
| Production build | `cd app && npm run build` | pass (JS ~973 kB / gzip ~290 kB; CSS ~27.6 kB) |
| glTF validation | `cd app && node scripts/validate_assets.mjs` | 22 GLBs, 0 errors, 164 warnings (all `NODE_SKINNED_MESH_NON_ROOT`) |
| E2E browser workflow | `node app/scripts/e2e_check.mjs` | PASS: 17 staff actors, busy scenario over 180 s; 10 completed, 22 guest actors; every simulated seat/lane/counter matched actor position/clip; 0 errors |
| UI controls | `node app/scripts/ui_check.mjs` | PASS: tabs, scenario, pause, speed, +5 s, reset, views, labels, cutaway, quality, cast, Esc; 0 errors |
| Web benchmark | `node app/scripts/benchmark.mjs` | Lite 1440×900 1.40 fps; Balanced 0.77 fps; High 0.93 fps (SwiftShader; not RTX data) |
| Blender final renders | `./scripts/render_environment_set.sh` | 10 stills, Cycles CPU; timings recorded (see `renders/bench/blender_cpu_renders.jsonl`) |
| Character evidence | `./scripts/render_character_evidence.sh` | 21 cards, staff board, customer board, storyboard (rendered 22:14; Rahman card refreshed after songkok removal) |

**Validator warning interpretation:** all 164 warnings are the expected `NODE_SKINNED_MESH_NON_ROOT` notice for skinned meshes parented under an armature (normal Blender glTF structure). Environment GLB has 0 warnings.

---

## 3. Metrics snapshot

| Item | Value |
| --- | --- |
| Interior | 24 × 18 × 3.3 m, 432 m² |
| Counters | 2 (staffed: Daniel officer / Farah clerk); 16 pod desks + 1 manager desk |
| Waiting seats / queue places / overflow | 16 / 3 / 4 |
| Staff prototypes | 17 (9F/8M), avg 22,602 tris, 30.29 MB total |
| Customer prototypes | 4, avg 21,640 tris, 7.03 MB total |
| All character GLBs | 37.33 MB, avg 1.78 MB, 470,794 tris total, 6 clips each |
| Environment GLB | 19.91 MB, 395,872 tris, 18 mesh nodes, 107 materials, 42 images |
| Busy scenario peak observed in e2e run | 24 active tickets around 170 s; 16 seated + 3 lane + overflow at peak |
| Software WebGL (Lite, 1440×900) | 1.40 fps, avg 713 ms/frame, 527 draw calls, 898k tris, load 6.9 s |
| Software WebGL (Balanced, 1440×900) | 0.77 fps, 1027 draw calls (shadow pass), 1.76M tris |
| Software WebGL (High, 1440×900) | 0.93 fps, 1027 draw calls, 1.76M tris |
| Software WebGL (Lite, 1280×720) | 1.63 fps, avg 613 ms/frame |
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
- No game objectives, save/load, free-roam avatar, audio or settings persistence.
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
- Git remote not configured; all work is local.

---

## 6. Exact next steps (prioritized)

### P0 — before anyone calls Phase 0 "GPU-validated"
1. On a host with `/dev/nvidia*`, verify `nvidia-smi`, then set `CYCLES_DEVICE=OPTIX` (or CUDA) and render one populated view with `tools/blender/render_final_environment.py`; record times.
2. Serve the built app on the same host, run `cd app && USE_GPU=1 npm run bench -- ../renders/bench/web_rtx4080_high_1440x900.json '?scenario=busy&autoplay=1&labels=0' 30` (try `HEADED=1`/xvfb if headless Chromium reports a software renderer), and confirm `window.__OFFICE__.gpu.software === false` / non-SwiftShader renderer. Repeat for `balanced` and `lite` and a populated 1440p window. Record in `docs/PERFORMANCE.md`.
3. If 60 fps @ 1440p High is not met, profile before optimizing (shadows, character count, materials).

### P1 — Phase 1 playable core
4. Requirements workshop using `PRD.md` §6 (real categories, procedures, accessibility, legal use of name). Do not implement statutory logic until signed off.
5. Counter rotation/relief scheduler preserving one officer + one clerk; desk ↔ counter actor transitions; tests for the invariant through rotations/breaks.
6. Player-facing shift loop: objectives, pause/plan/speed controls, scoring based on flow/coverage/comfort (synthetic); save/load localStorage; scenario editor.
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
- [ ] **Step 2 — Playable Shift mode.** See next section / working notes. (To be completed in this follow-up pass.)
