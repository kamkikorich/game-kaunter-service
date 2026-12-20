# Asset Inventory — stylized remaster

Generated from `docs/data/optimized_asset_stats.json` on the remaster branch. Sizes/triangles are static file contents, not per-frame camera-rendered counts.

## 1. Canonical runtime assets

- Environment GLB: `assets/gltf/environment/perkeso_keningau_office.glb`
- Character GLBs: `assets/gltf/characters/*.glb` (17 staff + 4 customers)
- All runtime GLBs are local, meshopt-compressed, WebP-textured and copied into `app/dist/assets/gltf/` by the Vite build.
- The environment has 18 top-level exported nodes, including `OFC_Arch_Ceiling` for cutaway control.
- Each character preserves the 53-bone `game_engine` rig and six clips: `Idle`, `Walk`, `SitIdle`, `SitType`, `Talk`, `Serve`.

## 2. Optimization totals

| Metric | Before | After | Change |
| --- | ---: | ---: | ---: |
| Files | 22 | 22 | same |
| Payload | 57.31 MB | 15.15 MB | **−73.6%** |
| Static triangles | 866,666 | 483,269 | **−44.2%** |
| Validator errors | 0 | 0 | none |
| Validator warnings | — | 141 | benign skinned-node transform warnings |

## 3. Per-file inventory

| File | Kind | Size before → after | Triangles before → after | Primitives before → after | Materials after | Images after | Clips after |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `assets/gltf/environment/perkeso_keningau_office.glb` | Environment | 18.98 → 2.96 MB | 395,872 → 231,587 | 315 → 105 | 55 | 45 | — |
| `assets/gltf/characters/customer_man_a.glb` | Character | 1.63 → 0.49 MB | 21,764 → 11,637 | 7 → 7 | 7 | 6 | 6 |
| `assets/gltf/characters/customer_man_b.glb` | Character | 1.56 → 0.48 MB | 20,342 → 10,536 | 7 → 7 | 7 | 6 | 6 |
| `assets/gltf/characters/customer_woman_a.glb` | Character | 1.82 → 0.57 MB | 23,156 → 12,202 | 7 → 7 | 7 | 6 | 6 |
| `assets/gltf/characters/customer_woman_b.glb` | Character | 1.71 → 0.58 MB | 21,296 → 11,637 | 7 → 7 | 7 | 6 | 6 |
| `assets/gltf/characters/staff_adrian.glb` | Character | 1.62 → 0.52 MB | 20,672 → 10,695 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_alicia.glb` | Character | 1.70 → 0.57 MB | 21,626 → 11,847 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_amira.glb` | Character | 1.77 → 0.61 MB | 21,626 → 11,853 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_azlan.glb` | Character | 1.68 → 0.52 MB | 22,094 → 11,821 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_daniel.glb` | Character | 1.90 → 0.54 MB | 30,652 → 15,718 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_diana.glb` | Character | 1.63 → 0.54 MB | 21,626 → 11,831 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_farah.glb` | Character | 1.77 → 0.61 MB | 21,626 → 11,842 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_farhan.glb` | Character | 1.67 → 0.52 MB | 22,094 → 11,808 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_hakim.glb` | Character | 1.92 → 0.54 MB | 30,652 → 15,726 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_johan.glb` | Character | 1.60 → 0.51 MB | 20,672 → 10,729 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_linda.glb` | Character | 1.67 → 0.56 MB | 21,626 → 11,841 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_marina.glb` | Character | 1.68 → 0.56 MB | 21,626 → 11,833 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_melissa.glb` | Character | 1.74 → 0.60 MB | 21,626 → 11,840 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_nadia.glb` | Character | 1.66 → 0.56 MB | 21,626 → 11,859 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_natasha.glb` | Character | 1.70 → 0.59 MB | 21,626 → 11,851 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_rahman.glb` | Character | 1.58 → 0.50 MB | 20,672 → 10,743 | 11 → 11 | 11 | 7 | 6 |
| `assets/gltf/characters/staff_rizal.glb` | Character | 1.67 → 0.52 MB | 22,094 → 11,833 | 11 → 11 | 11 | 7 | 6 |

## 4. Texture and material inventory

- Original character GLBs contain repeated embedded copies of shared variants. Across all loaded character prototypes this produced **143 texture objects** and **215 material instances** before sharing.
- Runtime sharing in `app/src/scene/CharacterLibrary.ts` reduces this to **43 texture objects** and **96 material instances**.
- Shared texture families include skin tones, hair atlases, suit/office-casual garments, eyes and common accessory surfaces. Badge/name-specific materials remain unique intentionally.
- Static decoded texture memory analysis: original embedded set ≈436.0 MB if instantiated independently; effective runtime set after sharing ≈219.2 MB. This is still too high and is a Codex Cloud optimization target.

## 5. Source assets

- Environment source: `assets/source/blender/environment/perkeso_keningau_office.blend` plus generator modules in `tools/blender/office_*.py`.
- Character sources: `assets/source/blender/characters/*.blend` plus MPFB-dependent generator modules in `tools/blender/character_lib.py`, `char_specs.py`, `char_animations.py` and `generate_characters.py`.
- Generated source textures: `assets/source/textures/` and generators in `tools/textures/`.
- `.blend1` files are Blender backup copies. They are not used at runtime.

## 6. Reproducible retrieval/build

Everything needed to run the app is inside the repository. Regenerating characters from scratch additionally requires the MPFB 2.0.18 Blender profile and CC0 MakeHuman Community asset pack described in `docs/ASSET_LICENSES.md` and `AGENTS.md`; these are build-time dependencies and are not runtime downloads.

Useful commands:

```bash
# Validate current shipping GLBs
cd app && node scripts/validate_assets.mjs

# Re-run copy-first optimization; already optimized files are skipped unless --force is used
cd app && node scripts/optimize_gltf_assets.mjs

# Force a new pass with different lossy settings (test visually afterwards)
cd app && node scripts/optimize_gltf_assets.mjs --force --character-ratio 0.45 --environment-ratio 0.45
```

## 7. Asset rules for Codex Cloud

1. Do not regenerate GLBs blindly; preserve clip names, channel count, node order and roster file names.
2. Never hand-edit the joined environment GLB. Edit Blender generator sources and rebuild.
3. Validate every asset after export/optimization (`validate_assets.mjs`; zero errors required).
4. Inspect in-app close-ups and gameplay-distance shots after simplification.
5. Prefer atlases/shared textures over adding more embedded per-character duplicates.
6. Keep alpha-clipped hair/brows/lashes double-sided and depth-writing unless a better sorting system is implemented and visually proven.
7. Keep all asset licensing synthetic/CC0/project-generated; do not import proprietary game content.
