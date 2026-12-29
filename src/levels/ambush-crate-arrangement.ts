import { CRATE_SIZE as G } from '../crateDimensions';
import type { CustomComponent, CustomGroup, CustomLevelData } from '../level';
import type { CarlisleBoxSection } from './carlisle-boxes';
import { SWITCH_OFFSET, switchPedestal } from './rail-switch';
import { AMBUSH_LINE, AMBUSH_STRIDE } from './ambush-crossing';

type Kind = NonNullable<CustomComponent['kind']>;
type Position = [number, number, number];
const round = (v: number) => Math.round(v * 10000) / 10000;

/**
 * Use the actual course before sculpting, so shelves protect today's
 * formations and a change of rail height carries its boxes along with it.
 * Crates use the current grid, including the horizontal pitch on a rail.
 */
export function buildAmbushCargo(course: CustomComponent[]) {
  const components: CustomComponent[] = [], groups: CustomGroup[] = [], sections: CarlisleBoxSection[] = [];
  let current: CarlisleBoxSection;
  const section = (name: string, mode: CarlisleBoxSection['mode']) => {
    current = { name, mode, group: 9000 + sections.length, count: 0 };
    groups.push({ id: current.group, nm: name });
    sections.push(current);
  };
  function box(nm: string, [x,y,z]: Position, kind: Kind = 'wood', grp = current.group, outline = false) {
    components.push({ t: 'crate', p: [round(x),round(y),round(z)], kind, grp, nm, outline });
    current.count++;
  }
  // A stamp's two across, a row for a spin, a bowling rack for a thrown
  // enemy. The point of a wedge faces the approaching player.
  function row(nm: string, x: number, y: number, d: number, kinds: Kind[]) {
    kinds.forEach((kind, i) => box(nm, [x + (i - (kinds.length - 1) / 2) * G, y, -d], kind));
  }
  function wedge(nm: string, x: number, y: number, d: number, rows = 2) {
    for (let i = 0; i < rows; i++) row(nm, x, y, d + i*G, Array(i+1).fill('wood'));
  }
  function rack(nm: string, x: number, y: number, d: number, rows = 3) {
    for (let i = 0; i < rows; i++) row(nm, x, y, d + i*G, ['wood','wood']);
  }
  // Distances refer to -Z except on the eastward arch, where they refer
  // to X. The same straight sections between knots drive the game rail.
  function onBar(id: number | string, at: number): Position {
    const name = typeof id === 'number' ? `Test Course ${id}` : id;
    const rail = course.find(c => c.t === 'rail' && c.nm === name)!;
    const [x,y,z] = rail.p;
    const axis = (point: number[]) => id === 146 ? x + point[0] : -z - point[1];
    const points = rail.pts!;
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1], b = points[j];
      if (at < axis(a) || at > axis(b)) continue;
      const k = (at - axis(a)) / (axis(b) - axis(a));
      const lerp = (i: number) => (1-k)*(a[i] ?? 0) + k*(b[i] ?? 0);
      return [x + lerp(0), y + lerp(3) + .085, z + lerp(1)];
    }
    throw Error(`No ${name} rail at ${at}`);
  }
  function bar(id: number | string, at: number, shape: number[], reveal?: number) {
    shape.forEach((height, i) => {
      const [x,y,z] = onBar(id, at + i*G);
      for (let j = 0; j < height; j++)
        box(`Grind · ${id} / ${at}`, [x,y+j*G,z], 'wood', reveal, reveal !== undefined);
    });
  }
  function switchFor(id: number, nm: string, p: Position) {
    groups.push({ id, nm });
    box(nm, p, 'bang', id);
  }

  section('01 Depot and rope pass', 'mixed');
  row('Depot · first sweep', 0, 0, 8.8, ['wood','wood','wood']);
  bar('Depot · snake', 34, [1,1]);
  bar('Depot · snake', 46, [2]);
  bar('Depot · snake', 59, [1,1]);
  row('Pass · outside of the stamp', 2.5, -5, 91.2, ['wood','wood']);
  rack('Pass · pins', 0, -5, 124);

  section('02 The high steps', 'mixed');
  box('Steps · take off', [3.35,-3.75,-195.6], 'bouncy');
  row('Steps · top', 3.6, 1.5, 220.5, ['wood','life']);
  bar('Steps · dive', 247, [2,1]);
  wedge('Steps · turnaround', .25, -13, 306.5);

  section('03 Trestle and warehouse', 'mixed');
  bar(116, 361, [1,1]);
  bar(116, 377, [1,2]);
  bar(116, 395, [2,1]);
  row('Warehouse · apron', -1.8, -12.4, 451.5, ['wood','wood']);
  row('Warehouse · upper load', -3.3, -8.3, 519, ['wood','life','wood']);
  box('Warehouse deferred Nitro A', [3.2,-13,-519], 'nitro');
  box('Warehouse deferred Nitro B', [3.2+G,-13,-519], 'nitro');
  box('Warehouse deferred cap', [3.2,-13+G,-519]);
  bar(117, 588, [1,1,1]);
  bar(117, 609, [2]);
  bar(117, 632, [1,1]);

  section('04 Channel and changeover', 'skate');
  wedge('Channel · entrance', 0, -13.5, 679);
  wedge('Channel · steer right', 1.3, -13.5, 737);
  wedge('Channel · steer left', -1.3, -13.5, 788);
  // The centre line can reach the switch with a spin. Leave the
  // straight right bar clear and show both landings before the Nitro.
  const changeover = onBar(119, 840.8);
  changeover[0] -= SWITCH_OFFSET.straight;
  switchFor(9200, 'Grind · changeover', changeover);
  const pedestal = switchPedestal('Grind · changeover', changeover, -21.5);
  bar(119, 844.6, [1,1]);
  box('Grind · centre hurdle', onBar(119,875), 'nitro');
  bar(118, 876, [2,1], 9200);
  bar(119, 906, [2,1], 9200);

  section('05 Market canopy', 'mixed');
  row('Market · first stall', 1, -22, 1031, ['wood','wood','wood']);
  switchFor(9201, 'Market · unfold the stall', [-2.8,-22,-1088.6]);
  for (let i = 0; i < 6; i++)
    box('Market · breakable bridge', [-2.8,-20.3,-1102-i*G], 'wood', 9201, true);
  row('Market · roof', -2.8, -18.7, 1114.6, ['wood','life','wood']);

  section('06 Over the boulder', 'mixed');
  rack('Precipice · pins', -1.1, -22, 1181.6, 2);
  row('Precipice · overlook', 2.65, -20.4, 1210.5, ['wood','wood']);

  section('07 Uphill pass', 'skate');
  bar(132, 1276, [2,1]);
  box('Grind · uphill hurdle', onBar(132,1321), 'nitro');
  bar('Ascent · passing rail', 1321, [1,1,1]);
  bar(132, 1362, [1,2]);

  section('08 Crest and spur', 'mixed');
  wedge('Crest · early turn', 1.5, -13, 1415.5);
  row('Crest · rock refuge', -1.6, -13, 1469, ['wood','wood']);
  bar(137, 1502, [2,1]);

  section('09 Both sides of the lift', 'foot');
  row('Lift · short way', 5, -13.8, 1622, ['wood','wood']);
  row('Lift · tall way', -5, -9, 1631.5, ['wood','life']);

  section('10 Crystal court', 'mixed');
  wedge('Court · at the brow', 0, -19, 1693);

  section('11 Ravine and chute', 'mixed');
  // Two quick strokes before the falling board. Three more on the
  // apex of the long rail. The final pair is on the upper balcony.
  const drum = (x: number, y: number, nm: string) => {
    for (const sign of [-1,1]) box(nm, [x + sign*G/2, y, AMBUSH_LINE]);
    box(nm, [x,y+G,AMBUSH_LINE]);
  };
  drum(17.25, -19, 'Ravine · toe');
  box('Ravine · heel', [17.25 + AMBUSH_STRIDE,-19,AMBUSH_LINE]);
  // The first spring drops the player on this row. A spin on approach
  // clears the rock and leaves a full stride before the spar.
  for (const i of [0,1]) box('Ravine · first fall', [49.65 + i*G,-15.6,AMBUSH_LINE]);
  bar(146, 83.5, [1,1]);
  bar(146, 90, [2,1]);
  bar(146, 98, [1,1]);
  box('Ravine · behind the spiker', [113.65,-16,AMBUSH_LINE]);
  box('Ravine · balcony', [132,-11.65,AMBUSH_LINE], 'life');
  box('Ravine · balcony', [132+G,-11.65,AMBUSH_LINE]);
  bar('Chute · flyover', 1774, [1,1]);
  for (const [x,d] of [[154.7,1806.3], [149.3,1829.4]]) row('Chute · safe hand', x, -26, d, ['wood','wood']);

  section('12 High wires', 'skate');
  bar(152, 1890, [2,1]);
  bar(153, 1932, [1,2]);
  rack('Harbour · pins', 152, -26, 1975.4, 2);

  section('13 Harbour zigzag', 'mixed');
  wedge('Harbour · ramp stall', 155.8, -23.7, 2013);
  row('Harbour · shell stall', 148, -24.3, 2033, ['wood','wood']);

  section('14 Broken docks', 'foot');
  // Harvest one dock and come back via the other. The steel spring
  // stays in place even after every wooden crate has been spent.
  row('Dock · near load', 146.5, -25.94, 2066, ['wood','wood']);
  box('Dock · retained arrow', [146.5,-25.94,-2092.2], 'metalbounce');
  row('Dock · far load', 146.5, -25.94, 2114.5, ['wood','wood']);
  row('Dock · loft', 157.5, -22.65, 2101, ['life','wood']);
  row('Dock · last step', 157.5, -25.45, 2136, ['wood','wood']);

  section('15 Last dive', 'skate');
  bar('Sanctuary · last dive', 2203, [1,1]);
  bar('Sanctuary · last dive', 2226, [1,2]);
  rack('Sanctuary · last strike', 152, -26, 2251.6);
  box('Finish / warehouse Nitro credit', [155.5,-26,-2289], 'nitrobang');
  return { components, sections, groups, pedestal };
}

/** Keep the sculpted shores and switch-owned native bridge unchanged. */
export function arrangeQuaysideCrates(data:CustomLevelData):void {
 const C=data.components;
 const column=(base:CustomComponent,count:number)=>{
  for(let i=1;i<count;i++)C.push({...base,p:[base.p[0],base.p[1]+i*.96,base.p[2]],kind:'wood',nm:`${base.nm} · upper ${i}`});
 };
 for(const [name,count]of [['Room 1 fuse: refuge reward',3],['Room 2 bridge: receiver reward',3],['Room 2 bridge: receiver parcel',4]] as const)
  column(C.find(c=>c.nm===name)!,count);
 for(const [x,name,outline]of [[-3,'QUAYSIDE / TEACH / arrival cargo',false],[21,'QUAYSIDE / REST / fuse recovery',false],
  [43,'QUAYSIDE / TEST / bridge cargo',true],[65,'QUAYSIDE / COUNT / exit cargo',false]] as const){
  const base:CustomComponent={t:'crate',kind:'wood',p:[x,0,0],nm:name,grp:outline?21:2,outline};C.push(base);column(base,3);
 }
 data.crateLayoutRevision=1;
}
