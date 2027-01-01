import type { CustomComponent, CustomLevelData } from '../level';
import type { BonusCourse } from './bonus-course-kit';

/** Source-owned image allowlist; editor data cannot request arbitrary URLs. */
const NIGHTWORKS_ART: Record<string,{file:string;unlit?:boolean;cutout?:boolean;repeat?:boolean}> = {
  'night-quarry-slate': {file:'nightworks-bonus/slate.webp',repeat:true},
};
export const NIGHTWORKS_TEXTURE_KINDS=Object.keys(NIGHTWORKS_ART);
export const nightworksArt=(kind:string|undefined)=>kind&&Object.prototype.hasOwnProperty.call(NIGHTWORKS_ART,kind)?NIGHTWORKS_ART[kind]:undefined;

type Kind = NonNullable<CustomComponent['kind']>;
type Knot = [number, number];

/** The Lantern Line. Pop onto the wick, drop into the trough, pop back
 * up. The three forks tell one story from left to right in the bonus view. */
export function createNightworksBonus(name: string): BonusCourse {
  const components: CustomComponent[] = [];
  const add = (c: CustomComponent): void => { components.push(c); };
  const fuse = 21, crown = 22;
  // The bonus camera remembers the last grounded height during a grind.
  // Keep the docks level and the bars between the tally and balance meter.
  const rock = (nm: string, a: number, b: number): void => {
    // The dedicated bar must win over the pointed grindable rim on entry.
    add({ t: 'platform', dkind: 'nightplateau', p: [(a+b)/2, -3, 0], s: [b-a, 6, 8],
      edgeGrinding: false, nm, grp: 1 });
  };
  const torch = (x: number, y: number, rise = 1.8): void =>
    add({ t: 'torch', p: [x, y, -2.65], rise, w: .95, grp: 3, nm: 'Landing torch' });
  const beacon = (x: number, y: number): void => {
    add({ t: 'decor', dkind: 'nightanchorrock', p: [x, y-2, -2.65], s: [2, 2, 2],
      scenerySolid: false, grp: 3, nm: 'Beacon crag' });
    torch(x, y, 1.25);
  };
  const fruit = (x: number, y: number): void => add({ t: 'wumpa', p: [x,y,0], grp: 2 });
  const box = (nm: string, kind: Kind, x: number, y: number, grp = 2, z = 0): void =>
    add({ t: 'crate', nm, p: [x,y,z], kind, exactCrateY: true, grp,
      ...(grp !== 2 && kind !== 'bang' ? { outline: true } : {}) });

  // The painted web uses exactly the bar's bends. Warm brass carries the
  // boxes and the blue line lets a missed transfer run out to the next dock.
  function rail(nm: string, path: Knot[], bypassFrom = Infinity): void {
    const [x,y] = path[0];
    add({ t: 'rail', nm, p: [x,y,0], pts: path.map(([a,b]) => [a-x,0,0,b-y]),
      wobble: .24, drive: 13, settle: 26, grp: 1 });
    function band(points: Knot[], warm: boolean) {
      if (points.length < 2) return;
      const vertices: number[] = [], indices: number[] = [];
      points.forEach(([a,b],i) => {
        vertices.push(a-x,b-y-.08,0, a-x,b-y-.42,0);
        const k = 2*i;
        if (k) indices.push(k-2,k-1,k, k,k-1,k+1);
      });
      add({ t: 'mesh', nm: nm+' · enamel', p: [x,y,.09], vertices, indices, solid: false, doubleSided: true,
        tex: 'solid', color: warm ? '#ffa331' : '#5186bb', emissive: warm ? '#9b3706' : '#102648', grp: 3 });
    }
    band(path.filter(([at]) => at <= bypassFrom), true);
    band(path.filter(([at]) => at >= bypassFrom), false);
  }

  rock('Lamplighter’s runway', -10, 20);
  torch(-6,0); torch(12,0);
  box('Runway pair', 'wood', 6,0); box('Runway pair', 'wood', 8.2,0);
  fruit(11,1.1); fruit(14,1.6);
  rail('First climb', [[15,.85],[26,1.6],[38,1.6],[51,-.65],[62,-.65],[73,.85]],38);
  box('First sparks', 'wood', 27,1.75); box('First sparks', 'wood', 29.3,1.75);
  beacon(36,.3);
  fruit(33,2.7); fruit(36,3.25); fruit(39,4.9); fruit(42,5.35);
  rail('High wick', [[43,3.2],[48,5.2],[59,5.2],[66,3.45],[71,2.5]]);
  box('Wick crate', 'wood', 50,5.35); box('Wick life', 'life', 52.3,5.35);
  box('Fill the fuse', 'bang', 56,5.35,fuse);
  fruit(61,5.65); fruit(65,4.65); fruit(69,3.8);

  // Run off the tongue without jumping. A deliberate pop takes the fast
  // bridge above the green switch and leaves the lanterns hanging below.
  rock('Twin fires', 70, 96);
  torch(75,0); torch(85,0);
  fruit(78,1.2); fruit(82,1.2); fruit(86,1.2);
  rail('Torch tongue', [[89,.85],[100,1.6],[109,3.4],[112,3.4]]);
  box('Tongue pair', 'wood', 96,1.5); box('Tongue pair', 'wood', 98.3,1.65);
  fruit(105,3.65); fruit(109,4.45); fruit(113,3.7); fruit(116,1.9);
  rail('Cold shortcut', [[118,4.85],[122,5.55],[132,5.55],[146,2.85]],118);
  rail('Firebox', [[113,1.15],[121,.35],[133,.35],[143,.85],[151,.85]]);
  box('Fire the lanterns', 'nitrobang', 124,.5);
  box('Firebox pair', 'wood', 128,.5); box('Firebox pair', 'wood', 130.4,.5);
  // A single live green charge. It can only reach the second switch via
  // both red outlines. The board passes safely outside all three blasts.
  box('Pilot light', 'nitro', 131,-3.1,2,-3);
  box('First lantern', 'tnt', 133.85,-3.5,fuse,-3);
  box('Second lantern', 'tnt', 136.7,-3.1,fuse,-3);
  box('First pendant', 'wood', 133.85,-5.6,fuse,-3);
  box('Second pendant', 'wood', 136.7,-5.2,fuse,-3);
  box('Light the crown', 'bang', 139.55,-2.65,crown,-3);
  fruit(136,1.6); fruit(140,1.85); fruit(144,1.95);

  rock('Crown approach', 146, 169);
  torch(152,0); torch(159,0,1);
  rail('Crown run', [[162,.85],[173,1.6],[178,1.6],[189,-.85],[201,-.85],[214,.85]],178);
  beacon(176,.3);
  fruit(173,2.7); fruit(176,3.25); fruit(179,4.9); fruit(182,5.35);
  rail('Lantern crown', [[183,3.2],[192,5.55],[201,5.55],[212,2.9]]);
  box('Crown left', 'wood', 193,5.7,crown);
  box('Crown life', 'life', 196.5,5.7,crown);
  box('Crown right', 'wood', 200,5.7,crown);
  fruit(204,5.85); fruit(208,4.9); fruit(212,3.9);

  // A last moving stone bar on the parent's eight-beat clock. Pop to
  // collect the two boxes over its middle, then catch the same stone.
  rock('West abutment', 210, 231);
  torch(217,0); torch(226,0,1);
  add({ t: 'rail', dkind: 'nightrockridge', nm: 'Pendulum rail', p: [243,.75,0], len: 24, yaw: 90,
    amp: .45, axis: 'y', speed: 2*Math.PI/(8*28/60), phase: 0, wobble: .22, drive: 13, settle: 26, grp: 1 });
  fruit(229,1.1); fruit(233,1.85); fruit(237,2.35); fruit(240,3.8);
  box('Last sparks', 'wood', 243,4.9); box('Last sparks', 'wood', 245.25,4.9);
  fruit(249,3.75); fruit(252,2.35);
  rock('East abutment', 255, 282);
  torch(259,0); torch(272,0);
  add({ t: 'gate', p: [273,0,0], yaw: 90, grp: 1, nm: 'Return to the yard' });

  for (const [x,y,w,h] of [[52,-19,39,25],[129,-22,52,30],[194,-20,38,29],[244,-17,23,21]])
    add({ t: 'decor', dkind: 'nightdistantarch', p: [x,y,-18], s: [w,h,10], color: '#788ebb',
      scenerySolid: false, grp: 3, nm: 'Night viaduct' });
  add({ t: 'zone', p: [135,0,0], s: [310,1,12], dir: 'E', sideOn: true, grp: 4, nm: 'Skate east' });
  for (const z of [-.83,.83]) add({ t: 'wall', p: [135,-35,z], s: [310,80,.6],
    invisible: true, containment: true, grp: 4, nm: 'Play plane' });
  const data: CustomLevelData = {
    v: 1, name, spawn: [0,.12,0], alwaysSkate: true, killY: -21, hudMode: 'bonus', sky: 'night',
    gasTorches: true, keepPlayFog: true, cameraAirLift: .75, components,
    atmosphere: {
      ambientSky: '#a6c6ff', ambientGround: '#554055', ambientIntensity: 1.6,
      sunColor: '#cee0ff', sunIntensity: 1.8, fillColor: '#ffba74', fillIntensity: .7, shadowStrength: .68,
    },
    groups: [
      { id: 1, nm: 'Rock and rail', editorOnly: true }, { id: 2, nm: 'Crates and fruit', editorOnly: true },
      { id: 3, nm: 'Torchlight and arches', editorOnly: true }, { id: 4, nm: 'Side view', editorOnly: true },
      { id: fuse, nm: 'Fill the fuse' }, { id: crown, nm: 'Light the crown' },
    ],
  };
  return { data, rooms: [], actions: [] };
}
