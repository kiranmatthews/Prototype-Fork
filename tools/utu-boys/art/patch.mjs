// THE PATCH OF THE UTU BOYS, "the chain". Writes patch.json beside this file (or the file you name):
//   node tools/utu-boys/art/patch.mjs [out.json], and then node tools/utu-boys/art/build.mjs
//
// A live koala with the gang's chain clamped in his teeth: grey fur, pale ears and muzzle, a black leather nose, a dyed fringe worn in dead
// earnest. It is built the way a leather patch is: pieces cut with a knife, laid on each other and sewn. Seven flat colours; the black leather
// it is worn on is not drawn. Groups: "top" (UTU BOYS), "mascot" (head and chain; works alone), "bottom" (QUAGMIRE), "tab" (the ranger's tag
// in his ear, for large pictures only), "small" (the head once more for 36 to 80 pixels, in the same place; used alone, never with the others).
//
// TO CHANGE IT: the colours are the next line; every part below begins with its own measures. All lengths are in units of the drawing
// (1000 wide, 1120 high). The tools the drawing is made with come last and need no touching.
import { writeFileSync } from 'node:fs';
import { LETTERS, bald } from './letters.mjs';

const INK = '#17131a', BONE = '#efe6d2', GREY = '#aca4b4', GANG = '#84d20f', DEEP = '#336d10', FUR = '#8a8096', STEEL = '#6f667b'; // (FUR: the koala; STEEL: chain, fang, eyelet; GREY stays for lights and for the shade of leather)
const LOWER_IN_COLOUR = true; // QUAGMIRE on the gang's green with a bone border; false: on bone with a green border, like the name
const VIEW = [1000, 1120], layers = [];

/** One layer: a filled shape, or with `line` a drawn line. fine: digits kept after the point. */
const put = (group, d, fill, { fine = 1, ...more } = {}) => { layers.push({ group, d: typeof d === 'string' ? d : text(d, fine), ...(fill ? { fill } : {}), ...more }); };
const line = (group, d, stroke, width, more = {}) => put(group, d, null, { stroke, width, join: 'round', cap: 'round', ...more });

// ============================================================================================================ THE MEASURES
const RIM = 20, KEY = 7; // the coloured border round a piece; the black line inside it. Between two pieces at least 28 of black leather stay free
const EAR = { x: 300, y: 488, r: 114 }; // an ear, counted from the middle of the face
const TOP = { cx: 500, cy: 748, out: 740, thick: 198, half: 40.5, up: true, seed: 3, bites: [-1, 1].map(s => [500 + s * EAR.x, EAR.y, EAR.r + 6 + RIM + KEY + 37]) }; // (its lower corners make room for the ears)
const LOW = { cx: 500, cy: 366, out: 740, thick: 176, half: 36.5, up: false, seed: 4 };

// ============================================================================================================ THE ROCKERS
/** A curved piece with a word on it: border, stitches, field, creases, letters. */
function rocker(group, shape, s, letters, turned = false) {
  const f = banana(shape), own = banana({ ...shape, seed: shape.seed + 40, rough: 2.4 }), inner = (x, y) => own(x, y) + RIM; // (the inner edge is cut by itself)
  const [edge, under, field, shade] = turned ? [BONE, GREY, GANG, DEEP] : [GANG, DEEP, BONE, GREY];
  put(group, shift(cut(f, -1, PAGE, 3), 0, 6), under); put(group, cut(f, 0, PAGE, 3), edge);
  line(group, thread(contour(f, -RIM * .5, PAGE, 3), { on: 20, off: 9, uneven: .05, lean: .3, seed: shape.seed + 2 }), turned ? DEEP : BONE, 3.6);
  put(group, cut(inner, 0, PAGE, 3), shade, { stroke: INK, width: 6, join: 'miter' }); put(group, cut(lit(inner, 5), 0, PAGE, 3), field);
  const cutout = word(s, { ...shape, ...letters }).map(l => wobble(l, 1.1, 60, 8));
  if (!turned) creases(group, inner, distance(join(...cutout), 5), shade, shape.seed + 60, 5, 11); // (the lower word leaves no room for them)
  put(group, shift(join(...cutout), 0, 4), shade, { fine: 0 }); for (const l of cutout) put(group, l, INK);
  let least = 1e9; for (const r of flat(join(...cutout), 4)) for (const [x, y] of r) least = Math.min(least, -inner(x, y)); console.log(s, 'keeps', least.toFixed(1), 'from the edge of its field');
}
/** One word on an arc. up: the arch over the head (letters stand outwards); otherwise the bowl under the chin. */
function word(s, { cx, cy, top, h, up, gap = 9, space = 30, track = 0, trim = {} }) {
  const shape = [...s].map((c, i) => c === ' ' ? '' : bald(LETTERS[c].d, trim[i] ?? 'none'));
  const k = h / 100, foot = up ? top - h : top + h, middle = (top + foot) / 2, rows = [.6, 99.4]; for (let v = 5; v < 100; v += 5) rows.push(v);
  // (optically even gaps: the white between two letters is the same for every pair, counted no deeper than `deep`)
  const profile = i => { const r = flat(shape[i], 3)[0]; return rows.map(v => { let a = 1e9, b = -1e9; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if ((p[1] > v) !== (q[1] > v)) { const x = p[0] + (v - p[1]) / (q[1] - p[1]) * (q[0] - p[0]); a = Math.min(a, x); b = Math.max(b, x); } }); return [a, b]; }); };
  const deep = 17, sides = [...s].map((c, i) => c === ' ' ? null : profile(i)), at = []; let x = 0, before = null, extra = 0;
  for (const [n, c] of [...s].entries()) {
    if (c === ' ') { extra = space; continue; }
    if (before !== null) { let a = -40, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; let sum = 0, least = 1e9; rows.forEach((_, j) => { const g = m + LETTERS[s[before]].w + sides[n][j][0] - sides[before][j][1]; least = Math.min(least, g); sum += Math.min(g, deep); }); if (sum / rows.length > gap && least > gap * .5) b = m; else a = m; } x += LETTERS[s[before]].w + b + track + extra; }
    at.push([n, x]); before = n; extra = 0;
  }
  const all = x + LETTERS[s[before]].w, F = (u, v) => { const a = (u - all / 2) * k / middle, r = up ? top - v * k : top + v * k; return up ? [cx + r * Math.sin(a), cy - r * Math.cos(a)] : [cx + r * Math.sin(a), cy + r * Math.cos(a)]; };
  return at.map(([n, x0]) => bend(shift(shape[n], x0, 0), F, 48));
}
/** A banana of leather, as a field: minus inside. A bite is taken out of it round each of the given circles. */
function banana({ cx, cy, out, thick, half, up, bites = [], seed = 1, rough = 1.8 }) {
  const n = noise(seed), m = noise(seed + 9); return (x0, y0) => {
    const x = x0 + rough * n(x0 / 160, y0 / 160), y = y0 + rough * m(x0 / 160, y0 / 160), dx = x - cx, dy = up ? cy - y : y - cy, r = hyp(dx, dy), a = Math.abs(Math.atan2(dx, dy));
    let d = Math.max(Math.abs(r - (out - thick / 2)) - thick / 2, a > rad(half) + 1.2 ? r : r * Math.sin(a - rad(half))); for (const [bx, by, br] of bites) { const b = br - hyp(x - bx, y - by), k = 28, m = Math.max(k - Math.abs(d - b), 0); d = Math.max(d, b) + m * m / (4 * k); } return d;
  };
}
/** A few folds that run in from the edge of a piece, as worn leather has them: only where no letter is in the way. */
function creases(group, f, letters, colour, seed, many, clear) {
  const r = dice(seed), edge = contour((x, y) => f(x, y) + 3, 0, PAGE, 4)[0], e = 2, o = [], at = [];
  for (let i = 0; i < 400 && at.length < many; i++) {
    const p = edge[Math.floor(r() * edge.length)], a = Math.atan2(f(p[0], p[1] - e) - f(p[0], p[1] + e), f(p[0] - e, p[1]) - f(p[0] + e, p[1])) + (r() - .5) * 1.1, bow = (r() - .5) * 1.4, l = 38 + r() * 30;
    const q = [p[0] + Math.cos(a) * l * .5, p[1] + Math.sin(a) * l * .5], z = [q[0] + Math.cos(a + bow) * l * .5, q[1] + Math.sin(a + bow) * l * .5], n = [-Math.sin(a) * 2.2, Math.cos(a) * 2.2];
    if (Math.min(letters(...p), letters(...q), letters(...z)) < clear || Math.max(f(...q), f(...z)) > -9 || at.some(b => hyp(b[0] - p[0], b[1] - p[1]) < 60)) continue;
    at.push(p); o.push(...parse(`M${p[0] - n[0]} ${p[1] - n[1]}Q${q[0] - n[0]} ${q[1] - n[1]} ${z[0]} ${z[1]}Q${q[0] + n[0]} ${q[1] + n[1]} ${p[0] + n[0]} ${p[1] + n[1]}Z`));
  }
  if (o.length) put(group, o, colour);
}

// ============================================================================================================ THE MASCOT
// A live koala with a chain in his teeth. x is counted from the middle of the face, y is that of the page. Every edge is one cut of the knife.
/** The knife: from the first point on, each next one [x, y, belly, skew] is one cut; belly: how far it bows out (part of its length). Strings are plain path data. */
function knife(...p) {
  let [x, y] = p[0], d = `M${x} ${y}`; for (const q of p.slice(1)) {
    if (typeof q === 'string') { const n = q.match(/-?[\d.]+/g); d += q; [x, y] = [+n.at(-2), +n.at(-1)]; continue; }
    const [X, Y, b = 0, s = 0] = q, u = X - x, v = Y - y, m = v * b * 4 / 3, n = -u * b * 4 / 3; d += b ? `C${x + u * (1 / 3 + s) + m} ${y + v * (1 / 3 + s) + n} ${x + u * (2 / 3 + s) + m} ${y + v * (2 / 3 + s) + n} ${X} ${Y}` : `L${X} ${Y}`; x = X; y = Y;
  } return d;
}
const AXIS = 500, H = d => shift(d, AXIS, 0), both = d => H(join(d, mirror(d)));
/** A shaggy ring round (cx, cy), clockwise: [angle of a tip, how far out, angle of the cut after it, how deep, belly]. */
function shag(cx, cy, r, from, list, to) {
  const P = (a, q) => [cx + q * Math.cos(rad(a)), cy + q * Math.sin(rad(a))];
  return knife(P(from[0], r + from[1]), ...list.flatMap(([a, t, b, v, k = .13]) => [[...P(a, r + t), k], [...P(b, r + v), -.1]]), [...P(to[0], r + to[1]), .13]) + 'Z';
}
/** The gang's chain on a shallow curve: bars (links seen from the edge) and rings (seen from the front) by turns, the middle bar in his teeth. */
function chain(g, { long: L, high: T, wire: W, bar, y, rise, links, ink, shine, from = 0 }) {
  const curve = x => y - rise * (x / 316) ** 2, bars = [], rings = [], a = -L / 2, b = -T / 2;
  for (let i = 0, x = 0; i < links; i++) { const t = Math.atan2(curve(x + 1) - curve(x - 1), 2), X = x; if (i >= from) for (const s of i ? [1, -1] : [1]) (i % 2 ? rings : bars).push(d => H(place(d, s * X, curve(X), 1, s * t * 180 / Math.PI))); x += (L - 2 * W) * Math.cos(t); }
  const all = (links, d) => join(...links.map(f => f(d))), body = all(rings, pill(L, T));
  line(g, body, INK, 2 * ink, { fill: INK }); put(g, join(body, all(rings, pill(L - 2 * W, T - 2 * W))), STEEL, { rule: 'evenodd' });
  if (shine && from) line(g, all(rings, `M${a + W * .4} ${-W * .4}C${a + W * .5} ${b + W * .65} ${a + W} ${b + W * .36} ${a + W * 1.8} ${b + W * .36}L${-a - W * 2} ${b + W * .36}`), BONE, shine);
  line(g, all(bars, pill(L, bar)), INK, 2 * ink); put(g, all(bars, pill(L, bar)), STEEL); if (shine && from) line(g, all(bars, `M${a + bar * .45} ${-bar * .18}L${-a - bar * .8} ${-bar * .18}`), BONE, shine);
}
/** One cut round everything given, `far` away from it, which does not follow every tuft. */
function hem(path, far, soft = 46) { const near = distance(path, 8), round = distance(contour(near, far + soft, AROUND, 4).map(r => fit(r, { tol: 1, corner: 80, step: 5 })), 10); return (x, y) => round(x, y) + soft; }

const NOSE = 'M0 434C42 434 64 452 69 486C74 524 82 556 95 590C108 626 102 659 77 678C56 693 30 696 0 696';
function mascot(g = 'mascot') {
  const FACE = [120, 250, 880, 900];
  const head = H(whole(knife([0, 278], 'C74 278 142 292 190 334', 'C228 368 248 420 254 470', 'C258 506 264 536 280 562', [348, 634, .16], [298, 618, -.1], [328, 709, .16], [270, 696, -.1], 'C268 762 214 812 150 838', 'C104 860 50 866 0 866')));
  const shell = shag(EAR.x, EAR.y, EAR.r, [-160, 0], [[-104, 4, -104, 4, .12], [-56, 12, -62, -6, .12], [-16, 24, -24, -8], [20, 32, 12, -10], [54, 34, 46, -10], [88, 26, 80, -8]], [130, 0]);
  const hollow = shag(272, 500, 106, [-150, 0], [[-52, 8, -58, -10, .15], [-14, 22, -22, -12, .15], [22, 28, 14, -14, .15], [56, 28, 48, -14, .15], [84, 20, 96, -44]], [130, -10]), ears = both(shell);

  // THE FRINGE: it rises at the parting and is swept to one side; the longest lock falls over his left eye. `under`: each lock is dark where the next lies over it
  const fringe = H('M-130 306C-104 284 -54 273 4 273C76 273 144 287 193 330C218 352 235 381 244 412C226 397 206 390 188 390C213 424 225 466 219 517C196 470 165 427 122 399C129 414 132 430 129 447C100 408 62 382 16 364C24 380 27 394 24 410C0 382 -34 362 -72 348C-67 362 -66 376 -69 392C-80 358 -102 328 -130 306Z');
  const under = H('M-106 312C-90 322 -78 334 -72 348C-67 362 -66 376 -69 392C-74 362 -86 336 -106 312ZM-60 306C-28 318 0 340 16 364C24 380 27 394 24 410C8 372 -20 336 -60 306ZM0 300C50 322 94 356 122 399C129 414 132 430 129 447C108 396 62 340 0 300ZM88 300C138 322 170 354 188 390C213 424 225 466 219 517C198 440 160 358 88 300Z');

  // THE BORDER with its thread
  const outline = join(ears, head, fringe), edge = hem(outline, RIM + KEY), rim = cut(edge, 0, AROUND, 4, { tol: .8 });
  put(g, shift(rim, 0, 6), DEEP, { fine: 0 }); put(g, rim, GANG);
  line(g, thread(contour((x, y) => edge(x, y) + RIM * .5, 0, AROUND, 4), { on: 20, off: 9, uneven: .05, lean: .3, seed: 9 }), BONE, 3.6);
  line(g, outline, INK, 2 * KEY);

  // THE EARS: round on top, shaggy where the hair hangs, pale inside
  put(g, ears, FUR); put(g, both(hollow), BONE);

  // THE HEAD: grey over brow and cheekbones; the pale fur of muzzle, cheeks and chin meets it in broad points
  line(g, head, INK, 2 * KEY + 2, { fill: INK }); put(g, head, FUR);
  const field = distance(head, 6), fur = distance(H(whole(knife([0, 420], 'C50 420 79 440 84 482', 'C89 530 108 566 140 598', 'C164 620 180 648 188 680', [190, 624, -.06], [256, 664, .12], [250, 600, -.06], [330, 580, .1], 'L420 700', 'L420 940', 'L0 940'))), 6);
  put(g, cut((x, y) => Math.max(fur(x, y), lit(field, 10)(x, y)), 0, FACE, 1.5, { tol: .4 }), BONE);

  // THE EYES under one heavy brow
  put(g, both(knife([87, 463], [203, 376, -.04], 'C226 402 235 442 225 472', 'C214 508 183 535 150 535', 'C117 535 91 522 84 500', 'C81 488 83 475 87 463') + 'Z'), INK);
  put(g, both(knife([104, 508], [207, 460, .02], 'C208 492 185 518 152 520', 'C131 521 114 518 104 508') + 'Z'), GANG);
  put(g, both('M137 488L156 479C161 494 157 511 148 515C139 511 135 501 137 488Z'), INK);

  put(g, H(mirror('M112 492C150 478 184 460 213 437C219 443 221 450 221 456C186 460 150 478 112 492Z')), DEEP); put(g, H(mirror('M150 408L159 401L195 443L186 450Z')), FUR); // (his right eye: a dark green lid, and a cut through the brow that ends above it)

  // THE NOSE: black leather, a round foot, one bar of light
  put(g, H(whole(NOSE)), INK); put(g, H('M-37 480C-31 461 -12 465 -14 485C-17 528 -24 560 -33 594C-39 614 -55 608 -51 586C-45 552 -42 516 -37 480Z'), GREY);

  put(g, H('M118 396L156 420L133 452Z'), INK); // (no chip of fur between the last two locks)
  line(g, fringe, INK, 14); put(g, fringe, GANG); put(g, under, DEEP);

  // THE EYELET in his left ear: steel, open, the pale hair shows through it; it stays inside the thread
  const eyelet = place(DISC, 872, 440, 27); line(g, eyelet, INK, 24, { fill: BONE }); line(g, eyelet, STEEL, 12); line(g, H('M347 431C351 421 359 415 367 414'), BONE, 4);

  // THE MOUTH: a sneer, lifted over the steel fang. The two inner links lie behind the lower lip, so the chain is in the mouth and not before it
  const sneer = 'M0 726C22 716 44 706 70 694C112 676 166 676 194 710C210 734 216 758 212 782', rest = 'M0 726C22 716 44 708 70 702C112 690 162 693 190 722C206 742 214 762 212 782', low = 'C202 806 168 820 126 820C80 820 50 806 0 803Z';
  const mouth = H(join(sneer + low, mirror(rest + low))), CHAIN = { long: 124, high: 80, wire: 23, bar: 31, y: 780, rise: 23, ink: 7, shine: 6.5 };
  line(g, mouth, FUR, 18); put(g, mouth, INK); chain(g, { ...CHAIN, links: 2 });
  put(g, H(whole('M0 799C44 801 84 814 126 816C158 817 182 808 200 794C188 812 170 822 148 830C104 850 50 856 0 856')), BONE); line(g, H('M-200 794C-182 808 -158 817 -126 816C-84 814 -44 801 0 799C44 801 84 814 126 816C158 817 182 808 200 794'), INK, 9);
  chain(g, { ...CHAIN, links: 6, from: 2 });

  // THE TEETH: two short ones on the bar, one chipped; two fangs through the links beside it, the one under the lifted lip of steel
  const how = { stroke: INK, width: 7 }; put(g, H('M-68 706L0 728L68 700L68 763L-68 763Z'), INK); // (nothing but black between them)
  put(g, H('M-53 707L-3 724L-4 768Q-5 774 -12 774L-41 773Q-50 772 -50 764Z'), BONE, how);
  put(g, H('M3 724L53 702L50 764Q50 772 42 773L31 773L22 757L4 747Z'), BONE, how);
  put(g, H(mirror('M110 698L60 706L66 752Q74 784 90 797Q107 777 110 742Z')), BONE, how); put(g, H('M114 692L63 702L68 750Q76 784 92 797Q110 777 116 738Z'), STEEL, how); line(g, H('M76 712L79 742'), BONE, 7);
  line(g, H('M-126 701C-108 702 -90 706 -72 711C-46 717 -24 726 0 736C24 725 46 713 72 702C92 693 112 687 134 688C152 689 168 696 180 708'), INK, 11);
  put(g, H(join('M0 716C22 706 44 698 70 687C108 670 156 670 188 704C160 688 112 685 72 702C46 713 24 725 0 736Z', mirror('M0 716C22 706 42 699 68 693C104 682 146 682 176 706C148 699 108 702 72 711C46 717 24 726 0 736Z'))), FUR); // (the lip hangs over their roots)
}

// ============================================================================================================ THE TAB
/** The tag a ranger put in his ear while he slept. He has kept it, because he denies it. */
function tag(g = 'tab') {
  const P = d => place(d, 91, 600, 1, 7), shape = P('M-19 -60C-19 -80 19 -80 19 -60C20 -49 32 -45 56 -42C70 -40 75 -34 75 -22L72 44C71 53 66 57 56 57L-56 57C-66 57 -71 53 -72 44L-75 -22C-75 -34 -70 -40 -56 -42C-32 -45 -20 -49 -19 -60Z');
  const words = (s, y, h, gap, narrow) => { const k = h / 100; let w = -gap; const at = [...s].map(c => { const x = w + gap; w = x + LETTERS[c].w; return [c, x]; }); return at.flatMap(([c, x]) => place(bald(LETTERS[c].d, 'both'), (x - w / 2) * k * narrow, y, k * narrow, 0, k)); };
  line(g, shift(shape, 0, 3), INK, 20); put(g, shift(shape, 0, 6), GREY); put(g, shape, BONE); put(g, P(place(DISC, 0, -60, 9)), GREY, { stroke: INK, width: 5 });
  put(g, P(join(words('NOT', -31, 36, 8, 1), words('ASLEEP', 13, 34, 6, .78))), INK);
}

// ============================================================================================================ THE SMALL ONE
/** The same head for 36 to 80 pixels: fewer and bigger pieces, more black between them, no thread. */
function small(g = 'small') {
  const FACE = [120, 250, 880, 900];
  const head = H(whole(knife([0, 280], 'C80 280 146 296 192 340', 'C230 378 250 424 256 480', 'C260 512 268 540 284 566', [348, 676, .16], [300, 668, -.1], 'C296 760 220 812 150 838', 'C104 858 50 864 0 864')));
  const shell = shag(EAR.x, EAR.y, EAR.r + 4, [-160, 0], [[-60, 8, -62, -4, .22], [2, 28, -6, -10, .15], [50, 36, 42, -12, .15], [88, 24, 80, -8, .15]], [130, 0]), ears = both(shell), outline = join(ears, head);
  put(g, cut(hem(outline, 33, 50), 0, AROUND, 5, { tol: 1.2 }), GANG, { fine: 0 }); line(g, outline, INK, 22); put(g, ears, FUR);
  put(g, both(shag(272, 498, 110, [-150, 0], [[-34, 12, -42, -12, .2], [16, 26, 8, -16, .16], [62, 26, 92, -48, .16]], [130, -10])), BONE);
  line(g, head, INK, 22, { fill: INK }); put(g, head, FUR);
  const field = distance(head, 6), fur = distance(H(whole(knife([0, 414], 'C54 414 84 436 90 482', 'C95 532 118 566 156 598', 'C188 624 212 650 222 684', [220, 616, -.06], [350, 590, .1], 'L420 700', 'L420 940', 'L0 940'))), 6); put(g, cut((x, y) => Math.max(fur(x, y), field(x, y)), 0, FACE, 2), BONE, { fine: 0 });
  // eyes, nose, fringe
  put(g, both(knife([92, 462], [206, 366, -.04], 'C232 396 242 442 230 474', 'C218 514 188 544 153 544', 'C118 544 95 530 88 506', 'C85 492 87 476 92 462') + 'Z'), INK);
  put(g, both(knife([106, 510], [212, 460, .02], 'C214 500 188 528 153 528', 'C132 528 114 522 106 510') + 'Z'), GANG);
  put(g, both('M136 492L164 480C167 502 163 520 151 522C139 520 134 506 136 492Z'), INK);
  put(g, H(whole(NOSE)), INK); put(g, H('M-42 482C-34 457 -10 463 -12 489C-15 532 -23 562 -33 596C-41 620 -63 612 -58 586C-51 552 -48 516 -42 482Z'), GREY);
  const hair = H('M-134 318C-106 292 -54 280 4 280C78 280 146 296 194 340C222 366 240 396 250 428C230 410 210 402 190 402C216 440 230 484 224 532C202 472 160 420 100 386C104 402 102 420 94 438C60 404 12 376 -46 362C-44 380 -48 398 -58 412C-72 374 -100 344 -134 318Z'); line(g, hair, INK, 22); put(g, hair, GANG);
  // the mouth: the lip hangs over the teeth, the chin comes up in front of the chain
  line(g, H(whole(knife([0, 726], 'C24 716 46 706 72 700', 'C116 688 168 694 196 726', 'C210 744 216 760 216 776', 'L252 778', 'C232 800 190 824 150 838', 'C104 858 50 864 0 864'))), INK, 4, { fill: INK });
  chain(g, { long: 178, high: 104, wire: 32, bar: 42, y: 780, rise: 24, links: 3, ink: 10 });
  put(g, H(whole('M0 812C50 812 96 816 130 836C96 852 48 861 0 861')), BONE); line(g, H('M-140 838C-96 816 -50 812 0 812C50 812 96 816 140 838'), INK, 12);
  const how = { stroke: INK, width: 10 }, fang = 'M112 694L52 704L58 770Q66 790 82 794Q104 780 112 746Z'; put(g, H('M-64 706L0 730L64 706L64 758L-64 758Z'), INK); put(g, H('M-35 722L35 722L33 774L-33 774Z'), BONE, how); put(g, H(fang), BONE, how); put(g, H(mirror(fang)), STEEL, how);
  line(g, H('M-130 703C-112 703 -94 707 -74 712C-48 718 -24 728 0 738C24 728 48 718 74 712C94 707 112 703 130 703'), INK, 16);
  put(g, H(whole('M0 712C26 702 46 696 72 690C112 680 160 684 188 712C156 700 112 702 74 712C48 718 24 728 0 738')), FUR);
}
// ============================================================================================================ THE TOOLS
// A "path" is a list of rings, a ring a list of cubic curves { closed, seg: [[x0,y0, x1,y1, x2,y2, x3,y3, straight?], ...] }. x to the right, y down.
const PAGE = [0, 0, 1000, 1120], AROUND = [-120, -120, 1120, 1240];
const DISC = 'M-1 0C-1 -.55 -.55 -1 0 -1C.55 -1 1 -.55 1 0C1 .55 .55 1 0 1C-.55 1 -1 .55 -1 0Z';
/** What of a piece the light reaches: all but a strip s wide along its lower edges (the thickness of the leather). */
const lit = (f, s) => (x, y) => Math.max(f(x, y), f(x, y + s));
/** A bar with round ends, l long and t thick, round (0, 0). */
const pill = (l, t) => { const r = t / 2, a = l / 2 - r, q = r * .5523; return `M${-a} ${-r}L${a} ${-r}C${a + q} ${-r} ${a + r} ${-q} ${a + r} 0C${a + r} ${q} ${a + q} ${r} ${a} ${r}L${-a} ${r}C${-a - q} ${r} ${-a - r} ${q} ${-a - r} 0C${-a - r} ${-q} ${-a - q} ${-r} ${-a} ${-r}Z`; };
const TAU = Math.PI * 2, rad = d => d * Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot;

/** A seeded random number, so that every run cuts the same leather. */
function dice(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------------------------------------------------------- paths
/** Reads path data (M L H V C S Q T Z, upper and lower case). */
function parse(d) {
  const tok = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g), rings = []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = '', r = null, lcx = 0, lcy = 0, last = '';
  const num = () => +tok[i++];
  const line = (X, Y) => { if (hyp(X - x, Y - y) > 1e-6) r.seg.push([x, y, lerp(x, X, 1 / 3), lerp(y, Y, 1 / 3), lerp(x, X, 2 / 3), lerp(y, Y, 2 / 3), X, Y, 1]); x = X; y = Y; };
  const cube = (a, b, c, e, X, Y) => { r.seg.push([x, y, a, b, c, e, X, Y]); lcx = c; lcy = e; x = X; y = Y; };
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'M') { x = num() + ox; y = num() + oy; sx = x; sy = y; r = { closed: false, seg: [] }; rings.push(r); cmd = rel ? 'l' : 'L'; }
    else if (C === 'L') { const X = num() + ox, Y = num() + oy; line(X, Y); }
    else if (C === 'H') line(num() + ox, y);
    else if (C === 'V') line(x, num() + oy);
    else if (C === 'C') { const v = [num() + ox, num() + oy, num() + ox, num() + oy, num() + ox, num() + oy]; cube(...v); }
    else if (C === 'S') { const a = /[CS]/i.test(last) ? 2 * x - lcx : x, b = /[CS]/i.test(last) ? 2 * y - lcy : y; const v = [num() + ox, num() + oy, num() + ox, num() + oy]; cube(a, b, ...v); }
    else if (C === 'Q' || C === 'T') {
      let qx, qy; if (C === 'Q') { qx = num() + ox; qy = num() + oy; } else { qx = /[QT]/i.test(last) ? 2 * x - r.qx : x; qy = /[QT]/i.test(last) ? 2 * y - r.qy : y; }
      const X = num() + ox, Y = num() + oy; r.qx = qx; r.qy = qy; cube(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), X + 2 / 3 * (qx - X), Y + 2 / 3 * (qy - Y), X, Y);
    } else if (C === 'Z') { line(sx, sy); r.closed = true; }
    else throw new Error('path: ' + cmd);
    last = C;
  }
  return rings.filter(r => r.seg.length);
}
const nice = (v, fine = 1) => { const s = (fine ? Math.round(v * 10) / 10 : Math.round(v)).toString(); return s === '-0' ? '0' : s; };
/** Writes path data, one digit after the point (or none). */
function text(path, fine = 1) {
  let s = ''; const n1 = v => nice(v, fine);
  for (const r of path) {
    s += 'M' + n1(r.seg[0][0]) + ' ' + n1(r.seg[0][1]);
    r.seg.forEach((c, i) => { if (c[8]) { if (r.closed && i === r.seg.length - 1) return; s += 'L' + n1(c[6]) + ' ' + n1(c[7]); } else s += 'C' + c.slice(2, 8).map(n1).join(' '); });
    if (r.closed) s += 'Z';
  }
  return s;
}
const asPath = p => typeof p === 'string' ? parse(p) : p;
/** Moves every point by an affine-like function (straight lines stay straight). */
const move = (path, f) => asPath(path).map(r => ({ closed: r.closed, seg: r.seg.map(c => { const o = []; for (let k = 0; k < 8; k += 2) o.push(...f(c[k], c[k + 1])); if (c[8]) o.push(1); return o; }) }));
const shift = (path, dx, dy) => move(path, (x, y) => [x + dx, y + dy]);
/** Places a drawing: scaled, turned (degrees, clockwise) and then put at x, y. */
const place = (path, x, y, k = 1, turn = 0, ky = k) => { const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)); return move(path, (a, b) => { const p = a * k, q = b * ky; return [x + p * c - q * s, y + p * s + q * c]; }); };
const reversed = path => asPath(path).map(r => ({ closed: r.closed, seg: r.seg.slice().reverse().map(c => { const o = [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]]; if (c[8]) o.push(1); return o; }) }));
/** The drawing seen in a mirror at x = m, wound the same way round as before. */
const mirror = (path, m = 0) => reversed(move(path, (x, y) => [2 * m - x, y]));
/** From the right half of an outline (open, from the top of the axis to its foot): the whole of it. */
const whole = (half, m = 0) => asPath(half).map(r => ({ closed: true, seg: [...r.seg, ...mirror([r], m)[0].seg] }));
const join = (...ps) => ps.flatMap(asPath);

function halves(c) { // one curve cut into two
  const m = (a, b) => (a + b) / 2, [x0, y0, x1, y1, x2, y2, x3, y3, L] = c, ax = m(x0, x1), ay = m(y0, y1), bx = m(x1, x2), by = m(y1, y2), cx = m(x2, x3), cy = m(y2, y3), dx = m(ax, bx), dy = m(ay, by), ex = m(bx, cx), ey = m(by, cy), fx = m(dx, ex), fy = m(dy, ey);
  const a = [x0, y0, ax, ay, dx, dy, fx, fy], b = [fx, fy, ex, ey, cx, cy, x3, y3]; if (L) { a.push(1); b.push(1); } return [a, b];
}
/** Bends every outline by any smooth function of the plane: long curves are cut up first, handles go along with the bend. */
function bend(path, f, longest = 30) {
  const e = 1e-3, turned = (x, y, vx, vy) => { const l = hyp(vx, vy); if (l < 1e-9) return [0, 0]; const h = e / l, a = f(x + vx * h, y + vy * h), b = f(x - vx * h, y - vy * h); return [(a[0] - b[0]) / (2 * h), (a[1] - b[1]) / (2 * h)]; };
  return asPath(path).map(r => {
    let seg = r.seg.slice();
    for (let go = true; go;) { go = false; seg = seg.flatMap(c => { if (hyp(c[6] - c[0], c[7] - c[1]) > longest) { go = true; return halves(c); } return [c]; }); }
    return { closed: r.closed, seg: seg.map(c => {
      const a = f(c[0], c[1]), b = f(c[6], c[7]), u = turned(c[0], c[1], c[2] - c[0], c[3] - c[1]), v = turned(c[6], c[7], c[4] - c[6], c[5] - c[7]);
      return [...a, a[0] + u[0], a[1] + u[1], b[0] + v[0], b[1] + v[1], ...b];
    }) };
  });
}
/** Hand-cut: the whole drawing pushed about by a slow wave of up to `amp`, `size` long. */
function wobble(path, amp, size, seed, longest = 60) {
  const n = noise(seed), m = noise(seed + 77); return bend(path, (x, y) => [x + amp * n(x / size, y / size), y + amp * m(x / size, y / size)], longest);
}
/** A slow, smooth unevenness, about -1..1: a few long waves that cross. */
function noise(seed) {
  const r = dice(seed * 7919 + 13), w = Array.from({ length: 5 }, (_, i) => { const a = r() * Math.PI * 2, f = 1.1 + i * .75 + r() * .5; return [Math.cos(a) * f, Math.sin(a) * f, r() * Math.PI * 2, 1 / (1 + i * .55)]; }), all = w.reduce((n, v) => n + v[3], 0) * .62;
  return (x, y) => { let n = 0; for (const [a, b, c, k] of w) n += k * Math.sin(a * x + b * y + c); return n / all; };
}
/** Every ring as a list of points. */
function flat(path, step = 4) {
  return asPath(path).map(r => { const o = []; for (const c of r.seg) { const n = c[8] ? 1 : Math.max(2, Math.ceil((hyp(c[2] - c[0], c[3] - c[1]) + hyp(c[4] - c[2], c[5] - c[3]) + hyp(c[6] - c[4], c[7] - c[5])) / step)); for (let i = 0; i < n; i++) { const t = i / n, s = 1 - t, a = s * s * s, b = 3 * s * s * t, d = 3 * s * t * t, e = t * t * t; o.push([a * c[0] + b * c[2] + d * c[4] + e * c[6], a * c[1] + b * c[3] + d * c[5] + e * c[7]]); } } const l = r.seg.at(-1); if (!r.closed) o.push([l[6], l[7]]); o.closed = r.closed; return o; });
}

// --------------------------------------------------------------------------------------------------------------- fields
/** The signed distance (minus inside) to a drawing, as a function. Rings are joined, each one solid; with `holes` a ring in a ring is a hole. */
function distance(path, step = 5, holes = false) {
  const rings = flat(path, step).map(r => { const o = new Float64Array(r.length * 4); r.forEach((p, i) => { const q = r[(i + 1) % r.length]; o.set([p[0], p[1], q[0], q[1]], i * 4); }); return o; });
  return (x, y) => {
    let best = 1e9, m = 1e18, inside = false;
    for (const r of rings) {
      if (!holes) { m = 1e18; inside = false; }
      for (let i = 0; i < r.length; i += 4) {
        const ax = r[i], ay = r[i + 1], bx = r[i + 2], by = r[i + 3], ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey, t = l ? clamp(((x - ax) * ex + (y - ay) * ey) / l, 0, 1) : 0, dx = x - ax - ex * t, dy = y - ay - ey * t, d = dx * dx + dy * dy;
        if (d < m) m = d; if ((ay > y) !== (by > y) && x < ax + (y - ay) / (by - ay) * ex) inside = !inside;
      }
      const d = inside ? -Math.sqrt(m) : Math.sqrt(m); if (holes) best = d; else if (d < best) best = d;
    }
    return best;
  };
}
/** Where a field crosses a level: closed lists of points, wound clockwise on the screen round what lies inside. box = [x0, y0, x1, y1]. */
function contour(f, level, box, h = 2) {
  const [x0, y0, x1, y1] = box, nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, v = new Float64Array(nx * ny), at = (i, j) => v[j * nx + i];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = f(x0 + i * h, y0 + j * h) - level;
  const next = new Map(), pt = new Map(), key = (i, j, side) => (j * nx + i) * 2 + side; // side 0: the edge to the right of a node, 1: the edge below it
  const cut = (i, j, side) => { const k = key(i, j, side); if (!pt.has(k)) { const a = at(i, j), b = side ? at(i, j + 1) : at(i + 1, j), t = a / (a - b); pt.set(k, side ? [x0 + i * h, y0 + (j + t) * h] : [x0 + (i + t) * h, y0 + j * h]); } return k; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = at(i, j) < 0, b = at(i + 1, j) < 0, c = at(i + 1, j + 1) < 0, d = at(i, j + 1) < 0, code = a * 8 + b * 4 + c * 2 + d * 1; if (code === 0 || code === 15) continue;
    const T = () => cut(i, j, 0), R = () => cut(i + 1, j, 1), B = () => cut(i, j + 1, 0), L = () => cut(i, j, 1), go = (p, q) => next.set(p, q);
    // (inside on the right hand of the walk, so that it goes clockwise on the screen)
    switch (code) { case 8: go(T(), L()); break; case 4: go(R(), T()); break; case 2: go(B(), R()); break; case 1: go(L(), B()); break; case 12: go(R(), L()); break; case 6: go(B(), T()); break; case 3: go(L(), R()); break; case 9: go(T(), B()); break; case 14: go(B(), L()); break; case 7: go(L(), T()); break; case 11: go(T(), R()); break; case 13: go(R(), B()); break; case 10: go(T(), R()); go(B(), L()); break; case 5: go(R(), B()); go(L(), T()); break; }
  }
  const out = []; while (next.size) { const [s] = next.keys(), o = []; let k = s; while (next.has(k)) { o.push(pt.get(k)); const n = next.get(k); next.delete(k); k = n; } o.closed = true; if (o.length > 8) out.push(area(o) < 0 ? o.reverse() : o); }
  for (const o of out) o.closed = true; return out;
}
const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

/** Evenly spaced points along a list of points. */
function even(r, step) {
  const pts = r.closed ? [...r, r[0]] : r, L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const all = L.at(-1), n = Math.max(3, Math.round(all / step)), o = []; let k = 0; for (let i = 0; i < (r.closed ? n : n + 1); i++) { const s = all * i / n; while (k < L.length - 2 && L[k + 1] < s) k++; const t = (s - L[k]) / (L[k + 1] - L[k] || 1); o.push([lerp(pts[k][0], pts[k + 1][0], t), lerp(pts[k][1], pts[k + 1][1], t)]); } o.closed = r.closed; o.length_ = all; return o;
}
/** Smooth curves through a list of points (Schneider's way), with corners kept where the line turns by more than `corner` degrees. */
function fit(r, { tol = .5, corner = 38, reach = 3, step = 2 } = {}) {
  const p = even(r, step), n = p.length, dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = hyp(x, y) || 1; return [x / l, y / l]; }, w = i => p[(i % n + n) % n];
  const turn = p.map((_, i) => { const a = dir(w(i - reach), w(i)), b = dir(w(i), w(i + reach)); return Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1)); }), cut = [];
  for (let i = 0; i < n; i++) if (turn[i] > rad(corner)) { let top = true; for (let k = -reach; k <= reach; k++) if (turn[(i + k + n) % n] > turn[i] || (turn[(i + k + n) % n] === turn[i] && k < 0)) top = false; if (top) cut.push(i); }
  const smooth = cut.length === 0; if (smooth) cut.push(0);
  const seg = []; for (let c = 0; c < cut.length; c++) {
    const a = cut[c], b = c + 1 < cut.length ? cut[c + 1] : cut[0] + n, run = []; for (let i = a; i <= b; i++) run.push(w(i)); if (run.length < 2) continue;
    const t1 = smooth ? dir(w(-1), w(1)) : dir(run[0], run[Math.min(2, run.length - 1)]), t2 = smooth ? [-t1[0], -t1[1]] : dir(run.at(-1), run.at(-1 - Math.min(2, run.length - 1))); cubic(run, t1, t2, tol, seg);
  }
  return { closed: true, seg };
}
function cubic(p, t1, t2, tol, out) {
  const n = p.length, a = p[0], b = p[n - 1], chord = hyp(b[0] - a[0], b[1] - a[1]);
  if (n < 3) { const d = chord / 3; out.push([...a, a[0] + t1[0] * d, a[1] + t1[1] * d, b[0] + t2[0] * d, b[1] + t2[1] * d, ...b]); return; }
  let u = [0]; for (let i = 1; i < n; i++) u.push(u[i - 1] + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); u = u.map(v => v / u[n - 1]);
  const B = (c, t) => { const s = 1 - t, x = s * s * s, y = 3 * s * s * t, z = 3 * s * t * t, w = t * t * t; return [x * c[0] + y * c[2] + z * c[4] + w * c[6], x * c[1] + y * c[3] + z * c[5] + w * c[7]]; };
  let c, worst, at;
  for (let go = 0; go < 6; go++) {
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    for (let i = 0; i < n; i++) { const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t, A = [t1[0] * b1, t1[1] * b1], D = [t2[0] * b2, t2[1] * b2], q = [p[i][0] - a[0] * (b0 + b1) - b[0] * (b2 + b3), p[i][1] - a[1] * (b0 + b1) - b[1] * (b2 + b3)]; c00 += A[0] * A[0] + A[1] * A[1]; c01 += A[0] * D[0] + A[1] * D[1]; c11 += D[0] * D[0] + D[1] * D[1]; x0 += A[0] * q[0] + A[1] * q[1]; x1 += D[0] * q[0] + D[1] * q[1]; }
    const det = c00 * c11 - c01 * c01; let l = det ? (x0 * c11 - x1 * c01) / det : 0, r = det ? (c00 * x1 - c01 * x0) / det : 0; if (l < chord * .02 || r < chord * .02 || l > chord * 3 || r > chord * 3) l = r = chord / 3;
    c = [...a, a[0] + t1[0] * l, a[1] + t1[1] * l, b[0] + t2[0] * r, b[1] + t2[1] * r, ...b]; worst = 0; at = n >> 1;
    for (let i = 1; i < n - 1; i++) { const q = B(c, u[i]), d = hyp(q[0] - p[i][0], q[1] - p[i][1]); if (d > worst) { worst = d; at = i; } }
    if (worst < tol) { out.push(c); return; }
    if (worst > tol * 6) break;
    u = u.map((t, i) => { const q = B(c, t), s = 1 - t, d1 = [0, 1].map(k => 3 * (s * s * (c[2 + k] - c[k]) + 2 * s * t * (c[4 + k] - c[2 + k]) + t * t * (c[6 + k] - c[4 + k]))), d2 = [0, 1].map(k => 6 * (s * (c[4 + k] - 2 * c[2 + k] + c[k]) + t * (c[6 + k] - 2 * c[4 + k] + c[2 + k]))), e = [q[0] - p[i][0], q[1] - p[i][1]], num = e[0] * d1[0] + e[1] * d1[1], den = d1[0] ** 2 + d1[1] ** 2 + e[0] * d2[0] + e[1] * d2[1]; return clamp(den ? t - num / den : t, 0, 1); });
  }
  at = clamp(at, 1, n - 2); const q = p[at - 1], w = p[at + 1], l = hyp(q[0] - w[0], q[1] - w[1]) || 1, m = [(q[0] - w[0]) / l, (q[1] - w[1]) / l];
  cubic(p.slice(0, at + 1), t1, m, tol, out); cubic(p.slice(at), [-m[0], -m[1]], t2, tol, out);
}
/** The outline of a field at a level, as a path of smooth curves. */
const cut = (f, level, box, h = 2, how) => contour(f, level, box, h).map(r => fit(r, how));

// ------------------------------------------------------------------------------------------------------------- stitches
/** Thread along a line of points: stitches `on` long with `off` between, a little uneven, as path data (stroke it). */
function thread(rings, { on = 13, off = 8, uneven = .12, seed = 3, lean = 0, fine = 1 } = {}) {
  const r = dice(seed), n1 = v => nice(v, fine); let s = '';
  for (const ring of rings) {
    const p = even(ring, 1.5), n = p.length, all = p.length_, k = Math.max(1, Math.round(all / (on + off))), w = i => ring.closed ? p[(Math.round(i) % n + n) % n] : p[clamp(Math.round(i), 0, n - 1)], u = n / all;
    for (let i = 0; i < k; i++) { const a = (i + r() * uneven) * all / k, b = a + on * all / (k * (on + off)) * (1 - r() * uneven), A = w(a * u), B = w(b * u), M = w((a + b) / 2 * u), dx = B[0] - A[0], dy = B[1] - A[1], l = hyp(dx, dy) || 1, g = lean * (r() - .5) * 2, bow = hyp(M[0] - (A[0] + B[0]) / 2, M[1] - (A[1] + B[1]) / 2); s += `M${n1(A[0] - dy / l * g)} ${n1(A[1] + dx / l * g)}` + (bow > .6 ? `L${n1(M[0])} ${n1(M[1])}` : '') + `L${n1(B[0] + dy / l * g)} ${n1(B[1] - dx / l * g)}`; }
  }
  return s;
}

// ============================================================================================================ DRAW IT
rocker('top', TOP, 'UTU BOYS', { top: TOP.out - 36, h: 128, gap: 10.4, space: 32, trim: { 5: 'right' } });
rocker('bottom', LOW, 'QUAGMIRE', { top: LOW.out - LOW.thick + 33, h: 105, gap: 10, track: 7, trim: { 0: 'right', 1: 'right', 2: 'right', 4: 'both', 5: 'right' } }, LOWER_IN_COLOUR);
mascot(); tag(); small();
const file = process.argv[2] ?? new URL('./patch.json', import.meta.url).pathname; writeFileSync(file, JSON.stringify({ view: VIEW, layers }));
{ const size = {}; for (const l of layers) size[l.group] = (size[l.group] ?? 0) + JSON.stringify(l).length / 1024; console.log(layers.length, 'layers,', Object.entries(size).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '), 'KB ->', file); }
