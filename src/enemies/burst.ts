import { ENEMY_ROSTER } from './catalog';
import { enemyElasticPulse, flex } from './elasticity';
import { LASER } from './laser';
import { ease } from './motion';
import { frame, shell, metal, pad, hazard, tool, light, type Joints, type Joint, type Part } from './proxy';
import { buildTurretBase, poseTurretBase } from './sentry';
import type { EnemyAnimationFrame } from './types';

const REST=.62, DRAW=.52, RELEASE=.735;
const {pivot,charge,lock}=LASER;
const leaves=Array.from({length:6},(_,i)=>'Leaf'+i);
const step=2*Math.PI/leaves.length;

/** The legacy burst key now drives a single lens. Six focusing leaves
 * close at lock and open together around the live aperture. */
export function buildBurst(j:Joints,part:Part,w:number,h:number,joint:Joint){
  const yaw=buildTurretBase(j,part,w,h,joint);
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
  part(barrel,'pin',frame,[.35*w,REST*w,.35*w],[0,0,REST*w*.5],Math.PI/2);
  for(const z of [.31,.38,.45]){
    part(barrel,'pin',tool,[.39*w,.035*w,.39*w],[0,0,z*w],Math.PI/2);
  }
  const muzzle=joint('Muzzle',barrel,0,0,REST*w);
  part(muzzle,'pin',metal,[.49*w,.12*w,.49*w],[0,0,-.101*w],Math.PI/2);
  part(muzzle,'pin',frame,[.435*w,.057*w,.435*w],[0,0,-.054*w],Math.PI/2);
  part(muzzle,'pin',hazard,[.344*w,.03*w,.344*w],[0,0,-.024*w],Math.PI/2);
  part(joint('Lens',muzzle),'pin',light,[.248*w,.028*w,.248*w],[0,0,-.014*w],Math.PI/2);
  const iris=joint('Iris',muzzle);
  for(let i=0;i<leaves.length;i++){
    const leaf=joint(leaves[i],iris,-Math.sin(i*step)*.25*w,Math.cos(i*step)*.25*w);
    leaf.rotation.z=i*step;
    part(leaf,'box',shell,[.17*w,.117*w,.225*w],[0,0,-.124*w]);
    part(leaf,'box',frame,[.137*w,.083*w,.04*w],[0,0,-.018*w]);
    part(leaf,'box',tool,[.10*w,.036*w,.045*w],[0,0,-.015*w]);
  }
}

export function poseBurst(j:Joints,f:EnemyAnimationFrame){
  poseTurretBase(j,f);
  const t=f.stateTime, fire=f.state==='fire', rest=f.state==='cooldown';
  const wind=fire||rest&&f.volley?charge:rest?f.blades??0:f.state==='charge'?t:0;
  const hold=rest?1-ease(t/.30):1;
  const draw=ease(wind/lock)*hold, open=ease((wind-charge+.19)/.19)*hold;
  const pulse=fire?enemyElasticPulse(t,.23):rest&&f.volley?enemyElasticPulse(t-.27,.23):0;
  const reach=REST+(DRAW-REST)*draw+(RELEASE-DRAW)*open+.074*pulse;
  const strain=flex.impulse[2]*(draw-open-pulse);
  j.Trunnion.rotation.x=-(f.aimPitch??0);
  j.Barrel.scale.set(1+.5*strain,1+.5*strain,reach/REST);
  // Keep the optical assembly circular during barrel compression.
  j.Muzzle.scale.setScalar(1).divide(j.Barrel.scale);
  j.Lens.scale.setScalar(.25+.32*draw+.43*open-.16*pulse);
  const brace=flex.impulse[0]*(draw*.7-pulse);
  j.LeftBrace.scale.z=j.RightBrace.scale.z=1+brace;
  j.LeftBrace.scale.x=j.RightBrace.scale.x=1-.44*brace;
  j.Iris.rotation.z=step*(.5-draw+.5*open);
  const radius=ENEMY_ROSTER.burst.size[0]*(.25-.117*draw+.151*open+.02*pulse);
  for(let i=0;i<leaves.length;i++){
    const leaf=j[leaves[i]];
    leaf.position.set(-Math.sin(i*step)*radius,Math.cos(i*step)*radius,0);
    leaf.scale.x=1-.32*(draw-open);
  }
}
