import { frame, hazard, light, metal, pad, shell, type Joint, type Joints, type Part } from './proxy';
import { enemyElasticPulse, flex } from './elasticity';
import type { EnemyAnimationFrame } from './types';

export const SHELL_BODY={width:2.14,height:2,length:3.36};
export const SPINE_RAIL={half:2.1,height:2.15,post:.65,bearing:.8,rim:1.8};
export const SPINE_TURN=.46;
const eyes=['LeftEye','RightEye'] as const;

/** The two posts and tube belong to the live Rail. A rotating bearing
 * isolates the lower shell from the long, level grind surface. The ends
 * of the cyan flange are sockets at the actual entry and exit points. */
export function buildGrindosaurus(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const {half,height,post,bearing,rim}=SPINE_RAIL;
  const back=joint('Back',j.Root,0,height);
  part(back,'pin',frame,[2*bearing,.21,2*bearing],[0,rim-height-.105,0]);
  part(back,'pin',hazard,[2*bearing+.01,.065,2*bearing+.01],[0,rim-height-.084,0]);
  part(back,'box',frame,[.17,.11,2*half-.16],[0,-.133,0]);
  part(back,'box',pad,[.217,.077,2*half-.08],[0,-.069,0]);
  for(const sign of [-1,1]){
    const end=joint(sign===1?'RailEnd':'RailStart',back,0,0,sign*half);
    part(end,'pin',frame,[.25,.09,.25],[0,0,-sign*.205],Math.PI/2);
    part(end,'pin',pad,[.235,.17,.235],[0,0,-sign*.082],Math.PI/2);
    part(back,'pin',metal,[.265,.19,.265],[0,rim-height+.05,sign*post]);
  }

  // A broad red belt below the bearing, visible from either approach.
  // The piston overlaps the lower shell at the bottom of its travel.
  const piston=joint('Suspension',back,0,rim-height-.17);
  part(piston,'pin',metal,[w*.58,.47,w*.58],[0,-.235,0]);
  const belt=joint('Carapace',j.Chest,0,-h*.05);
  const l=SHELL_BODY.length;
  part(belt,'pin',frame,[w*.98,h*.16,l*.94]);
  part(belt,'pin',hazard,[w,h*.085,l*.95]);
  part(belt,'round',shell,[w*.95,h*.36,l*.91],[0,h*.023,0]);
  for(const name of eyes){
    const sign=name==='LeftEye'?1:-1;
    const eye=joint(name,j.Head,sign*.204,.018,.339);
    part(eye,'round',light,[.219,.19,.14]);
    part(eye,'round',frame,[.092,.13,.05],[0,0,.059]);
    const brow=joint(sign===1?'LeftBrow':'RightBrow',j.Head,sign*.226,.13,.314);
    part(brow,'box',hazard,[.34,.083,.149]);
  }
  const jaw=joint('Jaw',j.Head,0,-.102,.16);
  part(jaw,'box',metal,[.64,.149,.32],[0,-.061,.058]);
}

/** Apply before the quadruped foot solve. Only the bearing cancels yaw.
 * The eyes lead an endpoint, the chassis leans into the turn and an
 * actual grind loads the suspension without displacing the rider. */
export function poseGrindosaurus(j:Joints,f:EnemyAnimationFrame){
  const lead=f.windup??0, load=f.railLoad??0;
  const pivot=f.state==='turn'?enemyElasticPulse(f.stateTime,SPINE_TURN):0;
  const brace=Math.abs(lead), pitch=f.aimPitch??0;
  const stroke=flex.impulse[0]*(.51*pivot-.42*brace+.65*load);
  j.Back.rotation.y=f.railYaw??0;
  j.Pelvis.position.y+=Math.min(0,stroke)*.7;
  j.Spine.scale.y+=stroke;
  j.Spine.scale.x-=.33*stroke;
  j.Spine.scale.z-=.33*stroke;
  j.Spine.rotation.y*=.38;
  j.Chest.rotation.x=-.62*j.Spine.rotation.x-.058*load;
  j.Chest.rotation.z=-.11*lead;
  j.Suspension.scale.y=1+(SHELL_BODY.height*.41-j.Pelvis.position.y)/.47-stroke;
  const breathe=flex.walk[0]*Math.sin(3.6*f.time);
  j.Carapace.scale.set(1-.26*stroke,1+stroke+breathe,1-.26*stroke);
  // Keep the eyes clear of the widening front lip at maximum compression.
  j.Neck.position.y=.067*SHELL_BODY.height+.05*brace-.035*load;
  j.Neck.position.z=.4*SHELL_BODY.length-.05*load;
  j.Neck.rotation.y=j.Neck.rotation.y*(1-.75*brace)+.54*lead;
  j.Neck.rotation.x+=pitch-.085*pivot;
  j.Head.rotation.z=-.14*lead;
  j.Head.rotation.x+=.13*load;
  j.Jaw.rotation.x=.13*(f.alert??0)-.19*Math.min(0,load);
  const glance=j.Neck.rotation.y;
  for(const name of eyes){
    const sign=name==='LeftEye'?1:-1;
    const eye=j[name], brow=sign===1?j.LeftBrow:j.RightBrow;
    eye.position.x=.204*sign+.061*glance;
    eye.position.y=.018-.047*pitch;
    eye.scale.y=1-.24*brace+.22*load;
    brow.rotation.z=sign*(.055+.22*(f.alert??0))+.16*lead;
    brow.position.y=.13-.029*brace+.035*load;
  }
}
