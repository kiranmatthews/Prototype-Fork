import type { JointSpec } from './tideBones';

// WHAT WHOEVER MODELS A SKIN HAS TO KNOW of each of King Tide's rigs, besides what is in its table: how many triangles it is worth, which
// of its parts are squashed, what hangs where, and what of it is seen. The review page shows it, the exported files carry it along, the guide
// (docs/KING_TIDE_SKINNING.md) repeats it, and the fitting of a model without bones goes by `own` and `apart`. None of this is in the game.

/** The most triangles any model may have. */
export const LIMIT = 30000;

export interface RigNote {
  /** Triangles to ask a generator for. */
  readonly budget: number;
  /** How many of it are in the picture at once, at the most. */
  readonly many: number;
  /** What of it is squashed and drawn out; what stands or is held in its sockets; and what of it the player sees. */
  readonly squash: string; readonly holds: string; readonly seen: string;
  /** Joints that turn on their own: they can only do so if what they move is a thing by itself. */
  readonly own: readonly string[];
  /** It goes to pieces, and every piece belongs to one joint alone: a model of it that is one skin is cut up, and these of our own faces are put in where it is raw. */
  readonly apart: readonly string[] | null;
  /** What of our own can be put into a model that has nothing of the kind, or has it all of one piece: its eyes, which act. */
  readonly eyes: readonly string[];
}

type Told = Partial<Pick<RigNote, 'many' | 'own' | 'apart' | 'eyes'>>;
const note = (budget: number, squash: string, holds: string, seen: string, more: Told = {}): RigNote => ({ budget, squash, holds, seen, many: 1, own: [], apart: null, eyes: [], ...more });
/** A piece of his crown. */
const piece = (budget: number, seen = 'Both faces: the hollow one looks at his head.'): RigNote => note(budget, 'Nothing. It bends in the middle, by two bones.', 'Nothing. Its foot, at the origin, stands in the band: the lowest hand\'s breadth is never seen.', `${seen} It flies off end over end, and lies flat or floats for the rest of the round.`);

const NOTES: Readonly<Record<string, RigNote>> = {
  king: note(28000, 'Hips, chest, belly and skull; both cheeks; every half of an arm and a leg, and the big toes. The belly most of all: it goes on wobbling after he has stopped.',
    'Nine pieces of his crown and its band round the skull, his staff in either fist, a coconut between the palms. The player lands on socket_crown and on socket_navel, and spins at socket_belly.',
    'From the front and well above: skull, face, shoulders, belly. His back when he goes away; his soles and the underside of his chin in the last round, when he floats on his back.',
    { own: ['eye_l', 'eye_r', 'lid_l', 'lid_r', 'squint_l', 'squint_r', 'floats_l', 'floats_c', 'floats_r', 'knot'], eyes: ['eye', 'pupil', 'lid'] }),
  staff: note(5000, 'Nothing. The pole bends over five bones, and hums when it strikes.', 'Nothing. His fists take it anywhere in its lower 3.3 m: keep that stretch round, and no more than .13 m from its middle. The tip sticks in the log.', 'All of it, and the head most: it is what the player watches.', { own: ['bell'] }),
  band: note(2000, 'All of it at once, with his skull.', 'It lies round his skull; the pieces stand in it.', 'From above and in front. In the last picture of all it rolls over the sand on its rim, and is worn by a grom.'),
  crown_01: piece(1500), crown_02: piece(1200), crown_03: piece(1500), crown_04: piece(1500), crown_05: piece(800, 'It is the one over his nose, and the last to go: its side is seen.'), crown_06: piece(1200), crown_07: piece(1200), crown_08: piece(1200), crown_09: piece(1500),
  heap: note(8000, 'Three humps of sand, which breathe with him and then slump, and eight lumps of it.', 'Nothing.', 'From the front and above, for the first five seconds of the fight and never again: do it last, or leave it grey.', { apart: [] }),
  grom: note(5000, 'Hips, chest, skull and mouth, and a great deal: stamped flat it is a third as high and half as wide again.', 'Its hat, on socket_headgear, pushed back so that the eyes show.', 'From above and in front: hat, eyes, flippers. A finger\'s breadth on the screen: large shapes, plain colours.', { many: 3, own: ['eye_l', 'eye_r', 'lid_l', 'lid_r'], eyes: ['eye', 'pupil', 'glint', 'lid'] }),
  hat_bucket: note(1500, 'The crown of it; the brim flaps on four bones.', 'Nothing.', 'From straight above. Round and soft, and nothing sharp on it: it says "jump on me".', { many: 3 }),
  hat_urchin: note(2500, 'The dome, and the spines in two lots: they bristle before it lunges.', 'Nothing.', 'From straight above. All spines, from every side: it says "not on me".', { many: 3 }),
  stool: note(4000, 'All six wedges together, when something lands on it.', 'Nothing. It hangs from the middle of its top, which is the origin and is stood on: keep the top level, at 0, and 2.4 m round.', 'The top, always, and the upper 1.6 m of the side. What is below lies in the sand or under water. The raw faces, for a second, when it breaks.', { many: 9, apart: ['split'] }),
  throne_log: note(3500, 'All six wedges together.', 'Nothing. The middle of its top is the origin.', 'The side and the rim. The top only once he is off it.', { many: 3, apart: ['split'] }),
  coconut: note(1200, 'All four quarters together, as it leaves his hands.', 'Nothing.', 'All of it, turning; and the white inside for half a second.', { many: 3, apart: ['meat', 'edge'] }),
};
export const handoff = (id: string): RigNote => NOTES[id] ?? note(1500, '', '', '');

/** What kind of joint it is, in words for people: a leaf is what squashes. */
export const role = (j: Pick<JointSpec, 'kind'>): 'root' | 'bone' | 'leaf' | 'socket' => j.kind === 'vol' ? 'leaf' : j.kind;
