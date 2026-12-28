import { Body, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, sign } from './structures.mjs';

function marquee(c, word, s, y, width) {
  sign(c, word, s, -5.4, y, { angle: 0, width, feet: 40 });
}
export function boomerang(c) {
  c.scene('Dual Boomerang · the first catch');
  marquee(c, 'DUAL BOOMERANG', 1158, 75, 21);
  marquee(c, '01', 1176, 64, 5);
  c.stripe(1159, 6, P.porcelain);
  c.pool('Boomerang one · over the signage', 1160, 56, 12, 10, 10, 6, 10, 8, P.tile);
  c.slab('Pump walkway', 1200, 1225, 6, 66, P.foam);
  const rail = s => 73 - 6.24 * smooth((s - 1195) / 22);
  const inset = s => -1.12 * (1 - smooth((s - 1199) / 5));
  c.bar('Catch the red lip', 1195.5, 1217, inset, rail);
  c.trail('Climb above the coping', 1185, 1192, 0, { base: s => 66 - Math.sqrt(100 - (s - 1182) ** 2), ds: 2.4 });
  c.trail('Land with Grind', 1196, 1215, inset, { base: rail, ds: 3.5 });
  bulbs(c, 1196, 1217, rail, inset);
  pop(c, 1192);
  c.pack('Prize above the lifeguard', 1204, 0, [2, 2], { base: rail });
  c.foe('spiker', 'The guard under the rail', 1207, 0, { range: 1.2, y: 66, wake: 16 });
  c.check(1220, 'The summit of the double');
  c.scene('Dual Boomerang · the broken crown');
  marquee(c, '02', 1255, 62, 6);
  c.stripe(1233, 6, P.porcelain);
  c.pool('Boomerang two · the broken crown', 1234, 51, 15, 15, 12, 6, 9, 9, P.orange);
  c.slab('Below the broken crown', 1285, 1376, 6, 66, P.tile);
  c.trail('Up the orange wall', 1264, 1276, 0, { base: s => 66 - Math.sqrt(225 - (s - 1261) ** 2), ds: 2.5 });

  // A start from the checkpoint can make a lower arc than a running
  // entry. Both can catch the first rail and jump up to the second.
  const top = s => 74.56 - 1.1 * smooth((s - 1279) / 13);
  const back = s => 74.5 - 7.7 * smooth((s - 1304) / 38);
  const upper = s => -1.12 * (1 - smooth((s - 1283) / 5));
  c.bar('Upper diving platform', 1279.6, 1292, upper, top, { wobble: 0.36 });
  c.bar('Broken crown · grind off to the crystal', 1296, 1342, 0, back, { wobble: 0.5 });
  c.trail('Up along the roof', 1280, 1291, upper, { base: top, ds: 3 });
  c.trail('Across the missing letters', 1293, 1299, 0, {
    base: () => 75,
    lift: s => 1.6 + 1.2 * Math.sin((Math.PI * (s - 1291)) / 9),
    ds: 3,
  });
  c.trail('Return to the crowd', 1309, 1340, 0, { base: back, ds: 5 });
  c.thing('crystal', 'Broken crown · the high dive', 1302, 0, back(1302) + 0.18);
  bulbs(c, 1280, 1292, top, upper, true);
  bulbs(c, 1296, 1342, back);
  pop(c, 1276);
  // Missing the second catch can knock the board away. Get back up
  // to the speed of the low line before the red release marks.
  c.pad('Spare board under the crown', 1307, 6, 23, { len: 3 });
  for (const s of [1311.8, 1313, 1314.2]) c.stripe(s, 6, P.red, { thick: 0.67 });
  c.row('Battery leak · ollie or take the high wire', 1320, 0, 2, 66, { top: 'nitro' });
  c.trail('Drive under the crown', 1288, 1312, 0, { ds: 4 });
  c.trail('Over the spill', 1316, 1328, 0, { lift: s => 1 + 1.6 * Math.sin((Math.PI * (s - 1316)) / 12), ds: 3 });
  c.check(1356, 'The mouth of the Typhoon');
  c.trail('To the head of the slide', 1345, 1373);
}

// The line of the missing bulbs picks out the break between the two
// rails. The front of each pipe is left open to the camera.
function bulbs(c, a, b, y, inset = () => 0, broken = false) {
  const beam = new Body('Enamel roof · missing bulbs');
  for (const s of range(a, b, 2.6)) {
    const { box } = frame(c, s, 0, y(s));
    box(beam, inset(s), -0.42, 0, 0.21, 0.9, 0.21, P.metal);
    box(beam, -1.04, -0.86, 0, 2.4, 0.24, 0.24, P.rust);
    box(beam, -1.84, -1, 0, 0.64, 0.62, 0.66, broken && s > b - 5 ? P.red : P.gold);
    box(beam, -1.8, (64 - y(s)) / 2, 0, 0.25, y(s) - 64, 0.24, P.deep);
  }
  if (broken) frame(c, b - 1.3, 0, y(b)).box(beam, -0.18, -0.21, 0, 0.36, 0.33, 2.65, P.red);
  dress(c, beam);
}

function pop(c, s) {
  const b = new Body('Red wall arrow');
  const { box } = frame(c, s, 0, 66);
  for (let i = 0; i < 3; i++)
    for (const e of [-1, 1]) box(b, -1.45, 1.75 + i * 1.6, e * 0.54, 0.18, 0.58, 1.48, P.red, { tilt: -e * 34 });
  for (let i = 0; i < 4; i++) box(b, -2.92, -i * 2, 0, 0.46, 1.2, 1.15, P.porcelain);
  dress(c, b);
}
