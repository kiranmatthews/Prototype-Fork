import { CARRIED_KINDS, type CustomComponent, type EnemyKind } from '../level';
import { GUN } from './ranges';
import { ENEMY_ROSTER } from './catalog';
import { enemyQuarter, isDirectionalEnemy } from './direction';
import type { RigKind } from './types';

// New placements only. The older open-floor defaults also apply to levels
// with omitted fields, so changing those would edit existing courses.
// See docs/ENEMY_SCALE_AND_REACH.md for measured moving campaign lanes.
const lanes:Partial<Record<EnemyKind,[number,number]>>={
  grunt:[2,1.8], spiker:[1.4,1.85], turtle:[1.8,1.8], carrier:[2.5,1.8],
  airlane:[2.25,2.3], striker:[2.5,2], sideswipe:[3.5,10.5],
};
export function corridorLane(kind:EnemyKind){
  const role=ENEMY_ROSTER[kind];
  const [range,speed]=lanes[kind]??[role.range,role.speed];
  return {range,speed};
}

// Review a single behaviour, never serialise level names, positions,
// uncommitted geometry or unrelated fields into the link.
const testFields={
  range:[0,100_000],speed:[0,100_000],windup:[.25,5],recovery:[.25,8],
  wake:[Number.MIN_VALUE,100_000],phase:[0,60],cycle:[Number.MIN_VALUE,100_000],coverage:[.1,1],
} as const;

export function reviewPath(c:CustomComponent,mode:'range'|'scale'){
  const kind=c.t==='grindosaurus'?c.t:c.foe??'grunt';
  const q=new URLSearchParams({kind,view:mode});
  if(kind==='airlane'&&c.aloft)q.set('aloft','1');
  if(mode==='range'){
    q.set('setup','editor');
    for(const key of Object.keys(testFields) as (keyof typeof testFields)[]){
      const v=c[key];
      if(v!==undefined)q.set(key,String(v));
    }
    if(kind==='sentry'||kind==='burst'){
      if(c.omni)q.set('omni','1');
      if(c.fireRange!==undefined)q.set('fireRange',String(c.fireRange));
    }
    if(kind==='carrier'&&c.carry)q.set('carry',c.carry);
    // Run straight toward the actor. Keep a non-directional patrol's
    // longitudinal versus transverse axis and leave an upright target.
    if(kind==='orbit'||kind==='grindosaurus')q.set('yaw',String((c.yaw??0)%360));
    else if(enemyQuarter(c.yaw)%2)q.set('along','1');
  }
  return import.meta.env.BASE_URL+'tools/enemies/motion-review.html?'+q;
}

/** A flat approach faces the working side of a directed weapon. Keep
 * the patrol axis, normalize a rotated board cut to travel down −Z. */
export function laneHeading(k:RigKind,along=false){
  if(k==='sideswipe')return 180;
  if(isDirectionalEnemy(k)&&k!=='orbit')return 0;
  return along?90:0;
}

export function editorSettings(k:RigKind,q:URLSearchParams):CustomComponent|undefined {
  if(q.get('setup')!=='editor'||q.get('kind')!==k)return;
  const c:CustomComponent={t:k==='grindosaurus'?k:'enemy',p:[0,0,0],yaw:laneHeading(k,q.has('along'))};
  if(k!=='grindosaurus')c.foe=k;
  if(k==='airlane'&&q.get('aloft')==='1')c.aloft=true;
  if((k==='orbit'||k==='grindosaurus')&&q.has('yaw')){
    const angle=Number(q.get('yaw'));
    if(!Number.isFinite(angle))return;
    c.yaw=angle%360;
  }
  for(const key of Object.keys(testFields) as (keyof typeof testFields)[]){
    if(!q.has(key))continue;
    const v=Number(q.get(key)),[min,max]=testFields[key];
    if(!Number.isFinite(v)||v<min||v>max)return;
    c[key]=v;
  }
  if(k==='sentry'||k==='burst'){
    if(q.get('omni')==='1')c.omni=true;
    if(q.has('fireRange')){
      const limit=Number(q.get('fireRange'));
      if(!Number.isFinite(limit)||limit<GUN.min||limit>GUN.max)return;
      c.fireRange=limit;
    }
  }
  if(k==='carrier'&&q.has('carry')){
    const carry=CARRIED_KINDS.find(v=>v===q.get('carry'));
    if(carry)c.carry=carry;
  }
  return c;
}
