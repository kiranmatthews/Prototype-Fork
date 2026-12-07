import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

// The Beach plaza. Forty-five metres of open flat run off from here on a
// bearing of -67.5 degrees, clockwise from the park's -Z.
const START=[125.324,7.05,14.6];

/** Where the stick sends BoneMan on foot, against the camera on the screen.
 * Shopify's chase arm swings behind a walker within a second. Each tick runs
 * his step, the park's camera and the fork's hook on the lens, at the park's
 * own fixed step. */
export async function checkShopifyStick(page) {
  await page.evaluate(installShopifyCameraFixture);
  const run=await page.evaluate(([x,y,z])=>{
    const {native:n,host,controls}=shopifyBoneMan,p=n.player,camera=host.camera(),draw=sim.boneManCamera,R=n.diagnostics.riderScale;
    const input=Object.assign(Object.create(controls.input),{moveX:0,moveY:0,jumpHeld:false,jumpPressed:false,
      grabHeld:false,grindHeld:false,grindPressed:false,lookX:0,lookY:0});
    const view=camera.position.clone(),bearing=(dx,dz)=>Math.atan2(dx,-dz)*180/Math.PI;
    const tick=()=>{
      n.step(input);n.frame(input,0);window.__presentShopifyCamera(draw,host.fixedStep);
      camera.getWorldDirection(view);
      const v=n.velocity,speed=Math.hypot(v.x,v.z)*R;
      return {travel:speed>1?bearing(v.x,v.z):null,screen:bearing(view.x,view.z),frame:bearing(p.camDir.x,p.camDir.z),
        speed,walking:!n.boarding&&p.grounded&&p.state==='ride'};
    };
    // Bearing seen from the camera. A camera behind him at yawDeg Y looks down -Y.
    const place=yawDeg=>{
      sim.teleported({x,y:y+host.bodyOffset,z,yawDeg});n.frame(input,0);window.__presentShopifyCamera(draw,host.fixedStep);
      Object.assign(input,{moveX:0,moveY:0});for(let i=0;i<60;i++)tick();
    };
    const hold=(moveX,moveY,seconds)=>{
      Object.assign(input,{moveX,moveY});const out=[];
      for(let i=0;i<Math.round(seconds/host.fixedStep);i++)out.push(tick());
      return out;
    };
    // Held left, then pushed up: left runs him along the open flat at first.
    place(337.5);
    const left=hold(-1,0,3),up=hold(0,1,2);hold(0,0,.6);
    // Pulled back from a stand: toward the camera, along the same flat.
    place(247.5);
    const back=hold(0,-1,2);hold(0,0,.6);
    return {step:host.fixedStep,left,up,back};
  },START);
  const wrap=a=>((a%360)+540)%360-180,{step}=run,text=rows=>JSON.stringify(rows.filter((_,i)=>i%10===0).map(r=>[r.travel,r.screen,r.speed].map(v=>v===null?null:+v.toFixed(1))));
  const offScreen=r=>wrap(r.travel-r.screen);
  for(const [name,rows] of Object.entries({left:run.left,up:run.up,back:run.back}))
    assert.ok(rows.every(r=>r.walking&&r.travel!==null||r.speed<=1),`he stays on his feet on the flat (${name}): ${text(rows)}`);

  // Held left, he keeps turning left. He never ends up running straight up the
  // screen, as he did while the camera swung behind a frame held from the press.
  const turning=run.left.slice(Math.round(1/step)),settled=run.left.slice(Math.round(.5/step));
  const turned=turning.slice(1).reduce((sum,r,i)=>sum+wrap(r.travel-turning[i].travel),0),seconds=(turning.length-1)*step;
  assert.ok(settled.every(r=>r.travel!==null&&offScreen(r)<-20),
    'held left, he runs left of straight up the screen: '+text(run.left));
  assert.ok(turned/seconds<-90&&turned/seconds>-150,
    `held left, he turns left as the stick turns a standing board, not as fast as the camera can swing: ${(turned/seconds).toFixed(0)} degrees a second`);
  // His own frame turns ahead of the camera. The engine's camera frame stays the
  // screen's, for the ledges, lips and walls it reads the stick against.
  const lag=Math.max(...settled.map(r=>Math.abs(wrap(r.frame-r.screen))));
  assert.ok(lag<5,`the engine reads the stick against the screen: ${lag.toFixed(1)} degrees off it`);

  // Pushed up, he runs straight up the screen within a second and holds that line.
  const after=run.up.slice(Math.round(1/step));
  const drift=Math.max(...after.map(r=>Math.abs(wrap(r.travel-after[0].travel))));
  assert.ok(after.every(r=>Math.abs(offScreen(r))<5),'pushed up, he runs straight up the screen: '+text(run.up));
  assert.ok(drift<3,`pushed up, he holds his line: ${drift.toFixed(1)} degrees`);

  // Pulled back, he runs at the camera and keeps that line while it comes round behind him.
  const first=run.back.find(r=>r.travel!==null),going=run.back.slice(Math.round(.3/step)),end=run.back.at(-1);
  const line=Math.max(...going.map(r=>Math.abs(wrap(r.travel-going[0].travel))));
  assert.ok(Math.abs(offScreen(first))>150,'pulled back, he runs at the camera: '+text(run.back));
  assert.ok(Math.abs(wrap(end.screen-first.screen))>100,'the camera comes round behind him: '+text(run.back));
  assert.ok(line<3,`pulled back, he keeps his line under the swinging camera: ${line.toFixed(1)} degrees`);
  return {turn:+(turned/seconds).toFixed(0),leftOnScreen:+Math.max(...settled.map(offScreen)).toFixed(0),frameLag:+lag.toFixed(1),
    upOnScreen:+Math.max(...after.map(r=>Math.abs(offScreen(r)))).toFixed(1),upDrift:+drift.toFixed(1),
    backSwing:+Math.abs(wrap(end.screen-first.screen)).toFixed(0),backLine:+line.toFixed(1)};
}
