import * as THREE from 'three';
import {DEFAULT_SKATEBOARD_SETTINGS, type SkateboardSettingsValue} from './skateboard/settings';

/** Shopify's lengths are its park's metres; BoneMan's world is 1.6 of them to
 * the metre (`src/shopifySkate/riderScale.ts`). */
const PARK = 1.6;
/** Shopify's grind look (`ple` in its World chunk): sparks a metre of rail,
 * their speed as a share of the board's, how far up they are kicked, how long
 * they last, how long a streak they draw and how wide and bright they are. */
const LOOK = {density: 50 / PARK, speedScale: .65, kickUp: .5, duration: .25, stretch: .01, width: .015 * PARK, brightness: 3};
/** Its emitter's limits: sparks in the pool, most in one frame and one second,
 * the fastest board speed they take (m/s), and how they are scattered. */
const POOL = 384, MOST_A_FRAME = 24, MOST_A_SECOND = 1000, FASTEST = 20 * PARK;
const SPEED_SPREAD = 1, SIDE = .25, SCATTER = .5, JITTER = .02 * PARK, LIFE_LEAST = .4, LIFE_SPREAD = 1.1;
/** A contact this far over the rail, or this far to one side of it, strikes nothing. */
const LIFT = .12 * PARK, ACROSS = .1 * PARK;
/** Its nose and tail are this far past the axles along the board. */
const TIP = .1 * PARK;
/** A spark's flight in its shader: air drag (1/s), gravity (m/s²) and the wobble it flies with (m). */
const DRAG = 3.75, GRAVITY = 9.8 * PARK, WOBBLE = .05 * PARK;
/** Never spawned. */
const NEVER = -1e9;
/** The clock is wound back before single precision coarsens a spark's age. */
const REWIND = 900;

type Contact = 'nose' | 'frontTruck' | 'center' | 'backTruck' | 'tail';
/** The support his grind animation names, as the point of the board that strikes. */
const CONTACTS: Record<string, Contact> = {
  'front-truck': 'frontTruck', 'rear-truck': 'backTruck', 'nose-tip': 'nose', 'tail-tip': 'tail', deck: 'center', griptape: 'center',
};

const VERTEX = /* glsl */`
uniform float time;
uniform float size;
uniform float streak;
uniform vec3 camVel;
uniform vec3 camSpin;
attribute vec4 sparkSpawn;
attribute vec4 sparkVel;
attribute vec4 sparkSeed;
varying vec2 vAt;
varying float vAspect;
varying float vFade;
const float TAU = 6.283185307179586;
vec3 flight(float age, float fall, float sway, vec3 rate) {
  float gone = 1.0 - exp(-${DRAG.toFixed(2)} * age);
  vec3 wobble = vec3(sin(age * rate.x + sparkSeed.y * TAU), sin(age * rate.y + sparkSeed.z * TAU), sin(age * rate.z + sparkSeed.x * TAU)) * sway * gone;
  return sparkSpawn.xyz + sparkVel.xyz * (gone / ${DRAG.toFixed(2)}) + wobble - vec3(0.0, fall * 0.5 * age * age, 0.0);
}
void main() {
  float life = max(sparkVel.w, 0.001);
  float spent = clamp((time - sparkSpawn.w) / life, 0.0, 1.0);
  float alive = spent < 1.0 ? 1.0 : 0.0;
  float age = spent * life;
  float fall = mix(0.45, 1.25, sparkSeed.y) * ${GRAVITY.toFixed(3)};
  float sway = mix(0.4, 1.6, sparkSeed.w) * ${WOBBLE.toFixed(3)};
  vec3 rate = vec3(mix(0.6, 1.5, sparkSeed.x), mix(0.6, 1.5, sparkSeed.y), mix(0.6, 1.5, sparkSeed.z)) * 10.0;
  vec3 head = flight(age, fall, sway, rate);
  // The streak: where it was a moment ago, as the camera's own travel leaves it on the screen.
  float held = max(streak, 1e-4);
  float back = (1.0 - exp(-age / held)) * held;
  vec3 lens = camVel + cross(camSpin, head - cameraPosition);
  vec3 tail = flight(max(age - back, 0.0), fall, sway, rate) + lens * back;
  vec3 drawn = head - tail;
  float reach = length(drawn);
  vec3 going = sparkVel.xyz * exp(-${DRAG.toFixed(2)} * age) - vec3(0.0, fall * age, 0.0) - lens;
  vec3 axis = reach > 1e-5 ? drawn / max(reach, 1e-6) : going / max(length(going), 1e-5);
  float halfWidth = mix(0.35, 2.4, sparkSeed.z * sparkSeed.z) * (size * 0.5);
  float halfLength = max(reach * 0.5, halfWidth);
  vec3 centre = (head + tail) * 0.5;
  float flicker = sin(age * mix(25.0, 60.0, sparkSeed.z) + sparkSeed.w * TAU) * 0.5 + 0.5;
  vFade = (1.0 - smoothstep(0.6, 1.0, spent)) * mix(0.6, 1.4, sparkSeed.w) * mix(1.0, flicker, 0.5) * alive;
  vec3 across = cross(axis, cameraPosition - centre);
  across /= max(length(across), 1e-5);
  vec3 world = centre + axis * (position.y * 2.0 * halfLength * alive) + across * (position.x * 2.0 * halfWidth * alive);
  vAspect = halfLength / halfWidth;
  vAt = position.xy * 2.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const FRAGMENT = /* glsl */`
uniform float brightness;
uniform vec3 rim;
uniform vec3 core;
varying vec2 vAt;
varying float vAspect;
varying float vFade;
void main() {
  // A capsule: round at both ends, however long the streak.
  float along = max(abs(vAt.y * vAspect) - (vAspect - 1.0), 0.0);
  float d = length(vec2(vAt.x, along));
  float edge = 1.0 - smoothstep(0.55, 1.0, d);
  float heart = 1.0 - smoothstep(0.0, 0.85, d);
  vec3 colour = mix(rim, core, heart * heart) * brightness;
  gl_FragColor = vec4(colour * (edge * edge * vFade), 0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The rail under his board this frame: its line where he grinds it, and which way along it he travels. */
export interface GrindSparkRail { tangent: THREE.Vector3; dir: number }

/** Shopify's rail sparks, for the main game.
 *
 * A grind strikes sparks from the point of the board that rides the rail: the
 * trailing truck in a 50-50, the loaded truck in a nose or 5-0 grind, the deck
 * in a slide. They come by the distance ground, 50 to Shopify's metre, thrown
 * back along his travel at about two thirds of his speed, kicked up and
 * scattered, and each flies for a tenth to three eighths of a second under its
 * own drag, gravity and wobble, drawn as a short hot streak that flickers out.
 * The emitter and the flight are Shopify's (`vp` and the `grind` look of `cp`
 * in its World chunk), with its lengths enlarged to BoneMan's world. Shopify
 * hands its sparks its own skater's axle bones; here they are his board's own
 * truck lines, as the Shopify page hands them over for him (`BoardSparks`). */
export class GrindSparks {
  readonly mesh: THREE.Mesh;
  private readonly spawn = new Float32Array(POOL * 4);
  private readonly velocity = new Float32Array(POOL * 4);
  private readonly spawnAttribute: THREE.InstancedBufferAttribute;
  private readonly velocityAttribute: THREE.InstancedBufferAttribute;
  private readonly material: THREE.ShaderMaterial;
  private next = 0;
  private dirty = false;
  private clock = 0;
  private until = -Infinity;
  private snap = -1;
  private emitting = false;
  private contact: Contact = 'center';
  private owed = 0;
  private haveCamera = false;
  private readonly cameraAt = new THREE.Vector3();
  private readonly cameraWas = new THREE.Vector3();
  private readonly cameraTurn = new THREE.Quaternion();
  private readonly cameraTurned = new THREE.Quaternion();
  private readonly front = new THREE.Vector3();
  private readonly back = new THREE.Vector3();
  private readonly centre = new THREE.Vector3();
  private readonly centreWas = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly pointWas = new THREE.Vector3();
  private readonly rail = new THREE.Vector3();
  private readonly backward = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly thrown = new THREE.Vector3();
  private readonly scatter = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  /** Sparks struck since it was made, for the browser checks. */
  struck = 0;

  constructor() {
    const seeds = new Float32Array(POOL * 4);
    for (let i = 0; i < POOL; i++) {
      this.spawn[i * 4 + 3] = NEVER; this.velocity[i * 4 + 3] = 1;
      for (let k = 0; k < 4; k++) seeds[i * 4 + k] = Math.random();
    }
    const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1) as unknown as THREE.InstancedBufferGeometry);
    geometry.instanceCount = POOL;
    this.spawnAttribute = new THREE.InstancedBufferAttribute(this.spawn, 4).setUsage(THREE.DynamicDrawUsage);
    this.velocityAttribute = new THREE.InstancedBufferAttribute(this.velocity, 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('sparkSpawn', this.spawnAttribute);
    geometry.setAttribute('sparkVel', this.velocityAttribute);
    geometry.setAttribute('sparkSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: {
        time: {value: 0}, size: {value: LOOK.width}, streak: {value: LOOK.stretch}, brightness: {value: LOOK.brightness},
        camVel: {value: new THREE.Vector3()}, camSpin: {value: new THREE.Vector3()},
        rim: {value: new THREE.Color('#ffb545')}, core: {value: new THREE.Color('#fffbee')},
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.name = 'grind-sparks';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
  }

  /** Put every spark out: a respawn, a warp, a new level. */
  clear(): void {
    for (let i = 0; i < POOL; i++) this.spawn[i * 4 + 3] = NEVER;
    this.dirty = true; this.until = -Infinity; this.emitting = false; this.owed = 0;
  }

  private strike(at: THREE.Vector3, speed: number): void {
    const thrown = this.thrown, scatter = this.scatter;
    thrown.copy(this.backward).addScaledVector(this.side, (Math.random() * 2 - 1) * SIDE);
    thrown.y += Math.random() * LOOK.kickUp;
    thrown.normalize();
    scatter.set(Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1).normalize();
    thrown.lerp(scatter, SCATTER * Math.random()).normalize();
    const pace = speed * LOOK.speedScale * (1 - SPEED_SPREAD * .5 + Math.random() * SPEED_SPREAD);
    const life = LOOK.duration * (LIFE_LEAST + LIFE_SPREAD * Math.random());
    const i = this.next * 4;
    this.next = (this.next + 1) % POOL;
    this.spawn[i] = at.x + (Math.random() * 2 - 1) * JITTER;
    this.spawn[i + 1] = at.y + Math.random() * JITTER;
    this.spawn[i + 2] = at.z + (Math.random() * 2 - 1) * JITTER;
    this.spawn[i + 3] = this.clock;
    this.velocity[i] = thrown.x * pace; this.velocity[i + 1] = thrown.y * pace; this.velocity[i + 2] = thrown.z * pace;
    this.velocity[i + 3] = life;
    this.until = Math.max(this.until, this.clock + life);
    this.dirty = true;
    this.struck++;
  }

  /** The camera's own travel and turning, which the streaks are drawn against. */
  private measure(camera: THREE.Camera, dt: number): void {
    const velocity = this.material.uniforms.camVel.value as THREE.Vector3, spin = this.material.uniforms.camSpin.value as THREE.Vector3;
    camera.getWorldPosition(this.cameraAt); camera.getWorldQuaternion(this.cameraTurn);
    if (this.haveCamera && dt > 1e-6) {
      velocity.copy(this.cameraAt).sub(this.cameraWas).divideScalar(dt);
      const turned = this.cameraTurned.invert().premultiply(this.cameraTurn);
      if (turned.w < 0) turned.set(-turned.x, -turned.y, -turned.z, -turned.w);
      const sine = Math.sqrt(turned.x * turned.x + turned.y * turned.y + turned.z * turned.z), angle = 2 * Math.atan2(sine, turned.w);
      spin.set(turned.x, turned.y, turned.z).multiplyScalar(angle / (Math.max(sine, 1e-9) * dt));
      // (a cut: no streak is drawn against it)
      if (velocity.lengthSq() > 1600 * PARK * PARK || spin.lengthSq() > 400) { velocity.set(0, 0, 0); spin.set(0, 0, 0); }
    } else { velocity.set(0, 0, 0); spin.set(0, 0, 0); }
    this.cameraWas.copy(this.cameraAt); this.cameraTurned.copy(this.cameraTurn); this.haveCamera = true;
  }

  /** The rail's height under a point of the board, from where the board rides it. */
  private railY(point: THREE.Vector3): number {
    const rail = this.rail, flat = Math.hypot(rail.x, rail.z);
    if (flat <= 1e-6) return this.at.y;
    return this.at.y + ((point.x - this.at.x) * rail.x + (point.z - this.at.z) * rail.z) / flat * rail.y / flat;
  }

  private contactPoint(contact: Contact, out: THREE.Vector3): THREE.Vector3 {
    switch (contact) {
      case 'frontTruck': return out.copy(this.front);
      case 'backTruck': return out.copy(this.back);
      case 'nose': return out.copy(this.front).addScaledVector(this.axis, TIP);
      case 'tail': return out.copy(this.back).addScaledVector(this.axis, -TIP);
      default: return out.copy(this.centre);
    }
  }

  /** Once a frame, after his board is posed for it. `snap` changes whenever he is placed somewhere new.
   * `board` is the board as it is drawn, and `rail` what it grinds: null while there is none, and on a
   * rail that strikes no sparks (a rope). */
  update(camera: THREE.Camera, dt: number, snap: number, board: THREE.Object3D | null, rail: GrindSparkRail | null): void {
    const step = Math.min(Math.max(dt, 0), .1);
    this.clock += step;
    if (this.clock > REWIND) {
      for (let i = 0; i < POOL; i++) if (this.spawn[i * 4 + 3] > NEVER) this.spawn[i * 4 + 3] -= REWIND;
      this.clock -= REWIND; this.until -= REWIND; this.dirty = true;
    }
    this.material.uniforms.time.value = this.clock;
    this.measure(camera, step);
    if (snap !== this.snap) { this.snap = snap; this.clear(); }

    let striking = false, contact: Contact = 'center';
    if (board && board.visible && rail) {
      const settings = (board.userData.settings ?? DEFAULT_SKATEBOARD_SETTINGS) as SkateboardSettingsValue, scale = settings.overallScale;
      const held = board.userData.skateContact as {support?: string; local?: number[]} | undefined;
      // His axles as they are drawn: at the middle of each pair of his wheels. The board's own +Z is its nose.
      this.front.set(0, settings.wheelRadius * scale, settings.frontTruckLocalZ * scale).applyMatrix4(board.matrixWorld);
      this.back.set(0, settings.wheelRadius * scale, settings.rearTruckLocalZ * scale).applyMatrix4(board.matrixWorld);
      this.centre.copy(this.front).add(this.back).multiplyScalar(.5);
      const span = this.front.distanceTo(this.back);
      if (span > 1e-6) this.axis.copy(this.front).sub(this.back).divideScalar(span);
      // Where his board meets the rail, as his skate animation holds it, and the rail's line there.
      if (held?.local) this.at.fromArray(held.local).applyMatrix4(board.matrixWorld); else this.at.setFromMatrixPosition(board.matrixWorld);
      this.rail.copy(rail.tangent);
      const support = held?.support;
      if (support === 'both-trucks') {
        // On both trucks, the trailing one: the one Shopify's skater sparks from in a 50-50.
        contact = this.axis.dot(this.rail) * rail.dir >= 0 ? 'backTruck' : 'frontTruck';
      } else contact = (support && CONTACTS[support]) || 'center';
      this.contactPoint(contact, this.point);
      const flat = Math.hypot(this.rail.x, this.rail.z);
      const across = flat < 1e-6 ? 0 : Math.abs((this.point.x - this.at.x) * this.rail.z - (this.point.z - this.at.z) * this.rail.x) / flat;
      striking = this.point.y - this.railY(this.point) <= LIFT && across <= ACROSS;
    }
    if (striking) {
      this.point.y = this.railY(this.point);
      this.centre.y = this.railY(this.centre);
      if (!this.emitting || this.contact !== contact) { this.owed = 0; this.contact = contact; }
      else {
        const moved = this.from.copy(this.centre).sub(this.centreWas).length();
        if (moved > 1e-6 && step > 1e-6) {
          this.backward.copy(this.centreWas).sub(this.centre).divideScalar(moved);
          const speed = Math.min(moved / step, FASTEST);
          this.side.set(-this.backward.z, 0, this.backward.x);
          const wide = this.side.length();
          if (wide > 1e-4) this.side.divideScalar(wide); else this.side.set(1, 0, 0);
          this.owed += Math.min(moved * LOOK.density, MOST_A_SECOND * step);
          const due = Math.floor(this.owed);
          if (due > 0) {
            const count = Math.min(due, MOST_A_FRAME);
            for (let i = 0; i < count; i++) this.strike(this.from.copy(this.pointWas).lerp(this.point, (i + 1) / count), speed);
            this.owed -= due;
          }
        }
      }
      this.pointWas.copy(this.point); this.centreWas.copy(this.centre);
    }
    this.emitting = striking;
    if (this.dirty) { this.spawnAttribute.needsUpdate = true; this.velocityAttribute.needsUpdate = true; this.dirty = false; }
    this.mesh.visible = this.clock < this.until;
  }

  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); }
}
