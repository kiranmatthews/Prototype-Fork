import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ server, Level, Player, scene, THREE, CONST }) => {
  const { SCHOOL_SOURCE_LEVEL } = await server.ssrLoadModule('/src/levels/school-source.ts');
  const level = new Level(scene, { id:'school-source', name:SCHOOL_SOURCE_LEVEL.name, data:SCHOOL_SOURCE_LEVEL });
  scene.updateMatrixWorld(true);
  const rider = new Player(scene);
  const rails = level.grindRails.filter(rail => rail.totalLength > 8 && Math.abs(rail.tangentAt(rail.totalLength / 2).y) < .3);
  const results = [];
  function approach(rail, direction, park) {
    level.skatepark = park;
    const t = rail.totalLength / 2;
    const heading = rail.tangentAt(t).multiplyScalar(direction).setY(0).normalize();
    const position = rail.pointAt(t).add(new THREE.Vector3(0,CONST.railRideHeight+.38,0));
    rider.rawInput = makeInput();
    rider.respawn(level,true,true,{position,heading});
    rider.pos.copy(position); rider.prevPos.copy(position); rider.camDir.copy(heading);
    rider.axisF.copy(heading); rider.axisL.set(-heading.z,0,heading.x);
    rider.freeSkate = rider.airFromSkate = true; rider.airGrav = 'board';
    rider.grounded = false; rider.groundHit = null; rider.state = 'air'; rider.vVel = -2; rider.speed = 12;
    for(let i=0;i<20;i++) {
      rider.step(CONST.fixedStep,makeInput({grindHeld:true,grindPressed:i===0}),level);
      if(rider.state==='grind') return {rail:level.grindRails.indexOf(rider.grindRail),direction:rider.grindDir,frame:i,speed:rider.grindVel};
    }
    return null;
  }
  try {
    assert.ok(rails.length>=6);
    // A measured line can be covered by another object or meet a second
    // rail halfway along. Compare every attempt, and count unobstructed
    // approaches that can actually be caught in both travel directions.
    for(const rail of rails) {
      const pair=[];
      for(const direction of [-1,1]) {
        const park = approach(rail,direction,true);
        const course = approach(rail,direction,false);
        assert.deepEqual(park,course,'The venue changed the School rail catch');
        if(park && park.rail===level.grindRails.indexOf(rail) && park.direction===direction) pair.push(park);
      }
      if(pair.length===2) results.push(...pair);
      if(results.length===12) break;
    }
    assert.equal(results.length,12,'Six measured School rails must support both approaches');
    if(process.env.SCHOOL_CATCH_ROUTES_REPORT) await writeFile(process.env.SCHOOL_CATCH_ROUTES_REPORT,JSON.stringify(results,null,2));
    console.log('PASS',results.length,'School rail approaches with shared capture, direction and entry speed.');
  } finally {level.dispose();}
});
