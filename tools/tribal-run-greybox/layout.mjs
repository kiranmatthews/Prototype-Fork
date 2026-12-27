import { crown } from './crown.mjs';
import { canopy } from './canopy.mjs';
import { drumworks } from './drumworks.mjs';
import { stage } from './stage.mjs';
import { River } from './course.mjs';
import { headwaters, rainwash } from './river.mjs';

export function build() {
  const c = new River();
  c.relief.to(262).to(280, 1.5).to(337)
    .to(380, -10.5, null, true).to(440).to(472, -6, null, true).to(642)
    .to(700, -4, null, true).to(851).to(866, 3).to(1014).to(1026, 3).to(1322).to(1378, -4, null, true)
    .to(1486).to(1493, 1).to(1534).to(1580, 8, null, true).to(1590).to(1640, -1, null, true)
    .to(1680).to(1739, 4, null, true).to(1794).to(1858, 5).to(1914, -6, null, true)
    .to(2101).to(2184, 13, null, true).to(2324).to(2420, 11, null, true)
    .to(2506).to(2520, 1.6).to(2620);
  headwaters(c);
  rainwash(c);
  drumworks(c);
  canopy(c);
  crown(c);
  c.river(-12, 320, -9);
  c.river(320, 1616, -31);
  c.river(1616, 2180, -17);
  c.river(2180, 2500, -4);
  c.river(2500, 2553, 9);
  c.lens();
  stage(c);
  return c.data();
}
