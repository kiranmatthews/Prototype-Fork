// The bowler: a skeleton about 110 m tall, set like a puppet. A pose is a set of joint angles, or of points (poses.mjs); the bones are drums and blobs.
// His own frame: he looks along +Z, +Y is up, +X is his LEFT. Angles in degrees: [pitch about X, yaw about Y, roll about Z],
// laid on in the order roll, pitch, yaw, relative to the bone before. Pitch + bends a bone hanging down towards the back.
import { Body, rad, shade, hash } from './kit.mjs';

export const SKULL = 11.5; // metres from the middle of his skull to its rim: the last boulder is this very head
const DRAWN = 12.4; // the same as it is drawn below, at scale 1
const M = { id: () => [1, 0, 0, 0, 1, 0, 0, 0, 1], mul: (a, b) => Array.from({ length: 9 }, (_, i) => { const r = Math.floor(i / 3), c = i % 3; return a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; }),
  of: (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z] };
const rx = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [1, 0, 0, 0, c, -s, 0, s, c]; }, ry = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, rz = d => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const euler = ([x = 0, y = 0, z = 0] = []) => M.mul(ry(y), M.mul(rx(x), rz(z)));
const add = (a, b) => a.map((v, i) => v + b[i]);

/** Bone lengths in metres. */
export const BONES = { femur: 31, tibia: 29, foot: 13, hip: 8.5, lumbar: 15, chest: 27, neck: 7, clavicle: 17, humerus: 27, ulna: 24, palm: 7, finger: 8.5 };
/** Height of his hip joints over the ground when he stands straight. */
export const HIP = BONES.femur + BONES.tibia + 2.5;

/** Every joint of a pose in world space. `at`: the ground under his pelvis; `yaw`: where he looks (0: along +Z, 90: along +X). */
export function joints(pose, { at = [0, 0, 0], yaw = 0, scale = 1 } = {}) {
  const J = {}, root = ry(yaw), put = (name, parent, offset, angles) => { const p = parent ? J[parent] : { p: [0, 0, 0], m: M.id() }; J[name] = { p: add(p.p, M.of(p.m, offset)), m: M.mul(p.m, euler(angles)) }; };
  const B = BONES, a = k => pose[k] ?? [0, 0, 0];
  put('pelvis', null, [pose.shift?.[0] ?? 0, HIP + (pose.shift?.[1] ?? 0), pose.shift?.[2] ?? 0], a('pelvis')); put('lumbar', 'pelvis', [0, 5, 0], a('lumbar')); put('chest', 'lumbar', [0, B.lumbar, 0], a('chest'));
  put('neck', 'chest', [0, B.chest, 0], a('neck')); put('head', 'neck', [0, B.neck, 1.5], a('head'));
  for (const [k, e] of [['L', 1], ['R', -1]]) {
    put('hip' + k, 'pelvis', [e * B.hip, -2, 0], a('hip' + k)); put('knee' + k, 'hip' + k, [0, -B.femur, 0], a('knee' + k)); put('ankle' + k, 'knee' + k, [0, -B.tibia, 0], a('ankle' + k));
    put('shoulder' + k, 'chest', [e * B.clavicle, B.chest - 3, 0], a('shoulder' + k)); put('elbow' + k, 'shoulder' + k, [0, -B.humerus, 0], a('elbow' + k)); put('wrist' + k, 'elbow' + k, [0, -B.ulna, 0], a('wrist' + k));
  }
  for (const j of Object.values(J)) { j.p = add(M.of(root, j.p).map(v => v * scale), at); j.m = M.mul(root, j.m); }
  J.scale = scale; return J;
}
/** A point in the frame of a joint, in world space. */
export const from = (J, joint, offset) => add(J[joint].p, M.of(J[joint].m, offset.map(v => v * J.scale)));

/** A tapered shaft between two world points, with six sides. */
export function shaft(b, p, q, r0, r1, colour, sides = 6) {
  const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d) || 1, w = d.map(v => v / l), ref = Math.abs(w[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = [w[1] * ref[2] - w[2] * ref[1], w[2] * ref[0] - w[0] * ref[2], w[0] * ref[1] - w[1] * ref[0]], n = Math.hypot(...u), a = u.map(v => v / n), c = [w[1] * a[2] - w[2] * a[1], w[2] * a[0] - w[0] * a[2], w[0] * a[1] - w[1] * a[0]];
  const v = [], idx = []; for (const [o, r] of [[p, r0], [q, r1]]) for (let k = 0; k < sides; k++) { const t = k * 2 * Math.PI / sides; v.push(o.map((x, i) => x + (Math.cos(t) * a[i] + Math.sin(t) * c[i]) * r)); }
  for (let k = 0; k < sides; k++) { const m = (k + 1) % sides; idx.push(k, m, sides + m, k, sides + m, sides + k); } for (let k = 1; k < sides - 1; k++) idx.push(0, k + 1, k, sides, sides + k, sides + k + 1);
  b.add(v, idx, colour);
}
/** A long bone: a waisted shaft with a knob at each end. */
function bone(b, p, q, r, colour, seed, S = 1, lean = false) { if (lean) { shaft(b, p, q, r * 1.05 * S, r * .95 * S, colour, 5); for (const [k, o] of [[0, p], [1, q]]) b.blob(o, [r * 1.9 * S, r * 1.7 * S, r * 1.9 * S], colour, seed + k, .12); return; } const mid = p.map((v, i) => (v + q[i]) / 2); shaft(b, p, mid, r * 1.25 * S, r * .78 * S, colour); shaft(b, mid, q, r * .78 * S, r * 1.2 * S, colour); for (const [k, o] of [[0, p], [1, q]]) b.blob(o, [r * 1.9 * S, r * 1.7 * S, r * 1.9 * S], shade(colour, .06), seed + k, .12); }

/** The skull as plain shapes: a crown, a face with two hollows, cheekbones, a jaw that opens by `jaw` degrees. */
function skull(b, J, colour, dark, { jaw = 0, glow, d = b, lean = false } = {}) {
  const tone = lean ? c => c : shade, S = J.scale, at = o => from(J, 'head', o), q = (pts, c, into = b) => { const v = pts.map(at), i = []; for (let k = 1; k < v.length - 1; k++) i.push(0, k, k + 1); into.add(v, i, c); };
  // The crown: rings of eight round the brain-pan, open where the face sits.
  const ring = (y, rx0, rz0, z = 0, n = 10) => Array.from({ length: n }, (_, k) => { const t = k * 2 * Math.PI / n; return [Math.sin(t) * rx0, y, Math.cos(t) * rz0 + z]; });
  const rings = [ring(4, 7.4, 8, -1.2), ring(8, 9.6, 10.6, -1), ring(14, 10.6, 11.8, -.6), ring(19, 9, 10, -.6), ring(22.6, 5, 5.6, -.6)];
  for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < 10; k++) { const m = (k + 1) % 10; q([rings[r][k], rings[r][m], rings[r + 1][m], rings[r + 1][k]], tone(colour, (hash('sk', r, k) - .5) * .1)); }
  q(rings[4], tone(colour, .08));
  // Hollows and teeth lie just in front of it.
  for (const e of [-1, 1]) { q([[e * 1.7, 13.2, 11.7], [e * 7.2, 14.8, 9.2], [e * 7.8, 10.6, 9.2], [e * 5, 8.4, 11], [e * 2, 9.2, 11.7]], dark, d); if (glow) q([[e * 3.4, 12.2, 11.9], [e * 5.4, 12.6, 11.1], [e * 5.4, 10.4, 11.1], [e * 3.4, 10, 11.9]], glow, d); bone(b, at([e * 8.6, 8, 5]), at([e * 5, 6.4, 9.6]), 1, colour, 's' + e, S, lean); }
  q([[-1.3, 6.8, 12], [1.3, 6.8, 12], [0, 9.4, 12]], dark, d);
  const teeth = (y0, y1, z, open) => { for (let k = 0; k < 7; k++) { const x = -4.8 + k * 1.37, w = 1.12, zz = z - Math.abs(x + w / 2) * .22; const T = o => { const [px, py, pz] = o, a = rad(open), dy = py - 7, dz = pz + 1; return [px, 7 + dy * Math.cos(a) - dz * Math.sin(a), -1 + dy * Math.sin(a) + dz * Math.cos(a)]; }; q([[x, y0, zz], [x + w, y0, zz], [x + w, y1, zz], [x, y1, zz]].map(T), tone(colour, .12)); } };
  teeth(3.6, 5.8, 11.3, 0); teeth(1, 3.2, 11, jaw);
  const T = o => { const [px, py, pz] = o, a = rad(jaw), dy = py - 7, dz = pz + 1; return [px, 7 + dy * Math.cos(a) - dz * Math.sin(a), -1 + dy * Math.sin(a) + dz * Math.cos(a)]; };
  for (const e of [-1, 1]) shaft(b, at(T([e * 7.6, 5.5, 0])), at(T([e * 4.6, .4, 9.4])), 1.5 * S, 1.3 * S, colour); shaft(b, at(T([-4.8, .4, 9.6])), at(T([4.8, .4, 9.6])), 1.5 * S, 1.5 * S, colour);
}

/** A pose given as points: metres forward, to his right and up over his soles, for each joint (see poses.mjs). `at` is the ground under him, `yaw` where he looks.
 * `face`: [pitch down, yaw to his right, roll to his right] of the head against that. */
export function placed(P, { at = [0, 0, 0], yaw = 0, k = 1, face = P.face ?? [0, 0, 0] } = {}) {
  const S = .82 * k, root = ry(yaw), w = ([f, r, h]) => add(M.of(root, [-r * k, h * k, f * k]), at), sub = (a, b) => a.map((v, i) => v - b[i]), len = a => Math.hypot(...a) || 1, unit = a => a.map(v => v / len(a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const front = M.of(root, [0, 0, 1]), left = M.of(root, [1, 0, 0]), basis = (y, hint) => { let z = sub(hint, y.map(v => v * dot(hint, y))); z = len(z) < .05 ? unit(cross(left, y)) : unit(z); const x = cross(y, z); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
  const J = { scale: S }, G = Object.fromEntries(Object.entries(P).filter(([, v]) => Array.isArray(v) && v.length === 3 && typeof v[0] === 'number').filter(([n]) => n !== 'face').map(([n, v]) => [n, w(v)]));
  const spine = unit(sub(G.neck, G.chest)), across = unit(sub(G.shoulderL, G.shoulderR)), ahead = cross(across, spine), low = G.neck.map((v, i) => v - spine[i] * BONES.chest * S), hips = unit(sub(low, G.pelvis));
  J.pelvis = { p: G.pelvis, m: basis(hips, front) }; J.chest = { p: low, m: basis(spine, ahead) }; J.lumbar = { p: add(G.pelvis, hips.map(v => v * 5 * S)), m: basis(hips, front) }; J.lumbar.top = low; J.neck = { p: G.neck, m: basis(spine, ahead) };
  const h = euler([face[0], -face[1], -face[2]]); if (G.head) { const m = M.mul(root, h); J.head = { m, p: add(G.head, M.of(m, [0, -11.4, .6]).map(v => v * SKULL / DRAWN * k)) }; }
  for (const [n, e] of [['L', 1], ['R', -1]]) { const hip = from(J, 'pelvis', [e * 8.5, -2, 0]), knee = G['knee' + n], ankle = G['ankle' + n], sh = G['shoulder' + n], el = G['elbow' + n], wr = G['wrist' + n];
    J['hip' + n] = { p: hip }; if (knee) { J['knee' + n] = { p: knee }; const shin = unit(sub(ankle, knee)), flat = P['foot' + n] ? unit(M.of(root, [-P['foot' + n][1], P['foot' + n][2], P['foot' + n][0]])) : unit([front[0], Math.min(0, shin[1] * .1), front[2]]); J['ankle' + n] = { p: ankle, m: basis(unit(add([0, 1, 0], flat.map(v => -v * dot([0, 1, 0], flat)))), flat) }; }
    J['shoulder' + n] = { p: sh }; const arm = unit(sub(wr, el)), palm = P['palm' + n] ? unit(M.of(root, [-P['palm' + n][1], P['palm' + n][2], P['palm' + n][0]])) : ahead; J['elbow' + n] = { p: el, m: basis(arm.map(v => -v), palm) }; J['wrist' + n] = { p: wr, m: basis(arm.map(v => -v), palm) }; }
  return J;
}

/** Draws a posed giant into one body. `pose` is a set of angles, or of points (it then has a `pelvis` with a height). `head: false` leaves it off; `hold`: a stone in his right hand; `rack`: how many stones are left in his ribs. */
export function giant(name, pose, { at, yaw = 0, scale = 1, color = '#d9cfb6', dark = '#141019', glow, head = true, hold, rack = 0, face, jaw, lean = false } = {}) {
  const points = !!pose.points, b = new Body(name, { color }), d = lean ? new Body(`${name}, hollows`, { color: dark }) : b, J = points ? placed(pose, { at, yaw, k: scale, ...(face ? { face } : {}) }) : joints(pose, { at, yaw, scale }), B = BONES, S = J.scale, P = k => J[k].p, c = lean ? () => color : (k, w = .1) => shade(color, (hash(name, k) - .5) * w), N = lean ? 4 : 6;
  for (const k of ['L', 'R']) { const e = k === 'L' ? 1 : -1;
    if (J['knee' + k]) { bone(b, P('hip' + k), P('knee' + k), 2.3, c('f' + k), 'f' + k, S, lean); bone(b, P('knee' + k), P('ankle' + k), 1.9, c('t' + k), 't' + k, S, lean);
    for (const [x, z] of lean ? [[0, 12]] : [[-2.2, 11], [0, 12.4], [2.2, 11]]) shaft(b, from(J, 'ankle' + k, [x * .4, -1, -2]), from(J, 'ankle' + k, [x, -2.2, z]), (lean ? 2.8 : 1.5) * S, (lean ? 2 : 1) * S, c('o' + k), N); }
    bone(b, P('shoulder' + k), P('elbow' + k), 2, c('h' + k), 'h' + k, S, lean);
    for (const x of [-1.1, 1.1]) shaft(b, from(J, 'elbow' + k, [x, 0, 0]), from(J, 'wrist' + k, [x * .8, 0, 0]), 1.15 * S, .9 * S, c('u' + k), N); b.blob(P('elbow' + k), [3 * S, 3 * S, 3 * S], c('e' + k), 'e' + k, .12); b.blob(P('wrist' + k), [2.4 * S, 2 * S, 2.4 * S], c('w' + k), 'w' + k, .12);
    shaft(b, from(J, 'chest', [0, B.chest - 2.5, 3]), P('shoulder' + k), 1.2 * S, 1.3 * S, c('c' + k), N);
    // The hand: five rays from the wrist, each bent by `grip` (0 flat, 1 a fist).
    const H = points ? 1.22 : 1, g = (pose['grip' + k] ?? .25) * 82; for (let f = 0; f < 5; f++) { const thumb = f === 4, x = thumb ? e * -3.4 : -3 + f * 2, a0 = thumb ? 25 : g * .45, root = [x * .45, -1, 0], knuckle = [x, -B.palm * (thumb ? .55 : 1), thumb ? 2.4 : 0], dir = d => [thumb ? e * -.45 : 0, -Math.cos(rad(d)), Math.sin(rad(d))];
      const mid = knuckle.map((v, i) => v + dir(a0)[i] * B.finger * .52), tip = mid.map((v, i) => v + dir(a0 + g * (thumb ? .5 : 1))[i] * B.finger * .48); const w = o => from(J, 'wrist' + k, o.map(v => v * H)); if (lean) { shaft(b, w(root), w(knuckle.map((v, i) => i === 1 ? v - 1 : v)), .9 * S, 1.05 * S, c(), 4); shaft(b, w(knuckle), w(mid.map((v, i) => (v + tip[i]) / 2)), 1.05 * S, .7 * S, c(), 4); continue; } shaft(b, w(root), w(knuckle), .85 * S, .95 * S, c(k + f)); shaft(b, w(knuckle), w(mid), 1 * S, .85 * S, c(k + f, .16)); shaft(b, w(mid), w(tip), .85 * S, .6 * S, c(k + f)); }
  }
  // Pelvis, spine and ribs.
  for (const e of [-1, 1]) { shaft(b, from(J, 'pelvis', [e * 1.5, 1, -1]), from(J, 'pelvis', [e * 11, 7, 1]), 3 * S, 2.6 * S, c('p' + e), N); shaft(b, from(J, 'pelvis', [e * 11, 7, 1]), P(e > 0 ? 'hipL' : 'hipR'), 2.6 * S, 2.8 * S, c('q' + e), N); shaft(b, from(J, 'pelvis', [e * 7, -3, 2]), from(J, 'pelvis', [0, -4.5, 4]), 1.7 * S, 1.7 * S, c('r' + e), N); }
  const column = (j, y0, y1, n) => { for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * (i + .5) / n; shaft(b, from(J, j, [0, y - (y1 - y0) / n * .42, -2]), from(J, j, [0, y + (y1 - y0) / n * .42, -2]), 2.3 * S, 2.1 * S, c(j + i, .14), lean ? 4 : 5); if (!lean) shaft(b, from(J, j, [0, y, -3]), from(J, j, [0, y - 1, -6.4]), .9 * S, .5 * S, c(j + 's' + i), 4); } };
  column('pelvis', 1, 6, 1); column('lumbar', 0, J.lumbar.top ? Math.hypot(...J.lumbar.top.map((v, i) => v - J.lumbar.p[i])) / S : B.lumbar, 4); column('chest', 0, B.chest, lean ? 4 : 6); column('neck', 0, B.neck, 2);
  shaft(b, from(J, 'chest', [0, 8, 10.6]), from(J, 'chest', [0, B.chest - 3, 8]), 1.7 * S, 2 * S, c('st'), N);
  for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { const y = B.chest - 4 - i * 4.1, w = 10.5 + 3.6 * Math.sin((i + 1) / 7 * Math.PI) + (i > 3 ? 1 : 0), d = 9.5 - Math.abs(i - 2) * .5, end = i > 4 ? .55 : 1;
    const arc = t => { const a = Math.PI * (t * end); return from(J, 'chest', [e * Math.sin(a) * w, y - t * 3.4 + 1.5, -3 - Math.cos(a) * -0 + (t < .5 ? -2 + t * 6 : 1 + (t - .5) * 16) * d / 9.5]); }; const n = lean ? 2 : 4; if (lean && i === 5) continue; for (let k = 0; k < n; k++) shaft(b, arc(k / n), arc((k + 1) / n), (lean ? 1.2 : .95) * S, (lean ? 1.1 : .9) * S, c('r' + i + e), lean ? 3 : 4); }
  if (head && J.head) skull(b, { scale: points ? SKULL / DRAWN * scale : S, head: J.head }, color, dark, { jaw: jaw ?? pose.jaw ?? 0, glow, d, lean });
  // What he still has to throw lies in his ribs: big dark ones, and one pale one that is smaller.
  [[0, 5, -1.5, 5.4], [-5.2, 11, 0, 5], [4.6, 13.5, -1, 5.2], [-1.5, 19, -1, 4.8]].slice(0, rack).forEach(([x, y, z, r], i) => d.blob(from(J, 'chest', [x, y, z]), [r * S, r * S, r * S], lean ? dark : shade('#4a4660', (hash('rack', i) - .5) * .16), 'rack' + i, .05));
  if (hold) { const { r, color: stone = '#4a4652' } = hold, o = hold.at ?? from(J, 'wristR', [0, -B.palm - r * .55, r * .8]); b.blob(o, [r, r, r], stone, 'ball', .03); }
  return { body: b, darks: d === b ? null : d, J };
}
/** His head by itself, wherever it is: `at` is its middle, `yaw` and `pitch` where it looks. */
export function headAt(name, { at, yaw = 0, pitch = 0, roll = 0, jaw = 12, scale = 1, color = '#d9cfb6', dark = '#141019', glow = '#ff7a1c' } = {}) {
  const q = scale * SKULL / DRAWN, b = new Body(name, { color }), m = M.mul(ry(yaw), M.mul(rx(pitch), rz(roll))), J = { scale: q, head: { m, p: add(at, M.of(m, [0, -11.4 * q, .6 * q])) } }; skull(b, J, color, dark, { jaw, glow }); return b;
}
/** The body as level parts: scenery that a bolt named `seen` shows (or that is always there). */
export const stage = (g, seen, extra = {}) => [g.body, g.darks].filter(b => b?.parts.length).flatMap(b => b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, ...(seen ? { seen } : {}), ...extra }));
