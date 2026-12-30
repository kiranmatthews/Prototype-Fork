// Draws the map in the course's guide, from the sections and the published level: the way round the mountain by what he is on, the checkpoints, and its heights.
//   node tools/guptus-eruptus-greybox/map.mjs [level.json] [map.svg]
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { survey } from './course.mjs';
import { flags, openCourse } from './folder.mjs';
import { ROOT } from './game.mjs';
import { range } from './kit.mjs';

const { file = path.join(ROOT, 'src/levels/guptus-eruptus-greybox.json') } = flags(), to = process.argv.slice(2).filter(a => !a.startsWith('--'))[1] ?? path.join(ROOT, 'docs/GUPTUS_ERUPTUS_GREYBOX.svg');
const { modules, settings } = await openCourse(), { line, sections } = survey(modules, settings), { components } = JSON.parse(readFileSync(file, 'utf8'));
const W = 1180, H = 1660, TOP = 104, [BASE, TALL] = [1598, 190], K = 2.62, at = (x, z) => [590 + (x + 6) * K, TOP + 26 + (z + 186) * K].map(v => Math.round(v * 10) / 10);
const FOOT = '#c9c0ff', BOARD = '#3cc8d0', KITE = '#ffab4a', INK = '#f2efff', FIRE = '#e8430c';
// What he is on, and the scenes as the guide numbers them. (91 and 92 are the mountain and the night.)
const played = sections.filter(s => Number(s.key.slice(0, 2)) < 90), end = line.length, way = s => { const n = Number(sections.findLast(q => q.from <= s + 1e-6 && Number(q.key.slice(0, 2)) < 90).key.slice(0, 2)); return n === 3 || n === 4 || n > 15 ? BOARD : n > 8 && n < 13 ? KITE : FOOT; };
const flat = c => { const v = c.vertices, P = []; for (let i = 0; i < v.length; i += 3) P.push([v[i] + c.p[0], v[i + 2] + c.p[2], v[i + 1] + c.p[1]]); return P; }, named = nm => components.filter(c => c.vertices && c.nm?.startsWith(nm)), poly = P => P.map(([x, z]) => at(x, z).join()).join(' ');
/** The outer rim of a set of points, seen from the middle: the farthest one in every direction. */
const outline = (points, [cx, cz], step = 4) => range(0, 360 - step, step).map(b => points.filter(([x, z]) => Math.abs(((Math.atan2(x - cx, cz - z) * 180 / Math.PI - b + 540) % 360) - 180) <= step * .75).sort((p, q) => Math.hypot(q[0] - cx, q[1] - cz) - Math.hypot(p[0] - cx, p[1] - cz))[0]).filter(Boolean);
const middle = [4, -10], shore = outline(named('Surf').flatMap(flat), middle), brim = range(sections.find(s => s.key.startsWith('16')).from + 28, end - 60, 6).map(s => { const p = line.plan.at(s); return [p.x, p.z]; });
const strips = nm => named(nm).filter(c => !/hot|rim|comes back/.test(c.nm)).map(c => { const P = flat(c), L = P.filter((_, i) => i % 2 === 0), R = P.filter((_, i) => i % 2); return poly([...L, ...R.reverse()]); });
const runs = []; for (const s of range(0, end, 2)) { const p = line.plan.at(Math.min(s, end)), c = way(s), last = runs.at(-1); if (last?.c !== c) { if (last) last.P.push([p.x, p.z, s, line.h(s)]); runs.push({ c, P: [] }); } runs.at(-1).P.push([p.x, p.z, s, line.h(Math.min(s, end))]); }
const text = (x, y, s, more = '') => `<text x="${x}" y="${y}" ${more}>${s}</text>`, X = s => 52 + s / end * (W - 104), Y = h => BASE - h / 185 * TALL, out = [];
out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`, '<title>Guptus Eruptus · plan and heights</title>', '<desc>From five stones in the sea he winds round the volcano on foot and on his board, flies once round it under a kite, falls into its crater, climbs out ahead of the lava and rides round the brim to a prow over the start.</desc>',
  `<style>text{font-family:system-ui,sans-serif;fill:${INK}}.t{font-size:15px;font-weight:600}.s{font-size:13px;fill:#aaa4d8}.n{font-size:12px;font-weight:700;text-anchor:middle;fill:#12142e}</style>`, `<rect width="${W}" height="${H}" fill="#12142e"/>`,
  text(52, 62, 'Guptus Eruptus', 'font-size="37" font-weight="800"'), text(W - 52, 58, 'GREY BOX  /  PLAN AND HEIGHTS', 'text-anchor="end" class="t"'), `<path d="M52 86H${W - 52}M52 ${BASE - TALL - 62}H${W - 52}" stroke="#4b4a86" stroke-width="2"/>`,
  `<polygon points="${poly(shore)}" fill="#2b2c55" stroke="#5c6aa2" stroke-width="2"/>`, `<polygon points="${poly(brim)}" fill="#2a0d14"/>`, ...[...strips('The river of fire'), ...strips('Lava under the wave'), ...strips('Tongue of lava')].map(P => `<polygon points="${P}" fill="${FIRE}" opacity=".85"/>`));
for (const { c, P } of runs) out.push(`<polyline points="${poly(P)}" fill="none" stroke="#12142e" stroke-width="13" stroke-linejoin="round"/><polyline points="${poly(P)}" fill="none" stroke="${c}" stroke-width="${c === KITE ? 4 : 8}" stroke-linejoin="round"${c === KITE ? ' stroke-dasharray="2 9" stroke-linecap="round"' : ''}/>`);
components.filter(c => c.t === 'checkpoint').forEach((c, i) => { const [x, y] = at(c.p[0], c.p[2]); out.push(`<circle cx="${x}" cy="${y}" r="9" fill="${INK}"/><text x="${x}" y="${y + 4.3}" class="n">${i + 1}</text>`); });
const gate = components.find(c => c.t === 'gate'), start = line.plan.at(0), G = at(gate.p[0], gate.p[2]), S = at(start.x, start.z); out.push(`<circle cx="${S[0]}" cy="${S[1]}" r="8" fill="${FOOT}" stroke="${INK}" stroke-width="2"/>`, text(S[0] + 16, S[1] + 5, 'Start', 'class="t"'), `<rect x="${G[0] - 8}" y="${G[1] - 8}" width="16" height="16" rx="3" fill="#61e8b0" stroke="${INK}" stroke-width="2"/>`, text(G[0] + 15, G[1] + 6, 'Gate', 'class="t"'));
// Where each scene's name stands on the map: [name, x, y, and 'end' where that is its right edge].
const NAMES = {
  '01': ['Five stones', 604, 1190], '02': ['The stone wave', 716, 1066], '03': ['The falling columns', 1132, 1012, 'end'], '04': ['Wires over the ravine', 702, 384], '05': ['The footsteps', 416, 384], '06': ['At his heels', 176, 530, 'end'], '07': ['The stair', 330, 846], '08': ['Rope and mooring', 634, 896],
  '09': ['First flight', 700, 846], '10': ['The counterweights', 806, 256], '11': ['Three against two', 246, 640], '12': ['The stone hand', 424, 944], '13': ['The drum', 646, 630], '14': ['He knocks', 604, 500], '15': ['The round', 496, 602], '16': ['The brim', 806, 610], '17': ['The leap', 556, 800],
};
played.forEach(s => { const [nm, x, y, anchor = 'start'] = NAMES[s.key.slice(0, 2)]; out.push(text(x, y, `${Number(s.key.slice(0, 2))} · ${nm}`, `class="t" text-anchor="${anchor}" style="paint-order:stroke" stroke="#12142e" stroke-width="4"`)); });
[[FOOT, 'on foot'], [BOARD, 'on the board'], [KITE, 'under the kite']].forEach(([c, s], i) => out.push(`<path d="M${W - 210} ${TOP + 22 + 24 * i}h34" stroke="${c}" stroke-width="${c === KITE ? 4 : 8}"${c === KITE ? ' stroke-dasharray="2 9" stroke-linecap="round"' : ''}/>`, text(W - 166, TOP + 27 + 24 * i, s, 'class="s"'))); out.push(`<circle cx="${W - 193}" cy="${TOP + 94}" r="9" fill="${INK}"/><text x="${W - 193}" y="${TOP + 98.3}" class="n">1</text>`, text(W - 166, TOP + 99, 'checkpoint', 'class="s"'), text(52, TOP + 27, 'North is up. The way is 2.7 km long', 'class="s"'), text(52, TOP + 47, 'and climbs from the sea to a brim 160 m up.', 'class="s"'));
for (const h of [0, 50, 100, 150]) out.push(`<path d="M52 ${Y(h).toFixed(1)}H${W - 52}" stroke="#34356a"/>`, text(46, (Y(h) + 4).toFixed(1), `${h}`, 'class="s" text-anchor="end"')); out.push(text(52, BASE - TALL - 34, 'Heights along the way, in metres over the sea', 'class="s"'));
for (const { c, P } of runs) out.push(`<polyline points="${P.map(([, , s, h]) => `${X(s).toFixed(1)},${Y(h).toFixed(1)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>`);
played.forEach((s, i) => { const to = played[i + 1]?.from ?? end, x = X((s.from + to) / 2); out.push(`<path d="M${X(s.from).toFixed(1)} ${BASE + 6}v10" stroke="#5f5fa0"/>`, `<text x="${x.toFixed(1)}" y="${BASE + 26}" class="n" style="fill:${INK}">${Number(s.key.slice(0, 2))}</text>`); });
writeFileSync(to, out.join('\n') + '\n</svg>\n'); console.log(`${to}: ${Math.round(out.join('\n').length / 1024)} KB`);
