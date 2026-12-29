import * as THREE from 'three';
import { clamp, mix, smooth } from './course';
import type { RoadSpot } from './road';
import type { DownhillRun } from './run';
import type { DownhillRoad } from './road';
import { ROAD_TRAFFIC, type RoadCart, type RoadTraffic } from './traffic';

/** How a downhill road is filmed. Close behind him and low enough that speed shows in the asphalt, but far enough back
 * that the road lies on both sides of him and he does not fill the picture. Turned toward where the road goes rather than
 * where the board points, so a bend opens before he is in it. In a tuck the shot comes down with him, and on the straight
 * it moves out to one side: there his flat back and his hands can be seen, and he does not stand in front of the road. In
 * a slide it drops and comes in, so the hand on the road and the board across it are large in the picture. A cart he has
 * gone by it goes by as well, on the same side and with a little air between, and one that comes up his own lane is never
 * hidden behind his back. When he goes over the edge it stays behind on the asphalt.
 *
 * Triples are: up on the board, tucked, sliding. */
export const DOWNHILL_SHOT = Object.freeze({
  /** Metres behind him, and more the faster he goes. */
  back: [5.9, 5.2, 4.6] as const,
  stretch: .03,
  /** And while he grinds: off a rail he jumps higher than off the road. */
  rail: 1.3,
  /** Metres above the road he is on. Any higher, and the asphalt runs through the picture so much more slowly. */
  up: [2, 1.45, 1.1] as const,
  /** To the right of him: up on the board, and folded down on the straight. In a slide the shot goes to the side his
   * board is thrown to. It is never past the edge of the asphalt. */
  aside: [.75, 2.2, 1.1] as const,
  /** While a cart is coming at him in his lane it stands so far out on the side it is on, and does not go through
   * behind his back: from so many seconds before they meet. In his lane is closer to him than this share of half the
   * road: any nearer the middle, and his own back would hide it. */
  coming: [1.75, 2.6] as const,
  lane: .45,
  /** It is a straight while the road asks for less than the first of these, m/s², and a bend from the second. */
  straight: [2.2, 5] as const,
  /** The lens, in degrees, between two speeds. */
  lens: [54, 64] as const,
  lensAt: [12, 34] as const,
  /** It looks at the road this many seconds ahead, within these distances. */
  look: 1.15,
  lookWithin: [13, 38] as const,
  /** How much of the way to that place it turns, and the most, in radians. */
  turn: .6,
  turnMost: .42,
  /** A jump rises through the picture: the first of these metres are his alone, and from the second on it goes up and
   * comes down with him, so that his head is never out of the frame. */
  jump: [.5, 1.7] as const,
  /** How far the horizon leans into a bend at the most the wheels can hold, in radians. */
  lean: .06,
  /** The air between it and the side of a cart or a cone, and how long before it is beside a cart it begins to move
   * over: seconds, within these distances. */
  clear: .5,
  over: .75,
  overWithin: [5, 24] as const,
  /** The fastest it moves over, m/s. */
  overMost: 6,
  /** A row of cones is never between the two of them: from so many metres before it it moves over, at so many it is
   * there, and it goes back as slowly. */
  cones: [32, 10] as const,
  /** A fall: how far from him it stands on the road, how far it lets him get, and how high it looks over the edge. */
  fallBack: 3.6,
  fallMost: 7.5,
  fallUp: [1.95, 4.4] as const,
  fallLens: [30, 60] as const,
});

const ease = (from: number, to: number, rate: number, dt: number): number => from + (to - from) * (1 - Math.exp(-rate * dt));
const turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export interface DownhillSubject {
  /** Where he is drawn. */
  readonly at: THREE.Vector3;
  /** Along his heading, m/s. */
  readonly speed: number;
  readonly grounded: boolean;
  /** On a guardrail. */
  readonly rail: boolean;
  /** Can leave this bank to land on a different stretch of road. */
  readonly shortcuts?: boolean;
  /** Rolling down the bank, or lying on it. */
  readonly down: boolean;
  /** What of him is in the picture. */
  readonly bounds: THREE.Box3 | null;
  /** Who and what else is on the road. */
  readonly traffic: RoadTraffic | null;
  readonly crates?: readonly { alive: boolean; box: THREE.Box3 }[];
}

export class DownhillCamera {
  /** The way the road runs under him: what the stick reads. The turn toward a bend is never in it. */
  readonly control = new THREE.Vector3(0, 0, -1);
  /** The point the lens is on. */
  readonly aim = new THREE.Vector3();
  private readonly spot: RoadSpot = { s: -1, u: 0 };
  private readonly far: RoadSpot = { s: -1, u: 0 };
  private readonly stack: RoadSpot = { s: -1, u: 0 };
  private back = 0; private up = 0; private aside = 0; private u = 0; private above = 0; private stood = 0;
  /** The slide it has come round to: how much of it, + to his right. */
  private slid = 0;
  private turn = 0; private pitch = 0; private lens = 0; private roll = 0; private jolt = 0; private time = 0;
  private fall = 0; private over = 0;
  /** 0 .. 1 while somebody comes at him in his lane, and the side it was on when that began. */
  private met = 0; private keeps: 1 | -1 = 1;
  /** The side of each cart near it that it goes by on. */
  private readonly sides = new Map<RoadCart, number>();
  private readonly eye = new THREE.Vector3();
  private readonly body = new THREE.Vector3();
  private readonly last = new THREE.Vector3();
  private readonly drift = new THREE.Vector3();
  private readonly want = new THREE.Vector3();
  private readonly chaseEye = new THREE.Vector3();
  private readonly chaseAim = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();

  constructor() { this.ray.firstHitOnly = true; }

  /** The ground at a place, looked for from `top` down. */
  private ground(x: number, z: number, top: number, cast: (ray: THREE.Raycaster) => THREE.Intersection[]): number | null {
    this.ray.ray.origin.set(x, top, z); this.ray.ray.direction.set(0, -1, 0);
    this.ray.near = 0; this.ray.far = 60;
    let best: number | null = null;
    for (const hit of cast(this.ray)) if (best === null || hit.point.y > best) best = hit.point.y;
    return best;
  }

  /** Somebody comes at him in his own lane. */
  private meets({ carts, halfWidth }: RoadTraffic, s: number, u: number, speed: number): boolean {
    return carts.some(cart => cart.phase === 'driving' && cart.v < 0 && cart.s > s && cart.s - s < (speed - cart.v) * DOWNHILL_SHOT.coming[1] && Math.abs(cart.u - u) < halfWidth * DOWNHILL_SHOT.lane);
  }

  /** How far across it has to move from `u` for what it would go through at `s`: each on the side he is on. */
  private past({ carts, cones }: RoadTraffic, s: number, u: number, him: number, speed: number): number {
    const K = DOWNHILL_SHOT, { long, wide } = ROAD_TRAFFIC.cart;
    let to = u;
    for (const cone of cones) {
      const off = cone.s0 - s, near = cone.flung < 0 ? smooth(K.cones[0], K.cones[1], off) * smooth(-K.cones[0], -1, off) : 0;
      if (near <= 0) continue;
      const side = Math.sign(him - cone.u0) || 1, short = side * (cone.u0 - u) + K.clear;
      if (short > 0) to = side > 0 ? Math.max(to, u + short * near) : Math.min(to, u - short * near);
    }
    for (const cart of carts) {
      if (cart.phase !== 'driving' && cart.phase !== 'hit') continue;
      const closing = Math.abs(speed - cart.v), off = Math.abs(cart.s - s) - long / 2 - K.clear - closing * .08;
      const near = 1 - smooth(0, clamp(closing * K.over, K.overWithin[0], K.overWithin[1]), off);
      if (near <= 0) { this.sides.delete(cart); continue; }
      // (one right in front of him or right behind him has the side with more road, and keeps it while he wavers)
      const his = him - cart.u, kept = this.sides.get(cart);
      const side = kept && his * kept > -.35 ? kept : Math.abs(his) > .35 ? Math.sign(his) : -Math.sign(cart.u) || 1;
      this.sides.set(cart, side);
      const short = side * (cart.u - u) + wide / 2 + K.clear;
      if (short > 0) to = side > 0 ? Math.max(to, u + short * near) : Math.min(to, u - short * near);
    }
    return to - u;
  }

  /** A tuck puts the lens beside the rider, right at the height of the
   * second box in a supply stack. Come inside that row before passing it. */
  private pastStacks(road: DownhillRoad, crates: NonNullable<DownhillSubject['crates']>, eye: THREE.Vector3, line: number): number {
    const { s, u } = this.far;
    let to = u;
    for (const { alive, box } of crates) {
      if (!alive) continue;
      const x = (box.min.x + box.max.x) / 2, z = (box.min.z + box.max.z) / 2;
      if ((x - eye.x) ** 2 + (z - eye.z) ** 2 > 26 ** 2) continue;
      const { s: at, u: across } = road.locate(x, z, s, this.stack, 30);
      const height = box.min.y - road.height(at);
      if (height < .6 || height > 2.5 || at < s - 6 || at > s + 24) continue;
      const near = smooth(24, 8, at - s) * smooth(-6, -1, at - s);
      const side = line < across ? -1 : 1;
      const clear = mix(u, across + side * 1.25, near);
      to = side < 0 ? Math.min(to, clear) : Math.max(to, clear);
    }
    return to - u;
  }

  update(camera: THREE.PerspectiveCamera, road: DownhillRoad, run: DownhillRun | null, rider: DownhillSubject, dt: number,
      snap: boolean, cast: (ray: THREE.Raycaster) => THREE.Intersection[]): void {
    const K = DOWNHILL_SHOT, { at } = rider, v = Math.abs(rider.speed);
    // The board can touch a lower ribbon hundreds of metres farther on in a single shortcut.
    if (snap || run && Math.abs(this.spot.s - run.spot.s) > 45) this.spot.s = run?.spot.s ?? -1;
    const { s, u } = road.locate(at.x, at.z, this.spot.s, this.spot, 45, at.y);
    const h = road.heading(s), tuck = run?.ride.tuck ?? 0, slide = run?.ride.depth ?? 0, side = run?.ride.side ?? 1;
    this.time += dt;
    this.control.set(Math.sin(h), 0, -Math.cos(h));
    const go = (from: number, to: number, rate: number) => snap ? to : ease(from, to, rate, dt);
    const three = (k: readonly [number, number, number]) => mix(mix(k[0], k[1], tuck), k[2], slide);

    // THE RIDE. It stands on the road behind him, so in a bend it comes round with the road and not across it.
    this.back = go(this.back, three(K.back) + K.stretch * Math.max(0, v - 12) + (rider.rail ? K.rail : 0), 2.6);
    this.up = go(this.up, three(K.up), 2.4);
    const asks = v * v * Math.max(Math.abs(road.bend(s)), Math.abs(road.bend(s + v * .9)));
    const halfWidth = road.halfWidthAt(s);
    const within = (out: number) => out < 0 ? Math.max(out, Math.min(0, .2 - halfWidth - u)) : Math.min(out, Math.max(0, halfWidth - .2 - u));
    const out = mix(K.aside[0], K.aside[1], tuck * (1 - smooth(K.straight[0], K.straight[1], asks)));
    const met = !!rider.traffic && this.meets(rider.traffic, s, u, v);
    if (this.met < .02) this.keeps = this.aside < 0 ? -1 : 1;
    this.met = snap ? 0 : ease(this.met, met ? 1 : 0, 5, dt);
    this.slid = go(this.slid, side * slide, 12);
    const stands = mix(mix(within(out), within(-Math.sign(this.slid) * K.aside[2]), Math.abs(this.slid)), within(this.keeps < 0 ? -K.coming[0] : Math.max(out, K.coming[0])), this.met);
    this.aside = go(this.aside, stands, met || slide > .05 ? 2.6 : 1.5);
    this.u = go(this.u, u, mix(5, 9, smooth(4, 14, v)));
    // (standing somewhere above or below the road, it stands there with him)
    const above = at.y - road.height(clamp(s, 0, road.length)), footing = rider.grounded || rider.down;
    if (footing || snap) this.stood = above;
    const [his, both] = K.jump, rise = Math.max(0, above - this.stood - his), soft = both - his;
    const lift = footing ? 0 : rise < soft ? rise * rise / (2 * soft) : rise - soft / 2;
    this.above = go(this.above, this.stood + lift, footing ? 9 : 34);
    const behind = s - this.back, eye = road.place(behind, this.u + this.aside, this.chaseEye) as THREE.Vector3;
    if (behind < 0) { const b = road.heading(0); eye.x += Math.sin(b) * behind; eye.z -= Math.cos(b) * behind; eye.y -= road.fall(0) * behind; }
    eye.y += this.above + this.up;
    const reach = clamp(v * K.look, K.lookWithin[0], K.lookWithin[1]);
    const ahead = road.place(s + reach, this.u * .35, this.chaseAim) as THREE.Vector3;
    if (s + reach > road.length) { const over = s + reach - road.length, b = road.heading(road.length); ahead.x += Math.sin(b) * over; ahead.z -= Math.cos(b) * over; ahead.y -= road.fall(road.length) * over; }
    ahead.y += this.above;
    const toward = turned(Math.atan2(ahead.x - eye.x, eye.z - ahead.z) - h);
    this.turn = go(this.turn, clamp(toward * K.turn, -K.turnMost, K.turnMost), 3.4);
    this.pitch = go(this.pitch, Math.atan2(eye.y - .9 - ahead.y, Math.hypot(ahead.x - eye.x, ahead.z - eye.z)), 3.2);
    // Speed is felt through the lens, and wheels about to slip shake it.
    const strain = run?.ride.strain ?? 0;
    this.jolt = go(this.jolt, strain * .9 + slide * .32 + .16 * smooth(16, 34, v), 7);
    const t = this.time, j = this.jolt * .0042;
    this.lens = go(this.lens, mix(K.lens[0], K.lens[1], smooth(K.lensAt[0], K.lensAt[1], v)), 2);
    let yaw = h + this.turn + j * (Math.sin(t * 37) + .6 * Math.sin(t * 61 + 1));
    const pitch = this.pitch + j * (Math.sin(t * 43 + 2) + .6 * Math.sin(t * 71));
    if (rider.shortcuts && !rider.down) {
      // On an inside cut he can travel across the shot as fast as he rides
      // forward. Leave room for his arms before handing off to the air shot.
      const angle = turned(Math.atan2(at.x - eye.x, eye.z - at.z) - yaw);
      const safe = Math.atan(Math.tan(THREE.MathUtils.degToRad(this.lens) / 2) * camera.aspect * .46);
      const past = Math.max(0, Math.abs(angle) - safe);
      yaw += Math.sign(angle) * past * smooth(0, .18, past);
    }
    this.roll = go(this.roll, -clamp((run?.ride.across ?? 0) / 15, -1, 1) * K.lean, 3);
    ahead.set(eye.x + Math.sin(yaw) * Math.cos(pitch) * 10, eye.y - Math.sin(pitch) * 10, eye.z - Math.cos(yaw) * Math.cos(pitch) * 10);

    // A FALL. From the road beside him, over its edge, going along with him and never far off.
    const falling = rider.down && !!run && (run.fall.active || this.fall > .02 && Math.abs(u) > halfWidth);
    this.fall = snap ? 0 : clamp(this.fall + (falling ? dt / .3 : -dt / .9));
    if (rider.bounds) rider.bounds.getCenter(this.body); else this.body.copy(at).y += .8;
    let lens = this.lens;
    if (this.fall > 0) {
      if (this.fall <= dt / .3 + 1e-6) { this.eye.copy(camera.position); this.drift.set(0, 0, 0); this.last.copy(this.body); }
      const step = Math.max(1e-4, dt), pull = 1 - Math.exp(-8 * dt);
      this.drift.x += ((this.body.x - this.last.x) / step - this.drift.x) * pull;
      this.drift.z += ((this.body.z - this.last.z) / step - this.drift.z) * pull;
      this.last.copy(this.body);
      const edge = halfWidth - .5, want = road.place(s - K.fallBack * .72, clamp(u * .55, -edge, edge), this.want) as THREE.Vector3;
      const dx = want.x - this.body.x, dz = want.z - this.body.z, far = Math.hypot(dx, dz), near = far > K.fallMost ? K.fallMost / far : 1;
      this.eye.x = ease(this.eye.x + this.drift.x * dt, this.body.x + dx * near, 2.8, dt);
      this.eye.z = ease(this.eye.z + this.drift.z * dt, this.body.z + dz * near, 2.8, dt);
      // High enough to see him over the edge of the road, wherever it now stands.
      road.locate(this.eye.x, this.eye.z, s, this.far);
      const floor = this.ground(this.eye.x, this.eye.z, Math.max(this.body.y, road.height(this.far.s)) + 5, cast) ?? this.body.y;
      const flat = Math.hypot(this.eye.x - this.body.x, this.eye.z - this.body.z), over = K.fallUp[0] + clamp((floor - this.body.y) * .5 + (flat - 3) * .3, 0, K.fallUp[1] - K.fallUp[0]);
      this.eye.y = ease(this.eye.y, floor + over, 5, dt);
      const off = this.eye.distanceTo(this.body), w = smooth(0, 1, this.fall);
      lens = mix(lens, clamp(THREE.MathUtils.radToDeg(2 * Math.atan(1.75 / Math.max(1, off))), K.fallLens[0], K.fallLens[1]), w);
      eye.lerp(this.eye, w); ahead.lerp(this.body, w);
    }
    // WHOEVER ELSE IS THERE. A cart he has just gone by is beside the lens a moment later.
    road.locate(eye.x, eye.z, behind, this.far);
    const w = smooth(0, 1, this.fall);
    const over = rider.traffic ? this.past(rider.traffic, this.far.s, this.far.u, u, v * (1 - w))
      : rider.crates ? this.pastStacks(road, rider.crates, eye, u) * (1 - w) : 0;
    const most = snap ? Infinity : DOWNHILL_SHOT.overMost * dt;
    this.over += clamp(go(this.over, over, 11) - this.over, -most, most);
    if (Math.abs(this.over) > 1e-4) {
      const b = road.heading(this.far.s), x = Math.cos(b) * this.over, z = Math.sin(b) * this.over, k = .6 * (1 - w);
      eye.x += x; eye.z += z; ahead.x += x * k; ahead.z += z * k;
    }
    camera.position.copy(eye); this.aim.copy(ahead);
    if (Math.abs(camera.fov - lens) > .005) { camera.fov = lens; camera.updateProjectionMatrix(); }
    camera.up.set(0, 1, 0); camera.lookAt(this.aim);
    if (Math.abs(this.roll) > 1e-4) camera.rotateZ(this.roll * (1 - this.fall));
  }
}
