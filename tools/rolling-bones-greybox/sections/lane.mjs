// 2. Chase A: the lane (128 to 524). Verb: read the light. Dead straight and polished: a bowling lane, and he is the pin that would not fall.
// Every question lies in front of him in light, the bowler stands in the middle of the picture, and the ball puts the lamps out as it comes.
import { PAL, laneArrows, LENS, chevrons, hop, hopBars, gapMarks, lip, loc } from '../bones.mjs';
import { pipe, pipeEnds, boxLine, rubble, gateZone } from '../parts.mjs';
import { Body, smooth, lerp, shade, hash } from '../kit.mjs';
import { P, Q, mirrored } from '../poses.mjs';
import { mark, cast, strike } from '../storm.mjs';
import { LANE, THROW, BALL } from './pin.mjs';
import { STONE, PALE, way, pinShape, boards, stacks, kerbLamps, PIN_R } from './lane-parts.mjs';
const PIPE = [408, 478], FOUL = [487.6, 497.4], H = 7.5, DECK = 14.2;
/** How much of the round gutters is there: they run out level at both ends of the pin deck and before the pipe. */
const gutters = s => Math.min(1, Math.max(0, s < 300 ? smooth((s - 128) / 14) * (1 - smooth((s - 246) / 10)) : smooth((s - 330) / 10) * (1 - smooth((s - 358) / 12))));
const trough = (s, u) => { const x = (Math.abs(u) - LANE.flat) / LANE.gutter; return x <= 0 || x >= 1 ? 0 : -LANE.deep * gutters(s) * Math.sin(Math.PI * x) ** 1.4; };
const half = s => s < 300 ? lerp(LANE.kerb, DECK, smooth((s - 256) / 20)) : s < 350 ? lerp(DECK, LANE.kerb, smooth((s - 318) / 26)) : lerp(LANE.kerb, 11.9, smooth((s - 390) / 10));
const X = [1, 0, 0], Z = [0, 0, 1];
export const lane = {
  key: 'lane', name: 'The lane',
  layout({ plan, relief }) { plan.go(524 - plan.length); relief.to(FOUL[0], -9, trough); relief.to(FOUL[1], 0); relief.drop(2.2); relief.to(524, -.4); },
  build(ctx) {
    const { c, shots, light, releases, paceKeys, guide } = ctx, G = { color: PAL.bone, depth: 12, rims: [0, 0] };
    c.ground('Lane', 128, 392, { ...G, edge: s => [-half(s), half(s)], cols: 21, ds: 4, front: false }); c.ground('Lane before the pipe', 392, PIPE[0], { ...G, edge: s => [-half(s), half(s)], cols: 5, front: false });
    for (const e of [-1, 1]) c.wall('Kerb', 128, 400, { u: s => e * half(s), side: e, h: 1.3, thick: 1.4, color: PAL.slate, ds: 8 });
    boards(c, 'Boards', 128, 404, s => s > 252 && s < 330 || s > 388 ? half(s) : LANE.flat + .2, { skip: s => Math.abs(s - 397) < 3 });
    pipe(c, 'The gutter ball', ...PIPE, { color: PAL.bone }); pipeEnds(c, 'The gutter ball', ...PIPE, { lead: 8, tail: 6, color: PAL.bone });
    c.ground('Foul line', PIPE[1], FOUL[0], { ...G, w: 23.8, front: false }); c.ground('Beyond the line', FOUL[1], 524, { ...G, edge: s => { const w = lerp(11.9, 6, smooth((s - 500) / 18)); return [-w, w]; } }); c.bound(128, 524, {}); // (in one piece, over the foul line too)
    boards(c, 'Boards beyond', 498, 523, s => lerp(11.9, 6, smooth((s - 500) / 18)) - .1);
    for (let s = 144; s < 400; s += 24) kerbLamps(c, s, half(s) + .7);
    laneArrows(c, 'Lane arrows', 152, { step: 2, back: 2.2, size: 1.5, color: '#c9ae7e' }); // (paint, not a sign: yellow is kept for 'this way')

    // Rings. One in the middle; two, and the way is between them; a big one, and the answer is a side. The gutters are the coward's way round, and each is stopped up once.
    mark(ctx, 178, 0, 3.4, { shows: 'finish', seconds: 1.1, lean: [44, 20] }); rubble(c, 'Stone in the gutter', 196, 10.3, [4.5, 2, 3], { color: PAL.slateDark });
    chevrons(c, 'Out of the gutter', [184, 189], 9.4, { side: -1, size: 1.8 }); chevrons(c, 'Out of the gutter', [204, 212], -9.4, { side: 1, size: 1.8 });
    for (const e of [-1, 1]) mark(ctx, 210, e * 7.1, 5.1, e < 0 ? {} : { flash: 0 }); rubble(c, 'Stone in the gutter', 228, -9.4, [6.2, 2, 3], { color: PAL.slateDark });
    mark(ctx, 242, 2, 4.6, { shows: 'english', seconds: 1.1, lean: [-46, 20] }); for (const s of [241, 245, 249, 253]) c.crate(s, 10.2, { nm: `Brave line: box at ${s - 60} m` });
    cast(ctx, 'english', mirrored(P.English), [40, 60 - 242 + 188, c.y(242) - 55, 350], { rack: 3, color: PALE, scale: 1.35 });

    // Behind the ten a sill: hold the gap, and let go. After it the road is empty for two seconds: look.
    ten(ctx); hop(c, 'Sill of the deck', 322.5, -13.9, 13.9, { h: .7, d: 1, color: PAL.slate, n: 10 }); for (const s of [291, 294, 297, 300]) c.crate(s, 8.1, { nm: `Between the pins: box at ${s - 60} m` });

    // Up a wall for the ring on the floor, down again for the ring on the wall. The boxes hang where the orange line leads.
    mark(ctx, 432, 0, 4); mark(ctx, 460, -7.2, 3, { shows: 'nobody', seconds: 1, y: (s, u) => c.y(s) + 4.5 - Math.sqrt(Math.max(0, 4.5 ** 2 - Math.max(0, Math.min(4.5, Math.abs(u) - 5)) ** 2)) });
    boxLine(ctx, 'The gutter ball', 412, 1, { aside: 2, boxes: [[33.4, 7.4], [36.4, 7.3], [39.4, 6.8], [38.4, 12.5], [42, 12.6]], pop: true, bot: true, stay: 60 });
    gapMarks(c, 'The foul line', FOUL[0], -9.5, 9.5); for (const s of [512, 515, 518]) c.crate(s, 0, { nm: `Behind the foul line: box at ${s - 60} m` });
    cast(ctx, 'astride', P.Astride, [0, 60 - 507 + 126, c.y(507) - 30, 0], { rack: 3, face: [24, 0, 0], color: PALE }); strike(ctx, 507, [-62, c.y(507) + 10, 60 - 507 + 190], { shows: 'astride', seconds: 1.1, quake: .2, high: 260, nm: 'Shows the bowler: astride the lane' });

    // What stands in the gorge on both sides.
    stacks(c, 'Rocks in the gorge', [[92, -31, -9, 7], [128, 40, -13, 8], [166, -46, -6, 9], [206, 34, -12, 7], [262, -34, -10, 7], [300, 50, -7, 10], [352, -40, -12, 8], [398, 38, -9, 7], [446, -36, -7, 8], [486, 42, -11, 8]]);

    releases[0] = { from: THROW.from, at: THROW.at, thrown: { hand: c.p(...THROW.hand), seconds: THROW.seconds }, quake: .9, radius: BALL, look: { color: STONE, band: '#e9dfc8', face: 'holes' } };
    // It starts slowly, so that one fall in the first rings can be ridden out; it gathers way on the boards and is close when it takes the ten.
    paceKeys.push({ s: 41, pace: 23 }, { s: 75, pace: 22.6 }, { s: 112, pace: 24.3 }, { s: 160, pace: 26 }, { s: 190, pace: 27.4 }, { s: 215, pace: 31 }, { s: 250, pace: 30.2 }, { s: 275, pace: 27.2 }, { s: 330, pace: 27.8 }, { s: 360, pace: 29.2 }, { s: 385, pace: 32 }, { s: 420, pace: 34 }, { s: 450, pace: 31.5 }, { s: 522, pace: 30 });
    light.push({ s: 508, fogColor: '#1d2040', fogNear: 110, fogFar: 440, distant: 0 });
    shots.push({ s: 128, distance: 38, height: 6.5, fov: 54, lead: 2, lift: 6 }, { s: 150, distance: 59, height: 11, fov: 39.5, lead: 5, lift: 8.4 }, { s: 322, distance: 59, height: 11, fov: 39.5, lead: 5, lift: 8.4 }, { s: 342, distance: 45, height: 6.8, fov: 57, lead: 3, lift: 11 }, { s: 366, distance: 45, height: 6.8, fov: 57, lead: 3, lift: 11 }, { s: 383, distance: 57, height: 11.4, fov: 41, lead: 7, lift: 4 }, { s: 446, distance: 57, height: 11, fov: 40, lead: 6, lift: 5 }, { s: 474, distance: 46, height: 9, fov: 48, lead: 5, lift: 3.6 }, { s: 494, distance: 36, height: 6, fov: 51, lead: 2, lift: 4 }, { s: 507, ...LENS.gate, height: 4.8, fov: 54, lift: 6 }, { s: 517, ...LENS.gate, height: 4.8, fov: 54, lift: 5.4 });
    guide([[128, 0], [150, 0], [160, 4.8], [184, 4.8], [198, 0], [214, 0], [228, -4.8], [250, -4.8], [266, -2.7], [322, -2.7], [372, -2], [388, -2], [404, 0], [420, 6], [440, 6.2], [456, 2.6], [470, 2.2], [486, 3], [505, 3], [524, 0]], { step: 8, skip: s => s > 316 && s < 372 || Math.abs(s - 396) < 5 || Math.abs(s - 493) < 7 });
  },
};

/** The ten: four gaps between them, choose one early and hold it. Then the ball comes, behind him, while he has nothing to do but look. */
function ten(ctx) {
  const { c } = ctx, y = (s, u = 0) => c.y(s, u) - .03, foot = (s, u, up = 0) => loc(c, s, u, y(s, u) + up), R = H * PIN_R, at = s => gateZone(c, s + 7.5, 46, 40, 2); // (the ball's middle has come to station s)
  const one = (nm, s, u, cue, o = {}) => { const b = new Body(nm, { color: PAL.ivory }), up = o.up ?? 0; pinShape(b, foot(s, u, up), H, { colour: shade(PAL.ivory, (hash('ten', s, u) - .5) * .08), turn: s + u }); if (o.lean) b.turn(o.lean, Z, foot(s, u + (o.edge ?? 0), up)); c.put(b.emit({ solid: !o.air, cue: { by: 'boulder', quake: 0, dust: 0, ...cue } })); if (!o.air) c.note('block', `${nm}`, s - R, s + R, u - R, u + R, { h: H }); };
  // The head pin goes up like a cork and comes down far ahead of him, across the lane, beside one that has lain there for ever.
  one('Head pin', 282, 0, { quake: .5, dust: 5, seconds: .3, ease: 'linear', to: { move: way(c, 282, [-.4, 30, 14]), turn: -200, axis: X, pivot: foot(282, 0, 3) }, gone: true });
  fallen(ctx, at(274.3));
  // The next two hang left and right over the lane when the light comes, and go down past it.
  for (const e of [-1, 1]) { const k = `Pin ${e < 0 ? 'left' : 'right'} of it`, up = way(c, 293, [e * 14, 19, 16]), turn = -e * 230, s1 = 317, u1 = e * 26; one(k, 293, e * 5.4, { quake: .15, seconds: .95, ease: 'launch', to: { move: up, turn, axis: [.6, 0, .8 * e], pivot: foot(293, e * 5.4, 3) }, gone: true });
    const b = new Body(`${k}, falling`, { color: PAL.ivory }); pinShape(b, loc(c, s1, u1, y(293) - 46), H, { turn: 1 }); const a = foot(293, e * 5.4), z = loc(c, s1, u1, y(293) - 46); c.put(b.emit({ solid: false, cue: { by: 'boulder', zone: at(286.9), delay: .95, seconds: 1.5, ease: 'fall', hidden: true, quake: 0, dust: 0, from: { move: [0, 1, 2].map(i => Math.round((a[i] + up[i] - z[i]) * 100) / 100), turn: turn + 720 * -e, axis: [.6, 0, .8 * e], pivot: [z[0], z[1] + 3, z[2]] } } })); }
  one('Middle pin', 304, 0, { quake: .3, dust: 3, seconds: 1.1, ease: 'launch', to: { move: way(c, 304, [-4, 27, 12]), turn: -330, axis: [1, 0, .3], pivot: foot(304, 0, 3) }, gone: true });
  for (const e of [-1, 1]) { one(`Outer pin ${e < 0 ? 'left' : 'right'}`, 304, e * 10.8, { zone: at(291 + e), seconds: .85, ease: 'fall', quake: .15, dust: 1, to: { turn: -e * 77, axis: Z, pivot: foot(304, e * (10.8 + .5)) } });
    one(`Back pin ${e < 0 ? 'left' : 'right'}`, 315, e * 5.4, { burst: 44, quake: .3, dust: 3 }); }
  one('Pin in the pipe', 446, -.9, { burst: 40, quake: .3, dust: 3 }); // the one that nobody has ever hit: come down from the wall on the right side of it
  { const b = new Body('Stands of the outermost pins', { color: PAL.slate }); for (const e of [-1, 1]) { const [x, , z] = loc(c, 315, e * 17.4, 0); b.drum([x, y(315) - 30, z], 2.6, 1.7, 30.2, 8, PAL.slate); } c.put(b.emit({ solid: false })); }
  one('Outermost pin left', 315, -17.4, { zone: at(309), delay: .15, seconds: 1.9, ease: 'fall', to: { move: way(c, 315, [-9, -44, 3]), turn: 150, axis: Z, pivot: foot(315, -18.4, .2) }, gone: true }, { up: .2 });
  // The tenth takes its time: over to one side, back to the other, and then it makes up its mind.
  const T = [315, 17.4], far = foot(315, 18.3, .2); one('Tenth pin', ...T, { zone: at(300), seconds: .4, ease: 'slide', to: { turn: -8, axis: Z, pivot: far }, gone: true }, { up: .2 });
  one('Tenth pin, thinking', ...T, { zone: at(300), delay: .4, seconds: .55, ease: 'slide', hidden: true, from: { turn: -17, axis: Z, pivot: foot(315, 17.4, .2) }, to: { turn: -150, axis: Z, pivot: far, move: way(c, 315, [10, -44, 3]) }, lasts: .16, back: 2, leaves: 'fall', gone: true }, { up: .2, lean: 9, edge: -.9, air: true });
  cast(ctx, 'strike', Q.Clown, [47, 60 - 360 + 132, c.y(360) - 24, 351], { near: true, rack: 3, color: PALE }); strike(ctx, 360, loc(c, 285, 0, c.y(285)), { shows: 'strike', seconds: 1.15, quake: .4, high: 200, thunder: 1, nm: 'Shows the bowler: strike' });
}

/** The way is shut: an old pin lies on the left half, sunk in the boards, and the head pin comes down beside it, head to head. The only hole is on the right, and there the ring burns. */
function fallen(ctx, zone) {
  const { c } = ctx, S = 396, M = S + 1.15, A = -11.9, B = 2.7, tilt = 7.9 * Math.PI / 180, y0 = c.y(M), cos = Math.cos(tilt), sin = Math.sin(tilt), low = -.335 - .3 * H * sin; // height of the middle of its foot over the road
  const pinAt = (b, e, from) => pinShape(b, loc(c, M, from, y0 + low), H, { to: [e * cos, sin, 0], colour: e > 0 ? PAL.boneDark : PAL.ivory, band: e > 0 ? '#54304a' : undefined, turn: 0 });
  // (what stops him, inside the round shape: only upright faces do. Blocks as high and as deep as fit into the pin there.)
  const core = (b, e, from) => { for (let i = 0; i < 8; i++) { const t = .06 + i * .117, m = t + .058, r = (m < .2 ? .13 : m < .3 ? lerp(.13, .158, (m - .2) / .1) : m < .42 ? lerp(.158, .143, (m - .3) / .12) : m < .67 ? lerp(.143, .063, (m - .42) / .25) : m < .845 ? lerp(.063, .083, (m - .67) / .175) : lerp(.083, .06, (m - .845) / .1)) * H, k = low + m * H * sin, h = k + r * .72; if (h > .12) b.box(loc(c, M, from + e * m * H * cos, y0 + h / 2 - .2), [.117 * H * cos, h + .4, r * 1.2], 0, e > 0 ? PAL.boneDark : PAL.ivory); } };
  { const b = new Body('Old fallen pin', { color: PAL.boneDark }), k = new Body('Old fallen pin: core', { color: PAL.boneDark }); pinAt(b, 1, A); core(k, 1, A); c.put(b.emit({ solid: false, cue: { by: 'boulder', burst: 20, quake: .1, dust: 1 } }), k.emit({ solid: true, cue: { by: 'boulder', burst: 12, quake: 0, dust: 0 } })); }
  { const b = new Body('Head pin, coming down', { color: PAL.ivory }), k = new Body('Head pin, coming down: core', { color: PAL.ivory }); pinAt(b, -1, B); core(k, -1, B);
    const from = { move: way(c, S, [-1, 30, -101]), turn: 520, axis: [1, 0, 0], pivot: loc(c, M, -1, y0 + .4) }, cue = { by: 'boulder', zone, delay: .3, seconds: 1.2, ease: 'linear', hidden: true, from, burst: 20 }; c.put(b.emit({ solid: false, cue: { ...cue, quake: .55, dust: 5 } }), k.emit({ solid: true, castShadow: false, cue: { ...cue, delay: 1.42, seconds: .08, from: { move: [0, -3, 0] }, quake: 0, dust: 0 } })); }
  (c.jumps ??= []).push({ s: S, u0: A, u1: B, h: .85, d: 2.3 }); c.note('hop', `Fallen pin ${S}`, S, S + 2.3, A, B, { h: .85, m: [S - 22, S - 15, S - 8], mu: (A + B) / 2 }); hopBars(c, 'Fallen pin', S, A, B, { at: [22, 15, 8] }); lip(c, 'Fallen pin: red edge', S - .15, A, B, PAL.warn, .5);
  mark(ctx, S, 7.3, 4.3);
}
