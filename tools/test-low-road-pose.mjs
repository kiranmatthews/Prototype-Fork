// How the ride of a downhill road is drawn on him: the tuck, the slide on either side, the lean between them, and
// that every other owner of his body gets it back. Rides the coast road itself, for its slope and its bends.
// usage: node tools/test-low-road-pose.mjs [--trace]
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { MeshBVH, StaticGeometryGenerator } from 'three-mesh-bvh';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const trace = process.argv.includes('--trace'), note = (...a) => { if (trace) console.log(...a); };
const bundle = await build({ entryPoints: [new URL('../src/levels/low-road-coast.ts', import.meta.url).pathname], bundle: true, format: 'esm', platform: 'node', write: false });
const source = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const data = Object.values(source).find(v => v?.v === 1 && v.spawn);
const deg = a => a * 180 / Math.PI, fixed = (v, n = 3) => +v.toFixed(n);

// A wrist can be outside the shirt with a thumb or the whole forearm inside.
// Bake the visible surfaces after skinning. The shoulder socket itself belongs in the torso.
function poseClearance(THREE, p) {
  const parts = [], identity = new THREE.Matrix4();
  p.riderG.traverseVisible(o => { if (o.isMesh) parts.push(o); });
  p.boardG.traverse(o => { if (o.isMesh) parts.push(o); });
  const surface = match => {
    const meshes = parts.filter(m => match.test(m.name));
    assert.ok(meshes.length, `Missing rider geometry for ${match}`);
    const bake = new StaticGeometryGenerator(meshes);
    bake.attributes = ['position'];
    bake.useGroups = false;
    const geometry = bake.generate();
    geometry.boundsTree = new MeshBVH(geometry, { indirect: true });
    return () => {
      for (const m of meshes) m.skeleton?.update();
      bake.generate(geometry);
      geometry.boundsTree.refit();
      geometry.boundsTree.getBoundingBox(geometry.boundingBox ??= new THREE.Box3());
      return geometry;
    };
  };
  const body = surface(/^meshy-(torso|head)-surface$/);
  const shorts = surface(/^meshy-shorts-surface$/);
  const legs = surface(/^stretch-bone-.*-lower-leg-/);
  const shoes = surface(/^(sole|shoe)-(left|right)$/);
  const deck = surface(/^Deck_ContinuousRoundedKick$/);
  const arms = ['left', 'right'].map(side => surface(new RegExp(`^(glove-.*|stretch-bone-((shaft|distal-knob)-upper-arm|.*-lower-arm))-${side}$`)));
  return where => {
    p.group.updateMatrixWorld(true);
    const meshes = { body: body(), shorts: shorts(), legs: legs(), shoes: shoes(), deck: deck(), left: arms[0](), right: arms[1]() };
    const separate = (part, others) => {
      for (const other of others)
        assert.ok(!meshes[part].boundsTree.intersectsGeometry(meshes[other], identity), `${part} through ${other} in ${where}`);
    };
    for (const arm of ['left', 'right']) separate(arm, ['body', 'shorts', 'legs', 'shoes', 'deck']);
    separate('left', ['right']);
    separate('legs', ['body', 'deck']);
    separate('shoes', ['body', 'shorts']);
    separate('shorts', ['deck']);
  };
}

await withSkateRuntime(async ({ THREE, server, scene, Level, level, player: p, CONST, step }) => {
  const { skateShoeLift } = await server.ssrLoadModule('/src/skateAnimation.ts');
  const { boardGroundClearance } = await server.ssrLoadModule('/src/skateReferenceLab/boardGrounding.ts');
  const V = (...a) => new THREE.Vector3(...a), road = level.downhillRoad, dt = CONST.fixedStep;
  p.competitionMode = false; p.endlessDeaths = true;
  level.roadTraffic = null; // (a cart in the way of a slide is another test's business)
  level.root.updateMatrixWorld(true); level.prepareWorldSolids?.();
  const joint = id => p.animationRig.jointsById.get(id).node, at = id => joint(id).getWorldPosition(V());
  const turnOf = node => { const q = new THREE.Quaternion(); for (let n = node; n; n = n.parent) q.premultiply(n.quaternion); return q; };
  const frame = () => {
    const n = p.groundHit?.normal.clone() ?? V(0, 1, 0), f = V(p.axisF.x, 0, p.axisF.z).normalize();
    f.addScaledVector(n, -f.dot(n)).normalize();
    return { f, n, r: f.clone().cross(n) };
  };
  const from = (point, { f, r, n } = frame()) => { const d = point.clone().sub(p.pos); return [d.dot(f), d.dot(r), d.dot(n)]; };
  const names = ['hips', 'chest', 'head', 'wristLeft', 'wristRight', 'elbowLeft', 'elbowRight', 'kneeLeft', 'kneeRight', 'ankleLeft', 'ankleRight'];
  /** Where he is drawn, from where his wheels stand: along, right, up. */
  const body = () => { const g = frame(); return names.map(id => from(at(id), g)); };
  const far = (a, b) => Math.max(...a.map((v, i) => Math.hypot(v[0] - b[i][0], v[1] - b[i][1], v[2] - b[i][2])));
  /** The farthest any joint goes in one step, seen from his wheels, and the most it goes beyond the step before:
   * a throw is quick, a pop is sudden. */
  const strides = (where = body) => {
    let last = where(), before = null, palms = null, t = 0; const most = { far: 0, sudden: 0, joint: '', t: 0 };
    return { most, look() {
      const now = where(), step = now.map((v, i) => v.map((x, k) => x - last[i][k])); t += dt;
      // A straightening elbow can flip a glove in place, invisible to the stride check.
      const next = p.roadPose?.active ? ['wristLeft', 'wristRight'].map(id => turnOf(joint(id)).normalize()) : null;
      if (palms && next) next.forEach((q, i) => {
        const turn = deg(q.angleTo(palms[i]));
        assert.ok(turn < 32, `Glove rotated ${turn} degrees in a frame at ${fixed(t)} s`);
      });
      palms = next;
      step.forEach((v, i) => {
        const d = Math.hypot(...v), more = before ? Math.hypot(...v.map((x, k) => x - before[i][k])) : 0;
        most.far = Math.max(most.far, fixed(d));
        if (more > most.sudden) Object.assign(most, { sudden: fixed(more), joint: names[i], t: fixed(t, 2) });
      });
      before = step; last = now; return now;
    } };
  };
  const smoothly = (most, what, far = .22, sudden = .165) => assert.ok(most.far < far && most.sudden < sudden, `${what}: a joint popped: ${JSON.stringify(most)}`);
  const place = (s, u, speed) => {
    const o = road.place(s, u, { x: 0, y: 0, z: 0 }), a = road.heading(s), heading = V(Math.sin(a), 0, -Math.cos(a));
    p.respawn(level, true, false, { position: V(o.x, o.y + .05, o.z), heading });
    for (let i = 0; i < 6; i++) step(makeInput());
    p.axisF.copy(heading); p.axisL.set(heading.z, 0, -heading.x); p.speed = speed; p.freeSkate = true;
  };
  let was = {};
  const ride = (seconds, keys, each) => {
    for (let i = 0, n = Math.round(seconds / dt); i < n; i++) {
      const input = makeInput(keys);
      for (const key of ['grab', 'jump', 'grind']) {
        input[key + 'Pressed'] = !!keys[key + 'Held'] && !was[key + 'Held'];
        if (key === 'jump') input.jumpReleased = !keys.jumpHeld && !!was.jumpHeld;
      }
      was = keys; step(input); each?.(i * dt);
    }
  };
  const probe = new THREE.Raycaster(); probe.far = 4;
  const under = point => { probe.set(point.clone().addScaledVector(V(0, 1, 0), 2), V(0, -1, 0)); return level.raycastGround(probe)[0]; };
  /** Metres between each part and what it should be touching. */
  const contacts = () => {
    p.group.updateMatrixWorld(true);
    const board = p.boardG, settings = board.userData.settings, margin = .06;
    const soles = ['left', 'right'].map(side => margin - Math.max(...['sole', 'shoe', 'shoe-foxing']
      .map(part => p.riderG.getObjectByName(`${part}-${side}`)).filter(Boolean).map(mesh => skateShoeLift(mesh, board.matrixWorld, settings, margin))));
    const wheels = boardGroundClearance(board, new THREE.Plane().setFromNormalAndCoplanarPoint(p.groundHit.normal, p.pos));
    const wrist = joint(p.roadPose.glove.side > 0 ? 'wristRight' : 'wristLeft');
    wrist.updateWorldMatrix(true, false); wrist.updateMatrixWorld(true);
    const hit = under(p.roadPose.glove.at);
    const glove = hit ? p.handMeasure.sampledPlaneDistance(wrist, hit.normal ?? hit.face.normal.clone().transformDirection(hit.object.matrixWorld), hit.point) : NaN;
    return { soles, wheels, glove };
  };
  /** How far the deck is turned from the way he is going, degrees, + to the right. */
  const yaw = () => {
    const { f, r } = frame(), nose = V(0, 0, 1).applyQuaternion(turnOf(p.boardG));
    return deg(Math.atan2(nose.dot(r), nose.dot(f)));
  };

  // Both lead feet, both gloves. Check the whole path from the small of the back
  // to the road and back again, including the instant the thumb clears the ribs.
  const clear = poseClearance(THREE, p);
  for (const foot of [1, -1]) {
    place(170, 0, 22); p.stance *= foot;
    ride(.9, { moveY: .5 });
    clear('half tuck');
    ride(.1, { moveY: -1 }, () => clear('braking out of a half tuck'));
  }
  for (const foot of [1, -1]) for (const side of [1, -1]) {
    place(170, -side * 1.6, 24); p.stance *= foot;
    for (const [phase, seconds, keys] of [['tuck', .6, { moveY: 1 }], ['slide', 1, { moveX: .5 * side, grabHeld: true }], ['recovery', .65, { moveY: 1 }]]) {
      ride(seconds, keys, t => {
        const frame = Math.round(t / dt) + 1;
        if (frame % 6 === 0 || frame === 4) clear(`${phase}, foot ${foot}, side ${side}, frame ${frame}`);
        if (p.roadPose.glove.down > .5) assert.ok(Math.abs(contacts().glove) < .07, `Glove trail off the road in ${phase} at frame ${frame}`);
      });
    }
  }

  // UP, then THE TUCK. At 16 m/s too, where a stick held forward could be taken for a push, with one foot on the road.
  for (const speed of [16, 25]) {
    place(170, 0, speed); ride(.5, {});
    const up = body(), head = up[2][2];
    let worst = 0, lowest = 1, highest = 0;
    ride(1.3, { moveY: 1 }, t => {
      const { soles } = contacts(); lowest = Math.min(lowest, ...soles); highest = Math.max(highest, ...soles);
      if (t > .5) worst = Math.max(worst, ...soles.map(g => Math.abs(g - .003)));
      assert.ok(Math.abs(yaw()) < 6, 'the tuck turned the board');
    });
    const low = body(), { f, n } = frame();
    const back = V(0, 1, 0).applyQuaternion(turnOf(joint('chest'))), eyes = V(0, 0, 1).applyQuaternion(turnOf(joint('head')));
    note('tuck', speed, 'head', fixed(head), '->', fixed(low[2][2]), 'hips', fixed(up[0][2]), '->', fixed(low[0][2]), 'back', fixed(deg(Math.asin(back.dot(n))), 1), 'eyes', fixed(deg(eyes.angleTo(f)), 1), 'soles', fixed(worst, 4), fixed(lowest, 4), fixed(highest, 4), 'hands', low.slice(3, 5).map(v => v.map(x => fixed(x, 2)).join(' ')).join(' | '), 'hips', low[0].map(x => fixed(x, 2)).join(' '));
    assert.ok(p.roadPose.tucked > .95, 'he is folded');
    assert.ok(head - low[2][2] > .8, 'folded, he is far lower');
    assert.ok(back.dot(f) > .9 && Math.abs(deg(Math.asin(back.dot(n)))) < 22, 'his back lies along the road');
    assert.ok(deg(eyes.angleTo(f)) < 22, 'his eyes are up the road');
    if (p.roadPose.glove.down === 0 && p.downhill.ride.strain < .02) for (const i of [3, 4]) assert.ok(Math.abs(low[i][0] - low[0][0]) < .32 && low[i][2] > low[0][2] + .1, 'a hand is not at the small of his back');
    assert.ok(worst < .003 && lowest > -.001 && highest < .034, `soles left the deck in the tuck: ${worst}, ${lowest}..${highest}`);
  }

  // THE SLIDE: both ways, on the straight and in the bends that ask for it, and with his other foot in front, as after
  // half a turn in the air.
  const slides = [];
  for (const [where, s, u, speed, side, stick, foot = 1] of [['straight', 170, -1.6, 24, 1, .5], ['straight', 170, 1.6, 24, -1, .5], ['right bend', 80, 0, 22, 1, 1], ['left bend', 405, 0, 24, -1, 1], ['right bend', 530, -1, 24, 1, 1],
    ['straight, the other foot in front', 170, -1.6, 24, 1, .5, -1], ['straight, the other foot in front', 170, 1.6, 24, -1, .5, -1]]) {
    place(s, u, speed); p.stance *= foot; ride(.3, { moveY: 1 });
    const pace = strides(); let last = body(), dipped = 9, turned = 9, sole = 0, lowest = 1, highest = 0, glove = 0, wheels = 0, most = 0, least = 999, eyes = 0, hip = 9;
    const watch = () => { last = pace.look(); most = Math.max(most, Math.abs(yaw())); const { soles } = contacts(); lowest = Math.min(lowest, ...soles); highest = Math.max(highest, ...soles); };
    ride(1.4, { moveX: side * stick, grabHeld: true }, t => {
      watch();
      if (!p.downhill.ride.sliding) return;
      assert.equal(p.roadPose.glove.side, side);
      const hand = last[side > 0 ? 4 : 3][2];
      if (hand < .45) dipped = Math.min(dipped, t);
      if (Math.abs(yaw()) > 40) turned = Math.min(turned, t);
      if (t < .8) return;
      const c = contacts(); sole = Math.max(sole, ...c.soles.map(g => Math.abs(g - .003))); if (Math.abs(c.glove) > Math.abs(glove)) glove = c.glove; wheels = Math.max(wheels, Math.abs(c.wheels));
      least = Math.min(least, Math.abs(yaw())); hip = Math.min(hip, last[0][2]);
      eyes = Math.max(eyes, deg(V(0, 0, 1).applyQuaternion(turnOf(joint('head'))).angleTo(frame().f)));
      assert.equal(Math.sign(yaw()), side, 'the board came round the wrong way');
    });
    assert.ok(p.roadPose.slid > .9, `${where}: the slide is not drawn`);
    const outer = last[side > 0 ? 3 : 4][2]; assert.ok(outer > 1.2, `the free arm is not up: ${outer}`);
    let home = 9; ride(1, {}, t => { watch(); if (Math.abs(yaw()) < 12 && home === 9) home = t; if (Math.abs(yaw()) > 20) home = 9; });
    slides.push({ where, side, jump: pace.most, dipped: fixed(dipped, 2), turned: fixed(turned, 2), yaw: [fixed(least, 1), fixed(most, 1)], sole: [sole, lowest, highest].map(x => fixed(x, 4)), glove: fixed(glove, 4), wheels: fixed(wheels, 4), eyes: fixed(eyes, 1), hip: fixed(hip), home: fixed(home, 2) });
    note('slide', JSON.stringify(slides.at(-1)), 'u', fixed(p.downhill.spot.u, 1));
    assert.ok(!p.isBailing && p.state === 'ride', `${where}: he came off the road, this line of it no longer fits a slide that long`);
    assert.ok(dipped < turned, 'the glove goes down before the board comes round');
    assert.ok(least > 66 && most < 89.5, `the board is thrown ${least}..${most} degrees across`);
    assert.ok(sole < .003 && lowest > -.001 && highest < .034, `soles left the deck in the slide: ${sole}, ${lowest}..${highest}`);
    assert.ok(Math.abs(glove) < .015, `the glove is ${glove} m from the road`);
    assert.ok(wheels < .006, `the wheels are ${wheels} m from the road`);
    assert.ok(eyes < 42, `he looks ${eyes} degrees off his line`);
    assert.ok(hip > .4, 'his hips are in the road');
    smoothly(pace.most, where);
    assert.ok(home < .6 && p.roadPose.slid < .03 && p.roadPose.glove.down === 0, 'he never came back out of it');
  }

  // A TAP cut off half way is a small slide, not a broken one.
  place(170, 0, 24); ride(.3, {});
  const pace = strides(); let peak = 0;
  const each = () => { pace.look(); peak = Math.max(peak, Math.abs(yaw())); };
  ride(.1, { moveX: .5, grabHeld: true }, each); ride(1.6, {}, each);
  note('tap', JSON.stringify(pace.most), 'peak', fixed(peak, 1), 'left', p.roadPose.slid);
  assert.ok(peak > 25 && peak < 75, `a tap threw the board ${peak} degrees`);
  smoothly(pace.most, 'a tap'); assert.ok(p.roadPose.slid < .02);

  // One slide thrown over into the other goes through the middle: straight over, and with the breath between two bends.
  // (after that breath a glove was let go of in one step, from half a metre under where the arm wanted to be)
  for (const foot of [1, -1]) for (const first of [1, -1]) for (const breath of [.12, .35]) {
    const what = `${first > 0 ? 'the right slide into the left' : 'the left slide into the right'} after ${breath} s${foot < 0 ? ', the other foot in front' : ''}`;
    place(170, 0, 25); p.stance *= foot; ride(.7, { moveX: .5 * first, grabHeld: true });
    const over = strides(); ride(breath, {}, () => over.look());
    let round = 0; ride(.9, { moveX: -.5 * first, grabHeld: true }, () => { over.look(); round = Math.max(round, -first * yaw()); });
    note('over', what, JSON.stringify(over.most), fixed(round, 1), p.roadPose.glove.side);
    smoothly(over.most, what, .35, .24); assert.ok(round > 66 && p.roadPose.glove.side === -first && p.roadPose.glove.down > .9, `${what}: he never got there`);
  }

  // OFF THE ROAD out of either he goes up like a spring. The jump is the ordinary one, drawn out of the pose he was
  // riding in: handed to another owner of his body, he was stood up straight in one step. Measured level, the road
  // having no say up there.
  const level3 = () => names.map(id => at(id).sub(p.pos).toArray());
  for (const [what, keys] of [['a tuck', { moveY: 1 }], ['a slide', { moveX: .5, grabHeld: true }], ['the other slide', { moveX: -.5, grabHeld: true }]]) {
    place(170, 0, 24); ride(.9, keys);
    const hop = strides(level3), low = level3()[2][1]; let air = 0, up = 0, straight = 0, dust = 0;
    const each = () => { hop.look(); if (p.grounded) return; air += dt; if (air < .22) up = level3()[2][1]; if (air > .3) straight = Math.max(straight, Math.abs(yaw())); if (air > dt * 1.5) dust = Math.max(dust, p.roadPose.glove.down); };
    ride(.12, { ...keys, jumpHeld: true }, each); ride(.45, {}, each);
    note('jump out of', what, JSON.stringify(hop.most), 'air', fixed(air, 2), 'head', fixed(low), '->', fixed(up), 'deck', fixed(straight, 1), 'glove', fixed(dust));
    assert.ok(air > .35, `he did not jump out of ${what}`);
    smoothly(hop.most, `a jump out of ${what}`, .30, .20);
    assert.ok(up > 1.45, `.2 s off the road he is still down in ${what}: his head is ${up} m up`);
    assert.ok(straight < 14, `he comes down out of ${what} with the deck ${straight} degrees across`);
    assert.equal(dust, 0, 'a glove is on the road while he is in the air');
  }

  // The same ride is the same picture, and drawing a step twice changes nothing.
  const rides = [0, 1].map(() => { place(92, 0, 24); ride(.5, { moveY: 1 }); ride(.7, { moveX: .5, grabHeld: true }); return body(); });
  assert.equal(far(...rides), 0, 'two equal rides were drawn differently');
  p.syncVisual(p.rawInput, 0);
  note('again', far(body(), rides[1])); assert.ok(far(body(), rides[1]) < .005, 'a step drawn again moved him');

  // LETTING GO.
  const thrown = () => { place(170, 0, 24); ride(.4, { moveY: 1 }); ride(.8, { moveX: .5, grabHeld: true }); assert.ok(p.roadPose.slid > .8); };
  thrown();
  const seen = names.map(at); p.bail(p.speed, 'contact', p.speed);
  assert.ok(p.isBailing, 'he did not fall');
  assert.ok(Math.max(...names.map((id, i) => at(id).distanceTo(seen[i]))) < 1e-6, 'the fall moved him before it began');
  const velocity = p.speed * dt; step(makeInput());
  const moved = names.map((id, i) => at(id).distanceTo(seen[i])); note('bail', moved.map(v => fixed(v, 2)).join(' '), 'a step at', fixed(velocity, 2));
  assert.ok(Math.max(...moved) < velocity + .16, `the fall began ${Math.max(...moved)} m from where he was`);
  assert.ok(!p.roadPose?.active && !p.roadPose?.glove.down, 'the slide is still drawn on a falling body');
  place(170, 0, 20);
  assert.ok(!p.roadPose || p.roadPose.tucked === 0 && p.roadPose.slid === 0, 'a slide outlived a respawn');

  place(170, 0, 24); ride(.8, { moveY: 1 }); ride(.12, { moveY: 1, jumpHeld: true }); ride(1 / 60, {});
  let air = 0; for (; air < 90 && p.grounded; air++) ride(dt, {});
  assert.ok(!p.grounded, 'he did not jump'); ride(.35, {});
  note('jump: tucked', fixed(p.roadPose.tucked), 'after .35 s'); assert.ok(p.roadPose.tucked < .45, 'he is still folded in the air');

  // (another owner of his body: the pose gives way at once, whatever the ride says)
  const owned = (name, take) => { place(170, 0, 24); ride(.8, { moveY: 1 }); assert.ok(p.roadPose.active); take(); step(makeInput({ moveY: 1 })); assert.ok(!p.roadPose.active, `the tuck is drawn over ${name}`); };
  owned('a manual', () => { p.manualing = 1; p.manualPitch = .2; });
  p.manualing = 0; p.manualPitch = 0;
  owned('a rail', () => { p.state = 'grind'; p.stepGrind = () => {}; }); delete p.stepGrind; p.state = 'ride';

  thrown(); p.die('pit'); step(makeInput());
  assert.ok(p.state === 'dead' && !p.roadPose?.active, 'the slide is drawn on a dead man');
  place(170, 0, 22); ride(.3, {}); assert.ok(p.state === 'ride' && p.roadPose.slid === 0);

  // THE FREE BOARD borrows both poses above the speed threshold on plain ground.
  const flat = new Level(scene, { id: 'low-road-pose-flat', name: 'Flat', data: { v: 1, name: 'Flat', spawn: [0, .02, 0], killY: -20,
    components: [{ t: 'platform', p: [0, -.5, -60], s: [40, 1, 200] }, { t: 'gate', p: [0, 0, -150] }] } });
  p.enterLevel?.('low-road-pose-flat');
  flat.root.updateMatrixWorld(true); flat.prepareWorldSolids?.();
  const straight = speed => {
    p.respawn(flat, true, true, { position: V(0, .02, 0), heading: V(0, 0, -1) });
    for (let i = 0; i < 6; i++) p.step(dt, makeInput(), flat);
    p.freeSkate = true; p.speed = 12; p.camDir.set(0, 0, -1);
    // Finish mounting before the run-in raises him above cruise.
    skate(38, {});
    p.speed = speed;
  };
  const skate = (n, keys, check) => {
    for (let i = 0; i < n; i++) {
      p.step(dt, makeInput(keys), flat); flat.update(dt);
      assert.equal(p.downhill, null);
      if (check && (i % 5 === 4 || i === 3 || i === 31 || i === 32)) clear(`${check} at frame ${i}`);
    }
  };
  straight(12); skate(45, { moveY: 1 }); skate(26, { moveX: .5, grabHeld: true });
  assert.ok(!p.roadPose?.active, 'a normal push or slow brake used the hill pose');
  for (const push of [false, true]) for (const side of [-1, 1]) {
    straight(25);
    if (push) p.stance *= -1;
    skate(45, { moveY: 1, jumpHeld: push }, 'free tuck');
    note('free tuck', side, p.speed, p.roadPose.tucked);
    assert.ok(p.roadPose.tucked > .85);
    skate(36, { moveX: side, grabHeld: true, jumpHeld: push }, 'free slide');
    note('free slide', side, p.speed, p.roadPose.slid, p.roadPose.glove.down, p.roadPose.glove.side);
    assert.ok(p.roadPose.slid > .7 && p.roadPose.glove.down > .7 && p.roadPose.glove.side === side);
    skate(56, { jumpHeld: push }, 'free slide recovery');
    assert.ok(!p.roadPose.active && !p.roadPose.glove.down, 'free slide never let go');
  }
  // A crate spin can end in the middle of a brake. The stick stays forward
  // as the slide runs out, just as it does before the Powderkeg works yard.
  for (const brake of [false, true]) {
    straight(30);
    const along = { moveY: 1, jumpHeld: !brake };
    skate(36, along);
    skate(1, { ...along, spinPressed: true, spinHeld: true });
    skate(6, along);
    assert.ok(p.spinning && !p.roadPose.active && !p.roadPose.glove.down);
    let returned = false, planted = false;
    for (let i = 0; i < 115; i++) {
      skate(1, { ...along, grabHeld: brake && i < 76 && p.speed > 6 });
      if (!p.roadPose.active) continue;
      returned ||= p.roadPose.tucked > .9;
      planted ||= p.roadPose.glove.down > .8;
      clear(`coming out of a spin into a ${brake ? 'slide' : 'tuck'}, frame ${i}`);
    }
    assert.ok(brake ? planted : returned, 'the spin never returned the rider to downhill control');
  }
  flat.dispose();
  console.log('Low road poses pass:', JSON.stringify(slides));
}, { animationScheme: 'D', levelEntry: { id: 'low-road-coast', name: data.name, data } });
