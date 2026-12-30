import * as THREE from 'three';
import { Dice, INK, Kit, clamp, contact, fbm, join, lerp, noise3, put, smooth, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHERE PEOPLE LIVED, and what belongs to the water's edge: shacks of planks and iron, one of them fallen in, one still standing over
// the water on its posts; a boat with a hole in it, a jetty that no longer gets anywhere, nets that nobody took in. Whoever they
// were, they went all at once, and took nothing. The water has come up since.
//
// At night a roof is what one sees of a house, so the roofs were drawn first: ribbed iron, a sheet missing here, a corner hanging
// there, and one line of it broken.

type V = readonly [number, number, number];
const scratch = new THREE.Color();
const mix = (a: string, b: string, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(scratch.set(b), clamp(k, 0, 1)).multiplyScalar(times);
const v3 = (p: V): THREE.Vector3 => new THREE.Vector3(...p);
const GREY = '#8a867a';

/** Triangles laid by hand, listed counter-clockwise as they are seen; each has corners of its own, so its face is flat. The
 * last numbers are how far each corner stirs in the air, for what is thin. */
class Faces {
  private readonly position: number[] = [];
  private readonly color: number[] = [];
  private readonly stir: number[] = [];
  tri(a: V, b: V, c: V, ka: THREE.Color, kb = ka, kc = ka, sa = 0, sb = 0, sc = 0): this {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) < 2e-6) return this; // (nothing of it is left at a hip)
    this.position.push(...a, ...b, ...c); this.color.push(ka.r, ka.g, ka.b, kb.r, kb.g, kb.b, kc.r, kc.g, kc.b); this.stir.push(sa, sb, sc);
    return this;
  }
  quad(a: V, b: V, c: V, d: V, ka: THREE.Color, kb = ka, kc = ka, kd = ka): this { return this.tri(a, b, c, ka, kb, kc).tri(a, c, d, ka, kc, kd); }
  /** A leaf from its foot to its tip, folded along its rib so that its halves take the light differently. `yaw` is where it
   * points, `rise` how steeply it starts, `droop` how far its tip comes down again. */
  blade(foot: V, yaw: number, long: number, wide: number, rise: number, droop: number, ink: THREE.Color, tip = ink, stir = .06): this {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)], at = (t: number, side: number, up: number): V => [foot[0] + c * t * long * Math.cos(rise) - s * side, foot[1] + t * long * Math.sin(rise) - droop * t * t + up, foot[2] + s * t * long * Math.cos(rise) + c * side];
    const dark = ink.clone().multiplyScalar(.72), mid = at(.5, 0, wide * .16), left = at(.45, -wide / 2, -wide * .1), right = at(.45, wide / 2, -wide * .1), end = at(1, 0, 0);
    return this.tri(foot, left, mid, dark, ink, ink, 0, stir * .4, stir * .4).tri(foot, mid, right, dark, ink, ink, 0, stir * .4, stir * .4).tri(left, end, mid, ink, tip, ink, stir * .4, stir, stir * .4).tri(mid, end, right, ink, tip, ink, stir * .4, stir, stir * .4);
  }
  /** How far the corners of the square laid last stir. */
  stirred(a: number, b: number, c: number, d: number): this { const n = this.stir.length; [a, b, c, a, c, d].forEach((k, i) => { this.stir[n - 6 + i] = k; }); return this; }
  build(thin = false): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    if (thin) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.stir, 1));
    g.computeVertexNormals();
    return g;
  }
}
/** Goes over a finished solid once more, corner by corner: damp, mould, moss, worn edges. */
function weather(g: THREE.BufferGeometry, paint: (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) => void): THREE.BufferGeometry {
  const at = g.getAttribute('position'), normal = g.getAttribute('normal'), color = g.getAttribute('color'), p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); n.fromBufferAttribute(normal, i); c.fromBufferAttribute(color, i); paint(p, n, c); color.setXYZ(i, c.r, c.g, c.b); }
  return g;
}
/** Stone and render that have stood in many rains: dark from the ground up, green in the shade, grey streaks from every edge above. */
const washed = (foot: number, wet = .75) => (p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color): void => {
  const up = p.y - foot, streak = clamp(1.7 * noise3(p.x * 3.1 + p.z * 2.7, p.y * .35, 4.2) - .25, 0, 1), green = clamp(.2 + 1.3 * fbm(p.x * .7 + 3, p.y * .6, p.z * .7), 0, 1);
  c.lerp(scratch.set(INK.damp), .55 * streak).lerp(scratch.set(INK.moss), .38 * smooth(green)).lerp(scratch.set(INK.damp), .62 * (1 - smooth(up / wet)));
  if (n.y > .7) c.lerp(scratch.set(INK.stoneDark), .35);
};

const pole = (a: V, b: V, r: number, ink: THREE.ColorRepresentation, sides = 5, end = r): THREE.BufferGeometry => sweep([{ at: v3(a), radius: r }, { at: v3(b), radius: end }], sides, ink);
/** A thing turned on a wheel, smooth round and hard at no edge; `paint` takes the height. */
function turned(profile: readonly (readonly [number, number])[], sides: number, ink: string, paint?: (p: THREE.Vector3, c: THREE.Color) => void): THREE.BufferGeometry {
  const kit = new Kit(); kit.add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), ink, {}, 0, paint);
  return kit.build();
}
// ---------------------------------------------------------------------------------------------------------- roofs
/** One side of a roof, in a frame of its own: x along the eaves, z out to them (the ridge at z = 0), t from the eaves, 0, to the top, 1. */
interface Slope { left: number; right: number; run: number; low: number; rise: number }
type Profile = readonly (readonly [number, number])[];
const onSlope = (s: Slope, x: number, t: number, h = 0): V => [x, s.low + s.rise * t + h, s.run * (1 - t)];
/** Iron on it, up and down, in sheets that have each rusted by themselves. `gone` answers where there is none; `sag` pulls it down. */
function sheets(s: Slope, ribs: number, seed: number, gone: (x: number, t: number) => boolean = () => false, sag: (x: number, t: number) => number = () => 0): THREE.BufferGeometry {
  const faces = new Faces(), segs = 4, high = .075, X = (i: number): number => lerp(s.left, s.right, i / (ribs * 2)), wide = 1.05;
  const at = (i: number, k: number, under = 0): V => { const x = X(i), t = k / segs, sheet = Math.floor((x - s.left) / wide), [a, b, c] = onSlope(s, x, t, (i % 2 ? high : 0) + sag(x, t) - under + .03 * noise3(sheet * 2.7, seed, t)); return [a, b, k ? c : c + .12 * noise3(sheet * 5.1, seed)]; };
  const ink = (i: number, k: number): THREE.Color => { const x = X(i), sheet = Math.floor((x - s.left) / wide), rusty = clamp(.42 + .3 * noise3(sheet * 3.7, seed) + .85 * fbm(x * .9 + seed, k * .7) + (k ? 0 : .25), 0, 1); return mix(INK.iron, '#5a3b29', .95 * smooth(rusty), (i % 2 ? 1.15 : .66) * (.92 + .12 * noise3(i, sheet))).lerp(scratch.set(INK.moss), .35 * smooth(1.3 * fbm(x * .6 + 9, k * .5 + seed))); };
  for (let i = 0; i < ribs * 2; i++) for (let k = 0; k < segs; k++) {
    if (gone((X(i) + X(i + 1)) / 2, (k + .5) / segs)) continue; const [a, b, c, d] = [ink(i, k), ink(i + 1, k), ink(i + 1, k + 1), ink(i, k + 1)];
    faces.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), a, b, c, d); if (i % 2 === 0) { const e = a.clone().multiplyScalar(.3); faces.quad(at(i, k + 1, .02), at(i + 2, k + 1, .02), at(i + 2, k, .02), at(i, k, .02), e); }
  }
  return faces.build();
}

// ------------------------------------------------------------------------------------------------- the houses
/** Upright planks along X, `from` to `to`, none of them quite straight; `cut` says how high each still reaches (0: it is gone). */
function planks(wood: Kit, from: number, to: number, y: number, high: number, z: number, seed: number, cut: (x: number) => number = () => 1): void {
  const n = Math.max(1, Math.round((to - from) / .34)), w = (to - from) / n; for (let i = 0; i < n; i++) { const x = from + w * (i + .5), k = cut(x), h = high * k; if (k <= .05) continue; wood.box(w - .02, h, .05, mix(INK.timber, GREY, .45 + .3 * noise3(i * 1.7, seed), .82 + .25 * noise3(i * 2.9, seed + 4)), { x, y: y + h / 2, z: z + .02 * noise3(i * 3.1, seed), rz: .022 * noise3(i * 2.3, seed + 8) }, .12); }
}
/** Boards nailed across where a window was. */
function across(wood: Kit, x: number, y: number, z: number, w: number, count: number, seed: number): void { for (let i = 0; i < count; i++) wood.box(w + .3 * Math.abs(noise3(i * 3.3, seed)), .15, .04, mix(INK.timberPale, GREY, .6, .8), { x: x + .1 * noise3(i, seed), y: y + (i - (count - 1) / 2) * .23, z: z + .012 * i, rz: .16 * noise3(i * 2.1, seed + 3) }, .15); }
/** A few long blades at the foot of something, and what climbs from there. */
function rank(leaf: Faces, x: number, z: number, y: number, s: number, seed: number): void { const dice = new Dice(seed * 71 + 5); for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed; leaf.blade([x + .14 * s * Math.cos(a * 1.6), y - .04, z + .14 * s * Math.sin(a * 1.3)], a, s * dice.range(.7, 1.3), s * .09, dice.range(.95, 1.4), s * dice.range(.1, .5), mix(INK.leafDark, INK.leaf, dice.next()), mix(INK.leaf, i % 4 ? INK.leafLight : INK.leafDry, .7)); } }
function climber(leaf: Faces, solid: THREE.BufferGeometry[], line: readonly V[], leaves: number, seed: number): void {
  const dice = new Dice(seed * 131 + 7), curve = new THREE.CatmullRomCurve3(line.map(v3)), p = new THREE.Vector3(); solid.push(sweep(Array.from({ length: 6 }, (_, i) => ({ at: curve.getPoint(i / 5), radius: .03 * (1 - .12 * i) })), 3, INK.root));
  for (let i = 0; i < leaves; i++) { curve.getPoint((i + .5) / leaves, p); leaf.blade([p.x, p.y, p.z + .04], dice.range(0, 6.3), dice.range(.2, .36), dice.range(.14, .22), dice.range(-.4, .6), .12, mix(INK.leafDark, INK.leaf, dice.next()), mix(INK.leaf, INK.leafLight, .5), .04); }
}
/** One room of planks under iron, on a low heap of earth. The roof has let go of its right-hand end and lies on what is left of the wall.
 * `lit`: in one of them, all along this road, there is a light on behind the boards. */
function shack(lit: boolean): GroveModel {
  const solid: THREE.BufferGeometry[] = [], glowing: THREE.BufferGeometry[] = [], leaf = new Faces(), wood = new Kit(new Dice(81)), FLOOR = .3, [wx, wz] = [3.7, 2.1], dark = mix(INK.timberDark, GREY, .2), HIGH = 2.25;
  const earth = new Kit(new Dice(82)); earth.add(new THREE.BoxGeometry(8.8, .6, 5.6, 9, 1, 5), INK.mud, { y: 0 }, 0);
  solid.push(weather(earth.build(), (p, n, c) => { const e = p.y > .2; c.set(INK.mud).lerp(scratch.set(INK.moss), e ? .3 + .4 * fbm(p.x * .7, p.z * .7) : .15); if (!e) c.multiplyScalar(.55); if (n.y < .5) c.multiplyScalar(.8); }));
  const slump = solid[0].getAttribute('position'); for (let i = 0; i < slump.count; i++) { const [x, y, z] = [slump.getX(i), slump.getY(i), slump.getZ(i)], low = y < 0 ? .3 : 0; slump.setXYZ(i, x + Math.sign(x) * low + .14 * noise3(x * .9, z * .9, 1), y + (y > 0 ? .05 * noise3(x * .8, z * .8, 5) : -.02), z + Math.sign(z) * low + .14 * noise3(x * .9, z * .9, 7)); } solid[0].computeVertexNormals();
  // Walls: the front with a door that stands open on nothing and a window nailed up; toward the fallen end they break off lower and lower.
  const broke = (x: number): number => x > 1.6 ? clamp(1 - (x - 1.6) / 2.1 * .62 + .2 * noise3(x * 3, 2), .2, 1) : 1;
  planks(wood, -wx, -2.75, FLOOR, HIGH, wz, 1); planks(wood, -1.65, -.55, FLOOR, HIGH, wz, 2); planks(wood, .5, wx, FLOOR, HIGH, wz, 3, x => Math.abs(x - 2.35) < .16 ? 0 : broke(x)); wood.box(1.14, .72, .05, mix(INK.timber, GREY, .5), { x: -2.2, y: FLOOR + .36, z: wz }, .1); wood.box(1.14, .5, .05, mix(INK.timber, GREY, .5), { x: -2.2, y: FLOOR + HIGH - .25, z: wz }, .1);
  across(wood, -2.2, FLOOR + 1.22, wz + .05, 1.2, 4, 5); for (const x of [-.55, .5]) wood.box(.1, HIGH, .12, dark, { x, y: FLOOR + HIGH / 2, z: wz + .02 }); wood.box(1.2, .1, .14, dark, { x: 0, y: FLOOR + 2.02, z: wz + .02 }); wood.box(.95, 1.9, .05, mix(INK.shutterGreen, GREY, .6), { x: .82, y: FLOOR + .93, z: wz + .42, ry: -1.1, rz: .07 }, .1);
  for (const s of [-1, 1]) { wood.frame({ x: s * wx, y: 0, z: 0, ry: s * Math.PI / 2 }); planks(wood, -wz, wz, FLOOR, HIGH, 0, 5 + s, s > 0 ? x => .55 + .35 * noise3(x * 1.4, 9) : undefined); wood.frame(); } wood.box(wx * 2, HIGH, .05, mix(INK.timber, GREY, .5, .5), { y: FLOOR + HIGH / 2, z: -wz });
  for (const [x, h, lean] of [[-wx, 2.4, 0], [-1.6, 2.3, .02], [1.55, 2.2, -.05], [wx, 1.35, -.2]]) { wood.box(.13, h, .13, dark, { x, y: FLOOR + h / 2 - .1, z: wz + .06, rz: lean }, .1); solid.push(pole([x * 1.04, -.1, wz + 1.0], [x * 1.04 + lean * 2, h + .02, wz + 1.0], .06, dark, 5)); }
  // Black inside; or a lamp somewhere in there that one sees behind the boards of the window, and a little of it as far as the door.
  const room = new Faces(), black = new THREE.Color('#0c0a08'); room.quad([-wx + .1, FLOOR, wz - .3], [1.5, FLOOR, wz - .3], [1.5, FLOOR + HIGH, wz - .3], [-wx + .1, FLOOR + HIGH, wz - .3], black); solid.push(room.build());
  if (lit) { const light = new Faces(), warm = new THREE.Color('#c9762b'), dim = new THREE.Color('#4a1f0a'), last = new THREE.Color('#1c0b04'); light.quad([-2.8, FLOOR + .6, wz - .12], [-1.55, FLOOR + .6, wz - .12], [-1.55, FLOOR + 1.85, wz - .12], [-2.8, FLOOR + 1.85, wz - .12], dim, warm, warm, dim).quad([-.5, FLOOR + .05, wz - .26], [.46, FLOOR + .05, wz - .26], [.46, FLOOR + 1.95, wz - .26], [-.5, FLOOR + 1.95, wz - .26], dim, last, last, dim); glowing.push(light.build()); }
  // The roof: whole at one end; from the middle on its back is broken, and it goes down to the ground.
  const drop = (x: number): number => -2.0 * smooth((x - 1.1) / 3.2), front: Slope = { left: -4.35, right: 4.45, run: wz + 1.35, low: 2.18, rise: 1.5 }, rear: Slope = { left: -4.45, right: 4.35, run: wz + .5, low: 2.6, rise: 1.08 };
  solid.push(sheets(front, 24, 1, (x, t) => x > .15 && x < 1.2 && t > .3 || x > 3.4 && t < .3, (x, t) => drop(x) * (.75 + .25 * t) - (x > .6 && x < 1.8 ? .16 : 0)), put(sheets(rear, 24, 5, (x, t) => x < -.1 && x > -1.15 && t > .3, (x, t) => drop(-x) * (.75 + .25 * t)), 0, 0, 0, Math.PI));
  for (const x of [.25, .7, 1.15]) solid.push(pole([x, 3.62, 0], [x + .06, 2.06, wz + 1.2], .05, dark, 4)); solid.push(pole([-4.3, 3.62, 0], [1.2, 3.58, 0], .07, dark, 5), pole([1.1, 3.5, .05], [4.3, 1.75, .2], .07, dark, 5), pole([-4.3, 2.14, wz + 1.0], [1.7, 2.12, wz + 1.0], .06, dark, 5));
  const gable = new Faces(), plank = mix(INK.timber, GREY, .5, .7); gable.tri([-wx, FLOOR + HIGH - .1, wz], [-wx, 3.55, 0], [-wx, FLOOR + HIGH - .1, -wz], plank); solid.push(gable.build());
  // A drum for the rain, long full; grass to the sills; something has got as far as the roof.
  solid.push(put(turned([[.3, 0], [.32, .3], [.33, .3], [.32, .34], [.31, .85], [.29, .85], [.001, .8]], 10, INK.iron, (p, c) => { c.lerp(scratch.set('#5a3b29'), clamp(.5 + noise3(p.x * 5, p.y * 3, p.z * 5), 0, 1)); if (p.y > .79 && Math.hypot(p.x, p.z) < .1) c.set(INK.glass); contact(c, p.y, .3, .4); }), -3.35, FLOOR - .03, wz + .55, 0, 1, .03, .04));
  for (const [i, [x, z, s]] of ([[-4.1, 2.9, .9], [-2.4, 2.75, .7], [-.9, 2.8, .6], [1.5, 2.6, .8], [2.6, 3.2, 1], [3.9, 2.8, .9], [.1, .9, .7]] as V[]).entries()) rank(leaf, x, z, .28, s, i + 2);
  climber(leaf, solid, [[-3.9, .2, 2.5], [-3.7, 1.2, 2.25], [-3.95, 2.1, 2.6], [-3.6, 2.75, 2.3], [-3.0, 3.1, 1.6], [-2.7, 3.5, .7]], 18, 3); climber(leaf, solid, [[1.9, .3, 2.3], [2.2, 1.1, 2.3], [2, 1.75, 2.5], [2.5, 2.05, 2.1], [3, 2.2, 1.3]], 13, 5);
  solid.push(wood.build());
  return { geometry: join(solid), leaf: leaf.build(true), glow: glowing.length ? join(glowing) : undefined, lamps: lit ? [{ at: [-2.0, FLOOR + 1.1, wz + .75], colour: '#ffa23f', power: .8 }] : undefined };
}

/** It stands over the water on its posts, and one corner of it has begun to go down. */
function stilts(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), wood = new Kit(new Dice(91)), DECK = 1.2, grey = mix(INK.timber, GREY, .5), dark = mix(INK.timberDark, INK.barkDark, .25), [wx, z0, z1] = [2.2, -1.7, 1.0];
  // Posts straight out of the water, black where it reaches them.
  const wet = (p: THREE.Vector3, _t: number, _w: number, c: THREE.Color): void => { if (p.y < .5) c.lerp(scratch.set(INK.mudDark), .75); };
  const post = (x: number, z: number, top: number, r = .085, lean = 0): void => { solid.push(sweep([{ at: new THREE.Vector3(x + lean, -.9, z), radius: r * 1.1 }, { at: new THREE.Vector3(x + lean * .3, .45, z), radius: r }, { at: new THREE.Vector3(x, top, z), radius: r }], 5, INK.timber, () => 1, wet)); };
  for (const x of [-2.2, 0, 2.2]) { post(x, 1.9, x ? 2.86 : DECK, .085, x * .09); post(x, .0, DECK, .09, -x * .06); post(x, -1.7, DECK, .09, x * .05); }
  for (const s of [-1, 1]) solid.push(pole([s * 2.2, .1, 1.9], [s * .1, 1.05, 1.92], .05, INK.timberDark, 4)); for (const z of [1.9, .1, -1.6]) wood.box(4.8, .14, .14, dark, { y: DECK - .13, z });
  // The floor of the porch has holes in it; the front wall lacks a board or two, and its window is nailed up.
  for (let i = 0; i < 12; i++) { const short = i === 3 || i === 8; wood.box(.36, .07, short ? 2.6 : 3.95 + .16 * noise3(i * 2.7, 1), grey, { x: -2.2 + i * .4, y: DECK - (i === 9 ? .06 : 0), z: (short ? -.55 : .12) + .06 * noise3(i * 1.9, 4), rx: i === 9 ? .04 : 0 }, .2); }
  planks(wood, -wx, -1.5, DECK + .03, 1.8, z1, 1); planks(wood, -.5, .55, DECK + .03, 1.8, z1, 2, x => x > .1 && x < .4 ? 0 : 1); planks(wood, 1.45, wx, DECK + .03, 1.8, z1, 3); wood.box(1.0, .7, .05, grey, { x: -1, y: DECK + .38, z: z1 }, .1); wood.box(1.0, .3, .05, grey, { x: -1, y: DECK + 1.68, z: z1 }, .1); across(wood, -1, DECK + 1.12, z1 + .05, 1.05, 3, 2);
  wood.box(.8, 1.62, .06, mix(INK.shutterBlue, GREY, .6), { x: .95, y: DECK + .78, z: z1 + .3, ry: -.75, rz: .09 }, .1); for (const x of [.57, 1.43]) wood.box(.09, 1.7, .1, dark, { x, y: DECK + .86, z: z1 + .02 }); wood.box(1.0, .09, .1, dark, { x: 1.0, y: DECK + 1.7, z: z1 + .02 });
  const black = new Faces(); black.quad([-wx + .05, DECK, z1 - .14], [wx - .05, DECK, z1 - .14], [wx - .05, DECK + 1.8, z1 - .14], [-wx + .05, DECK + 1.8, z1 - .14], new THREE.Color('#0c0a08')); solid.push(black.build());
  for (const s of [-1, 1]) { wood.frame({ x: s * wx, y: 0, z: (z0 + z1) / 2, ry: s * Math.PI / 2 }); planks(wood, -1.35, 1.35, DECK, 1.8, 0, 6 + s, x => noise3(x * 2.1, s * 5) > .55 ? 0 : 1); wood.frame(); } wood.box(wx * 2, 1.8, .05, mix(INK.timber, GREY, .5, .5), { y: DECK + .9, z: z0 });
  // Its roof: iron, two sheets gone, the front run out low over the porch.
  const front: Slope = { left: -2.75, right: 2.75, run: 2.75, low: 2.78, rise: 1.35 }, rear: Slope = { ...front, run: 1.75, low: 3.0, rise: 1.13 }, crest = -.35;
  solid.push(put(sheets(front, 16, 2, (x, t) => x > .5 && x < 1.45 && t > .25 || x < -1.8 && t < .25, x => -.22 * smooth((x - .8) / 2)), 0, 0, crest), put(sheets(rear, 16, 5, () => false, x => -.22 * smooth((-x - .8) / 2)), 0, 0, crest, Math.PI));
  for (const x of [.6, 1.05, 1.5]) solid.push(pole([x, 4.0, crest], [x, 2.68, 2.35], .04, dark, 4)); solid.push(pole([-2.7, 4.03, crest], [2.7, 3.88, crest], .05, dark, 5), pole([-2.6, 2.74, 1.95], [2.6, 2.62, 1.95], .06, dark, 5));
  const lap = new Faces(); for (const s of [-1, 1]) { const q: V[] = [[s * wx, 3.0, z0], [s * wx, 3.0, z1], [s * wx, 4.0, crest]]; if (s > 0) q.reverse(); lap.tri(q[0], q[1], q[2], mix(INK.timber, GREY, .5, .7)); } solid.push(lap.build());
  // What is left of the landing before it, and of its ladder.
  for (const i of [0, 1, 2, 4, 5]) wood.box(1.02 + .1 * noise3(i, 3), .065, .3, grey, { x: 1.15 + .04 * noise3(i * 2, 6), y: DECK - .1 - (i > 3 ? .12 * (i - 3) : 0), z: 2.32 + i * .345, ry: .05 * noise3(i * 1.4, 2), rx: i > 3 ? .16 : 0, rz: i === 5 ? .2 : 0 }, .24);
  for (const x of [.78, 1.52]) { solid.push(pole([x, DECK - .19, 2.1], [x, DECK - .5, x > 1 ? 4.2 : 4.9], .055, dark, 4)); post(x, 3.6, DECK - .1, .065, (x - 1.15) * .2); post(x + (x > 1 ? .3 : 0), 5.05, x > 1 ? .8 : DECK - .1, .065, (x - 1.15) * .8); }
  climber(leaf, solid, [[-2.25, .3, 1.95], [-2.15, 1.3, 2.05], [-2.35, 2.2, 1.95], [-2.2, 2.95, 1.9], [-1.6, 3.3, 1.2], [-1.0, 3.8, .3]], 17, 7); climber(leaf, solid, [[2.2, .2, .1], [2.35, 1.4, .5], [2.3, 2.3, .8], [2.45, 3.1, 1]], 10, 9);
  solid.push(wood.build());
  return { geometry: join(solid), leaf: leaf.build(true) };
}

/** A round basin on a foot, where water ran once. A piece is out of its rim, and there is nothing in it but leaves. */
function basin(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), stone = mix(INK.stone, INK.stoneDark, .45), n = 14, prof: Profile = [[.5, -.05], [.56, .06], [.4, .16], [.34, .34], [.5, .46], [.76, .58], [.84, .66], [.86, .8], [.74, .82], [.7, .7], [.45, .62], [.001, .6]], faces = new Faces();
  const chip = (j: number, k: number): number => k > 5 && k < 10 && (j === 3 || j === 4) ? .26 : 0, at = (j: number, k: number): V => { const a = j / n * Math.PI * 2, r = prof[k][0] * (1 + .03 * noise3(j * 1.9, k * 1.1)); return [Math.sin(a) * r, prof[k][1] - chip(j % n, k), Math.cos(a) * r]; }, ink = (j: number, k: number): THREE.Color => { const p = at(j, k), c = stone.clone().multiplyScalar((k > 8 ? .5 : 1) * (1 + .2 * noise3(p[0] * 3, p[1] * 5, p[2] * 3))); c.lerp(scratch.set(INK.moss), .55 * smooth(.35 + 1.2 * fbm(p[0] * 1.6 + 3, p[1] * 2, p[2] * 1.6))); contact(c, p[1], .4, .45); return c; };
  for (let j = 0; j < n; j++) for (let k = 0; k < prof.length - 1; k++) faces.quad(at(j, k), at(j + 1, k), at(j + 1, k + 1), at(j, k + 1), ink(j, k), ink(j + 1, k), ink(j + 1, k + 1), ink(j, k + 1));
  solid.push(faces.build()); const kit = new Kit(new Dice(71)); kit.tube(.05, .07, .34, 7, mix(INK.iron, '#5a3b29', .6), { y: .74, rz: .08 }); kit.block(.42, .2, .26, .04, stone, { x: .72, y: .08, z: .62, ry: .6, rz: .12 }, .1); solid.push(kit.build());
  const dice = new Dice(72); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = dice.range(.1, .55); leaf.blade([Math.sin(a) * r, .66 + dice.range(0, .05), Math.cos(a) * r], dice.range(0, 6.3), dice.range(.18, .28), .12, dice.range(-.1, .35), .06, mix(INK.leafDead, INK.leafDry, dice.next()), new THREE.Color(INK.leafDry), 0); } rank(leaf, -.6, .5, .02, .6, 4); rank(leaf, .5, -.6, .02, .7, 7); rank(leaf, .74, .3, .6, .4, 9);
  return { geometry: weather(join(solid), (p, n0, c) => washed(0, .5)(p, n0, c)), leaf: leaf.build(true) };
}

// ------------------------------------------------------------------------------------------------- the water's edge
/** A rowing boat along X, its bow toward -X: laid of lapped boards, two thwarts, one oar. There is a hole in its side, and it has filled
 * with leaves. */
function boat(): GroveModel {
  const faces = new Faces(), solid: THREE.BufferGeometry[] = [], leaf = new Faces(), n = 12, m = 5, tar = mix('#6e7a76', GREY, .5), bare = mix(INK.timber, GREY, .4), inside = mix(INK.timber, INK.barkDark, .45), worn = mix(INK.timberPale, GREY, .5);
  // (its sections: wide and square at the stern, sharp at the stem, rising a little at both ends)
  const point = (i: number, k: number, s: number, t = 0): V => { const u = i / n, x = -2.5 + 4.95 * u, half = .8 * Math.sin(Math.PI * clamp(.06 + u * .72, 0, 1)) ** .75 * (u < .04 ? .15 : 1), q = k / m, top = .62 + .26 * (1 - u) ** 2.4 + .06 * u ** 2, low = .02 + .28 * (1 - u) ** 5; return [x - .16 * (u < .1 ? q : 0), lerp(low, top, q ** 1.25) + (t ? .05 * (1 - q) : 0), s * Math.max(.015, half * Math.min(1, .34 + .9 * q ** .62) - t)]; };
  const holed = (i: number, k: number, s: number): boolean => s > 0 && (i === 7 && k > 0 && k < 4 || i === 6 && k > 0 && k < 3);
  for (let i = 0; i < n; i++) for (const s of [1, -1]) for (let k = -1; k < m; k++) {
    if (holed(i, k, s)) continue; const lay = (a: V, b: V, c: V, d: V, ink: THREE.Color, lip = 1): void => { const v = .86 + .22 * noise3(i * .9, k * 3.3, s), q = ink.clone().multiplyScalar(v), e = q.clone().multiplyScalar(lip); if (s > 0) faces.quad(a, b, c, d, q, q, e, e); else faces.quad(d, c, b, a, e, e, q, q); };
    if (k < 0) { lay([point(i, 0, s)[0], point(i, 0, s)[1], 0], [point(i + 1, 0, s)[0], point(i + 1, 0, s)[1], 0], point(i + 1, 0, s), point(i, 0, s), bare); lay(point(i, 0, s, .04), point(i + 1, 0, s, .04), [point(i + 1, 0, s)[0], point(i + 1, 0, s, .04)[1], 0], [point(i, 0, s)[0], point(i, 0, s, .04)[1], 0], inside); continue; }
    // (each board stands a finger's breadth out over the one under it)
    const out = (p: V, by: number): V => [p[0], p[1], p[2] + s * by], c0 = noise3(i * .7, k * 1.9, 3) > .15 ? bare : tar; lay(out(point(i, k, s), .022), out(point(i + 1, k, s), .022), point(i + 1, k + 1, s), point(i, k + 1, s), c0, .62); lay(point(i, k + 1, s, .04), point(i + 1, k + 1, s, .04), point(i + 1, k, s, .04), point(i, k, s, .04), inside);
    if (k === m - 1) lay(out(point(i, m, s), .035), out(point(i + 1, m, s), .035), point(i + 1, m, s, .05), point(i, m, s, .05), worn);
  }
  // The board across its stern.
  { const l = Array.from({ length: m + 1 }, (_, k) => point(n, k, 1)), r = l.map(([x, y, z]): V => [x, y, -z]); for (let k = 0; k < m; k++) { faces.quad(l[k], r[k], r[k + 1], l[k + 1], bare, bare, worn, worn); const o = (p: V): V => [p[0] - .05, p[1], p[2] * .95]; faces.quad(o(l[k + 1]), o(r[k + 1]), o(r[k]), o(l[k]), inside); } }
  solid.push(faces.build()); const wood = new Kit(new Dice(101)); for (const [x, w] of [[-.7, 1.36], [.95, 1.5]]) wood.box(.26, .05, w, worn, { x, y: .43 }, .1); wood.box(.5, .05, .5, worn, { x: 2.1, y: .42 }, .1); wood.box(.1, .95, .07, worn, { x: -2.62, y: .5, rz: .16 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const p = point(2 + i * 1.7, m, s, .06); wood.box(.05, .36, .03, INK.timberDark, { x: p[0], y: p[1] - .2, z: p[2] - s * .06, rx: s * .2 }); }
  for (const s of [-1, 1]) wood.ring(.05, .013, INK.ironDark, { x: .35, y: .72, z: s * .78 }, [3, 7], Math.PI); wood.box(3.9, .03, .5, mix(INK.leafDead, INK.mudDark, .5), { x: .15, y: .16 });
  // One oar is left. It lies across her, its blade out over the side.
  solid.push(pole([-1.1, .55, -.5], [1.7, .8, .72], .028, worn, 5)); wood.box(.62, .03, .17, worn, { x: 1.96, y: .825, z: .83, ry: -.41, rz: .09, rx: .5 }, .05);
  const dice = new Dice(102); for (let i = 0; i < 14; i++) leaf.blade([dice.range(-1.6, 2), .19 + dice.range(0, .06), dice.range(-.3, .3)], dice.range(0, 6.3), dice.range(.2, .32), .13, dice.range(-.1, .4), .08, mix(INK.leafDead, INK.leafDry, dice.next()), new THREE.Color(INK.leafDry), 0); for (const [i, [x, z]] of [[-1.4, .75], [.1, .95], [1.6, .95], [2.7, .3], [.6, .1]].entries()) rank(leaf, x, z, i === 4 ? .14 : 0, i === 4 ? .7 : .5, i + 3);
  solid.push(wood.build());
  const whole = put(weather(join(solid), (p, n0, c) => { c.lerp(scratch.set(INK.moss), .5 * smooth(1.3 * fbm(p.x * .8 + 2, p.y * 2, p.z * 1.4)) * (n0.y > .3 ? 1 : .6)); contact(c, p.y, .3, .45); }), 0, .02, 0, 0, 1, .13, .02);
  return { geometry: whole, leaf: leaf.build(true) };
}

/** THE RAFTS: five trunks side by side, tied over cross-poles that lie under them. He runs along the tops, so nothing lies
 * across those, and they are worn pale: three long lines in the dark that lead to the far side. */
const RAFT = { top: .63, long: [19.6, 21, 20.6], r: .26 } as const;
/** How far a trunk's end has gone down, `from` metres from where it touches the bottom: as what he stands on does (`deck` in
 * jungle-minefield.ts), and a little into the water at the very end. */
const sunk = (from: number): number => from < 1.22 ? lerp(.54, .1, from / 1.22) : .1 * clamp((2.44 - from) / 1.22, 0, 1);
function raft(variant: number): GroveModel {
  const v = variant % 3, long = RAFT.long[v], faces = new Faces(), solid: THREE.BufferGeometry[] = [], { r } = RAFT, sink = (z: number): number => v === 0 ? sunk(-z) : v === 2 ? sunk(long + z) : 0;
  const angles = [-36, 0, 36, 66, 98, 150, 210, 262, 294].map(a => a * Math.PI / 180), n = angles.length, cuts = v === 0 ? [0, .6, 1.22, 2.44] : [0, 2.2], ends = v === 2 ? [2.44, 1.22, .6, 0] : [2.2, 0], from = cuts[cuts.length - 1], to = long - ends[0], mid = 6;
  const rows = [...cuts, ...Array.from({ length: mid - 1 }, (_, i) => lerp(from, to, (i + 1) / mid)), ...ends.map(e => long - e)].map(d => -d);
  const pale = mix(INK.timberPale, INK.bone, .7), gold = mix(INK.timberPale, INK.timber, .25), bark = mix(INK.barkPale, INK.bark, .6), dark = mix(INK.barkDark, INK.bark, .3), wetted = mix(INK.barkDark, INK.moss, .3), c = new THREE.Color();
  for (let t = 0; t < 5; t++) {
    const x0 = (t - 2) * .52, cy = RAFT.top - .236, at = (i: number, j: number): V => {
      const z = rows[i], a = angles[j], edge = t === 0 ? 1 : t === 4 ? -1 : 0, wander = (i > 0 && i < rows.length - 1 ? .018 : 0) * noise3(z * .4 + t * 7, 2), fat = r * (1.035 + .025 * noise3(z * .7, t * 3.3, j));
      const x = clamp(x0 + wander + Math.sin(a) * fat + edge * .004, -1.3, 1.3), y = Math.min(cy + Math.cos(a) * fat, cy + .236 + .008 * noise3(z * .9, t * 5, 3));
      return [x, Math.max(-.35, y - sink(z)), z];
    };
    const paint = (i: number, j: number): THREE.Color => {
      const z = rows[i], up = Math.cos(angles[j]), grain = noise3(z * 1.7 + t * 11, j * 1.3, 2), low = sink(z);
      c.copy(up > .75 ? pale : bark).lerp(scratch.copy(up > .75 ? gold : dark), up > .75 ? .22 + .3 * grain : .4 + .5 * grain).multiplyScalar(up > .75 ? 1 + .05 * noise3(t * 3.7, 1) : up > .3 ? .5 : up > -.3 ? .55 : .4);
      if (up < .6) c.lerp(scratch.set(INK.moss), .4 * clamp(.2 + 1.2 * noise3(z * .5, t + j * .6, 6), 0, 1));
      return c.lerp(scratch.copy(wetted), .85 * smooth(clamp((low - .22) / .3, 0, 1))).clone();
    };
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; faces.quad(at(i, j), at(i, k), at(i + 1, k), at(i + 1, j), paint(i, j), paint(i, k), paint(i + 1, k), paint(i + 1, j)); }
    // Where it was sawn: bark, sapwood, and the rings one inside the other.
    for (const [i, way] of [[0, 1], [rows.length - 1, -1]] as const) {
      const under = sink(rows[i]) > .1, ring = under ? [[1, wetted]] as const : [[1, dark], [.88, pale], [.58, mix(INK.timber, INK.clay, .3)], [.3, pale]] as const, q = (j: number, k: number): V => { const p = at(i, j), y = cy - sink(rows[i]); return [x0 + (p[0] - x0) * k, y + (p[1] - y) * k, p[2]]; }, middle: V = [x0, cy - sink(rows[i]), rows[i]];
      for (let j = 0; j < n; j++) { const m = (j + 1) % n; for (let k = 0; k < ring.length - 1; k++) { const [[ka, ca], [kb, cb]] = [ring[k], ring[k + 1]]; const e: V[] = [q(j, ka), q(j, kb), q(m, kb), q(m, ka)], ink = [ca, cb, cb, ca]; if (way < 0) { e.reverse(); ink.reverse(); } faces.quad(e[0], e[1], e[2], e[3], ink[0], ink[1], ink[2], ink[3]); }
        const [last, tone] = ring[ring.length - 1], a = q(j, last), b = q(m, last), heart = under ? wetted : dark; if (way > 0) faces.tri(a, middle, b, tone, heart, tone); else faces.tri(b, middle, a, tone, heart, tone); }
    }
  }
  solid.push(faces.build());
  // Cross-poles under them, their ends bound with rope; and below, two long bearers that lie in the mud.
  const kit = new Kit(new Dice(120 + v)), near = v === 0 ? 2.5 : .7, far = v === 2 ? long - 2.5 : long - .7, bearer = mix(INK.barkDark, INK.bark, .45);
  for (let i = 0; i < 5; i++) { const z = -lerp(near, far, i / 4); kit.add(new THREE.CylinderGeometry(.095, .095, 2.58, 6, 1), INK.timber, { y: .1, z, rz: Math.PI / 2 }, .1); for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(.13, .13, .13, 6, 1, true), INK.rope, { x: s * 1.16, y: .1, z, rz: Math.PI / 2 - .12 * s }, .12); }
  for (const s of [-1, 1]) solid.push(sweep([near - .5, lerp(near, far, .33), lerp(near, far, .67), far + .5].map((d, i) => ({ at: new THREE.Vector3(s * (1.03 + .02 * noise3(i, s)), -.13, -d), radius: .215 })), 7, bearer, () => 1, (p, _t, _w, k) => { k.lerp(scratch.set(INK.mudDark), .7 * (1 - smooth((p.y + .35) / .3))); }));
  kit.box(1.7, .3, far - near, INK.mudDark, { y: .02, z: -(near + far) / 2 });
  solid.push(kit.build());
  return { geometry: join(solid) };
}

/** A jetty along X, or what the water has left of one: it starts well enough, sags, stops, and goes on further out. */
function jetty(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], wood = new Kit(new Dice(131)), leaf = new Faces(), grey = mix(INK.timber, GREY, .55), dark = mix(INK.timberDark, INK.barkDark, .3), floor = (x: number): number => 1.05 - .75 * smooth((x + 1.8) / 2.2) * (x < 1.5 ? 1 : 0) - (x > 1.5 ? .12 + .04 * (x - 1.5) : 0);
  const wet = (p: THREE.Vector3, _t: number, _w: number, c: THREE.Color): void => { if (p.y < .5) c.lerp(scratch.set(INK.mudDark), .75); else c.lerp(scratch.set(GREY), .3); };
  for (const [i, x] of [-5.7, -3.8, -1.9, .1, 2.1, 4.0, 5.7].entries()) for (const s of [-1, 1]) {
    // (in the middle they stand alone; two at the far end reach up over the floor)
    const lean = .16 * noise3(i * 2.3, s), top = i === 3 ? s > 0 ? 1.5 : .7 : i > 4 && s < 0 ? 2.1 : floor(x) + .02; solid.push(sweep([{ at: new THREE.Vector3(x - lean, -1, s * .78), radius: .1 }, { at: new THREE.Vector3(x - lean * .3, .4, s * .72), radius: .085 }, { at: new THREE.Vector3(x + lean, top, s * .68), radius: .075 }], 6, INK.timber, (_t, w) => 1 + .1 * Math.sin(w * 3 + i), wet));
  }
  for (const s of [-1, 1]) { solid.push(sweep([-5.9, -3.8, -1.9, -.6].map(x => ({ at: new THREE.Vector3(x, floor(x) - .13, s * .62), radius: .07 })), 4, dark), sweep([1.6, 4, 5.9].map(x => ({ at: new THREE.Vector3(x + s * .3, floor(x) - .13, s * .62), radius: .07 })), 4, dark)); }
  for (let i = 0; i < 38; i++) { const x = -5.85 + i * .315; if (x > -.75 && x < 1.55 || [5, 9, 13, 14, 27, 31, 32].includes(i)) continue; const short = i % 9 === 4, tip = i === 15 || i === 26; wood.box(.27, .055, (short ? 1.0 : 1.7) + .12 * noise3(i, 3), grey, { x, y: floor(x) - .03 - (tip ? .08 : 0), z: (short ? -.32 : 0) + .05 * noise3(i * 1.7, 5), ry: .06 * noise3(i * 1.3, 7) + (tip ? .3 : 0), rz: Math.atan((floor(x + .1) - floor(x - .1)) / .2), rx: tip ? .14 : 0 }, .22); }
  // Two boards that have come loose lie in the gap, one end under; a rope still goes from post to post.
  wood.box(1.9, .055, .26, grey, { x: .5, y: .12, z: -.3, ry: .3, rz: -.2 }, .1); wood.box(1.5, .055, .24, grey, { x: .2, y: .06, z: .5, ry: -.6, rz: .14 }, .1);
  solid.push(sweep([0, .25, .5, .75, 1].map(t => ({ at: new THREE.Vector3(lerp(4.05, 5.75, t), 1.95 - .5 * 4 * t * (1 - t), -.7), radius: .02 })), 3, INK.rope), sweep([[4.05, 1.95, -.7], [3.95, 1.3, -.72], [4.0, .75, -.8]].map(p => ({ at: new THREE.Vector3(...p as unknown as V), radius: .02 })), 3, INK.rope));
  climber(leaf, solid, [[-5.6, .1, .8], [-5.65, .8, .85], [-5.2, 1.12, .7], [-4.4, 1.05, .75], [-3.7, .9, .85]], 14, 3); solid.push(wood.build());
  return { geometry: join(solid), leaf: leaf.build(true) };
}

/** Old net, `u` along and `w` down: its cords, a pale thread each, and where it has torn there are none. */
function net(leaf: Faces, at: (u: number, w: number) => V, nu: number, nw: number, torn: (u: number, w: number) => boolean, thick = .016): void {
  const cord = mix(INK.clothShade, GREY, .6, .8), line = (a: V, b: V, up: boolean, sa: number, sb: number): void => { const t = thick, d: V = up ? [t, 0, 0] : [0, t, t * .3]; leaf.quad([a[0] - d[0], a[1] - d[1], a[2] - d[2]], [a[0] + d[0], a[1] + d[1], a[2] + d[2]], [b[0] + d[0], b[1] + d[1], b[2] + d[2]], [b[0] - d[0], b[1] - d[1], b[2] - d[2]], cord).stirred(sa, sa, sb, sb); };
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) { const [u, w] = [i / nu, j / nw]; if (i < nu && !torn(u + .5 / nu, w)) line(at(u, w), at((i + 1) / nu, w), false, .07 * w, .07 * w); if (j < nw && !torn(u, w + .5 / nw)) line(at(u, w), at(u, (j + 1) / nw), true, .07 * w, .07 * (j + 1) / nw); }
}
/** Hung over a rack to dry, and never fetched. */
function rack(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), kit = new Kit(new Dice(141)), pale = mix(INK.timberPale, GREY, .5);
  for (const s of [-1, 1]) { solid.push(pole([s * 1.2, -.2, .45], [s * 1.08, 1.6, -.04], .045, pale, 5), pole([s * 1.22, -.2, -.5], [s * 1.06, 1.62, .06], .045, pale, 5)); } solid.push(pole([-1.4, 1.5, 0], [1.35, 1.42, .02], .042, pale, 5));
  net(leaf, (u, w) => { const x = lerp(-1.1, 1.05, u), y = 1.5 - .04 * u; return [x + .06 * Math.sin(w * 6 + u * 3), y - (w < .12 ? 0 : (w - .12) * (1.3 + .16 * Math.sin(u * 9))), .06 + .34 * Math.sin(Math.min(1, w * 1.6) * 1.5) + .06 * Math.sin(u * 14) * w]; }, 13, 7, (u, w) => w > .35 && Math.hypot((u - .62) * 2.4, (w - .75) * 1.2) < .34 || u > .86 && w > .5);
  net(leaf, (u, w) => [lerp(-.9, .95, u), 1.48 - w * (.75 + .1 * Math.sin(u * 8)), -.05 - .26 * Math.sin(w * 1.5)], 9, 4, (u, w) => noise3(u * 5, w * 4, 2) > .4);
  for (let i = 0; i < 7; i++) kit.ball(.055, mix(INK.timberPale, GREY, .4), { x: -1.02 + i * .32, y: .28 + .08 * Math.sin(i * 2.4), z: .42 + .05 * Math.sin(i * 1.7), sx: 1.4 }, [6, 4], .15); kit.box(.62, .07, .42, INK.timber, { x: .5, y: .05, z: .75, ry: .4 }, .1); solid.push(kit.build());
  rank(leaf, -1.2, .5, 0, .7, 3); rank(leaf, 1.2, -.3, 0, .8, 6); rank(leaf, .1, -.5, 0, .6, 8);
  return { geometry: join(solid), leaf: leaf.build(true) };
}
/** A row of stakes in the water, and what is left of the net that was strung between them. */
function stakes(): GroveModel {
  const solid: THREE.BufferGeometry[] = [], leaf = new Faces(), at = [[-2.4, 1.75, .1], [-.9, 2.3, -.2], [.75, 1.5, .15], [2.3, 2.05, -.1]] as const;
  for (const [i, [x, y, z]] of at.entries()) solid.push(sweep([{ at: new THREE.Vector3(x + .2 * noise3(i, 1), -.8, z), radius: .07 }, { at: new THREE.Vector3(x + .05, y * .45, z + .04), radius: .06 }, { at: new THREE.Vector3(x - .12 * (i - 1.5), y, z), radius: .045 }], 5, INK.timber, () => 1, (p, _t, _w, c) => { if (p.y < .45) c.lerp(scratch.set(INK.mudDark), .7); else c.lerp(scratch.set(GREY), .45); }));
  for (const [i, k, long] of [[0, 1, 1.5], [2, 3, 1.1]]) { const [a, b] = [at[i], at[k]]; net(leaf, (u, w) => { const y = lerp(a[1], b[1], u) - .25 - .5 * Math.sin(u * Math.PI) - w * long; return [lerp(a[0], b[0], u) + .05 * Math.sin(w * 7), Math.max(.02, y), lerp(a[2], b[2], u) + .1 * Math.sin(u * 7) * w + (y < .02 ? (.02 - y) * .6 : 0)]; }, 8, 6, (u, w) => noise3(u * 3.4 + i, w * 3, 4) > .32); }
  solid.push(sweep([0, .25, .5, .75, 1].map(t => ({ at: new THREE.Vector3(lerp(-.9, .75, t), lerp(2.2, 1.45, t) - 1.1 * t * (1 - t) * 2, lerp(-.2, .15, t)), radius: .016 })), 3, INK.rope));
  return { geometry: join(solid), leaf: leaf.build(true) };
}

/** The low bank between two waters, walked hard along its top a long time ago. */
function bund(): GroveModel {
  const faces = new Faces(), leaf = new Faces(), dice = new Dice(151), n = 8, sec: Profile = [[.72, -.2], [.42, .2], [.2, .34], [-.2, .35], [-.44, .19], [-.74, -.2]], X = (i: number): number => (i / n - .5) * 6;
  const at = (i: number, j: number): V => [X(i), sec[j][1] + (j > 0 && j < 5 && i > 0 && i < n ? .05 * noise3(i * 1.7, j * 1.3) : 0), sec[j][0] * (1 + (i > 0 && i < n ? .16 * noise3(i * 1.1, j * 2.2) : 0)) + (i > 0 && i < n ? .07 * noise3(i * .8, 4) : 0)];
  const ink = (i: number, j: number): THREE.Color => j === 0 || j === 5 ? mix(INK.mudDark, INK.mud, .2) : mix(INK.mud, j === 2 || j === 3 ? INK.dust : INK.moss, .4 + .3 * noise3(i * 1.4, j * 2));
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) faces.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), ink(i, j), ink(i + 1, j), ink(i + 1, j + 1), ink(i, j + 1));
  // Grass in tufts, along both its shoulders.
  for (let i = 0; i < 26; i++) {
    const x = 2.85 * clamp((i + .5) / 13 - 1 + dice.range(-.09, .09), -1, 1), s = i % 2 ? 1 : -1, z = s * dice.range(.24, .4), y = .29 - (Math.abs(z) - .2) * .6, long = dice.range(.24, .46), c = mix(INK.leaf, dice.next() < .25 ? INK.leafDry : INK.leafLight, dice.next()), foot = c.clone().multiplyScalar(.55);
    for (const k of i % 13 ? [-1, 0, 1] : [-1]) { const w = dice.range(.035, .06); leaf.tri([x + k * .05 - w, y - .03, z], [x + k * .05 + w, y - .03, z], [x + k * dice.range(.12, .3), y + long * (k ? .75 : 1), z + s * dice.range(.02, .16)], foot, foot, c, 0, 0, .05); }
  }
  return { geometry: faces.build(), leaf: leaf.build(true) };
}

export const GROVE_PLACES: Record<string, GroveModelSpec> = {
  grovebasin: { label: 'Dry stone basin', variants: 1, size: [1.75, 1.0, 1.75], build: basin },
  grovehut: { label: 'Shack (fallen in, over water, one light on)', variants: 3, size: [9.2, 4.7, 6.2], build: v => v % 3 === 1 ? stilts() : shack(v % 3 === 2) },
  groveboat: { label: 'Old rowing boat', variants: 1, size: [5.1, 1.1, 1.7], build: boat },
  groveraft: { label: 'Raft of five trunks (three lengths)', variants: 3, size: [2.6, .99, 19.6], build: raft },
  grovejetty: { label: 'Broken jetty', variants: 1, size: [12, 2.6, 2.2], build: jetty },
  grovenets: { label: 'Old nets (on a rack, on stakes in the water)', variants: 2, size: [2.6, 1.7, 1.3], build: v => v % 2 ? stakes() : rack() },
  grovebund: { label: 'Low bank between two waters', variants: 1, size: [6, .9, 1.6], castShadow: false, build: bund },
};
