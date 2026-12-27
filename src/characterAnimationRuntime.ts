import type { Player, PlayerAnimationClipHint } from './player';
import { MathUtils } from 'three';
import { JakAirPoseSpring } from './jakAirMotion';
import { fallThrough, plungePose, plummet, starJump, stepOffPose } from './animation/flightMotion';
import { PoseInertia, WeightInertia } from './animation/poseInertia';
import type { InertiaShape } from './animation/poseInertia';
import type { JakLowCuts } from './animation/jakLowMotion';
import { ledgeRebound } from './animation/ledgeMotion';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import { JUMP_CHARGE_CLIP_ID } from './animation/jumpCharge';
import { ICE_GLIDE_CLIP_ID, ICE_WALK_CLIP_ID } from './animation/iceWalk';
import { STICKY_ENTER_CLIP_ID, STICKY_EXIT_CLIP_ID, STICKY_WALK_CLIP_ID, STICKY_WALK_DURATION, STICKY_WALK_METRES, STICKY_WALK_PLANTED } from './animation/stickyWalk';
import { SLOPE_SLIDE_CLIP_ID } from './animation/slopeSlide';
import { LAUNCH_CLIPS, isLaunchClip, tuneLaunchBackLean, balanceVerticalBounce } from './animation/launchJump';
import { TUNING } from './tuning';
import { ROLL_LANDING_CLIP_ID, ROLL_RUN_BLEND_START } from './animation/rollLanding';
import { VERT_RUN_CLIP_IDS, isVertRunClip } from './animation/vertRunUp';
import { RAIL_VAULT_CLIP_ID } from './animation/railVault';
import { BOX_CLAMBER_CLIP_ID } from './animation/boxClamber';
import { BOARD_CLAMBER_CLIP_ID, BOARD_LEDGE_GRAB_CLIP_ID, isBoardLedgeClip } from './animation/boardLedge';
import { PIT_FALL_CLIP_ID, PIT_FALL_ENTRY_SECONDS } from './animation/pitFall';
import { RUN_STOP_CLIP_ID, RUN_MOVE_INTENT_INPUT, RUN_STOP_COAST_FRACTION } from './animation/runStop';
import { jakSkidSize } from './animation/jakSkid';
import {
  RigBinding,
  UNITY_CRAWL_CONTACT_ADAPTATION,
  UNITY_CROUCH_CRAWL_CLIP_IDS,
  UNITY_CROUCH_CRAWL_OUTER_POSE_OWNERSHIP,
  UNITY_CROUCH_CRAWL_TIMING,
  CROUCH_CLIP_IDS,
  CRAWL_STRIDE_METRES,
  QUATERNIUS_CRAWL_PALMS,
  QUATERNIUS_LOW_POSE_OWNERSHIP,
  LOCOMOTION_WALK_BLEND_INPUT,
  locomotionWalkBlendWeight,
  LOCOMOTION_PHASE_MATCHED_IDLE,
  LOCOMOTION_STOP_BLEND_SECONDS,
  LOCOMOTION_START_BLEND_SECONDS,
  PLAYER_WALK_CLIP_ID,
  UNITY_ROPE_CLIP_IDS,
  UNITY_ROPE_TIMING,
  blendPoses,
  clipTimeAt,
  mirrorPose,
  createProceduralMotionContext,
  sampleComposedClip,
  type AnimationClip,
  type AnimationSuiteDocument,
  type AnimationTrack,
  type ClipId,
  type ProceduralCompositionOrder,
  type ProceduralEvaluatorRegistry,
  type ProceduralMotionContext,
  type PoseBuffer,
} from './animation';

export const LAND_CLIP_ID = 'player.land';
export const PLAYER_TRANSITION_CLIP_IDS = [LAND_CLIP_ID, CROUCH_CLIP_IDS.enter, CROUCH_CLIP_IDS.exit, RUN_STOP_CLIP_ID, STICKY_ENTER_CLIP_ID, STICKY_EXIT_CLIP_ID] as const;
/** Routes allowed to opt into gameplay-phase scrubbing via clip metadata.
 * Manual Studio preview always remains ordinary saved-speed playback. */
export const ACTION_PROGRESS_TIMELINE_CLIP_IDS = [
  JUMP_CHARGE_CLIP_ID,
  'player.jump',
  'player.double-jump',
  'player.slide-jump',
  'player.fall',
  'player.native-air-jump',
  'player.native-air-fall',
  'player.native-air-double-jump',
  LAUNCH_CLIPS.rise, LAUNCH_CLIPS.gather, LAUNCH_CLIPS.boardRise, LAUNCH_CLIPS.boardGather, LAUNCH_CLIPS.slam,
  ROLL_LANDING_CLIP_ID,
  ...Object.values(VERT_RUN_CLIP_IDS),
  BOX_CLAMBER_CLIP_ID,
  RAIL_VAULT_CLIP_ID,
  BOARD_CLAMBER_CLIP_ID,
  BOARD_LEDGE_GRAB_CLIP_ID,
  'player.rope-climb',
  'player.rope-release',
  'player.slam',
  PIT_FALL_CLIP_ID,
] as const;
/** Gameplay routes whose proven procedural presentation remains authoritative.
 * Their clips stay selectable for Studio/manual preview without double-writing
 * the live legacy pose. */
export const LEGACY_GAMEPLAY_PRESENTATION_CLIP_IDS = ['player.skate'] as const;

export const LAND_IMPACT_CROSSFADE_SECONDS = 0.06;
export const LAND_RUN_BLEND_START_SECONDS = 0.055;
export const LAND_RUN_BLEND_END_SECONDS = 0.28;
export const LAND_RUN_CANCEL_BLEND_SECONDS = 0.12;
export const LAND_RUN_LATE_BLEND_SECONDS = 0.12;
export const LOCOMOTION_BLEND_SECONDS = 0.14;

type RuntimeTransientKind = 'landing' | 'crouch-enter' | 'crouch-exit' | 'run-stop' | 'crawl-rise' | 'sticky-enter' | 'sticky-exit';

interface RuntimeTransient {
  readonly kind: RuntimeTransientKind;
  readonly clipId: ClipId;
  readonly strideDrop?: boolean;
}

interface LocomotionOutgoing {
  clip: AnimationClip;
  playbackSeconds: number;
  offset: number;
  rate: number;
  motion: ProceduralMotionContext;
}

export interface CharacterAnimationRuntimeOptions {
  /** Live multiplier layered on top of each clip's authored playbackSpeed. */
  playbackSpeedMultiplier?: number;
  /** Diagnostic override; null leaves selection to gameplay presentation state. */
  manualClipId?: ClipId | null;
  proceduralEvaluators?: ProceduralEvaluatorRegistry;
  enabled?: boolean;
}

export interface CharacterAnimationRuntimeDiagnostics {
  readonly enabled: boolean;
  readonly disposed: boolean;
  readonly requestedClipId: ClipId | null;
  readonly activeClipId: ClipId | null;
  readonly manualClipId: ClipId | null;
  readonly elapsedSeconds: number;
  readonly timelineTime: number | null;
  readonly authoredPlaybackSpeed: number | null;
  readonly playbackSpeedMultiplier: number;
  readonly landingOneShotActive: boolean;
  readonly transientClipId: ClipId | null;
  readonly idleRecoveryWeight: number;
  readonly idleRecoveryTimelineTime: number | null;
  readonly transitionBlendWeight: number | null;
  readonly authoredPoseApplied: boolean;
  readonly proceduralOrder: ProceduralCompositionOrder | null;
  readonly proceduralDriverCount: number;
  readonly motionContext: ProceduralMotionContext | null;
}

function finitePlaybackMultiplier(value: number | undefined): number {
  return Number.isFinite(value) ? Math.max(0, value as number) : 1;
}

function trackHasKeys(track: AnimationTrack): boolean {
  return track.enabled !== false && track.keys.length > 0;
}

function normalizedPhase(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return ((value % 1) + 1) % 1;
}

function smoothstep01(value: number): number {
  const clamped = Math.min(1, Math.max(0, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function usesLegacyGameplayPresentation(id: ClipId): boolean {
  return (LEGACY_GAMEPLAY_PRESENTATION_CLIP_IDS as readonly ClipId[]).includes(id);
}

function usesActionProgressTimeline(clip: AnimationClip): boolean {
  return (ACTION_PROGRESS_TIMELINE_CLIP_IDS as readonly ClipId[]).includes(clip.id) &&
    clip.metadata?.progressSource === 'gameplay-actionProgress';
}

const ROPE_ATTACHED_CLIP_IDS = new Set<ClipId>([
  UNITY_ROPE_CLIP_IDS.hang,
  UNITY_ROPE_CLIP_IDS.climb,
]);

const CROUCH_CRAWL_CLIP_IDS = new Set<ClipId>([
  UNITY_CROUCH_CRAWL_CLIP_IDS.crouch,
  UNITY_CROUCH_CRAWL_CLIP_IDS.crawl,
  CROUCH_CLIP_IDS.enter,
  CROUCH_CLIP_IDS.exit,
]);

const AIRBORNE_CLIP_IDS = new Set<ClipId>([
  ...Object.values(LAUNCH_CLIPS),
  'player.jump',
  'player.double-jump',
  'player.slide-jump',
  'player.fall',
]);

function authoredSwitchBlendDuration(from: ClipId | null, to: ClipId, jumpReference = false): number {
  // Preserved special-launch clips use the original airborne blends.
  const nativeAir = (id: ClipId | null) => id?.startsWith('player.native-air-')
    ? id.replace('player.native-air-','player.') : id;
  from = nativeAir(from); to = nativeAir(to)!;
  if (!from) return 0;
  if (to === 'player.spin' && AIRBORNE_CLIP_IDS.has(from)) return .115;
  if (to === PIT_FALL_CLIP_ID) return PIT_FALL_ENTRY_SECONDS;
  if (to === LAUNCH_CLIPS.slam) return .035;
  if (from === LAUNCH_CLIPS.slam && to === LAUNCH_CLIPS.rise) return 0; // already moving with the rise
  if (isLaunchClip(to)) return to === LAUNCH_CLIPS.rise || to === LAUNCH_CLIPS.boardRise ? .075 : .14;
  if (isLaunchClip(from)) return to === LAND_CLIP_ID ? LAND_IMPACT_CROSSFADE_SECONDS : .12;
  if (to === SLOPE_SLIDE_CLIP_ID) return .12;
  if (from === SLOPE_SLIDE_CLIP_ID) return .14;
  // Running up a vert: the wall is met in the run's own pose, so the hand-over in is short; out of
  // it the hang takes the leap's last pose, and the run or the idle takes the others'.
  if (isVertRunClip(to)) return .06;
  if (isVertRunClip(from)) return to === 'player.hang' ? .10 : to === 'player.run' ? .10 : .16;
  if (to === BOX_CLAMBER_CLIP_ID) return .14;
  if (from === BOX_CLAMBER_CLIP_ID) return to === 'player.run' ? .16 : .18;
  // Over a bar: it is met in the run's own stride and left in it (the vault's first and last beats are
  // that stride), so both hand-overs are short; on the board it is left for the skate pose's crouch.
  if (to === RAIL_VAULT_CLIP_ID) return .07;
  if (from === RAIL_VAULT_CLIP_ID) return to === 'player.run' ? .09 : .12;
  // Up a ledge with the board: met in the skate pose's crouch over the deck and left folded over the deck again
  // (the clips begin and end there), so both hand-overs are short.
  if (isBoardLedgeClip(to)) return .06;
  if (isBoardLedgeClip(from)) return .1;
  if (to === ROLL_LANDING_CLIP_ID) return .045;
  if (from === ROLL_LANDING_CLIP_ID) return to === 'player.run' ? 0 : .12;
  if (to === STICKY_ENTER_CLIP_ID) return .135;
  if (to === STICKY_EXIT_CLIP_ID) return .12;
  if (from === STICKY_ENTER_CLIP_ID) return to === STICKY_WALK_CLIP_ID ? 0 : .12;
  if (from === STICKY_EXIT_CLIP_ID) return to === 'player.run' ? .10 : .12;
  if (to === STICKY_WALK_CLIP_ID) return .14;
  if (from === STICKY_WALK_CLIP_ID) return .16;
  // The stride settles into the brace and pushes out of it: neither is a cut.
  if (to === ICE_GLIDE_CLIP_ID) return from === ICE_WALK_CLIP_ID ? .22 : .10;
  if (from === ICE_GLIDE_CLIP_ID) return to === ICE_WALK_CLIP_ID ? .16 : .18;
  if (to === ICE_WALK_CLIP_ID) return .06;
  if (from === 'player.bail' && (to === 'player.run' || to === 'player.idle' || to === PLAYER_WALK_CLIP_ID)) return .26;
  if (from === ICE_WALK_CLIP_ID) return .16;
  if (from === JUMP_CHARGE_CLIP_ID || to === JUMP_CHARGE_CLIP_ID) return .10;
  if (to === RUN_STOP_CLIP_ID) return .10;
  if (from === RUN_STOP_CLIP_ID) return .12;
  if (to === 'player.death') return .12;
  if (from.startsWith('player.swim') || to.startsWith('player.swim')) return .3;
  if (to === LAND_CLIP_ID && (AIRBORNE_CLIP_IDS.has(from) || from === UNITY_ROPE_CLIP_IDS.release)) {
    return LAND_IMPACT_CROSSFADE_SECONDS;
  }
  // Capture the interrupted airborne pose before the second jump pop.
  // Only presentation blends; the controller's second impulse is immediate.
  if (jumpReference && to === 'player.double-jump' && AIRBORNE_CLIP_IDS.has(from)) return .05;
  if ((to === 'player.jump' || to === 'player.fall') &&
      (AIRBORNE_CLIP_IDS.has(from) || from === 'player.idle' || from === 'player.run' || from === LAND_CLIP_ID)) {
    return 0.1;
  }
  if (from === LAND_CLIP_ID && to === 'player.idle') return LOCOMOTION_BLEND_SECONDS;
  if (ROPE_ATTACHED_CLIP_IDS.has(from) && ROPE_ATTACHED_CLIP_IDS.has(to)) {
    return UNITY_ROPE_TIMING.attachedBlend;
  }
  // Off a rope: into the backflip's own clip, or (a plain leap) straight into the air's.
  if (ROPE_ATTACHED_CLIP_IDS.has(from) && (to === UNITY_ROPE_CLIP_IDS.release || AIRBORNE_CLIP_IDS.has(to))) {
    return UNITY_ROPE_TIMING.releaseBlend;
  }
  // Onto a rope from anything else, and off its leap into anything else: never a cut.
  if (ROPE_ATTACHED_CLIP_IDS.has(to)) return UNITY_ROPE_TIMING.catchBlend;
  if (from === UNITY_ROPE_CLIP_IDS.release) return UNITY_ROPE_TIMING.leaveBlend;
  if (CROUCH_CRAWL_CLIP_IDS.has(from) || CROUCH_CRAWL_CLIP_IDS.has(to)) {
    return UNITY_CROUCH_CRAWL_TIMING.rapidBlend;
  }
  if (
    (from === 'player.idle' && to === 'player.run') ||
    (from === 'player.run' && to === 'player.idle')
  ) {
    return LOCOMOTION_BLEND_SECONDS;
  }
  return 0;
}

function clipVariantBlend(
  clip: AnimationClip,
): { clipId: ClipId; source: string } | null {
  const raw = clip.metadata?.variantBlend;
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  return typeof value.clipId === 'string' && typeof value.source === 'string'
    ? { clipId: value.clipId, source: value.source }
    : null;
}

type KeyedInertia = { segments: InertiaShape[]; out: Record<string, InertiaShape> };
/** A keyed clip's own description of how the body enters, crosses and leaves it. */
function inertiaOf(clip: AnimationClip | null | undefined): KeyedInertia | null {
  return (clip?.metadata?.jakInertia as unknown as KeyedInertia | undefined) ?? null;
}
function withControlDefaults(
  pose: PoseBuffer,
  defaults: ReadonlyMap<string, number>,
): PoseBuffer {
  const scalars: Record<string, number> = {};
  for (const [id, value] of defaults) scalars[id] = pose.scalars[id] ?? value;
  for (const [id, value] of Object.entries(pose.scalars)) scalars[id] = value;
  return { joints: pose.joints, scalars };
}

/** Collapse historical joint aliases before blending so one semantic channel
 * cannot be represented twice and then win merely because it is canonical. */
function canonicalizePose(pose: PoseBuffer, binding: RigBinding): PoseBuffer {
  const joints: PoseBuffer['joints'] = {};
  const merge = (target: string, source: PoseBuffer['joints'][string]): void => {
    joints[target] = { ...joints[target], ...source };
  };
  const entries = Object.entries(pose.joints);
  // Match RigBinding.applyPose: historical aliases first, explicit canonical
  // channels second, so a transitional document containing both is stable.
  for (const [target, delta] of entries) {
    const canonical = binding.resolveJointId(target);
    if (canonical && canonical !== target) merge(canonical, delta);
  }
  for (const [target, delta] of entries) {
    const canonical = binding.resolveJointId(target);
    if (canonical && canonical === target) merge(canonical, delta);
  }
  return { joints, scalars: pose.scalars };
}

function clipTimingIsUsable(clip: AnimationClip): boolean {
  return (
    Number.isFinite(clip.duration) &&
    Number.isFinite(clip.playbackSpeed) &&
    clip.duration > 0 &&
    clip.playbackSpeed > 0 &&
    Number.isFinite(clip.range.start) &&
    Number.isFinite(clip.range.end) &&
    clip.range.start >= 0 &&
    clip.range.start < clip.range.end &&
    clip.range.end <= clip.duration
  );
}

/**
 * Final presentation layer for browser-authored player clips. Movement and
 * collision remain entirely in Player; this session only writes inside the
 * post-legacy overlay boundary exposed by PlayerAnimationBridge.
 */
export class CharacterAnimationRuntime {
  readonly binding: RigBinding;

  private animationDocument: AnimationSuiteDocument;
  private removeOverlay: (() => void) | null = null;
  private removeClipSource: (() => void) | null = null;
  private removeLowPoseOuterOwnership: (() => void) | null = null;
  private removePresentationRestart: (() => void) | null = null;
  private runtimeEnabled: boolean;
  private runtimeSpeed: number;
  private manualClipId: ClipId | null;
  private currentClipId: ClipId | null = null;
  private previousLaunchId = -1;
  private requestedClipId: ClipId | null = null;
  private elapsedSeconds = 0;
  /** Integrated live-speed clock; unlike wall time it does not jump after unfreezing. */
  private playbackSeconds = 0;
  /** Authored-range offset used for phase-continuous loop handoffs. */
  private playbackOffset = 0;
  private pendingRunHandoffOffset: number | null = null;
  private stickyMirrored = false;
  private pendingStickyOffset = 0;
  private pendingIdleHandoffOffset: number | null = null;
  private recoveryIdle: { source: ClipId; offset: number; clock: number } | null = null;
  private directRecovery: {
    source: ClipId; runOffset: number; idleOffset: number; runClock: number; idleClock: number;
  } | null = null;
  private recoveryIdleWeight = 0;
  private rollFallBlend = 0;
  private recoveryIdleTimelineTime: number | null = null;
  private landingRunBlendProgress = 0;
  private landingRunPreviousTime = 0;
  private landingRunEntryGaitPhase = 0;
  private landingRunClockOrigin = 0;
  private landingRunBlendDuration =
    LAND_RUN_BLEND_END_SECONDS - LAND_RUN_BLEND_START_SECONDS;
  private landingRunClockArmed = false;
  private timelineTime: number | null = null;
  private authoredPlaybackSpeed: number | null = null;
  private previousGrounded: boolean;
  private animationResetVersion: number;
  private previousHint: ClipId;
  private previousPresentation: 'gameplay' | 'world-map' = 'gameplay';
  private previousMoveIntent = 0;
  private previousFootSpeed = 0;
  private runStopStartSpeed = 1;
  private runStopSettleElapsed = 0;
  // A keyed skid's own clocks: seconds since the stick was let go, and into
  // its second part, which starts a set time before the feet will stop. That
  // is told from the speed he has left and how fast he is losing it.
  private skidSeconds = 0;
  private skidCatchSeconds = -1;
  private skidSpeed = 0;
  private skidSlowing = 0;
  // A keyed jump charge's: seconds it has been held at full.
  private chargeHeldSeconds = 0;
  // The carried cut in play is the one that brought the body into a keyed clip.
  private keyedEntry = false;
  private transient: RuntimeTransient | null = null;
  private lastSampledPose: PoseBuffer | null = null;
  private readonly jakAirSpring = new JakAirPoseSpring();
  // Cuts into, inside and out of a keyed clip that asks for it keep the
  // body's position and speed; see PoseInertia.
  private readonly inertia = new PoseInertia();
  private readonly restInertia = new WeightInertia();
  private readonly palmInertia = new WeightInertia();
  private lowCarry = false;
  private leaping = false;
  private lowCarrySerial = 0;
  private crawlRiseSeconds = 0;
  private inertiaCut: InertiaShape | null = null;
  private inertiaExit: Record<string, InertiaShape> | null = null;
  private inertiaSegment = -1;
  private inertiaTime = 0;
  private poseBeforeLast: PoseBuffer | null = null;
  private lastFrameSeconds = 0;
  private travel: number[] | null = null;
  private transitionBlendWeight: number | null = null;
  private switchOutgoingPose: PoseBuffer | null = null;
  private bailOutgoingPose: PoseBuffer | null = null;
  private locomotionOutgoing: LocomotionOutgoing | null = null;
  private upperArmRestWeight = 1;
  private switchOutgoingUpperArmRestWeight = 1;
  private switchBlendDuration = 0;
  private switchBlendElapsed = 0;
  private switchOutgoingLowPoseOuterOwnership = 0;
  private crawlContactPhase: number | null = null;
  private crawlContactOwnership = 0;
  private switchOutgoingCrawlContactPhase: number | null = null;
  private switchOutgoingCrawlContactOwnership = 0;
  private crawlPalmWeight = 0;
  private switchOutgoingCrawlPalmWeight = 0;
  private readonly controlDefaults = new Map<string, number>();
  private poseApplied = false;
  private compositionOrder: ProceduralCompositionOrder | null = null;
  private proceduralDriverCount = 0;
  private motionContext: ProceduralMotionContext | null = null;
  private proceduralEvaluators: ProceduralEvaluatorRegistry | undefined;
  private disposed = false;
  private restartPending = false;

  constructor(
    private readonly player: Player,
    document: AnimationSuiteDocument,
    options: CharacterAnimationRuntimeOptions = {},
  ) {
    this.animationDocument = document;
    this.binding = RigBinding.fromSculptRuntime(player.animationRig.root);
    this.removeClipSource = player.setAuthoredClipSource(id => this.findPlayableClip(id));
    this.runtimeEnabled = options.enabled !== false;
    this.runtimeSpeed = finitePlaybackMultiplier(options.playbackSpeedMultiplier);
    this.manualClipId = options.manualClipId ?? null;
    this.proceduralEvaluators = options.proceduralEvaluators;
    const initialIntent = player.animationIntent;
    this.animationResetVersion = player.animationResetVersion;
    this.previousPresentation = initialIntent.presentation ?? 'gameplay';
    this.previousGrounded = initialIntent.motion.grounded;
    this.previousHint = initialIntent.clipId;
    for (const control of this.binding.definition.controls) {
      this.controlDefaults.set(control.id, control.defaultValue);
    }
    this.removeLowPoseOuterOwnership = player.setAuthoredLowPoseOuterOwnership(
      (deltaSeconds) => this.authoredLowPoseOuterOwnership(deltaSeconds),
    );
    this.removeOverlay = player.setAuthoredPoseOverlay((context) => {
      this.applyFrame(context.deltaSeconds, context.applyDeformations);
    }, catching => this.runtimeEnabled && (this.manualClipId !== null ||
      !!this.transient && !(catching && this.transient.kind === 'run-stop')));
    this.removePresentationRestart = player.onPresentationRestart(() => this.restartForTake());
  }

  get document(): AnimationSuiteDocument {
    return this.animationDocument;
  }

  get activeClipId(): ClipId | null {
    return this.currentClipId;
  }

  get manualClipOverride(): ClipId | null {
    return this.manualClipId;
  }

  get playbackSpeedMultiplier(): number {
    return this.runtimeSpeed;
  }

  get diagnostics(): CharacterAnimationRuntimeDiagnostics {
    const transient = this.transient;
    return {
      enabled: this.runtimeEnabled,
      disposed: this.disposed,
      requestedClipId: this.requestedClipId,
      activeClipId: this.currentClipId,
      manualClipId: this.manualClipId,
      elapsedSeconds: this.elapsedSeconds,
      timelineTime: this.timelineTime,
      authoredPlaybackSpeed: this.authoredPlaybackSpeed,
      playbackSpeedMultiplier: this.runtimeSpeed,
      landingOneShotActive: transient?.kind === 'landing',
      transientClipId: transient?.clipId ?? null,
      idleRecoveryWeight: this.recoveryIdleWeight,
      idleRecoveryTimelineTime: this.recoveryIdleTimelineTime,
      transitionBlendWeight: this.transitionBlendWeight,
      authoredPoseApplied: this.poseApplied,
      proceduralOrder: this.compositionOrder,
      proceduralDriverCount: this.proceduralDriverCount,
      motionContext: this.motionContext
        ? { ...this.motionContext, inputs: { ...this.motionContext.inputs } }
        : null,
    };
  }

  /** Replace the editor document without rebuilding or detaching the session. */
  setDocument(document: AnimationSuiteDocument): void {
    if (this.disposed) return;
    this.animationDocument = document;
    if (this.transient && !this.findPlayableClip(this.transient.clipId)) {
      this.cancelTransient();
    }
    if (this.currentClipId && !this.findPlayableClip(this.currentClipId)) {
      this.clearPlayback();
    }
  }

  /** Select any document clip for live diagnosis; null resumes state routing. */
  setManualClipOverride(clipId: ClipId | null, restart = true): void {
    if (this.disposed || this.manualClipId === clipId && !restart) return;
    this.manualClipId = clipId;
    // A diagnostic selection must not bank a gameplay transition that replays
    // seconds later when the override is released.
    this.cancelTransient();
    if (restart) this.restartPending = true;
  }

  /** A value of zero freezes the sampled pose; one uses the authored speed. */
  setPlaybackSpeedMultiplier(value: number): void {
    if (this.disposed) return;
    this.runtimeSpeed = finitePlaybackMultiplier(value);
  }

  setProceduralEvaluators(evaluators: ProceduralEvaluatorRegistry | undefined): void {
    if (!this.disposed) this.proceduralEvaluators = evaluators;
  }

  setEnabled(enabled: boolean): void {
    if (this.disposed || this.runtimeEnabled === enabled) return;
    this.runtimeEnabled = enabled;
    this.restartPending = enabled;
    if (!enabled) {
      this.cancelTransient();
      this.clearPlayback();
    }
  }

  restart(): void {
    if (this.disposed) return;
    // Restart rewinds the active clip on the next overlay frame. Keep the
    // landing transient, but rewind its companion Run mix and clock with it so
    // editor/lab close cannot combine time zero with stale transition state.
    if (this.transient?.kind === 'landing') this.resetLandingRunBlend();
    else this.pendingRunHandoffOffset = null;
    this.restartPending = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.removeOverlay?.();
    this.removeOverlay = null;
    this.removeClipSource?.();
    this.removeClipSource = null;
    this.removeLowPoseOuterOwnership?.();
    this.removeLowPoseOuterOwnership = null;
    this.removePresentationRestart?.();
    this.removePresentationRestart = null;
    this.cancelTransient();
    this.clearPlayback();
  }

  /**
   * Where a take starts (Player.onPresentationRestart), every clip clock,
   * carried pose and remembered input starts over, as when the runtime was
   * made: a replay starts from that same point, whatever was played before
   * either run.
   */
  private restartForTake(): void {
    if (this.disposed) return;
    this.cancelTransient();
    this.lowCarrySerial = 0; // (the rider's seat counts these cuts from 0 again too)
    this.clearPlayback();
    const intent = this.player.animationIntent;
    this.previousPresentation = intent.presentation ?? 'gameplay';
    this.previousGrounded = intent.motion.grounded;
    this.previousHint = intent.clipId;
    this.previousLaunchId = -1;
    this.previousMoveIntent = this.previousFootSpeed = 0;
    this.runStopStartSpeed = 1;
    this.runStopSettleElapsed = 0;
    this.skidSeconds = 0; this.skidCatchSeconds = -1; this.skidSpeed = 0; this.skidSlowing = 0;
    this.chargeHeldSeconds = 0;
    this.keyedEntry = this.leaping = false;
    this.crawlRiseSeconds = 0;
    this.inertiaExit = null;
    this.inertiaTime = 0;
    this.lastFrameSeconds = 0;
    this.upperArmRestWeight = this.switchOutgoingUpperArmRestWeight = 1;
  }

  private applyFrame(
    deltaSeconds: number,
    applyDeformations: (values: Readonly<Record<string, number>>, deferUntilSecondaryPose?: boolean) => void,
  ): void {
    if (this.disposed) return;
    const dt = Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0;
    const intent = this.player.animationIntent;
    const presentation = intent.presentation ?? 'gameplay';
    if (this.animationResetVersion !== this.player.animationResetVersion || presentation !== this.previousPresentation) {
      // Respawning on a checkpoint after a fall looks like an airborne-to-ground
      // transition. Start from the new support state so a landing from the old
      // life cannot take over the first strides. Map travel also starts fresh.
      this.animationResetVersion = this.player.animationResetVersion;
      this.cancelTransient();
      this.clearPlayback();
      this.previousMoveIntent = this.previousFootSpeed = 0;
      this.previousHint = intent.clipId;
      this.previousGrounded = intent.motion.grounded;
      this.previousPresentation = presentation;
    }
    const grounded = intent.motion.grounded;
    const justLanded = grounded && !this.previousGrounded;
    this.previousGrounded = grounded;
    const hint = intent.clipId;
    const launchId = intent.motion.inputs?.launchId ?? -1;
    if (this.manualClipId === null && isLaunchClip(hint) && launchId !== this.previousLaunchId) this.restartPending = true;
    this.previousLaunchId = launchId;
    const recoveryHintChanged = this.manualClipId === null && this.currentClipId === LAND_CLIP_ID &&
      this.transient?.kind === 'landing' && hint !== this.previousHint &&
      (hint === 'player.run' || hint === 'player.idle') &&
      (this.previousHint === 'player.run' || this.previousHint === 'player.idle');
    if (recoveryHintChanged && this.lastSampledPose) {
      this.switchOutgoingPose = this.lastSampledPose;
      this.locomotionOutgoing = null;
      this.switchBlendDuration = .12;
      this.switchBlendElapsed = 0;
      this.switchOutgoingUpperArmRestWeight = this.upperArmRestWeight;
    }
    const moveIntent = intent.motion.inputs?.[RUN_MOVE_INTENT_INPUT] ?? 0;
    const releasedRun = this.previousMoveIntent > .05 && moveIntent <= .05 && this.previousFootSpeed >= .45;
    const releasedSpeed = this.previousFootSpeed;
    this.previousMoveIntent = moveIntent;
    this.previousFootSpeed = intent.motion.normalizedSpeed;
    const wasLow = this.previousHint === CROUCH_CLIP_IDS.idle || this.previousHint === CROUCH_CLIP_IDS.move;
    const wasCrawling = this.previousHint === CROUCH_CLIP_IDS.move;
    const wasSticky = this.previousHint === STICKY_WALK_CLIP_ID;
    const wasRun = this.previousHint === 'player.run';
    const isLow = hint === CROUCH_CLIP_IDS.idle || hint === CROUCH_CLIP_IDS.move;
    this.previousHint = hint;

    if (!this.runtimeEnabled) {
      this.requestedClipId = null;
      this.poseApplied = false;
      this.player.setAuthoredCrawlContactPhase(null);
      this.player.setAuthoredCrawlPalmWeight(0);
      this.player.setCharacterUpperArmRestAngleWeight(
        hint === 'player.idle' ? 1 : 0,
      );
      this.cancelTransient();
      return;
    }

    if (this.manualClipId === null && presentation === 'gameplay') {
      const canSkid = grounded && (hint === 'player.run' || hint === 'player.idle') &&
        (intent.motion.inputs?.charge ?? 0) < .01 && !intent.motion.inputs?.teeterCatch && !intent.motion.inputs?.dropApproach;
      if (this.transient?.kind === 'run-stop' && (!canSkid || moveIntent > .05)) this.cancelTransient();
      // Enter/exit are presentation one-shots. A jump, slide, bail, or renewed
      // crouch interrupts them immediately; they never delay gameplay input.
      if ((this.transient?.kind === 'crouch-enter' && hint !== CROUCH_CLIP_IDS.idle) ||
          (this.transient?.kind === 'crouch-exit' && hint !== 'player.idle') ||
          (this.transient?.kind === 'sticky-enter' && (!grounded || hint !== STICKY_WALK_CLIP_ID)) ||
          (this.transient?.kind === 'sticky-exit' && (!grounded || hint !== 'player.run'))) {
        this.cancelTransient();
      }
      // Ice balance and gravity-slope gliding start on contact, without a dry
      // landing plant/recovery. Board contact retains its procedural spring.
      if (justLanded && (intent.motion.inputs?.jakLedgeClimbRecovery ?? -1) < 0 && (intent.motion.inputs?.jakSlideJumpLand ?? -1) < 0 && !intent.motion.inputs?.slopeSlide && hint !== ICE_WALK_CLIP_ID && hint !== ICE_GLIDE_CLIP_ID && !this.currentClipId?.startsWith('player.swim') && hint !== ROLL_LANDING_CLIP_ID && hint !== 'player.bail' && hint !== 'player.death' && hint !== 'player.slam' && hint !== 'player.skate') {
        this.resetLandingRunBlend();
        const directLanding = this.findPlayableClip(LAND_CLIP_ID)?.metadata?.jakDirect;
        const directMovingLanding = directLanding && moveIntent > .05 && (intent.motion.inputs?.footSpeed ?? 0) > 3;
        const strideDrop = !!directLanding && (this.motionContext?.inputs?.strideDrop ?? -1) >= 0;
        const landing = strideDrop ? 'player.jak-run-land-weak' : directMovingLanding
          ? (intent.motion.inputs?.jakImpact ?? 0) > 15 ? 'player.jak-run-land' : 'player.jak-run-land-weak'
          : directLanding && intent.motion.inputs?.jakFlip ? 'player.jak-flip-land'
          : directLanding && (intent.motion.inputs?.jakFrame ?? 40) < 38
            ? (intent.motion.inputs?.jakFrame ?? 40) >= 35 ? 'player.jak-short-land' : 'player.jak-soft-land'
            : LAND_CLIP_ID;
        this.transient = { kind: 'landing', clipId: landing, strideDrop };
      } else if (this.transient?.kind === 'landing') {
        if (
          !grounded ||
          hint === 'player.bail' || hint === 'player.death' ||
          (hint !== 'player.run' && hint !== 'player.idle')
        ) {
          this.cancelTransient();
        }
      }
      // Where the suite carries the body between standing and the low poses,
      // the five-frame transition clips have nothing left to do.
      const lowCuts = this.lowCuts();
      if (lowCuts) {
        if (this.transient?.kind === 'crouch-enter' || this.transient?.kind === 'crouch-exit') this.cancelTransient();
        // Prone and standing are the same straight body a quarter turn apart,
        // and carried straight from one to the other he comes up like a
        // plank. So up off all fours the crouch is the pose he is carried
        // toward for a moment first: the knees come under him, then he stands.
        const afoot = hint === 'player.idle' || hint === 'player.run';
        if (this.transient?.kind === 'crawl-rise') {
          this.crawlRiseSeconds += dt;
          if (!grounded || !afoot || this.crawlRiseSeconds >= lowCuts.gatherSeconds) this.cancelTransient(false);
        } else if (!this.transient && grounded && afoot && wasCrawling && this.currentClipId === CROUCH_CLIP_IDS.move &&
            this.findPlayableClip(CROUCH_CLIP_IDS.idle)) {
          this.transient = this.makeTransient('crawl-rise', CROUCH_CLIP_IDS.idle);
          this.crawlRiseSeconds = 0;
        }
      } else if (hint === CROUCH_CLIP_IDS.idle && !wasLow &&
          this.findPlayableClip(hint)?.metadata?.outerPoseOwnership === QUATERNIUS_LOW_POSE_OWNERSHIP &&
          this.findPlayableClip(CROUCH_CLIP_IDS.enter)) {
        this.cancelTransient();
        this.transient = this.makeTransient('crouch-enter', CROUCH_CLIP_IDS.enter);
      } else if (!isLow && wasLow && grounded && hint === 'player.idle' &&
          this.currentClipId &&
          this.findPlayableClip(this.currentClipId)?.metadata?.outerPoseOwnership === QUATERNIUS_LOW_POSE_OWNERSHIP &&
          this.findPlayableClip(CROUCH_CLIP_IDS.exit)) {
        this.cancelTransient();
        this.transient = this.makeTransient('crouch-exit', CROUCH_CLIP_IDS.exit);
      }
      // Nobody skids to a halt out of a crawl.
      if (!justLanded && !this.transient && canSkid && releasedRun && !(lowCuts && wasLow) && this.findPlayableClip(RUN_STOP_CLIP_ID)) {
        this.transient = this.makeTransient('run-stop', RUN_STOP_CLIP_ID);
        this.runStopStartSpeed = Math.max(.001, releasedSpeed);
        this.runStopSettleElapsed = 0;
        this.skidSeconds = 0; this.skidCatchSeconds = -1; this.skidSpeed = -1; this.skidSlowing = 0;
      }
      // Expressive one-shot handoffs between non-sticky run and sticky goo walk.
      if (!justLanded && grounded && !this.transient) {
        if (hint === STICKY_WALK_CLIP_ID && wasRun && this.findPlayableClip(STICKY_ENTER_CLIP_ID)) {
          this.transient = this.makeTransient('sticky-enter', STICKY_ENTER_CLIP_ID);
        } else if (hint === 'player.run' && wasSticky && this.findPlayableClip(STICKY_EXIT_CLIP_ID)) {
          this.transient = this.makeTransient('sticky-exit', STICKY_EXIT_CLIP_ID);
        }
      }
    } else {
      this.cancelTransient();
    }

    let requested: ClipId =
      this.manualClipId ?? this.transient?.clipId ?? hint;
    // Local D supplies this complete source family. These presentation clocks
    // never hold a movement state or consume jump/skate input.
    let directTime: number | null = null;
    const nativeAirClip = intent.motion.inputs?.nativeAir && ['player.jump','player.fall','player.double-jump'].includes(hint)
      ? this.findPlayableClip(hint.replace('player.','player.native-air-')) : null;
    if (this.manualClipId === null && nativeAirClip) {
      requested = nativeAirClip.id;
    } else if (this.manualClipId === null && this.findPlayableClip('player.hang')?.metadata?.jakLedge) {
      const inputs = intent.motion.inputs ?? {};
      if (hint === 'player.hang' && (inputs.jakLedgeRelease ?? -1) >= 0) {
        // Letting go begins on the lip: his feet come up onto the wall before his hands leave it.
        requested = 'player.jak-ledge-off'; directTime = inputs.jakLedgeRelease;
      } else if (hint === 'player.hang') {
        const catchId = inputs.jakLedgeSide > 0 ? 'player.jak-ledge-left'
          : inputs.jakLedgeSide < 0 ? 'player.jak-ledge-right' : 'player.jak-ledge-catch';
        const catchDuration = this.findPlayableClip(catchId)!.duration;
        const elapsed = inputs.jakLedgeSeconds ?? 0;
        if(inputs.jakLedgeMoving) {requested='player.hang';directTime=0;}
        else if (elapsed < catchDuration) {requested = catchId; directTime = elapsed;}
        else {
          const a = this.findPlayableClip('player.hang')!.duration;
          const b = this.findPlayableClip('player.jak-hang-shift')!.duration;
          const cycle = Math.min(elapsed-catchDuration,inputs.jakLedgeRestSeconds??0) % (a + b);
          requested = cycle < a ? 'player.hang' : 'player.jak-hang-shift';
          directTime = cycle < a ? cycle : cycle - a;
        }
      } else if ((inputs.jakLedgeClimbRecovery ?? -1) >= 0 &&
          ['player.run','player.idle'].includes(hint)) {
        // The feet have reached the deck and movement is already live. Keep
        // the pull-up's final pose for its finite settle, without a fake jump
        // and landing one-shot between the climb and the next running step.
        requested = 'player.climb';
        directTime = this.findPlayableClip(requested)!.duration;
      } else if ((inputs.pancakeSlamTail ?? -1) >= 0 && ['player.run','player.idle'].includes(hint) &&
          this.findPlayableClip('player.slam')?.metadata?.pancakeSlam) {
        // Control is back, as after any landing, while the slam's arms and
        // torso finish their sweep over the live idle or run.
        requested = 'player.slam';
      } else if ((inputs.jakSlideRise ?? -1) >= 0 && ['player.run','player.idle'].includes(hint) &&
          this.findPlayableClip('player.slide')?.metadata?.jakSlide) {
        // The skid's own get-up finishes over the idle, or over a run.
        requested = 'player.slide';
      } else if ((inputs.jakSlideJumpLand ?? -1) >= 0 && ['player.run','player.idle'].includes(hint) &&
          this.findPlayableClip('player.slide-jump')?.metadata?.jakSlideJump) {
        // Its jump lands in its own clip, the same way.
        requested = 'player.slide-jump';
      } else if (hint === 'player.climb') {
        directTime = intent.motion.actionProgress * this.findPlayableClip('player.climb')!.duration;
      } else if ((hint === 'player.jump' || hint === 'player.fall') && inputs.jakLedgeRelease >= 0) {
        requested = 'player.jak-ledge-off'; directTime = inputs.jakLedgeRelease;
      } else if (hint === 'player.jump' && inputs.jakFlip && this.player.onFootJumpStudy?.flip) {
        requested = inputs.jakFlipProgress < 1.14 ? 'player.jak-flip' : 'player.fall';
        if (requested === 'player.jak-flip') directTime = Math.min(1, inputs.jakFlipProgress) * this.findPlayableClip(requested)!.duration;
      }
    }
    let clip = this.findPlayableClip(requested);
    // The pre-animation-suite skate mount/stance already eases skatePose,
    // sidePose and deckPose, solves conventional knees/ankles, and plants the
    // measured soles. The later looping Skate Push starter absolute-wrote those
    // same channels on top and restarted at every mount. Preserve the older
    // live pose while keeping its clip available for explicit Studio preview.
    if (this.manualClipId === null && usesLegacyGameplayPresentation(requested)) {
      clip = null;
    }
    // Missing/placeholder transition clips must not hide a valid state clip.
    if (!clip && this.manualClipId === null && this.transient?.clipId === requested) {
      this.cancelTransient();
      requested = hint;
      clip = this.findPlayableClip(requested);
    }
    this.requestedClipId = requested;

    if (!clip) {
      this.player.setCharacterUpperArmRestAngleWeight(
        hint === 'player.idle' ? 1 : 0,
      );
      this.clearPlayback(false);
      return;
    }

    const previousClipId = this.currentClipId;
    // A rising shell or crate bounce can break wood overhead. The hit
    // advances the velocity-driven jump straight to its tuck in a zero-time
    // collision pass. Carry the outgoing pose as we would at a clip change.
    const clippedRise = dt === 0 && this.manualClipId === null && clip.id === 'player.native-air-jump' &&
      usesActionProgressTimeline(clip) && intent.motion.actionProgress > (this.motionContext?.actionProgress ?? 1);
    const switched = previousClipId !== clip.id || this.restartPending || clippedRise;
    if (this.restartPending) this.jakAirSpring.reset();
    if (switched) {
      const idle = this.findPlayableClip('player.idle');
      const locomotionSwitch = this.manualClipId === null && !this.restartPending &&
        idle?.metadata?.locomotionTransition === LOCOMOTION_PHASE_MATCHED_IDLE &&
        ((clip.id === 'player.idle' && (previousClipId === 'player.run' || previousClipId === PLAYER_WALK_CLIP_ID || previousClipId === RUN_STOP_CLIP_ID)) ||
          (previousClipId === 'player.idle' && (clip.id === 'player.run' || clip.id === PLAYER_WALK_CLIP_ID)) ||
          (clip.metadata?.jakDirect && previousClipId === RUN_STOP_CLIP_ID && clip.id === 'player.run'));
      const previousClip = previousClipId ? this.findPlayableClip(previousClipId) : null;
      const stickyStep = this.manualClipId === null &&
        (clip.id === STICKY_ENTER_CLIP_ID || clip.id === STICKY_EXIT_CLIP_ID);
      // The catch can be made with either foot. Carry that choice into
      // the walk's matching support phase, half a cycle apart.
      const stickyLoop = this.manualClipId === null && previousClipId === STICKY_ENTER_CLIP_ID && clip.id === STICKY_WALK_CLIP_ID;
      const stickyOffset = stickyLoop ? this.pendingStickyOffset : 0;
      this.pendingStickyOffset = 0;
      this.stickyMirrored = false;
      if (stickyStep && this.lastSampledPose) {
        const from = canonicalizePose(this.lastSampledPose, this.binding);
        const plant = this.samplePoseAt(clip, Math.min(clip.range.end, clip.range.start + .06), intent.motion, true);
        this.stickyMirrored = this.strideDifference(from, mirrorPose(plant, this.binding.definition)) <
          this.strideDifference(from, plant);
      }
      const directDoubleSwitch = this.manualClipId === null && clip.metadata?.jakDirect &&
        clip.id === 'player.double-jump' && previousClip?.metadata?.jakDirect;
      // Upright hops need less rotation to unwind; finish that shorter blend
      // before the second apex so its upward accent stays visible.
      const directDoubleBlend = previousClipId === 'player.jak-flip' ? .18 : .10;
      // A steady outgoing loop keeps moving as it fades. If input reverses
      // during a fade, start from the last fully mixed pose instead: restarting
      // a raw source there would pop the entire skeleton back to that source.
      this.locomotionOutgoing = (locomotionSwitch || stickyStep) && !this.switchOutgoingPose && previousClip?.loop.mode === 'loop' && this.motionContext
        ? { clip: previousClip, playbackSeconds: this.playbackSeconds, offset: this.playbackOffset,
            rate: this.locomotionPlaybackScale(previousClip, this.motionContext), motion: this.motionContext }
        : null;
      // The boundary tick still travels at the old pace. Finish the step
      // instead of repeating last frame, then brake as the shoe catches.
      if (stickyStep && this.locomotionOutgoing) {
        const out = this.locomotionOutgoing;
        const entering = clip.id === STICKY_ENTER_CLIP_ID;
        out.playbackSeconds += dt * this.runtimeSpeed * out.rate * (entering ? .7 : 1);
        out.rate *= entering ? .3 : .56;
      }
      // Finish the interrupted airborne motion as it fades; a frozen flip
      // followed by a three-frame upright snap hides the second impulse.
      if (directDoubleSwitch && !this.switchOutgoingPose && previousClip && this.motionContext && this.timelineTime !== null) {
        const flipAdvance = (intent.motion.inputs?.jakFlipProgress ?? 0) -
          (this.motionContext.inputs?.jakFlipProgress ?? 0);
        this.locomotionOutgoing = {
          clip: previousClip, playbackSeconds: 0, offset: this.timelineTime - previousClip.range.start,
          rate: previousClip.id === 'player.jak-flip' && dt > 0
            ? Math.max(0, flipAdvance) * previousClip.duration / dt / previousClip.playbackSpeed : 1,
          motion: this.motionContext,
        };
      }
      const matchedOffset = locomotionSwitch && this.lastSampledPose
        ? this.closestLocomotionOffset(clip, this.lastSampledPose, intent.motion) : null;
      const runHandoffOffset =
        this.manualClipId === null &&
        (previousClipId === LAND_CLIP_ID || previousClipId === ROLL_LANDING_CLIP_ID || previousClipId === STICKY_EXIT_CLIP_ID ||
          previousClip?.metadata?.jakDirect) && clip.id === 'player.run'
          ? this.pendingRunHandoffOffset
          : null;
      const idleHandoffOffset = this.manualClipId === null && clip.id === 'player.idle' &&
        (previousClipId === LAND_CLIP_ID || previousClipId === RUN_STOP_CLIP_ID || previousClipId === ROLL_LANDING_CLIP_ID || previousClip?.metadata?.jakDirect)
        ? this.pendingIdleHandoffOffset : null;
      // A sticky exit has already reached the live run on its last frame.
      // Starting a second blend here would briefly pause the planted foot.
      const stickyRun = previousClipId === STICKY_EXIT_CLIP_ID && runHandoffOffset !== null;
      const matchedHandoff = idleHandoffOffset !== null || stickyRun || (runHandoffOffset !== null && clip.metadata?.jakDirect);
      const keyed = inertiaOf(clip), keyedBefore = inertiaOf(previousClip);
      // Between standing, the crouch and the crawl the suite may say how the body is carried.
      const lowCuts = this.lowCuts(), lowClip = (id: ClipId | null) => id === CROUCH_CLIP_IDS.idle || id === CROUCH_CLIP_IDS.move;
      // Down into them from anything on the ground, and up out of them onto
      // the feet. A jump, a slam or a fall out of a settled crouch stays as
      // sharp as it was; out of the crawl, see `leap` below.
      const afoot = clip.id === 'player.idle' || clip.id === 'player.run';
      const lowCut = !lowCuts || keyed || keyedBefore ? null
        : clip.id === CROUCH_CLIP_IDS.move ? lowCuts.crawl
        : clip.id === CROUCH_CLIP_IDS.idle ? previousClipId !== CROUCH_CLIP_IDS.move ? lowCuts.crouch
          : this.transient?.kind === 'crawl-rise' ? lowCuts.gather : lowCuts.rest
        : afoot && lowClip(previousClipId) ? previousClipId === CROUCH_CLIP_IDS.move ? lowCuts.rise : lowCuts.stand
        : null;
      // A keyed clip met with nothing of the runtime's own on screen (the
      // frame an older presentation lets go, just after a respawn) is carried
      // in from the pose that is on screen, read off the rig.
      const fromScreen = this.manualClipId === null && !!keyed && !previousClipId && !this.lastSampledPose;
      if (fromScreen) {
        this.lastSampledPose = this.binding.capturePose(new Set(clip.tracks.filter(track => track.kind !== 'scalar').map(track => track.target)));
        this.poseBeforeLast = null;
      }
      const carried = this.manualClipId === null && (fromScreen || !this.restartPending && !!previousClipId) && !!this.lastSampledPose;
      if (keyedBefore) this.inertiaExit = keyedBefore.out;
      else if (lowCut && lowCuts) this.inertiaExit =
        {'player.idle': lowCuts.onward, 'player.run': lowCuts.onward, [RUN_STOP_CLIP_ID]: lowCuts.onward};
      const exits = keyedBefore || this.inertia.active ? this.inertiaExit : null;
      // A jump or a fall out of the crawl, or while a crawl has only just
      // begun or stopped, is carried on from where the body is, and so is
      // what follows it (the charge, then the jump) until the pelvis has
      // all but arrived.
      const leaps = clip.id === JUMP_CHARGE_CLIP_ID || clip.id === 'player.jump' || clip.id === 'player.fall';
      const midway = this.lowCarry ? this.inertia.feet : null;
      const leap = lowCuts && leaps && !keyed && !keyedBefore && !lowCut && (previousClipId === CROUCH_CLIP_IDS.move ||
        midway && midway[0] > lowCuts.leapFrom ||
        this.leaping && this.inertia.active && Math.abs(this.inertia.rootLeft) > .1) ? lowCuts.leap : null;
      this.inertiaCut = !carried ? null
        : keyed ? keyed.segments[Math.max(0, Math.round(intent.motion.inputs?.jakSlideSegment ?? 0))] ?? keyed.segments[0]
        : lowCut ?? exits?.[clip.id] ?? exits?.default ?? leap;
      const inertial = this.inertiaCut !== null;
      this.keyedEntry = !!keyed && inertial;
      this.leaping = leap !== null && this.inertiaCut === leap;
      if (!inertial) {this.inertia.reset(); this.restInertia.reset(); this.palmInertia.reset();}
      // The foot seating follows the pelvis through these cuts and no others.
      if (!inertial || keyed || keyedBefore || this.leaping) this.lowCarry = false;
      else if (lowCut) this.lowCarry = true;
      const switchBlendDuration = this.inertiaCut ? 0 : this.manualClipId === null
        ? matchedHandoff ? 0 : previousClipId === RUN_STOP_CLIP_ID ? .12 : locomotionSwitch
          ? clip.id === 'player.idle' ? LOCOMOTION_STOP_BLEND_SECONDS : LOCOMOTION_START_BLEND_SECONDS
          : hint === 'player.jump' && (previousClipId === STICKY_ENTER_CLIP_ID || previousClipId === STICKY_EXIT_CLIP_ID) ? .11
          : (intent.motion.inputs?.starAge ?? -1) >= 0 && clip.id === 'player.jump' ? .19
          : clip.metadata?.jakDirect ? (previousClipId ? directDoubleSwitch ? directDoubleBlend : clip.id === LAND_CLIP_ID ? .02
            : ROPE_ATTACHED_CLIP_IDS.has(previousClipId) || previousClipId === UNITY_ROPE_CLIP_IDS.release ? authoredSwitchBlendDuration(previousClipId, clip.id)
            : clip.id==='player.hang'||clip.id==='player.jak-hang-shift' ? .14
            : clip.id==='player.jak-flip'||clip.id==='player.fall' ? .10 : .05 : 0)
          : authoredSwitchBlendDuration(previousClipId, clip.id, clip.metadata?.jumpReferenceRevision === 1)
        : 0;
      // Bail's visible get-up is a moving procedural pose under its editable
      // keys. Keep that base alive during the fade, including its running
      // steps, instead of freezing it or blending missing head/torso keys from rest.
      this.bailOutgoingPose = previousClipId === 'player.bail' && switchBlendDuration > 0 && this.lastSampledPose
        ? canonicalizePose(this.lastSampledPose, this.binding) : null;
      this.switchOutgoingPose = switchBlendDuration > 0 ? this.lastSampledPose : null;
      this.switchOutgoingUpperArmRestWeight = this.upperArmRestWeight;
      this.switchBlendDuration = switchBlendDuration;
      this.switchBlendElapsed = 0;
      this.switchOutgoingLowPoseOuterOwnership =
        switchBlendDuration > 0
          ? this.clipLowPoseOuterOwnership(
            previousClipId ? this.findPlayableClip(previousClipId) : null,
          )
          : 0;
      this.switchOutgoingCrawlContactPhase = switchBlendDuration > 0
        ? this.crawlContactPhase
        : null;
      this.switchOutgoingCrawlContactOwnership = switchBlendDuration > 0
        ? this.crawlContactOwnership
        : 0;
      this.switchOutgoingCrawlPalmWeight = switchBlendDuration > 0 ? this.crawlPalmWeight : 0;
      this.currentClipId = clip.id;
      this.elapsedSeconds = 0;
      // Both transition tails already show the next loop. Advance it once
      // on the join so the planted foot keeps moving with the ground.
      this.playbackSeconds = stickyLoop || stickyRun
        ? dt * this.runtimeSpeed * this.locomotionPlaybackScale(clip, intent.motion) : 0;
      this.playbackOffset = idleHandoffOffset ?? runHandoffOffset ?? matchedOffset ?? stickyOffset;
      this.pendingRunHandoffOffset = null;
      this.pendingIdleHandoffOffset = null;
      this.restartPending = false;
    } else {
      this.elapsedSeconds += dt;
      this.playbackSeconds +=
        dt * this.runtimeSpeed * this.locomotionPlaybackScale(clip, intent.motion);
      if (!recoveryHintChanged) this.switchBlendElapsed += dt;
      if (this.locomotionOutgoing) this.locomotionOutgoing.playbackSeconds += dt * this.runtimeSpeed * this.locomotionOutgoing.rate;
    }

    let motion = this.motionForClip(clip, intent.motion);
    if (clip.metadata?.jakLooseJump && clip.id === 'player.jump' && this.manualClipId === null) {
      // The first jump used to arrive at source frame 20: a rigid, fully
      // gathered pose. Share the double jump's earlier loose gather, paced
      // across this arc, then open continuously into the existing fall.
      const frame = motion.inputs?.jakFrame ?? 0;
      const apexFrame = 11 + 3 * MathUtils.clamp(motion.inputs?.jakJumpCharge ?? 1, 0, 1);
      const sourceFrame = frame <= 2 ? frame : frame <= 20
        ? 2 + (apexFrame - 2) * (frame - 2) / 18
        : apexFrame + (40 - apexFrame) * (frame - 20) / 20;
      motion = {...motion, inputs:{...motion.inputs, jakFrame:sourceFrame}};
    }
    if (clip.metadata?.jakDirect && clip.id === 'player.double-jump' && this.manualClipId === null) {
      // The second arc is much shorter than the first. Pace the source's
      // extension and gather across that rise, then continue into descent.
      // Reconstruct the launch age from its existing frame clock; physics,
      // jump eligibility and the calibrated height remain controller-owned.
      const ageFrames = Math.max(0, (motion.inputs?.jakFrame ?? 5) - 5);
      const remainingFrames = motion.verticalVelocity / Math.max(.001, motion.inputs?.jakGravity ?? 60) * 60;
      // A small boost gathers less before its apex; the longer charged arc
      // has time for the deeper tuck. Upright launches need one less gather
      // frame to retain the calibrated head reach after their shorter fade.
      const gatherFrames = motion.inputs?.jakUprightLaunch ? 2 : 3;
      const apexFrame = 11 + gatherFrames * MathUtils.clamp(motion.inputs?.jakJumpCharge ?? 1, 0, 1);
      const sourceFrame = remainingFrames >= 0
        ? 5 + (apexFrame - 5) * ageFrames / Math.max(1, ageFrames + remainingFrames)
        : this.player.onFootJumpStudy?.nativePhysics
          ? apexFrame + (40 - apexFrame) * Math.min(1, (motion.inputs?.jakDescentProgress ?? 0) / .85)
          : apexFrame - remainingFrames;
      motion = { ...motion, inputs: { ...motion.inputs, jakFrame: sourceFrame } };
    }
    const gameplayProgressTimeline =
      this.manualClipId === null && usesActionProgressTimeline(clip);
    this.timelineTime = gameplayProgressTimeline
      ? clip.range.start +
        Math.min(1, Math.max(0, motion.actionProgress)) *
        (clip.range.end - clip.range.start)
      : clipTimeAt(clip, this.playbackSeconds, { offset: this.playbackOffset });
    if (clip.metadata?.jakDirect && this.manualClipId === null &&
        (clip.id === 'player.jump' || clip.id === 'player.double-jump')) {
      this.timelineTime = Math.min(clip.range.end, (motion.inputs?.jakFrame ?? 0) / 60);
    }
    if (directTime !== null) this.timelineTime = Math.min(clip.range.end, Math.max(clip.range.start, directTime));
    if(clip.metadata?.pancakeSlam&&this.manualClipId===null)
      this.timelineTime=MathUtils.clamp(motion.inputs?.pancakeSlamTime??0,clip.range.start,clip.range.end);
    const keyedClip = this.manualClipId === null ? inertiaOf(clip) : null;
    if (keyedClip) {
      // A skid has no gameplay clock of its own. It skids for as long as the
      // feet have ground to cover, its wobble looping. Its second part starts
      // `catch` seconds before they will stop, so that the feet do their
      // travelling while the ground still moves under them, and until they
      // have stopped it keeps time with the speed he has left.
      let skid: [time: number, segment: number] | null = null;
      if (clip.metadata!.jakSkid) {
        const sway = Number(clip.metadata!.jakSkidSway), hold = Number(clip.metadata!.jakSkidHold), rise = Number(clip.metadata!.jakSkidRise);
        const span = Number(clip.metadata!.jakSkidCatch), step = dt * this.runtimeSpeed;
        const speed = motion.inputs?.footSpeed ?? motion.normalizedSpeed * TUNING.walkSpeed;
        const stopped = motion.normalizedSpeed <= .005;
        // How fast he slows: the ordinary stop's rate until a frame or two have shown this one's.
        const usual = TUNING.walkSpeed / Math.max(.05, TUNING.walkSlowdownTime);
        const measured = this.skidSpeed >= 0 && step > 0 ? Math.max(0, this.skidSpeed - speed) / step : usual;
        this.skidSlowing = this.skidSlowing > 0 ? MathUtils.lerp(this.skidSlowing, measured, 1 - Math.exp(-step / .05)) : usual;
        this.skidSpeed = speed;
        const left = stopped ? 0 : speed / Math.max(this.skidSlowing, usual * .25);
        if (!switched) this.skidSeconds += step;
        if (this.skidCatchSeconds < 0) {
          if (left <= span) this.skidCatchSeconds = span - left;
        } else if (this.skidCatchSeconds < span) {
          // Never backward, never frozen, and caught up at once if he is stopped short.
          this.skidCatchSeconds = Math.min(span, MathUtils.clamp(span - left, this.skidCatchSeconds + step * .3, this.skidCatchSeconds + step * 2.5));
        } else this.skidCatchSeconds += step;
        skid = this.skidCatchSeconds >= 0 ? [rise + this.skidCatchSeconds, 1]
          : [this.skidSeconds < hold ? this.skidSeconds : sway + (this.skidSeconds - sway) % (hold - sway), 0];
      }
      // A jump charge follows the charge as it fills, and at full charge
      // runs on by itself: a dip past the bottom and back, then its bounce,
      // looped for as long as it is held.
      let charge: number | null = null;
      if (clip.metadata!.jakCharge) {
        const sink = Number(clip.metadata!.jakChargeSink), coil = Number(clip.metadata!.jakChargeCoil), full = .985;
        const progress = MathUtils.clamp(motion.actionProgress, 0, 1);
        if (progress < full) {this.chargeHeldSeconds = 0; charge = progress / full * sink;}
        else {
          if (!switched) this.chargeHeldSeconds += dt * this.runtimeSpeed;
          const once = coil - sink, held = this.chargeHeldSeconds;
          charge = held < once ? sink + held : coil + (held - once) % (clip.range.end - coil);
        }
      }
      this.timelineTime=MathUtils.clamp(skid?skid[0]:charge??(clip.metadata!.jakSlide?motion.inputs?.jakSlideTime:motion.inputs?.jakSlideJumpTime)??0,
        clip.range.start,clip.range.end);
      // Each part of a keyed clip runs on its own clock. Where the timeline
      // jumps from one part to the next, the pose is carried across.
      const segment = skid ? skid[1] : Math.max(0, Math.round(motion.inputs?.jakSlideSegment ?? 0));
      if (!switched && (segment !== this.inertiaSegment || Math.abs(this.timelineTime - this.inertiaTime) > .12) && this.lastSampledPose) {
        this.inertiaCut = keyedClip.segments[segment] ?? keyedClip.segments[0];
        this.keyedEntry = false;
      }
      this.inertiaSegment = segment;
      this.inertiaTime = this.timelineTime;
    } else this.inertiaSegment = -1;
    if (this.manualClipId === null && this.transient?.kind === 'run-stop' && !clip.metadata?.jakDirect) {
      const span = Math.max(1e-6, clip.range.end - clip.range.start);
      const coasting = motion.normalizedSpeed > .005;
      if (!coasting) this.runStopSettleElapsed += dt * this.runtimeSpeed * clip.playbackSpeed;
      const phase = coasting
        ? RUN_STOP_COAST_FRACTION * Math.min(1, Math.max(0, 1 - motion.normalizedSpeed / this.runStopStartSpeed))
        : Math.min(1, RUN_STOP_COAST_FRACTION + this.runStopSettleElapsed / span);
      this.timelineTime = clip.range.start + span * phase;
      motion = { ...motion, actionProgress: phase };
    }
    const ownsCrawlContacts =
      clip.id === UNITY_CROUCH_CRAWL_CLIP_IDS.crawl &&
      clip.metadata?.contactAdaptation === UNITY_CRAWL_CONTACT_ADAPTATION;
    const incomingCrawlContactPhase = ownsCrawlContacts
      ? normalizedPhase(
        (this.timelineTime - clip.range.start) /
        Math.max(1e-6, clip.range.end - clip.range.start),
      )
      : null;
    this.authoredPlaybackSpeed = clip.playbackSpeed;
    let pose = this.samplePoseAt(clip, this.timelineTime, motion, this.manualClipId === null);
    if (this.stickyMirrored) pose = mirrorPose(pose, this.binding.definition);
    if (this.manualClipId === null && clip.id === STICKY_ENTER_CLIP_ID && clip.playbackSpeed > 0) {
      // Run the actual walk through the last part of the rebound. The
      // .42 s catch ends between simulation ticks. Carry the fraction into
      // the walk too, or the planted foot drifts on the last frame.
      const remaining = (clip.range.end - clip.range.start) / clip.playbackSpeed - this.playbackSeconds;
      const walk = remaining < .105 ? this.findPlayableClip(STICKY_WALK_CLIP_ID) : null;
      if (walk) {
        const offset = this.stickyMirrored ? (walk.range.end - walk.range.start) * .5 : 0;
        const time = clipTimeAt(walk, -remaining * this.locomotionPlaybackScale(walk, motion), { offset });
        const target = this.samplePoseAt(walk, time, motion, true);
        pose = blendPoses(withControlDefaults(canonicalizePose(pose, this.binding), this.controlDefaults),
          withControlDefaults(canonicalizePose(target, this.binding), this.controlDefaults), smoothstep01(1 - remaining / .105));
        this.pendingStickyOffset = time - walk.range.start;
      }
    }
    // A keyed skid is baked at a few sizes. The one for the pace he let go
    // at is sampled in its place, on its clock, for the whole of this stop.
    if (this.manualClipId === null && clip.metadata?.jakSkidSizes) {
      const sized = this.findPlayableClip(`${clip.id}-${jakSkidSize(this.runStopStartSpeed)}`);
      if (sized) pose = this.samplePoseAt(sized, this.timelineTime, motion, true);
    }
    let landingRunBlendWeight = 0;
    let landingRunBlendInFlight = false;
    if (this.transient?.kind === 'landing' && clip.id === LAND_CLIP_ID && !clip.metadata?.jakDirect) {
      const runClip = this.findPlayableClip('player.run');
      if (runClip) {
        // This clock intentionally continues beyond an edited Land range. The
        // pose clamps at that range's end, but a short valid clip must still be
        // able to finish its smooth handoff instead of popping or deadlocking.
        const landingTime = Math.max(0, this.playbackSeconds * clip.playbackSpeed);
        const landingDelta = Math.max(0, landingTime - this.landingRunPreviousTime);
        const runRequested = hint === 'player.run';
        if (runRequested && !this.landingRunClockArmed) {
          this.landingRunEntryGaitPhase = normalizedPhase(intent.motion.gaitPhase);
          this.landingRunClockOrigin = this.playbackSeconds;
          this.landingRunBlendDuration = Math.max(
            LAND_RUN_LATE_BLEND_SECONDS,
            LAND_RUN_BLEND_END_SECONDS -
              Math.max(LAND_RUN_BLEND_START_SECONDS, landingTime),
          );
          this.landingRunClockArmed = true;
        }
        if (runRequested) {
          const activeStart = Math.max(
            this.landingRunPreviousTime,
            LAND_RUN_BLEND_START_SECONDS,
          );
          const activeDelta = Math.max(0, landingTime - activeStart);
          this.landingRunBlendProgress = Math.min(
            1,
            this.landingRunBlendProgress +
              activeDelta / this.landingRunBlendDuration,
          );
        } else {
          this.landingRunBlendProgress = Math.max(
            0,
            this.landingRunBlendProgress - landingDelta / LAND_RUN_CANCEL_BLEND_SECONDS,
          );
          if (this.landingRunBlendProgress <= 0) {
            this.landingRunClockArmed = false;
            this.pendingRunHandoffOffset = null;
          }
        }
        this.landingRunPreviousTime = landingTime;
        landingRunBlendWeight = smoothstep01(this.landingRunBlendProgress);
        landingRunBlendInFlight =
          this.landingRunClockArmed && (runRequested || this.landingRunBlendProgress > 0);
        if (!landingRunBlendInFlight) {
          this.pendingRunHandoffOffset = null;
        } else {
          const runSpan = Math.max(1e-6, runClip.range.end - runClip.range.start);
          const leftStrike = runClip.markers.find((marker) =>
            marker.id.endsWith(':left-strike'))?.time ?? runClip.range.start;
          const runEntryOffset = this.landingRunEntryGaitPhase * runSpan +
            (leftStrike - runClip.range.start);
          const runTime = clipTimeAt(
            runClip,
            Math.max(0, this.playbackSeconds - this.landingRunClockOrigin),
            { offset: runEntryOffset },
          );
          const runPose = sampleComposedClip(runClip, runTime, motion, {
            evaluators: this.proceduralEvaluators,
          });
          pose = blendPoses(
            withControlDefaults(canonicalizePose(pose, this.binding), this.controlDefaults),
            withControlDefaults(canonicalizePose(runPose, this.binding), this.controlDefaults),
            landingRunBlendWeight,
          );
          this.pendingRunHandoffOffset = normalizedPhase(
            (runTime - runClip.range.start) / runSpan,
          ) * runSpan;
        }
      } else {
        this.resetLandingRunBlend();
        this.pendingRunHandoffOffset = null;
      }
    } else {
      this.pendingRunHandoffOffset = null;
    }
    // Return the limbs DURING the rebound/settle, not in a second fade once
    // the landing or skid has already finished. Root compression remains its
    // own channel until the last part of the bounce.
    this.recoveryIdleWeight = 0;
    this.recoveryIdleTimelineTime = null;
    if (this.manualClipId === null && hint === 'player.idle' && !clip.metadata?.jakDirect &&
        (this.transient?.kind === 'landing' || this.transient?.kind === 'run-stop')) {
      pose = this.recoverIntoIdle(clip, pose, motion, dt);
    } else {
      this.recoveryIdle = null;
      this.pendingIdleHandoffOffset = null;
    }
    let stickyFit: number | null = null;
    if (this.manualClipId === null && clip.id === STICKY_EXIT_CLIP_ID) {
      // The dry ground takes the stride back during the heel flick. Keep
      // the arm whip and torso recoil for the full authored duration.
      const phase = (this.timelineTime - clip.range.start) / Math.max(1e-6, clip.range.end - clip.range.start);
      const stride = smoothstep01((phase - .08) / .38);
      pose = this.recoverDirectLocomotion(clip, pose, motion, phase, dt, stride);
      // Seat the first dry footfall. Let the next flight rise with the
      // normal run while the shoulders are still unwinding. If the stick
      // was released, the incoming walk already needs its own floor fit.
      const release = smoothstep01(phase / .19) * (1 - smoothstep01((phase - .21) / .23));
      stickyFit = MathUtils.lerp(1 - .62 * release, motion.inputs?.[LOCOMOTION_WALK_BLEND_INPUT] ?? 0,
        smoothstep01((phase - .53) / .4));
    } else if (this.manualClipId === null && clip.metadata?.jakDirect &&
        (this.transient?.kind === 'landing' || clip.id === 'player.climb' || clip.metadata?.pancakeSlam&&motion.grounded ||
          !!keyedClip&&this.inertiaSegment===1)) {
      const recovery = motion.inputs?.jakLedgeClimbRecovery ?? -1;
      const pancakeRecoveryStart=Number(clip.metadata?.pancakeRecoveryStart??.68);
      const authoredStart=clip.metadata?.pancakeSlam?pancakeRecoveryStart:Number(clip.metadata?.recoveryStart);
      const phase = Number.isFinite(authoredStart)&&(clip.metadata?.pancakeSlam||keyedClip) ? MathUtils.clamp((this.timelineTime-authoredStart)/
        Math.max(.001,clip.range.end-authoredStart),0,1) : clip.id === 'player.climb'
        ? recovery >= 0 ? .7 + recovery * .3 : motion.actionProgress * .7
        : (this.timelineTime - clip.range.start) / Math.max(1e-6, clip.range.end - clip.range.start);
      pose = this.recoverDirectLocomotion(clip, pose, motion, phase, dt);
    } else this.directRecovery = null;
    // Complete the revolution, then recover into the locomotion actually
    // being performed. Releasing the stick can settle into Idle; the roll
    // must never manufacture a final running stride on a stationary player.
    if (this.manualClipId === null && clip.id === ROLL_LANDING_CLIP_ID) {
      // Downhill momentum is a shoe glide, including the roll's recovery.
      const slope = motion.inputs?.slopeSlide ? this.findPlayableClip(SLOPE_SLIDE_CLIP_ID) : null;
      const run = slope ? null : this.findPlayableClip('player.run');
      const idle = slope ? null : this.findPlayableClip('player.idle');
      const canonical = (sample: PoseBuffer) => withControlDefaults(canonicalizePose(sample, this.binding), this.controlDefaults);
      const seconds = Math.max(0, motion.actionProgress - ROLL_RUN_BLEND_START) * clip.duration;
      const runTime = run ? clipTimeAt(run, seconds, { offset:
        (run.markers.find(marker => marker.id.endsWith(':left-strike'))?.time ?? run.range.start) - run.range.start }) : 0;
      const idleTime = idle ? clipTimeAt(idle, seconds) : 0;
      const runPose = run ? canonical(this.samplePoseAt(run, runTime, motion, true)) : null;
      const idlePose = idle ? canonical(this.samplePoseAt(idle, idleTime, motion, true)) : null;
      const moving = runPose ? idlePose ? smoothstep01(motion.normalizedSpeed / .2) : 1 : 0;
      let locomotion = slope ? canonical(this.samplePoseAt(slope, clipTimeAt(slope, seconds), motion, true)) :
        runPose && idlePose ? blendPoses(idlePose, runPose, moving) : runPose ?? idlePose;
      const weight = smoothstep01((motion.actionProgress - ROLL_RUN_BLEND_START) / (.96 - ROLL_RUN_BLEND_START));
      // The lip can pass under him even during the last stride. Ease the
      // recovery target both ways in case he meets a lower platform mid-roll.
      this.rollFallBlend = MathUtils.clamp(this.rollFallBlend + (motion.grounded ? -dt : dt) / .1, 0, 1);
      const fall = weight > 0 && this.rollFallBlend > 0 ? this.findPlayableClip('player.fall') : null;
      const falling = fall ? smoothstep01(this.rollFallBlend) : 0;
      if (fall) {
        const fallPose = canonical(this.samplePoseAt(fall, clipTimeAt(fall, seconds), motion, true));
        locomotion = locomotion ? blendPoses(locomotion, fallPose, falling) : fallPose;
      }
      if (locomotion) pose = blendPoses(canonical(pose), locomotion, weight);
      this.recoveryIdleWeight = slope ? 0 : (1 - moving) * weight * (1 - falling);
      this.pendingRunHandoffOffset = run ? runTime - run.range.start : null;
      this.pendingIdleHandoffOffset = idle ? idleTime - idle.range.start : null;
    } else this.rollFallBlend = 0;
    let contactTransitionWeight: number | null = null;
    if (this.switchOutgoingPose && this.switchBlendDuration > 0) {
      const weight = smoothstep01(this.switchBlendElapsed / this.switchBlendDuration);
      contactTransitionWeight = weight;
      const outgoing = this.locomotionOutgoing;
      const outgoingPose = this.bailOutgoingPose
        // Only joints the incoming clip will own need a snapshot. Fingers,
        // accessories and other live procedural channels keep updating freely.
        ? { joints: { ...this.binding.capturePose(Object.keys(pose.joints)).joints, ...this.bailOutgoingPose.joints }, scalars: this.bailOutgoingPose.scalars }
        : outgoing
        ? this.samplePoseAt(outgoing.clip, clipTimeAt(outgoing.clip, outgoing.playbackSeconds, { offset: outgoing.offset }), outgoing.motion, true)
        : this.switchOutgoingPose;
      const outgoingTarget = withControlDefaults(canonicalizePose(outgoingPose, this.binding), this.controlDefaults);
      const incomingTarget = withControlDefaults(canonicalizePose(pose, this.binding), this.controlDefaults);
      pose = blendPoses(outgoingTarget, incomingTarget, weight);
      if (clip.metadata?.jakDirect && clip.id === 'player.double-jump') {
        // The limbs stretch with the new impulse while the body's rotation
        // finishes its slower unwind. A long pose fade must not hide the pop.
        const elasticWeight = smoothstep01(this.switchBlendElapsed / .06);
        for (const [id, value] of Object.entries(incomingTarget.scalars))
          if (/^deform\.(arm|leg)\..*\.length$/.test(id))
            pose.scalars[id] = MathUtils.lerp(outgoingTarget.scalars[id], value, elasticWeight);
      }
      this.transitionBlendWeight = weight;
      if (weight >= 1) {
        this.switchOutgoingPose = null;
        this.bailOutgoingPose = null;
        this.locomotionOutgoing = null;
        this.switchBlendDuration = 0;
        this.switchOutgoingLowPoseOuterOwnership = 0;
      }
    } else {
      this.transitionBlendWeight = null;
    }
    // Source idles own their shoulder angles. Native idles also use the
    // editable neutral-arm layer; recoveries fade that layer with the pose.
    const idleMetadata = this.findPlayableClip('player.idle')?.metadata;
    const sourceOwnsIdleArms = idleMetadata?.jakDirect || idleMetadata?.ownsIdleArms;
    const incomingRestWeight = sourceOwnsIdleArms ? 0 : clip.id === 'player.idle' ? 1 : this.recoveryIdleWeight;
    const restWeight = this.transitionBlendWeight === null ? incomingRestWeight
      : this.switchOutgoingUpperArmRestWeight * (1 - this.transitionBlendWeight) + incomingRestWeight * this.transitionBlendWeight;
    // A carried cut has no fade for these layers to ride on. They are let go
    // with the arms instead, so the shoulders and palms never switch in a frame.
    if (this.manualClipId !== null) {this.restInertia.reset(); this.palmInertia.reset();}
    const layerCut = this.manualClipId === null ? this.inertiaCut : null;
    if (layerCut) this.restInertia.cut(this.upperArmRestWeight, restWeight, layerCut.arms);
    this.upperArmRestWeight = this.restInertia.apply(restWeight, dt);
    this.player.setCharacterUpperArmRestAngleWeight(this.upperArmRestWeight);
    const incomingCrawlContactOwnership = ownsCrawlContacts ? 1 : 0;
    this.crawlContactOwnership = contactTransitionWeight === null
      ? incomingCrawlContactOwnership
      : this.switchOutgoingCrawlContactOwnership * (1 - contactTransitionWeight) +
        incomingCrawlContactOwnership * contactTransitionWeight;
    this.crawlContactPhase = incomingCrawlContactPhase ??
      this.switchOutgoingCrawlContactPhase;
    if (this.crawlContactOwnership <= 1e-6) this.crawlContactPhase = null;
    this.player.setAuthoredCrawlContactPhase(
      this.crawlContactPhase,
      this.crawlContactOwnership,
    );
    const incomingPalmWeight = clip.id === CROUCH_CLIP_IDS.move &&
      clip.metadata?.palmOrientation === QUATERNIUS_CRAWL_PALMS ? 1 : 0;
    const palmWeight = contactTransitionWeight === null ? incomingPalmWeight
      : this.switchOutgoingCrawlPalmWeight * (1 - contactTransitionWeight) + incomingPalmWeight * contactTransitionWeight;
    if (layerCut) this.palmInertia.cut(this.crawlPalmWeight, palmWeight, layerCut.arms);
    this.crawlPalmWeight = this.palmInertia.apply(palmWeight, dt);
    this.player.setAuthoredCrawlPalmWeight(this.crawlPalmWeight);
    if (contactTransitionWeight !== null && contactTransitionWeight >= 1) {
      this.switchOutgoingCrawlContactPhase = null;
      this.switchOutgoingCrawlContactOwnership = 0;
    }
    if (this.manualClipId === null && clip.metadata?.launchUpperBodyOnly) {
      // Crossfades can carry the outgoing foot pose's channels into an
      // otherwise upper-body-only board clip. Drop those before the deck solve.
      const owned = new Set(clip.tracks.filter(track => track.kind !== 'scalar').map(track => track.target));
      pose = {joints:Object.fromEntries(Object.entries(pose.joints).filter(([id])=>owned.has(id))),
        scalars:Object.fromEntries(Object.entries(pose.scalars).filter(([id])=>id.startsWith('deform.arm.')||id==='deform.torso.length'))};
    }
    if (this.manualClipId === null && clip.metadata?.jakDirect && clip.id === 'player.double-jump' &&
        motion.inputs?.jakRollLaunch && (motion.inputs.jakFlipProgress ?? 2) < 1.3) {
      // The second impulse is immediate, but it must not reverse/cancel a
      // partly completed somersault through shortest-path quaternion blending.
      const roll = this.findPlayableClip('player.jak-flip')!;
      const progress = motion.inputs.jakFlipProgress ?? 0;
      const rollPose = this.samplePoseAt(roll, Math.min(1, progress) * roll.duration, motion, true);
      const weight = 1 - smoothstep01((progress - 1.14) / .16);
      const turned = blendPoses(pose, rollPose, weight);
      pose.joints.hips = turned.joints.hips;
    }
    // Keep the composed pose as the next transition's source. These moving
    // tails never run on a planted frame, in the editor or over a board trick.
    if (this.manualClipId === null && !motion.grounded && motion.inputs) {
      const { swimSlamAge, slamDrop, slamLead, starAge, airAge } = motion.inputs;
      if (swimSlamAge >= 0 && clip.id.startsWith('player.swim')) pose = plungePose(pose, swimSlamAge);
      else if (slamDrop >= 0 && clip.metadata?.pancakeSlam) plummet(pose, slamDrop, slamLead);
      else if (starAge >= 0 && clip.id === 'player.jump') starJump(pose, starAge);
      else if (motion.inputs.ropeHop && clip.id === 'player.jump') fallThrough(pose, airAge, 10);
      else if (clip.id === 'player.double-jump' || clip.id === 'player.native-air-double-jump' ||
          clip.id === 'player.native-air-fall' || (clip.id === 'player.fall' && (motion.inputs.strideDrop ?? -1) < 0))
        fallThrough(pose, airAge, -motion.verticalVelocity);
    }
    const directLandingSpring = clip.metadata?.jakDirect && this.transient?.kind === 'landing';
    if (this.manualClipId === null && clip.metadata?.jakDirect && (directLandingSpring || !motion.grounded &&
        ['player.jump','player.double-jump','player.jak-flip','player.fall'].includes(clip.id))) {
      const filtered = this.jakAirSpring.sample(pose, dt, this.lastSampledPose);
      // Retain momentum through the source landing's internal clip splice,
      // then return exact ownership to the phase-matched locomotion target.
      const phase = (this.timelineTime - clip.range.start) / Math.max(1e-6, clip.range.end - clip.range.start);
      pose = directLandingSpring ? blendPoses(pose, filtered, 1 - smoothstep01((phase - .70) / .30)) : filtered;
    } else this.jakAirSpring.reset();
    if (this.manualClipId !== null) {this.inertia.reset(); this.inertiaCut = null;}
    if (this.inertiaCut || this.inertia.active) {
      const canonical = (sample: PoseBuffer) => withControlDefaults(canonicalizePose(sample, this.binding), this.controlDefaults);
      pose = canonical(pose);
      const travel = [motion.inputs?.jakTravelX ?? 0, motion.inputs?.jakTravelY ?? 0, motion.inputs?.jakTravelZ ?? 0];
      if (this.inertiaCut) {
        // Feet that are still being carried across the floor go on being
        // carried, whatever the next cut is: its legs alone would start from
        // where the motion had them and not from where they are.
        const feet = this.lowCarry ? this.inertia.feet : null;
        const shape = !this.inertiaCut.feet && feet && Math.abs(feet[0]) > .02
          ? {...this.inertiaCut, feet: [this.inertiaCut.legs[0], 1] as [number, number]} : this.inertiaCut;
        this.inertia.cut(pose, this.lastSampledPose ? canonical(this.lastSampledPose) : null,
          this.poseBeforeLast ? canonical(this.poseBeforeLast) : null, this.lastFrameSeconds, shape, travel, this.travel);
        if (this.lowCarry) this.lowCarrySerial++;
      }
      this.inertiaCut = null;
      pose = this.inertia.apply(pose, dt, travel);
    }
    // Keep the rim contact outside the airborne spring. Lagging a planted
    // hip by even two frames puts it past the edge at full running speed.
    let dropFit = 0;
    if (this.manualClipId === null && clip.metadata?.jakDirect) {
      const falling = (motion.inputs?.strideDrop ?? -1) >= 0 && clip.id === 'player.fall';
      const landing = this.transient?.strideDrop && motion.grounded;
      // The running clip accelerates after its first 50 ms. Keep the
      // compression and recovery on the contact clock through that speedup.
      const elapsed = landing ? this.elapsedSeconds : 0;
      dropFit = falling ? 1 : landing ? 1 - smoothstep01((elapsed - .035) / .18) : 0;
      if (motion.grounded && (clip.id === 'player.run' || this.transient?.kind === 'landing'))
        dropFit = Math.max(dropFit, motion.inputs?.dropApproach ?? 0);
      if (dropFit > 0) {
        const hipsY = this.binding.definition.joints.find(j => j.id === 'hips')!.rest.position[1];
        const fall = falling ? Math.min(1, motion.inputs!.strideDrop) : landing ? 1 : 0;
        pose = stepOffPose(withControlDefaults(canonicalizePose(pose, this.binding), this.controlDefaults),
          dropFit, fall, elapsed, hipsY, motion.inputs?.dropPush ?? 2);
      }
    }
    this.player.setLowPoseCarry(this.lowCarry && this.inertia.active ? this.inertia.rootLeft : null, this.lowCarrySerial,
      this.transient?.kind === 'crawl-rise', this.lowCarry && this.inertia.active ? this.inertia.feet : null);
    if (this.manualClipId === null && clip.id === STICKY_ENTER_CLIP_ID) stickyFit = contactTransitionWeight ?? 1;
    this.player.setKeyedSoleFit(this.manualClipId === null && !!clip.metadata?.jakSoleFit, stickyFit, dropFit);
    // (With how much is left of the pelvis's carry into the clip, which the floor fit hands over along.)
    this.player.setKeyedSoleHold(this.manualClipId !== null ? null : clip.metadata?.jakSkid ? 'skid' : clip.metadata?.jakSoleHold ? 'stand' : null,
      this.timelineTime, this.keyedEntry && this.inertia.active ? this.inertia.rootLeft : 0);
    this.travel = [motion.inputs?.jakTravelX ?? 0, motion.inputs?.jakTravelY ?? 0, motion.inputs?.jakTravelZ ?? 0];
    this.poseBeforeLast = this.lastSampledPose;
    this.lastFrameSeconds = dt;
    this.binding.applyPose(pose, { resetUnspecified: false, strict: false });
    // Controls/deformation are intentionally last: endpoint translation starts
    // from the fully composed joint pose, and limbs never inherit parent scale.
    applyDeformations(pose.scalars, true);
    this.poseApplied = true;
    this.compositionOrder = clip.proceduralOrder;
    this.proceduralDriverCount = clip.proceduralDrivers.filter((driver) => driver.enabled !== false).length;
    this.motionContext = motion;
    this.lastSampledPose = pose;

    if (
      this.manualClipId === null &&
      this.transient?.clipId === clip.id &&
      (
        (
          this.transient.kind === 'landing' &&
          hint === 'player.run' &&
          landingRunBlendWeight >= 1
        ) ||
        ((this.transient.kind === 'run-stop'
          ? this.timelineTime >= clip.range.end - 1e-8
          : this.oneTraversalFinished(clip)) && !landingRunBlendInFlight)
      )
    ) {
      this.cancelTransient(false);
    }
  }

  private recoverIntoIdle(clip: AnimationClip, pose: PoseBuffer, motion: ProceduralMotionContext, dt: number): PoseBuffer {
    const idle = this.findPlayableClip('player.idle');
    if (!idle || this.timelineTime === null) return pose;
    if (this.recoveryIdle?.source !== clip.id) this.recoveryIdle = {
      source: clip.id, offset: this.closestLocomotionOffset(idle, pose, motion), clock: 0,
    };
    else this.recoveryIdle.clock += dt * this.runtimeSpeed;
    const span = Math.max(1e-6, clip.range.end - clip.range.start);
    const phase = Math.min(1, Math.max(0, (this.timelineTime - clip.range.start) / span));
    const isLand = clip.id === LAND_CLIP_ID;
    const start = isLand ? .075 / .45 : RUN_STOP_COAST_FRACTION;
    const end = isLand ? .30 / .45 : .60 / .65;
    const weight = Math.min(smoothstep01((phase - start) / (end - start)), smoothstep01(this.recoveryIdle.clock / .12));
    const idleTime = clipTimeAt(idle, this.recoveryIdle.clock, { offset: this.recoveryIdle.offset });
    const target = withControlDefaults(canonicalizePose(this.samplePoseAt(idle, idleTime, motion, true), this.binding), this.controlDefaults);
    const source = withControlDefaults(canonicalizePose(pose, this.binding), this.controlDefaults);
    const result = blendPoses(source, target, weight);
    const rootStart = isLand ? .20 / .45 : RUN_STOP_COAST_FRACTION;
    const rootWeight = smoothstep01((phase - rootStart) / (1 - rootStart));
    const root = blendPoses(source, target, Math.min(rootWeight, weight)).joints.root;
    if (root) result.joints.root = root;
    result.scalars = blendPoses(source, target, smoothstep01((phase - .8) / .2)).scalars;
    this.recoveryIdleWeight = weight;
    this.recoveryIdleTimelineTime = idleTime;
    if (phase >= 1 - 1e-8 && weight >= 1 - 1e-8) this.pendingIdleHandoffOffset = idleTime - idle.range.start;
    return result;
  }

  /** Resume strides under the source rebound. The waist and root finish their
   * bounce independently of the legs, then hand off at the very same phase. */
  private recoverDirectLocomotion(clip: AnimationClip, pose: PoseBuffer, motion: ProceduralMotionContext,
    phase: number, dt: number, strideWeight: number | null = null): PoseBuffer {
    const run = this.findPlayableClip('player.run'), idle = this.findPlayableClip('player.idle');
    if (!run || !idle) return pose;
    const climb = clip.id === 'player.climb';
    const recovery = motion.inputs?.jakLedgeClimbRecovery ?? -1;
    const preparedSpeed = climb && recovery <= 0 ? motion.inputs?.jakLedgeRunSpeed ?? 0 : 0;
    if (preparedSpeed > 0) {
      const normalizedSpeed = Math.min(1,preparedSpeed / Math.max(.001,TUNING.walkSpeed));
      motion = {...motion,normalizedSpeed,inputs:{...motion.inputs,footSpeed:preparedSpeed,
        [LOCOMOTION_WALK_BLEND_INPUT]:locomotionWalkBlendWeight(normalizedSpeed)}};
    }
    if (this.directRecovery?.source !== clip.id) {
      // The native jog marks heel strikes. Time the first dry step for
      // the end of the peel. D has no markers and matches the pose directly.
      const strike = clip.id === STICKY_EXIT_CLIP_ID
        ? run.markers.find(m => m.id.endsWith(this.stickyMirrored ? ':left-strike' : ':right-strike')) : null;
      this.directRecovery = {
        source: clip.id, runOffset: strike
          ? strike.time - run.range.start - .47 * clip.duration * run.playbackSpeed
          : this.closestLocomotionOffset(run, pose, motion),
        idleOffset: this.closestLocomotionOffset(idle, pose, motion), runClock: 0, idleClock: 0,
      };
    } else {
      this.directRecovery.runClock += dt * this.runtimeSpeed * this.locomotionPlaybackScale(run, motion);
      this.directRecovery.idleClock += dt * this.runtimeSpeed;
    }
    const state = this.directRecovery;
    const runTime = clipTimeAt(run, state.runClock, {offset: state.runOffset});
    const idleTime = clipTimeAt(idle, state.idleClock, {offset: state.idleOffset});
    const canonical = (sample: PoseBuffer) => withControlDefaults(canonicalizePose(sample, this.binding), this.controlDefaults);
    const moving = smoothstep01(motion.normalizedSpeed * TUNING.walkSpeed / .8);
    const runPose = canonical(this.samplePoseAt(run, runTime, motion, true));
    const target = blendPoses(canonical(this.samplePoseAt(idle, idleTime, motion, true)), runPose, moving);
    const source = canonical(pose);
    // The slam states its own windows: live legs by the end of its lock, then
    // the arms and torso settling over them through its tail.
    const window = (range: unknown) => Array.isArray(range) && this.timelineTime !== null
      ? smoothstep01((this.timelineTime - Number(range[0])) / Math.max(.001, Number(range[1]) - Number(range[0]))) : null;
    const legWindow = strideWeight ?? (clip.metadata?.pancakeSlam ? window(clip.metadata.pancakeLegsBlend) : window(clip.metadata?.recoveryLegsBlend));
    const pancakeBody = clip.metadata?.pancakeSlam ? window(clip.metadata.pancakeBodyBlend) : window(clip.metadata?.recoveryBodyBlend);
    const movingLegs = motion.inputs?.jakSlideFree ? window(clip.metadata?.recoveryMovingLegsBlend) : null;
    const bodyWeight = pancakeBody ?? smoothstep01((phase - (climb ? .62 : .45)) / (climb ? .38 : .55));
    const restingLegsWeight = legWindow ?? smoothstep01((phase - (climb ? .62 : .12)) / (climb ? .38 : .5));
    // The first stride starts as the feet clear the lip, and is fully live on
    // the deck. Keep the torso's separate rebound instead of freezing both
    // legs in the final mantle pose for the whole recovery window.
    const runningLegsWeight = climb ? recovery >= 0 ? 1 : smoothstep01((motion.actionProgress-.78)/.22) : movingLegs ?? restingLegsWeight;
    const legsWeight = MathUtils.lerp(restingLegsWeight,runningLegsWeight,moving);
    const result = blendPoses(source, target, bodyWeight);
    const stride = blendPoses(source, target, legsWeight);
    // The slam's pelvis arrives with its legs, so the soles it planted stay
    // put while only the spine and arms go on settling.
    for (const id of [...(legWindow === null ? [] : ['root','hips','torsoRoot']),
        'hipLeft','hipRight','kneeLeft','kneeRight','ankleLeft','ankleRight','toeLeft','toeRight'])
      if (stride.joints[id]) result.joints[id] = stride.joints[id];
    for (const [id, value] of Object.entries(stride.scalars ?? {}))
      if (id.startsWith('deform.leg.')) result.scalars![id] = value;
    // The source idle's root rides above where it stands and is seated on its
    // soles afterwards. A keyed clip that holds its own soles keeps its own
    // standing height instead, and takes a run's bounce only as he runs.
    const keyedRoot = inertiaOf(clip) ? source.joints.root?.position : undefined;
    if (keyedRoot && result.joints.root?.position) result.joints.root = {...result.joints.root, position: [
      result.joints.root.position[0],
      MathUtils.lerp(keyedRoot[1], runPose.joints.root?.position?.[1] ?? keyedRoot[1], legsWeight * moving),
      result.joints.root.position[2]]};
    if (climb && recovery >= 0) {
      const pulse = ledgeRebound(recovery), amplitudes = characterElasticityAmplitudes('jak-ledge-climb');
      result.scalars ??= {};
      for (const [control, part] of ELASTIC_LENGTH_CONTROLS)
        result.scalars[control] = (result.scalars[control] ?? 1) * (1 + amplitudes[part] * pulse);
    }
    this.recoveryIdleWeight = bodyWeight * (1 - moving);
    this.recoveryIdleTimelineTime = idleTime;
    this.pendingRunHandoffOffset = runTime - run.range.start;
    this.pendingIdleHandoffOffset = idleTime - idle.range.start;
    return result;
  }

  private samplePoseAt(clip: AnimationClip, time: number, motion: ProceduralMotionContext, includeVariant: boolean): PoseBuffer {
    if (clip.metadata?.jakDirect && (clip.id === 'player.jump' || clip.id === 'player.double-jump') &&
        (motion.inputs?.jakFrame ?? 0) > 40) {
      const fall = this.findPlayableClip('player.fall');
      if (fall) return sampleComposedClip(fall, clipTimeAt(fall, ((motion.inputs?.jakFrame ?? 40) - 40) / 60), motion);
    }
    let pose = sampleComposedClip(clip, time, motion, { evaluators: this.proceduralEvaluators });
    if (clip.metadata?.jakDirect && clip.id === 'player.jump' && !motion.inputs?.jakFlip && !this.player.onFootJumpStudy?.nativePhysics) {
      // An upright skull extends higher than the rolled pose on the same arc.
      // Gather the authored root during the rise, then release on descent;
      // retain the calibrated head reach without changing flight physics.
      const frame = motion.inputs?.jakFrame ?? 0;
      const gather = smoothstep01((frame - 2) / 9) * (1 - smoothstep01((frame - 29) / 11));
      const root = pose.joints.root?.position;
      if (root) root[1] -= .37 * gather;
    }
    const nativeRunId = clip.metadata?.jakNativeRunClip;
    const nativeRun = typeof nativeRunId === 'string' ? this.findPlayableClip(nativeRunId) : null;
    if (nativeRun) {
      const phase = normalizedPhase((time - clip.range.start) / Math.max(1e-6, clip.range.end - clip.range.start)
        + Number(clip.metadata?.jakNativeRunPhase ?? 0));
      const nativePose = sampleComposedClip(nativeRun,
        nativeRun.range.start + phase * (nativeRun.range.end - nativeRun.range.start), motion,
        { evaluators: this.proceduralEvaluators });
      // Blend independent segment elasticity as well as rotations/root motion.
      // Unkeyed controls retain their rig defaults, rather than shrinking to 0.
      pose = blendPoses(withControlDefaults(canonicalizePose(pose, this.binding), this.controlDefaults),
        withControlDefaults(canonicalizePose(nativePose, this.binding), this.controlDefaults),
        MathUtils.clamp(Number(clip.metadata?.jakNativeRunWeight ?? .5), 0, 1));
    }
    if (clip.metadata?.jakDirect && (clip.id === 'player.jump' || clip.id === 'player.double-jump')) {
      const speed = motion.inputs?.footSpeed ?? 0;
      const alternate = this.findPlayableClip(typeof clip.metadata.jakForwardVariant==='string'
        ? clip.metadata.jakForwardVariant : 'player.jak-jump-forward');
      if (!alternate) return pose;
      // The forward source holds a bent trailing leg at its final key. Open
      // both legs as the descent finishes instead of holding that tuck to impact.
      const weight = MathUtils.clamp((speed - 2.5) / 5, 0, 1) *
        (this.player.onFootJumpStudy?.nativePhysics ? 1 - smoothstep01((time * 60 - 28) / 12) : 1);
      const other = sampleComposedClip(alternate, time, motion);
      return blendPoses(pose, other, weight);
    }
    if (includeVariant && clip.id === LAUNCH_CLIPS.slam && motion.actionProgress > .74) {
      // Open into the actual moving pedal pose. A tall spring and a short
      // one reach different points in the rise as the flip unwinds.
      const rise = this.findPlayableClip(LAUNCH_CLIPS.rise);
      if (rise) {
        const phase = motion.inputs?.launchRise ?? 0;
        const at = MathUtils.lerp(rise.range.start, rise.range.end, phase);
        const target = this.samplePoseAt(rise, at, {...motion, actionProgress:phase}, true);
        return blendPoses(withControlDefaults(pose, this.controlDefaults), withControlDefaults(target, this.controlDefaults),
          MathUtils.smoothstep(motion.actionProgress, .74, 1));
      }
    }
    if (includeVariant && isLaunchClip(clip.id)) {
      const rising = clip.id === LAUNCH_CLIPS.rise || clip.id === LAUNCH_CLIPS.boardRise;
      if (rising) pose = tuneLaunchBackLean(pose, TUNING.launchBackLean, this.binding.definition);
      const inputs = motion.inputs;
      if (inputs?.launchBalance) return balanceVerticalBounce(pose, this.binding.definition,
        inputs.launchBalance, inputs.launchRise, inputs.launchGather, inputs.launchElapsed);
      if (rising) return pose;
    }
    const variant = includeVariant ? clipVariantBlend(clip) ?? (clip.id === 'player.run'
      ? { clipId: PLAYER_WALK_CLIP_ID, source: LOCOMOTION_WALK_BLEND_INPUT } : null) : null;
    if (!variant) return pose;
    const alternate = this.findPlayableClip(variant.clipId);
    const weight = Math.min(1, Math.max(0, motion.inputs?.[variant.source] ?? 0));
    if (!alternate || weight <= 0) return pose;
    const phase = clip.id === 'player.run'
      ? normalizedPhase((time - clip.range.start) / Math.max(1e-6, clip.range.end - clip.range.start))
      : Math.min(1, Math.max(0, motion.actionProgress));
    const alternatePose = sampleComposedClip(alternate,
      alternate.range.start + phase * (alternate.range.end - alternate.range.start), motion,
      { evaluators: this.proceduralEvaluators });
    return blendPoses(withControlDefaults(canonicalizePose(pose, this.binding), this.controlDefaults),
      withControlDefaults(canonicalizePose(alternatePose, this.binding), this.controlDefaults), weight);
  }

  private strideDifference(from: PoseBuffer, to: PoseBuffer): number {
    let difference = 0;
    for (const id of ['hipLeft', 'hipRight', 'kneeLeft', 'kneeRight', 'ankleLeft', 'ankleRight']) {
      const q = from.joints[id]?.quaternion, r = to.joints[id]?.quaternion;
      if (q && r) difference += 1 - Math.abs(q[0]*r[0] + q[1]*r[1] + q[2]*r[2] + q[3]*r[3]);
    }
    return difference;
  }

  /** Choose a compatible incoming pose before the fade, using both arms and
   * legs. Matching the complete walk/run mixture avoids an elbow or knee
   * jumping to the opposite side of its cycle on a stop or quick restart. */
  private closestLocomotionOffset(clip: AnimationClip, outgoing: PoseBuffer, motion: ProceduralMotionContext): number {
    const previous = canonicalizePose(outgoing, this.binding);
    const span = clip.range.end - clip.range.start;
    let bestScore = Infinity, bestOffset = 0;
    for (let sample = 0; sample < 24; sample++) {
      const offset = sample / 24 * span;
      const pose = canonicalizePose(this.samplePoseAt(clip, clip.range.start + offset, motion, true), this.binding);
      let score = 0;
      for (const [id, delta] of Object.entries(previous.joints)) {
        const candidate = pose.joints[id];
        if (!candidate) continue;
        if (delta.quaternion && candidate.quaternion) {
          const q = delta.quaternion, r = candidate.quaternion;
          const dot = Math.abs(q[0]*r[0] + q[1]*r[1] + q[2]*r[2] + q[3]*r[3]);
          score += (/shoulder|elbow|hip|knee/.test(id) ? 2 : 1) * (1 - Math.min(1, dot));
        }
        if (delta.position && candidate.position) {
          for (let axis = 0; axis < 3; axis++) score += 2 * (delta.position[axis] - candidate.position[axis]) ** 2;
        }
      }
      if (score < bestScore) { bestScore = score; bestOffset = offset; }
    }
    return bestOffset;
  }

  /** The suite's own rules for carrying the body between standing and the low poses, if it has any. */
  private lowCuts(): JakLowCuts | null {
    return (this.animationDocument.metadata?.jakLowCuts as unknown as JakLowCuts | undefined) ?? null;
  }

  private findPlayableClip(id: ClipId): AnimationClip | null {
    const clip = this.animationDocument.clips.find((candidate) => candidate.id === id);
    if (!clip || clip.rigId !== this.binding.definition.id || !clipTimingIsUsable(clip)) return null;
    const validJointIds = this.binding.joints;
    const hasJoint = (id: string): boolean => {
      const canonical = this.binding.resolveJointId(id);
      return canonical !== undefined && validJointIds.has(canonical);
    };
    const validControlIds = new Set(this.binding.definition.controls.map((control) => control.id));
    const hasUsableTrack = clip.tracks.some((track) => {
      if (!trackHasKeys(track)) return false;
      return track.kind === 'scalar'
        ? validControlIds.has(track.target)
        : hasJoint(track.target);
    });
    const hasUsableDriver = clip.proceduralDrivers.some((driver) => {
      if (driver.enabled === false) return false;
      const targetExists = driver.target.kind === 'scalar'
        ? validControlIds.has(driver.target.target)
        : hasJoint(driver.target.target);
      if (!targetExists || driver.type !== 'custom') return targetExists;
      if (this.proceduralEvaluators instanceof Map) {
        return this.proceduralEvaluators.has(driver.evaluatorId);
      }
      const registry = this.proceduralEvaluators as
        | Readonly<Record<string, unknown>>
        | undefined;
      return registry?.[driver.evaluatorId] !== undefined;
    });
    return hasUsableTrack || hasUsableDriver ? clip : null;
  }

  /** The legacy parent-level crawl shaping remains the safe fallback for a
   * missing, invalid, disabled, or preserved pre-Unity low-pose clip. */
  private clipLowPoseOuterOwnership(clip: AnimationClip | null): number {
    const ownership = clip?.metadata?.outerPoseOwnership;
    return ownership === UNITY_CROUCH_CRAWL_OUTER_POSE_OWNERSHIP ||
      ownership === QUATERNIUS_LOW_POSE_OWNERSHIP ? 1 : 0;
  }

  /** Predict the ownership weight that applyFrame will use later in this same
   * visual step. Mixed Unity/legacy saved suites therefore hand parent shaping
   * across on the exact same smoothstep as their joint-pose crossfade. */
  private authoredLowPoseOuterOwnership(deltaSeconds: number): number {
    if (this.disposed || !this.runtimeEnabled) return 0;
    const requested = this.manualClipId ?? this.player.animationClipHint;
    if (!CROUCH_CRAWL_CLIP_IDS.has(requested)) return 0;
    const requestedClip = this.findPlayableClip(requested);
    const requestedOwnership = this.clipLowPoseOuterOwnership(requestedClip);
    if (!requestedClip) return 0;
    if (
      this.switchOutgoingPose &&
      this.switchBlendDuration > 0 &&
      this.currentClipId === requestedClip.id
    ) {
      const nextElapsed = this.switchBlendElapsed +
        (Number.isFinite(deltaSeconds) ? Math.max(0, deltaSeconds) : 0);
      const weight = smoothstep01(nextElapsed / this.switchBlendDuration);
      return this.switchOutgoingLowPoseOuterOwnership * (1 - weight) +
        requestedOwnership * weight;
    }
    if (
      this.currentClipId &&
      this.currentClipId !== requestedClip.id &&
      CROUCH_CRAWL_CLIP_IDS.has(this.currentClipId)
    ) {
      // applyFrame has not observed this low-pose switch yet. Its first joint
      // blend sample is 100% outgoing, so preserve that clip's ownership too.
      return this.clipLowPoseOuterOwnership(this.findPlayableClip(this.currentClipId));
    }
    return requestedOwnership;
  }

  private motionForClip(
    clip: AnimationClip,
    gameplay: ProceduralMotionContext,
  ): ProceduralMotionContext {
    let actionProgress = gameplay.actionProgress;
    const transient = this.manualClipId === null && this.transient?.clipId === clip.id
      ? this.transient
      : null;
    if (transient) {
      const span = Math.max(clip.range.end - clip.range.start, 1e-9);
      actionProgress = Math.min(
        1,
        Math.max(0, this.playbackSeconds * clip.playbackSpeed / span),
      );
    }
    return createProceduralMotionContext({
      normalizedSpeed: gameplay.normalizedSpeed,
      gaitPhase: gameplay.gaitPhase,
      verticalVelocity: gameplay.verticalVelocity,
      grounded: gameplay.grounded,
      actionProgress,
      inputs: gameplay.inputs,
    });
  }

  /**
   * Walk and Jog share one normalized gait phase, but their authored cycles
   * are different lengths. Ease the Run clock toward Walk's native cadence as
   * Walk gains weight so neither source is time-stretched at its endpoint.
   */
  private locomotionPlaybackScale(
    clip: AnimationClip,
    motion: ProceduralMotionContext,
  ): number {
    if (this.manualClipId === null && clip.metadata?.jakDirect &&
        (clip.id === 'player.jak-run-land' || clip.id === 'player.jak-run-land-weak'))
      return this.playbackSeconds < .05 ? 1 : Math.max(5, motion.normalizedSpeed * TUNING.walkSpeed) / 5;
    if (this.manualClipId === null && clip.id === CROUCH_CLIP_IDS.move) {
      // One complete left/right crawl cycle covers CRAWL_STRIDE_METRES.
      // Integrate distance into the existing clock so analog speed changes
      // never restart a pose; the saved clip speed remains an editable
      // multiplier, as in Studio.
      const metresPerSecond = motion.inputs?.crawlSpeed ?? 0;
      return Math.max(0, metresPerSecond) * (clip.range.end - clip.range.start) / CRAWL_STRIDE_METRES;
    }
    if (this.manualClipId === null && clip.id === ICE_WALK_CLIP_ID)
      return .55 + .55 * motion.normalizedSpeed + .3 * (motion.inputs?.iceEffort ?? 0);
    // The sticky walk is played at the pace at which a planted shoe is carried back under him exactly as fast
    // as he goes forward: it stays where it stuck. (See stickyWalk.ts for how much of the cycle is planted.)
    if (this.manualClipId === null && clip.id === STICKY_WALK_CLIP_ID)
      return MathUtils.clamp((motion.inputs?.stickyPace ?? 0) / (STICKY_WALK_METRES / (STICKY_WALK_PLANTED * STICKY_WALK_DURATION)), .4, 2.4);
    // (a faster coast is a busier one: the corrections come quicker)
    if (this.manualClipId === null && clip.id === ICE_GLIDE_CLIP_ID) return .8 + .5 * motion.normalizedSpeed;
    if (this.manualClipId === null && clip.id === 'player.swim')
      return Math.max(.8, Math.min(1.5, motion.inputs?.swimCadence ?? 1));
    if (this.manualClipId !== null || clip.id !== 'player.run') return 1;
    const variant = clipVariantBlend(clip) ?? {
      clipId: PLAYER_WALK_CLIP_ID,
      source: LOCOMOTION_WALK_BLEND_INPUT,
    };
    const walk = this.findPlayableClip(variant.clipId);
    if (!walk) return 1;
    const weight = Math.min(1, Math.max(0, motion.inputs?.[variant.source] ?? 0));
    if (weight <= 0) return 1;
    const runSpan = Math.max(1e-6, clip.range.end - clip.range.start);
    const walkSpan = Math.max(1e-6, walk.range.end - walk.range.start);
    const nativeWalkScale =
      (walk.playbackSpeed * runSpan) /
      Math.max(1e-6, clip.playbackSpeed * walkSpan);
    return 1 + (nativeWalkScale - 1) * weight;
  }

  private makeTransient(
    kind: RuntimeTransientKind,
    clipId: ClipId,
  ): RuntimeTransient {
    return { kind, clipId };
  }

  private cancelTransient(clearBlend = true): void {
    const cancelledLanding = this.transient?.kind === 'landing';
    this.transient = null;
    if (cancelledLanding) this.resetLandingRunBlend(clearBlend);
    if (clearBlend) this.transitionBlendWeight = null;
    if (clearBlend) {
      this.recoveryIdle = null;
      this.pendingIdleHandoffOffset = null;
      this.recoveryIdleWeight = 0;
      this.recoveryIdleTimelineTime = null;
    }
  }

  private resetLandingRunBlend(clearHandoff = true): void {
    this.landingRunBlendProgress = 0;
    this.landingRunPreviousTime = 0;
    this.landingRunEntryGaitPhase = 0;
    this.landingRunClockOrigin = 0;
    this.landingRunBlendDuration =
      LAND_RUN_BLEND_END_SECONDS - LAND_RUN_BLEND_START_SECONDS;
    this.landingRunClockArmed = false;
    if (clearHandoff) this.pendingRunHandoffOffset = null;
  }

  private oneTraversalFinished(clip: AnimationClip): boolean {
    const authoredSpan = clip.range.end - clip.range.start;
    return clip.playbackSpeed > 0 && this.playbackSeconds * clip.playbackSpeed >= authoredSpan;
  }

  private clearPlayback(clearRequest = true): void {
    this.player.setAuthoredCrawlContactPhase(null);
    this.player.setAuthoredCrawlPalmWeight(0);
    this.crawlPalmWeight = 0;
    this.switchOutgoingCrawlPalmWeight = 0;
    this.currentClipId = null;
    this.stickyMirrored = false;
    this.pendingStickyOffset = 0;
    this.directRecovery = null;
    if (clearRequest) this.requestedClipId = null;
    this.elapsedSeconds = 0;
    this.playbackSeconds = 0;
    this.playbackOffset = 0;
    this.pendingRunHandoffOffset = null;
    this.pendingIdleHandoffOffset = null;
    this.recoveryIdle = null;
    this.recoveryIdleWeight = 0;
    this.recoveryIdleTimelineTime = null;
    this.resetLandingRunBlend();
    this.timelineTime = null;
    this.authoredPlaybackSpeed = null;
    this.poseApplied = false;
    this.compositionOrder = null;
    this.proceduralDriverCount = 0;
    this.motionContext = null;
    this.lastSampledPose = null;
    this.poseBeforeLast = null;
    this.travel = null;
    this.inertia.reset();
    this.restInertia.reset();
    this.palmInertia.reset();
    this.lowCarry = false;
    this.player.setLowPoseCarry(null, this.lowCarrySerial, false);
    this.player.setKeyedSoleFit(false);
    this.player.setKeyedSoleHold(null);
    this.inertiaCut = null;
    this.inertiaSegment = -1;
    this.jakAirSpring.reset();
    this.transitionBlendWeight = null;
    this.switchOutgoingPose = null;
    this.bailOutgoingPose = null;
    this.locomotionOutgoing = null;
    this.switchBlendDuration = 0;
    this.switchBlendElapsed = 0;
    this.switchOutgoingLowPoseOuterOwnership = 0;
    this.crawlContactPhase = null;
    this.crawlContactOwnership = 0;
    this.switchOutgoingCrawlContactPhase = null;
    this.switchOutgoingCrawlContactOwnership = 0;
    this.restartPending = false;
  }
}

export function createCharacterAnimationRuntime(
  player: Player,
  document: AnimationSuiteDocument,
  options?: CharacterAnimationRuntimeOptions,
): CharacterAnimationRuntime {
  return new CharacterAnimationRuntime(player, document, options);
}

/** The gameplay-owned routes, useful for diagnostics and completeness tests. */
export const PLAYER_STATE_CLIP_IDS: readonly PlayerAnimationClipHint[] = [
  ROLL_LANDING_CLIP_ID,
  JUMP_CHARGE_CLIP_ID,
  ICE_WALK_CLIP_ID,
  ICE_GLIDE_CLIP_ID,
  STICKY_WALK_CLIP_ID,
  SLOPE_SLIDE_CLIP_ID,
  'player.swim',
  'player.swim-idle',
  'player.idle',
  'player.run',
  'player.jump',
  'player.double-jump',
  'player.slide-jump',
  'player.fall',
  'player.crouch',
  'player.crawl',
  'player.slide',
  'player.skate',
  'player.grind',
  'player.grab',
  'player.hang',
  'player.climb',
  'player.rope',
  'player.rope-climb',
  'player.rope-release',
  'player.slam',
  'player.bail',
  'player.death',
  'player.spin',
  ...Object.values(LAUNCH_CLIPS),
  // (new routes go on the end: positions in this list are leaned on by saved diagnostics and tests)
  ...Object.values(VERT_RUN_CLIP_IDS),
  RAIL_VAULT_CLIP_ID,
  BOX_CLAMBER_CLIP_ID,
  BOARD_CLAMBER_CLIP_ID,
  BOARD_LEDGE_GRAB_CLIP_ID,
  PIT_FALL_CLIP_ID,
];
