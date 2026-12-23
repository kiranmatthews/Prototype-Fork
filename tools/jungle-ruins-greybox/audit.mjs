// Static checks of the grey box layout: what a builder can get wrong without seeing it in play.
import { BOX } from './kit.mjs';
const SOLID = new Set(['platform', 'wall', 'crumble', 'mover']), TOPS = new Set(['platform', 'crumble']);
const turned = c => Math.abs((((c.yaw ?? 0) % 180) + 180) % 180 - 90) < 1, square = c => { const a = (((c.yaw ?? 0) % 90) + 90) % 90; return a < 1 || a > 89; };
/** World box of a block, or null for a shape this check does not know. */
export function boxOf(c) {
  if (!c.s || c.pts || !square(c)) return null; const [w, h, d] = c.s, [sx, sz] = turned(c) ? [d, w] : [w, d];
  const top = c.t === 'platform' ? c.p[1] + h / 2 : c.t === 'wall' ? c.p[1] + h : c.p[1];
  return { x0: c.p[0] - sx / 2, x1: c.p[0] + sx / 2, z0: c.p[2] - sz / 2, z1: c.p[2] + sz / 2, y0: top - h, y1: top, c };
}
const cross = (a, b, e = .02) => a.x0 < b.x1 - e && b.x0 < a.x1 - e && a.z0 < b.z1 - e && b.z0 < a.z1 - e;
const at = c => `${c.nm ?? c.t} (${c.p.map(v => +v.toFixed(1)).join(', ')})`;
/**
 * An edge under another block is no edge to grind: whoever presses Grind on the floor above would be pulled down through it.
 * Turns grinding off on every block whose edges along the way (`lane`: points of the course line) all lie covered.
 */
export function closeCoveredEdges(components, lane) {
  const solid = components.filter(c => (c.t === 'platform' || c.t === 'wall') && c.solid !== false).map(boxOf).filter(Boolean);
  for (const a of solid) {
    if (a.c.edgeGrinding !== undefined) continue;
    const over = solid.filter(q => q !== a && q.y0 < a.y1 + 1.2 && q.y1 > a.y1 + .12 && cross(q, { x0: a.x0 - .1, x1: a.x1 + .1, z0: a.z0 - .1, z1: a.z1 + .1 })); if (!over.length) continue;
    const covered = (x0, z0, x1, z1) => { const n = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .5)); let k = 0; for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; if (over.some(q => x > q.x0 - .02 && x < q.x1 + .02 && z > q.z0 - .02 && z < q.z1 + .02)) k++; } return k / n; };
    const x = (a.x0 + a.x1) / 2, z = (a.z0 + a.z1) / 2; let near = 1, best = Infinity; // the course line's direction beside it
    for (let i = 1; i < lane.length; i++) { const d = Math.hypot(lane[i].p[0] - x, lane[i].p[1] - a.y1, lane[i].p[2] - z); if (d < best) { best = d; near = i; } }
    const p = lane[near - 1].p, q = lane[Math.min(near + 1, lane.length - 1)].p, dx = Math.abs(q[0] - p[0]), dz = Math.abs(q[2] - p[2]);
    const alongX = dx > dz * .3 ? [covered(a.x0, a.z0, a.x1, a.z0), covered(a.x1, a.z1, a.x0, a.z1)] : [], alongZ = dz > dx * .3 ? [covered(a.x1, a.z0, a.x1, a.z1), covered(a.x0, a.z1, a.x0, a.z0)] : [];
    if ([...alongX, ...alongZ].every(v => v > .9)) a.c.edgeGrinding = false;
  }
}
export function audit(components, { only = null } = {}) {
  const out = [], say = (kind, text) => out.push(`${kind}: ${text}`), mine = c => !only || only.has(c.grp);
  const blocks = components.filter(c => SOLID.has(c.t) && c.solid !== false).map(boxOf).filter(Boolean), floors = blocks.filter(b => TOPS.has(b.c.t) || b.c.t === 'wall');
  // Two tops in one plane, one over the other: they flicker, and he walks on whichever comes first.
  floors.sort((a, b) => a.x0 - b.x0);
  for (let i = 0; i < floors.length; i++) for (let j = i + 1; j < floors.length && floors[j].x0 < floors[i].x1; j++) {
    const a = floors[i], b = floors[j]; if (!cross(a, b) || (!mine(a.c) && !mine(b.c))) continue;
    if (Math.abs(a.y1 - b.y1) < .012 && a.c.color !== b.c.color) say('FLICKER', `${at(a.c)} and ${at(b.c)} share a top at ${a.y1.toFixed(2)}`);
    const high = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (high < .1 || a.c.color === b.c.color || a.c.invisible || b.c.invisible) continue;
    for (const [k, lo, hi] of [['x0', 'z0', 'z1'], ['x1', 'z0', 'z1'], ['z0', 'x0', 'x1'], ['z1', 'x0', 'x1']]) {
      const from = Math.max(a[lo], b[lo]), to = Math.min(a[hi], b[hi]), foot = Math.max(a.y0, b.y0); if (Math.abs(a[k] - b[k]) >= .012 || to - from <= .1) continue;
      const out = a[k] + (k[1] === '0' ? -.06 : .06), seen = [.1, .3, .5, .7, .9].some(u => [.1, .3, .5, .7, .9].some(v => { const h = foot + high * v, w = from + (to - from) * u, [x, z] = k[0] === 'x' ? [out, w] : [w, out]; return !blocks.some(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && h > q.y0 && h < q.y1); }));
      if (seen) { say('SIDES FLICKER', `${at(a.c)} and ${at(b.c)} share a side at ${k[0]} ${a[k].toFixed(2)}: set one back by .1`); break; }
    }
  }
  // A sliding step that is in shows its face in the plane of its mouth. A wall's face in that very plane flickers with it.
  for (const c of components) if (c.t === 'slotstep' && mine(c)) {
    const b = boxOf(c), yaw = (c.yaw ?? 0) * Math.PI / 180, [k, u] = Math.abs(Math.sin(yaw)) > .5 ? ['x', 'z'] : ['z', 'x'];
    const mouth = (b[`${k}0`] + b[`${k}1`]) / 2 - c.s[2] / 2 * (k === 'x' ? Math.sin(yaw) : Math.cos(yaw));
    const wall = blocks.find(q => q.c !== c && [q[`${k}0`], q[`${k}1`]].some(v => Math.abs(v - mouth) < .03) && q[`${u}0`] < b[`${u}1`] - .1 && b[`${u}0`] < q[`${u}1`] - .1 && q.y0 < b.y1 - .1 && b.y0 < q.y1 - .1);
    if (wall) say('CLOSED STEP FLICKERS', `${at(c)} closes in the face of ${at(wall.c)}: set it .1 out`);
  }
  // The top of a `wall` is a hole: he sinks in and is pushed out of the level. So a wall ends out of his reach (his highest jump is
  // 7 m) or it is a platform.
  const tops = [...blocks.filter(b => TOPS.has(b.c.t)), ...components.filter(c => c.t === 'crate').map(c => ({ x0: c.p[0] - BOX / 2, x1: c.p[0] + BOX / 2, z0: c.p[2] - BOX / 2, z1: c.p[2] + BOX / 2, y1: c.p[1] + BOX, c }))], REACH = 7.1;
  const away = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.z0 - b.z1, b.z0 - a.z1));
  for (const w of blocks.filter(b => b.c.t === 'wall' && mine(b.c))) {
    const near = tops.filter(f => f.y1 > w.y1 - REACH && f.y1 < w.y1 - .3 && away(f, w) < 3.5).sort((a, b) => b.y1 - a.y1)[0]; if (!near) continue;
    let open = 0; for (const u of [.02, .25, .5, .75, .98]) for (const v of [.02, .25, .5, .75, .98]) { const x = w.x0 + (w.x1 - w.x0) * u, z = w.z0 + (w.z1 - w.z0) * v; if (!blocks.some(b => b !== w && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y0 < w.y1 + .1 && (b.y1 > near.y1 + REACH || (TOPS.has(b.c.t) && b.y1 >= w.y1 - .01)))) open++; }
    if (open) say('WALL TOP IN REACH', `${at(w.c)} ends ${(w.y1 - near.y1).toFixed(1)} m above ${at(near.c)}: raise it to ${(near.y1 + REACH).toFixed(1)} or make it a platform`);
  }
  // A walker's lane: something solid from .25 to 2.6 m over a floor's middle means he cannot stand there; told only for small floors.
  for (const f of blocks.filter(b => TOPS.has(b.c.t) && mine(b.c))) { const w = Math.min(f.x1 - f.x0, f.z1 - f.z0); if (w < 1.15 && !/body of the slope/.test(f.c.nm)) say('THIN', `${at(f.c)} is ${w.toFixed(2)} m wide`); }
  const slanted = components.filter(c => TOPS.has(c.t) && c.s && !c.pts && !square(c)).map(c => { const k = c.yaw * Math.PI / 180; return { c, y1: c.t === 'platform' ? c.p[1] + c.s[1] / 2 : c.p[1], on: (x, z) => { const dx = x - c.p[0], dz = z - c.p[2]; return Math.abs(dx * Math.cos(k) - dz * Math.sin(k)) < c.s[0] / 2 && Math.abs(dx * Math.sin(k) + dz * Math.cos(k)) < c.s[2] / 2; } }; });
  const under = (x, z, y, slack = .06) => slanted.some(q => Math.abs(q.y1 - y) < slack && q.on(x, z)) || blocks.some(b => x > b.x0 - .02 && x < b.x1 + .02 && z > b.z0 - .02 && z < b.z1 + .02 && Math.abs(b.y1 - y) < slack), crates = components.filter(c => c.t === 'crate');
  for (const c of crates.filter(mine)) {
    const [x, y, z] = c.p, r = BOX / 2 - .03;
    if (c.kind && /slot|hover|air/.test(c.kind)) continue;
    const held = under(x, z, y, .08) || crates.some(q => q !== c && Math.abs(q.p[0] - x) < BOX * .6 && Math.abs(q.p[2] - z) < BOX * .6 && Math.abs(q.p[1] + BOX - y) < .1); if (!held && !c.float) say('CRATE IN THE AIR', at(c));
    for (const q of crates) if (q !== c && Math.abs(q.p[0] - x) < BOX - .05 && Math.abs(q.p[2] - z) < BOX - .05 && Math.abs(q.p[1] - y) < BOX - .05 && crates.indexOf(q) > crates.indexOf(c)) say('CRATES OVERLAP', `${at(c)} and ${at(q)}`);
    for (const b of blocks) if (b.x0 < x + r && b.x1 > x - r && b.z0 < z + r && b.z1 > z - r && b.y1 > y + .1 && b.y0 < y + BOX - .1) say('CRATE IN A WALL', `${at(c)} in ${at(b.c)}`);
  }
  for (const c of components.filter(q => mine(q) && ['checkpoint', 'enemy', 'gate', 'crystal', 'colouredgem', 'clock', 'bonusplatform'].includes(q.t))) {
    if (!under(c.p[0], c.p[2], c.p[1], .35)) say('NO FLOOR UNDER', at(c));
    if (c.t === 'checkpoint') { const b = blocks.find(b => c.p[0] > b.x0 && c.p[0] < b.x1 && c.p[2] > b.z0 && c.p[2] < b.z1 && Math.abs(b.y1 - c.p[1]) < .35); if (b && Math.min(c.p[0] - b.x0, b.x1 - c.p[0], c.p[2] - b.z0, b.z1 - c.p[2]) < 1.2) say('CHECKPOINT AT AN EDGE', at(c)); }
  }
  const names = new Map(); for (const c of components.filter(q => mine(q) && ['slotstep', 'crusher', 'mover', 'rail'].includes(q.t))) { if (names.has(c.nm)) say('SAME NAME', at(c)); names.set(c.nm, c); }
  return out;
}
