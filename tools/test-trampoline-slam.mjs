import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const data = {v:1, name:'Spring slam', spawn:[-10,1,0], killY:-100, hugeDropBail:false, components:[
  {t:'platform', p:[0,-.5,0], s:[170,1,180]},
  {t:'trampoline', p:[0,.5,0], s:[6,.5,6], bounce:19.56, legacyBounce:16, amp:1.4},
  {t:'mover', p:[35,2,0], s:[6,.6,6], axis:'x', amp:1.6, period:5, spin:20, bounce:22, legacyBounce:16},
  {t:'gate', p:[0,0,-80]},
]};

await withSkateRuntime(async ({player:p, level, Level, scene, THREE, CONST}) => {
  const marine = structuredClone(data);
  marine.name = 'Bonus: Springtide Skippers';
  marine.components[1] = {t:'trampoline', p:[0,4,0], s:[24,.6,24], bounce:48};
  marine.components[2] = {t:'mover', p:[40,2,0], s:[16,.6,16], axis:'x', amp:2, period:5, spin:25, bounce:52};
  const coast = new Level(scene, {id:'__marine_slam', name:marine.name, data:marine});
  scene.updateMatrixWorld(true);
  const up = new THREE.Vector3(0,1,0);
  const point = id => p.animationRig.jointsById.get(id).node.getWorldPosition(new THREE.Vector3());
  p.competitionMode = false;
  const dt = CONST.fixedStep;
  function run(world, moving, height, held, steer) {
    p.enterLevel(world.id);
    const mesh = world.groundMeshes.find(m => m.userData.trampolineBounce && (m.position.x > 20) === moving);
    const start = mesh.position.clone();
    const top = start.y + mesh.geometry.parameters.height / 2;
    start.y = top + height;
    p.respawn(world, true, false, {position:start, heading:new THREE.Vector3(0,0,-1)});
    p.state = 'air';
    p.grounded = p.freeSkate = p.airFromSkate = false;
    p.airGrav = 'foot';
    p.vVel = -1;
    p.speed = 0;
    p.walkVelocity.set(0,0,0);
    const id = p.trampolineLaunchId;
    let pitch, last, contact = 0, lowest = Infinity, previousClip, frames = 0, recovered = false;
    for (let f=0; f<240; f++) {
      const input = makeInput({grabPressed:f===0, grabHeld:f<2, jumpHeld:held && p.trampolineLaunchId===id,
        moveY:steer && p.trampolineLaunchId>id ? 1 : 0});
      p.rawInput = input;
      p.step(dt,input,world);
      world.update(dt);
      p.commitRenderStep(world);
      p.applyRenderInterpolation(1);
      const clip = p.animationClipHint;
      const count = p.trampolineLaunchId - id;
      if (count === 1) {
        assert.ok(!p.grounded && !p.isBailing && !p.slamActive && !p.slamFlatT, 'entered floor slam recovery');
        assert.equal(p.launchSomersaultProgress, null, 'steering added a second rotation');
        if (frames === 0) {
          assert.equal(previousClip, 'player.slam');
          assert.equal(clip, 'player.launch-slam');
          assert.equal(p.vVel, mesh.userData.trampolineBounce * mesh.userData.trampolineHeldMult,
            held ? 'slam stacked with held Jump' : 'slam missed the held-Jump boost');
        }
        if (clip === 'player.launch-slam') {
          assert.ok(!recovered);
          p.group.updateMatrixWorld(true);
          const hips = point('hips'), axis = point('chest').sub(hips);
          const angle = Math.atan2(axis.z,axis.y);
          if (!frames) pitch = last = angle;
          const step = Math.atan2(Math.sin(angle-last), Math.cos(angle-last));
          assert.ok(Math.abs(step) < .46, 'torso snapped through the turn');
          pitch += step;
          last = angle;
          frames++;
          lowest = Math.min(lowest,p.renderPosition.y-top);
          if (p.renderPosition.y < top && Math.abs(pitch + Math.PI/2) < .16) {
            const gap = p.interactionMeasure.sampledPlaneDistance(p.riderG,up,p.group.position);
            if (gap > -.03 && gap < .08 && hips.y-p.renderPosition.y < .4) contact++;
          }
        } else if (!recovered) {
          assert.equal(clip,'player.launch-rise');
          assert.ok(p.vVel > 0 && contact >= 2 && lowest < -.12, 'missed the belly-first depression');
          assert.ok(Math.abs(pitch + 2*Math.PI) < .65, 'did not finish the forward turn upright');
          recovered = true;
        }
      }
      previousClip = clip;
      p.restoreRenderPose();
      if (count === 2) {
        assert.equal(clip,'player.launch-rise','next ordinary contact repeated the slam');
        assert.equal(p.vVel, mesh.userData.trampolineBounce, 'slam boost carried into the next bounce');
        return;
      }
      if (recovered && (steer || moving || world===coast) && p.vVel<=0) return;
    }
    assert.fail('missing launch or linked bounce');
  }
  try {
    run(level,false,4,false,false);
    run(level,false,.35,true,true);
    run(level,true,3,false,false);
    run(coast,false,9,false,false);
    run(coast,true,5,true,true);
    console.log('PASS trampoline belly contact, single forward turn, rise and ordinary next bounce');
  } finally {
    coast.dispose();
  }
}, {levelEntry:{id:'__slam',name:data.name,data}, animationScheme:'D'});
