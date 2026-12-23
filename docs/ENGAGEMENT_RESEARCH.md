# Engagement Research & Roadmap — making Protect the Community loved and replayed

**Date:** 2026-12-23 · **Branch:** `feature/world-class-community-simulator`
**Scope:** research-backed diagnosis and prioritised improvements. Nothing in this document changes
gameplay on its own; it is a plan for the next implementation passes.

## 1. Where this game already stands

Strengths found while building and play-testing:

- **Real 3D office** with stylized lighting, 17 distinctive staff, six animation clips, fullscreen
  mobile, and real physics-free WebGL performance controls. Very few browser games look like this.
- **Two connected games in one**: a fast 2-minute counter shift (mastery + reactions) and a
  30-day Protect the Community campaign (empathy + knowledge + progression).
- **Human-centred content**: 20 bilingual stories, sourced PERKESO knowledge, employer visits,
  outreach days, fair counter rotation, leave, tired moods.
- **Trustworthy**: zero AI calls at runtime, no network, no dark monetisation, synthetic data.

Gaps that stop it from being *loved* and *replayed* today (also observed in a live BrowserOS play-test):

1. **First-time clarity** — the owner himself said "saya tak faham cara mainnya". One shift throws
   QMS, quick tasks (Cabaran), "Ambil fail", staff swaps, Tenangkan, moments, safety incidents and
   a kiosk toast at the player within seconds. The 5-step tutorial only runs on first load and was
   not visible when starting from the title in a returning profile.
2. **Punishment before mastery** — a "−50" toast fired within the first 10 seconds without the
   player yet knowing what caused it. In a 2-minute skill game, early failure must teach, not sting.
3. **Why come back tomorrow?** — Campaign progress is saved, but there is no visible "next thing
   I am close to": no collection/journal, no next-session preview, no near-goal bar
   ("2 more guests for 3 stars"), no weekly/weekend reason of our own.
4. **Staff are still numbers** — energy/fatigue exist, but staff never visibly *lose composure*
   under pressure or recover from it with the player's help. Emotion is the missing human layer.
5. **Quiet feedback** — good actions are functional but under-celebrated (juice, audio layers,
   haptics, micro-animations) compared to the polish of the 3D scene.
6. **Offline / install** — manifest exists, but there is no service worker/offline play or install
   flow check. Players on mobile data in rural Sabah will drop out if every visit reloads GLBs.

## 2. What global research says (evidence)

### 2.1 Retention reality (benchmarks to beat)

- Across mobile games in 2025: **D1 ≈ 27%, D7 ≈ 13%, D30 ≈ 5%** (Adjust, 2026 gaming insights);
  broader 2026 medians are harsher — ~**22% / 4% / <1%** (GameAnalytics via Business of Apps).
- **Simulation genre** benchmark (Mistplay): **D1 30.10%, D7 8.71%, D30 2.96%**.
- Top titles clear **40–50% D1**. A premium-looking local product can outperform genre medians if
  the first 60 seconds and the "tomorrow reason" are strong.
- Sources: mistplay.com/resources/mobile-game-retention-benchmarks ·
  adjust.com/resources/ebooks/gaming-app-insights · businessofapps.com/data/mobile-game-retention-rates

**Implication:** do not chase D30 with tricks. Win D1 with clarity + wonder; win D7 with a visible
collection/story hook; win D30 with campaign days, staff bonds, mastery and community.

### 2.2 Self-Determination Theory — the three needs that make play feel good

Ryan & Deci's SDT (1985/2000), applied to games: lasting engagement and wellbeing correlate with
satisfying **autonomy** (I choose), **competence** (I am getting better), **relatedness** (I matter
to these people). Extrinsic tricks (streaks, FOMO) raise short-term numbers while eroding wellbeing.

**Implication for us:**
- *Autonomy*: let the player choose current goal (career vs campaign vs daily), not forced order.
- *Competence*: visible skill feedback (combo, perfect shifts, "you handled that complaint well"),
  near-goal progress, mastery stars, replay reasons.
- *Relatedness*: staff personalities/bonds and recurring customers — the player should build
  relationships with people, not only numbers.

### 2.3 The "just one more" loop — used ethically

Design literature (Civ / Stardew / Factorio analyses) identifies four parts of the compelling loop:

1. **Fast feedback** — outcome of an action registers in <1 s.
2. **Variable reward** — the payoff is not fully predictable (guest personalities, quick events).
3. **Near-miss framing** — a loss reads as "almost", pulling a retry.
4. **Visible next goal** — the loop never runs out of a reason to continue.

Stardew Valley shows how to do this *without* pressure:
- **No notification, no login reward, nothing expires while closed.**
- **Player-held overlapping deadlines**, each with a visible date.
- The unit of commitment (one day) is also the unit of progress: summary → save → next morning.
- Large **collections** (shipables, recipes, fish, …) and a **Community Center bundle board** — a
  visible checklist where completing each room *changes the map*, not just a counter.
- Festivals/events are announced in advance and repeat/alternate, giving seasons identity.

**Implication:** copy the structure, not the pressure: our 30-day board should be a "bundle board"
of visible small goals (staff bonds, stories, inspections, outreach) and every completed chapter
should visibly change the office (new props/upgrades already exist — connect them to the board).

### 2.4 Cozy management design

Comparison of Stardew Valley vs Two Point Hospital (overbaked.studio, 2026): Stardew optimises for
**cozy routine** (no fail state), Two Point for **polished comedy with recoverable failure**.
Our game already mixes slow empathy and time-boxed pressure. Keep **Latihan** as the no-fail cozy
space, make it the explicit default for new players, and never let a shift-end modal feel like a
berating exam.

### 2.5 Game feel: response, juice, sound, haptics

Game UX Summit field notes (2026) and Steve Swink's *Game Feel*: responsiveness is the foundation
(action visible on the next frame); after that, animation/sound/effects "tell the player what just
happened". Sound + haptics synced to action make the same rules feel alive.

**Implication:** quick wins in low-risk places: score pop tween, success chime ladder, haptic
pattern on correct answer / swap success, subtle camera punch already exists — extend tastefully,
keep reduced-motion respect.

### 2.6 FTUE (first-time experience)

Meta Horizon Worlds' 10 FTUE practices and mobile-game onboarding reviews agree: state the fantasy
in one line, give a **quick win in the first minute**, teach one mechanic at a time by doing,
defer systems until they matter, and confirm with positive feedback. Top tutorials guide and
celebrate; they do not front-load rules.

### 2.7 Ethics: engagement vs dark patterns

CHI 2022 "A Game of Dark Patterns" and the 2024 "Beyond Predatory Practices" paper: daily rewards,
streaks, exit friction and FOMO can raise retention numbers while damaging trust and wellbeing.
Healthy patterns: voluntary challenges, catch-up mechanics, no punishment for absence, clear
stopping points, no artificial waiting, no loot boxes.

Our directive already forbids real money and manipulation; keep it that way, and *say so* in-game
(players trust games that respect their time).

### 2.8 Stress & breaking point as a human mechanic

Darkest Dungeon models stress as a 0–200 gauge: at 100 the hero tests resolve → usually an
**Affliction** (paranoia, selfish…), rarely a **Virtue**. Research on the game notes its value is in
capturing "the human response to stress" rather than cheap punishment. This is the best reference
for the staff-despair feature requested by the owner.

## 3. Deep design: "Had Sabar Staf" — anggota hilang kesabaran apabila terdesak

**Goal:** staff feel human. Under real pressure (low energy + long uninterrupted counter duty +
angry guests + no recognition) a staff member's composure can crack; the player helps them recover.
Not random failure, not demonising staff — most of the time it is the situation, not the person.

### 3.1 States (visible above head & in Cast)

| State | Trigger (illustrative, tunable) | Visible cue | In-shift effect |
| --- | --- | --- | --- |
| Cergas / Ready | normal | green dot | normal |
| Penat / Tired | recent turns or stamina < 60% | yellow chip; slower service already exists | mild pace drop (existing fatigue) |
| Tertekan / Stressed | stamina < 40% **or** 2 angry guests in a row at that counter | breathing animation, short bubble "Saya cuba…" | quieter service, occasional hesitation |
| Nyaris Pecah / Breaking | stamina < 22% **or** stressed for > 18 s | red pulse chip + "Perlu rehat" | will crack in a few seconds unless relieved / praised / backed up |
| **Hilang Sabar / Snapped** | threshold reached | one-line human reaction (short, non-abusive, fictional): "Maaf, saya perlu kejap." / hands on desk, steps back | counter pauses a short beat; guest patience −; then opens a **player response** |
| Pulih / Recovered | player responds supportively | green chip "Sokongan diterima" | returns calmer; small morale/XP reward for the player |

**Anti-frustration rules**
- Telegraphed: the "Nyaris Pecah" state is always shown ≥ 4 s before any snap; no invisible dice.
- Only one staff member can be at Breaking at a time; the other counter cannot be attacked by RNG.
- Snapped is **never** triggered by expert play: swapping before the warning guarantees no snap.
- Recovery is immediate and visible; no permanent debuff. Latihan difficulty keeps the mechanic
  but pauses the clock for one second when it fires to teach without punishing.

### 3.2 Player response moment (one short choice, 6–8 s)

Prompt title: **"Bukan pelanggan ini sahaja — staf kehabisan tenaga."** Options (examples):

1. **"Saya ambil alih sekejap — pergi tarik nafas."** (rotate them out for free / reduce wait pressure)
   — best for trust; small energy recovery, guest patience stays.
2. **"Saya dengar. Apa yang paling membebankan sekarang?"** — calm; prevents several snaps; staff
   shares one line (fictional synthetic human detail tied to their trait).
3. **"Tahan sikit lagi, kita hampir habis."** — risk: works only if stamina is borderline or
   the guest queue is already calm; otherwise composure cracks harder (guest walkout).
4. **"Salah awak, bukan pelanggan."** — never a good answer: costs morale and generates a
   debrief tip. No shaming text; gameplay shows why it backfired.

A choice is always available; ignoring the prompt auto-picks the supportive outcome with minimal
score effect so a novice is never crushed.

### 3.3 Outside the shift (campaign & living office)

- The same stress continues across the day: the Hub briefing shows "Tertekan / sarankan rehat" and
  admits the player to pick a lighter duty or a colleague with lower load; `afterShift` already
  raises/lowers morale — let supportive shift outcomes lower stress and snaps raise it.
- If someone snapped yesterday, the next day's briefing opens with a short "Debrief pagi" line and
  a chance to thank them (XP + bond, no penalty). This is the **relatedness** hook.
- Emotional animation cue in 3D (existing clips reused): while Stressed/Breaking, the staff label
  shows the mood chip; no new GLB or clip is needed for P0 (respects the asset contract).
- **Virtue counterpart (from Darkest Dungeon):** rare "Tenang di bawah tekanan" moment when an
  exhausted staff member is supported immediately — small score lift and morale bonus. This keeps
  the mechanic hopeful, not only punitive.

### 3.4 Guardrails

- Never real employee data or names; all reactions are synthetic fictional lines.
- No abusive or humiliating language; the game frames staff as people whose workload is the problem.
- No stigma: "Hilang Sabar" text says what happened and what helped, then clears.
- Deterministic rules tested in pure TypeScript; no network, no AI text generation.

### 3.5 Test plan for the mechanic

- Pure unit tests: transitions, thresholds, no-snap-before-telegraph, recovery, fairness across
  difficulty presets, deterministic given same inputs.
- Browser check: forced low-stamina setup shows Breaking → swing choice → Snapped/Recovered states
  and label chips; zero page errors; screenshots at 390×844 and 1440×900.
- Regression: existing ShiftGame tests unchanged; `minCounterEnergy` and two-counter invariant intact.

## 4. Prioritised roadmap (ethical engagement, highest impact first)

### P0 — win D1 (clarity & first-minute wonder) — 1–2 days

1. **Guided first shift, always available** (`?intro=1` + help → "Ulang Tutorial" already exists):
   make the tutorial replay any time a player opens the Shift for the first time after X days, or
   if they fail once in Latihan. Fix `tutorialSeen` so it does not suppress the coach marks in
   BrowserOS; add a permanent "Cara main" button inside the Shift panel.
2. **Latihan default for new players** (one tap, no-failure cozy space) with a big obvious
   "Belajar 2 minit" card; Piawai/Puncak unlock or are chosen explicitly.
3. **Tame first-10-second punishment**: move the kiosk "−50" toast behind the first 20 s and only
   when the player has been introduced to the kiosk; show a one-line *why* every time a number
   changes. Frame losses as "near miss" not failure ("3 lagi untuk 2 bintang!").
4. **Next-goal strip** on the title/shift end: nearest unlock (stars, next campaign day, next staff
   story, next upgrade) with a tiny progress bar; buttons become one-tap "Teruskan".

### P1 — win D7 (the human layer & collection)

5. **Had Sabar Staf** mechanic as designed in §3 (staff stress → breaking point → supportive
   choice → recovery, plus morning debrief in the Hub).
6. **Kisah Keningau journal** — every guest story heard becomes a collectible card (bilingual,
   illustration via existing SVG/DOM, grouped by the 5 PERKESO protection pillars). Completion
   bar per pillar; reading a card replays the story and the official source link. This is our
   "bundle board": visible, finite, meaningful, offline.
7. **Staff bonds / snippets**: after a good shift or honest debrief, unlock a short fictional
   staff line (e.g., Lina's stall, Jali's harvest). Hub roster shows bond level and a "next
   moment" hint.
8. **Juice pass**: score pop tweens, combo chime ladder, haptic patterns on correct choices,
   confetti-free elegant "perfect" stamp; respect reduced motion. Keep <1 frame input latency.

### P2 — win D30 (reasons to return, no dark patterns)

9. **Hari Bertemu Pelanggan & festive days**: already have HBP Thursdays; add school-holiday /
   Kaamatan / Gawai / Merdeka office theme days with special staff lines and one bonus story —
   announced in advance, no expiry punishment.
10. **Weekly "Misi Komuniti"** with catch-up: 3 gentle goals, progress kept if missed (already in
    hub) — surface it on the title screen and award a cosmetic office prop (e.g., new plant,
    banner) that visibly changes the 3D office.
11. **Staff wellbeing & office upgrades that matter**: rest corner, rota board; visible changes
    in the 3D office tied to campaign chapters (Stardew "room changes the map" principle).
12. **Daily Reflection (optional)**: one-question "What did you learn about social protection
    today?" with a one-line takeaway — builds retention through meaning, not fear.

### Technical foundations (checked with Context7 docs)

- **Offline-first PWA** so the game opens instantly and works without network (important for Sabah
  mobile networks): `vite-plugin-pwa` (`/vite-pwa/vite-plugin-pwa`) with `registerType: 'autoUpdate'`,
  Workbox precache, and the `registerSW({ onOfflineReady() { … } })` virtual module to show a
  friendly "Sedia luar talian" notice. Ship icons 192/512, `display: standalone`, portrait+landscape.
  Cache busting must stay aligned with the existing `game-revision` meta.
- **Safer saves**: keep the existing synchronous `localStorage` for small settings/records (works,
  tested) and consider `idb` (`/jakearchibald/idb`) for larger journal/collection data only if it
  outgrows 5 MB. All storage helpers must keep degrading safely when storage is blocked.
- Do not add a heavy game framework or runtime dependency; PWA plugin is build-time only.

## 5. How we will know it worked (local, privacy-first)

No network analytics. Local counters in `localStorage` (synthetic, user-resettable) shown only on
a dev "health" screen or exported by the player:

- First-shift completion rate; repeat shift within same session ("one more").
- Day reached in campaign; stories heard / 20; staff bonds unlocked.
- Snap frequency & supportive recovery rate (show the mechanic is understood, not punishing).
- Return within 1 / 7 / 30 days only if the player opts into a local reminder (otherwise not
  measurable offline — never add tracking without consent).

## 6. Sources

- Mistplay mobile game retention benchmarks — mistplay.com/resources/mobile-game-retention-benchmarks
- Adjust Gaming App Insights 2026 — adjust.com/resources/ebooks/gaming-app-insights
- Business of Apps mobile game retention rates — businessofapps.com/data/mobile-game-retention-rates
- Ryan & Deci, Self-Determination Theory (2000) — selfdeterminationtheory.org
- "The Just One More Loop" — socratopia.app/library/game-design-en/chapter-10
- Stardew Valley retention & engagement systems — teemo.dev/game-design/stardew-valley/systems/retention-and-engagement-systems
- Cozy management games compared — overbaked.studio/blog/cozy-management-games-compared
- Game feel & feedback (response, juice, sound, haptics) — gameuxsummiteurope.com/field-notes/game-feel-and-feedback
- Meta Horizon Worlds FTUE 10 best practices — developers.meta.com/horizon-worlds/learn/documentation/create-for-web-and-mobile/designing-a-mobile-game-new-user-experience-101-ten-best-practices
- "A Game of Dark Patterns: Designing Healthy, Highly-Engaging Mobile Games" (CHI 2022) — dl.acm.org/doi/fullHtml/10.1145/3491101.3519837
- "Beyond Predatory Practices: Ethical Game Design and Player Retention" (2024) — dl.acm.org/doi/fullHtml/10.1145/3673805.3673836
- Darkest Dungeon stress / affliction mechanic — darkestdungeon.wiki.gg/wiki/Stress_(Darkest_Dungeon)
- Context7 docs checked: `/vite-pwa/vite-plugin-pwa` (autoUpdate, `registerSW`, offline-ready), `/jakearchibald/idb` (openDB keyval store)


## 7. Implementation status (updated 2026-12-23)

- **P0 clarity**: new-player hint (`#intro-practice-btn`), next-goal strip (`#intro-next-goal`),
  auto tutorial on first intro start (6 steps including quick tasks & ticketless guests), clearer
  QMS missed reason. **Live.**
- **Had Sabar Staf**: pure `app/src/game/staffComposure.ts` + ShiftGame integration + `#staff-event`
  card + moods in counter cards; 5 unit tests and `app/scripts/staff_composure_check.mjs`. **Live.**
- **Kisah Keningau journal + staff moments**: 20-card collectible journal grouped by five protection pillars + 17 bilingual staff moments unlocked by XP/bonds; story→day mapping fixed so all 20 stories are reachable. **Live.**
- **Offline PWA + juice pass**: generated `sw.js` precaches 35 shell/asset/GLB entries (~17 MB dist); offline reload verified in Chromium; end-of-shift near-miss next-step hint and reduced-motion result pop added. **Live.**
- **Theme days + weekly mission strip**: fictional office theme days (Hari Pekerja, Kaamatan, Gawai, Merdeka, Malaysia) and a weekly Community Mission line on the title screen. **Live.**
- **Visible Kisah Keningau board**: wall board near the kiosks in the 3D office lights one coloured panel per journal milestone (1/5/9/14/20 cards); `scene.applyCommunityProgress()` keeps it in sync. **Live.**
- Final release reports refreshed after this phase.
