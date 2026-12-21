import { skateGrabTweak } from './skateGrabMotion';
import * as THREE from 'three';
import { solveTwoBoneIk } from './animation/ik';
import { GRAB_CONTACTS, GRIND_CONTACTS, LIP_CONTACTS, skateContactBounce, sampleDeckTrick, sampleBackflip, sampleFootFlip, sampleImpossible, tornadoTuck, type DeckTrickKind, type GrabTrickKind, type GrindStyle, type LipStyle } from './skateTricks';
import { DEFAULT_SKATEBOARD_SETTINGS, type SkateboardSettingsValue } from './skateboard/settings';
import { evaluateSkateboardHalfWidth, evaluateSkateboardSurfaceHeight } from './skateboard/model';
import { groundSpinArm, type GroundSpinMotion } from './skateGroundSpin';
import type { CharacterInteractionBounds } from './character/interactionBounds';
import type { Rail } from './rails';
import type { SpineTransferMotion, VertAirPose } from './vertSkateMotion';
import { SkateBodySpring, skateOlliePitch, sampleSkateRevert } from './skateBodyMotion';
import type { SkateCratePose, skateWoodCompression } from './skateCrateMotion';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const clamp = THREE.MathUtils.clamp;
const smooth = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const LIP_CATCH_SECONDS = .18;
type Limb = { root: THREE.Object3D; mid: THREE.Object3D; end: THREE.Object3D; socket: THREE.Object3D };

/** Minimum rise in deck space for the visible shoe to clear the curved grip. */
export function skateShoeLift(mesh: THREE.Mesh, deck: THREE.Matrix4, s: SkateboardSettingsValue, margin: number): number {
  mesh.updateWorldMatrix(true, false);
  const toDeck = new THREE.Matrix4().copy(deck).invert().multiply(mesh.matrixWorld);
  const scale = s.overallScale, point = new THREE.Vector3();
  const vertices = mesh.geometry.attributes.position;
  let lift = 0;
  for (let j = 0; j < vertices.count; j++) {
    point.fromBufferAttribute(vertices, j).applyMatrix4(toDeck);
    if (Math.abs(point.x) > s.deckHalfWidth * scale || point.z < -s.deckTailLength * scale || point.z > s.deckNoseLength * scale) continue;
    const top = (s.boardToGroundDistance + evaluateSkateboardSurfaceHeight(s, point.x / scale, point.z / scale)) * scale;
    lift = Math.max(lift, top + margin - point.y);
  }
  return lift;
}

export interface SkatePoseInput {
  dt: number; time: number; active: boolean; grounded: boolean; stance: number;
  yaw: number; deckYaw: number; speed: number; charge: number; balance: number;
  verticalVelocity?: number; launchVelocity?: number; mount?: number;
  /** The rider and deck pitch together about this world-space axis. */
  launchTurn?: { progress: number; axis: THREE.Vector3 };
  groundSpin?: GroundSpinMotion | null;
  cratePose?: SkateCratePose | null;
  woodCompression?: ReturnType<typeof skateWoodCompression>;
  handMeasure?: CharacterInteractionBounds;
  groundNormal?: THREE.Vector3;
  iceBrace?: number; // cosmetic knee bend; sole targets remain unchanged
  vertPump?: number;
  pressure?: number; // changing load on the legs under a tow, on a rail or on a transition
  spineTransfer?: SpineTransferMotion | null;
  /** The world axis a spine transfer turns about, in the sense of the turn:
   * what his head looks round and his freed arms stand off about. */
  spineAxis?: THREE.Vector3 | null;
  /** The loose body of a vert air with nothing asked of it. */
  vertAir?: VertAirPose | null;
  /** Over an unpaired lip, with both soles still on the deck. */
  vertExit?: boolean;
  manual: number; grab: GrabTrickKind; grabWeight: number;
  kiteIndy?: boolean;
  grind: GrindStyle | null; rail: Rail | null; railT: number; railDir: number; railSeat?: number;
  crossDir: number; approachSide: number; crookedSide: number;
  darkslide: boolean; ollie: boolean; flip: DeckTrickKind | null;
  nineHundred?: boolean;
  revert?: ReturnType<typeof sampleSkateRevert> | null;
  revertSign?: number;
  flipProgress: number; specialFlip: boolean; lip: LipStyle | null;
  /** SET TO DROP IN, at a coping he rolled up to along the deck. `set` (0..1):
   * the trailing truck at the edge, that end's tail down on the deck behind it
   * and the leading end up over the drop, his weight over his back foot.
   * `lean` (0..1): his weight going forward over the front foot, the way it
   * does as the nose is pushed down and in. `toward`: 1 with the pipe ahead of
   * him, -1 with it behind (he is rolling back off the coping): the end of the
   * deck that is out over the drop stays the one that is up. */
  dropIn?: { set: number; lean: number; toward?: number };
  coping?: { center: THREE.Vector3; normal: THREE.Vector3 };
  wallWeight: number; wallNormal: THREE.Vector3; wallForward: THREE.Vector3;
  wallDistance?: number; wallLoad?: number;
  /** The wallplant's perch on a deck slapped flat on a wall, all in the world.
   * The deck is pinned at `wallSpot` (the body's own point against that wall)
   * instead of following the body. `wallCrouch` (0..1) seats the hips
   * `wallSeat` from the point midway between the soles and points the knees
   * along `wallKnees`, splayed toward each end of the deck; `wallTurn` is a
   * turn of the whole body, already weighted. */
  /** The deck taken up in his hand (the clamber over a rail, which he does as he would on foot with the
   * board carried). `weight` 0..1 puts the deck at `position` and `rotation` in the world and not where it
   * rides. `offDeck` 0..1 lets go of everything the deck holds: his soles are not solved onto it and his
   * hips are not seated over it (at 1 this layer places the deck and nothing else). `lift` (m) raises the
   * deck where it rides: it is under his feet in the air as he comes down, and lands with him; while it
   * is, his hips are seated over it at `seatY` (a world height, by `seatWeight` 0..1) and not at the
   * ride's own height, so his legs are as bent as the fall has them. `freeFeet`: while they are off it his
   * feet are turned as the rest of him has them, and not to the top of a deck that is not under them. */
  carry?: { weight: number; offDeck: number; lift: number; seatY: number; seatWeight: number; position: THREE.Vector3; rotation: THREE.Quaternion; freeFeet?: boolean } | null;
  /** Fit the planted shoes to the curved grip as they catch the tossed deck. */
  metalLanding?: boolean;
  /** More knee than the ride has by itself (0..1 or so; a little under 0 stands him taller): the sink
   * before he goes for a bar and the give and rebound as he comes down on the deck after it. */
  crouch?: number;
  wallSpot?: THREE.Vector3;
  wallCrouch?: number;
  wallSeat?: THREE.Vector3;
  wallKnees?: THREE.Vector3;
  wallTurn?: THREE.Quaternion;
}

/** Final contact layer for the procedural skater. Physics never reads it.
 * Board transforms live in an un-stretched frame; endpoints use measured rig
 * lengths. This keeps the same contacts after character/board lab edits. */
/** A spine transfer's own stance, in the rig's terms (see SpineTransferMotion).
 * Knee flex, radians: `crouch` from the lip to the far wall, `small` more as
 * he makes himself small, `reach` less with his legs gone out for the wall,
 * and `ball` in the grab (hips down on the deck, knees by his chest: the
 * same grab stands a good deal taller as a trick). `splay` is how much wider
 * apart his knees go, metres at the pole, with `open` more on the approach
 * so the shins open towards each truck before contact. `waist` is the fold at the waist in
 * that ball and `lift` the metres more the board is brought up to him. Out of
 * the grab he is folded `waistLean` at the waist and `lean` at the back
 * (`fold` more as he tucks), his arms `armOut` off his sides, `armFore`
 * forward and bent `elbow` (radians). When the far wall has him his knees
 * take up `absorb` more and come back out of it, over the `fade` seconds the
 * stance is given back in. */
export const SPINE_TRANSFER_STANCE = {crouch:1.53,small:.25,reach:.06,ball:2.15,splay:.30,open:.24,waist:.90,lift:.28,
  waistLean:.55,lean:.18,fold:.20,armOut:.40,armFore:.15,elbow:.35,absorb:.34,fade:.22} as const;
function fadedTransfer(m:SpineTransferMotion,w:number):SpineTransferMotion {
  return {...m,grab:0,crouch:m.crouch*w,tuck:m.tuck*w,reach:m.reach*w,rebound:m.rebound*w,head:m.head*w,arms:[m.arms[0]*w,m.arms[1]*w],busy:m.busy*w,hold:m.hold*w};
}

export class SkateAnimation {
  readonly boardMount: THREE.Group;
  private feet: [Limb, Limb] | null;
  private hands: [Limb, Limb] | null;
  private hips: THREE.Object3D | undefined;
  private spine: THREE.Object3D | undefined;
  private spineRest = new THREE.Quaternion();
  private waist: THREE.Object3D | undefined;
  private waistRest = new THREE.Quaternion();
  private waistBefore: THREE.Quaternion | null = null;
  private head: THREE.Object3D | undefined;
  private chest: THREE.Object3D | undefined;
  private spineBefore: THREE.Quaternion | null = null;
  // Joints the vert air and the spine transfer turn in the world. The legacy
  // pose writes only some of their angles, so each is put back before it runs.
  private chestBefore: THREE.Quaternion | null = null;
  private headBefore: THREE.Quaternion | null = null;
  private neckBefore: THREE.Quaternion | null = null;
  private armBefore: [THREE.Quaternion | null, THREE.Quaternion | null] = [null, null];
  private tuckElbowsBefore: THREE.Quaternion[] | null = null;
  // The transfer last drawn: it is given back over a moment once the far wall has him, not in a frame.
  private transferLast: SpineTransferMotion | null = null;
  private transferAxis = new THREE.Vector3();
  private transferFade = 0;
  private key = '';
  private age = 0;
  private airAge = 0;
  private footFlipAir = false;
  private shoveDeckYaw:number|null = null;
  private deckCaught = false;
  private impossibleActive = false;
  private wasGrounded = true;
  private bounceAge = 1;
  private pitch = 0;
  private grindYaw = 0;
  private supportZ = 0;
  private supportY = 0;
  private lastActive = false;
  private lipEntryP = new THREE.Vector3();
  private lipEntryQ = new THREE.Quaternion();
  private coping: SkatePoseInput['coping'];
  private copingAge = 1;
  private darkWeight = 0;
  private darkExitOffset = new THREE.Vector3();
  private darkPop = 0;
  private locomotionWeight = 0;
  private manualWeight = 0;
  private manualBalance = 0;
  private bodySpring = new SkateBodySpring();
  private frame = new THREE.Quaternion();
  private boardQ = new THREE.Quaternion();
  private boardP = new THREE.Vector3();
  private up = new THREE.Vector3();
  private forward = new THREE.Vector3();
  private right = new THREE.Vector3();
  private support = new THREE.Vector3();
  private temp = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private matrix = new THREE.Matrix4();
  private turnAxis = new THREE.Vector3();
  private turnQ = new THREE.Quaternion();
  private turnMatrix = new THREE.Matrix4();
  // Working storage for `solve` and the sole-plane fit. A limb is solved a
  // couple of hundred passes a step: nothing in there is allocated per pass.
  private alignUp = new THREE.Vector3();
  private alignAhead = new THREE.Vector3();
  private alignNormal = new THREE.Vector3();
  private alignForward = new THREE.Vector3();
  private alignRight = new THREE.Vector3();
  private alignLinear = new THREE.Matrix3();
  private alignMatrix = new THREE.Matrix4();
  private solvePath: THREE.Object3D[] = [];
  private solveDesired = new THREE.Quaternion();
  private solveFrameDesired = new THREE.Quaternion();
  private solveChain = new THREE.Quaternion();
  private solveTurn = new THREE.Quaternion();
  private solveUp = new THREE.Vector3();
  private solveAhead = new THREE.Vector3();
  private solveGoal = new THREE.Vector3();
  private solveSocket = new THREE.Vector3();
  private solveEndpoint = new THREE.Vector3();
  private solveWrist = new THREE.Vector3();
  private solveFrom = new THREE.Vector3();
  private solveTo = new THREE.Vector3();
  private solveRootTo = new THREE.Vector3();
  private solveInverse = new THREE.Matrix4();
  private solveRootInverse = new THREE.Matrix4();
  // The Euler mirror of the three solved joints, held off while they turn.
  private heldQuaternions: THREE.Quaternion[] = [];
  private heldMirrors: Array<() => void> = [];
  private heldWritten = [false, false, false];
  private readonly heldMarks = [0, 1, 2].map(i => () => { this.heldWritten[i] = true; });

  constructor(private group: THREE.Group, private body: THREE.Group,
    private rider: THREE.Group, private board: THREE.Group) {
    this.boardMount = body.getObjectByName('skateboard-scale-compensation') as THREE.Group ?? new THREE.Group();
    this.boardMount.name = 'skateboard-scale-compensation';
    body.add(this.boardMount);
    this.boardMount.add(board);
    const limb = (side: string, arm: boolean): Limb | null => {
      const names = arm ? [`shoulder-${side}`, `elbow-${side}`, `wrist-${side}`, `socket-grip-${side}`]
        : [`hip-${side}`, `knee-${side}`, `ankle-${side}`, `socket-foot-${side}`];
      const nodes = names.map(name => rider.getObjectByName(name));
      return nodes.every(Boolean) ? { root: nodes[0]!, mid: nodes[1]!, end: nodes[2]!, socket: nodes[3]! } : null;
    };
    // Stance +1: anatomical right is the leading side in this rig.
    const lf = limb('right', false), rf = limb('left', false);
    const lh = limb('right', true), rh = limb('left', true);
    this.feet = lf && rf ? [lf, rf] : null;
    this.hands = lh && rh ? [lh, rh] : null;
    this.hips = rider.getObjectByName('hips');
    this.spine = rider.getObjectByName('spine');
    if(this.spine)this.spineRest.copy(this.spine.quaternion);
    this.waist = rider.getObjectByName('torso-root');
    if(this.waist)this.waistRest.copy(this.waist.quaternion);
    this.head = rider.getObjectByName('head');
    this.chest = rider.getObjectByName('chest');
  }

  reset(): void { this.impossibleActive=false; this.deckCaught=false; this.shoveDeckYaw=null; this.footFlipAir=false; this.key = ''; this.lastActive = false; this.coping=undefined;this.copingAge=1;this.age = this.airAge = this.darkWeight = this.darkPop = this.locomotionWeight = this.manualWeight = this.manualBalance = 0; this.darkExitOffset.set(0,0,0); this.bounceAge = 1; this.wasGrounded = true; this.bodySpring.reset(); this.transferLast = null; this.transferFade = 0; }

  /** Restore the legacy sibling frame before it authors its fallback pose. */
  prepare(): void {
    if (this.spine && this.spineBefore) this.spine.quaternion.copy(this.spineBefore);
    if (this.waist && this.waistBefore) this.waist.quaternion.copy(this.waistBefore);
    this.spineBefore = null;
    this.waistBefore = null;
    if (this.chest && this.chestBefore) this.chest.quaternion.copy(this.chestBefore);
    if (this.head && this.headBefore) this.head.quaternion.copy(this.headBefore);
    for (const i of [0, 1] as const) if (this.hands && this.armBefore[i]) this.hands[i].root.quaternion.copy(this.armBefore[i]!);
    if (this.hands && this.tuckElbowsBefore) {
      for (const i of [0, 1]) this.hands[i].mid.quaternion.copy(this.tuckElbowsBefore[i]);
      this.tuckElbowsBefore = null;
    }
    if (this.head?.parent && this.neckBefore) this.head.parent.quaternion.copy(this.neckBefore);
    this.chestBefore = this.headBefore = this.neckBefore = null;
    this.armBefore = [null, null];
    this.boardMount.scale.setScalar(1);
    this.board.scale.set(1 / 1.18, 1 / 1.36, 1 / 1.18);
  }

  private worldRotation(node: THREE.Object3D, rotation: THREE.Quaternion, orientationFrame?:THREE.Object3D, surfaceAligned=false): void {
    if(surfaceAligned){
      node.parent!.updateWorldMatrix(true,false);
      this.alignInParent(node,this.alignUp.copy(Y).applyQuaternion(rotation),this.alignAhead.copy(Z).applyQuaternion(rotation));
      return;
    }
    if(orientationFrame){
      const desired=this.rotationOf(orientationFrame).invert().multiply(rotation);
      const chain=new THREE.Quaternion();
      for(let parent=node.parent;parent&&parent!==orientationFrame;parent=parent.parent)chain.premultiply(parent.quaternion);
      node.quaternion.copy(chain.invert()).multiply(desired).normalize();
      return;
    }
    // Against the joints above it, never against the parent's world matrix: a
    // knee's is sheared, and reading a rotation out of it put the sole on one
    // of two attitudes some ten degrees apart, chosen by a branch (rotationOf).
    node.quaternion.copy(this.rotationOf(node.parent!,this.q).invert()).multiply(rotation).normalize();
  }

  /** Lay a joint's own plane on a plane given in the world: `up` its normal,
   * `ahead` its heading. A plane normal transforms by the inverse transpose,
   * not the world quaternion, which preserves the sole plane through
   * independently scaled legs. The parent's world matrix has to be current. */
  private alignInParent(node: THREE.Object3D, up: THREE.Vector3, ahead: THREE.Vector3): void {
    const parent=node.parent!.matrixWorld;
    const normal=this.alignNormal.copy(up).applyMatrix3(this.alignLinear.setFromMatrix4(parent).transpose()).normalize();
    const forward=this.alignForward.copy(ahead).transformDirection(this.alignMatrix.copy(parent).invert());
    const right=this.alignRight.copy(normal).cross(forward).normalize();forward.crossVectors(right,normal).normalize();
    node.quaternion.setFromRotationMatrix(this.alignMatrix.makeBasis(right,normal,forward));
  }

  /** A node's rotation in the world as its joints give it: every turn from the
   * root down to it, multiplied out. It is never read back out of a world
   * matrix. Under the rider's cartoon proportions (1.18 × 1.36 × 1.18) a
   * bone's world matrix is sheared and has no one rotation to give: taking it
   * apart answers differently on each branch of the conversion, and a side-on
   * hang (a quarter turn, then a quarter turn) sits where every branch meets.
   * Where nothing is sheared this is the rotation the world matrix holds; it
   * is what the `orientationFrame` paths already did, from the body down. */
  private rotationOf(node: THREE.Object3D, out = new THREE.Quaternion()): THREE.Quaternion {
    out.copy(node.quaternion);
    for(let parent=node.parent;parent;parent=parent.parent)out.premultiply(parent.quaternion);
    return out;
  }

  /** Turn a joint about a world axis. The axis is carried into the joint's
   * parent by the parent's inverse matrix and the joint is turned there, so
   * the turn is about that axis however the body above it is stretched. */
  private turnJoint(node: THREE.Object3D|undefined, axis: THREE.Vector3, angle: number): void {
    if(!node||Math.abs(angle)<1e-5)return;
    node.parent!.updateWorldMatrix(true,false);
    this.turnAxis.copy(axis).transformDirection(this.turnMatrix.copy(node.parent!.matrixWorld).invert());
    node.quaternion.premultiply(this.turnQ.setFromAxisAngle(this.turnAxis,angle));
  }

  private putBoard(): void {
    this.board.position.copy(this.boardP);
    this.board.parent!.worldToLocal(this.board.position);
    this.worldRotation(this.board, this.boardQ);
    this.board.updateWorldMatrix(true, true);
  }

  /** The chord between two fixed deck positions can cut through a turning
   * shoe. Project the displayed deck back onto its moving support plane.
   * This only touches the interpolated transform, never the fixed pose. */
  fitDrawnDeck(stance: number): void {
    if (!this.feet) return;
    const board = this.board, wrap = board.userData.skateImpossible;
    const settings = board.userData.settings ?? DEFAULT_SKATEBOARD_SETTINGS;
    board.updateWorldMatrix(true, false);
    let lift = 0;
    for (const [i, side] of ['right', 'left'].entries()) {
      // Only the trailing shoe wraps. The leading foot can be on the
      // other side of the deck between release and catch.
      if (wrap && wrap.turn > .02 && wrap.turn < .98 && i === (stance > 0 ? 0 : 1)) continue;
      const ankle = this.feet[i].end;
      for (const part of ['sole', 'shoe', 'shoe-foxing', 'shoe-tongue']) {
        const mesh = ankle.getObjectByName(`${part}-${side}`) as THREE.Mesh | undefined;
        if (mesh) lift = Math.max(lift, skateShoeLift(mesh, board.matrixWorld, settings, .001));
      }
    }
    if (lift > 0) board.translateY(-lift * board.scale.y);
  }

  /** Put a limb's socket on `target` with its end joint turned to `rotation`:
   * two analytic two-bone solves, then CCD in each joint's parent to 1 mm or
   * the pass bound. Returns how far the socket is left from the target.
   *
   * Only the limb's own joints turn while it is solved, so only their world
   * matrices are rebuilt, each from its parent: one walk to the scene root
   * settles everything above the limb, and it stays settled. The arithmetic,
   * its order and the matrices left behind are those of `solveByWalking`,
   * which rebuilds the whole way up for every reading; the joints end on the
   * same bits either way (tools/test-skate-solve-parity.mjs holds that). */
  private solve(limb: Limb, target: THREE.Vector3, rotation: THREE.Quaternion,
    pole: THREE.Vector3, weight = 1, iterations = 64, orientationFrame?:THREE.Object3D, surfaceAligned=false): number {
    // The joints from the limb's root down to its socket, parents first.
    const path=this.solvePath;path.length=0;
    for(let node:THREE.Object3D|null=limb.socket;node;node=node.parent){path.push(node);if(node===limb.root)break;}
    path.reverse();
    const midAt=path.indexOf(limb.mid),endAt=path.indexOf(limb.end);
    // Not one line of joints under a parent: nothing here can be skipped.
    if(path[0]!==limb.root||!limb.root.parent||midAt<1||endAt<=midAt)
      return this.solveByWalking(limb,target,rotation,pole,weight,iterations,orientationFrame,surfaceAligned);
    this.holdEulerMirror(limb);
    try{return this.solveOnPath(limb,target,rotation,pole,weight,iterations,midAt,endAt,orientationFrame,surfaceAligned);}
    finally{this.releaseEulerMirror();}
  }

  /** The body of `solve`, on the path it found from the root to the socket. */
  private solveOnPath(limb: Limb, target: THREE.Vector3, rotation: THREE.Quaternion, pole: THREE.Vector3,
    weight: number, iterations: number, midAt: number, endAt: number, orientationFrame:THREE.Object3D|undefined, surfaceAligned: boolean): number {
    const path=this.solvePath,last=path.length-1;
    // The socket is offset from the ankle/wrist. Restore its orientation after
    // each two-bone solve, then remeasure the offset (also handles scaled rigs).
    const desired=this.rotationOf(limb.end,this.solveDesired).slerp(rotation,weight);
    const frameDesired=orientationFrame?this.rotationOf(orientationFrame,this.solveFrameDesired).invert().multiply(desired):null;
    if(surfaceAligned){this.solveUp.copy(Y).applyQuaternion(desired);this.solveAhead.copy(Z).applyQuaternion(desired);}
    const tip=limb.socket,endpoint=this.solveEndpoint,socket=this.solveSocket,wristTarget=this.solveWrist;
    // The one walk to the scene root.
    const goal=tip.getWorldPosition(this.solveGoal).lerp(target,weight);
    for(let i=0;i<2;i++){
      this.orientEnd(limb.end,desired,orientationFrame,frameDesired,surfaceAligned);
      this.refreshPath(endAt,last);
      endpoint.setFromMatrixPosition(limb.end.matrixWorld);socket.setFromMatrixPosition(tip.matrixWorld);
      wristTarget.copy(goal).sub(socket).add(endpoint);
      solveTwoBoneIk({ root: limb.root, mid: limb.mid, end: limb.end, target: wristTarget,
        pole, tolerance: .001, accountForParentScale: true, chainOnly: true });
    }
    // What hangs off the limb (toes, shoe, glove) is brought up to date here,
    // on the analytic pose, and not again: the refinement below moves only
    // the path, and whoever reads the rest afterwards rebuilds it to do so.
    limb.root.updateWorldMatrix(false,true);
    // Refine in each joint's parent coordinates: a world-space analytical
    // two-bone solve alone leaves centimetres of error under the stretched
    // cartoon torso. Local CCD respects those actual affine transforms.
    const from=this.solveFrom,to=this.solveTo,turn=this.solveTurn,inverse=this.solveInverse;
    const midParent=path[midAt-1];
    // The root's parent does not move, so the goal as the root sees it is fixed.
    const rootInverse=this.solveRootInverse.copy(limb.root.parent!.matrixWorld).invert();
    const rootTo=this.solveRootTo.copy(goal).applyMatrix4(rootInverse).sub(limb.root.position).normalize();
    this.orientEnd(limb.end,desired,orientationFrame,frameDesired,surfaceAligned);
    this.refreshPath(endAt,last);socket.setFromMatrixPosition(tip.matrixWorld);
    // Nearly straight legs converge more slowly than trick tucks. Allow the
    // shallow charge/takeoff pose to finish the same socket solve; most limbs
    // still exit at the 1 mm tolerance before reaching this bound.
    for(let i=0;i<iterations;i++){
      if(socket.distanceTo(goal)<.001)break;
      inverse.copy(midParent.matrixWorld).invert();
      from.copy(socket).applyMatrix4(inverse).sub(limb.mid.position).normalize();
      to.copy(goal).applyMatrix4(inverse).sub(limb.mid.position).normalize();
      limb.mid.quaternion.premultiply(turn.setFromUnitVectors(from,to));
      this.refreshPath(midAt,endAt-1);this.orientEnd(limb.end,desired,orientationFrame,frameDesired,surfaceAligned);
      this.refreshPath(endAt,last);socket.setFromMatrixPosition(tip.matrixWorld);
      from.copy(socket).applyMatrix4(rootInverse).sub(limb.root.position).normalize();
      limb.root.quaternion.premultiply(turn.setFromUnitVectors(from,rootTo));
      this.refreshPath(0,endAt-1);this.orientEnd(limb.end,desired,orientationFrame,frameDesired,surfaceAligned);
      this.refreshPath(endAt,last);socket.setFromMatrixPosition(tip.matrixWorld);
    }
    return socket.distanceTo(target);
  }

  /** three.js mirrors every write to a joint's quaternion into its Euler
   * `rotation`, with a matrix and an arcsine each time: a sixth of a solve,
   * which writes its three joints hundreds of times. Nothing reads those
   * angles until the solve is over (the arm pose after it does), and they
   * follow from the last quaternion alone, so the mirror is held off and run
   * once for each joint that was written: the angles every write would have
   * left. A joint never written keeps the angles it had. */
  private holdEulerMirror(limb: Limb): void {
    const joints=[limb.root.quaternion,limb.mid.quaternion,limb.end.quaternion];
    for(let i=0;i<3;i++){
      this.heldQuaternions[i]=joints[i];this.heldMirrors[i]=joints[i]._onChangeCallback;this.heldWritten[i]=false;
      joints[i]._onChange(this.heldMarks[i]);
    }
  }

  private releaseEulerMirror(): void {
    for(let i=0;i<3;i++){
      const quaternion=this.heldQuaternions[i];
      quaternion._onChange(this.heldMirrors[i]);
      if(this.heldWritten[i])quaternion._onChangeCallback();
    }
  }

  /** Rebuild the world matrices of a run of `solvePath`, each from its parent. */
  private refreshPath(from: number, to: number): void {
    const path=this.solvePath;
    for(let i=from;i<=to;i++)path[i].updateWorldMatrix(false,false);
  }

  /** Turn a solved limb's end joint back to the attitude asked of it. Each way
   * of saying that attitude reads the joints above the end, never the end
   * itself, so it need only be done again once one of those has turned. */
  private orientEnd(end: THREE.Object3D, desired: THREE.Quaternion, frame: THREE.Object3D|undefined,
    frameDesired: THREE.Quaternion|null, surfaceAligned: boolean): void {
    if(surfaceAligned){this.alignInParent(end,this.solveUp,this.solveAhead);return;}
    if(!frame||!frameDesired){this.worldRotation(end,desired);return;}
    // Cancel joint rotations inside the character frame, before its
    // nonuniform scale. World quaternion decomposition loses this basis.
    const chain=this.solveChain.identity();
    for(let parent=end.parent;parent&&parent!==frame;parent=parent.parent)chain.premultiply(parent.quaternion);
    end.quaternion.copy(chain.invert()).multiply(frameDesired).normalize();
  }

  /** `solve` as it was first written, every reading taken through a walk to the
   * scene root. Kept as the statement of what a solve leaves behind: the
   * parity check runs both, and a limb that is not one line of joints is
   * solved here. */
  private solveByWalking(limb: Limb, target: THREE.Vector3, rotation: THREE.Quaternion,
    pole: THREE.Vector3, weight = 1, iterations = 64, orientationFrame?:THREE.Object3D, surfaceAligned=false): number {
    // The socket is offset from the ankle/wrist. Restore its orientation after
    // each two-bone solve, then remeasure the offset (also handles scaled rigs).
    const desired = this.rotationOf(limb.end).slerp(rotation, weight);
    const frameDesired=orientationFrame?this.rotationOf(orientationFrame).invert().multiply(desired):null;
    const chainRotation=new THREE.Quaternion();
    const orient=()=>{
      if(surfaceAligned){this.worldRotation(limb.end,desired,undefined,true);return;}
      if(!orientationFrame||!frameDesired){this.worldRotation(limb.end,desired);return;}
      // Cancel joint rotations inside the character frame, before its
      // nonuniform scale. World quaternion decomposition loses this basis.
      chainRotation.identity();
      for(let parent=limb.end.parent;parent&&parent!==orientationFrame;parent=parent.parent)
        chainRotation.premultiply(parent.quaternion);
      limb.end.quaternion.copy(chainRotation.invert()).multiply(frameDesired).normalize();
    };
    const endpoint = new THREE.Vector3(), socket = new THREE.Vector3();
    const goal = limb.socket.getWorldPosition(new THREE.Vector3()).lerp(target, weight);
    const wristTarget = new THREE.Vector3();
    for (let i = 0; i < 2; i++) {
      orient();
      limb.end.updateWorldMatrix(true, true);
      limb.end.getWorldPosition(endpoint); limb.socket.getWorldPosition(socket);
      wristTarget.copy(goal).sub(socket).add(endpoint);
      solveTwoBoneIk({ root: limb.root, mid: limb.mid, end: limb.end, target: wristTarget,
        pole, tolerance: .001, accountForParentScale: true });
    }
    // Refine in each joint's parent coordinates: a world-space analytical
    // two-bone solve alone leaves centimetres of error under the stretched
    // cartoon torso. Local CCD respects those actual affine transforms.
    const from = new THREE.Vector3(), to = new THREE.Vector3();
    // Nearly straight legs converge more slowly than trick tucks. Allow the
    // shallow charge/takeoff pose to finish the same socket solve; most limbs
    // still exit at the 1 mm tolerance before reaching this bound.
    for (let i = 0; i < iterations; i++) {
      orient();
      if (limb.socket.getWorldPosition(socket).distanceTo(goal) < .001) break;
      for (const joint of [limb.mid, limb.root]) {
        joint.parent!.updateWorldMatrix(true, false);
        from.copy(limb.socket.getWorldPosition(socket)); joint.parent!.worldToLocal(from); from.sub(joint.position).normalize();
        to.copy(goal); joint.parent!.worldToLocal(to); to.sub(joint.position).normalize();
        joint.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(from, to));
        orient();
      }
    }
    orient();
    return limb.socket.getWorldPosition(socket).distanceTo(target);
  }

  /** The waist owns the lean so the feet can keep their solved deck contacts.
   * All directions follow the turning deck, including on banked ground. */
  private poseGroundSpin(m: GroundSpinMotion, { stance, groundNormal, handMeasure }: SkatePoseInput): void {
    if (!this.hands) return;
    const toe = this.right.clone().multiplyScalar(stance);
    const axis = this.right.clone().multiplyScalar(m.bank).addScaledVector(this.forward, -m.bow * stance);
    const bend = axis.length();
    axis.normalize();
    this.waistBefore ??= this.waist?.quaternion.clone() ?? null;
    this.spineBefore ??= this.spine?.quaternion.clone() ?? null;
    this.headBefore ??= this.head?.quaternion.clone() ?? null;
    this.turnJoint(this.waist, this.up, m.twist * stance);
    this.turnJoint(this.waist, axis, .72 * bend);
    this.turnJoint(this.spine, axis, .28 * bend);
    this.turnJoint(this.head, axis, -.77 * bend);
    this.turnJoint(this.head, this.up, m.spot - .41 * m.twist * stance);

    for (const i of [0, 1] as const) {
      const hand = this.hands[i], side = i === 0 ? 'right' : 'left';
      const lead = (i === 0 ? 1 : -1) * stance;
      this.armBefore[i] ??= hand.root.quaternion.clone();
      const joints = [hand.root, hand.mid, hand.end];
      const riding = joints.map(j => j.quaternion.clone());
      const outward = this.forward.clone().multiplyScalar(lead);
      if (side === m.dragHand) {
        // Slide the fingers away from the wheels. Start reaching on the way
        // down, then roll the palm flat as it starts tracing the arc.
        const normal = groundNormal ?? this.up;
        const shoulder = hand.root.getWorldPosition(new THREE.Vector3());
        const reach = outward.clone().multiplyScalar(.22 - .18 * m.sweep)
          .addScaledVector(toe, (m.name === 'nose sweep' ? .21 : .29) + .09 * (m.sweep - .5));
        const wrist = shoulder.clone().add(reach);
        const down = wrist.clone().sub(this.support).dot(normal);
        wrist.addScaledVector(normal, Math.max(-.56, .205 - down) + .12 * (1 - m.contact));
        const pole = shoulder.clone().addScaledVector(outward, .5).addScaledVector(toe, -.38);
        const y = toe.clone().negate().addScaledVector(outward, -.70 + .40 * m.sweep)
          .projectOnPlane(normal).normalize().addScaledVector(normal, .575 + .22 * (1 - m.contact)).normalize();
        // Roll off the thumb until all three fingertips skim the surface.
        const x = y.clone().cross(normal).normalize().applyAxisAngle(y, (side === 'right' ? -.042 : .042) * m.contact);
        const z = x.clone().cross(y);
        const palm = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
          .multiply(this.rotationOf(hand.socket).invert().multiply(this.rotationOf(hand.end)));
        // Account for the glove mesh and the elastic forearm under its
        // non-uniform parents, rather than treating the wrist as the ground.
        for (let pass = 0; pass < 3; pass++) {
          solveTwoBoneIk({ root: hand.root, mid: hand.mid, end: hand.end, target: wrist, pole, tolerance: .001 });
          this.worldRotation(hand.end, palm, undefined, true);
          if (!handMeasure || m.contact <= 0 || pass === 2) break;
          // Skinned gloves refresh their bind inverse in updateMatrixWorld.
          hand.end.updateWorldMatrix(true, false);
          hand.end.updateMatrixWorld(true);
          const gap = handMeasure.sampledPlaneDistance(hand.end, normal, this.support);
          if (!Number.isFinite(gap)) break;
          const correction = .004 + .25 * (1 - m.contact) - gap;
          if (Math.abs(correction) < .001) break;
          wrist.addScaledVector(normal, correction);
        }
      } else {
        // Long opposing diagonals, a high bent hook, or a free arm sweeping
        // back against the low hand. Steer each segment in its parent's space.
        const arm = groundSpinArm(m, lead);
        for (const [j, ray] of [arm.upper, arm.lower].entries()) {
          const dir = outward.clone().multiplyScalar(ray.out).addScaledVector(this.up, ray.up).addScaledVector(toe, ray.toe);
          const joint = joints[j];
          joint.parent!.updateWorldMatrix(true, false);
          dir.transformDirection(this.turnMatrix.copy(joint.parent!.matrixWorld).invert());
          joint.quaternion.setFromUnitVectors(joints[j + 1].position.clone().normalize(), dir);
        }
        hand.end.rotation.set(arm.wrist, -.28 * lead, .18 * lead);
      }
      // Fade the whole chain so its elbow pole never switches in one frame.
      joints.forEach((j, n) => j.quaternion.slerpQuaternions(riding[n], j.quaternion.clone(), m.arms));
    }
  }

  /** The lid takes the legs first. Swing each arm from the moving shoulder
   * in the deck's frame so the trailing arm still leads the metal step
   * after changing stance or turning the deck end for end. */
  private poseCrate(m: SkateCratePose, stance: number): void {
    if (!this.hands) return;
    const weight = m.weight, toe = this.right.clone().multiplyScalar(stance);
    this.waistBefore ??= this.waist?.quaternion.clone() ?? null;
    this.spineBefore ??= this.spine?.quaternion.clone() ?? null;
    this.headBefore ??= this.head?.quaternion.clone() ?? null;
    this.turnJoint(this.waist, this.right, m.lean * weight);
    this.turnJoint(this.waist, this.forward, -stance * m.fold * weight);
    this.turnJoint(this.spine, this.up, m.side * m.twist * weight);
    this.turnJoint(this.head, this.up, -.76 * m.side * m.twist * weight);
    this.turnJoint(this.head, this.right, ((m.rebound?.look ?? 0) - .68 * m.lean) * weight);
    this.turnJoint(this.head, this.forward, .64 * stance * m.fold * weight);
    this.tuckElbowsBefore = this.hands.map(hand => hand.mid.quaternion.clone());
    for (const i of [0, 1] as const) {
      const hand = this.hands[i], lead = (i ? -1 : 1) * stance;
      this.armBefore[i] ??= hand.root.quaternion.clone();
      if (m.rebound) {
        // The arms balance freely over the wheels. Turn both segments,
        // including the closing elbow, before easing the full chain out.
        const arm = lead > 0 ? m.rebound.leading : m.rebound.trailing;
        const joints = [hand.root, hand.mid, hand.end];
        const riding = joints.map(j => j.quaternion.clone());
        for (const [j, ray] of [arm.upper, arm.lower].entries()) {
          const dir = this.forward.clone().multiplyScalar(lead * ray.out)
            .addScaledVector(toe, ray.toe).addScaledVector(this.up, ray.up);
          const joint = joints[j];
          joint.parent!.updateWorldMatrix(true, false);
          dir.transformDirection(this.turnMatrix.copy(joint.parent!.matrixWorld).invert());
          joint.quaternion.setFromUnitVectors(joints[j + 1].position.clone().normalize(), dir);
        }
        hand.end.rotation.set(arm.wrist, -.20 * lead, .18 * lead);
        joints.forEach((j, index) => j.quaternion.slerp(riding[index], 1 - weight));
        continue;
      }
      const shoulder = hand.root.getWorldPosition(new THREE.Vector3());
      const elbow = hand.mid.getWorldPosition(new THREE.Vector3());
      const length = shoulder.distanceTo(elbow) + hand.end.getWorldPosition(this.temp).distanceTo(elbow);
      const rise = lead > 0 ? m.front : m.back;
      const aim = this.forward.clone().multiplyScalar(lead)
        .addScaledVector(this.up, rise).addScaledVector(toe, .32 - lead * m.twist).normalize();
      const target = shoulder.clone().addScaledVector(aim, length * m.reach);
      const pole = shoulder.addScaledVector(toe, -.5).addScaledVector(this.up, -.17);
      solveTwoBoneIk({root: hand.root, mid: hand.mid, end: hand.end, target, pole,
        solveSpace: hand.root.parent!, weight});
      hand.end.rotation.x += .26 * rise * weight;
    }
  }

  apply(p: SkatePoseInput): boolean {
    this.board.userData.cratePose = p.active ? p.cratePose : null;
    this.board.userData.woodCompression = p.active ? p.woodCompression : null;
    if (!p.active || !this.feet || !this.hands || !this.hips) { this.impossibleActive=false;this.deckCaught=false;this.shoveDeckYaw=null; this.lastActive = false; this.darkWeight = this.darkPop = this.manualWeight = this.manualBalance = 0; return false; }
    this.darkWeight = clamp(this.darkWeight + (p.darkslide ? 1 : -1) * p.dt / .22, 0, 1);
    const dark = smooth(this.darkWeight);
    this.darkPop = p.darkslide ? Math.sin(Math.PI*dark) : this.darkPop*Math.exp(-20*p.dt);
    const darkPop = this.darkPop;
    const s = (this.board.userData.settings ?? DEFAULT_SKATEBOARD_SETTINGS) as SkateboardSettingsValue;
    const scale = s.overallScale, grip = s.boardToGroundDistance * scale;
    const surface = (x: number, z: number) => (s.boardToGroundDistance + evaluateSkateboardSurfaceHeight(s, x / scale, z / scale)) * scale;
    const frontZ = s.frontTruckLocalZ * scale, rearZ = s.rearTruckLocalZ * scale;
    const front = p.stance > 0 ? 0 : 1, back = 1 - front;
    const key = p.wallWeight > .01 ? 'wallride' : p.grind ? `${p.grind}:${p.darkslide}` : p.lip ? `lip:${p.lip}` : p.manual ? `manual:${p.manual}`
      : p.grabWeight > .01 ? `grab:${p.grab}` : p.grounded ? 'ride' : 'air';
    if (key !== this.key || !this.lastActive) {
      if(p.lip && this.lastActive){this.lipEntryP.copy(this.boardP);this.lipEntryQ.copy(this.boardQ);}
      else if(p.lip){this.lipEntryP.copy(this.board.getWorldPosition(new THREE.Vector3()));this.rotationOf(this.board,this.lipEntryQ);}
      this.age = 0; this.key = key;
      // Taking off is extension, not another ground-contact compression.
      if (key !== 'air') this.bounceAge = 0;
    }
    else this.age += p.dt;
    if (!p.grounded && this.wasGrounded) this.airAge = 0;
    else if (!p.grounded) this.airAge += p.dt;
    if (p.grounded && !this.wasGrounded) this.bounceAge = 0;
    this.bounceAge += p.dt; this.wasGrounded = p.grounded;
    const bounce = skateContactBounce(this.bounceAge);
    const breathe = Math.sin(p.time * 5.6) * .016 * Math.min(1, Math.abs(p.speed) / 5);
    const scoopFlip=p.flip==='varial'||p.flip==='varial-heel'||p.flip==='hardflip'||p.flip==='inward-heel';
    // Completing a shove swaps the material nose/tail. Preserve the same
    // world tilt across that yaw handoff instead of tipping through level.
    if(this.shoveDeckYaw!==null&&Math.cos(p.deckYaw-this.shoveDeckYaw)<0){this.pitch*=-1;this.deckCaught=true;}
    if(this.impossibleActive&&p.flip!=='imposs')this.deckCaught=true;
    this.impossibleActive=p.flip==='imposs';
    if(p.grounded||p.flip&&p.flip!=='shove'&&p.flip!=='imposs'&&!scoopFlip||p.grabWeight>.001||p.grind||p.lip||p.wallWeight>.001)this.deckCaught=false;
    this.shoveDeckYaw=p.flip==='shove'||scoopFlip?p.deckYaw:null;
    const backflip = p.specialFlip ? sampleBackflip(p.flipProgress) : null;
    const footFlip=(p.flip==='kick'||p.flip==='heel'||p.flip==='shove'||p.flip==='varial'||p.flip==='varial-heel'||p.flip==='hardflip'||p.flip==='inward-heel')&&!backflip?sampleFootFlip(p.flip,p.flipProgress):null;
    const impossible=p.flip==='imposs'?sampleImpossible(p.flipProgress):null;
    if(p.grounded)this.footFlipAir=false;
    if(footFlip||impossible)this.footFlipAir=true;
    let deckAlignment=backflip?.alignment??(footFlip||impossible?smooth(p.flipProgress/.16):this.deckCaught?1:0);
    const grabKind = backflip ? 'mute' : p.grab;
    const grab = GRAB_CONTACTS[grabKind];
    const gw = backflip ? backflip.grab : clamp(p.grabWeight, 0, 1);
    const indy=grabKind==='indy'&&gw>.001&&!p.nineHundred;
    const kiteIndy=indy&&p.kiteIndy===true;
    const melon=grabKind==='melon'&&gw>.001&&!p.nineHundred;
    const nosegrab=grabKind==='nose'&&gw>.001&&!p.nineHundred;
    const tailgrab=grabKind==='tail'&&gw>.001&&!p.nineHundred;
    const endGrab=nosegrab||tailgrab,endDirection=nosegrab?1:-1;
    const method=grabKind==='method'&&gw>.001&&!p.nineHundred;
    const mute=grabKind==='mute'&&gw>.001&&!backflip&&!p.nineHundred;
    const japan=grabKind==='japan'&&gw>.001&&!p.nineHundred;
    const tweak=!p.nineHundred&&!backflip&&gw>.001?skateGrabTweak(grabKind):null;
    const tweakWeight=smooth(gw);
    const grabFrame=this.rotationOf(this.group).multiply(new THREE.Quaternion().setFromAxisAngle(Y,p.yaw+p.stance*Math.PI/2));
    const grabForward=Z.clone().applyQuaternion(grabFrame);
    const tweakBody=tweak?grabFrame.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tweak.bodyPitch,0,tweak.bodyBank*p.stance,'ZXY'))):grabFrame;
    const stalefish=grabKind==='stalefish'&&gw>.001&&!p.nineHundred;
    // Load the knees first, then fold sideways into the trailing heel grab.
    const grabFold=stalefish?smooth((gw-.12)/.88):smooth(gw);
    const waistGrab=indy||melon||endGrab||method||mute||stalefish||japan;
    if(waistGrab)deckAlignment=smooth(gw);
    const footFrame=deckAlignment>.999?this.body:undefined;
    const flipPose = p.flip && !backflip ? sampleDeckTrick(p.flip, p.flipProgress) : null;
    const uprightGrind=!!p.grind && !p.darkslide;
    const ridingWall = p.wallWeight > .001 && !p.wallSpot;
    // A wallplant's perch seats the hips itself and gives them back standing, not through a tuck.
    const locomotionTarget = waistGrab || uprightGrind || p.nineHundred || p.lip || backflip || footFlip || impossible || (key === 'ride' || key === 'air' || p.manual !== 0 || p.darkslide || !!p.wallSeat) && !p.flip && gw < .01 ? 1 : 0;
    if (!this.lastActive) { this.locomotionWeight = locomotionTarget; this.bodySpring.reset(p.charge); }
    else this.locomotionWeight += (locomotionTarget-this.locomotionWeight)*(1-Math.exp(-16*p.dt));
    // Recover leg reach while the wheels peel off. Waiting for the last
    // degree of roll left the rider tucked, then popped his hips upward.
    if (ridingWall) this.locomotionWeight = 1 - p.wallWeight;
    this.manualWeight += ((p.manual ? 1 : 0)-this.manualWeight)*(1-Math.exp(-12*p.dt));
    if (!p.manual && this.manualWeight < .001) this.manualWeight = 0;
    this.manualBalance += (clamp(p.balance,-1,1)-this.manualBalance)*(1-Math.exp(-10*p.dt));
    // A centred slide needs less knee travel than balancing on one truck.
    // Put the bend through the catch spring so it releases with the rail.
    const truck = p.grind && GRIND_CONTACTS[p.grind].support;
    const supportFlex = truck
      ? (truck === 'front-truck' || truck === 'rear-truck' ? .15 : .10) + .04*Math.abs(this.manualBalance)
      : p.lip ? .10 : 0;
    let springFlex = this.bodySpring.step(p.dt, {
      grounded:p.grounded || uprightGrind || p.darkslide || !!p.nineHundred,
      charge:backflip?0:p.revert ? p.revert.knee : p.nineHundred||p.lip?0:uprightGrind?p.charge*.35:p.charge,
      verticalVelocity:p.verticalVelocity??0, launchVelocity:p.launchVelocity??0,
      contactBounce:p.grounded||uprightGrind?bounce:0, mount:clamp(p.mount??0,0,1),
      manual:p.manual !== 0 || !!p.lip || uprightGrind,
      supportFlex,
    });
    if (p.pressure && !p.flip && (!p.manual || p.kiteIndy) && !waistGrab && !p.groundSpin) {
      const load = p.pressure;
      springFlex = Math.min(1.72, springFlex + .54 * load);
      if (this.spine) {
        this.spineBefore ??= this.spine.quaternion.clone();
        this.spine.rotation.x += .24 * load;
        this.spine.rotation.z += p.stance * .14 * load * Math.sin(p.time * 4.6);
      }
    }
    if (p.iceBrace) springFlex = Math.min(1.24, springFlex + clamp(p.iceBrace, 0, .5));
    if (p.crouch) springFlex = clamp(springFlex + .85 * clamp(p.crouch, -.4, 1.2), .3, 1.72);
    if (p.woodCompression) springFlex += p.woodCompression.knee * (1 - .8 * p.charge);
    const carried = clamp(p.carry?.weight ?? 0, 0, 1), offDeck = clamp(p.carry?.offDeck ?? 0, 0, 1);
    const vertLoad=clamp(p.vertPump??0,0,1);
    const ST=SPINE_TRANSFER_STANCE;
    // A transfer the far wall has just taken gives its stance back over a moment, under the wall's own compression.
    if(p.spineTransfer){
      // (a transfer comes in on its own ease; one his body was taken from part-way, by a flip of the board say, is given back on this one)
      this.transferFade=p.spineTransfer.crouch<1?1:Math.min(1,this.transferFade+p.dt/ST.fade);
      this.transferLast=p.spineTransfer;if(p.spineAxis)this.transferAxis.copy(p.spineAxis);
    }
    else if(this.transferFade>0)this.transferFade=Math.max(0,this.transferFade-p.dt/ST.fade);
    const transfer=this.transferFade>0&&this.transferLast?(p.spineTransfer&&this.transferFade>=1?p.spineTransfer:fadedTransfer(this.transferLast,smooth(this.transferFade))):null;
    const spineAxis=p.spineTransfer?p.spineAxis:transfer?this.transferAxis:null;
    // Once the grip closes, the free-arm pass no longer saves the hang.
    // Restore both chains before each new pose. Reusing a solved elbow can
    // make the same wrist target ask for another waist bend on a redraw.
    if (transfer && waistGrab) {
      for (const i of [0, 1] as const) this.armBefore[i] ??= this.hands[i].root.quaternion.clone();
      this.tuckElbowsBefore ??= this.hands.map(hand => hand.mid.quaternion.clone());
    }
    // (in a transfer the deck is brought up to him on an ease: that grab is a fold he makes, not a snatch at the board)
    const deckGrab=transfer?smooth(gw):gw;
    if(vertLoad>0||transfer){
      springFlex=Math.min(1.72,springFlex+.52*vertLoad);
      // His knees through a transfer are the transfer's: bent over the board from the lip, further with it in his
      // hand, and gone out for the far wall (never straight) once he has let it go.
      if(transfer)springFlex+=(ST.crouch+ST.small*transfer.tuck-ST.reach*transfer.reach-.08*transfer.rebound-springFlex)*transfer.crouch;
      // Ease both ends of the knee compression as the wall takes his weight.
      if(!p.spineTransfer&&transfer&&p.grounded)
        springFlex=Math.min(1.72,springFlex+ST.absorb*Math.sin(Math.PI*this.transferFade)**2);
      if(this.spine){
        this.spineBefore??=this.spine.quaternion.clone();
        this.spine.rotation.x+=.24*vertLoad+(transfer?ST.lean*transfer.hold+ST.fold*transfer.tuck:0);
      }
    }
    // A vert air nobody is steering. A grab or a flip that begins in it takes
    // over as the idle's own weight runs out (its solves come after and blend
    // from wherever the body is); a new frame of reference ends it at once.
    const air=p.vertAir&&p.vertAir.weight>.001&&!p.grind&&!p.lip&&!p.manual&&
      !p.nineHundred&&!p.revert&&p.wallWeight<.01?p.vertAir:null;
    if(air)springFlex=clamp(springFlex+air.knee*air.weight*(1-(transfer?.hold??0)),.55,2.25);
    // Finish the push while the shoulders dive. Gather the knees quickly,
    // then send the deck back out once the rider has spotted the landing.
    const turn = p.launchTurn?.progress ?? 0;
    const tuck = smooth((turn - .09) / .36) * (1 - smooth((turn - .53) / .42));
    const toeOffset = .08 * p.stance * tuck;
    if (tuck) springFlex = THREE.MathUtils.lerp(springFlex, 2.17, tuck);
    // In a transfer the grab is made small: knees to chest and the board brought up to him (`ball`), not the
    // stood-up reach the same grab is as a trick.
    const ball=transfer&&waistGrab&&!kiteIndy?clamp(transfer.tuck,0,1):0;
    const spin = p.groundSpin;
    const crate = p.cratePose;
    if (crate) springFlex = THREE.MathUtils.lerp(springFlex, crate.knee, crate.weight);
    if (spin) springFlex = THREE.MathUtils.lerp(springFlex + .38 * spin.load - .11 * spin.rebound, spin.knee, spin.shape);
    // Bring the toe edge up to the reaching hand. Keep the transfer's
    // own crouch, and leave room for the wrist between the knees.
    const toeGrab=(indy||mute)&&!kiteIndy&&!transfer;
    const grabFlex=toeGrab?(indy?1.04:1.18):kiteIndy?1.65:method?1.10:stalefish?1.05:melon||mute?.95:endGrab?1.05:.65;
    // Fold the legs above the free board instead of raising the entire
    // torso by the height of the flick. Leave the wrap's rear shoe alone.
    if(footFlip)springFlex=THREE.MathUtils.lerp(springFlex,1.48,footFlip.tuck);
    const twistGrip = p.nineHundred ? tornadoTuck(gw) : 0;
    if (twistGrip) springFlex = THREE.MathUtils.lerp(springFlex, 1.28, twistGrip);
    const bodyFlex=waistGrab?THREE.MathUtils.lerp(springFlex,grabFlex+(ST.ball-grabFlex)*ball,stalefish?smooth(gw/.65):smooth(gw)):backflip?THREE.MathUtils.lerp(springFlex,.62,backflip.compression):impossible?THREE.MathUtils.lerp(springFlex,.65,impossible.wrap):p.revert?Math.min(1.24,springFlex+.10*p.revert.knee):springFlex;
    if (twistGrip && this.spine) {
      // Keep the chest open through the turn. Lower the leading shoulder
      // toward the toe edge, leaving the elbow outside the leading thigh.
      this.spineBefore = this.spine.quaternion.clone();
      this.spine.rotation.x -= .30 * twistGrip;
      this.spine.rotateZ(.76 * p.stance * twistGrip);
      this.spine.rotateY(.66 * p.stance * twistGrip);
    }

    this.rotationOf(this.group,this.frame);
    this.frame.multiply(this.q.setFromAxisAngle(Y, p.yaw));
    this.up.copy(Y).applyQuaternion(this.frame);
    this.forward.copy(Z).applyQuaternion(this.frame);
    this.right.copy(X).applyQuaternion(this.frame);
    this.group.getWorldPosition(this.support);
    // The hang's own axes: the rider's length (the wall's normal), the way up
    // the wall and across it. On the flat "up the wall" means nothing.
    const airUp=this.up.clone(),airAlong=Y.clone().addScaledVector(airUp,-airUp.y);
    // Keep the outgoing wall's tangent moving with the turn. Projecting
    // world up onto a board that's already coming level loses both the
    // bank and the trailing arm several frames before a late grip closes.
    if(transfer && spineAxis && spineAxis.lengthSq()>.5)airAlong.crossVectors(spineAxis,airUp);
    // ("Up the wall" means less and less as he comes upright, and a transfer
    // takes the upper body off the idle a little at a time: neither is a cut.)
    const airW=air?air.weight*smooth((airAlong.lengthSq()-.05)/.40)*(1-(transfer?.hold??0)):0;
    airAlong.normalize();
    const airAcross=airUp.clone().cross(airAlong);
    // The way his chest faces goes round with him in a spin, so what is his
    // (the fold over his toes, the carry of an arm) turns with it and never flips:
    // `airFacing` is 1 facing across the wall one way, -1 the other, 0 between.
    const airChest=this.right.clone().multiplyScalar(p.stance),airFacing=clamp(airChest.dot(airAcross),-1,1);
    const airFold=airUp.clone().cross(airChest).normalize();
    // A transfer's arms and head are its own only as far as they are free of the board: in its grab they are the grab's.
    const freed=transfer&&spineAxis&&spineAxis.lengthSq()>.5&&!p.flip&&!p.grind&&!p.lip?1-smooth(gw/.45):0;
    const thrown=freed>.001?transfer:null;
    let pitch = 0, yaw = 0, roll = 0, pivotY = 0, pivotZ = 0;
    // The drop-in stance (see SkatePoseInput.dropIn). Whichever end of the deck is toward the pipe is the one that goes up.
    // It comes on in two movements, as it does on a real coping. Over the first half the deck rocks back on its
    // trailing wheels, which are still on the deck (a manual, and no more). Over the second those wheels go off the
    // edge and the tail comes down onto the deck behind it: the deck now stands on its tail, the truck hung over the coping.
    const setRaw = p.dropIn && !p.grind && !p.manual && !p.lip && p.wallWeight < .01 ? clamp(p.dropIn.set, 0, 1) : 0;
    const setW = smooth(setRaw), setRock = smooth(Math.min(1, setRaw * 2)), setTail = smooth(Math.max(0, setRaw * 2 - 1));
    const setLean = p.dropIn && !p.grind && !p.manual && !p.lip && p.wallWeight < .01 ? smooth(clamp(p.dropIn.lean, 0, 1)) : 0;
    // The deck pivots on the tip of its trailing end, which is down on the deck a hand's width back from the
    // edge; the truck in front of that tip then hangs over the coping, and the leading end stands up over the drop.
    const parity = Math.cos(p.deckYaw) >= 0 ? 1 : -1;
    const lead = parity * ((p.dropIn?.toward ?? 1) < 0 ? -1 : 1); // the end of the deck that is toward the pipe
    const trailTruck = lead > 0 ? rearZ : frontZ;
    const trailTip = (lead > 0 ? -s.deckTailLength : s.deckNoseLength) * scale * .96;
    const trailTipY = surface(0, trailTip) - s.deckThickness * scale;
    const rockUp = .20, tailDown = .40, tailBack = .10;
    // His back foot is across the tail, just behind that truck, holding it down. The front one rests on the
    // raised deck a comfortable stride up it: about as far apart as he rides, which on this long deck is
    // well short of the far bolts (a stance from tail to bolts would have him doing the splits).
    const setTrailFoot = trailTruck + (trailTip - trailTruck) * .35;
    const setLeadFoot = setTrailFoot + lead * Math.min(.92, (frontZ - rearZ) * .60);
    if (p.grind && p.rail) {
      const tangent = p.rail.tangentAt(p.railT).multiplyScalar(p.railDir).normalize();
      this.right.crossVectors(Y, tangent).normalize();
      this.up.crossVectors(tangent, this.right).normalize();
      this.forward.copy(tangent);
      this.frame.setFromRotationMatrix(this.matrix.makeBasis(this.right, this.up, tangent));
      // Rail visuals use a 0.09 m tube, including the ordinary coping rails.
      // Under tow the board and bar stay with the rider through the catch.
      // Fit the feet after the deck has followed the approach to the tube.
      const railTop = p.rail.pointAt(p.railT).addScaledVector(this.up, .09);
      if (p.railSeat === undefined) this.support.copy(railTop);
      else this.support.lerp(railTop, smooth(p.railSeat));
      const d = GRIND_CONTACTS[p.grind];
      pitch = d.pitch;
      yaw = (p.darkslide ? Math.PI/2 : d.yaw) * (p.grind === 'smith' || p.grind === 'feeble' ? p.approachSide
        : p.grind === 'crook' ? p.crookedSide : -p.crossDir);
      if (p.grind === 'smith' || p.grind === 'feeble') yaw *= Math.cos(p.deckYaw) >= 0 ? 1 : -1;
      pivotZ = d.support === 'front-truck' ? frontZ : d.support === 'rear-truck' ? rearZ : 0;
      pivotY = (d.support === 'deck' ? s.boardToGroundDistance - s.deckThickness
        : s.wheelRadius - s.truckHangerRadius) * scale;
      if (dark > 0) pivotY = THREE.MathUtils.lerp(pivotY, grip, dark);
    } else if (p.manual) {
      // Balance never tips through flat into the other named manual.
      pitch = p.manual > 0 ? clamp(-.22 - p.balance * .12, -.38, -.07) : clamp(.22 - p.balance * .12, .07, .38);
      pivotZ = p.manual > 0 ? rearZ : frontZ;
    } else if (p.lip) {
      this.frame.setFromAxisAngle(Y, Math.PI + p.yaw);
      this.up.copy(Y);this.forward.copy(Z).applyQuaternion(this.frame);this.right.copy(X).applyQuaternion(this.frame);
      // Authored coping centre is 5 cm above the pipe's analytic lip.
      this.support.addScaledVector(this.up, .05 + .09);
      const d = LIP_CONTACTS[p.lip];
      yaw = d.yaw; pitch = d.pitch + clamp(p.balance * .06, -.06, .06);
      pivotZ = p.lip === 'nose' ? s.deckNoseLength * scale * .94 : p.lip === 'tail' ? -s.deckTailLength * scale * .94 : 0;
      pivotY = p.lip === 'axle' ? (s.wheelRadius - s.truckHangerRadius) * scale : surface(0, pivotZ) - s.deckThickness * scale;
    } else if (setW > 0 && p.grounded && !p.flip && gw < .01) {
      // Set to drop in: back on the trailing wheels, and then down onto the tip of that end.
      pitch = -lead * (rockUp * setRock + (tailDown - rockUp) * setTail);
      pivotZ = trailTruck * setRock + (trailTip - trailTruck) * setTail; pivotY = trailTipY * setTail;
      this.support.addScaledVector(Z.clone().applyQuaternion(this.frame.clone().multiply(this.q.setFromAxisAngle(Y, p.deckYaw))), -lead * tailBack * setTail);
    } else if (backflip) {
      pitch = backflip.nosePitch;
    } else if (impossible) {
      pitch=impossible.nosePitch*(Math.cos(p.deckYaw)<0?-1:1);
    } else if (footFlip) {
      pitch = footFlip.nosePitch*((p.flip==='shove'||scoopFlip)&&Math.cos(p.deckYaw)<0?-1:1);
    } else if (p.ollie && !p.grounded && !p.flip && !this.footFlipAir && gw < .01) {
      pitch = skateOlliePitch(this.airAge, p.verticalVelocity??0, p.launchVelocity??1);
    }
    const ease = 1 - Math.exp(-22 * p.dt);
    if (!this.lastActive) { this.pitch = pitch; this.grindYaw = yaw; this.supportZ = pivotZ; this.supportY = pivotY; }
    else {
      this.pitch += (pitch - this.pitch) * ease;
      this.grindYaw += (yaw - this.grindYaw) * ease;
      this.supportZ += (pivotZ - this.supportZ) * ease;
      this.supportY += (pivotY - this.supportY) * ease;
    }
    this.lastActive = true;
    // A heel-weighted pivot for the windmill. Raise the nose around the
    // trailing truck, returning it to the pavement before the release.
    const rock = spin?.rock ?? 0;
    const deckPitch = crate ? THREE.MathUtils.lerp(this.pitch, -lead * crate.nose, crate.weight) : this.pitch;
    // After a shove-it the same physical toe edge still rises toward the glove.
    const grabTilt = p.nineHundred ? deckGrab * parity : deckGrab;
    this.boardQ.copy(this.frame).multiply(this.q.setFromAxisAngle(Y, p.deckYaw + this.grindYaw + (tweak?tweak.boardYaw*p.stance*tweakWeight:0)))
      .multiply(this.q.setFromAxisAngle(X, deckPitch - lead * rock + (backflip?0:tweak?tweak.boardPitch*parity*tweakWeight:grab.pitch*grabTilt)))
      .multiply(this.q.setFromAxisAngle(Z, roll + Math.PI * dark + (backflip?0:tweak?tweak.boardRoll*p.stance*parity*tweakWeight:grab.roll*p.stance*grabTilt)));
    if (crate?.rebound) {
      this.boardQ.multiply(this.q.setFromAxisAngle(Z, crate.rebound.bank * p.stance * parity * crate.weight))
        .premultiply(this.q.setFromAxisAngle(this.up, crate.rebound.yaw * p.stance * crate.weight));
    }
    // The deck is loose under a floating rider.
    if(airW>0)this.boardQ.premultiply(this.q.setFromAxisAngle(airAcross,air!.boardPitch*airW))
      .premultiply(this.q.setFromAxisAngle(airAlong,air!.boardRoll*airW)).premultiply(this.q.setFromAxisAngle(airUp,air!.boardYaw*airW));
    // The support point is geometric, not the rig origin. Rocking the deck
    // cannot bury one truck or lift the one the named grind is loading.
    this.temp.set(0, this.supportY, this.supportZ).applyQuaternion(this.boardQ);
    this.boardP.copy(this.support).sub(this.temp);
    if (!p.grind && !p.manual && !p.lip && setW <= 0) this.boardP.copy(this.support).addScaledVector(this.darkExitOffset,dark);
    // Draw both feet and the deck up together. The bent knees take up
    // most of this distance, keeping the shoulders floating over the lip.
    if(airW>0)this.boardP.addScaledVector(airUp,air!.lift*airW);
    if (rock) this.boardP.addScaledVector(this.up, Math.abs(trailTruck) * Math.sin(rock));
    if (crate) {
      // When the tail comes up over a metal lip the front truck can
      // become the lower one.
      const lowTruck = Math.abs((deckPitch > 0 ? frontZ : rearZ) * Math.sin(deckPitch));
      this.boardP.addScaledVector(this.up, Math.max(crate.lift * crate.weight,
        p.grounded || crate.kind === 'step' ? lowTruck : 0));
    }
    if(p.grind && p.darkslide)this.darkExitOffset.copy(this.boardP).sub(this.group.getWorldPosition(new THREE.Vector3()));
    // A real exit ollie already supplies lift; do not add a second flip pop.
    this.boardP.addScaledVector(this.up, (backflip||tweak?0:((kiteIndy?.5:.30)+ST.lift*ball)*deckGrab) + .18 * darkPop);
    if(tweak)this.boardP.addScaledVector(grabForward,tweak.boardForward*tweakWeight).addScaledVector(this.up,tweak.boardLift*tweakWeight);
    // Bring the deck to the rider. The hip solver below spends the extra
    // lift on bending the knees while both soles stay on the grip.
    if (tuck) this.boardP.addScaledVector(this.up, .34 * tuck).addScaledVector(this.right, toeOffset);
    if(footFlip){
      const centreY=surface(0,0)-s.deckThickness*scale*.5;
      this.boardP.addScaledVector(this.up,centreY).addScaledVector(Y.clone().applyQuaternion(this.boardQ),-centreY);
    }
    if (p.lip) {
      const enter=smooth(this.age/LIP_CATCH_SECONDS);
      this.boardQ.copy(this.lipEntryQ.clone().slerp(this.boardQ,enter));
      this.boardP.copy(this.lipEntryP.clone().lerp(this.boardP,enter)).addScaledVector(Y,.20*Math.sin(Math.PI*enter));
      const boardUp=Y.clone().applyQuaternion(this.boardQ);
      this.up.copy(Y).lerp(boardUp,1-enter).normalize();
      const tilt=new THREE.Quaternion().setFromUnitVectors(Y,this.up);
      this.worldRotation(this.rider,this.rotationOf(this.rider).premultiply(tilt));
    }
    if(p.coping){this.coping=p.coping;this.copingAge=0;}else this.copingAge+=p.dt;
    // (Set to drop in, the deck is placed by its tail on the deck and by nothing else: a side-on pipe's coping
    // has no rail on it to stand clear of, and reaching for one would throw the deck off the wall as it tips in.)
    if(this.coping && this.copingAge<.8 && !p.grind && setW<=0 && setLean<=0){
      // Stay on the grip side of the coping through crest, catch and release.
      // Push along the deck normal: inward on the climbing board, upward on
      // the stall. The extra 15 mm protects interpolated review frames too.
      const {center,normal}=this.coping,radius=.105,push=Y.clone().applyQuaternion(this.boardQ);
      const nx=push.dot(normal),ny=push.y,n=Math.hypot(nx,ny);
      // Only a deck that is AT that coping has it to stand clear of. The coping is remembered for a moment
      // after it was last asked for, and in that moment a rider can be across the pipe: a deck there whose
      // normal happens to point back at it would be carried the whole way to it, and him with it.
      const away=this.boardP.clone().sub(center),near=Math.hypot(away.dot(normal),away.y)<
        Math.max(s.deckNoseLength,s.deckTailLength)*scale+radius+.4;
      // A tip coming up from below can pass through the tube between ticks
      // if the lift only starts once it overlaps the tube. Follow a smooth
      // approach tangent to the crown. Use a wider arc for the crossing and
      // blend it away at both ends so the launch and held contact stay exact.
      const approach=p.lip ? smooth(this.age/.03)*smooth((LIP_CATCH_SECONDS-this.age)/.06) : 0;
      const approachRadius=5*radius;
      let lift=0;
      if(n>.2&&near)for(let iz=0;iz<=64;iz++)for(let ix=0;ix<=8;ix++){
        const x=(ix/8*2-1)*s.deckHalfWidth*scale,z=(-s.deckTailLength+(s.deckTailLength+s.deckNoseLength)*iz/64)*scale;
        // The top and bottom of the deck project to the same lateral
        // distance when moving along its normal. Only the underside binds.
        const point=this.temp.set(x,surface(x,z)-s.deckThickness*scale,z).applyQuaternion(this.boardQ).add(this.boardP).sub(center);
        const cross=point.dot(normal),across=(cross*ny-point.y*nx)/n,along=(cross*nx+point.y*ny)/n;
        if(approach>0)lift=Math.max(lift,approach*(radius-across*across/(2*approachRadius)-along)/n);
        if(Math.abs(across)<radius)lift=Math.max(lift,(Math.sqrt(radius*radius-across*across)-along)/n);
      }
      this.boardP.addScaledVector(push,lift);
    }
    if (p.wallWeight > .001) {
      const wallForward = p.wallForward.clone().addScaledVector(p.wallNormal, -p.wallForward.dot(p.wallNormal)).normalize();
      const wallRight = new THREE.Vector3().crossVectors(p.wallNormal, wallForward).normalize();
      const wallQ = new THREE.Quaternion().setFromRotationMatrix(this.matrix.makeBasis(wallRight, p.wallNormal, wallForward));
      this.boardQ.slerp(wallQ, p.wallWeight);
      this.boardP.lerp((p.wallSpot ?? this.support).clone().addScaledVector(p.wallNormal, -(p.wallDistance ?? .55)).addScaledVector(Y, .34), p.wallWeight);
      // An approaching ollie can have its nose still high. The pelvis is
      // over the board in world up until the deck turns onto the wall.
      if (ridingWall) this.up.lerp(p.wallNormal, p.wallWeight).normalize();
      else this.up.copy(Y).applyQuaternion(this.boardQ);
      this.forward.copy(Z).applyQuaternion(this.boardQ);
      this.right.copy(X).applyQuaternion(this.boardQ);
      // Turn the rider before the deck is placed under him and the legs are solved to it.
      if (p.wallTurn) this.worldRotation(this.body, this.rotationOf(this.body).premultiply(p.wallTurn));
    }

    // The body tips over a deck that stays where it is: turned here, before the
    // deck is placed under him and the legs are solved to it.
    if(airW>0){
      const tipped=this.rotationOf(this.body);
      tipped.premultiply(this.q.setFromAxisAngle(airAcross,air!.lean*airW))
        .premultiply(this.q.setFromAxisAngle(airFold,.30*air!.crouch*airW))
        .premultiply(this.q.setFromAxisAngle(airUp,-airFacing*.5*air!.twist*airW));
      this.worldRotation(this.body,tipped);
    }
    // Under his feet in the air it is as high as they are; taken up in his hand, it is wherever the hand has it.
    if (p.carry?.lift) this.boardP.y += p.carry.lift;
    if (carried > 0) { this.boardQ.slerp(p.carry!.rotation, carried); this.boardP.lerp(p.carry!.position, carried); }
    // Cancel the body's nonuniform cartoon proportions BEFORE board rotation.
    this.boardMount.scale.copy(this.body.scale).set(1 / this.body.scale.x, 1 / this.body.scale.y, 1 / this.body.scale.z);
    this.board.scale.setScalar(1);
    this.putBoard();

    // A relaxed, narrower stance for ride/load/ollie only. Authored trick
    // contacts keep their established wider positions; blend at the handoff.
    const stanceSpan = Math.min((frontZ - rearZ) * .40, .50);
    const span = ridingWall ? THREE.MathUtils.lerp(stanceSpan, Math.min(stanceSpan, .34), p.wallWeight)
      : p.wallWeight > .01 ? Math.min(stanceSpan, .34) : stanceSpan;
    const footSpan = span * (1-.25*this.locomotionWeight) * (p.lip ? .8 : 1);
    const footYaw = p.stance * parity * Math.PI / 2;
    const catchQ = this.boardQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, -Math.PI * dark));
    const footQ = catchQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y, footYaw));
    if(waistGrab || uprightGrind || backflip || footFlip || impossible || this.deckCaught){
      // Tweaked grabs keep the torso independent of the deck; the other
      // supported grabs stand from its plane. Folding the old whole-body
      // balance lean into these hips overextended one leg in Smith/Feeble.
      // Turn before the body's nonuniform proportion scale; a counter-turn
      // inside that scale shears the leg frame and can pull a sole loose.
      const alignment=waistGrab||backflip||footFlip||impossible||this.deckCaught?deckAlignment:1;
      this.worldRotation(this.body,this.rotationOf(this.body).slerp(tweak?tweakBody:footQ,alignment));
      this.putBoard();
      if(!tweak)this.up.lerp(Y.clone().applyQuaternion(catchQ),alignment).normalize();
      if(this.spine && uprightGrind){
        this.spineBefore=this.spine.quaternion.clone();
        this.turnJoint(this.spine,this.forward,.14*p.balance);
      }
    }
    const shove=(p.flip==='shove'||scoopFlip)&&footFlip&&flipPose;
    let shoveQ:THREE.Quaternion|null=null,shoveP:THREE.Vector3|null=null;
    if(shove){
      const centre=new THREE.Vector3(0,surface(0,0)-s.deckThickness*scale*.5,0);
      const centreWorld=centre.clone().applyQuaternion(this.boardQ).add(this.boardP);
      shoveQ=this.boardQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y,flipPose!.yaw*p.stance))
        .multiply(new THREE.Quaternion().setFromAxisAngle(X,flipPose!.pitch*parity))
        .multiply(new THREE.Quaternion().setFromAxisAngle(Z,-flipPose!.roll*p.stance*parity));
      shoveP=centreWorld.sub(centre.applyQuaternion(shoveQ));
    }
    const soleRotations=[footQ.clone(),footQ.clone()];
    // Present the heel to the edge, then flatten the shoe before the catch.
    // Include that ankle orientation when measuring the leading leg's reach.
    if(footFlip){
      soleRotations[front].multiply(new THREE.Quaternion().setFromAxisAngle(X,-footFlip.heelLead));
      if(shoveQ)soleRotations[back].slerp(shoveQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y,footYaw)),footFlip.rearContact);
      soleRotations[back].multiply(new THREE.Quaternion().setFromAxisAngle(X,footFlip.rearToe));
    }
    if(impossible)soleRotations[back].multiply(new THREE.Quaternion().setFromAxisAngle(Y,impossible.rearYaw))
      .multiply(new THREE.Quaternion().setFromAxisAngle(X,impossible.rearToe))
      .multiply(new THREE.Quaternion().setFromAxisAngle(Z,impossible.rearRoll));
    const footTargets = [new THREE.Vector3(), new THREE.Vector3()];
    for (const i of [front, back]) {
      let z = (i === front ? 1 : -1) * footSpan * parity;
      if (crate?.rebound) {
        // Slide the leading shoe toward its bolts while the back foot
        // holds the tail. A shove-it swaps which truck that actually is.
        const slide = i === front ? crate.rebound.frontFoot : crate.rebound.backFoot;
        z += Math.sign(z) * Math.min(slide, Math.max(0, (z > 0 ? frontZ : -rearZ) - footSpan)) * crate.weight;
      }
      const supportKind = p.grind ? GRIND_CONTACTS[p.grind].support : null;
      if (supportKind === 'front-truck' || p.manual < 0) z = z > 0 ? frontZ : -.10 * scale;
      if (supportKind === 'rear-truck' || p.manual > 0) z = z < 0 ? rearZ : .10 * scale;
      // Set to drop in: the back foot is on the tail that holds the deck there, the front one up on the bolts of the raised end.
      if (setW > 0) z = THREE.MathUtils.lerp(z, z * lead > 0 ? setLeadFoot : setTrailFoot, setW);
      // Darkslide feet stay between the trucks, straddling the rail on a
      // narrow, horizontal catch plane while the deck rolls underneath.
      if (dark > 0) z = THREE.MathUtils.lerp(z,Math.sign(z)*Math.min(.34*scale,frontZ*.60,-rearZ*.60),dark);
      footTargets[i].set(0, surface(0, z) + .006, z).applyQuaternion(catchQ).add(this.boardP);
      if (dark > 0) {
        const underside = new THREE.Vector3(0,-(s.boardToGroundDistance-s.deckThickness)*scale+.006,z)
          .applyQuaternion(catchQ).add(this.boardP);
        footTargets[i].lerp(underside, dark).addScaledVector(this.up, .22 * darkPop);
      }
    }
    if(footFlip){
      // Slide the leading shoe along the raised nose and off its edge before
      // retracting it. The trailing foot catches first; both travel DOWN to
      // the deck, whose centre never follows a foot or a leg deformation.
      const flickLocal=new THREE.Vector3((s.deckHalfWidth*scale+footFlip.sideReach)*p.stance*parity*footFlip.flickSign*footFlip.flick,0,footFlip.noseReach*parity*footFlip.flick);
      footTargets[front].add(flickLocal.applyQuaternion(catchQ)).addScaledVector(this.up,footFlip.frontLift);
      if(shoveQ&&shoveP){
        const tail=(parity>0?s.deckTailLength:s.deckNoseLength)*scale*.86;
        const scoopLocal=new THREE.Vector3(-(s.deckHalfWidth*scale+.12)*p.stance*parity*footFlip.scoopSign*footFlip.scoop,0,-(tail-footSpan)*parity*footFlip.scoop);
        footTargets[back].add(scoopLocal.applyQuaternion(catchQ)).addScaledVector(this.up,footFlip.backLift);
        const tailZ=-THREE.MathUtils.lerp(footSpan,tail,smooth(p.flipProgress/(scoopFlip?.09:.14)))*parity;
        const tailContact=new THREE.Vector3(0,surface(0,tailZ)+.008,tailZ).applyQuaternion(shoveQ).add(shoveP);
        footTargets[back].lerp(tailContact,footFlip.rearContact);
      }else footTargets[back].addScaledVector(this.up,footFlip.backLift);
    }
    if(impossible){
      footTargets[back].add(new THREE.Vector3(impossible.rearSide*p.stance*parity,0,impossible.rearBack*parity).applyQuaternion(catchQ)).addScaledVector(this.up,impossible.rearLift);
      footTargets[front].addScaledVector(this.up,impossible.frontLift)
        .add(new THREE.Vector3(impossible.frontOut*p.stance*parity,0,0).applyQuaternion(catchQ));
    }
    // Pelvis follows the weighted truck while both feet retain their own
    // contact. The bounce is absorbed by knees, never by the rail/deck.
    const pelvis = footTargets[0].clone().add(footTargets[1]).multiplyScalar(.5);
    if (tuck) pelvis.addScaledVector(this.right, -toeOffset);
    if (spin) pelvis.addScaledVector(this.forward, spin.hipAlong).addScaledVector(this.right, spin.hipAcross * p.stance);
    if (crate) pelvis.addScaledVector(this.forward, crate.hip * crate.weight);
    if (crate?.rebound) pelvis.addScaledVector(this.right, crate.rebound.hipAcross * p.stance * crate.weight);
    const load = p.grind ? pivotZ * .24 : p.manual ? pivotZ * .22 : 0;
    pelvis.addScaledVector(Z.clone().applyQuaternion(this.boardQ), load);
    // Set to drop in, he sits back over the foot that is holding the tail down; told to go, his weight comes forward over the other.
    if (setW > 0 || setLean > 0) {
      const half = (setLeadFoot - setTrailFoot) * .5;
      pelvis.addScaledVector(Z.clone().applyQuaternion(this.boardQ), half * (-.64 * setW * (1 - setLean) + .45 * setLean));
    }

    if(mute)pelvis.addScaledVector(Z.clone().applyQuaternion(footQ),-.24*smooth(gw));


    if(endGrab)pelvis.addScaledVector(Z.clone().applyQuaternion(footQ),-.18*smooth(gw)).addScaledVector(Z.clone().applyQuaternion(this.boardQ),-.18*endDirection*smooth(gw));
    // Manuals balance at standing height too; the raised truck determines
    // the leg asymmetry instead of forcing both knees into the grab tuck.
    const fitSoles = waistGrab || !!p.nineHundred || !!backflip || !!footFlip || !!impossible || this.deckCaught ||
      !!crate || !!p.woodCompression || !!p.metalLanding || ridingWall ||
      (airW>0 || !!transfer || !!p.vertExit) && !p.flip && !p.grind && !p.lip;
    let locomotionHeight = .46;
    if (this.locomotionWeight > .001) {
      const scaleY = this.rider.getWorldScale(new THREE.Vector3()).y;
      const hipWorld = this.hips.getWorldPosition(new THREE.Vector3());
      locomotionHeight = Infinity;
      for (let i = 0; i < 2; i++) {
        const leg = this.feet[i];
        // Measure unbent lengths: folded world lengths under the non-uniform
        // cartoon scale underestimate the height of a standing-idle stance.
        const upper = leg.mid.position.length() * leg.root.scale.y * scaleY;
        const lower = leg.end.position.length() * leg.mid.scale.y * scaleY;
        // (a foot that is off a deck in his hand, and is its own, is turned to the deck only to be measured)
        const own = offDeck > 0 && p.carry?.freeFeet ? leg.end.quaternion.clone() : null;
        this.worldRotation(leg.end, soleRotations[i],footFrame,fitSoles);
        leg.end.updateWorldMatrix(true, true);
        const ankleOffset = leg.end.getWorldPosition(new THREE.Vector3())
          .sub(leg.socket.getWorldPosition(new THREE.Vector3()));
        if (own) leg.end.quaternion.copy(own);
        const hipOffset = leg.root.getWorldPosition(new THREE.Vector3()).sub(hipWorld);
        const delta = footTargets[i].clone().add(ankleOffset).sub(pelvis).sub(hipOffset);
        const vertical = delta.dot(this.up);
        const horizontalSq = Math.max(0, delta.lengthSq() - vertical * vertical);
        // Leave some reach in reserve for the sideways stance and affine
        // parent scale; otherwise one knee locks while its sole floats.
        const reachSq = upper * upper + lower * lower + 2 * upper * lower * Math.cos(bodyFlex);
        locomotionHeight = Math.min(locomotionHeight, vertical + Math.sqrt(Math.max(0, reachSq - horizontalSq)));
      }
    }
    const trickHeight = .46 - .29 * gw - .065 * p.charge - .11 * bounce + breathe;
    const restingBreath = Math.sin(p.time*5.6)*.005*(.35+.65*Math.min(1,Math.abs(p.speed)/5));
    // Keep a little reach in reserve under the grind's nonuniform body lean.
    const reserve=waistGrab ? .025*smooth(gw) : uprightGrind ? .025 : backflip ? .025*Math.max(backflip.compression,backflip.rebound) : footFlip ? (scoopFlip?.085:.025)*footFlip.tuck : impossible ? .025*impossible.wrap : 0;
    const height = THREE.MathUtils.lerp(trickHeight, locomotionHeight+restingBreath-reserve, this.locomotionWeight);
    // Pump toward the planted shoes as well as down. Translating the
    // parent alone is cancelled by the two sole constraints below.
    pelvis.addScaledVector(this.up, height - .075 * (p.wallLoad ?? 0));
    if (twistGrip) pelvis.addScaledVector(grabForward, -.06 * twistGrip);
    pelvis.addScaledVector(Y, .14 * p.wallWeight - .055 * (p.wallLoad ?? 0));
    if(airW>0)pelvis.addScaledVector(airAlong,air!.hipAlong*airW).addScaledVector(airChest,air!.hipAcross*airW);
    if (p.wallCrouch && p.wallSeat)
      pelvis.lerp(footTargets[0].clone().add(footTargets[1]).multiplyScalar(.5).add(p.wallSeat), p.wallCrouch);
    if(tweak){
      // Each silhouette owns its pelvis-to-deck relationship. The joints
      // fold in the free space around that relationship, not into the deck.
      const tuck=footTargets[0].clone().add(footTargets[1]).multiplyScalar(.5).addScaledVector(grabForward,tweak.hipForward).addScaledVector(this.up,tweak.hipUp);
      pelvis.lerp(tuck,tweakWeight);
    }
    if (flipPose && !footFlip && !impossible) {
      for (let i = 0; i < 2; i++) {
        if (p.flip === 'imposs' && i === back) continue;
        const lift = p.flip === 'imposs' ? .38 * flipPose.tuck : flipPose.riderLift;
        footTargets[i].addScaledVector(this.up, lift);
        if (i === front && p.flip === 'imposs') footTargets[i].addScaledVector(this.right, .45 * p.stance * flipPose.tuck);
        else if (i === front && Math.abs(flipPose.roll) > 0)
          footTargets[i].addScaledVector(this.right, .15 * p.stance * flipPose.flick);
      }
      pelvis.addScaledVector(this.up, flipPose.riderLift * .7);
    }
    if (p.carry && p.carry.seatWeight > 0) pelvis.y = THREE.MathUtils.lerp(pelvis.y, p.carry.seatY, clamp(p.carry.seatWeight, 0, 1));
    this.hips.getWorldPosition(this.temp);
    const delta = pelvis.clone().sub(this.temp);
    const localZero = this.body.worldToLocal(this.temp.copy(pelvis));
    const oldLocal = this.body.worldToLocal(pelvis.clone().sub(delta));
    // (a deck his feet are off seats nothing: his hips are wherever the rest of him has them)
    this.rider.position.addScaledVector(localZero.sub(oldLocal), 1 - offDeck);
    this.body.updateWorldMatrix(true, true);
    let footError = 0;
    for (let i = 0; i < 2; i++) {
      const kneeForward=tweak?grabForward:waistGrab||p.lip||uprightGrind||backflip||footFlip||impossible||this.deckCaught||ridingWall?Z.clone().applyQuaternion(footQ):this.right.clone().multiplyScalar(p.stance);
      if (p.wallCrouch && p.wallKnees) kneeForward.lerp(p.wallKnees, p.wallCrouch).normalize();
      const pole = this.feet[i].root.getWorldPosition(new THREE.Vector3())
        .addScaledVector(kneeForward, .65).addScaledVector(this.forward, (i === front ? 1 : -1) *
          (ridingWall ? parity * (.12 + .24 * p.wallWeight) : .12 + (transfer ? ST.splay*transfer.crouch+ST.open*transfer.reach : 0) + (spin?.dragHand ? .35 * spin.shape : 0)));
      if (crate) pole.addScaledVector(this.forward, (i === front ? 1 : -1) * crate.splay * crate.weight);
      // Open each knee over its own shoe as the deck comes up.
      if(airW>0)pole.addScaledVector(this.forward,(i===front?1:-1)*.32*Math.max(0,air!.knee)*airW);
      // Perched on a wall each knee goes out over its own end of the deck.
      if (p.wallCrouch && p.wallKnees) pole.addScaledVector(this.forward, (i === front ? 1 : -1) * parity * 1.4 * p.wallCrouch);
      if(tweak)pole.addScaledVector(grabForward,(tweak.kneeForward-.65)*tweakWeight).addScaledVector(this.up,-tweak.kneeDown*tweakWeight).addScaledVector(X.clone().applyQuaternion(grabFrame),tweak.kneeSide*p.stance*tweakWeight);
      const target=footTargets[i].clone();
      const solveWeight=1-offDeck;
      // Shortened Backflip legs need more refinement against the unchanged
      // shoe socket offset; the normal convergence tolerance still exits early.
      if(solveWeight>0){
        const soleQ=soleRotations[i];
        let error=this.solve(this.feet[i],target,soleQ,pole,solveWeight,fitSoles?192:64,footFrame,fitSoles);
        if(fitSoles&&(!scoopFlip||footFlip!.rearContact>.001||footFlip!.turn>.999)){
          // Keep both feet seated after the half-turn while the skater falls;
          // handing back to the old ankle solve at the catch caused a dip.
          // Fit the visible sole at the nose corner too. The contact socket
          // alone cannot account for the curved nose and enlarged footwear.
          const sole=this.feet[i].end.getObjectByName(`sole-${i===0?'right':'left'}`) as THREE.Mesh|undefined;
          if(sole){
            const surfaces=[sole];
            // When the toes lift, the rounded heel upper can touch the edge
            // before the outsole. Fit that visible shoe envelope as well.
            if(p.flip!=='kick')for(const part of ['shoe','shoe-foxing']){
              const mesh=this.feet[i].end.getObjectByName(`${part}-${i===0?'right':'left'}`) as THREE.Mesh|undefined;
              if(mesh)surfaces.push(mesh);
            }
            const support = shoveQ && shoveP ? new THREE.Matrix4().compose(shoveP, shoveQ, new THREE.Vector3(1,1,1)) : this.board.matrixWorld;
            // Also protect interpolation between the rapid departure keys.
            const margin = .003 + .020 * (footFlip?.departure ?? 0);
            let clearance = 0;
            for (const mesh of surfaces) clearance = Math.max(clearance, skateShoeLift(mesh, support, s, margin));
            if(clearance>0){target.addScaledVector(Y.clone().applyQuaternion(shoveQ??catchQ),clearance);error=this.solve(this.feet[i],target,soleQ,pole,1,192,footFrame,true);}
          }
        }
        footError=Math.max(footError,error);
      }
    }

    if(setW>0){
      // Stood on his tail he is at his ease: his arms hang, and he is looking down the drop he is about to
      // take. Both go as his weight comes forward for it.
      const ease=setW*(1-setLean);
      for(let i=0;i<2;i++){
        const hand=this.hands[i],side=i===0?1:-1;
        this.armBefore[i]??=hand.root.quaternion.clone();
        hand.root.rotation.z+=side*.30*ease;
        hand.mid.rotation.x+=.10*ease;
      }
      if(this.head){
        this.headBefore??=this.head.quaternion.clone();
        const pipeward=Z.clone().applyQuaternion(this.boardQ).multiplyScalar(lead);pipeward.y=0;
        const chest=this.right.clone().multiplyScalar(p.stance);chest.y=0;
        if(pipeward.lengthSq()>1e-6&&chest.lengthSq()>1e-6){
          pipeward.normalize();chest.normalize();
          const turn=Math.sign(chest.clone().cross(pipeward).y)||1;
          this.turnJoint(this.head,Y,turn*.62*ease);
          this.turnJoint(this.head,Y.clone().cross(pipeward).normalize(),.16*ease);
        }
      }
    }
    // (a hand that is on the board, or on its way to or from it, is the grab's: these come in as it is freed)
    const handsFree=1-smooth(gw/(transfer?.9:.45));
    if (p.launchTurn && turn > 0 && turn < 1 && handsFree) {
      // Keep the hips in skate stance. Turn the shoulders toward travel
      // and curl over the leading knee, even when riding switch.
      const axis = p.launchTurn.axis;
      const chin = smooth(turn / .26) * (1 - smooth((turn - .43) / .32));
      const dive = smooth(turn / .36) * (1 - smooth((turn - .48) / .42));
      const lead = -airChest.dot(axis);
      if (this.waist) {
        this.waistBefore ??= this.waist.quaternion.clone();
        this.waist.rotation.x += .30 * tuck;
        this.turnJoint(this.waist, Y, .42 * lead * dive);
        this.turnJoint(this.waist, axis, .50 * dive);
      }
      if (this.spine) {
        this.spineBefore ??= this.spine.quaternion.clone();
        this.turnJoint(this.spine, Y, .32 * lead * dive);
        this.turnJoint(this.spine, axis, .30 * dive);
      }
      if (this.chest) {
        this.chestBefore ??= this.chest.quaternion.clone();
        this.turnJoint(this.chest, axis, .21 * chin);
      }
      if (this.head?.parent) {
        this.neckBefore ??= this.head.parent.quaternion.clone();
        // Lift the chin before the knees open, still looking downrange.
        const look = smooth(turn / .18) * (1 - smooth((turn - .7) / .3));
        this.turnJoint(this.head.parent, Y, (.9 * look - .46 * dive) * lead);
        this.turnJoint(this.head.parent, axis, .2 * look + .17 * chin);
      }
      this.tuckElbowsBefore = this.hands.map(hand => hand.mid.quaternion.clone());
      for (const i of [0, 1] as const) {
        // Sweep down to the outside of each bent knee, lead arm first.
        // Follow the solved legs so the gloves stay clear of the face.
        const delay = .035 * (i ? -lead : lead);
        const arms = smooth(turn / (.34 + delay)) * (1 - smooth((turn - .54) / .4)) * handsFree;
        const hand = this.hands[i];
        this.armBefore[i] ??= hand.root.quaternion.clone();
        const side = i === front ? 1 : -1;
        const target = this.feet[i].mid.getWorldPosition(new THREE.Vector3())
          .addScaledVector(this.up, .12).addScaledVector(this.forward, .11 * side);
        // Leave a bend in the elbow when the far knee is out of reach.
        const shoulder = hand.root.getWorldPosition(new THREE.Vector3());
        const elbow = hand.mid.getWorldPosition(new THREE.Vector3());
        const reach = shoulder.distanceTo(elbow) + hand.end.getWorldPosition(this.temp).distanceTo(elbow);
        target.sub(shoulder).clampLength(0, .92 * reach).add(shoulder);
        const pole = shoulder.addScaledVector(this.forward, .53 * side).addScaledVector(airChest, -.23);
        solveTwoBoneIk({root: hand.root, mid: hand.mid, end: hand.end, target, pole, weight: arms});
      }
    }
    // Out of the grab he is folded over the board at the waist: the grab's own hinge takes over from this as its hand goes down.
    if(transfer&&this.waist&&!p.flip&&!p.grind){
      this.waistBefore??=this.waist.quaternion.clone();
      this.waist.quaternion.slerp(this.waistRest.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(ST.waistLean,0,0,'ZXY'))),transfer.hold);
    }
    // The reach below turns the elbow in all three axes. Save the
    // unsolved pose so a redraw cannot fold the same arm a second time.
    if(airW>0)this.tuckElbowsBefore??=this.hands.map(hand=>hand.mid.quaternion.clone());
    if((vertLoad>0||transfer)&&handsFree>.001&&!p.flip&&!p.grind){
      for(let i=0;i<2;i++){
        const hand=this.hands[i],side=i===0?1:-1;
        hand.root.rotation.z+=side*(.16*vertLoad+.28*(transfer?.reach??0))*handsFree;
        hand.root.rotation.x+=(.18*vertLoad+(i===front?.23:-.16)*(transfer?.reach??0))*handsFree;
        hand.mid.rotation.x+=(.48*vertLoad+.34*(transfer?.tuck??0))*handsFree;
        // (in a transfer his free arms are out and forward of him, elbows bent: ready for the wall, not hung at his sides)
        if(transfer){hand.root.rotation.z+=side*ST.armOut*transfer.hold*handsFree;hand.root.rotation.x+=ST.armFore*transfer.hold*handsFree;hand.mid.rotation.x+=ST.elbow*transfer.hold*handsFree;}
      }
    }
    if(airW>0||thrown){
      // Everything above the hips, turned in the world about the hang's axes
      // (or the transfer's), from the trunk outward so each part adds to the last.
      // Each joint is turned in its own parent (turnJoint). Nothing is read
      // back out of a world matrix as a rotation: under the rider's cartoon
      // proportions those matrices are sheared, and a side-on hang (a quarter
      // turn, then a quarter turn) sits exactly where a sheared matrix has no
      // one rotation to give, so the answer would jump.
      const turnJoint=(node:THREE.Object3D|undefined,axis:THREE.Vector3,angle:number):void=>this.turnJoint(node,axis,angle);
      if(this.spine)this.spineBefore??=this.spine.quaternion.clone();
      if(this.chest)this.chestBefore??=this.chest.quaternion.clone();
      if(this.head)this.headBefore??=this.head.quaternion.clone();
      // As the deck catches up with his eyes, let the turn lead run out.
      const spot=airW>0?air!.look*airW*smooth((.95+this.forward.dot(airAlong))/.56):0;
      if(airW>0){
        // Fold at the hips while the eyes remain on the landing. Tipping
        // the entire rider through this angle would roll his legs as well.
        if(this.waist){
          this.waistBefore??=this.waist.quaternion.clone();
          turnJoint(this.waist,airFold,.70*air!.crouch*airW);
        }
        turnJoint(this.spine,airAcross,.55*air!.bow*airW);
        turnJoint(this.spine,airUp,-airFacing*.5*air!.twist*airW+.4*spot);
        turnJoint(this.chest,airAcross,.45*air!.bow*airW);
      }
      if(thrown)turnJoint(this.head,spineAxis!,thrown.head*freed);
      if(airW>0){
        turnJoint(this.head,airFold,-.44*air!.crouch*airW);
        turnJoint(this.head,airAcross,air!.head*airW);
        turnJoint(this.head,airUp,spot);
      }
      const shoulders=[this.hands[0].root.getWorldPosition(new THREE.Vector3()),this.hands[1].root.getWorldPosition(new THREE.Vector3())];
      const between=shoulders[0].clone().sub(shoulders[1]),half=Math.max(.05,between.length()*.5);
      // The way he is going over in a transfer: the arm on that side leads.
      const over=thrown?spineAxis!.clone().cross(airUp):null;
      for(const i of [0,1] as const){
        const hand=this.hands[i],offset=between.clone().multiplyScalar(i?-.5:.5);
        this.armBefore[i]??=hand.root.quaternion.clone();
        if(airW>0){
          // +1 for the arm on the up-the-wall side, -1 for the other; in between through a spin.
          const side=clamp(offset.dot(airAlong)/half,-1,1),high=.5+.5*side;
          const [upper,lower]=air!.arms,mix=(a:number,b:number)=>b+(a-b)*high;
          // Drag trails the wall. Balance follows the shoulders even
          // halfway through the turn, when neither arm is higher up it.
          turnJoint(hand.root,airAcross,mix(upper.trail,lower.trail)*airW);
          turnJoint(hand.root,offset.clone().cross(airUp).normalize(),mix(upper.spread,lower.spread)*airW);
          turnJoint(hand.root,airFold,-mix(upper.swing,lower.swing)*airW);
          hand.mid.rotation.x-=mix(upper.elbow,lower.elbow)*airW;
          hand.end.rotation.x+=mix(upper.wrist,lower.wrist)*airW;
          // Dip the leading glove past the outside of the knee. The
          // fingers follow the moving truck without ever taking a grip.
          const reach=.68*airW*smooth((air!.knee-.35)/.55)*smooth((.22-air!.lean)/.17)*handsFree;
          if(i===front&&reach>.001){
            const z=parity>0?frontZ:rearZ;
            const target=new THREE.Vector3((s.deckHalfWidth*scale+.12)*p.stance*parity,
              surface(0,z)+.12,z+.20*parity).applyQuaternion(this.boardQ).add(this.boardP);
            const shoulder=hand.root.getWorldPosition(new THREE.Vector3());
            const elbow=hand.mid.getWorldPosition(new THREE.Vector3());
            const length=shoulder.distanceTo(elbow)+hand.end.getWorldPosition(this.temp).distanceTo(elbow);
            target.sub(shoulder).clampLength(0,.94*length).add(shoulder);
            const pole=shoulder.addScaledVector(this.forward,.63).addScaledVector(airChest,.24);
            solveTwoBoneIk({root:hand.root,mid:hand.mid,end:hand.end,target,pole,weight:reach,
              solveSpace:hand.root.parent!});
          }
        }
        if(thrown&&over){
          // Let go of the board, each arm stands off the body on its own side
          // (the leading one further), folding at the elbow as it comes out.
          const ahead=clamp(offset.dot(over)/half,-1,1),lead=.5+.5*ahead;
          const stand=(thrown.arms[1]+(thrown.arms[0]-thrown.arms[1])*lead)*freed;
          turnJoint(hand.root,spineAxis!,-ahead*stand);
          hand.mid.rotation.x-=.32*Math.max(0,stand);
          // Open the elbows past the shoulders as the legs reach for
          // the wall. Follow the arm's actual plane through the bank.
          const brace=thrown.reach*freed;
          if(brace>0){
            const open=hand.mid.getWorldPosition(this.temp).sub(shoulders[i]).normalize().cross(offset);
            const swing=(ST.armOut+.16*lead)*brace*open.length()/half;
            turnJoint(hand.root,open.normalize(),swing);
            hand.mid.rotation.x-=ST.elbow*brace;
          }
        }
      }
    }
    this.board.userData.vertMotion={pump:vertLoad,transfer:transfer??null,kneeFlex:bodyFlex,air:airW>0?air:null};
    const inward=p.flip==='inward-heel';
    const balanceMotion=impossible??(scoopFlip?footFlip:null);
    if((footFlip||impossible)&&this.waist){
      // The board pitches up under him. Counter that pitch at the waist,
      // keep his head over the grip and let his shoulders lead the catch.
      const gather=footFlip?.tuck??impossible!.wrap;
      const counterPitch=-this.pitch*(Math.cos(p.deckYaw)<0? -1:1)*deckAlignment;
      this.waistBefore??=this.waist.quaternion.clone();
      this.turnJoint(this.waist,this.right,.8*counterPitch);
      this.turnJoint(this.waist,airFold,.40*gather);
      if(this.head){
        this.headBefore??=this.head.quaternion.clone();
        this.turnJoint(this.head,this.right,.16*gather);
      }
      // Preserve the existing opposing sweeps for scoops and wraps.
      // On a simple flip the leading arm opens first, the rear catches up.
      if(footFlip&&!scoopFlip){
        for(const i of [front,back]){
          const arm=this.hands[i].root;
          this.armBefore[i]??=arm.quaternion.clone();
          const opening=i===front ? .98*gather+.22*footFlip.flick : .82*gather-.18*footFlip.flick;
          this.turnJoint(arm,this.right,(i===front?-1:1)*opening);
        }
      }
    }
    if(balanceMotion&&balanceMotion.arms>0){
      if(this.spine){this.spineBefore??=this.spine.quaternion.clone();this.spine.rotation.y+=balanceMotion.counter*p.stance;}
      for(const i of [front,back]){
        const hand=this.hands[i],other=this.hands[1-i];
        const shoulder=hand.root.getWorldPosition(new THREE.Vector3());
        const outward=shoulder.clone().sub(other.root.getWorldPosition(new THREE.Vector3()));
        outward.addScaledVector(this.up,-outward.dot(this.up)).normalize();
        const toeDirection=Z.clone().applyQuaternion(footQ);
        const armHeight=inward?(i===front?.12:.52):(i===front?(scoopFlip?.38:.48):(scoopFlip?.10:.28));
        const armForward=inward?(i===front?.32:-.20):(i===front?.08:(scoopFlip?-.35:-.18));
        const direction=outward.addScaledVector(this.up,armHeight-(scoopFlip?.50:.65)*balanceMotion.armSweep)
          .addScaledVector(toeDirection,armForward+(scoopFlip?.50:.42)*balanceMotion.armSweep).normalize();
        const reach=shoulder.distanceTo(hand.mid.getWorldPosition(new THREE.Vector3()))+
          hand.mid.getWorldPosition(new THREE.Vector3()).distanceTo(hand.end.getWorldPosition(new THREE.Vector3()));
        const relative=this.rotationOf(hand.end).invert().multiply(this.rotationOf(hand.socket));
        const along=(axis:THREE.Vector3)=>{
          const y=axis.clone().negate(),x=y.clone().cross(this.up);
          if(x.lengthSq()<1e-8)x.crossVectors(y,this.forward);x.normalize();
          return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,x.clone().cross(y).normalize())).multiply(relative.clone().invert());
        };
        const target=shoulder.clone().addScaledVector(direction,reach*(inward?(i===front?.91:1.02):scoopFlip?(i===front?1.00:.82+.15*balanceMotion.armSweep):1.04));
        const pole=shoulder.clone().addScaledVector(toeDirection,.25).addScaledVector(this.up,.2);
        this.solve(hand,target,along(direction),pole,balanceMotion.arms);
        const forearm=hand.end.getWorldPosition(new THREE.Vector3()).sub(hand.mid.getWorldPosition(new THREE.Vector3())).normalize();
        this.worldRotation(hand.end,this.rotationOf(hand.end).slerp(along(forearm),balanceMotion.arms));
      }
    }
    if (crate) this.poseCrate(crate, p.stance);
    if (spin) this.poseGroundSpin(spin, p);
    let handError = 0;
    if(p.revert && p.revert.reach>0){
      if(this.spine){this.spineBefore??=this.spine.quaternion.clone();this.spine.rotation.x+=.28*p.revert.knee-.06*p.revert.rebound;}
      const hand=this.hands[(p.revertSign??1)>0?1:0],other=this.hands[(p.revertSign??1)>0?0:1];
      const shoulder=hand.root.getWorldPosition(new THREE.Vector3());
      const outward=shoulder.clone().sub(other.root.getWorldPosition(new THREE.Vector3()));
      outward.addScaledVector(this.up,-outward.dot(this.up)).normalize().addScaledVector(this.up,-.95-.12*p.revert.rebound).normalize();
      const reach=shoulder.distanceTo(hand.mid.getWorldPosition(new THREE.Vector3()))+
        hand.mid.getWorldPosition(new THREE.Vector3()).distanceTo(hand.end.getWorldPosition(new THREE.Vector3()));
      const relative=this.rotationOf(hand.end).invert().multiply(this.rotationOf(hand.socket));
      const wristAlong=(direction:THREE.Vector3)=>{
        // The glove's fingers extend along -Y; -Z is its palm normal.
        const handY=direction.clone().negate(),handX=handY.clone().cross(this.up);
        if(handX.lengthSq()<1e-8)handX.crossVectors(handY,this.forward);
        handX.normalize();
        const handZ=handX.clone().cross(handY).normalize();
        return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(handX,handY,handZ)).multiply(relative.clone().invert());
      };
      const handQ=wristAlong(outward);
      const target=shoulder.clone().addScaledVector(outward,reach+.13);
      // The elbow bends below the shoulder while the upper arm lengthens.
      const pole=shoulder.clone().addScaledVector(this.up,-.65).addScaledVector(outward,.25).addScaledVector(this.forward,.15);
      // Blend the entire solved chain, not just its hand target. A partly
      // weighted target still applies the full elbow pole, reversing the bend
      // on entry and snapping back to the riding elbow when reach hits zero.
      const joints=[hand.root,hand.mid,hand.end];
      const riding=joints.map(joint=>joint.quaternion.clone());
      this.solve(hand,target,handQ,pole,1);
      const forearm=hand.end.getWorldPosition(new THREE.Vector3()).sub(hand.mid.getWorldPosition(new THREE.Vector3())).normalize();
      this.worldRotation(hand.end,wristAlong(forearm));
      for(let i=0;i<joints.length;i++)joints[i].quaternion.slerpQuaternions(riding[i],joints[i].quaternion.clone(),p.revert.reach);
      this.board.userData.skateRevert={...p.revert,hand:hand.socket.name};
    }else delete this.board.userData.skateRevert;
    delete this.board.userData.skateUnderRail;
    if (this.manualWeight > .001 && !p.grind && !p.lip && gw < .001 && p.wallWeight < .001) {
      const sway = Math.sin(p.time*3.6), counter = Math.sin(p.time*3.6-.65);
      for (let i=0; i<2; i++) {
        const hand = this.hands[i], side = i===front ? 1 : -1, w = this.manualWeight;
        // One hand rises as the other lowers; shoulders anticipate the
        // needle, then elbows and wrists follow with a small delayed wobble.
        hand.root.rotation.z += w*(.20*sway-.28*this.manualBalance);
        hand.root.rotation.x += w*side*(.16*counter+.30*this.manualBalance);
        hand.mid.rotation.x += w*(.08+.10*Math.sin(p.time*3.6-side*.75));
        hand.end.rotation.x += w*side*.12*Math.sin(p.time*3.6-1.2);
      }
    }
    if (gw > .001) {
      if(waistGrab&&this.spine&&this.waist){
        this.spineBefore??=this.spine.quaternion.clone();
        this.waistBefore??=this.waist.quaternion.clone();
        // Leave room for the bank and the vert-air pitch at full extension.
        // The trailing hand still solves to the toe edge after the fold.
        const waistPitch=kiteIndy?.45:tweak?tweak.waistPitch:mute?(toeGrab?1.32:1.40):endGrab?.30:1.69;
        const ballWaist=mute?ST.waist:Math.min(waistPitch,ST.waist+Math.max(0,1-scale)*1.20);
        const indyBank=-.58-Math.max(0,1-scale)*1.25*ball;
        const hinge=this.waistRest.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(endGrab||tweak?waistPitch:waistPitch+(ballWaist-waistPitch)*ball,tweak?tweak.waistTwist*p.stance:0,endGrab?(parity*endDirection<0?1.185:1.38)*p.stance*parity*endDirection:(kiteIndy?-.32:tweak?tweak.waistBank:mute?.62:indyBank)*p.stance,'ZXY')));
        const spineFold=tweak?this.spineRest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X,tweak.spinePitch)):mute?this.spineRest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X,.22)):this.spineRest;
        this.spine.quaternion.slerp(spineFold,smooth(gw));
        this.waist.quaternion.slerp(hinge,grabFold);
      }
      const handIndex=endGrab?(parity*endDirection>0?front:back):grab.hand==='leading'?front:back;
      const hand = this.hands[handIndex];
      const toeSign = p.stance * parity;
      const x = grab.edge === 'toe' ? s.deckHalfWidth * scale * toeSign : grab.edge === 'heel' ? -s.deckHalfWidth * scale * toeSign : 0;
      const z = grab.edge === 'nose' ? s.deckNoseLength * scale * .96 : grab.edge === 'tail' ? -s.deckTailLength * scale * .96
        // Reach along the heel edge past the leading thigh in a seated Melon.
        : (twistGrip ? -.07 : melon ? .26 : grab.hand === 'leading' ? .10 : -.10) * parity;
      const target = this.board.localToWorld(new THREE.Vector3(x, surface(x, z), z));
      // Palm faces inward at the selected rail/tip; fingers curl underneath.
      // A palm-down floor-plant basis points the fingers away from the deck
      // and forces the wrist below it. Resolve the
      // persistent glove mount too: left/right rest orientations differ.
      const relative = this.rotationOf(hand.end).invert().multiply(this.rotationOf(hand.socket));
      const across = new THREE.Vector3(x || 0, 0, grab.edge === 'nose' || grab.edge === 'tail' ? Math.sign(z) : 0);
      if (across.lengthSq() < .001) across.set(toeSign, 0, 0);
      across.normalize().applyQuaternion(this.boardQ);
      const handY = Y.clone().applyQuaternion(this.boardQ);
      const handX = handY.clone().cross(across).normalize();
      const handQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(handX, handY, across)).multiply(relative.invert());
      const pole = twistGrip ? this.board.localToWorld(new THREE.Vector3(1.15 * toeSign, .97, -.32 * parity))
        : method?hand.root.getWorldPosition(new THREE.Vector3()).addScaledVector(grabForward,-.75).addScaledVector(X.clone().applyQuaternion(grabFrame),-.65*p.stance).addScaledVector(this.up,-.60)
        :stalefish?this.board.localToWorld(new THREE.Vector3(-s.deckHalfWidth*scale*toeSign-.40*toeSign,surface(x,z)+.50,-1.0*parity))
        :method||japan?hand.root.getWorldPosition(new THREE.Vector3()).addScaledVector(across,.60).addScaledVector(Z.clone().applyQuaternion(this.boardQ),(stalefish?-.30:.30)*parity).addScaledVector(handY,-.25)
        :hand.root.getWorldPosition(new THREE.Vector3()).addScaledVector(this.right,(grab.edge === 'heel' ? -1 : 1)*p.stance*.7).addScaledVector(this.forward,grab.hand === 'leading'?.3:-.45);
      // The waist fold and independent segment elasticity supply reach
      // while both feet retain their deck contacts.
      const shoulder = hand.root.getWorldPosition(new THREE.Vector3());
      const reach = shoulder.distanceTo(hand.mid.getWorldPosition(new THREE.Vector3())) +
        hand.mid.getWorldPosition(new THREE.Vector3()).distanceTo(hand.end.getWorldPosition(new THREE.Vector3())) + .12;
      const distance = shoulder.distanceTo(target);
      if (distance > reach && this.spine && !p.nineHundred && !waistGrab) {
        // The spine is a true joint; bend it toward this hand's contact.
        const chest = this.spine;
        this.spineBefore = chest.quaternion.clone();
        const from = chest.parent!.worldToLocal(shoulder.clone()).sub(chest.position).normalize();
        const to = chest.parent!.worldToLocal(target.clone().addScaledVector(this.up, .32)).sub(chest.position).normalize();
        const bend = new THREE.Quaternion().setFromUnitVectors(from, to);
        const angle = new THREE.Quaternion().angleTo(bend);
        const limited = new THREE.Quaternion().slerp(bend, Math.min(1, 1.40 / Math.max(.001, angle)) * gw);
        chest.quaternion.premultiply(limited);
      }
      // During a transfer the hang can leave the hand behind the shoulder.
      // A halfway wrist target can then pass through the shoulder and flip
      // the elbow. Ease the whole arm from the outgoing pose into the solved
      // grip, keeping the ordinary contact solve at full weight.
      const handWeight=waistGrab||twistGrip?smooth(gw/.95):smooth(gw);
      const reaching=transfer&&waistGrab&&handWeight<1;
      const before=reaching?[hand.root,hand.mid,hand.end].map(joint=>joint.quaternion.clone()):null;
      // Swing outside the knee on the way in and out. The offset vanishes
      // at full contact, where the target must be exactly on the edge.
      const reachTarget=twistGrip&&handWeight<1 ? target.clone().addScaledVector(across,Math.sqrt(1-handWeight)) : target;
      handError = this.solve(hand, reachTarget, handQ, pole, reaching?1:handWeight,waistGrab?192:64,waistGrab?this.body:undefined,waistGrab);
      if(reachTarget!==target)handError=hand.socket.getWorldPosition(this.temp).distanceTo(target);
      if(before){
        hand.root.quaternion.slerp(before[0],1-handWeight);
        hand.mid.quaternion.slerp(before[1],1-handWeight);
        hand.end.quaternion.slerp(before[2],1-handWeight);
        handError=hand.socket.getWorldPosition(this.temp).distanceTo(target);
      }
      if(waistGrab&&gw>.95&&this.waist){
        // A small waist adjustment absorbs the changing segment elasticity;
        // it cannot collapse the legs or turn into the old deep spine fold.
        // The turn is measured where it can be: below the visual's uneven
        // scale the arm keeps its length, so in the waist's parent space the
        // triangle waist, shoulder, wrist goal gives the swing that leaves
        // the goal one arm's length from the shoulder. The hand error cannot
        // size it, because an arm that is out of reach solves to a bent pose
        // whose error is several times the gap. On the 0.74 board the hinge
        // always ends a little short of the smaller deck; fixed steps overshot
        // that need and jumped a whole step whenever it grew during the hold.
        // The fixed step is kept for an arm that should reach and still
        // misses, and the total turn keeps the bound those steps had.
        const waist=this.waist,parent=waist.parent!,attempts=transfer ? 9 : scale<.95?5:3,step=scale<.95?.035:.025;
        const fromWaist=(world:THREE.Vector3)=>parent.worldToLocal(world.clone()).sub(waist.position);
        let budget=attempts*step;
        for(let attempt=0;attempt<attempts&&budget>1e-4&&handError>.003;attempt++){
          const wrist=hand.end.getWorldPosition(new THREE.Vector3());
          const wristGoal=target.clone().sub(hand.socket.getWorldPosition(new THREE.Vector3())).add(wrist);
          const shoulder=fromWaist(hand.root.getWorldPosition(new THREE.Vector3())),goal=fromWaist(wristGoal);
          const bend=new THREE.Quaternion().setFromUnitVectors(shoulder.clone().normalize(),goal.clone().normalize()),angle=new THREE.Quaternion().angleTo(bend);
          // Just short of straight: a locked elbow leaves the arm solve no triangle.
          const elbow=fromWaist(hand.mid.getWorldPosition(new THREE.Vector3()));
          const reach=(shoulder.distanceTo(elbow)+elbow.distanceTo(fromWaist(wrist)))*.998;
          const needed=angle-Math.acos(clamp((shoulder.lengthSq()+goal.lengthSq()-reach*reach)/(2*shoulder.length()*goal.length()),-1,1));
          const turn=Math.min(!transfer && needed>1e-4 ? needed : step,budget,angle);
          if(turn<1e-5)break;
          budget-=turn;
          waist.quaternion.premultiply(new THREE.Quaternion().slerp(bend,turn/Math.max(.001,angle)));
          handError=this.solve(hand,target,handQ,pole,1,192,this.body,true);
        }
      }
      if (handError > .005 && gw > .95 && this.spine && !p.nineHundred && !waistGrab) {
        // Deep heel-side/Japan tweaks can move the glove's wrist offset above
        // the grip. Fit the shoulder to that actual wrist target as well.
        for (let attempt = 0; attempt < 2 && handError > .005; attempt++) {
          const wristGoal = target.clone().sub(hand.socket.getWorldPosition(new THREE.Vector3()))
            .add(hand.end.getWorldPosition(new THREE.Vector3()));
          const chest = this.spine;
          this.spineBefore ??= chest.quaternion.clone();
          const a = chest.parent!.worldToLocal(hand.root.getWorldPosition(new THREE.Vector3())).sub(chest.position).normalize();
          const b = chest.parent!.worldToLocal(wristGoal.addScaledVector(this.up, .20)).sub(chest.position).normalize();
          chest.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(a, b));
          handError = this.solve(hand, target, handQ, pole);
        }
      }
      if(melon||method||mute||stalefish||japan){
        const free=this.hands[stalefish?front:back],shoulder=free.root.getWorldPosition(new THREE.Vector3());
        const toe=tweak?grabForward:Z.clone().applyQuaternion(footQ);
        const outward=shoulder.clone().sub(hand.root.getWorldPosition(new THREE.Vector3()));
        outward.addScaledVector(this.up,-outward.dot(this.up)).normalize();
        const direction=outward.addScaledVector(toe,method?.70:japan?-.60:stalefish?-.65:mute?-.90:-.95).addScaledVector(this.up,japan?.22:stalefish?.50:mute?.12:method?-.35:.18).normalize();
        const length=shoulder.distanceTo(free.mid.getWorldPosition(new THREE.Vector3()))+free.mid.getWorldPosition(new THREE.Vector3()).distanceTo(free.end.getWorldPosition(new THREE.Vector3()));
        const mount=this.rotationOf(free.end).invert().multiply(this.rotationOf(free.socket));
        const y=direction.clone().negate(),x=y.clone().cross(this.up).normalize();
        const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,x.clone().cross(y).normalize())).multiply(mount.invert());
        const chainFade=method||(mute&&Boolean(transfer));
        const freeJoints=[free.root,free.mid,free.end],freeBase=chainFade?freeJoints.map(joint=>joint.quaternion.clone()):null;
        this.solve(free,shoulder.clone().addScaledVector(direction,length+.08),rotation,shoulder.clone().addScaledVector(toe,method?.35:-.4).addScaledVector(this.up,method?-.55:.2),chainFade?1:smooth(gw),128,this.body,true);
        // Fade the full arm chain; blending only its target can swing
        // the elbow across the head as the arched torso folds or releases.
        if(freeBase)for(let i=0;i<freeJoints.length;i++)freeJoints[i].quaternion.slerpQuaternions(freeBase[i],freeJoints[i].quaternion.clone(),method?smooth(gw/.65):smooth(gw));
      }
      if (transfer && ball > 0 && this.head?.parent) {
        // Uncurl the neck as the board comes up. The gripping shoulder and
        // wrist are already solved, so the gaze can lead the turn freely.
        const neck = this.head.parent;
        this.neckBefore ??= neck.quaternion.clone();
        const axis = this.head.getWorldPosition(new THREE.Vector3()).sub(neck.getWorldPosition(new THREE.Vector3())).normalize().cross(this.up);
        // A partial reach can end before the knees have opened. Let
        // the neck return with the hinge, including that last frame.
        const extension = .38 * ball * grabFold * axis.length();
        this.turnJoint(neck, axis.normalize(), extension);
      } else if (twistGrip && this.head?.parent) {
        // The head leads the turn while the chest leans back. Keep the
        // landing just below the gaze instead of staring up through all 900°.
        const neck = this.head.parent;
        this.neckBefore ??= neck.quaternion.clone();
        const gaze = this.head.getWorldDirection(new THREE.Vector3());
        const pitch = Math.asin(clamp(gaze.y, -1, 1));
        this.turnJoint(neck, gaze.cross(Y).normalize(), -(pitch + .14) * twistGrip);
      } else if (toeGrab && this.head?.parent) {
        // Spot the landing instead of following the gripping shoulder
        // all the way down. The wrist remains on the selected edge.
        const neck=this.head.parent;
        this.neckBefore??=neck.quaternion.clone();
        neck.rotateX(-.28*grabFold);
      } else if (kiteIndy && this.head?.parent) {
        // Both hands are occupied. Let the eyes find the landing as the
        // line pitches him through the apex, without moving either shoulder.
        const neck = this.head.parent;
        this.neckBefore ??= neck.quaternion.clone();
        const weight = smooth(gw) * smooth(this.airAge / .27);
        neck.rotation.x += weight * (.35 * Math.tanh(-(p.verticalVelocity ?? 0) / 6) + .12 * Math.sin(p.time * 8));
        neck.rotation.z += weight * p.stance * .2 * Math.sin(p.time * 6.5);
      }
      if (!kiteIndy && !p.nineHundred && gw > .01) {
        // Let the free arm counter the pitch on a sustained grab. The
        // gripping hand, deck and soles keep their exact solved transforms.
        const free = this.hands[1 - handIndex];
        const reach = smooth(gw) * (transfer ? .8 * transfer.tuck : smooth(this.airAge / .32));
        const phase = transfer ? 2 * Math.PI * transfer.progress : p.time * 9;
        free.root.rotation.x += .19 * reach * Math.sin(phase);
        free.mid.rotation.x += .25 * reach * Math.cos(phase - .5);
      }
      this.board.userData.skateGrab = { kind: grabKind, hand: hand.socket.name, target: target.toArray(), error: handError };
    } else delete this.board.userData.skateGrab;
    if (flipPose) {
      const turn = new THREE.Quaternion();
      if (impossible) {
        const rear=this.feet[back],side=back===0?'right':'left';
        const toe=this.rider.getObjectByName(`socket-toe-${side}`),heel=this.rider.getObjectByName(`socket-heel-${side}`);
        const axis=toe&&heel?toe.getWorldPosition(new THREE.Vector3()).sub(heel.getWorldPosition(new THREE.Vector3())).normalize()
          :Z.clone().transformDirection(rear.end.matrixWorld);
        this.boardQ.premultiply(turn.setFromAxisAngle(axis,-impossible.angle*p.stance));
        const normal=Y.clone().applyQuaternion(this.boardQ),samples:THREE.Vector3[]=[];
        let minimum=Infinity;
        for(const part of ['shoe','sole','shoe-foxing','shoe-tongue']){
          const mesh=rear.end.getObjectByName(`${part}-${side}`) as THREE.Mesh|undefined;
          if(!mesh)continue;mesh.updateWorldMatrix(true,false);
          for(let i=0;i<mesh.geometry.attributes.position.count;i++){
            const point=new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld);
            samples.push(point);minimum=Math.min(minimum,point.dot(normal));
          }
        }
        // A smooth support point on the actual shoe moves from sole to edge
        // and instep. Project it onto the hull's supporting plane so the
        // rotating deck cannot cut through the foot between those contacts.
        if(!samples.length){const point=rear.socket.getWorldPosition(new THREE.Vector3());samples.push(point);minimum=point.dot(normal);}
        const supportPoint=new THREE.Vector3();let total=0;
        for(const point of samples){const weight=Math.exp(-85*(point.dot(normal)-minimum));supportPoint.addScaledVector(point,weight);total+=weight;}
        supportPoint.divideScalar(total);supportPoint.addScaledVector(normal,minimum-supportPoint.dot(normal)-.004);
        const pivotWorld=rear.socket.getWorldPosition(new THREE.Vector3()).addScaledVector(this.up,-.006)
          .lerp(supportPoint,impossible.wrap);
        const intrusion=pivotWorld.dot(normal)-minimum+.003;
        if(intrusion>0)pivotWorld.addScaledVector(normal,-intrusion);
        // Roll toward the toe cap while the grip faces down, keeping the
        // returning deck in front of the ankle rather than through the calf.
        const toeTangent=axis.clone().addScaledVector(normal,-axis.dot(normal)).normalize();
        const inverted=smooth(clamp((-normal.dot(this.up)-.25)/.60,0,1))*impossible.edge;
        const toeLimit=Math.max(...samples.map(point=>point.dot(axis)))-.045;
        const advance=Math.max(0,Math.min(.23*inverted,(toeLimit-pivotWorld.dot(axis))/Math.max(.1,toeTangent.dot(axis))));
        pivotWorld.addScaledVector(toeTangent,advance);
        // Let the wrap reach the kick while inverted. A pivot stuck partway
        // along the deck swung the end through the bent knee. Follow the
        // taper of the physical end under the shoe, including after a shove.
        const reach=.86+.10*impossible.edge;
        const z=clamp((-footSpan+impossible.slide)*parity,-s.deckTailLength*scale*reach,s.deckNoseLength*scale*reach);
        const width=evaluateSkateboardHalfWidth(s,2*z/(scale*(s.deckTailLength+s.deckNoseLength)));
        const x=-width*scale*.98*p.stance*parity*impossible.edge;
        const pivot=new THREE.Vector3(x,surface(x,z),z);
        this.boardP.copy(pivotWorld).sub(pivot.clone().applyQuaternion(this.boardQ));this.putBoard();
        const inverse=new THREE.Matrix4().copy(this.board.matrixWorld).invert();let closest=Infinity;
        for(const world of samples){
          const point=world.clone().applyMatrix4(inverse);
          if(Math.abs(point.x)>s.deckHalfWidth*scale||point.z< -s.deckTailLength*scale||point.z>s.deckNoseLength*scale)continue;
          closest=Math.min(closest,point.y-surface(point.x,point.z));
        }
        if(Number.isFinite(closest)){this.boardP.addScaledVector(normal,closest-.004);this.putBoard();}
        if(impossible.catchWeight>0){
          const target=this.board.localToWorld(new THREE.Vector3(0,surface(0,footSpan*parity)+.008,footSpan*parity));
          const pole=this.feet[front].root.getWorldPosition(new THREE.Vector3()).addScaledVector(Z.clone().applyQuaternion(footQ),.65);
          this.solve(this.feet[front],target,footQ,pole,impossible.catchWeight,192,footFrame,true);
          let frontClearance=0;
          for(const part of ['shoe','sole','shoe-foxing','shoe-tongue']){
            const mesh=this.feet[front].end.getObjectByName(`${part}-${front===0?'right':'left'}`) as THREE.Mesh|undefined;
            if(!mesh)continue;mesh.updateWorldMatrix(true,false);
            const toBoard=new THREE.Matrix4().copy(this.board.matrixWorld).invert().multiply(mesh.matrixWorld);
            for(let i=0;i<mesh.geometry.attributes.position.count;i++){
              const point=new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(toBoard);
              if(Math.abs(point.x)>s.deckHalfWidth*scale||point.z< -s.deckTailLength*scale||point.z>s.deckNoseLength*scale)continue;
              frontClearance=Math.max(frontClearance,surface(point.x,point.z)+.004-point.y);
            }
          }
          if(frontClearance>0){
            const seated=this.feet[front].socket.getWorldPosition(new THREE.Vector3()).addScaledVector(normal,frontClearance);
            footError=Math.max(footError,this.solve(this.feet[front],seated,footQ,pole,1,192,footFrame,true));
          }
        }
        const contact=pivot.clone().applyQuaternion(this.boardQ).add(this.boardP);
        this.board.userData.skateWrapPivot=contact.toArray();
        this.board.userData.skateImpossible={...impossible,rearFoot:rear.socket.name,frontFoot:this.feet[front].socket.name,
          materialPoint:pivot.toArray(),contact:contact.toArray(),axis:axis.toArray()};
      } else {
        // Roll about the deck's own centre of mass. Rotating about the wheel
        // support origin made the deck rise toward the feet every revolution.
        const centre=new THREE.Vector3(0,surface(0,0)-s.deckThickness*scale*.5,0);
        const centreWorld=footFlip?centre.clone().applyQuaternion(this.boardQ).add(this.boardP):null;
        // Shove about the stable up axis, then flick about the board's length.
        // Mirroring the stance reverses the toe/heel flick, not the label.
        this.boardQ.multiply(turn.setFromAxisAngle(Y, flipPose.yaw * p.stance))
          .multiply(turn.setFromAxisAngle(X, flipPose.pitch * parity))
          .multiply(turn.setFromAxisAngle(Z, -flipPose.roll * p.stance * parity));
        if(centreWorld)this.boardP.copy(centreWorld).sub(centre.applyQuaternion(this.boardQ));
        else this.boardP.addScaledVector(this.up, -flipPose.deckDrop);
        delete this.board.userData.skateWrapPivot;
      }
      this.putBoard();
    } else delete this.board.userData.skateWrapPivot;
    if(!impossible)delete this.board.userData.skateImpossible;
    if(footFlip)this.board.userData.skateFootFlip={...footFlip,kind:p.flip,front:this.feet[front].socket.name,back:this.feet[back].socket.name};
    else delete this.board.userData.skateFootFlip;
    this.board.userData.skateContact = { support: p.wallWeight > .01 ? 'wall-wheels' : p.darkslide ? 'griptape' : p.grind ? GRIND_CONTACTS[p.grind].support
      : p.manual ? p.manual > 0 ? 'rear-wheels' : 'front-wheels' : p.lip ? LIP_CONTACTS[p.lip].support : 'wheels',
      local: [0, this.supportY, this.supportZ], world: this.support.toArray(), footError, handError, bounce,
      bodyFlex, bodyHeight:height, footSpan, locomotionWeight:this.locomotionWeight };
    return true;
  }
}
