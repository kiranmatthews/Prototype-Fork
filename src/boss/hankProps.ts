import * as THREE from 'three';
import { clamp, Dice, lerp, smooth, type Kit } from './gorgonKit';
import type { Surf } from './hankRig';
import { SkinRig, type Joint, type RigPlan, type Socket, type V3 } from './skinRig';

// HANK'S THINGS, each a rig of its own on one bone or a few, for the same reason he is one: whoever models it is given a table of
// where it begins and ends and where it is held, and may change anything but that. A thing's own space has its origin where it is
// taken hold of, or where it sits, and that is where the fight puts its root.

const F = [0, 0, 1] as const, UP = [0, 1, 0] as const, DOWN = [0, -1, 0] as const;
const one = (id: string, tail: readonly [number, number, number], front: readonly [number, number, number] = F): Joint[] => [{ id, parent: null, head: [0, 0, 0], tail, front }];
const plan = (id: string, budget: number, note: string, joints: readonly Joint[], sockets: Record<string, Socket>): RigPlan => ({ id, budget, note, joints, sockets });

/** Sits on his `crown`. */
export const HAT = plan('hank hat', 3000, 'A straw hat with a bite out of the brim and a crow feather in the band.', one('hat', [0, .3, 0]), { top: { on: 'hat', at: [0, .34, 0], out: UP } });
/** Origin: the middle of the upper grip. The shaft runs down -Y from there and a little of it up; the blade goes off to +X at the far end, its edge to -Y. */
export const SCYTHE = plan('hank scythe', 4000, 'A mowing scythe: a bent shaft with two handles, and a blade far too big for it. The shaft runs through the middle of both grips.', one('scythe', [0, -2.1, 0]), {
  grip_a: { on: 'scythe', at: [0, 0, 0], out: UP, front: F }, grip_b: { on: 'scythe', at: [0, -.72, 0], out: UP, front: F }, butt: { on: 'scythe', at: [0, .42, 0], out: UP, front: F },
  heel: { on: 'scythe', at: [0, -2.1, 0], out: DOWN, front: F }, tip: { on: 'scythe', at: [1.45, -2.28, 0], out: [1, -.1, 0], front: F },
});
/** Origin: the middle of the top of it, where his feet go. Its length is along Z. */
export const PLANK = plan('hank plank', 2000, 'An old plank door he rides over the wheat on, with a loop of rope to stand in.', one('plank', [0, 0, 1], UP), { foot_l: { on: 'plank', at: [.1, 0, -.34], out: UP, front: [0, 0, -1] }, foot_r: { on: 'plank', at: [-.1, 0, .34], out: UP, front: [0, 0, -1] }, tail: { on: 'plank', at: [0, 0, 1.1], out: F } });
/** Origin: the middle of it. It lies flat, a metre and a tenth to the middle of the tube, which is half a metre thick each way, and hangs by three ropes from a knot. */
export const TYRE_RIG = plan('hank tyre', 5000, 'A tractor tyre slung flat, like the one in every farmyard, with a sack across the hole of it to sit in.', one('tyre', [0, .5, 0]), {
  knot: { on: 'tyre', at: [0, 2.6, 0], out: UP }, seat: { on: 'tyre', at: [0, .3, -.35], out: UP, front: F }, rim: { on: 'tyre', at: [0, .5, 1.1], out: UP, front: F },
});
/** Hung on his belt: a drum of the wire, turning on its own axle, which is +Y. */
export const REEL = plan('hank reel', 1500, 'A drum of baling wire.', one('reel', [0, .2, 0]), { end: { on: 'reel', at: [.1, .1, 0], out: [1, 0, 0] } });
/** Brought down over his head: origin at his `crown`, the head of him inside it. */
export const CAP = plan('hank cap', 3000, 'Half a green pumpkin with his face in the broken side of it: a dull olive going to ochre, never the bright green that is a sight to put feet to.', one('cap', [0, -.3, 0]), {});

// ------------------------------------------------------------------------------------------------------------- the grey box --

const WOOD = 0x8a6a48, PALE = 0xb08a5c, SAWN = 0xc2a071, STEEL = 0xaab3bd, EDGE = 0xf0f4f6, RUST = 0x77604f, BRIM = 0xc79a4b, WEAVE = 0xb4873b, STRAW = 0xf0cf5a, COAT = 0x4b4a86, CROW = 0x22242c, ROPE = 0xb08d57, SACKING = 0xc9a56a, RUBBER = 0x2c2e34, LUG = 0x42454f, WIRE = 0x9aa0a6, RIND = 0x7f9a4a, RIB = 0x6a7338, FLESH = 0xd9a441, PITH = 0xe9c983;
const TURN = Math.PI * 2, _w = new THREE.Vector3(), _c = new THREE.Color();

/** A surface cut into `nu` by `nv`, its outside where du x dv points; or its other side. */
function sheet(at: Surf, nu: number, nv: number, flip = false): THREE.BufferGeometry {
  const place: number[] = [], index: number[] = [], p = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    at(i / nu, j / nv, p); place.push(p.x, p.y, p.z);
    if (i && j) { const a = (j - 1) * (nu + 1) + i - 1, b = a + 1, c = a + nu + 1, d = c + 1; index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
/** Rope through some places: two strands of it, laid round each other. `step`: how far apart it is cut, in its own thicknesses. */
function rope(points: readonly V3[], r: number, closed = false, sides = 5, step = 1.9): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed), n = Math.max(3, Math.round(curve.getLength() / (r * step))), { normals, binormals } = curve.computeFrenetFrames(n, closed);
  return sheet((u, v, p) => { const i = Math.round(v * n), a = u * TURN, k = r * (1 + .2 * Math.cos(2 * a - i * 1.15)); return curve.getPointAt(v, p).addScaledVector(normals[i], Math.cos(a) * k).addScaledVector(binormals[i], Math.sin(a) * k); }, sides, n);
}
/** A straw, or a feather's rib, or a thread: from here to there, by way of a bend. */
function stalk(from: V3, mid: V3, tip: V3, r: number, blunt = 0): THREE.BufferGeometry {
  const path = [from, mid, tip].map(p => new THREE.Vector3(...p)), way = path[1].clone().sub(path[0]).normalize(), a = _w.set(Math.abs(way.y) < .8 ? 0 : 1, Math.abs(way.y) < .8 ? 1 : 0, 0).clone().cross(way).normalize(), b = way.clone().cross(a);
  return sheet((u, v, p) => { const i = Math.round(v * 2), k = r * [1, .9, blunt][i]; return p.copy(path[i]).addScaledVector(a, Math.cos(u * TURN) * k).addScaledVector(b, Math.sin(u * TURN) * k); }, 3, 2).toNonIndexed();
}
/** 1 at every whole number and 0 half way between. */
const zigzag = (x: number): number => Math.abs((x - Math.floor(x)) * 2 - 1);
const ringOf = (n: number, at: (a: number) => V3): V3[] => Array.from({ length: n }, (_, i) => at(i * TURN / n));
/** One bone, and all of it on that. (With the little light from the lens that he has on him himself: hankRig.) */
const rig = (p: RigPlan, draw: (kit: Kit) => void): SkinRig => {
  const r = new SkinRig(p); r.over = true; r.fill.set(.05, .16); r.grey(on => draw(on(p.joints[0].id))); return r;
};

/** His hat: he has sat on it, and a crow has had a piece of the brim. */
export const hat = (): SkinRig => rig(HAT, k => {
  const dice = new Dice(0x4a7), BITE = 2.15, WIDE = .46;
  // Round from the back by his right (the front is the middle of it): how far out the brim goes, and how it hangs. Up in front, where he wants to be seen; down behind; a wedge gone on his left.
  const rim = (a: number): number => .66 + .035 * Math.sin(2 * a + .6) + .02 * Math.sin(5 * a) - .3 * Math.max(0, 1 - Math.abs(a - BITE) / WIDE) ** .7 - .02 * zigzag(a * 5.1), hang = (a: number, r: number): number => (r - .28) * (.44 * Math.cos(a) - .22 + .16 * Math.sin(2 * a + .9) + .1 * Math.sin(3 * a)) - .008;
  const brim = (lift: number): Surf => (u, v, p) => { const a = (u - .5) * TURN, r = lerp(.255, rim(a), v), thin = lift * (1 - .55 * v); return p.set(Math.sin(a) * r, hang(a, r) + .03 * smooth((.36 - r) / .1) + thin, Math.cos(a) * r); };
  const rows = (p: THREE.Vector3, c: THREE.Color): void => { c.multiplyScalar(.9 + .1 * Math.sign(Math.sin(Math.hypot(p.x, p.z) * 62))); };
  k.add(sheet(brim(.012), 60, 5, true), BRIM, {}, 0, rows).add(sheet(brim(-.012), 60, 5), WEAVE, {}, 0, rows).add(sheet((u, v, p) => brim(lerp(-.012, .012, v))(u, 1, p), 60, 1), STRAW);
  // The crown, pushed in on one side and leaning.
  const high = [[.275, -.03], [.27, .06], [.258, .15], [.24, .25], [.215, .325], [.17, .352], [.09, .338], [0, .325]] as const;
  const crown: Surf = (u, v, p) => { const a = (u - .5) * TURN, i = Math.min(high.length - 1, Math.round(v * (high.length - 1))), [r, y] = high[i], dent = 1 - .2 * smooth((y - .1) / .2) * Math.max(0, Math.cos(a - .5)) ** 2, l = 1 + .03 * Math.sin(3 * a + y * 9); return p.set(Math.sin(a) * r * dent * l + y * .14, y + .03 * Math.sin(a + 1) * smooth(y / .3), Math.cos(a) * r * dent * l - y * .1); };
  k.add(sheet(crown, 24, high.length - 1), BRIM, {}, 0, (p, c) => { c.multiplyScalar(.92 + .08 * Math.sign(Math.sin(p.y * 80))); }).add(sheet((u, v, p) => crown(u, v, p).multiplyScalar(.97), 16, high.length - 1, true), 0x6b4f26);
  k.add(sheet((u, v, p) => { const a = (u - .5) * TURN, y = lerp(.015, .085, v) + .008 * Math.sin(3 * a), r = .283 - .035 * v; return p.set(Math.sin(a) * r + y * .14, y, Math.cos(a) * r - y * .1); }, 24, 1), COAT);
  // A crow's feather in the band, and what has come unwoven.
  k.add(stalk([.23, .06, .13], [.3, .3, .1], [.31, .52, -.04], .009, .3), 0x5b606e);
  for (const [side, colour] of [[1, CROW], [-1, 0x343845]] as const) {
    const vane: Surf = (u, v, p) => { const t = lerp(.18, 1, v), wide = .055 * Math.sin(Math.PI * Math.min(1, t * .86 + .1)) ** .7 * (1 - .3 * zigzag(v * 3)) * u; return p.set(lerp(.235, .315, Math.min(1, t * 1.4)) + side * wide * .75, .06 + .47 * t - wide * .25, .13 - .17 * t * t + wide * .5); };
    k.add(sheet(vane, 1, 9), colour).add(sheet(vane, 1, 9, true), colour);
  }
  for (let i = 0; i < 26; i++) { const a = i < 12 ? BITE + dice.range(-WIDE, WIDE) * .8 : dice.range(-3.1, 3.1), r = rim(a) - .03, y = hang(a, r), l = dice.range(.06, .14), t = a + dice.range(-.35, .35); k.add(stalk([Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(t) * (r + l * .6), y - .01, Math.cos(t) * (r + l * .6)], [Math.sin(t) * (r + l), y - dice.range(-.02, .06), Math.cos(t) * (r + l)], .008), STRAW, {}, .12); }
});

/** His scythe. The blade is far too big for it. */
export const scythe = (): SkinRig => rig(SCYTHE, k => {
  // The shaft goes through both his hands as straight as he needs it to, and is bent like a dog's leg below them.
  const bend = (y: number): number => -.13 * Math.sin(Math.PI * clamp((-.8 - y) / 1.3, 0, 1)) + .07 * smooth((y - .12) / .3) ** 2;
  k.add(sheet((u, v, p) => { const y = lerp(-2.13, .44, v), a = -u * TURN, r = .04 * (1 + .07 * Math.sin(y * 17) + .06 * Math.sin(2 * a + y * 5)) * (v > .97 ? 1.2 : 1); return p.set(bend(y) + Math.cos(a) * r, y, Math.sin(a) * r); }, 7, 20, true), WOOD).ball(.045, SAWN, { x: bend(.44), y: .44, sy: .5 }, [8, 5]);
  // (a peg over each hand, for the look of it, and rag round the shaft where they go)
  for (const y of [.13, -.59]) k.tube(.02, .026, .2, 7, PALE, { x: .1 + bend(y), y, rz: -Math.PI / 2 + .2 }).ball(.034, PALE, { x: .2 + bend(y), y: y + .02 }, [7, 5]).add(rope(ringOf(6, a => [Math.cos(a) * .048 + bend(y), y, Math.sin(a) * .048]), .012, true, 4), ROPE);
  for (const y of [.03, -.03, -.69, -.75]) k.tube(.048, .048, .045, 8, y > -.1 ? 0x6f86b8 : 0xc7a24a, { x: bend(y), y });
  // The blade: from the heel out to the tip in one long hook, its edge below.
  const back = (t: number): V3 => [lerp(-.04, 1.45, t), -2.1 + .4 * Math.sin(Math.PI * Math.min(1, t * .98) ** .8) * (1 - .35 * t) - .18 * t * t, 0], deep = (t: number): number => .012 + .46 * Math.sin(Math.PI * (.2 + .8 * t)) ** .8 * (1 - .28 * t) * smooth((1.02 - t) / .2);
  const N = 16, side = (s: 1 | -1, from: number, to: number, thick0: number, thick1: number): Surf => (u, v, p) => { const [x, y] = back(u), d = deep(u), k0 = lerp(from, to, v), notch = to > .99 && v === 1 ? .02 * (Math.round(u * N) === 5 ? 1.6 : Math.round(u * N) === 9 ? 1 : 0) : 0; return p.set(x + .1 * k0 * d, y - k0 * d + notch, s * lerp(thick0, thick1, v)); };
  for (const s of [1, -1] as const) k.add(sheet(side(s, .06, .7, .012, .009), N, 1, s > 0), STEEL).add(sheet(side(s, .7, 1, .009, .001), N, 1, s > 0), EDGE).add(sheet(side(s, -.03, .09, .02, .02), N, 1, s > 0), RUST);
  k.add(sheet((u, v, p) => { const [x, y] = back(u); return p.set(x, y + .03 * deep(u), lerp(.02, -.02, v)); }, N, 1), RUST).add(sheet((u, v, p) => { const [x, y] = back(u); return p.set(x, y - .09 * deep(u), lerp(-.02, .02, v)); }, N, 1), RUST);
  // How it is on: a tang down the shaft, an iron ring and a good deal of wire.
  k.block(.1, .3, .09, .02, RUST, { x: -.005, y: -2.06 }).block(.22, .1, .05, .015, RUST, { x: .07, y: -2.12, rz: .25 }); for (const y of [-1.97, -2.03, -2.09]) k.add(rope(ringOf(7, a => [Math.cos(a) * .07 - .005, y + .012 * Math.sin(a), Math.sin(a) * .07]), .012, true, 4), WIRE);
});

/** A barn door's worth of planks, as a board to ride the wheat on: hinges at one end of it and the other bitten off. */
export const plank = (): SkinRig => rig(PLANK, k => {
  const dice = new Dice(0x51);
  // (it goes nose first, and that is -z: turned up, where the grain has split)
  const rise = (z: number): number => .2 * smooth((-.66 - z) / .5) ** 1.5;
  for (const [i, x] of [-.215, 0, .215].entries()) {
    const nose = [-1.02, -1.16, -1.08][i], tail = [1.08, 1.02, 1.12][i], w = .098, deal = (s: number): Surf => (u, v, p) => { const jag = (v === 0 ? .05 : v === 1 ? .035 : 0) * zigzag(u * 2 + i * .5), z = lerp(nose + jag, tail - jag, v); return p.set(x + lerp(-w, w, u), rise(z) + (s > 0 ? 0 : -.06), z); };
    k.add(sheet(deal(1), 4, 12, true), [WOOD, PALE, WOOD][i], {}, .06).add(sheet(deal(-1), 4, 12), WOOD, {}, .06); for (const s of [0, 1] as const) k.add(sheet((u, v, p) => deal(u > .5 ? 1 : -1)(s, v, p), 1, 12, s > 0), 0x6d5237).add(sheet((u, v, p) => deal(v > .5 ? 1 : -1)(u, s, p), 4, 1, s < 1), SAWN);
    for (const z of [-.5, .62]) k.tube(.013, .016, .012, 6, 0x4c4f58, { x: x + dice.range(-.04, .04), y: .004, z });
  }
  for (const z of [-.52, .6]) k.block(.62, .045, .13, .012, 0x745839, { y: -.082, z, ry: dice.range(-.04, .04) });
  // Its hinges, its handle, and the loop of rope he stands in.
  for (const x of [-.2, .16]) k.block(.075, .014, .34, .005, 0x4c4f58, { x, y: .008, z: .86 }).ball(.034, 0x4c4f58, { x, y: .008, z: .68, sy: .3 }, [7, 5]); k.ring(.055, .012, 0x4c4f58, { x: .24, y: .02, z: .14, rx: Math.PI / 2 - .3 }, [5, 12]);
  k.add(rope([[-.27, -.05, -.4], [-.24, .03, -.41], [-.1, .13, -.37], [.12, .15, -.35], [.25, .04, -.31], [.29, -.05, -.3]], .022), ROPE).add(rope([[-.29, -.05, .3], [-.25, .04, .31], [-.12, .15, .33], [.1, .13, .36], [.24, .03, .39], [.27, -.05, .4]], .022), ROPE); for (const [x, z] of [[-.27, -.4], [.29, -.3], [-.29, .3], [.27, .4]]) k.ball(.034, ROPE, { x, y: .006, z }, [7, 5]);
  for (let i = 0; i < 7; i++) { const x = dice.range(-.28, .28), z = dice.range(-.95, .9); k.add(stalk([x, .006 + rise(z), z], [x + .05, .02 + rise(z), z + .06], [x + dice.range(.05, .12), .015 + rise(z), z + dice.range(-.05, .16)], .007), STRAW, {}, .1); }
});

/** A tractor's back tyre, slung flat from one knot by three ropes. */
export const tyre = (): SkinRig => rig(TYRE_RIG, k => {
  const R = 1.1, BARS = 22;
  // The tube of it: square in the shoulders, hollow in the middle, with a pale line round the wall.
  const wall: readonly (readonly [number, number])[] = [[-.36, -.3], [-.31, -.43], [-.14, -.5], [.18, -.49], [.38, -.4], [.46, -.2], [.47, .2], [.38, .4], [.18, .49], [-.14, .5], [-.31, .43], [-.36, .3]];
  k.turn(wall.map(([x, y]) => [R + x, y] as const), 30, RUBBER).turn([[R - .36, .3], [R - .28, .2], [R - .28, -.2], [R - .36, -.3]], 30, 0x1d1f24);
  for (const s of [1, -1]) k.add(new THREE.RingGeometry(R + .01, R + .065, 30), 0xb9b7a6, { y: s * .506, rx: s * -Math.PI / 2 }).ring(R - .27, .035, LUG, { y: s * .44, rx: Math.PI / 2 }, [3, 24]);
  // Its tread: great bars, slantwise, first from the one side and then from the other.
  for (let i = 0; i < BARS; i++) { const up = i % 2 ? 1 : -1; k.frame({ ry: i / BARS * TURN }).block(.17, .52, .19, .035, LUG, { x: R + .465, y: up * .21, rx: up * .62 }, .08).box(.22, .11, .17, LUG, { x: R + .35, y: up * .44, z: up * -.15, rz: up * -.75 }, .08).frame(); }
  // What he sits in: a sack, slung across the hole of it from wall to wall.
  const sling = (d: number): Surf => (u, v, p) => { const x = lerp(-1.12, 1.12, u), s = Math.abs(x) / 1.12; return p.set(x, lerp(.27, .515, smooth(s * 1.25)) + d + .05 * (v - .5) ** 2 * 4 * (1 - s), -.35 + (v - .5) * lerp(.56, .34, s)); };
  k.add(sheet(sling(0), 8, 2, true), SACKING).add(sheet(sling(-.018), 8, 2), 0x8f7142); for (const s of [1, -1]) k.box(.05, .035, .4, 0x8f7142, { x: s * 1.1, y: .52, z: -.35 });
  // Three ropes, each twice round the tube of it and knotted, and all of them to the one knot overhead.
  for (let i = 0; i < 3; i++) {
    const a = Math.PI + i * TURN / 3, k0: V3 = [Math.sin(a), 0, Math.cos(a)], at = (r: number, y: number, side = 0): V3 => [k0[0] * r + k0[2] * side, y, k0[2] * r - k0[0] * side];
    for (const side of [-.05, .05]) k.add(rope(([[-.4, 0], [-.35, .38], [-.12, .535], [.2, .53], [.44, .44], [.56, .2], [.56, -.2], [.42, -.45], [.18, -.53], [-.14, -.535], [-.35, -.4]] as const).map(([x, y]) => at(R + x, y, side)), .036, true, 4, 4.4), ROPE);
    k.ball(.1, ROPE, { x: k0[0] * (R + .02), y: .59, z: k0[2] * (R + .02), sy: .8 }, [8, 6]).add(rope([at(R + .02, .58), at(R * .66, 1.24), at(R * .32, 1.92), at(.03, 2.54)], .04, false, 5, 3.4), ROPE).add(rope([at(R + .02, .6), at(R + .15, .66, .06), at(R + .24, .5, .1)], .026, false, 4), ROPE);
  }
  k.ball(.12, ROPE, { y: 2.56, sy: 1.15 }, [9, 7]).ball(.085, 0x96764a, { y: 2.46, x: .03, sy: .8 }, [8, 6]); for (const [x, z] of [[.13, .05], [-.1, .1], [-.02, -.14]]) k.add(rope([[0, 2.52, 0], [x * .9, 2.5, z * .9], [x * 1.25, 2.34, z * 1.25]], .022, false, 4), ROPE);
});

/** The drum of wire on his belt. It has a crank, so that it is seen to turn. */
export const reel = (): SkinRig => rig(REEL, k => {
  for (const y of [.012, .188]) { k.tube(.165, .165, .024, 16, WOOD, { y }); for (let i = 0; i < 5; i++) { const a = i / 5 * TURN; k.tube(.022, .022, .03, 6, 0x4a3524, { x: Math.cos(a) * .115, y, z: Math.sin(a) * .115 }); } }
  k.tube(.105, .105, .16, 14, WIRE, { y: .1 }); for (let i = 0; i < 5; i++) k.ring(.107, .013, i % 2 ? 0xb4bac0 : 0x868c94, { y: .04 + i * .03, rx: Math.PI / 2 }, [4, 16]);
  k.tube(.03, .03, .27, 7, 0x4c4f58, { y: .115 }).block(.15, .018, .035, .006, 0x4c4f58, { x: .06, y: .245 }).tube(.02, .024, .1, 7, PALE, { x: .122, y: .295 }).ball(.028, PALE, { x: .122, y: .345 }, [7, 5]).add(rope([[.06, .1, .09], [.1, .1, .04], [.1, .1, 0]], .008, false, 4), WIRE);
});

/** The last of the pumpkins, burst over his head: it has a face-sized hole in it, and his face. */
export const cap = (): SkinRig => rig(CAP, k => {
  const dice = new Dice(0x9b), R = .47, H = .4, LOBES = 11;
  // How far down it goes, all round: over his ears and down his neck, and broken off above his eyes.
  const N = 44, edge = Array.from({ length: N + 1 }, (_, i) => { const a = (i % N / N - .5) * TURN, open = smooth((1.12 - Math.abs(a)) / .32); return lerp(-.36, .33, open) + (i % 2 ? .1 : -.05) * dice.range(.6, 1.2) * (open > .02 && open < .98 ? .4 : 1); }); edge[N] = edge[0];
  const shell = (r: number): Surf => (u, v, p) => { const a = (u - .5) * TURN, y = lerp(edge[Math.round(u * N)], 1, v), w = Math.sqrt(Math.max(0, 1 - Math.abs(y) ** 2.3)), lobe = 1 - .085 * (1 - Math.abs(Math.sin(a * LOBES / 2))) ** 2 * Math.min(1, w * 1.6); return p.set(Math.sin(a) * w * R * lobe * r, -.2 + y * H * r - .05 * Math.exp(-(w * w) * 18), Math.cos(a) * w * R * .95 * lobe * r); };
  k.add(sheet(shell(1), N, 9), RIND, {}, 0, (p, c) => { const a = Math.atan2(p.x, p.z), rib = Math.abs(Math.sin(a * LOBES / 2)); if (rib < .28) c.set(RIB); else c.lerp(_c.set(0xc09a46), clamp(.12 + .3 * Math.sin(p.x * 9 + 1) * Math.sin(p.z * 8) - p.y * .7 - .12, 0, .5)); }).add(sheet(shell(.87), N, 6, true), FLESH);
  k.add(sheet((u, v, p) => shell(lerp(1, .87, v))(u, 0, p), N, 1, true), PITH);
  // Its stalk, and what was in it: strings, and a few pips on his brow.
  k.add(rope([[0, .13, 0], [.02, .24, -.01], [.08, .31, -.02], [.15, .3, .0]], .036, false, 6), 0x8c7a45); k.tube(.05, .075, .05, 7, 0x8c7a45, { y: .15 });
  for (let i = 0; i < 9; i++) { const n = Math.round(lerp(13, 31, i / 8)), p = shell(.93)(n / N, 0, new THREE.Vector3()), l = dice.range(.05, .15); k.add(stalk([p.x, p.y + .01, p.z], [p.x + dice.range(-.015, .015), p.y - l * .6, p.z + .012], [p.x + dice.range(-.02, .02), p.y - l, p.z + .004], .009, .8), i % 2 ? FLESH : PITH); if (i % 3 === 1) k.ball(.02, PITH, { x: p.x, y: p.y - l, z: p.z + .008, sy: 1.5, sz: .6 }, [6, 4]); }
});
