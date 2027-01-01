import { releaseImageUrl } from './releaseImageUrls';
import * as THREE from 'three';
import type {LensImpactRun} from './lensRun';
import type {GameHudFrameState} from './gameHudSurface';
import {sfx} from './audio';

export const CRACK_VARIANTS=['cracks-a.png','cracks-b.png','cracks-c.png'] as const;
/** Paint the fracture into the game image, before its shared fade and CRT. */
export class CrackedDisplay {
 private readonly rotation=new THREE.Quaternion();
 private readonly shake=new THREE.Quaternion();
 private readonly right=new THREE.Vector3();
 private readonly up=new THREE.Vector3();
 private readonly rollAxis=new THREE.Vector3(0,0,1);
 private run:LensImpactRun|null=null;
 private shown=false;
 private fadeRequested=false;
 private sequence=0;
 variant=0;
 impacts=0;
 private readonly images:HTMLImageElement[]=[];
 prepare():void {
  if(this.images.length)return;
  for(const file of CRACK_VARIANTS){const image=new Image();image.src=releaseImageUrl(import.meta.env.BASE_URL+'boulder-camera/'+file);this.images.push(image);void image.decode().catch(()=>{});}
 }
 begin(run:LensImpactRun,camera:THREE.Camera):void {
  this.reset();this.prepare();this.run=run;this.rotation.copy(camera.quaternion);
  this.right.set(1,0,0).applyQuaternion(this.rotation);this.up.set(0,1,0).applyQuaternion(this.rotation);
  this.variant=this.sequence++%CRACK_VARIANTS.length;
 }
 frame(camera:THREE.Camera):boolean {
  const run=this.run;if(!run)return false;
  const approaching=!run.hit,rush=run.sounds?run.sounds.rush:'boulderCameraRush';
  if(rush)sfx.setLoop('camera-boulder',rush,approaching,.22+.48*Math.min(1,run.elapsed/run.duration),.85+.35*Math.min(1,run.elapsed/run.duration));
  // (a shot its owner places every frame: the kick and shake go on top of it as it is now)
  if(run.track){run.track(camera);this.rotation.copy(camera.quaternion);this.right.set(1,0,0).applyQuaternion(this.rotation);this.up.set(0,1,0).applyQuaternion(this.rotation);}
  if(approaching)return false;
  if(!this.shown){
   this.shown=true;this.impacts++;
   const hits=run.sounds?.hits;sfx.play(hits?.length?hits[this.variant%hits.length]:'boulderCameraHit'+(this.variant+1),1,1,0);
  }
  // (a run may knock it less: a face on the glass would shrink away under the boulder's kick and slide about under the crack in its shake)
  const t=run.hitAge,knock=run.knock??1,fade=Math.exp(-t*9)*knock,kick=1.8*knock*(1-Math.exp(-t*48))*Math.exp(-t*4);
  camera.position.copy(run.cameraPosition).addScaledVector(run.cameraDirection,-kick)
   .addScaledVector(this.right,Math.sin(t*73)*.18*fade).addScaledVector(this.up,Math.sin(t*91)*.14*fade);
  camera.quaternion.copy(this.rotation);this.shake.setFromAxisAngle(this.rollAxis,Math.sin(t*64)*.028*fade);camera.quaternion.multiply(this.shake);
  camera.updateMatrixWorld();
  if(run.elapsed>=run.watchSeconds&&!this.fadeRequested){this.fadeRequested=true;return true;}
  return false;
 }
 private readonly paint:NonNullable<GameHudFrameState['drawBeforeFade']>=(ctx,size)=>{
  const image=this.images[this.variant];if(!this.shown||!image?.complete||!image.naturalWidth)return;
  const alpha=ctx.globalAlpha;
  ctx.globalAlpha*=this.run?.glassOpacity??1;
  ctx.drawImage(image,0,0,size.width,size.height);
  ctx.globalAlpha=alpha;
  const flash=.17*Math.max(0,1-(this.run?.hitAge??1)/.085);
  if(flash>0){ctx.fillStyle=`rgba(232,245,255,${flash})`;ctx.fillRect(0,0,size.width,size.height);}
 };
 get paintFrame():GameHudFrameState['drawBeforeFade'] {return this.shown?this.paint:undefined;}
 reset():void {this.run=null;this.shown=false;this.fadeRequested=false;sfx.setLoop('camera-boulder','boulderCameraRush',false,0);}
 get diagnostics(){const image=this.images[this.variant];return{phase:this.run?(this.shown?'cracked':'approach'):'idle',variant:this.variant,impacts:this.impacts,elapsed:this.run?.elapsed??0,fadeRequested:this.fadeRequested,holdAfterImpact:this.run?this.run.watchSeconds-this.run.duration:0,glassWidth:image?.naturalWidth??0,glassHeight:image?.naturalHeight??0,composition:'before-death-fade-and-crt'};}
 dispose():void {this.reset();this.images.length=0;}
}
