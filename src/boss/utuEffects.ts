import * as THREE from 'three';

// SPARKS, DUST, RINGS AND FIRE. Everything is stepped with the fight (so a hit-stop holds the sparks in the air with
// everything else) and drawn between steps. Orange is what burns, and nothing else here is orange: steel throws white
// sparks.

export type SparkKind = 'hot' | 'cold' | 'steel' | 'dirt';
export type PuffKind = 'dust' | 'smoke' | 'steam' | 'flame' | 'frost';

const SPARKS = 420, PUFFS = 220, RINGS = 14, CRESTS = 5;
const RAMP: Record<SparkKind, readonly [THREE.Color, THREE.Color, THREE.Color]> = {
  hot: [new THREE.Color(1, .93, .6), new THREE.Color(1, .45, .08), new THREE.Color(.42, .07, .02)],
  cold: [new THREE.Color(.92, 1, 1), new THREE.Color(.1, .86, 1), new THREE.Color(.02, .2, .42)],
  steel: [new THREE.Color(1, 1, 1), new THREE.Color(.86, .88, .94), new THREE.Color(.3, .32, .4)],
  dirt: [new THREE.Color(.52, .27, .15), new THREE.Color(.45, .22, .12), new THREE.Color(.34, .16, .09)],
};
const PUFF: Record<PuffKind, { from: THREE.Color; to: THREE.Color; alpha: number; rise: number; drag: number; grow: number }> = {
  dust: { from: new THREE.Color(.86, .56, .36), to: new THREE.Color(.72, .43, .28), alpha: .5, rise: .6, drag: 1.6, grow: 2.4 },
  smoke: { from: new THREE.Color(.24, .21, .22), to: new THREE.Color(.12, .11, .13), alpha: .62, rise: 2.4, drag: 1.2, grow: 2.6 },
  steam: { from: new THREE.Color(.94, .98, 1), to: new THREE.Color(.75, .84, .9), alpha: .42, rise: 2.6, drag: 1.8, grow: 2.2 },
  flame: { from: new THREE.Color(1, .82, .36), to: new THREE.Color(.95, .26, .05), alpha: .9, rise: 1.6, drag: 1.5, grow: 1.5 },
  frost: { from: new THREE.Color(.72, 1, 1), to: new THREE.Color(.12, .62, .9), alpha: .6, rise: .6, drag: 2, grow: 1.9 },
};

const puffVertex = /* glsl */`
attribute vec3 centre;
attribute vec4 look; // size, turn, alpha, soft
attribute vec3 tint;
varying vec2 vUv;
varying vec3 vTint;
varying vec2 vLook;
void main() {
  vUv = position.xy; vTint = tint; vLook = look.zw;
  float c = cos(look.y), s = sin(look.y);
  vec4 mv = modelViewMatrix * vec4(centre, 1.0);
  mv.xy += mat2(c, s, -s, c) * position.xy * look.x;
  gl_Position = projectionMatrix * mv;
}`;
// A cartoon puff: a round of lobes with a lit upper side, its edge eaten away as it goes.
const puffFragment = /* glsl */`
varying vec2 vUv;
varying vec3 vTint;
varying vec2 vLook;
void main() {
  float a = atan(vUv.y, vUv.x), r = length(vUv);
  float edge = .74 + .16 * abs(sin(a * 2.5 + 1.3)) + .06 * abs(sin(a * 4.5 + 4.1));
  float body = 1.0 - smoothstep(edge - .32 - vLook.y * .4, edge, r);
  if (body <= .003) discard;
  float light = .82 + .3 * smoothstep(-.7, .8, vUv.y + vUv.x * .3);
  gl_FragColor = vec4(vTint * light, body * vLook.x);
  #include <colorspace_fragment>
}`;

// A front of fire: tongues that lean the way it is going, the tallest of them in front, and a white heart low down.
const crestVertex = 'varying vec2 vC; void main() { vC = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const crestFragment = /* glsl */`
varying vec2 vC;
uniform float t; uniform float burns; uniform float seed;
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
void main() {
  float x = vC.x * 2. - 1., y = vC.y * 1.12;
  float lean = x - y * y * .34;
  float waver = n2(vec2(lean * 3.2 + seed, y * 2.2 - t * 3.6)) - .5, fine = n2(vec2(lean * 8. - seed, y * 5. - t * 7.)) - .5;
  float tall = exp(-pow((lean - .3) / .27, 2.)) + .62 * exp(-pow((lean + .16) / .2, 2.)) + .36 * exp(-pow((lean + .56) / .17, 2.));
  float f = tall * burns - y + (waver * .5 + fine * .2) * (.25 + y) * burns - .03;
  float body = smoothstep(0., .05, f) * smoothstep(0., .03, vC.y);
  if (body < .01) discard;
  vec3 c = mix(vec3(.93, .16, .02), vec3(1., .42, .04), smoothstep(.02, .2, f)); c = mix(c, vec3(1., .78, .2), smoothstep(.2, .46, f)); c = mix(c, vec3(1., .97, .78), smoothstep(.46, .74, f));
  gl_FragColor = vec4(c * 1.08, body * .96);
  #include <colorspace_fragment>
}`;
interface Crest { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; x: number; was: number; on: boolean; fed: boolean; }

export class UtuEffects {
  readonly group = new THREE.Group();
  private readonly sparks: THREE.InstancedMesh;
  private readonly sPos = new Float32Array(SPARKS * 3); private readonly sPrev = new Float32Array(SPARKS * 3); private readonly sVel = new Float32Array(SPARKS * 3);
  private readonly sLife = new Float32Array(SPARKS); private readonly sSpan = new Float32Array(SPARKS); private readonly sSize = new Float32Array(SPARKS);
  private readonly sKind: SparkKind[] = new Array<SparkKind>(SPARKS).fill('hot'); private readonly sFall = new Float32Array(SPARKS);
  private sNext = 0; private sShown = true;
  private readonly puffs: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly pPos = new Float32Array(PUFFS * 3); private readonly pPrev = new Float32Array(PUFFS * 3); private readonly pVel = new Float32Array(PUFFS * 3);
  private readonly pLife = new Float32Array(PUFFS); private readonly pSpan = new Float32Array(PUFFS); private readonly pSize = new Float32Array(PUFFS); private readonly pTurn = new Float32Array(PUFFS);
  private readonly pKind: PuffKind[] = new Array<PuffKind>(PUFFS).fill('dust');
  private pNext = 0;
  private readonly centre: THREE.InstancedBufferAttribute; private readonly look: THREE.InstancedBufferAttribute; private readonly tint: THREE.InstancedBufferAttribute;
  private readonly rings: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; t: number; span: number; from: number; to: number }[] = [];
  private rNext = 0;
  private readonly crests: Crest[] = [];
  private clock = 0;
  private seed = 0x2545f491;
  /** How fast the ground runs west under loose dust and sparks (m/s). */
  wind = 0;
  /** The dust and dirt of the country they are in. */
  readonly earth = new THREE.Color(.8, .5, .34);

  constructor() {
    this.group.name = 'Utu effects';
    this.sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }), SPARKS);
    this.sparks.name = 'Utu sparks'; this.sparks.frustumCulled = false; this.sparks.renderOrder = 8;
    this.sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < SPARKS; i++) this.sparks.setColorAt(i, RAMP.hot[0]);
    this.sparks.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    this.centre = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    quad.setAttribute('centre', this.centre); quad.setAttribute('look', this.look); quad.setAttribute('tint', this.tint);
    quad.instanceCount = 0;
    this.puffs = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: puffVertex, fragmentShader: puffFragment, transparent: true, depthWrite: false, toneMapped: false }));
    this.puffs.name = 'Utu puffs'; this.puffs.frustumCulled = false; this.puffs.renderOrder = 4;
    this.group.add(this.puffs, this.sparks);
    for (let i = 0; i < RINGS; i++) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { tint: { value: new THREE.Color(1, 1, 1) }, age: { value: 0 } },
        vertexShader: 'varying vec2 vUv2; void main() { vUv2 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv2; uniform vec3 tint; uniform float age;
          void main() { float r = length(vUv2), w = mix(.34, .04, age); float k = smoothstep(1.0 - w, 1.0 - w * .5, r) * (1.0 - smoothstep(1.0 - w * .25, 1.0, r));
            gl_FragColor = vec4(tint * k * (1.0 - age) * 1.4, 1.0);
            #include <colorspace_fragment>
          }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
      mesh.visible = false; mesh.renderOrder = 9; mesh.name = 'Utu ring';
      this.group.add(mesh);
      this.rings.push({ mesh, t: 1, span: 1, from: 0, to: 1 });
    }
    const sheet = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
    for (let i = 0; i < CRESTS; i++) {
      const mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({ vertexShader: crestVertex, fragmentShader: crestFragment, uniforms: { t: { value: 0 }, burns: { value: 1 }, seed: { value: i * 7.3 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      mesh.visible = false; mesh.renderOrder = 6; mesh.name = 'Utu fire'; this.group.add(mesh);
      this.crests.push({ mesh, x: 0, was: 0, on: false, fed: false });
    }
  }

  /** A place for a front of fire, that nothing else has. */
  kindled(x: number): number { const i = Math.max(0, this.crests.findIndex(c => !c.on)), c = this.crests[i]; c.was = c.x = x; c.on = c.fed = true; c.mesh.material.uniforms.burns.value = 0; return i; }
  /** Where that front is now: fed every step it burns (`burns`: how high, 0..1; it stands about 1.4 m at its highest). */
  crest(i: number, x: number, dir: number, burns: number): void {
    const c = this.crests[i]; c.was = c.on ? c.x : x; c.x = x; c.on = c.fed = true;
    c.mesh.scale.set(dir * 2.5, 1.55, 1); c.mesh.material.uniforms.burns.value = burns;
  }

  random(): number {
    this.seed ^= this.seed << 13; this.seed ^= this.seed >>> 17; this.seed ^= this.seed << 5;
    return ((this.seed >>> 0) % 100000) / 100000;
  }

  /** `count` sparks from a point, flying out at up to `speed` and lifted by `up`, over a push (vx, vy). */
  burst(kind: SparkKind, x: number, y: number, z: number, count: number, speed: number, o: { size?: number; up?: number; life?: number; vx?: number; vy?: number; fall?: number; spread?: number } = {}): void {
    const { size = .12, up = 3, life = .7, vx = 0, vy = 0, fall = 22, spread = 0 } = o;
    for (let n = 0; n < count; n++) {
      const i = this.sNext; this.sNext = (this.sNext + 1) % SPARKS;
      const a = this.random() * Math.PI * 2, b = this.random() * 2 - 1, r = Math.sqrt(1 - b * b), v = speed * (.3 + .7 * this.random()), k = i * 3;
      this.sPos[k] = this.sPrev[k] = x + (this.random() - .5) * spread; this.sPos[k + 1] = this.sPrev[k + 1] = y + (this.random() - .5) * spread * .5; this.sPos[k + 2] = this.sPrev[k + 2] = z + (this.random() - .5) * spread;
      this.sVel[k] = Math.cos(a) * r * v + vx; this.sVel[k + 1] = b * v + up * (.4 + this.random()) + vy; this.sVel[k + 2] = Math.sin(a) * r * v * .7;
      this.sSpan[i] = this.sLife[i] = life * (.5 + .75 * this.random());
      this.sSize[i] = size * (.6 + .8 * this.random()); this.sKind[i] = kind; this.sFall[i] = fall;
    }
  }

  puff(kind: PuffKind, x: number, y: number, z: number, count: number, o: { size?: number; speed?: number; life?: number; vx?: number; vy?: number; spread?: number } = {}): void {
    const { size = .8, speed = 2, life = .9, vx = 0, vy = 0, spread = .4 } = o;
    for (let n = 0; n < count; n++) {
      const i = this.pNext; this.pNext = (this.pNext + 1) % PUFFS;
      const a = this.random() * Math.PI * 2, v = speed * (.3 + .7 * this.random()), k = i * 3;
      this.pPos[k] = this.pPrev[k] = x + (this.random() - .5) * spread; this.pPos[k + 1] = this.pPrev[k + 1] = y + (this.random() - .5) * spread * .6; this.pPos[k + 2] = this.pPrev[k + 2] = z + (this.random() - .5) * spread;
      this.pVel[k] = Math.cos(a) * v + vx; this.pVel[k + 1] = Math.abs(Math.sin(a)) * v * .6 + vy; this.pVel[k + 2] = (this.random() - .5) * v;
      this.pSpan[i] = this.pLife[i] = life * (.6 + .7 * this.random());
      this.pSize[i] = size * (.65 + .7 * this.random()); this.pTurn[i] = this.random() * 6.28; this.pKind[i] = kind;
    }
  }

  /** A ring thrown out from a point, facing the lens (or laid flat). */
  ring(color: THREE.ColorRepresentation, x: number, y: number, z: number, to: number, span = .35, flat = false): void {
    const r = this.rings[this.rNext]; this.rNext = (this.rNext + 1) % RINGS;
    r.t = 0; r.span = span; r.from = to * .15; r.to = to;
    r.mesh.position.set(x, y, z); r.mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
    r.mesh.material.uniforms.tint.value.set(color); r.mesh.material.uniforms.age.value = 0;
    r.mesh.scale.setScalar(r.from); r.mesh.visible = true;
  }

  update(dt: number): void {
    const drag = Math.exp(-dt * 1.1);
    for (let i = 0; i < SPARKS; i++) {
      const k = i * 3;
      this.sPrev[k] = this.sPos[k]; this.sPrev[k + 1] = this.sPos[k + 1]; this.sPrev[k + 2] = this.sPos[k + 2];
      if (this.sLife[i] <= 0) continue;
      this.sLife[i] -= dt;
      this.sVel[k] *= drag; this.sVel[k + 2] *= drag; this.sVel[k + 1] = this.sVel[k + 1] * drag - this.sFall[i] * dt;
      for (let c = 0; c < 3; c++) this.sPos[k + c] += this.sVel[k + c] * dt;
    }
    for (let i = 0; i < PUFFS; i++) {
      const k = i * 3, kind = PUFF[this.pKind[i]];
      this.pPrev[k] = this.pPos[k]; this.pPrev[k + 1] = this.pPos[k + 1]; this.pPrev[k + 2] = this.pPos[k + 2];
      if (this.pLife[i] <= 0) continue;
      this.pLife[i] -= dt;
      const d = Math.exp(-dt * kind.drag);
      this.pVel[k] *= d; this.pVel[k + 2] *= d; this.pVel[k + 1] = this.pVel[k + 1] * d + kind.rise * dt;
      for (let c = 0; c < 3; c++) this.pPos[k + c] += this.pVel[k + c] * dt;
      this.pTurn[i] += dt * (i % 2 ? .7 : -.7);
    }
    for (const r of this.rings) if (r.mesh.visible) { r.t += dt / r.span; if (r.t >= 1) r.mesh.visible = false; }
    this.clock += dt;
    for (const c of this.crests) { if (!c.fed) c.on = false; c.fed = false; }
  }

  clear(): void { for (const c of this.crests) c.on = c.fed = false; this.sLife.fill(0); this.pLife.fill(0); for (const r of this.rings) { r.t = 1; r.mesh.visible = false; } this.present(1); }

  present(alpha: number): void {
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    let any = false;
    for (let i = 0; i < SPARKS; i++) {
      const k = i * 3, left = this.sLife[i];
      if (left <= 0) { if (this.sShown) { _m.makeScale(0, 0, 0); this.sparks.setMatrixAt(i, _m); } continue; }
      any = true;
      const age = 1 - left / this.sSpan[i], ramp = RAMP[this.sKind[i]];
      _p.set(this.sPrev[k] + (this.sPos[k] - this.sPrev[k]) * a, this.sPrev[k + 1] + (this.sPos[k + 1] - this.sPrev[k + 1]) * a, this.sPrev[k + 2] + (this.sPos[k + 2] - this.sPrev[k + 2]) * a);
      _t.set(this.sVel[k], this.sVel[k + 1], this.sVel[k + 2]);
      const v = _t.length();
      if (v > .01) _q.setFromUnitVectors(_x, _t.divideScalar(v)); else _q.identity();
      const s = this.sSize[i] * (1 - age * age * .8), dirt = this.sKind[i] === 'dirt';
      _s.set(dirt ? s * 1.2 : s * (1 + Math.min(4.5, v * .22)), s * (dirt ? 1 : .62), s * (dirt ? 1 : .62));
      this.sparks.setMatrixAt(i, _m.compose(_p, _q, _s));
      if (dirt) _c.copy(this.earth).multiplyScalar(.62 - .2 * age); else if (age < .3) _c.copy(ramp[0]).lerp(ramp[1], age / .3); else _c.copy(ramp[1]).lerp(ramp[2], (age - .3) / .7);
      this.sparks.setColorAt(i, _c);
    }
    if (any || this.sShown) { this.sparks.instanceMatrix.needsUpdate = true; this.sparks.instanceColor!.needsUpdate = true; }
    this.sShown = any; this.sparks.visible = any;
    let n = 0;
    for (let i = 0; i < PUFFS; i++) {
      const k = i * 3, left = this.pLife[i];
      if (left <= 0) continue;
      const kind = PUFF[this.pKind[i]], age = 1 - left / this.pSpan[i];
      this.centre.setXYZ(n, this.pPrev[k] + (this.pPos[k] - this.pPrev[k]) * a, this.pPrev[k + 1] + (this.pPos[k + 1] - this.pPrev[k + 1]) * a, this.pPrev[k + 2] + (this.pPos[k + 2] - this.pPrev[k + 2]) * a);
      this.look.setXYZW(n, this.pSize[i] * (1 + (kind.grow - 1) * Math.sqrt(age)), this.pTurn[i], kind.alpha * Math.min(1, age * 12) * (1 - age) * (1 - age * .3), age);
      if (this.pKind[i] === 'dust') _c.copy(this.earth).multiplyScalar(1 - .2 * age); else _c.copy(kind.from).lerp(kind.to, age); this.tint.setXYZ(n, _c.r, _c.g, _c.b);
      n++;
    }
    this.puffs.geometry.instanceCount = n; this.puffs.visible = n > 0;
    if (n) { this.centre.needsUpdate = true; this.look.needsUpdate = true; this.tint.needsUpdate = true; }
    for (const r of this.rings) if (r.mesh.visible) {
      const k = 1 - Math.pow(1 - r.t, 3);
      r.mesh.scale.setScalar(r.from + (r.to - r.from) * k); r.mesh.material.uniforms.age.value = r.t;
    }
    for (const c of this.crests) { c.mesh.visible = c.on; if (!c.on) continue; c.mesh.position.set(c.was + (c.x - c.was) * a, -.02, .55); c.mesh.material.uniforms.t.value = this.clock; }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.sparks.geometry.dispose(); (this.sparks.material as THREE.Material).dispose(); this.sparks.dispose();
    this.puffs.geometry.dispose(); this.puffs.material.dispose();
    for (const r of this.rings) { r.mesh.geometry.dispose(); r.mesh.material.dispose(); }
    this.crests[0].mesh.geometry.dispose(); for (const c of this.crests) c.mesh.material.dispose();
  }
}

const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color();
