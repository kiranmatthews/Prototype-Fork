import { KING } from '../levels/king-tide';
import type { JointSpec } from './tideBones';
import type { Stood } from './tideSurface';

// WHAT WHOEVER MODELS A SKIN HAS TO KNOW of each of King Tide's rigs, besides what is in its table: what it is, how many triangles it is worth, which
// of its parts are squashed, what hangs where, and what of it is seen. The review page shows it, the exported files and pictures carry it along, the guide
// (docs/KING_TIDE_SKINNING.md) repeats it, and the fitting of a model without bones goes by `own`, `apart`, `hollow` and `eyes`. None of this is in the game.

/** The most triangles any model may have. */
export const LIMIT = 30000;

export interface RigNote {
  /** Triangles to ask a generator for. (It gives up to a tenth more than it is asked for, and our eyes come on top of that.) */
  readonly budget: number;
  /** How many of it are in the picture at once, at the most. */
  readonly many: number;
  /** What it is, for whoever draws it: this goes along with its pictures. */
  readonly what: string;
  /** What of it is squashed and drawn out; what stands or is held in its sockets; and what of it the player sees. */
  readonly squash: string; readonly holds: string; readonly seen: string;
  /** It is looked down on, and much the same from all sides: one picture of it, at a slant from above, says more than four of its sides. */
  readonly above: boolean;
  /** Joints that turn on their own: they can only do so if what they move is a thing by itself. */
  readonly own: readonly string[];
  /** It goes to pieces, and every piece belongs to one joint alone: a model of it that is one skin is cut up, and these of our own faces are put in where it is raw. */
  readonly apart: readonly string[] | null;
  /** It is worn: whether this part of it is shut from below or open, nobody ever sees. */
  readonly hollow: string | null;
  /** What of our own can be put into a model that has nothing of the kind, or has it all of one piece: its eyes, which act; and what lies round them, on to which eyes that somebody has painted may spill. */
  readonly eyes: readonly string[]; readonly round: readonly string[];
  /** Its top is stood on: level and bare, so far out from the middle, or the player stands in what is there. (A little less than the solid it is taken for, for its edge is worn round.) */
  readonly stood?: Stood;
}

type Told = Partial<Pick<RigNote, 'many' | 'above' | 'own' | 'apart' | 'hollow' | 'eyes' | 'round' | 'stood'>>;
const note = (budget: number, what: string, squash: string, holds: string, seen: string, more: Told = {}): RigNote => ({ budget, what, squash, holds, seen, many: 1, above: false, own: [], apart: null, hollow: null, eyes: [], round: [], ...more });
/** What is stood on of a log, and what is said of that. */
const log = ({ r }: { readonly r: number }): Stood => ({ top: 0, reach: r - .1, edge: r }), LOG = log(KING.stool), THRONE = log(KING.throne), bare = ({ reach }: Stood): string => `keep the top bare and level, at 0, out to ${reach.toFixed(2)} m from there on every side`;
/** A piece of his crown. */
const piece = (budget: number, what: string, seen = 'Both faces: the hollow one looks at his head.'): RigNote => note(budget, `${what} Washed up: bleached by the sun, scratched and chipped.`, 'Nothing. It bends in the middle, by two bones.', 'Nothing. Its foot, at the origin, stands in the band: the lowest hand\'s breadth is never seen.', `${seen} It flies off end over end, and lies flat or floats for the rest of the round.`);

const NOTES: Readonly<Record<string, RigNote>> = {
  king: note(26000, 'A sea ogre, chief of whatever the tide leaves behind. Blue-grey hide, darker on hands and feet; a huge pale belly; four fingers and four toes; heavy dark brows that jut out like a ledge, a broad dark nose, small round ears, a jaw like a shovel with two tusks standing up out of it. Round his neck a rope of old net floats, round his hips half a torn sail, tied with rope. Bald, bare-headed, nothing in his hands. He is no human and has no human skin. No feathers, leaves or grass, no masks, skulls or carved faces, no paint and no lines on his face.',
    'Hips, chest, belly and skull; both cheeks; every half of an arm and a leg, and the big toes. The belly most of all: it goes on wobbling after he has stopped.',
    'Nine pieces of his crown and its band round the skull, his staff in either fist, a coconut between the palms. The player lands on socket_crown and on socket_navel, and spins at socket_belly.',
    'From the front and well above: skull, face, shoulders, belly. His back when he goes away; his soles and the underside of his chin in the last round, when he floats on his back.',
    { own: ['eye_l', 'eye_r', 'lid_l', 'lid_r', 'squint_l', 'squint_r', 'floats_l', 'floats_c', 'floats_r', 'knot'], eyes: ['eye', 'pupil', 'lid'], round: ['skull', 'cheek'] }),
  staff: note(5000, 'A channel marker that the sea has torn loose: a round, slim, straight pole in faded bands of cream and moss green, with barnacles at its foot; near the top an open cage of four bent bars and a hoop, an old metal bell hanging free in it; and over that a cone, its point up.',
    'Nothing. The pole bends over five bones, and hums when it strikes.', 'Nothing. His fists take it anywhere in its lower 3.3 m: keep that stretch round, and no more than .13 m from its middle. The tip sticks in the log.', 'All of it, and the head most: it is what the player watches.', { own: ['bell'] }),
  band: note(2000, 'An old lifebelt, cream, with four faded slate-blue bands, and rope lashed round it in four places.', 'All of it at once, with his skull.', 'It lies round his skull; the pieces stand in it.', 'From above and in front. In the last picture of all it rolls over the sand on its rim, and is worn by a grom.', { above: true }),
  crown_01: piece(1500, 'The nose of a longboard, snapped off, cream with a slate-blue stripe down the middle of both faces.'), crown_02: piece(1200, 'A wooden paddle, the end of its blade faded rose.'), crown_03: piece(1500, 'A swim fin of faded lilac rubber with two slate ribs, its heel at the foot.'),
  crown_04: piece(1500, 'Half a skateboard, slate, snapped across, one truck with its two cream wheels still on it.'), crown_05: piece(800, 'A small surfboard fin, pale grey-green.', 'It is the one over his nose, and the last to go: its side is seen.'), crown_06: piece(1200, 'A corner torn off a foam bodyboard, faded rose with two cream lines.'),
  crown_07: piece(1200, 'The lower half of a broken oar: a grey shaft with a rope grip, and a cream blade that ends in splinters.'), crown_08: piece(1200, 'A water ski, cream, its tip bent forward, with a moss-green binding.'), crown_09: piece(1500, 'The tail of a surfboard, snapped off, pale grey with a dark stripe, one slate fin standing on it.'),
  heap: note(8000, 'Three humps of wet sand, and on them what came in with the tide: a crate, a keg, a coil of rope, driftwood, two floats, an old tyre, a rag. Every thing apart from the others.', 'Three humps of sand, which breathe with him and then slump, and eight lumps of it.', 'Nothing.', 'From the front and above, for the first five seconds of the fight and never again: do it last, or leave it grey.', { apart: [] }),
  grom: note(5000, 'A small round sea creature, half frog, half seal: sea-green, darker over the back, a pale belly, flippers for hands and feet, a short tail with two flukes, a low fin on its back, a wide mouth with one tooth. Bare-headed.',
    'Hips, chest, skull and mouth, and a great deal: stamped flat it is a third as high and half as wide again.', 'Its hat, on socket_headgear, pushed back so that the eyes show.', 'From above and in front: hat, eyes, flippers. A finger\'s breadth on the screen: large shapes, plain colours.', { many: 3, own: ['eye_l', 'eye_r', 'lid_l', 'lid_r'], eyes: ['eye', 'pupil', 'glint', 'lid'], round: ['body'] }),
  hat_bucket: note(1500, 'A bucket hat of thick cream canvas with a faded blue band, its brim hanging down all round. Round and soft, nothing sharp on it.', 'The crown of it; the brim flaps on four bones.', 'Nothing.', 'From straight above. Round and soft, and nothing sharp on it: it says "jump on me".', { many: 3, above: true, hollow: 'crown' }),
  hat_urchin: note(2500, 'The shell of a sea urchin, worn as a hat: a dark violet dome with long, straight, thick spines all over it, pale at their tips.', 'The dome, and the spines in two lots: they bristle before it lunges.', 'Nothing.', 'From straight above. All spines, from every side: it says "not on me".', { many: 3, above: true, hollow: 'dome' }),
  stool: note(4000, 'A thick tree trunk, sawn off level and long in the weather: a flat pale top with broad growth rings, grey bark in large plates, two dark ropes round it close under the rim. Below the ropes it is dark, wet and green.',
    'All six wedges together, when something lands on it.', `Nothing. It hangs from the middle of its top, which is the origin and is stood on: ${bare(LOG)}. A light goes round its rim: no bark further out than ${LOG.edge!.toFixed(2)} m close under the top.`, 'The top, always, and the upper 1.6 m of the side. What is below lies in the sand or under water. The raw faces, for a second, when it breaks.', { many: 9, above: true, apart: ['split'], stood: LOG }),
  throne_log: note(3500, 'A thick slice of a tree trunk, sawn off level and long in the weather: a flat pale top with broad growth rings, grey bark in large plates, two dark ropes round it close under the rim.', 'All six wedges together.', `Nothing. The middle of its top is the origin, and is stood on as well: ${bare(THRONE)}.`, 'The side and the rim. The top only once he is off it.', { many: 3, above: true, apart: ['split'], stood: THRONE }),
  coconut: note(1200, 'A coconut in its husk: brown, ribbed from end to end, a small tuft of fibres at the top.', 'All four quarters together, as it leaves his hands.', 'Nothing.', 'All of it, turning; and the white inside for half a second.', { many: 3, above: true, apart: ['meat', 'edge'] }),
};
export const handoff = (id: string): RigNote => NOTES[id] ?? note(1500, '', '', '', '');

/** What is to be said of how many triangles a model has: `bad`, and the game does not take it. `ours`: so many of them are our eyes, or the raw faces inside of what breaks; they count as well. (What is cut into pieces has more of them afterwards.) `budget`: what to ask for, where that is no rig's. */
export function amount(id: string, all: number, ours = 0, budget = handoff(id).budget): { readonly kind: '' | 'odd' | 'bad'; readonly text: string } {
  const [n, most, ask] = [all, LIMIT, budget].map(v => v.toLocaleString('en-US')), of = ours ? `, ${ours.toLocaleString('en-US')} of them ${handoff(id).eyes.length ? 'our eyes' : 'ours'}` : '';
  return all > LIMIT ? { kind: 'bad', text: `${n} triangles${of}: ${most} is the most the game takes, and it is not worn. Make it again and ask for ${ask}${ours && all - ours <= LIMIT ? '; or' : '.'}` }
    : all - ours > budget * (handoff(id).apart ? 1.6 : 1.25) ? { kind: 'odd', text: `${n} triangles${of}: more than it is worth. ${ask} would do.` } : { kind: '', text: `${n} triangles of at most ${most}${of}.` };
}

/** What kind of joint it is, in words for people: a leaf is what squashes. */
export const role = (j: Pick<JointSpec, 'kind'>): 'root' | 'bone' | 'leaf' | 'socket' => j.kind === 'vol' ? 'leaf' : j.kind;
