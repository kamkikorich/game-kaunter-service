/**
 * Lightweight procedural 3D visuals for purchased office upgrades.
 * Zero external GLBs, <= 8 draw calls total, aligned to Three.js coords (Z = -BlenderY).
 */
import * as THREE from 'three';
import { OFFICE_LAYOUT } from '../data/layout';
import type { UpgradeId } from '../game/campaign';

const CUSHION_COLORS = [0x4ca8b8, 0x4ca8b8, 0x34a87d, 0xd9a94e];
const EXPRESS_COLORS = [0x45d3ff, 0x45d3ff, 0x38e59d, 0x7bffdf];

interface SteamPuff {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  heightSpan: number;
}

export class OfficeUpgradesVisuals {
  private readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly coffeeGroup = new THREE.Group();
  private readonly coffeeLv2Group = new THREE.Group();
  private readonly coffeeLv3Group = new THREE.Group();
  private readonly cushionsMesh: THREE.InstancedMesh;
  private readonly cushionMat: THREE.MeshStandardMaterial;
  private readonly expressGroup = new THREE.Group();
  private readonly expressMat: THREE.MeshBasicMaterial;
  private readonly priorityGroup = new THREE.Group();
  private readonly priorityLv2Group = new THREE.Group();
  private readonly priorityMat: THREE.MeshStandardMaterial;
  private readonly communityGroup = new THREE.Group();
  private readonly communityPanels: THREE.Mesh[] = [];
  private communityLevel = 0;
  private readonly steamPuffs: SteamPuff[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private levels: Record<UpgradeId, number> = {
    coffee_bar: 0,
    comfy_seats: 0,
    fast_kiosk: 0,
    priority_pro: 0,
  };
  private animTime = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root.name = 'office_upgrades_visuals';

    // --------------------------------------------------------- 1. coffee_bar
    this.coffeeGroup.name = 'upgrade_coffee_bar';
    const ceramicMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf4eee4, roughness: 0.32, metalness: 0.08 }));
    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9a94e, roughness: 0.3, metalness: 0.78 }));
    const espressoMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1d2533, roughness: 0.38, metalness: 0.45 }));
    const ledMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    const steamMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfff8ed, transparent: true, opacity: 0.42, depthWrite: false }),
    );

    // Lv1: porcelain cup + saucer on counter divider (0, 1.03, 1.78) + pantry accent (-2.1, 1.02, -7.15)
    const saucerGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.085, 0.02, 14));
    const cupGeo = this.trackGeo(new THREE.CylinderGeometry(0.068, 0.052, 0.09, 12));
    const counterSaucer = new THREE.Mesh(saucerGeo, ceramicMat);
    counterSaucer.position.set(0, 1.04, 1.78);
    const counterCup = new THREE.Mesh(cupGeo, ceramicMat);
    counterCup.position.set(0, 1.09, 1.78);
    const pantryCup = new THREE.Mesh(cupGeo, ceramicMat);
    pantryCup.position.set(-2.1, 1.07, -7.15);
    this.coffeeGroup.add(counterSaucer, counterCup, pantryCup);

    const puffGeo = this.trackGeo(new THREE.SphereGeometry(0.048, 8, 8));
    for (let i = 0; i < 3; i += 1) {
      const puff = new THREE.Mesh(puffGeo, steamMat);
      const baseX = i === 2 ? 0.03 : i === 0 ? -0.02 : 0.02;
      const baseZ = 1.78;
      const baseY = 1.18 + i * 0.05;
      puff.position.set(baseX, baseY, baseZ);
      this.steamPuffs.push({ mesh: puff, baseX, baseY, baseZ, phase: i * 2.1, heightSpan: i === 2 ? 0.44 : 0.32 });
      if (i < 2) this.coffeeGroup.add(puff);
      else this.coffeeLv3Group.add(puff);
    }

    // Lv2: compact matte-dark + gold espresso machine block with warm amber LED
    const machGeo = this.trackGeo(new THREE.BoxGeometry(0.38, 0.28, 0.24));
    const machine = new THREE.Mesh(machGeo, espressoMat);
    machine.position.set(0, 1.17, 1.56);
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.045, 0.255));
    const trim = new THREE.Mesh(trimGeo, goldMat);
    trim.position.set(0, 1.31, 1.56);
    const ledGeo = this.trackGeo(new THREE.SphereGeometry(0.026, 8, 8));
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0.11, 1.24, 1.69);
    this.coffeeLv2Group.add(machine, trim, led);

    // Lv3: warm halo ring around barista station
    const haloGeo = this.trackGeo(new THREE.RingGeometry(0.22, 0.3, 24));
    const haloMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffd27a, side: THREE.DoubleSide, transparent: true, opacity: 0.48, depthWrite: false }),
    );
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(0, 1.036, 1.78);
    this.coffeeLv3Group.add(halo);
    this.coffeeGroup.add(this.coffeeLv2Group, this.coffeeLv3Group);
    this.root.add(this.coffeeGroup);

    // --------------------------------------------------------- 2. comfy_seats (single InstancedMesh)
    const cushionGeo = this.trackGeo(new THREE.BoxGeometry(0.44, 0.065, 0.42));
    this.cushionMat = this.trackMat(new THREE.MeshStandardMaterial({ color: CUSHION_COLORS[1], roughness: 0.62, metalness: 0.05 }));
    const seats = OFFICE_LAYOUT.waiting_seats;
    this.cushionsMesh = new THREE.InstancedMesh(cushionGeo, this.cushionMat, seats.length);
    this.cushionsMesh.name = 'upgrade_comfy_seats';
    const dummy = new THREE.Object3D();
    seats.forEach((seat, idx) => {
      dummy.position.set(seat.x, 0.49, -seat.y);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.cushionsMesh.setMatrixAt(idx, dummy.matrix);
    });
    this.cushionsMesh.instanceMatrix.needsUpdate = true;
    this.root.add(this.cushionsMesh);

    // --------------------------------------------------------- 3. fast_kiosk
    this.expressGroup.name = 'upgrade_fast_kiosk';
    this.expressMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: EXPRESS_COLORS[1],
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const chevronGeo = this.trackGeo(new THREE.PlaneGeometry(0.68, 0.14));
    for (const z of [4.2, 5.2, 6.2]) {
      const leftBar = new THREE.Mesh(chevronGeo, this.expressMat);
      leftBar.rotation.set(-Math.PI / 2, 0, Math.PI * 0.2);
      leftBar.position.set(-0.22, 0.025, z);
      const rightBar = new THREE.Mesh(chevronGeo, this.expressMat);
      rightBar.rotation.set(-Math.PI / 2, 0, -Math.PI * 0.2);
      rightBar.position.set(0.22, 0.025, z);
      this.expressGroup.add(leftBar, rightBar);
    }
    const kioskRingGeo = this.trackGeo(new THREE.RingGeometry(0.36, 0.48, 24));
    for (const kz of [7.85, 6.55]) {
      const ring = new THREE.Mesh(kioskRingGeo, this.expressMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(-10.55, 0.03, kz);
      this.expressGroup.add(ring);
    }
    this.root.add(this.expressGroup);

    // --------------------------------------------------------- 4. priority_pro
    this.priorityGroup.name = 'upgrade_priority_pro';
    this.priorityMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4c75f,
        emissive: 0xd9a12d,
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.72,
      }),
    );
    const vipFloorGeo = this.trackGeo(new THREE.RingGeometry(0.36, 0.56, 6));
    const vipFloor = new THREE.Mesh(vipFloorGeo, this.priorityMat);
    vipFloor.rotation.x = -Math.PI / 2;
    vipFloor.position.set(0, 0.026, 3.25);

    const accentBarGeo = this.trackGeo(new THREE.BoxGeometry(1.18, 0.032, 0.055));
    const c1Bar = new THREE.Mesh(accentBarGeo, this.priorityMat);
    c1Bar.position.set(-2.42, 1.035, 2.08);
    const c2Bar = new THREE.Mesh(accentBarGeo, this.priorityMat);
    c2Bar.position.set(2.42, 1.035, 2.08);
    this.priorityGroup.add(vipFloor, c1Bar, c2Bar);

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.035, 0.05, 0.78, 10));
    const capGeo = this.trackGeo(new THREE.SphereGeometry(0.052, 10, 10));
    for (const px of [-0.82, 0.82]) {
      const post = new THREE.Mesh(postGeo, this.priorityMat);
      post.position.set(px, 0.39, 3.35);
      const cap = new THREE.Mesh(capGeo, this.priorityMat);
      cap.position.set(px, 0.8, 3.35);
      this.priorityLv2Group.add(post, cap);
    }
    this.priorityGroup.add(this.priorityLv2Group);
    this.root.add(this.priorityGroup);

    // --------------------------------------------------------- 5. kisah keningau display board
    // A small freestanding "Kisah Keningau" board near the public entrance. Each collected
    // journal pillar lights one panel, so community progress visibly changes the office.
    this.communityGroup.name = 'upgrade_kisah_board';
    const boardMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x14304b, roughness: 0.72, metalness: 0.08 }));
    const frameMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd9a94e, roughness: 0.36, metalness: 0.62 }));
    const boardPostGeo = this.trackGeo(new THREE.BoxGeometry(0.07, 1.68, 0.07));
    for (const px of [-0.72, 0.72]) {
      const post = new THREE.Mesh(boardPostGeo, frameMat);
      post.position.set(px, 0.84, 0);
      const foot = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.34, 0.05, 0.34)), frameMat);
      foot.position.set(px, 0.025, 0);
      this.communityGroup.add(post, foot);
    }
    const board = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.5, 0.92, 0.06)), boardMat);
    board.position.set(0, 1.2, 0);
    const header = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.62, 0.12, 0.1)), frameMat);
    header.position.set(0, 1.72, 0);
    this.communityGroup.add(board, header);
    const panelColors = [0x5adab9, 0xe2b665, 0x6eb8e8, 0xe88fb0, 0x8fd694];
    const panelGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 0.62, 0.025));
    for (let i = 0; i < 5; i += 1) {
      const panel = new THREE.Mesh(panelGeo, this.trackMat(new THREE.MeshStandardMaterial({
        color: panelColors[i], roughness: 0.45, metalness: 0.1, emissive: panelColors[i], emissiveIntensity: 0.12,
      })));
      panel.position.set(-0.52 + i * 0.26, 1.16, 0.048);
      panel.visible = false;
      this.communityPanels.push(panel);
      this.communityGroup.add(panel);
    }
    this.communityGroup.position.set(-11.55, 0, 5.35);
    this.communityGroup.rotation.y = Math.PI / 2;
    this.communityGroup.visible = false;
    this.root.add(this.communityGroup);

    this.scene.add(this.root);
    this.applyUpgrades(this.levels);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  applyUpgrades(upgrades: Record<UpgradeId, number>): void {
    this.levels = {
      coffee_bar: Math.max(0, Math.min(3, Math.floor(upgrades.coffee_bar ?? 0))),
      comfy_seats: Math.max(0, Math.min(3, Math.floor(upgrades.comfy_seats ?? 0))),
      fast_kiosk: Math.max(0, Math.min(3, Math.floor(upgrades.fast_kiosk ?? 0))),
      priority_pro: Math.max(0, Math.min(2, Math.floor(upgrades.priority_pro ?? 0))),
    };

    this.coffeeGroup.visible = this.levels.coffee_bar >= 1;
    this.coffeeLv2Group.visible = this.levels.coffee_bar >= 2;
    this.coffeeLv3Group.visible = this.levels.coffee_bar >= 3;

    this.cushionsMesh.visible = this.levels.comfy_seats >= 1;
    if (this.levels.comfy_seats >= 1) {
      this.cushionMat.color.setHex(CUSHION_COLORS[this.levels.comfy_seats]);
    }

    this.expressGroup.visible = this.levels.fast_kiosk >= 1;
    if (this.levels.fast_kiosk >= 1) {
      this.expressMat.color.setHex(EXPRESS_COLORS[this.levels.fast_kiosk]);
      this.expressMat.opacity = 0.24 + this.levels.fast_kiosk * 0.1;
    }

    this.priorityGroup.visible = this.levels.priority_pro >= 1;
    this.priorityLv2Group.visible = this.levels.priority_pro >= 2;
    this.priorityMat.emissiveIntensity = 0.3 + this.levels.priority_pro * 0.22;
  }

  /** Show one board panel per journal milestone (cards heard: 1, 5, 9, 14, 20). */
  applyCommunity(heardCards: number): void {
    const count = Math.max(0, Math.floor(Number.isFinite(heardCards) ? heardCards : 0));
    const level = count >= 20 ? 5 : count >= 14 ? 4 : count >= 9 ? 3 : count >= 5 ? 2 : count >= 1 ? 1 : 0;
    this.communityLevel = level;
    this.communityGroup.visible = level >= 1;
    this.communityPanels.forEach((panel, i) => {
      panel.visible = i < level;
    });
  }

  update(dt: number, reducedMotion = false): void {
    if (reducedMotion || dt <= 0) return;
    this.animTime += Math.min(0.1, dt);

    if (this.levels.coffee_bar >= 1) {
      for (const puff of this.steamPuffs) {
        if (!puff.mesh.parent?.visible) continue;
        const cycle = (this.animTime * 0.72 + puff.phase) % 1;
        puff.mesh.position.y = puff.baseY + cycle * puff.heightSpan;
        puff.mesh.position.x = puff.baseX + Math.sin(this.animTime * 2.2 + puff.phase) * 0.03;
        puff.mesh.scale.setScalar(0.65 + cycle * 0.75);
      }
    }

    if (this.levels.fast_kiosk >= 1) {
      const speed = 1.8 + this.levels.fast_kiosk * 0.55;
      const base = 0.2 + this.levels.fast_kiosk * 0.09;
      this.expressMat.opacity = base + Math.sin(this.animTime * speed) * 0.1;
    }

    if (this.levels.priority_pro >= 1) {
      this.priorityMat.emissiveIntensity = 0.3 + this.levels.priority_pro * 0.16 + Math.sin(this.animTime * 2.2) * 0.12;
    }
  }

  getActiveCount(): number {
    let count = 0;
    if (this.levels.coffee_bar >= 1) count += 1;
    if (this.levels.comfy_seats >= 1) count += 1;
    if (this.levels.fast_kiosk >= 1) count += 1;
    if (this.levels.priority_pro >= 1) count += 1;
    if (this.communityLevel >= 1) count += 1;
    return count;
  }

  dispose(): void {
    this.scene.remove(this.root);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.cushionsMesh.dispose();
  }
}
