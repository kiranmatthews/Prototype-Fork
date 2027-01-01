// Optional skinning tool. Keep the renderer and the game independent of Blender.
// See tools/enemies/README.md. The GLBs and this checkout must describe the same rigs.
import {writeViewer} from './offline/pack.mjs';
import {withSkateRuntime} from '../jungle-cup-harness.mjs';
import {spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {accessSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';

const [, ,archive,output]=process.argv;
assert.ok(archive && output, 'Usage: node tools/enemies/sample-motion.mjs <enemy-lab-rigs.zip> <new-output-directory>');
accessSync(archive);
const temp=mkdtempSync(join(tmpdir(),'rig-takes-'));
try {
  await capture(temp);
  const script=fileURLToPath(new URL('./blender-library.py',import.meta.url));
  const result=spawnSync(process.env.BLENDER||'blender',[
    '--background','--factory-startup','--disable-autoexec','--python-exit-code','1',
    '--python',script,'--',resolve(archive),temp,resolve(output),
  ],{stdio:'inherit'});
  if(result.error)throw result.error;
  assert.equal(result.status,0,'Blender library check failed');
  await writeViewer(temp,output);
} finally {
  rmSync(temp,{recursive:true,force:true});
}

async function capture(dir){
  const data={v:1,name:'lab',spawn:[0,.1,6],killY:-10,components:[{t:'platform',p:[0,-.5,0],s:[24,1,40]},{t:'gate',p:[0,0,-15]}]};
  await withSkateRuntime(async ({Level,THREE:T,server,TUNING,CONST})=>{
   const mod=k=>server.ssrLoadModule('/src/enemies/'+k+'.ts');
   const {ENEMY_KINDS}=await mod('types');
   const {ENEMY_ROSTER,BOARD_OPPONENTS}=await mod('catalog');
   const {deflectSpin}=await mod('combat');
   const {sampleCarrierPose}=await mod('carrierVisual');
   const {landPress}=await mod('press');
   const {createRig}=await mod('rig');
   const dt=CONST.fixedStep;
   const distances={sentry:6,burst:6,mortar:7,disc:10,seeker:10,nest:6,runner:2.65,pounce:4.5,intercept:3.2, striker:6,
     crossing:0,jet:4,antiAir:0,sideswipe:21,roadblock:22,railRider:22,orbit:0,dropper:1.2,swoop:4.5,grindosaurus:4,cable:3,duelist:1.4,skimmer:3};
   // Match the inspection floor. Move the probe to elicit specific reactions.
   const duration={sideswipe:280,roadblock:280,orbit:295,runner:362,sweeper:320,jet:333,grindosaurus:365,intercept:285};
   const local=b=>[...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()];
   for(const kind of [...ENEMY_KINDS,'grindosaurus']){
    const role=ENEMY_ROSTER[kind]||BOARD_OPPONENTS[kind],aqua=kind==='skimmer';
    const rail=kind==='grindosaurus';
    const world=new T.Scene();
    const level=new Level(world,{id:'enemy-test',name:'Inspection',data:{
      v:1,name:'Inspection',spawn:[0,.1,8],killY:-18,components:[
        {t:'platform',p:[0,aqua?-3.3:-.5,0],s:[42,1,64]},
        ...(kind==='railRider'?[{t:'rail',p:[0,.8,5],len:40}]:[]),
        rail?{t:'grindosaurus',p:[0,0,0],range:role.range,speed:role.speed,coverage:.65}:
        {t:'enemy',foe:kind,p:[kind==='sideswipe'?2.6:0,kind==='railRider'?.8:0,0],
          range:role.range,speed:role.speed,aloft:kind==='skimmer',yaw:kind==='runner'?90:kind==='sideswipe'?180:0},
        {t:'gate',p:[0,0,-17]},
      ],
    }});
    const bind=createRig(kind);
    const e=level.enemies[0]??level.grindosauri[0];
    const visual=kind==='carrier'?bind:e.visual,b=visual.skeleton.bones;
    const top=visual.group, bearing=visual.body, mesh=top.getObjectByName('Proxy');
    assert.equal(mesh.parent,bearing);
    const nodes=[top,bearing,...b],rest=[bind.group,bind.body,...bind.skeleton.bones];
    assert.deepEqual(nodes.map(o=>o.name),rest.map(o=>o.name));
    const neutral=rest.map(local);
    const frameCount=duration[kind]??240;
    // Keep the world-space probes independent of the Blender action.
    const frames=[],keys=[],probes=[];
    const ball=new T.Vector3();
    let state='',marked=false;
    world.updateMatrixWorld(true);
    for(let i=0;i<frameCount;i++){
      level.playerPos.set(kind==='cable'?2:0,kind==='skimmer'?-1.62:0,distances[kind]??1.7);
      if(kind==='antiAir'&&i>=30){
        const t=(i-30)*dt, up=TUNING.jumpVelocity/TUNING.riseGravity;
        level.playerPos.y=Math.max(0,t<up?t*(TUNING.jumpVelocity-.5*TUNING.riseGravity*t):
          .5*TUNING.jumpVelocity*up-.5*TUNING.fallGravity*(t-up)**2);
      }
      if(kind==='roadblock'||kind==='sideswipe'||kind==='railRider'){
        level.enemyTargetBoard=i>=10;
        if(kind==='railRider'){
          level.playerPos.y=.8;
          level.enemyGrindRail=i>=10?level.rails[0]:null;
        }
        level.enemyBoardVelocity.set(0,0,level.enemyTargetBoard?-14:0);
        level.playerPos.z=Math.max(-25,distances[kind]-Math.max(0,i-10)*14*dt);
      }
      if(kind==='guard'){
        level.playerPos.x=i<48?2:i<120?-2:0;
        if(i===155){deflectSpin(e,{});keys.push([i+1,'Shield contact']);}
      }
      if(kind==='striker'&&i>116)level.playerPos.x=3.75;
      if(i===40&&(kind==='stompOnly'||kind==='duelist')&&e.spinRecoil)deflectSpin(e,{});
      if(kind==='press'&&(i===58||i===158))landPress(e);
      if(kind==='grindosaurus'&&i>=58&&i<138){e.loadRail();if(!marked){keys.push([i+1,'Rail load']);marked=true;}}
      level.update(dt);
      world.updateMatrixWorld(true);
      if(kind==='carrier')sampleCarrierPose(bind,e.visual);
      const row=nodes.map(local);
      assert.ok(row.flat().every(Number.isFinite),kind+' on frame '+i);
      frames.push(row);
      if(e.state!==state){state=e.state;keys.push([i+1,state]);}
      if(i%11===0||i===frameCount-1){
        const data=[];
        const pos=mesh.geometry.attributes.position;
        for(let j=0;j<pos.count;j+=Math.ceil(pos.count/40)){
          mesh.getVertexPosition(j,ball);mesh.localToWorld(ball);
          data.push([j,...ball.toArray()]);
        }
        probes.push([i+1,data]);
      }
    }
    assert.ok(keys.length>1||['grunt','spiker','slider','turtle','airlane','orbit'].includes(kind),kind+' never left '+state);
    console.log(kind,keys.map(([f,s])=>s+'@'+f).join(' '));
    writeFileSync(join(dir,kind+'.json'),JSON.stringify({kind,state:keys,bind:neutral,names:rest.map(o=>o.name),frames,probes},
      (key,v)=>typeof v==='number'?+v.toFixed(8):v));
    bind.mesh.geometry.dispose();bind.mesh.material.dispose();bind.skeleton.dispose();
    level.dispose();
   }
  },{levelEntry:{id:'sample',name:'demo',data}});
}
