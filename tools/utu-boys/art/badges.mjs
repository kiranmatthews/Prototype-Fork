// WHAT IT SAYS ON THEIR FRONTS: a cloth badge each, sewn on where the camera sees it. They are koalas, and they mean it.
//   node tools/utu-boys/art/badges.mjs <file.json>   writes all three below each other, to look at
import { writeFileSync } from 'node:fs';
import { GANG, GANG_DARK, moved } from './leather.mjs';
import { LETTERS, bald } from './letters.mjs';

const INK = '#17131a', BONE = '#efe6d2', GREY = '#aca4b4';
const n1 = v => Math.round(v * 10) / 10;
/** A strip of cloth cut by eye: no two of its sides are quite parallel. */
const cut = (w, h, by, seed) => { const j = i => (Math.abs(Math.sin(seed * 12.9 + i * 78.2)) - .5) * 7, p = [[by + 9, by + j(1)], [w - by - 9, by + j(2)], [w - by + j(3) * .5, by + 10], [w - by + j(4) * .5, h - by - 10], [w - by - 9, h - by + j(5)], [by + 9, h - by + j(6)], [by + j(7) * .5, h - by - 10], [by + j(8) * .5, by + 10]]; return 'M' + p.map(q => q.map(n1).join(' ')).join('L') + 'Z'; };
/** Stitches along a side. */
const sewn = (a, b, on, off) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round((l + off) / (on + off)), step = (l + off) / n, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; let d = ''; for (let i = 0; i < n; i++) d += `M${n1(a[0] + u[0] * i * step)} ${n1(a[1] + u[1] * i * step)}L${n1(a[0] + u[0] * (i * step + step - off))} ${n1(a[1] + u[1] * (i * step + step - off))}`; return d; };

/** A badge with a line or two on it, every line as wide as the widest. `look`: the colours of rim, thread, field and letters. */
function badge(lines, look, seed) {
  const GAP = 9, SPACE = 30, PAD = 34, RIM = 17, wide = s => [...s].reduce((x, c) => x + (c === ' ' ? SPACE : LETTERS[c].w + GAP), -GAP), most = Math.max(...lines.map(wide)), tall = lines.map(s => Math.min(1.5, most / wide(s)) * 100);
  const w = most + PAD * 2, h = tall.reduce((a, b) => a + b, 0) + (lines.length - 1) * 20 + PAD * 2, [rim, thread, field, ink] = look; let y = PAD;
  const layers = [{ d: moved(cut(w, h, 1, seed), 0, 7, 1), fill: INK }, { d: cut(w, h, 1, seed), fill: rim }, { d: cut(w, h, RIM, seed + 1), fill: field, stroke: INK, width: 4, join: 'miter' }], m = RIM * .5;
  layers.push({ d: [[[m + 8, m], [w - m - 8, m]], [[w - m, m + 8], [w - m, h - m - 8]], [[w - m - 8, h - m], [m + 8, h - m]], [[m, h - m - 8], [m, m + 8]]].map(([a, b]) => sewn(a, b, 12, 9)).join(''), stroke: thread, width: 4, cap: 'round' });
  lines.forEach((s, i) => { const k = tall[i] / 100; let x = w / 2 - wide(s) * k / 2, d = ''; for (const [j, c] of [...s].entries()) { if (c !== ' ') d += moved(bald(LETTERS[c].d, !j ? 'right' : j === s.length - 1 ? 'left' : 'both'), x, y, k); x += (c === ' ' ? SPACE : LETTERS[c].w + GAP) * k; } layers.push({ d, fill: ink }); y += tall[i] + 20; });
  return { view: [n1(w), n1(h + 8)], layers };
}
const LIKE_THE_NAME = [GANG, BONE, BONE, INK], LIKE_THE_PLACE = [BONE, GANG_DARK, GANG, INK], NIGHT = [GANG, GANG_DARK, INK, BONE];

/** For each of them: how far round his trunk (0..1, his front is at both ends), how high (m), how high the badge (m), the badge. */
export const badges = b => ({
  Brute: [[.838, b.waist + b.chest * .5, .27 * b.barrel, badge(['BRANCH', 'MANAGER'], LIKE_THE_NAME, 1)]],
  Torch: [[.152, b.waist + b.chest * .55, .37 * b.barrel, badge(['HOT', 'UTU'], LIKE_THE_PLACE, 2)]],
  Lash: [[.86, b.waist + b.chest * .6, .4 * b.barrel, badge(['DROP', 'BEAR'], NIGHT, 3)]],
}[b.name]);

if (process.argv[1]?.endsWith('badges.mjs')) {
  const all = ['Brute', 'Torch', 'Lash'].map(name => badges({ name, waist: 1, chest: 1, barrel: 1 })[0][3]), layers = []; let y = 0, w = 0;
  for (const d of all) { for (const l of d.layers) layers.push({ ...l, d: moved(l.d, 0, y, 1) }); y += d.view[1] + 40; w = Math.max(w, d.view[0]); }
  writeFileSync(process.argv[2], JSON.stringify({ view: [w, y], layers }));
}
