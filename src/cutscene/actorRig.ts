import * as THREE from 'three';
import {
  clipTimeAt,
  createProceduralMotionContext,
  RigBinding,
  sampleComposedClip,
  type AnimationClip,
  type ProceduralMotionContext,
} from '../animation';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from '../animation/elasticity';
import type { StormHead, StormHeadDesign } from '../character/stormHead';
import { Player } from '../player';
import { DialoguePerformance } from '../stormDialogue/performance';
import { DeckStance } from './deckStance';
import {
  evalEasing,
  type CutsceneActorSpec,
  type CutsceneActorTransformKey,
  type ProceduralActingBeat,
  type ProceduralActingTrack,
  type Vec3Tuple,
} from './schema';
import type { StageFrame } from './cameraEvaluator';

export interface CastMemberOptions {
  readonly spec: CutsceneActorSpec;
  readonly scene: THREE.Scene;
  readonly primaryPlayer: Player;
  readonly primaryBinding: RigBinding;
  readonly idleClip?: AnimationClip;
  readonly sampleGroundY?: (x: number, z: number, fallbackY: number) => number;
}

export interface EvaluatedProceduralBeat {
  headPitchDeg: number;
  headYawDeg: number;
  headRollDeg: number;
  torsoPitchDeg: number;
  torsoYawDeg: number;
  torsoRollDeg: number;
  leftArmRaise: number;
  rightArmRaise: number;
  leftArmOut: number;
  rightArmOut: number;
  leftElbowBendDeg: number;
  rightElbowBendDeg: number;
  torsoElastic: number;
  armElastic: number;
  kneeBend: number;
  tailPop: number;
  lookWeight: number;
}

const ZERO_BEAT: EvaluatedProceduralBeat = {
  headPitchDeg: 0,
  headYawDeg: 0,
  headRollDeg: 0,
  torsoPitchDeg: 0,
  torsoYawDeg: 0,
  torsoRollDeg: 0,
  leftArmRaise: 0,
  rightArmRaise: 0,
  leftArmOut: 0,
  rightArmOut: 0,
  leftElbowBendDeg: 0,
  rightElbowBendDeg: 0,
  torsoElastic: 0,
  armElastic: 0,
  kneeBend: 0,
  tailPop: 0,
  lookWeight: 0.65,
};

function beatField(beat: ProceduralActingBeat, key: keyof EvaluatedProceduralBeat): number {
  const val = beat[key];
  return typeof val === 'number' ? val : ZERO_BEAT[key];
}

export function sampleProceduralBeat(track: ProceduralActingTrack, time: number): EvaluatedProceduralBeat {
  const beats = track.beats;
  if (!beats.length) return { ...ZERO_BEAT };
  if (beats.length === 1 || time <= beats[0].t) {
    return Object.fromEntries(
      (Object.keys(ZERO_BEAT) as Array<keyof EvaluatedProceduralBeat>).map(k => [k, beatField(beats[0], k)]),
    ) as unknown as EvaluatedProceduralBeat;
  }
  const last = beats[beats.length - 1];
  if (time >= last.t) {
    return Object.fromEntries(
      (Object.keys(ZERO_BEAT) as Array<keyof EvaluatedProceduralBeat>).map(k => [k, beatField(last, k)]),
    ) as unknown as EvaluatedProceduralBeat;
  }
  let idx = 0;
  for (let i = 1; i < beats.length; i++) {
    if (time <= beats[i].t) {
      idx = i - 1;
      break;
    }
  }
  const b0 = beats[idx];
  const b1 = beats[idx + 1];
  const span = Math.max(1e-6, b1.t - b0.t);
  const u = evalEasing((time - b0.t) / span, b1.easing ?? b0.easing ?? 'smoothstep');
  const out = { ...ZERO_BEAT };
  for (const k of Object.keys(ZERO_BEAT) as Array<keyof EvaluatedProceduralBeat>) {
    out[k] = THREE.MathUtils.lerp(beatField(b0, k), beatField(b1, k), u);
  }
  return out;
}

function blinkEnvelope(time: number, center: number): number {
  const dt = time - center;
  if (dt < -0.075 || dt > 0.165) return 0;
  if (dt < -0.012) return evalEasing((dt + 0.075) / 0.063, 'smootherstep');
  if (dt <= 0.012) return 1;
  return 1 - evalEasing((dt - 0.012) / 0.153, 'smoothstep');
}

export function sampleProceduralFace(
  track: ProceduralActingTrack,
  time: number,
): Record<string, number> {
  const beats = track.beats;
  const weights: Record<string, number> = Object.create(null);
  let gx = 0;
  let gy = 0;

  if (beats.length > 0) {
    let b0 = beats[0];
    let b1 = beats[0];
    let u = 0;
    if (time <= beats[0].t) {
      b0 = b1 = beats[0];
    } else if (time >= beats[beats.length - 1].t) {
      b0 = b1 = beats[beats.length - 1];
    } else {
      for (let i = 1; i < beats.length; i++) {
        if (time <= beats[i].t) {
          b0 = beats[i - 1];
          b1 = beats[i];
          u = evalEasing((time - b0.t) / Math.max(1e-6, b1.t - b0.t), b1.easing ?? b0.easing ?? 'smoothstep');
          break;
        }
      }
    }
    const keys = new Set<string>([
      ...Object.keys(b0.face ?? {}),
      ...Object.keys(b1.face ?? {}),
    ]);
    for (const k of keys) {
      weights[k] = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(b0.face?.[k] ?? 0, b1.face?.[k] ?? 0, u),
        0,
        1,
      );
    }
    const g0 = b0.gaze ?? [0, 0];
    const g1 = b1.gaze ?? [0, 0];
    gx = THREE.MathUtils.lerp(g0[0], g1[0], u);
    gy = THREE.MathUtils.lerp(g0[1], g1[1], u);
  }

  // Independent natural blinks with physical eyelid over-closure prevention.
  let blL = 0;
  let blR = 0;
  for (const center of track.blinkTimes ?? []) {
    blL = Math.max(blL, blinkEnvelope(time, center));
    blR = Math.max(blR, blinkEnvelope(time, center + 0.011));
  }
  const blMax = Math.max(blL, blR);
  if (blMax > 0 && 'Face_Compressed' in weights) {
    weights.Face_Compressed *= 1 - 0.65 * blMax;
  }
  const comp = weights.Face_Compressed ?? 0;
  const smirk = weights.Face_Smirk ?? 0;
  const angry = weights.Face_Angry ?? 0;
  const annoyed = weights.Face_Annoyed ?? 0;
  const exprLidL = 0.66 * comp + 0.37 * smirk + 0.14 * angry + 0.18 * annoyed
    + 0.12 * (weights.browDownLeft ?? 0) + 0.14 * (weights.cheekSquintLeft ?? 0);
  const exprLidR = 0.66 * comp + 0.37 * smirk + 0.14 * angry + 0.18 * annoyed
    + 0.12 * (weights.browDownRight ?? 0) + 0.14 * (weights.cheekSquintRight ?? 0);
  const capL = THREE.MathUtils.clamp(0.95 - exprLidL, 0, 0.95);
  const capR = THREE.MathUtils.clamp(0.95 - exprLidR, 0, 0.95);
  weights.eyeBlinkLeft = Math.min(capL, Math.max(weights.eyeBlinkLeft ?? 0, blL * capL));
  weights.eyeBlinkRight = Math.min(capR, Math.max(weights.eyeBlinkRight ?? 0, blR * capR));

  const h = THREE.MathUtils.clamp(gx, -0.55, 0.55);
  const v = THREE.MathUtils.clamp(gy, -0.45, 0.45);
  weights.eyeLookOutLeft = Math.max(0, h);
  weights.eyeLookInRight = Math.max(0, h);
  weights.eyeLookInLeft = Math.max(0, -h);
  weights.eyeLookOutRight = Math.max(0, -h);
  weights.eyeLookUpLeft = Math.max(0, v);
  weights.eyeLookUpRight = Math.max(0, v);
  weights.eyeLookDownLeft = Math.max(0, -v);
  weights.eyeLookDownRight = Math.max(0, -v);

  return weights;
}

export function sampleTransformKeys(
  baseOffset: Vec3Tuple,
  baseYawDeg: number,
  keys: readonly CutsceneActorTransformKey[] | undefined,
  time: number,
): { offset: Vec3Tuple; yawDeg: number } {
  if (!keys?.length) return { offset: [...baseOffset], yawDeg: baseYawDeg };
  if (keys.length === 1 || time <= keys[0].t) {
    return { offset: [...keys[0].offset], yawDeg: keys[0].yawDeg };
  }
  const last = keys[keys.length - 1];
  if (time >= last.t) {
    return { offset: [...last.offset], yawDeg: last.yawDeg };
  }
  let idx = 0;
  for (let i = 1; i < keys.length; i++) {
    if (time <= keys[i].t) {
      idx = i - 1;
      break;
    }
  }
  const k0 = keys[idx];
  const k1 = keys[idx + 1];
  const u = evalEasing((time - k0.t) / Math.max(1e-6, k1.t - k0.t), k1.easing ?? k0.easing ?? 'smoothstep');
  return {
    offset: [
      THREE.MathUtils.lerp(k0.offset[0], k1.offset[0], u),
      THREE.MathUtils.lerp(k0.offset[1], k1.offset[1], u),
      THREE.MathUtils.lerp(k0.offset[2], k1.offset[2], u),
    ],
    yawDeg: THREE.MathUtils.lerp(k0.yawDeg, k1.yawDeg, u),
  };
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qDelta = new THREE.Quaternion();
const _qYaw = new THREE.Quaternion();
const _vWorld = new THREE.Vector3();
const _vLocal = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

export class CutsceneActorInstance {
  readonly id: string;
  readonly spec: CutsceneActorSpec;
  readonly player: Player;
  readonly binding: RigBinding;
  readonly isSpawned: boolean;

  private readonly actorScene: THREE.Scene | null;
  private readonly idleClip?: AnimationClip;
  private readonly motion: ProceduralMotionContext;
  private readonly elasticity = characterElasticityAmplitudes('storm-avatar');
  private readonly headBone: THREE.Object3D;
  private readonly neckBone: THREE.Object3D;
  private readonly spineBone: THREE.Object3D | null;
  private readonly chestBone: THREE.Object3D;
  private readonly shoulderLeft: THREE.Object3D | null;
  private readonly shoulderRight: THREE.Object3D | null;
  private readonly elbowLeft: THREE.Object3D | null;
  private readonly elbowRight: THREE.Object3D | null;
  private readonly wristLeft: THREE.Object3D | null;
  private readonly wristRight: THREE.Object3D | null;
  private readonly board: THREE.Object3D | null;
  private readonly stance?: DeckStance;
  private readonly boardInitiallyVisible?: boolean;
  private readonly restEar = new THREE.Vector3();
  private readonly currentEar = new THREE.Vector3();
  private readonly earOffset = new THREE.Vector3();
  private readonly sampleGroundY?: (x: number, z: number, fallbackY: number) => number;
  private readonly initialScale = new THREE.Vector3();
  private readonly blockingOrigin?: {position:THREE.Vector3; rotation:THREE.Quaternion};
  private readonly restoreStormHead: boolean = false;
  /** The hero's own head design, to put back when the sequence lets go of it. */
  private heroHeadDesign: StormHeadDesign | null = null;

  private stormFace: StormHead | null = null;
  private performances = new Map<string, DialoguePerformance>();
  private activeTakeId: string | null = null;
  private disposed = false;

  constructor(opts: CastMemberOptions) {
    this.spec = opts.spec;
    this.id = opts.spec.id;
    this.idleClip = opts.idleClip;
    this.sampleGroundY = opts.sampleGroundY;
    this.motion = createProceduralMotionContext();

    if (opts.spec.role === 'primary-player') {
      this.isSpawned = false;
      this.actorScene = null;
      this.player = opts.primaryPlayer;
      if (opts.spec.appearance.head === 'storm') {
        // The hero can wear a design for the length of the sequence, like any other actor.
        if (opts.spec.appearance.stormSculpt) {
          this.heroHeadDesign = this.player.stormHeadDesign;
          this.player.setStormHeadDesign(opts.spec.appearance.stormSculpt);
        }
        this.player.setCharacterHeadStyle('storm', false);
      } else if (opts.spec.appearance.head === 'skull' && this.player.characterHeadStyle === 'storm') {
        // A skull role can be played while testing Storm. Borrow the
        // skull for this shot without changing the saved head choice.
        this.restoreStormHead = true;
        this.player.setCharacterHeadStyle('skull', false);
      }
      const rig = this.player.enterAnimationPreview();
      if (opts.spec.transformKeys?.length) {
        this.blockingOrigin = {
          position: this.player.group.position.clone(),
          rotation: this.player.group.quaternion.clone(),
        };
      }
      this.binding = opts.primaryBinding;
      this.headBone = rig.root.getObjectByName('head')!;
      this.neckBone = this.headBone.parent!;
      this.spineBone = rig.root.getObjectByName('spine') ?? null;
      this.chestBone = rig.root.getObjectByName('chest')!;
      this.shoulderLeft = rig.root.getObjectByName('shoulder-left') ?? null;
      this.shoulderRight = rig.root.getObjectByName('shoulder-right') ?? null;
      this.elbowLeft = rig.root.getObjectByName('elbow-left') ?? null;
      this.elbowRight = rig.root.getObjectByName('elbow-right') ?? null;
      this.wristLeft = rig.root.getObjectByName('wrist-left') ?? null;
      this.wristRight = rig.root.getObjectByName('wrist-right') ?? null;
      this.board = rig.root.getObjectByName('board') ?? null;
      this.boardInitiallyVisible = this.board?.visible;
      if (this.board) this.board.visible = !!opts.spec.appearance.showBoard;
      this.initialScale.copy(this.player.group.scale);
    } else {
      this.isSpawned = true;
      this.actorScene = new THREE.Scene();
      this.actorScene.name = `cutscene-actor-${opts.spec.id}`;
      opts.scene.add(this.actorScene);
      const rivalColor = opts.spec.appearance.head === 'rival'
        ? (opts.spec.appearance.rivalColor ?? '#1fa9d8')
        : null;
      this.player = new Player(this.actorScene, rivalColor, opts.spec.appearance.stormSculpt);
      this.player.setDetachedHeadStyle(opts.spec.appearance.head === 'storm' ? 'storm' : 'skull');
      const rig = this.player.enterAnimationPreview();
      this.binding = RigBinding.fromSculptRuntime(rig.root);
      this.headBone = rig.root.getObjectByName('head')!;
      this.neckBone = this.headBone.parent!;
      this.spineBone = rig.root.getObjectByName('spine') ?? null;
      this.chestBone = rig.root.getObjectByName('chest')!;
      this.shoulderLeft = rig.root.getObjectByName('shoulder-left') ?? null;
      this.shoulderRight = rig.root.getObjectByName('shoulder-right') ?? null;
      this.elbowLeft = rig.root.getObjectByName('elbow-left') ?? null;
      this.elbowRight = rig.root.getObjectByName('elbow-right') ?? null;
      this.wristLeft = rig.root.getObjectByName('wrist-left') ?? null;
      this.wristRight = rig.root.getObjectByName('wrist-right') ?? null;
      this.board = rig.root.getObjectByName('board') ?? null;
      if (this.board) this.board.visible = !!opts.spec.appearance.showBoard;
      if (opts.spec.scale && opts.spec.scale !== 1) {
        this.player.group.scale.setScalar(opts.spec.scale);
      }
      this.initialScale.copy(this.player.group.scale);
    }
    if (this.board && this.spec.proceduralActing?.deckStance) {
      this.stance = new DeckStance(this.player.animationRig.root, this.player.group, opts.scene, this.spec.proceduralActing.pickupAt);
    }
  }

  async prepareHead(): Promise<StormHead | null> {
    if (this.spec.appearance.head !== 'storm') return null;
    this.stormFace = await this.player.loadStormHead();
    return this.stormFace;
  }

  get face(): StormHead | null {
    return this.stormFace;
  }

  setPerformances(map: Map<string, DialoguePerformance>, activeTakeId: string): void {
    this.performances = map;
    this.activeTakeId = activeTakeId;
    // Restore active wristRestYaw/Pitch/Roll on hand-rest-orientation-left/right
    // before bindBody snapshots mountInverse; otherwise enterAnimationPreview()'s
    // cleared -90° rest mount flips both palms ~180° inside-out.
    this.poseIdle(0);
    this.player.syncCharacterAppearance();
    for (const perf of this.performances.values()) {
      perf.bindBody(this.binding);
    }
  }

  setActiveTake(takeId: string): void {
    if (this.performances.has(takeId)) this.activeTakeId = takeId;
  }

  captureRestEarPivot(): void {
    if (!this.stormFace) return;
    this.poseIdle(0);
    this.player.syncCharacterAppearance();
    this.readEar(this.restEar);
  }

  private readEar(target: THREE.Vector3): THREE.Vector3 {
    if (!this.stormFace) return target.set(0, 0, 0);
    return this.neckBone.worldToLocal(
      this.stormFace.root.localToWorld(target.copy(this.stormFace.earMidpoint)),
    );
  }

  private poseIdle(time: number, performance?: DialoguePerformance, procDeforms?: Record<string, number>): void {
    const tClip = time + (this.spec.idleTimeOffset ?? 0);
    if (this.idleClip) {
      const pose = sampleComposedClip(this.idleClip, clipTimeAt(this.idleClip, tClip), this.motion);
      this.binding.applyPose(pose, { resetUnspecified: true, strict: false });
      let deforms = performance ? performance.bodyDeformations(time, pose.scalars) : pose.scalars;
      if (procDeforms) {
        deforms = { ...deforms };
        for (const [k, mul] of Object.entries(procDeforms)) {
          deforms[k] = (deforms[k] ?? 1) * mul;
        }
      }
      this.player.applyAnimationDeformations(deforms);
    } else {
      this.binding.resetPose();
      let deforms = performance ? performance.bodyDeformations(time, {}) : {};
      if (procDeforms) deforms = { ...deforms, ...procDeforms };
      this.player.applyAnimationDeformations(deforms);
    }
  }

  plantDeck(mark:THREE.Vector3, yawDeg:number):void {
    if (this.sampleGroundY) {
      this.stance?.plant(this.player.group,mark,THREE.MathUtils.degToRad(yawDeg),this.sampleGroundY);
    }
  }

  /** Position an actor in stage-local coordinates (with ground-plane snapping when requested). */
  placeOnStage(stage: StageFrame, time: number): void {
    if (!this.isSpawned && !this.blockingOrigin) return;
    const { offset, yawDeg } = sampleTransformKeys(
      this.spec.offset,
      this.spec.yawDeg,
      this.spec.transformKeys,
      time,
    );
    _vWorld.set(offset[0], 0, offset[2]).applyQuaternion(stage.quaternion).add(stage.origin);
    const groundY = this.isSpawned && this.spec.snapToGround !== false && this.sampleGroundY
      ? this.sampleGroundY(_vWorld.x, _vWorld.z, stage.origin.y)
      : stage.origin.y;
    this.player.group.position.set(_vWorld.x, groundY + offset[1], _vWorld.z);
    _qYaw.setFromAxisAngle(_upAxis, THREE.MathUtils.degToRad(yawDeg));
    this.player.group.quaternion.copy(stage.quaternion).multiply(_qYaw);
    this.stance?.align(this.player.group,offset[1]);
    this.player.group.updateMatrixWorld(true);
  }

  /** Sample this actor's pose at timeline time `time` (supports baked performance OR procedural acting). */
  sample(
    time: number,
    stage: StageFrame,
    anchors: ReadonlyMap<string, THREE.Vector3>,
    takeOverride?: string,
  ): void {
    if (this.disposed) return;
    // The first framing probe establishes the stage from the untouched
    // player transform. Root blocking belongs only to the preview.
    if (this.isSpawned || takeOverride === undefined) this.placeOnStage(stage, time);

    const perfId = takeOverride ?? this.activeTakeId;
    const perf = perfId ? this.performances.get(perfId) : undefined;
    const proc = this.spec.proceduralActing;

    let procDeforms: Record<string, number> | undefined;
    let beat: EvaluatedProceduralBeat | undefined;
    if (proc) {
      beat = sampleProceduralBeat(proc, time);
      const rate = proc.breathRateHz ?? 0.38;
      const phase = proc.breathPhase ?? 0;
      const amp = proc.breathAmp ?? 1;
      const breath = Math.sin(2 * Math.PI * (time * rate + phase)) * amp;
      const torsoAcc = THREE.MathUtils.clamp(beat.torsoElastic + 0.14 * breath, -1, 1);
      const armAcc = THREE.MathUtils.clamp(beat.armElastic, -0.5, 1);
      procDeforms = {};
      for (const [control, part] of ELASTIC_LENGTH_CONTROLS) {
        if (part > 2) continue; // planted legs strictly untouched
        const val = part === 0 ? torsoAcc : armAcc;
        procDeforms[control] = 1 + this.elasticity[part] * val;
      }
    }

    this.poseIdle(time, perf, procDeforms);

    let hasBodyMotion = false;
    if (perf) {
      perf.sample(time);
      this.chestBone.quaternion.multiply(perf.chestRotation);
      this.headBone.quaternion.multiply(perf.rotation);
      this.stormFace?.apply(perf.weights);
      hasBodyMotion = perf.hasBodyMotion;
    }

    if (proc && beat) {
      const rate = proc.breathRateHz ?? 0.38;
      const phase = proc.breathPhase ?? 0;
      const amp = proc.breathAmp ?? 1;
      const breath = Math.sin(2 * Math.PI * (time * rate + phase)) * amp;

      if (this.spineBone) {
        _euler.set(
          THREE.MathUtils.degToRad(beat.torsoPitchDeg * 0.45 + breath * 1.1),
          THREE.MathUtils.degToRad(beat.torsoYawDeg * 0.45),
          THREE.MathUtils.degToRad(beat.torsoRollDeg * 0.45),
          'YXZ',
        );
        this.spineBone.quaternion.multiply(_qDelta.setFromEuler(_euler));
      }
      _euler.set(
        THREE.MathUtils.degToRad(beat.torsoPitchDeg * 0.55 + breath * 1.4),
        THREE.MathUtils.degToRad(beat.torsoYawDeg * 0.55),
        THREE.MathUtils.degToRad(beat.torsoRollDeg * 0.55),
        'YXZ',
      );
      this.chestBone.quaternion.multiply(_qDelta.setFromEuler(_euler));

      // Expressive supporting-cast arms (hype raises, nods, fist pumps).
      const armActive = Math.max(
        Math.abs(beat.leftArmRaise),
        Math.abs(beat.rightArmRaise),
        Math.abs(beat.leftArmOut),
        Math.abs(beat.rightArmOut),
      ) > 0.03;
      if (this.shoulderLeft) {
        _euler.set(
          THREE.MathUtils.degToRad(-beat.leftArmRaise * 112 - breath * 2.2),
          0,
          THREE.MathUtils.degToRad(beat.leftArmOut * 42 + beat.leftArmRaise * 18 + breath * 1.6),
          'YXZ',
        );
        this.shoulderLeft.quaternion.multiply(_qDelta.setFromEuler(_euler));
      }
      if (this.shoulderRight) {
        _euler.set(
          THREE.MathUtils.degToRad(-beat.rightArmRaise * 112 - breath * 2.2),
          0,
          THREE.MathUtils.degToRad(-beat.rightArmOut * 42 - beat.rightArmRaise * 18 - breath * 1.6),
          'YXZ',
        );
        this.shoulderRight.quaternion.multiply(_qDelta.setFromEuler(_euler));
      }
      if (this.elbowLeft && Math.abs(beat.leftElbowBendDeg) > 0.1) {
        _euler.set(THREE.MathUtils.degToRad(-beat.leftElbowBendDeg), 0, 0, 'YXZ');
        this.elbowLeft.quaternion.multiply(_qDelta.setFromEuler(_euler));
      }
      if (this.elbowRight && Math.abs(beat.rightElbowBendDeg) > 0.1) {
        _euler.set(THREE.MathUtils.degToRad(-beat.rightElbowBendDeg), 0, 0, 'YXZ');
        this.elbowRight.quaternion.multiply(_qDelta.setFromEuler(_euler));
      }
      // Open raised palms naturally: palm-up during mid-chest gestures, palm-forward during overhead cheers.
      const wristTwistDeg = (raise: number): number => {
        const lift = THREE.MathUtils.smoothstep(raise, 0.08, 0.35);
        const overhead = THREE.MathUtils.smoothstep(raise, 0.52, 0.80);
        return lift * THREE.MathUtils.lerp(62, -45, overhead);
      };
      if (this.wristLeft && beat.leftArmRaise > 0.08) {
        _euler.set(0, THREE.MathUtils.degToRad(wristTwistDeg(beat.leftArmRaise)), 0, 'YXZ');
        this.wristLeft.quaternion.multiply(_qDelta.setFromEuler(_euler));
      }
      if (this.wristRight && beat.rightArmRaise > 0.08) {
        _euler.set(0, THREE.MathUtils.degToRad(-wristTwistDeg(beat.rightArmRaise)), 0, 'YXZ');
        this.wristRight.quaternion.multiply(_qDelta.setFromEuler(_euler));
      }
      if (armActive) hasBodyMotion = true;

      // Subtle head look-at toward speaker or camera blended with authored reaction nods/tilts.
      let lookYaw = 0;
      let lookPitch = 0;
      if (proc.lookAtTarget && beat.lookWeight > 0.01) {
        const targetWorld = anchors.get(proc.lookAtTarget);
        if (targetWorld) {
          this.neckBone.updateWorldMatrix(true, false);
          _vLocal.copy(targetWorld);
          this.neckBone.worldToLocal(_vLocal);
          const horiz = Math.hypot(_vLocal.x, _vLocal.z);
          if (horiz > 0.05) {
            lookYaw = THREE.MathUtils.clamp(Math.atan2(_vLocal.x, _vLocal.z), -0.62, 0.62) * beat.lookWeight;
            lookPitch = THREE.MathUtils.clamp(-Math.atan2(_vLocal.y, horiz), -0.28, 0.28) * beat.lookWeight;
          }
        }
      }
      _euler.set(
        lookPitch + THREE.MathUtils.degToRad(beat.headPitchDeg + breath * 1.2),
        lookYaw + THREE.MathUtils.degToRad(beat.headYawDeg),
        THREE.MathUtils.degToRad(beat.headRollDeg),
        'YXZ',
      );
      this.headBone.quaternion.multiply(_qDelta.setFromEuler(_euler));

      if (this.stormFace && !perf) {
        this.stormFace.apply(sampleProceduralFace(proc, time));
      }
    }

    this.player.syncCharacterAppearance(hasBodyMotion ? { upperArmRestAngleWeight: 0 } : undefined);
    this.stance?.apply(beat?.kneeBend ?? 0, takeOverride === undefined ? beat?.tailPop ?? 0 : 0, time);
    if (proc?.pickupAt !== undefined) this.player.syncRiggedCartoonHands();

    if (this.stormFace) {
      this.readEar(this.currentEar);
      this.headBone.position.add(this.earOffset.subVectors(this.restEar, this.currentEar));
    }
    this.headBone.updateWorldMatrix(true, true);
  }

  /** Publish live world anchors (`actor:<id>:head`, `actor:<id>:chest`) for cameras & look-at constraints. */
  writeAnchors(anchors: Map<string, THREE.Vector3>): void {
    const headPos = anchors.get(`actor:${this.id}:head`) ?? new THREE.Vector3();
    if (this.stormFace) {
      this.stormFace.bounds.getCenter(headPos);
      this.stormFace.root.localToWorld(headPos);
    } else {
      this.headBone.getWorldPosition(headPos);
      headPos.y += 0.14;
    }
    anchors.set(`actor:${this.id}:head`, headPos);

    const chestPos = anchors.get(`actor:${this.id}:chest`) ?? new THREE.Vector3();
    this.chestBone.getWorldPosition(chestPos);
    anchors.set(`actor:${this.id}:chest`, chestPos);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stance?.restore();
    this.stormFace?.apply({});
    if (this.isSpawned) {
      this.player.exitAnimationPreview();
      this.player.disposeDetachedActor();
      this.actorScene?.removeFromParent();
    } else {
      if (this.board && this.boardInitiallyVisible !== undefined) {
        this.board.visible = this.boardInitiallyVisible;
      }
      if (this.blockingOrigin) {
        this.player.group.position.copy(this.blockingOrigin.position);
        this.player.group.quaternion.copy(this.blockingOrigin.rotation);
      }
      this.player.group.scale.copy(this.initialScale);
      this.player.exitAnimationPreview();
      if (this.restoreStormHead) this.player.setCharacterHeadStyle('storm', false);
      if (this.heroHeadDesign) this.player.setStormHeadDesign(this.heroHeadDesign);
    }
  }
}
