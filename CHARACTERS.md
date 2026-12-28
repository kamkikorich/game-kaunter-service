# Characters — PERKESO Keningau 3D Office Simulator

- **Version:** Phase 0 · 2026-12-19
- **Status:** 21 reusable rigged GLB prototypes (17 staff + 4 customers), each with 6 animation clips.
- **Fiction notice:** Every name, face, badge, role detail and body is synthetic. No real person is depicted or referenced.

Character board: [renders/characters/staff_prototypes_17.png](renders/characters/staff_prototypes_17.png) · [renders/characters/customer_prototypes_4.png](renders/characters/customer_prototypes_4.png) · animation sheet: [renders/characters/animation_storyboard.png](renders/characters/animation_storyboard.png)

---

## 1. Required roster — 17 staff

The brief requires 9 female and 8 male staff, with one officer and one clerk on the two counters. Names use Malaysian-style honorifics and synthetic initials only.

| # | ID / archetype | Name | Role (fictional) | Unit | Sex | Badge | Macro scale | Workplace in Phase 0 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `staff_diana` | Puan Diana L. | Pengurus | Pengurusan | F | PG-01 | 0.985 | Manager's office |
| 2 | `staff_adrian` | Encik Adrian J. | Ketua Unit Penguatkuasaan | Penguatkuasaan | M | PK-02 | 1.000 | Pod A · Desk A1 |
| 3 | `staff_farhan` | Encik Farhan I. | Pegawai Penguatkuasaan | Penguatkuasaan | M | PK-03 | 0.980 | Pod A · Desk A2 |
| 4 | `staff_johan` | Encik Johan T. | Pegawai Penguatkuasaan | Penguatkuasaan | M | PK-04 | 0.995 | Pod A · Desk A3 |
| 5 | `staff_rizal` | Encik Rizal A. | Kerani Pendaftaran Majikan | Penguatkuasaan | M | PK-05 | 0.975 | Pod A · Desk A4 |
| 6 | `staff_daniel` | Encik Daniel M. | Pegawai Kanan Faedah | Faedah | M | FD-06 | 1.000 | **Counter 1 — Officer** (desk B1 kept free) |
| 7 | `staff_melissa` | Puan Melissa R. | Pegawai Faedah & EI | Faedah & EI | F | FD-07 | 0.990 | Pod B · Desk B2 |
| 8 | `staff_nadia` | Puan Nadia S. | Pegawai Faedah & EI | Faedah & EI | F | FD-08 | 0.965 | Pod B · Desk B3 |
| 9 | `staff_amira` | Puan Amira K. | Pegawai Faedah Synergy | Faedah Synergy | F | FD-09 | 0.975 | Pod B · Desk B4 |
| 10 | `staff_farah` | Puan Farah N. | Kerani Kanan Faedah | Faedah | F | FD-10 | 0.970 | **Counter 2 — Clerk** (desk C1 kept free) |
| 11 | `staff_azlan` | Encik Azlan H. | Kerani Faedah | Faedah | M | FD-11 | 0.980 | Pod C · Desk C2 |
| 12 | `staff_natasha` | Puan Natasha W. | Pegawai ES | ES | F | ES-12 | 0.970 | Pod D · Desk D1 |
| 13 | `staff_alicia` | Puan Alicia P. | Pegawai ES | ES | F | ES-13 | 0.960 | Pod D · Desk D2 |
| 14 | `staff_hakim` | Encik Hakim Z. | Pegawai ES | ES | M | ES-14 | 0.985 | Pod D · Desk D3 |
| 15 | `staff_linda` | Puan Linda C. | Kerani Akaun | Akaun | F | AK-15 | 0.960 | Pod C · Desk C3 |
| 16 | `staff_marina` | Puan Marina D. | Kerani Kanan Pentadbiran | Pentadbiran | F | AD-16 | 0.955 | Pod C · Desk C4 |
| 17 | `staff_rahman` | Encik Rahman S. | Pembantu Am Rendah | Sokongan | M | PT-17 | 0.950 | Pod D · Desk D4 |

**Counts:** 9 F, 8 M; 1 manager; 2 counter staff (1 M officer, 1 F clerk); 14 pod-desk staff. This matches the brief exactly and is enforced by `app/src/data/roster.ts` and `app/tests/roster.test.ts`.

**Role mapping to the brief**

| Brief role | Prototypes |
| --- | --- |
| 1 female manager | Diana |
| 1 male enforcement head | Adrian |
| 2 male enforcement officers | Farhan, Johan |
| 1 male employer registration clerk | Rizal |
| 1 male senior benefits officer | Daniel (counter officer) |
| 2 female benefits/EI officers | Melissa, Nadia |
| 1 female Synergy officer | Amira |
| 1 female senior benefits clerk | Farah (counter clerk) |
| 1 male benefits clerk | Azlan |
| 2 female + 1 male ES officers | Natasha, Alicia, Hakim |
| 1 female accounts clerk | Linda |
| 1 female senior administration clerk | Marina |
| 1 male general assistant | Rahman |

---

## 2. Customer prototypes (4)

| ID | Display label | Sex | Age macro | Hair | Outfit (recoloured original diffuse) | Shoes | Scale |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `customer_woman_a` | Tetamu A | F | younger | `long01` espresso | Light-blue blazer + skirt suit (office-casual) | Light sneakers | 0.970 |
| `customer_man_a` | Tetamu B | M | mid | `short02` black | Light-blue striped shirt + charcoal trousers | Light sneakers | 1.000 |
| `customer_woman_b` | Tetamu C | F | older | `bob02` dark | Cream blazer + skirt suit (office-casual) | Light sneakers | 0.940 |
| `customer_man_b` | Tetamu D | M | younger | `short03` black | Taupe striped shirt + dark trousers | Light sneakers | 0.980 |

The 3D guest system reuses these four prototypes with random seeded variant selection and per-actor scale/offset, so a busy queue of 20+ guests remains visually varied enough for Phase 0. They have no badges or lanyards and wear office-casual visitor clothing. They are generic synthetic guests, not representations of any real group.

*Design note:* the CC0 casual T-shirt assets contained a source graphic that survived simple texture recolouring (and the two-tone top/trouser UV islands needed a more careful mask). For Phase 0 the customers were switched to clean blazer/shirt outfits; the T-shirt recolour experiments were removed from the texture generator and asset set. A future phase can re-add logo-free casual tees after a proper UV-island retexture.

---

## 3. Visual design and asset provenance

- **Bodies/rigs/clothing topology:** MakeHuman Community system assets (CC0) via the **MPFB 2.0.18** Blender extension. Skins use MPFB `.mhmat` macros plus recoloured original diffuse textures derived from CC0 source skin/clothing maps. Human meshes, UVs, eyes and clothing topology originate from these CC0 assets.
- **Original work:** all colour grading and recolouring, the employee uniform textures (navy, cream, light blue, teal, mint, pink, light blue shirt variants), hair colour variants, synthetic ID badge textures and geometry (17 unique badges), lanyard geometry, original procedural animation clips, eye texture simplification, shoe simplification, character naming/roster, and all six animation clips.
- **Style:** semi-realistic, friendly, warm professional. Natural adult proportions, mostly South-East Asian skin/hair palettes. Women wear blazer/skirt suits with blouse-style tops; men wear striped/casual shirts (Daniel/Hakim in navy/steel suits), long trousers and dark formal shoes. Guests wear office-casual suits/shirts with light sneakers and no lanyard. MPFB's "short sleeve"/"long sleeve"/"skirt"/"suit" garment masks are used; the V-neck keep-strip and a custom keep mask avoid skin showing through.
- **Hair and textures:** each hair mesh has its own UV atlas; `tools/textures/make_character_textures.py` now generates a recoloured atlas per style (`hair_short01_black`, `hair_short02_black`, `hair_short03_black`, `hair_short04_black`, `hair_long01_espresso`, `hair_ponytail_espresso`, plus brown/dark bob variants) and `char_specs.py` maps each style to its correct texture. Sharing one `hair_black.png` across different crops previously caused bald patches in Phase 0 and was fixed before final evidence.
- **Clean-up for real-time web use:** no teeth/tongue meshes, eyes replaced with a single 256 px brown iris texture, hair 512 px PNG with alpha blend/clamped in Three, clothing textures 1024 px JPEG, material count normalised, shoes simplified to dark formal/sneaker materials, normal maps dropped from clothing. Badges are 512×320 PNGs and remain legible on the chest. Hair uses `bob02` (women), `short03`/`short02` (men), `long01` (customer A).
- **Unique staff identity:** each staff member gets at least their own badge, role/name data, outfit colour, skin tone, hair colour/haircut variant, macro age/weight/muscle/proportion and height scale. Body shapes remain relatively close because they share the same base topology and macros.

**Important honesty note:** this is a *semi-realistic procedural prototype* set, not AAA scanned/face-rigged humans. Faces are somewhat generic across the cast; there are no facial expressions, blinking, lip-sync, hijab, glasses, child/elderly extremes or wheelchair users yet. Hair is the stock MPFB cap mesh with a side-swept fringe that can cover one eye; a songkok accessory was trialled and removed for Phase 0 because the cap did not sit correctly after animation. These are documented Phase 1+ improvements.

---

## 4. Rig and skeleton

- **Rig:** MPFB `game_engine` armature, 53 bones at export. Includes root, spine chain, neck/head, clavicles/arms/hands with fingers, legs/feet. Skinning uses MPFB's default weights, with clothing bound to the same armature.
- **Blender orientation:** characters face −Y, Z-up, origin at feet. Root translation is used inside the animation clips to lower/raise the body for sitting (`SitIdle`, `SitType`, `Serve`).
- **glTF:** exported as `.glb` with Y-up, front +Z. Armature/root object scale from the macro height is baked into the node chain. Skinned meshes are children of the armature node (the glTF validator's 164 `NODE_SKINNED_MESH_NON_ROOT` warnings are this expected Blender hierarchy, not errors).
- **Materials in Three.js:** `CharacterLibrary` clones via SkeletonUtils, converts transparent hair/brow/lash materials to alpha-tested, opaque, double-sided materials at threshold 0.32, keeps skin/clothes opaque with front-side rendering, shares geometries and textures across clones, and adds a soft blob shadow that follows each actor.
- **Scale variation:** staff base scales 0.955–1.000 are baked at export, plus small per-actor offsets in the app. Customers use 0.94–1.00. These scales are fictional variety, not measured anthropometry.

---

## 5. Animation clips

Authored procedurally in Blender by `tools/blender/char_animations.py` using FK rotations and root translation at 24 fps. They are exported as separate glTF animation clips.

| Clip | Duration | Loop intent | Used for | Summary |
| --- | --- | --- | --- | --- |
| `Idle` | 4.0 s | loop | Standing guests, kiosk standing, counter "called" state | Relaxed standing pose, gentle breathing, micro weight shift, arm sway |
| `Walk` | 1.0 s | loop | Walking between targets | Contralateral arm/leg swing, slight bounce and torso counter-rotation; actors translate along path separately |
| `SitIdle` | 4.0 s | loop | Waiting-seat guests | Seated pose with root drop 0.425 m, relaxed arms/hands, small breathing motion |
| `SitType` | ~2.4 s | loop | Manager and pod staff at desks | Seated torso lean, head nods, alternating typing hand motion |
| `Talk` | 2.5 s | loop | Serving/called conversation, consultation cues | Seated or standing conversational hand gestures, head nods/turns |
| `Serve` | 2.5 s | loop | Counter staff | Seated service posture with hand-over/reaching gestures toward the counter top |

- The web app crossfades clips (`CharacterAnimator`: 0.22 s fade, per-actor time offsets to avoid synchronised loops) and falls back to `Idle` if a clip is missing.
- The 4 s / 1 s durations and 24 fps are design choices; clip root motion is limited to sitting height, not in-place walking, so locomotion is driven by the app path follower.
- Storyboard evidence: a sheet showing representative frames of each clip is rendered by `tools/blender/render_animation_storyboard.py` (see `renders/characters/animation_storyboard.png`). It shows the six clips with label bars.

**Known animation limitations**

- Feet may slide slightly during walking because the translation speed is not perfectly matched to stride length; no IK foot planting.
- Seated actor height relative to chairs was tuned visually; staff are lifted in the app (see `AGENTS.md`) so heads clear monitors/counters, which can look slightly floaty in close-ups.
- No facial animation, blinking, lip-sync, walk-to-sit transition or one-shot greet/serve clips. Crossfades hide some of this at typical camera distances.
- Hand gestures are generic; no document-passing or kiosk-touch actions.

---

## 6. Asset statistics (final export)

Source of truth: `docs/data/character_export_stats.json` and `renders/bench/gltf_validation.json`.

| Metric | Staff (17) | Customers (4) | All (21) |
| --- | --- | --- | --- |
| GLB total | 30.29 MB | 7.03 MB | 37.33 MB |
| Average GLB | 1.78 MB | 1.76 MB | 1.78 MB |
| Average triangles | 22,602 | 21,640 | 22,419 |
| Total triangles | 384,236 | 86,558 | 470,794 |
| Clips per GLB | 6 | 6 | 6 |
| Rig bones | 53 | 53 | 53 |
| Largest | `staff_daniel` ~30.7k tris (range 20,672–30,652) | `customer_woman_a` 23.2k tris | — |
| Validator result | 0 errors; 8 warnings per GLB (skinned-node hierarchy) | 0 errors; 7 warnings per GLB | **22 GLBs, 0 errors, 164 warnings** |

Notes: `docs/data/character_export_stats.json` includes nodes, materials, images, animations and seconds for each GLB. The GLBs are decimated/lower-poly MPFB outputs; the source Blender files retain the richer source meshes.

---

## 7. Badge and signage identity

- Badge codes follow a synthetic scheme: `PG-01` management, `PK-02..05` enforcement/employer registration, `FD-06..11` benefits/EI/Synergy, `ES-12..14` employment services, `AK-15` accounts, `AD-16` administration, `PT-17` support.
- Each badge PNG is original artwork generated by `tools/textures/make_character_textures.py`. `character_lib.py` maps it onto a separate card fitted to the garment at chest height. The strap starts below the neck bone and follows the collar. Badge details use the fictional name, role, code and geometric motif.
- Some generated ID textures may still carry a faint decorative crest from the CC0 clothing source texture after flattening; it is a generic emblem, not an official mark. Review and clean before external release.

---

## 8. Licensing summary

See `docs/ASSET_LICENSES.md` and `THIRD_PARTY_NOTICES.md`. In short:

- MPFB add-on: **GPL-3.0-or-later** (tooling only; we do not redistribute the add-on).
- MakeHuman system assets and clothing/rig topology: **CC0** per MakeHuman Community asset-pack documentation.
- Our original textures, badges, animations, names, code and renders: created for this project; © the project owner (add explicit project licence before distribution).
- Three.js, Manrope and npm tooling licences are listed in the notices.

---

## 9. Phase 1+ character roadmap

1. **Fidelity:** better facial variety (unique face macro shapes, distinct nose/jaw/eye proportions), facial blendshapes or texture-based expressions, blinking, eye tracking; improve hair cards and remove the monai-style swept fringe covering one eye.
2. **Representation:** include hijab-wearing staff prototypes, glasses, varied ages, body sizes and accessible scenarios; ensure all are reviewed respectfully with cultural input.
3. **Attire/props:** uniforms that read more uniformly by unit; optional name tags; carry props (folders, phones, umbrellas, walking aids).
4. **Animation:** sit-down/stand-up one-shots, greeting/nodding, document hand-over, kiosk touch, phone/waiting idle variants, better walk cycle with IK foot planting, conversational variation.
5. **Performance:** LOD1/LOD2 meshes, texture atlases, KTX2/Basis compression, fewer unique materials; measure on RTX 4080 host first.
6. **Pipeline:** add an automated character render check (front/side/close-up) to CI-style scripts; verify each GLB's clips and bounds via gltf-validator and a new asset test.

Use `tools/blender/generate_characters.py -- <id>` to regenerate one character after changing `char_specs.py`, textures, or `character_lib.py`.
