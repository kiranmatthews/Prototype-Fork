import { BufferGeometry, Color, Float32BufferAttribute, LineBasicMaterial, LineSegments, Vector3 } from 'three';
import type { CustomComponent, Level } from '../level';
import { enemyFacing, enemyQuarter } from './direction';
import { leapLimit } from './pounce';
import { ENEMY_ROSTER } from './catalog';
import { fireReach, GUN, SHOT_CONE_COS } from './ranges';
import { MORTAR } from './mortar';
import { STRIKER } from './highPunch';
import { reach, SHOVE_HAND } from './tactics';
import { CABLE_REACH } from './cable';
import { GUARD_SIGHT } from './guard';
import { bindCarriage, RAIL_TRAVEL, SEAT } from './railRider';
import { BARRIER_SLIDE, BARRIER_SIGHT, BARRIER_WIDTH } from './roadblock';
import { perchLimit, SKY_SIGHT, SKY_BOARD_SIGHT } from './antiAir';
import { DIVE_MIN } from './swoop';
import { SHOULDER_MIN_SPEED, SHOULDER_SIGHT } from './sideswipe';
import { JET_REACH, JET_ARC } from './jet';
import { DISC_SIGHT } from './disc';
import { SEEKER_SIGHT, SEEKER_NEAR } from './seeker';
import { NEST_SIGHT, NEST_NEAR } from './nest';
import { fleeBudget, RUNNER_SIGHT } from './runner';
import { CUT_SIGHT, CUT_MARGIN } from './intercept';
import { PULSE } from './pulse';
import { FUSE } from './fuse';
import { SPINNER } from './spinner';
import { FIN } from './skimmer';
import { DROPPER } from './dropper';
import { DUELIST } from './duelist';
import type { RigKind } from './types';

export const metres=(m:number)=>+m.toFixed(2)+' m';

// Travel, weapon reach and the start of an animation are different
// measurements. Never present patrol travel as a perception radius.
function movementLimit(kind:RigKind,range:number,speed:number){
  if(speed<=0)return 0;
  if(kind==='runner')return Math.min(range,fleeBudget(speed));
  if(kind==='roadblock')return Math.min(range,BARRIER_SLIDE);
  if(kind==='antiAir')return perchLimit(range);
  if(kind==='sideswipe'&&speed<SHOULDER_MIN_SPEED)return 0;
  if(kind==='swoop'&&range<DIVE_MIN)return 0;
  if(kind==='pounce')return leapLimit(range,speed);
  return range;
}

export function reachText(kind:RigKind,config?:CustomComponent){
  if(kind==='grindosaurus')return 'Travel ±'+metres(movementLimit(kind,config?(config.range??4):2.35,config?.speed??1.5));
  const role=ENEMY_ROSTER[kind];
  const speed=config?.speed??role.speed;
  const range=movementLimit(kind,config?.range??role.range,speed);
  switch(kind){
    case 'sentry':case 'burst':return 'Pivot '+GUN.inner+'–'+fireReach(kind,config?.fireRange)+' m'+(config?.omni?' · 360°':'');
    case 'striker':return 'Chase '+metres(range)+' · sight '+metres(STRIKER.sight)+' on foot · glove '+metres(STRIKER.reach);
    case 'shover':return 'Brace within '+metres(reach.shover.sight)+' · palms '+metres(SHOVE_HAND.reach);
    case 'guard':return 'Sight '+metres(GUARD_SIGHT)+' · block ±'+metres(range);
    case 'cable':return 'Wire '+metres(CABLE_REACH);
    case 'disc':return 'Aim '+DISC_SIGHT.min+'–'+DISC_SIGHT.max+' m';
    case 'seeker':return 'Aim '+SEEKER_NEAR+'–'+SEEKER_SIGHT+' m';
    case 'nest':return 'Launch '+NEST_NEAR+'–'+metres(NEST_SIGHT);
    case 'pounce':return range?'Jump up to '+metres(range):'No jump at this range or speed';
    case 'swoop':return range?'Dive radius '+metres(range):'Hover only';
    case 'jet':return 'Jet '+metres(JET_REACH);
    case 'railRider':return 'On the same rail · travel '+metres(RAIL_TRAVEL);
    case 'roadblock':return 'Track up to '+metres(BARRIER_SIGHT)+' · shift ±'+metres(range)+' on board';
    case 'sideswipe':return range?'Pace up to '+metres(SHOULDER_SIGHT)+' · on board':'No cut at this range or speed';
    case 'runner':return 'Flee within '+metres(RUNNER_SIGHT)+' · travel ±'+metres(range);
    case 'intercept':return 'Front '+metres(CUT_SIGHT)+' · cut ±'+metres(range);
    case 'antiAir':return range?'Rise '+metres(SKY_SIGHT)+' on foot · up to '+metres(SKY_BOARD_SIGHT)+' on board · fly ±'+metres(range):'Perch only';
    case 'mortar':return 'Aim '+MORTAR.min+'–'+MORTAR.max+' m · blast '+metres(MORTAR.radius);
    case 'spinner':return 'Extended radius '+metres(SPINNER.radius);
    case 'pulse':return 'Sense '+metres(PULSE.sense)+' · full disk '+metres(PULSE.radius);
    case 'fuse':return 'Trigger '+metres(FUSE.trigger)+' · blast '+metres(FUSE.radius);
    case 'duelist':return 'After a spin · glove '+metres(DUELIST.reach+DUELIST.radius);
    case 'dropper':return 'Trigger radius '+metres(DROPPER.trigger);
    case 'skimmer':return 2*range>FIN.minimumPath?'Aim '+FIN.min+'–'+FIN.max+' m · rush up to '+metres(Math.min(2*range,FIN.reach)):'No rush at this range or speed';
    default:return (role.movement==='lane'?'Travel ±':'Radius ')+metres(range)+' · '+speed+' m/s';
  }
}

// These are horizontal design limits at the authored post. A live actor
// can move, look ahead, lose line of sight, or stop at the edge of support.
// Use separate line styles so coincident radii (e.g. a patrol) remain legible.
const inks={travel:0x54eeff,notice:0xffce69,attack:0xff826e,wake:0xcdabff};
type Ink=keyof typeof inks;
const half=Math.PI/2,full=Math.PI;

/** Preview and selection use the same limits as the role and editor fields.
 * Everything is one disposable draw call. No hit target or runtime helper. */
export function enemyGuide(c:CustomComponent,floor=c.p[1],world?:Pick<Level,'rails'>):LineSegments|undefined {
  if(c.t!=='enemy'&&c.t!=='grindosaurus')return;
  const spine=c.t==='grindosaurus';
  const kind=c.foe??'grunt', role=ENEMY_ROSTER[kind];
  if(!role)return;
  const span=c.range??(spine?4:role.range), q=enemyQuarter(c.yaw);
  const r=movementLimit(spine?'grindosaurus':kind,span,c.speed??(spine?1.5:role.speed));
  const axis=q%2?'z':'x',f=enemyFacing({kind,axis,attackSign:q>=2?-1:1});
  const [x,,z]=c.p, y=floor+.055;
  const xyz:number[]=[], rgb:number[]=[];
  const colour=new Color();
  function segment(ink:Ink,x1:number,z1:number,x2:number,z2:number){
    xyz.push(x+x1,y,z+z1,x+x2,y,z+z2);
    paint(ink);
  }
  function paint(ink:Ink){
    colour.set(inks[ink]);
    for(let i=0;i<2;i++)rgb.push(colour.r,colour.g,colour.b);
  }
  function bearing(ink:Ink,angle:number,radius:number,inner=0){
    const sx=Math.sin(angle),cz=Math.cos(angle);
    segment(ink,sx*inner,cz*inner,sx*radius,cz*radius);
  }
  function arc(ink:Ink,radius:number,span=full,inner=0,edges=true){
    if(!(radius>0))return;
    const dashed=ink==='notice'||ink==='wake';
    const steps=Math.min(384,Math.max(24,2*Math.ceil(span*radius/.42)));
    const a=f.yaw-span, da=2*span/steps;
    for(let i=0;i<steps;i+=dashed?2:1){
      const t=a+i*da;
      segment(ink,radius*Math.sin(t),radius*Math.cos(t),radius*Math.sin(t+da),radius*Math.cos(t+da));
    }
    if(edges&&span<full){
      bearing(ink,a,radius,inner);
      bearing(ink,a+span*2,radius,inner);
    }
    if(inner)arc(ink,inner,span,0,false);
  }
  function lane(depth:number,width:number,capOnly=false){
    const across=Math.cos(f.yaw)*width, back=-Math.sin(f.yaw)*width;
    const dx=Math.sin(f.yaw)*depth,dz=Math.cos(f.yaw)*depth;
    segment('notice',dx-across,dz-back,dx+across,dz+back);
    if(capOnly)return;
    for(const s of [-1,1]){
      const a=s*across,b=s*back;
      for(let i=0;i<Math.abs(depth);i++){
        const start=i/Math.abs(depth),end=Math.min(1,(i+.48)/Math.abs(depth));
        segment('notice',a+dx*start,b+dz*start,a+dx*end,b+dz*end);
      }
    }
  }
  if(role.movement==='lane'&&r>0){
    const yaw=(c.yaw??0)*Math.PI/180;
    const dx=spine?Math.cos(yaw)*r:axis==='x'?r:0;
    const dz=spine?-Math.sin(yaw)*r:axis==='z'?r:0;
    segment('travel',-dx,-dz,dx,dz);
    const cap=.27/r;
    for(const s of [-1,1])segment('travel',s*dx-dz*cap,s*dz+dx*cap,s*dx+dz*cap,s*dz-dx*cap);
  }else if(role.movement==='pool'||role.movement==='radius'){
    arc('travel',r);
  }
  if(c.wake)arc('wake',c.wake);
  switch(kind){
    case 'railRider':{
      const post=world&&bindCarriage(world,new Vector3(...c.p));
      if(!post){
        arc('attack',.4);
        break;
      }
      const {rail,home}=post;
      for(const sign of [-1,1]){
        const room=(sign>0?rail.totalLength-home:home)-SEAT;
        const limit=rail.closed?RAIL_TRAVEL:Math.min(room,RAIL_TRAVEL);
        let a=rail.pointAt(home);
        for(let d=0;d<limit;){
          d=Math.min(limit,d+.25);
          const b=rail.pointAt(home+sign*d);
          xyz.push(a.x,a.y+.16,a.z,b.x,b.y+.16,b.z);
          paint('travel');
          a=b;
        }
      }
      break;
    }
    case 'sentry':case 'burst':
      arc('notice',fireReach(kind,c.fireRange),c.omni?full:half,GUN.inner);
      bearing('attack',f.yaw,fireReach(kind,c.fireRange),GUN.inner);
      break;
    case 'disc':arc('notice',DISC_SIGHT.max,Math.acos(SHOT_CONE_COS),DISC_SIGHT.min);break;
    case 'seeker':arc('notice',SEEKER_SIGHT,Math.acos(SHOT_CONE_COS),SEEKER_NEAR);break;
    case 'mortar':arc('notice',MORTAR.max,full,MORTAR.min);break;
    case 'nest':arc('notice',NEST_SIGHT,full,NEST_NEAR);break;
    case 'jet':arc('attack',JET_REACH,JET_ARC);break;
    case 'cable':bearing('attack',f.yaw,CABLE_REACH);break;
    case 'striker':arc('notice',STRIKER.sight);arc('attack',STRIKER.reach);break;
    case 'shover':arc('notice',reach.shover.sight);arc('attack',SHOVE_HAND.reach);break;
    case 'guard':arc('notice',GUARD_SIGHT);break;
    case 'runner':arc('notice',RUNNER_SIGHT);break;
    case 'pulse':arc('notice',PULSE.sense);arc('attack',PULSE.radius);break;
    case 'spinner':arc('attack',SPINNER.radius);break;
    case 'dropper':arc('notice',DROPPER.trigger);break;
    case 'fuse':arc('notice',FUSE.trigger);arc('attack',FUSE.radius);break;
    case 'duelist':arc('attack',DUELIST.reach+DUELIST.radius);break;
    case 'roadblock':lane(BARRIER_SIGHT,BARRIER_WIDTH);break;
    case 'sideswipe':if(r)lane(-SHOULDER_SIGHT,span);break;
    case 'antiAir':
      if(r)for(const side of [-1,1]){
        lane(side*SKY_SIGHT,span,true);
        lane(side*SKY_BOARD_SIGHT,span);
      }
      break;
    case 'skimmer':if(2*r>FIN.minimumPath)arc('notice',FIN.max,full,FIN.min);break;
    case 'intercept':lane(CUT_SIGHT,span+CUT_MARGIN);break;
  }
  if(!xyz.length)return;
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  const guide=new LineSegments(geometry,new LineBasicMaterial({
    vertexColors:true,transparent:true,opacity:.96,depthWrite:false,toneMapped:false,
  }));
  guide.name='Enemy placement limits';
  guide.userData.editorGhost=true;
  guide.raycast=()=>{};
  return guide;
}
