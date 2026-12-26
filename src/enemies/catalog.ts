import { ENEMY_KINDS, type EnemyKind } from './types';

type Movement = 'lane' | 'post' | 'radius' | 'leap' | 'pool';
type Rig = 'grunt' | 'spiker' | 'turtle' | 'charger' | 'hopper' | 'floater' | 'sentry' | 'spinner'
  | 'moa-clean' | 'carrier' | 'marlin' | 'tribal-guardian' | '../temple-night/tiki-head';

function foe(name:string, rig:Rig, start:string, movement:Movement, range:number, speed:number, counter:string, timed=false) {
  return { name, rig, start, movement, range, speed, counter, timed };
}

/** One vocabulary for the level loader, placement palette, inspector and motion lab.
 * A role can use a different performance on the same full-resolution provider rig. */
export const ENEMY_ROSTER = {
  grunt: foe('Coral Crab', 'grunt', 'patrol', 'lane', 5, 3,
    'Any attack. Stomp, then spin the flattened crab into a crate.'),
  spiker: foe('Bristleback', 'spiker', 'patrol', 'lane', 5, 3,
    'Spin or slide into its flank. The quills punish a stomp.'),
  turtle: foe('Mossback', 'turtle', 'patrol', 'lane', 4, 2.4,
    'Any attack flips it. Bounce on the belly or spin the shell away.'),
  charger: foe('Russet Bull', 'charger', 'patrol', 'lane', 9, 4.5,
    'Strike before the rush, or step aside and punish the skid.'),
  hopper: foe('Spring Frog', 'hopper', 'crouch', 'lane', 5, 3.4,
    'Spin through a hop or land on its back while it crouches.'),
  floater: foe('Violet Watcher', 'floater', 'hover', 'lane', 5, 3,
    'Jump-spin the eye or catch it at the bottom of its dive.', true),
  sentry: foe('Ember Sentry', 'sentry', 'track', 'post', 0, 0,
    'Move after the lens locks. Crates block the shot. Any hit breaks the turret.', true),
  spinner: foe('Brass Whirler', 'spinner', 'out', 'post', 0, 0,
    'Wait for the blades to fold, then hit the hub.', true),
  moa: foe('Moa', 'moa-clean', 'patrol', 'lane', 3, 1.45,
    'Dodge the peck. Spin or stomp it while it recovers.'),
  carrier: foe('Cargo Bot', 'carrier', 'patrol', 'lane', 4, 2,
    'Break its box first or attack from behind or above. Watch for a lit fuse.'),
  leaper: foe('Harbour Marlin', 'marlin', 'under', 'leap', 3, 0,
    'Watch the spout. Spin the fish or land on its back as it turns over.', true),
  snapper: foe('Reef Snapper', 'grunt', 'watch', 'post', 0, 0,
    'Raised claws guard the front. Stomp, flank it, or bait the snap and spin.'),
  ironback: foe('Ironback', 'turtle', 'patrol', 'lane', 3.5, 2.1,
    'Stomp the shell. A spin makes it tuck in and stop for an easier landing.'),
  burrower: foe('Sandspine', 'spiker', 'buried', 'post', 0, 0,
    'Keep off the trembling sand. Slide under the quills after it pops up.'),
  hunter: foe('Trail Hunter', 'tribal-guardian', 'watch', 'radius', 7, 3.6,
    'Break sight or bait the committed swipe. Spin, slide or stomp.'),
  mortar: foe('Cinder Mortar', 'sentry', 'track', 'post', 0, 0,
    'Leave the marked landing spot. Its lob clears low cover. Hit the gun.', true),
  diver: foe('Plummet', 'floater', 'perch', 'lane', 4, 2.8,
    'Sidestep the diving rotor. Stomp or spin the grounded machine.'),
  sweeper: foe('Razor Reel', 'spinner', 'low', 'lane', 3, 2.1,
    'Jump the low sweep, duck the high sweep, or attack the folded hub.', true),
  pouncer: foe('Thunder Toad', 'hopper', 'watch', 'radius', 6, 7.5,
    'Dodge its landing and jump the shock ring. Spin in flight or stomp it at rest.'),
  skimmer: foe('Ripplefin', 'marlin', 'swim', 'pool', 3.3, 2.65,
    'Watch the raised sail. Jump the rush, or spin in the air as it passes.'),
  shade: foe('Hushwing', 'floater', 'roost', 'radius', 9, 5.5,
    'It follows when your back is turned. Face it to freeze it, then spin.'),
  keeper: foe('Ember Idol', '../temple-night/tiki-head', 'watch', 'post', 0, 0,
    'Spin the ringed shot back. Hit the idol while its eyes go dark.'),
} as const satisfies Record<EnemyKind, ReturnType<typeof foe>>;

export const ENEMY_NAMES = Object.fromEntries(ENEMY_KINDS.map(kind => [kind, ENEMY_ROSTER[kind].name])) as Readonly<Record<EnemyKind,string>>;

/** Authored as a grunt skin for compatibility with Tribal Run. */
export const TRIBAL_VARIANT = foe('Tribal Guardian', 'tribal-guardian', 'patrol', 'lane', 2, 2.4,
  'Spin, slide or stomp. Watch the planted turn at each end.');
export const BOARD_OPPONENTS = {
  grindosaurus: {name:'Grindosaurus', counter:'Grind from one end of its spine to the other. Stay off the shell.'},
  angryball: {name:'Angry Ball', counter:'It brakes before turning. Spin, slide or jump onto its crown.'},
} as const;
export function enemyThumbnail(kind:EnemyKind | keyof typeof BOARD_OPPONENTS, guardian=false):string {
  return `${import.meta.env.BASE_URL}enemies/icons/${guardian?'guardian':kind==='moa'?'moa-clean':kind}.png`;
}
