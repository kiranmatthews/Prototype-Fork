import { Box3, MathUtils, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { SWIMMING } from '../swimming';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Joint, type Part } from './proxy';
import { enter, faceYaw, withinPost } from './tactics';
import type { EnemyAnimationFrame } from './types';

export const FIN = {track:.2, warning:.75, rush:.6, recovery:.8, rearm:1.18, reach:6.2, min:1.25, max:7.5, minimumPath:.9} as const;

type World = Pick<Level,'enemyTargetLive'|'playerPos'|'projectilePathBlocked'|'swimmingSurfaceAt'|'walls'|'crates'>;
const {lerp,damp}=MathUtils, EPS=1e-6, TAU=2*Math.PI;
const [width,height]=ENEMY_ROSTER.skimmer.size;
const target=new Vector3(), from=new Vector3(), to=new Vector3(), next=new Vector3();
const bounds=new Box3(), volume={bottom:-Infinity};
const distance=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const heading=(a:Vector3,b:Vector3)=>Math.atan2(b.x-a.x,b.z-a.z);
const rest=-.12, low=-.27, raised=.11;
const nose=.88*width, waterStep=.21;

/** The target is where the pivot stops. The warning and the last water
 * check include the reaching cheek, even in the last ticks of a rush. */
export function skimmerRushEnd({origin,target}:Enemy['mind'],out:Vector3){
  const d=distance(origin,target);
  return out.lerpVectors(origin,target,d>EPS?1+nose/d:1);
}

export function finLift(state:string,t:number,from=rest):number {
  if(state==='flare')return lerp(from,raised,ease(t/.54))-.055*Math.sin(Math.PI*ease(t/.32));
  // After the warning rise, cut through the surface. At mid-rush the
  // back is 40 cm above the pool, within an ordinary tapped water jump.
  if(state==='rush')return raised-.155*Math.sin(Math.PI*ease(t/FIN.rush))**2;
  if(state==='recover')return lerp(from,low,ease(t/.44))+.075*enemyElasticPulse(t,.58);
  if(state==='return')return low;
  return lerp(from,rest+.066*Math.sin(t*4.15),ease(t/.36));
}

/** A pool owns the whole route, including the return. A post authored
 * without water (e.g. the motion viewer) uses its own level as a datum. */
function surface(e:Enemy,world:World,x:number,z:number){
  const y=world.swimmingSurfaceAt(x,z,e.baseY,volume);
  if(y!==null)return y-volume.bottom>.76*height&&Math.abs(y-e.baseY)<.32?y:null;
  const home=e.homePosition!;
  return world.swimmingSurfaceAt(home.x,home.z)===null?home.y:null;
}

/** Include both cheeks and the nose, even for a thin moving post between
 * samples. The mesh sight rays are reserved for acquisition and commitment. */
function blocked(world:World,a:Vector3,b:Vector3,y:number,yaw:number){
  const x=Math.sin(yaw)*width*.55,z=Math.cos(yaw)*width*.55,r=width*.38;
  bounds.min.set(Math.min(a.x,b.x)-r+Math.min(x,-.4*x),y-height*.74,Math.min(a.z,b.z)-r+Math.min(z,-.4*z));
  bounds.max.set(Math.max(a.x,b.x)+r+Math.max(x,-.4*x),y+height*.73,Math.max(a.z,b.z)+r+Math.max(z,-.4*z));
  for(const wall of world.walls)if(wall.intersectsBox(bounds))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&c.box.intersectsBox(bounds))return true;
  return false;
}

function clearSight(e:Enemy,world:World,at:Vector3){
  const p=e.group.position;
  from.copy(p).y=e.baseY+.23;
  to.copy(at).y=e.baseY+.23;
  return !world.projectilePathBlocked(from,to);
}

function aim(e:Enemy,world:World){
  if(world.enemyTargetLive===false)return false;
  const m=e.mind, p=e.group.position, player=world.playerPos;
  const depth=e.baseY-player.y;
  if(depth>SWIMMING.idleImmersion+.43||depth<-.65)return false;
  const d=distance(player,p);
  if(d>FIN.max||d<FIN.min)return false;
  // Follow a stroke briefly. A water jump or a board pass cannot pull the
  // bearing farther ahead than a swimmer can travel during this interval.
  target.copy(m.playerVelocity).clampLength(0,SWIMMING.fastSpeed).multiplyScalar(.34).add(player).y=e.baseY;
  withinPost(e,target);
  target.sub(m.origin).clampLength(0,FIN.reach).add(m.origin);
  return distance(p,target)>FIN.minimumPath;
}

/** Verify the marked stroke out to the front edge of the head. A bank in
 * the middle of an otherwise valid line cancels the rush before launch. */
function openWater(e:Enemy,world:World){
  const {origin,target}=e.mind;
  const y=surface(e,world,target.x,target.z);
  if(y===null)return false;
  if(!e.mind.locked)target.y=y;
  const d=distance(origin,target),yaw=heading(origin,target);
  const sideX=.34*width*Math.cos(yaw),sideZ=-.34*width*Math.sin(yaw);
  const count=Math.ceil(d/waterStep);
  for(let i=1;i<=count;i++){
    next.lerpVectors(origin,target,i/count);
    const water=surface(e,world,next.x,next.z);
    if(water===null||blocked(world,next,next,water,yaw)||
       surface(e,world,next.x+sideX,next.z+sideZ)===null||
       surface(e,world,next.x-sideX,next.z-sideZ)===null)return false;
  }
  skimmerRushEnd(e.mind,next);
  // A narrow lip can sit between the final pivot and the tip of the
  // warning. The body check above already includes this reach for walls.
  const steps=Math.ceil(nose/waterStep);
  for(let i=1;i<=steps;i++){
    const u=i/steps;
    if(surface(e,world,lerp(target.x,next.x,u),lerp(target.z,next.z,u))===null)return false;
  }
  return clearSight(e,world,next);
}

/** Follow a figure eight at constant arc speed. If a bank clips a lobe,
 * turn in place before retracing it. The rush never advances this clock. */
function patrol(e:Enemy,world:World,dt:number){
  const p=e.group.position, home=e.homePosition!, m=e.mind;
  const r=(e.x1-e.x0)*.5, along=e.axis??'x', across=along==='x'?'z':'x';
  const a=m.pathPhase, d=m.pathDirection;
  const pace=Math.hypot(Math.cos(a),.86*Math.cos(2*a));
  const q=r>0?(a+d*dt*e.speed/(r*pace))%TAU:0;
  next[along]=d*Math.cos(q);
  next[across]=d*.86*Math.cos(2*q);
  const yaw=Math.atan2(next.x,next.z);
  if(m.firstPass){
    m.firstPass=false;
    m.hoverFrom=rest;
    e.group.rotation.y=yaw;
  }else faceYaw(e,yaw,dt,7);
  if(Math.cos(yaw-e.group.rotation.y)>.94){
    next[along]=home[along]+r*Math.sin(q);
    next[across]=home[across]+r*.43*Math.sin(2*q);
    const y=surface(e,world,next.x,next.z);
    if(y===null||blocked(world,p,next,e.baseY,yaw)||
       surface(e,world,next.x+.81*width*Math.sin(yaw),next.z+.81*width*Math.cos(yaw))===null){
      if(dt>0)m.pathDirection*=-1;
    }else{
      m.pathPhase=q;
      p.x=next.x;p.z=next.z;
      e.baseY=y;
    }
  }
  if(m.spent&&e.stateT>=.36&&distance(p,world.playerPos)>1.55)m.spent=false;
  if(dt<=0||m.cooldown>0||r<=0||e.speed<=0||e.stateT<.65||m.spent)return;
  m.origin.copy(p).y=e.baseY;
  if(!aim(e,world))return;
  const player=world.playerPos;
  if(surface(e,world,player.x,player.z)===null||!clearSight(e,world,player)){
    m.cooldown=.22;
    return;
  }
  m.target.copy(target);
  enter(e,'flare');
}

function stroke(e:Enemy,world:World,dt:number){
  const p=e.group.position,m=e.mind;
  if(e.state==='flare'){
    if(!m.locked){
      if(aim(e,world))m.target.copy(target);
      if(e.stateT>=FIN.track-EPS){
        if(!clearSight(e,world,world.playerPos)||!openWater(e,world)){
          enter(e,'recover');
          return;
        }
        m.locked=true;
      }
    }
    faceYaw(e,heading(p,m.target),dt,Math.PI/FIN.track);
    if(e.stateT>=FIN.warning-EPS)enter(e,openWater(e,world)?'rush':'recover');
  }else if(e.state==='rush'){
    next.lerpVectors(m.origin,m.target,ease(e.stateT/FIN.rush));
    const y=surface(e,world,next.x,next.z);
    if(y===null||blocked(world,p,next,e.baseY,e.group.rotation.y)){
      enter(e,'recover');
      return;
    }
    p.x=next.x;p.z=next.z;
    e.baseY=y;
    if(e.stateT>=FIN.rush-EPS)enter(e,'recover');
  }else if(e.state==='recover'){
    if(e.stateT>.16&&distance(m.origin,p)>EPS)faceYaw(e,heading(p,m.origin),dt,6.4);
    if(e.stateT>=FIN.recovery-EPS)enter(e,'return');
  }else if(e.state==='return'){
    const d=distance(p,m.origin),stride=e.speed*dt;
    next.lerpVectors(p,m.origin,d>stride?stride/d:1);
    const y=surface(e,world,next.x,next.z);
    if(d>EPS&&(y===null||blocked(world,p,next,e.baseY,e.group.rotation.y)))return;
    p.x=next.x;p.z=next.z;
    e.baseY=y??e.baseY;
    if(d<=stride){
      m.cooldown=FIN.rearm;
      // Never switch contact back on inside a swimmer camping the post.
      m.spent=true;
      enter(e,'swim');
    }
  }
}

export function stepSkimmer(e:Enemy,world:World,dt:number):void {
  const m:Enemy['mind']&{departurePhase?:number}=e.mind;
  const p=e.group.position;
  if(dt>0||m.firstPass){
    const x=p.x,z=p.z,y=p.y,lift=p.y-e.baseY,yaw=e.group.rotation.y;
    const previous=e.state, elapsed=e.stateT;
    // A bank turn or a drifting crate can hold XZ for longer than the
    // tide takes to rise through the allowed step between water samples.
    // Keep the local surface current even on ticks with no forward travel.
    e.baseY=surface(e,world,x,z)??e.baseY;
    e.stateT+=dt;
    if(e.state==='swim')patrol(e,world,dt);
    else stroke(e,world,dt);
    if(previous!==e.state){
      m.hoverFrom=lift;
      // Preserve the actual phase where cover stopped the movement. An
      // aborted windup releases its coil without faking a launch pose.
      if(e.state==='recover'){
        m.departurePhase=m.pathPhase;
        m.pathPhase=previous==='flare'?elapsed:FIN.warning+elapsed;
      }else if(previous==='recover'){
        m.pathPhase=m.departurePhase??0;
      }
    }
    p.y=e.baseY+finLift(e.state,e.stateT,m.hoverFrom);
    if(dt>0){
      e.vy=(p.y-y)/dt;
      m.pitch=damp(m.pitch,MathUtils.clamp((e.group.rotation.y-yaw)/dt,-6,6)*.062,10,dt);
      m.blades=(m.blades+dt*4.5+Math.hypot(x-p.x,z-p.z)*1.92)%TAU;
    }
  }
  if(e.state!=='flare'&&e.state!=='rush')m.locked=false;
  m.warning=e.state==='flare'?ease(e.stateT/FIN.warning):0;
  e.touchHurt=e.state!=='recover'&&e.state!=='return'&&!m.spent;
  e.meleeKill=e.slamKill=false;
  e.spinKill=e.stompKill=true;
}

const sides=['Left','Right'] as const;
const headWidth=.73, tailWidth=.59, tailOffset=.126;

/** Waterline root, independently compressible ribs, hinged lower jaw,
 * paired sculling blades and a segmented tail ending in a vertical fork. */
export function buildSkimmer(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const centre=joint('Centre',j.Root);
  const ribs=joint('Ribs',centre);
  part(ribs,'round',shell,[.9*w,.87*h,1.24*w]);
  part(ribs,'round',frame,[.64*w,.34*h,.94*w],[0,-.275*h,.015*w]);
  const sail=joint('Dorsal',centre,0,.29*h,-.15*w);
  part(sail,'tip',hazard,[.17*w,.42*h,.44*w],[0,.17*h,0],-.23);

  const neck=joint('Neck',centre,0,0,.24*w);
  part(neck,'round',metal,[.64*w,.62*h,.61*w],[0,0,.105*w]);
  const head=joint('Head',neck,0,.03*h,.285*w);
  part(head,'round',frame,[headWidth*w,.68*h,.75*w]);
  part(head,'box',tool,[.55*w,.103*h,.13*w],[0,.077*h,.293*w]);
  const jaw=joint('Jaw',head,0,-.12*h,.015*w);
  part(jaw,'round',hazard,[.63*w,.24*h,.61*w],[0,-.055*h,.118*w]);
  part(jaw,'box',light,[.46*w,.074*h,.095*w],[0,.022*h,.341*w]);
  const tail=joint('Tail',centre,0,0,-.33*w);
  part(tail,'round',metal,[tailWidth*w,.63*h,.68*w],[0,0,-tailOffset*w]);
  const stem=joint('Peduncle',tail,0,0,-.31*w);
  part(stem,'round',frame,[.33*w,.38*h,.61*w],[0,0,-.156*w]);
  const tip=joint('TailTip',stem,0,0,-.34*w);
  part(tip,'round',metal,[.185*w,.32*h,.24*w]);
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const lobe=joint(s>0?'UpperLobe':'LowerLobe',tip,0,.04*s*h);
    part(lobe,'round',tool,[.13*w,.49*h,.245*w],[0,.152*s*h,0]);
    const fin=joint(side+'Fin',centre,s*.307*w,.027*h,.115*w);
    const web=joint(side+'Web',fin,s*.29*w);
    part(fin,'round',frame,[.43*w,.198*h,.42*w],[s*.112*w,0,0]);
    part(fin,'box',metal,[.29*w,.11*h,.36*w],[s*.16*w,0,0]);
    part(web,'round',pad,[.47*w,.115*h,.37*w],[s*.111*w,0,0]);
    part(web,'box',frame,[.3*w,.09*h,.066*w],[s*.109*w,0,.11*w]);
    part(head,'round',light,[.081*w,.124*h,.138*w],[s*.311*w,.132*h,.1*w]);
  }
}

export function poseSkimmer(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime, beat=f.blades??f.time*8;
  const flare=f.state==='flare',rush=f.state==='rush',recover=f.state==='recover';
  const phase=flare?t:rush?FIN.warning+t:recover?f.flight??FIN.warning+FIN.rush:0;
  const release=recover?1-ease(t/.145):1;
  const drive=ease((phase-FIN.warning)/.115)*release;
  const load=ease(phase/.49)*release-drive;
  const brake=recover?Math.sin(Math.PI*ease(t/.32)):0;
  const trail=recover?ease(t/.36):f.state==='return'?1:f.state==='swim'?1-ease(t/.36):0;
  const stroke=1-load-drive;
  const recoil=recover?enemyElasticPulse(t,.48):0;
  const bank=f.aimPitch??0;
  const thrust=flex.impulse[0]*(drive-.91*load+recoil)+flex.idle[0]*stroke*Math.sin(beat);
  j.Ribs.scale.set(1-.42*thrust,1-.47*thrust,1+thrust);
  j.Centre.rotation.set(-.22*load+.07*drive+.22*brake-.042*stroke*Math.sin(beat),0,-bank);
  j.Neck.scale.z=1+flex.impulse[1]*(drive-load+.84*recoil);
  const look=flare?1-ease(t/FIN.track):rush?0:recover?ease(t/.2):1;
  j.Neck.rotation.y=.07*look*Math.sin(beat+.75);
  // Raise the pale lower rim clear of the water for the held warning.
  // Pivot about the cheek so it still leads the bite on the level stroke.
  j.Head.rotation.set(-.13*load-.07*drive-.14*brake,0,.75*bank);
  j.Jaw.rotation.x=.09+.57*load+.15*drive+.08*recoil;
  j.Dorsal.rotation.x=-.62+.58*load-.25*drive-.61*trail;
  j.Dorsal.scale.y=1+flex.impulse[2]*(load+recoil);

  // The beat travels aft. The tail coils to one side, holds, then snaps
  // through straight. Fold the arms back, but keep the webs planing
  // either side of the ribs under a glancing landing.
  const swing=stroke+.39*drive;
  j.Tail.rotation.set(.16*load,.29*swing*Math.sin(beat)-.44*load+.45*bank,0);
  j.Peduncle.rotation.y=.39*swing*Math.sin(beat-.91)-.71*load+.49*bank;
  j.Peduncle.scale.z=1+flex.impulse[3]*(drive-.56*load+.39*recoil);
  j.TailTip.rotation.y=.61*swing*Math.sin(beat-1.83)-.49*load-.58*brake;
  const fork=.66+.28*load-.4*drive+.11*recoil;
  j.UpperLobe.rotation.x=-fork;
  j.LowerLobe.rotation.x=fork;
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const arm=j[side+'Fin'],web=j[side+'Web'];
    const sweep=.51-.6*load+.53*drive+.44*trail-.69*brake;
    const lift=.18*stroke*Math.sin(beat-.38)+.48*load-.09*drive-.27*trail+.55*brake;
    arm.rotation.set(.09*stroke*Math.cos(beat),s*sweep,s*lift+.35*bank);
    web.rotation.set(0,s*(.39-.3*load-1.2*drive-.44*brake),s*(.21*stroke*Math.sin(beat-1.19)-.29*load));
    arm.scale.x=1+flex.impulse[1]*(load-drive+recoil);
    web.scale.x=1+flex.impulse[2]*(load-.71*drive-.42*recoil);
  }
}

const core=.355*width, cheek=.296*width, tailRoot=.252*width;
const span=new Vector3(), padding=new Vector3(.12,.065,.12);

/** Read the actual sockets after posing. Fins and fork are expressive
 * rather than damaging. An aimed spin may catch the full head. */
export function fitSkimmerBoxes(e:Enemy){
  const m=e.mind,[head,tail]=m.lastTips;
  const j=e.visual.joints;
  j.Head.getWorldPosition(head);
  j.Tail.getWorldPosition(tail);
  m.contactBox.setFromCenterAndSize(e.group.position,span.setScalar(2*core));
  bounds.setFromCenterAndSize(head,span.setScalar(2*cheek));
  m.contactBox.union(bounds);
  bounds.setFromCenterAndSize(tail,span.setScalar(2*tailRoot));
  m.contactBox.union(bounds);
  // On a diagonal pass a shoe can catch the forehead or the fleshy
  // base of the tail. Keep the same landing height and smaller bite.
  e.box.union(m.contactBox);
  e.box.union(bounds.setFromCenterAndSize(head,span.set(headWidth*width,0,headWidth*width)));
  next.set(0,0,-tailOffset*width).applyMatrix4(j.Tail.matrixWorld);
  e.box.union(bounds.setFromCenterAndSize(next,span.set(tailWidth*width,0,tailWidth*width)));
  m.targetBox.copy(e.box).expandByVector(padding);
}

/** Corners of the enclosing box stay clear on a diagonal pass. A deep
 * plunge can take the shoulders right under all three rounded volumes. */
export function touchesSkimmer(e:Enemy,hurt:Box3){
  const m=e.mind;
  return m.contactBox.intersectsBox(hurt)&&(
    hurt.distanceToPoint(e.group.position)<core||
    hurt.distanceToPoint(m.lastTips[0])<cheek||
    hurt.distanceToPoint(m.lastTips[1])<tailRoot);
}
