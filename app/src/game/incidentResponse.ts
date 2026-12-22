import type { QueueSnapshot } from '../sim/queue';
import type { ShiftMoment } from './shiftMoments';

export type ResponderRole = 'guard' | 'supervisor';
export const ARRIVAL = 2.4;
export const CLEAR_DESK_AFTER = ARRIVAL + .6;
const AT_SCENE = 4;
export const RETURN_AT = ARRIVAL + AT_SCENE;
export const RESPONSE_LENGTH = RETURN_AT + ARRIVAL;

export interface Dispatch {
  role: ResponderRole;
  ticketId: string;
  counterId: string | null;
  started: number;
}

export interface Witness {
  id: string;
  counterId: string;
}

/** Fictional actors only. Contains no media access or recording functionality. */
export class IncidentResponse {
  dispatch: Dispatch | null = null;
  witness: Witness | null = null;
  privacyBonus = 0;

  observe(snapshot: QueueSnapshot, counterId: string) {
    let nearest = Infinity;
    for (const t of snapshot.tickets) {
      if (t.state !== 'waiting' || t.location.kind !== 'queue' || t.location.index >= nearest) continue;
      nearest = t.location.index;
      this.witness = { id: t.id, counterId };
    }
  }

  call(moment: ShiftMoment, time: number, automaticAlert = false) {
    if (!moment.ticketId) return;
    const guard = automaticAlert || moment.incident === 'fist' || moment.incident === 'threat';
    this.dispatch = {
      role: guard ? 'guard' : 'supervisor', ticketId: moment.ticketId,
      counterId: moment.counterId ?? null, started: time,
    };
  }

  advance(snap: QueueSnapshot, time: number) {
    if (this.witness && !snap.tickets.some(t => t.id === this.witness?.id && t.state === 'waiting')) {
      this.witness = null;
    }
    if (!this.dispatch) return;
    const age = time - this.dispatch.started;
    if (age >= RETURN_AT) this.witness = null;
    if (age >= RESPONSE_LENGTH) this.dispatch = null;
  }

  requestPrivacy(id: string) {
    if (!this.dispatch?.counterId || this.witness?.id !== id || this.privacyBonus) return false;
    this.witness = null;
    this.privacyBonus = 25;
    return true;
  }
}
