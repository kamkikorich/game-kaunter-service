import * as THREE from 'three';
import { ARRIVAL, RESPONSE_LENGTH, RETURN_AT, type Dispatch, type ResponderRole } from '../game/incidentResponse';
import { instantiateCharacter, type ActorRig, type CharacterLibrary } from './CharacterLibrary';
import type { BlobShadowSystem } from './BlobShadowSystem';
import type { Vec2 } from './navGrid';
import type { PublicNavPlan } from './publicNav';

// The open aisle runs between the counter stands and the front seats. The supervisor
// meets complainants beside their numbered place. Neither role occupies a service spot.
export function responseRoute(nav: PublicNavPlan, counterId: string | null, target: Vec2 | null) {
  const desk = counterId && nav.counterStands[counterId];
  const side = desk ? Math.sign(desk.x) : target && target.x < -.5 ? -1 : 1;
  const lane = { x: side * .88, z: Math.max(3.7, Math.min(6.25, target?.z ?? 4.05)) };
  const end = desk ? { x: desk.x - side * .98, z: 3.23 } : lane;
  return [{ x: side * 6.3, z: 3.52 }, { x: side * 1.5, z: 3.52 }, end];
}

export function responsePosition(path: Vec2[], age: number) {
  const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
  const lengths = path.slice(1).map((p, i) => distance(path[i], p));
  const fraction = THREE.MathUtils.clamp(Math.min(age, RESPONSE_LENGTH - age) / ARRIVAL, 0, 1);
  let left = fraction * lengths.reduce((sum, value) => sum + value, 0);
  for (let i = 0; i < lengths.length; i++) {
    const a = path[i], b = path[i+1];
    if (left <= lengths[i] || i === lengths.length - 1) {
      const u = Math.min(1, left / lengths[i]);
      return { x: a.x + (b.x-a.x)*u, z: a.z + (b.z-a.z)*u,
        yaw: Math.atan2(b.x-a.x,b.z-a.z) + (age >= RETURN_AT ? Math.PI : 0) };
    }
    left -= lengths[i];
  }
  throw new Error('Missing response route');
}

function outfit(library: CharacterLibrary, role: ResponderRole) {
  const guard = role === 'guard';
  const rig = instantiateCharacter(library.get(guard ? 'staff_johan' : 'staff_alicia')!);
  const root = rig.container;
  root.name = 'response_' + role;
  root.visible = false;
  // Clone only the uniform material. Never recolour a staff prototype or borrow its ID badge.
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.name.includes('_strap')) o.visible = false;
    if (o.name === 'Outfit') {
      o.material = o.material.clone();
      o.material.map = null;
      o.material.color.setHex(guard ? 0x173968 : 0x087c78);
    }
  });
  const accent = new THREE.MeshBasicMaterial({color:guard ? 0xffd563 : 0x56ffe0});
  const ring = new THREE.Mesh(new THREE.RingGeometry(.31,.36,32), accent);
  ring.rotation.x = -Math.PI/2;
  ring.position.y = .028;
  root.add(ring);
  if (guard) {
    const cap = new THREE.Group();
    cap.name = 'guard_cap';
    const fabric = new THREE.MeshStandardMaterial({ color:0x0b2142 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(.115,.106,.089,16),fabric);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(.111,.11,.017,16),accent);
    stripe.position.y = -.019;
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(.098,.098,.012,16),fabric);
    visor.scale.z = .78;
    visor.position.set(0,-.038,.09);
    cap.add(crown,stripe,visor);
    root.add(cap);
  }
  return rig;
}

/** Extra lobby roles. Their positions use the shift clock so pausing freezes the route. */
export class ResponseTeam {
  private readonly rigs: Record<ResponderRole,ActorRig>;
  private readonly head: THREE.Object3D;
  private readonly cap: THREE.Object3D;
  private path: Vec2[] = [];
  private call: Dispatch | null = null;
  private lastTime = 0;
  active: ActorRig | null = null;
  phase: 'coming' | 'helping' | 'returning' | null = null;

  constructor(library: CharacterLibrary, private nav: PublicNavPlan, scene: THREE.Scene, shadows: BlobShadowSystem) {
    this.rigs = { guard: outfit(library,'guard'), supervisor: outfit(library,'supervisor') };
    this.head = this.rigs.guard.container.getObjectByName('head')!;
    this.cap = this.rigs.guard.container.getObjectByName('guard_cap')!;
    for (const rig of Object.values(this.rigs)) {
      scene.add(rig.container);
      shadows.register(rig.container, .46);
    }
  }

  reset() {
    if (this.active) this.active.container.visible = false;
    this.active = this.phase = this.call = null;
  }

  sync(call: Dispatch | null, time: number, guest: Vec2 | null) {
    if (this.call !== call) {
      this.reset();
      if (!call) return;
      this.call = call;
      this.active = this.rigs[call.role];
      this.path = responseRoute(this.nav, call.counterId, guest);
      this.lastTime = call.started;
    }
    if (!call || !this.active) return;
    const { container, animator } = this.active;
    const age = time - call.started;
    const dt = Math.max(0, time - this.lastTime);
    this.lastTime = time;
    const first = !container.visible;
    container.visible = true;
    const p = responsePosition(this.path, age);
    container.position.set(p.x, 0, p.z);
    this.phase = age < ARRIVAL ? 'coming' : age < RETURN_AT ? 'helping' : 'returning';
    const face = call.counterId ? this.nav.counterStands[call.counterId] : guest;
    const talking = this.phase === 'helping';
    const yaw = talking && face ? Math.atan2(face.x-p.x,face.z-p.z) : p.yaw;
    const delta = yaw - container.rotation.y;
    container.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (first ? 1 : 1 - Math.exp(-13 * dt));
    animator.play(talking ? 'Talk' : 'Walk', {fade:first ? 0 : .14, timeScale:talking ? 1 : 1.18});
    animator.update(dt);
    if (call.role === 'guard') {
      this.head.getWorldPosition(this.cap.position);
      container.worldToLocal(this.cap.position);
      this.cap.position.y += .195;
      this.cap.position.z -= .022;
    }
  }
}
