// node tools/enemies/check-high-punch.mjs
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const load=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const {createEnemyVisual}=await load('runtime');
  const {EnemyMind,stepReach}=await load('tactics');
  const {ENEMY_ROSTER:{striker}}=await load('catalog');
  const {enemyHurtBox,enemyAttackHits,updateCombatBoxes,clipMeleeToCover}=await load('combat');
  const dt=1/60,visual=createEnemyVisual('striker'),{group,joints}=visual;
  const playerPos=new Vector3(),world={playerPos,projectilePathBlocked:()=>false};
  const feet=new Box3(),hurt=new Box3(),size=new Vector3(1,.92,1),centre=new Vector3();
  const hand=new Vector3(),last=new Vector3(),local=new Vector3(),elbow=new Vector3();
  let samples=0,clearance=Infinity,maxRecoveryStep=0;

  function trial({windup,recovery,phase=0,yaw=0,distance=1.35,speed=0,dodge=0,miss=false}){
    visual.reset();
    const mind=new EnemyMind();
    const e={kind:'striker',visual,group,mind,windup,recovery,state:'patrol',stateT:0,
      baseY:0,box:new Box3(),spinKill:striker.attacks.includes('spin')};
    const forward=new Vector3(Math.sin(yaw),0,Math.cos(yaw));
    playerPos.copy(forward).multiplyScalar(distance);
    group.position.set(0,0,0);
    group.rotation.y=Math.PI/2;
    let live=0,hits=0,reach=0,lockYaw;
    for(let n=0;n<900;n++){
      const patrol=e.state==='patrol';
      if(patrol)group.position.x+=striker.speed*dt;
      if(speed)playerPos.z=Math.max(1.35,playerPos.z-speed*dt);
      if(mind.locked&&dodge)playerPos.x+=dodge*dt;
      mind.observe(playerPos,dt);
      stepReach(e,world,dt);
      const frame={state:e.state,stateTime:e.stateT,time:(n+phase)*dt,recovery,locked:mind.locked,
        speed:patrol?striker.speed:0,verticalVelocity:0,warning:mind.warning};
      visual.update(dt,frame);
      updateCombatBoxes(e);
      visual.getAttackPosition(hand);
      const step=hand.distanceTo(last);
      last.copy(hand);
      const tick=Math.round(e.stateT/dt);
      const active=e.state==='strike'&&tick>=4&&tick<=15;
      assert.equal(mind.sweeping,active);
      assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),active);
      assert.ok(mind.otherHand.isEmpty()&&e.spinKill&&!e.touchHurt);
      if(mind.locked){
        lockYaw??=group.rotation.y;
        assert.equal(group.rotation.y,lockYaw,'retargeted after lock');
      }
      if(e.state==='strike'&&!tick){
        joints.RightElbow.getWorldPosition(elbow);
        assert.ok(step<.04&&hand.y>1.4&&elbow.y>1.35,'raise the elbow and glove before contact');
      }
      if(active){
        live++;samples++;
        const box=e.attackBox;
        assert.ok(box.containsPoint(hand));
        assert.ok(Math.abs(box.min.y-(hand.y-.32))<1e-6,'hitbox detached from the fist');
        feet.setFromCenterAndSize(centre.copy(playerPos).setY(.46),size);
        enemyHurtBox(hurt,feet);
        clearance=Math.min(clearance,box.min.y-hurt.max.y);
        assert.ok(box.min.y>hurt.max.y+.1&&!enemyAttackHits(e,hurt),'duck hit on tick '+tick);
        const standing=enemyAttackHits(e,hurt,2);
        if(standing)hits++;
        if(!miss&&distance===1.35)assert.ok(standing,'upright player missed on tick '+tick);
        reach=Math.max(reach,group.worldToLocal(local.copy(hand)).z);
        visual.update(0,frame);
        visual.getAttackPosition(local);
        assert.ok(hand.distanceTo(local)<1e-6,'zero-time sample changed the fist');
        if(tick===12){
          clipMeleeToCover(e,{projectilePathBlocked:()=>true});
          assert.ok(box.isEmpty()&&!enemyAttackHits(e,hurt,2.25),'punched through cover');
        }
      }
      if(e.state==='recover'){
        maxRecoveryStep=Math.max(maxRecoveryStep,step);
        assert.ok(step<(tick===0?.04:.16),'discontinuous release');
        assert.ok(group.worldToLocal(local.copy(hand)).z<.55,'recovery left the glove extended');
      }
      if(live&&e.state==='patrol')break;
    }
    assert.equal(live,12);
    assert.equal(hits>0,!miss,'unexpected result for approach');
    assert.ok(reach>1.42,'lost forward reach');
    assert.ok(e.state==='patrol'&&hand.y<.5,'failed to settle');
  }

  for(const [windup,recovery] of [[undefined,undefined],[.25,.25],[.76,1.4],[5,8]]){
    for(let phase=0;phase<60;phase++)trial({windup,recovery,phase});
  }
  for(const yaw of [Math.PI/2,Math.PI,-Math.PI/2,Math.PI/4])trial({yaw});
  for(const dodge of [-9,9])trial({dodge,miss:true});
  trial({speed:3,distance:2.5});
  trial({speed:9,distance:8});
  trial({distance:2.1});
  trial({distance:2.55,miss:true});
  visual.dispose();
  console.log('PASS '+samples+' high-punch samples, '+clearance.toFixed(3)+' m minimum duck clearance, '+
    maxRecoveryStep.toFixed(3)+' m maximum recovery step');
});
