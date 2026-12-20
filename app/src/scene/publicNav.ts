import { OFFICE_LAYOUT, ORDERED_SEAT_IDS, b2t, type LayoutPoint, type LayoutWaitingSeat } from '../data/layout';
import { NavGrid, type Vec2 } from './navGrid';

export interface WaitSeatPlan {
  id: string;
  bank: string;
  row: 'front' | 'rear';
  seat: Vec2;
  approach: Vec2;
  facingYaw: number;
}

/**
 * Public-zone navigation plan derived from the shared layout. Coordinates are in Three.js
 * space (x east, z toward the entrance/+south). Chairs are solid rows; a seated visitor is
 * represented by an approach point in front of the row plus a short scripted slide onto the seat.
 */
export interface PublicNavPlan {
  grid: NavGrid;
  entry: Vec2;
  exit: Vec2;
  kioskStands: Vec2[];
  kioskHolding: Vec2;
  queueSpots: Vec2[];
  overflowSpots: Vec2[];
  counterStands: Record<string, Vec2>;
  seats: Map<string, WaitSeatPlan>;
  seatIds: string[];
}

const KIOSK_STANDS: Vec2[] = [
  { x: -10.35, z: 7.85 },
  { x: -10.35, z: 6.55 },
];
export const FRONT_APPROACH_Z = 4.16;
export const REAR_APPROACH_Z = 5.72;
export const QUEUE_SPOTS: Vec2[] = [
  { x: 0.0, z: 4.05 },
  { x: 0.0, z: 5.15 },
  { x: 0.0, z: 6.25 },
];
export const OVERFLOW_SPOTS: Vec2[] = [
  { x: 5.6, z: 7.75 },
  { x: 6.3, z: 7.75 },
  { x: 5.6, z: 7.1 },
  { x: 6.3, z: 7.1 },
];
export const ENTRY_POINT: Vec2 = { x: -0.55, z: 10.2 };
export const EXIT_POINT: Vec2 = { x: 0.65, z: 10.4 };
export const KIOSK_HOLDING_POINT: Vec2 = { x: -9.25, z: 7.2 };
export const NAV_BOUNDS = { x0: -11.7, x1: 11.7, z0: 1.8, z1: 10.8 };
export const NAV_CELL = 0.2;
export const PUBLIC_FACING_YAW = Math.PI; // model front (+Z) turned toward the counters (-Z)

interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
interface Circle {
  x: number;
  z: number;
  r: number;
}

function buildObstacles(): { rects: Rect[]; circles: Circle[] } {
  const rects: Rect[] = [];
  const circles: Circle[] = [];
  // Counter island and its front boundary (public zone z >= 2.25).
  rects.push({ x0: -5.05, x1: 5.05, z0: 1.25, z1: 2.32 });
  // Waiting-bank solid chair rows.
  for (const cx of [-3.6, 3.6]) {
    rects.push({ x0: cx - 1.25, x1: cx + 1.25, z0: 4.34, z1: 5.22 });
    rects.push({ x0: cx - 1.25, x1: cx + 1.25, z0: 6.24, z1: 7.12 });
  }
  // Kiosk bodies along the west wall.
  rects.push({ x0: -11.75, x1: -10.95, z0: 6.05, z1: 8.35 });
  // Information totem, water cooler and side bench.
  rects.push({ x0: 7.65, x1: 8.45, z0: 7.98, z1: 8.52 });
  rects.push({ x0: 11.0, x1: 11.78, z0: 7.82, z1: 8.5 });
  rects.push({ x0: 10.52, x1: 11.32, z0: 4.5, z1: 6.48 });
  // Consultation tables, chairs and planter.
  for (const t of OFFICE_LAYOUT.consult_tables) {
    const p = b2t(t.x, t.y);
    circles.push({ x: p.x, z: p.z, r: t.radius + 0.06 });
  }
  for (const s of OFFICE_LAYOUT.consult_seats) {
    const p = b2t(s.x, s.y);
    circles.push({ x: p.x, z: p.z, r: 0.33 });
  }
  rects.push({ x0: -6.08, x1: -5.46, z0: 4.35, z1: 6.2 });
  // Potted plants (public corners, counter ends).
  for (const p of [
    [-5.95, 8.25], [5.95, 8.25], [9.55, 8.35], [-11.15, 8.45], [-11.15, 2.3], [11.15, 2.35],
    [-5.3, 2.45], [5.3, 2.45],
  ]) {
    circles.push({ x: p[0], z: p[1], r: 0.4 });
  }
  return { rects, circles };
}

export function createPublicNavPlan(): PublicNavPlan {
  const { rects, circles } = buildObstacles();
  const inRect = (x: number, z: number, r: Rect): boolean => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
  const walkable = (x: number, z: number): boolean => {
    const inInterior = x >= -11.75 && x <= 11.75 && z >= 1.8 && z <= 8.82;
    const inDoorway = Math.abs(x) <= 1.25 && z >= 8.8 && z <= 9.28;
    const inPorch = x >= -2.0 && x <= 2.0 && z >= 9.28 && z <= 10.65;
    if (!inInterior && !inDoorway && !inPorch) return false;
    if (z < 2.3) return false; // public zone boundary / counter line
    for (const r of rects) if (inRect(x, z, r)) return false;
    for (const c of circles) if ((x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return false;
    return true;
  };
  const grid = new NavGrid(NAV_BOUNDS, NAV_CELL, walkable);
  const seats = new Map<string, WaitSeatPlan>();
  for (const s of OFFICE_LAYOUT.waiting_seats as LayoutWaitingSeat[]) {
    const seat = b2t(s.x, s.y);
    const approach: Vec2 = { x: s.x, z: s.row === 'front' ? FRONT_APPROACH_Z : REAR_APPROACH_Z };
    seats.set(s.id, { id: s.id, bank: s.bank, row: s.row, seat, approach, facingYaw: PUBLIC_FACING_YAW });
  }
  const counterStands: Record<string, Vec2> = {};
  for (const c of OFFICE_LAYOUT.counter_stations) {
    const [bx, by] = c.customer_position;
    counterStands[c.id] = b2t(bx, by);
  }
  return {
    grid,
    entry: { ...ENTRY_POINT },
    exit: { ...EXIT_POINT },
    kioskStands: KIOSK_STANDS.map((p) => ({ ...p })),
    kioskHolding: { ...KIOSK_HOLDING_POINT },
    queueSpots: QUEUE_SPOTS.map((p) => ({ ...p })),
    overflowSpots: OVERFLOW_SPOTS.map((p) => ({ ...p })),
    counterStands,
    seats,
    seatIds: [...ORDERED_SEAT_IDS],
  };
}

export function seatApproachPoint(seat: WaitSeatPlan): LayoutPoint {
  return seat.approach;
}
