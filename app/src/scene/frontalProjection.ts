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

/** Whole-viewport camera. Logical pixels track the viewport aspect; map geometry
 * keeps its own proportions and leaves high-value action targets in the centre. */
export function immersiveProjection(width: number, height: number, portrait: boolean) {
  const back = portrait ? Math.min(210, height * .24) : 106;
  const front = portrait ? Math.max(back + 160, height - Math.min(320, height * .32)) : height - 42;
  const depth = (front - back) / 18;
  const center = (back + front) / 2;
  const halfWidth = width * (portrait ? .465 : .44);
  return (x: number, y: number, z = 0): [number, number] => [
    width / 2 + x * (halfWidth / 12 - y * (portrait ? .10 : .21)),
    center - depth * y - z * 33,
  ];
}
