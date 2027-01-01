import type { ContactMaterial } from './playerSound';

// Routing and recording approval are separate. Null is a deliberately quiet
// event. Never turn a missing sound into a generic impact or a musical cue.
export const MATERIALS = [
  'concrete', 'asphalt', 'wood', 'metal', 'stone', 'dirt', 'grass', 'mud',
  'sand', 'water', 'snow', 'ice', 'rubber', 'cloud',
] as const satisfies readonly ContactMaterial[];

export const soundRoutes = new Map<string, string | null>([
  ['pad', 'skateTransition'], ['trampoline', 'crateBounce'], ['revert', 'skateTransition'],
  ['ropeCatch', 'ledgeGrab'], ['chainCatch', 'ledgeGrab'], ['manual', 'skateTransition'],
  ['bodySlam', 'crunch'], ['wallKick', 'footstep1'], ['rollRecovery', 'footstep2'],
  ['gate', 'lifeGet'], ['portal', 'woosh2'], ['truckGrind', 'grindLoop'], ['ropeSlide', 'grindLoop'],
  // Checkpoint activation already plays lifeGet in Level. New layers have
  // contact timing but no approved recording in the original library.
  ...['checkpoint','dash','dismount','flip','boardCatch','getUp','splash','swimExit',
    'stroke1','stroke2','windRush','swimWake','ropeGrip','chainGrip'].map(key => [key, null] as const),
]);
for (const material of MATERIALS) {
  for (const gait of ['walk','run']) {
    for (let i = 0; i < 3; i++) soundRoutes.set(material + '.' + gait + i, 'footstep' + (i + 1));
  }
  for (const action of ['palm0','palm1','fall','impact']) soundRoutes.set(material + '.' + action, null);
  soundRoutes.set(material + '.roll', 'skateLoop');
  soundRoutes.set(material + '.scrape', 'grindLoop');
}
for (const voice of ['grunt','yelp']) {
  for (let i = 1; i <= 3; i++) soundRoutes.set(voice + i, 'takeDamage');
}

// An approved recording may also be a region of a registered file. No
// replacement banks are installed. Aliases sharing a loop keep its phase.
export interface Cue { bank: string; start: number; duration: number; loop: boolean }
export const cues = new Map<string, Cue>();
export function resolveSound(name: string, channel?: string): string | null {
  if (cues.has(name)) return name;
  if (channel === 'wallride') return 'wallrideLoop';
  if (channel === 'body-drag' || channel === 'mud-rev') return null;
  return soundRoutes.has(name) ? soundRoutes.get(name)! : name;
}

// Start at the low-level lead-in just before the first transient.
// The brace recording's first strong click is 241 ms into the file.
// Keep the rise but put the click within two ticks of the visual tell.
// All offsets are source seconds, independent of the decoded sample rate.
export const attackOffset: Readonly<Record<string, number>> = {
  footstep1: .00817, footstep2: .01025, enemyBrace: .21258,
};
