import * as THREE from 'three';
import { clamp, Dice, smooth } from './gorgonKit';
import { LANE_GAP, laneX } from './gorgonLanes';
import { BEND_GLSL, FLAT, LIP_ACROSS } from './gorgonSides';
import type { Snake } from './gorgonSnake';

// What the fight throws in the air and paints on the line: pooled sparks and scraps, the mark a blow
// leaves on a lane before it lands, the ring a hit sends out, and the light round what comes at him along what he
// rides. Gold means ride it, or be here; pink means leave; red means hop it.

const COUNT = 420;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _axis = new THREE.Vector3(), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export const DANGER = new THREE.Color(0xff2f7e), RIDE = new THREE.Color(0xffb02e), HOP = new THREE.Color(0xff2a12);

export interface Burst { count: number; speed: number; size?: number; up?: number; life?: number; color: THREE.ColorRepresentation; to?: THREE.ColorRepresentation;
  gravity?: number; along?: number; spread?: number; }

/** Sparks, scales, splinters: one instanced draw, each with a colour that dies into another. */
export class Motes {
  readonly mesh: THREE.InstancedMesh;
  private readonly data = new Float32Array(COUNT * 14); // x y z px py pz vx vy vz life span size gravity spin
  private readonly from = new Float32Array(COUNT * 3);
  private readonly into = new Float32Array(COUNT * 3);
  private next = 0;
  private readonly dice = new Dice(0x51f15e);
  /** How fast the lens goes down the line (m/s): a spark is drawn as long as it goes by it. */
  viewer = 0;

  constructor(parent: THREE.Object3D, private readonly solid = false) {
    const material = solid ? new THREE.MeshLambertMaterial({ color: 0xffffff }) : new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    // (a scrap that flies at the lens dwindles before it is in front of everything; he is seven metres off at the nearest, and all round him keep their size)
    if (solid) material.onBeforeCompile = shader => { shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed *= smoothstep(2.0, 6.0, -(modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z);`); };
    this.mesh = new THREE.InstancedMesh(solid ? new THREE.TetrahedronGeometry(1) : new THREE.OctahedronGeometry(1), material, COUNT);
    this.mesh.name = solid ? 'Gorgon scraps' : 'Gorgon sparks'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < COUNT; i++) { this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, _c.set(0xffffff)); }
    parent.add(this.mesh);
  }

  burst(x: number, y: number, z: number, o: Burst): void {
    const d = this.data, dice = this.dice;
    for (let n = 0; n < o.count; n++) {
      const i = this.next; this.next = (i + 1) % COUNT;
      const a = dice.next() * Math.PI * 2, b = dice.next() * 2 - 1, r = Math.sqrt(1 - b * b), v = o.speed * (.3 + .7 * dice.next()), k = i * 14, sp = o.spread ?? 0;
      d[k] = d[k + 3] = x + (dice.next() - .5) * sp; d[k + 1] = d[k + 4] = y + (dice.next() - .5) * sp * .5; d[k + 2] = d[k + 5] = z + (dice.next() - .5) * sp;
      d[k + 6] = Math.cos(a) * r * v; d[k + 7] = b * v * .7 + (o.up ?? 3) * (.4 + dice.next()); d[k + 8] = Math.sin(a) * r * v - (o.along ?? 0);
      d[k + 9] = d[k + 10] = (o.life ?? .8) * (.5 + .7 * dice.next()); d[k + 11] = (o.size ?? .16) * (.55 + .9 * dice.next());
      d[k + 12] = o.gravity ?? 16; d[k + 13] = dice.range(-14, 14);
      _c.set(o.color).toArray(this.from, i * 3); _c.set(o.to ?? o.color).toArray(this.into, i * 3);
    }
  }

  update(dt: number): void {
    const d = this.data, drag = Math.exp(-dt * 1.2);
    for (let i = 0; i < COUNT; i++) {
      const k = i * 14; if (d[k + 9] <= 0) continue;
      d[k + 3] = d[k]; d[k + 4] = d[k + 1]; d[k + 5] = d[k + 2]; d[k + 9] -= dt;
      d[k + 6] *= drag; d[k + 7] = d[k + 7] * drag - d[k + 12] * dt; d[k + 8] *= drag;
      d[k] += d[k + 6] * dt; d[k + 1] += d[k + 7] * dt; d[k + 2] += d[k + 8] * dt;
    }
  }

  clear(): void { for (let i = 0; i < COUNT; i++) this.data[i * 14 + 9] = 0; }

  present(alpha: number): void {
    const d = this.data; let any = false;
    for (let i = 0; i < COUNT; i++) {
      const k = i * 14, left = d[k + 9];
      if (left <= 0) { this.mesh.setMatrixAt(i, ZERO); continue; }
      any = true;
      const u = left / d[k + 10], size = d[k + 11] * Math.min(1, u * 2.5);
      _p.set(d[k + 3] + (d[k] - d[k + 3]) * alpha, d[k + 4] + (d[k + 1] - d[k + 4]) * alpha, d[k + 5] + (d[k + 2] - d[k + 5]) * alpha);
      if (this.solid) { _q.setFromAxisAngle(_axis.set(.6, .64, .48), d[k + 13] * left); _s.setScalar(size); }
      else {
        _axis.set(d[k + 6], d[k + 7], d[k + 8] + this.viewer); const v = _axis.length();
        if (v > .01) _q.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, _axis.divideScalar(v)); const thin = size * .24; _s.set(thin, thin + Math.min(.42, v * .02) * Math.min(1, u * 2.5), thin);
      }
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      const f = i * 3;
      this.mesh.setColorAt(i, _c.setRGB(this.into[f] + (this.from[f] - this.into[f]) * u, this.into[f + 1] + (this.from[f + 1] - this.into[f + 1]) * u, this.into[f + 2] + (this.from[f + 2] - this.into[f + 2]) * u));
    }
    this.mesh.visible = any; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}

const MARKS = 4;
/** Where the next blow lands: a lane lit from its far end to its near one as the time runs out, all of it at the blow. An outer lane goes on
 * up the side of the trough to the lip of it, as far as there are sides, and so does its mark. */
export class LaneMarks {
  private readonly meshes: THREE.Mesh[] = [];
  private readonly states: { x: number; y: number; s0: number; s1: number; fuse: number; heat: number; want: number; wide: number; ride: boolean }[] = [];
  private readonly time = { value: 0 };
  private readonly root = new THREE.Group();
  origin = 0;

  /** `sides`: where, from one place along the line to another, the sides stand. */
  constructor(parent: THREE.Object3D, private readonly sides: (s0: number, s1: number) => readonly [number, number]) {
    this.root.name = 'Lane marks'; parent.add(this.root);
    const geometry = new THREE.PlaneGeometry(1, 1, 60, 1).rotateX(-Math.PI / 2);
    for (let i = 0; i < MARKS; i++) {
      const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uFuse: { value: 0 }, uHeat: { value: 0 }, uLength: { value: 1 }, uTime: this.time, uColor: { value: DANGER.clone() },
          uLift: { value: .3 }, uFlat: { value: new THREE.Vector2() }, uSpan: { value: new THREE.Vector2() }, uSides: { value: new THREE.Vector2() } },
        vertexShader: `varying vec2 vAt; uniform vec2 uSpan, uSides; uniform float uLift; ${BEND_GLSL}
          void main(){
            float across = mix(uSpan.x, uSpan.y, uv.x);
            vAt = vec2(across, uv.y);
            vec2 at = uSides.y > uSides.x ? bend(across, mix(uLift, 0.08, smoothstep(0.0, 0.6, abs(across) - ${FLAT.toFixed(2)}))) : vec2(across, uLift);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(at, position.z, 1.0);
          }`,
        fragmentShader: `varying vec2 vAt; uniform vec2 uFlat, uSpan, uSides; uniform float uFuse, uHeat, uLength, uTime; uniform vec3 uColor;
          void main(){
            float along = vAt.y;                                                  // 0 at the near end, 1 at the far one
            vec2 rim = along > uSides.x && along < uSides.y ? uSpan : uFlat;       // from here to there across the line (m)
            float in_ = min(vAt.x - rim.x, rim.y - vAt.x), wide = uFlat.y - uFlat.x; if (in_ < 0.0) discard;
            float edge = 1.0 - smoothstep(0.02 * wide, 0.10 * wide, in_), ends = smoothstep(0.0, 0.06, along) * smoothstep(1.0, 0.94, along);
            float front = smoothstep(1.0 - uFuse - 0.03, 1.0 - uFuse + 0.03, along);
            float arrow = fract(along * uLength / 2.6 + abs(vAt.x - (uFlat.x + uFlat.y) * 0.5) / wide * 0.9 + uTime * 2.6);
            arrow = smoothstep(0.42, 0.5, arrow) * smoothstep(0.98, 0.9, arrow);
            float light = edge * 0.9 + front * (0.38 + 0.42 * arrow) + arrow * 0.10 + 0.05;
            light *= ends * uHeat * (0.82 + 0.18 * sin(uTime * 26.0) * uFuse);
            gl_FragColor = vec4(uColor * light * 1.5, 1.0);
            #include <colorspace_fragment>
          }` });
      const mesh = new THREE.Mesh(geometry, material); mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 5;
      this.meshes.push(mesh); this.states.push({ x: 0, y: .3, s0: 0, s1: 1, fuse: 0, heat: 0, want: 0, wide: LANE_GAP * .84, ride: false }); this.root.add(mesh);
    }
  }

  /** Mark `lane` from s0 to s1, `fuse` of the way (0..1) to the blow. Lit only while it is asked for every step. */
  set(i: number, lane: number, s0: number, s1: number, fuse: number): void { this.setAt(i, laneX(lane), .3, s0, s1, fuse); }
  /** The same for a line that is not one of the lanes: `x` across, `y` up, `wide`; or, in gold, a place to be instead of to leave. */
  setAt(i: number, x: number, y: number, s0: number, s1: number, fuse: number, wide = LANE_GAP * .84, ride = false): void { Object.assign(this.states[i], { x, y, s0, s1, fuse: clamp(fuse, 0, 1), want: 1, wide, ride }); }
  clear(): void { for (const state of this.states) state.heat = state.want = 0; }

  update(dt: number): void {
    this.time.value += dt;
    for (const state of this.states) { state.heat += (state.want - state.heat) * (1 - Math.exp(-dt * (state.want ? 30 : 16))); state.want = 0; }
  }

  present(): void {
    this.states.forEach((state, i) => {
      const mesh = this.meshes[i], uniforms = (mesh.material as THREE.ShaderMaterial).uniforms;
      mesh.visible = state.heat > .02; if (!mesh.visible) return;
      const length = Math.max(.5, state.s1 - state.s0), left = state.x - state.wide / 2, right = state.x + state.wide / 2, [a, b] = this.sides(state.s0, state.s0 + length);
      mesh.position.set(this.origin, 0, -(state.s0 + length / 2)); mesh.scale.set(1, 1, length); (uniforms.uColor.value as THREE.Color).copy(state.ride ? RIDE : DANGER);
      uniforms.uLift.value = state.y; uniforms.uFlat.value.set(left, right); uniforms.uSides.value.set((a - state.s0) / length, (b - state.s0) / length);
      uniforms.uSpan.value.set(b > a && left < -FLAT ? -LIP_ACROSS + .06 : left, b > a && right > FLAT ? LIP_ACROSS - .06 : right);
      uniforms.uFuse.value = state.fuse; uniforms.uHeat.value = state.heat; uniforms.uLength.value = length;
    });
  }
}

/** A ring thrown out by a hit, facing the lens: where that was, or going down the line at `along` m/s with whoever made it. */
export class HitRing {
  private readonly mesh: THREE.Mesh;
  private age = 1; private span = .4; private size = 6; private along = 0;
  constructor(parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uAge: { value: 0 }, uColor: { value: new THREE.Color(1, .9, .6) } },
      vertexShader: 'varying vec2 vAt; void main(){ vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vAt; uniform float uAge; uniform vec3 uColor;
        void main(){ float r = length(vAt), front = 0.15 + 0.8 * uAge, w = 0.16 * (1.0 - uAge) + 0.01, a = atan(vAt.y, vAt.x);
          float ring = exp(-pow((r - front) / w, 2.0)), ray = pow(0.5 + 0.5 * cos(a * 11.0), 8.0) * smoothstep(front, 0.0, r) * (1.0 - uAge);
          gl_FragColor = vec4(uColor * (ring + ray * 0.8) * (1.0 - uAge) * step(r, 1.0), 1.0); }` }));
    this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.name = 'Hit ring'; parent.add(this.mesh);
  }
  fire(x: number, y: number, z: number, size: number, span = .4, color: THREE.ColorRepresentation = 0xffe6a0, along = 0): void {
    this.mesh.position.set(x, y, z); this.size = size; this.span = span; this.along = along; this.age = 0; ((this.mesh.material as THREE.ShaderMaterial).uniforms.uColor.value as THREE.Color).set(color);
  }
  update(dt: number): void { this.age = Math.min(1, this.age + dt / this.span); this.mesh.position.z -= this.along * dt; }
  present(): void {
    this.mesh.visible = this.age < 1; if (!this.mesh.visible) return;
    this.mesh.scale.setScalar(this.size); (this.mesh.material as THREE.ShaderMaterial).uniforms.uAge.value = 1 - (1 - this.age) ** 2;
  }
  clear(): void { this.age = 1; }
}

/** How much of the red round a thing is left, so far ahead of him (m). It goes out as the thing gets to him: his own back hides it
 * by then, and from there on it would be a curtain between him and the lens. */
export const glowAhead = (metres: number): number => smooth((metres - .5) / 3);
const GLOWS = 8;
/** Red round what is to be hopped, and round nothing else: a soft light in the air about it, face on to the lens. It holds
 * back what lies behind it as well as adding to it: only added to this sea and this moon it would be pink, and pink means leave. */
export class RippleGlow {
  private readonly mesh: THREE.InstancedMesh;
  private readonly heat = new THREE.InstancedBufferAttribute(new Float32Array(GLOWS), 1).setUsage(THREE.DynamicDrawUsage);
  private count = 0;

  constructor(parent: THREE.Object3D) {
    const card = new THREE.PlaneGeometry(2, 2); card.setAttribute('heat', this.heat);
    this.mesh = new THREE.InstancedMesh(card, new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, fog: false, uniforms: { uHop: { value: HOP } },
      // (drawn nearer than it is, and no bigger for it: a card in the middle of a thing is cut through by it, and shows it. And it goes out towards
      // the ground it stands on: that would cut it off in a hard straight line)
      vertexShader: `attribute float heat; varying vec2 vAt; varying float vHeat, vOver;
        void main(){ vAt = position.xy; vHeat = heat; vec4 c = modelViewMatrix * (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0));
          c.xy += position.xy * instanceMatrix[0].x; c.xyz *= 1.0 + instanceMatrix[1].y / c.z; gl_Position = projectionMatrix * c;
          vOver = cameraPosition.y + dot(viewMatrix[1].xyz, c.xyz) - instanceMatrix[2].z; }`,
      fragmentShader: `varying vec2 vAt; varying float vHeat, vOver; uniform vec3 uHop;
        void main(){ float q = dot(vAt, vAt); if (q >= 1.0) discard; float a = (1.0 - q) * (1.0 - q) * vHeat * 0.75 * smoothstep(0.0, 1.1, vOver);
          gl_FragColor = vec4(uHop, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.8); }` }), GLOWS);
    this.mesh.name = 'Red round a ripple'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(this.mesh); this.present();
  }

  /** One at a point, `size` metres to its edge, `heat` 0..1, and `nearer` metres on this side of it, or behind it; `ground`: how high what it stands on is,
   * if it stands on anything. Lit only while it is asked for every frame. */
  at(point: THREE.Vector3, size: number, heat: number, nearer = 1, ground = -1e3): void {
    if (heat < .02 || this.count >= GLOWS) return;
    this.heat.setX(this.count, heat); this.mesh.setMatrixAt(this.count++, _m.makeScale(size, nearer, ground).setPosition(point));
  }

  /** One for each ripple in a snake that has been presented: all of it on this side of the ripple, and never on this side of him. */
  take(snake: Snake, size: number, riderS: number): void {
    if (snake.shown) for (const hump of snake.humps) { const ahead = hump.s - riderS; this.at(snake.crown(hump, _p), size, hump.heat * glowAhead(ahead), clamp(ahead - 1, 0, size * 1.6)); }
  }

  /** What was asked for since the last time, and nothing else. (All of them are drawn, the idle ones at no size: none is ever drawn for the first time in mid-fight.) */
  present(): void {
    for (; this.count < GLOWS; this.count++) this.mesh.setMatrixAt(this.count, ZERO);
    this.count = 0; this.mesh.instanceMatrix.needsUpdate = this.heat.needsUpdate = true;
  }
}
