# Customer Scenarios and Queue Prototype

- **Version:** Phase 0 + follow-up hooks · 2026-12-19
- **Status:** Isolated deterministic queue prototype implemented, tested and connected to 3D actors. The follow-up adds a game-only `shift` scenario, live counter-staff assignment and service-pace multipliers for the Shift Challenge.
- **Fiction notice:** Every workload, ticket category, service time, priority rule and person here is invented for the prototype. These are **not verified PERKESO Keningau procedures or measured data**.

Implementation: `app/src/sim/queue/` (pure TypeScript) · game layer: `app/src/game/ShiftGame.ts` · 3D actor mapping: `app/src/scene/CustomerSystem.ts` · staff placement: `app/src/scene/StaffSystem.ts` · navigation: `app/src/scene/publicNav.ts` · tests: `app/tests/queue.test.ts` and `app/tests/shift.test.ts`.

---

## 1. Purpose

The queue prototype is the first piece of gameplay logic. It is deliberately isolated from rendering so it can be tested, balanced and replaced independently. It answers:

- How do synthetic customers enter, check in, wait, get called, get served and leave?
- How do three lane places, 16 waiting seats and four overflow places fill and release over time?
- How do two counters (one officer + one clerk) share the load while the staffing invariant always holds?
- How does the 3D office show this without the visuals ever mutating the simulation?

---

## 2. Synthetic data model

### Ticket categories

| Code prefix | Category id | Label (invented) | Meaning in this prototype | Routing/eligibility |
| --- | --- | --- | --- | --- |
| A | `faedah` | Faedah | Generic synthetic "benefits" ticket | None |
| B | `majikan` | Majikan | Generic synthetic "employer" ticket | None |
| C | `penguatkuasaan` | Penguatkuasaan | Generic synthetic "enforcement" ticket | None |

- Any category can be served by either counter; **no real eligibility or routing logic exists**. Category affects only synthetic service-time ranges and the displayed label.
- The in-app registry lists this label mapping, and the queue footnote restates that the policy is a synthetic prototype.
- Each ticket also has a synthetic name generated from a small fictional list and a ticket number such as `A-001` (prefix + padded category sequence).
- Guests may be marked `assisted` (seeded random probability per scenario); this multiplies service time by the scenario's `assistedMultiplier`. There is no visual need marker in Phase 0.

### Ticket state machine

```
checkin ──(7.8 s, unless held for capacity)──► waiting
waiting ──(called when a counter is idle)──► called (walking to counter, approach 4.2 s)
called ──(approach done)──► serving (service duration by category × assisted multiplier)
serving ──(done)──► leaving (5.5 s)
leaving ──(counter free)──► removed; completed += 1
```

- Time advances only through `tick(dt)`; it accumulates input and executes fixed **0.1 s** steps. There is a snapshot API and an event log.
- Arrival process: deterministic seeded random generator (Mulberry32) producing arrival intervals, category and service durations. Seeded initial waiting guests are pre-created with synthetic prior wait times so scenarios start mid-stream. When a scenario has `initialWaiting` guests beyond available waiting capacity they are skipped rather than queued invisibly in the tests; normal arrivals that exceed capacity are held at check-in.
- Counter dispatch (synthetic placeholder policy): call the waiting guest with the earliest `waitingSince` (FIFO), tie-broken by ticket sequence; idle counters are considered starting from the counter after the last one dispatched, which alternates service fairly between the two counters. A counter's full cycle is idle → approach (4.2 s) → service → closing (guest leaving, 5.5 s) → idle.
- Waiting capacity and placement (queue-first synthetic policy): when a guest's check-in finishes, the simulation tries:
  1. lane place 0, 1, 2 (3 places, immediately in front of the counters), then
  2. the next free waiting seat from the layout's ordered 16 seat IDs, then
  3. overflow place 0–3 (4 places in the public zone's east side).
  If all 20 places are full, the ticket stays in `checkin` with `heldForCapacity = true` and is retried each step ("capacity hold"). When a lane place opens, guests in seats/overflow compact in simulation logic to the earliest free place (the 3D system replans paths toward new snapshot locations).
- The Queue demo keeps the officer and clerk fixed at Counter 1 and 2 (Daniel and Farah). The Shift game can assign an eligible relief officer/clerk to the matching counter without changing the counter's role. Both counters serve any category; fairness comes from the alternating dispatch, not from role restrictions.
- `setCounterStaff(counterId, staffId)` validates distinct roster members and keeps the role attached to the counter. `setCounterServiceMultiplier(counterId, multiplier)` (1–3×) slows services called after it is set, which the Shift game uses for fatigue. Both reset to defaults on `reset()`.

### Snapshot shape (public API)

`QueueSimulation.snapshot()` returns plain, immutable-by-convention data:

```ts
{
  time, scenarioId, scenarioName,
  counters: [{ id, label, role, staffId, phase, ticketId, ticketNumber, ticketCategory, ticketState, since, served }],
  tickets: [{ id, sequence, number, category, categoryLabel, syntheticName, state, location,
              assisted, seeded, arrivedAt, checkinEndsAt, waitingSince, calledAt, serviceStartsAt,
              serviceEndsAt, leavingEndsAt, counterId, timings, heldForCapacity }],
  stats: { elapsedSeconds, arrived, scheduledArrivals, completed, active, waiting, queueWaiting, seatedWaiting,
           overflowWaiting, checkingIn, withCounter, leaving, arrivalsComplete, avgWaitSeconds, maxWaitSeconds, ... },
  staffing: { counterStaffCount, officerStaffId, clerkStaffId, invariant },
  events: [{ id, time, type, message, ticketId, ticketNumber, counterId }]
}
```

Events include `arrival`, `checkin_complete`, `called`, `service_start`, `service_complete`, `exit`, `held_for_capacity`, `joined_queue`, `burst`, `staff_change` (follow-up) and scenario lifecycle events. The UI renders the most recent events and active tickets; stats feed the four stat cards.

---

## 3. Scenario presets

The four Queue demo scenarios and the game-only `shift` scenario all use two counters, 3 lane places, 16 seats and 4 overflow places. Common timings for the four Queue presets: check-in 7.8 s, approach 4.2 s, leave 5.5 s; the Shift preset overrides them (see its row).

| Scenario id | Display name | Seed | Initial waiting | Initial spacing / first arrival delay | Regular arrival interval | Burst | Max tickets / arrival window | Category weights (A/B/C) | Service ranges (s) A / B / C | Assisted chance × multiplier |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `calm` | Calm morning | 20260119 | 2 | 1.4 s / 3.5 s | 12–18 s | — | 12 / 150 s | 50% / 30% / 20% | 16–24 / 12–18 / 18–28 | 14% × 1.40 |
| `busy` | Busy mid-morning | 20260207 | 6 | 1.1 s / 2.0 s | 5.2–8.0 s | — | 26 / 210 s | 48% / 28% / 24% | 18–27 / 14–21 / 22–33 | 20% × 1.45 |
| `surge` | Late-morning surge | 20260331 | 4 | 1.0 s / 1.4 s | 7.5–11.0 s | after 24 s: 6 arrivals at 2.2–3.4 s | 28 / 220 s | 46% / 29% / 25% | 19–28 / 15–22 / 22–34 | 18% × 1.50 |
| `assisted` | Assisted-visitor morning | 20260412 | 4 | 1.2 s / 2.5 s | 8.5–13.0 s | — | 18 / 190 s | 55% / 25% / 20% | 17–25 / 13–20 / 19–29 | 48% × 1.55 |
| `shift` (**gameOnly**) | Keningau morning shift (game) | 20260521 | 4 | 1.0 s / 1.5 s | 4.2–6.4 s | — | 16 / 84 s | 50% / 30% / 20% | 12–17 / 9–13 / 14–20 | 16% × 1.35 |

`shift` uses check-in 5.0 s, approach 3.5 s and leave 4.5 s. It is not one of the four Queue demo presets: the Queue scenario dropdown filters it out and shows a disabled "Shift Challenge (game tab)" entry when the simulation lane is occupied by the game. Its customer target, energy, pacing and rotation rules are documented in `docs/SHIFT_GAME.md`.

Design intent:

- **Calm** — easy observation; shows seating, calls and the two counters without pressure.
- **Busy** — fills most seats; good overview demonstration; used in final screenshots and benchmarks.
- **Surge** — tests burst arrivals, queue compaction, overflow and seat reuse.
- **Assisted** — more visitors needing extra time without changing queue order or counter roles; demonstrates that assisted service slows throughput while the staffing invariant holds.

These ranges are tuned for the prototype's pacing, not real service standards.

### Warm start and replay

- At construction the scenario seeds `initialWaiting` tickets. The simulator immediately dispatches idle counters, so in `busy` at time 0 two of the six seeded tickets are already called to the counters and four are waiting. This makes the first frame visually alive.
- Same seed and same sequence of control inputs produce the same snapshot sequence (tested).
- Switching scenario or pressing Reset creates a fresh simulation and clears/recreates 3D actors; Reset preserves the selected scenario and current speed/pause state as implemented in the UI.

---

## 4. Simulation ↔ 3D mapping

The 3D layer never writes simulation state. `CustomerSystem.sync(snapshot)` reads tickets and resolves visual goals from ticket state/location:

| Simulation state/location | Queue spot (simulation) | 3D goal (Three.js x,z) | Animation intent |
| --- | --- | --- | --- |
| `checkin` | — | Kiosk stand (assigned reservation) or kiosk holding, walking in from entry | `Walk` → `Idle` |
| `waiting` / queue | lane index 0–2 | Lane spots `(0,4.05)`, `(0,5.15)`, `(0,6.25)` | `Idle` standing, facing counters |
| `waiting` / seat | seat ID | Approach point then a 0.55 s slide onto the seat centre; seated | `SitIdle` |
| `waiting` / overflow | overflow index 0–3 | Overflow spots `(5.6,7.75)`, `(6.3,7.75)`, `(5.6,7.1)`, `(6.3,7.1)` | `Idle` |
| `called` | counter | Counter stand `(-2.42,2.72)` or `(+2.42,2.72)` | `Walk` → counter-facing `Idle` |
| `serving` | counter | Same stand | `Talk` |
| `leaving` | exit | Exit `(0.8,10.4)` through the entrance | `Walk` → removed when the actor arrives and the ticket is gone |
| held at check-in | — | Kiosk stand | `Idle` |

Additional implementation details:

- Guests new to the app spawn at the entry point `(0.2,8.2)`, walk to a kiosk (two reserved stands; a queue of up to two more guests waits at the holding point), then walk from kiosk to their snapshot waiting location. At peak, many guests may be in transit while the simulation already sees them as waiting; the e2e check waits/settles actors before verifying positions.
- Seats are reached from the aisle side: each seat plan has a stand-up approach point; `SitIdle` plus a slide-over interpolation places the guest on the seat. Reuse starts from the seat approach to avoid cutting through chair geometry.
- Movement uses the deterministic grid pathfinder (A* + smoothing) plus local separation between walkers; path speed is capped and the actor dt is clamped (0.05 s per substep when settling) so actors cannot teleport over long frame gaps.
- Orphaned actors (ticket removed, reset, scenario switch) walk out or are cleared; if the app resets customers, `CustomerSystem.reset()` removes clones and reservations.
- Every actor gets a seeded prototype archetype, animation offsets and scale from the same scenario RNG seed sequence, so visuals are repeatable.
- Blob shadows are visual only; no physics or collision with furniture beyond the nav obstacles.

### E2E verification results

`app/scripts/e2e_check.mjs` advances the busy scenario over 18 × 10 s windows, settles visual actors, and compares each ticket's simulation location to actor positions/clips. Result: 180 s simulated, 10 completed, 22 active/guest actors at that time, every seated guest within 8 cm of their seat and playing `SitIdle`, every queue guest at the correct lane spot with `Idle`, called/serving guests at the correct counter with `Idle`/`Talk`; 0 misplaced actors, 0 browser errors. See [docs/EVIDENCE.md](docs/EVIDENCE.md).

---

## 5. UI controls and interpretation

**Queue demo tab**

- **Scenario select** — four synthetic Queue presets. Changing it resets the scenario with its seed. While the Shift game owns the lane, the select displays the disabled game entry instead.
- **Play/Pause** — pauses the simulation clock and actor animations; the 3D orbit controls remain available.
- **+5 s** — advances 5 s immediately (fixed-step) and updates counters/stats; respected speed factor affects running playback only.
- **Reset** — reconstructs the scenario at t = 0; two seeded tickets are immediately called, visual actors cleared/re-seeded.
- **Speed 1× / 2× / 4×** — multiplies simulated time by running extra fixed steps per frame. Actor walk speed follows real time, so at 4× the 3D guests can lag behind the simulation snapshot; this is a known Phase 0 simplification (queue-stats/report screenshots use +step and settle helpers to align visuals).
- **Staffing chip** — `Validated · 2 counter staff · 1 officer + 1 clerk`. Invalid staffing throws when the simulation is configured, so the UI only ever displays the validated label. Counter cards show role, staff name, current ticket/phase and served count.
- **Stats** — Waiting count = all waiting categories combined; Seated = seated guests; Completed = finished tickets; Avg wait = average simulated wait of called tickets (shown as `—` when none).
- **Active tickets** — list (newest convenient order) with category diamond, number and location/phase; includes a scrollable stack up to 11+ visible entries as space allows.
- **Event stream** — simulated events with clock and plain-language text (readable and scroll-limited); timestamps are simulation time.
- The footer text restates that the policy is a prototype and not verified operating procedure.
- The Shift Challenge (separate tab) reuses this queue simulation through `ShiftGame`; its own UI, targets, rotation rules and result screens are documented in `docs/SHIFT_GAME.md`.

**Explore/Cast** do not depend on simulation state except for the 3D staff/customer actors.

---

## 6. Tests and invariants

`app/tests/queue.test.ts` (Vitest) covers:

- Staffing invariant: exactly two counters, exactly one officer and one clerk, distinct staff IDs from the `staff_` roster; invalid configurations throw (wrong count, wrong role mix, duplicate staff, non-roster IDs).
- Fixed staff configuration: Daniel (officer) on Counter 1 and Farah (clerk) on Counter 2; counters never become unstaffed.
- Scenario mechanics: seeded warm start for busy; FIFO call order; alternating counter dispatch when both are idle; determinism and reset equality; final stats consistency; snapshot immutability; assisted multiplier effect; capacity hold and release; all scenarios remain within capacity/duration invariants over 4 simulated minutes.
- Tests run at pure-domain speed (no browser/Three.js).

Follow-up hook tests in `tests/queue.test.ts` cover live counter reassignment (invariant preserved, duplicate/unknown counter/unknown IDs rejected, reset restores Daniel/Farah) and service-pace multipliers applied to subsequently called tickets and cleared on reset. `tests/roster.test.ts` covers the relief pools. `tests/shift.test.ts` covers the game layer. Related tests: `tests/nav.test.ts` validates public paths and obstacles; `tests/roster.test.ts` validates staff counts, roles, genders, badges, layout alignment and GLB presence.

---

## 7. How to extend scenarios

1. Add/edit a `ScenarioDefinition` in `app/src/sim/queue/scenarios.ts` (new `id`, seed, arrival/service/category/assisted config, optional burst).
2. Add its `ScenarioDefinition`; `buildScenarioSelect()` in `app/src/main.ts` fills the Queue dropdown from non-`gameOnly` scenarios. No hard-coded option is needed unless you want a new category.
3. Update tests/expectations if needed (avoid brittle exact stats unless deterministic).
4. Keep labels synthetic; don't introduce real service categories or procedures without domain sign-off recorded in `PRD.md`.

**Potential new parameters for Phase 1:** per-counter role restrictions (if domain-approved), priority/assistance rules, appointment-only streams, no-show rates, multi-visit guests, translation/interpreter time, hand-off to consultation, counter closure windows, staff rotation.

---

## 8. Open questions and unresolved requirements

1. What are the real customer categories, ticket prefixes, service routing and priority rules (if any)?
2. Is service split by counter role (officer vs clerk) in the real office? Phase 0 lets both serve all synthetic categories.
3. What waiting discipline and seat allocation policy reflect real operations, accessibility and dignity needs?
4. What are realistic arrival patterns, service durations and abandonment behavior? (Abandonment is not modeled; guests never give up in Phase 0.)
5. How are assisted/non-Malay-speaking/wheelchair-using guests handled in a real branch? Phase 0 uses only a synthetic service-time multiplier.
6. What happens when all seats and overflow are full? Phase 0 holds guests in check-in; real offices might ask people to return later, issue appointments, or open extra space.
7. Does the office rotate staff between counters and desks, and what relief/break coverage is required? The Shift preview implements only three synthetic swap windows; real policy, eligibility and break rules remain open.
8. What records of wait times/completion would be appropriate, and what privacy/retention rules apply to any real reporting?

Until these are answered, the queue prototype is a game-flow lab, not an operational model.
