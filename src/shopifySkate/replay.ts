import {CAM_YAW_Q, Recorder, Replayer, isReplayFile, type ReplayFile} from '../replay';
import type {Input} from '../input';

type Point = [number, number, number];
type Aim = {x: number; y: number; z: number; set(x: number, y: number, z: number): unknown};

/** Everything BoneMan's runtime reads from the park when it places him: where
 * he stands and faces and the checkpoint he respawns at, in rider space, and
 * what he carries in. Stored exactly, so playback starts where the run did. */
export interface ParkEntry {
  position: Point;
  heading: [number, number];
  checkpoint: Point;
  /** A re-entry keeps the score and the inventory. */
  played: boolean;
  points: number;
  deaths: number;
  /** Fruit already picked on this map. */
  claimed: number[];
}

/** The Shopify park's part of a take, beside the main game's input streams. */
export interface ParkTake {
  v: 1;
  /** Shopify's map, as its `level` URL parameter names it. */
  map: string;
  entry: ParkEntry;
  /** Shopify placed him (a checkpoint or a portal) before this input frame. */
  placements: Array<[number, ParkEntry]>;
  /** A flip or grab press that brought its own direction: [frame, 0 flip or 1 grab, x, y]. */
  directions: Array<[number, 0 | 1, number, number]>;
  /** Frames before which the camera had not yet drawn him since he was
   * placed: the stick was not read against the screen. */
  blind: number[];
  /** Frames on which L2 board brake (`inventoryHeld`) was held. Optional for
   * backwards compatibility with older v1 takes. */
  brakes?: number[];
  /** His rider-space position after every TRAIL_EVERY-th input frame. Playback
   * compares itself with these to show where, if anywhere, it left the run. */
  trail: Array<[number, number, number, number]>;
  /** Moving colliders and stepping rails when the take began. Their motion
   * runs on Shopify's clock, which a take cannot rewind. */
  moving: number;
}

export interface ParkReplayFile extends ReplayFile {
  shopify: ParkTake;
}

export const TRAIL_EVERY = 30;
const MAX_LIST = 60 * 60 * 20;
/** The yaw grid's last step inside ±π. Its end points, ±3.1416, lie just
 * past ±π: an aim drawn at one reads back as the other, so a camera facing
 * straight down -Z was recorded 1.5e-5 rad from the aim the run used. The
 * take keeps to the steps inside, each of which reads back as itself. */
const YAW_END = Math.floor(Math.PI * CAM_YAW_Q);
const round = (value: number, places: number) => Math.round(value * places) / places;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isRecord = (value: unknown): value is Record<string, any> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPoint = (value: unknown, length: number) =>
  Array.isArray(value) && value.length === length && value.every(finite);

function isEntry(value: unknown): value is ParkEntry {
  return isRecord(value) && isPoint(value.position, 3) && isPoint(value.checkpoint, 3) && isPoint(value.heading, 2)
    && Math.hypot(value.heading[0], value.heading[1]) > .5 && typeof value.played === 'boolean'
    && finite(value.points) && finite(value.deaths) && Array.isArray(value.claimed) && value.claimed.length <= 1000
    && value.claimed.every((index: unknown) => Number.isInteger(index) && (index as number) >= 0);
}

/** In frame order, each frame no later than `lastFrame`. */
function framed(list: unknown, lastFrame: number, item: (entry: any[]) => boolean): boolean {
  if (!Array.isArray(list) || list.length > MAX_LIST) return false;
  let previous = 0;
  for (const entry of list) {
    if (!Array.isArray(entry) || !Number.isInteger(entry[0]) || entry[0] < previous || entry[0] > lastFrame || !item(entry)) return false;
    previous = entry[0];
  }
  return true;
}

/** A Shopify Skate take: the main game's replay boundary checks, then the park's own. */
export function isParkReplay(value: unknown): value is ParkReplayFile {
  if (!isReplayFile(value)) return false;
  const take = (value as Partial<ParkReplayFile>).shopify, frames = value.frames;
  return isRecord(take) && take.v === 1 && typeof take.map === 'string' && take.map.length > 0 && take.map.length <= 64
    && isEntry(take.entry) && Number.isInteger(take.moving) && take.moving >= 0
    && framed(take.placements, frames, entry => entry.length === 2 && isEntry(entry[1]))
    && framed(take.directions, frames - 1, entry => entry.length === 4 && (entry[1] === 0 || entry[1] === 1)
      && finite(entry[2]) && finite(entry[3]) && Math.abs(entry[2]) <= 1.5 && Math.abs(entry[3]) <= 1.5)
    && framed(take.trail, frames - 1, entry => entry.length === 4 && entry.every(finite))
    && Array.isArray(take.blind) && take.blind.length <= MAX_LIST
    && take.blind.every((frame, i, list) => Number.isInteger(frame) && frame >= 0 && frame < frames && (i === 0 || frame > list[i - 1]))
    && (take.brakes === undefined || (Array.isArray(take.brakes) && take.brakes.length <= MAX_LIST
      && take.brakes.every((frame, i, list) => Number.isInteger(frame) && frame >= 0 && frame < frames && (i === 0 || frame > list[i - 1]))));
}

/** The file name the main game gives a take, with the park's map in it. */
export function replayFileName(take: ParkReplayFile): string {
  return `replay-ShopifySkate-${take.shopify.map.replace(/[^\w-]/g, '')}-${take.date.replace(/[:.]/g, '-').slice(0, 19)}.json`;
}

/** Records BoneMan's fixed-step input in the park, and plays a take back. The
 * input streams are the main game's own; the park adds where each take and
 * placement began, the direction a press brought, and a position trail. */
export class ParkTakes {
  readonly recorder = new Recorder();
  readonly replayer = new Replayer();
  private take: ParkTake | null = null;
  private playing: ParkTake | null = null;
  private recorded = false;
  private nextPlacement = 0;
  private nextDirection = 0;
  private nextTrail = 0;
  private nextBlind = 0;
  private nextBrake = 0;
  /** Playback: whether the camera had drawn him before the frame just fed. */
  cameraSeen = true;
  /** The first trail point playback missed by more than a centimetre, in park metres. */
  divergence: {frame: number; distance: number} | null = null;
  /** The furthest playback has been from the trail so far, in park metres. */
  maxDistance = 0;

  constructor(private readonly parkMetres: number) {}

  get replaying(): boolean { return this.replayer.active; }
  /** Input frames in the take being recorded or played. */
  get frames(): number { return this.replaying ? this.replayer.total : this.take ? this.recorder.frames : 0; }
  /** The next input frame playback feeds. */
  get frame(): number { return this.replayer.frame; }
  get map(): string | null { return (this.playing ?? this.take)?.map ?? null; }

  /** A fresh take, from where the runtime has just placed him. */
  start(map: string, entry: ParkEntry, moving: number): void {
    this.recorder.start(`shopify-skate:${map}`, false);
    this.take = {v: 1, map, entry, placements: [], directions: [], blind: [], brakes: [], trail: [], moving};
  }

  /** Shopify moved him mid-take; playback places him there at the same frame. */
  place(entry: ParkEntry): void {
    if (this.take && !this.replaying) this.take.placements.push([this.recorder.frames, entry]);
  }

  /** Before a live tick. Rounds the stick, each press's direction and the
   * camera aim to the precision the take stores, so the run consumes exactly
   * what playback will feed, then records them, with whether the camera had
   * drawn him (`seen`). */
  record(input: Input, aim: Aim, seen = true): void {
    this.recorded = false;
    if (!this.take) return;
    const step = Math.round(Math.atan2(aim.x, aim.z) * CAM_YAW_Q);
    const yaw = Math.max(-YAW_END, Math.min(YAW_END, step)) / CAM_YAW_Q;
    aim.set(Math.sin(yaw), 0, Math.cos(yaw));
    input.moveX = round(input.moveX, 100);
    input.moveY = round(input.moveY, 100);
    const frame = this.recorder.frames;
    this.recorder.record(input, aim);
    if (this.recorder.frames === frame) return; // The take has reached its length.
    this.recorded = true;
    if (!seen) this.take.blind.push(frame);
    if (input.inventoryHeld) (this.take.brakes ??= []).push(frame);
    (['spin', 'grab'] as const).forEach((action, kind) => {
      const direction = input[`${action}Direction`];
      if (!input[`${action}Pressed`] || !direction) return;
      const x = round(direction.x, 100), y = round(direction.y, 100);
      input[`${action}Direction`] = {x, y};
      this.take!.directions.push([frame, kind as 0 | 1, x, y]);
    });
  }

  /** Playback: the placement due before the next input frame, if any. */
  placementDue(): ParkEntry | null {
    const placement = this.playing?.placements[this.nextPlacement];
    if (!placement || placement[0] !== this.replayer.frame) return null;
    this.nextPlacement++;
    return placement[1];
  }

  /** Playback: replace the live input with the take's next frame. False when
   * the take has ended; the recorded tuning has been restored by then. */
  feed(input: Input, aim: Aim): boolean {
    const take = this.playing;
    if (!take || !this.replayer.feed(input, aim)) {
      this.playing = null;
      return false;
    }
    const frame = this.replayer.frame - 1;
    this.cameraSeen = take.blind[this.nextBlind] !== frame;
    if (!this.cameraSeen) this.nextBlind++;
    const braking = take.brakes?.[this.nextBrake] === frame;
    input.inventoryHeld = braking;
    if (braking) this.nextBrake++;
    input.spinDirection = input.grabDirection = undefined;
    for (let next = take.directions[this.nextDirection]; next?.[0] === frame; next = take.directions[++this.nextDirection])
      input[next[1] ? 'grabDirection' : 'spinDirection'] = {x: next[2], y: next[3]};
    return true;
  }

  /** After a tick: extend the trail, or measure playback against it. */
  after(position: {x: number; y: number; z: number}): void {
    if (this.replaying) {
      const frame = this.replayer.frame - 1, point = this.playing?.trail[this.nextTrail];
      if (!point || point[0] !== frame) return;
      this.nextTrail++;
      const distance = Math.hypot(position.x - point[1], position.y - point[2], position.z - point[3]) / this.parkMetres;
      this.maxDistance = Math.max(this.maxDistance, distance);
      if (distance > .01 && !this.divergence) this.divergence = {frame, distance};
      return;
    }
    if (!this.recorded || !this.take) return;
    const frame = this.recorder.frames - 1;
    if ((frame + 1) % TRAIL_EVERY === 0)
      this.take.trail.push([frame, round(position.x, 1e4), round(position.y, 1e4), round(position.z, 1e4)]);
  }

  /** Start playing a validated take. The caller then places him at its entry. */
  begin(file: ParkReplayFile): void {
    this.stop();
    this.replayer.begin(file);
    this.playing = file.shopify;
    this.take = null;
    this.nextPlacement = this.nextDirection = this.nextTrail = this.nextBlind = this.nextBrake = 0;
    this.cameraSeen = true;
    this.divergence = null;
    this.maxDistance = 0;
  }

  /** End playback early, restoring the live tuning. */
  stop(): void {
    if (this.replayer.active) this.replayer.end();
    this.playing = null;
  }

  /** The take recorded so far, or null before BoneMan has played. */
  export(): ParkReplayFile | null {
    if (!this.take) return null;
    return {...this.recorder.export(), shopify: structuredClone(this.take)};
  }
}
