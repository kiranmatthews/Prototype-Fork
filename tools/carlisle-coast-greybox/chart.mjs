// Draws the course on one sheet, from above and from the side, out of the level file as it is now.
//   node tools/carlisle-coast-greybox/chart.mjs [out.svg]        (docs/CARLISLE_COAST_GREYBOX.svg)
import { readFileSync, writeFileSync } from 'node:fs';
import { C, clamp, shade } from './course.mjs';
import { SECTIONS, plan, start } from './path.mjs';

const level = JSON.parse(readFileSync(new URL('../../src/levels/carlisle-coast-greybox.json', import.meta.url), 'utf8')), out = process.argv[2] ?? new URL('../../docs/CARLISLE_COAST_GREYBOX.svg', import.meta.url);
const names = level.groups.filter(g => /^\d\d · /.test(g.nm)).map(g => g.nm.slice(5)), W = 1600, H = 780, svg = [], add = (t, a, inner = '') => svg.push(`<${t} ${Object.entries(a).map(([k, v]) => `${k}="${typeof v === 'number' ? Math.round(v * 10) / 10 : v}"`).join(' ')}${inner === '' ? '/>' : `>${inner}</${t}>`}`);
const text = (x, y, s, o = {}) => add('text', { x, y, 'font-family': 'system-ui, sans-serif', 'font-size': 13, fill: '#20364a', ...o }, String(s).replace(/&/g, '&amp;'));
const cams = level.components.filter(c => c.t === 'camnode' && !c.cameraView), station = c => { let b = [1e9, 0]; cams.forEach((q, i) => { const d = (q.p[0] - c.p[0]) ** 2 + (q.p[2] - c.p[2]) ** 2 + (q.p[1] - c.p[1]) ** 2 * .3; if (d < b[0]) b = [d, i]; }); return clamp(-14 + 3.5 * b[1], 0, plan.length); };
const kind = c => c.t === 'trampoline' || c.t === 'mover' && c.bounce ? 'net' : c.t === 'mover' ? c.spin ? 'turn' : 'move' : c.slip ? 'ice' : c.t === 'rail' ? 'rail' : /^(platform|mesh)$/.test(c.t) && c.solid !== false && c.scenerySolid !== false && !/kerb|stalk|axle|post|legs/i.test(c.nm ?? '') ? 'deck' : null;
/** The ice, slab by slab, as [station, height] down its middle. */
const ice = level.components.filter(c => c.slip && c.vertices).map(c => { const at = []; for (let i = 0; i < c.vertices.length; i += 3) at.push({ p: [0, 1, 2].map(k => c.p[k] + c.vertices[i + k]) }); const top = at.slice(0, (c.grindTopTriangles + 2) * 3), by = new Map(); for (const q of top) { const s = Math.round(station(q) / 3.5) * 3.5, l = by.get(s) ?? by.set(s, []).get(s); l.push(q.p[1]); } return [...by].map(([s, l]) => [s, l.reduce((a, b) => a + b, 0) / l.length]).sort((a, b) => a[0] - b[0]); }).filter(l => l.length > 2);
const PAINT = { net: C.net, move: C.machine, turn: C.spin2, ice: '#4db4e6', rail: C.gold, deck: '#a98f63' };
add('rect', { width: W, height: H, fill: '#eef6fa' });
text(40, 38, 'Carlisle Coast (Grey Box)', { 'font-size': 22, 'font-weight': 700 }); text(40, 60, `${(plan.length / 1000).toFixed(2)} km, ${SECTIONS.length} sections, ${level.components.filter(c => kind(c) === 'net').length} nets. Metres from the start along the course; every section begins at its checkpoint.`);
// From above, north to the right.
{ const P = []; for (let s = 0; s <= plan.length; s += 4) P.push(plan.world(s)); const x0 = Math.min(...P.map(p => p[0])), z1 = Math.max(...P.map(p => p[1])), z0 = Math.min(...P.map(p => p[1])), k = (W - 80) / (z1 - z0), X = z => 40 + (z1 - z) * k, Y = x => 100 + (x - x0) * k;
  add('rect', { x: 20, y: 76, width: W - 40, height: Y(Math.max(...P.map(p => p[0]))) - 40, rx: 8, fill: '#cfe5ef' });
  const line = (a, b, colour, w) => add('polyline', { points: Array.from({ length: Math.ceil((b - a) / 4) + 1 }, (_, i) => plan.world(Math.min(b, a + i * 4))).map(([x, z]) => `${X(z).toFixed(1)},${Y(x).toFixed(1)}`).join(' '), fill: 'none', stroke: colour, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  line(0, plan.length, '#fffaf0', 7); for (const l of ice) line(l[0][0], l.at(-1)[0], '#4db4e6', 7);
  for (const c of level.components) { const q = kind(c); if (q === 'net' || q === 'move' || q === 'turn') { const wide = Math.max(2.4, (c.s?.[0] ?? 6) / 2 * k); add('circle', { cx: X(c.p[2]), cy: Y(c.p[0]), r: q === 'net' ? 3.2 : clamp(wide, 3, 9), fill: PAINT[q], ...(q === 'net' ? {} : { 'fill-opacity': .75 }) }); } }
  SECTIONS.forEach(([id], i) => { const [x, z] = plan.world(start(id) + 3), a = plan.at(start(id) + 3).h * Math.PI / 180, dx = -Math.cos(a) * 15, dy = Math.sin(a) * 0 - Math.abs(Math.cos(a)) * 0; add('circle', { cx: X(z), cy: Y(x), r: 9.5, fill: '#20364a' }); text(X(z), Y(x) + 4.5, i + 1, { fill: '#ffffff', 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle' }); });
  text(W - 60, 96, 'N →', { 'font-weight': 700, 'text-anchor': 'end' }); }
// From the side.
{ const top = 330, base = 690, high = 90, X = s => 40 + s / plan.length * (W - 80), Y = y => base - y / high * (base - top);
  add('rect', { x: 20, y: top - 26, width: W - 40, height: base - top + 60, rx: 8, fill: '#ffffff' }); add('rect', { x: 20, y: Y(0), width: W - 40, height: 34, fill: '#7fb4d3' });
  for (const y of [20, 40, 60, 80]) { add('line', { x1: 40, x2: W - 40, y1: Y(y), y2: Y(y), stroke: '#dbe6ec', 'stroke-width': 1 }); text(24, Y(y) - 3, `${y} m`, { 'font-size': 11, fill: '#7c93a3' }); }
  SECTIONS.forEach(([id], i) => { const x = X(start(id)); add('line', { x1: x, x2: x, y1: top - 10, y2: Y(0), stroke: '#c9d6de', 'stroke-width': 1, 'stroke-dasharray': '3 4' }); add('circle', { cx: x + 10, cy: top - 6, r: 9.5, fill: '#20364a' }); text(x + 10, top - 1.5, i + 1, { fill: '#ffffff', 'font-size': 12, 'font-weight': 700, 'text-anchor': 'middle' }); });
  for (const l of ice) add('polyline', { points: l.map(([s, y]) => `${X(s).toFixed(1)},${Y(y).toFixed(1)}`).join(' '), fill: 'none', stroke: PAINT.ice, 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  for (const c of level.components) { const q = kind(c); if (!q || q === 'ice') continue; const s = station(c), y = Y(c.p[1]);
    if (q === 'rail' && c.pts) { add('polyline', { points: c.pts.map(([x, z, , y]) => ({ p: [c.p[0] + x, c.p[1] + y, c.p[2] + z] })).map(q => `${X(station(q)).toFixed(1)},${Y(q.p[1]).toFixed(1)}`).join(' '), fill: 'none', stroke: PAINT.rail, 'stroke-width': 2.5 }); continue; } // (a rail's knots: across, along, twist, up)
    const w = Math.max(3, (q === 'net' ? c.s[2] : c.t === 'platform' ? c.s[2] : Math.min(26, c.s?.[2] ?? 6)) / plan.length * (W - 80)); if (q === 'deck' && c.t !== 'platform') continue; add('rect', { x: X(s) - w / 2, y: y - (q === 'net' ? 2 : 1.5), width: w, height: q === 'net' ? 4.5 : 3, fill: PAINT[q] }); }
  names.forEach((n, i) => text(40 + (i % 9) * 172, base + 58 + Math.floor(i / 9) * 20, `${i + 1}  ${n}`, { 'font-size': 12.5 })); }
[['net', 'net'], ['ice', 'slide'], ['move', 'travels'], ['turn', 'turns'], ['rail', 'rail'], ['deck', 'deck']].forEach(([k, n], i) => { add('rect', { x: 900 + i * 112, y: 28, width: 16, height: 10, rx: 2, fill: PAINT[k] }); text(922 + i * 112, 38, n); });
writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plan and side view of Carlisle Coast (Grey Box)">\n${svg.join('\n')}\n</svg>\n`);
console.log('drawn', String(out));
