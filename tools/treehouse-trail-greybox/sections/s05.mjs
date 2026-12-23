// 05 First Flight: the first hold strip, the first orange ramp, drawn from the side like a diagram of a jump. 14 m over the mouth of a river; a miss is knee-deep water with a step out.
import { rect } from '../kit.mjs'; import { sweep, terrace, porchLegs, farBank } from '../shorekit.mjs'; import { holdStrip } from '../scenery.mjs';
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const LIP = 50, FAR = 64, ROAD = 2.4, LAND = 1.2;
export default S => {
  const h0 = S.F.h;
  S.floor('Porch end', rect(0, 4, -5, 1.7), { h: h0, depth: .55, pal: 'deck', under: true }); S.floor('Under the porch end', rect(0, 4, -5, .9), { h: h0 - .5, bottom: -1, pal: ['#5a4632', '#4a3a2a', '#1d1712'], edgeGrinding: false }); porchLegs(S, 0, 4, h0);
  sweep(S, 'Slipway', 4, 13, f => h0 + (ROAD - h0) * ease((f - 4) / 9), 'deck', { step: .8 });
  terrace(S, 'Run-up', 13, LIP, ROAD); S.sheet('hold strip', rect(20, 20.8, -4.8, 1.65), ROAD + .03, '#fff1cc', { castShadow: false }); S.kicker('First kicker', LIP - 4, .25, { len: 4, rise: 1, w: 2.8, base: ROAD });
  S.inlet('River mouth', LIP, FAR, { bed: .1, water: .42 }); farBank(S, FAR, LAND);
  terrace(S, 'Long strand', FAR + 2.4, S.len, LAND);
  for (const f of [86, 91.5, 97]) S.crates([[f, 0, LAND], [f, 0, LAND + 1.152]]);
  S.fruitLine([24, 0, ROAD], [44, 0, ROAD], 5); S.fruitArc([LIP + .6, 0, ROAD + 1.2], [LIP + 23, 0, LAND], 3.6, 8);
};
export const board = true;
export const run = B => { B.mount({ keep: true }); B.launch(LIP, 0, { top: LAND, floor: 0 }); B.to(100, 0, { hold: { jumpHeld: true } }); };
export const plays = {
  'main line': B => { B.place(1, 0, 3); run(B); return `v ${B.lipSpeed.toFixed(1)} landed f${B.landed.toFixed(1)}`; },
  'from a standing start on the strip': B => { B.place(20, 0, ROAD).mount({ keep: true }); B.launch(LIP, 0, { top: LAND, floor: 0 }); return `v ${B.lipSpeed.toFixed(1)} landed f${B.landed.toFixed(1)}`; },
  'lets go at the foot of the ramp': B => { B.place(1, 0, 3).mount({ keep: true }); B.launch(LIP - 4, 0, { top: LAND, floor: 0 }); return `v ${B.lipSpeed.toFixed(1)} landed f${B.landed.toFixed(1)}`; },
  'rider falls in and rides on': B => { B.place(30, 0, ROAD).mount(); B.to(FAR + 3, 0, { most: 700 }); if (!B.ctx.p.freeSkate) B.fail('lost the board'); return 'ok'; },
  'wades on foot': B => { B.place(44, 0, ROAD); B.to(56, 0); B.to(61.8, 0); B.to(63.2, 0); B.leap(63.4, 65, 0, { stand: true, hold: 2, top: LAND }); return `grabs ${B.grabs ?? 0}`; },
};
