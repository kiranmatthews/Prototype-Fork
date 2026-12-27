import { smooth } from "../ripcord-river-greybox/kit.mjs";
import { C, BOX, sample } from './course.mjs';

// The first crossing teaches both halves in safety. Ride a rim around the drum, roll
// off its end onto the skin and let it throw you. The dry channel below rejoins it.
export function headwaters(c) {
  c.scene(0, '01  First echo');
  c.slab('Festival steps', -12, 62, 13, 0);
  c.object('clock', 'Take the left for a trial', 5.5, -3.2);
  c.stack(14, 0, 2, 'First stroke');
  c.stack(21, 0, 3, 'Second stroke');
  c.foe('grunt', 'Bowl the pins', 38, 0, { range: .65 });
  c.stack(45, 0, 2, 'Pins');
  c.stack(46.16, 0, 2, 'Pins');
  c.edge(62, 13);
  c.fruitAt('First ollie', 54, 73, 3.7, 0, s => 1 + 1.6 * Math.max(0, 1 - ((s - 65) / 5) ** 2));
  c.slab('First landing', 66.5, 97, 14, 0);
  c.arrow(85, 0, -.6);
  c.arrow(89, 0, -1.2);
  c.road('Dry catch under the first rim', 97, 123, 17,
    { color: C.teal, y: s => -2.4 * sample([[97, 0], [110, 1], [123, .55]], s) });
  // The teaching bar is within grind reach of a straight run. A rider
  // who misses the button rolls alongside it into the shallow channel.
  const rim = s => sample([[94, -1.22], [110, -4], [122, 0]], s);
  c.bar('First rim', 91, 124, .85, rim);
  c.fruitAt('Follow the rim', 94, 124, 5.8, rim, 1.9);
  c.drum('First skin', 130, -1.65, 6.7, 19);
  c.edge(97, 14, 0, false);
  c.slab('Listening terrace', 136, 204, 16, 0);
  c.fruitAt('The response', 132, 144, 3, 0, s => 1.1 + Math.max(0, 3.1 - .07 * (s - 138.5) ** 2));
  // The first optional line is visible from the air. Drift right on the
  // landing, cut across the pocket and turn back for the checkpoint.
  c.fruitAt('The side pocket', 142, 158, 4, s => sample(pocket, s));
  c.stack(152, 4.1, 2, 'Turn in on landing');
  c.stack(152 + BOX, 4.1, 3, 'Turn in on landing');
  c.check(163, 'Across the river');
  c.scene(163, '02  Call and response');
  c.foe('spiker', 'Spin from the side', 183, 0, { range: .55 });
  c.stack(190, 0, 2, 'First echo');
  c.stack(190 + BOX, 0, 2, 'First echo');
  c.edge(204, 16);
  c.fruitAt('Take the step', 196, 215, 4, 0, s => 1 + 1.7 * Math.max(0, 1 - ((s - 207) / 5) ** 2));
  c.slab('Root spur', 210, 237, 11, 0);
  c.arrow(221, 0);
  c.arrow(225, 0);
  c.bar('Call', 227, 257, .86);
  const grp = c.switchFor('Strike the rim');
  c.crate(235, 0, { nm: 'Strike', y: .86, kind: 'bang', grp });
  c.row(244, 0, 6, 'See the rim fill in', .86, { grp, outline: true });
  c.fruitAt('Over the channel', 231, 254, 5.8, 0, 1.9);
  c.drum('Answer', 263, -1.5, 6.75, 20);
  c.fruitAt('Onto the high bar', 266, 276, 3, 0, s => 1.1 + 3.5 - .07 * (s - 272) ** 2, 0);
  const curl = s => sample([[0, 0], [280, 0], [289, 3], [300, 0]], s);
  c.bar('Catch the answer', 270, 304, 2.45, curl);
  c.fruitAt('Return to the bank', 280, 303, 5.8, curl, 1.05, 2.45);
  c.slab('High landing', 294, 320, 15, 1.5);
  c.check(316, 'Rainwash', 1.5);
}

// The wet banks carry a board down the bends. The gaps in the broken causeway
// alternate from one side to the other. Only the inside of each gate is dry.
export const pocket = [[137, 0], [151, 4.1], [154, 4.1], [163, 0]];
export const shoal = [[474, 4], [508, -9.5], [518, -9.5], [537, 0]];
export const cuts = [[316, 0], [349, 2.5], [385, 4], [427, -4], [474, 4], [505, 0],
  [545, 0], [568, -3.5], [594, 3.5], [620, 0]];
export function rainwash(c) {
  c.scene(316, '03  Rainwash');
  const at = s => sample(cuts, s);
  // Follow the last bend all the way into the court. A full keyboard carve
  // needs room to straighten out on the left of the life crate. The right
  // bank carries the line to the bonus stone without a seam across the turn.
  const court = s => [
    sample([[487, -10], [502, -12.5], [521, -12.5], [534, -11.5]], s),
    sample([[487, 10], [504, 11.5]], s),
  ];
  const section = (a, b, wet = false) => {
    const narrower = s => [[385, -1], [427, 1], [474, -1]].reduce((w, [tooth, side]) => {
      w[side < 0 ? 0 : 1] -= side * 11 * smooth((15 - Math.abs(s - tooth)) / 11);
      return w;
    }, court(s));
    c.road(wet ? 'Moss chute' : 'The broken bank', a, b, 20, { edge: narrower, cols: 7,
      color: wet ? C.ice : C.stone, extra: wet ? { slip: true, iceGrip: .64, slipGravity: .65 } : {} });
  };
  section(320, 337); section(337, 371, true); section(371, 441); section(441, 460, true); section(460, 504);
  c.fruitAt('Find the first notch', 325, 380, 6, at);
  c.fruitAt('Cross the current', 392, 422, 6, at);
  c.fruitAt('Cut back', 434, 469, 6, at);
  for (const [i, s] of [385, 427, 474].entries()) {
    c.stack(s, at(s), i === 1 ? 3 : 2, 'Carve through the notch');
    c.object('wall', 'Broken gatepost', s, -Math.sign(at(s)) * 2.9, c.y(s) - 10,
      { s: [6.2, 15, 5], yaw: c.yaw(s), color: C.dark, tex: 'solid' });
  }
  c.road('Court of the vault', 504, 534, 23, { edge: court, cols: 7 });
  c.slab('End of the court', 534, 552, 23, -15);
  // At the bottom of the chute the road opens into a court. Stay straight for
  // the checkpoint, take the bonus on the right, or carve out left for the life.
  c.fruitAt('Outside the green pair', 483, 513, 5, s => sample(shoal, s));
  c.row(516, -6, 2, 'Guard the pocket', -15, { kind: 'nitro' });
  c.stack(516, -9.5, 2, 'Outside pocket');
  c.crate(516, -9.5, { nm: 'A long carve', lift: BOX * 2, kind: 'life' });
  c.stack(516 + BOX, -9.5, 3, 'Outside pocket');
  c.object('bonusplatform', 'The Resonance Vault', 520, 7.3, -15, { to: c.p(531, 6, 0.15) });
  c.check(538, 'The fire mouths');
  c.scene(538, '04  Fire mouths');
  c.slab('Between the mouths', 552, 645, 14, -15);
  for (const [s, side] of [[568, 1], [594, -1]]) {
    c.slab('Breath plinth', s - 2.6, s + 2.6, 4, -15, 9 * side, C.dark, 6);
    c.object('firetiki', 'Guard the inside lane', s, 9 * side, -15,
      { yaw: -90 * side, w: 1, range: 9, amp: 14, cycle: 5, phase: side === 1 ? 1 : 3.5 });
    c.stack(s, -3.5 * side, 2, 'The cool lane');
  }
  c.fruitAt('Keep clear of fire', 545, 613, 5.4, at);
  c.foe('spiker', 'Spin through to the bridge', 614, 0);
  c.stack(620, 0, 3, 'The last barricade');
  c.arrow(627, -15); c.arrow(631, -15);
  const y = s => -14.2 - 4 * smooth((s - 642) / 58);
  c.bar('First turn around the great drum', 633, 711, y);
  for (const start of [651, 680]) for (let i = 0; i < 3; i++) {
    const s = start + i * BOX;
    c.crate(s, 0, { nm: 'Count the turn', y: y(s) });
  }
  c.fruitAt('Around the bend', 636, 708, 6, 0, 1, y);
  c.slab('East gallery', 703, 754, 7, -19);
  c.check(732, 'The broken keys', -19);
}
