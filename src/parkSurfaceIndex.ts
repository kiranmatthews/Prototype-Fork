import {Box3, Matrix4, Mesh, Raycaster, Triangle, Vector3, type Object3D, type Plane} from 'three';

import { legacyGeometryReplay, legacyParkTransitionReplay } from './footMovementPolicy';
import { PARK_BODY, unnamedStaticCollider } from './shopifySkate/parkColliders';
import { copingPlane } from './vertHangPlane';

export interface ParkWallFace {
  mesh: Mesh; normal: Vector3; point: Vector3; x: number; z: number; t: number;
}

const CELL=16;
/** A deck this close over the chest has the body inside the solid it belongs to: under it there is no room to stand. */
const SUNK=1.6;
const skin=(normal:Vector3,half:{x:number;z:number})=>.025+(legacyGeometryReplay()
  ? Math.abs(normal.x)*half.x+Math.abs(normal.z)*half.z : Math.hypot(normal.x*half.x,normal.z*half.z));

/** The imported parks contain a thousand independent Rapier colliders. Keep
 * camera, hand and wall queries on the actual triangles in the rider's area. */
export class ParkSurfaceIndex {
  private cells=new Map<string,Mesh[]>();
  private global:Mesh[]=[];
  private dynamic:Mesh[]=[];
  private cache=new Map<string,Mesh[]>();
  private ray=new Raycaster();
  private localBox=new Box3();
  private clearance=new Box3();
  private inverse=new Matrix4();
  private triangle=new Triangle();
  private origin=new Vector3();
  private dir=new Vector3();
  private down=new Vector3(0,-1,0);
  private up=new Vector3(0,1,0);
  private slope=new Vector3();
  private meshBox=new Box3();
  /** `exhaustive`: a mesh without a bounds tree (a level's own boxes and walls, a dozen triangles each)
   * is tested triangle by triangle in `blocksBody`, where a park's would be passed over. */
  constructor(meshes:Mesh[],private readonly exhaustive=false){
    for(const mesh of meshes)this.place(mesh);
  }
  /** Ground of the level's own that stands in the park (the pad he leaves by): found like any of the park's. */
  add(mesh:Mesh):void{
    mesh.updateWorldMatrix(true,false);
    if(mesh.userData.solidDynamic && this.dynamic.includes(mesh))return;
    this.place(mesh);this.cache.clear();
  }
  /** Remove a dynamic or static surface (e.g. a conveyor box retracted into its hallway). */
  remove(mesh:Mesh):void{
    let changed=false;
    for(const list of [this.dynamic,this.global]){
      const i=list.indexOf(mesh);
      if(i>=0){list.splice(i,1);changed=true;}
    }
    for(const list of this.cells.values()){
      const i=list.indexOf(mesh);
      if(i>=0){list.splice(i,1);changed=true;}
    }
    if(changed)this.cache.clear();
  }
  private place(mesh:Mesh):void{
    if(mesh.userData.solidDynamic){this.dynamic.push(mesh);return;}
    const b=new Box3().setFromObject(mesh);
    const x0=Math.floor(b.min.x/CELL),x1=Math.floor(b.max.x/CELL),z0=Math.floor(b.min.z/CELL),z1=Math.floor(b.max.z/CELL);
    if((x1-x0+1)*(z1-z0+1)>120){this.global.push(mesh);return;}
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const key=x+','+z;let list=this.cells.get(key);
      if(!list)this.cells.set(key,list=[]);list.push(mesh);
    }
  }
  nearby(x:number,z:number,radius=2):Mesh[]{
    const x0=Math.floor((x-radius)/CELL),x1=Math.floor((x+radius)/CELL);
    const z0=Math.floor((z-radius)/CELL),z1=Math.floor((z+radius)/CELL);
    const key=[x0,x1,z0,z1].join(',');
    let result=this.cache.get(key);
    if(!result){
      const found=new Set([...this.global,...this.dynamic]);
      for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++)for(const m of this.cells.get(i+','+j)??[])found.add(m);
      result=[...found];if(this.cache.size>384)this.cache.clear();this.cache.set(key,result);
    }
    return result;
  }

  blocksBody(body:Box3,supportY:number,landingPlane?:Plane):boolean{
    this.clearance.copy(body);
    this.clearance.min.y=Math.max(body.min.y,supportY+.20);
    if(this.clearance.isEmpty())return false;
    const x=(body.min.x+body.max.x)/2,z=(body.min.z+body.max.z)/2;
    for(const mesh of this.nearby(x,z)){
      const tree=mesh.geometry.boundsTree;
      if(!tree){if(this.exhaustive&&this.trianglesBlock(mesh,landingPlane))return true;continue;}
      this.localBox.copy(this.clearance).applyMatrix4(this.inverse.copy(mesh.matrixWorld).invert());
      if(tree.shapecast({
        intersectsBounds:b=>b.intersectsBox(this.localBox),
        intersectsTriangle:t=>{
          const tri=this.triangle.copy(t);
          for(const v of [tri.a,tri.b,tri.c])v.applyMatrix4(mesh.matrixWorld);
          return this.triangleBlocks(tri, landingPlane);
        }
      }))return true;
    }
    return false;
  }

  private triangleBlocks(tri:Triangle, landingPlane?:Plane):boolean{
    if (!this.clearance.intersectsTriangle(tri)) return false;
    if (!landingPlane) return true;
    // The high side of a sloping landing can enter the upright body box.
    // Only its surface and faces ending flush with it are support. Keep
    // checking every other triangle, even within the same collision mesh.
    const highest = Math.max(landingPlane.distanceToPoint(tri.a),
      landingPlane.distanceToPoint(tri.b), landingPlane.distanceToPoint(tri.c));
    return Math.abs(highest) > .015;
  }

  private trianglesBlock(mesh:Mesh,landingPlane?:Plane):boolean{
    const geometry=mesh.geometry,position=geometry.getAttribute('position');
    if(!position)return false;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    if(!this.meshBox.copy(geometry.boundingBox!).applyMatrix4(mesh.matrixWorld).intersectsBox(this.clearance))return false;
    const index=geometry.index,count=index?index.count:position.count,tri=this.triangle;
    for(let i=0;i+2<count;i+=3){
      const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
      tri.a.fromBufferAttribute(position,a).applyMatrix4(mesh.matrixWorld);
      tri.b.fromBufferAttribute(position,b).applyMatrix4(mesh.matrixWorld);
      tri.c.fromBufferAttribute(position,c).applyMatrix4(mesh.matrixWorld);
      if(this.triangleBlocks(tri, landingPlane))return true;
    }
    return false;
  }

  /** The short gameplay capsule can pass beneath a handrail. A broad
   * overhang, however, must also clear the head. Look for the same plane
   * across the shoulders to keep individual bars, posts and trim out. */
  private underside(x:number,y:number,z:number,reach:number,near:Mesh[]):number {
    this.ray.set(this.origin.set(x,y,z),this.up);
    this.ray.near=0;this.ray.far=reach;
    for(const hit of this.ray.intersectObjects(near,false)){
      if(!hit.face||hit.object.userData.solidDynamic)continue;
      if(this.slope.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y<-.28)return hit.point.y;
    }
    return Infinity;
  }

  resolveOverhang(from:Vector3,to:Vector3,height:number,grounded:boolean,out:Vector3):boolean {
    const near=this.nearby(to.x,to.z), base=Math.min(from.y,to.y)+.55;
    const roof=this.underside(to.x,base,to.z,to.y+height-base,near);
    if(!Number.isFinite(roof))return false;
    out.copy(this.slope);
    const reach=roof-base+1.25;
    for(const [dx,dz] of [[.26,0],[-.26,0],[0,.26],[0,-.26]]){
      const side=this.underside(to.x+dx,base,to.z+dz,reach,near);
      if(Math.abs((side-roof)*out.y+out.x*dx+out.z*dz)>.12)return false;
    }
    // Use relative motion. Never pull somebody down through the floor or
    // hold them under a low eave when they are already moving clear of it.
    const dx=to.x-from.x,dz=to.z-from.z;
    let depth=(to.y+height-roof)*-out.y;
    if(!grounded&&to.y>from.y){
      const drop=Math.min(to.y-from.y,depth/-out.y);
      to.y-=drop;depth+=drop*out.y;
    }
    const inward=-(out.x*dx+out.z*dz),flat=out.x*out.x+out.z*out.z;
    if(depth>0&&inward>0&&flat>1e-5){
      const push=Math.min(depth,inward)/flat;
      to.x+=out.x*push;to.z+=out.z*push;
    }
    return true;
  }

  /** Quarterpipes commonly have a vertical skirt below their curved skin and
   * a deck support just behind the lip. A standing capsule sees both before
   * the wheels reach the curve. Let the board follow the overlying rideable
   * triangles on the front of that object. Its exposed back stays solid. */
  shieldsRamp(mesh:Mesh,point:Vector3,normal:Vector3,top:number,support?:Object3D):boolean {
    if (mesh === support && mesh.userData.authoredVertMesh) return true;
    const h=Math.hypot(normal.x,normal.z);if(h<.4)return false;
    const nx=normal.x/h,nz=normal.z/h,near=this.nearby(point.x,point.z);
    // The Beach globe has a separate solid cylinder behind its coping.
    // Its corners can catch the rider's shoulders through the upper wall.
    // Shield only a static proxy within body reach behind a closed rim of
    // the current support. An exposed face or a reverse contact stays solid.
    if(support?.userData.authoredVertMesh && unnamedStaticCollider(support) && !mesh.userData.solidDynamic &&
        mesh.name.startsWith('collider_') && !legacyParkTransitionReplay()){
      const reach=PARK_BODY.side+.03;
      for(const path of support.userData.vertCopings as Vector3[][] ?? []){
        if(path.length<4 || path[0].distanceToSquared(path[path.length-1])>1e-6)continue;
        const rim=copingPlane(path,point,normal);
        if(!rim)continue;
        const dx=rim.x-point.x,dz=rim.z-point.z;
        if(dx*nx+dz*nz>.12 && dx*dx+dz*dz<=reach*reach)return true;
      }
    }
    for(const offset of [0,.24,-.24,.56,-.56,.82]){
      this.origin.set(point.x+nx*offset,point.y+1.9,point.z+nz*offset);
      this.ray.set(this.origin,this.down);this.ray.near=0;this.ray.far=2.75;
      for(const ramp of near){
        if(!ramp.userData.vert)continue;
        for(const hit of this.ray.intersectObject(ramp,false)){
          if(!hit.face)continue;
          const n=this.slope.copy(hit.face.normal).transformDirection(ramp.matrixWorld);
          if(n.y<=.015)continue;
          // At a join the capsule can catch the corner of the skirt sideways.
          // Check whether the local riding skin covers that edge. A handrail
          // or an exposed wall sticking up through the ramp stays solid.
          if(Math.abs(offset)<=.24 && hit.point.y>=point.y-.12 &&
              (top<=hit.point.y+.22 || (ramp===support && mesh.name===ramp.name && Math.abs(hit.point.y-point.y)<.25)))return true;
          if(ramp.name===mesh.name && n.x*nx+n.z*nz>Math.hypot(n.x,n.z)*.55)return true;
        }
      }
    }
    return false;
  }

  /** At an open coping end the closest segment may belong to a different
   * section. Wheels still on a wall with a metre of rideable face overhead
   * must finish the climb before it can become a vert air. */
  continuesAbove(at:Vector3, normal:Vector3, support:Object3D):boolean {
    const h=Math.hypot(normal.x,normal.z);
    if(h<.3)return false;
    this.dir.set(-normal.x/h,0,-normal.z/h);
    this.origin.copy(at).addScaledVector(this.dir,-.65);this.origin.y+=1.15;
    this.ray.set(this.origin,this.dir);this.ray.near=0;this.ray.far=2.25;
    for(const mesh of this.nearby(at.x,at.z)){
      if(!mesh.userData.authoredVertMesh || mesh.name!==support.name)continue;
      for(const hit of this.ray.intersectObject(mesh,false)){
        if(hit.face && this.slope.copy(hit.face.normal).transformDirection(mesh.matrixWorld).dot(this.dir)<-.25)return true;
      }
    }
    return false;
  }

  /** Is the point inside a solid, just under its deck? The step down off a rim leaves the body that deep in
   * the solid it left. A hall's floor has its roof far overhead: there the same point is in open room. */
  private sunk(near:Mesh[]):boolean{
    this.ray.set(this.origin,this.up);this.ray.near=0;this.ray.far=SUNK;
    for(const hit of this.ray.intersectObjects(near,false))
      if(hit.face&&this.slope.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y>.1)return true;
    return false;
  }

  private face(x:number,y:number,z:number,dx:number,dz:number,distance:number) {
    this.ray.set(this.origin.set(x,y,z),this.dir.set(dx,0,dz));
    this.ray.near=0;this.ray.far=distance;
    const near=this.nearby(x,z,distance),hits=this.ray.intersectObjects(near,false);
    let sunk:boolean|undefined;
    for(const hit of hits){
      if(!hit.face)continue;
      const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      // Walking off a closed solid's rim sweeps outward through its own outer
      // skirt back face; never flip a closed solid's back face into an inward wall.
      // That is a body sunk in the solid. A back face met from open room is the
      // inner side of a shell (a hall's wall seen from its floor), and is a wall.
      if(hit.object.userData.solidSides&&normal.dot(this.dir)>.15&&(sunk??=this.sunk(near)))continue;
      if(normal.dot(this.dir)>0)normal.negate();
      // A wall plant must meet a solid face at chest height. A climbable
      // transition, a near-horizontal deck or a grazing back edge cannot own it.
      if(hit.object.userData.vert||Math.abs(normal.y)>.2 || -normal.dot(this.dir)<.055)return null;
      normal.y=0;normal.normalize();
      return {mesh:hit.object as Mesh,point:hit.point,normal,distance:hit.distance};
    }
    return null;
  }

  sweepWall(from:Vector3,to:Vector3,half:{x:number;y:number;z:number},clipOverlap=false):ParkWallFace|null{
    const dx=to.x-from.x,dz=to.z-from.z,length=Math.hypot(dx,dz);
    if(length<1e-5)return null;
    const ux=dx/length,uz=dz/length,limit=length+2;
    const sample=(y:number)=>this.face(from.x,y,from.z,ux,uz,limit);
    let hit=sample((from.y+to.y)*.5+half.y);
    if(!hit)return null;
    const fraction=()=>{
      const t=(hit!.distance-skin(hit!.normal,half)/-(hit!.normal.x*ux+hit!.normal.z*uz))/length;
      // A walker turning into a leaning wall can first see it with a shoulder
      // already inside. Slide from here without pushing back along the ray.
      return clipOverlap ? Math.max(0,t) : t;
    };
    let t=fraction();
    if(t>1.01 || t<-.055/length)return null;
    if(Math.abs(to.y-from.y)>.03){
      hit=sample(from.y+(to.y-from.y)*Math.max(0,Math.min(1,t))+half.y);if(!hit)return null;
      t=fraction();if(t>1.01||t<-.055/length)return null;
    }
    return {mesh:hit.mesh,normal:hit.normal,point:hit.point,x:from.x+dx*t,z:from.z+dz*t,t:Math.max(0,Math.min(1,t))};
  }

  holdWall(pos:Vector3,normal:Vector3,half:{x:number;y:number;z:number},reach:number):ParkWallFace|null{
    const outset=.2,hit=this.face(pos.x+normal.x*outset,pos.y+half.y,pos.z+normal.z*outset,-normal.x,-normal.z,outset+skin(normal,half)+reach);
    if(!hit||hit.normal.dot(normal)<.65)return null;
    const distance=skin(hit.normal,half),gap=(pos.x-hit.point.x)*hit.normal.x+(pos.z-hit.point.z)*hit.normal.z-distance;
    if(gap<-.25||gap>reach)return null;
    return {mesh:hit.mesh,normal:hit.normal,point:hit.point,x:pos.x-hit.normal.x*gap,z:pos.z-hit.normal.z*gap,t:0};
  }

  /** A rider can jump vertically or skim parallel while their torso is
   * already beside the wall. Such a move never crosses its horizontal plane. */
  besideWall(pos:Vector3,facing:Vector3,half:{x:number;y:number;z:number}):ParkWallFace|null{
    const length=Math.hypot(facing.x,facing.z);if(length<.01)return null;
    for(const angle of [0,-Math.PI/4,Math.PI/4]){
      const c=Math.cos(angle),s=Math.sin(angle);
      const dx=(facing.x*c-facing.z*s)/length,dz=(facing.z*c+facing.x*s)/length;
      const hit=this.face(pos.x,pos.y+half.y,pos.z,dx,dz,1.2);
      if(hit){const face=this.holdWall(pos,hit.normal,half,.08);if(face)return face;}
    }
    return null;
  }
}
