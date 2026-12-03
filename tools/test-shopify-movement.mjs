import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

await withSkateRuntime(async({THREE,server,scene,Player,CONST,TUNING})=>{
 globalThis.location=window.location;
 const {BoneManRuntime}=await server.ssrLoadModule('/src/shopifySkate/native.ts');
 const level=BoneManRuntime.prototype.makeLevel.call({scene});
 const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 const floor=new THREE.Mesh(new THREE.BoxGeometry(300,1,300),material);floor.position.y=-.5;
 const ledge=new THREE.Mesh(new THREE.BoxGeometry(8,4,8),material);ledge.position.set(30,2,-4);
 for(const mesh of [floor,ledge])mesh.userData={authoredGround:true,solidSides:true};
 level.addCollisionSurfaces([floor,ledge],[]);
 const p=new Player(scene);p.competitionMode=false;p.endlessDeaths=true;
 const tuning=JSON.stringify(TUNING),passed=[];
 const tick=(input={})=>{p.camDir.set(0,0,-1);p.step(CONST.fixedStep,makeInput(input),level);level.update(CONST.fixedStep);p.commitRenderStep(level);};
 const place=()=>{p.enterLevel('shopify-skate');p.respawn(level,true,true);for(let i=0;i<90;i++)tick();};
 const jump=()=>{for(let i=0;i<8;i++)tick({jumpHeld:true,jumpPressed:i===0});tick({jumpReleased:true});};
 try{
  assert.equal(level.skatepark,true);assert.equal(level.alwaysSkate,false);
  place();assert.equal(p.boardRolling,false);for(let i=0;i<45;i++)tick({moveY:1});
  assert.ok(p.pos.z<-2&&!p.boardRolling&&p.grounded);passed.push('run on foot');
  place();jump();assert.ok(!p.grounded&&p.vVel>0&&!p.airFromSkate);
  for(let i=0;i<5;i++)tick();tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});
  assert.ok(p.doubleJumpAir&&p.vVel>0);passed.push('foot jump + double jump');
  place();for(let i=0;i<20;i++)tick({grabHeld:true,grabPressed:i===0});assert.ok(p.crawling&&!p.boardRolling);passed.push('crouch');
  place();for(let i=0;i<25;i++)tick({moveY:1});tick({moveY:1,grabPressed:true,grabHeld:true});
  assert.ok(p.sliding);tick({jumpPressed:true,jumpHeld:true});tick({jumpHeld:true});tick({jumpReleased:true});
  assert.ok(p.slideJumpAir&&!p.boardRolling&&!p.grounded);passed.push('slide + slide jump');
  place();tick({spinPressed:true,spinHeld:true});assert.ok(p.spinTimer>0);passed.push('spin');
  place();jump();for(let i=0;i<4;i++)tick();tick({grabPressed:true,grabHeld:true});assert.ok(p.slamActive,'a fresh airborne Circle starts the slam');passed.push('air slam');
  place();for(let i=0;i<40;i++)tick({moveY:1,jumpHeld:true,jumpPressed:i===0});assert.equal(p.boardRolling,true);passed.push('mount');
  for(let i=0;i<180&&p.boardRolling;i++)tick({grabHeld:true,grabPressed:i===0});assert.equal(p.boardRolling,false);passed.push('brake + dismount');
  place();for(let i=0;i<40;i++)tick({moveY:1,jumpHeld:true,jumpPressed:i===0});tick({jumpReleased:true});
  assert.ok(p.boardOllieAir);tick({jumpPressed:true,jumpHeld:true});tick({jumpHeld:true});tick({jumpReleased:true});
  assert.ok(p.emergencyEjectLandingPending&&!p.boardRolling&&p.vVel>0);passed.push('Abandon Ship');
  place();p.pos.set(30,2.5,.4);p.prevPos.copy(p.pos);p.state='air';p.grounded=false;p.vVel=-1;p.lastVelZ=-5;
  p.rawInput=makeInput({moveY:1});assert.equal(p.tryLedgeGrabMesh(level),true);assert.equal(p.state,'hang');passed.push('imported mesh ledge grab');
  for(let i=0;i<300&&p.state==='hang';i++)tick({jumpPressed:i===12,jumpHeld:i>=12&&i<24,moveY:i>=12?1:0});
  for(let i=0;i<90&&!p.grounded&&p.state!=='hang';i++)tick();
  assert.ok(p.grounded&&p.pos.y>3.9&&!p.boardRolling,JSON.stringify({state:p.state,pos:p.pos.toArray(),phase:p.ledgePhase,t:p.ledgeClimbT,grounded:p.grounded}));passed.push('ledge climb');
  assert.equal(JSON.stringify(TUNING),tuning,'the native movement tuning is unchanged');
  console.log('PASS Shopify full movement: '+passed.join(', '));
 }finally{level.dispose();}
},{levelEntry:{id:'shopify-harness',name:'Shopify harness',data:{v:1,name:'Shopify harness',spawn:[0,0,0],killY:-60,components:[]}}});
