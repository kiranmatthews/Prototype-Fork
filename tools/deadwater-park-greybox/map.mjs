// A guide to the two crossings. Draw the actual ordered camera lane and
// the rails from the editor file. This script never rebuilds the layout.
import { readFileSync } from 'node:fs';

const { components, spawn } = JSON.parse(
  readFileSync(new URL('../../src/levels/deadwater-park-greybox.json', import.meta.url))
);
const all = t => components.filter(k => k.t === t);
const of = t => all(t)[0].p;
const gate = of('gate'),
  crystal = of('crystal'),
  bonus = of('bonusplatform');
const lane = all('camnode')
  .filter(k => !k.cameraView)
  .map(k => k.p);
const dist = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
const nearest = p => lane.reduce((best, q, i) => (dist(q, p) < dist(lane[best], p) ? i : best), 0);
lane.splice(nearest(gate), Infinity, gate);
lane.splice(0, nearest(spawn) + 1, spawn);
// Above the turn under the slide, the wall camera follows the skater
// to the coping and back. Use the two actual contact sheets in the
// elevation profile instead of the short input spine under them.
const wall = components.find(k => k.nm.startsWith('Giant shared vert wall'));
const vert = wall.p, mouth = nearest(vert);
const firstBelow = lane.findIndex((q, i) => i > mouth && q[2] > vert[2] + 8);
const curve = [components.find(k => k.nm === 'Foot of the vert'), wall].flatMap(k => {
  const points = [];
  for (let i = 6; i < k.vertices.length; i += 6)
    points.push([vert[0], vert[1] + k.vertices[i + 1], vert[2] + k.vertices[i + 2]]);
  return points;
});
lane.splice(mouth + 1, firstBelow - mouth - 1, ...curve, ...curve.slice(0, -1).reverse(), vert);
const end = lane.length - 1;
let length = 0;
const metres = lane.map((q, i) => (i === 0 ? 0 : (length += dist(q, lane[i - 1]))));
// Editor stations stop at each loop. Horizontal distance locates
// the callouts before the coaster, even if the knot spacing changes.
let station = 0;
const run = lane.map(([x, , z], i) => (i === 0 ? 0 : (station += Math.hypot(x - lane[i - 1][0], z - lane[i - 1][2]))));
// The rebuilt opening has its own local track and rejoins the
// main station line at the photo bridge.
const bridge = nearest([-18, 108, 54]);
const at = s => run.findIndex(m => m >= run[bridge] + s - 170);
const dive = components.find(k => k.nm === 'Giant vert left entry drop').p;
const n = x => Math.round(x * 10) / 10;
const angle = (64 * Math.PI) / 180;
const plan = ([x, , z]) => [
  n(311 + 0.808 * (x * Math.cos(angle) - z * Math.sin(angle))),
  n(344 + 0.808 * (z * Math.cos(angle) + x * Math.sin(angle))),
];
const profile = ([, y], i) => [n(101 + (1450 * metres[i]) / length), n(833 - 0.48 * y)];
const ink = '#122f40',
  water = '#007b7e',
  cream = '#fff8e8',
  rust = '#b44029',
  amber = '#ffac31',
  purple = '#8a43aa',
  faint = '#93b6ae';
const draw = console.log;
const label = (x, y, words, style = '', anchor = 'start') =>
  draw(`<text x="${x}" y="${y}" text-anchor="${anchor}" class="${style}">${words}</text>`);
const line = (d, stroke, w, fill = 'none', extra = '') =>
  draw(`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`);
const poly = (pts, ...opts) => line('M' + pts.join(' '), ...opts);
const dot = ([x, y], r, col, stroke = cream, w = 2) =>
  draw(`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="${stroke}" stroke-width="${w}"/>`);
function gem([x, y]) {
  line(`M${x},${y - 17}l10 12-10 22-10-22Z`, cream, 2, purple);
  line(`M${x - 4},${y - 6}l4-5 0 18Z`, 'none', 0, '#f6baff');
}
draw(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1640 988" width="1640" height="988" stroke-linecap="round" stroke-linejoin="round">
<title>Deadwater Park · ride map</title>
<desc>The course winds underneath its own opening slide and the tipping bucket before descending through three loops. A side view shows how to reach the crystal on the second Boomerang wall.</desc>
<style>
text{font-size:21px;font-family:'DejaVu Sans',sans-serif;fill:${ink}}.title{font-size:56px;font-weight:800;letter-spacing:-2px}.cap{font-weight:700;letter-spacing:2.2px;font-size:17px;fill:${water}}.bold{font-weight:700}.accent{font-weight:700;fill:${rust}}.small{font-size:18px}.cp{fill:white;font-weight:700;font-size:14px}.step{font-weight:700;font-size:18px;fill:${water}}.crystal{font-weight:700;fill:${purple}}
</style>
<rect width="1640" height="988" fill="${cream}"/>`);
label(62, 47, 'GREY BOX   /   ROUTE GUIDE', 'cap');
label(60, 109, 'Deadwater Park', 'title');
label(1578, 64, '14 checkpoints   /   3 loops   /   379 m descent', 'bold', 'end');
label(1578, 103, '114 boxes on the main course     +     32 in the Valve House', '', 'end');
line('M64 135H1576 M64 690H1576', faint, 2);
const path = lane.map(plan);
const knots = lane.map(profile);
const loopNodes = all('camnode').filter(k => /^Inside ring/.test(k.nm));
const rings = [1, 2, 3].map(i => nearest(loopNodes.find(k => k.nm === 'Inside ring ' + i).p));
const bands = [
  [0, at(1067), water],
  [at(1067), at(1514), rust],
  [at(1514), at(2308), water],
  [at(2308), end, ink],
];
for (const [a, b, colour] of bands) poly(path.slice(a, b + 1), colour, 13);
// Upper lanes across the two overpasses.
for (const [a, b] of [
  [196, 284],
  [1676, 1768],
]) {
  const part = path.slice(at(a), at(b) + 1);
  poly(part, cream, 23);
  poly(part, water, 13);
}
for (const idx of rings) poly(path.slice(idx - 1, idx + 32), amber, 7);
const arrows = [285, 429, 540, 718, 829, 1088, 1144, 1324, 1536, 1649, 1793, 1930, 2093, 2230].map(at);
for (const i of [nearest(dive), bridge - 45, bridge - 16, ...arrows]) {
  const [x, y] = path[i],
    [a, b] = path[i + 1];
  line(
    'M-4 -5L2 0-4 5',
    cream,
    2.8,
    'none',
    `transform="translate(${x} ${y}) rotate(${n((Math.atan2(b - y, a - x) * 180) / Math.PI)})"`
  );
}
for (const [i, k] of all('checkpoint').entries()) {
  const [x, y] = plan(k.p);
  dot([x, y], 13, ink);
  label(x, y + 5, i + 1, 'cp', 'middle');
}
function call([x, y], tx, ty, words, anchor = 'start', style = 'bold') {
  const ex = tx + (anchor === 'end' ? 10 : -10);
  line(`M${x} ${y} L${ex} ${ty - 7}`, faint, 1.7);
  label(tx, ty, words, style, anchor);
}
dot(plan(spawn), 10, amber, ink, 3);
label(70, 371, 'Start', 'bold');
call(plan(components.find(k => k.nm === 'Timing switch' && k.t === 'crate').p), 92, 435, 'Splashdown');
call(plan(curve.at(-1)), 180, 285, 'High dive', 'end');
call(path[at(361)], 228, 173, 'Lazy river');
call(path[at(654)], 367, 225, 'Wave Court');
call(path[at(873)], 546, 219, 'Flying Fish');
call(plan(bonus), 518, 361, 'Valve House', 'end', 'accent');
dot(plan(bonus), 7, amber, ink, 2);
call(path[at(1205)], 535, 402, 'Arcade', 'end');
call(path[at(1330)], 587, 469, 'Dual Boomerang', 'end');
call(plan(crystal), 641, 518, 'Broken crown', 'end', 'crystal');
gem(plan(crystal));
call(path[at(1714)], 960, 659, 'Tipping bucket');
call(path[at(1929)], 944, 432, 'Turbine house', 'end');
call(path[at(2110)], 1036, 472, 'Live rail');
call(path[at(2226)], 1141, 589, 'Tornado');
call(path[rings[1] + 16], 1307, 517, 'Triple Death Loop');
call(path[rings[2] - 28], 1364, 393, 'Ravine', 'end');
dot(plan(gate), 10, amber, ink, 3);
label(1575, 438, 'Exit', 'bold', 'end');
label(65, 535, 'RIDING THE PARK', 'cap');
for (const [i, [colour, name]] of [
  [water, 'Ride out either side. Spin from the left rail.'],
  [rust, 'Use Right across the arcade and both bowls.'],
  [ink, 'Keep the board straight for the loops.'],
].entries()) {
  const y = 570 + i * 36;
  line(`M68 ${y - 6}h32`, colour, 10);
  label(121, y, name);
}

// The side-view inset is drawn directly from both rails and the second
// halfpipe. Dashed arcs mark the two jumps, not a simulated trajectory.
const pool = all('vertramp').find(k => k.nm.startsWith('Boomerang two'));
const [cx, floor] = pool.p,
  [r, t] = pool.wallRise,
  u = pool.w;
const sx = x => n(1071 + (x - cx) * 4.4),
  sy = y => n(352 - (y - floor) * 4.4);
const lip = cx + u + t,
  l = sx(lip),
  h = sy(floor + t);
label(824, 182, 'BROKEN CROWN   /   SIDE VIEW', 'cap');
line(
  `M828 ${h}H${sx(cx - u - r)}a${4.4 * r} ${4.4 * r} 0 0 0 ${4.4 * r} ${4.4 * r}H${sx(cx + u)}a${4.4 * t} ${4.4 * t} 0 0 0 ${4.4 * t} -${4.4 * t}H1572`,
  ink,
  7
);
const [upper, back] = ['Upper diving', 'Broken crown'].map(nm => {
  const k = all('rail').find(q => q.nm.startsWith(nm));
  const pts = k.pts.map(([x, , , y]) => [sx(k.p[0] + x), sy(k.p[1] + y)]);
  poly(pts, ink, 8);
  poly(pts, amber, 4);
  return pts;
});
const [x0, y0] = upper[0],
  [x1, y1] = upper.at(-1),
  [x2, y2] = back[1];
const jump = (x, y, z, h) => line(`M${x} ${y} Q${x} ${h - 28} ${z} ${h}`, rust, 3, 'none', 'stroke-dasharray="4 6"');
jump(l, h - 4, x0, y0);
jump(x1 - 6, y1 - 2, x2, y2);
gem([sx(crystal[0]), sy(crystal[1]) - 17]);
label(829, 230, '1   Pop out of the vert.', 'step');
label(1156, 211, '2   Grind.', 'step');
label(1318, 226, '3   Ollie and catch again.', 'step');
label(1294, 321, 'Lower route', 'small');
label(64, 732, 'ELEVATION ALONG THE CAMERA SPINE', 'cap');
label(1575, 732, 'Height in metres', 'small', 'end');
for (const v of [178, 0, -100, -201]) {
  const y = n(833 - v * 0.48);
  line(`M101 ${y}H1551`, faint, 1, 'none', 'stroke-dasharray="3 6"');
  label(86, y + 6, v, 'small', 'end');
}
poly([...knots, [1551, 930], [101, 930]], 'none', 0, '#dbebe2');
for (const [a, b, col] of bands) poly(knots.slice(a, b + 1), col, 4.5);
for (const k of all('checkpoint')) dot(knots[nearest(k.p)], 5.3, ink, cream, 1.5);
for (const i of rings) poly(knots.slice(i - 1, i + 32), rust, 4.5);
for (const [i, v] of [
  [0, 'Start'],
  [at(682), 'Wave Court'],
  [at(1219), 'Arcade'],
  [at(1698), 'Typhoon'],
  [at(2196), 'Tornado'],
  [rings[1] + 16, 'Coaster'],
  [end, 'Exit'],
]) {
  label(knots[i][0], 965, v, 'small', i === 0 ? 'start' : i === end ? 'end' : 'middle');
}
draw('</svg>');
