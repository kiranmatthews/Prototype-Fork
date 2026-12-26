import * as THREE from 'three';
import {Player} from '../player';
import {RigBinding} from '../animation/rigBinding';
import {sampleEnemyDeath} from '../animation/enemyDeath';
import {CharacterInteractionBounds} from '../character/interactionBounds';
import {deathSupportWeight,type FatalHit} from './deaths';

/** One isolated, unmounted actor for the studio. No world, collectibles,
 * active game save or controller is required to run a performance. */
export async function preparePlayerPreview(scene:THREE.Object3D) {
  const player=new Player(new THREE.Scene());
  player.setDetachedHeadStyle('skull');
  const group=player.group;
  group.rotation.y=0;
  group.name='Enemy reaction study';
  await player.preparePresentationAssets();
  const rig=player.enterAnimationPreview();
  const binding=RigBinding.fromSculptRuntime(rig.root);
  const board=rig.root.getObjectByName('board');
  if(board)board.visible=false;
  const rider=rig.root.getObjectByName('procedural-rider')??rig.root;
  const tester=new CharacterInteractionBounds();
  const up=new THREE.Vector3(0,1,0), origin=new THREE.Vector3(), point=new THREE.Vector3();
  const bounds=new THREE.Box3();
  const joints=new Set(Array.from(rig.jointsById.values(),j=>j.node));
  const links:THREE.Object3D[]=[];
  for(const node of joints){
    let parent=node.parent;
    while(parent && !joints.has(parent))parent=parent.parent;
    if(parent)links.push(node,parent);
  }
  const positions=new THREE.BufferAttribute(new Float32Array(links.length*3),3);
  const bones=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',positions),
    new THREE.LineBasicMaterial({color:0x8bffef,depthTest:false,depthWrite:false}));
  bones.renderOrder=11;
  bones.frustumCulled=false;
  bones.visible=group.visible=false;
  scene.add(group,bones);
  const diagnostics={hit:'' as FatalHit|'',elapsed:0,ready:true,bearing:0,bottom:0,top:0,joints:links.length/2};
  function sample(hit:FatalHit, elapsed:number, reverse:boolean, skeleton:boolean){
    group.position.y=0;
    group.visible=true;
    const bearing=reverse?-.76:.76;
    const pose=sampleEnemyDeath({hit,elapsed,bearing,overWater:hit==='skimmer'});
    binding.applyPose(pose,{resetUnspecified:true,strict:false});
    player.applyAnimationDeformations(pose.scalars);
    player.syncCharacterAppearance({upperArmRestAngleWeight:0});
    group.updateMatrixWorld(true);
    const distance=tester.sampledPlaneDistance(rider,up,origin,undefined,bounds);
    if(Number.isFinite(distance)){
      const lift=.035-distance;
      group.position.y=lift>=0?lift:lift*deathSupportWeight(hit,elapsed);
      group.updateMatrixWorld(true);
    }
    bones.visible=skeleton;
    if(skeleton){
      for(let i=0;i<links.length;i++){
        point.setFromMatrixPosition(links[i].matrixWorld);
        positions.setXYZ(i,point.x,point.y,point.z);
      }
      positions.needsUpdate=true;
    }
    Object.assign(diagnostics,{hit,elapsed,bearing,bottom:bounds.min.y+group.position.y,top:bounds.max.y+group.position.y});
  }
  return {sample,diagnostics,group,hide(){bones.visible=group.visible=false;},
    dispose(){bones.removeFromParent();bones.geometry.dispose();bones.material.dispose();player.disposeDetachedActor();}};
}
