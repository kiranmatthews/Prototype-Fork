import { frame, metal as steel, shell, pad, tool, type Part, type Joint, type Joints } from './proxy';
import { Box3, MathUtils, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter, faceYaw, PlayerApproach, withinPost } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World = Pick<Level,'enemyTargetLive'|'enemyTargetBoard'|'enemyTargetGrounded'|'enemyBoardVelocity'|
  'playerPos'|'walls'|'crates'|'nearbyFloorY'|'projectilePathBlocked'|'cameraDirAt'|'zoneAt'>;
const {clamp,lerp}=MathUtils;
const HIGH=3.15, LOW=.38, LIFT=.37, HALF=ENEMY_ROSTER.swoop.size[0]/2;
export const DIVE_MIN=4*HALF;
const WIND=.5, DIVE=.45, RELEASE=.2, BANK=1.5, REST=.85;
const EPS=1e-6, TAU=2*Math.PI;
const bearing=new Vector3(), launch=new Vector3(), next=new Vector3();
const entry=new Vector3(), exit=new Vector3();
const from=new Vector3(), to=new Vector3(), last=new Vector3(), sample=new Vector3();
const sweep=new Box3();
const approach=new PlayerApproach(), travel=new Vector3();
const distance=(a:Vector3,b:Vector3)=>Math.hypot(a.x-b.x,a.z-b.z);
const high=(e:Enemy)=>e.baseY+(e.aloft?0:HIGH);
const wind=(e:Enemy)=>Math.max(.35,e.windup??WIND);
const passTime=(e:Enemy,length=distance(entry,exit))=>Math.max(.32,length/e.speed);

/** Check the entire moving body, including thin walls between ticks. The
 * raised wings have a wider span than the swept-back attack silhouette. */
function blocked(world:World,a:Vector3,b:Vector3,spread=false){
  const [w,h]=ENEMY_ROSTER.swoop.size, radius=w*(spread?1.08:.9);
  sweep.min.set(Math.min(a.x,b.x)-radius,Math.min(a.y,b.y)-h*(spread?.38:.08),Math.min(a.z,b.z)-radius);
  sweep.max.set(Math.max(a.x,b.x)+radius,Math.max(a.y,b.y)+h*(spread?1.7:1.16),Math.max(a.z,b.z)+radius);
  for(const wall of world.walls)if(sweep.intersectsBox(wall))return true;
  for(const crate of world.crates)if(crate.alive&&!crate.pending&&sweep.intersectsBox(crate.box))return true;
  return false;
}

/** Position and preview share these curves. Pull back before committing
 * the dive, arrive at pass speed, then flare clear of the floor before
 * the half-turn. A late obstruction forces a vertical escape instead. */
function locate(e:Enemy,phase:string,u:number,out:Vector3){
  const m=e.mind, home=e.homePosition!, y=high(e);
  if(phase==='lock')out.lerpVectors(m.velocity,launch,ease(u/.9));
  if(phase==='dive'){
    out.lerpVectors(launch,entry,ease(u));
    out.addScaledVector(bearing,-distance(entry,exit)/passTime(e)*DIVE*u*u*(1-u));
  }
  if(phase==='pass')out.lerpVectors(entry,exit,u);
  if(phase==='bank'){
    const retreat=ease((u-.32)/.68), lift=ease((u-.13)/.42);
    const start=m.spent?m.velocity:exit;
    out.lerpVectors(start,home,retreat);
    out.y=lerp(start.y,y,lift);
    if(!m.spent){
      const side=e.dir*1.15*Math.sin(Math.PI*ease((u-.105)/.895))**2;
      out.addScaledVector(bearing,HALF*(1-(1-Math.min(1,u*6))**3)*(1-retreat));
      out.x+=bearing.z*side;
      out.z-=bearing.x*side;
      withinPost(e,out);
    }
  }
}

function flightLine(e:Enemy){
  const {origin,target}=e.mind;
  bearing.subVectors(target,origin).setY(0).normalize();
  launch.copy(e.homePosition!).setY(high(e)+LIFT).addScaledVector(bearing,-1.15);
  // Inset the first and last centres. A runner just clear of the painted
  // track must not be clipped by the back of the flier on its first tick.
  const inset=HALF/distance(origin,target);
  entry.lerpVectors(origin,target,inset).y+=LOW;
  exit.lerpVectors(origin,target,1-inset).y+=LOW;
}

/** Static mesh rays are only needed when preparing the route. Moving
 * boxes are checked again on the outbound and return strokes. */
function clearRoute(e:Enemy,world:World){
  const {origin,target}=e.mind;
  flightLine(e);
  for(let i=0;i<=6;i++){
    sample.lerpVectors(origin,target,i/6);
    const y=world.nearbyFloorY(sample.x,sample.z,sample.y);
    if(y===null||Math.abs(y-sample.y)>.035)return false;
  }
  last.copy(e.group.position);
  for(const phase of phases){
    const n=phase==='bank'?8:phase==='lock'?1:5;
    for(let i=1;i<=n;i++){
      locate(e,phase,i/n,sample);
      if(blocked(world,last,sample,phase==='lock'||phase==='bank'))return false;
      from.copy(last).y+=.28;
      to.copy(sample).y+=.28;
      if(world.projectilePathBlocked(from,to))return false;
      last.copy(sample);
    }
  }
  return true;
}
const phases=['lock','dive','pass','bank'] as const;

/** Only acquire on the approach side of a post. Respect turned corridors
 * and run-at-camera sections even if the player is standing still. */
function ahead(world:World,home:Vector3){
  const p=world.playerPos, dx=home.x-p.x, dz=home.z-p.z;
  const zone=world.zoneAt(p.x,p.z)?.dir;
  if(zone)return zone==='E'?dx:zone==='W'?-dx:zone==='N'?dz:-dz;
  const dir=world.cameraDirAt(p.x,p.y,p.z);
  return dir?dx*dir.x+dz*dir.z:-dz;
}

function acquire(e:Enemy,world:World,range:number){
  if(world.enemyTargetLive===false)return false;
  const m=e.mind, player=world.playerPos, home=e.homePosition!, p=e.group.position;
  const d=distance(home,player), floor=high(e)-HIGH;
  const arrival=wind(e)+DIVE, length=Math.min(3.35,range*.58,range-2*HALF);
  const sight=Math.max(range+12*arrival,world.enemyTargetBoard?40:0);
  if(d<1.1||d>sight||Math.abs(player.y-floor)>2.5)return false;
  // The observer caps foot speed at 12 m/s. A mounted approach can
  // already be through the post by then. Read actual board travel once,
  // including its pickup to cruise, and keep the entire warning intact.
  const v=travel.copy(approach.read(e,world)),lead=approach.leadTime(arrival);
  // On a late wake the first observation has no displacement. Remove
  // that zero's weight before predicting an already running approach.
  if(!world.enemyTargetBoard&&m.velocityWeight)v.divideScalar(m.velocityWeight);
  bearing.subVectors(player,home).setY(0);
  if(bearing.dot(v)>d||bearing.addScaledVector(v,lead).length()>range||
      ahead(world,home)<1.05)return false;
  // Aim for mid-pass unless the two bodies would meet sooner even
  // starting at the near end. A fast rider can clear the whole strip
  // in half a pass. Never turn around to chase one who has gone by.
  const pass=passTime(e,length),speed=length/pass;
  const meet=clamp((bearing.length()-HALF)/(v.length()+speed),0,pass/2);
  bearing.addScaledVector(v,approach.leadTime(arrival+meet)-lead);
  if(bearing.x*(player.x-home.x)+bearing.z*(player.z-home.z)<d*.6)return false;
  m.cooldown=.2;
  from.copy(p).y+=.4;
  to.copy(player).y+=.68;
  if(world.projectilePathBlocked(from,to))return false;
  const end=clamp(bearing.length()+length-speed*meet+HALF,2*HALF+length,range);
  bearing.normalize();
  m.origin.copy(home).addScaledVector(bearing,end-length-2*HALF);
  m.target.copy(home).addScaledVector(bearing,end);
  const a=world.nearbyFloorY(m.origin.x,m.origin.z,floor);
  const b=world.nearbyFloorY(m.target.x,m.target.z,floor);
  if(a===null||b===null||Math.abs(b-a)>.2*(length+2*HALF))return false;
  m.origin.y=a;
  m.target.y=b;
  m.velocity.copy(p);
  m.spent=false;
  return clearRoute(e,world);
}

function orbit(e:Enemy,world:World,dt:number,range:number){
  const m=e.mind, p=e.group.position, home=e.homePosition!;
  const angle=e.stateT*2.25, r=Math.min(1.05,range*.21)*ease(e.stateT/.6);
  next.set(home.x+r*Math.sin(angle),high(e)+.11*Math.sin(angle*2),home.z+.48*r*(Math.cos(angle)-1));
  if(!blocked(world,p,next,true))p.lerp(next,Math.min(1,2.9*dt/Math.max(EPS,p.distanceTo(next))));
  faceYaw(e,m.hoverFrom+.34*Math.sin(angle),dt);
  m.blades=-.23*Math.sin(angle);
  m.pitch=.08*Math.sin(angle*2);
}

function abort(e:Enemy){
  const m=e.mind;
  m.velocity.copy(e.group.position);
  m.spent=true;
  if(e.state==='lock'||e.state==='dive'){
    // Hold the last clear pose while the wings fold for the escape.
    // The same two continuous keys run 0–1 in lock and 1–2 in dive.
    if(e.state==='dive')m.pathPhase+=1;
    enter(e,'recover');
  }else{
    m.pathPhase=0;
    enter(e,'bank');
  }
}

function fly(e:Enemy,world:World,dt:number){
  const m=e.mind, p=e.group.position;
  flightLine(e);
  const state=e.state, duration=state==='lock'?wind(e):state==='dive'?DIVE:state==='pass'?passTime(e):BANK;
  const u=Math.min(1,e.stateT/duration);
  locate(e,state,u,next);
  if(blocked(world,p,next,state==='lock'||state==='bank'&&!m.spent)){
    if(m.spent)e.stateT-=dt;
    else abort(e);
    return;
  }
  p.copy(next);
  m.pathPhase=u;
  let yaw=Math.atan2(bearing.x,bearing.z);
  if(state==='lock'){
    m.pitch=-.24*Math.sin(Math.PI*u)+.21*ease((u-.65)/.35);
    m.blades*=1-ease(u);
  }else if(state==='dive'){
    m.pitch=.21*(1-u)+.59*Math.sin(Math.PI*u);
    m.blades=0;
  }else if(state==='pass'){
    m.pitch=m.blades=0;
  }else{
    const turn=ease((u-.12)/.39);
    yaw+=e.dir*Math.PI*(turn+ease((u-.7)/.30));
    m.blades=-e.dir*.73*Math.sin(Math.PI*turn);
    m.pitch=-.48*Math.sin(Math.PI*ease((u-.1)/.45));
  }
  faceYaw(e,yaw,dt,11);
  if(e.stateT<duration-EPS)return;
  if(state==='lock'&&!clearRoute(e,world))return abort(e);
  m.pathPhase=0;
  if(state==='lock')enter(e,'dive');
  else if(state==='dive')enter(e,'pass');
  else if(state==='pass')enter(e,'bank');
  else{
    e.dir*=-1;
    m.hoverFrom=e.group.rotation.y;
    m.cooldown=e.recovery??REST;
    m.spent=false;
    enter(e,'hover');
  }
}

export function stepSwoop(e:Enemy,world:World,dt:number){
  const m=e.mind, p=e.group.position, range=(e.x1-e.x0)*.5;
  if(m.firstPass){
    p.y=high(e);
    m.hoverFrom=e.group.rotation.y;
    m.firstPass=false;
  }
  if(dt>0&&!e.asleep){
    const y=p.y;
    e.stateT+=dt;
    if(e.state==='hover'){
      orbit(e,world,dt,range);
      if(!m.cooldown&&range>=DIVE_MIN&&e.speed>0&&acquire(e,world,range))enter(e,'lock');
    }else if(e.state==='recover'){
      if(e.stateT>=RELEASE-EPS){
        m.pathPhase=m.pitch=m.blades=0;
        enter(e,'bank');
      }
    }else if(world.enemyTargetLive===false&&e.state!=='bank')abort(e);
    else fly(e,world,dt);
    e.vy=(p.y-y)/dt;
  }
  m.locked=!e.asleep&&world.enemyTargetLive!==false&&(e.state==='lock'||e.state==='dive'||e.state==='pass');
  m.warning=!m.locked?0:e.state==='lock'?ease(m.pathPhase):e.state==='dive'?1-ease(m.pathPhase):0;
  e.touchHurt=m.locked&&e.state==='pass';
  e.spinKill=e.stompKill=true;
  e.meleeKill=e.slamKill=false;
}
const sides=['Left','Right'] as const;
const TUCK=1.08, SKIM=.9;

/** Three folding spars on each wing, a forked rudder and a free neck.
 * The shoulder carriage pitches around a level landing plate and keel. */
export function buildSwoop(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const centre=joint('Centre',j.Root,0,.47*h), breast=joint('Breast',centre);
  part(breast,'round',shell,[.78*w,.73*h,.73*w],[0,0,0]);
  const back=joint('Back',j.Root,0,h);
  part(back,'pin',frame,[.88*w,.16*h,.79*w],[0,-.14*h,0]);
  part(back,'pin',pad,[.84*w,.06*h,.75*w],[0,-.03*h,0]);
  const keel=joint('Keel',j.Root);
  part(keel,'round',frame,[.68*w,.45*h,.69*w],[0,.225*h,0]);
  part(keel,'box',tool,[.16*w,.12*h,.51*w],[0,.08*h,.08*w]);

  const neck=joint('Neck',centre,0,0,.18*w),head=joint('Head',neck,0,0,.12*w);
  part(neck,'pin',steel,[.24*w,.18*w,.23*w],[0,0,.09*w],Math.PI/2);
  part(head,'round',frame,[.47*w,.46*h,.31*w],[0,0,0]);
  part(head,'box',tool,[.34*w,.085*h,.08*w],[0,.035*h,.129*w]);
  part(head,'tip',tool,[.14*w,.12*w,.17*h],[0,-.078*h,.16*w],Math.PI/2);
  const tail=joint('Tail',centre,0,0,-.265*w);
  part(tail,'round',frame,[.33*w,.36*h,.39*w],[0,0,-.115*w]);
  const rudder=joint('TailTip',tail,0,0,-.215*w);
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const fork=joint(side+'Rudder',rudder,s*.063*w);
    part(fork,'box',steel,[.125*w,.08*h,.255*w],[0,0,-.105*w]);
    part(fork,'box',tool,[.125*w,.08*h,.052*w],[0,0,-.245*w]);

    const arm=joint(side+'Fin',centre,s*.256*w,0,.08*w);
    const elbow=joint(side+'Elbow',arm,s*.29*w);
    const wrist=joint(side+'Wrist',elbow,s*.242*w);
    part(arm,'box',steel,[.31*w,.13*h,.36*w],[s*.145*w,0,-.04*w]);
    part(arm,'box',frame,[.31*w,.16*h,.079*w],[s*.145*w,0,.121*w]);
    part(elbow,'pin',frame,[.115*w,.19*h,.115*w],[0,0,0]);
    part(elbow,'box',shell,[.242*w,.12*h,.295*w],[s*.121*w,0,-.036*w]);
    part(wrist,'box',frame,[.195*w,.09*h,.18*w],[s*.09*w,0,-.009*w]);
    part(wrist,'box',tool,[.19*w,.1*h,.063*w],[s*.09*w,0,.056*w]);
  }
}

export function poseSwoop(j:Joints,f:EnemyAnimationFrame){
  const [,h]=ENEMY_ROSTER.swoop.size, phase=f.flight??0, recover=f.state==='recover';
  const hold=recover?1-ease(f.stateTime/RELEASE):1;
  const lock=f.state==='lock'||recover&&phase<1, dive=f.state==='dive'||recover&&phase>=1;
  const u=recover&&dive?phase-1:phase, pass=f.state==='pass', bank=f.state==='bank';
  const lift=bank?Math.sin(Math.PI*ease((u-.09)/.55)):0;
  const glide=bank?ease((u-.58)/.42):f.state==='hover'?1:lock?hold*(1-ease(u/.4)):0;
  const load=lock?hold*ease(u/.68)*(1-ease((u-.72)/.28)):0;
  const sweepBack=lock?TUCK*ease((u-.55)/.45):dive?lerp(TUCK,SKIM,ease((u-.65)/.35)):
    pass?SKIM:bank?SKIM*(1-ease(u/.25)):0;
  const fold=lerp(SKIM,sweepBack,hold);
  const plunge=dive?hold*Math.sin(Math.PI*u):0;
  const shock=pass?enemyElasticPulse(f.stateTime,.31):bank?enemyElasticPulse(f.stateTime,.51):0;
  const roll=hold*(f.blades??0), pitch=hold*(f.aimPitch??0);
  const beat=f.time*TAU*1.7;
  const stroke=flex.impulse[0]*(shock-load+.86*lift);
  const stretch=stroke+flex.idle[0]*glide*Math.sin(beat);
  const thrust=flex.impulse[0]*(plunge-.69*load);
  j.Centre.rotation.set(pitch,0,roll);
  j.Breast.scale.set(1-.44*(stretch+thrust),1+stretch-.46*thrust,1+thrust-.44*stretch);
  // A checkpoint can rewind the actor without rewinding the scene clock.
  // Only the finite, simulation-timed stroke moves either gameplay plane.
  j.Back.position.y=h*(1+.63*stroke);
  j.Keel.position.y=h*(-.25*stroke);
  j.Neck.scale.z=1+flex.impulse[1]*(plunge-load+shock);
  j.Neck.rotation.x=-.42*pitch+.2*load;
  j.Head.rotation.set(.27*glide-.26*pitch,0,-.7*roll);
  j.Tail.rotation.set(-.38*pitch+.23*lift,-.4*roll,0);
  j.TailTip.rotation.x=.26*load-.26*lift+.15*shock;
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const arm=j[side+'Fin'], elbow=j[side+'Elbow'], wrist=j[side+'Wrist'];
    const raise=.39*glide*Math.sin(beat)+.81*load+.36*lift-.09*shock;
    const trail=.22*glide*Math.sin(beat-.85)-.35*load-.14*lift;
    arm.rotation.set(-.24*pitch,s*(.14+.94*fold),s*(raise+.05)-.21*roll);
    elbow.rotation.set(.16*pitch,s*(.11+.41*fold),s*trail-.18*roll);
    wrist.rotation.set(.09*lift,s*(.12+.27*fold),s*(.17*glide*Math.sin(beat-1.5)-.31*load+.14*lift));
    arm.scale.x=1+flex.impulse[1]*(lift+.47*shock-.58*plunge);
    elbow.scale.x=1+flex.impulse[2]*(.44*lift-.63*load+.35*shock);
    j[side+'Rudder'].rotation.y=-s*(.41+.52*lift-.29*fold);
  }
}

export function fitSwoopBox(e:Enemy){
  const {Back,Keel}=e.visual.joints;
  e.box.min.y=e.group.position.y+Keel.position.y;
  e.box.max.y=e.group.position.y+Back.position.y;
}
