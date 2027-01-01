import { frame, metal, shell, pad, type Part } from './proxy';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { enemyElasticPulse, flex } from './elasticity';

/** Root carries the level, round strike plate. Only the two struts ride
 * the chest. Their lower ends are seated inside the curved shell. */
export function addSpringPad(back:T.Bone,post:T.Bone,part:Part,w:number,h:number){
  part(back,'pin',frame,[.97*w,.06*h,.97*w],[0,-.03*h,0]);
  part(back,'pin',pad,[w,.06*h,w],[0,.03*h,0]);
  post.position.y=.88*h;
  for(const x of [-.29*w,.29*w]){
    part(post,'pin',metal,[.19*w,.22*h,.19*w],[x,-.11*h,0]);
    part(post,'pin',shell,[.24*w,.054*h,.24*w],[x,-.05*h,0]);
    part(post,'pin',pad,[.24*w,.042*h,.24*w],[x,-.14*h,0]);
  }
}

// Local dimensions of the fixed shell box in Level.killEnemy. The two hard
// stops and piston halves are rigid. Only the exposed coil changes length.
const width=1.65, depth=2, top=1.4, base=.2, cap=.25, gap=top-base-cap;

export function springStroke(time?:number){
  return time===undefined ? 0 : gap*(flex.impulse[0]+flex.impulse[1])*enemyElasticPulse(time,.45);
}

export function createSpring(j:Readonly<Record<string,T.Bone>>,h:number){
  const group=new T.Group();
  group.name='Spring';group.visible=false;
  const parts:T.BufferGeometry[]=[];
  function paint(geo:T.BufferGeometry,colour:number){
    const c=new T.Color(colour), colours=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
    for(let i=0;i<colours.count;i++)colours.setXYZ(i,c.r,c.g,c.b);
    geo.setAttribute('color',colours);
    parts.push(geo);
  }
  function segment(name:string,y:number){
    const geo=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    parts.length=0;
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.55}));
    mesh.name=name;mesh.position.y=y;mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    return mesh;
  }
  function ring(radius:number,tall:number,y:number,colour:number){
    paint(new T.CylinderGeometry(radius,radius,tall,20).translate(0,y,0),colour);
  }
  paint(new T.BoxGeometry(width,.15,depth).translate(0,.075,0),frame);
  paint(new T.BoxGeometry(width-.12,.05,depth-.12).translate(0,.175,0),metal);
  ring(.21,.56,base+.28,frame);
  ring(.25,.09,base+.53,pad);
  segment('SpringBase',0);

  const path=Array.from({length:73},(_,i)=>{
    const t=i/72,a=t*6*Math.PI;
    return new T.Vector3(.5*Math.cos(a),t*gap,.5*Math.sin(a));
  });
  paint(new T.TubeGeometry(new T.CatmullRomCurve3(path),96,.08,8,false),shell);
  const coil=segment('SpringCoil',base);

  ring(.145,.56,-.28,metal);
  paint(new T.BoxGeometry(width-.05,.19,depth-.05).translate(0,.095,0),frame);
  // Read the direction of launch on all four faces, including a side patrol.
  const arrow=new T.Shape([[-.3,-.074],[0,.01],[.3,-.074],[.3,-.01],[0,.074],[-.3,-.01]]
    .map(([x,y])=>new T.Vector2(x,y)));
  for(let i=0;i<4;i++)paint(new T.ShapeGeometry(arrow)
    .translate(0,.095,(i%2?width:depth)/2-.02).rotateY(i*Math.PI/2),pad);
  paint(new T.BoxGeometry(width,.056,depth).translate(0,.218,0),pad);
  paint(new T.RingGeometry(.32,.55,24).rotateX(-Math.PI/2).translate(0,cap,0),frame);
  paint(new T.CircleGeometry(.32,24).rotateX(-Math.PI/2).translate(0,cap,0),shell);
  const deck=segment('SpringDeck',top-cap);

  const seat=new T.Vector3();
  function alignPad(){
    const post=j.SpringPost;
    j.Chest.localToWorld(seat.set(0,.05*h,0));
    j.Root.worldToLocal(seat);
    // A sideways sway must not tilt one support away from the plate.
    post.scale.y=(post.position.y-seat.y)/(.22*h);
  }
  function update(time:number){
    // Use the existing bounce clock even on a zero-dt render or replay.
    const offset=springStroke(time);
    coil.scale.y=1+offset/gap;
    deck.position.y=top-cap+offset;
  }
  function reset(){
    group.visible=false;
    update(0);
  }
  return {group,alignPad,update,reset};
}
