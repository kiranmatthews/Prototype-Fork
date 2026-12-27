import * as THREE from 'three';

// MAGMA: the titan's fire, drawn in the level's own space (on the stage). A pool of embers for every burst
// (an imp popped, a rock exploding, the finale's blow in his mouth) and the molten rock he spits in the
// finale, which a spin sends back at him.

const EMBER_COUNT = 224;
const EMBER_GRAVITY = 15;
const HOT = new THREE.Color(1, .9, .45), WARM = new THREE.Color(1, .42, .08), COLD = new THREE.Color(.38, .06, .02);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _axis = new THREE.Vector3(0, 1, 0), _velocity = new THREE.Vector3(), _c = new THREE.Color();

// Keep each cinder in the same ballistic arc. Its long axis projects the
// instantaneous velocity, so a spark foreshortens as it flies at the camera.
function emberPaint(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    toneMapped: false, transparent: true, depthWrite: false, premultipliedAlpha: true,
    vertexShader: /* glsl */`
      varying vec2 spark;
      varying vec3 heat;
      void main() {
        heat = instanceColor;
        vec4 center = modelViewMatrix * instanceMatrix[3];
        vec3 along = mat3(modelViewMatrix) * instanceMatrix[1].xyz;
        float radius = length(instanceMatrix[0].xyz);
        float span = length(along.xy);
        vec2 dir = span > .00001 ? along.xy / span : vec2(0.,1.);
        float tail = max(0., span - radius);
        spark = position.xy * 2.6;
        center.xy += vec2(dir.y, -dir.x) * spark.x * radius
          + dir * (spark.y * (radius + tail*.66) - tail*.43);
        gl_Position = projectionMatrix * center;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec2 spark;
      varying vec3 heat;
      void main() {
        vec2 p = spark;
        p.x *= 1.27 - .32*clamp(p.y, -1., 1.);
        float d = length(p);
        float aa = clamp(fwidth(d)*.5,.064,.68);
        float body = (1. - smoothstep(.53-aa, .53+aa, d)) * min(1.,heat.r*1.35);
        float glow = max(0.,exp(-.84*dot(spark,spark))-.005);
        vec3 core = heat*vec3(1.54,.72,.53) + vec3(.35,.7,.65)*heat.g*(1.-smoothstep(.06,.61,d));
        gl_FragColor = vec4(core,body);
        #include <colorspace_fragment>
        gl_FragColor.rgb = gl_FragColor.rgb*body + glow*(1.-.6*body)*vec3(.383,.226,.12)*heat;
      }
    `,
  });
}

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
    const geometry = new THREE.PlaneGeometry(2, 2);
    this.mesh = new THREE.InstancedMesh(geometry, emberPaint(), EMBER_COUNT);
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
      const speed = _velocity.fromArray(this.vel, k).length();
      if (speed > .0001) _q.setFromUnitVectors(_axis, _velocity.multiplyScalar(1 / speed));
      else _q.identity();
      const s = this.size[i] * (age < .1 ? .6 + 4 * age : 1 - .85 * (age - .1) / .9);
      _m.compose(_p, _q, _s.set(s, s + Math.min(2.7*s, speed*.046), s));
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
  private readonly rock: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly halo: THREE.Sprite;
  private readonly flash: THREE.Sprite;
  private readonly texture: THREE.CanvasTexture;
  private readonly axis = new THREE.Vector3(.3, .2, 1).normalize();
  private readonly spinQ = new THREE.Quaternion();

  constructor(private readonly embers: TitanEmbers) {
    this.group.name = 'Titan magma rock';
    this.rock = new THREE.Mesh(rockGeometry(BOMB_RADIUS), moltenCrust());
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
    this.rock.material.uniforms.returned.value = back ? 1 : 0;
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

/** Give the original faces hot, irregular seams that turn with the rock. */
function moltenCrust(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { returned: { value: 0 } },
    toneMapped: false,
    vertexShader: /* glsl */`
      varying vec3 surface, face;
      void main() {
        surface = position;
        face = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float returned;
      varying vec3 surface, face;
      // Angular plates with continuous, warped edges in object space. The
      // gap between the nearest two sites closes along a fissure.
      float crust(vec3 p) {
        vec3 cell = floor(p), local = fract(p);
        vec2 best = vec2(8.);
        for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++) for (int k=-1;k<=1;k++) {
          vec3 corner = vec3(i,j,k);
          vec3 q = fract((cell+corner+vec3(9.,14.,7.))*vec3(.1737,.1357,.1461));
          q += dot(q, q.zxy+22.17);
          vec3 offset = corner + .12 + .76*fract((q.xxy+q.yxx)*q.zyz) - local;
          float d = dot(offset,offset);
          best = vec2(min(best.x,d),min(best.y,max(best.x,d)));
        }
        return sqrt(best.y)-sqrt(best.x);
      }
      void main() {
        vec3 n = normalize(face);
        float light = dot(n,normalize(vec3(-.7,.74,.47)));
        float rim = pow(1.-abs(n.z),2.);
        vec3 p = surface * 6.4;
        float fissure = dot(sin(p+sin(p.zxy*1.9)),vec3(.52,.36,.46));
        float flow = max(-.68, fissure + .58*sin(p.y*.45+p.z));
        float edge = crust(1.25*surface + .091*sin(p.zxy*.94 + .91*sin(p)) + .034*sin(2.24*p));
        float d = edge - .056 - .064*flow;
        float aa = clamp(.44*fwidth(d),.004,.074);
        float crack = 1.-smoothstep(-aa,aa,d);
        float lava = 1.-smoothstep(-.024,.26,d);
        vec3 ash = mix(vec3(.012,.003,.011),vec3(.131,.065,.081),smoothstep(-.49,1.,light));
        ash *= 1. + .31*fissure;
        vec3 rock = ash + lava*lava*vec3(.87,.038,.004);
        vec3 fire = mix(vec3(1.9,.41,.019),vec3(2.,.986,.32),smoothstep(-.51,1.28,flow));
        vec3 col = mix(rock, fire, crack) + rim * vec3(.98,.21,.012);
        col += returned * (vec3(.084,.029,.001) + lava*vec3(.52,.53,.19) + crack*vec3(.67,.69,.74));
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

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
