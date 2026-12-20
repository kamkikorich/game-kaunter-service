import { OFFICE_LAYOUT } from './layout';
import type { StaffMember } from './roster';

export type StaffLocation =
  | { kind: 'counter'; counterId: string; label: string }
  | { kind: 'manager'; label: string }
  | { kind: 'desk'; deskId: string; pod: string; label: string };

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

