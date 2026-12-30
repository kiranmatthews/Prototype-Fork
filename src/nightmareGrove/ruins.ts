import * as THREE from 'three';
import { Dice, INK, Kit, clamp, contact, fbm, join, lerp, noise3, smooth, sway, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT THE ROAD ENDS IN. At the foot of the mountain it goes into the rock: a tunnel that somebody walled up long ago, and
// that somebody else has broken open again. One lamp still burns in it. That is the way out.
//
// The portal stands in the plane z = 0 and looks toward +Z, where he comes from; the bore runs back to -Z. The rock about it is
// what the volcano is made of: black, in columns, green where water runs down.

type V = THREE.Vector3;
const v = (x: number, y: number, z: number): V => new THREE.Vector3(x, y, z);
const _c = new THREE.Color();
const mix = (c: THREE.Color, ink: THREE.ColorRepresentation, k: number): THREE.Color => c.lerp(_c.set(ink), clamp(k, 0, 1));

/** A skin over a grid of points. It faces where from its columns to its rows is a turn to the left; `about`: the other way. */
function skin(rows: number, columns: number, at: (i: number, j: number) => V, paint: (p: V, c: THREE.Color, i: number, j: number) => void, { open = () => false, facets = false, about = false }: { open?: (i: number, j: number) => boolean; facets?: boolean; about?: boolean } = {}): THREE.BufferGeometry {
  const position: number[] = [], color: number[] = [], index: number[] = [], c = new THREE.Color();
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    const p = at(i, j); c.set('#808080'); paint(p, c, i, j); position.push(p.x, p.y, p.z); color.push(c.r, c.g, c.b);
    if (i && j && !open(i - 1, j - 1)) { const k = i * (columns + 1) + j, [a, b, d] = [k - columns - 2, k - columns - 1, k - 1]; index.push(...(about ? [a, d, b, b, d, k] : [a, b, d, b, k, d])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(index);
  const out = facets ? g.toNonIndexed() : g; out.computeVertexNormals(); return out;
}

/** The bore: half its width, how high its sides stand before they bend over, how long it is; where the lamp hangs, and where
 * the way out is. `solid`: what stops him, as boxes (their middles and sizes). */
const HALF = 4.3, SPRING = 2.3, LONG = 36, ROUND = 12;
export const TUNNEL: { half: number; top: number; long: number; gate: number; solid: { centre: [number, number, number]; size: [number, number, number]; yaw?: number }[] } = {
  half: HALF, top: SPRING + HALF, long: LONG, gate: -20,
  solid: [
    ...[-1, 1].flatMap((s): { centre: [number, number, number]; size: [number, number, number]; yaw?: number }[] => [
      { centre: [s * (HALF + .5), 5, -LONG / 2], size: [1, 10, LONG] }, { centre: [s * (HALF + 6), 5, -.6], size: [12, 10, 1.2] }, { centre: [s * 9.6, 3, 2.8], size: [1, 6, 7], yaw: s * 38 }]),
    { centre: [0, 5, -LONG - .5], size: [HALF * 2, 10, 1] },
  ],
};

/** The line of its section, from his right foot up over his head and down to his left: `t` 0..1, `out` metres outside of it. */
function section(t: number, out = 0): [number, number] {
  const arc = Math.PI * (HALF + out), all = 2 * SPRING + arc, d = t * all, r = HALF + out;
  if (d < SPRING) return [r, d];
  if (d > SPRING + arc) return [-r, all - d];
  const a = (d - SPRING) / (HALF + out); return [Math.cos(a) * r, SPRING + Math.sin(a) * r];
}
/** Old masonry: courses of stone, dark joints, soot and damp from above, green at the foot. */
function masonry(p: V, c: THREE.Color, along: number, course: number): void {
  const row = Math.floor(p.y / course), stone = noise3(row * 7.3, Math.floor((along + (row % 2) * .6) / 1.2) * 3.1, 5);
  c.set(INK.stone); mix(c, INK.stoneDark, .62 + .4 * stone); mix(c, '#2a2925', clamp(.35 + .5 * fbm(p.x * .5, p.y * .22, p.z * .5) - .1 * p.y, 0, .8)); mix(c, INK.moss, .5 * smooth((1.4 - p.y) / 1.6) * clamp(.5 + fbm(p.x * .9, p.y, p.z * .9), 0, 1));
}

function tunnel(): GroveModel {
  const dice = new Dice(5150), kit = new Kit(dice), parts: THREE.BufferGeometry[] = [], thin: THREE.BufferGeometry[] = [], glow = new Kit(new Dice(3));
  // ---- The bore: brick, flaking, wet; it is laid so that its front looks inward. Behind the way out it is black.
  const sides = 6 + ROUND, rows = 18;
  parts.push(skin(rows, sides, (i, j) => { const [x, y] = section(j / sides), z = -.5 - (LONG - .5) * i / rows, k = 1 + .012 * noise3(z * .7, j * 1.3); return v(x * k, Math.max(0, y * k), z); }, (p, c, i) => {
    masonry(p, c, -p.z, .5); mix(c, '#5b4034', .45); c.multiplyScalar(1 - .75 * smooth((-p.z - 18) / 16)); if (i === rows) c.set(0);
  }));
  parts.push(skin(1, 1, (i, j) => v(j ? -HALF : HALF, i ? SPRING + HALF : 0, -LONG + .02), (_p, c) => { c.set(0); }, { about: true }));
  // ---- The face about it: a wall of dressed stone with a hole in it. From the arch it runs out to its own edge.
  const wide = 7.6, high = 9.1, ring = 2 * ROUND + 8, edge = (t: number): [number, number] => {
    const [x, y] = section(t, .3), up = y > SPRING ? Math.max(0, y - SPRING) / HALF : 0; if (up <= 0) return [Math.sign(x) * wide, y];
    const a = Math.atan2(y - SPRING, x), s = Math.min(wide / Math.max(1e-6, Math.abs(Math.cos(a))), (high - SPRING) / Math.max(1e-6, Math.sin(a))); return [Math.cos(a) * s, SPRING + Math.sin(a) * s];
  };
  parts.push(skin(3, ring, (i, j) => { const t = j / ring, [ax, ay] = section(t, .1), [bx, by] = edge(t), k = i / 3; return v(lerp(ax, bx, k), lerp(ay, by, k), 0); }, (p, c) => { masonry(p, c, p.x, .62); contact(c, p.y, 1.2, .5); }, { about: true }));
  // The stones of the arch, standing out from the wall, each a shade of its own; the one at its head is larger, and bare: whatever
  // was written on it has been cut away.
  const stones = 17;
  for (let i = 0; i < stones; i++) {
    const a = Math.PI * (i + .5) / stones, key = i === (stones - 1) / 2, r = HALF + (key ? .5 : .36), deep = key ? 1.15 : .84;
    kit.block(key ? 1.05 : .78, deep, key ? 1.1 : .8, .05, i % 2 ? '#8b877b' : '#7c786c', { x: Math.cos(a) * r, y: SPRING + Math.sin(a) * r, z: key ? .12 : .06, rz: a - Math.PI / 2 }, .16);
  }
  kit.block(.62, .5, .06, .02, '#5d594f', { y: SPRING + HALF + .55, z: .7 }, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.block(i % 2 ? .95 : .72, .56, .84, .05, i % 2 ? '#7f7b6f' : '#8d897d', { x: s * (HALF + (i % 2 ? .4 : .3)), y: .29 + i * .575, z: .05 }, .14);
  // A ledge over it, and what is left of the parapet on that.
  for (let i = 0; i < 9; i++) { const x = -7.2 + i * 1.8; kit.block(1.76, .34, .8, .06, '#87837a', { x, y: high + .05 + .03 * dice.range(-1, 1), z: .2, rz: dice.range(-.012, .012) }, .16); if (i !== 2 && i !== 3 && i !== 7) kit.block(1.7, dice.range(.5, .82), .5, .06, '#77736a', { x, y: high + .55, z: .05, rz: dice.range(-.02, .02) }, .18); }
  // ---- Walls that hold the rock back on either hand, coming out toward him and going down.
  for (const s of [-1, 1]) {
    const n = 6; parts.push(skin(4, n, (i, j) => { const w = (s > 0 ? n - j : j) / n; return v(s * (wide - .1 + 4.4 * w), lerp(high - 1.2, 1.5, smooth(w)) * i / 4, .1 + 5.6 * w); }, (p, c) => { masonry(p, c, p.z * 1.3, .62); contact(c, p.y, 1.2, .5); }, { about: true }));
    for (let i = 0; i < 6; i++) { const w = (i + .5) / 6; kit.block(1.35, .24, .7, .05, '#827e74', { x: s * (wide - .1 + 4.4 * w), y: lerp(high - 1.2, 1.5, smooth(w)) + .08, z: .1 + 5.6 * w, ry: s * -.9, rz: 0 }, .16); }
  }
  // ---- The rock: columns of basalt, broken off at all heights, leaning back out of sight.
  const across = 44, up = 13, X = (j: number): number => -33 + 66 * j / across, hidden = (x: number, y: number): boolean => Math.abs(x) < wide - .8 && y < high - .6;
  parts.push(skin(up, across, (i, j) => {
    const x = X(j) + .5 * noise3(i * 1.7, j * 2.3), y = 24 * (i / up) ** 1.15, column = noise3(Math.floor(x / 1.5) * 5.1, Math.floor(y / 3.4 + noise3(x * .3, 2)) * 3.3), out = Math.abs(x) - wide;
    return v(x, y - .2, -.9 - .34 * y - .055 * Math.max(0, y - 8) ** 1.5 + 1.15 * column + 1.6 * noise3(x * .16, y * .12) + (out > 0 ? 2.8 * smooth(out / 5) + .16 * out : 0));
  }, (p, c) => {
    c.set('#3a3a3d'); mix(c, '#232327', .55 + .5 * noise3(p.x * .9, p.y * .3)); mix(c, '#56564f', .35 * smooth(noise3(p.x * .5 + 4, p.y * .8) * 1.4)); mix(c, INK.moss, .55 * smooth(fbm(p.x * .33, p.y * .1, 6) * 2.2 - .1)); contact(c, p.y, 1.6, .5);
  }, { open: (i, j) => hidden((X(j) + X(j + 1)) / 2, 24 * ((i + .5) / up) ** 1.15), facets: true }));
  for (let i = 0; i < 26; i++) { const s = dice.sign(), x = s * dice.range(6.2, 20), size = dice.range(.3, 1.15); kit.add(new THREE.DodecahedronGeometry(size, 0), '#37373a', { x, y: size * .3, z: dice.range(1.4, 5.4) + Math.max(0, Math.abs(x) - 9) * .35, rx: dice.range(0, 3), ry: dice.range(0, 3), sy: dice.range(.6, .9) }, .3); }
  // ---- It was boarded up, and has been broken open: planks to either side, two more on the ground.
  const plank = (x: number, y: number, z: number, long: number, rz: number, ry = 0, rx = 0): void => { kit.add(new THREE.BoxGeometry(long, .26, .06, 3, 1, 1), INK.timber, { x, y, z, rz, ry, rx }, .3, (p, c) => { mix(c, INK.timberDark, .5 + .5 * noise3(p.x * 2.1 + x, p.y * 9, y)); }); };
  for (const s of [-1, 1]) { kit.block(.2, 4.9, .2, .02, INK.timberDark, { x: s * 3.86, y: 2.45, z: .32, rz: s * .02 }, .1); for (let i = 0; i < 7; i++) if (s > 0 ? i !== 3 : i !== 5) { const long = s > 0 ? [2.1, 1.3, 1.7, 0, 1.1, 2.3, 1.5][i] : [1.5, 2, 1.1, 1.8, 1.3, 0, 2.2][i]; plank(s * (3.98 - long / 2 + .1), .5 + i * .66, .46, long, s * dice.range(-.05, .14) + (i === 4 ? s * .5 : 0)); } }
  plank(-2.2, .05, 2.3, 2.6, 0, .7, Math.PI / 2); plank(1.9, .06, 1.7, 2.1, .02, -.4, Math.PI / 2); plank(2.7, .12, 2.6, 1.7, .05, 1.2, Math.PI / 2);
  // ---- The lamp: a bulb in a cage at the end of its cable, from a hook in the crown of the vault. A dead one hangs before it.
  const hang = (z: number, drop: number, lit: boolean): V => {
    const top = v(.3, SPRING + HALF - .04, z), at = v(.36, SPRING + HALF - drop, z + .05);
    parts.push(sweep([{ at: top, radius: .022 }, { at: top.clone().lerp(at, .5).add(v(.03, 0, .02)), radius: .02 }, { at: at.clone().add(v(0, .2, 0)), radius: .02 }], 4, '#17171a'));
    kit.tube(.05, .3, .2, 9, '#4b5450', { x: at.x, y: at.y + .16, z: at.z }, .1, true); for (let k = 0; k < 4; k++) kit.box(.012, .26, .012, '#6a706d', { x: at.x + Math.cos(k * 1.571) * .11, y: at.y - .05, z: at.z + Math.sin(k * 1.571) * .11 });
    if (lit) glow.ball(.1, INK.bulb, { x: at.x, y: at.y - .02, z: at.z }, [8, 6]); else kit.ball(.09, INK.glass, { x: at.x, y: at.y - .02, z: at.z }, [7, 5]);
    return at;
  };
  hang(-3.4, 1.2, false); const lamp = hang(-11, 1.5, true);
  // ---- What hangs down over the arch: creepers, a few with leaves, and they stir.
  for (let i = 0; i < 24; i++) {
    const x = dice.range(-6.6, 6.6), arch = Math.abs(x) < HALF ? SPRING + Math.sqrt(HALF * HALF - x * x) : 2, from = high + .3, long = Math.min(from - .8, (from - arch) + dice.range(-.6, 1.5)), n = 9, points = Array.from({ length: n + 1 }, (_, k) => v(x + .3 * noise3(i * 3.1, k * .5), from - long * k / n, .42 + .16 * noise3(k * .7, i) + .1));
    const position: number[] = [], color: number[] = [], stem = new THREE.Color(INK.leafDark).multiplyScalar(.7), leaf = new THREE.Color();
    points.forEach((p, k) => { if (!k) return; const q = points[k - 1], w = .022; position.push(q.x - w, q.y, q.z, q.x + w, q.y, q.z, p.x, p.y, p.z); for (let e = 0; e < 3; e++) color.push(stem.r, stem.g, stem.b);
      for (const s of [-1, 1]) if (dice.next() < .8) { const a = dice.range(.1, .22), tip = v(p.x + s * dice.range(.16, .3), p.y - dice.range(.05, .2), p.z + dice.range(-.05, .1)); leaf.set(dice.next() < .3 ? INK.leaf : INK.leafDark).multiplyScalar(dice.range(.7, 1.1)); position.push(p.x, p.y, p.z, (p.x + tip.x) / 2, (p.y + tip.y) / 2 + a * .5, tip.z, tip.x, tip.y, tip.z, p.x, p.y, p.z, tip.x, tip.y, tip.z, (p.x + tip.x) / 2, (p.y + tip.y) / 2 - a * .5, tip.z); for (let e = 0; e < 6; e++) color.push(leaf.r, leaf.g, leaf.b); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.computeVertexNormals();
    thin.push(sway(g, p => .09 * smooth((from - p.y) / Math.max(1, long))));
  }
  return { geometry: join([...parts, kit.build()]), leaf: join(thin), glow: glow.build(), lamps: [{ at: [lamp.x, lamp.y - .1, lamp.z], colour: '#ffc27a', power: 9, reach: 26 }] };
}

export const GROVE_RUINS: Record<string, GroveModelSpec> = {
  grovetunnel: { label: 'The way out: mouth of a tunnel', variants: 1, size: [66, 24, 42], build: tunnel },
};
