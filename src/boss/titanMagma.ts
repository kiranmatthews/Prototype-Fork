import * as THREE from 'three';

import { ProceduralFire } from '../fire-lab/procedural-fire';
import { stroke } from './lukeRecoil';
import { slimeDroplets } from './lukeSlime';

// The temple sparks and green cinders share one pool. All gameplay
// coordinates stay in the level frame, including a spin return.
const EMBER_COUNT = 224;
const EMBER_GRAVITY = 15;
const DRAG = 1.4;
const SPIT = 3, WAKE = 4, JET = 5;
const fromFace = (u: number) => 1-THREE.MathUtils.smoothstep(u,0,.18);
const launch = stroke([0,-.144],[.062,.186],[.132,-.077],[.207,.034],[.283,-.009],[.352,0]);
// Pin the near edge to the spin, then send the stretch back up the
// outgoing arc. Leave a smaller ripple in the shell after it releases.
const parry = stroke([0,0],[.032,-.31],[.045,-.274],[.086,.223],[.156,-.083],[.224,.034],[.314,0]);
const intoBite = (u: number) => THREE.MathUtils.smoothstep(u,.34,.982);
const BITE_DEPTH = 1.28;
// The last return is caught between his teeth, then spat out again.
// Compression runs across the bite even as the crust keeps turning.
const crunch = stroke([-.083,0],[-.044,.123],[-.013,.548],[.018,1],[.047,.61],
  [.089,-.16],[.12,-.071],[.156,.036],[.19,0]);
const HOT = new THREE.Color(1, .9, .45), WARM = new THREE.Color(1, .42, .08), COLD = new THREE.Color(.38, .06, .02);
const CORE = new THREE.Color(0xf6ff99), LIME = new THREE.Color(0x90fe24), JADE = new THREE.Color(0x158c4b);
const FOAM = new THREE.Color(0xf2fff1), SPRAY = new THREE.Color(0x8cffe0), MIST = new THREE.Color(0x194b64);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _axis = new THREE.Vector3(0, 1, 0), _forward = new THREE.Vector3(0,0,1);
const _velocity = new THREE.Vector3(), _c = new THREE.Color();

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
        float body = (1. - smoothstep(.53-aa, .53+aa, d)) * min(1.,max(heat.r,heat.g)*1.35);
        float glow = max(0.,exp(-.84*dot(spark,spark))-.005);
        vec3 core = heat*vec3(1.17,1.23,.96)+vec3(.39,.66,.53)*min(heat.r,heat.g)*(1.-smoothstep(.06,.61,d));
        gl_FragColor = vec4(core,body);
        #include <colorspace_fragment>
        gl_FragColor.rgb = gl_FragColor.rgb*body + glow*(1.-.6*body)*vec3(.356,.347,.191)*heat;
      }
    `,
  });
}

/** Sparks and cinders, pooled: one instanced draw. */
export class TitanEmbers {
  readonly mesh: THREE.InstancedMesh;
  private readonly pos = new Float32Array(EMBER_COUNT * 3);
  private readonly spark = new Uint8Array(EMBER_COUNT);
  private readonly start = new Float32Array(EMBER_COUNT*3);
  private readonly prev = new Float32Array(EMBER_COUNT * 3);
  private readonly vel = new Float32Array(EMBER_COUNT * 3);
  private readonly life = new Float32Array(EMBER_COUNT);
  private readonly span = new Float32Array(EMBER_COUNT);
  private readonly size = new Float32Array(EMBER_COUNT);
  private next = 0;
  private stepDt = 0;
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
  burst(x: number, y: number, z: number, count: number, speed: number, size = .2, up = 3, life = .9, stone = false): void {
    for (let n = 0; n < count; n++) {
      const i = this.next; this.next = (this.next + 1) % EMBER_COUNT;
      const a = this.random() * Math.PI * 2, b = this.random() * 2 - 1, r = Math.sqrt(1 - b * b), v = speed * (.35 + .65 * this.random());
      const k = i * 3;
      this.pos[k] = this.prev[k] = x; this.pos[k + 1] = this.prev[k + 1] = y; this.pos[k + 2] = this.prev[k + 2] = z;
      this.vel[k] = Math.cos(a) * r * v; this.vel[k + 1] = b * v + up * (.5 + this.random()); this.vel[k + 2] = Math.sin(a) * r * v * .6;
      this.spark[i] = Number(stone);
      this.span[i] = this.life[i] = life * (.55 + .7 * this.random());
      this.size[i] = size * (.6 + .8 * this.random());
    }
  }

  /** Throw a ragged fan out through the teeth. The first few frames
   * follow the moving bite. The outer flecks separate and fall first. */
  spit(at: THREE.Vector3, scale: number, residue = false): void {
    const count = residue ? 5 : Math.round(42*scale);
    for (let n=0; n<count; n++) {
      const i = this.next, k = i*3;
      this.next = (i+1)%EMBER_COUNT;
      // First the fine jets out of the corners, followed by the
      // heavy drops that fall between the teeth.
      const side = n%2 ? 1 : -1, jet = !residue && n%5 < 3;
      const a = jet ? (.55-this.random())*1.136-.27*side : Math.PI*(this.random()-.56);
      const speed = residue ? 3+this.random()*5 : Math.sqrt(scale)*
        (jet ? 12.8+this.random()*17.6 : 2.4+this.random()*12.6);
      const start = .013+.071*this.random();
      const vx = side*Math.cos(a)*speed, vy = Math.sin(a)*speed*.86+(residue ? .6 : .9);
      const vz = (residue ? 2 : 4)+this.random()*speed*.62;
      at.toArray(this.start,k);
      this.pos[k] = this.prev[k] = at.x + start*vx;
      this.pos[k+1] = this.prev[k+1] = at.y + start*vy;
      this.pos[k+2] = this.prev[k+2] = at.z + start*vz;
      this.vel[k] = vx; this.vel[k+1] = vy; this.vel[k+2] = vz;
      this.spark[i] = SPIT;
      this.span[i] = this.life[i] = (jet ? .214 : .35)+.434*this.random();
      this.size[i] = (jet ? .092 : .159)+.167*this.random();
    }
  }

  /** Flick a pinch of the hot crust off either side of the contact.
   * These sparks share the return's clock while the simulation pauses. */
  parry(at: THREE.Vector3, tilt: number): void {
    const sin = Math.sin(tilt), cos = Math.cos(tilt);
    for (let n=0; n<14; n++) {
      const i = this.next, k = i*3;
      this.next = (i+1)%EMBER_COUNT;
      const side = n%2 ? 1 : -1, speed = 7+this.random()*14;
      const dx = side*(.65+.388*this.random()), dy = -1.09+.327*this.random();
      const vx = side*speed, vy = speed*(this.random()-.281)*.912;
      this.pos[k] = this.prev[k] = at.x+dx*cos-dy*sin;
      this.pos[k+1] = this.prev[k+1] = at.y+dx*sin+dy*cos;
      this.pos[k+2] = this.prev[k+2] = at.z+.71*this.random();
      this.vel[k] = vx*cos-vy*sin;
      this.vel[k+1] = vx*sin+vy*cos;
      this.vel[k+2] = 2+this.random()*6;
      this.spark[i] = WAKE;
      this.start[k] = 0;
      this.span[i] = this.life[i] = .167+.219*this.random();
      this.size[i] = .089+.093*this.random();
    }
  }

  /** The initial spray leaves with the shot. Its source is on the
   * drawn nose (or teeth), which can be well away from the fixed rig. */
  sneeze(x: number, y: number, z: number, flight: number): void {
    const first = this.next;
    this.burst(x,y,z,10,7,.25,1,.7);
    for (let n=0; n<10; n++) this.jet((first+n)%EMBER_COUNT,0,flight);
  }

  private jet(i: number, progress: number, flight: number): void {
    this.spark[i] = JET;
    this.start[3*i] = progress;
    this.start[3*i+1] = flight;
  }

  /** Steer the last cinders of a return into the same animated mouth
   * as the rock. They burn out in the flash as the spray takes over. */
  trail(at: THREE.Vector3, progress: number, flight: number, back: boolean): void {
    const i = this.next;
    this.burst(at.x,at.y,at.z,1,back ? 4.7 : 1.2,.22,.6,back ? .314 : .5);
    if (!back) {
      if (fromFace(progress) > 0) this.jet(i,progress,flight);
      return;
    }
    this.spark[i] = WAKE;
    this.start[3*i] = intoBite(progress);
    this.span[i] = this.life[i] = Math.min(this.span[i],(1-progress)*flight+.065);
  }

  /** A kick of water off the bowl, or the skater landing on the lit palm.
   * Start the first spray a little apart so the hit pause catches a fan. */
  impact(x: number, y: number, bowl: boolean): void {
    const count = bowl ? 28 : 17;
    for (let n = 0; n < count; ++n) {
      const i = this.next, k = i*3, side = n%2 ? 1 : -1;
      this.next = (i+1)%EMBER_COUNT;
      const height = this.random(), wide = .49+.51*this.random();
      const dx = side*wide*(bowl ? 11.5 : 9.2);
      const dy = (bowl ? 3 : 2.6)+height*(bowl ? 8 : 6);
      const f = .019+.058*this.random();
      this.pos[k] = this.prev[k] = x+dx*f+side*(bowl ? 1.91 : .57);
      this.pos[k+1] = this.prev[k+1] = y+dy*f;
      this.pos[k+2] = this.prev[k+2] = .2+1.5*this.random();
      this.vel[k] = dx; this.vel[k+1] = dy; this.vel[k+2] = 5*this.random()-2;
      this.spark[i] = bowl ? 2 : 0;
      this.span[i] = this.life[i] = (bowl ? .41 : .27)*(.53+.74*this.random());
      this.size[i] = (.137+.126*this.random())*(bowl ? .77 : .705);
    }
  }

  update(dt: number): void {
    this.stepDt = dt;
    const drag = Math.exp(-dt * DRAG);
    for (let i = 0; i < EMBER_COUNT; i++) {
      const k = i * 3;
      this.prev[k] = this.pos[k]; this.prev[k + 1] = this.pos[k + 1]; this.prev[k + 2] = this.pos[k + 2];
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.spark[i] >= SPIT) continue; // Sample at display time below.
      this.vel[k] *= drag; this.vel[k + 2] *= drag;
      this.vel[k + 1] = this.vel[k + 1] * drag - EMBER_GRAVITY * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
    }
  }

  /** Every ember out at once (a reset). */
  clear(): void { this.life.fill(0); this.present(1); }

  present(alpha: number, lips?: THREE.Vector3, impactLead = 0, origin?: THREE.Vector3): void {
    let any = false;
    for (let i = 0; i < EMBER_COUNT; i++) {
      const k = i * 3, left = this.life[i];
      if (left <= 0) { _m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, _m); continue; }
      any = true;
      let age = 1 - left / Math.max(1e-3, this.span[i]);
      _p.set(this.prev[k] + (this.pos[k] - this.prev[k]) * alpha, this.prev[k + 1] + (this.pos[k + 1] - this.prev[k + 1]) * alpha,
        this.prev[k + 2] + (this.pos[k + 2] - this.prev[k + 2]) * alpha);
      _velocity.fromArray(this.vel,k);
      if (lips && this.spark[i] >= SPIT) {
        // Share the jaw's clock through hit-stop. Evaluate the same
        // drag and gravity from launch so a held frame can be redrawn
        // without advancing, or rewinding, the individual droplets.
        const seconds = Math.max(0,this.span[i]-left-(1-alpha)*this.stepDt)+impactLead;
        age = Math.min(1,seconds/this.span[i]);
        const drag = Math.exp(-DRAG*seconds);
        const travel = (1-drag)/DRAG;
        _p.addScaledVector(_velocity,travel);
        _p.y -= EMBER_GRAVITY*(seconds-travel)/DRAG;
        _velocity.multiplyScalar(drag);
        _velocity.y -= EMBER_GRAVITY*travel;
        if (this.spark[i] === JET) {
          if (origin) {
            const follow = fromFace(this.start[k]+seconds/this.start[k+1]);
            _p.x += (origin.x-this.pos[k])*follow;
            _p.y += (origin.y-this.pos[k+1])*follow;
            _p.z += (origin.z-this.pos[k+2])*follow;
          }
        } else if (this.spark[i] === SPIT) {
          const follow = 1-THREE.MathUtils.smoothstep(seconds,.035,.231);
          _p.x += (lips.x-this.start[k])*follow;
          _p.y += (lips.y-this.start[k+1])*follow;
          _p.z += (lips.z+1.38-this.start[k+2])*follow;
        } else {
          const contact = this.start[k];
          _p.x += (lips.x-this.pos[k])*contact;
          _p.y += (lips.y-this.pos[k+1])*contact;
          _p.z += (lips.z+BITE_DEPTH-this.pos[k+2])*contact;
        }
      }
      const speed = _velocity.length();
      if (speed > .0001) _q.setFromUnitVectors(_axis, _velocity.multiplyScalar(1 / speed));
      else _q.identity();
      const fade = this.spark[i] >= SPIT ? 1-THREE.MathUtils.smoothstep(age,.72,1) : 1;
      const s = fade * this.size[i] * (age < .1 ? .6 + 4 * age : 1 - .85 * (age - .1) / .9);
      _m.compose(_p, _q, _s.set(s, s + Math.min(2.7*s, speed*.046), s));
      this.mesh.setMatrixAt(i, _m);
      const water = this.spark[i] === 2, stone = this.spark[i] === 1;
      const warm = water ? SPRAY : stone ? WARM : LIME;
      if (age < .35) _c.copy(water ? FOAM : stone ? HOT : CORE).lerp(warm, age/.35);
      else _c.copy(warm).lerp(water ? MIST : stone ? COLD : JADE, (age-.35)/.65);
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

/** A molten lump of snot. The sneeze launches it and a spin sends it back. */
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
  private prevGrow = 0;
  private spin = 0;
  private prevSpin = 0;
  private readonly bite = new THREE.Group();
  private spinRate = 0;
  private tilt = 0;
  private boomT = 0;
  private readonly rock: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly drops = slimeDroplets(4);
  private readonly halo: THREE.Sprite;
  private readonly flash: THREE.Sprite;
  private readonly texture: THREE.CanvasTexture;
  private readonly flame?: ProceduralFire;
  private readonly trail = new THREE.Vector3();
  private readonly incoming = new THREE.Quaternion();
  /** Animated attachment point for the first few sparks. */
  readonly origin = new THREE.Vector3();
  private mouthHit = false;
  private readonly axis = new THREE.Vector3(.3, .2, 1).normalize();
  private readonly spinQ = new THREE.Quaternion();

  constructor(private readonly embers: TitanEmbers) {
    this.group.name = 'Luke • sneeze volley';
    if (typeof WebGL2RenderingContext !== 'undefined') {
      const fire = this.flame = new ProceduralFire('wisp', 275);
      const ink = fire.uniforms.inks.value;
      ink[0].setHex(0x00a638); ink[1].setHex(0x72ff09); ink[2].setHex(0xf6ff8a);
      fire.uniforms.speed.value = 1.47;
      this.group.add(fire);
    }
    this.rock = new THREE.Mesh(rockGeometry(BOMB_RADIUS), moltenCrust());
    this.rock.name = 'Molten snot';
    this.texture = glowTexture();
    const halo = new THREE.SpriteMaterial({ map: this.texture, color: 0x76ff31, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false });
    this.halo = new THREE.Sprite(halo);
    this.halo.renderOrder = 8;
    const flash = new THREE.SpriteMaterial({ map: this.texture, color: 0xcaff76, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
    this.flash = new THREE.Sprite(flash);
    this.flash.renderOrder = 9;
    this.flash.visible = false;
    this.drops.count = 4;
    for (let i=0; i<4; ++i) this.drops.setColorAt(i,_c.setScalar(0));
    this.bite.add(this.rock);
    this.group.add(this.bite, this.halo, this.flash, this.drops);
    this.group.visible = false;
  }

  /** Stage anchor for the lob. The drawn lump clings to a nostril. */
  hold(at: THREE.Vector3, grow: number): void {
    this.prevGrow = this.state === 'held' ? this.grow : 0;
    if (this.state !== 'held') {
      if (this.state !== 'back') this.spin = this.prevSpin = 0;
      this.state = 'held'; this.t = 0; this.prev.copy(at); this.spinRate = 2;
    }
    this.pos.copy(at); this.grow = THREE.MathUtils.clamp(grow, 0, 1);
  }

  /** Lob from the current position to `to` in `flight` seconds, arcing `lift` over the straight line. */
  throwAt(to: THREE.Vector3, flight: number, lift: number): void {
    this.state = 'fly'; this.t = 0; this.grow = 1;
    this.from.copy(this.pos); this.to.copy(to); this.flight = flight; this.lift = lift;
    this.spinRate = 7;
  }

  private wakeDirection(u: number): THREE.Vector3 {
    const v = this.trail.subVectors(this.from,this.to);
    v.y -= 4*this.lift*(1-2*u);
    v.z *= .43;
    return v.normalize().lerp(_axis,.113).normalize();
  }

  /** Batted back from where it is to `to` (his mouth) in `flight` seconds: white hot, spinning hard. */
  sendBack(to: THREE.Vector3, flight: number, rider: THREE.Vector3): void {
    // Take the tangent before replacing the flight. A parry can
    // arrive without a draw of the last few incoming frames.
    this.incoming.setFromUnitVectors(_axis,this.wakeDirection(Math.min(1,this.t/this.flight)));
    this.state = 'back'; this.t = 0;
    this.from.copy(this.pos); this.to.copy(to); this.flight = flight; this.lift = 1.5;
    this.spinRate = -22;
    this.tilt = THREE.MathUtils.clamp(Math.atan2(rider.x-this.pos.x,Math.max(.7,this.pos.y-rider.y-.9)),-.66,.66);
    this.embers.parry(this.pos,this.tilt);
  }

  /** Take the squash out of the pause, returning the borrowed time
   * before the jaw can close on the incoming rock. Only the surface
   * and sparks share this offset. The lob stays on its fixed clock. */
  returnLead(alpha: number, dt: number, held: number): number {
    return .63*Math.min(.07,held)*(1-THREE.MathUtils.smoothstep(this.t-(1-alpha)*dt,0,.216));
  }

  /** Steer a returning rock's end to where his mouth is now. */
  retarget(to: THREE.Vector3): void { if (this.state === 'back') this.to.copy(to); }

  /** The volley can end in the moving jaw or against the stonework. */
  explode(scale = 1, at = this.pos): void {
    this.mouthHit = this.state === 'back';
    this.state = 'boom'; this.t = 0; this.boomT = 0;
    if (this.mouthHit) this.embers.spit(at,scale);
    else {
      this.embers.burst(at.x, at.y, at.z, Math.round(46 * scale), 13 * scale, .3, 5, 1.1);
      this.embers.burst(at.x, at.y, at.z, Math.round(20 * scale), 5, .5, 2, .7);
    }
  }

  clear(): void { this.state = 'off'; this.t = 0; this.group.visible = false; }

  /** One fixed step. Returns 'landed' when a shot reaches its mark and 'arrived' when a returned one
   * reaches his mouth (the encounter decides what that does). */
  step(dt: number): 'landed' | 'arrived' | null {
    this.prev.copy(this.pos);
    this.t += dt;
    this.prevSpin = this.spin;
    this.spin += this.spinRate * dt;
    if (this.state === 'fly' || this.state === 'back') {
      const u = Math.min(1, this.t / this.flight);
      this.pos.lerpVectors(this.from, this.to, u);
      this.pos.y += 4 * this.lift * u * (1 - u);
      // Take the lob out in front of the muzzle. The parry, landing and
      // trajectory run in the same XY plane as the rider. The sparks follow
      // the actual depth of the lump on its way across the face.
      if (this.state === 'fly') this.pos.z = (1-u)*(4.23+2.5*u);
      else this.pos.z += 2.15*Math.sin(Math.PI*u);
      if (this.t > .04) this.embers.trail(this.pos,u,this.flight,this.state === 'back');
      if (u >= 1) return this.state === 'fly' ? 'landed' : 'arrived';
      return null;
    }
    if (this.state === 'boom') {
      this.boomT += dt;
      if (this.boomT > .5) this.clear();
    }
    return null;
  }

  present(alpha: number, time: number, nostril: THREE.Vector3, lips: THREE.Vector3,
    extra: boolean, dt: number, impactLead = 0, catchTime = -10): void {
    const on = this.state !== 'off';
    this.group.visible = on;
    if (!on) return;
    const boom = this.state === 'boom', held = this.state === 'held', back = this.state === 'back';
    const age = Math.max(0,this.t-(1-alpha)*dt);
    const u = Math.min(1,age/this.flight);
    const strikeAge = back ? age+impactLead : age;
    this.drops.visible = this.rock.visible = this.halo.visible = !boom;
    this.flash.visible = boom;
    const centre = this.group.position.lerpVectors(this.prev,this.pos,alpha);
    if (this.flame) this.flame.visible = !boom;
    if (boom) {
      const k = Math.min(1,(age+(this.mouthHit ? impactLead : 0))/.5);
      if (this.mouthHit) {
        centre.copy(lips).z += 1.84;
      }
      this.flash.scale.setScalar((this.mouthHit ? 6.26 : 3.4) + 12.1*Math.sqrt(k));
      this.flash.material.opacity = (1-k)*(1-k)*(this.mouthHit ? 1-THREE.MathUtils.smoothstep(k,.05,.51) : 1);
      return;
    }
    const growth = held ? THREE.MathUtils.lerp(this.prevGrow,this.grow,alpha) : 1;
    const load = THREE.MathUtils.smoothstep(growth,.05,.92);
    const size = .046+.954*load;
    // Ease from the animated nostril into the unchanged parry trajectory.
    // On a return meet the real jaw. The fast last lob comes off his teeth.
    const contact = back ? intoBite(u) : held ? 1 : fromFace(u);
    // Keep the little tremor on a continuous clock through take-off.
    // The flight clock starts over at launch and again at a parry.
    const cling = held ? load : 1-THREE.MathUtils.smoothstep(age,0,.121);
    if (extra || back) {
      this.origin.copy(lips);
      this.origin.z += BITE_DEPTH;
    } else {
      this.origin.copy(nostril);
      this.origin.y -= .18+size*1.064+.092*cling*Math.sin(time*13.7);
      this.origin.z += .394+size*1.014;
    }
    centre.lerp(this.origin,contact);
    const pinch = crunch(catchTime);
    const shake = .06*cling*Math.cos(time*14);
    const give = back || extra ? 0 : shake+
      (held ? -.144*THREE.MathUtils.smoothstep(growth,.811,.953) : launch(age));
    centre.y += .326*pinch;
    centre.z -= .486*pinch;
    // Start flecks on the squeezed surface during the spit-back, too.
    this.origin.y += .326*pinch;
    this.origin.z -= .486*pinch;
    const yieldY = back ? parry(strikeAge) : 0;
    const lean = this.tilt*(1-THREE.MathUtils.smoothstep(strikeAge,.041,.105));
    const anchor = this.radius*Math.min(0,yieldY)*(1-THREE.MathUtils.smoothstep(strikeAge,.041,.071));
    centre.x -= Math.sin(lean)*anchor;
    centre.y += Math.cos(lean)*anchor;
    // Work in the impact plane while the seams keep turning underneath.
    // Equal area on both transverse axes keeps the volume of the rock.
    const breadth = 1/Math.sqrt(1+yieldY);
    this.bite.rotation.z = (back ? lean : 0) - .183*pinch;
    this.bite.scale.set(breadth+.216*pinch,1+yieldY-.48*pinch,breadth+.106*pinch);
    const girth = size/Math.sqrt(1+give);
    this.rock.scale.set(girth,size*(1+give),girth);
    const spin = THREE.MathUtils.lerp(this.prevSpin,this.spin,alpha);
    this.spinQ.setFromAxisAngle(this.axis,spin-(back ? 10*impactLead : 0));
    this.rock.quaternion.copy(this.bite.quaternion).invert().multiply(this.spinQ);
    const struck = back ? THREE.MathUtils.smoothstep(strikeAge,0,.031) : 0;
    const warmth = back ? struck : extra ? 1-THREE.MathUtils.smoothstep(catchTime,0,.086) : 0;
    const pulse = .936+.064*THREE.MathUtils.lerp(Math.sin(time*14),Math.sin(time*21),warmth);
    this.rock.material.uniforms.returned.value = warmth;
    this.rock.material.uniforms.mucus.value = held ? 1 : contact*(1-warmth);
    this.halo.material.color.setHex(0x79ff18).lerp(_c.setHex(0xc5ff83),warmth);
    this.halo.material.opacity = (.478+.155*warmth)*pulse;
    this.halo.scale.setScalar(size*(5.2+warmth)*pulse);
    if (this.flame) {
      // Orient the original Fire Lab wisp along the tangent to the lob.
      const fire = this.flame;
      const velocity = this.wakeDirection(u);
      // Fold in the incoming tail, turn it inside the crust and
      // stretch a new one out behind the hard return. Keep the drops
      // on that same arc, even through the pause at the board.
      const fold = back ? 1-THREE.MathUtils.smoothstep(strikeAge,0,.049) : 0;
      const grow = THREE.MathUtils.smoothstep(strikeAge,back ? .061 : 0,back ? .156 : .135);
      const wake = held ? 0 : fold+grow;
      const wick = size*(1-.99*THREE.MathUtils.smoothstep(catchTime,-.102,0)
        *(1-THREE.MathUtils.smoothstep(catchTime,.037,.128)));
      fire.scale.set(wick*1.63,wick*(.41+(1.167+.313*struck)*wake),wick*1.63);
      fire.quaternion.setFromUnitVectors(_axis,velocity);
      if (back) fire.quaternion.slerp(this.incoming,1-THREE.MathUtils.smoothstep(strikeAge,.029,.093));
      else if (!extra) fire.quaternion.slerp(_q.identity(),1-wake);
      fire.position.copy(_axis).applyQuaternion(fire.quaternion).multiplyScalar(.44*size*(back ? wake : 1));
      fire.update(back ? time+impactLead : time);
      // A wet edge survives the crust. Pull two beads into the flame,
      // then pinch them off on slightly different beats. Align this
      // wake with the lob so a parry reverses it with the rock.
      const liquid = this.drops;
      liquid.quaternion.copy(fire.quaternion);
      liquid.scale.setScalar(wick*(back ? .39+.61*wake : 1));
      for (let i=0; i<4; ++i) {
        const side = i%2 ? 1 : -1;
        const phase = time*(i%2 ? 2.18 : 3.17) + .571*i;
        const wobble = Math.sin(phase*6.283);
        const k = i < 2 ? 0 : phase%1;
        const radius = (i < 2 ? .286+.041*wobble : .187*Math.sin(Math.PI*k))*(1-.24*struck);
        const reach = THREE.MathUtils.lerp(-.621,.82+1.68*k,extra ? 1 : wake)+.139*wobble;
        const length = radius*(1.52+(1.13+.44*wobble)*wake);
        _p.set(side*(.893+.343*k+.084*wobble),reach,.41+.21*Math.cos(phase*6.283));
        _q.setFromAxisAngle(_forward,-side*(.378+.13*wobble));
        liquid.setMatrixAt(i,_m.compose(_p,_q,_s.set(radius,length,radius)));
      }
      liquid.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.flame?.dispose();
    this.drops.geometry.dispose();
    (this.drops.material as THREE.Material).dispose();
    this.drops.dispose();
    this.group.removeFromParent();
    this.rock.geometry.dispose(); this.rock.material.dispose();
    this.halo.material.dispose(); this.flash.material.dispose();
    this.texture.dispose();
  }
}

/** Give the original faces hot, irregular seams that turn with the rock. */
function moltenCrust(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { returned: { value: 0 }, mucus: { value: 0 } },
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
      uniform float returned, mucus;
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
        float d = edge - .053 - .083*flow;
        float aa = clamp(.44*fwidth(d),.004,.074);
        float film = smoothstep(-.3,1.08,-flow+.21*sin(p.x+.54*p.z));
        float crack = (1.-smoothstep(-aa,aa,d))*(1.-.883*film);
        float lava = 1.-smoothstep(-.024,.26,d);
        // Glassy jade lobes with hot yellow-green cracks. The hanging
        // glob is wetter and more translucent before the sneeze bakes it.
        vec3 ash = mix(vec3(.002,.035,.019),vec3(.133,.384,.017),smoothstep(-.36,1.,light));
        ash *= 1.+.25*fissure;
        vec3 rock = ash + lava*lava*vec3(.098,.603,.004);
        vec3 fire = mix(vec3(.38,1.64,.018),vec3(1.22,2.,.241),smoothstep(-.51,1.28,flow));
        vec3 col = mix(rock,fire,crack)+rim*vec3(.217,.826,.013);
        float wet = max(0.,dot(normalize(vec3(-.45,.66,.81)),n));
        vec3 skin = mix(vec3(.018,.159,.004),vec3(.443,.982,.045),smoothstep(-.94,.62,light));
        col = mix(col,skin+.43*rim*vec3(.17,1.,.47),.734*mucus+.33*film*(1.-mucus));
        col += vec3(.71,.943,.62)*pow(wet,33.)*(.38+mucus*.814);
        col += returned*(vec3(.036,.114,.147)+lava*vec3(.16,.5,.39)+crack*vec3(.63,.78,.81));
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
