import * as THREE from 'three';
import { aimJoint } from './CounterGesture';
import type { Vec2 } from './navGrid';

/** A small reusable 3D prop. The display and lens are coloured surfaces only. */
export class WitnessPhone {
  readonly prop = new THREE.Group();
  private joints: THREE.Object3D[] = [];
  private previous: THREE.Quaternion[] = [];
  private age = 0;
  private actor: THREE.Group | null = null;
  private target: Vec2 | null = null;

  constructor() {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(.089, .17, .014), new THREE.MeshStandardMaterial({ color: 0x14202c }));
    const display = new THREE.Mesh(new THREE.PlaneGeometry(.078, .154), new THREE.MeshBasicMaterial({color:0x67e6fa}));
    display.position.z = .008;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.013, 10), new THREE.MeshBasicMaterial({color:0x80aabd}));
    lens.rotation.y = Math.PI;
    lens.position.set(-.025, .057, -.008);
    this.prop.add(shell, display, lens);
    this.prop.name = 'witness_phone';
    this.prop.visible = false;
  }

  restore() {
    this.joints.forEach((joint, i) => joint.quaternion.copy(this.previous[i]));
  }

  attach(actor: THREE.Group | null, target: Vec2 | null) {
    if (this.actor === actor && this.target === target) return;
    this.restore();
    this.prop.removeFromParent();
    this.prop.visible = false;
    this.age = 0;
    this.actor = actor;
    this.target = target;
    this.joints = [];
    if (!actor || !target) return;
    for (const name of ['upperarm_r', 'lowerarm_r', 'hand_r']) {
      const joint = actor.getObjectByName(name);
      if (!joint) { this.joints = []; return; }
      this.joints.push(joint);
    }
    this.previous = this.joints.map(j => j.quaternion.clone());
    actor.add(this.prop);
  }

  update(dt: number) {
    if (!this.actor || !this.target || this.joints.length !== 3) return;
    this.age += dt;
    this.joints.forEach((j, i) => this.previous[i].copy(j.quaternion));
    const { x, z } = this.actor.position;
    const towards = new THREE.Vector3(this.target.x - x, 0, this.target.z - z).normalize();
    const weight = THREE.MathUtils.smoothstep(this.age, 0, .48);
    aimJoint(this.joints, 0, new THREE.Vector3(.24 + towards.x * .55, -.12, -.72), weight);
    aimJoint(this.joints, 1, new THREE.Vector3(towards.x * .45 - .32, .86, -.34), weight);
    this.joints[2].getWorldPosition(this.prop.position);
    this.actor.worldToLocal(this.prop.position);
    this.prop.position.y += .075;
    this.prop.rotation.y = Math.atan2(-towards.x, -towards.z) - this.actor.rotation.y;
    this.prop.visible = true;
  }
}
