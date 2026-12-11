import * as THREE from 'three';
import type {Player} from './player';
import type {AnimationSuiteDocument,QuaternionTuple,RigDefinition,Vec3Tuple} from './animation';
import {closeLoop} from './animation/loopSeam';
import {createJakDirectSuite,JAK_DIRECT_PHYSICS,type JakMotionBank} from './animation/jakDirectMotion';
import {loadMotionStudyJson} from './motionStudyAssets';
import {PlayableSkateMotion} from './skateReferenceLab/playableMotion';
import {BoardScribbleEffect} from './skateReferenceLab/boardScribble';
import type {MotionData} from './skateReferenceLab/retarget';

export const GAMEPLAY_ANIMATION_SCHEME = 'bone-man-jak-hybrid-v1';
export interface GameplayAnimationAssets {jak:JakMotionBank;skate:MotionData;ink:THREE.Texture}
let pending:Promise<GameplayAnimationAssets>|null=null;

/** One shared download/parse for both local players. Load before the course's
 * reveal so a first jump cannot silently start with the old animation scheme. */
export function prepareGameplayAnimationAssets():Promise<GameplayAnimationAssets> {
  return pending??=Promise.all([
    loadMotionStudyJson<JakMotionBank>('jak-motion'),
    loadMotionStudyJson<MotionData>('skate-motion','gameplay.json'),
    new THREE.TextureLoader().loadAsync(new URL('./skateReferenceLab/assets/board-scribble.png',import.meta.url).href),
  ]).then(([jak,skate,ink])=>({jak,skate,ink})).catch(error=>{pending=null;throw error;});
}

/** Correct the joins on the editable gameplay copy only. The comparison
 * bank retains the original samples and an existing draft keeps its edits. */
function finishGameplayMotion(suite:AnimationSuiteDocument):void {
  const landing=suite.clips.find(c=>c.id==='player.land')!;
  const turn=(a:QuaternionTuple,b:QuaternionTuple,t:number)=>new THREE.Quaternion().fromArray(a).normalize()
    .slerp(new THREE.Quaternion().fromArray(b).normalize(),t).normalize().toArray() as QuaternionTuple;
  const move=(a:Vec3Tuple,b:Vec3Tuple,t:number)=>new THREE.Vector3().fromArray(a).lerp(new THREE.Vector3().fromArray(b),t).toArray();
  for(const clip of suite.clips){
    // All four takeoffs share one reversed ankle key in the initial coil.
    if(clip.metadata?.jakSourceClip==='jump'||clip.metadata?.jakSourceClip==='jump-forward'){
      const foot=clip.tracks.find(t=>t.kind==='quaternion' && t.target==='ankleRight');
      if(foot?.kind==='quaternion'){
        const k=foot.keys;
        k[4].value=turn(k[3].value,k[5].value,.5);
      }
    }
    if(clip.id==='player.jak-hang-shift'){
      for(const t of clip.tracks){
        const last=t.keys.length-1;
        if(t.kind==='quaternion')closeLoop(last,8,i=>t.keys[i].value,(i,q)=>{t.keys[i].value=q;},turn);
        else if(t.kind==='position')closeLoop(last,8,i=>t.keys[i].value,(i,v)=>{t.keys[i].value=v;},move);
        else if(t.kind==='scalar')closeLoop(last,8,i=>t.keys[i].value,(i,v)=>{t.keys[i].value=v;},THREE.MathUtils.lerp);
      }
    }
    if(clip.id==='player.jak-short-land'){
      // The short hit ended in a deep squat and picked up the long landing
      // at frame 50, already upright. Carry the matching rebound through
      // that splice, then meet the original settle on its original clock.
      const cut=Number(clip.metadata?.jakSourceTailAt);
      for(const t of clip.tracks){
        const full=landing.tracks.find(other=>other.kind===t.kind && other.target===t.target);
        if(!full || !t.id.endsWith(':source'))continue;
        for(let i=cut-3;i<cut+10;i++){
          const share=THREE.MathUtils.smoothstep(i,cut-4,cut-1)*(1-THREE.MathUtils.smoothstep(i,cut+3,cut+10));
          if(t.kind==='quaternion' && full.kind==='quaternion')t.keys[i].value=turn(t.keys[i].value,full.keys[i].value,share);
          if(t.kind==='position' && full.kind==='position')t.keys[i].value=move(t.keys[i].value,full.keys[i].value,share);
          if(t.kind==='scalar' && full.kind==='scalar')t.keys[i].value=THREE.MathUtils.lerp(t.keys[i].value,full.keys[i].value,share);
        }
      }
    }
  }
}

/** Adopt D once. Subsequent saved edits remain editable rather than being
 * overwritten or repeatedly retargeted each time the game starts. */
export function gameplayAnimationDocument(base:AnimationSuiteDocument,rig:RigDefinition,bank:JakMotionBank):AnimationSuiteDocument {
  if(base.metadata?.gameplayAnimationScheme===GAMEPLAY_ANIMATION_SCHEME)return base;
  // main's authoring binding also contains the skateboard and its scaled
  // presentation parent. D is authored in the body skeleton's local frame,
  // exactly as in the comparison lab; its root keys target `root`, not the
  // outer `skateBody`. Keep the full authoring rig in the saved document.
  const bodyRig=rig.rootJointId==='skateBody'?{...rig,rootJointId:'root',
    ...(rig.humanoid?{humanoid:{...rig.humanoid,root:'root'}}:{}),
    joints:rig.joints.filter(joint=>!['skateBody','skateBoardFrame','skateBoard'].includes(joint.id))
      .map(joint=>joint.id==='root'?{...joint,parentId:null}:joint),
  }:rig;
  const suite=createJakDirectSuite(base,bodyRig,bank);
  finishGameplayMotion(suite);
  suite.metadata={...suite.metadata,gameplayAnimationScheme:GAMEPLAY_ANIMATION_SCHEME};
  return suite;
}

export class GameplayAnimationPresentation {
  readonly skate:PlayableSkateMotion;
  readonly ink:BoardScribbleEffect;
  constructor(readonly player:Player,scene:THREE.Scene,assets:GameplayAnimationAssets){
    player.onFootJumpStudy={...JAK_DIRECT_PHYSICS,flip:true};
    this.skate=new PlayableSkateMotion(player,assets.skate,{continuousTransitions:true});
    this.ink=new BoardScribbleEffect(assets.ink,player.group,this.skate.retarget.board,this.skate.boardScribble);
    scene.add(this.ink.sprite);
  }
  prepareRender(camera:THREE.Camera):void {this.skate.prepareRender(camera,this.ink);}
  dispose():void {this.skate.dispose();this.ink.dispose();}
}
