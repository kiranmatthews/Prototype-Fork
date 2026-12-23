// Wall plant (wall kick on foot, wallplant on the board): the production
// Player against a source-owned Level, driven only through device input.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const source = { v: 1, name: 'Wall plant fixture', spawn: [0, .05, 20], killY: -40, components: [
  { t: 'platform', p: [0, -.5, 0], s: [260, 1, 260], nm: 'Floor', edgeGrinding: false },
  // A kick shaft: two bare 16 m faces, 4 m apart.
  { t: 'wall', p: [-2.5, 0, -10], s: [1, 16, 8], nm: 'Shaft west' },
  { t: 'wall', p: [2.5, 0, -10], s: [1, 16, 8], nm: 'Shaft east' },
  // The same shaft built from blocks, whose tops are ledges to finish a climb on.
  { t: 'platform', p: [-5, 8, 60], s: [6, 16, 8], nm: 'Block shaft west' },
  { t: 'platform', p: [5, 8, 60], s: [6, 16, 8], nm: 'Block shaft east' },
  // One tall wall with nothing facing it.
  { t: 'wall', p: [30.5, 0, -10], s: [1, 16, 14], nm: 'Lone wall' },
  // A 4 m block whose top a jump can still reach: a wall to climb, not kick.
  { t: 'platform', p: [-33, 2, -10], s: [6, 4, 10], nm: 'Climbable block' },
  // Collider only: nothing is drawn, so nothing can be kicked off.
  { t: 'wall', p: [-60.5, 0, -10], s: [1, 16, 14], invisible: true, nm: 'Invisible barrier' },
  // A curved face.
  { t: 'wallpath', p: [60, 0, -10], pts: [[0, -9], [1.2, 0], [0, 9]], w: .6, rise: 16, curve: 'spline', nm: 'Curved wall' },
  // The end wall of a skate run down -Z, and a second one facing it.
  { t: 'wall', p: [0, 0, -70.5], s: [40, 16, 1], nm: 'Skate wall' },
  { t: 'wall', p: [0, 0, -45.5], s: [8, 16, 1], nm: 'Skate wall opposite' },
  // A corner: two faces at right angles.
  { t: 'wall', p: [-100.5, 0, -20], s: [1, 16, 20], nm: 'Corner west' },
  { t: 'wall', p: [-90, 0, -30.5], s: [20, 16, 1], nm: 'Corner south' },
  // The shaft of Pier Pressure, 4.8 m across, and taller: he comes in under its near face, on foot or off an ollie.
  { t: 'wall', p: [80, 0, -40.5], s: [8, 42.5, 1], nm: 'Rhythm shaft far' },
  { t: 'wall', p: [80, 2.5, -34.7], s: [8, 40, 1], nm: 'Rhythm shaft near' },
  // The same again in the narrow lane of a side view (Pier Pressure): a board that hits its wall square on is sent straight back.
  { t: 'wall', p: [-118, 0, -40.5], s: [8, 42.5, 1], nm: 'Lane shaft far' },
  { t: 'wall', p: [-118, 2.5, -34.7], s: [8, 40, 1], nm: 'Lane shaft near' },
  { t: 'wall', p: [-118.83, 0, -28], s: [.6, 44, 24], invisible: true, nm: 'Lane shaft side west' },
  { t: 'wall', p: [-117.17, 0, -28], s: [.6, 44, 24], invisible: true, nm: 'Lane shaft side east' },
  { t: 'gate', p: [110, 0, 110] },
] };

await withBlockworksRuntime(async ({ p, l, tick, worldDirectionInput, server, scene, Level, TUNING, CONST }) => {
  const saved = { ...TUNING };
  // The course switch is level data: validated, built and captured like ledgeGrabs.
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  assert.equal(normalizeCustomLevelData({ ...source, wallPlants: 'no' }), null, 'a non-boolean wallPlants was accepted');
  assert.equal(normalizeCustomLevelData(source).wallPlants, undefined);
  const optedOut = new Level(new THREE.Scene(), { id: 'wall-plant-off', name: 'off', data: { ...source, wallPlants: false } });
  try {
    assert.equal(optedOut.wallPlants, false);
    assert.equal(normalizeCustomLevelData(optedOut.captureData()).wallPlants, false, 'wallPlants: false did not survive a capture');
  } finally { optedOut.dispose(); }
  assert.equal(l.wallPlants, true);
  assert.equal(normalizeCustomLevelData(l.captureData()).wallPlants, undefined, 'the default was written into captured data');
  const dt = CONST.fixedStep;
  const place = (x, z, y = .05) => {
    p.respawn(l, true, false, { position: new THREE.Vector3(x, y, z), heading: new THREE.Vector3(0, 0, -1) });
    for (let i = 0; i < 20; i++) tick({});
    assert.ok(p.grounded && p.state === 'ride', 'fixture start is not supported');
  };
  const toward = (x, z, pace = 1) => worldDirectionInput({ x, z }, pace);
  const velocity = () => new THREE.Vector3(p.lastVelX, 0, p.lastVelZ);
  /** Run in a world direction, then a tap jump; returns airborne and moving. */
  const runJump = (dx, dz, runFrames = 16, chargeFrames = 2) => {
    for (let i = 0; i < runFrames; i++) tick(toward(dx, dz));
    for (let i = 0; i < chargeFrames; i++) tick({ ...toward(dx, dz), jumpHeld: true });
    tick(toward(dx, dz));
    assert.equal(p.state, 'air', 'the fixture jump did not leave the floor');
  };
  /** Fly holding `stick` until `until()`; throws if the air ends first. */
  const fly = (stick, until, limit = 240, label = 'flight') => {
    for (let i = 0; i < limit; i++) {
      if (until()) return i;
      tick(typeof stick === 'function' ? stick() : stick);
      if (p.grounded) break;
    }
    if (until()) return limit;
    throw new Error(`${label} ended early: ${JSON.stringify({ pos: p.pos.toArray(), state: p.state, grounded: p.grounded, vVel: p.vVel })}`);
  };
  const tapX = stick => { tick({ ...stick, jumpHeld: true }); tick({ ...stick }); };
  const onFace = () => p.wallPlantContactT > 0;
  const report = [];

  // ---- HE AS HE IS DRAWN ---------------------------------------------------
  // Measured on the joints of the frame that is shown, not taken from what the drawing says of itself.
  const joint = id => p.animationRig.jointsById.get(id).node, SIDES = ['Left', 'Right'];
  const beneath = (top, name) => { let found = null; top.traverse(n => { if (!found && n.name.startsWith(name)) found = n; }); return found; };
  const grip = Object.fromEntries(SIDES.map(s => [s, beneath(joint('wrist' + s), 'socket-grip-')])), ball = Object.fromEntries(SIDES.map(s => [s, beneath(joint('ankle' + s), 'socket-foot-')]));
  const spot = (n, x = 0, y = 0, z = 0) => n.localToWorld(new THREE.Vector3(x, y, z));
  // (the outlines of a sole in its joint's space, and of the deck and its wheels in the board's, off the drawn meshes)
  const SHOE = [[0, -.013, .201], [0, -.036, .198], ...[1, -1].flatMap(x => [[x * .045, -.036, .18], [x * .038, -.049, .135], [x * .072, -.026, .08], [x * .064, -.038, 0]]), [0, -.039, -.066], [0, -.013, -.071]];
  const WHEELS = [1, -1].flatMap(x => [1, -1].flatMap(z => Array.from({ length: 8 }, (_, i) => [x * .187, .053 + .052 * Math.sin(i * Math.PI / 4), z * .476 + .052 * Math.cos(i * Math.PI / 4)])));
  const DECK = [1, -1].flatMap(x => [1, -1].flatMap(z => [[0, .171, .733], [0, .189, .73], [.07, .167, .7], [.125, .16, .6], [.125, .188, .6], [.176, .151, .5], [.176, .201, .5]].map(q => [x * q[0], q[1], z * q[2]])));
  const figure = () => {
    p.applyRenderInterpolation(1); p.group.updateMatrixWorld(true);
    const at = { root: spot(p.group), hips: spot(joint('hips')), head: spot(joint('head'), 0, .16, .02), nose: spot(p.boardG, 0, .19, .42), tail: spot(p.boardG, 0, .19, -.42) };
    for (const s of SIDES) {
      at['hand' + s] = spot(grip[s]); at['palm' + s] = spot(grip[s], 0, .02, -.104); at['foot' + s] = spot(ball[s]); at['toe' + s] = spot(joint('toe' + s));
      at['knee' + s] = spot(joint('knee' + s)); at['elbow' + s] = spot(joint('elbow' + s));
      at['onDeck' + s] = p.boardG.worldToLocal(at['foot' + s].clone());
      at['shoe' + s] = SHOE.map(q => spot(joint('ankle' + s), ...q));
    }
    at.wheels = [.476, -.476].map(z => spot(p.boardG, 0, 0, z));
    at.board = p.freeSkate ? [...WHEELS, ...DECK].map(q => spot(p.boardG, ...q)) : [];
    p.restoreRenderPose();
    return at;
  };
  const { FOOT_PLANTS, FOOT_LEAPS, BOARD_PLANTS, BOARD_LEAPS } = await server.ssrLoadModule('/src/wallPlantShapes.ts');
  /** How far each hand, foot and wheel the shape puts somewhere is from there; `out` is the way off the face, from a point on it. */
  const contacts = (d, at, face, out) => {
    const card = [...FOOT_PLANTS, ...BOARD_PLANTS].find(c => c.name === d.shape), off = v => v.clone().sub(face).dot(out), miss = { sole: 0, palm: 0, deck: 0, feet: 0 }, held = {};
    const [lead, trail] = d.side < 0 ? SIDES : [...SIDES].reverse();
    for (const [side, limb] of [[lead, card.lead], [trail, card.trail]]) {
      if (limb.foot.wall) { // (flat it stands on the ball of the foot; with the heel up, on the end of the shoe)
        miss.sole = Math.max(miss.sole, Math.abs(Math.min(...at['shoe' + side].map(off)))); held['foot' + side] = at[(off(at['foot' + side]) < .067 ? 'foot' : 'toe') + side];
      }
      if (limb.foot.deck) miss.feet = Math.max(miss.feet, Math.abs(at['onDeck' + side].y - ON_DECK), Math.abs(at['onDeck' + side].x) - .1);
      if (limb.hand.wall) { miss.palm = Math.max(miss.palm, Math.abs(off(at['palm' + side]))); held['palm' + side] = at['palm' + side]; }
    }
    if (card.deck && !card.deck.held) { miss.deck = Math.abs(Math.min(...at.board.map(off))); if (card.deck.top[0] > .99) miss.deck = Math.max(miss.deck, Math.abs(off(at.wheels[0]) - off(at.wheels[1]))); held.nose = at.nose; }
    return { ...miss, held };
  };

  // The shaft of Pier Pressure, up which he goes by device input alone: on foot as the route bot climbs it, a press at
  // every face; on the board off an ollie, X a tenth of a second before each.
  const SHAFT = { x: 80, lane: -118, far: -40, near: -35.2 };
  let boardRun = 0;
  // (`stick`: on the board, how far off the line to the next wall it is held, else it is left alone; `between`: what he
  // presses on the way from wall to wall; `tail`: steps after the last plant, with `after` pressed in them; `late`: how many
  // steps after he has met each face X comes, from plant `lateFrom` on; `lane`: in the shaft with the side view's lane;
  // `look`: false for his path alone)
  const climb = (mode, kicks, { lens = [-1, 0, 0], stance = 1, tail = 0, watch, stick, between, after, late = 0, lateFrom = 1, lane = false, look = true } = {}) => {
    const board = mode === 'board', r = { mode, plants: [], met: [], shapes: [], leaps: [], rows: [] }; let n = 0, chain = 0, held = false, waits = false;
    const step = (sample = {}) => {
      tick(sample); n++;
      const d = look ? { ...p.wallPlantPoseDiagnostics } : {}, hold = p.wallPlantStickT > 0, offered = onFace();
      if (offered && !waits || p.wallPlantChain > chain && !waits) r.met.push({ y: p.pos.y, n });
      waits = offered;
      if (p.wallPlantChain > chain) { r.plants.push({ y: p.pos.y, n, up: p.wallPlantLaunch.y }); r.shapes.push(d.shape); }
      if (held && !hold) r.leaps.push(d.flight);
      chain = p.wallPlantChain; held = hold;
      if (chain && look) r.rows.push({ chain, hold, age: p.wallPlantAge, d, at: figure(), seen: p.bodyGroup.visible });
      watch?.();
    };
    if (board && !boardRun) { place(SHAFT.x, 120); while (!p.freeSkate || p.speed < 13) tick({ moveY: 1, jumpHeld: true }); boardRun = 120 - p.pos.z; }
    place(lane ? SHAFT.lane : SHAFT.x, board ? SHAFT.far + .53 + boardRun + .22 * 13 : SHAFT.near + 5);
    p.camDir.set(...lens);
    if (stance < 0) p.stance = -p.stance;
    if (board) { while (p.pos.z - SHAFT.far - .53 > .22 * p.speed) step({ moveY: 1, jumpHeld: true }); step(); }
    else { while (p.pos.z > SHAFT.far + 2.6) step(toward(0, -1)); for (let i = 0; i < 10; i++) step({ ...toward(0, -1), jumpHeld: true }); }
    for (let k = 1, way = -1; k <= kicks; k++, way = -way) {
      const gap = () => (way < 0 ? p.pos.z - SHAFT.far : SHAFT.near - p.pos.z) - .53, along = () => !board ? toward(0, way) : stick === undefined ? {} : toward(stick, way);
      for (let i = 0, pressed = 0, met = 0; p.wallPlantChain < k; i++) {
        assert.ok(i < 160 && !p.isBailing && !(p.grounded && i > 4), `the climb ${mode}${late ? `, ${late} steps late,` : ''} ended before plant ${k}`);
        if (met || onFace()) met++;
        const press = pressed < 2 && (late && k >= lateFrom ? met >= late : board ? gap() / Math.max(1, Math.abs(p.lastVelZ)) <= .1 : gap() < .09);
        if (press) pressed++;
        step({ ...along(), jumpHeld: press, ...between?.(k) });
      }
      step(!board ? toward(0, -way) : stick === undefined ? {} : toward(stick, -way));
    }
    for (let i = 0; i < tail; i++) step(after?.() ?? {});
    return r;
  };
  // (the balls of his feet over the deck's wheels)
  const ON_DECK = .184;
  /** Every shape of a climb on its marks, nothing of him in a wall, and nothing jumping from one frame to the next. */
  const assertDrawn = (r, label) => {
    const board = r.mode === 'board', most = { sole: 0, palm: 0, deck: 0, feet: 0, slip: 0, wall: 0, hips: 0, head: 0, hands: 0, rest: 0, hold: 0, push: 0 };
    const mid = (SHAFT.far + SHAFT.near) / 2, put = (key, value, where) => { if (value > most[key]) { most[key] = value; most[key + 'At'] = where; } };
    let last = null;
    for (const [i, row] of r.rows.entries()) {
      const { d, at } = row, far = at.root.z < mid, face = new THREE.Vector3(SHAFT.x, 0, far ? SHAFT.far : SHAFT.near), out = new THREE.Vector3(0, 0, far ? 1 : -1), where = `${row.hold ? d.shape.toUpperCase() : `${d.shape}>${d.flight}>${d.next}`} (plant ${row.chain})`;
      if (row.chain > 1 && row.hold) {
        const now = contacts(d, at, face, out);
        for (const key of ['sole', 'palm', 'deck', 'feet']) put(key, now[key], where);
        if (last) for (const key in now.held) put('slip', now.held[key].distanceTo(last[key]), `${where} ${key}`);
        last = now.held;
        for (const key of ['hips', 'head']) assert.ok(at[key].clone().sub(face).dot(out) > (key === 'head' ? .4 : .2), `${label}: his ${key} is in the wall in ${where}`);
      } else last = null;
      const was = r.rows[i - 1];
      if (!was || row.chain === 1 && row.hold) continue; // (he comes into the first out of the game's own dive)
      for (const [part, skin] of Object.entries({ shoes: [...at.shoeLeft, ...at.shoeRight], palms: [at.palmLeft, at.palmRight], board: at.board }))
        for (const point of skin) if (at.root.y > 1) put('wall', Math.max(SHAFT.far - point.z, point.z - SHAFT.near), `${where} ${part}`);
      const phase = row.hold ? 'hold' : row.age + dt < .075 ? 'push' : 'air';
      const moved = key => at[key].clone().sub(at.root).sub(was.at[key]).add(was.at.root).length();
      for (const [part, keys] of Object.entries({ hips: ['hips'], head: ['head'], hands: ['handLeft', 'handRight'], rest: ['footLeft', 'footRight', 'kneeLeft', 'kneeRight', 'elbowLeft', 'elbowRight', ...board ? ['nose', 'tail'] : []] }))
        for (const key of keys) put(phase === 'air' ? part : phase, moved(key), `${where} ${key}`);
    }
    const limit = { sole: .03, palm: .05, deck: .02, feet: .01, slip: .02, wall: .02, hips: .2, head: .3, hands: .46, rest: .42, hold: board ? .25 : .1, push: .45 };
    if (process.env.WALL_PLANT_TABLE) console.log(label, Object.keys(limit).map(key => `${key} ${most[key].toFixed(3)} ${most[key + 'At'] ?? ''}`).join('\n  '));
    for (const key in limit) assert.ok(most[key] <= limit[key], `${label}: ${key} ${most[key].toFixed(3)} m in ${most[key + 'At']}, over ${limit[key]}`);
    return most;
  };

  try {
    // ---- ON FOOT -----------------------------------------------------------
    // 1. The late press: touch the wall, then X inside the window.
    place(1.3, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), onFace);
    const touchY = p.pos.y;
    assert.ok(Math.abs(p.pos.x - (-1.47)) < .02, `not standing on the west face: ${p.pos.x}`);
    for (let i = 0; i < 5; i++) tick(toward(-1, 0)); // five frames late: still inside 0.2 s
    assert.ok(onFace(), 'the late window closed before 0.2 s');
    tick({ ...toward(-1, 0), jumpHeld: true });
    assert.equal(p.wallPlantChain, 1, 'a press inside the late window did not plant');
    assert.ok(p.wallPlantStickT > 0 && p.vVel === 0, 'the plant did not hold on the face');
    const plantY = p.pos.y;
    tick({ ...toward(-1, 0), jumpHeld: true });
    assert.ok(p.wallPlantStickT > 0 && Math.abs(p.pos.y - plantY) < 1e-9 && Math.abs(p.pos.x + 1.47) < .02, 'the body moved while planted');
    fly({ jumpHeld: true }, () => p.wallKickAir, 6, 'plant hold');
    assert.equal(p.lastJumpType, 'Wall Kick');
    // The camera's ride up is over half done by the launch, two steps after
    // the plant. Measured in the browser, a rise slow enough to fail this lets
    // the pop carry the rider's head out of the top of the frame.
    assert.ok(p.wallPlantCameraLift > .55 && p.wallPlantCameraLift < 1, `the camera lift lagged the kick: ${p.wallPlantCameraLift}`);
    assert.ok(Math.abs(p.walkVelocity.x - TUNING.wallPlantOut) < 1e-6 && Math.abs(p.walkVelocity.z) < 1e-6, 'head-on kick did not leave straight out');
    assert.ok(p.vVel > TUNING.wallPlantUp - 1, 'kick lost its pop');
    assert.deepEqual(p.comboLabels, ['Wall Kick']);
    assert.equal(p.airJumpUsed, false, 'the kick spent the double jump');
    // The stick still held INTO the wall never cancels the kick: the first
    // beat is committed, and even held all the way it reaches the far face.
    let x0 = p.pos.x;
    for (let i = 0; i < 6; i++) tick(toward(-1, 0));
    assert.ok(Math.abs(p.walkVelocity.x - TUNING.wallPlantOut) < 1e-6, 'the committed beat of a kick was steered');
    assert.ok(p.pos.x > x0 + .8, 'holding into the wall cancelled the kick');
    fly(toward(-1, 0), onFace, 60, 'kick held into its own wall');
    assert.ok(p.pos.x > 1.4 && p.pos.y > plantY + 1.5, `a held stick stalled the kick short of the far face: ${p.pos.toArray()}`);
    report.push(`late press +5f, touch ${touchY.toFixed(2)} m`);

    // 2. A chain up the shaft, with nothing held: only the timing of X.
    place(1.3, -10);
    runJump(-1, 0);
    let peak = 0, plants = [], armed = true;
    for (let i = 0; i < 500 && !p.grounded && p.pos.y < 13.5; i++) {
      const press = armed && onFace() && p.wallPlantContactT < TUNING.wallPlantWindow - 2 * dt;
      armed = !press;
      tick({ ...(p.wallPlantChain ? {} : toward(-1, 0)), jumpHeld: press });
      if (p.wallPlantChain > plants.length) plants.push(p.pos.y);
      peak = Math.max(peak, p.pos.y);
    }
    assert.ok(plants.length >= 5, `shaft chain broke after ${plants.length} kicks`);
    const gains = plants.slice(1).map((y, i) => y - plants[i]);
    assert.ok(gains.every(g => g > 1.8 && g < 2.8), `kicks did not climb evenly: ${gains.map(g => g.toFixed(2))}`);
    assert.ok(Math.abs(p.pos.z + 10) < 1e-6, 'a head-on chain drifted along the shaft');
    assert.equal(p.comboLabels.at(-1), `Wall Kick x${plants.length}`);
    report.push(`${plants.length}-kick chain, +${(gains.reduce((a, b) => a + b) / gains.length).toFixed(2)} m per kick`);

    // 3. The early press: X before the wall fires on contact, and is not a double jump.
    for (const lead of [1, 5, 10]) {
      place(1.3, -10);
      runJump(-1, 0);
      const framesOut = () => (p.pos.x + 1.47) / (TUNING.walkSpeed * dt);
      fly(toward(-1, 0), () => framesOut() <= lead, 120, 'approach');
      tapX(toward(-1, 0));
      assert.equal(p.doubleJumpAir, false, `an X ${lead} frames before the wall double jumped`);
      fly(toward(-1, 0), () => p.wallPlantChain === 1, 20, `early press ${lead}f`);
      assert.equal(p.airJumpUsed, false);
      fly(toward(-1, 0), () => p.wallKickAir, 8, 'plant hold');
    }
    report.push('early press 1/5/10 frames ahead');

    // 4. Too early for the buffer: the press is the double jump it always was.
    place(1.3, -10);
    runJump(-1, 0);
    tapX(toward(-1, 0));
    assert.equal(p.doubleJumpAir, true, 'a mid-air tap far from the wall was not a double jump');
    assert.equal(p.wallPlantChain, 0);

    // 5. Too late: the window is finite, and holding on does not reopen it.
    place(1.3, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), onFace);
    for (let i = 0; i < 14; i++) tick(toward(-1, 0));
    assert.equal(onFace(), false, 'the late window never closed');
    p.airJumpUsed = true; // isolate the kick from the double jump
    tapX(toward(-1, 0));
    assert.equal(p.wallPlantChain, 0, 'a press after the window still planted');
    // ...but coming OFF the wall and meeting it again is a new impact.
    for (let i = 0; i < 8; i++) tick({});
    fly(toward(-1, 0), onFace, 30, 're-impact');
    tapX(toward(-1, 0));
    assert.equal(p.wallPlantChain, 1, 'a second impact did not offer a new window');
    report.push('late miss, re-impact');

    // 6. One wall cannot be climbed: the face just kicked takes no second kick.
    place(27, -10);
    runJump(1, 0);
    fly(toward(1, 0), onFace);
    tapX(toward(1, 0));
    fly(toward(1, 0), () => p.wallKickAir, 8, 'plant hold');
    const kickedAt = p.pos.y;
    let back = 0, replant = false;
    for (; back < 200 && !p.grounded; back++) {
      tick({ ...toward(1, 0), jumpHeld: back % 6 < 2 }); // steer straight back, mashing X
      replant ||= p.wallPlantChain > 1;
      if (Math.abs(p.pos.x - 29.48) < .02 && back > 10) break;
    }
    assert.equal(replant, false, 'the same face took a second kick');
    assert.equal(p.wallPlantChain <= 1, true);
    void kickedAt;
    report.push(`lone wall: no second kick in ${(back * dt).toFixed(2)} s of steering back and mashing`);

    // 7. A wall you can still get on top of is climbed: X stays the double jump.
    place(-27, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), () => p.pos.x < -29.4, 60, 'approach to block');
    assert.equal(onFace(), false, 'a climbable wall opened a kick window');
    tapX(toward(-1, 0));
    assert.equal(p.wallPlantChain, 0, 'a climbable wall kicked the rider off its ledge');
    assert.equal(p.doubleJumpAir, true, 'X at a climbable wall was not the double jump');
    fly(toward(-1, 0), () => p.state === 'hang' || p.grounded && p.pos.y > 3.9, 120, 'climb');
    // ...unless the course designer's slider says every wall kicks.
    TUNING.wallPlantLedgeYield = 0;
    place(-27, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), onFace, 60, 'approach to block');
    tapX(toward(-1, 0));
    assert.equal(p.wallPlantChain, 1, 'wallPlantLedgeYield 0 did not kick a climbable wall');
    TUNING.wallPlantLedgeYield = saved.wallPlantLedgeYield;
    report.push('climbable wall keeps X');

    // 8. A tap the wall never answers goes back to the double jump.
    place(1.3, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), () => (p.pos.x + 1.47) / (TUNING.walkSpeed * dt) <= 8, 120, 'approach');
    tick({ ...toward(-1, 0), jumpHeld: true });
    assert.ok(p.wallPlantBufferT > 0, 'the press was not held for the wall');
    tick({}); // stick released: direct-drive air stops short of the wall
    assert.equal(p.doubleJumpAir, false);
    for (let i = 0; i < 16 && !p.doubleJumpAir; i++) tick({});
    assert.equal(p.doubleJumpAir, true, 'the unanswered tap was swallowed');
    assert.equal(p.wallPlantChain, 0);
    report.push('unanswered tap double jumps');

    // 9. A diagonal approach leaves on the mirrored diagonal.
    place(1.3, -8);
    runJump(-1, -1);
    fly(toward(-1, -1), onFace);
    tapX(toward(-1, -1));
    fly({}, () => p.wallKickAir, 8, 'plant hold');
    const along = p.wallPlantIncoming.z; // what the approach was really carrying along the face
    assert.ok(along < -3, `fixture approach was not diagonal: ${along}`);
    assert.ok(Math.abs(p.walkVelocity.x - TUNING.wallPlantOut) < 1e-6, 'diagonal kick lost its push out');
    assert.ok(Math.abs(p.walkVelocity.z - along) < 1e-6, `travel along the wall was not kept: ${p.walkVelocity.z} vs ${along}`);

    // 10. No kick off thin air, and none where the course says no.
    place(-57, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), () => p.pos.x < -59.4, 60, 'approach to barrier');
    for (let i = 0; i < 3; i++) tick(toward(-1, 0));
    assert.equal(onFace(), false, 'an invisible barrier offered a kick');
    p.airJumpUsed = true;
    tapX(toward(-1, 0));
    assert.equal(p.wallPlantChain, 0);
    l.wallPlants = false;
    place(1.3, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), () => p.pos.x < -1.45, 60, 'approach');
    for (let i = 0; i < 3; i++) tick(toward(-1, 0));
    assert.equal(onFace(), false, 'wallPlants: false still offered a kick');
    l.wallPlants = true;

    // 11. A curved wall plants along its own normal.
    place(57.5, -10);
    runJump(1, 0);
    fly(toward(1, 0), onFace, 80, 'approach to curve');
    tapX(toward(1, 0));
    fly({}, () => p.wallKickAir, 8, 'plant hold');
    assert.ok(p.walkVelocity.x < -TUNING.wallPlantOut * .9, `curved wall kicked the wrong way: ${p.walkVelocity.toArray()}`);
    report.push('diagonal, invisible, course opt-out, curved');

    // 12. The top of the shaft. Once the lip is within reach of the double jump
    // the wall is one to climb: the same X at the same wall takes the rider UP.
    place(1.3, 60);
    runJump(-1, 0);
    let side = -1, kicks = 0, atFace = false, hung = false, topDouble = false;
    for (let i = 0; i < 900 && !hung && !(p.grounded && p.pos.y < 1 && i > 30); i++) {
      const arrived = Math.abs(p.pos.x - side * 1.47) < .03;
      const press = arrived && !atFace && i % 2 === 0; // one X per arrival, a frame or two after touching
      if (press) atFace = true;
      tick({ ...toward(side, 0), jumpHeld: press }); // always holding toward the wall being flown at
      if (p.wallPlantChain > kicks) { kicks = p.wallPlantChain; side = -side; atFace = false; }
      topDouble ||= p.doubleJumpAir;
      hung ||= p.state === 'hang';
    }
    assert.ok(kicks >= 4, `only ${kicks} kicks before the top`);
    assert.ok(topDouble, 'the lip came into reach and X was still not the double jump');
    assert.ok(hung, `the climb did not finish on the shaft's ledge: ${JSON.stringify({ y: p.pos.y, state: p.state, kicks })}`);
    assert.ok(Math.abs(p.ledgeLip - 16) < .05, `hung on something that was not the top: ${p.ledgeLip}`);
    // The camera's ride stays with a rider hanging 16 m up: handing back to
    // the ground-anchored rig here sinks the shot and then lifts it again.
    for (let i = 0; i < 45; i++) tick({});
    assert.equal(p.state, 'hang', 'the fixture let go of the ledge');
    assert.equal(p.wallPlantChain, 0, 'the ledge did not re-arm the walls');
    assert.ok(p.wallPlantCameraLift > .99, `the camera ride was dropped during the hang: ${p.wallPlantCameraLift}`);
    report.push(`${kicks} kicks, a double jump and the ledge top out a 16 m shaft`);

    // 13. A kick lands on foot at run pace: carried air speed never mounts the board.
    place(1.3, -8);
    runJump(-1, -1);
    fly(toward(-1, -1), onFace);
    tapX(toward(-1, -1));
    fly({}, () => p.wallKickAir, 8, 'plant hold');
    assert.ok(p.walkVelocity.length() > TUNING.walkSpeed + .5, 'fixture kick is not faster than a run');
    for (let i = 0; i < 400 && !p.grounded; i++) tick(toward(0, -1));
    for (let i = 0; i < 30; i++) {
      tick(toward(0, -1));
      assert.equal(p.freeSkate, false, 'a wall kick landing mounted the board');
      assert.ok(p.walkVelocity.length() <= TUNING.walkSpeed + 1e-6, 'run speed exceeded after a kick');
    }
    assert.equal(p.wallKickAir, false);
    assert.equal(p.wallPlantChain, 0, 'landing did not re-arm the walls');
    // The camera's ride is held for a beat on the landing, then eases away.
    assert.ok(p.wallPlantCameraLift > .2, `the camera ride was cut at the landing: ${p.wallPlantCameraLift}`);
    for (let i = 0; i < 60; i++) tick({});
    assert.ok(p.wallPlantCameraLift < .02, `the camera ride did not ease away after the landing: ${p.wallPlantCameraLift}`);

    // 14. A corner is not a ladder: alternate two faces at right angles and the height runs out.
    // (A searched best case is two kicks, one off each face, about 6.5 m up.)
    place(-97, -27);
    runJump(-1, 0);
    let cornerPeak = 0, cornerPlants = 0;
    for (let i = 0; i < 900 && !(p.grounded && i > 40); i++) {
      // Fly at whichever corner face was not kicked last, mashing X on contact.
      const target = cornerPlants % 2 === 0 ? toward(-1, 0) : toward(0, -1);
      tick({ ...target, jumpHeld: onFace() && i % 2 === 0 });
      cornerPlants = Math.max(cornerPlants, p.wallPlantChain);
      cornerPeak = Math.max(cornerPeak, p.pos.y);
    }
    assert.ok(cornerPeak < 9, `a right-angle corner was climbed to ${cornerPeak.toFixed(2)} m`);
    report.push(`corner: ${cornerPlants} kicks, peak ${cornerPeak.toFixed(2)} m`);

    // ---- ON THE BOARD ------------------------------------------------------
    const skateIn = (stopZ, lead, hold = {}) => {
      // The shorter return wall spans x=-4..4 across the run-in. Start in
      // the open lane so every timing case reaches the intended end wall.
      place(-8, 20);
      for (let i = 0; i < 900 && p.pos.z > stopZ; i++) tick({ moveY: 1, jumpHeld: true });
      assert.ok(p.freeSkate && p.grounded, 'the fixture run never mounted the board');
      tick({ moveY: 1 }); // release: ollie
      assert.equal(p.lastJumpType, 'Board Ollie');
      const entry = p.speed;
      let pressed = false;
      for (let i = 0; i < 200 && !p.grounded && !p.isBailing && p.wallPlantChain === 0; i++) {
        const seconds = (p.pos.z + 69.48) / Math.max(1, p.speed);
        const press = !pressed && lead !== null && seconds <= lead;
        pressed ||= press;
        tick({ ...hold, jumpHeld: press });
      }
      return entry;
    };
    // 15. The wallplant: X just before the wall turns a wipeout into a trick.
    const endWall = new THREE.Vector3(0, 0, -70), offWall = new THREE.Vector3(0, 0, 1);
    for (const lead of [.03, .1, .18]) {
      const entry = skateIn(-62, lead);
      assert.equal(p.isBailing, false, `a wallplant pressed ${lead}s early wiped out`);
      assert.equal(p.wallPlantChain, 1, `no wallplant ${lead}s before the wall`);
      const pose = () => p.wallPlantPoseDiagnostics, isBoard = () => BOARD_PLANTS.some(c => c.name === pose().shape);
      assert.ok(isBoard(), `a wallplant was drawn as the kick on foot: ${JSON.stringify(pose())}`);
      for (let i = 0; i < 8 && p.wallPlantStickT > dt * 1.5; i++) { tick({}); assert.ok(isBoard()); }
      let d = pose(), held = figure();
      assert.ok(p.wallPlantStickT > 0 && d.cling > .9, `the plant is not fully drawn before the launch: ${JSON.stringify(d)}`);
      const mark = contacts(d, held, endWall, offWall);
      assert.ok(mark.sole < .05 && mark.palm < .08 && mark.deck < .03 && mark.feet < .02, `${d.shape} is off its marks on the wall: ${JSON.stringify({ ...mark, held: undefined })}`);
      assert.ok(held.hips.z + 70 > .3 && held.head.z + 70 > .4, `his body is in the wall: ${JSON.stringify(held.hips)}`);
      // The legs fire against it: what he stands on is still on the wall while the hips drive away.
      for (let i = 0; i < 4 && p.wallPlantStickT > 0; i++) tick({});
      assert.equal(p.lastJumpType, 'Wallplant');
      d = pose();
      const fired = contacts(d, figure(), endWall, offWall);
      assert.ok(isBoard() && d.palm < 1, `the hand did not let go first: ${JSON.stringify(d)}`);
      for (const key in mark.held) if (key.startsWith('foot') || key === 'nose') assert.ok(fired.held[key].distanceTo(mark.held[key]) < .02, `${key} slid ${fired.held[key].distanceTo(mark.held[key])} m as the legs fired`);
      assert.ok(figure().hips.z > held.hips.z + .03, 'the hips did not drive off the deck');
      assert.ok(d.cling > .9, 'the wallplant gave its pose away as it launched');
      assert.ok(p.freeSkate && p.airFromSkate && !p.looseBoard, 'the wallplant lost the board');
      assert.ok(p.axisF.z > .99, `wallplant did not come straight back: ${p.axisF.toArray()}`);
      assert.ok(Math.abs(p.speed - entry * TUNING.wallPlantBoardKeep) < .6, `speed out ${p.speed.toFixed(2)} from ${entry.toFixed(2)} in`);
      assert.ok(p.comboLabels.includes('Wallplant'));
      assert.ok(p.comboMult >= 1, 'the wallplant did not count as a trick');
      // Then the deck comes off the wall and under the feet, and the pose is handed back.
      let peeled = 0;
      for (let i = 0; i < 30 && !p.grounded; i++) { tick({}); if (!peeled && pose().deck === 0) peeled = p.wallPlantAge; }
      assert.ok(peeled > .05 && peeled < .25, `he came off the wall after ${peeled} s`);
      for (let i = 0; i < 240 && !p.grounded; i++) tick({});
      for (let i = 0; i < 12; i++) tick({});
      const after = figure();
      assert.ok(pose().cling === 0 && !p.wallPlantBody.active, 'the wallplant kept the pose after it was over');
      assert.ok(SIDES.every(s => Math.abs(after['onDeck' + s].y - ON_DECK) < .04), 'the deck never came back under the feet');
      assert.ok(p.boardG.userData.skateContact.footError < .01, 'a foot came off the deck on the way out');
      assert.ok(p.grounded && p.freeSkate && !p.isBailing && p.speed > 15, 'the wallplant did not ride away');
    }
    report.push('wallplant 0.03/0.10/0.18 s early, on its marks');

    // 15b. A glancing board approach is too soft to wipe out: the late press
    // counts there too, and the plant leaves on the mirrored line.
    {
      const heading = toward(.866, -.5);
      place(-14, -61.9);
      for (let i = 0; i < 900 && p.pos.z > -67.4; i++) tick({ ...heading, jumpHeld: true });
      assert.ok(p.freeSkate && p.grounded, 'the glancing run never mounted the board');
      tick(heading); // release: ollie
      fly({}, onFace, 90, 'glancing approach');
      assert.equal(p.isBailing, false, 'a glancing wall touch wiped out');
      const into = -p.wallPlantIncoming.z, along = p.wallPlantIncoming.x;
      assert.ok(into > TUNING.wallPlantMinSpeed && into < 8 && along > into, `fixture approach was not glancing: ${into.toFixed(2)} into, ${along.toFixed(2)} along`);
      tick({}); tick({});
      tapX({});
      assert.equal(p.wallPlantChain, 1, 'a late press on a soft board touch did not plant');
      for (let i = 0; i < 8 && p.wallPlantStickT > 0; i++) tick({});
      const out = Math.max(TUNING.wallPlantBoardOutMin, into * TUNING.wallPlantBoardKeep);
      assert.ok(Math.abs(p.speed * p.axisF.z - out) < .05, `glancing plant pushed out at ${(p.speed * p.axisF.z).toFixed(2)}, not ${out.toFixed(2)}`);
      assert.ok(Math.abs(p.speed * p.axisF.x - along * TUNING.wallPlantBoardKeep) < .05, 'glancing plant lost its travel along the wall');
      assert.ok(p.freeSkate && !p.looseBoard && p.comboLabels.includes('Wallplant'));
      report.push(`glancing board plant ${into.toFixed(1)} into / ${along.toFixed(1)} along`);
    }

    // 16. No press is the same wipeout it always was. A press well before the wall is in reach now: the
    // board rules he brought back from the Shopify park reach for a wall from 0.6 s out. A take recorded
    // before them plays by the old buffer, where that press was far too early.
    skateIn(-62, null);
    assert.equal(p.isBailing, true, 'an unplanted wall hit no longer wipes out');
    assert.equal(p.wallPlantChain, 0);
    skateIn(-62, .45);
    assert.equal(p.wallPlantChain, 1, 'a press 0.45 s before the wall is inside the board rules\' reach, and did not plant');
    assert.equal(p.isBailing, false, 'that early plant wiped out');
    {
      const { setLegacyBoardRulesReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
      setLegacyBoardRulesReplay(true);
      try {
        skateIn(-62, .45);
        assert.equal(p.wallPlantChain, 0, 'a take from before the board rules planted from a press far outside its buffer');
      } finally { setLegacyBoardRulesReplay(false); }
    }

    // 17. A trick, a plant and another trick are three entries on one plate.
    {
      place(-8, 20);
      for (let i = 0; i < 900 && p.pos.z > -62; i++) tick({ moveY: 1, jumpHeld: true });
      tick({ moveY: 1 });
      tick({ spinHeld: true }); tick({});
      let pressed = false, flipped = false;
      for (let i = 0; i < 200 && !p.grounded && !p.isBailing; i++) {
        const press = !pressed && (p.pos.z + 69.48) / Math.max(1, p.speed) <= .08;
        pressed ||= press;
        // A second flip once the plant has launched.
        const flip = p.wallPlantChain === 1 && p.wallPlantStickT <= 0 && !flipped;
        flipped ||= flip;
        tick({ jumpHeld: press, spinHeld: flip });
      }
      assert.equal(p.isBailing, false, 'the trick line wiped out');
      assert.equal(p.wallPlantChain, 0, 'landing did not re-arm');
      assert.ok(p.grounded && p.freeSkate);
      report.push(`trick line: ${p.comboLabels.join(' + ') || '(banked)'}`);
    }

    // 18. A second press on the way in is the same request, not a double jump spent before the wall.
    place(1.3, -10);
    runJump(-1, 0);
    fly(toward(-1, 0), () => (p.pos.x + 1.47) / (TUNING.walkSpeed * dt) <= 9, 120, 'approach');
    tapX(toward(-1, 0)); tapX(toward(-1, 0));
    assert.equal(p.doubleJumpAir, false, 'mashing X before the wall spent the double jump');
    fly(toward(-1, 0), () => p.wallPlantChain === 1, 20, 'mashed early press');
    assert.equal(p.airJumpUsed, false);

    // 19. A take recorded before the move replays without it, one from before its new drawing keeps the picture it had,
    // and new takes say they have both.
    {
      const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
      const recorder = new Recorder(); recorder.start('wall-plant-fixture');
      const take = recorder.export();
      const { legacyWallPlantPose } = await server.ssrLoadModule('/src/wallPlantPolicy.ts');
      assert.equal(take.wallPlantPolicy, 2);
      assert.ok(isReplayFile(take) && isReplayFile({ ...take, wallPlantPolicy: 1 }));
      assert.equal(isReplayFile({ ...take, wallPlantPolicy: 3 }), false);
      const replayer = new Replayer();
      // (the board's plant was slower and lower then: a take carries the numbers it was made with)
      replayer.begin({ ...take, wallPlantPolicy: 1, tuning: { ...take.tuning, wallPlantBoardUp: 10, wallPlantBoardOutMin: 8 } });
      try {
        assert.equal(legacyWallPlantPose(), true, 'a take from before the new drawing was drawn the new way');
        assert.deepEqual([TUNING.wallPlantBoardUp, TUNING.wallPlantBoardOutMin], [10, 8], 'a take did not bring its own board plant');
        place(1.3, -10);
        runJump(-1, 0);
        fly(toward(-1, 0), onFace);
        tick({ ...toward(-1, 0), jumpHeld: true });
        const old = p.wallPlantPoseDiagnostics;
        assert.ok(old.seat > .9 && old.shape === undefined, `an old take lost the crouch it was made with: ${JSON.stringify(old)}`);
      } finally { replayer.end(); }
      assert.equal(legacyWallPlantPose(), false, 'the old picture outlived its take');
      assert.deepEqual([TUNING.wallPlantBoardUp, TUNING.wallPlantBoardOutMin], [saved.wallPlantBoardUp, saved.wallPlantBoardOutMin]);
      delete take.wallPlantPolicy;
      replayer.begin(take);
      try {
        place(1.3, -10);
        runJump(-1, 0);
        fly(toward(-1, 0), () => p.pos.x < -1.45, 60, 'legacy approach');
        for (let i = 0; i < 3; i++) tick(toward(-1, 0));
        assert.equal(onFace(), false, 'a legacy take was offered a kick');
        tapX(toward(-1, 0));
        assert.equal(p.wallPlantChain, 0);
        assert.equal(p.doubleJumpAir, true, 'a legacy take lost its double jump at the wall');
      } finally { replayer.end(); }
      place(1.3, -10);
      runJump(-1, 0);
      fly(toward(-1, 0), onFace, 60, 'approach after the legacy take');
    }
    report.push('mashed early press, legacy replays');

    // The drawing of older takes: the body squashes into the wall, stretches off it
    // and ends exactly neutral; segments deform independently, and on the board
    // the deck keeps both leg lengths.
    {
      const { sampleWallPlantMotion, WALL_PLANT_RELEASE_SECONDS } = await server.ssrLoadModule('/src/wallPlantMotion.ts');
      const leg = 'deform.leg.lower.left.length', torso = 'deform.torso.length', forearm = 'deform.arm.lower.left.length';
      const planted = sampleWallPlantMotion(1, -1, false).deformations;
      assert.ok(planted[leg] < .85 && planted[torso] < .9 && planted[leg] > .7, `the plant did not compress: ${JSON.stringify(planted)}`);
      const pushed = sampleWallPlantMotion(1, .06, false).deformations;
      assert.ok(pushed[leg] > 1.15 && pushed[torso] > 1.08, `the push did not stretch: ${JSON.stringify(pushed)}`);
      assert.ok(pushed[forearm] < pushed[leg], 'the arms did not trail the legs');
      let rebound = false;
      for (let age = 0; age <= WALL_PLANT_RELEASE_SECONDS + .08; age += 1 / 120) {
        const d = sampleWallPlantMotion(1, age, false).deformations;
        for (const value of Object.values(d)) assert.ok(value > .7 && value < 1.35, `segment length left its range at ${age.toFixed(3)}: ${value}`);
        rebound ||= d[leg] < .999 && age > .1;
      }
      assert.ok(rebound, 'the release never rebounded past neutral');
      const settled = sampleWallPlantMotion(1, WALL_PLANT_RELEASE_SECONDS + .05, false);
      assert.ok(Object.values(settled.deformations).every(value => value === 1), 'the release did not end neutral');
      assert.ok(settled.knee === 0 && settled.spine === 0 && settled.armSwing === 0, 'the pose did not end neutral');
      const deck = sampleWallPlantMotion(1, .06, true).deformations;
      assert.ok(!(leg in deck) && deck[torso] > 1, 'the board plant stretched the legs off the deck');
    }
    report.push('squash, stretch, rebound and neutral settle');

    // ...the curves of its crouch, its push and its leap.
    {
      const m = await server.ssrLoadModule('/src/wallPlantMotion.ts');
      const c = m.WALL_PLANT_CROUCH;
      // Three points on the face, hips sat back off it between them.
      assert.ok(c.footHigh.up > c.footLow.up + .2 && c.footHigh.along - c.footLow.along > .7, 'the stance is not wide and staggered');
      assert.ok(c.hand.along < c.footLow.along && c.hand.up > c.footHigh.up, 'the palm is not planted up and out past the low foot');
      assert.ok(c.seat.out > .25 && c.seat.out < .6 && c.seat.up > c.footLow.up && c.seat.up < c.footHigh.up, 'the hips do not sit back between the feet');
      assert.ok(c.twist > .3 && c.twist < 1.2 && c.lean > 0 && c.lean < m.WALL_PLANT_LEAN, 'the trunk is not coiled short of the launch line');
      // On the board: sat back off the deck, the palm up past the head, and the hips driven out as the legs fire.
      const perch = m.WALL_PLANT_PERCH;
      assert.ok(perch.seat.out > .15 && perch.seat.out < .5 && perch.hand.up > c.hand.up && perch.hand.along < 0, 'the perch is not a cling on the deck');
      assert.ok(Math.hypot(perch.drive.out, perch.drive.up) > Math.hypot(perch.seat.out, perch.seat.up) + .3 && Math.hypot(perch.drive.out, perch.drive.up) < .85,
        'the legs do not fire to a reachable stretch');
      assert.ok(perch.tilt > .1 && perch.tilt < .7 && m.WALL_PLANT_PEEL_FROM < m.WALL_PLANT_PUSH_SECONDS && m.WALL_PLANT_PEEL_SECONDS > .08);
      // The lag: none before the launch, building through the push, spent by the end of the catch.
      assert.equal(m.wallPlantPushLag(0), 0);
      assert.equal(m.wallPlantPushLag(-1), 0);
      const end = m.WALL_PLANT_PUSH_SECONDS + m.WALL_PLANT_CATCH_SECONDS;
      assert.equal(m.wallPlantPushLag(end), 0, 'the drawn body never catches the real one up');
      assert.equal(m.wallPlantPushLag(end + 1), 0);
      let lagPeak = 0, lagBefore = 0;
      for (let t = 0; t <= end; t += 1 / 240) {
        const lag = m.wallPlantPushLag(t);
        assert.ok(lag >= 0 && lag < t + 1e-9, `the drawn body went backwards or ahead at ${t.toFixed(3)}`);
        assert.ok(Math.abs(lag - lagBefore) < .004, `the lag jumped at ${t.toFixed(3)}`);
        lagPeak = Math.max(lagPeak, lag); lagBefore = lag;
      }
      assert.ok(lagPeak > .025 && lagPeak < m.WALL_PLANT_PUSH_SECONDS, `the push holds the body back ${lagPeak} s`);
      assert.equal(m.wallPlantPushProgress(0), 0);
      assert.equal(m.wallPlantPushProgress(m.WALL_PLANT_PUSH_SECONDS), 1);
      // The leap: nothing before the launch or after its window, and each part peaks inside it.
      for (const t of [-1, 0, m.WALL_PLANT_LEAP_SECONDS, m.WALL_PLANT_LEAP_SECONDS + 1])
        assert.deepEqual(m.sampleWallPlantLeap(t), { spread: 0, arch: 0, drive: 0, trail: 0 });
      const peaks = { spread: 0, arch: 0, drive: 0, trail: 0 };
      for (let t = 0; t < m.WALL_PLANT_LEAP_SECONDS; t += 1 / 240)
        for (const [key, value] of Object.entries(m.sampleWallPlantLeap(t))) {
          assert.ok(value >= 0 && value <= 1, `leap ${key} left 0..1 at ${t.toFixed(3)}`);
          peaks[key] = Math.max(peaks[key], value);
        }
      assert.ok(Object.values(peaks).every(value => value > .9), `a part of the leap never arrives: ${JSON.stringify(peaks)}`);
    }

    // The plant as it ends up on the rig, on the production player.
    {
      const pose = () => p.wallPlantPoseDiagnostics;
      const off = () => { const d = pose(); return d.seat === 0 && d.soles === 0 && d.palm === 0 && d.deck === 0; };
      // A wall can offer a kick throughout an ordinary jump without taking
      // over the feet, hand, head or body tilt, even if we keep pushing in.
      const assertUnplanted = () => {
        const d = pose();
        assert.ok(off() && d.cling === 0 && d.look === 0 && d.lean === 0 && d.leap === 0 && d.shape == null,
          `wall contact posed a jump without a plant press: ${JSON.stringify(d)}`);
      };
      place(1.3, -10);
      runJump(-1, 0);
      fly(toward(-1, 0), onFace);
      assertUnplanted();
      for (let i = 0; i < 60 && !p.grounded; i++) {
        tick(toward(-1, 0));
        assertUnplanted();
      }
      assert.ok(p.grounded && p.wallPlantChain === 0, 'a passive wall touch should end in a normal landing');

      // A late press has no reach to come in by: it shows at once, and is whole before he launches.
      place(1.3, -10);
      runJump(-1, 0);
      assert.ok(off() && pose().cling === 0, 'the crouch was drawn in open air');
      fly(toward(-1, 0), onFace);
      for (let i = 0; i < 6; i++) {
        tick(toward(-1, 0));
        assertUnplanted();
      }
      assert.ok(onFace(), 'the late press window closed early');
      tick({ ...toward(-1, 0), jumpHeld: true });
      const side = pose().side, begun = pose().cling;
      assert.ok(begun > .05 && begun < .5, `the accepted press ${begun > .4 ? 'threw him onto the wall in one frame' : 'did not start the plant'}: ${begun}`);
      let d = pose();
      for (let i = 0; i < 6 && p.wallPlantStickT > dt * 1.5; i++) { const was = pose().cling; tick({ jumpHeld: i < 1 }); assert.ok(pose().cling > was, 'the plant did not keep coming'); }
      d = pose();
      assert.ok(p.wallPlantStickT > 0, 'the fixture plant did not hold');
      assert.equal(d.side, side, 'the chest changed sides during the plant');
      assert.ok(d.cling > .8 && d.soles > .95 && d.palm > .85, `the plant is not fully drawn before the launch: ${JSON.stringify(d)}`);
      const plantHips = figure().hips;
      // The push: the palm lets go first, the hips drive out, the soles are still on the wall.
      const toes = () => { const now = figure(); return Math.max(now.footLeft.x, now.footRight.x) + 2; };
      fly({}, () => p.wallKickAir, 6, 'plant hold');
      d = pose();
      assert.ok(d.soles > .9 && d.soleError < .03, `the soles left the wall with the launch: ${JSON.stringify(d)}`);
      assert.ok(d.palm < 1, 'the palm did not let go first');
      assert.ok(toes() < .04, `the soles are drawn ${toes()} m off the wall as the legs fire`);
      p.applyRenderInterpolation(1);
      const held = Math.max(p.renderPosition.distanceTo(p.pos), p.group.position.distanceTo(p.pos));
      p.restoreRenderPose();
      assert.ok(held < 1e-6, 'the camera or his root was held back with the drawing');
      tick({});
      d = pose();
      assert.ok(d.soles > .9 && toes() < .04, `the soles are drawn ${toes()} m off the wall in the push`);
      assert.ok(figure().hips.x > plantHips.x + .1, 'the hips did not drive off the wall while the feet pushed');
      // Then everything lets go, the leap plays, and nothing is left behind.
      let leap = 0;
      for (let i = 0; i < 11; i++) { tick({}); leap = Math.max(leap, pose().leap); }
      const clear = figure();
      assert.ok(pose().seat === 0 && pose().palm === 0 && Math.min(clear.footLeft.x, clear.footRight.x) + 2 > .4, `a contact outlived the push: ${JSON.stringify(pose())}`);
      assert.ok(leap > .5 && pose().flight, 'no leap followed the push');
      assert.ok(pose().next, 'the leap did not turn into the reach for the wall across');
      const x = p.pos.x;
      for (let i = 0; i < 60 && !p.grounded; i++) tick({});
      assert.ok(p.pos.x > x, 'the fixture kick stopped');
      for (let i = 0; i < 12; i++) tick({});
      assert.ok(pose().leap === 0 && pose().cling === 0 && !p.wallPlantBody.active, 'the leap never ended');
      // An early press reaches for the wall on the way in, the same side all the way.
      place(1.3, -10);
      runJump(-1, 0);
      fly(toward(-1, 0), () => p.pos.x < -.55, 60, 'approach');
      tick({ ...toward(-1, 0), jumpHeld: true });
      assert.ok(p.wallPlantBufferT > 0, 'the fixture early press was not taken');
      let early = 0, reached = 0;
      for (let i = 0; i < 14 && p.wallPlantChain === 0; i++) { tick(toward(-1, 0)); if (p.wallPlantChain) break; early = pose().side; reached = Math.max(reached, pose().cling); }
      assert.equal(p.wallPlantChain, 1, 'the fixture early press did not plant');
      assert.ok(reached > .3, `no reach for the wall on the way in: ${reached}`);
      assert.equal(pose().side, early, 'the chest changed sides between the reach and the plant');
      // A running jump's somersault keeps the trunk while it turns: part of
      // the crouch under a body going head over heels changes sides as it
      // passes upside down, and throws him belly up. Contact leaves the
      // turn alone and an accepted plant still takes the whole body.
      const { JAK_DIRECT_PHYSICS } = await server.ssrLoadModule('/src/animation/jakDirectMotion.ts');
      p.onFootJumpStudy = { ...JAK_DIRECT_PHYSICS, flip: true };
      try {
        place(24.8, -10);
        runJump(1, 0, 36, 8);
        assert.ok(p.footJumpStudyLaunch?.flip, 'the fixture run-up did not commit a somersault');
        fly(toward(1, 0), onFace, 60, 'somersault to the lone wall');
        for (let i = 0; i < 8; i++) {
          tick(toward(1, 0));
          assert.ok(onFace() && p.footStudyFlipProgress < 1, 'the fixture somersault was round before the window closed');
          assert.ok(off() && pose().cling === 0, `the wall was braced on under a somersault: ${JSON.stringify(pose())}`);
        }
        tick({ ...toward(1, 0), jumpHeld: true });
        for (let i = 0; i < 6 && p.wallPlantStickT > dt * 1.5; i++) tick({ jumpHeld: i < 1 });
        d = pose();
        assert.ok(p.wallPlantStickT > 0, 'the fixture plant out of a somersault did not hold');
        assert.ok(d.cling > .8 && d.soles > .95, `the plant out of a somersault is not fully drawn: ${JSON.stringify(d)}`);
      } finally { p.onFootJumpStudy = null; }
    }
    report.push('ordinary wall contact, late plant, pinned soles, push, leap, reach, somersault');

    // ---- THE CHAIN ---------------------------------------------------------
    // 20. In the shaft a level is built on (4.8 m, a kick on every beat of 28 steps), on foot and on the board.
    {
      const foot = climb('foot', 11), board = climb('board', 11);
      const steady = r => r.plants.slice(3).map((q, i) => ({ gain: q.y - r.plants[i + 2].y, steps: q.n - r.plants[i + 2].n }));
      const mean = list => list.reduce((a, b) => a + b, 0) / list.length;
      const [kick, plant] = [foot, board].map(r => ({ gain: mean(steady(r).map(q => q.gain)), steps: mean(steady(r).map(q => q.steps)) }));
      assert.ok(Math.abs(kick.gain - 2.23) < .03 && Math.abs(kick.steps - 28) < .2, `the kick on foot moved: ${kick.gain.toFixed(2)} m in ${kick.steps.toFixed(1)} steps`);
      assert.ok(Math.abs(plant.gain / kick.gain - 1) < .1, `the board climbs ${plant.gain.toFixed(2)} m a plant, the kick ${kick.gain.toFixed(2)}`);
      assert.ok(Math.abs(plant.steps - 28) < .5, `the board plants every ${plant.steps.toFixed(1)} steps, not on the beat`);
      report.push(`4.8 m shaft: kick +${kick.gain.toFixed(2)} m / ${kick.steps.toFixed(0)} steps, board +${plant.gain.toFixed(2)} m / ${plant.steps.toFixed(0)}`);

      // 21. No shape twice running, every one of them in a long climb, and the same climb twice is the same picture.
      for (const [mode, r, plants, leaps] of [['foot', foot, FOOT_PLANTS, FOOT_LEAPS], ['board', board, BOARD_PLANTS, BOARD_LEAPS]]) {
        assert.ok(plants.length >= 4 && leaps.length >= 4, `only ${plants.length} plants and ${leaps.length} leaps ${mode}`);
        for (const [what, seen, cards] of [['plant', r.shapes, plants], ['leap', r.leaps, leaps]]) {
          assert.ok(seen.every(Boolean), `a ${what} ${mode} had no shape: ${seen}`);
          assert.ok(seen.every((name, i) => name !== seen[i - 1]), `the same ${what} twice running ${mode}: ${seen}`);
          assert.deepEqual([...new Set(seen)].sort(), cards.map(c => c.name).sort(), `a long climb ${mode} never shows every ${what}: ${seen}`);
          for (let i = 0; i + 4 <= seen.length; i++) assert.ok(new Set(seen.slice(i, i + 4)).size >= 3, `${what}s ${mode} go round in too small a circle: ${seen}`);
        }
        const again = climb(mode, 11);
        assert.deepEqual([again.shapes, again.leaps], [r.shapes, r.leaps], `the same climb ${mode} was drawn otherwise the second time`);
      }
      report.push(`foot: ${foot.shapes.slice(0, 5).join(' ')} / ${foot.leaps.slice(0, 5).join(' ')}; board: ${board.shapes.slice(0, 5).join(' ')} / ${board.leaps.slice(0, 5).join(' ')}`);

      // 22. Every shape on its marks, and nothing jumping from frame to frame. Each side of him to the lens, both stances.
      const looks = [];
      for (const [mode, options] of [['foot', {}], ['foot', { lens: [1, 0, 0] }], ['board', {}], ['board', { lens: [1, 0, 0] }], ['board', { stance: -1 }]]) {
        const r = climb(mode, 11, options);
        looks.push(assertDrawn(r, `${mode} ${JSON.stringify(options)}`));
      }
      // ...and with the stick held toward the next wall, more or less: on the board that turns him, and the turn ends at
      // the wall. He is drawn going for it all the same (a stick a little off the line took every leap from him, once).
      for (const stick of [0, .5, -1]) {
        const r = climb('board', 11, { stick });
        looks.push(assertDrawn(r, `board, stick ${stick} off the line`));
        assert.deepEqual([r.shapes, r.leaps], [board.shapes, board.leaps], `a stick ${stick} off the line changed the shapes`);
      }
      report.push(`pinned in every shape: soles ${(Math.max(...looks.map(q => q.sole)) * 100).toFixed(1)} cm, palms ${(Math.max(...looks.map(q => q.palm)) * 100).toFixed(1)}, wheels ${(Math.max(...looks.map(q => q.deck)) * 100).toFixed(1)}`);
      report.push(`most a frame: hips ${Math.max(...looks.map(q => q.hips)).toFixed(2)} m, head ${Math.max(...looks.map(q => q.head)).toFixed(2)}, hands ${Math.max(...looks.map(q => q.hands)).toFixed(2)}, feet and deck ${Math.max(...looks.map(q => q.rest)).toFixed(2)}`);

      // 23. The drawing decides nothing: the same climb with it and without, step by step, in his path and in the box that
      // takes fruit and breaks crates; and what is under it goes back exactly as it was before the next step begins.
      const nodes = [], apart = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))); p.group.traverse(n => nodes.push(n));
      const stand = () => nodes.flatMap(n => [n.position.x, n.position.y, n.position.z, n.quaternion.x, n.quaternion.y, n.quaternion.z, n.quaternion.w, n.scale.x, n.scale.y, n.scale.z, ...(n.morphTargetInfluences ?? [])]);
      for (const mode of ['foot', 'board']) {
        const told = () => ({ path: [...p.pos.toArray(), p.vVel, p.speed, p.state].join(','), box: [...p.characterBounds.min.toArray(), ...p.characterBounds.max.toArray()] });
        const run = () => { const out = []; climb(mode, 5, { tail: 90, watch: () => out.push(told()) }); return out; };
        const drawn = run();
        p.drawWallPlant = () => {};
        const bare = run();
        delete p.drawWallPlant;
        assert.equal(drawn.length, bare.length);
        assert.deepEqual(drawn.map(q => q.path), bare.map(q => q.path), `the drawing ${mode} moved him`);
        const box = Math.max(...drawn.map((q, i) => apart(q.box, bare[i].box)));
        assert.ok(box < 1e-12, `the drawing ${mode} moved his box ${box} m`); // (nothing but rounding)
        const draw = p.drawWallPlant, step = p.step; let below = null, worst = 0, count = 0;
        p.drawWallPlant = seconds => { p.wallPlantBody?.restore(); below = stand(); draw.call(p, seconds); if (!p.wallPlantBody?.active) below = null; };
        p.step = (...args) => {
          if (below) { p.wallPlantBody.restore(); const now = stand(); for (let i = 0; i < now.length; i++) worst = Math.max(worst, Math.abs(now[i] - below[i])); count++; below = null; }
          return step.apply(p, args);
        };
        try { climb(mode, 5, { tail: 90 }); } finally { delete p.drawWallPlant; delete p.step; }
        assert.ok(count > 120 && worst < 1e-9, `the pose under the drawing did not come back ${mode}: ${worst} over ${count} steps`);
        assert.ok(!p.wallPlantBody.active && p.wallPlantPoseDiagnostics.cling === 0, `something of the chain was still drawn ${mode} after the landing`);
      }
      // ...and a respawn in the middle of it leaves nothing: he stands as one who never planted (his legs came out
      // shorter from every restart in a plant, once), and the shapes start again from the first.
      const bones = () => { p.group.updateMatrixWorld(true); return SIDES.flatMap(side => [['hip', 'knee'], ['knee', 'ankle'], ['shoulder', 'elbow'], ['elbow', 'wrist']].map(([a, b]) => spot(joint(a + side)).distanceTo(spot(joint(b + side))))); };
      const back = hard => { p.respawn(l, hard, false, { position: new THREE.Vector3(1.3, .05, -10), heading: new THREE.Vector3(0, 0, -1) }); for (let i = 0; i < 20; i++) tick({}); };
      back(true); const whole = stand(); back(false); const long = bones();
      for (const mode of ['foot', 'board']) for (const tail of [0, 3, 9, 16]) {
        const first = climb(mode, 3, { tail });
        assert.ok(p.wallPlantBody.active, `the fixture climb ${mode} was not cut in the middle`);
        back(false);
        assert.ok(!p.wallPlantBody.active && p.wallPlantPoseDiagnostics.shape == null, `a return to the checkpoint kept the plant ${mode}`);
        assert.ok(apart(bones(), long) < 1e-3, `a return to the checkpoint ${tail} steps after a plant ${mode} left his bones ${(apart(bones(), long) * 100).toFixed(1)} cm out`);
        assert.deepEqual(climb(mode, 3, { tail }).shapes, first.shapes, `a return to the checkpoint did not start the shapes ${mode} again`);
        back(true);
        assert.ok(apart(stand(), whole) < 1e-9, `a restart ${tail} steps after a plant ${mode} left him ${apart(stand(), whole)} out`);
      }
      report.push('the drawing moves neither him nor his box, and comes off whole');
    }

    // 24. Out of a plant into something else, and that smoothly too: a trick takes the pose and he turns into it; a wall he
    // was already reaching for, and got no kick from, lets go of him again; and a plant catches him in the middle of a flip.
    const leaving = (flipping = .5) => {
      const off = (sample, steps) => { let left = steps; return () => p.wallPlantAge > .05 && left-- > 0 ? sample : {}; }, flip = { spinHeld: true, moveX: -1 }, grab = { grabHeld: true, moveX: 1 };
      const flips = () => { let left = 0, wall = 1; return k => { if (k !== wall) { wall = k; left = 2; } return p.wallPlantAge > .03 && left-- > 0 ? { spinHeld: true, moveX: k % 2 ? 1 : -1 } : {}; }; };
      const most = {};
      for (const [what, limit, mode, kicks, options] of [
        ...[1, -1].flatMap(stance => [
          ['a flip', flipping, 'board', 1, { stance, tail: 50, after: off(flip, 2) }],
          ['a grab', .65, 'board', 1, { stance, tail: 50, after: off(grab, 24) }],
          ['a tapped grab', .78, 'board', 1, { stance, tail: 50, after: off(grab, 3) }]]),
        ['a wall missed on foot', .4, 'foot', 2, { tail: 70 }],
        ['a wall missed on the board', .5, 'board', 2, { tail: 70 }],
        ['a wall missed with the stick held', .75, 'board', 7, { tail: 70, stick: -1 }],
        ['a flip between every two walls', .8, 'board', 5, { between: flips() }]]) {
        const { rows } = climb(mode, kicks, options); let worst = 0, where = '';
        rows.forEach(({ at, chain, hold, d }, i) => {
          const was = rows[i - 1]?.at; if (!was || chain === 1 && hold) return;
          for (const key of ['hips', 'head', ...SIDES.flatMap(s => ['hand' + s, 'foot' + s, 'knee' + s, 'elbow' + s]), ...mode === 'board' ? ['nose', 'tail'] : []]) {
            const moved = at[key].clone().sub(at.root).sub(was[key]).add(was.root).length();
            if (moved > worst) { worst = moved; where = `${key}, step ${i} of ${rows.length}, ${hold ? `on the wall as ${d.shape}` : `after ${d.shape}`}`; }
          }
        });
        if (process.env.WALL_PLANT_TABLE) console.log(`${what}: ${worst.toFixed(3)} m, ${where}`);
        assert.ok(rows.length > 20, `${what}: the fixture came to an end at once`);
        assert.ok(worst <= limit, `${what} after a plant ${mode} moves his ${where} ${worst.toFixed(2)} m in one frame`);
        most[what] = Math.max(most[what] ?? 0, worst);
      }
      return Object.entries(most).map(([what, value]) => `${what} ${value.toFixed(2)} m`).join(', ');
    };
    leaving(.62); // (a flip before the game's own animation is in has him wider)

    // 25. X comes late, as a thumb's does: up to the end of the late window that costs time and not height. (On foot he falls
    // a metre in eight steps, and a kick from down there gained a third of its height once. On the board the lane of a
    // side view sent him out of reach of the wall in seven.) From the third wall on: the second he meets so near its lower
    // edge that he would be under it.
    {
      const LATE = [2, 4, 6, 8, 10, 12], mean = list => list.reduce((a, b) => a + b, 0) / list.length, table = [];
      const rises = r => r.met.slice(3).map((q, i) => q.y - r.met[i + 2].y), beat = r => mean(r.met.slice(3).map((q, i) => q.n - r.met[i + 2].n));
      p.drawWallPlant = () => {};
      try {
        for (const [mode, lane] of [['foot', false], ['board', false], ['board', true]]) {
          const label = `${mode}${lane ? ' in the lane' : ''}`, run = late => climb(mode, 8, { late, lateFrom: 3, look: false, lane }), prompt = run(0);
          for (const late of LATE) {
            const r = run(late), gain = mean(rises(r)) / mean(rises(prompt));
            assert.ok(gain > (late > 10 ? .84 : .9), `${label}, ${late} steps late, a kick is worth ${(gain * 100).toFixed(0)} % of one in time (${rises(r).map(v => v.toFixed(2)).join(' ')} m)`);
            if (process.env.WALL_PLANT_TABLE) console.log(`${label}, ${late} steps late: ${rises(r).map(v => v.toFixed(2)).join(' ')} m, ${(gain * 100).toFixed(0)} % of one in time, ${(beat(r) - beat(prompt)).toFixed(1)} steps later, off at ${r.plants.map(q => q.up.toFixed(1)).join(' ')} m/s`);
            assert.ok(Math.max(...rises(r)) < Math.max(...rises(prompt)) + .2, `${label}, ${late} steps late, a kick goes higher than one in time`);
            const lost = beat(r) - beat(prompt);
            assert.ok(Math.abs(lost - late) <= 1.5, `${label}, ${late} steps late, a kick costs ${lost.toFixed(1)} steps`);
            if (late === 8) table.push(`${label} ${(gain * 100).toFixed(0)} %`);
          }
        }
        // In the lane he is off the wall by then, more than an ordinary reach: the hold has him back on it before he goes.
        let off = 0, back = 0;
        climb('board', 4, { late: 10, lateFrom: 3, look: false, lane: true, watch: () => {
          const n = p.wallPlantNormal, gap = (p.pos.x - p.wallPlantSpot.x) * n.x + (p.pos.z - p.wallPlantSpot.z) * n.z;
          if (onFace()) off = Math.max(off, gap);
          if (p.wallPlantStickT > 0 && p.wallPlantStickT < dt) back = Math.max(back, Math.abs(gap));
        } });
        assert.ok(off > CONST.wallPlantReach + .1, `the fixture lane sent him only ${off.toFixed(2)} m off the wall`);
        assert.ok(back < 1e-3, `he left ${back.toFixed(3)} m beside the spot he was planted on`);
        // A long fall past a wall is not thrown back whole: at most twice as far up as a kick in time.
        p.respawn(l, true, false, { position: new THREE.Vector3(SHAFT.x, 34, SHAFT.far + 3), heading: new THREE.Vector3(0, 0, -1) });
        fly(toward(0, -1), onFace, 90, 'fall to the face');
        for (let i = 0; i < 9; i++) tick(toward(0, -1));
        tick({ ...toward(0, -1), jumpHeld: true });
        assert.equal(p.wallPlantChain, 1, 'a late press out of a long fall did not plant');
        assert.ok(Math.abs(p.wallPlantLaunch.y - TUNING.wallPlantUp * Math.SQRT2) < 1e-6, `a long fall kicks off at ${p.wallPlantLaunch.y.toFixed(1)} m/s`);
        // In time, or not at all: nothing of this. Step for step the path of a take from before it, whose late kicks started
        // from where he had slid to.
        const { Recorder, Replayer } = await server.ssrLoadModule('/src/replay.ts'), recorder = new Recorder(), replayer = new Replayer();
        recorder.start('wall-plant-fixture'); const old = { ...recorder.export(), wallPlantPolicy: 1 };
        for (const mode of ['foot', 'board']) for (const lane of [false, true]) {
          const path = options => { const out = []; const r = climb(mode, 3, { look: false, lane, ...options, watch: () => out.push([...p.pos.toArray(), p.vVel, p.speed].join(',')) }); return { out, up: r.plants.map(q => q.up) }; };
          const now = path({ tail: 70 }); // (in time three times; the fourth wall is missed)
          replayer.begin(old);
          try {
            assert.deepEqual(path({ tail: 70 }).out, now.out, `a plant in time or a missed wall ${mode} is not what it was`);
            assert.ok(path({ late: 6 }).up.every(up => up === (mode === 'board' ? TUNING.wallPlantBoardUp : TUNING.wallPlantUp)), `a late kick in an old take ${mode} pushed harder than it did`);
          } finally { replayer.end(); }
        }
      } finally { delete p.drawWallPlant; }
      // He is drawn waiting on the wall, sliding down it: the same shapes on the same marks as in time.
      for (const [mode, options] of [['foot', {}], ['board', {}], ['board', { lane: true }]]) {
        const r = climb(mode, 7, { late: 9, lateFrom: 3, ...options });
        assertDrawn(r, `${mode}, nine steps late ${JSON.stringify(options)}`);
        const prompt = climb(mode, 7, { ...options });
        assert.deepEqual([r.shapes, r.leaps], [prompt.shapes, prompt.leaps], `late kicks ${mode} changed the shapes`);
      }
      report.push(`8 steps late a kick is worth: ${table.join(', ')} of one in time`);
    }

    // 26. A single plant off a fast run: well over what it was (1.47 m), and no moon jump.
    {
      skateIn(-62, .1);
      assert.equal(p.wallPlantChain, 1);
      const from = p.pos.y; let top = from, air = 0;
      for (; air < 240 && !p.grounded; air++) { tick({}); top = Math.max(top, p.pos.y); }
      assert.ok(top - from > 2.2 && top - from < 2.45, `a lone wallplant went up ${(top - from).toFixed(2)} m`);
      assert.ok(p.freeSkate && !p.isBailing, 'the lone wallplant was not ridden away');
      report.push(`lone wallplant +${(top - from).toFixed(2)} m, ${(air * dt).toFixed(2)} s in the air`);
    }

    // 27. Deterministic: the same inputs make the same run.
    const record = () => {
      place(1.3, -10);
      runJump(-1, 0);
      const trace = []; let arm = true;
      for (let i = 0; i < 120; i++) {
        const press = arm && onFace(); arm = !press;
        tick({ ...(p.wallPlantChain ? {} : toward(-1, 0)), jumpHeld: press });
        trace.push(p.pos.toArray().join(','));
      }
      return trace.join('|');
    };
    assert.equal(record(), record(), 'two identical runs diverged');

    // 28. The same in the set-up every game page puts on him once its files are in: the gameplay animation, and the
    // rider of the Shopify parks, who had a board plant of his own.
    {
      await dress(p, scene, server);
      for (const mode of ['foot', 'board']) assertDrawn(climb(mode, 7), `${mode} in the game's own set-up`);
      assertDrawn(climb('board', 7, { stick: .5 }), `board in the game's own set-up, the stick off the line`);
      for (const mode of ['foot', 'board']) assertDrawn(climb(mode, 7, { late: 9, lateFrom: 3, lane: mode === 'board' }), `${mode} in the game's own set-up, nine steps late`);
      report.push('the same in the live animation set-up', `leaving a plant, most a frame: ${leaving()}`);

      // 29. A Spin after every kick, as boxes hung in a shaft ask for. The whirling model stands in for him meanwhile, and
      // he comes out of it where the climb has got to: the same shapes on the same marks. (Only his trunk is longer, as a
      // spin leaves it, and settles on the way to the wall.)
      const spins = () => { let left = 0, wall = 1; return k => { if (k !== wall) { wall = k; left = 2; } return p.wallPlantAge > .03 && left-- > 0 ? { spinHeld: true } : {}; }; };
      const plain = climb('foot', 7), spun = climb('foot', 7, { between: spins() }), whirl = spun.rows.filter(row => !row.seen).length;
      assert.ok(whirl >= 6 * 15, `six spins hid him for ${whirl} steps only`);
      assert.deepEqual([spun.shapes, spun.leaps, spun.rows.length], [plain.shapes, plain.leaps, plain.rows.length], 'a Spin after every kick changed the climb');
      assertDrawn(spun, 'foot with a Spin after every kick');
      let apart = 0, where = '';
      spun.rows.forEach((row, i) => {
        if (!row.seen) return;
        for (const key of ['root', 'hips', 'head', ...SIDES.flatMap(s => ['hand' + s, 'foot' + s, 'knee' + s, 'elbow' + s])]) {
          const off = row.at[key].distanceTo(plain.rows[i].at[key]); if (off > apart) { apart = off; where = `${key}, plant ${row.chain}, ${row.hold ? 'on the wall' : `${row.age.toFixed(2)} s after it`}`; }
        }
      });
      if (process.env.WALL_PLANT_TABLE) console.log(`a Spin after every kick: ${apart.toFixed(3)} m apart, ${where}`);
      assert.ok(apart < .2, `out of a Spin between two kicks he comes ${apart.toFixed(2)} m from where he belongs (${where})`);
      report.push('a Spin after every kick leaves the climb as it is');
    }

    console.log(`PASS wall plant: ${report.join('; ')}.`);
    void velocity;
  } finally { Object.assign(TUNING, saved); }
}, { source: () => source, levelId: 'wall-plant-fixture' });

/** What every game page puts on the player once its files are in (src/main.ts): the gameplay animation, and the rider of
 * the Shopify parks. */
async function dress(p, scene, server) {
  globalThis.self ??= globalThis; navigator.userAgent ??= 'Headless wall plant'; // (the glb loader asks)
  const asset = path => readFile(new URL('../public/' + path, import.meta.url)), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const glb = async file => { const bytes = await asset('skate/assets/' + file); return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), ''); };
  const motion = async file => JSON.parse(gunzipSync(await asset('motion-study/' + file + '.json.gz')));
  const [rider, bank, jak, skate] = await Promise.all([glb('rider-8hLA3rnq.glb'), glb('clips-Cp8eKOfk.glb'), motion('jak/motion'), motion('skate/gameplay')]);
  const [a, { createCharacterAnimationRuntime }, { gameplayAnimationDocument, GameplayAnimationPresentation }, { ParkRiderPose }] =
    await Promise.all(['animation/index', 'characterAnimationRuntime', 'gameplayAnimationScheme', 'shopifySkate/riderPose'].map(name => server.ssrLoadModule('/src/' + name + '.ts')));
  const rig = a.RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  createCharacterAnimationRuntime(p, gameplayAnimationDocument(a.createPlayerStarterAnimationSuite(rig), rig, jak));
  const presentation = new GameplayAnimationPresentation(p, scene, { jak, skate, ink: new THREE.Texture() });
  new ParkRiderPose(p, presentation.skate.retarget.board, { root: rider.scene, clips: bank.animations }).install(presentation.skate);
  p.shopifyBoardWallPlant = true;
}
