# Remaster implementation plan — stylized 3D optimization

**Goal.** Convert the existing WebGL2 renderer and GLB pipeline into a lighter stylized/mobile-game-oriented architecture while preserving the approved office, gameplay, characters, animations, audio and story; prepare evidence and handover for Codex Cloud.

**Baseline already captured on branch `remaster/stylized-3d-optimization` at commit `1586089` before rendering changes:**

- `npm test`: 6 files / 50 tests pass; `npm run build`: pass.
- SwiftShader populated-busy benchmark (`SETTLE_SIM=60`, 1440×900, 8 s): Lite 1.20 fps, 585 calls, 1,048,722 tris, 187.92 ms sync render; Balanced 0.92 fps, 1134 calls, 2,062,052 tris, 301.85 ms; High 0.84 fps, 1134 calls, 2,062,052 tris, 289.86 ms. Load ≈7.0 s.
- Browser heap after populated load: used 69.4 MB / total 135.0 MB (single high-quality run, SwiftShader).
- Before screenshots: `docs/visual-reference/before_entrance_high.png`, `before_counters_high.png`, `before_top_high.png`.

## Numbered plan with acceptance checks

1. **GLB optimization experiment and reproducible asset script.** Add pinned dev tooling (`@gltf-transform/cli`, `meshoptimizer`, `sharp`) and a repo script that optimizes copies first: meshopt compression, quantization where safe, texture resize/WebP, dedup/prune/weld, cautious environment simplification/joining. Acceptance: optimized GLBs validate with zero errors, file size and triangle/draw-call statistics are recorded, and the app loads them without console errors.
2. **Quality preset architecture.** Replace the three cosmetic modes with canonical `low`, `medium`, `high`, `ultra` presets while accepting legacy aliases `lite`/`balanced`. Each preset must control real parameters: pixel-ratio bounds/adaptive resolution, shadow mode/resolution/type, RectAreaLight budget, anisotropy, stylized-shader strength, blob-shadow strength, and animation update stride. Acceptance: TypeScript passes and a browser check proves each preset changes `scene.getStats()`/renderer state, not only labels.
3. **Stylized semi-realistic material model.** Apply a centralized stylized material transform for environment and characters: controlled roughness/metalness, saturated warm/cool colour balance, subtle stepped diffuse response and rim lift through `onBeforeCompile`, while retaining existing textures/materials and glass/emissive handling. Acceptance: before/after screenshots remain readable, signs/glass/hair are not broken, and no shader compile errors appear in browser checks.
4. **Lighting/shadow/adaptive-resolution runtime optimization.** Reduce real-time RectAreaLights by preset, tune one directional shadow, keep blob shadows as the low-end contact-shadow fallback, and implement frame-time-driven adaptive resolution within preset bounds. Acceptance: benchmark JSON shows lower draw calls/frame cost and records effective pixel ratio/adaptive scale; views still render correctly.
5. **Instancing and skeletal-animation efficiency.** Replace per-actor blob-shadow planes with one dynamic `InstancedMesh`, preserve all six clips and crossfades, and use quality-dependent animation strides only where visual smoothness remains acceptable. Acceptance: actor counts/positions/clips still pass e2e checks; renderer uses fewer draw calls at the same workload.
6. **Regression verification.** Run unit tests, typecheck/build, asset validator, UI/onboarding/Shift/records/playthrough/mood-chip/e2e browser checks; update checks only where the intentional preset rename requires it. Acceptance: all applicable checks pass or any blocker is documented with exact output.
7. **After benchmarks and visual comparison.** Re-run the same populated 1440×900 benchmark for low/medium/high/ultra and capture matching after screenshots. Acceptance: `renders/bench/remaster/after_*.json` exists, no results are fabricated, comparison tables include fps, 1%-low proxy, frame time, load, memory, draw calls, triangles and visual notes.
8. **Codex Cloud handover and publication.** Create/update `AGENTS.md`, `HANDOVER.md`, `GRAPHICS_ARCHITECTURE.md`, `ASSET_INVENTORY.md`, `BENCHMARK.md`, `ART_DIRECTION.md`, `KNOWN_ISSUES.md`, plus `PROGRESS.md`; document exact files for Codex to modify. Commit all work and push only this branch to GitHub. Acceptance: branch/remote/commit hash are confirmed and final report lists measured improvements, weaknesses and next steps.

## Critique pass (reviewer notes)

- **Missing step risk:** renderer antialiasing is fixed at WebGL context creation; quality changes cannot truly toggle MSAA without recreating the renderer. The plan must not claim runtime MSAA switching; document it and use resolution/shadow/lighting/material budgets instead.
- **Unchecked assumption:** meshopt simplification may damage skinned meshes or animation attributes. Therefore step 1 requires copy-first validation and visual/browser loading before replacing canonical GLBs; if skinned simplification fails, keep character geometry unchanged and rely on compression/runtime/instancing gains.
- **Simpler path:** environment material atlasing is potentially complex because materials use different UVs/textures. Prioritize meshopt/texture compression and runtime draw-call reductions first; only use joining/instancing where the tool produces valid output without layout changes.
- **Compatibility risk:** existing scripts use `lite` and `balanced`. Preserve aliases in code and update only UI/check expectations that intentionally move to the new four presets.
- **Evidence risk:** SwiftShader results do not represent RTX/mobile GPUs. Final documentation must label them as software-rasterizer comparisons and mark hardware validation BLOCKED unless real GPU access becomes available.

## Revision after checking assumptions

The plan above already incorporates the critique: copy-first asset validation, alias compatibility, no runtime MSAA claim, and honest BLOCKED hardware labelling. Execution begins with step 1.
