import { OFFICE_LAYOUT, type LayoutPoint } from '../data/layout';

// In Three.js space, increasing Z leads to the public entrance. Route corners
// avoid the pods, planters, queue and seats. Only the field trip uses the gate.
const door = OFFICE_LAYOUT.doors.manager;
const officeExit = (door.x0 + door.x1) / 2;
const gate = (OFFICE_LAYOUT.staff_gate.x0 + OFFICE_LAYOUT.staff_gate.x1) / 2;
const rear = -4.64;
const point = (x: number, z: number) => ({ x, z });

export function fieldRoute(seat: LayoutPoint): LayoutPoint[] {
  return [
    point(0, seat.z), point(0, rear), point(4.95, rear), point(gate, -3.65),
    point(gate, 1.78), point(6.13, 2.83), point(5.32, 4.6), point(5.32, 7.37),
    point(4.73, 7.94), point(1.32, 8.19), point(.65, 8.7), point(.65, 10.54),
  ];
}

export function roundsRoute(seat: LayoutPoint): LayoutPoint[] {
  return [
    point(officeExit, seat.z), point(officeExit, -3.56), point(-5.64, -3.56),
    point(-5.06, rear), point(-.71, rear), point(-.71, -2.45),
  ];
}

export function meetingRoute(seat: LayoutPoint): LayoutPoint[] {
  return seat.x < 0
    ? [point(-5, seat.z), point(-5, rear), point(.71, rear), point(.71, -2.45)]
    : [point(.71, seat.z), point(.71, -2.45)];
}

export function breakRoute(seat: LayoutPoint): LayoutPoint[] {
  return [point(Math.sign(seat.x) * .71, seat.z), point(-.35, -5.58), point(-.35, -7.7)];
}

// A swap must never cut straight through an acoustic divider. Leave each chair
// through its nearest side aisle before joining the corridor behind the counter.
export function reliefRoute(from: LayoutPoint, to: LayoutPoint): LayoutPoint[] {
  const aisle = (x: number) => Math.sign(x) * (Math.abs(x) > 3 ? 5.04 : .72);
  const start = from.z < .55 ? aisle(from.x) : from.x;
  const end = to.z < .55 ? aisle(to.x) : to.x;
  return [point(start, from.z), point(start, 1.09), point(end, 1.09), point(end, to.z), point(to.x, to.z)];
}
