import * as THREE from 'three';

// MAGMA: the titan's fire, drawn in the level's own space (on the stage). A pool of embers for every burst
// (an imp popped, a rock exploding, the finale's blow in his mouth) and the molten rock he spits in the
// finale, which a spin sends back at him.

const EMBER_COUNT = 224;
const EMBER_GRAVITY = 15;
const HOT = new THREE.Color(1, .9, .45), WARM = new THREE.Color(1, .42, .08), COLD = new THREE.Color(.38, .06, .02);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _e = new THREE.Euler(), _c = new THREE.Color();

/** Sparks and cinders, pooled: one instanced draw. */
export class TitanEmbers {
  readonly mesh: THREE.InstancedMesh;
  private readonly pos = new Float32Array(EMBER_COUNT * 3);
  private readonly prev = new Float32Array(EMBER_COUNT * 3);
  private readonly vel = new Float32Array(EMBER_COUNT * 3);
  private readonly life = new Float32Array(EMBER_COUNT);
  private readonly span = new Float32Array(EMBER_COUNT);
  private readonly size = new Float32Array(EMBER_COUNT);
  private next = 0;
  private seed = 0x51f15e;
  private shown = true;

  constructor() {
    const geometry = new THREE.OctahedronGeometry(1, 0);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geometry, material, EMBER_COUNT);
    this.mesh.name = 'Titan embers';
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    for (let i = 0; i < EMBER_COUNT; i++) this.mesh.setColorAt(i, WARM);
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.present(1);
  }

  private random(): number {
    this.seed ^= this.seed << 13; this.seed ^= this.seed >>> 17; this.seed ^= this.seed << 5;
    return ((this.seed >>> 0) % 100000) / 100000;
  }

  /** `count` embers from (x, y, z), flying out at up to `speed`, biased `up`; each about `size` across. */
  burst(x: number, y: number, z: number, count: number, speed: number, size = .2, up = 3, life = .9): void {
    for (let n = 0; n < count; n++) {
      const i = this.next; this.next = (this.next + 1) % EMBER_COUNT;
      const a = this.random() * Math.PI * 2, b = this.random() * 2 - 1, r = Math.sqrt(1 - b * b), v = speed * (.35 + .65 * this.random());
      const k = i * 3;
      this.pos[k] = this.prev[k] = x; this.pos[k + 1] = this.prev[k + 1] = y; this.pos[k + 2] = this.prev[k + 2] = z;
      this.vel[k] = Math.cos(a) * r * v; this.vel[k + 1] = b * v + up * (.5 + this.random()); this.vel[k + 2] = Math.sin(a) * r * v * .6;
      this.span[i] = this.life[i] = life * (.55 + .7 * this.random());
      this.size[i] = size * (.6 + .8 * this.random());
    }
  }

  /** A short trail: a few slow embers left behind where something hot passes. */
  trail(x: number, y: number, z: number, size = .22): void { this.burst(x, y, z, 1, 1.2, size, .6, .5); }

  update(dt: number): void {
    const drag = Math.exp(-dt * 1.4);
    for (let i = 0; i < EMBER_COUNT; i++) {
      const k = i * 3;
      this.prev[k] = this.pos[k]; this.prev[k + 1] = this.pos[k + 1]; this.prev[k + 2] = this.pos[k + 2];
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      this.vel[k] *= drag; this.vel[k + 2] *= drag;
      this.vel[k + 1] = this.vel[k + 1] * drag - EMBER_GRAVITY * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
    }
  }

  /** Every ember out at once (a reset). */
  clear(): void { this.life.fill(0); this.present(1); }

  present(alpha: number): void {
    let any = false;
    for (let i = 0; i < EMBER_COUNT; i++) {
      const k = i * 3, left = this.life[i];
      if (left <= 0) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); continue; }
      any = true;
      const age = 1 - left / Math.max(1e-3, this.span[i]);
      _p.set(this.prev[k] + (this.pos[k] - this.prev[k]) * alpha, this.prev[k + 1] + (this.pos[k + 1] - this.prev[k + 1]) * alpha,
        this.prev[k + 2] + (this.pos[k + 2] - this.prev[k + 2]) * alpha);
      _q.setFromEuler(_e.set(i * 1.7 + age * 6, i * .9, i * 2.3 + age * 4));
      const s = this.size[i] * (age < .1 ? .6 + 4 * age : 1 - .85 * (age - .1) / .9);
      _m.compose(_p, _q, _s.setScalar(Math.max(0, s)));
      this.mesh.setMatrixAt(i, _m);
      if (age < .35) _c.copy(HOT).lerp(WARM, age / .35); else _c.copy(WARM).lerp(COLD, (age - .35) / .65);
      this.mesh.setColorAt(i, _c);
    }
    if (any || this.shown) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.instanceColor!.needsUpdate = true;
    }
    this.shown = any;
    this.mesh.visible = any;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

export type BombState = 'off' | 'held' | 'fly' | 'back' | 'boom';

const BOMB_RADIUS = 1.45;

/** The molten rock of the finale: grown in his mouth, spat in a lob at the rider, sent back by a spin. */
export class MagmaBomb {
  readonly group = new THREE.Group();
  state: BombState = 'off';
  /** Seconds into this state. */
  t = 0;
  readonly pos = new THREE.Vector3();
  readonly to = new THREE.Vector3();
  /** How long this flight takes. */
  flight = 1;
  readonly radius = BOMB_RADIUS;
  private readonly prev = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private lift = 0;
  private grow = 0;
  private spin = 0;
  private spinRate = 0;
  private boomT = 0;
  private readonly rock: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly halo: THREE.Sprite;
  private readonly flash: THREE.Sprite;
  private readonly texture: THREE.CanvasTexture;
  private readonly axis = new THREE.Vector3(.3, .2, 1).normalize();
  private readonly spinQ = new THREE.Quaternion();

  constructor(private readonly embers: TitanEmbers) {
    this.group.name = 'Titan magma rock';
    this.rock = new THREE.Mesh(rockGeometry(BOMB_RADIUS), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    this.rock.name = 'Magma rock';
    this.texture = glowTexture();
    const halo = new THREE.SpriteMaterial({ map: this.texture, color: 0xff7a1e, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false });
    this.halo = new THREE.Sprite(halo);
    this.halo.renderOrder = 8;
    const flash = new THREE.SpriteMaterial({ map: this.texture, color: 0xffd9a0, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
    this.flash = new THREE.Sprite(flash);
    this.flash.renderOrder = 9;
    this.flash.visible = false;
    this.group.add(this.rock, this.halo, this.flash);
    this.group.visible = false;
  }

  /** In his mouth (level point `at`), `grow` 0..1 of its size. */
  hold(at: THREE.Vector3, grow: number): void {
    if (this.state !== 'held') { this.state = 'held'; this.t = 0; this.prev.copy(at); this.spin = 0; this.spinRate = 2; }
    this.pos.copy(at); this.grow = THREE.MathUtils.clamp(grow, 0, 1);
  }

  /** Spat from where it is to `to` in `flight` seconds, lobbed `lift` over the straight line. */
  throwAt(to: THREE.Vector3, flight: number, lift: number): void {
    this.state = 'fly'; this.t = 0; this.grow = 1;
    this.from.copy(this.pos); this.to.copy(to); this.flight = flight; this.lift = lift;
    this.spinRate = 7;
  }

  /** Batted back from where it is to `to` (his mouth) in `flight` seconds: white hot, spinning hard. */
  sendBack(to: THREE.Vector3, flight: number): void {
    this.state = 'back'; this.t = 0;
    this.from.copy(this.pos); this.to.copy(to); this.flight = flight; this.lift = 1.5;
    this.spinRate = -22;
    this.embers.burst(this.pos.x, this.pos.y, this.pos.z, 14, 9, .2, 2);
  }

  /** Steer a returning rock's end to where his mouth is now. */
  retarget(to: THREE.Vector3): void { if (this.state === 'back') this.to.copy(to); }

  /** It bursts where it is. */
  explode(scale = 1): void {
    this.state = 'boom'; this.t = 0; this.boomT = 0;
    this.embers.burst(this.pos.x, this.pos.y, this.pos.z, Math.round(46 * scale), 13 * scale, .3, 5, 1.1);
    this.embers.burst(this.pos.x, this.pos.y, this.pos.z, Math.round(20 * scale), 5, .5, 2, .7);
  }

  clear(): void { this.state = 'off'; this.t = 0; this.group.visible = false; }

  /** One fixed step. Returns 'landed' when a spat rock reaches its mark and 'arrived' when a returned one
   * reaches his mouth (the encounter decides what that does). */
  step(dt: number): 'landed' | 'arrived' | null {
    this.prev.copy(this.pos);
    this.t += dt;
    this.spin += this.spinRate * dt;
    if (this.state === 'fly' || this.state === 'back') {
      const u = Math.min(1, this.t / this.flight);
      this.pos.lerpVectors(this.from, this.to, u);
      this.pos.y += 4 * this.lift * u * (1 - u);
      if (this.t > .04) this.embers.trail(this.pos.x, this.pos.y, this.pos.z, this.state === 'back' ? .28 : .22);
      if (u >= 1) return this.state === 'fly' ? 'landed' : 'arrived';
      return null;
    }
    if (this.state === 'boom') {
      this.boomT += dt;
      if (this.boomT > .5) this.clear();
    }
    return null;
  }

  present(alpha: number, time: number): void {
    const on = this.state !== 'off';
    this.group.visible = on;
    if (!on) return;
    const boom = this.state === 'boom';
    this.rock.visible = !boom;
    this.halo.visible = !boom;
    this.flash.visible = boom;
    this.group.position.lerpVectors(this.prev, this.pos, alpha);
    if (boom) {
      const k = Math.min(1, this.boomT / .5);
      this.flash.scale.setScalar(4 + 14 * Math.sqrt(k));
      this.flash.material.opacity = (1 - k) * (1 - k);
      return;
    }
    const size = this.state === 'held' ? .25 + .75 * this.grow : 1;
    this.rock.scale.setScalar(size);
    this.spinQ.setFromAxisAngle(this.axis, this.spin);
    this.rock.quaternion.copy(this.spinQ);
    const back = this.state === 'back';
    const pulse = .85 + .15 * Math.sin(time * (back ? 30 : 14));
    // White hot on its way back; red hot coming in.
    this.rock.material.color.setRGB(back ? 1.9 : 1.15, back ? 1.6 : .95, back ? 1.25 : .85);
    this.halo.material.color.setHex(back ? 0xffd27a : 0xff6a14);
    this.halo.material.opacity = (back ? .95 : .75) * pulse;
    this.halo.scale.setScalar(size * (back ? 6.2 : 5.2) * pulse);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.rock.geometry.dispose(); this.rock.material.dispose();
    this.halo.material.dispose(); this.flash.material.dispose();
    this.texture.dispose();
  }
}

/** A lumpy rock of flat faces: dark crust lit from above, a third of its faces glowing seams. */
function rockGeometry(radius: number): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(radius, 1);
  // Jitter each shared corner once, so the faces stay closed.
  const corners = new Map<string, number>();
  const position = base.getAttribute('position') as THREE.BufferAttribute;
  let seed = 0x7a3b11;
  const random = (): number => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % 10000) / 10000; };
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
    let k = corners.get(key);
    if (k === undefined) { k = .84 + .3 * random(); corners.set(key, k); }
    position.setXYZ(i, position.getX(i) * k, position.getY(i) * k, position.getZ(i) * k);
  }
  const geometry = base.index ? base.toNonIndexed() : base;
  if (geometry !== base) base.dispose();
  geometry.computeVertexNormals();
  const p = geometry.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const light = new THREE.Vector3(.35, .85, .4).normalize();
  for (let f = 0; f < p.count; f += 3) {
    a.fromBufferAttribute(p, f); b.fromBufferAttribute(p, f + 1); c.fromBufferAttribute(p, f + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const seam = ((f / 3) * 7919) % 11 < 4;
    const lit = .45 + .55 * Math.max(0, n.dot(light));
    const col = seam ? [1, .5 + .2 * random(), .1] : [.2 * lit, .12 * lit, .09 * lit];
    for (let v = 0; v < 3; v++) colors.set(col, (f + v) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A soft round glow, white in the middle. */
function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)');
    g.addColorStop(.6, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
