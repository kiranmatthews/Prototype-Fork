import assert from 'node:assert/strict';
export async function checkPlayer({T,p,dt,level,at,actor,step,until,reset}){
  const hit=(e,mode,point=e.group.position)=>{
    p.pos.copy(point);p.pos.y=e.baseY;p.prevPos.copy(p.pos);
    if(mode==='stomp'||mode==='spinDown'){
      p.state='air';p.grounded=false;p.vVel=-6;
      p.pos.y=e.box.max.y-.03;p.prevPos.y=e.box.max.y+.16;
    }
    p.playerBox.setFromCenterAndSize(p.pos.clone().add(new T.Vector3(0,.46,0)),new T.Vector3(1,.92,1));
    if(mode==='spin'||mode==='spinDown'){p.spinTimer=.2;p.spinBox.copy(e.box);}
    if(mode==='slide')p.slideTimer=.2;
    p.collide(level);
  };
  const test=(kind,mode,expected)=>{
    reset();const e=actor(kind);hit(e,mode);
    assert.equal(p.state==='dead'?'dead':e.alive?'safe':'hit',expected,kind+' versus '+mode);
    if(!e.alive){assert.ok(e.box.isEmpty()&&e.mind.targetBox.isEmpty());assert.ok(!e.group.visible||e.flungVel);}
  };
  test('spiker','spin','hit');
  test('spiker','slide','dead');
  test('spiker','stomp','dead');
  test('spiker','spinDown','dead');
  test('stompOnly','spin','safe');
  test('stompOnly','stomp','hit');
  test('slider','slide','hit');
  test('slider','spin','dead');
  test('grunt','stomp','hit');
  assert.ok(p.vVel>0);
  // Exercise real collision resolution on the far lip of every open type,
  // including ones that only expose a landing on part of their cycle.
  const descend=(box,offset,from,to)=>{
    box.getCenter(p.pos);
    p.pos.z=box.max.z+offset;
    p.pos.y=box.max.y+to;
    p.prevPos.copy(p.pos);p.prevPos.y=box.max.y+from;
    p.state='air';p.grounded=false;p.vVel=(to-from)/dt;
    p.airJumpUsed=true;
    p.collide(level);
  };
  const closed=['spiker','slider','burrower','skimmer','crossing'];
  for(const foe of level.enemies){
    reset();
    if(foe.kind==='leaper'){until(foe,'leap');step(30);}
    if(foe.kind==='dropper'){at(foe,0,1);until(foe,'grounded');}
    if(foe.kind==='spinner')until(foe,'in');
    if(foe.kind==='seeker'){at(foe,0,3);until(foe,'cooldown');}
    if(foe.kind==='sweeper')until(foe,'rise');
    if(foe.kind==='burrower'){at(foe,1,1);until(foe,'exposed');}
    const canLand=!closed.includes(foe.kind);
    assert.equal(foe.stompKill,canLand && foe.kind!=='press',foe.kind+' setup');
    assert.ok(!foe.box.isEmpty(),foe.kind);
    const top=foe.box.max.y;
    descend(foe.box,canLand ? .38 : 0,.14,-.19);
    if(canLand){
      assert.ok(p.state==='air'&&p.vVel>0&&!p.airJumpUsed,foe.kind+' missed edge bounce');
      assert.ok(!foe.alive||foe.state==='bonk'||foe.kind==='press'&&foe.state==='compress'||foe.kind==='heavy'&&foe.state==='crack',foe.kind);
      assert.equal(p.pos.y,(foe.shell?.box.max.y??top)+.02);
      assert.ok(Math.abs(p.playerBox.min.y-p.pos.y)<1e-6,'stale damage position after '+foe.kind);
    }else{
      assert.ok(foe.alive&&p.state==='dead',foe.kind+' must remain dangerous');
    }
  }
  for(const [kind,stage] of [['spinner','out'],['sweeper','low'],['dropper','drop'],['leaper','leap']]){
    reset();const foe=actor(kind);
    if(kind==='dropper')at(foe,0,1);
    until(foe,stage);step(10);
    assert.ok(!foe.stompKill&&foe.touchHurt,kind+' closed');
    descend(foe.box,.25,.04,-.22);
    assert.ok(foe.alive&&p.state==='dead',kind+' active attack');
  }
  for(const [gap,from,to,result] of [
    [.48,.11,-.18,'bounce'],[.4,.19,.05,'bounce'],[0,-.17,-.31,'bounce'],
    [.46,.11,-.18,'bounce'],[.3,-.1,-.29,'bounce'],[.43,.02,-.84,'bounce'],
    [.51,.1,-.21,'miss'],[.35,-.25,-.39,'miss'],[.25,-.23,-.38,'dead'],[0,-.39,-.23,'dead'],
  ]){
    reset();const spring=actor('turtle');
    descend(spring.box,gap,from,to);
    assert.equal(p.state==='dead'?'dead':spring.shell?'bounce':'miss',result,[gap,from,to].join(', '));
    if(spring.shell){
      descend(spring.shell.box,.46,.04,-.82);
      assert.ok(p.vVel>0&&!p.airJumpUsed&&spring.shell,'repeat edge landing at terminal speed');
    }
  }
  // Just catching the old damage box is safe. A close hit still connects.
  for(const [distance,dead] of [[.45,false],[.36,true]]){
    reset();const walker=actor('grunt');
    const near=walker.group.position.clone().setX(walker.mind.contactBox.max.x+distance);
    hit(walker,'contact',near);
    assert.equal(p.state==='dead',dead,'body graze '+distance);
  }
  for(const [distance,hitTarget] of [[.6,true],[.64,false]]){
    reset();const slider=actor('slider');
    hit(slider,'slide',slider.group.position.clone().setX(slider.box.max.x+distance));
    assert.equal(!slider.alive,hitTarget,'slide reach '+distance);
  }
  // An orb has a round core on foot and while hanging. Attack reach
  // against the moving rail must not turn a distant spin into damage.
  for(const distance of [.77,.66]){
    reset();
    const gun=actor('sentry');
    at(gun,0,10);until(gun,'fire');step(16);
    const orb=level.projectiles[0];
    const point=orb.mesh.position.clone();point.x+=distance;
    hit(gun,'contact',point);
    assert.equal(p.state==='dead',distance<.7,'projectile graze '+distance);
    assert.equal(level.projectiles.includes(orb),distance>.7);
  }
  for(const distance of [.7,.25]){
    reset();
    const rail=level.grindosauri[0];
    p.pos.copy(rail.position);p.pos.x=rail.body.max.x+distance;p.prevPos.copy(p.pos);
    p.spinTimer=.2;p.collide(level);
    assert.ok(rail.alive&&rail.touches(p.spinBox));
    assert.equal(p.state==='dead',distance<.4,'moving rail graze '+distance);
  }
  console.log('PASS all landing rules, closed windows, grazes, deep sides, slide reach, orbs, rail and repeat spring edges');
  reset();const e=actor('shover');
  at(e,0,1.55);until(e,'strike');step(Math.ceil(.12/dt));
  const pt=e.attackBox.getCenter(new T.Vector3());
  const before=[p.totalDeaths,p.lives,p.bumps];
  hit(e,'contact',pt);
  assert.ok(e.alive&&e.mind.spent&&p.state==='air'&&p.vVel>0&&p.invulnTimer===0);
  hit(e,'contact',pt);
  assert.deepEqual([p.totalDeaths,p.lives,p.bumps],[before[0],before[1],before[2]+1]);
  reset();
  for(const foe of level.enemies){
    assert.ok(!foe.mind.spent&&!foe.mind.sweeping&&foe.alive);
    if(foe.kind==='clamps'){
      assert.equal(foe.state,'open');
      assert.ok(!foe.attackBox.isEmpty()&&!foe.mind.otherHand.isEmpty());
      assert.ok(!foe.attackBox.intersectsBox(foe.mind.otherHand),'gap between reset jaws');
    }else assert.ok(!foe.attackBox||foe.attackBox.isEmpty()||foe.kind==='spinner',foe.kind+' stale weapon after reset');
  }
  console.log('PASS real player counters, single non-damaging shove and clean reset');
}
