// 02 Tide Teeth: one crab alone, then four rocks in the surf, low, high, low, high. The gaps stay almost equal, only the arc changes.
import { rect } from '../kit.mjs'; import { terrace, tooth, toe, porchLegs } from '../shorekit.mjs';
export const TEETH = [[22.8, 26.6, 3.0, 1.5], [29.6, 32.8, 3.9, 1.9], [36.2, 40, 3.0, 1.5], [43.2, 46.6, 4.0, 2.0]]; // f0, f1, top, toe ledge
export default S => {
  const h0 = S.F.h, SHELF = 3, PORCH = S.next.h;
  terrace(S, 'Crab beach', 0, 20, h0); S.enemy('grunt', 13, 0, h0, { range: 3.4, speed: 2 });
  let at = 20; TEETH.forEach(([a, b, h, t], i) => { S.inlet('Tide ' + (i + 1), at, a); toe(S, a - 1, a, t); tooth(S, 'Tooth ' + (i + 1), a, b, h, [{ a: .3, b: .8 }, { a: .15, b: .55, out: 2.4 }, { a: .2, b: .66 }, { a: .35, b: .85, out: 2.5 }][i]); S.fruitArc([at - .5, 0, i ? TEETH[i - 1][2] : h0], [a + 1.6, 0, h], 1.9, 3); at = b; });
  S.inlet('Tide 5', at, 50.2); toe(S, 49.2, 50.2, 1.5); S.fruitArc([at - .5, 0, 4], [52.4, 0, SHELF], 1.7, 3);
  // rest shelf, then the boat shed's porch
  terrace(S, 'Rest shelf', 50.2, 62, SHELF); S.crates([[56, 0, SHELF], [57.2, 0, SHELF], [56, 0, SHELF + 1.152], [57.2, 0, SHELF + 1.152]]);
  S.floor('Porch ramp', rect(62, 65, -5, 1.7), { h: f => SHELF + (PORCH - SHELF) * (f - 62) / 3, bottom: -1, pal: 'deck' }); S.floor('Porch', rect(65, S.len, -5, 1.7), { h: PORCH, depth: .55, pal: 'deck', under: true }); S.floor('Under the porch', rect(65, S.len, -5, .9), { h: PORCH - .5, bottom: -1, pal: ['#5a4632', '#4a3a2a', '#1d1712'], edgeGrinding: false }); porchLegs(S, 65, S.len, PORCH);
  S.crates([[70, 0, PORCH], [71.2, 0, PORCH]]); S.checkpoint(80, 0, PORCH); S.fruit([[74, 0, PORCH], [77, 0, PORCH]]);
};
export const run = B => { B.to(4, 0).through(17.4);
  let at = 20; for (const [a, b, h] of TEETH) { B.tap(at, (a + b) / 2, 0, h, { hold: h > 3.5 ? 6 : 2 }); at = b; } B.tap(at, 52.6, 0, 3).to(53.6, 0).double(54.8, 59.6, 0, 3).to(68, 0).double(68.8, 73.4, 0, 3.4).to(77, 0).through(81.4); };
export const plays = {
  'main line': B => { B.place(1, 0, 2.4); run(B); return `grabs ${B.grabs ?? 0}`; },
  'every tooth from its toe': B => { let at = 20; const g = []; for (const [a, b, h, t] of [...TEETH, [50.2, 62, 3, 1.5]]) { B.place(at + .7, 0, 0); B.leap(a - 1.3, a - .5, 0, { stand: true, hold: 26, top: t }); B.leap(a - .2, a + 1.2, 0, { stand: true, hold: 26, top: h }); g.push(B.grabs ?? 0); at = b; } return 'grabs so far ' + g.join(' '); },
  'spin the crab': B => { B.place(5, 0, 2.4); B.through(18); return 'ok'; },
};
