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
    .to(891)
    .to(906, 3)
    .to(1054)
    .to(1066, 3)
    .to(1422)
    .to(1478, -4, null, true)
    .to(1586)
    .to(1593, 1)
    .to(1634)
    .to(1680, 8, null, true)
    .to(1690)
    .to(1740, -1, null, true)
    .to(1780)
    .to(1839, 4, null, true)
    .to(1894)
    .to(1958, 5)
    .to(2014, -6, null, true)
    .to(2203)
    .to(2239, 8.6, null, true)
    .to(2247)
    .to(2284, 8.4, null, true)
    .to(2451)
    .to(2464, 9.2)
    .to(2503)
    .to(2518, 10.2)
    .to(2606)
    .to(2620, 1.6)
    .to(2720);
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
