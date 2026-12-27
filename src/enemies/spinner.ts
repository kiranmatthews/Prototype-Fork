import { Box3, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { CONST } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Joint, type Part } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

// Leave a running jump room to clear the far blade on descent. On the
// ground, the shin-height rail still catches a slide on either approach.
export const SPINNER={radius:1.70, folded:.46, edge:.14, height:.34, tell:.36, speed:11} as const;
const {radius,folded,edge,height}=SPINNER;
const [,roof]=ENEMY_ROSTER.spinner.size;
const quarter=Math.PI/2,preload=.21,stroke=(radius-folded)/3;
const reach=(travel:number)=>folded+(radius-folded)*travel;
const armed=(state:string,travel:number)=>state==='out'&&travel>=.45;
const arms=Array.from({length:4},(_,i)=>({
  angle:quarter*i, pivot:'Pivot'+i, arm:'Arm'+i, sleeve:'Sleeve'+i, tip:'Tip'+i,
  cutter:'Cutter'+i, rim:'Rim'+i,
}));

/** Keep the authored 62/38 split on whole simulation ticks, including
 * the fully extended first pass. Phase is local to the post. Sleeping,
 * respawning and posing at dt=0 must never advance the rotor. */
export function stepSpinner(e:Enemy,dt:number){
  const m=e.mind;
  const steps=e.cycle?Math.max(2,Math.round(e.cycle/CONST.fixedStep)):0;
  const out=Math.round(steps*.62);
  const hold=steps?(out-.5)*CONST.fixedStep:2.2;
  const rest=steps?(steps-out-.5)*CONST.fixedStep:1.35;
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='out'&&e.stateT>hold){
      enter(e,'in');
      m.firstPass=false;
    }else if(e.state==='in'&&e.stateT>rest)enter(e,'out');
  }
  const up=e.state==='out', t=e.stateT;
  const travel=up?(m.firstPass?1:ease(t/Math.min(.24,hold))):1-ease(t/Math.min(.22,rest));
  const live=armed(e.state,travel);
  m.warning=up?(live?0:1):ease(1+(t-rest)/Math.min(rest,SPINNER.tell));
  // Show the four inert shoes before the release. Wind the bearing back
  // against the direction of attack, stopping briefly at full tension.
  m.blades=Math.max(travel,preload*m.warning);
  const unwind=SPINNER.speed*travel-7*m.warning*(1-m.warning);
  if(dt>0)m.pathPhase=(m.pathPhase+dt*unwind)%(2*Math.PI);
  e.touchHurt=live&&!e.asleep;
  e.spinKill=e.meleeKill=e.stompKill=e.slamKill=!live;
  // Deflecting a spin would exempt the player from the next contact.
  e.spinRecoil=false;
  m.radius=e.touchHurt?reach(travel):0;

  // Two successive tip offsets define all four sweeps by quarter turns.
  // On ignition the previous, harmless portion of the arc cannot hit.
  const [before,now]=m.lastTips;
  if(!m.radius){
    before.setScalar(0);now.setScalar(0);
  }else{
    const yaw=e.group.rotation.y+e.body.rotation.y+m.pathPhase;
    if(dt>0)before.copy(now);
    now.set(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(m.radius-edge);
    if(!before.lengthSq())before.copy(now);
  }
}

export function fitSpinnerBoxes(e:Enemy){
  const p=e.group.position,m=e.mind;
  // Follow the sprung cap. Only the post is a landing or attack target.
  const dy=p.y+e.visual.joints.Crown.position.y-e.box.max.y;
  e.box.max.y+=dy;
  m.contactBox.max.y=e.box.max.y;
  m.targetBox.max.y+=dy;
  if(!m.radius)return;
  const box=e.attackBox??=new Box3();
  box.min.set(p.x-m.radius,p.y+height-edge,p.z-m.radius);
  box.max.set(p.x+m.radius,p.y+height+edge,p.z+m.radius);
}

export function touchesSpinner(e:Enemy,hurt:Box3){
  const hull=e.mind.contactBox;
  if(!e.touchHurt||!hull.intersectsBox(hurt))return false;
  // The square foot and landing plate cover the corners. Between them,
  // leave the empty corners of the cylindrical bearing safe.
  if(hurt.min.y<=e.box.min.y+.16||hurt.max.y>=e.box.max.y-.16)return true;
  const p=e.group.position, r=hull.max.x-p.x;
  const x=Math.max(hurt.min.x-p.x,0,p.x-hurt.max.x);
  const z=Math.max(hurt.min.z-p.z,0,p.z-hurt.max.z);
  return x*x+z*z<=r*r;
}

const source=new Vector3(),contact=new Vector3();

/** A rectangular blade with a round end against the player's inset box.
 * Test the two world axes and the two blade axes. Keep the actual point
 * on the blade for damage direction and the obstruction check. */
function blade(x:number,z:number,hx:number,hz:number,ax:number,az:number,bx:number,bz:number){
  const tx=Math.max(0,Math.abs(x-bx)-hx),tz=Math.max(0,Math.abs(z-bz)-hz);
  if(tx*tx+tz*tz<=edge*edge){
    contact.set(bx,0,bz);
    return true;
  }
  const dx=bx-ax,dz=bz-az, length=Math.hypot(dx,dz);
  if(length<1e-8)return false;
  const s=dx/length,c=dz/length;
  const u=x-ax,v=z-az,along=u*s+v*c,margin=hx*Math.abs(s)+hz*Math.abs(c);
  if(along < -margin||along>length+margin||
    Math.abs(u*c-v*s)>edge+hx*Math.abs(c)+hz*Math.abs(s)||
    Math.abs(u-dx/2)>hx+Math.abs(dx)/2+edge*Math.abs(c)||
    Math.abs(v-dz/2)>hz+Math.abs(dz)/2+edge*Math.abs(s))return false;
  const d=Math.max(0,Math.min(length,along));
  contact.set(ax+s*d,0,az+c*d);
  return true;
}

/** Narrow phase for the four individual spokes. Between consecutive
 * bearings, a box inside the swept sector can reach the tip's arc even
 * when it misses both end poses. During extension use the chord between
 * the moving tips, so the new reach is never applied to the whole arc. */
export function spinnerHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<Level,'projectilePathBlocked'>){
  const m=e.mind,r=m.radius;
  if(!r||!e.touchHurt||!e.attackBox?.intersectsBox(player))return false;
  const p=e.group.position,x=(player.min.x+player.max.x)/2-p.x,z=(player.min.z+player.max.z)/2-p.z;
  const hx=(player.max.x-player.min.x)/2,hz=(player.max.z-player.min.z)/2;
  const nearX=Math.sign(x)*Math.max(0,Math.abs(x)-hx),nearZ=Math.sign(z)*Math.max(0,Math.abs(z)-hz);
  const d2=nearX*nearX+nearZ*nearZ;
  if(d2>r*r)return false;
  const [a,b]=m.lastTips;
  let ax=a.x,az=a.z,bx=b.x,bz=b.z;
  const extending=b.lengthSq()-a.lengthSq()>1e-8;
  for(let i=0;i<4;i++){
    const between=az*nearX>=ax*nearZ&&bz*nearX<=bx*nearZ&&az*bx>ax*bz;
    if(between&&(!extending||d2<=a.lengthSq())){
      contact.set(nearX,0,nearZ);
    }else if(!blade(x,z,hx,hz,0,0,bx,bz)&&!blade(x,z,hx,hz,0,0,ax,az)&&
      !(extending&&blade(x,z,hx,hz,ax,az,bx,bz))){
      const oldA=ax,oldB=bx;
      ax=az;az=-oldA;bx=bz;bz=-oldB;
      continue;
    }
    source.copy(p).y+=height;
    contact.add(source);
    if(world?.projectilePathBlocked(source,contact))return false;
    origin?.copy(contact);
    return true;
  }
  return false;
}

/** Rigid nested sleeves slide into the bearing. The damaging rails and
 * rim can be stowed immediately, independently of the braking linkage. */
export function buildSpinner(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'box',frame,[w,.16,w],[0,.08,0]);
  part(j.Root,'pin',metal,[.97*w,.11,.97*w],[0,.18,0]);
  const shaft=joint('Shaft',j.Root,0,height+.18);
  part(shaft,'pin',shell,[.54*w,.48,.54*w],[0,.24,0]);
  for(const y of [.092,.206,.32])part(shaft,'pin',metal,[.68*w,.056,.68*w],[0,y,0]);
  const hub=joint('Hub',j.Root,0,height);
  part(hub,'pin',frame,[w,.39,w]);
  for(const sign of [-1,1])part(hub,'pin',metal,[.97*w,.058,.97*w],[0,sign*.185,0]);
  const lift=joint('Crown',j.Root,0,h);
  part(lift,'pin',frame,[.56*w,.18,.56*w],[0,-.205,0]);
  part(lift,'box',frame,[.99*w,.13,.99*w],[0,-.095,0]);
  for(const x of [-1,1])for(const z of [-1,1]){
    part(lift,'box',shell,[w*.15,.052,w*.15],[w*.425*x,-.026,w*.425*z]);
  }
  const opening=joint('Pad',lift,0,-.075),lock=joint('Lock',lift);
  lock.rotation.y=Math.PI/4;
  part(opening,'pin',pad,[w*.86,.056,w*.86],[0,-.036,0]);
  part(opening,'pin',frame,[w*.52,.046,w*.52],[0,-.027,0]);
  part(opening,'pin',pad,[w*.29,.032,w*.29],[0,-.016,0]);
  part(lock,'pin',hazard,[w*.86,.046,w*.86],[0,-.03,0]);
  part(lock,'box',frame,[w*.63,.03,w*.105],[0,-.015,0]);
  part(lock,'box',frame,[w*.105,.028,w*.63],[0,-.016,0]);
  // The collar carries the same change of state on side approaches.
  const band=joint('Band',lift,0,-.093);
  // Keep bind transforms at unit scale. Some importers reconstruct
  // bone rest matrices from translation and rotation only.
  part(band,'box',pad,[w*.91,.059*.91,w*.91]);
  for(const {angle,pivot,arm,sleeve,tip,cutter,rim} of arms){
    const axis=joint(pivot,hub);
    axis.rotation.set(0,angle,0,'YXZ');
    const inner=joint(arm,axis,0,0,folded-edge+stroke);
    const middle=joint(sleeve,inner,0,0,stroke),end=joint(tip,middle,0,0,stroke);
    part(inner,'box',metal,[.222,.219,.51],[0,0,-.255]);
    part(middle,'box',shell,[.188,.174,.51],[0,0,-.255]);
    part(end,'box',metal,[.144,.128,.51],[0,0,-.255]);
    part(end,'pin',frame,[.25,.245,.25]);
    part(end,'pin',tool,[.264,.068,.264],[0,.074,0]);
    const blade=joint(cutter,axis,0,0,folded-edge);
    for(const side of [-1,1]){
      part(blade,'box',hazard,[.044,2*edge,radius-folded],[side*(edge-.022),0,(radius-folded)/2]);
    }
    const shoe=joint(rim,end);
    part(shoe,'pin',hazard,[2*edge,.257,2*edge]);
    part(shoe,'pin',tool,[.22,.026,.22],[0,.123,0]);
    part(shoe,'pin',light,[.106,.024,.106],[0,.128,0]);
  }
}

export function poseSpinner(j:Joints,f:EnemyAnimationFrame){
  const out=f.state==='out',t=f.stateTime;
  const travel=out||f.state==='in'?f.blades??(out?1:0):0,live=armed(f.state,travel);
  const load=out?Math.min(1,(1-travel)/(1-preload)):f.warning??0;
  const catchPulse=f.state==='in'?enemyElasticPulse(t,.34):
    out&&travel<1?enemyElasticPulse(t,.24):0;
  const squash=flex.impulse[0]*(.75*catchPulse-.88*load);
  j.Shaft.scale.set(1-.45*squash,1+squash,1-.45*squash);
  j.Hub.rotation.y=f.flight??0;
  j.Crown.position.y=roof+.46*squash;
  j.Pad.position.y=live?-.075:0;
  j.Lock.position.y=live?0:-.075;
  j.Band.scale.setScalar(live?1:1/.91);
  const slide=stroke*travel;
  const tuck=f.state==='in'?-.38*ease(t/.12)*(1-ease((t-.12)/.14)):0;
  for(const {angle,pivot,arm,sleeve,tip,cutter,rim} of arms){
    // Re-establish the whole bearing after skeleton.pose() decomposes
    // the bind quaternion. Pitch about each spoke's local hinge.
    j[pivot].rotation.set(tuck,angle,0,'YXZ');
    j[arm].position.z=folded-edge+slide;
    j[sleeve].position.z=j[tip].position.z=slide;
    if(live)j[cutter].scale.set(1,1,travel);
    else j[cutter].scale.setScalar(.001);
    j[rim].scale.setScalar(live?1:.001);
  }
}
