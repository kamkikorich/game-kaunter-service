import { describe, expect, it } from 'vitest';
import { createPublicNavPlan, type PublicNavPlan } from '../src/scene/publicNav';
import { NavGrid, type Vec2 } from '../src/scene/navGrid';

function expectPath(plan: PublicNavPlan, start: Vec2, goal: Vec2, label: string): Vec2[] {
  const path = plan.grid.findPath(start, goal);
  expect(path, `expected a path: ${label}`).not.toBeNull();
  const pts = path!;
  expect(pts.length).toBeGreaterThanOrEqual(2);
  expect(Math.hypot(pts[0].x - start.x, pts[0].z - start.z)).toBeLessThan(0.05);
  const last = pts[pts.length - 1];
  expect(Math.hypot(last.x - goal.x, last.z - goal.z)).toBeLessThan(0.35);
  for (let i = 0; i < pts.length - 1; i += 1) {
    expect(plan.grid.lineClear(pts[i], pts[i + 1]), `segment ${i} of ${label} crosses an obstacle`).toBe(true);
  }
  return pts;
}

describe('public navigation grid', () => {
  const plan = createPublicNavPlan();

  it('has walkable entry, exit, kiosk, lane, counter, overflow and seat-approach points', () => {
    const direct = [plan.entry, plan.exit, plan.kioskHolding, ...plan.kioskStands, ...plan.queueSpots, ...plan.overflowSpots, ...Object.values(plan.counterStands)];
    for (const p of direct) {
      expect(plan.grid.isWalkablePoint(p), `expected walkable point (${p.x}, ${p.z})`).toBe(true);
    }
    for (const seat of plan.seats.values()) {
      expect(plan.grid.isWalkablePoint(seat.approach), `seat approach ${seat.id}`).toBe(true);
      // Chair itself is intentionally solid; the actor slides on from the approach point.
      expect(plan.grid.isWalkablePoint(seat.seat), `seat centre ${seat.id} should be inside a blocked row`).toBe(false);
    }
  });

  it('finds obstacle-free paths for every guest journey', () => {
    expectPath(plan, plan.entry, plan.exit, 'entry -> exit');
    plan.kioskStands.forEach((k, i) => expectPath(plan, plan.entry, k, `entry -> kiosk ${i}`));
    plan.kioskStands.forEach((k, i) => expectPath(plan, k, plan.queueSpots[0], `kiosk ${i} -> lane head`));
    plan.queueSpots.forEach((q, i) => expectPath(plan, plan.entry, q, `entry -> lane ${i}`));
    plan.counterStands.counter_1 && expectPath(plan, plan.queueSpots[0], plan.counterStands.counter_1, 'lane head -> counter 1');
    plan.counterStands.counter_2 && expectPath(plan, plan.entry, plan.counterStands.counter_2, 'entry -> counter 2');
    plan.overflowSpots.forEach((o, i) => expectPath(plan, plan.entry, o, `entry -> overflow ${i}`));
    for (const id of ['counter_1', 'counter_2']) {
      const stand = plan.counterStands[id];
      expect(stand).toBeDefined();
      expectPath(plan, plan.entry, stand, `entry -> ${id}`);
      expectPath(plan, stand, plan.exit, `${id} -> exit`);
    }
    let first = 0;
    for (const seat of plan.seats.values()) {
      expectPath(plan, plan.entry, seat.approach, `entry -> ${seat.id} approach`);
      expectPath(plan, seat.approach, plan.counterStands.counter_1, `${seat.id} approach -> counter 1`);
      expectPath(plan, seat.approach, plan.exit, `${seat.id} approach -> exit`);
      first += 1;
      if (first >= 16) break;
    }
  });

  it('blocks straight-line shortcuts through the counter island and chair rows', () => {
    expect(plan.grid.lineClear({ x: 0, z: 7.2 }, { x: 0, z: 1.9 })).toBe(false);
    expect(plan.grid.lineClear({ x: -3.6, z: 7.6 }, { x: -3.6, z: 4.2 })).toBe(false);
    expect(plan.grid.lineClear({ x: 0, z: 8.0 }, plan.counterStands.counter_1)).toBe(true);
  });

  it('produces identical deterministic paths and 16 unique waiting seats', () => {
    expect(plan.seats.size).toBe(16);
    expect(plan.seatIds).toHaveLength(16);
    expect(new Set(plan.seatIds).size).toBe(16);
    const a = plan.grid.findPath(plan.entry, plan.counterStands.counter_2);
    const b = plan.grid.findPath(plan.entry, plan.counterStands.counter_2);
    expect(a).toEqual(b);
    expect(plan.queueSpots).toHaveLength(3);
    expect(plan.overflowSpots.length).toBeGreaterThanOrEqual(4);
    expect(plan.kioskStands).toHaveLength(2);
  });

  it('returns null when a goal is unreachable (sealed grid unit test)', () => {
    const walled = new NavGrid({ x0: 0, x1: 4, z0: 0, z1: 4 }, 0.5, (x) => Math.abs(x - 2) >= 0.35);
    const p = walled.findPath({ x: 0.5, z: 0.5 }, { x: 3.5, z: 3.5 });
    expect(p).toBeNull();
    const open = new NavGrid({ x0: 0, x1: 4, z0: 0, z1: 4 }, 0.5, () => true);
    expect(open.findPath({ x: 0.5, z: 0.5 }, { x: 3.5, z: 3.5 })).not.toBeNull();
  });
});
