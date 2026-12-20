# Graphics Architecture — stylized 3D remaster

**Scope.** This document describes the rendering architecture on branch `remaster/stylized-3d-optimization`. The conversion keeps the existing Three.js/WebGL game, office layout, queue simulation, characters, audio hooks and animations. It is an optimization and stylization foundation, not a final art pass.

## 1. Runtime stack

- **Engine:** Three.js `WebGLRenderer` in `app/src/scene/OfficeScene.ts`.
- **Graphics API:** WebGL 2 when available; WebGPU is not required.
- **Scene input:** one joined environment GLB plus 21 skinned character GLBs.
- **UI/game ownership:** `app/src/main.ts` owns DOM, game state and the render loop; `OfficeScene` owns camera, renderer, lights and materials; `CustomerSystem`/`StaffSystem` own actor placement and animation state.
- **Debug/measurement API:** `window.__OFFICE__.getStats()` and `runBenchmark()` expose draw calls, triangles, renderer texture/geometry counts, estimated decoded memory, quality state and GPU renderer string.

## 2. Quality architecture

The four user-visible presets are real renderer states in `app/src/scene/quality.ts`, not labels. Legacy values `lite` and `balanced` are normalized to `low` and `medium` for older scripts/bookmarks.

| Preset | Intended hardware | Pixel ratio cap | Adaptive resolution | Sun shadow | RectAreaLight budget | Env casters | Animation update | Stylized band mix |
| --- | --- | ---: | --- | --- | ---: | --- | --- | ---: |
| LOW | mobile/integrated | 0.75 | yes, floor 0.50 | off | 0 | none | every 2nd frame | 0.42 |
| MEDIUM | GTX 1050 laptop | 1.00 | yes, floor 0.65 | 512 px PCF, stride 2 | 3 | key props | every frame | 0.32 |
| HIGH | modern desktop | 1.35 | yes, floor 0.75 | 1024 px PCF soft | 6 | full | every frame | 0.22 |
| ULTRA | RTX desktop | 2.00 | no | 2048 px PCF soft | 10 | full | every frame | 0.10 |

Additional per-preset controls: hemisphere/sun/environment intensity, material environment scale, texture anisotropy cap, exposure, saturation, rim strength, roughness range and blob-shadow opacity.

`app/scripts/quality_check.mjs` verifies these states in a browser and fails if the selector, alias mapping, light budget, shadow state, pixel cap, animation stride or runtime resource sharing regresses.

## 3. Shading model

`app/src/scene/stylizedMaterials.ts` patches existing `MeshStandardMaterial` shaders instead of replacing them. This preserves skinning, alpha clipping, texture slots, emissive signage and Three.js light integration.

The fragment edit is intentionally small:

1. accumulate normal Three.js diffuse/specular/emissive lighting;
2. measure diffuse luminance and apply a soft stepped/banded scale (`stylizedBands`, `stylizedBandMix`);
3. apply a modest saturation lift (`stylizedSaturation`);
4. add a restrained cool rim proportional to view angle (`stylizedRimStrength`).

This is a semi-realistic mobile-game look: cleaner value grouping and silhouettes without collapsing into a flat unlit toon shader. There is currently **no outline pass, SSAO pass, bloom pass or post-processing chain**. The base WebGL context is created with MSAA only when the startup preset has shadows enabled; because WebGL context attributes cannot be changed after creation, runtime preset changes do not toggle the context-level MSAA allocation. Adaptive quality instead controls pixel ratio, shadows, lights and materials.

## 4. Lighting and shadows

- One directional sun supplies the main shadowed key light.
- A hemisphere light supplies stable base fill.
- Ten `RectAreaLight` fixtures represent ceiling/service lighting, but quality presets activate only a priority subset. Counter/service readability is first; rear-office fills are first to be dropped.
- Real shadow casting is quality-scaled:
  - LOW: shadow maps off; all actor grounding comes from blob shadows.
  - MEDIUM: only key public/workstation environment groups cast; shadow map updates every other frame.
  - HIGH/ULTRA: full environment casters and soft PCF.
- `app/src/scene/BlobShadowSystem.ts` draws all actor contact blobs as **one dynamic `InstancedMesh`** instead of one transparent plane per actor. It preserves visual grounding when real shadow maps are reduced or disabled.

## 5. Asset pipeline

Canonical runtime assets live in `assets/gltf/` and are copied unchanged into `app/dist` by the Vite build. `app/scripts/optimize_gltf_assets.mjs` performs a copy-first programmatic gltf-transform SDK optimization pass:

- meshopt geometry compression (`EXT_meshopt_compression`);
- quantization/welding/pruning through the programmatic gltf-transform SDK;
- conservative simplification at ratio `0.5`, error `0.002` for both environment and characters;
- WebP texture compression with a 1024 px cap;
- animation resampling while preserving all six clip names and all animation channels;
- validator failure aborts the replacement;
- node count/order, character clip names/channel counts and non-increasing triangle/size invariants are asserted before replacing a file.

The runtime loaders in `OfficeScene.ts` and `CharacterLibrary.ts` install `MeshoptDecoder`. Assets remain self-contained GLBs so they can still be inspected or replaced individually.

## 6. Runtime resource sharing

Character GLBs intentionally repeat common embedded texture variants on disk (skin, hair, suit, eyes). At runtime `shareCharacterResources()` in `app/src/scene/CharacterLibrary.ts` fingerprints named textures by name, dimensions, color space, wrap/flip/channel/repeat/offset/rotation, then rewrites material texture slots to canonical shared `THREE.Texture` objects. It then fingerprints complete materials and shares exact matches.

Current measured sharing after loading all 21 prototypes:

- character texture objects: **143 → 43**;
- character material instances: **215 → 96**.

Unnamed textures are deliberately never deduplicated. Materials with unique badge/name values remain unique.

## 7. Animation and culling

- Six clips are preserved per character: `Idle`, `Walk`, `SitIdle`, `SitType`, `Talk`, `Serve`.
- `SkeletonUtils.clone` creates independent skeletons/mixers while sharing geometry/textures.
- LOW updates actor mixers every second rendered frame; MEDIUM/HIGH/ULTRA update every frame. Phases are staggered in `CharacterAnimator` so actors do not all advance in lockstep.
- Skinned meshes are frustum-culled using a conservative radius because clips are in-place and locomotion is applied to the actor container. Non-skinned attachments remain non-culled.
- The simulation clock is independent from visual animation; under software rendering actors can visually lag behind a fast simulation even when game timing remains correct.

## 8. Memory measurement

`OfficeScene.getStats()` estimates decoded memory by walking live geometries and textures:

- geometry bytes: typed-array byte length for attributes/index;
- texture bytes: `width × height × 4 × 4/3` when mipmaps are enabled.

This is an approximation, not a driver-level VRAM measurement. Browser memory in `docs/BENCHMARK.md` uses the more stable CDP `HeapProfiler` value after forced GC; `performance.memory()` alone is noisy under SwiftShader.

## 9. Exact extension points for Codex Cloud

| Goal | Primary files |
| --- | --- |
| Tune presets/hardware targets | `app/src/scene/quality.ts`, `app/scripts/quality_check.mjs` |
| Improve stylized shading/rim/banding | `app/src/scene/stylizedMaterials.ts` |
| Rework lighting/shadow quality | `app/src/scene/OfficeScene.ts` (`createLights`, `applyQualitySettings`, `applyEnvironmentShadowMode`) |
| Improve actor materials/resource sharing | `app/src/scene/CharacterLibrary.ts` (`preparePrototype`, `shareCharacterResources`) |
| Add true instancing/atlases/LOD assets | `tools/blender/office_*.py`, `tools/blender/character_lib.py`, `app/scripts/optimize_gltf_assets.mjs` |
| Add baked AO/lightmaps | texture generation in `tools/textures/`, UV/export work in `tools/blender/`, material loading in `OfficeScene.ts` |
| Change character silhouettes/animation | `tools/blender/char_specs.py`, `character_lib.py`, `char_animations.py`; then regenerate/validate GLBs |
| Benchmark or add memory probes | `app/src/main.ts` (`runBenchmark`, debug API), `app/scripts/benchmark.mjs` |

## 10. Hard constraints

- Do not replace the cast with primitive humanoids.
- Do not remove clips, audio hooks, gameplay systems or approved layout elements.
- Do not copy proprietary Mobile Legends assets. Use it only as a reference for readability, efficient shading and stable performance.
- Prefer shared materials/textures/atlases over duplicated unique materials.
- Validate visually after every art or shader change; shader compilation can succeed while producing flat or wrong lighting.
