# Performance Report — Phase 0 + follow-up

- **Date:** 2026-12-19 (Asia/Kuching)
- **Status:** CPU / software-WebGL baselines recorded and re-run after the follow-up Shift game/onboarding/difficulty/record work. **RTX 4080 measurement not possible inside the sandbox; host validation is the top open verification step.**
- **Raw evidence:** `renders/bench/hardware_probe.txt`, `renders/bench/web_swiftshader_*.json`, `renders/bench/blender_cpu_renders.jsonl`, `renders/bench/gltf_validation.json`.


---

## 0. Remaster update (2026-12-20)

This file is the historical Phase 0 performance report. For the optimized stylized renderer on branch `remaster/stylized-3d-optimization`, **use `docs/BENCHMARK.md` as the current source of truth**. The remaster re-measured a controlled before/after workload and changed quality names to LOW/MEDIUM/HIGH/ULTRA (`lite`/`balanced` are aliases). Several optimization candidates listed below as future work have now been implemented in first form: reduced draw calls/triangles, meshopt+WebP GLBs, scaled shadows/lights, adaptive resolution, runtime texture/material sharing and instanced blob shadows. KTX2/Basis, true atlasing, lightmapped AO and real GPU validation remain open.

## 1. Hardware and environment

| Item | Value |
| --- | --- |
| OS | CachyOS, Linux 7.3.9-2-cachyos x86_64 |
| CPU | AMD Ryzen 7 7800X3D 8-Core (16 threads), ~93% scaling at capture |
| RAM | 30 GiB (≈7.8–8.3 GiB available during renders) |
| Discrete GPU (PCI) | NVIDIA AD103 [GeForce RTX 4080] 16 GB at `01:00.0`; host nvidia/nvidia_uvm/nvidia_drm modules loaded |
| Integrated GPU (PCI/host) | AMD Raphael Radeon 610M at `10:00.0`; amdgpu loaded on host |
| Sandbox GPU devices | **None**: `/dev/nvidia*` absent; `/dev/dri` absent |
| `nvidia-smi` | fails: "couldn't communicate with the NVIDIA driver" |
| Blender device list | Cycles sees only `AMD Ryzen 7 7800X3D 8-Core Processor` (CPU); no CUDA/OptiX/HIP device |
| Browser renderer (tests) | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)` |
| Tools | Blender 5.3.1 (build 2026-12-13), Node 26.13.1, npm 12.2.3, Chromium/Chrome 159.0.8154.112, Chromium snapshot `chromium-1259` |

Full command outputs: `renders/bench/hardware_probe.txt`. The limitation is environmental: the GPU exists and its drivers are loaded on the host, but the sandbox denies device nodes and cannot create them (no privilege / no mknod). **No claim of RTX 4080 performance is made.**

---

## 2. Web benchmark method

- Playwright-core drives headless Chromium at 1440×900 (deviceScaleFactor 1), loading the **production build** (`npm run build` + `npm run preview`) over `http://127.0.0.1:4173/`.
- Query: `?scenario=busy&autoplay=1&labels=0` (queue demo running, default Explore tab, labels off; 17 staff actors + initial guests). The script loads the page, removes the loading overlay, waits for ready, then runs `window.__OFFICE__.runBenchmark(seconds)`.
- `runBenchmark` records main-loop frame intervals for the requested duration (samples are limited on software rendering because each frame takes hundreds of ms), then times 12 synchronous renders with `gl.finish()`. It records renderer info, quality, draw calls, triangles, pixel ratio, load time and errors.
- Benchmark runs: Lite 1440×900 for 10 s; Balanced, High and Lite-1280×720 for 8 s. One run per configuration; small sample counts mean these are indicators, not statistically robust distributions.
- Under SwiftShader, antialiasing is disabled in Lite; the app auto-selects Lite when it detects a software renderer. Quality was forced with `setQuality` for comparisons.
- The follow-up separates the visual animation dt (0.1 s cap) from the simulation dt (1 s cap) so that low-fps/software runs advance the Shift clock and queue near wall time. This means the benchmark's 8–10 s window now includes more simulated guests/passes than the earlier baseline; draw calls, triangles and fps are not directly comparable to the prior numbers. The figures below are the final follow-up run.

### Results (software WebGL — not GPU results)

| Run | Quality | Viewport (CSS) | Internal pixel ratio | FPS | Avg frame | p95 frame | Avg sync-render | Draw calls | Triangles (incl. shadow pass) | Load to ready |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `web_swiftshader_lite_1440x900.json` | Lite | 1440×900 | 0.82 | **1.09** | 921.63 ms | 999.9 ms | 161.08 ms | 541 | 941,804 | 7.05 s |
| `web_swiftshader_balanced_1440x900.json` | Balanced | 1440×900 | 1.0 | **0.89** | 1128.51 ms | 1383.2 ms | 327.27 ms | 1055 | 1,848,234 | 8.96 s |
| `web_swiftshader_high_1440x900.json` | High | 1440×900 | 1.0 | **0.91** | 1097.57 ms | 1300.0 ms | 304.34 ms | 1055 | 1,848,234 | 7.38 s |
| `web_swiftshader_lite_1280x720.json` | Lite | 1280×720 | 0.82 | **1.62** | 616.64 ms | 633.3 ms | 109.73 ms | 547 | 943,488 | 6.70 s |

**Interpretation**
- These numbers describe CPU rasterisation via SwiftShader on 16 threads, not GPU throughput. ~1.1–1.6 fps at Lite and ~0.9 fps with shadows is expected for a ~0.9–1.8 M-triangle scene with hundreds of draw calls under software rendering. Frame time is 0.6–1.4 s; 12 synchronous renders take 0.11–0.33 s each. Sample counts are small (7–12 frames over 8–10 s); treat these as indicators only.
- The internal pixel ratio is 0.82 in Lite, so the actual backbuffer at 1440×900 is ≈1181×738; High/Balanced render at 1.0 (1440×900 pre-DPR cap) in this test.
- Shadows roughly double draw calls/triangles (Lite 542 → Balanced 1055; ~0.94M → ~1.85M tris) because the shadow pass is included in renderer.info. High and Balanced report similar draw counts because both enable a directional shadow map; map resolution/settings and the particular guests active at the sample time differ. Follow-up baselines include more simulated guests than the earlier run because the sim clock now tracks wall time more closely.
- Load-to-ready ~6.7–9.0 s on software WebGL with 39 MB of character GLBs + 19.9 MB environment (load-time variation includes browser/software scheduling noise); under a hardware GPU, decompression/upload and shader compilation are still expected to dominate local load time. No network throttling was applied.
- These results do **not** demonstrate the PRD target (60 fps at 1440p High on an RTX 4080). They establish that the application is fully runnable and testable in a CPU-only environment and provide reference configurations (draw calls, triangle counts) for optimizing on a real GPU.

---

## 3. Blender (Cycles CPU) rendering performance

- Engine: Cycles CPU, denoise on, 1600×900, 44–52 samples, AgX Medium High Contrast.
- Each populated render imports GLB characters (≈17 staff + 8 guests) and takes ~45 s of import/scene setup before rendering; this is included in wall time but not in Cycles render seconds.
- Final environment render set (10 images) — `renders/bench/blender_cpu_renders.jsonl`:

| View | Output | Samples | Populated | Wall time | Cycles time |
| --- | --- | --- | --- | --- | --- |
| Entrance hero | `renders/environment/01_entrance_hero_populated.png` | 52 | yes | 106 s | 56.1 s |
| Public left | `02_public_left_kiosks_consult.png` | 52 | no | 51 s | 49.7 s |
| Staff floor | `03_staff_floor_populated.png` | 48 | yes | 92 s | 42.3 s |
| Counter service | `04_counter_service_populated.png` | 48 | yes | 97 s | 45.4 s |
| Manager office | `05_manager_office.png` | 52 | no | 44 s | 42.5 s |
| Archive | `06_document_archive.png` | 52 | no | 45 s | 44.1 s |
| Cutaway floor plan | `07_cutaway_floorplan_populated.png` | 44 | yes | 75 s | 24.5 s |
| Exterior | `08_exterior_entrance.png` | 52 | no | 37 s | 35.5 s |
| Consultation | `09_consultation_tables.png` | 44 | no | 49 s | 47.7 s |
| Pantry | `10_staff_pantry.png` | 44 | no | 41 s | 40.1 s |

Other measured steps on this machine:

| Step | Wall time |
| --- | --- |
| Environment build + GLB export (`build_office.py`) | ≈35 s (build 5 s + export ≈28 s; cycles not involved) |
| Environment textures (`make_environment_textures.py`, signs) | seconds |
| Character textures (`make_character_textures.py`) | 18 s |
| Regenerate all 21 character GLBs with MPFB | 178 s (≈3 min total; 6–12 s each) |
| Character cards (21 × 420×600, Cycles CPU, 18 samples) + boards | ≈36 s + compose (<5 s) |
| Animation storyboard render (1800×1000, six characters, 24 samples) | part of 87 s character-evidence run |

- Blender was not able to use CUDA/OptiX here. On a host, `CYCLES_DEVICE=OPTIX` (or CUDA) makes `render_final_environment.py`, `render_character_cards.py` and `render_animation_storyboard.py` use GPU devices via `tools/blender/cycles_setup.py`; without devices it falls back to CPU and logs the available devices. A GPU host must re-run the timing table before comparing.
- EEVEE was not used for evidence: headless EEVEE requires a usable GPU context, which the sandbox lacks. Cycles CPU was reliable and deterministic.

---

## 4. Scene budget analysis (for optimization)

From renderer/stats and validator:

- **Environment GLB:** 19.91 MB, 18 mesh nodes, 107 materials, 42 images, 315 primitives/draws (validator), 395,872 triangles. High material/primitive count comes from per-zone materials and repeated props; joining has reduced nodes but materials still create many draw calls.
- **Characters:** 21 unique GLBs, 470,794 triangles total (staff 384,236, customers 86,558), 6 clips each, 53 bones. Clones share geometry/textures but each outfit/body remains ~12 skinned meshes. At queue peak the e2e run reached 24 active tickets plus 17 staff = up to 41 skinned characters; the 180 s check had 22 guest actors.
- **Rendering modes:** Lite ≈ 0.9M tris / ~530 calls; Balanced/High ≈ 1.76M tris / ~1027 calls with the shadow pass; High uses a 2048² shadow map with soft PCF, Balanced 1024², Lite none. Auto-detect switches software renderers to Lite.
- **Load:** ~39 MB character GLBs + 19.9 MB office GLB + JS ~974 kB pre-gzip (~290 kB gzip). First-load decode of 21 skeleton/animation sets is the likely GPU-host cost; caching and reducing asset count would help future scenes.

**Optimization candidates (not yet measured on GPU):**
1. Merge character materials/textures into atlases and reduce skinned mesh count (LODs, fewer material slots, drop hidden body under clothes more aggressively or bake to one material).
2. Merge environment materials by zone and batch/instances repeated chairs, waiting seats, plants, desks; target fewer than ~150 draw calls for the static scene.
3. Use KTX2/Basis texture compression and reduce unnecessary 1024 px maps; compress animation tracks and deduplicate clips.
4. Add LODs for characters/guests beyond a distance; hide actors outside the current view/room; reduce actor count in Lite mode.
5. Shadow tuning: cascade limits, static shadow map, or baked contact shadows; disable shadows in Lite; evaluate cost on real GPU.
6. Load assets after first paint/progressive (defer guests until needed; use a smaller staff set until ready).
7. Evaluate WebGPU renderer after a stable GPU baseline.

---

## 5. Host RTX 4080 validation procedure (open item)

Run on the host with GPU device access (not the sandbox). The workstation reported the RTX 4080 at PCI `01:00.0`.

1. **Check GPU visibility**
   ```bash
   nvidia-smi
   ls -l /dev/nvidia* /dev/dri
   nvidia-settings -q GPUProduct 2>/dev/null || true
   ```
2. **Browser accelerator check**
   - Confirm hardware acceleration in the browser you will use (chrome://gpu should show WebGL2 hardware-accelerated; headless shell may use SwiftShader).
   - Build and serve the app on the host:
     ```bash
     cd app
     npm run build
     npm run preview    # http://127.0.0.1:4173/
     ```
3. **Web benchmark (GPU)**
   - If headless reports SwiftShader, run headed under an X/Wayland session or Xvfb:
     ```bash
     cd app
     # Headless attempt first:
     USE_GPU=1 node scripts/benchmark.mjs ../renders/bench/web_rtx4080_high_1440x900.json '?scenario=busy&autoplay=1&labels=0' 30
     # If the renderer string still says SwiftShader, use a display (HEADED=1) or adjust Chrome flags:
     HEADED=1 USE_GPU=1 node scripts/benchmark.mjs ../renders/bench/web_rtx4080_high_1440x900.json '?scenario=busy&autoplay=1&labels=0' 30
     HEADED=1 USE_GPU=1 QUALITY=balanced node scripts/benchmark.mjs ../renders/bench/web_rtx4080_balanced_1440x900.json '?scenario=busy&autoplay=1&labels=0' 30
     HEADED=1 USE_GPU=1 QUALITY=lite node scripts/benchmark.mjs ../renders/bench/web_rtx4080_lite_1440x900.json '?scenario=busy&autoplay=1&labels=0' 30
     ```
   - The JSON records the renderer string, `quality`, draw calls, triangles, fps/frame stats, sync-render times, load time and errors. **Verify it names the NVIDIA GPU and not SwiftShader.**
   - Also run a populated stress case (e.g., `SETTLE_SIM=60` or `SETTLE_SIM=120`) and manually exercise all camera presets; check at 1440×900 and 100% DPR, and if deployed, 4K/125% scaling.
4. **Blender GPU render timing (optional)**
   ```bash
   export BLENDER_USER_RESOURCES=/path/to/blender-profile-with-mpfb
   CYCLES_DEVICE=OPTIX blender -b --python tools/blender/render_final_environment.py -- entrance renders/environment_rtx/01_entrance_hero_gpu.png 128 1
   ```
   Inspect the log for `CYCLES_CONFIG device OPTIX` and `CYCLES_DEVICES` entries, and for the rendered GPU device name. Use `CUDA` if OptiX is unavailable. Compare against §3.
5. **Record and decide**
   - Save output JSONs and logs under `renders/bench/`.
   - Measure against the PRD target: **60 fps at 1440×900 High with the busy queue and up to ~25 guests**, and acceptable interactive fps in Balanced/Lite if High misses.
   - If the target is not met, profile (Chrome performance/tracing, renderer.info) before optimizing, following §4.
   - Update this document, `PROGRESS.md`, `PRD.md` NFR-02 status and `HANDOVER.md`; do not leave software numbers presented as GPU results.

---

## 6. Verification commands used

```bash
cd app
npx tsc --noEmit
npm test
npm run build
node scripts/validate_assets.mjs
node scripts/e2e_check.mjs        # requires the server on 127.0.0.1:4173
node scripts/ui_check.mjs
node scripts/onboarding_check.mjs
node scripts/shift_check.mjs
node scripts/shift_tabs_check.mjs
node scripts/shift_records_check.mjs
node scripts/benchmark.mjs <out.json> '?scenario=busy&autoplay=1&labels=0' <seconds>
```

Software-baseline caveat: all browser runs in this report used headless Chromium with SwiftShader software WebGL; all Blender renders used Cycles CPU. This was caused by sandbox device isolation, not by choices in the app or asset pipeline.
