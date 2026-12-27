import { frame, pad, hazard, tool, type Part, type Joint } from './proxy';
import { Box3, Vector3, type Bone } from 'three';
import type { Enemy, Level } from '../level';
import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { enter, faceYaw, sees } from './tactics';
import type { EnemyAnimationFrame } from './types';

const TRACK = .25, WIND = .8, MISS = .65, STAGGER = 1.25;
const TURN = Math.PI / TRACK, EPS = 1e-6, STEP = 1/6;
type World = Pick<Level,'playerPos'|'nearbyFloorY'|'projectilePathBlocked'|'walls'|'crates'>;
const distance = (a:Vector3,b:Vector3) => Math.hypot(a.x-b.x,a.z-b.z);
const sweep = new Box3(), next = new Vector3(), from = new Vector3(), to = new Vector3();
const direction = new Vector3(), end = new Vector3();
const probes = [-1,0,1] as const;

/** A drop is a miss, never a wall hit. The swept box catches even a thin
 * post between the shoulders, while each side needs its own footing. */
function obstruction(world:World,dir:Vector3,p:Vector3,step:number) {
  const [w,h] = ENEMY_ROSTER.ram.size, half = w/2;
  const extent = half * (Math.abs(dir.x)+Math.abs(dir.z));
  next.copy(p).addScaledVector(dir,step);
  const floor = world.nearbyFloorY(next.x,next.z,p.y);
  sweep.min.set(Math.min(p.x,next.x)-extent,Math.min(p.y,floor??p.y)+.02,Math.min(p.z,next.z)-extent);
  sweep.max.set(Math.max(p.x,next.x)+extent,Math.max(p.y,floor??p.y)+h,Math.max(p.z,next.z)+extent);
  for(const wall of world.walls) if(sweep.intersectsBox(wall)) return 'stagger';
  for(const crate of world.crates) {
    if(crate.alive && !crate.pending && sweep.intersectsBox(crate.box)) return 'stagger';
  }
  if(floor===null || Math.abs(floor-p.y)>.4) return 'recover';
  next.y = floor;
  for(const side of probes) {
    const x = next.x + half*(dir.x+side*dir.z), z = next.z + half*(dir.z-side*dir.x);
    const lip = world.nearbyFloorY(x,z,floor);
    if(lip===null || Math.abs(lip-floor)>.4) return 'recover';
    // Raised mesh faces may not appear in walls. The projectile query
    // already pads terrain by .28 m at the far end of each ray.
    from.set(p.x+side*half*dir.z,p.y+.6,p.z-side*half*dir.x);
    to.set(x-.28*dir.x,lip+.6,z-.28*dir.z);
    if(world.projectilePathBlocked(from,to)) return 'stagger';
  }
}

/** Preview in metre strides, refining a stop at rush speed. Recheck every
 * simulation step on the way out and back, including newly arrived cover. */
function trace(e:Enemy,world:World,dir:Vector3,travel:number,out:Vector3,stride=STEP) {
  out.copy(e.group.position);
  while(travel>EPS) {
    const step=Math.min(travel,stride), hit=obstruction(world,dir,out,step);
    if(hit) {
      if(step<=STEP) return hit;
      stride=STEP;
    } else {
      out.copy(next);
      travel-=step;
    }
  }
}

function approaching(e:Enemy,world:World,range:number) {
  const p=e.group.position, player=world.playerPos, v=e.mind.playerVelocity;
  const d=distance(p,player);
  // A runner covers 7.2 m while we load. Only extend the trigger for an
  // approach projected to enter the post's radius.
  return d>1.05 && (d<=range+.8 ||
    Math.hypot(player.x-p.x+WIND*v.x,player.z-p.z+WIND*v.z)<=range) &&
    sees(e,world,range+10,2.4,.7);
}

function aim(e:Enemy,player:Vector3,dt:number) {
  const p=e.group.position;
  faceYaw(e,Math.atan2(player.x-p.x,player.z-p.z),dt,TURN);
}

export function stepRam(e:Enemy,world:World,dt:number):void {
  const m=e.mind, p=e.group.position, player=world.playerPos, home=e.homePosition!;
  const range=(e.x1-e.x0)/2;
  e.stateT+=dt;
  if(e.state==='watch') {
    if(dt && !m.cooldown && range>0 && e.speed>0 && approaching(e,world,range)) {
      aim(e,player,dt);
      enter(e,'brace');
    }
  } else if(e.state==='brace' && dt) {
    if(!m.locked) {
      if(!sees(e,world,range+10,2.4,.7) || distance(p,player)<=1.05) {
        m.cooldown=.35;
        enter(e,'watch');
      } else {
        aim(e,player,dt);
        if(e.stateT>=TRACK-EPS) {
          // Commit the visible bearing, even if the player doubled back too
          // quickly to follow. A removed obstacle cannot lengthen this run.
          const yaw=e.group.rotation.y;
          m.velocity.set(Math.sin(yaw),0,Math.cos(yaw));
          trace(e,world,m.velocity,range,m.target,1);
          m.locked=true;
        }
      }
    }
    if(e.stateT>=WIND-EPS) enter(e,'rush');
  } else if(e.state==='stagger' || e.state==='recover') {
    if(e.stateT>=(e.state==='stagger'?STAGGER:MISS)-EPS) enter(e,'return');
  } else if(e.state==='return' && dt) {
    const d=distance(p,home);
    if(d<=EPS) {
      m.cooldown=.65;
      enter(e,'watch');
    } else {
      direction.subVectors(home,p).setY(0).normalize();
      // Back off a quarter metre before pivoting, so the corners of the
      // folding plates clear the wall or the lip at the end of the run.
      const reverse=e.stateT<=.15+EPS;
      if(!reverse) faceYaw(e,Math.atan2(direction.x,direction.z),dt,6);
      const yaw=e.group.rotation.y;
      if(reverse || Math.sin(yaw)*direction.x+Math.cos(yaw)*direction.z>.999) {
        trace(e,world,direction,Math.min(d,(reverse?1.7:3.2)*dt),end);
        p.copy(end);
        e.baseY=p.y;
      }
    }
  }
  if(e.state==='rush' && dt) {
    const remaining=distance(p,m.target);
    // Keep the last moving tick dangerous. On the next tick test the stop
    // again, so removed cover cannot award a phantom impact stagger.
    const atEnd=remaining<=EPS;
    const hit=atEnd && distance(p,home)>=range-EPS ? undefined :
      trace(e,world,m.velocity,atEnd?STEP:Math.min(e.speed*dt,remaining),end);
    if(atEnd || hit) {
      enter(e,hit??'recover');
      m.velocity.setScalar(0);
      m.locked=false;
    } else {
      p.copy(end);
      e.baseY=p.y;
    }
  }
  m.warning=e.state==='brace'?ease(e.stateT/WIND):0;
  m.radius=m.locked?distance(p,m.target):0;
  e.touchHurt=e.state==='rush';
  e.spinKill=e.stompKill=e.meleeKill=e.slamKill=!e.touchHurt;
}


/** A flat exposed deck, two closing shoulder plates and a sliding bumper.
 * Mount these on the chassis so the tread and chest can move independently. */
export function buildRam(j:Record<string,Bone>,part:Part,w:number,h:number,joint:Joint) {
  const back=joint('Back',j.Root,0,h,0);
  part(back,'box',frame,[.78*w,.19*h,.7*w],[0,-.14*h,0]);
  part(back,'box',pad,[.76*w,.06*h,.68*w],[0,-.03*h,0]);
  const bumper=joint('Bumper',j.Root,0,.46*h,.41*w);
  part(bumper,'box',frame,[.9*w,.34*h,.13*w],[0,0,0]);
  part(bumper,'box',tool,[.92*w,.075*h,.14*w],[0,-.075*h,0]);
  for(const side of [-1,1]) {
    const plate=joint(side===1?'LeftGuard':'RightGuard',j.Root,side*.44*w,.9*h,0);
    part(plate,'box',frame,[.11*w,.44*w,.8*w],[0,-.22*w,0]);
    part(plate,'box',hazard,[.115*w,.44*w,.095*w],[0,-.22*w,.38*w]);
    part(plate,'box',hazard,[.032*w,.36*w,.58*w],[-side*.055*w,-.22*w,0]);
  }
}

export function poseRam(j:Readonly<Record<string,Bone>>,f:EnemyAnimationFrame) {
  const t=f.stateTime, rush=f.state==='rush', stagger=f.state==='stagger';
  const release=stagger || f.state==='recover';
  const load=f.state==='brace'?(f.warning??ease(t/WIND)):0;
  const fold=f.state==='brace'?ease((t-TRACK)/(WIND-TRACK)):0;
  const plant=f.state==='brace'?ease((t-TRACK)/.14)*(1-ease((t-WIND+.17)/.17)):0;
  const shut=rush?1:release?1-ease(t/.12):.79*fold;
  const recoil=release?enemyElasticPulse(t,stagger?.58:.32):0;
  const splay=stagger?ease(t/.17)*(1-ease((t-STAGGER+.24)/.24)):0;
  const [w,h]=ENEMY_ROSTER.ram.size;
  const stretch=flex.impulse[0]*(recoil+.5*Number(rush));
  j.Chest.scale.set(1-.4*stretch,1+stretch,1-.4*stretch);
  j.Chest.rotation.x+=.34*load+.2*Number(rush)-.22*recoil;
  if(f.locked || release) j.Neck.rotation.y=0;
  j.Head.rotation.x+=.38*splay;
  // Leave the landing pad on the gameplay plane for every open frame.
  j.Back.position.y=rush?.76*h:h;
  j.Bumper.position.y=h*(.46-.11*plant+.19*shut-.15*splay+.07*recoil);
  j.Bumper.position.z=.41*w+.022*shut+.055*recoil;
  const angle=shut*Math.PI/2-.34*splay+.1*recoil;
  j.LeftGuard.position.y=j.RightGuard.position.y=h*(.9-.1*plant-.08*splay);
  j.LeftGuard.rotation.z=-angle;
  j.RightGuard.rotation.z=angle;
}
