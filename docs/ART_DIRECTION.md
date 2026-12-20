# Art Direction — stylized semi-realistic PERKESO office

## 1. Target

A polished, readable, mobile-game-inspired office simulation: clean silhouettes, attractive colour grouping, simplified but believable materials, stable animation and a calm professional atmosphere. The technical reference is the clarity and efficiency of modern mobile games such as Mobile Legends, **not** its proprietary characters, textures, icons, map or fantasy theme.

The office must remain recognisably the approved PERKESO Keningau prototype. This is a semi-realistic stylization target, not a chibi/cartoon redesign and not a low-poly demo.

## 2. Visual pillars

1. **Readable service space first.** The entrance, waiting rows, queue lane, two staffed counters and staff floor must read instantly from gameplay camera distance.
2. **Professional warmth.** Navy/cream institutional clarity balanced with warm wood, plants and gold accents.
3. **Shape before detail.** Strong silhouettes and simple value groups carry the image; texture detail supports rather than replaces geometry decisions.
4. **Semi-realistic characters.** Keep believable adult proportions and garment forms; push cleanliness, colour separation, hair shape and facial readability rather than exaggerated chibi proportions.
5. **Performance is part of the art.** If a detail cannot survive the texture/draw-call/memory budget, simplify or bake it. Do not make visual quality depend on unbounded real-time lights or post-processing.

## 3. Shape language

| Element | Intended language | Reason |
| --- | --- | --- |
| Architecture/counters/workstations | stable rectangles, softened edges | trust, order, institutional reliability |
| Waiting/queue signage | rounded rectangles and circular faces/badges | approachable, friendly public service |
| Plants/consultation corners | organic rounded masses | visual relief from rigid office geometry |
| Staff uniforms | clean vertical blocks, lanyard/ID accents | authority and role readability |
| Customers | varied but simple clothing silhouettes | quick individual recognition without clutter |
| Interactive/priority states | high-chroma halos/chips/badges | attention must be unambiguous |

Avoid excessive triangular/aggressive shapes. The office should feel stable and welcoming, not hostile or overly futuristic.

## 4. Palette

Core palette already present in the app and should be preserved:

- deep institutional navy (`#10243e` family);
- warm cream/off-white (`#f7f1e4` family);
- warm wood browns;
- muted gold (`#e2b665`) for identity/important accents;
- soft blue/green secondary surfaces.

Accent rules:

- reserve saturated cyan/green/red for queue state, ticket chips, priority/urgency and service feedback;
- keep large background surfaces lower saturation than characters and signage;
- do not introduce fantasy neon or high-contrast game currency colours;
- skin/hair/fabric tones should remain naturalistic but slightly cleaner/more saturated than photorealistic references.

The palette should normally stay within 3–5 intentional colour families plus neutrals. Additional accent colours need a gameplay meaning.

## 5. Lighting and shading

Current runtime direction:

- semi-realistic `MeshStandardMaterial` lighting;
- soft banded diffuse response for value grouping;
- restrained saturation lift;
- mild cool rim for silhouette separation;
- blob contact shadows under actors, with quality-scaled real sun shadows.

Target refinements:

1. Preserve form readability; never flatten the scene into unlit colour.
2. Keep shadows soft and quiet. Contact darkness matters more than dramatic contrast.
3. Use baked/painted AO in textures or lightmaps where possible instead of real-time SSAO.
4. If an outline is added, make it subtle and camera-distance aware; heavy comic outlines would conflict with the semi-realistic office tone.
5. RectArea/fill lights should serve readability: counters and queue first, rear-office decoration second.

## 6. Material language

- Prefer hand-painted/stylized albedo and clean roughness bands over noisy photoreal micro-detail.
- Wood: broad grain shapes, warm edge highlights; no high-frequency noise.
- Fabric/uniforms: simple weave or flat clean colour; painted fold hints rather than simulated micro-folds.
- Skin: warm simplified tones; avoid uncanny photoreal pores.
- Hair: larger cohesive shapes/cards, clean alpha edges, controlled shine; avoid wispy noise at gameplay distance.
- Metal/plastic/glass: restrained roughness contrast; glass must remain readable but not visually dominant.
- Detail belongs in textures/atlases, not micro-geometry.

## 7. Character direction

The cast is a diverse synthetic Malaysian-office-inspired prototype. Preserve identities, garments and animation clips. Improvement priorities:

1. silhouette separation by hairstyle, shoulder line, garment colour and accessories;
2. cleaner hair-card shapes and hairline transitions;
3. stronger eye/face readability at 2–6 m camera distance without oversized cartoon eyes;
4. more distinct officer/clerk/manager visual coding while retaining the approved roster;
5. better hand/shoe simplification and reduced close-up intersections;
6. optional inclusive variation (hijab, glasses, age/body diversity) only as additive quality work, not roster replacement.

Do not copy any proprietary hero, silhouette, outfit, texture or logo. The desired lesson is clarity and polish, not content theft.

## 8. Environment direction

The approved layout is fixed. Artistic refinement may improve only the presentation of existing zones:

- Entrance: bright, welcoming, strong first read toward counters.
- Queue lane/waiting rows: uncluttered floor contrast; queue actors must pop against floor.
- Counters: highest visual priority; staff faces, counter signage and active guest states must read first.
- Staff floor: quieter materials and slightly lower contrast so public gameplay remains primary.
- Rear manager/archive/pantry: secondary detail; avoid over-investing triangles/textures there.
- Plants: soft rounded masses, not botanically dense triangle sinks.

## 9. Quality-preserving budgets

Art must remain compatible with the architecture in `docs/GRAPHICS_ARCHITECTURE.md`:

- preserve six clips and existing animation channel compatibility;
- prefer shared atlases/texture variants over duplicated materials;
- use LOD or simpler mesh variants only when silhouettes remain recognisable;
- do not add always-on post-processing to fix weak lighting;
- test LOW early. If the design reads only at ULTRA, it is not yet a mobile-game-oriented design.

## 10. Visual acceptance checklist for Codex Cloud

For every meaningful visual change:

- capture entrance/counters/top-down at HIGH and entrance at LOW;
- inspect actual images, not only shader/code output;
- confirm the two staffed counters, queue lane, waiting seats, kiosks and staff floor remain identifiable;
- confirm no missing hair, transparent-body artifacts, z-fighting, shader errors, broken alpha sorting or animation regressions;
- record draw calls, triangles, renderer texture count and estimated memory before/after;
- update `docs/visual-reference/` when the change becomes the new intended look.
