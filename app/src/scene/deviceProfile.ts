/**
 * Global cross-device performance profiling & quality preference persistence.
 * Pure helpers (no Three.js / WebGL context creation) so they are unit-testable in Node.
 */
import { normalizeQuality, type QualityLevel } from './quality';
import type { StorageLike } from '../game/shiftRecords';

export const QUALITY_STORAGE_KEY = 'perkeso-keningau.quality.v1';

export type DeviceTier = 'budget-mobile' | 'mobile' | 'desktop' | 'software';

export interface DeviceSignals {
  software: boolean;
  renderer: string;
  mobileLike: boolean;
  devicePixelRatio: number;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  saveData?: boolean;
  reducedMotion?: boolean;
}

export interface DeviceProfile {
  tier: DeviceTier;
  quality: QualityLevel;
  antialias: boolean;
  reason: string;
}

const BUDGET_MOBILE_GPU_RE = /mali-g5|mali-t|adreno\s*(?:\(tm\)\s*)?(3|4|5|60|61)|powervr|apple a1[0-2]/i;

export function classifyDeviceProfile(signals: DeviceSignals): DeviceProfile {
  if (signals.software) {
    return {
      tier: 'software',
      quality: 'low',
      antialias: false,
      reason: 'Software WebGL',
    };
  }

  if (signals.mobileLike) {
    const lowMem = signals.deviceMemory !== undefined && signals.deviceMemory <= 3;
    const lowCores = signals.hardwareConcurrency !== undefined && signals.hardwareConcurrency <= 4;
    const budgetGpu = BUDGET_MOBILE_GPU_RE.test(signals.renderer);
    if (signals.saveData || lowMem || lowCores || budgetGpu) {
      return {
        tier: 'budget-mobile',
        quality: 'low',
        antialias: false,
        reason: 'Budget mobile / low-memory GPU',
      };
    }
    return {
      tier: 'mobile',
      quality: 'medium',
      // Disable MSAA on DPR >= 2 mobile screens to save TBDR fragment bandwidth & thermals.
      antialias: signals.devicePixelRatio < 2,
      reason: 'Standard mobile (thermal-safe 60fps balance)',
    };
  }

  return {
    tier: 'desktop',
    quality: 'high',
    antialias: true,
    reason: 'Desktop hardware GPU',
  };
}

export function detectRuntimeSignals(gpu: { software: boolean; renderer: string }): DeviceSignals {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const win = typeof window !== 'undefined' ? window : undefined;
  const ua = nav?.userAgent ?? '';
  const maxTouchPoints = nav?.maxTouchPoints ?? 0;
  const minScreen = win?.screen ? Math.min(win.screen.width, win.screen.height) : 1024;
  const mobileLike = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (maxTouchPoints > 0 && minScreen < 900);
  const navExt = nav as (Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }) | undefined;
  const reducedMotion = Boolean(win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  return {
    software: gpu.software,
    renderer: gpu.renderer,
    mobileLike,
    devicePixelRatio: Math.max(1, win?.devicePixelRatio ?? 1),
    deviceMemory: typeof navExt?.deviceMemory === 'number' ? navExt.deviceMemory : undefined,
    hardwareConcurrency: typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    saveData: Boolean(navExt?.connection?.saveData),
    reducedMotion,
  };
}

export function readSavedQuality(storage: StorageLike | null | undefined): QualityLevel | null {
  if (!storage) return null;
  try {
    return normalizeQuality(storage.getItem(QUALITY_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveQualityPreference(quality: QualityLevel, storage: StorageLike | null | undefined): boolean {
  if (!storage) return false;
  try {
    storage.setItem(QUALITY_STORAGE_KEY, quality);
    return true;
  } catch {
    return false;
  }
}

type FrameCap = 0 | 30 | 60;

export function frameCap(mobile: boolean, quality: QualityLevel, idle = false): FrameCap {
  if (!mobile) return 0;
  return idle || quality === 'low' ? 30 : 60;
}

/** Retain fractional deadlines across RAF ticks, including on 90 Hz and 144 Hz displays. */
export class MobileFramePacer {
  private deadline = 0;
  private cap: FrameCap = 0;

  shouldRender(nowMs: number, cap: FrameCap): boolean {
    const changed = cap !== this.cap;
    this.cap = cap;
    if (!cap) return true;
    const interval = 1000 / cap;
    if (changed || nowMs >= this.deadline + interval) {
      // Start a fresh interval after a stall, never replay frames from a hidden tab.
      this.deadline = nowMs + interval;
      return true;
    }
    if (nowMs + 0.5 < this.deadline) return false;
    this.deadline += interval;
    return true;
  }
}

/** A capped mobile frame includes the wait for the next display tick. */
export function resolutionAdjustment(frameMs: number, presetMs: number, cap: FrameCap): -1 | 0 | 1 {
  const interval = cap ? 1000 / cap : 0;
  if (frameMs > Math.max(presetMs, interval) * 1.25) return -1;
  if (frameMs < Math.max(presetMs * 0.58, interval * 1.05)) return 1;
  return 0;
}
