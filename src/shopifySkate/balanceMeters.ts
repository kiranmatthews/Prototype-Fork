import {balanceMeterFrame,balanceMeterPointerPose,type BalanceMeterRect,type BalanceMeterState} from '../balanceMeter';
import {BALANCE_METER_ASSETS} from '../balanceMeterAssets';
import {releaseImageUrl} from '../releaseImageUrls';
import {siteRoot} from './host';

const cels:HTMLImageElement[]=[];
let glove:HTMLImageElement|undefined, loading:Promise<void>|undefined;
const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;

/** BoneMan's balance meters are painted cels and a gloved pointer. The main
 * game asks for them beside its own page. The park's page is a folder below
 * the site, where they are not, so the park showed a plain bar in their place.
 * Fetch them from the site. */
export function loadParkBalanceMeter():Promise<void> {
  const load=(file:string,keep:(image:HTMLImageElement)=>void)=>new Promise<void>(resolve=>{
    const image=new Image();
    image.onload=()=>{keep(image);resolve();};image.onerror=()=>resolve();
    image.src=releaseImageUrl(new URL(file,siteRoot).href);
  });
  return loading??=Promise.all([
    ...BALANCE_METER_ASSETS.frames.map((frame,index)=>load(frame.file,image=>{cels[index]=image;})),
    load(BALANCE_METER_ASSETS.glove.file,image=>{glove=image;}),
  ]).then(()=>undefined);
}

const arrived=()=>glove!==undefined&&BALANCE_METER_ASSETS.frames.every((_,index)=>cels[index]);

/** Which cel a meter drawn at this moment shows, or -1 while the art is on its way. */
export function parkBalanceMeterCel(now:number):number {
  return arrived()?balanceMeterFrame(now,motion?.matches??false).frame:-1;
}

/** The main game's meter (`drawBalanceMeter` in `src/balanceMeter.ts`), from
 * the art fetched here: its cels, its curve and its pointer, drawn the same. */
export function drawParkBalanceMeter(ctx:CanvasRenderingContext2D,rect:BalanceMeterRect,state:BalanceMeterState):boolean {
  if(!arrived())return false;
  const pose=balanceMeterFrame(state.nowMs??performance.now(),state.reducedMotion??motion?.matches??false);
  const horizontal=state.mode==='grind',point=balanceMeterPointerPose(horizontal?-state.value:state.value,pose.frame);
  const scale=Math.min(rect.width/(horizontal?1390:700),rect.height/(horizontal?700:1390));
  const pointer=glove!,tip=BALANCE_METER_ASSETS.glove.tip;
  ctx.save();ctx.translate(rect.x+rect.width/2,rect.y+rect.height/2);if(horizontal)ctx.rotate(Math.PI/2);
  ctx.rotate(pose.angle);ctx.scale(scale,scale);ctx.translate(-350,-695);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(cels[pose.frame],300,119,360,1152);
  const x=300+point.x*360,y=119+point.y*1152,width=250,height=width*pointer.height/pointer.width;
  if(state.critical){ctx.shadowColor='#ff471e';ctx.shadowBlur=6;}
  // The hand leans into the arc about its fingertip, which reports the balance.
  ctx.translate(x,y);ctx.rotate(point.angle);
  ctx.drawImage(pointer,-width*tip[0],-height*tip[1],width,height);ctx.restore();
  return true;
}
