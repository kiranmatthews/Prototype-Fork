import * as THREE from 'three';
import { glowTexture } from '../boss/gorgonKit';
import { BuriedCharges, type Charge } from '../buriedCharges';
import { bundleGeometry, fuseEnd, heapGeometry, TALL, tipsGeometry } from './bundle';
import { coverGeometry } from './covers';
import type { GroveLight } from './lamplight';
import { INK, Dice, clamp, fbm, groveMaterial, noise3, smooth } from './model';

// WHAT IS SEEN OF AN EXPLOSIVE IN THE GROUND. All of it is made here, of code, and it only ever follows the state of the
// charges (buriedCharges.ts): it decides nothing.
//
//   subsoil in a ring of black earth     something is buried here
//   red sticks with pale ends, a fuse    TNT, as deep as it lies
//   a green light that breathes          Nitro, at any depth
//   a cover (covers.ts)                  may lie over either
//   red light from under it, red smoke, and it rattles     about to blow, all that does so: get off
//   a cover that lies a hand lower       right, and he has trodden on it
//   a cover that is burnt black          the one he set off last time
//   a black crater                       spent, safe
//   a stump split down to the water      it was rotten: it broke under him, now or the last time
//
// None of it is a mark: no square of colour, no cross, no flag, no light over right ground. What tells him the way is the
// paper beside the lane, and there too he gets help when he has failed twice (kit.ts).

const unit = (v: number): number => clamp(v, 0, 1);
const RED = new THREE.Color('#ff2f14'), GREEN = new THREE.Color('#5dff3a'), EMBER = new THREE.Color('#ff5a1c');
const _ink = new THREE.Color();

/** A bed of freshly turned earth, one metre by one: it is stretched to the bed's own size. */
function bedGeometry(seed: number): THREE.BufferGeometry {
  const n = 11, position: number[] = [], colors: number[] = [], index: number[] = [], c = new THREE.Color();
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / n, edge = Math.min(u, 1 - u, v, 1 - v), rise = smooth(edge / .1), lump = fbm(u * 5 + seed, v * 5 - seed, seed), rake = .5 + .5 * Math.sin(v * 44 + 1.4 * noise3(u * 3, v * 2, seed));
    // (the rim is ragged by a hand's breadth: dug by hand, not cut with a knife)
    const ragged = edge < .001 ? .012 * noise3(u * 9 + seed, v * 9) : 0;
    position.push(u - .5 + (u === 0 || u === 1 ? ragged : 0), .012 + rise * (.045 + .03 * lump + .014 * rake), v - .5 + (v === 0 || v === 1 ? ragged : 0));
    c.set(INK.laterite).lerp(_ink.set(INK.lateriteDark), unit(.32 - .5 * lump + .3 * (1 - rake) + .4 * (1 - rise))).toArray(colors, colors.length);
    if (i < n && j < n) { const a = j * (n + 1) + i; index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index); g.computeVertexNormals();
  return g.toNonIndexed();
}

/** What is left: a black bowl in a collar of thrown earth. Two metres across. (Its floor lies just over the light of a charge
 * that glows beside it: a hole that is spent must stay black.) */
export function craterGeometry(seed: number): THREE.BufferGeometry {
  // (its rim runs out into earth of the same colour: a hole in the ground, not a thing laid on it)
  const rings = [[0, .064], [.36, .064], [.6, .068], [.8, .17], [.97, .14], [1.2, .045], [1.5, .008]], sides = 26, position: number[] = [], colors: number[] = [], index: number[] = [], c = new THREE.Color();
  rings.forEach(([r, y], i) => {
    for (let j = 0; j < sides; j++) {
      const w = j / sides * Math.PI * 2, n = fbm(Math.cos(w) * 2.1 + seed, Math.sin(w) * 2.1, r * 3), ray = i > 3 ? .13 * Math.max(0, Math.sin(w * 7 + seed)) : 0;
      position.push(Math.cos(w) * r * (1 + .1 * n + ray), Math.max(i < 3 ? .062 : .008, y * (1 + (i < 3 ? .1 : .8) * n)), Math.sin(w) * r * (1 + .1 * n + ray));
      c.set(INK.scorch).lerp(_ink.set(INK.lateriteDark), smooth((r - .55) / .4)).lerp(_ink.set(INK.scorch), i === rings.length - 2 ? .3 : 0).multiplyScalar(1 + (i === rings.length - 1 ? .06 : .3) * n).toArray(colors, colors.length);
      if (i < rings.length - 1) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index); g.computeVertexNormals();
  return g.toNonIndexed();
}

/** Light that comes out from under something: strongest in the crack at its edge, and gone half a metre from it. It has the
 * outline of what it comes from, `round` (a tray, a star of leaves) or square, and its edge is never a line. */
function spillGeometry(w: number, l: number, round: boolean): THREE.BufferGeometry {
  const steps = [[-.5, .5], [-.06, .8], [.05, .62], [.18, .27], [.36, .08], [.62, 0]], sides = 36, position: number[] = [0, 0, 0], colors: number[] = [.4, .4, .4], index: number[] = [];
  steps.forEach(([out, much], i) => { for (let j = 0; j < sides; j++) {
    const a = j / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = round ? 1 : Math.max(Math.abs(c), Math.abs(s)) ** -1 * .16 + .84 * (Math.abs(c) ** 14 + Math.abs(s) ** 14) ** (-1 / 14), wide = w / 2 + out, long = l / 2 + out, ragged = 1 + (i > 2 ? .05 * noise3(c * 3 + w, s * 3 + l) : 0);
    position.push(c * n * wide * ragged, 0, s * n * long * ragged); colors.push(much, much, much);
    const at = 1 + i * sides + j, next = 1 + i * sides + (j + 1) % sides;
    if (!i) index.push(0, next, at); else index.push(at - sides, next - sides, at, next - sides, next, at);
  } });
  return flatGlow(position, colors, index);
}
/** A pool of light on open ground or under water, a metre in radius. (The numbers are light, not what the eye makes of it: that is why
 * they fall so fast.) */
function poolGeometry(): THREE.BufferGeometry {
  const position = [0, 0, 0], colors = [1, 1, 1], index: number[] = [], sides = 20;
  [[.2, .62], [.4, .27], [.6, .1], [.8, .026], [1, 0]].forEach(([r, much], i) => { for (let j = 0; j < sides; j++) {
    const w = j / sides * Math.PI * 2, at = 1 + i * sides + j, next = 1 + i * sides + (j + 1) % sides;
    position.push(Math.cos(w) * r, 0, Math.sin(w) * r); colors.push(much, much, much);
    if (!i) index.push(0, next, at); else index.push(at - sides, next - sides, at, next - sides, next, at);
  } });
  return flatGlow(position, colors, index);
}
function flatGlow(position: number[], colors: number[], index: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index);
  return g;
}
/** Light coming up through split earth: a star of thin wedges, a metre long. */
function cracksGeometry(): THREE.BufferGeometry {
  const dice = new Dice(29), position: number[] = [], colors: number[] = [];
  for (let i = 0; i < 7; i++) {
    const w = (i + dice.range(-.3, .3)) / 7 * Math.PI * 2, long = dice.range(.55, 1), half = dice.range(.05, .09), bend = w + dice.range(-.3, .3);
    const mid = [Math.cos(w) * long * .5, Math.sin(w) * long * .5], end = [mid[0] + Math.cos(bend) * long * .5, mid[1] + Math.sin(bend) * long * .5], sx = -Math.sin(w) * half, sz = Math.cos(w) * half;
    for (const [a, b, c] of [[[0, 0], [mid[0] - sx, mid[1] - sz], [mid[0] + sx, mid[1] + sz]], [[mid[0] + sx, mid[1] + sz], [mid[0] - sx, mid[1] - sz], end]]) for (const p of [a, c, b]) { const r = Math.hypot(p[0], p[1]), much = 1 - .5 * r; position.push(p[0], .3 * Math.max(0, .9 - r) + .02, p[1]); colors.push(much, much, much); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

/** Round soft lights that face the eye: Nitro's halo, the spark on a burning fuse, smoke lit from below, the damp air round a lamp. */
export function haloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'Grove halos', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]),
    vertexShader: `#include <fog_pars_vertex>
      varying vec2 vHalo; varying vec3 vTint;
      void main() {
        vHalo = uv; vTint = instanceColor;
        vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        mvPosition.xy += position.xy * length(instanceMatrix[0].xyz);
        mvPosition.z += .3;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <fog_pars_fragment>
      uniform sampler2D map; varying vec2 vHalo; varying vec3 vTint;
      void main() {
        float glow = texture2D(map, vHalo).a;
        gl_FragColor = vec4(vTint * glow, 1.0);
        #ifdef USE_FOG
        gl_FragColor.rgb *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
        #endif
      }`,
  });
}

interface Slot { mesh: THREE.InstancedMesh; at: number; place: THREE.Matrix4; on: boolean }
interface Drawn {
  charge: Charge;
  /** What lies there, and what of it moves when it is lit. */
  live: Slot[]; loose: Slot[];
  spill?: Slot; cracks?: Slot; halo?: Slot; haze: Slot[]; crater?: Slot; stub?: Slot;
  tip: THREE.Vector3; wide: number; long: number;
  state: string;
}
const GONE = new THREE.Matrix4().makeScale(0, 0, 0), _m = new THREE.Matrix4(), _g = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();

export class ChargeArt {
  readonly group = new THREE.Group();
  private readonly drawn: Drawn[] = [];
  private readonly touched = new Set<THREE.InstancedMesh>();
  /** How many of each mesh are to be seen: craters and lights are drawn only while there are any. */
  private readonly shown = new Map<THREE.InstancedMesh, number>();
  private readonly lit: THREE.MeshLambertMaterial;
  private readonly glow: THREE.MeshBasicMaterial;
  private readonly halo: THREE.ShaderMaterial;
  private readonly shapes = new Map<string, THREE.BufferGeometry>();

  constructor(parent: THREE.Object3D, buried: BuriedCharges, private readonly clock: { value: number }, light: GroveLight) {
    this.group.name = 'Buried charges'; this.group.userData.solidSurface = 'none'; parent.add(this.group);
    this.lit = groveMaterial(clock, light);
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.halo = haloMaterial(); this.halo.uniforms.map.value = glowTexture(64, .1);
    const fields = new Map<number, Charge[]>();
    for (const charge of buried.list) if (!charge.data.deep && charge.data.drawn !== false) (fields.get(charge.field) ?? fields.set(charge.field, []).get(charge.field)!).push(charge);
    for (const charges of fields.values()) this.field(charges);
    this.view();
  }
  private shape(name: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.shapes.get(name);
    if (!g) this.shapes.set(name, g = make());
    return g;
  }

  /** One field, one set of meshes: a field out of the picture is not drawn. */
  private field(charges: readonly Charge[]): void {
    const wanted = new Map<string, { geometry: () => THREE.BufferGeometry; material: THREE.Material; shadow: boolean; slots: { place: THREE.Matrix4; put: (slot: Slot) => void }[] }>();
    const ask = (name: string, geometry: () => THREE.BufferGeometry, material: THREE.Material, shadow: boolean, place: THREE.Matrix4, put: (slot: Slot) => void): void => {
      let batch = wanted.get(name);
      if (!batch) wanted.set(name, batch = { geometry, material, shadow, slots: [] });
      batch.slots.push({ place: place.clone(), put });
    };
    for (const charge of charges) {
      const { data, nitro, dud } = charge, show = data.show ?? 0, dice = new Dice(charge.index * 2654435761 + 97), kind = nitro ? 'nitro' : 'tnt'; dice.next();
      const [aside, wide, long] = data.lid ?? [0, data.plate?.[0] ?? 0, data.plate?.[1] ?? 0], earth = !data.plate || nitro;
      const own: Drawn = { charge, live: [], loose: [], haze: [], tip: new THREE.Vector3(charge.pos.x + aside, charge.pos.y + Math.max(.35, show * TALL + .35), charge.pos.z), wide: wide || 2, long: long || 2, state: '' };
      this.drawn.push(own);
      const at = (y = 0, turn = 0, sx = 1, sy = 1, sz = 1, tilt = 0, lean = 0): THREE.Matrix4 => {
        const [rx, rz] = data.tilt ?? [0, 0];
        return _m.compose(_p.set(aside, y, 0), _q.setFromEuler(_e.set(tilt, turn, lean, 'YXZ')), _s.set(sx, sy, sz)).premultiply(_g.makeRotationFromEuler(_e.set(rx * Math.PI / 180, 0, rz * Math.PI / 180, 'YXZ')).setPosition(charge.pos));
      };
      const live = (slot: Slot): void => { own.live.push(slot); }, loose = (slot: Slot): void => { own.live.push(slot); own.loose.push(slot); };
      // A fully exposed bundle can stand on another. Neither a heap of earth nor a crater belongs in midair.
      const exposed = nitro && data.bare && show === 1;
      // What lies over it.
      if (data.cover) {
        const v = charge.index * 7 % 3, broken = show > 0 && !nitro, square = data.cover === 'slab' || data.cover === 'hatch' || data.cover === 'pallet';
        const lies = at(0, square ? (dice.next() < .5 ? Math.PI : 0) + dice.range(-.012, .012) : data.cover === 'iron' ? dice.range(-.05, .05) : dice.next() * 6.28 * (data.cover === 'tray' || data.cover === 'stump' ? 1 : 0) + dice.range(-.1, .1)).clone();
        ask(`cover ${data.cover} ${wide} ${long} ${v} ${broken}`, () => coverGeometry(data.cover!, wide, long, v, broken), this.lit, false, lies, loose);
        if (charge.rotten) ask(`cover ${data.cover} ${wide} ${long} ${v} true`, () => coverGeometry(data.cover!, wide, long, v, true), this.lit, false, lies, slot => { own.stub = slot; });
      } else if (data.plate && !nitro) { if (!data.bare) ask(`bed${charge.index % 3}`, () => bedGeometry(3 + charge.index % 3 * 7), this.lit, false, at(0, dice.next() < .5 ? 0 : Math.PI, data.plate![0], 1, data.plate![1]), live); }
      else if (!exposed) ask(`heap${charge.index % 3}${show >= .3 ? 'a' : 'b'}`, () => heapGeometry(5 + charge.index % 3 * 11, show >= .3 ? .2 : .34), this.lit, false, at(0, dice.next() * 6.28), live);
      // What shows of the bundle itself.
      if (!dud && show >= .3) ask(kind, () => bundleGeometry(nitro), this.lit, true, at(-(1 - show) * TALL, dice.next() * 6.28, 1, 1, 1, dice.range(-.13, .13), dice.range(-.13, .13)), loose);
      else if (!dud && show > 0) ask(`${kind} tips`, () => tipsGeometry(nitro), this.lit, true, at(earth ? .16 : data.cover ? .04 : .02, dice.next() * 6.28, 1, clamp(show / .2, .75, 1.3), 1), loose);
      else if (!dud && earth && !nitro) ask('tnt end', fuseEnd, this.lit, false, at(.27, dice.next() * 6.28), loose);
      // (one that a lamp may drown shines out from under its cover on all sides, and not up through it: in the dark that is a line of light round it)
      if (nitro && !data.veil) {
        if (!exposed) ask('cracks', cracksGeometry, this.glow, false, at(.03, dice.next() * 6.28, 1.15, 1, 1.15), slot => { own.cracks = slot; });
        ask('halo', () => new THREE.PlaneGeometry(2, 2), this.halo, false, at(Math.max(.3, show * TALL * .8), 0, .95, .95, .95), slot => { own.halo = slot; });
      }
      if (dud || exposed) continue;
      // Its light when it is lit: from under the cover, through the split ground, or up through water.
      if (data.cover || data.plate && !data.bare) { const round = data.cover === 'tray' || data.cover === 'leaves', k = data.cover === 'leaves' ? .84 : 1; ask(`spill ${wide} ${long} ${round} ${k}`, () => spillGeometry(wide * k, long * k, round), this.glow, false, at(.04), slot => { own.spill = slot; }); }
      else ask('pool', poolGeometry, this.glow, false, at(.07, 0, data.plate ? wide * .72 : 1.9, 1, data.plate ? long * .72 : 1.9), slot => { own.spill = slot; });
      if (!nitro && !data.cover && (!data.bare || show > 0)) ask('cracks', cracksGeometry, this.glow, false, at(.05, dice.next() * 6.28, data.plate ? wide * .55 : 1.3, 1, data.plate ? long * .5 : 1.3), slot => { own.cracks = slot; });
      if (!nitro) ask('halo', () => new THREE.PlaneGeometry(2, 2), this.halo, false, at(), slot => { own.halo = slot; });
      for (let i = 0; i < (data.plate ? 4 : 1); i++) ask('halo', () => new THREE.PlaneGeometry(2, 2), this.halo, false, at(), slot => { own.haze.push(slot); });
      ask(`crater${charge.index % 2}`, () => craterGeometry(13 + charge.index % 2 * 9), this.lit, false, at(0, dice.next() * 6.28, data.plate ? wide * .42 : .98, 1, data.plate ? long * .42 : .98), slot => { own.crater = slot; });
    }
    for (const [name, { geometry, material, shadow, slots }] of wanted) {
      const mesh = new THREE.InstancedMesh(this.shape(name, geometry), material, slots.length), solid = material === this.lit;
      mesh.name = `Charges · ${name}`; mesh.receiveShadow = solid; mesh.userData.castShadow = mesh.castShadow = shadow; if (!solid) mesh.userData.noShadow = true;
      mesh.userData.solidSurface = 'none'; mesh.userData.visualOnly = true; mesh.raycast = () => {};
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      slots.forEach(({ place, put }, i) => { mesh.setMatrixAt(i, place); mesh.setColorAt(i, _c.setRGB(1, 1, 1)); put({ mesh, at: i, place, on: true }); });
      this.shown.set(mesh, slots.length);
      mesh.computeBoundingSphere(); mesh.boundingSphere!.radius += 2;
      if (material === this.halo) mesh.renderOrder = 6; else if (material === this.glow) mesh.renderOrder = 3;
      this.group.add(mesh);
    }
  }
  private set(slot: Slot | undefined, on: boolean, place?: THREE.Matrix4): void {
    if (!slot) return;
    if (slot.on !== on) { slot.on = on; this.shown.set(slot.mesh, this.shown.get(slot.mesh)! + (on ? 1 : -1)); }
    slot.mesh.setMatrixAt(slot.at, on ? place ?? slot.place : GONE); this.touched.add(slot.mesh);
  }
  private tint(slot: Slot | undefined, colour: THREE.Color): void { if (slot) { slot.mesh.setColorAt(slot.at, colour); slot.mesh.instanceColor!.needsUpdate = true; } }

  /** Called for every picture. Beyond `reach` metres the air has swallowed it. */
  view(camera?: THREE.Camera, reach = Infinity): void {
    const time = this.clock.value;
    for (const own of this.drawn) {
      const { charge } = own, { state, data } = charge, key = `${state}${charge.found ? 'f' : ''}`, burnt = charge.found && state === 'set' && !charge.rotten;
      if (key !== own.state) {
        own.state = key;
        const split = charge.rotten && (state === 'spent' || charge.found), there = !split && (state !== 'spent' || charge.dud), sunk = charge.dud && state === 'spent' && data.cover !== 'stump' && data.cover !== 'pallet';
        // (right ground gives by a hand under his foot and stays down, if it is not something he stands on; what killed him last time
        // lies burnt and askew)
        this.set(own.stub, split);
        for (const slot of own.live) {
          this.set(slot, there, sunk ? _m.copy(slot.place).setPosition(slot.place.elements[12], slot.place.elements[13] - .05, slot.place.elements[14]) : burnt && own.loose.includes(slot) ? _m.makeRotationY(.09).multiply(_g.makeRotationZ(.045)).multiply(_g.copy(slot.place).setPosition(0, 0, 0)).setPosition(slot.place.elements[12], slot.place.elements[13] + .02, slot.place.elements[14]) : undefined);
          this.tint(slot, burnt ? _c.setRGB(.17, .15, .14) : _c.setRGB(1, 1, 1));
        }
        this.set(own.crater, state === 'spent' && !charge.dud);
        this.set(own.spill, state === 'lit' || data.veil !== undefined && state === 'set'); this.set(own.cracks, state === 'lit' || charge.nitro && state === 'set'); this.set(own.halo, state === 'lit' || charge.nitro && state === 'set');
        for (const [i, slot] of own.haze.entries()) this.set(slot, state === 'lit' || burnt && !charge.nitro && i === 0);
      }
      const { x, y, z } = own.tip;
      if (state === 'lit') {
        // It grows from the click to the end without once going back: no flashing. The rattling carries the hurry.
        const gone = 1 - unit(charge.t / Math.max(.2, charge.rules.fuse)), hot = gone * gone, colour = charge.nitro ? GREEN : _c.copy(RED).lerp(EMBER, hot), under = colour.clone().multiplyScalar(.72 + .6 * hot);
        this.tint(own.spill, under); this.tint(own.cracks, under);
        const shake = .012 + .03 * gone;
        for (const slot of own.loose) {
          const e = slot.place.elements, n = charge.t * 47 + slot.at * 3;
          this.set(slot, true, _g.makeRotationFromEuler(_e.set(shake * .35 * Math.sin(n * 1.3), shake * .3 * Math.sin(n * .9), shake * .35 * Math.cos(n))).multiply(_m.copy(slot.place).setPosition(0, 0, 0)).setPosition(e[12] + shake * Math.sin(n), e[13] + shake * (1 + Math.sin(n * 1.7)), e[14] + shake * Math.cos(n * 1.2)));
          this.tint(slot, _c.setRGB(1 + .9 * gone, 1 - .3 * gone, 1 - .35 * gone));
        }
        if (own.halo) { const size = .4 + .55 * hot; this.set(own.halo, true, _m.makeScale(size, size, size).setPosition(own.tip)); this.tint(own.halo, charge.nitro ? GREEN : _c.setRGB(1, .3 + .4 * hot, .08 + .2 * hot).multiplyScalar(charge.data.cover || charge.data.plate && !charge.stepped ? .3 : 1)); }
        // Smoke, lit from below, at its corners.
        for (const [i, slot] of own.haze.entries()) {
          const rise = (time * .8 + i * .37 + charge.index * .61) % 1, side = i % 2 ? 1 : -1, end = i > 1 ? 1 : -1, size = (.55 + .95 * rise) * (charge.data.plate ? 1 : .7);
          this.set(slot, true, _m.makeScale(size, size, size).setPosition(x + (charge.data.plate ? side * own.wide * .46 : 0) + .12 * Math.sin(time * 3 + i), charge.pos.y + .1 + 1.35 * rise, z + (charge.data.plate ? end * own.long * .46 : 0)));
          this.tint(slot, _c.copy(charge.nitro ? GREEN : RED).multiplyScalar(.13 * Math.sin(Math.PI * rise) * (.5 + .5 * gone)));
        }
      } else if (charge.nitro && state === 'set') {
        // No fire breathes as slowly as this.
        const breath = .5 + .5 * Math.sin(time * 2.5 + charge.index * .7);
        if (data.veil) this.tint(own.spill, _c.copy(GREEN).multiplyScalar(BuriedCharges.seen(charge) * (.62 + .22 * breath)));
        this.tint(own.halo, _c.copy(GREEN).multiplyScalar(.2 + .16 * breath)); this.tint(own.cracks, _c.copy(GREEN).multiplyScalar(burnt ? .1 : .3 + .3 * breath));
      } else if (burnt && own.haze[0]) {
        const rise = (time * .32 + charge.index * .3) % 1, size = .12 + .3 * rise;
        this.set(own.haze[0], true, _m.makeScale(size, size, size).setPosition(x + .16 * Math.sin(rise * 4 + charge.index), y - .2 + 1.3 * rise, z)); this.tint(own.haze[0], _c.setScalar(.075 * Math.sin(Math.PI * rise)));
      }
    }
    for (const mesh of this.touched) mesh.instanceMatrix.needsUpdate = true;
    this.touched.clear();
    if (camera) for (const [mesh, on] of this.shown) mesh.visible = on > 0 && camera.position.distanceTo(mesh.boundingSphere!.center) - mesh.boundingSphere!.radius < reach;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse(object => { if (object instanceof THREE.InstancedMesh) object.dispose(); });
    for (const g of this.shapes.values()) g.dispose();
    (this.halo.uniforms.map.value as THREE.Texture | null)?.dispose();
    this.lit.dispose(); this.glow.dispose(); this.halo.dispose();
  }
}
