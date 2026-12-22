import * as THREE from 'three';

const clamp = (v:number,a=0,b=1) => Math.max(a,Math.min(b,v));
const smooth = (v:number) => {const t=clamp(v);return t*t*(3-2*t);};
/** The same -1..1 every time for the same whole number: what makes one air unlike the next. */
const scatter = (n:number,salt:number) => {const x=Math.sin(n*12.9898+salt*78.233)*43758.5453;return 2*(x-Math.floor(x))-1;};

/** A spine transfer is drawn the way the Shopify skater makes his, and nothing
 * in it is thrown. Off the lip he pulls his knees up and takes hold of the
 * board; he is carried over the spine small and still, while his lie turns
 * evenly from the one wall to the other; with the far wall coming he lets go,
 * his legs go out to it, and he rides it out. The grab is the pose and nothing
 * else: none is taken, none is called and none is scored. */
export interface SpineTransferMotion {
  progress:number;
  /** 0..1: how far into the grab he is asked to be. The rider's own grab pose
   * goes to it at its own pace, so this is a step: taken, and let go. */
  grab:number;
  /** 0..1: the stance that is the transfer's own, crouched over the board. It
   * comes on off the lip and he keeps it to the far wall: he is never stood
   * straight in one. */
  crouch:number;
  /** 0..1: how small he has made himself, knees to chest, with the board in his hand. */
  tuck:number;
  /** 0..1: his legs gone out for the far wall once the board is let go (still bent: the wall takes them up). */
  reach:number;
  /** 0..1 and back: the length he comes out to as they go, given up again by the landing. */
  rebound:number;
  /** Share of the turn the body has made (spineTransferTurn of the progress). */
  turn:number;
  /** Radians the head has gone ahead of the chest about the turn's axis: it finds the landing first. */
  head:number;
  /** Radians the leading and the trailing arm stand off the body once they are free of the board. */
  arms:[number,number];
  /** 0..1: the transfer owns the upper body, and the hang's idle stops adding to it. */
  busy:number;
  /** 0..1: how much of what the idle was still doing has been taken off him. */
  hold:number;
}

/** When the board is taken and let go, in seconds. The Shopify skater has it
 * .05 s off the lip and lets it go .45 s from the landing, under little more
 * than half the gravity BoneMan flies in: his same air is over in about seven
 * tenths of the time, and the times here are cut to it. A flight too short
 * for a whole grab is given part of one (`least` to `full`): a hop over a
 * spine is a pull of the knees and a hand going down, no more. He is in his
 * crouch `crouchIn` seconds after the transfer starts. `settle` is how long
 * before the landing his turn is made and his clock has run out. */
export const SPINE_TRANSFER = {grabAfter:.03,fold:.18,release:.32,releaseShare:.46,letGo:.20,
  least:.20,full:.52,crouchIn:.16,settle:.05,ease:.20};

/** The grabs he is drawn in, one to a transfer (`variant`: its number in the
 * session). The Shopify skater takes one of his ten at random; these are
 * BoneMan's own of the same names that fold up small the way his do (the
 * others are stood-up tweaks, which is not what a transfer is carried in), in
 * an order that never repeats one in the next transfer. A session's first is
 * the Indy. */
export const SPINE_TRANSFER_GRABS = ['indy','mute','nose','tail'] as const;
export type SpineTransferGrab = (typeof SPINE_TRANSFER_GRABS)[number];
/** Which of the grabs the `at`-th transfer of a round is in: each time round the
 * list it is read from another place and the other way, so the run of them is
 * not a tune. */
function transferGrabAt(round:number,at:number):number {
  const n=SPINE_TRANSFER_GRABS.length;
  if(round===0)return at;
  const turn=Math.floor(n*(.5+.5*scatter(round,5)))%n;
  return (turn+(round%2?n-1-at:at))%n;
}
export function spineTransferGrab(variant:number):SpineTransferGrab {
  const n=SPINE_TRANSFER_GRABS.length,k=Math.max(0,Math.floor(variant)-1),round=Math.floor(k/n);
  let at=k%n;
  // (a round that would open on the grab the last one closed on opens on its second instead)
  if(at<2&&round>0&&transferGrabAt(round,0)===transferGrabAt(round-1,n-1))at=1-at;
  return SPINE_TRANSFER_GRABS[transferGrabAt(round,at)];
}

/** A transfer with the flight for it sometimes goes over forwards as well, as
 * the Shopify skater's does: whole turns more about the transfer's own axis,
 * the way it was turning already, in the grab he has, at one steady pace from
 * the lip to the landing. It is the transfer drawn another way and nothing
 * else: no trick is called and nothing more is scored.
 * `least` is the flight (seconds, to the landing) there has to be for it;
 * `odds` how many of the transfers that have it go over (his: one in three).
 * He turns at `rate` degrees a second where the flight lets him, which makes
 * it one turn in most and two in a long one (never more than `most`, and
 * never an extra one that would have to go faster than `fastest` times that).
 * The pace is gathered and lost over `ease` of the flight at each end; and a
 * turn the landing cuts short is brought the nearer way round at no less than
 * `finish` radians a second, in `finishIn` seconds. */
export const SPINE_FLIP = {least:.62,odds:1/3,rate:350,most:3,fastest:1.4,ease:.15,finish:9,finishIn:.12};

/** Whole forward turns a transfer adds to its own, with `flight` seconds to
 * land in. `chance` is its number among the session's transfers that had the
 * flight for one: a hop too short to go over is not counted, so it cannot use
 * up the turn of one that would have. Which of them go over is fixed by that
 * number: one of every three (`odds`), and which of the three changes from one
 * three to the next, so it is never more than two running and never more than
 * four without. A session's first goes over; then its fifth and its eighth. */
export function spineTransferFlips(chance:number,flight:number):number {
  if(flight<SPINE_FLIP.least||chance<1)return 0;
  const every=Math.max(1,Math.round(1/SPINE_FLIP.odds)),group=Math.floor((chance-1)/every);
  // (the scatter is read from its second three on: from there a session's first goes over)
  if((chance-1)%every!==Math.min(every-1,Math.floor(every*(.5+.5*scatter(group+1,9)))))return 0;
  let turns=Math.max(1,Math.min(SPINE_FLIP.most,Math.round(flight*SPINE_FLIP.rate/360)));
  while(turns>1&&turns*360/flight>SPINE_FLIP.rate*SPINE_FLIP.fastest)turns--;
  return turns;
}

/** As on a short pop-out over a deck, gather speed, coast, then settle.
 * Integrate a smoothstep in *velocity* on each end. Angular velocity and
 * acceleration both match the hang, the steady middle and the far wall.
 * The area under the speed curve is 1 - ramp, whatever the flight time. */
function carriedTurn(progress:number,ramp:number):number {
  const u=clamp(progress),edge=Math.min(u,1-u),s=edge/ramp;
  const distance=(s<1?ramp*s*s*s*(1-.5*s):edge-.5*ramp)/(1-ramp);
  return u<.5?distance:1-distance;
}

/** The extra whole turns come up to speed slightly sooner than the wall turn. */
export function spineTransferFlipTurn(progress:number):number {
  return carriedTurn(progress,SPINE_FLIP.ease);
}

/** Seconds for the hips, deck and hand to fold together or open for the wall.
 * Short hops scale both beats to the time available on that side of the grab. */
export function spineTransferGrabSeconds(flight:number,taking:boolean):number {
  return taking ? Math.min(SPINE_TRANSFER.fold,.30*flight)
    : Math.min(SPINE_TRANSFER.letGo,.6*SPINE_TRANSFER.releaseShare*flight);
}

/** A late command still has a whole reach and release, just a shorter
 * distance to cover with the hips, board and glove. */
export function spineTransferGrabSize(flight:number):number {
  return smooth((flight-SPINE_TRANSFER.least)/(SPINE_TRANSFER.full-SPINE_TRANSFER.least));
}

/** One transfer, `elapsed` seconds into a clock of `duration`, with `flight`
 * seconds from its start to the landing (the clock runs out just before it).
 * The same whether he goes over forwards as well or not: the flip is the
 * whole of him turned, in this pose. Nothing is handed back before the
 * landing: he arrives in the transfer's own stance, and the wall has it from there. */
export function sampleSpineTransfer(elapsed:number,duration:number,flight=duration):SpineTransferMotion {
  const T=Math.max(.001,duration,flight),t=clamp(elapsed,0,T),left=T-t,p=clamp(t/Math.max(.001,duration));
  // How much of a grab there is the flight for, and when it is let go.
  const size=spineTransferGrabSize(T);
  const before=Math.min(SPINE_TRANSFER.release,SPINE_TRANSFER.releaseShare*T),letGo=spineTransferGrabSeconds(T,false);
  const taken=t>=Math.min(SPINE_TRANSFER.grabAfter,.1*T)&&left>before;
  // Small while it is held, out of it as it is let go, and the legs gone out to the wall from there to the landing.
  const out=smooth((before-left)/letGo),small=smooth((t-SPINE_TRANSFER.grabAfter)/spineTransferGrabSeconds(T,true))*(1-out);
  // Let the hang travel into the fold. The eyes go first, then the hips,
  // with the shoulders and free arm keeping a little of the incoming swing.
  const gather=t/Math.min(SPINE_TRANSFER.crouchIn,.25*T);
  const lead=smooth(gather/.48)*(1-smooth((gather-.48)/.72));
  return {progress:p,
    grab:taken?size:0,
    crouch:smooth(gather),
    tuck:(.45+.55*size)*small,
    reach:out,
    rebound:Math.sin(Math.PI*clamp((before-left)/before)),
    turn:spineTransferTurn(p),
    head:.19*lead+.20*out,
    arms:[.19*lead+.55*out,.08*lead+.38*out],
    // A late command can find the board already tucked to a knee.
    // Bring the springs to rest first, then finish carrying their bank
    // and arm swing into the new grip as it reaches full extension.
    busy:smooth(t/Math.min(SPINE_TRANSFER.crouchIn,.42*T)),
    hold:smooth(t/Math.min(.19,.55*T)),
  };
}

/** Share of the turn from the take-off wall to the receiving wall. */
export function spineTransferTurn(progress:number):number {
  return carriedTurn(progress,SPINE_TRANSFER.ease);
}

/** Interpolate rotations through wheels-down, never normalize a lerp between
 * opposite normals (which stalls on one wall, then snaps to the other). */
export function spineTransferNormal(from:THREE.Vector3,to:THREE.Vector3,progress:number,out:THREE.Vector3):THREE.Vector3 {
  const u=spineTransferTurn(progress);
  const a=fromTurn.setFromUnitVectors(up,from), b=toTurn.setFromUnitVectors(up,to);
  // At 180 degrees even a rounding error can make slerp choose the arc
  // underneath the coping. Explicitly pass through upright on that tie.
  if(a.dot(b)<=1e-8){
    const q=u<.5?a:b;
    return out.copy(up).applyQuaternion(q.slerp(identity,2*Math.min(u,1-u))).normalize();
  }
  return out.copy(up).applyQuaternion(a.slerp(b,u)).normalize();
}
const up=new THREE.Vector3(0,1,0),identity=new THREE.Quaternion();
const fromTurn=new THREE.Quaternion(),toTurn=new THREE.Quaternion();

// ------------------------------------------------------------ the vert air --
// The wheels carry the feet out over the coping. The high knee folds first,
// the back leg draws the deck in under him, then both legs reach back for
// the wall. Each segment keeps some of the previous beat's momentum.

/** On a straight fakie return he looks back across his chest, even though
 * the lead foot is still high. A turn already carrying the board round
 * needs just a little lead in its own direction. These are targets for the
 * existing shoulder and eye filters, shared through touchdown. */
export function vertSightLine(vertical:number,launch:number,uphill:number,turnLead:number,release=0) {
  const u=vertical/Math.max(6,launch,vertical);
  const reverse=smooth((uphill-.25)/.65)*(1-smooth(Math.abs(turnLead)/.55))*(1-smooth(release/.20));
  return {
    eyes:1-2*reverse*smooth((.82-u)/.76),
    shoulders:1-2*reverse*smooth((.63-u)/.88),
  };
}

export interface VertAirInput {
  /** In a vert air on the board, with no trick, grab or bail owning the body. */
  active:boolean;
  /** Metres per second, rising positive, and the speed he left the lip at. */
  verticalVelocity:number;
  launchVelocity:number;
  /** 0..1: something else (a spine transfer) has the upper body for now. */
  busy:number;
  /** A whole number, one per air: its small differences from the last one. */
  variant:number;
  /** Seconds, for the slow drift that never repeats inside one air. */
  time:number;
  /** Optional signed turn lead (-1..1) while smoothly turning toward the landing: spots the landing and leads the shoulders. */
  turnLead?:number;
  reset?:boolean;
}
export interface VertAirArm {
  /** Radians the arm hangs back from the motion: down the wall, positive. */
  trail:number;
  /** Radians it stands off the body. */
  spread:number;
  /** Radians it is carried toward the chest's side (negative: behind him). */
  swing:number;
  /** Radians more bend at the elbow, and of flop at the wrist. */
  elbow:number;
  wrist:number;
}
/** Everything is about the hang's own axes — the rider's length (the wall's
 * normal), the way up the wall, and across it — so it reads the same on any
 * wall, in either stance, and through a spin. */
export interface VertAirPose {
  weight:number;
  /** Radians the body tips about the across-wall axis: head up the wall, positive. */
  lean:number;
  /** Radians the spine and chest bend further, the same way: the curve of it. */
  bow:number;
  /** Radians the shoulders open toward up the wall (down it, when negative). */
  twist:number;
  /** Radians he folds forward over his toes. */
  crouch:number;
  /** Radians the head tips up the wall on top of the body, and turns to look. */
  head:number;
  look:number;
  /** The arm on the up-the-wall side, then the other. */
  arms:[VertAirArm,VertAirArm];
  /** Radians more knee bend (less, when negative: the reach). */
  knee:number;
  /** Metres the hips hang back up the wall (positive) and sit toward the chest. */
  hipAlong:number;
  hipAcross:number;
  /** Radians the deck is loose under his feet about each of the three axes. */
  boardPitch:number;
  boardRoll:number;
  boardYaw:number;
  /** Metres the skater draws the deck up toward his hips during the fold. */
  lift:number;
  /** 0..1 how hard the arms are being thrown about: it lengthens them. */
  fling:number;
}

/** A spring stepped exactly, so the motion does not depend on the frame rate. */
class Follow {
  x=0; v=0;
  constructor(private readonly rate:number,private readonly damping:number){}
  reset():void {this.x=this.v=0;}
  step(target:number,dt:number):number {
    const decay=this.rate*this.damping,turn=this.rate*Math.sqrt(1-this.damping*this.damping);
    const dx=this.x-target,e=Math.exp(-decay*dt),c=Math.cos(turn*dt),s=Math.sin(turn*dt);
    this.x=target+e*(dx*c+(this.v+decay*dx)/turn*s);
    this.v=e*(this.v*c-(decay*this.v+this.rate*this.rate*dx)/turn*s);
    return this.x;
  }
}

const follow=(spring:readonly [number,number])=>new Follow(spring[0],spring[1]);
/** [rate (1/s), damping]: under 1 swings past and settles. The trunk is firm,
 * the head firmer, the arms loose, and the two arms are not the same arm. */
const AIR_SPRINGS = {
  lean:[7.2,.50],bow:[8.4,.46],twist:[6.2,.58],crouch:[6.8,.62],head:[11,.70],look:[8,.68],
  trail:[[8.6,.36],[7.2,.32]],spread:[[9.0,.45],[7.8,.40]],swing:[[8.0,.42],[6.8,.38]],elbow:[[11,.50],[9.5,.46]],
  knee:[10,.64],hipAlong:[8,.60],hipAcross:[8,.72],boardPitch:[11,.72],boardRoll:[9,.72],boardYaw:[9,.72],
  lift:[10,.76],
  work:[9,.9],
} as const;
/** How much of each: radians, except the hips in metres. */
export const VERT_AIR = {
  /** The body's trail behind the motion: on the way up, and on the way down. */
  lean:[.30,.24],bow:[.20,.16],
  /** The shoulders open the way he is going. */
  twist:.15,
  /** At the top he folds over the board and tucks his knees; coming down he reaches. */
  crouch:.50,tuck:.84,reach:.10,lift:.24,
  /** The head looks up the wall while it climbs, and has found the lip before the top. */
  look:[.14,.30],level:.76,
  /** High arm, then low arm. Trail on the rise and return. Open the
   * shoulders in three beats as he climbs, floats and braces for the wall. */
  trail:[[1.08,.86],[.62,.98]],spread:[[.14,1.19,.40],[.27,.41,.64]],
  swing:[.23,-.28],carry:.16,elbow:[.14,.62,.46],whip:.05,wrist:.09,
  /** They never stop working for balance: [always, more as he floats, more as he falls], and how much of it is fore and aft. */
  balance:[.045,.04,.055],fore:.9,
  /** The wall is coming: from [this much of the lip's speed, over this much more]
   * the arms come back down off the trail and forward of him, the elbows fold
   * [radians, radians], and the trunk squares up to the wall by this share. */
  brace:[.5,.5,.30,.25,.5],
  /** The hips lag the deck along the wall, and sit toward the chest at the top. */
  hips:[.07,.06,-.071],
  /** Pull the upper end in first, then lay the board across the lip. */
  board:[.33,.46,.11],
  /** The slow drift under all of it: [share, beats per second, beats per second].
   * The arms and the deck work about twice as fast as the trunk. */
  drift:[1,.83,1.37],quick:1.9,
} as const;

export class VertAirMotion {
  private weight=0;
  private wasActive=false;
  private variant=0;
  private readonly lean=new Follow(...AIR_SPRINGS.lean);
  private readonly bow=new Follow(...AIR_SPRINGS.bow);
  private readonly twist=new Follow(...AIR_SPRINGS.twist);
  private readonly crouch=new Follow(...AIR_SPRINGS.crouch);
  private readonly head=new Follow(...AIR_SPRINGS.head);
  private readonly look=new Follow(...AIR_SPRINGS.look);
  private readonly knee=new Follow(...AIR_SPRINGS.knee);
  private readonly hipAlong=new Follow(...AIR_SPRINGS.hipAlong);
  private readonly hipAcross=new Follow(...AIR_SPRINGS.hipAcross);
  private readonly boardPitch=new Follow(...AIR_SPRINGS.boardPitch);
  private readonly boardRoll=new Follow(...AIR_SPRINGS.boardRoll);
  private readonly boardYaw=new Follow(...AIR_SPRINGS.boardYaw);
  private readonly lift=new Follow(...AIR_SPRINGS.lift);
  private readonly arm=[0,1].map(i=>({trail:follow(AIR_SPRINGS.trail[i]),spread:follow(AIR_SPRINGS.spread[i]),
    swing:follow(AIR_SPRINGS.swing[i]),elbow:follow(AIR_SPRINGS.elbow[i])}));
  /** How hard the arms are working for balance: eased, so it is never switched. */
  private readonly work=follow(AIR_SPRINGS.work);
  private all():Follow[] {
    return [this.lean,this.bow,this.twist,this.crouch,this.head,this.look,this.knee,this.hipAlong,this.hipAcross,
      this.boardPitch,this.boardRoll,this.boardYaw,this.lift,this.work,...this.arm.flatMap(a=>[a.trail,a.spread,a.swing,a.elbow])];
  }
  reset():void {this.weight=0;this.wasActive=false;for(const follow of this.all())follow.reset();}

  step(dt:number,p:VertAirInput):VertAirPose|null {
    if(p.reset){this.reset();return null;}
    const dtSeconds=clamp(Number.isFinite(dt)?dt:0,0,.1);
    if(p.active&&!this.wasActive)this.variant=p.variant;
    this.wasActive=p.active;
    this.weight+=((p.active?1:0)-this.weight)*(1-Math.exp(-(p.active?9:7)*dtSeconds));
    // (on the first frame of an air its launch speed has not been written down yet)
    const launch=Math.max(6,Math.abs(p.launchVelocity),p.verticalVelocity);
    // The time available for the leg draw and arm swing varies with the
    // height of the air. Keep the loose follow-through on big launches,
    // and let a small air pass through its fold before it lands.
    const t=dtSeconds*(p.active?clamp(17/launch,.74,1.8):1);
    // +1 leaving the lip, 0 at the top, -1 coming back onto it.
    const u=p.active?clamp(p.verticalVelocity/launch,-1.25,1.25):0;
    const rise=Math.max(0,u),fall=Math.max(0,-u);
    const float=p.active?Math.exp(-(u/.48)*(u/.48)):0;
    // A low skim has little room to bring the trucks clear and back.
    const own=p.active?(1-clamp(p.busy))*smooth((launch-4)/6):0;
    const v=(salt:number)=>scatter(this.variant,salt);
    // Two slow beats that never line up, starting somewhere else in every air.
    const [share,beat,offbeat]=VERT_AIR.drift;
    const drift=(salt:number,pace=1)=>share*(Math.sin(2*Math.PI*(beat*pace*p.time+v(salt)))+.6*Math.sin(2*Math.PI*(offbeat*pace*p.time+v(salt+.5))))/1.6;
    const A=VERT_AIR;
    // The trail is worst leaving the lip and eases well before the top.
    const drag=Math.pow(rise,1.5);
    // Start folding as the trailing truck clears the lip. The springs
    // take time to follow, so lead the apex and ease out towards the wall.
    const gather=Math.exp(-((u-.22)**2)/(.55**2));
    const draw=smooth((1-u)/.54)*(1-smooth((.12-u)/.72));
    const pull=smooth((1-u)/.26)*(1-smooth((.72-u)/.48));
    const crest=smooth((.72-u)/.54)*(1-smooth((.05-u)/.65));
    // Coming back to the wall he stops trailing and gets ready for it.
    const brace=smooth((fall-A.brace[0])/A.brace[1]),trailing=fall*(1-A.brace[4]*brace);
    const lean=this.lean.step(own*(-A.lean[0]*drag+A.lean[1]*trailing+crest*(.21+.035*drift(21))),t);
    const bow=this.bow.step(own*(-A.bow[0]*drag+A.bow[1]*trailing+crest*(.33+.04*v(11))),t);
    const turnLead = clamp(p.turnLead ?? 0, -1, 1);
    const twist=this.twist.step(own*(A.twist*u+.04*float*drift(22)),t);
    const crouch=this.crouch.step(own*(.14*rise+gather*(A.crouch+.03*drift(23))),t);
    // He looks where he is going, and that is the lip well before he gets to the top.
    const along=A.look[0]*rise-A.look[1]*smooth((.25-u)/.6);
    const head=this.head.step(own*(along-A.level*(lean+bow)),t);
    const look=this.look.step(own*(.07*float*drift(24)+.34*turnLead),t);
    const knee=this.knee.step(own*(.29*rise+A.tuck*gather-A.reach*fall),t);
    const hipAlong=this.hipAlong.step(own*(-A.hips[0]*drag+A.hips[1]*fall),t);
    const hipAcross=this.hipAcross.step(own*gather*(A.hips[2]+.007*drift(25)),t);
    const boardPitch=this.boardPitch.step(own*(-A.board[0]*pull+crest*(A.board[1]+.05*v(12)+.03*drift(26))),t);
    const boardRoll=this.boardRoll.step(own*draw*(A.board[2]*drift(27)+.05*v(13)),t);
    const boardYaw=this.boardYaw.step(own*draw*(.09*drift(28)+.07*v(14)),t);
    const lift=this.lift.step(own*draw*A.lift,t);
    // (The balance work rides on top of the springs: it is quicker than a loose
    // arm can follow, and a spring would swallow it.)
    const working=this.work.step(own*(A.balance[0]+A.balance[1]*float+A.balance[2]*fall),t);
    // Open just after the first knee starts up. Keep the hands out as
    // the board banks back under him, then soften the elbows for the wall.
    const open=smooth((.85-u)/.63)*(1-smooth((-.08-u)/.74));
    // Share the swing or let one arm open wider while the opposite
    // elbow folds. Keep the bias for this air as the shoulders turn.
    const bias=.84*(this.variant%3-1)+.16*v(15);
    const bend=own*(A.elbow[0]*rise+A.elbow[1]*float+A.elbow[2]*fall+A.brace[3]*brace);
    const reach=1-.9*brace;
    let thrown=0;
    const arms=this.arm.map((arm,i)=>{
      const lead=i?-bias:bias;
      const [climb,wide,land]=A.spread[i];
      const spread=climb*rise+(wide+.28*lead)*open+land*fall;
      const pose={
        trail:arm.trail.step(own*(A.trail[i][0]*drag-A.trail[i][1]*fall*reach+draw*(i?.18:-.09)),t)+working*drift(31+i,A.quick),
        spread:arm.spread.step(own*spread,t),
        // (coming down, the arm up the wall is carried forward of him: it is going to the lip first)
        swing:arm.swing.step(own*((A.swing[i]+.27*lead)*draw+(i?0:A.carry)*fall*reach+A.brace[2]*brace),t)+A.fore*working*drift(29+i,A.quick),
        // (an arm that is being thrown folds at the elbow, and its forearm follows late)
        elbow:arm.elbow.step(bend*(1-.49*lead)+Math.min(.5,A.whip*Math.abs(arm.trail.v)),t),
        wrist:clamp(-A.wrist*arm.trail.v,-.5,.5),
      };
      thrown+=Math.abs(arm.trail.v)+.5*Math.abs(arm.spread.v);
      return pose;
    }) as [VertAirArm,VertAirArm];
    // Nothing of it is drawn under a five-hundredth of its weight: it is over, and the next air starts from rest.
    if(!p.active&&this.weight<.002){this.reset();return null;}
    return {weight:this.weight,lean,bow,twist,crouch,head,look,arms,knee,hipAlong,hipAcross,boardPitch,boardRoll,boardYaw,lift,
      fling:clamp(thrown/9)};
  }
}
