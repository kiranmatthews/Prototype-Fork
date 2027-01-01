import { type Solve } from './proxy';
import { MathUtils, Quaternion, Vector3, type Bone, type Group } from 'three';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import type { EnemyAnimationFrame, RigKind } from './types';

type Leg={hip:Bone;knee:Bone;ankle:Bone;toe:Bone;phase:number};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const {clamp}=MathUtils;
const EPS=1e-6;
const up=new Vector3(0,1,0);

// A footprint stores the root transform at the middle of stance. On a
// quadruped both diagonally opposite feet share it. Rotating the hip offset
// by the recorded yaw keeps the whole boot still, right out to the toe.
class Footprint {
  readonly at=new Vector3();
  readonly grade=new Vector3();
  yaw=0;
  lift=0;
  set(p:Vector3,yaw:number,grade:Vector3){
    this.at.copy(p);
    this.grade.copy(grade);
    this.yaw=yaw;
    this.lift=0;
  }
}

export function createStride(kind:RigKind,group:Group,j:Readonly<Record<string,Bone>>,
    legs:readonly Leg[],planted:Record<string,boolean>,solve:Solve,w:number,h:number,
    hipY:number,ankleY:number,length:number){
  const p=group.position, previous=new Vector3(), travel=new Vector3(), target=new Vector3();
  const grade=new Vector3(), normal=new Vector3(), tilt=new Quaternion();
  const prints=[new Footprint(),new Footprint()];
  // The guard shuffles sideways. Plant wide and a little behind the hips
  // so the closing foot clears its partner and the knees stay behind the plates.
  const feet=legs.map(leg=>{
    const hip=leg.hip.position;
    return {...leg,print:prints[leg.phase?1:0],pole:leg.hip.name.startsWith('Hind')?-1:1,
      offset:kind==='guard'?new Vector3(Math.sign(hip.x)*w*.35,0,hip.z-.12):hip};
  });
  const radius=Math.max(...feet.map(({offset})=>Math.hypot(offset.x,offset.z)));
  // Reserve knee bend for the stance-side sway and a change of heading.
  const span=kind==='guard'?length:length*1.62, maxPivot=.72;
  const pose={wave:0,sway:0,motion:0,drop:0,turn:0};
  let began=false, yaw=0, stance=0, phase=0, turn=0, glance=0, stop=1;

  function reset(){
    began=false;
    stance=phase=turn=glance=pose.wave=pose.sway=pose.motion=pose.drop=pose.turn=0;
    grade.setScalar(0);
    stop=1;
    for(const {ankle} of feet)planted[ankle.name]=true;
  }

  function distance(print:Footprint,ahead=0){
    // The outside hip traverses an arc even on a turn in place. Use the
    // chord to bound the farthest foot at the end of the next sample.
    const x=print.at.x-p.x-ahead*travel.x,z=print.at.z-p.z-ahead*travel.z;
    return Math.hypot(x,z)+radius*2*Math.abs(Math.sin((print.yaw-yaw-ahead*turn)/2));
  }

  function sample(dt:number,f:EnemyAnimationFrame){
    if(kind==='bounder'&&f.state!=='patrol')return pose;
    const start=!began||previous.distanceToSquared(p)>4*length*length;
    if(start){
      reset();
      began=true;
      previous.copy(p);
      yaw=group.rotation.y;
    }
    if(dt<=0&&!start)return pose;
    turn=wrap(group.rotation.y-yaw);
    yaw=group.rotation.y;
    travel.subVectors(p,previous);
    previous.copy(p);
    const run=Math.hypot(travel.x,travel.z);
    // A single face can be much steeper than the ground under both boots.
    // Limit banking to a 1:5 slope to keep the downhill knee in reach.
    // Steeper climbs retain the grade measured along the actual stride.
    const n=f.groundNormal;
    if(n&&Math.abs(n.y)>EPS&&Math.abs(travel.y)<=.2*run){
      grade.set(-n.x/n.y,0,-n.z/n.y).clampLength(0,.2);
    }else if(run>EPS){
      if(Math.abs(travel.y)>.65*run)travel.y=0;
      grade.set(travel.x,0,travel.z).multiplyScalar(travel.y/(run*run));
    }
    // The short Walker already crouches below a fixed crown. The other
    // walkers lower the hips before the carrier, punch and pad solves.
    pose.drop=kind==='grunt'?0:Math.min(.095*h,radius*grade.length());
    if(start)for(const print of prints)print.set(p,yaw,grade);
    if(dt<=0)return pose;
    const path=Math.max(run+radius*Math.abs(turn),span*Math.abs(turn)/maxPivot);
    const moving=path>EPS;
    stop=moving?0:stop+dt;
    glance+=clamp(.024*turn/dt-glance,-4*dt,4*dt);
    pose.turn=glance;
    // Plan for a half-step of travel ahead of centre at touchdown. Short
    // shuffles during a pivot use the outside foot's speed, not the centre.
    const ticks=moving?clamp(Math.round(span/path),2,.26/dt):.12/dt;
    const pace=Math.min(1,path/(dt*1.2),ticks*dt/.115);
    pose.motion+=clamp(pace-pose.motion,-dt/.18,dt/.1);
    const lead=moving?Math.min(ticks/2,span*.5/path):0;
    if(!phase&&!moving&&distance(prints[1-stance])<EPS&&distance(prints[stance])>=EPS)stance=1-stance;
    const foot=prints[1-stance];
    if(phase||moving||distance(foot)>=EPS){
      const prev=phase;
      phase=Math.min(1,phase+1/ticks);
      // Finish the transfer early if the newly observed path would put
      // the supporting foot out of reach. Never rewrite that footprint.
      const support=prints[stance];
      if(phase>1-EPS||moving&&prev&&(distance(support,1)>length*.91||Math.abs(wrap(support.yaw-yaw-turn))>maxPivot))phase=1;
      const remaining=(1-phase)*ticks+lead;
      target.copy(p).addScaledVector(travel,remaining);
      // Replan the unspent part of the swing after a reversal. Restrict a
      // last-tick correction to the distance the boot can cover in the air.
      const arc=clamp(2.15*path+.4*length,.88*length,1.66*length);
      const weight=Math.min((ease(phase)-ease(prev))/(1-ease(prev)),arc/Math.max(EPS,distance(foot,remaining)));
      foot.at.lerp(target,weight);
      foot.grade.lerp(grade,weight);
      foot.yaw+=wrap(yaw+turn*remaining-foot.yaw)*weight;
      foot.lift=phase===1?0:Math.sin(Math.PI*phase)*clamp(ticks*dt/.1,.48,1);
      if(phase===1){stance=1-stance;phase=0;}
    }
    const side=stance===0?1:-1;
    pose.wave=-side*Math.cos(Math.PI*phase);
    pose.sway=side*Math.sin(Math.PI*phase)*pose.motion;
    // The carrier's skid is forced by the shove, not its walking speed.
    if(kind==='carrier'&&f.state==='reel')pose.sway*=.45;
    return pose;
  }

  function plant(f:EnemyAnimationFrame){
    if(kind==='bounder'&&f.state!=='patrol')return;
    const pelvis=j.Pelvis.position;
    if(kind==='grunt'){
      // Keep the cap level. The shoulders swing in opposition to the feet,
      // while the gaze leads a corner before the chest catches up.
      const settle=enemyElasticPulse(stop,.29);
      // Blend out step compression as the stop takes the weight. Adding
      // both at full strength would pull the head away from the crown.
      const step=(pose.motion-Math.abs(pose.sway))*(1+Math.min(0,settle));
      const stretch=flex.walk[0]*(.5*pose.motion-1.35*step)+flex.impulse[0]*.34*settle;
      j.Spine.scale.set(1-.45*stretch,1+stretch,1-.45*stretch);
      j.Chest.rotation.y=-.17*pose.wave*pose.motion;
      j.Neck.rotation.y+=glance-j.Chest.rotation.y;
      j.Head.rotation.x+=.09*step+.12*settle;
      pelvis.x=pose.sway*w*.041;
      pelvis.y=hipY+h*(-.021-.032*step+.006*Math.sin(3.6*f.time)+.019*settle);
    }
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const {hip,knee,ankle,toe,print,pole,offset} of feet){
      const dx=print.at.x-p.x,dz=print.at.z-p.z;
      let angle=wrap(print.yaw-yaw),lift=print.lift;
      const cos=Math.cos(angle),sin=Math.sin(angle),{x,z}=offset;
      target.set(c*dx-s*dz+cos*x+sin*z,ankleY+print.at.y-p.y,s*dx+c*dz-sin*x+cos*z);
      // Keep the sole tangent to the footprint's plane. Resolve the uphill
      // offset in the recorded boot frame so a later pivot cannot twist it.
      const bank=print.grade.lengthSq()>EPS*EPS;
      if(bank){
        const cx=Math.cos(print.yaw),sx=Math.sin(print.yaw);
        const across=cx*print.grade.x-sx*print.grade.z,along=sx*print.grade.x+cx*print.grade.z;
        normal.set(-across,1,-along);
        target.y+=x*across+z*along+ankleY*(normal.length()-1);
        tilt.setFromUnitVectors(up,normal.normalize());
      }
      target.sub(pelvis);
      // A sudden reverse or a knockback can arrive faster than the last
      // prediction. Break contact and lift the boot, never stretch a link.
      const reach=length*1.97;
      if(!lift&&target.distanceToSquared(hip.position)>reach*reach){
        lift=.45;
        target.x+=(x-target.x)*.36;
        target.z+=(z-target.z)*.36;
        angle*=.64;
      }
      target.y+=h*.10*lift;
      if(lift)target.sub(hip.position).clampLength(0,reach).add(hip.position);
      solve(hip,knee,ankle,target,length,pole);
      ankle.rotateY(angle);
      if(bank)ankle.quaternion.multiply(tilt);
      toe.rotation.x=(.32-.5*phase)*lift;
      planted[ankle.name]=!lift;
    }
  }
  return {reset,sample,plant};
}
