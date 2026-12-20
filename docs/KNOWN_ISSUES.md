# Known Issues — stylized remaster foundation

Status date: 2026-12-20. Severity is relative to this prototype/handover, not production risk.

## Critical / blocking verification

1. **Real GPU validation is BLOCKED.** The sandbox exposes no `/dev/nvidia*` or `/dev/dri`; all browser benchmark numbers are SwiftShader software rendering. We do not know GTX 1050, RTX 4080, mobile GPU or real battery/thermal behaviour. Follow `docs/BENCHMARK.md` §7 before making performance claims.

## High priority visual/performance issues

2. **HIGH is cleaner but flatter than the original.** The stylized pass improves readability, but the office currently lacks the richer atmospheric depth a final premium art pass should have. There is no tuned bounce/GI substitute, no lightmap and no post-process grading.
3. **Decoded texture memory is still high.** Even after runtime sharing, the live scene estimate is ≈219 MB uncompressed RGBA+mip textures. Self-contained GLBs still duplicate character texture payloads on disk. KTX2/Basis, atlasing, ORM/channel packing and stricter resolution budgets are the correct next optimizations.
4. **Top-down shadows are broad/soft.** HIGH uses a 1024 px sun shadow map over a large office. This is an intentional cost reduction from the original, but a final art pass may need cascade-like fitting, tighter shadow-camera bounds or baked static AO.
5. **No true post-processing or outline pipeline.** MSAA is fixed at WebGL context creation, and there is no bloom/SSAO/color-grade pass. Any added pass must be quality-gated and measured.
6. **Simplification artifacts remain visible in close-up.** Hair, garment edges and small attachments can look coarser after conservative mesh simplification. They are acceptable at current gameplay distances but are not final close-up/cinematic quality.

## Medium priority existing/real-time issues

7. **Character fidelity remains prototype quality.** Generic MPFB-based faces, limited facial expression, no blinking/lip-sync, simple hair caps/cards, occasional garment intersections and foot slide remain. This predates the remaster but is now more visible because the stylized image is cleaner.
8. **Runtime material sharing is conservative.** 215 character materials reduce to 96, but unique badge/name materials and small parameter differences prevent further sharing. A texture/material atlas or generated variant system can improve this.
9. **Baked AO is not truly implemented as lightmaps.** The current look uses material/shading adjustments and blob/contact shadows. Proper AO requires UV/lightmap or texture-atlas work in the Blender pipeline.
10. **LOW sacrifices contact depth.** Real sun shadows are off and actors rely on blob shadows; animation updates every second frame. This is correct for mobile cost control but should be tuned visually on real devices.
11. **Animation stride can appear steppy under very low fps.** LOW uses stride 2. It is phased across actors, but software-rendered captures still expose stepping.
12. **Queue/actor divergence at high speed or slow rendering.** Simulation time is correct while walking visuals can lag. Existing limitation; more obvious when SwiftShader fps is low.
13. **Self-contained GLBs trade disk simplicity for transfer duplication.** Runtime sharing fixes GPU/object duplication but not network payload duplication. Asset packaging/atlasing or external shared textures would be needed for further transfer savings.

## Measurement caveats

14. **JS heap improvement is modest.** Forced-GC heap is only ≈6–8% lower. The large win is renderer object/VRAM-estimate reduction, not browser JS heap.
15. **Memory estimates are approximations.** `estimatedTextureBytes` assumes RGBA8 plus a 4/3 mip chain and does not include driver compression, render targets, shadow maps or browser compositor surfaces.
16. **Benchmark frame counts are small on software rendering.** Especially baseline HIGH and ULTRA. Ratios are controlled directional evidence, not absolute hardware predictions.
17. **First-load network time is not measured.** The benchmark is localhost. GLB payload reduction is known (57.31→15.15 MB), but real network/cache behaviour requires deployment testing.

## Compatibility and pipeline risks

**Positive dependency note:** after replacing the experimental gltf-transform CLI dependency chain with the programmatic SDK, `npm audit` currently reports zero vulnerabilities.


18. **Meshopt/WebP require modern browser support.** Current target browsers support them, but ancient embedded WebViews may not. If low-end Android WebView support becomes a requirement, test explicitly and consider uncompressed fallback assets.
19. **glTF validator reports 141 benign warnings.** They are all `NODE_SKINNED_MESH_LOCAL_TRANSFORMS` style warnings from skinned-node structure; validator errors are zero. Do not silently accept new warning categories.
20. **`.blend1` backup files make the source tree heavy.** They preserve recovery history but are not runtime assets. Decide whether to keep, compress or exclude them before public distribution.
21. **No automated visual regression.** Images were manually inspected. Codex Cloud should add threshold-based screenshot comparison only after GPU rendering is stable; SwiftShader noise makes naive pixel diffs brittle.

## Gameplay/product limitations unaffected by the remaster

22. The queue categories, timings, difficulty/energy rules and layout data remain synthetic placeholders.
23. The Shift game remains a two-minute preview with local records, no campaign/save system and no authoritative business logic.
24. No accessibility audit, Firefox/Safari pass, mobile touch pass or CI GPU runner has been completed.
