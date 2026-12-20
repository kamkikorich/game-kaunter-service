import * as THREE from 'three';
import type { QualityPreset } from './quality';

const OUTGOING_LIGHT_ANCHOR = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
const STYLIZED_CACHE_KEY = 'perkeso-stylized-semi-realistic-v1';

type UniformValue = { value: unknown };
type StylizedUniforms = Record<string, UniformValue>;

interface StylizedBaseValues {
  roughness: number;
  metalness: number;
  envMapIntensity: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Applies the shared mobile-game/semi-realistic look to a MeshStandardMaterial without
 * replacing its textures, alpha mode, skinning support or emissive behaviour.
 *
 * The shader edit is deliberately small: it keeps Three.js' standard/rect-area lighting
 * pipeline, then shapes the accumulated diffuse response with a soft banded ramp, a mild
 * saturation lift and a restrained cool rim. That gives cleaner game-like silhouettes while
 * avoiding the flat, unlit look of a pure toon material.
 */
export function applyStylizedMaterial(material: THREE.Material, preset: QualityPreset): void {
  const m = material as THREE.MeshStandardMaterial & { isMeshStandardMaterial?: boolean };
  if (!m.isMeshStandardMaterial) return;
  const materialName = (m.name || '').toLowerCase();
  const physical = m as THREE.MeshPhysicalMaterial;
  // Keep glazing smooth and physically readable; stylization is for opaque lit surfaces.
  if (materialName.startsWith('glass') || (physical.transmission ?? 0) > 0) return;

  if (!m.userData.stylizedBase) {
    m.userData.stylizedBase = {
      roughness: m.roughness,
      metalness: m.metalness,
      envMapIntensity: m.envMapIntensity,
    } satisfies StylizedBaseValues;
  }
  const base = m.userData.stylizedBase as StylizedBaseValues;

  m.roughness = Math.max(preset.roughnessMin, Math.min(preset.roughnessMax, base.roughness));
  m.metalness = Math.min(base.metalness, 0.08);
  m.envMapIntensity = base.envMapIntensity * preset.materialEnvironmentScale;
  if (m.map) m.map.anisotropy = preset.anisotropy;

  m.userData.stylizedParams = {
    bandMix: preset.stylizedBandMix,
    bands: preset.stylizedBands,
    rimStrength: preset.stylizedRimStrength,
    saturation: preset.stylizedSaturation,
  };

  const updateUniforms = (uniforms: StylizedUniforms): void => {
    if (uniforms.uStylizedBandMix) uniforms.uStylizedBandMix.value = preset.stylizedBandMix;
    if (uniforms.uStylizedBands) uniforms.uStylizedBands.value = preset.stylizedBands;
    if (uniforms.uStylizedRimStrength) uniforms.uStylizedRimStrength.value = preset.stylizedRimStrength;
    if (uniforms.uStylizedSaturation) uniforms.uStylizedSaturation.value = preset.stylizedSaturation;
  };

  const existingUniforms = m.userData.stylizedUniforms as StylizedUniforms | undefined;
  if (existingUniforms) updateUniforms(existingUniforms);

  if (!m.userData.stylizedShaderPatched) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uStylizedBandMix = { value: preset.stylizedBandMix };
      shader.uniforms.uStylizedBands = { value: preset.stylizedBands };
      shader.uniforms.uStylizedRimStrength = { value: preset.stylizedRimStrength };
      shader.uniforms.uStylizedSaturation = { value: preset.stylizedSaturation };
      shader.uniforms.uStylizedRimColor = { value: new THREE.Vector3(0.58, 0.74, 1.0) };
      m.userData.stylizedUniforms = shader.uniforms as StylizedUniforms;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform float uStylizedBandMix;
uniform float uStylizedBands;
uniform float uStylizedRimStrength;
uniform float uStylizedSaturation;
uniform vec3 uStylizedRimColor;`,
      );

      const inject = `
	{
		float stylizedLuma = dot(totalDiffuse, vec3(0.2126, 0.7152, 0.0722));
		float stylizedBand = floor(stylizedLuma * uStylizedBands) / max(uStylizedBands, 1.0);
		float stylizedBandAmount = uStylizedBandMix * smoothstep(0.025, 0.18, stylizedLuma);
		float stylizedBandScale = stylizedBand / max(stylizedLuma, 0.0001);
		totalDiffuse *= mix(1.0, min(stylizedBandScale, 1.28), clamp(stylizedBandAmount, 0.0, 1.0));
		float stylizedGray = dot(totalDiffuse, vec3(0.2126, 0.7152, 0.0722));
		totalDiffuse = mix(vec3(stylizedGray), totalDiffuse, uStylizedSaturation);
		float stylizedNdotV = saturate(dot(normalize(normal), normalize(vViewPosition)));
		float stylizedRim = pow(1.0 - stylizedNdotV, 2.35);
		totalDiffuse += diffuseColor.rgb * uStylizedRimColor * stylizedRim * uStylizedRimStrength;
	}
`;
      if (shader.fragmentShader.includes(OUTGOING_LIGHT_ANCHOR)) {
        shader.fragmentShader = shader.fragmentShader.replace(OUTGOING_LIGHT_ANCHOR, `${inject}\t${OUTGOING_LIGHT_ANCHOR}`);
      }
    };
    m.customProgramCacheKey = () => STYLIZED_CACHE_KEY;
    m.userData.stylizedShaderPatched = true;
    // Only the first patch needs a recompile; later preset changes are uniform/value updates.
    m.needsUpdate = true;
  }
}

export function forEachMaterial(root: THREE.Object3D, callback: (material: THREE.Material) => void): void {
  const seen = new Set<string>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!(mesh as unknown as { isMesh?: boolean }).isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material || seen.has(material.uuid)) continue;
      seen.add(material.uuid);
      callback(material);
    }
  });
}

/** Clamp helper exported for small runtime material adjustments. */
export function clampUnit(value: number): number {
  return clamp01(value);
}
