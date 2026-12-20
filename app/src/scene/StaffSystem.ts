import * as THREE from 'three';
import type { CharacterLibrary } from './CharacterLibrary';
import { instantiateCharacter } from './CharacterLibrary';
import { OFFICE_LAYOUT } from '../data/layout';
import { STAFF_ROSTER, type StaffMember } from '../data/roster';
import { COUNTER_ROLE_LABEL, type CounterRole } from '../sim/queue';

export type StaffLocation =
  | { kind: 'counter'; counterId: string; label: string }
  | { kind: 'manager'; label: string }
  | { kind: 'desk'; deskId: string; pod: string; label: string };

export interface StaffActor {
  member: StaffMember;
  location: StaffLocation;
  container: THREE.Group;
  animator: ReturnType<typeof instantiateCharacter>['animator'];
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
 * applyCounters(). Staff always return to their own pod desk when they leave a counter.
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
      const actor: StaffActor = { member, location, container, animator };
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

  private placeActor(actor: StaffActor, location: StaffLocation, initial: boolean): void {
    const i = this.indexById.get(actor.member.id) ?? 0;
    let x = 0;
    let z = 0;
    let yaw = 0;
    let yLift = 0;
    let clip: 'Serve' | 'SitType' | 'SitIdle' = 'SitType';
    if (location.kind === 'counter') {
      const station = OFFICE_LAYOUT.counter_stations.find((c) => c.id === location.counterId);
      // Sit slightly to the right of the monitor so the officer/clerk is visible from the public side.
      x = (station?.seat[0] ?? 0) + 0.28;
      z = -(station?.seat[1] ?? -0.7);
      yaw = 0; // counter staff face the entrance (+Z in Three.js)
      yLift = 0.13; // lift the seated pose so the officer/clerk is readable over the transaction top
      clip = 'Serve';
    } else if (location.kind === 'manager') {
      x = OFFICE_LAYOUT.manager.chair[0];
      z = -OFFICE_LAYOUT.manager.chair[1];
      yaw = 0; // manager faces the desk/door (-Z)
      yLift = 0.06;
      clip = 'SitType';
    } else {
      const desk = OFFICE_LAYOUT.desks.find((d) => d.id === location.deskId);
      x = desk?.chair_x ?? 0;
      z = -(desk?.chair_y ?? 0);
      yaw = desk?.face_plus_y ? Math.PI : 0;
      yLift = 0.10; // keeps seated staff readable above monitors/desk items in overview shots
      clip = i % 5 === 0 ? 'SitIdle' : 'SitType';
    }
    actor.location = location;
    actor.container.position.set(x, yLift, z);
    actor.container.rotation.y = yaw;
    // Animation clips hold their own seated root offset. A short crossfade masks the role change.
    actor.animator.play(clip, {
      fade: initial ? 0 : 0.24,
      offset: initial ? 0.53 * i + 0.2 : undefined,
      timeScale: 0.94 + (i % 4) * 0.035,
    });
  }

  /**
   * Apply live counter staffing from a simulation snapshot. Eligible staff not named on a counter
   * are returned to their own pod desk. The caller is responsible for validating one officer + one
   * clerk; the simulation enforces that invariant.
   */
  applyCounters(counters: readonly { id: string; label: string; role: CounterRole; staffId: string }[]): void {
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
      this.placeActor(actor, location, false);
    }
  }

  update(dt: number, animationStride = 1): void {
    for (const actor of this.actors) actor.animator.update(dt, animationStride);
  }
}
