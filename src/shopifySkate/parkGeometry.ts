import {BufferAttribute, BufferGeometry, Mesh, Triangle, Vector3} from 'three';

interface Face {
  mesh: Mesh; index: number; ids: number[]; normal: Vector3; y: number;
  neighbours: number[];
}
export interface ParkTransition { source: Mesh; mesh: Mesh; paths: Vector3[][] }

const edgeKey = (a: number, b: number) => a < b ? a + ',' + b : b + ',' + a;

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
export function mapParkTransitions(group: Mesh[], hinted: boolean): ParkTransition[] {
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
  const visited=new Set<number>(), flagged=new Map<Mesh,Set<number>>(), rims=new Map<Mesh,Vector3[][]>();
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
    const boundary=new Map<number,Set<number>>();
    const connect=(a:number,b:number)=>{let n=boundary.get(a);if(!n)boundary.set(a,n=new Set());n.add(b);};
    const owners=new Set<Mesh>();
    for(const id of component){
      const face=faces[id];owners.add(face.mesh);

      if(face.normal.y>.78)continue;
      for(let e=0;e<3;e++){
        const ia=face.ids[e],ib=face.ids[(e+1)%3],a=positions[ia],b=positions[ib],c=positions[face.ids[(e+2)%3]];
        const length=Math.hypot(a.x-b.x,a.z-b.z);
        if(length<.035 || Math.abs(b.y-a.y)>.05+length*.24 || (a.y+b.y)/2<c.y+.015)continue;
        const neighbours=edges.get(edgeKey(ia,ib))!;
        if(neighbours.some(k=>k!==id&&face.neighbours.includes(k)))continue;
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
    if(!hinted&&!hasRunIn(component,faces,positions,paths))continue;
    for(const id of component){const f=faces[id];let selected=flagged.get(f.mesh);
      if(!selected)flagged.set(f.mesh,selected=new Set());selected.add(f.index);}
    for(const mesh of owners){let list=rims.get(mesh);if(!list)rims.set(mesh,list=[]);list.push(...paths);}
  }
  const result:ParkTransition[]=[];
  for(const mesh of group){
    const selected=flagged.get(mesh);if(!selected)continue;
    const geometry=mesh.geometry,idx=geometry.index!;
    let transition=mesh;
    if(selected.size*3!==idx.count){
      const ramp:number[]=[],rest:number[]=[];
      for(let i=0;i<idx.count;i+=3)(selected.has(i)?ramp:rest).push(idx.getX(i),idx.getX(i+1),idx.getX(i+2));
      const part=new BufferGeometry();
      for(const [key,attr] of Object.entries(geometry.attributes))part.setAttribute(key,attr as BufferAttribute);
      part.setIndex(ramp);geometry.setIndex(rest);
      transition=new Mesh(part,mesh.material);
      transition.name=mesh.name;transition.position.copy(mesh.position);transition.quaternion.copy(mesh.quaternion);
      transition.scale.copy(mesh.scale);transition.userData={...mesh.userData};transition.updateMatrixWorld(true);
    }
    result.push({source:mesh,mesh:transition,paths:rims.get(mesh)??[]});
  }
  return result;
}
