import assert from 'node:assert/strict';
import { withThemedBonusRuntime } from './test-themed-bonus-puzzles.mjs';
import { runInputPilot } from './test-puzzle-trilogy.mjs';
import { runThemedBonusJourney } from './themed-bonus-pilot.mjs';
import { runSkyBridgeBonus } from './sky-bridge-bonus-pilot.mjs';

await withThemedBonusRuntime('bonus-sky-bridge', r => {
  const {p,l,THREE}=r;
  const key=l.crates.find(b=>b.bang&&b.box.min.y<5);
  const bell=l.crates.find(b=>b.bang&&b!==key);
  const springs=l.crates.filter(b=>b.metalBounce&&b.wasOutline);
  const lockers=l.crates.filter(b=>b.wasOutline&&!b.metalBounce);
  const hatch=l.strappedCrates.filter(b=>b.box.min.y>1);
  const closed=()=>{
    assert.equal(p.cratesBroken,0);
    assert.ok(!key.bangUsed&&!bell.bangUsed);
    assert.ok(l.crates.every(b=>b.alive));
    assert.ok(springs.length&&springs.every(b=>b.pending));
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
  assert.ok(springs.every(b=>b.alive&&!b.pending));
  assert.ok(lockers.every(b=>!b.pending&&!b.alive));
  console.log('PASS Cloudtop all-box route and gem',all.cratesBroken,all.frames-direct.frames);

  p.respawn(l,true);
  closed();

  // Start on the highest available footing. A double jump and spin must
  // miss the bell even at the apex of the jump from the unbroken lid.
  const lid=hatch.find(b=>b.box.min.x<bell.mesh.position.x&&b.box.max.x>bell.mesh.position.x);
  p.respawn(l,true,false,{position:new THREE.Vector3(bell.mesh.position.x,lid.box.max.y+.12,0),
    heading:new THREE.Vector3(1,0,0)});
  r.stepFor(20);
  const jump=()=>{
    assert.ok(p.grounded);
    r.charge(26);r.releaseJump();
    r.until(()=>p.vVel<.6,{}, {maxFrames:60,label:'hatch jump apex'});
  };
  jump();
  r.tick({jumpHeld:true});r.tick({jumpHeld:false});
  assert.ok(p.doubleJumpAir);
  let reach=0;
  r.until(()=>p.grounded,()=>{
    if(p.spinning)reach=Math.max(reach,p.crateAttackBox.max.y);
    return {spinHeld:p.vVel<6};
  },{maxFrames:140,label:'try to bypass the spring bed'});
  assert.ok(reach>0&&reach<bell.box.min.y&&!bell.bangUsed);

  // Breaking the crossing before turning the catch on must really drop
  // the player through it. No temple art or invisible floor can save it.
  jump();
  r.tick({grabHeld:true});
  r.until(()=>p.state==='dead',{}, {maxFrames:160,label:'early slam',allowDeath:true});
  assert.ok(hatch.every(b=>!b.alive)&&springs.every(b=>b.pending));
  p.respawn(l,true);
  r.stepFor(20);
  closed();
  assert.ok(p.grounded&&Math.abs(p.pos.x-r.source.spawn[0])<.1);
  console.log('PASS closed-hatch spin misses, early slam falls, fresh attempt restored');
  checkLandings(r);
},{maxFrames:16000});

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
