import * as THREE from 'three';
import { clamp, mix, smooth } from './course';
import type { RoadSpot } from './road';
import type { DownhillRun } from './run';
import type { DownhillRoad } from './road';

/** How a downhill road is filmed. Close behind him and low enough that speed shows in the asphalt, turned toward
 * where the road goes rather than where the board points, so a bend opens before he is in it. In a tuck the shot
 * comes down with him, and on the straight it moves out to one side: there his flat back and his hands can be seen,
 * and he does not stand in front of the road. In a slide it drops and comes in, so the hand on the road and the board
 * across it are large in the picture. When he goes over the edge it stays behind on the asphalt.
 *
 * Triples are: up on the board, tucked, sliding. */
export const DOWNHILL_SHOT = Object.freeze({
  /** Metres behind him, and more the faster he goes. */
  back: [4.7, 4.15, 3.65] as const,
  stretch: .024,
  /** Metres above the road he is on. */
  up: [1.95, 1.42, 1.08] as const,
  /** To the right of him: up on the board, and folded down on the straight, never past the edge of the asphalt. In a
   * slide the shot goes to the side his board is thrown to. */
  aside: [.62, 1.75, .9] as const,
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
  /** How far the horizon leans into a bend at the most the wheels can hold, in radians. */
  lean: .06,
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
  /** Rolling down the bank, or lying on it. */
  readonly down: boolean;
  /** What of him is in the picture. */
  readonly bounds: THREE.Box3 | null;
}

export class DownhillCamera {
  /** The way the road runs under him: what the stick reads. The turn toward a bend is never in it. */
  readonly control = new THREE.Vector3(0, 0, -1);
  /** The point the lens is on. */
  readonly aim = new THREE.Vector3();
  private readonly spot: RoadSpot = { s: -1, u: 0 };
  private readonly far: RoadSpot = { s: -1, u: 0 };
  private back = 0; private up = 0; private aside = 0; private u = 0; private above = 0;
  private turn = 0; private pitch = 0; private lens = 0; private roll = 0; private jolt = 0; private time = 0;
  private fall = 0;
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

  update(camera: THREE.PerspectiveCamera, road: DownhillRoad, run: DownhillRun | null, rider: DownhillSubject, dt: number,
      snap: boolean, cast: (ray: THREE.Raycaster) => THREE.Intersection[]): void {
    const K = DOWNHILL_SHOT, { at } = rider, v = Math.abs(rider.speed);
    if (snap) this.spot.s = -1;
    const { s, u } = road.locate(at.x, at.z, this.spot.s, this.spot);
    const h = road.heading(s), tuck = run?.ride.tuck ?? 0, slide = run?.ride.depth ?? 0, side = run?.ride.side ?? 1;
    this.time += dt;
    this.control.set(Math.sin(h), 0, -Math.cos(h));
    const go = (from: number, to: number, rate: number) => snap ? to : ease(from, to, rate, dt);
    const three = (k: readonly [number, number, number]) => mix(mix(k[0], k[1], tuck), k[2], slide);

    // THE RIDE. It stands on the road behind him, so in a bend it comes round with the road and not across it.
    this.back = go(this.back, three(K.back) + K.stretch * Math.max(0, v - 12), 2.6);
    this.up = go(this.up, three(K.up), 2.4);
    const asks = v * v * Math.max(Math.abs(road.bend(s)), Math.abs(road.bend(s + v * .9)));
    const out = Math.min(mix(K.aside[0], K.aside[1], tuck * (1 - smooth(K.straight[0], K.straight[1], asks))), Math.max(0, road.halfWidth - .2 - u));
    this.aside = go(this.aside, mix(out, -side * K.aside[2], slide), slide > .05 ? 2.6 : 1.5);
    this.u = go(this.u, u, mix(5, 9, smooth(4, 14, v)));
    // (a jump rises through the picture; standing somewhere above or below the road, it stands there with him)
    const above = at.y - road.height(clamp(s, 0, road.length));
    this.above = go(this.above, rider.grounded || rider.down ? above : Math.max(this.above, above - 1.6), rider.grounded ? 9 : 5);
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
    const yaw = h + this.turn + j * (Math.sin(t * 37) + .6 * Math.sin(t * 61 + 1)), pitch = this.pitch + j * (Math.sin(t * 43 + 2) + .6 * Math.sin(t * 71));
    this.lens = go(this.lens, mix(K.lens[0], K.lens[1], smooth(K.lensAt[0], K.lensAt[1], v)), 2);
    this.roll = go(this.roll, -clamp((run?.ride.across ?? 0) / 15, -1, 1) * K.lean, 3);
    ahead.set(eye.x + Math.sin(yaw) * Math.cos(pitch) * 10, eye.y - Math.sin(pitch) * 10, eye.z - Math.cos(yaw) * Math.cos(pitch) * 10);

    // A FALL. From the road beside him, over its edge, going along with him and never far off.
    const falling = rider.down && !!run && (run.fall.active || this.fall > .02 && Math.abs(u) > road.halfWidth);
    this.fall = snap ? 0 : clamp(this.fall + (falling ? dt / .3 : -dt / .9));
    if (rider.bounds) rider.bounds.getCenter(this.body); else this.body.copy(at).y += .8;
    let lens = this.lens;
    if (this.fall > 0) {
      if (this.fall <= dt / .3 + 1e-6) { this.eye.copy(camera.position); this.drift.set(0, 0, 0); this.last.copy(this.body); }
      const step = Math.max(1e-4, dt), pull = 1 - Math.exp(-8 * dt);
      this.drift.x += ((this.body.x - this.last.x) / step - this.drift.x) * pull;
      this.drift.z += ((this.body.z - this.last.z) / step - this.drift.z) * pull;
      this.last.copy(this.body);
      const edge = road.halfWidth - .5, want = road.place(s - K.fallBack * .72, clamp(u * .55, -edge, edge), this.want) as THREE.Vector3;
      const dx = want.x - this.body.x, dz = want.z - this.body.z, far = Math.hypot(dx, dz), near = far > K.fallMost ? K.fallMost / far : 1;
      this.eye.x = ease(this.eye.x + this.drift.x * dt, this.body.x + dx * near, 2.8, dt);
      this.eye.z = ease(this.eye.z + this.drift.z * dt, this.body.z + dz * near, 2.8, dt);
      // High enough to see him over the edge of the road, wherever it now stands.
      road.locate(this.eye.x, this.eye.z, s, this.far);
      const floor = this.ground(this.eye.x, this.eye.z, Math.max(this.body.y, road.height(this.far.s)) + 5, cast) ?? this.body.y;
      const flat = Math.hypot(this.eye.x - this.body.x, this.eye.z - this.body.z), over = K.fallUp[0] + clamp((floor - this.body.y) * .5 + (flat - 3) * .3, 0, K.fallUp[1] - K.fallUp[0]);
      this.eye.y = ease(this.eye.y, floor + over, 5, dt);
      const w = smooth(0, 1, this.fall), off = this.eye.distanceTo(this.body);
      lens = mix(lens, clamp(THREE.MathUtils.radToDeg(2 * Math.atan(1.75 / Math.max(1, off))), K.fallLens[0], K.fallLens[1]), w);
      eye.lerp(this.eye, w); ahead.lerp(this.body, w);
    }
    camera.position.copy(eye); this.aim.copy(ahead);
    if (Math.abs(camera.fov - lens) > .005) { camera.fov = lens; camera.updateProjectionMatrix(); }
    camera.up.set(0, 1, 0); camera.lookAt(this.aim);
    if (Math.abs(this.roll) > 1e-4) camera.rotateZ(this.roll * (1 - this.fall));
  }
}
