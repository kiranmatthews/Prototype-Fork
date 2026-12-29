// Print a plan of the saved level, including hand edits. World X is right,
// world -Z is up. The dashed trace follows the camera lane, not a solution.
import { readFileSync } from 'node:fs';

const { components } = JSON.parse(readFileSync(new URL('../../src/levels/sunset-safari-greybox.json', import.meta.url)));
const map = ([x, , z]) => [Math.round(291 + 1.26 * x), Math.round(888 + 1.26 * z)];
const points = list => list.map(p => p.join(',')).join(' ');
const ink = '#292638', cream = '#fff6e4', water = '#71d6cf', red = '#cd3b21';
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1180 1150" width="1180" height="1150">',
  '<title>Sunset Safari · plan and camera lane profile</title>',
  '<desc>The route curls around the valley, climbs once round a baobab, crosses the starting ford and dives into a lagoon.</desc>',
  '<style>text {font-family: system-ui, sans-serif; fill:#292638} .label {font-weight:700;font-size:17px} ' +
    '.small {font-size:14px} .number {fill:white;font-size:12px;font-weight:700;text-anchor:middle}</style>',
  '<rect width="1180" height="1150" fill="#fff6e4"/>',
  '<text x="52" y="63" font-size="37" font-weight="800">Sunset Safari</text>',
  '<text x="1128" y="58" text-anchor="end" class="label">GREY BOX  /  PLAN AND ELEVATION</text>',
  '<path d="M52 92H1128 M52 942H1128" stroke="#dcb894" stroke-width="2"/>',
];
const line = (path, stroke, w, more = '') =>
  svg.push(`<polyline fill="none" stroke="${stroke}" stroke-width="${w}" points="${points(path)}" ${more}/>`);
const label = (x, y, title, desc, align = 'start') => {
  svg.push(`<text x="${x}" y="${y}" text-anchor="${align}" class="label">${title}</text>`);
  if (desc) svg.push(`<text x="${x}" y="${y + 21}" text-anchor="${align}" class="small">${desc}</text>`);
};
const dot = (x, y, r, fill) => svg.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`);
const arrow = (x, y, angle) => svg.push(`<path d="M-7-6L6 0-7 6-4 0Z" transform="translate(${x} ${y}) rotate(${angle})" fill="${red}" stroke="${cream}"/>`);
const falls = (x, y) => {
  dot(x, y, 6, cream);
  dot(x, y, 5, '#146c86');
};

// The cap precedes the skirt. Project the top triangles in height order.
const floors = components.filter(c => c.t === 'mesh' && (c.swimDepth || c.grindTopTriangles && !c.lethal));
for (const c of floors.sort((a, b) => a.p[1] - b.p[1])) {
  const xy = i => map(c.p.map((x, j) => x + c.vertices[3 * i + j])).join(',');
  let d = '';
  const end = c.swimDepth ? c.indices.length : c.grindTopTriangles * 3;
  for (let j = 0; j < end; j += 3) d += 'M' + c.indices.slice(j, j + 3).map(xy).join(' ') + 'Z';
  const color = c.swimDepth ? water : c.p[1] > 39 ? '#e38956' : '#eabe85';
  svg.push(`<path fill="${color}" stroke="${color}" d="${d}"/>`);
}
for (const c of components.filter(c => ['mover', 'crumble', 'trampoline'].includes(c.t))) {
  const [x, y, z] = c.p;
  const offset = c.orbit && c.nm.includes('Willowmill') ? c.orbit[0] : 0;
  dot(...map([x + offset * Math.cos(c.phase ?? 0), y, z + offset * Math.sin(c.phase ?? 0)]), 4.5, '#e79b28');
}
for (const c of components.filter(c => c.t === 'rail'))
  line(c.pts.map(([x, z]) => map([c.p[0] + x, 0, c.p[2] + z])), '#995306', 3);
for (const {p, tide} of components.filter(c => c.tide?.channels)) {
  const here = ([x, z]) => map([p[0] + x, 0, p[2] + z]);
  for (const source of tide.channels.falls) falls(...here(source));
  const [x, z, dx, dz] = tide.channels.outlet;
  line([here([x - dz, z + dx]), here([x + dz, z - dx])], red, 5, 'stroke-linecap="round"');
}

const lane = components.filter(c => c.t === 'camnode' && !c.cameraView);
const trace = lane.map(c => map(c.p));
const checkpoints = components.filter(c => c.t === 'checkpoint');
const home = lane.findIndex(c => c.p[1] > 60);
line(trace.slice(0, home + 1), ink, 2.8, 'stroke-dasharray="5 3"');
line(trace.slice(home), cream, 6);
line(trace.slice(home), ink, 2.8, 'stroke-dasharray="5 3"');
for (let j = 16; j < trace.length - 2; j += 22) {
  const [x, y] = trace[j], [u, v] = trace[j + 2];
  if (checkpoints.some(c => Math.hypot(map(c.p)[0] - x, map(c.p)[1] - y) < 20)) continue;
  arrow(x, y, Math.round(Math.atan2(v - y, u - x) * 180 / Math.PI));
}
for (const [n, c] of checkpoints.entries()) {
  const [x, y] = map(c.p);
  dot(x, y, 12, cream);
  dot(x, y, 10.5, ink);
  svg.push(`<text x="${x}" y="${y + 4}" class="number">${n + 1}</text>`);
}
for (const [name, t] of [['Start', 'spawn'], ['Gate', 'gate']]) {
  const [x, y] = t === 'gate' ? map(components.find(c => c.t === t).p) : map([0, 0, 0]);
  dot(x, y, 7, red);
  label(x - 27, y + 5, name, '', 'end');
}

label(225, 149, 'Giraffe gate', 'High jump or low chute');
line([[335, 182], [351, 215]], '#a27b68', 1.5);
label(431, 117, 'Mill pond', 'Dive for the jetty', 'middle');
line([[423, 145], [416, 164]], '#a27b68', 1.5);
label(541, 263, 'Willowmill', 'Two opposing 110° arcs', 'middle');
line([[541, 238], [541, 199]], '#a27b68', 1.5);
label(666, 119, 'Powder sluice', 'Moving TNT', 'middle');
label(820, 128, 'The migration', 'Vault the herd');
label(973, 303, 'Hippo pools', 'Drifting Nitro');
label(973, 376, 'Broad reach', 'Skim the long side');
label(994, 479, 'Tidal bend', 'Swim right at high tide');
label(925, 588, 'Ribs of the gorge', 'The stone overtakes');
label(870, 726, 'Acacia crowns', 'Cross between boughs');
label(794, 818, 'Root spring', 'Carve out of the bowl');
line([[777, 810], [746, 788]], '#a27b68', 1.5);
label(632, 834, 'Baobab', 'Climb one full turn', 'middle');
label(455, 677, 'Last board run', 'Bank, rail or undercut', 'middle');
label(339, 875, 'Sunback', 'Out under the feet, home over the back');
label(202, 813, 'Twin pools', 'Follow the drifting boxes', 'end');
line([[213, 818], [255, 816]], '#a27b68', 1.5);
label(315, 608, 'Split trunk', 'The branches cross');
label(239, 539, 'The oxbow', 'Ride the lifts or the rail');
label(259, 417, 'Dam crown', 'Try the high bounce');
label(260, 320, 'The high bank', 'Grind across the bend');
label(153, 352, 'Scour pool', 'Drop off the lip', 'end');

line([[466, 397], [514, 397]], ink, 3, 'stroke-dasharray="5 3"');
label(530, 403, 'Camera lane');
for (const [y, color, name] of [[438, '#eabe85', 'Ground'], [477, '#e79b28', 'Motion, springs and crumbles'], [516, water, 'Swim for boxes']]) {
  dot(490, y, 8, color);
  label(530, y + 6, name);
}
falls(490, 555);
label(530, 561, 'Waterfall');
line([[660, 555], [677, 555]], red, 5, 'stroke-linecap="round"');
label(694, 561, 'Outlet');
line([[726, 514], [748, 514]], '#995306', 3);
label(761, 520, 'Rail');
line([[466, 597], [592, 597]], ink, 2);
label(609, 603, '100 m');

const distance = [0];
for (let j = 1; j < lane.length; j++) {
  const [x, , z] = lane[j].p, q = lane[j - 1].p;
  distance.push(distance.at(-1) + Math.hypot(x - q[0], z - q[2]));
}
label(52, 979, 'Camera lane elevation');
const profile = lane.map((c, j) => [Math.round(58 + 1068 * distance[j] / distance.at(-1)), Math.round(1087 - c.p[1] * 1.49)]);
for (const y of [0, 20, 40, 60]) {
  const height = Math.round(1087 - y * 1.49);
  line([[58, height], [1126, height]], '#dcbe9c', 1);
  svg.push(`<text x="48" y="${height + 4}" text-anchor="end" class="small">${y}</text>`);
}
line(profile, ink, 3);
for (let s = 0; s < distance.at(-1); s += 500) {
  const x = profile[distance.findIndex(d => d >= s)][0];
  label(x, 1121, s + ' m');
}
label(1126, 1121, 'Gate', '', 'end');
svg.push('</svg>');
console.log(svg.join('\n'));
