import { describe, expect, it } from 'vitest';
import {
  QUALITY_STORAGE_KEY,
  classifyDeviceProfile,
  readSavedQuality,
  saveQualityPreference,
} from '../src/scene/deviceProfile';
import type { StorageLike } from '../src/game/shiftRecords';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

describe('deviceProfile', () => {
  it('routes software WebGL to low quality without MSAA', () => {
    const p = classifyDeviceProfile({
      software: true,
      renderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))',
      mobileLike: false,
      devicePixelRatio: 2,
    });
    expect(p.tier).toBe('software');
    expect(p.quality).toBe('low');
    expect(p.antialias).toBe(false);
  });

  it('classifies budget Android devices (RAM, cores, GPU regex, saveData) as budget-mobile low', () => {
    const base = {
      software: false,
      renderer: 'Adreno (TM) 740',
      mobileLike: true,
      devicePixelRatio: 2.75,
      deviceMemory: 8,
      hardwareConcurrency: 8,
      saveData: false,
    };
    expect(classifyDeviceProfile({ ...base, deviceMemory: 2 }).tier).toBe('budget-mobile');
    expect(classifyDeviceProfile({ ...base, hardwareConcurrency: 4 }).quality).toBe('low');
    expect(classifyDeviceProfile({ ...base, saveData: true }).antialias).toBe(false);
    expect(classifyDeviceProfile({ ...base, renderer: 'Mali-G52 MC2' }).tier).toBe('budget-mobile');
    expect(classifyDeviceProfile({ ...base, renderer: 'Adreno (TM) 610' }).quality).toBe('low');
  });

  it('keeps edge smoothing enabled on standard mobile at both low and high screen DPR', () => {
    const hiDpr = classifyDeviceProfile({
      software: false,
      renderer: 'Apple GPU',
      mobileLike: true,
      devicePixelRatio: 3,
      deviceMemory: 8,
      hardwareConcurrency: 6,
    });
    expect(hiDpr.tier).toBe('mobile');
    expect(hiDpr.quality).toBe('medium');
    expect(hiDpr.antialias).toBe(true);

    const lowDpr = classifyDeviceProfile({
      software: false,
      renderer: 'Adreno (TM) 740',
      mobileLike: true,
      devicePixelRatio: 1.5,
      deviceMemory: 8,
      hardwareConcurrency: 8,
    });
    expect(lowDpr.tier).toBe('mobile');
    expect(lowDpr.quality).toBe('medium');
    expect(lowDpr.antialias).toBe(true);
  });

  it('classifies desktop hardware GPU as high quality with MSAA enabled', () => {
    const desk = classifyDeviceProfile({
      software: false,
      renderer: 'NVIDIA GeForce RTX 4060',
      mobileLike: false,
      devicePixelRatio: 1,
    });
    expect(desk.tier).toBe('desktop');
    expect(desk.quality).toBe('high');
    expect(desk.antialias).toBe(true);
  });

  it('reads and writes saved quality preferences defensively', () => {
    const store = memoryStorage();
    expect(readSavedQuality(store)).toBeNull();
    expect(saveQualityPreference('ultra', store)).toBe(true);
    expect(store.data.get(QUALITY_STORAGE_KEY)).toBe('ultra');
    expect(readSavedQuality(store)).toBe('ultra');
    store.data.set(QUALITY_STORAGE_KEY, 'lite');
    expect(readSavedQuality(store)).toBe('low');
    store.data.set(QUALITY_STORAGE_KEY, 'invalid-tier');
    expect(readSavedQuality(store)).toBeNull();
    expect(readSavedQuality(null)).toBeNull();
    expect(saveQualityPreference('high', null)).toBe(false);
  });
});
