import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

await withBlockworksRuntime(async ({ server, THREE, l, p, tick }) => {
  const { Trashcan } = await server.ssrLoadModule('/src/trashcan.ts');
  const v = (x,y,z) => new THREE.Vector3(x,y,z);
  const half = { x:.5, y:.46, z:.5 }, heading=v(0,0,-1), events=[];
  const can = new Trashcan([0,0,0],1,37,name=>{ events.push(name); });
  const floor = { killY:-12, raycastGround:()=>[{point:{y:0}}] };
  const run = (n,world=floor) => { for(let i=0;i<n;i++) can.update(1/60,world); };
  const centre = () => can.root.localToWorld(can.bodyHull.center(v(0,0,0)));
  const height = () => (can.bodyHull.top-can.bodyHull.bottom)*can.root.scale.y;
  const position = can.parts.body.geometry.getAttribute('position');
  const original = position.array.slice();
  assert.deepEqual(can.root.scale.toArray(),[1.6,1.6,1.6]);
  for(const [a,b] of [[[0,2.15,3],[0,2.15,-3]], [[1.3,0,3],[1.3,0,-3]], [[0,-2,3],[0,-2,-3]]]) {
    assert.equal(can.touch(v(...a),v(...b),half,heading,.1),undefined);
  }
  const release = () => can.touch(v(999,0,0),v(999,0,0),half,heading,1/60);
  function side(move={},dt=.5) {
    release(); const at=centre(),from=at.clone(),to=at.clone();
    from.z+=3; to.z-=3; from.y=to.y=can.bodyHull.bottom*can.root.scale.y+.02;
    const hit=can.touch(from,to,half,heading,dt,move);
    return {hit,from,to,at};
  }
  const nose=v(0,0,1.47);
  assert.equal(can.touch(v(0,0,2.3),nose,half,heading,.2,{riding:true,deckLength:.99,deckWidth:.24}),'side');
  assert.ok(nose.z>1.48,'the actual board nose hits before the rider capsule');
  can.reset(); events.length=0;
  const first=side();
  assert.equal(first.hit,'side');
  assert.ok(first.to.z>first.at.z+1.05,'a full-speed crossing stops on the near side of the shell');
  assert.deepEqual(events,['trashcanCrush']);
  assert.equal(can.damage,1);
  can.touch(first.to,first.to.clone().add(v(0,0,-.1)),half,heading,1/60);
  assert.equal(can.damage,1,'continuous pushing is one contact');
  run(300);
  assert.ok(!can.moving,'both pieces sleep');
  assert.ok(events.includes('trashcanFall')&&events.includes('trashcanLid'));
  const firstDent=position.array.slice();
  const fallen=side();
  assert.ok(fallen.to.z>fallen.at.z,'the lying can remains solid');
  assert.equal(can.damage,2);
  assert.notDeepEqual(position.array,firstDent,'a new strike adds a second permanent crease');
  run(240); release();
  let at=centre(),from=at.clone(),to=at.clone();
  from.y=can.bodyHull.top*1.6+.35; to.y=can.bodyHull.bottom*1.6-.25;
  assert.equal(can.touch(from,to,half,heading,.10,{slam:{}}),'slam');
  assert.ok(can.flattened && height()<.19,'slamming a tipped can flattens it against the ground');
  assert.ok(to.y>=can.bodyHull.top*1.6-.02,'rider stays above the flattened metal');
  run(180);
  const before=centre(),token={},crushes=events.filter(c=>c==='trashcanCrush').length;
  const spin=side({spin:token,reach:.8});
  assert.equal(spin.hit,'spin');
  can.touch(spin.from,spin.to.clone(),half,heading,1/60,{spin:token,reach:.8});
  assert.equal(events.filter(c=>c==='trashcanCrush').length,crushes+1);
  run(16);
  assert.ok(centre().y>before.y+.65 && centre().distanceTo(before)>2.4,'a spin throws the whole crushed shell into the air');
  run(360); assert.ok(!can.moving && height()<.24,'a spun pancake settles flat again');
  can.reset(); assert.deepEqual(position.array,original);
  assert.equal(can.damage,0); assert.ok(!can.flattened);
  assert.equal(side({riding:true},.2).hit,'trip','a fast head-on board hit trips');
  run(135,{killY:-5,raycastGround:()=>[]});
  assert.ok(!can.parts.body.visible && !can.parts.lid.visible);

  const placed=l.trashcans[0];
  for(let i=0;i<190;i++)tick({moveY:1});
  assert.ok(placed.damage>0,'the normal player step knocks and pushes the can');
  l.reset(false); assert.ok(placed.damage>0);
  l.reset(true); assert.equal(placed.damage,0);
  p.pos.set(3.9,2.45,-2.5);p.prevPos.copy(p.pos);p.state='air';p.grounded=false;p.vVel=-13;p.slamActive=true;p.slamHangT=0;
  for(let i=0;i<10;i++)tick({});
  assert.ok(placed.flattened,'a real body slam flattens the can');
  l.reset(true);p.respawn(l,true,true,{position:v(3.9,.08,-.4),heading});
  tick({spinPressed:true,spinHeld:true,moveY:1});
  for(let i=0;i<15;i++)tick({spinHeld:true,moveY:1});
  assert.ok(placed.bodyHull.bottom*1.6>.3,'the real spin attack launches the can');
  l.reset(true);p.respawn(l,true,true,{position:v(3.9,.08,.8),heading});
  p.freeSkate=p.skateOn=true;p.speed=18;
  let tripped=false;
  for(let i=0;i<28;i++){tick({moveY:1});tripped ||= p.isBailing && p.tripObstacle === placed.tripBounds;}
  assert.ok(tripped,'a mounted BoneMan actually bails over the moving can');
  console.log('Passed 1.6× scale, swept solid contact, stacked dents, moving and fallen shapes, flat slam, spin flight, trips, resets, and real player controls.');
}, {
  levelId: 'trashcan-test', source: () => ({
    v: 1, name: 'Trashcan test', spawn: [3.9, .08, 1.8], killY: -12,
    components: [
      {t: 'platform', p: [0, -.5, -30], s: [48, 1, 100]},
      {t: 'decor', dkind: 'trashcan', p: [3.9, 0, -2.5], yaw: -20},
      {t: 'gate', p: [0, 0, -70]},
    ],
  }),
  start: [3.9, .08, 1.8], heading:[0,0,-1]});
