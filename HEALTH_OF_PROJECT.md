# Health of Project — PERKESO Keningau: Protect the Community

**Date:** 2026-12-23 · **Branch:** `feature/world-class-community-simulator` @ `47eba7a` · **Base:** `master` @ `51fe031`
**Public game URLs are still on `master` (`51fe031`) and were not changed.**

## 1. Repository state

| Item | Status |
| --- | --- |
| Working tree | clean (after commit) |
| Branch pushed to `origin` | yes, tracking `origin/feature/world-class-community-simulator` |
| Commits ahead of `master` | 16 (5 from the earlier community work + 11 from this upgrade) |
| Uncommitted work | none at time of writing |
| `master` / Pages | untouched |
| ChatGPT Sites | not re-enabled |
| Dependencies added | none |

## 2. Test and build health

| Check | Result |
| --- | --- |
| `npm test` (Vitest) | **149 passed / 27 files** |
| `npm run build` (`tsc --noEmit` + `vite build`) | pass, no type errors |
| `validate_assets.mjs` | 22 files, **0 errors**, 141 warnings (pre-existing naming warnings) |
| `quality_check.mjs` | `ok: true`, `failures: []`, 4 real presets |
| `e2e_check.mjs` | `E2E_RESULT PASS`, 0 errors (busy, 180 s sim) |
| `ui_check.mjs` | pass, `errors []` |
| `onboarding_check.mjs` | `ONBOARDING_RESULT PASS` |
| `staff_rounds_check.mjs` | `STAFF_ROUNDS PASS` |
| `community_check.mjs` (new) | pass: hub, team, guide, day 6, day 11 travel, day 16 routing, day 5 unlock |
| `mobile_qa_check.mjs` (new) | pass at 320 × 568, 390 × 844, 568 × 320: 0 overflow, 44 px targets |
| `rotation_check.mjs` (new) | pass: 17 grades/units, morning → afternoon rotation persisted, simulated Hari Bertemu Pelanggan (Diana morning → Adrian afternoon) |
| `staff_composure_check.mjs` (new) | pass: newbie hint, next goal, auto tutorial 1/6, Had Sabar Staf relief → recovered |
| `journal_check.mjs` (new) | pass: 5 pillars / 20 cards, day 6 collects "Dua fail serupa", staff moments unlock |
| `community_check` error count | 0 page/console errors |
| 60-second soak (`renders/bench/soak60.json`) | 7.88 fps SwiftShader, 326 draws, 509k tris, memory 24.2 MB, **0 errors** |

## 3. Rendering contract unchanged

Quality presets, `AgXToneMapping`, lighting rig, shadows, stylized shader patch, blob shadows,
meshopt/WebP GLBs, texture sharing (143→43 / 215→96) are untouched. See
`docs/RENDERING_TECHNIQUES.md`. The only visible additions are the community hub dialog and the
title/help entry buttons.

## 4. Known limitations / open items

1. **`PHYSICAL_DEVICE_VALIDATION_PENDING`** — nothing was tested on an OPPO Reno 11 5G or any
   physical Android phone; all viewport results are headless Chromium + SwiftShader.
2. **Real GPU numbers unverified** — sandbox has no `/dev/nvidia*` or `/dev/dri`.
3. **30-minute stability soak not run** — only a 60-second soak was completed (tool time limit
   10 min per command). WebGL context-loss recovery was wired (`communityRuntime.contextChanged`)
   and `mobileRuntime` fallback exists, but a deliberate context-loss run under load is pending.
4. **`skbbk-local` knowledge record** stays `REQUIRES_DOMAIN_REVIEW` — FAQ v2.3 shows conflicting
   dates for local workers (mandatory June 2026 vs voluntary 8 Julai 2026, opt-out by 31 Ogos
   2026). Needs an official circular from the project owner.
5. Textures still decode to ~219 MiB estimated; unchanged target for later asset work.
6. The community hub is a separate save (`keningau-community-v2`) from the shift campaign
   (`perkeso-keningau.campaign.v1`); both persist locally. `afterShift` links shift results into
   community reputation, and the hub unlocks after passing Day 5.

## 5. Documentation status

Present: `docs/RENDERING_TECHNIQUES.md`, `docs/AI_MODEL_NOTES.md`, `PERKESO_KNOWLEDGE_SOURCES.md`,
`MOBILE_QA_REPORT.md`, `PERFORMANCE_REPORT.md`, `GAME_DESIGN_V2.md`, `FINAL_RELEASE_REPORT.md`,
plus `PROGRESS.md` Steps 22–28. Older handover docs (`AGENTS.md`, `HANDOVER.md`,
`docs/GRAPHICS_ARCHITECTURE.md`) still describe the earlier remaster state and were not rewritten.
