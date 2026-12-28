// node tools/enemies/check-water-combat.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'water-combat',name:'Water combat',data:{
  v:1,name:'Water combat',spawn:[0,-1.65,3],killY:-20,components:[
    {t:'platform',p:[0,-9,0],s:[64,2,48],edgeGrinding:false},
    {t:'mesh',p:[0,0,0],vertices:[-30,0,-20, -30,0,20, 30,0,20, 30,0,-20],
      indices:[0,1,2, 0,2,3],solid:false,materialStyle:'water',swimDepth:8},
    {t:'enemy',foe:'skimmer',p:[0,0,0],range:3.3,speed:2.65,aloft:true},
    {t:'enemy',foe:'skimmer',p:[15,0,0],range:0,speed:0,aloft:true},
    {t:'gate',p:[0,-8,-23]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({THREE:T,level,player:p,step,CONST,TUNING})=>{
  const [rush,still]=level.enemies,forward=new T.Vector3(0,0,-1);
  p.competitionMode=false;
  await p.preparePresentationAssets();
  const spin={spinPressed:true,spinHeld:true};
  function tick(sample={},frames=1){
    const input=makeInput(sample);
    for(let n=0;n<frames;n++)step(input);
  }
  function start(mounted=false,x=0,z=3,y=mounted?-.5:-1.65){
    level.reset(true);
    p.respawn(level,true,false,{position:new T.Vector3(x,y,z),heading:forward});
    p.pos.set(x,y,z);p.prevPos.copy(p.pos);p.camDir.copy(forward);
    p.state='air';p.grounded=false;p.vVel=mounted?-1:0;
    p.freeSkate=p.airFromSkate=mounted;p.airGrav=mounted?'board':'foot';p.speed=0;
    p.invulnTimer=p.uberTimer=0;
    tick();
    assert.ok(p.swimming&&p.paddleboarding===mounted);
  }
  function until(test,sample={}){
    for(let n=0;n<145;n++){if(test())return;tick(sample);}
    assert.fail('Timed out in '+p.state+' / '+rush.state);
  }

  // An early swing misses. Holding Spin cannot glide or protect the swimmer.
  start();
  tick(spin);
  assert.ok(p.spinning&&rush.alive);
  until(()=>!p.spinning,{spinHeld:true});
  assert.ok(!p.airSpinGliding&&p.spinCd>0);
  tick(spin);
  assert.ok(!p.spinning,'cooldown ignored');
  until(()=>p.state==='dead',{spinHeld:true});
  assert.ok(rush.alive&&rush.state==='rush');

  for(const mounted of [false,true]){
    start(mounted);
    until(()=>rush.state==='rush');
    const before=p.points;
    tick(spin);
    assert.ok(p.swimming&&p.spinning&&!p.airSpinGliding);
    assert.ok(!rush.alive&&rush.mind.bowling&&rush.flungVel&&!rush.signal.visible);
    assert.equal(p.points,before+CONST.ptsEnemy);
    assert.equal(p.spinEffectDiagnostics.sculptureVisible,!mounted);
    const yaw=p.bodyGroup.rotation.y;
    tick({moveX:1},6);
    assert.ok(p.swimVelocity.x>0&&p.spinning);
    if(mounted){
      assert.ok(p.boardG.visible&&p.bodyGroup.visible&&p.paddleboarding);
      assert.ok(Math.abs(p.bodyGroup.rotation.y-yaw)>1,'paddle pose erased the turn');
    }
    until(()=>!p.spinning);
    assert.ok(p.bodyGroup.visible&&!p.spinEffectDiagnostics.sculptureVisible);
    assert.equal(p.points,before+CONST.ptsEnemy);
  }

  // The same stroke misses on a deep plunge and hits at shoulder height.
  for(const y of [-2.95,-1.65]){
    start(false,15,1.58,y);
    tick({...spin,moveY:1});
    assert.ok(p.swimming&&p.spinning&&p.swimVelocity.z<0);
    assert.equal(still.alive,y<-2);
  }

  // Use the actual water jump and a live rush. No impulse, teleport,
  // invulnerability or second jump after the initial water entry.
  for(const [mounted,hold,release] of [[false,1,27],[false,1,33],[false,1,38],[false,24,25],[true,1,24]]){
    start(mounted);
    until(()=>rush.mind.locked);
    tick({},release-hold-1);
    tick({jumpPressed:true,jumpHeld:true},hold);
    tick({jumpReleased:true});
    assert.ok(p.waterJumping&&!p.spinning&&!p.doubleJumpAir);
    assert.equal(p.lastJumpType,mounted?'Paddleboard Jump':'Water Jump');
    assert.ok(p.vVel>=TUNING.jumpMinVelocity&&p.vVel<=TUNING.jumpVelocity);
    if(mounted){
      tick(spin);
      assert.ok(p.carryingPaddleboard&&!p.spinning,'carrying the board should still occupy the hands');
    }
    until(()=>!rush.alive||p.state==='dead');
    assert.equal(rush.state,'stomped','hold '+hold+' release '+release);
    assert.ok(p.state==='air'&&!p.airJumpUsed&&!p.isBailing&&!rush.signal.visible);
    assert.equal(p.vVel,TUNING.crateBounce);
    assert.equal(p.comboPoints,CONST.ptsEnemy);
    until(()=>p.swimming);
    assert.equal(p.paddleboarding,mounted);
  }
  // Jumping late into the nose is still a side hit on the way up.
  start();
  until(()=>rush.state==='rush');
  tick({},6);
  tick({jumpPressed:true,jumpHeld:true});
  tick({jumpReleased:true});
  until(()=>p.state==='dead'||!rush.alive);
  assert.ok(rush.alive&&p.state==='dead'&&p.vVel>0);
  console.log('PASS water spin, cooldown, hit depth, paddle pose, live tap and charged stomps, rebound and splashdown.');
},{levelEntry,vitePlugins,animationScheme:'D'});
