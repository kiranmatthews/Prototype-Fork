import { MathUtils, Vector3, type Box3, type Object3D } from 'three';
import { crateTouchable, type Checkpoint, type Crate, type Level } from './level';
import { DEFAULT_SKATEBOARD_SETTINGS, type SkateboardSettingsValue } from './skateboard/settings';
import type { SkateCrateMotion } from './skateCrateMotion';

const { clamp, smoothstep } = MathUtils;
const BRACE = .145;

/** Where the lid is under the board, in the rider's frame. Positive fore
 * loads his leading foot. Positive across is the toe side in either stance. */
export function skateLidLoad(box: Box3, x: number, z: number, yaw: number, stance: number,
    descent: number, launch: number) {
  const dx = (box.min.x + box.max.x) * .5 - x, dz = (box.min.z + box.max.z) * .5 - z;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const half = .5 * Math.min(box.max.x - box.min.x, box.max.z - box.min.z);
  return {
    fore: clamp((-dx * s - dz * c) / half, -1, 1),
    across: stance * clamp((-dx * c + dz * s) / half, -1, 1),
    impact: smoothstep(descent, 7, 30),
    boost: smoothstep(launch, 13, 21),
  };
}
export type SkateLidLoad = ReturnType<typeof skateLidLoad> & {
  reach?: { x: number; z: number };
  /** How far into the rebound the second tap arrived. */
  tapAt?: number;
};

/** The stomp allowance extends beyond the plank. Find the least sideways
 * reach that puts a wheel on wood, favouring the lower truck on a tie. */
function lidSupport(box: Box3, s: SkateboardSettingsValue, world: (x: number, y: number, z: number) => Vector3, inset = .035) {
  let shortest = Infinity, low = Infinity, dx = 0, dz = 0;
  for (const axle of [s.frontTruckLocalZ, s.rearTruckLocalZ]) for (const side of [-1, 1]) {
    const w = world(s.wheelTrackHalfWidth * s.overallScale * side, s.wheelRadius * s.overallScale, axle * s.overallScale);
    const x = clamp(w.x, box.min.x + inset, box.max.x - inset) - w.x;
    const z = clamp(w.z, box.min.z + inset, box.max.z - inset) - w.z;
    const distance = x * x + z * z;
    if (distance > shortest || distance === shortest && w.y >= low) continue;
    shortest = distance;
    low = w.y;
    dx = x;
    dz = z;
  }
  return {dx, dz, low};
}

/** Spot the first lid crossed on the way down. This is only a wind-up.
 * No predicted landing can start a jump, take a crate or award a bounce. */
export function skateCrateApproach(level: Level, position: Vector3, vx: number, vy: number, vz: number,
    gravity: number, dt: number, yaw: number, stance: number, margin: number,
    settings: SkateboardSettingsValue = DEFAULT_SKATEBOARD_SETTINGS): SkateCrateMotion | null {
  const fall = -vy + .5 * gravity * dt;
  const reach = BRACE * (fall + .5 * gravity * BRACE);
  let first: Box3 | null = null, nearest = Infinity, until = BRACE, canBounce = false;
  const consider = (box: Box3, edge: number, eligible: boolean) => {
    const drop = position.y - box.max.y;
    // The pose is sampled both before collision and after the swept
    // crossing on its final step. Keep the brace through both reads.
    if (drop < vy * dt - .05 || drop > reach) return;
    const t = drop < 0 ? Math.max(-dt, drop / -vy) : 2 * drop / (Math.sqrt(fall * fall + 2 * gravity * drop) + fall);
    if (t > until) return;
    const x = position.x + vx * t, z = position.z + vz * t;
    if (x < box.min.x - edge || x > box.max.x + edge || z < box.min.z - edge || z > box.max.z + edge) return;
    const distance = (x - (box.min.x + box.max.x) * .5) ** 2 + (z - (box.min.z + box.max.z) * .5) ** 2;
    if (t === until && distance >= nearest) return;
    first = box;
    nearest = distance;
    until = t;
    canBounce = eligible;
  };
  for (const c of level.crates) {
    if (!crateTouchable(c)) continue;
    const hard = c.metal || c.metalBounce || c.bang || c.nitroBang || c.nitro || c.tnt;
    consider(c.box, hard ? 0 : margin, !c.metal && !c.bangUsed && !c.nitro);
  }
  if (!level.runMode) for (const cp of level.checkpoints) if (!cp.active) consider(cp.box, 0, true);
  if (!first || !canBounce) return null;
  const x = position.x + vx * until, z = position.z + vz * until;
  const c = Math.cos(yaw), s = Math.sin(yaw), point = new Vector3();
  const {dx, dz} = lidSupport(first, settings, (a, b, d) => point.set(x - c * a - s * d, b, z + s * a - c * d));
  const arrive = 1 - smoothstep(until, .01, BRACE);
  const rebound: SkateLidLoad = skateLidLoad(first, x, z, yaw, stance, fall + gravity * until, 14);
  if (dx || dz) rebound.reach = {x: arrive * dx, z: arrive * dz};
  return {kind: 'bounce', side: stance, t: -Math.max(0, until), duration: .5, rebound};
}

/** The collision impulse is immediate. For the picture, keep the loaded
 * wheels on the moving artwork through the first two ticks of compression.
 * Carry the resulting lag into the launch with a finite velocity match. */
export class SkateLidPress {
  private readonly start = new Vector3();
  private readonly point = new Vector3();
  private releasedAt = 0;
  private held = true;
  private releaseSpeed = 0;
  private readonly adjacent: Crate[];

  constructor(private readonly lid: Crate | Checkpoint, level: Level | null) {
    const box = lid.box.clone().expandByScalar(1);
    this.adjacent = level?.crates.filter(c => c !== lid && crateTouchable(c) &&
      Math.abs(c.box.max.y - lid.box.max.y) < .20 && c.box.intersectsBox(box)) ?? [];
  }

  draw(offset: Vector3, board: Object3D, t: number, speed: number): boolean {
    const pose = board.userData.cratePose?.kind;
    if (t === 0 && pose !== 'bounce') return false;
    const {box, art} = this.lid;
    const intact = 'alive' in this.lid && this.lid.alive;
    const hold = Math.min(intact ? .042 : .023, .69 / Math.max(1, speed));
    if (this.held && t <= hold && (pose === 'bounce' || pose === 'jump')) {
      // The pulse moves the top face while the bottom stays fixed. Measure
      // it after Level.update, with the real final deck after pose blending.
      const top = intact && art ? box.min.y + art.root.scale.y : box.max.y;
      const s: SkateboardSettingsValue = board.userData.settings ?? DEFAULT_SKATEBOARD_SETTINGS;
      board.updateWorldMatrix(true, false);
      const bank = board.matrixWorld.elements[1];
      const radius = s.overallScale *
        (s.wheelRadius * Math.sqrt(Math.max(0, 1 - bank * bank)) + s.wheelWidth * .5 * Math.abs(bank));
      const {dx, dz, low} = lidSupport(box, s, (x, y, z) => this.point.set(x, y, z).applyMatrix4(board.matrixWorld));
      // A fast board can already be past the far edge. Let it go instead
      // of dragging the rider back for the remainder of the press.
      if (t === 0 || Math.hypot(dx - offset.x, dz - offset.z) < .095) {
        offset.set(dx, top + radius + .003 - low, dz);
        // Straddling a seam, the unloaded truck can still be on solid
        // wood while the struck lid dips away beneath the other foot.
        for (const c of this.adjacent) {
          if (!crateTouchable(c)) continue;
          const other = lidSupport(c.box, s, (x, y, z) =>
            this.point.set(x, y, z).applyMatrix4(board.matrixWorld).add(offset), 0);
          if (other.dx || other.dz) continue;
          const surface = c.art ? c.box.min.y + c.art.root.scale.y : c.box.max.y;
          offset.y += Math.max(0, surface + radius + .003 - other.low);
        }
        this.start.copy(offset);
        this.releasedAt = t;
        return true;
      }
    }
    // A second tap on the very first rising tick already replaced the
    // original impulse. Match the velocity that actually left the wood.
    if (this.held) this.releaseSpeed = clamp(speed, 0, 22);
    this.held = false;
    const elapsed = t - this.releasedAt, left = Math.max(0, 1 - elapsed / .215);
    offset.copy(this.start).multiplyScalar(left * left * (3 - 2 * left));
    offset.y -= this.releaseSpeed * elapsed * left ** 3;
    return left > 0;
  }
}

function armRay(elevation: number, sweep: number) {
  const reach = Math.cos(elevation);
  return {out: reach * Math.cos(sweep), toe: reach * Math.sin(sweep), up: Math.sin(elevation)};
}

/** Angles are in radians. The hips, chest, deck and hands arrive at
 * different times. The second tap banks through the first spring, then
 * drives the leading arm and knee high above the rising nose. */
export function sampleSkateRebound(m: SkateCrateMotion) {
  const jump = m.kind === 'jump', t = m.t;
  const ease = (a: number, b: number) => smoothstep(t, a, b);
  const beat = (a: number, b: number, c: number, d: number) => ease(a, b) * (1 - ease(c, d));
  const {fore, across, impact, boost} = m.rebound ?? {fore: 0, across: 0, impact: .5, boost: 0};
  const weight = (jump ? 1 : ease(-BRACE, -.06)) * (1 - ease(m.duration - .15, m.duration));
  const spot = jump ? 0 : 1 - ease(-.018, .064);
  const fresh = jump ? 1 - smoothstep(m.rebound?.tapAt ?? 1, .035, .14) : 0;
  const plant = jump ? fresh * (1 - ease(-.005, .087)) : 1 - ease(.017, .115);
  const press = jump ? beat(-.05, .079, .081, .17) : beat(-.061, .041, .042, .168);
  const drive = jump ? beat(.068, .185, .194, .302) : beat(.041, .168, .177, .34);
  const kick = jump ? beat(.058, .182, .205, .338) : beat(.03, .165, .182, .342);
  const tuck = jump ? beat(.184, .307, .314, .451) : beat(.18, .364, m.duration - .107, m.duration + .075);
  const chest = jump ? beat(.073, .19, .203, .321) : beat(.053, .18, .19, .36);
  const lead = jump ? beat(.05, .19, .205, .348) : beat(.039, .188, .202, .375);
  const follow = jump ? beat(.081, .217, .223, .367) : beat(.06, .207, .223, .40);
  const trail = jump ? beat(.184, .315, .33, .455) : beat(.195, .352, .37, .56);
  // A tap while the wheels still touch uses the existing bend. A later
  // one draws the knees and glove back in for a distinct second push.
  const scoop = jump ? (1 - fresh) * (1 - ease(.071, .181)) : 0;
  const strength = jump ? 1.12 : .95 + .19 * boost;
  const load = jump ? .58 * press + fresh * (1 - .58 * press) * (1 - ease(.02, .106))
    : press * (.82 + .25 * impact);
  const aim = fore * spot;
  // When only the toe or heel wheels fit, weight that edge through the
  // dip. The shoulder and pelvis move over the same line of support.
  const edge = across * smoothstep(Math.abs(across), .56, .96) *
    (jump ? fresh * (1 - ease(0, .106)) : beat(-.024, .037, .041, .142));
  return {
    kind: m.kind, weight, side: m.side,
    knee: .93 + 1.08 * load - .35 * drive + (jump ? .99 : .83) * tuck,
    splay: .29 * load + .12 * kick + .29 * tuck,
    hip: .12 * aim - .105 * drive + .078 * tuck,
    nose: -.15 * fore * plant + (jump ? .115 * press + .65 * kick : .394 * strength * kick) - .115 * tuck,
    lift: (jump ? .24 : .184) * tuck + (jump ? .09 * press : 0),
    lean: .19 * aim + .31 * load - (jump ? .28 : .18) * chest + .22 * tuck,
    fold: .57 * load - .14 * chest + .34 * tuck + .095 * across * spot + .08 * edge,
    twist: .36 * load + (jump ? .41 : -.34) * (chest - tuck) - .18 * across * spot,
    stretch: -1.11 * load + strength * chest - .54 * tuck,
    front: -.18 - .29 * load + (jump ? 1.55 : 1.10) * follow - .29 * tuck,
    back: -.24 + .49 * load - .40 * drive + 1.02 * trail,
    reach: 1,
    rebound: {
      bank: -.13 * across * plant - .30 * edge + (.085 - .075 * across) * kick - .11 * tuck,
      yaw: -.08 * load + (jump ? .17 : .105) * kick - .10 * tuck,
      hipAcross: .085 * across * spot + .085 * edge - .052 * load + .025 * tuck,
      look: .35 * spot + .15 * load + .12 * drive + .21 * tuck,
      reach: m.rebound?.reach,
      legs: -load + 1.13 * drive - .49 * tuck,
      frontFoot: .037 * load + .088 * kick + .02 * tuck,
      backFoot: .052 * load + .056 * drive + .058 * tuck,
      // Reach down past the high knee, then let the forearm and palm
      // follow the shoulder. The other elbow folds by the ribcage before
      // opening as the board levels out.
      leading: {
        upper: armRay(-.63 + .24 * spot - .60 * load + .35 * scoop + (jump ? 1.29 : .97) * lead - .42 * tuck,
          .08 - .34 * load),
        lower: armRay(-.23 + .29 * spot - .93 * load + .75 * scoop + (jump ? 1.53 : 1.15) * follow - .19 * tuck,
          .72 + .42 * load + .22 * scoop - .31 * lead + .44 * tuck),
        wrist: .24 * load + 1.22 * (lead - follow) - .22 * tuck,
      },
      trailing: {
        upper: armRay(-.69 + .46 * spot + .70 * load - (jump ? .06 : .66) * drive + .68 * trail,
          -.03 - .45 * load - .41 * drive),
        lower: armRay(-.15 + .33 * spot + .44 * load + (jump ? -.44 : .46) * chest + .62 * trail,
          .57 - .52 * load + (jump ? -.69 : 1.05) * lead),
        wrist: -.25 * load - .36 * (chest - trail),
      },
    },
  };
}
