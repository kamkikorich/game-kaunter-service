import { describe, expect, it } from 'vitest';
import { frameCap, MobileFramePacer, resolutionAdjustment } from '../src/scene/deviceProfile';
import { qualityPreset } from '../src/scene/quality';

describe('mobile render budget', () => {
  it('uses 30 FPS for mobile low and menus and keeps desktop unrestricted', () => {
    expect(frameCap(true, 'low')).toBe(30);
    expect(frameCap(true, 'medium', true)).toBe(30);
    expect(frameCap(true, 'medium')).toBe(60);
    expect(frameCap(true, 'ultra')).toBe(60);
    expect(frameCap(false, 'low')).toBe(0);
    expect(frameCap(false, 'high', true)).toBe(0);
  });

  it.each([60, 90, 120, 144])('preserves fractional intervals on a %i Hz display', (hz) => {
    for (const cap of [30, 60] as const) {
      const pacer = new MobileFramePacer();
      let frames = 0;
      for (let tick = 0; tick < hz * 60; tick += 1) {
        const now = tick * 1000 / hz + (tick % 2 ? 0.1 : 0);
        if (pacer.shouldRender(now, cap)) frames += 1;
      }
      expect(frames).toBe(cap * 60);
    }
  });

  it('starts immediately on quality changes and discards missed frames on resume', () => {
    const pacer = new MobileFramePacer();
    expect(pacer.shouldRender(10, 30)).toBe(true);
    expect(pacer.shouldRender(20, 30)).toBe(false);
    expect(pacer.shouldRender(25, 60)).toBe(true);
    expect(pacer.shouldRender(2000, 60)).toBe(true);
    expect(pacer.shouldRender(2008, 60)).toBe(false);
    expect(pacer.shouldRender(2016.6, 60)).toBe(true);
    expect(pacer.shouldRender(2017, 0)).toBe(true);
    expect(pacer.shouldRender(2018, 0)).toBe(true);
  });

  it('recovers resolution at a healthy capped cadence and reduces it only under load', () => {
    const low = qualityPreset('low').targetFrameMs;
    const medium = qualityPreset('medium').targetFrameMs;
    expect(resolutionAdjustment(1000 / 30, low, 30)).toBe(1);
    expect(resolutionAdjustment(38, low, 30)).toBe(0);
    expect(resolutionAdjustment(45, low, 30)).toBe(-1);
    expect(resolutionAdjustment(1000 / 60, medium, 60)).toBe(1);
    expect(resolutionAdjustment(33, medium, 60)).toBe(-1);
    expect(resolutionAdjustment(1000 / 30, low, 0)).toBe(-1);
    expect(resolutionAdjustment(1000 / 60, medium, 0)).toBe(0);
  });
});
