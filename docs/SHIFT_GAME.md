# Shift Challenge — playable mini-game design and implementation

- **Added:** 2026-12-19 (post-handover usability pass)
- **Status:** Implemented and playable in the browser; synthetic training game only.
- **Code:** `app/src/game/ShiftGame.ts`, `app/src/main.ts` (Shift tab/UI), `app/src/scene/StaffSystem.ts` (live counter rotation), `app/src/data/roster.ts` (relief eligibility), `app/src/sim/queue/QueueSimulation.ts` (counter staffing/pace hooks).
- **Tests:** `app/tests/shift.test.ts` (7 tests), queue/roster hook tests, browser checks `onboarding_check.mjs`, `shift_check.mjs`, `shift_tabs_check.mjs`.
- **Screenshots:** `renders/web/13_onboarding_welcome.png`, `15_shift_briefing.png`, `16_shift_in_progress.png`, `17_shift_rotated.png`, `18_shift_passed.png`.

> **Fictional game:** PERKESO Keningau, its staff, badge codes, visitor behaviour, timings, energy rules, targets and scores are invented for this prototype. This is not an official operating procedure, HR policy or performance standard.

---

## 1. What the player does

The player is a fictional **Floor Coordinator** with two jobs: keep the two counters properly staffed (one officer + one clerk) and keep those staff fresh enough to serve guests efficiently for a two-minute synthetic shift.

Flow:

1. Open the app. The welcome card offers **Main Shift Challenge**, **Tengok simulasi pelanggan** (Queue demo) and **Teroka pejabat** (Explore).
2. On the **Shift** tab, read the briefing and press **Mula Syif**. The 02:00 clock starts.
3. Watch the two **counter cards** (staff name, energy bar, fatigue/tempo state, guest at the counter) and the four metrics (Target, Selesai, Purata tunggu, Pertukaran).
4. When energy drops, choose an eligible relief person from the card's dropdown and press **Ganti**. The outgoing counter staff member returns to their own pod desk, and the incoming colleague takes over in the 3D scene (behind a brief scene wipe).
5. Use **Jeda/Sambung** to pause planning and 1×/2×/4× for pace. The timer stops while paused.
6. At 00:00 the shift ends automatically and a result card shows pass/fail, reasons, stars and the metrics; **Cuba Lagi** starts a fresh shift.
7. The persistent **?** button or **?** key reopens the help overlay at any time.

The Queue demo and Explore tabs remain available. The Shift tab uses the same simulation lane, so switching to a normal Queue scenario abandons the active shift; entering Shift again starts from a fresh briefing.

---

## 2. Rules (implemented exactly as configured)

| Rule | Value | Notes |
| --- | --- | --- |
| Shift duration | 120 seconds | Simulated time; stops when paused. |
| Guest target | **9** completed guests | `ShiftGameConfig.targetServed`; `stats.completed` is used. |
| Energy requirement | Final lowest counter-staff energy **≥35%** | Both conditions are required for a pass. |
| Start energy | 100% for all eligible staff | Counter staff start at the counters. |
| Energy drain | −0.85 percentage points/second while on a counter | Continuous while on post, not only while serving. |
| Energy recovery | +1.5 points/second while off a counter | Reserve/relieved staff rest at their desks. |
| Fatigue thresholds | Below 45% → service pace ×1.12; below 20% → ×1.28 | The multiplier applies to new tickets called after the threshold; already-called tickets keep their end time. |
| Rotations | Up to **3** per shift | Each swap consumes one; no swap between officer and clerk pools. |
| Relief eligibility | Officers: roles starting `Pegawai` (9 people). Clerks: roles containing `Kerani` or `Pembantu Am Rendah` (6 people). | The manager (`Pengurus`) and unit head (`Ketua Unit Penguatkuasaan`) are not in the relief pool. This is a gameplay rule, not an HR policy. |
| Counter invariant | Exactly 2 counters, 1 officer + 1 clerk, distinct staff from the roster | Enforced by `validateCounterStaffing`; rotation cannot break it. |
| Stars | 1 for passing; +1 if avg wait ≤45 s; +1 if final lowest energy ≥60% | Stars are cosmetic feedback; pass/fail is based on the two requirements above. |
| Result | Pass only if both guest target and energy requirement are met | Failure message names every unmet condition. |

All thresholds live in `SHIFT_GAME_CONFIG` (`app/src/game/ShiftGame.ts`) and drive the Shift tab texts and in-app help at runtime (`applyShiftConfigTexts`).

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

| Play pattern | Served | Final lowest energy | Outcome |
| --- | --- | --- | --- |
| No rotations | 10 / 9 | 0% | **Fail** on energy (guest target met) |
| Rotate both counters at ~80–84 s to fresh staff | 10 / 9 | 66–69% | **Pass**, 3 stars (avg wait ≈41 s) |
| Rotate both counters at 55 s | 10 / 9 | ≈45% | Pass, 2 stars |
| Counter 1 at 40 s, Counter 2 at 60 s (2 used) | 10 / 9 | 32% | Fail on energy |
| Both at 30 s, then Counter 1 at 70 s (3 used) | 10 / 9 | 23.5% | Fail on energy |

Why these numbers: the shift is capacity-limited around 10 served guests by 120 s; guest count alone does not differentiate good play. The energy requirement makes rotation timing and energy management the actual decision. Rotating too early leaves the new staff tired at the end; never rotating leaves both counters exhausted. The players can plan while paused and use 2×/4× if they want a quicker session. These outcomes are covered by `tests/shift.test.ts`; tuning changes may require updating expectations and this table.

*Possible future tuning:* use lowest energy observed during the shift (rather than final energy only) to remove the late-rotation loophole; add a break/handover cost; use different guest targets per difficulty. These are not implemented.

---

## 4. Interaction and implementation map

- **UI:** the Shift tab in `app/index.html` contains the timer/progress, briefing rows, controls, metrics, generated counter cards and result area. The onboarding/help overlays were extended in the same pass.
- **Game state:** `ShiftGame` owns the phase (`briefing`/`running`/`ended`), shift elapsed time, rotations used, per-staff energy, service-pace application, rotation validation and result calculation.
- **Simulation coupling:** while a shift is running, the main loop calls `shiftGame.tick(dt)` instead of `sim.tick(dt)`. `ShiftGame.tick` applies the current fatigue pace, advances the attached `QueueSimulation` by the requested time (clamped to the remaining shift), drains/recovers energy and ends the shift at 120 s or when all guests are served.
- **Simulation API additions:** `QueueSimulation.setCounterStaff(counterId, staffId)` (validates roster IDs and distinctness, keeps fixed counter roles) and `QueueSimulation.setCounterServiceMultiplier(counterId, multiplier)` (1×–3× clamp; affects tickets called after it is set; reset returns it to 1×). Snapshots derive `staffing` from the live counter runtime so roster/queue panels stay consistent.
- **3D staff:** `StaffSystem.applyCounters(counters)` moves the live counter occupants to their Serve stations and returns everyone else to their own pod desk. A brief `.scene-wipe` fade masks the swap. Counter cards in the Queue tab show live staff names; the Cast tab recalculates live locations when opened.
- **Time handling:** the loop keeps a 0.1 s visual dt for camera/animation but a separate simulation dt (capped at 1 s) so the shift timer and queue stay near wall-clock time even when the renderer is slow/software. On normal GPUs both behave like real time. 3D walk animation is real-time, so actors can lag when using 4× or on very slow software rendering.
- **Debug API:** `window.__OFFICE__.getShiftState()`, `startShift()`, `rotateShift(counterId, staffId)` expose the game for automated checks and evidence capture. The UI flows are also exercised with real clicks/selects in the browser checks.
- **Onboarding:** the bare URL opens a Malay-first welcome card (primary CTA **Main Shift Challenge**). Choosing it enters the Shift tab and starts the shift. Choosing the Queue demo button starts that simulation; choosing Explore leaves it paused. Overlays trap focus, move focus to the main action, close on Escape before the console collapses, and the help button/`?` key reopens the guide.

---

## 5. Verification evidence

Commands (server required on `http://127.0.0.1:4173/`):

```bash
cd app
npx tsc --noEmit
npm test                         # 4 files, 30 tests
node scripts/onboarding_check.mjs   # welcome/help/focus/keyboard checks
node scripts/shift_check.mjs        # start → pause → UI rotate → finish/replay → live-loop end
node scripts/shift_tabs_check.mjs   # Shift/Queue/Cast interplay, scenario switch, live cast labels, ?tab=shift
```

- Unit: `tests/shift.test.ts` covers scenario registration, briefing freeze, clean restart, eligibility, role/distinctness/current-occupant/budget validation, relief options, a no-rotation failure, a pass with timely relief, duration clamping and post-end rotation rejection.
- Queue hook tests: live staffing updates and service multiplier effects/reset.
- Roster tests: relief pools contain 9 officers and 6 clerks, disjoint, excluding manager/head.
- Browser checks: all pass on the production build; logs are saved as `renders/bench/onboarding_check.txt`, `shift_check.txt`, `shift_tabs_check.txt`.
- Actual screenshots show the Shift tab briefing, mid-shift state, relief swap and winning result (`renders/web/15`–`18`).
- The winning showcase was staged with debug time-steps and `rotateShift` calls for a deterministic screenshot; the pass/fail logic is independently verified in unit tests, and a UI-click rotation plus a real main-loop 4× finish are verified in `shift_check.mjs`.

---

## 6. Known limits and next ideas

- No audio, dialogue, player avatar, save/load, difficulty selector or leaderboard. The shift always uses the same deterministic preset.
- Rotation is allowed at any time while running, even mid-service; the guest at a counter stays with that counter. Fatigue affects only future service calls, not ones already scheduled.
- Eligibility rules (officer = `Pegawai`, clerk = `Kerani`/general assistant, manager/head excluded) are gameplay invention, not a verified HR policy; adjust in `eligibleCounterStaff` with stakeholder input.
- Only final energy is used for pass/stars; a late swap can inflate it. Tracking lowest energy over the shift is a recommended tightening.
- The 3D swap is an instant reposition hidden by a fade; there is no walk-around animation.
- Under software WebGL, frame rate is very low; the simulation clock follows wall time but 3D motion can visibly lag. The footer honestly reports the renderer.
- The target/stars tuning is based on a handful of deterministic runs, not playtesting with real users. A Phase 1 playtest should validate clarity, difficulty and pacing.
- This game does not implement, imply or replace any statutory eligibility, benefit, enforcement or HR decision. Any move toward realistic procedures needs the sign-off and requirement register in `PRD.md` §6.
