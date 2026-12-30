import assert from 'node:assert/strict';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({THREE, server, Player, Level, scene, TUNING, CONST}) => {
  const {validSkateReference} = await server.ssrLoadModule('/src/skateReferenceData.ts');
  const {normalizeCustomLevelData} = await server.ssrLoadModule('/src/level.ts');
  const reference = {kind: 'thps1', metresPerUnit: .01808, stats: {ollie: 4, speed: 8, air: 8},
    railCapture: {origin: [0, 0, 0], axes: [-3, -2, -1]}};
  const tuning = JSON.stringify(TUNING);
  const data = {v: 1, name: 'Reference parameter fixture', skatepark: true, skateReference: reference,
    spawn: [0, .05, 100], killY: -30, components: [
      {t: 'platform', p: [0, -.5, 0], s: [600, 1, 600], edgeGrinding: false}, {t: 'gate', p: [250, 0, -250]},
    ]};
  for (const bad of [null, [], {...reference, kind: 'unknown'}, {...reference, extra: 1},
    {...reference, railCapture: {origin: [0, 0, 0], axes: [1, 2, -1]}},
    {...reference, metresPerUnit: '0.02'}, {...reference, metresPerUnit: 0}, {...reference, metresPerUnit: Infinity},
    {...reference, stats: {...reference.stats, air: 11}}, {...reference, stats: {...reference.stats, air: 3.5}},
    {...reference, stats: {speed: 8}}, {...reference, stats: {...reference.stats, mystery: 1}}]) {
    assert.equal(validSkateReference(bad), false);
    assert.equal(normalizeCustomLevelData({...data, skateReference: bad}), null);
  }
  assert.equal(normalizeCustomLevelData({...data, skatepark: false}), null);
  const normalized = normalizeCustomLevelData(JSON.parse(JSON.stringify(data))); assert.ok(normalized);
  const level = new Level(scene, {id: 'reference-fixture', name: data.name, data: normalized});
  level.update(0); scene.updateMatrixWorld(true);
  assert.deepEqual(level.captureData().skateReference, reference);
  assert.deepEqual(normalizeCustomLevelData(level.captureData()).skateReference, reference);
  try {
    const p = new Player(scene);
    const position = new THREE.Vector3(0,0,100), heading = new THREE.Vector3(0,0,-1);
    p.rawInput=makeInput(); p.respawn(level,true,true,{position,heading});
    p.pos.copy(position); p.prevPos.copy(position); p.camDir.copy(heading); p.axisF.copy(heading);
    p.freeSkate=true; p.speed=TUNING.cruiseSpeed; p.groundHit=p.queryGround(level);
    p.rideNormal.copy(p.groundHit.normal);
    for(let i=0;i<30;i++) p.step(CONST.fixedStep,makeInput({moveY:1,jumpHeld:true,jumpPressed:i===0}),level);
    p.step(CONST.fixedStep,makeInput({moveY:1,jumpReleased:true}),level);
    assert.equal(p.vVel,TUNING.ollieVelocity);
    assert.equal(JSON.stringify(TUNING),tuning);
    console.log('PASS metadata validation and round-trip, live shared board pop.');
  } finally { level.dispose(); }
});
