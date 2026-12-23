# Performance Report — Protect the Community upgrade

**Date:** 2026-12-23 · **Branch:** `feature/world-class-community-simulator`
**Environment:** Linux, AMD Ryzen 7 7800X3D, ~30 GiB RAM; **no GPU device node in sandbox**
(`/dev/nvidia*` and `/dev/dri` unavailable) → Chromium 159 **SwiftShader** software WebGL.
Host RTX 4080 numbers are still open.

## 1. Baseline (recorded 2026-12-23 after Wave 0 commit)

Command: `node scripts/benchmark.mjs ../renders/bench/web.json '?scenario=busy&autoplay=1&labels=0' 10`

| Metric | Value |
| --- | ---: |
| Browser mode | headless-swiftshader |
| FPS | 8.01 |
| 1% low FPS | 2.86 |
| p95 frame time | 166.7 ms |
| Draw calls | 309 |
| Triangles | 486,117 |
| Load time | 2,102 ms |
| Renderer | ANGLE Vulkan SwiftShader (WebGL2) |
| Errors | 0 |

These numbers are software-rendering comparisons only. They are not a claim about phone or
desktop GPU performance.

## 2. Quality presets verified (`node scripts/quality_check.mjs`)

All four presets are real renderer states; `ok: true`, `failures: []`.

| Preset | Pixel ratio | Shadows | Shadow map | Rect lights | Draw calls | Triangles | Textures | Frame stride |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| LOW | 0.645 (adaptive 0.86) | off | 0 | 0 | 309 | 480,585 | 309 | 2 |
| MEDIUM | 1.0 | basic | 512 | 3 | 566 | 842,061 | 321 | 1 |
| HIGH | 1.0 | soft | 1024 | 6 | 626 | 961,804 | 321 | 1 |
| ULTRA | 1.0 | soft | 2048 | 10 | 626 | 961,804 | 321 | 1 |

- Character resource sharing unchanged: textures **143 → 43**, materials **215 → 96**.
- Estimated decoded memory: geometry 12.3 MiB, textures ~219.2 MiB (same set as before; still a
  target for later asset work, not a regression).
- Shadow-map stride and `autoUpdate = false` verified by the same script.

## 3. What changed in Milestone B–F and its cost

| Change | Performance impact |
| --- | --- |
| `hub.css` + hub wiring | CSS +10.4 kB raw (129.68 kB total); JS bundle 1,287 kB raw / 393.78 kB gzip. Only loaded with the main bundle; no new dependency. |
| `createMobileRuntime` | One dialog element created on demand; context-loss listeners only. |
| Community hub DOM | Only exists while the modal is open; no per-frame work in the office loop. |
| Field trips (`staffSystem.setFieldTrip`) | Existing staff animation path; route arrays are static. |
| Tests added (`stories.test.ts`, browser checks) | Not shipped in `dist/`. |

No Three.js rendering setting, quality preset value, shadow configuration, texture pipeline or
asset file was modified in Milestones A–E.

## 4. Mobile performance controls (unchanged, verified in code)

- Adaptive resolution: EMA frame time, ×0.86 down / ×1.08 up, 1200 ms cooldown, floor from
  `minPixelRatio`.
- Sustained-slow auto-downgrade after 6 s at the floor (desktop only, never below LOW).
- Mobile frame pacer: 30 fps idle/LOW, 60 fps otherwise; fractional deadlines.
- Device tiers `software / budget-mobile / mobile / desktop`; MSAA off for DPR ≥ 2 mobile.
- Instanced blob shadows (96 capacity), meshopt + WebP GLBs, fingerprint texture sharing.

## 5. Still pending

- **Host real-GPU benchmark** on RTX 4080:
  `USE_GPU=1 node scripts/benchmark.mjs ../renders/bench/web_rtx.json '?scenario=busy&autoplay=1&labels=0' 30`
- **`PHYSICAL_DEVICE_VALIDATION_PENDING`** — Reno 11 5G frame time / thermal run (30 min) not possible here.
- 30-minute stability soak, WebGL context-loss recovery under load, and network audit remain for
  Milestone G.

**Status:** no performance regression introduced by the community upgrade on the software-WebGL baseline; real-GPU and physical-device performance unverified.
