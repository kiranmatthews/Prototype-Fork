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
await withSkateRuntime(async ({THREE:T,server,level,player:p,CONST,step})=>{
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
  let slip=0,lid=0,peak=0,passes=0;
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
    player.addScaledVector(level.enemyBoardVelocity,dt);
    level.updateEnemies(dt);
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
          assert.equal(e.dir,Math.sign(lateral)||f.sideSign);
          assert.ok(!enemyAttackHits(e,body,2,pt,{projectilePathBlocked:()=>true}));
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
  assert.ok(peak<e.speed+1e-5&&slip<1e-5&&lid<1e-5,JSON.stringify({peak,slip,lid}));

  // Do not activate on a stationary, receding, screened or higher rider.
  const wall=new T.Box3(new T.Vector3(-4,0,-1179.3),new T.Vector3(4,2,-1179.2));
  for(const reason of ['park','retreat','high','dead','wall','behind','outside']){
    place();
    player.z=-1178;
    if(reason==='wall')level.walls.push(wall);
    if(reason==='high')player.y=4;
    if(reason==='dead')level.enemyTargetLive=false;
    if(reason==='behind')player.z=-1182;
    if(reason==='outside')player.x=-2.4;
    if(reason==='park')level.enemyBoardVelocity.z=0;
    if(reason==='retreat')level.enemyBoardVelocity.z=12;
    // Keep the wall between the rider and skater.
    for(let i=0;i<(reason==='wall'?4:25);i++)move();
    resetCheck();
    if(reason==='wall')level.walls.pop();
  }
  const floor=level.nearbyFloorY;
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
  place();until('cut');
  const mark=e.mind.target.clone();
  level.enemyTargetBoard=false;move();level.enemyTargetBoard=true;
  for(let i=0;i<120;i++){
    move();
    assert.ok(!e.mind.sweeping&&!e.signal.visible,'remount cannot rearm');
  }
  assert.ok(Math.abs(pos.x-mark.x)<1e-6&&pos.z<mark.z);
  assert.equal(e.state,'rest');
  level.nearbyFloorY=(_x,z)=>.08*(home.z-z);
  place();until('cut');
  for(let i=0;i<20;i++){
    move();
    assert.ok(Math.abs(pos.y-.08*(home.z-pos.z))<1e-6);
    assert.ok(j.Deck.rotation.x<-.05);
  }
  level.nearbyFloorY=floor;
  place();
  console.log('PASS shoulder check',offsets,passes,'passes,',triangles,'triangles, deck slip',slip,'lid error',lid);
},{levelEntry,vitePlugins});
