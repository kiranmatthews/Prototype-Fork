import * as THREE from 'three';
import type { ChargeCover } from '../buriedCharges';
import { Dice, INK, Kit, clamp, fbm, join, noise3, smooth, type GroveModelSpec } from './model';

// WHAT LIES OVER THE MINED GROUND. Real things, a hand thick, told apart by what they are and by their outline: that is the
// whole surface of a puzzle. Nothing is ever printed, painted or drawn on them, and none of them looks like cloth or paper:
// what is printed hangs in a frame beside the lane (prints.ts), and that is how one knows the clue from the ground.
//
//   hatch    planks over a dug hole, all alike: only the sheet tells them apart
//   tray     a big round lid, woven of cane, off one of the vats: a disc
//   iron     a corrugated sheet, one corner bent up: a ribbed square
//   leaves   banana leaves laid round a middle: a dark star
//   slab     a cast paving stone
//   stump    a great tree sawn off flat, its foot in the water: he stands on it, half a man's height up. Sound ones and rotten ones
//            are alike to a hair; only the sheet tells them apart
//   pallet   slats on three bearers, open enough for light to come up between them
//
// From the lens they are between ten and forty metres off, by the light of two or three flames, and there is no colour to
// speak of in the dark. So each has an outline of its own, and black mud all round it.

const c = new THREE.Color(), d = new THREE.Color();
const mix = (a: string, b: string, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(d.set(b), clamp(k, 0, 1)).multiplyScalar(times);

/** A sheet of squares over the bed, `nx` by `nz`: `at` gives height and colour. Every square has corners of its own if `hard`. */
function sheet(w: number, l: number, nx: number, nz: number, height: (x: number, z: number) => number, paint: (x: number, z: number, i: number, j: number, c: THREE.Color) => void, hard = false, skirt = .09): THREE.BufferGeometry {
  const position: number[] = [], colors: number[] = [];
  const push = (x: number, y: number, z: number, i: number, j: number, k = 1): void => { position.push(x, y, z); paint(x, z, i, j, c); colors.push(c.r * k, c.g * k, c.b * k); };
  const X = (i: number): number => (i / nx - .5) * w, Z = (j: number): number => (j / nz - .5) * l;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]];
    for (const [a, b] of q) push(X(a), height(X(a), Z(b)), Z(b), hard ? i : a, hard ? j : b);
  }
  // Its edge, down to the ground.
  const rim: [number, number][] = [...Array.from({ length: nx }, (_, i): [number, number] => [i, nz]), ...Array.from({ length: nz }, (_, j): [number, number] => [nx, nz - j]), ...Array.from({ length: nx }, (_, i): [number, number] => [nx - i, 0]), ...Array.from({ length: nz }, (_, j): [number, number] => [0, j])];
  rim.forEach(([a, b], n) => {
    const [e, f] = rim[(n + 1) % rim.length], [x0, z0, x1, z1] = [X(a), Z(b), X(e), Z(f)], [y0, y1] = [height(x0, z0), height(x1, z1)];
    for (const [x, y, z, k] of [[x0, y0, z0, .7], [x0, y0 - skirt, z0, .35], [x1, y1, z1, .7], [x1, y1, z1, .7], [x0, y0 - skirt, z0, .35], [x1, y1 - skirt, z1, .35]]) push(x, y, z, Math.min(a, nx - 1), Math.min(b, nz - 1), k);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** `broken`: two planks have given way in the middle, and one sees what they were laid over. */
function hatch(w: number, l: number, seed: number, broken = false): THREE.BufferGeometry {
  const dice = new Dice(seed * 7919 + 11), kit = new Kit(dice), n = Math.round(l / .62), deep = l / n;
  // Two battens under it, and the dark of the hole between the planks.
  kit.box(w * .985, .03, l * .985, INK.mudDark, { y: .015 });
  for (const x of [-.36, .36]) kit.box(.2, .05, l * .97, INK.timberDark, { x: x * w, y: .05 }, .1);
  for (let i = 0; i < n; i++) {
    const long = w * dice.range(.955, 1), z = -l / 2 + deep * (i + .5), tone = dice.next();
    if (broken && Math.abs(z) < deep * .95) {
      for (const s of [-1, 1]) { const left = w * dice.range(.24, .31); kit.add(plank(left, .085, deep * .87, seed + i * 5), INK.timber, { x: s * (w - left) / 2, y: .085, z, rz: s * dice.range(.05, .12), ry: dice.range(-.05, .05) }, .08); kit.block(.16, .06, .1, .02, INK.timberPale, { x: s * (w / 2 - left - .03), y: .07, z: z + dice.range(-.12, .12), ry: dice.range(-.4, .4) }); }
      continue;
    }
    kit.add(plank(long, .085, deep * .87, seed + i * 3), mix(INK.timber, tone < .3 ? INK.timberDark : INK.timberPale, tone < .3 ? .5 : tone * .5, .84), { x: dice.range(-.03, .03), y: .1 + dice.range(-.006, .012), z, ry: dice.range(-.012, .012) }, .08,
      (p, k) => { k.multiplyScalar(1 + .16 * noise3(p.x * 1.1 + i * 9, p.z * 11, seed) - (Math.abs(p.x) > long * .47 ? .22 : 0)); });
    for (const x of [-.36, .36]) for (const s of [-.2, .2]) kit.tube(.022, .022, .02, 5, INK.ironDark, { x: x * w, y: .148, z: z + s * deep });
  }
  return kit.build();
}
function plank(w: number, h: number, l: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, l, 5, 1, 1).toNonIndexed(), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const e = Math.abs(p.getZ(i)) > l * .49; p.setY(i, p.getY(i) - (e ? .016 : 0)); p.setZ(i, p.getZ(i) * (1 - .02 * noise3(p.getX(i) * 2, seed))); }
  g.computeVertexNormals();
  return g;
}

function tray(w: number, l: number, seed: number): THREE.BufferGeometry {
  // Split cane, woven over and under, in a rim as thick as an arm; dead leaves have blown into it.
  const dice = new Dice(seed * 4337 + 7), r = Math.min(w, l * 1.12) / 2, deep = Math.min(1.12, l / (2 * r)), kit = new Kit(dice), sides = 44, rings = 9;
  const bowl = new THREE.BufferGeometry(), position: number[] = [], colors: number[] = [];
  const at = (i: number, j: number): [number, number, number] => { const q = i / rings * r * .95, a = j / sides * Math.PI * 2; return [Math.cos(a) * q, .075 + .05 * (i / rings) ** 3, Math.sin(a) * q * deep]; };
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const over = (i + j) % 2, k = mix(INK.bambooDry, INK.thatchDark, over ? .16 : .3, .78 + .1 * noise3(i * 1.9 + seed, j * 1.3) + .05 * (i / rings));
    for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) { position.push(...at(a, b)); colors.push(k.r, k.g, k.b); }
  }
  bowl.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); bowl.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); bowl.computeVertexNormals();
  const rim: THREE.BufferGeometry[] = [];
  for (const [q, high, thick, ink] of [[r * .965, .13, .085, INK.bambooDry], [r * .93, .2, .035, INK.bambooDark]] as const) rim.push(kitRing(q, deep, high, thick, ink, seed));
  // (bound to the rim with cane, all the way round)
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2 + seed; kit.box(.07, .2, .22, INK.timberDark, { x: Math.cos(a) * r * .96, y: .13, z: Math.sin(a) * r * .96 * deep, ry: -a }); }
  for (let i = 0; i < 7; i++) { const a = dice.range(0, 6.28), q = dice.range(.1, .8) * r; kit.ball(dice.range(.11, .2), mix(INK.leafDead, INK.litter, dice.next(), .8), { x: Math.cos(a) * q, y: .1, z: Math.sin(a) * q * deep, ry: dice.range(0, 3), sy: .07, sz: .45 }, [6, 4], .2); }
  return join([bowl, ...rim, kit.build()]);
}
function kitRing(r: number, deep: number, y: number, thick: number, ink: string, seed: number): THREE.BufferGeometry {
  const kit = new Kit(new Dice(seed * 91 + 5)); kit.ring(r, thick, ink, { y, rx: Math.PI / 2, sy: deep }, [6, 28]);
  return kit.build();
}

function iron(w: number, l: number, seed: number): THREE.BufferGeometry {
  const bent = seed % 2 ? 1 : -1, lift = (x: number, z: number): number => .42 * smooth((bent * x / w * 2 + z / l * 2 - 1.25) / .7) ** 1.5; // (the near corner has been trodden up)
  // Two sheets, the far one lapped over the near: ribs all the way, so that light runs along them in stripes.
  const parts: THREE.BufferGeometry[] = [], ribs = Math.round(w / .42), per = 6, turn = (x: number): number => Math.cos((x / w + .5) * ribs * Math.PI * 2);
  for (const [k, part] of [[0, .53], [1, .53]] as const) {
    const long = l * part, mid = (k ? -1 : 1) * (l - long) / 2;
    const g = sheet(w * (k ? 1 : .985), long, ribs * per, 5, (x, z) => .13 + .075 * turn(x) + k * .02 + .03 * noise3(x * .7 + seed, (z + mid) * .8, k) + lift(x, z + mid), (x, z, _i, _j, q) => {
      const at = z + mid, side = Math.min(w / 2 - Math.abs(x), l / 2 - Math.abs(at)), rusty = clamp(.75 - side * 1.7 + 1.15 * fbm(x * .8 + seed * 3, at * .8, k), 0, 1);
      q.set(INK.ironPale).lerp(d.set(INK.ironDark), .72 - .5 * turn(x)).lerp(d.set(INK.rust), .7 * smooth(rusty)).multiplyScalar(1 + .1 * noise3(x * 4, at * 3, seed));
    });
    g.translate(k ? .02 : -.02, 0, mid); parts.push(g);
  }
  return join(parts);
}

function leaves(w: number, l: number, seed: number): THREE.BufferGeometry {
  const dice = new Dice(seed * 3571 + 29), parts: THREE.BufferGeometry[] = [], n = 11, reach = Math.min(w, l) / 2;
  // Their stalks to the middle and their tips all round, two layers, the upper turned between the lower.
  for (const layer of [0, 1]) for (let i = 0; i < (layer ? 6 : n); i++) {
    const a = (i + (layer ? .5 : 0) + dice.range(-.16, .16)) / (layer ? 6 : n) * Math.PI * 2, stretch = 1 + (l / w - 1) * Math.abs(Math.sin(a)), long = reach * dice.range(layer ? .66 : .92, layer ? .78 : 1.1) * stretch;
    parts.push(leaf(long, dice.range(.72, .9) * (layer ? .9 : 1), layer === 1 && i === 2, seed * 17 + layer * 31 + i).rotateY(a).translate(0, .05 + layer * .055 + .006 * (i % 3), 0));
  }
  return join(parts);
}
/** A banana leaf lying flat, its stalk at the origin and its tip toward +X: a pale rib, torn along the veins. */
function leaf(long: number, wide: number, dead: boolean, seed: number): THREE.BufferGeometry {
  const n = 9, position: number[] = [], colors: number[] = [], body = mix(dead ? INK.leafDead : INK.leaf, dead ? INK.leafDry : INK.leafDark, dead ? .35 : .45 + .3 * noise3(seed, 1.5)), rib = mix(dead ? INK.leafDry : INK.leafLight, INK.leafDry, .25);
  const half = (t: number): number => wide / 2 * Math.sin(Math.PI * Math.min(1, t * .93 + .06)) ** .55, y = (t: number, v: number): number => .03 * Math.sin(t * 5 + seed) + .045 * (1 - Math.abs(v)) + .02 * noise3(t * 6, v * 2, seed);
  const put = (t: number, v: number, k: THREE.Color, m = 1): void => { position.push(t * long, y(t, v), v * half(t)); colors.push(k.r * m, k.g * m, k.b * m); };
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const a = i / n, b = (i + 1) / n, torn = noise3(i * 3.1 + seed, s * 2) > .42 ? .45 : 0, edge = 1 + .12 * noise3(i * 2.2, seed + s), tone = .88 + .24 * (i % 2);
    const q: [number, number, number][] = [[a, .07 * s, 1.1], [b, .07 * s, 1.1], [a + (b - a) * torn, edge * s, .72], [b, .07 * s, 1.1], [b, edge * s, .72], [a + (b - a) * torn, edge * s, .72]];
    for (const [t, v, m] of s > 0 ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q) put(t, v, body, m * tone);
    if (s > 0) for (const [t, v] of [[a, -.07], [a, .07], [b, -.07], [b, -.07], [a, .07], [b, .07]]) put(t, v, rib);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals();
  return g;
}

function slab(w: number, l: number, seed: number): THREE.BufferGeometry {
  const dice = new Dice(seed * 6151 + 3), tilt = [dice.range(-.012, .012), dice.range(-.012, .012)], tone = dice.range(.64, .8), warm = dice.next(), bitten = Math.floor(dice.range(0, 7));
  const n = 6, gap = .055, g = sheet(w - gap, l - gap, n, n, (x, z) => {
    const e = Math.min(w / 2 - Math.abs(x), l / 2 - Math.abs(z)), corner = bitten < 4 && Math.sign(x) === (bitten % 2 ? 1 : -1) && Math.sign(z) === (bitten > 1 ? 1 : -1) ? .07 * smooth((Math.abs(x) / w + Math.abs(z) / l - .82) / .12) : 0;
    return .12 + tilt[0] * x + tilt[1] * z - (e < .1 ? .028 : 0) - corner + .008 * noise3(x * 2 + seed * 5, z * 2);
  }, (x, z, _i, _j, k) => {
    const e = Math.min(w / 2 - Math.abs(x), l / 2 - Math.abs(z)), green = clamp(.62 - e * 2.6 + .8 * fbm(x + seed * 7, z), 0, 1);
    k.set(INK.stoneDark).lerp(d.set(INK.stone), .3).lerp(d.set(INK.dust), .2 * warm).lerp(d.set(INK.moss), .6 * smooth(green)).multiplyScalar(tone * (1 + .16 * fbm(x * 1.4 + seed * 3, z * 1.4)) * (e < .1 ? .75 : 1));
  }, false, .14);
  return g;
}

/** Its sawn face is at the origin, and all of it hangs below. `broken`: split down to the water, with nothing left to stand on. */
function stump(w: number, l: number, seed: number, broken = false): THREE.BufferGeometry {
  const dice = new Dice(seed * 5237 + 19), r = Math.min(w, l) / 2, sides = 26, position: number[] = [], colors: number[] = [], high = .95;
  const push = (p: readonly number[], k: THREE.Color, m = 1): void => { position.push(p[0], p[1], p[2]); colors.push(k.r * m, k.g * m, k.b * m); };
  // (the outline is a tree's, lobes and all, but his footing is a circle: it never comes in by more than a hand)
  const lobe = (a: number): number => 1 + .035 * Math.sin(a * 5 + seed * 2.1) + .025 * noise3(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2), face = (a: number, q: number): number => broken ? -.5 - .26 * noise3(Math.cos(a) * 2.4 + seed * 3, Math.sin(a) * 2.4, q * 2) - .16 * q : .012 * noise3(a * 2, q * 5, seed) - .02 * smooth((q - .86) / .14);
  const at = (i: number, j: number, rings: number): number[] => { const a = j / sides * Math.PI * 2, q = i / rings, k = r * q * (q > .5 ? lobe(a) : 1 + (lobe(a) - 1) * q); return [Math.cos(a) * k, face(a, q), Math.sin(a) * k]; };
  const rings = 7, heart = mix(INK.timberPale, INK.timber, .55, .5), sap = mix(INK.timberPale, INK.dust, .25, .62), rot = mix(INK.timberDark, INK.mudDark, .5, .8), bark = mix(INK.barkDark, INK.mudDark, .35, .9), moss = mix(INK.moss, INK.mudDark, .45);
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) {
    const tone = broken ? rot : (i % 2 ? heart : sap), crack = !broken && (j * 7 + seed * 5) % 13 === 0 && i > 1 ? .45 : 1, m = (1 + .14 * noise3(i * 2.3 + seed, j * 1.7)) * crack * (i === rings - 1 ? .72 : 1);
    for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) push(at(a, b, rings), tone, m);
  }
  // Bark: in ribs, wider toward the water, a skirt of moss, and roots that run out under it.
  const down = 5, wall = (i: number, j: number): number[] => { const a = j / sides * Math.PI * 2, t = i / down, root = Math.max(0, Math.sin(a * 5 + seed * 1.3)) ** 2, top = face(a, 1), k = r * lobe(a) * (1 + .03 * (j % 2 ? 1 : -1) * Math.min(1, t * 3) + .1 * t * t + .34 * root * t ** 2.4); return [Math.cos(a) * k, top + (-high - top) * t, Math.sin(a) * k]; };
  for (let i = 0; i < down; i++) for (let j = 0; j < sides; j++) {
    const t = i / down, green = clamp(.8 * smooth((t - .3) / .5) + .5 * noise3(j * .8 + seed, i), 0, 1), k = bark.clone().lerp(moss, green * .7), m = (j % 2 ? .78 : 1.12) * (1 - .3 * t);
    for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) push(wall(a, b), k, m);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals();
  if (!broken) return g;
  // (splinters that still stand round the rim)
  const kit = new Kit(dice); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + dice.range(-.2, .2), q = r * dice.range(.72, .98); kit.block(dice.range(.12, .3), dice.range(.25, .6), dice.range(.05, .1), .02, i % 2 ? heart : bark, { x: Math.cos(a) * q, y: -.55, z: Math.sin(a) * q, ry: -a + Math.PI / 2, rx: dice.range(-.3, .3), rz: dice.range(-.35, .35) }); }
  return join([g, kit.build()]);
}

/** Its slats lie so high over its middle; the bearers reach down a hand below that, to the ground. */
const PALLET_HIGH = .3;
function pallet(w: number, l: number, seed: number): THREE.BufferGeometry {
  const dice = new Dice(seed * 2857 + 41), kit = new Kit(dice), n = 6, deep = l / n;
  for (const x of [-.42, 0, .42]) kit.box(.16, .27, l * .97, INK.timberDark, { x: x * w, y: .08 }, .1);
  for (const z of [-.42, .42]) kit.box(w * .98, .045, .2, INK.timberDark, { y: -.075, z: z * l }, .1);
  for (let i = 0; i < n; i++) {
    const tone = dice.next(), long = w * dice.range(.97, 1), z = -l / 2 + deep * (i + .5);
    kit.add(plank(long, .075, deep * .66, seed + i * 7), mix(INK.timber, tone < .35 ? INK.timberDark : INK.timberPale, tone < .35 ? .5 : tone * .5, .82), { x: dice.range(-.02, .02), y: PALLET_HIGH - .045 + dice.range(-.006, .006), z, ry: dice.range(-.012, .012) }, .08, (p, k) => { k.multiplyScalar(1 + .16 * noise3(p.x * 1.3 + i * 5, p.z * 9, seed)); });
    for (const x of [-.42, 0, .42]) for (const s of [-.14, .14]) kit.tube(.02, .02, .016, 5, INK.ironDark, { x: x * w, y: PALLET_HIGH, z: z + s * deep });
  }
  return kit.build();
}

const MAKE: Record<ChargeCover, (w: number, l: number, seed: number, broken?: boolean) => THREE.BufferGeometry> = { hatch, tray, iron, leaves, slab, stump, pallet };
/** A cover for a bed of `w` by `l` metres, its middle at the origin. Three of each kind and size are enough to look like many. */
export function coverGeometry(kind: ChargeCover, w: number, l: number, variant: number, broken = false): THREE.BufferGeometry { const g = MAKE[kind](w, l, variant + 1, broken); g.computeBoundingSphere(); return g; }

const SIZE: Partial<Record<ChargeCover, [number, number, number]>> = { slab: [2.1, .15, 2], stump: [2.7, .95, 2.7], pallet: [2.7, PALLET_HIGH, 2.7] };
/** For looking at them by themselves (and for the editor's list there is no need: they come with the charges). */
export const GROVE_COVERS: Record<string, GroveModelSpec> = Object.fromEntries((Object.keys(MAKE) as ChargeCover[]).map(kind => [kind, { label: `Cover: ${kind}`, variants: 3, size: SIZE[kind] ?? [3.34, .2, 3.84], castShadow: false, build: v => ({ geometry: coverGeometry(kind, (SIZE[kind] ?? [3.34])[0], (SIZE[kind] ?? [0, 0, 3.84])[2], v % 3) }) } satisfies GroveModelSpec]));
