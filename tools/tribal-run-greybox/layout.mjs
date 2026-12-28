import { crown } from './crown.mjs';
import { canopy } from './canopy.mjs';
import { drumworks } from './drumworks.mjs';
import { stage } from './stage.mjs';
import { River } from './course.mjs';
import { morning, throat } from './entry.mjs';
import { rainwash } from './river.mjs';

export function build() {
  const c = new River();
  c.relief
    .to(9)
    .to(54, -14, null, true)
    .to(262)
    .to(280, 1.5)
    .to(337)
    .to(380, -10.5, null, true)
    .to(440)
    .to(472, -6, null, true)
    .to(642)
    .to(700, -4, null, true)
    .to(851)
    .to(866, 3)
    .to(1014)
    .to(1026, 3)
    .to(1322)
    .to(1378, -4, null, true)
    .to(1486)
    .to(1493, 1)
    .to(1534)
    .to(1580, 8, null, true)
    .to(1590)
    .to(1640, -1, null, true)
    .to(1680)
    .to(1739, 4, null, true)
    .to(1794)
    .to(1858, 5)
    .to(1914, -6, null, true)
    .to(2103)
    .to(2139, 8.6, null, true)
    .to(2147)
    .to(2184, 8.4, null, true)
    .to(2351)
    .to(2364, 9.2)
    .to(2403)
    .to(2418, 10.2)
    .to(2506)
    .to(2520, 1.6)
    .to(2620);
  morning(c);
  throat(c);
  rainwash(c);
  drumworks(c);
  canopy(c);
  crown(c);
  c.lens();
  stage(c);
  return c.data();
}
