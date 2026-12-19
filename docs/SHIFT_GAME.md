# Shift Challenge — playable mini-game design and implementation

- **Added:** 2026-12-19 (post-handover usability pass); extended 2026-12-20 with a whole-shift minimum-energy rule and three difficulty presets.
- **Status:** Implemented and playable in the browser; synthetic training game only.
- **Code:** `app/src/game/ShiftGame.ts`, `app/src/game/shiftRecords.ts` (local best-record helpers), `app/src/main.ts` (Shift tab/UI + localStorage wiring), `app/src/scene/StaffSystem.ts` (live counter rotation), `app/src/data/roster.ts` (relief eligibility), `app/src/sim/queue/QueueSimulation.ts` (counter staffing/pace hooks).
- **Tests:** `app/tests/shift.test.ts` (11 tests), `app/tests/shiftRecords.test.ts` (4 tests), queue/roster hook tests, browser checks `onboarding_check.mjs`, `shift_check.mjs`, `shift_tabs_check.mjs`, `shift_records_check.mjs`.
- **Screenshots:** `renders/web/13_onboarding_welcome.png`, `15_shift_briefing.png`, `16_shift_in_progress.png`, `17_shift_rotated.png`, `18_shift_passed.png`.

> **Fictional game:** PERKESO Keningau, its staff, badge codes, visitor behaviour, timings, energy rules, targets and scores are invented for this prototype. This is not an official operating procedure, HR policy or performance standard.

---

## 1. What the player does

The player is a fictional **Floor Coordinator** with two jobs: keep the two counters properly staffed (one officer + one clerk) and keep those staff fresh enough to serve guests efficiently for a two-minute synthetic shift. The energy rule is deliberately demanding: the **lowest energy reached by any counter staff member during the whole shift** must stay above the preset's threshold, so a late swap cannot erase an earlier dip.

Flow:

1. Open the app. The welcome card offers **Main Shift Challenge**, **Tengok simulasi pelanggan** (Queue demo) and **Teroka pejabat** (Explore).
2. On the **Shift** tab, choose a difficulty **Latihan / Piawai / Puncak**, read the briefing and press **Mula Syif**. The 02:00 clock starts. Difficulty cannot be changed while a shift is running; choosing another preset between shifts resets to a new briefing.
3. Watch the two **counter cards** (staff name, energy bar, fatigue/tempo state, guest at the counter) and the five metrics (Target, Selesai, Purata tunggu, Tenaga min, Pertukaran).
4. When energy drops, choose an eligible relief person from the card's dropdown and press **Ganti**. The outgoing counter staff member returns to their own pod desk, and the incoming colleague takes over in the 3D scene (behind a brief scene wipe).
5. Use **Jeda/Sambung** to pause planning and 1×/2×/4× for pace. The timer stops while paused.
6. At 00:00 the shift ends automatically and a result card shows pass/fail, reasons, stars, difficulty, the metrics and the current local best record; **Cuba Lagi** starts a fresh shift at the same preset.
7. A passed shift updates the local best record for that difficulty (stars → whole-shift minimum energy → average wait → served). Failed runs and worse scores do not overwrite an existing record. Records are shown in the briefing and result card and survive a page reload, but stay in this browser profile only. The persistent **?** button or **?** key reopens the help overlay at any time.

The Queue demo and Explore tabs remain available. The Shift tab uses the same simulation lane, so switching to a normal Queue scenario abandons the active shift; entering Shift again starts from a fresh briefing.

---

## 2. Rules (implemented exactly as configured)

| Rule | Value | Notes |
| --- | --- | --- |
| Shift duration | 120 seconds | Shared by all presets; simulated time stops when paused. |
| Guest target | **8 / 9 / 10** completed guests (Latihan / Piawai / Puncak) | `ShiftGameConfig.targetServed`; `stats.completed` is used. |
| Energy requirement | **Lowest counter-staff energy at any time during the shift** ≥ **30% / 35% / 40%** (Latihan / Piawai / Puncak) | Tracked in `ShiftGame.minCounterEnergy`; both conditions are required for a pass. A low value cannot be undone by a late swap. |
| Start energy | 100% for all eligible staff | Counter staff start at the counters. |
| Energy drain | −0.85 percentage points/second while on a counter | Continuous while on post, not only while serving. |
| Energy recovery | +1.5 points/second while off a counter | Reserve/relieved staff rest at their desks. |
| Fatigue thresholds | Below 45% → service pace ×1.12; below 20% → ×1.28 | The multiplier applies to new tickets called after the threshold; already-called tickets keep their end time. |
| Rotations | Up to **3 / 3 / 2** per shift (Latihan / Piawai / Puncak) | Each swap consumes one; no swap between officer and clerk pools. |
| Relief eligibility | Officers: roles starting `Pegawai` (9 people). Clerks: roles containing `Kerani` or `Pembantu Am Rendah` (6 people). | The manager (`Pengurus`) and unit head (`Ketua Unit Penguatkuasaan`) are not in the relief pool. This is a gameplay rule, not an HR policy. |
| Counter invariant | Exactly 2 counters, 1 officer + 1 clerk, distinct staff from the roster | Enforced by `validateCounterStaffing`; rotation cannot break it. |
| Stars | 1 for passing; +1 if avg wait ≤50/45/45 s; +1 if whole-shift minimum energy ≥40/45/45% (Latihan / Piawai / Puncak) | Stars are cosmetic feedback; pass/fail is based on the two requirements above. |
| Result | Pass only if both guest target and energy requirement are met | Failure message names every unmet condition. |
| Local records | Best passed result per preset in browser `localStorage` | Ranked by stars, then whole-shift minimum energy, then lower average wait, then served. Key: `perkeso-keningau.shift.records.v1`. Only scores/timestamps; no personal data, no server transfer. There is no clear/export UI and no cross-browser sync yet. |

Shared thresholds live in `SHIFT_GAME_CONFIG`; the three presets are assembled in `SHIFT_DIFFICULTIES` and looked up with `shiftDifficulty(id)` in `app/src/game/ShiftGame.ts`. The selected config drives the briefing, live metrics, result card and in-app help at runtime (`applyShiftConfigTexts`). The difficulty list and chosen preset can be deep-linked as `?tab=shift&difficulty=practice|standard|peak`.

### Difficulty presets

| Id | Label | Guest target | Pass: min energy throughout | Rotation budget | Avg-wait star | Min-energy star |
| --- | --- | --- | --- | --- | --- | --- |
| `practice` | Latihan | 8 | ≥30% | 3 | ≤50 s | ≥40% |
| `standard` | Piawai | 9 | ≥35% | 3 | ≤45 s | ≥45% |
| `peak` | Puncak | 10 | ≥40% | 2 | ≤45 s | ≥45% |

All presets share the same `shift` scenario, 120 s duration, 100% start energy, −0.85%/s counter drain, +1.5%/s off-counter recovery and 45%/20% fatigue thresholds. If a preset is selected at the ended screen, the game resets to a briefing at that preset before the next start.

### Shift scenario preset

The game uses a dedicated `shift` scenario (`gameOnly: true`) in `app/src/sim/queue/scenarios.ts`:

- seeded initial waiting: 4; scheduled arrivals: 16 (total 20); arrival window 84 s; interval 4.2–6.4 s; seed 20260521;
- check-in 5.0 s, approach 3.5 s, leave 4.5 s;
- category weights A/B/C = 50/30/20%; service ranges A 12–17 s, B 9–13 s, C 14–20 s; assisted chance 16% × 1.35;
- all synthetic and tuned for the mini-game, not measured service data.

The scenario appears as a disabled option ("Shift Challenge (game tab)") in the Queue tab's scenario list. It is not offered as one of the four Queue demo scenarios.

---

## 3. Pass/fail balance observed in automated tests

The `shift` preset is deterministic. Repeated runs (unit tests and browser checks) show:

| Preset | Play pattern | Served | Whole-shift minimum energy | Outcome |
| --- | --- | --- | --- | --- |
| Piawai | No rotations | 10 / 9 | 0% | **Fail** on energy (guest target met) |
| Piawai | Both counters relieved at 60 s | 10 / 9 | 49% | **Pass**, 3 stars (avg wait ≈41 s) |
| Piawai | Both counters relieved at 55 s | 10 / 9 | ≈44.8% | Pass, 2 stars (below the 45% energy-star target) |
| Piawai | Both counters relieved at 80 s (late) | 10 / 9 | 32% | **Fail** on energy — late relief cannot erase the earlier dip |
| Latihan | No rotations | 10 / 8 | 0% | **Fail** on energy |
| Latihan | Both at 45 s | 10 / 8 | 36.3% | Pass, 2 stars |
| Latihan | Both at 60 s | 10 / 8 | 49% | Pass, 3 stars |
| Puncak | No rotations | 10 / 10 | 0% | **Fail** on energy |
| Puncak | Both at 45 s | 10 / 10 | 36.3% | **Fail** (below 40% requirement) |
| Puncak | Both at 60 s (uses the 2-swap budget) | 10 / 10 | 49% | Pass, 3 stars |

Why these numbers: the shift is capacity-limited around 10 served guests by 120 s; guest count alone does not differentiate good play. With two swaps, a single swap per counter, the first and final staff member must both stay above the requirement. Under Piawai, the 3-star timing window is roughly 58–62 s for both counters: earlier leaves the replacement staff below 45% at the end, later leaves the outgoing staff below 45% at the moment of relief. Three swaps allow a more flexible plan but do not remove the whole-shift minimum. Players can plan while paused and use 2×/4× for a quicker session. These outcomes are covered by `tests/shift.test.ts`; tuning changes may require updating expectations and this table.

*Possible future tuning:* record export/clear and cross-device records, handover cost/cooldown, breaks, more scenarios and weekly challenges, and playtests to validate the difficulty curve. These are not implemented.

---

## 4. Interaction and implementation map

- **UI:** the Shift tab in `app/index.html` contains the timer/progress, difficulty selector, briefing rows, controls, five metrics (including the live whole-shift minimum), generated counter cards and result area. The minimum-energy tile gains a danger style if it falls below the preset requirement. The onboarding/help overlays were extended in the same pass and track the active preset.
- **Game state:** `ShiftGame` owns the phase (`briefing`/`running`/`ended`), shift elapsed time, rotations used, per-staff energy, whole-shift minimum energy, service-pace application, rotation validation and result calculation.
- **Records:** `shiftRecords.ts` is a pure helper module for record conversion, validation, ranking, parsing/serialisation and safe storage access (`StorageLike`). `main.ts` loads records at boot, commits a completed run at the end transitions (both the live loop and `stepSimulation`), saves only improved passed results, and renders the per-difficulty record line in the briefing and result card. Corrupted, unknown or invalid stored entries are ignored; unavailable storage degrades to an in-memory/no-record session without throwing.
- **Simulation coupling:** while a shift is running, the main loop calls `shiftGame.tick(dt)` instead of `sim.tick(dt)`. `ShiftGame.tick` applies the current fatigue pace, advances the attached `QueueSimulation` by the requested time (clamped to the remaining shift), drains/recovers energy and ends the shift at 120 s or when all guests are served.
- **Simulation API additions:** `QueueSimulation.setCounterStaff(counterId, staffId)` (validates roster IDs and distinctness, keeps fixed counter roles) and `QueueSimulation.setCounterServiceMultiplier(counterId, multiplier)` (1×–3× clamp; affects tickets called after it is set; reset returns it to 1×). Snapshots derive `staffing` from the live counter runtime so roster/queue panels stay consistent.
- **3D staff:** `StaffSystem.applyCounters(counters)` moves the live counter occupants to their Serve stations and returns everyone else to their own pod desk. A brief `.scene-wipe` fade masks the swap. Counter cards in the Queue tab show live staff names; the Cast tab recalculates live locations when opened.
- **Time handling:** the loop keeps a 0.1 s visual dt for camera/animation but a separate simulation dt (capped at 1 s) so the shift timer and queue stay near wall-clock time even when the renderer is slow/software. On normal GPUs both behave like real time. 3D walk animation is real-time, so actors can lag when using 4× or on very slow software rendering.
- **Debug API:** `window.__OFFICE__.getShiftState()`, `startShift()`, `rotateShift(counterId, staffId)` and `setShiftDifficulty(id)` expose the game for automated checks and evidence capture. The UI flows are also exercised with real clicks/selects in the browser checks.
- **Onboarding:** the bare URL opens a Malay-first welcome card (primary CTA **Main Shift Challenge**). Choosing it enters the Shift tab and starts the shift. Choosing the Queue demo button starts that simulation; choosing Explore leaves it paused. Overlays trap focus, move focus to the main action, close on Escape before the console collapses, and the help button/`?` key reopens the guide.

---

## 5. Verification evidence

Commands (server required on `http://127.0.0.1:4173/`):

```bash
cd app
npx tsc --noEmit
npm test                         # 5 files, 38 tests
node scripts/onboarding_check.mjs   # welcome/help/focus/keyboard checks
node scripts/shift_check.mjs        # start → pause → UI rotate → finish/replay → live-loop end → difficulty presets
node scripts/shift_tabs_check.mjs   # Shift/Queue/Cast interplay, scenario switch, live cast labels, ?tab=shift&difficulty=peak
node scripts/shift_records_check.mjs # save record, reload persistence, per-difficulty isolation, failed run ignored
```

- Unit: `tests/shift.test.ts` (11 tests) covers scenario registration, briefing freeze, clean restart, eligibility, role/distinctness/current-occupant/budget validation, relief options, whole-shift minimum tracking, late-relief failure, a 3-star pass at 60 s, difficulty preset definitions, playability/no-rotation failure for every preset, the stricter Puncak condition, duration clamping and post-end rotation rejection. `tests/shiftRecords.test.ts` (4 tests) covers passed-only records, ranking, defensive parsing and storage failures.
- Queue hook tests: live staffing updates and service multiplier effects/reset.
- Roster tests: relief pools contain 9 officers and 6 clerks, disjoint, excluding manager/head.
- Browser checks: all pass on the production build; logs are saved as `renders/bench/onboarding_check.txt`, `shift_check.txt`, `shift_tabs_check.txt`.
- Actual screenshots show the Shift tab briefing with the difficulty selector, five metrics and local-record line, mid-shift state, relief swap, winning result that updates the local best record, and the record shown in both the briefing and result card (`renders/web/15`–`18`).
- The winning showcase was staged with debug time-steps and `rotateShift` calls for a deterministic screenshot; the pass/fail logic is independently verified in unit tests, and a UI-click rotation plus a real main-loop 4× finish are verified in `shift_check.mjs`. The browser check also switches the Latihan/Piawai/Puncak presets through real buttons and confirms the target, thresholds and rotation budget update. `shift_records_check.mjs` verifies that a passed Latihan run writes a record, that it survives a page reload, that Puncak has no record until it earns one, and that a failed Puncak run creates no record.

---

## 6. Known limits and next ideas

- No audio, dialogue, player avatar, full session save/load, record export/clear or leaderboard yet. Local best records exist per difficulty, but there is no cross-device sync or account; clearing browser site data deletes them. There are three difficulty presets but they all share the same deterministic shift scenario.
- Rotation is allowed at any time while running, even mid-service; the guest at a counter stays with that counter. Fatigue affects only future service calls, not ones already scheduled.
- Eligibility rules (officer = `Pegawai`, clerk = `Kerani`/general assistant, manager/head excluded) are gameplay invention, not a verified HR policy; adjust in `eligibleCounterStaff` with stakeholder input.
- The minimum is sampled at the simulation steps; off-counter recovery is not part of the score. The three presets differ only in target, energy requirements, rotation budget and star thresholds, not in arrival/service randomness.
- The 3D swap is an instant reposition hidden by a fade; there is no walk-around animation.
- Under software WebGL, frame rate is very low; the simulation clock follows wall time but 3D motion can visibly lag. The footer honestly reports the renderer.
- The target/stars tuning is based on a handful of deterministic runs, not playtesting with real users. A Phase 1 playtest should validate clarity, difficulty and pacing.
- This game does not implement, imply or replace any statutory eligibility, benefit, enforcement or HR decision. Any move toward realistic procedures needs the sign-off and requirement register in `PRD.md` §6.
