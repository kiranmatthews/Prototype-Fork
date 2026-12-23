// 04 Shark Fins: run up the slope, leap off its edge, land low. The rocks have the shape of every ride to come, at walking pace.
import { rect } from '../kit.mjs'; import { terrace, sweep, tooth, porchLegs } from '../shorekit.mjs';
const fin = (S, nm, f0, f1, h0, h1) => sweep(S, nm, f0, f1, f => h0 + (h1 - h0) * Math.pow((f - f0) / (f1 - f0), 1.35), 'rock', { step: .5, front: 1.95 });
export default S => {
  const LOW = S.F.h, SHELF = LOW + 1.5, BACK = 2.7, TOP = S.next.h;
  terrace(S, 'Beach end', 0, 6, LOW, ['#e9cf98', '#b98d56', '#4c4034'], { beachSand: true });
  tooth(S, 'Grey shelf', 6, 13, SHELF, { a: .12, b: .9, out: 2.3 }); S.crates([[9.6, 0, SHELF], [9.6, 0, SHELF + 1.152]]);
  fin(S, 'Fin 1', 13, 17, SHELF, 4.1); S.inlet('Rock pool 1', 17, 20.2, { bed: .5, water: .8 });
  fin(S, 'Fin 2', 20.2, 25.8, BACK, 4.1); S.inlet('Rock pool 2', 25.8, 29.6, { bed: .5, water: .8 }); S.crates([[27.1, 0, .5], [28.3, 0, .5]]);
  tooth(S, 'Flat back', 29.6, 40, BACK, { a: .1, b: .93, out: 2.2 }); S.enemy('grunt', 35.4, 0, BACK, { range: 2.6, speed: 1.8 });
  fin(S, 'Fin 3', 40, 44, BACK, 3.8); S.inlet('Rock pool 3', 44, 48.3, { bed: .5, water: .8 });
  tooth(S, 'Summit', 48.3, 63, TOP, { a: .06, b: .95, out: 2.2 }); S.checkpoint(54, 0, TOP); S.crates([[59, 0, TOP], [60.2, 0, TOP], [59.6, 0, TOP + 1.152]]);
  S.floor('Lookout porch', rect(63, S.len, -5, 1.7), { h: TOP, depth: .55, pal: 'deck', under: true }); S.floor('Under the lookout porch', rect(63, S.len, -5, .9), { h: TOP - .5, bottom: -1, pal: ['#5a4632', '#4a3a2a', '#1d1712'], edgeGrinding: false }); porchLegs(S, 63, S.len, TOP);
  S.fruitArc([16.4, 0, 3.9], [22.4, 0, 2.9], 1.9, 3); S.fruitArc([25.2, 0, 3.9], [32, 0, BACK], 1.9, 3); S.fruitArc([43.4, 0, 3.7], [51, 0, TOP], 2, 4);
};
export const run = B => { if (B.ctx.p.freeSkate) B.stepOff().to(3, 0); B.tap(5.5, 7.4, 0, 3.1); B.through(11).to(13, 0).tap(17, 22, 0, 2.95).tap(25.8, 31.6, 0, 2.7).through(38.6).tap(44, 50.6, 0, 3, { hold: 12 }).through(56).to(57, 0).double(57.8, 62.6, 0, 3).to(68, 0); };
export const plays = {
  'main line': B => { B.place(1, 0, 1.6); run(B); return `grabs ${B.grabs ?? 0}`; },
  '!the board stops at the grey face': B => { B.place(1, 0, 1.6).mount(); B.to(10, 0, { most: 200 }); },
  'out of every pool forwards': B => { for (const [a, b, top] of [[17, 20.2, 2.8], [25.8, 29.6, 2.7], [44, 48.3, 3]]) { B.place(b - 1.6, 0, .5); B.leap(b - .3, b + 1.2, 0, { stand: true, hold: 26 }); if (B.h < top - .1) B.fail('still in the pool'); } return `grabs ${B.grabs ?? 0}`; },
};
