// DOES A TOON SKATEPARK HOLD TOGETHER? Reads a level's data and looks for what a rider would trip over or an eye would
// catch on. No browser and no game: a second or two.
//
//   node tools/check-toon-park.mjs [level id, a .ts or a .json] [--only limits,lines,edges,cracks,backs,coplanar,floating,traps]
//                                  [--box x0,z0,x1,z1] [--top 12] [--json out.json]
//                                  [--where name]  every place of the backs and same-plane pairs with this in their name
//
//   limits    what the level format allows, and what is wanted of it
//   lines     copings without a wall, trip wires (a line on top of a plain bank), lips of 43 to 57 degrees, short run-outs,
//             lines in the ground or high over it, lines that run into a body (it takes him in with it)
//   edges     open edges: cracks, panes that end in the air, hollow backs (above the sea, where they can be seen)
//   cracks    narrow gaps between two plates of the ground: what lies under them shines through
//   backs     surfaces whose back can be seen (nothing is drawn there, and nothing stops him)
//   coplanar  two surfaces in one plane (they flicker)
//   floating  bodies that touch nothing and stand on nothing
//   traps     ground from which he cannot get back to the spawn on foot, holes in the ground, and gaps a step wide with
//             nothing under them (under a roof too)
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** A level's data from its id, its module or a JSON file. (A module may export the data, or a function that makes it.) */
export async function levelData(source) {
  const file = [source, join(ROOT, source), join(ROOT, 'src/levels', `${source}.ts`), join(ROOT, 'src/levels', `${source}.json`)].find(f => /\.(ts|json)$/.test(f) && existsSync(f));
  if (!file) throw new Error(`No level at ${source}`); if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
  const out = join(tmpdir(), `level-${process.pid}-${Date.now()}.mjs`);
  await build({ entryPoints: [file], outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
  try { const m = await import(pathToFileURL(out).href), found = m.default ?? Object.values(m).find(v => typeof v === 'function' || v?.components); return typeof found === 'function' ? await found() : found; } finally { rmSync(out, { force: true }); }
}

/** Everything found wrong with a park, by kind, with its numbers; `say` writes it out as it goes. */
export function checkToonPark(data, { only, top: TOP = 12, where, box, say: write = () => {} } = {}) {
const want = k => !only || only.includes(k), out = {}, marks = [], inBox = (x, z) => !box || x >= box[0] && z >= box[1] && x <= box[2] && z <= box[3];
const sea = data.toonPark?.water?.length ? Math.max(...data.toonPark.water.map(w => w.y)) : -Infinity, f1 = n => n.toFixed(1);
const say = (title, list, text) => { write(`\n${title}: ${list.length ? list.length : 'none'}`); for (const q of list.slice(0, TOP)) write('  ' + text(q)); if (list.length > TOP) write(`  ... and ${list.length - TOP} more`); };

// ---- every triangle of the park in level metres
const pos = [], tris = [], parts = data.components.filter(c => c.t === 'mesh' && c.vertices), others = {};
for (const c of data.components) others[c.t] = (others[c.t] ?? 0) + 1;
const add = (c, corners, faces, body, seen, solid, again) => { const first = pos.length / 3; for (const p of corners) pos.push(...p); for (let i = 0; i < faces.length; i += 3) tris.push({ a: first + faces[i], b: first + faces[i + 1], c: first + faces[i + 2], part: c, body, seen, solid, again }); };
const names = new Map((data.groups ?? []).map((g, i) => [g.id ?? i, g.nm ?? '']));
// (one that stands in many places is looked at in the first of them; in the others it is only there. What gives way or moves, `wreck`, is seen but never counted on: nobody may need it to
// get out of anywhere)
for (const c of parts) for (const [again, [px, py, pz, turn, size = 1]] of [[0, 0, 0, 0], ...(c.copies ?? [])].entries()) {
  const v = c.vertices, a = ((c.yaw ?? 0) + turn) * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), s = (c.s ?? [1, 1, 1]).map(k => k * size), corners = [];
  for (let i = 0; i < v.length; i += 3) { const x = v[i] * s[0], z = v[i + 2] * s[2]; corners.push([c.p[0] + px + x * cs + z * sn, c.p[1] + py + v[i + 1] * s[1], c.p[2] + pz - x * sn + z * cs]); }
  add(c, corners, c.indices, `${names.get(c.grp) ?? c.grp ?? ''}/${c.nm ?? '?'}`, c.invisible !== true && c.paint !== undefined && c.visible !== false, c.solid !== false && !c.wreck, again > 0);
}
const T = tris.length, P = new Float64Array(pos), N = new Float64Array(T * 3), AREA = new Float64Array(T), p = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
tris.forEach((t, i) => { const [ax, ay, az] = p(t.a), [bx, by, bz] = p(t.b), [cx, cy, cz] = p(t.c), x = (by - ay) * (cz - az) - (bz - az) * (cy - ay), y = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), z = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), l = Math.hypot(x, y, z); AREA[i] = l / 2; N.set(l ? [x / l, y / l, z / l] : [0, 0, 0], i * 3); });
const tree = pick => { // (a tree over some of the triangles; `ids` says which)
  const ids = []; tris.forEach((t, i) => { if (AREA[i] > 1e-7 && pick(t, i)) ids.push(i); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(ids.flatMap(i => [tris[i].a, tris[i].b, tris[i].c])), 1));
  return { ids, bvh: ids.length ? new MeshBVH(g, { indirect: true }) : null };
};
const solid = tree(t => t.solid), seen = tree(t => t.seen), ray = new THREE.Ray(), D = THREE.DoubleSide;
/** All hits along a ray, nearest first: {d, i (triangle), y, front}. */
const hits = (tr, o, d, far = Infinity) => { ray.origin.set(...o); ray.direction.set(...d); return tr.bvh.raycast(ray, D, 0, far).map(h => { const i = tr.ids[h.faceIndex]; return { d: h.distance, i, x: h.point.x, y: h.point.y, z: h.point.z, front: N[i * 3] * d[0] + N[i * 3 + 1] * d[1] + N[i * 3 + 2] * d[2] < 0 }; }).sort((a, b) => a.d - b.d); };
const first = (tr, o, d, far = Infinity) => { ray.origin.set(...o); ray.direction.set(...d); const h = tr.bvh.raycastFirst(ray, D, 0, far); if (!h) return null; const i = tr.ids[h.faceIndex]; return { d: h.distance, i, x: h.point.x, y: h.point.y, z: h.point.z, front: N[i * 3] * d[0] + N[i * 3 + 1] * d[1] + N[i * 3 + 2] * d[2] < 0 }; };
/** Triangles within `r` of a point (but for those `skip` names): [{i, d}] */
const sphere = new THREE.Sphere(), near3 = new THREE.Vector3(), at3 = new THREE.Vector3();
const near = (tr, q, r, skip) => { const found = []; sphere.set(at3.set(...q), r); tr.bvh.shapecast({ intersectsBounds: b => b.intersectsSphere(sphere), intersectsTriangle: (t, k) => { const i = tr.ids[k]; if (skip?.(i)) return false; t.closestPointToPoint(at3, near3); const d = near3.distanceTo(at3); if (d <= r) found.push({ i, d }); return false; } }); return found; };
/** The ground a board would find under a point: the highest solid surface at or below y + up. */
const ground = (x, z, y, up = .6) => { const h = first(solid, [x, y + up, z], [0, -1, 0]); return h && h.front ? h : null; };

// ---- numbers
const lines = data.components.filter(c => c.t === 'rail' && !c.wreck), nodesOf = c => { const q = c.pts ? c.pts.map(([x, z, , y]) => [c.p[0] + x, c.p[1] + (y ?? 0), c.p[2] + z]) : (() => { const l = (c.len ?? 12) / 2, a = (c.yaw ?? 0) * Math.PI / 180; return [[c.p[0] - Math.sin(a) * l, c.p[1], c.p[2] - Math.cos(a) * l], [c.p[0] + Math.sin(a) * l, c.p[1], c.p[2] + Math.cos(a) * l]]; })(); return c.closed ? [...q, q[0]] : q; };
const long = q => { let l = 0; for (let i = 1; i < q.length; i++) l += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1], q[i][2] - q[i - 1][2]); return l; };
/** Points every `step` along a line: {p, d (its direction on the plan), s} */
const along = (q, step) => { const r = [], L = long(q); let s = 0, next = Math.min(step, L) / 2; for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), f = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; while (l && next <= s + l) { const k = (next - s) / l; r.push({ p: [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k), d: [(b[0] - a[0]) / f, (b[2] - a[2]) / f], s: next }); next += step; } s += l; } return r; };
{
  let flat = 0, gentle = 0, steep = 0, plan = 0, beach = 0; tris.forEach((t, i) => { if (!t.solid || !t.seen) return; const y = N[i * 3 + 1], a = AREA[i]; if (y <= .02) return; if (/sand/.test(t.part.paint ?? '')) { beach += a * y; return; } plan += a * y; if (y > .996) flat += a * y; else if (y > .9) gentle += a * y; else steep += a * y; });
  const cop = lines.filter(c => c.coping).map(c => long(nodesOf(c))), rail = lines.filter(c => !c.coping).map(c => long(nodesOf(c))), sum = l => l.reduce((a, b) => a + b, 0), json = JSON.stringify(data).length, big = Math.max(0, ...parts.map(c => Math.max(c.vertices.length / 3, c.indices.length / 3)));
  out.numbers = { triangles: T, vertices: pos.length / 3, components: data.components.length, groups: data.groups?.length ?? 0, json, biggest: big, copings: cop.length, copingMetres: sum(cop), rails: rail.length, railMetres: sum(rail), ground: plan, flat: flat / plan, gentle: gentle / plan, steep: steep / plan, beach };
  write(`triangles ${T}, vertices ${pos.length / 3}, parts ${data.components.length} (${Object.entries(others).map(([k, v]) => `${k} ${v}`).join(', ')}), zones ${data.groups?.length ?? 0}, JSON ${(json / 1e6).toFixed(2)} MB`);
  write(`copings ${cop.length} / ${sum(cop).toFixed(0)} m (longest ${cop.sort((a, b) => b - a).slice(0, 5).map(v => v.toFixed(0)).join(', ')}), rails and edges ${rail.length} / ${sum(rail).toFixed(0)} m; ground ${plan.toFixed(0)} m2: flat ${(100 * flat / plan).toFixed(0)}%, gentle ${(100 * gentle / plan).toFixed(0)}%, steep ${(100 * steep / plan).toFixed(0)}%; sand ${beach.toFixed(0)} m2`);
  if (want('limits')) {
    const bad = []; if (T > 275000) bad.push(`${T} triangles (275,000 wanted, 400,000 allowed)`); if (pos.length / 3 > 400000) bad.push('more than 400,000 vertices'); if (big > 4096) bad.push(`a part of ${big} vertices or triangles (4,096 allowed)`); if (json > 6e6) bad.push(`${(json / 1e6).toFixed(2)} million characters (6 wanted: the browser keeps an edited copy packed, to about a seventh, but an edit writes all of it out)`); if (data.components.length > 4000) bad.push(`${data.components.length} parts (4,000 wanted, 10,000 allowed)`); if ((data.groups?.length ?? 0) > 512) bad.push('more than 512 zones');
    if (![...P].every(Number.isFinite)) bad.push('corners that are not numbers'); const thin = tris.filter((t, i) => AREA[i] < 1e-7).length; if (thin > T * .01) bad.push(`${thin} triangles without area`);
    say('LIMITS broken', bad, q => q); out.limits = bad;
  }
}

// ---- lines
if (want('lines')) {
  const bare = [], trips = [], odd = [], low = [], runs = [], loose = [], buried = [], into = [];
  // (inside a closed body most of what stands round one shows its back)
  const ROUND = Array.from({ length: 12 }, (_, i) => [Math.sin(i * Math.PI / 6), .02, Math.cos(i * Math.PI / 6)]), within = (x, y, z) => { let n = 0; for (const d of ROUND) { const h = first(solid, [x, y, z], d, 14); if (h && !h.front) n++; } return n >= 8; };
  const spans = (list, key, step) => { // neighbouring faults become one: {name, from, to, metres, ...}
    const o = []; for (const q of list) { const l = o.at(-1); if (l && l.line === q.line && q.s - l.last <= step * 2.1 && (key === undefined || l[key] === q[key])) { l.last = q.s; l.to = q.p; l.metres = l.last - l.s + step; l.worst = q.worst !== undefined ? Math.max(l.worst, q.worst) : undefined; } else o.push({ ...q, last: q.s, from: q.p, to: q.p, metres: step }); } return o.sort((a, b) => b.metres - a.metres);
  };
  lines.forEach((c, line) => {
    const q = nodesOf(c), name = `${names.get(c.grp) ?? ''}/${c.nm ?? '?'}`, step = 1, L = long(q);
    for (const { p: [x, y, z], d: [dx, dz], s } of along(q, step)) {
      if (!inBox(x, z)) continue;
      // heights of the ground beside the line: to the right (a coping's wall side) and to the left
      const side = (k, off) => { const g = ground(x - dz * off * k, z + dx * off * k, y, .35); return g ? g.y - y : -99; };
      if (c.coping) {
        const a = side(1, .06), b = side(1, .3), e = side(1, .9), deck = side(-1, .35);
        // the wall's slope just under the lip, from the first .35 m down it, seen from 1.4 m in front of it
        const h = first(solid, [x - dz * 1.4, y - .22, z + dx * 1.4], [dz, 0, -dx], 1.9), h2 = first(solid, [x - dz * 1.4, y - .5, z + dx * 1.4], [dz, 0, -dx], 1.9), gentle = b < -.02 && b > -.4;
        if (b < -40 || b > -.02 && e > -.05 || !gentle && (!h || !h.front || Math.abs(h.d - 1.4) > .5)) bare.push({ line, name, s, p: [x, y, z] });
        else {
          if (h && h2) { const slope = Math.atan2(.28, h.d - h2.d) * 180 / Math.PI; if (slope > 42 && slope < 58) odd.push({ line, name, s, p: [x, y, z], worst: slope }); }
          let foot = 0; for (const o of [1, 2, 3, 4, 6, 8, 10]) foot = Math.min(foot, side(1, o) < -40 ? 0 : side(1, o)); if (foot > -.95) low.push({ line, name, s, p: [x, y, z] });
          if (deck > .3) buried.push({ line, name, s, p: [x, y, z], worst: deck });
        }
        void a;
      } else {
        const under = Math.max(side(1, 0), side(1, .12), side(-1, .12));
        for (const k of [1, -1]) { // a bank that climbs to the line: a wire across it
          const a = side(k, .15), b = side(k, .4), e = side(k, .68), i = ground(x - dz * .4 * k, z + dx * .4 * k, y, .35)?.i, vert = i !== undefined && tris[i].part.vert;
          if (!vert && a < -.02 && b < a - .03 && e < b - .03 && a > -.2 && e < -.25 && e > -1.1) trips.push({ line, name, s, p: [x, y, z], side: k });
        }
        if (under < -1.9 && Math.max(side(1, .5), side(-1, .5)) < -1.9) loose.push({ line, name, s, p: [x, y, z], worst: -under });
        if (Math.max(side(1, .3), side(-1, .3)) > .12) buried.push({ line, name, s, p: [x, y, z], worst: Math.max(side(1, .3), side(-1, .3)) });
      }
    }
    // does he go into something with it, or right after it?
    for (const { p: [x, y, z], s } of along(q, .5)) if (inBox(x, z) && within(x, y + .55, z)) into.push({ line, name, s, p: [x, y, z] });
    if (!c.closed && L > 2) for (const [a, b, at] of [[q[0], q[1], -1], [q.at(-1), q.at(-2), L + .5]]) {
      const l = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1; for (const o of [.3, .8]) { const x = a[0] + (a[0] - b[0]) / l * o, z = a[2] + (a[2] - b[2]) / l * o; if (inBox(x, z) && within(x, a[1] + .55, z)) into.push({ line, name, s: at < 0 ? -o : L + o, p: [x, a[1], z] }); }
    }
    // what stands in the way where he comes off
    if (!c.closed && L > 4) for (const end of [0, 1]) {
      const a = end ? q.at(-1) : q[0], b = end ? q.at(-2) : q[1], l = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1, d = [(a[0] - b[0]) / l, (a[2] - b[2]) / l]; if (!inBox(a[0], a[2])) continue;
      let room = 15; for (const off of [0, -1.2, 1.2]) { let y = a[1]; for (let s = .5; s < 15; s += .5) { const x = a[0] + d[0] * s - d[1] * off, z = a[2] + d[1] * s + d[0] * off, w = first(solid, [x, y + 1, z], [d[0], 0, d[1]], .5); if (w && Math.abs(N[w.i * 3 + 1]) < .5) { room = Math.min(room, s); break; } const g = ground(x, z, y, 1.2); if (!g) break; if (N[g.i * 3 + 1] < .45 && g.y > y + .3) { room = Math.min(room, s); break; } y = Math.max(g.y, y - .6); } }
      if (room < 10) runs.push({ line, name, p: a, worst: room, end });
    }
  });
  const place = q => `(${q.from.map(v => v.toFixed(0)).join(', ')}) to (${q.to.map(v => v.toFixed(0)).join(', ')})`;
  const lists = { bare: spans(bare, undefined, 1), trips: spans(trips, 'side', 1), odd: spans(odd, undefined, 1), low: spans(low, undefined, 1).filter(q => q.metres > 3), loose: spans(loose, undefined, 1).filter(q => q.metres > 12), buried: spans(buried, undefined, 1).filter(q => q.metres > 1.5), into: spans(into.sort((a, b) => a.line - b.line || a.s - b.s), undefined, .5), runs: runs.sort((a, b) => a.worst - b.worst) };
  say('COPINGS WITHOUT A WALL on their right', lists.bare, q => `${q.name}: ${f1(q.metres)} m, ${place(q)}`);
  say('TRIP WIRES (a line on top of a plain bank: crown 1.2, or no line, or vert)', lists.trips, q => `${q.name}: ${f1(q.metres)} m, ${place(q)}`);
  say('LIPS OF 43-57 DEGREES with a coping (behave at random)', lists.odd, q => `${q.name}: ${f1(q.metres)} m up to ${q.worst.toFixed(0)} deg, ${place(q)}`);
  say('COPINGS over walls lower than 1 m', lists.low, q => `${q.name}: ${f1(q.metres)} m, ${place(q)}`);
  say('LINES IN THE GROUND or under a deck', lists.buried, q => `${q.name}: ${f1(q.metres)} m, ground ${q.worst.toFixed(2)} m over the line, ${place(q)}`);
  say('LINES THAT RUN INTO A BODY, or end before one', lists.into, q => `${q.name}: ${f1(q.metres)} m, ${place(q)}`);
  say('RAILS HIGH OVER THE GROUND (over 1.9 m for more than 12 m: only fine if meant)', lists.loose, q => `${q.name}: ${f1(q.metres)} m, ${f1(q.worst)} m up, ${place(q)}`);
  say('SHORT RUN-OUTS (less than 10 m open past an end)', lists.runs, q => `${q.name}: ${f1(q.worst)} m past (${q.p.map(v => v.toFixed(0)).join(', ')})`);
  out.lines = Object.fromEntries(Object.entries(lists).map(([k, l]) => [k, l.map(q => ({ name: q.name, metres: q.metres, worst: q.worst, at: q.from ?? q.p }))]));
  for (const q of lists.trips) marks.push([q.from, 'trip']); for (const q of lists.bare) marks.push([q.from, 'bare']); for (const q of lists.runs) marks.push([q.p, 'run']);
}

// ---- open edges
const weld = new Map(), id = i => { const k = `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`; let n = weld.get(k); if (n === undefined) weld.set(k, n = weld.size); return n; };
const W = new Int32Array(pos.length / 3); for (let i = 0; i < W.length; i++) W[i] = id(i);
const group = list => { const m = new Map(); for (const q of list) { const g = m.get(q.key) ?? { key: q.key, sum: 0, n: 0, best: null }; g.sum += q.size; g.n++; if (!g.best || q.size > g.best.size) g.best = q; m.set(q.key, g); } return [...m.values()].sort((a, b) => b.sum - a.sum); };
if (want('edges')) {
  const edges = new Map();
  tris.forEach((t, i) => { if (!t.seen || AREA[i] < 1e-7) return; for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const u = W[a], v = W[b]; if (u === v) continue; const k = u < v ? `${u},${v}` : `${v},${u}`, e = edges.get(k); if (e) e.n++; else edges.set(k, { n: 1, a, b, i }); } });
  const open = [];
  for (const e of edges.values()) {
    if (e.n > 1) continue; const a = p(e.a), b = p(e.b), l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (l < .05 || Math.max(a[1], b[1]) < sea + .05) continue;
    const t = tris[e.i]; if (t.part.solid === false && /flag|net|pennant|sign|board|mural/.test(t.part.paint)) continue;
    let bad = 0; for (const k of [.25, .5, .75]) { const m = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k); if (!inBox(m[0], m[2])) continue; if (!near(seen, m, .035, i => i === e.i).length) bad++; }
    if (bad >= 2) { const m = [0, 1, 2].map(j => (a[j] + b[j]) / 2), n = [N[e.i * 3], N[e.i * 3 + 1], N[e.i * 3 + 2]];
      // (to be seen at all: some way out of here is open)
      const over = first(seen, [0, 1, 2].map(j => m[j] + n[j] * .03), [0, 1, 0]); if (over && !over.front) continue; // (it lies under the ground)
      let free = 0; for (const d of [[0, 1, 0], [.7, .7, 0], [-.7, .7, 0], [0, .7, .7], [0, .7, -.7], [1, .1, 0], [-1, .1, 0], [0, .1, 1], [0, .1, -1]]) { const w = Math.hypot(...d), h = first(seen, [0, 1, 2].map(j => m[j] + n[j] * .03 + d[j] / w * .04), d.map(v => v / w), 6); if (!h) free++; }
      if (free > 1) open.push({ key: `${t.body} [${t.part.paint}]`, size: l, at: m }); }
  }
  const g = group(open); out.edges = g.map(q => ({ name: q.key, metres: q.sum, at: q.best.at }));
  say('OPEN EDGES (metres by body; one place)', g.filter(q => q.sum > .3), q => `${q.key}: ${f1(q.sum)} m in ${q.n}, e.g. (${q.best.at.map(f1).join(', ')})`); for (const q of g.filter(q => q.sum > 1)) marks.push([q.best.at, 'open']);
}
// ---- cracks: past an open edge of the ground nothing is drawn for a few centimetres, and then the ground goes on at the same height
if (want('cracks')) {
  const edges = new Map(), OUT = [.003, .006, .01, .015, .02, .03, .05, .08, .12, .18, .25], open = [];
  tris.forEach((t, i) => { if (!t.seen || !t.solid || t.again || t.part.outOfBounds || AREA[i] < 1e-7 || N[i * 3 + 1] < .35) return; for (const [a, b, c] of [[t.a, t.b, t.c], [t.b, t.c, t.a], [t.c, t.a, t.b]]) { const u = W[a], v = W[b], k = u < v ? `${u},${v}` : `${v},${u}`, e = edges.get(k); if (u === v) continue; if (e) e.n++; else edges.set(k, { n: 1, a, b, c, i }); } });
  for (const e of edges.values()) {
    if (e.n > 1) continue; const a = p(e.a), b = p(e.b), c = p(e.c), l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < .05) continue;
    let ox = -(b[2] - a[2]) / l, oz = (b[0] - a[0]) / l; if ((c[0] - a[0]) * ox + (c[2] - a[2]) * oz > 0) { ox = -ox; oz = -oz; }
    const count = Math.max(1, Math.round(l / .4)), t = tris[e.i], mine = `${t.body} [${t.part.paint}]`;
    for (let k = 0; k < count; k++) {
      const [x, y, z] = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * (k + .5) / count); if (!inBox(x, z) || y < sea + .05) continue;
      let wide = 0; for (const o of OUT) {
        const h = first(seen, [x + ox * o, y + .12, z + oz * o], [0, -1, 0], .37); if (!h) { if (first(seen, [x + ox * o, y + .01, z + oz * o], [0, 1, 0], .6)) break; wide = o; continue; } // (inside a wall, or under one)
        // (a wall or a step up is no other side; and what is made of boards has joints)
        const other = tris[h.i]; if (wide >= .01 && h.front && Math.abs(h.y - y) < .1 && N[h.i * 3 + 1] > .35 && `${other.body} [${other.part.paint}]` !== mine && !first(seen, [x - ox * .02, y + .04, z - oz * .02], [ox, 0, oz], o + .02)) open.push({ key: [mine, `${other.body} [${other.part.paint}]`].sort().join('  and  '), size: l / count, wide, at: [x, y, z] });
        break;
      }
    }
  }
  const g = group(open).map(q => ({ ...q, wide: Math.max(...open.filter(o => o.key === q.key).map(o => o.wide)) })).filter(q => q.sum > .3).sort((a, b) => b.sum * b.wide - a.sum * a.wide);
  out.cracks = g.map(q => ({ name: q.key, metres: q.sum, wide: q.wide, at: q.best.at })); say('CRACKS between two plates of the ground (metres, both sides counted)', g, q => `${q.key}: ${f1(q.sum)} m, up to ${(q.wide * 100).toFixed(1)} cm wide, e.g. (${q.best.at.map(v => v.toFixed(2)).join(', ')})`); for (const q of g) marks.push([q.best.at, 'crack']);
}
// ---- backs and coplanar pairs, from points strewn over every surface
const SKY = [.2, .6, 1.1].flatMap(up => Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6) * Math.cos(up), Math.sin(up), Math.sin(i * Math.PI / 6) * Math.cos(up)]));
const EYES = (() => { const cells = new Map(); for (const [x, y, z] of lines.flatMap(nodesOf)) { const at = [x, y + 3, z], key = `${Math.floor(at[0] / 40)},${Math.floor(at[2] / 40)}`; if (!(cells.get(key)?.[1] >= at[1])) cells.set(key, at); } return [...cells.values()]; })();
/** How far a place is from the nearest rail or coping. */
const offLines = at => EYES.length ? Math.min(...EYES.map(e => Math.hypot(e[0] - at[0], e[2] - at[2]))) : 0;
/** The side of a face from which its back is seen (`n`: where the face itself looks). */
const sideOf = ([x, y, z]) => y > .75 ? 'underside' : y < -.75 ? 'top' : ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(Math.atan2(-x, z) / (Math.PI / 4) + 8) % 8];
if (want('backs') || want('coplanar')) {
  let s = 7; const rand = () => { s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0; return ((s ^ s >>> 14) >>> 0) / 4294967296; }, backs = [], flat = [];
  tris.forEach((t, i) => {
    if (!t.seen || t.again || AREA[i] < .002) return; const n = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], count = Math.min(40, Math.max(1, Math.round(AREA[i] / .8))), a = p(t.a), b = p(t.b), c = p(t.c);
    if (t.part.solid === false && /^cloth-|flag|net|pennant|far-/.test(t.part.paint)) return; // (cloths are drawn from both sides, and nobody gets behind an island on the horizon)
    for (let k = 0; k < count; k++) {
      let u = count === 1 ? 1 / 3 : rand(), v = count === 1 ? 1 / 3 : rand(); if (u + v > 1) { u = 1 - u; v = 1 - v; } u = .04 + u * .88; v = .04 + v * .88; if (u + v > .96) continue;
      const q = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * u + (c[j] - a[j]) * v), size = AREA[i] / count; if (!inBox(q[0], q[2])) continue;
      if (want('backs') && q[1] > sea + .1) {
        if (near(seen, q, .014, j => j === i).some(h => N[h.i * 3] * n[0] + N[h.i * 3 + 1] * n[1] + N[h.i * 3 + 2] * n[2] < -.9)) continue; // (another face covers it)
        const thin = hits(seen, q.map((w, j) => w - n[j] * .003), n.map(v => -v), .32); if (thin.length && (thin[0].d < .15 || thin.some(h => !h.front))) continue; // (a thin body: its other side is there, if behind the face that lies hidden in a roof; or a plate laid on a wall)
        // what lies behind it is a place to look from if it sees the sky: a hollow under a deck or inside a roof does not
        // (what stands far outside, or on ground that takes him back, is seen from the park alone: from over its rails and copings)
        const o = q.map((w, j) => w - n[j] * .3), under = first(solid, [q[0], q[1] + .05, q[2]], [0, -1, 0]), out = tris[under?.i]?.part.outOfBounds === true || EYES.every(e => Math.hypot(e[0] - q[0], e[2] - q[2]) > 45), sky = out ? 0 : SKY.filter(way => !first(seen, o, way)).length;
        const watched = out && EYES.some(e => { const way = e.map((v, j) => v - q[j]), l = Math.hypot(...way); return way.reduce((sum, v, j) => sum + v * n[j], 0) < -.03 * l && !first(seen, o, way.map(v => v / l), l); }); if (o[1] > sea && (sky > 2 || watched)) backs.push({ key: `${t.body} [${t.part.paint}]`, size, at: q, open: sideOf(n) }); }
      if (want('coplanar')) for (const h of near(seen, q, .011, j => j === i)) { const o = tris[h.i], dot = N[h.i * 3] * n[0] + N[h.i * 3 + 1] * n[1] + N[h.i * 3 + 2] * n[2]; if (dot < .9995 || o.body === t.body && o.part.paint === t.part.paint) continue; // (only two that look the same way flicker, for no back is drawn; and two that cross, be it by two degrees, share a line and no more)
        // (inside the other one, not on its border)
        const A = p(o.a), B = p(o.b), C = p(o.c), tri = new THREE.Triangle(new THREE.Vector3(...A), new THREE.Vector3(...B), new THREE.Vector3(...C)), bary = tri.getBarycoord(new THREE.Vector3(...q), new THREE.Vector3()); const e = .02; if (!bary || bary.x < e || bary.y < e || bary.z < e) continue;
        const [x, y] = [`${t.body} [${t.part.paint}]`, `${o.body} [${o.part.paint}]`].sort(); flat.push({ key: `${x}  with  ${y}`, size: size / 2, at: q }); }
    }
  });
  if (where) for (const [kind, list] of [['back', backs], ['one plane', flat]]) for (const q of list) if (q.key.toLowerCase().includes(where.toLowerCase())) console.log(`  ${kind}: ${q.key}: ${q.size.toFixed(2)} m2 at (${q.at.map(v => v.toFixed(2)).join(', ')})${q.open ? `, open to the ${q.open}` : ''}`);
  if (want('backs')) { const g = group(backs).filter(q => q.sum > .4); out.backs = g.map(q => ({ name: q.key, area: q.sum, at: q.best.at, open: q.best.open, off: offLines(q.best.at) })); say('BACKS THAT CAN BE SEEN (m2 by body; one place)', g, q => `${q.key}: ${f1(q.sum)} m2, e.g. (${q.best.at.map(f1).join(', ')})`); for (const q of g) marks.push([q.best.at, 'back']); }
  if (want('coplanar')) { const g = group(flat).filter(q => q.sum > .15); out.coplanar = g.map(q => ({ name: q.key, area: q.sum, at: q.best.at, off: offLines(q.best.at) })); say('TWO SURFACES IN ONE PLANE (m2; one place)', g, q => `${q.key}: ${f1(q.sum)} m2, e.g. (${q.best.at.map(f1).join(', ')})`); for (const q of g) marks.push([q.best.at, 'flicker']); }
}
// ---- floating
if (want('floating')) {
  const root = new Int32Array(weld.size).map((_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (const t of tris) if (t.seen) { const a = find(W[t.a]), b = find(W[t.b]), c = find(W[t.c]); root[b] = a; root[find(c)] = a; }
  const pieces = new Map(); tris.forEach((t, i) => { if (!t.seen) return; const r = find(W[t.a]); let q = pieces.get(r); if (!q) pieces.set(r, q = { r, corners: new Set(), t, area: 0 }); q.area += AREA[i]; q.corners.add(t.a); q.corners.add(t.b); q.corners.add(t.c); });
  const pieceOf = i => find(W[tris[i].a]), list = [];
  for (const q of pieces.values()) {
    if (q.t.again || q.t.part.wreck || q.area < .25 || q.area > 2500 || q.t.part.solid === false && /flag|net|pennant|far-/.test(q.t.part.paint)) continue;
    const c = [...q.corners].map(p).sort((a, b) => a[1] - b[1]), some = c.filter((_, i) => i < 40 || i % Math.ceil(c.length / 60) === 0); if (!some.some(v => inBox(v[0], v[2])) || c[0][1] < sea - .1) continue; // (what dips into the sea swims, or stands in it)
    // (what stands far outside may keep a hand's breadth from what carries it: nobody sees that from the park)
    const reach = EYES.length && EYES.every(e => Math.hypot(e[0] - c[0][0], e[2] - c[0][2]) > 45) ? .35 : .1;
    let touches = false, gap = Infinity; for (const v of some) { if (near(seen, v, reach, i => pieceOf(i) === q.r).length) { touches = true; break; } const h = hits(seen, [v[0], v[1] + .02, v[2]], [0, -1, 0], 60).find(h => pieceOf(h.i) !== q.r); if (h) gap = Math.min(gap, h.d); }
    if (!touches) { // (another piece may stick into this one between its corners, or end just under it, as a post does under a roof)
      const b = new THREE.Box3(), triangle = i => { const t = tris[i]; return new THREE.Triangle(new THREE.Vector3(...p(t.a)), new THREE.Vector3(...p(t.b)), new THREE.Vector3(...p(t.c))); }; for (const v of c) b.expandByPoint(at3.set(...v)); b.expandByScalar(reach);
      let met = false; const mine = tris.map((t, i) => i).filter(i => tris[i].seen && pieceOf(i) === q.r).slice(0, 400).map(triangle);
      seen.bvh.shapecast({ intersectsBounds: k => k.intersectsBox(b), intersectsTriangle: (tri, k) => { if (pieceOf(seen.ids[k]) === q.r) return false; return met = mine.some(m => tri.intersectsTriangle(m) || [tri.a, tri.b, tri.c].some(v => m.closestPointToPoint(v, near3).distanceTo(v) < reach)); } });
      if (!met) list.push({ name: `${q.t.body} [${q.t.part.paint}]`, at: c[0], gap, area: q.area });
    }
  }
  list.sort((a, b) => b.area - a.area); out.floating = list; say('FLOATING PIECES', list, q => `${q.name}: ${f1(q.area)} m2, lowest corner (${q.at.map(f1).join(', ')}), ${Number.isFinite(q.gap) ? f1(q.gap) + ' m over what is below' : 'nothing below'}`); for (const q of list) marks.push([q.at, 'floats']);
}
// ---- traps and holes: walk the whole park on foot, over a grid of floors
if (want('traps')) {
  // (what hands him back to where he last stood is a way home: an `outOfBounds` sheet, the ground outside the park, and the sea under the land)
  const land = (x, z) => (data.toonPark?.land ?? []).some(b => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);
  const G = .75, OX = .3719, OZ = .4133; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; tris.forEach((t, i) => { if (!t.solid || t.part.outOfBounds || N[i * 3 + 1] < .3) return; for (const c of [t.a, t.b, t.c]) { if (P[c * 3 + 1] < sea - 1) continue; x0 = Math.min(x0, P[c * 3]); x1 = Math.max(x1, P[c * 3]); z0 = Math.min(z0, P[c * 3 + 2]); z1 = Math.max(z1, P[c * 3 + 2]); } });
  x0 = Math.floor((x0 - 3) / G) * G; z0 = Math.floor((z0 - 3) / G) * G; x1 += 3; z1 += 3; if (box) [x0, z0, x1, z1] = box; const nx = Math.ceil((x1 - x0) / G) + 1, nz = Math.ceil((z1 - z0) / G) + 1, cells = Array.from({ length: nx * nz }, () => null), any = new Uint8Array(nx * nz); let nodes = [];
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + OX) * G, z = z0 + (k + OZ) * G, floors = []; let h = hits(solid, [x, 400, z], [0, -1, 0]);
    // (a ray can slip through the seam of two bodies: what a second or a third one beside it finds higher up is the ground)
    for (const [a, b] of [[.06, .03], [-.04, .06]]) { const other = hits(solid, [x + a, 400, z + b], [0, -1, 0]); if (other.length && (!h.length || other[0].y > h[0].y + .5)) h = other; }
    any[k * nx + i] = h.length ? 1 : 0;
    for (let q = 0; q < h.length; q++) if (h[q].front && N[h[q].i * 3 + 1] > .3 && (q === 0 || h[q - 1].front || h[q - 1].y - h[q].y > 1.9) && !(q && h[q - 1].y - h[q].y < 1.9)) { const wet = h[q].y < sea - .02, home = tris[h[q].i].part.outOfBounds === true || wet && land(x, z); floors.push({ n: nodes.length, x, y: wet ? sea : h[q].y, z, wet, home, roof: q ? h[q - 1].y : Infinity, up: N[h[q].i * 3 + 1], tri: h[q].i }); nodes.push(floors.at(-1)); if (wet || home) break; }
    if (!h.length && sea > -Infinity) { floors.push({ n: nodes.length, x, y: sea, z, wet: true, home: land(x, z), roof: Infinity, up: 0, tri: -1 }); nodes.push(floors[0]); } // (open sea: he swims, and gets out where a beach lets him)
    cells[k * nx + i] = floors;
  }
  // (from one floor to its neighbour at the same height the way is taken to be free, but not into what lies under another roof: a wall may stand there)
  // from a to b on foot: walk or jump up to 2.4 m (from ground he can stand on), drop any height; not through walls, nor through what lies over it; 40 degrees and more only downhill
  const go = (a, b, two) => { const up = b.y - a.y, stand = a.up > .62; if (up > 2.4 || up > .5 && !stand) return false; if (up > .9 && b.up < .5 || b.roof < a.y + 1.9) return false; if (!two && Math.abs(up) < .5 && Math.abs((Number.isFinite(a.roof) ? a.roof : 1e3) - (Number.isFinite(b.roof) ? b.roof : 1e3)) < .6) return true; const y = Math.max(a.y, b.y) + (up > .5 ? .35 : 1), d = [b.x - a.x, 0, b.z - a.z], l = Math.hypot(d[0], d[2]); return ![[0, 0], [.05, .11]].some(([k, up]) => first(solid, [a.x - d[2] / l * k, y + up, a.z + d[0] / l * k], [d[0] / l, 0, d[2] / l], l)); }; // (two rays, for one can slip through a seam)
  const flood = (starts, back) => { const seenN = new Uint8Array(nodes.length), stack = [...starts]; for (const n of starts) seenN[n] = 1; while (stack.length) { const a = nodes[stack.pop()]; if (a.home && !back) continue; const i = Math.round((a.x - x0) / G - OX), k = Math.round((a.z - z0) / G - OZ); for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const u = i + di, v = k + dk; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; for (const b of cells[v * nx + u]) if (!seenN[b.n] && (back ? go(b, a, di * di + dk * dk > 1) : go(a, b, di * di + dk * dk > 1))) { seenN[b.n] = 1; stack.push(b.n); } } } return seenN; };
  const [sx, sy, sz] = data.spawn; let start = null, bestD = Infinity; for (const n of nodes) { const d = Math.hypot(n.x - sx, (n.y - sy) * 2, n.z - sz); if (d < bestD) { bestD = d; start = n; } }
  const reach = flood([start.n], false), back = flood([start.n, ...nodes.filter(n => n.home).map(n => n.n)], true), left = new Uint8Array(nodes.length), traps = [], shut = [];
  const patches = (pick, list) => { left.fill(0); for (const n of nodes) { if (left[n.n] || !pick(n)) continue; const q = [n], got = []; left[n.n] = 1; while (q.length) { const a = q.pop(); got.push(a); const i = Math.round((a.x - x0) / G - OX), k = Math.round((a.z - z0) / G - OZ); for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + di, v = k + dk; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; for (const b of cells[v * nx + u]) if (!left[b.n] && pick(b) && Math.abs(b.y - a.y) < 1.2) { left[b.n] = 1; q.push(b); } } } list.push({ area: got.length * G * G, at: got.reduce((s, a) => [s[0] + a.x / got.length, s[1] + a.y / got.length, s[2] + a.z / got.length], [0, 0, 0]), low: got.reduce((y, a) => Math.min(y, a.y), Infinity), body: tris[got[got.length / 2 | 0].tri].body }); } list.sort((a, b) => b.area - a.area); };
  // (inside a hollow body, a pier or a bank, nobody stands: most of what one would see from there is the back of its walls)
  const within = (x, y, z) => { let n = 0; for (let k = 0; k < 8; k++) { const h = first(solid, [x, y, z], [Math.cos(k * Math.PI / 4 + .1), 0, Math.sin(k * Math.PI / 4 + .1)]); if (h && !h.front) n++; } return n > 4; };
  patches(n => reach[n.n] && !back[n.n] && !n.wet && !within(n.x, n.y + .5, n.z), traps); patches(n => !reach[n.n] && !n.wet && !n.home && n.up > .8, shut);
  const text = q => `${q.area.toFixed(0)} m2 round (${q.at.map(f1).join(', ')}), ${q.body}`;
  say('TRAPS (reached, but no way back to the spawn on foot)', traps.filter(q => q.area > 3), text); say('GROUND HE NEVER REACHES ON FOOT (roofs and rims are fine)', shut.filter(q => q.area > 12), text);
  // holes: a place with ground on every side of it and none itself. (A ray can slip between two faces that share an edge: a hole is
  // one for its neighbours too. And where a level says how far its land reaches, the water between two shores is none.)
  const through = (x, z) => [[.05, .02], [-.04, .05], [-.03, -.05]].every(([a, b]) => !first(solid, [x + a, 400, z + b], [0, -1, 0])), dry = (x, z) => !data.toonPark?.land || land(x, z);
  const holes = []; for (let k = 2; k < nz - 2; k++) for (let i = 2; i < nx - 2; i++) if (!any[k * nx + i]) { let walls = 0; for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let q = 1; q < 24; q++) { const c = cells[(k + dk * q) * nx + i + di * q]; if (!c) break; if (any[(k + dk * q) * nx + i + di * q]) { walls++; break; } } const x = x0 + (i + OX) * G, z = z0 + (k + OZ) * G; if (walls === 4 && dry(x, z) && through(x, z)) holes.push({ key: `${Math.round(i / 8)},${Math.round(k / 8)}`, size: G * G, at: [x, 0, z] }); }
  const g = group(holes); out.holes = g.map(q => ({ area: q.sum, at: q.best.at })); say('HOLES IN THE GROUND', g, q => `${f1(q.sum)} m2 near (${f1(q.best.at[0])}, ${f1(q.best.at[2])})`);
  // gaps he falls through: past an open edge of the ground there is none for a step, nor anything under it, and then the ground or a wall again
  {
    const edges = new Map(), gaps = [], there = (x, y, z) => { const i = Math.round((x - x0) / G - OX), k = Math.round((z - z0) / G - OZ); for (let u = i - 1; u <= i + 1; u++) for (let v = k - 1; v <= k + 1; v++) if (u >= 0 && v >= 0 && u < nx && v < nz && cells[v * nx + u].some(n => reach[n.n] && Math.abs(n.y - y) < .7)) return true; return false; }; // (into the sea he may fall)
    tris.forEach((t, i) => { if (!t.solid || AREA[i] < 1e-7 || N[i * 3 + 1] < .62) return; for (const [a, b, c] of [[t.a, t.b, t.c], [t.b, t.c, t.a], [t.c, t.a, t.b]]) { const u = W[a], v = W[b], k = u < v ? `${u},${v}` : `${v},${u}`, e = edges.get(k); if (u === v) continue; if (e) e.n++; else edges.set(k, { n: 1, a, b, c, i }); } });
    const falls = (x, y, z) => { const h = first(solid, [x, y + .7, z], [0, -1, 0]); return !h || tris[h.i].part.outOfBounds === true && !tris[h.i].seen; }; // (a step up is ground too, and so is what lies outside the park)
    for (const e of edges.values()) {
      if (e.n > 1) continue; const a = p(e.a), b = p(e.b), c = p(e.c), l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < .3) continue;
      let ox = -(b[2] - a[2]) / l, oz = (b[0] - a[0]) / l; if ((c[0] - a[0]) * ox + (c[2] - a[2]) * oz > 0) { ox = -ox; oz = -oz; }
      const count = Math.max(1, Math.round(l / .3));
      for (let k = 0; k < count; k++) {
        const [x, y, z] = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * (k + .5) / count); if (!inBox(x, z) || !dry(x + ox * .3, z + oz * .3) || y < sea + .4 || first(solid, [x - ox * .15, y + .05, z - oz * .15], [0, 1, 0], 1.4)) continue; // (he cannot stand there)
        const over = first(solid, [x + ox * .3, y + .3, z + oz * .3], [0, 1, 0]); if (within(x + ox * .3, y + .3, z + oz * .3) || over && !over.front && over.d < 3) continue;
        if (![.08, .2, .32, .44].every(o => falls(x + ox * o, y, z + oz * o)) || first(solid, [x - ox * .05, y + .5, z - oz * .05], [ox, 0, oz], .5)) continue;
        let wide = 0; for (let o = .5; o < 1.25 && !wide; o += .08) { const h = first(solid, [x + ox * o, y + .5, z + oz * o], [0, -1, 0], 1.1); if (h && h.front) wide = o; } const wall = first(solid, [x - ox * .05, y + .5, z - oz * .05], [ox, 0, oz], 1.25); if (wall && (!wide || wall.d < wide)) wide = wall.d;
        if (wide) gaps.push({ got: there(x, y, z), key: `${tris[e.i].body} [${tris[e.i].part.paint}] ${Math.round(x / 6)} ${Math.round(z / 6)}`, size: l / count, wide, at: [x, y, z], name: tris[e.i].body });
      }
    }
    const g = group(gaps).filter(q => q.sum > .5).sort((a, b) => +b.best.got - +a.best.got || b.sum - a.sum); out.gaps = g.map(q => ({ name: q.best.name, reached: q.best.got, metres: q.sum, wide: q.best.wide, at: q.best.at }));
    say('GAPS HE FALLS THROUGH (a step wide, and nothing under them)', g, q => `${q.best.name}: ${f1(q.sum)} m, ${f1(q.best.wide)} m wide, e.g. (${q.best.at.map(v => v.toFixed(1)).join(', ')})${q.best.got ? '' : ', where this walk does not get to'}`); for (const q of g) marks.push([q.best.at, 'gap']);
  }
  out.traps = traps; out.shut = shut.filter(q => q.area > 12); for (const q of traps.filter(q => q.area > 3)) marks.push([q.at, 'trap']); for (const q of g) marks.push([q.best.at, 'hole']);
}
out.marks = marks;
return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flags = new Map(), plain = []; for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) flags.set(args[i].slice(2), args[++i]); else plain.push(args[i]);
  const found = checkToonPark(await levelData(plain[0] ?? 'motu-beach-invitational-greybox'), { only: flags.get('only')?.split(','), top: +(flags.get('top') ?? 12), where: flags.get('where'), box: flags.get('box')?.split(',').map(Number), say: text => console.log(text) });
  if (flags.get('json')) writeFileSync(flags.get('json'), JSON.stringify(found));
}
