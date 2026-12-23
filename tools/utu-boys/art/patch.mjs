// THE PATCH OF THE UTU BOYS. Writes patch.json beside this file (or the file you name):
//   node tools/utu-boys/art/patch.mjs [out.json], and then node tools/utu-boys/art/build.mjs
//
// The leader himself, a living koala: heavy lids, a dyed fringe of 1994, the gang's chain clamped in his teeth. It is built the way a
// leather patch is: pieces cut by hand, laid on each other and sewn. Five flat colours; the black leather it is worn on is not drawn.
// Groups: "top" (UTU BOYS), "mascot" (head and chain; works alone), "bottom" (QUAGMIRE), "tab" (the ranger's tag in his ear; may be left
// out) and "small" (head and chain once more, drawn simply for 36 to 80 px; is used alone, in the place of "mascot").
//
// TO CHANGE IT: the colours are the next line; every part below begins with its own measures. All lengths are in units of the drawing
// (1000 wide, 1120 high). The head is drawn round the middle line: x 0 is the middle of the patch, y is the height on the patch.
// The tools the drawing is made with come last and need no touching.
import { writeFileSync } from 'node:fs';
import { LETTERS } from './letters.mjs';

const INK = '#17131a', BONE = '#efe6d2', GREY = '#aca4b4', GANG = '#84d20f', DEEP = '#336d10';
const VIEW = [1000, 1120], layers = [];

/** One layer: a filled shape, or with `line` a drawn line. fine: digits kept after the point. */
const put = (group, d, fill, { fine = 1, ...more } = {}) => { layers.push({ group, d: typeof d === 'string' ? d : text(d, fine), ...(fill ? { fill } : {}), ...more }); };
const line = (group, d, stroke, width, more = {}) => put(group, d, null, { stroke, width, join: 'round', cap: 'round', ...more });

// ============================================================================================================ THE MEASURES
const RIM = 20, KEY = 7;                                  // the coloured border round a piece; the black line inside it
const THREAD = { on: 13, off: 9, uneven: .05, lean: .4 }; // stitches: how long, how far apart, how far from even; 3.4 wide, always in the other colour
const EAR = { x: 312, y: 502, r: 128 };                   // an ear, taken as a circle seen from the middle line: the upper rocker makes room for it
const TOP = { cx: 500, cy: 752, out: 740, thick: 200, half: 40.5, up: true, seed: 3, bites: [-1, 1].map(s => [500 + s * EAR.x, EAR.y, EAR.r + RIM + KEY + 36]) }; // (that is what the bites are)
const LOW = { cx: 500, cy: 366, out: 740, thick: 173, half: 36.5, up: false, seed: 4 };

// ============================================================================================================ THE ROCKERS
/** A curved piece with a word on it: border, stitches, field, creases, letters. `turned`: a field in the gang's colour with a bone border. */
function rocker(group, shape, s, letters, folds, turned = false) {
  const f = banana(shape), own = banana({ ...shape, seed: shape.seed + 40, rough: 2.4 }), inner = (x, y) => own(x, y) + RIM; // (the inner edge is cut by itself)
  const [edge, under, field, shade, yarn] = turned ? [BONE, GREY, GANG, DEEP, DEEP] : [GANG, DEEP, BONE, GREY, BONE];
  put(group, shift(cut(f, -1, PAGE, 3), 0, 6), under); put(group, cut(f, 0, PAGE, 3), edge);
  line(group, thread(contour(f, -RIM * .47, PAGE, 3), { ...THREAD, seed: shape.seed + 2 }), yarn, 3.4);
  put(group, cut(inner, 0, PAGE, 3), shade, { stroke: INK, width: 6, join: 'miter' }); put(group, cut(lit(inner, 5), 0, PAGE, 3), field);
  put(group, folds.flatMap(([a, out, l, lean]) => crease(shape, a, out, l, lean)), shade);
  const cutout = word(s, { ...shape, ...letters }).map(l => wobble(l, 1.1, 60, 8));
  put(group, shift(join(...cutout), 0, 4), shade, { fine: 0 }); for (const l of cutout) put(group, l, INK);
  let least = 1e9; for (const r of flat(join(...cutout), 4)) for (const [x, y] of r) least = Math.min(least, -inner(x, y)); console.log(s, 'keeps', least.toFixed(1), 'from the edge of its field');
}
/** One word on an arc. up: the arch over the head (letters stand outwards); otherwise the bowl under the chin. */
function word(s, { cx, cy, top, h, up, gap = 9, space = 30 }) {
  const k = h / 100, foot = up ? top - h : top + h, middle = (top + foot) / 2, rows = [.6, 99.4]; for (let v = 5; v < 100; v += 5) rows.push(v);
  // (optically even gaps: the white between two letters is the same for every pair, counted no deeper than `deep`)
  const profile = c => { const r = flat(LETTERS[c].d, 3)[0]; return rows.map(v => { let a = 1e9, b = -1e9; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if ((p[1] > v) !== (q[1] > v)) { const x = p[0] + (v - p[1]) / (q[1] - p[1]) * (q[0] - p[0]); a = Math.min(a, x); b = Math.max(b, x); } }); return [a, b]; }); };
  const deep = 17, sides = Object.fromEntries([...new Set(s.replace(/ /g, ''))].map(c => [c, profile(c)])), at = []; let x = 0, before = null, extra = 0;
  for (const c of s) {
    if (c === ' ') { extra = space; continue; }
    if (before) { let a = -40, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; let sum = 0, least = 1e9; rows.forEach((_, j) => { const g = m + LETTERS[before].w + sides[c][j][0] - sides[before][j][1]; least = Math.min(least, g); sum += Math.min(g, deep); }); if (sum / rows.length > gap && least > gap * .5) b = m; else a = m; } x += LETTERS[before].w + b + extra; }
    at.push([c, x]); before = c; extra = 0;
  }
  const all = x + LETTERS[before].w, F = (u, v) => { const a = (u - all / 2) * k / middle, r = up ? top - v * k : top + v * k; return up ? [cx + r * Math.sin(a), cy - r * Math.cos(a)] : [cx + r * Math.sin(a), cy + r * Math.cos(a)]; };
  return at.map(([c, x0]) => bend(shift(LETTERS[c].d, x0, 0), F, 48));
}
/** A banana of leather, as a field: minus inside. A bite is taken out of it round each of the given circles, and the corner it leaves is eased. */
function banana({ cx, cy, out, thick, half, up, bites = [], seed = 1, rough = 1.8 }) {
  const n = noise(seed), m = noise(seed + 9); return (x0, y0) => {
    const x = x0 + rough * n(x0 / 160, y0 / 160), y = y0 + rough * m(x0 / 160, y0 / 160), dx = x - cx, dy = up ? cy - y : y - cy, r = hyp(dx, dy), a = Math.abs(Math.atan2(dx, dy));
    let d = Math.max(Math.abs(r - (out - thick / 2)) - thick / 2, a > rad(half) + 1.2 ? r : r * Math.sin(a - rad(half))); for (const [bx, by, br] of bites) d = ease(d, br - hyp(x - bx, y - by), 34); return d;
  };
}
/** One crease in worn leather, tapered: at `a` degrees along the rocker, from its outer (1) or inner (-1) edge, l long, leaning. Set them where no letter stands. */
function crease({ cx, cy, out: R, thick, up }, a, out, l, lean) {
  const r0 = out > 0 ? R - RIM - 3 : R - thick + RIM + 3, at = (t, w) => { const r = r0 - out * l * t, b = rad(a + lean * t * t) + w / r; return `${cx + r * Math.sin(b)} ${cy + (up ? -r : r) * Math.cos(b)}`; };
  return parse(`M${at(0, -2)}Q${at(.5, -1.6)} ${at(1, 0)}Q${at(.5, 1.6)} ${at(0, 2)}Z`);
}

// ============================================================================================================ THE HEAD: ITS PARTS
// Every part is drawn round the middle line (x 0), at its true height on the patch. RIGHT puts it down as drawn, LEFT its mirror image,
// BOTH the pair, and WHOLE makes a closed shape of a right half that runs from the middle line at the top to the middle line at the foot.
const AT = d => shift(d, 500, 0), RIGHT = AT, LEFT = d => AT(mirror(d)), BOTH = d => join(LEFT(d), RIGHT(d)), WHOLE = d => AT(whole(d));
/** The shaggy edge of a piece of fur, going on from the point a: one tuft after the other, [its tip x, y, the next notch x, y]. The outer side
 *  of a tuft swells and the inner is hollow, so that it hangs like a claw. (The fur lies on the right hand of the way.) */
function shag(a, tufts, swell = .2, hollow = .16) {
  let [x, y] = a, s = '';
  for (const [tx, ty, nx, ny] of tufts) {
    const u = tx - x, v = ty - y, p = nx - tx, q = ny - ty;
    s += `C${x + u * .3 + v * swell} ${y + v * .3 - u * swell} ${x + u * .8 + v * swell * .7} ${y + v * .8 - u * swell * .7} ${tx} ${ty}`;
    s += `C${tx + p * .3 - q * hollow} ${ty + q * .3 + p * hollow} ${tx + p * .75 - q * hollow} ${ty + q * .75 + p * hollow} ${nx} ${ny}`; x = nx; y = ny;
  }
  return s;
}
/** The edge of the border round a piece: one smooth cut, `wide` away from it, that does not follow every tuft. A field, minus inside. */
function hem(piece, wide, soft) {
  const near = distance(piece, 8), round = distance(contour(near, wide + soft, AROUND, 4).map(r => fit(r, { tol: .8, corner: 80, step: 4 })), 10), n = noise(31);
  return (x, y) => round(x, y) + soft + 1.6 * n(x / 150, y / 150);
}
/** Links of the chain, counted from the middle one (0; minus: to the left). The odd ones are seen from the front, as rings; the even ones from
 *  the edge, as bars, and lie over them. long, high, wire: one ring; bar: how thick a bar is; key: the black line round it; rise: how far the chain climbs to the sides. */
function chain(g, { long, high, wire, bar, key, y, rise = 0 }, links, shine = true) {
  const link = n => d => { const x = n * (long - 2 * wire), k = rise / 331 ** 2; return AT(place(d, x, y - k * x * x, 1, Math.atan(-2 * k * x) * 180 / Math.PI)); };
  const rings = links.filter(n => n % 2).map(link), bars = links.filter(n => n % 2 === 0).map(link), all = (links, d) => join(...links.map(f => f(d))), a = -long / 2, b = -high / 2;
  if (rings.length) {
    const body = all(rings, pill(long, high)); line(g, body, INK, 2 * key, { fill: INK }); put(g, join(body, all(rings, pill(long - 2 * wire, high - 2 * wire))), GREY, { rule: 'evenodd' });
    if (shine) line(g, all(rings, `M${a + 9} -9C${a + 12} ${b + 15} ${a + 24} ${b + 8} ${a + 42} ${b + 8}L${-a - 44} ${b + 8}`), BONE, 7);
  }
  if (bars.length) { line(g, all(bars, pill(long, bar)), INK, 2 * key); put(g, all(bars, pill(long, bar)), GREY); if (shine) line(g, all(bars, `M${a + 14} -7L${-a - 24} -7`), BONE, 7); }
}

// ============================================================================================================ THE MASCOT
function mascot(g = 'mascot') {
  const FACE = [120, 250, 880, 900]; // the box the face lies in
  // the head: a broad dome, cheeks that hang in three tufts (two above the chain, one below), a round chin
  const head = WHOLE('M0 289C80 289 152 307 198 353C236 393 256 440 260 486C261 504 261 516 258 528' + shag([258, 528], [[338, 600, 286, 608], [354, 688, 276, 708]])
    + 'L250 768' + shag([250, 768], [[220, 816, 174, 798]], .1, .2) + 'C150 844 92 871 0 871');
  // the ears: round above, shaggy below; in them the long pale hair, and on that the shade the head throws
  const ear = 'M180 440C206 398 256 370 314 370C364 370 406 390 428 428' + shag([428, 428], [[451, 496, 433, 502], [452, 572, 422, 572], [436, 632, 396, 614], [384, 668, 346, 626], [326, 668, 304, 620]]) + 'L200 600Z', ears = [LEFT(ear), RIGHT(ear)];
  const hair = 'M210 440C240 408 286 394 326 398' + shag([326, 398], [[400, 426, 386, 454], [430, 502, 402, 516], [424, 580, 378, 572], [378, 632, 334, 594], [312, 640, 284, 590]], .16, .2) + 'L210 600Z';
  const shade = 'M236 404C266 444 280 484 276 518C314 526 350 568 358 612L330 606L250 528C258 480 244 436 206 392Z';
  // the fringe: it rises from the crown at the parting and is swept to one side; the longest lock falls across the brow
  const fringe = AT('M-130 306C-104 284 -54 273 4 273C68 273 126 291 162 329C198 345 228 373 242 411C224 397 206 390 188 390C213 424 225 466 219 517C196 470 165 427 122 399C129 414 132 430 129 447C100 408 62 382 16 364C24 380 27 394 24 410C0 382 -34 362 -72 348C-67 362 -66 376 -69 392C-80 358 -102 328 -130 306Z');
  const under = AT('M-106 312C-90 322 -78 334 -72 348C-67 362 -66 376 -69 392C-74 362 -86 336 -106 312ZM-60 306C-28 318 0 340 16 364C24 380 27 394 24 410C8 372 -20 336 -60 306ZM0 300C50 322 94 356 122 399C129 414 132 430 129 447C108 396 62 340 0 300ZM88 300C138 322 170 354 188 390C213 424 225 466 219 517C198 440 160 358 88 300Z'); // (each lock is dark where the next one lies over it)

  // THE BORDER
  const all = join(...ears, head, fringe), edge = hem(all, RIM + KEY, 26), rim = cut(edge, 0, AROUND, 4, { tol: .7 });
  put(g, shift(rim, 0, 6), DEEP); put(g, rim, GANG); line(g, thread(contour((x, y) => edge(x, y) + RIM * .47, 0, AROUND, 4), { ...THREAD, seed: 9 }), BONE, 3.4); line(g, all, INK, 2 * KEY);

  // THE EARS
  ears.forEach((skin, i) => { const side = i ? RIGHT : LEFT; put(g, skin, GREY); put(g, side(hair), BONE); put(g, side(shade), GREY); });

  // THE FACE: grey over brow and cheekbones, in points that are combed back like the tufts; pale on muzzle, chin and cheeks, but not where they turn under
  const hide = distance(head, 6), pale = distance(WHOLE('M0 545L84 556C108 559 128 568 146 584C178 612 202 650 216 696C220 666 220 640 214 616C234 624 254 638 270 660C272 642 270 626 264 612C272 613 282 612 290 610L420 640L300 900L0 900'), 6);
  line(g, head, INK, 2 * KEY); put(g, head, GREY); put(g, cut((x, y) => Math.max(pale(x, y), lit(hide, 11)(x, y)), 0, FACE, 3), BONE);

  // THE EYES: a black brow driven down to the nose; the left one is cocked, with a cut through it. Under it a heavy lid in the gang's dark green, and what is left of the eye
  const socket = 'C230 540 192 567 148 565C106 563 78 541 70 508C66 496 62 490 62 480Z';
  put(g, RIGHT('M62 480C112 460 160 420 198 374C220 400 240 444 236 490' + socket), INK); put(g, LEFT('M62 480C102 456 140 410 180 366C188 358 198 362 206 372C228 402 240 446 236 490' + socket), INK);
  put(g, RIGHT('M114 499C148 491 184 477 216 460C221 470 223 480 221 488C182 488 146 493 114 499Z'), DEEP); put(g, LEFT('M112 499C142 489 170 471 200 452C208 448 214 451 217 459C222 470 223 480 221 488C182 488 146 493 112 499Z'), DEEP);
  put(g, BOTH('M88 516C130 507 178 500 222 500C214 531 184 547 148 545C120 543 98 534 88 516Z'), GANG); put(g, BOTH('M134 502C133 526 140 537 150 537C161 537 167 525 167 499Z'), INK);
  put(g, LEFT('M142 391L148 384L209 447L202 455Z'), GREY);

  // THE NOSE lies in a pale rim (the nose itself comes last, over the lip), and THE FRINGE falls over both
  const nose = WHOLE('M0 414C40 414 60 434 66 478C72 526 100 550 104 604C107 648 66 670 0 670'); line(g, nose, BONE, 20, { fill: BONE });
  line(g, fringe, INK, 2 * KEY); put(g, fringe, GANG); put(g, under, DEEP);

  // THE MOUTH, from the back to the front: the dark, the links that are in it, the lower teeth, the lower lip over their roots …
  const CHAIN = { long: 124, high: 80, wire: 23, bar: 29, key: 7, y: 752, rise: 6 }, how = { stroke: INK, width: 6 };
  const lifted = 'M-150 744C-138 718 -106 704 -76 702C-46 700 -22 706 0 712C20 700 44 686 80 682C120 678 148 706 156 738', low = 'C160 764 142 788 110 790C74 792 40 787 0 787C-40 787 -74 792 -108 790C-140 788 -156 768 -150 744';
  put(g, AT(lifted + low + 'Z'), INK); chain(g, CHAIN, [-1, 0, 1], false);
  put(g, AT('M-70 800C-70 784 -64 770 -54 769C-44 768 -38 776 -37 800ZM-34 800L-33 776Q-32 770 -26 770L-10 770Q-4 770 -3 776L-2 800ZM1 800L2 776Q3 770 9 770L24 770Q30 770 31 776L32 800ZM35 800C36 778 42 768 52 769C62 770 68 784 69 800Z'), BONE, how);
  put(g, AT('M156 738' + low + 'L-178 790L-120 814L120 814L184 790Z'), BONE); line(g, AT('M156 738' + low), INK, 8); put(g, AT('M-86 812C-44 826 44 826 86 812C50 840 -50 840 -86 812Z'), GREY);
  // … the chain that runs out of its corners, and the short upper row that comes down on it: a fang, one tooth that broke on the chain between two whole ones, and a fang of steel
  chain(g, CHAIN, [-5, -4, -3, -2, 2, 3, 4, 5]);
  put(g, AT('M-114 680L-72 680L-74 734C-78 752 -86 766 -95 771C-104 758 -112 736 -114 680ZM-68 680L-26 680L-27 742Q-28 748 -34 748L-60 746Q-66 746 -67 739ZM24 680L66 680L66 740Q65 746 59 746L32 748Q25 748 24 742Z'), BONE, how);
  put(g, AT('M-22 680L20 680L20 744L12 736L6 741L0 726L-7 748L-16 748Q-21 748 -22 742Z'), BONE, how);
  put(g, AT('M70 670L116 670C116 730 110 760 96 774C84 764 74 750 72 734Z'), GREY, how); line(g, AT('M81 700L82 730'), BONE, 7);
  // … and the upper lip over their roots, lifted on one side
  const lip = 'M-147 731C-136 714 -106 704 -76 702C-46 700 -22 706 0 712C20 700 44 686 80 682C118 678 144 702 153 727'; put(g, AT(lip + 'L130 640L-130 640Z'), BONE); line(g, AT(lip), INK, 9);
  put(g, nose, INK); put(g, AT('M-36 456C-31 438 -13 440 -15 460C-18 500 -24 534 -34 570C-40 594 -54 588 -50 564C-44 530 -42 494 -36 456Z'), GREY);

  // THE RING in his ear, a lock of the pale hair pulled through it
  const ring = place(DISC, 913, 450, 34); line(g, ring, INK, 25, { fill: BONE }); line(g, ring, GREY, 11); line(g, AT('M384 439C389 427 397 420 407 418'), BONE, 4);
}

// ============================================================================================================ THE TAB
// A ranger put it in his ear while he slept, and koalas sleep twenty hours a day. He has kept it, because he denies it.
function tag(g = 'tab') {
  const P = d => place(d, 98, 604, .92, 9), shape = P('M-19 -36C-19 -52 19 -52 19 -36C20 -22 34 -17 64 -12C78 -9 83 -4 83 6L80 66C79 75 74 79 64 79L-64 79C-74 79 -79 75 -80 66L-83 6C-83 -4 -78 -9 -64 -12C-34 -17 -20 -22 -19 -36Z');
  line(g, shift(shape, 0, 3), INK, 18); put(g, shift(shape, 0, 6), DEEP); put(g, shape, GANG); put(g, P('M-10 -34C-10 -48 10 -48 10 -34C10 -21 -10 -21 -10 -34Z'), BONE, { stroke: INK, width: 5 });
  const row = (s, y, h, gap) => { const k = h / 100; let w = -gap; const at = [...s].map(c => { const x = w + gap; w = x + LETTERS[c].w; return [c, x]; }); return at.flatMap(([c, x]) => place(LETTERS[c].d, (x - w / 2) * k, y, k)); };
  put(g, P(join(row('NOT', -3, 34, 8), row('ASLEEP', 38, 30, 6))), INK);
}

// ============================================================================================================ THE SMALL ONE
// The same head for 36 to 80 px: everything thicker, nothing sewn, no more pieces than the eye can count there.
function small(g = 'small') {
  const jaw = shag([259, 532], [[346, 606, 290, 618], [356, 700, 274, 716]]) + 'C260 760 232 792 188 812C140 842 84 860 0 860', head = WHOLE('M0 298C84 298 156 314 202 362C240 402 258 450 262 496C263 510 262 522 259 532' + jaw);
  const ear = 'M180 450C206 402 256 374 312 374C386 374 434 424 438 494C438 524 434 548 426 566' + shag([426, 566], [[436, 636, 382, 620], [342, 672, 300, 620]]) + 'L200 620Z', ears = [LEFT(ear), RIGHT(ear)];
  const fringe = AT('M-134 318C-106 292 -54 282 4 282C70 282 130 300 168 340C204 356 234 384 248 424C228 408 208 400 190 400C216 438 232 484 226 536C202 472 160 420 100 386C104 402 102 420 94 438C60 404 12 376 -46 362C-44 380 -48 398 -58 412C-72 374 -100 344 -134 318Z');
  const all = join(...ears, head, fringe); put(g, cut(hem(all, 42, 32), 0, AROUND, 5, { tol: 1 }), GANG); line(g, all, INK, 26, { fill: INK });
  for (const hide of ears) put(g, hide, GREY); put(g, BOTH('M200 450C236 416 280 402 320 404C370 408 402 440 408 488' + shag([408, 488], [[420, 578, 366, 572], [350, 640, 296, 590]], .12) + 'L200 600Z'), BONE);
  line(g, head, INK, 24); put(g, head, GREY); put(g, WHOLE('M0 560L96 566C152 578 204 636 226 704C234 672 232 640 222 612C244 622 268 624 294 619C318 640 346 668 356 700C322 698 296 704 274 716C260 760 232 792 188 812C140 842 84 860 0 860'), BONE);
  // brow, lid, eye
  put(g, BOTH('M58 484C112 462 158 416 198 366C226 396 246 446 242 496C236 552 194 578 148 576C102 574 74 550 64 514Z'), INK); put(g, BOTH('M116 491C152 482 186 466 216 446C222 458 224 468 222 478C184 478 152 484 116 491Z'), DEEP);
  put(g, BOTH('M84 512C128 502 180 494 224 494C216 534 184 554 148 552C116 550 94 538 84 512Z'), GANG); put(g, BOTH('M136 496L166 494C166 522 162 534 151 534C140 534 136 522 136 496Z'), INK);
  const nose = WHOLE('M0 416C42 416 62 438 68 480C74 530 104 556 108 608C110 656 68 678 0 678'); line(g, nose, BONE, 28, { fill: BONE }); put(g, nose, INK); line(g, AT('M-28 466C-30 512 -36 546 -45 580'), GREY, 24);
  line(g, fringe, INK, 24); put(g, fringe, GANG);
  // seven big links; the mouth hides the two rings that are in it
  const CHAIN = { long: 180, high: 96, wire: 30, bar: 37, key: 10, y: 758 }; chain(g, CHAIN, [-3, -1, 1, 3], false);
  put(g, AT('M-154 752C-144 704 -76 692 0 704C62 676 148 678 160 746C160 792 80 804 0 804C-80 804 -152 794 -154 752Z'), INK); chain(g, CHAIN, [-2, 0, 2], false);
  put(g, AT('M-122 720L-70 711L-74 750L-97 786L-117 750ZM-60 710L-8 713L-9 757L-57 757ZM4 712L58 696L57 757L33 740L7 758Z'), BONE, { stroke: INK, width: 9 }); put(g, AT('M69 696L122 702L117 750L95 788L73 750Z'), GREY, { stroke: INK, width: 9 });
  const ring = place(DISC, 912, 452, 36); line(g, ring, INK, 34, { fill: BONE }); line(g, ring, GREY, 15);
}

// ============================================================================================================ THE TOOLS
// A "path" is a list of rings, a ring a list of cubic curves { closed, seg: [[x0,y0, x1,y1, x2,y2, x3,y3, straight?], ...] }. x to the right, y down.
const PAGE = [0, 0, 1000, 1120], AROUND = [-120, -120, 1120, 1240];
const DISC = 'M-1 0C-1 -.55 -.55 -1 0 -1C.55 -1 1 -.55 1 0C1 .55 .55 1 0 1C-.55 1 -1 .55 -1 0Z';
/** What of a piece the light reaches: all but a strip s wide along its lower edges (the thickness of the leather). */
const lit = (f, s) => (x, y) => Math.max(f(x, y), f(x, y + s));
/** A bar with round ends, l long and t thick, round (0, 0). */
const pill = (l, t) => { const r = t / 2, a = l / 2 - r, q = r * .5523; return `M${-a} ${-r}L${a} ${-r}C${a + q} ${-r} ${a + r} ${-q} ${a + r} 0C${a + r} ${q} ${a + q} ${r} ${a} ${r}L${-a} ${r}C${-a - q} ${r} ${-a - r} ${q} ${-a - r} 0C${-a - r} ${-q} ${-a - q} ${-r} ${-a} ${-r}Z`; };
const rad = d => d * Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hyp = Math.hypot;
/** The larger of two numbers, with the corner between them eased over k. */
const ease = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k / 4; };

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
rocker('top', TOP, 'UTU BOYS', { top: TOP.out - 35, h: 128, gap: 8.8, space: 28 }, [[-37.8, 1, 50, 2], [-36.6, 1, 26, 1], [-.6, 1, 74, 1.4], [.7, -1, 36, -1], [38.4, 1, 40, -2.4]]);
rocker('bottom', LOW, 'QUAGMIRE', { top: LOW.out - LOW.thick + 30, h: 105, gap: 9 }, [[-33.4, -1, 44, 1.4], [-32.4, -1, 22, 1], [33.6, 1, 40, -1.6], [-9.5, 1, 26, 1], [16.5, 1, 24, -1]], true);
mascot();
tag();
small();
const file = process.argv[2] ?? new URL('./patch.json', import.meta.url).pathname, weight = l => (JSON.stringify(l).length / 1024).toFixed(1) + ' KB'; writeFileSync(file, JSON.stringify({ view: VIEW, layers }));
console.log(layers.length, 'layers,', weight(layers.filter(l => l.group !== 'small')), 'and', weight(layers.filter(l => l.group === 'small')), 'for the small one ->', file);
