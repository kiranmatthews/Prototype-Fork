import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import {createServer} from 'vite';

// The bail lab shows a fall through the game's own camera: src/corridorCamera.ts, the course rig of
// src/main.ts kept as a class a lab can use. Here the production rig itself is run (updateBaseCamera,
// lifted out of main.ts with its own closure state, behind updateCamera's own fall hold) beside that
// class, from one scripted rider, and the two shots are held to the same eye, view, lens and control
// frame in every drawn frame.
//
// When this fails the course rig has changed: make the same change in src/corridorCamera.ts.
const main=await readFile(new URL('../src/main.ts',import.meta.url),'utf8');
const ast=ts.createSourceFile('main.ts',main,ts.ScriptTarget.Latest,true);
const declared=name=>{
 const node=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text===name);
 assert.ok(node,`missing ${name}`);return node;
};
const declarations=ast.statements.filter(n=>ts.isVariableStatement(n)&&
 n.getStart(ast)>=main.indexOf('const camTarget =')&&n.end<=main.indexOf('const cameraViewFraming ='));
const hold=declared('updateCamera').body.statements.find(n=>ts.isIfStatement(n)&&
 n.expression.getText(ast).startsWith('cameraFallHold.shouldHold('));
assert.ok(hold,'updateCamera no longer holds the shot through cameraFallHold.shouldHold');
const levelSource=await readFile(new URL('../src/level.ts',import.meta.url),'utf8');
const levelAst=ts.createSourceFile('level.ts',levelSource,ts.ScriptTarget.Latest,true);
const cursor=levelAst.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='newLaneCursor');
assert.ok(cursor);
const code=ts.transpileModule([
 cursor.getText(levelAst).replace(/^export /,''),...declarations.map(n=>n.getText(ast)),'let chaseFilms=false,cameraRigChanged=false;',
 declared('updateBaseCamera').getText(ast),
 `function frame(dt: number): void { ${hold.getText(ast)} updateBaseCamera(dt); }`,
 '({frame,control:camControlDir})',
].join('\n'),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;

const server=await createServer({appType:'custom',logLevel:'silent',server:{middlewareMode:true,hmr:false,ws:false}});
try {
 const dependencies={THREE};
 for(const module of ['tuning','cameraRig','cameraLook','cameraSpeedEffect','skateChaseCamera','parkChaseCamera','cameraHeroFraming','launchCamera'])
  Object.assign(dependencies,await server.ssrLoadModule(`/src/${module}.ts`));
 const {CorridorCamera}=await server.ssrLoadModule('/src/corridorCamera.ts');
 const {TUNING}=dependencies;
 assert.ok(TUNING.chaseCam<=.5,'the course rig is the game\'s ordinary camera only while the tuner\'s chase camera is off');

 const makeRider=()=>({
  renderPosition:new THREE.Vector3(0,0,0),renderSnapVersion:1,
  cameraSkateSpeed:0,speed:0,grounded:true,state:'idle',alignPose:0,
  groundBelowY:0,groundBelowIsFatal:false,waterDeathSurface:null,swimming:false,waterJumping:false,
  wallPlantCameraLift:0,launchCameraPresentation:null,loopPresentationFrame:null,twistingSpaceAir:false,
  cameraPoseYOffset:0,cameraPoseBounds:new THREE.Box3(),balanceMeter:null,verticalLoopOffset:0,
  landing:null,recoverable:false,
  cameraLandingAhead(){return this.landing;},cameraCanRecoverFall(){return this.recoverable;},
 });
 const makeLevel=(extra={},course=null)=>({skatepark:false,boulder:null,groundMeshes:[],killY:-16,
  zoneAt:()=>null,cameraDirAt:()=>course,...extra});
 // The game's frame: the hold, then the rig. Its camera, rider, level and stick are the context's.
 const makeGame=(player,level)=>{
  const context={...dependencies,
   launchCamera:new dependencies.LaunchCamera(),cameraFallHold:new dependencies.CameraFallHold(),
   camera:new THREE.PerspectiveCamera(49,16/9,.1,400),player,input:{lookX:0,lookY:0},level,
   current:{id:'corridor-camera-fixture'},worldMapController:null,oceanOverview:false,oceanReview:false,BOULDER_FOV:27,
   loopCameraFraming:{active:false},cameraHeroFraming:new dependencies.CameraHeroFraming(),
  };
  return Object.assign(context,runInNewContext(code,context));
 };

 // One rider, scripted through everything the course rig answers to. Frame times vary as they do in play,
 // a paused draw (no time) among them.
 const times=[1/60,1/60,1/30,1/144,1/60,0,1/60,1/45];
 const script=(r,input)=>{
  const p=r.renderPosition;
  let t=0;
  const ground=(y=0)=>{p.y=y;r.groundBelowY=y;r.grounded=true;r.state='run';};
  const air=()=>{r.grounded=false;r.state='air';};
  const respawn=()=>{p.set(0,0,0);ground();r.state='idle';r.speed=0;r.cameraSkateSpeed=0;r.groundBelowIsFatal=false;
   r.waterDeathSurface=null;r.landing=null;r.recoverable=false;r.renderSnapVersion++;t=0;};
  return [
   ['standing',24,()=>{}],
   ['running down the course',90,dt=>{r.state='run';r.speed=6;p.z-=6*dt;}],
   ['running at the camera',150,dt=>{r.speed=-5;p.z+=5*dt;}],
   ['strafing',80,(dt,i)=>{r.speed=0;p.x+=(i<40?4:-4)*dt;}],
   ['a jump higher than the frame',130,(dt,i)=>{
    if(i===0){t=0;air();}
    if(!r.grounded){t+=dt;p.y=13*t-10*t*t;p.z-=5*dt;if(p.y<=0&&t>0)ground();}
   }],
   ['skating fast',150,(dt,i)=>{r.state='ride';r.speed=r.cameraSkateSpeed=Math.min(TUNING.maxSpeed+1,i*.25);p.z-=r.speed*dt;}],
   ['rolling to a stop',70,dt=>{r.speed=r.cameraSkateSpeed=Math.max(0,r.speed-14*dt);p.z-=r.speed*dt;}],
   ['a grind with a lean',100,(dt,i)=>{r.state='grind';r.grounded=false;p.y=1.1;r.speed=r.cameraSkateSpeed=7;p.z-=7*dt;
    r.balanceMeter={mode:'grind',bal:.7*Math.sin(i/9)};}],
   ['off the rail',40,(dt,i)=>{
    if(i===0){t=0;air();r.balanceMeter=null;}
    if(!r.grounded){t+=dt;p.y=1.1-10*t*t;p.z-=5*dt;if(p.y<=0)ground();}
   }],
   ['a manual',24,dt=>{r.balanceMeter={mode:'manual',bal:.6};p.z-=5*dt;}],
   ['a drop to a floor below',100,(dt,i)=>{
    if(i===0){t=0;air();r.balanceMeter=null;r.groundBelowY=-5;}
    if(!r.grounded){t+=dt;p.y=-10*t*t;p.z-=4*dt;if(p.y<=-5)ground(-5);}
   }],
   ['back up a slope',60,(dt,i)=>{ground(Math.min(0,-5+i/10));p.z-=4*dt;}],
   ['a wall-kick chain',110,(dt,i)=>{
    if(i===0)air();
    r.wallPlantCameraLift=THREE.MathUtils.clamp(Math.min(i,90-i)/20,0,1);
    p.y=6*Math.sin(Math.min(1,i/100)*Math.PI);if(i>=100)ground();
   }],
   ['looking round',90,(dt,i)=>{input.lookX=i<45?.8:0;input.lookY=i<45?-.5:0;}],
   ['swimming',60,(dt,i)=>{r.swimming=true;r.grounded=false;r.state='swim';p.y=-.6;r.groundBelowY=-3;p.z-=2*dt;}],
   ['a jump out of the water',40,(dt,i)=>{r.swimming=false;r.waterJumping=i<30;air();
    p.y=-.6+1.6*Math.sin(Math.min(1,i/30)*Math.PI);if(i>=30)ground();}],
   ['a fall into the void',110,(dt,i)=>{
    if(i===0){t=0;air();r.groundBelowY=null;}
    if(i<90){t+=dt;p.y=-10*t*t;p.z-=3*dt;if(p.y<-16)r.state='dead';}
    else if(i===90)respawn();
   }],
   ['a fall with a landing ahead',90,(dt,i)=>{
    if(i===0){t=0;air();r.groundBelowY=null;r.landing=-3;}
    if(i<70){if(!r.grounded){t+=dt;p.y=-10*t*t;p.z-=6*dt;if(p.y<=-3)ground(-3);}}
    else if(i===70)respawn();
   }],
   ['a fall the course can recover',60,(dt,i)=>{
    if(i===0){t=0;air();r.groundBelowY=null;r.recoverable=true;}
    if(i<45){t+=dt;p.y=-10*t*t;p.z-=3*dt;}else if(i===45)respawn();
   }],
   ['a fall onto a floor that kills',60,(dt,i)=>{
    if(i===0){t=0;air();r.groundBelowY=-4;r.groundBelowIsFatal=true;}
    if(i<45){t+=dt;p.y=Math.max(-4,-10*t*t);p.z-=3*dt;}else if(i===45)respawn();
   }],
   ['drowning',60,(dt,i)=>{
    if(i===0){r.waterDeathSurface=-1;air();p.y=-1;}
    if(i<45)p.y-=1.2*dt;else if(i===45)respawn();
   }],
   ['standing again',20,()=>{}],
  ];
 };

 const courses=[
  ['a plain course',{},null],
  ['a course with its own rig and full jump follow',{cameraRig:{camDist:6.4,camHeight:3.6,camPitch:17,camFov:42},cameraAirLift:1},null],
  ['a deep-drop course',{fallRecoveryDrop:{}},null],
  ['a course that runs another way',{},{x:Math.sin(.7),z:-Math.cos(.7)}],
 ];
 const roll=camera=>Math.abs(Math.asin(THREE.MathUtils.clamp(camera.matrixWorld.elements[1],-1,1)))*180/Math.PI;
 let frames=0;
 const seen={};
 for(const [courseName,extra,course] of courses){
  const rider=makeRider(),level=makeLevel(extra,course);
  const game=makeGame(rider,level);
  const lab=new CorridorCamera(course??undefined),labCamera=new THREE.PerspectiveCamera(49,16/9,.1,400);
  const forward=new THREE.Vector3(course?.x??0,0,course?.z??-1).normalize();
  const last=new THREE.Vector3(),moved=new THREE.Vector3();
  let k=0;
  for(const [name,count,step] of script(rider,game.input)){
   const stat=seen[`${courseName}: ${name}`]={lens:0,roll:0,behind:0,held:0,low:Infinity,high:-Infinity,rise:-Infinity};
   for(let i=0;i<count;i++){
    const dt=times[k++%times.length];
    moved.copy(rider.renderPosition);
    step(dt,i);
    const p=rider.renderPosition;
    rider.cameraPoseBounds.min.set(p.x-.45,p.y,p.z-.45);rider.cameraPoseBounds.max.set(p.x+.45,p.y+1.8,p.z+.45);
    last.copy(game.camera.position);
    game.frame(dt);
    lab.update(labCamera,rider,level,dt,game.input.lookX,game.input.lookY);
    game.camera.updateMatrixWorld();labCamera.updateMatrixWorld();
    const eye=game.camera.position.distanceTo(labCamera.position);
    const view=game.camera.quaternion.angleTo(labCamera.quaternion)*180/Math.PI;
    const lens=Math.abs(game.camera.fov-labCamera.fov);
    const control=game.control.distanceTo(lab.control);
    assert.ok(eye<1e-9&&view<1e-4&&lens<1e-9&&control<1e-9,
     `${courseName}, ${name}, frame ${i}: the lab's game camera is not the game's `+
     `(eye ${(eye*100).toFixed(4)} cm, view ${view.toFixed(5)}°, lens ${lens.toFixed(5)}°, control frame ${control.toExponential(1)} apart). `+
     'The course rig in src/main.ts has changed: make the same change in src/corridorCamera.ts.');
    stat.lens=Math.max(stat.lens,game.camera.fov);stat.roll=Math.max(stat.roll,roll(game.camera));
    stat.behind=Math.max(stat.behind,-(game.camera.position.x-p.x)*forward.x-(game.camera.position.z-p.z)*forward.z);
    stat.low=Math.min(stat.low,game.camera.position.y);stat.high=Math.max(stat.high,game.camera.position.y);
    stat.rise=Math.max(stat.rise,p.y);
    if(dt>0&&moved.distanceTo(p)>1e-6&&last.distanceTo(game.camera.position)<1e-12)stat.held++;
    frames++;
   }
  }
  // The lab places the shot outright when a fall is restarted or the view is switched: where the game's
  // first frame puts it. (The rig leaves a lens within 0.005° of its mark alone, so that is the lens's measure.)
  const fresh=makeGame(rider,level);
  fresh.frame(1/60);
  lab.update(labCamera,rider,level,1/60,0,0,true);
  assert.ok(fresh.camera.position.distanceTo(labCamera.position)<1e-9&&
   fresh.camera.quaternion.angleTo(labCamera.quaternion)<1e-6&&Math.abs(fresh.camera.fov-labCamera.fov)<=.005,
   `${courseName}: a placed shot differs from the game's first frame`);
 }

 // The script really did put the rig through its paces (so the comparison above is of something).
 const plain=name=>seen[`a plain course: ${name}`],follow=name=>seen[`a course with its own rig and full jump follow: ${name}`];
 assert.ok(plain('standing').behind>TUNING.camDist-.01&&plain('standing').behind<TUNING.camDist+.01,'the standing shot is not the tuner\'s distance back');
 assert.ok(plain('running at the camera').behind>TUNING.camDist+2,'the rig never backed off for a run at the lens');
 assert.ok(plain('skating fast').lens>TUNING.camFov+1,'the lens never widened with board speed');
 assert.ok(plain('a grind with a lean').roll>2,'the horizon never leaned with the grind needle');
 assert.ok(plain('a manual').roll<.5,'a manual must not roll the shot');
 assert.ok(plain('a jump higher than the frame').rise>4&&plain('a jump higher than the frame').high-plain('standing').high<1.5,
  'on a plain course a jump rises through the frame: the rig lifts only by what the frame cannot hold');
 assert.ok(follow('a jump higher than the frame').high-follow('standing').high>3.5,'a full-follow course rides the jump up');
 assert.ok(plain('a drop to a floor below').low<plain('standing').low-4.5,'a drop to a floor below was not followed down');
 assert.ok(plain('a fall into the void').held>40,'the shot did not hold over a fall into the void');
 assert.ok(plain('a fall onto a floor that kills').held>20,'the shot did not hold over a fall onto a fatal floor');
 assert.ok(plain('a fall with a landing ahead').held===0&&plain('a fall the course can recover').held===0,'a fall that can be landed was held');
 assert.ok(plain('a wall-kick chain').high-plain('standing').high>4,'a wall-kick chain was not followed up');
 console.log(`PASS the lab's game camera is the game's course rig in ${frames} frames over ${courses.length} courses `+
  `(${Object.keys(seen).length/courses.length} movements each): eye, view, lens and control frame, with placed shots.`);
}finally{await server.close();}
