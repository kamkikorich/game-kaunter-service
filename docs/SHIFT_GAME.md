# Shift Challenge — playable mini-game design and implementation

- **Added:** 2026-12-19 (post-handover usability pass); extended 2026-12-20 with difficulty presets; **reworked 2026-12-20 into a full triage game** — guest patience/moods/walkouts, staff expertise, priority actions, scoring, medals, clarity UI, 3D mood chips, synth audio and a first-shift tutorial.
- **Status:** Implemented and playable in the browser; synthetic training game only. Balance is locked in by unit tests and a full UI playthrough check.
- **Code:** `app/src/game/ShiftGame.ts` (rules/scoring), `app/src/sim/queue/QueueSimulation.ts` (patience, walkouts, consults, dispatch), `app/src/sim/queue/types.ts` + `scenarios.ts`, `app/src/data/roster.ts` (expertise + relief eligibility), `app/src/game/shiftRecords.ts` (local best records, format v2), `app/src/audio.ts` (WebAudio synth), `app/src/scene/CustomerSystem.ts` (floating mood chips), `app/src/main.ts` (clarity UI, tutorial, wiring).
- **Tests:** `app/tests/shift.test.ts` (12 tests), `app/tests/patience.test.ts` (11 tests), `app/tests/queue.test.ts`, `app/tests/shiftRecords.test.ts` — see §8 for the latest suite. Browser checks: `shift_check.mjs` (full UI flow incl. clarity probes + tutorial), `shift_playthrough_check.mjs` (bot plays a real shift through the UI API and passes), `moodchip_check.mjs` (3D mood chips), plus the older tabs/records/onboarding checks.

> **Fictional game:** PERKESO Keningau, its staff, badge codes, visitor behaviour, timings, patience, energy rules, expertise, targets and scores are invented for this prototype. This is not an official operating procedure, HR policy or performance standard.

---

## 1. What the player does

The player is a fictional **floor coordinator** at a two-counter public office. Guests arrive, take a number at the kiosk and wait; the two counters serve them automatically. The player's job is everything the simulation cannot do by itself — **manage the humans**:

1. **Rest rotation.** Counter staff drain energy while working; tired staff serve slower, which grows the queue. Swap them out before they hit the pass/fail energy floor, let them recover at their desks, and bring them back. A full per-counter cycle (out + back) costs 2 of the 4 rotation budget.
2. **Expertise matching.** Every staff member is expert in zero or more of the three case categories — **F**aedah, **M**ajikan, **P**enguatkuasaan. Cases outside a server's expertise are 30% slower (they must consult a colleague; some become full referrals). Matching the roster to the queue's case mix is the deep decision of the game.
3. **Patience triage.** Every waiting guest has a draining patience bar: green → restless (amber, below 60) → angry (red, below 30) → **walks out angry** at zero. The player can spend a **Tenangkan** action to restore patience without changing the order. Priority-need guests (♥ — elderly/OKU/pregnant, synthetic) give bonus points when served while patient and cost extra when they walk out.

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
| Tenangkan budget | 3 per shift | Restores up to 32 patience once per waiting guest. The QMS order stays fixed. |
| Priority-need guests | ♥ marker | +40 bonus when served with healthy patience; extra −100 penalty adjustment when they walk out angry. |

### Scoring

```
skor = 100 × pelanggan selesai        (servePoints)
     + Σ kesabaran semasa dipanggil    (moodBonus, rounded)
     ± pelarasan tetamu keutamaan ♥    (priorityNeedAdjustment)
     + bonus kemahiran dan cabaran     (serviceSkillBonus)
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

| Id | Label | Target | Energy floor | Walkouts | Rotations | Tenangkan |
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

## 3. Verified balance

In `tests/shift.test.ts`, adaptive play passes all three presets, and leaving the same two workers on duty throughout fails all three. The adaptive strategy includes guiding walk-ins back to QMS, matching staff expertise and reassuring waiting guests. The automated standard shift in `scripts/shift_playthrough_check.mjs` served 10 guests with two interventions, four rotations, zero walkouts and 50.1% minimum energy. See §10 for the updated QMS rules. These results measure automated play only.

---

## 4. Player-facing clarity systems

The original version failed its first user test — the player could not tell what the game wanted. The rework treats clarity as the core feature:

- **Objective strip** — three pass conditions + live score, always visible, each with a mini progress bar and ok/warn/fail color. Red means the shift is already lost.
- **Queue triage panel** — every waiting guest with ticket number, category letter, live patience bar, mood word, heart for ♥ guests and an **Tenangkan** button (or a DITENANGKAN flag). Rows pulse red when angry.
- **Floating 3D mood chips** — canvas sprites above waiting guests in the 3D world: mood face (vector-drawn, color-coded), ticket number, patience bar, ♥ badge, blue halo after reassurance. Angry chips pulse; seated guests get lower chips; walkout guests carry the angry chip all the way to the exit so walkouts are *visible*, not just counted.
- **State-driven nudge** — one short instruction at a time, urgent-first: "C-002 hampir beredar marah! Tekan Tenangkan…" beats everything else; then low-energy warnings, rotation advice, restless counts.
- **Counter cards** — expertise letter tags next to each staff name, consult indicators ("merujuk rakan…") on the active ticket, fatigue thresholds as vertical markers on the energy bars, relief dropdowns showing each candidate's expertise letters.
- **Result card** — full score breakdown rows (serves, patience bonus, ♥ adjustment, walkout penalties, total), four medal tiles with earned state, stars, metrics grid, local record line, and precise failure reasons.
- **First-shift coach-mark tutorial** — five steps (objectives → energy bars → rest cycle + expertise → patience panel → Tenangkan), auto-pauses the game, spotlight ring + tooltip, skippable, persisted in localStorage (`perkeso-sim-tutorial-v1`).
- **Synth audio** — WebAudio-only (no files): soft bell on call, restless blip, angry double-tone, walkout descending sweep, reassurance chime, rotation whoosh, pass arpeggio/fail descent, medal sparkle. Per-name throttling prevents stacking. Mute toggle in the header persists (`perkeso-sim-muted-v1`); the AudioContext unlocks on first user gesture.

---

## 5. Implementation map

- **Simulation**: `QueueSimulation.processPatience` drains waiting guests, announces mood transitions once per guest (`guest_restless`/`guest_angry` events) and walks guests out at zero (`walkout` event; the ticket goes straight to exit, never counts as served). Dispatch follows ticket issue time with sequence as the tie-breaker. The legacy `prioritizeTicket(ticketId)` action now reassures the guest. Expertise mismatch multiplies service time and can escalate `consultKind`.
- **Game layer**: `ShiftGame` owns energy, whole-shift minimum tracking, rotation budget/validation, the Tenangkan budget, scoring (`scoreFor`) and medal/pass evaluation in `finish()`. `getState()` exposes `waitingGuests` (top of the call order with mood/patience/flags), `liveScore`, `walkouts`, `angryWaiting`, `priorityLeft` for the UI.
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

- The five campaign days and the daily scenario use seeded variations. There is no weekly ladder.
- Records stay in the local browser. Players can share an individual result or a daily target. There is no account sync.
- Counter assignments change immediately. The 3D staff then walk to their new positions. Fatigue affects newly called tickets.
- 3D chips are sprites with manual canvas redraws — cheap at this crowd size, but a texture atlas would be needed for much larger crowds.
- Audio is synthetic and intentionally subtle; no dialogue/ambience yet.
- Eligibility, expertise, patience and energy values are gameplay invention, not HR/policy data.
- **Mesra Pelanggan** attainability unverified with human play (see §3).
- Nothing here implements, implies or replaces any statutory eligibility, benefit, enforcement or HR decision.

## 8. Quick challenges, career and friendly play (2026-12-22)

These are fictional arcade mechanics. All three challenge types appear in a two-minute shift. The windows start at 12, 72 and 103 seconds of simulated time. They last 9 seconds at entry level. Pause freezes the clock. Playing at 2× or 4× shortens the real time available. The regular counter and guest controls remain usable. A staff or guest popover covers the challenge while open.

| Challenge | Action | Effect on completion |
| --- | --- | --- |
| Isyarat pengimbas | Repeat the displayed shapes in order | Apply a 0.8 service-time multiplier to current waiting and check-in tickets, preserving any stronger boost |
| Tiket berselerak | Tap the four numbers from lowest to highest | Add 12 patience to waiting guests |
| Cetakan berganda | Select two distinct tiles with identical numbers | Restore 8 energy to each current counter worker, capped at 100. Preserve the historic minimum. |

A perfect sequence of challenges earns 100, 125 and 150 points. A corrected mistake earns 60 points and resets the streak. Expiry ends the streak without deducting points. A challenge may have no eligible tickets for its service or patience bonus. Points and XP still apply.

XP is banked at shift completion, including a failed run. Each completed guest gives 25 XP, a relief swap or successful specialist routing gives 15, and an assist gives 20. A best or acceptable decision gives 50 or 20. A quick challenge gives 30 plus 20 for a perfect solution.

| Career rank | XP | Additional campaign benefit |
| --- | ---: | --- |
| Pelatih | 0 | Three quick challenges |
| Kerani | 320 | One more second per challenge |
| Pegawai | 900 | Forgive the first quick challenge mistake of the shift |
| Penyelia | 1,800 | Increase the patience award to 20 |
| Pengurus | 3,100 | Increase the energy award to 12 |
| Legenda Kaunter | 4,800 | Add 25 points for each completed challenge |

Benefits accumulate and apply on the next campaign shift. Tap the rank on the title or results screen to see the next threshold and the five highest passing campaign scores on this browser. Daily play earns XP but excludes career perks. Existing office upgrades still affect both modes.

After a Daily pass, **Cabar rakan** builds a link to the current game path with the local date, difficulty and target score. The recipient must pass and beat the score. A tie needs one more point. Expired invitations open the current daily shift without a target. The link requires a game address reachable by the recipient. The target is editable and purely for fun. It grants no additional currency, XP or unlocks. No names, account, server leaderboard or live matchmaking are involved.

Run the unit suite from `app` with `npm test` (87 tests). With the game served locally, run `USE_GPU=1 node scripts/arcade_check.mjs` for the touch flow, progression, persistence and date-pinned invite test. The script advances simulated time and rotates staff and uses the limited reassurance action programmatically, with real browser taps for challenge keys and navigation. It reads the link locally without sending it.

### Human playtest still needed

On a real phone, start a new local profile and hand it to a first-time player. Observe the first two minutes without explaining the buttons. Record whether the player understands the first shape sequence, notices the energy threshold in time, and can explain the result. Give them the choice to stop or start another shift. Count voluntary replays separately from prompted retries. For anyone who opts into a follow-up, check whether they chose to return the next day. Keep only anonymous totals.

Repeat with a lower-end Android device and an iPhone. Watch for clipped actions, missed touches, screen rotation trouble, unusually hot devices and frame drops over about 15 minutes. The automated runs above establish functional behavior in emulation. They cannot establish retention or sustained physical-device performance.

## 9. The first file delivery (2026-12-22)

These are fictional game mechanics. Tap the lobby floor to move the character with the turquoise ring. Tap **Ambil fail** next to a standing guest and wait for the character to reach them. A gold ring and folder indicate a successful pickup. Tapping the guest directly still opens their routing options.

Check the three papers as described in §11, then choose **Hantar K1** or **Hantar K2**. The number beside the counter is the remaining time for its current guest. A handoff shortens that service by up to four seconds, preserving the walk to the counter and at least half a second of service where possible. The staff member recovers up to six energy points. The lowest energy already recorded remains unchanged.

If the file owner is still waiting, the chosen counter becomes their preference and they regain up to 12 patience points, or 20 for a careful guest. Another available counter can still serve them. After a call, only the assigned counter can accept the file. A file expires when the guest leaves. A handoff earns 60 points and 20 XP once per ticket. A perfect review adds 30 points and 10 XP. Automatic service no longer builds the HUD combo. Walkouts still reset it.

Run `USE_GPU=1 node scripts/floor_check.mjs` in `app` against the local dev server. This exercises real browser taps, pausing mid-walk, both counters, a timed challenge on a 320 × 568 viewport, rotation while carrying a file, restart and idle service. Screenshots go to `renders/qa/floor_*.png`. During the next human playtest, observe whether a new player can complete a delivery without help and can explain which counter benefited.

## 10. QMS and walk-ins (2026-12-22)

The scenarios reflect the project owner's account of visitors at Keningau. The timings, dialogue, reactions, scores and single shared queue are fictional game rules. This prototype has no connection to a live QMS. The design takes inspiration from [research on the perceived cost of cutting in line](https://www.library.hbs.edu/working-knowledge/the-cost-of-cutting-in-line) and [research on procedural fairness](https://www.kielinstitut.de/publications/jumping-the-queue-an-experiment-on-procedural-preferences-8860/). Neither source establishes local policy or a prescribed reaction.

Four opening guests already have numbers. New visitors are unnumbered until kiosk check-in succeeds. A visitor who goes directly to the front stays outside the service queue. Ticket prefixes distinguish game categories. The next call goes to the oldest issued ticket still waiting across all prefixes. A counter preference, staff expertise, reassurance or a file delivery never advances a ticket. A guest may leave before being called.

- The first walk-in is unfamiliar with the kiosk. Choose **Bantu di kios**. Simply telling the visitor to wait leaves them without a ticket.
- The second asks to see an officer. Choose **Catat & ke kios** to attach the request to the ticket and guide them to the kiosk. Trying to summon the officer directly fails. The note accompanies the eventual QMS call and does not promise a particular member of staff.
- The guests already waiting when an incident opens protest and lose 10 patience. A wrong answer costs 40 points and another 12 patience. The player can correct it once. Guiding the visitor earns 80 points and 25 XP and restores up to 12 patience for witnesses still waiting. A timeout costs 50 points and nine more patience. Staff then direct the visitor to the kiosk. No path grants service without a number.
- The board displays the active number at each counter and the next number. The two-tone bell marks a call. Personal replies follow a redirected guest through number issuance and the call. In compact views a decision can temporarily occupy the board area.

Run `npm test` in `app` and then `USE_GPU=1 node scripts/qms_check.mjs` with the app running at port 4173. The fullscreen touch check records its result and screenshots under `renders/qa/qms_*`. It verifies that the visitor reaches the kiosk without a ticket, receives one later and is called to a counter. Unit coverage also exercises timeouts, attempted bypasses, two competing counter preferences, burst arrivals and replay.

## 11. Checking a guest's file (2026-12-22)

This is a fictional matching game. It uses invented nicknames, page numbers and game tickets only. It contains no real forms or requirements. Tap **Ambil fail** to meet a numbered guest. Read their request, then tap the paper or papers. Use the number beside the guest's name, even when another ticket is currently being called.

| Request | What to tap |
| --- | --- |
| Keep the original | The copy marked **Salinan** with the guest's number |
| Pages fell out | Pages 1, 2 and 3 in that order |
| A stranger's slip is in the folder | The single slip whose number differs |
| A page is missing | The page that fills the gap in the five-page list |

The first mistake changes the portrait and prompt and forfeits the first-try bonus. A misplaced tap never deletes an already sorted page. A verified file earns points and XP only on delivery. If the guest leaves first, the file expires. QMS incidents and decision cards temporarily take precedence. When the task returns, the same papers and selections are still present if the guest is still available.

The guest's temperament is independent of the puzzle. A careful guest gains up to 20 patience while waiting. A hurried guest can have their upcoming service time multiplied by 0.85, retaining a stronger boost if already earned. A helpful guest restores up to three patience to each other waiting guest. These effects never change the QMS order. The counter energy floor still records the lowest energy reached.

The replay seed changes the opening puzzle. Four successive successful deliveries cover all four types. The results panel counts first-try successes and total deliveries. For human testing, check whether new players can find the correct copy using the QMS number, recover after an interruption and describe what the guest wanted.

## 12. Complaint and counter safety scenes

These are fictional game rules and dialogue. No report leaves the game. A complaint is a separate customer service decision at 22 seconds. The player can listen and refer it to the supervisor without changing the customer's place in QMS. No complaint response triggers violence.

Around 54 seconds the game selects a numbered guest already being served, favouring the desk with more service remaining. If both desks are between customers it waits briefly, retaining the existing manager request as a fallback. Campaign runs alternate thrown paperwork and a verbal threat. Daily runs use the daily seed. Only the affected desk holds completion during a decision. The other desk continues calling the next number.

The first decision allows up to eight simulated seconds. Prompt help earns 90 points, partial help earns 25. A poor choice or inaction costs 40 points and opens a second decision about a raised fist. The intervention window ends after another eight seconds at most, always by 70 seconds. The strongest recovery returns 25 points, so prevention is worth more. A timeout prompts a simulated staff alert. The end report shows the outcome. No actual calls, complaints or reports are sent.

Run `USE_GPU=1 node scripts/incident_check.mjs` in app with the preview running or set APP_URL to a public release. The touch test checks a complaint, thrown sheets, an escalation, recovery, result and prevention on the next run. Local screenshots and the fail-first report are under renders/qa/incident*.

## 13. Lobby response and witness privacy

In this fictional shift, a referred complaint brings a supervisor to the line. The supervisor also responds to thrown papers if the situation is resolved early. Threats, a raised fist and an automatic alert call a guard. The responder walks in for 2.4 simulated seconds, speaks for four seconds and returns along the aisle. Service completion at the affected station waits until at least 0.6 seconds after the responder reaches it. The other station continues handling QMS calls. Neither responder replaces a counter worker.

During a counter incident a waiting customer in the numbered lane may lift a simulated phone. Once help is requested, tap **Minta henti rakaman** before the witness is called or the responder leaves to earn 25 points once. Skipping the action has no penalty. The simulated phone never accesses the player's camera, microphone or media. The end report includes any privacy bonus.
