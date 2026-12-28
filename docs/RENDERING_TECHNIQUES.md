# Rendering Techniques — how the approved look is produced

**Scope.** This is a code-referenced reading guide to the renderer that currently ships on `master`
(build `51fe031`, served at both public URLs) and on the working branch. It explains *how* the
look is produced. Sections 1–15 describe the December 23 baseline. Section 16 records the December 29 changes.

**Rule of thumb for future work.** The visual result is approved. Treat the items in §13 as
fixed unless a measurable defect is proven with a real-GPU screenshot. `docs/GRAPHICS_ARCHITECTURE.md`
remains the architecture contract; this page is the "what makes it look like that" map.

## 1. One frame, in order

`app/src/main.ts` owns the loop → `OfficeScene.render()` draws.

1. `MobileFramePacer.shouldRender()` decides whether this RAF tick is drawn (`main.ts:3744`, `OfficeScene.ts:512`).
2. `scene.update(dt)` moves actors/camera; `scene.noteFrameTime()` feeds the adaptive controller (`OfficeScene.ts:517`).
3. `renderer.render(scene, camera)` with the shadow map refreshed only when the preset stride allows (`OfficeScene.ts:866`).
4. `window.__OFFICE__.getStats()` stays the only supported way to read renderer numbers (`OfficeScene.ts:959`).

## 2. Renderer and colour management — `OfficeScene.ts:152-176`

| Setting | Value | Why it matters |
| --- | --- | --- |
| Context | `THREE.WebGLRenderer`, WebGL 2 when available | No WebGPU path to maintain |
| `antialias` | `!gpu.software` | MSAA cannot be toggled after context creation; mobile tiers also drop it at DPR ≥ 2 (`deviceProfile.ts`) |
| `powerPreference` | `high-performance` | Picks the discrete GPU on hybrid laptops |
| `outputColorSpace` | `THREE.SRGBColorSpace` | Textures and UI stay in the same space as the CSS palette |
| Tone mapping | `THREE.AgXToneMapping` | Soft highlight roll-off; keeps cream `#f7f1e4` and navy `#10243e` from clipping |
| `toneMappingExposure` | per preset: 1.08 / 1.04 / 1.0 / 1.0 | The lowest preset is exposed up because it loses fill lights |
| Cleanup | glass → `transparent`, `depthWrite:false`, `DoubleSide` | Glazing stays readable in cutaway |

## 3. Sky and image-based light — `OfficeScene.ts:223-256`

- Background is a **procedural canvas gradient** turned into an equirectangular texture
  (`CanvasTexture` + `EquirectangularReflectionMapping`) — no HDRI file ships.
- Image-based lighting comes from **PMREM over `RoomEnvironment`** (sigma `0.045`), i.e. a tiny
  neutral studio probe instead of a captured room. That is what gives metal and glass a soft,
  believable response without matching the real office.
- `scene.environmentIntensity` is a preset value (0.18 → 0.34), so IBL strength is a quality knob.

## 4. Light rig — `OfficeScene.ts:257-295`

Three layers, deliberately cheap:

1. **Hemisphere** `0xdcecff` / `0x6d6252` — cool sky, warm floor bounce. Intensity 0.18–0.28.
2. **One shadowed sun** `DirectionalLight(0xfff0d8)`, position `(-13, 16.5, 22)`, target
   `(0, 0, 0.6)`, ortho frustum ±19, `near 1`, `far 70`, `bias -0.00035`, `normalBias 0.03`,
   `radius 2.5`. One shadow caster is the whole reason shadow cost stays flat.
3. **Ten `RectAreaLight` ceiling fixtures** mirroring the Blender area-light rig
   (`publicCenter`, `publicLeft`, `publicRight`, `counters`, `staffCenter`, `staffLeftWing`,
   `staffRightWing`, `pantry`, `manager`, `archive`).

`updateRectLightBudget()` (`OfficeScene.ts:426`) keeps a **priority list** and shows only the
first *N* fixtures: `counters → publicCenter → staffCenter → publicLeft → publicRight → pantry →
staffLeftWing → staffRightWing → manager → archive`. Counter readability always wins; rear-office
fills are dropped first. Budgets: LOW 0, MEDIUM 3, HIGH 6, ULTRA 10.

## 5. Shadows — `OfficeScene.ts:435-487`, `866`

- `renderer.shadowMap.autoUpdate = false` with explicit `needsUpdate` — otherwise Three's default
  re-renders the shadow map every frame and the preset stride would be meaningless.
- `shadowMode`: `off` / `basic` (`PCFShadowMap`) / `soft` (`PCFSoftShadowMap`).
- `shadowMapSize`: 0 / 512 / 1024 / 2048; `shadowUpdateStride`: 0 / 2 / 1 / 1.
- `environmentShadowCasters`: `none` → no scene caster; `key-props` → only
  `/Public_Counters|Public_Waiting|Public_Consult|Public_Kiosks|Staff_Pods/` cast; `full` → every
  non-ceiling, non-glass, non-exterior, non-floor mesh casts.
- `castShadow` is re-derived from `mesh.userData.baseCastShadow` so changes are reversible.

## 6. The stylized shading patch — `stylizedMaterials.ts`

This is the single most important piece of the approved look: it **keeps Three's standard PBR
pipeline intact** and only reshapes the accumulated diffuse term. `onBeforeCompile` injects a
block immediately before

```glsl
vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
```

and does exactly four things:

1. **Soft banding.** `stylizedBand = floor(luma * bands) / bands`, then
   `totalDiffuse *= mix(1.0, min(band / luma, 1.28), bandMix)`. The `smoothstep(0.025, 0.18, luma)`
   gate keeps dark pixels from being quantised into visible steps, and the `1.28` clamp stops
   banding from blowing out highlights.
2. **Saturation lift.** `totalDiffuse = mix(gray, totalDiffuse, uStylizedSaturation)` (1.04–1.10).
3. **Cool rim.** `pow(1.0 - N·V, 2.35) * uStylizedRimStrength` added in a fixed light-blue
   `(0.58, 0.74, 1.0)` — a silhouette cue, not a physical effect.
4. **Uniforms only.** Preset changes write to `uStylizedBandMix/Bands/RimStrength/Saturation`
   (`updateUniforms`) instead of recompiling. One `customProgramCacheKey` means every patched
   material shares one program.

Guard rails: only `MeshStandardMaterial`; skipped for `glass*` named materials and any
`transmission > 0` (physical glass keeps its own shading); textures, alpha, skinning and emissive
are untouched.

## 7. Material normalisation on load — `OfficeScene.ts:564-611`

- Glass: `transparent`, `depthWrite=false`, `DoubleSide`, `envMapIntensity 1.25`,
  `roughness ≤ 0.3`.
- Opaque: texture `anisotropy` 8 at load (presets then set 1/2/4/8), `envMapIntensity 0.9`.
- Leaves `leaf_*`, `ext_leaf*`, `ext_hedge*` forced `DoubleSide` (thin cards).
- Signage `sig_*` emissive capped at `0.65` — legible without bloom.
- `emit_cool` 1.25, `emit_warm`/`emit_soft` 1.0.
- Stylization pass then clamps `roughness` into `[roughnessMin, roughnessMax]`, `metalness ≤ 0.08`
  and scales `envMapIntensity` by `materialEnvironmentScale`.

## 8. Contact shadows — `BlobShadowSystem.ts`

One `InstancedMesh` (capacity 72) of an alpha plane with `depthWrite:false`, `polygonOffset`,
`toneMapped:false`, opacity per preset (0.66 / 0.44 / 0.32 / 0.25). Sixty actors cost one draw
call. `frustumCulled = false` because the instance bounds move every frame.

## 9. Assets and runtime sharing

- All GLBs are **meshopt + WebP**; every loader calls `loader.setMeshoptDecoder(MeshoptDecoder)`
  (`OfficeScene.ts:558`). `scripts/optimize_gltf_assets.mjs` refuses to overwrite a file if clips,
  channels, node order or validator status regress.
- Character textures/materials are shared at runtime by fingerprint
  (`CharacterLibrary.ts:57,113`): one `THREE.Texture` per named asset, one material per full
  material fingerprint; **unnamed textures are never deduplicated**.
- Environment is one joined GLB with `OFC_*` nodes; `OFC_Arch_Ceiling` hides for cutaway, glass
  materials stay alpha-blended, `prepareSignCutaway()` handles the hanging signage.

## 10. Quality presets are real renderer states — `quality.ts:38-155`

| Preset | Pixel ratio | Adaptive | Shadow | Shadow px | Rect lights | Env casters | Band mix / bands | Rim | Sat | Exposure |
| --- | --- | --- | --- | ---: | ---: | --- | --- | ---: | ---: | ---: |
| `low` (`lite`) | 0.5–0.75 | yes | off | 0 | 0 | none | 0.42 / 3 | 0.08 | 1.10 | 1.08 |
| `medium` (`balanced`) | 0.65–1.0 | yes | basic | 512 | 3 | key-props | 0.32 / 3 | 0.105 | 1.08 | 1.04 |
| `high` | 0.75–1.35 | yes | soft | 1024 | 6 | full | 0.22 / 4 | 0.12 | 1.06 | 1.0 |
| `ultra` | 1.0–2.0 | no | soft | 2048 | 10 | full | 0.10 / 4 | 0.09 | 1.04 | 1.0 |

Also per preset: `targetFrameMs` 24 / 21 / 18.5 / 16.7, `hemisphereIntensity`, `sunIntensity`,
`environmentIntensity`, `materialEnvironmentScale`, `roughnessMin/Max`, `blobShadowOpacity`,
`animationStride` (2 / 1 / 1 / 1). `lite` and `balanced` are aliases only
(`normalizeQuality`, `quality.ts:157`).

## 11. Adaptive resolution and device tiers

`deviceProfile.ts` classifies the device as `software` / `budget-mobile` / `mobile` / `desktop`
from the GPU string, UA and touch signals, and picks the starting preset plus whether MSAA is on
(off for DPR ≥ 2 mobile to save TBDR bandwidth and heat).

`OfficeScene.noteFrameTime()` (`OfficeScene.ts:517`) runs an EMA (`0.9·old + 0.1·new`), and:

- recession step `×0.86` when too slow, recovery step `×1.08` when fast, at most once every 1200 ms;
- floor = `minPixelRatio / pixelCap` (`resolutionFloorScale`), so LOW can never fall below 0.5 device pixels;
- sustained overload for 6 s at the floor triggers **one** automatic downgrade (never below `low`,
  and never on software GL);
- `setQuality()` resets `resolutionScale` to 1 and reseeds the controller.

## 12. Frame pacing on mobile

`frameCap(mobile, quality, idle)` → 0 (uncapped) on desktop, otherwise 30 fps when idle or on
`low`, 60 fps otherwise. `MobileFramePacer` keeps fractional deadlines so 90/144 Hz displays do not
alias, and `resolutionAdjustment()` compares against `max(presetMs, 1000/cap)` rather than the
preset alone — that is why the mobile pacing change did not fight the adaptive controller.

## 13. Do not break (rendering contract)

- Preset ids/labels stay `low|medium|high|ultra` with `lite|balanced` aliasing.
- Shipping GLBs keep meshopt/WebP, six character clips, node order and validator-clean output.
- `AgXToneMapping` + sRGB + the four-term stylized patch are the look; changing any one of them
  changes the approved image.
- `shadowMap.autoUpdate = false` must stay, or the stride and the performance budget collapse.
- Glass/physical materials must keep bypassing the stylization patch.
- Any change here needs a real screenshot at HIGH and LOW plus `node scripts/quality_check.mjs`
  and `node scripts/validate_assets.mjs`.

## 14. Verification actually available on this machine

```bash
cd app
npm test                            # 129 unit tests / 22 files (checked 2026-12-23)
npm run build                       # tsc --noEmit + vite build
node scripts/quality_check.mjs      # real LOW/MEDIUM/HIGH/ULTRA renderer states + resource sharing
node scripts/validate_assets.mjs
node scripts/capture.mjs ../renders/web/shot.png '?autoplay=0' --view=counters --pause=1
```

## 15. Known gaps

- All browser measurements so far are SwiftShader (software WebGL): the sandbox has no
  `/dev/nvidia*` and no `/dev/dri`. Real RTX numbers still need a host run
  (`USE_GPU=1 node scripts/benchmark.mjs …`).
- No automated pixel-diff regression exists (see `docs/KNOWN_ISSUES.md` #21).
- `deviceProfile.ts` frame caps and the `MobileFramePacer` were added after
  `docs/GRAPHICS_ARCHITECTURE.md` was written, so that document does not yet describe them;
  this page does.

## 16. Office visual polish (2026-12-29)

- Daylight now falls from a steeper angle with a tighter shadow frustum and lower shadow intensity. All shadow-enabled presets use Three.js r187 PCF, with the filter radius tuned by preset. The warmer counter area fill and cooler staff-floor fill keep attention on the public desk. AgX and the procedural sky and room probe still provide the overall response.
- A 512×384 mask anchors contact darkening to the counter plinth, waiting seats, public kiosks and furniture. Its second channel gives the strip under the counter a warm localized bounce. The mask uses world coordinates on the public terrazzo and one texture lookup across all presets.
- Wood colour varies gently in world space to break up obvious texture repeats. Shared 128×128 material-space maps vary wood and terrazzo roughness on Medium, High and Ultra and add subtle normal detail on High and Ultra. Stylized uniforms are shared across the shader variants a material can use during quality changes.
- The three hanging public signs use their authored navy, gold and cream for consistent contrast. Slightly angled entrance and counter viewpoints expose the queue line. Ticket chips cap their projected size at 112 CSS pixels or 24% of viewport width, whichever is smaller.
- A seven-particle burst marks intentional file deliveries, guest routing and assistance. The mesh is depth-tested and contributes one draw while visible. The effect clears on queue reset and respects reduced motion, together with chip bobbing and pulsing.
