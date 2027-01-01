import { releaseImageUrl } from './releaseImageUrls';
import * as THREE from 'three';
import type {LensImpactRun} from './lensRun';
import type {GameHudFrameState} from './gameHudSurface';
import {sfx} from './audio';
import {portraitViewLift} from './cameraPortraitFraming';

export const CRACK_VARIANTS=['cracks-a.png','cracks-b.png','cracks-c.png'] as const;
// Impact in each of the original drawings, as a share of its width and height.
const FRACTURES = [[.494, .535], [.639, .452], [.427, .666]] as const;

/** Centre the star on the bridge of the rider's nose. Keep the mark fixed
 * as he slides off it. Turn the wide artwork on a phone so its longest
 * cracks still reach the edges without stretching the splinters. */
function faceCrack(ctx: CanvasRenderingContext2D, image: HTMLImageElement, variant: number,
                   width: number, height: number, offset: number, touch: boolean): void {
  const [x, y] = FRACTURES[variant], aspect = width / height;
  const impact = .5 + offset * Math.min(aspect, 1) - (touch ? portraitViewLift(aspect) : 0);
  const turn = aspect < 1 ? (x > .5 ? -1 : 1) : 0;
  // Extents on the image axes. In portrait, keep the longer spokes below the impact.
  const w = turn ? height : width, h = turn ? width : height;
  const u = turn === 0 ? .5 : turn === 1 ? impact : 1 - impact, v = turn ? .5 : impact;
  const ratio = image.naturalHeight / image.naturalWidth;
  const span = Math.max(w * u / x, w * (1 - u) / (1 - x), h * v / (y * ratio), h * (1 - v) / ((1 - y) * ratio));
  ctx.save();
  ctx.translate(width * .5, height * impact);
  if (turn) ctx.rotate(turn * Math.PI / 2);
  ctx.drawImage(image, -x * span, -y * span * ratio, span, span * ratio);
  ctx.restore();
}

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
 constructor(private readonly touch=false){}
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
  const offset=this.run?.fractureOffset;
  if(offset===undefined)ctx.drawImage(image,0,0,size.width,size.height);
  else faceCrack(ctx,image,this.variant,size.width,size.height,offset,this.touch);
  ctx.globalAlpha=alpha;
  const flash=.17*Math.max(0,1-(this.run?.hitAge??1)/.085);
  if(flash>0){ctx.fillStyle=`rgba(232,245,255,${flash})`;ctx.fillRect(0,0,size.width,size.height);}
 };
 get paintFrame():GameHudFrameState['drawBeforeFade'] {return this.shown?this.paint:undefined;}
 reset():void {this.run=null;this.shown=false;this.fadeRequested=false;sfx.setLoop('camera-boulder','boulderCameraRush',false,0);}
 get diagnostics(){const image=this.images[this.variant];return{phase:this.run?(this.shown?'cracked':'approach'):'idle',variant:this.variant,impacts:this.impacts,elapsed:this.run?.elapsed??0,fadeRequested:this.fadeRequested,holdAfterImpact:this.run?this.run.watchSeconds-this.run.duration:0,glassWidth:image?.naturalWidth??0,glassHeight:image?.naturalHeight??0,composition:'before-death-fade-and-crt'};}
 dispose():void {this.reset();this.images.length=0;}
}
