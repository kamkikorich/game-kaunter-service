import { readFile } from 'node:fs/promises';
import { Box3, MeshBasicMaterial, Scene, Vector3, type Object3D } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, expect, it } from 'vitest';
import { COORDINATOR_ARCHETYPE, CUSTOMER_ARCHETYPES } from '../src/data/roster';
import type { CharacterLibrary } from '../src/scene/CharacterLibrary';
import { CustomerSystem } from '../src/scene/CustomerSystem';
import { FloorPlayer } from '../src/scene/FloorPlayer';
import { createPublicNavPlan } from '../src/scene/publicNav';
import { COUNTER_STAFF_CONFIG, QueueSimulation, scenarioById } from '../src/sim/queue';

const library: CharacterLibrary = new Map();
const nav = createPublicNavPlan();

beforeAll(async () => {
  // Use the shipping rig, animation and mesh. Only image decoding needs a browser.
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => ({
    name: 'GeometryOnly', loadMaterial: async () => new MeshBasicMaterial(),
  }));
  for (const id of [COORDINATOR_ARCHETYPE, ...CUSTOMER_ARCHETYPES]) {
    const bytes = await readFile(new URL(`../../assets/gltf/characters/${id}.glb`, import.meta.url));
    const { scene, animations } = await loader.parseAsync(bytes.buffer as ArrayBuffer, '');
    library.set(id, {
      id, scene, clips: new Map(animations.map(c => [c.name, c])),
      duration: new Map(animations.map(c => [c.name, c.duration])),
    });
  }
});

// Precise mode uses getVertexPosition, including the current skin deformation.
function height(model: Object3D) {
  model.parent!.updateMatrixWorld(true);
  return new Box3().setFromObject(model, true).getSize(new Vector3()).y;
}

it('keeps the coordinator within 8% of every standing ticket variant', () => {
  const scene = new Scene();
  const player = new FloorPlayer(library, nav, scene);
  const guests = new CustomerSystem(library, scene, nav);
  const snap = new QueueSimulation(scenarioById('shift'), {
    counters: COUNTER_STAFF_CONFIG, seatIds: [...nav.seats.keys()], queueCapacity: 3, overflowCapacity: 4,
  }).getSnapshot();
  // Four models and five variations repeat after 20 tickets. Serving uses the
  // standing Talk clip without creating the canvas-based waiting chips.
  snap.tickets = Array.from({ length: 20 }, (_, i) => ({
    ...snap.tickets[0], id: String(i + 1), sequence: i + 1, state: 'serving', seeded: true,
  }));
  guests.sync(snap);
  guests.update(0.05);
  const coordinator = height(player.rig.container.children[0]);
  expect(coordinator).toBeCloseTo(1.446, 2);
  for (const { id } of snap.tickets) {
    const customer = scene.getObjectByName('customer_' + id)!;
    const standing = height(customer.children[0]);
    expect(Math.abs(coordinator / standing - 1), id).toBeLessThanOrEqual(0.08);
  }
});

it('keeps the file in the right hand through a walk, turn and stop', () => {
  const player = new FloorPlayer(library, nav, new Scene());
  player.showFile(true);
  const folder = player.folder;
  expect(player.halo.geometry.parameters.outerRadius).toBe(0.30);
  expect(folder.parent?.name).toBe('hand_r');
  const thumb = player.rig.container.getObjectByName('thumb_03_r')!;
  const grip = () => folder.worldToLocal(thumb.getWorldPosition(new Vector3()));
  const start = grip();
  expect(Math.abs(start.x)).toBeLessThan(0.025);
  expect(start.y).toBeCloseTo(0.11, 1);
  expect(player.walk({ x: -1.64, z: 2.72 }, { kind: 'deliver', counterId: 'counter_1' })).toBe(true);
  for (let i = 0; i < 30; i++) {
    player.update(0.05);
    expect(grip().distanceTo(start)).toBeLessThan(0.002);
  }
  expect(player.destination).toBeNull();
  player.reset();
  expect(folder.visible).toBe(false);
});
