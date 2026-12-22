# Office Layout — PERKESO Keningau 3D Office Simulator

- **Version:** Phase 0 · 2026-12-19
- **Authoritative implementation:** `tools/blender/office_spec.py` and the generated `docs/data/office_layout.json` / `app/src/data/office_layout.json`
- **Plans are creative proposals**, not measured or official plans. Dimensions and placements are original fictional design decisions.

See the visual floor plan: [renders/environment/07_cutaway_floorplan_populated.png](renders/environment/07_cutaway_floorplan_populated.png) and the interactive top-down view in the app (Explore → Top-down, labels on).

---

## 1. Coordinate conventions

| Space | Axes | Notes |
| --- | --- | --- |
| Blender | X east(+)/west(−), Y rear(+)/entrance(−), Z up | 1 unit = 1 metre. Interior floor at Z = 0. Interior X ∈ [−12, 12], Y ∈ [−9, 9], ceiling underside at Z = 3.30. |
| glTF / Three.js | X same, Y = Blender Z, Z = −Blender Y | The entrance is at Three z = +9; the rear is at Three z = −9. Characters face +Z in Three at yaw 0. |

- Outer wall thickness 0.24 m, interior partitions 0.16 m. Interior colour palette: wall `#EDE6D8`, navy `#173453`, oak, brass, cream quartz.
- `docs/data/office_layout.json` stores Blender-space coordinates plus extra fields (`customer_position`, `customer_facing`, etc.).
- `app/src/scene/publicNav.ts` converts key navigation points into Three.js coordinates.

---

## 2. Requirement → design mapping

| Requirement (from the brief and `references/README.md`) | How the build satisfies it | Coordinates (Blender) |
| --- | --- | --- |
| Main entrance directly facing customer waiting seats and service counters | Glazed double sliding entrance at front centre; central queue lane runs straight to the counter line; two banks of waiting seats flank the lane. | Entrance X = 0, Y = −9, width 2.9 m, height 2.62 m. Counters at Y = −1.78. Waiting seats at Y = −4.75 and −6.65. |
| Exactly two counter staff at any time: one officer, one clerk | Exactly two counters (Kaunter 1 and Kaunter 2). Counter 1 is always staffed by the officer (`staff_daniel`), Counter 2 by the clerk (`staff_farah`). Queue validation asserts the invariant. | Counter 1 X = −2.42; Counter 2 X = +2.42. Counter staff seats at Y = −0.70; customer stands at Y = −2.72. |
| Customer kiosks on the left side of the entrance area | Two self-service kiosks along the west wall, facing +X, with a small standing mat, floor spots, wall sign and a synthetic kiosk UI texture. | (−11.30, −7.85) and (−11.30, −6.55), fronts face +X. |
| Customer consultation tables on the left side | Two round oak tables with three chairs each, on a navy rug with a low planter divider; wall sign, pendant lights and window behind. | (−8.35, −4.75) and (−8.35, −3.10), radius 0.62 m. |
| Staff workstations in the middle and rear sections | Four pods of four desks each (16 desks) in the staff zone, plus side support wings and pantry to the rear; each person has a desk. | Pod centres X = ±2.70, Y = 0.55 and 2.95. Desks 1.28 × 0.62 m at top height 0.74 m. |
| Manager's office at the rear | Enclosed rear-left office behind a partly glazed front wall with a framed glass door. | X ∈ [−12, −6], Y ∈ [4.95, 9]. |
| Supporting document archive and file storage at the rear | Rear-right archive with three double-sided compact shelving runs, wall shelving, archive boxes, lever-arch files, sorting table and rolling ladder. | X ∈ [6, 12], Y ∈ [4.95, 9]. |
| Other architectural details creative | Pantry/lounge at rear centre, west/east support wings, ceiling baffles, tropical windows, entrance canopy, exterior garden, staff-only glazed gate. | See below. |

Additional creative decisions: 3.3 m ceiling, 4-pod open staff floor with acoustic dividers, wood-baffle ceiling over the counters, 45 LED troffers, 5 ceiling AC cassettes, pendant lights over consultation tables, manager desk and pantry table, navy skirting and crown trim, wallpaper-free original art/signage, and a timber-slat entrance canopy with landscape planting.

---

## 3. Zone plan

```text
Blender top view (north/rear at top, entrance at bottom)

  X=-12                         X=0                          X=+12
Y=+9  +--------------------------+--------------------------+
      |  MANAGER OFFICE          |     STAFF PANTRY         |  ARCHIVE ROOM
      |  (rear-left)             |  (kitchen + dining)      |  (rear-right)
Y≈+4.95--------------------------+--------------------------+---------------
      | staff wing |          STAFF WORK FLOOR           | staff wing  |
      | (print,    |   Pod A     Pod B                  | (mail, IT,  |
      |  lockers,  |   Pod C     Pod D                  |  lockers)   |
      |  whiteboard)|                                    |             |
Y=-1.55================= glazed screen ====== COUNTER LINE (X −4.75..+4.75) ===
      | consult   |            PUBLIC ZONE              |  info totem |
      | tables    |   waiting seats | lane | waiting     |  side bench |
      | kiosks    |   (2 banks)     |      | seats       |  water      |
Y=-9  +------------------------------- ENTRANCE ------------------------------+
```

### 3.1 Public zone — Y ∈ [−9, −1.55]

- **Entrance**: centre X = 0 on the south wall (Y = −9), opening 2.9 m wide × 2.62 m high; dark metal frame with central mullion, two glazed sliding leaves, stainless pull handles, sensor box; interior navy entrance mat at Y = −8.45 and welcome floor decal.
- **Queue runner & lane**: a navy runner with gold borders along X = 0 from Y = −8.3 to −3.0 (5.3 m), numbered standing squares at Three z = 4.05, 5.15, 6.25 (Blender Y = −4.05, −5.15, −6.25) and three gold chevron sets pointing to the counters.
- **Waiting seats**: 16 linked navy seats on steel frames; two banks centred at X = ±3.60, rows at Y = −4.75 (front) and Y = −6.65 (rear), four seats per bank-row spaced 0.60 m. All seats face +Y toward the counters. Seat IDs: `wait_left_front_1..4`, `wait_left_rear_1..4`, `wait_right_front_1..4`, `wait_right_rear_1..4`.
- **Service counters**: 9.5 m wide navy cabinet island with 148 vertical oak slats, brass trim, warm under-counter LED strip, quartz top (top at Z = 1.02 m, depth 0.72 m, extended top 0.84 m deep), oak/walnut end caps and a central walnut pier with a small plant. The two stations have:
  - Staff monitor shifted left (local −0.30 m) and angled toward the seated operator (local +0.28 m) with synthetic UI and customer-facing ticket display at the station's right; keyboard, mouse, desk mat, phone, trays, stamp, small plant.
  - Hanging signs: main `PERKESO KENINGAU` sign (3.42 × 0.77 m) and two station signs (1.5 × 0.40 m) on rods, all facing the entrance.
  - A counter staff task chair behind at (±2.42, −0.70); staff face the entrance (−Y Blender / +Z Three).
  - Glass guards at the two outer ends of the counter.
- **Kiosks**: two cream/navy kiosks with angled hood, blue-lit touch screens (`kiosk_screen.png` synthetic UI), scanner pad, ticket slot, LED indicator, plinth and gold trim. Wall sign `KIOSK LAYAN DIRI` above, charcoal mat and two floor standing markers on the east side of the kiosks.
- **Consultation corner**: navy rug (2.55 × 3.95 m) with gold border at (−8.35, −3.92), two round 0.62 m oak pedestal/leg tables with centerpiece plant, brochures and cups; 3 chairs each (fabric blue and cream); a low cream planter divider at X = −5.75, Y around −5.28; wall sign and two globe pendants above.
- **Right side / entrance info**: standing digital info totem at (8.05, −8.25) facing the entrance, 3-seat side bench along the east side facing west at X ≈ 10.95, water cooler at the south-east corner, and a blue exit sign above the entrance interior.
- **Greenery**: six large potted plants in the public corners/counter ends plus small table plants and the low divider planter.
- **Entrance exterior** (outside Y < −9): porch slab, three stone path slabs, canopy 6.9 × 1.92 m with navy fascia, gold trims, oak underside battens, two steel posts, brand sign `sign_main.png` on the fascia; exterior welcome/welcome-sign textures and planters; hedges, palms and broadleaf trees around the building.

### 3.2 Staff floor — Y ∈ [−1.55, 5.15]

- **Staff-only access**: the glazed screen along Y = −1.55 runs from the west wall to the counter (X −11.88..−4.75) and from the counter to the east wall (X +4.75..+11.88) except a staff gate opening X ∈ [5.25, 6.20], door height 2.25 m, with transom, frosted navy band, steel handle, `AKSES KAKITANGAN` sign and card reader with green LED. The gate is closed in Phase 0.
- **Workstation pods** (flooring: blue-grey carpet tiles):
  - Pod centres: A(−2.70, 0.55), B(+2.70, 0.55), C(−2.70, 2.95), D(+2.70, 2.95). Each pod has four oak desks (1.28 × 0.62 m, white powder-coated frames, mobile pedestal, cable rail), a fabric-wrapped acoustic spine with oak cap, pod end panels, power strip, and a suspended pod sign facing the entrance.
  - Each desk faces its own chair, with the monitor near the divider and the keyboard closest to the operator. Each desk has a monitor with synthetic UI, keyboard, mouse, desk mat, phone, pen pot, paper stack, document tray, desk plant and a small synthetic nameplate block.
  - Task chairs: navy/blue fabric, five-star base, castors, arm pads.
  - Decorative plants at two pod corners; small runner in the central aisle.
- **West staff wing (X −12..−6)**: print/copy counter with cabinet doors on the west wall; a floor-standing multi-function copier on a plinth at (−11.22, −0.78); desktop printer on the counter at (−11.58, 1.80); paper reams, supply cup/cutter/boxes, archive cart; bank of 15 lockers (5 × 3) with label plates and vents on the manager-office front wall at (−10.30, 4.66) facing south; oak bench in front; mobile planning whiteboard at (−8.35, −0.50) with original signs and sticky notes on both sides; corner plant.
- **East staff wing (X +6..+12)**: walnut pigeonhole/mail cabinet at (11.64, 1.25) facing west with 20 cubbies holding synthetic papers, binders and parcels; IT/comms rack at (11.66, 3.90) facing west with 8 equipment units and status LEDs; bin station near (8.95..9.65, 4.58); wall clock on the archive front wall at X = 7.98; corner plant.
- **Ceiling**: white slab; above the counters a 10.5 × 2.42 m dark backing with 103 oak baffles (Z ≈ 3.06–3.21), walnut trims; 45 recessed LED troffer panels across all zones; 5 ceiling AC cassettes; globe pendants over consultation tables, manager desk, pantry table; linear archive entrance light.

### 3.3 Pantry / staff lounge — X ∈ [−6, 6], Y ∈ [5.15, 9]

- Oak floor; kitchen run along the north wall under the pantry window: white base cabinets with oak fronts and brass pulls, white top, inset sink/faucet, coffee machine, kettle, microwave, canisters, plates, fruit/plant, under-cabinet depth; tall storage cabinet at west end (−2.55, 8.67); steel fridge at (2.72, 8.54) with dispenser; three colour-coded waste bins at X = 3.42/3.78/4.14.
- Dining table 1.65 × 0.82 m at (−3.15, 7.15) with four stools (blue/cream fabric, oak legs, brass foot rails) and a centerpiece plant.
- Navy banquette bench along the west wall at (−5.62, 6.95), cushions, scatter cushions, low round side table at (−4.72, 6.95).
- Original posters on both side walls; pantry sign on the kitchen wall; three globe pendants over the table.

### 3.4 Manager's office — X ∈ [−12, −6], Y ∈ [4.95, 9]

- Enclosed with glazed front partition/door (door opening X −7.75..−6.80, height 2.15 m, glass leaf; interior window X −8.55..−7.95, Z 1.10–2.55) and a solid west/north exterior shell.
- Walnut-and-oak executive desk 2.05 × 0.88 m at (−9.0, 6.95), top 0.77 m: modesty panel, brass details, drawers, leather desk pad, monitor, keyboard, phone, pen pot, paper stack, document tray, brass desk lamp, framed photo, leather folder, nameplate and plant.
- Executive leather chair with headrest/arms at (−9.0, 7.62); two navy visitor chairs at (−9.62, 6.05) and (−8.38, 6.05).
- Credenza 2.25 m under the north window with table lamp, photo, books, award and plant.
- Built-in walnut/oak bookcase 2.10 m wide × 2.30 m high on the west wall: cupboards, binders, archive boxes, framed photo, plant, vase; top books and plant.
- Navy rug 3.65 × 2.75 m with double gold border; portrait-style Mount Kinabalu artwork on the east wall, two certificates and a wide landscape artwork on the interior front wall, wall clock, corner plant and door plant.
- Pale wood-look flooring.

### 3.5 Document archive — X ∈ [6, 12], Y ∈ [4.95, 9]

- Enclosed rear-right room; solid oak front door at X 6.55..7.50 (height 2.15 m) with brass threshold and tall frosted slit; interior glazed window X 8.45..11.15, Z 1.05–2.60 looking into the staff wing.
- Three double-sided steel-and-oak shelving runs at X = 7.58, 9.02 and 10.46, width 0.54 m, Y from 5.98 to 8.72, height 2.38 m; five shelf levels (top surfaces Z = 0.13, 0.61, 1.09, 1.57, 2.05) plus top board. Faces hold a dense mix of kraft/navy/white archive boxes and multi-colour lever-arch files with labels facing the aisle.
- A wall shelf run at X ≈ 11.36–11.79 with five levels on the east wall; end labels `ARKIB 01..04`.
- Rolling wooden library ladder (two rails, 7 rungs, black wheels, brass hooks) leaning in the aisle between runs 2 and 3.
- Standing-height sorting table under the interior window at (9.80, 5.34), top 0.88 m, with label printer, scanner, archive boxes, paper stack, tape and sorting ramp.
- Stacked archive boxes staged in the south-west floor corner (X ≈ 6.42, Y 5.27–5.92) and a low archive step near (10.98, 8.35).
- Pale floor tile, recessed LED panels, archive aisle lights, wall clock outside the door.

### 3.6 Exterior & envelope

- Solid outer walls with windows: south windows X ∈ [−7.7, −2.15] and [2.15, 7.7] above oak sills; north manager window X ∈ [−10.85, −7.15] and pantry window X ∈ [−1.95, 1.95]; west public window Y ∈ [−8.15, −2.55] and staff window Y ∈ [−0.55, 4.15]; east public Y ∈ [−8.15, −2.55] and staff Y ∈ [−0.45, 4.15]. All use dark metal frames with mullions and low-alpha glazing.
- 26 vertical timber fins decorate the south facade beside windows; navy facade wainscot and a slim cornice.
- Large lawn, path slabs, entry canopy, front planters, hedges along the west/east/north/south edges, 18 palms/broadleaf trees and 16 shrubs; distant low-poly hills.
- Exterior lights: sun object and porch area light in Cycles; the web app uses a sky gradient + environment map + directional sun.

---

## 4. Staff workstation allocation (17 staff)

Desk coordinates are desk centres; chairs are 0.86 m from pod centre on the sitter's side. `face +Y` means the seated person faces the counters/front (north side of desk is toward sitter? see table): front row desks at pod centre −0.36 with chair at −0.86 face +Y; back row desks at +0.36 with chair at +0.86 face −Y.

| Desk | Blender (X, Y) | Sitter faces | Assigned staff | Role |
| --- | --- | --- | --- | --- |
| A1 | (−3.38, 0.19) | +Y | `staff_adrian` — Encik Adrian J. | Ketua Unit Penguatkuasaan |
| A2 | (−2.02, 0.19) | +Y | `staff_farhan` — Encik Farhan I. | Pegawai Penguatkuasaan |
| A3 | (−2.02, 0.91) | −Y | `staff_johan` — Encik Johan T. | Pegawai Penguatkuasaan |
| A4 | (−3.38, 0.91) | −Y | `staff_rizal` — Encik Rizal A. | Kerani Pendaftaran Majikan |
| B1 | (2.02, 0.19) | +Y | `staff_daniel` — Encik Daniel M. | Pegawai Kanan Faedah *(at Counter 1)* |
| B2 | (3.38, 0.19) | +Y | `staff_melissa` — Puan Melissa R. | Pegawai Faedah & EI |
| B3 | (3.38, 0.91) | −Y | `staff_nadia` — Puan Nadia S. | Pegawai Faedah & EI |
| B4 | (2.02, 0.91) | −Y | `staff_amira` — Puan Amira K. | Pegawai Faedah Synergy |
| C1 | (−3.38, 2.59) | +Y | `staff_farah` — Puan Farah N. | Kerani Kanan Faedah *(at Counter 2)* |
| C2 | (−2.02, 2.59) | +Y | `staff_azlan` — Encik Azlan H. | Kerani Faedah |
| C3 | (−2.02, 3.31) | −Y | `staff_linda` — Puan Linda C. | Kerani Akaun |
| C4 | (−3.38, 3.31) | −Y | `staff_marina` — Puan Marina D. | Kerani Kanan Pentadbiran |
| D1 | (2.02, 2.59) | +Y | `staff_natasha` — Puan Natasha W. | Pegawai ES |
| D2 | (3.38, 2.59) | +Y | `staff_alicia` — Puan Alicia P. | Pegawai ES |
| D3 | (3.38, 3.31) | −Y | `staff_hakim` — Encik Hakim Z. | Pegawai ES |
| D4 | (2.02, 3.31) | −Y | `staff_rahman` — Encik Rahman S. | Pembantu Am Rendah |

- **Manager:** `staff_diana` — Puan Diana L., private office chair (−9.0, 7.62), facing −Y (toward desk/door).
- **Counters:** `staff_daniel` at Counter 1 and `staff_farah` at Counter 2. Their pod desks B1 and C1 remain empty while they serve, ready for Phase 1 rotation. Exactly 16 pod desks + 1 manager desk cover 17 staff.
- Pod visual signs in the 3D scene: A `PENGUATKUASAAN`, B `FAEDAH & EI`, C `FAEDAH / SYNERGY`, D `ES`. Desk allocation to units is a creative proposal for balance, not a verified organisational chart.

---

## 5. Area, material and furniture summary

| Element | Quantity / value |
| --- | --- |
| Interior footprint | 24.0 × 18.0 m = 432 m²; ceiling 3.30 m (volume 1,425.6 m³) |
| Entrance | 2.9 m wide × 2.62 m high, centred |
| Public zone | 24 × 7.45 m (178.8 m²) |
| Staff floor | 24 × 6.55 m (157.2 m²) incl. support wings; pods use 11.3 × 6.7 m of carpet |
| Pantry | 12 × 3.85 m (46.2 m²) |
| Manager office | 6.0 × 4.05 m incl. walls (≈ 23.5 m² clear) |
| Archive | 6.0 × 4.05 m incl. walls (≈ 23.5 m² clear) |
| Counters | 2 stations, 9.5 m island |
| Waiting seats | 16 (2 banks × 2 rows × 4) |
| Consultation tables | 2 tables, 6 chairs |
| Kiosks | 2 |
| Desks | 16 pod desks + 1 executive desk |
| Chairs | 16 staff task chairs + 2 counter task chairs + 1 executive + 2 visitor + 6 consultation + 16 waiting + 3 side bench + 4 pantry stools |
| Plants | 11 large potted trees/palms + 9 small desk plants + counter/table/planter accents + exterior garden |
| Windows | 8 large wall windows (plus the entrance glazing and internal windows) |
| Ceiling lighting | 45 LED troffers + globe pendants (2 consult, 3 manager, 3 pantry) + archive linear light |
| Environment GLB | 18 mesh nodes, 107 materials, 42 embedded images, 395,872 triangles, 19.9 MB |

Floor finishes: public = ivory terrazzo tiles (`floor_terrazzo.jpg`, 1.5 m tile pattern, textured with generated variant tiles); staff pods = blue-grey carpet tiles; staff wings = terrazzo; pantry + manager office = oak wood planks; archive = terrazzo; oak/walnut thresholds at transitions.

---

## 6. GLB node map (environment)

| Node | Contents |
| --- | --- |
| `OFC_Arch_Floor` | Foundation slab, floor zones, thresholds |
| `OFC_Arch_Walls` | Perimeter walls, skirting, crown trim, entrance frames, rear partitions, wall cladding, window sills |
| `OFC_Arch_Glass` | All window/door/screen glass, frosted bands |
| `OFC_Arch_Ceiling` | Ceiling slab, wood baffles, LED panels/frames, AC cassettes, pendant lights and rods |
| `OFC_Ext_Surround` | Lawn, path, porch, canopy, facade fins, facade signs, planters, hedges, trees |
| `OFC_Public_Counters` | Counter body/slats/top, guard rails, station equipment, chairs, main/station signs |
| `OFC_Public_Glass` | Counter glass guards (transparent) |
| `OFC_Public_Waiting` | 16 waiting seats, side bench + queue runner markers, floor markers, arrow chevrons |
| `OFC_Public_Kiosks` | Two kiosks, kiosk mat/standing markers, kiosk wall signs |
| `OFC_Public_Consult` | Consultation rug, tables, chairs, planter divider, zone sign |
| `OFC_Public_Decor` | Public plants, water cooler, info totem, welcome decal, umbrella stand, exit sign |
| `OFC_Public_Signage` | Queue runner/borders/markers/chevrons, KIOSK wall signs, welcome floor decal, umbrella stand, exit sign and other public signs/floor graphics |
| `OFC_Public_Waiting` | 16 waiting seats, side bench |
| `OFC_Staff_Pods` | Pod dividers/caps, power strips, 16 desks with props, 16 task chairs, pod plants, aisle runner |
| `OFC_Staff_Signage` | Suspended pod signs (backs, faces, posts) and the whiteboard ops signs |
| `OFC_Staff_Support` | Print station, copiers/printers, supplies, left lockers/bench/whiteboard, mail cabinet, IT rack, bins, clock |
| `OFC_Staff_Pantry` | Kitchen run, sink, appliances, fridge, tall cabinet, bins, dining table/stools, banquette, side table, posters, pantry sign |
| `OFC_Manager_Office` | Rug, executive desk/chair, visitors, credenza, bookcase, art/certificates, clocks, plants |
| `OFC_Archive` | Shelving runs, contents, end labels, wall shelf, ladder, sorting table, floor boxes, step |

Note: the build emits 18 joined GLB nodes (the exact authoritative list is in `docs/data/environment_export_stats.json`). `COL_Arch_Doors` is not created because door leaves are merged into `OFC_Arch_Walls` / `OFC_Arch_Glass`. `OFC_Public_Waiting` and `OFC_Public_Signage` share some floor graphics; the table above splits them by function.

### Rendering notes

- In Cycles, lighting uses a 3.4→4.2 sun plus warm area fills per zone, emissive fixtures, world blue ambient. Renders use AgX / Medium High Contrast.
- In Three.js, the scene uses AgX tone mapping, a sky gradient background + RoomEnvironment PMREM, one directional sun (shadows in High/Balanced), hemisphere ambient, and 10 RectAreaLights as ceiling fills. See `app/src/scene/OfficeScene.ts`.
- The camera presets and descriptions are in `app/src/scene/cameraViews.ts`.

---

## 7. Navigation plan (customer/public zone)

Implementation: `app/src/scene/publicNav.ts` + `navGrid.ts`; tests: `app/tests/nav.test.ts`.

- Grid bounds (Three): X ∈ [−11.7, 11.7], Z ∈ [1.8, 10.8]; cell 0.2 m; walkable = public interior (Z 1.8..8.82, X −11.75..11.75) ∪ doorway (|X| ≤ 1.25, Z 8.8..9.28) ∪ porch (X −2..2, Z 9.28..10.65), minus obstacles and Z < 2.3.
- Entrances/waypoints (Three x,z):
  - Entry spawn: (0.2, 8.2); exit: (0.8, 10.4).
  - Kiosk stands: (−10.35, 7.85), (−10.35, 6.55); kiosk holding: (−9.25, 7.2).
  - Queue lane places (head → tail): (0, 4.05), (0, 5.15), (0, 6.25).
  - Overflow places: (5.6, 7.75), (6.3, 7.75), (5.6, 7.1), (6.3, 7.1).
  - Counter stands: (−2.42, 2.72), (+2.42, 2.72).
  - Waiting-seat approach points: front row Z = 4.16, rear row Z = 5.72 at each seat's X; the seat centre itself (Z = 4.75 or 6.65) is inside a blocked chair row and reached by a scripted 0.55 s seating slide.
- Obstacles: counter island [−5.05..5.05]×[1.25..2.32]; waiting chair rows at X ±3.6 ±1.25, Z [4.34..5.22] and [6.24..7.12]; kiosk bodies [−11.75..−10.95]×[6.05..8.35]; info totem; water cooler; side bench; consultation tables (circle r≈0.68), six consultation chairs (r=0.33), planter [−6.08..−5.46]×[4.35..6.2]; eight public/counter-end pots (r≈0.4).
- Algorithm: A* on 8 neighbours (no corner cutting), octile heuristic, binary heap, then greedy line-of-sight smoothing using cell walkability tests. `findPath` returns exact start/end when walkable; `CustomerSystem` adds local separation between walkers and a dedicated stand-up step from seats.
- Staff/back-of-house navigation is not implemented in Phase 0. Recast Navigation (`@recast-navigation/core`, `@recast-navigation/three`) is the recommended Phase 1 upgrade if richer multi-agent movement and navmesh queries are needed.

---

## 8. Design decisions, assumptions and known deviations

**Deliberate choices**

- Counters sit on a 9.5 m island behind a glazed screen instead of a closed room, keeping the staff floor visible and making the two-counter invariant legible from the entrance.
- Kiosks and consultation tables share the west public strip; the right public strip carries the info totem, side bench and water cooler to keep the left-side requirements unambiguous while balancing the room.
- Rear-left manager office, rear-centre pantry and rear-right archive place all noisy/support functions behind the work floor; pantry has no separating wall to keep sightlines and light open.
- Seated character poses are raised slightly in the web app (staff: counters +0.13 m, desks +0.10 m, manager +0.06 m) and counter staff are offset 0.28 m to the right of the station centre so the officer/clerk is readable above monitors.
- Ceiling baffles hide the ceiling grid and create a warm focal band above the counters.

**Deviations from the supplied concept boards (allowed by the brief)**

- Room proportions, furniture shapes, materials and the pantry/exterior are original design proposals, not copies of the AI reference images.
- The concept boards show 3 seated chairs per waiting bank; this build uses 16 linked waiting seats across two banks to support the queue prototype's capacity.
- The concept labels some units differently; our poster/pod signs use clearly fictional role groupings and the exact roster names in `CHARACTERS.md`.

**Unresolved / not verified**

- True site dimensions, wall positions, accessibility paths, fire egress and occupancy limits.
- Furniture dimensions relative to any real procurement catalogue.
- Official policy on kiosk placement, counter signage wording, queue barriers, privacy screens and records-storage standards.
- Whether the pantry, lockers, mail cabinet and print room reflect real support functions.
