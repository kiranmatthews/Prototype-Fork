import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ server, THREE, Level, player, CONST }) => {
  const { icePlatform } = await server.ssrLoadModule('/src/surfaceBehavior.ts');
  const { surfaceBoundaryEdges } = await server.ssrLoadModule('/src/surfaceEdges.ts');
  const bend = [[0,0,20],[0,0,-20],[0,0,-60],[40,0,-60],[80,0,-60]].map(p => ({ t:'camnode', p }));
  const cases = [
    ['plain', {}], ['rotated', { yaw: 37 }], ['ice', { slip: true }],
    ['at 75 degrees', { yaw: 75 }], ['just inside cutoff', { yaw: 74.9 }], ['past cutoff', { yaw: 75.1 }],
    ['eastbound zone over north-south lane', {}, 'x', [...bend, { t:'zone', p:[0,0,0], s:[30,1,30], dir:'E' }]],
    ['curved course entrance', {}, 'z', bend],
    ['curved course after turn', { p:[50,-.5,-60] }, 'x', bend],
    ['westbound lane', {}, 'x', [[40,0,0],[0,0,0],[-40,0,0]].map(p => ({t:'camnode',p}))],
    ['race guide without camera nodes', {}, 'x', [], {railNavigation:{line:[[-40,0,0,12],[40,0,0,12]]}}],
    ['upper deck of a crossing', {p:[0,19.5,0]}, 'x', [[0,0,40],[0,0,-40],[-60,10,-60],[-60,20,0],[60,20,0]].map(p => ({t:'camnode',p}))],
    ['ice opt-in', { slip: true, edgeGrinding: true }],
    ['ice helper', icePlatform([0, 0, 0], [8, 1, 12])],
  ];
  let catches = 0;
  for (const [name, fields, axis = 'z', route = [], navigation = {}] of cases) for (const disabled of [false, true]) {
    const platform = { t: 'platform', p: [0, -.5, 0], s: [8, 1, 12], ...fields,
      ...(disabled ? { edgeGrinding: false } : {}) };
    const data = { v: 1, name, spawn: [0, .1, 0], killY: -20, ...navigation, components: [platform, ...route,
      { t: 'gate', p: [0, 0, -5] }] };
    const scene = new THREE.Scene();
    const level = new Level(scene, { id: '__edge_grinding', name, data });
    try {
      scene.updateMatrixWorld(true);
      const mesh = level.groundMeshes.find(m => m.userData.editorIdx === 0);
      assert.ok(mesh, name);
      const edges = surfaceBoundaryEdges(mesh);
      assert.ok(edges.length >= 4, `${name}: missing surface boundary`);
      if (disabled) assert.equal(level.surfaceEdgeRails.length, 0, `${name}: explicit opt-out ignored`);
      else for (const [a, b] of edges) {
        const midpoint = a.clone().lerp(b, .5); midpoint.y += .05;
        const delta = b.clone().sub(a);
        const angle = Math.acos(Math.abs(delta[axis]) / Math.hypot(delta.x, delta.z)) * 180 / Math.PI;
        const expected = angle < 75 - 1e-6;
        assert.equal(level.surfaceEdgeRails.some(r => r.closest(midpoint).distance < 1e-4),
          expected, `${name}: boundary at ${angle} degrees to route`);
        if (!expected && name === 'plain') {
          const position = midpoint.clone(); position.y += .15;
          player.respawn(level, true, true, { position, heading: delta.normalize() });
          player.freeSkate = player.airFromSkate = true;
          player.state = 'air'; player.grounded = false; player.speed = 8; player.vVel = 0;
          player.step(CONST.fixedStep, makeInput({ grindHeld:true, grindPressed:true }), level);
          assert.notEqual(player.state, 'grind', 'approaching along a crosswise lip cannot catch it');
        }
      }
      assert.equal(level.rails.length, 0, `${name}: edges must not become physical bars`);
      const captured = level.captureData();
      assert.equal(captured.components[0].edgeGrinding, platform.edgeGrinding);
      assert.equal(captured.components.filter(c => c.t === 'rail').length, 0);
      if (disabled) continue;
      // Every eligible long edge must accept the production player's grind input.
      for (const rail of level.surfaceEdgeRails.filter(r => r.totalLength > 3 && r.points.every(p => p.y > -.1))) {
        const heading = rail.tangentAt(rail.totalLength / 2);
        const position = rail.pointAt(rail.totalLength / 2).add(new THREE.Vector3(0, .15, 0));
        player.respawn(level, true, true, { position, heading });
        player.freeSkate = player.airFromSkate = true;
        player.state = 'air'; player.grounded = false; player.speed = 8; player.vVel = 0;
        const input = makeInput({ grindHeld: true, grindPressed: true });
        player.step(CONST.fixedStep, input, level);
        assert.equal(player.state, 'grind', `${name}: failed real grind catch`);
        assert.equal(player.grindRail, rail, `${name}: caught a different edge`);
        assert.equal(player.isBailing, false);
        catches++;
      }
    } finally { level.dispose(); }
  }
  assert.equal(icePlatform([0, 0, 0], [4, 1, 8], { edgeGrinding: true }).edgeGrinding, true);
  assert.equal(icePlatform([0, 0, 0], [4, 1, 8], { edgeGrinding: false }).edgeGrinding, false);
  const exception = new Level(new THREE.Scene(), { id:'__crosswise_rail', name:'Authored crossing', data:{
    v:1, name:'Authored crossing', spawn:[0,.1,0], killY:-20, components:[
      {t:'platform',p:[0,-.5,0],s:[12,1,16]},
      {t:'rail',p:[0,.05,8],len:12,yaw:90,invisible:true},
      {t:'gate',p:[0,0,-6]},
    ]}});
  try {
    const cross = exception.rails[0];
    const position = cross.pointAt(cross.totalLength/2); position.y += .15;
    player.respawn(exception,true,true,{position,heading:cross.tangentAt(0)});
    player.freeSkate = player.airFromSkate = true;
    player.state='air'; player.grounded=false; player.speed=8; player.vVel=0;
    player.step(CONST.fixedStep,makeInput({grindHeld:true,grindPressed:true}),exception);
    assert.equal(player.grindRail,cross,'deliberately authored crosswise rail must still catch');
  } finally { exception.dispose(); }
  console.log(`PASS default/opt-out platform edges, ice authoring, capture, and ${catches} production Player catches.`);
});
