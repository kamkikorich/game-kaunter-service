import * as THREE from 'three';

export type ServiceFeedbackTone = 'gold' | 'sky';

const PALE = new THREE.Color('#fff4d8');
const COLORS = { gold: new THREE.Color('#e6ae50'), sky: new THREE.Color('#78dcf4') };
const PARTICLES = 7;
const MAX_BURSTS = 3;
const LIFETIME = 0.56;

/** A short, depth-tested burst at the action, batched into one draw when active. */
export class ServiceFeedback {
  private readonly mesh: THREE.InstancedMesh;
  private readonly bursts: { position: THREE.Vector3; tone: ServiceFeedbackTone; age: number }[] = [];
  private readonly particle = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      PARTICLES * MAX_BURSTS,
    );
    this.mesh.name = 'service_feedback';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  burst(position: THREE.Vector3, tone: ServiceFeedbackTone): void {
    if (this.bursts.length === MAX_BURSTS) this.bursts.shift();
    this.bursts.push({ position, tone, age: 0 });
  }

  clear(): void {
    this.bursts.length = 0;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }

  update(dt: number): void {
    if (!this.bursts.length) return;
    let index = 0;
    for (const burst of this.bursts) {
      burst.age += dt;
      if (burst.age >= LIFETIME) continue;
      const t = burst.age / LIFETIME;
      const spread = 0.06 + (1 - (1 - t) ** 2) * 0.34;
      const scale = 0.038 * Math.min(1, (1 - t) * 3);
      for (let i = 0; i < PARTICLES; i++) {
        const angle = i * (2 * Math.PI / PARTICLES);
        const radius = i % 2 === 0 ? spread : 0.72 * spread;
        this.particle.position.set(
          burst.position.x + Math.cos(angle) * radius,
          burst.position.y + t * (0.50 + 0.12 * (i % 3) - 0.28 * t),
          burst.position.z + Math.sin(angle) * radius * 0.7,
        );
        this.particle.rotation.set(angle, t * 2, angle + t);
        this.particle.scale.set(scale, scale * 1.45, scale);
        this.particle.updateMatrix();
        this.mesh.setMatrixAt(index, this.particle.matrix);
        this.mesh.setColorAt(index, i % 3 === 0 ? PALE : COLORS[burst.tone]);
        index++;
      }
    }
    while (this.bursts[0]?.age >= LIFETIME) this.bursts.shift();
    this.mesh.count = index;
    this.mesh.visible = index > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
