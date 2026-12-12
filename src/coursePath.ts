import * as THREE from 'three';
import type { Level } from './level';

export type CoursePoint = [number, number, number];
export type CourseKnot = [number, number, number, number];
export interface RailNavigationData {
  /** Ordered world guide plus optional alternatives made of native rails. */
  line: CourseKnot[];
  railChoices?: { from: CoursePoint; to: CoursePoint; paths: string[][] }[];
}

const point = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 100000);
function validRailShape(r:RailNavigationData):boolean {
 return Array.isArray(r.line)&&r.line.length>=2&&r.line.length<=4096&&r.line.every(p=>point(p,4)&&p[3]>=2&&p[3]<=100)&&
  (r.railChoices===undefined||Array.isArray(r.railChoices)&&r.railChoices.length<=16&&r.railChoices.every(g=>g&&Object.keys(g).every(k=>['from','to','paths'].includes(k))&&point(g.from,3)&&point(g.to,3)&&Array.isArray(g.paths)&&g.paths.length>=2&&g.paths.length<=12&&g.paths.every(path=>Array.isArray(path)&&path.length>=1&&path.length<=12&&path.every(name=>typeof name==='string'&&name.length>0&&name.length<=160))));
}
/** Validate the rail branches used by the platforming camera and steering. */
export function validRailNavigation(value:unknown):value is RailNavigationData {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const r=value as RailNavigationData;
 return Object.keys(r).every(k=>k==='line'||k==='railChoices')&&!!r.railChoices?.length&&validRailShape(r);
}

/** Three-dimensional ordered projection keeps stacked loops on their own leg. */
export class CoursePath {
  readonly arc: number[] = [0];
  readonly length: number;
  private ray = new THREE.Raycaster();
  private origin = new THREE.Vector3();
  private down = new THREE.Vector3(0,-1,0);
  private landing = new THREE.Vector3();
  constructor(readonly knots: readonly CourseKnot[],readonly planarProjection=false) {
    for(let i=1;i<knots.length;i++)this.arc.push(this.arc[i-1]+Math.hypot(knots[i][0]-knots[i-1][0],knots[i][1]-knots[i-1][1],knots[i][2]-knots[i-1][2]));
    this.length=this.arc[this.arc.length-1];
  }
  segment(s:number):number {
    let lo=0,hi=this.arc.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(this.arc[mid]<=s)lo=mid;else hi=mid;}
    return Math.min(lo,this.knots.length-2);
  }
  sample(s:number,offset=0,target=new THREE.Vector3()):THREE.Vector3 {
    s=THREE.MathUtils.clamp(s,0,this.length);const i=this.segment(s),a=this.knots[i],b=this.knots[i+1];
    const t=(s-this.arc[i])/(this.arc[i+1]-this.arc[i]||1),dx=b[0]-a[0],dz=b[2]-a[2],n=Math.hypot(dx,dz)||1;
    return target.set(a[0]+dx*t-dz/n*offset,a[1]+(b[1]-a[1])*t,a[2]+dz*t+dx/n*offset);
  }
  tangent(s:number,target=new THREE.Vector3()):THREE.Vector3 {
    const i=this.segment(s),a=this.knots[i],b=this.knots[i+1];return target.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
  }
  project(p:THREE.Vector3,previous?:number,window=70):{s:number;distance:number;offset:number} {
    let best=Infinity,s=previous??0,offset=0,first=0,last=this.knots.length-1;
    if(previous!==undefined){
      // Keep both segments at exact window boundaries, including repeated
      // knots. The first equal-distance segment must still win at crossings.
      const lower=previous-window,upper=previous+window;
      let lo=1,hi=this.knots.length;
      while(lo<hi){const mid=(lo+hi)>>1;if(this.arc[mid]<lower)lo=mid+1;else hi=mid;}
      first=lo-1;
      lo=0;hi=this.knots.length-1;
      while(lo<hi){const mid=(lo+hi)>>1;if(this.arc[mid]<=upper)lo=mid+1;else hi=mid;}
      last=lo;
    }
    for(let i=first;i<last;i++){
      const a=this.knots[i],b=this.knots[i+1],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      const span=this.arc[i+1]-this.arc[i]||1;
      const lo=previous===undefined?0:Math.max(0,(previous-window-this.arc[i])/span),hi=previous===undefined?1:Math.min(1,(previous+window-this.arc[i])/span);
      const t=THREE.MathUtils.clamp(((p.x-a[0])*x+(this.planarProjection?0:(p.y-a[1])*y)+(p.z-a[2])*z)/(x*x+(this.planarProjection?0:y*y)+z*z||1),lo,hi);
      const dx=p.x-a[0]-x*t,dy=this.planarProjection?0:p.y-a[1]-y*t,dz=p.z-a[2]-z*t,d=dx*dx+dy*dy+dz*dz;
      if(d<best){best=d;s=this.arc[i]+(this.arc[i+1]-this.arc[i])*t;offset=(dx*-z+dz*x)/(Math.hypot(x,z)||1);}
    }
    return {s,distance:Math.sqrt(best),offset};
  }
  /** Conservative landing reach below the rider, including other stacked legs.
   * The line proposes candidates; actual live floor collision confirms them. */
  hasReachableLanding(level:Level,position:THREE.Vector3,verticalSpeed:number,travelSpeed:number,gravity:number,terminal:number):boolean {
    const down=Math.min(terminal,Math.max(0,-verticalSpeed)),accelerate=(terminal-down)/gravity;
    const acceleratedDrop=(down+terminal)*.5*accelerate;
    for(let i=0;i<this.knots.length-1;i++){
      const a=this.knots[i],b=this.knots[i+1],dx=b[0]-a[0],dz=b[2]-a[2];
      const nearest=THREE.MathUtils.clamp(((position.x-a[0])*dx+(position.z-a[2])*dz)/(dx*dx+dz*dz||1),0,1);
      for(const t of [nearest,0,1]){
        const x=a[0]+dx*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+dz*t;
        if(y>position.y+1||y<=level.killY)continue;
        const drop=Math.max(0,position.y-y);
        const seconds=drop<=acceleratedDrop?(Math.sqrt(down*down+2*gravity*drop)-down)/gravity:accelerate+(drop-acceleratedDrop)/terminal;
        const reach=travelSpeed*(seconds+.2)+Math.max(a[3],b[3])*.5+3;
        if(Math.hypot(position.x-x,position.z-z)>reach)continue;
        this.origin.set(x,y,z);
        if(this.supportAt(level,this.origin,this.landing,12,12)&&this.landing.y<=position.y+1)return true;
      }
    }
    return false;
  }
  private supportAt(level:Level,point:THREE.Vector3,target=new THREE.Vector3(),above=3,below=4):THREE.Vector3|null {
    this.origin.copy(point);this.origin.y+=above;
    this.ray.set(this.origin,this.down);this.ray.near=0;this.ray.far=above+below;
    const hit=this.ray.intersectObjects(level.groundMeshes,false).find(h=>!h.object.userData.lethal&&!h.object.userData.outOfBounds&&h.face&&h.face.normal.y>0.1);
    if(!hit)return null;
    target.copy(hit.point);target.y+=.06;
    if(level.pitBoxes.some(b=>b.containsPoint(target)))return null;
    return target;
  }
}
