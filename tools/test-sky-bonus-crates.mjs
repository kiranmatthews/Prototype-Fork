import assert from 'node:assert/strict';
import { withThemedBonusRuntime } from './test-themed-bonus-puzzles.mjs';
import { runInputPilot } from './test-puzzle-trilogy.mjs';
import { runThemedBonusJourney } from './themed-bonus-pilot.mjs';
import { runSkyBridgeBonus } from './sky-bridge-bonus-pilot.mjs';

await withThemedBonusRuntime('bonus-sky-bridge', r => {
  const {p,l}=r;
  const key=l.crates.find(b=>b.bang&&b.box.min.y<5);
  const bell=l.crates.find(b=>b.bang&&b!==key);
  const perch=l.crates.filter(b=>b.metal&&b.wasOutline);
  const lockers=l.crates.filter(b=>b.wasOutline&&!b.metal);
  const hatch=l.strappedCrates.filter(b=>b.box.min.y>1);
  const closed=()=>{
    assert.equal(p.cratesBroken,0);
    assert.ok(!key.bangUsed&&!bell.bangUsed);
    assert.ok(l.crates.every(b=>b.alive));
    assert.ok(perch.length&&perch.every(b=>b.pending));
    assert.ok(lockers.length&&lockers.every(b=>b.pending));
    assert.ok(l.crates.filter(b=>b.multiHit).every(b=>b.hitsRemaining===5));
  };
  assert.equal(l.totalCrates,r.sourceModule.bonusCrateCount('sky'));
  closed();
  // Run the partial exit first. A previously earned gem survives a restart.
  const direct=runInputPilot(r,ctx=>runSkyBridgeBonus(ctx,{direct:true}));
  assert.equal(direct.state,'finished');
  assert.ok(direct.cratesBroken<l.totalCrates&&!direct.gemEarned);
  assert.ok(!key.bangUsed&&!bell.bangUsed&&hatch.every(b=>b.alive));
  assert.equal(direct.deaths,0);
  console.log('PASS lower bridge with both locks shut',direct.cratesBroken,direct.frames);

  p.respawn(l,true);
  closed();
  const all=runInputPilot(r,runThemedBonusJourney);
  assert.equal(all.state,'finished');
  assert.equal(all.cratesBroken,l.totalCrates);
  assert.ok(all.gemEarned&&key.bangUsed&&bell.bangUsed);
  assert.equal(all.deaths,0);
  assert.ok(l.strappedCrates.every(b=>!b.alive));
  assert.ok(perch.every(b=>b.alive&&!b.pending));
  assert.ok(lockers.every(b=>!b.pending&&!b.alive));
  console.log('PASS Cloudtop all-box route and gem',all.cratesBroken,all.frames-direct.frames);

  p.respawn(l,true);
  closed();

  checkShortcuts(r,key,bell,perch,lockers);
  p.respawn(l,true);
  r.stepFor(20);
  closed();
  assert.ok(p.grounded&&Math.abs(p.pos.x-r.source.spawn[0])<.1);
  checkLandings(r);
},{maxFrames:20000});

function checkShortcuts(r,key,bell,perch,lockers) {
  const {p,l,THREE}=r;
  const named=name=>l.crates.filter(b=>r.source.components[b.mesh.userData.editorIdx]?.nm===name);
  const centre=boxes=>boxes.reduce((n,b)=>n+b.mesh.position.x,0)/boxes.length;
  const practice=named('Practice hatch'), tower=named('Bell tower hatch');
  const pair=named('Hanging pair'), crown=[...named('Crown wing'),...named('Crown life')];
  const deck=r.source.components.find(c=>c.bridgeSpan&&c.t==='platform');
  const spawn=(x,y,dir=1)=>p.respawn(l,true,false,{position:new THREE.Vector3(x,y+.12,0),heading:new THREE.Vector3(dir,0,0)});
  const apex=(moveX=0)=>r.until(()=>p.vVel<.6,{moveX},{maxFrames:85,label:'jump apex'});
  function double(moveX=0) {
    r.tick({moveX,jumpHeld:true});r.tick({moveX,jumpReleased:true});
    assert.ok(p.airJumpUsed,'Missed the second jump');
  }
  // Confirm the launch mode before measuring. Without steering, a long
  // charge on a stationary player would test another on-foot jump.
  function attack(mode,target,dir=1) {
    r.stepFor(16);
    assert.ok(p.grounded);
    r.stepFor(mode==='board'?35:26,{jumpHeld:true,moveX:mode==='board'?.14*dir:0,
      grabHeld:mode==='crouch',grindHeld:mode==='grind'});
    if(mode==='board')assert.ok(p.freeSkate,'Board did not mount');
    if(mode==='grind')assert.equal(p.state,'grind');
    if(mode==='crouch')assert.ok(p.crawling);
    r.releaseJump();
    assert.ok(p.vVel>0&&p.state==='air');
    apex();
    if(mode!=='grind')double();
    let reach=0;
    r.until(()=>p.grounded,()=>{
      if(p.spinning)reach=Math.max(reach,p.crateAttackBox.max.y);
      return {spinHeld:true};
    },{maxFrames:145,label:mode+' spin'});
    assert.ok(reach>0&&reach<target.box.min.y,mode+' reached '+reach+' against '+target.box.min.y);
  }
  for(const mode of ['crouch','board','grind']){
    spawn(centre(practice),practice[0].box.max.y);
    attack(mode,pair[0]);
    assert.ok([...pair,...practice].every(b=>b.alive));
    // Point away from the keeper so the landing cannot trip the switch.
    spawn(centre(tower),tower[0].box.max.y,-1);
    attack(mode,bell,-1);
    assert.ok(!bell.bangUsed&&!key.bangUsed&&tower.every(b=>b.alive));
  }
  // Try to snap onto the revealed high rail from the nearest sealed lid.
  spawn(tower[0].mesh.position.x,tower[0].box.max.y);
  l.triggerBang(key);
  r.stepFor(16);
  r.stepFor(26,{grabHeld:true,jumpHeld:true});
  r.releaseJump();apex();double();
  r.until(()=>p.grounded,()=>{
    assert.ok(p.state!=='grind'&&p.pos.y<perch[0].box.max.y,'Caught the perch from the lid');
    return {grindHeld:p.pos.y>tower[0].box.max.y+3};
  },{maxFrames:110,label:'try to grab the high rail'});

  // Start charging the air jump during the ascent. Steer under the bell
  // before releasing at the apex so the spin really overlaps it in X.
  spawn(centre(tower),tower[0].box.max.y);
  r.stepFor(16);r.charge(26);r.releaseJump();apex();r.tick({grabHeld:true});
  r.until(()=>p.vVel>18,{}, {maxFrames:85,label:'early slam into the net'});
  assert.ok(tower.every(b=>!b.alive)&&perch.every(b=>b.pending));
  const towardBell=()=>Math.max(-1,Math.min(1,(bell.mesh.position.x-p.pos.x)*1.5));
  r.until(()=>p.pos.y>tower[0].box.max.y+3,{jumpHeld:true},{maxFrames:65,label:'charge off the net'});
  r.until(()=>p.vVel<.6,()=>({moveX:towardBell(),jumpHeld:true}),{maxFrames:65,label:'steer under the bell'});
  r.releaseJump({moveX:towardBell()});
  assert.ok(p.airJumpUsed);
  const spinAtBell=()=>({moveX:towardBell(),spinHeld:true});
  r.until(()=>p.spinning&&p.pos.y>perch[0].box.max.y&&p.pos.x>=bell.box.min.x&&p.pos.x<=bell.box.max.x,
    spinAtBell,{maxFrames:50,label:'spin directly under the bell'});
  r.until(()=>p.grounded,spinAtBell,{maxFrames:155,label:'try to ring without the keeper'});
  assert.ok(!bell.bangUsed&&!key.bangUsed&&lockers.every(b=>b.pending));
  console.log('PASS charged crouch, board, grind, rail grab and early slam cannot skip the locks');

  // Walk against each depth boundary and jump from slightly off centre.
  // A headbutt must fire while the movement hull is still below the bell.
  for(const moveY of [-1,1]){
    spawn(bell.mesh.position.x+moveY*.3,perch[0].box.max.y);
    l.triggerBang(key);
    r.stepFor(16);
    r.stepFor(18,{moveY});
    r.stepFor(10);
    assert.ok(p.grounded&&p.pos.z*moveY<0);
    r.charge(8);r.releaseJump();r.stepFor(5);r.charge(7);r.releaseJump();
    r.until(()=>bell.bangUsed,{}, {maxFrames:40,label:'headbutt at the depth boundary'});
    assert.ok(!p.spinning&&p.vVel<0&&p.playerBox.max.y<bell.box.min.y);
    assert.ok(lockers.every(b=>!b.pending));
    r.until(()=>p.grounded,{}, {maxFrames:60,label:'return to the perch'});
    assert.ok(Math.abs(p.pos.y-perch[0].box.max.y)<.1);
  }
  console.log('PASS unassisted headbutts at both depth boundaries');

  // Stage the bridge after the bell. Destroy the launchers first and
  // try again directly under the life, with the hanging row still live.
  for(const mode of ['crouch','board']){
    spawn(centre(crown),deck.p[1]+deck.s[1]/2);
    l.triggerBang(key);l.triggerBang(bell);
    for(const b of lockers)if(!crown.includes(b))l.breakCrate(b);
    attack(mode,crown[0]);
    assert.ok(crown.every(b=>b.alive&&!b.pending));
  }
  // Leave the far edge of the perch with a charged crouch jump and
  // delay the spin until the second apex for maximum travel.
  const right=perch.at(-1);
  spawn(right.box.max.x-.1,right.box.max.y);
  l.triggerBang(key);l.triggerBang(bell);
  r.stepFor(16);
  assert.ok(p.grounded);
  r.stepFor(26,{grabHeld:true,jumpHeld:true});
  assert.ok(p.crawling);
  r.tick({moveX:1,jumpReleased:true});
  apex(1);double(1);apex(1);
  r.until(()=>p.grounded,{moveX:1,spinHeld:true},{maxFrames:180,label:'glide from the bell'});
  assert.ok(p.pos.x>key.mesh.position.x&&crown.every(b=>b.alive&&!b.pending));
  // A slide carries through the double jump and accelerates in a
  // spin glide. Try both a direct stomp and a delayed rail catch.
  for(const dir of [-1,1])for(const delay of [0,12]){
    const edge=dir>0?right.box.max.x:perch[0].box.min.x;
    spawn(edge-2.05*dir,right.box.max.y,dir);
    l.triggerBang(key);l.triggerBang(bell);
    r.stepFor(15);
    r.stepFor(6,{moveX:dir});
    r.tick({moveX:dir,grabHeld:true,jumpHeld:true});
    r.stepFor(4,{moveX:dir,jumpHeld:true});
    assert.ok(p.sliding);
    r.tick({moveX:dir,jumpReleased:true});
    apex(dir);double(dir);
    let glide=false;
    for(let i=0;i<160&&!p.grounded&&p.state!=='dead';i++){
      r.tick({moveX:dir,spinHeld:i>=delay,grindHeld:Math.abs(p.pos.x-bell.mesh.position.x)>9});
      glide ||= p.airSpinGliding;
    }
    assert.ok(glide&&[...pair,...crown].every(b=>b.alive&&!b.pending),'Slide glide bypassed a launcher');
  }
  console.log('PASS dismantled piers, long glide and both slide-jump directions leave the high rows intact');

}

function checkLandings({p,l,source,THREE,tick,stepFor}) {
  l.root.updateMatrixWorld(true);
  const bands=l.strappedCrates.map(b=>new THREE.Box3().setFromObject(b.mesh.getObjectByName('crate-straps')));
  for(const [i,box] of bands.entries())
    assert.ok(!box.isEmpty()&&bands.slice(i+1).every(other=>!box.intersectsBox(other)),'Overlapping hatch straps');

  const platforms=source.components.filter(c=>c.t==='platform'&&c.solid!==false);
  const reset=(x,y,d=1)=>p.respawn(l,true,false,{position:new THREE.Vector3(x,y,0),heading:new THREE.Vector3(d,0,0)});
  const gate=source.components.find(c=>c.t==='gate');
  const clear=at=>Math.abs(gate.p[0]-at)>2.5&&l.crates.every(b=>b.pending||Math.abs(b.mesh.position.x-at)>1.18);
  let samples=0, drops=0, sides=0;
  for(const c of platforms){
    const [x,y]=c.p, top=y+c.s[1]/2, width=c.bridgeSpan?c.s[2]:c.s[0];
    reset(source.spawn[0],source.spawn[1]);
    stepFor(2);
    const floorAt=(at,z)=>{
      const ray=new THREE.Raycaster(new THREE.Vector3(at,top+2,z),new THREE.Vector3(0,-1,0),0,6);
      return l.raycastGround(ray).find(h=>c.bridgeSpan?h.object.userData.bridgeBoard:
        source.components[h.object.userData.editorIdx]===c)?.point.y;
    };
    // Sample the whole lane, including the joints between suspended planks.
    const steps=Math.ceil(width*8);
    for(let i=0;i<=steps;i++)for(const z of [-.1,0,.1]){
      const at=x+(width-.04)*(i/steps-.5);
      assert.ok(Math.abs(floorAt(at,z)-top)<.15,c.nm+' missing floor at '+at);
      samples++;
    }
    const drop=[x,x-width*.3,x+width*.3,x-width*.43,x+width*.43].find(clear);
    assert.ok(drop!=null,c.nm+' needs a free landing');
    reset(drop,top+5.5);
    let speed=0;
    for(let i=0;i<75;i++){
      tick({});
      speed=Math.max(speed,-p.vVel);
      if(p.grounded&&i>0)break;
    }
    assert.ok(speed>10&&p.grounded,c.nm+' failed fast landing');
    // Compare against the plank under load as the bridge bends on impact.
    for(let i=0;i<7;i++){
      assert.ok(p.grounded&&Math.abs(p.pos.y-floorAt(p.pos.x,p.pos.z))<.015,c.nm+' lost contact');
      tick({});
    }
    drops++;
    if(c.bridgeSpan)continue;
    for(const d of [-1,1]){
      const edge=x-d*width/2, from=edge-d*.71;
      if(!clear(from)||platforms.some(o=>o.bridgeSpan&&Math.abs(o.p[0]-from)<o.s[2]/2))continue;
      // A shallow miss can become a ledge grab. A deep one must stay
      // outside the cliff even while the player steers straight into it.
      for(const below of [.3,2.65]){
        reset(from,top-below,d);
        for(let i=0;i<14;i++){
          tick({moveX:d});
          if(p.state==='hang'||p.grounded||p.state==='dead'||p.pos.y<top-3.8)break;
          const front=d>0?p.playerBox.max.x:p.playerBox.min.x;
          assert.ok((front-edge)*d<.01,c.nm+' side penetration');
        }
        sides++;
      }
    }
  }
  assert.ok(sides>0);
  console.log('PASS separate straps, continuous ground, fast landings and low approaches',{samples,drops,sides});
}
