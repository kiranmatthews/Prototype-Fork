// Metres, seconds, Y up. The host supplies the moving gameplay root and
// collision samples. This module has no renderer, rig or game dependencies.
export type FallDirection = 'forward' | 'back' | 'side' | 'air';
export type BailPhysics = 'active' | 'classic';
export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export const BODY_PARTS = [
  'pelvis',
  'head',
  'right shoulder',
  'right elbow',
  'right hand',
  'left shoulder',
  'left elbow',
  'left hand',
  'right hip',
  'right knee',
  'right foot',
  'left hip',
  'left knee',
  'left foot',
  'pelvis front',
] as const;
const count = BODY_PARTS.length;
const radius = [
  0.15, 0.265, 0.11, 0.074, 0.073, 0.11, 0.074, 0.073, 0.11, 0.087, 0.035, 0.11, 0.087, 0.035, 0.055,
];
const mobility = [0.46, 0.7, 0.7, 1.2, 1.6, 0.7, 1.2, 1.6, 0.52, 0.95, 1.25, 0.52, 0.95, 1.25, 0.55];
// A small pelvis cage supplies twist; the ribs can turn against it. The
// last four spans bound elbow/knee extension and prevent complete folding.
const spans = [
  [8, 11],
  [8, 14],
  [11, 14],
  [0, 8],
  [0, 11],
  [0, 14],
  [2, 5],
  [0, 2],
  [0, 5],
  [8, 2],
  [11, 5],
  [8, 5],
  [11, 2],
  [14, 2],
  [14, 5],
  [1, 2],
  [1, 5],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [8, 9],
  [9, 10],
  [11, 12],
  [12, 13],
  [2, 4],
  [5, 7],
  [8, 10],
  [11, 13],
] as const;
const lastChain = spans.length - 4;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export interface ContactPlane {
  x: number;
  y: number;
  z: number;
  offset: number;
}
export interface RagdollSurfaces {
  // Fill a unit normal and its dot product with a point on the surface.
  ground(x: number, y: number, z: number, plane: ContactPlane): boolean;
  obstacle(x: number, y: number, z: number, radius: number, plane: ContactPlane): boolean;
}

export class SkaterRagdoll {
  readonly points = new Float64Array(count * 3);
  readonly pressure = new Float64Array(count);
  // First touch of each part in seconds. Feet supporting the rider at release
  // enter the ledger only after unloading or receiving an actual landing.
  readonly contactTimes = new Float64Array(count);
  readonly contactOrder: number[] = [];
  readonly radii = new Float64Array(count);
  age = 0;
  loadedTime = 0;
  activity = 1;
  speed = 0;
  private readonly velocity = new Float64Array(count * 3);
  private readonly prior = new Float64Array(count * 3);
  private readonly rest = new Float64Array(count * 3);
  private readonly bend = new Float64Array(12);
  private readonly support = new Float64Array(count * 4);
  private readonly obstacle = new Float64Array(count * 4);
  private readonly contact = new Uint8Array(count);
  private readonly released = new Uint8Array(count);
  private readonly length = new Float64Array(spans.length);
  private readonly maxLength = new Float64Array(spans.length);
  private readonly axes = new Float64Array(9);
  private readonly plane: ContactPlane = { x: 0, y: 0, z: 0, offset: 0 };
  private rootX = 0;
  private rootY = 0;
  private rootZ = 0;
  private massHeight = 0;
  private centerX = 0;
  private centerZ = 0;
  private dirX = 0;
  private dirZ = 0;
  private leadHand = 4;
  private kind: FallDirection = 'air';
  private scale = 1;

  // Columns of the pelvis frame in world space. The anterior landmark keeps
  // the frame defined when the chest folds over the hips.
  basis(out: Float64Array): void {
    const p = this.points;
    let x = p[33] - p[24],
      y = p[34] - p[25],
      z = p[35] - p[26];
    const width = Math.hypot(x, y, z) || 1;
    x /= width;
    y /= width;
    z /= width;
    const a = p[42] - (p[33] + p[24]) * 0.5,
      b = p[43] - (p[34] + p[25]) * 0.5,
      c = p[44] - (p[35] + p[26]) * 0.5;
    let ux = b * z - c * y,
      uy = c * x - a * z,
      uz = a * y - b * x;
    const height = Math.hypot(ux, uy, uz) || 1;
    ux /= height;
    uy /= height;
    uz /= height;
    out[0] = x;
    out[1] = y;
    out[2] = z;
    out[3] = ux;
    out[4] = uy;
    out[5] = uz;
    out[6] = y * uz - z * uy;
    out[7] = z * ux - x * uz;
    out[8] = x * uy - y * ux;
  }

  begin(
    pose: Float64Array,
    root: Point3,
    spin: Point3,
    kind: FallDirection,
    fallX: number,
    fallZ: number,
  ): void {
    this.points.set(pose);
    this.rootX = root.x;
    this.rootY = root.y;
    this.rootZ = root.z;
    this.centerX = pose[0] - root.x;
    this.centerZ = pose[2] - root.z;
    this.kind = kind;
    const travel = Math.hypot(fallX, fallZ) || 1;
    this.dirX = fallX / travel;
    this.dirZ = fallZ / travel;
    this.leadHand = (pose[6] - pose[15]) * this.dirX + (pose[8] - pose[17]) * this.dirZ >= 0 ? 4 : 7;
    this.age = this.loadedTime = this.speed = 0;
    this.released.fill(0);
    this.contactOrder.length = 0;
    this.contactTimes.fill(-1);
    this.contact.fill(0);
    this.pressure.fill(0);
    this.basis(this.axes);
    const a = this.axes;
    let cx = 0,
      cy = 0,
      cz = 0,
      mass = 0;
    for (let i = 0; i < count - 1; i++) {
      const j = i * 3,
        m = 1 / mobility[i];
      cx += pose[j] * m;
      cy += pose[j + 1] * m;
      cz += pose[j + 2] * m;
      mass += m;
    }
    cx /= mass;
    cy /= mass;
    cz /= mass;
    this.massHeight = cy - root.y;
    for (let i = 0; i < pose.length; i += 3) {
      const x = pose[i] - pose[0],
        y = pose[i + 1] - pose[1],
        z = pose[i + 2] - pose[2];
      this.rest[i] = x * a[0] + y * a[1] + z * a[2];
      this.rest[i + 1] = x * a[3] + y * a[4] + z * a[5];
      this.rest[i + 2] = x * a[6] + y * a[7] + z * a[8];
      // The chest goes over the planted legs. The travelling root already
      // supplies the common linear velocity to every segment.
      const rx = pose[i] - cx,
        ry = pose[i + 1] - cy,
        rz = pose[i + 2] - cz;
      this.velocity[i] = spin.y * rz - spin.z * ry;
      this.velocity[i + 1] = spin.z * rx - spin.x * rz;
      this.velocity[i + 2] = spin.x * ry - spin.y * rx;
    }
    for (let i = 0; i < spans.length; i++) {
      const [from, to] = spans[i],
        j = from * 3,
        k = to * 3;
      let min = Math.hypot(pose[j] - pose[k], pose[j + 1] - pose[k + 1], pose[j + 2] - pose[k + 2]),
        max = min;
      if (i >= lastChain) {
        const reach = this.length[17 + 2 * (i - lastChain)] + this.length[18 + 2 * (i - lastChain)];
        min = reach * 0.24;
        max = reach * 0.97;
      }
      this.length[i] = min;
      this.maxLength[i] = max;
    }
    for (let chain = 0; chain < 4; chain++) {
      const j = (2 + chain * 3) * 3,
        k = j + 3,
        l = k + 3,
        u = chain * 3;
      const x = this.rest[l] - this.rest[j],
        y = this.rest[l + 1] - this.rest[j + 1],
        z = this.rest[l + 2] - this.rest[j + 2];
      const mx = this.rest[k] - this.rest[j],
        my = this.rest[k + 1] - this.rest[j + 1],
        mz = this.rest[k + 2] - this.rest[j + 2];
      const t = (mx * x + my * y + mz * z) / (x * x + y * y + z * z || 1);
      const sign = chain < 2 ? -1 : 1;
      this.bend[u] = mx - x * t + (chain % 2 ? 1 : -1) * 0.035;
      this.bend[u + 1] = my - y * t;
      this.bend[u + 2] = mz - z * t + 0.12 * sign;
    }
    this.scale = clamp((this.length[21] + this.length[22]) / 0.65, 0.45, 2.5);
    for (let i = 0; i < count; i++) this.radii[i] = radius[i] * this.scale;
  }

  inheritMotion(relativeVelocity: Float64Array): void {
    // The anterior pelvic landmark keeps the incoming angular derivative.
    this.velocity.set(relativeVelocity.subarray(0, 14 * 3));
  }

  addSpin(spin: Point3): void {
    const p = this.points,
      v = this.velocity;
    for (let j = 0; j < p.length; j += 3) {
      const x = p[j] - p[0],
        y = p[j + 1] - p[1],
        z = p[j + 2] - p[2];
      v[j] += spin.y * z - spin.z * y;
      v[j + 1] += spin.z * x - spin.x * z;
      v[j + 2] += spin.x * y - spin.y * x;
    }
  }

  // Apply the velocity change at the exposed side of the body. The link
  // solve transmits it to neighbouring parts on subsequent steps.
  strike(normal: Point3, impulse: Point3, feetLanding = false): void {
    const p = this.points,
      v = this.velocity;
    let nearest = Infinity;
    for (let i = 0; i < count - 1; i++) {
      const j = i * 3;
      nearest = Math.min(
        nearest,
        p[j] * normal.x + p[j + 1] * normal.y + p[j + 2] * normal.z - this.radii[i],
      );
    }
    const strength = Math.min(1, 5 / (Math.hypot(impulse.x, impulse.y, impulse.z) || 1));
    for (let i = 0; i < count - 1; i++) {
      const j = i * 3,
        depth = p[j] * normal.x + p[j + 1] * normal.y + p[j + 2] * normal.z - this.radii[i] - nearest;
      if (feetLanding && (i === 10 || i === 13) && depth < 0.028 * this.scale && this.contactTimes[i] < 0) {
        this.contactTimes[i] = this.age;
        this.contactOrder.push(i);
      }
      // The feet have arrested the gameplay root, but the upper body's
      // downward momentum still has to pass through the bending legs.
      if (!feetLanding && normal.y > 0.5) {
        v[j + 1] -= clamp(impulse.y * 0.37, 0, 9) * clamp(depth / (0.5 * this.scale), 0, 1);
      }
      if (feetLanding) {
        const load =
          clamp(impulse.y * 0.22, 0, 7) * clamp((p[j + 1] - Math.min(p[31], p[40])) / this.scale, 0, 1);
        v[j + 1] -= load;
      }
      const w = (Math.max(0, 1 - depth / (0.28 * this.scale)) - 0.25) * strength;
      v[j] += impulse.x * w;
      v[j + 1] += impulse.y * w;
      v[j + 2] += impulse.z * w;
    }
  }

  step(dt: number, root: Point3, grounded: boolean, timeToFloor: number, surfaces: RagdollSurfaces): void {
    if (dt <= 0) return;
    const duration = Math.min(dt, 1 / 15),
      steps = Math.ceil(duration * 120),
      h = duration / steps;
    const dx = (root.x - this.rootX) / steps,
      dy = (root.y - this.rootY) / steps,
      dz = (root.z - this.rootZ) / steps;
    const p = this.points,
      plane = this.plane;
    // Sample finite geometry once per fixed tick. All constraint iterations
    // reuse those planes; no mesh traversals take place in the solver.
    for (let i = 0; i < count; i++) {
      const j = i * 3,
        x = p[j] + dx,
        y = p[j + 1] + dy,
        z = p[j + 2] + dz;
      this.storePlane(this.support, i, surfaces.ground(x, y, z, plane), plane);
      this.storePlane(this.obstacle, i, surfaces.obstacle(x, y, z, this.radii[i], plane), plane);
    }
    for (let i = 0; i < steps; i++) {
      this.rootX += dx;
      this.rootY += dy;
      this.rootZ += dz;
      this.integrate(h, dx, dy, dz, grounded, timeToFloor);
    }
  }

  private storePlane(buffer: Float64Array, i: number, valid: boolean, p: ContactPlane): void {
    const j = i * 4;
    buffer[j] = p.x;
    buffer[j + 1] = p.y;
    buffer[j + 2] = p.z;
    buffer[j + 3] = valid ? p.offset : -Infinity;
  }

  private integrate(
    h: number,
    dx: number,
    dy: number,
    dz: number,
    grounded: boolean,
    timeToFloor: number,
  ): void {
    const p = this.points,
      v = this.velocity,
      a = this.axes;
    this.basis(a);
    this.prior.set(p);
    this.age += h;
    const s = this.scale,
      brace = clamp((0.29 - timeToFloor) / 0.19, 0, 1);
    const gravity = grounded ? 24 * s : 0;
    const pullX = (this.rootX + this.centerX - (p[0] + dx)) * Math.min(1, 5 * h);
    const pullZ = (this.rootZ + this.centerZ - (p[2] + dz)) * Math.min(1, 5 * h);
    // Airborne motion follows the controller's ballistic arc. On support,
    // weight pulls the pelvis down until the actual limb contacts carry it.
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      let gx = p[0] + this.rest[j] * a[0] + this.rest[j + 1] * a[3] + this.rest[j + 2] * a[6];
      let gy = p[1] + this.rest[j] * a[1] + this.rest[j + 1] * a[4] + this.rest[j + 2] * a[7];
      let gz = p[2] + this.rest[j] * a[2] + this.rest[j + 1] * a[5] + this.rest[j + 2] * a[8];
      let drive = 11;
      if (i === 4 || i === 7) {
        const reach = brace * (i === this.leadHand ? 1 : 0.52) * Math.min(1, this.age * 12);
        const shoulder = (i - 2) * 3,
          arm = s * (this.kind === 'back' ? 0.37 : 0.47);
        gx += (p[shoulder] + this.dirX * arm - gx) * reach;
        gz += (p[shoulder + 2] + this.dirZ * arm - gz) * reach;
        gy += (p[shoulder + 1] - 0.49 * s - gy) * reach;
        drive = 20 + 50 * reach;
      } else if (i === 9 || i === 12 || i === 10 || i === 13) {
        const knee = i === 9 || i === 12;
        const fold = grounded ? 0.12 : 0.23 * (1 - brace) + 0.08;
        gy += fold * s;
        gx += this.dirX * (knee ? 0.16 : -0.19) * s;
        gz += this.dirZ * (knee ? 0.16 : -0.19) * s;
        drive = knee ? 24 : 14;
      } else if (i === 1) {
        gy -= s * 0.07 * brace;
        drive = 30;
      }
      drive *= this.activity;
      const drag = Math.exp(-(this.contact[i] ? 4.8 : 1.25) * h);
      v[j] = (v[j] + (gx - p[j]) * drive * h) * drag;
      v[j + 1] = (v[j + 1] + ((gy - p[j + 1]) * drive - gravity) * h) * drag;
      v[j + 2] = (v[j + 2] + (gz - p[j + 2]) * drive * h) * drag;
      p[j] += dx + pullX + v[j] * h;
      p[j + 1] += dy + v[j + 1] * h;
      p[j + 2] += dz + pullZ + v[j + 2] * h;
    }
    this.contact.fill(0);
    for (let pass = 0; pass < 5; pass++) {
      for (let k = 0; k < spans.length; k++) this.solveSpan(k);
      for (let chain = 0; chain < 4; chain++) this.bendJoint(chain);
      for (let i = 0; i < count; i++) {
        this.project(i, this.support, true);
        this.project(i, this.obstacle, false);
      }
    }
    // A free spin cannot lift the centre of mass above its ballistic arc.
    // Project out upward drift from internal drives without lifting a body
    // that is already folding onto a ledge or following a downward impact.
    if (!grounded && !this.contact.some(Boolean)) {
      let mass = 0,
        cy = 0;
      for (let i = 0; i < count - 1; i++) {
        const m = 1 / mobility[i];
        mass += m;
        cy += p[i * 3 + 1] * m;
      }
      const excess = Math.max(0, cy / mass - this.rootY - this.massHeight);
      for (let j = 1; j < p.length; j += 3) p[j] -= excess;
    }
    let bodyLoaded = false,
      speed2 = 0;
    for (let i = 0; i < count; i++) {
      const j = i * 3,
        touch = this.contact[i],
        damping = touch ? 0.82 : 1;
      const vx = (p[j] - this.prior[j]) / h,
        vy = (p[j + 1] - this.prior[j + 1]) / h,
        vz = (p[j + 2] - this.prior[j + 2]) / h;
      // Tangential friction acts on world travel at the touching joint.
      // Subtract frame transport only after applying it.
      v[j] = clamp(vx * damping - (dx + pullX) / h, -18, 18);
      v[j + 1] = clamp(vy - dy / h, -18, 18);
      v[j + 2] = clamp(vz * damping - (dz + pullZ) / h, -18, 18);
      this.pressure[i] += (Number(!!touch) - this.pressure[i]) * (1 - Math.exp(-(touch ? 25 : 12) * h));
      const foot = i === 10 || i === 13;
      if (!touch && this.age > 0.065) this.released[i] = 1;
      if (touch && i !== 14 && this.contactTimes[i] < 0 && (!foot || !grounded || this.released[i])) {
        this.contactTimes[i] = this.age;
        this.contactOrder.push(i);
      }
      if (touch & 1 && !foot && i !== 14) bodyLoaded = true;
      if (i === 0 || i === 2 || i === 5) speed2 += v[j] ** 2 + v[j + 1] ** 2 + v[j + 2] ** 2;
    }
    this.speed = Math.sqrt(speed2 / 3);
    this.loadedTime = bodyLoaded ? this.loadedTime + h : Math.max(0, this.loadedTime - 2 * h);
  }

  private bendJoint(chain: number): void {
    const p = this.points,
      j = (2 + chain * 3) * 3,
      m = j + 3,
      k = j + 6,
      u = chain * 3,
      a = this.axes;
    const dx = p[k] - p[j],
      dy = p[k + 1] - p[j + 1],
      dz = p[k + 2] - p[j + 2];
    const bx = this.bend[u],
      by = this.bend[u + 1],
      bz = this.bend[u + 2];
    let x = bx * a[0] + by * a[3] + bz * a[6],
      y = bx * a[1] + by * a[4] + bz * a[7],
      z = bx * a[2] + by * a[5] + bz * a[8];
    const projection = (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1);
    x -= projection * dx;
    y -= projection * dy;
    z -= projection * dz;
    const length = Math.hypot(x, y, z);
    if (length < 0.002) return;
    const behind = ((p[m] - p[j]) * x + (p[m + 1] - p[j + 1]) * y + (p[m + 2] - p[j + 2]) * z) / length;
    if (behind >= 0.012 * this.scale) return;
    const shift = ((0.012 * this.scale - behind) * 0.55) / length;
    p[m] += x * shift;
    p[m + 1] += y * shift;
    p[m + 2] += z * shift;
  }

  private solveSpan(k: number): void {
    const [a, b] = spans[k],
      j = a * 3,
      l = b * 3,
      p = this.points;
    const x = p[l] - p[j],
      y = p[l + 1] - p[j + 1],
      z = p[l + 2] - p[j + 2];
    const length = Math.hypot(x, y, z);
    if (length < 1e-7) return;
    const error = length - clamp(length, this.length[k], this.maxLength[k]);
    const stiffness = k >= 9 && k <= 14 ? 0.47 : 0.92;
    const factor = (stiffness * error) / (length * (mobility[a] + mobility[b]));
    const u = factor * mobility[a],
      w = factor * mobility[b];
    p[j] += x * u;
    p[j + 1] += y * u;
    p[j + 2] += z * u;
    p[l] -= x * w;
    p[l + 1] -= y * w;
    p[l + 2] -= z * w;
  }

  private project(i: number, plane: Float64Array, floor: boolean): void {
    const k = i * 4,
      j = i * 3,
      p = this.points;
    const depth =
      plane[k + 3] + this.radii[i] - (p[j] * plane[k] + p[j + 1] * plane[k + 1] + p[j + 2] * plane[k + 2]);
    if (depth < -0.0005) return;
    const push = Math.max(0, depth);
    p[j] += plane[k] * push;
    p[j + 1] += plane[k + 1] * push;
    p[j + 2] += plane[k + 2] * push;
    this.contact[i] |= floor ? 1 : 2;
  }
}
