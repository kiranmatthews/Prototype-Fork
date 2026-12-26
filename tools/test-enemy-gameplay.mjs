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
    assert.ok(!foe.attackBox||foe.attackBox.isEmpty()||foe.kind==='spinner');
  }
  console.log('PASS real player counters, single non-damaging shove and clean reset');
}
