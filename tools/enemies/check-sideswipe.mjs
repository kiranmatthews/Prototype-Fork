// node tools/enemies/check-sideswipe.mjs
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';

// Isolate this lesson on a wide test deck for the four rotated approaches.
const levelEntry={id:'enemy-lab',name:'Shoulder check',data:{
  v:1,name:'Shoulder check',spawn:[0,.15,-1159],killY:-12,components:[
    {t:'platform',p:[0,-.5,-1180],s:[112,1,112]},
    {t:'enemy',foe:'sideswipe',p:[2.6,0,-1180],yaw:180,range:3.6},
    {t:'gate',p:[0,0,-1228]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,server,level,Level,player:p,CONST,TUNING,step})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {enemyFacing}=await server.ssrLoadModule('/src/enemies/direction.ts');
  const {labRoleId}=await server.ssrLoadModule('/src/enemies/types.ts');
  const {LAB_APPROACHES,ENEMY_LAB_LEVEL}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
  const lesson=LAB_APPROACHES.find(a=>a.kind==='sideswipe');
  const placement=ENEMY_LAB_LEVEL.components.find(a=>a.foe==='sideswipe');
  const [e]=level.enemies,home=e.homePosition,pos=e.group.position,dt=CONST.fixedStep;
  assert.deepEqual(placement.p,home.toArray());
  assert.deepEqual([placement.range,placement.speed,placement.yaw],[3.6,e.speed,180]);
  assert.deepEqual([lesson.x,lesson.distance],[0,1159]);
  const j=e.visual.joints,mesh=e.group.getObjectByName('Proxy');
  const triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<=30000);
  const pt=new T.Vector3(),from=new T.Vector3(),body=new T.Box3();
  const inputs=options=>step(makeInput(options));
  const feet=['LeftAnkle','LeftToe','RightAnkle','RightToe'].map(name=>({
    bone:j[name],at:j.Deck.worldToLocal(j[name].getWorldPosition(new T.Vector3())),
  }));
  let slip=0,lid=0,peak=0,turn=0,passes=0;
  function resetCheck(){
    assert.ok(e.alive&&!e.touchHurt&&!e.mind.spent&&!e.mind.locked&&!e.signal.visible);
    assert.equal(e.state,'idle');
    assert.ok(pos.equals(home)&&(!e.attackBox||e.attackBox.isEmpty()));
  }
  p.competitionMode=false;
  // Full controller, real selector, and a separate mount from a run. All
  // counters use input after the fixed stripe appears, with no player warp.
  const offsets={};
  for(const route of ['walk','mount','cruise','charge','recover','brake','brakeKey','steer','ollie','spin','stomp']){
    const foot=route==='mount'||route==='walk';
    if(foot)p.respawn(level,true,false,{position:new T.Vector3(0,.15,-1159),heading:new T.Vector3(0,0,-1)});
    else inputs({enemyLabRole:labRoleId('sideswipe')});
    for(let i=0;i<20;i++)inputs();
    resetCheck();
    assert.equal(p.boardCombat,!foot);
    const bumps=p.bumps,lives=p.lives;
    let lock=-1,cut=-1,line,launch,firstHit=0,high=0;
    for(let i=0;i<290;i++){
      const charge=route!=='walk'&&route!=='cruise'&&route!=='brakeKey';
      const age=lock<0?-1:i-lock;
      const release=route==='stomp'?23:route==='ollie'?34:Infinity;
      const correcting=route==='recover'&&firstHit!==0;
      const heading=p.axisF.x;
      inputs({
        moveY:route==='brake'&&age>=7?-1:1,
        brakeHeld:route==='brakeKey'&&age>=7,
        moveX:correcting?1:route==='steer'&&age>=4&&age<15?-1:0,
        jumpPressed:charge&&i===21,jumpHeld:charge&&i>=21&&age<release,jumpReleased:age===release,
        spinPressed:route==='spin'&&age===32,spinHeld:route==='spin'&&age>=32,
      });
      assert.ok(p.state!=='dead'&&p.lives===lives&&!p.isBailing,route);
      if(correcting&&heading<-.1)assert.ok(p.axisF.x>heading,'steer against a check from the next tick');
      high=Math.max(high,p.pos.y);
      if(e.state==='lock'&&lock<0){
        lock=i+1;
        line=e.mind.target.clone();
        launch=e.mind.origin.clone();
        assert.ok(p.boardCombat&&e.signal.visible);
      }
      if(e.state==='cut'&&cut<0){
        cut=i+1;
        assert.ok(pos.distanceTo(launch)<1e-6);
      }
      if(e.mind.locked){
        assert.ok(e.mind.origin.equals(launch)&&e.mind.target.equals(line),route+' moved the stripe');
        assert.equal(e.signal.visible,!e.mind.spent);
      }
      if(e.mind.spent&&!firstHit){
        firstHit=p.speed;
        assert.ok(p.boardCombat&&p.axisF.x<-.25&&!e.signal.visible&&e.attackBox.isEmpty());
        assert.ok(e.mind.recoil>0,'the pad yields on contact');
      }
      if(!e.alive||e.state==='rest'||route==='walk'&&p.pos.z<-1188)break;
    }
    if(route==='walk'){
      resetCheck();
      assert.ok(!p.boardCombat&&p.pos.z<-1188);
      continue;
    }
    assert.ok(lock>0);
    assert.equal(cut-lock,30,route+' lock length');
    const shove=['mount','cruise','charge','recover'].includes(route);
    assert.equal(e.mind.spent,shove,route);
    assert.equal(p.bumps-bumps,shove?1:0,route);
    assert.equal(e.alive,route!=='stomp'&&route!=='spin',route);
    if(shove){
      assert.ok(p.boardCombat&&p.grounded&&(route==='recover'?p.pos.x>-.5:p.pos.x<-.5&&p.pos.x>-3),route+' controllable shove');
      assert.equal(e.mind.recoil,0,'the shoulder settles after a single impact');
      assert.ok(firstHit>=(route==='cruise'?11.9:22.9));
      offsets[route]=p.pos.x.toFixed(2);
    }
    if(route==='brake')assert.ok(!p.speed&&p.pos.z>launch.z);
    if(route==='brakeKey'){
      // L2/I eases in. The skater can pass the start of the diagonal
      // while braking and still stop before it crosses the centre line.
      const cross=launch.z+(line.z-launch.z)*launch.x/(launch.x-line.x);
      const margin=p.pos.z-cross;
      assert.ok(p.boardCombat&&Math.abs(p.speed)<.05&&margin>1,'I brake '+JSON.stringify({margin,speed:p.speed,board:p.boardCombat}));
      console.log('PASS dedicated brake with forward held, stopped '+margin.toFixed(2)+' m short of the crossing.');
    }
    if(route==='steer')assert.ok(p.pos.x<-1&&p.grounded&&p.boardCombat);
    if(route==='ollie')assert.ok(high>1.5&&p.grounded&&p.boardCombat);
    if(route==='stomp')assert.ok(e.state==='stomped'&&p.vVel>0);
  }

  const player=level.playerPos;
  function place(axis='x',direction=-1,lateral=-2.6,speed=12){
    e.axis=axis;e.attackSign=direction;
    e.x0=home[axis]-3.6;e.x1=home[axis]+3.6;
    const f=enemyFacing(e);
    player.copy(home)[axis]+=lateral;
    player[f.forward]-=f.sign*32;
    level.reset(true);
    level.enemyTargetLive=level.enemyTargetBoard=true;
    level.enemyBoardVelocity.setScalar(0)[f.forward]=f.sign*speed;
    resetCheck();
    return f;
  }
  function move(){
    from.copy(pos);
    const yaw=e.group.rotation.y;
    player.addScaledVector(level.enemyBoardVelocity,dt);
    level.updateEnemies(dt);
    const angle=e.group.rotation.y-yaw;
    turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle))));
    peak=Math.max(peak,Math.hypot(from.x-pos.x,from.z-pos.z)/dt);
    assert.ok(pos[e.axis]>=e.x0-1e-6&&pos[e.axis]<=e.x1+1e-6);
    assert.ok(e.spinKill&&e.stompKill&&!e.touchHurt&&!e.meleeKill&&!e.slamKill);
    assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),e.mind.sweeping);
  }
  function until(state){
    for(let i=0;e.state!==state&&i<650;i++)move();
    assert.equal(e.state,state);
  }
  for(const axis of ['x','z'])for(const direction of [-1,1])for(const lateral of [-2.6,0,2.6]){
    for(const speed of [6,12,23,30]){
      const f=place(axis,direction,lateral,speed);
      let touches=0;
      for(let i=0;i<550&&e.state!=='rest';i++){
        body.setFromCenterAndSize(pt.copy(player).setY(.8),from.set(.8,1.48,.8));
        if(enemyAttackHits(e,body,2,pt,level)){
          touches++;
          assert.ok(e.state==='cut'&&e.mind.sweeping&&e.attackBox.containsPoint(pt));
          const guard=e.mind.blades>0?j.LeftGuard:j.RightGuard;
          assert.ok(pt.distanceTo(guard.getWorldPosition(from))<1e-6,'only the leading pad');
          assert.equal(e.dir,Math.sign(lateral)||f.sideSign);
          assert.ok(!enemyAttackHits(e,body,2,pt,{projectilePathBlocked:()=>true}));
          assert.ok(!enemyAttackHits(e,body,2,pt,{projectilePathBlocked:()=>false,enemyGrindRail:{}}));
          body.setFromCenterAndSize(e.attackBox.max,from.setScalar(.01));
          assert.ok(!enemyAttackHits(e,body),'clear a corner of the enclosing cube');
        }
        move();
        if(speed===12&&direction===-1&&axis==='x'&&e.state!=='idle'){
          e.group.updateMatrixWorld(true);
          const box=new T.Box3().setFromObject(mesh,true);
          lid=Math.max(lid,Math.abs(box.max.y-e.box.max.y));
          assert.ok(box.min.y>=-1e-5,'below deck');
          for(const foot of feet){
            j.Deck.worldToLocal(foot.bone.getWorldPosition(pt));
            slip=Math.max(slip,pt.distanceTo(foot.at));
          }
        }
      }
      assert.ok(touches>0,[axis,direction,lateral,speed].join('/'));
      assert.equal(e.state,'rest');
      passes++;
    }
  }
  // Both approaches cross the post diagonally. Only the rider who keeps
  // the same heading should be checked. After the tell, carve farther
  // away at a radian per second, keeping the board's speed unchanged.
  for(const axis of ['x','z'])for(const sign of [-1,1])for(const speed of [12,23])for(const evade of [false,true]){
    const f=place(axis,sign,-sign*3,speed);
    const drift=sign*speed*.1;
    level.enemyBoardVelocity[axis]=drift;
    until('lock');
    const launch=e.mind.origin.clone(),end=e.mind.target.clone();
    let hit=false;
    for(let i=0;i<140&&e.state!=='rest';i++){
      if(evade&&i>7){
        const angle=Math.min(.52,(i-7)*dt);
        level.enemyBoardVelocity[axis]=drift*Math.cos(angle)+sign*speed*Math.sin(angle);
        level.enemyBoardVelocity[f.forward]=sign*speed*Math.cos(angle)-drift*Math.sin(angle);
      }
      move();
      assert.ok(e.mind.origin.equals(launch)&&e.mind.target.equals(end),'late turn moved the cut');
      body.setFromCenterAndSize(pt.copy(player).setY(.8),from.set(.8,1.48,.8));
      hit||=enemyAttackHits(e,body,2,pt,level);
    }
    assert.equal(hit,!evade,JSON.stringify({axis,sign,speed,evade}));
  }
  assert.ok(peak<e.speed+1e-5&&slip<1e-5&&lid<1e-5&&turn<Math.PI/4,JSON.stringify({peak,slip,lid,turn}));

  // Do not activate on a stationary, receding, screened or higher rider.
  const wall=new T.Box3(new T.Vector3(-4,0,-1179.3),new T.Vector3(4,2,-1179.2));
  for(const reason of ['park','retreat','high','dead','wall','behind','outside','grind']){
    place();
    player.z=-1178;
    if(reason==='wall')level.walls.push(wall);
    if(reason==='high')player.y=4;
    if(reason==='dead')level.enemyTargetLive=false;
    if(reason==='behind')player.z=-1182;
    if(reason==='outside')player.x=-2.4;
    if(reason==='grind')level.enemyGrindRail={};
    if(reason==='park')level.enemyBoardVelocity.z=0;
    if(reason==='retreat')level.enemyBoardVelocity.z=12;
    // Keep the wall between the rider and skater.
    for(let i=0;i<(reason==='wall'?4:25);i++)move();
    resetCheck();
    if(reason==='wall')level.walls.pop();
    level.enemyGrindRail=null;
  }
  // A high rider can be grounded on a different deck. Without an
  // intervening ramp this should never count as a downhill approach.
  place('x',-1,-2.6,TUNING.downhillMax);
  level.enemyTargetGrounded=true;
  player.y=4;
  for(let i=0;i<60;i++)move();
  resetCheck();
  const floor=level.nearbyFloorY;
  // The diagonally opposite corner shares the cut's bounding rectangle,
  // but a skater on the stripe never touches this crate.
  place();until('lock');
  const corner=e.mind.target.clone().setX(e.mind.origin.x).setY(.5);
  place();
  level.crates.push({alive:true,box:new T.Box3().setFromCenterAndSize(corner,new T.Vector3(.6,1,.6))});
  until('cut');
  level.crates.pop();
  // A bank just beyond the rider should shorten only the follow-through.
  const full=e.mind.target.x;
  place();
  level.nearbyFloorY=x=>x<full+.1?null:0;
  until('lock');
  assert.ok(e.mind.target.x>full&&e.mind.target.x<player.x);
  until('cut');
  level.nearbyFloorY=floor;
  for(const obstacle of ['wall','crate','edge']){
    place();until('lock');
    // Intersect only the outside wheel during the run out to the stripe.
    const post=wall.clone().translate(new T.Vector3(0,0,-7));
    if(obstacle==='wall')level.walls.push(post);
    if(obstacle==='crate')level.crates.push({alive:true,box:post});
    if(obstacle==='edge')level.nearbyFloorY=(x,z)=>z<=post.max.z&&x>2.55?null:0;
    until('rest');
    assert.ok(pos.z>post.max.z+.36,obstacle);
    assert.ok(!e.signal.visible&&!e.mind.sweeping);
    if(obstacle==='wall')level.walls.pop();
    if(obstacle==='crate')level.crates.pop();
    level.nearbyFloorY=floor;
  }
  place('x',-1,2.6);until('lock');
  for(let i=0;i<25;i++)move();
  const loaded=j.Spine.quaternion.clone();
  level.enemyGrindRail={};
  move();
  assert.ok(!e.signal.visible&&!e.mind.sweeping&&loaded.angleTo(j.Spine.quaternion)<.4,'unwind an interrupted check');
  level.enemyGrindRail=null;
  for(const grind of [true,false]){
    place();until('cut');
    const mark=e.mind.target.clone();
    if(grind)level.enemyGrindRail={};
    else level.enemyTargetBoard=false;
    move();
    level.enemyTargetBoard=true;
    level.enemyGrindRail=null;
    for(let i=0;i<120;i++){
      move();
      assert.ok(!e.mind.sweeping&&!e.signal.visible,'remount or rail exit cannot rearm');
    }
    assert.ok(Math.abs(pos.x-mark.x)<1e-6&&pos.z<mark.z);
    assert.equal(e.state,'rest');
  }
  level.nearbyFloorY=(x,z)=>.08*(home.z-z)+.05*(x-home.x);
  const normal=new T.Vector3(-.05,1,.08).normalize(),rotation=new T.Quaternion();
  place();until('cut');
  const stripe=e.signal.mesh;
  for(let i=0;i<stripe.geometry.drawRange.count;i++){
    pt.fromBufferAttribute(stripe.geometry.attributes.position,i).add(stripe.position);
    const lift=pt.y-level.nearbyFloorY(pt.x,pt.z);
    assert.ok(lift>0&&lift<.08,'both sides of the stripe stay above the bank');
  }
  for(let i=0;i<20;i++){
    move();
    assert.ok(Math.abs(pos.y-level.nearbyFloorY(pos.x,pos.z))<1e-6);
    j.Deck.getWorldQuaternion(rotation);
    assert.ok(pt.set(0,1,0).applyQuaternion(rotation).dot(normal)>1-1e-6,'both trucks follow the bank');
    for(const foot of feet){
      j.Deck.worldToLocal(foot.bone.getWorldPosition(pt));
      assert.ok(pt.distanceTo(foot.at)<1e-5,'planted while turning downhill');
    }
  }
  level.nearbyFloorY=floor;
  place();

  // Approach already charged so the board uses its high-speed brake.
  // A real descent separates the riders by more than one storey at
  // launch. Both brakes must still work a quarter second into the tell.
  function fastPass(course,speed,route,grade=0){
    const [actor]=course.enemies;
    const heading=new T.Vector3(0,0,-1),position=actor.homePosition.clone().add(new T.Vector3(-2.6,36*grade+.03,36));
    p.respawn(course,true,false,{position,heading});
    p.startMounted(false);p.speed=speed;p.invulnTimer=0;p.grounded=true;
    const bumps=p.bumps,lives=p.lives;
    let lock=-1;
    for(let i=0;i<240;i++){
      const react=lock>=0&&(i-lock)*dt>=.25;
      const input=makeInput({moveY:react&&route==='pull'?-1:1,brakeHeld:react&&route==='brake',
        jumpPressed:i===0,jumpHeld:true});
      p.step(dt,input,course);
      course.update(dt);
      if(actor.state==='lock'&&lock<0){
        lock=i+1;
        assert.ok(actor.signal.visible&&p.boardCombat);
      }
      if(actor.mind.spent||actor.state==='rest')break;
    }
    assert.ok(lock>0&&p.boardCombat&&!p.isBailing&&p.lives===lives,route);
    assert.equal(actor.mind.spent,route==='straight',route);
    assert.equal(p.bumps-bumps,route==='straight'?1:0);
  }
  const rampEntry=structuredClone(levelEntry);
  const length=rampEntry.data.components[0].s[2],rise=.12*length;
  rampEntry.data.components[0]={t:'ramp',p:[0,-rise/2,home.z],len:length,rise,w:80,yaw:180};
  const scene=new T.Scene(),ramp=new Level(scene,rampEntry);
  scene.updateMatrixWorld(true);
  try{
    for(const route of ['straight','pull','brake']){
      fastPass(level,TUNING.maxSpeed,route);
      fastPass(ramp,TUNING.downhillMax,route,rise/length);
    }
  }finally{ramp.dispose();}
  console.log('PASS shoulder check',offsets,passes,'straight passes, diagonal reads, fast brakes,',triangles,'triangles, deck slip',slip,'lid error',lid);
},{levelEntry,vitePlugins});
