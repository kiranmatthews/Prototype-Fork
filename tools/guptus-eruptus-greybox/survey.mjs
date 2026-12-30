// Reads a level file the way a building inspector would, and draws it.
//   node tools/guptus-eruptus-greybox/survey.mjs [level.json] [--course=demo] [--out=folder] [--no-map] [--from=60 --to=140]
// Checks: the level check of the editor (and which parts it refuses) · one gate, start and checkpoints on firm ground and clear of
// what kills · boxes resting, stacked in line or like bricks, or named "Floating" · no two colours in one plane · side-on zones that reach
// another level of the course · killY under everything · gaps along the middle of the course, edge to edge.
// Draws plan.svg/.png (north up) and side.svg/.png (metres along the course against height) into --out.
// Without a course folder to match, the line is taken from the level's own ordered camera nodes: --course=none.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { assemble, survey } from './course.mjs';
import { flags, openCourse } from './folder.mjs';
import { bonusRoom, withGame } from './game.mjs';
import { BOX, Line, range } from './kit.mjs';

const { file, has, text, num } = flags(), named = text('course') !== 'none', course = named ? await openCourse(text('course')) : null;
const plan = named ? survey(course.modules, course.settings) : null, data = file ? JSON.parse(readFileSync(file, 'utf8')) : assemble(course.modules, course.settings).level;
const line = plan?.line ?? traced(data), faults = [], notes = [], flaw = (kind, what) => faults.push([kind, what]), at = (s, d = 1) => s.toFixed(d);
if (!data.components.some(c => c.t === 'gate')) flaw('gate', 'there is none');

/** A line through the camera nodes, for a level that was not drawn here. */
function traced(level) {
  const nodes = level.components.filter(c => c.t === 'camnode' && !c.cameraView).map(c => c.p), line = new Line({}), out = line.plan; if (nodes.length < 2) throw Error('No camera nodes to take a line from');
  const P = []; for (let i = 1; i < nodes.length; i++) { const [a, b] = [nodes[i - 1], nodes[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) P.push(a.map((v, j) => v + (b[j] - v) * k / n)); }
  out.x = P.map(p => p[0]); out.z = P.map(p => p[2]); out.h = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], a[2] - b[2]) * 180 / Math.PI; }); line.h = s => P[Math.max(0, Math.min(P.length - 1, Math.round(s / .5)))][1]; return line;
}
const near = p => { const q = line.locate({ x: p[0], y: p[1], z: p[2] }), k = plan?.sections.findLast(k => q.s >= k.from); return k ? `${k.key} ${at(q.s - k.from)} m, u ${at(q.u)}` : `${at(q.s)} m, u ${at(q.u)}`; }, name = c => `${c.t} "${c.nm ?? ''}" (${near(c.p)})`;

/** Where the editor's level check stops: halve the parts until the ones it refuses stand alone. */
function refused(normalize) {
  const gate = data.components.filter(c => c.t === 'gate'), passes = parts => normalize(structuredClone({ ...data, components: parts })) !== null; if (passes(data.components)) return true;
  const found = [], search = parts => { if (found.length === 8 || passes([...parts, ...gate])) return; if (parts.length < 2) { found.push(parts[0]); return; } const half = parts.length >> 1; search(parts.slice(0, half)); search(parts.slice(half)); };
  if (!passes(gate)) flaw('level check', 'the head of the level itself is refused: its settings, spawn or gate'); else { search(data.components.filter(c => c.t !== 'gate')); for (const c of found) flaw('level check', `refuses ${name(c)}: ${JSON.stringify(c).slice(0, 220)}`); if (!found.length) flaw('level check', 'refuses it only as a whole: too many parts, boxes or triangles'); }
  return false;
}
/** Flat faces of plain blocks and drawn bodies, anticlockwise from outside: [corners, colour, part]. */
function* faces() {
  const linear = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  for (const c of data.components) {
    if (c.invisible || c.opacity < .5 || c.cue || c.turning) continue;
    if ((c.t === 'platform' || c.t === 'wall') && c.s && !c.pts) {
      const [w, h, d] = c.s.map(v => v / 2), a = (c.yaw ?? 0) * Math.PI / 180, y = c.t === 'wall' ? c.p[1] + h : c.p[1], C = [-1, 1].flatMap(i => [-1, 1].flatMap(j => [-1, 1].map(k => [c.p[0] + i * w * Math.cos(a) + k * d * Math.sin(a), y + j * h, c.p[2] - i * w * Math.sin(a) + k * d * Math.cos(a)])));
      for (const f of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) yield [f.map(i => C[i]), c.color ?? '', c];
    } else if (c.t === 'mesh' && c.vertices) {
      const V = i => [0, 1, 2].map(k => c.p[k] + c.vertices[i * 3 + k] * (c.s?.[k] ?? 1)), base = hex(c.color ?? '#ffffff'), I = c.indices ?? range(0, c.vertices.length / 3 - 1, 1);
      for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]], col = c.colors ? [0, 1, 2].map(k => Math.round(linear(t.reduce((a, q) => a + c.colors[q * 3 + k], 0) / 3) * base[k] * 24)).join() : c.color ?? ''; yield [t.map(V), col, c]; }
    }
  }
}
/** Overlap of two convex polygons in 2D, as the least depth over every edge's direction (0: they do not overlap). */
function overlap(A, B) { let least = Infinity; for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n); if (l < 1e-6) continue; const span = Q => { let lo = Infinity, hi = -Infinity; for (const q of Q) { const v = (q[0] * n[0] + q[1] * n[1]) / l; lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; }, [p, q] = span(A), [r, s] = span(B), d = Math.min(q, s) - Math.max(p, r); if (d <= 0) return 0; least = Math.min(least, d); } return least === Infinity ? 0 : least; }
function planes() {
  const table = new Map(), seen = new Set();
  for (const [P, colour, part] of faces()) {
    const u = P[1].map((v, i) => v - P[0][i]), v = P[2].map((q, i) => q - P[0][i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-4) continue; n = n.map(k => k / l);
    const both = part.doubleSided === true; if (both && n.find(k => Math.abs(k) > .01) < 0) n = n.map(k => -k); const d = n[0] * P[0][0] + n[1] * P[0][1] + n[2] * P[0][2], drop = [0, 1, 2].sort((a, b) => Math.abs(n[b]) - Math.abs(n[a]))[0], flat = P.map(p => p.filter((_, i) => i !== drop));
    const lo = [0, 1].map(k => Math.min(...flat.map(q => q[k]))), hi = [0, 1].map(k => Math.max(...flat.map(q => q[k]))), face = { flat, colour, part };
    if ((hi[0] - lo[0]) * (hi[1] - lo[1]) > 1e6) continue;
    // Two faces fight for the same pixels only where both can be seen from one side: the ends of two blocks that meet do not.
    for (const [n1, d1] of both ? [[n, d], [n.map(k => -k), -d]] : [[n, d]]) { const key = n1.map(k => Math.round(k * 200) || 0).join();
    for (let i = Math.floor(lo[0] / 8); i <= Math.floor(hi[0] / 8); i++) for (let j = Math.floor(lo[1] / 8); j <= Math.floor(hi[1] / 8); j++) for (const e of [Math.round(d1 * 20), Math.round(d1 * 20) + (d1 * 20 > Math.round(d1 * 20) ? 1 : -1)]) {
      const cell = `${key}|${e}|${i}|${j}`, there = table.get(cell); if (!there) { table.set(cell, [{ ...face, d: d1 }]); continue; }
      for (const q of there) if (q.colour !== colour && q.part !== part && Math.abs(q.d - d1) < .012 && overlap(q.flat, flat) > .06) { const pair = [q.part, part].map(c => data.components.indexOf(c)).sort().join(); if (!seen.has(pair)) { seen.add(pair); flaw('one plane', `${name(q.part)} and ${name(part)} lie in one plane in two colours`); } } there.push({ ...face, d: d1 });
    } }
  }
}

await withGame(data, async ({ level: l, player: p, THREE, game }) => {
  const down = new THREE.Vector3(0, -1, 0), ray = new THREE.Raycaster(), moving = new Set([...l.movers, ...l.phasePads, ...(l.crumbles ?? []), ...l.slotSteps].map(m => m.mesh)), hidden = o => o.userData?.lethal || o.userData?.outOfBounds;
  const ground = (x, y, z, reach = 6) => { ray.set(new THREE.Vector3(x, y, z), down); ray.far = reach; return l.raycastGround(ray).find(h => !hidden(h.object)); };
  l.update(0); l.root.updateMatrixWorld(true);
  // --- where he starts and starts again
  const spots = [['start', l.spawnPos], ...l.checkpoints.map((c, i) => [`checkpoint ${i + 1}`, c.spawnPos])];
  for (const [what, v] of spots) {
    const where = near(v.toArray()), hit = ground(v.x, v.y + .6, v.z, 3); if (!hit) { flaw(what, `nothing under it within 2.4 m (${where})`); continue; } if (v.y - hit.point.y > .7) flaw(what, `stands ${at(v.y - hit.point.y, 2)} m over the floor (${where})`); if (moving.has(hit.object)) flaw(what, `stands on something that moves or goes (${where})`);
    const thin = [[.8, 0], [-.8, 0], [0, .8], [0, -.8]].filter(([x, z]) => !ground(v.x + x, v.y + .6, v.z + z, 3)).length; if (thin) flaw(what, `is less than .8 m from an edge on ${thin} side${thin > 1 ? 's' : ''} (${where})`);
    const body = new THREE.Box3(new THREE.Vector3(v.x - 1.2, v.y, v.z - 1.2), new THREE.Vector3(v.x + 1.2, v.y + 2.2, v.z + 1.2)); for (const k of l.pitBoxes) if (k.intersectsBox(body) && !l.pitMissesPoly(k, v.x, v.z)) flaw(what, `stands in a pit's reach (${where})`);
    for (const c of data.components) if (['crusher', 'pendulum', 'firetiki', 'stone', 'enemy'].includes(c.t)) { if (c.t === 'pendulum') { const q = (c.yaw ?? 0) * Math.PI / 180, dx = v.x - c.p[0], dz = v.z - c.p[2], along = Math.abs(dx * Math.cos(q) - dz * Math.sin(q)), off = Math.abs(dx * Math.sin(q) + dz * Math.cos(q)), r = c.len * Math.sin(Math.min(1.5, c.amp ?? 1)) + 1.6; if (along < r && off < 2 && Math.abs(c.p[1] - c.len - v.y) < c.len) flaw(what, `is in the path of ${name(c)}`); continue; }
      const r = c.t === 'firetiki' ? c.range ?? 7.1 : c.t === 'enemy' ? (c.range ?? 5) + 1.5 : c.t === 'stone' ? (c.range ?? 20) + 2 : Math.max(...(c.s ?? [4])) / 2 + 1.2, y = c.p[1]; if (Math.hypot(c.p[0] - v.x, c.p[2] - v.z) < r && Math.abs(y - v.y) < 6) flaw(what, `is ${at(Math.hypot(c.p[0] - v.x, c.p[2] - v.z))} m from ${name(c)}, which reaches ${at(r)} m`); }
  }
  // --- boxes
  const boxes = data.components.filter(c => c.t === 'crate'), under = (a, b) => Math.abs(a.p[0] - b.p[0]) < BOX - .05 && Math.abs(a.p[2] - b.p[2]) < BOX - .05; let floats = 0;
  for (const c of boxes) {
    const [x, y, z] = c.p, q = data.crateLayoutRevision === 1 ? BOX : .96, below = boxes.filter(k => k !== c && under(c, k) && k.p[1] < y - .3 && k.p[1] > y - q - .06), hit = [[0, 0], [.4, .4], [-.4, .4], [.4, -.4], [-.4, -.4]].map(([i, j]) => ground(x + i, y + .3, z + j, 1.2)).filter(Boolean), gap = Math.min(...hit.map(h => Math.abs(y - h.point.y)), Infinity), float = /^Floating/.test(c.nm ?? '');
    for (const k of boxes) if (k !== c && boxes.indexOf(k) > boxes.indexOf(c) && under(c, k) && Math.abs(k.p[1] - y) < q - .05) flaw('boxes', `${name(c)} and another share ${at(q - Math.max(Math.abs(k.p[0] - x), Math.abs(k.p[1] - y), Math.abs(k.p[2] - z)), 2)} m of the same space`);
    if (below.length) { const off = below.map(k => Math.hypot(k.p[0] - x, k.p[2] - z)); // in line, or laid like bricks over the joint of two
      if (off.every(d => d > .06) && !(below.length > 1 && off.every(d => Math.abs(d - q / 2) < .06))) flaw('boxes', `${name(c)} sits ${at(Math.min(...off), 2)} m out of line on the box under it`); }
    else if (float) { floats++; if (gap < .06) notes.push(`${name(c)} is named Floating and stands on the floor`); }
    else if (gap > .06) flaw('boxes', `${name(c)} hangs in the air${gap < 2 ? ` ${at(gap, 2)} m off the floor` : ''}: rest it, or name it "Floating · …"`);
    else if (hit.length < 5) flaw('boxes', `${name(c)} stands over an edge`);
  }
  for (const k of l.crates) if (k.systemicEndNitroBang) notes.push(`the game adds a green ! box of its own at ${near(k.mesh.position.toArray())}, because the level has Nitro and no switch for it: place one ('N') where it is wanted`);
  if (!data.components.some(c => c.t === 'clock')) notes.push('no stopwatch is placed: the game stands one 3 m east and 5 m north of the start, whichever way the course goes');
  // --- zones reach through every storey
  for (const z of data.components.filter(c => c.t === 'zone')) {
    const [w, , d] = z.s ?? [14, 1, 10], inside = range(0, line.length, 1).filter(s => { const [x, , y] = line.world(s); return Math.abs(x - z.p[0]) <= w / 2 && Math.abs(y - z.p[2]) <= d / 2; }), runs = []; for (const s of inside) if (runs.length && s - runs.at(-1)[1] <= 1.5) runs.at(-1)[1] = s; else runs.push([s, s]);
    if (runs.length > 1) flaw('zone', `${name(z)} takes hold of ${runs.length} stretches of the course: ${runs.map(r => `${at(r[0], 0)}-${at(r[1], 0)} m`).join(', ')}. It has no height`);
  }
  // --- the bottom of the world
  const lowest = Math.min(...data.components.filter(c => ['platform', 'mover', 'phasepad', 'slotstep', 'crumble', 'checkpoint', 'crate', 'rail', 'ladder', 'ropeladder'].includes(c.t)).map(c => c.t.includes('ladder') ? c.p[1] - (c.len ?? 5.6) : c.p[1]), ...range(0, line.length, 1).map(s => line.h(s))), pits = l.pitBoxes.map(b => b.min.y);
  if (data.killY > lowest - 4) flaw('killY', `${data.killY} is within 4 m of the lowest thing he can stand on (${at(lowest)})`); if (pits.length && data.killY > Math.min(...pits)) notes.push(`killY ${data.killY} is over the bottom of the lowest pit (${at(Math.min(...pits))}): there he dies of the fall first`);
  planes();
  // --- gaps along the middle
  const gaps = []; let from = null, edge = null, dyn = new Set(); const probe = s => { const [x, , z] = line.world(s); let best = null; for (const y of [line.h(s) + .7, line.h(s, true) + .7]) { const hit = ground(x, y, z, 3.4); if (hit && (!best || hit.point.y > best.point.y)) best = hit; } return best; };
  for (let s = 0; s <= line.length; s += .05) { const hit = probe(s), firm = hit && !moving.has(hit.object); if (hit && !firm) dyn.add(data.components.find(c => Math.abs(c.p[0] - hit.object.position.x) < 6 && c.t !== 'camnode' && ['mover', 'phasepad', 'slotstep', 'crumble'].includes(c.t) && Math.hypot(c.p[0] - hit.point.x, c.p[2] - hit.point.z) < 6)?.nm ?? hit.object.name); if (!firm && from === null) { from = s; } if (firm && from !== null) { if (s - from > .3) gaps.push({ a: from, b: s, rise: hit.point.y - (edge ?? hit.point.y), dyn: [...dyn] }); from = null; dyn = new Set(); } if (firm) { edge = hit.point.y; if (from === null) dyn = new Set(); } }
  if (from !== null && line.length - from > 1) gaps.push({ a: from, b: line.length, rise: 0, dyn: [...dyn], open: true });
  const size = Buffer.byteLength(JSON.stringify(data)), tris = data.components.reduce((n, c) => n + (c.indices?.length ?? 0) / 3, 0), kinds = {}; for (const c of data.components) kinds[c.t] = (kinds[c.t] ?? 0) + 1;
  console.log(`${data.name}: ${at(line.length, 0)} m, climbs from ${at(line.h(0))} to ${at(line.h(line.length))} m, killY ${data.killY}, ${(size / 1024).toFixed(0)} KB, ${tris} drawn triangles\n  ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  console.log(`  ${l.totalCrates - l.bonusCrateTotal} boxes that count, ${floats} of them meant to float; ${l.checkpoints.length} checkpoints${l.checkpoints.length ? ` at ${l.checkpoints.map(c => at(line.locate(c.spawnPos).s, 0)).join(', ')} m` : ''}`);
  const S = s => { const k = plan?.sections.findLast(k => s >= k.from - .01); return k ? `${k.key} ${at(s - k.from)}` : at(s); };
  console.log(`Gaps along the middle, edge to edge (no floor within 2.7 m under the line):${gaps.length ? '' : ' none'}`); for (const g of gaps) console.log(`  ${S(g.a).padEnd(26)} ${at(g.b - g.a, 2).padStart(6)} m${g.open ? ' and no far side' : `  ${g.rise >= 0 ? 'up' : 'down'} ${at(Math.abs(g.rise), 2)} m`}${g.dyn.length ? `   timed or moving in it: ${g.dyn.join(', ')}` : ''}`);
  const ok = refused(game.level.normalizeCustomLevelData);
  if (ok) console.log('The editor accepts the file.');
}, { bonus: bonusRoom() }).catch(error => { if (!/level check refuses/.test(error.message)) throw error; return withParts(); });
/** The game will not open it: say which parts are to blame. */
async function withParts() { const empty = { v: 1, name: 'x', spawn: [0, 1, 0], killY: -9, components: [{ t: 'platform', p: [0, 0, 0], s: [4, 1, 4] }, { t: 'gate', p: [0, .5, 0] }] }; await withGame(empty, ({ game }) => { refused(game.level.normalizeCustomLevelData); }); }

if (!has('no-map')) await draw(text('out', file ? path.dirname(path.resolve(file)) : path.resolve('.')));
for (const [kind, what] of faults) console.log(`FAULT  ${kind}: ${what}`); for (const n of notes) console.log(`note   ${n}`);
console.log(faults.length ? `${faults.length} faults` : 'No faults'); process.exit(faults.length ? 1 : 0);

/** Plan and side elevation. */
async function draw(folder) {
  mkdirSync(folder, { recursive: true });
  const a = num('from', 0), b = Math.min(num('to', line.length), line.length), esc = t => String(t).replace(/[&<>"]/g, k => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[k]), S = range(a, b, .5), P = S.map(s => line.world(s));
  const box = P.reduce((m, p) => [Math.min(m[0], p[0]), Math.min(m[1], p[2]), Math.max(m[2], p[0]), Math.max(m[3], p[2])], [Infinity, Infinity, -Infinity, -Infinity]), pad = 16, x0 = box[0] - pad, z0 = box[1] - pad, W = box[2] - box[0] + 2 * pad, H = box[3] - box[1] + 2 * pad, k = Math.max(3, Math.min(12, 1500 / Math.max(W, H)));
  const X = x => ((x - x0) * k).toFixed(1), Z = z => ((z - z0) * k).toFixed(1), corner = (c, w, d) => { const q = (c.yaw ?? 0) * Math.PI / 180; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [c.p[0] + i * w / 2 * Math.cos(q) + j * d / 2 * Math.sin(q), c.p[2] - i * w / 2 * Math.sin(q) + j * d / 2 * Math.cos(q)]); }, poly = (pts, style) => `<polygon points="${pts.map(q => `${X(q[0])},${Z(q[1])}`).join(' ')}" ${style}/>`;
  const here = c => { const q = line.locate({ x: c.p[0], y: c.p[1], z: c.p[2] }); return q.s >= a - 12 && q.s <= b + 12 ? q : null; }, parts = data.components.map(c => [c, here(c)]).filter(q => q[1]).sort((q, r) => q[0].p[1] - r[0].p[1]), look = { checkpoint: '#35d07f', crate: '#c98a45', wumpa: '#ff4f6d', crystal: '#c46bff', gate: '#ffffff', enemy: '#ff5a4e' };
  const plan1 = [], side = [], low = Math.min(...parts.filter(([c]) => c.t !== 'camnode' && c.t !== 'zone').map(([c]) => c.p[1]), ...S.map(s => line.h(s))) - 6, high = Math.max(...parts.filter(([c]) => c.t !== 'camnode').map(([c]) => c.p[1]), ...S.map(s => line.h(s))) + 8, e = Math.max(3, Math.min(9, 2600 / (b - a))), E = s => ((s - a) * e + 40).toFixed(1), Y = y => ((high - y) * e + 10).toFixed(1);
  for (const [c, q] of parts) {
    const col = c.color ?? '#9a93a8', tip = `<title>${esc(`${c.t} ${c.nm ?? ''} @ ${at(q.s)} m, y ${at(c.p[1])}`)}</title>`, bar = (s0, s1, y0, y1, style) => side.push(`<rect x="${E(s0)}" y="${Y(y1)}" width="${Math.max(1, (s1 - s0) * e).toFixed(1)}" height="${Math.max(1, (y1 - y0) * e).toFixed(1)}" ${style}>${tip}</rect>`), along = (w, d) => { const h = line.plan.at(q.s).h * Math.PI / 180, t = -(c.yaw ?? 0) * Math.PI / 180 - h; return Math.abs(w * Math.sin(t)) + Math.abs(d * Math.cos(t)); };
    if (c.t === 'platform' || c.t === 'wall') { const [w, h, d] = c.s ?? [8, 1, 8], y = c.t === 'wall' ? c.p[1] : c.p[1] - h / 2, l = along(w, d), op = c.invisible ? 'fill="none" stroke="#6ad" stroke-dasharray="4 3"' : `fill="${col}" fill-opacity="${c.t === 'wall' ? .55 : .9}" stroke="#0008"`; plan1.push(poly(c.pts ? c.pts.map(v => [c.p[0] + v[0], c.p[2] + v[1]]) : corner(c, w, d), op)); bar(q.s - l / 2, q.s + l / 2, y, y + h, op); }
    else if (c.t === 'mesh' && c.vertices) { const V = c.vertices, I = c.indices ?? range(0, V.length / 3 - 1, 1), n = V.length / 3, st = [], paint = c.color === '#ffffff' && c.colors ? '#' + [0, 1, 2].map(j => Math.round(255 * Math.min(1, (c.colors[j]) ** .4545)).toString(16).padStart(2, '0')).join('') : col; let guess = q.s;
      for (let i = 0; i < n; i++) { const v = { x: c.p[0] + V[i * 3], y: c.p[1] + V[i * 3 + 1], z: c.p[2] + V[i * 3 + 2] }, r = line.locate(v, guess); st.push([r.s, v.y, v.x, v.z]); }
      const op = `fill="${paint}" fill-opacity="${c.solid === false ? .35 : .85}"`, tri = []; for (let i = 0; i < I.length; i += 3) { const [f, g, h] = [st[I[i]], st[I[i + 1]], st[I[i + 2]]], up = (g[3] - f[3]) * (h[2] - f[2]) - (g[2] - f[2]) * (h[3] - f[3]); if (up > .001) tri.push(`M${X(f[2])} ${Z(f[3])}L${X(g[2])} ${Z(g[3])}L${X(h[2])} ${Z(h[3])}Z`); }
      if (tri.length) plan1.push(`<path d="${tri.join('')}" ${op}>${tip}</path>`); const tri2 = []; for (let i = 0; i < I.length; i += 3) { const T = [st[I[i]], st[I[i + 1]], st[I[i + 2]]]; if ((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) < (T[1][1] - T[0][1]) * (T[2][0] - T[0][0])) T.reverse(); if (Math.max(...T.map(t => t[0])) - Math.min(...T.map(t => t[0])) < 24) tri2.push(`M${T.map(t => `${E(t[0])} ${Y(t[1])}`).join('L')}Z`); } if (tri2.length) side.push(`<path d="${tri2.join('')}" ${op}>${tip}</path>`); }
    else if (c.t === 'pit') { const [w, , d] = c.s ?? [6, 1, 6], op = 'fill="#ff5a1f" fill-opacity=".14" stroke="#ff5a1f" stroke-dasharray="5 4"'; plan1.push(poly(c.pts ? c.pts.map(v => [c.p[0] + v[0], c.p[2] + v[1]]) : corner(c, w, d), op)); const l = c.pts ? d : along(w, d); bar(q.s - l / 2, q.s + l / 2, c.p[1] - 1.75, c.p[1] + .25, op); }
    else if (['mover', 'phasepad', 'crumble', 'slotstep', 'crusher', 'trampoline', 'speedpad', 'conveyor'].includes(c.t)) { const [w, h, d] = c.s ?? [4, .8, 4], l = along(w, d), op = `fill="${c.t === 'crusher' ? '#ff5a4e' : '#3fd0c4'}" fill-opacity=".85" stroke="#fff"`; plan1.push(poly(corner(c, w, d), op)); bar(q.s - l / 2, q.s + l / 2, c.t === 'crusher' ? c.p[1] : c.p[1] - h, c.t === 'crusher' ? c.p[1] + h : c.p[1], op); if (c.amp && c.t === 'mover') { if (c.axis === 'y') bar(q.s - .15, q.s + .15, c.p[1] - c.amp, c.p[1] + c.amp, 'fill="#3fd0c4"'); else { const ax = c.axis === 'z' ? [0, c.amp] : [c.amp * (c.travelSign ?? 1), c.orbit?.[1] ?? 0]; plan1.push(`<line x1="${X(c.p[0] - ax[0])}" y1="${Z(c.p[2] - ax[1])}" x2="${X(c.p[0] + ax[0])}" y2="${Z(c.p[2] + ax[1])}" stroke="#3fd0c4" stroke-width="2"/>`); } } }
    else if (c.t === 'rail') { const pts = (c.pts ?? [[0, -(c.len ?? 12) / 2], [0, (c.len ?? 12) / 2]]).map(v => ({ x: c.p[0] + v[0], y: c.p[1] + (v[3] ?? 0), z: c.p[2] + v[1] })); plan1.push(`<polyline points="${pts.map(v => `${X(v.x)},${Z(v.z)}`).join(' ')}" fill="none" stroke="#ffd23f" stroke-width="3">${tip}</polyline>`); side.push(`<polyline points="${pts.map(v => `${E(line.locate(v, q.s).s)},${Y(v.y)}`).join(' ')}" fill="none" stroke="#ffd23f" stroke-width="3">${tip}</polyline>`); }
    else if (/ladder|rigging|ropeswing|pendulum/.test(c.t)) { const len = c.len ?? 5.6, hue = c.t === 'pendulum' ? '#ff5a4e' : c.t === 'ropeswing' ? '#ffb765' : '#ff9d3f', r = /swing|pend/.test(c.t) ? len * Math.sin(c.amp ?? .85) : 0; plan1.push(`<circle cx="${X(c.p[0])}" cy="${Z(c.p[2])}" r="5" fill="${hue}" stroke="#000">${tip}</circle>`); const ax = Math.abs(Math.cos((c.yaw ?? 0) * Math.PI / 180 - Math.PI / 2 + line.plan.at(q.s).h * Math.PI / 180)); side.push(`<path d="M${E(q.s)} ${Y(c.p[1])}V${Y(c.p[1] - len)}${r ? `M${E(q.s - r * ax)} ${Y(c.p[1] - len * Math.cos(c.amp ?? .85))}L${E(q.s)} ${Y(c.p[1])}L${E(q.s + r * ax)} ${Y(c.p[1] - len * Math.cos(c.amp ?? .85))}` : ''}" stroke="${hue}" stroke-width="${r ? 1.5 : 4}" fill="none">${tip}</path>`); }
    else if (c.t === 'zone') { const [w, , d] = c.s ?? [14, 1, 10]; plan1.push(poly(corner({ ...c, yaw: 0 }, w, d), 'fill="#9a6cff" fill-opacity=".10" stroke="#9a6cff"')); }
    else if (look[c.t]) { const r = c.t === 'wumpa' ? 1.8 : c.t === 'crate' ? BOX * k / 2 : 5, hue = c.t === 'crate' ? { nitro: '#4be04b', tnt: '#ff4040', metal: '#9fb0bd', bouncy: '#ffd24a', bang: '#b9c6d0' }[c.kind] ?? look.crate : look[c.t]; plan1.push(`<rect x="${(X(c.p[0]) - r).toFixed(1)}" y="${(Z(c.p[2]) - r).toFixed(1)}" width="${2 * r}" height="${2 * r}" fill="${hue}" stroke="#000">${tip}</rect>`); if (c.t === 'crate' || c.t === 'checkpoint') bar(q.s - BOX / 2, q.s + BOX / 2, c.p[1], c.p[1] + BOX, `fill="${hue}" stroke="#000"`); else side.push(`<circle cx="${E(q.s)}" cy="${Y(c.p[1] + (c.t === 'wumpa' ? 0 : 1))}" r="${c.t === 'wumpa' ? 2 : 5}" fill="${hue}">${tip}</circle>`); }
  }
  const text1 = (x, y, t, size = 13, more = '') => `<text x="${x}" y="${y}" font-size="${size}" ${more}>${esc(t)}</text>`, ticks = range(Math.ceil(a / 10) * 10, Math.floor(b / 10) * 10, 10);
  plan1.push(`<polyline points="${P.map(p => `${X(p[0])},${Z(p[2])}`).join(' ')}" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="6 4"/>`, ...ticks.map(s => { const [x, , z] = line.world(s, 0); return `<circle cx="${X(x)}" cy="${Z(z)}" r="2.4" fill="#fff"/>${s % 20 ? '' : text1((+X(x) + 6).toFixed(1), (+Z(z) - 5).toFixed(1), s, 12)}`; }));
  side.push(`<polyline points="${S.flatMap(s => { const u = line.h(s, true), v = line.h(s); return Math.abs(u - v) > .01 ? [`${E(s)},${Y(u)}`, `${E(s)},${Y(v)}`] : [`${E(s)},${Y(v)}`]; }).join(' ')}" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="6 4"/>`, ...ticks.map(s => `<path d="M${E(s)} ${Y(low)}v-6" stroke="#fff"/>${text1(E(s), (+Y(low) + 14).toFixed(1), s, 12, 'text-anchor="middle"')}`), ...range(Math.ceil(low / 5) * 5, high, 5).map(y => `<path d="M40 ${Y(y)}H${E(b)}" stroke="#fff" stroke-opacity=".12"/>${text1(4, (+Y(y) + 4).toFixed(1), Math.round(y), 11)}`));
  for (const s of plan?.sections ?? []) if (s.to > a && s.from < b) { const [x, , z] = line.world(Math.max(a, s.from), 0); plan1.push(text1((+X(x) + 8).toFixed(1), (+Z(z) + 16).toFixed(1), s.key, 15, 'font-weight="bold" fill="#ffe9a8"')); side.push(`<path d="M${E(Math.max(a, s.from))} 10V${Y(low)}" stroke="#ffe9a8" stroke-opacity=".5"/>`, text1((+E(Math.max(a, s.from)) + 4).toFixed(1), 24, s.key, 14, 'font-weight="bold" style="fill:#ffe9a8"')); }
  const sheet = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" font-family="sans-serif"><style>text{fill:#f3eefc}</style><title>${esc(title)}</title><rect width="100%" height="100%" fill="#1b1828"/>${body.join('\n')}</svg>\n`;
  const files = { plan: sheet(W * k, H * k, plan1, `${data.name}, plan`), side: sheet((b - a) * e + 60, (high - low) * e + 34, side, `${data.name}, side`) };
  const { chromium } = createRequire(import.meta.url)('playwright'), browser = await chromium.launch(), page = await browser.newPage();
  for (const [which, svg] of Object.entries(files)) { const out = path.join(folder, which); writeFileSync(`${out}.svg`, svg); const [w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number); await page.setViewportSize({ width: Math.min(4000, w), height: Math.min(4000, h) }); await page.setContent(`<body style="margin:0">${svg}`); await page.screenshot({ path: `${out}.png` }); console.log(`${out}.svg and .png (${w} x ${h})`); }
  await browser.close();
}
