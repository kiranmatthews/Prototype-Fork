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
},{maxFrames:16000});
