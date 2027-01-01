// node tools/enemies/check-roadblock.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'roadblock-test',name:'Board blocker',data:{
  v:1,name:'Board blocker',spawn:[0,.1,22],killY:-12,components:[
    {t:'platform',p:[0,-.5,-30],s:[190,1,190]},
    ...[[0,0,0],[0,0,-60],[-48,0,-60],[48,0,-60]].map((p,i)=>({t:'enemy',foe:'roadblock',p,yaw:i*90})),
    {t:'gate',p:[0,0,-100]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,scene,Level,level,player:p,step,server,CONST,TUNING})=>{
  const {enemyFacing}=await server.ssrLoadModule('/src/enemies/direction.ts');
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const [actor]=level.enemies,dt=CONST.fixedStep,q=level.playerPos;
  const mesh=actor.group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<30000);
  function reset(){
    level.reset(true);
    level.time=0;
    level.enemyTargetLive=level.enemyTargetBoard=true;
    assert.ok(actor.group.position.equals(actor.homePosition)&&actor.state==='idle');
    assert.ok(actor.alive&&!actor.touchHurt&&!actor.mind.locked&&!actor.signal.visible);
    assert.ok(!actor.attackBox||actor.attackBox.isEmpty());
  }
  function approach(e,depth,speed,lane=0,drift=0){
    const {side,forward,sign}=enemyFacing(e);
    q.copy(e.homePosition);
    q[side]+=lane;
    q[forward]+=sign*depth;
    level.enemyBoardVelocity.setScalar(0)[forward]=-sign*speed;
    level.enemyBoardVelocity[side]=drift;
  }
  function tick(n=1){
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
    }
  }
  const box=new T.Box3(),size=new T.Vector3(.8,.8,.8),centre=new T.Vector3();
  function hit(e,y=0){
    centre.copy(q).setY(y+.46);
    box.setFromCenterAndSize(centre,size);
    return enemyAttackHits(e,box,0,undefined,level);
  }

  // Same lead, fixed warning and wheel contact in all four orientations.
  for(const e of level.enemies)for(const speed of [5,12,23,32,TUNING.perfectGrindSpeed]){
    reset();
    const {side,forward,sign}=enemyFacing(e);
    let lock,first,braked=false;
    for(let i=0;i*speed*dt<39;i++){
      const depth=38-i*speed*dt;
      approach(e,depth,speed);
      tick();
      assert.ok(!e.touchHurt&&e.stompKill&&e.spinKill&&e.meleeKill&&e.slamKill);
      assert.equal(e.mind.locked,e.signal.visible);
      assert.equal(Boolean(e.attackBox&&!e.attackBox.isEmpty()),e.state==='block');
      if(e.state==='lock')lock??=i;
      if(e.state==='block'){
        first??=i;
        assert.equal(first-lock,33);
        assert.ok(Math.abs(e.attackBox.max[side]-e.attackBox.min[side]-3.52)<1e-5);
        assert.ok(Math.abs(e.attackBox.getCenter(centre)[forward]-e.homePosition[forward]-.39*sign)<1e-5);
      }
      braked||=hit(e);
      assert.ok(!hit(e,.51),'only the low bumper can brake a board');
    }
    assert.ok(braked&&first>lock&&e.state==='recover');
  }
  for(const e of level.enemies){
    reset();
    const {sideSign}=enemyFacing(e);
    approach(e,24,12,sideSign*.6);tick();
    const gaze=e.visual.joints.Eye.position.x;
    assert.ok(gaze>0&&gaze<.06,'short eye turn across the yaw seam');
  }
  for(const direction of [-1,1]){
    reset();
    let i=0;
    while(!actor.mind.locked&&i<100){
      approach(actor,20-.2*i,12,direction*(i*.03-1.04),direction*1.8);
      tick();i++;
    }
    const start=actor.mind.origin.clone(),end=actor.mind.target.clone();
    assert.ok((actor.group.position.x-q.x)*direction>.75,'bar leads a lane change');
    const span=[];
    for(let n=0;n<=34;n++){
      approach(actor,8,12,-direction*3);
      tick();
      assert.ok(actor.mind.origin.equals(start)&&actor.mind.target.equals(end),'feint moved the mark');
      actor.group.updateMatrixWorld(true);
      box.setFromObject(mesh,true);
      span.push(box.max.x-box.min.x);
      assert.ok(Math.abs(box.min.y)<1e-5&&Math.abs(box.max.y-actor.box.max.y)<1e-5);
    }
    assert.ok(span[0]<1.2&&span[24]>span[0]&&span[31]>span[24]);
    assert.ok(Math.abs(box.min.x-start.x)<1e-5&&Math.abs(box.max.x-end.x)<1e-5);
    approach(actor,.7,12,actor.group.position.x);
    assert.ok(hit(actor));
    assert.ok(!hit(actor,-.3),'a rider below the deck cannot be braked by the torso');
    level.enemyTargetBoard=false;
    assert.ok(!hit(actor),'dismount stops contact on that frame');
    tick();
    assert.ok(!actor.signal.visible&&actor.attackBox.isEmpty()&&actor.state==='recover');
    tick(60);
    assert.ok(actor.group.position.equals(actor.homePosition));
  }

  // Ignore an obstructed or receding board. A thin wall, a live crate and
  // an unsupported kerb each limit the corresponding end of the bar.
  reset();
  const screen=new T.Box3(new T.Vector3(-1,0,2),new T.Vector3(1,2,2.1));
  approach(actor,-6,12);tick(8);
  approach(actor,6,-12);tick(8);
  assert.equal(actor.state,'idle');
  level.walls.push(screen);
  approach(actor,6,12);tick(8);
  assert.equal(actor.state,'idle');
  level.walls.pop();
  const wall=new T.Box3(new T.Vector3(.95,0,.25),new T.Vector3(.96,1,.47));
  const floor=level.nearbyFloorY;
  for(const kind of ['wall','crate','ledge']){
    reset();
    if(kind==='wall')level.walls.push(wall);
    if(kind==='crate')level.crates.push({alive:true,box:wall});
    if(kind==='ledge')level.nearbyFloorY=(x,z,y)=>x>.95?null:floor.call(level,x,z,y);
    approach(actor,16,12,2);tick(25);
    assert.ok(actor.group.position.x+.56<.95,'carriage left its deck');
    approach(actor,6,12);tick();
    assert.equal(actor.state,'lock');
    const stop=actor.mind.target.clone();
    assert.ok(stop.x<=.95);
    if(kind==='wall')level.walls.pop();
    if(kind==='crate')level.crates.pop();
    level.nearbyFloorY=floor;
    tick(33);
    assert.equal(actor.attackBox.max.x,stop.x);
    const intrusion=stop.x-.05;
    assert.ok(intrusion>actor.box.max.x,'new cover should touch only the extended bar');
    level.walls.push(wall.clone().translate(new T.Vector3(intrusion-wall.min.x,0,0)));
    tick();
    level.walls.pop();
    assert.ok(actor.attackBox.isEmpty()&&!actor.signal.visible);
    actor.group.updateMatrixWorld(true);
    assert.ok(box.setFromObject(mesh,true).max.x<intrusion,'bar through new cover');
  }
  reset();
  approach(actor,6,12);
  tick(12);
  level.nearbyFloorY=(x,z,y)=>x>1.25?null:floor.call(level,x,z,y);
  tick(22);
  level.nearbyFloorY=floor;
  assert.ok(actor.state==='recover'&&actor.attackBox.isEmpty(),'lost support during warning');

  for(const hole of [x=>Math.abs(x)<.25,x=>x>.8&&x<1.1,x=>x>1.4]){
    reset();
    approach(actor,8,12);tick(34);
    assert.equal(actor.state,'block');
    level.nearbyFloorY=(x,z,y)=>hole(x)?null:floor.call(level,x,z,y);
    tick();
    level.nearbyFloorY=floor;
    assert.ok(!actor.signal.visible&&actor.attackBox.isEmpty(),'live bar above missing ground');
    tick();
    assert.equal(actor.state,'recover','restoring support cannot rearm the bar');
  }
  reset();
  approach(actor,17,23);
  q.y=3.5;
  level.enemyTargetGrounded=true;
  tick(8);
  assert.equal(actor.state,'idle','rider on a separate raised deck');
  reset();
  const top=Math.min(TUNING.cruiseSpeed,TUNING.maxSpeed),d=top*1.18;
  approach(actor,d+top*dt,top-TUNING.chargeDecay*dt*.5);tick();
  approach(actor,d,top+1e-9);tick();
  assert.equal(actor.state,'track','partial last tick to cruise mistaken for a sustained charge');

  // Cancelling a loaded spring must begin at its last visible pose, even
  // on the frame the striped sections reach full extension.
  const joints=actor.visual.joints;
  for(const frames of [16,29,34]){
    reset();
    approach(actor,8,12);tick(frames);
    const base=joints.Spring.scale.y,eye=joints.Eye.scale.y,length=joints.RightCap.position.x;
    assert.ok(base<1);
    level.enemyTargetBoard=false;tick();
    assert.equal(actor.state,'recover');
    assert.ok(Math.abs(joints.Spring.scale.y-base)<1e-5&&Math.abs(joints.Eye.scale.y-eye)<1e-5);
    assert.ok(Math.abs(joints.RightCap.position.x-length)<1e-5);
    tick(24);
    assert.equal(actor.mind.warning,0);
    assert.ok(!actor.signal.visible&&(!actor.attackBox||actor.attackBox.isEmpty()));
  }

  // A descending road runs diagonally across the authored bar. Sight reads
  // the lane direction, but the bar and both caps stay on their own axis.
  // Compare the skinned tyres and every stripe vertex to the actual grade.
  for(const yaw of [0,90,180,270]){
    const angle=(yaw+33)*Math.PI/180,x=Math.sin(angle),z=Math.cos(angle),grade=.22;
    const line=d=>[x*d,grade*d,z*d];
    const above=v=>v.y-grade*(v.x*x+v.z*z);
    const bank=new Level(scene,{id:'bank-test',name:'Bank',data:{
      v:1,name:'Bank',spawn:line(23),killY:-12,components:[
        {t:'ramp',p:[0,-40*grade,0],w:32,len:80,rise:80*grade,yaw:yaw+213},
        ...[30,0,-30].map(d=>({t:'camnode',p:line(d),radius:0})),
        {t:'enemy',p:[0,0,0],foe:'roadblock',yaw},
        {t:'gate',p:line(-30),yaw},
      ]}});
    try{
      scene.updateMatrixWorld(true);
      const [e]=bank.enemies,{side,sideSign,forward,sign}=enemyFacing(e),skin=e.group.getObjectByName('Proxy');
      const indices=skin.geometry.attributes.skinIndex,at=new T.Vector3();
      const tyres=['LeftWheel','RightWheel'].map(name=>{
        const bone=skin.skeleton.bones.indexOf(e.visual.joints[name]);
        return Array.from({length:indices.count},(_,i)=>i).filter(i=>indices.getX(i)===bone);
      });
      bank.enemyTargetLive=bank.enemyTargetBoard=bank.enemyTargetGrounded=true;
      // The side component points along the diagonal, but the rider is
      // moving away from the bar itself.
      bank.playerPos.fromArray(line(4));
      bank.enemyBoardVelocity.setScalar(0)[forward]=sign*2;
      bank.enemyBoardVelocity[side]=-sideSign*16;
      bank.updateEnemies(dt);
      assert.equal(e.state,'idle','tracked a receding board');
      bank.enemyBoardVelocity.set(-x,0,-z).multiplyScalar(TUNING.maxSpeed);
      let start,low,contact=false;
      for(let i=0;i*dt*TUNING.maxSpeed<32;i++){
        bank.playerPos.fromArray(line(31-i*dt*TUNING.maxSpeed));
        box.setFromCenterAndSize(centre.copy(bank.playerPos).setY(bank.playerPos.y+.46),size);
        contact||=enemyAttackHits(e,box,0,undefined,bank);
        bank.time+=dt;bank.updateEnemies(dt);
        e.group.updateMatrixWorld(true);
        for(const tyre of tyres){
          let bottom=Infinity;
          for(const index of tyre)bottom=Math.min(bottom,above(skin.getVertexPosition(index,at).applyMatrix4(skin.matrixWorld)));
          assert.ok(Math.abs(bottom)<.001,'tyre left the grade');
        }
        if(e.mind.locked&&!start){
          start=e.mind.origin.clone();
          assert.ok(Math.abs(bank.playerPos[side])>6,'waited for a diagonal to enter a cardinal strip');
          assert.ok(bank.playerPos.y>2.5&&e.signal.visible,'no warning from above the bank');
          const mark=e.signal.mesh,{drawRange,attributes}=mark.geometry;
          for(let n=0;n<drawRange.count;n++){
            const gap=above(at.fromBufferAttribute(attributes.position,n).add(mark.position));
            assert.ok(gap>0&&gap<.06,'stripe submerged or floating');
          }
        }
        if(e.state==='block'&&!low){
          assert.ok(e.mind.origin.equals(start),'sliding warning on a bank');
          low=e.mind.origin.y<e.mind.target.y?e.mind.origin:e.mind.target;
          box.setFromCenterAndSize(centre.copy(low).setY(low.y+.92),size);
          assert.ok(e.attackBox.intersectsBox(box));
          assert.ok(!enemyAttackHits(e,box,0,undefined,bank),'empty air above the low cap');
          box.translate(at.set(0,-.46,0));
          assert.ok(enemyAttackHits(e,box,0,undefined,bank),'low cap not live');
        }
      }
      assert.ok(start&&low&&contact,'missed the banked riding line');
    }finally{bank.dispose();}
  }

  // Actual controls from the same 22 m approach as the wharf. A direct
  // impact costs speed exactly once and leaves the player mounted.
  const runs={};
  for(const mode of ['direct','ollie','left','right','outsideL','outsideR','walk','spin']){
    reset();
    const x=mode==='outsideL'?-4.75:mode==='outsideR'?4.75:0;
    p.respawn(level,true,false,{position:new T.Vector3(x,.15,22),heading:new T.Vector3(0,0,-1)});
    for(let i=0;i<20;i++)step(makeInput());
    assert.ok(p.grounded&&!p.boardCombat);
    let brakes=0,lock=false,active=false,jumped=false,spun=false;
    const foot=mode==='walk'||mode==='spin',lives=p.lives,bumps=p.bumps;
    for(let i=0;i<240&&p.pos.z>-2;i++){
      const release=mode==='ollie'&&!jumped&&p.pos.z<6;
      const spin=mode==='spin'&&!spun&&p.pos.z<1.4;
      const carve=mode==='left'?-1:mode==='right'?1:0;
      const before=p.speed;
      step(makeInput({moveY:1,moveX:lock&&p.pos.z<9&&Math.abs(p.pos.x)<3.5?carve:0,
        jumpHeld:!foot&&i>=21&&!release&&!jumped,jumpPressed:!foot&&i===21,jumpReleased:release,
        spinPressed:spin,spinHeld:spin}));
      assert.ok(p.state!=='dead'&&!p.isBailing&&p.lives===lives,mode);
      if(before>9&&p.speed<before*.65){
        assert.ok(p.boardCombat&&p.grounded,mode);
        brakes++;
      }
      lock||=actor.mind.locked;
      active||=actor.state==='block';
      jumped||=release&&p.state==='air';
      spun||=spin;
    }
    assert.ok(p.pos.z<=-2,mode+' did not cross');
    assert.equal(brakes,mode==='direct'?1:0,mode);
    assert.equal(p.bumps-bumps,brakes,mode);
    assert.equal(lock,!foot,mode);
    assert.equal(active,!foot,mode);
    assert.equal(jumped,mode==='ollie',mode);
    assert.equal(actor.alive,mode!=='spin',mode);
    assert.equal(p.boardCombat,!foot,mode);
    runs[mode]=Math.round(p.speed*10)/10;
  }

  // Compare the response window for a mounted push, a charge and a steady
  // cruise. Replay late inputs relative to the lock on the direct pass.
  function ride(distance,speed,charge=Infinity,action='',when=Infinity){
    reset();
    p.respawn(level,true,false,{position:new T.Vector3(0,.05,distance),heading:new T.Vector3(0,0,-1)});
    for(let n=0;n<12;n++)step(makeInput());
    p.startMounted(false);
    p.speed=speed;
    const bumps=p.bumps,lives=p.lives;
    let lock,active,touch,air=false;
    for(let n=0;n<240&&p.pos.z>-2;n++){
      const age=lock===undefined?-1:n-lock;
      const release=action==='ollie'&&age===when;
      const spin=action==='spin'&&age===when;
      step(makeInput({moveY:1,moveX:action==='carve'&&age>=when&&age<when+24?-1:0,
        jumpPressed:n===charge,jumpHeld:n>=charge&&(action!=='ollie'||age<when),jumpReleased:release,
        spinPressed:spin,spinHeld:spin}));
      if(actor.state==='lock')lock??=n;
      if(actor.state==='block')active??=n;
      if(actor.mind.spent)touch??=n;
      air||=p.state==='air';
      assert.ok(p.boardCombat&&!p.isBailing&&p.lives===lives&&!p.invulnTimer,'mounted controller pass');
    }
    assert.ok(p.pos.z<=-2&&lock<active&&active-lock>=.55/dt-1e-5,'complete visible windup');
    assert.equal(p.bumps-bumps,action?0:1,action||'single wheel impact');
    assert.equal(actor.alive,action!=='spin','mounted spin reaches the centre');
    assert.equal(air,action==='ollie');
    assert.equal(touch!==undefined,!action,'one bar contact only on the direct pass');
    return touch===undefined?null:touch-lock;
  }
  const cruise=ride(22,TUNING.cruiseSpeed),restart=ride(10,0),charged=ride(22,0,21);
  assert.ok(Math.min(restart,charged)>=cruise-.12/dt,'lost reaction time while accelerating');
  ride(10,0,Infinity,'carve',Math.floor(restart*.6));
  ride(22,0,21,'ollie',charged-12);
  const fast=ride(36,TUNING.downhillMax);
  ride(36,TUNING.downhillMax,Infinity,'spin',fast-6);

  // The end of a spin can reach across a thin wall. Require an actual
  // opening between the two bodies, including on the approach to a rail.
  function onDeck(z){
    p.respawn(level,true,false,{position:new T.Vector3(0,.15,z),heading:new T.Vector3(0,0,-1)});
    p.pos.set(0,0,z);
    p.prevPos.copy(p.pos);
    p.state='ride';
    p.grounded=true;
    p.invulnTimer=0;
  }
  for(const covered of [true,false]){
    reset();
    onDeck(1.5);
    p.spinTimer=.2;
    if(covered)level.walls.push(new T.Box3(new T.Vector3(-1,0,.8),new T.Vector3(1,2,.85)));
    p.collide(level);
    if(covered)level.walls.pop();
    assert.equal(actor.alive,covered,'spin respects cover');
  }

  // In a side view the guides can be narrower than the folded bar or
  // trolley. The same invisible walls without containment remain solid.
  for(const containment of [true,false]){
    const side=new Level(scene,{id:'profile-test',name:'Side view',data:{
      v:1,name:'Side view',spawn:[-42,.1,0],killY:-12,components:[
        {t:'platform',p:[0,-.5,0],s:[96,1,6]},
        {t:'zone',p:[0,0,0],s:[96,1,8],sideOn:true,dir:'E'},
        ...[-1,1].map(sign=>({t:'wall',p:[0,0,.83*sign],s:[96,6,.6],invisible:true,containment})),
        {t:'enemy',p:[-20,0,0],foe:'roadblock',yaw:270,range:0,speed:0},
        {t:'rail',p:[20,.8,0],len:36,yaw:90},
        {t:'enemy',p:[20,.8,0],foe:'railRider'},
        {t:'gate',p:[44,0,0],yaw:90},
      ]}});
    try{
      scene.updateMatrixWorld(true);
      side.enemyTargetLive=side.enemyTargetBoard=true;
      side.enemyBoardVelocity.set(12,0,0);
      for(const e of side.enemies){
        const grind=e.kind==='railRider';
        side.enemyGrindRail=grind?side.rails.find(r=>r.closestDistance(e.homePosition)<.01):null;
        let hit=false;
        for(let i=0;i<80;i++){
          side.playerPos.copy(e.homePosition);
          side.playerPos.x+=12*dt*i-14;
          if(grind)side.playerPos.y+=CONST.railRideHeight;
          side.time+=dt;
          side.updateEnemies(dt);
          box.setFromCenterAndSize(centre.copy(side.playerPos).setY(side.playerPos.y+.46),size);
          hit||=enemyAttackHits(e,box,0,undefined,side);
        }
        assert.equal(hit,containment,e.kind+' respects profile guides and real walls');
      }
    }finally{side.dispose();}
  }
  function atBar(){
    reset();
    onDeck(.39);
    p.freeSkate=true;
    p.speed=12;
    p.spinTimer=0;
    level.enemyTargetLive=level.enemyTargetBoard=true;
    approach(actor,6,12);tick(34);
    assert.equal(actor.state,'block');
    approach(actor,.39,12);
  }

  // These state changes can happen after the enemy published its hitbox.
  for(const state of ['bail','grind','step off']){
    atBar();
    const before=p.bumps;
    if(state==='bail')p.bailDownT=.25;
    if(state==='grind')p.state='grind';
    if(state==='step off')p.freeSkate=false;
    p.collide(level);
    assert.ok(p.bumps===before&&!actor.mind.spent&&actor.alive,state+' respected on contact frame');
  }
  // The centre accepts a mounted spin. Reaching only the striped end stop
  // with the wheels cannot defeat the trolley through empty space.
  for(const cap of [false,true]){
    atBar();
    const reach=actor.mind.targetBox.max.x+CONST.playerHalf.x+CONST.spinReach;
    p.pos.x=reach+(cap?.04:-.04);
    p.prevPos.copy(p.pos);
    p.spinTimer=.2;
    const before=p.bumps;
    p.collide(level);
    assert.equal(actor.alive,cap);
    assert.equal(p.bumps-before,cap?1:0,'mounted spin versus the centre and end cap');
  }

  // Two coincident weapons have one consequence. Use the real collision
  // shapes in both authoring orders, then stay in them for a second tick.
  for(const kind of ['roadblock','sideswipe'])for(const first of [true,false]){
    atBar();
    const other={...actor,kind,dir:1,mind:{...actor.mind,sweeping:true},
      attackBox:actor.attackBox.clone(),signal:undefined};
    if(kind==='sideswipe'){
      other.state='cut';
      other.attackBox.setFromCenterAndSize(new T.Vector3(0,.94,.39),new T.Vector3(.4,.4,.4));
    }
    assert.ok(enemyAttackHits(other,box.setFromCenterAndSize(new T.Vector3(0,.46,.39),size),2,undefined,level));
    const before=p.bumps;
    if(first)level.enemies.unshift(other);else level.enemies.push(other);
    p.collide(level);p.collide(level);
    if(first)level.enemies.shift();else level.enemies.pop();
    assert.equal(p.bumps-before,1,'one impact across both weapons');
    assert.ok(actor.mind.spent&&other.mind.spent);
    assert.ok(Math.abs(p.speed-12*.36)<1e-6&&Math.abs(p.axisF.x)<1e-6,'wheel contact takes precedence');
  }
  // A check cannot suppress a hazard already touching the player.
  atBar();
  const before=p.bumps;
  level.killBoxes.push(new T.Box3(new T.Vector3(-.2,0,.29),new T.Vector3(.2,.3,.49)));
  p.collide(level);
  level.killBoxes.pop();
  assert.equal(p.bumps,before+1);
  assert.equal(p.state,'dead','same-frame hazard after braking');
  console.log('PASS board blocker',triangles,'triangles, four bearings, bank, cover, warning ticks',
    {cruise,restart,charged,fast},'exit speeds',runs);
},{levelEntry,vitePlugins});
