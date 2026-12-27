import { type Box3, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, type Joints, type Joint, type Part } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

const [width,height]=ENEMY_ROSTER.dropper.size;
export const DROPPER={
  radius:width/2, trigger:1.9, clearance:3.45, draw:.3,
  tell:.70, fall:.30, open:1.2, lift:.8, rest:.55,
} as const;
const d=DROPPER, at=new Vector3(), end=new Vector3();
type World=Pick<Level,'playerPos'|'enemyTargetLive'|'projectilePathBlocked'|'walls'|'crates'>;

/** The proximity switch is fixed to the deck. Never lead a fast rider
 * into a strike or trigger from a different floor of a stacked course. */
function triggered(e:Enemy,world:World):boolean {
  const p=e.group.position, q=world.playerPos, dy=q.y-e.baseY;
  if(!world.enemyTargetLive||dy<-.5||dy>2.4||(q.x-p.x)**2+(q.z-p.z)**2>d.trigger**2)return false;
  at.copy(p).setY(e.baseY+.8);
  end.copy(q).y+=.7;
  if(!obstructed(e,world)&&!world.projectilePathBlocked(at,end)&&
      !world.projectilePathBlocked(at.setY(e.baseY+d.clearance),end.copy(p).setY(e.baseY+.38)))return true;
  e.mind.cooldown=.1;
  return false;
}

function occupies(b:Box3,p:Vector3,base:number){
  if(b.max.y<=base+.01||b.min.y>=p.y)return false;
  const x=Math.max(0,b.min.x-p.x,p.x-b.max.x),z=Math.max(0,b.min.z-p.z,p.z-b.max.z);
  return x*x+z*z<d.radius*d.radius;
}

// Check the whole shoe, including the rim. A crate arriving during the
// tell or the fall releases the clutch at the current height.
function obstructed(e:Enemy,world:World){
  for(const wall of world.walls)if(occupies(wall,e.group.position,e.baseY))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&occupies(c.box,e.group.position,e.baseY))return true;
  return false;
}

export function stepDropper(e:Enemy,world:World,dt:number){
  const p=e.group.position, m=e.mind;
  const tell=Math.max(d.tell,e.windup??0), open=Math.max(d.open,e.recovery??0);
  if(dt>0){
    e.stateT+=dt;
    if(e.state==='raised'){
      if(m.cooldown<=1e-6&&triggered(e,world)){
        m.target.copy(p).setY(e.baseY);
        enter(e,'lock');
      }
    }else if(e.state==='lock'&&e.stateT>=tell-1e-6)enter(e,'drop');
    else if(e.state==='drop'&&e.stateT>d.fall+1e-6)enter(e,'grounded');
    else if(e.state==='grounded'&&e.stateT>=open-1e-6){
      m.hoverFrom=0;
      enter(e,'lift');
    }else if(e.state==='lift'&&e.stateT>=d.lift-1e-6){
      m.cooldown=d.rest;
      enter(e,'raised');
    }
    if(e.state==='drop'&&obstructed(e,world)){
      m.hoverFrom=p.y-e.baseY;
      enter(e,'lift');
    }
  }
  const state=e.state,t=e.stateT, falling=state==='drop', planted=state==='grounded';
  // Hold the preload for the final beat. The last live frame actually
  // reaches the deck, including against a player in a low slide.
  m.locked=state==='lock'||falling;
  m.warning=state==='lock'?ease(t/(tell*.8)):falling?1:0;
  if(state!=='lift')m.pathPhase=falling?Math.min(1,t/d.fall):planted?1:0;
  const y=falling?(d.clearance+d.draw)*(1-m.pathPhase**2):planted?0:
    state==='lift'?m.hoverFrom+(d.clearance-m.hoverFrom)*ease(t/d.lift):d.clearance+d.draw*m.warning;
  if(dt>0)e.vy=(e.baseY+y-p.y)/dt;
  p.y=e.baseY+y;
  e.touchHurt=falling;
  e.spinKill=e.stompKill=e.meleeKill=planted;
}

/** The sole stays at the origin. The top bearing moves under the
 * counterweight, then the exposed pad rises through it. */
export function fitDropperBoxes(e:Enemy){
  const {Cap,Crown}=e.visual.joints, {contactBox,targetBox}=e.mind;
  const top=e.group.position.y+Cap.position.y+Math.max(0,Crown.position.y);
  const delta=top-e.box.max.y;
  e.box.max.y=top;
  targetBox.max.y+=delta;
  contactBox.max.y+=delta;
  if(!e.touchHurt)contactBox.makeEmpty();
}

export function touchesDropper(e:Enemy,hurt:Box3){
  const box=e.mind.contactBox;
  if(!e.touchHurt||!hurt.intersectsBox(box))return false;
  // Both the player's vulnerable core and the falling discs are round.
  // A diagonal brush of either broad-phase square is clear.
  const p=e.group.position, x=(hurt.min.x+hurt.max.x)/2-p.x, z=(hurt.min.z+hurt.max.z)/2-p.z;
  const r=(box.max.x-box.min.x+Math.min(hurt.max.x-hurt.min.x,hurt.max.z-hurt.min.z))/2;
  return x*x+z*z<r*r;
}

const links=['Left','Rear','Right','Front'].map(side=>({
  lower:side+'Link', upper:side+'Return', stop:side+'Stop',
}));
const pivot=.195, length=.40;

/** Four pairs of rigid links between the planted shoe and the counterweight.
 * Each elbow carries a direction mark, level even as the struts fold. */
export function buildDropper(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const shoe=joint('Shoe',j.Root);
  part(shoe,'pin',frame,[w,.045*h,w],[0,.0225*h,0]);
  part(shoe,'pin',pad,[.91*w,.16*h,.91*w],[0,.12*h,0]);
  part(shoe,'pin',frame,[w,.126*h,w],[0,.21*h,0]);
  const cuff=joint('Cuff',shoe,0,.096*h);
  part(cuff,'pin',hazard,[.98*w,.117*h,.98*w]);
  const spring=joint('Shaft',shoe,0,pivot*h);
  part(spring,'pin',metal,[.28*w,.61*h,.28*w],[0,.305*h,0]);
  for(const k of [-1,0,1])part(spring,'pin',frame,[.35*w,.055*h,.35*w],[0,(.305+.13*k)*h,0]);
  const cap=joint('Cap',j.Root,0,h);
  part(cap,'pin',shell,[.94*w,.176*h,.94*w],[0,-.17*h,0]);
  part(cap,'pin',frame,[w,.105*h,w],[0,-.0525*h,0]);
  const crown=joint('Crown',cap,0,-.035*h);
  part(crown,'pin',pad,[.94*w,.088*h,.94*w],[0,-.060*h,0]);
  part(crown,'pin',frame,[.66*w,.044*h,.66*w],[0,-.030*h,0]);
  part(crown,'pin',pad,[.43*w,.04*h,.43*w],[0,-.02*h,0]);
  const a=Math.acos((1-2*pivot)/(2*length));
  for(const [i,{lower,upper,stop}] of links.entries()){
    const mount=joint(stop+'Mount',shoe);
    mount.rotation.y=i*Math.PI/2;
    const bottom=joint(lower,mount,.073*w,pivot*h);
    bottom.rotation.z=-a;
    part(bottom,'pin',metal,[.113*w,length*h,.113*w],[0,length*h/2,0]);
    const top=joint(upper,bottom,0,length*h);
    top.rotation.z=2*a;
    part(top,'pin',shell,[.124*w,length*h,.124*w],[0,length*h/2,0]);
    const latch=joint(stop,top);
    latch.rotation.set(0,0,-a,'ZXY');
    part(latch,'box',frame,[.102*w,.157*h,.232*w]);
    for(const sign of [-1,1])
      part(latch,'box',tool,[.023*w,.052*h,.122*w],[.053*w,0,sign*.049*w],-sign*.58);
  }
}

function extension(fall:number){
  return -.18+.27*ease(fall/.65)-.09*ease((fall-.75)/.25);
}

export function poseDropper(j:Joints,f:EnemyAnimationFrame){
  const state=f.state,t=f.stateTime;
  const release=state==='grounded'?ease(t/.10):0;
  const close=state==='grounded'?ease((t-Math.max(d.open,f.recovery??0)+.20)/.20):0;
  const opening=release-close;
  const impact=state==='grounded'?enemyElasticPulse(t,.32):0;
  // If the descent is interrupted the linkage unwinds from its last
  // angle. On a clean return the shoe trails the hoist then settles.
  const lift=state==='lift'?extension(f.flight??1)*(1-ease(t/.20))+
    flex.impulse[1]*Math.sin(2*Math.PI*t/d.lift)*Math.sin(Math.PI*t/d.lift):0;
  const strain=state==='lock'?-.18*(f.warning??0):state==='drop'?extension(f.flight??0):
    lift+impact*(flex.impulse[0]+.5*flex.impulse[4]);
  j.Crown.position.y=height*(-.035+.11*opening);
  j.Cuff.position.y=height*(.096+.114*opening);
  j.Cap.position.y=height*(1+strain)-Math.max(0,j.Crown.position.y);
  const span=j.Cap.position.y-2*pivot*height;
  const scale=span/((1-2*pivot)*height);
  j.Shaft.scale.set(1-.45*(scale-1),scale,1-.45*(scale-1));
  const angle=Math.acos(Math.min(1,span/(2*length*height)));
  // The arrows part on landing and turn up together before lift-off.
  const up=state==='lift'?((f.flight??1)<1?ease(t/.20):1)*(1-ease((t-d.lift+.24)/.24)):
    .5*(release+close);
  for(const {lower,upper,stop} of links){
    j[lower].rotation.z=j[stop].rotation.z=-angle;
    j[upper].rotation.z=2*angle;
    j[stop].rotation.x=Math.PI*up;
  }
}
