// 01 Landfall: a walk, a step, a jump. The first gap can be walked, the second hopped, the third is the first real one.
import { rect } from '../kit.mjs'; import { terrace, sweep, toe } from '../shorekit.mjs';
const CLIFF = ['#bcc5ce', '#939ca4', '#6a727a'], ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export default S => {
  const H = 1.6, TOP = S.next.h, sh = S.sheet.bind(S);
  // the cliff that closes the left end of the beach
  S.floor('West cliff', [[-19, -7], [-9.4, -7], [-8.2, -3], [-8.6, 1.4], [-10.4, 2.6], [-19, 2.4]], { h: 8.4, bottom: -1, pal: CLIFF, edgeGrinding: false }); S.floor('West cliff foot', [[-12, 1.6], [-8.4, 1], [-7.2, 1.9], [-8.4, 3.1], [-12, 3.4]], { h: .5, bottom: -1.6, pal: CLIFF, edgeGrinding: false }); S.hold('west end', [-7.9, -5], [-7.9, 1.7], 0, 40);
  terrace(S, 'Landing beach', -10, 15.4, H);
  // f 15.4: the runnel, a groove he walks through
  sweep(S, 'Runnel', 15.4, 20.2, f => H - .85 * ease((f - 15.4) / 1.9) * (1 - ease((f - 18.3) / 1.9)), 'sand', { step: .3 });
  sh('runnel water', rect(16.2, 19.4, -5, 1.72), H - .62, '#58a6cc', { castShadow: false }); sh('runnel water', [[17, 1.7], [18.6, 1.7], [19.4, 4.72], [16.2, 4.72]], (f, r) => r < 2 ? H - .62 : -1.24, '#58a6cc', { castShadow: false }); for (const [a, b, c, d] of [[17, 17.16, 16.35, 16], [18.44, 18.6, 19.6, 19.25]]) sh('runnel foam', [[a, 1.71], [b, 1.71], [c, 4.74], [d, 4.74]], (f, r) => (r < 2 ? H - .62 : -1.24) + .02, '#f4fbfb', { castShadow: false });
  terrace(S, 'First terrace', 20.2, 31, H); S.inlet('Slot', 31, 33.4);
  terrace(S, 'Second terrace', 33.4, 43, f => H + .2 * (f - 33.4) / 9.6); S.inlet('First gap', 43, 46.2); toe(S, 45.2, 46.2, 1.2, 'sand');
  terrace(S, 'Third terrace', 46.2, S.len, TOP);
  // prizes: spin practice in the open, one stack at the end
  S.crates([[24.6, 0, H], [25.8, 0, H], [25.2, 0, H + 1.152], [55, 0, TOP], [55, 0, TOP + 1.152]]); S.clock(-4.6, 0, H);
  S.fruitLine([5, 0, H], [13, 0, H], 3); S.fruit([[16.2, 0, H - .4], [17.8, 0, H - .85], [19.4, 0, H - .4]]); S.fruitArc([30.6, 0, H], [34.6, 0, H], 1.9, 3); S.fruitArc([42.4, 0, 1.8], [48, 0, TOP], 2.1, 4); 
};
export const start = [0, 0, 1.6];
export const run = B => { B.to(20.6, 0).double(22.6, 28.4, 0, 1.6).tap(31, 35.6, 0, 1.6, { soft: 2 }).tap(43, 48, 0, 2.4).to(52.4, 0).double(53.6, 59, 0, 2.4).to(61, 0); };
export const plays = {
  'main line': B => { B.place(...start); run(B); return 'ok'; },
  'walk the runnel both ways': B => { B.place(10, 0, 1.6); B.to(22, 0).to(12, 0).to(22, 0); return 'ok'; },
  'out of the slot by himself': B => { B.place(28, 0, 1.6); B.to(32.4, 0); if (B.h > .4) B.fail('did not drop'); B.leap(32.9, 35, 0, { stand: true, hold: 20, top: 1.6 }); return 'grabs ' + (B.grabs ?? 0); },
  'out of the first gap by the toe': B => { B.place(40, 0, 1.75); B.to(44.2, 0); B.leap(44.8, 45.7, 0, { stand: true, hold: 2, top: 1.2 }); B.leap(45.9, 47.4, 0, { stand: true, hold: 2, top: 2.4 }); return 'grabs ' + (B.grabs ?? 0); },
  '!cannot leave to the left': B => { B.place(-2, 0, 1.6); B.to(-12, 0, { most: 300 }); },
};
