import * as THREE from 'three';
import type { CharacterLibrary, CharacterAnimator } from './CharacterLibrary';
import { instantiateCharacter } from './CharacterLibrary';
import type { PublicNavPlan, WaitSeatPlan } from './publicNav';
import type { Vec2 } from './navGrid';
import type { QueueSnapshot, TicketSnapshot, TicketState } from '../sim/queue/types';
import { CUSTOMER_ARCHETYPES } from '../data/roster';

const WALK_SPEED = 1.72;
const WALK_CLIP_SPEED = 1.06;
const ARRIVE_EPS = 0.075;
const SEAT_SLIDE_SECONDS = 0.55;
const YAW_SMOOTH = 10;
const MAX_DT = 0.1;

type ArrivalAction = 'Idle' | 'SitIdle' | 'Talk' | 'Serve';

interface DesiredGoal {
  key: string;
  target: Vec2;
  yaw: number;
  arriveAction: ArrivalAction;
  seatId?: string;
}

interface CustomerActor {
  id: string;
  container: THREE.Group;
  animator: CharacterAnimator;
  archetype: string;
  waypoints: Vec2[];
  wpIndex: number;
  goal: DesiredGoal | null;
  arrived: boolean;
  atExit: boolean;
  orphaned: boolean;
  exitPlanned: boolean;
  state: TicketState | null;
  seated: boolean;
  seatId: string | null;
  seating: { from: Vec2; to: Vec2; t: number } | null;
  kioskSpot: number | null;
  desiredYaw: number;
  arrivalOffset: number;
}

function angleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Visual actor layer for the isolated queue simulation. All movement, seating and clip changes
 * are driven by snapshots from QueueSimulation; the domain model has no knowledge of Three.js.
 */
export class CustomerSystem {
  private readonly actors = new Map<string, CustomerActor>();
  private readonly scene: THREE.Scene;
  private readonly library: CharacterLibrary;
  private readonly nav: PublicNavPlan;

  constructor(library: CharacterLibrary, scene: THREE.Scene, nav: PublicNavPlan) {
    this.library = library;
    this.scene = scene;
    this.nav = nav;
  }

  get actorCount(): number {
    return this.actors.size;
  }

  reset(): void {
    for (const actor of this.actors.values()) this.scene.remove(actor.container);
    this.actors.clear();
  }

  private createActor(ticket: TicketSnapshot): CustomerActor | null {
    const pool = CUSTOMER_ARCHETYPES;
    let prototype = undefined;
    let archetype = '';
    for (let i = 0; i < pool.length; i += 1) {
      const candidate = pool[(ticket.sequence + i) % pool.length];
      const p = this.library.get(candidate);
      if (p) {
        prototype = p;
        archetype = candidate;
        break;
      }
    }
    if (!prototype) return null;
    const { container, animator } = instantiateCharacter(prototype, { shadowBlob: true, blobRadius: 0.46 });
    container.name = `customer_${ticket.id}`;
    container.userData.ticketId = ticket.id;
    container.position.set(this.nav.entry.x, 0, this.nav.entry.z);
    container.scale.setScalar(0.97 + ((ticket.sequence * 7) % 5) * 0.012);
    this.scene.add(container);
    const actor: CustomerActor = {
      id: ticket.id,
      container,
      animator,
      archetype,
      waypoints: [],
      wpIndex: 0,
      goal: null,
      arrived: true,
      atExit: false,
      orphaned: false,
      exitPlanned: false,
      state: null,
      seated: false,
      seatId: null,
      seating: null,
      kioskSpot: null,
      desiredYaw: 0,
      arrivalOffset: (ticket.sequence * 0.37) % 2.4,
    };
    this.actors.set(ticket.id, actor);
    return actor;
  }

  private removeActor(actor: CustomerActor): void {
    this.scene.remove(actor.container);
    this.actors.delete(actor.id);
  }

  private position(actor: CustomerActor): Vec2 {
    return { x: actor.container.position.x, z: actor.container.position.z };
  }

  private setPosition(actor: CustomerActor, p: Vec2): void {
    actor.container.position.x = p.x;
    actor.container.position.z = p.z;
  }

  private reserveKioskSpot(actor: CustomerActor): number | null {
    if (actor.kioskSpot !== null) return actor.kioskSpot;
    const used = new Set<number>();
    for (const other of this.actors.values()) {
      if (other !== actor && other.state === 'checkin' && other.kioskSpot !== null) used.add(other.kioskSpot);
    }
    for (let i = 0; i < this.nav.kioskStands.length; i += 1) {
      if (!used.has(i)) {
        actor.kioskSpot = i;
        return i;
      }
    }
    return null;
  }

  private desiredFor(actor: CustomerActor, ticket: TicketSnapshot): DesiredGoal {
    if (ticket.state === 'checkin') {
      const spot = this.reserveKioskSpot(actor);
      if (spot !== null) {
        return {
          key: `kiosk:${spot}`,
          target: this.nav.kioskStands[spot],
          yaw: -Math.PI / 2, // face the kiosk screen on the west wall
          arriveAction: 'Idle',
        };
      }
      return { key: 'kiosk:holding', target: this.nav.kioskHolding, yaw: Math.PI, arriveAction: 'Idle' };
    }
    actor.kioskSpot = null;
    if (ticket.state === 'waiting') {
      const loc = ticket.location;
      if (loc.kind === 'queue') {
        const target = this.nav.queueSpots[loc.index] ?? this.nav.queueSpots[this.nav.queueSpots.length - 1];
        return { key: `wait:queue:${loc.index}`, target, yaw: Math.PI, arriveAction: 'Idle' };
      }
      if (loc.kind === 'seat') {
        const seat = this.nav.seats.get(loc.seatId);
        if (seat) {
          return {
            key: `wait:seat:${seat.id}`,
            target: seat.approach,
            yaw: seat.facingYaw,
            arriveAction: 'SitIdle',
            seatId: seat.id,
          };
        }
      }
      if (loc.kind === 'overflow') {
        const target = this.nav.overflowSpots[loc.index] ?? this.nav.overflowSpots[this.nav.overflowSpots.length - 1];
        return { key: `wait:overflow:${loc.index}`, target, yaw: Math.PI, arriveAction: 'Idle' };
      }
      // Defensive fallback for an unexpected location shape.
      const fallback = this.nav.overflowSpots[this.nav.overflowSpots.length - 1];
      return { key: 'wait:overflow:fallback', target: fallback, yaw: Math.PI, arriveAction: 'Idle' };
    }
    if (ticket.state === 'called' || ticket.state === 'serving') {
      const cid = ticket.counterId ?? 'counter_1';
      const target = this.nav.counterStands[cid] ?? { x: 0, z: 2.72 };
      return {
        key: `counter:${cid}`,
        target,
        yaw: Math.PI,
        arriveAction: ticket.state === 'serving' ? 'Talk' : 'Idle',
      };
    }
    // leaving
    return { key: 'exit', target: this.nav.exit, yaw: Math.PI, arriveAction: 'Idle' };
  }

  /** Place a pre-seeded guest directly at their initial place (no walk-in animation). */
  private placeSeeded(actor: CustomerActor, ticket: TicketSnapshot): void {
    const st = ticket.state;
    if (st === 'called' || st === 'serving') {
      const target = this.nav.counterStands[ticket.counterId ?? 'counter_1'] ?? { x: 0, z: 2.72 };
      this.setPosition(actor, target);
      actor.desiredYaw = Math.PI;
      actor.container.rotation.y = Math.PI;
      actor.goal = {
        key: `counter:${ticket.counterId ?? 'counter_1'}`,
        target,
        yaw: Math.PI,
        arriveAction: st === 'serving' ? 'Talk' : 'Idle',
      };
      actor.arrived = true;
      actor.animator.play(st === 'serving' ? 'Talk' : 'Idle', { fade: 0, offset: actor.arrivalOffset });
      return;
    }
    if (st === 'waiting') {
      const loc = ticket.location;
      if (loc.kind === 'seat') {
        const seat = this.nav.seats.get(loc.seatId);
        if (seat) {
          this.setPosition(actor, seat.seat);
          actor.container.rotation.y = Math.PI;
          actor.desiredYaw = Math.PI;
          actor.seated = true;
          actor.seatId = seat.id;
          actor.goal = { key: `wait:seat:${seat.id}`, target: seat.approach, yaw: Math.PI, arriveAction: 'SitIdle', seatId: seat.id };
          actor.arrived = true;
          actor.animator.play('SitIdle', { fade: 0, offset: actor.arrivalOffset });
          return;
        }
      } else if (loc.kind === 'queue') {
        const target = this.nav.queueSpots[loc.index] ?? this.nav.queueSpots[0];
        this.setPosition(actor, target);
        actor.container.rotation.y = Math.PI;
        actor.desiredYaw = Math.PI;
        actor.goal = { key: `wait:queue:${loc.index}`, target, yaw: Math.PI, arriveAction: 'Idle' };
        actor.arrived = true;
        actor.animator.play('Idle', { fade: 0, offset: actor.arrivalOffset });
        return;
      } else if (loc.kind === 'overflow') {
        const target = this.nav.overflowSpots[loc.index] ?? this.nav.overflowSpots[0];
        this.setPosition(actor, target);
        actor.container.rotation.y = Math.PI;
        actor.desiredYaw = Math.PI;
        actor.goal = { key: `wait:overflow:${loc.index}`, target, yaw: Math.PI, arriveAction: 'Idle' };
        actor.arrived = true;
        actor.animator.play('Idle', { fade: 0, offset: actor.arrivalOffset });
        return;
      }
    }
    // Fallback: behave like a normal new arrival.
    actor.animator.play('Idle', { fade: 0, offset: actor.arrivalOffset });
  }

  private planToGoal(actor: CustomerActor, desired: DesiredGoal, fromSeat: WaitSeatPlan | null): void {
    const cur = this.position(actor);
    let start = cur;
    let waypoints: Vec2[] = [];
    if (fromSeat) {
      // Standing up from a chair: step to the row's approach point first, then path-find.
      start = fromSeat.approach;
      const path = this.nav.grid.findPath(start, desired.target) ?? [start, desired.target];
      waypoints = path.map((p) => ({ ...p }));
      // If the actor is still at the chair or mid-slide, walk back to the approach point first.
      if (Math.hypot(cur.x - start.x, cur.z - start.z) > 0.035) waypoints.unshift({ ...start });
    } else {
      // If the current point is in a blocked cell (rare), step to the nearest walkable cell centre.
      if (!this.nav.grid.isWalkablePoint(cur)) {
        const near = this.nav.grid.nearestWalkableCell(cur, 8)?.point;
        if (near) {
          waypoints.push({ ...near });
          start = near;
        }
      }
      const path = this.nav.grid.findPath(start, desired.target) ?? [start, desired.target];
      waypoints.push(...path.map((p) => ({ ...p })));
    }
    // Drop a duplicated first waypoint very close to the current position.
    if (waypoints.length > 1 && Math.hypot(waypoints[0].x - cur.x, waypoints[0].z - cur.z) < 0.03) {
      waypoints = waypoints.slice(1);
    }
    actor.waypoints = waypoints;
    actor.wpIndex = 0;
    actor.goal = desired;
    actor.arrived = false;
    actor.atExit = false;
    actor.animator.play('Walk', { fade: 0.22, offset: 0, timeScale: WALK_CLIP_SPEED });
  }

  private applyGoal(actor: CustomerActor, desired: DesiredGoal, ticketState: TicketState | null): void {
    const prevKey = actor.goal?.key ?? null;
    if (prevKey !== desired.key) {
      const fromSeat = actor.seated || actor.seating ? (actor.seatId ? this.nav.seats.get(actor.seatId) ?? null : null) : null;
      if (fromSeat) {
        actor.seated = false;
        actor.seating = null;
        // Keep actor.seatId until departure is planned so we know where to stand up from.
        actor.arrived = false;
        actor.goal = { ...desired };
        // planToGoal reads actor.seatId through fromSeat; clear it after planning.
        this.planToGoal(actor, desired, fromSeat);
        actor.seatId = null;
      } else {
        actor.goal = { ...desired };
        this.planToGoal(actor, desired, null);
      }
      actor.arrived = false;
      return;
    }
    // Same destination. Update arrival action if the logical state changed (called -> serving).
    actor.goal = { ...desired };
    if (actor.arrived && !actor.seated && !actor.seating) {
      actor.desiredYaw = desired.yaw;
      if (actor.animator.current !== desired.arriveAction) {
        actor.animator.play(desired.arriveAction, {
          fade: 0.28,
          offset: desired.arriveAction === 'Talk' ? actor.arrivalOffset : 0,
          timeScale: desired.arriveAction === 'Talk' ? 0.95 : 1,
        });
      }
    }
  }

  /** Drive visual actors from a simulation snapshot. Call after every sim tick and on reset. */
  sync(snapshot: QueueSnapshot): void {
    const active = new Map(snapshot.tickets.map((t) => [t.id, t]));
    // Free kiosk reservations for anyone who is no longer checking in and mark missing tickets.
    for (const [id, actor] of this.actors) {
      const t = active.get(id);
      if (!t) {
        actor.orphaned = true;
        actor.state = null;
        actor.kioskSpot = null;
      } else {
        actor.state = t.state;
        if (t.state !== 'checkin') actor.kioskSpot = null;
      }
    }
    for (const ticket of snapshot.tickets) {
      let actor = this.actors.get(ticket.id);
      if (!actor) {
        const created = this.createActor(ticket);
        if (!created) continue;
        actor = created;
        actor.state = ticket.state;
        if (ticket.seeded) {
          this.placeSeeded(actor, ticket);
          continue;
        }
      }
      const desired = this.desiredFor(actor, ticket);
      this.applyGoal(actor, desired, ticket.state);
    }
    // Orphaned actors (ticket already finished/removed): walk out if necessary, then remove.
    for (const actor of [...this.actors.values()]) {
      if (!actor.orphaned) continue;
      if (this.isAtExit(actor)) {
        this.removeActor(actor);
        continue;
      }
      if (!actor.exitPlanned) {
        actor.exitPlanned = true;
        const exitGoal: DesiredGoal = { key: '__orphan_exit__', target: this.nav.exit, yaw: Math.PI, arriveAction: 'Idle' };
        const fromSeat = actor.seated || actor.seating ? (actor.seatId ? this.nav.seats.get(actor.seatId) ?? null : null) : null;
        actor.seated = false;
        actor.seating = null;
        this.planToGoal(actor, exitGoal, fromSeat);
        actor.seatId = null;
      }
    }
  }

  private isAtExit(actor: CustomerActor): boolean {
    if (actor.atExit) return true;
    const p = actor.container.position;
    return Math.hypot(p.x - this.nav.exit.x, p.z - this.nav.exit.z) < 0.2 && actor.waypoints.length === 0;
  }

  private finishPath(actor: CustomerActor): void {
    const goal = actor.goal;
    actor.waypoints = [];
    actor.wpIndex = 0;
    actor.arrived = true;
    if (!goal) {
      actor.animator.play('Idle', { fade: 0.25 });
      return;
    }
    actor.desiredYaw = goal.yaw;
    if (goal.seatId) {
      const seat = this.nav.seats.get(goal.seatId);
      if (seat) {
        actor.seatId = seat.id;
        actor.seating = { from: this.position(actor), to: { ...seat.seat }, t: 0 };
        actor.animator.play('SitIdle', { fade: 0.22, offset: actor.arrivalOffset });
        return;
      }
    }
    if (goal.key === '__orphan_exit__') {
      actor.atExit = true;
      this.removeActor(actor);
      return;
    }
    if (goal.key === 'exit') {
      actor.atExit = true;
      actor.animator.play('Idle', { fade: 0.25, offset: actor.arrivalOffset });
      return;
    }
    actor.animator.play(goal.arriveAction, {
      fade: 0.26,
      offset: goal.arriveAction === 'Idle' || goal.arriveAction === 'Talk' ? actor.arrivalOffset : 0,
      timeScale: goal.arriveAction === 'Talk' ? 0.95 : 1,
    });
  }

  update(dtRaw: number): void {
    const dt = Math.min(Math.max(dtRaw, 0), MAX_DT);
    if (dt <= 0) return;
    for (const actor of this.actors.values()) actor.animator.update(dt);
    for (const actor of this.actors.values()) {
      // Seated transition: slide the last half metre from the row approach onto the chair.
      if (actor.seating) {
        actor.seating.t = Math.min(1, actor.seating.t + dt / SEAT_SLIDE_SECONDS);
        const t = actor.seating.t;
        const ease = 1 - (1 - t) ** 3;
        const to = actor.seating.to;
        const p = {
          x: actor.seating.from.x + (to.x - actor.seating.from.x) * ease,
          z: actor.seating.from.z + (to.z - actor.seating.from.z) * ease,
        };
        this.setPosition(actor, p);
        actor.container.rotation.y += angleDelta(actor.container.rotation.y, actor.desiredYaw) * (1 - Math.exp(-YAW_SMOOTH * dt));
        if (t >= 1) {
          actor.seating = null;
          actor.seated = true;
          this.setPosition(actor, to);
        }
        continue;
      }
      // Path following.
      if (actor.waypoints.length > 0 && actor.wpIndex < actor.waypoints.length) {
        let remaining = WALK_SPEED * dt;
        let guard = 0;
        let lastDir: Vec2 | null = null;
        while (remaining > 0 && actor.wpIndex < actor.waypoints.length && guard < 6) {
          guard += 1;
          const wp = actor.waypoints[actor.wpIndex];
          const p = this.position(actor);
          const dx = wp.x - p.x;
          const dz = wp.z - p.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= ARRIVE_EPS) {
            this.setPosition(actor, wp);
            actor.wpIndex += 1;
            continue;
          }
          const step = Math.min(remaining, dist);
          const nx = p.x + (dx / dist) * step;
          const nz = p.z + (dz / dist) * step;
          this.setPosition(actor, { x: nx, z: nz });
          remaining -= step;
          lastDir = { x: dx / dist, z: dz / dist };
          if (step >= dist - 1e-6) {
            this.setPosition(actor, wp);
            actor.wpIndex += 1;
          }
        }
        if (lastDir) {
          const targetYaw = Math.atan2(lastDir.x, lastDir.z);
          actor.container.rotation.y += angleDelta(actor.container.rotation.y, targetYaw) * (1 - Math.exp(-YAW_SMOOTH * dt));
        }
        if (actor.wpIndex >= actor.waypoints.length) {
          this.finishPath(actor);
        }
      } else if (actor.arrived) {
        // Turn smoothly to face the seat / counter / kiosk.
        actor.container.rotation.y += angleDelta(actor.container.rotation.y, actor.desiredYaw) * (1 - Math.exp(-YAW_SMOOTH * dt));
      }
    }
    this.separateWalkers();
  }

  /** Light local avoidance so guests do not occupy the exact same point while walking. */
  private separateWalkers(): void {
    const walkers = [...this.actors.values()].filter(
      (a) => !a.seated && !a.seating && a.waypoints.length > 0 && a.wpIndex < a.waypoints.length,
    );
    if (walkers.length < 2) return;
    for (let i = 0; i < walkers.length; i += 1) {
      for (let j = i + 1; j < walkers.length; j += 1) {
        const a = walkers[i];
        const b = walkers[j];
        const pa = a.container.position;
        const pb = b.container.position;
        let dx = pa.x - pb.x;
        let dz = pa.z - pb.z;
        let dist = Math.hypot(dx, dz);
        if (dist >= 0.52) continue;
        if (dist < 1e-4) {
          dx = 1;
          dz = 0;
          dist = 1;
        }
        const push = (0.52 - dist) * 0.5;
        const ux = dx / dist;
        const uz = dz / dist;
        const na = { x: pa.x + ux * push, z: pa.z + uz * push };
        const nb = { x: pb.x - ux * push, z: pb.z - uz * push };
        // Apply only when the adjusted points remain on walkable cells.
        if (this.nav.grid.isWalkablePoint(na)) {
          pa.x = na.x;
          pa.z = na.z;
        }
        if (this.nav.grid.isWalkablePoint(nb)) {
          pb.x = nb.x;
          pb.z = nb.z;
        }
      }
    }
  }
}
