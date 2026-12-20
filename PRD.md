# Product Requirements Document — PERKESO Keningau 3D Office Simulator

- **Version:** 0.2 — Phase 0 foundation + post-handover preview
- **Date:** 2026-12-19
- **Status:** Phase 0 delivered; post-handover onboarding + a minimal Shift Challenge game preview delivered; full Phase 1 not started
- **Owner:** Phase 0 engineering foundation (handover to the next AI engineering agent)
- **Classification:** Fictional training prototype; synthetic data only

---

## 1. Purpose and vision

Build an original, realistic and reusable 3D simulation of a fictional PERKESO Keningau office. The simulation should help future users (trainees, designers, researchers) explore office flow, customer waiting and service-counter operations in an interactive environment.

Phase 0 deliberately does **not** try to finish a game. It establishes a clean, documented and visually strong foundation that another agent can extend independently: an original office, rigged staff and customer prototypes, animation and navigation foundations, an isolated queue prototype, stack research, performance evidence and a technical handover.

**Product principles**

1. **Fictional and safe by design** — every person, badge, ticket, record and scenario is synthetic; no connection to production systems.
2. **Visible quality** — premium navy/cream office identity, natural light, tropical greenery and original geometric motifs; no primitive humanoids as final characters.
3. **Reusable foundations over one-off demos** — GLB assets, typed data, pure simulation domain, reproducible pipelines.
4. **Honest documentation** — unresolved business requirements and technical limitations are recorded, not papered over.
5. **Local-first and inspectable** — all assets and libraries are local; the prototype runs on a workstation browser.

---

## 2. Users and use cases

| User | Need | Phase 0 support |
| --- | --- | --- |
| Future player / trainee | Understand how a fictional office is laid out and how a queue moves | Explore viewpoints, cutaway plan, queue demo |
| Future game designer | Configure scenarios, staff assignments, gameplay loops | Isolated queue model, synthetic scenario presets, documented open questions |
| AI / software engineer continuing the project | Resume without re-deriving decisions | AGENTS.md, HANDOVER.md, typed code, tests, pipeline scripts |
| Visual designer / reviewer | Judge asset and UI quality | Renders, screenshots, validation and benchmark evidence |
| Project stakeholder | Confirm which behaviours are real vs invented | In-app disclaimers, docs, business-requirement register |

Out of scope for Phase 0: real customers, real staff, statutory decisions, case processing, authentication, backend services, production data, official branding approval, final game economy or narrative.

---

## 3. Phase 0 scope and delivery status

| # | Deliverable | Status | Where |
| --- | --- | --- | --- |
| 1 | Project documentation | **Done** | 10 required root docs + `docs/` + `README.md` + notices |
| 2 | Repository structure | **Done** | `assets/`, `app/`, `tools/`, `renders/`, `docs/`, `scripts/`, `references/` |
| 3 | Original 3D office environment prototype | **Done** | Office GLB (18 nodes, 395,872 tris) + editable Blender sources + renders |
| 4 | Reusable staff and customer prototypes | **Done** | 17 staff GLBs + 4 customer GLBs, each rigged, 6 clips, synthetic badge where applicable |
| 5 | Character animation and navigation foundations | **Done** | 6 procedural clips, `CharacterAnimator`, 2D nav grid, public nav plan, actor controller |
| 6 | Isolated customer queue prototype | **Done** | Pure TS `sim/queue` domain + tests + browser UI + 3D actors |
| 7 | Blender / Three.js / WebGL / WebGPU evaluation | **Done** | `TECH_STACK.md`, `docs/RESEARCH.md` |
| 8 | Performance evaluation on the local RTX 4080 | **Partially done — blocked by sandbox** | Environment discovery + CPU/software benchmarks complete; GPU device inaccessible inside sandbox. Host rerun procedure in `docs/PERFORMANCE.md` |
| 9 | Screenshots and actual visual evidence | **Done** (final evidence set assembled) | `renders/environment`, `renders/characters`, `renders/web`, `docs/EVIDENCE.md` |
| 10 | Detailed technical handover | **Done** | `HANDOVER.md`, `WORKFLOW.md`, `PROGRESS.md` |
| 11 | Post-handover onboarding/help and playable Shift mini-game | **Done** (follow-up, 2026-12-19) | `docs/SHIFT_GAME.md`, `app/src/game/ShiftGame.ts`, screenshots 13–18, tests + browser checks |

Acceptance checks actually run: `npx tsc --noEmit` pass; 38 Vitest tests pass (5 files); production Vite build pass; 22 GLBs validated with 0 errors (164 structural warnings); headless workflow, console, onboarding, Shift, Shift-tab and Shift-record checks pass; benchmark JSON and render timings recorded.

### 3.1 Post-handover follow-up (2026-12-19)

After the Phase 0 handover the owner reported that the prototype did not feel like a working game. Two sequential follow-up steps were delivered: (1) Malay-first first-run onboarding, persistent in-app help and focus-trapped overlays; (2) a playable two-minute **Shift Challenge** in a new Shift tab. The Shift game is a synthetic preview, not full Phase 1: three difficulty presets (Latihan/Piawai/Puncak; targets 8/9/10 guests, whole-shift minimum counter energy ≥30/35/40%, rotation budgets 3/3/2), star ratings, 3D counter handover, pause/speed and pass/fail results. Step 3 added the whole-shift minimum-energy rule and presets; Step 4 adds local best records per preset in browser storage (stars → minimum energy → lower average wait → served; failed runs are not saved). Rules, evidence, tuning and limits are in `docs/SHIFT_GAME.md`; implementation status is in `PROGRESS.md` §8. Nothing in the follow-up adds production data, statutory logic or verified HR policy.

---

## 4. Functional requirements

### 4.1 Organisation and roster (FR-ORG)

- **FR-ORG-01 (P0, done):** 17 staff members exist as fictional, individually identified prototypes: 1 female manager; 1 male enforcement unit head; 2 male enforcement officers; 1 male employer registration clerk; 1 male senior benefits officer; 2 female benefits & EI officers; 1 female benefits Synergy officer; 1 female senior benefits clerk; 1 male benefits clerk; 2 female ES officers; 1 male ES officer; 1 female accounts clerk; 1 female senior administration clerk; 1 male general assistant. Counts: 9 female, 8 male.
- **FR-ORG-02 (P0, done):** Every staff member has a unique synthetic badge code and a dedicated rigged GLB with a matching badge.
- **FR-ORG-03 (P0, done):** The roster, desk map, counter map and manager assignment are machine-checked against the layout.
- **FR-ORG-04 (P1, partially delivered as a game preview):** Counter staff rotation during a shift, preserving exactly one officer and one clerk and freeing/occupying pod desks. The Shift mini-game implements 3 player-triggered swaps from synthetic eligibility pools (officer = `Pegawai`, clerk = `Kerani`/general assistant; manager and unit head excluded). Breaks, preferences, a full scheduler and real policy sign-off remain open.

### 4.2 Office layout (FR-LAY)

- **FR-LAY-01 (P0, done):** Main entrance directly faces customer waiting seats and service counters.
- **FR-LAY-02 (P0, done):** Exactly two service counters in the office; Counter 1 is staffed by the officer and Counter 2 by the clerk at all times.
- **FR-LAY-03 (P0, done):** Two customer kiosks are in the entrance area on the left side.
- **FR-LAY-04 (P0, done):** Two customer consultation tables are on the left side.
- **FR-LAY-05 (P0, done):** Staff workstations occupy the middle and rear staff sections; 16 pod desks + one private manager desk provide a place for all 17 personnel. The two counter staff keep their pod desks while serving.
- **FR-LAY-06 (P0, done):** The manager's office is enclosed at the rear (rear-left).
- **FR-LAY-07 (P0, done):** Supporting document archive and file storage are at the rear (rear-right).
- **FR-LAY-08 (P0, done):** A customer/pubic zone and a staff-only zone are separated by the counter line and glazed screens, with a staff-only gate at the east side.
- **FR-LAY-09 (P1):** Real measured layout, accessibility compliance and fire-exit/occupancy checks must replace creative dimensions once verified requirements exist.

### 4.3 Environment (FR-ENV)

- **FR-ENV-01 (P0, done):** Original 24 × 18 × 3.3 m interior built from reusable Blender scripts, exported as one office GLB with semantic nodes (`OFC_*`) for cutaway and glass handling.
- **FR-ENV-02 (P0, done):** Premium visual identity: navy/cream palette, oak counters, wood-slat ceiling baffles, terrazzo/vinyl/carpet flooring, tropical planting, original sign system, original geometric motifs, synthetic mountain artwork, and consistent scale/PBR materials.
- **FR-ENV-03 (P0, done):** Named public, staff, pantry, manager-office and archive zones; exterior porch/canopy/trees for window views.
- **FR-ENV-04 (P0, done):** Cutaway roof/ceiling mode for the top-down floor-plan view.
- **FR-ENV-05 (P1):** Interactive door/gate animations, kiosk touch UI, printer/copier interactions and archive search interactions.

### 4.4 Simulation and gameplay foundation (FR-SIM)

- **FR-SIM-01 (P0, done):** Isolated, deterministic queue domain with configurable synthetic scenarios, fixed 0.1 s steps, snapshot and event API, and no UI/Three.js imports.
- **FR-SIM-02 (P0, done):** Staffing invariant enforced by constructor/validator and tests.
- **FR-SIM-03 (P0, done):** 3D customer actors sync to simulation snapshots: enter, stand at kiosks, wait in the lane or sit in seats, walk to assigned counters, talk while served, leave; queue positions compact when guests are called.
- **FR-SIM-04 (P0, done; extended by follow-up):** Browser console exposes Shift, Explore, Queue demo and Cast tabs; pause/play/step/reset/speed/scenario controls; live counters, stats, ticket list and event stream; onboarding/help overlays.
- **FR-SIM-05 (P1, minimal preview delivered in Shift Challenge):** Shift briefing, three difficulty presets, objectives (guest target + whole-shift minimum counter-energy requirement), 120 s progression, relief rotations (3/3/2 per preset), pausable/speed-adjustable sessions, star/pass/fail feedback, a result card and a local best record per preset. Richer scenario variation, record export/clear/sync, full save/load, assessment modes and deeper player interactions remain Phase 1.
- **FR-SIM-06 (P1, partially delivered):** Local best records for the Shift Challenge are persisted in browser localStorage (single-browser, score-only). Full save/load of synthetic scenarios and staff assignments, clear/export/sync, and a scenario editor/JSON import remain Phase 1.
- **FR-SIM-07 (P1):** Accessible/assisted service representation beyond the synthetic timing multiplier.

### 4.5 Non-functional requirements (NFR)

- **NFR-01 Visual quality:** Characters must not be primitive humanoids; environment and characters must be reviewed in actual rendered images. Pass for Phase 0 prototype level; further realism improvements listed in `CHARACTERS.md`.
- **NFR-02 Performance target (host RTX 4080):** 60 fps at 1440p with High quality and a busy queue (up to ~25 guests) once validated on a GPU-enabled host. **Not yet verified** due to sandbox; CPU/software baselines recorded.
- **NFR-03 Load/asset budget:** Environment GLB < 25 MB (actual 19.9 MB); all 21 character GLBs 37.3 MB total (avg 1.78 MB, 22.4k tris). Initial page load on local hardware target < 5 s (software run measured ~7.3 s).
- **NFR-04 Scale and axes:** 1 unit = 1 metre; Blender Z-up to glTF Y-up documented and applied consistently.
- **NFR-05 Licensing:** Allowed: original work, CC0, SIL OFL, MIT/Apache/BSD. No unlicensed assets, no real brand logos beyond the project's fictionalised context, no real personal data. See `docs/ASSET_LICENSES.md`.
- **NFR-06 Reliability/tests:** Pure-domain tests, navigation tests, roster/layout consistency and browser workflow checks must pass before handover.
- **NFR-07 Accessibility:** Keyboard-operable buttons, visible focus styles, ARIA roles on tabs/controls, reduced-motion CSS support, sufficient text contrast on the dark console. Ongoing audit needed.
- **NFR-08 Offline/local:** No remote runtime requests; assets served from the local app or built `dist`.
- **NFR-09 Maintainability:** Single source of truth for layout (`office_spec.py` → JSON), pure simulation module, typed data, reproducible Blender/texture scripts, docs kept current.

---

## 5. Constraints and guardrails

- Do not connect to production PERKESO systems or invent verified PERKESO procedures.
- Do not use real personal data; all identities, badges and records are synthetic.
- Do not implement statutory eligibility/service decisions.
- Do not describe invented procedures as verified facts; in-app labels and docs must keep the fiction explicit.
- Do not overwrite unrelated projects; supplied `references/` remain untouched.
- Local machine: Linux, RTX 4080 16 GB (host), but Phase 0 sandbox lacks GPU device access; all performance claims must state their actual environment.

---

## 6. Unresolved business requirements (must be resolved with domain owners before Phase 1/2/3)

These are intentionally **not** guessed in code:

1. **Real organisational structure, unit names, role grades and staff counts** for a production-grade simulation, and whether 17 staff remains the target.
2. **Real service categories, ticket prefixes, priority rules and eligibility routing** at a Keningau office. Phase 0 categories (`Faedah`, `Majikan`, `Penguatkuasaan`) are synthetic labels only.
3. **Counter operating model:** fixed officer/clerk pairing vs rotation, break/relief coverage, opening hours, appointment vs walk-in mix, queueing technology and kiosk check-in flow. The Shift preview's 3-swap rotation and relief eligibility are placeholder game rules awaiting real policy input.
4. **Verified office procedures** for greeting, triage, document checks, escalation and hand-off. None are implemented.
5. **Accessibility and inclusion requirements:** wheelchair access, priority seating, interpretation/language needs, sensory needs, assisted-service timing, and whether these affect queue priority.
6. **Physical layout facts:** actual floor area, room adjacency, accessibility compliance, occupancy, security and data-protection constraints, CCTV/signage rules and permitted use of the PERKESO name/identity.
7. **What the game is for:** training, process familiarisation, research, demonstration or entertainment; assessment criteria and any accreditation requirements.
8. **Permitted content sensitivity:** how to depict enforcement, benefits, employer services and customer vulnerability respectfully, and what content review is required.
9. **Performance and deployment target:** which host, browser, resolution and frame-rate budget are contractual, and whether WebGPU is required.
10. **Legal/licence sign-off** for using the fictionalised PERKESO Keningau name and any real-world symbols.
11. **Audio, voice and language requirements** (Bahasa Melayu/English), and localization scope.
12. **Data schema requirements** for saving sessions and reporting synthetic analytics.
13. **Shift Challenge tuning inputs:** realistic energy/rotation/break assumptions, guest targets, whole-shift minimum-energy thresholds, wait/star criteria and any difficulty ladder if the game is ever intended to reflect or train real practice. Current Latihan/Piawai/Puncak values are synthetic (see `docs/SHIFT_GAME.md`).

Until these are answered, all invented details must remain clearly marked synthetic and should be trivial to replace (scenario config, layout JSON, roster data).

---

## 7. Future phases (proposed, subject to requirements sign-off)

| Phase | Theme | Tentative outcomes |
| --- | --- | --- |
| 1 | Playable core & host validation | RTX 4080 benchmark, host GPU QA, deepen the shipped Shift preview (more scenarios, richer rotation/break model), player movement/interactions, save/load, navmesh upgrade |
| 2 | Content & narrative | More characters/hair/attire, dialogue and scenario writing, guided tutorial, audio, localisation, richer office props |
| 3 | Systems depth | Staff scheduling, realistic triage flows only after domain sign-off, accessibility scenarios, reporting/analytics, scenario editor |
| 4 | Polish & delivery | WebGPU/KTX2/LOD optimization, final character fidelity, automated visual regression, deployment packaging |

---

## 8. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Fictional procedures mistaken for real ones | Misinformation / harm | In-app banners, disclaimers, synthetic labels, unresolved-requirements register |
| Sandbox cannot validate RTX 4080 | Performance targets unverified | CPU/software baselines + host rerun procedure + explicit status |
| Character realism below "AAA" | Visual quality gap | Semi-realistic MPFB prototypes, studio renders/boards, clear improvement plan |
| Queue/actor timing drift on slow devices | Visual misalignment | Shared fixed-step sim, clamped actor dt, debug `settle`, e2e checks |
| Asset-licensing ambiguity | Legal/reputational risk | CC0/CC-BY/OFL/MIT-only register, original textures, CC0 provenance notes |
| Scope creep in Phase 0 | Incomplete foundation | Deliverables tracked in `PROGRESS.md`; gameplay deferred to Phase 1 |

---

## 9. Definition of done for Phase 0

- All ten deliverables exist and are reachable from `README.md` and `HANDOVER.md`. ✅
- Required documents are complete and consistent with code/assets. ✅
- A new agent can run the app, tests, asset scripts and benchmarks from the docs. ✅
- The prototype visibly demonstrates layout, staff, customers, queue flow and animation. ✅
- Limitations (notably RTX 4080 access and character realism) are documented honestly. ✅
- No real personal data, production integration or unverified statutory logic exists. ✅

### Unresolved public-game release requirements (2026-12-20)
- Validate the four fictional campaign stories with first-time and returning players; measure comprehension and voluntary enjoyment, not compulsion.
- Verify actual MSI GTX 1050, Android and RTX 4080 responsiveness and 3D rendering; define release device floor with owner. Lightweight 2D mode must stay equivalent in game rules.
- Obtain explicit public branding/name/mark permission or prepare a distinct fictional unbranded edition; determine project redistribution licence. See `docs/PUBLIC_RELEASE.md`. No real procedure or statutory logic may be inferred from the game.
