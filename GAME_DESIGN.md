# Game Design — PERKESO Keningau 3D Office Simulator

- **Version:** 0.3 (Phase 0 foundation + triage-game rework)
- **Status:** Concept + implemented foundation; the **Shift Challenge** is now a full triage game with patience/mood pressure, expertise matching, priority actions, scoring and medals — playable and balance-tested. Full Phase 1 is not started.
- **Disclaimer:** This is a fictional training-simulator concept. Nothing here describes verified PERKESO operating procedures, statutory rules or real office policies.

---

## 1. High concept

> **Step into a living, fictional branch office.** Learn how a busy public-service floor breathes — customers arriving, checking in, waiting, being called, while a small team serves from two counters and keeps the back office running.

The player is a new **Floor Coordinator (trainee)** in a fictionalised PERKESO Keningau office. The job is not to decide anyone's legal entitlements; it is to keep the *flow* of the office humane, calm and well organised: watch the door, keep the two counters properly staffed (one officer, one clerk), coordinate breaks and relief, notice waiting guests, and keep the public and staff areas running smoothly.

Phase 0 builds the stage and the queue "clockwork". A post-handover follow-up adds a minimal playable shift loop (the Shift Challenge); full Phase 1 deepens it.

The office identity is **warm, human and tropical-modern**: navy and cream, oak slats, soft daylight, greenery, original geometric pattern accents and Mount Kinabalu-inspired artwork. It should feel like a real place people would be comfortable walking into, without copying any official PERKESO office design.

---

## 2. Player role and pillars

**Role:** Floor Coordinator (fictional trainee), observing and shaping the office from an overview console.

**Experience pillars**

1. **Clarity** — you can always see what is happening: who is at which counter, who is waiting, who is seated, who needs attention.
2. **Stewardship, not gatekeeping** — the player manages flow, staffing and guest experience; statutory decisions remain outside the game (or are explicitly marked as fictional scripted events).
3. **Calm under pressure** — busy scenarios create pressure through volume and timing, not through humiliation or punitive rules.
4. **Learning by watching** — the 3D office is legible: signage, seats, kiosks and counters tell you where to look.
5. **Repeatable experiments** — synthetic scenarios are deterministic "what-if" labs that can be replayed with the same seed.

**Explicitly not the fantasy:** the player is not an adjudicator approving or rejecting benefits, not an enforcement investigator, not handling real citizen data, and not "optimising" people like throughput units.

---

## 3. Implemented Phase 0 experience

### 3.1 Explore mode ("Explore" tab)

An interactive, guided tour of the fictional office with ten viewpoints:

1. **Entrance** — diagonal arrival view from the entrance toward the counters; waiting seats, lane and consultation corner in view.
2. **Kiosks** — left side of the entrance: two self-service kiosks, waiting seats and two round consultation tables.
3. **Counters** — service line close-up with Counter 1 (officer) and Counter 2 (clerk).
4. **Staff floor** — four workstation pods, pantry, manager door and archive door.
5. **Consult** — consultation tables on a navy rug, against a tropical window.
6. **Manager** — enclosed rear-left office with executive desk, bookcase, credenza, certificates and a window.
7. **Archive** — rear-right compact shelving packed with synthetic boxes/lever-arch files, sorting table and rolling ladder.
8. **Pantry** — staff-only kitchen run, dining table and banquette.
9. **Top-down** — ceiling hidden, full cutaway floor plan with labels.
10. **Exterior** — approach from the porch under the timber canopy and brand signage.

Toggles for **Cutaway ceiling** and **Scene labels**; quality selector (High/Balanced/Lite); a live requirements checklist; drag/scroll/right-drag orbit controls.

### 3.2 Queue demo ("Queue demo" tab)

An isolated, deterministic queue prototype with four synthetic scenarios (Calm morning, Busy mid-morning, Late-morning surge, Assisted-visitor morning). The panel shows:

- The two staffed counters, their phase and current ticket.
- A staffing invariant chip: **"Validated · 2 counter staff · 1 officer + 1 clerk."**
- Four live stats: Waiting, Seated, Completed, Avg wait.
- Active ticket list and event stream.
- Controls: scenario select, Play/Pause, +5 s step, Reset, 1×/2×/4× speed.

Guests visibly arrive inside the entrance, walk to a kiosk (check-in), move to a lane place or waiting seat, stand/compact when the queue moves, walk to the assigned counter when called, talk during service, and leave through the entrance. A separate customer count / overflow area handles demand above the 16-seat and 3-place capacity.

### 3.3 Shift Challenge (implemented triage game — reworked 2026-12-20)

The **Shift** tab turns the floor into a two-minute solo **triage game**. The counters serve guests automatically; the player manages everything human that the automation cannot:

- **Rest rotation.** Counter staff drain −1.1% energy/s and recover +2.2%/s at their desks. Tired staff serve slower (×1.3 below 45%, ×1.7 below 20%), which grows the queue. Swap them before they hit the pass floor, then bring them back rested — a full per-counter cycle costs 2 of the 4 rotation budget. The whole-shift *minimum* energy is scored, so a late swap cannot erase an earlier dip.
- **Expertise matching.** Every staff member is expert in zero or more of the three synthetic case categories — **F**aedah, **M**ajikan, **P**enguatkuasaan. Cases outside expertise serve 30% slower (with visible consult/referral moments). Relief dropdowns show expertise letters, so the player matches people to the queue's case mix.
- **Patience triage.** Every waiting guest drains a patience bar — restless below 60, angry below 30, and at zero they **walk out angry**: visible in the 3D world, worth −150 points, and counted against the shift's walkout allowance. The limited **Utamakan** budget (2–4 per shift) pulls a guest to the front. Priority-need guests (♥) pay +40 when served patient and cost extra when they walk out.

Pass requires all three: the preset's guest target, the whole-shift minimum energy at/above the preset floor, and walkouts within the preset allowance. Score = 100 per serve + patience-at-call bonus − walkout penalties ± ♥ adjustment; four cosmetic medals (Mesra Pelanggan, KPI Pantas, Tenaga Terjaga, Syif Sempurna) and up to three stars grade the run; best records persist locally (v2 key).

The game explains itself while played: an always-visible **objective strip** with the three pass goals and live score; a **queue triage panel** with every waiting guest's patience bar and an Utamakan button; **floating mood chips** over guests in the 3D world (mood face, patience bar, ♥ badge, priority halo — angry chips pulse and walkout guests carry theirs to the exit); a one-line nudge that always names the single most urgent action; a five-step coach-mark tutorial on the first shift; and synthetic audio cues (bell on call, angry tones, walkout sweep, pass/fail phrases) with a persistent mute toggle.

Difficulty presets: **Latihan** (8 guests / ≥30% / ≤3 walkouts / 4 Utamakan), **Piawai** (9 / ≥35% / ≤2 / 3), **Puncak** (10 / ≥40% / ≤1 / 2); all share 4 rotations and one deterministic scenario. Balance is test-locked: no input fails every preset; adaptive expertise-aware play passes with 3 stars (proven end-to-end by a bot playing through the real UI API). Full rules, tuning, balance evidence and limits are in `docs/SHIFT_GAME.md`. It is synthetic gameplay, not a verified operating procedure.

### 3.4 Cast ("Cast" tab)

A scrollable dossier of the 17 fictional staff members with initials avatars, role/unit, badge code and current workplace (counter, pod desk or manager office), plus summary chips: 17 staff, 9 female / 8 male, 2 at counters, 1 manager, 14 at pod desks.

---

## 4. Core systems (design intent)

### 4.1 Customer journey

```
Arrive → Self check-in at kiosk → Wait (lane, seat, or overflow)
      → Called by a counter → Walk to counter → Conversation / service
      → Leave → Counter becomes free for the next guest
```

- In the **real game**, this loop may be enriched with a pre-check-in greeter, appointments, document preparation, accessibility needs, and hand-offs. **Those details require domain input**; they are not in Phase 0.
- Phase 0 never models eligibility decisions. Ticket categories are labels for flow only.

### 4.2 Counter staffing

- **Hard rule:** exactly two people are on the counters at any moment: one **officer** and one **clerk**. The Queue demo keeps Daniel (officer) at Counter 1 and Farah (clerk) at Counter 2. In the Shift mini-game the player can swap in other eligible officers/clerks (up to 3 swaps on Latihan/Piawai, 2 on Puncak in a two-minute session); the outgoing person returns to their own pod desk and the incoming person takes the counter. The invariant holds through every transition.
- **Still Phase 1+:** a fuller relief/break schedule across shifts, actual break rules, preferences/constraints, fatigue carried between shifts, and verified policies. The current eligibility and energy model is a synthetic scheduling puzzle, not HR policy.
- Only two counters exist, so counter roles and queue throughput are tightly linked. Scenarios test both.

### 4.3 Waiting capacity and guest experience

- 3 lane places near the counters, 16 waiting seats (two banks of two rows of four), 4 overflow spots on the east side.
- Phase 0 assigns waiting guests with a simple queue-first policy (documented in `CUSTOMER_SCENARIOS.md`).
- **Future:** guest comfort (wait time thresholds, assisted guests needing extra time, seat preferences, accessible seating), escalation when waits grow long, real-time "floor temperature" feedback. All thresholds are synthetic and must be labelled.

### 4.4 Scenario lab

- The queue simulation is deterministic per seed; this enables fair "what-if" comparisons and automated tests.
- **Future scenario editor:** author arrival waves, service-time ranges, category mixes, staff rotation patterns and guest needs; export/import JSON. Any label that resembles a real service category must carry the synthetic marker until domain owners approve real definitions.

### 4.5 Shift / objective layer (minimal preview shipped; fuller Phase 1 proposal)

The Shift Challenge now ships a complete triage loop: difficulty presets, briefing, a live two-minute floor, rest-rotation and expertise decisions, patience triage with a priority action, pass/fail on three visible conditions, scoring with medals, browser-local records, and full in-game teaching (objective strip, triage panel, mood chips, tutorial, audio). The larger session structure below remains a Phase 1 proposal (all synthetic):

- **Briefing:** a short shift brief with a scenario, planned counter pair and any relief constraints.
- **Live floor:** the player watches the real 3D office and console, with pause/speed controls for planning.
- **Decisions:** schedule rotations/breaks, open/close lane guidance, direct guests to consultation tables, escalate to the manager only through fictional, clearly labelled hand-offs.
- **Debrief:** metrics such as guests served, maximum wait, counter coverage percentage, idle-seat usage, and "calm index". No statutory outcome scoring.
- **Light progression:** unlock scenarios, camera presets, archive/manager office case-study vignettes (fictional), and new staff/customer cosmetic prototypes.

---

## 5. Space and gameplay meaning

| Zone | In-world purpose | Gameplay role |
| --- | --- | --- |
| Entrance / lobby | Glazed front door, central queue lane, welcome decal | Arrival point, first impression, queue pressure gauge |
| Waiting banks | Two banks of 8 linked seats | Capacity; visible waiting comfort; clearing/bottleneck feedback |
| Customer counters | Two staffed counters (officer + clerk) | Service production; constrained coverage invariant |
| Kiosk corner (left) | Two self-service kiosks | Check-in/arrival smoothing; future kiosk interaction mini-UX |
| Consultation corner (left) | Two round tables, six chairs, brochure point | Assisted conversations, overflow from counters, quiet space |
| Print/support wing (staff) | Copier, printer, supplies, lockers, whiteboard | Staff support story; future document tasks |
| Pod workstations | 16 desks in four pods | Where non-counter staff work; rotation/coverage source pool |
| Pantry | Kitchen, table, banquette | Staff wellbeing; break scheduling in future |
| Manager office | Rear-left private office | Escalation/consultation scenes, shift briefs, narrative vignettes |
| Archive | Rear-right document archive | Synthetic records exploration; future search/retrieval tasks (no real data) |
| Exterior porch | Timber canopy, planters, landscape | Identity, approach, arrival shot |

Full coordinates and dimensions are in `OFFICE_LAYOUT.md`.

---

## 6. Characters and performance

- **Staff** are competent professionals with distinct roles, uniforms and badges. Their depiction should be respectful and grounded; no caricatures. 17 prototypes exist now; each is a unique GLB with a matching badge.
- **Guests** use four synthetic archetypes (two women, two men) with varied outfits, body scale and animation offsets. Future phases should add more guest variety, hairstyles (including a hijab prototype), age ranges, and personal items (folders, phones, umbrellas).
- **Animation style:** restrained, readable, semi-realistic. Idle breathing, seated typing, hand-over/talk gestures, walking and seated waiting. Phase 1 should add stand-up/sit-down transitions, greeting/nodding, doc-passing, and better foot planting.
- **Voice/audio:** out of scope for Phase 0. If added, use original synthetic audio or licensed/CC0 sound and document credits.

---

## 7. UX / UI design intent

- The 3D office is the hero; the right-hand **glass operations console** is a calm navy/cream/gold instrument panel, not a wall of debug switches.
- **Progressive disclosure:** Explore for orientation, Shift for the mini-game, Queue for the live simulation, Cast for people. More advanced controls (scenario editor, full shift planner, full save/load, record export/clear) belong in Phase 1+ panels.
- **Always honest:** persistent chips "Fictional prototype" and "Synthetic data only"; the loading screen and console notes restate this; queue footnotes explain the prototype policy.
- **Accessibility:** keyboard-focusable controls, ARIA tabs, reduced-motion handling, high contrast on dark glass. Future: full keyboard camera control, captions, language switch (BM/EN), adjustable text size, colour-blind-safe category labels (currently differentiated by text and diamond markers as well as colour).
- **Performance-aware:** automatic Lite mode for software renderers; High quality preserves shadows and antialiasing; quality selector remains user-visible with the active GPU/software renderer shown in the footer.

---

## 8. Content and sensitivity guardrails

1. **Never** show or imply real individuals, real case details or real statutory outcomes.
2. Enforcement, benefits and employer-service themes must be portrayed through fictional, non-stigmatising scenarios. No "gotcha" mechanics around vulnerable people.
3. Cultural motifs, signage and art are original geometric/landscape designs — not copies of official emblems or verified traditional motifs. A cultural review is recommended before production.
4. If the project later wants "realistic" procedures, run a requirements workshop and record answers in `PRD.md` §6 before writing the logic.
5. Any game-like scoring stays focused on flow, dignity, coverage and clarity — not on denying services.

---

## 9. What the current foundation/preview still leaves out

- Player avatar / free-roam walking.
- A full game campaign: the Shift preview has three difficulty presets over one deterministic two-minute scenario, pass/fail, stars and local best records, but no unlocks, currency, progression, full save files, assessment reporting or record sync/export.
- Dialogue trees, voiced lines, audio design.
- A full counter rotation/break scheduler (the Shift preview offers three simple relief swaps; the Queue demo keeps a fixed pair), statutory or document-check workflows.
- Back-of-house navigation, physical interactions, archive retrieval.
- Multiplayer/networked features, accounts, telemetry.
- Final character fidelity, facial animation, lip-sync.

See `HANDOVER.md` for the prioritized Phase 1 plan and `PROGRESS.md` for the live next-step list.
