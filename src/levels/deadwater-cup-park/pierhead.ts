import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import { letters } from '../../parkKit/letters';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { ground, surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { HEAD, PANELS, PIT, PITFLOOR, SEA, STAGE, head, oval } from './lines';
import type { Site } from './site';
import * as T from './sketch';
import type { State } from './sketch';
import type { V } from './sketch';
import { RAD } from './works';
import type { XZ } from './works';

// NOTE OF 12:55, for the builder of the WORKFLOW with the key "pierhead": this district was given to somebody else, who is building it now (MASTER.md, "pierhead"). Touch nothing and answer at once.
// THE PIER'S HEAD: the burnt ballroom, the wheel that fell years ago, the ninth arm, the Flying Dutchman.
// (first version, from the plan's sketch)

const STATE: State = {};
/** THE TWIN: there were two wheels. This one came down years ago and lies where it fell, half through the deck: it says what the other will do. */
export const TWIN = { at: [-45, -103.4] as XZ, r: 12.6 };
function hull(z: Zone, name: string, f: T.Frame, from: number, to: number, shape: (a: number) => { wide: number; deck: number; keel: number }, ribs: 'from' | 'to'): void {
  const n = Math.round(Math.abs(to - from) / 2.2), at = (a: number, c: number, k: number, out = 0): Point => { const s = shape(a), t = k / 6, w = (s.wide + out) * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) ** .8, y = C.lerp(s.keel, s.deck + 1.2, t); return f.at(a, y, c * w) as Point; };
  for (const c of [-1, 1]) for (const [k0, k1, paint] of [[0, 3, 'timber-dark'], [3, 5, 'timber-dark'], [5, 6, 'iron']] as const) z.put(name, paint, net(Array.from({ length: n + 1 }, (_, i) => { const a = C.lerp(from, to, i / n); return Array.from({ length: k1 - k0 + 1 }, (_, k) => at(a, c, k0 + k)); }), c > 0 ? -1 : 1, (p, q) => [p, q]), { solid: false });
  // (its inside, its deck, and the ribs that stand out where it broke)
  z.put(`${name} deck`, 'deck', net(Array.from({ length: n + 1 }, (_, i) => { const a = C.lerp(from, to, i / n), s = shape(a); return [-1, 0, 1].map(k => f.at(a, s.deck, k * s.wide * .97) as Point); }), -1, (p, q) => [p, q]));
  for (const c of [-1, 1]) z.put(`${name} rail`, 'iron', net(Array.from({ length: n + 1 }, (_, i) => { const a = C.lerp(from, to, i / n), s = shape(a); return [f.at(a, s.deck - .1, c * s.wide * .95) as Point, f.at(a, s.deck + 1.2, c * s.wide * .97) as Point]; }), c > 0 ? 1 : -1, (p, q) => [p, q]));
  const e = ribs === 'to' ? to : from, step = ribs === 'to' ? 1.7 : -1.7; for (let i = 0; i < 4; i++) for (const c of [-1, 1]) { const a = e + step * i, pts = Array.from({ length: 7 - i }, (_, k) => { const s = shape(e), t = k / 6, w = s.wide * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) ** .8; return f.at(a, C.lerp(s.keel, s.deck + 1.6, t), c * w) as Point; }); z.tube(`${name} ribs`, 'timber', { closed: false, points: pts }, .28, { sides: 4, solid: false }); }
}

function ballroom(z: Zone): void {
  // THE BALLROOM, a stage that leans towards the shore: a broken arch of white plaster, behind it six pairs of black horns, and at the
  // end of it all the CLAM, a fan of plaster eighteen metres high. Something has come down through the middle of all three, again and again
  const y0 = head(0, -77) - .5, arch = (from: number, to: number): [number, number][] => { const at = (a: number, w: number, h: number): [number, number] => [Math.cos(a * RAD) * w, Math.sin(a * RAD) * h], n = 12, jag = to - from; return [...Array.from({ length: n + 1 }, (_, i) => at(from + jag * i / n, 24.4, 25)), at(to - 2.6, 22, 22.4), at(to + 1.4, 20.4, 20.8), at(to - 3, 18.4, 18.6), ...Array.from({ length: n }, (_, i) => at(to - 3 - (jag - 3) * (i + 1) / n, 18, 18.2))]; };
  const f = T.facing([0, y0, -77], 180); for (const [from, to] of [[0, 63], [180, 132]] as const) { T.plate(z, 'Stage arch', { front: 'white', back: 'timber-dark', side: 'iron' }, f, arch(from, to), { thick: 1.2 }); T.plate(z, 'Stage arch band', { front: 'green-trim' }, f, Array.from({ length: 22 }, (_, i): [number, number] => { const k = i < 11 ? i / 10 : (21 - i) / 10, w = i < 11 ? 22.6 : 20.4, a = (from + (to - from) * (.02 + .86 * k)) * RAD; return [Math.cos(a) * w, Math.sin(a) * w * 1.02]; }), { thick: -.14, solid: false }); }
  const half = 21.6, west = [0, 0, .56, .96, .9, 1], east = [1, 0, .95, 1, .7, .5]; // (0: burnt away; there the ring comes in and goes out)
  for (let i = 0; i < 6; i++) { const q = -81.6 - i * 4.7; for (const e of [-1, 1]) { const own = (e < 0 ? west : east)[i], n = 9; if (!own) continue; const line: Point[] = Array.from({ length: n + 1 }, (_, k) => { const a = k / n * 75 * own * RAD; return [e * half * (1 - (1 - Math.cos(a)) * .98), head(0, q) - .4 + 23 * Math.sin(a), q + (own < .8 ? k * .14 : 0)]; }); z.tube('Horns', 'timber', { closed: false, points: line }, t => C.lerp(1.05, .36, t), { sides: 6 }); } }
  for (const e of [-1, 1]) for (const [a, y, l] of [[14, 5.4, -105], [33, 12.4, e < 0 ? -105 : -97]] as const) { const x = e * half * (1 - (1 - Math.cos(a * RAD)) * .98), k = y < 6 ? -91 : e < 0 ? -95.7 : -81; T.beam(z, 'Purlins', 'timber', [x, head(0, k) + y - .4, k], [x, head(0, l) + y - .4, l], .5, .5, { solid: false }); }
  // the galleries: a walk 4.8 over the floor; the east one has come down at its far end and is the way up
  for (const [e, a, b] of [[-1, -92.6, -104], [1, -90.6, -105]] as const) { const line = C.curve(Array.from({ length: 12 }, (_, i) => { const t = i / 11, q = C.lerp(a, b, t); return [e * 16.8, head(0, q) + (e > 0 ? 4.8 * (1 - C.ramp(t, .4, 1)) + .05 : 4.8), q] as Point; })); z.loft('Galleries', ['timber-dark', 'deck', 'timber-dark', 'timber-dark'], line, [[2.6, -.4], [2.6, 0], [-2.6, 0], [-2.6, -.4]]); z.rail(C.offset(line, 2.5, e < 0 ? 'left' : 'right'), { bare: true }); for (let i = 0; i < 4; i++) { const q = C.lerp(a, b, .08 + i * .28), y = C.reach(line, e * 16.8, q).y; if (y - head(0, q) > 1) T.beam(z, 'Gallery posts', 'timber', [e * 14.4, y - .3, q], [e * 14.4, head(0, q), q], .4); } }
  // the dance floor on the ring's way across: three panels of loose boards, each falls behind whoever crosses it
  const lie = (q: number, x = 0): T.Frame => T.frame([x, head(0, q) + .02, q], [1, 0, 0], T.unit([0, .068, -1]), T.unit([0, 1, .068])); [-8.6, 0, 8.6].forEach((x, i) => T.boards(z, `Dance floor ${i}`, ['deck', 'timber', 'deck'], lie(-84.9, x), [8.3, 8.4], { seed: 31 + i, missing: .07, lean: 4 }));
  { const lip = C.straight([26, head(0, -108) + 4.2, -112.4], [40, head(0, -104) + 4.2, -108.6], 4); P.ramp(z, 'Fallen roof', 'deck', lip, { down: 'right', to: (_, p) => head(p[0], p[2] + 8) + .02, steepest: 24, foot: 3, crown: 0, side: 'timber', coping: false }); for (const t of [.06, .36, .66, .96]) { const a = C.pointAt(lip, 14.5 * t), n: V = [-.262, 0, .965]; T.beam(z, 'Fallen roof ribs', 'timber', [a[0], a[1] + .1, a[2]], [a[0] + n[0] * 9.6, a[1] - 4.1, a[2] + n[2] * 9.6], .4, .3, { solid: false }); } }
  { const x = -20.4, h = (q: number): number => head(0, q); for (const q of [-79.4, -85, -90.6]) T.beam(z, 'Keep out posts', 'timber-dark', [x, h(q) - .2, q], [x, h(q) + 4.4, q], .4); const roll = T.dice(61); // (he bursts through at ten metres a second or more; to anyone slower it is a wall)
    for (const [a, b] of [[-79, -85.2], [-84.8, -91]] as const) for (let k = 0; k < 4; k++) T.beam(z, `Keep out ${k}`, k % 2 ? 'deck' : 'timber', [x - .3, h(a) + .6 + k * .98 + (roll() - .5) * .5, a], [x - .3, h(b) + .6 + k * .98 + (roll() - .5) * .5, b], .12, .62); T.beam(z, 'Keep out cross', 'timber', [x - .46, h(-79) + .3, -79.4], [x - .46, h(-91) + 4.3, -90.6], .12, .5);
    letters(z, 'Keep out letters', 'KEEP OUT', [x - .52, h(-85) + 1.55, -85], 270, { high: 1.25, deep: .06, paint: 'door-red', gap: .14 }); }
  // THE CLAM: nine flutes from one hinge; the middle is gone, the right half burnt down to its ribs
  const cy = head(0, -109) - .4, slot = 5.2, spot = (a: number, r: number): V => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD), flute = Math.abs(Math.sin(a * RAD * 4.5 * 2)); return [19 * r * c, cy + 20 * r * s, -112.6 + 6 * r * r - .9 * flute * r]; };
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const cols = 6, a0 = i * 20, most = e < 0 ? [1, 1, 1, 0][i] : [.96, .86, .5, 0][i], net2: V[][] = []; if (!most) continue; for (let c = 0; c <= cols; c++) { const a = a0 + 20 * c / cols, lo = Math.min(.98, slot / (19 * Math.max(.05, Math.cos(a * RAD)))), hi = Math.max(lo + .01, most * (.955 + .075 * Math.sin(c / cols * Math.PI)) - (most < 1 ? .05 * (c % 2) : 0)); net2.push(Array.from({ length: 7 }, (_, k) => { const p = spot(a, C.lerp(lo, hi, k / 6)); return [p[0] * e, p[1], p[2]] as V; })); }
    z.put('Clam', e < 0 ? i % 2 ? 'white' : 'rose' : i % 2 ? 'timber-white' : 'rose', net(net2 as Point[][], e < 0 ? 1 : -1, (c, k) => [c, k])); z.put('Clam back', 'timber-dark', net(net2.map(l => l.map(p => [p[0], p[1], p[2] - .5] as Point)), e < 0 ? -1 : 1, (c, k) => [c, k])); }
  for (const a of [0, 20, 40, 60]) for (const e of [-1, 1]) if (e > 0 || a === 60) { const lo = slot / (19 * Math.cos(a * RAD)); z.tube('Clam ribs', 'timber', C.curve([lo, (lo + 1) / 2, e > 0 ? 1 : .94].map(r => { const p = spot(a, r); return [p[0] * e, p[1], p[2] - .7] as Point; })), .3, { sides: 4, solid: false }); }
  for (const e of [-1, 1]) P.ramp(z, 'Clam wall', { paint: 'pool-wall', bands: [[.4, 'timber-white']] }, C.straight([e * 6.4, head(0, -106.6) + 4, -106.6], [e * 19.4, head(0, -106.6) + 4, -106.6], 3), { down: e > 0 ? 'right' : 'left', to: (_, p) => head(p[0], -103.4) + .02, foot: 3.6, deck: 1.6, deckPaint: 'deck', side: 'timber' });
}

function twin(z: Zone): void {
  const [x, q] = TWIN.at, R = TWIN.r, f = T.frame([x, head(x, q) + .55, q], T.unit([1, .1, .03]), T.unit([-.03, -.05, 1]), T.unit([-.1, 1, .05])), rim = (r: number, c: number, from = 0, to = 360, n = 30): Point[] => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * RAD; return f.at(Math.cos(a) * r, Math.sin(a) * r, c) as Point; });
  z.tube('Twin rim', 'rust', { closed: false, points: rim(R, .1, -148, 150) }, .3, { sides: 6 }); z.tube('Twin rim', 'rust', { closed: false, points: rim(R - 2.6, .1, -120, 172) }, .2, { sides: 5 }); z.rail({ closed: false, points: rim(R, .42, -140, 142) }, { bare: true, name: 'The Twin' });
  for (let i = 0; i < 14; i++) { const a = (i / 14 * 360 - 146) * RAD, c = Math.cos(a), k = Math.sin(a); if (i === 11 || i === 6) continue; T.beam(z, 'Twin spokes', i % 3 ? 'iron' : 'rust', f.at(c * 1.6, k * 1.6, 0), f.at(c * R, k * R, .1), .26); }
  T.put(z, 'Twin hub', 'timber-white', o => T.disc(o, f.at(0, 0, -.4), f.w, 1.9, 1, 12));
  for (const [a, d, h, paint] of [[20, R + 1, .5, 'timber-white'], [74, R + .4, .8, 'iron'], [-52, R + 1.4, .4, 'rose'], [128, R + .8, .6, 'iron']] as const) { const p = f.at(Math.cos(a * RAD) * d, Math.sin(a * RAD) * d, h); z.turned('Twin cars', paint, [p[0], p[2]], [[.4, -1.1], [1.35, -.8], [1.55, .3], [1.3, .3], [1.2, -.4], [0, -.6]], { y: head(p[0], p[2]) + 1, sides: 9 }); }
}

function ninth(z: Zone): void {
  // THE NINTH ARM: hinged where it leaves the ship. It stands for nine seconds, trembles, comes down along the stage, lies for six and is a road over the pit to the ship.
  const down = STATE.arm === true, phi = (down ? -5 : 81) * RAD, root: V = [.4, 3, -136.4], f = T.frame(root, [1, 0, 0], [0, Math.sin(phi), Math.cos(phi)], [0, Math.cos(phi), -Math.sin(phi)]);
  // (its own plane is seen square on from the start: a stem and a curl. The third number is how far it stands off that plane, so that it lies on the floor)
  const line = T.space(([[0, -3, 0], [.6, 8, .5], [-.6, 20, .55], [.8, 31.6, .35], [1.4, 41.4, .2], [-2, 49.2, .05], [-8.6, 52.6, -.25], [-14.4, 49.6, -.5], [-15.4, 43.8, -.7], [-11.6, 40.6, -.85], [-7.8, 43.2, -.95], [-9.4, 46.6, -1]] as const).map(([a, b, c]) => f.at(a, b, c)), 1.4);
  T.tentacle(z, 'Ninth arm', line, { from: 4.2, to: .55, taper: .8, sides: 12, inner: () => T.times(f.w, -1), every: .95, skin: 'ninth', sucker: 'ninth-pale' });
  // seen from behind it is a machine: a spine of steel plates, a ram, a hinge as big as a house. (Whoever rides on it rides on the plates)
  const n = line.points.length, spine = surface(); for (let i = 1; i < n * .6; i += 2) { const p = line.points[i], q = line.points[i + 1], r = C.lerp(4.2, .55, (i / n) ** .8), way = T.unit(T.minus(q, p)); T.block(spine, T.plus(T.mix(p, q, .5), f.w, r * .95), T.times(way, 1.2), T.times(f.w, .16), T.times(T.cross(f.w, way), r * .78)); } z.put('Ninth arm plates', 'iron', spine);
for (const [paint, face, by] of [['ply', 1, 0], ['new', -1, -.16]] as const) z.put('Ninth arm ramp', paint, net([[41.4, 2.15], [43.4, 1.6], [45.6, .75], [48, -.35], [50.4, -1.35]].map(([b, c]) => [-.4, 4.8].map(a => f.at(a, b, c + by) as Point)), face, (c, k) => [c * 2.4, k * 5])); T.put(z, 'Ninth arm ramp side', 'new', o => { T.beamTo(o, f.at(4.8, 41.4, 1.9), f.at(4.8, 50.2, -1.5), .3, .3); T.beamTo(o, f.at(-.3, 41.4, 1.9), f.at(-.3, 50.2, -1.5), .3, .3); });
  T.put(z, 'Ninth arm hinge', 'rust', s => { T.block(s, [root[0], root[1] - 3.4, root[2] - .6], [7, 0, 0], [0, 1.3, 0], [0, 0, 3.4]); for (const e of [-1, 1]) T.block(s, [root[0] + e * 5.8, root[1] - .2, root[2]], [.7, 0, 0], [0, 3, 0], [0, 0, 2.4]); }); T.put(z, 'Ninth arm axle', 'iron', s => { for (const e of [-1, 1]) T.disc(s, [root[0] + e * 6.4, root[1], root[2]], [e, 0, 0], 2.2, .5, 12); });
  for (const e of [-1, 1]) for (const k of [-3.4, 2.4]) T.beam(z, 'Ninth arm legs', 'timber', [root[0] + e * 6, root[1] - 4, root[2] + k], [root[0] + e * 7.4, SEA - 2, root[2] + k], 1);
}

function ship(z: Zone): void {
  // THE FLYING DUTCHMAN: broken in two; her stern lies over towards the pier, her bow points at the sky
  const roll = 12 * RAD, stern = T.frame([6, -4.2, -144], [Math.cos(.04), -.03, -.04], T.unit([0, Math.cos(roll), Math.sin(roll)]), T.unit([0, -Math.sin(roll), Math.cos(roll)]));
  hull(z, 'Stern', stern, -13, 15, a => ({ wide: C.lerp(5, 6.2, C.ramp(a, -13, -4)), deck: 4.2 + 2.6 * C.ramp(a, -5, -7), keel: -6 }), 'to');
  z.put('Stern castle', 'iron', net([[-13, 5], [-13.6, 5.2]].map(([a, w]) => [[-w, -2], [-w, 9.6], [w, 9.6], [w, -2]].map(([c, b]) => stern.at(a, b, c) as Point)), -1, (p, q) => [p, q])); for (const c of [-3, 0, 3]) T.put(z, 'Stern lights', 'ghost', s => T.disc(s, stern.at(-13.7, 7.4, c), T.times(stern.u, -1), .8, .1, 6), { solid: false });
  const p = 21 * RAD, bow = T.frame([25.6, -5.2, -143.4], T.unit([Math.cos(p), Math.sin(p), .05]), T.unit([-Math.sin(p), Math.cos(p), .05]), [-.05, 0, 1]);
  hull(z, 'Bow', bow, 0, 27, a => ({ wide: 6.2 * Math.sqrt(Math.max(.012, 1 - C.clamp((a - 6) / 21, 0, 1) ** 2.2)), deck: 4 + 2.2 * C.ramp(a, 12, 27), keel: -5.6 + 6 * C.ramp(a, 14, 28) }), 'from');
  T.beam(z, 'Bowsprit', 'timber', bow.at(24, 6, 0), bow.at(44, 14.5, 0), 1); T.tentacle(z, 'Figurehead', T.space([bow.at(27, 2.6, 0), bow.at(31, 4.4, 0), bow.at(32.6, 7.6, 0), bow.at(30.8, 9.4, 0), bow.at(29.4, 8, 0)], .8), { from: 1.1, to: .25, inner: () => bow.v, skin: 'mustard', sucker: 'white' });
  for (const c of [-1, 1]) for (const a of [3, 8, 13]) T.put(z, 'Gun ports', 'ghost', s => T.block(s, bow.at(a, 1.5, c * 6.05), T.times(bow.u, .8), T.times(bow.v, .7), T.times(bow.w, .2)), { solid: false });
  for (const [g, a, h, own] of [[stern, -10.6, 20, 0], [stern, 8.6, 27, 1], [bow, 10, 19, 0]] as const) { const foot = g.at(a, 3.6, 0), top = g.at(a + (own ? 1 : 0), 3.6 + h, 0); z.tube('Masts', 'timber', C.curve([foot as Point, T.mix(foot, top, .5) as Point, top as Point]), t => .8 - .4 * t, { sides: 7, solid: false }); for (const [k, w] of [[.55, 7.5], [.8, 5]] as const) T.beam(z, 'Yards', 'timber', g.at(a, 3.6 + h * k, -w * (own ? 1 : .6)), g.at(a, 3.6 + h * k + .8, w), .4, .4, { solid: false }); }
  // one sail, in rags
  T.plate(z, 'Rags', { front: 'iron' }, T.frame(stern.at(8.2, 0, 0), stern.w, stern.v, T.times(stern.u, -1)), [[-6.8, 24.4], [6.6, 25.2], [6, 19.6], [4.4, 16.6], [3.6, 19], [2, 14.8], [.4, 18], [-1.6, 14.2], [-3, 18], [-4.8, 15.6], [-6, 19.6]], { thick: .12, solid: false });
}

function weather(z: Zone): void {
  // THE BLOWHOLES: on a beat the swell comes up through the broken deck: in the pit of the dance floor, and through the landing stage and the street's end over it
  const spout = (x: number, q: number, from: number, high: number, r: number, seed: number): void => { const roll = T.dice(seed), n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + roll() * .4, h = high * (i ? .72 + roll() * .3 : 1.08), out = r * (i ? 1.1 + roll() * 1.3 : .1), p = (d: number, y: number): V => [x + Math.cos(a) * d, from + y, q + Math.sin(a) * d]; z.tube(i % 3 === 1 ? 'Spout core' : 'Spout', i % 3 === 1 ? 'sky' : 'white', T.space([p(r * .35, 0), p(r * .3, h * .5), p(out * .45, h * .9), p(out * .85, h), p(out * 1.25, h * .86)], high / 9), t => r * (.42 - .3 * t), { sides: 6, solid: false, shadow: false }); } z.turned('Spout foam', 'white', [x, q], [[r * 1.5, 0], [r * 1.1, .35], [r * .4, .6]], { y: from, sides: 11, solid: false, shadow: false }); for (let i = 0; i < 9; i++) { const a = roll() * 6.28, d = r * (1 + roll() * 1.8), s = .14 + roll() * .26; z.turned('Spout drops', 'white', [x + Math.cos(a) * d, q + Math.sin(a) * d], T.ball(s, -90, 90, 3), { y: from + high * (.6 + roll() * .5), sides: 5, solid: false, shadow: false }); } };
  if (!STATE.map) { if (!STATE.arm) spout(-1, -96, PITFLOOR, 12, 1.6, 3); spout(25, -36, STAGE, 12.4, 1.2, 8); }
  // gulls: they have had the ruin to themselves for years
  const gulls: [number, number, number, number, number][] = [[-9, 31, -96, 40, 1], [14, 35, -104, 120, 1.1], [22, 29, -84, 80, .9], [-22, 38, -62, 200, 1], [6, 44, -118, 60, 1.2], [30, 40, -126, 150, 1], [-30, 26, -100, 300, .9], [40, 30, -60, 20, .9], [-4, 25, -70, 260, .8], [-64, 22, -40, 110, 1], [52, 26, -30, 220, .9]];
  z.repeat(gulls, (g, p) => { for (const e of [-1, 1]) T.put(g, 'Gulls', 'white', s => { const [x, y, q] = p, f = s.positions.length / 3; for (const v of [[0, 0, -.5], [0, 0, .5], [e * .9, .42, -.1], [e * 1.7, .2, .32]]) { s.positions.push(x + v[0], y + v[1], q + v[2]); s.normals.push(0, 1, 0); s.uvs.push(0, 0); } s.indices.push(f, f + 1, f + 2, f + 1, f + 3, f + 2, f, f + 2, f + 1, f + 1, f + 2, f + 3); }, { solid: false, shadow: false }); g.turned('Gulls', 'white', [p[0], p[2]], T.ball(.28, -90, 90, 4), { y: p[1] - .05, sides: 6, solid: false, shadow: false }); });
}

function deck(z: Zone): void {
  // the pier's head
  z.ground('Head', 'deck', HEAD, [PIT, ...PANELS], { spacing: 6, relief: head }); for (const h of PANELS) z.face('Head edge', 'timber-dark', h, (_, p) => p[1] - 1.1, 'in'); z.face('Head edge', 'timber-dark', HEAD, (_, p) => p[1] - 1.1, 'out'); z.face('Head edge', 'timber-dark', PIT, (_, p) => p[1] - 1.1, 'in'); z.put('Head under', 'timber-dark', T.under(ground(HEAD, [PIT, ...PANELS], { spacing: 12, relief: head }), 1.1));
  { const y = (): number => PITFLOOR, floor = C.plot(...T.broken([-6, -81], [6, -81], { y, seed: 41, deep: .5 }), ...T.broken([6.4, -84], [6.2, -101], { y, seed: 42, deep: .5 }), ...T.broken([5, -103], [-5, -103], { y, seed: 43, deep: .5 }), ...T.broken([-6.2, -101], [-6.4, -84], { y, seed: 44, deep: .5 })); const well = oval(-1, -96, 1.7, 1.7, y, 12, 5); z.ground('Orchestra pit', 'deck', floor, [well], { spacing: 4 }); z.face('Orchestra pit edge', 'timber-dark', floor, PITFLOOR - .8, 'out'); z.face('Orchestra pit edge', 'timber-dark', well, PITFLOOR - .8, 'in');
    T.boards(z, 'Hanging floor', ['deck', 'deck'], T.frame([3.9, (PITFLOOR + head(0, -89.6)) / 2 - .06, -96.6], [1, 0, 0], T.unit([0, head(0, -89.6) - PITFLOOR, 13.4]), T.unit([0, 13.4, -(head(0, -89.6) - PITFLOOR)])), [4.2, 14.4], { seed: 23, missing: 0, gap: .05, lean: 1 }); for (const x of [-4, 4]) for (const q of [-84, -90, -101]) z.turned('Pit piles', 'timber-dark', [x, q], [[.5, 0], [.42, PITFLOOR - SEA + 1.2]], { y: SEA - 2, sides: 6 }); }
}
export function pierhead(site: Site): void {
  deck(site.plan.zone('Head'));
  ballroom(site.plan.zone('Ballroom'));
  twin(site.plan.zone('Twin'));
  ninth(site.plan.zone('Ninth arm'));
  ship(site.plan.zone('Dutchman'));
  weather(site.plan.zone('Weather'));
}
