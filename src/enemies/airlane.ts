import { frame, metal as steel, shell, pad, tool as brass, type Part, type Joint, type Joints } from './proxy';
import { Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'nearbyFloorY'>;
const {size:[width,height]}=ENEMY_ROSTER.airlane;
// The visible running head peaks near 2.9 m, well above the short movement
// hull. Placements over nets and ropes already specify their own underside.
export const AIR_CLEARANCE=3.05;
const ALOFT_HEIGHT=.68, BRAKE=.26, SAMPLE=.38;
const TAU=Math.PI*2, EPS=1e-7;

/** Clock distance includes half a braking interval at either end. Integrate
 * a linear change in speed there so the hull comes to rest as the wings
 * bank through 90 degrees. No sideways orbit or vertical bob on the pad. */
function traverse(e:Enemy,dt:number){
  const m=e.mind,p=e.group.position,k=e.axis??'x',span=e.x1-e.x0;
  if(span<=EPS||e.speed<=0){
    // A hovering target presents its broad wing span across the lane.
    // A moving glider banks and leads with its nose instead.
    e.group.rotation.y=k==='x'?0:Math.PI/2;
    return;
  }
  if(!dt)return;
  const ramp=Math.min(BRAKE*e.speed,span*.5), leg=span+ramp;
  // Invert the eased distance before advancing, so stopping and changing
  // a patrol's speed cannot jump the glider to another point on the lane.
  const left=p[k]-e.x0,gap=Math.max(0,Math.min(left,span-left));
  const clock=gap<ramp/2?Math.sqrt(2*ramp*gap):gap+ramp/2;
  const phase=left<span/2?clock:leg-clock;
  const t=((e.dir>0?phase:2*leg-phase)+e.speed*dt)%(2*leg);
  e.dir=t<leg?1:-1;
  const d=t<=leg?t:2*leg-t;
  const near=d<leg/2,edge=near?d:leg-d;
  const travel=edge<ramp?edge*edge/(2*ramp):edge-ramp/2;
  p[k]=near?e.x0+travel:e.x1-travel;
  const enter=near?e.dir<0:e.dir>0;
  const u=m.pathPhase=edge<ramp?.5+(enter?-1:1)*edge/(2*ramp):0;
  const turn=edge>=ramp?(e.dir>0?0:1):near?1-ease(u):ease(u);
  e.group.rotation.y=k==='x'?Math.PI*(.5-turn):Math.PI*turn;
  m.blades=(near?1:-1)*(k==='x'?-1:1)*Math.sin(Math.PI*u);
}

/** Cache a short segment of floor for the moving shadow. Do not draw a
 * floating circle over a hole. Only explicitly terrain-following lanes
 * ride the grade. The flier can cross unsupported water or a gap. */
function floor(e:Enemy,world:World){
  const m=e.mind,p=e.group.position,k=e.axis??'x';
  const a=m.origin,b=m.target;
  if(m.firstPass||e.dir!==m.pathDirection||e.dir*(p[k]-b[k])>EPS){
    m.pathDirection=e.dir;
    a.copy(p);
    b.copy(p)[k]=Math.max(e.x0,Math.min(e.x1,p[k]+SAMPLE*e.dir));
    const base=e.aloft?e.baseY-AIR_CLEARANCE:e.baseY;
    const start=world.nearbyFloorY(a.x,a.z,base);
    const end=start===null||Math.abs(b[k]-a[k])<EPS?start:world.nearbyFloorY(b.x,b.z,start);
    m.locked=start!==null&&end!==null&&Math.abs(end-start)<.3;
    m.velocity.y=start??base;
    b.y=end??base;
  }
  const u=Math.abs(b[k]-a[k])>EPS?(p[k]-a[k])/(b[k]-a[k]):0;
  a.y=m.velocity.y+(b.y-m.velocity.y)*u;
  if(e.terrainSupports&&!e.aloft&&m.locked&&Math.abs(a.y-e.baseY)<.3)e.baseY=a.y;
}

export function stepAirlane(e:Enemy,world:World,dt:number){
  e.stateT+=dt;
  traverse(e,dt);
  floor(e,world);
  e.mind.firstPass=false;
  e.group.position.y=e.baseY+(e.aloft?0:AIR_CLEARANCE);
}
const sides=['Left','Right'] as const;

/** A level square landing deck on a bearing. Two pairs of articulated
 * wings row out of phase underneath it. The long front pair brakes while
 * the short aft pair holds lift. Only the central hull hurts on contact. */
export function buildAirlane(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const back=joint('Back',j.Root,0,h);
  part(back,'pin',steel,[.65*w,.32*h,.65*w],[0,-.25*h,0]);
  part(back,'box',frame,[w,.115*h,w],[0,-.1275*h,0]);
  part(back,'box',pad,[w,.07*h,w],[0,-.035*h,0]);
  const keel=joint('Keel',j.Root);
  part(keel,'round',frame,[.74*w,.58*h,.8*w],[0,.29*h,0]);
  part(keel,'pin',pad,[.48*w,.09*h,.48*w],[0,.045*h,0]);
  const centre=joint('Centre',j.Root,0,.46*h);
  const breast=joint('Breast',centre);
  part(breast,'round',shell,[.87*w,.65*h,.85*w],[0,0,0]);
  const neck=joint('Neck',centre,0,0,.24*w);
  part(neck,'pin',steel,[.21*w,.18*w,.31*h],[0,0,.09*w],Math.PI/2);
  const head=joint('Head',neck,0,0,.16*w);
  part(head,'round',frame,[.51*w,.51*h,.29*w],[0,0,0]);
  part(head,'box',brass,[.37*w,.14*h,.06*w],[0,0,.107*w]);
  const tail=joint('Tail',centre,0,0,-.32*w);
  part(tail,'round',steel,[.29*w,.32*h,.28*w],[0,0,-.1*w]);
  const rudder=joint('Rudder',tail,0,0,-.2*w);
  part(rudder,'box',frame,[.32*w,.1*h,.17*w],[0,0,-.055*w]);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const arm=joint(side+'Fin',centre,sign*.34*w,0,.135*w);
    const elbow=joint(side+'Elbow',arm,sign*.285*w);
    const wrist=joint(side+'Wrist',elbow,sign*.24*w);
    part(arm,'box',steel,[.31*w,.15*h,.23*w],[sign*.14*w,0,0]);
    part(elbow,'pin',frame,[.098*w,.18*h,.098*w],[0,0,0]);
    part(elbow,'box',shell,[.25*w,.115*h,.218*w],[sign*.12*w,0,0]);
    part(wrist,'box',frame,[.19*w,.1*h,.151*w],[sign*.088*w,0,0]);
    part(wrist,'box',brass,[.05*w,.105*h,.155*w],[sign*.16*w,0,0]);
    const aft=joint(side+'Aft',centre,sign*.33*w,0,-.165*w);
    const tip=joint(side+'AftTip',aft,sign*.315*w);
    part(aft,'box',frame,[.335*w,.118*h,.17*w],[sign*.16*w,0,0]);
    part(tip,'box',steel,[.215*w,.096*h,.138*w],[sign*.096*w,0,0]);
  }
}

export function poseAirlane(j:Joints,f:EnemyAnimationFrame){
  const h=f.aloft?ALOFT_HEIGHT:height,bank=f.blades??0,turn=Math.abs(bank);
  const beat=TAU*1.85*f.stateTime, stroke=Math.sin(beat);
  const pulse=enemyElasticPulse(f.flight??0,1);
  const stretch=flex.idle[0]*stroke+flex.impulse[0]*pulse;
  const roll=.205*bank, pitch=.025*Math.sin(beat-.65)-.045*turn;
  // Counter-rotate the bearing so every corner of the pad continues to
  // coincide with the swept landing volume through the entire turn.
  j.Root.getWorldQuaternion(j.Back.quaternion).invert();
  j.Back.position.y=h;
  j.Keel.scale.y=h/height;
  j.Centre.position.y=.46*h;
  j.Centre.rotation.set(pitch,0,roll);
  j.Breast.scale.set(1-.45*stretch,h/height*(1+stretch),1-.45*stretch);
  j.Neck.rotation.set(-pitch,bank*.36,0);
  j.Neck.scale.z=1+flex.impulse[1]*pulse;
  j.Head.rotation.set(.12+.055*stroke,-.11*bank,-roll);
  j.Tail.rotation.set(-pitch,-.41*bank,0);
  j.Rudder.rotation.set(.105*Math.sin(beat-1.1)+.21*pulse,-.18*bank,-.47*bank);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const arm=j[side+'Fin'],elbow=j[side+'Elbow'],wrist=j[side+'Wrist'];
    const aft=j[side+'Aft'],tip=j[side+'AftTip'];
    const inside=turn*.5*(1-sign*bank),power=1-.69*turn;
    const lift=Math.sin(beat-.75),trail=Math.sin(beat-1.26);
    arm.rotation.set(.13*lift,-sign*(.055+.13*lift-.56*inside),sign*(.017+.112*stroke*power+.063*inside)-roll);
    elbow.rotation.set(-.08*stroke,sign*(.21+.2*trail+.47*inside),sign*.097*lift*power);
    wrist.rotation.set(.15*trail,sign*(.19+.33*stroke+.5*inside),sign*.137*trail*power);
    arm.scale.x=1+flex.impulse[1]*(pulse-.38*inside);
    elbow.scale.x=1+flex.walk[1]*lift*power;
    aft.rotation.set(-.12*stroke,sign*(.45+.24*lift+.32*inside),-sign*.162*lift*power-roll);
    tip.rotation.set(.11*lift,sign*(.21+.23*stroke),-sign*.152*trail*power);
    aft.scale.x=1+flex.impulse[2]*(.58*pulse-.28*inside);
  }
}

const point=new Vector3();
export function fitAirlaneBoxes(e:Enemy){
  const {contactBox,targetBox}=e.mind,j=e.visual.joints;
  e.box.max.y=e.group.position.y+j.Back.position.y;
  contactBox.max.y=e.box.max.y-.09;
  targetBox.copy(e.box);
  // A one-tick tap puts the top of the player's 92 cm spin just above
  // 3 m. Count the tips as spin targets without making them lethal.
  j.Root.updateWorldMatrix(true,true);
  for(const side of sides){
    const sign=side==='Left'?1:-1;
    const wrist=j[side+'Wrist'].matrixWorld;
    targetBox.expandByPoint(point.setFromMatrixPosition(j[side+'Elbow'].matrixWorld));
    targetBox.expandByPoint(point.set(sign*.185*width,0,0).applyMatrix4(wrist));
    targetBox.expandByPoint(point.setFromMatrixPosition(wrist));
    targetBox.expandByPoint(point.set(sign*.2*width,0,0).applyMatrix4(j[side+'AftTip'].matrixWorld));
    targetBox.expandByPoint(point.set(sign*.16*width,0,-.14*width).applyMatrix4(j.Rudder.matrixWorld));
  }
  targetBox.expandByScalar(.115*width); // half the broadest wing chord
  targetBox.max.y=e.box.max.y+.065;
  targetBox.min.y=e.box.min.y-(e.aloft?.065:.16);
}
