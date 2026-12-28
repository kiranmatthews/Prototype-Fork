// Optional end-to-end run of Enemy Lab with the normal input and animation path.
// No enemy is moved, muted, made invulnerable or killed by the harness.
import assert from 'node:assert/strict';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

const placeholder = {id:'start',name:'Start',data:{v:1,name:'Start',spawn:[0,.1,8],killY:-12,
  components:[{t:'platform',p:[0,-.5,0],s:[16,1,100]},{t:'gate',p:[0,0,-42]}]}};
await withSkateRuntime(async ({server,scene,Level,level:stock,player:p,CONST,THREE:T})=>{
  stock.dispose();
  const {findLevel}=await server.ssrLoadModule('/src/level.ts');
  const level=new Level(scene,findLevel('enemy-lab')), dt=CONST.fixedStep;
  const [spine]=level.grindosauri;
  const variants={patrolGroup:'striker',sentry360:'sentry',laser360:'burst'};
  const inPack=e=>e.kind==='striker'&&-e.homePosition.z>=177&&-e.homePosition.z<=180.5;
  const matches=(e,kind)=>e?.kind===(variants[kind]??kind)&&
    (kind!=='patrolGroup'||inPack(e))&&!!e.omni===(kind==='sentry360'||kind==='laser360');
  const enemy=kind=>level.enemies.find(e=>matches(e,kind));
  const boardLesson=kind=>kind==='roadblock'||kind==='sideswipe'||kind==='railRider';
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
  const {labRoleId,ENEMY_KINDS}=await server.ssrLoadModule('/src/enemies/types.ts');
  const {wharfOpponent,wharfLesson,describeEncounter,closestShot}=await server.ssrLoadModule('/src/enemies/labHud.ts');
  const {Recorder,Replayer,isReplayFile}=await server.ssrLoadModule('/src/replay.ts');
  function lessons(){
    assert.deepEqual(LAB_APPROACHES.map(a=>a.kind).sort(),[...ENEMY_KINDS,...Object.keys(variants),'grindosaurus'].sort());
    const slots=LAB_APPROACHES.map(a=>labRoleId(a.kind));
    assert.equal(new Set(slots).size,slots.length);
    for(const id of [10,11,20,23,33,38,39])assert.ok(!slots.includes(id),'retired input '+id);
    const recorder=new Recorder(), playback=new Replayer(()=>{});
    recorder.start(level.id,true);
    const wrong=[];
    p.lives=0;p.fruit=37;
    for(const a of LAB_APPROACHES){
      const enemyLabRole=labRoleId(a.kind);
      recorder.record(makeInput({enemyLabRole}));
      tick({enemyLabRole});
      assert.equal(level.currentSpawn.z,-a.distance,a.kind+' current spawn');
      assert.deepEqual([p.lives,p.fruit],[0,37],a.kind+' keeps inventory on selection');
      for(let i=0;i<24;i++)tick();
      assert.ok(p.state==='ride'&&p.grounded,a.kind+' supported safe approach '+p.state);
      if(Math.abs(p.pos.x-a.x)>.05||Math.abs(p.pos.z+a.distance)>.05)wrong.push(a.kind+' offset '+p.pos.toArray());
      const card=wharfOpponent(level,p.pos.z,p.pos.x);
      if(card)assert.equal(wharfLesson(level,card),a.kind,'retry selector for '+a.kind);
      if(!matches(card,a.kind))wrong.push(a.kind+' at '+a.distance+' selected '+card?.kind);
      assert.equal(p.boardCombat,boardLesson(a.kind),a.kind+' starting stance');
      if(boardLesson(a.kind)){
        assert.ok(level.activeCheckpoint?.boards&&!level.activeCheckpoint.mesh.visible,'clear box behind the board');
        p.respawn(level,false);
        for(let i=0;i<24;i++)tick();
        assert.ok(p.boardCombat&&p.grounded&&Math.abs(distance()-a.distance)<.05,a.kind+' mounted retry');
        assert.ok(!level.activeCheckpoint.mesh.visible,'launch area stays clear');
      }
    }
    assert.deepEqual(wrong,[]);
    assert.ok(p.warpCheckpoint(level,-1));
    assert.ok(level.activeCheckpoint?.active&&!level.activeCheckpoint.mesh.visible,'cleared checkpoint on backward jump');
    assert.ok(p.warpCheckpoint(level,1));
    assert.ok(level.activeCheckpoint?.active&&!level.activeCheckpoint.mesh.visible,'cleared checkpoint on forward jump');
    assert.ok(level.activeCheckpoint.boards&&p.boardCombat,'forward warp restores the rail lesson');
    p.respawn(level,false);
    assert.ok(p.boardCombat,'retry after revisiting the same board checkpoint');
    assert.ok(p.warpCheckpoint(level,-1));
    p.respawn(level,false);
    assert.ok(!p.boardCombat,'returning to the on-foot station clears the board');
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
  function guidance(){
    // When two waves from the same group overlap, keep the next warning
    // that can reach the player and release shots that have already passed.
    const gun=enemy('disc'),back=enemy('sentry');
    const shot=(owner,z,v,mode)=>({owner,mode,mesh:{position:{x:0,z}},vel:{x:0,z:v}});
    const outbound=shot(gun,2,8),far=shot(gun,-5,8),near=shot(gun,-3,8);
    const world={enemies:[],projectiles:[outbound,far,near],grindosauri:[]};
    assert.equal(closestShot(world,gun,0,0),near);
    world.projectiles=[outbound];
    assert.equal(wharfOpponent(world,0),undefined);
    const incoming=shot(back,-2,8);
    world.projectiles.push(incoming);
    assert.equal(wharfOpponent(world,0),back);
    assert.equal(closestShot(world,gun,0,0),undefined);
    assert.equal(closestShot(world,back,0,0),incoming);
    for(const [kind,state,behind] of [['pulse','wave',3.9],['fuse','charge',3.1]]){
      const actor={...enemy(kind),asleep:false,state};
      const {x,z}=actor.group.position;
      const w={enemies:[actor],projectiles:[],grindosauri:[]};
      assert.equal(wharfOpponent(w,z-behind,x),actor);
      assert.equal(wharfOpponent(w,z-5.2,x),undefined);
    }
    const view=(k,state,overrides={})=>describeEncounter({...enemy(k),asleep:false,state,...overrides});
    assert.equal(view('guard','block').action,'Blocking');
    assert.equal(view('burst','fire').action,'Beam live');
    assert.equal(view('sentry360','track').name,'Direct fire · 360°');
    assert.equal(view('laser360','track').name,'Laser beam · 360°');
    assert.ok(view('bounder','vault').hot);
    assert.match(view('seeker','track',{spinKill:false}).hint,/6 m/);
    // Prioritise a patrol in the player's path over a distant warning,
    // then restore the warning once the player has cleared the patrol.
    const patrol={...enemy('grunt'),alive:true,asleep:false,touchHurt:true};
    const {x,z}=patrol.group.position;
    const center=patrol.group.position.clone();
    patrol.mind={...patrol.mind,contactBox:patrol.box.clone().setFromCenterAndSize(center,center.clone().set(1,1,1))};
    const distant={...gun,alive:true,asleep:false,state:'charge',group:{position:{x,z:z-3.5}},
      mind:{...gun.mind,warning:1},touchHurt:false};
    const opposing={enemies:[distant,patrol],grindosauri:[],projectiles:[]};
    assert.equal(wharfOpponent(opposing,z,x,distant),patrol);
    assert.equal(wharfOpponent(opposing,z-2,x,patrol),distant);
    const board=(k,state)=>describeEncounter({...enemy(k),asleep:false,state},undefined,true);
    for(const e of level.enemies){
      for(const state of new Set([e.state,'brace','strike','recover','live','chamber','high','compress','lock','block','cut','flank'])){
        const {moves,hint}=board(e.kind,state);
        assert.doesNotMatch(moves+' '+hint,/\b(slide|slam|duck|crouch)\b/i,e.kind+' on board in '+state);
      }
    }
    assert.equal(board('press','compress').moves,'Bounce · Pass');
    assert.equal(board('striker','strike').moves,'Swerve');
    assert.equal(board('roadblock','idle').moves,'Ollie · Carve');
    assert.equal(board('roadblock','block').moves,'Ollie · Carve');
    assert.equal(board('sideswipe','idle').moves,'Brake · Spin');
    assert.equal(board('sideswipe','lock').moves,'Brake · Spin');
    assert.equal(board('sweeper','high').moves,'Wait');
    assert.equal(board('slider','patrol').moves,'Jump · Pass');
    assert.equal(view('carrier','patrol',{cargo:undefined}).action,'Unshielded');
    const tnt=level.enemies.find(a=>a.kind==='carrier'&&a.cargo.tnt).cargo;
    assert.equal(view('carrier','patrol',{cargo:tnt}).action,'Carrying TNT');
    const alarm=view('carrier','chase',{cargo:{...tnt,fuse:2}});
    assert.equal(alarm.action,'Fuse lit');
    assert.equal(alarm.moves,'Run');
    for(const [property,verb] of [['metal','Ride'],['metalBounce','Bounce'],['bouncy','Bounce']])
      assert.ok(view('carrier','patrol',{cargo:{alive:true,held:true,[property]:true}}).moves.startsWith(verb));
    assert.equal(view('railRider','idle',{mind:{...enemy('railRider').mind,spent:true}}).action,'Perched');
    assert.equal(view('crossing','patrol').moves,'Jump · Wait');
    assert.equal(view('antiAir','perch').moves,'Run underneath');
    assert.ok(view('antiAir','cut').hot);
    assert.ok(!view('jet','live',{mind:{...enemy('jet').mind,locked:false}}).hot);
    assert.ok(view('jet','live',{mind:{...enemy('jet').mind,locked:true}}).hot);
    console.log('PASS live counters, area warnings behind the player and shot selection.');
  }
  function boardAdvice(){
    // Approach the plate along its outside lane. Hold the real mount
    // chord, then reset from the selector without releasing a stored move.
    spawn(665,3.75);
    const plate=enemy('press');
    const read=()=>describeEncounter(plate,undefined,p.boardCombat).moves;
    assert.equal(read(),'Slam');
    let mounted=0;
    for(let i=0;i<115&&distance()<682;i++){
      tick({moveY:1,jumpPressed:i===21,jumpHeld:i>=21});
      if(p.boardCombat){
        assert.equal(read(),'Bounce · Pass');
        mounted++;
      }
      assert.notEqual(p.state,'dead');
    }
    assert.ok(mounted>3,'mount before the plate');
    tick({enemyLabRole:labRoleId('press')});
    assert.ok(!p.boardCombat,'selector returns to foot');
    assert.equal(read(),'Slam');
    console.log('PASS a board approach shows the bounce, retry restores the on-foot attack.');
  }
  function resting(){
    const failures=[];
    for(const a of LAB_APPROACHES){
      tick({enemyLabRole:labRoleId(a.kind)});
      const lives=p.lives;
      for(let i=0;i<225;i++){
        tick();
        if(p.state==='dead'||p.lives!==lives||Math.hypot(a.x-p.pos.x,a.distance+p.pos.z)>.25){
          failures.push([a.kind,a.distance,i,p.state,enemy(a.kind)?.state]);
          break;
        }
      }
    }
    assert.deepEqual(failures,[],'unsafe practice stops');
    console.log('PASS parked for 3.75 s at every individual practice start.');
  }
  function firingLines(){
    // Observe all the posts together over a stationary four-second hold.
    // Only a full-circle post may aim back at a player who has passed it.
    const posts=['sentry','mortar','burst','sentry360','laser360'].map(enemy);
    for(const [d,expected,x=0] of [[371.5,null],[374,'sentry'],[374,null,-3.6],[394,null],[399,'mortar',3.6],
      [402,'mortar'],[426,null],[428,null],[591.5,null],[596,'burst'],[617,null],
      [723,'sentry360'],[745,'sentry360'],[985,'laser360'],[1006,'laser360']]){
      spawn(d,x);
      const post=expected&&enemy(expected);
      let fired=false,live=0,longest=0,aim;
      for(let i=0;i<240;i++){
        level.updateEnemies(dt);
        level.updateProjectiles(dt);
        for(const pr of level.projectiles)if(posts.includes(pr.owner)){
          assert.notEqual(pr.owner.kind,'burst','the beam cannot spawn an orb');
          assert.ok(pr.owner===post,'unexpected '+pr.owner.kind+' shot at '+d);
          fired=true;
        }
        for(const gun of posts){
          if(!gun.omni&&-gun.group.position.z<d)assert.ok(!gun.mind.locked,'rear target lock at '+d);
          if(gun.kind!=='burst')continue;
          if(gun.state!=='fire'){
            assert.ok(!gun.attackBox||gun.attackBox.isEmpty(),'beam hurt during a warning');
            if(gun===post){live=0;aim=undefined;}
            continue;
          }
          assert.ok(gun===post&&gun.mind.locked&&gun.signal.visible&&!gun.attackBox.isEmpty(),'unexpected beam at '+d);
          aim??=gun.mind.velocity.clone();
          assert.ok(gun.mind.velocity.equals(aim),'beam followed after lock');
          longest=Math.max(longest,++live);
          if(d> -gun.homePosition.z)assert.ok(wharfOpponent(level,p.pos.z,p.pos.x)===gun,'rear beam warning');
        }
      }
      if(post?.kind==='burst')assert.equal(longest,36,expected+' uninterrupted ticks at '+d);
      else assert.equal(fired,!!post,'gun line at '+d+' x='+x);
    }
    // Keep the same life. Linger until a rear shot releases, then stop
    // at the following checkpoint with that gun already awake.
    for(const [kind,d,next] of [['sentry360',745,753.5],['laser360',1006,1014]]){
      const post=enemy(kind);
      spawn(d-14);
      level.playerPos.set(post.group.position.x,0,-d);
      let release=-1;
      for(let i=0;i<540;i++){
        level.updateEnemies(dt);
        level.updateProjectiles(dt);
        if(release<0&&post.state==='fire'){
          level.playerPos.set(post.group.position.x,0,-next);
          release=i;
        }
        if(post.kind==='burst'&&post.state==='fire'){
          assert.ok(post.mind.target.z>=post.group.position.z-12.001);
        }
        for(const pr of level.projectiles)if(pr.owner===post)
          assert.ok(pr.mesh.position.z>=post.group.position.z-12.001);
        if(release>=0&&i-release>100)assert.ok(!post.mind.locked&&post.state!=='fire'&&!level.projectiles.some(pr=>pr.owner===post),
          [kind,i,release,post.state,post.stateT,post.mind.locked,level.playerPos.z]);
      }
      assert.ok(release>=0&&release<390&&!post.asleep,kind+' released a shot and stayed awake');
    }
    console.log('PASS cover, lob, continuous laser, full-circle fire and safe stops beyond both rear lines.');
  }
  function bypass(start=0){
    spawn(start,start?4.75:0);
    let j=-99;
    for(let k=0;k<(-level.finishGlow.min.z/8+4)/dt&&p.state!=='finished';k++){
      // Leave room for the breakable flank and the expanded pulse.
      // Pass the laser on the right, then change lanes behind its muzzle.
      // Draw the pounce toward the rail, move inside its mark and change
      // sides after the dive and disc have committed. Stay outside
      // the two crates shielding the approach to the guided ring.
      const d=distance(),goal=d>=144&&d<286?5.3:d<498?4.75:d<537?2.65:d<610?4.75:d<710?-4.75:
        d<840?4.85:d<850?.3:d<866?4.85:d<880?-.85:d<913?4.85:d<1064?-4.8:d<1083?0:d<1316?4.75:0;
      if([254,385,412,453,521.1,736,903.5,1031].some(a=>d>a-3.2&&d<a-2.6)&&k-j>50)j=k;
      act(k-j,-1,{moveX:Math.max(-1,Math.min(1,(goal-p.pos.x)*.65))});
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
  function teaching(){
    const results=[];
    const check=(name,ok,detail)=>{results.push([name,!!ok,detail]);};
    // Begin at the same stop as the picker. Use one ordinary input for
    // each first crossing and do not alter an actor or its phase in play.
    for(const [kind,move,at] of [
      ['stompOnly','jump',71.7],['guard','slide',90.75],['guard','jump',89.65],
      ['striker','slide',153.2],['slider','slide',197.6],
      ['shutters','jump',658.75],['press','jump',678.7],['bounder','run',823],
    ]){
      const e=enemy(kind),entry=LAB_APPROACHES.find(a=>a.kind===kind);
      spawn(entry.distance,entry.x);
      let first=-1,pressed=false,second=-1,overhead=false,protectedHand=false;
      const steps=[],end=-e.homePosition.z;
      for(let i=0;i<250&&p.state!=='dead'&&e.alive&&distance()<end+3;i++){
        if(first<0&&distance()>=at)first=i;
        if(e.state==='compress'&&second<0){second=i+9;pressed=true;}
        const j=first<0?-1:i-first,slide=move==='slide',jump=move==='jump';
        const grab=slide&&j===0||second===i;
        tick({moveY:kind==='press'&&(pressed||distance()>=682.35)?0:1,
          jumpHeld:jump&&j>=0&&j<2,jumpPressed:jump&&j===0,jumpReleased:jump&&j===2,
          grabHeld:slide&&j>=0&&j<18||grab,grabPressed:grab});
        if(Math.abs(distance()-end)<2&&(i%5===0||p.state==='dead'||!e.alive))
          steps.push([+distance().toFixed(2),+p.pos.y.toFixed(2),e.state,+e.group.position.x.toFixed(2),p.sliding]);
        if(Math.abs(distance()-end)<.5&&Math.abs(e.group.position.x)<.85&&e.state==='vault'&&e.group.position.y>2.3)overhead=true;
        if(e.state==='strike'&&p.sliding)protectedHand=true;
      }
      const ok=kind==='bounder'?overhead&&e.alive:!e.alive&&(kind!=='press'||pressed)&&(kind!=='striker'||protectedHand);
      check(kind,ok&&p.state!=='dead',[p.state,steps]);
    }
    const carrier=enemy('carrier');
    spawn(428);
    let first=-1,second=-1,wood=false,interrupted=false;
    for(let i=0;i<220&&p.state!=='dead'&&carrier.alive;i++){
      if(first<0&&distance()>=434.8)first=i;
      if(first>=0&&second<0&&i-first>=30&&carrier.spinKill&&carrier.group.position.distanceTo(p.pos)<2)second=i;
      act(-1,i-(second>=0?second:first>=0?first:-100));
      if(!carrier.cargo.alive&&carrier.alive)wood=true;
      interrupted||=wood&&carrier.state==='reel';
    }
    check('carrier',wood&&interrupted&&!carrier.alive&&p.state!=='dead',[p.state,first,second,wood,interrupted,distance(),carrier.state]);
    spawn(353,-3.652);
    let spin=-1;
    const line=level.enemies.filter(e=>e.kind==='grunt'&&e.homePosition.z< -360);
    const target=level.crates.find(c=>Math.abs(c.mesh.position.z+371)<.1&&c.mesh.position.x< -3);
    for(let i=0;i<180&&distance()<368&&p.state!=='dead';i++){
      if(spin<0&&distance()>361.4)spin=i;
      act(-1,spin>=0?i-spin:-1);
    }
    check('bowling',line.length===2&&line.every(e=>!e.alive)&&!target.alive&&p.state!=='dead',
      [p.state,line.map(e=>e.alive),target.alive,spin]);
    const failed=results.filter(r=>!r[1]);
    if(failed.length)console.error('Wharf counters',JSON.stringify(failed));
    assert.deepEqual(failed,[]);
    console.log('PASS running counters on first approach, vault clearance, two hits on cargo and one spin through two walkers into wood.');
  }
  function firingPasses(){
    const results=[];
    for(const [kind,move] of [
      ['burst','run'],['burst','swerve'],['laser360','run'],['laser360','swerve'],
      ['disc','run'],['disc','return'],['seeker','run'],['seeker','break'],
      ['cable','run'],['cable','slide'],
    ]){
      const a=LAB_APPROACHES.find(a=>a.kind===kind),e=enemy(kind),end=-e.homePosition.z;
      spawn(a.distance,a.x);
      let press=-1,incoming=false,parried=false,active=false,cross=false,body=-1;
      for(let i=0;i<250&&p.state!=='dead'&&e.alive&&distance()<end+2;i++){
        const remaining=end-distance(),shot=level.projectiles.find(pr=>pr.owner===e);
        if(shot&&shot.mode!=='return')incoming=true;
        if((move==='break'&&incoming&&!shot)||shot?.mode==='return')parried=true;
        if(press<0&&(
             move==='slide'&&remaining<=3.2||
             move==='swerve'&&e.mind.locked||
             (move==='return'||move==='break')&&shot&&shot.mesh.position.distanceTo(p.pos)<2.2))press=i;
        if(move==='break'&&parried&&body<0&&remaining<1.8)body=i;
        const t=press<0?-1:i-press,slide=move==='slide',spin=body<0?t:i-body;
        tick({moveY:1,moveX:move==='swerve'&&t>=0&&p.pos.x>-3?-1:0,
          spinPressed:(move==='return'||move==='break')&&spin===0,spinHeld:(move==='return'||move==='break')&&spin>=0&&spin<3,
          grabPressed:slide&&t===0,grabHeld:slide&&t>=0&&t<24});
        active||=e.state==='live'||e.state==='fire'&&e.kind==='burst'&&!e.attackBox.isEmpty();
        if(move==='slide'&&Math.abs(end-distance())<.18)cross=p.sliding&&e.state==='live';
      }
      const shotTest=['disc','seeker'].includes(kind);
      const ok=(shotTest?incoming:active)&&(move==='run'?p.state==='dead':
        p.state!=='dead'&&(move==='break'||move==='return'?parried&&!e.alive:move==='swerve'?distance()>=end+2:cross));
      if(!ok)results.push([kind,move,p.state,distance(),p.pos.x,p.pos.y,e.state,e.alive,incoming,parried,active,cross,press,body]);
    }
    if(results.length)console.log('Lane tests',JSON.stringify(results));
    assert.deepEqual(results,[]);
    console.log('PASS laser dodges, disc return, guided ring break and slide under the wire.');
  }
  function lastStation(){
    const results=[];
    for(const [kind,choice] of [
      ['crossing','run'],['crossing','jump'],['antiAir','run'],['antiAir','full'],['antiAir','spin'],
      ['jet','run'],['jet','jump'],['jet','flank'],
    ]){
      const a=LAB_APPROACHES.find(a=>a.kind===kind),e=enemy(kind),end=-e.homePosition.z;
      spawn(a.distance,a.x);
      let start=-1,press=-1,attack=false,over=false;
      const air=kind==='antiAir',charge=air?25:kind==='crossing'?1:2;
      for(let i=0;i<215&&p.state!=='dead'&&distance()<end+2;i++){
        if(start<0&&!e.asleep)start=i;
        const since=start<0?-1:i-start,remaining=end-distance();
        if(press<0&&choice!=='run'&&choice!=='flank'&&
          (air?remaining<=7.75:kind==='jet'?since===54:remaining<=2.9))press=i;
        const j=press<0?-1:i-press,spin=choice==='spin'?j-charge:-1;
        tick({moveY:1,moveX:choice==='flank'&&since>=18&&p.pos.x>=-4.2?-1:0,
          jumpPressed:j===0,jumpHeld:j>=0&&j<charge,jumpReleased:j===charge,
          spinPressed:spin===19,spinHeld:spin>=19&&spin<22});
        attack||=['lock','cut','live'].includes(e.state);
        over||=Math.abs(distance()-end)<.9&&p.pos.y>1.04;
      }
      const lost=choice==='full'||!air&&choice==='run';
      const ok=lost?p.state==='dead':p.state!=='dead'&&distance()>=end+2;
      const counter=air?(choice==='run'?!attack:attack&&e.alive===(choice!=='spin')):
        kind==='crossing'?e.alive&&(lost||over):attack;
      if(!ok||!counter)results.push([kind,choice,p.state,distance(),p.pos.x,p.pos.y,e.state,e.alive,attack,over,start,press]);
    }
    if(results.length)console.log('Height choices',JSON.stringify(results));
    assert.deepEqual(results,[]);
    console.log('PASS height choices from the picker, tap over the train, run under the cut, jump-spin, jump and flank the jet.');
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
  function select(kind){
    tick({enemyLabRole:labRoleId(kind)});
    for(let i=0;i<20;i++)tick();
    assert.ok(p.state==='ride'&&p.grounded&&p.boardCombat===boardLesson(kind),kind+' lesson start');
    return enemy(kind);
  }
  function patrol(){
    // Contact and a spin both rebound off a permanent shield. A second
    // hit should require making contact again after the first push ends.
    for(const spin of [false,true]){
      const guard=select('guard'),lives=p.lives,bumps=p.bumps;
      let strike=-1;
      for(let i=0;i<170&&p.bumps===bumps;i++){
        if(spin&&distance()>=91.45&&strike<0)strike=i;
        act(-1,strike<0?-1:i-strike);
        assert.ok(guard.state==='block'&&guard.alive&&!guard.spinKill);
      }
      const contact=distance();
      for(let i=0;i<12;i++)tick();
      assert.equal(p.bumps-bumps,1);
      assert.ok(distance()<contact&&p.state!=='dead'&&p.lives===lives&&guard.alive);
      if(spin)assert.ok(strike>=0&&guard.mind.blockedSpin,'guard caught the spin');
    }

    // Enter the trio's reach, stop, then hold the crouch. Each lead
    // must yield the next attack to a waiting flanker.
    select('patrolGroup');
    const pack=level.enemies.filter(inPack),turns=[];
    assert.equal(pack.length,3);
    let flank=false,ducked=0;
    for(let i=0;i<510&&turns.length<4;i++){
      const run=distance()<171;
      const duck=!run&&Math.abs(p.speed)<.5;
      tick({moveY:run?1:0,grabHeld:duck,grabPressed:duck&&!p.crawling});
      assert.ok(p.state!=='dead'&&pack.every(e=>e.alive),'patrol hit at '+distance());
      const active=pack.filter(e=>e.mind.locked);
      assert.ok(active.length<=1,'overlapping punches');
      const lead=active[0];
      if(!lead)continue;
      if(lead.state==='brace'&&lead.stateT===0)turns.push(pack.indexOf(lead));
      flank||=pack.some(e=>e.state==='flank');
      if(lead.mind.sweeping&&p.crawling&&p.pos.distanceTo(lead.group.position)<2.2)ducked++;
    }
    assert.ok(flank&&ducked>0&&new Set(turns).size===3,JSON.stringify({turns,flank,ducked,at:distance()}));
    console.log('PASS guard contact and spin rebounds, crouch through alternating group punches.');
  }
  const {CameraViewFraming,cameraViewAt}=await server.ssrLoadModule('/src/cameraViews.ts');
  function boardView(){
    // A straight approach used to hide the low bar behind the player
    // and the approaching carriage behind the balance meter. Check the
    // layout through the final 12 m, including a narrow portrait phone.
    const framing=new CameraViewFraming();
    for(const aspect of [16/9,390/844,.5]){
      const camera=new T.PerspectiveCamera(level.cameraRig.camFov,aspect,.1,200);
      for(const [kind,y,half] of [['roadblock',0,1.76],['railRider',.95,.5]]){
        const z=enemy(kind).homePosition.z;
        for(const distance of [4,6,8,12]){
          const rider=new T.Vector3(0,y,z+distance);
          const shot=cameraViewAt(level.cameraPresentationViews,rider.x,y,rider.z);
          assert.equal(shot?.weight,1,kind+' full approach view');
          assert.equal(cameraViewAt(level.cameraViews,rider.x,y,rider.z),null,'steering axes stay fixed');
          framing.apply(camera,shot,rider,true);
          camera.updateMatrixWorld();
          const project=(x,h,d)=>new T.Vector3(x,h,d).project(camera);
          const head=project(0,y+1.85,rider.z),body=project(0,y+.45,z);
          assert.ok((body.x-head.x)*aspect>.13,kind+' visible beside rider at '+distance);
          for(const side of [-half,half]){
            const edge=project(side,y+.45,z);
            assert.ok(Math.abs(edge.x)<.96&&Math.abs(edge.y)<.9,kind+' cropped at '+aspect);
          }
          framing.restore(camera);
        }
      }
      // At cruise the checker is level with the player as it commits.
      // The entire shoulder pad and the far end of the line must fit.
      const x=enemy('sideswipe').homePosition.x;
      for(const d of [1182,1186,1190]){
        const rider=new T.Vector3(0,0,-d);
        const shot=cameraViewAt(level.cameraPresentationViews,0,0,-d);
        assert.equal(shot?.weight,1,'paired approach');
        assert.equal(cameraViewAt(level.cameraViews,0,0,-d),null,'straight steering through the cut');
        framing.apply(camera,shot,rider,true);
        camera.updateMatrixWorld();
        for(const v of [new T.Vector3(x+.60,1.3,-d),new T.Vector3(x,.01,-d),new T.Vector3(-.8,.01,-d-6)]){
          v.project(camera);
          assert.ok(Math.abs(v.x)<.96&&Math.abs(v.y)<.9,'shoulder or stripe cropped at '+aspect+' '+v.toArray());
        }
        framing.restore(camera);
      }
    }
    console.log('PASS bar, shoulder, stripe and rail carriage stay visible without changing steering.');
  }
  function boardPasses(){
    for(const [kind,route] of [['roadblock','hit'],['roadblock','ollie'],['sideswipe','hit'],['sideswipe','steer']]){
      const e=select(kind),bar=kind==='roadblock',end=-e.homePosition.z;
      const bumps=p.bumps,lives=p.lives;
      let lock=-1,active=false,released=false,slowed=false,turned=false,cleared=false;
      for(let i=0;i<250&&distance()<end+(bar?8:20);i++){
        const age=lock<0?-1:i-lock;
        const jump=route==='ollie'&&!released&&end-distance()<6;
        const before=p.speed;
        tick({moveY:1,moveX:route==='steer'&&age>=4&&age<15?-1:0,
          jumpPressed:i===21,jumpHeld:i>=21&&!jump&&!released,jumpReleased:jump});
        released||=jump;
        assert.ok(p.boardCombat&&p.lives===lives&&p.state!=='dead'&&!p.isBailing,kind+' '+route);
        if(e.state==='lock'&&lock<0){
          lock=i+1;
          assert.ok(e.signal.visible&&wharfOpponent(level,p.pos.z,p.pos.x)===e,kind+' displayed warning');
        }
        active||=e.state===(bar?'block':'cut')&&!!e.attackBox&&!e.attackBox.isEmpty();
        if(!bar&&e.mind.spent&&p.axisF.x<-.25)turned=true;
        if(before>9&&p.speed<before*.6)slowed=true;
        if(Math.abs(distance()-end)<.4&&p.pos.y>1)cleared=true;
      }
      const hit=route==='hit';
      assert.ok(lock>=0&&active&&e.alive&&distance()>end&&p.grounded,kind+' '+route+' complete pass');
      assert.equal(p.bumps-bumps,hit?1:0,kind+' '+route+' contact count');
      assert.equal(slowed,bar&&hit);
      assert.equal(turned,!bar&&hit);
      assert.equal(cleared,route==='ollie');
      if(!bar)assert.ok(p.pos.x<-.75&&p.pos.x>-3,'recoverable turn on '+route);
    }
    console.log('PASS board lessons from the picker, bumper slowdown, ollie, shoulder deflection and late carve.');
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
    assert.equal(level.checkpoints.length,20);
    const only=process.argv.slice(2).map(k=>k==='late'?'bypass':k);
    const cases={
      guidance,lessons,boardAdvice,resting,spring,firingLines,teaching,circuits,
      patrol,boardView,boardPasses,lastStation,firingPasses,
      swim:()=>['contact','attack','evade'].forEach(swim),
      grind:()=>[0,1,2,3,4,5].forEach(grind),
      bypass:()=>bypass(process.argv.includes('late')?805:0),
    };
    for(const name of only)assert.ok(Object.hasOwn(cases,name),'unknown wharf scenario '+name);
    for(const [name,test] of Object.entries(cases))if(!only.length||only.includes(name))test();
  }finally{level.dispose();}
},{levelEntry:placeholder,animationScheme:'D'});
