import * as THREE from 'three';
import type {Player} from '../player';
import type {PlayerAnimationOverlayContext} from '../animation/bridge';
import {characterElasticityAmplitudes,ELASTIC_LENGTH_CONTROLS} from '../animation/elasticity';
import {skateShoeLift} from '../skateAnimation';
import {solveTwoBoneIk} from '../animation/ik';
import {closeLoop} from '../animation/loopSeam';
import {PIT_FALL_CLIP_ID, PIT_FALL_ENTRY_SECONDS} from '../animation/pitFall';
import {skateboardSettings} from '../skateboard/settings';
import {evaluateSkateboardHalfWidth,evaluateSkateboardSurfaceHeight} from '../skateboard/model';
import {SkateRetargeter, clipDuration, relativeRotation, type MotionData, type SourceClip, type Transform} from './retarget';
import {BoardScribbleSequence, MOUNT_CLEAR_DURATION, SCRIBBLE_DURATION, type BoardScribbleEffect} from './boardScribble';
import {CONST,TUNING} from '../tuning';
import {groundSpeedLimit} from '../softGround';
import {groundBoard,boardGroundClearance} from './boardGrounding';
import {fitAirFeet, poseSkateAir, skateAirMotion} from './airMotion';
import {flatTransferLengths, poseFlatTransfer, type FlatTransferPose} from '../flatTransferMotion';
import {DEFAULT_SKATE_STANCE} from '../skateMount';
import {legacySkateMotionReplay} from '../boardRulesPolicy';
import {stepFacingYaw} from '../runFacing';
import {DownhillPose} from '../downhill/pose';

type Pose = {p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3}[];
type FootContact = {side:'Left'|'Right';p:THREE.Vector3;q:THREE.Quaternion};
/** A trick's hand-over: how far it has come for the share of its seconds gone, the controller's root as
 * the last step had it, whether the deck is eased with him, and where his feet stood on the deck he is leaving. */
type TrickHandover = {
  arrived: (share: number) => number; root: THREE.Quaternion; deck: boolean; feet: FootContact[] | null;
  mountHeading?: number;
};
type Phase = 'foot' | 'mount' | 'ride' | 'push-enter' | 'push' | 'push-recover' | 'charge' | 'air' | 'land' | 'dismount';
const smooth = (x: number) => {x = THREE.MathUtils.clamp(x, 0, 1); return x*x*(3-2*x);};
const WALLPLANT_OWNER = 'wallplant / release';
const DROP_IN_OWNER = 'drop-in / release';
const RAIL_VAULT_OWNER = 'rail clamber / release';
const BOARD_LEDGE_OWNER = 'ledge clamber / release';
const LADDER_BOARD_OWNER = 'ladder / release';
const TRANSITION_OWNER = 'vert / transition';
const SKETCHY_OWNER = 'sketchy landing';
// (Player's own state: any state but riding and the air is its owner by name)
const GRIND_OWNER = 'grind';
const LIP_OWNER = 'lip stall / release';
const EJECT_OWNER = 'abandon ship';
const MANUAL_OWNER = 'manual / release';
const BALANCE_OWNER = 'surface balance';
const KITE_CATCH_OWNER = 'kite catch';
/** Native poses that come on by degrees out of plain riding, and the seconds the
 * library pose takes to give way to each: a wallplant's reach, the set-up for
 * a drop-in (the knees bending and the tail going down as he comes up to a
 * coping), and a transition, whose curve comes up under a rolling board by
 * degrees (cut, his pelvis was put 0.43 m from where it had been over the deck
 * in the step he rolled onto the foot of one). Any other native owner is a
 * cut, as it always was. */
// (a clamber over a bar is begun from the ride: the library pose is carried into its tuck, and is not cut to)
// (so is going up a ledge with the board: the clamber onto its top, and the catch of its lip out of an ollie)
// (a spun air is the library's own now, so the wobble of a landing just off its line is come to out of it)
// (and so is the rail it comes down on: cut, a plain ollie's catch turned his head 52 degrees and put a hand 1.27 m from where it had been, in the one step)
const HANDOVER_SECONDS: Readonly<Record<string, number>> = {
  [PIT_FALL_CLIP_ID]: PIT_FALL_ENTRY_SECONDS, // carry the ollie into the downward glance
  [EJECT_OWNER]: .16, finished: .14, [WALLPLANT_OWNER]: .08, [DROP_IN_OWNER]: .2,
  [RAIL_VAULT_OWNER]: .07, [BOARD_LEDGE_OWNER]: .07, [TRANSITION_OWNER]: .2, [SKETCHY_OWNER]: .1, [GRIND_OWNER]: .1,
  [KITE_CATCH_OWNER]: .13,
};
const SPIN_OWNER = 'spin';
const DECK_TRICK_OWNER = 'deck trick';
const GRAB_OWNER = 'grab / release';
const WALLRIDE_OWNER = 'wallride / release';
const CRATE_OWNER = 'crate ';
/** A trick begun in a board air: the seconds his body takes to come to the
 * controller's pose for it out of the library's air, and how far it has come
 * for the share of them gone. Cut, as it was, the first step of a grab turned
 * his head 53 degrees and put it 0.64 m from where it had been, and of a flip
 * 58 degrees and 0.69 m: through an ollie the controller's own rider is
 * stretched up off the deck, half a metre and more above the library's.
 *
 * A flip's lean is thrown in three steps and taken back, and with the stick
 * held his head goes on turning away from where the library had it. So its
 * body is eased in and out over a quarter of a second, most of the flip; its
 * deck is never eased (see blendTrick).
 *
 * The grab must reach the controller's exact pose at hand contact. Start
 * gently out of the ollie, then take up most of the difference before the
 * controller's final waist fold. A linear finish doubles up that last turn. */
const FLIP_HANDOVER = {seconds: .25, arrived: smooth};
// Follow the deck's full roll onto a wall. A handover that starts during
// the peel away needs only the shorter release below.
const WALLRIDE_CATCH = {seconds: .20, arrived: smooth};
const TRICK_HANDOVER: Readonly<Record<string, {seconds: number; arrived: (share: number) => number}>> = {
  [SPIN_OWNER]: FLIP_HANDOVER, [DECK_TRICK_OWNER]: FLIP_HANDOVER,
  [WALLRIDE_OWNER]: {seconds: .15, arrived: smooth},
  [GRAB_OWNER]: {seconds: CONST.grabTransition, arrived: share => 1-(1-share**1.3)**1.5}};
const rideNames = {Relaxed:'R_IDLE_RIDE_N_0_CYC', Loose:'R_IDLE_RIDE_LOOSE_0_CYC', Aggressive:'R_IDLE_RIDE_AGGR_0_CYC'};

// Prepare only the repeating ride/charge clips. The source is shared with
// other riders and the editor. One-shot tricks and impact keys stay intact.
function ridingLoop(clip:SourceClip):SourceClip {
  const frames=clip.frames.slice();
  closeLoop(frames.length-1,3,i=>frames[i],(i,v)=>{frames[i]=v;},(a,b,t)=>a.map((v,i):Transform=>{
    const w=b[i],q=new THREE.Quaternion().fromArray(v,3).normalize()
      .slerp(new THREE.Quaternion().fromArray(w,3).normalize(),t).normalize();
    return [THREE.MathUtils.lerp(v[0],w[0],t),THREE.MathUtils.lerp(v[1],w[1],t),
      THREE.MathUtils.lerp(v[2],w[2],t),q.x,q.y,q.z,q.w];
  }));
  return {...clip,frames};
}

const LAND_BLEND_SECONDS=.115;
/** Riding is never a held pose. The source's own ride loops barely move, and
 * its charge was one frame held still, so the rider stands on a few springs:
 * how far down he is, which way he leans, and what the road last did to him.
 *
 * Down is the ollie crouch, which bounces by itself, folded on toward the low
 * point of the hard landing as the charge fills. A press dips him, the charge
 * takes him down on a spring that goes a little past and comes back, and at
 * full charge he keeps pumping on it. A kick from the road (a kerb, the foot
 * of a ramp) goes into the same spring. Steering leans him through the
 * source's own leaned stances, with a spring that swings a little wide, and
 * presses him down into the turn. With nothing asked of him he still shifts
 * his weight and drifts between two stances. */
const RIDE_LIFE = {
  /** Springs: [rate (1/s), damping ratio]. Under 1 swings past and settles. */
  crouch: [15, .46], lean: [7, .66], bump: [17, .36],
  /** How far the charge takes him down: on the press, and when it is full. */
  press: .36, full: 1,
  /** Share of the way to the low pose that `down = 1` is, leaving room to swing past it. */
  depth: .92,
  /** Share of the hard landing's low point in the low pose: at a dip, and at full charge. */
  fold: [.25, .78], foldFrame: 14,
  /** The pump at full charge: two beats that do not line up. [depth, radians per second, phase] */
  pump: [[.065, 10.4, 0], [.04, 6.3, 1.3]],
  /** How fast (1/s) he comes round to a change in the lie of the road. */
  road: 9,
  /** A kick's change of vertical speed (m/s) to spring speed, the seconds it is taken up over, and how far it may take him down or up. */
  kick: 3.6, kickSeconds: .045, bumpRange: [-.3, .55],
  /** At full charge his arms swing with the pump: the source's crouched pump, back and forth between two of its frames. [share, frame, frames, radians per second] */
  arms: [.34, 17, 13, 5.2],
  /** The lean a carve asks for per radian of the controller's own lean, how much of the source's leaned stance it is,
   * gentle turn press, and deeper crouch mixed into hard turns (like Shopify's skater). */
  carve: 1 / .28, tilt: .46, lowTilt: .7, press_into_turn: .18, hard_turn_crouch: .40,
  /** With nothing asked of him: he shifts his weight ([lean, radians per second, phase]), gives at the knees
   * ([depth, radians per second]), lets his arms ride ([share, frame, frames, radians per second] of the
   * source's standing pump) and drifts toward the looser stance and back ([share, radians per second]). */
  sway: [[.4, 1.3, 0], [.24, 2.9, 2.1]], breath: [.085, 6.6], loose: [.42, 24, 12, 3.3], drift: [.3, .37],
} as const;
const ordinaryMotionHints = new Set(['player.idle','player.run','player.skate','player.jump-charge',
  'player.jump','player.fall','player.double-jump']);
// Zero-based 60 Hz source cues, checked against Bone Man's retargeted soles.
// Keep the deck visible until both feet clear. Very short pickups need a small
// ink tail after the catch so the burst survives real-time rendering.
const dismountInkFrames: Readonly<Record<string, {feetClear: number; catch: number}>> = {
  BR_DISMOUNT_LO_INTO_STAND_0: {feetClear: 24, catch: 26},
  BR_DISMOUNT_LO_INTO_RUN_FWD: {feetClear: 24, catch: 56},
};
// Enter after the source releases its carried board. The remaining footage is
// the actual step/hop onto the deck, followed by its compression and recovery.
// Starting at frame zero revealed a waist-high carried prop inside the ink.
const mountStarts: Readonly<Record<string, number>> = {
  BR_RUN_FWD_50_INTO_MOUNT: 11,
  BR_WALK_FWD_25_INTO_MOUNT: 18,
  BR_STAND_0_INTO_MOUNT: 28,
};
const mountUpperBody = /^(torsoRoot|spine|chest|neck|head|clavicle|shoulder|elbow|wrist)/;
const UP = new THREE.Vector3(0, 1, 0);
const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI);
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const yawOf = (q: THREE.Quaternion) => {const forward=new THREE.Vector3(0,0,1).applyQuaternion(q);return Math.atan2(forward.x,forward.z);};
const worldTurn = (node: THREE.Object3D | null) => relativeRotation(node);

/** Shared source-motion presentation. It observes native gameplay; it never
 * writes position, speed, grounded, input, charge, or a controller state. */
export class PlayableSkateMotion {
  enabled = true;
  private useScribbles = true;
  readonly boardScribble = new BoardScribbleSequence();
  private dismountInkStarted = false;
  private boardAlpha = 1;
  private baselineBoardVisible = false;
  private baselineBoardAlpha = 1;
  style: keyof typeof rideNames = 'Relaxed';
  phase: Phase = 'foot';
  time = 0;
  sourceName = '';
  readonly visits = new Map<string, number>();
  private readonly regularRetarget: SkateRetargeter;
  private readonly fakieRetarget: SkateRetargeter;
  private sourceStance: 1 | -1 = DEFAULT_SKATE_STANCE;
  private dismountRunBlend = 0;
  get retarget(): SkateRetargeter {return this.sourceStance===DEFAULT_SKATE_STANCE?this.regularRetarget:this.fakieRetarget;}
  private readonly nodes: THREE.Object3D[];
  private readonly upperBodyNodes: ReadonlySet<THREE.Object3D>;
  private lastPose: Pose | null = null;
  private previousPose: Pose | null = null;
  // Pure pre-groundPose poses for transitions that stay under park contacts
  // (avoids applying additive park lean/crouch twice across ride -> push-enter).
  private lastBasePose: Pose | null = null;
  private previousBasePose: Pose | null = null;
  private fromPose: Pose | null = null;
  private fromPreviousPose: Pose | null = null;
  private previousDt = 1/60;
  private transitionDt = 1/60;
  private transitionAge = 0;
  private transitionDecay = .045;
  private transitionDuration = .18;
  private secondPopAt: number | null = null;
  private vertExit = false;
  private flatFeet: FootContact[] | null = null;
  private popYaw: number | null = null;
  private fade = 1;
  // The heading the last pose was written under, while it was the library's.
  private poseYaw: number | null = null;
  // How far a spun air has him across to his other stance (0 his own, 1 the other).
  private across = 0;
  private readonly carried: readonly (readonly [number, number])[];
  // The root and what it holds: the joints a turned root is written into.
  private readonly rerooted: readonly THREE.Object3D[];
  private wasMounted = false;
  private wasGrounded = true;
  private mountCharge = false;
  private pushFast = false;
  private speedRecoveryPush = false;
  private resetVersion = -1;
  private previousFootSpeed = 0;
  private mountPreparation = 0;
  private preparedMount = '';
  private mountStart = 0;
  private clearingDeck = false;
  private chargeFromMount = false;
  private idleClock = 0;
  // What keeps a rider moving: its clock, three springs (value, speed), and the road under him last frame.
  private readonly life = {clock: 0, down: 0, downSpeed: 0, lean: 0, leanSpeed: 0, bump: 0, bumpSpeed: 0, height: Number.NaN, climb: 0, held: 0, kicked: 0, pumping: 0};
  private clip: SourceClip | null = null;
  // The lie of the road as the rider has caught up with it.
  private readonly road = new THREE.Quaternion();
  private roadKnown = false;
  private readonly groundNormal = new THREE.Vector3();
  private readonly clips: Map<string, SourceClip>;
  private readonly rider: THREE.Object3D;
  private readonly body: THREE.Object3D;
  private readonly bodyScale: THREE.Vector3;
  private readonly boardScale: THREE.Vector3;
  private readonly boardMount: THREE.Object3D;
  private readonly boardSupport = new THREE.Plane();
  private readonly boardLift = new THREE.Vector3();
  private boardGroundLift = 0;
  private nativeOwner: string | null = null;
  // A wallplant is reached for on the way in, so the library pose is carried
  // into it over a few frames where every other native action takes over at once.
  private handover: Pose | null = null;
  private handoverAge = 0;
  private handoverSeconds = .08;
  private grindFrame: THREE.Quaternion | null = null;
  // (set as well while that hand-over is a trick's)
  private trickHandover: TrickHandover | null = null;
  private iceBlend = 0;
  private iceFootError = 0;
  private standDismountActive = false;
  private stop: (() => void) | null = null;
  private stopRestart: (() => void) | null = null;
  /** Park-specific contacts run on the final posed rig, before interpolation captures it. */
  groundPose?: (dt:number, riding:boolean, phase:Phase, chargeWeight?:number) => void;
  /** Optional park-specific signed carve lean (-1..1, + = left turn, - = right turn)
   * so riding carve/crouch springs follow speed-weighted park carving instead of raw stick. */
  groundCarve?: () => number;
  /** Park-specific on-board Wallkick overlay running in air right after PlayableSkateMotion. */
  wallPlantPose?: (dt:number) => void;
  /** While true, groundPose owns the full-body park stop/stand/step-on/brake clip,
   * so PlayableSkateMotion stays cleanly in Ride Idle underneath instead of starting
   * a conflicting push-enter cycle on top of Jump on Board or Slow Stop. */
  holdRidePose?: () => boolean;
  private footworkBlend = 0;
  /** True while park stop/step-on footwork owns the push and rest stance. */
  groundPoseOwnsPush?: () => boolean;
  /** Optional grounded Stand Idle -> put-away handler so stopped dismounts flow out of Stand Idle
   * without disturbing Stand Idle itself or Jump on Board. */
  standDismount?: {
    canBegin(): boolean;
    begin(): boolean;
    cancel(): void;
    step(dt: number): {active: boolean; boardVisible: boolean; boardAlpha: number; triggerInk: boolean};
  };
  // These observations are private in the full game and intentionally exposed
  // only to this opt-in local study, as in jump-browser-review.ts.
  private readonly p: any;
  private readonly lengthTips: {control:string; node:THREE.Object3D; axis:THREE.Vector3; rest:number}[] = [];
  private readonly boardMaterials: {material: THREE.Material; opacity: number; transparent: boolean; depthWrite: boolean}[] = [];
  private readonly clonedBoardMeshes = new WeakSet<THREE.Mesh>();

  constructor(player: Player, data: MotionData, private readonly options: {continuousTransitions?: boolean} = {}) {
    this.p = player;
    const rig = player.enterAnimationPreview();
    for (const policy of rig.deformations) {
      const axis = new THREE.Vector3().fromArray(policy.lengthAxis).normalize();
      for (const id of policy.downstreamJointIds) {
        const joint = rig.jointsById.get(id)!;
        const rest = new THREE.Vector3().fromArray(joint.rest.position).dot(axis);
        if (Math.abs(rest) > 1e-6) this.lengthTips.push({control:policy.controlId,node:joint.node,axis,rest});
      }
    }
    player.applyAnimationDeformations({});
    player.syncCharacterAppearance({upperArmRestAngleWeight:0});
    const leg = rig.jointsById.get('kneeLeft')!.node.position.length() + rig.jointsById.get('ankleLeft')!.node.position.length();
    // The library leads with the opposite foot to Bone Man's regular (-1)
    // stance. Mirror the source, including prop/hand contacts,
    // so ice, fakie and native tricks keep the same anatomical lead foot.
    this.regularRetarget = new SkateRetargeter(rig, data, leg, {mirror:true,preserveFingers:true});
    this.fakieRetarget = new SkateRetargeter(rig, data, leg, {preserveFingers:true});
    this.body = rig.root;
    this.bodyScale = this.body.scale.clone();
    this.boardScale = this.retarget.board.scale.clone();
    this.boardMount = this.retarget.board.parent!;
    this.rider = rig.root.getObjectByName('procedural-rider')!;
    this.nodes = [...new Set([this.body, this.rider, this.boardMount, ...rig.joints.map(j => j.node), this.retarget.board])];
    this.upperBodyNodes=new Set(rig.joints.filter(j=>mountUpperBody.test(j.id)).map(j=>j.node));
    // What the root holds, each through one fixed parent: his hips and the deck.
    const held=[[this.rider,rig.jointsById.get('hips')!.node],[this.boardMount,this.retarget.board]] as const;
    this.carried=held.every(([parent,child])=>parent.parent===this.body&&child.parent===parent)
      ?held.map(([parent,child])=>[this.nodes.indexOf(parent),this.nodes.indexOf(child)] as const):[];
    this.rerooted=[this.body,...this.carried.map(([,child])=>this.nodes[child])];
    this.clips = new Map(data.clips.map(c => [c.name, /^R_(IDLE_|ANTIC_OLLIE_)/.test(c.name)?ridingLoop(c):c]));
    // The kick is split at ground contact. CYC1 drives the foot back and
    // CYC2 recovers it. Repeating only the latter skipped up to 88 degrees
    // of arm swing and the entire leg drive on every push.
    for(const speed of ['LSP','HSP']){
      const name=`R_PUSH${speed}_HSTR_N_0_CYC`;
      const drive=this.clips.get(name+'1'),returning=this.clips.get(name+'2');
      if(drive && returning)this.clips.set(drive.name,{...drive,frames:[...drive.frames,...returning.frames.slice(1)]});
    }
    this.opacity(1);
    player.exitAnimationPreview();
    this.setActive(true);
  }

  /** A/B/C/D switches remove the overlay entirely. Rejoining on a moving board
   * blends into riding without inventing a mount, pickup, or ink event. */
  setActive(active: boolean): void {
    if (active === Boolean(this.stop)) return;
    if (!active) {
      this.stop?.(); this.stop=null; this.reset();
      this.p.roadPose=null;
      this.stopRestart?.(); this.stopRestart=null;
      // The bridge restore boundary also contains the foot animation document.
      // Resolve that still-running document at dt=0 for a paused A/B switch.
      if(this.p.rawInput)this.p.syncVisual(this.p.rawInput,0);
      this.p.collapseRenderInterpolation();return;
    }
    this.reset();
    this.resetVersion=this.p.animationResetVersion;
    // Where a take starts its clocks start over too, so a replay draws what its take drew (Player.onPresentationRestart).
    this.stopRestart=this.p.onPresentationRestart(()=>this.restartForTake());
    this.wasMounted=Boolean(this.p.freeSkate||!this.p.grounded&&this.p.airFromSkate);
    this.wasGrounded=this.p.grounded;
    // Joining D while already on ice should preserve the current native pose.
    if(this.nativePoseOwner==='ice balance'&&this.p.groundHit?.slippy)this.iceBlend=1;
    this.stop = this.p.setFinalPoseOverlay((context: PlayerAnimationOverlayContext) => {
      const previousPhase = this.phase;
      const previousPose = this.lastPose;
      const previousBasePose = this.lastBasePose;
      this.update(context);
      this.lastBasePose = this.lastPose;
      const roadPose = this.stepRoadPose(context, this.lastPose !== previousPose);
      const groundActive = this.enabled && this.nativeOwner === null &&
        this.p.freeSkate && this.p.grounded && this.phase !== 'dismount';
      const groundFrame=groundActive&&this.lastPose&&this.lastPose!==previousPose;
      if (this.groundPose) {
        if (groundFrame) {
          const synced = this.capture();
          // Step-on already folds toward the loaded ride. Bring in the
          // additional park crouch with the contacts and carry the release
          // out on the same beat as the arms when cancelling on the ground.
          const load=this.p.chargePose??0;
          const charge=this.phase==='charge'&&this.chargeFromMount
            ? load*smooth(this.time/.13)
            : this.phase==='ride'?Math.max(load,this.life.pumping):undefined;
          this.groundPose(context.deltaSeconds, true, this.phase, charge);
          // Keep lastBasePose clean for in-park transitions while folding park
          // contact edits (board, hips, leg IK) into a separate lastPose used
          // when leaving park footwork (put-away, ollie, native handover).
          this.lastPose = this.withEdits(this.lastPose!, synced);
        } else {
          this.groundPose(context.deltaSeconds, false, this.phase);
        }
      }
      // Apply to the final displayed shoes with or without park footwork.
      // Keep transition poses for air, tricks and handoffs independent of
      // the small pavement correction on the last rolling frame.
      if(groundFrame&&(this.phase==='ride'||this.phase==='charge')&&!this.iceBlend)this.fitEquipmentSoles();
      if (roadPose) {
        const before = this.capture();
        roadPose.draw(this.p, this.p.handMeasure);
        this.p.characterProportionLayer.refreshHeadPlacement();
        if (this.lastPose !== previousPose) this.lastPose = this.withEdits(this.lastPose!, before);
      }
      if (this.enabled && this.nativeOwner === null && this.p.freeSkate && !this.p.grounded) {
        this.wallPlantPose?.(context.deltaSeconds);
      } else {
        this.wallPlantPose?.(-1);
      }
      if (this.standDismountActive && this.standDismount) {
        const step = this.standDismount.step(context.deltaSeconds);
        this.retarget.board.visible = step.boardVisible;
        this.opacity(step.boardAlpha);
        if (step.triggerInk && !this.dismountInkStarted) {
          this.boardScribble.start(false, .22, 3);
          this.dismountInkStarted = true;
        }
        if (!step.active) {
          this.standDismountActive = false;
          this.phase = 'foot';
          this.sourceName = '';
          this.retarget.board.visible = false;
          this.opacity(1);
        }
      }
      if(context.deltaSeconds>1e-6){
        this.previousPose=this.lastPose?previousPose:null;
        this.previousBasePose=this.lastBasePose?previousBasePose:null;
        this.previousDt=context.deltaSeconds;
      }
      this.baselineBoardVisible = this.retarget.board.visible;
      this.baselineBoardAlpha = this.boardAlpha;
      this.updateScribble(context.deltaSeconds, previousPhase);
      this.applyBoardPresentation();
    });
  }

  get active(): boolean {return Boolean(this.stop);}
  prepareRender(camera: THREE.Camera, effect: BoardScribbleEffect): void {
    if(!this.active||!this.p.group.visible||this.p.playerAnimationBridge.previewActive){
      effect.sprite.visible=false;return;
    }
    this.constrainRenderPose();
    effect.update(camera,this.p.grounded&&this.p.groundHit
      ?this.boardSupport.setFromNormalAndCoplanarPoint(this.p.groundHit.normal,this.p.pos):undefined);
    effect.sprite.updateMatrixWorld(true);
  }
  get mountProgress(): number {
    return this.phase==='mount'&&this.clip?THREE.MathUtils.clamp(this.time/(clipDuration(this.clip)-this.mountStart),0,1):0;
  }

  /** The imported library covers ordinary mounts, riding, ollies and pickups.
   * Native actions, contacts and their finite releases keep the complete pose
   * already solved by Player. Input/score alone is not enough: replacing that
   * final pose also erased spins and a releasing grab's hand. */
  private get nativePoseOwner(): string | null {
    const p=this.p;
    if(p.carryingPaddleboard)return 'paddleboard';
    // Player takes the final riding pose and the deck together on a
    // ladder. A second blend here would turn the rider twice on a catch.
    if(p.ladderBoardOwnsRide)return LADDER_BOARD_OWNER;
    if(p.state==='dead' && p.animationClipHint===PIT_FALL_CLIP_ID)return PIT_FALL_CLIP_ID;
    // (over the line of a hill road he is still riding: he slides to a stop)
    if(!['ride','air'].includes(p.state)&&!(p.state==='finished'&&p.downhill?.over&&p.freeSkate))return p.state;
    // The last rebound plays over the first free strides. Once control
    // returns, let those strides prepare and commit a real board mount.
    if(p.isBailing||p.bailing||p.ragActive||p.ragBlend>.001||
        p.bailRiseAge>=0&&legacySkateMotionReplay())return 'bail recovery';
    if(p.boardAbandonActive||p.animationClipHint==='player.roll-land')return EJECT_OWNER;
    // (a ledge he is going up with the board has all of him, whatever he was in the middle of as it took him: a grab
    // he was letting go of is not still his pose's owner)
    if(p.boardLedgeOwnsRide)return BOARD_LEDGE_OWNER;
    if(p.spinning && !p.deckSpinLanding)return SPIN_OWNER;
    if(p.flipT>0||p.specialFlip)return DECK_TRICK_OWNER;
    if(p.grabPhase!=='none'||p.grabPose>.001||p.specialGrab)return GRAB_OWNER;
    // (a rig whose hips and deck cannot be carried round has no way across to its other stance: its spun air is the controller's, as it was)
    if(!this.carried.length&&!p.grounded&&Math.abs(p.grabSpinAngle)>.0001)return 'air spin';
    // Stall balance shares the manual pitch channel. Neither that lean
    // nor the Axle Stall's residual yaw should delay the airborne blend.
    const lipAir=p.freeSkate&&p.state==='air'&&p.lipCoolT>0;
    if(p.manualing||p.lipStallT<=0&&!lipAir&&Math.abs(p.manualPitch)>.001)return MANUAL_OWNER;
    if(p.revertPoseT>0)return 'revert';
    if(p.wallriding||p.wallridePose>.001)return WALLRIDE_OWNER;
    if(p.wallPlantOwnsRide)return WALLPLANT_OWNER;
    if(p.dropInOwnsRide)return DROP_IN_OWNER;
    if(p.railVaultOwnsRide)return RAIL_VAULT_OWNER;
    if(p.lipStallT>0||!lipAir&&Math.abs(p.lipYawPose)>.001)return LIP_OWNER;
    if(p.vertAir||p.pipeHang||p.freeSkate&&p.grounded&&p.onTransition)return TRANSITION_OWNER;
    const crate = this.retarget.board.userData.cratePose;
    if (p.freeSkate && crate) return CRATE_OWNER + crate.kind;
    if(p.kiteCatching)return KITE_CATCH_OWNER;
    if(p.nativeAirPresentation||p.launchPresentation)return 'special launch';
    if(p.kiteTowing||p.kiteReleased||p.kiteBonusDocked)return 'kite';
    // A previous on-foot action can still be fading out when the mount
    // commits. Let the step-on blend from those last few frames. A live
    // action (including taking a wall or a rail) keeps its own contacts.
    const steppingOn = !legacySkateMotionReplay() && p.grounded && p.skateMountT>=0 && p.freeSkate;
    if(p.sliding||p.crawling||!steppingOn&&(p.slidePose>.001||p.crawlPose>.001))return 'slide / crouch';
    if(p.slamActive||p.slamFlatT>0||p.slamSquash>0||p.starTimer>0||p.starPose>.001)return 'slam / split jump';
    if(p.slipping||p.teetering||!steppingOn&&p.teeterPose>.001)return BALANCE_OWNER;
    if(p.sketchyT>0)return SKETCHY_OWNER;
    if(p.competitionFinishT>=0||p.resultsPose||p.worldMapBaseScale!=null)return 'course presentation';
    if(!ordinaryMotionHints.has(p.animationClipHint))return p.animationClipHint;
    if(this.retarget.board.userData.iceSkateMotion)return 'ice balance';
    return null;
  }

  /** Interpolating two clear, differently tilted decks can put a tip below
   * ground between fixed ticks. Re-solve only the displayed prop/contacts;
   * Player.restoreRenderPose restores the authoritative fixed pose afterward. */
  constrainRenderPose(): void {
    if(!this.active||!this.p.grounded||this.standDismountActive)return;
    // Interpolated knees shorten the contact a little on the rebound.
    if(this.phase==='land' && this.flatFeet && this.retarget.board.visible){
      this.retarget.board.updateWorldMatrix(true,false);
      fitAirFeet(this.retarget,1,0,true);
    }
    // The tail pivots past the stepping shoe on the way to a stand.
    if(this.phase==='ride'&&this.footworkBlend>0&&!this.p.parkBoardStanding&&
      !this.nativeOwner&&!this.iceBlend&&this.p.freeSkate&&this.retarget.board.visible)this.fitEquipmentSoles(true);
    if(this.phase!=='mount'&&this.phase!=='dismount')return;
    this.boardSupport.setFromNormalAndCoplanarPoint(this.p.groundHit?.normal??new THREE.Vector3(0,1,0),this.p.pos);
    if(boardGroundClearance(this.retarget.board,this.boardSupport)<.002)this.fitEquipmentGround();
    // A planted heel can intersect the arriving deck between two clear
    // poses. Only lift that foot, never run the step-on or ink clock twice.
    if(this.phase==='mount'&&this.retarget.board.visible)this.fitEquipmentSoles(true);
  }

  get scribbles(): boolean {return this.useScribbles;}
  set scribbles(value: boolean) {
    this.useScribbles = value;
    this.boardScribble.enabled = value && this.enabled && this.active;
    // A/B also works while paused. It changes only the prop presentation;
    // the source clock, pose and controller never advance or restart.
    if(this.active)this.applyBoardPresentation();
  }

  private updateScribble(dt: number, previous: Phase): void {
    const p=this.p,ink=this.boardScribble;
    ink.enabled=this.scribbles&&this.enabled;
    const interrupted=!this.enabled||this.nativeOwner!==null;
    if(interrupted){ink.cancel();this.dismountInkStarted=false;return;}
    if(this.phase!==previous){
      this.dismountInkStarted=false;
      if(this.phase==='mount'){
        if(p.steppingOntoPaddleboard){ink.cancel();return;}
        const prepared=ink.preparing;
        ink.start(true,prepared?MOUNT_CLEAR_DURATION:SCRIBBLE_DURATION,prepared?0:8);
        return;
      }
      if(!ink.preparing)ink.cancel();
    }
    const holding=this.phase==='foot'&&this.preparingMount;
    if(holding){ink.prepare(dt,TUNING.skateHoldTime);return;}
    if(ink.preparing){
      // Cancelling a pending mount winds its existing ink back at the last
      // ground attachment, even if release also launches the native foot jump.
      ink.unwind();ink.step(dt);return;
    }
    if(!p.grounded){ink.cancel();this.dismountInkStarted=false;return;}
    ink.step(dt);
    if(this.phase==='dismount'&&!this.dismountInkStarted&&this.clip){
      const cue=dismountInkFrames[this.sourceName],start=cue.feetClear/this.clip.fps;
      const duration=Math.max(.2,(cue.catch-cue.feetClear)/this.clip.fps);
      if(this.time+1e-7>=start){
        // Standing grows for two ticks and switches at its hand catch. Running
        // has a longer pickup: eight ticks in, one full drawing, then out.
        ink.start(false,duration,this.sourceName==='BR_DISMOUNT_LO_INTO_STAND_0'?2:8);
        ink.step(Math.max(0,this.time-start));this.dismountInkStarted=true;
      }
    }
  }

  private applyBoardPresentation(): void {
    this.opacity(this.baselineBoardAlpha);
    this.retarget.board.visible = this.baselineBoardVisible;
    const ink = this.boardScribble;
    // Keep the vanished prop gone through the remaining carry/settle. Restoring
    // baseline visibility when the shorter burst ends would make it reappear.
    if (this.scribbles && this.enabled && this.phase === 'dismount' && this.dismountInkStarted) {
      this.opacity(1); this.retarget.board.visible = ink.active && ink.boardVisible; return;
    }
    if (!ink.active) return;
    if (ink.preparing) {this.retarget.board.visible=false;return;}
    if (this.phase === 'mount' && ink.targetVisible) {
      this.opacity(1); this.retarget.board.visible = ink.boardVisible && !this.clearingDeck;
    }
  }

  dispose(): void {this.setActive(false);}
  private restartForTake(): void {
    this.reset(true);
    this.previousDt=this.transitionDt=1/60;
    this.handoverAge=0;this.handoverSeconds=.08;
    this.pushFast=false;
  }
  reset(rewindClocks = false): void {
    if (rewindClocks) this.idleClock = this.life.clock = 0;
    this.boardScribble.reset();
    this.nativeOwner=null;
    this.p.roadPose?.reset();
    this.grindFrame=null;
    this.iceBlend=this.iceFootError=0;
    this.boardGroundLift=0;
    this.dismountInkStarted = this.baselineBoardVisible = false;
    this.baselineBoardAlpha = 1;
    this.phase = 'foot'; this.time = 0; this.clip = null;
    this.sourceName='';this.previousFootSpeed=0;this.visits.clear();
    this.mountPreparation=this.mountStart=0;this.preparedMount='';
    this.clearingDeck=this.chargeFromMount=false;
    this.mountCharge=this.speedRecoveryPush=false;
    this.sourceStance=DEFAULT_SKATE_STANCE;
    this.footworkBlend=0;
    this.dismountRunBlend=0;
    Object.assign(this.life,{down:0,downSpeed:0,lean:0,leanSpeed:0,bump:0,bumpSpeed:0,height:Number.NaN,climb:0,held:0,kicked:0,pumping:0});
    this.roadKnown=false;
    this.lastPose = this.previousPose = this.lastBasePose = this.previousBasePose = this.fromPose = this.fromPreviousPose = this.handover = this.trickHandover = null; this.fade = 1;
    this.poseYaw=this.popYaw=this.secondPopAt=null;this.across=0;
    this.vertExit=false;
    this.flatFeet=null;
    this.transitionAge=0;
    this.wasMounted = false; this.wasGrounded = true; this.standDismountActive = false; this.standDismount?.cancel(); this.opacity(1);
  }
  private capture(): Pose {return this.nodes.map(n => ({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}));}
  /** A stored pose with what has been done to the displayed joints since `before` was captured from them. */
  private withEdits(base: Pose, before: Pose): Pose {
    const delta = new THREE.Quaternion();
    return this.nodes.map((node, i) => {
      const p = base[i].p.clone(), q = base[i].q.clone(), was = before[i];
      if (node.position.distanceToSquared(was.p) > 1e-12) p.add(node.position).sub(was.p);
      if (1 - Math.abs(node.quaternion.dot(was.q)) > 1e-12) {
        delta.copy(was.q).invert().multiply(node.quaternion);
        q.multiply(delta).normalize();
      }
      return {p, q, s: base[i].s.clone()};
    });
  }
  /** Down a hill road the tuck, the slide and the lean between them are drawn over whatever he is riding in
   * (src/downhill/pose.ts). They go into the stored pose too, so a jump, a rail or any other owner takes him
   * from where he is seen. The lengths of his segments come first: the park contacts then move joints that the
   * proportions could no longer be taken off. */
  private stepRoadPose({deltaSeconds, applyDeformations}: PlayerAnimationOverlayContext, fresh: boolean): DownhillPose | null {
    const p = this.p;
    if (!p.downhillMotion) {p.roadPose?.reset(); return null;}
    const pose: DownhillPose = p.roadPose ??= new DownhillPose(this.retarget.rig.jointsById, this.body, this.retarget.board);
    const riding = this.enabled && this.nativeOwner === null && p.freeSkate && this.lastPose !== null && !this.iceBlend &&
      !this.standDismountActive && this.phase !== 'foot' && this.phase !== 'mount' && this.phase !== 'dismount';
    if (!pose.step(deltaSeconds, p, riding, this.phase.startsWith('push'))) return null;
    const before = this.capture(), lengths = {...p.playerAnimationBridge.currentDeformations};
    for (const [control, factor] of Object.entries(pose.lengths())) lengths[control] = (lengths[control] ?? 1) * factor;
    p.clearCharacterAppearance();
    applyDeformations(lengths);
    p.syncCharacterAppearance({upperArmRestAngleWeight: 0});
    if (fresh) this.lastPose = this.withEdits(this.lastPose!, before);
    return pose;
  }
  private blend(from: Pose, weight: number): void {
    this.nodes.forEach((n,i) => {
      n.position.lerp(from[i].p, 1-weight);
      n.quaternion.slerp(from[i].q, 1-weight);
      n.scale.lerp(from[i].s, 1-weight);
    });
  }
  /** A transition moves the joint ends, including the outgoing velocity.
   * Give each visible shaft that same length. Leaving the incoming stretch
   * in place opens a gap at the knee or wrist until the blend finishes. */
  private fitBlendLengths(applyDeformations: PlayerAnimationOverlayContext['applyDeformations']): void {
    const lengths = {...this.p.playerAnimationBridge.currentDeformations};
    for (const {control,node,axis,rest} of this.lengthTips) lengths[control] = node.position.dot(axis) / rest;
    // Remove the old deformation before returning the ends to neutral. The
    // reapplication below retains transverse offsets and the blended pose.
    applyDeformations({});
    for (const {node,axis,rest} of this.lengthTips) node.position.addScaledVector(axis,rest-node.position.dot(axis));
    applyDeformations(lengths);
  }
  private blendTransition(dt: number, applyDeformations: PlayerAnimationOverlayContext['applyDeformations'], heading: number): void {
    if (!this.fromPose || this.fade>=1) return;
    this.transitionAge+=dt;
    if (!this.options.continuousTransitions || !this.fromPreviousPose) {
      this.blend(this.fromPose,smooth(this.fade));
      this.fitBlendLengths(applyDeformations);
      return;
    }
    // Continue the outgoing velocity briefly instead of holding a still pose.
    // Its travel decays to a finite limit as the new clip takes over. Source
    // clocks, contacts, dimensions, and the native controller keep their timing.
    const tau=this.transitionDecay;
    const travel=tau*(1-Math.exp(-this.transitionAge/tau))/this.transitionDt;
    const weight=smooth(this.fade), delta=new THREE.Quaternion(),q=new THREE.Quaternion();
    this.nodes.forEach((n,i)=>{
      const from=this.fromPose![i],previous=this.fromPreviousPose![i];
      n.position.lerp(from.p.clone().addScaledVector(from.p.clone().sub(previous.p),travel),1-weight);
      if(n===this.body && this.popYaw!==null) {
        // His spin continues through a second pop. Holding the old heading
        // during the blend makes a half turn stop and then race to catch up.
        q.setFromAxisAngle(UP,heading-this.popYaw).multiply(from.q);
      } else {
        delta.copy(previous.q).invert().multiply(from.q);
        q.identity().slerp(delta,travel).premultiply(from.q);
      }
      n.quaternion.slerp(q,1-weight);
      n.scale.lerp(from.s.clone().addScaledVector(from.s.clone().sub(previous.s),travel).max(new THREE.Vector3(.001,.001,.001)),1-weight);
    });
    this.fitBlendLengths(applyDeformations);
  }
  /** Turn what the root holds, his hips and the deck, about the root's up, in a stored pose. */
  private carry(pose: Pose, about: THREE.Quaternion): void {
    const back=new THREE.Quaternion();
    for(const [parentIndex,childIndex] of this.carried){
      const parent=pose[parentIndex],child=pose[childIndex];
      back.copy(parent.q).invert();
      child.p.multiply(parent.s).applyQuaternion(parent.q).add(parent.p).applyQuaternion(about)
        .sub(parent.p).applyQuaternion(back).divide(parent.s);
      child.q.premultiply(parent.q).premultiply(about).premultiply(back);
    }
  }
  /** A stored pose, as it stood, under a root that has since turned by `turn` about its own up: the
   * root is written the new way round and what it holds takes the turn. A flipped stance turns the
   * root half round under the same rider. Blended joint by joint as it was stored, root and hips each
   * went half a turn their own way, and he and the deck whirled between two poses that were one. */
  private turnRoot(pose: Pose, turn: number): void {
    const about=new THREE.Quaternion().setFromAxisAngle(UP,turn);
    pose[0].q.multiply(about.clone().invert());
    this.carry(pose,about);
  }
  /** The same rider under a root written the other way round is two steps of one picture, but joint
   * by joint it is a half turn of the root and a half turn back of what it holds. The frames drawn
   * between the two steps took each part-way round, either way about: half the time he or his deck
   * was drawn turned a quarter to a half round for a frame. They are drawn as this step has them. */
  private drawRerooted(): void {
    this.p.holdRenderRewrite?.(this.rerooted);
  }
  /** A deck flip turns the deck out from under his feet. The Backflip turns him over with his deck
   * under them: that deck is ridden all the way round, as a grabbed one is. */
  private get deckFlipped(): boolean {return this.p.flipT>0&&!this.p.specialFlip;}
  private get sweepsPastKnee(): boolean {
    const p=this.p;
    return this.nativeOwner===GRAB_OWNER&&!p.specialGrab&&!p.specialFlip&&!p.vertAir&&
      (p.grabKind==='method'||p.grabKind==='japan');
  }
  /** A trick in a board air is come to out of the pose the library had him in. The library writes his
   * root along his heading and puts the side-on turn of his stance in his hips; the controller turns
   * the root itself a quarter round. So the pose he is leaving is written the controller's way round
   * first, as it stood, and it is that the controller's is blended with (see blendTrick). */
  private beginTrick(arrived: TrickHandover['arrived'], mountSpin = false): void {
    const p=this.p,leaving=this.handover=this.handover!.map(({p,q,s})=>({p:p.clone(),q:q.clone(),s:s.clone()}));
    const heading = this.heading + (mountSpin ? p.spinAngle : 0);
    // (the stick has turned him in the step: the pose goes round with his heading, as the library would have had it)
    // A wall redirects the velocity immediately. Keep the actual approach
    // heading under the rider until the wheels have rolled onto the face.
    if(this.poseYaw!==null && this.nativeOwner!==WALLRIDE_OWNER)
      leaving[0].q.premultiply(new THREE.Quaternion().setFromAxisAngle(UP,wrap(heading-this.poseYaw)));
    this.turnRoot(leaving,wrap(yawOf(leaving[0].q)-yawOf(this.body.quaternion)));
    const flipped=this.deckFlipped;
    this.trickHandover={arrived,root:this.body.quaternion.clone(),deck:!flipped,feet:null};
    // During a mount the stance turn is still under a quarter turn. Keep
    // interpolation through the first real step of the attack.
    if (mountSpin) this.trickHandover.mountHeading = heading;
    else this.drawRerooted();
    // The rider is reoriented in one step. Draw the flick or sweep from
    // the previous deck in that frame so it starts under the outgoing soles.
    if((flipped||this.sweepsPastKnee)&&this.carried.length){
      const board=leaving[this.carried[1][1]];
      p.blendBoardFrom(board.p,board.q,board.s);
    }
  }
  /** One step of a trick's hand-over: the controller's pose, as it stands on the rig, `arrived` of the
   * way from the pose he is leaving.
   *
   * His root goes on turning under him (the stick spins him at 9 rad/s through a grab or a flip), and
   * the pose he is leaving is carried round with it: left where it stood, the blend lagged the turn
   * and then made it up, and a spin of his whole body would be blended the short way back.
   *
   * A flipped deck is the controller's from its first step, where and as it is in the world. Only his
   * body is eased: a deck blended out of the still one he stood on would be a flip that had not begun.
   * A grabbed deck is carried up to his hand with him, in the root's own space: the library scales the
   * deck itself where the controller scales its mount, and blended part by part the two scales made
   * its place a curve that left his feet.
   *
   * The controller's stretch is its own layer over the pose. The poses are blended without it and the
   * lengths between them put on once, or the joints a length moves would take the stretch twice.
   *
   * On a deck that is eased with him his feet are stood where they belong on it: between where they
   * were on the one he is leaving and where the controller has them. Blended joint by joint, they
   * went 3.5 cm down through the deck on their way to it. A flipped deck is not stood on. The
   * Backflip's is: eased as a flipped deck, his body came after it with one foot 11 cm through it. */
  private blendTrick(leaving: Pose, trick: TrickHandover, arrived: number,
      applyDeformations: PlayerAnimationOverlayContext['applyDeformations']): void {
    const p=this.p,board=this.retarget.board,mount=this.boardMount;
    let turn: number;
    if (trick.mountHeading !== undefined && p.grounded && this.nativeOwner === SPIN_OWNER) {
      // The rider is still turning side-on. Only the attack and steering
      // rotate the deck, independent of which foot leads.
      const heading = this.heading + p.spinAngle;
      turn = heading - trick.mountHeading;
      trick.mountHeading = heading;
    } else {
      const turned=this.body.quaternion.clone().multiply(trick.root.invert());
      turn=2*Math.atan2(turned.y,turned.w);
    }
    leaving[0].q.premultiply(new THREE.Quaternion().setFromAxisAngle(UP,turn));
    trick.root.copy(this.body.quaternion);
    const flick=this.deckFlipped;
    if(flick)trick.deck=false;
    board.updateWorldMatrix(true,false);
    const deck=board.matrixWorld.clone();
    const held={p:mount.position.clone(),q:mount.quaternion.clone(),s:mount.scale.clone()};
    const inRoot=(value:THREE.Vector3,scale:THREE.Vector3)=>value.clone().multiply(scale);
    const place=inRoot(board.position,held.s),size=inRoot(board.scale,held.s);
    const bridge=p.playerAnimationBridge;
    const lengths=ELASTIC_LENGTH_CONTROLS.map(([id])=>[id,bridge.deformationValue(id) as number] as const);
    // A turning deck starts on the command tick. Delaying the flick with
    // the torso put the soles through the deck as it turned edge-on. Keep
    // the displayed foot targets, including the Impossible's wrap.
    const special=!!p.specialFlip || !!p.specialGrab;
    const sweep=this.sweepsPastKnee;
    // As the deck rolls onto a wall, a proportion offset along the leg
    // becomes a slide across the grip. Read both end poses at the same
    // displayed size as the shoe fit below.
    const wall = this.nativeOwner === WALLRIDE_OWNER;
    if(flick||special||wall)p.syncCharacterAppearance({upperArmRestAngleWeight:0});
    const feet=trick.deck||flick?this.captureFootContacts():null;
    if(flick||special||wall)p.clearCharacterAppearance();
    applyDeformations({});
    if(feet&&trick.deck&&!trick.feet){
      // (where they stood is read off the pose he is leaving, put on the rig for the reading)
      const own=this.capture();
      this.blend(leaving,0);
      if(wall)p.syncCharacterAppearance({upperArmRestAngleWeight:0});
      trick.feet=this.captureFootContacts();
      if(wall)p.clearCharacterAppearance();
      this.nodes.forEach((node,i)=>{node.position.copy(own[i].p);node.quaternion.copy(own[i].q);node.scale.copy(own[i].s);});
    }
    this.blend(leaving,arrived);
    if(trick.deck){
      const [mountIndex,boardIndex]=this.carried[1];
      const was=leaving[boardIndex],under=leaving[mountIndex].s;
      board.position.copy(inRoot(was.p,under).lerp(place,arrived)).divide(mount.scale);
      board.scale.copy(inRoot(was.s,under).lerp(size,arrived)).divide(mount.scale);
    }else{
      mount.position.copy(held.p);mount.quaternion.copy(held.q);mount.scale.copy(held.s);
      mount.updateWorldMatrix(true,false);
      new THREE.Matrix4().copy(mount.matrixWorld).invert().multiply(deck).decompose(board.position,board.quaternion,board.scale);
    }
    applyDeformations(Object.fromEntries(lengths.map(([id,length])=>[id,THREE.MathUtils.lerp(1,length,arrived)])));
    // The steep end-over-end tricks tip the nose up before the outgoing
    // crouch has opened. Lift the hips through the flick, then fit the legs
    // to the original foot targets so neither foot leaves its wrap.
    if(flick&&(p.flipKind==='imposs'||p.flipKind==='hardflip')){
      const height=p.flipKind==='imposs'?.22:.24;
      const t=Math.min(1,this.handoverAge/.19);
      this.rider.position.y+=height*Math.sin(Math.PI*t)**2/this.body.scale.y;
    }else if(sweep){
      // Sweep the deck around the thigh as the knees fold in. Finish the
      // arc exactly at the grip, even when the grab is started late.
      const t=THREE.MathUtils.clamp((this.handoverAge/this.handoverSeconds-.31)/.69,0,1);
      const target=board.getWorldPosition(new THREE.Vector3());
      const normal=new THREE.Vector3().setFromMatrixColumn(board.matrixWorld,1).normalize();
      board.position.copy(mount.worldToLocal(target.addScaledVector(normal,-.115*Math.sin(Math.PI*t)**2)));
    }
    if(feet&&flick){
      p.syncCharacterAppearance({upperArmRestAngleWeight:0});
      this.fitBlendedFeet(feet);
      p.clearCharacterAppearance();
    }else if(feet&&trick.feet&&trick.deck){
      // Measure the outgoing vert shoes at their displayed size, then store
      // the fitted pose without applying the character proportions twice.
      const crate = this.nativeOwner?.startsWith(CRATE_OWNER);
      const fitSoles = this.nativeOwner === WALLRIDE_OWNER || this.nativeOwner === GRAB_OWNER && !!p.vertAir || special || !!crate;
      if (fitSoles) p.syncCharacterAppearance({upperArmRestAngleWeight:0});
      // On a flat-ground grab the contacts are in the original ankle
      // frame. Check the rotating sole in that frame before scaling it.
      this.fitBlendedFeet(trick.feet, feet, arrived, fitSoles || sweep);
      // A spring changes the length of the legs under the blend. Close the
      // residual gap at the visible sole, including a jump off another pop.
      if (crate && !p.grounded) fitAirFeet(this.retarget, 1, 0);
      if (fitSoles) p.clearCharacterAppearance();
    }
  }
  private opacity(alpha: number): void {
    this.boardAlpha = alpha;
    // The full board model can arrive after Player construction. Adopt each
    // arriving mesh once, without fading shared materials used by other riders.
    this.retarget.board.traverse(node=>{
      if(!(node instanceof THREE.Mesh)||this.clonedBoardMeshes.has(node))return;
      this.clonedBoardMeshes.add(node);
      node.material=Array.isArray(node.material)?node.material.map(m=>m.clone()):node.material.clone();
      for(const material of Array.isArray(node.material)?node.material:[node.material])
        this.boardMaterials.push({material,opacity:material.opacity,transparent:material.transparent,depthWrite:material.depthWrite});
    });
    for (const m of this.boardMaterials) {
      const transparent = alpha < .999 || m.transparent;
      if (m.material.transparent !== transparent) {m.material.transparent = transparent; m.material.needsUpdate = true;}
      m.material.opacity = m.opacity * alpha;
      m.material.depthWrite = alpha < .999 ? false : m.depthWrite;
    }
  }
  /** Advance the rider's springs. They run whenever he is on the board, so a
   * push, a landing or an ollie hands back a body that is already moving. */
  private advanceLife(dt: number, riding: boolean, charging: boolean): void {
    const p=this.p,life=this.life;
    if(!(dt>0))return;
    life.clock+=dt;
    const charge=charging?THREE.MathUtils.clamp(p.chargePose??0,0,1):0;
    // A dip on the press, down as the charge fills, and at full charge two beats that never settle.
    // A cancel on the ground removes the input immediately. Ease the full
    // pump out with the spring instead of dropping the arm and chest pose.
    const pumping=life.pumping=Math.max(smooth((charge-.9)/.1),riding?life.pumping-dt/.16:0);
    const pump=RIDE_LIFE.pump.reduce((sum,[depth,rate,phase])=>sum+depth*Math.sin(life.clock*rate+phase),0);
    // The same carve loads opposite sides of the authored pose in fakie.
    const carveSign=this.sourceStance===DEFAULT_SKATE_STANCE?1:-1;
    const rawCarve=!riding?0:this.groundCarve?THREE.MathUtils.clamp(this.groundCarve(),-1,1):!this.groundPose?THREE.MathUtils.clamp((p.lean??0)*RIDE_LIFE.carve,-1,1):0;
    const carve=THREE.MathUtils.clamp(rawCarve*carveSign,-1,1);
    const carveMag=Math.abs(carve);
    const sway=riding&&!charging?RIDE_LIFE.sway.reduce((sum,[size,rate,phase])=>sum+size*Math.sin(life.clock*rate+phase),0)*(1-smooth(carveMag*1.35)):0;
    const breath=riding&&!charging?RIDE_LIFE.breath[0]*(1+Math.sin(life.clock*RIDE_LIFE.breath[1]))*(1-carveMag*.55):0;
    // Mild steering stays mostly upright; hard turns progressively mix an athletic crouched
    // carve into the riding animation (knees, hips, torso fold, and balance arms).
    const turnCrouch=carveMag*RIDE_LIFE.press_into_turn+smooth((carveMag-.28)/.72)*RIDE_LIFE.hard_turn_crouch;
    // (A charge taken over from a landing starts where the landing had him, and is not let up to fill again.)
    if(!charging)life.held=0;
    const down=charging?Math.max(life.held,RIDE_LIFE.press+(RIDE_LIFE.full-RIDE_LIFE.press)*smooth((charge-.3)/.7))+pumping*pump
      :breath+turnCrouch;
    // The road: how his climb changed in one frame. Leaving it, or meeting it again, is a landing's business.
    let kick=0;
    if(riding&&p.grounded){
      if(Number.isFinite(life.height)){const climb=(p.pos.y-life.height)/dt;kick=THREE.MathUtils.clamp(climb-life.climb,-4,4);life.climb=climb;}
      life.height=p.pos.y;
    }else{life.height=Number.NaN;life.climb=0;}
    // A kerb is a step in one frame; his knees take it up over a few.
    life.kicked+=kick;
    const taken=life.kicked*(1-Math.exp(-dt/RIDE_LIFE.kickSeconds));
    life.kicked-=taken;life.bumpSpeed+=taken*RIDE_LIFE.kick;
    const spring=(value:number,speed:number,target:number,[rate,damping]:readonly [number,number]):[number,number]=>{
      // Small fixed steps: the same swing at 30 Hz as at 120.
      const steps=Math.max(1,Math.ceil(dt*240)),h=dt/steps;
      for(let i=0;i<steps;i++){speed+=(rate*rate*(target-value)-2*damping*rate*speed)*h;value+=speed*h;}
      return [value,speed];
    };
    [life.down,life.downSpeed]=spring(life.down,life.downSpeed,down,RIDE_LIFE.crouch);
    [life.lean,life.leanSpeed]=spring(life.lean,life.leanSpeed,carve+sway,RIDE_LIFE.lean);
    [life.bump,life.bumpSpeed]=spring(life.bump,life.bumpSpeed,0,RIDE_LIFE.bump);
    life.bump=THREE.MathUtils.clamp(life.bump,RIDE_LIFE.bumpRange[0],RIDE_LIFE.bumpRange[1]);
  }

  /** The riding pose, upright or charging: several of the source's stances
   * mixed by the rider's springs. The last one sampled is always a stance
   * with both feet on the deck, which is what the contact fit reads. */
  private sampleRide(mount?: {clip: SourceClip; time: number; weight: number}): Record<string, number> {
    const rt=this.retarget,life=this.life,options={travel:false,rest:false};
    // The park clips are deltas from a single upright Ride Idle. Settle onto
    // that reference while they take over. Keep advancing the springs and the
    // source clock so releasing the tail returns to a live ride.
    const reference=()=>rt.apply(this.clips.get(rideNames.Relaxed)!,0,options);
    if(this.footworkBlend>=1)return reference();
    const loop=(name:string,clock=this.idleClock)=>{const clip=this.clips.get(name)!;return rt.apply(clip,clock%clipDuration(clip),options);};
    const still=(name:string,frame:number)=>{const clip=this.clips.get(name)!;return rt.apply(clip,frame/clip.fps,options);};
    // The pose just sampled, `weight` of the way from `from`.
    const mix=(from:Pose,was:Record<string,number>,now:Record<string,number>,weight:number)=>{
      this.blend(from,weight);
      const out:Record<string,number>={};
      for(const key of new Set([...Object.keys(was),...Object.keys(now)]))out[key]=THREE.MathUtils.lerp(was[key]??1,now[key]??1,weight);
      return out;
    };
    // A positive lean is toward the side the source calls N.
    const lean=THREE.MathUtils.clamp(life.lean,-1,1),tilt=Math.abs(lean),toward=lean>=0?'N100':'P100';
    const down=THREE.MathUtils.clamp(life.down+Math.max(0,life.bump),0,1/RIDE_LIFE.depth);
    // Upright: the ride loop, drifting toward the looser stance and back, leaned into a turn, lifted off a crest.
    let scalars=loop(rideNames[this.style]);
    const drift=this.style==='Relaxed'?RIDE_LIFE.drift[0]*(.5+.5*Math.sin(life.clock*RIDE_LIFE.drift[1]))*(1-smooth(down*2)):0;
    if(drift>.004){const from=this.capture();scalars=mix(from,scalars,loop(rideNames.Loose),drift);}
    if(tilt>.004){const from=this.capture();scalars=mix(from,scalars,loop(`R_IDLE_HCOM_${toward}`),tilt*RIDE_LIFE.tilt);}
    // His arms ride loose while he coasts, and lift off a crest.
    const swing=(share:number,frame:number,frames:number,rate:number,phase=0)=>[share,frame+frames*Math.sin(life.clock*rate+phase)] as const;
    const [loose,looseFrame]=swing(...RIDE_LIFE.loose),lifted=Math.min(.6,Math.max(0,-life.bump)*2);
    const arms=Math.max(lifted,loose*(1-smooth(down*3))*(1-life.pumping));
    if(arms>.004){
      const from=this.capture();
      scalars=mix(from,scalars,still('R_PUMP_STR_HCOM_0_N',THREE.MathUtils.lerp(looseFrame,30,lifted/arms)),arms);
    }
    if(down>.004){
      const upright=this.capture(),uprightScalars=scalars;
      // Down: the ollie crouch, on its own bounce; leaned as he steers; folded on toward the hard landing's low point.
      scalars=loop('R_ANTIC_OLLIE_N_0_CYC',life.clock);
      if(tilt>.004){const from=this.capture();scalars=mix(from,scalars,loop(`R_ANTIC_OLLIE_${lean>=0?'L':'R'}_0_CYC`,life.clock),tilt*RIDE_LIFE.lowTilt);}
      const fold=THREE.MathUtils.lerp(RIDE_LIFE.fold[0],RIDE_LIFE.fold[1],smooth(life.down));
      {const from=this.capture();scalars=mix(from,scalars,still('L_LAND_HIGH_AGGR_1_N',RIDE_LIFE.foldFrame),fold);}
      // At full charge his arms swing with the pump.
      const [pumped,pumpFrame]=swing(...RIDE_LIFE.arms,.6);
      if(life.pumping>.004){const from=this.capture();scalars=mix(from,scalars,still('R_PUMP_STR_CROUCH_0_N',pumpFrame),pumped*life.pumping);}
      scalars=mix(upright,uprightScalars,scalars,down*RIDE_LIFE.depth);
    }
    if(this.footworkBlend>0){
      const moving=this.capture();
      scalars=mix(moving,scalars,reference(),smooth(this.footworkBlend));
    }
    // Fold into the crouch during the mount's recovery. Sample the step-on
    // last so its foot contacts still drive the deck solve.
    if(mount){
      const crouch=this.capture();
      scalars=mix(crouch,scalars,rt.apply(mount.clip,mount.time,options),mount.weight);
    }
    return scalars;
  }
  /** For the studies and checks: the rider's springs as they stand. */
  get lifeDiagnostics() {
    const life=this.life;
    return {down:+life.down.toFixed(4),lean:+life.lean.toFixed(4),bump:+life.bump.toFixed(4)};
  }

  private startTransition(keepGroundPose = false, next = this.phase, pop = false): void {
    // Don't project a grab's reach, a turn or a fall past a change
    // in direction. Carry half a tick and let the limbs settle.
    const leavingAction = next==='air' && this.phase==='foot' && !legacySkateMotionReplay();
    this.popYaw = pop ? this.poseYaw : null;
    this.transitionDuration = pop ? .135 : next==='land' ? LAND_BLEND_SECONDS : .18;
    this.transitionDecay = leavingAction || pop || next==='land' ? .5 * CONST.fixedStep : this.transitionDuration * .25;
    // The ride down a hill road goes on being drawn over the board airs and the landings. Handed on as well, it
    // would be there twice, and the board of a slide turned round twice as far as he jumps.
    const under = keepGroundPose || Boolean(this.p.roadPose?.active) && (next==='air' || next==='land');
    const outgoing = under ? (this.lastBasePose ?? this.lastPose) : this.lastPose;
    const prev = under ? (this.previousBasePose ?? this.previousPose) : this.previousPose;
    this.fromPose = outgoing ?? this.capture(); this.fade = 0;
    this.fromPreviousPose=prev;this.transitionDt=this.previousDt;this.transitionAge=0;
  }
  private enter(phase: Phase, name = ''): void {
    const staysOnGroundPose = Boolean(this.groundPose) && this.enabled && this.nativeOwner===null &&
      Boolean(this.p.freeSkate) && Boolean(this.p.grounded) &&
      phase!=='dismount' && phase!=='air' && phase!=='foot';
    // Ride and charge sample the same moving pose. Switching between
    // them must preserve a blend still arriving from a different action.
    const sameRide = (phase==='ride'||phase==='charge') && (this.phase==='ride'||this.phase==='charge');
    if(!sameRide||legacySkateMotionReplay())this.startTransition(staysOnGroundPose,phase);
    this.chargeFromMount=this.phase==='mount'&&phase==='charge';
    this.phase = phase; this.time = 0; this.sourceName = name;
    if(phase==='dismount')this.dismountRunBlend=0;
    this.clip = name ? this.clips.get(name)! : null;
    if (name && !this.clip) throw new Error(`Missing playable source clip: ${name}`);
    this.visits.set(phase, (this.visits.get(phase) ?? 0) + 1);
  }
  private ride(): void {this.enter('ride', rideNames[this.style]);}
  private pushName(part: string): string {return `R_PUSH${this.pushFast?'HSP':'LSP'}_HSTR_N_0_${part}`;}
  private continuePush():void {
    const remaining=this.time-clipDuration(this.clip!);
    this.enter('push',this.pushName('CYC1'));
    // INTO, drive and return already meet. Starting an inertial transition
    // here would extrapolate a planted shoe down through the pavement.
    this.time=remaining%clipDuration(this.clip!);
    this.fromPose=this.fromPreviousPose=null;
    this.fade=1;
  }
  private get preparingMount(): boolean {
    const p=this.p,input=p.rawInput;
    return this.enabled&&p.grounded&&!p.freeSkate&&!p.boardMountBlocked&&p.charging
      &&input.jumpHeld&&!input.jumpCancelled&&!input.grabHeld&&(input.moveX!==0||input.moveY!==0);
  }
  private mountName(speed: number): string {
    return speed>6?'BR_RUN_FWD_50_INTO_MOUNT':speed>1.5?'BR_WALK_FWD_25_INTO_MOUNT':'BR_STAND_0_INTO_MOUNT';
  }
  /** The way the root faces: his heading, and in a board air the stick's spin on top of it, which the
   * controller keeps apart until he lands. Rider and deck go round with it together. */
  private get heading(): number {
    const p=this.p;
    return p.visualYaw+(p.grounded?0:p.grabSpinAngle??0);
  }
  private sourceFrame(heading = this.heading): void {
    this.body.position.set(0,0,0);this.body.scale.copy(this.bodyScale);
    this.body.rotation.set(0,heading,0);
    this.boardMount.position.set(0,0,0);this.boardMount.quaternion.identity();this.boardMount.scale.setScalar(1);
    this.retarget.board.scale.copy(this.boardScale);
    this.rider.position.set(0,0,0);this.rider.quaternion.identity();
  }
  private placeMountBoard(world: THREE.Matrix4, sourceHips: THREE.Vector3): void {
    const board=this.retarget.board;
    // Preserve source board-to-rider travel while the incoming torso/root are
    // still blended with native locomotion. Its height stays ground-relative.
    const hips=this.retarget.rig.jointsById.get('hips')!.node.getWorldPosition(new THREE.Vector3());
    world.elements[12]+=hips.x-sourceHips.x;world.elements[14]+=hips.z-sourceHips.z;
    board.parent!.updateWorldMatrix(true,false);
    new THREE.Matrix4().copy(board.parent!.matrixWorld).invert().multiply(world)
      .decompose(board.position,board.quaternion,board.scale);
  }
  private prepareMount(dt: number, applyDeformations: PlayerAnimationOverlayContext['applyDeformations']): void {
    const holding=this.preparingMount;
    if(holding && (!this.preparedMount || !legacySkateMotionReplay() && this.mountPreparation < .45))
      this.preparedMount=this.mountName(this.previousFootSpeed);
    this.mountPreparation=THREE.MathUtils.clamp(this.mountPreparation+(holding?dt/Math.max(1/60,TUNING.skateHoldTime):-dt/.18),0,1);
    if(!this.mountPreparation){this.preparedMount='';return;}
    this.sourceStance=this.p.stance;
    // Keep native running feet, charge compression and turn behaviour. Only the
    // source's reaching/balancing upper body eases in, and reverses on cancel.
    const lengths=Object.fromEntries(ELASTIC_LENGTH_CONTROLS.map(([id])=>[id,this.p.playerAnimationBridge.deformationValue(id)]));
    applyDeformations({});
    const native=this.capture();
    this.sourceFrame();
    const clip=this.clips.get(this.preparedMount)!;
    this.retarget.apply(clip,mountStarts[clip.name]/clip.fps,{travel:false,rest:false});
    this.retarget.board.rotateY(this.p.deckYawOffset);
    const source=this.capture(),board=this.retarget.board;
    board.updateWorldMatrix(true,false);const boardWorld=board.matrixWorld.clone();
    const sourceHips=this.retarget.rig.jointsById.get('hips')!.node.getWorldPosition(new THREE.Vector3());
    this.blend(native,0);
    const weight=smooth(this.mountPreparation)*.8;
    for(const joint of this.retarget.rig.joints){
      if(!mountUpperBody.test(joint.id))continue;
      joint.node.quaternion.slerp(source[this.nodes.indexOf(joint.node)].q,weight);
    }
    applyDeformations(lengths);
    // The preparation uses the upcoming released deck, never the unrelated
    // hidden prop under the native crouch. Keep it independent of pelvis bob.
    if(holding){
      this.placeMountBoard(boardWorld,sourceHips);
      this.boardSupport.setFromNormalAndCoplanarPoint(this.p.groundHit?.normal??new THREE.Vector3(0,1,0),this.p.pos);
      groundBoard(board,this.boardSupport,this.boardLift);
    }
  }

  private update({deltaSeconds: dt, applyDeformations}: PlayerAnimationOverlayContext): void {
    this.boardGroundLift=0;
    this.iceFootError=0;
    const p = this.p, mounted = Boolean(p.freeSkate || (!p.grounded && p.airFromSkate));
    // Come down onto a side loop partway up a quarter: stood on it as it lies at once (Player.takeSideLoopEntryPose).
    const loopEntry = p.takeSideLoopEntryPose?.() === true;
    if (loopEntry) this.roadKnown = false;
    // Startup/course reveals may present a mounted rider before its first input.
    const input = p.rawInput ?? {};
    if(this.resetVersion!==p.animationResetVersion){
      this.reset();this.resetVersion=p.animationResetVersion;
      this.wasMounted=mounted;this.wasGrounded=p.grounded;
    }
    // Observe the controller's accepted second jump, never raw Jump (a
    // charge, wall plant or eject can use the same button). Keep its time
    // through native actions so releasing a grab cannot replay the pop.
    const second = mounted && !p.grounded && p.boardOllieAir && p.airJumpUsed && !p.doubleJumpAir;
    const popped = second && this.secondPopAt === null;
    if (!second) this.secondPopAt = null;
    else if (popped) this.secondPopAt = p.airborneT;
    // X already powers the native controller. Show that effort with the push
    // cycle below cruising speed, including a neutral/sideways stick. Separate
    // enter/exit thresholds prevent a low-speed boundary from chattering.
    const parkFootworkOwnsPush = Boolean(this.enabled && mounted && p.grounded && this.groundPoseOwnsPush?.());
    const parkHeld = Boolean(this.holdRidePose?.()) || parkFootworkOwnsPush;
    // Stand Idle is relative to the upright ride reference. At spawn there
    // is no previous pose to blend in from, even on a zero-time reveal.
    const startStanding = !this.lastPose && parkFootworkOwnsPush && (p.parkBoardStanding || p.parkRidePose.push>=0);
    this.footworkBlend = startStanding ? 1 : this.enabled && mounted && p.grounded
      ? THREE.MathUtils.clamp(this.footworkBlend + (parkHeld ? 1 : -1)*dt/.22,0,1) : 0;
    const recoverySpeed=Math.max(0,Math.min(TUNING.cruiseSpeed,TUNING.maxSpeed,groundSpeedLimit(p.groundHit)));
    const holdingX = input.jumpHeld && !input.jumpCancelled;
    const belowPushSpeed = Math.abs(p.speed) < recoverySpeed * (this.speedRecoveryPush ? .98 : .65);
    // A standing mount starts slowly. Keep its held charge through the
    // initial acceleration, then let later losses of speed earn a push.
    if (!holdingX || !mounted || !p.grounded || !belowPushSpeed) this.mountCharge = false;
    else if (!this.wasMounted || this.phase === 'mount') this.mountCharge = true;
    const recoveryEligible=this.enabled&&mounted&&p.grounded&&!parkFootworkOwnsPush&&
      holdingX&&!this.mountCharge&&!input.grabHeld;
    const finishingPush=this.speedRecoveryPush&&(this.phase==='push-enter'||
      this.phase==='push'&&this.clip!==null&&this.time+dt<clipDuration(this.clip));
    this.speedRecoveryPush=recoveryEligible&&recoverySpeed>0&&(finishingPush||belowPushSpeed);
    const charge = holdingX && !parkHeld && !this.speedRecoveryPush;
    // A revert, a 180 landing or rolling back on a ramp can change the lead
    // foot. Keep the outgoing stance through pickup, when Player is on foot.
    const stanceChanged=mounted&&p.stance!==this.sourceStance;
    if(mounted)this.sourceStance=p.stance;
    const previousOwner=this.nativeOwner;
    this.nativeOwner=this.nativePoseOwner;
    if (this.nativeOwner !== null || !mounted) this.vertExit = false;
    // Carry the live hang into the trick, including its moving shoulders.
    // The deck and flick still take the command on the first step.
    // A transfer's cosmetic grip already folds in the moving hang frame.
    // A second blend would hold the deck back, then cut to its release.
    const fromVert = !legacySkateMotionReplay() && previousOwner===TRANSITION_OWNER &&
      p.vertAir && (this.nativeOwner===GRAB_OWNER && !p.spineGrabShown || this.nativeOwner===DECK_TRICK_OWNER ||
        this.nativeOwner===SPIN_OWNER && this.deckFlipped);
    // While releasing a different borrowed grip both poses have the
    // same owner. Carry the outgoing shoulder through that hand change.
    // Taking the same grip clears spineGrabShown immediately.
    const changingGrip = !legacySkateMotionReplay() && p.vertAir && p.spineGrabShown &&
      p.grabPhase==='enter' && !p.specialGrab && this.nativeOwner===GRAB_OWNER &&
      previousOwner===GRAB_OWNER && !this.handover;
    // A slip off the coping starts on a nearly vertical tangent. Carry the
    // last balanced pose into the turn, including its deck and bent knees.
    const offCoping = previousOwner===GRIND_OWNER && this.nativeOwner===TRANSITION_OWNER && p.grounded;
    // Catching an unfinished trick changes the rider from the tuck to a
    // balance correction while the attack timer can still be running.
    const caughtTrick = this.nativeOwner===SKETCHY_OWNER && p.grounded &&
      (previousOwner===SPIN_OWNER || previousOwner===DECK_TRICK_OWNER);
    if (this.nativeOwner===GRIND_OWNER && this.body.parent)
      (this.grindFrame ??= new THREE.Quaternion()).copy(this.body.parent.quaternion);
    else if (!offCoping && !(this.nativeOwner===TRANSITION_OWNER && previousOwner===TRANSITION_OWNER && this.handover))
      this.grindFrame=null;
    // A second pop can interrupt the spring off the lid at any height.
    // Carry that pose and both shoe contacts through the new impulse.
    const crate = this.nativeOwner?.startsWith(CRATE_OWNER);
    const fromCrate = previousOwner?.startsWith(CRATE_OWNER) && this.nativeOwner !== previousOwner;
    const chained = crate && previousOwner === 'special launch';
    const leavingLibrary=(previousOwner===null&&this.phase!=='foot'||fromVert||changingGrip||offCoping||caughtTrick||fromCrate||chained)&&this.lastPose!==null;
    // Carry the outgoing ride around with the deck. Arrive before the
    // glove touches down, even at shorter attack durations.
    const groundSpin = this.nativeOwner === SPIN_OWNER && p.groundSpinMotion;
    // A spin during the step onto the board still uses the plain attack.
    // Turn immediately, carrying the unfinished stride through the tuck.
    const mountSpin = this.nativeOwner === SPIN_OWNER && !groundSpin && this.phase === 'mount' && p.grounded;
    // A pushing foot may still be behind the tail when the front wheels
    // lift or run off a lip. Bring it back in the moving deck's frame.
    const balancing = this.options.continuousTransitions && mounted &&
      (this.nativeOwner===MANUAL_OWNER || this.nativeOwner===BALANCE_OWNER && !p.grounded);
    const trick = crate ? {seconds: .09, arrived: smooth}
      : mountSpin ? { seconds: Math.min(.15, TUNING.spinDuration * .5), arrived: smooth }
      : groundSpin ? { seconds: Math.min(.075, TUNING.spinDuration * .25), arrived: smooth }
      : balancing ? { seconds: .135, arrived: smooth }
      : this.nativeOwner === WALLRIDE_OWNER && p.wallriding ? WALLRIDE_CATCH
      : this.nativeOwner === null ? undefined : TRICK_HANDOVER[this.nativeOwner];
    // Ease the rider off a live ollie. The discarded board is independent,
    // and a touchdown must immediately own the planted part of the roll.
    const handoverSeconds=this.nativeOwner===null ||
      this.nativeOwner===EJECT_OWNER && (!this.options.continuousTransitions || p.grounded)
      ? undefined : HANDOVER_SECONDS[this.nativeOwner]
      ??(this.trickHandover||leavingLibrary&&mounted&&(!p.grounded||groundSpin||mountSpin||balancing||crate)&&this.carried.length?trick?.seconds:undefined);
    if(handoverSeconds===undefined)this.handover=this.trickHandover=null;
    else if(leavingLibrary){
      this.handover=this.lastPose;this.handoverAge=0;this.handoverSeconds=offCoping ? .17 : handoverSeconds;this.trickHandover=null;
      if(trick)this.beginTrick(trick.arrived, mountSpin);
      // A rail turns him as it takes him: across it for a slide, and along it
      // from wherever a spin had left him. Joint by joint, his root and what
      // it holds would each go their own way round to that, and the long way
      // (a slide caught two thirds through a half turn whirled him 157
      // degrees in a step). So the pose he is leaving is put under the root
      // the controller has him under, as it stood, and only that is blended.
      else if(this.nativeOwner===GRIND_OWNER&&this.carried.length){
        this.handover=this.handover!.map(({p,q,s})=>({p:p.clone(),q:q.clone(),s:s.clone()}));
        this.turnRoot(this.handover,wrap(yawOf(this.handover[0].q)-yawOf(this.body.quaternion)));
        this.drawRerooted();
      }
    }
    // A ledge that takes him with the board out of another of the controller's own poses (a flip he was in the
    // middle of, a grab he was letting go of) is come to out of the pose he was last drawn in, and that one's own
    // hand-over is over: a trick's would go on standing his feet on a deck that is in his hand now.
    else if(this.nativeOwner===BOARD_LEDGE_OWNER&&previousOwner!==null&&previousOwner!==BOARD_LEDGE_OWNER&&this.lastPose){
      this.handover=this.lastPose;this.handoverAge=0;this.handoverSeconds=handoverSeconds;this.trickHandover=null;
      // A spring can send him into the lip upside down. Give a large
      // turn the whole reach to unwind, ending before the glove plants.
      if(previousOwner==='special launch'){
        const angle=this.lastPose[0].q.angleTo(this.body.quaternion);
        this.handoverSeconds=THREE.MathUtils.clamp(angle/22,handoverSeconds,.115);
      }
    }
    if(!mounted||!p.grounded||!this.enabled)this.iceBlend=0;
    const ice=this.nativeOwner==='ice balance';
    if(this.nativeOwner!==null&&(!ice||!this.enabled)){
      // Do not even clear/reapply proportions under a different pose owner.
      // Clear outgoing source poses immediately; recovery blends from the
      // current native pose without inventing a mount, pickup or ink event.
      if(this.standDismountActive){this.standDismountActive=false;this.standDismount?.cancel();}
      this.phase='foot';this.sourceName='';this.clip=null;this.time=0;this.fade=1;
      this.fromPose=this.fromPreviousPose=null;
      // Whatever ground he comes back to, he comes back lying on it: the lie
      // he had before a trick or a spill is not one to come round from.
      this.roadKnown=false;
      // The controller resets stance for the NEXT mount when feet go down.
      // Remember the actual outgoing native pose (especially fakie), before
      // that reset can turn a pickup's first frame through 180 degrees.
      // A short transition can clear the lip before this blend finishes.
      // Save the fitted contacts relative to the deck at the rider's size.
      const vertFeet = this.options.continuousTransitions && this.nativeOwner === TRANSITION_OWNER &&
        this.handover && !this.grindFrame && !this.trickHandover && !legacySkateMotionReplay()
        ? this.captureFootContacts() : null;
      p.clearCharacterAppearance();
      if(this.handover){
        this.handoverAge+=Math.max(0,dt);
        const trick=this.trickHandover,share=this.handoverAge/this.handoverSeconds;
        // (a grab that is in is the controller's whole, however long its reach is tuned to be: its hand is on the deck)
        const arrived=trick?(share>1-1e-6||p.grabPose>1-1e-6?1:trick.arrived(share)):smooth(share);
        if(arrived>=1)this.handover=this.trickHandover=null;
        else if(trick)this.blendTrick(this.handover,trick,arrived,applyDeformations);
        else{
          // A deck he has in his hand is where his hand has it. Eased there from under his feet with the
          // rest of him, it lagged its own pop by three frames, and its nose went through the face it was
          // being stood in front of. It is kept, in the world, through the blend.
          // The wheels of a sketchy landing are already on the pavement.
          const keepBoard = this.nativeOwner===SKETCHY_OWNER ||
            this.nativeOwner===BOARD_LEDGE_OWNER&&p.boardLedgeHoldsDeck;
          const board=keepBoard?this.retarget.board:null,mount=board?.parent??null;
          let world:THREE.Matrix4|null=null;
          const own=board&&mount?[mount,board].map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()})):null;
          if(board){board.updateWorldMatrix(true,false);world=board.matrixWorld.clone();}
          this.blend(this.handover,arrived);
          // The surface alignment lives above the animated rig. Ease that
          // turn after the wheel solver has seated the deck on the true
          // normal. Feeding a halfway normal into that solver lifts the feet.
          if (this.grindFrame && this.nativeOwner===TRANSITION_OWNER && this.body.parent) {
            const frame = this.body.parent.quaternion;
            const turn = frame.clone().slerp(this.grindFrame, 1 - arrived).premultiply(frame.clone().invert());
            this.body.position.applyQuaternion(turn);
            this.body.quaternion.premultiply(turn);
          }
          if(board&&mount&&world&&own){
            // (Its mount and its size are its own from the first frame: eased as well, they sheared it, and its tail
            // was a hand's width under the ground for the two frames it was being stood up.)
            mount.position.copy(own[0].p);mount.quaternion.copy(own[0].q);mount.scale.copy(own[0].s);
            mount.updateWorldMatrix(true,false);
            new THREE.Matrix4().copy(mount.matrixWorld).invert().multiply(world).decompose(board.position,board.quaternion,board.scale);
            board.scale.copy(own[1].s);
          }
        }
      }
      if(this.handover)this.fitBlendLengths(applyDeformations);
      if (this.handover && vertFeet) {
        // Keep the slide from the outgoing ride, then seat the shoes
        // before the chest finishes its turn. Blending ankle angles alone
        // can take a heel through the board as it pitches up the wall.
        p.syncCharacterAppearance({upperArmRestAngleWeight:0});
        this.fitBlendedFeet(this.captureFootContacts(), vertFeet, smooth(this.handoverAge / .09), true);
        p.clearCharacterAppearance();
      }
      this.lastPose=this.capture();p.syncCharacterAppearance();
      // The ride fits the shoes after capturing its source pose. Keep
      // that clearance on the first few ticks of a slide off the deck.
      if(this.nativeOwner===LADDER_BOARD_OWNER&&p.ladderBoardClearingSoles)
        this.fitEquipmentSoles(true);
      this.poseYaw=null;this.across=0;
      this.iceBlend=0;
      this.mountPreparation=0;this.preparedMount='';
      // The deck stayed with the swimmer. Skip the dry-land summon and
      // its ink effect when the paddle pop-up hands back to riding.
      this.wasMounted=mounted||p.paddleboarding;this.wasGrounded=p.grounded;this.opacity(1);return;
    }
    const iceTarget=ice&&p.groundHit?.slippy;
    this.iceBlend=THREE.MathUtils.clamp(this.iceBlend+(iceTarget?1:-1)*Math.max(0,dt)/(iceTarget ? .24 : .28),0,1);
    if(this.iceBlend===1){
      // Once settled, native ice owns its exact live pose and elasticity.
      this.phase='foot';this.sourceName='';this.clip=null;this.time=0;this.fade=1;this.roadKnown=false;
      p.clearCharacterAppearance();this.lastPose=this.capture();p.syncCharacterAppearance();
      this.poseYaw=null;this.across=0;
      this.fromPose=this.fromPreviousPose=null;
      this.idleClock+=dt;this.wasMounted=mounted;this.wasGrounded=p.grounded;this.opacity(1);return;
    }
    if(!this.enabled && this.phase==='foot' && this.fade>=1) {
      this.wasMounted=mounted;this.wasGrounded=p.grounded;this.lastPose=null;this.poseYaw=null;this.across=0;return;
    }
    // Grounded Stand Idle -> put-away runs directly in post-appearance space via
    // standDismount, preserving Player's live native on-foot idle/run pose underneath.
    if(this.standDismountActive){
      const abort=!this.enabled || mounted || !p.grounded;
      if(!abort){
        this.wasMounted=mounted;this.wasGrounded=p.grounded;
        this.idleClock+=dt;this.time+=dt;
        return;
      }
      this.standDismountActive=false;
      this.standDismount?.cancel();
      this.phase='foot';this.sourceName='';this.clip=null;this.time=0;this.fade=1;
      this.fromPose=this.fromPreviousPose=null;
    }
    const enteringStandDismount = this.enabled && !mounted && this.wasMounted && p.grounded &&
      p.walkVelocity.length() <= 2 && Boolean(this.standDismount?.canBegin());
    if (enteringStandDismount && this.standDismount!.begin()) {
      this.wasMounted = mounted; this.wasGrounded = p.grounded;
      this.idleClock += dt; this.time = 0; this.fade = 1;
      this.phase = 'dismount'; this.sourceName = 'STAND_IDLE_PUT_AWAY'; this.clip = null;
      this.fromPose = this.fromPreviousPose = null;
      this.dismountInkStarted = false;
      this.standDismountActive = true;
      this.visits.set('dismount', (this.visits.get('dismount') ?? 0) + 1);
      return;
    }
    // Crossfades store animation-space transforms. Capturing the persistent
    // Character Lab offsets here would apply the neck/hip offsets twice at
    // every transition. Reapply that design exactly once after the pose.
    p.clearCharacterAppearance();
    const iceWeight=smooth(this.iceBlend);
    const nativeFeet=iceWeight>0?this.captureFootContacts():null;
    const pickup=!mounted&&(this.wasMounted||this.phase==='dismount');
    const nativeLengths=iceWeight>0||pickup?Object.fromEntries(ELASTIC_LENGTH_CONTROLS.map(([id])=>
      [id,p.playerAnimationBridge.deformationValue(id)])):null;
    // Blend undeformed poses, then apply the interpolated independent lengths
    // once. Otherwise endpoint translation would receive the stretch twice.
    if(nativeLengths)applyDeformations({});
    const nativePose=iceWeight>0||pickup?this.capture():null;
    const wanted = this.enabled;
    const entered = mounted && !this.wasMounted, left = !mounted && this.wasMounted;
    const landed = p.grounded && !this.wasGrounded;
    this.wasMounted = mounted; this.wasGrounded = p.grounded;
    this.idleClock += dt; this.time += dt;
    this.fade = Math.min(1, this.fade + dt / this.transitionDuration);
    this.advanceLife(dt, wanted && mounted && (this.phase === 'ride' || this.phase === 'charge'),
      wanted && (this.phase === 'charge' || this.phase === 'mount' && charge));

    if (!wanted) {
      if (this.phase !== 'foot') this.enter('foot');
    } else if (entered && p.grounded) {
      // The swimmer already released the real deck during the landing step.
      this.enter('mount', p.steppingOntoPaddleboard ? 'BR_RUN_FWD_50_INTO_MOUNT'
        : this.preparedMount||this.mountName(this.previousFootSpeed));
      this.mountStart=mountStarts[this.sourceName]/this.clip!.fps;
      this.clearingDeck=true;
      this.mountPreparation=0;this.preparedMount='';
    } else if (left && p.grounded) {
      this.enter('dismount', p.walkVelocity.length()>2 ? 'BR_DISMOUNT_LO_INTO_RUN_FWD' : 'BR_DISMOUNT_LO_INTO_STAND_0');
    } else if (mounted && !p.grounded) {
      if (this.phase !== 'air') this.enter('air','OLLIE_LOW_A');
      else if (popped) this.startTransition(false, 'air', true);
    } else if (mounted && landed) {
      this.enter('land', this.style==='Loose'?'L_LAND_HIGH_LOOSE_1_N':'L_LAND_HIGH_AGGR_1_N');
    } else if (!mounted && !p.grounded) {
      if(this.phase!=='foot')this.enter('foot');
    } else if (this.phase === 'land' && mounted && this.time >= RIDE_LIFE.foldFrame / this.clip!.fps &&
        holdingX && !this.speedRecoveryPush) {
      // Held through a landing, the charge takes him at the landing's own low
      // point instead of letting him stand up first to crouch again.
      this.enter('charge','R_ANTIC_OLLIE_N_0_CYC');
      this.life.down = this.life.held = RIDE_LIFE.full; this.life.downSpeed = 0;
    } else if (this.phase === 'mount' || this.phase === 'dismount' || this.phase === 'land') {
      if (this.time >= clipDuration(this.clip!)-(this.phase==='mount'?this.mountStart:0)) {
        if (mounted && this.phase === 'mount' && charge) this.enter('charge','R_ANTIC_OLLIE_N_0_CYC');
        else if (mounted) this.ride();
        else {
          const alreadyRunning=this.phase==='dismount'&&this.dismountRunBlend>=1;
          this.enter('foot');
          // The live gait has already taken over; do not fade from a frozen
          // stride a second time or restart its phase at the clip boundary.
          if(alreadyRunning){this.fromPose=null;this.fade=1;}
        }
      }
    } else if (mounted) {
      if (this.phase === 'foot' || this.phase === 'air') this.ride();
      // The board is still coming round after a powerslide lets go. Keep both
      // shoes planted until the pose settles before starting another kick.
      const pushing = !parkHeld && !input.grabHeld && !p.fastSkate.active &&
        (this.speedRecoveryPush || !charge && input.moveY > .25 && !p.downhill?.weight);
      const pushSpeedAllowed = this.speedRecoveryPush || Math.abs(p.speed)<19;
      // Riding and charging are one body on the same springs: going from one
      // to the other is not a cut, so nothing is faded.
      if (parkHeld && this.phase !== 'ride') {
        const wasCharge = this.phase === 'charge';
        this.ride();
        if (wasCharge && legacySkateMotionReplay()) {this.fromPose = null; this.fade = 1;}
      } else if (charge && this.phase !== 'charge') {
        const riding = this.phase === 'ride';
        this.enter('charge','R_ANTIC_OLLIE_N_0_CYC');
        if (riding && legacySkateMotionReplay()) {this.fromPose = null; this.fade = 1;}
      } else if (!charge && this.phase === 'charge') {
        this.ride();
        if (legacySkateMotionReplay()) {this.fromPose = null; this.fade = 1;}
      }
      else if (pushing && pushSpeedAllowed && this.phase === 'ride') {
        this.pushFast = Math.abs(p.speed) > 10; this.enter('push-enter',this.pushName('INTO'));
      } else if (!pushing && (this.phase === 'push' || this.phase === 'push-enter')) {
        this.enter('push-recover','R_PUSH_H_N_OUT_MIDFRONT');
      } else if (this.phase === 'push-enter' && this.time >= clipDuration(this.clip!)) this.continuePush();
      else if (this.phase === 'push' && this.time >= clipDuration(this.clip!)) {
        if (pushing && pushSpeedAllowed) this.continuePush();
        else this.enter('push-recover','R_PUSH_H_N_OUT_MIDFRONT');
      } else if (this.phase === 'push-recover' && this.time >= clipDuration(this.clip!)) this.ride();
      else if (this.phase === 'ride' && this.sourceName !== rideNames[this.style]) this.ride();
    } else if (this.phase !== 'foot') this.enter('foot');

    // A rolling reversal can keep the same clip and clock, even mid-charge.
    // Carry the outgoing pose across when the phase did not start its own fade.
    if(stanceChanged && this.fade>0 && this.phase!=='foot') {
      this.startTransition(Boolean(this.groundPose) && this.enabled && this.nativeOwner===null &&
        Boolean(p.freeSkate) && Boolean(p.grounded) && this.phase!=='dismount' && this.phase!=='air');
    }
    // A buffered wallplant can ask for a half turn while the ollie is still
    // blending out of a side-on balance pose. Carry both outgoing samples
    // through that turn so the root blend cannot switch arcs at 180 degrees.
    let heading=this.heading;
    if (this.phase==='air' && this.poseYaw!==null && p.shopifyBoardWallPlant &&
        (p.wallPlantBufferT>0 || p.wallPlantStickT>0) && !p.grabSpinAngle) {
      heading=stepFacingYaw(this.poseYaw,heading,4*Math.PI*dt,this.sourceStance);
      if (this.fade<1 && this.popYaw===null) {
        const turn=new THREE.Quaternion().setFromAxisAngle(UP,heading-this.poseYaw);
        for (const pose of new Set([this.fromPose,this.fromPreviousPose])) if (pose) pose[0].q.premultiply(turn);
      }
    }
    // The controller turns his heading half round under a flipped stance (a landed half turn, a roll
    // back down a ramp), and the two stances are sampled from mirrored sources: the outgoing pose is
    // the same rider written the other way round. Write it this way round before it is blended from.
    const turned=stanceChanged&&this.poseYaw!==null&&this.phase!=='foot'?wrap(this.poseYaw-heading):0;
    if(Math.abs(turned)>Math.PI/2&&this.carried.length){
      for(const pose of new Set([this.fromPose,this.fromPreviousPose]))if(pose)this.turnRoot(pose,turned);
      this.drawRerooted();
    }
    if(previousOwner===LIP_OWNER&&p.lipCoolT>0&&this.phase==='air'&&this.fromPose&&this.body.parent){
      // Drop-in physics repositions the rider inside the pipe on release.
      // Keep the last two displayed poses on the coping in world space.
      const shift=p.prevPos.clone().sub(p.pos).applyQuaternion(this.body.parent.quaternion.clone().invert());
      for(const pose of new Set([this.fromPose,this.fromPreviousPose]))if(pose)pose[0].p.add(shift);
    }
    if(!mounted)this.previousFootSpeed=p.walkVelocity.length();
    if (this.phase === 'foot') {
      this.opacity(1);
      if(nativeLengths)applyDeformations(nativeLengths);
      this.blendTransition(dt,applyDeformations,heading);
      this.prepareMount(dt,applyDeformations);
      this.lastPose = this.capture();
      this.poseYaw=null;this.across=0;
      p.syncCharacterAppearance();
      return;
    }

    applyDeformations({});
    // Native skating adds a side-on root turn. Source hips already contain it.
    this.sourceFrame(heading);
    let sampleTime = this.time+(this.phase==='mount'?this.mountStart:0);
    const air = this.phase === 'air' ? skateAirMotion(
      Math.max(0, p.airborneT - (this.secondPopAt ?? 0)), p.vVel, p.launchVy, second) : null;
    if (air) sampleTime = clipDuration(this.clip!) * air.progress;
    const riding = this.phase === 'ride' || this.phase === 'charge';
    const sampleClip = () => {
      let scalars = this.retarget.apply(this.clip!,sampleTime,{travel:false,rest:false});
      if(air && air.catchWeight>0) {
        const airPose=this.capture(),airScalars=scalars;
        const weight=air.catchWeight;
        const land=this.clips.get(this.style==='Loose'?'L_LAND_HIGH_LOOSE_1_N':'L_LAND_HIGH_AGGR_1_N')!;
        scalars=this.retarget.apply(land,1.5*weight/land.fps,{travel:false,rest:false});
        this.blend(airPose,weight);
        for(const key of Object.keys(scalars))scalars[key]=THREE.MathUtils.lerp(airScalars[key]??1,scalars[key],weight);
      }
      if(air)poseSkateAir(this.retarget,this.sourceStance,air,scalars);
      return scalars;
    };
    const mountWeight = this.phase === 'mount' && charge ? smooth((clipDuration(this.clip!) - sampleTime) / .2) : 1;
    let scalars = riding ? this.sampleRide() : mountWeight < 1
      ? this.sampleRide({clip:this.clip!,time:sampleTime,weight:mountWeight}) : sampleClip();
    // A spun board air takes him across to his other stance as it goes round. The source is one rider
    // led by one foot, so the half turn he lands is not in it: turned half round as he stands, his head
    // would look back up the way he came and his chest be closed to where he is going, and the stance
    // he lands in was a different pose to be cut to at touchdown. So the same moment is sampled in his
    // other stance, stood where he will be when the turn is made, and he is taken from the one to the
    // other by the turn itself: square across his line at the quarter, in his landing stance at the half
    // (and back in his own at the full turn). His eyes and his shoulders come round with it.
    this.across = this.phase==='air' && this.carried.length ? (1-Math.cos(p.grabSpinAngle??0))/2 : 0;
    if(this.across>1e-4) {
      const own=this.capture(),ownScalars=scalars;
      this.sourceStance=-this.sourceStance as 1|-1;
      scalars=sampleClip();
      // (his deck is the other way round under that stance: Player turns it at the landing)
      this.retarget.board.rotateY(Math.PI);
      const other=this.capture();
      this.sourceStance=-this.sourceStance as 1|-1;
      this.carry(other,HALF_TURN);
      this.blend(other,0);this.blend(own,this.across);
      for(const key of Object.keys(scalars))scalars[key]=THREE.MathUtils.lerp(ownScalars[key]??1,scalars[key],this.across);
    }
    // Stance selects the rider's lead foot. Reverts and shove-its can turn the
    // physical deck independently. Turn it about its own normal so the source
    // pitch, foot placement and hand pickup still follow the sampled motion.
    this.retarget.board.rotateY(p.deckYawOffset);
    // Wheels spinning in goo: the deck's tail is out to one side and its nose is up, about its own axes (MudSpin).
    if(p.mudSlew||p.mudNose){this.retarget.board.rotateY(p.mudSlew);this.retarget.board.rotateX(-p.mudNose);}
    // ...and he fights it: arms up and out as they spin, the high one changing sides with the tail, thrown wider as
    // they bite; elbows in; head down over the deck and jerked up by the bite.
    if(p.mudRev||p.mudKick){
      const joint=(id:string)=>this.retarget.rig.jointsById.get(id)?.node;
      const wag=THREE.MathUtils.clamp(p.mudSlew/.13,-1,1),up=.30*p.mudRev+.38*p.mudKick;
      joint('shoulderLeft')?.rotateZ(up+.32*wag);joint('shoulderRight')?.rotateZ(-(up-.32*wag));
      joint('elbowLeft')?.rotateX(-.38*p.mudRev);joint('elbowRight')?.rotateX(-.38*p.mudRev);
      joint('head')?.rotateX(.24*p.mudRev-.28*p.mudKick);
    }
    // The shared profile adds a small, finite chest settle. Source limb stretch
    // stays intact, and no parent/skeleton squash is used.
    const wood = riding && !this.footworkBlend ? this.retarget.board.userData.woodCompression : null;
    if(!air) {
      const amplitude = characterElasticityAmplitudes(this.phase==='land'?'land':'skate')[0];
      const beat = this.phase==='land' ? -Math.sin(Math.min(1,this.time/clipDuration(this.clip!))*Math.PI*2)
        : this.phase==='mount' ? Math.sin(this.time/(clipDuration(this.clip!)-this.mountStart)*Math.PI*2) : 0;
      scalars['deform.torso.length'] = (1 + amplitude * beat) * (wood?.torso ?? 1);
    }
    const flat: FlatTransferPose | null = air || this.phase==='land' ? this.retarget.board.userData.flatTransfer : null;
    if (flat) {
      flatTransferLengths(flat, scalars, false);
      poseFlatTransfer(this.retarget.rig, this.sourceStance, flat, false);
    }
    applyDeformations(scalars);
    // Source samples carry their ground height, above the ground the root
    // stands him on: level, or as far onto the surface as the controller has
    // laid it (all the way in a park, once it has come round).
    const lie: THREE.Quaternion = p.rootSurfaceAlignment, stands = new THREE.Vector3(0,1,0).applyQuaternion(lie);
    if (air) {
      // A short transfer lands while the ollie still has its knees up.
      // Let the deck follow the transfer's reach before the wheels touch.
      this.retarget.board.position.y += air.lift * (flat?.gather ?? 1);
      this.rider.position.y -= .055 + air.bend;
    } else this.fitSourceContacts(stands, wood?.drop);
    // Terrain orientation belongs to the native support frame; do not tilt
    // on-foot pickup around a deck axis.
    if (mounted && this.phase!=='mount' && p.grounded && p.groundHit?.normal) {
      // The deck takes whatever of the ground the root has not: the turn from
      // where the root stands him to the surface under the wheels. Both are
      // world directions and the body hangs under the root, which faces the
      // other way round and may already lie on the slope, so the turn is
      // carried into the root's frame. Applied there as it stood in the world
      // it tipped the deck the wrong way down a street ramp, and stood it
      // back up level on every slope of a park.
      const normal = this.groundNormal.copy(p.groundHit.normal).normalize();
      const ground = new THREE.Quaternion().setFromUnitVectors(stands, normal).multiply(lie);
      const root = worldTurn(this.body.parent), fromRoot = root.clone().invert(), upright = lie.clone().invert().multiply(root);
      const inRoot = (world: THREE.Quaternion) => fromRoot.clone().multiply(world).multiply(upright);
      const turn = this.body.quaternion.clone();
      this.body.quaternion.premultiply(inRoot(ground));
      // The board takes the road as it comes. He takes it late: over the foot
      // of a ramp or a hump the deck tips under him and he comes round to it
      // after, where he used to be thrown over with it in a single frame.
      // (His lie is kept in the world, so the root coming round under him
      // is not a second change for him to follow.)
      if (!this.roadKnown) {this.road.copy(ground); this.roadKnown = true;}
      else this.road.slerp(ground, 1 - Math.exp(-Math.max(0, dt) * RIDE_LIFE.road));
      if (this.road.angleTo(ground) > 1e-4) {
        this.rider.quaternion.premultiply(this.body.quaternion.clone().invert().multiply(inRoot(this.road)).multiply(turn));
        // His soles go back onto the deck as it now lies.
        this.fitSourceContacts(normal, wood?.drop);
      }
    } else this.roadKnown = false;
    this.retarget.board.updateWorldMatrix(true,false);
    const mountBoard=this.phase==='mount'?this.retarget.board.matrixWorld.clone():null;
    const mountHips=mountBoard?this.retarget.rig.jointsById.get('hips')!.node.getWorldPosition(new THREE.Vector3()):null;
    if (loopEntry || startStanding) {this.fromPose = this.fromPreviousPose = null; this.fade = 1;}
    this.blendTransition(dt,applyDeformations,heading);
    // Body anticipation blends into the hop; the released board follows its
    // source path continuously instead of blending back through a carried pose.
    if(mountBoard&&mountHips){
      this.placeMountBoard(mountBoard,mountHips);
      // Retargeted contacts were solved before the outgoing running legs were
      // blended in. Refit the displayed soles as those source contacts take
      // ownership, otherwise a trailing heel passes through the visible deck.
      p.syncCharacterAppearance({upperArmRestAngleWeight:0});
    }
    this.fitEquipmentGround();
    if(this.phase==='dismount'&&nativePose&&nativeLengths) {
      const cue=dismountInkFrames[this.sourceName];
      const feetClear=this.time>=cue.feetClear/this.clip!.fps;
      if(feetClear&&(p.walkVelocity.length()>.15||this.dismountRunBlend>0))
        this.dismountRunBlend=Math.min(1,this.dismountRunBlend+Math.max(0,dt)/.18);
      const gait=smooth(this.dismountRunBlend);
      const upper=gait*smooth((this.time-cue.catch/this.clip!.fps)/.18);
      if(gait>0) {
        applyDeformations({});
        this.nodes.forEach((node,i)=>{
          if(node===this.retarget.board||node===this.boardMount)return;
          const weight=this.upperBodyNodes.has(node)?upper:gait;
          node.position.lerp(nativePose[i].p,weight);
          node.quaternion.slerp(nativePose[i].q,weight);
          node.scale.lerp(nativePose[i].s,weight);
        });
        const lengths=Object.fromEntries(ELASTIC_LENGTH_CONTROLS.map(([id])=>[id,
          THREE.MathUtils.lerp(scalars[id]??1,nativeLengths[id],id.startsWith('deform.leg.')?gait:upper)]));
        applyDeformations(lengths);
        this.fitSourceBoardGrip();this.fitEquipmentGround();
      }
    }
    if(nativePose&&nativeFeet&&nativeLengths){
      const sourceFeet=this.captureFootContacts();
      applyDeformations({});
      this.blend(nativePose,1-iceWeight);
      const lengths=Object.fromEntries(ELASTIC_LENGTH_CONTROLS.map(([id])=>
        [id,THREE.MathUtils.lerp(scalars[id]??1,nativeLengths[id],iceWeight)]));
      applyDeformations(lengths);
      this.boardSupport.setFromNormalAndCoplanarPoint(p.groundHit?.normal??new THREE.Vector3(0,1,0),p.pos);
      this.boardGroundLift=groundBoard(this.retarget.board,this.boardSupport,this.boardLift);
      this.fitBlendedFeet(sourceFeet,nativeFeet,iceWeight);
    }
    this.opacity(this.phase==='mount' && !p.steppingOntoPaddleboard ? smooth(this.time/.10)
      : this.phase==='dismount' ? smooth((clipDuration(this.clip!)-this.time)/.14) : 1);
    this.retarget.board.visible = true;
    // Contacts include the actual shoe size and limb proportions. Strip only
    // those editable offsets before storing the corrected animation pose.
    // Popping out of vert starts on planted feet. Keep those contacts
    // through the landing fold after the controller clears its air state.
    this.vertExit = air ? !!p.vertBoardRelease?.transferred : this.phase === 'land' && this.vertExit;
    const planted = this.vertExit ? 1 : air ? smooth(this.time / .085)
      : this.phase === 'land' ? 1 - smooth(this.time / .21) : 0;
    if (this.phase !== 'land' || (p.groundHit?.normal.y ?? 0) < .985) this.flatFeet = null;
    if (planted > 0) {
      if (!air && (flat || this.flatFeet)) {
        // The clip blend holds the outgoing pose for the first contact
        // frame. Absorb the impact after it, before solving both shoes.
        if (flat) this.rider.position.y -= flat.drop / this.bodyScale.y;
        // The source can still be in the air on a low hop. Seat all four
        // wheels in the actual support plane, retaining the rider's yaw.
        const board = this.retarget.board, frame = board.parent!, normal = p.groundHit.normal;
        const at = board.getWorldPosition(new THREE.Vector3());
        const local = normal.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(frame.matrixWorld).transpose()).normalize();
        const turn = new THREE.Quaternion().setFromUnitVectors(UP.clone().applyQuaternion(board.quaternion),local);
        board.quaternion.premultiply(turn);
        at.addScaledVector(normal, normal.dot(p.pos) - normal.dot(at));
        board.position.copy(frame.worldToLocal(at));
        board.updateWorldMatrix(false,false);
      }
      p.syncCharacterAppearance({upperArmRestAngleWeight:0});
      // Hold the contact marks through the hit. Ease back to the rolling
      // footwork before the final sole pass fits the curved grip.
      if (flat && this.flatFeet) this.fitBlendedFeet(this.captureFootContacts(), this.flatFeet, 1 - smooth((this.time - .21) / .19));
      fitAirFeet(this.retarget, planted, air ? air.tuck * smooth(this.fade) : 0, this.vertExit);
      if (flat && !air && !this.flatFeet) this.flatFeet = this.captureFootContacts();
    }
    const steppingOff=this.phase==='dismount'&&this.time<.8&&this.dismountRunBlend<1;
    if(steppingOff)p.syncCharacterAppearance({upperArmRestAngleWeight:0});
    if(mountBoard||steppingOff)this.fitEquipmentSoles();
    if(mountBoard || steppingOff || planted > 0)p.clearCharacterAppearance();
    this.lastPose = this.capture();
    this.poseYaw=heading;
    p.syncCharacterAppearance({upperArmRestAngleWeight:iceWeight*(p.characterUpperArmRestAngleWeight??0)});
  }

  private captureFootContacts(): FootContact[] {
    const board=this.retarget.board;
    board.updateWorldMatrix(true,true);
    // The scaled rig can shear an ankle's world matrix. Read its rotation
    // through the actual joints, in the same frame as the deck.
    const inverse=relativeRotation(board,this.body).invert();
    return (['Left','Right'] as const).map(side=>{
      const ankle=this.retarget.rig.jointsById.get(`ankle${side}`)!.node;
      const socket=ankle.getObjectByName(`socket-foot-${side.toLowerCase()}`)!;
      return {side,p:board.worldToLocal(socket.getWorldPosition(new THREE.Vector3())),
        q:inverse.clone().multiply(relativeRotation(ankle,this.body)).normalize()};
    });
  }

  /** Match a pair of shoe contacts or interpolate between two pairs. */
  private fitBlendedFeet(source:FootContact[],native=source,weight=1,fitSoles=false):void {
    const board=this.retarget.board,rig=this.retarget.rig;
    board.updateWorldMatrix(true,true);
    const boardQ=relativeRotation(board,this.body);
    for(let i=0;i<source.length;i++){
      const {side}=source[i],root=rig.jointsById.get(`hip${side}`)!.node,mid=rig.jointsById.get(`knee${side}`)!.node;
      const ankle=rig.jointsById.get(`ankle${side}`)!.node,socket=ankle.getObjectByName(`socket-foot-${side.toLowerCase()}`)!;
      const target=board.localToWorld(source[i].p.clone().lerp(native[i].p,weight));
      const orientation=boardQ.clone().multiply(source[i].q.clone().slerp(native[i].q,weight)).normalize();
      const pole=mid.getWorldPosition(new THREE.Vector3());
      // Reorienting a scaled shoe moves its sole socket. Iterate to contact,
      // rather than assuming three passes suffice at every blend fraction.
      for(let n=0;n<8;n++){
        ankle.quaternion.copy(relativeRotation(ankle.parent,this.body).invert()).multiply(orientation).normalize();
        ankle.updateWorldMatrix(true,true);
        const end=target.clone().sub(socket.getWorldPosition(new THREE.Vector3())).add(ankle.getWorldPosition(new THREE.Vector3()));
        solveTwoBoneIk({root,mid,end:ankle,target:end,pole,solveSpace:root.parent!,tolerance:.0005});
        ankle.quaternion.copy(relativeRotation(ankle.parent,this.body).invert()).multiply(orientation).normalize();
        ankle.updateWorldMatrix(true,true);
        // The two end poses clear the deck, but rotating the ankle between
        // them can bury a heel during a grab out of the transition.
        if (n === 0 && fitSoles) {
          const settings = board.userData.settings ?? skateboardSettings.value;
          // A vert grip starts on planted feet. Probe above the board too
          // so the rotating sole can close a gap in either direction.
          const reach = this.nativeOwner===GRAB_OWNER && this.p.vertAir && !this.p.specialGrab ? .05 : 0;
          let lift = 0;
          for (const part of ['sole', 'shoe', 'shoe-foxing']) {
            const mesh = ankle.getObjectByName(`${part}-${side.toLowerCase()}`) as THREE.Mesh | undefined;
            if (mesh) lift = Math.max(lift, skateShoeLift(mesh, board.matrixWorld, settings, .002 + reach));
          }
          if (lift > 0) target.addScaledVector(new THREE.Vector3().setFromMatrixColumn(board.matrixWorld, 1), lift - reach);
        }
        if(socket.getWorldPosition(new THREE.Vector3()).distanceToSquared(target)<.0005**2)break;
      }
      this.iceFootError=Math.max(this.iceFootError,socket.getWorldPosition(new THREE.Vector3()).distanceTo(target));
    }
  }

  /** Last pass on the displayed shoes. Blending a running stride back into
   * the source contacts can leave a heel inside the board even while the
   * ankle socket clears it. Keep the pelvis arc and fit only the two legs. */
  private fitEquipmentSoles(interpolated=false): void {
    const rt=this.retarget, rig=rt.rig, board=rt.board;
    if(!interpolated&&(this.phase==='charge'||this.phase==='ride')){
      this.boardSupport.setFromNormalAndCoplanarPoint(this.p.groundHit?.normal??UP,this.p.pos);
      groundBoard(board,this.boardSupport,this.boardLift);
    }
    board.updateWorldMatrix(true,false);
    const inverse=board.matrixWorld.clone().invert();
    const settings=board.userData.settings??skateboardSettings.value, scale=settings.overallScale;
    const mount=!interpolated&&this.phase==='mount', pickup=this.phase==='dismount';
    const normal=mount?new THREE.Vector3(0,1,0).applyQuaternion(relativeRotation(board,this.body)):null;
    const release=pickup?dismountInkFrames[this.sourceName].feetClear/this.clip!.fps:0;
    // Lift out of a planted stride under the ink. Let the feet leave the
    // tipping board as it is picked up, then settle onto the pavement.
    const raise=mount&&this.clearingDeck ? smooth((this.time+.015)/.075)
      : pickup ? 1-smooth((this.time-release-.03)/.10) : 1;
    const floorWeight=pickup?(1-smooth((this.time-.6)/.2))*(1-smooth(this.dismountRunBlend)):0;
    const place=mount?smooth(this.time/.15):0;
    const catchWeight=mount ? smooth((this.time-.09)/.09) : interpolated||pickup||this.footworkBlend>0 ? 0 : 1;
    // Extra clearance for the rotating deck, including between fixed ticks.
    const margin=interpolated ? (this.phase==='ride' ? .003 : .0015)
      : .003+(mount ? .009*(1-place) : pickup ? .008*smooth((this.time-.12)/.10) : this.footworkBlend*.004);
    const reach=mount ? .38-.36*place : pickup ? .10 : .008;
    const ceiling=(settings.boardToGroundDistance+Math.max(settings.noseKickRise,settings.tailKickRise)+settings.concaveDepth)*scale+margin;
    const point=new THREE.Vector3(),toDeck=new THREE.Matrix4();
    let covered=false;
    for(const side of ['Left','Right'] as const){
      // During the last step to a stand the free shoe crosses the
      // tapered tail. A rectangular corner would hold it up an extra tick.
      const stepping=this.phase==='ride'&&this.footworkBlend>0&&
        side!==(this.p.stance===DEFAULT_SKATE_STANCE?'Left':'Right');
      if(interpolated&&this.phase==='ride'&&!stepping)continue;
      const root=rig.jointsById.get('hip'+side)!.node, mid=rig.jointsById.get('knee'+side)!.node;
      const end=rig.jointsById.get('ankle'+side)!.node;
      const orientation=relativeRotation(end,this.body);
      const align=()=>end.quaternion.copy(relativeRotation(end.parent,this.body).invert()).multiply(orientation).normalize();
      if(normal){
        const up=new THREE.Vector3(0,1,0).applyQuaternion(orientation);
        const flat=new THREE.Quaternion().setFromUnitVectors(up,normal).multiply(orientation);
        orientation.slerp(flat,place*.65);
        align();
      }
      let rise=-Infinity, floor=0;
      for(const part of ['sole','shoe','shoe-foxing']){
        const mesh=end.getObjectByName(`${part}-${side.toLowerCase()}`) as THREE.Mesh|undefined;
        if(!mesh)continue;
        mesh.updateWorldMatrix(true,false);
        const vertices=mesh.geometry.attributes.position;
        toDeck.multiplyMatrices(inverse,mesh.matrixWorld);
        for(let i=0;i<vertices.count;i++){
          point.fromBufferAttribute(vertices,i).applyMatrix4(toDeck);
          // Most of the shoe is above even the highest possible kick.
          if(!floorWeight&&ceiling-point.y<=rise)continue;
          const width=stepping ? evaluateSkateboardHalfWidth(settings,
            2*point.z/(scale*(settings.deckNoseLength+settings.deckTailLength))) : settings.deckHalfWidth;
          const dx=Math.max(0,Math.abs(point.x)-width*scale);
          const dz=Math.max(0,point.z-settings.deckNoseLength*scale,-point.z-settings.deckTailLength*scale);
          // Extend the surface softly off its edges so an approaching heel
          // clears the rim before the first vertex crosses it.
          const outside=(dx*dx+dz*dz)/reach;
          if(ceiling-point.y-outside>rise){
            const top=(settings.boardToGroundDistance+evaluateSkateboardSurfaceHeight(settings,point.x/scale,point.z/scale))*scale;
            rise=Math.max(rise,top+margin-point.y-outside);
          }
          if(floorWeight)floor=Math.max(floor,.002-this.boardSupport.distanceToPoint(point.applyMatrix4(board.matrixWorld)));
        }
      }
      if(!Number.isFinite(rise))continue;
      if(rise<0)rise=Math.max(rise,mount?-.1:-.03)*catchWeight;
      if(mount&&rise*(1-raise)>.002)covered=true;
      if(Math.abs(rise*raise)<.0001&&floor<=0)continue;
      const target=end.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
      target.y+=rise*raise;
      target.applyMatrix4(board.matrixWorld);
      if(floorWeight)target.addScaledVector(this.boardSupport.normal,floor*floorWeight);
      const pole=this.contactPole(root,mid,end);
      solveTwoBoneIk({root,mid,end,target,pole,solveSpace:root.parent!,tolerance:.0005});
      align();
    }
    if(mount)this.clearingDeck=covered;
  }

  /** A nearly straight leg has no reliable knee pole. During mounting
   * use its anatomical forward direction to steady the bend, including
   * the second solve when the board has to clear the pavement. */
  private contactPole(root:THREE.Object3D,mid:THREE.Object3D,end:THREE.Object3D):THREE.Vector3 {
    const pole=mid.getWorldPosition(new THREE.Vector3());
    if(this.phase!=='mount')return pole;
    const hip=root.getWorldPosition(new THREE.Vector3());
    const chord=end.getWorldPosition(new THREE.Vector3()).sub(hip).normalize();
    const bend=pole.sub(hip).projectOnPlane(chord);
    const forward=new THREE.Vector3(0,0,1).applyQuaternion(relativeRotation(root)).projectOnPlane(chord).normalize();
    bend.addScaledVector(forward,Math.max(0,.09-bend.dot(forward)));
    return bend.normalize().add(hip);
  }

  private fitEquipmentGround(): void {
    this.boardGroundLift=0;
    const p=this.p;
    if(!p.grounded || (this.phase!=='mount'&&this.phase!=='dismount'))return;
    this.boardSupport.setFromNormalAndCoplanarPoint(p.groundHit?.normal ?? new THREE.Vector3(0,1,0),p.pos);
    this.boardGroundLift=groundBoard(this.retarget.board,this.boardSupport,this.boardLift);
    if(this.boardGroundLift<=0)return;
    const rt=this.retarget,rig=rt.rig;
    const src=(name:string)=>new THREE.Vector3(...rt.sampled[rt.data.bones.findIndex(b=>b.name===name)].slice(0,3));
    const sourceBoard=src('SKATEBOARD_ROOT');
    // Carry only existing contacts along with the board. The other planted
    // foot and the torso keep their source pose; never lift the whole rider.
    const hands=(['Left','Right'] as const).map(side=>({side,d:src(side==='Left'?'LEFTHAND':'RIGHTHAND').distanceTo(sourceBoard)}));
    const nearest=hands.sort((a,b)=>a.d-b.d)[0];
    const grip=smooth((sourceBoard.y-.24)/.22)*(1-smooth((nearest.d-.18)/.20));
    const follow=(side:'Left'|'Right',arm:boolean,weight:number)=>{
      if(weight<.001)return;
      const root=rig.jointsById.get(`${arm?'shoulder':'hip'}${side}`)!.node;
      const mid=rig.jointsById.get(`${arm?'elbow':'knee'}${side}`)!.node;
      const end=rig.jointsById.get(`${arm?'wrist':'ankle'}${side}`)!.node;
      const orientation=relativeRotation(end,this.body);
      const target=end.getWorldPosition(new THREE.Vector3()).addScaledVector(this.boardLift,weight);
      const pole=arm?mid.getWorldPosition(new THREE.Vector3()):this.contactPole(root,mid,end);
      solveTwoBoneIk({root,mid,end,target,pole,solveSpace:root.parent!,tolerance:.001});
      end.quaternion.copy(relativeRotation(end.parent,this.body).invert()).multiply(orientation).normalize();
      end.updateWorldMatrix(false,true);
    };
    follow(nearest.side,true,grip);
    for(const side of ['Left','Right'] as const){
      const foot=src(side==='Left'?'LEFTFOOT':'RIGHTFOOT').sub(sourceBoard);
      const deck=this.sourceDeckContact(sourceBoard.y,foot);
      follow(side,false,deck);
    }
  }

  private sourceDeckContact(boardHeight:number,foot:THREE.Vector3):number {
    // In the step-on clips the rear ankle is outside the deck while the sole
    // reaches across it. An ankle-only width test misread this as a ground
    // contact and pulled the planted shoe underneath the deck.
    const width=this.phase==='mount'?.17:.095;
    const onDeck=this.phase==='dismount'?1-smooth((boardHeight-.1)/.26):1-smooth((boardHeight-.16)/.16);
    return onDeck*(1-smooth((Math.abs(foot.x)-width)/.065))*(1-smooth((foot.y-.13)/.10));
  }

  private fitSourceBoardGrip(): void {
    if(this.clip?.bank!=='OffBoard')return;
    const rt=this.retarget,src=(name:string)=>new THREE.Vector3(...rt.sampled[rt.data.bones.findIndex(b=>b.name===name)].slice(0,3));
    const sourceBoard=src('SKATEBOARD_ROOT');
    // Re-evaluate the hand after blending into locomotion. The board follows
    // its pickup hand, while the live gait keeps ownership of both legs.
    const hands=[['LEFTHAND','wristLeft'],['RIGHTHAND','wristRight']] as const;
    const nearest=hands.map(([s,t])=>({s,t,d:src(s).distanceTo(sourceBoard)})).sort((a,b)=>a.d-b.d)[0];
    const grip=smooth((sourceBoard.y-.24)/.22)*(1-smooth((nearest.d-.18)/.20));
    if(grip>0) {
      const hand=rt.rig.jointsById.get(nearest.t)!.node.getWorldPosition(new THREE.Vector3());
      const desired=this.body.worldToLocal(hand).sub(src(nearest.s).sub(sourceBoard).multiplyScalar(rt.translationScale));
      rt.board.position.lerp(desired,grip);rt.board.updateWorldMatrix(true,true);
    }
  }

  /** `up` is the ground he stands on as the pose now lies: a foot the source
   * has on the ground goes to that plane through the rider's place, and the
   * pelvis is lowered along it. World up is only that ground on the flat. */
  private fitSourceContacts(up: THREE.Vector3, drop = 0): void {
    const rt=this.retarget, rig=rt.rig, samples=rt.sampled, data=rt.data;
    const src=(name:string)=>new THREE.Vector3(...samples[data.bones.findIndex(b=>b.name===name)].slice(0,3));
    const sourceBoard=src('SKATEBOARD_ROOT'), board=rt.board;
    this.body.updateWorldMatrix(true,true);
    this.fitSourceBoardGrip();
    const contacts=(['Left','Right'] as const).map(side=>{
      const source=src(side==='Left'?'LEFTFOOT':'RIGHTFOOT').sub(sourceBoard);
      const ankle=rig.jointsById.get(`ankle${side}`)!.node;
      const socket=ankle.getObjectByName(`socket-foot-${side.toLowerCase()}`)!;
      const position=socket.getWorldPosition(new THREE.Vector3());
      const local=board.worldToLocal(position.clone());
      const settings=skateboardSettings.value,scale=settings.overallScale;
      const deck=this.sourceDeckContact(sourceBoard.y,source);
      const footHeight=sourceBoard.y+source.y;
      // A foot passing the rising tail is still in flight. Blend pavement
      // support in on the descent so the hips do not snap down at pickup.
      const ground=(1-deck)*(this.phase==='dismount'
        ? smooth((this.time-.31)/.12)*(1-smooth((footHeight-.1)/.24))
        : 1-smooth((footHeight-.12)/.11));
      const weight=deck+ground;
      const height=(settings.boardToGroundDistance+evaluateSkateboardSurfaceHeight(settings,local.x/scale,local.z/scale))*scale;
      const grounded=position.clone().addScaledVector(up,.005-position.clone().sub(this.p.pos).dot(up));
      const target=grounded.lerp(board.localToWorld(local.clone().setY(height)),deck/Math.max(.001,weight));
      return {side,ankle,socket,position,target,weight};
    });
    const supported=contacts.filter(c=>c.weight>.001);
    if(!supported.length)return;
    // Lower the pelvis as one translation before the per-leg solve. No leg
    // length scaling or whole-character compression is needed to meet the deck.
    const correction=supported.reduce((sum,c)=>sum+c.target.clone().sub(c.position).dot(up)*c.weight,0)/Math.max(1,supported.reduce((sum,c)=>sum+c.weight,0));
    // Give at the knees while the feet still solve to their original marks.
    this.rider.position.y+=THREE.MathUtils.clamp((correction-drop)/this.bodyScale.y,-.28,.16);
    this.body.updateWorldMatrix(true,true);
    for(const c of supported) {
      const root=rig.jointsById.get(`hip${c.side}`)!.node, mid=rig.jointsById.get(`knee${c.side}`)!.node;
      const rootQ=root.quaternion.clone(),midQ=mid.quaternion.clone(),ankleQ=c.ankle.quaternion.clone();
      const endQ=relativeRotation(c.ankle,this.body);
      const pole=this.contactPole(root,mid,c.ankle);
      for(let i=0;i<3;i++) {
        c.ankle.quaternion.copy(relativeRotation(c.ankle.parent,this.body).invert()).multiply(endQ).normalize();
        c.ankle.updateWorldMatrix(true,true);
        const target=c.target.clone().sub(c.socket.getWorldPosition(new THREE.Vector3())).add(c.ankle.getWorldPosition(new THREE.Vector3()));
        solveTwoBoneIk({root,mid,end:c.ankle,target,pole,solveSpace:root.parent!,tolerance:.001});
      }
      c.ankle.quaternion.copy(relativeRotation(c.ankle.parent,this.body).invert()).multiply(endQ).normalize();
      root.quaternion.slerp(rootQ,1-c.weight);mid.quaternion.slerp(midQ,1-c.weight);c.ankle.quaternion.slerp(ankleQ,1-c.weight);
    }
  }

  get diagnostics() {
    const p=this.p;
    return {phase:this.phase, source:this.sourceName, time:+this.time.toFixed(3), fade:+this.fade.toFixed(3),
      enabled:this.enabled, nativeOwner:this.nativeOwner, speed:+p.speed.toFixed(3), grounded:p.grounded, mounted:p.freeSkate,
      speedRecoveryPush:this.speedRecoveryPush,
      iceBlend:+smooth(this.iceBlend).toFixed(4),iceFootError:+this.iceFootError.toFixed(5),
      sourceStance:this.sourceStance,across:+this.across.toFixed(4),dismountRunBlend:+smooth(this.dismountRunBlend).toFixed(4),
      mountPreparation:+this.mountPreparation.toFixed(4),mountProgress:+this.mountProgress.toFixed(4),mountSourceStart:this.phase==='mount'?this.mountStart:0,
      boardVisible:this.retarget.board.visible, boardGroundLift:+this.boardGroundLift.toFixed(4), position:p.pos.toArray(), visits:Object.fromEntries(this.visits)};
  }
}
