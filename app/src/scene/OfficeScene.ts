import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { CAMERA_VIEWS, VIEW_BY_ID, type CameraViewDef } from './cameraViews';
import type { CharacterLibrary, ResourceSharingStats } from './CharacterLibrary';
import { ResponseTeam } from './ResponseTeam';
import { FloorPlayer } from './FloorPlayer';
import { StaffSystem } from './StaffSystem';
import { CustomerSystem } from './CustomerSystem';
import { BlobShadowSystem } from './BlobShadowSystem';
import { OfficeUpgradesVisuals } from './OfficeUpgradesVisuals';
import { OfficeSurfaces } from './officeSurfaces';
import { ServiceFeedback, type ServiceFeedbackTone } from './ServiceFeedback';
import { createPublicNavPlan, type PublicNavPlan } from './publicNav';
import { applyStylizedMaterial, forEachMaterial } from './stylizedMaterials';
import { detectRuntimeSignals, frameCap, MobileFramePacer, resolutionAdjustment } from './deviceProfile';
import { normalizeQuality, qualityPreset, QUALITY_LABELS, type QualityInput, type QualityLevel, type QualityPreset } from './quality';
import { ALL_CHARACTER_ARCHETYPES } from '../data/roster';
import { COUNTER_STATION_BY_ID, OFFICE_LAYOUT } from '../data/layout';
import type { UpgradeId } from '../game/campaign';
import type { QueueSnapshot } from '../sim/queue/types';

export interface OfficeSceneOptions {
  gpu?: GpuDetection;
  antialias?: boolean;
  allowAutoDowngrade?: boolean;
  reducedMotion?: boolean;
  onQualityAutoChanged?: (quality: QualityLevel) => void;
  onContextLostChange?: (lost: boolean) => void;
}

export { normalizeQuality, QUALITY_LABELS };
export type { QualityInput, QualityLevel };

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
  player: FloorPlayer | null = null;
  responseTeam: ResponseTeam | null = null;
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
  private viewportWidth = 0;
  private viewportHeight = 0;
  private readonly projected = new THREE.Vector3();
  private readonly hangingSigns: THREE.Object3D[] = [];
  private readonly signRanges = new Map<THREE.BufferGeometry, number>();
  private lastCompact = false;
  private lastPortrait = false;
  private manualOrbit = false;
  private titleIdleMode = false;
  private titleIdleBasePos = new THREE.Vector3();
  private titleIdleBaseTarget = new THREE.Vector3();
  private punchStart = 0;
  private punchDuration = 0;
  private punchIntensity = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pickNdc = new THREE.Vector2();
  private readonly counterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.05);
  private readonly counterPlaneHit = new THREE.Vector3();
  private resizeObserver: ResizeObserver;
  private readonly onViewportResize: () => void;
  private baseExposure = 1.0;
  private readonly blobShadows: BlobShadowSystem;
  private readonly upgradeVisuals: OfficeUpgradesVisuals;
  private readonly surfaces = new OfficeSurfaces();
  private readonly serviceFeedback: ServiceFeedback;
  private readonly allowAutoDowngrade: boolean;
  private readonly onQualityAutoChanged?: (quality: QualityLevel) => void;
  private readonly onContextLostChange?: (lost: boolean) => void;
  private reducedMotion: boolean;
  private contextLost = false;
  private sustainedSlowSince = 0;
  private resolutionScale = 1;
  private readonly mobileLike: boolean;
  private readonly framePacer = new MobileFramePacer();
  private adaptiveFrameMs = 16.7;
  private lastAdaptiveChange = 0;
  private frameIndex = 0;
  private resourceEstimateCache: { at: number; geometryBytes: number; textureBytes: number } | null = null;
  private characterResourceSharing: ResourceSharingStats | null = null;

  constructor(container: HTMLElement, inputQuality: QualityInput, opts?: OfficeSceneOptions) {
    this.container = container;
    const quality = normalizeQuality(inputQuality) ?? 'high';
    const preset = qualityPreset(quality);
    this.quality = quality;
    this.gpu = opts?.gpu ?? detectGpu();
    this.mobileLike = detectRuntimeSignals(this.gpu).mobileLike;
    this.allowAutoDowngrade = opts?.allowAutoDowngrade ?? false;
    this.reducedMotion = opts?.reducedMotion ?? false;
    this.onQualityAutoChanged = opts?.onQualityAutoChanged;
    this.onContextLostChange = opts?.onContextLostChange;
    this.navPlan = createPublicNavPlan();
    this.renderer = new THREE.WebGLRenderer({
      // MSAA is fixed when the WebGL context is created; adaptive quality changes below
      // control resolution, shadows, lights and materials after startup.
      antialias: opts?.antialias ?? !this.gpu.software,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.onContextLostChange?.(true);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.applyQualitySettings(this.quality);
      this.resize();
      this.onContextLostChange?.(false);
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = this.baseExposure;
    this.renderer.shadowMap.enabled = preset.shadowMode !== 'off';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of the PERKESO Keningau office prototype');
    this.renderer.domElement.setAttribute('role', 'img');
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.blobShadows = new BlobShadowSystem(this.scene, 96);
    this.upgradeVisuals = new OfficeUpgradesVisuals(this.scene);
    this.serviceFeedback = new ServiceFeedback(this.scene);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 180);
    this.camera.position.set(0, 1.85, 8.85);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.65;
    this.controls.zoomSpeed = 0.85;
    this.controls.panSpeed = 0.7;
    this.controls.minDistance = 1.1;
    this.controls.maxDistance = 22;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.screenSpacePanning = true;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    // OrbitControls fires 'start' for a simple tap too. Only actual movement
    // should opt out of automatic framing when the phone rotates.
    let interacting = false;
    this.controls.addEventListener('start', () => { interacting = true; });
    this.controls.addEventListener('end', () => { interacting = false; });
    this.controls.addEventListener('change', () => {
      if (!interacting || this.manualOrbit) return;
      this.manualOrbit = true;
      this.onOrbitStart?.();
    });
    this.setupSky();
    this.setupLights();
    this.resize();
    this.lastCompact = this.isCompactViewport();
    this.lastPortrait = this.isPortraitViewport();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.onViewportResize = () => this.resize();
    window.visualViewport?.addEventListener('resize', this.onViewportResize);
    window.addEventListener('orientationchange', this.onViewportResize);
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
    this.hemi = new THREE.HemisphereLight(0xdcecff, 0x92969f, 0.18);
    this.hemi.name = 'LGT_Fill_SkyAndFloor';
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff9f2, 1.45);
    this.sun.name = 'LGT_Key_Daylight';
    this.sun.position.set(-7, 22, 13);
    this.sun.target.position.set(0, 0, 0.6);
    this.scene.add(this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 14; sc.bottom = -14; sc.near = 8; sc.far = 46;
    this.sun.shadow.intensity = 0.72;
    this.sun.shadow.bias = -0.00035;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 2.5;
    RectAreaLightUniformsLib.init();
    // Soft ceiling fills positioned to mirror the Blender area-light rig.
    const defs: Array<[string, number, number, number, number, number, number, number, number, number, number?]> = [
      // x, y, z, width, height, targetX, targetY, targetZ, intensity, color
      ['publicCenter', 0, 3.04, 5.2, 8.0, 5.2, 0, 0, 5.0, 1.45, 0xf3f9ff],
      ['publicLeft', -8.0, 3.04, 4.9, 3.8, 3.8, -8.0, 0, 4.9, 1.3, 0xfff4e6],
      ['publicRight', 8.0, 3.04, 4.9, 3.8, 3.8, 8.0, 0, 4.9, 1.3, 0xfff4e6],
      ['counters', 0, 2.82, 2.55, 7.2, 1.25, 0, 0.9, 0.45, 4.7, 0xffebd4],
      ['staffCenter', 0, 3.04, -1.8, 8.4, 5.4, 0, 0, -1.8, 1.2, 0xdceaff],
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

  private isCompactViewport(): boolean {
    return this.container.clientWidth <= 880;
  }

  private isPortraitViewport(): boolean {
    return this.container.clientWidth < Math.max(1, this.container.clientHeight);
  }

  private responsiveFov(baseFov: number, isTop = false): number {
    const aspect = Math.max(0.42, this.container.clientWidth / Math.max(1, this.container.clientHeight));
    if (aspect >= 1.15) return baseFov;
    const refAspect = 1.25;
    const hHalfTan = Math.tan(THREE.MathUtils.degToRad(baseFov) / 2) * refAspect;
    const targetFov = THREE.MathUtils.radToDeg(2 * Math.atan(hHalfTan / Math.max(aspect, 0.56)));
    return Math.min(isTop ? 62 : 68, Math.max(baseFov, targetFov));
  }

  private resolveViewPose(def: CameraViewDef): { pos: THREE.Vector3; target: THREE.Vector3; fov: number; cutaway?: boolean } {
    const portrait = this.isPortraitViewport();
    if (def.id === 'shift') {
      if (portrait) {
        return {
          // Keep both service positions inside the horizontal field on tall phones.
          pos: new THREE.Vector3(0, Math.max(8.6, 4.58 / this.camera.aspect), 8.7),
          target: new THREE.Vector3(0, 0, 3.15),
          fov: 64,
          cutaway: true,
        };
      }
      return {
        // Include the third queue position above the action dock in landscape.
        pos: new THREE.Vector3(0, 2.87, 8.8),
        target: new THREE.Vector3(0, 0.15, 4.1),
        fov: this.responsiveFov(66),
        cutaway: false,
      };
    }
    if (def.id === 'entrance') {
      if (portrait) {
        return {
          pos: new THREE.Vector3(0, Math.max(8, 4.45 / this.camera.aspect), 8.75),
          target: new THREE.Vector3(0, 0.3, 3.4),
          fov: 64,
          cutaway: true,
        };
      }
      return {
        pos: new THREE.Vector3(...def.cam),
        target: new THREE.Vector3(...def.target),
        fov: this.responsiveFov(def.fov),
        cutaway: false,
      };
    }
    if (def.id === 'lobby_flow') {
      if (portrait) {
        return {
          pos: new THREE.Vector3(4.6, 2.95, 8.8),
          target: new THREE.Vector3(0, 1.05, 3.6),
          fov: this.responsiveFov(50),
        };
      }
      return {
        pos: new THREE.Vector3(...def.cam),
        target: new THREE.Vector3(...def.target),
        fov: this.responsiveFov(def.fov),
      };
    }
    if (def.id === 'top') {
      return {
        pos: new THREE.Vector3(0, portrait ? 40 : 34, 0.0001),
        target: new THREE.Vector3(0, 0, 0),
        fov: this.responsiveFov(portrait ? 38 : def.fov, true),
      };
    }
    return {
      pos: new THREE.Vector3(...def.cam),
      target: new THREE.Vector3(...def.target),
      fov: this.responsiveFov(def.fov),
    };
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const compact = this.isCompactViewport();
    const portrait = this.isPortraitViewport();
    const layoutChanged = compact !== this.lastCompact || portrait !== this.lastPortrait;
    this.lastCompact = compact;
    this.lastPortrait = portrait;
    const ratio = this.effectivePixelRatio();
    const resized = w !== this.viewportWidth || h !== this.viewportHeight;
    if (!resized && this.renderer.getPixelRatio() === ratio) return;
    // A resolution adjustment must never reset zoom, framing or an active tween.
    this.renderer.setDrawingBufferSize(w, h, ratio);
    if (!resized) return;
    this.viewportWidth = w;
    this.viewportHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.manualOrbit) {
      const pose = this.resolveViewPose(VIEW_BY_ID.get(this.currentViewId)!);
      if (layoutChanged || (!this.cameraTween && portrait && ['shift', 'entrance'].includes(this.currentViewId))) {
        this.setView(this.currentViewId, { instant: true, silent: !layoutChanged });
      } else if (this.cameraTween) {
        this.cameraTween.toPos.copy(pose.pos);
        this.cameraTween.toTarget.copy(pose.target);
        this.cameraTween.toFov = pose.fov;
      } else {
        this.camera.fov = pose.fov;
        this.camera.updateProjectionMatrix();
      }
    }
  }

  private pixelCapFor(q: QualityLevel): number {
    const preset = qualityPreset(q);
    return Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio);
  }

  private resolutionFloorScale(q: QualityLevel): number {
    const preset = qualityPreset(q);
    const cap = this.pixelCapFor(q);
    return cap > 0 ? Math.min(1, preset.minPixelRatio / cap) : 1;
  }

  private effectivePixelRatio(): number {
    const preset = qualityPreset(this.quality);
    return Math.max(preset.minPixelRatio, this.pixelCapFor(this.quality) * this.resolutionScale);
  }

  private updateRectLightBudget(preset: QualityPreset): void {
    // Counter/service readability comes first, then broad public/staff fills, then rear areas.
    const priority = ['counters', 'publicCenter', 'staffCenter', 'publicLeft', 'publicRight', 'pantry', 'staffLeftWing', 'staffRightWing', 'manager', 'archive'];
    for (const light of this.rectLights) {
      const rank = priority.indexOf(light.name);
      light.visible = rank >= 0 && rank < preset.rectLightBudget;
    }
  }

  private applyEnvironmentShadowMode(preset: QualityPreset): void {
    if (!this.environmentRoot) return;
    const keyProp = /Public_Counters|Public_Waiting|Public_Consult|Public_Kiosks|Staff_Pods/;
    this.environmentRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!(mesh as unknown as { isMesh?: boolean }).isMesh) return;
      const baseCast = mesh.userData.baseCastShadow === true;
      if (preset.environmentShadowCasters === 'full') mesh.castShadow = baseCast;
      else if (preset.environmentShadowCasters === 'key-props') mesh.castShadow = baseCast && keyProp.test(mesh.name || '');
      else mesh.castShadow = false;
    });
  }

  private applyStylizedLook(preset: QualityPreset): void {
    if (this.environmentRoot) {
      forEachMaterial(this.environmentRoot, (material) => {
        applyStylizedMaterial(material, preset);
        this.surfaces.apply(material, preset);
      });
    }
    if (this.library) {
      for (const prototype of this.library.values()) {
        forEachMaterial(prototype.scene, (material) => applyStylizedMaterial(material, preset));
      }
    }
  }

  private applyQualitySettings(q: QualityLevel): void {
    const preset = qualityPreset(q);
    this.resolutionScale = 1;
    this.adaptiveFrameMs = preset.targetFrameMs;
    this.sustainedSlowSince = 0;
    this.lastAdaptiveChange = performance.now();
    const shadows = preset.shadowMode !== 'off';
    // Three defaults to autoUpdate, which would bypass our preset shadow stride.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.enabled = shadows;
    this.sun.castShadow = shadows;
    if (!shadows && this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    if (preset.shadowMapSize > 0 && this.sun.shadow.mapSize.x !== preset.shadowMapSize) {
      this.sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.sun.shadow.radius = preset.shadowRadius;
    this.sun.intensity = preset.sunIntensity;
    this.hemi.intensity = preset.hemisphereIntensity;
    this.scene.environmentIntensity = preset.environmentIntensity;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMappingExposure = preset.exposure;
    this.blobShadows.setOpacity(preset.blobShadowOpacity);
    this.updateRectLightBudget(preset);
    this.applyEnvironmentShadowMode(preset);
    this.applyStylizedLook(preset);
  }

  setQuality(input: QualityInput): void {
    const q = normalizeQuality(input);
    if (!q) return;
    this.quality = q;
    this.applyQualitySettings(q);
    this.resize();
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    if (enabled) {
      this.punchDuration = 0;
      this.punchIntensity = 0;
      this.serviceFeedback.clear();
    }
  }

  applyOfficeUpgrades(upgrades: Record<UpgradeId, number>): void {
    this.upgradeVisuals.applyUpgrades(upgrades);
  }

  applyCommunityProgress(heardCards: number): void {
    this.upgradeVisuals.applyCommunity(heardCards);
  }

  shouldRenderFrame(nowMs: number, idle = false): boolean {
    return this.framePacer.shouldRender(nowMs, frameCap(this.mobileLike, this.quality, idle));
  }

  /** Feed one real frame time into the adaptive-resolution controller and thermal auto-downgrade. */
  noteFrameTime(frameMs: number): void {
    const preset = qualityPreset(this.quality);
    if (!preset.adaptiveResolution || frameMs <= 0 || !Number.isFinite(frameMs)) return;
    this.adaptiveFrameMs = this.adaptiveFrameMs * 0.9 + frameMs * 0.1;
    const now = performance.now();
    const floor = this.resolutionFloorScale(this.quality);
    if (now - this.lastAdaptiveChange >= 1200) {
      const adjustment = resolutionAdjustment(this.adaptiveFrameMs, preset.targetFrameMs, frameCap(this.mobileLike, this.quality));
      if (adjustment < 0 && this.resolutionScale > floor + 0.01) {
        this.resolutionScale = Math.max(floor, this.resolutionScale * 0.86);
        this.lastAdaptiveChange = now;
        this.resize();
      } else if (adjustment > 0 && this.resolutionScale < 0.995) {
        this.resolutionScale = Math.min(1, this.resolutionScale * 1.08);
        this.lastAdaptiveChange = now;
        this.resize();
      }
    }
    // Sustained thermal/load auto-downgrade when already at the floor resolution scale.
    if (this.allowAutoDowngrade && !this.gpu.software && this.quality !== 'low' && this.resolutionScale <= floor + 0.02 && this.adaptiveFrameMs > preset.targetFrameMs * 1.55) {
      if (this.sustainedSlowSince === 0) this.sustainedSlowSince = now;
      else if (now - this.sustainedSlowSince >= 6000) {
        const order: QualityLevel[] = ['low', 'medium', 'high', 'ultra'];
        const next = order[Math.max(0, order.indexOf(this.quality) - 1)];
        this.sustainedSlowSince = 0;
        if (next !== this.quality) {
          this.setQuality(next);
          this.onQualityAutoChanged?.(next);
        }
      }
    } else {
      this.sustainedSlowSince = 0;
    }
  }

  private assetUrl(path: string): string {
    return assetUrl(path);
  }

  async loadEnvironment(onProgress?: (fraction: number) => void): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(this.assetUrl('environment/perkeso_keningau_office.glb'), (ev) => {
      if (ev.total > 0) onProgress?.(Math.min(1, ev.loaded / ev.total));
    });
    const root = gltf.scene;
    this.environmentRoot = root;
    const displayFaces = new Map<THREE.Material, THREE.Material>();
    const adjust = (m: THREE.Material): THREE.Material => {
      if (!(m instanceof THREE.MeshStandardMaterial)) return m;
      const name = (m.name || '').toLowerCase();
      const isGlass = m.transparent || name.startsWith('glass');
      if (isGlass) {
        m.transparent = true;
        m.depthWrite = false;
        m.side = THREE.DoubleSide;
        m.envMapIntensity = 1.25;
        m.roughness = Math.min(m.roughness ?? 0.1, 0.3);
        m.needsUpdate = true;
        return m;
      }
      if (/^sig_sign_(main_0\.45|counter_[12])/.test(name)) {
        // Keep the printed navy/cream contrast under the display and ceiling lights.
        let display = displayFaces.get(m);
        if (!display) {
          display = new THREE.MeshBasicMaterial({ name: m.name, map: m.map, toneMapped: false, side: m.side });
          displayFaces.set(m, display);
        }
        return display;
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
      return m;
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
      if (n.includes('Public_Signage')) this.prepareSignCutaway(mesh);
      if (isExterior) this.exteriorNodes.push(mesh);
      mesh.receiveShadow = !isExterior;
      mesh.userData.baseCastShadow = !(isCeiling || isGlassNode || isExterior || isFloor);
      mesh.castShadow = mesh.userData.baseCastShadow;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(adjust) : adjust(mesh.material);
    });
    this.scene.add(root);
    const preset = qualityPreset(this.quality);
    this.applyEnvironmentShadowMode(preset);
    this.applyStylizedLook(preset);
    onProgress?.(1);
  }

  initActors(library: CharacterLibrary): void {
    this.library = library;
    this.characterResourceSharing = library.resourceSharing ?? null;
    this.staffSystem = new StaffSystem(library, this.scene);
    for (const actor of this.staffSystem.actors) {
      const radius = typeof actor.container.userData.blobShadowRadius === 'number' ? actor.container.userData.blobShadowRadius : 0.46;
      this.blobShadows.register(actor.container, radius);
    }
    this.responseTeam = new ResponseTeam(library, this.navPlan, this.scene, this.blobShadows);
    this.player = new FloorPlayer(library, this.navPlan, this.scene);
    this.blobShadows.register(this.player.rig.container, 0.44);
    this.customerSystem = new CustomerSystem(library, this.scene, this.navPlan, this.blobShadows);
    this.applyStylizedLook(qualityPreset(this.quality));
  }

  syncCustomers(snapshot: QueueSnapshot): void {
    this.customerSystem?.sync(snapshot);
  }

  resetCustomers(): void {
    this.customerSystem?.reset();
    this.responseTeam?.reset();
    this.serviceFeedback.clear();
  }

  showCounterFeedback(counterId: string, tone: ServiceFeedbackTone): void {
    const station = COUNTER_STATION_BY_ID.get(counterId);
    if (this.reducedMotion || !station) return;
    const desk = OFFICE_LAYOUT.counter;
    const front = -desk.y_center + desk.depth / 2;
    this.serviceFeedback.burst(new THREE.Vector3(station.x, desk.height + 0.04, front + 0.13), tone);
  }

  showGuestFeedback(ticketId: string): void {
    if (this.reducedMotion) return;
    const position = this.customerSystem?.getActorWorldPosition(ticketId);
    if (position) {
      position.y -= 0.52;
      this.serviceFeedback.burst(position, 'gold');
    }
  }

  /** The exporter batches sign backs, rods, lane and totem into one palette mesh.
   * Put just the overhead faces last so cutaway keeps the numbered queue lane. */
  private prepareSignCutaway(mesh: THREE.Mesh): void {
    if (Array.isArray(mesh.material)) return;
    if (/^sig_sign_(main|counter)/.test(mesh.material.name)) {
      this.hangingSigns.push(mesh);
      return;
    }
    const geometry = mesh.geometry;
    const index = geometry.index;
    if (!index || !mesh.material.name.startsWith('PaletteMaterial')) return;
    mesh.updateWorldMatrix(true, false);
    const v = new THREE.Vector3();
    const keep: number[] = [];
    const overhead: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const first = index.getX(i);
      v.fromBufferAttribute(geometry.attributes.position, first).applyMatrix4(mesh.matrixWorld);
      const hanging = Math.abs(v.x) < 3.3 && v.y > 1.7 && v.z > 2.2 && v.z < 2.6;
      (hanging ? overhead : keep).push(first, index.getX(i + 1), index.getX(i + 2));
    }
    if (!overhead.length) return;
    geometry.setIndex(keep.concat(overhead));
    this.signRanges.set(geometry, keep.length);
  }

  setCutaway(hidden: boolean, silent = false): void {
    this.cutaway = hidden;
    // Keep the service desks visible from either gameplay angle.
    const hideSigns = this.currentViewId === 'shift';
    for (const node of this.hangingSigns) node.visible = !hideSigns;
    for (const [geometry, count] of this.signRanges) geometry.setDrawRange(0, hideSigns ? count : Infinity);
    this.renderer.shadowMap.needsUpdate = true;
    for (const node of this.ceilingNodes) node.visible = !hidden;
    if (!silent) this.onViewChanged?.(this.currentViewId, hidden);
  }

  setView(viewId: string, opts: { instant?: boolean; silent?: boolean; duration?: number } = {}): void {
    const def: CameraViewDef | undefined = VIEW_BY_ID.get(viewId);
    if (!def) return;
    const wasTop = this.topMode;
    this.currentViewId = def.id;
    this.manualOrbit = false;
    this.cameraTween = null;
    const pose = this.resolveViewPose(def);
    if (def.top) {
      this.topMode = true;
      this.controls.enabled = false;
      this.camera.up.set(0, 0, -1);
      this.camera.position.copy(pose.pos);
      this.camera.fov = pose.fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(pose.target);
      this.setCutaway(true, true);
      if (!opts.silent) this.onViewChanged?.(def.id, true);
      return;
    }
    const instant = opts.instant || wasTop || this.reducedMotion;
    const wantCutaway = Boolean(pose.cutaway ?? def.cutaway);
    this.topMode = false;
    this.camera.up.set(0, 1, 0);
    this.setCutaway(wantCutaway, true);
    const toPos = pose.pos;
    const toTarget = pose.target;
    this.titleIdleBasePos.copy(toPos);
    this.titleIdleBaseTarget.copy(toTarget);
    if (instant) {
      this.camera.position.copy(toPos);
      this.controls.target.copy(toTarget);
      this.camera.fov = pose.fov;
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
        toFov: pose.fov,
        start: performance.now(),
        duration: opts.duration ?? 760,
      };
    }
    if (!opts.silent) this.onViewChanged?.(def.id, wantCutaway);
  }

  setTitleIdleMode(enabled: boolean): void {
    if (this.titleIdleMode === enabled) return;
    this.titleIdleMode = enabled;
    if (enabled) {
      const def = VIEW_BY_ID.get(this.currentViewId);
      if (def) {
        const pose = this.resolveViewPose(def);
        this.titleIdleBasePos.copy(pose.pos);
        this.titleIdleBaseTarget.copy(pose.target);
      } else {
        this.titleIdleBasePos.copy(this.camera.position);
        this.titleIdleBaseTarget.copy(this.controls.target);
      }
    } else if (!this.cameraTween && !this.topMode && !this.manualOrbit) {
      this.camera.up.set(0, 1, 0);
      this.camera.position.copy(this.titleIdleBasePos);
      this.controls.target.copy(this.titleIdleBaseTarget);
      this.camera.lookAt(this.controls.target);
      this.controls.update();
    }
  }

  pickFloor(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pickNdc.set(2 * (clientX - rect.left) / rect.width - 1, 1 - 2 * (clientY - rect.top) / rect.height);
    this.raycaster.setFromCamera(this.pickNdc, this.camera);
    return this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  }

  pickInteractiveTarget(clientX: number, clientY: number): { kind: 'customer'; ticketId: string } | { kind: 'counter'; counterId: string } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pickNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pickNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pickNdc, this.camera);

    const customerObjects: THREE.Object3D[] = [];
    if (this.customerSystem) {
      for (const child of this.scene.children) {
        if (child.userData && typeof child.userData.ticketId === 'string') {
          customerObjects.push(child);
        }
      }
    }
    if (customerObjects.length > 0) {
      const hits = this.raycaster.intersectObjects(customerObjects, true);
      for (const hit of hits) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (typeof cur.userData?.ticketId === 'string') {
            return { kind: 'customer', ticketId: cur.userData.ticketId };
          }
          cur = cur.parent;
        }
      }
    }

    if (this.staffSystem) {
      const counterStaffRoots: Array<{ counterId: string; root: THREE.Object3D }> = [];
      for (const actor of this.staffSystem.actors) {
        if (actor.location.kind === 'counter') {
          counterStaffRoots.push({ counterId: actor.location.counterId, root: actor.container });
        }
      }
      if (counterStaffRoots.length > 0) {
        const hits = this.raycaster.intersectObjects(counterStaffRoots.map((c) => c.root), true);
        if (hits.length > 0) {
          let cur: THREE.Object3D | null = hits[0].object;
          while (cur) {
            const match = counterStaffRoots.find((c) => c.root === cur);
            if (match) return { kind: 'counter', counterId: match.counterId };
            cur = cur.parent;
          }
        }
      }
    }

    if (this.raycaster.ray.intersectPlane(this.counterPlane, this.counterPlaneHit)) {
      const { x, z } = this.counterPlaneHit;
      if (z >= 0.8 && z <= 2.85) {
        if (x >= -4.7 && x <= -0.2) return { kind: 'counter', counterId: 'counter_1' };
        if (x >= 0.2 && x <= 4.7) return { kind: 'counter', counterId: 'counter_2' };
      }
    }
    return null;
  }

  update(dt: number, speedScale = 1): void {
    if (this.cameraTween) {
      const t = Math.min(1, (performance.now() - this.cameraTween.start) / this.cameraTween.duration);
      const e = 1 - Math.pow(1 - t, 4);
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
    } else if (this.titleIdleMode && !this.topMode && !this.manualOrbit) {
      const sway = this.reducedMotion ? 0 : Math.sin(performance.now() * 0.00045) * 0.26;
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(this.titleIdleBasePos.x + sway, this.titleIdleBasePos.y, this.titleIdleBasePos.z);
      this.controls.target.set(this.titleIdleBaseTarget.x + sway * 0.3, this.titleIdleBaseTarget.y, this.titleIdleBaseTarget.z);
      this.camera.lookAt(this.controls.target);
    } else if (this.controls.enabled) {
      this.controls.update();
    }
    // Low mobile already renders at 30 Hz. Skipping another pose would halve walking to 15 Hz.
    const animationStride = this.mobileLike ? 1 : qualityPreset(this.quality).animationStride;
    this.staffSystem?.update(dt, animationStride);
    this.customerSystem?.update(dt, animationStride, speedScale);
    this.customerSystem?.layoutMoodChips(this.camera, this.viewportWidth, this.viewportHeight, dt, this.reducedMotion);
    this.upgradeVisuals.update(dt, this.reducedMotion);
    this.serviceFeedback.update(dt);
    this.blobShadows.update();
  }

  /** Trigger a brief damped camera micro-impulse (applied purely during render — zero drift). */
  punchCamera(intensity = 0.08, durationMs = 240): void {
    if (this.reducedMotion) return;
    this.punchStart = performance.now();
    this.punchDuration = Math.max(80, durationMs);
    this.punchIntensity = Math.min(0.18, Math.max(0, intensity));
  }

  render(): void {
    if (this.contextLost) return;
    this.frameIndex += 1;
    if (this.renderer.shadowMap.enabled) {
      const stride = qualityPreset(this.quality).shadowUpdateStride;
      if (stride <= 1 || this.frameIndex % stride === 0) this.renderer.shadowMap.needsUpdate = true;
    }
    let ox = 0;
    let oy = 0;
    if (this.punchDuration > 0 && this.punchIntensity > 0) {
      const elapsed = performance.now() - this.punchStart;
      if (elapsed >= this.punchDuration) {
        this.punchDuration = 0;
        this.punchIntensity = 0;
      } else {
        const t = elapsed / this.punchDuration;
        const damp = (1 - t) * (1 - t);
        ox = Math.sin(elapsed * 0.075) * this.punchIntensity * damp;
        oy = Math.cos(elapsed * 0.095) * this.punchIntensity * 0.65 * damp;
        this.camera.position.x += ox;
        this.camera.position.y += oy;
      }
    }
    this.renderer.render(this.scene, this.camera);
    if (ox !== 0 || oy !== 0) {
      this.camera.position.x -= ox;
      this.camera.position.y -= oy;
    }
  }

  project(point: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = this.projected.copy(point).project(this.camera);
    const w = this.viewportWidth;
    const h = this.viewportHeight;
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
      visible: v.z > -1 && v.z < 1 && v.x > -1.15 && v.x < 1.15 && v.y > -1.2 && v.y < 1.2,
    };
  }

  /**
   * Conservative renderer-resident footprint estimate. WebGL does not expose real GPU heap
   * usage, so this sums unique geometry backing arrays and decoded texture surfaces (including
   * the mip chain) as a comparable before/after approximation rather than a driver measurement.
   */
  private estimateResourceBytes(): { geometryBytes: number; textureBytes: number } {
    const now = performance.now();
    if (this.resourceEstimateCache && now - this.resourceEstimateCache.at < 1000) {
      return { geometryBytes: this.resourceEstimateCache.geometryBytes, textureBytes: this.resourceEstimateCache.textureBytes };
    }
    const geometryArrays = new Set<object>();
    let geometryBytes = 0;
    const addArray = (array: unknown): void => {
      if (!array || typeof array !== 'object') return;
      const typed = array as ArrayBufferView;
      if (!ArrayBuffer.isView(typed) || geometryArrays.has(typed)) return;
      geometryArrays.add(typed);
      geometryBytes += typed.byteLength;
    };
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!(mesh as unknown as { isMesh?: boolean }).isMesh) return;
      const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
      if (geometry) {
        for (const attribute of Object.values(geometry.attributes)) {
          const attr = attribute as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
          if ('data' in attr) addArray(attr.data.array);
          else addArray(attr.array);
        }
        if (geometry.index) addArray(geometry.index.array);
      }
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        if (!material) continue;
        const record = material as unknown as Record<string, unknown>;
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'specularMap']) {
          const texture = record[key] as THREE.Texture | null | undefined;
          if (texture?.isTexture) textures.add(texture);
        }
      }
    });
    let textureBytes = 0;
    for (const texture of textures) {
      const image = texture.image as { width?: number; height?: number } | undefined;
      const width = image?.width ?? 0;
      const height = image?.height ?? 0;
      if (!width || !height) continue;
      const mipChain = texture.generateMipmaps ? 4 / 3 : 1;
      textureBytes += Math.round(width * height * 4 * mipChain);
    }
    this.resourceEstimateCache = { at: now, geometryBytes, textureBytes };
    return { geometryBytes, textureBytes };
  }

  getStats(): Record<string, number | string | boolean> {
    const info = this.renderer.info;
    const size = new THREE.Vector2();
    this.renderer.getSize(size);
    const preset = qualityPreset(this.quality);
    const resources = this.estimateResourceBytes();
    return {
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      lines: info.render.lines,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      estimatedGeometryBytes: resources.geometryBytes,
      estimatedTextureBytes: resources.textureBytes,
      width: Math.round(size.x * this.renderer.getPixelRatio()),
      height: Math.round(size.y * this.renderer.getPixelRatio()),
      pixelRatio: this.renderer.getPixelRatio(),
      resolutionScale: this.resolutionScale,
      adaptiveFrameMs: this.adaptiveFrameMs,
      quality: this.quality,
      shadowMapSize: preset.shadowMapSize,
      shadowUpdateStride: preset.shadowUpdateStride,
      rectLightsActive: this.rectLights.filter((light) => light.visible).length,
      frameCap: frameCap(this.mobileLike, this.quality),
      animationStride: this.mobileLike ? 1 : preset.animationStride,
      blobShadowInstances: this.blobShadows.mesh.count,
      characterTexturesBeforeSharing: this.characterResourceSharing?.texturesBefore ?? 0,
      characterTexturesAfterSharing: this.characterResourceSharing?.texturesAfter ?? 0,
      characterMaterialsBeforeSharing: this.characterResourceSharing?.materialsBefore ?? 0,
      characterMaterialsAfterSharing: this.characterResourceSharing?.materialsAfter ?? 0,
      renderer: this.gpu.renderer,
      webgl2: this.gpu.webgl2,
      software: this.gpu.software,
      contextLost: this.contextLost,
      activeUpgradeVisuals: this.upgradeVisuals.getActiveCount(),
    };
  }
}

export { CAMERA_VIEWS };
