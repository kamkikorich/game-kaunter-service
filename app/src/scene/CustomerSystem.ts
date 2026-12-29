import { WitnessPhone } from './WitnessPhone';
import type { Witness } from '../game/incidentResponse';
import { CounterGesture } from './CounterGesture';
import type { CounterIncident } from '../game/counterIncident';
import * as THREE from 'three';
import type { CharacterLibrary, CharacterAnimator } from './CharacterLibrary';
import { instantiateCharacter } from './CharacterLibrary';
import type { PublicNavPlan, WaitSeatPlan } from './publicNav';
import type { BlobShadowSystem } from './BlobShadowSystem';
import type { Vec2 } from './navGrid';
import type { QueueSnapshot, TicketSnapshot, TicketState } from '../sim/queue/types';
import { CUSTOMER_ARCHETYPES, customerArchetypeFor } from '../data/roster';

// Relative to each GLB's skinned Idle height. Keep the five ticket variants
// close to the coordinator even at opposite ends of the walking stride.
// seatLift offsets the negative shoe minimum of SitIdle in unscaled model metres.
type CustomerModel = typeof CUSTOMER_ARCHETYPES[number];
const CUSTOMER_FIT: Record<CustomerModel, { scale: number; seatLift: number }> = {
  customer_woman_a: { scale: 0.97, seatLift: 0.114 },
  customer_man_a:   { scale: 1, seatLift: 0.152 },
  customer_woman_b: { scale: 0.935, seatLift: 0.105 },
  customer_man_b:   { scale: 1.06, seatLift: 0.16 },
};

const WALK_SPEED = 2.08;
const WALK_CLIP_SPEED = 1.18;
const ARRIVE_EPS = 0.075;
const SEAT_SLIDE_SECONDS = 0.55;
const YAW_SMOOTH = 10;
const MAX_DT = 0.1;
/** Guests appear along the outdoor path, not at the doorway, and walk out the same way. */
const OUTSIDE_EXIT_POINT: Vec2 = { x: 0.65, z: 15.4 };

interface AmbientWalker {
  container: THREE.Group;
  animator: CharacterAnimator;
  route: Vec2[];
  targetIndex: number;
  direction: 1 | -1;
  wait: number;
  speed: number;
  pauseAtEnds: number;
  /** reverse: turn back at the far end; recycle: leave view, wait, re-enter at the route start. */
  loop: 'reverse' | 'recycle';
  hiddenWait: number;
}

/** Floating mood chip geometry (world units) and canvas resolution. */
const CHIP_WORLD_W = 0.42;
const CHIP_WORLD_H = 0.18;
const CHIP_W = 220;
const CHIP_H = 96;
const CHIP_Y_STANDING = 1.9;
const CHIP_Y_SEATED = 1.44;
const CHIP_MAX_SCREEN_WIDTH = 112;

type ChipMood = 'calm' | 'restless' | 'angry';

interface MoodChipState {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  sig: string;
  phase: number;
  scale: number;
  pulse: boolean;
}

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
  archetype: CustomerModel;
  waypoints: Vec2[];
  wpIndex: number;
  strideScale: number;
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
  moodChip: MoodChipState | null;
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
  private readonly blobShadows: BlobShadowSystem | null;
  readonly phone = new WitnessPhone();
  private gesture: CounterGesture | null = null;
  private assistTicketId: string | null = null;
  private readonly ambientWalkers: AmbientWalker[] = [];
  private ambientReady = false;
  private readonly chipViewPosition = new THREE.Vector3();

  constructor(library: CharacterLibrary, scene: THREE.Scene, nav: PublicNavPlan, blobShadows: BlobShadowSystem | null = null) {
    this.library = library;
    this.scene = scene;
    this.nav = nav;
    this.blobShadows = blobShadows;
  }

  /** Highlight one guest in 3D with a pulsing golden Tap-to-Assist beacon. */
  setAssistTicketId(ticketId: string | null): void {
    this.assistTicketId = ticketId;
  }

  get actorCount(): number {
    return this.actors.size;
  }

  getActorWorldPosition(ticketId: string): THREE.Vector3 | null {
    const actor = this.actors.get(ticketId);
    if (!actor) return null;
    return actor.container.localToWorld(new THREE.Vector3(0, actor.seated || actor.seating ? 1.68 : 2.15, 0));
  }

  setWitness(witness: Witness | null): void {
    const guest = witness && this.actors.get(witness.id);
    if (guest && guest.state === 'waiting' && guest.arrived && !guest.seated && !guest.seating) {
      this.phone.attach(guest.container, this.nav.counterStands[witness.counterId]);
    } else {
      this.phone.attach(null, null);
    }
  }

  setIncident(id?: string, kind?: CounterIncident): void {
    const actor = id && this.actors.get(id);
    if (actor && this.gesture?.actor === actor.container && this.gesture.kind === kind) return;
    this.gesture?.dispose();
    this.gesture = actor && kind ? new CounterGesture(actor.container, kind) : null;
  }

  reset(): void {
    this.setIncident();
    this.setWitness(null);
    for (const actor of this.actors.values()) this.removeActor(actor);
    this.assistTicketId = null;
  }

  /** Deterministic point along the outside path so guests visibly approach from outdoors. */
  private spawnPoint(ticket: TicketSnapshot): Vec2 {
    const seq = Math.max(0, Math.floor(ticket.sequence));
    const x = THREE.MathUtils.clamp((((seq * 37) % 100) / 100 - 0.5) * 1.5, -0.8, 0.8);
    const z = 11.9 + ((seq * 17) % 5) * 0.9;
    return { x, z };
  }

  private createActor(ticket: TicketSnapshot): CustomerActor | null {
    const pool = CUSTOMER_ARCHETYPES;
    let prototype = undefined;
    let archetype: CustomerModel | undefined;
    for (let i = 0; i < pool.length; i += 1) {
      const candidate = customerArchetypeFor(ticket.sequence + i);
      const p = this.library.get(candidate);
      if (p) {
        prototype = p;
        archetype = candidate;
        break;
      }
    }
    if (!prototype || !archetype) return null;
    const { container, animator } = instantiateCharacter(prototype, { shadowBlob: true, blobRadius: 0.46 });
    container.name = `customer_${ticket.id}`;
    container.userData.ticketId = ticket.id;
    const spawn = this.spawnPoint(ticket);
    container.position.set(spawn.x, 0, spawn.z);
    const variation = 0.98 + ((ticket.sequence * 7) % 5) * 0.01;
    container.scale.setScalar(CUSTOMER_FIT[archetype].scale * variation);
    this.scene.add(container);
    const actor: CustomerActor = {
      id: ticket.id,
      container,
      animator,
      archetype,
      waypoints: [],
      wpIndex: 0,
      strideScale: 1,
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
      moodChip: null,
    };
    this.blobShadows?.register(container, typeof container.userData.blobShadowRadius === 'number' ? container.userData.blobShadowRadius : 0.46);
    this.actors.set(ticket.id, actor);
    return actor;
  }

  private removeActor(actor: CustomerActor): void {
    if (this.phone.prop.parent === actor.container) this.setWitness(null);
    if (actor.moodChip) {
      actor.moodChip.texture.dispose();
      actor.moodChip.sprite.material.dispose();
    }
    // SkeletonUtils clones own their bone textures. Materials and geometry are shared.
    actor.container.traverse((object) => {
      if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
    });
    this.blobShadows?.unregister(actor.container);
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
      if (ticket.walkIn) {
        // Stop short of the occupied desk. Only a QMS call grants a counter stand.
        actor.kioskSpot = null;
        const side = ticket.walkIn === 'lost' ? 1 : -1;
        return { key: 'walk-in', target: { x: 1.32 * side, z: 3.48 },
          yaw: Math.PI - side * 0.7, arriveAction: 'Talk' };
      }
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
        return { key: `wait:queue:${loc.index}`, target, yaw: Math.PI,
          arriveAction: ticket.mood === 'angry' ? 'Talk' : 'Idle' };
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
    const isExit = desired.key === 'exit' || desired.key === '__orphan_exit__';
    let start = cur;
    let waypoints: Vec2[] = [];
    const appendExitTail = () => {
      const mid = { x: this.nav.exit.x, z: 12.1 };
      const last = waypoints[waypoints.length - 1];
      if (!last || Math.hypot(last.x - mid.x, last.z - mid.z) > 0.05) waypoints.push(mid);
      waypoints.push({ ...OUTSIDE_EXIT_POINT });
    };
    if (fromSeat) {
      // Standing up from a chair: step to the row's approach point first, then path-find.
      start = fromSeat.approach;
      const path = this.nav.grid.findPath(start, desired.target) ?? [start, desired.target];
      waypoints = path.map((p) => ({ ...p }));
      // If the actor is still at the chair or mid-slide, walk back to the approach point first.
      if (Math.hypot(cur.x - start.x, cur.z - start.z) > 0.035) waypoints.unshift({ ...start });
      if (isExit) appendExitTail();
    } else if (cur.z > 10.72) {
      if (isExit) {
        waypoints = [{ ...OUTSIDE_EXIT_POINT }];
      } else {
        // Approaching from outside: walk to the path gate, the porch entry, then path-find inside.
        const entry = this.nav.entry;
        const gate = { x: THREE.MathUtils.clamp(cur.x, -1.15, 1.15), z: 10.85 };
        const path = this.nav.grid.findPath(entry, desired.target) ?? [entry, desired.target];
        waypoints = [gate, { ...entry }, ...path.map((p) => ({ ...p }))];
      }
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
      if (isExit) appendExitTail();
    }
    // Drop a duplicated first waypoint very close to the current position.
    if (waypoints.length > 1 && Math.hypot(waypoints[0].x - cur.x, waypoints[0].z - cur.z) < 0.03) {
      waypoints = waypoints.slice(1);
    }
    actor.waypoints = waypoints;
    actor.wpIndex = 0;
    actor.goal = desired;
    actor.strideScale = 1;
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

  private ensureMoodChip(actor: CustomerActor): MoodChipState {
    if (actor.moodChip) return actor.moodChip;
    const canvas = document.createElement('canvas');
    canvas.width = CHIP_W;
    canvas.height = CHIP_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d canvas unavailable for mood chip');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(CHIP_WORLD_W, CHIP_WORLD_H, 1);
    sprite.position.y = CHIP_Y_STANDING;
    sprite.renderOrder = 40;
    sprite.visible = false;
    sprite.userData.ticketId = actor.id;
    actor.container.add(sprite);
    const phase = (actor.arrivalOffset * 2.3) % (Math.PI * 2);
    const chip: MoodChipState = { sprite, canvas, ctx, texture, sig: '', phase, scale: 1, pulse: false };
    actor.moodChip = chip;
    return chip;
  }

  private drawMoodChip(
    chip: MoodChipState,
    opts: {
      number: string;
      category: string;
      patience: number;
      mood: ChipMood;
      priorityNeed: boolean;
      prioritized: boolean;
      walkingOut: boolean;
      preferredCounterId: string | null;
      needsAssist: boolean;
    },
  ): void {
    const { ctx } = chip;
    const w = CHIP_W;
    const h = CHIP_H;
    ctx.clearRect(0, 0, w, h);
    const color = opts.needsAssist
      ? '#f5d27a'
      : opts.mood === 'angry'
        ? '#e26d5a'
        : opts.mood === 'restless'
          ? '#e2b665'
          : '#79c99e';
    // Pill body.
    ctx.fillStyle = opts.needsAssist
      ? 'rgba(42, 30, 8, 0.94)'
      : opts.mood === 'calm'
        ? 'rgba(10, 14, 22, 0.72)'
        : 'rgba(10, 14, 22, 0.9)';
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, 16);
    ctx.fill();
    // Border: assist gold > prioritized blue > mood color.
    ctx.lineWidth = opts.needsAssist || opts.prioritized ? 5 : 3;
    ctx.strokeStyle = opts.needsAssist ? '#f7d98e' : opts.prioritized ? '#7fb7e2' : color;
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, 16);
    ctx.stroke();
    // Mood face (or assist beacon).
    const fx = 34;
    const fy = 38;
    const fr = 20;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10141c';
    if (opts.needsAssist) {
      ctx.font = '900 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', fx, fy + 1);
    } else if (opts.mood === 'angry') {
      // Slanted brows + frown.
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = '#10141c';
      ctx.beginPath();
      ctx.moveTo(fx - 11, fy - 9);
      ctx.lineTo(fx - 3, fy - 5);
      ctx.moveTo(fx + 11, fy - 9);
      ctx.lineTo(fx + 3, fy - 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx, fy + 2.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx - 7.5, fy + 2.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + 7.5, fy + 2.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx, fy + 15.5, 7.5, Math.PI * 1.18, Math.PI * 1.82);
      ctx.lineWidth = 3.4;
      ctx.stroke();
    } else if (opts.mood === 'restless') {
      ctx.beginPath();
      ctx.arc(fx - 7, fy - 4, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + 7, fy - 4, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#10141c';
      ctx.beginPath();
      ctx.moveTo(fx - 8, fy + 8);
      ctx.lineTo(fx + 8, fy + 8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(fx - 7, fy - 4, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx + 7, fy - 4, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#10141c';
      ctx.beginPath();
      ctx.arc(fx, fy + 2, 8, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    // Ticket number.
    ctx.fillStyle = '#eef2f8';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.number, 62, 34);
    // Tiny color-coded category pill (F/M/P) for instant triage reading.
    const catLetter = opts.category === 'faedah' ? 'F' : opts.category === 'majikan' ? 'M' : 'P';
    const catColor = opts.category === 'faedah' ? '#e2b665' : opts.category === 'majikan' ? '#6fb2eb' : '#e68f72';
    ctx.fillStyle = catColor;
    ctx.beginPath();
    ctx.roundRect(w - 42, 16, 26, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#10243e';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(catLetter, w - 29, 30);
    // Heart for priority-need guests.
    if (opts.priorityNeed) {
      const hx = w - 58;
      const hy = 30;
      ctx.fillStyle = '#ef7aa0';
      ctx.beginPath();
      ctx.moveTo(hx, hy + 9);
      ctx.bezierCurveTo(hx - 13, hy - 1, hx - 6, hy - 11, hx, hy - 4);
      ctx.bezierCurveTo(hx + 6, hy - 11, hx + 13, hy - 1, hx, hy + 9);
      ctx.fill();
    }
    // Routed counter indicator (→K1 / →K2) or assist prompt.
    if (opts.needsAssist) {
      ctx.fillStyle = '#f7d98e';
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('BANTU !', 62, 66);
      chip.texture.needsUpdate = true;
      return;
    }
    const bx = 62;
    const rightTag = opts.preferredCounterId === 'counter_1' ? '→K1' : opts.preferredCounterId === 'counter_2' ? '→K2' : '';
    const bw = rightTag ? w - 62 - 58 : w - 62 - 18;
    const by = 58;
    const bh = 13;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 6);
    ctx.fill();
    const frac = Math.max(0, Math.min(1, opts.patience / 100));
    if (frac > 0.01) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(bx, by, Math.max(bh, bw * frac), bh, 6);
      ctx.fill();
    }
    if (rightTag) {
      ctx.fillStyle = '#9fd0f7';
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(rightTag, w - 14, 65);
    }
    chip.texture.needsUpdate = true;
  }

  private drawStatusChip(chip: MoodChipState, opts: { number: string; label: string; color: string; bg?: string }): void {
    const { ctx } = chip;
    const w = CHIP_W;
    const h = CHIP_H;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = opts.bg ?? 'rgba(10, 18, 30, 0.88)';
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, 18);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = opts.color;
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, 18);
    ctx.stroke();

    ctx.fillStyle = opts.color;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.label, w / 2, 34);

    ctx.fillStyle = '#f2f6fb';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText(opts.number, w / 2, 68);
    chip.texture.needsUpdate = true;
  }

  /** Keep the floating mood/status chip in step with the ticket. Visible while arriving, waiting, called, and exiting. */
  private syncMoodChip(actor: CustomerActor, ticket: TicketSnapshot): void {
    if (ticket.state === 'serving') {
      if (actor.moodChip) actor.moodChip.sprite.visible = false;
      return;
    }
    const chip = this.ensureMoodChip(actor);
    if (ticket.state === 'checkin') {
      const needsAssist = ticket.id === this.assistTicketId;
      const sig = 'checkin|' + ticket.walkIn + '|' + needsAssist;
      if (sig !== chip.sig) {
        chip.sig = sig;
        this.drawStatusChip(chip, {
          number: ticket.walkIn ? 'TIADA NO.' : 'KIOS',
          label: ticket.walkIn ? '!' : needsAssist ? 'BANTU !' : 'QMS',
          color: ticket.walkIn ? '#ff9278' : needsAssist ? '#f7d98e' : '#7cc4fa',
          bg: ticket.walkIn ? '#541e26' : 'rgba(10, 24, 42, 0.84)',
        });
      }
      chip.sprite.visible = true;
      (chip.sprite.material as THREE.SpriteMaterial).opacity = needsAssist ? 1 : 0.9;
      chip.scale = needsAssist ? 1.06 : 0.78;
      chip.pulse = needsAssist;
      return;
    }
    if (ticket.state === 'called') {
      const shortCounter = ticket.counterId === 'counter_2' ? '→ K2' : '→ K1';
      const sig = `status|called|${ticket.number}|${shortCounter}`;
      if (sig !== chip.sig) {
        chip.sig = sig;
        this.drawStatusChip(chip, {
          number: ticket.number,
          label: shortCounter,
          color: '#f0cf8e',
          bg: 'rgba(34, 24, 10, 0.9)',
        });
      }
      chip.sprite.visible = true;
      (chip.sprite.material as THREE.SpriteMaterial).opacity = 0.96;
      chip.scale = 0.84;
      chip.pulse = false;
      return;
    }
    const walkingOut = ticket.state === 'leaving' && ticket.walkout;
    if (ticket.state === 'leaving' && !walkingOut) {
      const sig = `status|leaving|${ticket.number}`;
      if (sig !== chip.sig) {
        chip.sig = sig;
        this.drawStatusChip(chip, {
          number: ticket.number,
          label: '✓',
          color: '#7bd0a5',
          bg: 'rgba(10, 30, 24, 0.86)',
        });
      }
      chip.sprite.visible = true;
      (chip.sprite.material as THREE.SpriteMaterial).opacity = 0.88;
      chip.scale = 0.78;
      chip.pulse = false;
      return;
    }
    const prioritized = ticket.priorityRank > 0;
    const needsAssist = ticket.id === this.assistTicketId;
    const mood: ChipMood = walkingOut ? 'angry' : ticket.mood;
    const routeKey = ticket.preferredCounterId ?? '';
    const sig = `${ticket.number}|${ticket.category}|${Math.round(ticket.patience)}|${mood}|${ticket.priorityNeed ? 1 : 0}|${prioritized ? 1 : 0}|${walkingOut ? 1 : 0}|${routeKey}|${needsAssist ? 'assist' : ''}`;
    if (sig !== chip.sig) {
      chip.sig = sig;
      this.drawMoodChip(chip, {
        number: ticket.number,
        category: ticket.category,
        patience: ticket.patience,
        mood,
        priorityNeed: ticket.priorityNeed,
        prioritized,
        walkingOut,
        preferredCounterId: ticket.preferredCounterId,
        needsAssist,
      });
    }
    chip.sprite.visible = true;
    (chip.sprite.material as THREE.SpriteMaterial).opacity = needsAssist ? 1 : mood === 'calm' ? 0.86 : mood === 'restless' ? 0.95 : 1;
    // Assist / angry guests read louder.
    chip.scale = needsAssist ? 1.14 : mood === 'angry' ? 1.12 : mood === 'restless' ? 0.98 : 0.86;
    chip.pulse = needsAssist || mood === 'angry';
  }

  /** Cap foreground chip size so close camera views keep counters and signage in view. */
  layoutMoodChips(camera: THREE.PerspectiveCamera, viewportWidth: number, viewportHeight: number, dt: number, reducedMotion: boolean): void {
    camera.updateMatrixWorld();
    const maxWidth = Math.min(CHIP_MAX_SCREEN_WIDTH, viewportWidth * 0.24);
    const maxWidthPerDepth = maxWidth / (camera.projectionMatrix.elements[5] * viewportHeight * 0.5);
    const now = performance.now() / 1000;
    const follow = Math.min(1, dt * 6);
    for (const actor of this.actors.values()) {
      const chip = actor.moodChip;
      if (!chip?.sprite.visible) continue;
      const baseY = actor.seated || actor.seating ? CHIP_Y_SEATED : CHIP_Y_STANDING;
      const bob = reducedMotion ? 0 : Math.sin(now * 1.6 + chip.phase) * 0.022;
      chip.sprite.position.y += (baseY + bob - chip.sprite.position.y) * follow;
      actor.container.localToWorld(this.chipViewPosition.copy(chip.sprite.position));
      const depth = -this.chipViewPosition.applyMatrix4(camera.matrixWorldInverse).z;
      const pulse = chip.pulse && !reducedMotion ? 1 + Math.sin(now * 6.8 + chip.phase) * 0.06 : 1;
      const maxScale = Math.max(camera.near, depth) * maxWidthPerDepth / CHIP_WORLD_W;
      const scale = Math.min(chip.scale * pulse, maxScale);
      chip.sprite.scale.set(CHIP_WORLD_W * scale, CHIP_WORLD_H * scale, 1);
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
          this.syncMoodChip(actor, ticket);
          continue;
        }
      }
      const desired = this.desiredFor(actor, ticket);
      const changed = actor.goal?.key !== desired.key;
      this.applyGoal(actor, desired, ticket.state);
      if (changed) {
        actor.strideScale = 1;
        // An upgraded kiosk can issue a ticket in three seconds. Scale the approach
        // and walk clip together so the guest reaches the machine before issuance.
        if (ticket.state === 'checkin' && !ticket.walkIn) {
          let start = this.position(actor);
          let distance = 0;
          for (const point of actor.waypoints) {
            distance += Math.hypot(point.x - start.x, point.z - start.z);
            start = point;
          }
          const seconds = Math.max(0.5, ticket.checkinEndsAt - snapshot.time - 0.4);
          actor.strideScale = THREE.MathUtils.clamp(distance / (WALK_SPEED * seconds), 1, 2);
        }
      }
      this.syncMoodChip(actor, ticket);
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
    return Math.hypot(p.x - OUTSIDE_EXIT_POINT.x, p.z - OUTSIDE_EXIT_POINT.z) < 0.3 && actor.waypoints.length === 0;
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

  /**
   * Outdoor pedestrian flow inspired by open pedestrian-dynamics projects (JuPedSim, pedsim_ros,
   * PySocialForce, Menge, SUMO): sources/sinks off view, distinct routes and speeds, a walking
   * pair, pauses at the door, walkers leaving the frame and re-entering later.
   */
  private ensureAmbientWalkers(): void {
    if (this.ambientReady) return;
    this.ambientReady = true;
    const routes: Array<{ points: Vec2[]; speed: number; pause: number; loop: 'reverse' | 'recycle'; hiddenWait: number; delay: number }> = [
      // 1. Frontage west → east pass-by along the lawn edge.
      {
        points: [{ x: -13.5, z: 11.2 }, { x: -6.5, z: 11.0 }, { x: 0, z: 11.15 }, { x: 6.5, z: 11.0 }, { x: 13.5, z: 11.2 }],
        speed: 1.16, pause: 0, loop: 'recycle', hiddenWait: 4.5, delay: 0,
      },
      // 2 + 3. A walking pair heading east → west on the outer lane.
      {
        points: [{ x: 13.5, z: 12.25 }, { x: 6.5, z: 12.1 }, { x: 0, z: 12.2 }, { x: -6.5, z: 12.1 }, { x: -13.5, z: 12.25 }],
        speed: 1.08, pause: 0, loop: 'recycle', hiddenWait: 5.0, delay: 0.6,
      },
      {
        points: [{ x: 13.7, z: 12.62 }, { x: 6.7, z: 12.48 }, { x: 0.2, z: 12.58 }, { x: -6.3, z: 12.48 }, { x: -13.3, z: 12.62 }],
        speed: 1.08, pause: 0, loop: 'recycle', hiddenWait: 5.4, delay: 1.4,
      },
      // 4. Visitor comes up the path to the entrance, looks in, pauses, then walks back out.
      {
        points: [{ x: -0.35, z: 18.2 }, { x: -0.55, z: 15.5 }, { x: -0.62, z: 13.2 }, { x: -0.62, z: 11.3 }, { x: -0.5, z: 10.32 }],
        speed: 1.12, pause: 2.3, loop: 'reverse', hiddenWait: 0, delay: 0,
      },
      // 5. Another visitor with a slightly different pace; passes the porch and returns out.
      {
        points: [{ x: 0.65, z: 18.4 }, { x: 0.52, z: 15.0 }, { x: 0.45, z: 12.6 }, { x: 0.6, z: 11.1 }, { x: 0.65, z: 10.42 }],
        speed: 1.0, pause: 1.8, loop: 'reverse', hiddenWait: 0, delay: 3.2,
      },
    ];
    for (let i = 0; i < routes.length; i += 1) {
      const archetype = customerArchetypeFor(i + 1);
      const prototype = this.library.get(archetype);
      if (!prototype) continue;
      const { container, animator } = instantiateCharacter(prototype, { shadowBlob: true, blobRadius: 0.42 });
      container.name = `ambient_walker_${i}`;
      container.userData.ambient = true;
      container.scale.setScalar(CUSTOMER_FIT[archetype].scale);
      const start = routes[i].points[0];
      container.position.set(start.x, 0, start.z);
      const next = routes[i].points[1] ?? start;
      container.rotation.y = Math.atan2(next.x - start.x, next.z - start.z);
      this.scene.add(container);
      this.blobShadows?.register(container, 0.42);
      animator.play('Walk', { fade: 0, timeScale: WALK_CLIP_SPEED });
      this.ambientWalkers.push({
        container,
        animator,
        route: routes[i].points,
        targetIndex: 1,
        direction: 1,
        wait: routes[i].delay,
        speed: routes[i].speed,
        pauseAtEnds: routes[i].pause,
        loop: routes[i].loop,
        hiddenWait: routes[i].hiddenWait,
      });
    }
  }

  private respawnAmbient(w: AmbientWalker): void {
    const start = w.route[0];
    const next = w.route[1] ?? start;
    w.container.position.set(start.x, 0, start.z);
    w.container.rotation.y = Math.atan2(next.x - start.x, next.z - start.z);
    w.container.visible = true;
    w.targetIndex = 1;
    w.direction = 1;
    w.wait = 0;
    w.animator.play('Walk', { fade: 0, timeScale: WALK_CLIP_SPEED });
  }

  private updateAmbient(moveDt: number, animationStride: number): void {
    this.ensureAmbientWalkers();
    for (const w of this.ambientWalkers) {
      if (!w.container.visible) {
        w.wait -= moveDt;
        if (w.wait <= 0) this.respawnAmbient(w);
        continue;
      }
      if (w.wait > 0) {
        w.wait -= moveDt;
        w.animator.update(moveDt, animationStride);
        if (w.wait <= 0) w.animator.play('Walk', { fade: 0.25, timeScale: WALK_CLIP_SPEED });
        continue;
      }
      const target = w.route[w.targetIndex];
      const p = w.container.position;
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.06) {
        const atEnd = w.direction === 1 ? w.targetIndex >= w.route.length - 1 : w.targetIndex <= 0;
        if (atEnd) {
          if (w.loop === 'recycle') {
            w.container.visible = false;
            w.wait = w.hiddenWait;
            continue;
          }
          w.direction = w.direction === 1 ? -1 : 1;
          w.targetIndex = w.direction === 1 ? 1 : w.route.length - 2;
          w.wait = w.pauseAtEnds;
          w.animator.play('Idle', { fade: 0.2 });
        } else {
          w.targetIndex += w.direction;
        }
        w.animator.update(moveDt, animationStride);
        continue;
      }
      const step = Math.min(dist, w.speed * moveDt);
      p.x += (dx / dist) * step;
      p.z += (dz / dist) * step;
      const yaw = Math.atan2(dx, dz);
      w.container.rotation.y += angleDelta(w.container.rotation.y, yaw) * (1 - Math.exp(-8 * moveDt));
      w.animator.update(moveDt, animationStride);
    }
  }

  update(dtRaw: number, animationStride = 1, speedScale = 1): void {
    const dt = Math.min(Math.max(dtRaw, 0), MAX_DT);
    if (dt <= 0) return;
    const moveScale = THREE.MathUtils.clamp(speedScale, 0, 4);
    const moveDt = dt * moveScale;
    this.gesture?.restore();
    this.phone.restore();
    for (const actor of this.actors.values()) {
      const isWalking = !actor.seated && !actor.seating && actor.waypoints.length > 0 && actor.wpIndex < actor.waypoints.length;
      actor.animator.update(isWalking ? moveDt * actor.strideScale : dt, animationStride);
      // Match both directions of the clip cross-fade, including low-quality skipped frames.
      const lift = CUSTOMER_FIT[actor.archetype].seatLift * actor.container.scale.y;
      actor.container.position.y = lift * actor.animator.weight('SitIdle');
    }
    this.updateAmbient(moveDt, animationStride);
    if (this.gesture) {
      const guest = this.actors.get(this.gesture.actor.userData.ticketId);
      if (guest?.arrived) this.gesture.update(moveDt);
    }
    for (const actor of this.actors.values()) {
      // Seated transition: slide the last half metre from the row approach onto the chair.
      if (actor.seating) {
        actor.seating.t = Math.min(1, actor.seating.t + moveDt / SEAT_SLIDE_SECONDS);
        const t = actor.seating.t;
        const ease = 1 - (1 - t) ** 3;
        const to = actor.seating.to;
        const p = {
          x: actor.seating.from.x + (to.x - actor.seating.from.x) * ease,
          z: actor.seating.from.z + (to.z - actor.seating.from.z) * ease,
        };
        this.setPosition(actor, p);
        actor.container.rotation.y += angleDelta(actor.container.rotation.y, actor.desiredYaw) * (1 - Math.exp(-YAW_SMOOTH * moveDt));
        if (t >= 1) {
          actor.seating = null;
          actor.seated = true;
          this.setPosition(actor, to);
        }
        continue;
      }
      // Path following.
      if (actor.waypoints.length > 0 && actor.wpIndex < actor.waypoints.length) {
        let remaining = WALK_SPEED * moveDt * actor.strideScale;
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
          actor.container.rotation.y += angleDelta(actor.container.rotation.y, targetYaw) * (1 - Math.exp(-YAW_SMOOTH * moveDt));
        }
        if (actor.wpIndex >= actor.waypoints.length) {
          this.finishPath(actor);
        }
      } else if (actor.arrived) {
        // Turn smoothly to face the seat / counter / kiosk.
        actor.container.rotation.y += angleDelta(actor.container.rotation.y, actor.desiredYaw) * (1 - Math.exp(-YAW_SMOOTH * moveDt));
      }
    }
    this.separateWalkers();
    if (this.phone.prop.parent) this.phone.update(moveDt);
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
