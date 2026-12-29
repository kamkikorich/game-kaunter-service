import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { instantiateCharacter, type CharacterLibrary, type ActorRig } from './CharacterLibrary';
import { NavGrid, type Vec2 } from './navGrid';
import type { PublicNavPlan } from './publicNav';
import { COORDINATOR_ARCHETYPE } from '../data/roster';

export type Destination = { kind: 'floor' } | { kind: 'collect'; ticketId: string } | { kind: 'deliver'; counterId: string };

// Leave room for shoulders around the seats, queue and the two occupied service spots.
export function lobbyPaths(nav: PublicNavPlan): NavGrid {
  return new NavGrid({ x0: -4.7, x1: 4.7, z0: 2.5, z1: 8.3 }, 0.1, (x, z) =>
    [0, 0.19, -0.19].every(dx => [0.19, -0.19, 0].every(dz => nav.grid.isWalkablePoint({ x: x + dx, z: z + dz }))) &&
    !(Math.abs(x) < 0.46 && z >= 3.65 && z <= 6.7) &&
    !(Math.abs(Math.abs(x) - 2.42) < 0.45 && z < 3.18));
}

const TEAL = 0x19e4ce;
const GOLD = 0xffb632;

function ring(radius: number, color: number) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(radius - 0.05, radius, 40),
    new THREE.MeshBasicMaterial({ color, toneMapped: false, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.032;
  return mesh;
}

/** One reusable coordinator rig, separate from counter staff and queue occupants. */
export class FloorPlayer {
  readonly rig: ActorRig;
  readonly marker = ring(0.26, GOLD);
  readonly halo = ring(0.30, TEAL);
  private readonly paths: NavGrid;
  readonly folder = new THREE.Group();
  private path: Vec2[] = [];
  destination: Destination | null = null;

  constructor(library: CharacterLibrary, nav: PublicNavPlan, scene: THREE.Scene) {
    this.paths = lobbyPaths(nav);
    this.rig = instantiateCharacter(library.get(COORDINATOR_ARCHETYPE)!);
    this.rig.container.name = 'floor_coordinator';
    // 1.522 m in Idle before scaling, 1.446 m in the queue (including hair and shoes).
    const { container, animator } = this.rig;
    container.scale.setScalar(0.95);
    container.add(this.halo);
    scene.add(container, this.marker);
    this.reset();

    const cover = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.22, 0.30, 1, 0.004),
      new THREE.MeshStandardMaterial({ color: 0xffaa24, roughness: 0.68, emissive: 0x602500 }));
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.23, 0.27),
      new THREE.MeshStandardMaterial({ color: 0xfff9ed }));
    paper.position.y = 0.011;
    const spine = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.035, 0.30, 1, 0.003),
      new THREE.MeshStandardMaterial({ color: 0x123e64 }));
    spine.position.y = -0.093;
    this.folder.add(cover, paper, spine);

    // Fit the top edge between the thumb and index finger once in Idle.
    // attach() preserves that pose and inherits the wrist's motion during Walk.
    animator.update(0);
    const hand = container.getObjectByName('hand_r')!;
    const index = hand.getObjectByName('index_02_r')!;
    const thumb = hand.getObjectByName('thumb_03_r')!;
    index.getWorldPosition(this.folder.position);
    this.folder.position.lerp(thumb.getWorldPosition(new THREE.Vector3()), 0.5);
    container.worldToLocal(this.folder.position);
    this.folder.position.add(new THREE.Vector3(-0.016, -0.127, -0.025));
    container.add(this.folder);
    hand.attach(this.folder);
  }

  reset(): void {
    this.stop();
    this.showFile(false);
    this.rig.container.visible = false;
    this.rig.container.position.set(-1.25, 0, 4.48);
    this.rig.container.rotation.y = 0.55;
    this.rig.animator.play('Idle', { fade: 0 });
  }

  stop(): void {
    this.destination = null;
    this.path.length = 0;
    this.marker.visible = false;
    this.rig.animator.play('Idle', { fade: 0.12 });
  }

  walk(point: Vec2, target: Destination): boolean {
    const goal = this.paths.nearestWalkableCell(point, 5);
    if (!goal || Math.hypot(goal.point.x - point.x, goal.point.z - point.z) > 0.55) return false;
    const {x, z} = this.rig.container.position;
    const path = this.paths.findPath({x, z}, goal.point);
    if (!path) return false;
    this.path = path.length === 1 ? path : path.slice(1);
    this.destination = target;
    this.marker.position.set(goal.point.x, 0.035, goal.point.z);
    this.marker.visible = true;
    this.rig.animator.play('Walk', { fade: 0.11, timeScale: 1.35 });
    return true;
  }

  showFile(visible: boolean): void {
    this.folder.visible = visible;
    this.halo.material.color.setHex(visible ? GOLD : TEAL);
  }

  update(seconds: number): Destination | null {
    const {container, animator} = this.rig;
    animator.update(seconds);
    const pos = container.position;
    let remaining = seconds * 2.65;
    while (this.path.length && remaining > 0) {
      const p = this.path[0];
      const dx = p.x - pos.x, dz = p.z - pos.z;
      const length = Math.hypot(dx, dz);
      if (length > 0.001) container.rotation.y = Math.atan2(dx, dz);
      if (length > remaining) {
        pos.x += dx * remaining / length;
        pos.z += dz * remaining / length;
        return null;
      }
      pos.set(p.x, 0, p.z);
      this.path.shift();
      remaining -= length;
    }
    if (!this.destination || this.path.length) return null;
    const reached = this.destination;
    this.stop();
    if (reached.kind === 'deliver') container.rotation.y = Math.PI;
    if (reached.kind === 'collect') container.rotation.y = pos.x < 0 ? Math.PI / 2 : -Math.PI / 2;
    return reached;
  }
}
