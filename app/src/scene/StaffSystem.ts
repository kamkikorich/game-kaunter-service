import * as THREE from 'three';
import type { CharacterLibrary } from './CharacterLibrary';
import { instantiateCharacter } from './CharacterLibrary';
import { OFFICE_LAYOUT } from '../data/layout';
import { STAFF_ROSTER, type StaffMember } from '../data/roster';
import { COUNTER_ROLE_LABEL, type CounterRole } from '../sim/queue';

const STAFF_WALK_SPEED = 2.35;
const STAFF_YAW_SMOOTH = 11;
const STAFF_ARRIVE_EPS = 0.08;

export type StaffLocation =
  | { kind: 'counter'; counterId: string; label: string }
  | { kind: 'manager'; label: string }
  | { kind: 'desk'; deskId: string; pod: string; label: string };

interface StaffWalkTransition {
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  destPos: THREE.Vector3;
  destYaw: number;
  destY: number;
  destClip: 'Serve' | 'SitType' | 'SitIdle';
}

export interface StaffActor {
  member: StaffMember;
  location: StaffLocation;
  container: THREE.Group;
  animator: ReturnType<typeof instantiateCharacter>['animator'];
  walkTransition: StaffWalkTransition | null;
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
  private readonly scene: THREE.Scene;
  private readonly indexById = new Map<string, number>();

  constructor(library: CharacterLibrary, scene: THREE.Scene) {
    this.scene = scene;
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
  ): { x: number; yLift: number; z: number; yaw: number; clip: 'Serve' | 'SitType' | 'SitIdle' } {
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

  private startWalkTransition(actor: StaffActor, location: StaffLocation): void {
    const pose = this.targetPoseFor(actor, location);
    const curX = actor.container.position.x;
    const curZ = actor.container.position.z;
    // Update logical location synchronously so roster/invariant checks reflect the swap right away.
    actor.location = location;
    if (Math.hypot(pose.x - curX, pose.z - curZ) < 0.2) {
      this.placeActor(actor, location, false);
      return;
    }
    const corridorZ = 0.15;
    const waypoints: Array<{ x: number; z: number }> = [
      { x: curX, z: corridorZ },
      { x: pose.x, z: corridorZ },
      { x: pose.x, z: pose.z },
    ];
    actor.walkTransition = {
      waypoints,
      wpIndex: 0,
      destPos: new THREE.Vector3(pose.x, pose.yLift, pose.z),
      destYaw: pose.yaw,
      destY: pose.yLift,
      destClip: pose.clip,
    };
    actor.container.position.y = 0;
    actor.animator.play('Walk', { fade: 0.18, offset: 0, timeScale: 1.25 });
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
      if (animate) this.startWalkTransition(actor, location);
      else this.placeActor(actor, location, false);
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
    for (const actor of this.actors) {
      const wt = actor.walkTransition;
      if (wt && dt > 0) {
        let remaining = STAFF_WALK_SPEED * dt;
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
          actor.container.position.copy(wt.destPos);
          actor.container.rotation.y = wt.destYaw;
          actor.animator.play(wt.destClip, { fade: 0.22, timeScale: 0.96 });
          actor.walkTransition = null;
        }
      }
      actor.animator.update(dt, animationStride);
    }
  }
}
