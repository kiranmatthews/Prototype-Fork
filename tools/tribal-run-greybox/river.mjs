import { westTurn } from './bends.mjs';
import { mill, strike } from './mill.mjs';
import { smooth, range } from '../ripcord-river-greybox/kit.mjs';
import { C, BOX, sample } from './course.mjs';

export const shoal = [
  [474, 4.2], [508, -9.5], [518, -9.5], [537, 0],
];
export const cuts = [
  [316, 0], [343, 3.15], [369, 5.35], [388, 4.6], [417, -3.5], [431, -3.5], [464, 4.6], [477, 4.25], [505, 0],
  [545, 0], [568, -3.5], [594, 3.5], [620, 0],
];
export const seam = [
  [388, 4.6], [410, -4.8], [416, -4.8], [426, -6], [452, 6.2], [464, 4.6],
];

export function rainwash(c) {
  c.scene(316, 'Rainwash');
  const at = s => sample(cuts, s);
  const court = s => [
    sample(
      [
        [478, -10], [499, -16.3], [520, -15.1], [534, -11.5],
      ],
      s,
    ),
    sample(
      [
        [487, 10], [504, 11.5],
      ],
      s,
    ),
  ];
  // Three mallets have punched bites out of the bank. The outer edge
  // rolls up. The fruit is set on the flatter central line.
  const edges = s =>
    [
      [385, -1], [427, 1], [474, -1],
    ].reduce((w, [tooth, sign]) => {
      w[sign < 0 ? 0 : 1] -= sign * (tooth === 474 ? 9.3 : 10.8) * smooth((15 - Math.abs(s - tooth)) / 11);
      return w;
    }, court(s));
  const wash = (s, u) => smooth((s - 479) / 14) * smooth((534 - s) / 13) * 0.078 * Math.max(0, -u - 10.6) ** 2;
  const bank = (s, u) =>
    c.y(s) +
    wash(s, u) +
    smooth((s - 320) / 24) * smooth((504 - s) / 24) * (0.072 * Math.max(0, -u - 5.2) ** 2 + 0.044 * Math.max(0, u - 6) ** 2);
  const section = (a, b, wet = false) =>
    c.road(wet ? 'Moss chute' : 'The broken bank', a, b, 20, {
      edge: edges,
      cols: 9,
      y: bank,
      color: wet ? C.ice : C.stone,
      extra: wet ? { slip: true, iceGrip: 0.64, slipGravity: 0.65 } : {},
    });
  section(320, 337);
  section(337, 371, true);
  section(371, 432);
  section(432, 447, true);
  // Keep the pocket and the last bank on one mesh strip. End caps through
  // the middle of a pitched turn can catch a fast board on a triangle edge.
  section(447, 534);
  for (const sign of [-1, 1]) {
    const edge = s => edges(s)[sign < 0 ? 0 : 1] - sign * 0.36;
    c.paint(
      'Brass edge',
      range(320, 504, 0.95).map(s => [s, edge(s)]),
      0.43,
      C.gold,
      { y: bank, lift: 0.082 },
    );
  }
  const rail = s => sample(seam, s);
  const top = s =>
    c.y(s) +
    sample(
      [
        [407, 1.05], [429, 2.45], [447, 1.12],
      ],
      s,
    );
  c.fruitAt('Find the first notch', 325, 380, 6, at);
  c.fruitAt('Cross the current', 392, 407, 4.8, rail);
  c.bar('Catch the outer seam', 408, 446, top, rail);
  c.fruitAt('Along the sluice', 411, 422, 3.5, rail, 1, top);
  c.row(425, rail, 4, 'Above the second tooth', top);
  // The ground line and the faster rail exit cross on the shoulder.
  // Mark their meeting point before the rider has to choose an exit.
  c.fruitAt('Cut back', 443, 461, 5, s => at(s) + 1.75 * smooth((s - 442) / 20));
  for (const [i, s] of [385, 427, 474].entries()) {
    if (i === 0) c.stack(s, at(s), 2, 'Inside the first stroke');
    if (i === 2) c.stack(466, 6.5, 3, 'Inside the third stroke', bank(466, 6.5));
    const sign = -Math.sign(at(s));
    c.object('wall', 'Stone tooth', s, sign * 5.8, c.y(s) - 9, {
      s: [6.4, 12.65, 5.52],
      yaw: c.yaw(s),
      color: C.dark,
      tex: 'solid',
    });
    strike(c, s, sign);
  }
  mill(c);
  c.slab('End of the court', 534, 552, 23, -15);
  // At the bottom of the chute the road opens into a court. Stay straight for
  // the checkpoint, take the bonus on the right, or carve out left for the life.
  c.fruitAt('Outside the green pair', 483, 513, 5, s => sample(shoal, s));
  c.row(516, -5.35, 2, 'Guard the pocket', -15, { kind: 'nitro' });
  c.stack(516, -9.5, 2, 'Outside pocket');
  c.crate(516, -9.5, { nm: 'A long carve', lift: BOX * 2, kind: 'life' });
  c.stack(517.28, -9.5, 3, 'Outside pocket');
  // Bring the last grind out of the bank on a tangent to the question
  // mark. Let the board ride off the end and settle on the stone. A wide
  // carve can still approach it on the ground from the other side.
  const hook = s =>
    sample(
      [
        [488, 4.46], [499, 6.9], [511, 7.92], [516, 7.92],
      ],
      s,
    );
  // A short downhill tip takes some of the height out of a fast rail exit.
  // Set the last tangent over the stone. Slow runs from the return point
  // and fast runs off the high seam both touch down on the top face.
  const brass = s => -14.25 + 0.32 * smooth((s - 492) / 16) - 0.16 * Math.max(0, (s - 513.7) / 3);
  c.bar('String of the vault', 488, 516.7, brass, hook);
  c.arrow(482, -15, 4.46);
  c.fruitAt('Up to the stone', 487, 513, 4.4, hook, 1, brass);
  // The same fork serves a successful visit and a retry. From here the
  // mounted rider can still carve into the pocket or line up the stone.
  c.object('bonusplatform', 'The Resonance Vault', 519, 7.93, -15, { to: c.p(486, 1.25, 0.15) });
  c.check(538, 'The fire mouths');
  c.scene(538, 'Fire mouths');
  c.slab('Between the mouths', 552, 625, 14, -15);
  for (const [s, side] of [
    [568, 1], [594, -1],
  ]) {
    c.slab('Breath plinth', s - 2.6, s + 2.6, 4, -15, 9 * side, C.dark, 6);
    c.object('firetiki', 'Guard the inside lane', s, 9 * side, -15, {
      yaw: c.yaw(s) - 90 * side,
      w: 1,
      range: 9,
      amp: 14,
      cycle: 5,
      phase: side === 1 ? 1 : 3.5,
    });
    c.stack(s, -3.5 * side, 2, 'The cool lane');
  }
  c.fruitAt('Keep clear of fire', 545, 613, 5.4, at);
  c.foe('spiker', 'Spin through to the bridge', 614, 0);
  c.stack(620, -1.06, 3, 'The last barricade');
  westTurn(c);
}
