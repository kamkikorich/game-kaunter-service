import * as THREE from 'three';
import type { CharacterLibrary } from './CharacterLibrary';
import { instantiateCharacter } from './CharacterLibrary';
import { breakRoute, fieldRoute, meetingRoute, reliefRoute, roundsRoute } from './staffRoutes';
import { OFFICE_LAYOUT, type LayoutPoint } from '../data/layout';
import { STAFF_ROSTER, type StaffMember } from '../data/roster';
import { COUNTER_ROLE_LABEL, type CounterRole } from '../sim/queue';

const STAFF_WALK_SPEED = 2.35;
const STAFF_YAW_SMOOTH = 11;
const STAFF_ARRIVE_EPS = 0.0001;
type Activity = 'meeting' | 'break' | 'inspection';
type Pose = {
  x: number; z: number; yLift: number; yaw: number;
  clip: 'Serve' | 'SitType' | 'SitIdle' | 'Idle' | 'Talk';
};

export type StaffLocation =
  | { kind: 'counter'; counterId: string; label: string }
  | { kind: 'manager'; label: string }
  | { kind: 'desk'; deskId: string; pod: string; label: string };

interface StaffWalkTransition {
  waypoints: LayoutPoint[];
  wpIndex: number;
  dest: Pose;
  speed: number;
  settle: number;
  returning?: Activity;
}

export interface StaffActor {
  member: StaffMember;
  location: StaffLocation;
  container: THREE.Group;
  animator: ReturnType<typeof instantiateCharacter>['animator'];
  walkTransition: StaffWalkTransition | null;
  activity?: Activity;
}

function angleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** The original roster placement, used for the cast list and as a fallback. */
export function staffLocation(member: StaffMember): StaffLocation {
  const assignment = member.assignment;
  if (assignment.kind === 'counter') {
    const counterId = assignment.counterId;
    const c = OFFICE_LAYOUT.counter_stations.find((x) => x.id === counterId);
    return { kind: 'counter', counterId, label: `${c?.label ?? counterId} · ${member.counterRole === 'officer' ? 'Officer' : 'Clerk'}` };
  }
  if (assignment.kind === 'manager') {
    return { kind: 'manager', label: "Manager's office" };
  }
  const deskId = assignment.deskId;
  const desk = OFFICE_LAYOUT.desks.find((d) => d.id === deskId);
  return { kind: 'desk', deskId, pod: desk?.pod ?? '?', label: `Pod ${desk?.pod ?? '?'} · Desk ${deskId}` };
}

/**
 * Places all 17 staff members. The default placement matches the roster (Daniel and Farah at the
 * counters); the Shift game can swap eligible relief staff onto a counter at runtime through
 * applyCounters(). When animate=true, staff physically walk via the staff corridor instead of popping.
 */
export class StaffSystem {
  readonly actors: StaffActor[] = [];
  private readonly actorById = new Map<string, StaffActor>();
  private readonly routes = new Map<StaffActor, LayoutPoint[]>();
  private nextRound = 3;
  private round = 0;
  private meeting: { manager: StaffActor; colleague: StaffActor; seconds: number } | null = null;
  private nextBreak = 22;
  private breakIndex = 0;
  private readonly indexById = new Map<string, number>();

  constructor(library: CharacterLibrary, scene: THREE.Scene) {

    for (let i = 0; i < STAFF_ROSTER.length; i += 1) {
      const member = STAFF_ROSTER[i];
      const prototype = library.get(member.archetype);
      if (!prototype) continue;
      const location = staffLocation(member);
      const { container, animator } = instantiateCharacter(prototype, { shadowBlob: true, blobRadius: 0.46 });
      container.name = `staff_${member.id}`;
      container.userData.staffId = member.id;
      container.scale.setScalar(member.scale);
      scene.add(container);
      const actor: StaffActor = { member, location, container, animator, walkTransition: null };
      this.indexById.set(member.id, i);
      this.actorById.set(member.id, actor);
      this.placeActor(actor, location, true);
      this.actors.push(actor);
    }
  }

  /** Home desk/office for a staff member even if they are currently released from a counter. */
  private homeLocation(member: StaffMember): StaffLocation {
    if (member.assignment.kind === 'manager') return staffLocation(member);
    const deskId = member.deskId;
    const desk = OFFICE_LAYOUT.desks.find((d) => d.id === deskId);
    return { kind: 'desk', deskId, pod: desk?.pod ?? '?', label: `Pod ${desk?.pod ?? '?'} · Desk ${deskId}` };
  }

  private targetPoseFor(
    actor: StaffActor,
    location: StaffLocation,
  ): Pose {
    const i = this.indexById.get(actor.member.id) ?? 0;
    if (location.kind === 'counter') {
      const station = OFFICE_LAYOUT.counter_stations.find((c) => c.id === location.counterId);
      return {
        x: (station?.seat[0] ?? 0) + 0.28,
        yLift: 0.13,
        z: -(station?.seat[1] ?? -0.7),
        yaw: 0,
        clip: 'Serve',
      };
    }
    if (location.kind === 'manager') {
      return {
        x: OFFICE_LAYOUT.manager.chair[0],
        yLift: 0.06,
        z: -OFFICE_LAYOUT.manager.chair[1],
        yaw: 0,
        clip: 'SitType',
      };
    }
    const desk = OFFICE_LAYOUT.desks.find((d) => d.id === location.deskId);
    return {
      x: desk?.chair_x ?? 0,
      yLift: 0.1,
      z: -(desk?.chair_y ?? 0),
      yaw: desk?.face_plus_y ? Math.PI : 0,
      clip: i % 5 === 0 ? 'SitIdle' : 'SitType',
    };
  }

  private placeActor(actor: StaffActor, location: StaffLocation, initial: boolean): void {
    const i = this.indexById.get(actor.member.id) ?? 0;
    const pose = this.targetPoseFor(actor, location);
    actor.walkTransition = null;
    actor.location = location;
    actor.container.position.set(pose.x, pose.yLift, pose.z);
    actor.container.rotation.y = pose.yaw;
    actor.animator.play(pose.clip, {
      fade: initial ? 0 : 0.24,
      offset: initial ? 0.53 * i + 0.2 : undefined,
      timeScale: 0.94 + (i % 4) * 0.035,
    });
  }

  private walk(actor: StaffActor, waypoints: LayoutPoint[], dest: Pose, speed = STAFF_WALK_SPEED): void {
    actor.walkTransition = { waypoints, wpIndex: 0, dest, speed, settle: 0 };
    actor.container.visible = true;
    actor.animator.play('Walk', { fade: .26, timeScale: speed / 1.55 });
  }

  // Temporary trips are visual only. The simulation remains the sole authority
  // on assignments. Retain the outgoing path to reverse even a partial journey.
  private visit(actor: StaffActor, activity: Activity, path: LayoutPoint[], yaw: number): void {
    actor.activity = activity;
    this.routes.set(actor, path);
    const end = path[path.length - 1];
    this.walk(actor, path, { ...end, yaw, clip: 'Idle', yLift: 0 }, activity === 'inspection' ? 1.92 : 1.57);
  }

  private returnPath(actor: StaffActor): LayoutPoint[] {
    const path = this.routes.get(actor)!;
    const visited = path.slice(0, actor.walkTransition?.wpIndex ?? path.length);
    this.routes.delete(actor);
    delete actor.activity;
    return visited.reverse();
  }

  private returnHome(actor: StaffActor): void {
    const dest = this.targetPoseFor(actor, actor.location);
    const speed = actor.activity === 'inspection' ? 1.92 : 1.57;
    const returning = actor.activity;
    this.walk(actor, [...this.returnPath(actor), dest], dest, speed);
    actor.walkTransition!.returning = returning;
  }

  /** Refuse a field assignment for a live counter actor. Repeated requests
   * (including a second visit while returning) never jump back to the desk. */
  setFieldTrip(id: string, away: boolean): void {
    if (id !== 'staff_farhan' && id !== 'staff_johan') return;
    const actor = this.actorById.get(id);
    if (!actor || actor.location.kind !== 'desk') return;
    if (!away) {
      if (actor.activity === 'inspection') this.returnHome(actor);
      return;
    }
    if (actor.activity) return;
    const pose = this.targetPoseFor(actor, actor.location);
    const path = fieldRoute(pose);
    const returning = actor.walkTransition;
    this.visit(actor, 'inspection', path, 0);
    if (returning) {
      // When re-dispatched, proceed to the next outward corner. A relief
      // swap ending at this desk instead finishes its remaining path first.
      const previous = returning.waypoints[returning.wpIndex];
      const reached = path.findIndex(p => p.x === previous?.x && p.z === previous?.z);
      if (reached >= 0) actor.walkTransition!.wpIndex = reached + 1;
      else if (!returning.returning) path.unshift(...returning.waypoints.slice(returning.wpIndex));
    }
  }

  private updateOffice(dt: number): void {
    const meeting = this.meeting;
    if (meeting) {
      const { manager, colleague } = meeting;
      if (colleague.activity !== 'meeting') {
        this.returnHome(manager); // Called to a counter during the briefing.
        this.meeting = null;
      } else if (!manager.walkTransition && !colleague.walkTransition) {
        meeting.seconds += dt;
        const speaking = meeting.seconds < 3.2;
        if (manager.animator.current !== (speaking ? 'Talk' : 'Idle')) {
          manager.animator.play(speaking ? 'Talk' : 'Idle');
          colleague.animator.play(speaking ? 'Idle' : 'Talk');
        }
        if (meeting.seconds > 6.4) {
          this.returnHome(manager);
          this.returnHome(colleague);
          this.meeting = null;
        }
      }
    } else if ((this.nextRound -= dt) <= 0) {
      const manager = this.actorById.get('staff_diana');
      const colleague = this.actorById.get(this.round++ % 2 ? 'staff_natasha' : 'staff_adrian');
      this.nextRound = 28;
      if (manager && !manager.walkTransition && colleague?.location.kind === 'desk' && !colleague.walkTransition) {
        this.visit(manager, 'meeting', roundsRoute(manager.container.position), Math.PI / 2);
        this.visit(colleague, 'meeting', meetingRoute(colleague.container.position), -Math.PI / 2);
        this.meeting = { manager, colleague, seconds: 0 };
      }
    }
    if ((this.nextBreak -= dt) <= 0) {
      const actor = this.actorById.get(this.breakIndex % 2 ? 'staff_rahman' : 'staff_linda');
      if (actor?.activity === 'break') {
        this.returnHome(actor);
        this.nextBreak = 34;
        this.breakIndex++;
      } else if (actor?.location.kind === 'desk' && !actor.walkTransition) {
        this.visit(actor, 'break', breakRoute(actor.container.position), Math.PI);
        this.nextBreak = 10;
      } else {
        this.breakIndex++;
        this.nextBreak = 8;
      }
    }
  }

  /**
   * Apply live counter staffing from a simulation snapshot. Eligible staff not named on a counter
   * are returned to their own pod desk. When animate=true, changing staff walk via the staff corridor.
   */
  applyCounters(
    counters: readonly { id: string; label: string; role: CounterRole; staffId: string }[],
    animate = false,
  ): void {
    const liveByStaff = new Map(counters.map((c) => [c.staffId, c]));
    for (const actor of this.actors) {
      const live = liveByStaff.get(actor.member.id);
      const location: StaffLocation = live
        ? {
            kind: 'counter',
            counterId: live.id,
            label: `${live.label} · ${COUNTER_ROLE_LABEL[live.role]}`,
          }
        : this.homeLocation(actor.member);
      const same = location.kind === actor.location.kind
        && (location.kind !== 'counter' || location.counterId === (actor.location as { counterId?: string }).counterId)
        && (location.kind !== 'desk' || location.deskId === (actor.location as { deskId?: string }).deskId);
      if (same) continue;
      // Even an inspector already on the way back must pass through the
      // gate. A direct line from a public area would cut across the counters.
      const returning = actor.walkTransition;
      const interrupted = actor.activity ? this.returnPath(actor)
        : returning?.returning ? returning.waypoints.slice(returning.wpIndex, -1) : null;
      if (animate || interrupted || actor.walkTransition) {
        actor.location = location;
        const dest = this.targetPoseFor(actor, location);
        const start = interrupted?.at(-1) ?? actor.container.position;
        this.walk(actor, [...(interrupted ?? []), ...reliefRoute(start, dest)], dest);
      } else this.placeActor(actor, location, false);
    }
  }

  getCounterStaffWorldPosition(counterId: string): THREE.Vector3 | null {
    for (const actor of this.actors) {
      if (actor.location.kind === 'counter' && actor.location.counterId === counterId) {
        const p = actor.container.position;
        return new THREE.Vector3(p.x, 2.12, p.z);
      }
    }
    return null;
  }

  update(dtRaw: number, animationStride = 1): void {
    const dt = Math.min(Math.max(dtRaw, 0), 0.1);
    this.updateOffice(dt);
    for (const actor of this.actors) {
      if (!actor.container.visible) continue;
      const wt = actor.walkTransition;
      if (wt && dt > 0) {
        let remaining = wt.speed * dt;
        if (actor.container.position.y && !wt.settle) {
          actor.container.position.y = Math.max(0, actor.container.position.y - .55 * dt);
        }
        let lastDir: { x: number; z: number } | null = null;
        let guard = 0;
        while (remaining > 0 && wt.wpIndex < wt.waypoints.length && guard < 4) {
          guard += 1;
          const wp = wt.waypoints[wt.wpIndex];
          const px = actor.container.position.x;
          const pz = actor.container.position.z;
          const dx = wp.x - px;
          const dz = wp.z - pz;
          const dist = Math.hypot(dx, dz);
          if (dist <= STAFF_ARRIVE_EPS) {
            actor.container.position.x = wp.x;
            actor.container.position.z = wp.z;
            wt.wpIndex += 1;
            continue;
          }
          const step = Math.min(remaining, dist);
          actor.container.position.x = px + (dx / dist) * step;
          actor.container.position.z = pz + (dz / dist) * step;
          remaining -= step;
          lastDir = { x: dx / dist, z: dz / dist };
          if (step >= dist - 1e-6) {
            actor.container.position.x = wp.x;
            actor.container.position.z = wp.z;
            wt.wpIndex += 1;
          }
        }
        if (lastDir) {
          const targetYaw = Math.atan2(lastDir.x, lastDir.z);
          actor.container.rotation.y += angleDelta(actor.container.rotation.y, targetYaw) * (1 - Math.exp(-STAFF_YAW_SMOOTH * dt));
        }
        if (wt.wpIndex >= wt.waypoints.length) {
          const pose = wt.dest;
          if (!wt.settle) actor.animator.play(pose.clip, { fade: .32, timeScale: .96 });
          wt.settle = Math.min(.36, wt.settle + dt);
          const progress = wt.settle / .36;
          actor.container.position.y = pose.yLift * progress * progress * (3 - 2 * progress);
          actor.container.rotation.y += angleDelta(actor.container.rotation.y, pose.yaw) * Math.min(1, dt / (.36 - wt.settle + dt));
          if (progress >= 1) {
            actor.walkTransition = null;
            if (actor.activity === 'inspection') actor.container.visible = false;
          }
        }
      }
      actor.animator.update(dt, animationStride);
    }
  }
}
