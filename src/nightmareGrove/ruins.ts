import * as THREE from 'three';
import { beam, columns, coursing, damp, Faces, gorge, line, masonry, mix, rod, rotten, rubble, rusted, Thin, tint, v, weathered, type Beam, type Course } from './mine';
import { Dice, INK, Kit, contact, fbm, join, lerp, noise3, put, smooth, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT THE ROAD ENDS IN. At the foot of the mountain it goes into the rock: a tunnel that somebody walled up long ago, and
// that somebody else has broken open again. Lamps still burn in it. That is the way out.
//
// The portal stands in the plane z = 0 and looks toward +Z, where he comes from; the bore runs back to -Z. Its first metres are laid
// in stone. Behind them it is hewn, and held up by timber: seen from the road these frames stand one behind the other before the
// light. The rock about it is what the volcano is made of: black, in columns, green where water runs down.

type V = THREE.Vector3;
type Solid = { centre: [number, number, number]; size: [number, number, number]; yaw?: number };
const _c = new THREE.Color();

/** The bore: half its width, how high its sides stand before they bend over, how long it is, and where the way out is. LINED is how
 * far it is laid in stone; behind that there are posts on both sides, and INNER is half of what they leave free. `solid`: what
 * stops him, as boxes (their middles and sizes). */
const HALF = 4.3, SPRING = 2.3, LONG = 36, LINED = 4.4, INNER = 3.55, WIDE = 7.6, HIGH = 9.1, WING = { long: 7.2, turn: 52 * Math.PI / 180, end: 1.75 };
export const TUNNEL: { half: number; inner: number; top: number; long: number; gate: number; solid: Solid[] } = {
  half: HALF, inner: INNER, top: SPRING + HALF, long: LONG, gate: -20,
  solid: [
    ...[-1, 1].flatMap((s): Solid[] => [
      { centre: [s * (HALF + .5), 5, -LINED / 2], size: [1, 10, LINED] }, { centre: [s * (INNER + .75), 5, -(LINED + LONG) / 2], size: [1.5, 10, LONG - LINED] }, { centre: [s * (HALF + 6), 5, -.6], size: [12, 10, 1.2] },
      { centre: [s * (WIDE + Math.cos(WING.turn) * WING.long / 2 + .28), 3, Math.sin(WING.turn) * WING.long / 2 - .1], size: [WING.long + .6, 6, .9], yaw: -s * WING.turn * 180 / Math.PI }, { centre: [s * 3.75, 2.4, .35], size: [1.5, 4.8, .5] }, { centre: [s * 6.5, 1, 1.9], size: [2.8, 2, 3] }]),
    { centre: [-3.15, 1.3, -12.3], size: [.6, 2.6, .6] }, { centre: [0, 5, -LONG - .5], size: [HALF * 2, 10, 1] },
  ],
};

/** The line of its section, from his right foot up over his head and down to his left: `d` metres along it, `out` metres outside of it. */
const ROUND = Math.PI * HALF, AROUND = 2 * SPRING + ROUND;
function section(d: number, out = 0): [number, number] {
  const r = HALF + out; if (d < SPRING) return [r, d]; if (d > SPRING + ROUND) return [-r, AROUND - d];
  const a = (d - SPRING) / HALF; return [Math.cos(a) * r, SPRING + Math.sin(a) * r];
}

/** The wall with the hole in it, the arch, what holds the rock back on either hand, and the lining of the first metres. */
function portal(parts: THREE.BufferGeometry[], dice: Dice, inset: boolean): void {
  const wet = damp(31, { moss: .55, reach: 1.9 }), old: typeof wet = (p, n, c) => { damp(24, { moss: .75, reach: 3.4 })(p, n, c); c.multiplyScalar(.95 + .35 * noise3(p.x * .8, p.y * .7, p.z * .8)); }, inside: typeof wet = (p, n, c) => { damp(47, { moss: .3, reach: 1 })(p, n, c); c.lerp(_c.set('#4a3b2e'), .3); };
  const R = HALF + .5, gap = (y: number): number => y <= SPRING ? R : y >= SPRING + R ? .02 : Math.sqrt(R * R - (y - SPRING) ** 2);
  parts.push(masonry({ heights: coursing(-.3, HIGH, .63, 4), long: 1.2, seed: 21, gone: .035, rough: .09, shade: wet, to: (u, w, out) => v(u, w, out), course: (a, b): Course[] => gap(a) < .1 ? [{ low: [-WIDE, WIDE], high: [-WIDE, WIDE] }] : [{ low: [-WIDE, -gap(a)], high: [-WIDE, -gap(b)] }, { low: [gap(a), WIDE], high: [gap(b), WIDE] }] }));
  // The stones of the arch, a long one and a short one by turns, standing out from the wall. The one at its head is larger, and
  // bare: whatever was written on it has been cut away.
  const stones = 19, arch = new Faces(wet), wedge = (a0: number, a1: number, r0: number, r1: number, z: number, tone: number): void => {
    const e = .05, at = (a: number, r: number, zz: number): V => v(Math.cos(a) * r, SPRING + Math.sin(a) * r, zz), k = e / r0, ink = mix('#7b776d', '#6a6a66', .5 + .5 * noise3(a0 * 9, 4)), m = (a0 + a1) / 2;
    const rim = [at(a0, r0, z - e), at(a1, r0, z - e), at(a1, r1, z - e), at(a0, r1, z - e)], face = [at(a0 + k, r0 + e, z), at(a1 - k, r0 + e, z), at(a1 - k, r1 - e, z), at(a0 + k, r1 - e, z)], out = v(0, 0, 1);
    arch.face(face, ink, [tone * .95, tone * .95, tone * 1.05, tone * 1.05], out); for (let q = 0; q < 4; q++) { const s = (q + 1) % 4; arch.face([rim[q], rim[s], face[s], face[q]], ink, [tone * .45, tone * .45, tone * 1.1, tone * 1.1], out); }
    arch.face([at(a0, r0, z - e), at(a1, r0, z - e), at(a1, r0, -.4), at(a0, r0, -.4)], ink, [tone * .9, tone * .9, tone * .6, tone * .6], v(-Math.cos(m), -Math.sin(m), 0)).face([at(a0, r1, z - e), at(a1, r1, z - e), at(a1, r1, 0), at(a0, r1, 0)], ink, tone * .9, v(Math.cos(m), Math.sin(m), 0));
    for (const [a, t] of [[a0, -1], [a1, 1]] as const) arch.face([at(a, r0, z - e), at(a, r1, z - e), at(a, r1, 0), at(a, r0, 0)], ink, tone * .6, v(-Math.sin(m) * t, Math.cos(m) * t, 0));
  };
  for (let i = 0; i < stones; i++) { const key = i === (stones - 1) / 2, a = Math.PI / stones; wedge(a * i, a * (i + 1), HALF - .04, HALF + (key ? 1.5 : i % 2 ? .98 : .76), key ? .58 : .36 + .05 * noise3(i * 3.3, 2), .95 + .16 * noise3(i * 5.1, 7)); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const w = i % 2 ? 1.02 : .8; parts.push(tint(beam(v(s * (HALF - .04), .28 + i * .575 - .06, 0), v(s * (HALF - .04 + w), .28 + i * .575 - .06, 0), '#77736a', { wide: .76, deep: .565, cut: .05, steps: 1, seed: i + s }), wet)); }
  arch.face([v(-.3, SPRING + HALF + .55, .6), v(.3, SPRING + HALF + .55, .6), v(.34, SPRING + HALF + 1.12, .6), v(-.34, SPRING + HALF + 1.12, .6)], '#57544c', .8, v(0, 0, 1)); parts.push(arch.build());
  // A ledge over it, and what is left of the parapet on that. One stone of it lies on the ground.
  for (let i = 0; i < 8; i++) { const x = -7.1 + i * 2.03, y = HIGH + .13 + .03 * dice.range(-1, 1); parts.push(tint(beam(v(x - 1, y, .1), v(x + 1, y + dice.range(-.03, .03), .1), '#7d796f', { wide: 1, deep: .34, cut: .07, steps: 2, seed: i + 3 }), wet)); if (![2, 3, 6].includes(i)) { const h = dice.range(.55, .95); parts.push(tint(beam(v(x - .92, y + .15 + h / 2, 0), v(x + .9, y + .15 + h / 2, .03), '#6e6a62', { wide: .55, deep: h, cut: .07, steps: 1, seed: i + 9 }), wet)); } }
  if (!inset) {
    parts.push(put(tint(beam(v(-.8, .3), v(.8, .34), '#6e6a62', { wide: .55, deep: .7, cut: .07, steps: 1, seed: 77 }), wet), -5.8, -.02, 2.8, .7, 1, .1, .16));
    // The walls on either hand come out toward him and go down in steps, each with a slab on it; at their end stands a post of stone.
    for (const s of [-1, 1]) {
      const c = Math.cos(WING.turn), q = Math.sin(WING.turn), to = (u: number, w: number, out: number): V => v(s * (WIDE - .15 + c * u - q * out), w, -.05 + q * u + c * out), high = (u: number): number => lerp(HIGH - 1.1, WING.end, smooth(u / WING.long)), far = (y: number): number => { let u = WING.long; while (u > .4 && high(u) + .5 * noise3(y * 2.3, s * 5) < y) u -= .1; return Math.max(0, u - .35 * Math.max(0, noise3(y * 5.1, 4, s))); };
      const heights = coursing(-.3, HIGH - 1.1, .66, 8 + s); parts.push(masonry({ heights, long: 1.3, seed: 60 + s, gone: .05, rough: .13, ink: '#5e5c56', shade: old, to, course: (_a, b): Course[] => { const e = far(b - .02); return e < .5 ? [] : [{ low: [0, e], high: [0, e] }]; } }));
      for (let i = 1; i < heights.length; i++) { const e = far(heights[i] - .02), next = i < heights.length - 1 ? far(heights[i + 1] - .02) : 0; if (e < .5 || e - next < .1) continue; const y = heights[i] + .06; parts.push(tint(beam(to(Math.max(0, next - .1), y, -.3), to(e + .08, y, -.3), '#7f7b71', { wide: .86, deep: .16, cut: .04, steps: 1, seed: i }), wet)); }
      const post = to(WING.long + .35, 0, -.25); parts.push(tint(beam(post.clone().setY(-.4), post.clone().setY(2.15), '#716d64', { wide: 1, cut: .09, steps: 3, seed: 5 + s, roll: s * .6 }), wet), tint(beam(post.clone().setY(2.15), post.clone().setY(2.42), '#87837a', { wide: 1.24, cut: .1, steps: 1, seed: 7 + s, roll: s * .6 }), wet));
    }
  }
  // The lining: it is laid in rings, and at its far end some of them have come down.
  parts.push(masonry({ heights: coursing(0, AROUND, .78, 6), long: 1.3, seed: 33, gone: .06, rough: .05, ink: '#6b6459', shade: inside, to: (u, w, out) => { const [x, y] = section(w, -out); return v(x, y - (w < .01 || w > AROUND - .01 ? .3 : 0), -.35 - u); }, course: (a): Course[] => { const e = LINED - .35 + .55 * noise3(a * 2.7, 3); return [{ low: [0, e], high: [0, e] }]; } }));
}
/** Behind the lining: rock as it was hewn, and the frames that hold it up. */
function bore(parts: THREE.BufferGeometry[], frames: readonly number[]): void {
  const rows = 17, cols = 15, at = (i: number, j: number): V => { const d = AROUND * j / cols, z = lerp(LINED - .9, LONG, i / rows), [x, y] = section(d, .5 + .42 * noise3(i * .83, j * 1.37) + .22 * noise3(i * 2.1, j * 2.9, 4)); return v(x, j === 0 || j === cols ? -.3 : Math.max(-.2, y), -z); };
  const rock = new Faces((p, _n, c) => { c.lerp(_c.set('#25262a'), .5 + .6 * fbm(p.x * .7, p.y * .7, p.z * .7)); c.multiplyScalar(1 + .35 * noise3(p.x * 2.7, p.y * 2.7, p.z * 1.1)); contact(c, p.y, .9, .5); });
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], m = q[0].clone().add(q[2]).multiplyScalar(.5), way = v(-m.x, 2 - m.y, 0), t = .9 + .25 * noise3(i * 5.1, j * 3.7, 9); if ((i + j) % 2) rock.face([q[0], q[1], q[2]], '#4a4541', t, way).face([q[0], q[2], q[3]], '#4a4541', t * 1.1, way); else rock.face([q[0], q[1], q[3]], '#4a4541', t * 1.1, way).face([q[1], q[2], q[3]], '#4a4541', t, way); }
  // (at its far end it turns away to the left: there is rock before him, lit by the last lamp, and dark beside it)
  const heart = v(1.1, 2.9, -LONG + 1.3); for (let j = 0; j < cols; j++) { const [a, b] = [at(rows, j), at(rows, j + 1)], tone = (x: number): number => 1.7 * smooth((x + 4.4) / 4.5), m = a.clone().add(b).multiplyScalar(.5).lerp(heart, .45).add(v(0, 0, .5 * noise3(j * 1.9, 2))); rock.face([a, b, m], '#4a4541', [tone(a.x), tone(b.x), tone(m.x)], v(0, 0, 1)).face([b, heart, m], '#4a4541', [tone(b.x), 1.7, tone(m.x)], v(0, 0, 1)).face([heart, a, m], '#4a4541', [1.7, tone(a.x), tone(m.x)], v(0, 0, 1)); } rock.face([at(rows, cols), at(rows, 0), heart], '#4a4541', [0, 1, 1.7], v(0, 0, 1)); parts.push(rock.build());
  const wood = (a: V, b: V, wide: number, seed: number, more: Partial<Beam> = {}): void => { const grain = rotten(seed, .3); parts.push(beam(a, b, '#675b4b', { wide, cut: a.z > -10 ? wide * .14 : 0, seed, ...more, paint: (p, n, c) => { grain(p, n, c); contact(c, p.y, .8, .5); } })); };
  frames.forEach((z, i) => {
    for (const s of [-1, 1]) { const lean = .03 * noise3(i * 3, s); wood(v(s * (4.02 + lean), -.3, z), v(s * 3.42, 4.42, z + lean), .34, i * 5 + s, { steps: 3 }); wood(v(s * 3.66, 3.35, z), v(s * 2.55, 4.5, z), .19, i * 5 + 2 + s, { steps: 1 }); }
    // The cap; one has cracked in its middle, and a prop has been put under it.
    if (i === 2) { wood(v(-3.95, 4.62, z), v(.2, 4.16, z), .34, 80, { ragged: [.05, .5] }); wood(v(3.95, 4.62, z), v(-.1, 4.26, z + .06), .34, 81, { ragged: [.05, .45] }); wood(v(-3.3, -.2, z - .5), v(-2.1, 4.25, z), .24, 82, { steps: 3 }); } else wood(v(-3.95, 4.6, z), v(3.95, 4.6 + .06 * noise3(i, 9), z), .36, i * 5 + 4, { steps: 3, bow: v(0, -.09, 0) });
    // Boards over the caps and behind the posts, from one frame to the next.
    if (i < frames.length - 1) for (let k = 0; k < 7; k++) { const next = frames[i + 1], x = -3.1 + k * 1.03 + .16 * noise3(i * 3, k * 5), side = k === 0 || k === 6; if (noise3(i * 7, k * 3, 5) < -.42) continue; if (side) wood(v(Math.sign(x) * 4.12, 1.5 + .5 * noise3(k, i), z + .1), v(Math.sign(x) * 4.05, 1.6, next - .1), .34, 100 + i * 9 + k, { deep: .07, cut: 0, steps: 2, roll: Math.PI / 2 }); else wood(v(x, 4.86, z + .25), v(x + .12 * noise3(k, i, 3), 4.84 + .05 * noise3(k, i), next - .25), .42, 100 + i * 9 + k, { deep: .07, cut: 0, steps: 2 }); }
  });
}
/** The rock over it and beside it: great columns, broken off at all heights, that go up and back out of sight. */
function mountain(parts: THREE.BufferGeometry[]): void {
  const edge = (x: number): number => { const o = Math.abs(x) - WIDE - .6; return o < 0 ? -1.5 + .3 * noise3(x * .5, 2) : -1.5 + 4.4 * smooth(o / 7) + 1.2 * noise3(x * .22, 6); };
  parts.push(put(columns({ across: 62, deep: 12, size: 1.32, seed: 43, back: .16, bend: .006, crack: 3.6, moss: .55, foot: x => Math.abs(x) < WIDE - .8 ? 7.4 : -.5, high: (x, z, by) => {
    const d = edge(x) - (z + 4); if (d < 0) return null; const over = Math.abs(x) < WIDE + .6, bay = smooth(1.9 * noise3(x * .17, d * .12, 8) - .1), h = (over ? 10.6 : 6.4 + 2.4 * noise3(x * .21, 4)) + 2.7 * d - 3.4 * bay + 2.1 * by; return h > 23.5 ? 23.5 + 1.2 * by : Math.max(over ? 9.6 : 1.6, h);
  } }), 0, 0, 4));
  for (const s of [-1, 1]) parts.push(put(gorge(52 + s * 3, 8.4), s * 17.4, -.1, 5.4, s * -.62));
}
/** A creeper of wood that has come down over the wall and gripped it. */
function roots(parts: THREE.BufferGeometry[]): void {
  const grip = (spots: readonly (readonly [number, number, number])[], thick: number, seed: number): void => { const n = Math.round(spots.length * 2.2); parts.push(sweep(line(spots.map(q => v(...q)), n).map((at, i) => ({ at, radius: thick * lerp(1, .2, i / (n - 1)) * (1 + .22 * noise3(i * .8, seed)) })), 5, '#5b5044', (t, w) => 1 + .14 * Math.cos(w * 2 + t * 6), (p, _t, w, c) => { c.lerp(_c.set('#2f281f'), .5 + .6 * noise3(p.x * 1.7, p.y * .9, seed)); c.multiplyScalar(1 + .2 * Math.sin(w * 3 + seed)); contact(c, p.y, 1, .5); })); };
  grip([[5.4, 10.4, -.9], [5.5, 9.9, .35], [5.9, 9.1, .72], [6.1, 7.4, .2], [5.7, 5.6, .16], [6.2, 3.6, .2], [5.9, 1.6, .22], [6.4, .1, .5], [6.9, -.25, 1.2]], .24, 3); grip([[5.7, 7.6, .16], [5.0, 6.4, .36], [5.3, 4.6, .44], [4.7, 2.6, .44], [5.0, .8, .46], [4.8, -.2, .8]], .13, 9); grip([[6.0, 5.2, .15], [6.8, 4.2, .16], [6.7, 2.4, .2], [7.3, .6, .5], [7.5, -.2, .9]], .12, 14); grip([[4.6, 10.0, -.6], [4.3, 9.6, .5], [3.9, 9.0, .74], [3.6, 7.9, .3], [2.4, 7.5, .5], [1.5, 7.9, .5]], .12, 22);
  grip([[-6.6, 10.2, -.8], [-6.5, 9.7, .4], [-6.4, 9.0, .74], [-6.9, 7.2, .2], [-6.3, 5.2, .18], [-6.8, 3.1, .22], [-6.5, 1.3, .25], [-7.0, -.2, .7]], .17, 31); grip([[-6.6, 6.2, .16], [-5.9, 5.0, .18], [-6.0, 3.4, .2], [-5.6, 2.0, .3]], .08, 37);
}

// In a crosscut the surrounding rock belongs to the gallery. Reuse the same
// stone ring, lining, timber frames and lamps without the mountain or side wings.
function tunnel(variant: number): GroveModel {
  const inset = variant === 1;
  const dice = new Dice(5150), kit = new Kit(dice), parts: THREE.BufferGeometry[] = [], thin = new Thin(), glow = new Kit(new Dice(3)), frames = [-5.6, -8.7, -11.9, -15.1, -18.4, -23, -28];
  portal(parts, dice, inset); bore(parts, frames); if (!inset) mountain(parts); roots(parts);
  if (!inset) parts.push(...rubble(dice, [[-5.4, 1.6, .5, .9], [-6.6, 3.9, .62, 1.1], [-7.9, 3.2, .4, .7], [6.1, 2.2, .46, .8], [7.6, 4.4, .6, 1], [5.2, 1.3, .24, .4], [8.6, 5.8, .36, .6], [-9.2, 5.6, .5, .8]]).map(g => weathered(g, 8)));
  if (!inset) {
    // ---- It was boarded up, and has been broken open: what is left of the boards on either side, and some on the ground.
    const plank = (a: V, b: V, seed: number, ragged: readonly [number, number]): void => { parts.push(beam(a, b, '#6d5a45', { wide: .27, deep: .055, steps: 2, seed, ragged, roll: Math.abs(a.y - b.y) < .6 && a.y > .2 ? Math.PI / 2 : 0, paint: rotten(seed, .25) })); };
    for (const s of [-1, 1]) { parts.push(beam(v(s * 3.95, -.2, .5), v(s * 3.98, 4.55, .5), '#5a4a3a', { wide: .22, cut: .03, seed: s + 4, paint: rotten(s + 9, .4) })); for (let i = 0; i < 7; i++) { const long = s > 0 ? [1.3, .8, 1.05, 0, .7, 1.25, .9][i] : [.9, 1.2, .7, 1.1, .8, 0, 1.3][i]; if (!long) continue; const y = .45 + i * .62, tip = s * (4.05 - long), drop = i === 4 ? .5 : .12 * noise3(i * 3, s); plank(v(s * 4.12, y, .64), v(tip, y - drop, .66 + .1 * noise3(i, s)), i * 3 + s + 20, [.02, .26]); } }
    plank(v(-3.9, .05, 2.3), v(-2.0, .06, 3.6), 61, [.1, .2]); plank(v(3.0, .05, 1.5), v(4.2, .07, 3.0), 62, [.2, .1]); plank(v(4.1, .1, 2.0), v(2.7, .12, 2.5), 63, [.15, .1]);
  }
  // ---- The lamps: bulbs in cages under the caps of the frames, on one cable. The first is dead.
  const hang = (z: number, y: number, lit: boolean): V => { const at = v(.25, y, z); parts.push(rod([v(.22, 4.5, z), v(.27, (4.5 + y) / 2 + .1, z), v(.25, y + .16, z)], .016, '#17171a', 3)); kit.tube(.05, .3, .2, 9, '#434a46', { x: at.x, y: at.y + .16, z: at.z }, .1, true); for (let k = 0; k < 4; k++) kit.box(.012, .26, .012, '#5a605d', { x: at.x + Math.cos(k * 1.571) * .11, y: at.y - .05, z: at.z + Math.sin(k * 1.571) * .11 }); if (lit) glow.ball(.1, INK.bulb, { x: at.x, y: at.y - .02, z: at.z }, [8, 6]); else kit.ball(.09, INK.glass, { x: at.x, y: at.y - .02, z: at.z }, [7, 5]); return at; };
  hang(frames[0], 3.95, false); const lamp = hang(frames[1], 3.9, true), next = hang(frames[3], 3.9, true), last = hang(frames[6], 3.9, true);
  for (let i = 0; i < 6; i++) { const [a, b] = [frames[i], frames[i + 1]]; parts.push(rod(Array.from({ length: 6 }, (_, k) => v(.22 + .1 * Math.sin(k), 4.42 - .3 * Math.sin(Math.PI * k / 5), lerp(a, b, k / 5))), .018, '#17171a', 3)); } parts.push(rod([v(1.6, 5.9, -.2), v(1.3, 5.3, -1.6), v(.7, 4.6, -3.8), v(.22, 4.42, frames[0])], .018, '#17171a', 3)); parts.push(beam(v(-.06, 4.35, -1.4), v(.1, 4.32, -1.4), '#17171a', { wide: .02, steps: 1, paint: rusted(3) }));
  // ---- What hangs down over the arch: creepers, and they stir; ferns in the joints, grass on the ledges.
  for (let i = 0; i < 26; i++) { const x = dice.range(-7, 7), over = Math.abs(x) < HALF ? SPRING + Math.sqrt(HALF * HALF - x * x) : 2.4, from = HIGH + .35, long = Math.max(.8, Math.min(from - .9, (from - over) * dice.range(.5, 1) + dice.range(0, .9))), n = Math.max(5, Math.round(long / .42)); thin.vine(dice, Array.from({ length: n + 1 }, (_, k) => v(x + .28 * noise3(i * 3.1, k * .45), from - long * k / n, .66 - .14 * smooth(k / 3) + .12 * noise3(k * .7, i))), 1.05, 1.15, .12); }
  for (let i = 0; i < 12; i++) { const x = dice.range(-7.4, 7.4); if (i % 2) thin.fern(dice, v(x, HIGH + .3, .2), 6, .9); else thin.tuft(dice, v(x, HIGH + .3, .3), 8, .7); }
  if (!inset) for (const [x, y, z] of [[-6.2, 0, 1.4], [6.8, 0, 1.6], [-8.2, 0, 2.6], [8.8, 0, 3.4], [-4.9, 0, .8], [10.4, 0, 5], [-10.2, 0, 4.9]] as const) thin.fern(dice, v(x, y, z), 7, dice.range(.7, 1.05));
  // Three of its lamps are seen from far off. What of their light falls out on to the road is given by two more that nobody sees.
  return { geometry: join([...parts, kit.build()]), leaf: thin.build(), glow: glow.build(), lamps: [
    { at: [lamp.x, lamp.y - .1, lamp.z], colour: '#ffb866', power: 12, reach: 17 }, { at: [next.x, next.y - .1, next.z], colour: '#ffb866', power: 12, reach: 17 }, { at: [last.x, last.y - .1, last.z], colour: '#ffb866', power: 18, reach: 19 },
    { at: [0, 2.7, -1.6], colour: '#ffb060', power: 5.5, reach: 14, seen: false }, { at: [0, 1.3, 3.4], colour: '#ffa850', power: 3, reach: 9, seen: false }] };
}

export const GROVE_RUINS: Record<string, GroveModelSpec> = {
  grovetunnel: { label: 'The way out: mouth of a tunnel', variants: 2, size: [64, 25, 46], build: tunnel },
};
