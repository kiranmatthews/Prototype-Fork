import type { CustomComponent } from '../level';
import { LEGACY_CRATE_SIZE as unit } from '../crateDimensions';

export function arrangeCumulusCrates(components: CustomComponent[], islands: { top: number }[]): void {
  const [start, pearl, eye, dive, launch, finish] = islands;
  function fruit(x: number, y: number) {
    components.push({ t: 'wumpa', p: [x, y, 0], grp: 2 });
  }
  function halo(x: number, y: number, rx: number, ry: number) {
    for (const side of [-1, 1]) for (let i = -2; i <= 2; i++) {
      const a = i * Math.PI / 6;
      fruit(x + side * rx * Math.cos(a), y + ry * Math.sin(a));
    }
  }
  function trio(nm: string, x: number, y: number) {
    for (const dx of [-unit, 0, unit]) components.push({ t: 'crate', kind: 'wood', p: [x + dx, y, 0], nm, grp: 2 });
  }

  trio('Cloudhead trio', -3.75, start.top);
  fruit(-1, start.top + 1);
  fruit(2.5, start.top + 2.2);

  // Rehearse the stomp and late spin over a safe bank before the long drop.
  components.push({ t: 'crate', kind: 'wood', p: [7.65, pearl.top, 0], nm: 'Pearl takeoff', grp: 2 });
  trio('Pearl arc', 11.55, pearl.top + 3.65);
  halo(10.1, pearl.top + 3.6, 4.65, 2.3);
  fruit(16.7, pearl.top + 2.7);

  // Carry the height of the Pearl bank across the drop. The first landing
  // lights the whole flight. Save the spin until the life has bounced you.
  components.push(
    { t: 'crate', kind: 'bang', p: [19.7, pearl.top + .2, 0], nm: 'Cloud eye switch', grp: 5 },
    { t: 'crate', kind: 'life', p: [24.65, pearl.top + 1.45, 0], nm: 'Cloud eye life', outline: true, grp: 5 },
  );
  // A short crest gives the double jump room to rise. The last boxes
  // follow the glide down to the cache on the cloud below.
  for (const [i, h] of [7.2, 7.25, 7.15, 6.95, 6.65, 6.3, 5.85, 5.35].entries()) {
    components.push({ t: 'crate', kind: 'wood', p: [29.65 + i * 1.17, pearl.top + h, 0],
      nm: 'Heavenfall line', outline: true, grp: 5 });
  }
  halo(22, pearl.top, 5, 4);
  halo(33, pearl.top, 5, 6);
  fruit(21, eye.top + 1.1);
  fruit(25, eye.top + 1.1);
  fruit(30, eye.top + 1.1);
  fruit(33.5, eye.top + 1.6);

  // The vertical fruit trail marks where to let go of the glide.
  for (const [x, h] of [[39.1, 13], [40.35, 10], [41.15, 7], [41.15, 4]]) fruit(x, dive.top + h);
  for (const h of [0, unit]) trio('Heavenfall catch', 41.15, dive.top + h);
  fruit(45.7, dive.top + 1.7);
  fruit(50.7, launch.top + 1);
  fruit(53, launch.top + 1.8);
  for (const [x, h] of [[55, 2.6], [56.6, 2.45], [58.2, 1.8]]) {
    components.push({ t: 'crate', kind: 'wood', p: [x, launch.top + h, 0], nm: 'Last flight', grp: 2 });
  }
  for (const [x, h] of [[60, 2.5], [63, 1.3], [66, 1], [69, 1]]) fruit(x, finish.top + h);
}
