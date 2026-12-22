import assert from 'node:assert/strict';
import {makeInput, withSkateRuntime} from './jungle-cup-harness.mjs';

// Side Pipe Lab's basin. A short jump onto a flipped Mossback carries
// the charge pose into a bounce, a headbutt and a second, very quick bounce.
const data={v:1,name:'Shell under wood',spawn:[0,0,0],killY:-10,components:[
  {t:'platform',p:[0,-.5,0],s:[40,1,40]},
  {t:'enemy',foe:'turtle',p:[2,0,0],range:0,speed:0},
  {t:'crate',kind:'wood',p:[2.1,5.7,0]},
  {t:'gate',p:[-15,0,0]},
]};
await withSkateRuntime(async ({player:p,level,THREE,CONST,TUNING})=>{
  p.competitionMode=p.freeSkate=p.airFromSkate=false;
  p.camDir.set(0,0,-1);
  const turtle=level.enemies[0], wood=level.crates[0];
  level.killEnemy(turtle);
  const joints=['head','wrist-left','wrist-right'].map(name=>p.group.getObjectByName(name));
  const bounces=[];
  let previous,checkUntil=-1,bonk=-1,peak=0;
  for(let frame=0;frame<115;frame++){
    const input=p.rawInput=makeInput({jumpPressed:frame===4,jumpReleased:frame===11,
      jumpHeld:frame>=4&&frame<11||frame>=90,moveX:frame>=16&&frame<28?1:0});
    const falling=p.vVel<0;
    p.restoreRenderPose();p.beginFixedStep();
    p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);p.commitRenderStep(level);
    if(falling&&p.vVel>0){
      assert.equal(p.pos.y,turtle.shell.box.max.y+.02);
      assert.equal(p.animationRuntime.activeClipId,'player.native-air-jump');
      bounces.push(p.vVel);
      checkUntil=frame+2;
    }
    if(!wood.alive&&bonk<0){
      assert.equal(p.vVel,2);
      bonk=frame;
      checkUntil=frame+4;
    }
    // Measure relative to the moving root so the instant impulse itself
    // counts neither as a pop nor as a way to hide a reversed arm swing.
    const pose=joints.map(node=>node.getWorldPosition(new THREE.Vector3()).sub(p.pos));
    if(frame<=checkUntil)pose.forEach((point,i)=>{
      const travel=point.distanceTo(previous[i]);
      assert.ok(travel<.3,`${joints[i].name} moved ${travel} m in frame ${frame}`);
      peak=Math.max(peak,travel);
    });
    previous=pose;
  }
  assert.ok(bonk>0,'missed the overhead crate');
  assert.deepEqual(bounces,[TUNING.arrowBounce,TUNING.arrowBounce,TUNING.arrowBounce*TUNING.arrowBoostMult]);
  console.log(`Shell bounces and overhead strike passed. Largest head/wrist step ${peak.toFixed(3)} m.`);
},{animationScheme:'D',levelEntry:{id:'shell-bounce-motion',name:data.name,data}});
