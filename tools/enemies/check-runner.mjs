// node tools/enemies/check-runner.mjs
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';

const levelEntry={id:'runner-test',name:'Runner',data:{
  v:1,name:'Runner',spawn:[0,.1,10],killY:-12,components:[
    {t:'platform',p:[0,-.5,-20],s:[32,1,72]},
    {t:'enemy',foe:'runner',p:[0,0,0],yaw:90},
    {t:'enemy',foe:'runner',p:[0,0,-36]},
    {t:'gate',p:[0,0,-53]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,server})=>{
  const {ENEMY_ROSTER}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const [actor,side]=level.enemies,dt=CONST.fixedStep;
  assert.equal(dt,1/60);
  assert.equal(actor.axis,'z');assert.equal(side.axis,'x');
  const point=new T.Vector3(),player=level.playerPos,sole=.06*ENEMY_ROSTER.runner.size[1];
  const mesh=actor.group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<=30000);
  let frames=0,slip=0,topError=0;
  function reset(e=actor,offset=2){
    player.copy(e.homePosition)[e.axis]+=offset;
    level.reset(true);
    assert.equal(e.state,'watch');
    assert.ok(e.alive&&!e.touchHurt&&e.mind.previousBox.isEmpty()&&!e.mind.locked);
    assert.ok(e.group.position.equals(e.homePosition)&&!e.mind.velocity.lengthSq());
  }
  function step(count=1){
    for(let i=0;i<count;i++){
      level.time+=dt;level.updateEnemies(dt);frames++;
      for(const e of level.enemies){
        assert.ok(!e.touchHurt&&!e.spinRecoil&&e.meleeKill&&e.spinKill&&e.stompKill&&e.slamKill);
        assert.ok(!e.attackBox||e.attackBox.isEmpty());
        const p=e.group.position;
        assert.ok(p[e.axis]<=e.x1+1e-6&&p[e.axis]>=e.x0-1e-6&&p.y===e.baseY);
        assert.equal(p[e.axis==='z'?'x':'z'],e.cross);
      }
    }
  }
  function until(state,e=actor){
    for(let n=0;e.state!==state&&n<360;n++)step();
    assert.equal(e.state,state);
  }
  // No false starts for an idle observer, a retreat, a different floor,
  // a distant pass across the corridor, or a player hidden behind cover.
  reset(actor,4);step(50);
  for(let i=0;i<21;i++){player.z+=.12;step();}
  player.set(0,3,2);step(10);
  for(let i=0;i<80;i++){player.set(9,0,8-i*.2);step();}
  const screen=new T.Box3(new T.Vector3(-1,0,.95),new T.Vector3(1,2,1));
  level.walls.push(screen);
  player.set(0,0,2);step(30);assert.equal(actor.state,'watch');
  level.walls.pop();step();assert.equal(actor.state,'glance');

  for(const e of [actor,side])for(const direction of [1,-1]){
    const k=e.axis,g=e.group,j=e.visual.joints,planted=e.visual.planted;
    const ends=[],feet=['Left','Right'].map(side=>({name:side+'Ankle',toe:j[side+'Toe'],
      at:new T.Vector3(),tip:new T.Vector3(),down:false}));
    reset(e,direction*12);
    let peak=0,lastSpeed=0,air=0,contact=0;
    for(let n=0;n<490;n++){
      player[k]-=direction*9*dt;
      const state=e.state,start=g.position[k];
      step();
      if(e.state!==state)ends.push([e.state,n]);
      const speed=Math.abs(start-g.position[k])/dt;
      assert.ok(speed<=e.speed+1e-6,'teleport');
      if(e.state==='glance')assert.equal(g.position[k],e.homePosition[k]);
      if(e.state==='sprint'||e.state==='brake'){
        assert.equal(e.dir,-direction,'retargeted after commitment');
        peak=Math.max(peak,speed);
        if(e.state==='brake')assert.ok(speed<lastSpeed);
        if(planted.LeftAnkle||planted.RightAnkle)contact++;else air++;
      }
      if(e.state==='tired'){
        assert.ok(Math.abs(g.position[k]-e.homePosition[k]+8*direction)<1e-6);
        if(e.stateT<.1)assert.ok(j.ReserveBottom.scale.x<.12);
      }
      lastSpeed=speed;
      g.updateMatrixWorld(true);
      if(e===actor&&direction===1){
        const bounds=new T.Box3().setFromObject(mesh,true);
        topError=Math.max(topError,Math.abs(bounds.max.y-e.box.max.y));
        assert.ok(bounds.min.y>=-1e-5,'underground foot');
      }
      for(const foot of feet){
        j[foot.name].getWorldPosition(point);
        if(planted[foot.name]){
          if(foot.down)slip=Math.max(slip,foot.at.distanceTo(point));
          assert.ok(Math.abs(point.y-g.position.y-sole)<1e-5,'sole left floor '+n);
        }
        foot.at.copy(point);
        foot.toe.getWorldPosition(point);
        if(foot.down&&planted[foot.name])slip=Math.max(slip,foot.tip.distanceTo(point));
        foot.tip.copy(point);foot.down=planted[foot.name];
      }
      if(ends.length&&e.state==='watch')break;
    }
    assert.deepEqual(ends.map(([state])=>state),['glance','sprint','brake','tired','return','watch']);
    assert.equal(ends[1][1]-ends[0][1],30);
    assert.equal(ends[4][1]-ends[3][1],75);
    assert.ok(air>=18&&contact>=18&&Math.abs(peak-e.speed)<1e-6);
    assert.ok(g.position.distanceTo(e.homePosition)<1e-6);
  }
  assert.ok(slip<1e-5,'foot slip '+slip);
  assert.ok(topError<1e-5,'lid error '+topError);

  // An off-centre post and a late box both force early braking. Returning
  // through a newly occupied strip has to wait for the real opening.
  const post=new T.Box3(new T.Vector3(.52,0,-4.02),new T.Vector3(.55,2,-4));
  for(const obstacle of ['wall','crate','drop']){
    reset();
    const floor=level.nearbyFloorY;
    until('sprint');step(12);
    if(obstacle==='wall')level.walls.push(post);
    if(obstacle==='crate')level.crates.push({alive:true,box:post});
    if(obstacle==='drop')level.nearbyFloorY=(x,z,y)=>x>.3&&z<=-4?null:floor.call(level,x,z,y);
    until('tired');
    assert.ok(actor.group.position.z>=-3.41&&actor.group.position.z< -2.9,obstacle);
    if(obstacle==='wall')level.walls.pop();
    if(obstacle==='crate')level.crates.pop();
    level.nearbyFloorY=floor;
    level.walls.push(post.clone().translate(new T.Vector3(0,0,2.5)));
    step(200);
    assert.equal(actor.state,'return');
    assert.ok(actor.group.position.z< -2);
    level.walls.pop();until('watch');
    assert.ok(actor.group.position.distanceTo(actor.homePosition)<1e-6);
  }
  // A checkpoint replay has the original turn and contacts. Sampling a
  // paused sprint must leave the footprint and combat plane untouched.
  reset();step(57);
  const during=actor.box.clone();
  level.updateEnemies(0);assert.ok(actor.box.equals(during));
  reset();step(57);assert.ok(actor.box.equals(during));

  // Follow on an incline, then reverse into an interception. Even a short
  // authored windup leaves half a second before the first moving frame.
  const floor=level.nearbyFloorY;
  level.nearbyFloorY=(_x,z)=>z*.08;
  actor.windup=.1;
  reset();step(31);
  assert.equal(actor.state,'sprint');assert.equal(actor.group.position.z,0);
  player.z=-6;
  for(let i=0;i<65;i++){
    step();
    assert.ok(Math.abs(actor.baseY-.08*actor.group.position.z)<1e-6);
    assert.equal(actor.dir,-1);
  }
  level.nearbyFloorY=floor;
  actor.windup=undefined;

  function preparePlayer(){
    p.rawInput=makeInput();p.state='ride';p.grounded=true;p.crawling=false;
    p.slamActive=false;p.invulnTimer=p.uberTimer=p.slideTimer=p.spinTimer=p.vVel=0;
    p.debrisSpinToken={};
  }
  // A 5 m/s approach needs the rest window. A full run or cruising board
  // can catch up before the brake. Hold the same line after committing.
  for(const pace of [5,9,12]){
    reset(actor,12);preparePlayer();
    p.pos.copy(player);
    let caught;
    for(let i=0;i<260&&actor.alive;i++){
      p.prevPos.copy(p.pos);p.pos.z-=pace*dt;player.copy(p.pos);step();
      if(p.pos.z-actor.group.position.z>1.2)continue;
      p.spinTimer=.2;
      const state=actor.state;
      p.collide(level);
      if(!actor.alive)caught=state;
    }
    assert.equal(caught,pace===5?'tired':'sprint','missed closing speed '+pace);
  }

  // Try every direct player attack during each beat. Even if the same
  // collision is tested twice, a catch pays exactly once and mints no X.
  let catches=0;
  for(const state of ['watch','glance','sprint','brake','tired','return']){
    for(const mode of ['touch','spin','slide','stomp','slam']){
      reset();until(state);
      if(state==='sprint'||state==='return')step(36);
      preparePlayer();
      p.pos.copy(actor.group.position);p.prevPos.copy(p.pos);
      if(mode==='stomp'||mode==='slam'){
        p.state='air';p.grounded=false;p.vVel=-9;p.airJumpUsed=true;
        p.slamActive=mode==='slam';
        p.prevPos.y=actor.mind.previousBox.isEmpty()?actor.box.max.y+.2:actor.mind.previousBox.max.y+.2;
        p.pos.y=actor.box.max.y-.15;
      }
      if(mode==='slide')p.slideTimer=.2;
      if(mode==='spin')p.spinTimer=.2;
      const bank=p.points+p.comboPoints,mult=p.comboMult;
      p.collide(level);p.collide(level);
      const won=mode!=='touch';
      assert.equal(!actor.alive,won,state+' '+mode);
      assert.notEqual(p.state,'dead');
      assert.equal(p.points+p.comboPoints-bank,won?CONST.ptsEnemy*2:0);
      assert.equal(p.comboMult,mult);
      if(mode==='stomp')assert.ok(!p.airJumpUsed&&p.vVel>0);
      if(won)catches++;
    }
  }
  console.log('PASS runner',frames,'frames,',catches,'catches, both axes, cover, reset,',
    triangles,'triangles, sole slip',slip,'top error',topError);
},{levelEntry,vitePlugins});
