// The layout of Banana Bay (Grey Box): twenty-three short scenes round a bay, each built on the course's spine with
// kit.mjs. See docs/BANANA_BAY_GREYBOX.md for what each scene is for. `node tools/banana-bay-greybox/build.mjs`
// writes it to src/levels/banana-bay-greybox.json.
import { Kit, COLOR as C, G, r3 } from './kit.mjs';

export function buildLayout() {
const k = new Kit();
const SEA = -.4, WADE = .2, SAND = 1;
const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Sand that lies flat along the course and falls away into the water on the sides told. */
const beach = (s0, s1, { left = 16, right = 16, sea = 1, flat = 9, y = SAND, step = 4, nm = 'Beach' } = {}) => k.ground(s0, s1, -left, right, (s, lat) => {
  const h = typeof y === 'function' ? y(s) : y, out = sea * lat - flat;
  return sea && out > 0 ? Math.max(-1.6, h - out * .34) : h;
}, { cuts: 8, step, nm: `${nm}: sand` });
/** Water he can stand in: slow, never fatal. */
const wade = (s0, s1, l, r, nm) => k.ground(s0, s1, l, r, WADE, { color: C.shallow, cuts: 3, nm: `${nm}: shallows, safe to wade`, groundSpeedLimit: 5.5 });
/** The world axis a raft drifts on to go from side to side at `s` (movers know no other), and which way along it is right. */
const across = s => { const h = k.at(s).h * Math.PI / 180, x = Math.cos(h), z = -Math.sin(h); return Math.abs(x) > Math.abs(z) ? { axis: 'x', phase: x > 0 ? 0 : Math.PI } : { axis: 'z', phase: z > 0 ? 0 : Math.PI }; };
/** A log, rock or box across the whole way. */
const hurdle = (s, y, h, w, deep, nm, color = C.beam) => { k.box(s, 0, y, [w, h, deep], { color, nm, t: 'platform' }); k.hop(s - deep / 2 - .7, s + deep / 2 + 2.6, y, { over: true }); };
const mark = (s, y) => k.y(s, y);
/** A frame of posts and a beam: what a rope or a cargo hangs from. */
const gallows = (s, half, foot, top, nm) => { for (const x of [-half, half]) k.box(s, x, foot, [.5, top - foot, .5], { color: C.beam, nm: `${nm}: post` }); k.box(s, 0, top - .1, [half * 2 + .8, .5, .5], { color: C.beam, nm: `${nm}: beam` }); };

// ======================================================== ACT ONE · THE SHORE ==
// 1 · DRIFTWOOD COVE. Walled in; the first bend hides everything but the first log.
{
  k.section('cove', '01 Driftwood Cove');
  const [a, b] = k.go(30), [, d] = k.go(38, -58);
  beach(a - 12, d + 4, { left: 14, right: 14, sea: 0, nm: 'Cove' });
  k.cliff(a - 12, d + 6, -1, s => 8.5 + Math.sin(s / 7) * .8, 15, { nm: 'Cove: left wall' });
  k.cliff(a - 12, d - 4, 1, s => 8 + Math.sin(s / 5) * .7, s => 13 - Math.max(0, s - 40) * .06, { depth: 16, nm: 'Cove: right wall' });
  k.stack(a - 11, 0, 12, { w: 26, l: 8, nm: 'Cove: back wall' });
  mark(0, SAND); mark(d, SAND);
  k.add({ t: 'clock', p: k.p(a + 2, 3.6, SAND) });
  k.palm(a + 9, -6.2, SAND, 7); k.palm(a + 20, 6.4, SAND, 6); k.palm(b + 26, -7, SAND, 8);
  k.trail(a + 11, a + 19, SAND);
  k.crates(a + 17, 3.4, SAND, 2, 1); k.crates(a + 17, 3.4, SAND + G, 1, 1);
  hurdle(a + 24, SAND, .9, 15, 1.2, 'Cove: driftwood log');
  k.arc(a + 22.5, a + 26.5, SAND, SAND);
  k.enemy('grunt', b + 9, 0, SAND, { range: 3, speed: 2.2 }); k.run(b + 9, 0, { spin: true });
  k.crates(b + 18, -4.6, SAND, 2, 2);
  hurdle(b + 24, SAND, 1.3, 15, 2.6, 'Cove: fallen palm');
  k.crate(b + 24, 0, SAND + 1.3, 'multihit');
  k.trail(b + 28, b + 36, SAND);
  k.roof(d - 9, d + 1, SAND, { w: 13, h: 8.5, top: 5, nm: 'Cove: the arch' });
}
// 2 · FIRST PLANKS. A raised boardwalk over dry sand: missing a gap costs the line, never a life.
{
  k.section('planks', '02 First Planks');
  const [a] = k.go(44, 70), [c] = k.go(26), [e, f] = k.go(50, -66);
  beach(a, f + 2, { left: 14, right: 26, flat: 10, nm: 'Planks' });
  k.cliff(a + 6, c + 10, -1, s => 7.6 + Math.sin(s / 6) * .6, 14, { depth: 15, nm: 'Planks: inner bluff' });
  k.cliff(e - 6, f - 2, 1, 8.4, s => 10 + Math.min(8, (s - e) * .3), { depth: 18, nm: 'Planks: headland' });
  k.ramp(a, a + 6, SAND, 2.4, { nm: 'Planks: the ramp up' });
  mark(a, SAND); mark(a + 6, 2.4); k.trail(a + 1, a + 12, 1.8);
  const end = k.boards(a + 6, [[14, 2.6], [13, 2.8], [13, 3, { w: 6 }], [16, 3.2, { w: 6 }], [13, 3.4, { w: 5.4 }], [27.6, 0, { w: 6 }]], { y: 2.4, thick: 1.5, nm: 'Planks: deck' });
  k.enemy('grunt', a + 45, 0, 2.4, { range: 2.1, speed: 2.4 }); k.run(a + 45, 0, { spin: true });
  k.crates(a + 13, 2.2, 2.4, 2, 1); k.crate(a + 32, -2, 2.4, 'bouncy'); k.crate(a + 32, -2, 2.4 + 4.6, 'multihit');
  k.crates(a + 30, -5.6, SAND, 2, 2); k.crates(a + 56, 5.4, SAND, 3, 1); k.crate(a + 72, 5.6, SAND, 'life');
  k.enemy('turtle', a + 62, 0, 2.4, { range: 2, speed: 2.2 });
  k.crates(end - 12, -1.6, 2.4, 2, 2, (i, j) => j ? 'wood' : 'wood');
  k.checkpoint(end - 5, 1.6, 2.4, 'at the mouth of the Keyhole');
  k.palm(a + 20, 9, SAND, 7); k.palm(c + 16, 13, .4, 8); k.palm(e + 20, -8, SAND, 7); k.palm(e + 34, -10, SAND, 8);
  k.trail(end - 9, end - 1, 2.4); mark(end, 2.4);
}
// 3 · THE KEYHOLE. The first cave: a dog-leg, so its way out is only seen from the corner.
{
  k.section('keyhole', '03 The Keyhole');
  const [a] = k.go(16), [c, d] = k.go(36, 56);
  k.ground(a - 2, d + 4, -17, 17, SAND, { color: C.wet, nm: 'Keyhole: floor' });
  k.cliff(a - 3, d + 3, -1, s => 5.2 + Math.sin(s / 4) * .5, 19, { depth: 14, plumb: 12, nm: 'Keyhole: left wall' });
  k.cliff(a - 5, d + 2, 1, s => 5.4 + Math.sin(s / 5 + 1) * .5, 19, { depth: 13, plumb: 12, nm: 'Keyhole: right wall' });
  k.roof(a + 1, d - 2, SAND, { w: 11.4, h: 9, top: 9, nm: 'Keyhole: roof' });
  mark(a + 3, SAND); mark(d, SAND);
  k.box(a + 13, 0, SAND, [13, 1.4, 5], { color: C.rock2, nm: 'Keyhole: first ledge', t: 'platform' }); k.hop(a + 9.6, a + 13, SAND + 1.4, { over: true });
  k.trail(a + 11, a + 15, SAND + 1.4); k.run(a + 17);
  k.stack(c + 9, -3.4, 9.6, { w: 4.4, color: C.rock2, nm: 'Keyhole: pillar' }); k.stack(c + 18, 3.4, 9.6, { w: 4.4, color: C.rock2, nm: 'Keyhole: pillar' });
  k.run(c + 9, 1.8); k.run(c + 18, -1.8); k.trail(c + 6, c + 12, SAND, { lat: 1.9 }); k.trail(c + 15, c + 21, SAND, { lat: -1.9 });
  k.crate(c + 9, 4, SAND, 'wood'); k.crate(c + 10, 4, SAND, 'wood'); k.crates(c + 18.6, -4, SAND, 1, 3);
  k.enemy('grunt', c + 25, 0, SAND, { range: 2.8, speed: 2.6 }); k.run(c + 25, 0, { spin: true });
  k.add({ t: 'torch', p: k.p(a + 8, -4.4, SAND), rise: 2.2, w: 1 }); k.add({ t: 'torch', p: k.p(c + 14, 4.6, SAND), rise: 2.2, w: 1 });
  k.crates(d - 6, 3, SAND, 2, 1, 'tnt'); k.crates(d - 6, 3, SAND + G, 2, 1);
}
// 4 · TIDE POOLS. Stones over knee-deep water: falling in only slows him down.
{
  k.section('pools', '04 Tide Pools');
  const [a] = k.go(22), [c] = k.go(56, -80), [e, f] = k.go(28);
  wade(a - 2, f + 2, -15, 22, 'Pools');
  k.ground(a - 1, a + 5, -12, 14, (s) => mix(SAND, 0, (s - a) / 6), { nm: 'Pools: sand going in' });
  k.cliff(a + 14, f + 4, -1, s => 13 + Math.sin(s / 9) * 2, s => 12 + Math.sin(s / 17) * 4, { depth: 14, nm: 'Pools: back cliff' });
  k.stack(c + 26, 15, 17, { w: 17, l: 21, nm: 'Pools: the needle' }); k.stack(c + 4, 14, 9, { w: 9, nm: 'Pools: rock' }); k.stack(e + 12, 13, 12, { w: 13, l: 17, nm: 'Pools: rock' });
  // The beat: a stone every 7.4 m, swapping sides, with a broad one every fourth.
  let s = a + 6; const sides = [0, 1.6, -1.4, 0, 2, -1.6, 1.4, 0, -2, 1.2, 0, 0], tops = [1.1, 1.3, 1.6, 1.4, 1.6, 1.9, 1.7, 1.5, 1.8, 2, 1.7, 1.5];
  mark(a + 4, SAND);
  sides.forEach((lat, i) => {
    const broad = i % 4 === 3, len = broad ? 6.4 : 4.6, w = broad ? 7 : 4.8, gap = 2.8;
    k.stack(s + len / 2, lat, tops[i], { w, l: len, base: -1, color: i % 2 ? C.rock : C.rock2, sides: 8, nm: `Pools: stone ${i + 1}` });
    if (!i) k.hop(s - .2, s + 2, tops[0], { lat: 0 });
    const next = i + 1 < sides.length ? sides[i + 1] : 0, y1 = i + 1 < sides.length ? tops[i + 1] : 1.4;
    k.hop(s + len - .35, s + len + gap + 2.2, y1, { lat, lat1: next, over: true });
    k.arc(s + len, s + len + gap, tops[i], y1, lat, next);
    if (broad) { k.crates(s + 3.2, lat + 2, tops[i], 1, 2); }
    if (i === 3) k.enemy('hopper', s + 3, 0, tops[i], { range: 1.8, speed: 1.6 });
    if (i === 7) k.crate(s + 3.2, -2.1, tops[i], 'multihit');
    mark(s + len / 2, tops[i]); s += len + gap;
  });
  k.crates(c + 12, -7, WADE, 2, 1); k.crates(c + 40, 6.4, WADE, 2, 2); k.crate(e + 8, -6.6, WADE, 'bouncy'); k.crates(e + 8, -6.6, WADE + 5.4, 2, 1);
  k.pools = s;
}
// 5 · LIFEGUARD RUN. The boardwalk again with things standing on it: towers to go round, a parasol to bounce off.
{
  k.section('guard', '05 Lifeguard Run');
  const [a] = k.go(32, 36), [c] = k.go(42), [e, f] = k.go(38, -46);
  beach(a - 6, f + 3, { left: 18, right: 26, flat: 9, nm: 'Lifeguards' });
  k.cliff(a + 4, c + 16, -1, 8.8, s => 9 + Math.sin(s / 8) * 2, { depth: 15, nm: 'Lifeguards: inner dune cliff' });
  k.cliff(c + 34, f + 2, 1, 8.6, 14, { depth: 16, nm: 'Lifeguards: bluff on the bend' });
  k.checkpoint(a + 3, 2.4, SAND, 'on the lifeguards’ beach'); k.run(a + 3, 1.7, { spin: true });
  mark(a + 2, SAND); k.ramp(a + 7, a + 12, SAND, 2.4, { nm: 'Lifeguards: ramp up' }); mark(a + 12, 2.4);
  const y = 2.4, end = k.boards(a + 12, [[14, 3], [17, 3.4], [15, 4], [18, 3.6], [15, 0]], { y, w: 7.4, thick: 1.5, nm: 'Lifeguards: deck' });
  const tower = (s, lat, w = 3.2) => { k.box(s, lat, y, [w, 5.4, 3.2], { color: C.hut, nm: 'Lifeguards: tower' }); k.box(s, lat, y + 5.4, [w + .8, .4, 4.2], { color: C.roof, nm: 'Lifeguards: tower roof' }); };
  tower(a + 38, -2.3); k.route.splice(-4, 0, { section: 'guard', do: 'run', s: a + 38, lat: 2 });
  tower(c + 34.5, 2.3); k.run(c + 30, -2); k.run(c + 35.5, -2); k.crates(a + 22, -2.4, y, 2, 2);
  k.crates(c + 13, -2.4, y, 1, 3); k.crate(c + 13, 2.4, y, 'tnt'); k.crate(c + 13, 2.4 - G, y); k.crate(c + 15.6, 2.4, y, 'wood');
  k.enemy('grunt', c + 27, 0, y, { range: 2.6, speed: 3 });
  // Off to the side on the sand: a parasol that throws him up to the tower's roof line.
  k.add({ t: 'trampoline', p: k.p(c + 24, -7, SAND + .7), s: [4, .3, 4], bounce: 17, amp: 1.25, color: C.net, nm: 'Lifeguards: parasol to bounce on' });
  k.box(c + 24, -7, 0, [.5, SAND + .4, .5], { color: C.beam, nm: 'Lifeguards: parasol pole' });
  k.crates(c + 24, -7, 7.4, 2, 1); k.fruit(c + 24, -7, 5.4);
  k.box(end - 6, 1.6, y, [3, 1.15, 1.4], { color: C.hut, nm: 'Lifeguards: bench' });
  k.palm(a + 16, 11, .6, 8); k.palm(e + 12, -9, SAND, 7); k.palm(e + 25, -12, SAND, 8);
  mark(end, y); k.run(end - 1);
}
// 6 · THE GULLY. Up a dune, then down a half-pipe worn between two others. Skate it or run it.
{
  k.section('gully', '06 Dune Gully');
  const [a] = k.go(38), [c] = k.go(48, 60), [e] = k.go(50, -76), [g, h] = k.go(20);
  const crest = a + 33, top = 7.4, rise = 2.8, lip0 = 7.2, floor0 = lip0 - rise, floor1 = SAND + .1, pipeEnd = g + 2;
  const up = s => s < crest ? mix(SAND, top, ease((s - a) / 15) * .48 + ease((s - a - 17) / 14) * .52) : top;
  k.ground(a - 3, crest + 4, -16, 16, (s, x) => up(s) + Math.max(0, Math.abs(x) - 7) * .35, { cuts: 8, step: 3, nm: 'Gully: the dune up' });
  k.cliff(a, crest + 3, -1, 9.4, s => up(s) + 6, { depth: 10, base: -1, plumb: 14, color: '#d8c08c', nm: 'Gully: dune shoulder' }); k.cliff(a, crest + 3, 1, 9.4, s => up(s) + 5, { depth: 10, base: -1, plumb: 14, color: '#d8c08c', nm: 'Gully: dune shoulder' });
  mark(a, SAND); mark(a + 15, 4); mark(crest - 2, top);
  k.trail(a + 4, a + 28, 0, { n: 0 }); for (let s = a + 5; s < crest - 4; s += 3) k.fruit(s, Math.sin((s - a) / 4) * 2, up(s));
  k.crates(a + 17, -3.4, up(a + 17), 2, 1); k.enemy('turtle', a + 20, 0, up(a + 20), { range: 3, speed: 2 }); k.run(a + 20, 0, { spin: true });
  k.checkpoint(crest, 2.4, top, 'on the dune’s crest'); k.run(crest - 1, 1.6, { spin: true });
  const floor = s => mix(floor0, floor1, (s - crest - 12) / (pipeEnd - crest - 14));
  k.ramp(crest + 3.6, crest + 12, top, floor0, { w: 4.8, color: C.sand, nm: 'Gully: the drop in' });
  const from = crest + 12, o = k.p(from, 0, floor0), pts = [];
  for (let s = from; s <= pipeEnd + .01; s += 4) { const q = k.p(s, 0, floor(s)); pts.push([r3(q[0] - o[0]), r3(q[2] - o[2]), 0, r3(q[1] - o[1])]); }
  k.add({ t: 'vertramp', vkind: 'half', p: o, pts, w: 2.4, rise, arc: 86, arcSteps: 16, curve: 'corner', deck: 1.2, bank: 0, rails: true, hangLock: true, ...k.solid(C.pipe), nm: 'Gully: the half-pipe' });
  for (const side of [-1, 1]) {
    k.cliff(crest + 2, pipeEnd + 2, side, 6.5, s => floor(s) + rise + 5 + Math.sin(s / 6) * 1.2, { depth: 11, base: -1, plumb: 11, step: 5, color: '#d8c08c', nm: 'Gully: dune beside the pipe' });
  }
  k.ground(pipeEnd - 1, h + 3, -14, 16, SAND, { nm: 'Gully: the way out' });
  // Boxes and fruit weave from wall to wall, so the line that takes them is a carve.
  for (let s = from + 6, i = 0; s < pipeEnd - 6; s += 3.2, i++) k.fruit(s, Math.sin(i / 2.2) * 3.4, floor(s) + (1 - Math.cos(Math.asin(Math.min(1, Math.abs(Math.sin(i / 2.2)) * .72)))) * rise);
  for (const [d, lat] of [[18, -1.2], [36, 1.2], [54, 0], [70, -1.2]]) k.crates(from + d, lat, floor(from + d), 2, 1);
  k.crate(from + 45, -2.3, floor(from + 45), 'nitro'); k.crate(from + 62, 2.3, floor(from + 62), 'nitro');
  mark(from, floor0); mark(pipeEnd, floor1);
  k.run(crest + 9); k.move({ do: 'ride', s: pipeEnd + 6, lat: 0, avoid: [[from + 45, 1.2], [from + 62, -1.2]] });
  k.run(h);
}

// ========================================================= ACT TWO · THE CLIFF ==
// 7 · THE LADDERS. The beach ends at a wall. Three storeys, three ladders, each somewhere else across it.
{
  k.section('ladders', '07 The Ladders');
  const [a, b] = k.go(66), F = a + 20, up = 5.6, ys = [SAND, SAND + up, SAND + 2 * up, SAND + 3 * up], face = [F, F + 14, F + 29], lat = [3, -4, 2.6];
  k.ground(a - 2, F + 1, -14, 14, SAND, { nm: 'Ladders: the beach under the wall' });
  k.cliff(a + 2, b + 4, -1, 8, 30, { depth: 16, plumb: 26, nm: 'Ladders: left wall' }); k.cliff(a + 2, b - 6, 1, 8, 27, { depth: 16, plumb: 26, nm: 'Ladders: right wall' });
  mark(a, SAND); mark(F - .6, SAND);
  k.checkpoint(a + 6, -2.4, SAND, 'under the ladders'); k.run(a + 6, -1.6, { spin: true });
  k.crates(a + 12, 0, SAND, 3, 1);
  face.forEach((s, i) => {
    const end = i < 2 ? face[i + 1] + .2 : b + 1, y = ys[i + 1];
    k.deck(s, end, y, { w: 17, thick: y + 2, color: i % 2 ? C.rock2 : C.rock, grind: false, nm: `Ladders: storey ${i + 1}` });
    k.add({ t: i === 2 ? 'ropeladder' : 'ladder', p: k.p(s - .46, lat[i], y), len: up, yaw: k.yaw(s), ...(i === 2 ? { amp: .1, speed: 0 } : {}), nm: `Ladders: ${i === 2 ? 'rope ladder' : `ladder ${i + 1}`}` });
    k.move({ do: 'climb', s, lat: lat[i], y });
    for (let q = 1; q < 5; q += 1.3) k.add({ t: 'wumpa', p: k.p(s - .9, lat[i], ys[i] + q + .6) });
    mark(s + .6, y); mark(end - .7, y);
  });
  k.enemy('grunt', F + 6.5, 1, ys[1], { range: 4, speed: 3 }); k.crates(F + 4, -5.6, ys[1], 2, 2);
  k.crates(face[1] + 7, 5.4, ys[2], 2, 2, (i, j) => j ? 'wood' : 'tnt'); k.crate(face[1] + 5, -4, ys[2], 'bouncy'); k.crates(face[1] + 5, -4, ys[2] + 5.6, 2, 1);
  k.enemy('turtle', face[1] + 8, 0, ys[2], { range: 3.4, speed: 2.4 });
  k.TOP = ys[3];
}
const T = k.TOP;
// 8 · THE CATWALK. Planks bolted to the outside of the headland, always turning: the next bay is round the corner.
{
  k.section('catwalk', '08 Headland Catwalk');
  const [a] = k.go(12), [c] = k.go(26, 90), [e] = k.go(156, -160), [g, h] = k.go(14);
  // (the course comes out of the notch facing the sea, then runs round the outside of the rock, which is on its right)
  k.deck(a - .2, c + 5, T, { w: 12, thick: 9, color: C.rock, grind: false, nm: 'Catwalk: the notch' });
  k.cliff(a, e + 6, -1, s => s < c + 4 ? 7.4 : 6 + (s - c) * .6, s => 28 - Math.max(0, s - c - 4) * .7, { depth: 9, base: 4, plumb: 22, nm: 'Catwalk: outer wall of the notch' });
  k.cliff(e - 10, h + 3, 1, s => 2.7 + Math.max(0, 5 - Math.abs(s - e - 42)) * .0, s => 36 + Math.sin(s / 11) * 4, { depth: 26, plumb: 28, step: 5, rough: 1.4, nm: 'Catwalk: the headland' });
  mark(a, T); mark(c + 4, T); k.checkpoint(a + 7, -3, T, 'where the catwalk starts'); k.run(a + 7, -2.2, { spin: true });
  k.trail(c + 1, c + 12, T);
  const y = T, end = k.boards(c + 4.8, [[15, 3, { w: 6 }], [13, 3.2, { w: 5 }], [15, 3.4], [9, 0]], { y, w: 4.8, lat: 0, nm: 'Catwalk: planks' });
  // A shelf under the first gaps, with a ladder back up at the end of it: the first miss up here is forgiven.
  const s2 = c + 4.8 + 18, s3 = s2 + 16.2; // starts of planks 2 and 3
  k.deck(s2 - 8, s3 + .1, y - 5.6, { w: 7, lat: -.6, thick: 3, color: C.rock2, grind: false, nm: 'Catwalk: the shelf that catches him' });
  k.deck(s3, s3 + 3, y - .5, { w: 4.8, thick: 6, color: C.rock2, grind: false, nm: 'Catwalk: the ladder’s back' });
  k.add({ t: 'ladder', p: k.p(s3 - .46, 0, y), len: 5.6, yaw: k.yaw(s3), nm: 'Catwalk: the ladder back up' });
  k.SHELF = { s: s2 - 3, y: y - 5.6, up: s3 };
  k.crates(s2 - 2, -2.4, y - 5.6, 2, 1); k.crate(s2 - 4, -2.4, y - 5.6, 'life');
  k.enemy('spiker', s3 + 9, 0, y, { range: 1.4, speed: 2 }); k.run(s3 + 9, 0, { spin: true });
  k.crates(c + 13, 2, y, 1, 2);
  // Loose boards: three that go when stood on.
  let s = end;
  for (let i = 0; i < 3; i++) {
    const p = k.p(s + 1.6 + 2, 0, y), len = 4; k.add({ t: 'crumble', p, s: [4.2, .4, len], yaw: k.yaw(s + 3.6), shake: 1.1, ...k.solid(C.warn), nm: `Catwalk: loose board ${i + 1}` });
    k.hop(s, s + 1.6 + 1.8, y); k.fruit(s + 3.6, 0, y); s += 5.6;
  }
  k.hop(s, s + 3.4, y); s += 1.6; const firm = s;
  k.deck(s, s + 13, y, { w: 5.4, nm: 'Catwalk: firm again', color: C.deck2 });
  k.checkpoint(s + 5, -1.6, y, 'past the loose boards'); k.run(s + 5, -.8, { spin: true });
  // Through the buttress: a doorway in the rock, and a cargo net full of stone swinging across the far side of it.
  const bt = s + 9; s += 13;
  k.cliff(bt, bt + 9, -1, 3, 30, { depth: 7, base: 6, plumb: 20, step: 4, nm: 'Catwalk: the buttress' }); k.roof(bt, bt + 9, y, { w: 6, h: 7, top: 6, step: 4, nm: 'Catwalk: the buttress door' });
  k.hop(s, s + 3.2 + 2.4, y); k.arc(s, s + 3.2, y, y); s += 3.2;
  const ball = s + 11; k.deck(s, s + 22, y, { w: 5, nm: 'Catwalk: under the swinging stone', color: C.deck });
  k.add({ t: 'pendulum', p: k.p(ball, 0, y + 8.2), len: 7.2, amp: .95, speed: 1.35, phase: 0, yaw: k.yaw(ball), nm: 'Catwalk: the swinging stone' });
  k.move({ do: 'pendulum', s: ball, lat: 0 }); k.trail(ball - 4, ball + 4, y); s += 22;
  // The last stretch has a rail along its outer edge: grind over both gaps, or jump them.
  const r0 = s - 7, r1 = s + 32, o = k.p(r0, -2.1, y + .75), pts = [];
  for (let q = r0; q <= r1 + .01; q += 3) { const v = k.p(q, -2.1, 0); pts.push([r3(v[0] - o[0]), r3(v[2] - o[2])]); }
  k.add({ t: 'rail', p: o, pts, color: C.net, nm: 'Catwalk: the outside rail' });
  for (let q = r0 + 3; q < r1; q += 3) k.fruit(q, -2.1, y + .8);
  k.hop(s, s + 3.6 + 2.4, y); s += 3.6; k.deck(s, s + 11, y, { w: 5, color: C.deck2, nm: 'Catwalk: between the last gaps' }); k.crates(s + 6, 1.6, y, 2, 1); k.run(s + 6, -.4); s += 11;
  k.hop(s, s + 3.8 + 2.4, y); s += 3.8;
  k.deck(s, h + .5, y, { w: 6, color: C.deck, nm: 'Catwalk: the way in' }); mark(h, y); k.trail(s + 2, h - 2, y);
}
// 9 · THE HOLLOW. Round the inside of a cove, behind two falls: he hears the next lift before he sees it.
{
  k.section('hollow', '09 Waterfall Hollow');
  const [a, b] = k.go(74, 108), y = T;
  k.cliff(a - 4, b + 4, 1, 3.4, s => 33 + Math.sin(s / 9) * 4, { depth: 20, plumb: 30, base: -2, step: 5, nm: 'Hollow: the wall behind the falls' });
  mark(a, y);
  const fall = (s, w = 7) => k.sweep(s, s + .4, () => [[4, -1], [4, 32], [-w / 2, 31], [-w / 2, -1]], { step: 1, color: '#cdeef2', opacity: .55, solid: false, doubleSided: true, castShadow: false, nm: 'Hollow: a waterfall he runs through' });
  let s = a; k.deck(s, s + 12, y, { w: 6, nm: 'Hollow: landing' }); k.checkpoint(s + 4, 1.8, y, 'before the lifts'); k.run(s + 4, 1, { spin: true }); s += 12;
  fall(a + 9);
  // Two lifts: the first goes up as the second comes down.
  const lift = (at, lo, hi, phase, nm) => { k.add({ t: 'mover', p: k.p(at + 2.2, 0, (lo + hi) / 2), s: [5, .6, 4.4], axis: 'y', amp: (hi - lo) / 2, speed: .9, phase, yaw: k.yaw(at + 2.2), ...k.solid(C.raft), nm }); };
  lift(s + 1.4, y - .4, y + 2.8, 0, 'Hollow: lift 1'); k.move({ do: 'mover', s, to: s + 3.6, nm: 'Hollow: lift 1', at: y, near: .9 }); k.fruit(s + 3.6, 0, y + 1.4); s += 1.4 + 4.4;
  lift(s + 1.8, y + 1.2, y + 4.4, Math.PI, 'Hollow: lift 2'); k.move({ do: 'mover', s, to: s + 4, nm: 'Hollow: lift 2', from: 'Hollow: lift 1', near: 1.2 }); k.fruit(s + 4, 0, y + 3); s += 1.8 + 4.4;
  const y1 = y + 3.4; mark(s, y1 - .4); k.move({ do: 'off', s, to: s + 1.8 + 2, y: y1, from: 'Hollow: lift 2' }); s += 1.8;
  k.deck(s, s + 15, y1, { w: 6, color: C.deck2, nm: 'Hollow: the high shelf' }); k.enemy('grunt', s + 9, 0, y1, { range: 2, speed: 2.8 }); k.crates(s + 6, -2, y1, 1, 2); k.run(s + 9, 0, { spin: true }); fall(s + 12, 6.4); s += 15;
  k.hop(s, s + 4 + 2.2, y1); k.arc(s, s + 4, y1, y1); s += 4;
  k.deck(s, b + .5, y1, { w: 6, nm: 'Hollow: the way out' }); mark(s, y1); mark(b, y1); k.crates(s + 7, 2, y1, 1, 3); k.H = y1;
}
// 10 · THE GORGE. Rope over, a rock to breathe on, then two ropes in a row.
{
  k.section('gorge', '10 Rope Gorge');
  const y = k.H, [a] = k.go(18, -24), [c, d] = k.go(62);
  k.cliff(a - 2, d + 4, 1, s => s < c ? 5 : 8.6, 40, { depth: 18, plumb: 32, base: -2, nm: 'Gorge: right wall' }); k.cliff(a + 6, d + 4, -1, 8.6, 38, { depth: 18, plumb: 32, base: -2, nm: 'Gorge: left wall' });
  k.deck(a - .2, c + 4, y, { w: 9, thick: 6, color: C.rock, grind: false, nm: 'Gorge: the brink' }); mark(a, y); mark(d, y);
  k.checkpoint(a + 10, 2.6, y, 'at the brink of the gorge'); k.run(a + 10, 1.8, { spin: true });
  const rope = (s, nm, phase = 0) => { k.add({ t: 'ropeswing', p: k.p(s, 0, y + 8), len: 6, amp: .6, speed: 0, phase, yaw: k.yaw(s, 90), nm }); k.box(s, 0, y + 8, [18, .5, .5], { color: C.beam, nm: `${nm}: spar` }); };
  let s = c + 4; rope(s + 5, 'Gorge: rope 1'); k.move({ do: 'rope', s, i: 0, land: s + 13.4, y }); k.arc(s + 6, s + 12, y + 1, y, 0, 0, 1.5);
  s += 12; k.stack(s + 4, 0, y, { w: 9, l: 8.4, base: -2, color: C.rock2, nm: 'Gorge: the rock between' }); k.crates(s + 4, 2.6, y, 2, 1); k.crate(s + 4, -2.8, y, 'multihit'); k.crate(s + 3, -2.8, y);
  s += 7.8; rope(s + 5, 'Gorge: rope 2'); rope(s + 14.3, 'Gorge: rope 3', Math.PI);
  k.move({ do: 'rope', s, i: 1, then: 2, land: s + 22.6, y }); k.fruit(s + 9.6, 0, y + 2.4); k.arc(s + 15.5, s + 21, y + 1, y, 0, 0, 1.5); s += 21;
  k.deck(s, d + .5, y, { w: 16, thick: 6, color: C.rock, grind: false, nm: 'Gorge: the far side' });
}
// 11 · SMUGGLERS' CAVE. Down through the headland: ledges, stores to blow up, two ferries over a shaft.
{
  k.section('cave', '11 Smugglers’ Cave');
  const y = k.H, [a] = k.go(22), [c] = k.go(42, -90), [e] = k.go(36), [g, h] = k.go(32, 62);
  const y1 = y - 2.2, y2 = y - 4.6, wide = s => 6.2 + (s > e - 6 && s < g + 4 ? 2.4 : 0);
  k.cliff(a - 1, h + 3, -1, wide, 38, { depth: 16, plumb: 36, base: -2, nm: 'Cave: left wall' }); k.cliff(a - 1, h + 3, 1, s => wide(s) + .2, 38, { depth: 16, plumb: 36, base: -2, nm: 'Cave: right wall' });
  k.roof(a + 2, h + 1, s => s < c + 4 ? y : s < e - 4 ? y - 1 : y - 3, { w: 13, h: 9, top: 8, nm: 'Cave: roof' });
  mark(a, y); k.deck(a - .2, c + 6, y, { w: 13, thick: 4, color: C.rock2, grind: false, nm: 'Cave: the mouth' });
  k.checkpoint(a + 6, -3, y, 'inside the cave mouth'); k.run(a + 6, -2.2, { spin: true });
  k.stack(a + 14, 2.8, y + 8.6, { w: 5, base: y - 1, color: C.rock, nm: 'Cave: pillar' }); k.run(a + 14, -2); k.trail(a + 10, a + 18, y, { lat: -2 });
  k.stack(c + 3, -4.4, y + 8.6, { w: 4.6, base: y - 1, color: C.rock, nm: 'Cave: pillar' }); k.run(c + 3, 1.8);
  mark(c + 6, y); k.deck(c + 6, c + 26, y1, { w: 13, thick: 4, color: C.rock, grind: false, nm: 'Cave: the store' }); mark(c + 8, y1);
  k.crates(c + 15, -2.6, y1, 3, 2, (i, j) => i === 1 && j === 0 ? 'tnt' : 'wood'); k.crates(c + 18, 4.2, y1, 2, 2); mark(c + 25.8, y1);
  k.enemy('grunt', c + 22, 0, y1, { range: 3, speed: 3 }); k.run(c + 13, 1.4); k.run(c + 22, -.6, { spin: true });
  k.hop(c + 26, c + 26 + 3.4 + 2.6, y2); k.arc(c + 26, c + 29.4, y1, y2);
  k.deck(c + 29.4, e + 7, y2, { w: 16, thick: 4, color: C.rock2, grind: false, nm: 'Cave: the ferry landing' }); mark(c + 30, y2);
  k.checkpoint(e + .5, 3, y2, 'before the ferries'); k.run(e + .5, 2.2, { spin: true });
  // Two ferries that cross in the middle: step from one to the other as they pass.
  const s = e + 7, ferry = (at, nm, phase) => k.add({ t: 'mover', p: k.p(at, 0, y2), s: [5.6, .6, 4.8], axis: across(at).axis, amp: 2.6, speed: .8, phase: across(at).phase + phase, yaw: k.yaw(at), ...k.solid(C.raft), nm });
  ferry(s + 4.1, 'Cave: ferry 1', 0); ferry(s + 11.2, 'Cave: ferry 2', Math.PI);
  k.move({ do: 'mover', s, to: s + 4.1, nm: 'Cave: ferry 1' }); k.move({ do: 'mover', s: s + 6.4, to: s + 11.2, nm: 'Cave: ferry 2', from: 'Cave: ferry 1' }); k.move({ do: 'off', s: s + 13.5, to: s + 17.6, y: y2, from: 'Cave: ferry 2' });
  k.fruit(s + 4.1, 0, y2 + .4); k.fruit(s + 7.6, 0, y2 + 1.4); k.fruit(s + 11.2, 0, y2 + .4);
  k.deck(s + 15.4, h + .5, y2, { w: 16, thick: 4, color: C.rock, grind: false, nm: 'Cave: the far landing' }); mark(h, y2);
  k.enemy('spinner', g + 6, 0, y2, { range: .1, speed: .2 }); k.move({ do: 'spinner', s: g + 6, lat: 3 }); k.trail(g + 2, g + 10, y2, { lat: 3 });
  k.add({ t: 'bonusplatform', p: k.p(g + 13, 5, y2), to: k.p(g + 17, 1, y2 + .1), nm: 'Cave: the way to the bonus room' });
  k.crates(g + 14, -4, y2, 2, 2); k.crates(g + 23, -3.6, y2, 3, 1, i => i === 1 ? 'nitro' : 'wood');
  for (const [q, x] of [[a + 9, 5.2], [c + 10, -5.2], [e - 3, 7.6], [g + 10, -7.4]]) k.add({ t: 'torch', p: k.p(q, x, q < c + 6 ? y : q < c + 27 ? y1 : y2), rise: 2.2, w: 1.1 });
  k.V = y2;
}
// 12 · THE FLUME. The second ride: a long half-pipe winding down out of the dark and into daylight.
{
  k.section('flume', '12 The Flume');
  const y = k.V, [a] = k.go(22), [c, d] = k.go(136, -164), [e, f] = k.go(26);
  const rise = 3.2, from = a + 22, fl0 = y - 3, fl1 = 5, end = e + 4, floor = s => mix(fl0, fl1, (s - from) / (end - from));
  k.deck(a - .2, a + 12.2, y, { w: 13, thick: 4, color: C.rock2, grind: false, nm: 'Flume: the top' }); mark(a, y); mark(a + 11, y);
  k.checkpoint(a + 5, -2.6, y, 'at the top of the flume'); k.run(a + 5, -1.8, { spin: true });
  k.ramp(a + 12, from, y, fl0, { w: 5.2, color: C.pipe2, nm: 'Flume: the drop in' });
  for (const side of [-1, 1]) k.cliff(a - 2, c + 64, side, s => s < from ? 6.6 : 7.2, s => mix(y + 16, 24, (s - a) / 86), { depth: 15, base: -2, plumb: 34, step: 5, nm: 'Flume: tunnel wall' });
  k.roof(a - 1, c + 62, s => s < from ? y : floor(s) + 1, { w: 14, h: 9, top: 7, nm: 'Flume: tunnel roof' });
  const o = k.p(from, 0, fl0), pts = [];
  for (let s = from; s <= end + .01; s += 4) { const q = k.p(s, 0, floor(s)); pts.push([r3(q[0] - o[0]), r3(q[2] - o[2]), 0, r3(q[1] - o[1])]); }
  k.add({ t: 'vertramp', vkind: 'half', p: o, pts, w: 2.6, rise, arc: 86, arcSteps: 16, curve: 'corner', deck: 1.4, bank: 0, rails: true, hangLock: true, ...k.solid(C.pipe2), nm: 'Flume: the half-pipe' });
  k.cliff(c + 64, d + 2, 1, 7.4, s => floor(s) + 13, { depth: 17, plumb: 14, nm: 'Flume: the hill inside the bend' });
  for (let s = c + 70; s < end; s += 9) for (const x of [-3.2, 3.2]) k.box(s, x, -2, [.7, floor(s) + 1.2, .7], { color: C.beam, nm: 'Flume: trestle' });
  for (let s = from + 8, i = 0; s < end - 8; s += 3.4, i++) { const q = Math.sin(i / 2.6); k.fruit(s, q * 4, floor(s) + (1 - Math.sqrt(1 - Math.min(.9, Math.abs(q) * .8) ** 2)) * rise); }
  for (const [q, x] of [[20, 1.2], [44, -1.2], [66, 0], [92, 1.3], [112, -1.3]]) k.crates(from + q, x, floor(from + q), 2, 1);
  k.crate(from + 32, 2.4, floor(from + 32), 'nitro'); k.crate(from + 56, -2.4, floor(from + 56), 'nitro'); k.crate(from + 80, 2.4, floor(from + 80), 'nitro'); k.crate(from + 102, 2.4, floor(from + 102), 'nitro');
  mark(from, fl0); mark(end, fl1);
  // Out of the end he flies on over a strip of water onto a long pontoon: from a run it is a plain jump.
  k.run(a + 16); k.move({ do: 'ride', s: end - 1, lat: 0, avoid: [[from + 32, -1.2], [from + 56, 1.2], [from + 80, -1.2], [from + 102, -1.2]] });
  k.hop(end, end + 3.4 + 3, 3.2, { board: true }); k.arc(end, end + 4, fl1, 3.4);
  k.deck(end + 3.4, f + .2, 3.2, { w: 9, thick: 1, nm: 'Flume: the pontoon' }); mark(end + 4, 3.2); mark(f, 3.2);
}

// ======================================================== ACT THREE · THE LAGOON ==
// 13 · STILT VILLAGE. Square corners between houses on posts: every turn is a door.
{
  k.section('village', '13 Stilt Village');
  let y = 3.2;
  const [a] = k.go(30, 18), [c] = k.go(14, 84), [e] = k.go(34), [g] = k.go(14, -90), [i] = k.go(32), [l] = k.go(14, -86), [n] = k.go(38), [q] = k.go(14, 88), [u, v] = k.go(32);
  const house = (s, lat, w, len, h = 6, up = 0) => { k.box(s, lat, y - .8 + up, [w, h, len], { nm: 'Village: house' }); k.box(s, lat, y - .8 + up + h, [w + 1.4, .5, len + 1.4], { color: C.roof, nm: 'Village: roof' }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(s + z * (len / 2 - .6), lat + x * (w / 2 - .6), -2, [.5, y + 1.4 + up, .5], { color: C.beam, nm: 'Village: post' }); };
  mark(a, y);
  let s = a; k.deck(s, s + 11, y, { w: 7, nm: 'Village: jetty' }); k.checkpoint(s + 7, 2.2, y, 'at the village jetty'); k.run(s + 7, 1.4, { spin: true }); s += 11;
  k.hop(s, s + 3.2 + 2.4, y); k.arc(s, s + 3.2, y, y); s += 3.2; k.deck(s, c + 7, y, { w: 6, color: C.deck2, nm: 'Village: first corner' }); k.crates(c - 5, -2, y, 2, 1); k.enemy('grunt', c - 1, 0, y, { range: 2, speed: 2.6 }); k.run(c - 1, 0, { spin: true });
  house(c + 7, 9, 9, 10, 8); house(a + 20, -8, 8, 9, 6); house(c + 13, -9, 7, 7, 7);
  // the first street: a gap, a raft drifting across, another gap
  s = c + 7; k.deck(s, e + 7, y, { w: 6, nm: 'Village: first street' }); s = e + 7; house(e + 9, 7.6, 7, 9, 7); house(e + 23, -7.8, 7, 12, 6);
  k.add({ t: 'mover', p: k.p(s + 5, 0, y), s: [5.4, .6, 5.4], axis: across(s + 5).axis, amp: 2.8, speed: .85, phase: 0, yaw: k.yaw(s + 5), ...k.solid(C.raft), nm: 'Village: raft 1' }); k.move({ do: 'mover', s, to: s + 5, nm: 'Village: raft 1' }); k.move({ do: 'off', s: s + 7.7, to: s + 12, y, from: 'Village: raft 1' }); k.fruit(s + 5, 0, y + .5); s += 10;
  k.deck(s, g + 5, y, { w: 6, color: C.deck2, nm: 'Village: second corner' }); k.crates(s + 5, 2, y, 1, 3); k.crates(s + 9, -2, y, 2, 1);
  house(g + 6, -9.4, 9, 10, 8); house(g + 12, 9, 7, 7, 6);
  // the second street: a net throws him up to a roof walk, or he stays below
  s = g + 5; k.deck(s, i + 9, y, { w: 6, nm: 'Village: second street' }); s = i + 9; k.checkpoint(i + 3, -2, y, 'on the second street'); k.run(i + 3, -1.2, { spin: true });
  k.hop(s, s + 3.6 + 2.4, y, { lat: 0 }); k.arc(s, s + 3.6, y, y);
  k.add({ t: 'trampoline', p: k.p(i + 7, 5, y - .1), s: [3.6, .3, 3.6], bounce: 19, amp: 1.25, color: C.net, nm: 'Village: awning to bounce on' }); k.box(i + 7, 5, -2, [.5, y + 1.6, .5], { color: C.beam, nm: 'Village: awning post' });
  k.box(i + 20, 6.6, y + 4.2, [5, .5, 20], { t: 'platform', color: C.roof, nm: 'Village: the roof walk', edgeGrinding: true }); house(i + 20, 8.4, 6, 16, 4.6); k.crates(i + 15, 6.4, y + 4.7, 2, 2); k.crate(i + 21, 6.4, y + 4.7, 'life'); k.crates(i + 27, 6.4, y + 4.7, 2, 1);
  house(i + 17, -8, 7, 12, 7);
  s += 3.6; k.deck(s, l + 6, y, { w: 6, color: C.deck2, nm: 'Village: third corner' }); k.enemy('turtle', s + 9, 0, y, { range: 1.8, speed: 2.4 }); k.run(s + 9, 0, { spin: true }); k.crate(s + 14, 1.8, y, 'multihit');
  house(l + 7, 9, 10, 9, 8); house(l + 13, -9, 7, 7, 6);
  // the third street: planks between moored boats, each lower or higher than the last
  s = l + 6; k.deck(s, n + 5, y, { w: 6, nm: 'Village: third street' }); s = n + 5;
  const boats = [[5.4, 3.4, .5, 1.4], [5.4, 3.6, 1.2, -1.4], [5.4, 3.6, .4, 0]]; let top = y; let at = 0;
  for (const [len, gap, dy, lat] of boats) { const ny = y + dy; k.hop(s, s + gap + 2.4, ny, { lat: at, lat1: lat }); k.arc(s, s + gap, top, ny, at, lat); s += gap; k.box(s + len / 2, lat, SEA - 1, [4.8, ny - SEA + 1, len], { t: 'platform', color: C.hull, nm: 'Village: moored boat' }); s += len; top = ny; at = lat; }
  k.hop(s, s + 3.4 + 2.4, y, { lat: at, lat1: 0 }); s += 3.4; house(n + 12, 8.6, 7, 11, 7); house(n + 26, -8.8, 7, 12, 6);
  k.deck(s, u + 6, y, { w: 6, color: C.deck2, nm: 'Village: last corner' }); house(q + 7, -9.4, 9, 10, 9); house(q + 13, 9, 7, 7, 6); k.crates(q + 3, 1.8, y, 2, 2);
  s = u + 6; k.hop(s, s + 3.8 + 2.4, y); k.arc(s, s + 3.8, y, y); s += 3.8; k.deck(s, v + .2, y, { w: 7, nm: 'Village: the last jetty' }); k.enemy('turtle', s + 9, 0, y, { range: 2.4, speed: 2.4 }); k.run(s + 9, 0, { spin: true }); k.trail(s + 12, v - 2, y); house(u + 20, 8.6, 6, 9, 6);
  mark(v, y); k.J = y;
}
// 14 · RAFTS AND REEF. Open water, but the way swings round two tall rocks: only ever two rafts ahead.
{
  k.section('rafts', '14 Rafts and Reef');
  let y = k.J; const [a] = k.go(46, 48), [c, d] = k.go(72, -76), h1 = k.at(k.S).h, square = Math.round(h1 / 90) * 90 - h1; const [e, f] = k.go(24, square);
  k.stack(a + 34, -15, 20, { w: 17, l: 21, nm: 'Reef: first rock' }); k.stack(c + 34, 16, 24, { w: 20, l: 24, nm: 'Reef: second rock' }); k.stack(c + 70, -13, 13, { w: 11, nm: 'Reef: third rock' });
  let s = a; k.deck(s, s + 9, y, { w: 7, nm: 'Rafts: the end of the jetty' }); k.checkpoint(s + 4, -2.2, y, 'at the end of the jetty'); k.run(s + 4, -1.4, { spin: true }); s += 9; mark(a, y);
  const raft = (i, lat, amp, phase, dy = 0) => { const at = s + 2.8 + 2.6, nm = `Rafts: raft ${i}`; k.add({ t: 'mover', p: k.p(at, lat, 2 + dy), s: [5.2, .7, 5.2], axis: across(at).axis, amp, speed: .8, phase, yaw: k.yaw(at), ...k.solid(C.raft), nm }); k.move({ do: 'mover', s, to: at, nm, ...(i > 1 ? { from: `Rafts: raft ${i - 1}` } : {}) }); k.fruit(at, lat, 2.4 + dy); s = at + 2.6; mark(s, 2 + dy); };
  raft(1, 0, 1.8, 0); raft(2, 0, 2.2, 1.6, .3);
  k.move({ do: 'off', s, to: s + 2.8 + 3, y: 2.6, from: 'Rafts: raft 2' }); s += 2.8;
  k.stack(s + 5, 0, 2.6, { w: 11, l: 11, base: -2, color: C.rock, nm: 'Reef: the bar' }); k.crates(s + 5, -3, 2.6, 2, 2); k.enemy('turtle', s + 6, 0, 2.6, { range: 2.4, speed: 2.2 }); k.crate(s + 6, 3.4, 2.6, 'bouncy'); k.crate(s + 6, 3.4, 8.2, 'multihit'); s += 10;
  // four stones in a zigzag round the second rock, the last two sinking under him
  const stones = [[-1.6, 2.4], [1.4, 2.8], [-1.2, 3.1]];
  let at = 0; for (const [lat, ny] of stones) { k.hop(s - .3, s + 3 + 2.2, ny, { lat: at, lat1: lat, over: true }); k.arc(s, s + 3, 2.6, ny, at, lat); s += 3; k.stack(s + 2.4, lat, ny, { w: 5, l: 4.8, base: -2, color: C.rock2, sides: 8, nm: 'Reef: stone' }); s += 4.8; at = lat; }
  for (let i = 0; i < 2; i++) { k.hop(s - (i ? 0 : .3), s + 2.2 + 2, 3.1, { lat: at, lat1: 0 }); s += 2.2; k.add({ t: 'crumble', p: k.p(s + 2.1, 0, 3.1), s: [4.4, .5, 4.2], yaw: k.yaw(s + 2.1), shake: 1.1, ...k.solid(C.warn), nm: 'Reef: float that sinks' }); k.fruit(s + 2.1, 0, 3.1); s += 4.2; at = 0; }
  k.hop(s, s + 2.6 + 2.4, 3.4); s += 2.6; y = 3.4; k.crates(s + 7, 2.4, y, 2, 2);
  // Salvage pontoons: three of them, with what came out of the wreck lying across the middle one.
  { const n0 = s, cut = (f - s - 7.4) / 3; for (let i = 0; i < 3; i++) { const from = n0 + i * (cut + 3.7), to = i === 2 ? f + .3 : from + cut; k.deck(from, to, y, { w: i === 1 ? 6 : 7.4, thick: 1, color: i % 2 ? C.deck2 : C.deck, nm: `Rafts: salvage pontoon ${i + 1}` }); if (i < 2) { k.hop(to, to + 3.7 + 2.4, y); k.arc(to, to + 3.7, y, y); } }
    const m = n0 + cut + 3.7 + cut * .6; hurdle(m, y, 1, 6.6, 1, 'Rafts: a spar out of the wreck'); k.stack(n0 + cut * 1.4, 12.5, 11, { w: 10, l: 14, nm: 'Reef: a rock by the pontoons' }); k.enemy('grunt', n0 + 2 * cut + 7.4 + 7, 0, y, { range: 2.4, speed: 2.8 }); k.crates(n0 + cut + 8, -1.8, y, 1, 2); k.crates(f - 6, 2.6, y, 2, 1); } mark(s, y); mark(f, y); k.J = y; k.pontoon = s;
}
// 15 · THE WRECK. One drop-in across its split bow, through the hold, up the hatch and along the deck.
{
  k.section('wreck', '15 The Wreck');
  const y = k.J, [a] = k.go(38), [c, d] = k.go(82);
  // the one crossing pipe of the course: in at the near lip, out over the far one, and the hull is in front of him
  const lip = a + 8, rise = 3.5, half = 2, out = lip + rise * 2 + half * 2, yaw = Math.round(k.at(a + 10).h / 90) * 90;
  k.deck(a - .2, lip - 3.95, y, { w: 8, thick: 1, nm: 'Wreck: the run up' }); k.checkpoint(a + 1.5, -2.6, y, 'before the split bow'); k.run(a + 1.5, -1.8, { spin: true });
  k.deck(lip - 4, out + 4, y - rise - .06, { w: 10, thick: 2, color: C.hull, grind: false, nm: 'Wreck: footing of the bow' });
  k.add({ t: 'vertramp', vkind: 'half', sideOn: true, p: k.p(lip + rise + half, 0, y - rise), len: 10, yaw: yaw + 90, w: half, rise, deck: 4, ...k.solid(C.pipe), nm: 'Wreck: the split bow' });
  k.move({ do: 'pipe', lip, out }); k.arc(out - 1.5, out + 2.5, y + 1.6, y + .6, 0, 0, 1.4, 4); k.crates(lip + rise + half, 0, y - rise, 2, 1);
  mark(a, y); mark(d, y); k.LIP = out;
  // the hold
  const s0 = out + 4, hold = 34, s1 = s0 + hold, W = 5.4, H = 7.4, deckY = y + H + .5;
  k.deck(s0 - .05, s0 + 10, y, { w: 11, thick: 1, color: C.hull, grind: false, nm: 'Wreck: hold floor' });
  k.hop(s0 + 10, s0 + 10 + 2.8 + 2.4, y); k.arc(s0 + 10, s0 + 12.8, y, y); k.deck(s0 + 12.8, s1 + 6, y, { w: 11, thick: 1, color: C.hull, grind: false, nm: 'Wreck: hold floor, past the hole' });
  for (const side of [-1, 1]) { k.box((s0 + s1 + 6) / 2 + 1, side * (W + .4), -2, [.8, deckY + 2, hold + 4], { color: C.hull, nm: 'Wreck: hull side' }); k.box((s1 + 6 + d - 16) / 2, side * (W + .4), -2, [.8, deckY + 3.1, d - 16 - s1 - 6], { color: C.hull, nm: 'Wreck: bulwark' }); }
  for (let q = s0 + 3; q < s1; q += 7) { k.box(q, 0, y + 6.3, [W * 2, .9, .7], { color: C.beam, nm: 'Wreck: rib' }); for (const x of [-1, 1]) k.box(q, x * (W - .25), y, [.5, 6.4, .7], { color: C.beam, nm: 'Wreck: rib' }); }
  k.deck(s0 + 2, s1 - 3.4, deckY, { w: 11.6, thick: .6, color: C.deck, nm: 'Wreck: after deck' });
  k.crates(s0 + 17, 3, y, 2, 2, (i, j) => i === 0 && j === 0 ? 'tnt' : 'wood'); k.crates(s0 + 22, -3, y, 3, 2); k.enemy('charger', s0 + 24, 0, y, { across: true, range: 2.6, speed: 2.4 }); k.run(s0 + 17, -1); k.run(s0 + 20, 1.6); k.run(s0 + 24, 1.4, { spin: true });
  k.add({ t: 'torch', p: k.p(s0 + 15, -4.6, y), rise: 2, w: 1 }); k.add({ t: 'torch', p: k.p(s0 + 28, 4.6, y), rise: 2, w: 1 });
  // up the hatch: a ladder on the bulkhead
  const bulk = s1; k.box(bulk + 3.2, 0, y - .5, [10.8, H + 1, 6.4], { t: 'platform', color: C.hull, nm: 'Wreck: bulkhead' });
  k.add({ t: 'ladder', p: k.p(bulk - .46, 0, deckY), len: r3(H + .5), yaw: k.yaw(bulk), nm: 'Wreck: ladder up the hatch' }); k.move({ do: 'climb', s: bulk, lat: 0, y: deckY }); mark(bulk - .7, y); mark(bulk + .6, deckY);
  // the main deck: deckhouse, the mast with the crystal's crow's nest, then a rope over the break in her back
  const m = bulk + 6.4; k.deck(m - .1, m + 16, deckY, { w: 11.6, thick: 1, color: C.deck, nm: 'Wreck: main deck' });
  k.checkpoint(m - 1, -3.4, deckY, 'on the wreck’s deck'); k.run(m - 1, -2.6, { spin: true });
  const mast = m + 5, nest = deckY + 9.8; k.box(mast + 4.1, 3.4, y, [1.1, 24, 1.1], { color: C.beam, nm: 'Wreck: mainmast' });
  k.box(mast + 1.9, 3.4, nest - .5, [3.6, .5, 3], { t: 'platform', color: C.deck2, nm: 'Wreck: crow’s nest' }); k.add({ t: 'ladder', p: k.p(mast - .05, 3.4, nest), len: 9.1, yaw: k.yaw(mast), nm: 'Wreck: ladder up the mast' });
  k.box(mast + 2, -3.6, nest - .5, [3.4, .5, 3.4], { t: 'platform', color: C.deck2, nm: 'Wreck: yardarm perch' }); k.box(mast + 4.1, 0, nest + 3.4, [11, .5, .5], { color: C.beam, nm: 'Wreck: yard' });
  k.add({ t: 'crystal', p: k.p(mast + 2, -3.6, nest + .05), nm: 'Crystal: across from the crow’s nest' }); k.NEST = { mast, nest };
  k.crates(m + 9, -3.6, deckY, 2, 2); k.enemy('grunt', m + 11, 0, deckY, { range: 3, speed: 3 }); k.run(m + 11, 0, { spin: true });
  const brink = m + 16; k.add({ t: 'ropeswing', p: k.p(brink + 5, 0, deckY + 8), len: 6, amp: .6, speed: 0, phase: 0, yaw: k.yaw(brink, 90), nm: 'Wreck: loose halyard' }); k.box(brink + 5, 0, deckY + 8, [13, .5, .5], { color: C.beam, nm: 'Wreck: fore yard' }); for (const x of [-6.2, 6.2]) k.box(brink + 5, x, -2, [.6, deckY + 10.4, .6], { color: C.beam, nm: 'Wreck: fore yard post' });
  k.move({ do: 'rope', s: brink, i: 3, land: brink + 13.4, y: deckY }); k.arc(brink + 6, brink + 12, deckY + 1, deckY, 0, 0, 1.5);
  const f0 = brink + 12; k.deck(f0, f0 + 11, deckY, { w: 10, thick: 1.4, color: C.deck2, nm: 'Wreck: forecastle' }); k.crates(f0 + 5, 3, deckY, 2, 1); k.box(f0 + 5.5, 0, -2, [9, deckY + .7, 9], { color: C.hull, nm: 'Wreck: forepart' });
  // the bowsprit, and down onto the sand bar beyond it
  k.deck(f0 + 10.9, f0 + 20, deckY, { w: 2.6, thick: .8, color: C.beam, nm: 'Wreck: bowsprit' }); k.trail(f0 + 12, f0 + 19, deckY); k.run(f0 + 12);
  k.hop(f0 + 20, f0 + 26, deckY - 3.2); k.arc(f0 + 20, f0 + 23.4, deckY, deckY - 3.2); k.stack(f0 + 26.6, 0, deckY - 3.2, { w: 9, l: 7.6, base: -2, color: C.rock2, nm: 'Wreck: the rock under the bowsprit' });
  mark(f0 + 20, deckY); mark(f0 + 24, deckY - 3.2); k.J = deckY - 3.2; k.wreckEnd = f0 + 30;
  k.over = k.S - k.wreckEnd;
}
// 16 · BANANA ROCK. The landmark in the middle of the bay: once round it going up, a storey between the plank he is on and the last.
{
  k.section('rock', '16 Banana Rock');
  let y = k.J; const s00 = k.wreckEnd, [a] = k.go(12, 10), [c, e] = k.go(104, 300), [g, h] = k.go(16), R = 104 / (300 * Math.PI / 180), centre = k.p(c, -R, 0);
  let s = s00; k.hop(s - .1, s + 3 + 2.4, y); s += 3; k.stack(s + 3.4, 0, y, { w: 8, l: 7.4, base: -2, color: C.rock, nm: 'Rock: stepping rock' }); k.checkpoint(s + 3, 2.4, y, 'under Banana Rock'); k.run(s + 3, 1.6, { spin: true }); s += 6.8; mark(s00, y);
  // its body: three drums, each narrower and leaning over the last
  const drum = (dx, dz, w, top, base, color, n) => k.add({ t: 'platform', p: [r3(centre[0] + dx), r3((top + base) / 2), r3(centre[2] + dz)], s: [w, r3(top - base), w], pts: Array.from({ length: 14 }, (_, i) => { const q = -i / 14 * Math.PI * 2, v = 1 - .05 * ((i * 7) % 3); return [r3(Math.cos(q) * w / 2 * v), r3(Math.sin(q) * w / 2 * v)]; }), edgeGrinding: false, ...k.solid(color), nm: `Rock: Banana Rock, part ${n}` });
  const inner = 2 * (R - 2.7); drum(0, 0, inner, 34, -2, C.rock, 1); drum(3, 1, inner * .72, 46, 33, '#d9bb62', 2); drum(8, 2, inner * .5, 56, 45, '#e2c86a', 3); drum(14, 3, inner * .28, 63, 55, C.grass, 4);
  // up and round: planks, steps, a ladder, a rope across the split
  k.hop(s - .3, Math.max(s + 3, c + 1) + 2, y + .8, { over: true }); s = Math.max(s + 3, c + 1);
  y += .8; k.deck(s, s + 11, y, { w: 5, nm: 'Rock: first planks' }); mark(s, y); k.crates(s + 7, 1.6, y, 1, 2); s += 11;
  for (const [len, gap, up] of [[7, 2.8, 1.4], [7, 2.8, 1.4], [10, 3, 1.4]]) { k.hop(s, s + gap + 2.2, y + up); k.arc(s, s + gap, y, y + up); s += gap; y += up; k.deck(s, s + len, y, { w: 4.8, color: C.deck2, nm: 'Rock: a plank up' }); mark(s + 1, y); s += len; }
  k.enemy('spiker', s - 4.6, 0, y, { range: 1.2, speed: 1.8 }); k.route.push(); k.run(s - 4.6, 0, { spin: true });
  // a ladder up to the second round
  const L = s; k.deck(L - .1, L + 13, y + 5.6, { w: 5.4, thick: 7, color: C.rock2, grind: false, nm: 'Rock: the second storey' }); k.add({ t: 'ladder', p: k.p(L - .56, 0, y + 5.6), len: 5.6, yaw: k.yaw(L), nm: 'Rock: ladder' }); k.move({ do: 'climb', s: L - .1, lat: 0, y: y + 5.6 }); mark(L - .8, y); y += 5.6; mark(L + .5, y);
  k.checkpoint(L + 6, -1.4, y, 'half-way up Banana Rock'); k.run(L + 6, -.6, { spin: true }); k.crates(L + 9.5, 1.7, y, 2, 1); s = L + 13;
  k.hop(s, s + 3.2 + 2.2, y); s += 3.2; for (let i = 0; i < 2; i++) { k.add({ t: 'crumble', p: k.p(s + 2, 0, y), s: [4.2, .4, 4], yaw: k.yaw(s + 2), shake: 1.1, ...k.solid(C.warn), nm: 'Rock: loose board' }); k.hop(s + 4, s + 4 + 1.8 + 2, y); k.fruit(s + 2, 0, y); s += 5.8; }
  k.deck(s, e + 8, y, { w: 5, nm: 'Rock: the lookout' }); mark(s, y); k.trail(s + 3, e + 6, y); k.crate(s + 6, 1.8, y, 'life');
  k.B = y; k.LOOK = e + 8;
}
// 17 · THE BROKEN BRIDGE. A hanging bridge with every third plank gone, sagging into the middle: quick small steps. Then a
// ladder up the tower it hangs from, and one long rope off the top of it.
{
  k.section('bridge', '17 Broken Bridge');
  let y = k.B; const s0 = k.LOOK + 3, [a] = k.go(34, -34), [c, d] = k.go(56, 38);
  k.hop(k.LOOK, s0 + 2.6, y); k.arc(k.LOOK, s0, y, y);
  const sag = [0, -.9, -1.5, -1.8, -1.8, -1.5, -.9]; let s = s0; mark(s, y);
  sag.forEach((d0, i) => { const len = i === 3 ? 8 : 5.4, gap = i === sag.length - 1 ? 0 : 2.4, y0 = y + d0; k.deck(s, s + len, y0, { w: 4.4, thick: .4, color: i % 2 ? C.deck2 : C.deck, nm: `Bridge: span ${i + 1}` }); mark(s + len / 2, y0);
    for (const x of [-2.4, 2.4]) k.box(s + len / 2, x, y0 + 1, [.12, .12, len + gap], { color: C.net, nm: 'Bridge: hand rope', solid: false });
    if (gap) { k.hop(s + len, s + len + gap + 1.8, y + sag[i + 1]); k.arc(s + len, s + len + gap, y0, y + sag[i + 1], 0, 0, 1.4, 2); } s += len + gap; });
  k.crate(s0 + 26.4, 1.5, y - 1.8, 'multihit'); k.crate(s0 + 26.4, -1.5, y - 1.8);
  const foot = y - .9, top = foot + 5.6; k.stack(s0 + 40, -20, y - 4, { w: 16, l: 20, nm: 'Bridge: stack' });
  k.deck(s - .1, s + 11, top, { w: 8, thick: top + 2, color: C.rock2, grind: false, nm: 'Bridge: the tower' }); k.add({ t: 'ladder', p: k.p(s - .56, 0, top), len: 5.6, yaw: k.yaw(s), nm: 'Bridge: ladder up the tower' });
  k.move({ do: 'climb', s: s - .1, lat: 0, y: top }); mark(s - .7, foot); mark(s + .6, top); k.checkpoint(s + 5, 2.4, top, 'on the bridge tower'); k.run(s + 5, 1.6, { spin: true });
  s += 11; k.add({ t: 'ropeswing', p: k.p(s + 5, 0, top + 8), len: 6, amp: .6, speed: 0, phase: 0, yaw: k.yaw(s + 5, 90), nm: 'Bridge: the long rope' }); gallows(s + 5, 7, -2, top + 8.3, 'Bridge: gallows');
  k.move({ do: 'rope', s, i: 4, land: s + 13.4, y: top }); k.arc(s + 6, s + 12, top + 1, top, 0, 0, 1.5);
  k.LOOK = s + 12; k.B = top; mark(k.LOOK, top); k.over = k.S - k.LOOK;
}
// 18 · BLOWHOLES. A sea cave in steps: spouts throw him from one shelf up to the next.
{
  k.section('blow', '18 Blowhole Cave');
  let y = k.B; const [a] = k.go(26, 30), [c] = k.go(50, 64), [e, f] = k.go(34, -48), W = 6.6;
  k.deck(k.LOOK, a + 16, y, { w: 11, thick: 6, color: C.rock, grind: false, nm: 'Blowholes: the island' }); mark(a, y);
  for (const side of [-1, 1]) k.cliff(a + 4, f + 2, side, W, s => y + 24, { depth: 14, base: -2, plumb: 44, nm: 'Blowholes: cave wall' });
  k.roof(a + 9, f - 3, s => y + mix(0, 5, (s - a - 16) / 40), { w: 13.4, h: 11, top: 6, nm: 'Blowholes: roof' });
  k.checkpoint(a + 6, 3, y, 'at the blowhole cave'); k.run(a + 6, 2.2, { spin: true }); k.crates(a + 11, -4, y, 2, 2);
  const spout = (s, top, nm, bounce) => { k.add({ t: 'trampoline', p: k.p(s, 0, top), s: [4.6, .3, 4.6], bounce, amp: 1.25, color: '#bdeef5', nm }); k.box(s, 0, -2, [3.4, top + 1.6, 3.4], { color: C.rock2, nm: `${nm}: vent` }); };
  let s = a + 16;
  // (each shelf is out of reach of a jump and inside the reach of the spout before it)
  for (const [i, up] of [[1, 4.2], [2, 4.2]].entries()) { const [n, rise] = up; void i;
    spout(s + 4, y - .6, `Blowholes: spout ${n}`, 21); k.move({ do: 'net', s, at: s + 4, land: s + 10.4, y: y + rise }); for (let q = 0; q < 4; q++) k.fruit(s + 4 + q * .7, 0, y + 1.4 + q * 1.5);
    s += 8.2; y += rise; k.deck(s, s + 15, y, { w: 13, thick: 6, color: n % 2 ? C.rock2 : C.rock, grind: false, nm: `Blowholes: shelf ${n}` }); mark(s - .5, y - rise); mark(s + 1, y);
    if (n === 1) { k.enemy('floater', s + 9, 0, y, { range: 2, speed: 1.6 }); k.crates(s + 7, 4, y, 2, 2); k.crates(s + 11, -4, y, 1, 3); k.run(s + 11, 0, { spin: true }); } else { k.crates(s + 8, 0, y, 3, 1); k.run(s + 5, -2.6); k.run(s + 10, -2.4); }
    s += 15; }
  k.checkpoint(s - 3, 3.4, y, 'over the blowholes'); k.run(s - 3, 2.6, { spin: true });
  k.hop(s, s + 4 + 2.4, y - 1.6); k.arc(s, s + 4, y, y - 1.6); s += 4; y -= 1.6; k.deck(s, f + .4, y, { w: 13, thick: 6, color: C.rock2, grind: false, nm: 'Blowholes: the way out' }); mark(s, y); mark(f, y); k.D = y;
}

// ========================================================== ACT FOUR · THE RUN HOME ==
// 19 · THE LONG DROP. Out of the dark at the top of a staircase of boardwalks. The board's own stretch.
{
  k.section('drop', '19 The Long Drop');
  let y = k.D; const [a] = k.go(60, 74), [c] = k.go(74, -56), [e, f] = k.go(66, 64);
  k.stack(a + 34, 17, y + 8, { w: 17, l: 22, nm: 'Drop: rock' }); k.cliff(c + 6, e - 2, 1, 9, s => mix(y + 4, 14, (s - c) / 70), { depth: 16, plumb: 34, nm: 'Drop: bluff inside the bend' }); k.stack(e + 26, -16, 19, { w: 19, l: 26, nm: 'Drop: rock' });
  k.deck(a - .2, a + 15, y, { w: 8, nm: 'Drop: the head of the stairs' }); k.checkpoint(a + 5, 2.6, y, 'at the top of the long drop'); k.run(a + 5, 1.8, { spin: true }); mark(a, y); mark(a + 14, y);
  let s = a + 15; const low = 3.4, steps = 6, fall = (y - low) / steps;
  for (let i = 0; i < steps; i++) {
    const run = 13, flat = i === steps - 1 ? f - s - run + .3 : 11.6, gap = i === steps - 1 ? 0 : 4;
    k.ramp(s, s + run, y, y - fall, { w: 7.6, color: C.deck2, nm: `Drop: ramp ${i + 1}` }); mark(s, y); y -= fall; mark(s + run, y);
    k.deck(s + run - .05, s + run + flat, y, { w: 7.6, nm: `Drop: flat ${i + 1}` });
    const side = i % 2 ? 1 : -1; k.trail(s + 2, s + run + 8, y + .3, { lat: side * -1.6, lat1: 0 });
    if (i && i < 5) k.crates(s + run + 4.6, side * 2.4, y, 2, 1); if (i === 2) k.crate(s + run + 4.6, -2.4, y, 'nitro');
    s += run + flat; if (gap) { k.hop(s, s + gap + 2.4, y, { ride: true }); k.arc(s, s + gap, y, y); s += gap; }
    mark(s, y);
  }
  k.Q = y;
}
// 20 · LOW TIDE. Back on the sand, flat out: dunes, shallows and a last crowd. Nothing here can kill him.
{
  k.section('tide', '20 Low Tide');
  const [a] = k.go(40, 34), [c] = k.go(72, -84), [e, f] = k.go(48, 50), y = SAND;
  k.ramp(a - .1, a + 8, k.Q, y, { w: 7.6, nm: 'Tide: ramp to the sand' }); mark(a + 8, y); k.checkpoint(a + 12, -2.6, y, 'back on the sand'); k.run(a + 12, -1.8, { spin: true });
  const dune = s => y + 1.7 * Math.max(0, Math.sin((s - a - 12) / 9.5)) * (s > a + 12 && s < f - 12 ? 1 : 0);
  k.ground(a + 2, f + 3, s => -13, 15, (s, x) => Math.max(dune(s) - Math.max(0, x - 9) * .5, -1.5), { cuts: 8, step: 2.5, nm: 'Tide: rolling sand' });
  k.cliff(a + 16, c + 18, -1, 10, 13, { depth: 14, nm: 'Tide: bluff' }); k.cliff(c + 8, e + 4, 1, 10.4, 15, { depth: 15, nm: 'Tide: headland' }); k.cliff(e + 6, f, -1, 10, 13, { depth: 14, nm: 'Tide: bluff' });
  for (let s = a + 15; s < f - 6; s += 3.6) k.fruit(s, Math.sin((s - a) / 11) * 3.4, dune(s)); for (let s = a + 15; s < f; s += 12) mark(s, dune(s));
  k.enemy('grunt', a + 30, 0, dune(a + 30), { range: 4, speed: 3 }); k.run(a + 30, 0, { spin: true }); k.enemy('turtle', c + 15, 0, dune(c + 15), { range: 3, speed: 2.4 }); k.run(c + 15, 0, { spin: true }); k.enemy('charger', c + 48, 0, dune(c + 48), { range: 4, speed: 2.4 }); k.run(c + 48, 1.4, { spin: true });
  k.crates(a + 23, -4.6, dune(a + 23), 2, 2); k.crates(c + 5, 4, dune(c + 5), 3, 1); k.crates(c + 28, -4.4, dune(c + 28), 2, 2, (i, j) => i === 0 && j === 0 ? 'tnt' : 'wood'); k.crates(e + 14, 4.4, dune(e + 14), 2, 2); k.crate(e + 24, -3.6, dune(e + 24), 'multihit');
  hurdle(c + 38, dune(c + 38), 1.1, 20, 1.4, 'Tide: washed-up mast'); hurdle(e + 30, dune(e + 30), 1.1, 20, 1.4, 'Tide: washed-up mast');
  k.palm(a + 24, 8, y, 8); k.palm(c + 34, -8.6, y, 7); k.palm(e + 10, 8, y, 8); mark(f, y);
}
// 21 · THE SANDCASTLE. Somebody's giant sandcastle across the whole beach: in between its towers, up two steps and along
// the ramparts, which have come down in places. Falling off them only means the low way round, over the courtyard.
{
  k.section('castle', '21 The Sandcastle');
  const [a] = k.go(44, -56), [c, d] = k.go(52, 58), y = SAND, hi = y + 2.6, S1 = '#d9bd84', S2 = '#cdae72';
  k.ground(a, d + 2, -16, 16, y, { nm: 'Castle: courtyard sand' }); mark(a, y); mark(a + 15, y);
  for (const side of [-1, 1]) k.cliff(a + 7, d - 8, side, 9, s => 7.4 + (Math.floor(s / 4) % 2) * 1.2, { depth: 5, base: -1, plumb: 7.4, step: 4, rough: .1, grass: false, color: S1, nm: 'Castle: curtain wall' });
  for (const x of [-6.2, 6.2]) { k.box(a + 8, x, 0, [6.4, 8, 5], { color: S2, nm: 'Castle: gate tower' }); k.box(a + 8, x, 8, [7.2, 1, 5.8], { color: S1, nm: 'Castle: gate tower top' }); k.stack(d - 9, x * 1.05, 9, { w: 6, base: 0, color: S2, sides: 10, nm: 'Castle: back tower' }); }
  k.enemy('grunt', a + 13, 0, y, { range: 3, speed: 2.8 }); k.run(a + 13, 0, { spin: true });
  let s = a + 17; const wall = (len, top, w, n) => { k.deck(s, s + len, top, { w, thick: top + 1, color: n % 2 ? S1 : S2, nm: `Castle: rampart ${n}` }); mark(s + .5, top); mark(s + len - .3, top); s += len; };
  k.hop(s - .7, s + 2.6, y + 1.3, { over: true }); wall(6, y + 1.3, 9, 1); k.crates(s - 2.4, -3, y + 1.3, 2, 2);
  k.hop(s - .7, s + 2.6, hi, { over: true }); wall(13, hi, 6, 2); k.trail(s - 9, s - 1, hi); k.crate(s - 5, 2.2, hi, 'multihit');
  k.hop(s, s + 2.8 + 2.4, hi); k.arc(s, s + 2.8, hi, hi); s += 2.8; k.stack(s + 3, -6.6, 6.6, { w: 4.4, base: 0, color: S2, sides: 10, nm: 'Castle: tower' }); wall(9, hi, 5.4, 3); k.crates(s - 4, 1.8, hi, 1, 3);
  k.hop(s, s + 3 + 2.2, hi + .8); k.arc(s, s + 3, hi, hi + .8); s += 3; k.stack(s + 5, 6.6, 7.4, { w: 4.4, base: 0, color: S2, sides: 10, nm: 'Castle: tower' }); wall(9, hi + .8, 5.4, 4); k.enemy('spiker', s - 4, 0, hi + .8, { range: 1.4, speed: 2 }); k.run(s - 4, 0, { spin: true });
  k.hop(s, s + 3.2 + 2.2, hi); k.arc(s, s + 3.2, hi + .8, hi); s += 3.2; wall(7, hi, 6, 5); k.crate(s - 3, -2, hi, 'life');
  k.ramp(s, s + 8, hi, y, { w: 6, color: S1, nm: 'Castle: the way down' }); mark(s + 8, y); k.trail(s + 1, s + 8, y + 1); mark(d, y); k.run(d - 6);
  for (const [q, x] of [[a + 30, 6.4], [a + 52, -6], [a + 60, 6]]) k.crates(q, x, y, 2, 1);
}
// 22 · THE PROMENADE. The boardwalk of the start grown up: longer planks, wider gaps, sand under all of it, a rail that skips every one.
{
  k.section('prom', '22 The Promenade');
  const [a] = k.go(56, 64), [c] = k.go(48, 10), [e, f] = k.go(80, -92), y = 2.4;
  beach(a, f + 3, { left: 14, right: 15, sea: 0, nm: 'Promenade' });
  k.cliff(a + 8, c + 6, -1, 9, 12, { depth: 15, nm: 'Promenade: bluff' }); k.cliff(e + 2, f - 6, 1, 9, 14, { depth: 16, nm: 'Promenade: bluff' });
  mark(a, SAND); k.checkpoint(a + 3, 2.6, SAND, 'at the promenade'); k.run(a + 3, 1.8, { spin: true }); k.ramp(a + 7, a + 13, SAND, y, { w: 8, nm: 'Promenade: ramp up' }); mark(a + 13, y);
  const end = k.boards(a + 13, [[20, 4.4], [18, 4.4], [22, 4.4], [18, 4.4], [20, 4.4], [20, 4.4], [f - a - 13 - 144.4 + .2, 0]], { y, w: 8, thick: 1.5, nm: 'Promenade: deck' });
  const r0 = a + 24, r1 = end - 26, o = k.p(r0, 3, y + .7), pts = []; for (let q = r0; q <= r1; q += 3) { const v = k.p(q, 3, 0); pts.push([r3(v[0] - o[0]), r3(v[2] - o[2])]); }
  k.add({ t: 'rail', p: o, pts, color: C.net, nm: 'Promenade: the long rail' }); for (let q = r0 + 4; q < r1; q += 4) k.fruit(q, 3, y + .8);
  k.crates(a + 28, -2, y, 2, 1); k.crates(c + 1, -2.4, y, 2, 2); k.enemy('grunt', c + 12, -1, y, { range: 2, speed: 3 }); k.crates(c + 30, -2, y, 2, 1); k.crate(e + 6, -2.4, y, 'nitro'); k.crate(e + 6, -2.4 + G, y); k.crates(e + 26, -2.2, y, 2, 2);
  k.box(e + 36, -2.6, y, [2.6, 4, 3], { color: C.hut, nm: 'Promenade: kiosk' }); k.box(e + 36, -2.6, y + 4, [3.8, .4, 4.2], { color: C.roof, nm: 'Promenade: kiosk roof' });
  k.palm(a + 20, -8.6, SAND, 8); k.palm(c + 14, -9, SAND, 7); k.palm(c + 32, 8.6, SAND, 8); k.palm(e + 30, 9, SAND, 7);
  mark(end, y); k.Q = y;
}
// 23 · THE LAST PIPE. One more half-pipe, along the way and wide open, and the gate.
{
  k.section('finish', '23 Beach Party');
  const y = k.Q, [a, b] = k.go(74), rise = 2.6, from = a + 14, end = from + 30, fl = y - rise + .1;
  k.ground(a, b + 14, -20, 20, fl - .1, { nm: 'Finish: sand' });
  k.deck(a - .2, from - 6, y, { w: 9, thick: 1.5, nm: 'Finish: the last deck' }); mark(a, y); mark(from - 6, y); k.ramp(from - 6, from, y, fl, { w: 5.6, color: C.pipe, nm: 'Finish: drop in' });
  k.add({ t: 'vertramp', vkind: 'half', p: k.p((from + end) / 2, 0, fl), len: end - from, yaw: k.yaw(from), w: 2.8, rise, arc: 88, arcSteps: 16, deck: 2, rails: true, ...k.solid(C.pipe), nm: 'Finish: the last pipe' });
  mark(from, fl); mark(b, fl); for (let q = from + 3, i = 0; q < end - 2; q += 3, i++) k.fruit(q, Math.sin(i / 1.6) * 3.8, fl + Math.abs(Math.sin(i / 1.6)) ** 2 * 1.5);
  k.crates(from + 12, 0, fl, 3, 1); k.crate(b - 24, 3.4, fl - .1, 'nitrobang'); k.crates(b - 24, -4, fl - .1, 3, 2);
  k.run(from - 2); k.move({ do: 'ride', s: end + 8, lat: 0 }); k.move({ do: 'gate', s: b - 6 });
  k.add({ t: 'gate', p: k.p(b - 8, 0, fl - .1), yaw: k.yaw(b - 8) });
  for (const x of [-12, 12]) { k.palm(b - 18, x, fl, 8); k.palm(b - 2, x * .8, fl, 9); }
  k.cliff(end + 6, b + 14, -1, 16, 12, { depth: 14, nm: 'Finish: bluff' }); k.stack(b + 16, 0, 16, { w: 46, l: 14, nm: 'Finish: the cliff behind the party' });
}

// ---- the sea: one sheet round everything, and death to touch
{
  const X = k.nodes.map(n => n.x), Z = k.nodes.map(n => n.z), x0 = Math.min(...X) - 260, x1 = Math.max(...X) + 260, z0 = Math.min(...Z) - 260, z1 = Math.max(...Z) + 260, cx = r3((x0 + x1) / 2), cz = r3((z0 + z1) / 2), n = 12, v = [], ix = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(r3(mix(x0, x1, i / n) - cx), 0, r3(mix(z0, z1, j / n) - cz));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  k.add({ t: 'mesh', p: [cx, SEA, cz], vertices: v, indices: ix, tex: 'solid', color: C.sea, lethal: true, castShadow: false, edgeGrinding: false, nm: 'Deep water: fatal', grp: 98 });
}
k.groups.push({ id: 98, nm: 'Sea', editorOnly: true }, { id: 99, nm: 'Camera lane', editorOnly: true });
k.components.push(...k.camnodes());
const level = {
  v: 1, crateLayoutRevision: 1, name: 'Banana Bay (Grey Box)', spawn: k.p(6, 0, SAND + .1), startWarpPad: false, killY: -14, sky: 'day', keepPlayFog: true,
  cameraLookAhead: 7, cameraRig: { camDist: 9.4, camHeight: 5.6, camPitch: 18, camFov: 59 }, jungleDepthFade: false, jungleStyle: 'greybox',
  atmosphere: { backdrop: 'fog', fallbackRidges: false, fallbackTop: '#bcd6e6', fallbackBottom: '#eaf1f2', fallbackFog: '#d3e2e8', fogEnabled: true, fogNear: 110, fogFar: 520, fogColor: '#d3e2e8',
    ambientSky: '#e6eef2', ambientGround: '#a39a88', ambientIntensity: 1.15, sunDirection: [.42, .62, -.5], sunColor: '#fff6e2', sunIntensity: 1.9, fillColor: '#d9dde3', fillIntensity: .42, shadowStrength: .55, drawDistance: 620 },
  groups: k.groups, components: k.components,
};
return { level, kit: k };
}
