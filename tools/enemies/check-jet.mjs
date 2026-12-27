// node tools/enemies/check-jet.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Sweeping jet',spawn:[0,.1,16],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[96,1,96]},
  {t:'enemy',foe:'jet',p:[0,0,0],wake:14.5},
  {t:'enemy',foe:'jet',p:[30,0,0],yaw:90,wake:16},
  {t:'enemy',foe:'jet',p:[0,0,-30],yaw:180,wake:16},
  {t:'enemy',foe:'jet',p:[-30,0,0],yaw:-90,wake:16},
  {t:'enemy',foe:'jet',p:[-30,0,-30],wake:6,phase:1.2,cycle:3.6},
  {t:'gate',p:[0,0,-44]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({level,player:p,CONST,TUNING,step,THREE:T,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const dt=CONST.fixedStep, [post,east,south,west,phased]=level.enemies;
  const at=new T.Vector3(),v=new T.Vector3(),size=new T.Vector3(),origin=new T.Vector3(),box=new T.Box3();
  const mesh=post.group.getObjectByName('Proxy'),j=post.visual.joints,arc=39*Math.PI/180;
  const triangles=mesh.geometry.index.count/3;
  let error=0,poses=0;
  const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<1e-5,why+' '+a+' vs '+b);
  assert.equal(dt,1/60);
  assert.ok(triangles<30000&&mesh.isSkinnedMesh&&mesh.material.vertexColors);
  assert.ok(mesh.boundingSphere.radius>5.8);
  let meshes=0;
  post.group.traverse(o=>{if(o.isMesh)meshes++;});
  assert.equal(meshes,1);
  function reset(){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;p.freeSkate=false;
    p.invulnTimer=p.uberTimer=p.slideTimer=p.spinTimer=p.vVel=0;
    level.playerPos.copy(p.pos);
    for(const e of level.enemies){
      assert.ok(e.alive&&e.asleep&&!e.flungVel&&!e.signal.visible&&!e.touchHurt);
      assert.ok(!e.attackBox||e.attackBox.isEmpty());
      assert.equal(e.state,e===phased?'live':'idle');
      near(e.visual.joints.Terminal.position.z,0);
    }
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function start(n=0,e=post){
    reset();
    level.playerPos.copy(e.group.position).z+=5;
    tick(n);
  }
  function probe(e,x,z,y=.48,half=.0001){
    at.set(x,y,z).applyQuaternion(e.group.quaternion).add(e.group.position);
    box.setFromCenterAndSize(at,size.setScalar(2*half));
    return enemyAttackHits(e,box,0,origin,level);
  }
  function snapshot(e){
    return e.visual.skeleton.bones.flatMap(b=>[...b.position,...b.quaternion,...b.scale]);
  }
  // Measure the deformed skin at both ends of the actual firing line.
  // Stowed links must stay behind the mouth.
  function checkSkin(){
    const {origin,target,locked}=post.mind,skin=mesh.geometry.attributes.skinIndex;
    post.group.updateMatrixWorld(true);
    const beam=mesh.skeleton.bones.map(b=>b.name.startsWith('Jet'));
    const axis=at.set(0,0,1).transformDirection(j.Muzzle.matrixWorld);
    let tip=-Infinity,min=Infinity,max=-Infinity;
    for(let i=0;i<skin.count;i++){
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
      min=Math.min(min,v.y);max=Math.max(max,v.y);
      if(beam[skin.getX(i)])tip=Math.max(tip,v.sub(origin).dot(axis));
    }
    error=Math.max(error,Math.abs(min-post.baseY),Math.abs(max-post.box.max.y));
    if(post.state==='live'&&locked){
      error=Math.max(error,Math.abs(tip-origin.distanceTo(target)));
      near(j.Terminal.getWorldPosition(v).distanceTo(target),0,'jet end');
    }else assert.ok(tip<0,'inactive spray');
    assert.ok(error<1e-5,'skin drift '+error);
    poses++;
  }

  const stopped=snapshot(phased);
  for(const [e,yaw] of [[post,0],[east,Math.PI/2],[south,Math.PI],[west,-Math.PI/2]]){
    reset();tick(24);
    assert.ok(e.asleep);near(e.group.rotation.y,yaw);
    level.playerPos.copy(e.group.position).z+=5;
    const joints=e.visual.joints;
    for(let i=1;i<=264;i++){
      tick();
      const t=i%192,live=t>=42&&t<102;
      assert.equal(e.state,t<42?'charge':live?'live':'recover','phase '+i);
      assert.equal(e.signal.visible,t<102);
      assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),live);
      assert.ok(e.spinKill&&e.stompKill&&e.slamKill&&e.meleeKill&&!e.touchHurt);
      assert.ok(e.group.position.equals(e.homePosition)&&Math.abs(e.mind.blades)<=arc+1e-6);
      near(joints.Turntable.rotation.y,e.mind.blades);
      assert.ok(e.visual.getMuzzlePosition(v));
      near(v.distanceTo(e.mind.origin),0,'muzzle');
      if(e===post&&i<=192)checkSkin();
      if(t>=18&&t<=48)near(e.mind.blades,i>192?arc:-arc,'stop');
      if(t===41)assert.ok(e.mind.warning>.99&&joints.Pump.scale.y<.95);
      if(t===52)assert.ok(joints.Pump.scale.y>1);
      if(t===102)near(joints.Muzzle.position.z,.525,'begin folding');
      if(t===110)assert.ok(joints.Muzzle.position.z>.35&&joints.Muzzle.position.z<.49);
      if(t===122)near(joints.Muzzle.position.z,.31,'folded');
      if(t===145)near(joints.Pump.scale.y,1,'settle');
      if(i%17===0){
        const old=snapshot(e),warning=e.mind.warning;
        level.updateEnemies(0);
        assert.deepEqual(snapshot(e),old);near(e.mind.warning,warning);
      }
      if(!live)continue;
      const a=e.mind.blades,r=e.mind.pathPhase;
      assert.ok(probe(e,Math.sin(a)*(r-.02),Math.cos(a)*(r-.02)),'visible contact');
      assert.ok(!probe(e,Math.sin(a)*(r+.02),Math.cos(a)*(r+.02)),'past end');
      assert.ok(!probe(e,0,-1.3,.48,.4)&&!probe(e,4.8,3.5,.48,.4));
      if(t===72){
        near(a,0);near(r,5.8);
        for(const [x,z,y,hit] of [[0,1.04,.48,false],[0,1.06,.48,true],[.19,1.25,.48,true],
          [.21,1.25,.48,false],[.16,5.72,.48,false],[0,5.79,.48,true],[0,1.15,.69,false],
          [0,1.15,.67,true],[0,1.15,.27,false],[0,1.15,.29,true]]){
          assert.equal(probe(e,x,z,y),hit,'edge '+[yaw,x,z,y]);
        }
      }
      if(t===73)assert.ok(!probe(e,0,5.5),'old bearing still live');
      if(t===49)assert.ok(!probe(e,0,2.5,.48,.4),'empty corner of broad box');
    }
    assert.deepEqual(snapshot(phased),stopped);
  }
  start(1,phased);
  assert.ok(phased.signal.visible&&phased.state==='live');
  tick(29);assert.equal(phased.state,'recover');
  tick(114);assert.equal(phased.state,'charge');

  const wall=new T.Box3(new T.Vector3(-1,0,2.7),new T.Vector3(1,1.1,2.8));
  level.walls.push(wall);start(72);
  near(post.mind.target.z,2.7,'wall');
  assert.ok(probe(post,0,2)&&!probe(post,0,3));checkSkin();
  level.walls.pop();tick();
  near(post.mind.pathPhase,2.9,'cover release');
  wall.min.set(-1,0,.72);wall.max.set(1,1,.8);level.walls.push(wall);tick();
  assert.ok(!post.signal.visible&&post.attackBox.isEmpty());near(j.Terminal.position.z,0);
  level.walls.pop();
  // At ignition a removed wall or broken crate cannot reveal a long
  // damaging line in a single step, even while the stream is growing.
  const screen=new T.Box3(new T.Vector3(-2,0,1.25),new T.Vector3(2,1.1,1.4));
  for(const frame of [41,42,44,46,48]){
    level.walls.push(screen);start(frame);
    const old=post.mind.jetClearance;
    assert.ok(old<2&&post.mind.pathPhase<=old,'cover limits ignition');
    level.walls.pop();tick();
    assert.ok(post.mind.jetClearance<=old+12*dt+1e-6&&post.mind.pathPhase<=post.mind.jetClearance,
      'instant ignition through cover at '+frame);
  }
  // The lab crate stands off-axis. The near edge of the slanted jet,
  // including its width, must stop at the face of the box.
  wall.setFromCenterAndSize(at.set(2.1,.48,3.3),size.setScalar(.96));
  level.walls.push(wall);start(90);
  assert.ok(post.mind.pathPhase>3&&post.mind.pathPhase<3.6);
  near(post.mind.target.z+.21*Math.sin(post.mind.blades),wall.min.z);
  assert.ok(!probe(post,2.65,3.75));checkSkin();
  level.walls.pop();
  const deck=new T.Mesh(new T.BoxGeometry(2,1,.2),new T.MeshBasicMaterial());
  deck.position.set(0,.5,2.9);deck.updateMatrixWorld();
  level.groundMeshes.push(deck);start(72);
  near(post.mind.target.z,2.8,'deck');checkSkin();
  level.groundMeshes.pop();deck.geometry.dispose();deck.material.dispose();
  // The falling crate reaches the jet after the enemy tick.
  start(71);
  const crate={alive:true,box:new T.Box3(),mesh:new T.Group(),fallVel:6};
  crate.mesh.userData.groundBaseY=0;crate.mesh.position.set(0,1.2,3);
  crate.box.setFromCenterAndSize(crate.mesh.position,size.setScalar(.96));
  level.crates.push(crate);level.update(dt);
  near(post.mind.target.z,2.52,'falling crate');checkSkin();
  crate.alive=false;tick();near(post.mind.pathPhase,2.72,'broken crate');
  level.crates.pop();

  for(const action of ['spin','slide','stomp','slam']){
    const landing=action==='stomp'||action==='slam';
    start(72);
    p.pos.set(0,landing?post.box.max.y-.1:0,-.95);p.prevPos.copy(p.pos);
    if(landing){
      p.state='air';p.grounded=false;p.vVel=-9;p.prevPos.y+=.24;p.slamActive=action==='slam';
    }else if(action==='slide')p.slideTimer=.2;
    else p.spinTimer=.2;
    p.collide(level);
    assert.ok(!post.alive&&p.state!=='dead'&&post.attackBox.isEmpty()&&!post.signal.visible,action);
    near(j.Terminal.position.z,0,'flung jet');
    if(action==='stomp')near(p.vVel,TUNING.crateBounce);
    if(landing)continue;
    start(72);p.pos.set(0,0,3.5);p.prevPos.copy(p.pos);
    if(action==='slide')p.slideTimer=.2;
    else p.spinTimer=.2;
    p.collide(level);
    assert.ok(p.state==='dead'&&post.alive,action+' parried the stream');
  }

  // Flat deck and distant geometry take no triangle tests on a sweep.
  start();
  const floor=level.groundMeshes[0],cast=floor.raycast;
  let scans=0;
  floor.raycast=function(...args){scans++;return cast.apply(this,args);};
  tick(102);floor.raycast=cast;assert.equal(scans,0);

  // Mirror the lab's 16 m approach and 14.5 m wake. Give the operator
  // 18 ticks to react before steering away. Test the same escape on foot
  // and at board cruise, including a tap jump and a charged ollie.
  const speeds=[];
  level.walls.push(wall);
  for(const board of [false,true])for(const route of ['run','jump','outside','steer']){
    reset();
    const input=makeInput({moveY:1});
    if(board){p.freeSkate=true;p.speed=12;p.axisF.set(0,0,-1);}
    if(route==='outside')p.pos.x=p.prevPos.x=4.8;
    let start=-1,air=false;
    for(let i=0;i<250&&p.state!=='dead'&&p.pos.z> -2;i++){
      if(!post.asleep&&start<0)start=i;
      const time=i-start,press=board?37:54,release=board?50:56;
      if(start>=0&&time===34){
        const pace=Math.abs((p.pos.z-p.prevPos.z)/dt);
        if(route==='run')speeds.push(+pace.toFixed(2));
        if(route!=='steer')assert.ok(Math.abs(pace-(board?12:9))<.5,'approach '+pace);
      }
      if(route==='steer'&&start>=0)input.moveX=time>=18&&p.pos.x>=-4.2?-1:0;
      if(route==='jump'&&start>=0){
        input.jumpPressed=time===press;
        input.jumpHeld=time>=press&&time<release;
        input.jumpReleased=time===release;
      }
      step(input);
      if(post.state==='live'&&time>=63&&time<=72&&p.pos.y>.7)air=true;
    }
    assert.equal(p.state==='dead',route==='run','route '+[route,board,p.pos.z]);
    if(route!=='run')assert.ok(p.pos.z<=-2);
    if(route==='jump')assert.ok(air);
    if(route==='steer')assert.ok(p.pos.x< -4&&p.pos.x>=-5.5);
  }
  level.walls.pop();
  console.log('PASS sweeping jet',{poses,triangles,error,speeds});
},{levelEntry:{id:'jet-test',name:data.name,data},vitePlugins});
