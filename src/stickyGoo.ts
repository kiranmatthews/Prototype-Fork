import * as THREE from 'three';

/**
 * STICKY GOO. A floor that holds what stands on it: `tex: 'goo'` with a
 * `groundSpeedLimit` (level.ts marks such a surface `sticky`). Nothing here
 * changes how he moves; the limit does that. This is what it looks like.
 *
 *  - GooStrands: wherever something of his that is stuck to the floor comes
 *    away from it (a shoe lifted, a wheel or a hand dragged on), a strand of
 *    goo stretches from where it stuck, thins as it goes, lets go, and springs
 *    back into the floor.
 *  - StickyStruggle: the stick and slip of a body that is dragged over it (a
 *    crawl). The walk's own struggle is in its clip (animation/stickyWalk.ts).
 *  - MudSpin and GooFlicks: a board in it. Its wheels spin in the stuff without
 *    getting anywhere, flinging gobs of it up behind them, until they bite and
 *    he is let go; and round again.
 */

export const GOO_COLOUR = 0xff4fa8;

/** A strand lets go at this length, in metres... */
const SNAP_LENGTH = 0.46;
/** ...and takes this long to spring back into the floor. */
const RECOIL_SECONDS = 0.20;
/** A point that is dragged along the floor without leaving it lays a strand once it has gone this far. */
const DRAG_START = 0.05;
const STRANDS_EACH = 3;

/** One place on him that the floor can hold: a sole, a palm, a truck. */
export interface GooContact {
  /** Where it is, in the world. */
  point: THREE.Vector3;
  /** It is on the floor (as opposed to lifted over it). */
  down: boolean;
  /** The floor under it is goo. */
  sticky: boolean;
  /** How wide it is: the strands leave from across it. */
  width: number;
  /** The height of the floor under it. */
  floor: number;
}

interface Held {
  anchored: boolean;
  anchor: THREE.Vector3;
  /** Seconds since it let go, or -1. */
  recoil: number;
  /** Where its end was, and how long it was, when it let go. */
  from: THREE.Vector3;
  strands: THREE.Mesh[];
  pool: THREE.Mesh;
  length: number;
  /** It was on the floor last step. */
  down: boolean;
}

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _side = new THREE.Vector3(), _q = new THREE.Quaternion();

function strandGeometry(): THREE.BufferGeometry {
  // One metre tall, standing on the floor: fat where it leaves the floor, a thread in the middle, a foot where it holds on.
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const y = i / 14, waist = 0.36 + 0.64 * Math.pow(Math.abs(2 * y - 1.1) / 1.1, 1.7);
    profile.push(new THREE.Vector2(Math.max(0.0015, 0.5 * waist * (y < 0.06 ? 1.5 - y * 8 : 1)), y));
  }
  const geometry = new THREE.LatheGeometry(profile, 7);
  geometry.userData.shared = true;
  return geometry;
}

export class GooStrands {
  readonly group = new THREE.Group();
  /** For tests and diagnostics: strands drawn this frame, and how many have let go so far. */
  readonly diagnostics = { drawn: 0, snapped: 0, longest: 0 };
  private readonly strand = strandGeometry();
  private readonly blob = new THREE.SphereGeometry(1, 10, 6);
  // (drawn a shade paler and brighter than the floor it comes off, so that a strand reads against the goo behind it)
  private readonly goo = new THREE.MeshPhongMaterial({ color: 0xffa3d6, specular: 0xffffff, shininess: 110, emissive: GOO_COLOUR, emissiveIntensity: 0.38 });
  private readonly held: Held[] = [];

  constructor(parent: THREE.Object3D) {
    this.group.name = 'Goo strands';
    this.group.userData.visualOnly = true;
    this.blob.userData.shared = true;
    this.goo.userData.shared = true;
    parent.add(this.group);
  }

  private make(): Held {
    const strands = Array.from({ length: STRANDS_EACH }, () => {
      const mesh = new THREE.Mesh(this.strand, this.goo);
      mesh.visible = false; mesh.castShadow = false; mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
    const pool = new THREE.Mesh(this.blob, this.goo);
    pool.visible = false;
    this.group.add(pool);
    return { anchored: false, anchor: new THREE.Vector3(), recoil: -1, from: new THREE.Vector3(), strands, pool, length: 0, down: false };
  }

  /** Draw one strand from the floor at `foot` to `tip`. */
  private draw(mesh: THREE.Mesh, foot: THREE.Vector3, tip: THREE.Vector3, thick: number): void {
    const length = _d.subVectors(tip, foot).length();
    if (length < 0.012) { mesh.visible = false; return; }
    mesh.visible = true;
    mesh.position.copy(foot);
    mesh.quaternion.copy(_q.setFromUnitVectors(UP, _d.multiplyScalar(1 / length)));
    // It thins as it is drawn out, but stays a rope of the stuff and not a thread: this is seen from a long way off.
    const girth = thick / Math.sqrt(1 + length / 0.3);
    mesh.scale.set(girth, length, girth);
    this.diagnostics.drawn++;
  }

  update(dt: number, contacts: readonly GooContact[]): void {
    while (this.held.length < contacts.length) this.held.push(this.make());
    this.diagnostics.drawn = 0;
    for (const [i, held] of this.held.entries()) {
      const contact = contacts[i];
      const letGo = (): void => { if (!held.anchored) return; held.anchored = false; held.recoil = 0; if (contact) held.from.copy(contact.point); this.diagnostics.snapped++; };
      if (!contact) { letGo(); }
      else if (contact.down && contact.sticky) {
        _a.set(contact.point.x, contact.floor, contact.point.z);
        if (!held.anchored) { held.anchored = true; held.anchor.copy(_a); held.recoil = -1; }
        // Dragged on until it lets go, or lifted and set down somewhere else: the old strand goes, and what is
        // under it now takes hold.
        else if (_a.distanceTo(held.anchor) > (held.down ? SNAP_LENGTH : 0.06)) { letGo(); held.anchored = true; held.anchor.copy(_a); }
      } else if (held.anchored && (!contact.sticky && contact.down || contact.point.distanceTo(held.anchor) > SNAP_LENGTH)) letGo();

      held.down = contact?.down === true;
      const width = contact?.width ?? 0.1;
      if (held.anchored && contact) {
        const length = contact.point.distanceTo(held.anchor);
        held.length = length;
        this.diagnostics.longest = Math.max(this.diagnostics.longest, length);
        const drawn = length > (contact.down ? DRAG_START : 0.02);
        // Across the thing that is stuck, at right angles to the way it has come away.
        _side.subVectors(contact.point, held.anchor).cross(UP);
        if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0); _side.normalize();
        for (const [k, mesh] of held.strands.entries()) {
          if (!drawn) { mesh.visible = false; continue; }
          const across = (k - (STRANDS_EACH - 1) / 2) * width * 0.42;
          _a.copy(held.anchor).addScaledVector(_side, across * 1.3);
          _b.copy(contact.point).addScaledVector(_side, across);
          this.draw(mesh, _a, _b, width * (k === 1 ? 1.5 : 0.9));
        }
        held.pool.visible = drawn;
        if (drawn) { const r = width * (1.1 + 0.4 * Math.min(1, length / SNAP_LENGTH)); held.pool.position.copy(held.anchor); held.pool.scale.set(r, 0.02 + 0.05 * Math.min(1, length / 0.2), r); }
      } else if (held.recoil >= 0) {
        // Let go: it whips back into the floor, a little past flat, and is gone.
        held.recoil += Math.max(0, dt);
        const k = Math.min(1, held.recoil / RECOIL_SECONDS), left = (1 - k) * (1 - k) * Math.cos(k * 7);
        for (const [n, mesh] of held.strands.entries()) {
          if (k >= 1 || left <= 0.02) { mesh.visible = false; continue; }
          _b.copy(held.anchor).lerp(held.from, Math.max(0, left));
          this.draw(mesh, held.anchor, _b, width * (n === 1 ? 1.6 : 1.0));
        }
        const r = width * (1.4 + 0.5 * Math.sin(k * Math.PI));
        held.pool.visible = k < 1; held.pool.position.copy(held.anchor); held.pool.scale.set(r, 0.07 * (1 - k) + 0.008, r);
        if (k >= 1) held.recoil = -1;
      } else { for (const mesh of held.strands) mesh.visible = false; held.pool.visible = false; }
    }
  }

  /** Nothing is held any more (a respawn, a level change): no strand is left stretched across the course. */
  clear(): void {
    for (const held of this.held) { held.anchored = false; held.recoil = -1; held.pool.visible = false; for (const mesh of held.strands) mesh.visible = false; }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.strand.dispose(); this.blob.dispose(); this.goo.dispose();
    this.held.length = 0;
  }
}

/** What the stick and slip does to a body just now. */
export interface StruggleSample {
  /** Metres he is drawn back of where he is, along his way (never forward of it). */
  lag: number;
  /** Radians the chest is thrown on (positive: forward). */
  pitch: number;
  /** The torso's length, as a share of its own: short as he is held, long as he comes free. */
  torso: number;
  /** 0..1: how hard he is being held just now. */
  strain: number;
}

/**
 * Stick and slip. Every `stride` metres something of his sticks: he is held back while the floor still has it
 * (up to `hold` metres), and it lets go. The release is a spring's: he comes forward past his place and
 * settles. Fed the distance he has really gone, so it keeps time with his speed and stops when he does.
 */
export class StickyStruggle {
  private travelled = 0;
  private lag = 0;
  private lagV = 0;
  private chest = 0;
  private chestV = 0;
  private weight = 0;
  private readonly sample: StruggleSample = { lag: 0, pitch: 0, torso: 1, strain: 0 };

  reset(): void { this.travelled = this.lag = this.lagV = this.chest = this.chestV = this.weight = 0; }

  step(dt: number, active: boolean, metres: number, stride = 0.5, hold = 0.045): StruggleSample {
    const d = Math.max(0, Math.min(0.05, dt));
    this.weight += ((active ? 1 : 0) - this.weight) * Math.min(1, 9 * d);
    if (active) this.travelled += Math.abs(metres);
    const phase = (this.travelled / stride) % 1;
    // Held for the first 62 % of each stride, more and more; then let go.
    const held = phase < 0.62 ? phase / 0.62 : 0, want = active ? -hold * held * held : 0;
    const stiff = phase < 0.62 ? 260 : 150, damp = phase < 0.62 ? 30 : 11;
    this.lagV += ((want - this.lag) * stiff - this.lagV * damp) * d;
    this.lag = Math.min(0.02, this.lag + this.lagV * d);
    // The chest goes with what the body does a moment later, and overshoots.
    this.chestV += ((-this.lag * 3.2 - this.chest) * 120 - this.chestV * 9) * d;
    this.chest += this.chestV * d;
    const s = this.sample, w = this.weight;
    s.lag = Math.min(0, this.lag) * w;
    s.pitch = THREE.MathUtils.clamp(this.chest + this.lagV * 0.09, -0.16, 0.22) * w;
    s.strain = held * w;
    s.torso = 1 + THREE.MathUtils.clamp(this.lagV * 0.05 - held * 0.03, -0.05, 0.06) * w;
    if (!active && w < 0.002) this.reset();
    return s;
  }
}

const smoothstep = (t: number): number => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

/** What wheels spinning in goo are doing to a board and its rider just now. */
export interface MudSample {
  /** Metres he is drawn back of where he is, along his way (never forward of it). */
  lag: number;
  /** Radians the chest is thrown on (positive: forward). */
  pitch: number;
  /** The torso's length, as a share of its own: short as he crouches into the spin, long as it lets him go. */
  torso: number;
  /** Radians the deck's tail is out to one side (it goes the other way each time round). */
  slew: number;
  /** Radians the deck's nose is up, as its tail digs in. */
  nose: number;
  /** 0..1: how hard the wheels are spinning without getting anywhere. */
  rev: number;
  /** 0..1: they are biting just now. */
  kick: number;
}

/**
 * WHEELS SPINNING IN MUD. Round and round, a metre or so at a time: the wheels spin up and get nowhere (he is
 * held back, the tail slews out, the nose comes up, he crouches into it, and muck goes up behind); then they
 * bite, and he is let go: he comes forward past his place, the tail wags back through straight, the chest is
 * thrown on, and it starts again with the tail going the other way. Fed the distance he has really gone, so it
 * keeps time with his speed and stops when he does. Drawn, not simulated: his pace is the floor's limit throughout.
 */
export class MudSpin {
  private travelled = 0;
  private weight = 0;
  private side = 1;
  private was = 0;
  private lag = 0;
  private lagV = 0;
  private chest = 0;
  private chestV = 0;
  private slew = 0;
  private slewV = 0;
  private readonly sample: MudSample = { lag: 0, pitch: 0, torso: 1, slew: 0, nose: 0, rev: 0, kick: 0 };

  reset(): void { this.travelled = this.lag = this.lagV = this.chest = this.chestV = this.slew = this.slewV = this.weight = this.was = 0; this.side = 1; }

  step(dt: number, active: boolean, metres: number, stride = 0.95, hold = 0.075): MudSample {
    const d = Math.max(0, Math.min(0.05, dt));
    this.weight += ((active ? 1 : 0) - this.weight) * Math.min(1, 9 * d);
    if (active) this.travelled += Math.abs(metres);
    const phase = (this.travelled / stride) % 1;
    if (phase < this.was) this.side = -this.side;
    this.was = phase;
    const spinning = phase < 0.62;
    const rev = spinning ? smoothstep((phase - 0.03) / 0.45) : 1 - smoothstep((phase - 0.62) / 0.1);
    const bite = phase >= 0.62 && phase < 0.80 ? Math.sin(Math.PI * (phase - 0.62) / 0.18) : 0;
    const want = active ? -hold * rev * Math.sqrt(rev) : 0;
    this.lagV += ((want - this.lag) * (spinning ? 260 : 150) - this.lagV * (spinning ? 30 : 10)) * d;
    this.lag = Math.min(0.03, this.lag + this.lagV * d);
    // (the tail: out while they spin, and wagged back past straight as they bite)
    this.slewV += (((active ? this.side * 0.13 * rev : 0) - this.slew) * 120 - this.slewV * (spinning ? 16 : 7)) * d;
    this.slew += this.slewV * d;
    // (the chest: leant into the spin, and thrown on a moment after the body is)
    this.chestV += ((-this.lag * 3.2 + (active ? 0.2 * rev : 0) - this.chest) * 120 - this.chestV * 9) * d;
    this.chest += this.chestV * d;
    const s = this.sample, w = this.weight;
    s.lag = Math.min(0, this.lag) * w;
    s.pitch = THREE.MathUtils.clamp(this.chest + this.lagV * 0.09, -0.18, 0.42) * w;
    s.torso = 1 + THREE.MathUtils.clamp(this.lagV * 0.05 - rev * 0.05, -0.06, 0.06) * w;
    s.slew = this.slew * w;
    s.nose = (0.05 * rev - 0.035 * bite) * w;
    s.rev = rev * w;
    s.kick = bite * w;
    if (!active && w < 0.002) this.reset();
    return s;
  }
}

interface Gob {
  live: boolean;
  /** In the air; or down, and sinking back into the floor. */
  flying: boolean;
  at: THREE.Vector3;
  going: THREE.Vector3;
  size: number;
  floor: number;
  age: number;
}

const GOB_GRAVITY = 21;
const SPLAT_SECONDS = 0.55;
const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _dir = new THREE.Vector3();
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * GOBS OF GOO, flung off something that is spinning in it. Each flies as a thrown thing does, drawn out along
 * its way, lands as a splat, and the splat sinks back into the floor. One instanced mesh; nothing here is
 * collision, and nothing here feeds the game.
 */
export class GooFlicks {
  readonly group = new THREE.Group();
  /** For tests and diagnostics: gobs flung so far, in the air now, and splats lying now. */
  readonly diagnostics = { flung: 0, flying: 0, lying: 0 };
  private readonly mesh: THREE.InstancedMesh;
  private readonly gobs: Gob[];
  private next = 0;

  constructor(parent: THREE.Object3D, count = 160) {
    this.group.name = 'Goo flicks';
    this.group.userData.visualOnly = true;
    const blob = new THREE.SphereGeometry(1, 8, 6);
    const goo = new THREE.MeshPhongMaterial({ color: 0xffa3d6, specular: 0xffffff, shininess: 110, emissive: GOO_COLOUR, emissiveIntensity: 0.38 });
    this.mesh = new THREE.InstancedMesh(blob, goo, count);
    this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    this.mesh.userData.visualOnly = true;
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, NOTHING);
    this.gobs = Array.from({ length: count }, () => ({ live: false, flying: false, at: new THREE.Vector3(), going: new THREE.Vector3(), size: 0.05, floor: 0, age: 0 }));
    this.group.add(this.mesh);
    parent.add(this.group);
  }

  /** Throw one from `from` at `going` (metres a second); it comes down at the height `floor`. */
  fling(from: THREE.Vector3, going: THREE.Vector3, size: number, floor: number): void {
    const gob = this.gobs[this.next];
    this.next = (this.next + 1) % this.gobs.length;
    gob.live = gob.flying = true; gob.age = 0; gob.size = size; gob.floor = floor;
    gob.at.copy(from); gob.going.copy(going);
    this.diagnostics.flung++;
  }

  update(dt: number): void {
    const d = Math.max(0, Math.min(0.05, dt));
    let flying = 0, lying = 0;
    for (const [i, gob] of this.gobs.entries()) {
      if (!gob.live) continue;
      gob.age += d;
      if (gob.flying) {
        gob.going.y -= GOB_GRAVITY * d;
        gob.at.addScaledVector(gob.going, d);
        if (gob.at.y <= gob.floor + gob.size * 0.4 && gob.going.y < 0) { gob.flying = false; gob.age = 0; gob.at.y = gob.floor; }
      }
      if (gob.flying) {
        flying++;
        // (drawn out along its way: a streak while it is fast, a ball at the top of its throw)
        const speed = gob.going.length();
        _q.setFromUnitVectors(UP, _dir.copy(gob.going).multiplyScalar(1 / Math.max(1e-4, speed)));
        const long = 1 + Math.min(2.2, speed * 0.16), thin = 1 / Math.sqrt(long);
        this.mesh.setMatrixAt(i, _m.compose(gob.at, _q, _s.set(gob.size * thin, gob.size * long, gob.size * thin)));
      } else {
        const k = gob.age / SPLAT_SECONDS;
        if (k >= 1) { gob.live = false; this.mesh.setMatrixAt(i, NOTHING); continue; }
        lying++;
        // (it spreads as it lands, and is taken back into the floor)
        const wide = gob.size * (1.3 + 1.2 * Math.min(1, k * 5)) * (1 - 0.35 * k), thick = gob.size * 0.5 * (1 - k);
        this.mesh.setMatrixAt(i, _m.compose(_p.set(gob.at.x, gob.floor + thick * 0.5, gob.at.z), _q.identity(), _s.set(wide, Math.max(0.004, thick), wide)));
      }
    }
    this.diagnostics.flying = flying; this.diagnostics.lying = lying;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    for (const [i, gob] of this.gobs.entries()) { gob.live = false; this.mesh.setMatrixAt(i, NOTHING); }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.diagnostics.flying = this.diagnostics.lying = 0;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose();
  }
}

/**
 * GOO ON THE WHEELS. While a board is in goo its wheels are coated with it, and the coat goes round with them:
 * fast while they spin without getting anywhere, so that the spinning can be seen (a wheel is one colour all
 * round, and turning it shows nothing). It wears off over a few seconds once he is out of it. One instanced
 * mesh hung beside the wheels, so it goes wherever the drawn wheels go; nothing here is collision, and the
 * deck's grounding does not measure it (`boardGroundingIgnore`).
 */
export class MudWheels {
  private mesh: THREE.InstancedMesh | null = null;
  private host: THREE.Object3D | null = null;
  private wheels: THREE.Mesh[] = [];
  private turn = 0;
  private coat = 0;
  private readonly blobs = Array.from({ length: 7 }, (_, i) => ({ angle: (i + Math.random() * 0.6) * Math.PI * 2 / 7, across: (Math.random() - 0.5) * 0.8, size: 0.75 + 0.5 * Math.random() }));
  private static readonly M = new THREE.Matrix4();
  private static readonly B = new THREE.Matrix4();
  private static readonly Q = new THREE.Quaternion();
  private static readonly P = new THREE.Vector3();
  private static readonly S = new THREE.Vector3();
  private static readonly AXLE = new THREE.Vector3(0, 1, 0);

  /** How thick the coat is just now (0..1). */
  get thickness(): number { return this.coat; }

  /** The drawn wheels' places in the world, as of the last update (none if there is no board). */
  wheelPoints(out: THREE.Vector3[]): number {
    for (const [i, wheel] of this.wheels.entries()) (out[i] ??= new THREE.Vector3()).setFromMatrixPosition(wheel.matrixWorld);
    return this.wheels.length;
  }

  private find(board: THREE.Object3D): void {
    const wheels: THREE.Mesh[] = [];
    board.traverse(node => { if (node instanceof THREE.Mesh && /^Wheel_/.test(node.name)) wheels.push(node); });
    const host = wheels[0]?.parent ?? null;
    if (this.mesh && this.host !== host) { this.mesh.removeFromParent(); }
    this.wheels = host ? wheels.filter(wheel => wheel.parent === host) : [];
    this.host = host;
    if (!host) return;
    if (!this.mesh) {
      const goo = new THREE.MeshPhongMaterial({ color: 0xff7cc0, specular: 0xffffff, shininess: 110, emissive: GOO_COLOUR, emissiveIntensity: 0.3 });
      this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), goo, 4 * this.blobs.length);
      this.mesh.name = 'Goo on the wheels';
      this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = false;
      this.mesh.userData.visualOnly = true; this.mesh.userData.boardGroundingIgnore = true;
      // (it is the live board's: a copy of the board, thrown or parked, is made without it. See riderOnlyParts)
      this.mesh.userData.riderOnly = true;
    }
    if (this.mesh.parent !== host) host.add(this.mesh);
  }

  /** `spin`: how fast the wheels are turning, radians a second. */
  update(dt: number, board: THREE.Object3D | null, inGoo: boolean, spin: number): void {
    const d = Math.max(0, Math.min(0.05, dt));
    this.coat = inGoo ? Math.min(1, this.coat + d / 0.35) : Math.max(0, this.coat - d / 2.5);
    if (!board || this.coat <= 0 && !this.mesh?.visible) { if (this.mesh) this.mesh.visible = false; return; }
    if (!this.host || this.wheels.some(wheel => wheel.parent !== this.host) || !this.wheels.length) this.find(board);
    const mesh = this.mesh;
    if (!mesh || !this.wheels.length) return;
    mesh.visible = this.coat > 0.01;
    if (!mesh.visible) return;
    this.turn = (this.turn + spin * d) % (Math.PI * 2);
    let n = 0;
    for (const wheel of this.wheels) {
      const shape = (wheel.geometry as THREE.CylinderGeometry).parameters ?? { radiusTop: 0.071, height: 0.1 };
      const radius = shape.radiusTop ?? 0.071, width = shape.height ?? 0.1;
      wheel.updateMatrix();
      for (const blob of this.blobs) {
        // On the tread, about the wheel's own axle (its local Y), flattened against it, and as thick as the coat is.
        const a = blob.angle + this.turn, size = radius * 0.42 * blob.size * this.coat;
        MudWheels.Q.setFromAxisAngle(MudWheels.AXLE, -a);
        MudWheels.P.set(Math.cos(a) * radius, blob.across * width * 0.5, Math.sin(a) * radius);
        MudWheels.B.compose(MudWheels.P, MudWheels.Q, MudWheels.S.set(size * 0.55, size * 1.1, size * 1.25));
        mesh.setMatrixAt(n++, MudWheels.M.multiplyMatrices(wheel.matrix, MudWheels.B));
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void { this.coat = 0; if (this.mesh) this.mesh.visible = false; }

  dispose(): void {
    if (!this.mesh) return;
    this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); this.mesh = null;
  }
}
