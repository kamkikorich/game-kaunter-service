import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const CHARACTER_CLIPS = ['Idle', 'Walk', 'SitIdle', 'SitType', 'Talk', 'Serve'] as const;
export type CharacterClip = (typeof CHARACTER_CLIPS)[number];

export interface CharacterPrototype {
  id: string;
  scene: THREE.Group;
  clips: Map<string, THREE.AnimationClip>;
  duration: Map<string, number>;
}

export interface ResourceSharingStats {
  texturesBefore: number;
  texturesAfter: number;
  materialsBefore: number;
  materialsAfter: number;
}

export interface CharacterLibrary extends Map<string, CharacterPrototype> {
  resourceSharing?: ResourceSharingStats;
}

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
  loader.setMeshoptDecoder(MeshoptDecoder);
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
  library.resourceSharing = shareCharacterResources(library);
  return library;
}

const TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'] as const;

function textureFingerprint(texture: THREE.Texture): string | null {
  // Character texture names are authored/ exported as variant names (skin_m_warm,
  // hair_short03_black, f_suit_cream). Unnamed textures are never deduplicated.
  if (!texture.name) return null;
  const image = texture.image as { width?: number; height?: number } | undefined;
  return JSON.stringify({
    name: texture.name,
    width: image?.width ?? 0,
    height: image?.height ?? 0,
    colorSpace: texture.colorSpace,
    wrapS: texture.wrapS,
    wrapT: texture.wrapT,
    flipY: texture.flipY,
    channel: texture.channel,
    repeat: texture.repeat.toArray(),
    offset: texture.offset.toArray(),
    rotation: texture.rotation,
  });
}

function materialFingerprint(material: THREE.Material): string {
  const m = material as THREE.MeshStandardMaterial;
  const textures: Record<string, string> = {};
  for (const slot of TEXTURE_SLOTS) {
    const texture = (m as unknown as Record<string, THREE.Texture | null | undefined>)[slot];
    if (texture) textures[slot] = texture.uuid;
  }
  return JSON.stringify({
    name: m.name,
    type: m.type,
    color: m.color?.getHex(),
    emissive: m.emissive?.getHex(),
    emissiveIntensity: m.emissiveIntensity,
    roughness: m.roughness,
    metalness: m.metalness,
    envMapIntensity: m.envMapIntensity,
    opacity: m.opacity,
    transparent: m.transparent,
    alphaTest: m.alphaTest,
    side: m.side,
    depthWrite: m.depthWrite,
    vertexColors: m.vertexColors,
    flatShading: m.flatShading,
    textures,
  });
}

/**
 * Deduplicate the repeated embedded textures/materials across independently loaded character GLBs.
 * Every prototype remains self-contained on disk, but at runtime the same named variant shares one
 * Three.js texture object and, when the full material fingerprint matches, one material instance.
 */
function shareCharacterResources(library: CharacterLibrary): ResourceSharingStats {
  const textureCache = new Map<string, THREE.Texture>();
  const materialCache = new Map<string, THREE.Material>();
  const texturesBefore = new Set<THREE.Texture>();
  const texturesAfter = new Set<THREE.Texture>();
  const materialsBefore = new Set<THREE.Material>();
  const materialsAfter = new Set<THREE.Material>();

  const canonicalTexture = (texture: THREE.Texture): THREE.Texture => {
    texturesBefore.add(texture);
    const key = textureFingerprint(texture);
    if (!key) {
      texturesAfter.add(texture);
      return texture;
    }
    const cached = textureCache.get(key);
    if (cached) {
      texturesAfter.add(cached);
      return cached;
    }
    textureCache.set(key, texture);
    texturesAfter.add(texture);
    return texture;
  };

  const remapMaterial = (material: THREE.Material): THREE.Material => {
    materialsBefore.add(material);
    const record = material as unknown as Record<string, THREE.Texture | null | undefined>;
    for (const slot of TEXTURE_SLOTS) {
      if (record[slot]) record[slot] = canonicalTexture(record[slot]!);
    }
    const key = materialFingerprint(material);
    const cached = materialCache.get(key);
    if (cached) {
      materialsAfter.add(cached);
      return cached;
    }
    materialCache.set(key, material);
    materialsAfter.add(material);
    return material;
  };

  for (const prototype of library.values()) {
    prototype.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!(mesh as unknown as { isMesh?: boolean }).isMesh) return;
      if (Array.isArray(mesh.material)) mesh.material = mesh.material.map((material) => remapMaterial(material));
      else if (mesh.material) mesh.material = remapMaterial(mesh.material);
    });
  }

  return {
    texturesBefore: texturesBefore.size,
    texturesAfter: texturesAfter.size,
    materialsBefore: materialsBefore.size,
    materialsAfter: materialsAfter.size,
  };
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
    const skinned = mesh as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh) {
      // Keep frustum culling enabled: walking is moved by the actor container, while the
      // clips themselves are in-place. A small safety margin covers seated/typing poses.
      skinned.computeBoundingSphere();
      if (skinned.boundingSphere) skinned.boundingSphere.radius = Math.max(skinned.boundingSphere.radius * 1.12, 1.05);
      mesh.frustumCulled = true;
    } else {
      mesh.frustumCulled = false;
    }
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
  private static nextStridePhase = 0;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private durations = new Map<string, number>();
  private currentName: string | null = null;
  private accumulatedDt = 0;
  private stridePhase = CharacterAnimator.nextStridePhase++;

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

  weight(name: CharacterClip): number {
    const action = this.actions.get(name);
    return action?.isRunning() ? action.getEffectiveWeight() : 0;
  }

  setTimeScale(scale: number): void {
    if (this.currentName) this.actions.get(this.currentName)?.setEffectiveTimeScale(scale);
  }

  /**
   * Advance the animation clock. LOW quality may call this with stride 2 so only half of
   * the cast evaluates bone matrices each frame; accumulated time preserves animation speed.
   */
  update(dt: number, stride = 1): void {
    if (stride <= 1) {
      const total = this.accumulatedDt + dt;
      this.accumulatedDt = 0;
      this.mixer.update(total);
      return;
    }
    this.accumulatedDt += dt;
    this.stridePhase = (this.stridePhase + 1) % stride;
    if (this.stridePhase === 0) {
      this.mixer.update(this.accumulatedDt);
      this.accumulatedDt = 0;
    }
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

export interface ActorRig {
  container: THREE.Group;
  animator: CharacterAnimator;
}

/** Clone a prototype into a new actor container. Blob shadows are tagged here and batched by BlobShadowSystem. */
export function instantiateCharacter(prototype: CharacterPrototype, opts: { shadowBlob?: boolean; blobRadius?: number } = {}): ActorRig {
  const container = new THREE.Group();
  container.name = `actor_${prototype.id}`;
  const model = cloneSkeleton(prototype.scene) as THREE.Group;
  model.position.set(0, 0, 0);
  container.add(model);
  if (opts.shadowBlob !== false) container.userData.blobShadowRadius = opts.blobRadius ?? 0.48;
  const animator = new CharacterAnimator(model, prototype);
  return { container, animator };
}
