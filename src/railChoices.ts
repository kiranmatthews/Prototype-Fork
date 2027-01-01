import * as THREE from 'three';
import type { Rail } from './rails';
import { CoursePath, type CourseKnot, type RailNavigationData } from './coursePath';

export interface RailChoiceCursor { s:number; route?:number; along?:number }
export interface RailChoicePath {
  index:number; start:number; end:number;
  course:CoursePath;
}
export interface RailChoiceProjection {
  s:number; distance:number; offset:number; route:number; along:number;
}

/** Navigation over the real editor rails. Alternatives share course progress at
 * platform junctions, while their own arc lengths own steering and the camera.
 * This never moves a rider or changes the native rail/collision physics. */
export class RailChoices {
  readonly paths:RailChoicePath[]=[];
  private bindings=new Map<Rail,{path:RailChoicePath;start:number;reverse:boolean}[]>();
  constructor(readonly course:CoursePath,data:RailNavigationData,rails:readonly Rail[],readonly planar=false) {
    const byName=new Map(rails.map(rail=>[rail.object.userData.sourceName as string,rail]));
    for(const group of data.railChoices??[]) {
      const start=course.project(new THREE.Vector3(...group.from)).s,end=course.project(new THREE.Vector3(...group.to)).s;
      if(end<=start)continue;
      for(const names of group.paths) {
        const strand=names.map(name=>byName.get(name));
        if(strand.some(rail=>!rail))continue;
        const knots:CourseKnot[]=[[...group.from,28]],spans:{rail:Rail;start:number;reverse:boolean}[]=[];
        let length=0;
        const append=(p:THREE.Vector3)=>{
          const previous=knots[knots.length-1],d=Math.hypot(p.x-previous[0],p.y-previous[1],p.z-previous[2]);
          if(d<1e-6)return;
          length+=d;knots.push([p.x,p.y,p.z,12]);
        };
        for(const rail of strand as Rail[]) {
          // A yaw-zero bar is authored toward +Z, while a course commonly
          // runs toward -Z. Orient the guide only. The rider's rail, grind
          // direction and physical distance along that rail stay untouched.
          const [x,y,z] = knots[knots.length-1], previous = new THREE.Vector3(x,y,z);
          const last = rail.points.length-1;
          const reverse = previous.distanceToSquared(rail.points[last]) < previous.distanceToSquared(rail.points[0]);
          append(rail.points[reverse ? last : 0]);
          const begin=length;
          for(let i=1;i<=last;i++) append(rail.points[reverse ? last-i : i]);
          spans.push({rail,start:begin,reverse});
        }
        append(new THREE.Vector3(...group.to));
        const path:RailChoicePath={index:this.paths.length,start,end,course:new CoursePath(knots,planar)};
        this.paths.push(path);
        for(const span of spans){const list=this.bindings.get(span.rail)??[];list.push({path,start:span.start,reverse:span.reverse});this.bindings.set(span.rail,list);}
      }
    }
  }
  private progress(path:RailChoicePath,along:number):number {
    return path.start+(path.end-path.start)*THREE.MathUtils.clamp(along/path.course.length,0,1);
  }
  /** Leave time for a descending rider to catch a reachable lower thread.
   * This is only a conservative early-fall test; native capture still decides
   * whether the real board lands on that rail with the player's input. */
  hasReachableRail(position:THREE.Vector3,verticalSpeed:number,travelSpeed:number,gravity:number):boolean {
    for(const rail of this.bindings.keys()){
      if(!rail.grindable||rail.distanceLowerBound(position)>90)continue;
      for(let i=1;i<rail.points.length;i++){
        const a=rail.points[i-1],b=rail.points[i],dx=b.x-a.x,dz=b.z-a.z;
        const t=THREE.MathUtils.clamp(((position.x-a.x)*dx+(position.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
        const y=a.y+(b.y-a.y)*t,drop=position.y-y;
        if(drop< -1.2||drop>45)continue;
        const down=Math.max(0,-verticalSpeed),seconds=(Math.sqrt(down*down+2*gravity*Math.max(0,drop))-down)/gravity;
        if(Math.hypot(position.x-a.x-dx*t,position.z-a.z-dz*t)<=travelSpeed*(seconds+.12)+2)return true;
      }
    }
    return false;
  }
  /** Identify a supported grind from public world position. The movement
   * model keeps ownership of its private attachment state. */
  caught(position:THREE.Vector3,cursor?:RailChoiceCursor):{rail:Rail;t:number}|null {
    let best=1.25,winner:Rail|null=null;
    for(const [rail,bindings]of this.bindings){
      if(rail.distanceLowerBound(position)>best)continue;
      const distance=rail.closestDistance(position);
      if(distance<best||Math.abs(distance-best)<1e-4&&bindings.some(({path})=>path.index===cursor?.route)){best=distance;winner=rail;}
    }
    return winner?{rail:winner,t:winner.closest(position).t}:null;
  }
  project(position:THREE.Vector3,cursor?:RailChoiceCursor,rail?:Rail|null,railT?:number):RailChoiceProjection {
    const previous=cursor&&cursor.s>=0?cursor.s:undefined;
    // A close native rail is stronger evidence than the old route's progress.
    // This lets a real catch across an over/under crossing move the camera and
    // progress onto that thread, even halfway through a different alternative.
    if(!rail){const near=this.caught(position,cursor);if(near){rail=near.rail;railT=near.t;}}
    const bindings=rail?this.bindings.get(rail):undefined;
    const binding=bindings?.find(({path})=>previous===undefined||previous>=path.start-80&&previous<=path.end+80)??bindings?.[0];
    if(binding){
      const distance=railT??rail!.closest(position).t;
      const along=binding.start+(binding.reverse?rail!.totalLength-distance:distance),path=binding.path;
      return {s:this.progress(path,along),distance:rail!.closestDistance(position),offset:0,route:path.index,along};
    }
    const base=this.course.project(position,previous,80);
    let best:RailChoiceProjection={...base,route:-1,along:base.s},cost=base.distance**2+.2;
    for(const path of this.paths){
      if(previous!==undefined&&(path.end<previous-80||path.start>previous+80))continue;
      const same=cursor?.route===path.index&&cursor.along!==undefined;
      const at=path.course.project(position,same?cursor!.along:undefined,80);
      const s=this.progress(path,at.s),leap=previous===undefined?0:Math.max(0,Math.abs(s-previous)-60);
      const score=at.distance**2+leap*leap*.25+(same?0:.1);
      if(score<cost){cost=score;best={s,distance:at.distance,offset:at.offset,route:path.index,along:at.s};}
    }
    return best;
  }
  update(position:THREE.Vector3,cursor:RailChoiceCursor,rail?:Rail|null,railT?:number):RailChoiceProjection {
    const at=this.project(position,cursor,rail,railT);Object.assign(cursor,at);return at;
  }
  tangent(cursor:RailChoiceCursor,target=new THREE.Vector3()):THREE.Vector3 {
    const path=this.paths[cursor.route??-1];
    return path?path.course.tangent(cursor.along??0,target):this.course.tangent(cursor.s,target);
  }
  ahead(cursor:RailChoiceCursor,distance:number,target=new THREE.Vector3()):THREE.Vector3 {
    const path=this.paths[cursor.route??-1];
    return path?path.course.sample((cursor.along??0)+distance,0,target):this.course.sample(cursor.s+distance,0,target);
  }
}
