import * as T from 'three';
import { ENEMY_ROSTER } from './catalog';
import type { RigKind } from './types';

// Functional colours are consistent across silhouettes. Cyan marks a contact
// surface, ochre an attack, vermilion a hazard and graphite an armoured joint.
const frame=0x263651, shell=0xe0e7ef, pad=0x39e1ce, hazard=0xf14b3d, tool=0xffb632, seam=0x647a95;
const sides=['Left','Right'] as const;
type Form = 'round'|'box'|'pin'|'tip';
type Pos = [number,number,number];

/** One mesh in bind space. Each rigid proxy part is weighted to its joint.
 * A replacement skin can blend the same indices without changing the driver. */
export function createRig(kind:RigKind) {
  const group=new T.Group(), body=new T.Group();
  group.name=kind; body.name='Bearing'; group.add(body);
  const spec=kind==='grindosaurus'?{size:[2.14,2],rig:'quadruped'}:ENEMY_ROSTER[kind];
  const [w,h]=spec.size, rig=spec.rig;
  const joints:Record<string,T.Bone>={}, bones:T.Bone[]=[];
  const positions:number[]=[], normals:number[]=[], colours:number[]=[], indices:number[]=[], weights:number[]=[], faces:number[]=[];
  function joint(name:string,parent:T.Object3D,x=0,y=0,z=0) {
    const b=new T.Bone();
    b.name=name; b.position.set(x,y,z); parent.add(b);
    bones.push(b); joints[name]=b;
    return b;
  }
  function part(b:T.Bone,form:Form,colour:number,scale:Pos,offset:Pos=[0,0,0],pitch=0) {
    const geo=form==='round'?new T.SphereGeometry(.5,12,8):
      form==='box'?new T.BoxGeometry():form==='tip'?new T.ConeGeometry(.5,1,8):new T.CylinderGeometry(.5,.5,1,12);
    b.updateWorldMatrix(true,false);
    geo.scale(...scale).rotateX(pitch).translate(...offset).applyMatrix4(b.matrixWorld);
    const c=new T.Color(colour), id=bones.indexOf(b), base=positions.length/3;
    const {position,normal}=geo.attributes;
    for(let i=0;i<position.count;i++){
      positions.push(position.getX(i),position.getY(i),position.getZ(i));
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      colours.push(c.r,c.g,c.b); indices.push(id,0,0,0); weights.push(1,0,0,0);
    }
    for(const i of geo.index!.array)faces.push(base+i);
    geo.dispose();
  }
  const root=joint('Root',body);
  const legs:{hip:T.Bone;knee:T.Bone;ankle:T.Bone;toe:T.Bone;phase:number}[]=[];
  const quad=rig==='quadruped', rail=kind==='grindosaurus', small=kind==='grunt';
  const length=rail?3.36:quad?w*1.15:w;
  const ankleY=h*.06, hipY=h*(quad?.41:.47), boneLength=(hipY-ankleY)*.576;
  const armLength=kind==='striker'?.74:kind==='shover'?.61:kind==='guard'?.55:h*.255;
  if(rig==='biped'||quad){
    const pelvis=joint('Pelvis',root,0,hipY);
    const spine=joint('Spine',pelvis,0,.095*h);
    const chest=joint('Chest',spine,0,.105*h);
    const neck=joint('Neck',chest,0,(quad?.025:.115)*h,quad?length*.38:0);
    const head=joint('Head',neck,0,(quad?.015:.085)*h,quad?length*.058:0);
    part(pelvis,'round',frame,[w*.62,h*.21,length*.4]);
    part(spine,'pin',seam,[w*.43,h*.2,w*.37]);
    part(chest,'round',shell,[w*(quad?.91:.73),h*(quad?.43:.34),length*(quad?.82:.5)]);
    part(head,'round',frame,[w*(small?.54:.45),h*.23,w*.39]);
    part(head,'box',pad,[w*.28,h*.05,w*.045],[0,.01*h,w*.185]);
    for(const side of sides){
      const sign=side==='Left'?1:-1;
      for(const pair of quad?['Front','Hind']:['']){
        const label=pair+side;
        const hip=joint(label+'Hip',pelvis,sign*w*(quad?.32:.19),0,pair?length*(pair==='Front'?.25:-.25):0);
        const knee=joint(label+'Knee',hip,0,-boneLength);
        const ankle=joint(label+'Ankle',knee,0,-boneLength);
        const toe=joint(label+'Toe',ankle,0,0,w*.095);
        // Keep the extra IK reach in a bent knee, with a flat sole at y=0.
        const angle=Math.acos((hipY-ankleY)/(2*boneLength))*(pair==='Hind'?1:-1);
        hip.rotation.x=ankle.rotation.x=angle;
        knee.rotation.x=-2*angle;
        const r=w*(quad?.145:.17);
        part(hip,'pin',kind==='slider'?pad:seam,[r,boneLength,r],[0,-boneLength*.5,0]);
        part(knee,'round',frame,[r*1.2,r*1.2,r*1.2]);
        part(knee,'pin',kind==='slider'?pad:shell,[r*.9,boneLength,r*.9],[0,-boneLength*.5,0]);
        part(ankle,'box',frame,[r*1.44,ankleY*2,r*1.5]);
        part(toe,'box',kind==='slider'?pad:seam,[r*1.48,ankleY*1.54,r],[0,-ankleY*.23,r*.39]);
        legs.push({hip,knee,ankle,toe,phase:(side==='Left')!==(pair==='Hind')?0:.5});
      }
      if(!quad){
        const shoulder=joint(side+'Shoulder',chest,sign*w*.345,h*.045);
        const elbow=joint(side+'Elbow',shoulder,0,-armLength);
        const wrist=joint(side+'Wrist',elbow,0,-armLength);
        const hand=joint(side+'Hand',wrist,0,-.055*h);
        // Open the bind pose at the armpit and leave the palms upright.
        shoulder.rotation.z=sign*.98;
        wrist.rotation.z=-sign*.98;
        const r=w*.164;
        part(shoulder,'round',frame,[r*1.4,r*1.4,r*1.4]);
        part(shoulder,'pin',seam,[r*.76,armLength,r*.76],[0,-armLength*.5,0]);
        part(elbow,'round',frame,[r,r,r]);
        part(elbow,'pin',shell,[r,armLength,r],[0,-armLength*.5,0]);
        const punch=side==='Right' && (kind==='striker'||kind==='hunter');
        if(kind==='guard'||kind==='shover'){
          part(hand,'box',kind==='guard'?frame:pad,[w*.45,h*(kind==='guard'?.55:.34),.23]);
          part(hand,'box',tool,[w*.45,.1,.25]);
        }else part(hand,'round',punch?tool:frame,punch?[.52,.52,.52]:[r*1.45,r*1.5,r*1.45]);
      }
    }
    if(quad){
      const back=joint('Back',chest,0,.18*h);
      part(back,'pin',kind==='spiker'?hazard:rail?frame:pad,[w*.81,h*.12,length*.77]);
      if(kind==='spiker')for(let i=-1;i<=1;i++)for(const side of [-1,1])
        part(back,'tip',hazard,[.25,h*.25,.25],[i*w*.24,.12*h,side*.165*length]);
      if(kind==='stompOnly')part(chest,'pin',frame,[w*.99,h*.29,length*.91]);
      if(rail)part(back,'box',tool,[w*.38,h*.22,length*.87],[0,.006,0]);
    }
    if(kind==='slider'){
      part(chest,'pin',frame,[w*1.06,h*.36,w*.88],[0,.09*h,0]);
      part(chest,'pin',hazard,[w*1.08,h*.06,w*.9],[0,-.074*h,0]);
    }
  }else if(rig==='turret'){
    part(root,'pin',frame,[w,.23*h,w],[0,.115*h,0]);
    const yaw=joint('Turntable',root,0,h*.32);
    const mount=joint('Trunnion',yaw,0,h*.29);
    const barrel=joint('Barrel',mount,0,0,w*.26);
    joint('Muzzle',barrel,0,0,w*.58);
    part(yaw,'pin',seam,[w*.58,h*.41,w*.58]);
    part(mount,'round',shell,[w*.96,h*.74,w*.96]);
    part(barrel,'pin',frame,[w*.38,w*.57,w*.38],[0,0,w*.25],Math.PI/2);
    part(barrel,'pin',tool,[w*.45,w*.12,w*.45],[0,0,w*.52],Math.PI/2);
    part(barrel,'pin',hazard,[w*.32,w*.016,w*.32],[0,0,w*.58],Math.PI/2);
    for(let i=0;i<(kind==='burst'?3:1);i++)
      part(mount,'box',tool,[w*.085,h*.14,w*.16],[(i-Number(kind==='burst'))*.16*w,h*.31,0]);
  }else if(rig==='rotor'){
    const scale=kind==='sweeper'?.82:1;
    const hub=joint('Hub',root,0,.94*scale);
    part(root,'pin',frame,[w*.63,h*.84,w*.63],[0,h*.42,0]);
    part(hub,'round',shell,[w,h*.42,w]);
    for(let i=0;i<4;i++){
      const pivot=joint('Pivot'+i,hub);pivot.rotation.y=i*Math.PI/2;
      const blade=joint('Arm'+i,pivot,0,0,.35*scale);
      part(blade,'box',hazard,[.26*scale,.22*scale,1.53*scale],[0,0,.765*scale]);
      part(blade,'box',tool,[.29*scale,.24*scale,.13*scale],[0,0,1.45*scale]);
    }
  }else if(rig==='piston'){
    const shaft=joint('Shaft',root,0,.26*h);
    const cap=joint('Cap',shaft,0,.47*h);
    part(root,'pin',kind==='dropper'?hazard:frame,[w,.25*h,w],[0,.125*h,0]);
    part(shaft,'pin',kind==='burrower'?pad:seam,[w*.59,h*.52,w*.59],[0,h*.19,0]);
    part(cap,'pin',shell,[w*.98,h*.42,w*.98]);
    part(cap,'pin',kind==='burrower'?hazard:tool,[w,h*.12,w],[0,.18*h,0]);
    if(kind==='burrower')for(const k of [-1,0,1])part(cap,'tip',hazard,[.36,.32,.36],[k*.34,.34,0]);
  }else{
    const flight=rig==='glider', centre=joint('Centre',root,0,flight?h/2:0);
    const head=joint('Head',centre,0,0,flight?.23:.57);
    part(centre,'round',shell,[w*.86,h,flight?.9:1.62]);
    part(head,'round',frame,[w*.72,h*.67,flight?.54:.79]);
    part(head,'box',tool,[w*.47,.085,.09],[0,0,flight?.22:.35]);
    for(const i of [-1,1]){
      const fin=joint(i===1?'LeftFin':'RightFin',centre,i*w*.32);
      part(fin,'box',pad,[w*(flight?.55:.24),.087,.44],[w*i*(flight?.25:.1),0,0]);
    }
    if(!flight){
      const tail=joint('Tail',centre,0,0,-.42);
      part(tail,'round',seam,[.39,.38,.74],[0,0,-.23]);
      part(joint('TailTip',tail,0,0,-.57),'box',tool,[.118,.56,.37]);
    }else part(centre,'pin',pad,[.76,.08,.76],[0,.29,0]);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(faces);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const mesh=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.68}));
  mesh.name='Proxy';mesh.castShadow=mesh.receiveShadow=true;
  body.add(mesh);group.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(bones);
  mesh.bind(skeleton);
  // Rotating hands and blades can move outside the initial rest bounds.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,h/2,0),Math.max(3,h*2));
  return {group,body,mesh,skeleton,joints,legs,rig,w,h,hipY,ankleY,boneLength,armLength};
}
