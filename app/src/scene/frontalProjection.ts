/** Elevated, symmetrical frontal projection. Shared by illustration, actor depth
 * sorting, labels and interactive hit targets. Horizontal edges stay level. */
export function projectFrontal(x: number, y: number, z = 0): [number, number] {
  return [500 + x * (34.5 - .34 * y), 322 - 24 * y - z * 33];
}
