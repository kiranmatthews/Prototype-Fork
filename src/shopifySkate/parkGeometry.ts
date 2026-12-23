import {Box3, BufferAttribute, BufferGeometry, Mesh, Triangle, Vector3} from 'three';
import {ExtendedTriangle} from 'three-mesh-bvh';
import {legacyParkTransitionReplay} from '../footMovementPolicy';
import {PARK_SLOPE_NORMAL_Y, PARK_WALL_NORMAL_Y, searchTree, unnamedStaticCollider} from './parkColliders';

interface Face {
  mesh: Mesh; index: number; ids: number[]; normal: Vector3; y: number;
  neighbours: number[];
}
export interface ParkTransition { source: Mesh; mesh: Mesh; paths: Vector3[][] }
/** A transition as one group measures it. `far` lists the gentle faces that
 * lie beyond the run-in of the group's own slopes, each by where it starts in
 * the mesh's index. */
interface MeasuredTransition extends ParkTransition { far: number[] }

/** The engine's wheels follow a transition from the face they are on to the
 * next around a bend, while the two normals agree by more than this.
 * tools/test-shopify-collision.mjs holds the figure to the engine's own. */
export const PARK_FOLLOWED_BEND = .25;
/** Two triangles that share an edge lie in one flat face where their normals
 * agree by more than this: within about a degree. */
const FLAT = .9998;
/** A transition keeps the gentle ground that leads to its slopes this far
 * from them, in the park's metres. */
const RUN_IN = 4;
/** The wheels feel for the next face of a transition half a metre below
 * them, at the park's scale. Gentle ground beyond a run-in stays a transition
 * where one lies no deeper than this under it, unless it lies in the
 * ground's own skin. */
const FEEL = .75, SKIN = .02;

const edgeKey = (a: number, b: number) => a < b ? a + ',' + b : b + ',' + a;

/** A mesh of some of another's triangles. The two share their vertices. */
function partOf(mesh: Mesh, indices: number[]): Mesh {
  const geometry = new BufferGeometry();
  for (const [key, attr] of Object.entries(mesh.geometry.attributes)) geometry.setAttribute(key, attr as BufferAttribute);
  geometry.setIndex(indices);
  const part = new Mesh(geometry, mesh.material);
  part.name = mesh.name; part.position.copy(mesh.position); part.quaternion.copy(mesh.quaternion);
  part.scale.copy(mesh.scale); part.userData = {...mesh.userData}; part.updateMatrixWorld(true);
  return part;
}

/** Confirm a board-width strip of progressively shallower support below a lip.
 * Rounded cables, pillars and decorative bevels also contain concave triangles. */
function hasRunIn(component:number[], faces:Face[], points:Vector3[], paths:Vector3[][]):boolean {
  const size=3, bins=new Map<string,Face[]>();
  for(const i of component){
    const f=faces[i];if(f.normal.y<.015)continue;
    const [a,b,c]=f.ids.map(j=>points[j]);
    for(let x=Math.floor(Math.min(a.x,b.x,c.x)/size);x<=Math.floor(Math.max(a.x,b.x,c.x)/size);x++)
      for(let z=Math.floor(Math.min(a.z,b.z,c.z)/size);z<=Math.floor(Math.max(a.z,b.z,c.z)/size);z++){
        const key=x+','+z;let list=bins.get(key);if(!list)bins.set(key,list=[]);list.push(f);
      }
  }
  function profile(x:number,z:number,lip:number,dx:number,dz:number){
    let count=0,firstY=lip,firstNormal=0,lastY=lip;
    for(const depth of [.18,.42,.75,1.15,1.7,2.5,3.6,5,7]){
      const px=x+dx*depth,pz=z+dz*depth;
      let height=-Infinity,ny=0;
      for(const f of bins.get(Math.floor(px/size)+','+Math.floor(pz/size))??[]){
        if(f.normal.x*dx+f.normal.z*dz<.12)continue;
        const [a,b,c]=f.ids.map(j=>points[j]);
        const test=(p:Vector3,q:Vector3)=>(q.z-p.z)*(px-p.x)-(q.x-p.x)*(pz-p.z);
        if(test(a,b)<-.0001||test(b,c)<-.0001||test(c,a)<-.0001)continue;
        const y=a.y-(f.normal.x*(px-a.x)+f.normal.z*(pz-a.z))/f.normal.y;
        if(y<=lastY+.08&&y>height){height=y;ny=f.normal.y;}
      }
      if(!Number.isFinite(height)){if(count)break;continue;}
      if(count++===0){firstY=height;firstNormal=ny;}
      lastY=height;
      if(count>=3&&depth>=.75&&lip-height>.55&&firstY-height>.24&&ny>firstNormal+.10)return true;
    }
    return false;
  }
  for(const path of paths){
    const stride=Math.max(1,Math.floor((path.length-1)/12));
    for(let i=1;i<path.length;i+=stride){
      const a=path[i-1],b=path[i],length=Math.hypot(b.x-a.x,b.z-a.z);if(length<.04)continue;
      const tx=(b.x-a.x)/length,tz=(b.z-a.z)/length,x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2;
      for(const sign of [-1,1]){
        const dx=-tz*sign,dz=tx*sign;
        if(profile(x,z,y,dx,dz)&&profile(x+tx*.42,z+tz*.42,y,dx,dz)&&profile(x-tx*.42,z-tz*.42,y,dx,dz))return true;
      }
    }
  }
  return false;
}

/** Rapier gets separate colliders for the materials on a single Blender object.
 * Weld their world-space edges for measurement only. Keep the real triangles,
 * indices and shading normals when separating a deck from its transition. */
export function mapParkTransitions(group: Mesh[], hinted: boolean): MeasuredTransition[] {
  const positions: Vector3[] = [], welded = new Map<string,number>();
  const faces: Face[] = [], edges = new Map<string,number[]>();
  for (const mesh of group) {
    const geometry = mesh.geometry, attr = geometry.getAttribute('position'), index = geometry.index!;
    const ids: number[] = [];
    for (let i=0; i<attr.count; i++) {
      const v = new Vector3().fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
      const key = [v.x,v.y,v.z].map(n=>Math.round(n*1000)).join(',');
      let id = welded.get(key);
      if (id===undefined) {id=positions.length; welded.set(key,id);positions.push(v);}
      ids.push(id);
    }
    for (let i=0; i<index.count; i+=3) {
      const corners=[ids[index.getX(i)],ids[index.getX(i+1)],ids[index.getX(i+2)]];
      const [a,b,c]=corners.map(k=>positions[k]);
      const normal=Triangle.getNormal(a,b,c,new Vector3());
      // Deck tops and undersides cannot transmit a wall's vert flag.
      if (normal.y < -.025 || normal.y > .995 || normal.lengthSq()<.5) continue;
      const fi=faces.length;
      faces.push({mesh,index:i,ids:corners,normal,y:(a.y+b.y+c.y)/3,neighbours:[]});
      for(let e=0;e<3;e++) {
        const key=edgeKey(corners[e],corners[(e+1)%3]);
        const owners=edges.get(key);
        if(owners)owners.push(fi);else edges.set(key,[fi]);
      }
    }
  }
  for(const owners of edges.values()) for(let i=0;i<owners.length;i++)for(let j=i+1;j<owners.length;j++){
    const a=faces[owners[i]], b=faces[owners[j]];
    const dot=a.normal.x*b.normal.x+a.normal.z*b.normal.z;
    if(dot<=0)continue;
    if(a.normal.dot(b.normal)<.62){
      // A rock quarter can have an upright riser followed by a shallow,
      // still-rising shelf and a second riser. Across their welded top edge
      // the dihedral is sharp, but the board is on one continuous uphill line.
      const low=a.y<b.y?a:b, high=low===a?b:a;
      const shared=low.ids.filter(k=>high.ids.includes(k));
      const aligned=dot > .65*Math.hypot(low.normal.x,low.normal.z)*Math.hypot(high.normal.x,high.normal.z);
      if(shared.length!==2 || !aligned || low.normal.y>.55 || high.normal.y<.75 || high.normal.y>.965 ||
          high.y<=Math.max(positions[shared[0]].y,positions[shared[1]].y)+.02)continue;
    }
    a.neighbours.push(owners[j]);b.neighbours.push(owners[i]);
  }
  /** The upper edges of linked faces that none of them continues: the rim a
   * board leaves by. `member` narrows the faces that count as continuing it. */
  const rimsOf=(component:number[],member?:Uint8Array):Vector3[][]=>{
    const boundary=new Map<number,Set<number>>();
    const connect=(a:number,b:number)=>{let n=boundary.get(a);if(!n)boundary.set(a,n=new Set());n.add(b);};
    for(const id of component){
      const face=faces[id];
      if(face.normal.y>.78)continue;
      for(let e=0;e<3;e++){
        const ia=face.ids[e],ib=face.ids[(e+1)%3],a=positions[ia],b=positions[ib],c=positions[face.ids[(e+2)%3]];
        const length=Math.hypot(a.x-b.x,a.z-b.z);
        if(length<.035 || Math.abs(b.y-a.y)>.05+length*.24 || (a.y+b.y)/2<c.y+.015)continue;
        const neighbours=edges.get(edgeKey(ia,ib))!;
        if(neighbours.some(k=>k!==id&&(!member||member[k])&&face.neighbours.includes(k)))continue;
        connect(ia,ib);connect(ib,ia);
      }
    }
    const paths:Vector3[][]=[];
    // Follow the physical rim through a bend. Stop at forks and open ends.
    const walk=(start:number,next:number)=>{
      const line=[positions[start]];let a=start,b=next;
      while(boundary.get(a)?.delete(b)){
        boundary.get(b)!.delete(a);line.push(positions[b]);
        const n=boundary.get(b)!;if(n.size!==1||b===start)break;
        a=b;b=n.values().next().value!;
      }
      if(line.length>1)paths.push(line);
    };
    for(const [a,ns] of boundary)if(ns.size!==2)for(const b of [...ns])walk(a,b);
    for(const [a,ns] of boundary)for(const b of [...ns])walk(a,b);
    return paths;
  };
  const visited=new Set<number>(), flagged=new Map<Mesh,Set<number>>(), rims=new Map<Mesh,Vector3[][]>();
  const measured:{component:number[];paths:Vector3[][]}[]=[], transition=new Uint8Array(faces.length);
  for(let i=0;i<faces.length;i++){
    if(visited.has(i))continue;
    const component=[i];visited.add(i);
    let lowest=Infinity,highest=-Infinity,steep=1,shallow=0,bendsIn=false;
    for(let j=0;j<component.length;j++){
      const face=faces[component[j]];
      steep=Math.min(steep,face.normal.y);shallow=Math.max(shallow,face.normal.y);
      for(const id of face.ids){lowest=Math.min(lowest,positions[id].y);highest=Math.max(highest,positions[id].y);}
      for(const k of face.neighbours){
        const other=faces[k];
        if(other.y>face.y+.002 && face.normal.y-other.normal.y>.012)bendsIn=true;
        if(!visited.has(k)){visited.add(k);component.push(k);}
      }
    }
    // A convex roof, upright building or handrail has no upward-steepening
    // run-in. Named surfaces can also be a short, planar launch bank.
    const curved=bendsIn && steep<.68 && shallow>.68 && highest-lowest>.45;
    if(!curved && !(hinted && steep<.88 && highest-lowest>.25))continue;
    const paths=rimsOf(component);
    if(!hinted&&!hasRunIn(component,faces,positions,paths))continue;
    measured.push({component,paths});
    for(const id of component)transition[id]=1;
  }
  // A wall is part of a transition only where a board can roll up onto it:
  // from a face of the transition below it, around a bend the wheels follow.
  // The walls a bowl is drawn with, the sides of a bank and the foot of a rock
  // link to a transition by their tops or their flanks. Left in it, each
  // offered a drop-in from the deck above and a ride straight down into
  // whatever stands against it, and a rock face could be ridden through.
  // A wall lies above the face that feeds it where its middle is the higher.
  // Within one flat wall the middles do not tell: the archive cuts the front
  // of a ramp as a fan, whose slivers lie beside each other. There the next
  // triangle is above where it rises from the edge the two share.
  const ridden=new Uint8Array(faces.length),climb:number[]=[];
  // A park of our own says which of its faces are such a wall (`climbed`: how many of the mesh's indices, from the first).
  // Read from the middles alone, one triangle of every four-cornered face stayed a plain wall where a lip rises or falls.
  for(let i=0;i<faces.length;i++)if(transition[i]&&(faces[i].normal.y>PARK_WALL_NORMAL_Y||faces[i].index<((faces[i].mesh.userData.climbed as number|undefined)??0))){ridden[i]=1;climb.push(i);}
  const along=new Vector3(),apex=new Vector3();
  for(let at=0;at<climb.length;at++){
    const face=faces[climb[at]],wall=face.normal.y<=PARK_WALL_NORMAL_Y;
    for(let e=0;e<3;e++){
      const ia=face.ids[e],ib=face.ids[(e+1)%3],a=positions[ia];
      for(const k of edges.get(edgeKey(ia,ib))!){
        const next=faces[k];
        if(!transition[k]||ridden[k])continue;
        const bend=next.normal.dot(face.normal);
        let above=next.y>face.y+.002&&bend>PARK_FOLLOWED_BEND;
        if(!above&&wall&&bend>FLAT){
          along.subVectors(positions[ib],a);
          apex.subVectors(positions[next.ids.find(id=>id!==ia&&id!==ib)!],a);
          above=apex.y-along.y*apex.dot(along)/along.lengthSq()>.002;
        }
        if(!above)continue;
        ridden[k]=1;climb.push(k);
      }
    }
  }
  // The run-in of a transition's slopes, measured from the middle of a gentle
  // face to the slope it is linked to over the ground, so that a wide face
  // counts as a narrow one does. What lies beyond it is for the park to judge.
  const away=new Float64Array(faces.length).fill(Infinity),slopeOf=new Int32Array(faces.length),spread:number[]=[];
  for(let i=0;i<faces.length;i++)if(ridden[i]&&faces[i].normal.y<=PARK_SLOPE_NORMAL_Y){away[i]=0;slopeOf[i]=i;spread.push(i);}
  const slope=new Triangle(),middle=new Vector3(),nearest=new Vector3();
  for(let at=0;at<spread.length;at++){
    const i=spread[at],[a,b,c]=faces[slopeOf[i]].ids.map(k=>positions[k]);
    slope.set(a,b,c);
    for(const k of faces[i].neighbours){
      if(!ridden[k]||!away[k])continue;
      const [p,q,r]=faces[k].ids.map(id=>positions[id]);
      middle.copy(p).add(q).add(r).multiplyScalar(1/3);
      const distance=middle.distanceTo(slope.closestPointToPoint(middle,nearest));
      if(distance<away[k]&&distance<=RUN_IN){away[k]=distance;slopeOf[k]=slopeOf[i];spread.push(k);}
    }
  }
  const beyond=new Map<Mesh,Set<number>>();
  for(const {component,paths} of measured){
    const kept=component.filter(id=>ridden[id]);
    if(!kept.length)continue;
    const rim=kept.length===component.length?paths:rimsOf(kept,ridden);
    const owners=new Set<Mesh>();
    for(const id of kept){
      const f=faces[id];owners.add(f.mesh);
      let selected=flagged.get(f.mesh);if(!selected)flagged.set(f.mesh,selected=new Set());
      selected.add(f.index);
      if(away[id]<=RUN_IN)continue;
      let far=beyond.get(f.mesh);if(!far)beyond.set(f.mesh,far=new Set());
      far.add(f.index);
    }
    for(const mesh of owners){let list=rims.get(mesh);if(!list)rims.set(mesh,list=[]);list.push(...rim);}
  }
  const result:MeasuredTransition[]=[];
  for(const mesh of group){
    const selected=flagged.get(mesh);if(!selected)continue;
    const geometry=mesh.geometry,idx=geometry.index!,far=beyond.get(mesh);
    let transition=mesh,starts=far?[...far]:[];
    if(selected.size*3!==idx.count){
      const ramp:number[]=[],rest:number[]=[];
      starts=[];
      for(let i=0;i<idx.count;i+=3){
        if(far?.has(i))starts.push(ramp.length);
        (selected.has(i)?ramp:rest).push(idx.getX(i),idx.getX(i+1),idx.getX(i+2));
      }
      geometry.setIndex(rest);
      transition=partOf(mesh,ramp);
    }
    result.push({source:mesh,mesh:transition,paths:rims.get(mesh)??[],far:starts});
  }
  return result;
}

/** How far the triangle `a`, `b`, `c` lies above `p`, where it is over it. */
function above(p: Vector3, a: Vector3, b: Vector3, c: Vector3): number {
  const span=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
  if(Math.abs(span)<1e-9)return NaN;
  const u=((b.z-c.z)*(p.x-c.x)+(c.x-b.x)*(p.z-c.z))/span,v=((c.z-a.z)*(p.x-c.x)+(a.x-c.x)*(p.z-c.z))/span,w=1-u-v;
  return u<0||v<0||w<0?NaN:u*a.y+v*b.y+w*c.y-p.y;
}

/** The middle of a triangle, then a place towards each corner and each edge. */
function sample({a,b,c}: Triangle, points: Vector3[]): Vector3[] {
  const middle=points[0].copy(a).add(b).add(c).multiplyScalar(1/3);
  points[1].copy(middle).lerp(a,.9);points[2].copy(middle).lerp(b,.9);points[3].copy(middle).lerp(c,.9);
  points[4].copy(a).add(b).multiplyScalar(.5).lerp(middle,.1);
  points[5].copy(b).add(c).multiplyScalar(.5).lerp(middle,.1);
  points[6].copy(c).add(a).multiplyScalar(.5).lerp(middle,.1);
  return points;
}

/** Gentle ground is part of a transition only as the way onto a slope. A
 * seabed that rises into a bank somewhere is otherwise one transition from
 * shore to shore, and on a transition the wheels follow nothing else: every
 * rock standing in it was ridden through.
 * The ground beyond a run-in still stays where a transition comes through it
 * or lies just under it. A rock that is itself a transition can dip under
 * the seabed, and the seabed over it has to be the first thing the wheels
 * find, or they follow the rock down through it.
 * Takes the transitions of every collider of a park, and gives the ground it
 * releases back to the collider it came from. */
function releaseFarGround(transitions: MeasuredTransition[]): ParkTransition[] {
  const corners=(mesh:Mesh,i:number,p:Vector3,q:Vector3,r:Vector3)=>{
    const attr=mesh.geometry.getAttribute('position'),index=mesh.geometry.index!;
    p.fromBufferAttribute(attr,index.getX(i)).applyMatrix4(mesh.matrixWorld);
    q.fromBufferAttribute(attr,index.getX(i+1)).applyMatrix4(mesh.matrixWorld);
    r.fromBufferAttribute(attr,index.getX(i+2)).applyMatrix4(mesh.matrixWorld);
  };
  // What every fixed transition holds on to: its slopes, and the gentle
  // ground within their run-in. A moving collider carries its transition
  // with it, as it was measured.
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),held:number[]=[];
  for(const {mesh,far} of transitions){
    if(mesh.userData.solidDynamic===true)continue;
    const beyond=new Set(far);
    for(let i=0;i<mesh.geometry.index!.count;i+=3){
      if(beyond.has(i))continue;
      corners(mesh,i,a,b,c);
      held.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    }
  }
  const tree=searchTree(held);
  // A face that shares an edge with the ground does not come through it:
  // the ground is tried a little short of its own edges.
  const face=new Triangle(),inner=new ExtendedTriangle(),reach=new Box3();
  const places=Array.from({length:7},()=>new Vector3()),others=Array.from({length:7},()=>new Vector3());
  const lies=(depth:number)=>depth>SKIN&&depth<=FEEL;
  const beneath={
    intersectsBounds:(bounds:Box3)=>bounds.intersectsBox(reach),
    intersectsTriangle:(other:ExtendedTriangle)=>other.intersectsTriangle(inner)||
      sample(other,others).some(point=>lies(above(point,face.a,face.b,face.c)))||
      places.some(point=>lies(-above(point,other.a,other.b,other.c))),
  };
  const result:ParkTransition[]=[];
  for(const {source,mesh,paths,far} of transitions){
    const released=new Set<number>();
    if(mesh.userData.solidDynamic!==true)for(const i of far){
      corners(mesh,i,face.a,face.b,face.c);
      reach.makeEmpty().expandByPoint(face.a).expandByPoint(face.b).expandByPoint(face.c);reach.min.y-=FEEL;
      const middle=sample(face,places)[0];
      for(const [corner,short] of [[face.a,inner.a],[face.b,inner.b],[face.c,inner.c]])
        short.copy(corner).lerp(middle,Math.min(.1,.05/Math.max(1e-6,corner.distanceTo(middle))));
      inner.needsUpdate=true;
      if(!tree?.shapecast(beneath))released.add(i);
    }
    if(!released.size){result.push({source,mesh,paths});continue;}
    const index=mesh.geometry.index!,kept:number[]=[],ground:number[]=[];
    for(let i=0;i<index.count;i+=3)(released.has(i)?ground:kept).push(index.getX(i),index.getX(i+1),index.getX(i+2));
    if(mesh===source){
      // Nothing but ground: the collider stays as it was imported.
      if(!kept.length)continue;
      source.geometry.setIndex(ground);
      result.push({source,mesh:partOf(source,kept),paths});
      continue;
    }
    source.geometry.setIndex([...Array.from(source.geometry.index!.array),...ground]);
    mesh.geometry.setIndex(kept);
    if(kept.length)result.push({source,mesh,paths});
  }
  tree?.geometry.dispose();
  return result;
}

/** Measure a park: the transitions of each group of colliders drawn as one
 * object, `hinted` where the archive names it a ramp. */
export function mapPark(groups: Iterable<{meshes: Mesh[]; hinted: boolean}>): ParkTransition[] {
  const measured:MeasuredTransition[]=[];
  // A collider handle is unique per material, even on the same object.
  // Measure unnamed static pieces together so the globe's run-in and LED
  // wall can share an edge. Only welded neighbours can form a transition.
  const unnamed:Mesh[]=[], joinUnnamed=!legacyParkTransitionReplay();
  for(const {meshes,hinted} of groups){
    if(joinUnnamed && !hinted && meshes.every(unnamedStaticCollider)){
      unnamed.push(...meshes);
    }else measured.push(...mapParkTransitions(meshes,hinted));
  }
  if(unnamed.length)measured.push(...mapParkTransitions(unnamed,false));
  return releaseFarGround(measured);
}
