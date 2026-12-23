import * as THREE from 'three';
import type { Input } from '../input';
import { inputPrompts } from '../inputPrompts';
import type { Level } from '../level';
import type { Player } from '../player';
import { CoachBrain, type Memory, type Place, type Script } from './brain';
import { RollOn } from './roll';
import { CoachScreen } from './screen';
import { caption, captionLabel, clipFinder } from './speech';
import type { CoachLine } from './types';
import { CoachVoice } from './voice';
import type { CoachPad, CoachRider } from './watch';

/** One coached course: what is taught where, in which words. */
export interface CoachCourse {
  script: Script;
  lines: Readonly<Record<string, CoachLine>>;
  /** Seconds of each recording, and the folder they are in. */
  recordings: Readonly<Record<string, number>>;
  folder: string;
  /** Where he is along it. */
  place(position: { readonly x: number; readonly y: number; readonly z: number }): Pick<Place, 'at' | 'sideways'>;
  /** Lines worth having ready before anything else is fetched. */
  first: readonly string[];
  /** What is to be heard all round while he talks: told every drawn frame how far along the player is. */
  around?: () => { update(dt: number, at: number): void };
}

const HELD = ['jumpHeld', 'grabHeld', 'spinHeld', 'grindHeld'] as const, EDGES = ['jumpPressed', 'jumpReleased', 'grabPressed', 'spinPressed', 'grindPressed'] as const;

// A FRIEND ON THE SOFA NEXT TO YOU. His head (brain.ts) runs on the fixed clock, his voice and his pointing
// finger on the drawn one. He never touches the rider: when he plays a bit for you he does it with the same
// buttons, put in before the take is recorded, so a replay of the run needs no friend.
export class Coach {
  readonly brain: CoachBrain;
  readonly voice: CoachVoice;
  readonly screen = new CoachScreen();
  private readonly spot = new THREE.Vector3();
  private readonly mine: CoachPad & { moveAnalog: boolean } = { moveX: 0, moveY: 0, moveAnalog: false, jumpHeld: false, jumpPressed: false, jumpReleased: false,
    grabHeld: false, grabPressed: false, spinHeld: false, spinPressed: false, grindHeld: false, grindPressed: false };
  /** The friend's buttons went in this step, and the player's own are kept aside in `mine`. */
  private lent = false;
  private wasHolding = false;
  private rider: CoachRider | null = null;
  private readonly roll = new RollOn();
  /** Lessons behind him when the last frame was drawn. */
  private done = 0;
  private first = true;
  private readonly around: { update(dt: number, at: number): void } | null;
  private readonly stop: () => void;

  constructor(readonly level: Level, private readonly course: CoachCourse, memory: Memory, base: string) {
    inputPrompts.followHands(true); // he says the buttons that are under the hands, not those of a pad that lies beside them
    const clip = clipFinder(course.lines, course.recordings, course.folder, () => inputPrompts.family);
    this.voice = new CoachVoice(clip, base, id => { const line = id === null ? null : course.lines[id]; this.screen.say(line && caption(line, inputPrompts.family), line ? captionLabel(line, inputPrompts.family) : ''); });
    this.brain = new CoachBrain(course.script, this.voice, memory);
    this.around = course.around?.() ?? null;
    this.screen.prepare(['move', 'moveSide', 'jump', 'spin', 'grab', 'grind']);
    const fetchAll = (): void => { void this.voice.preload([...new Set([...course.first, ...Object.keys(course.lines)])]); };
    fetchAll();
    // Another pad in his hands: other recordings.
    let family = inputPrompts.family;
    this.stop = inputPrompts.subscribe(() => { if (inputPrompts.family !== family) { family = inputPrompts.family; fetchAll(); } });
  }

  /** Fixed step, before the take is recorded and before he moves: the friend's hands, while he has the controls. */
  lend(input: Input): void {
    const theirs = this.brain.driving;
    for (const key of [...HELD, ...EDGES] as const) this.mine[key] = input[key];
    this.mine.moveX = input.moveX; this.mine.moveY = input.moveY; this.mine.moveAnalog = input.moveAnalog;
    // Handed back in the middle of a held jump: let it go without leaping.
    if (!theirs && this.wasHolding && !input.jumpHeld) input.jumpCancelled = true;
    this.wasHolding = theirs?.jumpHeld === true;
    this.lent = theirs !== null;
    if (theirs) Object.assign(input, theirs, { moveAnalog: false });
    else if (this.rider) this.roll.help(input, this.rider);
  }

  /** Fixed step, once the world has moved. */
  step(dt: number, player: Player, input: Input): void {
    if (this.lent) { Object.assign(input, this.mine); this.lent = false; }
    if (this.first) { this.first = false; this.brain.hands.reset(); this.roll.reset(); }
    this.rider = player.coachRider;
    this.roll.watch(this.rider);
    this.brain.step(dt, player.coachRider, this.mine, { ...this.course.place(player.pos), board: this.level.lostBoard?.waiting !== true, saves: this.level.checkpoints.reduce((n, c) => n + Number(c.active), 0) });
  }

  /** How long this frame is, in his world: he slows it where a button is hard to hit. */
  scaleTime(dt: number): number { return dt * this.brain.scale; }

  /** Every drawn frame. `paused` keeps his place in a sentence; `hidden` clears the picture. */
  frame(dt: number, paused: boolean, hidden: boolean): void {
    // (The gate takes the picture away in the middle of his last sentence. He finishes it over the way out.)
    const leaving = this.rider?.state === 'finished' && this.voice.speaking;
    this.voice.update(dt, paused || hidden && !leaving);
    if (this.rider && !paused && !hidden) this.around?.update(dt, this.course.place(this.rider.position).at);
    if (this.brain.results.size !== this.done) { if (this.brain.results.size > this.done) this.screen.cheer(); this.done = this.brain.results.size; }
    this.screen.show(hidden ? null : this.brain.cue);
    this.screen.frame(dt, hidden || paused);
  }

  /** With the frame's own camera, just before the picture is drawn. */
  place(camera: THREE.Camera, player: Player, dt: number): void {
    const { sideways } = this.course.place(player.renderPosition);
    // Beside his head from behind; over his shoulder in the side view, clear of where he is going.
    this.spot.set(sideways ? -1 : 1.3, sideways ? 2.7 : 1.45, 0).add(player.renderPosition);
    this.screen.place(camera, this.spot, sideways ? -1 : 1, dt);
  }

  /** The run again from its first step (the Level is the same one). */
  restart(): void { this.voice.forget(); this.brain.restart(); this.screen.say(null); this.first = true; }

  dispose(): void { this.stop(); inputPrompts.followHands(false); this.voice.dispose(); this.screen.dispose(); }
}
