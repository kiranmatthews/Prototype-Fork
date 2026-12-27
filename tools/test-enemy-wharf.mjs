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
  const {wharfOpponent,describeEncounter,closestShot}=await server.ssrLoadModule('/src/enemies/labHud.ts');
  const {Recorder,Replayer,isReplayFile}=await server.ssrLoadModule('/src/replay.ts');
  function lessons(){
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
      if(card?.kind!==a.kind)wrong.push(a.kind+' at '+a.distance+' selected '+card?.kind);
    }
    assert.deepEqual(wrong,[]);
    assert.ok(p.warpCheckpoint(level,-1));
    assert.ok(level.activeCheckpoint?.active&&!level.activeCheckpoint.mesh.visible,'cleared checkpoint on backward jump');
    assert.ok(p.warpCheckpoint(level,1));
    assert.ok(level.activeCheckpoint?.active&&!level.activeCheckpoint.mesh.visible,'cleared checkpoint on forward jump');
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
    const gun=enemy('burst'),back=enemy('sentry');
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
    assert.ok(view('burrower','erupt',{touchHurt:true}).hot);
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
      for(const state of new Set([e.state,'brace','strike','recover','live','chamber','feet','high','compress','tremor','exposed'])){
        const {moves,hint}=board(e.kind,state);
        assert.doesNotMatch(moves+' '+hint,/\b(slide|slam|duck|crouch)\b/i,e.kind+' on board in '+state);
      }
    }
    assert.equal(board('press','compress').moves,'Bounce · Pass');
    assert.equal(board('striker','strike').moves,'Swerve');
    assert.equal(board('sweeper','high').moves,'Wait');
    assert.equal(board('slider','patrol').moves,'Jump · Pass');
    assert.equal(view('carrier','patrol',{cargo:undefined}).action,'Unshielded');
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
    // Leave the player parked on the next approach, even when a cannon
    // ahead fires. No previous lesson is allowed to shoot into this one.
    const posts=['sentry','mortar','burst'];
    for(const [d,expected,x=0] of [[371.5,null],[374,'sentry'],[374,null,-3.6],[394,null],[399,'mortar',3.6],
      [402,'mortar'],[426,null],[428,null],[591.5,null],[596,'burst'],[617,null]]){
      spawn(d,x);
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
      else assert.equal(shots.size,0,'safe stop at '+d+', x='+x+' got '+[...shots]);
    }
    console.log('PASS four-second holds at all three gun starts, direct cover and exposed lob over the same cover.');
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
        d<840?4.85:d<850?.3:d<866?4.85:d<880?-.85:d<913?4.85:d<934?-4.8:d<945?.1:d<1064?-4.8:d<1083?0:d<1263?4.75:0;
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
  function teaching(){
    const results=[];
    const check=(name,ok,detail)=>{results.push([name,!!ok,detail]);};
    // Begin at the same stop as the picker. Use one ordinary input for
    // each first crossing and do not alter an actor or its phase in play.
    for(const [kind,move,at] of [
      ['stompOnly','jump',71.7],['striker','slide',152.6],['slider','slide',197.6],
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
      ['burst','run'],['burst','swerve'],['disc','run'],['disc','return'],['seeker','run'],['seeker','break'],
      ['cable','run'],['cable','slide'],['clamps','run'],['clamps','jump'],
    ]){
      const a=LAB_APPROACHES.find(a=>a.kind===kind),e=enemy(kind),end=-e.homePosition.z;
      spawn(a.distance,a.x);
      let press=-1,incoming=false,parried=false,active=false,cross=false,body=-1;
      for(let i=0;i<250&&p.state!=='dead'&&e.alive&&distance()<end+2;i++){
        const remaining=end-distance(),shot=level.projectiles.find(pr=>pr.owner===e);
        if(shot&&shot.mode!=='return')incoming=true;
        if((move==='break'&&incoming&&!shot)||shot?.mode==='return')parried=true;
        if(press<0&&(
             move==='slide'&&remaining<=3.2||move==='jump'&&remaining<=5.2||
             move==='swerve'&&e.mind.locked||
             (move==='return'||move==='break')&&shot&&shot.mesh.position.distanceTo(p.pos)<2.2))press=i;
        if(move==='break'&&parried&&body<0&&remaining<1.8)body=i;
        const t=press<0?-1:i-press,jump=move==='jump',slide=move==='slide',spin=body<0?t:i-body;
        tick({moveY:1,moveX:move==='swerve'&&t>=0&&p.pos.x>-3?-1:0,
          spinPressed:(move==='return'||move==='break')&&spin===0,spinHeld:(move==='return'||move==='break')&&spin>=0&&spin<3,
          jumpPressed:jump&&t===0,jumpHeld:jump&&t>=0&&t<2,jumpReleased:jump&&t===2,
          grabPressed:slide&&t===0,grabHeld:slide&&t>=0&&t<24});
        active||=e.state==='live'||e.state==='closed';
        if(move==='slide'&&Math.abs(end-distance())<.18)cross=p.sliding&&e.state==='live';
        if(move==='jump'&&Math.abs(end-2.6-distance())<.18)cross||=e.state==='closed'&&p.pos.y>e.attackBox.max.y;
      }
      const shotTest=['disc','seeker','burst'].includes(kind);
      const ok=(shotTest?incoming:active)&&(move==='run'?p.state==='dead':
        p.state!=='dead'&&(move==='break'||move==='return'?parried&&!e.alive:move==='swerve'?distance()>=end+2:cross));
      if(!ok)results.push([kind,move,p.state,distance(),p.pos.x,p.pos.y,e.state,e.alive,incoming,parried,active,cross,press,body]);
    }
    if(results.length)console.log('Lane tests',JSON.stringify(results));
    assert.deepEqual(results,[]);
    console.log('PASS volley dodge, disc return, guided ring break, slide under the wire and jump through the closed gate.');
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
    assert.equal(level.checkpoints.length,18);
    const only=process.argv.slice(2).map(k=>k==='late'?'bypass':k);
    for(const [name,test] of Object.entries({
      guidance,lessons,boardAdvice,resting,spring,firingLines,teaching,circuits,chase,armour,lastStation,firingPasses,swim:()=>['contact','attack','evade'].forEach(swim),
      grind:()=>[0,1,2,3,4,5].forEach(grind),bypass:()=>bypass(process.argv.includes('late')?805:0),
    }))if(!only.length||only.includes(name))test();
  }finally{level.dispose();}
},{levelEntry:placeholder,animationScheme:'D'});
