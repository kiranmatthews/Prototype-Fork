import type { CustomComponent, CustomLevelData, DecorKind } from '../level';
import { desertPlantSize, isDesertCactus, type DesertPlantKind } from '../desertPlants';
import type { BonusCourse } from './bonus-course-kit';
import { DESERT_CANYON_LEVEL } from './desert-canyon';

type Point = [number, number, number];
type Kind = NonNullable<CustomComponent['kind']>;
const components: CustomComponent[] = [];
const add = (c: CustomComponent): void => { components.push(c); };
const LIFT = 20, FREIGHT = 21, MANIFEST = 22;
const crate = (nm: string, x: number, y: number, kind: Kind = 'wood', grp = 2, outline = false) =>
  add({ t: 'crate', nm, p: [x, y, 0], kind, grp, ...(outline ? { outline } : {}) });
const stack = (nm: string, x: number, y: number, count: number) => {
  for (let i = 0; i < count; i++) crate(`${nm} · tier ${i + 1}`, x, y + i * .96);
};
const fruit = (x: number, y: number) => add({ t: 'wumpa', p: [x, y, 0], grp: 2 });
const prop = (dkind: DecorKind, p: Point, s: Point, yaw: number, nm: string) =>
  add({ t: 'decor', dkind, p, s, yaw, scenerySolid: isDesertCactus(dkind) || dkind.startsWith('deserthoodoo'), grp: 90, nm });

// The side sweep needs vertical faces. Round the corners in plan, keeping
// the entire drop from the lip to the pedestal solid on the riding line.
function shelf(nm: string, a: number, b: number, top: number) {
  const w = b - a, d = 6.4, x = (a + b) / 2;
  const vertices: number[] = [], indices: number[] = [], uvs: number[] = [];
  const ring = (width: number, depth: number, y: number, r: number) => {
    for (const [cx, cz, start] of [[width/2-r,depth/2-r,0],[-width/2+r,depth/2-r,90],
      [-width/2+r,-depth/2+r,180],[width/2-r,-depth/2+r,270]]) {
      for (let n = 0; n < 5; n++) {
        const angle = (start + n * 22.5) * Math.PI / 180;
        const u = cx + Math.cos(angle) * r, v = cz + Math.sin(angle) * r;
        vertices.push(u, y, v);
        uvs.push(u, v);
      }
    }
  };
  const r = Math.min(.7, w * .12);
  ring(w, d, 0, r);
  ring(w, d, -1.8, r);
  // Keep the hoodoo silhouette in front. A narrower stone core takes
  // the two end faces all the way below the pits, even on a late jump.
  ring(w, 2.8, -2.25, r);
  ring(w, 2.8, -15 - top, r);
  const n = 20, bottom = vertices.length / 3 - n;
  for (let band = 0; band < bottom; band += n) {
    for (let i = 0; i < n; i++) {
      const j = band + i, k = band + (i + 1) % n;
      indices.push(j, k, j+n, k, k+n, j+n);
    }
  }
  for (let i = 1; i < n-1; i++) indices.push(0, i+1, i, bottom, bottom+i, bottom+i+1);
  add({ t: 'mesh', nm, p: [x, top, 0], vertices, indices, uvs, solidSides: true, tex: 'desert-sandstone', color: '#efba8c', grp: 1 });
  const pillars = Math.ceil(w / 14), pitch = w / pillars;
  for (let i = 0; i < pillars; i++) {
    prop('deserthoodoobuttress', [a + (i + .5) * pitch, top - 16, -.4],
      [pitch, 15.6, 6.4], 0, nm + ' · pedestal');
  }
}

// Like the road above the canyon, a high timber route and a low trail
// share one view. Breaking the arrow early costs only the high line.
shelf('Trailhead', -12, 1, .3);
shelf('Dry wash · loading yard', 3.5, 23, 0);
shelf('Dry wash · first bench', 25.5, 38, -2.75);
shelf('Dry wash · second bench', 40.5, 48, -3.6);
shelf('Dry wash · last bench', 50.5, 56, -3.6);
shelf('Lower canyon · rollout', 58.5, 97, -3.6);
for (const x of [1, 23, 38, 48, 56]) {
  add({ t: 'pit', nm: 'Dry wash · fall', p: [x + 1.25, -9, 0], s: [2.5, 1, 8], invisible: true, grp: 1 });
}
for (const [x, y] of [[2.25, 2], [24.25, 1.6], [39.25, -1], [49.25, -1.7], [57.25, -1.7]]) fruit(x, y);

stack('Trail supplies', -3, .3, 2);
// Hold Jump on the arrow and spin at the top of the fruit trail. Even
// a charged crouch jump with a second jump and spin falls short without it.
crate('Hoist · base', 9, 0);
crate('Hoist · arrow', 9, .96, 'bouncy');
crate('Hoist · lift switch', 9, 10.65, 'bang', LIFT);
for (const y of [4.2, 6, 7.8, 9.3]) fruit(9, y);

// Three fins like the climbing spines at the top of Dusty Road. Stomp
// from cap to cap, or spin them off and use the steel to retry a jump.
for (let i = 0; i < 3; i++) {
  const x = 14 + i * 3.4, y = i * 2.6;
  crate('Trestle step ' + (i+1), x, y, 'metal', LIFT, true);
  crate('Trestle load ' + (i+1), x, y + .96, 'wood', LIFT, true);
}
// Keep the deck and its rim separate. A full-footprint wall can grab
// the player up onto a side ledge from directly beneath the centre.
const deckY = 9.95;
const timber = {
  t: 'mesh', grp: 1, p: [31.5, deckY - .5, 0], s: [17, 1, 6.4],
  vertices: [-.5,-.5,-.5, .5,-.5,-.5, .5,.5,-.5, -.5,.5,-.5,
             -.5,-.5,.5, .5,-.5,.5, .5,.5,.5, -.5,.5,.5],
} satisfies CustomComponent;
add({ ...timber, nm: 'High line · loading trestle', tex: 'plank', color: '#c49256',
  uvs: [0,0, 4,0, 4,0, 0,0, 0,1.5, 4,1.5, 4,1.5, 0,1.5],
  indices: [3,7,6, 3,6,2, 0,1,5, 0,5,4] });
add({ ...timber, nm: 'High line · trestle rim', tex: 'solid', color: '#9f5935', solidSides: true,
  indices: [0,2,1, 0,3,2, 4,5,6, 4,6,7, 1,2,6, 1,6,5, 3,0,4, 3,4,7] });

// Save this tower for two launches. The east fork of the fruit trail loads
// the row to the west. Cutting the winch after either approach loses it.
// Both targets clear the reach of a charged double jump and spin from here.
const winchX = 31.3, cargoY = deckY + 11.55;
stack('Winch · support', winchX, deckY, 2);
crate('Winch · arrow', winchX, deckY + 1.92, 'bouncy');
crate('Loading switch', 36, cargoY, 'bang', MANIFEST);
for (const dx of [1.9, 3.15, 4.4, 5.65]) {
  crate('Return cargo', winchX - dx, cargoY, dx > 5 ? 'life' : 'wood', MANIFEST, true);
}
for (const [x, dy] of [[24.5, 1], [27, 1.4], [29.1, 3.2], [33.5, 3.2], [35.6, 1.4], [37.8, 1],
  [winchX, 5], [winchX, 6.9], [30, 8.4], [28.35, 10], [32.65, 8.4], [34.25, 10]]) fruit(x, deckY + dy);

// The last ! is on the bar itself. Grind the first pair to the switch,
// then collect the newly solid freight on the steeper pitch into the wash.
const start = 39, lip = deckY + .65, knots = [0, 10, 26];
const railY = (dx: number) => lip - .25 * dx - .375 * Math.max(0, dx - 10);
add({ t: 'rail', nm: 'High line · freight rail', p: [start, lip, 0], color: '#e49728', wobble: .55,
  pts: knots.map(dx => [dx, 0, 0, railY(dx) - lip]), grp: 1 });
for (const dx of [5, 7]) crate('Outbound freight', start + dx, railY(dx));
crate('Freight switch', start + 10, railY(10), 'bang', FREIGHT);
for (const dx of [15, 17, 21, 23]) {
  crate('Sealed freight', start + dx, railY(dx), dx === 23 ? 'life' : 'wood', FREIGHT, true);
}
for (const dx of [0, 2.5, 12.5, 19, 25.5]) fruit(start + dx, railY(dx) + 1);

// Keep the trestle braces on the far side of the lower route. The painted
// stringer picks out the same brass grind line against both sky and rock.
function beam(nm: string, x1: number, y1: number, x2: number, y2: number, z: number,
  thickness: number, color: string, emissive: string) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const dx = (y2 - y1) * thickness / (2 * length), dy = (x1 - x2) * thickness / (2 * length);
  const vertices: number[] = [];
  for (const depth of [-.15, .15]) {
    vertices.push(x1+dx, y1+dy, depth, x2+dx, y2+dy, depth, x2-dx, y2-dy, depth, x1-dx, y1-dy, depth);
  }
  add({ t: 'mesh', nm, p: [0, 0, z], vertices, solid: false, tex: 'solid', color, emissive, grp: 90,
    indices: [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7] });
}
for (const x of [26.5, 37]) {
  beam('Trestle · post', x, -2.85, x, deckY - .9, -2.4, .48, '#945039', '#411a0e');
  beam('Trestle · brace', x, 2.8, 63.5 - x, deckY - .9, x === 26.5 ? -2.5 : -2.18, .32, '#ba7947', '#512815');
}
beam('Trestle · painted fascia', 23.06, deckY-.4, 39.94, deckY-.4, 3.27, .42, '#1eacb1', '#0a5559');
beam('Trestle · sun stripe', 23.06, deckY-.7, 39.94, deckY-.7, 3.27, .1, '#fee6aa', '#c28249');
// Use the rail's knots for a single painted strip. Both spans share the
// edge at the pitch change, so no faces lie on top of one another there.
const stringer: number[] = [];
for (const dx of knots) {
  stringer.push(start+dx, railY(dx)-.09, 0, start+dx, railY(dx)-.49, 0);
}
add({ t: 'mesh', nm: 'Freight rail · painted stringer', p: [0, 0, .14], vertices: stringer,
  indices: [0,1,2,1,3,2,2,3,4,3,5,4], doubleSided: true, solid: false, tex: 'solid',
  color: '#12838a', emissive: '#063b45', grp: 90 });

// Both lines run out through Dusty Road's paired two- and three-high stacks.
stack('Lower canyon · near supplies', 73, -3.6, 2);
stack('Lower canyon · far supplies', 78, -3.6, 3);
add({ t: 'gate', nm: 'Cactus Cache · return to Dusty Road', p: [90, -3.6, 0], yaw: 90, grp: 1 });
for (const z of [-.83, .83]) {
  add({ t: 'wall', p: [40, -16, z], s: [140, 52, .6], invisible: true, grp: 3, nm: 'Side-view boundary' });
}
add({ t: 'camnode', p: [-14, .3, 0], radius: 0, grp: 3 });
add({ t: 'camnode', p: [100, -3.6, 0], radius: 0, grp: 3 });
add({ t: 'camnode', nm: 'Cactus Cache · south view', p: [40, 7, 0], s: [140, 50, 18], cameraView: true,
  radius: 1, cameraPosition: [2, 8.2, 22], cameraTarget: [2, 5.6, 0], cameraFollowDistance: 26,
  cameraFollowTargetHeight: 5.3, cameraIntroDistance: 0, cameraFov: 49, cameraAspect: 1.3, grp: 3 });

// Keep the parent's painted hoodoos and root each cactus behind a landing.
const plant = (kind: DesertPlantKind, p: Point, height: number, yaw: number) =>
  prop(kind, p, desertPlantSize(kind, height), yaw, 'Cactus Cache · rooted ' + kind);
for (let i = 0; i < 10; i++) {
  const x = -28 + i * 16;
  prop(i % 3 === 0 ? 'deserthoodoocap' : 'deserthoodoofluted', [x, -19, -23 - i % 2 * 8],
    [12 + i % 2 * 3, 23 + i % 3 * 5, 12], i * 47, 'Weathered pillars behind the cache');
  prop('deserthoodoobuttress', [x + 4, -31, -68 - i % 3 * 13],
    [30, 46 + i % 3 * 10, 27], i * 67, 'Sunlit distant canyon wall');
}
for (const [x, y] of [[-9, .3], [6, 0], [19, 0], [31, -2.75], [44, -3.6], [53, -3.6], [68, -3.6], [83, -3.6], [94, -3.6]]) {
  prop('deserttalus', [x, y-1.6, -4.5], [5.8, 2, 4.6], x * 13, 'Rooted planting shoulder');
  plant(x % 3 ? 'canyonpricklypear' : 'canyonsaguaro', [x, y-.1, -4.6], 3.3 + (x % 3 + 3) * .2, x * 29);
  plant('canyondrygrass', [x+1.9, y-.1, -3.8], 1.2, x * 17);
  plant('canyondryweed', [x-1.4, y-.1, -4.1], 1.35, x * 37);
}
plant('canyonbarrel', [-10.8, .2, 2.3], 2.2, 24);
plant('canyonpricklypear', [95, -3.7, 2.4], 3.4, 60);

export const DUSTY_ROAD_BONUS_LEVEL: CustomLevelData = {
  v: 1, name: 'Bonus: Cactus Cache', spawn: [-7, .42, 0], killY: -14, hudMode: 'bonus',
  startWarpPad: false, keepPlayFog: true, hugeDropBail: false, sky: 'bryce-golden-hour',
  cameraAirLift: .85, desertHeat: [], jungleStyle: 'painterly',
  atmosphere: { ...DESERT_CANYON_LEVEL.atmosphere, fogNear: 29, fogFar: 140, drawDistance: 480,
    ambientIntensity: 1.6, fillIntensity: .75 },
  components, groups: [
    { id: 1, nm: 'Dry wash and freight line', editorOnly: true },
    { id: 2, nm: 'Supply stacks and fruit', editorOnly: true },
    { id: 3, nm: 'Side view and depth boundaries', editorOnly: true },
    { id: LIFT, nm: 'Hoist switch builds the trestle steps' },
    { id: MANIFEST, nm: 'Loading switch fills the return cargo' },
    { id: FREIGHT, nm: 'Grind switch loads the downhill freight' },
    { id: 90, nm: 'Painted hoodoos and oversized desert plants', editorOnly: true },
  ],
};
export const DUSTY_ROAD_BONUS_COURSE: BonusCourse = { data: DUSTY_ROAD_BONUS_LEVEL, rooms: [], actions: [] };
