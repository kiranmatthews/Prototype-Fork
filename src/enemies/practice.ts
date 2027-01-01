import { Vector3 } from 'three';
import type { CustomComponent, CustomLevelData, Level } from '../level';
import { CoursePath, type CourseKnot, type CoursePoint } from '../coursePath';
import { roundCorners } from '../pathNodes';
import { fireReach } from './ranges';
import { BARRIER_SIGHT } from './roadblock';
import { SHOULDER_SIGHT } from './sideswipe';

export interface PracticePost {
  component: CustomComponent;
  actor: number;
  key: string;
  /** Native K/L stop, 0 for spawn. */
  stop: number;
  /** Along the rounded lane or the line through checkpoints, in metres. */
  approach: number;
  /** Name of the authored entrance when the target is in a side room. */
  via?: string;
}

// Leave enough ground to get up to speed before the warning. A later
// checkpoint can put us inside a charge, or beyond the start of a rail.
function runway(c:CustomComponent) {
  if(c.t==='grindosaurus')return 22;
  switch(c.foe){
    case 'roadblock':return BARRIER_SIGHT+6;
    case 'sideswipe':return SHOULDER_SIGHT+6;
    case 'railRider':case 'swoop':return 44;
    case 'burst':case 'sentry':return 5+fireReach(c.foe,c.fireRange);
    case 'seeker':case 'disc':case 'nest':case 'mortar':return 24;
    case 'striker':case 'antiAir':case 'pounce':return 17;
    default:return 10;
  }
}

const knot=([x,y,z]:CoursePoint):CourseKnot=>[x,y,z,6];
const project=(path:CoursePath,p:CoursePoint)=>path.project(new Vector3(...p));

/** Resolve against a migrated source copy. Height disambiguates overlapping
 * roads. When the authored camera only covers part of a route, use the
 * ordered checkpoint line, never "closest checkpoint" in world space. */
export function practicePlacements(data:CustomLevelData):PracticePost[]{
  const {components,spawn}=data;
  const stops=[spawn,...components.filter(c=>c.t==='checkpoint').map(c=>c.p)];
  const gate=components.find(c=>c.t==='gate')?.p;
  const line=new CoursePath([...stops.map(knot),...(gate?[knot(gate)]:[])]);
  const nodes=components.filter(c=>c.t==='camnode'&&!(c.cameraView&&c.s))
    .map(c=>[c.p[0],c.p[2],c.radius??0,c.p[1]]);
  const lane=new CoursePath(roundCorners(nodes,false).map(q=>[q.x,q.y,q.z,6]));
  const portals=components.filter(c=>c.t==='returnportal'&&c.to);
  const marks=lane.length?stops.map(p=>project(lane,p)):[];
  // Some camera paths start partway through the course. An earlier stop
  // may project onto the final bend from hundreds of metres away.
  const corridor=40;
  function locate(p:CoursePoint){
    const along=lane.length?project(lane,p):undefined;
    const chord=line.length?project(line,p):undefined;
    return {along,chord,distance:Math.min(along?.distance??Infinity,chord?.distance??Infinity)};
  }
  function route(c:CustomComponent){
    let target=locate(c.p);
    let extra=0,via:string|undefined;
    if(target.distance>corridor){
      // A detached room can be hundreds of metres from the course in
      // world space. Budget travel to its entrance, then from its exit.
      const at=new Vector3(...c.p);
      let nearest=target.distance;
      for(const portal of portals){
        const d=at.distanceTo(new Vector3(...portal.to!));
        if(d>=nearest)continue;
        const entrance=locate(portal.p);
        if(entrance.distance>corridor)continue;
        nearest=extra=d;
        target=entrance;
        via=portal.nm?.trim()||'side portal';
      }
    }
    const room=runway(c);
    if(target.along&&target.along.distance<=corridor){
      const at=target.along.s;
      for(let i=marks.length-1;i>=0;i--){
        const mark=marks[i],gap=at-mark.s;
        if(mark.distance<=corridor&&gap>=0&&(!i||gap+extra>=room))
          return {stop:i,approach:gap+extra,via};
      }
    }
    // The checkpoint chord also covers the stretches outside a partial
    // camera route. Its knots already include the start and stay ordered.
    const at=target.chord?.s??0;
    let stop=stops.length-1;
    while(stop>0&&(line.arc[stop]>at||at-line.arc[stop]+extra<room))stop--;
    return {stop,approach:at-line.arc[stop]+extra,via};
  }
  const result:PracticePost[]=[];
  let enemies=0,rails=0;
  for(const c of components){
    if(c.t!=='enemy'&&c.t!=='grindosaurus')continue;
    const actor=c.t==='enemy'?enemies++:rails++;
    const {stop,approach,via}=route(c);
    // Identify the selected source row and stop after a reload. These
    // compact links never supply coordinates for a player teleport.
    const kind=c.t==='enemy'?c.foe??'grunt':c.t;
    const signature=JSON.stringify([kind,c.p,c.yaw,c.range,c.speed,c.fireRange,c.wake,c.phase,c.omni,c.carry,stop,stops[stop]]);
    let stamp=0;
    for(let i=0;i<signature.length;i++)stamp=(Math.imul(31,stamp)+signature.charCodeAt(i))|0;
    const key=result.length+'-'+(stamp>>>0).toString(36);
    result.push({component:c,actor,stop,key,approach,via});
  }
  return result;
}

export function practiceOpponent(level:Pick<Level,'enemies'|'grindosauri'|'checkpoints'>,post:PracticePost){
  const {component:c,actor,stop}=post;
  const enemy=c.t==='enemy'?level.enemies[actor]:level.grindosauri[actor];
  if(!enemy||enemy.kind!==(c.t==='enemy'?c.foe??'grunt':c.t)||stop>level.checkpoints.length)return;
  const home=enemy.kind==='grindosaurus'?enemy.home:enemy.homePosition;
  if(home&&Math.hypot(home.x-c.p[0],home.z-c.p[2])<.01)return enemy;
}
