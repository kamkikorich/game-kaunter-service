# PERKESO Keningau — 3D Office Simulator

**Phase 0 foundation + playable Shift mini-game · original fictional training prototype**

![Populated entrance view of the 3D PERKESO Keningau office prototype](renders/environment/01_entrance_hero_populated.png)

A reusable, documented and interactive foundation for a 3D simulation of a fictional PERKESO Keningau office — with a **playable Shift Challenge mini-game**. It contains an original 3D office environment, 17 staff prototypes and 4 synthetic customer prototypes, a procedural animation library, a navigation grid, an isolated customer-queue simulation and a small game layer where you manage two service counters for two minutes.

> **Important:** This is an unofficial, fictional prototype. All people, badges, names, ticket numbers, scenarios and service-time policies are synthetic. It is not connected to any PERKESO production system, does not contain real personal data, and does not make statutory eligibility decisions. Dimensions, finishes and queue rules are creative Phase 0 proposals, not verified operating facts.

---

## Quick start

Requirements: Node.js ≥ 20 (tested on 26.13.1), a WebGL2-capable browser, and a local checkout.

```bash
cd app
npm install
npm run dev
# open http://127.0.0.1:4173/
```

Production build:

```bash
cd app
npm run build
npm run preview     # http://127.0.0.1:4173/
```

The app loads its GLB assets from `../assets/gltf` (configured as Vite's `publicDir`), so there is a single canonical binary asset location shared with Blender.

### Mula bermain (Bahasa Melayu)

1. Buka `http://127.0.0.1:4173/` — kad alu-aluan akan muncul. Tekan **Main Shift Challenge**.
2. Pilih tahap **Latihan / Piawai / Puncak**, kemudian tekan **Mula Syif**. Sasaran berbeza ikut tahap: **8/9/10 pelanggan**, dan tenaga terendah **mana-mana staf kaunter sepanjang syif** mesti kekal pada **≥30/35/40%** dalam **2 minit**.
3. Tenaga turun semasa di kaunter dan pulih di meja. Bila tenaga menghampiri 45%, pilih pengganti pada kad kaunter dan tekan **Ganti** (had pertukaran: 3/3/2 ikut tahap). Tukar staf sebelum tenaga terendah jatuh — pertukaran lewat tidak dapat memadamkan kejatuhan awal.
4. Guna **Jeda/Sambung** untuk merancang dan **1×/2×/4×** untuk laju. Keputusan (termasuk tahap dan tenaga terendah syif) dan bintang dipaparkan pada akhir syif; syif yang lulus akan mengemas kini **rekod terbaik setempat** bagi tahap itu. Tekan **Cuba Lagi** untuk mengulang. Untuk bertukar tahap, tekan butang tahap lain pada skrin keputusan dan syif baharu bermula pada tahap itu.
5. Tab lain: **Explore** (lawatan 3D), **Queue demo** (simulasi giliran) dan **Cast** (17 kakitangan rekaan). Butang **?** membuka panduan pada bila-bila masa.

### Controls

- **Drag** to orbit, **scroll** to zoom, **right-drag** to pan.
- **Shift** tab: a two-minute synthetic game with three difficulty presets (Latihan/Piawai/Puncak). Start/pause, 1×/2×/4×, live energy and whole-shift minimum for the two counter staff, preset-limited relief swaps, pass/fail result (guest target + whole-shift minimum energy), difficulty label, stars and a **local best record** per preset (stored only in this browser). See [docs/SHIFT_GAME.md](docs/SHIFT_GAME.md).
- **Explore** tab: ten camera viewpoints, cutaway ceiling, scene labels, quality selector and a brief-requirements checklist.
- **Queue demo** tab: four synthetic scenarios, Play/Pause, +5 s, Reset, 1×/2×/4× speed, two counter cards, live tickets and event stream.
- **Cast** tab: the 17-person fictional roster and where each person is working.
- Press **Esc** to hide or show the right-hand console.
- On a bare URL, a Malay-first welcome card explains the prototype and offers **Main Shift Challenge** (opens Shift mode and starts playing), **Tengok simulasi pelanggan** (opens Queue demo and starts it) or **Teroka pejabat**. Press **?** or the **?** button in the panel at any time for the in-app guide.
- URL parameters: `?tab=shift|explore|queue|cast`, `?difficulty=practice|standard|peak` (Shift), `?view=entrance|public_left|counters|staff|consult|manager|archive|pantry|top|exterior`, `?scenario=calm|busy|surge|assisted`, `?quality=lite|balanced|high`, `?labels=1`, `?autoplay=0`, `?speed=2`.

![Shift Challenge winning result](renders/web/18_shift_passed.png)
![Queue demo tab](renders/web/05_queue_demo_busy.png)
![Cutaway floor plan with labels](renders/web/04_explore_topdown_labels.png)

---

## What is in this repository

| Area | Deliverable | Evidence |
| --- | --- | --- |
| Office environment | 24 m × 18 m × 3.3 m original office; entrance, waiting seats, two counters, two kiosks, two consultation tables, 16-seat staff floor, manager office, archive, pantry, exterior | `assets/gltf/environment/perkeso_keningau_office.glb` · `renders/environment/` |
| Staff | 17 unique rigged GLB prototypes with matching synthetic badges; 6 animation clips each | `assets/gltf/characters/staff_*.glb` · `renders/characters/staff_prototypes_17.png` |
| Customers | 4 synthetic rigged prototypes reused for queue guests | `assets/gltf/characters/customer_*.glb` · `renders/characters/customer_prototypes_4.png` |
| Animation | Idle, Walk, SitIdle, SitType, Talk, Serve; procedural FK clips baked in Blender | `tools/blender/char_animations.py` · `renders/characters/animation_storyboard.png` |
| Navigation | Deterministic 2D grid, A* with corner-cut prevention and line-of-sight smoothing; public-zone nav plan | `app/src/scene/navGrid.ts`, `app/src/scene/publicNav.ts` · `app/tests/nav.test.ts` |
| Queue prototype | Isolated deterministic domain model with synthetic scenarios, staff-role invariant, queue/seats/overflow and a 3D actor layer | `app/src/sim/queue/` · `app/src/scene/CustomerSystem.ts` · `app/tests/queue.test.ts` |
| Shift Challenge game | Two-minute playable mini-game with three difficulty presets: guest target (8/9/10), whole-shift minimum energy (≥30/35/40%), fatigue, relief swaps (3/3/2), 3D counter handover, one-officer + one-clerk invariant, pass/fail result, stars and local best records | `app/src/game/ShiftGame.ts`, `app/src/game/shiftRecords.ts` · `docs/SHIFT_GAME.md` · `renders/web/15`–`18` |
| Web foundation | Three.js + Vite + TypeScript app with camera director, character library, quality levels, labels, accessibility and debug API | `app/` · `renders/web/` |
| Research & evaluation | Stack, rendering, character, navigation and performance evaluations with sources | `TECH_STACK.md`, `docs/RESEARCH.md` |
| Performance | Reproducible benchmarks and honest limitations of the sandbox | `docs/PERFORMANCE.md`, `renders/bench/` |
| Documentation | PRD, game design, layout, characters, scenarios, workflow, progress, handover | root `*.md` files listed below |

### Required documentation set

- [AGENTS.md](AGENTS.md) — instructions, invariants and exact commands for the next agent.
- [PRD.md](PRD.md) — product requirements, scope, acceptance criteria, open business requirements.
- [HANDOVER.md](HANDOVER.md) — technical handover, architecture, limitations and prioritized next steps.
- [PROGRESS.md](PROGRESS.md) — completed work, decisions, defects and next steps.
- [GAME_DESIGN.md](GAME_DESIGN.md) — game concept, loops, modes and guardrails.
- [OFFICE_LAYOUT.md](OFFICE_LAYOUT.md) — authoritative layout, dimensions, coordinates and occupancy data.
- [CHARACTERS.md](CHARACTERS.md) — roster, rig, clips, asset pipeline and visual limitations.
- [CUSTOMER_SCENARIOS.md](CUSTOMER_SCENARIOS.md) — synthetic queue policy, scenarios, state machine and assumptions.
- [WORKFLOW.md](WORKFLOW.md) — reproducible asset, code, validation and evidence workflow.
- [TECH_STACK.md](TECH_STACK.md) — stack decisions and evaluations (Blender, Three.js, WebGL, WebGPU, navigation).

Deep-dive notes: [SHIFT_GAME.md](docs/SHIFT_GAME.md), [RESEARCH.md](docs/RESEARCH.md), [PERFORMANCE.md](docs/PERFORMANCE.md), [ASSET_LICENSES.md](docs/ASSET_LICENSES.md), [EVIDENCE.md](docs/EVIDENCE.md).

### Repository map

```text
.
├── AGENTS.md / PRD.md / HANDOVER.md / PROGRESS.md / GAME_DESIGN.md
├── OFFICE_LAYOUT.md / CHARACTERS.md / CUSTOMER_SCENARIOS.md / WORKFLOW.md / TECH_STACK.md
├── THIRD_PARTY_NOTICES.md
├── docs/                     research, performance, licensing, evidence index, data exports
├── references/               supplied concept boards (untouched baseline commit)
├── assets/
│   ├── gltf/environment/     reusable office GLB (18 nodes)
│   ├── gltf/characters/      21 rigged character GLBs (17 staff + 4 guests)
│   └── source/               editable .blend sources and original textures
├── tools/
│   ├── blender/              environment/character/animations/render scripts
│   └── textures/             original texture, clothing, sign and art generators
├── app/                      Vite + TypeScript + Three.js application, domain model, game layer, tests, browser scripts
├── scripts/                  environment/character render sets, cast & storyboard compositors
└── renders/                  screenshots, cast boards, benchmark JSON and validation reports
```

### Verification (what was actually run)

| Check | Command | Result |
| --- | --- | --- |
| TypeScript | `cd app && npx tsc --noEmit` | pass |
| Unit tests | `cd app && npm test` | 38 tests / 5 files pass |
| Production build | `cd app && npm run build` | pass |
| glTF validation | `cd app && node scripts/validate_assets.mjs` | 22 GLBs, 0 errors, 164 warnings (all `NODE_SKINNED_MESH_NON_ROOT` from Blender's skinned hierarchy) |
| End-to-end workflow | `node app/scripts/e2e_check.mjs` | pass — 17 staff actors, guest actors matched all seat/lane/counter expectations over a 180 s simulated run |
| Console controls | `node app/scripts/ui_check.mjs` | pass — tabs, scenario, pause, speed, step, reset, views, labels, cutaway, quality, cast and Esc |
| Onboarding & help | `node app/scripts/onboarding_check.mjs` | pass — welcome card, focus trap, Escape handling, help button and `?` shortcut |
| Shift gameplay | `node app/scripts/shift_check.mjs` | pass — start, pause, real UI rotation, finish, replay, main-loop 120 s end, difficulty presets, live minimum-energy display |
| Shift/Queue/Cast interplay | `node app/scripts/shift_tabs_check.mjs` | pass — live counter relief, roster updates, scenario switching, direct `?tab=shift&difficulty=peak` |
| Shift best records | `node app/scripts/shift_records_check.mjs` | pass — pass run saved, survives reload, per-difficulty isolation, failed run not stored |
| Web benchmark | `node app/scripts/benchmark.mjs` | recorded; see [docs/PERFORMANCE.md](docs/PERFORMANCE.md) |

### Known Phase 0 limitations (summary)

- **RTX 4080 validation is pending host-level access.** The build sandbox exposes the GPU on PCI but not `/dev/nvidia*` or `/dev/dri`; all renders here used Cycles CPU and all web tests used SwiftShader software WebGL. See [docs/PERFORMANCE.md](docs/PERFORMANCE.md) for the exact evidence and the host rerun procedure.
- Characters are semi-realistic MPFB prototypes with shared body topology; they are not final AAA humans. See [CHARACTERS.md](CHARACTERS.md).
- Queue policies, service times, layout dimensions and signage are fictional placeholders.
- The Queue demo keeps the original counter pair (Daniel = officer, Farah = clerk). Relief rotation exists only inside the Shift game (3 swaps, 9 officer / 6 clerk candidates) and is a synthetic gameplay rule, not verified HR policy.
- Shift Challenge is a small game layer, not the full Phase 1 game: three difficulty presets over one deterministic two-minute scenario, local best records only (no full session save/load, export/clear, accounts or leaderboard), no audio, dialogue or free-roam player; see [docs/SHIFT_GAME.md](docs/SHIFT_GAME.md) for rules and limits.
- Navigation covers the public customer zone; staff/back-of-house paths, dynamic obstacle avoidance and Recast navmesh integration are Phase 1 work.

### Licences and credits

Original code, models, textures, signage, animation clips and documentation were created for this prototype. Character bases, rigs, skin and clothing topology originate from **MPFB / MakeHuman Community system assets (CC0)**; the MPFB add-on itself is GPL-3.0-or-later. Fonts: **Manrope** (SIL OFL 1.1). Libraries: Three.js, Vite, TypeScript, Vitest, glTF-Validator, Playwright (MIT / Apache-2.0 where applicable). Full details: [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Khidmat Bermakna — play the campaign

A fictional public-service strategy game about people, patience, fair waiting and team wellbeing. Pick **Misi khidmat** in the welcome screen or Shift console and play four two-minute chapters. Workloads and targets are synthetic; human care matters more than a score.

```bash
cd app
npm ci
npm run build
npm run preview
```

- Lightweight board (no GLB downloads): `http://127.0.0.1:4173/?mode=2d`
- Campaign: `http://127.0.0.1:4173/?tab=shift&mode=2d&story=first-day`
- 3D office: `http://127.0.0.1:4173/?mode=3d`

Progress stays in your browser; result sharing copies only a fictional summary and challenge link. Local preview addresses work on the machine serving them, not as public links. No public deployment is enabled by this release. Refer to [public-release gates](docs/PUBLIC_RELEASE.md) before sharing externally.
