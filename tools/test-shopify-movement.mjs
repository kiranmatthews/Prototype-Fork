import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

await withSkateRuntime(async({THREE,server,scene,Player,CONST,TUNING})=>{
 globalThis.location=window.location;
 document.documentElement.style??={};
 document.documentElement.style.setProperty??=(()=>{});
 const {BoneManRuntime,adoptPark}=await server.ssrLoadModule('/src/shopifySkate/native.ts');
 const {standRailsFree}=await server.ssrLoadModule('/src/shopifySkate/railBars.ts');
 const {Rail}=await server.ssrLoadModule('/src/rails.ts');
 const level=BoneManRuntime.prototype.makeLevel.call({scene});
 const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 const floor=new THREE.Mesh(new THREE.BoxGeometry(300,1,300),material);floor.position.y=-.5;floor.updateMatrixWorld(true);
 const ledge=new THREE.Mesh(new THREE.BoxGeometry(8,4,8),material);ledge.position.set(30,2,-4);ledge.updateMatrixWorld(true);
 // Freestanding Shopify-style raised rail (y = 4.5 m over the floor) with its own tube collider mesh.
 const railTube=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.12,20),material);railTube.position.set(-20,4.44,-10);railTube.updateMatrixWorld(true);
 const freeRail=new Rail([new THREE.Vector3(-20,4.5,0),new THREE.Vector3(-20,4.5,-20)],false,false);
 for(const mesh of [floor,ledge,railTube])mesh.userData={authoredGround:true,solidSides:true};
 const solids=adoptPark(level,[{parts:[floor],moving:false},{parts:[ledge],moving:false},{parts:[railTube],moving:false}],[freeRail],[]);
 const p=new Player(scene);p.competitionMode=false;p.endlessDeaths=true;
 const freeRails=standRailsFree(level,[freeRail],p);
 assert.equal(freeRails.length,1,'freestanding Shopify rail should be detected as a bar');
 const tuning=JSON.stringify(TUNING),passed=[];
 const tick=(input={})=>{p.camDir.set(0,0,-1);p.step(CONST.fixedStep,makeInput(input),level);level.update(CONST.fixedStep);p.commitRenderStep(level);};
 const place=()=>{p.enterLevel('shopify-skate');p.respawn(level,true,true);for(let i=0;i<90;i++)tick();};
 const jump=()=>{for(let i=0;i<8;i++)tick({jumpHeld:true,jumpPressed:i===0});tick({jumpReleased:true});};
 const dropOnRail=()=>{
  p.pos.set(-20,5.15,-10);p.prevPos.copy(p.pos);p.axisF.set(0,0,-1);p.axisL.set(1,0,0);
  p.state='air';p.grounded=false;p.freeSkate=false;p.airFromSkate=false;p.airGrav='foot';p.airRose=true;p.vVel=-1.5;p.speed=0;p.walkVelocity.set(0,0,0);
  p.resetRenderInterpolation();
  for(let i=0;i<45;i++){tick();if(p.tightropeWalking||p.tightropeWreckActive||(p.grounded&&p.state==='ride'))break;}
 };
 try{
  assert.equal(level.skatepark,true);assert.equal(level.alwaysSkate,false);
  place();assert.equal(p.boardRolling,false);for(let i=0;i<45;i++)tick({moveY:1});
  assert.ok(p.pos.z<-2&&!p.boardRolling&&p.grounded);passed.push('run on foot');
  place();jump();assert.ok(!p.grounded&&p.vVel>0&&!p.airFromSkate);
  for(let i=0;i<5;i++)tick();tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});
  assert.ok(p.doubleJumpAir&&p.vVel>0);passed.push('foot jump + double jump');
  // Mid-air Spin Glide (on foot + 360 steering)
  place();jump();
  let sawGlide=false,minGlideVy=Infinity;const x0=p.pos.x;
  for(let i=0;i<90&&!p.grounded;i++){
   const trigger=!sawGlide&&p.vVel<=0.3;
   tick({spinPressed:trigger,spinHeld:sawGlide||trigger,moveX:(sawGlide||trigger)?1:0});
   if(p.airSpinGliding){sawGlide=true;minGlideVy=Math.min(minGlideVy,p.vVel);}
  }
  assert.ok(sawGlide&&minGlideVy>-(TUNING.spinGlideMaxFall+0.5)&&p.pos.x>x0+1.2,`Shopify Spin Glide failed: glide=${sawGlide}, minVy=${minGlideVy.toFixed(2)}, dx=${(p.pos.x-x0).toFixed(2)}`);
  passed.push('mid-air spin glide');
  place();for(let i=0;i<20;i++)tick({grabHeld:true,grabPressed:i===0});assert.ok(p.crawling&&!p.boardRolling);passed.push('crouch');
  place();for(let i=0;i<25;i++)tick({moveY:1});tick({moveY:1,grabPressed:true,grabHeld:true});
  assert.ok(p.sliding);tick({jumpPressed:true,jumpHeld:true});tick({jumpHeld:true});tick({jumpReleased:true});
  assert.ok(p.slideJumpAir&&!p.boardRolling&&!p.grounded);passed.push('slide + slide jump');
  place();tick({spinPressed:true,spinHeld:true});assert.ok(p.spinTimer>0);passed.push('spin');
  place();jump();for(let i=0;i<4;i++)tick();tick({grabPressed:true,grabHeld:true});assert.ok(p.slamActive,'a fresh airborne Circle starts the slam');passed.push('air slam');
  place();for(let i=0;i<40;i++)tick({moveY:1,jumpHeld:true,jumpPressed:i===0});assert.equal(p.boardRolling,true);passed.push('mount');
  for(let i=0;i<180&&p.boardRolling;i++)tick({grabHeld:true,grabPressed:i===0});assert.equal(p.boardRolling,false);passed.push('brake + dismount');
  place();for(let i=0;i<40;i++)tick({moveY:1,jumpHeld:true,jumpPressed:i===0});tick({jumpReleased:true});
  assert.ok(p.boardOllieAir);
  // One tap in the ollie's air is the board's double jump; a rapid second tap is Abandon Ship.
  tick({jumpPressed:true,jumpHeld:true});tick({jumpHeld:true});tick({jumpReleased:true});
  assert.ok(p.lastJumpType==='Board Double Jump'&&p.boardRolling&&!p.emergencyEjectLandingPending&&p.vVel>0);passed.push('board double jump');
  tick({jumpPressed:true,jumpHeld:true});tick({jumpHeld:true});tick({jumpReleased:true});
  assert.ok(p.emergencyEjectLandingPending&&!p.boardRolling&&p.vVel>0);passed.push('Abandon Ship');
  // Spin Glide right out of Abandon Ship
  let sawAbandonGlide=false;
  for(let i=0;i<60&&!p.grounded;i++){tick({spinPressed:i===3,spinHeld:i>=3,moveX:i>=3?-1:0});if(p.airSpinGliding){sawAbandonGlide=true;break;}}
  assert.ok(sawAbandonGlide,'Spin Glide must work right out of Abandon Ship');passed.push('Abandon Ship -> spin glide');
  // Skinny rail tightrope walk (forward + backward), jump-to-grind, and hilarious re-land wreck
  place();dropOnRail();
  assert.equal(p.tightropeWalking,true,'landing on foot atop a freestanding Shopify rail must enter tightrope walk');
  const z0=p.pos.z;for(let i=0;i<20&&p.tightropeWalking;i++)tick({moveY:1});const zFwd=p.pos.z;
  assert.ok(p.tightropeWalking&&zFwd<z0-0.5,'tightrope forward walk on Shopify rail');
  for(let i=0;i<20&&p.tightropeWalking;i++)tick({moveY:-1});
  assert.ok(p.tightropeWalking&&p.pos.z>zFwd+0.35,'tightrope backward walk on Shopify rail');
  passed.push('rail tightrope walk');
  // Jump off -> catch Triangle grind -> pressing Circle stays on top of the rail!
  tick({jumpPressed:true,jumpHeld:true});for(let i=0;i<5;i++)tick({jumpHeld:true});tick({jumpReleased:true});
  let gotGrind=false;
  for(let i=0;i<45;i++){
   tick({grindPressed:i===8,grindHeld:i>=8});
   if(p.state==='grind'){gotGrind=true;break;}
  }
  assert.ok(gotGrind,'jump off tightrope into Triangle grind on Shopify rail');
  for(let i=0;i<20;i++)tick({grabPressed:i===0,grabHeld:true});
  assert.equal(p.state,'grind','Circle on a high rail must keep grinding on top');
  assert.ok(p.pos.y>=4.5,'Circle on a high rail must stay on top of the bar');
  passed.push('tightrope -> grind');
  // Jump off tightrope -> re-land on foot -> zero-bounce physical ragdoll nutshot!
  place();dropOnRail();assert.equal(p.tightropeWalking,true);
  for(let i=0;i<6;i++)tick();
  tick({jumpPressed:true,jumpHeld:true});for(let i=0;i<4;i++)tick({jumpHeld:true});tick({jumpReleased:true});
  let sawNutshot=false,nutshotRagdoll=false,nutshotPeakVy=-Infinity;
  for(let i=0;i<140;i++){
   tick();
   if(!sawNutshot&&p.isBailing&&p.tightropeWreckActive&&p.railBailType==='nutshot'){
    sawNutshot=true;
    nutshotRagdoll=p.articulated?.active===true&&p.articulated.rail===freeRail;
   }
   if(sawNutshot)nutshotPeakVy=Math.max(nutshotPeakVy,p.vVel);
  }
  assert.ok(sawNutshot&&nutshotRagdoll&&nutshotPeakVy<=0.7,`re-landing on foot on freestanding Shopify rail must trigger zero-bounce ragdoll nutshot (saw=${sawNutshot}, rag=${nutshotRagdoll}, peakVy=${nutshotPeakVy.toFixed(2)})`);
  passed.push('rail ragdoll nutshot');
  // First-jump Body Slam directly onto freestanding Shopify rail -> heavy ragdoll slam bail!
  place();
  p.pos.set(-20,7.2,-10);p.prevPos.copy(p.pos);p.axisF.set(0,0,-1);p.axisL.set(1,0,0);
  p.state='air';p.grounded=false;p.freeSkate=false;p.airFromSkate=false;p.airGrav='foot';p.airRose=true;p.vVel=0.2;p.speed=0;p.walkVelocity.set(0,0,0);
  p.resetRenderInterpolation();
  let sawRailSlam=false,slamSeverity=0;
  for(let i=0;i<90;i++){
   tick(i===1?{grabPressed:true,grabHeld:true}:{});
   if(p.isBailing&&p.railBailType==='slam'){sawRailSlam=p.articulated?.active===true&&p.articulated.rail===freeRail;slamSeverity=p.bailSeverity;break;}
  }
  assert.ok(sawRailSlam&&slamSeverity>=20,`Body Slam onto freestanding Shopify rail must trigger heavy ragdoll slam bail (saw=${sawRailSlam}, sev=${slamSeverity.toFixed(2)})`);
  passed.push('rail body-slam bail');
  place();p.pos.set(30,2.5,.4);p.prevPos.copy(p.pos);p.state='air';p.grounded=false;p.vVel=-1;p.lastVelZ=-5;
  p.rawInput=makeInput({moveY:1});assert.equal(p.tryLedgeGrabMesh(level),true);assert.equal(p.state,'hang');passed.push('imported mesh ledge grab');
  for(let i=0;i<300&&p.state==='hang';i++)tick({jumpPressed:i===12,jumpHeld:i>=12&&i<24,moveY:i>=12?1:0});
  for(let i=0;i<90&&!p.grounded&&p.state!=='hang';i++)tick();
  assert.ok(p.grounded&&p.pos.y>3.9&&!p.boardRolling,JSON.stringify({state:p.state,pos:p.pos.toArray(),phase:p.ledgePhase,t:p.ledgeClimbT,grounded:p.grounded}));passed.push('ledge climb');
  assert.equal(JSON.stringify(TUNING),tuning,'the native movement tuning is unchanged');
  console.log('PASS Shopify full movement: '+passed.join(', '));
 }finally{for(const m of solids)m.geometry.dispose();level.dispose();}
},{levelEntry:{id:'shopify-harness',name:'Shopify harness',data:{v:1,name:'Shopify harness',spawn:[0,0,0],killY:-60,components:[]}}});
