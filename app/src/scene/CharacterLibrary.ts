import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

export const CHARACTER_CLIPS = ['Idle', 'Walk', 'SitIdle', 'SitType', 'Talk', 'Serve'] as const;
export type CharacterClip = (typeof CHARACTER_CLIPS)[number];

export interface CharacterPrototype {
  id: string;
  scene: THREE.Group;
  clips: Map<string, THREE.AnimationClip>;
  duration: Map<string, number>;
}

export type CharacterLibrary = Map<string, CharacterPrototype>;

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

/**
 * Loads every prototype GLB once. Clones share geometry/textures but get their own skeleton
 * (via SkeletonUtils.clone) and animation mixer.
 */
export async function loadCharacterLibrary(
  ids: readonly string[],
  onProgress?: (loaded: number, total: number) => void,
): Promise<CharacterLibrary> {
  const loader = new GLTFLoader();
  const library: CharacterLibrary = new Map();
  let loaded = 0;
  const total = ids.length;
  const batchSize = 4;
  for (let start = 0; start < ids.length; start += batchSize) {
    const batch = ids.slice(start, start + batchSize);
    const gltfs = await Promise.all(batch.map((id) => loader.loadAsync(assetUrl(`characters/${id}.glb`))));
    gltfs.forEach((gltf, i) => {
      const id = batch[i];
      const proto = preparePrototype(id, gltf);
      library.set(id, proto);
      loaded += 1;
      onProgress?.(loaded, total);
    });
  }
  return library;
}

function preparePrototype(id: string, gltf: GLTF): CharacterPrototype {
  const clips = new Map<string, THREE.AnimationClip>();
  const duration = new Map<string, number>();
  for (const clip of gltf.animations) {
    clips.set(clip.name, clip);
    duration.set(clip.name, clip.duration);
  }
  gltf.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!(mesh as unknown as { isMesh?: boolean }).isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // skinned meshes translate vertically with seated clips
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of materials) {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m) continue;
      if (m.map) m.map.anisotropy = 4;
      if (m.transparent) {
        // Hair, brows and eyelashes load as alpha-blended cards. Alpha clipping avoids
        // depth-sorting artifacts when several characters overlap in the scene.
        m.alphaTest = 0.32;
        m.transparent = false;
        m.depthWrite = true;
        m.side = THREE.DoubleSide;
      } else {
        m.side = THREE.FrontSide;
      }
      m.envMapIntensity = 0.85;
      m.needsUpdate = true;
    }
  });
  return { id, scene: gltf.scene, clips, duration };
}

export interface AnimationOptions {
  fade?: number;
  timeScale?: number;
  offset?: number;
  restart?: boolean;
}

/** Small wrapper around THREE.AnimationMixer with cross-fades between looping clips. */
export class CharacterAnimator {
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private durations = new Map<string, number>();
  private currentName: string | null = null;

  constructor(root: THREE.Object3D, prototype: CharacterPrototype) {
    this.mixer = new THREE.AnimationMixer(root);
    for (const [name, clip] of prototype.clips) {
      const action = this.mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      this.actions.set(name, action);
      this.durations.set(name, prototype.duration.get(name) ?? clip.duration);
    }
  }

  get current(): string | null {
    return this.currentName;
  }

  play(name: string, options: AnimationOptions = {}): void {
    const next = this.actions.get(name);
    if (!next) return;
    const fade = options.fade ?? 0.28;
    if (this.currentName === name && !options.restart) {
      next.setEffectiveTimeScale(options.timeScale ?? 1);
      return;
    }
    const prev = this.currentName ? this.actions.get(this.currentName) ?? null : null;
    const duration = this.durations.get(name) ?? 1;
    next.reset();
    next.setEffectiveTimeScale(options.timeScale ?? 1);
    next.setEffectiveWeight(1);
    if (options.offset !== undefined) next.time = ((options.offset % duration) + duration) % duration;
    next.play();
    if (prev && prev !== next && fade > 0) {
      prev.fadeOut(fade);
      next.fadeIn(fade);
    } else if (prev && prev !== next) {
      prev.stop();
    }
    this.currentName = name;
  }

  setTimeScale(scale: number): void {
    if (this.currentName) this.actions.get(this.currentName)?.setEffectiveTimeScale(scale);
  }

  update(dt: number): void {
    this.mixer.update(dt);
  }
}

/** Shared soft blob shadow used mainly in Lite mode (when shadow maps are disabled). */
let blobTexture: THREE.Texture | null = null;
export function getBlobShadowTexture(): THREE.Texture {
  if (blobTexture) return blobTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(4, 10, 18, 0.72)');
  g.addColorStop(0.5, 'rgba(4, 10, 18, 0.34)');
  g.addColorStop(1, 'rgba(4, 10, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  blobTexture = new THREE.CanvasTexture(canvas);
  blobTexture.colorSpace = THREE.SRGBColorSpace;
  return blobTexture;
}

export function createBlobShadow(radius = 0.48): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getBlobShadowTexture(),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.014;
  mesh.renderOrder = 2;
  return mesh;
}

export interface ActorRig {
  container: THREE.Group;
  animator: CharacterAnimator;
}

/** Clone a prototype into a new actor container with a soft blob shadow. */
export function instantiateCharacter(prototype: CharacterPrototype, opts: { shadowBlob?: boolean; blobRadius?: number } = {}): ActorRig {
  const container = new THREE.Group();
  container.name = `actor_${prototype.id}`;
  const model = cloneSkeleton(prototype.scene) as THREE.Group;
  model.position.set(0, 0, 0);
  container.add(model);
  if (opts.shadowBlob !== false) container.add(createBlobShadow(opts.blobRadius ?? 0.48));
  const animator = new CharacterAnimator(model, prototype);
  return { container, animator };
}
