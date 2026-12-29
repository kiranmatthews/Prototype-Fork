import type * as THREE from 'three';

// KING TIDE: what his fight says of itself, once a fixed step. The encounter (tideEncounter.ts) writes one `TideScene`;
// everything that is seen of the fight (the king, his groms, the stools, the sea, the marks) is a `TidePart` that reads
// it and nothing else. No part is ever asked where anything is: whether a blow lands is settled before it is drawn, so a
// body can be posed again, or skinned, without moving a hit by a hair.
//
// All of it is in level space, in metres and seconds: +Y up, -Z up the screen and away from the lens. A body at yaw 0
// faces the lens (+Z), its left hand toward +X.

/** What he is doing; how long each of them takes and what is so of it is in tideTimes.ts. Rule: A BLOW LANDS AS ITS ACT BEGINS.
 * `slam`, `sweep`, `boom`, `pat`, `land`, `lob`, `thud`, `sitBoom`, `floatBoom` and `bounced` have their contact (or their release) at
 * t = 0; the swing that leads up to it is the last part of the act before, whose `span` is the whole of the warning. (But for the
 * first pat of a chain: his hand has to get there, and the `pat` event says when it has.) */
export type KingAct =
  /** Asleep under a heap of what the tide left. Then: sits up out of it, shakes, yawns. Then: on his feet, his staff pulled out of the sand. */
  | 'heap' | 'wake' | 'rise'
  /** On his feet, watching the rider: in the sand among the stools, or on one. */
  | 'idle'
  /** Between two stools, `from` one hollow to the `target`: belly over the rims, then through with a pop. */
  | 'squeeze'
  /** Staff up over his head for the stool whose middle is `target`; down, and either up again at once for the next (it stays in his `hand`), or its head is wedged there, he leaning
   * back on it and tugging. `freed`: it comes out, and he with it. */
  | 'slamUp' | 'slam' | 'wedged' | 'freed'
  /** Staff drawn back low; and once round, its head on the bearing `swing`. */
  | 'sweepUp' | 'sweep'
  /** Both arms up; both hands on his belly. */
  | 'boomUp' | 'boom'
  /** Spun in the belly: his own drum goes off, he goes round with it. */
  | 'spun'
  /** The staff will not come. He lets it be, kicks it, and holds his foot. */
  | 'giveUp'
  /** One hand on his belly: a leap to come. `count`: how many are still to come, this one with them. */
  | 'pat'
  /** Down on his haunches; in the air `from` where he was to the `target`, a knee-hugging ball at the top of it; down. */
  | 'crouch' | 'leap' | 'land'
  /** All the breath gone out of him: he sways on a sunken stool, his bare crown held at `openAt`. */
  | 'winded'
  /** Jumped on. */
  | 'crowned'
  /** In the water, `from` where his stool went down to the `target`, and out of it like a wet dog. */
  | 'flounder'
  /** On his backside, belly up, drumming the tide in. */
  | 'sit' | 'sitUp' | 'sitBoom'
  /** On his throne, his heels hanging over the ledge: at ease; a coconut over his head in both hands, or, with a `count` of 2, one in each; let go, the one on his `side` first
   * (`count`: how many he still has up there then, 1 or 0); leaning out on his `side` to look for the rider under him. */
  | 'throne' | 'lobUp' | 'lob' | 'peek'
  /** The stool under him has gone and he has not noticed; then he has, and falls. `count`: which drop, 1 to 3. `thud`: on his feet, on his seat, on the bare rock. */
  | 'dropped' | 'thud'
  /** Off the rock on his face, `from` there to the `target` in the water. */
  | 'topple'
  /** On his back in the race, stuck, all four limbs going, his navel over `at`. Arms up for a slap; slapped. */
  | 'afloat' | 'floatUp' | 'floatBoom'
  /** The rider has come down on his belly. `count`: 1 to BOUNCES. After the first and the third he goes under; the second and the fourth send him off along the lane; the last is the end of it. */
  | 'bounced'
  /** The tide takes him with it. Then: far out on a sandbank, he sits up, slaps his belly, waits, looks at it. */
  | 'swept' | 'marooned'
  /** The rider is dead: two slaps and the bell on his staff. */
  | 'laugh';

export interface KingState {
  /** Between his soles; under his seat when he sits; under his navel, on the waterline, when he floats. */
  readonly at: THREE.Vector3;
  yaw: number;
  act: KingAct;
  /** Seconds into it, and how long it is meant to take. `serial` goes up by one each time an act begins, the same one twice over too. */
  t: number; span: number; serial: number;
  readonly from: THREE.Vector3;
  readonly target: THREE.Vector3;
  /** The hand, or the way, an act goes. */
  side: 1 | -1;
  count: number;
  /** Bearing of the staff in a sweep (radians, as a yaw). */
  swing: number;
  /** What he looks at: the rider's middle, mostly. */
  readonly look: THREE.Vector3;
  /** What of him is open to the rider, where its middle (belly) or its top (crown, navel) is held, and for how long yet (s). */
  open: 'no' | 'belly' | 'crown' | 'navel';
  readonly openAt: THREE.Vector3;
  openFor: number;
  /** Pieces left on his crown: 9 to 0. One flies off as this goes down. */
  crown: number;
  /** The staff: under the heap with him, in his hands, wedged with its head at `staffHead` (the top of that stool), or left there for good (it goes with the tide). */
  staff: 'heap' | 'hand' | 'wedged' | 'left' | 'gone';
  readonly staffHead: THREE.Vector3;
  shown: boolean;
}

/** A grom goes from stool to stool at the rider. An urchin is a grom under a hat nobody can land on. */
export type GromKind = 'grom' | 'urchin';
export type GromAct = 'off'
  /** On the sleeping king, jumping up and down. */
  | 'perch'
  /** Up over a stool's rim, out of the water or off the sand. */
  | 'climb'
  | 'idle' | 'hop'
  /** Gathering for a lunge, its eyes going orange (`heat`); the lunge; and what comes of it. */
  | 'crouch' | 'lunge' | 'dizzy'
  /** Thrown up by a landing next door. */
  | 'tossed'
  /** Spun away over the sea; stamped flat. */
  | 'spun' | 'flat'
  /** The rider is dead. */
  | 'cheer'
  /** Left on the sand: a fin has it. */
  | 'gulped'
  /** Another has jumped on its spines: how everybody learns not to. */
  | 'yelp'
  /** The new king, in the end: the band drops over it; it pushes it back; it slaps its belly. */
  | 'heir';

export interface GromState {
  readonly id: number;
  kind: GromKind;
  act: GromAct;
  t: number; span: number; serial: number;
  /** Between its soles. */
  readonly at: THREE.Vector3;
  yaw: number;
  /** 0 plain .. 1 about to hurt. */
  heat: number;
}

/** What a rim says: nothing; get off this one; this one will throw you; be on one of these. */
export type Rim = 'plain' | 'danger' | 'chance' | 'call';
export interface StoolState {
  readonly id: number;
  readonly name: string;
  /** A log in the water, or one of the three his throne is made of. */
  readonly kind: 'log' | 'throne';
  readonly r: number; readonly tall: number;
  /** The middle of its top. */
  readonly at: THREE.Vector3;
  /** Leaning about +X and +Z (radians), and turned about its own length. */
  tiltX: number; tiltZ: number; turn: number;
  rim: Rim;
  /** 0..1: how plainly the rim says it; for `danger`, how near the blow is. */
  heat: number;
  /** Arcs of light round it: it can be spun away. 0..1. */
  arcs: number;
  /** 0 whole .. 1 about to go to pieces. */
  cracked: number;
  /** `away`: not in the picture. `broken`: in pieces since `t` seconds. `flying`: spun out from under him. */
  state: 'whole' | 'broken' | 'flying' | 'away';
  t: number;
  /** 0 fresh .. 1 about to be gone: somebody has stood on it for too long, or it is nearly at the end of its row and goes under there whoever is on it. Bubbles come up
   * round it from the first of it, and go along with it. */
  tired?: number;
}

export interface NutState {
  readonly id: number;
  state: 'off' | 'held' | 'air' | 'burst';
  t: number;
  readonly at: THREE.Vector3;
  readonly to: THREE.Vector3;
  spin: number;
}

/** A ring that runs out from (x, z): a low wall of sand, a swell over the water, or a splash that harms nobody. */
export interface WaveState {
  readonly id: number;
  kind: 'sand' | 'swell' | 'splash';
  x: number; z: number;
  /** Its front, how fast that goes, how deep and how high the part of it is that knocks a rider down, and where it dies (m). */
  r: number; speed: number; deep: number; tall: number; reach: number;
  hurts: boolean;
}

export interface WaterState {
  /** The surface, and what it was a step ago. */
  level: number; before: number;
  /** How fast it is running (m/s): the near row's way, +X; the far row goes the other. */
  race: number;
  /** 0 clear and shallow over the sand .. 1 dark, and deadly. */
  deep: number;
  /** Fins circling in it, 0..1; and in the end what they are fins of. */
  fins: number;
  /** While it comes in over the sand: how far down the arena its edge has got (z), or null. */
  front: number | null;
}

/** Drawn flat where something is about to come down, or on what is open. Gone as soon as it is not in the list. */
export interface TideMark {
  key: string;
  /** `danger`: a disc that closes in on its middle as `heat` goes to 1. `ripples`: jump on it. `arcs`: spin it. `edge`: the light that
   * runs over the stools ahead of a sweep, on the bearing `turn`; it says when, and hurts nobody, so it is white: what hurts is the staff, and that
   * is what glows. `foam`: washed over: stay off; at `heat` 0 it is only surf, and it is orange by the time he can get there. `aim`: where a coconut will
   * come down, as wide as it bursts. */
  kind: 'danger' | 'ripples' | 'arcs' | 'edge' | 'foam' | 'aim';
  readonly at: THREE.Vector3;
  r: number;
  heat: number;
  turn: number;
}

/** Under a rider who has been thrown: a ring at the height of what he should come down on, and a line up to him. `to`: the top of the stool the throw is taking him to
 * (or of what is open, when he makes for that), as things stand; null for a throw that goes straight up. */
export interface TidePlumb { on: boolean; readonly at: THREE.Vector3; y: number; over: boolean; to?: THREE.Vector3 | null; }

/** Something that happened in this step. Heard as well as seen. */
export type TideEventKind = 'boom' | 'pat' | 'slam' | 'wedge' | 'whoosh' | 'land' | 'thud' | 'kick' | 'throw' | 'hit' | 'crownOff' | 'sink' | 'break'
  | 'splash' | 'plunge' | 'nutBurst' | 'spunOut' | 'skip' | 'gromSpun' | 'gromFlat' | 'gromYelp' | 'gulp' | 'bandDrop' | 'pip' | 'tideIn' | 'tideOut' | 'squeezePop' | 'toe'
  /** The rider comes down on a part of him that counts for nothing, and is bounced off it; the rider is knocked off his feet. */
  | 'bounce' | 'knock'
  /** Air coming up over him where he goes along under water: ten of them a second, one after the other along his way. */
  | 'boil';
export interface TideEvent { kind: TideEventKind; readonly at: THREE.Vector3; /** 0..1 and a bit. */ power: number; }

export interface TideScene {
  time: number;
  /** 1 to 3, and 4 for the finale. */
  round: number;
  readonly king: KingState;
  readonly groms: readonly GromState[];
  readonly stools: readonly StoolState[];
  readonly nuts: readonly NutState[];
  /** Those running now. */
  readonly waves: WaveState[];
  readonly water: WaterState;
  readonly marks: TideMark[];
  readonly plumb: TidePlumb;
  /** Emptied at the start of every step. */
  readonly events: TideEvent[];
  readonly rider: { readonly at: THREE.Vector3; readonly v: THREE.Vector3; alive: boolean; supported: boolean };
  /** The empty band of his crown, once all nine pieces are off it and it has left his head. */
  readonly band: { state: 'off' | 'air' | 'rolling' | 'worn'; readonly at: THREE.Vector3; lean: number; turn: number };
}

/** Something that is seen of the fight. */
export interface TidePart {
  readonly root: THREE.Object3D;
  /** What it still has to load. A part draws something without it. */
  readonly ready?: Promise<void>;
  /** The fixed step has been: take it in. Whatever hangs, swings or settles is stepped here, with its own seeded dice. */
  update(dt: number, scene: TideScene): void;
  /** Draw it `alpha` of the way from the step before to the last one. */
  present(alpha: number, scene: TideScene): void;
  /** The start of a round: be as the scene says, at once, with no motion behind it. */
  cut(scene: TideScene): void;
  dispose(): void;
}
