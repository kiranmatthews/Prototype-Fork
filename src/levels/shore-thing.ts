import type { CustomGroup, CustomLevelData } from '../level';
import { BOARD, COURSE, GR } from './shore-thing-course';
import { SCENERY, setting } from './shore-thing-scenery';

/**
 * SHORE THING — the first level anybody plays. There are no waves today, so a friend takes you to skate an empty swimming pool in
 * the jungle, and everything the game needs you to know lies on the way there: run, spin, jump, then round the corner and seen
 * from the side two taps, a body slam through the roof of the cave your board has ended up in, getting on, getting off, a rail to
 * grind, and the two pools that share a ridge. On the far side of the hill there have been waves all along.
 *
 * The ground is in shore-thing-course.ts, what grows on it in shore-thing-scenery.ts, and what is said about it, line by line
 * and mistake by mistake, in src/coach/shore-thing.ts. See docs/SHORE_THING.md.
 */
const groups: CustomGroup[] = [
  { id: GR.ground, nm: 'Ground' }, { id: GR.boxes, nm: 'Boxes and fruit' }, { id: GR.water, nm: 'Water' }, { id: GR.play, nm: 'Things to use' },
  { id: GR.camera, nm: 'Camera and edges' }, { id: GR.dressing, nm: 'Scenery', editorOnly: true },
];

export const SHORE_THING_LEVEL: CustomLevelData = {
  v: 1, name: 'Shore Thing', spawn: [0, .12, 4], killY: -30,
  components: [...COURSE, ...SCENERY], groups,
  // Nothing is lost here: no clock is offered, a fall costs a walk, and he starts without his board (it lies in the cave).
  gentle: true, lostBoard: [...BOARD],
  // A second jump pressed against the fence has to be a jump, not a kick off it that throws him back the way he came.
  wallPlants: false,
  cameraRig: { camDist: 9.4, camHeight: 5.2, camPitch: 17, camFov: 57 }, cameraAirLift: .5, cameraLookAhead: 6,
  ...setting,
};
