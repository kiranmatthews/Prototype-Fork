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
  const { setLegacyContactReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
  const { PIT_FALL_SECONDS } = await server.ssrLoadModule('/src/animation/pitFall.ts');
  const camera = new THREE.PerspectiveCamera(49,16/9,.1,400), rig = new CorridorCamera();
  const chase = camera.clone(), park = new ParkChaseCamera();
  const dt = CONST.fixedStep;
  const joint = id => p.animationRig.jointsById.get(id).node.getWorldPosition(new THREE.Vector3());
  const heading = id => p.animationRig.jointsById.get(id).node.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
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
  let deaths = 0, gameOvers = 0, fadeAt = 0;
  p.competitionMode = p.endlessDeaths = false;
  p.onDeath = () => { deaths++; fadeAt = p.deathPresentationDelay; };
  p.onGameOver = () => gameOvers++;
  const drop = (x, board=false, yaw=0) => {
    p.pos.set(x,0,-7);
    p.prevPos.copy(p.pos);
    p.state='air'; p.grounded=false;
    p.airFromSkate=p.freeSkate=p.skateOn=board; p.airGrav=board?'board':'foot';
    p.sidePose=p.skatePose=p.deckPose=board?1:0;
    p.visualYaw=yaw;
    p.axisF.set(-Math.sin(yaw),0,-Math.cos(yaw));
    p.axisL.set(-p.axisF.z,0,p.axisF.x);
    p.vVel=-1; p.speed=board?5:0;
    p.resetRenderInterpolation();
    let incoming;
    for (let i=0; i<120 && p.state==='air'; i++) {
      assert.notEqual(p.animationClipHint,'player.pit-fall','live air was preempted');
      incoming={facing:heading(board?'hips':'root'),head:joint('head').sub(p.pos)};
      tick();
    }
    return incoming;
  };
  p.respawn(level,true);
  p.lives=1;
  for (let i=0; i<10; i++) tick();
  drop(8);
  assert.ok(p.grounded && Math.abs(p.pos.y+5)<.01 && !deaths,'lower receiver lost');

  const checkFall = (board,yaw,legacy) => {
    const before=deaths, priorGameOvers=gameOvers;
    const incoming=drop(board ? -8 : 0,board,yaw);
    const start=p.pos.clone(), eye=camera.position.clone(), aim=camera.quaternion.clone();
    assert.equal(p.state,'dead');
    assert.equal(p.lives,0);
    assert.equal(deaths,before+1);
    assert.equal(fadeAt,legacy?CONST.deathWatchTime:PIT_FALL_SECONDS);
    assert.equal(p.respawnTimer,fadeAt+CONST.respawnDelay);
    assert.ok(board ? start.y > level.killY : start.y < level.killY);
    assert.equal(!!p.looseBoard,board,'mounted fall must shed its deck once');
    if (board) assert.ok(joint('head').sub(start).distanceTo(incoming.head)<.08,'ollie snapped upright on release');
    const checkHeading = () => assert.ok(heading(board?'hips':'root').angleTo(incoming.facing)<.1,'pit rotated the rider');
    const kicks=[], lengths=[];
    let frames=0;
    for (; frames<180 && p.state==='dead'; frames++) {
      const t=p.deathPresentationDiagnostics.elapsed * PIT_FALL_SECONDS / fadeAt;
      assert.equal(p.animationClipHint,'player.pit-fall');
      assert.ok(!p.grounded && !p.ragActive);
      assert.ok(eye.equals(camera.position) && aim.equals(camera.quaternion),'camera chased the plunge');
      checkHeading();
      if (t<.12) {
        p.applyRenderInterpolation(.5);
        checkHeading();
        p.restoreRenderPose();
      }
      if (t>.33 && t<.56) {
        assert.ok(Math.abs(p.pos.y-start.y-.64)<.06,'scramble lost height');
        const front=Math.sign(joint('kneeLeft').y-joint('kneeRight').y);
        if (front && kicks.at(-1)!==front) kicks.push(front);
      }
      if (t>.1 && t<.79) {
        for (const id of ['head','ankleLeft','ankleRight','wristLeft','wristRight']) {
          const v=joint(id).project(camera);
          assert.ok(Math.abs(v.x)<1 && Math.abs(v.y)<1,`${id} outside frame at ${t}`);
        }
      }
      if (t>.65 && t<.94) lengths.push(joint('kneeLeft').distanceTo(joint('ankleLeft')));
      if (t>1.06) {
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
    assert.deepEqual(kicks,[1,-1,1],'expected three quick alternating kicks');
    assert.equal(frames,legacy?133:110,'respawn moved to the wrong input tick');
    assert.equal(deaths,before+1,'a fall charged more than one life');
    assert.ok(Math.max(...lengths)>2*Math.min(...lengths),'no squeeze and stretch');
    if (!board) {
      assert.equal(p.state,'ride');
      assert.ok(p.pos.distanceTo(level.currentSpawn)<1);
      assert.notEqual(p.animationClipHint,'player.pit-fall');
      assert.equal(gameOvers,priorGameOvers,'spent reserve cancelled final attempt');
    } else {
      assert.equal(p.state,'gameover');
      assert.equal(gameOvers,priorGameOvers+1);
    }
  };
  for (const [yaw,stance,legacy] of [[0,-1,false],[-Math.PI/2,1,false],[.8,-1,true]]) {
    setLegacyContactReplay(legacy);
    p.respawn(level,true);
    p.lives=1;
    for (let i=0; i<10; i++) tick();
    checkFall(false,yaw,legacy);
    p.stance=stance;
    checkFall(true,yaw,legacy);
  }
  setLegacyContactReplay(false);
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
  assert.equal(fadeAt,CONST.deathWatchTime,'shortened a contact death');
  console.log('PASS pit headings on foot and both stances, lower landing, three kicks, held cameras, elastic exit, Classic lives, replay timing and contact death');
}, { levelEntry, animationScheme:'D' });
