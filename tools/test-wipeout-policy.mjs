import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, Player, Level, CONST }) => {
  const { selectWipeoutStyle } = await server.ssrLoadModule('/src/character/wipeoutPolicy.ts');
  const { CrackedDisplay } = await server.ssrLoadModule('/src/crackedDisplay.ts');
  globalThis.Image.prototype.decode ??= () => Promise.resolve(); // (the headless DOM's images never load)
  const boundaries = [['wall', 18], ['trip', 16], ['rail', 16], ['landing', 22]];
  for (const cause of ['balance', 'wall', 'trip', 'rail', 'landing', 'pvp', 'contact', 'pit', 'water', 'blast', 'crush', 'flick']) {
    for (const impact of [0, 16, 18, 22, 100, NaN])
      assert.equal(selectWipeoutStyle(cause, impact, false), null, `${cause}/${impact} detached a nonfatal body`);
  }
  for (const cause of ['balance', 'wall', 'trip', 'rail', 'landing', 'pvp', 'contact', 'pit', 'water', 'flick'])
    assert.equal(selectWipeoutStyle(cause, 100, true), null);
  assert.equal(selectWipeoutStyle('blast', 0, true), 'blast');
  assert.equal(selectWipeoutStyle('crush', 0, true), 'crush');
  const scene = new THREE.Scene(), level = new Level(scene, { id: 'wipeout-policy', name: 'Wipeout policy', data: {
    v: 1, name: 'Wipeout policy', spawn: [0, .04, 0], killY: -30,
    components: [{ t: 'platform', p: [0, -.5, 0], s: [100, 1, 100], edgeGrinding: false },
      { t: 'gate', p: [35, 0, -40] }],
  } });
  const p = new Player(scene), input = makeInput({}); p.rawInput = input;
  const reset = () => {
    p.respawn(level, true); p.invulnTimer = p.uberTimer = 0; p.lives = 5;
    scene.updateMatrixWorld(true); p.step(CONST.fixedStep, input, level);
  };
  const active = () => !!p.breakApartDiagnostics?.active;
  const tick = () => p.step(CONST.fixedStep, input, level);
  // A boss's flick keeps the body whole and, once the game asks (main's onDeath), sends it at the lens: face
  // first onto the glass, its skull about two thirds of the frame's height and its hands flat either side,
  // the face flattened there (the head alone, never the whole skeleton), held, then down and out of the
  // frame. The crack's knock on the camera leaves the face where it is under the crack, and the hands stay on
  // the glass as the face flattens. Nothing comes within the lens's near plane, and the flattening is gone
  // once he is back.
  const flickAtTheLens = () => {
    const camera = new THREE.PerspectiveCamera(24, 16 / 9, .1, 500);
    camera.position.set(0, 9, 60); camera.lookAt(0, 1, 0); camera.updateMatrixWorld(true);
    const view = camera.getWorldDirection(new THREE.Vector3());
    const eye = camera.position.clone(), aim = camera.quaternion.clone(), crack = new CrackedDisplay(true);
    p.cam = camera; // (as main sets it: the shot a pause holds a body on the lens to)
    // (the shot as its owner places it every frame, a boss's held one, before the crack knocks it)
    const shoot = () => { camera.position.copy(eye); camera.quaternion.copy(aim); camera.updateMatrixWorld(true); };
    reset(); p.die('contact'); tick();
    assert.equal(p.beginLensRun(camera.position, view), null, 'only a flick flies at the lens');
    reset();
    const joints = new Map(); p.bodyGroup.traverse(o => { if (o.name && !joints.has(o.name)) joints.set(o.name, o); });
    const mount = joints.get('head-presentation'), rest = mount.scale.clone(), skullMeshes = [];
    const skull = joints.get('meshy-head-surface'), ordinaryFace = skull.material;
    let face, disposed = false;
    mount.traverseVisible(o => { if (o.isMesh && !o.userData.characterRenderProxy) skullMeshes.push(o); });
    assert.ok(skullMeshes.length, 'no skull drawn on the head mount');
    p.die('flick'); tick();
    assert.equal(active(), false, 'a flick detached pieces'); assert.equal(p.breakApart, null, 'a flick allocated debris');
    assert.equal(p.state, 'dead'); assert.equal(p.lives, 4);
    const run = p.beginLensRun(camera.position, view);
    assert.ok(run, 'a flick death should fly at the lens');
    assert.equal(p.beginLensRun(camera.position, view), null, 'a second lens run for one death');
    p.holdDeathPresentation(run.watchSeconds);
    crack.begin(run, camera);
    const v = new THREE.Vector3(), depth = o => o.getWorldPosition(v).sub(camera.position).dot(view);
    const screen = o => o.getWorldPosition(v).project(camera);
    const fill = () => {
      let low = Infinity, high = -Infinity;
      for (const mesh of skullMeshes) {
        const position = mesh.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).project(camera);
          low = Math.min(low, v.y); high = Math.max(high, v.y);
        }
      }
      return (high - low) / 2;
    };
    // The nearest any of these meshes comes to the lens, along its view.
    const front = meshes => {
      let near = Infinity;
      for (const mesh of meshes) {
        const position = mesh.geometry.attributes.position;
        for (let i = 0; i < position.count; i++)
          near = Math.min(near, mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).sub(camera.position).dot(view));
      }
      return near;
    };
    const gloveMeshes = [];
    for (const side of ['left', 'right']) joints.get(`wrist-${side}`).traverseVisible(o => {
      if (o.isMesh && !o.userData.characterRenderProxy && o.geometry.attributes.position) gloveMeshes.push(o);
    });
    assert.ok(gloveMeshes.length, 'no gloves drawn on the wrists');
    // How far behind the face's front the gloves' fronts are (metres; less than nothing: in front of it).
    const gloves = () => front(gloveMeshes) - front(skullMeshes);
    const box = new THREE.Box3();
    const nearest = () => {
      let near = Infinity;
      for (const o of joints.values()) near = Math.min(near, depth(o));
      p.bodyGroup.traverseVisible(o => {
        if (!o.isMesh || o.isSkinnedMesh || o.userData.characterRenderProxy || !o.geometry.attributes.position) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z])
          near = Math.min(near, v.set(x, y, z).sub(camera.position).dot(view));
      });
      return near;
    };
    // Catch an arm floating clear of its rib cage in the close-up.
    const shirt = joints.get('meshy-torso-surface');
    function shoulderGap(side) {
      const centre = joints.get(`shoulder-${side}`).getWorldPosition(new THREE.Vector3());
      let nearest = Infinity;
      for (let i = 0; i < shirt.geometry.attributes.position.count; i++) {
        shirt.getVertexPosition(i, v).applyMatrix4(shirt.matrixWorld);
        nearest = Math.min(nearest, centre.distanceTo(v));
      }
      return nearest;
    }
    const seen = { near: Infinity, wander: [], gloves: [], caught: false, peeled: false };
    const wristHeight = side => screen(joints.get(`wrist-${side}`)).y;
    const centre = joints.get('socket-head-visual-center');
    for (let i = 0; i < 600 && p.state === 'dead'; i++) {
      // (as main draws a frame: the shot, the crack's knock on it, and the body held to the shot as drawn)
      tick(); p.commitRenderStep(level); shoot(); crack.frame(camera); p.holdLensRunToShot(camera, 1); p.group.updateMatrixWorld(true);
      seen.near = Math.min(seen.near, nearest());
      const age = run.hitAge;
      if (p.state === 'dead') {
        assert.notEqual(skull.material, ordinaryFace, 'facial acting must leave the shared head alone');
        if (!face) {
          const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
          skull.material.onBeforeCompile(shader);
          face = shader.uniforms.lensFace.value;
          skull.material.addEventListener('dispose', () => { disposed = true; });
        }
        if (!run.hit && run.duration - run.elapsed < .15 && face.x > .5 && face.w > .8) seen.gasp = true;
        if (run.hit && age < .04 && face.x < .05 && Math.min(face.y, face.z) > .95) seen.clenched = true;
        if (run.hit && age > .7 && face.x > .2 && Math.abs(face.y - face.z) > .2) seen.slack = true;
      }
      if (run.hit && !seen.hit) {
        seen.hit = { elapsed: run.elapsed, duration: run.duration, depth: depth(centre), stop: run.stop, fill: fill(),
          centre: screen(centre).toArray().slice(0, 2) };
        seen.hands = ['left', 'right'].map(side => screen(joints.get(`wrist-${side}`)).toArray().slice(0, 2));
        seen.hips = screen(joints.get('hips')).y;
      }
      if (run.hit && age >= .05 && !seen.flat) {
        seen.flat = { x: mount.scale.x / rest.x, y: mount.scale.y / rest.y, z: mount.scale.z / rest.z };
        const gaps = ['left', 'right'].map(shoulderGap);
        assert.ok(Math.max(...gaps) < .056, `a shoulder came loose on the glass: ${gaps}`);
      }
      if (run.hit && age >= .45 && !seen.held) seen.held = { fill: fill(), centre: screen(centre).toArray().slice(0, 2),
        x: mount.scale.x / rest.x, z: mount.scale.z / rest.z };
      if (run.hit && age <= .2) seen.wander.push(screen(centre).toArray().slice(0, 2));
      if (run.hit && age <= .5) seen.gloves.push(gloves());
      // On the slide one hand catches. While it holds, the other
      // already slips. The very last fingers should then lift free.
      if (run.hit && age > .5 && age < 1.4) {
        const left = wristHeight('left'), right = wristHeight('right');
        const leftDigits = p.gloveLeft.fingers, rightDigits = p.gloveRight.fingers;
        if (rightDigits.outer.proximal.rotation.x > .26 && leftDigits.outer.proximal.rotation.x < .035)
          seen.oneLoose = true;
        if (seen.oneLoose && leftDigits.outer.proximal.rotation.x > leftDigits.index.proximal.rotation.x + .12)
          seen.lastFinger = true;
        if (!seen.caught && Math.abs(left - seen.hands[0][1]) < .035 &&
          right < seen.hands[1][1] - .25 && Math.abs(gloves()) < .05) seen.caught = true;
        if (seen.caught && left < seen.hands[0][1] - .45 && gloves() > .09) seen.peeled = true;
      }
      if (run.hit && age >= 2 && !seen.slid) seen.slid = screen(centre).y;
      p.restoreRenderPose();
      assert.equal(skull.material, ordinaryFace, 'lens material outlived the draw');
      // A pause draws the last step's pose without the frame's interpolation: the face still on the glass.
      if (run.hit && age >= .3 && !seen.paused) {
        p.collapseRenderInterpolation(); p.group.updateMatrixWorld(true);
        seen.paused = screen(centre).toArray().slice(0, 2);
      }
    }
    const { hit, hands, flat, held } = seen;
    assert.ok(hit && held && flat && seen.slid !== undefined, `the flicked body never reached the lens: ${JSON.stringify(seen)}`);
    assert.ok(hit.duration >= .55 && hit.duration <= .9 && hit.elapsed - hit.duration < CONST.fixedStep + 1e-9,
      `the flight should take most of a second: ${JSON.stringify(hit)}`);
    assert.ok(Math.abs(hit.depth - hit.stop) < .15 * hit.stop, `the skull should land on the glass: ${JSON.stringify(hit)}`);
    assert.ok(Math.abs(hit.centre[0]) < .1 && hit.centre[1] > -.1 && hit.centre[1] < .25, `the face should land mid-frame: ${JSON.stringify(hit)}`);
    for (const f of [hit.fill, held.fill]) assert.ok(f >= .6 && f <= .8, `the skull should fill about two thirds of the frame: ${JSON.stringify(seen)}`);
    assert.ok(hands[0][0] > hit.centre[0] + .2 && hands[1][0] < hit.centre[0] - .2 && Math.min(hands[0][1], hands[1][1]) > seen.hips,
      `the hands should be up and either side of the face: ${JSON.stringify(seen)}`);
    assert.ok(flat.z < .8 && flat.x > 1.15 && flat.y >= 1, `the face should flatten on the glass: ${JSON.stringify(flat)}`);
    assert.ok(held.z > .75 && held.z < .95 && held.x > 1.03 && held.x < 1.2, `the face should settle a little flat: ${JSON.stringify(held)}`);
    assert.ok(Math.abs(held.centre[1] - hit.centre[1]) < .05, `the face should hold on the glass before it slides: ${JSON.stringify(seen)}`);
    const wander = Math.max(...seen.wander.map(([x, y]) => Math.hypot(x - held.centre[0], y - held.centre[1])));
    assert.ok(wander < .01, `the crack's knock should leave the face where it is under the crack: ${wander}`);
    const paused = Math.hypot(seen.paused[0] - held.centre[0], seen.paused[1] - held.centre[1]);
    assert.ok(paused < .02, `a pause should leave the face on the glass: ${JSON.stringify(seen.paused)} against ${held.centre}`);
    // The three drawings break in different places. Re-project that point
    // through the canvas transform, including the phone's extra headroom.
    const origins = [[.494, .535], [.639, .452], [.427, .666]];
    for (const [variant, [u, v]] of origins.entries()) {
      crack.variant = variant;
      crack.images[variant] = { complete: true, naturalWidth: 3840, naturalHeight: 2160 };
      for (const [width, height, landing] of [[1600, 900, .532], [856, 1852, .353], [768, 1024, .449]]) {
        const shift = new THREE.Vector2(), origin = new THREE.Vector2();
        let turn = 0, mark;
        crack.paintFrame({
          globalAlpha: 1, save() {}, restore() {}, fillRect() {},
          translate(x, y) { shift.set(x, y); }, rotate(angle) { turn = angle; },
          drawImage(_image, x, y, w, h) {
            assert.ok(Math.abs(w / h - 16 / 9) < 1e-6, 'the fracture stretched');
            mark = new THREE.Vector2(x + w * u, y + h * v).rotateAround(origin, turn).add(shift);
          },
        }, { width, height });
        assert.ok(Math.abs(mark.x / width - .5) < .002 && Math.abs(mark.y / height - landing) < .002,
          `crack ${variant} missed the nose at ${width}×${height}: ${mark.toArray()}`);
      }
    }
    const glass = [Math.min(...seen.gloves), Math.max(...seen.gloves)];
    assert.ok(glass[0] > -.03 && glass[1] < .05, `the gloves should stay on the glass beside the face: ${glass}`);
    assert.ok(seen.oneLoose && seen.lastFinger, 'the catching glove peels away last, index finger after the others');
    assert.ok(seen.caught && seen.peeled, 'one glove hangs on before both peel off the lens');
    assert.ok(seen.slid < -1, `the face should slide down out of the frame: ${seen.slid}`);
    assert.ok(seen.near > camera.near * 10, `the body came within the lens's near plane: ${seen.near}`);
    assert.notEqual(p.state, 'dead', 'the flicked rider never came back');
    assert.equal(p.lensRun, null, 'the lens run outlived the respawn');
    assert.ok(seen.gasp && seen.clenched && seen.slack, 'gasp, squeeze on impact and lose focus on the slide');
    assert.ok(disposed && !p.lensExpression, 'lens expression outlived the respawn');
    tick();
    assert.ok(mount.scale.distanceTo(rest) < 1e-6, `the flattened face outlived the respawn: ${mount.scale.toArray()}`);
    // A boss's held shot moves every frame: his stage sways under it and his blows shake it. Each step places
    // the body against the shot the frame before left, and each frame draws it between two steps and holds it to
    // the shot as drawn (as main does, after the crack's knock), so the face lands on its mark and stays there.
    const turn = new THREE.Quaternion(), tilt = new THREE.Euler(), drift = marks => {
      const mid = marks.reduce(([x, y], [a, b]) => [x + a / marks.length, y + b / marks.length], [0, 0]);
      return { off: Math.hypot(mid[0] - held.centre[0], mid[1] - held.centre[1]),
        spread: Math.max(...marks.map(([x, y]) => Math.hypot(x - mid[0], y - mid[1]))) };
    };
    const sway = k => {
      const t = k * CONST.fixedStep * 1.37; // (frames drawn at another rate than the steps)
      camera.position.copy(eye).add(v.set(.4 * Math.sin(t * 2.1) + .12 * Math.sin(t * 61.7),
        .3 * Math.cos(t * 1.7) + .1 * Math.sin(t * 47.1), .2 * Math.sin(t * 1.3)));
      camera.quaternion.copy(aim).multiply(turn.setFromEuler(tilt.set(.03 * Math.sin(t * 1.3), .03 * Math.sin(t * 1.1), .04 * Math.sin(t * 2.3))));
      camera.updateMatrixWorld(true);
    };
    reset(); p.die('flick'); tick(); sway(0);
    const swayed = p.beginLensRun(camera.position, camera.getWorldDirection(new THREE.Vector3()));
    p.holdDeathPresentation(swayed.watchSeconds); crack.begin(swayed, camera);
    const marks = { loose: [], held: [] };
    for (let i = 1; i < 600 && p.state === 'dead'; i++) {
      const alpha = (i % 4) / 4, onGlass = swayed.hit && swayed.hitAge >= .05 && swayed.hitAge <= .45;
      p.beginFixedStep(); tick(); p.commitRenderStep(level); p.applyRenderInterpolation(alpha);
      sway(i); crack.frame(camera);
      if (onGlass) marks.loose.push(screen(centre).toArray().slice(0, 2));
      p.holdLensRunToShot(camera, alpha);
      if (onGlass) marks.held.push(screen(centre).toArray().slice(0, 2));
      p.restoreRenderPose();
      // (a pause draws the last step's pose in a frame of its own, with the shot a frame on from where it was placed)
      if (swayed.hit && swayed.hitAge >= .3 && !marks.paused) { p.collapseRenderInterpolation(); marks.paused = screen(centre).toArray().slice(0, 2); }
    }
    assert.ok(marks.held.length > 10 && p.state !== 'dead', `the swayed run never held on the glass: ${marks.held.length}`);
    const swayLoose = drift(marks.loose), swayHeld = drift(marks.held);
    assert.ok(swayLoose.spread > .05, `the shot should move under the body as placed: ${JSON.stringify(swayLoose)}`);
    assert.ok(swayHeld.off < .02 && swayHeld.spread < .02,
      `a moving shot should leave the face on its mark under the crack: ${JSON.stringify({ swayHeld, swayLoose })}`);
    const swayPaused = Math.hypot(marks.paused[0] - held.centre[0], marks.paused[1] - held.centre[1]);
    assert.ok(swayPaused < .02, `a pause under a moving shot should leave the face on the glass: ${marks.paused} against ${held.centre}`);
    // A debug stop's warp (K or L) brings a flicked rider back without a respawn: the run ends with it, so he is
    // drawn where he stands, his face round again and his splat's joints as they were built.
    const stops = new Level(new THREE.Scene(), { id: 'wipeout-policy-stops', name: 'Wipeout policy stops', data: {
      v: 1, name: 'Wipeout policy stops', spawn: [0, .04, 0], killY: -30,
      components: [{ t: 'platform', p: [0, -.5, 0], s: [100, 1, 100], edgeGrinding: false },
        { t: 'checkpoint', p: [0, 0, -20] }, { t: 'gate', p: [35, 0, -40] }],
    } });
    const step = () => { p.step(CONST.fixedStep, input, stops); p.commitRenderStep(stops); };
    p.respawn(stops, true); p.invulnTimer = p.uberTimer = 0; scene.updateMatrixWorld(true); step();
    const shrugged = ['clavicle-left', 'clavicle-right'].map(name => joints.get(name));
    const built = shrugged.map(joint => joint.quaternion.clone());
    p.die('flick'); step(); shoot();
    const warped = p.beginLensRun(camera.position, view);
    p.holdDeathPresentation(warped.watchSeconds); crack.begin(warped, camera);
    for (let i = 0; i < 120 && !(warped.hit && warped.hitAge > .3); i++) { step(); shoot(); crack.frame(camera); }
    assert.ok(warped.hit && p.state === 'dead', 'the warped run never reached the glass');
    p.holdLensRunToShot(camera, .3); p.restoreRenderPose();
    assert.equal(p.warpCheckpoint(stops, 1), true, 'the debug stop did not warp');
    assert.ok(!p.lensExpression && skull.material === ordinaryFace, 'the warp left an expression on the skull');
    for (let i = 0; i < 3; i++) step();
    p.group.updateMatrixWorld(true);
    const after = { state: p.state, run: p.lensRun, drawn: p.group.position.distanceTo(p.pos), face: mount.scale.distanceTo(rest) };
    // (his shoulders a second on, where an animation runtime has drawn him back out of the death; the splat's
    // shrug would otherwise persist under a bare native controller)
    for (let i = 0; i < 60; i++) step();
    after.shrug = Math.max(...shrugged.map((joint, i) => joint.quaternion.angleTo(built[i])));
    assert.ok(after.state !== 'dead' && after.run === null && after.drawn < .5 && after.face < 1e-6 && after.shrug < .05,
      `the lens run outlived the warp: ${JSON.stringify({ ...after, run: !!after.run })}`);
    reset();
    // A run that sets no knock of its own (a chase boulder's) still throws the camera back the boulder's way.
    const boulder = { duration: 1, elapsed: 1.05, hit: true, hitAge: .05, watchSeconds: 9,
      cameraPosition: eye.clone(), cameraDirection: view.clone() };
    shoot(); crack.begin(boulder, camera); crack.frame(camera);
    const kick = 1.8 * (1 - Math.exp(-.05 * 48)) * Math.exp(-.05 * 4);
    assert.ok(Math.abs(camera.position.clone().sub(eye).dot(view) + kick) < 1e-9, 'a boulder run lost its kick');
    crack.dispose();
    p.cam = null;
    return { duration: +hit.duration.toFixed(3), stop: +hit.stop.toFixed(2), fill: +hit.fill.toFixed(3),
      heldFill: +held.fill.toFixed(3), wander: +wander.toFixed(3), gloves: glass.map(g => +g.toFixed(3)),
      nearest: +seen.near.toFixed(2), flat: +flat.z.toFixed(3), paused: +paused.toFixed(4),
      sway: { placed: +swayLoose.spread.toFixed(3), held: +swayHeld.spread.toFixed(4), off: +swayHeld.off.toFixed(4), paused: +swayPaused.toFixed(4) },
      warp: { drawn: +after.drawn.toFixed(3), shrug: +after.shrug.toFixed(4) } };
  };
  const evidence = [];
  try {
    for (const [cause, threshold] of boundaries) {
      reset(); p.speed = threshold; p.freeSkate = true;
      p.bail(threshold, cause); tick();
      assert.equal(active(), false, `${cause} must stay intact`);
      assert.equal(p.breakApart, null, `${cause} allocated a debris system`);
      assert.equal(p.state === 'dead', false); assert.equal(p.lives, 5);
      evidence.push({ cause, style: active() ? p.breakApartDiagnostics.style : 'intact' });
    }
    reset(); p.speed = 30; p.freeSkate = true; p.bail(); tick();
    assert.equal(active(), false, 'high-speed balance miss detached pieces');
    reset(); p.beginPvpKnockdown(5, 1); tick(); assert.equal(active(), false, 'PvP detached pieces');
    for (const cause of ['contact', 'pit', 'water']) {
      reset(); p.die(cause); tick(); assert.equal(active(), false, `${cause} should remain intact`);
    }
    evidence.push({ flick: flickAtTheLens() });
    // Real blast collision and invincibility, including the hanging path.
    for (const hanging of [false, true]) for (const protection of ['none', 'invulnerable', 'uber']) {
      reset();
      if (protection === 'invulnerable') p.invulnTimer = 1;
      if (protection === 'uber') p.uberTimer = 1;
      level.explosions.push({ center: new THREE.Vector3(0, .9, 0), radius: 4, t: CONST.blastGrow, safe: false });
      if (hanging) { p.state = 'hang'; p.hangHazards(level); } else p.blastCheck(level);
      level.explosions.length = 0;
      if (protection === 'none') {
        tick(); assert.equal(p.state, 'dead'); assert.equal(p.breakApartDiagnostics.style, 'blast');
        assert.equal(p.lives, 4); p.die('crush'); assert.equal(p.lives, 4, 'same death charged twice');
      } else { assert.notEqual(p.state, 'dead'); assert.equal(active(), false); }
      evidence.push({ blast: true, hanging, protection, state: p.state });
    }
    // Authoritative collision branch, same source and direction as the hazard.
    reset();
    level.stones.push({ box: new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1)) });
    p.collide(level); level.stones.length = 0; tick();
    assert.equal(p.state, 'dead'); assert.equal(p.breakApartDiagnostics.style, 'crush');
    reset();
    level.crushers.push({ crushing: true, box: new THREE.Box3(new THREE.Vector3(-1, .4, -1), new THREE.Vector3(1, 2, 1)) });
    p.collide(level); level.crushers.length = 0; tick();
    assert.equal(p.state, 'dead'); assert.equal(p.breakApartDiagnostics.style, 'crush');
    // A falling enemy uses ordinary contact. Only the environmental
    // crusher above requests a crush presentation.
    reset();
    const {EnemyMind}=await server.ssrLoadModule('/src/enemies/tactics.ts');
    const group=new THREE.Group(), mind=new EnemyMind();
    group.position.set(0,.5,0);
    const box=new THREE.Box3(new THREE.Vector3(-.8,.5,-.8),new THREE.Vector3(.8,1.85,.8));
    mind.contactBox.copy(box);mind.targetBox.copy(box);
    level.enemies.push({group,box,mind,alive:true,kind:'dropper',state:'drop',touchHurt:true});
    p.collide(level);level.enemies.length=0;tick();
    assert.equal(p.state,'dead','dropping block must hit');
    assert.equal(active(),false,'ordinary enemy contact must not select a custom breakup');
    // Intact bail can turn fatal; the existing fatal breakup still works.
    reset(); p.speed = 24; p.freeSkate = true; p.bail(24, 'wall'); tick();
    assert.equal(active(), false);
    p.die('blast', new THREE.Vector3(-2, .4, 0)); tick();
    assert.equal(p.breakApartDiagnostics.style, 'blast'); assert.equal(p.breakApartDiagnostics.fatal, true);
    assert.equal(p.breakApartDiagnostics.parts, 9); assert.equal(p.lives, 4);
    reset(); assert.equal(active(), false, 'respawn retained detached joints');
    console.log(JSON.stringify({ boundaries, evidence, actualHazards: ['blast', 'hang blast', 'stone', 'crusher'], escalation: 'intact bail -> blast' }, null, 2));
  } finally { level.dispose(); }
});
