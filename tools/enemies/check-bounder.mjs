// node tools/enemies/check-bounder.mjs
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const load=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const {createEnemyVisual}=await load('runtime');
  const {EnemyMind}=await load('tactics');
  const {ENEMY_ROSTER:{bounder}}=await load('catalog');
  const {crossesEnemyTop,enemyHurtBox,updateCombatBoxes}=await load('combat');
  const {stepBounder}=await load('bounder');
  const {range,speed,size:[w,h]}=bounder,dt=1/60;
  const visual=createEnemyVisual('bounder'),{group,joints,planted}=visual;
  const proxy=group.getObjectByName('Proxy');
  const triangles=proxy.geometry.index.count/3;
  assert.ok(triangles<=30000);
  assert.deepEqual(bounder.attacks,['spin','stomp','slide','slam']);
  const playerPos=new Vector3(),point=new Vector3(),feet=new Box3(),hurt=new Box3(),feetSize=new Vector3(1,.92,1);
  const floor=()=>0;
  const world={playerPos,nearbyFloorY:floor,walls:[],crates:[]};
  function start(axis,options={}){
    visual.reset();
    group.position.set(0,0,0);
    group.rotation.y=axis==='x'?Math.PI/2:0;
    return {kind:'bounder',axis,state:bounder.start,stateT:0,dir:1,x0:-range,x1:range,speed,
      visual,group,mind:new EnemyMind(),box:new Box3(),baseY:0,vy:0,touchHurt:true,...options};
  }
  function tick(e,n,step=dt){
    const {mind:m}=e, old=group.position[e.axis];
    playerPos.set(8*Math.sin(n*.32),0,5*Math.cos(n*.32));
    m.observe(playerPos,step);
    stepBounder(e,world,step);
    visual.update(step,{state:e.state,stateTime:e.stateT,time:n*dt,warning:m.warning,recovery:e.recovery,
      verticalVelocity:e.vy,flight:m.pathPhase,speed:step?Math.abs(old-group.position[e.axis])/step:0});
    group.updateMatrixWorld(true);
    updateCombatBoxes(e);
  }
  function underpass(samples,axis,pace){
    // Sweep arrival times by a single tick. Count only actual passes
    // beneath the entire visible figure, including approach and departure.
    let run=0,best=0;
    for(let arrival=0;arrival<samples.length;arrival++){
      let safe=true,overlap=false;
      for(const [n,{box,contact}] of samples.entries()){
        point.set(0,.46,(arrival-n)*dt*pace);
        feet.setFromCenterAndSize(point,feetSize);
        if(enemyHurtBox(hurt,feet).intersectsBox(contact)){safe=false;break;}
        feet.max.y=2.55;
        if(feet.intersectsBox(box)){safe=false;break;}
        feet.max.y=10;
        if(feet.intersectsBox(box))overlap=true;
      }
      run=safe&&overlap?run+1:0;
      best=Math.max(best,run);
    }
    assert.ok(best>=12,axis+' '+pace+' m/s only '+best+' ticks of full clearance');
    return best;
  }
  let frames=0,passes=Infinity;
  for(const axis of ['x','z']){
    const e=start(axis), samples=[], changes=[];
    const lastFoot=new Vector3(),expected=new Vector3();
    let flight=0,wasPlanted=false,peak=0;
    for(let n=0;n<=445;n++){
      const old=e.state;
      tick(e,n,n?dt:0);
      const {box,mind:m}=e,air=e.state==='vault';
      if(old!==e.state){
        changes.push([n,e.state]);
        if(e.state==='gather')expected.copy(m.target);
        if(air)flight++;
        if(e.state==='plant')assert.ok(group.position.equals(expected),'missed the marked post');
      }
      assert.ok(e.touchHurt&&m.locked===(e.state!=='plant'));
      if(m.locked)assert.ok(m.target.equals(expected),'retargeted mid-vault');
      assert.equal(group.position[axis==='x'?'z':'x'],0);
      assert.ok(Math.abs(group.position[axis])<=range+1e-6);
      assert.ok(planted.LeftAnkle===!air&&planted.RightAnkle===!air);
      joints.LeftAnkle.getWorldPosition(point);
      if(!air&&wasPlanted)assert.ok(point.distanceTo(lastFoot)<1e-6,'slipped during a plant');
      lastFoot.copy(point);
      wasPlanted=!air;
      if(!air)assert.ok(Math.abs(box.min.y)<1e-6,'boot left the deck');
      const bounds=new Box3().setFromObject(proxy,true);
      assert.ok(Math.abs(box.min.y-bounds.min.y)<1e-5,'sole mismatch on tick '+n+' by '+(box.min.y-bounds.min.y));
      assert.ok(Math.abs(box.max.y-bounds.max.y)<1e-5,'crown mismatch on tick '+n+' by '+(box.max.y-bounds.max.y));
      if(e.state==='gather'&&m.warning>.68&&m.warning<.79)assert.ok(box.max.y<h-.17,'missing windup');
      if(e.state==='plant'&&flight&&Math.abs(e.stateT-.1)<.01)assert.ok(box.max.y<h-.14,'missing landing squash');
      if(air){
        peak=Math.max(peak,bounds.min.y);
        const before=m.previousBox.getCenter(new Vector3()),after=box.getCenter(new Vector3());
        before.y=m.previousBox.max.y+.06;
        after.y=box.max.y-.13;
        if(e.vy<0){
          before.x+=w/2+.419;after.x+=w/2+.419;
          assert.ok(crossesEnemyTop(e,before,after),'lost a descending toe catch');
          before.x+=.002;after.x+=.002;
          assert.ok(!crossesEnemyTop(e,before,after),'miss beyond the sole counted');
        }
        after.y=before.y;
        assert.ok(!crossesEnemyTop(e,before,after),'stationary feet stomped');
        after.y+=.04;
        assert.ok(!crossesEnemyTop(e,before,after),'ascending feet stomped');
        if(flight===3)samples.push({box:box.clone(),contact:m.contactBox.clone()});
      }
      frames++;
    }
    assert.deepEqual(changes,[[42,'gather'],[69,'vault'],[129,'plant'],[171,'gather'],[198,'vault'],
      [287,'plant'],[329,'gather'],[356,'vault'],[445,'plant']]);
    assert.ok(peak>3.24,'no visible hang above the player');
    for(const pace of [5,9,12,23])passes=Math.min(passes,underpass(samples,axis,pace));
  }
  function advance(e,count){for(let n=1;n<=count;n++)tick(e,n);}
  const wall=new Box3(new Vector3(1.69,0,.52),new Vector3(1.71,5,.62));
  for(const obstacle of ['edge','wall','crate']){
    const e=start('x');
    if(obstacle==='edge')world.nearbyFloorY=x=>x>range+.2?null:0;
    if(obstacle==='wall')world.walls.push(wall);
    if(obstacle==='crate')world.crates.push({alive:true,box:wall.clone().translate(new Vector3(1.7,0,0))});
    advance(e,120);
    assert.ok(!e.mind.locked&&e.state==='plant'&&!group.position.length(),obstacle+' did not stop vault');
    world.walls.length=world.crates.length=0;
    world.nearbyFloorY=floor;
  }
  const late=start('x');
  advance(late,60);
  assert.equal(late.state,'gather');
  world.walls.push(wall);
  advance(late,9);
  assert.ok(!late.mind.locked&&late.state==='plant'&&!group.position.length(),'took off into late cover');
  world.walls.length=0;

  // Pre-roll in mid-air and step the animation with zero elapsed time.
  // A reset from the same point must clear the entire aerial pose.
  const first=start('x');
  advance(first,99);
  const apex=first.box.clone();
  assert.ok(apex.min.y>3.25&&first.mind.locked);
  tick(first,99,0);
  assert.ok(first.box.equals(apex),'zero-time resample changed the bounder');
  const reset=start('x');
  tick(reset,0,0);
  assert.ok(reset.mind.previousBox.isEmpty()&&!reset.mind.locked);
  assert.ok(Math.abs(reset.box.max.y-h)<1e-6&&Math.abs(reset.box.min.y)<1e-6);
  assert.ok(reset.mind.contactBox.containsPoint(point.set(0,.4,0)),'standing contact missing');
  advance(reset,99);
  assert.ok(reset.box.equals(apex),'pre-roll changed after reset');

  // The centre of the lane can be unsupported. Low solid obstacles below
  // the arc are safe, and the high side of each post seats the boots.
  world.nearbyFloorY=x=>x>.6&&x<2.8?null:x*.08;
  world.walls.push(new Box3(new Vector3(1.1,0,-1),new Vector3(2.3,.93,1)));
  const slope=start('x');
  advance(slope,129);
  assert.ok(group.position.x===range&&Math.abs(group.position.y-(range+.37)*.08)<1e-6);
  assert.ok(slope.baseY===group.position.y&&slope.state==='plant'&&slope.vy===0);
  world.walls.length=0;
  world.nearbyFloorY=()=>assert.fail('sampled the floor while aloft');
  const high=start('z',{aloft:true,baseY:4,windup:.25,recovery:.25});
  group.position.y=4;
  advance(high,90);
  assert.ok(high.state==='plant'&&group.position.y===4&&group.position.z===range);
  visual.dispose();
  console.log('PASS '+frames+' vault poses, at least '+passes+' ticks to run under, both axes, obstacles and aloft, '+triangles+' triangles');
});
