// node tools/enemies/check-intercept.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'intercept-test',name:'Interceptor',data:{
  v:1,name:'Interceptor',spawn:[0,.1,12],killY:-12,components:[
    {t:'platform',p:[0,-.5,-15],s:[36,1,70]},
    {t:'enemy',foe:'intercept',p:[0,0,0]},
    {t:'enemy',foe:'intercept',p:[0,0,-32],yaw:90},
    {t:'gate',p:[0,0,-47]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,server,step:play})=>{
  const [actor,side]=level.enemies,dt=CONST.fixedStep,player=level.playerPos;
  const {ENEMY_ROSTER:{intercept:{size:[w,h]}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {crossesEnemyTop}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const point=new T.Vector3(),other=new T.Vector3(),bounds=new T.Box3();
  assert.equal(dt,1/60);
  assert.equal(actor.axis,'x');
  assert.equal(side.axis,'z');
  let frames=0,slip=0,grip=0,top=0;
  function place(e,lane,depth){
    player.copy(e.homePosition);
    player[e.axis]+=lane;
    player[e.axis==='x'?'z':'x']+=depth;
  }
  function reset(e=actor,lane=0,depth=3){
    level.time=0;level.reset(true);
    p.rawInput=makeInput();p.state='ride';p.grounded=true;p.crawling=false;
    p.slamActive=false;p.spinTimer=p.slideTimer=p.uberTimer=p.invulnTimer=p.vVel=0;
    p.debrisSpinToken={};
    place(e,lane,depth);
    assert.ok(e.alive&&e.state==='watch'&&e.mind.previousBox.isEmpty());
    assert.ok(!e.mind.locked&&!e.signal.visible&&!e.touchHurt&&e.group.position.equals(e.homePosition));
  }
  function step(n=1){
    for(let i=0;i<n;i++){
      level.time+=dt;level.updateEnemies(dt);frames++;
      for(const e of level.enemies){
        assert.ok(e.stompKill&&e.meleeKill&&e.spinRecoil&&!e.spinKill&&!e.slamKill);
        assert.equal(e.touchHurt,!e.mind.spent&&(e.state==='cut'||e.state==='plant'));
        assert.ok(!e.attackBox||e.attackBox.isEmpty());
        assert.equal(e.group.position[e.axis==='x'?'z':'x'],e.cross);
        assert.ok(e.group.position[e.axis]>=e.x0-1e-6&&e.group.position[e.axis]<=e.x1+1e-6);
      }
    }
  }
  function until(state,e=actor){
    for(let i=0;i<250&&state!==e.state;i++)step();
    assert.equal(e.state,state);
  }

  // Draw the lead at the outside shoulder, then reverse sharply. Neither
  // the published lane nor the gaze should follow the new player bearing.
  for(const e of level.enemies)for(const sign of [-1,1]){
    const k=e.axis,g=e.group,{joints:j,planted}=e.visual,mesh=g.getObjectByName('Proxy');
    const feet=['Left','Right'].map(name=>({name,down:false,at:new T.Vector3()}));
    const mark=new T.Vector3(),changes=[];
    reset(e,.7*sign,12);
    let swings=0,hit=0;
    for(let n=1;n<260;n++){
      const before=g.position[k],state=e.state;
      place(e,sign*(changes.length<2?.7+.055*n:-2.6),12-.15*n);
      step();g.updateMatrixWorld(true);
      assert.ok(Math.abs(before-g.position[k])<=dt*e.speed+1e-6);
      if(e.state!==state){
        changes.push([n,e.state]);
        if(e.state==='load'){
          mark.copy(e.mind.target);
          assert.ok((mark[k]-player[k])*sign>.4,'missing anticipatory lead');
          assert.ok(mark.distanceTo(g.position)>1.4&&mark.distanceTo(g.position)<=1.6+1e-6);
        }
      }
      if(e.mind.locked){
        assert.ok(e.mind.target.equals(mark)&&e.signal.visible);
        if(e.state==='plant')assert.ok(g.position.distanceTo(mark)<1e-6);
      }else assert.ok(!e.signal.visible);
      if(e.touchHurt)hit++;
      assert.ok(planted.LeftAnkle||planted.RightAnkle,'lost both feet');
      for(const foot of feet){
        const name=foot.name+'Ankle';
        j[name].getWorldPosition(point);
        if(planted[name]){
          assert.ok(Math.abs(point.y-.06*h)<1e-6);
          if(foot.down)slip=Math.max(slip,point.distanceTo(foot.at));
        }else if(foot.down&&e.state==='cut')swings++;
        foot.down=planted[name];
        foot.at.copy(point);
        j[foot.name+'Hand'].getWorldPosition(point);
        j[foot.name+'Grip'].getWorldPosition(other);
        grip=Math.max(grip,point.distanceTo(other));
      }
      if(e===actor&&sign===1){
        bounds.setFromObject(mesh,true);
        assert.ok(Math.abs(bounds.min.y)<1e-5,'sole height '+bounds.min.y);
        top=Math.max(top,Math.abs(bounds.max.y-e.box.max.y));
      }
      if(changes.length&&e.state==='watch')break;
    }
    assert.equal(swings,4);
    assert.ok(hit>20);
    assert.deepEqual(changes.slice(0,6),[[1,'mirror'],[37,'load'],[55,'cut'],[79,'plant'],[118,'recover'],[169,'return']]);
    assert.ok(g.position.distanceTo(e.homePosition)<1e-6);
  }
  assert.ok(grip<1e-6&&slip<1e-6&&top<1e-5,JSON.stringify({grip,slip,top}));
  const triangles=actor.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);

  // The very first and last active frame. Spin deflection belongs to the
  // token, so holding the same spin cannot restart its recoil.
  for(const n of [30,31,54,55,93,94]){
    for(const mode of ['touch','spin','slide','stomp']){
      reset();step(n);
      assert.equal(actor.touchHurt,n>=31&&n<=93);
      p.pos.copy(actor.group.position);p.prevPos.copy(p.pos);
      if(mode==='spin')p.spinTimer=.2;
      if(mode==='slide')p.slideTimer=.2;
      if(mode==='stomp'){
        p.state='air';p.grounded=false;p.vVel=-9;p.airJumpUsed=true;
        p.prevPos.y=actor.mind.previousBox.max.y+.16;
        p.pos.y=actor.box.max.y-.13;
        assert.ok(crossesEnemyTop(actor,p.prevPos,p.pos));
      }
      p.collide(level);
      assert.equal(p.state==='dead',mode==='touch'&&actor.touchHurt,n+' '+mode);
      assert.equal(actor.alive,mode==='touch'||mode==='spin');
      if(mode==='stomp')assert.ok(!p.airJumpUsed&&p.vVel>0);
      if(mode==='spin'){
        assert.equal(actor.mind.blockedSpin,p.debrisSpinToken);
        step(4);
        const recoil=actor.mind.recoil;
        p.collide(level);
        assert.equal(actor.mind.recoil,recoil);
      }
    }
  }

  // Run through at real gameplay speeds. A clean cut-back after lock
  // works in both directions, as do beating the load and waiting it out.
  for(const pace of [5,9,12,23])for(const fake of [-1,0,1]){
    reset(actor,0,13);
    let lane=0,locked=false;
    for(let n=1;n<250;n++){
      const depth=13-pace*dt*n;
      if(locked)lane=fake*Math.min(2.5,Math.abs(lane)+.1);
      place(actor,lane,depth);step();
      locked||=actor.mind.locked;
      p.prevPos.copy(p.pos);p.pos.copy(player);
      p.collide(level);
      if(depth< -1.3||p.state==='dead')break;
    }
    assert.ok(locked);
    assert.equal(p.state==='dead',!fake&&pace<23,'pass '+pace+' '+fake);
  }
  reset();until('recover');step(4);
  for(let i=0;i<36;i++){
    place(actor,0,3-i*.15);step();
    p.prevPos.copy(p.pos);p.pos.copy(player);p.collide(level);
    assert.notEqual(p.state,'dead');
  }
  until('watch');step(60);
  assert.equal(actor.state,'watch');

  // A player walking past the back, standing on a different deck or
  // screened by a wall supplies neither an aim nor a velocity sample.
  const screen=new T.Box3(new T.Vector3(-2,0,.59),new T.Vector3(2,2,.61));
  reset(actor,0,-3);step(40);assert.equal(actor.state,'watch');
  place(actor,1,3);player.y=3;step(40);assert.equal(actor.state,'watch');
  level.walls.push(screen);player.y=0;step(40);
  assert.equal(actor.state,'watch');
  level.walls.pop();until('plant');
  level.walls.push(screen);player.z=.96;step();
  assert.ok(actor.mind.spent&&!actor.touchHurt);
  level.walls.pop();step();assert.ok(!actor.touchHurt);

  // A thin shoulder-height obstacle or a missing outside sole limits the
  // mark before commitment. Clearing it early never extends the route.
  const floor=level.nearbyFloorY;
  const wall=new T.Box3(new T.Vector3(1.86,.1,.48),new T.Vector3(1.87,2,.6));
  for(const mode of ['wall','crate','lip','step']){
    reset(actor,3.4,3);
    if(mode==='wall')level.walls.push(wall);
    if(mode==='crate')level.crates.push({alive:true,box:wall});
    if(mode==='lip'||mode==='step')level.nearbyFloorY=(x,z,y)=>
      x>1.86&&z>.25?(mode==='lip'?null:.55):floor.call(level,x,z,y);
    until('load');
    const stop=actor.mind.target.clone();
    assert.ok(stop.x>.7&&stop.x+w/2<=1.86,mode);
    if(mode==='wall')level.walls.pop();
    if(mode==='crate')level.crates.pop();
    level.nearbyFloorY=floor;
    until('plant');
    assert.ok(actor.group.position.distanceTo(stop)<1e-6);
    if(mode==='wall'||mode==='crate')for(let i=0;i<24;i++){
      step();actor.group.updateMatrixWorld(true);
      bounds.setFromObject(actor.group.getObjectByName('Proxy'),true);
      assert.ok(bounds.max.x<wall.min.x,'elbow went through cover');
    }
  }
  reset(actor,3.4,3);until('load');
  level.nearbyFloorY=(x,z,y)=>x>1.95?null:floor.call(level,x,z,y);
  step(18);
  assert.equal(actor.state,'recover');
  assert.ok(!actor.signal.visible&&!actor.touchHurt);
  level.nearbyFloorY=floor;
  reset(actor,3.4,3);until('cut');step(6);
  const interrupted=actor.group.position.clone();
  const atStop=actor.visual.joints.Brace.getWorldPosition(new T.Vector3());
  level.crates.push({alive:true,box:wall});step();
  assert.equal(actor.state,'recover');
  assert.ok(!actor.touchHurt&&actor.group.position.equals(interrupted));
  // The idle breath continues through the stop. Allow half a millimetre.
  assert.ok(actor.visual.joints.Brace.getWorldPosition(point).distanceTo(atStop)<.0005);
  level.crates.pop();
  for(let i=0;i<20;i++){
    step();
    assert.ok(actor.visual.planted.LeftAnkle||actor.visual.planted.RightAnkle);
  }
  reset(actor,3.4,3);until('plant');
  const behind=wall.clone().translate(new T.Vector3(-1,0,0));
  level.walls.push(behind);step(180);
  assert.ok(actor.state==='return'&&actor.group.position.x>=behind.max.x+w/2);
  level.walls.pop();until('watch');
  assert.ok(actor.group.position.distanceTo(actor.homePosition)<1e-6);

  // Both planted feet hold the deck on a grade, in both directions.
  level.nearbyFloorY=x=>x*.08;
  reset(actor,3.4,3);
  for(let n=0;n<204;n++){
    step();
    assert.ok(Math.abs(actor.baseY-.08*actor.group.position.x)<1e-6);
    for(const ankle of ['LeftAnkle','RightAnkle'])if(actor.visual.planted[ankle]){
      actor.visual.joints[ankle].getWorldPosition(point);
      assert.ok(Math.abs(point.y-.08*point.x-.06*h)<1e-6);
    }
  }
  level.nearbyFloorY=floor;

  // Freeze during a moving cut, then replay from home. Opposite post-lock
  // bearings must leave identical contact and head transforms.
  function sample(lane){
    reset(actor,3.4,3);until('load');
    place(actor,lane,2.7);step(26);
    assert.equal(actor.state,'cut');
    actor.group.updateMatrixWorld(true);
    const pose=actor.visual.skeleton.bones.flatMap(b=>b.matrixWorld.toArray());
    const box=actor.box.clone();
    level.updateEnemies(0);
    assert.ok(actor.box.equals(box));
    return pose;
  }
  assert.deepEqual(sample(-3.4),sample(3.4));

  // Run from rest at every phase of the mirror step. Give the player
  // a quarter second to read the lock, then steer diagonally. Waiting
  // one tick longer at spawn must not turn either dodge into a hit.
  const start={position:new T.Vector3(0,.15,8.5),heading:new T.Vector3(0,0,-1)};
  for(let wait=20;wait<32;wait++)for(const side of [-1,0,1]){
    level.time=0;level.reset(true);
    p.respawn(level,true,false,start);
    for(let n=0;n<wait;n++)play(makeInput());
    let lock=-1;
    for(let n=0;n<130&&p.state!=='dead'&&p.pos.z>-1;n++){
      if(lock<0&&actor.mind.locked)lock=n;
      const dodge=lock>=0&&(n-lock)*dt>=.25;
      play(makeInput({moveY:1,moveX:dodge?side:0}));
    }
    const label='standing start '+wait+' direction '+side;
    assert.ok(lock>=0&&actor.alive,label);
    assert.equal(p.state==='dead',side===0,label);
    if(side)assert.ok(p.pos.z<=-1&&actor.mind.spent,label);
  }
  console.log('PASS intercept',frames,'frames, both axes, contact windows, feints,',triangles,'triangles,',
    'slip',slip,'grip',grip,'crown',top);
},{levelEntry,vitePlugins});
