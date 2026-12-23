// The Harbour Marlin's model: the marlin that hangs in the beach park, taken out of the park's file once, so that a level need
// not load a whole park for one fish.   node tools/enemies/extract_marlin.mjs [out.glb]
//
// The park's marlin is one closed skin of 3,030 triangles without colours, normals or bones, made to hang still. A fish that
// is 70 pixels tall and leaps past in a second wants more of everything that tells what it is, so its own surface is put
// through these steps:
//   1. taken out (Meshopt), turned round to face +Z, its loose corners joined
//   2. its fins cut off at the root, both wounds closed
//   3. the body sliced across, so that it can bend anywhere, and every slice drawn out to the plumper outline below: a longer
//      bill, a taller tail, a mouth that opens. The sail is drawn new over the foot of the old one; the small fins on its back and
//      under its tail are put on again larger, the side fins as arms. (Its whiskers and the fin at its heel are left off.)
//   4. painted: cut along the borders of the colours, so that they stay sharp at any distance
//   5. eyes, lids and tongue put in, a number for every part (the toon look draws a line round each), bones and their weights
//   6. thinned out where all the cutting left it finer than its shape is (15,800 triangles become 7,500, none a millimetre off)
// The bones are only stations along the fish: `src/enemies/leaperVisual.ts` lays them along a curve.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptEncoder } from 'meshoptimizer/meshopt_encoder.module.js';
import { MeshoptSimplifier } from 'meshoptimizer/meshopt_simplifier.module.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE = resolve(ROOT, 'public/skate/assets/beach-BNRVQRXQ.glb'), OUT = resolve(process.argv[2] ?? resolve(ROOT, 'public/enemies/marlin.glb'));

// ---------------------------------------------------------------- small tools
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, along = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
/** A smooth curve through [at, value] pairs that never overshoots them, level beyond both ends. */
function curve(...knots) {
  const slope = knots.map((k, i) => { const a = knots[i - 1], b = knots[i + 1]; if (!a) return (b[1] - k[1]) / (b[0] - k[0]); if (!b) return (k[1] - a[1]) / (k[0] - a[0]);
    const l = (k[1] - a[1]) / (k[0] - a[0]), r = (b[1] - k[1]) / (b[0] - k[0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); });
  return at => { const n = knots.length; if (at <= knots[0][0]) return knots[0][1]; if (at >= knots[n - 1][0]) return knots[n - 1][1];
    let i = 1; while (at > knots[i][0]) i++; const [x0, a] = knots[i - 1], [x1, b] = knots[i], w = x1 - x0, t = (at - x0) / w, s = 1 - t;
    return a * s * s * (1 + 2 * t) + b * t * t * (3 - 2 * t) + slope[i - 1] * w * t * s * s - slope[i] * w * t * t * s; };
}
/** Straight lines between [at, value] pairs, running on past both ends. */
const line = (...knots) => at => { let i = 1; while (i < knots.length - 1 && at > knots[i][0]) i++; const [a, b] = [knots[i - 1], knots[i]]; return b[1] + (a[1] - b[1]) * (b[0] - at) / (b[0] - a[0]); };

/** A surface: points, and triangles that share them. */
class Skin {
  constructor(points, faces) { this.p = points; this.f = faces; }
  /** Cuts it along the line where `field` changes its sign (only round triangles whose middle `where` agrees to). Points that lie
   * nearly on the line are taken to be on it. No gaps: a cut edge is cut for both of its triangles. */
  cut(field, where, near = .003) {
    const d = this.p.map(p => { const v = field(p); return Math.abs(v) < near ? 0 : v; }), made = new Map(), out = [], key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, wanted = new Set();
    for (const f of this.f) if (!where || where(this.middle(f))) for (let q = 0; q < 3; q++) if (d[f[q]] * d[f[(q + 1) % 3]] < 0) wanted.add(key(f[q], f[(q + 1) % 3]));
    const cross = (a, b) => { const k = key(a, b); if (!wanted.has(k)) return -1; let i = made.get(k); if (i === undefined) { const t = d[a] / (d[a] - d[b]); made.set(k, i = this.p.push(this.p[a].map((v, q) => mix(v, this.p[b][q], t))) - 1); } return i; };
    const far = (a, b) => Math.hypot(...sub(this.p[a], this.p[b]));
    for (const f of this.f) {
      const at = [0, 1, 2].map(q => cross(f[q], f[(q + 1) % 3])), cuts = at.filter(i => i >= 0).length;
      if (!cuts) { out.push(f); continue; }
      if (cuts === 1) { const q = at.findIndex(i => i >= 0), o = f[(q + 2) % 3]; out.push([o, f[q], at[q]], [o, at[q], f[(q + 1) % 3]]); continue; }
      const q = at.findIndex((i, n) => i >= 0 && at[(n + 2) % 3] >= 0), [o, m, n] = [f[q], f[(q + 1) % 3], f[(q + 2) % 3]], i = at[q], j = at[(q + 2) % 3];
      out.push([o, i, j]); if (far(i, n) < far(m, j)) out.push([i, m, n], [i, n, j]); else out.push([i, m, j], [m, n, j]);
    }
    this.f = out; return this;
  }
  middle(f) { return [0, 1, 2].map(q => (this.p[f[0]][q] + this.p[f[1]][q] + this.p[f[2]][q]) / 3); }
  /** The part of it that `keep` says yes to (by the middle of each triangle), as a skin of its own. */
  part(keep) {
    const names = new Map(), points = [], faces = []; for (const f of this.f) if (keep(this.middle(f))) faces.push(f.map(i => { if (!names.has(i)) names.set(i, points.push([...this.p[i]]) - 1); return names.get(i); }));
    return new Skin(points, faces);
  }
  /** Closes every open edge loop, shortest bridge first. */
  close() {
    const next = new Map(), seen = new Set(); for (const [a, b, c] of this.f) for (const [i, j] of [[a, b], [b, c], [c, a]]) seen.add(i * 1e6 + j);
    for (const [a, b, c] of this.f) for (const [i, j] of [[a, b], [b, c], [c, a]]) if (!seen.has(j * 1e6 + i)) next.set(j, i);
    while (next.size) {
      const loop = []; let at = next.keys().next().value; while (next.has(at)) { loop.push(at); const to = next.get(at); next.delete(at); at = to; }
      while (loop.length > 3) { let best = 0, least = Infinity;
        for (let i = 0; i < loop.length; i++) { const l = Math.hypot(...sub(this.p[loop[(i + loop.length - 1) % loop.length]], this.p[loop[(i + 1) % loop.length]])); if (l < least) { least = l; best = i; } }
        this.f.push([loop[(best + loop.length - 1) % loop.length], loop[best], loop[(best + 1) % loop.length]]); loop.splice(best, 1); }
      if (loop.length === 3) this.f.push(loop);
    }
    return this;
  }
  move(map) { this.p = this.p.map(p => map(p)); return this; }
  /** Evens out its bumps without letting it shrink; `how` says how freely each point may go. */
  even(rounds, how = () => 1) {
    const round = this.p.map(() => new Set()); for (const f of this.f) for (let q = 0; q < 3; q++) { round[f[q]].add(f[(q + 1) % 3]); round[f[q]].add(f[(q + 2) % 3]); }
    const free = this.p.map(p => how(p));
    for (let r = 0; r < rounds * 2; r++) { const k = r % 2 ? -.53 : .5; this.p = this.p.map((p, i) => { const n = [...round[i]]; if (!n.length || !free[i]) return p; const m = [0, 1, 2].map(q => n.reduce((s, j) => s + this.p[j][q], 0) / n.length); return p.map((v, q) => v + (m[q] - v) * k * free[i]); }); }
    return this;
  }
  /** Lowest, highest and widest of its slice at `z`. */
  slice(z) {
    const cached = (this.slices ??= new Map()).get(z); if (cached) return cached;
    let low = Infinity, high = -Infinity, wide = 0;
    for (const f of this.f) for (let q = 0; q < 3; q++) { const a = this.p[f[q]], b = this.p[f[(q + 1) % 3]], da = a[2] - z, db = b[2] - z; if (da * db > 0 || da === db) continue; const t = da / (da - db), x = mix(a[0], b[0], t), y = mix(a[1], b[1], t); low = Math.min(low, y); high = Math.max(high, y); wide = Math.max(wide, Math.abs(x)); }
    const out = [low, high, wide]; this.slices.set(z, out); return out;
  }
}

// ---------------------------------------------------------------- 1. out of the park
function parkMarlin() {
  const bytes = readFileSync(SOURCE), length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length).toString('utf8')), bin = bytes.subarray(28 + length);
  const mesh = json.meshes[json.nodes.find(node => node.name === 'marlin').mesh].primitives[0];
  const read = (index, Kind, size) => { const accessor = json.accessors[index], view = json.bufferViews[accessor.bufferView].extensions.EXT_meshopt_compression, out = new Uint8Array(view.count * view.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, view.count, view.byteStride, bin.subarray(view.byteOffset, view.byteOffset + view.byteLength), view.mode, view.filter); return new Kind(out.buffer, accessor.byteOffset, accessor.count * size); };
  const place = read(mesh.attributes.POSITION, Float32Array, 3), index = read(mesh.indices, Uint16Array, 1), names = new Map(), points = [], name = [];
  // (it hangs with its bill up +Y and its back to -Z)
  for (let i = 0; i < place.length; i += 3) { const p = [place[i], -place[i + 2], place[i + 1]], key = p.map(v => Math.round(v * 5000)).join(); if (!names.has(key)) names.set(key, points.push(p) - 1); name.push(names.get(key)); }
  const faces = []; for (let i = 0; i < index.length; i += 3) { const f = [name[index[i]], name[index[i + 1]], name[index[i + 2]]]; if (new Set(f).size === 3) faces.push(f); }
  return new Skin(points, faces);
}

// ---------------------------------------------------------------- 2. the fins taken off
/** Where each fin grows out of the body: above 0 is fin. (Park units.) */
const box = (z, from, to) => Math.min(z - from, to - z);
const FINS = {
  sail: ([, y, z]) => Math.min(y - line([-.35, .088], [-.3, .092], [-.2, .098], [-.1, .1], [0, .101], [.1, .122], [.2, .146], [.3, .164], [.36, .176], [.43, .185])(z), box(z, -.345, .43)),
  back: ([, y, z]) => Math.min(y - .078, box(z, -.575, -.405)),
  keel: ([, y, z]) => Math.min(line([-.3, -.158], [-.25, -.174], [-.2, -.19], [-.1, -.205])(z) - y, box(z, -.33, -.1)),
  heel: ([, y, z]) => Math.min(-.082 - y, box(z, -.56, -.42)),
  hair: ([, y, z]) => Math.min(line([.1, -.226], [.25, -.224], [.3, -.218], [.36, -.203], [.42, -.186])(z) - y, box(z, -.3, .42)),
  side: ([x, y, z]) => { const low = line([0, -.218], [.2, -.22], [.3, -.215], [.4, -.188])(z), high = line([0, .125], [.2, .155], [.4, .18])(z), wide = line([0, .111], [.1, .118], [.2, .123], [.3, .121], [.37, .122])(z);
    return Math.min((Math.hypot(x / wide, (y - (low + high) / 2) / ((high - low) / 2)) - 1.05) * .11, box(z, .02, .372), -.02 - y); },
};

// ---------------------------------------------------------------- 3. the new outline
/** Along the fish, bill to +Z: the park's units to metres. */
const LONG = curve([-.952, -1.34], [-.8, -1.06], [-.66, -.84], [-.3, -.43], [0, -.05], [.3, .31], [.5, .55], [.66, .78], [.7, .87], [.78, 1.08], [.949, 1.56]);
const JAW = curve([.6, .69], [.66, .78], [.7, .86], [.78, 1], [.81, 1.04]);
/** Its back, its belly, and half its width, in metres from its middle line. */
const TOP = curve([-.86, .072], [-.7, .092], [-.5, .162], [-.3, .262], [-.1, .358], [.1, .422], [.28, .436], [.45, .4], [.6, .32], [.7, .25], [.78, .2]);
const LOW = curve([-.86, -.072], [-.7, -.095], [-.5, -.178], [-.3, -.285], [-.1, -.38], [.1, -.425], [.3, -.41], [.5, -.342], [.65, -.255], [.78, -.16]);
const WIDE = curve([-.86, .045], [-.7, .072], [-.5, .14], [-.3, .222], [-.1, .3], [.1, .345], [.3, .352], [.5, .32], [.65, .25], [.78, .16]);
/** The heights that tell the pieces of the head apart: chin, lips, crown. In the park's units, and what becomes of them in metres. */
const HEAD = { chin: curve([.5, -.161], [.55, -.134], [.6, -.104], [.66, -.066], [.7, -.04], [.78, -.01], [.81, 0]), lip: curve([.5, .012], [.63, .012], [.66, .02], [.7, .015], [.78, .005], [.81, .003]),
  palate: curve([.5, .012], [.63, .012], [.66, .06], [.7, .105], [.78, .155], [.949, .262]), crown: curve([.5, .161], [.55, .152], [.6, .149], [.66, .159], [.7, .17], [.78, .198], [.949, .278]) };
const BILL = { low: curve([.73, 0], [.78, .015], [.87, .04], [1.08, .07], [1.3, .098], [1.56, .13]), high: curve([.73, .235], [.78, .205], [.87, .175], [1.08, .16], [1.3, .158], [1.56, .152]), wide: curve([.73, .195], [.78, .16], [.87, .11], [1.08, .066], [1.3, .044], [1.56, .012]) };
const CHIN = { low: curve([.69, -.22], [.78, -.155], [.86, -.108], [1, -.055], [1.04, -.035]), high: curve([.69, 0], [.78, -.006], [.86, -.012], [1, -.018], [1.04, -.02]), wide: curve([.69, .21], [.78, .148], [.86, .105], [1, .055], [1.04, .025]) };
const inJaw = ([, y, z]) => z > .628 && y < line([.62, .012], [.66, .04], [.7, .06], [.82, .08], [.95, .1])(z);
/** Whether a point of the finished head is below the lips, and whether it belongs to the lower jaw. */
const below = ([, y, z]) => z > .6 && y < line([.7, .003], [.78, .004], [.87, .014], [1.05, .022])(z), lowerJaw = p => p[2] > .73 && below(p);
/** How round a slice of the trunk is: between an ellipse and a box. */
const ROUND = 2.25;

function shapeBody(skin) {
  const upper = skin.part(p => !inJaw(p)), lower = skin.part(inJaw);
  return skin.move(p => {
    const [x, y, z] = p, to = LONG(z), scale = (v, a, b, A, B) => A + (v - a) / (b - a) * (B - A);
    if (z < -.66) { // the tail, taller and broader
      const [low, high, wide] = skin.slice(-.66), up = y - .03, t = smooth(-.66, -.74, z);
      return [mix(x / wide * WIDE(-.84), x * 1.7, t), mix((y - (low + high) / 2) / ((high - low) / 2) * .072, up * (up > 0 ? 1.86 : 2.75), t), to];
    }
    // The trunk is drawn round: only where a point lies round its slice is kept, not the bumps.
    const [low, high, wide] = skin.slice(z), a = Math.atan2((y - (low + high) / 2) / ((high - low) / 2), x / (wide || 1)), c = Math.cos(a), s = Math.sin(a), r = (Math.abs(c) ** ROUND + Math.abs(s) ** ROUND) ** (-1 / ROUND);
    const trunk = [WIDE(to) * c * r, (s > 0 ? TOP(to) : -LOW(to)) * s * r, to], t = smooth(.5, .58, z); if (!t) return trunk;
    // The head keeps its own shape, drawn out between chin, lips and crown.
    let head; if (z <= .63) { const lip = HEAD.lip(z); head = [x / wide * WIDE(to), y > lip ? scale(y, lip, HEAD.crown(z), 0, TOP(to)) : scale(y, HEAD.chin(z), lip, LOW(to), 0), to]; }
    else if (inJaw(p)) { const at = JAW(z); head = [x / (lower.slice(z)[2] || .01) * CHIN.wide(at), scale(y, HEAD.chin(z), HEAD.lip(z), CHIN.low(at), CHIN.high(at)), at]; }
    else head = [x / (upper.slice(z)[2] || .01) * BILL.wide(to), scale(y, HEAD.palate(z), HEAD.crown(z), BILL.low(to), BILL.high(to)), to];
    return t === 1 ? head : [0, 1, 2].map(q => mix(trunk[q], head[q], t));
  });
}
/** The sail. The park's is a low ridge with one point; this one is drawn new over the same foot: how high it stands over the back,
 * a dip between every two of its rays, and how it leans back. */
const SAIL = { first: -.5, ray: .17, broad: .012, high: curve([-.52, .05], [-.44, .18], [-.3, .36], [-.12, .53], [.06, .64], [.2, .67], [.3, .6], [.38, .42], [.45, .14], [.48, .03]), lean: .34, rows: 5 };
const sailHigh = z => SAIL.high(z) * (1 - .16 * Math.abs(Math.sin((z - SAIL.first) / SAIL.ray * Math.PI)) ** 1.2);
const onRay = z => Math.abs(((z - SAIL.first) / SAIL.ray + 50.5) % 1 - .5) * SAIL.ray < SAIL.broad + .001;
function makeSail() {
  const at = [-.525]; for (let k = 0; k < 6; k++) for (const off of [-SAIL.broad, SAIL.broad, .034, .06, .085, .11, .136]) { const z = SAIL.first + k * SAIL.ray + off; if (z < .475) at.push(z); } at.push(.478);
  const points = [], faces = [], foot = [], id = (c, r, side) => (c * (SAIL.rows + 1) + r) * 2 + side;
  at.forEach(z => { const ray = onRay(z); for (let r = 0; r <= SAIL.rows; r++) for (const k of [1, -1]) { const t = r / SAIL.rows, h = t * sailHigh(z); points.push([k * (ray ? .024 : .017) * (1 - .6 * t), TOP(z) - .035 + h, z - h * SAIL.lean]); foot.push(z); } });
  for (let c = 0; c + 1 < at.length; c++) { for (let r = 0; r < SAIL.rows; r++) faces.push([id(c, r, 0), id(c, r + 1, 0), id(c + 1, r, 0)], [id(c + 1, r, 0), id(c, r + 1, 0), id(c + 1, r + 1, 0)], [id(c, r, 1), id(c + 1, r, 1), id(c, r + 1, 1)], [id(c + 1, r, 1), id(c + 1, r + 1, 1), id(c, r + 1, 1)]);
    const r = SAIL.rows; faces.push([id(c, r, 0), id(c, r, 1), id(c + 1, r, 0)], [id(c + 1, r, 0), id(c, r, 1), id(c + 1, r, 1)]); }
  for (const [c, turn] of [[0, 1], [at.length - 1, 0]]) for (let r = 0; r < SAIL.rows; r++) { const [i, j] = turn ? [0, 1] : [1, 0]; faces.push([id(c, r, i), id(c, r, j), id(c, r + 1, i)], [id(c, r + 1, i), id(c, r, j), id(c, r + 1, j)]); }
  return Object.assign(new Skin(points, faces), { foot });
}
/** Where each side fin grows out (the left one), which way it points, and its length. */
const SIDE = { root: [.31, -.13, .27], span: unit([.74, -.34, -.58]), long: .66, broad: 3 };
/** Puts a fin on again, larger. Gives back where its points were on the park's fish. */
function shapeFin(name, skin) {
  const base = line([-.3, -.158], [-.25, -.174], [-.2, -.19], [-.1, -.205]);
  for (let z = -.6; z < .44; z += .03) skin.cut(p => p[2] - z);
  const park = skin.p;
  if (name === 'side') { // a blade that lies along the flank, set out sideways like an arm
    const chord = unit(sub([0, 0, 1], SIDE.span.map(v => v * SIDE.span[2]))), thick = cross(SIDE.span, chord), way = [unit([.68, .73, 0]), unit([.73, -.68, 0])];
    skin.move(([x, y, z]) => { const flip = Math.sign(x), t = (.372 - z) / .29, d = sub([Math.abs(x), y, 0], [mix(.128, .2, clamp(t)), mix(-.082, -.12, clamp(t)), 0]), c = dot(d, way[0]) * SIDE.broad * (1 + .25 * Math.sin(clamp(t) * Math.PI)), w = dot(d, way[1]) * 1.9;
      const p = along(along(along(SIDE.root, SIDE.span, t * SIDE.long), chord, c - .1 * t * t), thick, w); return [p[0] * flip, p[1], p[2]]; }); return park;
  }
  skin.move(([x, y, z]) => { const to = LONG(z);
    if (name === 'back') { const h = (y - .078) * 3.4; return [x * 1.6, TOP(to) - .02 + h, to - h * .35]; }
    const h = (base(z) - y) * 1.9; return [x * 1.8, LOW(to) + .03 - h, to - h * .15]; }); return park;
}

// ---------------------------------------------------------------- 4. the paint
const PAINT = { back: '#22379c', bar: '#4f6be0', stripe: '#ffc53a', belly: '#f4e9c2', bill: '#ffd27a', gill: '#151f66', sail: '#fb6b58', ray: '#ffc53a', tail: '#fb6b58', mouth: '#8e2338', tongue: '#ff8f7a', white: '#fffdf4', black: '#141526', lid: '#4f6be0' };
/** The line between back and belly, how broad the stripe under it is, and the corner of its smile. */
const border = curve([-.9, .0], [-.6, -.015], [-.2, -.06], [.2, -.1], [.5, -.04], [.7, .03], [.9, .07]), stripe = curve([-.95, .022], [-.8, .035], [-.4, .062], [.1, .072], [.34, .06]), smile = curve([.5, .07], [.58, .032], [.66, .008], [.74, .002], [.81, .004]);
const gill = ([, y, z]) => .37 - 1.1 * (y + .02) ** 2 - z;
/** What is painted on the body, first match first: inside where every one of its `edges` is above 0. The body is cut along each. */
const near = (from, to) => ([, , z]) => z > from && z < to, barWide = ([, y, z]) => clamp((y - border(z) - .09) * .2, 0, .037);
const SIGNS = [
  { name: 'mouth', where: near(.45, .86), edges: [([, y, z]) => y - smile(z) + .012, ([, y, z]) => smile(z) + .012 - y, ([, , z]) => z - .5, ([, , z]) => .81 - z] },
  { name: 'tail', where: near(-1.2, -.7), edges: [([, y, z]) => y * y * .3 - z - .93] },
  { name: 'bill', where: near(.7, 1), edges: [([, y, z]) => z - .82 - (y - .1) * .6] },
  { name: 'gill', where: near(.1, .45), edges: [gill, p => .024 - gill(p), ([, y]) => y + .3, ([, y]) => .27 - y] },
  { name: 'stripe', where: near(-1, .45), edges: [([, y, z]) => border(z) - y, ([, y, z]) => y - border(z) + stripe(z), p => gill(p) - .024] },
  ...[-.66, -.46, -.26, -.06, .14].map(at => ({ name: 'bar', where: ([, y, z]) => Math.abs(z + y * .4 - at) < .09 && y > border(z) + .06 && gill([0, y, z]) > .03, edges: [p => barWide(p) - (p[2] + p[1] * .4 - at), p => barWide(p) + (p[2] + p[1] * .4 - at), p => gill(p) - .03] })),
  { name: 'back', where: near(-1, .9), edges: [([, y, z]) => y - border(z)] },
];

// ---------------------------------------------------------------- 5. eyes, tongue, parts, bones
/** Where the bones stand. Those along the body lie on its middle line, the sail's along its foot. */
const BONES = { tail: [0, 0, -1], back4: [0, 0, -.8], back3: [0, 0, -.58], back2: [0, 0, -.36], back1: [0, 0, -.14], chest: [0, 0, .08], neck: [0, 0, .3], head: [0, 0, .52],
  tailUp: [0, .05, -.94], tailDown: [0, -.05, -.94], jaw: [0, -.03, .58], bill: [0, .1, .92], billTip: [0, .12, 1.24], tongue: [0, -.045, .8],
  ...Object.fromEntries([-.46, -.28, -.1, .08, .26, .42].map((z, i) => ['sail' + i, [0, TOP(z) - .035, z]])),
  finLeft: SIDE.root, finRight: [-SIDE.root[0], SIDE.root[1], SIDE.root[2]], ...Object.fromEntries([['Left', 1], ['Right', -1]].flatMap(([side, k]) => ['eye', 'pupil', 'lid'].map(name => [name + side, [.222 * k, .16, .575]]))) };
const NAMES = Object.keys(BONES), EYE = .15;
/** Shares of the two bones round `z`, soft at both, so that a bend has no corners. */
const between = (names, z) => { let i = 1; while (i < names.length - 1 && z > BONES[names[i]][2]) i++; const a = names[i - 1], b = names[i], t = smooth(BONES[a][2], BONES[b][2], z); return [[a, 1 - t], [b, t]]; };
const SPINE = NAMES.slice(0, 8), NOSE = ['head', 'bill', 'billTip'], SAILS = NAMES.filter(name => name.startsWith('sail'));
const share = (list, name, t) => [...list.map(([n, w]) => [n, w * (1 - t)]), [name, t]];
const HOLDS = {
  body: ([x, y, z], jaw) => {
    if (z > .52) { const drop = smooth(.54, .8, z) * mix(smooth(0, -.1, y), 1, smooth(.7, .8, z)); return jaw || (y < 0 && z < .74) ? [['head', 1 - drop], ['jaw', drop]] : z > .8 ? between(NOSE, Math.max(z, .8)) : [['head', 1]]; }
    const list = between(SPINE, z); return z < -.86 ? share(list, y > 0 ? 'tailUp' : 'tailDown', smooth(.06, .42, Math.abs(y))) : list; },
  sail: (p, base) => between(SAILS, base), back: (p, base) => between(SPINE, base), keel: (p, base) => between(SPINE, base),
  left: () => [['finLeft', 1]], right: () => [['finRight', 1]],
};

/** A round shell about `middle`: rings from its pole (`up`) down to `reach` radians, `size` along x, y, z. */
function shell(middle, size, up, reach, around, rings) {
  const u = unit(up), side = unit(cross(Math.abs(u[1]) < .9 ? [0, 1, 0] : [0, 0, 1], u)), front = cross(u, side), points = [], faces = [], whole = reach > 3.1;
  for (let r = 0; r <= rings; r++) for (let a = 0; a < around; a++) { const t = reach * r / rings, q = a / around * Math.PI * 2, d = [0, 1, 2].map(i => u[i] * Math.cos(t) + (side[i] * Math.cos(q) + front[i] * Math.sin(q)) * Math.sin(t)); points.push(middle.map((v, i) => v + d[i] * size[i])); }
  for (let r = 0; r < rings; r++) for (let a = 0; a < around; a++) { const i = r * around + a, j = r * around + (a + 1) % around; if (r) faces.push([i, i + around, j]); if (!(whole && r === rings - 1)) faces.push([j, i + around, j + around]); }
  return new Skin(points, faces);
}

const out = { place: [], normal: [], colour: [], part: [], joints: [], weights: [], index: [] }, known = new Map();
const linear = hex => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
let parts = 0;
/** Adds a skin: one number for the line round it, a colour for every triangle, its bones; corners sharper than `crease` stay sharp. */
function add(skin, colour, hold, { crease = 50, normal, same = false, soft = 0 } = {}) {
  const part = same ? parts - 1 : parts++, flat = skin.f.map(f => cross(sub(skin.p[f[1]], skin.p[f[0]]), sub(skin.p[f[2]], skin.p[f[0]]))), at = skin.p.map(() => []), edge = Math.cos(crease * Math.PI / 180);
  skin.f.forEach((f, t) => f.forEach((i, q) => { const a = unit(sub(skin.p[f[(q + 1) % 3]], skin.p[i])), b = unit(sub(skin.p[f[(q + 2) % 3]], skin.p[i])); at[i].push([unit(flat[t]), Math.acos(clamp(dot(a, b), -1, 1)) * Math.min(1, Math.hypot(...flat[t]) * 4000)]); }));
  // (evened out with the points round it, so that the border between light and shadow runs clean)
  let whole = at.map((list, i) => normal?.(skin.p[i]) ?? unit(list.reduce((s, [m, w]) => along(s, m, w), [0, 0, 0]))); const round = skin.p.map(() => new Set()); if (soft) for (const f of skin.f) for (const i of f) for (const j of f) if (i !== j) round[i].add(j);
  for (let k = 0; k < soft; k++) whole = whole.map((n, i) => normal?.(skin.p[i]) ?? unit([...round[i]].reduce((s, j) => dot(whole[j], n) > .5 ? along(s, whole[j], .6) : s, n)));
  skin.f.forEach((f, t) => { if (Math.hypot(...flat[t]) < 1e-9) return; const own = unit(flat[t]), paint = colour(skin.middle(f), own, f), rgb = linear(PAINT[paint]);
    for (const i of f) { const p = skin.p[i], n = soft && dot(whole[i], own) > .35 ? whole[i] : unit(at[i].reduce((s, [m, w]) => dot(m, own) > edge ? along(s, m, w) : s, [0, 0, 0])), key = [part, paint, i, ...n.map(v => Math.round(v * 40))].join(); let v = known.get(key);
      if (v === undefined) { known.set(key, v = out.part.push(part) - 1); out.place.push(...p); out.normal.push(...n); out.colour.push(...rgb, 1);
        const list = hold(p, i).filter(([, w]) => w > .002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = list.reduce((a, [, w]) => a + w, 0), bytes = list.map(([, w]) => Math.round(w / sum * 255)); bytes[0] += 255 - bytes.reduce((a, b) => a + b, 0);
        for (let q = 0; q < 4; q++) { out.joints.push(list[q] ? NAMES.indexOf(list[q][0]) : 0); out.weights.push(bytes[q] ?? 0); } }
      out.index.push(v); } });
}

/** The way the drawn outline faces at a point of the trunk. */
function trunkNormal([x, y, z]) {
  const e = .01, high = y > 0 ? TOP : v => -LOW(v), W = WIDE(z), H = high(z), a = (Math.abs(x) / W) ** ROUND, b = (Math.abs(y) / H) ** ROUND;
  return unit([Math.sign(x) * a / Math.max(Math.abs(x), 1e-4), Math.sign(y) * b / Math.max(Math.abs(y), 1e-4), -a / W * (WIDE(z + e) - WIDE(z - e)) / 2 / e - b / H * (high(z + e) - high(z - e)) / 2 / e]);
}

async function make() {
  await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
  const fish = parkMarlin(); for (const field of Object.values(FINS)) fish.cut(field, undefined, .002);
  const isFin = p => Object.keys(FINS).find(name => FINS[name](p) > 0), fin = name => fish.part(p => isFin(p) === name).close();
  const body = fish.part(p => !isFin(p)).close(); for (let z = -.74; z < .94; z += z > .68 ? .06 : .045) body.cut(p => p[2] - z);
  shapeBody(body); body.even(6, ([, y, z]) => smooth(.44, .56, z) * (1 - smooth(.66, .74, z)));
  for (const { edges, where } of SIGNS) for (const edge of edges) body.cut(edge, where);
  const inMouth = (m, n) => m[2] > .725 && m[2] < .985 && (below(m) ? n[1] > .5 && m[1] > -.05 : m[1] < .085 && n[1] < -.6);
  const paint = (m, n) => inMouth(m, n) ? 'mouth' : SIGNS.find(({ name, edges, where }) => !(name !== 'mouth' && below(m)) && (name === 'tail' || name === 'bill' ? m[2] < -.7 || m[2] > .7 : where(m)) && edges.every(edge => edge(m) > 0))?.name ?? 'belly';
  add(body, paint, p => HOLDS.body(p, lowerJaw(p)), { normal: (p, own) => p[2] > -.82 && p[2] < .5 ? trunkNormal(p) : undefined, crease: 62, soft: 10 });
  const sail = makeSail(); add(sail, (m, n, f) => f.every(i => onRay(sail.foot[i])) ? 'ray' : 'sail', (p, i) => HOLDS.sail(p, sail.foot[i]), { crease: 40 });
  for (const name of ['back', 'keel']) { const skin = fin(name), park = shapeFin(name, skin); add(skin, () => 'sail', (p, i) => HOLDS[name](p, LONG(park[i][2])), { crease: 40 }); }
  const sides = fin('side'); shapeFin('side', sides); add(sides.part(p => p[0] > 0), () => 'bar', HOLDS.left, { crease: 40 }); add(sides.part(p => p[0] < 0), () => 'bar', HOLDS.right, { crease: 40 });
  for (const [side, k] of [['Left', 1], ['Right', -1]]) { const at = BONES['eye' + side], look = [k, .06, .42];
    add(shell(at, [EYE, EYE, EYE], look, Math.PI, 24, 12), () => 'white', () => [['eye' + side, 1]], { crease: 180 });
    add(shell(at, [EYE * 1.015, EYE * 1.015, EYE * 1.015], look, .56, 22, 3), () => 'black', () => [['pupil' + side, 1]], { crease: 180, same: true });
    add(shell(at, [EYE * 1.03, EYE * 1.03, EYE * 1.03], [k, .42, .72], .17, 10, 2), () => 'white', () => [['pupil' + side, 1]], { crease: 180, same: true });
    add(shell(at, [EYE * 1.09, EYE * 1.09, EYE * 1.09], [0, 1, 0], Math.PI / 2, 24, 6), () => 'lid', () => [['lid' + side, 1]], { crease: 180 }); }
  add(shell([0, -.045, .86], [.062, .022, .13], [0, 1, 0], Math.PI, 12, 6), () => 'tongue', () => [['tongue', 1]], { crease: 180 });
  write();
}

// ---------------------------------------------------------------- the file
/** How far the thinned surface may lie from the one drawn above, in metres: a fifth of a pixel at eight metres. */
const FINE = .001;
function write() {
  // (all that cutting leaves far more triangles than the shape needs. Only what lies flat is taken out: no corner that stays is
  // moved, nor are the borders of the colours)
  const all = new Float32Array(out.place), [index] = MeshoptSimplifier.simplify(new Uint32Array(out.index), all, 3, 0, FINE / MeshoptSimplifier.getScale(all, 3)), count = out.part.length;
  const [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true), sorted = (list, size, Kind) => { const to = new Kind(unique * size); for (let i = 0; i < count; i++) if (remap[i] !== 0xffffffff) for (let q = 0; q < size; q++) to[remap[i] * size + q] = list[i * size + q]; return to; };
  const place = sorted(out.place, 3, Float32Array), normal = new Int8Array(unique * 4), n = sorted(out.normal, 3, Float32Array); for (let i = 0; i < unique; i++) for (let q = 0; q < 3; q++) normal[i * 4 + q] = Math.round(n[i * 3 + q] * 127);
  const colour = sorted(out.colour.map(v => Math.round(v * 65535)), 4, Uint16Array), joints = sorted(out.joints, 4, Uint8Array), weights = sorted(out.weights, 4, Uint8Array), part = new Uint8Array(unique * 4), p = sorted(out.part, 1, Uint8Array); p.forEach((v, i) => { part[i * 4] = v; });
  const inverse = new Float32Array(NAMES.length * 16); NAMES.forEach((name, i) => { for (let q = 0; q < 4; q++) inverse[i * 16 + q * 5] = 1; BONES[name].forEach((v, q) => { inverse[i * 16 + 12 + q] = -v; }); });
  const views = [], accessors = [], chunks = []; let bytes = 0, loose = 0;
  const store = (data, stride, amount, mode, accessor, target) => { const raw = new Uint8Array(data.buffer, data.byteOffset, data.byteLength), packed = Buffer.from(mode ? MeshoptEncoder.encodeGltfBuffer(raw, amount, stride, mode) : raw), view = { buffer: mode ? 1 : 0, byteOffset: mode ? loose : bytes, byteLength: raw.length, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), ...(target ? { target } : {}) };
    if (mode) { view.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: bytes, byteLength: packed.length, byteStride: stride, count: amount, mode } }; loose += Math.ceil(raw.length / 4) * 4; }
    chunks.push(packed, Buffer.alloc((4 - packed.length % 4) % 4)); bytes += Math.ceil(packed.length / 4) * 4; views.push(view); return accessors.push({ bufferView: views.length - 1, count: amount, ...accessor }) - 1; };
  const least = [0, 1, 2].map(q => Math.min(...Array.from({ length: unique }, (_, i) => place[i * 3 + q]))), most = [0, 1, 2].map(q => Math.max(...Array.from({ length: unique }, (_, i) => place[i * 3 + q])));
  const attributes = { POSITION: store(place, 12, unique, 'ATTRIBUTES', { componentType: 5126, type: 'VEC3', min: least, max: most }, 34962), NORMAL: store(normal, 4, unique, 'ATTRIBUTES', { componentType: 5120, normalized: true, type: 'VEC3' }, 34962),
    COLOR_0: store(colour, 8, unique, 'ATTRIBUTES', { componentType: 5123, normalized: true, type: 'VEC4' }, 34962), _PART: store(part, 4, unique, 'ATTRIBUTES', { componentType: 5121, type: 'SCALAR' }, 34962),
    JOINTS_0: store(joints, 4, unique, 'ATTRIBUTES', { componentType: 5121, type: 'VEC4' }, 34962), WEIGHTS_0: store(weights, 4, unique, 'ATTRIBUTES', { componentType: 5121, normalized: true, type: 'VEC4' }, 34962) };
  const indices = store(new Uint16Array(index), 2, index.length, 'TRIANGLES', { componentType: 5123, type: 'SCALAR' }, 34963), inverseBindMatrices = store(inverse, 64, NAMES.length, null, { componentType: 5126, type: 'MAT4' });
  const json = { asset: { version: '2.0', generator: 'tools/enemies/extract_marlin.mjs', extras: { source: 'marlin in skate/assets/beach-BNRVQRXQ.glb' } }, extensionsUsed: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired: ['EXT_meshopt_compression', 'KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ name: 'HarbourMarlin', children: [1, ...NAMES.map((_, i) => i + 2)] }, { name: 'marlin', mesh: 0, skin: 0 }, ...NAMES.map(name => ({ name, translation: BONES[name] }))], skins: [{ joints: NAMES.map((_, i) => i + 2), skeleton: 0, inverseBindMatrices }],
    meshes: [{ name: 'marlin', primitives: [{ attributes, indices, material: 0 }] }], materials: [{ name: 'marlin', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .7 } }], accessors, bufferViews: views, buffers: [{ byteLength: bytes }, { byteLength: loose, extensions: { EXT_meshopt_compression: { fallback: true } } }] };
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]), file = Buffer.alloc(28); file.write('glTF', 0); file.writeUInt32LE(2, 4); file.writeUInt32LE(28 + head.length + bytes, 8); file.writeUInt32LE(head.length, 12); file.writeUInt32LE(0x4e4f534a, 16); file.writeUInt32LE(bytes, 20); file.writeUInt32LE(0x004e4942, 24);
  mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, Buffer.concat([file.subarray(0, 20), head, file.subarray(20), ...chunks]));
  console.log(`${OUT}: ${index.length / 3} triangles, ${unique} vertices, ${parts} parts, ${NAMES.length} bones, ${((28 + head.length + bytes) / 1024).toFixed(1)} KB; ${least.map(v => v.toFixed(2))} .. ${most.map(v => v.toFixed(2))} m`);
}
await make();
