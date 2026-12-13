import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as THREE from 'three';
import { createServer } from 'vite';

// The uniform park camera's controls, driven through the production class
// with a stand-in rider: the look while rolling, the strafe switch, a
// walker's walk heading, the mouse drag, the course-surface overlay that
// replaced the older chase cameras, the phone lens, the tuner rows at their
// Shopify defaults and the placement that hands the stick his own heading.
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true, hmr: false, ws: false } });
try {
  const { ParkChaseCamera } = await server.ssrLoadModule('/src/parkChaseCamera.ts');
  const { SKATE_CAMERA } = await server.ssrLoadModule('/src/skateChaseCamera.ts');
  const { TUNING, CONST, PARK_CAMERA_DEFAULTS } = await server.ssrLoadModule('/src/tuning.ts');
  const { cameraViewDirection } = await server.ssrLoadModule('/src/cameraViews.ts');
  const { camYawOf } = await server.ssrLoadModule('/src/replay.ts');
  const factory = JSON.stringify(TUNING);
  const dt = CONST.fixedStep, steps = seconds => Math.round(seconds / dt);
  const level = { cameraRig: undefined, parkSurfaces: undefined, groundMeshes: [], raycastGround: () => [] };
  const rider = (skating = false) => ({
    pos: new THREE.Vector3(), renderSnapVersion: 1, rideRulesView: null, state: 'ride', grounded: true, lipStallT: 0,
    tightropeWalking: false, freeSkate: skating, isBailing: false, boardAbandonActive: false, walkVelocity: new THREE.Vector3(),
    skateCameraHeading: new THREE.Vector3(0, 0, -1), skateCameraUp: new THREE.Vector3(0, 1, 0), parkVertCameraWeight: 0,
    vertAir: false, vVel: 0, boardRolling: skating, vertNormal: new THREE.Vector3(0, 1, 0), cameraSkateSpeed: 0,
    skateCameraSupported: true, skateCameraBailing: false, parkBoardStanding: false, camDir: new THREE.Vector3(0, 0, -1),
  });
  const shot = () => new THREE.PerspectiveCamera(60, 16 / 9, .1, 500);
  const controls = ({ move = [0, 0], look = [0, 0] } = {}) =>
    ({ lookX: look[0], lookY: look[1], moveX: move[0], moveY: move[1], grabHeld: false, brakeHeld: false });
  // One simulation step and the frame that draws it: he travels at `velocity`.
  const tick = (cam, camera, p, { move, look, velocity, pointer, steer = true, overlay = false } = {}) => {
    cam.beforeStep(p);
    if (velocity) p.pos.addScaledVector(velocity, dt);
    cam.afterStep(p);
    if (pointer) cam.pointer(...pointer);
    if (overlay) cam.overlay(camera, true, dt, p.pos, p, level, controls({ move, look }), 1);
    else cam.update(camera, dt, p.pos, p, level, controls({ move, look }), 1, steer);
  };
  const run = (seconds, ...args) => { for (let i = 0; i < steps(seconds); i++) tick(...args); };
  const flat = camera => { const v = camera.getWorldDirection(new THREE.Vector3()).setY(0); return v.normalize(); };
  const degrees = (a, b) => Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)) * 180 / Math.PI;
  const NORTH = new THREE.Vector3(0, 0, -1), EAST = new THREE.Vector3(1, 0, 0);
  const restore = () => Object.assign(TUNING, JSON.parse(factory));
  const result = {};
  process.on('exit', code => { if (code) console.log(JSON.stringify(result, null, 1)); });

  // Rolling to a stop and getting up can swing both the skater's heading
  // and the direction of his last tiny steps through a half-turn.
  {
    const cam = new ParkChaseCamera(), eye = shot(), p = rider();
    run(.4, cam, eye, p);
    p.skateCameraBailing = p.isBailing = true;
    p.bailRecoveryK = .5;
    const bearing = flat(eye);
    for (let i = 0; i < 42; i++) {
      p.skateCameraHeading.set(Math.sin(i * .34), 0, Math.cos(i * .34));
      p.walkVelocity.set(i < 24 ? .9 : -.9, 0, 0);
      tick(cam, eye, p, { velocity: p.walkVelocity });
      assert.ok(degrees(flat(eye), bearing) < 3, 'getting up dragged the camera around');
    }
    p.skateCameraBailing = p.isBailing = false;
    p.bailRecoveryK = 0;
    p.skateCameraHeading.copy(EAST);
    const running = { velocity: p.walkVelocity.copy(EAST).multiplyScalar(8), move: [0, 1] };
    run(2 * dt, cam, eye, p, running);
    assert.ok(degrees(flat(eye), bearing) < 3, 'the return to running snapped the camera');
    run(2, cam, eye, p, running);
    assert.ok(degrees(flat(eye), EAST) < 6, 'the chase never picked up the new direction');
  }

  // Dropping from a ledge onto a steep transition can put the wall
  // camera almost opposite the walk camera in a single physics step.
  for (const hz of [30, 60, 120]) {
    const cam = new ParkChaseCamera(), eye = shot(), p = rider();
    run(.4, cam, eye, p, {});
    const before = eye.quaternion.clone(), focus = p.pos.clone().setY(TUNING.parkCamAim);
    p.boardRolling = p.freeSkate = true;
    p.parkVertCameraWeight = 1;
    p.skateCameraHeading.set(.1, 0, 1).normalize();
    p.skateCameraUp.set(.1, .2, 1).normalize();
    for (let i = 0; i < hz; i++) {
      cam.beforeStep(p); cam.afterStep(p);
      cam.update(eye, 1 / hz, p.pos, p, level, controls(), 1);
      const degreesPerSecond = before.angleTo(eye.quaternion) * 180 / Math.PI * hz;
      assert.ok(degreesPerSecond <= 270.01, `wall transition turned at ${degreesPerSecond}°/s`);
      const screen = focus.clone().project(eye);
      assert.ok(Math.abs(screen.x) < .8 && Math.abs(screen.y) < .8 && screen.z < 1,
        `lost rider at ${hz} Hz on frame ${i}: ${screen.toArray()}`);
      before.copy(eye.quaternion);
    }
  }

  // Defaults: every row starts at the value the camera used before it was a row.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    run(.5, cam, camera, p, {});
    const framing = cam.arm.framing;
    assert.deepEqual({ elevation: framing.elevation, look: framing.look, over: framing.over, trackTime: framing.trackTime,
      turnRate: framing.turnRate, swing: framing.swing }, { elevation: 0, look: 1, over: 3, trackTime: .25, turnRate: 14, swing: 1 },
    'park camera rows moved the arm at their defaults');
    assert.equal(camera.fov, 66.67, 'park camera lens is not Shopify’s 66.67° at its default');
    assert.equal(TUNING.parkCamWallDist, SKATE_CAMERA.behind);
    assert.equal(TUNING.parkCamWallHeight, SKATE_CAMERA.above);
    assert.equal(TUNING.parkCamWallTilt * Math.PI / 180, SKATE_CAMERA.tilt);
    for (const key of ['parkCamPitch', 'parkCamFov', 'parkCamSpeedFovBoost'])
      assert.ok(!(key in TUNING) && !(key in PARK_CAMERA_DEFAULTS), `${key} is retired`);
    for (const [key, value] of Object.entries({ parkCamStrafeHold: 0, parkCamPhoneLens: 0, parkCamRollingLook: 1 }))
      assert.equal(PARK_CAMERA_DEFAULTS[key], value, `${key} default`);
    // A row moves the camera: a wider lens, a higher arm.
    const high = new ParkChaseCamera(), highCamera = shot(), q = rider();
    TUNING.parkCamLens = 80; TUNING.parkCamElevation = 45;
    run(.5, high, highCamera, q, {});
    assert.equal(highCamera.fov, 80);
    assert.ok(highCamera.position.y > camera.position.y + .5, 'Park Camera Elevation did not raise the arm');
    restore();
  }

  // The right stick at a standstill, as before: it looks round him and stays.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    run(1, cam, camera, p, {});
    const before = flat(camera);
    run(.25, cam, camera, p, { look: [1, 0] });
    assert.ok(cam.diagnostics.orbiting, 'right stick did not look round a standing rider');
    run(1, cam, camera, p, {});
    result.standstillLook = degrees(before, flat(camera));
    assert.ok(cam.diagnostics.orbiting && result.standstillLook > 35 && result.standstillLook < 55,
      `a standing look should hold about 45° (${result.standstillLook})`);
  }

  // A rail may cover the rider in projection without touching the eye.
  // Keep the chase and the orbit identical to open space in that case.
  {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(10, .14, .12),
      new THREE.MeshBasicMaterial({side: THREE.DoubleSide}));
    const empty = level.raycastGround;
    const cam = new ParkChaseCamera(), eye = shot(), p = rider(true);
    const twin = new ParkChaseCamera(), clear = shot(), q = rider(true);
    const pivot = p.pos.clone().setY(TUNING.parkCamAim);
    for (let frame = 0; frame < 100; frame++) {
      const args = frame === 44 ? {pointer: [130, 0]} : {};
      tick(twin, clear, q, args);
      bar.position.lerpVectors(pivot, clear.position, .28);
      bar.updateMatrixWorld();
      level.raycastGround = ray => ray.intersectObject(bar, false);
      tick(cam, eye, p, args);
      level.raycastGround = empty;
      assert.ok(eye.position.distanceTo(clear.position) < 1e-5, 'a rail changed the camera path');
      assert.ok(eye.quaternion.angleTo(clear.quaternion) < 1e-5);
    }
    bar.geometry.dispose(); bar.material.dispose();
  }

  // A renderer can batch a wall between two rails. A sweep across the
  // panel in one frame must omit exactly that entire panel in this view.
  {
    const {CameraWalls} = await server.ssrLoadModule('/src/cameraWalls.ts');
    const calls = [];
    const renderer = {renderBufferDirect: (...args) => calls.push(args[5])};
    const walls = new CameraWalls(renderer), eye = shot(), other = shot();
    const root = new THREE.Group(), feet = new THREE.Vector3();
    const boxes = [[6, .12, .18, 1], [6, 4, .12, 3], [6, .12, .18, 4.5]].map(([w,h,d,z]) =>
      new THREE.BoxGeometry(w,h,d).translate(0, 1.5, z).toNonIndexed());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(
      boxes.flatMap(box => Array.from(box.attributes.position.array)), 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    root.add(mesh);
    walls.prepare(root, 1);
    const draw = (camera, group = null) => {
      calls.length = 0;
      renderer.renderBufferDirect(camera, root, geometry, mesh.material, mesh, group);
      return [...calls];
    };
    const move = z => { eye.position.set(0, 1.5, z); walls.begin(eye, feet); };
    move(2);
    assert.deepEqual(draw(eye), [null]);
    walls.predict(eye.position, new THREE.Vector3(0, 1.5, 5));
    assert.deepEqual(draw(eye), [null], 'a predicted wall disappeared before the camera reached it');
    move(5);
    const rails = [{start: 0, count: 36}, {start: 72, count: 36}];
    assert.deepEqual(draw(eye), rails, 'rail triangles lost or panel left visible');
    assert.deepEqual(draw(eye, {start: 0, count: 72}), rails.slice(0, 1));
    assert.deepEqual(draw(other), [null], 'the other camera lost geometry');
    walls.end();
    assert.deepEqual(draw(eye), [null], 'occlusion persisted after drawing');
    move(5.5);
    assert.deepEqual(draw(eye), rails, 'the panel returned between the rider and the camera');
    move(2);
    assert.deepEqual(draw(eye), [null], 'the panel stayed hidden on returning to the rider’s side');
    walls.reset();
    move(5);
    assert.deepEqual(draw(eye), [null], 'a placement was mistaken for a camera sweep');
    assert.equal(geometry.attributes.position.count, 108);
    assert.equal(mesh.visible, true);
    for (const box of boxes) box.dispose();
    geometry.dispose(); mesh.material.dispose();
  }


  // Roll backwards through a thin wall and forward again. Compare both
  // solutions on the same arm. The prediction alone never hides the wall.
  {
    const {CameraWalls} = await server.ssrLoadModule('/src/cameraWalls.ts');
    const {CameraClearance} = await server.ssrLoadModule('/src/cameraClearance.ts');
    const root = new THREE.Group(), wall = new THREE.Mesh(new THREE.BoxGeometry(9, 5, .15),
      new THREE.MeshBasicMaterial({side: THREE.DoubleSide}));
    wall.position.set(0, 2.5, 6);
    root.add(wall); root.updateMatrixWorld(true);
    const world = {pickRoot: root, parkRevision: 1, raycastGround: ray => ray.intersectObject(wall, false)};
    for (const fps of [15, 30, 60]) for (const pass of [false, true]) {
      let drawn = false;
      const renderer = {renderBufferDirect() { drawn = true; }};
      const walls = pass ? new CameraWalls(renderer) : undefined;
      const solver = new CameraClearance(walls), eye = shot();
      let crossed = false, previous = 0;
      for (let frame = 0; frame <= fps * 3; frame++) {
        const feet = new THREE.Vector3(0, 0, 2 - 4 * Math.abs(Math.min(2, frame / fps) - 1));
        const pivot = feet.clone().setY(1.6);
        eye.position.set(0, 3.8, feet.z + 6);
        eye.lookAt(pivot);
        solver.apply(eye, pivot, world, 1 / fps, frame === 0);
        const arm = eye.position.clone().sub(pivot);
        assert.ok(Math.abs(arm.length() - Math.hypot(6, 2.2)) < .001, 'camera lost distance');
        const pitch = Math.asin(arm.y / arm.length());
        if (frame) assert.ok(Math.abs(pitch - previous) * fps < 2.36, 'camera snapped up or down');
        previous = pitch;
        assert.ok(eye.getWorldDirection(new THREE.Vector3()).angleTo(arm.clone().negate()) < 1e-6);
        if (walls) {
          walls.begin(eye, feet);
          drawn = false;
          renderer.renderBufferDirect(eye, root, wall.geometry, wall.material, wall, null);
          walls.end();
          if (!drawn) crossed = true;
          assert.ok(drawn || eye.position.z >= 5.75, 'hid an uncrossed wall');
          assert.ok(Math.abs(eye.position.y - 3.8) < .001, 'passing through a single wall caused a false rise');
        }
        if (!walls || drawn) {
          const ray = new THREE.Raycaster(pivot, arm.clone().normalize(), 0, arm.length());
          assert.equal(world.raycastGround(ray).length, 0, 'wall covered the rider');
        }
      }
      assert.equal(crossed, pass);
      walls?.release();
    }
    wall.material.dispose(); wall.geometry.dispose();
  }


  // Resolve alternating contact pushes on physics ticks, even when
  // several of them happen between frames. Then resume ordinary travel.
  for (const hz of [30, 60, 120]) {
    const cam = new ParkChaseCamera(), eye = shot(), p = rider(true);
    const shift = p.cameraContactShift = new THREE.Vector3();
    run(.4, cam, eye, p);
    const start = eye.position.clone(), before = eye.position.clone();
    let sim = 0;
    for (let f = 1; f <= hz; f++) {
      const until = f / (hz * dt);
      while (sim + 1 <= until) {
        cam.beforeStep(p);
        shift.x = sim++ % 2 ? -.65 : .65;
        p.pos.add(shift);
        cam.afterStep(p);
      }
      const alpha = until - sim;
      cam.update(eye, 1 / hz, p.pos.clone().addScaledVector(shift, alpha - 1), p, level, controls(), alpha);
      assert.ok(eye.position.distanceTo(before) * hz < 3, 'solver push dragged the eye at ' + hz + ' Hz');
      assert.ok(degrees(flat(eye), NORTH) < 3, 'impulse became a camera turn of ' + degrees(flat(eye), NORTH));
      before.copy(eye.position);
    }
    shift.set(0, 0, 0);
    run(1, cam, eye, p);
    assert.ok(cam.contactLag.length() < .001 && eye.position.distanceTo(start) < .18 && degrees(flat(eye), NORTH) < 2,
      'contact bias persisted at ' + hz + ' Hz');
    p.skateCameraHeading.copy(EAST);
    run(2, cam, eye, p, {velocity: EAST.clone().multiplyScalar(8)});
    assert.ok(degrees(flat(eye), EAST) < 8, 'camera did not resume tracking');
  }

  // A low barrier behind a stopped rider used to make the arm rise, see a
  // clear path, drop back behind the barrier and pull in again indefinitely.
  {
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(6, 2, .2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    barrier.position.set(0, 1, 1.7);
    barrier.updateMatrixWorld();
    const empty = level.raycastGround;
    const cam = new ParkChaseCamera(), camera = shot(), p = rider(true);
    const pivot = p.pos.clone().setY(TUNING.parkCamAim);
    const reach = () => camera.position.distanceTo(pivot);
    run(.5, cam, camera, p, {});
    const normal = camera.position.clone();
    level.raycastGround = ray => ray.intersectObject(barrier, false);
    run(1, cam, camera, p, {});
    const settled = camera.position.clone();
    for (let i = 0; i < steps(3); i++) {
      tick(cam, camera, p);
      assert.ok(reach() > 5 && camera.position.distanceTo(settled) < .05, 'the camera pumped against a low barrier');
      const ray = new THREE.Raycaster(pivot, camera.position.clone().sub(pivot).normalize(), 0, reach());
      assert.equal(level.raycastGround(ray).length, 0, 'the camera looked through the barrier');
    }

    // A full-height wall still limits the shot. Looking away should recover
    // the normal distance even if the look began against the wall.
    barrier.scale.y = 8;
    barrier.updateMatrixWorld();
    run(1, cam, camera, p, {});
    assert.ok(camera.position.z < 1.6, 'the camera crossed the wall');
    tick(cam, camera, p, { pointer: [600, 0] });
    run(2, cam, camera, p, {});
    assert.ok(cam.diagnostics.orbiting && camera.position.z < 0, 'free look did not turn away from the wall');
    assert.ok(Math.abs(reach() - normal.distanceTo(pivot)) < .05, 'free look kept the wall-shortened distance');
    assert.ok(Math.abs(camera.position.y - normal.y) < .05, 'free look kept the collision lift');

    // With a ceiling over the wall there is no route above it.
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(10, .2, 10), barrier.material);
    ceiling.position.y = 3.2;
    ceiling.updateMatrixWorld();
    level.raycastGround = ray => ray.intersectObjects([barrier, ceiling], false);
    const covered = new ParkChaseCamera();
    run(1, covered, camera, p, {});
    assert.ok(camera.position.y < 3.1 && camera.position.z < 1.6, 'the arm passed through the ceiling or wall');

    // Moving sideways, the predicted path crosses a post that the actual
    // view misses. The rider stops before reaching it.
    barrier.scale.set(.05, 8, 1);
    barrier.position.set(1.4, 1, 1);
    barrier.updateMatrixWorld();
    level.raycastGround = ray => ray.intersectObject(barrier, false);
    const passing = new ParkChaseCamera();
    run(.5, passing, camera, p, {});
    tick(passing, camera, p, { velocity: new THREE.Vector3(8, 0, 0) });
    assert.ok(camera.position.distanceTo(p.pos) > 6.5, 'a predicted obstruction alone pulled the eye in');
    level.raycastGround = empty;
    ceiling.geometry.dispose();
    barrier.geometry.dispose();
    barrier.material.dispose();
  }

  // The scenery pass runs after the chase. A higher sightline is only safe
  // when the pivot is reachable and there is room from there to the eye.
  {
    const { CarlisleSceneryCamera, CarlisleSceneryCollision } = await server.ssrLoadModule('/src/carlisleSceneryCollision.ts');
    const camera = shot(), subject = new THREE.Vector3(), eye = new THREE.Vector3(0, 3.8, 6);
    const test = (boxes, park = true) => {
      const scenery = new CarlisleSceneryCollision(), overlay = new CarlisleSceneryCamera();
      const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      for (const [size, centre] of boxes) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
        mesh.position.fromArray(centre);
        scenery.addMesh(mesh);
      }
      camera.position.copy(eye);
      overlay.apply(camera, scenery, subject, dt, true, false, park ? TUNING.parkCamAim : undefined);
      const result = camera.position.clone();
      overlay.restore(camera);
      assert.ok(camera.position.equals(eye), 'scenery clearance fed back into the chase');
      for (const mesh of scenery.meshes) mesh.geometry.dispose();
      scenery.dispose();
      material.dispose();
      return result;
    };
    const bar = [[4, .15, .15], [0, 1, .8]], wall = [[4, 8, .2], [0, 2, 4]], roof = [[4, .1, 6], [0, 1.1, 0]];
    assert.ok(test([bar]).equals(eye), 'a low bar pulled the camera in');
    assert.ok(test([bar], false).z < .8, 'non-park scenery clearance changed');
    assert.ok(test([wall]).z < 3.9, 'the raised sightline crossed a wall');
    assert.ok(test([roof]).y < 1.05, 'the pivot passed through a low ceiling');
    const between = test([bar, wall]);
    assert.ok(between.z > 3.5 && between.z < 3.9, 'the camera should fit between the rail and the wall');
  }

  // Answer 16: the right stick looks round him while he rolls, and hands back when let go.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider(true);
    const roll = { move: [0, 1], velocity: new THREE.Vector3(0, 0, -8) };
    p.cameraSkateSpeed = 8;
    run(2, cam, camera, p, roll);
    assert.ok(degrees(flat(camera), NORTH) < 3, 'the chase is not behind a rolling rider');
    run(.5, cam, camera, p, { ...roll, look: [1, 0] });
    result.rollingLook = degrees(flat(camera), NORTH);
    assert.ok(cam.diagnostics.orbiting && result.rollingLook > 60, `right stick did not look round a rolling rider (${result.rollingLook})`);
    tick(cam, camera, p, roll);
    assert.ok(cam.diagnostics.returning, 'letting go while rolling did not hand the look back');
    run(1.5, cam, camera, p, roll);
    result.rollingReturn = degrees(flat(camera), NORTH);
    assert.ok(!cam.diagnostics.orbiting && result.rollingReturn < 5, `the chase did not come back behind him (${result.rollingReturn})`);

    // With Park Look While Moving off, the stick looks round him only at a standstill.
    TUNING.parkCamRollingLook = 0;
    run(.5, cam, camera, p, { ...roll, look: [1, 0] });
    assert.ok(!cam.diagnostics.orbiting && degrees(flat(camera), NORTH) < 3, 'Park Look While Moving off still looked while rolling');
    p.cameraSkateSpeed = 0;
    run(1, cam, camera, p, {});
    run(.25, cam, camera, p, { look: [1, 0] });
    assert.ok(cam.diagnostics.orbiting, 'Park Look While Moving off lost the standstill look');
    restore();
  }

  // Surface buoyancy leaves grounded false. The stick still orbits in both
  // axes, and releasing it while paddling hands back to the chase.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    Object.assign(p, { state: 'swim', grounded: false, skateCameraSupported: false });
    const swim = { move: [0, 1], velocity: new THREE.Vector3(0, 0, -6) };
    run(1, cam, camera, p, swim);
    const pitch = camera.getWorldDirection(new THREE.Vector3()).y;
    run(.4, cam, camera, p, { ...swim, look: [1, .35] });
    assert.ok(cam.diagnostics.orbiting && degrees(flat(camera), NORTH) > 45, 'paddling blocked camera yaw');
    assert.ok(Math.abs(camera.getWorldDirection(new THREE.Vector3()).y - pitch) > .1, 'paddling blocked camera pitch');
    tick(cam, camera, p, swim);
    assert.ok(cam.diagnostics.returning);
    run(1.5, cam, camera, p, swim);
    assert.ok(!cam.diagnostics.orbiting && degrees(flat(camera), NORTH) < 5);
    run(.25, cam, camera, p, { look: [-1, 0] });
    assert.ok(cam.diagnostics.orbiting, 'treading water blocked the camera');
    p.state = 'air';
    tick(cam, camera, p, { look: [-1, 0] });
    assert.ok(cam.diagnostics.returning, 'a water jump should release the orbit like a normal jump');
  }

  // Answer 19: Strafe Holds Camera. Walk ahead, then push the stick to one side.
  const strafe = hold => {
    TUNING.parkCamStrafeHold = hold;
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    p.walkVelocity.set(0, 0, -4);
    run(2, cam, camera, p, { move: [0, 1], velocity: p.walkVelocity });
    const before = flat(camera), heading = cam.heading.clone();
    p.walkVelocity.set(4, 0, 0); p.skateCameraHeading.set(1, 0, 0);
    run(2, cam, camera, p, { move: [1, 0], velocity: p.walkVelocity });
    const out = { turned: degrees(before, flat(camera)), stick: degrees(heading, cam.heading), strafing: cam.diagnostics.strafing };
    // Let go: the hold stays (a stop leaves the view where it is); push ahead: the chase follows again.
    p.walkVelocity.set(0, 0, 0);
    run(.5, cam, camera, p, {});
    out.stopped = cam.diagnostics.strafing;
    p.walkVelocity.set(4, 0, 0);
    run(.1, cam, camera, p, { move: [0, 1], velocity: p.walkVelocity });
    out.ahead = cam.diagnostics.strafing;
    restore();
    return out;
  };
  {
    const circle = strafe(0), straight = strafe(1);
    result.strafe = { circle, straight };
    assert.ok(!circle.strafing && circle.turned > 30, `the default chase should come round a strafing walker (${circle.turned})`);
    assert.ok(straight.strafing && straight.turned < 3 && straight.stick < 3,
      `Strafe Holds Camera turned the view or the stick (${straight.turned}, ${straight.stick})`);
    assert.ok(straight.stopped && !straight.ahead, 'the strafe hold should outlast a stop and end with a push ahead');
    // A skater never strafes: the hold is a walker's.
    TUNING.parkCamStrafeHold = 1;
    const cam = new ParkChaseCamera(), camera = shot(), p = rider(true);
    run(.5, cam, camera, p, { move: [1, 0], velocity: new THREE.Vector3(0, 0, -6) });
    assert.ok(!cam.diagnostics.strafing, 'a skater took the strafe hold');
    restore();
  }

  // Audit (a): a walker faster than 0.5 m/s is chased along his walk, not his facing.
  {
    const walker = (pace, skating = false) => {
      const cam = new ParkChaseCamera(), camera = shot(), p = rider(skating);
      run(1, cam, camera, p, {});
      p.walkVelocity.set(pace, 0, 0); // he walks east, still facing north
      run(3, cam, camera, p, { move: [1, 0], velocity: p.walkVelocity });
      return flat(camera);
    };
    const walking = walker(1.2), creeping = walker(.4), skating = walker(1.2, true);
    result.walkHeading = { walking: degrees(walking, EAST), creeping: degrees(creeping, NORTH), skating: degrees(skating, NORTH) };
    // (followed, the arm ends behind his walk; otherwise it stays behind his facing, a
    //  few degrees off as it trails a sideways drift, a right angle from his walk)
    assert.ok(result.walkHeading.walking < 10, `the arm did not follow his walk (${result.walkHeading.walking})`);
    assert.ok(result.walkHeading.creeping < 15, `a walk under 0.5 m/s turned the arm from his facing (${result.walkHeading.creeping})`);
    assert.ok(result.walkHeading.skating < 15, `a skater was chased along a walk velocity (${result.walkHeading.skating})`);
  }

  // Backing along the bar must not flip the camera or the next step's stick.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    p.tightropeWalking = true;
    run(.5, cam, camera, p, {});
    for (const pace of [.3, 2.75, .3, 0]) {
      p.walkVelocity.set(0, 0, pace);
      run(.5, cam, camera, p, { move: [0, -1], velocity: p.walkVelocity });
      assert.ok(degrees(flat(camera), NORTH) < 5 && degrees(cam.heading, NORTH) < 5,
        'camera followed the backstep around the rail');
    }
  }

  // Audit (b): a mouse drag looks round him in Shopify's units (0.3° a pixel), and peeks over a course surface.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    run(1, cam, camera, p, {});
    const before = flat(camera);
    tick(cam, camera, p, { pointer: [100, 0] });
    run(1, cam, camera, p, {});
    result.dragLook = degrees(before, flat(camera));
    assert.ok(cam.diagnostics.orbiting && Math.abs(result.dragLook - 30) < 2, `a 100 px drag should look 30° round him (${result.dragLook})`);
    const still = new ParkChaseCamera(), stillCamera = shot();
    run(1, still, stillCamera, rider(), {});
    tick(still, stillCamera, rider(), { pointer: [NaN, 40] });
    assert.ok(!still.diagnostics.orbiting, 'a broken pointer delta looked round him');
    const plain = new ParkChaseCamera(), peeked = new ParkChaseCamera(), a = shot(), b = shot(), pa = rider(), pb = rider();
    run(.5, plain, a, pa, { overlay: true }); run(.5, peeked, b, pb, { overlay: true });
    tick(plain, a, pa, { overlay: true }); tick(peeked, b, pb, { overlay: true, pointer: [60, 0] });
    run(.2, plain, a, pa, { overlay: true }); run(.2, peeked, b, pb, { overlay: true });
    result.dragPeek = degrees(flat(a), flat(b));
    assert.ok(!peeked.diagnostics.orbiting && result.dragPeek > .5 && result.dragPeek < 20,
      `a drag over a course surface should peek, not orbit (${result.dragPeek})`);
  }

  // Answer 18: a course level's skate surface is filmed by the park camera, which then hands the shot back.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider(true);
    camera.fov = 49; camera.updateProjectionMatrix();
    const course = () => { camera.position.set(0, 4, 9); camera.up.set(0, 1, 0); camera.lookAt(0, 1, 0); camera.fov = 49; camera.updateProjectionMatrix(); };
    course();
    const eye = camera.position.clone(), turn = camera.quaternion.clone();
    tick(cam, camera, p, { overlay: true, look: [1, 0] });
    assert.ok(cam.overlayActive && cam.diagnostics.overlay);
    assert.equal(camera.fov, TUNING.parkCamLens, 'the skate surface is not filmed through the park camera’s lens');
    for (let i = 0; i < steps(.5); i++) { cam.restoreOverlay(camera); course(); tick(cam, camera, p, { overlay: true, look: [1, 0] }); }
    assert.ok(!cam.diagnostics.orbiting, 'the right stick looked round him on a course surface (its stick keeps the course frame)');
    cam.restoreOverlay(camera);
    assert.ok(camera.position.equals(eye) && camera.quaternion.equals(turn) && camera.fov === 49, 'the course camera’s shot was not handed back');
    cam.overlay(camera, false, dt, p.pos, p, level, controls(), 1);
    assert.ok(!cam.overlayActive && !cam.ready, 'the overlay did not stand down');
    // The game's wiring: the older chase cameras are gone, and these places reach the park camera.
    const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
    assert.ok(!/SkateChaseCameraOverlay|new SkateChaseCamera\(/.test(main), 'main.ts still builds an older chase camera');
    assert.match(main, /const parkOverlay = player\.authoredSkateCamera && !\(\(level\.skatepark \|\| TUNING\.chaseCam > 0\.5\) && !level\.boulder\);/);
    assert.match(main, /parkChaseCamera\.overlay\(camera, parkOverlay, /);
    assert.match(main, /if \(chaseOn\) \{(?:\s*\/\/[^\n]*)*\s*camSpeedFovBoost = 0;\s*parkChaseCamera\.update\(/);
  }

  // Answer 17: Shopify Phone Lens, on a touch screen only.
  {
    const lens = (touch, on, aspect) => {
      TUNING.parkCamPhoneLens = on;
      const cam = new ParkChaseCamera(), camera = shot(), p = rider();
      cam.touchScreen = touch; camera.aspect = aspect; camera.updateProjectionMatrix();
      run(.5, cam, camera, p, {});
      const view = camera.getWorldDirection(new THREE.Vector3());
      restore();
      return { fov: camera.fov, pitch: Math.asin(view.y) * 180 / Math.PI };
    };
    const portrait = 390 / 844, landscape = 844 / 390, base = TUNING.parkCamLens;
    const off = lens(true, 0, landscape), sideways = lens(true, 1, landscape), upright = lens(true, 1, portrait);
    assert.equal(off.fov, base); assert.equal(lens(true, 0, portrait).fov, base);
    assert.equal(sideways.fov, base - 4); assert.equal(upright.fov, base + 5);
    assert.ok(Math.abs(sideways.pitch - off.pitch + 5) < .01, `held sideways the phone lens tips 5° down (${sideways.pitch - off.pitch})`);
    assert.equal(lens(false, 1, portrait).fov, base, 'the phone lens reached a screen that is not touch');
    result.phoneLens = { off, sideways, upright };
  }

  // Audit (c): placed, he reads the stick against his own heading until the camera has drawn him.
  {
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    run(.2, cam, camera, p, {});
    assert.ok(cam.ready);
    cam.beforeStep(p); p.renderSnapVersion++; p.pos.set(30, 0, 30); cam.afterStep(p);
    assert.ok(!cam.ready, 'a placement inside a step left the camera ready');
    const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
    const from = main.indexOf('if (level.parkCamera && !parkChaseCamera.ready) {');
    const to = main.indexOf('// Playback: overwrite the live input', from);
    assert.ok(from > main.indexOf('const gameplayStep = ') && to > from && main.indexOf('replayer.feed(input, player.camDir)', to) > to,
      'the placement heading must be set before a take is fed and recorded');
    const code = ts.transpileModule(main.slice(from, to), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    const place = new Function('level', 'parkChaseCamera', 'player', 'cameraViewDirection', 'camYawOf', code);
    p.skateCameraHeading.set(1, 0, 0); p.camDir.set(0, 0, -1);
    place({ parkCamera: true, cameraViews: [] }, cam, p, cameraViewDirection, camYawOf);
    assert.ok(degrees(p.camDir, EAST) < .01, 'placed, the stick still read against the view from before');
    p.camDir.set(0, 0, -1);
    place({ parkCamera: false, cameraViews: [] }, cam, p, cameraViewDirection, camYawOf);
    assert.ok(p.camDir.equals(NORTH), 'a level outside the parks took the placement heading');
    tick(cam, camera, p, {});
    assert.ok(cam.ready);
    place({ parkCamera: true, cameraViews: [] }, cam, p, cameraViewDirection, camYawOf);
    assert.ok(p.camDir.equals(NORTH), 'once drawn, the camera’s own heading is the stick frame again');
  }

  // ---- Follow damping uses TUNING.parkCamFollow, rolling mouse drag holds across 0-delta frames,
  // and high parkCamDist does not snap inward on orbit takeUp.
  {
    const baseTuning = JSON.parse(factory);
    const measureLag = (followTime) => {
      TUNING.parkCamFollow = followTime;
      const cam = new ParkChaseCamera(), camera = shot(), p = rider();
      run(.2, cam, camera, p, {});
      p.pos.set(0, 0, -4);
      for (let i = 0; i < 10; i++) tick(cam, camera, p, {});
      return camera.position.z;
    };
    const tightZ = measureLag(.08), looseZ = measureLag(.6);
    TUNING.parkCamFollow = baseTuning.parkCamFollow;
    assert.ok(tightZ < looseZ - .3, `parkCamFollow must affect ChaseArm.track damping (tight=${tightZ.toFixed(2)}, loose=${looseZ.toFixed(2)})`);

    TUNING.parkCamRollingLook = 1;
    const cam = new ParkChaseCamera(), camera = shot(), p = rider();
    run(.2, cam, camera, p, {});
    p.pos.set(0, 0, -5);
    cam.setPointerDrag(true);
    cam.pointer(80, 0);
    tick(cam, camera, p, { move: [0, 1] });
    assert.equal(cam.diagnostics.orbiting, true);
    for (let i = 0; i < 10; i++) { p.pos.z -= .25; tick(cam, camera, p, { move: [0, 1] }); }
    assert.equal(cam.diagnostics.returning, false, 'holding a mouse drag while rolling must not flicker into returning on 0-delta frames');
    cam.setPointerDrag(false);
    tick(cam, camera, p, { move: [0, 1] });
    assert.equal(cam.diagnostics.returning, true, 'releasing the mouse drag while rolling hands back to the chase arm');
    TUNING.parkCamRollingLook = baseTuning.parkCamRollingLook;

    TUNING.parkCamDist = 14;
    const farCam = new ParkChaseCamera(), farEye = shot(), farP = rider();
    run(.3, farCam, farEye, farP, {});
    const distBefore = farEye.position.distanceTo(new THREE.Vector3(0, TUNING.parkCamAim, 0));
    farCam.pointer(25, 0);
    run(.3, farCam, farEye, farP, {});
    const distAfter = farEye.position.distanceTo(new THREE.Vector3(0, TUNING.parkCamAim, 0));
    TUNING.parkCamDist = baseTuning.parkCamDist;
    assert.ok(distAfter > distBefore - 1.5, `orbit takeUp snapped inward from ${distBefore.toFixed(2)} m to ${distAfter.toFixed(2)} m`);
  }

  assert.equal(JSON.stringify(TUNING), factory, 'a check left tuning changed');
  console.log(JSON.stringify(result, null, 1));
  console.log('PASS park camera rows at Shopify defaults, standstill and rolling look with hand-back, strafe switch, walk heading, mouse drag look/peek, course-surface overlay in place of the older chase cameras, touch-only phone lens and placement stick frame');
} finally { await server.close(); }
