# Research Log — phase 0 stack and asset decisions

- **Date accessed:** 2026-12-19 (Asia/Kuching)
- **Scope:** official documentation, project repositories and asset pages used to choose and justify the Phase 0 stack and pipeline.
- **Caveat:** web pages change; links were checked on the date above. Statements about licensing are summaries of the cited pages and must be re-verified before distribution.

## 1. Questions investigated

1. What binary format and toolchain best carry a skinned, animated office cast from Blender to the browser?
2. Is Three.js WebGLRenderer or WebGPURenderer the better Phase 0 runtime, given an untestable GPU in this sandbox?
3. Should customer movement use a custom grid, three-pathfinding, or Recast Navigation JS?
4. Which character-base pipeline gives a rigged, clothed, diverse-enough office cast under a clean licence and reproducible local workflow?
5. What are the honest limits of those choices for the next phase?

---

## 2. glTF 2.0 and Blender export

**Source:** Khronos Group, *glTF 2.0 Specification* — <https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html>

**Findings used**
- glTF 2.0 is an open, royalty-free 3D asset delivery format from Khronos; the GLB container packs JSON, binary geometry buffers and embedded images together.
- The core supports the features we need: nodes/hierarchies, meshes/primitives, materials (metallic-roughness PBR), textures, skins and animation channels. Extensions exist for extra features, but we avoided custom extensions so the assets load with standard importer behavior.
- It is the common bridge format supported by Blender's exporter and Three.js's `GLTFLoader`.

**Source:** Blender Manual, *glTF 2.0* — <https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html>

**Findings used**
- The Blender glTF importer/exporter supports meshes, materials, textures, cameras, lights, skins, shape keys and animations, with export options to control what gets included. Our scripts use the Python API to export selected collections/objects, apply modifiers, pack images and keep actions as clips.
- Animation clips are exported as separate glTF animations; our pipeline names them `Idle`, `Walk`, `SitIdle`, `SitType`, `Talk`, `Serve` by exporting actions.
- Blender's importer creates armatures that may use quaternion rotation; scripts that re-import GLBs for renders must set the armature rotation mode carefully (learned during rendering, documented in `AGENTS.md`).

**Decision:** author and build everything in Blender, export `.glb` with embedded assets and no exotic extensions, and validate every file with the Khronos validator.

---

## 3. Three.js: WebGLRenderer vs WebGPURenderer

**Sources**
- Three.js docs, *WebGLRenderer* — <https://threejs.org/docs/#api/en/renderers/WebGLRenderer>
- Three.js docs, *WebGPURenderer* — <https://threejs.org/docs/#api/en/renderers/WebGPURenderer>
- Three.js docs, *GLTFLoader* — <https://threejs.org/docs/#api/en/loaders/GLTFLoader>
- Three.js docs, *AnimationMixer* — <https://threejs.org/docs/#api/en/animation/AnimationMixer>
- MDN, *WebGPU API* — <https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API>

**Findings used**
- Three.js provides a WebGL-backed renderer and a newer WebGPU renderer; the WebGPU path comes with its own material system (TSL/node materials) and a WebGL2 fallback. The WebGPU API is an emerging browser standard documented on MDN.
- The WebGL renderer, GLTF Loader and AnimationMixer are mature, documented components with the capabilities this project needs (skinned meshes, clip blending, PBR, PMREM environment lighting).
- WebGPU can unlock more modern GPU features, but its benefits and browser/driver maturity must be measured on target hardware; they are not automatic.

**Decision:** use `WebGLRenderer` (WebGL2) for Phase 0. Reasons:
- reliable compatibility across browsers and automated software-rendered tests;
- no GPU device is exposed in the build sandbox, so a WebGPU performance case could not be measured;
- established material/animation examples and smaller migration risk.
**Next step:** after RTX 4080 host validation, prototype a WebGPU branch behind a flag and compare at equal resolution/quality. WebGPU is a deferred option, not a current requirement.

---

## 4. Character foundations: MPFB / MakeHuman Community

**Sources**
- Blender Extensions, *MPFB* — <https://extensions.blender.org/add-ons/mpfb/> (version 2.0.18 at time of access)
- MakeHuman Community, *MakeHuman system assets* — <https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html>
- MakeHuman Community, *Asset packs index* — <https://static.makehumancommunity.org/assets/assetpacks/index.html>

**Findings used**
- MPFB is a free, open-source Blender character generator that builds complete humans (body, face, skin, eyes, hair, clothes, rig, weights) directly in Blender. The extension page describes it as parametric, not a catalogue of scanned photoreal humans, and notes that characters start from a common base mesh — matching our honest description of the cast as semi-realistic prototypes.
- The MPFB add-on is licensed **GPL-3.0-or-later**. Its extension page states: "The addon is GPL and the asset packs are CC0 or CC-BY, so what you make is yours, commercial work included."
- The *MakeHuman system assets* pack page lists its included assets (skins, eyes, hair, teeth, clothes, proxies etc.) with licence **CC0**. The packs index notes newer CC-BY-licensed material sections in 2026, so any future additions must be checked individually. Our Phase 0 pack listing showed CC0 for the assets used.
- The pack page lists an approximate **267 MB** asset pack size (our cached extraction is ~280 MB on disk). The pack is meant to be installed into MPFB's library.
- Because MPFB is a GPL tool, it is used as a local build tool, not redistributed as part of the app. Our generated character GLB assets are outputs; per the extension page, asset packs are CC0/CC-BY and outputs are the creator's. We still record provenance and make no claim of exclusivity over MPFB's base topology.

**Alternatives evaluated**

- **Quaternius modular character packs** — <https://quaternius.com/packs/ultimatemodularcharacters.html> and <https://quaternius.com/packs/ultimatemodularwomen.html>. Pages state **License CC0** and list models, animations and formats. These are appealing low-poly, stylized, game-ready modular kits. We chose MPFB for Phase 0 because the office brief calls for premium stylised realism with adult office attire and distinct staff; MPFB provided more realistic adult proportions, clothing (skirt suits, shirts, suits), hair and skin variety, and better badge/authored-uniform integration. Quaternius remains a viable, lighter option if a more stylized art direction is preferred later.
- **Blender Studio human base mesh** (Blender demo files, CC0) — high-quality sculpt bases but raw/unrigged/unclothed; would add substantial rig/clothing/hair work before Phase 0. Not chosen.
- **Online rigging/mocap services** — not selected: accounts/network dependence and licence/redistribution considerations would complicate an offline, reproducible Phase 0 repository.
- **Custom sculpted cast** — out of scope for Phase 0 time/quality budget. MPFB's limitation (one-parametric-family faces) is documented as a Phase 1 upgrade path.

**Decision:** MPFB base humans + CC0 system assets + original recoloured textures/badges/procedural animations. Document cast limitations honestly.

**Pipeline lessons from rebuilding the cast**
- MPFB hair meshes are fitted to distinct UV atlases. Our first recolour pass wrote several source atlases to the same output filename (`hair_black.png`), so short hairstyles sampled the wrong texture and appeared sparse/bald in renders. The fix generates a unique recoloured atlas per hair style and resolves it in `char_specs.py` via `HAIR_TEXTURES`. This is an implementation bug we found through actual rendered review, not a limitation of MPFB itself.
- MPFB CC0 casual T-shirt textures contain a stock chest graphic. A simple luminance-flattening recolor did not remove it (the front island was classified with the denim/trouser side of the UV sheet), and the two-tone female casual top was partly misclassified. Rather than ship the graphic, customers were switched to clean office-casual blazer/shirt outfits (`female_elegantsuit01`, `male_casualsuit03`) using our uniform textures; the T-shirt recolour experiments were removed from the generator and generated assets. Logo-free casual guest clothing is a Phase 1 asset task.
- A songkok accessory was trialled on one staff member. Fitting it from MPFB helper-geometry bounds made it float; anchoring it to the head bone fixed alignment but the cap still sat unnaturally with the stock hair, so it was removed from the Phase 0 roster. The option remains in the tooling for a future pass.
- These findings reinforce the MPFB page's own framing: it is a parametric creator starting from a shared base, not a catalogue of finished photoreal people.

---

## 5. Navigation options

**Sources**
- Recast Navigation JS (`recast-navigation-js`) — <https://github.com/isaac-mason/recast-navigation-js>
- three-pathfinding — <https://github.com/donmccurdy/three-pathfinding>

**Findings used**
- Recast Navigation is the widely used navmesh toolkit; recast-navigation-js exposes the Recast/Detour C++ algorithms through WebAssembly, with package/API support for loading/saving navmeshes and three.js helpers. It is suited to game characters and multi-agent movement over complex worlds.
- three-pathfinding is a JavaScript navigation-mesh pathfinding library for three.js, lightweight but with a different feature set (not a navmesh generator/crowd toolkit).
- For Phase 0, the customer paths live on one flat public floor with a handful of static obstacles. A custom deterministic grid gives us: exact control of public zone/doorway/porch boundaries, fast unit tests, zero extra downloads, and predictable paths for screenshots. It also keeps the queue prototype isolated from heavy navigation dependencies.
- Limitations of the custom approach: obstacle shapes must be maintained by hand; no multi-floor/sloped surfaces; no built-in crowd/local avoidance; staff/back-of-house navigation is absent.
- The 3D actors' real-time path movement is a smaller problem than future free-roaming control; Recast's worth increases when adding player movement, more agents, dynamic gates/doors, staff mobility and larger areas.

**Decision:** keep the custom NavGrid for Phase 0, and plan Recast Navigation JS as the Phase 1 upgrade after host validation and gameplay requirements. If only simple public-zone movement is needed, the custom grid remains cheaper.

---

## 6. Quick comparisons that shaped the UI

- The supplied `references/README.md` sets the visual direction: premium stylized realism, cream/navy interiors, natural daylight, modern Malaysian office identity. Our environment and UI follow that (navy glass console, cream/gold accents, Manrope type, original geometric motif).
- Reference concept boards were treated as inspiration only; they are not copied pixel-for-pixel and are not used as runtime textures.
- Our UI uses a right-hand glass console over the scene; camera presets are shifted left to account for its footprint. This decision is design practice, not sourced from a standard.

---

## 7. Licence details still to confirm before public distribution

1. Whether the name "PERKESO Keningau" and any official marks may be used in a public product; Phase 0 treats everything as a fictional prototype and displays disclaimers.
2. Exact licence of every MPFB asset pack item actually used (our system pack listing shows CC0, but the MakeHuman asset library also contains CC-BY materials introduced in 2026; check any future downloads individually).
3. Font licensing file for Manrope (SIL OFL 1.1) and redistribution documentation for bundled font files.
4. npm dependency licence inventory before shipping a distributable build (all current direct deps are MIT/Apache-style; verify transitive licences in a future audit). glTF Validator is used only at build time.
5. Public-release licence for our own generated art/code — no explicit project licence file has been selected in Phase 0.

See `docs/ASSET_LICENSES.md` and `THIRD_PARTY_NOTICES.md` for the working register.

---

## 8. Source access notes

- URLs above were opened/checked on 2026-12-19. Direct command-line requests to the Blender Extensions page returned HTTP 403 for one tool but the page was successfully retrieved through another HTTP client; the MakeHuman asset pages returned CC0 listings.
- Quaternius pack pages were fetched and displayed "License CC0".
- We did not run a WebGPU implementation benchmark; no performance or compatibility claim for WebGPU is made beyond its availability as a three.js renderer and browser API.
- We did not measure real PERKESO office procedures, dimensions, service times or organisational structure; nothing in this repository should be read as such.
