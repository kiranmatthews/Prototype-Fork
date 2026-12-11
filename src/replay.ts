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

import { LEGACY_DRIVE_DEFAULTS, migrateParkDrive, sharedDriveKey } from './legacyParkTuning';
import { TUNING, PARK_CAMERA_DEFAULTS } from './tuning';
import {
  legacyCarveGripEndpointsFromRecord,
  setLegacyCarveGripReplayCurve,
} from './carveGrip';
import { setLegacyVisualSurfaceFrictionReplay } from './surfaceFriction';
import { setLegacySwimmingReplay } from './swimming';
import { setLegacySkateOverdriveReplay } from './skateOverdrive';
import { setLegacyWallPlantReplay } from './wallPlantPolicy';
import { setLegacySpinGlideReplay } from './spinGlidePolicy';
import { setLegacyBoardRulesReplay } from './boardRulesPolicy';
import { setLegacyBoardEjectReplay } from './boardEjectPolicy';
import { legacyCameraRigTuning } from './cameraRig';

const retiredParkTuner = (key:string):boolean => key.startsWith('park') && !Object.prototype.hasOwnProperty.call(TUNING,key);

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
  'itemPressed',
  'raceStartPressed',
  'raceTrialStartPressed',
  'moveAnalog',
  'warpForwardPressed',
  'warpBackPressed',
  'inventoryHeld', // L2: the board's brake that keeps him on it
] as const;

type InputLike = { moveAnalog?: boolean; raceSeed?:number; moveX: number; moveY: number; jumpCancelled?: boolean; itemPressed?: boolean; raceStartPressed?: boolean; raceTrialStartPressed?: boolean;
  warpForwardPressed?: boolean; warpBackPressed?: boolean; inventoryHeld?: boolean } &
  Record<Exclude<(typeof CHANNELS)[number], 'jumpCancelled' | 'itemPressed' | 'raceStartPressed' | 'raceTrialStartPressed' | 'moveAnalog' | 'warpForwardPressed' | 'warpBackPressed' | 'inventoryHeld'>, boolean>;
// player.camDir, structurally — replay.ts stays free of a three.js import
type AimLike = { x: number; z: number; set(x: number, y: number, z: number): unknown };

// the yaw grid camDir is snapped to, shared by the recorder and main.ts so
// that the value written to the file is bit-identical to the one the sim ran on
export const CAM_YAW_Q = 1e4;
export const camYawOf = (aim: { x: number; z: number }): number =>
  Math.round(Math.atan2(aim.x, aim.z) * CAM_YAW_Q) / CAM_YAW_Q;

export interface ReplayFile {
  v: 2;
  level: string; // the level's stable slug id
  date: string;
  tuning: Record<string, number>;
  tuningChanges: Array<[number, string, number]>; // [frame, key, newValue]
  mx: number[];
  my: number[];
  b: number[]; // button bitmask per frame
  cy?: number[]; // camera yaw per frame — absent in takes recorded before it
  frames: number;
  truncated: boolean;
  endlessDeaths?: boolean; // absent legacy takes use classic lives
  /** Present on takes recorded after visual materials stopped selecting physics. */
  surfaceFrictionPolicy?: 1;
  /** X jumps; movement magnitude controls swimming pace. */
  swimmingControlsPolicy?: 1;
  /** Extra skate speed earned from a sustained top-speed push or boost. */
  skateOverdrivePolicy?: 1;
  /** A timed X at a wall plants on it (wall kick / wallplant). */
  wallPlantPolicy?: 1;
  /** On-foot mid-air spin glide slows descent and extends air time. */
  spinGlidePolicy?: 1;
  /** Shopify skate's board rules: a stopped board stays under him, turns on the spot and pushes off; L2 brakes; parks let him off it. */
  boardRulesPolicy?: 1;
  /** On the board, a second X in an ollie's air is a double jump; Abandon Ship is a rapid double tap of X. */
  boardEjectPolicy?: 1;
  /** [input frame, fresh unsigned seed] for each race start; absent legacy takes use the level seed. */
  raceSeeds?: Array<[number,number]>;
  /** Seconds of each pass that posed the rider between the load and the first step (the course reveal and
   * its warm-up draw him idling): playback poses him the same before its first step. Absent in older takes. */
  startPoses?: number[];
}

const MAX_FRAMES = 60 * 60 * 20; // 20 min @ 60Hz, then the take stops honestly
const MAX_START_POSES = 4096; // a reveal is about half a second; any display rate fits
const MAX_BUTTON_MASK = (1 << CHANNELS.length) - 1;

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
 * `frames`; button masks may contain only declared input-channel bits.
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
  if (value.endlessDeaths !== undefined && typeof value.endlessDeaths !== 'boolean') return false;
  if (value.surfaceFrictionPolicy !== undefined && value.surfaceFrictionPolicy !== 1) return false;
  if (value.skateOverdrivePolicy !== undefined && value.skateOverdrivePolicy !== 1) return false;
  if (value.wallPlantPolicy !== undefined && value.wallPlantPolicy !== 1) return false;
  if (value.spinGlidePolicy !== undefined && value.spinGlidePolicy !== 1) return false;
  if (value.boardRulesPolicy !== undefined && value.boardRulesPolicy !== 1) return false;
  if (value.boardEjectPolicy !== undefined && value.boardEjectPolicy !== 1) return false;
  if (value.swimmingControlsPolicy !== undefined && value.swimmingControlsPolicy !== 1) return false;

  if (!Array.isArray(value.mx) || !Array.isArray(value.my) || !Array.isArray(value.b))
    return false;
  if (value.mx.length !== frames || value.my.length !== frames || value.b.length !== frames)
    return false;
  if (!value.mx.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1))
    return false;
  if (!value.my.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 1))
    return false;
  if (!value.b.every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_BUTTON_MASK))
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

  if(value.raceSeeds!==undefined){
    if(!Array.isArray(value.raceSeeds)||value.raceSeeds.length>frames)return false;
    let last=-1;
    for(const entry of value.raceSeeds){
      if(!Array.isArray(entry)||entry.length!==2)return false;
      const [frame,seed]=entry;
      if(!Number.isInteger(frame)||frame<=last||frame<0||frame>=frames||!Number.isInteger(seed)||seed<1||seed>0xffffffff)return false;
      last=frame;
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
  private level = '';
  private tuning0: Record<string, number> = {};
  private tuningPrev: Record<string, number> = {};
  private tuningChanges: Array<[number, string, number]> = [];
  private truncated = false;
  private raceSeeds:Array<[number,number]>=[];
  private startPoses: number[] = [];
  private endlessDeaths = false;

  start(level: string, endlessDeaths = false): void {
    this.level = level;
    this.endlessDeaths = endlessDeaths;
    this.mx = [];
    this.my = [];
    this.b = [];
    this.cy = [];
    this.tuningChanges = [];
    this.raceSeeds=[];
    this.startPoses = [];
    this.truncated = false;
    this.tuning0 = { ...(TUNING as unknown as Record<string, number>) };
    this.tuningPrev = { ...this.tuning0 };
  }

  // Call once per fixed step, BEFORE consumeEdges, with the input the sim saw
  // (and the camera aim it saw, which the lip stall and chase cam both read).
  record(input: InputLike, aim?: { x: number; z: number }): void {
    if (this.b.length >= MAX_FRAMES) {
      this.truncated = true;
      return;
    }
    // tuner drags mid-take change the physics — diff and stamp them
    const t = TUNING as unknown as Record<string, number>;
    for (const k in this.tuningPrev) {
      if (t[k] !== this.tuningPrev[k]) {
        this.tuningChanges.push([this.b.length, k, t[k]]);
        this.tuningPrev[k] = t[k];
      }
    }
    if(input.raceSeed!==undefined&&input.raceSeed>0)this.raceSeeds.push([this.b.length,input.raceSeed>>>0]);
    let mask = 0;
    for (let i = 0; i < CHANNELS.length; i++) if (input[CHANNELS[i]]) mask |= 1 << i;
    this.mx.push(Math.round(input.moveX * 100) / 100);
    this.my.push(Math.round(input.moveY * 100) / 100);
    this.b.push(mask);
    if (aim) this.cy.push(camYawOf(aim));
  }

  get frames(): number {
    return this.b.length;
  }

  // Call with the seconds of each pass that poses the rider on a frame that
  // steps nothing. Those before the first step are where the take starts.
  notePose(seconds: number): void {
    if (this.b.length === 0 && this.startPoses.length < MAX_START_POSES)
      this.startPoses.push(Math.min(1, Math.max(0, seconds)));
  }

  // Call when the rider's presentation starts over (Player.onPresentationRestart):
  // a race placing him on its grid during the reveal undoes the passes before it.
  forgetStartPoses(): void {
    if (this.b.length === 0) this.startPoses = [];
  }

  export(): ReplayFile {
    return {
      v: 2,
      level: this.level,
      date: new Date().toISOString(),
      tuning: { ...this.tuning0 },
      tuningChanges: this.tuningChanges.slice(),
      mx: this.mx.slice(),
      my: this.my.slice(),
      b: this.b.slice(),
      cy: this.cy.slice(),
      frames: this.b.length,
      truncated: this.truncated,
      endlessDeaths: this.endlessDeaths,
      surfaceFrictionPolicy: 1,
      swimmingControlsPolicy: 1,
      skateOverdrivePolicy: 1,
      wallPlantPolicy: 1,
      spinGlidePolicy: 1,
      boardRulesPolicy: 1,
      boardEjectPolicy: 1,
      raceSeeds: this.raceSeeds.map(([frame,seed])=>[frame,seed]),
      startPoses: this.startPoses.slice(),
    };
  }
}

export class Replayer {
  constructor(private readonly onTuningApplied: () => void = () => {}) {}
  private data: ReplayFile | null = null;
  frame = 0;
  private nextChange = 0;
  private nextRaceSeed = 0;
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
    this.nextRaceSeed=0;
    this.savedTuning = { ...(TUNING as unknown as Record<string, number>) };
    const replayTuning = { ...data.tuning };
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
    setLegacySkateOverdriveReplay(data.skateOverdrivePolicy !== 1);
    setLegacyWallPlantReplay(data.wallPlantPolicy !== 1);
    setLegacySpinGlideReplay(data.spinGlidePolicy !== 1);
    setLegacyBoardRulesReplay(data.boardRulesPolicy !== 1);
    setLegacyBoardEjectReplay(data.boardEjectPolicy !== 1);
    // Retired controls never become live dynamic properties. Legacy takes use
    // the shadow above, translated into direct endpoints below.
    delete replayTuning.carveGrip;
    delete replayTuning.carveGripRatio;
    delete replayTuning.camTilt;
    delete replayTuning.camOffset;
    // Missing park values use this build's defaults; retired multipliers must
    // never become live properties or silently affect the absolute profile.
    for (const key of Object.keys(replayTuning)) if (retiredParkTuner(key)) delete replayTuning[key];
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
      if (k !== 'carveGrip' && k !== 'carveGripRatio' && k !== 'camTilt' && k !== 'camOffset' && !retiredParkTuner(k)) t[k] = v;
    }
    if (refreshLegacyCarveGrip) this.refreshLegacyCarveGrip();
    if (refreshLegacyCamera) this.refreshLegacyCamera();
    if (this.nextChange !== changeBefore) this.onTuningApplied();
    const seed=d.raceSeeds?.[this.nextRaceSeed];
    input.raceSeed=seed?.[0]===this.frame?seed[1]:0;
    if(seed?.[0]===this.frame)this.nextRaceSeed++;
    input.moveX = d.mx[this.frame];
    input.moveY = d.my[this.frame];
    const mask = d.b[this.frame];
    for (let i = 0; i < CHANNELS.length; i++) input[CHANNELS[i]] = (mask & (1 << i)) !== 0;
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
    setLegacySkateOverdriveReplay(false);
    setLegacyWallPlantReplay(false);
    setLegacySpinGlideReplay(false);
    setLegacyBoardRulesReplay(false);
    setLegacyBoardEjectReplay(false);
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
