import * as THREE from 'three';
import type { CharacterLibrary } from './CharacterLibrary';
import { instantiateCharacter } from './CharacterLibrary';
import { OFFICE_LAYOUT } from '../data/layout';
import { STAFF_ROSTER, type StaffMember } from '../data/roster';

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
 * Places all 17 staff members at their assigned workstations / counters with the project's
 * always-on counter staffing (Daniel = officer at Counter 1, Farah = clerk at Counter 2).
 */
export class StaffSystem {
  readonly actors: StaffActor[] = [];
  private readonly scene: THREE.Scene;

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
      let x = 0;
      let z = 0;
      let yaw = 0;
      let yLift = 0;
      let clip: 'Serve' | 'SitType' | 'SitIdle' = 'SitType';
      if (location.kind === 'counter') {
        const station = OFFICE_LAYOUT.counter_stations.find((c) => c.id === location.counterId)!;
        // Sit slightly to the right of the monitor so the officer/clerk is visible from the public side.
        x = station.seat[0] + 0.28;
        z = -station.seat[1];
        yaw = 0; // counter staff face the entrance (+Z in Three.js)
        yLift = 0.13; // lift the seated pose slightly so the officer/clerk is visible over the transaction top
        clip = 'Serve';
      } else if (location.kind === 'manager') {
        x = OFFICE_LAYOUT.manager.chair[0];
        z = -OFFICE_LAYOUT.manager.chair[1];
        yaw = 0; // manager faces the desk/door (-Z)
        yLift = 0.06;
        clip = 'SitType';
      } else {
        const desk = OFFICE_LAYOUT.desks.find((d) => d.id === location.deskId)!;
        x = desk.chair_x;
        z = -desk.chair_y;
        yaw = desk.face_plus_y ? Math.PI : 0;
        yLift = 0.10; // keeps seated staff readable above monitors/desk items in overview shots
        clip = i % 5 === 0 ? 'SitIdle' : 'SitType';
      }
      container.position.set(x, yLift, z);
      container.rotation.y = yaw;
      container.scale.setScalar(member.scale);
      scene.add(container);
      animator.play(clip, { fade: 0, offset: 0.53 * i + 0.2, timeScale: 0.94 + (i % 4) * 0.035 });
      this.actors.push({ member, location, container, animator });
    }
  }

  update(dt: number): void {
    for (const actor of this.actors) actor.animator.update(dt);
  }
}
