# Mobile QA Report — Protect the Community upgrade

**Date:** 2026-12-23 · **Branch:** `feature/world-class-community-simulator` · **Target device:** OPPO Reno 11 5G
**Verdict label:** `PHYSICAL_DEVICE_VALIDATION_PENDING` — every measurement below is headless Chromium 159
(SwiftShader) on this Linux PC. No physical Android phone was available in this environment.

## 1. Viewports tested

| Viewport | Purpose | Horizontal overflow | Community button | Hub dialog | Min touch target | Errors |
| --- | --- | ---: | --- | --- | ---: | ---: |
| 320 × 568 | small Android portrait | 0 px | 296 × 44 px | 320 × 568 full-screen, scrollable | 44 px | 0 |
| 390 × 844 | Reno 11-class portrait | 0 px | 354 × 44 px | 390 × 844 full-screen, scrollable | 44 px | 0 |
| 568 × 320 | short landscape | 0 px | 265 × 44 px | 568 × 320 full-screen, scrollable | 44 px | 0 |
| 1440 × 900 | desktop | 0 px | 360 × 44 px | 600 × 840 centred dialog | — | 0 |

"Min touch target" is the smallest visible interactive button inside the hub/inspection UI
(`min(width, height)` in CSS px). Screenshots for the three mobile sizes are in
`renders/qa/mobile_qa_<size>_insp.png` (git-ignored QA artefacts) and were inspected.
The community entry button `.btn-community` was raised to `min-height: 44px` after the first
measurement showed 40 px at 390 × 844.

## 2. Flows exercised in browser

| Flow | Script | Result |
| --- | --- | --- |
| Title screen → hub → team (17) → guide (16) → practice day 6 dialogue → result | `app/scripts/community_check.mjs` | PASS (`Misi selesai · 100/100`) |
| Day 11 inspection map: 8 premises → pick Johan → depart → 3D activity `inspection` | `community_check.mjs` | PASS |
| Public outreach day 16 with routing stage (3 topic choices) | `community_check.mjs` | PASS (`76/100`) |
| Campaign unlock from Day 5 save → "Hari 6 · Kempen" → advance to Hari 7 | `community_check.mjs` (2nd context) | PASS |
| Onboarding, help overlay, Escape/panel behaviour | `onboarding_check.mjs` | `ONBOARDING_RESULT PASS`, 0 errors |
| Core UI panels, cast, tabs | `ui_check.mjs` | pass, `errors []` |
| Queue + 3D actor end-to-end (busy scenario, 180 s sim) | `e2e_check.mjs` | `E2E_RESULT PASS`, 0 errors |
| Desktop 3D flow + efficiency checks | `e2e_check.mjs` / earlier baseline | PASS (unchanged) |

Orientation: the hub and inspection screens use a scrollable single column at all three sizes;
the desktop dialog layout only activates at `min-width: 720px` and `min-height: 560px`.
`orientationchange` handling remains in `OfficeScene.ts`; it was not re-tested on a physical device.

## 3. Mobile runtime features still present

- Fullscreen button (`#intro-fullscreen`, `#hud-btn-fullscreen`) with failure message and
  home-screen hint — `mobileRuntime.ts` + `main.ts`; headless cannot prove the Android fullscreen
  chrome hides properly.
- WebGL context-loss overlay ("Memulihkan grafik…") wired via `onContextLostChange` →
  `communityRuntime.contextChanged`; recovery toast on restore.
- 2D fallback dialog when `detectGpu()` reports no WebGL 2 (`communityRuntime.fallback()`).
- Mobile frame pacer: 30 fps when idle or LOW, 60 fps otherwise, fractional deadlines.
- Intro tick-device hint text switches for touch devices (`caption-hint`).

## 4. Not verified / pending

- Real Reno 11 5G: fullscreen behaviour, status/navigation-bar insets, thermal throttling over
  30 minutes, GPU frame times, touch latency, Android back-button and keyboard-avoidance.
- Playwright touch emulation is not physical touch validation.

**Status:** emulation-only QA passed; `PHYSICAL_DEVICE_VALIDATION_PENDING`.
