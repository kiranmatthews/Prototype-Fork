import { Box3, MathUtils, Vector3 } from 'three';
import type { Enemy, Level } from '../level';
import type { Rail } from '../rails';
import { CONST } from '../tuning';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, hazard, light, metal, pad, shell, tool, type Joint, type Joints, type Part } from './proxy';
import { enter } from './tactics';
import type { EnemyAnimationFrame } from './types';

type World=Pick<Level,'rails'|'enemyGrindRail'|'enemyTargetLive'|'enemyTargetBoard'|'enemyBoardVelocity'|
  'playerPos'|'walls'|'crates'|'projectilePathBlocked'|'isLaneGuide'>;
const {clamp}=MathUtils;
const LOCK=.5, RUN=.48, TRAVEL=3.4, WITHDRAW=.2, RETURN=.72, EPS=1e-6;
export { TRAVEL as RAIL_TRAVEL };
const TUBE=.09, ROLLER=.105, BUFFER=.16;
export const SEAT=.34;
const ends=['Front','Rear'] as const, sides=['Left','Right'] as const;
const from=new Vector3(),to=new Vector3(),point=new Vector3(),sweep=new Box3();

// The post binds by authored distance, independent of the player's catch
// radius and rail magnets. An ambiguous crossing stays unarmed. In particular
// a broken rope cannot hand the carriage to the line beside it.
export function bindCarriage(world:Pick<World,'rails'>,home:Vector3){
  let rail:Rail|undefined,best=Infinity;
  for(const candidate of world.rails){
    if(candidate.distanceLowerBound(home)>.4+EPS)continue;
    const d=candidate.closestDistance(home);
    if(d>.4+EPS)continue;
    if(d<best-EPS){best=d;rail=candidate;}
    else if(Math.abs(d-best)<EPS)rail=undefined;
  }
  if(!rail?.grindable||rail.totalLength<2*SEAT)return null;
  const {t}=rail.closest(home);
  if(!rail.closed&&(t<SEAT||t>rail.totalLength-SEAT))return null;
  return {rail,home:t,travel:0,stop:0,load:0,stroke:0};
}
type Trolley=NonNullable<ReturnType<typeof bindCarriage>>;
const trolleys=new WeakMap<Enemy['mind'],Trolley|null>();

// Sweep the whole carriage against posts and live crates, even if they
// miss the centre sight line. Also test the track through solid scenery.
function blocked(world:World,a:Vector3,b:Vector3){
  sweep.set(a,a).expandByPoint(b).expandByScalar(.85);
  sweep.min.y=Math.min(a.y,b.y)-.14;
  sweep.max.y=Math.max(a.y,b.y)+.96;
  // A side-view guide confines the rider to the line through the carriage.
  for(const wall of world.walls)if(wall.intersectsBox(sweep)&&!world.isLaneGuide(wall))return true;
  for(const c of world.crates)if(c.alive&&!c.pending&&c.box.intersectsBox(sweep))return true;
  return world.projectilePathBlocked(from.copy(a).setY(a.y+.34),to.copy(b).setY(b.y+.34));
}

function approach(e:Enemy,world:World,r:Trolley,wind:number){
  const {rail,home}=r,p=e.group.position,q=world.playerPos;
  const sample=rail.closest(point.copy(q).setY(q.y-CONST.railRideHeight));
  const v=world.enemyBoardVelocity,t=sample.tangent,xz=t.x*t.x+t.z*t.z;
  if(sample.distance>.38||xz<EPS)return;
  // The controller publishes horizontal displacement. Restore the speed
  // along the grade before budgeting the warning in seconds.
  const speed=(v.x*t.x+v.z*t.z)/xz,dir=-Math.sign(speed);
  let distance=(sample.t-home)*dir;
  if(rail.closed)distance=rail.wrapDistance(distance);
  if(Math.abs(speed)<2||distance>32||distance>2.9+Math.abs(speed)*(wind+.3)||
      distance<1.1+Math.abs(speed)*(wind+.1))return;
  if(world.projectilePathBlocked(from.copy(p).setY(p.y+.41),to.copy(q).setY(q.y+.27)))return;
  const room=rail.closed?TRAVEL:(dir>0?rail.totalLength-home:home)-SEAT;
  const length=Math.min(TRAVEL,room,distance-1.1);
  if(length<.5||rail.sharpCornerBetween(home,home+dir*length,.35))return;
  let a=p;
  for(let d=0;d<length;){
    d=Math.min(length,d+.4);
    const b=rail.pointAt(home+dir*d);
    if(blocked(world,a,b))return;
    a=b;
  }
  r.travel=dir*length;
  e.dir=dir;
  e.mind.spent=false;
  enter(e,'lock');
}

function withdraw(e:Enemy,r:Trolley){
  r.stop=e.mind.pathPhase;
  r.stroke=e.mind.blades;
  enter(e,'recover');
}

/** One committed stroke along the bound rail. Leaving it cancels the
 * buffer immediately, even on a transfer to a parallel line. */
export function stepRailRider(e:Enemy,world:World,dt:number){
  const m=e.mind,p=e.group.position;
  e.touchHurt=e.meleeKill=e.slamKill=e.spinRecoil=false;
  e.spinKill=e.stompKill=true;
  let r=trolleys.get(m);
  if(r===undefined)trolleys.set(m,r=bindCarriage(world,e.homePosition!));
  if(!r)return;
  const {rail,home}=r;
  const live=rail.grindable&&world.rails.includes(rail);
  const rider=live&&world.enemyTargetLive&&world.enemyTargetBoard&&world.enemyGrindRail===rail;
  const wind=Math.max(LOCK,e.windup??0);
  if(live)p.copy(rail.pointAt(home+m.pathPhase));
  if(dt>0&&!e.asleep){
    e.stateT+=dt;
    const t=e.stateT;
    if(e.state==='idle'){
      if(rider)approach(e,world,r,wind);
    }else if(e.state==='recover'){
      const duration=Math.max(RETURN,e.recovery??0);
      const u=ease((t-WITHDRAW)/duration),d=r.stop*(1-u);
      const next=rail.pointAt(home+d);
      // If a gate closes behind the carriage, wait on this side. Resume
      // from the same point on the return curve when the path reopens.
      if(!live||d!==m.pathPhase&&blocked(world,p,next))e.stateT-=dt;
      else {
        m.pathPhase=d;
        p.copy(next);
        if(u===1)enter(e,'idle');
      }
    }else{
      const q=world.playerPos,tip=rail.tangentAt(home+m.pathPhase);
      const ahead=e.dir*point.subVectors(q,p).dot(tip);
      const closing=e.dir*world.enemyBoardVelocity.dot(tip)<0;
      if(!rider||m.spent||!closing||ahead<=0||
          world.projectilePathBlocked(from.copy(p).setY(p.y+.41),to.copy(q).setY(q.y+.27))){
        withdraw(e,r);
      }else if(e.state==='lock'){
        if(t>=wind-EPS)enter(e,'rush');
      }else if(e.state==='rush'){
        const d=r.travel*ease(t/RUN),next=rail.pointAt(home+d);
        if(t>=RUN+.28||blocked(world,p,next))withdraw(e,r);
        else {m.pathPhase=d;p.copy(next);}
      }
    }
  }
  const tangent=rail.tangentAt(home+m.pathPhase);
  e.baseY=p.y;
  e.group.rotation.y=Math.atan2(tangent.x,tangent.z);
  m.pitch=-Math.asin(clamp(tangent.y,-1,1));
  const t=e.stateT,rush=e.state==='rush',back=e.state==='recover'?1-ease(t/WITHDRAW):0;
  m.locked=e.state==='lock'||rush;
  m.warning=e.state==='lock'?ease(t/wind):rush?1-ease(t/.14):r.load*back;
  m.blades=rush?e.dir*ease(t/.12):r.stroke*back;
  if(m.locked){
    // observe() clears the warning each step. Retain the previous pose
    // for a smooth release if a rail transfer cuts a windup short.
    r.load=m.warning;
    m.origin.copy(rail.pointAt(home)).y+=.1;
    m.target.copy(rail.pointAt(home+r.travel)).y+=.1;
  }
}

/** The drive rollers nip the sides of the tube. The upper assembly
 * stays upright, with a matching sprung buffer at either end so the
 * carriage never has to turn across the rail. */
export function buildRailRider(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const cart=joint('Carriage',j.Root);
  part(cart,'box',frame,[.58,.10,.6],[0,.174,0]);
  part(cart,'box',metal,[.54,.055,.57],[0,.244,0]);
  const spring=joint('Spring',j.Root,0,.2);
  part(spring,'pin',frame,[.41,.31,.41],[0,.155,0]);
  for(let i=0;i<3;i++)part(spring,'pin',tool,[.46,.039,.46],[0,.087+.073*i,0]);
  const cabin=joint('Cabin',j.Root,0,.59);
  part(cabin,'round',shell,[.83*w,.42,.64*w]);
  part(cabin,'pin',frame,[.79*w,.20,.63*w]);
  const crown=joint('Crown',j.Root,0,h);
  part(crown,'pin',frame,[w,.108,.86*w],[0,-.105,0]);
  part(crown,'pin',pad,[.95*w,.056,.82*w],[0,-.028,0]);
  part(crown,'pin',light,[.43*w,.012,.39*w],[0,-.007,0]);
  for(const side of sides){
    const s=side==='Left'?1:-1;
    const fin=joint(side+'Fin',cabin,s*.355);
    part(fin,'pin',metal,[.165,.28,.165]);
    part(fin,'pin',tool,[.182,.152,.182]);
    part(fin,'box',light,[.112,.042,.186]);
    for(const end of ends){
      const z=end==='Front'?.19:-.19;
      const wheel=joint(side+end+'Roller',cart,s*(TUBE+ROLLER),0,z);
      part(wheel,'pin',frame,[2*ROLLER,.188,2*ROLLER]);
      part(wheel,'pin',metal,[.11,.29,.11]);
      part(wheel,'pin',tool,[.235,.028,.235],[0,-.093,0]);
      part(wheel,'box',light,[.214,.096,.027]);
    }
  }
  for(const end of ends){
    const s=end==='Front'?1:-1;
    const eye=joint(end+'Eye',cabin,0,0,.307*s);
    part(eye,'pin',frame,[.263,.064,.263],[0,0,0],Math.PI/2);
    part(eye,'pin',tool,[.218,.04,.218],[0,0,.039*s],Math.PI/2);
    part(eye,'round',light,[.16,.16,.058],[0,0,.061*s]);
    part(eye,'round',frame,[.07,.095,.03],[0,0,.087*s]);
    const ram=joint(end+'Piston',cart,0,.307);
    part(ram,'pin',metal,[.16,.36,.16],[0,0,.18*s],Math.PI/2);
    const stop=joint(end+'Buffer',cart,0,.307,.364*s);
    part(stop,'round',hazard,[2*BUFFER,2*BUFFER,2*BUFFER]);
    part(stop,'pin',tool,[.306,.086,.306],[0,0,.053*s],Math.PI/2);
    part(stop,'pin',light,[.143,.046,.143],[0,0,.127*s],Math.PI/2);
    for(const side of sides){
      const dir=side==='Left'?1:-1;
      const wing=joint(end+side+'Wing',stop,dir*.105);
      part(wing,'box',frame,[.32,.196,.088],[dir*.15,0,0]);
      part(wing,'box',tool,[.284,.148,.094],[dir*.152,0,0]);
      for(let i=0;i<2;i++){
        const band=joint(end+side+'Band'+i,wing,dir*(.095+.12*i));
        band.rotation.z=-dir*.47;
        part(band,'box',frame,[.062,.166,.1]);
      }
      part(wing,'pin',hazard,[.081,.206,.081],[dir*.30,0,0]);
    }
  }
}

export function poseRailRider(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime,load=f.warning??0,stroke=f.blades??0,pitch=f.aimPitch??0;
  const impulse=f.state==='rush'?-enemyElasticPulse(t,.36):f.state==='recover'?enemyElasticPulse(t,.4):0;
  const idle=Math.sin(f.time*3.7)*(1-load)*(1-Math.abs(stroke));
  const flexion=flex.idle[0]*idle+flex.impulse[0]*(.9*impulse-load);
  j.Carriage.rotation.x=pitch;
  j.Cabin.scale.set(1-.4*flexion,1+flexion,1-.4*flexion);
  j.Cabin.position.y=.59+.46*flexion;
  j.Spring.scale.y=1+1.8*flexion;
  j.Crown.position.y=.86+.66*flexion;
  for(const side of sides){
    const s=side==='Left'?1:-1;
    j[side+'Fin'].rotation.z=-s*(.11+.65*load+.22*impulse);
    const a=-s*(f.flight??0)/ROLLER,step=Math.PI/6;
    for(const end of ends){
      const wheel=j[side+end+'Roller'];
      wheel.rotation.y=a;
      // The twelve-sided tread keeps contact between successive vertices.
      wheel.position.x=s*(TUBE+ROLLER*Math.cos(a-Math.round(a/step)*step));
    }
  }
  for(const end of ends){
    const s=end==='Front'?1:-1,drive=Math.max(0,s*stroke);
    const reach=.364-.061*load+.268*drive+.022*impulse;
    j[end+'Piston'].scale.z=reach/.36;
    j[end+'Buffer'].position.z=s*reach;
    j[end+'Eye'].position.x=.081*idle;
    j[end+'Eye'].scale.y=1+flex.impulse[1]*impulse-.37*load;
    for(const side of sides){
      const dir=side==='Left'?1:-1;
      j[end+side+'Wing'].rotation.y=s*dir*(.89+.23*load-.89*drive);
    }
  }
}

export function fitRailRiderBoxes(e:Enemy){
  const m=e.mind,j=e.visual.joints;
  e.box.max.y=e.group.position.y+j.Crown.position.y;
  m.targetBox.max.y=e.box.max.y+.065;
  m.contactBox.max.y=e.box.max.y-.09;
  m.sweeping=e.alive&&!e.asleep&&!m.spent&&e.state==='rush'&&Math.abs(m.blades)>.1;
  if(!m.sweeping){e.attackBox?.makeEmpty();return;}
  (e.dir>0?j.FrontBuffer:j.RearBuffer).getWorldPosition(point);
  const box=e.attackBox??=new Box3();
  box.set(point,point).expandByScalar(BUFFER);
  m.targetBox.union(box);
}

export function railRiderHits(e:Enemy,player:Box3,origin?:Vector3,
    world?:Pick<World,'projectilePathBlocked'>&Partial<Pick<World,'enemyGrindRail'|'enemyTargetBoard'|'enemyTargetLive'>>){
  const rail=trolleys.get(e.mind)?.rail;
  if(!rail?.grindable||!e.alive||e.asleep||!e.mind.sweeping||e.mind.spent||!e.attackBox?.intersectsBox(player))return false;
  if(world?.enemyTargetLive===false||world?.enemyTargetBoard===false||
      world?.enemyGrindRail!==undefined&&world.enemyGrindRail!==rail)return false;
  e.attackBox.getCenter(point);
  if(player.distanceToPoint(point)>BUFFER||world?.projectilePathBlocked(point,player.getCenter(to).setY(point.y)))return false;
  origin?.copy(point);
  return true;
}
