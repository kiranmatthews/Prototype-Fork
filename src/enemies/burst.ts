import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Joint, type Part } from './proxy';
import { DIRECT } from './sentry';
import type { EnemyAnimationFrame } from './types';

const REST=.62, DRAW=.49, RELEASE=.755;
const STEP=2*Math.PI/3, SINK=4/60, SLOTS=['Round1','Round2','Round3'] as const;
const {lock,charge,slot,kick,pivot}=DIRECT;

/** Three plungers around one bore. Bright crowns physically disappear
 * inside their dark sleeves. The stomp pad stays level as the drum aims. */
export function buildBurst(j:Joints,part:Part,w:number,h:number,joint:Joint){
  part(j.Root,'pin',frame,[w,.15*h,w],[0,.075*h,0]);
  const yaw=joint('Turntable',j.Root,0,.2*h);
  part(yaw,'pin',metal,[.83*w,.12*h,.83*w]);
  part(yaw,'pin',frame,[.73*w,.15*h,.73*w],[0,.11*h,0]);
  const cap=joint('Pad',yaw,0,.8*h,-.12*w);
  part(cap,'pin',frame,[.92*w,.088*h,.65*w],[0,-.094*h,0]);
  part(cap,'pin',pad,[.84*w,.055*h,.61*w],[0,-.0275*h,0]);
  for(const sign of [-1,1]){
    const side=joint(sign>0?'LeftBrace':'RightBrace',yaw,.352*sign*w,.37*h,-.065*w);
    part(side,'box',shell,[.22*w,.65*h,.46*w]);
    part(side,'box',frame,[.25*w,.29*h,.31*w],[0,.042*h,.04*w]);
    part(side,'box',metal,[.27*w,.13*h,.14*w],[0,.042*h,.04*w]);
  }
  const mount=joint('Trunnion',yaw,0,(pivot-.2)*h);
  part(mount,'round',frame,[.69*w,.58*h,.68*w]);
  part(mount,'pin',metal,[.48*w,.32*w,.48*w],[0,0,.18*w],Math.PI/2);
  const barrel=joint('Barrel',mount);
  part(barrel,'pin',frame,[.256*w,(REST-.07)*w,.256*w],[0,0,(REST-.07)*w*.5],Math.PI/2);
  const muzzle=joint('Muzzle',barrel,0,0,REST*w);
  part(muzzle,'pin',shell,[.316*w,.1*w,.316*w],[0,0,-.076*w],Math.PI/2);
  part(muzzle,'pin',frame,[.274*w,.04*w,.274*w],[0,0,-.032*w],Math.PI/2);
  part(muzzle,'pin',hazard,[.218*w,.028*w,.218*w],[0,0,-.02*w],Math.PI/2);
  part(joint('Flash',muzzle),'pin',light,[.2*w,.02*w,.2*w],[0,0,-.01*w],Math.PI/2);
  const drum=joint('Drum',muzzle,0,0,-.24*w);
  part(drum,'pin',metal,[.58*w,.2*w,.58*w],[0,0,-.045*w],Math.PI/2);
  for(let i=0;i<3;i++){
    const angle=i*STEP;
    const sleeve=joint('Chamber'+(i+1),drum,-Math.sin(angle)*.28*w,Math.cos(angle)*.28*w);
    part(sleeve,'pin',shell,[.238*w,.245*w,.238*w],[0,0,-.013*w],Math.PI/2);
    part(sleeve,'pin',frame,[.219*w,.068*w,.219*w],[0,0,.105*w],Math.PI/2);
    const round=joint(SLOTS[i],sleeve,0,0,.15*w);
    part(round,'pin',tool,[.193*w,.11*w,.193*w],[0,0,0],Math.PI/2);
    part(round,'pin',light,[.107*w,.024*w,.107*w],[0,0,.057*w],Math.PI/2);
  }
}

export function poseBurst(j:Joints,f:EnemyAnimationFrame){
  const t=f.stateTime, fire=f.state==='fire', rest=f.state==='cooldown';
  const reload=rest&&!!f.volley;
  const wind=fire||reload?charge:rest?f.blades??0:f.state==='charge'?t:0;
  const hold=rest?1-ease(t/.28):1;
  const draw=ease(wind/lock)*hold, launch=ease((wind-charge+.15)/.15)*hold;
  const pulse=fire?enemyElasticPulse(t,kick):0;
  const reach=REST+(DRAW-REST)*draw+(RELEASE-DRAW)*launch+.117*pulse;
  const strain=flex.impulse[2]*(draw-launch-pulse);
  j.Trunnion.rotation.x=-(f.aimPitch??0);
  j.Barrel.scale.set(1+.5*strain,1+.5*strain,reach/REST);
  // Protect the circular drum and the local +Z release axis from squash.
  j.Muzzle.scale.setScalar(1).divide(j.Barrel.scale);
  j.Flash.scale.setScalar(.16+.31*draw+(fire?.53*(1-ease(t/.085)):0));
  const brace=flex.impulse[0]*(draw*.7-pulse);
  j.LeftBrace.scale.z=j.RightBrace.scale.z=1+brace;
  j.LeftBrace.scale.x=j.RightBrace.scale.x=1-.44*brace;

  // A covered slot still indexes the drum. The clock only resets for a
  // real shot, so a missed slot can start at one or two full intervals.
  const attempt=f.flight||f.volley||1;
  const age=fire?Math.max(0,t-Math.floor((t+1e-6)/slot)*slot):0;
  const turn=attempt<3?ease((age-3/60)/(slot-4/60)):0;
  const index=fire?attempt-1+turn:reload?2+ease(t/slot):0;
  j.Drum.rotation.z=(1-draw)*Math.PI/3-index*STEP;
  const [w]=ENEMY_ROSTER.burst.size;
  for(let i=0;i<3;i++){
    const round=j[SLOTS[i]], seat=t-.27-.18*i;
    const empty=fire?ease(((attempt-1-i)*slot+age)/SINK):reload?1-ease(seat/.16):0;
    const bounce=reload?enemyElasticPulse(seat-.16,.14):0;
    round.position.z=w*(.15+.013*draw-.119*empty-.014*bounce);
    const stretch=flex.impulse[1]*(draw-empty+bounce);
    round.scale.set(1-.45*stretch,1-.45*stretch,1+stretch);
  }
}
