// node tools/enemies/check-striker.mjs
import assert from 'node:assert/strict';
import {makeInput,withSkateRuntime} from '../jungle-cup-harness.mjs';

const patrol=(x,z,options={})=>({t:'enemy',foe:'striker',p:[x,0,z],...options});
const pack={range:8,wake:10};
const levelEntry={id:'patrol-test',name:'Patrol',data:{
  v:1,name:'Patrol',spawn:[0,.1,12],killY:-12,components:[
    {t:'platform',p:[0,-.5,-6],s:[26,1,44]},patrol(0,0),
    {t:'platform',p:[0,-.5,-177],s:[12,1,42]},
    patrol(-2.6,-177,pack),patrol(2.6,-177,pack),patrol(0,-180.5,pack),
    {t:'gate',p:[0,0,-190]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async({THREE:T,level,player:p,CONST,step,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {STRIKER}=await server.ssrLoadModule('/src/enemies/highPunch.ts');
  const dt=CONST.fixedStep,[e,...team]=level.enemies,{group,visual:v}=e,j=v.joints;
  const mesh=group.getObjectByName('Proxy'),skin=mesh.geometry.attributes.skinIndex;
  const glove=mesh.skeleton.bones.indexOf(j.RightHand);
  const ids=Array.from({length:skin.count},(_,i)=>i).filter(i=>skin.getX(i)===glove);
  const dir=new T.Vector3(),cross=new T.Vector3(),tip=new T.Vector3(),at=new T.Vector3(),prev=new T.Vector3();
  const shape=new T.Box3(),size=new T.Vector3(),origin=new T.Vector3();
  const feet=['LeftAnkle','RightAnkle'].map(name=>({name,at:new T.Vector3(),down:false}));
  const stats={samples:0,drift:0,skinError:0,reach:0,release:0,clearance:Infinity,spacing:Infinity,turns:[]};
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  function place(z,x=0){
    p.pos.copy(dir).multiplyScalar(z).addScaledVector(cross,x);
    p.prevPos.copy(p.pos);level.playerPos.copy(p.pos);
  }
  function reset(z=1.55,yaw=0){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.vVel=p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.spinCd=p.slideCd=0;
    dir.set(Math.sin(yaw),0,Math.cos(yaw));cross.set(dir.z,0,-dir.x);
    place(z);level.updateEnemies(0);
    for(const a of level.enemies){
      assert.ok(a.alive&&a.state==='patrol'&&a.group.position.equals(a.homePosition));
      assert.ok(!a.signal.visible&&!a.mind.sweeping&&!a.mind.locked&&!a.mind.lost&&!a.touchHurt);
      assert.ok(!a.attackBox||a.attackBox.isEmpty());
    }
    for(const foot of feet)foot.down=false;
    v.getAttackPosition(prev);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){
      level.time+=dt;level.updateEnemies(dt);
      for(const a of level.enemies)if(a.alive){
        assert.ok(!a.touchHurt&&a.spinKill&&a.stompKill&&a.meleeKill&&a.slamKill);
        assert.ok(a.group.position.distanceTo(a.homePosition)<=(a.x1-a.x0)/2+1e-6);
      }
      for(const foot of feet){
        j[foot.name].getWorldPosition(at);
        if(v.planted[foot.name]){
          if(foot.down)stats.drift=Math.max(stats.drift,foot.at.distanceTo(at));
          foot.at.copy(at);
        }
        foot.down=v.planted[foot.name];
      }
      v.getAttackPosition(tip);
      if(e.state==='recover'&&!e.stateT)stats.release=Math.max(stats.release,tip.distanceTo(prev));
      prev.copy(tip);
    }
  }
  function until(state,max=360){
    let n=0;
    while(e.state!==state&&n<max){tick();n++;}
    assert.equal(e.state,state,'after '+n+' ticks got '+e.state+' at '+group.position.toArray());
    return n;
  }
  const wall=(x0,x1,z)=>new T.Box3(new T.Vector3(x0,0,z),new T.Vector3(x1,2.3,z+.08));
  assert.equal(dt,1/60);
  assert.ok(ids.length>60);

  // Check the real skinned glove throughout the active arc, with the
  // player crossing behind after lock. The cue and fist keep their bearing.
  for(const yaw of [0,Math.PI/4,-Math.PI/2,Math.PI]){
    for(const [windup,recovery] of [[undefined,undefined],[.25,.25],[.76,1.4]]){
      e.windup=windup;e.recovery=recovery;
      reset(1.55,yaw);until('brace');
      const target=e.mind.target.clone();
      assert.ok(e.mind.locked&&e.signal.visible);place(-2,1);
      assert.equal(until('strike'),windup===.76?46:36);
      assert.ok(feet.every(f=>f.down)&&tip.y>1.4&&j.RightElbow.getWorldPosition(at).y>1.35);
      let live=0;
      for(let n=1;n<=21;n++){
        tick();
        assert.ok(e.mind.target.equals(target)&&Math.cos(group.rotation.y-yaw)>.99999);
        const active=n>=4&&n<=15;
        assert.equal(e.signal.visible,n<=15);
        assert.equal(e.mind.sweeping,active);
        assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),active);
        if(!active)continue;
        live++;stats.samples++;
        group.updateMatrixWorld(true);
        const box=e.attackBox.clone();
        assert.ok(box.getCenter(at).distanceTo(tip)<1e-6);
        stats.reach=Math.max(stats.reach,tip.dot(dir)+STRIKER.glove);
        assert.ok(Math.abs(tip.dot(cross))+STRIKER.glove<=STRIKER.halfWidth);
        for(const id of ids){
          mesh.getVertexPosition(id,at).applyMatrix4(mesh.matrixWorld);
          stats.skinError=Math.max(stats.skinError,Math.abs(at.distanceTo(tip)-STRIKER.glove));
        }
        shape.setFromCenterAndSize(at.copy(tip).setY(.46),size.set(.8,.92,.8));
        stats.clearance=Math.min(stats.clearance,box.min.y-shape.max.y);
        assert.ok(!enemyAttackHits(e,shape)&&enemyAttackHits(e,shape,2,origin,level));
        assert.ok(origin.distanceTo(tip)<1e-6);
        at.copy(tip);at.x+=.2;at.z+=.2;
        assert.ok(!enemyAttackHits(e,shape.setFromCenterAndSize(at,size.setScalar(.001))));
        level.updateEnemies(0);assert.ok(e.attackBox.equals(box));
      }
      assert.equal(live,12);assert.equal(e.state,'recover');
      tick(!recovery?50:recovery===.25?34:83);
      assert.equal(e.state,'recover');tick();assert.notEqual(e.state,'recover');
    }
  }
  assert.ok(stats.skinError<1e-6&&stats.clearance>.15&&stats.release<.04,JSON.stringify(stats));
  near(stats.reach,STRIKER.reach);
  e.windup=e.recovery=undefined;

  // Visibility is radial. The idle walk checks the floor, and sight loss
  // freezes the last known target until the patrol returns to its post.
  reset(10.2);tick(40);assert.ok(e.state==='patrol'&&group.position.x>.8);
  reset(9.9);tick();assert.equal(e.state,'notice');
  reset(8);level.walls.push(wall(-6,6,2));tick(60);assert.equal(e.state,'patrol');level.walls.pop();
  reset(8);until('chase');tick(15);
  const lastSeen=e.mind.target.clone();
  level.walls.push(wall(-6,6,2));place(6,-3);tick(41);
  assert.ok(e.mind.target.equals(lastSeen)&&group.position.z<1.4);
  tick();assert.equal(e.state,'return');level.walls.pop();
  until('patrol');assert.ok(group.position.equals(e.homePosition));
  for(const crate of [false,true]){
    reset(7);
    const obstacle=crate?wall(.05,1,1.8):wall(-1,-.05,1.8);
    if(crate)level.crates.push({box:obstacle,alive:true});
    else level.walls.push(obstacle);
    until('chase');
    for(let i=0;i<400&&e.state!=='brace';i++){tick();assert.ok(!e.box.intersectsBox(obstacle));}
    assert.ok(e.state==='brace'&&group.position.z>4.8);
    place(14);until('patrol');assert.ok(group.position.equals(e.homePosition));
    if(crate)level.crates.pop();else level.walls.pop();
  }
  reset(7);
  const floor=level.nearbyFloorY;
  level.nearbyFloorY=(x,z)=>z>=3?null:0;
  until('return');assert.ok(group.position.z>2&&group.position.z<2.5);
  until('patrol');level.nearbyFloorY=floor;
  reset();until('strike');tick(8);
  level.walls.push(wall(-1,1,tip.z+.31));
  shape.setFromCenterAndSize(at.copy(tip).addScaledVector(dir,.56),size.setScalar(.8));
  assert.ok(enemyAttackHits(e,shape)&&!enemyAttackHits(e,shape,0,origin,level));
  level.walls.pop();level.walls.push(wall(-1,1,.8));tick();assert.ok(e.attackBox.isEmpty());level.walls.pop();

  // Let the player see 12 frames of the shortest tell before responding.
  for(const yaw of [0,Math.PI/4])for(const action of ['stand','duck',-1,1]){
    e.windup=.25;reset(1.55,yaw);
    const input=makeInput();
    for(let i=0;i<60&&!e.mind.locked;i++)step(input);
    assert.ok(e.mind.locked);
    for(let i=0;i<58&&p.state!=='dead';i++){
      if(i===12&&typeof action==='number'){input.moveX=action*cross.x;input.moveY=-action*cross.z;}
      if(i===12&&action==='duck')input.grabPressed=input.grabHeld=true;
      step(input);
    }
    assert.equal(p.state==='dead',action==='stand',JSON.stringify({action,yaw}));
  }
  e.windup=undefined;
  // Short patrol lanes on Treehouse Trail and Jungle must still see
  // an oncoming run. Test a range of idle phases on both axes. A dodge
  // 15 ticks after lock stays a dodge, and a charged board can outrun it.
  const saved={x0:e.x0,x1:e.x1,speed:e.speed,axis:e.axis};
  const reachCases=[];
  for(const [r,speed] of [[.9,1.15],[1.1,1.45],[2.2,1.45]]){
    Object.assign(e,{x0:-r,x1:r,speed});
    for(const yaw of [0,-Math.PI/2])for(const pace of [4,9,12,23]){
      e.axis=yaw?'z':'x';
      for(const side of [-1,0,1]){
        reset(18,yaw);
        level.enemyTargetBoard=pace>=12;
        level.enemyBoardVelocity.copy(dir).multiplyScalar(-pace);
        tick(14+(1+side)*27);
        let lock=-1,hit=-1,noted=0;
        for(let n=0;n*pace*dt<22;n++){
          const shift=lock<0?0:side*Math.min(3,Math.max(0,n-lock-15)*dt*8);
          place(18-n*pace*dt,shift);tick();
          if(e.state==='notice'&&!e.stateT)noted=p.pos.distanceTo(group.position);
          if(e.state==='brace'&&lock<0)lock=n;
          const box=shape.setFromCenterAndSize(at.copy(p.pos).setY(.468),size.set(.8,.816,.8));
          if(enemyAttackHits(e,box,pace>=12?2:2.25,origin,level)){hit=n;break;}
        }
        const sample={r,speed,yaw,pace,side,noted,lock,hit};
        assert.ok(noted>=9.65,JSON.stringify(sample));
        assert.equal(hit>=0,!side&&pace<=12,JSON.stringify(sample));
        if(hit>=0)assert.ok(hit-lock>=40,JSON.stringify(sample));
        reachCases.push(sample);
      }
    }
  }
  Object.assign(e,saved);
  level.enemyTargetBoard=false;level.enemyBoardVelocity.setScalar(0);
  console.log('PASS',reachCases.length,'small-post approaches, both axes, countersteps and fast passes');
  reset(12);
  const run=makeInput({moveY:1});
  for(let i=0;i<135&&p.state!=='dead';i++)step(run);
  assert.equal(p.state,'dead','unopposed head-on run reaches the glove');
  for(const action of ['spin','stomp','slide']){
    reset();until('strike');tick(8);place(.75);
    if(action==='spin'){p.spinTimer=.2;p.debrisSpinToken={};}
    if(action==='slide')p.slideTimer=.2;
    if(action==='stomp'){
      p.state='air';p.grounded=false;p.vVel=-12;p.airJumpUsed=true;
      p.prevPos.y=e.mind.previousBox.max.y+.08;p.pos.y=e.box.max.y-.12;
    }
    p.collide(level);
    assert.ok(!e.alive&&p.state!=='dead',action);
    if(action==='stomp')assert.ok(p.vVel>0&&!p.airJumpUsed);
  }

  // A close post can see the player yet have no room to back up or no
  // way to reach their height. Check both placement orders and make sure
  // a stationary fighter still takes its turn when the player is in reach.
  const [post,mobile,spare]=team;
  const limits={x0:post.x0,x1:post.x1,speed:post.speed,aloft:post.aloft};
  const {x:homeX,y:homeY,z:homeZ}=post.homePosition;
  const pairs=[
    {name:'beyond the post',range:.9,speed:1.15,x:-1,z:-174},
    {name:'inside the stance',range:0,speed:0,x:homeX+.6},
    {name:'no room to back up',range:.5,speed:1.15,x:homeX+.1},
    {name:'above the player',range:.5,speed:1.15,x:homeX+1.25,lift:1.2},
    {name:'within reach',range:0,speed:0,x:homeX+1.25,first:post},
  ];
  for(const {name,range,speed,x,z=homeZ,lift=0,first=mobile} of pairs)for(const reverse of [false,true]){
    Object.assign(post,{x0:homeX-range,x1:homeX+range,speed,aloft:lift>0});
    post.homePosition.y=homeY+lift;
    if(reverse)level.enemies.reverse();
    reset(z);place(z,x);level.killEnemy(spare);
    const other=first===post?mobile:post;
    let struck=false;
    for(let n=0;n<190;n++){
      tick();
      assert.ok(!other.mind.locked,name);
      shape.setFromCenterAndSize(at.copy(p.pos).setY(.46),size.set(.8,.8,.8));
      if(enemyAttackHits(first,shape,2,origin,level)){struck=true;break;}
    }
    assert.ok(struck,'no contact from the eligible fighter when '+name);
    if(reverse)level.enemies.reverse();
  }
  Object.assign(post,limits);
  post.homePosition.y=homeY;

  // A real trio at the Enemy Lab spacing. Every turn has a single live
  // glove, space either side to evade, and an opening before the next cue.
  reset(-173);
  let previous=-100,lastHit=-100;
  for(let n=0;n<565;n++){
    tick();
    const locked=team.filter(a=>a.mind.locked);
    assert.ok(locked.length<=1);
    for(const a of team){
      for(const b of team)if(b!==a)stats.spacing=Math.min(stats.spacing,a.group.position.distanceTo(b.group.position));
      if(a.state==='brace'&&!a.stateT){
        assert.ok(n-previous>=75&&n-lastHit>=24);
        stats.turns.push(team.indexOf(a));previous=n;
      }
      if(a.mind.sweeping){
        shape.setFromCenterAndSize(at.copy(p.pos).setY(.46),size.set(.8,.8,.8));
        if(enemyAttackHits(a,shape,2,origin,level))lastHit=n;
      }
      if(a.state==='recover'&&!a.stateT)assert.ok(lastHit>previous,'unopposed punch missed');
    }
  }
  assert.ok(stats.spacing>1.54&&stats.turns.length>=5&&new Set(stats.turns.slice(0,3)).size===3,JSON.stringify(stats));
  place(-160);tick(360);
  assert.ok(team.every(a=>a.state==='patrol'&&!a.mind.locked&&a.group.position.z===a.homePosition.z));
  reset(-173);
  for(let i=0;i<120&&!team.some(a=>a.mind.locked);i++)tick();
  const first=team.find(a=>a.mind.locked);assert.ok(first);
  level.killEnemy(first);tick(30);
  assert.ok(team.some(a=>a.alive&&a.mind.locked),'another member takes over after an interruption');
  reset(12);tick(2);
  assert.ok(team.every(a=>a.asleep&&!a.signal.visible));
  assert.ok(stats.drift<1e-6,JSON.stringify(stats));
  console.log('PASS patrol',stats);
},{levelEntry,vitePlugins});
