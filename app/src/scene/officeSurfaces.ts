import * as THREE from 'three';
import { OFFICE_LAYOUT } from '../data/layout';
import type { QualityPreset } from './quality';

const { building, counter } = OFFICE_LAYOUT;

/** Floor-space contact and under-counter bounce, packed into red and green. */
function makeFloorLighting(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const scaleX = canvas.width / (building.x1 - building.x0);
  const scaleZ = canvas.height / (building.y1 - building.y0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scaleX, 0, 0, scaleZ, -building.x0 * scaleX, building.y1 * scaleZ);
  ctx.globalCompositeOperation = 'lighter';

  function footprint(x: number, z: number, rx: number, rz: number, opacity: number, rgb = '255,0,0'): void {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(rx, rz);
    const falloff = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    falloff.addColorStop(0, `rgba(${rgb},${opacity})`);
    falloff.addColorStop(0.55, `rgba(${rgb},${opacity * 0.55})`);
    falloff.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = falloff;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  const counterFront = -counter.y_center + counter.depth / 2;
  for (let x = counter.x0 + 0.15; x <= counter.x1 - 0.1; x += 0.33) {
    footprint(x, counterFront - 0.14, 0.36, 0.48, 0.66);
    footprint(x, counterFront + 0.43, 0.56, 0.83, 0.33, '0,255,0');
  }
  for (const seat of OFFICE_LAYOUT.waiting_seats) {
    footprint(seat.x, -seat.y, 0.44, 0.38, 0.48);
  }
  for (const kiosk of OFFICE_LAYOUT.kiosks) {
    footprint(kiosk.x, -kiosk.y, 0.44, 0.49, 0.8);
  }
  for (const table of OFFICE_LAYOUT.consult_tables) {
    footprint(table.x, -table.y, table.radius, table.radius, 0.53);
  }
  for (const x of [-5.30, 5.30]) footprint(x, 2.45, 0.43, 0.42, 0.72);

  const texture = new THREE.CanvasTexture(canvas);
  texture.name = 'office_floor_contact_and_bounce';
  texture.flipY = false;
  return texture;
}

const DETAIL_SIZE = 128;

/** Tileable, seeded value noise. Each field is evaluated directly in material UV space. */
function noiseField(columns: number, rows: number, seed: number): (u: number, v: number) => number {
  const values = Float32Array.from({ length: columns * rows }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  });
  const sample = (x: number, y: number) => values[((y % rows + rows) % rows) * columns + (x % columns + columns) % columns];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = Math.floor(u * columns);
    const y = Math.floor(v * rows);
    const sx = smooth(u * columns - x);
    const sy = smooth(v * rows - y);
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(sample(x, y), sample(x + 1, y), sx),
      THREE.MathUtils.lerp(sample(x, y + 1), sample(x + 1, y + 1), sx), sy,
    );
  };
}

function makeSurfaceDetail(wood: boolean): { normal: THREE.DataTexture; roughness: THREE.DataTexture } {
  const coarse = noiseField(wood ? 6 : 9, wood ? 20 : 9, wood ? 29 : 81);
  const fine = noiseField(wood ? 11 : 40, wood ? 47 : 40, wood ? 37 : 91);
  const grain = (u: number, v: number) => 0.37 * coarse(u, v) + 0.63 * fine(u, v);
  const normal = new Uint8Array(DETAIL_SIZE ** 2 * 4);
  const roughness = new Uint8Array(normal.length);
  const step = 1 / DETAIL_SIZE;
  for (let y = 0; y < DETAIL_SIZE; y++) {
    for (let x = 0; x < DETAIL_SIZE; x++) {
      const u = (x + 0.5) * step;
      const v = (y + 0.5) * step;
      const i = (y * DETAIL_SIZE + x) * 4;
      const nx = grain(u - step, v) - grain(u + step, v);
      const ny = grain(u, v - step) - grain(u, v + step);
      const length = Math.hypot(nx, ny, 1);
      normal[i] = Math.round(127.5 * (1 + nx / length));
      normal[i + 1] = Math.round(127.5 * (1 + ny / length));
      normal[i + 2] = Math.round(127.5 * (1 + 1 / length));
      normal[i + 3] = 255;
      roughness[i + 1] = Math.round(255 * (0.70 + 0.30 * coarse(u, v)));
      roughness[i + 3] = 255;
    }
  }
  const texture = (data: Uint8Array, label: string) => {
    const map = new THREE.DataTexture(data, DETAIL_SIZE, DETAIL_SIZE);
    map.name = `${wood ? 'oak_and_walnut' : 'terrazzo'}_${label}`;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  };
  return { normal: texture(normal, 'normal'), roughness: texture(roughness, 'roughness') };
}

export class OfficeSurfaces {
  private floorLighting: THREE.Texture | null = null;
  private woodDetail: ReturnType<typeof makeSurfaceDetail> | null = null;
  private tileDetail: ReturnType<typeof makeSurfaceDetail> | null = null;

  apply(material: THREE.Material, preset: QualityPreset): void {
    if (!(material instanceof THREE.MeshStandardMaterial)) return;
    const wood = /^env_wood_(oak|walnut)$/.test(material.name);
    const tile = material.name === 'env_floor_public';
    if (!wood && !tile) return;

    if (tile && !material.userData.officeFloorLighting) {
      this.floorLighting ??= makeFloorLighting();
      material.aoMap = this.floorLighting;
      material.userData.officeFloorLighting = true;
      const stylizedCompile = material.onBeforeCompile;
      const stylizedKey = material.customProgramCacheKey;
      material.customProgramCacheKey = () => `${stylizedKey.call(material)}-floor-lighting`;
      material.onBeforeCompile = (shader, renderer) => {
        stylizedCompile.call(material, shader, renderer);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vOfficeFloorUV;')
          .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
            vec4 floorWorld = modelMatrix * vec4(transformed, 1.0);
            vOfficeFloorUV = (floorWorld.xz - vec2(${building.x0.toFixed(1)}, ${(-building.y1).toFixed(1)})) /
              vec2(${(building.x1 - building.x0).toFixed(1)}, ${(building.y1 - building.y0).toFixed(1)});`);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vOfficeFloorUV;')
          .replace('#include <aomap_fragment>', `
            vec2 floorLighting = texture2D(aoMap, vOfficeFloorUV).rg;
            reflectedLight.directDiffuse *= 1.0 - 0.28 * floorLighting.r;
            reflectedLight.indirectDiffuse *= 1.0 - 0.8 * floorLighting.r;
            reflectedLight.indirectSpecular *= 1.0 - 0.65 * floorLighting.r;
            totalEmissiveRadiance += diffuseColor.rgb * vec3(0.18, 0.10, 0.044) * floorLighting.g;`);
      };
      material.needsUpdate = true;
    }

    if (wood && !material.userData.officeWoodGrain) {
      material.userData.officeWoodGrain = true;
      const stylizedCompile = material.onBeforeCompile;
      const stylizedKey = material.customProgramCacheKey;
      material.onBeforeCompile = (shader, renderer) => {
        stylizedCompile.call(material, shader, renderer);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vOfficeWoodPosition;')
          .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
            vOfficeWoodPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vOfficeWoodPosition;')
          .replace('#include <map_fragment>', `#include <map_fragment>
            float grainVariation = 0.08 * sin(dot(vOfficeWoodPosition, vec3(3.8, 0.4, 1.3))) +
              0.048 * sin(dot(vOfficeWoodPosition, vec3(1.2, 5.1, 4.6)));
            vec3 woodFloor = ${material.name.endsWith('_oak') ? 'vec3(0.41, 0.25, 0.13)' : 'vec3(0.12, 0.067, 0.037)'};
            diffuseColor.rgb = mix(diffuseColor.rgb, woodFloor, 0.26) * (1.0 + grainVariation);`);
      };
      // The two wood finishes share grain, with a different base colour in their fragment code.
      material.customProgramCacheKey = () => `${stylizedKey.call(material)}-${material.name}`;
      material.needsUpdate = true;
    }

    const mapped = preset.id !== 'low';
    const hasNormal = preset.id === 'high' || preset.id === 'ultra';
    const detail = !mapped ? null : wood
      ? (this.woodDetail ??= makeSurfaceDetail(true))
      : (this.tileDetail ??= makeSurfaceDetail(false));
    const roughnessMap = detail?.roughness ?? null;
    const normalMap = hasNormal ? detail?.normal ?? null : null;
    if (material.roughnessMap !== roughnessMap || material.normalMap !== normalMap) {
      material.roughnessMap = roughnessMap;
      material.normalMap = normalMap;
      material.needsUpdate = true;
    }
    material.roughness = (wood ? 0.53 : 0.55) + (preset.id === 'low' ? 0.14 : 0);
    material.normalScale.setScalar(wood ? 0.44 : 0.26);
  }
}
