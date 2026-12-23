// THE UTU BOYS' SKINS, sculpted. Each koala is a set of pieces (sdf.mjs) made on his own skeleton's bind pose, then
// meshed, shaded, weighted and written to public/enemies/utu-boys/<name>.glb as one skinned mesh on the bones of
// src/boss/utuKoala.ts. A modelled character with the same bone names can replace the file without touching the game.
//
//   node tools/utu-boys/sculpt.mjs            all three
//   node tools/utu-boys/sculpt.mjs torch      one of them
//
// Vertex colour is the whole paint job: rgb the colour (light in the creases already), alpha the surface (utuPaint.ts).
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { createServer } from 'vite';
import { Piece, any, ball, both, box, clamp, cone, drum, egg, grown, half, less, lerp, mesh, mix, noise, rgb, ring, smooth, tint } from './sdf.mjs';

const OUT = new URL('../../public/enemies/utu-boys/', import.meta.url).pathname;
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { TORCH, LASH, BRUTE, KOALA_BONES, UtuKoala } = await server.ssrLoadModule('/src/boss/utuKoala.ts');

const MAX_TRIANGLES = 30000, AIM = 28500, GRAIN = .62;
await MeshoptSimplifier.ready;
/** Alpha: how each surface takes the light. Under .3 is metal, the rest is roughness (see utuPaint.ts). */
const S = { chrome: .06, steel: .2, gloss: .42, leather: .62, skin: .8, cloth: .95, hair: .975, fur: 1 }; // (hair is fur that takes no ink)
const PAINT = {
  Torch: { fur: '#a39a96', dark: '#5e5553', light: '#f0e6d8', inner: '#e8b7a4', vest: '#241d20', jeans: '#2a272e', boot: '#2e2320', hot: '#e8541c', hot2: '#ffb02a' },
  Lash: { fur: '#8397b2', dark: '#46546d', light: '#e4eaf0', inner: '#d7a5b4', vest: '#241d20', jeans: '#26232c', boot: '#24222a', hot: '#e01f4f', hot2: '#ff7a9a' },
  Brute: { fur: '#7d797c', dark: '#423d42', light: '#ebe0d0', inner: '#d99f92', vest: '#241d20', jeans: '#262027', boot: '#2f231e', hot: '#b3202a', hot2: '#8a4a22' },
};
/** The gang's own colour: the edge of the patch, the lacing of the cuts. */
const GANG = rgb('#4cb944'), RAG = rgb('#3ba342');
const IVORY = rgb('#fff1d0'), GOLD = rgb('#ffc23a'), STEEL = rgb('#c3c9d2'), DARK = rgb('#17131a'), RUBBER = rgb('#201d22'), MOUTH = rgb('#6d1a22');

function koala(b) {
  const R = b.skull, name = b.name, C = Object.fromEntries(Object.entries(PAINT[name]).map(([k, v]) => [k, rgb(v)]));
  const Y = { spine: b.waist, chest: b.waist + b.chest, neck: b.waist + b.chest + b.neck, head: b.waist + b.chest + b.neck + b.head };
  const Z = { spine: -.04 * R, chest: -.02 * R, neck: .08 * R, head: .3 * R }, W = b.barrel, G = b.belly, sx = b.shoulders, sy = Y.chest + b.neck - b.drop, sz = Z.chest;
  const elbow = sx + b.arm[0], wrist = elbow + b.arm[1], F = b.arm[2] * 1.62, knee = -.1 - b.leg[0], ankle = knee - b.leg[1], L = b.leg[2] * 1.14;
  const brute = name === 'Brute', lash = name === 'Lash', torch = name === 'Torch';
  const H = (x, y, z) => [x * R, Y.head + y * R, Z.head + z * R], HS = (x, y, z) => [x * R, y * R, z * R];
  const pieces = [], piece = (n, surface, h, keep = 1) => { const p = new Piece(n, surface, h * GRAIN); p.keep = keep; pieces.push(p); return p; };
  const near = (c, r) => [c.map((v, i) => v - (Array.isArray(r) ? r[i] : r)), c.map((v, i) => v + (Array.isArray(r) ? r[i] : r))];
  const span = (a, c, r) => [a.map((v, i) => Math.min(v, c[i]) - r), a.map((v, i) => Math.max(v, c[i]) + r)];

  // ---- which bones hold what
  const on = bone => (x, y, z, add) => add(bone, 1);
  const trunkSkin = (x, y, z, add) => { const a = smooth(.15 * b.waist, .95 * b.waist, y), c = smooth(Y.spine + .2 * b.chest, Y.spine + .95 * b.chest, y); add('hipsVol', 1 - a); add('spineVol', a * (1 - c)); add('chestVol', a * c); };
  const neckSkin = (x, y, z, add) => { const a = smooth(Y.neck - .3 * b.neck, Y.neck + .2 * b.head, y), c = smooth(Y.neck + .1 * b.head, Y.neck + .75 * b.head, y); add('chestVol', 1 - a); add('neck', a * (1 - c)); add('headVol', c); };
  const armSkin = s => (x, y, z, add) => { const S = s > 0 ? 'L' : 'R', t = s * x - sx, a = smooth(-.34 * W, .3 * W, t), e = smooth(b.arm[0] - .24 * W, b.arm[0] + .24 * W, t), w = smooth(b.arm[0] + b.arm[1] - .2 * F, b.arm[0] + b.arm[1] + .15 * F, t);
    add('chestVol', 1 - a); add('arm' + S, a * (1 - e)); add('fore' + S, a * e * (1 - w)); add('hand' + S, a * e * w); };
  const legSkin = s => (x, y, z, add) => { const S = s > 0 ? 'L' : 'R', t = -.1 - y, a = smooth(-.3 * b.hips, .75 * b.hips, t), e = smooth(b.leg[0] - .3 * b.hips, b.leg[0] + .3 * b.hips, t);
    add('hipsVol', 1 - a); add('leg' + S, a * (1 - e)); add('shin' + S, a * e); };

  // ---- fur: clumps, long the way it lies
  const furred = (x, y, z, amp, size) => { const out = smooth(sx * .9, sx * 1.3, Math.abs(x)) * (Math.abs(y - sy) < W * .9 ? 1 : 0), u = lerp(x, y, out), v = lerp(y, x * Math.sign(x), out);
    const a = noise(u / size, v / (size * 2.6), z / size), c = noise(u / size * 2.3 + 9, v / (size * 1.5), z / size * 2.3 + 4); return { d: -amp * (Math.abs(a - .5) * 1.5 + c * .5 - .5), t: clamp(Math.abs(a - .5) * 1.4 + c * .55, 0, 1) }; };
  const furColor = (c, d, size) => (x, y, z) => mix(d, c, .25 + .95 * furred(x, y, z, 1, size).t);

  // ---- the head
  const hf = .2 * R, fur = furColor(C.fur, C.dark, hf), pale = furColor(C.light, mix(C.light, C.fur, .55), hf);
  const face = (x, y, z) => { // pale round the mouth and the eyes, dark down the middle of the crown
    const u = x / R, v = (y - Y.head) / R, w = (z - Z.head) / R;
    let c = fur(x, y, z);
    const muzzle = smooth(.12, -.12, Math.hypot(u / .62, (v + .38) / .42, (w - .72) / .75) - .92), patch = smooth(.08, -.06, Math.hypot((Math.abs(u) - .44) / .34, (v - .16) / .27) - .85) * smooth(.4, .62, w);
    c = mix(c, pale(x, y, z), Math.max(muzzle, patch * .55));
    c = mix(c, C.dark, .6 * smooth(.2, .05, Math.abs(u)) * smooth(.45, .85, v));
    c = mix(c, tint(C.dark, .45), .85 * smooth(.055, .0, Math.abs(Math.hypot((Math.abs(u) - .42) / 1, v - .17) - .235)) * smooth(.45, .6, w)); // round the eyes
    if (brute) c = mix(c, C.inner, .9 * smooth(.035, .012, Math.abs(u - .5 - (v - .3) * .28)) * smooth(-.35, -.2, v) * smooth(.8, .62, v) * smooth(.2, .4, w)); // a scar down over his left eye
    return c;
  };
  const head = piece('head', S.fur, .066 * R, .7), hs = on('headVol');
  head.add(egg(H(0, .03, -.04), HS(1, .9, .93)), near(H(0, 0, 0), 1.05 * R), { color: face, skin: hs });
  for (const s of [-1, 1]) head.add(egg(H(s * .58, -.28, .28), HS(.5, .45, .52)), near(H(s * .58, -.28, .28), .55 * R), { k: .22 * R, color: face, skin: hs })
    .add(cone(H(s * .13, brute ? .27 : .37, .9), H(s * .72, brute ? .4 : .5, .58), .15 * R, .11 * R), near(H(s * .4, .43, .75), .5 * R), { k: .13 * R, color: face, skin: hs });
  head.add(egg(H(0, -.27, .66), HS(.52, .31, .4)), near(H(0, -.27, .66), .55 * R), { k: .14 * R, color: face, skin: hs });
  // Whiskers of cheek fur, and what stands up between his ears.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -.02 - i * .17, c = H(s * (.92 - i * .06), a - .14, .16 - i * .02), e = H(s * (1.34 - i * .13), a - .34, .04); head.add(cone(c, e, .17 * R, .035 * R), span(c, e, .18 * R), { k: .09 * R, color: face, skin: hs }); }
  if (!torch && !brute) for (let i = 0; i < 3; i++) { const c = H((i - 1) * .3, .78, .3), e = H((i - 1) * .52, 1.1, .5); head.add(cone(c, e, .16 * R, .02 * R), span(c, e, .18 * R), { k: .1 * R, color: face, skin: hs }); }
  head.bump = (x, y, z) => { const w = (z - Z.head) / R, v = (y - Y.head) / R, u = Math.abs(x) / R, still = Math.max(smooth(.98, 1.12, u), smooth(.35, .65, w) * smooth(.95, .7, u) * smooth(.75, .5, v)); return furred(x, y, z, .075 * R * (1 - .92 * still), hf).d; };
  for (const s of [-1, 1]) head.cut(ball(H(s * .42, .17, .98), .235 * R), .05 * R);
  head.cut(egg(H(0, -.5, .72), HS(.42, .1, .42), [.12, 0, 0]), .05 * R, MOUTH);
  head.cut(egg(H(0, -.56, .5), HS(.36, .16, .4)), .05 * R, MOUTH);

  // Ears: big round dishes with a white fringe.
  const ears = piece('ears', S.fur, .064 * R), dish = { Torch: .5, Lash: .56, Brute: .5 }[name];
  for (const s of [-1, 1]) {
    const skin = on(s > 0 ? 'earL' : 'earR'), c = [s * 1.16, .72, -.12], e = (x, y, z) => H(c[0] + s * x, c[1] + y, c[2] + z), tilt = [.05, s * .38, s * -.3];
    ears.add(egg(e(0, 0, 0), HS(dish, dish * 1.02, .17), tilt), near(e(0, 0, 0), dish * 1.1 * R), { color: fur, skin })
      .add(cone(H(s * .7, .5, -.06), e(-.1, -.1, 0), .26 * R, .2 * R), span(H(s * .7, .5, -.06), e(-.1, -.1, 0), .28 * R), { k: .1 * R, color: fur, skin });
    // (soft and ragged below and outside, nearly round on top)
    for (let i = 0; i < 11; i++) { const a = -2.0 + i * .36, low = smooth(1.1, -.6, a), r0 = dish * .82, r1 = dish * (1.1 + .3 * low * (.7 + .3 * Math.sin(i * 2.4))), p = e(Math.cos(a) * r0, Math.sin(a) * r0, .03), q = e(Math.cos(a - .1) * r1, Math.sin(a - .1) * r1 - .1 * low, .06); ears.add(cone(p, q, .17 * R, .035 * R), span(p, q, .18 * R), { k: .1 * R, color: a < .5 ? pale : fur, skin }); }
    ears.cut(egg(e(-.03, -.03, .19), HS(dish * .74, dish * .76, .17), tilt), .05 * R, mix(C.inner, C.dark, .25));
    for (let i = 0; i < 5; i++) { const a = -2.6 + i * .42, p = e(Math.cos(a) * dish * .72, Math.sin(a) * dish * .72, .05), q = e(Math.cos(a) * dish * .1, Math.sin(a) * dish * .1 + .06, .15); ears.late ??= []; ears.late.push([p, q, skin]); }
    if (brute && s < 0) ears.cut(cone(e(.3, .62, 0), e(.12, .2, 0), .2 * R, .03 * R), .02 * R, C.dark); // a bite out of it
  }
  const tufts = piece('ear tufts', S.fur, .06 * R);
  for (const [p, q, skin] of ears.late) tufts.add(cone(p, q, .1 * R, .02 * R), span(p, q, .12 * R), { k: .05 * R, color: C.light, skin });

  // The nose, and the jaw with its two tusks.
  const nose = piece('nose', S.gloss, .052 * R, .5);
  nose.add(egg(H(0, .03, .99), HS(.235, .33, .17), [-.14, 0, 0]), near(H(0, 0, 1), .4 * R), { color: mix(DARK, C.dark, .12), skin: hs }).add(egg(H(0, -.13, 1.03), HS(.265, .2, .18)), near(H(0, -.13, 1.03), .3 * R), { k: .1 * R, color: DARK, skin: hs });
  for (const s of [-1, 1]) nose.cut(egg(H(s * .125, -.235, 1.17), HS(.075, .05, .1), [0, 0, s * .5]), .03 * R, tint(DARK, .3));
  const jaw = piece('jaw', S.fur, .06 * R), js = on('jaw');
  jaw.add(egg(H(0, -.63, .56), HS(.46, .16, .42)), near(H(0, -.63, .56), .5 * R), { color: pale, skin: js }).add(egg(H(0, -.72, .74), HS(.27, .17, .22)), near(H(0, -.72, .74), .3 * R), { k: .12 * R, color: pale, skin: js });
  jaw.cut(egg(H(0, -.49, .66), HS(.33, .08, .26)), .03 * R, MOUTH);
  jaw.bump = (x, y, z) => furred(x, y, z, .035 * R, hf).d;
  const teeth = piece('teeth', S.gloss, .034 * R, .5);
  for (const s of [-1, 1]) { const g = s > 0 && !lash ? GOLD : IVORY, big = brute ? 1.25 : 1; teeth.add(cone(H(s * .27, -.56, .9), H(s * .31, -.56 + .27 * big, .96), .062 * big * R, .014 * R), near(H(s * .3, -.42, .93), .2 * big * R), { color: g, skin: js }); }
  for (let i = -1; i <= 1; i++) teeth.add(box(H(i * .115, -.52, .92), HS(.045, .06, .035), .02 * R), near(H(i * .115, -.52, .92), .09 * R), { color: tint(IVORY, .92), skin: js });
  for (const s of [-1, 1]) teeth.add(box(H(s * .07, -.485, .99), HS(.06, .085, .035), .025 * R, [-.1, 0, 0]), near(H(s * .07, -.485, .99), .12 * R), { color: IVORY, skin: hs });

  // ---- the body
  const bf = .2 * W, coat = furColor(C.fur, C.dark, bf), belly = furColor(C.light, mix(C.light, C.fur, .5), bf);
  const torso = (x, y, z) => { const front = smooth(-.1, .45, z / G - Math.abs(x) / G * .55) * smooth(-.2 * b.waist, .3 * b.waist, y); let c = mix(coat(x, y, z), belly(x, y, z), front);
    c = mix(c, C.dark, .9 * smooth(.075 * G, .02 * G, Math.hypot(x, y - b.waist * .62)) * (z > 0 ? 1 : 0)); return c; };
  const bellyEgg = egg([0, b.waist * .86, (lash ? .0 : .13) * G], [G, b.waist + .3 * b.chest, G * (lash ? .86 : 1.0)]), chestEgg = egg([0, Y.chest + .08 * b.chest, sz], [W * 1.06, b.chest * .92, W * .9]);
  const traps = s => cone([s * sx * .82, sy + .02 * W, sz], [0, Y.neck + .05 * b.head, Z.neck - .1 * R], .38 * W, .5 * W);
  const trunk = (x, y, z) => { const m = (a, c, k) => { const h = Math.max(k - Math.abs(a - c), 0) / k; return Math.min(a, c) - h * h * k * .25; }; let d = m(bellyEgg(x, y, z), chestEgg(x, y, z), .5 * W); d = m(d, traps(1)(x, y, z), .3 * W); return m(d, traps(-1)(x, y, z), .3 * W); };
  const body = piece('body', S.fur, .094 * W * (lash ? .86 : 1));
  body.add(trunk, [[-G * 1.1, -b.waist * .5, -G * 1.1], [G * 1.1, Y.neck + .6 * W, G * 1.2]], { color: torso, skin: (x, y, z, add) => { const k = smooth(Y.neck - .3 * b.neck, Y.neck + .3 * b.head, y); trunkSkin(x, y, z, (n, w) => add(n, w * (1 - k))); neckSkin(x, y, z, (n, w) => add(n, w * k)); } });
  for (const s of [-1, 1]) {
    const skin = armSkin(s), a = lash ? .27 : .36, X = t => [s * (sx + t), sy, sz];
    body.add(cone(X(-.05), X(b.arm[0]), (lash ? .33 : .42) * W, a * .86 * W), span(X(-.05), X(b.arm[0]), .46 * W), { k: .22 * W, color: coat, skin })
      .add(egg(X(b.arm[0] * .45), [b.arm[0] * .42, a * 1.12 * W, a * 1.14 * W]), near(X(b.arm[0] * .45), [b.arm[0] * .5, a * 1.2 * W, a * 1.2 * W]), { k: .12 * W, color: coat, skin })
      .add(cone(X(b.arm[0]), X(b.arm[0] + b.arm[1]), a * .84 * W, a * .88 * W), span(X(b.arm[0]), X(b.arm[0] + b.arm[1]), a * W), { k: .08 * W, color: coat, skin })
      .add(egg(X(b.arm[0] + b.arm[1] * .52), [b.arm[1] * .42, a * 1.22 * W, a * 1.18 * W]), near(X(b.arm[0] + b.arm[1] * .52), [b.arm[1] * .5, a * 1.3 * W, a * 1.3 * W]), { k: .14 * W, color: coat, skin });
    for (let i = 0; i < 3; i++) { const p = X(b.arm[0] * (.95 + i * .16)), q = X(b.arm[0] * (1.2 + i * .16)); p[2] -= a * .62 * W; q[2] -= a * 1.32 * W; p[1] -= i * .05 * W; body.add(cone(p, q, .16 * W, .02 * W), span(p, q, .18 * W), { k: .1 * W, color: coat, skin }); } // elbow fur
  }
  body.bump = (x, y, z) => furred(x, y, z, .055 * W * lerp(1, .3, smooth(sx * .95, sx * 1.25, Math.abs(x))), bf).d; // (his arms are clipped short, for the ink)

  // Hands: a leather glove with the fingers cut off, three fingers and a thumb.
  const hands = piece('hands', S.fur, .115 * F), gloves = piece('gloves', S.leather, .11 * F), claws = piece('claws', S.gloss, .07 * F, .5);
  const glove = torch ? rgb('#8a5a2e') : mix(DARK, C.vest, .5);
  for (const s of [-1, 1]) {
    const S2 = s > 0 ? 'L' : 'R', hold = on('grip' + S2), palm = on('hand' + S2), X = (t, y, z) => [s * (wrist + t * F), sy + y * F, sz + z * F];
    gloves.add(box(X(.3, 0, 0), [.36 * F, .44 * F, .27 * F], .2 * F), near(X(.3, 0, 0), .5 * F), { color: glove, skin: palm })
      .add(cone(X(torch ? -.75 : -.35, 0, 0), X(.05, 0, 0), (torch ? .56 : .42) * F * (lash ? .85 : 1), .34 * F), span(X(torch ? -.8 : -.4, 0, 0), X(.05, 0, 0), .62 * F), { k: .1 * F, color: torch ? mix(glove, C.hot, .25) : glove, skin: armSkin(s) });
    for (let i = -1; i <= 1; i++) {
      const p = X(.58, i * .29, .02), m = X(.86, i * .31, .05), q = X(1.12, i * .32, .1);
      gloves.add(cone(p, X(.78, i * .3, .04), .165 * F, .165 * F), span(p, X(.78, i * .3, .04), .2 * F), { k: .05 * F, color: glove, skin: hold });
      hands.add(cone(m, q, .15 * F, .13 * F), span(m, q, .18 * F), { color: C.dark, skin: hold });
      const c = X(1.42, i * .33, .24); claws.add(cone(q, c, .085 * F, .015 * F), span(q, c, .1 * F), { color: DARK, skin: hold });
    }
    const t0 = X(.18, .36, .12), t1 = X(.5, .66, .3), t2 = X(.7, .72, .42);
    gloves.add(cone(t0, X(.4, .58, .25), .17 * F, .16 * F), span(t0, t1, .2 * F), { k: .08 * F, color: glove, skin: palm }); hands.add(cone(t1, t2, .15 * F, .13 * F), span(t1, t2, .18 * F), { color: C.dark, skin: palm });
    const c = X(.92, .72, .6); claws.add(cone(t2, c, .085 * F, .015 * F), span(t2, c, .1 * F), { color: DARK, skin: palm });
  }

  // ---- what he wears
  const jeans = piece('jeans', S.leather, .1 * W * (lash ? .8 : 1)), jc = C.jeans, T = lash ? .4 : .43, waistY = b.waist * .28;
  jeans.add(egg([0, -.02 * b.waist, 0], [G * (lash ? 1.02 : .98), b.waist * .72, G * (lash ? .92 : .95)]), near([0, 0, 0], [G * 1.1, b.waist, G * 1.1]), { color: jc, skin: trunkSkin });
  for (const s of [-1, 1]) { const X = (y, z = 0) => [s * b.hips * (1 + .06 * (-y / b.leg[0])), y, z], hip = X(-.1), k = [s * b.hips, knee, 0], a = [s * b.hips, ankle + .5 * L, 0]; // (they end inside the boots' shafts)
    jeans.add(cone(hip, k, T * G * (lash ? .92 : 1), T * .76 * G), span(hip, k, T * G * 1.05), { k: .2 * G, color: jc, skin: legSkin(s) }).add(cone(k, a, T * .76 * G, T * .6 * G), span(k, a, T * .8 * G), { k: .06 * G, color: jc, skin: legSkin(s) })
      .add(ball([s * b.hips, knee, .12 * G], T * .74 * G), near([s * b.hips, knee, .12 * G], T * .8 * G), { k: .08 * G, color: tint(C.jeans, 1.35), skin: legSkin(s) }); }
  jeans.bump = (x, y, z) => .03 * G * (Math.sin((y * 9 + Math.sin(x * 5 / G) * 1.4 + z * 3) / G) * smooth(.35 * b.leg[0], 0, Math.min(Math.abs(y - knee), Math.abs(y - ankle - .35 * L), Math.abs(y + .35 * G))));
  jeans.cut(half([0, waistY, 0], [0, -1, -.12]), .02 * W); jeans.cuts.at(-1).f = (f => (x, y, z) => -f(x, y, z))(half([0, waistY, 0], [0, 1, .12]));
  const beltAt = (x, z) => waistY - .02 - .12 * z, hipsEgg = egg([0, -.02 * b.waist, 0], [G * (lash ? 1.02 : .98), b.waist * .72, G * (lash ? .92 : .95)]), girth = (x, y, z) => Math.min(trunk(x, y, z), hipsEgg(x, y, z));
  const belt = piece('belt', S.leather, .075 * W);
  belt.add(both(grown(girth, .085 * W), (x, y, z) => Math.abs(y - beltAt(x, z)) - .13 * W), [[-G * 1.3, waistY - .4 * W, -G * 1.3], [G * 1.3, waistY + .4 * W, G * 1.4]], { color: tint(C.boot, .8), skin: trunkSkin });
  const bootR = Math.max(.42 * L, T * .7 * G), boots = piece('boots', S.leather, .15 * L), soles = piece('soles', S.cloth, .13 * L);
  for (const s of [-1, 1]) { const X = (y, z) => [s * b.hips, ankle + y * L, z * L], skin = (x, y, z, add) => { const k = smooth(ankle + .02 * L, ankle + .3 * L, y), S = s > 0 ? 'L' : 'R'; add('foot' + S, 1 - k); add('shin' + S, k); };
    boots.add(cone(X(.72, -.02), X(.02, -.02), bootR, Math.max(.36 * L, T * .64 * G)), span(X(.72, 0), X(0, 0), bootR * 1.1), { color: C.boot, skin })
      .add(egg(X(-.12, .42), [.37 * L, .3 * L, .68 * L]), near(X(-.12, .42), [.42 * L, .35 * L, .75 * L]), { k: .16 * L, color: C.boot, skin })
      .add(ring(X(.74, -.02), bootR * .96, .085 * L), near(X(.74, 0), bootR * 1.3), { k: .02 * L, color: tint(C.boot, 1.7), skin });
    for (const [y, z] of [[.36, .0], [.02, .12]]) boots.add(ring(X(y, z), (y > .2 ? .45 : .43) * L, .075 * L, [y > .2 ? 0 : .5, 0, 0], (y > .2 ? .45 : .56) * L, .1 * L), near(X(y, z), .7 * L), { k: .03 * L, color: tint(C.boot, .55), skin });
    boots.cut(half(X(-.3, 0), [0, 1, 0]), .02 * L); boots.cuts.at(-1).f = (f => (x, y, z) => Math.abs(x - s * b.hips) < .6 * L ? f(x, y, z) : 1e3)(half(X(-.3, 0), [0, 1, 0]));
    soles.add(box(X(-.36, .4), [.36 * L, .1 * L, .68 * L], .09 * L), near(X(-.36, .4), [.4 * L, .15 * L, .75 * L]), { color: RUBBER, skin }).add(box(X(-.33, -.16), [.3 * L, .16 * L, .2 * L], .06 * L), near(X(-.33, -.16), .35 * L), { color: RUBBER, skin }); }

  // The cut: the gang's leather, thick and black, hanging open. Its edges are laced over with a thong in the gang's colour,
  // two straps are buckled over each shoulder, and the patch is on the back of it (that, and all that is fine about it, is
  // drawn: see utuInk.ts).
  const open = brute ? .5 : lash ? .34 : .4, hem = lash ? b.waist * .62 : b.waist * (brute ? .6 : .5), vest = piece('vest', S.leather, .092 * W), THICK = .075 * W;
  const gap = y => W * (open + .3 * smooth(Y.chest, Y.neck, y) + (brute ? .34 * smooth(Y.chest, hem, y) : lash ? .06 * smooth(Y.chest, hem, y) : .22 * smooth(Y.chest, hem, y)));
  vest.add(both(grown(trunk, THICK), (x, y, z) => hem - y + .1 * Math.max(0, z), (x, y) => y - (Y.neck - .1 * b.neck)), [[-G * 1.2, hem - .3, -G * 1.2], [G * 1.2, Y.neck + .3, G * 1.3]], { color: C.vest, skin: trunkSkin });
  vest.cut((x, y, z) => z < 0 ? 1 : Math.abs(x) - gap(y), .08 * W);
  const hole = s => cone([s * sx * .98, sy - .04 * W, sz], [s * (sx + W), sy, sz], (lash ? .4 : .47) * W, .6 * W);
  for (const s of [-1, 1]) vest.cut(hole(s), .03 * W);
  const trim = piece('trim', S.steel, .05 * W * (lash ? .9 : 1), .5);
  const onTrunk = (x, y, back = false, off = .06 * W) => { let z = back ? -G * 1.4 : G * 1.5; for (let i = 0; i < 60; i++) { const d = trunk(x, y, z) - off; if (Math.abs(d) < 1e-3) break; z += (back ? 1 : -1) * Math.max(.004, d * .8); if (z * (back ? -1 : 1) < 0) return 0; } return z; };
  // The lacing: a thong wound over the edge, down both fronts and round both armholes.
  const lacing = piece('lacing', S.leather, .05 * W, 1.5), stitch = (p, q, skin) => lacing.add(cone(p, q, .046 * W, .046 * W), span(p, q, .06 * W), { color: GANG, skin });
  if (!torch) for (const s of [-1, 1]) for (let i = 0, n = brute ? 8 : 9; i < n; i++) {
    const y = lerp(hem + .12 * W, Y.neck - .3 * b.neck, i / (n - 1)), a = gap(y) + .12 * W, c = gap(y - .05 * W) - .02 * W, p = [s * a, y + .05 * W, onTrunk(s * a, y, false, THICK + .01 * W)], q = [s * c, y - .05 * W, onTrunk(s * c, y, false, .03 * W)];
    if (p[2] > .15 * W && q[2] > .15 * W) stitch(p, q, trunkSkin);
  }
  // Ball chain down both fronts of the other one, where he is not laced.
  if (torch) for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const y = lerp(hem + .1 * W, Y.neck - .3 * b.neck, i / 11), x = s * (gap(y) + .03 * W), c = [x, y, onTrunk(x, y, false, THICK * .9)]; if (c[2] > .15 * W) trim.add(ball(c, .058 * W), near(c, .075 * W), { color: STEEL, skin: trunkSkin }); }
  // Two short straps over the top of each shoulder of the stocky one, in the gang's colour, each with a chrome buckle at the
  // front.
  const strap = piece('straps', S.leather, .07 * W, 1.4), over = grown(trunk, THICK + .026 * W);
  if (torch) for (const s of [-1, 1]) for (const [k, x0] of [[0, .5], [1, .78]]) {
    const x = s * x0 * sx, w = .07 * W, y0 = sy + (k ? .12 : .24) * W;
    strap.add(both(over, X => Math.abs(X - x) - w, (_x, y) => y0 - y), [[x - w * 1.5, y0 - .1 * W, -W * 1.2], [x + w * 1.5, Y.neck + .4 * W, W * 1.2]], { color: tint(GANG, .72), skin: trunkSkin });
    const y = y0 + .03 * W, c = [x, y, onTrunk(x, y, false, THICK + .07 * W)]; if (c[2] > .1 * W) trim.add(box(c, [w * 1.25, .07 * W, .025 * W], .02 * W, [-.45, 0, 0]), near(c, .16 * W), { color: STEEL, skin: trunkSkin });
  }
  // His buckle: a plate as wide as a hand. The big one's says who he is.
  { let z = G * 1.5; while (girth(0, beltAt(0, z), z) > .1 * W && z > 0) z -= .01; const y = beltAt(0, z), plate = piece('buckle', S.chrome, .036 * W, .6), at = (x, v, d = 0) => [x * W, y + v * W, z + d * W];
    if (brute) {
      plate.add(box(at(0, 0), [.46 * W, .235 * W, .05 * W], .05 * W), near(at(0, 0), [.5 * W, .27 * W, .1 * W]), { color: tint(STEEL, .34), skin: trunkSkin });
      const bar = (x, v, a, c) => plate.add(box(at(x, v, .055), [a * W, c * W, .035 * W], .018 * W), near(at(x, v, .055), [a * W + .03 * W, c * W + .03 * W, .07 * W]), { color: STEEL, skin: trunkSkin });
      for (const x of [-.27, .27]) { bar(x - .075, .015, .032, .15); bar(x + .075, .015, .032, .15); bar(x, -.12, .1, .035); } bar(0, .13, .125, .035); bar(0, -.01, .034, .145); // U T U
      bar(0, .222, .47, .022); bar(0, -.222, .47, .022); bar(-.45, 0, .022, .235); bar(.45, 0, .022, .235);
    } else if (lash) {
      // (an open frame with two bars, and nothing behind it)
      for (const [x, v, a, c] of [[0, .17, .3, .035], [0, -.17, .3, .035], [-.27, 0, .035, .19], [.27, 0, .035, .19], [-.09, 0, .026, .17], [.09, 0, .026, .17]]) plate.add(box(at(x, v, .02), [a * W, c * W, .04 * W], .02 * W), near(at(x, v, .02), [a * W + .03 * W, c * W + .03 * W, .08 * W]), { color: STEEL, skin: trunkSkin });
    } else {
      // (a koala's head, nose and all)
      plate.add(drum(at(0, 0), .19 * W, .05 * W, .03 * W, [Math.PI / 2 - .1, 0, 0]), near(at(0, 0), .26 * W), { color: STEEL, skin: trunkSkin });
      for (const k of [-1, 1]) plate.add(drum(at(k * .2, .12), .095 * W, .04 * W, .025 * W, [Math.PI / 2 - .1, 0, 0]), near(at(k * .2, .12), .15 * W), { k: .02 * W, color: STEEL, skin: trunkSkin }).add(ball(at(k * .08, .05, .05), .03 * W), near(at(k * .08, .05, .05), .05 * W), { color: DARK, skin: trunkSkin });
      plate.add(egg(at(0, -.03, .06), [.045 * W, .075 * W, .03 * W]), near(at(0, -.03, .06), .1 * W), { color: DARK, skin: trunkSkin });
    } }

  if (torch) {
    // A dented lid with flames up it and goggles on the brow; a bandanna at the throat.
    const lid = piece('lid', S.gloss, .085 * R), shell = egg(H(0, .16, -.08), HS(1.12, 1.0, 1.1));
    const paint = (x, y, z) => { const a = Math.atan2(x, z - Z.head), v = (y - Y.head) / R, up = .5 + .34 * Math.abs(Math.sin(a * 2.5)) ** .8 + .1 * Math.sin(a * 7 + 1) + (z < Z.head ? -.15 : 0); return mix(mix(C.hot2, C.hot, smooth(-.06, .06, v - up * .7)), mix(DARK, C.hot, .08), smooth(-.05, .05, v - up)); };
    lid.add(both(shell, (x, y, z) => (.42 * R + Y.head) - y + (z - Z.head - .9 * R) * .42), near(H(0, .2, -.08), 1.2 * R), { color: paint, skin: hs });
    lid.add(both(ring(H(0, .02, -.08), 1.13 * R, .06 * R, [-.4, 0, 0], 1.1 * R), () => -1), near(H(0, .05, -.08), 1.25 * R), { k: .03 * R, color: mix(DARK, C.hot, .1), skin: hs });
    const strap = piece('goggles', S.leather, .085 * R), rims = piece('rims', S.chrome, .05 * R, .5), glass = piece('glass', S.gloss, .075 * R);
    strap.add(both(grown(shell, .05 * R), (x, y, z) => Math.abs(y - Y.head - .5 * R - .1 * (z - Z.head)) - .1 * R, (x, y, z) => z - Z.head - .72 * R), near(H(0, .5, -.08), 1.3 * R), { color: rgb('#4a2c1a'), skin: hs });
    for (const s of [-1, 1]) { const c = H(s * .34, .6, .98), r = [Math.PI / 2 - .5, s * .26, 0]; rims.add(ring(c, .27 * R, .075 * R, r), near(c, .36 * R), { color: STEEL, skin: hs }); glass.add(egg(c, HS(.25, .07, .25), r), near(c, .3 * R), { color: rgb('#ffcf4a'), skin: hs }); }
    // A plaited band round each upper arm.
    const plait = piece('armband', S.leather, .055 * W, 1.6); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, e = (i + 1.5) / 16 * Math.PI * 2, t = sx + .52 * b.arm[0], r = .435 * W, q = (w, k) => [s * (t + k * .05 * W), sy + Math.cos(w) * r, sz + Math.sin(w) * r]; for (const k of [-1, 1]) plait.add(cone(q(a, k), q(e, -k), .036 * W, .036 * W), span(q(a, k), q(e, -k), .05 * W), { color: k > 0 ? tint(C.vest, 1.5) : tint(C.vest, .8), skin: armSkin(s) }); }
    const scarf = piece('scarf', S.cloth, .075 * W), sc = (x, y, z) => mix(C.hot, C.hot2, noise(x * 9, y * 9, z * 9) > .62 ? .8 : 0);
    scarf.add(ring([0, Y.neck + .02, Z.neck + .02], .66 * W, .15 * W, [.16, 0, 0], .62 * W, .19 * W), near([0, Y.neck, Z.neck], [W, .5 * W, W]), { color: sc, skin: neckSkin }).add(cone([0, Y.neck - .1 * W, .66 * W], [0, Y.neck - .85 * W, .92 * W], .26 * W, .05 * W), near([0, Y.neck - .5 * W, .8 * W], [.4 * W, .7 * W, .4 * W]), { k: .1 * W, color: sc, skin: trunkSkin });
  }
  if (lash) {
    // A crest of red spikes, a spiked collar and shoulders to match, and one eye under a patch.
    const crest = piece('crest', S.cloth, .06 * R), cc = (x, y, z) => mix(tint(C.hot, .55), C.hot2, smooth(.8, 1.75, Math.hypot(y - Y.head, z - Z.head + .1 * R) / R));
    for (let i = 0; i < 8; i++) { const a = .86 + i * .31, r0 = .74, r1 = 1.78 - Math.abs(i - 2.5) * .11, p = H(0, .03 + Math.sin(a) * r0 * .95, -.04 + Math.cos(a) * r0), q = H(0, .03 + Math.sin(a + .12) * r1, -.06 + Math.cos(a + .2) * r1); crest.add(cone(p, q, .2 * R, .025 * R), span(p, q, .22 * R), { k: .1 * R, color: cc, skin: i < 5 ? on('hair') : (x, y, z, add) => { add('hair', .35); add('headVol', .65); } }); }
    crest.bump = (x, y, z) => .02 * R * Math.sin(Math.atan2(y - Y.head, z - Z.head) * 46);
    // A net singlet under the cut (the net is drawn), and three straps that keep the cut from coming off him.
    const singlet = piece('singlet', S.skin, .09 * W); singlet.add(both(grown(trunk, .03 * W), (x, y, z) => .1 * b.waist - y, (x, y) => y - (Y.neck - .62 * b.neck + .9 * W * Math.max(0, Math.abs(x) / W - .2)), (x, y, z) => -.2 * W - z), [[-G * 1.2, 0, -.3 * W], [G * 1.2, Y.neck + .1, G * 1.2]], { color: mix(C.light, C.fur, .3), skin: trunkSkin });
    const across = piece('across', S.leather, .055 * W, 1.2); for (let i = 0; i < 3; i++) { const y = lerp(hem + .32 * W, Y.chest + .18 * b.neck, i / 2); across.add(both(grown(trunk, THICK + .03 * W), (x, Yy) => Math.abs(Yy - y) - .055 * W, (x, Yy, z) => -z, x => Math.abs(x) - gap(y) - .2 * W), [[-W, y - .1 * W, 0], [W, y + .1 * W, G * 1.4]], { color: tint(C.vest, 1.3), skin: trunkSkin }); const c = [.09 * W, y, onTrunk(.09 * W, y, false, THICK + .05 * W)]; trim.add(less(box(c, [.095 * W, .085 * W, .028 * W], .02 * W), box(c, [.05 * W, .04 * W, .1 * W])), near(c, .14 * W), { color: STEEL, skin: trunkSkin }); }
    const straps = piece('collar', S.leather, .08 * W), spikes = piece('spikes', S.chrome, .055 * W, .5);
    straps.add(ring([0, Y.neck + .04, Z.neck], .56 * W, .07 * W, [.14, 0, 0], .54 * W, .15 * W), near([0, Y.neck, Z.neck], [.8 * W, .4 * W, .8 * W]), { color: DARK, skin: neckSkin });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, y = Y.neck + .04 - Math.sin(a) * .07 * W, p = [Math.cos(a) * .6 * W, y, Z.neck + Math.sin(a) * .58 * W], q = [Math.cos(a) * .92 * W, y + .03, Z.neck + Math.sin(a) * .9 * W]; spikes.add(cone(p, q, .075 * W, .01 * W), span(p, q, .09 * W), { color: STEEL, skin: neckSkin }); }
    for (const s of [-1, 1]) { const c = [s * (sx + .12 * W), sy + .06 * W, sz], skin = armSkin(s), pad = (x, y, z, add) => { add('chestVol', .45); add(s > 0 ? 'armL' : 'armR', .55); };
      straps.add(less(egg(c, [.52 * W, .46 * W, .5 * W], [0, 0, s * -.35]), (x, y, z) => y - (sy - .02 * W)), near(c, .6 * W), { color: DARK, skin: pad });
      for (let i = 0; i < 6; i++) { const u = (i % 3 - 1) * .7, v = i < 3 ? .35 : .95, n = [s * Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)], p = c.map((k, j) => k + n[j] * .42 * W), q = c.map((k, j) => k + n[j] * .84 * W); spikes.add(cone(p, q, .085 * W, .01 * W), span(p, q, .1 * W), { color: STEEL, skin: pad }); }
      straps.add(ring([s * (elbow + .62 * b.arm[1]), sy, sz], .33 * W, .05 * W, [0, 0, Math.PI / 2], .33 * W, .26 * W), near([s * (elbow + .62 * b.arm[1]), sy, sz], [.4 * W, .5 * W, .5 * W]), { color: DARK, skin }); }
    const patch = piece('patch', S.leather, .07 * R, .6), hide = rgb('#4a1420'), stitched = (x, y) => { const u = (x / R - .42), v = (y - Y.head) / R - .17; return Math.abs(Math.abs(u) - Math.abs(v)) < .03 && Math.hypot(u, v) < .17 ? IVORY : hide; };
    patch.add(egg(H(.43, .16, .85), HS(.29, .27, .1), [-.05, .42, 0]), near(H(.43, .16, .85), .34 * R), { color: stitched, skin: hs }).add(both(grown(egg(H(0, .03, -.04), HS(1, .9, .93)), .1 * R), (x, y, z) => Math.abs(y - Y.head - .22 * R + .36 * (x - .42 * R)) - .055 * R), near(H(0, .3, 0), 1.35 * R), { k: .02 * R, color: hide, skin: hs });
    const hoops = piece('hoops', S.chrome, .034 * R, .5); for (let i = 0; i < 3; i++) { const c = H(-1.62 + i * .06, .6 - i * .21, -.02); hoops.add(ring(c, .11 * R, .026 * R, [Math.PI / 2, 0, .4]), near(c, .16 * R), { color: GOLD, skin: on('earR') }); }
  }
  if (brute) {
    // A rag in the gang's green tied over his head, a ring through his nose, a beard in two plaits, half a tyre on each shoulder.
    const rag = piece('rag', S.cloth, .07 * R), spots = (x, y, z) => { const u = x / R * 3.1, v = (y - Y.head) / R * 3.1, w = (z - Z.head) / R * 3.1, r = Math.hypot(u - Math.round(u), v - Math.round(v), w - Math.round(w)); return r < .24 ? IVORY : mix(RAG, tint(RAG, .5), noise(x * 2, y * 5, z * 2)); };
    rag.add(both(egg(H(0, .06, -.05), HS(1.09, 1.0, 1.05)), (x, y, z) => (.46 * R + Y.head) - y + (z - Z.head - .85 * R) * .34), near(H(0, .1, -.05), 1.15 * R), { color: spots, skin: hs });
    rag.add(both(ring(H(0, .13, -.05), 1.08 * R, .08 * R, [-.32, 0, 0], 1.05 * R, .11 * R), () => -1), near(H(0, .15, -.05), 1.2 * R), { k: .05 * R, color: spots, skin: hs });
    rag.add(ball(H(0, -.18, -1.02), .16 * R), near(H(0, -.18, -1.02), .2 * R), { k: .05 * R, color: RAG, skin: hs }); for (const s of [-1, 1]) { const p = H(s * .06, -.2, -1.06), q = H(s * .34, -.72, -1.34); rag.add(cone(p, q, .1 * R, .16 * R), span(p, q, .2 * R), { k: .05 * R, color: spots, skin: hs }); }
    rag.bump = (x, y, z) => .018 * R * Math.sin((x * .8 + y * 3 + z * 2) / R * 7);
    const beard = piece('beard', S.hair, .066 * R), bc = (x, y, z) => mix(tint(C.hot2, .5), tint(C.hot2, 1.35), noise(x / R * 9, y / R * 2.4, z / R * 9)), bs = (x, y, z, add) => { const v = (y - Y.head) / R, k = smooth(-1.05, -1.35, v), j = smooth(-.62, -.82, v); add('jaw', 1 - j); add('hair', j * (1 - k)); add('hair2', j * k); };
    beard.add(egg(H(0, -.88, .64), HS(.62, .44, .38)), near(H(0, -.88, .64), .7 * R), { color: bc, skin: bs });
    for (const s of [-1, 1]) { beard.add(cone(H(s * .5, -.5, .52), H(s * .3, -.95, .66), .17 * R, .2 * R), near(H(s * .4, -.7, .6), .5 * R), { k: .14 * R, color: bc, skin: bs }); for (let i = 0; i < 4; i++) { const c = H(s * (.25 + .03 * i), -1.2 - i * .23, .74 - .02 * i); beard.add(egg(c, HS(.22 - i * .014, .17, .2 - i * .014)), near(c, .25 * R), { k: .035 * R, color: bc, skin: bs }); } const p = H(s * .35, -2.02, .68), q = H(s * .38, -2.36, .64); beard.add(cone(p, q, .15 * R, .03 * R), span(p, q, .17 * R), { k: .04 * R, color: bc, skin: bs }); }
    beard.bump = (x, y, z) => .03 * R * (noise(x / R * 11, y / R * 3, z / R * 11) - .5);
    const rings = piece('rings', S.chrome, .044 * R, .5); rings.add(ring(H(0, -.36, 1.13), .14 * R, .036 * R, [Math.PI / 2 - .25, 0, 0]), near(H(0, -.36, 1.13), .22 * R), { color: GOLD, skin: hs }); for (const s of [-1, 1]) rings.add(ring(H(s * .345, -1.98, .68), .165 * R, .05 * R, [.1, 0, 0]), near(H(s * .345, -1.98, .68), .28 * R), { color: GOLD, skin: on('hair2') });
    // Shoulders of thick leather on the cut, bound at the rim with the gang's thong, with five blunt studs on each; and dark
    // glasses pushed up on the rag, for later.
    const pads = piece('pads', S.leather, .085 * W), studs = piece('studs', S.chrome, .06 * W, .8);
    for (const s of [-1, 1]) { const c = [s * (sx + .1 * W), sy + .03 * W, sz], skin = (x, y, z, add) => { add('chestVol', .5); add(s > 0 ? 'armL' : 'armR', .5); }, lean = s * .34, low = (x, y) => c[1] - .1 * W - y - (x - c[0]) * s * .34;
      pads.add(both(egg(c, [.66 * W, .52 * W, .64 * W], [0, 0, -lean]), low), near(c, .8 * W), { color: tint(C.vest, 1.5), skin });
      pads.add(ring([c[0] - s * .03 * W, c[1] - .09 * W, c[2]], .66 * W, .052 * W, [0, 0, -lean], .64 * W, .052 * W), near(c, .85 * W), { color: GANG, skin });
      for (const [u, v] of [[0, .12], [-.62, .62], [.62, .62], [0, .82], [0, 1.4]]) { const n = [s * Math.sin(v) * Math.cos(u), Math.cos(v) * .82, Math.sin(v) * Math.sin(u) * .98], p = c.map((k, j) => k + n[j] * .56 * W), q = c.map((k, j) => k + n[j] * .98 * W); studs.add(cone(p, q, .135 * W, .03 * W), span(p, q, .16 * W), { color: STEEL, skin }); } }
    const shades = piece('shades', S.gloss, .05 * R, .8), sr = piece('shade rims', S.chrome, .04 * R, 1);
    for (const s of [-1, 1]) { const c = H(s * .36, .74, .84), r = [-.62, s * .42, s * -.1]; shades.add(egg(c, HS(.33, .2, .07), r), near(c, .4 * R), { color: rgb('#120f16'), skin: hs }); const h0 = H(s * .66, .74, .68), h1 = H(s * 1.06, .56, .1); sr.add(cone(h0, h1, .045 * R, .03 * R), span(h0, h1, .06 * R), { color: STEEL, skin: hs }); }
    sr.add(cone(H(-.12, .76, .93), H(.12, .76, .93), .04 * R, .04 * R), near(H(0, .76, .93), .2 * R), { color: STEEL, skin: hs });
    const chain = piece('chain', S.chrome, .045 * W, .5); for (let i = 0; i < 15; i++) { const a = -1.25 + i / 14 * 2.5, x = Math.sin(a) * .74 * W, y = Y.neck - .15 * b.neck - Math.cos(a) * .52 * W, z = onTrunk(x, y) + .03 * W; chain.add(ring([x, y, z], .085 * W, .028 * W, i % 2 ? [Math.PI / 2, 0, a] : [.5, 0, a + 1.57], .085 * W), near([x, y, z], .14 * W), { color: STEEL, skin: trunkSkin }); }
    const lock = [0, Y.neck - .15 * b.neck - .72 * W, onTrunk(0, Y.neck - .15 * b.neck - .7 * W) + .06 * W]; trim.add(box(lock, [.15 * W, .13 * W, .06 * W], .035 * W), near(lock, .2 * W), { color: GOLD, skin: trunkSkin });
    const cuffs = piece('bracers', S.leather, .085 * W); for (const s of [-1, 1]) { const x = elbow + .74 * b.arm[1]; cuffs.add(ring([s * x, sy, sz], .46 * W, .06 * W, [0, 0, Math.PI / 2], .46 * W, .34 * W), near([s * x, sy, sz], [.5 * W, .6 * W, .6 * W]), { color: C.boot, skin: armSkin(s) }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = [s * x, sy + Math.sin(a) * .52 * W, sz + Math.cos(a) * .52 * W]; trim.add(ball(c, .06 * W), near(c, .08 * W), { color: STEEL, skin: armSkin(s) }); } }
  }
  return { pieces, R, name };
}

/** Mesh every piece finely, drop what is buried in another, colour, shade and weigh every point; then let go of the
 * points that change nothing, by one tolerance for the whole body, until he fits his budget. */
function build(b) {
  const { pieces, R } = koala(b), index = new Map(KOALA_BONES.map((n, i) => [n, i])), live = pieces.filter(p => p.shapes.length);
  const within = (p, x, y, z) => x > p.box[0][0] - .5 && x < p.box[1][0] + .5 && y > p.box[0][1] - .5 && y < p.box[1][1] + .5 && z > p.box[0][2] - .5 && z < p.box[1][2] + .5;
  const all = (x, y, z, skip) => { let d = 1e9; for (const p of live) if (p !== skip && within(p, x, y, z)) d = Math.min(d, p.d(x, y, z)); return d; };
  // (what is buried is dropped only where what buries it moves with it: a neck stays whole inside a head that turns)
  const PART = { head: 'head', nose: 'head', rag: 'head', lid: 'head', goggles: 'head', rims: 'head', glass: 'head', patch: 'head', crest: 'head',
    body: 'trunk', vest: 'trunk', jeans: 'trunk', belt: 'trunk', trim: 'trunk', collar: 'trunk', spikes: 'trunk', pads: 'trunk', bracers: 'trunk', scarf: 'trunk', chain: 'trunk', studs: 'trunk', straps: 'trunk', lacing: 'trunk', buckle: 'trunk', armband: 'trunk', singlet: 'trunk', across: 'trunk', shades: 'head', 'shade rims': 'head', boots: 'trunk', soles: 'trunk', gloves: 'hand', hands: 'hand', claws: 'hand' };
  const under = (x, y, z, skip) => { let d = 1e9; const part = PART[skip.name]; if (part) for (const p of live) if (p !== skip && PART[p.name] === part && within(p, x, y, z)) d = Math.min(d, p.d(x, y, z)); return d; };
  const parts = live.map(p => {
    const m = mesh(p), n = m.P.length / 3, map = new Int32Array(n).fill(-1), deep = new Uint8Array(n);
    const pos = [], nor = [], col = [], joints = [], weights = [], idx = [], felt = [];
    for (let i = 0; i < n; i++) deep[i] = under(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2], p) < -(p.name === 'body' ? .08 : .045) * R ? 1 : 0;
    for (let t = 0; t < m.T.length; t += 3) {
      const tri = [m.T[t], m.T[t + 1], m.T[t + 2]];
      if (tri.every(i => deep[i])) continue;
      for (const i of tri) {
        if (map[i] < 0) {
          map[i] = pos.length / 3;
          const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2], nx = m.N[i * 3], ny = m.N[i * 3 + 1], nz = m.N[i * 3 + 2];
          pos.push(x, y, z); nor.push(nx, ny, nz);
          // Colour and bones: each shape's say falls off with its distance.
          let c = [0, 0, 0], cw = 0; const bones = new Map(), g = p.h / GRAIN;
          const ds = p.shapes.map(s => s.f(x, y, z)), dm = Math.min(...ds);
          p.shapes.forEach((s, j) => {
            const w = Math.exp(-(ds[j] - dm) / (g * .5)), v = Math.exp(-(ds[j] - dm) / (g * 1.6));
            if (w > .01) { const q = typeof s.color === 'function' ? s.color(x, y, z) : s.color; c = c.map((a, k) => a + q[k] * w); cw += w; }
            if (v > .02) s.skin(x, y, z, (name, k) => { if (k > 1e-3) bones.set(name, (bones.get(name) ?? 0) + k * v); });
          });
          c = c.map(a => a / cw);
          for (const q of p.cuts) if (q.color && Math.abs(q.f(x, y, z)) < g * .7) c = q.color;
          // Shade: how much open air there is over it.
          let shut = 0; for (const [reach, k] of [[.06, .34], [.16, .36], [.4, .3]]) { const t2 = reach * R, d = all(x + nx * t2, y + ny * t2, z + nz * t2, null); shut += k * clamp((t2 - d) / t2, 0, 1); }
          const light = lerp(1, .34, clamp(shut, 0, 1)) * lerp(.86, 1.06, clamp(.5 + ny * .5, 0, 1));
          c = c.map(a => clamp(a * light, 0, 1)); col.push(...c, p.surface);
          // What the eye would miss: a change of colour counts like a small step in the surface.
          const seen = Math.sqrt(.3 * c[0] + .5 * c[1] + .2 * c[2]) * .085 * R; felt.push(x + nx * seen, y + ny * seen, z + nz * seen);
          const top = [...bones].sort((a, q) => q[1] - a[1]).slice(0, 4), sum = top.reduce((a, q) => a + q[1], 0);
          for (let k = 0; k < 4; k++) { joints.push(top[k] ? index.get(top[k][0]) : 0); weights.push(top[k] ? top[k][1] / sum : 0); }
        }
        idx.push(map[i]);
      }
    }
    const at = Float32Array.from(felt); return { p, pos, nor, col, joints, weights, idx: Uint32Array.from(idx), at, scale: MeshoptSimplifier.getScale(at, 3) };
  });
  const thin = e => parts.map(q => MeshoptSimplifier.simplify(q.idx, q.at, 3, 0, Math.min(1, e * q.p.keep / q.scale))[0]), count = l => l.reduce((a, q) => a + q.length / 3, 0);
  let lo = 0, hi = .2 * R, best = null; for (let i = 0; i < 16; i++) { const e = (lo + hi) / 2, l = thin(e); if (count(l) > AIM) lo = e; else { hi = e; best = l; } }
  if (!best || count(best) > MAX_TRIANGLES) throw new Error(`${b.name} does not fit in ${MAX_TRIANGLES} triangles`);
  const out = { pos: [], nor: [], col: [], joints: [], weights: [], idx: [] };
  parts.forEach((q, j) => { const map = new Map(); for (const i of best[j]) { if (!map.has(i)) { map.set(i, out.pos.length / 3); for (const [k, w] of [['pos', 3], ['nor', 3], ['col', 4], ['joints', 4], ['weights', 4]]) for (let a = 0; a < w; a++) out[k].push(q[k][i * w + a]); } out.idx.push(map.get(i)); } });
  console.log(b.name, 'triangles', out.idx.length / 3, 'of', count(parts.map(q => q.idx)), 'points', out.pos.length / 3, 'tolerance', (hi * 1000).toFixed(1) + ' mm |', parts.map((q, j) => `${q.p.name} ${best[j].length / 3}`).join(', '));
  return out;
}

/** One skinned mesh and its skeleton, as a plain glTF binary. */
function glb(b, m) {
  const k = new UtuKoala(b), bones = k.skeletonBones, chunks = [], views = [], accessors = []; let size = 0;
  const push = (array, target) => { const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - bytes.length % 4) % 4; views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...(target ? { target } : {}) }); chunks.push(bytes, Buffer.alloc(pad)); size += bytes.length + pad; return views.length - 1; };
  const accessor = (array, componentType, type, count, extra = {}, target = 34962) => { accessors.push({ bufferView: push(array, target), componentType, type, count, ...extra }); return accessors.length - 1; };
  const n = m.pos.length / 3, lo = [0, 1, 2].map(a => { let v = 1e9; for (let i = a; i < m.pos.length; i += 3) v = Math.min(v, m.pos[i]); return v; }), hi = [0, 1, 2].map(a => { let v = -1e9; for (let i = a; i < m.pos.length; i += 3) v = Math.max(v, m.pos[i]); return v; });
  const normal = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) normal[i * 4 + a] = Math.round(clamp(m.nor[i * 3 + a], -1, 1) * 127);
  views.length = 0;
  const attributes = { POSITION: accessor(Float32Array.from(m.pos), 5126, 'VEC3', n, { min: lo, max: hi }), NORMAL: 0, COLOR_0: 0, JOINTS_0: 0, WEIGHTS_0: 0 };
  attributes.NORMAL = accessor(normal, 5120, 'VEC3', n, { normalized: true }); views.at(-1).byteStride = 4;
  attributes.COLOR_0 = accessor(Uint16Array.from(m.col, c => Math.round(clamp(c, 0, 1) * 65535)), 5123, 'VEC4', n, { normalized: true });
  attributes.JOINTS_0 = accessor(Uint8Array.from(m.joints), 5121, 'VEC4', n);
  const wt = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { let left = 255; for (let a = 3; a > 0; a--) { wt[i * 4 + a] = Math.round(m.weights[i * 4 + a] * 255); left -= wt[i * 4 + a]; } wt[i * 4] = Math.max(0, left); }
  attributes.WEIGHTS_0 = accessor(wt, 5121, 'VEC4', n, { normalized: true });
  const indices = accessor(n > 65535 ? Uint32Array.from(m.idx) : Uint16Array.from(m.idx), n > 65535 ? 5125 : 5123, 'SCALAR', m.idx.length, {}, 34963);
  const inverse = accessor(Float32Array.from(k.bindInverses().flatMap(i => i.elements)), 5126, 'MAT4', bones.length, {}, null);
  const json = { asset: { version: '2.0', generator: 'tools/utu-boys/sculpt.mjs' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0, bones.length] }],
    nodes: [...bones.map(bone => ({ name: bone.name, translation: bone.position.toArray(), rotation: bone.quaternion.toArray(), ...(bone.children.length ? { children: bone.children.map(c => bones.indexOf(c)) } : {}) })), { name: b.name, mesh: 0, skin: 0 }],
    meshes: [{ name: b.name, primitives: [{ attributes, indices, material: 0 }] }], materials: [{ name: 'Utu paint', pbrMetallicRoughness: { roughnessFactor: .8, metallicFactor: 0 } }],
    skins: [{ joints: bones.map((_, i) => i), inverseBindMatrices: inverse, skeleton: 0 }], bufferViews: views, accessors, buffers: [{ byteLength: size }] };
  const text = Buffer.from(JSON.stringify(json)), head = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]), body = Buffer.concat(chunks), out = Buffer.alloc(12 + 8 + 8);
  out.write('glTF', 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(28 + head.length + body.length, 8); out.writeUInt32LE(head.length, 12); out.write('JSON', 16); out.writeUInt32LE(body.length, 20); out.write('BIN\0', 24);
  return Buffer.concat([out.subarray(0, 20), head, out.subarray(20), body]);
}

mkdirSync(OUT, { recursive: true });
const wanted = process.argv.slice(2).map(a => a.toLowerCase());
for (const b of [TORCH, LASH, BRUTE]) {
  if (wanted.length && !wanted.includes(b.name.toLowerCase())) continue;
  const file = OUT + b.name.toLowerCase() + '.glb', data = glb(b, build(b));
  writeFileSync(file, data);
  console.log('  ->', file, (data.length / 1024).toFixed(0) + ' KB');
}
await server.close();
