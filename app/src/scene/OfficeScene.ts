import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { CAMERA_VIEWS, VIEW_BY_ID, type CameraViewDef } from './cameraViews';
import type { CharacterLibrary } from './CharacterLibrary';
import { StaffSystem } from './StaffSystem';
import { CustomerSystem } from './CustomerSystem';
import { createPublicNavPlan, type PublicNavPlan } from './publicNav';
import { ALL_CHARACTER_ARCHETYPES } from '../data/roster';
import type { QueueSnapshot } from '../sim/queue/types';

export type QualityLevel = 'high' | 'balanced' | 'lite';
export const QUALITY_LABELS: Record<QualityLevel, string> = { high: 'High', balanced: 'Balanced', lite: 'Lite' };

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export interface GpuDetection {
  renderer: string;
  software: boolean;
  webgl2: boolean;
}

/** Detect software rasterizers (SwiftShader/llvmpipe) before choosing the initial quality. */
export function detectGpu(): GpuDetection {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl')) as WebGL2RenderingContext | WebGLRenderingContext | null;
    if (!gl) return { renderer: 'WebGL unavailable', software: true, webgl2: false };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    const software = /swiftshader|llvmpipe|software|softpipe|swangle|basic render/i.test(renderer);
    const webgl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return { renderer, software, webgl2 };
  } catch {
    return { renderer: 'WebGL probe failed', software: true, webgl2: false };
  }
}

interface CameraTween {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
  start: number;
  duration: number;
}

export class OfficeScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly navPlan: PublicNavPlan;
  readonly gpu: GpuDetection;
  quality: QualityLevel;
  environmentRoot: THREE.Group | null = null;
  library: CharacterLibrary | null = null;
  staffSystem: StaffSystem | null = null;
  customerSystem: CustomerSystem | null = null;
  currentViewId = 'entrance';
  cutaway = false;
  onViewChanged: ((viewId: string, cutaway: boolean) => void) | null = null;
  onOrbitStart: (() => void) | null = null;
  private readonly container: HTMLElement;
  private readonly ceilingNodes: THREE.Object3D[] = [];
  private readonly exteriorNodes: THREE.Object3D[] = [];
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private rectLights: THREE.RectAreaLight[] = [];
  private cameraTween: CameraTween | null = null;
  private topMode = false;
  private resizeObserver: ResizeObserver;
  private baseExposure = 1.0;

  constructor(container: HTMLElement, quality: QualityLevel) {
    this.container = container;
    this.quality = quality;
    this.gpu = detectGpu();
    this.navPlan = createPublicNavPlan();
    this.renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'lite',
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = this.baseExposure;
    this.renderer.shadowMap.enabled = quality !== 'lite';
    this.renderer.shadowMap.type = quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of the PERKESO Keningau office prototype');
    this.renderer.domElement.setAttribute('role', 'img');
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 180);
    this.camera.position.set(2.55, 1.78, 8.55);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.7;
    this.controls.panSpeed = 0.7;
    this.controls.minDistance = 1.1;
    this.controls.maxDistance = 22;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.53;
    this.controls.screenSpacePanning = true;
    this.controls.addEventListener('start', () => {
      this.cameraTween = null;
      this.controls.enabled = !this.topMode;
      this.onOrbitStart?.();
    });
    this.setupSky();
    this.setupLights();
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.applyQualitySettings(quality);
    this.setView('entrance', { instant: true, silent: true });
  }

  private setupSky(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#4f7fae');
    grad.addColorStop(0.34, '#86b3d4');
    grad.addColorStop(0.5, '#e7e8dc');
    grad.addColorStop(0.56, '#f3d7b0');
    grad.addColorStop(0.62, '#9fae8e');
    grad.addColorStop(1.0, '#5c6c52');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    const glow = ctx.createRadialGradient(720, 180, 8, 720, 180, 190);
    glow.addColorStop(0, 'rgba(255, 244, 214, 0.95)');
    glow.addColorStop(0.25, 'rgba(255, 232, 190, 0.42)');
    glow.addColorStop(1, 'rgba(255, 232, 190, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(460, 0, 560, 380);
    const sky = new THREE.CanvasTexture(canvas);
    sky.mapping = THREE.EquirectangularReflectionMapping;
    sky.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = sky;
    this.scene.backgroundIntensity = 1.0;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    const envTex = pmrem.fromScene(envScene, 0.045).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.28;
    (envScene as unknown as { dispose?: () => void }).dispose?.();
    pmrem.dispose();
  }

  private setupLights(): void {
    this.hemi = new THREE.HemisphereLight(0xdcecff, 0x6d6252, 0.18);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 1.45);
    this.sun.position.set(-13, 16.5, 22);
    this.sun.target.position.set(0, 0, 0.6);
    this.scene.add(this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -19; sc.right = 19; sc.top = 19; sc.bottom = -19; sc.near = 1; sc.far = 70;
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2.5;
    RectAreaLightUniformsLib.init();
    // Soft ceiling fills positioned to mirror the Blender area-light rig.
    const defs: Array<[string, number, number, number, number, number, number, number, number, number, number?]> = [
      // x, y, z, width, height, targetX, targetY, targetZ, intensity, color
      ['publicCenter', 0, 3.04, 5.2, 8.0, 5.2, 0, 0, 5.0, 1.7, 0xffe3c2],
      ['publicLeft', -8.0, 3.04, 4.9, 3.8, 3.8, -8.0, 0, 4.9, 1.3, 0xffe3c2],
      ['publicRight', 8.0, 3.04, 4.9, 3.8, 3.8, 8.0, 0, 4.9, 1.3, 0xffe3c2],
      ['counters', 0, 2.35, 1.7, 6.2, 1.0, 0, 0.55, 1.7, 3.0, 0xffd6aa],
      ['staffCenter', 0, 3.04, -1.8, 8.4, 5.4, 0, 0, -1.8, 1.65, 0xffe7cc],
      ['staffLeftWing', -9.0, 3.04, -1.7, 4.2, 5.0, -9.0, 0, -1.7, 1.25, 0xffe7cc],
      ['staffRightWing', 9.0, 3.04, -1.7, 4.2, 5.0, 9.0, 0, -1.7, 1.25, 0xffe7cc],
      ['pantry', 0, 3.04, -7.0, 5.0, 3.4, 0, 0, -7.0, 1.4, 0xffe3c2],
      ['manager', -9.0, 3.04, -7.0, 4.4, 3.2, -9.0, 0, -7.0, 1.35, 0xffdfb8],
      ['archive', 9.0, 3.04, -7.0, 4.6, 3.2, 9.0, 0, -7.0, 1.5, 0xffe9d4],
    ];
    for (const [name, x, y, z, w, h, tx, ty, tz, intensity, color] of defs) {
      const light = new THREE.RectAreaLight(color ?? 0xffe3c2, intensity, w, h);
      light.name = name;
      light.position.set(x, y, z);
      light.lookAt(tx, ty, tz);
      this.scene.add(light);
      this.rectLights.push(light);
    }
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(this.pixelRatioFor(this.quality));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private pixelRatioFor(q: QualityLevel): number {
    const dpr = window.devicePixelRatio || 1;
    if (q === 'high') return Math.min(dpr, 2);
    if (q === 'balanced') return Math.min(dpr, 1.25);
    return Math.min(dpr, 0.82);
  }

  private applyQualitySettings(q: QualityLevel): void {
    this.renderer.setPixelRatio(this.pixelRatioFor(q));
    const shadows = q !== 'lite';
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.sun.castShadow = shadows;
    const size = q === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMappingExposure = q === 'lite' ? this.baseExposure + 0.12 : this.baseExposure;
  }

  setQuality(q: QualityLevel): void {
    this.quality = q;
    this.applyQualitySettings(q);
    this.resize();
  }

  private setupExposureForSoftware(q: QualityLevel): void {
    void q;
  }

  private assetUrl(path: string): string {
    return assetUrl(path);
  }

  async loadEnvironment(onProgress?: (fraction: number) => void): Promise<void> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(this.assetUrl('environment/perkeso_keningau_office.glb'), (ev) => {
      if (ev.total > 0) onProgress?.(Math.min(1, ev.loaded / ev.total));
    });
    const root = gltf.scene;
    this.environmentRoot = root;
    const adjust = (mat: THREE.Material): void => {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m) return;
      const name = (m.name || '').toLowerCase();
      const isGlass = m.transparent || name.startsWith('glass');
      if (isGlass) {
        m.transparent = true;
        m.depthWrite = false;
        m.side = THREE.DoubleSide;
        m.envMapIntensity = 1.25;
        m.roughness = Math.min(m.roughness ?? 0.1, 0.3);
        m.needsUpdate = true;
        return;
      }
      if (m.map) m.map.anisotropy = 8;
      m.envMapIntensity = 0.9;
      if (/^(leaf_|ext_leaf|ext_hedge)/.test(name)) {
        m.side = THREE.DoubleSide;
      }
      if (name.startsWith('sig_')) {
        // Self-lit signage: keep it legible but below bloom-like brightness.
        m.emissiveIntensity = Math.min(m.emissiveIntensity ?? 1, 0.65);
      }
      if (name.includes('emit_cool')) {
        m.emissiveIntensity = 1.25;
      } else if (name.includes('emit_warm') || name.includes('emit_soft')) {
        m.emissiveIntensity = 1.0;
      }
      m.needsUpdate = true;
    };
    root.traverse((obj) => {
      if (!(obj as unknown as { isMesh?: boolean }).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const n = mesh.name || '';
      const isCeiling = n.includes('Ceiling');
      const isGlassNode = /Glass/.test(n);
      const isExterior = /Ext_Surround/.test(n);
      const isFloor = /Arch_Floor/.test(n);
      if (isCeiling) this.ceilingNodes.push(mesh);
      if (isExterior) this.exteriorNodes.push(mesh);
      mesh.receiveShadow = !isExterior;
      mesh.castShadow = !(isCeiling || isGlassNode || isExterior || isFloor);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) adjust(mat);
    });
    this.scene.add(root);
    onProgress?.(1);
  }

  initActors(library: CharacterLibrary): void {
    this.library = library;
    this.staffSystem = new StaffSystem(library, this.scene);
    this.customerSystem = new CustomerSystem(library, this.scene, this.navPlan);
  }

  syncCustomers(snapshot: QueueSnapshot): void {
    this.customerSystem?.sync(snapshot);
  }

  resetCustomers(): void {
    this.customerSystem?.reset();
  }

  setCutaway(hidden: boolean, silent = false): void {
    this.cutaway = hidden;
    for (const node of this.ceilingNodes) node.visible = !hidden;
    if (!silent) this.onViewChanged?.(this.currentViewId, hidden);
  }

  setView(viewId: string, opts: { instant?: boolean; silent?: boolean; duration?: number } = {}): void {
    const def: CameraViewDef | undefined = VIEW_BY_ID.get(viewId);
    if (!def) return;
    const wasTop = this.topMode;
    this.currentViewId = def.id;
    this.cameraTween = null;
    if (def.top) {
      this.topMode = true;
      this.controls.enabled = false;
      this.camera.up.set(0, 0, -1);
      this.camera.position.set(def.cam[0], def.cam[1], def.cam[2]);
      this.camera.fov = def.fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(def.target[0], def.target[1], def.target[2]);
      this.setCutaway(true, true);
      if (!opts.silent) this.onViewChanged?.(def.id, true);
      return;
    }
    const instant = opts.instant || wasTop;
    this.topMode = false;
    this.camera.up.set(0, 1, 0);
    this.setCutaway(Boolean(def.cutaway), true);
    const toPos = new THREE.Vector3(...def.cam);
    const toTarget = new THREE.Vector3(...def.target);
    if (instant) {
      this.camera.position.copy(toPos);
      this.controls.target.copy(toTarget);
      this.camera.fov = def.fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(toTarget);
      this.controls.enabled = true;
      this.controls.update();
    } else {
      this.controls.enabled = false;
      const fromTarget = this.controls.target.clone();
      const fromPos = this.camera.position.clone();
      // Look at the destination target from the start to avoid an off-axis swing.
      this.camera.lookAt(fromTarget);
      this.cameraTween = {
        fromPos,
        toPos,
        fromTarget,
        toTarget,
        fromFov: this.camera.fov,
        toFov: def.fov,
        start: performance.now(),
        duration: opts.duration ?? 1050,
      };
    }
    if (!opts.silent) this.onViewChanged?.(def.id, Boolean(def.cutaway));
  }

  update(dt: number): void {
    if (this.cameraTween) {
      const t = Math.min(1, (performance.now() - this.cameraTween.start) / this.cameraTween.duration);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.camera.position.lerpVectors(this.cameraTween.fromPos, this.cameraTween.toPos, e);
      this.controls.target.lerpVectors(this.cameraTween.fromTarget, this.cameraTween.toTarget, e);
      this.camera.fov = this.cameraTween.fromFov + (this.cameraTween.toFov - this.cameraTween.fromFov) * e;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.controls.target);
      if (t >= 1) {
        this.cameraTween = null;
        this.controls.enabled = true;
        this.controls.update();
      }
    } else if (this.controls.enabled) {
      this.controls.update();
    }
    this.staffSystem?.update(dt);
    this.customerSystem?.update(dt);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  project(point: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = point.clone().project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z > -1 && v.z < 1 && v.x > -1.15 && v.x < 1.15 && v.y > -1.2 && v.y < 1.2,
    };
  }

  getStats(): Record<string, number | string | boolean> {
    const info = this.renderer.info;
    const size = new THREE.Vector2();
    this.renderer.getSize(size);
    return {
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      lines: info.render.lines,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      width: Math.round(size.x * this.renderer.getPixelRatio()),
      height: Math.round(size.y * this.renderer.getPixelRatio()),
      pixelRatio: this.renderer.getPixelRatio(),
      quality: this.quality,
      renderer: this.gpu.renderer,
      webgl2: this.gpu.webgl2,
      software: this.gpu.software,
    };
  }
}

export { CAMERA_VIEWS };
