import { describe, expect, it } from 'vitest';
import { projectFrontal as project } from '../src/scene/frontalProjection';

describe('frontal office camera', () => {
  it('keeps horizontal edges level regardless of depth and height', () => {
    for (const y of [-9, -2.1, 0, 9]) for (const z of [0, .89, 1.25]) {
      expect(project(-12, y, z)[1]).toBe(project(12, y, z)[1]);
    }
  });
  it('centres the entrance and rear wall and balances the side edges', () => {
    for (const y of [-9, 0, 9]) {
      expect(project(0, y)[0]).toBe(500);
      expect(project(-12, y)[0] + project(12, y)[0]).toBeCloseTo(1000);
    }
  });
  it('preserves elevated depth with a mildly narrower rear wall', () => {
    expect(project(12, 9)[0]).toBeLessThan(project(12, -9)[0]);
    expect(project(0, 9)[1]).toBeLessThan(project(0, -9)[1]);
    expect(project(0, 0, 1)[1]).toBeLessThan(project(0, 0)[1]);
  });
  it('fits the entire floor inside the 1000 × 600 canvas', () => {
    for (const x of [-12.19, 12.19]) for (const y of [-9.14, 9.14]) {
      const [sx, sy] = project(x, y, -.36);
      expect(sx).toBeGreaterThan(0); expect(sx).toBeLessThan(1000);
      expect(sy).toBeGreaterThan(0); expect(sy).toBeLessThan(600);
    }
  });
});

import { projectPortrait, PORTRAIT_WIDTH, PORTRAIT_HEIGHT } from '../src/scene/frontalProjection';

describe('portrait phone camera', () => {
  it('fits the full office on a tall frame without tilting horizontal edges', () => {
    for (const y of [-9.14, 0, 9.14]) {
      const left = projectPortrait(-12.19, y);
      const right = projectPortrait(12.19, y);
      expect(left[1]).toBe(right[1]);
      expect(left[0]).toBeGreaterThan(0);
      expect(right[0]).toBeLessThan(PORTRAIT_WIDTH);
      expect(left[1]).toBeGreaterThan(0);
      expect(right[1]).toBeLessThan(PORTRAIT_HEIGHT);
      expect(projectPortrait(0, y)[0]).toBe(PORTRAIT_WIDTH / 2);
    }
    expect(projectPortrait(0,9,1.25)[1]).toBeGreaterThan(0);
    expect(projectPortrait(0,-9.14,-.36)[1]).toBeLessThan(PORTRAIT_HEIGHT);
    expect(PORTRAIT_HEIGHT).toBeGreaterThan(PORTRAIT_WIDTH);
  });
  it('uses more vertical pixels for the office public area', () => {
    const portraitDepth=projectPortrait(0,-9)[1]-projectPortrait(0,9)[1];
    const desktopDepth=project(0,-9)[1]-project(0,9)[1];
    expect(portraitDepth).toBeGreaterThan(desktopDepth);
  });
});

import { immersiveProjection } from '../src/scene/frontalProjection';
describe('immersive Android viewport', () => {
  for (const [w,h,portrait] of [[680,1474,true],[680,1209,true],[1301,600,false],[1067,600,false]] as const) {
    it(`keeps the office and active targets inside ${w} × ${h}`, () => {
      const p=immersiveProjection(w,h,portrait);
      for(const y of [-9.14,0,9.14]){
        expect(p(-12.19,y)[0]).toBeGreaterThan(0);
        expect(p(12.19,y)[0]).toBeLessThan(w);
        expect(p(-12.19,y)[1]).toEqual(p(12.19,y)[1]);
        expect(p(0,y)[1]).toBeGreaterThan(0);
        expect(p(0,y)[1]).toBeLessThan(h);
      }
      expect(p(0,9,1.25)[1]).toBeGreaterThan(0);
      expect(p(0,-9,0)[1]).toBeLessThan(h);
      expect(p(0,-2,2.14)[0]).toEqual(w/2);
    });
  }
});
