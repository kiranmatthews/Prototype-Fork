// A ravine cuts the flank. The sulphur miners' cable still spans it in three pieces: pop, pop, and one long breath over the lava. Whoever has no nerve for it, or no board,
// goes round the head of the ravine on the old road, past the place where the lava comes down.
import { beam, fence, ground, lights, organ, pillars, rock } from './basalt.mjs';
import { clamp, lerp, range, smooth } from '../kit.mjs';
import { cracks, painted, river, shine } from '../look.mjs';
import { ripples } from './brim.mjs';
export const title = 'The wires, or the road';
export function lay(line) {
  line.bend(115.2, -74, { rise: 4.5 }).go(2.8, { rise: -.3 }).mark('forecourt').go(26);
}

const STUB = 7;                                                         // metres of the old bridge that still stand: a run-up of 13 m for whoever starts again on the rib
const WIRES = [[STUB + .8, 25.4, .7], [29.6, 52.8, 2.4], [57, 115.2, 4.1]];    // from, to, metres over the edge he leaves; each is popped onto from the last
const POP = 2.6;                                                        // how far before the end of a wire he lets go of it best: earlier he falls short, later he runs off it
const YARD = 117.4, END = 144, TOP = 4.2;                               // the forecourt behind the ravine
const FALL = [53.4, 58];                                                // where the lava comes down through the ravine road, and he has to jump
/** The ravine road leaves the rib on the left, runs 12 m beside the wires and comes in again beside the forecourt: its edge over the ravine, its edge on the rock, and its height. */
const brink = s => s < 60 ? lerp(-6, -8.5, smooth((s - STUB) / 10)) : lerp(-8.5, -5.5, smooth((s - 107) / 10));
export const inside = s => s < 0 ? lerp(-6, -13, smooth((s + 12) / 12)) : s < 60 ? lerp(-13, -15.5, smooth(s / 15)) : s < YARD ? brink(s) - 7 : lerp(-12.5, -5.5, smooth((s - YARD) / 11));

export function draw(c) {
  const road = s => TOP * clamp((s - STUB) / (YARD - STUB), 0, 1), mid = (FALL[0] + FALL[1]) / 2, fire = road(mid);

  // --- the wires. Every end is held up from below: nothing stands beside his line or over it ---
  for (const [i, [a, b, y]] of WIRES.entries()) {
    c.rail(`Wire ${i + 1}`, range(a, b, 1.6).map(s => [s, 0, y]), i === 2 ? { wobble: .5 } : {});
    for (const s of i ? [a, b] : [b]) trestle(c, s, y);
  }
  c.draw('Light under the wires', body => { for (const [a, b, y] of WIRES) { const S = range(a, b, 1.6); for (let i = 1; i < S.length; i++) body.quad(...[[S[i - 1], -.3], [S[i], -.3], [S[i], -.12], [S[i - 1], -.12]].map(([s, down]) => c.p(s, 0, { y: y + down })), c.C.edge); } }, { ...shine(c.C.edge), doubleSided: true });
  c.draw('Arms that carry the posts', body => { for (const [, b, y] of WIRES.slice(0, 2)) for (const q of [b - POP, b]) body.box(c.p(q, 0, { y: y - .14 }), [3.2, .1, .1], c.yaw(q), '#6b6f98'); }, { castShadow: false });
  c.draw('Let go here', body => { for (const [, b, y] of WIRES.slice(0, 2)) for (const u of [-1.5, 1.5]) for (const [q, w] of [[b - POP, .16], [b, .1]]) body.box(c.p(q, u, { y: y + .7 }), [w, 1.5, w], c.yaw(q), c.C.edge); }, shine(c.C.edge)); // (beside the wire: his own body covers the end of it)
  c.fruit(range(66, 108, 6).map(s => [s, 0, WIRES[2][2] - c.h(s) + 1.2]), 'Along the long wire');

  // --- what is left of the bridge; its last arch goes before his eyes, as he comes round to it ---
  ground(c, 'Stub of the old bridge', 0, STUB, { left: inside, right: 4.5, y: 0, thick: 2.4, front: false }); // (and the first metres of the road round the ravine)
  const { s: _, ...arch } = painted([8, 1.6, 13], { side: c.C.crumble, marks: cracks(8, 13) });
  c.add('mesh', 'Old arch, falls into the ravine', STUB + 6.56, -.6, { y: -.8, yaw: c.yaw(STUB + 6.56), ...arch, solidSides: true, edgeGrinding: false,
    cue: c.cue(-25, { zone: { u: 3, w: 24, h: 30, lift: 2 }, delay: .6, shake: .6, to: { move: [0, -40, 0], turn: 14, axis: [1, 0, 0] }, seconds: 1.7, ease: 'fall', gone: true, quake: .35 }) });

  // --- the road round the head of the ravine ---
  ground(c, 'Road round the ravine', STUB - .1, FALL[0], { left: inside, right: brink, y: road, thick: 2, front: false, color: '#6a6f8c', groundSpeedLimit: 12 }); // (cinders: on a board it takes longer than the wires)
  ground(c, 'Road round the ravine, behind the fall', FALL[1], YARD, { left: inside, right: brink, y: road, thick: 2, color: '#6a6f8c', groundSpeedLimit: 12 });
  organ(c, 'Low rock at the fork', -26, 2, { u: inside, side: -1, foot: s => c.h(s) - 14, head: s => c.h(s) + 2.6, rough: .9 }); // whoever turns off here has the camera behind it: it must look over the rock
  organ(c, 'Head of the ravine', 2, END - 9, { u: inside, side: -1, foot: s => road(s) - 14, head: s => road(s) + lerp(3.5, 12, smooth((s - 2) / 10)), rough: 3, rows: 2 });
  organ(c, 'Rock under the ravine road', 1, YARD, { u: s => brink(s) - .1, side: -1, foot: s => road(s) - 24, head: s => road(s) - (Math.abs(s - mid) < 3.6 ? 5 : 2.2), rough: .3 });
  fence(c, 'Head of the ravine, unseen', -13, END - 9, { u: inside, side: -1, low: 6 });

  // --- the lava: down the rock, through the gap in the road, and on under the wires ---
  const curtain = (nm, corners, hex) => c.draw(nm, body => { for (let i = 1; i < corners.length; i++) body.quad(...[[corners[i - 1], -3.2], [corners[i], -3.2], [corners[i], 15], [corners[i - 1], 15]].map(([[s, u], up]) => c.p(mid + s, u, { y: fire + up })), hex); }, { ...shine(hex), doubleSided: true });
  curtain('Lava fall', [[-2.2, -15.7], [-1.5, -14.4], [0, -13.9], [1.5, -14.4], [2.2, -15.7]], c.C.lava);
  for (const bright of [[[-1.9, -15], [-1.6, -14.45]], [[-1.2, -14.2], [-.6, -14]], [[.2, -13.8], [1.2, -14.15]]]) curtain('Lava fall, hot', bright, c.C.hot);
  c.put(...river('Lava stream', [[0, -15, 2.8, 4.4], [0, -9, 3, 4.4], [0, -7.6, 7, 4], [0, -5.5, 15, 4.4], [0, 0, 17, 5], [1, 12, 19, 6], [2, 30, 23, 7]].map(([s, u, down, w]) => [...c.p(mid + s, u, { y: fire - down }), w])));
  for (const up of [-1.4, .4, 2.2]) c.pit('Lava fall, kills', mid - 1.9, mid + 1.9, { u: -14.7, w: 2, y: fire + up, seen: false });
  c.pit('Lava stream, kills', FALL[0], FALL[1], { u: -11, w: 9, y: fire - 2.8, seen: false });

  // --- the forecourt ---
  ground(c, 'Forecourt', YARD, END, { left: inside, right: 5.5, y: TOP, thick: 3, front: false });
  // Soft ash takes the speed off whoever comes from the wire on his board, as sand does; it is a walk from there to the sill, and he leans on that instead of crashing into it.
  for (const [a, b, brakes] of [...ripples(YARD + 2, 129), [129, 136, true]]) c.floor(brakes ? 'Ash before the tube' : 'Ash before the tube, blown thin', a, b, { w: 10.6, y: TOP + .03, thick: .5, color: '#6a6f8c', edgeGrinding: false, ...(brakes ? { groundSpeedLimit: 6 } : {}) });
  rock(c, 'Forecourt, the wall under its lip', [[YARD, -5.45], [YARD, 5.45], [YARD + 1, 5.45], [YARD + 1, -5.45]], TOP - 2.98, TOP - .02);
  organ(c, 'Kerb of the forecourt', YARD + .4, END - 8, { u: 5.6, side: 1, foot: TOP - 18, head: TOP + .55, rough: .45, wide: 2.2 });
  fence(c, 'Kerb of the forecourt, unseen', YARD, END - 7, { u: 5.5, side: 1 });
  lights(c, 'Lips of the ravine', [[STUB - .45, -6, 4.5, 0], [FALL[0] - .4, -15.5, -8.5, road], [FALL[1], -15.5, -8.5, road], [YARD, -5.5, 5.5, TOP]]);

  for (const [a, nm] of [[25, 'Ravine road, first row'], [83, 'Ravine road, second row']]) for (const s of range(a, a + 4.8, 1.6)) c.boxes(s, 'w', { u: -13.9, y: road(s), nm });
  c.boxes(65.4, 'l', { u: -14.4, y: road(65.4), nm: 'Behind the lava fall' });
  c.boxes(132.4, ['w.', 'ww'], { u: -3.6, along: true, nm: 'Beside the gate' }).checkpoint(126.4).lamp(126.4, { aside: -6 });
}

/** What carries the end of a wire: two legs and a crossbeam on a needle of rock, or at the forecourt a bracket on its wall. */
function trestle(c, s, y) {
  const P = (u, h, on = 0) => c.p(s + on, u, { y: h }), rocky = s < YARD - 5, yaw = c.yaw(s);
  if (rocky) pillars(c, 'Needle in the ravine', [[s - .9, -.9, -36, y - 4.4, 1.7], [s + .9, .7, -36, y - 3.7, 1.9]]);
  c.draw(rocky ? 'Trestle under the wire' : 'Bracket under the wire', body => {
    if (rocky) { for (const e of [-1, 1]) beam(body, P(e * 1.7, y - 4.6), P(e * .2, y - .3), .3, '#5b5f86'); beam(body, P(-1.05, y - 2.5), P(1.05, y - 2.5), .22, '#6b6f98'); }
    else for (const [h0, h1] of [[y - .5, y - .5], [y - .5, y - 2.6]]) beam(body, P(0, h0), P(0, h1, YARD - s + .2), .34, '#6b6f98');
    body.box(P(0, y - .32), [.9, .24, .5], yaw, '#8286b0');
  }, { castShadow: false });
}

/** On to a wire: Grind goes down in the air, anew each time, and is held until it has him. */
function* reach(r, what) { for (let n = 0; r.on !== 'rail'; n++) { if (n > 90 || r.on === 'air' && r.up < -3) r.fail(`missed ${what}, ${r.on} at ${r.s.toFixed(1)}`); yield* r.hold({ ...r.forward(r.s + 9, 0, { jump: false }), grind: true }); } r.run_.mark('catch rail'); }
/** He balances to station `to`, Jump held at the end of it, and lets go of it there. */
function* pop(r, to) { r.say(`pop at ${to}`); const at = to + r.run_.slip() * r.speed / 60; while (r.on === 'rail' && r.s < at) yield* r.hold({ x: clamp(-3.2 * r.p.balance - .18 * r.p.balanceVel, -.9, .9), y: 0, jump: r.s > to - .45 * r.speed }); yield* r.hold(); r.run_.mark('pop'); }
export const legs = [
  { name: 'The wires', from: -3.5, *go(r) {
    if (r.all) return yield* round(r);
    if (!r.board) yield* r.mount(); yield* r.run(STUB - .6); yield* reach(r, 'the first wire');
    yield* pop(r, WIRES[0][1] - POP); yield* reach(r, 'the second wire'); yield* pop(r, WIRES[1][1] - POP); yield* reach(r, 'the long wire');
    yield* r.grind(); yield* r.dismount(); yield* r.bank(126.4); // (on foot before the sill of the next scene)
  } },
];
/** Every box lies on the road: on foot, with a spin beside each half of a row. */
function* round(r) {
  const row = function* (at, u, boxes) { const want = r.boxes + boxes; for (const s of at) { yield* r.stop(s, { u, by: 14 }); if (s === at.at(-1)) yield* r.spin({ boxes: want - r.boxes, by: 3 }); else yield* r.spin({ seconds: .7 }); } };
  yield* r.bank(-3.5, { u: .3 }); yield* r.run(-7.5, { u: 2.5 }); yield* row([-3.5], 2.5, 3); yield* r.run(-9, { u: -1 }); yield* r.run(12, { u: s => s < 2 ? -8 : -11 }); yield* row([25.8, 29.2], -12.7, 4);
  yield* r.jump(FALL[0] - .5, { hold: 12, u: -11 }); yield* row([65.4], -13.2, 1); yield* row([83.8, 87.2], -12.7, 4);
  yield* r.run(122, { u: s => s < 116 ? -10 : -1.4, by: 12 }); yield* r.bank(126.4, { u: 1.2 }); yield* row([132.4], -2.4, 3);
}
