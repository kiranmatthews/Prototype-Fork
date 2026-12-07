import {SkateControls} from './controls';
import {createTouchPad} from './touchPad';
import {loadHost, skateWindow, type ShopifyHost} from './host';
import type {BoneManRuntime} from './native';
import {loadMotionData} from './motionData';
import {quietBoardWhileAway} from './boardSound';

const controls=new SkateControls();
let host:ShopifyHost|null=null,native:BoneManRuntime|null=null,loading=false,ready=false;
let nativePromise:Promise<BoneManRuntime>|null=null;
let wasPlaying=false;
let boardSound=false;
let sampledFrame: CSSNumberish | null = null;
function sampleControls():void {
  // Rapier may step before our own RAF, or a 60 Hz BoneMan tick may fall
  // inside the draw. Sample the devices before whichever comes first.
  const frame = document.timeline.currentTime;
  if (frame !== null && frame === sampledFrame) return;
  sampledFrame = frame;
  controls.update(native?.active ? host?.touch() : undefined);
}
let updateTricks: ((playing: boolean) => void) | undefined;
let loadError='';
const panel=document.createElement('aside');
panel.id='boneman-controls';panel.setAttribute('aria-label','Skater and controller options');
panel.innerHTML=`<button type="button" id="boneman-toggle" aria-pressed="false" disabled>Use BoneMan</button><span id="boneman-status" role="status">Loading skate park…</span>
<details><summary>Movement controls</summary><p>Left stick / D-pad: move<br>Right stick: camera · Options: pause<br>×: hold to charge, release to jump</p>
<p class="boneman-only">On foot: move to run · tap × again for double jump<br>○: crouch / slide; press in air to slam · □: spin<br>Hold × + direction to mount the board<br>
Walk or roll slowly to a vert lip to set the tail. Left and right aim the board. Tap × or push forward again to drop in.<br>At a stop, steer to pivot. Push forward or tap × to ride again. Hold ○ to brake and dismount.<br>In air, ○ grabs and □ flips the deck<br>A fresh × press and release ejects from an ordinary ollie<br>△ grinds, stalls or wallrides · R2 reverts<br>Walk or jump into a reachable edge to grab. Push up again to climb. Tap × at a wall to kick<br>Share: respawn · Touchpad: change skater</p>
<p>Keyboard: WASD · × Space · ○ Q · □ F · △ E · R2 T<br>R: respawn · B: change skater</p><div class="boneman-only" data-board-guide></div></details>`;
const style=document.createElement('style');
style.textContent='#boneman-controls{position:fixed;z-index:900;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));font:12px/1.5 system-ui,sans-serif;color:#fff;background:#16131deb;border:1px solid #9e8ab3;border-radius:10px;padding:9px 12px;max-width:min(340px,calc(100vw - 48px));box-shadow:0 4px 22px #0005;pointer-events:auto}#boneman-controls button{font:700 13px system-ui;background:#d9b3ff;color:#191220;border:0;border-radius:6px;padding:9px 12px;cursor:pointer}#boneman-controls button:disabled{opacity:.55;cursor:wait}#boneman-controls button:focus-visible,#boneman-controls summary:focus-visible{outline:3px solid #fff;outline-offset:3px}#boneman-status{display:inline-block;margin-left:9px;font-size:11px}#boneman-controls summary{cursor:pointer;margin-top:4px;color:#ddd}#boneman-controls p{margin:6px 0}.boneman-only{display:none}#boneman-controls[data-mode=boneman] .boneman-only{display:block}@media(max-width:600px){#boneman-controls{font-size:10px;padding:6px 8px;bottom:max(8px,env(safe-area-inset-bottom))}#boneman-controls button{font-size:11px;padding:7px 9px}#boneman-controls details{max-width:270px}#boneman-status{max-width:105px;font-size:10px}}';
document.head.append(style);document.body.append(panel);
const touchPad=createTouchPad(controls);
style.textContent += `
#boneman-controls details[open]{max-height:min(50dvh,400px);overflow:auto;overscroll-behavior:contain}
#boneman-controls [data-board-guide] details{max-height:none;overflow:visible;border-top:1px solid #71687e;padding:3px 0}
#boneman-controls dl{display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:6px 0}
#boneman-controls dt{font-size:.9em;color:#ddc5ff}#boneman-controls dd{margin:0}
body:has(#boneman-controls[data-mode="boneman"]) .score-root{opacity:0!important;visibility:hidden}

`;
const toggle=panel.querySelector<HTMLButtonElement>('button')!;
const status=panel.querySelector<HTMLElement>('#boneman-status')!;

function savedMode(): boolean {
  if(new URLSearchParams(location.search).get('player')==='boneman')return true;
  try{return localStorage.getItem('solProtoShopifyBoneMan')==='on';}catch{return false;}
}
function modeUI():void{
  const active=native?.active===true;
  toggle.textContent=loading?'Loading BoneMan…':loadError?'Retry BoneMan':active?'Use Shopify skater':'Use BoneMan';
  toggle.disabled=!ready||loading;toggle.setAttribute('aria-pressed',String(active));
  panel.dataset.mode=active?'boneman':'shopify';
  const movement=active?(native!.player.parkBoardStanding?'Board stopped':native!.player.boardRolling?'Skating':'On foot'):'';
  status.textContent=loadError||(loading?'Preparing character':active?(controls.pad?'Controller · ':'')+movement:controls.pad?'Controller connected':'Shopify skater');
  touchPad.refresh(active&&host?.playing()===true);
  updateTricks?.(active && host?.playing() === true);
}

async function setMode(on:boolean):Promise<void>{
  if(!host||!ready||loading)return;
  controls.cancel();
  if(on){
    loading=true;loadError='';modeUI();
    try{
      if(!nativePromise){
        // The recorded motion downloads while the runtime's code is fetched and run.
        const motion=loadMotionData();
        nativePromise=import('./native').then(async module=>{
          const rider = await module.createBoneMan(host!,motion);
          updateTricks = module.installTrickControls(panel,rider.player);
          return rider;
        }).catch(error=>{nativePromise=null;throw error;});
      }
      native=await nativePromise;native.enable();
    }catch(error){
      console.error('BoneMan integration failed',error);
      loadError='Could not load BoneMan. Retry.';
      loading=false;modeUI();return;
    }
    loading=false;
  }else native?.disable();
  try{localStorage.setItem('solProtoShopifyBoneMan',on?'on':'off');}catch{/* Session-only when storage is unavailable. */}
  modeUI();
}
toggle.addEventListener('click',()=>void setMode(!native?.active));
addEventListener('keydown',event=>{
  if(event.code==='KeyB'&&!event.repeat&&!(event.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')){
    event.preventDefault();void setMode(!native?.active);
  }
  if(event.code==='KeyP'&&!event.repeat&&!(event.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]'))key('Escape');
});

function key(code:string):void{
  dispatchEvent(new KeyboardEvent('keydown',{code,key:code==='Escape'?'Escape':code,bubbles:true}));
  dispatchEvent(new KeyboardEvent('keyup',{code,key:code==='Escape'?'Escape':code,bubbles:true}));
}
function menuButtons():HTMLButtonElement[]{
  return [...document.querySelectorAll<HTMLButtonElement>('button')].filter(button=>
    !panel.contains(button)&&!button.disabled&&button.getBoundingClientRect().width>0
    &&button.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
}
function menuInput():void{
  const edge=controls.pressedButtons;
  if(edge[9]){
    // Use Shopify's own menu transition. The animated Play button can still
    // be holding its intro/exit state when Options is pressed again.
    if(host?.mode()==='menu')host.setMenu(false);
    else if(host?.playing())host.setMenu(true);
    else key('Escape');
    controls.cancel();
  }
  if(edge[17])void setMode(!native?.active);
  if(host?.playing())return;
  if(host&&['dialog','customizer'].includes(host.mode()))return; // Shopify owns dialog navigation.
  const buttons=menuButtons();
  if(!buttons.length)return;
  let index=buttons.indexOf(document.activeElement as HTMLButtonElement);
  if(edge[12]||edge[14])index=(index<=0?buttons.length:index)-1;
  else if(edge[13]||edge[15])index=(index+1)%buttons.length;
  if(edge[12]||edge[13]||edge[14]||edge[15])buttons[index].focus();
  if(edge[0]){
    const target=index>=0?buttons[index]:buttons.find(button=>/^done$/i.test(button.textContent??''))
      ??buttons.find(button=>button.getAttribute('aria-label')==='Play the BFCM game')??buttons[0];
    if(host?.mode()==='menu'&&target.getAttribute('aria-label')==='Play the BFCM game')host.setMenu(false);
    else target.click();
    controls.cancel();
  }
  if(edge[1]){key('Escape');controls.cancel();}
}

async function attach():Promise<void>{
  const sim=skateWindow.sim;
  host=await loadHost();
  if(!host||host.version!==1)throw new Error('Shopify adapter version mismatch');
  controls.liveStick = () => host!.touch();
  const fixed=sim.fixedUpdate.bind(sim),update=sim.update.bind(sim),read=sim.readInput.bind(sim),teleport=sim.teleported.bind(sim);
  sim.fixedUpdate=()=>{
    if (!native?.active) return fixed();
    sampleControls();
    native.step(controls.input);
  };
  sim.readInput=(dt:number)=>{
    // Keep Shopify's interaction/dialog routing alive while BoneMan alone
    // owns the physical fixed step.
    if (!native?.active) controls.mergeTouch(host!.touch());
    read(dt);
  };
  sim.update=(dt:number, position:any, rotation:any)=>{
    // Shopify's arm stands where BoneMan's own park camera would while he plays.
    const arm=sim.cam?.arm;
    if (!native?.active) { if (arm) delete arm.boneMan; return update(dt, position, rotation); }
    if (arm) arm.boneMan=native.armFraming;
    sampleControls();
    native.frame(controls.input, host!.frameAlpha());
    return update(dt, native.cameraBody, native.cameraRotation);
  };
  sim.teleported=(...args:any[])=>{teleport(...args);native?.teleport(args[0]);};
  // Shopify's grind sparks, wire arcs and board trail ask here for the board they follow.
  sim.boneManBoard=(source:any)=>native?.active?native.boardSparks.read(source):null;
  // Shopify applies its own portrait shot after sim.update. This final camera
  // hook runs at the renderer, so no host orbit or pitch can erase the vert swing.
  sim.boneManCamera=(camera:any,dt:number)=>{
    if(native?.active && host!.playing())native.parkCamera.draw(camera,dt,native.cameraSubject,native.player,native.level,controls.input);
    else if(native?.parkCamera.ready)native.parkCamera.reset();
  };
  const drag=sim.cam.drag.bind(sim.cam);
  sim.cam.drag=(dx:number,dy:number,...args:any[])=>{
    if(native?.active && !(controls.input.lookX||controls.input.lookY))native.parkCamera.pointer(dx,dy);
    return drag(dx,dy,...args);
  };
  const sourceInput=sim.input,readPad=sourceInput.readPad.bind(sourceInput),firstPad=sourceInput.gamepad.bind(sourceInput);
  // While Shopify's own skater plays, the pad is read exactly as the original
  // game reads it: its first connected pad, Jump on every face and shoulder
  // button but Triangle, push and brake past half the stick, its own deadzone.
  // BoneMan's pad claim, deadzone and PS4 layout apply only while he plays.
  sourceInput.gamepad=()=>native?.active?controls.gamepad:firstPad();
  sourceInput.readPad=(...args:any[])=>{
    const result=readPad(...args);
    if(!native?.active)return result;
    const pad=controls.gamepad;
    // Cross owns Jump exclusively, matching BoneMan, with his deadzone.
    result.padJump=Boolean(pad&&controls.input.jumpHeld);
    if(pad){
      const input=controls.input;
      if(input.moveAnalog||pad.buttons.slice(12,16).some((button:GamepadButton)=>button.pressed))result.pad.leftX=input.moveX;
      result.pad.a||=input.moveY>.12;result.pad.b||=input.moveY<-.12||input.grabHeld;
      if(input.spinPressed&&sim.ctrl.State==='Airborne')sim.ctrl.requestLateFlip(0);
    }
    return result;
  };
  ready=true;modeUI();
  skateWindow.shopifyBoneMan={
    setMode,controls,
    get native(){return native;},get host(){return host;},
    get diagnostics(){return {mode:native?.active?'boneman':'shopify',controller:controls.pad?.id??null,
      slot:controls.input.claimedSlot,loading,ready,native:native?.diagnostics??null};},
  };
  if(savedMode())void setMode(true);
}
let attaching=false;
function frame():void{
  sampleControls();menuInput();
  if(!attaching&&skateWindow.sim?.stepCount>3&&skateWindow.rider?.root){
    attaching=true;void attach().catch(error=>{status.textContent='Controller setup failed';console.error(error);});
  }
  const playing=host?.playing()===true;
  if(playing!==wasPlaying){controls.cancel();wasPlaying=playing;}
  if(playing&&!native?.active&&controls.input.restartPressed){
    const sim=skateWindow.sim;if(sim.marker)sim.respawnAt(sim.marker);
  }
  if(!native?.active)controls.input.consumeEdges();
  if(ready&&!loading)modeUI();
  // Shopify's sound system mounts with its scene, which can be after this.
  if(ready&&!boardSound)boardSound=quietBoardWhileAway(()=>native?.active===true && !native.boarding);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
