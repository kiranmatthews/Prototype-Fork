import * as THREE from 'three';
import { direct } from './attacks';
import { TAKEDOWNS, type OpponentKey } from './deaths';
import { enemyElasticPulse } from './elasticity';
import { ease } from './motion';
import type { EnemyAnimationFrame, EnemyNodeRole } from './types';

type Joints = Partial<Record<EnemyNodeRole, {
  node: THREE.Object3D;
  rotationAxis: 'x'|'y'|'z';
  rotationSign: number;
}>>;
const AXIS = {x:new THREE.Vector3(1,0,0), y:new THREE.Vector3(0,1,0), z:new THREE.Vector3(0,0,1)};
const sides=['Left','Right'] as const;
const blades=['blade0','blade1','blade2','blade3'] as const;
const clamp=THREE.MathUtils.clamp;
const phase=(u:number,a:number,b:number)=>ease((u-a)/(b-a));
function hop(u:number,a:number,b:number):number{
  const t=clamp((u-a)/(b-a),0,1);
  return 4*t*(1-t);
}
function turn(part:Joints[EnemyNodeRole],angle:number,axis?:keyof typeof AXIS){
  if(part)part.node.rotateOnAxis(AXIS[axis??part.rotationAxis],angle*part.rotationSign);
}

/** All additions are made over the reset pose (the imported fall on the two
 * bipeds). The mesh pivot is independent from the combat and flight roots.
 * Return the signed distance above the floor to use for the lowest point.
 * A null return leaves support to a fixed pedestal or an imported clip. */
export function performDefeat(key:OpponentKey, root:THREE.Group, body:THREE.Group,
  joints:Joints, f:EnemyAnimationFrame, age:number, rotor:number, aim:number, impactLow:number):number|null {
  const u=clamp(age/TAKEDOWNS[key].seconds,0,1);
  const fold=phase(u,0,.35), fall=phase(u,.18,.71), relax=phase(u,.54,.94);
  const twitch=Math.sin(28*u)*phase(u,0,.08)*(1-phase(u,.3,.92));
  const hit=enemyElasticPulse(u,.42), land=enemyElasticPulse(u-.52,.45);
  const {head,torso,tail,jaw}=joints;
  let lift=0;
  // The topple is in the actor's local frame. The same limb animation
  // survives a spin while the level supplies the real ballistic trajectory.
  switch(key) {
    case 'grunt':
    case 'snapper': {
      const snap=key==='snapper', spread=phase(u,0,.24);
      const cross=snap?phase(u,.2,.52):0;
      const pinch=hop(u,.08,.41);
      body.rotation.set(.26*hit+(snap?.38*fall:-.24*fall),.13*cross,
        snap?-.26*fall+.17*land:1.36*fall+.19*land);
      turn(head,-pinch*.42+.44*cross);
      for(const side of sides){
        const sign=side==='Left'?1:-1;
        const upper=joints[`pincerUpper${side}`]?.node, lower=joints[`pincerLower${side}`]?.node;
        const claw=joints[`pincer${side}`];
        const height=.84-.51*cross+.15*sign*twitch-.18*relax;
        direct(root,upper,lower,spread,sign*(.7-.84*cross),height,.41+.32*cross);
        direct(root,lower,claw?.node,spread,sign*(.15-1.04*cross),height-.43*cross,.5);
        turn(claw,sign*(.65*pinch-.36*cross+.24*twitch),'z');
        for (const end of ['front','hind'] as const){
          const kick=(end==='front'?1:-1)*twitch;
          turn(joints[`${end}Upper${side}`],sign*(.39*fold+.27*kick),'z');
          turn(joints[`${end}Lower${side}`],-.52*pinch+.21*kick);
        }
      }
      lift=(snap?.14:.27)*hop(u,0,.52)+.062*hop(u,.52,.76);
      break;
    }
    case 'spiker':
    case 'burrower': {
      const sand=key==='burrower', retreat=phase(u,.37,.94);
      const shudder=Math.sin(35*u)*(1-phase(u,.32,.8));
      body.rotation.set((sand?.96:-.57)*fold+.23*hit+.35*land,
        (sand?3.52:.33)*fall,sand?.12*shudder:-1.3*fall);
      turn(head,.55*fold-.16*relax);
      turn(tail,-.77*fold+.61*fall+.36*shudder);
      turn(tail,.57*twitch,'y');
      turn(torso,.08*shudder,'z');
      for(const side of sides){
        turn(joints[`frontUpper${side}`],.72*fold-.26*relax);
        turn(joints[`hindUpper${side}`],-.49*fold-.31*shudder);
        turn(joints[`hindLower${side}`],.74*fold+.21*twitch);
      }
      // Sandspine actually buries its quills. Only this exit travels
      // below the support. Its gameplay box is already gone.
      lift=sand?.31*hop(u,0,.4)-2.17*retreat:.29*hop(u,0,.5)+.085*hop(u,.5,.77);
      break;
    }
    case 'charger': {
      // Front knees give first. The horns catch, then the hindquarters
      // swing around and settle on one shoulder. A last jaw movement lags.
      const buckle=phase(u,.07,.35), rear=phase(u,.26,.7);
      body.rotation.set(.34*buckle-.28*rear+.12*land,.24*rear,-1.47*rear-.12*land);
      turn(torso,.15*hit-.08*land);
      turn(head,-.25*fold+.47*rear+.11*land);
      turn(head,.23*rear,'y');
      turn(jaw,.29*hop(u,.07,.73)+.12*hop(u,.72,.96));
      turn(tail,-.69*buckle+.83*rear+.25*twitch);
      for(const side of sides){
        const right=side==='Right', delay=right?.06:0;
        const curl=phase(u,.21+delay,.59+delay);
        turn(joints[`frontUpper${side}`],-.72*buckle+.29*relax);
        turn(joints[`frontLower${side}`],1.16*buckle-.41*relax);
        turn(joints[`hindUpper${side}`],.65*curl-(right?.29:.55)*relax);
        turn(joints[`hindLower${side}`],-.81*curl+.31*relax);
      }
      lift=.077*hop(u,.61,.82);
      break;
    }
    case 'hopper':
    case 'pouncer': {
      const heavy=key==='pouncer';
      const spring=hop(u,.04,.49), skip=hop(u,.49,.75);
      const push=heavy?spring+.72*skip:1-relax*.42;
      body.rotation.set((heavy?-.7:.29)*spring+.23*land+.24*fall,
        heavy?.38*skip:0,(heavy?.61:1.44)*fall-.18*land);
      turn(head,-.43*spring+.31*fall+.19*land);
      for(const side of sides){
        const sign=side==='Left'?1:-1;
        turn(joints[`frontUpper${side}`],sign*(.69*fold+.36*spring),'z');
        turn(joints[`frontLower${side}`],-.44*fold+.22*twitch);
        turn(joints[`hindUpper${side}`],-.66*fold*push-.25*sign*twitch);
        turn(joints[`hindLower${side}`],.97*fold*push+.24*sign*twitch);
        turn(joints[`hindFoot${side}`],-.36*fold+.44*skip);
      }
      lift=heavy?.43*spring+.16*skip+.046*hop(u,.75,.91):.14*spring+.055*skip;
      break;
    }
    case 'floater':
    case 'shade':
    case 'diver': {
      const plunge=key==='diver', dark=key==='shade';
      const spin=1-(1-u)**(dark?5:3);
      const deathRoll=dark?-.98:plunge?.33:2.45;
      body.rotation.set((plunge?1.58:dark?-.68:.31)*fall+.23*land,
        (plunge?.42:dark?-1.04:4.1)*spin,deathRoll*fall+.32*land);
      turn(joints.rotor,rotor+(dark?.74:plunge?3.9:5.5)*spin,'y');
      turn(head,(dark?.44:plunge?-.27:.19)*fold+.15*twitch);
      turn(head,(-.35*twitch+.23*relax),'z');
      // The ring sinks while the blade still has inertia. Hushwing
      // loses power in two small drops with a momentary catch between.
      lift=dark?.16*hop(u,0,.34)+.085*hop(u,.34,.56):.14*hop(u,.61,.82);
      break;
    }
    case 'spinner':
    case 'sweeper': {
      const reel=key==='sweeper', coast=1-(1-u)**3;
      const angle=rotor+(reel?4.7:2.16)*coast;
      turn(joints.rotor??torso,angle,'y');
      for(let i=0;i<4;i++){
        const blade=joints[blades[i]]?.node;
        if(!blade)continue;
        let inherited=false;
        for(let p=blade.parent;p;p=p.parent)if(p===(joints.rotor??torso)?.node)inherited=true;
        if(!inherited){blade.position.applyAxisAngle(AXIS.y,angle);blade.rotateY(angle);}
        const lock=phase(u,.035*i,.33+.095*i);
        const fan=reel?.63*lock+.29*twitch:.24*lock;
        blade.rotateZ(i%2?-fan:fan);
        // Retract into the same hub used for the safe part of the cycle.
        const extension=THREE.MathUtils.lerp(f.blades??1,reel?.12:.02,lock);
        blade.scale.x*=.2+.8*extension;
        blade.scale.z*=.35+.65*extension;
      }
      body.rotation.set(reel?.34*fall:.12*hit,0,(reel?1.26:.37)*fall+.19*twitch);
      lift=reel?.1*hop(u,.63,.84):.08*hop(u,.18,.52);
      break;
    }
    case 'sentry':
    case 'mortar': {
      // Aim about the existing traverse bearing. The bolted base never
      // tips, even when the muzzle's recoil overshoots its neutral stop.
      const arc=key==='mortar', lock=phase(u,.04,.83);
      const pop=hop(u,.02,.36), sag=arc?.42:.55;
      body.rotation.y=aim+(arc?-1.27:.77)*lock+.16*twitch;
      turn(head,-(arc?(f.aimPitch??.64):0)*(1-fall)+sag*fall-(arc?.42:.57)*pop+.18*land);
      turn(head,arc?-.13*twitch:.25*fall,'z');
      if(joints.barrel)joints.barrel.node.position.z-=.19*pop+.093*fall+.035*twitch;
      return null;
    }
    case 'keeper': {
      // Retain the full relief. It hesitates on one edge before toppling.
      body.rotation.set(-.24*fold+1.72*phase(u,.27,.68)+.18*land,.15*fall,.074*twitch);
      lift=.065*hop(u,.66,.83);
      break;
    }
    case 'hunter': {
      // Reach for a missed foothold over the provider's original fall.
      const catchIt=phase(u,0,.22)*(1-phase(u,.34,.81));
      turn(torso,.42*catchIt,'y');
      turn(head,-.47*catchIt,'y');
      turn(head,-.24*catchIt+.12*land);
      direct(root,joints.frontUpperRight?.node,joints.frontLowerRight?.node,catchIt,-.58,.38,.84);
      direct(root,joints.frontLowerRight?.node,joints.frontFootRight?.node,catchIt,.13,.34,1);
      direct(root,joints.frontUpperLeft?.node,joints.frontLowerLeft?.node,catchIt,.62,-.64,.31);
      turn(joints.frontFootRight,.49*twitch,'y');
      return null;
    }
    case 'grindosaurus': {
      const tuck=phase(u,.12,.61);
      body.rotation.set(-.13*fold+.54*tuck+.09*land,.31*relax,.91*tuck-.18*land);
      if(head)head.node.position.z-=.13*tuck;
      turn(head,.46*tuck+.19*hit);
      turn(tail,-.45*tuck+.21*twitch);
      for(const side of sides){
        const sign=side==='Left'?1:-1;
        turn(joints[`frontUpper${side}`],.55*tuck+.41*sign*twitch);
        turn(joints[`frontLower${side}`],-.77*tuck);
        turn(joints[`hindUpper${side}`],.55*tuck-.32*sign*twitch);
        turn(joints[`hindLower${side}`],-.85*tuck);
      }
      lift=.18*hop(u,0,.42)+.053*hop(u,.59,.81);
      break;
    }
    default:return null; // Persistent props and self-contained rigs own their pose.
  }
  const height=f.defeatAboveFloor??0;
  const drop=key==='shade'?.35*phase(u,0,.29)+.65*phase(u,.39,.79):
    key==='diver'?clamp((u/.59)**2,0,1):phase(u,.02,.6);
  // Flight is anchored at the ring's centre. Start with the actual lowest
  // point at contact and exhaust this offset exactly as the fall lands.
  return lift+impactLow*(1-drop)-height*drop;
}
