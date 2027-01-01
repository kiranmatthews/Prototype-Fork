import type { CustomComponent } from './level';
import type { SetPieceCue } from './setPieces';

type Point = CustomComponent['p'];
export type DeckAction = 'arrive' | 'withdraw' | 'temporary' | 'burst';

// A closed unit block, with the two triangles of its riding surface first.
// Keep the dimensions in s so a group scale, a handle and the inspector
// all use the same shape. The saved component is an ordinary native mesh.
const vertices = [
  -.5,-.5,-.5, .5,-.5,-.5, .5,.5,-.5, -.5,.5,-.5,
  -.5,-.5,.5, .5,-.5,.5, .5,.5,.5, -.5,.5,.5,
];
const indices = [
  3,7,6, 3,6,2, 0,1,5, 0,5,4, 0,3,2, 0,2,1,
  4,5,6, 4,6,7, 0,4,7, 0,7,3, 1,2,6, 1,6,5,
];
function same(values: number[] | undefined, template: number[]) {
  return values?.length === template.length && template.every((n,i) => n === values[i]);
}

export function isDeckBlock(c: CustomComponent) {
  return c.t === 'mesh' && same(c.vertices, vertices) && same(c.indices, indices);
}

export function deckBlock(size: Point = [6,1,6]): Omit<CustomComponent,'p'> {
  return {
    t: 'mesh', s: size, vertices: [...vertices], indices: [...indices],
    solidSides: true, sweptLanding: true, flatShading: true, grindTopTriangles: 2,
  };
}

/** Only offer the action switch on our simple blocks. An authored sculpture
 * may carry its own hinge, compound movement, scripted sound and debris. */
export function deckAction(c: CustomComponent): DeckAction | undefined {
  const cue = c.cue;
  if (c.t !== 'mesh' || !cue || !cue.zone || c.solid === false || c.invisible || c.copies ||
      c.turning || cue.from?.turn !== undefined || cue.to?.turn !== undefined ||
      cue.holds || (cue.from && cue.burst !== undefined) ||
      !isDeckBlock(c)) return;
  return cue.from ? cue.to ? 'temporary' : 'arrive' : cue.to ? 'withdraw' : 'burst';
}

function motion(action: DeckAction, old?: SetPieceCue): Partial<SetPieceCue> {
  if (action === 'burst') return { burst: 6 };
  const next: Partial<SetPieceCue> = { seconds: old?.seconds ?? .75, ease: old?.ease ?? 'slide' };
  if (action !== 'withdraw') {
    next.from = old?.from ?? { move: [0,-6,0] };
    next.hidden = old?.from ? old.hidden : true;
  }
  if (action !== 'arrive') {
    next.to = old?.to ?? { move: [0,-6,0] };
    next.gone = old?.to ? old.gone : true;
  }
  if (action === 'temporary') next.lasts = 3;
  return next;
}

export function setDeckAction(c: CustomComponent, action: DeckAction) {
  const cue = c.cue!;
  const next = motion(action,cue);
  for (const k of ['from','to','hidden','gone','lasts','burst','seconds','ease','back','leaves'] as const)
    delete cue[k];
  Object.assign(cue,next);
}

export function cueDeck(action: DeckAction, [x,y,z]: Point): Omit<CustomComponent,'p'> {
  const wall = action === 'withdraw', trap = action === 'burst';
  return {
    ...deckBlock(wall ? [6,4,1] : [6,1,6]),
    color: wall ? '#bf7350' : trap ? '#db8750' : '#589d9e',
    cue: {
      by: 'runner',
      zone: trap ? [x,y+1,z,6,1,6] : [x,y+.5,z+6,7,5,5],
      ...(trap && { delay: .65, shake: .5 }),
      ...motion(action),
    },
  };
}
