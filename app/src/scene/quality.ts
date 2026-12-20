export type QualityLevel = 'low' | 'medium' | 'high' | 'ultra';
export type LegacyQualityLevel = 'lite' | 'balanced';
export type QualityInput = QualityLevel | LegacyQualityLevel;

export interface QualityPreset {
  id: QualityLevel;
  label: string;
  description: string;
  /** Hard caps in device-independent pixels. */
  minPixelRatio: number;
  maxPixelRatio: number;
  adaptiveResolution: boolean;
  targetFrameMs: number;
  shadowMode: 'off' | 'basic' | 'soft';
  shadowMapSize: number;
  shadowRadius: number;
  shadowUpdateStride: number;
  environmentShadowCasters: 'none' | 'key-props' | 'full';
  rectLightBudget: number;
  hemisphereIntensity: number;
  sunIntensity: number;
  environmentIntensity: number;
  materialEnvironmentScale: number;
  anisotropy: number;
  exposure: number;
  stylizedBandMix: number;
  stylizedBands: number;
  stylizedRimStrength: number;
  stylizedSaturation: number;
  roughnessMin: number;
  roughnessMax: number;
  blobShadowOpacity: number;
  animationStride: number;
}

export const QUALITY_LEVELS: QualityLevel[] = ['low', 'medium', 'high', 'ultra'];

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  low: {
    id: 'low',
    label: 'LOW',
    description: 'Mobile compatibility · adaptive resolution · blob shadows',
    minPixelRatio: 0.5,
    maxPixelRatio: 0.75,
    adaptiveResolution: true,
    targetFrameMs: 24,
    shadowMode: 'off',
    shadowMapSize: 0,
    shadowRadius: 0,
    shadowUpdateStride: 0,
    environmentShadowCasters: 'none',
    rectLightBudget: 0,
    hemisphereIntensity: 0.28,
    sunIntensity: 1.22,
    environmentIntensity: 0.18,
    materialEnvironmentScale: 0.42,
    anisotropy: 1,
    exposure: 1.08,
    stylizedBandMix: 0.42,
    stylizedBands: 3,
    stylizedRimStrength: 0.08,
    stylizedSaturation: 1.1,
    roughnessMin: 0.66,
    roughnessMax: 0.94,
    blobShadowOpacity: 0.66,
    animationStride: 2,
  },
  medium: {
    id: 'medium',
    label: 'MEDIUM',
    description: 'GTX 1050 laptop · 512 px key shadows · adaptive resolution',
    minPixelRatio: 0.65,
    maxPixelRatio: 1.0,
    adaptiveResolution: true,
    targetFrameMs: 21,
    shadowMode: 'basic',
    shadowMapSize: 512,
    shadowRadius: 1.6,
    shadowUpdateStride: 2,
    environmentShadowCasters: 'key-props',
    rectLightBudget: 3,
    hemisphereIntensity: 0.24,
    sunIntensity: 1.32,
    environmentIntensity: 0.23,
    materialEnvironmentScale: 0.62,
    anisotropy: 2,
    exposure: 1.04,
    stylizedBandMix: 0.32,
    stylizedBands: 3,
    stylizedRimStrength: 0.105,
    stylizedSaturation: 1.08,
    roughnessMin: 0.58,
    roughnessMax: 0.9,
    blobShadowOpacity: 0.44,
    animationStride: 1,
  },
  high: {
    id: 'high',
    label: 'HIGH',
    description: 'Modern desktop · 1K soft shadows · adaptive resolution',
    minPixelRatio: 0.75,
    maxPixelRatio: 1.35,
    adaptiveResolution: true,
    targetFrameMs: 18.5,
    shadowMode: 'soft',
    shadowMapSize: 1024,
    shadowRadius: 2.4,
    shadowUpdateStride: 1,
    environmentShadowCasters: 'full',
    rectLightBudget: 6,
    hemisphereIntensity: 0.2,
    sunIntensity: 1.42,
    environmentIntensity: 0.28,
    materialEnvironmentScale: 0.82,
    anisotropy: 4,
    exposure: 1.0,
    stylizedBandMix: 0.22,
    stylizedBands: 4,
    stylizedRimStrength: 0.12,
    stylizedSaturation: 1.06,
    roughnessMin: 0.48,
    roughnessMax: 0.86,
    blobShadowOpacity: 0.32,
    animationStride: 1,
  },
  ultra: {
    id: 'ultra',
    label: 'ULTRA',
    description: 'RTX desktop · 2K soft shadows · full light rig',
    minPixelRatio: 1.0,
    maxPixelRatio: 2.0,
    adaptiveResolution: false,
    targetFrameMs: 16.7,
    shadowMode: 'soft',
    shadowMapSize: 2048,
    shadowRadius: 3.0,
    shadowUpdateStride: 1,
    environmentShadowCasters: 'full',
    rectLightBudget: 10,
    hemisphereIntensity: 0.18,
    sunIntensity: 1.48,
    environmentIntensity: 0.34,
    materialEnvironmentScale: 1.0,
    anisotropy: 8,
    exposure: 1.0,
    stylizedBandMix: 0.1,
    stylizedBands: 4,
    stylizedRimStrength: 0.09,
    stylizedSaturation: 1.04,
    roughnessMin: 0.38,
    roughnessMax: 0.84,
    blobShadowOpacity: 0.25,
    animationStride: 1,
  },
};

export function normalizeQuality(input: string | null | undefined): QualityLevel | null {
  if (!input) return null;
  const value = input.toLowerCase();
  if (value === 'lite') return 'low';
  if (value === 'balanced') return 'medium';
  return (QUALITY_LEVELS as string[]).includes(value) ? (value as QualityLevel) : null;
}

export function qualityPreset(input: QualityLevel): QualityPreset {
  return QUALITY_PRESETS[input];
}

export const QUALITY_LABELS: Record<QualityLevel, string> = {
  low: 'LOW',
  medium: 'MEDIUM',
  high: 'HIGH',
  ultra: 'ULTRA',
};
