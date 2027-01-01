import { type Form, type XYZ as Pos, frame, shell, pad, tool, metal as seam } from './proxy';
import * as T from 'three';
import { PosedBody, needsBodyFit } from './body';
import { ENEMY_ROSTER } from './catalog';
import { carrierBindGeometry } from './carrierVisual';
import { addSpringPad } from './spring';
import { buildShutters } from './shutters';
import { buildOrbit } from './orbit';
import { buildCrossing } from './crossing';
import { buildAntiAir } from './antiAir';
import { buildSideswipe } from './sideswipe';
import { buildRailRider } from './railRider';
import { buildRoadblock } from './roadblock';
import { buildJet } from './jet';
import { buildBounder } from './bounder';
import { buildBurst } from './burst';
import { buildSentry } from './sentry';
import { buildSweeper } from './sweeper';
import { buildSpinner } from './spinner';
import { buildPulse } from './pulse';
import { buildDropper } from './dropper';
import { buildShover } from './shover';
import { buildAirlane } from './airlane';
import { buildGuard } from './guard';
import { buildSlider } from './slider';
import { buildSpiker } from './spiker';
import { buildStompOnly } from './stompOnly';
import { buildDuelist, DUELIST } from './duelist';
import { buildFuse } from './fuse';
import { buildNest } from './nest';
import { buildCable } from './cable';
import { buildSeeker } from './seeker';
import { buildGrindosaurus, SHELL_BODY } from './grindosaurus';
import { buildSkimmer } from './skimmer';
import { buildMortar } from './mortar';
import { buildDisc } from './disc';
import { buildPounce } from './pounce';
import { buildIntercept } from './intercept';
import { buildSwoop } from './swoop';
import { buildRunner } from './runner';
import { buildPress } from './press';
import type { RigKind } from './types';

// Functional colours are consistent across silhouettes. Cyan marks a contact
// surface, ochre an attack, vermilion a hazard and graphite an armoured joint.
const sides=['Left','Right'] as const;

/** One mesh in bind space. Each rigid proxy part is weighted to its joint.
 * A replacement skin can blend the same indices without changing the driver. */
export function createRig(kind:RigKind) {
  const contact=needsBodyFit(kind)?new PosedBody():undefined;
  const group=new T.Group(), body=new T.Group();
  group.name=kind; body.name='Bearing'; group.add(body);
  const spec=kind==='grindosaurus'?{size:[SHELL_BODY.width,SHELL_BODY.height],rig:'quadruped'}:ENEMY_ROSTER[kind];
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
    contact?.add(b,form,scale,offset,pitch);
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
  const length=rail?SHELL_BODY.length:quad?w*1.15:w;
  const ankleY=h*.06, hipY=h*(quad?.41:.47), boneLength=(hipY-ankleY)*.576;
  const armLength=kind==='duelist'?DUELIST.arm:kind==='striker'?.74:kind==='shover'?.61:kind==='guard'?.55:h*.255;
  if(rig==='biped'||quad){
    const pelvis=joint('Pelvis',root,0,hipY);
    const spine=joint('Spine',pelvis,0,.095*h);
    const chest=joint('Chest',spine,0,.105*h);
    const neck=joint('Neck',chest,0,(quad?.025:.115)*h,quad?length*.38:0);
    const head=joint('Head',neck,0,(quad?.015:.085)*h,quad?length*.058:0);
    // The back of the pelvis remains inside the readable width of the
    // stance when one foot is forward and the other is leaving the floor.
    part(pelvis,'round',frame,[w*(kind==='duelist'?.72:.62),h*.21,length*(kind==='duelist'?.56:small?.55:.4)]);
    part(spine,'pin',seam,[w*.43,h*.2,w*.37]);
    part(chest,'round',shell,[w*(quad?.91:.73),h*(quad?.43:.34),length*(quad?.82:small?.77:kind==='duelist'?.57:.5)]);
    part(head,'round',frame,[w*(small?.61:.45),h*.23,w*(small?.51:.39)]);
    if(!rail)part(head,'box',pad,[w*.28,h*.05,w*.045],[0,.01*h,w*(small?.247:.185)]);
    if(small){
      const cap=joint('Crown',root,0,h);
      part(cap,'pin',frame,[.74*w,.072*h,.74*w],[0,-.062*h,0]);
      part(cap,'pin',pad,[.70*w,.034*h,.70*w],[0,-.017*h,0]);
    }
    for(const side of sides){
      const sign=side==='Left'?1:-1;
      for(const pair of quad?['Front','Hind']:['']){
        const label=pair+side;
        const hip=joint(label+'Hip',pelvis,sign*w*(quad?.32:.19),0,pair?length*(pair==='Front'?.25:-.25):kind==='guard'?sign*.105:kind==='shover'?sign*.115:0);
        const knee=joint(label+'Knee',hip,0,-boneLength);
        const ankle=joint(label+'Ankle',knee,0,-boneLength);
        const toe=joint(label+'Toe',ankle,0,0,w*.095);
        // Keep the extra IK reach in a bent knee, with a flat sole at y=0.
        const angle=Math.acos((hipY-ankleY)/(2*boneLength))*(pair==='Hind'?1:-1);
        hip.rotation.x=ankle.rotation.x=angle;
        knee.rotation.x=-2*angle;
        const r=w*(quad?.145:.17);
        const shaft=kind==='press'||kind==='fuse'||kind==='stompOnly'?h*.125:r;
        part(hip,'pin',kind==='slider'?pad:seam,[shaft,boneLength,shaft],[0,-boneLength*.5,0]);
        part(knee,'round',frame,[shaft*1.2,shaft*1.2,shaft*1.2]);
        part(knee,'pin',kind==='slider'?pad:shell,[shaft*.9,boneLength,shaft*.9],[0,-boneLength*.5,0]);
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
        const punch=side==='Right' && kind==='striker';
        if(kind==='guard'||kind==='shover')continue;
        part(hand,'round',punch?tool:frame,punch?[.52,.52,.52]:[r*1.45,r*1.5,r*1.45]);
      }
    }
    if(kind==='turtle'){
      addSpringPad(joint('Back',root,0,h*.94),joint('SpringPost',root),part,w,h);
    }else if(kind==='press'){
      buildPress(joints,part,w,h,joint);
    }else if(kind==='stompOnly'){
      buildStompOnly(joints,part,w,h,joint);
    }else if(kind==='fuse'){
      buildFuse(joints,part,w,h,joint);
    }else if(kind==='pounce'){
      buildPounce(joints,part,w,h,joint);
    }else if(kind==='spiker'){
      buildSpiker(joints,part,w,h,joint);
    }else if(rail){
      buildGrindosaurus(joints,part,w,h,joint);
    }
    if(kind==='guard')buildGuard(joints,part,w,h,joint);
    if(kind==='shover')buildShover(joints,part,w,h,joint);
    if(kind==='slider')buildSlider(joints,part,w,h,joint);
    if(kind==='shutters')buildShutters(joints,part,w,h,joint);
    if(kind==='bounder')buildBounder(joints,part,w,h,joint);
    if(kind==='intercept')buildIntercept(joints,part,w,h,joint);
    if(kind==='duelist')buildDuelist(joints,part,w,h,joint);
    if(kind==='sideswipe')buildSideswipe(joints,part,w,h,joint);
    if(kind==='runner')buildRunner(joints,part,w,h,joint);
    if(kind==='orbit')buildOrbit(joints,part,w,h,joint);
  }else if(kind==='seeker'){
    buildSeeker(joints,part,w,h,joint);
  }else if(kind==='crossing'){
    buildCrossing(joints,part,w,h,joint);
  }else if(kind==='railRider'){
    buildRailRider(joints,part,w,h,joint);
  }else if(kind==='roadblock'){
    buildRoadblock(joints,part,w,h,joint);
  }else if(kind==='jet'){
    buildJet(joints,part,w,h,joint);
  }else if(kind==='antiAir'){
    buildAntiAir(joints,part,w,h,joint);
  }else if(kind==='cable'){
    buildCable(joints,part,w,h,joint);
  }else if(kind==='nest'){
    buildNest(joints,part,w,h,joint);
  }else if(kind==='disc'){
    buildDisc(joints,part,w,h,joint);
  }else if(kind==='sentry'){
    buildSentry(joints,part,w,h,joint);
  }else if(kind==='burst'){
    buildBurst(joints,part,w,h,joint);
  }else if(kind==='mortar'){
    buildMortar(joints,part,w,h,joint);
  }else if(kind==='spinner'){
    buildSpinner(joints,part,w,h,joint);
  }else if(kind==='sweeper'){
    buildSweeper(joints,part,w,h,joint);
  }else if(kind==='dropper'){
    buildDropper(joints,part,w,h,joint);
  }else if(kind==='pulse'){
    buildPulse(joints,part,w,h,joint);
  }else if(kind==='airlane'){
    buildAirlane(joints,part,w,h,joint);
  }else if(kind==='swoop'){
    buildSwoop(joints,part,w,h,joint);
  }else if(kind==='skimmer'){
    buildSkimmer(joints,part,w,h,joint);
  }
  const geo=kind==='carrier'?carrierBindGeometry(root,joint):new T.BufferGeometry();
  if(kind!=='carrier'){
    geo.setIndex(faces);
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  }
  const mesh=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.68}));
  mesh.name='Proxy';mesh.castShadow=mesh.receiveShadow=true;
  body.add(mesh);group.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(bones);
  mesh.bind(skeleton);
  // Rotating hands and blades can move outside the initial rest bounds.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,h/2,0),Math.max(kind==='cable'||kind==='jet'?6.5:kind==='nest'?21:3,h*2));
  return {group,body,mesh,skeleton,joints,contact,legs,rig,w,h,hipY,ankleY,boneLength,armLength};
}
