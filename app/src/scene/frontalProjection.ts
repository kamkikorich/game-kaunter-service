/** Elevated, symmetrical frontal projection. Shared by illustration, actor depth
 * sorting, labels and interactive hit targets. Horizontal edges stay level. */
export function projectFrontal(x: number, y: number, z = 0): [number, number] {
  return [500 + x * (34.5 - .34 * y), 322 - 24 * y - z * 33];
}

/** Phone portrait camera: a genuinely taller, higher-angle composition rather than
 * shrinking or stretching the desktop bitmap. Coordinates and interactions stay shared. */
export const PORTRAIT_WIDTH = 680;
export const PORTRAIT_HEIGHT = 780;
export function projectPortrait(x: number, y: number, z = 0): [number, number] {
  return [340 + x * (25.5 - .16 * y), 400 - 36 * y - z * 33];
}
