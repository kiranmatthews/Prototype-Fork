// node tools/enemies/check-railRider.mjs
import assert from 'node:assert/strict';
import {prepareCrateModels} from '../headless-crate-models.mjs';
import {makeInput,withSkateRuntime} from '../jungle-cup-harness.mjs';

// Leave space below the perch to rotate the rail in all three axes.
const levelEntry={id:'rail-test',name:'Rail test',data:{v:1,name:'Rail test',spawn:[0,-24.9,8],killY:-40,
  components:[{t:'platform',p:[0,-25.5,0],s:[100,1,100]},
    {t:'enemy',p:[0,.8,0],foe:'railRider'},{t:'gate',p:[0,-25,-42]}]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({THREE:T,scene,server,Level,level,player:p,CONST,TUNING})=>{
  const {Rail}=await server.ssrLoadModule('/src/rails.ts');
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {labRoleId}=await server.ssrLoadModule('/src/enemies/types.ts');
  const {findLevel}=await server.ssrLoadModule('/src/level.ts');
  const [e]=level.enemies,home=e.homePosition,pos=e.group.position,j=e.visual.joints,dt=CONST.fixedStep;
  const mesh=e.group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  assert.ok(triangles>0&&triangles<=30000);
  const body=new T.Box3(),pt=new T.Vector3(),centre=new T.Vector3(),size=new T.Vector3(.8,.8,.8);
  const axis=new T.Vector3(0,0,1),player=level.playerPos;
  const near=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-5,msg+' '+a+' vs '+b);
  function line(x=0){
    const centre=home.clone();centre.x+=x;
    return new Rail([-37,37].map(d=>centre.clone().addScaledVector(axis,d)),false);
  }
  function reset(rail,...other){
    level.rails=[rail,...other];
    level.reset(true);
    level.enemyTargetLive=level.enemyTargetBoard=true;
    level.enemyGrindRail=rail;
    assert.ok(e.alive&&!e.mind.locked&&!e.mind.spent&&!e.touchHurt&&!e.signal.visible);
    assert.ok(!e.attackBox||e.attackBox.isEmpty());
    assert.equal(e.state,'idle');
    assert.equal(e.mind.pathPhase,0);
  }
  function approach(distance,speed=12){
    player.copy(home).addScaledVector(axis,distance).y+=CONST.railRideHeight;
    level.enemyBoardVelocity.copy(axis).multiplyScalar(-speed).setY(0);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
      assert.ok(e.spinKill&&e.stompKill&&!e.touchHurt&&!e.slamKill&&!e.meleeKill);
      assert.equal(e.signal.visible,e.mind.locked);
      assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),e.mind.sweeping);
    }
  }

  // Both ends arm independently. Measure real wheel contact, rail pitch,
  // the moving lid and the visible buffer in the same space as the player.
  let passes=0,travel=0;
  for(const yaw of [0,.72,Math.PI/2,Math.PI])for(const rise of [-.36,0,.36]){
    axis.set(Math.sin(yaw),rise,Math.cos(yaw)).normalize();
    const rail=line();
    for(const dir of [-1,1])for(const speed of [3.5,12,23,32]){
      reset(rail);
      let lock,rush,hit;
      for(let i=0;i*dt*speed<=36;i++){
        approach(dir*(32-i*dt*speed),dir*speed);
        tick();
        near(rail.closestDistance(pos),0,'carriage left the rail');
        near(pos.distanceTo(home),Math.abs(e.mind.pathPhase),'arc travel');
        if(e.state==='lock')lock??=i;
        if(e.state==='rush')rush??=i;
        if(e.mind.locked){
          assert.equal(e.dir,dir);
          near(e.mind.origin.distanceTo(e.mind.target),3.4,'locked travel');
          travel=Math.max(travel,pos.distanceTo(home));
        }
        body.setFromCenterAndSize(pt.copy(player).setY(player.y+.46),size);
        if(enemyAttackHits(e,body,0,pt,level)){
          hit??=i;
          const buffer=dir===1?j.FrontBuffer:j.RearBuffer;
          near(buffer.getWorldPosition(centre).distanceTo(pt),0,'active tool');
          assert.ok(e.mind.sweeping&&e.mind.targetBox.containsBox(e.attackBox));
          assert.ok(!enemyAttackHits(e,body,0,pt,{projectilePathBlocked:()=>true}));
          level.enemyGrindRail=null;
          assert.ok(!enemyAttackHits(e,body,0,pt,level),'same-tick exit');
          level.enemyGrindRail=rail;
        }
        if(yaw===.72&&speed===12&&e.state!=='idle'){
          e.group.updateMatrixWorld(true);
          near(new T.Box3().setFromObject(mesh,true).max.y,e.box.max.y,'stomp lid');
          near(pt.set(0,0,1).transformDirection(j.Carriage.matrixWorld).distanceTo(axis),0,'grade');
          for(const side of ['Left','Right'])for(const end of ['Front','Rear']){
            const wheel=j[side+end+'Roller'];
            const a=wheel.rotation.y,phase=Math.PI/6;
            near(a*.105*(side==='Left'?-1:1),e.mind.pathPhase,'wheel slip');
            const radius=.105*Math.cos(a-phase*Math.round(a/phase));
            near(rail.closestDistance(wheel.getWorldPosition(pt))-radius,.09,'roller contact');
          }
        }
      }
      assert.equal(rush-lock,30);
      assert.ok(hit>rush&&hit-lock>=30,JSON.stringify({yaw,rise,dir,speed,lock,rush,hit}));
      tick(62);
      assert.equal(e.state,'idle');
      near(pos.distanceTo(home),0,'withdraw');
      passes++;
    }
  }
  assert.ok(travel>2&&travel<=3.4+1e-5);

  axis.set(0,0,1);
  const rail=line(),adjacent=line(.2);
  adjacent.magnet=3;

  // Move in arc length and test the previous pose before advancing the
  // enemy, just as the controller does. The last tick is still actionable.
  function ride(bar,dir,distance,speed,check=()=>{}){
    reset(bar);
    const anchor=bar.closest(home).t;
    let lock,rush;
    for(let i=0;distance>0&&i<600;i++){
      const t=anchor+dir*distance;
      const slope=bar.tangentAt(t).y*dir;
      if(Math.abs(slope)>1e-3)
        speed=T.MathUtils.clamp(speed+slope*TUNING.groundGravity*dt,CONST.grindMinSpeed,TUNING.downhillMax);
      distance-=speed*dt;
      player.copy(bar.pointAt(anchor+dir*distance));
      level.enemyBoardVelocity.subVectors(player,bar.pointAt(t)).setY(0).multiplyScalar(1/dt);
      player.y+=CONST.railRideHeight;
      body.setFromCenterAndSize(pt.copy(player).setY(player.y+.46),size);
      const hit=enemyAttackHits(e,body,0,pt,level);
      check(distance,hit);
      if(hit){
        assert.ok(rush-lock>=Math.round(Math.max(.5,e.windup??0)/dt)&&i>rush,'full brace before contact');
        return;
      }
      tick();
      if(e.state==='lock')lock??=i;
      if(e.state==='rush')rush??=i;
      if(lock!==undefined)assert.ok(e.mind.locked&&e.dir===dir,'lost the closing grind');
    }
    assert.fail('no intercept '+JSON.stringify({dir,speed,lock,rush}));
  }

  // A fast rider enters an authored wake radius just before the last
  // safe brace. A slower one climbs a grade and runs out of momentum.
  e.wake=18.5;
  ride(rail,1,24,TUNING.downhillMax,(_,hit)=>{
    if(!hit)return;
    level.enemyGrindRail=adjacent;
    assert.ok(!enemyAttackHits(e,body,0,pt,level),'same-tick transfer clears the buffer');
    level.enemyGrindRail=rail;
  });
  e.wake=undefined;
  axis.set(0,.42,1).normalize();
  ride(line(),-1,13,15);
  axis.set(0,0,1);

  // The board starts more than a quarter turn away. Cross the closed
  // seam in both directions and check the lamps and wheels on the bend.
  const loop=new Rail(Array.from({length:48},(_,i)=>{
    const theta=i*Math.PI/24;
    return home.clone().add(new T.Vector3(6*(1-Math.cos(theta)),0,6*Math.sin(theta)));
  }),false,true);
  for(const dir of [-1,1]){
    let showedEnd=false,startYaw;
    ride(loop,dir,16,12,()=>{
      if(e.state==='lock')startYaw=e.group.rotation.y;
      if(e.state==='lock'&&e.mind.warning>.9){
        const front=Math.abs(j.FrontLeftWing.rotation.y),rear=Math.abs(j.RearLeftWing.rotation.y);
        assert.ok(dir*(rear-front)>.4,'indicate the active end during the warning');
        const stripe=centre.lerpVectors(e.mind.origin,e.mind.target,.5).setY(home.y);
        assert.ok(loop.closestDistance(stripe)<.16,'the advertised line must stay over the bend');
        const width=j.LeftFin.localToWorld(pt.set(0,.14,0)).distanceTo(j.RightFin.localToWorld(centre.set(0,.14,0)));
        assert.ok(width>e.box.max.x-e.box.min.x,'open the lamps beyond the cabin');
        showedEnd=true;
      }
      if(e.mind.locked)for(const side of ['Left','Right'])for(const end of ['Front','Rear']){
        const wheel=j[side+end+'Roller'],angle=wheel.rotation.y,step=Math.PI/6;
        const radius=.105*Math.cos(angle-step*Math.round(angle/step));
        assert.ok(Math.abs(loop.closestDistance(wheel.getWorldPosition(pt))-radius-.09)<.003,'roller on the bend');
        // Include the rotating carriage when measuring the rolling tread.
        const sign=side==='Left'?1:-1,turn=e.group.rotation.y-startYaw;
        const path=e.mind.pathPhase-sign*(.09+.105)*turn;
        near(-sign*.105*(angle+turn),path,'inside and outside rolling distance');
      }
    });
    assert.ok(showedEnd);
  }

  // Fold the approach back within half a metre of the buffer. These
  // passes share one Rail object but are metres apart along its path.
  const fold=new Rail([new T.Vector3(0,0,-10),...Array.from({length:13},(_,i)=>{
    const theta=i*Math.PI/12;
    return new T.Vector3(.25*(1-Math.cos(theta)),0,2.7+.25*Math.sin(theta));
  }),new T.Vector3(.5,0,-12)].map(p=>p.add(home)),false);
  let overlap=false;
  ride(fold,1,14,12,(d,hit)=>{
    if(d>4&&e.mind.sweeping&&body.distanceToPoint(e.attackBox.getCenter(pt))<.16){
      overlap=true;
      assert.ok(!hit,'the return leg cannot hit the outbound leg');
    }
  });
  assert.ok(overlap,'exercise a true spatial overlap on distinct parts of the rail');

  // The board can follow a raw elbow that the longer wheelbase cannot.
  const elbow=new Rail([[0,-8],[0,2.4],[4,10.4]].map(([x,z])=>home.clone().add(new T.Vector3(x,0,z))),false);
  ride(elbow,1,10,12,()=>{
    if(e.mind.locked){
      near(e.mind.target.x,home.x,'the stroke ends on the straight');
      assert.ok(e.mind.target.z<elbow.points[1].z);
    }
  });

  const wall=new T.Box3(new T.Vector3(-1,0,2.6),new T.Vector3(1,2,2.62));
  for(const reason of ['late','behind','still','dead','foot','ground','parallel','broken','far','ambiguous','cover']){
    const source=reason==='far'?line(.401):reason==='ambiguous'?line(-.2):rail;
    reset(source,...(reason==='far'?[]:[adjacent]));
    approach(reason==='late'?3:reason==='behind'?-10:10,reason==='still'?0:12);
    if(reason==='dead')level.enemyTargetLive=false;
    if(reason==='foot')level.enemyTargetBoard=false;
    if(reason==='ground')level.enemyGrindRail=null;
    if(reason==='parallel')level.enemyGrindRail=adjacent;
    if(reason==='broken')rail.grindable=false;
    if(reason==='cover')level.walls.push(wall);
    tick(44);
    assert.equal(e.state,'idle',reason);
    assert.ok(!e.mind.sweeping&&!e.signal.visible);
    if(reason==='cover')level.walls.pop();
    rail.grindable=true;
  }
  // A thin obstacle just to one side of the sight line limits both a
  // planned and a live stroke. A transfer still cancels on that tick.
  const post=wall.clone();post.min.x=.15;
  reset(rail);
  level.walls.push(post);
  approach(10);tick();
  const limit=e.mind.target.z;
  assert.ok(e.mind.locked&&limit>0&&limit<post.min.z-.8,'shorten the marked stroke at a side post');
  level.walls.pop();
  tick(60);
  near(pos.z,limit,'clearing a post cannot extend an advertised stroke');
  for(const reason of ['wall','crate','transfer','reverse','reset']){
    reset(rail,adjacent);
    approach(10);tick(39);
    assert.ok(e.mind.sweeping&&pos.z>0);
    if(reason==='reset'){
      reset(rail);
      near(pos.distanceTo(home),0,'reset');
      continue;
    }
    if(reason==='wall')level.walls.push(post);
    if(reason==='crate')level.crates.push({box:post,alive:true});
    if(reason==='transfer')level.enemyGrindRail=adjacent;
    if(reason==='reverse')level.enemyBoardVelocity.negate();
    tick(20);
    assert.ok(e.state==='recover'&&!e.mind.sweeping&&!e.signal.visible,reason);
    assert.ok(pos.z<post.min.z-.8,reason+' crossed cover');
    if(reason==='wall')level.walls.pop();
    if(reason==='crate')level.crates.pop();
    level.enemyGrindRail=null;
    tick(60);
    near(pos.distanceTo(home),0,'return after '+reason);
  }

  // Select the actual source lesson. From here only controller inputs
  // move the player, including balancing, leaving and re-catching the rail.
  level.dispose();
  const lab=new Level(scene,findLevel('enemy-lab'));
  const cart=lab.enemies.find(e=>e.kind==='railRider');
  const bar=lab.rails.find(r=>r.closestDistance(cart.homePosition)<.01);
  assert.ok(bar);
  const input=options=>{
    const actions=makeInput(options);
    p.step(dt,actions,lab);
    lab.update(dt);
    p.flushLevelCrateRewards(lab);
    p.commitRenderStep(lab);
    actions.consumeEdges();
  };
  p.competitionMode=false;
  // The board reaches below the rider for crates during a grind. Put a pit
  // 15 cm under the feet to catch any stale extra reach on a forced exit.
  const surface=cart.homePosition.y+CONST.railRideHeight-.15;
  const shallow=new T.Box3(new T.Vector3(-.7,surface-.3,cart.homePosition.z-3),
    new T.Vector3(.7,surface,cart.homePosition.z+6));
  lab.pitBoxes.push(shallow);
  const results={};
  let impact;
  try{
    // Replay the unopposed pass and counter on the exact input tick
    // which previously knocked the board off. Jump takes off on release.
    for(const test of ['direct','spin','ollie','stomp','last-spin','last-ollie']){
      const route=test.replace('last-',''),last=test!==route;
      const spin=route==='spin'?(last?impact:40):Infinity;
      const jump=route==='ollie'?(last?impact:39):route==='stomp'?33:Infinity;
      input({enemyLabRole:labRoleId('railRider')});
      for(let i=0;i<20;i++)input();
      assert.ok(p.grounded&&p.boardCombat&&cart.alive&&!cart.mind.spent&&!lab.enemyGrindRail);
      const bumps=p.bumps,lives=p.lives;
      let lock,speed,jumped=false,caught=false;
      for(let i=0;i<265;i++){
        const age=lock===undefined?-1:i-lock;
        input({moveY:1,moveX:p.state==='grind'&&age!==jump?T.MathUtils.clamp(-5*p.balance-.7*p.balanceVel,-1,1):0,
          grindPressed:i===0||age===jump+15,grindHeld:true,
          spinPressed:age===spin,spinHeld:age>=spin&&age<spin+4,
          jumpPressed:age===jump-2,jumpHeld:age>=jump-2&&age<jump,jumpReleased:age===jump});
        assert.ok(p.state!=='dead'&&!p.isBailing&&p.lives===lives&&!p.invulnTimer,route);
        if(cart.state==='lock'&&lock===undefined){
          lock=i+1;
          speed=p.speed;
          assert.ok(p.grindRail===bar&&cart.signal.visible,'warn the grinder');
        }
        if(age===jump){
          jumped=p.state==='air'&&p.vVel>0;
          assert.ok(jumped&&!cart.mind.sweeping&&!cart.signal.visible);
        }
        if(jumped&&p.state==='grind'){
          caught=p.grindRail===bar&&p.pos.z<cart.homePosition.z;
          break;
        }
        if(cart.mind.spent){
          assert.equal(route,'direct',test+' should have cleared the buffer');
          impact=age;
          assert.ok(p.boardCombat&&p.state==='air'&&!lab.enemyGrindRail);
          assert.ok(!p.playerBox.intersectsBox(shallow)&&p.feetBox.equals(p.playerBox),'clear the shallow pit on exit');
          near(p.speed,speed*.6,'speed penalty');
          near(p.vVel,3.8,'low pop');
          assert.ok(cart.attackBox.isEmpty()&&!cart.signal.visible);
          break;
        }
        if(!cart.alive)break;
      }
      assert.ok(lock>0&&speed>11,route);
      assert.equal(p.bumps-bumps,route==='direct'?1:0,route);
      assert.equal(cart.mind.spent,route==='direct',route);
      assert.equal(cart.alive,route==='direct'||route==='ollie',route);
      if(route==='stomp')assert.ok(jumped&&cart.state==='stomped'&&p.vVel>0);
      if(route==='ollie')assert.ok(caught);
      if(route==='spin'){
        assert.ok(p.state==='grind'&&p.grindRail===bar);
        near(p.speed,speed,'clean spin');
      }
      results[test]=[p.state,p.speed.toFixed(2)];
    }
  }finally{lab.dispose();}
  console.log('PASS rail rider',passes,'passes,',triangles,'triangles, lesson exits',results);
},{levelEntry,vitePlugins,prepareRuntime:prepareCrateModels});
