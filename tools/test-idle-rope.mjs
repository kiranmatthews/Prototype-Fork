import assert from 'node:assert/strict';
import {withSkateRuntime} from './jungle-cup-harness.mjs';
await withSkateRuntime(async({THREE,Level})=>{
  const level=new Level(new THREE.Scene(),{id:'sky',name:'Sky Bridge'});
  try{
    assert.ok(level.ropes.length>0);let updates=0;
    for(const rope of level.ropes){const update=rope.visual.update.bind(rope.visual);rope.visual.update=(...args)=>{updates++;return update(...args);};}
    for(let i=0;i<120;i++)level.update(1/60);
    assert.equal(updates,0,'idle ropes must not rewrite vertex buffers or rebuild grind paths');
    const rope=level.ropes[0],middle=Math.floor(rope.rest.length/2),y=rope.rest[middle].y;
    const ride=()=>{level.grindRope(rope.rail,rope.rest[middle]);level.update(1/60);};
    // A pair of ropes shares a spring chain. The solver substeps at 60 Hz.
    // Allow the same 3,000 ticks as the suspension test, stopping at rest.
    const settle=()=>{
      for(let i=0;i<200&&rope.bridge.physics.awake;i++)level.update(.25);
      assert.equal(rope.bridge.physics.awake,false);
      assert.equal(rope.state,'idle');assert.equal(rope.rail.points[middle].y,y,'last recovery tick restores the exact rest path');
    };
    for(let i=0;i<10;i++)ride();
    assert.ok(updates>=10);assert.ok(rope.rail.points[middle].y<y,'occupied rope still sags');
    settle();
    const settled=updates;for(let i=0;i<60;i++)level.update(1/60);assert.equal(updates,settled);
    for(let i=0;i<Math.ceil(rope.breakTime*60)+3;i++)ride();
    assert.equal(rope.state,'break');assert.equal(rope.rail.grindable,false);
    for(let i=0;i<Math.ceil((1.3+rope.regen)*60)+3;i++)level.update(1/60);
    assert.equal(rope.state,'idle');assert.equal(rope.rail.grindable,true);
    assert.ok(Math.abs(rope.rail.points[middle].y-y)<.01,'restrung line must meet the suspended deck');
    settle();
    // Bounds can be warmed while sagged, then a reset restores nodes with
    // the same first point. The cache must cover the resulting baked path.
    for(let i=0;i<10;i++)ride();
    rope.rail.distanceLowerBound(rope.rail.pointAt(rope.rail.totalLength));
    level.reset(true);
    for(let i=0;i<=50;i++)assert.equal(rope.rail.distanceLowerBound(rope.rail.pointAt(rope.rail.totalLength*i/50)),0,'reset path escaped cached rail bounds');
    console.log('PASS idle rope buffers, loaded sag, exact recovery, break collision, restring and warm-bound reset.');
  }finally{level.dispose();}
});
