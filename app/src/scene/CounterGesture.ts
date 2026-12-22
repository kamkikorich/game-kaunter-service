import * as THREE from 'three';
import type { CounterIncident } from '../game/counterIncident';

export function aimJoint(bones: THREE.Object3D[], index: number, direction: THREE.Vector3, weight: number) {
  const joint = bones[index];
  const parent = joint.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
  const current = bones[index + 1].position.clone().normalize().applyQuaternion(joint.quaternion);
  const target = direction.normalize().applyQuaternion(parent);
  const turn = new THREE.Quaternion().setFromUnitVectors(current, target);
  joint.quaternion.slerp(turn.multiply(joint.quaternion), weight);
}


// Add a brief pose over Talk, restoring the mixer pose before every animation tick.
// The guest faces the counter (-Z). The raised hand never travels across the desk.
export class CounterGesture {
  private readonly bones: THREE.Object3D[] = [];
  private readonly rest: THREE.Quaternion[] = [];
  private readonly sheets: THREE.Mesh[] = [];
  private elapsed = 0;
  private readonly ring = new THREE.Mesh(
    new THREE.RingGeometry(.42, .48, 32),
    new THREE.MeshBasicMaterial({color:0xff452d, transparent:true, depthWrite:false}),
  );

  constructor(readonly actor: THREE.Group, readonly kind: CounterIncident) {
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = .025;
    actor.add(this.ring);
    for (const name of ['upperarm_r', 'lowerarm_r', 'hand_r']) {
      const bone = actor.getObjectByName(name);
      if (!bone) break;
      this.bones.push(bone);
      this.rest.push(bone.quaternion.clone());
    }
    if (kind === 'fist' && this.bones.length === 3) {
      for (const finger of ['index', 'middle', 'ring', 'pinky']) {
        for (let n = 1; n <= 3; n++) {
          const joint = actor.getObjectByName(finger + '_0' + n + '_r');
          if (joint) {
            this.bones.push(joint);
            this.rest.push(joint.quaternion.clone());
          }
        }
      }
    }
    if (kind === 'papers') {
      const geometry = new THREE.PlaneGeometry(0.22, 0.31);
      for (const color of [0xfff5df, 0x94d7ff, 0xffffff]) {
        const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
        mesh.name = 'incident-sheet';
        mesh.visible = false;
        actor.add(mesh);
        this.sheets.push(mesh);
      }
    }
  }

  restore() {
    this.bones.forEach((b, i) => b.quaternion.copy(this.rest[i]));
  }

  dispose() {
    this.restore();
    this.actor.remove(this.ring);
    this.ring.geometry.dispose();
    this.ring.material.dispose();
    this.sheets[0]?.geometry.dispose();
    for (const sheet of this.sheets) {
      this.actor.remove(sheet);
      (sheet.material as THREE.Material).dispose();
    }
  }

  update(dt: number) {
    this.elapsed += dt;
    const t = this.elapsed;
    this.ring.scale.setScalar(1 + .08 * Math.sin(t * 6));
    this.bones.forEach((b, i) => this.rest[i].copy(b.quaternion));
    if (this.bones.length >= 3) {
      const raised = this.kind === 'fist';
      const throwing = this.kind === 'papers';
      const reach = throwing ? Math.sin(Math.min(Math.PI, t * 4.8)) : 0;
      const weight = Math.min(1, t * 5) * (throwing ? Math.max(0, 1 - Math.max(0, t - .6) * 2) : 1);
      for (let i = 3; i < this.bones.length; i++) {
        this.bones[i].rotateX(weight * [1.05, 1.25, .85][i % 3]);
      }
      aimJoint(this.bones, 0, new THREE.Vector3(.62, raised ? .16 : -.5, -.55 - reach), weight);
      aimJoint(this.bones, 1, new THREE.Vector3(-.25, raised ? 1 : .4 + .15 * Math.sin(t * 6), raised ? -.22 : -.8), weight);
    }
    this.sheets.forEach((sheet, i) => {
      const age = t - .26 - .055 * i;
      if (age < 0) return;
      const u = Math.min(1, age / (.68 + i * .065));
      sheet.visible = true;
      // Fan out, flutter down and settle on the desktop at 1.02 m.
      sheet.position.set(-.25 + (i - 1) * u * .38, (1.41 - .38 * u + 2.3 * u * (1 - u)) / this.actor.scale.y, .42 + u * (.4 + i * .07));
      sheet.rotation.set(-Math.PI / 2 + (1 - u) * Math.sin(10 * u + i), 0, u * (i - 1) * 2.6);
    });
  }
}
