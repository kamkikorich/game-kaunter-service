# Shift Challenge — playable mini-game design and implementation

- **Added:** 2026-12-19 (post-handover usability pass); extended 2026-12-20 with difficulty presets; **reworked 2026-12-20 into a full triage game** — guest patience/moods/walkouts, staff expertise, priority actions, scoring, medals, clarity UI, 3D mood chips, synth audio and a first-shift tutorial.
- **Status:** Implemented and playable in the browser; synthetic training game only. Balance is locked in by unit tests and a full UI playthrough check.
- **Code:** `app/src/game/ShiftGame.ts` (rules/scoring), `app/src/sim/queue/QueueSimulation.ts` (patience, walkouts, consults, dispatch), `app/src/sim/queue/types.ts` + `scenarios.ts`, `app/src/data/roster.ts` (expertise + relief eligibility), `app/src/game/shiftRecords.ts` (local best records, format v2), `app/src/audio.ts` (WebAudio synth), `app/src/scene/CustomerSystem.ts` (floating mood chips), `app/src/main.ts` (clarity UI, tutorial, wiring).
- **Tests:** `app/tests/shift.test.ts` (12 tests), `app/tests/patience.test.ts` (11 tests), `app/tests/queue.test.ts`, `app/tests/shiftRecords.test.ts` — 50 tests total. Browser checks: `shift_check.mjs` (full UI flow incl. clarity probes + tutorial), `shift_playthrough_check.mjs` (bot plays a real shift through the UI API and passes), `moodchip_check.mjs` (3D mood chips), plus the older tabs/records/onboarding checks.

> **Fictional game:** PERKESO Keningau, its staff, badge codes, visitor behaviour, timings, patience, energy rules, expertise, targets and scores are invented for this prototype. This is not an official operating procedure, HR policy or performance standard.

---

## 1. What the player does

The player is a fictional **floor coordinator** at a two-counter public office. Guests arrive, take a number at the kiosk and wait; the two counters serve them automatically. The player's job is everything the simulation cannot do by itself — **manage the humans**:

1. **Rest rotation.** Counter staff drain energy while working; tired staff serve slower, which grows the queue. Swap them out before they hit the pass/fail energy floor, let them recover at their desks, and bring them back. A full per-counter cycle (out + back) costs 2 of the 4 rotation budget.
2. **Expertise matching.** Every staff member is expert in zero or more of the three case categories — **F**aedah, **M**ajikan, **P**enguatkuasaan. Cases outside a server's expertise are 30% slower (they must consult a colleague; some become full referrals). Matching the roster to the queue's case mix is the deep decision of the game.
3. **Patience triage.** Every waiting guest has a draining patience bar: green → restless (amber, below 60) → angry (red, below 30) → **walks out angry** at zero. The player spends a limited **Utamakan** budget to pull a guest to the front of the queue before they storm out. Priority-need guests (♥ — elderly/OKU/pregnant, synthetic) give bonus points when served while patient and cost extra when they walk out.

Winning requires all three pass conditions at once, visible at all times in the **objective strip** at the top of the Shift panel.

---

## 2. Rules (implemented exactly as configured)

All values are synthetic gameplay tuning. `SHIFT_GAME_CONFIG` in `app/src/game/ShiftGame.ts` is the shared base; the three presets override it.

| Rule | Value (Piawai) | Notes |
| --- | --- | --- |
| Shift duration | 120 s | Simulated time stops when paused. |
| Guest target | 9 completed guests | `stats.completed`; walkouts never count as served. |
| Energy pass floor | whole-shift minimum counter energy ≥ 35% | Tracked per-staff across the entire shift — a late swap cannot erase an earlier dip. |
| Walkout allowance | ≤ 2 angry walkouts | Third angry walkout fails the shift even if everything else passed. |
| Energy drain / recovery | −1.1%/s on counter, +2.2%/s off counter | Recovery is deliberately faster than drain so the rest cycle is a real strategy. |
| Fatigue slowdown | below 45% → pace ×1.3; below 20% → ×1.7 | Applies to newly called tickets. |
| Rotation budget | 4 per shift | A full per-counter rest cycle costs 2 (out + back). Officer/clerk pools cannot cross. |
| Patience drain | 1.6–2.2 points/s per guest (random at check-in) | Restless below 60, angry below 30, walkout at 0. Drain pauses while paused; serving freezes patience. |
| Expertise mismatch | service ×1.3 slower | An empty expertise array means **no expertise** (everything slowed) — not "no penalty". Some mismatched cases escalate to a longer full referral (`consultKind: 'check' \| 'deep'`). |
| Utamakan budget | 3 per shift | Moves one waiting guest to the front of the dispatch order; refused if already prioritized, not waiting, or budget exhausted. |
| Priority-need guests | ♥ marker | +40 bonus when served with healthy patience; extra −100 penalty adjustment when they walk out angry. |

### Scoring

```
skor = 100 × pelanggan selesai        (servePoints)
     + Σ kesabaran semasa dipanggil    (moodBonus, rounded)
     ± pelarasan tetamu keutamaan ♥    (priorityNeedAdjustment)
     − 150 × walkout marah             (walkoutPenalty)
```

The live score is always visible as the fourth tile of the objective strip. Serving guests *early* is worth more than serving them late — patience is literally points.

### Medals (cosmetic, shown in the result card)

| Id | Label | Requirement |
| --- | --- | --- |
| `mesra` | Mesra Pelanggan | zero angry walkouts |
| `kpis` | KPI Pantas | average wait ≤ calmWaitTarget (45 s Piawai) |
| `tenaga` | Tenaga Terjaga | whole-shift minimum energy ≥ calmEnergyTarget (45% Piawai) |
| `sempurna` | Syif Sempurna | pass with all three of the above |

Stars: 1 for passing, +1 for the wait target, +1 for the energy target — so a perfect shift is 3 stars plus Syif Sempurna.

### Difficulty presets

| Id | Label | Target | Energy floor | Walkouts | Rotations | Utamakan |
| --- | --- | --- | --- | --- | --- | --- |
| `practice` | Latihan | 8 | ≥30% | ≤3 | 4 | 4 |
| `standard` | Piawai | 9 | ≥35% | ≤2 | 4 | 3 |
| `peak` | Puncak | 10 | ≥40% | ≤1 | 4 | 2 |

All presets share the same deterministic `shift` scenario. Deep link: `?tab=shift&difficulty=practice|standard|peak`.

### Shift scenario preset (synthetic)

- seeded waiting 4 + scheduled arrivals 14; arrival interval ≈7–10 s (≈7.1 guests/min, intentionally just below fresh service capacity); seed fixed — deterministic.
- service ranges: faedah 10–15 s, majikan 8–12 s, penguatkuasaan 12–17 s; assisted chance ×1.35.
- patience block: `drainMin 1.6, drainMax 2.2, restlessAt 60, angryAt 30`.

The arrival/capacity ratio is the single most important balance number: at ≥100% utilization waits explode structurally and no amount of player skill can prevent walkouts (proven by an infinite-energy probe during tuning). The scenario is tuned so the queue is *stable with fresh, expert staff* and *degrades when fatigue and mismatches accumulate* — the player's job is to stop that degradation.

---

## 3. Verified balance (locked in by tests)

| Tahap | Tanpa sebarang tindakan | Permainan pintar (sedar kepakaran + triaje) |
| --- | --- | --- |
| Latihan | **GAGAL** — tenaga mencecah 0% | LULUS 3★ |
| Piawai | **GAGAL** — tenaga 0% + walkout | LULUS 3★ — bot UI playthrough: skor 1070, tenaga min 51.6%, 2/2 walkout, 4/4 pertukaran |
| Puncak | **GAGAL** | LULUS 3★ — memerlukan rotasi sedar-kepakaran |

Evidence: `tests/shift.test.ts` encodes both sides of this contract (no-rotation fails, adaptive play passes) for every preset, and `scripts/shift_playthrough_check.mjs` plays a real shift through the exact API the UI buttons call. Do not weaken these tests when tuning; change the tuning instead.

Known open question: even perfect probe play typically sees 1–2 walkouts, so the **Mesra Pelanggan** medal (zero walkouts) may be very hard. That is acceptable for an aspirational cosmetic medal but worth revisiting with human playtesting.

---

## 4. Player-facing clarity systems

The original version failed its first user test — the player could not tell what the game wanted. The rework treats clarity as the core feature:

- **Objective strip** — three pass conditions + live score, always visible, each with a mini progress bar and ok/warn/fail color. Red means the shift is already lost.
- **Queue triage panel** — every waiting guest with ticket number, category letter, live patience bar, mood word, heart for ♥ guests and an **Utamakan** button (or a DIUTAMAKAN flag). Rows pulse red when angry.
- **Floating 3D mood chips** — canvas sprites above waiting guests in the 3D world: mood face (vector-drawn, color-coded), ticket number, patience bar, ♥ badge, blue halo when prioritized. Angry chips pulse; seated guests get lower chips; walkout guests carry the angry chip all the way to the exit so walkouts are *visible*, not just counted.
- **State-driven nudge** — one short instruction at a time, urgent-first: "C-002 hampir beredar marah! Tekan Utamakan…" beats everything else; then low-energy warnings, rotation advice, restless counts.
- **Counter cards** — expertise letter tags next to each staff name, consult indicators ("merujuk rakan…") on the active ticket, fatigue thresholds as vertical markers on the energy bars, relief dropdowns showing each candidate's expertise letters.
- **Result card** — full score breakdown rows (serves, patience bonus, ♥ adjustment, walkout penalties, total), four medal tiles with earned state, stars, metrics grid, local record line, and precise failure reasons.
- **First-shift coach-mark tutorial** — five steps (objectives → energy bars → rest cycle + expertise → patience panel → Utamakan), auto-pauses the game, spotlight ring + tooltip, skippable, persisted in localStorage (`perkeso-sim-tutorial-v1`).
- **Synth audio** — WebAudio-only (no files): soft bell on call, restless blip, angry double-tone, walkout descending sweep, prioritize chime, rotation whoosh, pass arpeggio/fail descent, medal sparkle. Per-name throttling prevents stacking. Mute toggle in the header persists (`perkeso-sim-muted-v1`); the AudioContext unlocks on first user gesture.

---

## 5. Implementation map

- **Simulation**: `QueueSimulation.processPatience` drains waiting guests, announces mood transitions once per guest (`guest_restless`/`guest_angry` events) and walks guests out at zero (`walkout` event; the ticket goes straight to exit, never counts as served). Dispatch order: `priorityRank` desc → `waitingSince` → sequence. `prioritizeTicket(ticketId)` raises rank. Expertise mismatch multiplies service time and can escalate `consultKind`.
- **Game layer**: `ShiftGame` owns energy, whole-shift minimum tracking, rotation budget/validation, the Utamakan budget, scoring (`scoreFor`) and medal/pass evaluation in `finish()`. `getState()` exposes `waitingGuests` (top of the call order with mood/patience/flags), `liveScore`, `walkouts`, `angryWaiting`, `priorityLeft` for the UI.
- **Records**: `shiftRecords.ts` storage key bumped to **v2** because the result shape changed; records still passed-only, ranked stars → energy → wait → served.
- **Audio**: `SoundSystem` in `app/src/audio.ts`; `hearShiftEvents()` in `main.ts` scans new simulation events each frame by event id and plays the matching cue.
- **Debug API additions**: `prioritizeShift(ticketId)` mirrors the UI button exactly; `rotateShift`, `startShift`, `step`, `getShiftState` as before.
- **Tutorial**: `TUTORIAL_STEPS` in `main.ts`; overlay lives inside `#pane-shift`, positions from live `getBoundingClientRect`, scrolls targets into view; blocks manual unpause while active.

---

## 6. Verification evidence

Commands (preview server on `http://127.0.0.1:4173/`):

```bash
cd app
npx tsc --noEmit
npm test                              # 6 files, 50 tests
node scripts/shift_check.mjs          # full UI flow + clarity probes + tutorial walkthrough
node scripts/shift_playthrough_check.mjs  # bot passes a real shift through the UI API
node scripts/moodchip_check.mjs       # 3D mood chips visible and counted
node scripts/shift_tabs_check.mjs     # tab interplay
node scripts/shift_records_check.mjs  # record persistence/isolation
node scripts/onboarding_check.mjs     # welcome/help
```

Screenshots: `renders/qa/moodchips_wide.png` (floating chips + triage panel + urgent nudge), `shift_clarity.png` (objective strip + coach-mark), `shift_result.png` (score breakdown + medals).

---

## 7. Known limits and next ideas

- One deterministic scenario shared by all presets; no weekly challenge/seeded variety yet.
- Records are local-only; no export/clear UI, no sync.
- Rotation is instant behind a fade — no walk-over animation; fatigue affects only newly called tickets.
- 3D chips are sprites with manual canvas redraws — cheap at this crowd size, but a texture atlas would be needed for much larger crowds.
- Audio is synthetic and intentionally subtle; no dialogue/ambience yet.
- Eligibility, expertise, patience and energy values are gameplay invention, not HR/policy data.
- **Mesra Pelanggan** attainability unverified with human play (see §3).
- Nothing here implements, implies or replaces any statutory eligibility, benefit, enforcement or HR decision.

## 8. Khidmat Bermakna campaign
Four optional stories add differentiated deterministic workloads to the existing two-minute Shift game; all are fictional. **Pintu terbuka** uses the original seed, **Jaga yang menjaga** asks for sustained staff wellbeing, **Masa juga berharga** asks for fairer waiting under more priority/assisted arrivals, and **Amanah satu komuniti** asks for balanced high-difficulty service. The exact seed, category weights, goals and other tuning are in `serviceStories.ts`. Adaptive pure-engine tests establish that every chapter is achievable; player comprehension and enjoyment are still unverified. The campaign stores completed chapter IDs locally with defensive parsing and does not alter free-shift best records. Sharing does not transmit data automatically. An optional lightweight 2D board renders these same snapshots and uses the same controls and simulation.
