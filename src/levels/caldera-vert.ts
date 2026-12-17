import type { CustomComponent, CustomLevelData } from '../level';

/** The one skated surface of the fight: a straight vert half floating on the caldera lake.
 * It stays where it is in the level's own coordinates for the whole encounter. The colossus,
 * the lava and the sky move round it instead (src/boss/pipeRaft.ts), so the board always
 * rides the ordinary analytic halfpipe. */
export const CALDERA_PIPE = {
  /** Open ends at x = +-length / 2. */
  length: 48,
  /** Half the width of the flat. */
  flatHalf: 3,
  /** Transition radius; the copings stand this far above the flat. */
  radius: 5,
} as const;

const components: CustomComponent[] = [
  { t: 'vertramp', p: [0, 0, 0], vkind: 'half', yaw: 90, arc: 90,
    len: CALDERA_PIPE.length, w: CALDERA_PIPE.flatHalf, rise: CALDERA_PIPE.radius,
    invisible: true, nm: 'Basalt halfpipe · the encounter draws its hull' },
  // Victory completes on the colossus's defeat, not here. The gate only says where the results screen stands the rider: on the hull's floor, the lens looking down the pipe to where he fell.
  { t: 'gate', p: [0, 0, 0], yaw: 90, invisible: true, nm: 'Logical exit · the fight ends on the final blow' },
];

export const CALDERA_VERT_LEVEL: CustomLevelData = {
  v: 1, name: 'Caldera Vert · Uga Ha ku', encounter: 'caldera-colossus',
  spawn: [0, .12, 0], startWarpPad: false, killY: -90, alwaysSkate: true,
  hugeDropBail: false, wallPlants: false, ledgeGrabs: false, keepPlayFog: true,
  atmosphere: { backdrop: 'fog', fogEnabled: true, fogColor: '#2a0d0a', fogNear: 150, fogFar: 900, drawDistance: 1400,
    ambientSky: '#8a5a52', ambientGround: '#ff6a1f', ambientIntensity: 1.15,
    sunColor: '#ffd2a0', sunIntensity: 1.5, sunDirection: [-.35, .8, .5],
    fillColor: '#ff7a2a', fillIntensity: .55, shadowStrength: .7 },
  components,
};
