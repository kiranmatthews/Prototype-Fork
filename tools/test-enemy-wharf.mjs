// Optional end-to-end run of Enemy Lab with the normal input and animation path.
// No enemy is moved, muted, made invulnerable or killed by the harness.
import assert from 'node:assert/strict';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

const placeholder = {id:'start',name:'Start',data:{v:1,name:'Start',spawn:[0,.1,8],killY:-12,
  components:[{t:'platform',p:[0,-.5,0],s:[16,1,100]},{t:'gate',p:[0,0,-42]}]}};
await withSkateRuntime(async ({server,scene,Level,level:stock,player:p,CONST})=>{
  stock.dispose();
  const {findLevel}=await server.ssrLoadModule('/src/level.ts');
  const level=new Level(scene,findLevel('enemy-lab')), dt=CONST.fixedStep;
  const [spine]=level.grindosauri;
  const enemy=kind=>level.enemies.find(e=>e.kind===kind);
  const tick=(options={})=>{
    const input=makeInput(options);
    p.step(dt,input,level);
    level.update(dt);
    p.flushLevelCrateRewards(level);
    p.commitRenderStep(level);
    input.consumeEdges();
    assert.ok(Number.isFinite(p.pos.x+p.pos.y+p.pos.z),'finite player position');
  };
  const distance=()=>-p.pos.z;
  function spawn(d=0,x=0,warm=0){
    level.reset(true);
    level.time=0;
    p.respawn(level,true,false,d?{position:p.pos.clone().set(x,.15,-d),heading:p.pos.clone().set(0,0,-1)}:undefined);
    for(let i=0;i<20+Math.round(warm/dt);i++)tick();
    assert.ok(p.grounded&&p.state==='ride','supported start at '+d);
  }
  function act(jump,spin,other={}){
    tick({moveY:1,jumpHeld:jump>=0&&jump<2,jumpPressed:jump===0,jumpReleased:jump===2,
      spinHeld:spin>=0&&spin<3,spinPressed:spin===0,...other});
  }
  function spring(){
    // Both jumps used to kill the runner one tick after their feet passed
    // the moving back. Approach its front lip, then its receding side.
    for(const [x,takeoff] of [[0,41.9],[.18,42.9]]){
      spawn(36,x);
      const e=enemy('turtle');
      let j=-99;
      for(let k=0;k<130&&e.alive;k++){
        if(distance()>=takeoff&&j<0)j=k;
        act(k-j,-99);
        assert.notEqual(p.state,'dead','spring edge at '+takeoff);
      }
      assert.ok(j>=0&&e.shell&&p.vVel>0&&!p.airJumpUsed,'first landing converts and launches');
      assert.equal(p.pos.y,e.shell.box.max.y+.02);
      assert.equal(p.invulnTimer,0);
    }
    const target=level.crates.find(c=>Math.abs(c.mesh.position.z+54)<.1);
    const reward=level.pickups.find(a=>a.mesh.position.z===-48&&a.mesh.userData.baseY>10);
    const spring=enemy('turtle');
    const convert=()=>{
      spawn(46.45);
      for(let i=0;i<88;i++)tick(); // wait for it to cross the centre again
      tick({spinPressed:true,spinHeld:true});
      for(let i=0;i<45;i++)tick();
      assert.ok(spring.shell && target.alive && reward.alive,'a fresh pair of spring choices');
    };
    convert();
    tick({spinPressed:true,spinHeld:true});
    for(let i=0;i<12;i++)tick();
    assert.ok(!spring.shell && !target.alive,'a second aimed spin takes the wood');
    for(const held of [false,true]){
      convert();
      let bounces=0;
      for(let k=0;k<110;k++){
        const down=p.vVel<0;
        tick({jumpPressed:k===0,jumpHeld:k<6||held&&k>30,jumpReleased:k===6,moveY:distance()<47.55?1:0});
        if(down&&p.vVel>0)bounces++;
      }
      assert.ok(bounces>=2 && target.alive && spring.shell,'can stay on the same pad');
      assert.equal(!reward.alive,held,'only the boosted repeat bounce reaches the highest fruit');
    }
    console.log('PASS both running spring edges, ordinary and boosted fruit heights, aimed launch at practice crate.');
  }
  const {LAB_APPROACHES}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
  const {labRoleId}=await server.ssrLoadModule('/src/enemies/types.ts');
  const {wharfOpponent}=await server.ssrLoadModule('/src/enemies/labHud.ts');
  const {Recorder,Replayer,isReplayFile}=await server.ssrLoadModule('/src/replay.ts');
  function lessons(){
    const recorder=new Recorder(), playback=new Replayer(()=>{});
    recorder.start(level.id,true);
    const wrong=[];
    for(const a of LAB_APPROACHES){
      const enemyLabRole=labRoleId(a.kind);
      recorder.record(makeInput({enemyLabRole}));
      tick({enemyLabRole});
      assert.equal(level.currentSpawn.z,-a.distance,a.kind+' current spawn');
      for(let i=0;i<24;i++)tick();
      assert.ok(p.state==='ride'&&p.grounded,a.kind+' supported safe approach '+p.state);
      if(Math.abs(p.pos.x-a.x)>.05||Math.abs(p.pos.z+a.distance)>.05)wrong.push(a.kind+' offset '+p.pos.toArray());
      const card=wharfOpponent(level,p.pos.z,p.pos.x);
      if(card?.kind!==a.kind)wrong.push(a.kind+' at '+a.distance+' selected '+card?.kind);
    }
    assert.deepEqual(wrong,[]);
    const take=recorder.export();
    assert.ok(isReplayFile(take),'lab take');
    assert.ok(!isReplayFile({...take,level:'jungle-cup'}),'lab-only channels');
    playback.begin(take);
    try{
      for(const a of LAB_APPROACHES){
        const input=makeInput();
        assert.ok(playback.feed(input));
        assert.equal(input.enemyLabRole,labRoleId(a.kind));
        tick(input);
        assert.equal(level.currentSpawn.z,-a.distance,a.kind+' replay');
      }
    }finally{playback.end();}
    console.log('PASS '+LAB_APPROACHES.length+' supported approaches, correct cards, retry and recorded selection.');
  }
  function firingLines(){
    // Leave the player parked on the next approach, even when a cannon
    // ahead fires. No previous lesson is allowed to shoot into this one.
    const posts=['sentry','mortar','burst'];
    for(const [d,expected] of [[371.5,'sentry'],[394,null],[402,'mortar'],[426,null],[428,null],[596,'burst'],[617,null]]){
      spawn(d);
      level.playerPos.copy(p.pos);
      level.enemyTargetLive=true;
      const shots=new Set();
      for(let i=0;i<240;i++){
        level.updateEnemies(dt);
        level.updateProjectiles(dt);
        for(const pr of level.projectiles)if(posts.includes(pr.owner.kind)){
          assert.ok(-pr.owner.group.position.z>d,'previous '+pr.owner.kind+' fired at '+d);
          shots.add(pr.owner.kind);
        }
        for(const post of posts.map(enemy))if(-post.group.position.z<d){
          assert.ok(!post.mind.locked,'rear target lock at '+d);
        }
      }
      if(expected)assert.ok(shots.has(expected),expected+' still fires into its own lane');
    }
    console.log('PASS own-lane shots and four-second holds beyond the muzzle at all three posts.');
  }
  function bypass(start=0){
    spawn(start,start?4.75:0);
    let j=-99,s=-99;
    for(let k=0;k<(-level.finishGlow.min.z/8+4)/dt&&p.state!=='finished';k++){
      // The final reach patrol can intercept a straight sprint up the right.
      // Pass the burst on that side, then change lanes behind its muzzle.
      // Draw the pounce toward the rail, move inside its mark and change
      // sides after the dive and disc have committed.
      const d=distance(),goal=d<498?4.75:d<537?2.65:d<610?4.75:d<710?-4.75:
        d<840?4.85:d<850?.3:d<866?4.85:d<880?-.85:d<913?4.85:d<934?-4.8:d<945?.1:d<1064?-4.8:d<1083?0:d<1178?4.75:0;
      if(d>168.5&&d<172&&s<0)s=k;
      if([254,385,412,453,521.1,736,903.5,936,1031].some(a=>d>a-3.2&&d<a-2.6)&&k-j>50)j=k;
      act(k-j,k-s,{moveX:Math.max(-1,Math.min(1,(goal-p.pos.x)*.65))});
      if (p.state==='dead'){
        const close=level.enemies.filter(e=>Math.abs(e.group.position.z+d)<16);
        const threat=close.map(e=>[e.kind,e.state,e.group.position.toArray().map(n=>n.toFixed(2))]);
        assert.fail('bypass at '+p.pos.toArray().map(n=>n.toFixed(2))+' near '+JSON.stringify(threat));
      }
    }
    assert.equal(p.state,'finished');
    assert.ok(spine.alive,'finish with moving spine alive');
    assert.deepEqual(level.enemies.filter(e=>!e.alive).map(e=>[e.kind,e.group.position.z]),[],'finish with every foe alive');
    console.log('PASS '+(start?'last stations':'full wharf')+' with zero takedowns.');
  }
  function circuits(){
    spawn(1094.5);
    const e=enemy('orbit');
    let inside=false;
    for(let i=0;i<270&&distance()<1115;i++){
      act(-1,-1);
      const dx=p.pos.x-e.homePosition.x,dz=p.pos.z-e.homePosition.z;
      inside||=Math.hypot(dx,dz)<.6;
      assert.ok(p.state!=='dead','missed loop interval at '+p.pos.z+' near '+e.group.position.toArray());
    }
    assert.ok(inside&&e.alive&&distance()>=1115);
    console.log('PASS enter the moving circuit, cross its centre and exit unharmed.');
  }
  function chase(){
    for(const stop of [false,true]){
      spawn(1117);
      const e=enemy('pursuer');
      let warned=false,chased=false,followed=false,passed=false;
      for(let i=0;i<380&&distance()<1155&&p.state!=='dead';i++){
        tick({moveY:!stop||distance()<1131?1:0});
        if(e.state==='brace')warned||=e.signal.visible&&!e.touchHurt;
        if(e.state==='chase'){
          chased||=e.signal.visible&&e.touchHurt;
          if(p.pos.z<e.group.position.z-6)followed||=wharfOpponent(level,p.pos.z,p.pos.x)===e;
        }
        passed||=e.state==='brake'&&!e.touchHurt;
      }
      assert.ok(warned&&chased&&e.alive,'genuine warning and live pursuit');
      if(stop)assert.equal(p.state,'dead','stopping in the chase lane');
      else assert.ok(followed&&passed&&p.state!=='dead'&&distance()>=1155,'run through the marked lane');
    }
    console.log('PASS racing the chase, rear cue beyond the camera and stopping in its path.');
  }
  function armour(){
    spawn(1161.5);
    const e=enemy('heavy');
    let jump=-1,hit=-1,spin=-1,warned=false;
    for(let i=0;i<260&&e.alive&&p.state!=='dead';i++){
      if(jump<0&&distance()>=1170.9)jump=i;
      if(hit>=0&&e.spinKill&&spin<0&&p.pos.y<1.4)spin=i;
      const j=jump<0?-1:i-jump;
      tick({moveY:hit<0&&distance()<1174.1?1:0,jumpPressed:j===0,jumpHeld:j>=0&&j<2,
        jumpReleased:j===2,spinPressed:spin===i,spinHeld:spin>=0&&i-spin<=2});
      warned||=e.state==='hoist'&&e.signal.visible;
      if(e.state==='crack'&&hit<0){
        assert.ok(e.alive&&p.vVel>0&&!e.spinKill&&!e.signal.visible,'only the armour breaks');
        hit=i;
      }
    }
    assert.ok(warned&&hit>jump&&spin>hit&&!e.alive&&p.state!=='dead',
      'heavy combo '+JSON.stringify({warned,jump,hit,spin,state:e.state,player:p.state,position:p.pos.toArray()}));
    console.log('PASS take the plate with a running stomp, rebound and spin the exposed core.');
  }
  function grind(warm){
    spawn(473.4,0,warm);
    let j=-99,s=-99,held=false,rode=false;
    for(let k=0;k<16/dt&&distance()<541;k++){
      const d=distance();
      if(d>484.5&&j<0)j=k;
      const grind=d>485.15&&d<497&&spine.alive;
      act(k-j,k-s,{grindHeld:grind,grindPressed:grind&&!held});
      held=grind;
      rode||=p.state==='grind'&&p.grindRail===spine.rail;
      assert.notEqual(p.state,'dead','grind run '+warm+' s at '+d);
    }
    assert.ok(rode&&!spine.alive&&distance()>=541,'ride and roll '+warm+' s');
    console.log('PASS moving spine catch, exit, then pipe exit at '+warm+' s.');
  }
  function swim(mode){
    const fish=enemy('skimmer');
    spawn(544.5,mode==='evade'?-2.5:0,mode==='attack'?.3:0);
    let j=-99,s=-99,water=false,rush=false;
    for(let k=0;k<620&&distance()<588&&p.state!=='dead';k++){
      if(mode!=='contact'&&distance()>(mode==='attack'?566:564)&&j<0)j=k;
      if(mode==='attack'&&s<0&&k-j<46&&p.state==='air'&&Math.abs(fish.group.position.z-p.pos.z)<2.2)s=k;
      const jump=k-j;
      act(jump,k-s,{jumpHeld:jump<3,jumpReleased:jump===3});
      water||=p.swimming;
      rush||=fish.state==='rush';
    }
    assert.ok(water&&rush,'swimming player and live rush');
    if(mode==='contact'){
      assert.ok(p.state==='dead'&&fish.alive,'head-on swim into the rush');
    }
    else assert.ok(p.grounded&&distance()>=588&&fish.alive===(mode==='evade'),'swim '+mode);
    console.log('PASS swimming '+mode+'.');
  }
  try{
    scene.updateMatrixWorld(true);
    p.competitionMode=false;
    p.endlessDeaths=true;
    assert.equal(level.checkpoints.length,17);
    const only=process.argv.slice(2).map(k=>k==='late'?'bypass':k);
    for(const [name,test] of Object.entries({
      lessons,spring,firingLines,circuits,chase,armour,swim:()=>['contact','attack','evade'].forEach(swim),
      grind:()=>[0,1,2,3,4,5].forEach(grind),bypass:()=>bypass(process.argv.includes('late')?805:0),
    }))if(!only.length||only.includes(name))test();
  }finally{level.dispose();}
},{levelEntry:placeholder,animationScheme:'D'});
