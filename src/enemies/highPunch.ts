import { Box3, Matrix4, Vector3, type Bone, type Group } from 'three';
import type { Enemy, Level } from '../level';
import { TUNING } from '../tuning';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter, faceYaw, PlayerApproach, sees, withinPost } from './tactics';
import type { EnemyAnimationFrame } from './types';

export const MELEE_WINDOW = { start:.055, end:.26 } as const;
export function isMeleeLive(state:string,time:number):boolean {
  return (state==='strike'||state==='swipe') && time>=MELEE_WINDOW.start && time<=MELEE_WINDOW.end;
}

export const STRIKER={
  sight:10, notice:.2, memory:.7, wind:.6, strike:.35, rest:.84,
  reach:1.75, commit:1.92, halfWidth:.55, glove:.26, flank:3.2,
} as const;
const {size:[w,h]}=ENEMY_ROSTER.striker;
const EPS=1e-6,CELL=.28;
const wind=(time?:number)=>Math.max(STRIKER.wind,time??0);
const extension=(e:Enemy)=>wind(e.windup)+2*MELEE_WINDOW.start;
const rest=(time?:number)=>Math.max(.58,time??STRIKER.rest);
const distance=(p:Vector3,q:Vector3)=>Math.hypot(p.x-q.x,p.z-q.z);
const leash=(e:Enemy)=>(e.x1-e.x0)/2;
// At board cruise the player covers another 2.7 m during notice and
// wind-up. Keep the extra look-ahead capped so a charged pass can escape.
function sight(e:Enemy,player:Vector3,r:Patrol){
  const p=e.group.position,v=r.motion;
  const closing=((p.x-player.x)*v.x+(p.z-player.z)*v.z)/Math.max(EPS,distance(p,player));
  return STRIKER.sight+Math.max(0,Math.min(12,closing)-9)*.95;
}
type World=Pick<Level,'enemyTime'|'playerPos'|'enemyTargetLive'|'enemyTargetBoard'|'enemyTargetGrounded'|'enemyBoardVelocity'|'enemies'|'walls'|'crates'|'projectilePathBlocked'|'nearbyFloorY'>;

/** Checkpoint resets replace the mind, including its place in the pack
 * and the trail of supported steps from its last patrol. */
class Patrol {
  readonly next=new Vector3();
  readonly motion=new Vector3();
  readonly lastSeen=new Vector3();
  readonly trail:Vector3[]=[];
  pace=0;
  queuedAt=0;
  closest=Infinity;
  stuck=0;
  side=1;
  constructor(p:Vector3){this.next.copy(p);}
  // Mean velocity to full extension. A start from rest can cover several
  // metres more than the last observed walking pace during the wind-up.
  // Only anticipate run-up while a grounded target is gaining speed.
  watch(e:Enemy,world:World,dt:number){
    const t=extension(e);
    this.motion.copy(approach.read(e,world)).multiplyScalar(approach.leadTime(t)/t);
    if(world.enemyTargetBoard||!e.mind.velocityWeight){this.pace=0;return;}
    const speed=this.motion.divideScalar(e.mind.velocityWeight).length();
    if(world.enemyTargetGrounded&&this.pace>0&&speed<TUNING.walkSpeed&&TUNING.walkRampTime>0){
      const acceleration=TUNING.walkSpeed/TUNING.walkRampTime;
      if(speed-this.pace>acceleration*.25*dt){
        const ramp=Math.min(t,(TUNING.walkSpeed-speed)/acceleration);
        this.motion.setLength(speed+acceleration*ramp*(1-.5*ramp/t));
      }
    }
    this.pace=speed;
  }
  leave(p:Vector3){
    // Cut loops as a player circles the pack. Keep the turn around a
    // crate or a lip so the way back never cuts straight through it.
    const i=this.trail.findIndex(q=>q.distanceToSquared(p)<.18**2);
    if(i>=0)this.trail.length=i;
    this.trail.push(p.clone());
  }
}
const approach=new PlayerApproach();
const patrols=new WeakMap<Enemy['mind'],Patrol>();
const hull=new Box3(),goal=new Vector3(),dir=new Vector3(),trial=new Vector3(),centre=new Vector3();
function obstacle(world:World,p:Vector3,next:Vector3){
  hull.min.set(Math.min(p.x,next.x)-w/2,Math.min(p.y,next.y)+.025,Math.min(p.z,next.z)-w/2);
  hull.max.set(Math.max(p.x,next.x)+w/2,Math.max(p.y,next.y)+h,Math.max(p.z,next.z)+w/2);
  for(const b of world.walls){
    if(!b.intersectsBox(hull))continue;
    // A single-plane side-scroller confines the player to a 1.06 m
    // channel. If already inside that margin, allow the stance to travel
    // parallel to the boundary. Never step closer or cut through a corner.
    const clear=(k:'x'|'z')=>
      p[k]+w/2>b.min[k]&&p[k]+.48<=b.min[k]&&next[k]<=p[k]+EPS||
      p[k]-w/2<b.max[k]&&p[k]-.48>=b.max[k]&&next[k]>=p[k]-EPS;
    if(!clear('x')&&!clear('z'))return b;
  }
  for(const c of world.crates)if(c.alive&&!c.pending&&c.box.intersectsBox(hull))return c.box;
}
function supported(e:Enemy,world:World,p:Vector3,next:Vector3){
  if(e.aloft)return true;
  const y=world.nearbyFloorY(next.x,next.z,p.y);
  if(y===null||Math.abs(y-p.y)>.16)return false;
  next.y=y;
  // A centre ray can still leave a boot over the edge. The running
  // stride looks farther ahead than the planted toes at the post.
  const home=e.state==='return'&&distance(next,e.homePosition!)<EPS;
  const ahead=home?.31:.52,across=home?.39:.35;
  for(let i=-1;i<=1;i++){
    const x=next.x+ahead*dir.x+across*i*dir.z,z=next.z+ahead*dir.z-across*i*dir.x;
    const at=world.nearbyFloorY(x,z,y);
    if(at===null||Math.abs(at-y)>.32)return false;
  }
  return true;
}
// Check the whole step, allowing an already crowded pair to separate.
function closesOn(p:Vector3,next:Vector3,q:Vector3,space:number){
  const dx=next.x-p.x,dz=next.z-p.z,x=q.x-p.x,z=q.z-p.z;
  const t=Math.min(1,(x*dx+z*dz)/Math.max(EPS*EPS,dx*dx+dz*dz));
  return t>0&&Math.hypot(x-t*dx,z-t*dz)<space;
}
function crowd(e:Enemy,world:World,p:Vector3,next:Vector3){
  for(const a of world.enemies){
    if(a===e||a.kind!=='striker'||!a.alive)continue;
    const q=a.group.position;
    if(Math.abs(q.y-next.y)>=h)continue;
    // Two raised guards need more room than two hip boxes.
    if(closesOn(p,next,q,1.9))return q;
    if(a.mind.locked&&closesOn(p,next,a.mind.target,1.35))return a.mind.target;
  }
}
function plan(e:Enemy,world:World,r:Patrol){
  const p=e.group.position,d=Math.min(CELL,distance(p,goal));
  const bearing=Math.atan2(goal.x-p.x,goal.z-p.z);
  const straight=e.state==='patrol'||e.mind.lost>0;
  for(let i=0;i<(straight?1:5);i++){
    const side=!i?0:i<=2?r.side:-r.side;
    const yaw=bearing+side*(i%2?1.04:1.68);
    dir.set(Math.sin(yaw),0,Math.cos(yaw));
    trial.copy(p).addScaledVector(dir,d);
    if(distance(trial,e.homePosition!)>leash(e)+EPS)continue;
    const block=obstacle(world,p,trial)?.getCenter(centre)??crowd(e,world,p,trial);
    if(block){
      if(!i)r.side=Math.sign((block.z-p.z)*dir.x-(block.x-p.x)*dir.z)||r.side;
      continue;
    }
    if(!supported(e,world,p,trial)){
      if(!i)return false;
      continue;
    }
    r.next.copy(trial);
    if(e.state==='chase'||e.state==='flank')r.leave(p);
    return true;
  }
  return false;
}

function travel(e:Enemy,world:World,r:Patrol,dt:number,pace:number){
  const p=e.group.position,m=e.mind;
  if(!e.speed||distance(p,goal)<EPS){
    r.stuck=0;
    m.velocity.setScalar(0);
    r.next.copy(p);
    return;
  }
  const blocked=distance(p,r.next)<EPS&&!plan(e,world,r)||obstacle(world,p,r.next)||crowd(e,world,p,r.next);
  // Shuffling behind another fighter in a narrow lane is not progress.
  // Give a teammate a turn before abandoning a blocked route altogether.
  const d=distance(p,goal);
  if(!blocked&&(e.state!=='chase'||m.playerVelocity.lengthSq()>.25||d<r.closest-.01)){
    r.closest=d;
    r.stuck=0;
  }else{
    r.stuck+=dt;
    if(e.state==='chase'&&r.stuck>.3)r.queuedAt=world.enemyTime+STRIKER.notice;
  }
  if(blocked){
    r.next.copy(p);
    m.velocity.setScalar(0);
    return;
  }
  const speed=Math.min(e.speed*pace,m.velocity.length()+e.speed*6*dt);
  m.velocity.subVectors(r.next,p).setY(0).setLength(speed);
  p.lerp(r.next,Math.min(1,speed*dt/distance(p,r.next)));
  e.baseY=p.y;
}

// The board's actual pace can exceed cruise. Never turn after a fast
// pass and punch backwards at a target already leaving the encounter.
function intercept(e:Enemy,world:World){
  const p=e.group.position,player=world.playerPos;
  trial.copy(player).addScaledVector(patrols.get(e.mind)!.motion,extension(e));
  return (trial.x-p.x)*(player.x-p.x)+(trial.z-p.z)*(player.z-p.z)>0;
}

function hasPunchRoom(e:Enemy,player:Vector3,separation:number){
  return separation>.75&&Math.abs(e.group.position.y-player.y)<1;
}

/** A committed punch owns the opening through the first part of recovery.
 * Then the closest pursuer advances. Credit time holding a flank to rotate
 * the lead, and yield it as soon as cover or a ledge stalls the chase. */
function leader(world:World){
  let best:Enemy|undefined,score=Infinity,nearest:Enemy|undefined,closest=Infinity;
  for(const a of world.enemies){
    if(!a.alive||a.asleep||a.kind!=='striker')continue;
    if(a.state==='brace'||a.state==='strike'||a.state==='recover'&&a.stateT<.38)return a;
    if(a.state!=='chase'&&a.state!=='flank'&&a.state!=='notice'||a.mind.lost)continue;
    const r=patrols.get(a.mind)!;
    const d=distance(a.group.position,world.playerPos);
    // Keep the formation while nobody can reach. A nearer fighter the
    // player will pass before release still yields to a viable attack.
    const range=d-(a.state==='chase'?1:0);
    if(range<closest){closest=range;nearest=a;}
    if(r.queuedAt>world.enemyTime||!intercept(a,world))continue;
    // A passed fighter cannot catch a rider pulling away faster than
    // its own run. Yield to a teammate still ahead of that rider.
    if(distance(a.group.position,trial)>Math.max(d,STRIKER.commit)+a.speed*extension(a)+EPS)continue;
    // A short post may leave no room to back up. Check the farthest
    // possible stance before giving it the turn, then allow for an
    // approaching player who will enter reach during the warning.
    const home=a.speed?a.homePosition!:a.group.position;
    const radius=a.speed?leash(a):0,fromHome=distance(home,world.playerPos);
    if(!hasPunchRoom(a,world.playerPos,fromHome+radius))continue;
    const limit=radius+STRIKER.commit;
    if(fromHome>limit&&distance(home,trial)>limit)continue;
    // Use the common simulation clock. Counting wait ticks per actor can
    // make two equally distant flankers both defer to the other forever.
    const cost=range+r.queuedAt*1.4;
    if(cost<score){score=cost;best=a;}
  }
  return best??nearest;
}

/** Hold an arc around the player. Separate tangentially, leaving both
 * the leader's punch and the player's side-step clear. */
function flank(e:Enemy,world:World,front:Enemy){
  // Once a bearing locks, the flankers spread around that fixed mark
  // instead of pursuing the rider into a successful sidestep.
  const player=front.mind.locked?front.mind.target:world.playerPos;
  const p=e.group.position,yaw=Math.atan2(player.x-p.x,player.z-p.z);
  let offset=0;
  for(const a of world.enemies){
    if(a===e||a.kind!=='striker'||!a.alive||a.asleep||a.state==='patrol'||a.state==='return')continue;
    const q=a.group.position;
    const delta=yaw-Math.atan2(player.x-q.x,player.z-q.z);
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
    const side=Math.sign(angle)||(world.enemies.indexOf(e)<world.enemies.indexOf(a)?1:-1);
    offset+=side*Math.max(0,1.1-Math.abs(angle));
    if(a===front&&front.mind.locked)offset-=side*Math.max(0,1.1+Math.abs(angle)-Math.PI);
  }
  const at=yaw+Math.max(-.6,Math.min(.6,offset));
  goal.set(-Math.sin(at),0,-Math.cos(at)).multiplyScalar(STRIKER.flank).add(player);
  withinPost(e,goal);
}

function update(e:Enemy,world:World,r:Patrol,dt:number){
  const p=e.group.position,m=e.mind,player=world.playerPos,home=e.homePosition!;
  r.watch(e,world,dt);
  e.stateT+=dt;
  if(e.state==='patrol'){
    // A small island limits the boots, not the eyes. Authored wake and
    // opaque cover still take precedence over radial detection.
    const view=sight(e,player,r);
    if(!m.cooldown&&distance(home,player)<=Math.max(view,leash(e)+STRIKER.commit)&&sees(e,world,view)){
      r.next.copy(p);
      r.trail.length=r.stuck=0;
      r.queuedAt=world.enemyTime;
      r.leave(p);
      r.lastSeen.copy(player);
      m.target.copy(player);
      m.velocity.setScalar(0);
      enter(e,'notice');
      return;
    }
    goal.copy(home);
    goal[e.axis??'x']+=e.dir*Math.min(2,leash(e));
    faceYaw(e,e.axis==='z'?(e.dir>0?0:Math.PI):e.dir*Math.PI/2,dt,10);
    travel(e,world,r,dt,.33);
    if(distance(p,goal)<EPS||r.stuck>.15){e.dir*=-1;r.stuck=0;r.next.copy(p);}
    return;
  }
  if(e.state==='return'){
    // A teammate may occupy a footprint or the reversed stride may face
    // off a lip. Skip the blocked point and validate every step afresh.
    while(r.trail.length){
      const q=r.trail[r.trail.length-1];
      if(r.stuck<=.15&&distance(p,q)>EPS&&!crowd(e,world,p,q))break;
      r.stuck=0;
      r.trail.pop();
    }
    goal.copy(r.trail[r.trail.length-1]??home);
    if(!r.trail.length&&distance(p,home)<EPS){
      p.copy(home);e.baseY=p.y;r.next.copy(p);
      m.velocity.setScalar(0);
      m.cooldown=.55;
      enter(e,'patrol');
      return;
    }
    faceYaw(e,Math.atan2(goal.x-p.x,goal.z-p.z),dt,10);
    travel(e,world,r,dt,.75);
    return;
  }
  // The locked fist and the last sighting are different points. Keep
  // counting time behind cover while the committed punch plays out.
  const view=sight(e,player,r);
  const visible=distance(home,player)<=Math.max(view+1,leash(e)+2)&&sees(e,world,Math.max(STRIKER.sight+2,view));
  if(visible){r.lastSeen.copy(player);m.lost=0;}
  else m.lost+=dt;
  if(e.state==='brace'||e.state==='strike'||e.state==='recover'){
    if(!world.enemyTargetLive)m.spent=true;
    if(e.state==='brace'&&e.stateT>=wind(e.windup)-EPS)return enter(e,'strike');
    if(e.state==='strike'&&e.stateT>=STRIKER.strike-EPS)return enter(e,'recover');
    if(e.state!=='recover'||e.stateT<rest(e.recovery)-EPS)return;
    enter(e,'flank');
    r.queuedAt=world.enemyTime;
  }
  if(!world.enemyTargetLive||m.lost>=STRIKER.memory-EPS||e.state==='chase'&&r.stuck>1||r.trail.length>160){
    m.lost=0;r.stuck=0;
    m.target.copy(home);r.next.copy(p);
    enter(e,'return');
    return;
  }
  m.target.copy(r.lastSeen);
  const d=distance(p,m.target);
  const yaw=d>.01?Math.atan2(m.target.x-p.x,m.target.z-p.z):e.group.rotation.y;
  if(e.state==='notice'&&e.stateT<STRIKER.notice-EPS){
    faceYaw(e,yaw,dt,11);
    return;
  }
  const front=leader(world);
  const covering=visible&&front&&front!==e?front:undefined;
  const state=covering?'flank':'chase';
  if(e.state!==state){enter(e,state);r.stuck=0;r.closest=Infinity;r.next.copy(p);}
  if(covering){
    faceYaw(e,yaw,dt,10);
    flank(e,world,covering);
    travel(e,world,r,dt,.82);
    return;
  }
  // An oncoming runner can cover six metres during the warning. Predict
  // only a line entering fist range, never steer once the glove goes up.
  goal.copy(m.target);
  let ready=false;
  if(visible&&intercept(e,world)){
    goal.copy(trial);
    ready=distance(p,trial)<=STRIKER.commit;
  }
  const aim=distance(p,goal)>.01?Math.atan2(goal.x-p.x,goal.z-p.z):yaw;
  faceYaw(e,aim,dt,11);
  if(ready&&visible&&hasPunchRoom(e,player,d)&&Math.cos(aim-e.group.rotation.y)>1-EPS){
    m.origin.copy(p);
    m.target.set(Math.sin(aim),0,Math.cos(aim)).multiplyScalar(STRIKER.reach).add(p);
    m.velocity.setScalar(0);m.spent=false;
    r.stuck=0;r.next.copy(p);
    enter(e,'brace');
    return;
  }
  if(d<1.1)goal.set(-Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(1.45).add(m.target);
  else if(ready)goal.copy(p);
  // Hold at the boundary facing the approach. A hold is a valid stance,
  // distinct from a chase obstructed by a crate or missing floor.
  withinPost(e,goal);
  travel(e,world,r,dt,1);
}

export function stepStriker(e:Enemy,world:World,dt:number){
  const m=e.mind;
  let r=patrols.get(m);
  if(!r){
    patrols.set(m,r=new Patrol(e.group.position));
    e.group.rotation.y=e.axis==='z'?0:Math.PI/2;
  }
  if(dt>0)update(e,world,r,dt);
  e.touchHurt=false;
  m.locked=!m.spent&&(e.state==='brace'||e.state==='strike'&&e.stateT<=MELEE_WINDOW.end);
  m.warning=e.state==='notice'?.42*Math.sin(Math.PI*e.stateT/STRIKER.notice)**2:m.spent?0:
    e.state==='brace'?ease(e.stateT/wind(e.windup)):e.state==='strike'?1-ease(e.stateT/MELEE_WINDOW.end):0;
}

export function fitStrikerBox(e:Enemy){
  e.box.max.y=e.visual.joints.Head.getWorldPosition(centre).y+.115*h;
}

const tip=new Vector3(),size=new Vector3().setScalar(2*STRIKER.glove);
export function fitStrikerBoxes(e:Enemy){
  const m=e.mind;
  m.sweeping=!m.spent&&isMeleeLive(e.state,e.stateT)&&e.visual.getAttackPosition(tip);
  if(m.sweeping)(e.attackBox??=new Box3()).setFromCenterAndSize(tip,size);
}

export function strikerHits(e:Enemy,player:Box3,origin?:Vector3,world?:Pick<Level,'projectilePathBlocked'>){
  if(!e.mind.sweeping||!e.attackBox?.intersectsBox(player))return false;
  e.attackBox.getCenter(tip);
  if(player.distanceToPoint(tip)>STRIKER.glove)return false;
  if(world?.projectilePathBlocked(tip,player.getCenter(centre).setY(tip.y)))return false;
  origin?.copy(tip);
  return true;
}

type Side = 'Left'|'Right';

/** Sample the simulation's brace, strike and recovery clocks. The raised glove
 * is the actual attack socket, even while the body coils underneath it. */
export function createHighPunch(group:Group,j:Readonly<Record<string,Bone>>) {
  const toChest=new Matrix4(), wrist=new Vector3(), elbow=new Vector3();
  const {Pelvis,Spine,Chest,Neck}=j;
  let lift=0, drive=0, release=0, swing=0;
  let last='',from=0,guard=0;

  function pose(f:EnemyAnimationFrame) {
    const t=f.stateTime, strike=f.state==='strike', recover=f.state==='recover';
    // The lead brings the coloured glove forward. A flanker holds up
    // the other hand. Blend from the actual guard on a change of roles.
    if(f.state==='patrol')guard=from=0;
    if(f.state!==last){from=guard;last=f.state;}
    const stance=f.state==='chase'?1:f.state==='flank'?-1:0;
    guard=from+(stance-from)*ease(t/.2);
    const settle=recover?t/Math.min(rest(f.recovery),.62):0;
    const load=f.state==='brace'?ease(t/wind(f.windup)):strike||recover?1-ease(settle):0;
    const notice=f.state==='notice'?Math.sin(Math.PI*t/STRIKER.notice)**2:0;
    lift=recover?load:load*(2-load);

    // Cock the elbow first. Uncoil into a short arc, then draw the glove
    // back at shoulder height before letting the arms drop in recovery.
    const {start,end}=MELEE_WINDOW;
    swing=f.state==='brace'?1-ease(t/.09):1;
    drive=strike?ease(t/(2*start))*(1-ease((t-end+.09)/.15)):0;
    release=strike?ease((t-end)/.08):recover?1:0;
    const rebound=enemyElasticPulse(settle,1);
    const pitch=(-.15+.26*release)*load+.32*drive-.15*notice;
    const twist=-.39*load*(1-release)+.84*drive;
    const stretch=flex.impulse[0]*(-.58*load+.96*drive+.52*rebound+.48*notice);
    Pelvis.position.y+=-.13*load+.10*drive+.055*rebound+.03*notice;
    Spine.scale.y+=stretch;
    Spine.scale.x-=.45*stretch;
    Spine.scale.z-=.45*stretch;
    Spine.rotation.x+=pitch;
    // Absorb the spine's compression before solving the arms. A round
    // glove keeps exactly the same radius through the whole attack.
    Chest.scale.set(1,1,1).divide(Spine.scale);
    Chest.rotation.y+=twist;
    Neck.rotation.x-=pitch;
    Neck.rotation.y=Neck.rotation.y*(1-lift)-twist;
    if(!lift)return;

    Chest.updateWorldMatrix(true,false);
    toChest.copy(Chest.matrixWorld).invert().multiply(group.matrixWorld);
    elbow.set(-1,-1+(1.12-.65*release)*lift,-.35-.28*lift);
  }

  function arm(side:Side,target:Vector3):number {
    // Keep the glove above the stepping knee throughout the walk. Retain
    // a little opposing arm swing until the planted wind-up takes over.
    const right=side==='Right',raised=Math.max(0,right?guard:-guard);
    target.x+=right?-.14:.11;
    target.y+=(right?.76:.66)+.32*raised;
    target.z=(right?.40:.36)+.16*target.z*swing+.08*raised;
    if(!lift)return 0;
    if(right){
      const arc=4*drive*(1-drive);
      wrist.set(-.56+.62*drive+.07*release,1.64-.14*drive+.08*arc-.31*release,.37+1.12*drive+.10*release);
    }else{
      // The other glove tucks as the punching shoulder passes it.
      wrist.set(.5+.09*drive,1.29-.13*drive,.47-.31*drive);
    }
    // The wrist is kept upright by the two-link solve in chest space.
    // Undo the full posed transform and the glove's own bind offset.
    wrist.applyMatrix4(toChest).sub(j[side+'Hand'].position);
    target.lerp(wrist,lift);
    return lift;
  }

  return {pose,arm,pole:(side:Side)=>side==='Right'&&lift?elbow:undefined};
}
