# Benchmark — stylized remaster before/after

## 1. Test status

Measurements below are **real local measurements**, but they were run under **SwiftShader software WebGL**, not the RTX 4080. Hardware GPU validation is therefore **BLOCKED** in this sandbox (no `/dev/nvidia*` or `/dev/dri`). Do not extrapolate these numbers to GTX 1050/RTX 4080 frame rates; use them as controlled renderer-cost comparisons.

- Date: 2026-12-20
- Branch: `remaster/stylized-3d-optimization`
- Browser: Chromium 159, headless, `--use-angle=swiftshader`
- CPU: Ryzen 7 7800X3D host, sandboxed without GPU device access
- Viewport: 1440×900, device scale 1
- Scenario: `?scenario=busy&autoplay=1&labels=0`
- Population phase: 60 simulated seconds before measurement
- Measurement phase: 8 wall seconds at the entrance view
- Raw data: `renders/bench/remaster/*.json`
- Baseline re-measurements use the original assets/code extracted from commit `1586089` in `/tmp/perkeso-baseline-1586089`; this avoids confusing code changes with asset-only changes.

## 2. Main result

RAF/frame statistics use the benchmark harness timestamps because they are measured consistently for before and after. Small frame counts are unavoidable when the software renderer is below 1 fps; treat exact ratios as directional, not absolute production promises.

| Preset comparison | FPS (RAF) | 1% low FPS | Avg frame | p95 frame | Sync render | Load ready | Draw calls | Triangles | JS heap after GC |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| LOW before → after | 1.11 → 8.33 (**7.50×**) | 0.59 → 2.31 (**3.92×**) | 903.3 → 120.0 ms (**−86.7%**) | 1700.0 → 183.4 ms | 178.9 → 21.4 ms (**−88.0%**) | 7192 → 3997 ms (**−44.4%**) | 585 → 354 (**−39.5%**) | 1,048,722 → 549,308 (**−47.6%**) | 23.3 → 22.0 MB (**−5.8%**) |
| MEDIUM before → after | 0.79 → 3.13 (**3.96×**) | 0.78 → 1.00 (**1.28×**) | 1259.9 → 319.6 ms (**−74.6%**) | 1283.2 → 700.0 ms | 287.9 → 68.8 ms (**−76.1%**) | 6668 → 3889 ms (**−41.7%**) | 1134 → 660 (**−41.8%**) | 2,062,052 → 990,070 (**−52.0%**) | 24.7 → 22.7 MB (**−8.2%**) |
| HIGH before → after | 0.68 → 2.17 (**3.19×**) | 0.38 → 1.94 (**5.11×**) | 1472.2 → 461.9 ms (**−68.6%**) | 2616.5 → 516.7 ms | 274.7 → 122.0 ms (**−55.6%**) | 6731 → 3968 ms (**−41.0%**) | 1134 → 720 (**−36.5%**) | 2,062,052 → 1,109,803 (**−46.2%**) | 24.6 → 22.8 MB (**−7.5%**) |

ULTRA has no original counterpart because the original app had only lite/balanced/high labels. On SwiftShader the new ULTRA workload measured 0.91 RAF fps, 0.87 fps 1% low, 1099.95 ms average frame, 720 draw calls and 1,109,803 triangles. This is expected: ULTRA is meant for discrete GPU validation, not software rendering.

## 3. Memory and asset cost

Renderer object counts and decoded-size estimates:

| Preset comparison | Renderer textures | Renderer geometries | Est. decoded texture memory after | Est. geometry memory after |
| --- | ---: | ---: | ---: | ---: |
| LOW before → after | 486 → 373 (**−23.3%**) | 513 → 304 (**−40.7%**) | 219.2 MB | 12.2 MB |
| MEDIUM before → after | 488 → 391 (**−19.9%**) | 558 → 309 (**−44.6%**) | 219.2 MB | 12.2 MB |
| HIGH before → after | 488 → 391 (**−19.9%**) | 558 → 322 (**−42.3%**) | 219.2 MB | 12.2 MB |

Asset-level texture analysis (decoded RGBA + mip chain, before considering driver compression):

- original embedded texture memory if every self-contained character copy is instantiated: **≈436.0 MB**;
- optimized runtime-effective estimate after character texture sharing: **≈219.2 MB**;
- reduction: **≈49.7%**.

The reduction is mostly runtime sharing, not WebP. WebP reduces file transfer/storage size, not decoded RGBA memory. Further memory reduction requires atlasing, KTX2/Basis compressed textures, ORM/channel packing and stricter per-surface resolution budgets.

## 4. Asset payload and geometry

`docs/data/optimized_asset_stats.json` is the exact machine-generated report for the canonical 22 GLBs.

| Metric | Before | After | Change |
| --- | ---: | ---: | ---: |
| GLB payload, all 22 files | 57.31 MB | 15.15 MB | **−73.6%** |
| Static source triangles, all files | 866,666 | 483,269 | **−44.2%** |
| glTF validator errors | 0 | 0 | no regression |
| Character clips | 6 per character | 6 per character | preserved |
| Character animation channels | unchanged | unchanged | preserved |

## 5. Visual-quality evidence

Official remaster comparison images are in `docs/visual-reference/`:

- `before_entrance_high.png` / `after_entrance_high.png`
- `before_counters_high.png` / `after_counters_high.png`
- `before_top_high.png` / `after_top_high.png`
- `after_entrance_medium.png`
- `after_entrance_low.png`

Observed result: layout, signage, characters, queue actors, clothing and animation playback are preserved; colours and silhouettes are cleaner. HIGH is somewhat flatter and less atmospheric than the original realistic lighting, and the top-down sun shadows are broad/soft. Those are documented as remaining art-direction issues rather than hidden.

## 6. Reproduce locally

```bash
cd app
export npm_config_cache=/mnt/Data500GB/Rujukan/AnimasikaunterPerkeso/.tools/cache/npm
npm run build
npm run dev   # or preview; server must be at http://127.0.0.1:4173/

# One 8 s busy-scenario measurement; quality is taken from ?quality=.
node scripts/benchmark.mjs ../renders/bench/remaster/repro_high.json '?scenario=busy&autoplay=1&labels=0&quality=high' 8
```

For a controlled comparison, keep the same viewport and population procedure. The script used in this remaster was:

```bash
SETTLE_SIM=60 BENCH_SECONDS=8 node scripts/benchmark.mjs <out> '?scenario=busy&autoplay=1&labels=0&quality=<preset>' 8
```

`SETTLE_SIM` fast-forwards the queue before measurement; the wall measurement itself is not fast-forwarded.

## 7. Required GPU validation

On a machine with actual GPU access, first verify that `window.__OFFICE__.gpu.software === false` and the renderer string names the GPU. Then run LOW/MEDIUM/HIGH/ULTRA at 1440×900 and HIGH/ULTRA at 2560×1440. Record the JSON in `renders/bench/` and update this file. Target acceptance remains product-dependent; the original PRD target is smooth playback, commonly interpreted as 60 fps at 1440p HIGH on the RTX-class host.

Do not use the existing SwiftShader numbers as proof of hardware compliance.

## 8. Phone layout and Shift loop (2026-12-22)

Separate from the historical SwiftShader remaster measurements in sections 1–7. Headless Chromium 160 exposed hardware ANGLE on the Ryzen 7 7800X3D integrated AMD GPU (radeonsi). The viewport emulated touch at 390×844 CSS pixels, DPR 2, MEDIUM, render ratio 1, default Piawai day 1. Each run started from a bare URL, tapped Play, warmed up for about two seconds and sampled eight seconds of live Shift with the drawer closed. The scene contained 17 staff and five guests at the end.

| Measurement | Baseline ca714da | Phone update |
| --- | ---: | ---: |
| RAF frames | 481 | 480 |
| Mean RAF fps | 60 | 60 |
| p95 frame time | 16.7 ms | 16.8 ms |
| CDP LayoutCount delta | 512 | 32 |
| Body attribute and child-list mutations | 3,267 | 1,164 |
| Queue snapshot calls | 1,955 | 511 |

The changes reduced repeated work at the same measured refresh rate. The live sample used CDP Performance metrics, a MutationObserver on the body and a counter on the active simulation's getSnapshot. The built-in benchmark also runs 12 synchronous render probes at the end. The optional sample in `MEASURE=1 USE_GPU=1 node scripts/phone_check.mjs` reproduces the instrumentation with fullscreen enabled. Draw calls vary between frames because MEDIUM now refreshes shadows every other frame. These short desktop measurements do not establish sustained Android or iOS frame rate, temperature or battery use.

## 9. Quick challenge sample (2026-12-22)

With the new quick challenge visible during the eight-second sample, `USE_GPU=1 MEASURE=1 node scripts/phone_check.mjs` reported 480 frames, 60 fps, 16.7 ms p95, 33 layouts, 1,208 DOM mutations and 511 snapshots. The test used the same desktop AMD ANGLE renderer, MEDIUM, touch emulation at 390×844, DPR 2 and fullscreen. Five restarts each reported 312 textures. This is a short development-browser sample. Physical device testing is still needed.

## 10. Office visual polish (2026-12-29)

Both eight-second samples used Chromium 159 on the Ryzen 7 7800X3D integrated AMD GPU (ANGLE/radeonsi), at 1440×900 on High with a 0.75 render ratio. The Busy queue was settled at simulation second 40 with 17 staff and 11 queue actors before measuring. The Counters preset uses the updated framing in the second sample, which changes visible draws. The baseline was commit `2ddd416`.

| Metric | Before | After |
| --- | ---: | ---: |
| Mean frame time | 37.99 ms | 37.48 ms |
| p95 frame time | 50.10 ms | 50.00 ms |
| Mean fps | 26.32 | 26.68 |
| Draw calls | 684 | 694 |
| Triangles | 1,063,300 | 1,074,943 |
| Renderer textures | 394 | 400 |
| Estimated scene texture memory | 219.2 MiB | 220.5 MiB |

Frame times were comparable in this sample. The live file-delivery sequence was also replayed with touch emulation at 390×844 and with reduced motion. Both runs reached the same counter with the same score, XP and time bonus. The standard setting showed seven particles at Counter 1, and reduced motion suppressed them. Routing a guest and completing an assist also triggered particles at the selected counter and the guest, respectively. The 180-second Busy browser check passed with 10 completions. Quality switching passed on all four presets, and all 22 GLBs validated with zero errors and 141 existing warnings. RTX, physical phone and sustained frame pacing remain unmeasured for this pass.

| View | Before | After |
| --- | --- | --- |
| Entrance, High | [Screenshot](visual-reference/office-polish/entrance-before.webp) | [Screenshot](visual-reference/office-polish/entrance-after.webp) |
| Counters, High | [Screenshot](visual-reference/office-polish/counters-before.webp) | [Screenshot](visual-reference/office-polish/counters-after.webp) |
| Top-down, High | [Screenshot](visual-reference/office-polish/top-before.webp) | [Screenshot](visual-reference/office-polish/top-after.webp) |
| Shift at 00:26 elapsed, High | [Screenshot](visual-reference/office-polish/shift-before.webp) | [Screenshot](visual-reference/office-polish/shift-after.webp) |
| Entrance, Low | | [Screenshot](visual-reference/office-polish/entrance-low.webp) |
| File delivery, touch emulation | | [Screenshot](visual-reference/office-polish/file-handoff.webp) |

```bash
USE_GPU=1 VIEW=counters SETTLE_SIM=40 node scripts/benchmark.mjs \
  ../renders/qa/office-polish.json '?scenario=busy&autoplay=0&labels=0&quality=high' 8
```

## Lobby scale and lighting verification (2026-12-29)

The [visual check and post-skinning measurements](visual-reference/coordinator/README.md) cover the coordinator, all four customer models and 17 staff. The lobby uses cooler reflected light and a near-neutral ceiling fill. Light count, shadow budgets and quality levels are unchanged. The four preset checks passed in Chromium with SwiftShader, including 0/3/6/10 active area lights and 0/512/1024/2048 shadow map sizes. These checks do not measure frame rate.

The Khronos validator reported 0 errors and 149 existing `NODE_SKINNED_MESH_LOCAL_TRANSFORMS` warnings across the 23 unchanged GLBs. The character comparisons use the vertex positions after animation and skinning in Three.js.

## Instruction contrast and rendering quality (2026-12-29)

The [visual checks](visual-reference/readability/README.md) include the entrance on Low and High, counters and top on High. Chromium with SwiftShader passed the four preset checks, including shadow budgets and shared resources. Adaptive pixel ratios now span 0.65–0.9 on Low, 1–1.35 on Medium, 1–1.5 on High and 1–2 on Ultra. Standard mobile profiles request antialiasing even on high-density displays. Budget phones and software renderers still skip it.

On the AMD Ryzen 7 7800X3D integrated GPU, a 10-second Busy run on High at 1440×900 and pixel ratio 1 measured 20.17 fps, 50.1 ms p95, 691 draw calls and zero browser errors. The higher resolution floor costs GPU time. Phone checks used emulated viewports and do not establish physical handset frame rates.

```sh
cd app
APP_URL=http://127.0.0.1:4199/ USE_GPU=1 node scripts/benchmark.mjs ../renders/qa/readable/performance.json '?scenario=busy&autoplay=1&labels=0&quality=high&tab=explore&panel=0' 10
```
