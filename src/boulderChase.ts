import * as THREE from 'three';
import type {Stone} from './level';
import {BoulderCameraRun} from './boulderCameraRun';
import {validLightKey,type LightKey} from './roadLight';

type Point=[number,number,number];
/** Where one run's boulder waits and what sets it off. A run without one keeps
 * the default: the opening head start, or a 13 m drop just past its refuge. */
export interface BoulderRelease {
  /** Where the rock waits. It may stand inside the refuge's own hillside. */
  from:Point;
  /** The runner passing this station sets it off. */
  at:Point;
  /** Metres it hangs over the path (default 13; 0 rests on it). */
  drop?:number;
  /** It appears already rolling at the run's full pace; until then it is out of sight, even where the runner passes it. */
  rolling?:boolean;
  /** Seconds between the runner passing `at` and the release. */
  delay?:number;
  /** Camera rumble, 0 to 1, when it lands, bursts out and slams into its refuge. */
  quake?:number;
  /** It is thrown: it leaves the hand here (its middle) and comes down at `from` so many seconds later, which may lie
   * a little beyond `at`. Until then it is out of sight. Instead of `drop` and `rolling`. */
  thrown?:{hand:Point;seconds:number};
  /** A stone with a face that has got stuck turns over until it looks at him: how many seconds that takes (default .5). */
  turns?:number;
  /** Seconds after it has got stuck in its refuge until it breaks and is gone; what flies is a set piece of its own. */
  breaks?:number;
  /** A stone with a face: degrees it has already rolled forward where it sets out, so that it looks up where it should. */
  roll?:number;
  /** Metres from its middle to its rim, and its paint, where this run's boulder is not like the others. */
  radius?:number;
  look?:BoulderLook;
}
/** One keyframe of the chase shot. The values ease from key to key along the
 * path; the controls keep the course's own axis whatever the lens does. */
export interface ChaseShot {
  at:Point;
  /** Metres from the runner to the lens (default 32). */
  distance?:number;
  /** Metres from the road up to the lens (default 9.5). */
  height?:number;
  /** Vertical lens in degrees (default 48). */
  fov?:number;
  /** Degrees anticlockwise, seen from above, from dead ahead of the runner. 180 stands behind them. */
  orbit?:number;
  /** Metres down-course of the runner that the lens looks at (default 3.5). */
  lead?:number;
  /** Metres over the road that the lens looks at (default 1.6). */
  lift?:number;
}
/** Colours as #rrggbb: the stone, and one broad ring round it. `face: 'holes'` drills three finger holes into it, as into a
 * bowling ball. `face: 'skull'` makes it a skull: `band` paints its hollows and `glow` its eyes. A stone with a face sets
 * out looking down the road, and comes to rest looking at the rider. */
export interface BoulderLook { color:string; band?:string; face?:'skull'|'holes'; glow?:string }
export interface BoulderChaseData {
  /** One continuous camera/floor spine; shelters divide its pursuit into runs. */
  path:Point[];
  /** Alternatives share entry/merge points; the camera keeps the main spine. */
  forks?:{paths:Point[][]}[];
  /** Enclosed courses frame the selected bore instead of looking through its divider. */
  cameraMode?:'tunnel';
  /** Camera floor continues beyond the stone’s final drop; excludes rolling dips. With `shots` it is the
   * floor every shot stands on, so its plan must follow `path`. */
  cameraPath?:Point[];
  radius:number;
  speed:number;
  /** How far along the course a stone can be seen in either direction (default 160 m). */
  drawDistance?:number;
  paces?:number[];
  openingDrop?:boolean;
  headStart:number;
  shelters?:{entry:Point;exit:Point}[];
  /** Where the last run's stone rolls off the edge and falls. The path may go on beyond it for the runner,
   * who is out of danger there; without it the stone falls at the end of the path. */
  brink?:Point;
  /** Ordered paces along the road, eased in between. A run keeps `paces` (or `speed`) unless keys stand on its own stretch. */
  paceKeys?:{at:Point;pace:number}[];
  /** Grey boxes only: paint for the stones, so they stand out from the rock around them. */
  look?:BoulderLook;
  /** One entry per run; null keeps that run's default release. */
  releases?:(BoulderRelease|null)[];
  /** Ordered keyframes. They replace the automatic refuge and release framing. */
  shots?:ChaseShot[];
  /** Stretches filmed by the course's own cameras: travel zones, lanes and views. */
  courseCamera?:{from:Point;to:Point}[];
  /** Ordered keyframes of the level's light along the road, eased in between (roadLight.ts). */
  light?:LightKey[];
  /** `road`: wherever he is put back, he looks along the road. Without it he looks north, whichever way the road runs. */
  facing?:'road';
}
export const MIN_BOULDER_RADIUS=2,MAX_BOULDER_RADIUS=14;
/** Metres a second squared that bend the flight of a thrown stone. Less than what pulls at the rider: it is seen from far away. */
const THROW_GRAVITY=20;
/** The longest refuge: a whole act without a boulder fits between two runs. */
export const MAX_REFUGE_LENGTH=480;
const SHOT_RANGES={distance:[3,90],height:[-20,80],fov:[20,85],orbit:[-360,360],lead:[-60,80],lift:[-30,60]} as const;
type ShotValue=keyof typeof SHOT_RANGES;
const SHOT_DEFAULTS:Record<ShotValue,number>={distance:32,height:9.5,fov:48,orbit:0,lead:3.5,lift:1.6};
export type ResolvedShot=Record<ShotValue,number>;
const smooth=(value:number)=>{const t=THREE.MathUtils.clamp(value,0,1);return t*t*(3-2*t);};
const validPoint=(p:unknown):p is Point=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=10000);
export { projection as projectChasePath };
function projection(path:Point[],p:{x:number;z:number}):number {
  let best=Infinity,result=0,arc=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
    const t=THREE.MathUtils.clamp(((p.x-a[0])*dx+(p.z-a[2])*dz)/(length*length),i===1?-100:0,i===path.length-1?100:1);
    const distance=(p.x-a[0]-dx*t)**2+(p.z-a[2]-dz*t)**2;
    if(distance<best){best=distance;result=arc+length*t;}arc+=length;
  }return result;
}
const inRange=(value:unknown,low:number,high:number)=>typeof value==='number'&&Number.isFinite(value)&&value>=low&&value<=high;
const onlyKeys=(value:object,keys:readonly string[])=>Object.keys(value).every(key=>keys.includes(key));
const isObject=(value:unknown):value is object=>!!value&&typeof value==='object'&&!Array.isArray(value);
/** The eyes of a skull sweep the road once a turn: on a smaller one that would be a flicker. */
const tooQuick=(look:BoulderLook,radius:number)=>look.face==='skull'&&radius<MIN_BOULDER_RADIUS;
/** Releases, shots and course-camera stretches all name stations on one valid path. */
function validStaging(d:BoulderChaseData,finish:number):boolean {
  const at=(p:Point)=>projection(d.path,{x:p[0],z:p[2]});
  const rooms=(d.shelters??[]).map(room=>({entry:at(room.entry),exit:at(room.exit)}));
  if(d.releases!==undefined){
    if(!Array.isArray(d.releases)||d.releases.length!==rooms.length+1)return false;
    for(const [index,release]of d.releases.entries()){
      if(release===null)continue;
      if(!isObject(release)||!onlyKeys(release,['from','at','drop','rolling','thrown','delay','quake','turns','breaks','roll','radius','look'])||release.turns!==undefined&&!inRange(release.turns,.1,10)||release.breaks!==undefined&&!inRange(release.breaks,0,60)||release.roll!==undefined&&!inRange(release.roll,-360,360)||release.thrown!==undefined&&(release.drop!==undefined||release.rolling!==undefined||
        !isObject(release.thrown)||!onlyKeys(release.thrown,['hand','seconds'])||!validPoint(release.thrown.hand)||!inRange(release.thrown.seconds,.5,8))||release.radius!==undefined&&(!inRange(release.radius,MIN_BOULDER_RADIUS,MAX_BOULDER_RADIUS)||d.headStart<release.radius*2+4)||release.look!==undefined&&(!validLook(release.look)||tooQuick(release.look,release.radius??d.radius))||!validPoint(release.from)||!validPoint(release.at)||
        release.drop!==undefined&&!inRange(release.drop,0,90)||release.quake!==undefined&&!inRange(release.quake,0,1)||release.delay!==undefined&&!inRange(release.delay,0,10)||
        release.rolling!==undefined&&typeof release.rolling!=='boolean')return false;
      const from=at(release.from),trigger=at(release.at),end=rooms[index]?.entry??finish;
      // A thrown one may come down where the runner has just been, but never where somebody who only walks on could be.
      if(from>=trigger+(release.thrown?9*release.thrown.seconds-4:0)||trigger>=end||from>=end||rooms[index]&&from>=end-(release.radius??d.radius)-.75||from<(rooms[index-1]?.entry??-.001)||trigger<(rooms[index-1]?.exit??0))return false;
    }
  }
  if(d.shots!==undefined){
    if(!Array.isArray(d.shots)||!d.shots.length||d.shots.length>256)return false;
    let previous=-Infinity;
    for(const shot of d.shots){
      if(!isObject(shot)||!onlyKeys(shot,['at',...Object.keys(SHOT_RANGES)])||!validPoint(shot.at))return false;
      for(const [key,[low,high]]of Object.entries(SHOT_RANGES))if(shot[key as ShotValue]!==undefined&&!inRange(shot[key as ShotValue],low,high))return false;
      const station=at(shot.at);if(station<=previous)return false;previous=station;
    }
  }
  if(d.paceKeys!==undefined){
    if(!Array.isArray(d.paceKeys)||!d.paceKeys.length||d.paceKeys.length>256)return false;
    let previous=-Infinity;
    for(const key of d.paceKeys){
      if(!isObject(key)||!onlyKeys(key,['at','pace'])||!validPoint(key.at)||!inRange(key.pace,2,35))return false;
      const station=at(key.at);if(station<=previous)return false;previous=station;
    }
  }
  if(d.light!==undefined){
    if(!Array.isArray(d.light)||!d.light.length||d.light.length>128)return false;
    let previous=-Infinity;
    for(const key of d.light){if(!validLightKey(key)||!validPoint(key.at))return false;const station=at(key.at);if(station<=previous)return false;previous=station;}
  }
  if(d.courseCamera!==undefined){
    if(!Array.isArray(d.courseCamera)||d.courseCamera.length>16)return false;
    let previous=-Infinity;
    for(const span of d.courseCamera){
      if(!isObject(span)||!onlyKeys(span,['from','to'])||!validPoint(span.from)||!validPoint(span.to))return false;
      const from=at(span.from),to=at(span.to);if(from<previous||to<=from)return false;previous=to;
    }
  }
  return true;
}
const HEX=/^#[0-9a-f]{6}$/i;
const validLook=(look:unknown):look is BoulderLook=>!!look&&typeof look==='object'&&!Array.isArray(look)&&
  Object.keys(look).every(k=>['color','band','face','glow'].includes(k))&&HEX.test(String((look as BoulderLook).color))&&
  [(look as BoulderLook).band,(look as BoulderLook).glow].every(colour=>colour===undefined||HEX.test(String(colour)))&&
  ((look as BoulderLook).face==='skull'||(look as BoulderLook).glow===undefined&&((look as BoulderLook).face===undefined||(look as BoulderLook).face==='holes'));

export function validBoulderChase(value:unknown):value is BoulderChaseData {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const d=value as BoulderChaseData;
  if(Object.keys(d).some(k=>!['path','radius','speed','drawDistance','headStart','shelters','brink','paces','openingDrop','forks','cameraMode','cameraPath','releases','shots','courseCamera','paceKeys','look','light','facing'].includes(k)))return false;
  if(d.facing!==undefined&&d.facing!=='road')return false;
  if(d.drawDistance!==undefined&&!inRange(d.drawDistance,1,10000))return false;
  if(d.look!==undefined&&(!validLook(d.look)||tooQuick(d.look,d.radius)))return false;
  if(d.cameraMode!==undefined&&d.cameraMode!=='tunnel')return false;
  if(d.cameraPath!==undefined&&(!Array.isArray(d.cameraPath)||d.cameraPath.length<2||d.cameraPath.length>1024||!d.cameraPath.every(validPoint)||d.cameraPath.some((p,i)=>i>0&&Math.hypot(p[0]-d.cameraPath![i-1][0],p[2]-d.cameraPath![i-1][2])<.01)))return false;
  if(d.openingDrop!==undefined&&typeof d.openingDrop!=='boolean')return false;
  if(!Array.isArray(d.path)||d.path.length<2||d.path.length>1024||!d.path.every(validPoint))return false;
  if(![d.radius,d.speed,d.headStart].every(Number.isFinite)||d.radius<1||d.radius>12||
    d.speed<2||d.speed>35||d.headStart<d.radius*2+4||d.headStart>100)return false;
  let length=0;
  for(let i=1;i<d.path.length;i++){
    const a=d.path[i-1],b=d.path[i],span=Math.hypot(b[0]-a[0],b[2]-a[2]);if(span<.01)return false;length+=span;
  }
  if(length<=2*d.headStart||length>=10000)return false;
  if(d.brink!==undefined&&!validPoint(d.brink))return false;
  const finish=d.brink?projection(d.path,{x:d.brink[0],z:d.brink[2]}):length;
  if(finish<=2*d.headStart||finish>length+.001)return false;
  if(d.paces!==undefined&&(!Array.isArray(d.paces)||d.paces.length!==(d.shelters?.length??0)+1||d.paces.some(n=>!Number.isFinite(n)||n<2||n>35)))return false;
  if(d.shelters!==undefined){
    if(!Array.isArray(d.shelters)||d.shelters.length>16)return false;
    let previous=0;
    for(const room of d.shelters){
      if(!room||typeof room!=='object'||Object.keys(room).some(k=>!['entry','exit'].includes(k))||!validPoint(room.entry)||!validPoint(room.exit))return false;
      const entry=projection(d.path,{x:room.entry[0],z:room.entry[2]}),exit=projection(d.path,{x:room.exit[0],z:room.exit[2]});
      if(entry-previous<d.radius*3+30||exit-entry<18||exit-entry>MAX_REFUGE_LENGTH||exit>finish-d.radius*3-20)return false;
      previous=exit;
    }
  }
  if(d.forks!==undefined){
    if(!Array.isArray(d.forks)||d.forks.length>16)return false;
    let previous=0,total=0;
    for(const fork of d.forks){
      if(!fork||typeof fork!=='object'||Object.keys(fork).some(k=>k!=='paths')||!Array.isArray(fork.paths)||fork.paths.length<2||fork.paths.length>4)return false;
      let start=0,end=0;
      for(const [index,path]of fork.paths.entries()){
        if(!Array.isArray(path)||path.length<3||path.length>256||!path.every(validPoint)||(total+=path.length)>4096)return false;
        const projected=path.map(p=>projection(d.path,{x:p[0],z:p[2]}));
        if(projected.some((v,i)=>i>0&&v-projected[i-1]<.01))return false;
        if(index===0){start=projected[0];end=projected[projected.length-1];}
        for(const i of [0,path.length-1]){
          const endpoint=fork.paths[0][i===0?0:fork.paths[0].length-1];
          if(Math.hypot(...path[i].map((v,j)=>v-endpoint[j]))>.01)return false;
          let arc=0,matched=false;
          for(let j=1;j<d.path.length;j++){
            const a=d.path[j-1],b=d.path[j],span=Math.hypot(b[0]-a[0],b[2]-a[2]),at=projected[i];
            if(at>=arc-.001&&at<=arc+span+.001){const t=(at-arc)/span;matched=Math.hypot(...path[i].map((v,k)=>v-a[k]-(b[k]-a[k])*t))<.25;break;}arc+=span;
          }
          if(!matched)return false;
        }
      }
      if(start<previous||end-start<8||end>finish+.001)return false;
      for(const room of d.shelters??[]){
        const entry=projection(d.path,{x:room.entry[0],z:room.entry[2]})-d.radius-.75;
        const exit=projection(d.path,{x:room.exit[0],z:room.exit[2]})+d.radius+2;
        if(start<exit&&end>entry)return false;
      }
      previous=end;
    }
  }
  return validStaging(d,finish);
}
export type BoulderPhase='waiting'|'dropping'|'chasing'|'retiring'|'jammed'|'falling'|'gone'|'camera-run';
export interface ChaseBoulder {
  stone:Stone;index:number;pace:number;start:number;trigger:number;end:number;progress:number;speed:number;
  /** Height it waits at, whether it is rolling when it appears, and the pause before it goes. */
  hang:number;rolling:boolean;delay:number;quake:number;readonly cue:number;
  /** The hand it leaves, how long it flies, and how long it has been in the air. */
  readonly hand:THREE.Vector3|null;readonly flight:number;aloft:number;
  /** How long it has been stuck, and after how long it breaks. */
  stuck:number;readonly breaks:number;readonly turned:number;readonly turns:number;
  phase:BoulderPhase;drop:number;verticalSpeed:number;release:number;settle:number;reveal:number;
  jamBox:THREE.Box3;jamRotation:THREE.Quaternion;crushBox:THREE.Box3;previousPosition:THREE.Vector3;
  /** A stone with a face: how it looks down the road where it came to rest. */
  readonly faced:boolean;restRotation:THREE.Quaternion;
}
export interface ChaseEvent {kind:'release'|'land'|'gate';actor:ChaseBoulder;}
interface ForkPath {points:THREE.Vector3[];progress:number[];lengths:number[];}
interface ChaseFork {start:number;end:number;paths:ForkPath[];choice:number;locked:boolean;}
const segment=(values:number[],s:number)=>{
  let lo=0,hi=values.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(values[mid]>s)hi=mid;else lo=mid;}
  return lo;
};
const mapDistance=(from:number[],to:number[],value:number)=>{
  const i=segment(from,value),t=(value-from[i])/(from[i+1]-from[i]);return THREE.MathUtils.lerp(to[i],to[i+1],t);
};

/** Independent stones share a floor spine, but never teleport between runs.
 * Passing an entrance retires its pursuer; leaving the refuge drops the next. */
export class BoulderChase {
  readonly points:THREE.Vector3[];
  private readonly cameraPoints:THREE.Vector3[];
  private readonly cameraLengths=[0];
  private readonly cameraBaseline=new THREE.Vector3();
  private readonly cameraFloorPoint=new THREE.Vector3();
  readonly lengths=[0];
  readonly length:number;
  /** Where the last stone leaves the ground. */
  readonly finish:number;
  readonly shelters:{entry:number;exit:number}[];
  readonly actors:ChaseBoulder[];
  readonly events:ChaseEvent[]=[];
  readonly forks:ChaseFork[];
  private readonly shots:{at:number;value:ResolvedShot}[];
  private readonly shot:ResolvedShot={...SHOT_DEFAULTS};
  private readonly courseCamera:{from:number;to:number}[];
  /** The pace keys of each run, by station. */
  private readonly paceKeys:{at:number;pace:number}[][];
  cameraRun:BoulderCameraRun|null=null;
  readonly sectionDeaths:number[];
  overtakenSeconds=0;
  private lightningPending=false;
  private lightningSpent=false;
  playerProgress=0;
  stage=0;
  private readonly point=new THREE.Vector3();
  private readonly direction=new THREE.Vector3();
  private readonly axis=new THREE.Vector3();
  private readonly turn=new THREE.Quaternion();
  private readonly boxSize=new THREE.Vector3();
  private readonly previousCrushBox=new THREE.Box3();

  constructor(readonly data:BoulderChaseData,stones:Stone|Stone[],spawn:THREE.Vector3){
    this.points=data.path.map(p=>new THREE.Vector3(...p));
    this.cameraPoints=(data.cameraPath??data.path).map(p=>new THREE.Vector3(...p));
    for(let i=1;i<this.cameraPoints.length;i++)this.cameraLengths.push(this.cameraLengths[i-1]+Math.hypot(this.cameraPoints[i].x-this.cameraPoints[i-1].x,this.cameraPoints[i].z-this.cameraPoints[i-1].z));
    for(let i=1;i<this.points.length;i++)this.lengths.push(this.lengths[i-1]+Math.hypot(this.points[i].x-this.points[i-1].x,this.points[i].z-this.points[i-1].z));
    this.length=this.lengths[this.lengths.length-1];
    this.finish=data.brink?this.project({x:data.brink[0],z:data.brink[2]}):this.length;
    this.shelters=(data.shelters??[]).map(room=>({entry:this.project({x:room.entry[0],z:room.entry[2]}),exit:this.project({x:room.exit[0],z:room.exit[2]})}));
    const pool=Array.isArray(stones)?stones:[stones];
    if(pool.length!==this.shelters.length+1)throw Error('A chase needs one independent boulder per run');
    this.actors=pool.map((stone,index)=>{
      stone.chase=true;
      const staged=data.releases?.[index]??null;
      const start=staged?this.project({x:staged.from[0],z:staged.from[2]}):index?this.shelters[index-1].exit+stone.r+2:data.openingDrop?Math.max(0,this.project(spawn)-data.headStart):0;
      const cue=staged?this.project({x:staged.at[0],z:staged.at[2]}):start+6,thrown=staged?.thrown,hang=thrown?0:staged?staged.drop??(staged.rolling?0:13):index||data.openingDrop?13:0,delay=staged?staged.delay??0:index?0:.65;
      return{stone,index,pace:data.paces?.[index]??data.speed,start,trigger:cue,cue,hang,delay,quake:staged?.quake??0,rolling:staged?.rolling===true,hand:thrown?new THREE.Vector3(...thrown.hand):null,flight:thrown?.seconds??0,aloft:0,stuck:0,breaks:staged?.breaks??Infinity,turns:staged?.turns??.5,turned:THREE.MathUtils.degToRad(staged?.roll??0),end:index<this.shelters.length?this.shelters[index].entry-stone.r-.75:this.finish,
        progress:start,speed:0,phase:'waiting',drop:hang,verticalSpeed:0,release:delay,settle:0,reveal:0,
        jamBox:new THREE.Box3(),jamRotation:new THREE.Quaternion(),crushBox:new THREE.Box3(),previousPosition:new THREE.Vector3(),
        faced:(staged?.look??data.look)?.face!==undefined,restRotation:new THREE.Quaternion()};
    });
    this.sectionDeaths=this.actors.map(()=>0);
    this.forks=(data.forks??[]).map(fork=>{
      const paths=fork.paths.map(path=>{
        const points=path.map(p=>new THREE.Vector3(...p)),progress=points.map(p=>this.project(p)),lengths=[0];
        this.sample(progress[0],points[0]);this.sample(progress[progress.length-1],points[points.length-1]);
        for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+points[i].distanceTo(points[i-1]));
        return{points,progress,lengths};
      });return{start:paths[0].progress[0],end:paths[0].progress[paths[0].progress.length-1],paths,choice:-1,locked:false};
    });
    this.shots=(data.shots??[]).map(({at,...value})=>({at:this.project({x:at[0],z:at[2]}),value:{...SHOT_DEFAULTS,...value}}));
    const paceKeys=(data.paceKeys??[]).map(key=>({at:this.project({x:key.at[0],z:key.at[2]}),pace:key.pace}));
    this.paceKeys=this.actors.map(a=>paceKeys.filter(key=>key.at>=(this.shelters[a.index-1]?.entry??-Infinity)&&key.at<(this.shelters[a.index]?.entry??Infinity)));
    this.courseCamera=(data.courseCamera??[]).map(span=>({from:this.project({x:span.from[0],z:span.from[2]}),to:this.project({x:span.to[0],z:span.to[2]})}));
    this.reset(spawn);
  }
  get stone():Stone{return this.actors[this.stage].stone;}
  get progress():number{return this.actors[this.stage].progress;}
  get speed():number{return this.actors[this.stage].speed;}
  get active():boolean{return this.actors[this.stage].phase==='chasing';}
  get falling():boolean{return this.actors[this.stage].phase==='falling';}
  get finished():boolean{return this.stage===this.actors.length-1&&this.actors[this.stage].phase==='gone';}
  get sheltered():boolean{return this.shelters.some(r=>this.playerProgress>=r.entry&&this.playerProgress<=r.exit);}
  project(p:{x:number;z:number}):number{return projection(this.data.path,p);}
  /** `project` for the many pieces of a burst: after the first question it only looks around the last answer. */
  projectNear(p:{x:number;z:number},near:{leg:number}):number {
    const path=this.data.path,known=near.leg>0;let best=Infinity,result=0;
    for(let i=known?Math.max(1,near.leg-12):1,end=known?Math.min(path.length-1,near.leg+12):path.length-1;i<=end;i++){
      const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[2]-a[2],length=this.lengths[i]-this.lengths[i-1];
      const t=THREE.MathUtils.clamp(((p.x-a[0])*dx+(p.z-a[2])*dz)/(length*length),0,1),x=p.x-a[0]-dx*t,z=p.z-a[2]-dz*t,distance=x*x+z*z;
      if(distance<best){best=distance;result=this.lengths[i-1]+length*t;near.leg=i;}
    }return result;
  }
  /** The authored pace where the stone is, with a retry's allowance. */
  private paceOf(a:ChaseBoulder):number {
    const keys=this.paceKeys[a.index];let pace=this.data.paces?.[a.index]??this.data.speed;
    if(keys.length){
      let i=0;while(i<keys.length-1&&keys[i+1].at<=a.progress)i++;
      const from=keys[i],to=keys[Math.min(i+1,keys.length-1)];
      pace=to.at>from.at?THREE.MathUtils.lerp(from.pace,to.pace,smooth((a.progress-from.at)/(to.at-from.at))):from.pace;
    }return pace*this.speedScale(a.index);
  }
  /** True where the course's own cameras film the runner instead of the chase shot. */
  courseFilms(s:number):boolean {return this.courseCamera.some(span=>s>=span.from&&s<=span.to);}
  /** The authored shot at a station, eased between its two keys; null keeps the automatic framing. */
  shotAt(s:number):ResolvedShot|null {
    const shots=this.shots;if(!shots.length)return null;
    let i=0;while(i<shots.length-1&&shots[i+1].at<=s)i++;
    const a=shots[i],b=shots[Math.min(i+1,shots.length-1)],t=b.at>a.at?smooth((s-a.at)/(b.at-a.at)):0;
    for(const key of Object.keys(SHOT_DEFAULTS) as ShotValue[])this.shot[key]=THREE.MathUtils.lerp(a.value[key],b.value[key],t);
    return this.shot;
  }
  sample(s:number,out=new THREE.Vector3()):THREE.Vector3 {
    let lo=0,hi=this.points.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(this.lengths[mid]>s)hi=mid;else lo=mid;}
    return out.copy(this.points[lo]).lerp(this.points[hi],(s-this.lengths[lo])/(this.lengths[hi]-this.lengths[lo]));
  }
  /** Which way he looks where he is put back, as a turn from north; null on a course that does not say. */
  facing(at:THREE.Vector3):number|null {
    if(this.data.facing!=='road')return null;
    const way=this.tangent(this.project(at));return Math.atan2(-way.x,-way.z);
  }
  tangent(s:number,out=new THREE.Vector3()):THREE.Vector3 {
    this.sample(s-2,this.point);this.sample(s+2,out);return out.sub(this.point).setY(0).normalize();
  }
  private sampleFork(path:ForkPath,s:number,out:THREE.Vector3):THREE.Vector3 {
    const i=segment(path.progress,s),t=(s-path.progress[i])/(path.progress[i+1]-path.progress[i]);
    return out.copy(path.points[i]).lerp(path.points[i+1],t);
  }
  /** Physical track only: dust, contacts and rotation follow the same branch. */
  sampleBoulder(s:number,out=new THREE.Vector3()):THREE.Vector3 {
    const fork=this.forks.find(f=>s>=f.start&&s<=f.end);
    return fork?this.sampleFork(fork.paths[Math.max(0,fork.choice)],s,out):this.sample(s,out);
  }
  sampleCamera(s:number,out=new THREE.Vector3()):THREE.Vector3 {
    if(!this.data.cameraPath)return this.sampleBoulder(s,out);
    const i=segment(this.cameraLengths,s),t=(s-this.cameraLengths[i])/(this.cameraLengths[i+1]-this.cameraLengths[i]);
    this.cameraFloorPoint.copy(this.cameraPoints[i]).lerp(this.cameraPoints[i+1],t);
    const fork=this.forks.find(f=>s>=f.start&&s<=f.end);
    if(fork&&fork.choice>=0){
      this.sampleBoulder(s,out);out.y+=this.cameraFloorPoint.y-this.sample(s,this.cameraBaseline).y;return out;
    }
    return out.copy(this.cameraFloorPoint);
  }
  tangentBoulder(s:number,out=new THREE.Vector3()):THREE.Vector3 {
    this.sampleBoulder(s-1,this.point);this.sampleBoulder(s+1,out);return out.sub(this.point).setY(0).normalize();
  }
  private chooseForks(player:{x:number;y:number;z:number}):void {
    for(const f of this.forks){
      if(f.locked||this.playerProgress>f.end-1)continue;
      if(this.playerProgress<f.start+(this.data.cameraMode==='tunnel'?14:1)){
        if(this.data.cameraMode!=='tunnel'||this.playerProgress<f.start-40)continue;
        // A deliberate approach-side choice steers the ahead-of-runner camera
        // before it reaches the divider. Neutral approach keeps its last choice.
        const base=this.sample(this.playerProgress),heading=this.tangent(this.playerProgress),right=new THREE.Vector3(-heading.z,0,heading.x);
        const side=(player.x-base.x)*right.x+(player.z-base.z)*right.z;if(Math.abs(side)<.8)continue;
        const peek=f.start+Math.min(36,(f.end-f.start)/3),centre=this.sample(peek);
        let best=-1,score=-Infinity;
        for(let i=0;i<f.paths.length;i++){const offset=this.sampleFork(f.paths[i],peek,this.point).sub(centre).dot(right)*Math.sign(side);if(offset>score){score=offset;best=i;}}
        if(best>=0)f.choice=best;continue;
      }
      let best=f.choice,score=Infinity;
      for(let i=0;i<f.paths.length;i++){
        this.sampleFork(f.paths[i],this.playerProgress,this.point);
        // Jump height must not turn a low-bank choice into a high-rail choice.
        const distance=Math.hypot(player.x-this.point.x,player.z-this.point.z)+.12*Math.abs(player.y-this.point.y);
        const biased=distance+(i===f.choice?0:.6);
        if(biased<score){score=biased;best=i;}
      }
      f.choice=best;
    }
  }
  private advance(s:number,distance:number):number {
    for(const f of this.forks){
      if(f.end<=s)continue;
      const approach=Math.max(0,f.start-s);if(distance<=approach)return s+distance;
      distance-=approach;s=Math.max(s,f.start);f.locked=true;
      const path=f.paths[Math.max(0,f.choice)];if(f.choice<0)f.choice=0;
      const at=mapDistance(path.progress,path.lengths,s),remaining=path.lengths[path.lengths.length-1]-at;
      if(distance<=remaining)return mapDistance(path.lengths,path.progress,at+distance);
      distance-=remaining;s=f.end;
    }
    return s+distance;
  }
  shelterCameraWeight(s:number):number {
    let weight=0;
    for(const room of this.shelters)weight=Math.max(weight,smooth((s-room.entry+48)/20)*(1-smooth((s-room.exit)/16)));
    return weight;
  }
  get releaseCameraWeight():number {
    const a=this.actors[this.stage],staged=this.data.releases?.[a.index];if(!a.index&&!staged)return this.data.openingDrop&&a.drop>0?1:Math.min(1,a.reveal);
    if(a.phase==='waiting'&&(a.drop>0||this.flies(a)))return smooth((this.playerProgress-(staged?a.cue-12:this.shelters[a.index-1].exit+2))/12);
    if(a.phase==='dropping')return 1;
    return Math.min(1,a.reveal);
  }
  /** A rock that is to burst out of somewhere is out of sight until it moves: the runner may pass its hiding place.
   * After a retry beyond its cue it waits on the open road instead, and starts from there like any other. */
  burstsOut(a:ChaseBoulder):boolean {return a.rolling&&a.trigger===a.cue;}
  /** After a retry beyond its cue nobody throws it again: it waits on the road like any other. */
  private flies(a:ChaseBoulder):boolean {return a.hand!==null&&a.trigger===a.cue;}
  private visible(a:ChaseBoulder):boolean {
    return a.phase!=='gone'&&!((this.burstsOut(a)||this.flies(a))&&a.phase==='waiting')&&
      (a.phase==='dropping'&&this.flies(a)||Math.abs(a.progress-this.playerProgress)<(this.data.drawDistance??160));
  }
  /** Upright, and looking down the road from this station: +Z of the stone is its face. */
  private faceRoad(s:number,out:THREE.Quaternion,rolled=0):void {
    this.tangentBoulder(s,this.direction);out.setFromAxisAngle(this.axis.set(0,1,0),Math.atan2(this.direction.x,this.direction.z));
    if(rolled)out.premultiply(this.turn.setFromAxisAngle(this.axis.set(this.direction.z,0,-this.direction.x),rolled));
  }
  private place(a:ChaseBoulder):void {
    this.sampleBoulder(a.progress,a.stone.mesh.position).y+=a.stone.r+a.drop;
  }
  private collision(a:ChaseBoulder):void {
    const r=a.stone.r;this.point.copy(a.stone.mesh.position);this.point.y-=r*.06;
    a.stone.box.setFromCenterAndSize(this.point,this.boxSize.set(r*1.55,r*1.9,r*1.55));
  }
  private crushVolume(a:ChaseBoulder):void {
    this.boxSize.setScalar(a.stone.r*2);
    a.crushBox.setFromCenterAndSize(a.stone.mesh.position,this.boxSize);
    this.previousCrushBox.setFromCenterAndSize(a.previousPosition,this.boxSize);a.crushBox.union(this.previousCrushBox);
  }
  /** What the stone rolls over: its width to both sides of the way it took this step, whichever way that way points. */
  crushes(a:ChaseBoulder,box:THREE.Box3):boolean {
    if(a.crushBox.isEmpty()||!a.crushBox.intersectsBox(box))return false;
    const from=a.previousPosition,to=a.stone.mesh.position,dx=to.x-from.x,dz=to.z-from.z,run=dx*dx+dz*dz;
    const t=run>1e-9?THREE.MathUtils.clamp((((box.min.x+box.max.x)/2-from.x)*dx+((box.min.z+box.max.z)/2-from.z)*dz)/run,0,1):1;
    const x=from.x+dx*t,z=from.z+dz*t;
    return Math.hypot(Math.max(box.min.x-x,0,x-box.max.x),Math.max(box.min.z-z,0,z-box.max.z))<=a.stone.r;
  }
  private jam(a:ChaseBoulder,event=true):void {
    const r=a.stone.r;a.phase='jammed';a.speed=0;a.drop=0;a.settle=0;this.place(a);a.jamRotation.copy(a.stone.mesh.quaternion);a.stone.box.makeEmpty();
    if(a.faced)this.faceRoad(a.progress,a.restRotation);
    a.jamBox.setFromCenterAndSize(a.stone.mesh.position,this.boxSize.set(r*1.45,r*1.9,r*1.45));
    if(event&&a.breaks>0)this.events.push({kind:'gate',actor:a}); // (gone at once: the road gave way under it, and no door was hit)
  }
  beginCameraRun(index:number,eye:THREE.Vector3,view:THREE.Vector3):BoulderCameraRun|null {
    const actor=this.actors[index];
    if(!actor||!['chasing','dropping'].includes(actor.phase)||this.cameraRun)return null;
    this.tangentBoulder(actor.progress,this.direction);
    this.cameraRun=new BoulderCameraRun(index,actor.stone.mesh.position,this.direction,eye,view,actor.stone.r,actor.speed||actor.pace);
    actor.phase='camera-run';actor.stone.box.makeEmpty();actor.crushBox.makeEmpty();return this.cameraRun;
  }
  /** Applied only on a retry, never as rubber-banding during the chase. */
  speedScale(section=this.stage):number {return 1-.04*Math.min(5,Math.max(0,this.sectionDeaths[section]-2));}
  recordDeath(respawn:THREE.Vector3):void {
    const section=this.shelters.filter(r=>this.project(respawn)>=r.entry).length;this.sectionDeaths[section]++;
  }
  consumeLightning():boolean {const pending=this.lightningPending;this.lightningPending=false;return pending;}
  /** The editor can replace an entire world while the stone is moving.
   * Continue an unchanged pursuit on the new stone meshes and wall boxes.
   * A changed route starts with the normal head start at the rider. */
  inheritPlaytestState(old:BoulderChase | undefined, rider:THREE.Vector3):boolean {
    if (!old || JSON.stringify(this.data)!==JSON.stringify(old.data) ||
        this.actors.some((a,i)=>a.start!==old.actors[i]?.start)) {
      this.reset(rider,true);
      return false;
    }
    this.stage=old.stage;
    this.playerProgress=old.playerProgress;
    this.lightningPending=old.lightningPending;
    this.lightningSpent=old.lightningSpent;
    this.overtakenSeconds=old.overtakenSeconds;
    this.cameraRun=old.cameraRun;
    this.forks.forEach((f,i)=>{
      f.choice=old.forks[i].choice;
      f.locked=old.forks[i].locked;
    });
    this.actors.forEach((a,i)=>{
      const source=old.actors[i];
      this.sectionDeaths[i]=old.sectionDeaths[i];
      const {pace,trigger,progress,speed,phase,drop,verticalSpeed,release,settle,reveal,aloft,stuck}=source;
      Object.assign(a,{pace,trigger,progress,speed,phase,drop,verticalSpeed,release,settle,reveal,aloft,stuck});
      a.jamBox.copy(source.jamBox);
      a.crushBox.copy(source.crushBox);
      a.jamRotation.copy(source.jamRotation);
      a.restRotation.copy(source.restRotation);
      a.previousPosition.copy(source.previousPosition);
      const stone=a.stone, before=source.stone;
      stone.mesh.position.copy(before.mesh.position);
      stone.mesh.quaternion.copy(before.mesh.quaternion);
      stone.mesh.visible=before.mesh.visible;
      stone.box.copy(before.box);
      stone.dir=before.dir;
      stone.speed=before.speed;
      stone.crushed=before.crushed;
    });
    return true;
  }

  reset(spawn:THREE.Vector3,hard=false):void {
    if(hard)this.sectionDeaths.fill(0);
    this.cameraRun=null;
    this.overtakenSeconds=0;this.lightningPending=this.lightningSpent=false;
    this.events.length=0;this.playerProgress=this.project(spawn);this.stage=this.shelters.filter(r=>this.playerProgress>=r.entry).length;
    for(const fork of this.forks){fork.choice=-1;fork.locked=false;}this.chooseForks(spawn);
    for(const a of this.actors){
      a.progress=a.start;a.speed=0;a.aloft=a.stuck=0;a.drop=a.hang;a.verticalSpeed=0;a.release=a.delay;a.reveal=0;a.settle=0;
      a.phase='waiting';a.stone.box.makeEmpty();a.crushBox.makeEmpty();a.jamBox.makeEmpty();if(a.faced)this.faceRoad(a.start,a.stone.mesh.quaternion,a.turned);else a.stone.mesh.quaternion.identity();a.stone.speed=0;
      if(a.index<this.stage){a.progress=a.end;this.jam(a,false);if(a.faced)a.settle=Math.max(.65,a.turns);if(a.breaks<Infinity){a.phase='gone';a.jamBox.makeEmpty();}}
      else if(a.index===this.stage&&!this.sheltered&&!(this.data.releases?.[a.index]&&this.playerProgress<a.cue)){
        a.progress=Math.min(a.end,Math.max(a.hand?this.shelters[a.index-1]?.exit??0:a.start,this.playerProgress-this.data.headStart));a.trigger=this.playerProgress+5;a.drop=!a.index&&this.data.openingDrop&&this.playerProgress<=a.start+this.data.headStart+1?13:0;a.release=.65;
        if(this.playerProgress>this.finish+1)a.phase='gone';
      }else a.trigger=a.cue;
      a.pace=this.paceOf(a);
      for(const fork of this.forks)if(a.progress>=fork.start&&a.progress<=fork.end)fork.locked=true;
      this.place(a);a.stone.mesh.visible=this.visible(a);
    }
  }
  update(dt:number,player:{x:number;y:number;z:number}):boolean {
    this.events.length=0;if(dt<=0)return false;this.playerProgress=this.project(player);
    while(this.stage<this.shelters.length&&this.playerProgress>=this.shelters[this.stage].entry){
      const old=this.actors[this.stage];if(!['jammed','gone'].includes(old.phase))old.phase='retiring';old.stone.box.makeEmpty();this.stage++;
    }
    this.chooseForks(player);
    let began=false;
    for(const a of this.actors){
      const mesh=a.stone.mesh;a.previousPosition.copy(mesh.position);a.crushBox.makeEmpty();
      a.reveal=Math.max(0,a.reveal-dt);a.stone.box.makeEmpty();
      if(a.phase==='camera-run'&&this.cameraRun){
        mesh.visible=true;this.cameraRun.update(dt,mesh);a.progress=this.project(mesh.position);a.speed=this.cameraRun.hit?0:a.pace;continue;
      }
      if(a.phase==='gone'){mesh.visible=false;continue;}
      mesh.visible=this.visible(a);
      if(a.phase==='waiting'){
        this.place(a);
        if(a.index===this.stage&&this.playerProgress>a.trigger){
          a.release-=dt;
          if(a.release<=0){a.phase=a.drop>0||this.flies(a)?'dropping':'chasing';a.verticalSpeed=0;if(this.burstsOut(a))a.speed=a.pace;began=true;if(a.phase==='dropping')this.events.push({kind:'release',actor:a});else this.collision(a);
            // (it is in the hand now, and nothing breaks yet where it will come down)
            if(this.flies(a))mesh.position.copy(a.hand!);}
        }continue;
      }
      if(a.phase==='dropping'&&this.flies(a)){
        // One long arc: it hangs a little, as a heavy thing does that has been thrown far, and is on the road at the very end.
        a.aloft=Math.min(a.flight,a.aloft+dt);this.place(a);const land=this.point.copy(mesh.position),t=a.aloft,left=a.flight-t,hand=a.hand!;
        mesh.position.lerpVectors(hand,land,t/a.flight);mesh.position.y+=THROW_GRAVITY/2*t*left;
        this.tangentBoulder(a.progress,this.direction);this.axis.set(this.direction.z,0,-this.direction.x);mesh.rotateOnWorldAxis(this.axis,a.pace*dt/a.stone.r);
        if(left<=0){this.place(a);if(!this.sheltered)this.collision(a);this.crushVolume(a);a.phase='chasing';a.speed=a.pace;a.stone.speed=a.speed;a.reveal=1.2;this.events.push({kind:'land',actor:a});}continue;
      }
      if(a.phase==='dropping'){
        a.verticalSpeed+=36*dt;a.drop=Math.max(0,a.drop-a.verticalSpeed*dt);this.place(a);
        if(!this.sheltered)this.collision(a);this.crushVolume(a);
        if(a.drop===0){a.phase='chasing';a.speed=a.pace;a.stone.speed=a.speed;a.reveal=1.2;this.events.push({kind:'land',actor:a});}continue;
      }
      if(a.phase==='jammed'){
        a.stuck+=dt;if(a.stuck>=a.breaks){a.phase='gone';a.jamBox.makeEmpty();mesh.visible=false;continue;}
        a.settle=Math.min(Math.max(.65,a.turns),a.settle+dt);this.place(a);
        mesh.quaternion.copy(a.jamRotation);if(a.faced)mesh.quaternion.slerp(a.restRotation,smooth(a.settle/a.turns));
        if(a.settle<.65){
          this.tangentBoulder(a.progress,this.direction);mesh.position.addScaledVector(this.direction,Math.sin(a.settle*28)*Math.exp(-a.settle*10)*.16);
        }continue;
      }
      if(a.phase==='falling'){
        a.verticalSpeed+=24*dt;mesh.position.y-=a.verticalSpeed*dt;
        this.tangentBoulder(a.progress,this.direction);mesh.position.addScaledVector(this.direction,a.speed*dt*.65);
        this.axis.set(this.direction.z,0,-this.direction.x);mesh.rotateOnWorldAxis(this.axis,a.speed*dt/a.stone.r);
        if(a.verticalSpeed>70){a.phase='gone';mesh.visible=false;}continue;
      }
      // Commit to an authored pace. Proximity to the runner never applies brakes.
      if(this.paceKeys[a.index].length)a.pace=this.paceOf(a);
      const target=a.phase==='retiring'?Math.max(40,a.pace):a.pace;
      a.speed=Math.min(target,a.speed+12*dt);
      a.progress=Math.min(a.end,this.advance(a.progress,a.speed*dt));a.drop=0;this.place(a);
      this.tangentBoulder(a.progress,this.direction);this.axis.set(this.direction.z,0,-this.direction.x);
      this.turn.setFromAxisAngle(this.axis,mesh.position.distanceTo(a.previousPosition)/a.stone.r);mesh.quaternion.premultiply(this.turn);a.stone.speed=a.speed;
      if(a.phase==='chasing'&&!this.sheltered)this.collision(a);this.crushVolume(a);
      if(a.progress>=a.end){
        a.stone.box.makeEmpty();
        if(a.index<this.shelters.length)this.jam(a);
        else{a.phase='falling';a.verticalSpeed=0;}
      }
    }
    const pursuer=this.actors[this.stage];
    const passed=!this.sheltered&&!['waiting','dropping','retiring','camera-run'].includes(pursuer.phase)&&pursuer.progress>this.playerProgress+pursuer.stone.r+2;
    this.overtakenSeconds=passed?this.overtakenSeconds+dt:0;
    if(this.overtakenSeconds>=3&&!this.lightningSpent){this.lightningSpent=this.lightningPending=true;}
    return began;
  }
}

/** Ahead-of-runner camera. Its horizontal frame comes from the route, so
 * lateral route selection never flips the shot or changes the input basis.
 * In a side view (`sideView`) the stick is read in the picture instead, as
 * under the ordinary side camera: a grip, a wall kick or a ladder is pushed
 * to where it stands on the screen. */
export class BoulderChaseCamera {
  private readonly forward=new THREE.Vector3(0,0,-1);
  private readonly origin=new THREE.Vector3();
  private readonly ahead=new THREE.Vector3();
  private readonly eye=new THREE.Vector3();
  private readonly aim=new THREE.Vector3();
  private readonly look=new THREE.Vector3();
  readonly control=new THREE.Vector3();

  update(camera:THREE.PerspectiveCamera,chase:BoulderChase,subject:THREE.Vector3,speed:number,
    dt:number,snap:boolean,bounds?:THREE.Box3|null,sideView=false):void {
    const tunnel=chase.data.cameraMode==='tunnel',s=chase.project(subject);
    // An authored camera floor also carries a shot over ledges and rollers that the stone bounds across.
    const floorPath=tunnel||!!chase.data.shots&&!!chase.data.cameraPath;
    const sample=(at:number,out:THREE.Vector3)=>floorPath?chase.sampleCamera(at,out):chase.sample(at,out);
    const floor=sample(s,this.origin).y;
    sample(s+(tunnel?10:18),this.ahead);sample(s-(tunnel?4:8),this.look);
    this.ahead.sub(this.look).setY(0).normalize();
    this.forward.lerp(this.ahead,snap?1:1-Math.exp(-5*dt)).normalize();
    if(sideView)this.control.set(0,0,-1);else this.control.copy(this.forward).negate();
    const narrow=Math.max(0,1.35-camera.aspect),shot=chase.shotAt(s);
    if(shot){this.film(camera,shot,subject,floor,narrow,dt,snap,bounds);return;}
    const refuge=chase.shelterCameraWeight(s),release=chase.releaseCameraWeight;
    const distance=THREE.MathUtils.lerp(THREE.MathUtils.lerp((tunnel?25.5:32)+THREE.MathUtils.clamp((Math.abs(speed)-12)*.28,0,tunnel?2.5:6)+narrow*(tunnel?5:12),(tunnel?15:18)+narrow*5,refuge),(tunnel?30:44)+narrow*(tunnel?4:8),release);
    let height=THREE.MathUtils.lerp(THREE.MathUtils.lerp((tunnel?7.2:9.5)+narrow*(tunnel?2:5)+THREE.MathUtils.clamp(subject.y-floor,0,tunnel?5:10)*(tunnel?.35:.72),5.7,refuge),(tunnel?10:14)+narrow*2,release);
    // See the choice over the low nose before committing to either bore.
    // Refuge and falling-stone shots keep their own enclosed framing.
    if(tunnel){
      const approach=Math.max(0,...chase.forks.map(f=>smooth((s-f.start+32)/16)*(1-smooth((s-f.start-36)/24))));
      const middle=chase.sample(s,this.look),lateral=Math.hypot(subject.x-middle.x,subject.z-middle.z);
      const peekHeight=12+2*(1-smooth((lateral-.5)/1.5))+narrow;
      height=THREE.MathUtils.lerp(height,peekHeight,approach*(1-refuge)*(1-release));
    }
    const shelter=chase.shelters.find(room=>s>=room.entry-48&&s<=room.exit+16);
    const eyeFloor=shelter?THREE.MathUtils.lerp(floor,chase.sample(shelter.entry,this.look).y,refuge*(1-release)):floor;
    this.eye.copy(this.origin).lerp(subject,.58).addScaledVector(this.forward,distance);
    this.eye.y=eyeFloor+height;
    if(tunnel){sample(s+distance,this.eye);this.eye.y+=height;this.eye.x+=(subject.x-this.origin.x)*.2;this.eye.z+=(subject.z-this.origin.z)*.2;}
    // Aim down-course so the escape path occupies more of the lower frame.
    // Tight refuge framing blends back before either camera enters the gate.
    const lookAhead=tunnel?THREE.MathUtils.lerp(THREE.MathUtils.lerp(10.5,4.7,refuge),7,release):3.5;
    this.aim.copy(this.origin).lerp(subject,Math.min(1,camera.aspect/.95)).addScaledVector(this.forward,lookAhead);this.aim.y=floor+THREE.MathUtils.lerp(1.6+Math.max(0,subject.y-floor)*.2,7.5,release);
    const k=snap?1:1-Math.exp(-9*dt);
    camera.position.lerp(this.eye,k);
    // Translation and route yaw supply damping without jump-induced pitch lag.
    camera.up.set(0,1,0);camera.lookAt(this.aim);
    camera.fov=(tunnel?50:48)+14*release;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    this.fit(camera,bounds);
  }
  /** The authored shot: the same course frame and damping, with the keyframed lens. */
  private film(camera:THREE.PerspectiveCamera,shot:ResolvedShot,subject:THREE.Vector3,floor:number,narrow:number,
    dt:number,snap:boolean,bounds?:THREE.Box3|null):void {
    const jump=THREE.MathUtils.clamp(subject.y-floor,-10,10),angle=THREE.MathUtils.degToRad(shot.orbit);
    this.look.copy(this.forward).applyAxisAngle(THREE.Object3D.DEFAULT_UP,angle);
    this.eye.copy(this.origin).lerp(subject,.58).addScaledVector(this.look,shot.distance*(1+narrow*.35));
    this.eye.y=floor+shot.height+narrow*3+jump*.72;
    this.aim.copy(this.origin).lerp(subject,Math.min(1,camera.aspect/.95)).addScaledVector(this.forward,shot.lead);
    this.aim.y=floor+shot.lift+(jump>0?jump*.2:jump*.8);
    camera.position.lerp(this.eye,snap?1:1-Math.exp(-9*dt));
    camera.up.set(0,1,0);camera.lookAt(this.aim);
    camera.fov=shot.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    this.fit(camera,bounds);
  }
  private fit(camera:THREE.PerspectiveCamera,bounds?:THREE.Box3|null):void {
    if(bounds&&!bounds.isEmpty()){
      let max=0;
      for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
        this.ahead.set(x,y,z).project(camera);max=Math.max(max,Math.abs(this.ahead.x)/.86,Math.abs(this.ahead.y)/.86);
      }
      if(max>1){camera.position.sub(this.aim).multiplyScalar(Math.min(1.6,max)).add(this.aim);camera.lookAt(this.aim);camera.updateMatrixWorld();}
    }
  }
}
