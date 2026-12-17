import * as THREE from 'three';
import type { WipeoutCause } from '../character/wipeoutPolicy';
import { CALDERA_PIPE } from '../levels/caldera-vert';
import { PipeRaft } from './pipeRaft';
import { LavaField, createLavaLake, createStageUniforms, type LavaLake, type StageUniforms } from './calderaLava';
import { createCalderaStage, type CalderaStage } from './calderaStage';
import { createPipeHull, type HullZone, type PipeHull } from './pipeHull';
import { COLOSSUS, ColossusRig, copyPose, createFrame, createPose, solveColossus } from './colossusRig';
import { CalderaEffects, TroughFire } from './calderaEffects';
import { colossusVoice } from './calderaVoice';

// HIGH CHIEF UGA HA KU: a colossus standing in a caldera lake, and the halfpipe
// he plays with.
//
// The pipe never moves in the level's own space (see pipeRaft.ts). This class
// owns the world around it: the lake, the crater, the chief, and the hull's
// rigid-body pose among them. Each fixed step it advances that world, and
// through the PipeRider port it lets the rider feel it: a tilted floor slides
// the board, a see-saw throws it, lava burns it.
//
// THE FIGHT, in three rounds of three blows. His eyes are the only soft thing
// about him and the only cyan thing in the crater; cyan on the hull means the
// pipe is about to help you, orange and red mean it is about to kill you.
//
//   1  ADRIFT. The hull floats. He hammers one half of it: that half goes
//      under and the other kicks up like a see-saw. Hammering the near half he
//      has to lean right over the pipe, and a rider on the far walls is thrown
//      into his face. Between hammers he rakes the trough with an open hand.
//   2  IN HIS GRIP. He lifts the pipe out of the lake and treats it as a cup:
//      pours it out over the lake, pours it into his own mouth, breathes fire
//      down it. After each he peers in to see what is left, close enough to hit.
//   3  ERUPTION. He drops it. The lake is a storm, the blows come faster, and
//      an eye that is struck goes out, so the last blows must find the other.

/** The rider as the encounter may see and move it. Implemented by Player. */
export interface PipeRider {
  /** Live position in the pipe's frame. Read only. */
  readonly position: THREE.Vector3;
  readonly speed: number;
  readonly verticalSpeed: number;
  /** Rolling on a surface. */
  readonly supported: boolean;
  /** In a vert air, glued above a coping. */
  readonly vertAir: boolean;
  /** Stalled on a lip or grinding a coping: braced against the hull. */
  readonly holding: boolean;
  /** Y of the surface normal underfoot: 1 on the flat, toward 0 up a wall. */
  readonly footing: number;
  /** Someone is working the board this step: the pump is held or the stick is over. */
  readonly driven: boolean;
  /** Speed along the pipe's length (level +X), rolling or in a vert air. */
  readonly glide: number;
  readonly alive: boolean;
  /** Nothing can touch this rider, the lake included. */
  readonly immune: boolean;
  /** Still shaken from a wipeout (or immune): his blows pass this rider by, but the lake does not. */
  readonly guarded: boolean;
  /** Accelerate a rolling rider for one step. Only the part along the surface acts: it speeds and turns the board. */
  push(ax: number, ay: number, az: number, dt: number): void;
  /** Add speed along the coping to a vert air. */
  drift(dvx: number, dvz: number): void;
  /** Throw a rolling rider into the air: off a wall, straight up it. */
  launch(speed: number): void;
  /** Add vertical speed to a rider already in the air. */
  lift(dv: number): void;
  /** Stop an air against something hard: it leaves at this vertical speed. */
  rebound(speed: number): void;
  kill(cause: WipeoutCause, origin?: THREE.Vector3): void;
}

type Script = Generator<number, void, number>;

const PIPE_HALF = CALDERA_PIPE.length / 2;
/** Where the die starts: the same fight from the same start (see dice()). */
const FIGHT_SEED = 0x2545f491;
const FLAT = CALDERA_PIPE.flatHalf;
const LIP = FLAT + CALDERA_PIPE.radius;
const COPING = CALDERA_PIPE.radius;
const LAKE_RADIUS = 330;
/** How hard a tilted hull drags a rolling board (m/s² per unit of sine). */
const SLIDE_GRAVITY = 30;
/** Share of that drag a vert air feels along its coping. */
const AIR_SLIDE_SHARE = 0.3;
/** Share of the hull's own acceleration a rolling board feels as a lurch the other way. */
const LURCH = 0.5;
/** Gravity of a vert air (tuning.pipeAirGravity): what a falling hull takes away from its rider. */
const AIR_GRAVITY = 31;

/** Where the hull is moored: end-on to the chief, its +X end toward him. */
const STATION = { x: 0, z: 0, yaw: Math.PI / 2 } as const;
/** Where he holds it in round two: lifted clear of the lake and drawn in to his chest. */
const GRIP = { x: 0, y: 21, z: -7 } as const;

// The hammer.
const SLAM_AT = 12.5, SLAM_REACH = 8.5;
const SLAM_WINDUP = 2.5, SLAM_FALL = 0.2, SLAM_PIN = 0.85;
const FIST_HIGH = 30, FIST_REST = 7.4;
/** A hand taken off the hull rises this high over its floor before it goes home. */
const HAND_CLEAR = 22;
const KICK_SPEED = 40, KICK_WINDOW = 1.6;
/** How long after the last touch of the controls a rider still counts as working the board. */
const DRIVEN_MEMORY = 0.5;
// The rake.
const RAKE_HEIGHT = 17.5, RAKE_SPEED = 16.5, RAKE_HALF = FLAT + 2.4, RAKE_REACH = 3;
// His face over the pipe.
const LOOM_HEIGHT = 22, PEER_HEIGHT = 13.4, LOOM_NEAR = 6.5, LOOM_FAR = 19, PEER_NEAR = 6;
/** His face hangs this far beyond the rider, toward himself: the lens behind the board looks up into it. */
const LOOM_LEAD = 3;
/** How near an eye a rider must pass to strike it, beyond the eye's own radius. */
const EYE_REACH = 2.3;
/** Seconds his eyes stay wide once they open. */
const OPENING = 3.6;
// The cup.
const POUR_ANGLE = 0.36, POUR_HOLD = 2.5;
const INHALE = 2.3, SUCTION = 5.5, FIRE_DEPTH = 2.4, FIRE_WIDTH = 5;
/** The fire is a wave: its head runs the trough at this speed and burns this far behind itself. */
const FIRE_SPEED = 21, FIRE_BAND = 7;
const FIRE_SECONDS = (CALDERA_PIPE.length + FIRE_BAND + 2) / FIRE_SPEED;
/** A board carried toward an end is stopped this far short of it: on the floor, and on a wall or over one. */
const SILL_ROOM = 1.3, WALL_SILL_ROOM = 2.3;
/** A blow on the near half lands where the lens would hang: it comes no further back than this (toward the near
 *  end), clear of the fist's inner edge, and hangs this low over the hull, climbing this much for a rider beside it. */
const FORE_DEPTH = 3.5, FORE_LOW = 3.4, FORE_CLIMB = 6;
/** The lens never looks straighter up or down than this. */
const LOOK_LIMIT = THREE.MathUtils.degToRad(80);
const STORM = 0.55;

const ROUND_ONE = ['far', 'near', 'sweep', 'near', 'far', 'near', 'sweep'] as const;
const ROUND_TWO = ['out', 'breath', 'in', 'breath'] as const;
// (every other blow of the last round is an opening: taken each time, it is over in five)
const ROUND_THREE = ['near', 'sweep', 'near', 'far', 'near', 'sweep', 'far'] as const;
const ROUND_THREE_TEMPO = 0.78;
/** What a death in the middle of is answered by the same again. */
const BLOWS = new Set(['near', 'far', 'sweep', 'pour in', 'pour out', 'breath', 'peer']);

/** The one-line prompts of the fight, in English: the HUD translates them. */
export const COLOSSUS_HINTS = {
  clear: 'Get clear of his fist!',
  kick: 'Far wall! Ride the kick into his eye!',
  walls: 'Up the walls!',
  uphill: 'Carve uphill!',
  fire: 'Get above the fire!',
  eye: 'Air into his eye!',
} as const;

const smooth = (t: number): number => { const k = THREE.MathUtils.clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const clamp = THREE.MathUtils.clamp;

// Hand orientations in the pipe's frame. A palm's -Y is its inside, +Z its fingers.
/** Laid across the pipe palm down, fingers toward +Z: his right hand. */
const ACROSS_RIGHT = new THREE.Quaternion();
/** The same for his left: fingers toward -Z. */
const ACROSS_LEFT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
/** Palm up under the keel, fingers toward +Z (his right) and toward -Z (his left). */
const CRADLE_RIGHT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
const CRADLE_LEFT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
/** A blade across the trough: fingers down into it, the palm facing the near end it ploughs toward. */
const RAKE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));

class HandDriver {
  /** Where the palm wants to be: in the pipe's frame when `onPipe`, otherwise the world. */
  readonly goal = new THREE.Vector3();
  readonly goalQuaternion = new THREE.Quaternion();
  goalCurl = 0;
  onPipe = false;
  /** Response in 1/s: a lazy hover is 2, a snatch 9. */
  response = 3;
  private readonly from = new THREE.Vector3();
  private strikeTime = -1;
  private strikeDuration = 0;
  private readonly world = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private liftTime = 0;
  private liftResponse = 0;
  private readonly lifted = new THREE.Vector3();

  /** Drive straight to the goal in exactly `duration` seconds, accelerating: a blow lands on its beat. */
  strike(duration: number, current: THREE.Vector3): void {
    this.liftTime = 0;
    this.from.copy(current); this.strikeTime = 0; this.strikeDuration = Math.max(1e-3, duration);
  }

  /** Go straight up from `from` to `height` (world) for `seconds` before making for the goal: a hand taken off the hull clears it first. */
  lift(from: THREE.Vector3, height: number, seconds: number, response: number): void {
    this.lifted.set(from.x, Math.max(from.y, height), from.z); this.liftTime = seconds; this.liftResponse = response;
  }

  cancel(): void { this.strikeTime = -1; this.liftTime = 0; }

  private target(raft: PipeRaft): THREE.Vector3 {
    return this.onPipe ? raft.toWorld(this.goal, this.world) : this.world.copy(this.goal);
  }

  private facing(raft: PipeRaft): THREE.Quaternion {
    return this.onPipe ? this.turn.copy(raft.quaternion).multiply(this.goalQuaternion) : this.turn.copy(this.goalQuaternion);
  }

  step(dt: number, raft: PipeRaft, position: THREE.Vector3, quaternion: THREE.Quaternion, curl: number): number {
    if (this.liftTime > 0) {
      this.liftTime -= dt;
      position.lerp(this.lifted, ease(this.liftResponse, dt));
      quaternion.slerp(this.facing(raft), ease(this.response * 1.3, dt));
      return curl + (this.goalCurl - curl) * ease(this.response * 2, dt);
    }
    const target = this.target(raft);
    if (this.strikeTime >= 0) {
      this.strikeTime += dt;
      const k = Math.min(1, this.strikeTime / this.strikeDuration);
      position.lerpVectors(this.from, target, k * k * k);
      if (k >= 1) this.strikeTime = -1;
    } else position.lerp(target, ease(this.response, dt));
    quaternion.slerp(this.facing(raft), ease(this.response * 1.3, dt));
    return curl + (this.goalCurl - curl) * ease(this.response * 2, dt);
  }

  snap(raft: PipeRaft, position: THREE.Vector3, quaternion: THREE.Quaternion): number {
    this.strikeTime = -1; this.liftTime = 0;
    position.copy(this.target(raft)); quaternion.copy(this.facing(raft));
    return this.goalCurl;
  }
}

class HeadDriver {
  /** The point between his eyes: in the pipe's frame when `onPipe`, otherwise the world. */
  readonly goal = new THREE.Vector3();
  readonly gaze = new THREE.Vector3(0, 0, 1);
  readonly up = new THREE.Vector3(0, 1, 0);
  onPipe = false;
  response = 2.2;
  private readonly rest = new THREE.Vector3();
  private readonly jolt = new THREE.Vector3();
  private readonly joltSpeed = new THREE.Vector3();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  /** A blow to the face: it is thrown this way (world, m/s) and springs back. */
  knock(x: number, y: number, z: number): void { this.joltSpeed.x += x; this.joltSpeed.y += y; this.joltSpeed.z += z; }

  step(dt: number, raft: PipeRaft, face: THREE.Vector3, gaze: THREE.Vector3, up: THREE.Vector3): void {
    const k = ease(this.response, dt), turn = ease(this.response * 1.25, dt);
    this.rest.lerp(this.onPipe ? raft.toWorld(this.goal, this.a) : this.a.copy(this.goal), k);
    this.b.copy(gaze).lerp(this.onPipe ? raft.directionToWorld(this.gaze, this.a) : this.a.copy(this.gaze), turn);
    if (this.b.lengthSq() > 1e-6) gaze.copy(this.b).normalize();
    this.b.copy(up).lerp(this.onPipe ? raft.directionToWorld(this.up, this.a) : this.a.copy(this.up), turn);
    if (this.b.lengthSq() > 1e-6) up.copy(this.b).normalize();
    // A stiff, well damped neck: one recoil and back.
    this.joltSpeed.addScaledVector(this.jolt, -34 * dt).multiplyScalar(Math.exp(-5.5 * dt));
    this.jolt.addScaledVector(this.joltSpeed, dt);
    face.copy(this.rest).add(this.jolt);
  }

  snap(raft: PipeRaft, face: THREE.Vector3, gaze: THREE.Vector3, up: THREE.Vector3): void {
    this.jolt.set(0, 0, 0); this.joltSpeed.set(0, 0, 0);
    if (this.onPipe) {
      raft.toWorld(this.goal, this.rest); raft.directionToWorld(this.gaze, gaze).normalize(); raft.directionToWorld(this.up, up).normalize();
    } else { this.rest.copy(this.goal); gaze.copy(this.gaze).normalize(); up.copy(this.up).normalize(); }
    face.copy(this.rest);
  }
}

/** A box of the pipe's own space that kills what is in it this step. */
interface Hazard { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; cause: WipeoutCause; }
const MAX_HAZARDS = 4;

interface Lens { pull: number; face: number; side: number; wide: number; fore: number; }

export class CalderaColossusEncounter {
  /** Fight round, 1..3. Banked across a death; a hard restart starts over. */
  phase = 1;
  readonly maxHealth = 9;
  health = 9;
  defeated = false;
  canFinish = false;
  /** Short prompt for the HUD; null when there is nothing to say. */
  hint: string | null = null;
  /** His eyes are open to a blow right now. */
  vulnerable = false;
  /** The pipe is entered square to a wall: the first push is a pump, not a roll out of an open end. */
  readonly spawnHeading = new THREE.Vector3(0, 0, 1);
  /** Stick-up in the level's own space: along the pipe, toward him, wherever the lens hangs. */
  readonly controlHeading = new THREE.Vector3(1, 0, 0);
  /** Metres of each coping's end that a horn stands on: a grind that reaches one is turned back along the coping. */
  readonly copingGuard = 1.6;

  readonly raft = new PipeRaft(PIPE_HALF, LIP);
  readonly lava = new LavaField();
  /** world <- pipe for the frame being drawn (the hull's pose between two fixed steps). */
  readonly frameMatrix = new THREE.Matrix4();
  /** pipe <- world for the frame being drawn. */
  readonly frameInverse = new THREE.Matrix4();
  readonly frameQuaternion = new THREE.Quaternion();
  /** 0..1 lens trauma from impacts; decays on its own. */
  shake = 0;

  private readonly stage: StageUniforms = createStageUniforms();
  private readonly world = new THREE.Group();
  private readonly lake: LavaLake;
  private readonly scenery: CalderaStage;
  private readonly hull: PipeHull;
  private readonly rig: ColossusRig;
  private readonly effects: CalderaEffects;
  private readonly fire: TroughFire;
  private readonly pose = createPose();
  private readonly lastPose = createPose();
  /** His skeleton at the last fixed step: where his eyes and mouth really are. */
  private readonly body = createFrame();
  private readonly hands = [new HandDriver(), new HandDriver()];
  private readonly head = new HeadDriver();

  private time = 0;
  private stepSeconds = 1 / 60;
  private script: Script | null = null;
  private wait = 0;
  /** Name of what he is doing, for the HUD's tests and the playtest bots. */
  private attack = 'rest';
  /** Place in the round's pattern. */
  private beat = 0;
  /** Seconds until the blow he is winding up lands where the rider is; negative when none is coming. */
  private countdown = -1;
  /** Blows thrown: his hands take turns. */
  private blows = 0;
  private readonly hazards: Hazard[] = Array.from({ length: MAX_HAZARDS },
    () => ({ x0: 0, x1: 0, z0: 0, z1: 0, y0: 0, y1: 0, cause: 'crush' as WipeoutCause }));
  private hazardCount = 0;
  /** The see-saw's throw: which half of the hull (sign of x) and how long it lasts. */
  private kick: { side: number; time: number; wall: number } | null = null;
  /** The rake's fingers this step: what stands in front of them on the floor is carried along at their speed. */
  private readonly plough = { active: false, x0: 0, x1: 0, speed: 0 };
  /** Seconds since his fingers last had the board, counted down: one shove is one jolt. */
  private ploughing = 0;
  /** Extra seconds before the next blow: a rider who has just come back needs them to find a rhythm. */
  private warmup = 0;
  /** The lake has the rider. He finishes what he was doing and starts nothing new until it is back. */
  private fallen = false;
  private driven = 0;
  private seed = FIGHT_SEED;
  /** His breath drawn in: m/s² toward the far end. */
  private suction = 0;
  /** Tilt the pinned fist holds the float at. */
  private pinPitch = 0;
  /** Seconds a rider cannot be hurt by him (the lake still burns). */
  private mercy = 0;
  private openTime = 0;
  /** Eye struck this step, answered in the next update. */
  private struck = -1;
  private readonly eyeDead = [false, false];
  private readonly eyeCrack = [0, 0];
  private jawGoal = 0;
  private twistGoal = 0;
  private rageGoal = 0;
  private heatGoal = 0.35;
  private stormGoal = 0;
  private squint = 0.24;

  // Hit-stop and slow motion: the simulation's clock, scaled for a moment.
  private slowScale = 1;
  private slowHold = 0;
  private slowEase = 0;
  private slowSpan = 0;

  private readonly lastPosition = new THREE.Vector3();
  private readonly lastQuaternion = new THREE.Quaternion();
  private readonly framePosition = new THREE.Vector3();
  private readonly riderWorld = new THREE.Vector3();
  private readonly riderLocal = new THREE.Vector3();
  private readonly scratch = new THREE.Vector3();
  private readonly scratchB = new THREE.Vector3();
  private readonly handLocal = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly basis = new THREE.Matrix4();
  /** The rider as last handed over: a dead one is not stepped, so the world looks for it itself. */
  private rider: PipeRider | null = null;
  private riderSeen = false;
  private riderSupported = false;

  // The shot.
  private readonly lens: Lens = { pull: 0, face: 0, side: 0, wide: 0, fore: 0 };
  private readonly lensGoal: Lens = { pull: 0, face: 0, side: 0, wide: 0, fore: 0 };
  /** The hull's height as the lens follows it: a lift is felt before it is matched. */
  private cameraFloor = 0;
  private cameraCut = true;
  private readonly shotResult = { fov: 62, response: 3.6 };

  constructor(root: THREE.Object3D) {
    this.world.name = 'Caldera world';
    this.world.matrixAutoUpdate = false;
    this.lake = createLavaLake(this.lava, this.stage, LAKE_RADIUS);
    this.scenery = createCalderaStage(this.stage, LAKE_RADIUS);
    this.rig = new ColossusRig(this.stage);
    this.effects = new CalderaEffects(this.stage);
    this.world.add(this.scenery.group, this.lake.mesh, this.rig.group, this.effects.points);
    this.hull = createPipeHull(CALDERA_PIPE, this.lava, this.stage);
    this.fire = new TroughFire(this.stage, CALDERA_PIPE, FIRE_DEPTH);
    root.add(this.world, this.hull.group, this.fire.mesh);
    this.reset(true);
  }

  // ---- fixed step -----------------------------------------------------------

  /** Advance the world one fixed step. Runs every step, whether or not the rider is alive. */
  update(dt: number): void {
    if (dt <= 0) { this.present(1); return; }
    this.time += dt; this.stepSeconds = dt;
    this.lastPosition.copy(this.raft.position);
    this.lastQuaternion.copy(this.raft.quaternion);
    copyPose(this.lastPose, this.pose);
    this.hazardCount = 0; this.plough.active = false;
    this.ploughing = Math.max(0, this.ploughing - dt);
    this.mercy = Math.max(0, this.mercy - dt);
    // (a rider the lake has taken stops calling: look for it)
    if (this.riderSeen && this.rider && !this.rider.alive) { this.riderSeen = false; this.riderDown(); }
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.pose.flash = Math.max(0, this.pose.flash - dt * 3.6);
    if (this.kick && (this.kick.time -= dt) <= 0) this.kick = null;
    if (this.struck >= 0) { const eye = this.struck; this.struck = -1; this.answerStrike(eye); }
    if (this.vulnerable && (this.openTime -= dt) <= 0) this.shut();

    const raft = this.raft, lava = this.lava;
    lava.storm += (this.stormGoal - lava.storm) * ease(0.6, dt);
    const keel = raft.directionToWorld(this.scratch.set(1, 0, 0), this.scratch), run = Math.hypot(keel.x, keel.z) || 1;
    lava.shelter.x = raft.x; lava.shelter.y = raft.z;
    lava.shelterAxis.set(keel.x / run, keel.z / run, PIPE_HALF);
    lava.step(dt);
    this.runScript(dt);
    // A storm rocks the float on top of whatever leans on it.
    const rock = raft.mode === 'float' ? lava.storm / STORM : 0;
    raft.pitchBias = this.pinPitch + rock * 0.03 * Math.sin(this.time * 0.83);
    raft.rollBias = rock * 0.055 * Math.sin(this.time * 1.31 + 1.1);
    raft.step(dt, lava.height);
    if (raft.splash) this.splashdown(raft.splash.speed);
    this.cameraFloor += (raft.y - this.cameraFloor) * ease(1.7, dt);

    const pose = this.pose;
    for (let i = 0; i < 2; i++) {
      const hand = pose.hands[i];
      hand.curl = this.hands[i].step(dt, raft, hand.position, hand.quaternion, hand.curl);
    }
    this.head.step(dt, raft, pose.face, pose.gaze, pose.up);
    if (this.riderSeen) pose.pupil.lerp(this.riderWorld, ease(7, dt));
    for (let i = 0; i < 2; i++) {
      const eye = pose.eyes[i], dead = this.eyeDead[i];
      eye.open += ((dead ? 0.55 : this.vulnerable ? 1 : this.squint) - eye.open) * ease(this.vulnerable ? 14 : 6, dt);
      eye.glow += ((dead ? 0 : this.vulnerable ? 1 : 0.4) - eye.glow) * ease(8, dt);
      eye.broken += ((dead ? 1 : this.eyeCrack[i]) - eye.broken) * ease(7, dt);
    }
    pose.jaw += (this.jawGoal - pose.jaw) * ease(7, dt);
    pose.twist += (this.twistGoal - pose.twist) * ease(2.4, dt);
    pose.rage += (this.rageGoal - pose.rage) * ease(1.4, dt);
    this.stage.uHeat.value += (this.heatGoal - this.stage.uHeat.value) * ease(0.9, dt);
    const lens = this.lens, goal = this.lensGoal, k = ease(2.1, dt);
    lens.pull += (goal.pull - lens.pull) * k; lens.face += (goal.face - lens.face) * k;
    lens.side += (goal.side - lens.side) * k; lens.wide += (goal.wide - lens.wide) * k;
    lens.fore += (goal.fore - lens.fore) * k;
    solveColossus(pose, this.body);

    this.effects.step(dt);
    this.stage.uTime.value = this.time;
    this.hull.publish(); this.fire.publish();
    this.present(1);
  }

  private runScript(dt: number): void {
    if (!this.script) return;
    this.wait -= dt;
    // A script yields the seconds until it wants to run again; zero means next step.
    while (this.script && this.wait <= 1e-9) {
      const next = this.script.next(dt);
      if (next.done) { this.script = null; break; }
      if (next.value <= 0) { this.wait = 0; break; }
      this.wait += next.value;
    }
  }

  /** Let the rider feel the hull. Called from Player.step, after its own movement. */
  interact(dt: number, rider: PipeRider): void {
    this.rider = rider;
    this.riderSeen = rider.alive;
    this.riderSupported = rider.supported;
    this.riderLocal.copy(rider.position);
    const raft = this.raft, p = rider.position;
    const world = raft.toWorld(p, this.riderWorld);
    if (!rider.alive || dt <= 0) return;
    // A tilted floor is gravity with a sideways part; a hull that lurches leaves the board behind.
    const down = raft.downLocal, lurch = raft.accelLocal;
    let ax = down.x * SLIDE_GRAVITY - clamp(lurch.x, -30, 30) * LURCH + this.suction;
    const az = down.z * SLIDE_GRAVITY - clamp(lurch.z, -30, 30) * LURCH;
    // A sill stands across each end. It turns a board back, rolling or in the air: whatever is
    // carried toward an end is braked just hard enough to stop short of it, and nothing creeps
    // past where it stopped. Two things take a board over it: his fingers behind it on the floor,
    // and a hull tipped in earnest, whose low end is then as open as it looks. A wall, or the air
    // over one, keeps further from the end than the floor does: a coping ends in a horn.
    const end = Math.sign(p.x) || 1, toEnd = PIPE_HALF - Math.abs(p.x), out = rider.glide * end;
    const level = down.x * end > 0.02 ? clamp(1 - (Math.abs(raft.pitch) - 0.11) / 0.08, 0, 1) : 1;
    const room = !rider.supported || Math.abs(p.z) > FLAT + 0.8 ? WALL_SILL_ROOM : SILL_ROOM;
    let sill = 0;
    if (level > 0 && toEnd > -1) {
      if (toEnd < room) sill = -end * (Math.min(Math.max(0, out) / dt, 700) + 26 * Math.min(room - toEnd, 2));
      else if (out > 0) {
        const need = out * out / (2 * Math.max(0.2, toEnd - room));
        if (need > 3) sill = -end * Math.min(need * 1.25, 700);
      }
      sill *= level;
    }
    // The rake does not crush: it ploughs. A board on the floor in front of his fingers goes down
    // the trough at their speed, over the sill and off the end if it is still there when they arrive;
    // a wall climbed in time lets go of it.
    const plough = this.plough;
    if (plough.active && rider.supported && !rider.holding && p.x > plough.x0 && p.x < plough.x1
      && Math.abs(p.z) < RAKE_HALF && p.y < RAKE_REACH) {
      const short = -plough.speed - rider.glide;
      if (short < 0) ax += Math.max(short / dt, -900);
      sill = 0;
      if (!this.ploughing) { this.shake = Math.min(1, this.shake + 0.5); colossusVoice.kick(); }
      this.ploughing = 0.2;
      this.effects.burst(world, { count: 5, speed: [4, 13], up: 0.7, scatter: 0.9, size: [0.25, 0.6], life: [0.25, 0.55], gravity: 22 });
    }
    if (rider.supported && !rider.holding) rider.push(ax + sill, 0, az, dt);
    else if (rider.vertAir) {
      rider.drift((ax * AIR_SLIDE_SHARE + sill) * dt, 0);
      // A hull let go falls away under an air; its rider falls with it and hangs over the coping.
      if (raft.mode === 'free') rider.lift(AIR_GRAVITY * 0.94 * dt);
    }
    // The see-saw: the half he did not hit comes up under whoever is riding its walls. A rider
    // who is working the board takes the throw; one standing slack on it is only rocked, and the
    // throw waits for him for as long as the wall stays live.
    if (rider.driven) this.driven = DRIVEN_MEMORY; else this.driven = Math.max(0, this.driven - dt);
    const kick = this.kick;
    if (kick && this.driven > 0 && rider.supported && !rider.holding && rider.footing < 0.88 && p.x * kick.side > 2.5
      && Math.abs(p.x) < PIPE_HALF - 0.4 && p.z * kick.wall >= 0) {
      rider.launch(KICK_SPEED);
      this.kick = null;
      // (his eyes stay wide for as long as the throw is in the air)
      if (this.vulnerable) this.openTime = Math.max(this.openTime, 1.1);
      this.effects.burst(world, { count: 46, speed: [6, 20], up: 0.8, scatter: 0.8, size: [0.35, 0.9], life: [0.35, 0.8], gravity: 8, hue: 1 });
      colossusVoice.kick();
    }
    // The blow itself: an air that passes through an open eye.
    if (this.vulnerable && this.struck < 0 && !rider.supported) {
      for (let i = 0; i < 2; i++) {
        if (this.eyeDead[i] || world.distanceTo(this.body.eyes[i]) > COLOSSUS.eyeRadius + EYE_REACH) continue;
        this.struck = i;
        rider.rebound(-4);
        break;
      }
    }
    if (rider.immune) return;
    if (this.mercy <= 0 && this.struck < 0 && !rider.guarded) {
      for (let i = 0; i < this.hazardCount; i++) {
        const h = this.hazards[i];
        if (p.x < h.x0 || p.x > h.x1 || p.z < h.z0 || p.z > h.z1 || p.y < h.y0 || p.y > h.y1) continue;
        rider.kill(h.cause, this.origin.set(p.x, p.y + (h.cause === 'crush' ? 6 : -1.5), p.z));
        return;
      }
    }
    // Once he has fallen the hull is a safe place to stand, whatever washes over it.
    const aboard = Math.abs(p.x) < PIPE_HALF && Math.abs(p.z) < LIP + 1.5 && p.y > -0.5;
    if (world.y < this.lava.height(world.x, world.z) - 0.15 && !(this.defeated && aboard)) {
      rider.kill('blast', this.origin.set(p.x, p.y - 1.5, p.z));
      this.lava.ring(world.x, world.z, 0.7);
      this.effects.burst(world, { count: 30, speed: [5, 15], up: 0.8, scatter: 0.6, size: [0.4, 1], life: [0.5, 1.1] });
    }
  }

  // ---- script tools -----------------------------------------------------------

  private *waitFor(seconds: number, each?: (elapsed: number, k: number, dt: number) => void): Script {
    let elapsed = 0, dt = 0;
    while (elapsed < seconds) {
      each?.(elapsed, seconds > 0 ? elapsed / seconds : 1, dt);
      dt = yield 0;
      elapsed += dt;
    }
    each?.(seconds, 1, dt);
  }

  private *waitWhile(test: () => boolean, each?: (dt: number) => void): Script {
    while (test()) { const dt = yield 0; each?.(dt); }
  }

  private *chain(...parts: Script[]): Script {
    for (const part of parts) yield* part;
  }

  /** Kill what is inside this box of the pipe until the next step. */
  private hazard(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, cause: WipeoutCause): void {
    if (this.hazardCount >= MAX_HAZARDS) return;
    const h = this.hazards[this.hazardCount++];
    h.x0 = x0; h.x1 = x1; h.z0 = z0; h.z1 = z1; h.y0 = y0; h.y1 = y1; h.cause = cause;
  }

  private zone(index: number, x0: number, x1: number, z0: number, z1: number, boon: boolean): HullZone {
    const zone = this.hull.zones[index];
    zone.x0 = x0; zone.x1 = x1; zone.z0 = z0; zone.z1 = z1; zone.boon = boon; zone.strength = 0; zone.charge = 0;
    return zone;
  }

  /** Put down whatever he was doing: nothing of an attack outlives it. */
  private clearAttack(): void {
    for (const zone of this.hull.zones) zone.strength = zone.charge = 0;
    for (const shadow of this.hull.shadows) shadow.set(0, 0, 1, 0);
    for (const hand of this.hands) hand.cancel();
    this.hazardCount = 0;
    this.kick = null; this.suction = 0; this.pinPitch = 0;
    this.raft.heaveBias = 0;
    if (this.raft.mode === 'held') { this.raft.target.pitch = 0; this.raft.target.roll = 0; }
    this.fire.strength = 0; this.fire.reach = 0; this.fire.band = FIRE_BAND / CALDERA_PIPE.length;
    this.jawGoal = 0.08; this.twistGoal = 0;
    const lens = this.lensGoal;
    lens.pull = lens.face = lens.side = lens.wide = lens.fore = 0;
    this.attack = 'rest'; this.hint = null; this.countdown = -1;
    this.plough.active = false; this.ploughing = 0;
  }

  /** A hand hovering over the lake beside the pipe's far end. */
  private restHand(index: number, response = 2.2): void {
    const side = index ? 1 : -1, driver = this.hands[index];
    driver.cancel();
    driver.onPipe = false; driver.response = response; driver.goalCurl = 0.3;
    driver.goal.set(side * 31, 6.5, COLOSSUS.z + 28);
    driver.goalQuaternion.setFromEuler(EULER.set(0.2, side * -0.45, side * 0.2));
    // A hand on the hull or low over it is pulled up off it before it goes home: never back
    // along the trough, through the rider and the lens. (Not one under the keel: that would
    // come up through the hull.)
    const at = this.pose.hands[index].position, local = this.raft.toLocal(at, this.handLocal);
    if (local.y > -1 && local.y < HAND_CLEAR && Math.abs(local.x) < PIPE_HALF + 14 && Math.abs(local.z) < LIP + 12) {
      driver.lift(at, this.raft.y + HAND_CLEAR, 0.6, 4.5);
    }
  }

  /** A hand under the keel, palm up: the hull lies across his fingers. */
  private cradleHand(index: number, response = 14): void {
    const driver = this.hands[index];
    driver.cancel();
    driver.onPipe = true; driver.response = response; driver.goalCurl = 0.12;
    driver.goal.set(index ? -7 : 9, -5.4, index ? 7.5 : -7.5);
    driver.goalQuaternion.copy(index ? CRADLE_LEFT : CRADLE_RIGHT);
  }

  private settleHands(response?: number): void {
    for (let i = 0; i < 2; i++) {
      if (this.raft.mode === 'float') this.restHand(i, response); else this.cradleHand(i, response);
    }
  }

  /** Standing over the lake, looking down at the pipe. */
  private restHead(response = 2): void {
    const head = this.head, raft = this.raft;
    head.onPipe = false; head.response = response;
    head.goal.set(COLOSSUS.x, 39.5, COLOSSUS.z + 17.5);
    head.gaze.set(raft.x - head.goal.x, raft.y + 3 - head.goal.y, raft.z - head.goal.z).normalize();
    head.up.set(0, 1, 0);
  }

  private loomX(near: number): number { return clamp(this.riderLocal.x + LOOM_LEAD, near, LOOM_FAR + LOOM_LEAD); }

  /** Bend over the pipe: his face above its far half, looking straight down into it, an eye over each coping. */
  private loom(height: number, response: number, near: number): void {
    const head = this.head;
    head.onPipe = true; head.response = response;
    head.goal.set(this.loomX(near), height, 0);
    // (down into the trough and a little toward its near end: the lens behind the rider sees his eyes)
    head.gaze.set(-0.75, -0.66, 0).normalize();
    head.up.set(-0.66, 0.75, 0).normalize();
  }

  /** Keep his face over the rider while he looms. */
  private trackLoom(near: number): void {
    this.head.goal.x = this.loomX(near);
    this.hull.shadows[1].set(this.head.goal.x + 3, 0, 15, 0.3);
  }

  private open(seconds: number): void {
    if (this.defeated) return;
    this.vulnerable = true; this.openTime = seconds;
    colossusVoice.opening();
  }

  private shut(): void { this.vulnerable = false; this.openTime = 0; }

  /** Hold the game's clock at `scale` for `hold` real seconds, then let it run up to speed over `easing`. */
  private slowDown(scale: number, hold: number, easing: number): void {
    this.slowScale = scale; this.slowHold = hold; this.slowEase = this.slowSpan = easing;
  }

  /** Lava thrown up from the lake beside a point of the pipe. */
  private spray(x: number, z: number, strength: number): void {
    const at = this.raft.toWorld(this.scratch.set(x, 0, z), this.scratch);
    at.y = this.lava.height(at.x, at.z) + 0.4;
    this.effects.burst(at, { count: Math.round(64 * strength), speed: [9, 17 + 11 * strength], up: 0.72, scatter: 3.2,
      size: [0.55, 1.5], life: [0.8, 1.7], gravity: 30 });
  }

  /** Lava running off something that has just come up out of the lake. */
  private drip(world: THREE.Vector3, count: number, scatter: number): void {
    this.effects.burst(world, { count, speed: [1, 7], up: 0.1, scatter, size: [0.5, 1.3], life: [0.7, 1.5], gravity: 34 });
  }

  /** The living eye a blow must find, as a side of the pipe: -1, +1, or 0 while he has both. */
  private get liveWall(): number {
    return this.eyeDead[0] === this.eyeDead[1] ? 0 : this.eyeDead[0] ? 1 : -1;
  }

  // ---- the fight ----------------------------------------------------------------

  private *fight(intro: boolean): Script {
    if (intro) yield* this.rise();
    for (;;) {
      if (this.phase === 1) yield* this.adrift();
      else if (this.phase === 2) yield* this.gripped();
      else yield* this.eruption();
    }
  }

  /**
   * The pause between blows. It is never quite the same length twice, so a board's rhythm cannot
   * lock to his: the blow that caught a rider once will not catch the same pump the same way again.
   * After a death it is long enough to get back up to speed.
   */
  private *rest(seconds: number): Script {
    this.clearAttack();
    this.settleHands(2.2);
    this.restHead();
    if (this.fallen) yield* this.gloat();
    const warmup = this.warmup; this.warmup = 0;
    // The lake can take the rider in the pause itself: then the pause ends there, and the blow it
    // was waiting to throw waits for the rider instead.
    const total = seconds + warmup + 0.7 * this.dice();
    let elapsed = 0;
    yield* this.waitWhile(() => elapsed < total && !this.fallen, dt => { elapsed += dt; });
    if (this.fallen) yield* this.gloat();
  }

  /**
   * The rider is gone. The blow he was throwing he finishes; it is also the one he opens with
   * when the rider is back: the lesson is not skipped.
   */
  private riderDown(): void {
    if (this.defeated || this.fallen) return;
    this.fallen = true;
    if (BLOWS.has(this.attack) && this.beat > 0) this.beat--;
  }

  /** The lake has the board: he straightens up over it and laughs until it is back. */
  private *gloat(): Script {
    const head = this.head;
    this.attack = 'gloat';
    yield* this.waitFor(0.3);
    colossusVoice.laugh();
    const crown = head.goal.y;
    let t = 0;
    head.gaze.y += 0.3; head.gaze.normalize();
    yield* this.waitWhile(() => this.fallen, dt => {
      t += dt;
      // Four heaves of his chest, then he only watches.
      const heave = t < 1.4 ? Math.max(0, Math.sin(t * Math.PI / 0.17)) : 0;
      this.jawGoal = t < 1.4 ? 0.35 + 0.6 * heave : 0.12;
      head.goal.y = crown + 1.1 * heave;
    });
  }

  /** A fair die that owes nothing to the frame rate: the same fight from the same start, a different one after each death. */
  private dice(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** The opening: a still lake, then the mountain stands up out of it. */
  private *rise(): Script {
    const pose = this.pose, lens = this.lensGoal;
    this.attack = 'rise'; this.squint = 0.03;
    lens.wide = 0.3; lens.face = 0.55; lens.pull = 0.95;
    yield* this.waitFor(1.2);
    this.lava.ring(COLOSSUS.x, COLOSSUS.z + 4, 3.4);
    colossusVoice.collapse(3.4);
    let shed = 0;
    yield* this.waitFor(3.5, (_t, k, dt) => {
      pose.rise = k;
      this.shake = Math.max(this.shake, 0.42 * Math.sin(k * Math.PI));
      for (let i = 0; i < 2; i++) this.hands[i].goal.y = THREE.MathUtils.lerp(-60, 6.5, smooth(k * 1.3 - 0.3));
      // The lake pours off his crown and shoulders as they clear it.
      shed += dt;
      if (shed > 0.07 && k > 0.3 && k < 0.98) {
        shed = 0;
        this.drip(this.scratch.copy(this.body.head).setY(Math.max(2, this.body.head.y + 6)), 9, 13);
        this.drip(this.scratch.copy(this.body.shoulders[this.blows++ % 2]).setY(Math.max(2, this.body.waist.y + 14)), 7, 9);
        this.effects.burst(this.scratch.set(COLOSSUS.x, 1, COLOSSUS.z + 14), { count: 10, speed: [8, 24], up: 0.6, scatter: 22,
          size: [0.6, 1.6], life: [0.8, 1.6], gravity: 30 });
      }
    });
    pose.rise = 1; this.blows = 0;
    this.squint = 0.24; this.jawGoal = 1; this.heatGoal = 0.6;
    colossusVoice.roar(2.3);
    this.shake = Math.min(1, this.shake + 0.6);
    this.head.knock(0, 4, 10);
    yield* this.waitFor(2.1, (_t, k) => { this.shake = Math.max(this.shake, 0.3 * (1 - k)); });
    this.heatGoal = 0.35;
    yield* this.rest(0.9);
  }

  // Round one.
  private *adrift(): Script {
    while (this.phase === 1) {
      yield* this.rest(1.45);
      const move = ROUND_ONE[this.beat++ % ROUND_ONE.length];
      if (move === 'sweep') yield* this.sweep(1); else yield* this.slam(move === 'far' ? 1 : -1, 1);
    }
  }

  // Round three: the same blows in a storm, faster, at whichever eye he has left.
  private *eruption(): Script {
    while (this.phase === 3) {
      yield* this.rest(0.95);
      const move = ROUND_THREE[this.beat++ % ROUND_THREE.length];
      if (move === 'sweep') yield* this.sweep(ROUND_THREE_TEMPO); else yield* this.slam(move === 'far' ? 1 : -1, ROUND_THREE_TEMPO);
    }
  }

  /**
   * The hammer. A fist on one half of the pipe (`side` +1 the far half, -1 the near): that end
   * goes under the lake and the other comes up hard. To reach the near half he bends over the
   * pipe, and whoever the far walls throw goes up into his face.
   */
  private *slam(side: number, tempo: number): Script {
    const near = side < 0, index = this.blows++ % 2, driver = this.hands[index], raft = this.raft;
    const x = side * SLAM_AT, wall = near ? this.liveWall : 0;
    const zone = this.zone(0, x - SLAM_REACH, x + SLAM_REACH, 0, 0, false);
    // The other half is the gift: its walls, under the eye a blow can still find.
    const boon = this.zone(1, side > 0 ? -PIPE_HALF : 2.5, side > 0 ? -2.5 : PIPE_HALF,
      wall > 0 ? 0 : -LIP - 2, wall < 0 ? 0 : LIP + 2, true);
    const shadow = this.hull.shadows[0];
    this.attack = near ? 'near' : 'far';
    this.hint = near ? COLOSSUS_HINTS.kick : COLOSSUS_HINTS.clear;
    driver.onPipe = true; driver.response = 3.4; driver.goalCurl = 1;
    driver.goal.set(x, FIST_HIGH, 0);
    driver.goalQuaternion.copy(index ? ACROSS_LEFT : ACROSS_RIGHT);
    this.twistGoal = index ? -0.28 : 0.28; this.jawGoal = 0.4;
    colossusVoice.grunt();
    // (the near blow lands where the lens hangs: it goes in close under his arm, low and wide, his face over it)
    if (near) { this.loom(LOOM_HEIGHT, 1.8, LOOM_NEAR); this.lensGoal.fore = 1; this.lensGoal.wide = 1; this.lensGoal.face = 1; }
    else { this.lensGoal.pull = 0.25; this.lensGoal.face = 0.3; }
    yield* this.waitFor(SLAM_WINDUP * tempo, (_t, k) => {
      zone.strength = smooth(k * 5); zone.charge = k;
      boon.strength = 0.6 * smooth((k - 0.3) * 3); boon.charge = k;
      shadow.set(x, 0, 7 + 4 * k, 0.2 + 0.6 * k);
      driver.goal.y = FIST_HIGH + 3 * Math.sin(k * Math.PI);
      this.countdown = (1 - k) * SLAM_WINDUP * tempo + SLAM_FALL;
      if (near) this.trackLoom(LOOM_NEAR);
    });
    driver.goal.set(x, FIST_REST, 0);
    driver.strike(SLAM_FALL, this.pose.hands[index].position);
    this.jawGoal = 0.95;
    yield* this.waitFor(SLAM_FALL, (_t, k) => {
      zone.charge = 1; boon.strength = 0.6 + 0.4 * k;
      shadow.set(x, 0, 11 - 2 * k, 0.85);
      // The fist is a wall coming down: it strikes an air out of the sky on its way.
      const y = THREE.MathUtils.lerp(FIST_HIGH, FIST_REST, k * k * k);
      this.hazard(x - SLAM_REACH + 1, x + SLAM_REACH - 1, -LIP - 1.5, LIP + 1.5, y - 5, y + 3, 'crush');
      this.countdown = (1 - k) * SLAM_FALL;
      if (near) this.trackLoom(LOOM_NEAR);
    });
    // Impact: that end is driven under and held there; the hull swings about its middle.
    raft.vy -= 2.7; raft.pitchRate -= 0.72 * side;
    this.pinPitch = -0.17 * side; raft.heaveBias = -0.35;
    // The half that came up stays live while his eyes are on it: a board that reaches one of its
    // walls is thrown. With one eye left, only the wall under that eye throws.
    this.kick = { side: -side, time: near ? OPENING : KICK_WINDOW, wall: near ? this.liveWall : 0 };
    boon.strength = 1; boon.charge = 1; zone.strength = 0.55;
    this.shake = Math.min(1, this.shake + 0.85);
    colossusVoice.slam(1); colossusVoice.splash(0.8);
    this.spray(x, -LIP - 2.5, 1); this.spray(x, LIP + 2.5, 1); this.spray(side * (PIPE_HALF + 2), 0, 0.8);
    const hit = raft.toWorld(this.scratch.set(x, 0, 0), this.scratch);
    this.lava.ring(hit.x, hit.z, 2.8);
    if (near) {
      // The fist is down; the picture goes to where the blow can now be struck.
      this.open(OPENING);
    }
    this.countdown = -1;
    driver.response = 16; this.jawGoal = 0.25;
    let elapsed = 0, pinned = true;
    while (elapsed < SLAM_PIN || this.kick || (near && this.vulnerable)) {
      const dt = yield 0;
      elapsed += dt;
      boon.strength = this.kick ? 1 : Math.max(0, boon.strength - dt * 5);
      if (elapsed < SLAM_PIN) this.hazard(x - SLAM_REACH + 1, x + SLAM_REACH - 1, -LIP - 1.5, LIP + 1.5, -3, FIST_REST + 3, 'crush');
      else if (pinned) {
        // The fist comes off; the hull swings back.
        pinned = false;
        this.pinPitch = 0; raft.heaveBias = 0;
        zone.strength = 0; shadow.w = 0;
        this.restHand(index, 1.5);
        this.twistGoal = 0;
      }
      if (near) this.trackLoom(LOOM_NEAR);
    }
    boon.strength = 0;
  }

  /**
   * The rake. An open hand stood in the far end of the trough and ploughed down its whole
   * length. A board on the floor or low on a wall goes with his fingers, toward the near end
   * and over it; the top of a wall and the air over a coping are clear, and a board that climbs
   * out from in front of them is let go.
   */
  private *sweep(tempo: number): Script {
    const index = this.blows++ % 2, driver = this.hands[index], raft = this.raft, plough = this.plough;
    const zone = this.zone(0, -PIPE_HALF, PIPE_HALF, -RAKE_HALF, RAKE_HALF, false);
    const shadow = this.hull.shadows[0], head = this.head;
    this.attack = 'sweep'; this.hint = COLOSSUS_HINTS.walls;
    const speed = RAKE_SPEED / Math.sqrt(tempo);
    let x = PIPE_HALF + 10;
    driver.onPipe = true; driver.response = 3.2; driver.goalCurl = 0.1;
    driver.goal.set(x, RAKE_HEIGHT + 3, 0);
    driver.goalQuaternion.copy(RAKE);
    this.twistGoal = index ? -0.2 : 0.2; this.jawGoal = 0.3;
    this.lensGoal.pull = 0.3; this.lensGoal.face = 0.2;
    // He leans in behind the hand to push it the length of the pipe.
    head.onPipe = true; head.response = 1.6;
    head.goal.set(21, 31, 0); head.gaze.set(-0.55, -0.83, 0).normalize(); head.up.set(-0.83, 0.55, 0).normalize();
    colossusVoice.grunt();
    yield* this.waitFor(2 * tempo, (_t, k) => {
      zone.strength = smooth(k * 5); zone.charge = k;
      driver.goal.y = RAKE_HEIGHT + 3 * (1 - smooth(k * 1.4));
      shadow.set(PIPE_HALF - 2, 0, 9, 0.25 + 0.5 * k);
      this.countdown = (1 - k) * 2 * tempo + (x - 3.6 - this.riderLocal.x) / speed;
    });
    const last = -PIPE_HALF - 9;
    colossusVoice.scrape((x - last) / speed);
    driver.response = 22;
    let sparks = 0;
    while (x > last) {
      const dt = yield 0;
      x -= speed * dt;
      driver.goal.set(x, RAKE_HEIGHT, 0);
      head.goal.x = clamp(x + 16, 5, 21);
      // The hazard is where his fingers really are, not where they were told to be.
      const at = raft.toLocal(this.pose.hands[index].position, this.scratch).x;
      if (at < PIPE_HALF + 3 && at > -PIPE_HALF - 7) { plough.active = true; plough.x0 = at - 3.6; plough.x1 = at + 1.8; plough.speed = speed; }
      zone.x1 = clamp(at + 1.8, -PIPE_HALF, PIPE_HALF); zone.charge = 1;
      zone.strength = at > -PIPE_HALF ? 1 : 0;
      shadow.set(at, 0, 9, 0.8);
      this.countdown = at - 3.6 > this.riderLocal.x ? (at - 3.6 - this.riderLocal.x) / speed : -1;
      this.shake = Math.max(this.shake, 0.22);
      sparks += dt;
      if (sparks > 0.05 && Math.abs(at) < PIPE_HALF) {
        sparks = 0;
        for (const z of [-4.6, 4.6]) {
          this.effects.burst(raft.toWorld(this.scratchB.set(at - 3.4, 0.6, z), this.scratchB),
            { count: 7, speed: [5, 16], up: 0.55, scatter: 1.2, size: [0.25, 0.6], life: [0.25, 0.6], gravity: 22 });
        }
      }
    }
    zone.strength = 0; shadow.w = 0; this.countdown = -1;
    this.spray(-PIPE_HALF - 4, 0, 0.9);
    colossusVoice.splash(0.6);
  }

  // ---- taking a blow ------------------------------------------------------------

  /** A rider has gone through an open eye. */
  private answerStrike(eye: number): void {
    if (this.defeated) return;
    this.health = Math.max(0, this.health - 1);
    this.mercy = 2.4;
    this.shut();
    this.pose.flash = 1;
    this.shake = Math.min(1, this.shake + 0.6);
    this.slowDown(0.07, 0.1, 0.34);
    colossusVoice.eyeStrike();
    const at = this.body.eyes[eye];
    this.effects.burst(at, { count: 150, speed: [10, 38], up: 0.2, scatter: 1.4, size: [0.5, 1.5], life: [0.5, 1.3], gravity: 9, hue: 1,
      toward: this.pose.gaze, bias: 0.45, drag: 1.1 });
    // In the last round an eye that is struck goes out; the other takes a crack, then goes out too.
    if (this.phase === 3) {
      if (this.health === 2 || this.health === 0) this.eyeDead[eye] = true; else this.eyeCrack[eye] = 0.5;
    } else this.eyeCrack[eye] = Math.min(0.3, this.eyeCrack[eye] + 0.15);
    const round = this.health > 0 ? 3 - Math.floor((this.health - 1) / 3) : this.phase;
    if (this.health <= 0) this.script = this.fall();
    else if (round === this.phase) this.script = this.chain(this.flinch(eye), this.fight(false));
    else this.script = this.chain(this.flinch(eye), round === 2 ? this.seize() : this.drop(), this.fight(false));
    this.wait = 0;
  }

  /** A palm clapped over an eye, in the world. */
  private coverEye(index: number, eye: number, response: number): void {
    const driver = this.hands[index], body = this.body;
    driver.cancel();
    driver.onPipe = false; driver.response = response; driver.goalCurl = 0.25;
    const out = this.scratch.set(0, 0, 1).applyQuaternion(body.skull), crown = this.scratchB.set(0, 1, 0).applyQuaternion(body.skull);
    driver.goal.copy(body.eyes[eye]).addScaledVector(out, 5.5).addScaledVector(crown, -3);
    // Palm toward the face, fingers up over the brow.
    const across = this.origin.crossVectors(out, crown).normalize();
    driver.goalQuaternion.setFromRotationMatrix(this.basis.makeBasis(across, out, crown));
  }

  /** He reels. */
  private *flinch(eye: number): Script {
    this.clearAttack();
    this.attack = 'flinch';
    const head = this.head, held = this.raft.mode === 'held';
    colossusVoice.howl(1.5);
    this.jawGoal = 1;
    this.restHead(3.2);
    head.goal.y += 3; head.goal.z -= 5;
    head.gaze.set(eye ? -0.25 : 0.25, 0.18, 0.95).normalize();
    head.knock(eye ? -9 : 9, 16, -30);
    this.rageGoal = Math.min(1, this.rageGoal + 0.08);
    if (held) {
      // His grip shakes; the hull with it.
      this.settleHands();
      yield* this.waitFor(1.5, (t, k) => {
        this.raft.target.roll = 0.11 * Math.sin(t * 13) * (1 - k);
        this.raft.target.pitch = 0.05 * Math.sin(t * 9 + 1) * (1 - k);
      });
      this.raft.target.roll = this.raft.target.pitch = 0;
    } else {
      this.restHand(1 - eye, 2);
      yield* this.waitFor(1.5, () => this.coverEye(eye, eye, 7));
    }
    this.jawGoal = 0.1;
  }

  /** Round one ends: he takes the pipe out of the lake. */
  private *seize(): Script {
    const raft = this.raft, target = raft.target, lens = this.lensGoal;
    this.clearAttack();
    this.attack = 'seize'; this.phase = 2; this.beat = 0;
    this.rageGoal = 0.32; this.heatGoal = 0.55; this.stormGoal = 0.1;
    this.restHead(2.4);
    colossusVoice.roar(1.8); this.jawGoal = 0.9;
    lens.pull = 0.9; lens.wide = 0.2; lens.face = 0.4;
    // Both hands into the lake, either side of the hull.
    for (let i = 0; i < 2; i++) {
      this.cradleHand(i, 3.2);
      this.hands[i].goal.y = -15; this.hands[i].goal.z *= 2.3;
    }
    yield* this.waitFor(1, (t, _k, dt) => {
      if (t > 0.55 && t - dt <= 0.55) {
        this.spray(9, -LIP - 9, 1); this.spray(-7, LIP + 9, 1);
        colossusVoice.splash(1);
        this.shake = Math.min(1, this.shake + 0.4);
      }
    });
    this.jawGoal = 0.3;
    for (let i = 0; i < 2; i++) this.cradleHand(i, 4.5);
    yield* this.waitFor(0.75);
    // They close under the keel and it comes up out of the lava, streaming.
    raft.hold();
    const from = { x: raft.x, y: raft.y, z: raft.z };
    for (let i = 0; i < 2; i++) this.cradleHand(i);
    colossusVoice.scrape(2.4);
    let shed = 0;
    yield* this.waitFor(2.7, (t, k, dt) => {
      const lift = smooth(k);
      target.x = THREE.MathUtils.lerp(from.x, GRIP.x, lift); target.z = THREE.MathUtils.lerp(from.z, GRIP.z, lift);
      target.y = THREE.MathUtils.lerp(from.y, GRIP.y, lift);
      target.yaw = STATION.yaw;
      target.pitch = 0.07 * Math.sin(t * 2.6) * (1 - k); target.roll = 0.06 * Math.sin(t * 3.4 + 1) * (1 - k);
      this.shake = Math.max(this.shake, 0.25 * (1 - k));
      shed += dt;
      if (shed > 0.06 && k < 0.8) {
        shed = 0;
        const along = (this.blows++ % 7 - 3) * 7;
        this.drip(raft.toWorld(this.scratch.set(along, -3, (this.blows % 2 ? 1 : -1) * 6), this.scratch), 8, 2.5);
      }
    });
    target.x = GRIP.x; target.y = GRIP.y; target.z = GRIP.z; target.pitch = target.roll = 0;
    lens.pull = lens.wide = lens.face = 0;
    yield* this.waitFor(0.5);
  }

  /** Round two ends: he lets go. */
  private *drop(): Script {
    const raft = this.raft;
    this.clearAttack();
    this.attack = 'drop'; this.phase = 3; this.beat = 0;
    this.rageGoal = 0.62; this.heatGoal = 0.85;
    this.lensGoal.pull = 0.5; this.lensGoal.wide = 0.25;
    // Both hands to his face; nothing is holding the pipe.
    this.coverEye(0, 0, 6); this.coverEye(1, 1, 6);
    raft.release();
    raft.station.x = STATION.x; raft.station.z = STATION.z; raft.station.yaw = STATION.yaw;
    colossusVoice.fall(1);
    yield* this.waitWhile(() => raft.mode === 'free');
    this.stormGoal = STORM;
    yield* this.waitFor(0.9);
    colossusVoice.roar(2.2); this.jawGoal = 1;
    this.restHead(2.2);
    this.restHand(0, 1.6); this.restHand(1, 1.6);
    this.head.knock(0, 5, 12);
    this.shake = Math.min(1, this.shake + 0.45);
    yield* this.waitFor(1.9, (_t, k) => { this.shake = Math.max(this.shake, 0.3 * (1 - k)); });
  }

  /** A dropped hull meets the lake. */
  private splashdown(speed: number): void {
    const raft = this.raft, k = clamp(speed / 30, 0.3, 1);
    this.lava.ring(raft.x, raft.z, 5.5 * k);
    for (const [x, z] of [[-18, -11], [-18, 11], [0, -12], [0, 12], [18, -11], [18, 11], [-PIPE_HALF - 3, 0], [PIPE_HALF + 3, 0]] as const)
      this.spray(x, z, 0.5 + 0.7 * k);
    this.shake = Math.min(1, this.shake + 0.9 * k);
    colossusVoice.slam(0.8 * k); colossusVoice.splash(1);
  }

  // Round two.
  private *gripped(): Script {
    while (this.phase === 2) {
      yield* this.rest(1.25);
      const move = ROUND_TWO[this.beat++ % ROUND_TWO.length];
      if (move === 'breath') yield* this.breath(); else yield* this.pour(move === 'in' ? 1 : -1);
      yield* this.peer();
    }
  }

  /** His mouth at the far end of the trough, looking down its length. */
  private mouthToPipe(response: number): void {
    const head = this.head;
    head.onPipe = true; head.response = response;
    head.goal.set(PIPE_HALF + 2, 12.5, 0);
    head.gaze.set(-1, -0.15, 0).normalize();
    head.up.set(0, 1, 0);
  }

  /**
   * The cup tipped. `toward` +1 pours the trough into his open mouth at the far end, -1 out over
   * the lake at the near end. A board at rest goes with it; one that carves uphill, braces on a
   * lip or was already at the high end stays aboard.
   */
  private *pour(toward: number): Script {
    const target = this.raft.target, low = toward * PIPE_HALF;
    const zone = this.zone(0, Math.min(low, low - toward * 10), Math.max(low, low - toward * 10), 0, 0, false);
    this.attack = toward > 0 ? 'pour in' : 'pour out';
    this.hint = COLOSSUS_HINTS.uphill;
    // (the board fighting the slope is the picture: the lens stays with it, a little to the low side)
    this.lensGoal.side = 0.3 * toward; this.lensGoal.pull = 0.12; this.lensGoal.face = toward > 0 ? 0.2 : 0;
    if (toward > 0) { this.mouthToPipe(2.2); this.jawGoal = 1; }
    colossusVoice.grunt();
    // The tell: it tips the wrong way first, as a cup is drawn back before it is emptied.
    yield* this.waitFor(1.15, (_t, k) => {
      target.pitch = toward * 0.1 * Math.sin(k * Math.PI);
      zone.strength = smooth(k * 4); zone.charge = k;
      this.countdown = (1 - k) * 1.15;
    });
    this.countdown = -1;
    colossusVoice.scrape(POUR_HOLD + 0.6);
    yield* this.waitFor(0.75, (_t, k) => { target.pitch = -toward * POUR_ANGLE * smooth(k); zone.charge = 1; });
    yield* this.waitFor(POUR_HOLD, t => {
      target.pitch = -toward * POUR_ANGLE;
      target.roll = 0.075 * Math.sin(t * 2.3);
      // What goes out of the far end goes down his throat.
      if (toward > 0) this.hazard(PIPE_HALF + 0.8, PIPE_HALF + 16, -LIP - 3, LIP + 3, -16, 9, 'crush');
    });
    yield* this.waitFor(0.95, (_t, k) => {
      target.pitch = -toward * POUR_ANGLE * (1 - smooth(k)); target.roll *= 0.9;
      zone.strength = 1 - k;
    });
    target.pitch = target.roll = 0; zone.strength = 0;
    this.jawGoal = 0.1; this.lensGoal.side = 0; this.lensGoal.pull = 0; this.lensGoal.face = 0;
  }

  /** He puts his mouth to the far end, draws breath (and the rider with it), and blows fire the length of the trough. */
  private *breath(): Script {
    const zone = this.zone(0, -PIPE_HALF, PIPE_HALF, -FIRE_WIDTH, FIRE_WIDTH, false), fire = this.fire;
    this.attack = 'breath'; this.hint = COLOSSUS_HINTS.fire;
    this.mouthToPipe(2.4);
    this.lensGoal.pull = 0.15; this.lensGoal.face = 0.15;
    colossusVoice.inhale(INHALE);
    let embers = 0;
    yield* this.waitFor(INHALE, (_t, k, dt) => {
      this.jawGoal = 0.35 + 0.65 * k;
      this.suction = SUCTION * smooth(k * 2.5);
      zone.strength = smooth(k * 4); zone.charge = k;
      this.countdown = (1 - k) * INHALE + Math.max(0, PIPE_HALF - this.riderLocal.x) / FIRE_SPEED;
      // The air itself goes his way: embers off the lake stream up the trough into his mouth.
      embers += dt;
      if (embers > 0.045) {
        embers = 0;
        const from = this.raft.toWorld(this.scratch.set(-PIPE_HALF + 46 * ((this.time * 7.3) % 1), 1.5, 5 * Math.sin(this.time * 31)), this.scratch);
        this.effects.burst(from, { count: 4, speed: [22, 34], up: 0.1, scatter: 2.5, size: [0.25, 0.55], life: [0.5, 0.9], gravity: 0,
          toward: this.scratchB.subVectors(this.body.mouth, from).normalize(), bias: 0.92, drag: 0 });
      }
    });
    this.suction = 0; this.jawGoal = 1;
    colossusVoice.fire(FIRE_SECONDS);
    this.heatGoal = 1;
    let sparks = 0;
    yield* this.waitFor(FIRE_SECONDS, (t, k, dt) => {
      // A wave of it rolls the length of the trough: what it has passed is only scorched.
      const head = PIPE_HALF - t * FIRE_SPEED;
      fire.reach = (PIPE_HALF - head) / CALDERA_PIPE.length;
      fire.strength = Math.min(1, t * 10, (1 - k) * 9);
      zone.strength = 1 - k; zone.charge = 1;
      this.shake = Math.max(this.shake, 0.26);
      this.countdown = head > this.riderLocal.x ? (head - this.riderLocal.x) / FIRE_SPEED : -1;
      const from = Math.max(head, -PIPE_HALF), to = Math.min(head + FIRE_BAND, PIPE_HALF + 6);
      if (to > from) this.hazard(from, to, -FIRE_WIDTH, FIRE_WIDTH, -3, FIRE_DEPTH, 'blast');
      sparks += dt;
      if (sparks > 0.05 && head > -PIPE_HALF) {
        sparks = 0;
        const at = this.raft.toWorld(this.scratch.set(head + 1.5, 1.2, 4.6 * Math.sin(this.time * 23)), this.scratch);
        this.effects.burst(at, { count: 7, speed: [5, 15], up: 0.75, scatter: 2.2, size: [0.3, 0.8], life: [0.3, 0.7], gravity: 9 });
      }
    });
    fire.strength = 0; zone.strength = 0; this.countdown = -1;
    this.heatGoal = 0.55; this.jawGoal = 0.15;
  }

  /** He looks into the cup to see what is left: his eyes just over the copings, and open. */
  private *peer(): Script {
    if (this.fallen) return;
    this.clearAttack();
    this.settleHands();
    this.attack = 'peer'; this.hint = COLOSSUS_HINTS.eye;
    this.loom(PEER_HEIGHT, 2.3, PEER_NEAR);
    this.lensGoal.face = 0.35;
    const boon = this.zone(1, PEER_NEAR - 6, PIPE_HALF, this.liveWall > 0 ? 0 : -LIP - 2, this.liveWall < 0 ? 0 : LIP + 2, true);
    yield* this.waitFor(0.85, (_t, k) => { this.trackLoom(PEER_NEAR); boon.strength = 0.5 * k; boon.charge = 1; });
    this.open(OPENING);
    yield* this.waitWhile(() => this.vulnerable, () => this.trackLoom(PEER_NEAR));
    boon.strength = 0;
  }

  /** The last blow: blind, he goes over backward into his own lake. */
  private *fall(): Script {
    const pose = this.pose, head = this.head, lens = this.lensGoal;
    this.clearAttack();
    this.defeated = true; this.attack = 'fall';
    this.eyeDead[0] = this.eyeDead[1] = true;
    this.slowDown(0.22, 0.55, 1.3);
    this.rageGoal = 1; this.heatGoal = 1; this.jawGoal = 1; this.stormGoal = 0.25;
    colossusVoice.howl(2.8); colossusVoice.crack();
    lens.wide = 0.35; lens.pull = 1; lens.face = 0.8;
    this.restHead(2.6);
    head.goal.y += 3; head.gaze.set(0, 0.45, 0.9).normalize();
    head.knock(0, 20, -34);
    if (this.raft.mode !== 'float') {
      this.raft.release();
      this.raft.station.x = STATION.x; this.raft.station.z = STATION.z; this.raft.station.yaw = STATION.yaw;
    }
    let burst = 0;
    const crumble = (dt: number, rate: number): void => {
      burst += dt;
      if (burst < rate) return;
      burst = 0;
      const body = this.body, k = (this.blows++ % 5) / 4;
      this.effects.burst(this.scratch.lerpVectors(body.waist, body.head, k), { count: 16, speed: [6, 26], up: 0.35, scatter: 13,
        size: [0.6, 1.7], life: [0.7, 1.6], gravity: 26 });
    };
    yield* this.waitFor(1.7, (_t, _k, dt) => {
      this.coverEye(0, 0, 5); this.coverEye(1, 1, 5);
      this.shake = Math.max(this.shake, 0.35);
      crumble(dt, 0.09);
    });
    colossusVoice.collapse(4.4);
    // Over he goes: the crown swings back and down, the hands fly wide.
    head.response = 0.95;
    head.goal.set(COLOSSUS.x, 7, COLOSSUS.z - 47); head.gaze.set(0, 0.96, 0.28).normalize(); head.up.set(0, -0.28, 0.96).normalize();
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, driver = this.hands[i];
      driver.onPipe = false; driver.response = 1.1; driver.goalCurl = 0;
      driver.goal.set(side * 52, 20, COLOSSUS.z - 22);
      driver.goalQuaternion.setFromEuler(EULER.set(-1.2, 0, side * 0.6));
    }
    yield* this.waitFor(2.6, (_t, _k, dt) => { this.shake = Math.max(this.shake, 0.25); crumble(dt, 0.07); });
    // The lake takes him.
    this.lava.ring(COLOSSUS.x, COLOSSUS.z - 30, 6);
    for (let i = 0; i < 7; i++) {
      this.effects.burst(this.scratch.set(COLOSSUS.x + (i - 3) * 13, 1, COLOSSUS.z - 26 + Math.abs(i - 3) * 5),
        { count: 60, speed: [14, 52], up: 0.7, scatter: 7, size: [0.8, 2.2], life: [1.2, 2.6], gravity: 30 });
    }
    colossusVoice.slam(1); colossusVoice.splash(1);
    this.shake = 1;
    this.heatGoal = 0.12; this.rageGoal = 0.2; this.stormGoal = 0;
    lens.face = 0.2;
    yield* this.waitFor(3, (_t, k) => {
      pose.rise = 1 - 0.8 * smooth(k);
      for (let i = 0; i < 2; i++) this.hands[i].goal.y = 20 - 60 * smooth(k);
    });
    lens.wide = 0.15; lens.pull = 0.45; lens.face = 0;
    this.canFinish = true;
  }

  // ---- presentation -----------------------------------------------------------

  /** Real seconds in, simulation seconds out: a blow that tells stops the clock for an instant. */
  scaleTime(seconds: number): number {
    if (this.slowHold > 0) { this.slowHold -= seconds; return seconds * this.slowScale; }
    if (this.slowEase > 0) {
      this.slowEase = Math.max(0, this.slowEase - seconds);
      const k = this.slowSpan > 0 ? 1 - this.slowEase / this.slowSpan : 1;
      return seconds * THREE.MathUtils.lerp(this.slowScale, 1, k * k);
    }
    return seconds;
  }

  /** Place the drawn world for a moment between the last two fixed steps. */
  present(alpha: number): void {
    const k = clamp(alpha, 0, 1);
    this.framePosition.lerpVectors(this.lastPosition, this.raft.position, k);
    this.frameQuaternion.slerpQuaternions(this.lastQuaternion, this.raft.quaternion, k);
    this.frameMatrix.compose(this.framePosition, this.frameQuaternion, ONE);
    this.frameInverse.copy(this.frameMatrix).invert();
    this.world.matrix.copy(this.frameInverse);
    this.world.matrixWorldNeedsUpdate = true;
    this.stage.uRaft.value.copy(this.frameMatrix);
    this.rig.update(this.lastPose, this.pose, k);
    this.effects.present(k, this.stepSeconds);
  }

  /** Tell the world shaders where the lens is. `eye` is in the world. */
  setEye(eye: THREE.Vector3): void { this.stage.uEye.value.copy(eye); }

  /** Height of the drawing buffer in pixels: sparks are sized against it. */
  setViewport(height: number): void { this.stage.uViewport.value = Math.max(1, height); }

  /** True once after anything that teleports the picture: the lens must cut, not swing. */
  consumeCameraCut(): boolean { const cut = this.cameraCut; this.cameraCut = false; return cut; }

  /**
   * Where the lens wants to be this frame, in the world, for a rider at `rider` (world).
   * The pipe points at the chief and the lens looks down it from behind the rider: the U lies
   * open across the picture, airs rise to left and right, and he towers over its far end.
   * The lens follows the rider's place on the lake, never the hull's see-saw: on screen it is
   * the pipe that moves.
   */
  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect = 16 / 9): { fov: number; response: number } {
    const raft = this.raft, lens = this.lens, result = this.shotResult;
    const backX = raft.x - COLOSSUS.x, backZ = raft.z - COLOSSUS.z;
    const length = Math.hypot(backX, backZ) || 1;
    const bx = backX / length, bz = backZ / length;       // from the chief toward the lens
    const rx = bz, rz = -bx;                               // picture right
    const floor = this.cameraFloor;
    const depth = clamp((rider.x - raft.x) * bx + (rider.z - raft.z) * bz, -PIPE_HALF, PIPE_HALF);
    const across = clamp((rider.x - raft.x) * rx + (rider.z - raft.z) * rz, -LIP - 2, LIP + 2);
    const lift = Math.max(0, rider.y - floor - 6);
    // (a see-saw that throws the near end up would hide the trough behind it: the lens rides over)
    const rear = Math.max(0, -Math.sin(raft.pitch)) * PIPE_HALF;
    const along = depth * 0.8 * (1 - 0.65 * lens.pull);
    // Close behind the board and low over the copings: the rider is the size of the fight, and
    // everything of his stands over the picture. A cue draws it back for what needs the room.
    let reach = along + 17 + lens.pull * 24 + lift * 0.3;
    let height = 6 + lens.pull * 10 + lift * 0.45 + rear * 0.9;
    let side = across * 0.22 + lens.side * 15;
    if (lens.fore > 0.001) {
      // A blow on the near half lands where the lens would hang. The lens comes in front of the
      // fist, low under his arm with his face over it. A rider too close to it to be framed from
      // behind is framed from the other side of the trough, looked down on if he comes closer.
      const close = smooth((depth - FORE_DEPTH + 3) / 3), apart = smooth((depth - FORE_DEPTH + 7) / 4);
      reach = THREE.MathUtils.lerp(reach, Math.min(reach, FORE_DEPTH), lens.fore);
      height = THREE.MathUtils.lerp(height, FORE_LOW + lift * 0.45 + close * FORE_CLIMB, lens.fore);
      side = THREE.MathUtils.lerp(side, -across * 0.5, apart * lens.fore);
    }
    eye.set(raft.x + bx * reach + rx * side, floor + height, raft.z + bz * reach + rz * side);
    target.set(raft.x + bx * (along - 18) + rx * across * 0.45, floor + 8 + lift * 0.62, raft.z + bz * (along - 18) + rz * across * 0.45);
    // The shot always leans a little toward his face; a cue leans it further.
    target.lerp(this.pose.face, 0.1 + lens.face * 0.36);
    result.fov = 66 + lens.pull * 2 + lens.wide * 14;
    // Whatever the cue, the rider stays in the picture: the shot is turned, then pitched, to
    // within a margin of the frame's edges of the line from the lens to the board.
    const half = THREE.MathUtils.degToRad(result.fov * 0.5), margin = THREE.MathUtils.degToRad(6);
    const sideways = Math.atan(Math.tan(half) * Math.max(0.3, aspect)) - margin;
    let throwX = target.x - eye.x, throwZ = target.z - eye.z;
    const toX = rider.x - eye.x, toZ = rider.z - eye.z;
    if (Math.hypot(toX, toZ) > 0.5) {
      const off = Math.atan2(toX * throwZ - toZ * throwX, throwX * toX + throwZ * toZ);   // bearing of the board less the shot's heading
      if (Math.abs(off) > sideways) {
        const turn = off - Math.sign(off) * sideways, c = Math.cos(turn), s = Math.sin(turn);
        [throwX, throwZ] = [throwX * c + throwZ * s, throwZ * c - throwX * s];
        target.x = eye.x + throwX; target.z = eye.z + throwZ;
      }
    }
    const throwLength = Math.hypot(throwX, throwZ) || 1;
    // (measured along the line of sight, so a rider under the lens, or just behind it, is held too)
    const ahead = (toX * throwX + toZ * throwZ) / throwLength;
    const toRider = Math.atan2(rider.y - eye.y, ahead);
    const pitch = clamp(clamp(Math.atan2(target.y - eye.y, throwLength), toRider - half + margin, toRider + half - margin), -LOOK_LIMIT, LOOK_LIMIT);
    target.y = eye.y + Math.tan(pitch) * throwLength;
    return result;
  }

  /** A world direction as the level's own lights must see it, so the hull and rider are lit by the world, not by the pipe. */
  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(direction).applyQuaternion(INVERSE.copy(this.frameQuaternion).invert());
  }

  // ---- lifecycle --------------------------------------------------------------

  /** A death keeps the round and his wounds and puts the pipe back where that round has it; a hard restart begins again. */
  reset(hard: boolean): void {
    if (hard) {
      this.phase = 1; this.health = this.maxHealth; this.defeated = this.canFinish = false;
      this.beat = 0; this.blows = 0; this.time = 0; this.seed = FIGHT_SEED;
      this.eyeDead[0] = this.eyeDead[1] = false; this.eyeCrack[0] = this.eyeCrack[1] = 0;
      this.lava.reset();
    } else if (this.defeated) return;
    this.fallen = false;
    const raft = this.raft, pose = this.pose, round = this.phase;
    this.clearAttack();
    this.struck = -1; this.shut();
    this.mercy = hard ? 0 : 1.6;
    this.warmup = hard ? 0 : 2.4;
    this.slowScale = 1; this.slowHold = this.slowEase = 0;
    this.effects.clear();
    this.stormGoal = round === 3 ? STORM : round === 2 ? 0.1 : 0;
    this.heatGoal = round === 3 ? 0.85 : round === 2 ? 0.55 : 0.35;
    this.rageGoal = round === 3 ? 0.62 : round === 2 ? 0.32 : 0;
    if (!hard) { this.lava.storm = this.stormGoal; this.stage.uHeat.value = this.heatGoal; pose.rage = this.rageGoal; }
    else { this.stage.uHeat.value = 0.35; pose.rage = 0; }
    this.lava.shelter.x = STATION.x; this.lava.shelter.y = STATION.z;
    if (round === 2) {
      this.lava.shelter.x = GRIP.x; this.lava.shelter.y = GRIP.z;
      raft.station.x = STATION.x; raft.station.z = STATION.z; raft.station.yaw = STATION.yaw;
      raft.seize(GRIP.x, GRIP.y, GRIP.z, STATION.yaw);
    } else raft.place(STATION.x, STATION.z, STATION.yaw, this.lava.height);
    raft.pitchBias = raft.rollBias = raft.heaveBias = 0;
    this.lastPosition.copy(raft.position); this.lastQuaternion.copy(raft.quaternion);
    pose.rise = hard ? 0 : 1; pose.twist = 0; pose.jaw = 0.08; pose.flash = 0;
    this.squint = hard ? 0.03 : 0.24;
    this.restHead(); this.settleHands();
    this.head.snap(raft, pose.face, pose.gaze, pose.up);
    for (let i = 0; i < 2; i++) {
      if (hard) this.hands[i].goal.y = -60;
      pose.hands[i].curl = this.hands[i].snap(raft, pose.hands[i].position, pose.hands[i].quaternion);
      pose.eyes[i].open = this.squint; pose.eyes[i].glow = 0.4; pose.eyes[i].broken = this.eyeDead[i] ? 1 : this.eyeCrack[i];
    }
    pose.pupil.copy(raft.position);
    copyPose(this.lastPose, pose);
    solveColossus(pose, this.body);
    const lens = this.lens;
    lens.pull = hard ? 0.95 : 0; lens.face = lens.side = lens.fore = 0; lens.wide = hard ? 0.3 : 0;
    this.cameraFloor = raft.y;
    this.shake = 0; this.cameraCut = true;
    this.script = this.fight(hard); this.wait = 0;
    this.hull.publish(); this.fire.publish();
    this.present(1);
  }

  /** Start a round as if the ones before it had been won (playtests and the debug menu). */
  debugRound(round: number): void {
    const to = clamp(Math.round(round), 1, 3);
    this.reset(true);
    this.phase = to; this.health = this.maxHealth - (to - 1) * 3;
    this.reset(false);
  }

  dispose(): void {
    this.world.removeFromParent(); this.hull.group.removeFromParent(); this.fire.mesh.removeFromParent();
    this.lake.dispose(); this.scenery.dispose(); this.hull.dispose(); this.rig.dispose();
    this.effects.dispose(); this.fire.dispose();
  }

  get diagnostics() {
    const r = this.raft;
    return {
      phase: this.phase, health: this.health, defeated: this.defeated, canFinish: this.canFinish, time: this.time,
      attack: this.attack, beat: this.beat, countdown: this.countdown, vulnerable: this.vulnerable, openTime: this.openTime, hint: this.hint,
      mercy: this.mercy, ploughing: this.ploughing > 0, kick: this.kick ? { side: this.kick.side, time: this.kick.time } : null,
      eyeDead: [...this.eyeDead],
      /** His eyes and mouth in the pipe's own frame: what an air must reach. */
      eyes: this.body.eyes.map(eye => r.toLocal(eye, new THREE.Vector3()).toArray()),
      mouth: r.toLocal(this.body.mouth, new THREE.Vector3()).toArray(),
      hazards: this.hazards.slice(0, this.hazardCount).map(h => ({ ...h })),
      raft: { mode: r.mode, x: r.x, y: r.y, z: r.z, yaw: r.yaw, pitch: r.pitch, roll: r.roll },
      rider: { seen: this.riderSeen, supported: this.riderSupported, local: this.riderLocal.toArray(), world: this.riderWorld.toArray() },
      lava: this.lava.height(r.x, r.z), storm: this.lava.storm, coping: COPING,
    };
  }
}

const ONE = new THREE.Vector3(1, 1, 1);
const INVERSE = new THREE.Quaternion();
const EULER = new THREE.Euler();
