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
    const eye = camera.position.clone(), aim = camera.quaternion.clone(), crack = new CrackedDisplay();
    // (the shot as its owner places it every frame, a boss's held one, before the crack knocks it)
    const shoot = () => { camera.position.copy(eye); camera.quaternion.copy(aim); camera.updateMatrixWorld(true); };
    reset(); p.die('contact'); tick();
    assert.equal(p.beginLensRun(camera.position, view), null, 'only a flick flies at the lens');
    reset();
    const joints = new Map(); p.bodyGroup.traverse(o => { if (o.name && !joints.has(o.name)) joints.set(o.name, o); });
    const mount = joints.get('head-presentation'), rest = mount.scale.clone(), skullMeshes = [];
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
    const seen = { near: Infinity, wander: [], gloves: [] };
    for (let i = 0; i < 600 && p.state === 'dead'; i++) {
      tick(); p.commitRenderStep(level); shoot(); crack.frame(camera); p.group.updateMatrixWorld(true);
      seen.near = Math.min(seen.near, nearest());
      const age = run.hitAge, centre = joints.get('socket-head-visual-center');
      if (run.hit && !seen.hit) {
        seen.hit = { elapsed: run.elapsed, duration: run.duration, depth: depth(centre), stop: run.stop, fill: fill(),
          centre: screen(centre).toArray().slice(0, 2) };
        seen.hands = ['left', 'right'].map(side => screen(joints.get(`wrist-${side}`)).toArray().slice(0, 2));
        seen.hips = screen(joints.get('hips')).y;
      }
      if (run.hit && age >= .05 && !seen.flat) seen.flat = { x: mount.scale.x / rest.x, y: mount.scale.y / rest.y, z: mount.scale.z / rest.z };
      if (run.hit && age >= .45 && !seen.held) seen.held = { fill: fill(), centre: screen(centre).toArray().slice(0, 2),
        x: mount.scale.x / rest.x, z: mount.scale.z / rest.z };
      if (run.hit && age <= .2) seen.wander.push(screen(centre).toArray().slice(0, 2));
      if (run.hit && age <= .5) seen.gloves.push(gloves());
      if (run.hit && age >= 2 && !seen.slid) seen.slid = screen(centre).y;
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
    assert.ok(wander < .04, `the crack's knock should leave the face where it is under the crack: ${wander}`);
    const glass = [Math.min(...seen.gloves), Math.max(...seen.gloves)];
    assert.ok(glass[0] > -.03 && glass[1] < .05, `the gloves should stay on the glass beside the face: ${glass}`);
    assert.ok(seen.slid < -1, `the face should slide down out of the frame: ${seen.slid}`);
    assert.ok(seen.near > camera.near * 10, `the body came within the lens's near plane: ${seen.near}`);
    assert.notEqual(p.state, 'dead', 'the flicked rider never came back');
    assert.equal(p.lensRun, null, 'the lens run outlived the respawn');
    tick();
    assert.ok(mount.scale.distanceTo(rest) < 1e-6, `the flattened face outlived the respawn: ${mount.scale.toArray()}`);
    // A run that sets no knock of its own (a chase boulder's) still throws the camera back the boulder's way.
    const boulder = { duration: 1, elapsed: 1.05, hit: true, hitAge: .05, watchSeconds: 9,
      cameraPosition: eye.clone(), cameraDirection: view.clone() };
    shoot(); crack.begin(boulder, camera); crack.frame(camera);
    const kick = 1.8 * (1 - Math.exp(-.05 * 48)) * Math.exp(-.05 * 4);
    assert.ok(Math.abs(camera.position.clone().sub(eye).dot(view) + kick) < 1e-9, 'a boulder run lost its kick');
    crack.dispose();
    return { duration: +hit.duration.toFixed(3), stop: +hit.stop.toFixed(2), fill: +hit.fill.toFixed(3),
      heldFill: +held.fill.toFixed(3), wander: +wander.toFixed(3), gloves: glass.map(g => +g.toFixed(3)),
      nearest: +seen.near.toFixed(2), flat: +flat.z.toFixed(3) };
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
    for (const [height, vy, expected] of [[.5, -6, 'crush'], [0, -6, null], [.5, 6, null]]) {
      reset();
      const group = new THREE.Group(); group.position.set(0, height, 0);
      level.enemies.push({ group, box: new THREE.Box3(new THREE.Vector3(-.8, height, -.8),
        new THREE.Vector3(.8, height + 1, .8)), alive: true, kind: 'hopper', vy,
        touchHurt: true, spinKill: false, stompKill: false, meleeKill: false, spinRecoil: false });
      p.collide(level); level.enemies.length = 0; tick();
      assert.equal(p.state, 'dead', `hopper ${height}/${vy} did not connect: ${JSON.stringify({pos:p.pos.toArray(), box:p.playerBox, half:p.hitboxHalf, invuln:p.invulnTimer, uber:p.uberTimer})}`);
      assert.equal(active() ? p.breakApartDiagnostics.style : null, expected,
        'only a descending overhead enemy should crush');
    }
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
