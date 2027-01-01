import type { CustomComponent, CustomLevelData } from '../level';
import type { BonusCourse } from './bonus-course-kit';

/** Source-owned image allowlist; editor data cannot request arbitrary URLs. */
const NIGHTWORKS_ART: Record<string,{file:string;unlit?:boolean;cutout?:boolean;repeat?:boolean}> = {
  'night-quarry-slate': {file:'nightworks-bonus/slate.webp',repeat:true},
};
export const NIGHTWORKS_TEXTURE_KINDS=Object.keys(NIGHTWORKS_ART);
export const nightworksArt=(kind:string|undefined)=>kind&&Object.prototype.hasOwnProperty.call(NIGHTWORKS_ART,kind)?NIGHTWORKS_ART[kind]:undefined;

type Kind = NonNullable<CustomComponent['kind']>;

/** The Fuse Store. Turn back off the match to load the fuse before it
 * burns through. Then use the saved springboard on the lowered switch.
 * Both lifts and the last stone keep Torchlight Trouble's eight-beat clock. */
export function createNightworksBonus(name: string): BonusCourse {
  const components: CustomComponent[] = [];
  const round = 8 * 28 / 60;
  const spring = 21, descent = 22, fuse = 23;
  const add = (c: CustomComponent): void => { components.push(c); };
  const rock = (nm: string, x: number, y: number, width: number, height: number): void =>
    add({ t: 'platform', dkind: 'nightplateau', p: [x, y - height / 2, 0], s: [width, height, 8], grp: 1, nm });
  const torch = (x: number, y: number, rise = 1.8): void =>
    add({ t: 'torch', p: [x, y, -2.6], rise, w: .95, grp: 1, nm: 'Landing torch' });
  const fruit = (x: number, y: number): void => add({ t: 'wumpa', p: [x, y, 0], grp: 2 });
  // On the parent's scales, the boxes line the far rim. Keep the fitted
  // stone clear of their front faces throughout the ride, within spin reach.
  const lift = (nm: string, x: number, y: number, amp: number, phase: number): void =>
    add({ t: 'mover', dkind: 'nightsteppingrock', p: [x, y, 1.66], s: [6.6, 4.1, 5], axis: 'y',
      amp, phase, speed: 2 * Math.PI / round, lit: true, grp: 1, nm });
  const box = (nm: string, kind: Kind, x: number, y: number, z = 0, grp = 2): void =>
    add({ t: 'crate', kind, p: [x, y, z], grp, nm, ...(grp !== 2 && kind !== 'bang' ? { outline: true } : {}) });

  // Spin through two heights on solid ground, then do it on the way up.
  rock('The lower hearth', -3.5, 0, 18, 5);
  torch(-9, 0); torch(3, 0);
  box('Kindling foot', 'wood', 0, 0);
  box('Kindling cap', 'wood', 0, .96);
  fruit(4.1, 1.4); fruit(6.2, 2.7);
  lift('The lamplighter', 10.5, 2, 2.4, Math.PI / 2);
  box('Lower wick', 'wood', 10.2, 1, -1.42);
  box('Raise the springboard', 'bang', 10.2, 3.4, -1.42, spring);
  box('Lantern life', 'life', 10.2, 5.8, -1.42);
  fruit(11.35, 2); fruit(11.35, 3.6); fruit(11.35, 5.2);
  fruit(13, 5.8); fruit(15, 7);

  // Follow the fruit back left on the TNT rebound. Only a high spin
  // can ring the bell. The torch below it marks safe ground to wait on.
  rock('The fuse bench', 29.5, 4, 28.5, 7);
  torch(17.4, 4); torch(40.8, 4);
  box('Load the fuse', 'bang', 18.25, 12.24, -1.45, fuse);
  fruit(21.4, 6.45); fruit(21, 7.95); fruit(19.95, 9.3); fruit(18.8, 10.65);
  // Each outline is one step above the flame and outside the spin lane.
  // Leaving them ghosted until after the blast loses both for this run.
  box('The match', 'tnt', 21.5, 4);
  box('Fuse tail', 'tnt', 22.7, 5.5, -2.4);
  box('Fuse climb 1', 'tnt', 24.95, 7.73, -2.65);
  box('Fuse climb 2', 'tnt', 27.35, 9.83, -2.65);
  box('Fuse climb 3', 'tnt', 29.9, 11.78, -2.55);
  box('Fuse head', 'tnt', 32.6, 13.45, -2.04);
  box('First fuse pocket', 'wood', 24.95, 10.25, -2.65, fuse);
  box('Second fuse pocket', 'wood', 27.35, 12.35, -2.65, fuse);
  torch(27.35, 4, 1.1);
  fruit(24.95, 5); fruit(27.35, 5); fruit(29.9, 5);

  // The last blast reaches both supports but misses the switch. It drops
  // two box heights, just in reach of a stripe bounce, double jump and spin.
  box('Springboard foot', 'wood', 35, 4, 0, spring);
  box('Springboard stripe', 'multihit', 35, 4.96, 0, spring);
  box('Lower support', 'wood', 35, 13);
  box('Upper support', 'wood', 35, 13.96);
  box('Light the descent', 'bang', 35, 14.92, 0, descent);
  fruit(35, 8); fruit(35, 10); fruit(35, 11.5);
  fruit(42, 5.5); fruit(44.1, 6.7);

  // The return lift reverses the opening lesson. Staying on past the
  // natural dismount earns the low life. The landing stays put for a retry.
  lift('The snuffer', 48.5, 1.5, 3, -Math.PI / 2);
  box('Upper lantern', 'wood', 48.2, 5, -1.42, descent);
  box('Middle lantern', 'wood', 48.2, 2.55, -1.42, descent);
  box('Ember life', 'life', 48.2, .1, -1.42, descent);
  fruit(49.4, 4.4); fruit(49.4, 2.6); fruit(49.4, .8);
  rock('The watch stone', 58.5, -1, 10, 5);
  torch(55.8, -1); torch(61.3, -1, 1.1);
  add({ t: 'phasepad', dkind: 'nightphaserock', p: [69, -1, 0], s: [5.5, 3.8, 5],
    cycle: round, beat: 0, amp: .75, grp: 1, nm: 'Six beats alight' });
  fruit(62.2, .4); fruit(64.7, 1.75); fruit(66.8, 1.25); fruit(70.6, .4);
  // Finish with the same airborne spin on the way off the blinking stone.
  box('Last coal', 'wood', 73.7, 1.35);
  fruit(75.6, 1.6); fruit(77.6, .35);
  rock('The last hearth', 82, -1, 16, 6);
  torch(76.8, -1, 1.1); torch(82.7, -1);
  add({ t: 'gate', p: [84, -1, 0], yaw: 90, grp: 1, nm: 'Return to the yard' });

  for (const z of [-.83, .83]) add({ t: 'wall', p: [41, -18, z], s: [120, 48, .6], invisible: true, grp: 3, nm: 'Side-view boundary' });
  add({ t: 'camnode', p: [-14, 0, 0], radius: 0, grp: 3 });
  add({ t: 'camnode', p: [98, -1, 0], radius: 0, grp: 3 });
  add({ t: 'camnode', p: [41, 6, 0], s: [120, 50, 18], cameraView: true, radius: 1, grp: 3, nm: 'Fuse Store side view',
    cameraPosition: [2, 8.2, 22], cameraTarget: [2, 5.6, 0], cameraFollowDistance: 26, cameraFollowTargetHeight: 5.3,
    cameraIntroDistance: 0, cameraFov: 49, cameraAspect: 1.3 });

  const data: CustomLevelData = {
    v: 1, name, spawn: [-6, .12, 0], killY: -14, hudMode: 'bonus', sky: 'night', keepPlayFog: true,
    gasTorches: true, ledgeAssist: .01, cameraAirLift: .85, components,
    // Keep the Fuse Store's fill light. The hanging switch sits higher than
    // the torches can light, silhouetted against the parent's night sky.
    atmosphere: {
      ambientSky: '#92b1ec', ambientGround: '#444255', ambientIntensity: 1.4,
      sunColor: '#b9d4ff', sunIntensity: 1.7, fillColor: '#e8b46f', fillIntensity: .6, shadowStrength: .68,
    },
    groups: [
      { id: 1, nm: 'Islands and fires', editorOnly: true }, { id: 2, nm: 'Boxes and fruit', editorOnly: true },
      { id: 3, nm: 'Camera and boundaries', editorOnly: true },
      { id: spring, nm: 'Build the springboard' }, { id: descent, nm: 'Light the descent' },
      { id: fuse, nm: 'Load the fuse' },
    ],
  };
  return { data, rooms: [], actions: [] };
}
