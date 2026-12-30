import * as THREE from 'three';
import { armOf, legOf, type V3 } from './tideBones';
import { FINGERS, KING_JOINTS, LAPPETS, SIDES } from './tideKingRig';
import { ease, share, type Ring, type RigSpec, type SkinBuilder, type Weights } from './tideProxy';

// WHAT THE KING IS MADE OF, in the grey: a blue-grey sea ogre with a great pale belly, four fingers and four toes, an
// underbite with two tusks in it and nothing on his head; and what he wears, all of it washed up: a rope of net floats and
// half a sail. His crown and his staff are things of their own (tideRegalia.ts). There is no orange on him and no cyan:
// those two belong to what the fight says.

const SKIN = '#8b96a7', PALE = '#d3d9e0', DARK = '#657087', BROW = '#434c5e', TOOTH = '#efece2', EYE = '#f4f3ee', INK = '#1d2129', MOUTH = '#3d2f3b', TONGUE = '#8f6673', ROPE = '#978e7b', SAIL = '#ddd6c6', SEAM = '#8b93a6';
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const skin = new THREE.Color(SKIN), pale = new THREE.Color(PALE), dark = new THREE.Color(DARK);

/** How much of a point at his front is belly. */
const bellied = (p: THREE.Vector3): number => ease(-.35, 1.15, p.z) * ease(1.45, 2.15, p.y) * (1 - ease(3.1, 3.85, p.y));
/** Which part of his trunk a point goes with: one sleeve from the crotch to the throat, and the belly out of the front of it. */
function trunk(p: THREE.Vector3): Weights {
  const y = p.y, a = ease(1.85, 2.5, y), b = ease(2.6, 3.25, y), c = ease(3.25, 3.9, y), n = ease(4.2, 4.55, y), h = ease(4.6, 4.85, y);
  const out: Record<string, number> = { pelvis_vol: 1 - a, spine_01: a * (1 - b), spine_02: b * (1 - c), chest_vol: c * (1 - n), neck_01: n * (1 - h), head: n * h };
  const f = bellied(p), tip = (1 - ease(.1, .95, Math.hypot(p.x, p.y - 2.62, (p.z - 1.88) * 1.2))) * .7;
  for (const k in out) out[k] *= 1 - f; out.belly_vol = f * (1 - tip); out.belly_02 = f * tip; return out;
}

/** Where one bone hands over to another there is a leaf that turns half as far: the middle of it is that one's, and the two ends of it are theirs. */
function handsOver(w: Weights, to: readonly string[], leaf: string): Weights {
  const all = to.reduce((sum, n) => sum + (w[n] ?? 0), 0), left = (2 * all - 1) ** 2, out: Record<string, number> = { [leaf]: 1 - left }; if (left > .999) return w;
  for (const n in w) if (to.includes(n) === all > .5) out[n] = w[n] * left / Math.max(all, 1 - all); return out;
}

function kingProxy(b: SkinBuilder): void {
  /** Round his mouth he is as pale as on his belly: from a stool away that is what tells his mouth from his nose. */
  const muzzle = (p: THREE.Vector3, out: THREE.Color): void => { out.copy(skin).lerp(pale, .9 * (1 - ease(.4, .72, Math.hypot(p.x, p.y - 4.62, p.z - .95)))); };
  const paint = (p: THREE.Vector3, out: THREE.Color): void => { out.copy(skin).lerp(pale, ease(.5, 1.2, p.z + .35 * ease(3.2, 2.2, p.y)) * ease(1.55, 2.05, p.y) * (1 - ease(3.5, 4.05, p.y))); };
  b.sleeve('trunk', [[1.4, -.02, .42, .38], [1.52, -.02, .82, .7], [1.7, .02, 1.06, .96], [1.9, .12, 1.25, 1.2], [2.12, .24, 1.39, 1.4], [2.36, .33, 1.47, 1.5], [2.62, .38, 1.5, 1.53], [2.88, .36, 1.48, 1.48], [3.14, .28, 1.42, 1.34], [3.38, .17, 1.35, 1.17],
    [3.6, .08, 1.29, 1.02], [3.82, .02, 1.24, .9], [4, 0, 1.15, .82], [4.16, 0, 1, .74], [4.3, .02, .78, .66], [4.42, .06, .6, .58], [4.56, .12, .53, .54], [4.74, .16, .5, .52]], 28, paint, trunk, 2.12);
  b.blob('navel', [0, 2.6, 1.895], [.12, .15, .045], DARK, 'belly_02', { segs: 12, rows: 4 });
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, m = (x: number, y: number, z: number): V3 => [x * s, y, z];
    b.blob('breast', m(.52, 3.56, .78), [.56, .36, .33], paint, share({ chest_vol: 1 }, { belly_vol: 1 }, .15), { segs: 12, rows: 6, turn: [.3, s * .4, 0] });

    // ---- arm and hand
    const root: Weights = { chest_vol: .45, [`clavicle_${S}`]: .55 }, sleeve = Object.create(b) as SkinBuilder;
    sleeve.limbShares = (...of) => { const shares = b.limbShares(...of); return p => handsOver(handsOver(shares(p), Object.keys(root), `shoulder_${S}`), [`hand_${S}`], `wrist_${S}`); };
    sleeve.limb('arm', armOf(S), { r: [[-.46, .28], [-.3, .42], [-.15, .485], [0, .5], [.2, .47], [.42, .42], [.68, .38], [.9, .35], [1.18, .345], [1.46, .375], [1.7, .36], [1.95, .3], [2.14, .255], [2.3, .25], [2.42, .25]],
      root, blend: [.36, .3, .2], segs: 14 }, (p, out) => { out.copy(skin).lerp(dark, .55 * ease(2.15, 2.75, Math.abs(p.x))); });
    const hand = b.frame(`hand_${S}`), hx = V(0, 0, 0), hy = V(0, 0, 0), hz = V(0, 0, 0); hand.extractBasis(hx, hy, hz);
    const ring = (y: number, rx: number, rz: number): Ring => ({ c: V(0, y, -.01).applyMatrix4(hand), x: hx, z: hz, rx, rz, k: 2.6 });
    b.loft('hand', [ring(.02, .24, .17), ring(.12, .31, .2), ring(.26, .38, .22), ring(.4, .39, .21), ring(.52, .36, .185), ring(.62, .29, .13)], 12, DARK, (_p, i) => { const k = Math.min(1, i / 2); return { [`hand_${S}`]: k, [`wrist_${S}`]: 1 - k }; });
    for (const [n, r] of [...FINGERS.map(n => [n, .135] as const), ['thumb', .145] as const]) {
      const k = b.at(`${n}_01_${S}`), j = b.at(`${n}_02_${S}`), on = j.clone().sub(k).normalize(), chain = b.along([`${n}_01_${S}`, `${n}_02_${S}`], .07), root = k.clone().addScaledVector(on, -.1), tip = j.clone().addScaledVector(on, .24);
      b.tube('finger', [root.toArray() as unknown as V3, tip.toArray() as unknown as V3], [[0, r * .94], [.2, r], [.55, r * 1.05], [.8, r * .95], [.93, r * .68], [1, r * .2]], DARK, p => share(chain(p), { [`hand_${S}`]: 1 }, 1 - ease(-.1, .06, on.dot(p.clone().sub(k)))), { segs: 8, steps: 7 });
    }

    // ---- leg and foot
    b.limb('leg', legOf(S), { r: [[-.3, .5], [-.08, .6], [.14, .6], [.34, .55], [.54, .48], [.73, .45], [.9, .44], [1.05, .43], [1.22, .38], [1.38, .34], [1.52, .33], [1.62, .35]], root: { pelvis_vol: 1 }, blend: [.26, .24, .11],
      segs: 13 }, (p, out) => { out.copy(skin).lerp(dark, .6 * (1 - ease(.35, 1.1, p.y))); });
    const row = (z: number, rx: number, up: number, y: number): Ring => ({ c: V(s * (.625 + z * .045), y, z), x: X, z: Y, rx, rz: Math.min(up, y), k: 2.5 });
    b.loft('foot', [row(-.42, .2, .16, .2), row(-.32, .3, .3, .3), row(-.06, .35, .44, .44), row(.2, .38, .36, .36), row(.42, .42, .27, .27), row(.58, .45, .23, .23), row(.74, .45, .2, .2), row(.86, .36, .14, .15)], 12, DARK,
      p => { const k = ease(.42, .72, p.z); return { [`foot_${S}`]: 1 - k, [`ball_${S}`]: k }; });
    // (the big one is a leaf of its own: he kicks things)
    for (const [i, x] of [.4, .6, .78, .95].entries()) { const r = i ? .125 : .165; b.blob('toe', m(x, r, .93 - .07 * Math.abs(i - .6)), [r * 1.02, r, r * 1.35], DARK, i ? `ball_${S}` : `toe_${S}`, { segs: 9, rows: 5 }); }

    // ---- face
    b.blob('eye', m(.34, 5.22, .82), .25, EYE, `eye_${S}`, { segs: 14, rows: 8 });
    b.blob('pupil', m(.33, 5.215, 1.035), [.115, .125, .05], INK, `eye_${S}`, { segs: 18, rows: 4 });
    // (each lid is half a ball, a finger's breadth over the eye, and shut off where it meets it)
    for (const [bone, up, tilt] of [[`lid_${S}`, 1, -.5], [`squint_${S}`, -1, .72]] as const) {
      const on = V(0, up, 0).applyAxisAngle(X, tilt), front = V(0, 0, 1).applyAxisAngle(X, tilt), mid = V(s * .34, 5.22, .82),
        rings = [0, .35, .75, 1.15, 1.5].map((a): Ring => ({ c: mid.clone().addScaledVector(on, .275 * Math.sin(a)), x: X, z: front, rx: .275 * Math.cos(a), rz: .275 * Math.cos(a) }));
      b.loft('lid', rings, 12, SKIN, bone, ['flat', 'round']);
    }
    b.tube('brow', [m(.09, 5.47, 1.0), m(.36, 5.54, .98), m(.7, 5.47, .74)], [[0, .075], [.3, .125], [.7, .115], [1, .04]], BROW, share({ [`brow_${S}`]: 1 }, { head_vol: 1 }, .1), { segs: 8, steps: 7, flat: .8 });
    b.blob('ear', m(.86, 5.14, .08), [.24, .17, .07], SKIN, `ear_${S}`, { turn: [0, s * .5, s * .45], segs: 10, rows: 5 });
    b.blob('cheek', m(.46, 4.86, .62), [.33, .27, .29], SKIN, `cheek_${S}`, { segs: 11, rows: 6 });
    b.tube('tusk', [m(.43, 4.72, .88), m(.52, 4.86, 1.04), m(.57, 5.02, 1.08), m(.55, 5.18, 1.03)], [[0, .1], [.4, .1], [.75, .068], [1, .015]], TOOTH, 'jaw', { segs: 8, steps: 7 });
  }
  // ---- head: a pate broad enough to come down on, and a jaw like a shovel
  b.sleeve('skull', [[4.5, .12, .52, .5], [4.66, .16, .68, .64], [4.86, .18, .76, .74], [5.08, .18, .79, .79], [5.3, .18, .78, .78], [5.5, .18, .73, .73], [5.68, .18, .62, .62], [5.8, .18, .46, .46], [5.87, .18, .27, .27],
    [5.9, .18, .1, .1]], 24, SKIN, p => { const a = ease(4.45, 4.8, p.y); return { neck_01: (1 - a) * .6, head: (1 - a) * .4, head_vol: a }; }, 2.2);
  b.blob('snout', [0, 4.98, .82], [.5, .2, .3], muzzle, 'head_vol', { segs: 14, rows: 7, k: 2.3 }); b.blob('nose', [0, 5.07, 1.1], [.25, .17, .17], DARK, 'head_vol', { segs: 12, rows: 7 });
  for (const s of [1, -1]) b.ball('nostril', [s * .1, 5.04, 1.245], .042, INK, 'head_vol', 7, 4);
  b.blob('mouth', [0, 4.8, .6], [.52, .2, .42], MOUTH, { jaw: .5, head_vol: .5 }, { segs: 12, rows: 5 }); b.blob('tongue', [0, 4.76, .7], [.32, .1, .3], TONGUE, { jaw: .8, head_vol: .2 }, { segs: 10, rows: 5 });
  b.loft('jaw', ([[.05, .5, .3, 4.72], [.26, .67, .33, 4.66], [.52, .68, .3, 4.61], [.76, .61, .27, 4.59], [.98, .48, .23, 4.6], [1.12, .3, .15, 4.63]] as const).map(([z, rx, ry, y]) => ({ c: V(0, y, z), x: X, z: Y, rx, rz: ry, k: 2.4 })),
    16, muzzle, p => { const k = ease(.02, .5, p.z); return { jaw: k, head_vol: (1 - k) * .6, neck_01: (1 - k) * .4 }; });
  for (const [i, x] of [-.24, -.08, .08, .24].entries()) b.blob('tooth', [x, 4.87, 1.02 - .03 * Math.abs(i - 1.5)], [.075, .1, .05], TOOTH, 'jaw', { k: 3, segs: 7, rows: 4 });
  b.blob('chin', [0, 4.4, .6], [.56, .2, .42], muzzle, { jaw: .45, neck_01: .55 }, { segs: 14, rows: 6 });

  // ---- what he wears
  const hang = (p: THREE.Vector3): Weights => { const f = ease(.05, .7, p.z), l = ease(.05, .55, p.x), r = ease(.05, .55, -p.x); return { chest_vol: 1 - f, floats_l: f * l, floats_r: f * r, floats_c: f * (1 - l - r) }; };
  const collar = Array.from({ length: 14 }, (_, i): V3 => { const a = i / 14 * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); return [x * 1.05, 4.22 - .38 * ease(-.4, 1, z), .12 + z * (z > 0 ? .98 : .9)]; });
  b.tube('rope', collar, .06, ROPE, hang, { segs: 6, steps: 32, loop: true });
  const FLOATS = ['#eceae0', '#8d9c92', '#b39a9d', '#e3dccb', '#7d879b', '#c6cbb9', '#efece4'];
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * .42, x = Math.sin(a), z = Math.cos(a), r = [.17, .2, .19, .25, .2, .18, .2][i], at: V3 = [x * 1.02, 4.2 - .36 * ease(-.4, 1, z) - r * .55, .14 + z * 1.0];
    b.ball('float', at, r, FLOATS[i], hang(V(...at)), 10, 6); b.blob('float', [at[0], at[1] + r * .9, at[2]], [r * .34, r * .3, r * .34], ROPE, hang(V(...at)), { segs: 7, rows: 3 });
  }

  const hips = (p: THREE.Vector3): Weights => { const f = ease(-.2, 1.1, p.z) * .55; return { pelvis_vol: 1 - f, belly_vol: f }; };
  const waist = (y: number, more: number): V3[] => Array.from({ length: 16 }, (_, i): V3 => { const a = i / 16 * Math.PI * 2; return [Math.sin(a) * (1.22 + more), y, .08 + Math.cos(a) * (1.17 + more)]; });
  b.tube('belt', waist(2.07, .03), .1, ROPE, hips, { segs: 7, steps: 32, loop: true });
  // Eight cloths of it, each over the edge of the next; two of them have lost a corner.
  for (const [i, [n, a]] of LAPPETS.entries()) for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, x = Math.sin(a) * s, z = Math.cos(a), top = b.at(`sail_${n}_01_${S}`), down = V(0, 1, 0).transformDirection(b.frame(`sail_${n}_01_${S}`)), chain = b.along([`sail_${n}_01_${S}`, `sail_${n}_02_${S}`], .16);
    const worn = [[.05, .2], [.24, .06], [.04, .16], [.2, .05]][i][s > 0 ? 0 : 1], out = i % 2 ? .03 : 0, from = V(x * out, .1, z * out).add(top), long = [.94, .98, .96, 1.04][i];
    const shares = (p: THREE.Vector3): Weights => share(chain(p), { pelvis_vol: 1 }, 1 - ease(-.1, .12, down.dot(p.clone().sub(top)))), at = (t: number): V3 => from.clone().addScaledVector(down, t).toArray() as unknown as V3;
    const cloth = { along: down.toArray() as unknown as V3, face: [x, .3, z] as V3 };
    b.plank('sail', { ...cloth, at: at(0), length: long, thick: .05, half: [[0, .5], [.4, .6], [1, .66]], snapped: worn, seed: 5 + i * 2 + (s > 0 ? 1 : 0), steps: 6, across: 4 }, SAIL, shares);
    b.plank('stripe', { ...cloth, at: at(.4), length: .1, thick: .066, half: [[0, .602], [1, .612]], steps: 1, across: 2 }, SEAM, shares);
  }
  const knot = b.at('knot'); b.blob('knot', [knot.x + .04, knot.y, knot.z + .02], [.19, .17, .19], SAIL, { knot: .5, pelvis_vol: .5 }, { segs: 9, rows: 5 });
  for (const [dx, l, seed] of [[-.1, .62, 3], [.12, .48, 8]] as const) b.plank('tie',
    { at: [knot.x + .06, knot.y - .02, knot.z + .02 + dx * .4], along: [.22 + dx, -1, .12], face: [.8, .1, .6], length: l, thick: .045, half: [[0, .07], [1, .15]], snapped: .1, seed, steps: 4, across: 3 }, SAIL, 'knot');
}

export const KING_RIG: RigSpec = { id: 'king', name: 'The king', joints: KING_JOINTS, proxy: kingProxy };
