import * as THREE from 'three';
import { glowTexture } from '../boss/gorgonKit';
import type { BuriedCharges, Charge, ChargeSign } from '../buriedCharges';
import { INK, Kit, Dice, clamp, fbm, groveMaterial, join, noise3, put, smooth, sweep } from './model';

// WHAT IS SEEN OF AN EXPLOSIVE IN THE GROUND. All of it is made here, of code, and it only ever follows the state of the
// charges (buriedCharges.ts): it decides nothing.
//
//   dug earth            something is buried here
//   red sticks           TNT, as deep as it lies
//   green light          Nitro, at any depth
//   ground lit red       about to blow, all of it: get off. It wears the cross of the printed sheets, so that nobody has to tell
//                        red from gold to know it from a right bed
//   a black crater       spent, safe
//   a red pennant        the one he set off last time

/** A full bundle stands this high; `show` is the share of it above the ground. */
const TALL = 1.12;
const unit = (v: number): number => clamp(v, 0, 1);
const RED = new THREE.Color('#ff2a12'), HOT = new THREE.Color('#ffd9a0'), GREEN = new THREE.Color('#5dff3a'), GOLD = new THREE.Color('#ffd27a');

/** Nine sticks and two canvas belts, as the crates of the game have them, in a tenth of their corners. */
function bundleGeometry(nitro: boolean): THREE.BufferGeometry {
  const dice = new Dice(nitro ? 77 : 41), kit = new Kit(dice), extra: THREE.BufferGeometry[] = [], paper = nitro ? INK.nitro : INK.tnt, deep = nitro ? INK.nitroDark : INK.tntDark, cap = nitro ? INK.nitroCap : INK.tntCap;
  for (let i = 0; i < 9; i++) {
    const x = (i % 3 - 1) * .325, z = (Math.floor(i / 3) - 1) * .325, high = TALL * (.9 + .1 * dice.next()), dark = new THREE.Color(deep);
    kit.tube(.165, .168, high, 10, paper, { x, y: high / 2, z, ry: dice.next() * 6 }, .07, true);
    // The rolled end of the paper, and the pale filling sunk in it.
    kit.add(new THREE.CylinderGeometry(.128, .165, .035, 10, 1, true), paper, { x, y: high + .0175, z }, .05, (_p, c) => c.lerp(new THREE.Color('#ffffff'), .05));
    kit.add(new THREE.RingGeometry(.072, .128, 10, 1).rotateX(-Math.PI / 2), cap, { x, y: high + .02, z }, .1);
    kit.add(new THREE.RingGeometry(.045, .072, 10, 1).rotateX(-Math.PI / 2), nitro ? cap : INK.strap, { x, y: high + .02, z });
    kit.add(new THREE.CircleGeometry(.047, 7).rotateX(-Math.PI / 2), dark, { x, y: high + .021, z });
  }
  for (const y of [.36, .82]) {
    const belt = new THREE.Shape(), r = .505, k = .2;
    belt.moveTo(r, -r + k); belt.lineTo(r, r - k); belt.quadraticCurveTo(r, r, r - k, r); belt.lineTo(-r + k, r); belt.quadraticCurveTo(-r, r, -r, r - k);
    belt.lineTo(-r, -r + k); belt.quadraticCurveTo(-r, -r, -r + k, -r); belt.lineTo(r - k, -r); belt.quadraticCurveTo(r, -r, r, -r + k);
    const outline = belt.getSpacedPoints(nitro ? 32 : 24), position: number[] = [], colors: number[] = [], c = new THREE.Color();
    outline.slice(0, -1).forEach((a, i) => {
      const b = outline[i + 1], stripe = nitro && i % 4 < 2;
      for (const [p, h, lift] of [[a, -.085, 0], [b, -.085, 0], [a, .085, .012], [a, .085, .012], [b, -.085, 0], [b, .085, .012]] as const) {
        position.push(p.x * (1 + lift), y + h, p.y * (1 + lift));
        c.set(nitro ? stripe ? INK.hazardInk : INK.hazard : INK.strap).multiplyScalar(h > 0 ? 1.1 : .86).toArray(colors, colors.length);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    // (listed round the belt clockwise or not, it faces outward)
    g.computeVertexNormals();
    const n = g.getAttribute('normal'), p = g.getAttribute('position');
    if (n.getX(0) * p.getX(0) + n.getZ(0) * p.getZ(0) < 0) {
      for (let i = 0; i < p.count; i += 3) for (const at of [p, n, g.getAttribute('color')]) for (let k2 = 0; k2 < 3; k2++) { const s = at.getComponent(i + 1, k2); at.setComponent(i + 1, k2, at.getComponent(i + 2, k2)); at.setComponent(i + 2, k2, s); }
      g.computeVertexNormals();
    }
    extra.push(g);
  }
  const solid = kit.build();
  if (!nitro) extra.push(fuseRope(TALL + .01, .34));
  return join([solid, ...extra]);
}
function fuseRope(from: number, high: number): THREE.BufferGeometry {
  return sweep(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return { at: new THREE.Vector3(.13 * Math.sin(t * 3.4), from - .06 + high * t, .09 * Math.sin(t * 5)), radius: .034 - .006 * t }; }), 5, INK.rope,
    () => 1, (_p, t, _w, c) => { if (t > .9) c.multiplyScalar(.25); });
}

/** A skirt of thrown-up earth round whatever sticks out of the ground: a dark disc that reads from thirty metres. */
function skirtGeometry(seed: number, high: number): THREE.BufferGeometry {
  const rings = [[0, high], [.34, high * .96], [.62, high * .52], [.86, high * .16], [1.06, .012]], sides = 24, position: number[] = [], colors: number[] = [], index: number[] = [], c = new THREE.Color();
  rings.forEach(([r, y], i) => {
    for (let j = 0; j < sides; j++) {
      const w = j / sides * Math.PI * 2, n = fbm(Math.cos(w) * 1.6 + seed, Math.sin(w) * 1.6, r * 2), far = i === rings.length - 1;
      position.push(Math.cos(w) * r * (1 + (far ? .13 : .06) * n), Math.max(.012, y * (1 + .4 * n)), Math.sin(w) * r * (1 + (far ? .13 : .06) * n));
      c.set(INK.mound).lerp(_ink.set(INK.dugDark), unit(.45 - y * 1.6 + .5 * n)).multiplyScalar(.86 + .3 * unit(y / Math.max(.05, high))).toArray(colors, colors.length);
      if (i < rings.length - 1) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index);
  g.computeVertexNormals();
  const clods = new Kit(new Dice(seed * 31 + 5)), dice = new Dice(seed * 17 + 3);
  for (let i = 0; i < 7; i++) { const w = dice.next() * 6.283, r = dice.range(.55, 1.08), s = dice.range(.05, .11); clods.add(new THREE.IcosahedronGeometry(s, 0), INK.mound, { x: Math.cos(w) * r, y: s * .6 + high * .2 * (1.1 - r), z: Math.sin(w) * r, ry: w }, .22); }
  return join([g, clods.build()]);
}
const _ink = new THREE.Color();

/** A bed of freshly turned earth, one metre by one: it is stretched to the bed's own size. */
function bedGeometry(seed: number): THREE.BufferGeometry {
  const n = 11, position: number[] = [], colors: number[] = [], index: number[] = [], c = new THREE.Color();
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / n, edge = Math.min(u, 1 - u, v, 1 - v), rise = smooth(edge / .1), lump = fbm(u * 5 + seed, v * 5 - seed, seed), rake = .5 + .5 * Math.sin(v * 44 + 1.4 * noise3(u * 3, v * 2, seed));
    // (the rim is ragged by a hand's breadth: dug by hand, not cut with a knife)
    const ragged = edge < .001 ? .012 * noise3(u * 9 + seed, v * 9) : 0;
    position.push(u - .5 + (u === 0 || u === 1 ? ragged : 0), .012 + rise * (.045 + .03 * lump + .014 * rake), v - .5 + (v === 0 || v === 1 ? ragged : 0));
    c.set(INK.dug).lerp(_ink.set(INK.dugDark), unit(.32 - .5 * lump + .3 * (1 - rake) + .4 * (1 - rise))).toArray(colors, colors.length);
    if (i < n && j < n) { const a = j * (n + 1) + i; index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index); g.computeVertexNormals();
  return g.toNonIndexed();
}

/** What is left: a black bowl in a collar of thrown earth. Two metres across. (Its floor lies just over the light of a charge
 * that glows beside it: a hole that is spent must stay black.) */
export function craterGeometry(seed: number): THREE.BufferGeometry {
  const rings = [[0, .064], [.36, .064], [.6, .068], [.8, .17], [.97, .15], [1.2, .016]], sides = 26, position: number[] = [], colors: number[] = [], index: number[] = [], c = new THREE.Color();
  rings.forEach(([r, y], i) => {
    for (let j = 0; j < sides; j++) {
      const w = j / sides * Math.PI * 2, n = fbm(Math.cos(w) * 2.1 + seed, Math.sin(w) * 2.1, r * 3), ray = i > 3 ? .13 * Math.max(0, Math.sin(w * 7 + seed)) : 0;
      position.push(Math.cos(w) * r * (1 + .1 * n + ray), Math.max(i < 3 ? .062 : .016, y * (1 + (i < 3 ? .1 : .8) * n)), Math.sin(w) * r * (1 + .1 * n + ray));
      c.set(INK.scorch).lerp(_ink.set(INK.dugDark), smooth((r - .55) / .4)).lerp(_ink.set(INK.scorch), i === rings.length - 1 ? .55 : 0).multiplyScalar(1 + .3 * n).toArray(colors, colors.length);
      if (i < rings.length - 1) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index); g.computeVertexNormals();
  return g.toNonIndexed();
}

/** The signs, laid flat in thick pale stone: about 2.1 m, told apart by outline alone. */
function signShape(sign: ChargeSign, size = 1): THREE.Shape {
  const s = new THREE.Shape();
  if (sign === 'moon') {
    s.absarc(0, 0, 1.05 * size, .32 * Math.PI, 1.68 * Math.PI, false);
    s.absarc(.46 * size, 0, .82 * size, 1.6 * Math.PI, .4 * Math.PI, true);
  } else if (sign === 'ring') {
    s.absarc(0, 0, 1.02 * size, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, .58 * size, 0, Math.PI * 2, true); s.holes.push(hole);
  } else {
    s.moveTo(0, 1.12 * size); s.lineTo(-1.08 * size, -.8 * size); s.lineTo(1.08 * size, -.8 * size); s.closePath();
  }
  return s;
}
function signGeometry(sign: ChargeSign): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(signShape(sign), { depth: .06, bevelEnabled: true, bevelThickness: .035, bevelSize: .04, bevelSegments: 1, curveSegments: sign === 'peak' ? 1 : 20 }).rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  const p = g.getAttribute('position'), colors = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.set(INK.chalk).multiplyScalar((p.getY(i) > .05 ? 1 : .62) * (.94 + .12 * noise3(p.getX(i) * 3, p.getZ(i) * 3))).toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return put(g, 0, .045, 0);
}

function flagGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(9));
  kit.tube(.03, .042, 1.5, 6, INK.timberPale, { y: .7, rz: .07 }, .05);
  const cloth = new THREE.BufferGeometry(), p = [[-.07, 1.42, 0], [.62, 1.2, .1], [-.05, 1.0, 0]];
  const both = [...p, p[0], p[2], p[1]].flat();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(both, 3)); cloth.computeVertexNormals();
  kit.add(cloth, INK.tnt);
  return kit.build();
}

/** Lit from inside, seen by its own light: a full square and a full disc, softened only at the very rim. */
function lampGeometry(round: boolean): THREE.BufferGeometry {
  const g = round ? new THREE.RingGeometry(.001, 1, 28, 3) : new THREE.PlaneGeometry(1, 1, 8, 8);
  g.rotateX(-Math.PI / 2); g.deleteAttribute('uv');
  const p = g.getAttribute('position'), colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const edge = round ? 1 - Math.hypot(p.getX(i), p.getZ(i)) : 2 * Math.min(.5 - Math.abs(p.getX(i)), .5 - Math.abs(p.getZ(i)));
    colors.fill(edge < .02 ? .55 : 1, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}
/** The same square with the cross of the sheets over it, dark. */
function crossGeometry(): THREE.BufferGeometry {
  const square = lampGeometry(false).toNonIndexed(), parts = [square], half = .055;
  for (const turn of [Math.PI / 4, -Math.PI / 4]) {
    const bar = new THREE.PlaneGeometry(1.06, half * 2).rotateX(-Math.PI / 2).rotateY(turn).translate(0, .012, 0).toNonIndexed(), n = bar.getAttribute('position').count;
    bar.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.07), 3)); parts.push(bar);
  }
  return join(parts);
}

/** Round soft lights that face the eye: nitro's halo, the spark on a burning fuse, the little lights of mercy. */
function haloMaterial(): THREE.ShaderMaterial {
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
  live: Slot[]; crater?: Slot; flag?: Slot; lamp?: Slot; halo?: Slot; mercy?: Slot;
  bundle?: Slot;
  tip: THREE.Vector3; reach: number;
  state: string;
}
const GONE = new THREE.Matrix4().makeScale(0, 0, 0), _m = new THREE.Matrix4(), _g = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();

export class ChargeArt {
  readonly group = new THREE.Group();
  private readonly drawn: Drawn[] = [];
  private readonly touched = new Set<THREE.InstancedMesh>();
  /** How many of each mesh are to be seen: craters, flags and lamps are drawn only while there are any. */
  private readonly shown = new Map<THREE.InstancedMesh, number>();
  private readonly lit: THREE.MeshLambertMaterial;
  /** Earth and stone lying flat: no edge of moonlight on them, or the whole field would shine blue from low down. */
  private readonly earth = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly lamp: THREE.MeshBasicMaterial;
  private readonly halo: THREE.ShaderMaterial;
  private readonly shapes = new Map<string, THREE.BufferGeometry>();

  constructor(parent: THREE.Object3D, private readonly buried: BuriedCharges, private readonly clock: { value: number }) {
    this.group.name = 'Buried charges'; this.group.userData.solidSurface = 'none'; parent.add(this.group);
    this.lit = groveMaterial(clock);
    this.lamp = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .82, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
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
    const at = (charge: Charge, y = 0, turn = 0, sx = 1, sy = 1, sz = 1, tilt = 0, lean = 0): THREE.Matrix4 => {
      const [rx, rz] = charge.data.tilt ?? [0, 0];
      return _m.compose(_p.set(0, y, 0), _q.setFromEuler(_e.set(tilt, turn, lean, 'YXZ')), _s.set(sx, sy, sz))
        .premultiply(_g.makeRotationFromEuler(_e.set(rx * Math.PI / 180, 0, rz * Math.PI / 180, 'YXZ')).setPosition(charge.pos));
    };
    for (const charge of charges) {
      const { data, nitro, dud } = charge, show = data.show ?? 0, dice = new Dice(charge.index * 2654435761 + 97); dice.next();
      const reach = Math.sqrt(Math.max(.2, (charge.rules.blast + .5) ** 2 - .5)), kind = nitro ? 'nitro' : 'tnt';
      const own: Drawn = { charge, live: [], tip: new THREE.Vector3(charge.pos.x, charge.pos.y + Math.max(.3, show * TALL + .3), charge.pos.z), reach, state: '' };
      this.drawn.push(own);
      const live = (slot: Slot): void => { own.live.push(slot); };
      if (data.plate && !nitro) {
        const v = charge.index % 3;
        if (!data.bare) ask(`bed${v}`, () => bedGeometry(3 + v * 7), this.earth, false, at(charge, 0, dice.next() < .5 ? 0 : Math.PI, data.plate[0], 1, data.plate[1]), live);
        if (data.sign) ask(`sign ${data.sign}`, () => signGeometry(data.sign!), this.earth, false, at(charge, 0, dice.range(-.07, .07)), live);
      } else if (!dud) ask(`skirt${charge.index % 3}${show >= .3 ? 'a' : 'b'}`, () => skirtGeometry(5 + charge.index % 3 * 11, show >= .3 ? .2 : .34), this.earth, false, at(charge, 0, dice.next() * 6.28, 1.12, 1, 1.12), live);
      if (!dud && show >= .3) ask(kind, () => bundleGeometry(nitro), this.lit, true, at(charge, -(1 - show) * TALL, dice.next() * 6.28, 1, 1, 1, dice.range(-.13, .13), dice.range(-.13, .13)), slot => { live(slot); own.bundle = slot; });
      else if (!dud && show > 0) ask(`${kind} tips`, () => tipsGeometry(nitro), this.lit, true, at(charge, data.plate && !nitro ? .02 : .2, dice.next() * 6.28, 1, clamp(show / .22, .5, 1.4), 1), slot => { live(slot); own.bundle = slot; });
      else if (!dud && (!data.plate || nitro)) ask(`${kind} end`, () => nitro ? cracksGeometry() : fuseEnd(), nitro ? this.lamp : this.lit, false, at(charge, nitro ? .06 : .3, dice.next() * 6.28), live);
      if (nitro) ask('halo', () => new THREE.PlaneGeometry(2, 2), this.halo, false, at(charge, Math.max(.25, show * TALL * .8), 0, 1.25, 1.25, 1.25), slot => { own.halo = slot; });
      if (dud) {
        ask('lamp square', () => lampGeometry(false), this.lamp, false, at(charge, .075, 0, data.plate![0] * .93, 1, data.plate![1] * .93), slot => { own.lamp = slot; });
        ask('halo', () => new THREE.PlaneGeometry(2, 2), this.halo, false, at(charge, .9, 0, .42, .42, .42), slot => { own.mercy = slot; });
        continue;
      }
      if (data.plate) ask('lamp cross', crossGeometry, this.lamp, false, at(charge, .08, 0, data.plate[0], 1, data.plate[1]), slot => { own.lamp = slot; });
      else ask('lamp disc', () => lampGeometry(true), this.lamp, false, at(charge, .05, 0, reach, 1, reach), slot => { own.lamp = slot; });
      if (!nitro) ask('spark', () => new THREE.PlaneGeometry(2, 2), this.halo, false, at(charge), slot => { own.halo = slot; });
      ask(`crater${charge.index % 2}`, () => craterGeometry(13 + charge.index % 2 * 9), this.earth, false,
        at(charge, 0, dice.next() * 6.28, data.plate ? data.plate[0] * .42 : .98, 1, data.plate ? data.plate[1] * .42 : .98), slot => { own.crater = slot; });
      ask('flag', flagGeometry, this.lit, true, at(charge, 0, dice.range(-.5, .5)), slot => { own.flag = slot; });
    }
    for (const [name, { geometry, material, shadow, slots }] of wanted) {
      const mesh = new THREE.InstancedMesh(this.shape(name, geometry), material, slots.length);
      mesh.name = `Charges · ${name}`; mesh.receiveShadow = material === this.lit || material === this.earth; mesh.userData.castShadow = shadow; mesh.castShadow = shadow;
      // (`noShadow` is for what is made of light: it would keep the trees' shadows off the earth too)
      if (!mesh.receiveShadow) mesh.userData.noShadow = true;
      mesh.userData.solidSurface = 'none'; mesh.userData.visualOnly = true; mesh.raycast = () => {};
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      slots.forEach(({ place, put }, i) => { mesh.setMatrixAt(i, place); mesh.setColorAt(i, _c.setRGB(1, 1, 1)); put({ mesh, at: i, place, on: true }); });
      this.shown.set(mesh, slots.length);
      mesh.computeBoundingSphere(); mesh.boundingSphere!.radius += 2;
      if (material === this.halo) mesh.renderOrder = 6; else if (material === this.lamp) mesh.renderOrder = 3;
      this.group.add(mesh);
    }
  }
  private set(slot: Slot | undefined, on: boolean): void {
    if (!slot) return;
    if (slot.on !== on) { slot.on = on; this.shown.set(slot.mesh, this.shown.get(slot.mesh)! + (on ? 1 : -1)); }
    slot.mesh.setMatrixAt(slot.at, on ? slot.place : GONE); this.touched.add(slot.mesh);
  }
  private tint(slot: Slot | undefined, colour: THREE.Color): void { if (slot) { slot.mesh.setColorAt(slot.at, colour); slot.mesh.instanceColor!.needsUpdate = true; } }

  /** Called for every picture. Beyond `reach` metres the air has swallowed it. */
  view(camera?: THREE.Camera, reach = Infinity): void {
    const time = this.clock.value;
    for (const own of this.drawn) {
      const { charge } = own, { state } = charge, mercy = charge.dud && state === 'set' && (this.buried.falls.get(charge.field) ?? 0) >= 2;
      const key = `${state}${charge.found ? 'f' : ''}${mercy ? 'm' : ''}`;
      if (key !== own.state) {
        own.state = key;
        const there = state !== 'spent' || charge.dud;
        for (const slot of own.live) this.set(slot, there);
        this.set(own.crater, state === 'spent' && !charge.dud); this.set(own.flag, charge.found && state === 'set');
        this.set(own.lamp, state === 'lit' || charge.dud && state === 'spent');
        this.set(own.halo, state === 'lit' || charge.nitro && state === 'set'); this.set(own.mercy, mercy);
        if (own.bundle) this.tint(own.bundle, _c.setRGB(1, 1, 1));
      }
      if (state === 'lit') {
        // Slow and red at the click, quick and white at the end.
        const left = unit(charge.t / Math.max(.2, charge.rules.fuse)), beat = .5 + .5 * Math.cos((1 - left) ** 1.5 * 34), hot = (1 - left) ** 3;
        this.tint(own.lamp, _c.copy(RED).lerp(HOT, .75 * hot ** 3 + .05 * beat).multiplyScalar(.5 + .5 * beat));
        if (own.bundle) {
          const { slot, jump } = { slot: own.bundle, jump: .05 * beat };
          slot.mesh.setMatrixAt(slot.at, _m.copy(slot.place).setPosition(slot.place.elements[12] + .03 * Math.sin(charge.t * 91), slot.place.elements[13] + .1 * (1 - left) + jump, slot.place.elements[14] + .03 * Math.cos(charge.t * 83)));
          this.touched.add(slot.mesh); this.tint(slot, _c.setRGB(1.35 + beat, 1 + hot, 1 + hot));
        }
        if (own.halo) {
          const size = .55 + .3 * beat + .9 * hot;
          own.halo.mesh.setMatrixAt(own.halo.at, _m.makeScale(size, size, size).setPosition(own.tip)); this.touched.add(own.halo.mesh);
          this.tint(own.halo, charge.nitro ? _c.copy(GREEN) : _c.setRGB(1, .2 + .4 * hot, .06 + .2 * hot).multiplyScalar(charge.data.plate && !charge.stepped ? .35 : 1));
        }
      } else if (charge.nitro && state === 'set') this.tint(own.halo, _c.copy(GREEN).multiplyScalar(.42 + .16 * Math.sin(time * 2.6 + charge.index)));
      else if (charge.dud) {
        if (state === 'spent') this.tint(own.lamp, _c.copy(GOLD).multiplyScalar(charge.t < .5 ? 1.05 - .75 * smooth(charge.t / .5) : .3));
        if (mercy && own.mercy) {
          own.mercy.mesh.setMatrixAt(own.mercy.at, _m.copy(own.mercy.place).setPosition(charge.pos.x + .5 * Math.sin(time * .9 + charge.index), charge.pos.y + .8 + .2 * Math.sin(time * 1.7 + charge.index), charge.pos.z + .5 * Math.cos(time * .7 + charge.index * 2)));
          this.touched.add(own.mercy.mesh); this.tint(own.mercy, _c.copy(GOLD).multiplyScalar(.75 + .25 * Math.sin(time * 3.1 + charge.index)));
        }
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
    this.lit.dispose(); this.earth.dispose(); this.lamp.dispose(); this.halo.dispose();
  }
}

/** Four sticks standing a hand high out of the earth. */
function tipsGeometry(nitro: boolean): THREE.BufferGeometry {
  const dice = new Dice(nitro ? 23 : 19), kit = new Kit(dice), paper = nitro ? INK.nitro : INK.tnt, cap = nitro ? INK.nitroCap : INK.tntCap;
  for (const [x, z, lean] of [[-.2, -.13, -.1], [.18, -.18, .09], [-.11, .2, .05], [.24, .17, -.06]]) {
    const high = dice.range(.24, .36);
    kit.tube(.155, .16, high, 9, paper, { x, y: high / 2 - .04, z, rz: lean }, .08, true);
    kit.add(new THREE.RingGeometry(.05, .155, 9, 1).rotateX(-Math.PI / 2), cap, { x: x - lean * high * .5, y: high - .035, z, rz: lean }, .08);
    kit.add(new THREE.CircleGeometry(.052, 7).rotateX(-Math.PI / 2), nitro ? INK.nitroDark : INK.tntDark, { x: x - lean * high * .5, y: high - .034, z, rz: lean });
  }
  return nitro ? kit.build() : join([kit.build(), put(fuseRope(.24, .3), .03, 0, .02)]);
}
/** A finger of fuse left sticking out of the heap. */
function fuseEnd(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(5));
  // (a rag of red paper tied to it, so that he would find it again)
  kit.block(.26, .13, .05, .02, INK.tnt, { x: .13, y: .3, z: .04, rz: -.35, ry: .5 });
  return join([sweep(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return { at: new THREE.Vector3(.2 * Math.sin(t * 2.6) - .05, -.05 + .42 * t, .1 * Math.sin(t * 4)), radius: .05 - .01 * t }; }), 6, INK.rope), kit.build()]);
}
/** Light coming up through split earth: a star of thin wedges. */
function cracksGeometry(): THREE.BufferGeometry {
  const dice = new Dice(29), position: number[] = [], colors: number[] = [];
  for (let i = 0; i < 7; i++) {
    const w = (i + dice.range(-.3, .3)) / 7 * Math.PI * 2, long = dice.range(.55, 1), half = dice.range(.05, .09), bend = w + dice.range(-.3, .3);
    const mid = [Math.cos(w) * long * .5, Math.sin(w) * long * .5], end = [mid[0] + Math.cos(bend) * long * .5, mid[1] + Math.sin(bend) * long * .5], sx = -Math.sin(w) * half, sz = Math.cos(w) * half;
    const y = (r: number): number => .27 * (1 - r) + .02;
    for (const [a, b, c] of [[[0, 0], [mid[0] - sx, mid[1] - sz], [mid[0] + sx, mid[1] + sz]], [[mid[0] + sx, mid[1] + sz], [mid[0] - sx, mid[1] - sz], end]]) for (const p of [a, c, b]) {
      const r = Math.hypot(p[0], p[1]); position.push(p[0], y(r), p[1]); _c.copy(GREEN).multiplyScalar(1 - .5 * r).toArray(colors, colors.length);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals();
  return g;
}
