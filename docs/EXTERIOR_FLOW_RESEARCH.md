# Exterior People-Flow Research — GitHub references & what we applied

**Date:** 2026-12-23 · **Scope:** how to make the area outside the PERKESO Keningau office feel
alive: passers-by, visitors approaching the door, people leaving and coming back.

## 1. Top 10 open-source repositories reviewed (GitHub API, sorted by stars)

| # | Repo | Stars | What it is | Idea taken |
| --- | --- | ---: | --- | --- |
| 1 | `eclipse-sumo/sumo` | 4,340 | Microscopic traffic/pedestrian simulation suite | **Flow definitions**: continuous sources with a period/delay, distinct routes, arrival/departure at sinks |
| 2 | `srl-freiburg/pedsim_ros` | 595 | Pedestrian simulator based on Helbing's social force model | Agents have **goals/waypoints**, varied speeds, **social groups** (pairs), **social activities** (pause at a point of interest) |
| 3 | `yuxiang-gao/PySocialForce` | 186 | Extended Social Force Model (NumPy) | **Groups** walking together, obstacle awareness, individual desired velocities |
| 4 | `MengeCrowdSim/Menge` | 157 | Crowd simulation framework | Agent profiles + goals + **spawn/clear zones**; reusable agent templates rather than hand-placed actors |
| 5 | `johnroper100/CrowdMaster` | 139 | Crowd simulation for Blender | Crowd distributed over lanes/paths with randomised phase so motion does not look synchronised |
| 6 | `sweriko/Horde` | 112 | Large-scale Three.js crowd demo | Cheap clones + instancing/impostors for background people; keep active mover count small |
| 7 | `PedestrianDynamics/jupedsim` | 106 | Jülich Pedestrian Simulator | **Sources & sinks** at model borders, operational models (collision-free speed), trajectories for behavioural realism |
| 8 | `lo-th/Crowd.lab` | 75 | Lightweight JS crowd engine | Simulation on a worker/light loop; simple agent state machine (seek → arrive → idle) |
| 9 | `trinhthanhtrung/unity-pedestrian-sim` | 56 | Unity pedestrian & crowd simulation | Waypoint routes + animation blending at arrival/departure |
| 10 | `chraibi/cellular_automata` | 53 | Cellular automata for pedestrian dynamics | Discrete route cells; predictable reproducible paths (good for a deterministic game) |

Common pattern across all ten: **people are flows between sources and sinks, not objects that
bounce in place.** Realism comes from distinct routes, speeds, waiting at points of interest,
pairs/groups and people disappearing out of view before returning.

## 2. What was changed in the game (`CustomerSystem.ts`)

- **Ticketed guests** already spawn on the outdoor path and walk in via the porch; they now also
  walk *out* past the porch to the far path (`z ≈ 15.4`) before removal, instead of vanishing at
  the doorway.
- **Ambient flow (5 walkers, existing customer prototypes + blob shadows)**:
  - West → east frontage pass-by along the lawn edge (`loop: recycle`): leaves the frame at
    `x = +13.5`, is hidden `4.5 s`, then re-enters from `x = -13.5`.
  - A **walking pair** east → west on the outer lane (offset lanes + staggered start delay).
  - **Two visitors** walk from the far path (`z ≈ 18.2`, behind the exterior camera) up to the
    entrance porch, pause (2.3 s / 1.8 s) looking inside, then turn back out and return later.
  - Each route has its own speed (1.0–1.16 m/s) and phase; recycled walkers reappear after a
    staggered hidden delay so the outside never looks empty or synchronised.
- **Deterministic & cheap**: no new GLBs, no pathfinding dependency, 5 skinned clones; ticketed
  guests remain the only actors that enter the building and transact.

## 3. Guardrails respected

- No network, no external assets, no change to the queue simulation domain or staff invariants.
- Ambient walkers are **not** ticketed actors: `actorCount`, seats, queues, E2E checks unchanged.
- Exterior path/lawn only: walkers never cross the glass or the doorway; visitors pause outside.

## 4. Verification

- `npm test` (151 tests / 28 files), `e2e_check`, `shift_check`, `exterior_labels_check`.
- `renders/qa/exterior_flow_1.png` & `exterior_flow_2.png`: passers-by, walking pair and a visitor
  paused at the door; walker positions logged over time (frontage moving, path visitor reversal).
- `exterior_labels_check.mjs` asserts 5 exterior walkers outside the entrance (z > 10) and all
  17 staff labels visible with zero overlaps.
