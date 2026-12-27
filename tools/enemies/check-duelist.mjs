// node tools/enemies/check-duelist.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'duelist-test',name:'Spin counter',data:{
  v:1,name:'Spin counter',spawn:[0,.1,1.8],killY:-12,components:[
    {t:'platform',p:[0,-.5,-9],s:[32,1,44]},
    {t:'enemy',foe:'duelist',p:[0,0,0]},
    {t:'gate',p:[0,0,-28]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,step,server})=>{
  const dt=CONST.fixedStep,[e]=level.enemies,{group,visual:v}=e,j=v.joints;
  const {ENEMY_ROSTER:{duelist:{size:[,h]}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {enemyAttackHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const mesh=group.getObjectByName('Proxy'),bounds=new T.Box3(),tip=new T.Vector3(),last=new T.Vector3();
  const at=new T.Vector3(),dir=new T.Vector3(),lateral=new T.Vector3(),hurt=new T.Box3();
  const feet=['LeftAnkle','RightAnkle'].map(name=>({name,last:new T.Vector3()}));
  let poses=0,slip=0,crown=0,reach=0,clear=Infinity,maxStep=0;
  assert.equal(dt,1/60);
  function place(z,x=0){
    p.pos.copy(group.position).addScaledVector(dir,z).addScaledVector(lateral,x);
    p.prevPos.copy(p.pos);
    level.playerPos.copy(p.pos);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function reset(z=1.8,yaw=0){
    level.time=0;
    p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.invulnTimer=p.uberTimer=p.slideTimer=p.spinTimer=p.spinCd=p.vVel=0;
    dir.set(Math.sin(yaw),0,Math.cos(yaw));lateral.set(dir.z,0,-dir.x);
    group.rotation.y=yaw;
    place(z);
    assert.ok(e.alive&&e.touchHurt&&e.state==='watch'&&!e.spinKill);
    assert.ok(!e.mind.locked&&!e.mind.recoil&&!e.mind.blockedSpin&&e.mind.previousBox.isEmpty());
    assert.ok(!e.signal.visible&&(!e.attackBox||e.attackBox.isEmpty()));
  }
  function parry(){
    p.spinTimer=.3;p.debrisSpinToken={};p.collide(level);
    assert.ok(e.alive&&!e.touchHurt&&e.state==='chamber'&&p.state!=='dead');
    assert.equal(e.mind.blockedSpin,p.debrisSpinToken);
    assert.ok(e.mind.locked&&e.mind.recoil>0);
    p.spinTimer=0;
  }

  // No automatic attack on proximity. The parry freezes one bearing.
  // Check both feet, posed crown, and every swept sample of the glove.
  for(const yaw of [0,Math.PI/4,-Math.PI/2,Math.PI])for(const [windup,recovery] of
    [[undefined,undefined],[.25,.25],[.85,1.25]]){
    e.windup=windup;e.recovery=recovery;
    const start=windup===.85?51:48,open=start+18,end=open+(recovery===.25?39:recovery?75:60);
    reset(1.8,yaw);tick(120);
    assert.equal(e.state,'watch');
    for(const foot of feet)j[foot.name].getWorldPosition(foot.last);
    v.getAttackPosition(last);
    parry();
    const target=e.mind.target.clone(),bearing=group.rotation.y;
    for(let i=1;i<=end;i++){
      place(i<start?1.6:-1.4,i%2?1:-1);
      tick();poses++;
      const live=i>=start+4&&i<=start+12;
      assert.equal(e.state,i<start?'chamber':i<open?'counter':i<end?'recover':'watch');
      assert.equal(e.spinKill,i>=open&&i<end);
      assert.ok(e.stompKill&&e.meleeKill&&!e.slamKill);
      assert.equal(e.mind.sweeping,live);
      assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),live);
      assert.equal(e.signal.visible,i<open);
      assert.ok(e.mind.target.equals(target)&&group.rotation.y===bearing);
      group.updateMatrixWorld(true);
      for(const foot of feet){
        assert.ok(v.planted[foot.name]);
        j[foot.name].getWorldPosition(at);
        slip=Math.max(slip,foot.last.distanceTo(at),Math.abs(at.y-.06*h));
      }
      if(!yaw&&!windup){
        bounds.setFromObject(mesh,true);
        crown=Math.max(crown,Math.abs(bounds.max.y-e.box.max.y),Math.abs(bounds.min.y));
      }
      v.getAttackPosition(tip);
      maxStep=Math.max(maxStep,last.distanceTo(tip));
      last.copy(tip);
      if(live){
        assert.ok(e.attackBox.getCenter(at).distanceTo(tip)<1e-6&&e.mind.otherHand.isEmpty());
        reach=Math.max(reach,group.worldToLocal(at.copy(tip)).z);
        const feet=at.copy(group.position).addScaledVector(dir,1.5).setY(.46);
        enemyHurtBox(hurt,bounds.setFromCenterAndSize(feet,new T.Vector3(1,.92,1)));
        clear=Math.min(clear,e.attackBox.min.y-hurt.max.y);
        assert.ok(!enemyAttackHits(e,hurt)&&enemyAttackHits(e,hurt,2.25));
        // An upright core in the corner of the fist's broad phase.
        hurt.setFromCenterAndSize(at.set(tip.x+.62,.46,tip.z+.62),new T.Vector3(.8,.8,.8));
        assert.ok(!enemyAttackHits(e,hurt,2.25),'glove corner snag');
        hurt.translate(at.set(-.04,0,-.04));
        assert.ok(enemyAttackHits(e,hurt,2.25),'missed a diagonal contact');
        const box=e.attackBox.clone();
        level.updateEnemies(0);
        assert.ok(box.equals(e.attackBox),'zero time changed the strike');
      }
    }
  }
  assert.ok(clear>.08&&reach>1.61&&maxStep<.36&&slip<1e-6&&crown<1e-5,
    JSON.stringify({clear,reach,maxStep,slip,crown}));
  e.windup=e.recovery=undefined;

  // Contact and counterplay on both sides of each opening. Landing wins
  // even while spinning. A second blocked spin cannot buy more time.
  for(const n of [0,1,47,48,51,52,60,61,65,66,125])for(const mode of ['touch','spin','slide','stomp']){
    reset(.84);
    if(n){parry();place(1.15);tick(n);}
    if(mode==='spin'){p.debrisSpinToken={};p.spinTimer=.2;}
    if(mode==='slide')p.slideTimer=.2;
    if(mode==='stomp'){
      place(.42);p.spinTimer=.2;p.state='air';p.grounded=false;p.vVel=-11;p.airJumpUsed=true;
      p.prevPos.y=e.mind.previousBox.isEmpty()?e.box.max.y+.1:e.mind.previousBox.max.y+.1;
      p.pos.y=e.box.max.y-.13;
    }
    p.collide(level);
    const killed=mode==='slide'||mode==='stomp'||mode==='spin'&&n>=66;
    assert.equal(e.alive,!killed,n+' '+mode);
    assert.equal(p.state==='dead',!killed&&(!n&&mode==='touch'||n>=52&&n<=60),n+' '+mode);
    if(mode==='stomp')assert.ok(!p.airJumpUsed&&p.vVel>0);
    if(mode==='spin'&&n>0&&n<66)assert.ok(e.stateT>0||n===48);
  }
  reset();parry();place(1.4,1.2);
  p.spinTimer=.2;
  for(let i=1;i<=66;i++){
    tick();p.collide(level);
    if(i>15)assert.equal(e.mind.recoil,0);
    assert.ok(e.alive&&p.state!=='dead');
  }
  assert.ok(e.spinKill);
  p.debrisSpinToken={};p.collide(level);
  assert.ok(!e.alive&&e.flungVel&&!e.signal.visible);

  // A wall between the player and the mitt, a pass behind either
  // shoulder, and late rearming with a player still inside the guard.
  for(const yaw of [0,-Math.PI/4,Math.PI/4]){
    reset(1.8,yaw);parry();place(-.01);tick(51);
    for(let i=0;i<78;i++){tick();p.collide(level);assert.notEqual(p.state,'dead');}
    place(1.8);tick();assert.ok(e.touchHurt);
  }
  reset();parry();tick(51);
  level.walls.push(new T.Box3(new T.Vector3(-1,0,1.43),new T.Vector3(1,2,1.44)));
  tick();level.walls.pop();
  for(let i=0;i<9;i++){p.collide(level);assert.notEqual(p.state,'dead');tick();}
  reset();parry();tick(56);
  assert.ok(e.mind.sweeping&&e.signal.visible);
  p.respawn(level,false);
  assert.ok(e.state==='watch'&&e.mind.previousBox.isEmpty()&&!e.signal.visible&&!e.mind.blockedSpin);
  tick(126);
  assert.ok(e.state==='watch'&&e.attackBox.isEmpty()&&!e.mind.sweeping);

  // Real input, fixed-step physics. Wait for the whole spin to finish
  // before steering. Compare against exactly the same approach at rest.
  let dodge=Infinity;
  for(const moveX of [-1,1,0]){
    reset();
    const input=makeInput({spinPressed:true,spinHeld:true});
    for(let i=1;i<=64;i++){
      if(i===20){assert.ok(!p.spinning);input.spinHeld=false;input.moveX=moveX;}
      step(input);
      if(i===1)assert.equal(e.state,'chamber');
      if(i===52&&moveX)dodge=Math.min(dodge,Math.abs(p.pos.x));
      if(p.state==='dead')break;
    }
    assert.equal(p.state==='dead',!moveX);
  }
  const triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<30000&&dodge>1.1);
  console.log('PASS duelist',poses,'poses,',triangles,'triangles,',
    {reach,clear,dodge,slip,crown,maxStep});
},{levelEntry,vitePlugins});
