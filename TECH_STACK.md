# Technology Stack — Decision Record and Evaluation

- **Version:** Phase 0 + stylized remaster foundation · 2026-12-20
- **Decision status:** Accepted for Phase 0 and the follow-up Shift preview. Some choices are explicitly provisional pending host RTX 4080 validation and Phase 1 requirements.
- **Research log with citations:** [docs/RESEARCH.md](docs/RESEARCH.md)

---

## 1. Stack at a glance

| Layer | Chosen | Version / specifics | Why |
| --- | --- | --- | --- |
| 3D authoring | Blender + Python (`bpy`) scripts | 5.3.1, Cycles CPU in sandbox | Powerful open-source modelling; all environment and characters reproducible from scripts; GLB exporter built in |
| Character foundations | MakeHuman/MPFB + CC0 system assets | MPFB 2.0.18; CC0 asset pack | Rigged adult human bases, clothing, hair, skin; CC0 output; works offline with Blender |
| Runtime 3D | Three.js `WebGLRenderer` | three 0.187.0, WebGL2, AgX tone mapping | Mature, local, well-documented WebGL2 renderer; GLTFLoader + AnimationMixer; broad browser support |
| Binary 3D format | glTF 2.0 binary (`.glb`) | Khronos glTF 2.0 | Web-friendly PBR, skins and animation clips in one file; validated with Khronos glTF Validator |
| App shell | Vite + TypeScript (vanilla DOM) | vite 8.4.4, TypeScript 5.9.3 | Fast dev/build; minimal framework overhead; typed domain/UI code; no runtime CDN |
| Simulation domain | Pure TypeScript classes | fixed-step 0.1 s, seeded Mulberry32 PRNG | Deterministic, testable, framework-independent; can be swapped or reused by future gameplay |
| Gameplay layer | Pure TypeScript `ShiftGame` + `shiftRecords.ts` over `QueueSimulation` | follow-up mini-game; difficulty presets, whole-shift minimum energy, local record helpers; no DOM/Three.js imports | Keeps shift rules/tests independent of presentation; one scenario with three presets shipped as a preview; records are validated browser-local score data |
| Navigation | Custom deterministic 2D grid A* | `navGrid.ts`, `publicNav.ts` | Simple, unit-testable for the single public floor; exactly enough for Phase 0 actor flows |
| Animation | Procedural FK clips authored in Blender | 6 clips, 53-bone rig, 24 fps | No external paid animation sets; style is controlled; clips travel inside the GLB |
| Tests | Vitest + Playwright-core + gltf-validator | vitest 5.1.2, playwright-core 1.66.1, gltf-validator 2.0.0-dev.3.10 | Pure-domain tests, browser workflow/UI checks, asset validation |
| UI font | Manrope (Fontsource variable) | `@fontsource-variable/manrope` 5.3.2, SIL OFL 1.1 | Bundled locally; clean geometric humanist face |
| Quality management | Pure functions + deterministic snapshots | no React/Redux/Zustand | Single-page demo; avoids dependency weight; state derives from simulation snapshots |
| Runtime quality scaling | Four functional presets + adaptive resolution | `app/src/scene/quality.ts`; LOW/MEDIUM/HIGH/ULTRA | Keeps WebGL2 compatibility while scaling resolution, shadows, lights, materials and animation cost by hardware tier |
| Runtime art pipeline | Semi-realistic stylized standard-material patch | `app/src/scene/stylizedMaterials.ts` | Preserves skinning/PBR textures while adding banded diffuse, controlled saturation and rim readability |
| Asset compression | meshopt geometry + WebP textures via the programmatic gltf-transform SDK | `app/scripts/optimize_gltf_assets.mjs`; `EXT_meshopt_compression` | Large local payload/geometry reduction with validator/invariant gates; WebGPU not required |

---

## 2. Blender vs other authoring tools

**Chosen: Blender 5.3.1**

- Fully scriptable (all meshes, materials, signs, lights, cameras and characters are generated or assembled by `tools/blender/*.py`).
- Native glTF 2.0 exporter supports PBR materials, skinning, actions and packed images; the Blender manual documents the supported glTF feature set ([glTF 2.0 — Blender Manual](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)).
- Cycles CPU renders are available in the sandbox (GPU inaccessible); Cycles provides reliable offline reference stills. EEVEE would be faster for look-dev on a GPU host.
- Free, open source, reproducible across machines; no licences to buy.

**Alternatives considered**

| Tool | Assessment | Why not chosen |
| --- | --- | --- |
| Maya / 3ds Max / Cinema 4D | Strong modelling/animation, familiar studio pipelines; costly licences; less suited to fully scriptable offline asset generation in this environment | Licence cost and availability |
| SketchUp / Rhino | Good architectural modelling; weaker character/rig/animation and glTF animation workflow | Need one pipeline for both office and characters |
| Unreal / Unity as primary runtime | Strong engines; heavier builds, licensing/account requirements, not browser-native, overkill for a Phase 0 browser foundation | Web stack requirement and speed of iteration |

---

## 3. Three.js vs alternatives, WebGL vs WebGPU

### Runtime decision

**Chosen: Three.js r187 with `WebGLRenderer` (WebGL 2), plus GLTFLoader, AnimationMixer, OrbitControls, RoomEnvironment PMREM.**

- three.js is a mature, MIT-licensed JavaScript 3D library with first-class glTF loading, skinned-mesh/animation support, and documentation for the renderer and loaders ([WebGLRenderer docs](https://threejs.org/docs/#api/en/renderers/WebGLRenderer), [GLTFLoader](https://threejs.org/docs/#api/en/loaders/GLTFLoader), [AnimationMixer](https://threejs.org/docs/#api/en/animation/AnimationMixer)). It runs locally without a build-step lock-in or account.
- WebGL 2 is widely supported in current desktop/mobile browsers, and code using Three's standard materials and renderer features can be validated in software rendering for automated testing.
- It supports PBR metal/roughness, image-based lighting via PMREM, shadow maps, tone mapping (AgX in this project) and post-processing if needed later.

**WebGLRenderer vs WebGPURenderer (evaluated, deferred)**

- three.js also ships a **WebGPURenderer**, with WebGL2 fallback, built around a new shader/material authoring model (TSL node materials) and support for modern GPU features ([WebGPURenderer docs](https://threejs.org/docs/#api/en/renderers/WebGPURenderer)). The browser-level WebGPU API is documented by MDN ([WebGPU API](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)).
- **Why not now:**
  1. Phase 0 needs maximum compatibility and deterministic QA in this GPU-less sandbox (SwiftShader WebGL2). A WebGPU-first renderer would add untested code paths and may fall back to WebGL2 anyway.
  2. Moving to WebGPURenderer changes material authoring (TSL/node materials), shadow/light APIs and debugging tools; it is a Phase 1+ evaluation, not a drop-in flag change for this codebase.
  3. Performance gains are workload-dependent and need measurement on the actual RTX 4080 host. No GPU measurement was possible in the sandbox.
- **Recommendation:** keep WebGLRenderer as the supported renderer; after host RTX 4080 baselines exist, prototype a WebGPU branch behind a feature flag and compare at identical quality settings before considering adoption. Do not make WebGPU a requirement until browser/host support and QA pipelines are proven for the team.


### Remaster addendum (2026-12-20)

The remaster deliberately stays on Three.js/WebGL2 rather than migrating engines. Meshopt/WebP compression, conservative simplification, adaptive resolution, scaled lighting/shadows, instanced blob shadows, runtime resource sharing and stylized standard-material patching were chosen because they preserve the existing GLB/skinning/gameplay stack and can be verified in software WebGL. KTX2/Basis, full texture atlasing, lightmapped AO, LOD variants and any WebGPU/post-processing experiment remain later measured branches, not assumptions. See `docs/GRAPHICS_ARCHITECTURE.md` and `docs/BENCHMARK.md`.

### WebGL2 vs WebGL1 and other web engines

| Option | Assessment | Decision |
| --- | --- | --- |
| WebGL2 (Three.js WGLRenderer) | Broad support, mature tools, supports the visual scope; software QA possible | **Chosen** |
| WebGL1 | Legacy; lower feature ceiling; Three.js now focuses on WebGL2 | Not chosen |
| WebGPU | Future potential, better compute/explicit pipelines, but new material/runtime path and untested on host here | Deferred, re-evaluate Phase 1 |
| Babylon.js | Strong engine, WebGPU support, heavier API surface; our team code is small and Three.js suits GLB workflows well | Not chosen |
| PlayCanvas | Editor-centric workflow, engine/runtime services, less aligned with scripted reproducible docs repo | Not chosen |
| Godot/Unity WebGL export | Large runtime downloads, build toolchain complexity, less transparent integration with this repo's typed simulation/docs | Not chosen |

---

## 4. Navigation evaluation

| Option | Strengths | Costs/risks | Phase 0 decision |
| --- | --- | --- | --- |
| Custom 2D grid + A* (`navGrid.ts`) | Deterministic; cheap; trivial to test and debug; no dependencies; exact public-zone regions; line-of-sight smoothing for clean paths | Manual obstacle authoring; only 2D; no true navmesh, crowd/local avoidance is custom; harder with multi-floor/dynamic doors | **Chosen for Phase 0** (public zone only) |
| Recast Navigation JS (`recast-navigation-js`) | Industry-proven Recast/Detour algorithms compiled to WASM; navmesh generation, path queries and crowd features; three.js integration helpers; actively maintained; good upgrade path for richer crowd movement | WASM payload + API learning; need to generate/maintain navmesh from environment; crowd tuning; need careful testing in this environment | **Recommended Phase 1 upgrade** for multi-agent public/staff navigation, dynamic doors and crowd separation; source: <https://github.com/isaac-mason/recast-navigation-js> |
| three-pathfinding (donmccurdy) | Lightweight JS navmesh pathfinding; easy integration with three.js | Less actively developed, limited crowd/agent features; would still need navmesh authoring; no navigation-mesh generation | Not chosen; Recast is stronger if we outgrow the grid |
| Physics/collision engine (Rapier/Ammo) | Realistic collisions, character controllers | Overkill for queue wandering; extra WASM and simulation complexity | Not used in Phase 0; consider only if interactive player movement/collision becomes a core requirement |

**Current navigation plan (Phase 0):** 0.2 m grid over the public interior + doorway + porch; obstacles defined from layout furniture; A* 8-neighbour with corner-cut prevention; greedy line-of-sight smoothing; dedicated approach points for seats and kiosks; staff and back-of-house actors are placed directly rather than navigating. See `OFFICE_LAYOUT.md` §7 for exact coordinates.

**Upgrade path:** export a navmesh or build it from the office geometry with Recast; keep the pure grid for deterministic unit tests or retire it after parity tests; add crowd separation and dynamic door/gate handling; test coverage for reachability and congested paths. Multi-floor support (mezzanine) is not present in Phase 0.

---

## 5. Character asset strategy evaluation

| Option | Quality/pros | Cons | Decision |
| --- | --- | --- | --- |
| MPFB 2.0.18 + MakeHuman system assets (CC0) | Realistic human base meshes, rigs, skin/clothing/hair options; licensed for reuse; runs locally in Blender; unique badges can be attached; 21 characters generated programmatically | Faces share generic topology; outfit variety moderate; heavier cleanup required (teeth/tongue/hair issues); identity differentiation needs work | **Chosen** ([MPFB](https://extensions.blender.org/add-ons/mpfb/), [asset pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)) |
| Quaternius modular characters (CC0) | Lightweight, stylized, game-ready packs; very easy to use; CC0 | Stylized proportions and limited adult office-uniform/hair/skin variety; less aligned with the "premium stylized realism" brief; uniform/badge adaptation harder | Evaluated; not chosen ([characters](https://quaternius.com/packs/ultimatemodularcharacters.html), [women](https://quaternius.com/packs/ultimatemodularwomen.html)) |
| Blender Studio human base meshes (CC0) | High-quality human sculpt bases | Raw unrigged/unclothed bases; would require extensive rigging, clothing, hair, UV, texturing before Phase 0 scope | Not chosen; see Blender demo files |
| Mixamo / online rigging services | Large motion library, auto-rigging | Requires third-party account/network, redistribution/licence constraints, runtime animations may not match our custom clip names or file containment; not reproducible offline | Not chosen |
| AI image-to-3D | Fast concept visuals | Topology/rig/physics quality insufficient for production; unpredictable; reference images are concept art, not usable meshes | Not chosen |
| Fully custom sculpted cast | Maximum uniqueness/quality | Time and skill cost far beyond Phase 0; not feasible while delivering the full environment + app + docs | Future optional refinement |

The resulting cast is intentionally documented as **semi-realistic prototypes**, not final AAA characters. Character pipeline details are in `CHARACTERS.md`.

---

## 6. Animation strategy

- Six procedural FK clips authored in Blender by `tools/blender/char_animations.py` and exported as glTF animations. This avoids external animation licensing and gives full control over clip names, root drop for sitting, and export size.
- Runtime blending in Three.js uses `AnimationMixer`/`AnimationAction` with crossfades (0.22 s) and phase offsets (`CharacterLibrary.ts`). Walk motion is path-driven in the app, not root-motion playback.
- **Rejected for Phase 0:** external mocap libraries, Mixamo clips (account/network/licence), runtime IK systems (not needed for the queue flows).
- **Phase 1:** add one-shot sit/stand/greet/serve-and-hand-over clips, IK foot planting, facial blendshapes, LOD-specific animation sets. Keep clips in the same GLB naming convention.

---

## 7. Simulation architecture and state management

- **Domain model:** `QueueSimulation` (pure TS) with explicit states, deterministic RNG, fixed time steps, snapshot/event API, plus live counter-staff/service-pace hooks. The follow-up adds `ShiftGame` (pure TS) for the mini-game's phase, energy, rotation and result rules. Both can be tested at thousands of simulated steps per second without rendering.
- **Presentation:** `main.ts` (DOM/UI and render loop) + scene systems (`OfficeScene`, `StaffSystem`, `CustomerSystem`). Presentation reads snapshots; simulation/game logic never imports presentation code. The staff system accepts live counter assignments; the UI owns onboarding/help overlays and Shift-tab rendering.
- **UI rendering:** direct DOM APIs for the small console; no framework. Rationale: the app is a single page with four tabs and two overlays; avoids React/Zustand dependency and rendering-loop coupling. Revisit if Phase 1 UI complexity grows (e.g., scenario editor or full shift planner).
- **State persistence:** browser localStorage for synthetic Shift best records (score-only, per difficulty, validated defensively). No full session save, accounts or server; future Phase 1 could extend localStorage/IndexedDB for scenarios and settings.
- **Determinism:** `mulberry32` seeds for queue and visual prototype selection; fixed 0.1 s simulation step. The 3D actor layer uses real-time, clamped deltas and separate path progress; it is intentionally non-deterministic in timing but deterministic in logic.

---

## 8. Testing, tooling and quality gates

| Tool | Role | Evidence |
| --- | --- | --- |
| TypeScript 5.9.3 | Type checking (`npx tsc --noEmit`) | clean build |
| Vitest 5.1.2 | Pure-domain, nav, roster, Shift-game and record tests | 5 files, 38 tests pass |
| Playwright-core 1.66.1 + Chromium 159 | Headless browser workflow/UI/onboarding/game/records checks, screenshots, benchmarks | e2e, ui, onboarding, shift, shift-tabs and shift-records checks pass; screenshots; benchmark JSON |
| glTF Validator 2.0.0-dev.3.10 | Khronos asset validation | 22 GLBs: 0 errors, 164 structural warnings (0 environment) |
| Vite 8.4.4 | Dev server and production build | build passes; JS ~996 kB / CSS ~38 kB pre-gzip (gzip ~296 kB JS, ~11.3 kB CSS) |
| Python + Pillow/numpy | Original texture generation and evidence composites | texture scripts run |
| ImageMagick/ffmpeg | Convenience inspection/contact sheets | used ad hoc |

Browser QA in this sandbox uses software WebGL (SwiftShader), so the fps numbers are **not** representative of the RTX 4080. See `docs/PERFORMANCE.md` for exact hardware and results and the host rerun process.

---

## 9. Hosting, deployment and operations

- The app is a static SPA (Vite output). No server, database, authentication or API endpoints. Phase 0 was served locally at `http://127.0.0.1:4173` via Vite dev server.
- Build artifacts under `app/dist` embed assets copied from `assets/gltf` (publicDir). Deploying to any static host would work if a future phase defines hosting/security requirements; do not connect it to internal networks without review.
- Offline use requires only the built `dist/` folder (serve over HTTP; module loading and browser security rules mean `file://` is not recommended). Development regeneration requires the full toolchain described in `WORKFLOW.md`.
- No analytics, telemetry, cookies or personal data. The `debug` API is always available and intended for testing; remove or gate it for public-facing releases if needed.

---

## 10. Performance architecture and targets

**Implemented quality modes**

| Mode | Pixel ratio cap | Antialias | Shadows | Intended use |
| --- | --- | --- | --- | --- |
| Auto | chooses by GPU probe | — | — | Default; software renderer falls back to Lite and the footer reports it |
| High | up to 2× DPR | On | Directional shadow 2048², PCF soft | GPU desktop target |
| Balanced | 1.25× DPR | On | Directional shadow 1024² | Mid-range GPU |
| Lite | 0.82× | Off | Off | Software fallback / low-end |

**Scene budgets (measured in browser)**

- Environment: 18 mesh nodes, 395,872 triangles, 107 materials, 42 images, 315 primitives per validator's drawCallCount; 19.9 MB GLB.
- Cast: 17 staff actors + 6 initial guests = 23 skinned characters, ~12 meshes each (shared geometries/materials). At 180 s into busy, 22 guest actors were present (simulation peak around 24 active guests in the run). ~900k triangles in the default view, ~530 draw calls; Balanced with shadows ~1.76M triangles and ~1029 draw calls (shadow pass included) as reported by the renderer.
- Software bench numbers: see docs/PERFORMANCE.md; they are CPU rasterization numbers, not the RTX target.

**Known optimization opportunities for Phase 1+**

- Merge environment materials/primitives; atlas signage textures; reduce 107 materials; use texture compression (KTX2/Basis) and smaller character textures.
- Add character LODs and reduce skinned mesh count/material splits; hide distant guests; throttle animations.
- Consider instancing for repeated seats/plants; merge static meshes further by material while preserving cutaway/glass node semantics.
- Shadow optimization (single cascade, tighter frustum, static shadows), post-processing/batching, WebGPU prototype, occlusion culling for rear rooms.
- Measure on the actual RTX 4080 before optimizing; use Chrome GPU traces to find CPU vs GPU bottlenecks.

---

## 11. Risks and re-evaluation triggers

- **Host performance unproven.** Re-evaluate quality tiers and WebGPU after measuring on the RTX 4080.
- **Three.js version.** Pinned 0.187.0; check release notes before upgrading (API churn in examples/controls and renderer features).
- **Character system limits.** MPFB topologies and facial variety may need a different pipeline if realism requirements harden; possible hybrid with sculpted faces/hair cards.
- **Navigation growth.** If Phase 1 adds free-roaming players/staff, dynamic paths and many agents, adopt Recast and crowd systems; test congestion/accessibility.
- **Licence and branding review.** Fictional PERKESO framing needs stakeholder sign-off before any public or production use; fonts/assets notices must be maintained.
- **Accessibility.** Current UI is keyboard-friendly but has not had a formal WCAG audit; plan an audit and add automated axe-style checks in Phase 1.
- **No backend.** If later phases require saving, reporting or multi-user features, define data-protection and architecture explicitly — do not bolt on ad-hoc services.
