import * as THREE from 'three';
import { getBlobShadowTexture } from './CharacterLibrary';

interface BlobEntry {
  object: THREE.Object3D;
  radius: number;
}

/**
 * One dynamic instanced mesh for all actor contact shadows.
 *
 * The previous renderer drew one transparent plane per actor. In a busy queue that costs
 * dozens of additional draw calls. This system keeps the same soft contact-shadow look but
 * batches every actor shadow into a single instanced draw, updating transforms once per frame.
 */
export class BlobShadowSystem {
  readonly mesh: THREE.InstancedMesh;
  private readonly entries = new Map<string, BlobEntry>();
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly worldScale = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();

  constructor(scene: THREE.Scene, capacity = 72) {
    const geometry = new THREE.PlaneGeometry(2, 2);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      map: getBlobShadowTexture(),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      toneMapped: false,
    });
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.name = 'instanced_actor_blob_shadows';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
  }

  register(object: THREE.Object3D, radius: number): void {
    this.entries.set(object.uuid, { object, radius });
  }

  unregister(object: THREE.Object3D): void {
    this.entries.delete(object.uuid);
  }

  clear(): void {
    this.entries.clear();
    this.mesh.count = 0;
  }

  setOpacity(opacity: number): void {
    const material = this.mesh.material as THREE.MeshBasicMaterial;
    material.opacity = opacity;
  }

  update(): void {
    let index = 0;
    const capacity = this.mesh.instanceMatrix.count;
    for (const entry of this.entries.values()) {
      if (index >= capacity) break;
      if (!entry.object.parent || !entry.object.visible) continue;
      entry.object.getWorldPosition(this.position);
      entry.object.getWorldScale(this.worldScale);
      // Contact shadows stay on the floor even when a seated actor container has a small lift.
      this.position.y = 0.014;
      const radius = entry.radius * Math.max(0.75, this.worldScale.x);
      this.scale.set(radius, 1, radius);
      this.matrix.compose(this.position, this.quaternion, this.scale);
      this.mesh.setMatrixAt(index, this.matrix);
      index += 1;
    }
    this.mesh.count = index;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
