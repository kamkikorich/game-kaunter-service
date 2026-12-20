import { describe, expect, it } from 'vitest';
import { chooseInitialQuality, COMPACT_VIEWPORT_MAX } from '../src/scene/qualityDefaults';

const desktop = { software: false, viewportWidth: 1440, coarsePointer: false };

describe('initial quality selection', () => {
  it('defaults to balanced on desktop hardware, with high available as an opt-in', () => {
    expect(chooseInitialQuality(desktop)).toBe('balanced');
    expect(chooseInitialQuality({ ...desktop, override: 'high' })).toBe('high');
  });

  it('defaults to lite on software rendering on any viewport', () => {
    expect(chooseInitialQuality({ ...desktop, software: true })).toBe('lite');
  });

  it('defaults to lite on a compact viewport, including the responsive layout boundary', () => {
    expect(chooseInitialQuality({ ...desktop, viewportWidth: 390 })).toBe('lite');
    expect(chooseInitialQuality({ ...desktop, viewportWidth: COMPACT_VIEWPORT_MAX })).toBe('lite');
    expect(chooseInitialQuality({ ...desktop, viewportWidth: COMPACT_VIEWPORT_MAX + 1 })).toBe('balanced');
  });

  it('defaults to lite for coarse-pointer devices, including landscape tablets', () => {
    expect(chooseInitialQuality({ ...desktop, coarsePointer: true })).toBe('lite');
  });

  it('honors every valid quality override even on a compact software renderer', () => {
    const compact = { software: true, viewportWidth: 320, coarsePointer: true };
    expect(chooseInitialQuality({ ...compact, override: 'high' })).toBe('high');
    expect(chooseInitialQuality({ ...compact, override: 'balanced' })).toBe('balanced');
    expect(chooseInitialQuality({ ...desktop, override: 'lite' })).toBe('lite');
  });

  it('ignores invalid and missing overrides and treats invalid widths as unspecified', () => {
    expect(chooseInitialQuality({ ...desktop, override: 'ultra' })).toBe('balanced');
    expect(chooseInitialQuality({ ...desktop, override: 'HIGH' })).toBe('balanced');
    expect(chooseInitialQuality({ ...desktop, override: null })).toBe('balanced');
    expect(chooseInitialQuality({ ...desktop, viewportWidth: NaN })).toBe('balanced');
    expect(chooseInitialQuality({ ...desktop, viewportWidth: 0 })).toBe('balanced');
    expect(chooseInitialQuality({ ...desktop, viewportWidth: NaN, software: true })).toBe('lite');
  });
});
