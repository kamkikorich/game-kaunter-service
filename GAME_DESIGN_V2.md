# Game Design V2 — PERKESO Keningau: Protect the Community

**Date:** 2026-12-23 · **Branch:** `feature/world-class-community-simulator`
**Baseline:** the existing 3D office simulator, Shift Challenge, 17 fictional staff and Phase 0
assets. This document describes the evolved design and what is implemented today; it does not
replace `GAME_DESIGN.md` (Phase 0 intent) or `docs/SHIFT_GAME.md` (shift rules).

## 1. High concept

A fictional social-security office simulator where **every customer has a story, every employee
has a purpose, every decision has a consequence, and every person deserves social protection**.

The player moves between four connected roles in one office: counter officer/clerk during a
shift, office manager shaping the team, unit head assigning employer inspections, and community
liaison running outreach briefings.

## 2. Pillars

1. **Human stories** — 20 bilingual NPC conversations covering accident at work, personal
   accident (LINDUNG 24 JAM), e-hailing driver, homemaker, job loss, invalidity, new employer,
   small trader, foreign worker, survivor and rehabilitation.
2. **Accurate, careful explanation** — staff choose how to listen, which topic to explain and
   what next step to suggest. No benefit approvals, no rates, no invented law.
3. **Office as a living place** — managers walk rounds, staff take breaks, inspectors leave and
   return via the staff gate, and the regular 3D office continues behind the UI.
4. **Inspection as education** — a fictional Keningau map with 8 premises, separate Akta 4 and
   Akta 800 checks, correction opportunities and a report chain (officer → unit head → manager).
   Rewards come from accuracy, integrity and follow-up, never from fines or prosecutions.
5. **Fair progression** — practice never farms rewards, repeating a day cannot gain again,
   missing a week has no penalty, and there is no real-money economy.

## 3. Game loops

```
Shift (Hari 1–5, existing ShiftGame)
  └─ pass Day 5 at the counter → unlocks the 30-day community campaign

Community hub (dialog, opened from title screen or Help)
  ├─ Day 6–10  Office operations   (briefing, team readiness, dialogue)
  ├─ Day 11–15 Employer inspections (map → meet → compare → correct → report → chief → manager)
  ├─ Day 16–20 Outreach            (public briefings with an extra routing stage)
  ├─ Day 21–25 Complex cases       (human stories)
  └─ Day 26–30 Return visits & leadership (some days revisit premises too)
```

**Kisah Keningau journal (P1).** Every completed story in the campaign (days 6–10 and 16–30)
collects a card in a local 20-card journal grouped by the five protection pillars; locked cards
show the day they unlock. Dialogue-day mapping was fixed so all 20 cases are reachable (previously
5 were skipped). Storage: `perkeso-keningau.journal.v1`, safe when blocked. Staff moments
(`staffMoments.ts`, 17 bilingual lines) unlock on the Hub team page when a worker reaches XP 80
or a repeated-duty bond of 2.

**Had Sabar Staf (P1).** Under sustained low energy and no relief, a counter staff member moves
from tired → stressed → breaking point. A 10-second card opens (`#staff-event`) with four human
responses: take over & let them breathe (+15, +12 energy), listen (+10, +6), push on (safe only
above the edge, otherwise a poor outcome) or blame (−20). Supportive responses mark the staff
member recovered for the shift; a timeout auto-relieves with no penalty. Thresholds come from
`composureThresholds()` per difficulty; no new assets or AI calls.

Each non-inspection day: morning briefing (choose lead + partner, readiness score, energy cost
−24/−12, others recover +15) → conversation FSM `listen → route → action → done` → score out of
100 with empathy/guidance/follow-up ticks → save + reputation/XP/morale/bonds/load.

Each inspection day: choose premises and one of two inspectors (Farhan/Johan) → they physically
walk to the gate in the 3D office → meet employer → compare payroll vs copy for Akta 4 and
Akta 800 separately → explain and allow correction → report → unit-head review → manager
follow-up. The inspector walks back when the report is submitted.

## 4. Knowledge engine

`app/src/community/knowledge.ts` — 16 bilingual records (LINDUNG PEKERJA Akta 4, LINDUNG KERJAYA
Akta 800, LINDUNG KENDIRI Akta 789, LINDUNG KASIH Akta 838, LINDUNG 24 JAM / SKBBK, domestic and
foreign workers). Every record carries name, Act, official source URL, review date, effective
date and verification status. **15 VERIFIED, 1 `REQUIRES_DOMAIN_REVIEW` (`skbbk-local`).**
Sources and method: `PERKESO_KNOWLEDGE_SOURCES.md`.

## 5. Organisation

17 fictional staff across five units defined in `app/src/community/progression.ts`:
management (Diana), enforcement (Adrian, Farhan, Johan, Rizal), care/benefits (Daniel, Melissa,
Nadia, Amira, Farah, Azlan), employment services (Natasha, Alicia, Hakim), accounts &
administration (Linda, Marina, Rahman). Each has energy, morale, XP, load and pairwise bonds.

Each fictional member now carries a public-service grade (G22, G20KUP, G19, G16KUP, G14,
G10KUP) and their unit in the Cast roster, matching the real office structure while names stay
fictional. The Hub team screen shows the same unit + grade.

**Fair counter duty rotation (`app/src/game/counterRotation.ts`).** A shift attempt is one
counter session; sessions alternate **morning (pagi)** and **afternoon (petang)**, always one
officer (Kaunter 1) and one clerk (Kaunter 2). The next pair is chosen from the eligible pools
by fewest completed sessions, then longest since last duty. Each day one officer and one clerk
are on **leave** (rotating fairly through the pool) and skip that day before returning to the
counter pool. Staff who served recently show a **tired** mood chip; others are ready or on leave.
The ledger is stored locally (`perkeso-keningau.counter-rotation.v1`). Relief choices stay
player-driven inside the shift; the scheduled pair is the fair starting point.

**Hari Bertemu Pelanggan (HBP).** PERKESO offices hold Hari Bertemu Pelanggan on the first
Thursday of every month (perkeso.gov.my; 8.30 pagi – 4.30 petang) so visitors can meet senior
management directly. In the game, that day's two sessions are served by the management pair:
**Pengurus Diana (G22)** takes Kaunter 1 in the morning session and **Ketua Unit Penguatkuasaan
Adrian (G20KUP)** in the afternoon session, each with a fairly rotated clerk. Regular officers
skip that day; the Cast roster shows the HBP schedule and the next HBP date.

Invariant preserved: while a shift runs, the two counters are always staffed by two distinct
people, one officer (`Pegawai`) and one clerk (`Kerani`).

## 6. Modes outside the campaign

- **Shift Challenge** (existing): Latihan / Piawai / Puncak, daily challenge, records, XP/coins.
- **Explore 3D**, Queue demo, Cast — unchanged.
- **Replay / practice** — any day can be tried without changing scores.

## 7. Guardrails

- Synthetic data only; no real names, ICs, phone numbers or case data.
- No statutory rates, benefit amounts, sections or eligibility decisions are generated.
- Dialogue is deterministic data + finite-state machine; **no AI API at runtime** and no network
  calls in `app/src` or `dist/`.
- Fictional learning simulation disclaimers remain visible in the hub and inspection views.

## 8. Implemented vs remaining

| Directive element | State (2026-12-23) |
| --- | --- |
| 30-day campaign grid, weekly mission, reputation, bonds | implemented (`hub.ts`, `progression.ts`) |
| Human stories x20 + dialogue FSM | implemented, now locked by `stories.test.ts` |
| Inspection 8 premises, Akta 4/800, report chain | implemented (`inspection*.ts`) |
| 3D field trip + living office rounds/breaks/meetings | implemented (`StaffSystem.ts`, `staffRoutes.ts`) |
| Knowledge engine 16 records | implemented; `skbbk-local` awaiting official circular |
| Audio | existing procedural `audio.ts`; hub uses existing click/pass/complete sounds |
| Visual identity / Sabah ambience beyond existing office | partial — hub/inspection map illustrate the valley; no new 3D art pass |
| Physical-device polish | pending (`PHYSICAL_DEVICE_VALIDATION_PENDING`) |
| 30-minute soak, GPU validation | pending |
