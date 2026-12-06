import assert from 'node:assert/strict';

/** Drive the real archived fixed and draw callbacks at reproducible display
 * rates. Software GPU frame times are unrelated to the cadence under test. */
export async function checkShopifyRolling(page) {
  const result = await page.evaluate(() => {
    const {native, host} = window.shopifyBoneMan;
    const player = native.player;
    const controller = sim.ctrl;
    const Vector = player.pos.constructor;
    const SourceVector = controller.FootPosition.constructor;
    const fixed = host.fixedStep;
    // BoneMan moves in rider space, the park enlarged to his size. R brings a
    // length of his back to the park's metres; K takes a park length to his.
    const R = native.diagnostics.riderScale, K = 1 / R;
    const forward = new Vector(0, 0, 1);
    const renderedRoot = native.renderProxy.objects.get(player.group);
    const toSource = v => new SourceVector(v.x, v.y, -v.z);
    const fromSource = v => new Vector(v.x, v.y, -v.z);
    const plaza = new Vector(65, 7, -10);
    const start = position => {
      sim.teleported({x: position.x, y: position.y + host.bodyOffset, z: position.z, yawDeg: 0});
      player.axisF.copy(forward);
      player.axisL.set(forward.z, 0, -forward.x);
      player.state = 'ride';
      player.grounded = player.freeSkate = true;
      player.speed = 12;
      player.groundHit = player.queryGround(native.level, 0, 0, position.y * K + .5);
      player.pos.y = player.groundHit.y;
      player.rideNormal.copy(player.groundHit.normal);
      player.prevPos.copy(player.pos);
      player.resetRenderInterpolation();
      player.commitRenderStep(native.level);
    };

    const cameraFoot = new Vector();
    let phase = 0;
    const realAlpha = host.frameAlpha, realCameraUpdate = sim.cam.update;
    host.frameAlpha = () => phase / fixed;
    sim.cam.update = function(dt, foot, up, rotation) {
      cameraFoot.copy(fromSource(foot));
      return realCameraUpdate.call(this, dt, foot, up, rotation);
    };

    const run = pattern => {
      start(plaza);
      const startSteps = native.steps, speeds = [], reported = [];
      let previousDraw = null, maxCameraError = 0, frame = 0, elapsed = 0;
      let currentBody = player.pos.clone().multiplyScalar(R);
      currentBody.y += host.bodyOffset;
      const previousBody = currentBody.clone();
      phase = 0;
      while (elapsed < .5 - 1e-9) {
        const dt = Math.min(pattern[frame++ % pattern.length], .5 - elapsed);
        elapsed += dt;
        phase += dt;
        while (phase + 1e-9 >= fixed) {
          previousBody.copy(currentBody);
          sim.fixedUpdate();
          currentBody.copy(sim.rb.nextTranslation());
          phase = Math.max(0, phase - fixed);
          if (elapsed > .05) reported.push(controller.Speed);
        }
        const body = previousBody.clone().lerp(currentBody, phase / fixed);
        sim.update(dt, body, sim.rb.nextRotation());
        const drawn = new Vector().setFromMatrixPosition(renderedRoot.matrixWorld);
        if (elapsed > .05 && previousDraw) {
          speeds.push(drawn.distanceTo(previousDraw) / dt);
          maxCameraError = Math.max(maxCameraError, drawn.distanceTo(cameraFoot));
        }
        previousDraw = drawn;
      }
      return {steps: native.steps - startSteps, end: player.pos.toArray(), minSpeed: Math.min(...speeds),
        maxSpeed: Math.max(...speeds), reportedSpread: Math.max(...reported) - Math.min(...reported),
        stalls: speeds.filter(value => value < .001).length, maxCameraError};
    };

    try {
      const runs = [30, 60, 120].map(hz => run([1 / hz]));
      runs.push(run([1 / 144, 1 / 40, 1 / 72, 1 / 23]));

      // A large nearly level plaza triangle shares vertices with its side wall.
      // Its renderer normal leans ~47 degrees away from the actual top face.
      const seam = new Vector(61.6, 8.932, 52.9);
      start(seam);
      const support = player.groundHit;
      player.raycaster.set(seam.clone().multiplyScalar(K).add(new Vector(0, .4, 0)), new Vector(0, -1, 0));
      player.raycaster.far = 1;
      const intersection = player.raycaster.intersectObject(support.mesh, false)[0];
      const face = intersection.face.normal.clone().transformDirection(support.mesh.matrixWorld);
      const shading = intersection.normal.clone().transformDirection(support.mesh.matrixWorld);
      const sourceProbe = controller.probeGround.call({heading: toSource(forward), castProbe: controller.castProbe.bind(controller)},
        toSource(intersection.point.clone().multiplyScalar(R)), toSource(face));
      if (!sourceProbe.found) throw new Error('Shopify lost the centre of the plaza seam');
      const degrees = 180 / Math.PI;
      const wheelError = support.normal.angleTo(fromSource(sourceProbe.normal)) * degrees;
      const seamTilt = support.normal.angleTo(face) * degrees;
      const shadingTilt = shading.angleTo(face) * degrees;

      // Coast along the sloped plaza top into the neighbouring triangles.
      // Compare the physical ride plane to the face under the wheels while
      // the rider is moving, including the shared vertices beside the wall.
      forward.set(-1, 0, 0);
      start(seam);
      let maxMovingTilt = 0, supportedSteps = 0;
      const triangles = new Set();
      // His own 12 m/s is slower across the park, so the same stretch of
      // plaza takes proportionally more steps.
      const coast = Math.round(25 * K);
      for (let i = 0; i < coast; i++) {
        sim.fixedUpdate();
        if (!player.grounded || player.state !== 'ride') continue;
        supportedSteps++;
        const mesh = player.groundHit.mesh;
        player.raycaster.set(player.pos.clone().add(new Vector(0, .2, 0)), new Vector(0, -1, 0));
        player.raycaster.far = .4;
        const hit = player.raycaster.intersectObject(mesh, false)[0];
        if (!hit) throw new Error('No plaza triangle under the moving board');
        triangles.add(hit.faceIndex);
        const physical = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
        maxMovingTilt = Math.max(maxMovingTilt, physical.angleTo(player.rideNormal) * degrees);
      }
      const seamTravel = player.pos.clone().multiplyScalar(R).distanceTo(seam);
      forward.set(0, 0, 1);

      // Same start, speed, collision map and half-second run using the original
      // rider. Shopify interpolates the two physical endpoints at each draw.
      controller.respawn(toSource(plaza), toSource(forward), toSource(forward.clone().multiplyScalar(12 * R)), true);
      controller.applySpawn();
      controller.standingOff = false;
      let current = fromSource(controller.FootPosition), previous = current.clone(), last = null, sourceStalls = 0;
      phase = 0;
      for (let i = 0; i < 60; i++) {
        phase += 1 / 120;
        while (phase + 1e-9 >= fixed) {
          previous.copy(current);
          controller.stepPhysics(fixed);
          controller.body.simulate(fixed);
          current = fromSource(controller.FootPosition);
          phase = Math.max(0, phase - fixed);
        }
        const drawn = previous.clone().lerp(current, phase / fixed);
        if (i > 5 && last && drawn.distanceTo(last) < 1e-6) sourceStalls++;
        last = drawn;
      }
      return {runs, sourceStalls, wheelError, seamTilt, shadingTilt, scale: R, coast,
        supportedSteps, seamTravel, triangles: triangles.size, maxMovingTilt};
    } finally {
      host.frameAlpha = realAlpha;
      sim.cam.update = realCameraUpdate;
      sim.teleported({x: plaza.x, y: plaza.y + host.bodyOffset, z: plaza.z, yawDeg: 90});
    }
  });
  for (const run of result.runs) {
    assert.equal(run.steps, 30, 'each replay covers exactly 30 native ticks');
    assert.equal(run.stalls, 0, 'the rendered rider advances on every moving frame');
    // He coasts at 12 m/s of his own, which the park sees at his scale.
    assert.ok(run.minSpeed > 11 * result.scale && run.maxSpeed < 12.1 * result.scale, `rendered coast speed: ${JSON.stringify(run)}`);
    assert.ok(run.reportedSpread < .5 * result.scale, 'the 50 Hz host sees the actual coasting velocity');
    assert.ok(run.maxCameraError < 1e-4, 'the camera follows the drawn foot pose');
    assert.deepEqual(run.end, result.runs[0].end, 'display rate cannot move the end of the coast');
  }
  assert.equal(result.sourceStalls, 0);
  assert.ok(result.supportedSteps === result.coast && result.seamTravel > 4 && result.triangles >= 2,
    `coasting beside the coping must stay on the plaza: ${JSON.stringify(result)}`);
  assert.ok(result.maxMovingTilt < 5, `plaza rolling tilt: ${result.maxMovingTilt} degrees`);
  assert.ok(result.shadingTilt > 35 && result.seamTilt < 1 && result.wheelError < .01,
    `coast on the measured physical support: ${JSON.stringify(result)}`);
  return result;
}
