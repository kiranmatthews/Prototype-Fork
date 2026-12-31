import type { CustomComponent, CustomLevelData } from '../level';
import { arrangeCumulusCrates } from './skystream-bonus-crates';

// The low line follows the falling cloud banks all the way to the gate.
// The three halos above it are an optional flight, like the cuts on Skystream.
export const SKYSTREAM_BONUS_ISLANDS = [
  { left: -11, right: 1, top: 180, depth: 8.4, name: 'Cloudhead' },
  { left: 4.2, right: 15, top: 177.6, depth: 7.8, name: 'Pearl halo' },
  { left: 18.4, right: 32, top: 169.2, depth: 9, name: 'Cloud eye' },
  { left: 35, right: 44, top: 166.5, depth: 7.2, name: 'Heavenfall' },
  { left: 47.4, right: 54, top: 163.5, depth: 7.6, name: 'Last flight' },
  { left: 58, right: 76, top: 161, depth: 9.4, name: 'Cloud sanctuary' },
];

const components: CustomComponent[] = [];
for (const [i, island] of SKYSTREAM_BONUS_ISLANDS.entries()) {
  const { left, right, top, depth, name } = island;
  const centre = (left + right) / 2, width = right - left;
  components.push({ t: 'platform', p: [centre, top - .09, 0], s: [width, .18, depth],
    cloudRoad: true, tex: 'solid', seed: 7301 + i * 1949, nm: name, grp: 1 });
  // A cloud has a landing surface but no side collision. Fill its volume
  // below the lip, leaving the same 25 cm landing allowance as a solid deck.
  const thickness = 6.2;
  components.push({ t: 'wall', p: [centre, top - thickness, 0], s: [width, thickness - .25, depth],
    invisible: true, nm: name + ' solid sides', grp: 1 });
}

arrangeCumulusCrates(components, SKYSTREAM_BONUS_ISLANDS);

// Follow the drop with scenery below and behind the silhouette. These extra
// density volumes never supply footing, even under the lowest landing.
for (const [i, [x, y, z, w, d]] of [
  [-22, 171, -32, 26, 18], [12, 169, -46, 31, 20], [42, 156, -34, 28, 18],
  [73, 154, -52, 32, 20], [103, 149, -26, 24, 16], [-6, 151, 20, 23, 16],
].entries()) components.push({ t: 'platform', p: [x, y - .09, z], s: [w, .18, d], cloudRoad: true,
  solid: false, tex: 'solid', seed: 11729 + i * 3761, nm: 'Distant floating cumulus bank', grp: 4 });

for (const z of [-.83, .83]) components.push({ t: 'wall', p: [31, 141, z], s: [104, 60, .6],
  invisible: true, nm: 'Bonus play plane', grp: 3 });
components.push(
  { t: 'zone', p: [31, 170.5, 0], s: [104, 1, 18], dir: 'E', grp: 3 },
  { t: 'camnode', p: [-16, 180, 0], radius: 5, grp: 3 },
  { t: 'camnode', p: [78, 161, 0], radius: 5, grp: 3 },
  { t: 'gate', p: [72, 161, 0], yaw: 90, nm: 'Cloud bonus return', grp: 3 },
);
export const SKYSTREAM_BONUS_LEVEL: CustomLevelData = {
  v: 1, name: 'Bonus: Cumulus Cache', spawn: [-8.5, 180.12, 0], killY: 149,
  hudMode: 'bonus', sky: 'clouds', keepPlayFog: true, jungleDepthFade: false, ledgeGrabs: false,
  atmosphere: { fogColor: '#eef4f6', fogNear: 90, fogFar: 440, drawDistance: 680,
    sunDirection: [-.34, .38, -.86], sunIntensity: 2.1, ambientIntensity: .85 },
  components, groups: [
    { id: 1, nm: 'Descending cloud landings' },
    { id: 2, nm: 'Flight trails and caches' },
    { id: 3, nm: 'Side-view bonus route', editorOnly: true },
    { id: 4, nm: 'Distant cumulus banks', editorOnly: true },
    { id: 5, nm: 'Cloud eye switch reveals the Heavenfall flight' },
  ],
};
