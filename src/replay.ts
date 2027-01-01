// REPLAY: records the exact input the sim consumes — every fixed step since
// the last level load — plus the tuning it ran under. Exports as a small
// JSON for bug reports ("here's the run where it broke"); loading the same
// file replays it deterministically, in-game or headless.
//
// Faithfulness notes: the take starts AT level load, so playback = load the
// level, apply the recorded tuning, feed the frames. Deaths, checkpoint
// restarts, tuner drags mid-run, debug checkpoint warps (K/L: two button
// channels, carried out by the step they are recorded on) — all inside the
// take. The one exception is the 'Random' level, whose layout rolls fresh
// dice on every build. (Takes from before the warp channels have none: a warp
// made while they were recorded is not in them, and they go elsewhere.)
//
// Determinism rests on Player.simRand (see player.ts): every random number
// that reaches SIM state — the balance needle, trip launches, '?' crate
// rewards, the thrown deck's launch — comes from a PRNG reseeded to a fixed
// constant on level load, so the same inputs walk the same stream. Visual
// randomness stays on Math.random() precisely so that skipping particles
// (headless/lite) cannot shift the sim's draw order.
//
// The pad is not the only thing the sim reads. player.camDir — where the
// camera is aiming, flattened to XZ — is sampled on the RENDER clock and then
// consumed by the sim: the lip stall picks its balance stick axis from it, and
// in chase-cam mode the entire travel frame is derived from it. Sampled on the
// render clock, it is a different number at 144Hz than at 60Hz, so a take
// recorded on one display would not reproduce on another. It rides in the file
// as one quantised yaw per frame (`cy`), which is also why main.ts snaps
// camDir to that same 1e-4 rad grid before the sim ever sees it: recorded and
// consumed are then the same value by construction. Files without `cy` are
// older takes and simply keep using the live camera.
//
// The rider's drawn pose is not only presentation either: a wipeout's rag doll
// starts from it and his skin's clearance is measured on it, so playback must
// draw him exactly as the live run did. Two things used to differ. Whatever
// was played before the load left its pose, pose filters and clip clocks on
// him; Player.resetPresentationForTake starts all of them over wherever a take
// starts. And the course reveal poses him on the display's frames between the
// load and the first step; the take keeps the seconds of each of those passes
// since his presentation last started over (`startPoses`), and playback poses
// him the same just before its first step. Files without `startPoses` are
// older takes and start from the load as before.
//
// The articulated ragdoll starts from the visible pose. Record its sparse
// movement and recovery readings (`bails`) so differences in that pose can't
// steer playback. Older takes continue to read the live solver.

import { LEGACY_DRIVE_DEFAULTS, migrateParkDrive, sharedDriveKey } from './legacyParkTuning';
import { TUNING, PARK_CAMERA_DEFAULTS } from './tuning';
import {
  legacyCarveGripEndpointsFromRecord,
  setLegacyCarveGripReplayCurve,
} from './carveGrip';
import { setLegacyVisualSurfaceFrictionReplay } from './surfaceFriction';
import { setPaddleboardReplayPolicy, setLegacySwimmingReplay, WATER_POLICY, type WaterPolicy } from './swimming';
import { setTrampolineReplayPolicy, TRAMPOLINE_POLICY, type TrampolinePolicy } from './trampolineSurface';
import { setLegacySkateOverdriveReplay } from './skateOverdrive';
import { setLegacyFastSkateReplay } from './downhill/fastSkate';
import { setLegacyWallPlantPose, setLegacyWallPlantReplay } from './wallPlantPolicy';
import { SPIN_GLIDE_POLICY, setSpinGlideReplayPolicy, type SpinGlidePolicy } from './spinGlidePolicy';
import { setRecordedMountPolicy, setLegacyBoardRulesReplay, setLegacySlopeMountReplay, setLegacySkateMotionReplay, setLegacySkateBrakeReplay, setLegacyHillRideReplay, setLegacyLipRollReplay, setLegacyParkStartReplay, setLegacySideSpinReplay, setLegacyBoardClimbReplay, setLegacyContactReplay, LADDER_POLICY, type LadderPolicy, setLadderReplayPolicy } from './boardRulesPolicy';
import { BOARD_EJECT_POLICY, type BoardEjectPolicy, setBoardEjectReplayPolicy } from './boardEjectPolicy';
import { GEOMETRY_POLICY, type GeometryPolicy, setGeometryReplayPolicy, setLegacyFootMovementReplay, setLegacyRopeLeapReplay, setLegacyTightropeReplay, setLinearStrideReplay } from './footMovementPolicy';
import { legacyCameraRigTuning } from './cameraRig';
import { packBail, unpackBail, validBailFrames, type BailFeedback, type BailFrame } from './character/bailFeedback';

const retiredTuner = (key:string):boolean =>
  (key.startsWith('park') || key === 'underRailCooldown') && !Object.prototype.hasOwnProperty.call(TUNING,key);

// the button channels the sim reads, packed into one bitmask per frame.
// APPEND-ONLY: bit positions are the file format — old replays simply never
// set the newer bits.
const CHANNELS = [
  'jumpHeld',
  'grindHeld',
  'spinHeld',
  'grabHeld',
  'jumpPressed',
  'jumpReleased',
  'grindPressed',
  'spinPressed',
  'grabPressed',
  'restartPressed',
  'transferHeld',
  'transferPressed',
  'jumpCancelled',
  null, null, null, // Retired bits 13–15. Preserve the following channels in older takes.
  'moveAnalog',
  'warpForwardPressed',
  'warpBackPressed',
  'brakeHeld', // L2: the board's brake that keeps him on it
] as const;

type InputLike = { moveAnalog?: boolean; moveX: number; moveY: number; jumpCancelled?: boolean;
  replayBail?: BailFeedback;
  warpForwardPressed?: boolean; warpBackPressed?: boolean; brakeHeld?: boolean;
  enemyLabRole?: number;
  practiceStart?: number;
  spinDirection?: { x: number; y: number }; grabDirection?: { x: number; y: number } } &
  Record<Exclude<(typeof CHANNELS)[number], null | 'jumpCancelled' | 'moveAnalog' | 'warpForwardPressed' | 'warpBackPressed' | 'brakeHeld'>, boolean>;
// player.camDir, structurally — replay.ts stays free of a three.js import
type AimLike = { x: number; z: number; set(x: number, y: number, z: number): unknown };

// the yaw grid camDir is snapped to, shared by the recorder and main.ts so
// that the value written to the file is bit-identical to the one the sim ran on
export const CAM_YAW_Q = 1e4;
// ±3.1416 lies outside atan2's range. Snapping that aim again when recording
// would flip the sign, so stay on the last grid point inside each endpoint.
const YAW_END = Math.floor(Math.PI * CAM_YAW_Q);
export const camYawOf = (aim: { x: number; z: number }): number => {
  const step = Math.round(Math.atan2(aim.x, aim.z) * CAM_YAW_Q);
  return Math.max(-YAW_END, Math.min(YAW_END, step)) / CAM_YAW_Q;
};

export interface ReplayFile {
  v: 2;
  level: string; // the level's stable slug id
  /** Campaign practice starts and restarts at this native checkpoint. */
  practiceStart?: number;
  date: string;
  tuning: Record<string, number>;
  tuningChanges: Array<[number, string, number]>; // [frame, key, newValue]
  mx: number[];
  my: number[];
  b: number[]; // button bitmask per frame
  cy?: number[]; // camera yaw per frame — absent in takes recorded before it
  bails?: BailFrame[]; // sparse ragdoll readings on the frames that consumed them
  frames: number;
  truncated: boolean;
  endlessDeaths?: boolean; // absent legacy takes use classic lives
  /** The take began in a level whose opening had played already (`visit` in setPieces.ts). */
  visited?: boolean;
  /** Present on takes recorded after visual materials stopped selecting physics. */
  surfaceFrictionPolicy?: 1;
  /** X jumps; movement magnitude controls swimming pace. */
  swimmingControlsPolicy?: 1;
  /** 1 used water ollies, 2 introduced arm carries, 3 tests depth and retains entry momentum.
   * 4 steers in the walking frame and paddles to the bank before riding out.
   * 5 lets a carried jump grind or release the deck on a tightrope. */
  paddleboardPolicy?: WaterPolicy;
  /** 1 converted the pads, 2 increased their impulse, 3 slowed short flights,
   * 4 boosts body slams, 5 ends spring flight on a ledge catch, 6 shortens the apex. */
  trampolinePolicy?: TrampolinePolicy;
  /** Extra skate speed earned from a sustained top-speed push or boost. */
  skateOverdrivePolicy?: 1;
  /** Speed-gated tuck and powerslide on the free board. */
  fastSkatePolicy?: 1;
  /** A timed X at a wall plants on it (wall kick / wallplant). 2 draws it after his contact bounds are taken,
   * and a late X makes up for the slide down the wall. */
  wallPlantPolicy?: 1 | 2;
  /** On-foot mid-air spin glide: 1 activates on press; 2 activates only while holding Spin. */
  spinGlidePolicy?: SpinGlidePolicy;
  /** 1 introduced Shopify skate's board rules. 2 keeps bank jumps on foot.
   * 3 preserves vert hangs and updates catches, recovery and mounting.
   * 4 brakes opposite travel in every direction.
   * 5 climbs runnable hills and reverses along the board at a stall.
   * 6 leaves a vert lip in the air from a medium roll up, and carves along
   * a crossed pipe seen from behind. Marked floors block mounting in 5
   * and 6. Only 6 auto-mounts a runner on a marked boost strip.
   * 7 restores manual mounting on floors and boost strips. */
  boardRulesPolicy?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** A mounted park start can pivot or push from the first input. */
  parkStartPolicy?: 1;
  /** Up/down rotate the board in a side-scrolling air. */
  sideSpinPolicy?: 1;
  /** Extended clamber and ledge catch timing on the board. */
  boardClimbPolicy?: 1;
  /** Crate outcomes, ladder and pit timing, slope recovery and fakie board ends. */
  contactMotionPolicy?: 1;
  /** 1 adds rigging, 2 reserves Up during an ollie, 3 buffers a timed Up on a rung jump.
   * 4 lets a jump clear a cargo net. 5 reads the far side in screen space. */
  ladderPolicy?: LadderPolicy;
  /** Board double jumps, vert release timing and exits over gaps. */
  boardEjectPolicy?: BoardEjectPolicy;
  /** On-foot jumps keep stick magnitude, and walks respect steps and corners. */
  footMovementPolicy?: 1;
  /** Ordinary ground travel follows the walk/run stride length. */
  footStridePolicy?: 1;
  /** Rail walks ease through reversals and slip according to floor clearance. */
  tightropePolicy?: 1;
  /** Rope leaps use the walking controls even after a mounted catch. */
  ropeLeapPolicy?: 1;
  /** Rounded side contacts, connected treads and roll-off steering. V2 restores hedges and grab timing.
   * V3 climbs diagonal lips. V4 follows stairs in a crawl and measures wall height at the feet.
   * V5 checks for a step at a track join before starting a board climb.
   * V6 updates board support. V7 lets grounded contact open a bonus platform.
   * V8 joins split park transitions and protects their closed rims. */
  geometryPolicy?: GeometryPolicy;
  /** [input frame, 0 Square | 1 Circle, x, y]: a press whose direction, latched at the press,
   * differs from that frame's stick (a quick chord let go before the poll). Absent: every
   * press used its frame's stick, as all takes before the latch did. */
  dirs?: Array<[number, 0 | 1, number, number]>;
  /** Seconds of each pass that posed the rider between the load and the first step (the course reveal and
   * its warm-up draw him idling): playback poses him the same before its first step. Absent in older takes. */
  startPoses?: number[];
}

const MAX_FRAMES = 60 * 60 * 20; // 20 min @ 60Hz rolling window; oldest ticks are discarded when full
const MAX_START_POSES = 4096; // a reveal is about half a second; any display rate fits
const MAX_BUTTON_MASK = (1 << CHANNELS.length) - 1;
// Reserve six bits above the ordinary button channels for one-shot Enemy
// Lab selections. Files for all other levels retain their original bounds.
const LAB_SHIFT=20, LAB_MASK=63<<LAB_SHIFT;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const safeTuningKey = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 128 &&
  /^[A-Za-z][A-Za-z0-9_]*$/.test(value) &&
  value !== 'constructor' &&
  value !== 'prototype' &&
  value !== '__proto__';

/**
 * Full replay boundary validation. Loading calls this before switching level,
 * changing run rules, ending an active take, or applying tuning. Besides the
 * schema/version, the fixed-step byte streams must agree exactly with
 * `frames`. Accept retired bit positions on load and ignore them during playback.
 */
export function isReplayFile(value: unknown): value is ReplayFile {
  if (!isRecord(value) || value.v !== 2) return false;
  if (typeof value.level !== 'string' || value.level.length === 0 || value.level.length > 256)
    return false;
  if (typeof value.date !== 'string' || value.date.length > 128) return false;
  if (!Number.isInteger(value.frames) || (value.frames as number) < 0 || (value.frames as number) > MAX_FRAMES)
    return false;
  const frames = value.frames as number;
  if (typeof value.truncated !== 'boolean') return false;
  if (value.practiceStart !== undefined &&
      (typeof value.practiceStart !== 'number' || !Number.isInteger(value.practiceStart) ||
       value.practiceStart < 1 || value.practiceStart > 128 || !frames ||
       value.truncated || value.level === 'enemy-lab')) return false;
  if (value.endlessDeaths !== undefined && typeof value.endlessDeaths !== 'boolean') return false;
  if (value.visited !== undefined && typeof value.visited !== 'boolean') return false;
  if (value.surfaceFrictionPolicy !== undefined && value.surfaceFrictionPolicy !== 1) return false;
  if (value.skateOverdrivePolicy !== undefined && value.skateOverdrivePolicy !== 1) return false;
  if (value.fastSkatePolicy !== undefined && value.fastSkatePolicy !== 1) return false;
  if (value.wallPlantPolicy !== undefined && value.wallPlantPolicy !== 1 && value.wallPlantPolicy !== 2) return false;
  if (value.spinGlidePolicy !== undefined && value.spinGlidePolicy !== 1 && value.spinGlidePolicy !== SPIN_GLIDE_POLICY) return false;
  if (value.boardRulesPolicy !== undefined && value.boardRulesPolicy !== 1 && value.boardRulesPolicy !== 2 && value.boardRulesPolicy !== 3 && value.boardRulesPolicy !== 4 && value.boardRulesPolicy !== 5 && value.boardRulesPolicy !== 6 && value.boardRulesPolicy !== 7) return false;
  if (value.parkStartPolicy !== undefined && value.parkStartPolicy !== 1) return false;
  if (value.sideSpinPolicy !== undefined && value.sideSpinPolicy !== 1) return false;
  if (value.boardClimbPolicy !== undefined && value.boardClimbPolicy !== 1) return false;
  if (value.contactMotionPolicy !== undefined && value.contactMotionPolicy !== 1) return false;
  if (value.ladderPolicy !== undefined &&
      (typeof value.ladderPolicy !== 'number' || !Number.isInteger(value.ladderPolicy) ||
       value.ladderPolicy < 1 || value.ladderPolicy > LADDER_POLICY)) return false;
  if (value.trampolinePolicy !== undefined &&
      (typeof value.trampolinePolicy !== 'number' || !Number.isInteger(value.trampolinePolicy) ||
       value.trampolinePolicy < 1 || value.trampolinePolicy > TRAMPOLINE_POLICY)) return false;
  if (value.boardEjectPolicy !== undefined && value.boardEjectPolicy !== 1 && value.boardEjectPolicy !== 2 && value.boardEjectPolicy !== BOARD_EJECT_POLICY) return false;
  if (value.footMovementPolicy !== undefined && value.footMovementPolicy !== 1) return false;
  if (value.footStridePolicy !== undefined && value.footStridePolicy !== 1) return false;
  if (value.ropeLeapPolicy !== undefined && value.ropeLeapPolicy !== 1) return false;
  if (value.geometryPolicy !== undefined &&
      (typeof value.geometryPolicy !== 'number' || !Number.isInteger(value.geometryPolicy) ||
       value.geometryPolicy < 1 || value.geometryPolicy > GEOMETRY_POLICY)) return false;
  if (value.tightropePolicy !== undefined && value.tightropePolicy !== 1) return false;
  if (value.swimmingControlsPolicy !== undefined && value.swimmingControlsPolicy !== 1) return false;
  if (value.paddleboardPolicy !== undefined && value.paddleboardPolicy !== 1 && value.paddleboardPolicy !== 2 && value.paddleboardPolicy !== 3 && value.paddleboardPolicy !== 4 && value.paddleboardPolicy !== WATER_POLICY) return false;

  if (!Array.isArray(value.mx) || !Array.isArray(value.my) || !Array.isArray(value.b))
    return false;
  if (value.mx.length !== frames || value.my.length !== frames || value.b.length !== frames)
    return false;
  if (!value.mx.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1))
    return false;
  if (!value.my.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1))
    return false;
  const allowedMask=value.level==='enemy-lab'?MAX_BUTTON_MASK|LAB_MASK:MAX_BUTTON_MASK;
  if (!value.b.every((n) => Number.isInteger(n) && n >= 0 && n <= allowedMask))
    return false;
  if (
    value.cy !== undefined &&
    (!Array.isArray(value.cy) ||
      value.cy.length > frames ||
      !value.cy.every((n) => typeof n === 'number' && Number.isFinite(n)))
  )
    return false;

  if (
    value.startPoses !== undefined &&
    (!Array.isArray(value.startPoses) ||
      value.startPoses.length > MAX_START_POSES ||
      !value.startPoses.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1))
  )
    return false;

  if (value.bails !== undefined && !validBailFrames(value.bails, frames)) return false;
  if (value.dirs !== undefined) {
    if (!Array.isArray(value.dirs) || value.dirs.length > frames * 2) return false;
    let last = -1;
    for (const entry of value.dirs) {
      if (!Array.isArray(entry) || entry.length !== 4) return false;
      const [frame, kind, x, y] = entry;
      if (!Number.isInteger(frame) || frame < last || frame < 0 || frame >= frames || (kind !== 0 && kind !== 1) ||
        typeof x !== 'number' || typeof y !== 'number' || !(Math.abs(x) <= 1) || !(Math.abs(y) <= 1)) return false;
      last = frame;
    }
  }

  if (!isRecord(value.tuning) || Object.keys(value.tuning).length > 512) return false;
  for (const [key, number] of Object.entries(value.tuning))
    if (!safeTuningKey(key) || typeof number !== 'number' || !Number.isFinite(number)) return false;

  if (!Array.isArray(value.tuningChanges) || value.tuningChanges.length > MAX_FRAMES * 4)
    return false;
  let previousFrame = -1;
  for (const change of value.tuningChanges) {
    if (!Array.isArray(change) || change.length !== 3) return false;
    const [frame, key, number] = change;
    if (
      !Number.isInteger(frame) ||
      frame < 0 ||
      frame >= frames ||
      frame < previousFrame ||
      !safeTuningKey(key) ||
      typeof number !== 'number' ||
      !Number.isFinite(number)
    )
      return false;
    previousFrame = frame;
  }
  return true;
}

export class Recorder {
  private mx: number[] = [];
  private my: number[] = [];
  private b: number[] = [];
  private cy: number[] = [];
  private bails: BailFrame[] = [];
  private level = '';
  private tuning0: Record<string, number> = {};
  private tuningPrev: Record<string, number> = {};
  private tuningChanges: Array<[number, string, number]> = [];
  private truncated = false;
  private practiceStart = 0;
  private dirs: Array<[number, 0 | 1, number, number]> = [];
  private startPoses: number[] = [];
  private endlessDeaths = false;
  private visited = false;
  private head = 0;
  private dropped = 0;

  start(level: string, endlessDeaths = false, visited = false): void {
    this.visited = visited;
    this.level = level;
    this.endlessDeaths = endlessDeaths;
    this.mx = [];
    this.my = [];
    this.b = [];
    this.cy = [];
    this.bails = [];
    this.tuningChanges = [];
    this.dirs = [];
    this.startPoses = [];
    this.truncated = false;
    this.practiceStart = 0;
    this.head = 0;
    this.dropped = 0;
    this.tuning0 = { ...(TUNING as unknown as Record<string, number>) };
    this.tuningPrev = { ...this.tuning0 };
  }

  // Call once per fixed step, BEFORE consumeEdges, with the input the sim saw
  // (and the camera aim it saw, which the lip stall and chase cam both read).
  record(input: InputLike, aim?: { x: number; z: number }): void {
    const absTick = this.dropped + this.b.length;
    if (!absTick && this.level !== 'enemy-lab') this.practiceStart = input.practiceStart ?? 0;
    if (this.b.length >= MAX_FRAMES) {
      // Rolling window: discard the earliest tick in O(1) and keep recording.
      const oldest = this.dropped;
      this.dropped++;
      this.truncated = true;
      this.startPoses = [];
      // Fold any tuning changes that fell off the front into tuning0.
      while (this.tuningChanges.length > 0 && this.tuningChanges[0][0] <= oldest) {
        const [, key, value] = this.tuningChanges.shift()!;
        this.tuning0[key] = value;
      }
      while (this.dirs.length > 0 && this.dirs[0][0] <= oldest) this.dirs.shift();
      while (this.bails.length > 0 && this.bails[0][0] <= oldest) this.bails.shift();
    }
    // tuner drags mid-take change the physics — diff and stamp them (absolute tick)
    const t = TUNING as unknown as Record<string, number>;
    for (const k in this.tuningPrev) {
      if (t[k] !== this.tuningPrev[k]) {
        this.tuningChanges.push([absTick, k, t[k]]);
        this.tuningPrev[k] = t[k];
      }
    }
    let mask = this.level==='enemy-lab'?((input.enemyLabRole??0)<<LAB_SHIFT)&LAB_MASK:0;
    for (let i = 0; i < CHANNELS.length; i++) {
      const channel = CHANNELS[i];
      if (channel && input[channel]) mask |= 1 << i;
    }
    const clampAxis = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100 + 0;
    const mx = clampAxis(input.moveX), my = clampAxis(input.moveY);
    // Keep the sim's live axes bit-identical to the recorded stream.
    input.moveX = mx;
    input.moveY = my;
    (['spin', 'grab'] as const).forEach((action, kind) => {
      const direction = input[`${action}Direction`];
      if (!input[`${action}Pressed`] || !direction) return;
      const x = clampAxis(direction.x), y = clampAxis(direction.y);
      input[`${action}Direction`] = { x, y }; // the sim consumes exactly what the take keeps
      if (x !== mx || y !== my) this.dirs.push([absTick, kind as 0 | 1, x, y]);
    });
    const yaw = aim ? camYawOf(aim) : undefined;
    if (this.b.length < MAX_FRAMES) {
      this.mx.push(mx);
      this.my.push(my);
      this.b.push(mask);
      if (yaw !== undefined) this.cy.push(yaw);
    } else {
      const slot = this.head;
      this.mx[slot] = mx;
      this.my[slot] = my;
      this.b[slot] = mask;
      if (yaw !== undefined) {
        if (this.cy.length < MAX_FRAMES) this.cy = new Array(MAX_FRAMES).fill(yaw);
        else this.cy[slot] = yaw;
      } else if (this.cy.length > 0) {
        this.cy = [];
      }
      this.head = (this.head + 1) % MAX_FRAMES;
    }
  }

  get frames(): number {
    return this.b.length;
  }

  /** Finish the most recently recorded input with the readings used in its step. */
  recordBail(feedback: BailFeedback): void {
    if (!this.frames) return;
    this.bails.push(packBail(this.dropped + this.frames - 1, feedback));
  }

  // Call with the seconds of each pass that poses the rider on a frame that
  // steps nothing. Those before the first step are where the take starts.
  notePose(seconds: number): void {
    if (this.dropped === 0 && this.b.length === 0 && this.startPoses.length < MAX_START_POSES)
      this.startPoses.push(Math.min(1, Math.max(0, seconds)));
  }

  // Call when the rider's presentation starts over (Player.onPresentationRestart):
  // a race placing him on its grid during the reveal undoes the passes before it.
  forgetStartPoses(): void {
    if (this.dropped === 0 && this.b.length === 0) this.startPoses = [];
  }

  private linearize(stream: number[]): number[] {
    if (this.head === 0 || stream.length === 0) return stream.slice();
    return [...stream.slice(this.head), ...stream.slice(0, this.head)];
  }

  export(): ReplayFile {
    const base = this.dropped;
    return {
      v: 2,
      level: this.level,
      ...(!this.truncated && this.practiceStart ? { practiceStart: this.practiceStart } : {}),
      date: new Date().toISOString(),
      tuning: { ...this.tuning0 },
      tuningChanges: this.tuningChanges.map(([frame, key, value]): [number, string, number] => [frame - base, key, value]),
      mx: this.linearize(this.mx),
      my: this.linearize(this.my),
      b: this.linearize(this.b),
      cy: this.linearize(this.cy),
      ...(this.bails.length ? { bails: this.bails.map((row): BailFrame => [row[0] - base, ...row.slice(1)] as BailFrame) } : {}),
      frames: this.b.length,
      truncated: this.truncated,
      endlessDeaths: this.endlessDeaths,
      ...(this.visited ? { visited: true } : {}),
      surfaceFrictionPolicy: 1,
      swimmingControlsPolicy: 1,
      paddleboardPolicy: WATER_POLICY,
      trampolinePolicy: TRAMPOLINE_POLICY,
      skateOverdrivePolicy: 1,
      fastSkatePolicy: 1,
      wallPlantPolicy: 2,
      spinGlidePolicy: SPIN_GLIDE_POLICY,
      boardRulesPolicy: 7,
      parkStartPolicy: 1,
      sideSpinPolicy: 1,
      boardClimbPolicy: 1,
      contactMotionPolicy: 1,
      ladderPolicy: LADDER_POLICY,
      boardEjectPolicy: BOARD_EJECT_POLICY,
      footMovementPolicy: 1,
      footStridePolicy: 1,
      tightropePolicy: 1,
      ropeLeapPolicy: 1,
      geometryPolicy: GEOMETRY_POLICY,
      ...(this.startPoses.length ? { startPoses: this.startPoses.slice() } : {}),
      ...(this.dirs.length ? { dirs: this.dirs.map(([frame, kind, x, y]): [number, 0 | 1, number, number] => [frame - base, kind, x, y]) } : {}),
    };
  }
}

export class Replayer {
  constructor(private readonly onTuningApplied: () => void = () => {}) {}
  private data: ReplayFile | null = null;
  frame = 0;
  private nextChange = 0;
  private nextDir = 0;
  private nextBail = 0;
  private savedTuning: Record<string, number> | null = null;
  private legacyCarveGripValues: Record<string, number> | null = null;
  private legacyCameraValues: Record<string, number> | null = null;

  get active(): boolean {
    return this.data !== null;
  }

  get total(): number {
    return this.data ? this.data.frames : 0;
  }

  // Call AFTER the level has been (re)loaded to the replay's level.
  begin(data: ReplayFile): void {
    if (!isReplayFile(data)) throw new Error('bad replay file');
    this.data = data;
    this.frame = 0;
    this.nextChange = 0;
    this.nextDir = 0;
    this.nextBail = 0;
    this.savedTuning = { ...(TUNING as unknown as Record<string, number>) };
    const replayTuning = { ...data.tuning };
    if (!data.contactMotionPolicy) {
      // TNT used the same slider as wood, including custom slider values.
      replayTuning.smashSpeed ??= 12.5;
      replayTuning.tntSmashSpeed = replayTuning.smashSpeed;
    }
    Object.assign(replayTuning, migrateParkDrive(data.tuning, LEGACY_DRIVE_DEFAULTS));
    this.legacyCameraValues = legacyCameraRigTuning(replayTuning) ? { ...replayTuning } : null;
    const hasDirectCarveGrip =
      Number.isFinite(replayTuning.carveGripLow) &&
      Number.isFinite(replayTuning.carveGripHigh);
    this.legacyCarveGripValues = !hasDirectCarveGrip &&
      legacyCarveGripEndpointsFromRecord(replayTuning)
      ? { ...replayTuning }
      : null;
    setLegacyCarveGripReplayCurve(this.legacyCarveGripValues);
    setLegacyVisualSurfaceFrictionReplay(data.surfaceFrictionPolicy !== 1);
    setLegacySwimmingReplay(data.swimmingControlsPolicy !== 1);
    setPaddleboardReplayPolicy(data.paddleboardPolicy ?? 0);
    setTrampolineReplayPolicy(data.trampolinePolicy ?? 0);
    setLegacySkateOverdriveReplay(data.skateOverdrivePolicy !== 1);
    setLegacyFastSkateReplay(data.fastSkatePolicy !== 1);
    setLegacyWallPlantReplay(data.wallPlantPolicy === undefined);
    setLegacyWallPlantPose(data.wallPlantPolicy !== 2);
    setSpinGlideReplayPolicy(data.spinGlidePolicy ?? 0);
    setLegacyBoardRulesReplay(data.boardRulesPolicy === undefined);
    setLegacySlopeMountReplay((data.boardRulesPolicy ?? 0) < 2);
    setLegacySkateMotionReplay((data.boardRulesPolicy ?? 0) < 3);
    setLegacySkateBrakeReplay((data.boardRulesPolicy ?? 0) < 4);
    setLegacyHillRideReplay((data.boardRulesPolicy ?? 0) < 5);
    setLegacyLipRollReplay((data.boardRulesPolicy ?? 0) < 6);
    setRecordedMountPolicy(data.boardRulesPolicy);
    setLegacyParkStartReplay(data.parkStartPolicy !== 1);
    setLegacySideSpinReplay(data.sideSpinPolicy !== 1);
    setLegacyBoardClimbReplay(data.boardClimbPolicy !== 1);
    setLegacyContactReplay(data.contactMotionPolicy !== 1);
    setLadderReplayPolicy(data.ladderPolicy ?? 0);
    setBoardEjectReplayPolicy(data.boardEjectPolicy ?? 0);
    setLegacyFootMovementReplay(data.footMovementPolicy !== 1);
    setLinearStrideReplay(data.footStridePolicy !== 1);
    setGeometryReplayPolicy(data.geometryPolicy);
    setLegacyTightropeReplay(data.tightropePolicy !== 1);
    setLegacyRopeLeapReplay(data.ropeLeapPolicy !== 1);
    // Retired controls never become live dynamic properties. Legacy takes use
    // the shadow above, translated into direct endpoints below.
    delete replayTuning.carveGrip;
    delete replayTuning.carveGripRatio;
    delete replayTuning.camTilt;
    delete replayTuning.camOffset;
    // Missing park values use this build's defaults; retired multipliers must
    // never become live properties or silently affect the absolute profile.
    for (const key of Object.keys(replayTuning)) if (retiredTuner(key)) delete replayTuning[key];
    // Earlier recordings predate trick rewards and steering tuners. Keep
    // their original trajectories; new takes explicitly record these values.
    Object.assign(TUNING, PARK_CAMERA_DEFAULTS,
      { grindTrickBoost: 0, trickLandBoost: 0, pipeTurnRate: 0, boardAbandonSteering: 100 }, replayTuning);
    this.refreshLegacyCarveGrip();
    this.refreshLegacyCamera();
    this.onTuningApplied();
  }

  // Overwrite the live Input with the recorded frame. false = take is over
  // (tuning already restored) — the caller should reset to a clean level.
  feed(input: InputLike, aim?: AimLike): boolean {
    input.replayBail = undefined;
    const d = this.data;
    if (!d) return false;
    if (this.frame >= d.frames) {
      this.end();
      return false;
    }
    const t = TUNING as unknown as Record<string, number>;
    let refreshLegacyCarveGrip = false;
    let refreshLegacyCamera = false;
    const changeBefore = this.nextChange;
    while (this.nextChange < d.tuningChanges.length && d.tuningChanges[this.nextChange][0] === this.frame) {
      const [, key, v] = d.tuningChanges[this.nextChange++];
      const k = sharedDriveKey(key) ?? key;
      if (!d.contactMotionPolicy && k === 'smashSpeed') t.tntSmashSpeed = v;
      if (this.legacyCarveGripValues) {
        this.legacyCarveGripValues[k] = v;
        if (
          k === 'carveGrip' ||
          k === 'carveGripRatio' ||
          k === 'cruiseSpeed' ||
          k === 'maxSpeed'
        ) refreshLegacyCarveGrip = true;
      }
      if (this.legacyCameraValues) {
        this.legacyCameraValues[k] = v;
        if (k === 'camDist' || k === 'camHeight' || k === 'camTilt' || k === 'camOffset')
          refreshLegacyCamera = true;
      }
      if (k !== 'carveGrip' && k !== 'carveGripRatio' && k !== 'camTilt' && k !== 'camOffset' && !retiredTuner(k)) t[k] = v;
    }
    if (refreshLegacyCarveGrip) this.refreshLegacyCarveGrip();
    if (refreshLegacyCamera) this.refreshLegacyCamera();
    if (this.nextChange !== changeBefore) this.onTuningApplied();
    input.moveX = d.mx[this.frame];
    input.moveY = d.my[this.frame];
    const bail = d.bails?.[this.nextBail];
    if (bail && bail[0] === this.frame) {
      input.replayBail = unpackBail(bail);
      this.nextBail++;
    }
    const mask = d.b[this.frame];
    if(d.level==='enemy-lab')input.enemyLabRole=(mask&LAB_MASK)>>>LAB_SHIFT;
    for (let i = 0; i < CHANNELS.length; i++) {
      const channel = CHANNELS[i];
      if (channel) input[channel] = (mask & (1 << i)) !== 0;
    }
    input.practiceStart = this.frame === 0 || input.restartPressed ? d.practiceStart ?? 0 : 0;
    // A press without an entry used its frame's stick, which the player falls back to.
    input.spinDirection = input.grabDirection = undefined;
    for (let next = d.dirs?.[this.nextDir]; next?.[0] === this.frame; next = d.dirs?.[++this.nextDir])
      input[next[1] ? 'grabDirection' : 'spinDirection'] = { x: next[2], y: next[3] };
    // camera aim is a sim input too (lip stall axis, chase-cam travel frame).
    // Older takes have no `cy`, so they keep whatever the live camera is doing.
    if (aim && d.cy && this.frame < d.cy.length) {
      const y = d.cy[this.frame];
      aim.set(Math.sin(y), 0, Math.cos(y));
    }
    this.frame++;
    return true;
  }

  end(): void {
    const restoring = this.savedTuning !== null;
    if (this.savedTuning) Object.assign(TUNING, this.savedTuning);
    this.savedTuning = null;
    this.legacyCarveGripValues = null;
    this.legacyCameraValues = null;
    setLegacyCarveGripReplayCurve(null);
    setLegacyVisualSurfaceFrictionReplay(false);
    setLegacySwimmingReplay(false);
    setPaddleboardReplayPolicy(WATER_POLICY);
    setTrampolineReplayPolicy(TRAMPOLINE_POLICY);
    setLegacySkateOverdriveReplay(false);
    setLegacyFastSkateReplay(false);
    setLegacyWallPlantReplay(false);
    setLegacyWallPlantPose(false);
    setSpinGlideReplayPolicy(SPIN_GLIDE_POLICY);
    setLegacyBoardRulesReplay(false);
    setLegacySlopeMountReplay(false);
    setLegacySkateMotionReplay(false);
    setLegacySkateBrakeReplay(false);
    setLegacyHillRideReplay(false);
    setLegacyLipRollReplay(false);
    setRecordedMountPolicy();
    setLegacyParkStartReplay(false);
    setLegacySideSpinReplay(false);
    setLegacyBoardClimbReplay(false);
    setLegacyContactReplay(false);
    setLadderReplayPolicy(LADDER_POLICY);
    setBoardEjectReplayPolicy(BOARD_EJECT_POLICY);
    setLegacyFootMovementReplay(false);
    setLinearStrideReplay(false);
    setGeometryReplayPolicy(GEOMETRY_POLICY);
    setLegacyTightropeReplay(false);
    setLegacyRopeLeapReplay(false);
    this.data = null;
    if (restoring) this.onTuningApplied();
  }

  private refreshLegacyCamera(): void {
    if (!this.legacyCameraValues) return;
    const cameraRig = legacyCameraRigTuning(this.legacyCameraValues);
    if (cameraRig) Object.assign(TUNING, cameraRig);
  }

  private refreshLegacyCarveGrip(): void {
    if (!this.legacyCarveGripValues) return;
    // Current replay max/cruise values may have changed independently; keep
    // the legacy shadow synchronized before deriving its direct endpoints.
    this.legacyCarveGripValues.maxSpeed = TUNING.maxSpeed;
    this.legacyCarveGripValues.cruiseSpeed = TUNING.cruiseSpeed;
    const migrated = legacyCarveGripEndpointsFromRecord(
      this.legacyCarveGripValues,
    );
    setLegacyCarveGripReplayCurve(this.legacyCarveGripValues);
    if (!migrated) return;
    TUNING.carveGripLow = migrated.low;
    TUNING.carveGripHigh = migrated.high;
  }
}
