import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// Three identical drops. One can land, one hits the kill plane, and one
// hits an invisible authored volume well before the plane.
const levelEntry = { id: 'pit-timing', name: 'Pit timing', data: {
  v: 1, name: 'Pit timing', spawn: [0,.2,4], killY: -12, components: [
    {t:'platform', p:[0,-.5,4], s:[4,1,4], edgeGrinding:false},
    {t:'platform', p:[8,-5.5,-10], s:[4,1,10], edgeGrinding:false},
    {t:'pit', p:[-8,-4,-10], s:[6,1,12], invisible:true},
    {t:'gate', p:[15,1,10]},
  ],
} };

await withSkateRuntime(async ({ player:p, level, CONST, THREE, server }) => {
  const { CorridorCamera } = await server.ssrLoadModule('/src/corridorCamera.ts');
  const { ParkChaseCamera } = await server.ssrLoadModule('/src/parkChaseCamera.ts');
  const camera = new THREE.PerspectiveCamera(49,16/9,.1,400), rig = new CorridorCamera();
  const chase = camera.clone(), park = new ParkChaseCamera();
  const dt = CONST.fixedStep;
  const joint = id => p.animationRig.jointsById.get(id).node.getWorldPosition(new THREE.Vector3());
  const tick = (input=makeInput(), draw=true) => {
    p.beginFixedStep();
    park.beforeStep(p);
    p.step(dt, input, level);
    park.afterStep(p);
    level.update(dt);
    p.commitRenderStep(level);
    if (!draw) return;
    p.applyRenderInterpolation(1);
    rig.update(camera, p, level, dt);
    camera.updateMatrixWorld();
    if (p.state!=='dead' && p.state!=='gameover') {
      park.update(chase,dt,p.renderPosition,p,level,{lookX:0,lookY:0,...input},1);
      chase.updateMatrixWorld();
    }
    p.restoreRenderPose();
  };
  let deaths = 0, gameOvers = 0;
  p.competitionMode = p.endlessDeaths = false;
  p.onDeath = () => deaths++;
  p.onGameOver = () => gameOvers++;
  const drop = (x, board=false) => {
    p.pos.set(x,0,-7);
    p.prevPos.copy(p.pos);
    p.state='air'; p.grounded=false;
    p.airFromSkate=p.freeSkate=board; p.airGrav=board?'board':'foot';
    p.vVel=-1; p.speed=board?5:0;
    p.resetRenderInterpolation();
    for (let i=0; i<120 && p.state==='air'; i++) {
      assert.notEqual(p.animationClipHint,'player.pit-fall','live air was preempted');
      tick();
    }
  };
  p.respawn(level,true);
  p.lives=1;
  for (let i=0; i<10; i++) tick();
  drop(8);
  assert.ok(p.grounded && Math.abs(p.pos.y+5)<.01 && !deaths,'lower receiver lost');

  for (const board of [false,true]) {
    drop(board ? -8 : 0,board);
    const start=p.pos.clone(), eye=camera.position.clone(), aim=camera.quaternion.clone();
    assert.equal(p.state,'dead');
    assert.equal(p.lives,0);
    assert.equal(deaths,board ? 2 : 1);
    assert.equal(p.deathPresentationDelay,CONST.deathWatchTime);
    assert.ok(board ? start.y > level.killY : start.y < level.killY);
    assert.equal(!!p.looseBoard,board,'mounted fall must shed its deck once');
    const kicks=[], lengths=[];
    for (let i=0; i<180 && p.state==='dead'; i++) {
      const t=p.deathPresentationDiagnostics.elapsed;
      assert.equal(p.animationClipHint,'player.pit-fall');
      assert.ok(!p.grounded && !p.ragActive);
      assert.ok(eye.equals(camera.position) && aim.equals(camera.quaternion),'camera chased the plunge');
      if (t>.33 && t<.93) {
        assert.ok(Math.abs(p.pos.y-start.y-.64)<.06,'scramble lost height');
        const front=Math.sign(joint('kneeLeft').y-joint('kneeRight').y);
        if (front && kicks.at(-1)!==front) kicks.push(front);
      }
      if (t>.1 && t<1.1) {
        for (const id of ['head','ankleLeft','ankleRight','wristLeft','wristRight']) {
          const v=joint(id).project(camera);
          assert.ok(Math.abs(v.x)<1 && Math.abs(v.y)<1,`${id} outside frame at ${t}`);
        }
      }
      if (t>1 && t<1.31) lengths.push(joint('kneeLeft').distanceTo(joint('ankleLeft')));
      if (t>1.43) {
        for (const id of ['head','wristLeft','wristRight']) assert.ok(joint(id).project(camera).y < -1);
        const before=p.pos.clone(), view=chase.position.clone();
        p.applyRenderInterpolation(1);
        p.presentPitExit(chase,1);
        for (const id of ['head','wristLeft','wristRight']) assert.ok(joint(id).project(chase).y < -1, 'park shot kept the plunge in view');
        p.restoreRenderPose();
        assert.ok(before.equals(p.pos) && before.equals(p.group.position) && view.equals(chase.position));
      }
      tick(makeInput({jumpPressed:true,spinPressed:true,moveX:1}));
    }
    assert.ok(kicks.length>=6,'no alternating high knees');
    assert.ok(Math.max(...lengths)>2*Math.min(...lengths),'no squeeze and stretch');
    if (!board) {
      assert.equal(p.state,'ride');
      assert.ok(p.pos.distanceTo(level.currentSpawn)<1);
      assert.notEqual(p.animationClipHint,'player.pit-fall');
      assert.equal(gameOvers,0,'spent reserve cancelled final attempt');
    }
  }
  assert.equal(p.state,'gameover');
  assert.equal(gameOvers,1);
  assert.equal(deaths,2);
  // Six physics steps between renders can put the kill plane a full screen
  // below the last shot. Only the drawn root may compensate for that lag.
  p.respawn(level,true);
  p.state='air'; p.grounded=false; p.vVel=-CONST.maxFallSpeed;
  p.pos.set(0, level.killY + 7 * CONST.maxFallSpeed * dt + .5, -7); p.prevPos.copy(p.pos);
  tick();
  tick();
  for (let i=0; i<6; i++) tick(makeInput(),false);
  assert.equal(p.animationClipHint,'player.pit-fall');
  const root=p.pos.clone();
  p.applyRenderInterpolation(1);
  assert.ok(p.group.position.y > root.y + 3,'scramble started below the held frame');
  assert.ok(Math.abs(joint('head').project(camera).y)<1);
  p.restoreRenderPose();
  assert.ok(p.pos.equals(root) && p.group.position.equals(root));
  p.respawn(level,true);
  p.state='air'; p.grounded=false; p.vVel=-5;
  p.die('contact');
  assert.equal(p.animationClipHint,'player.death','airborne contact was mistaken for a pit');
  console.log('PASS pit falls on foot and mounted, lower landing, held framing, elastic exit, final attempt and contact death');
}, { levelEntry, animationScheme:'D' });
