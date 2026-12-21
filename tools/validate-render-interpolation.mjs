import assert from "node:assert/strict";
import process from "node:process";
import * as THREE from "three";
import { createServer } from "vite";

const near = (actual, expected, epsilon = 1e-6, label = "value") =>
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${label}: expected ${expected}, got ${actual}`,
  );

const server = await createServer({
  logLevel: "silent",
  server: { middlewareMode: true },
});

try {
  const { RenderInterpolator } = await server.ssrLoadModule(
    "/src/renderInterpolation.ts",
  );

  const history = new RenderInterpolator();
  const root = new THREE.Group();
  const limb = new THREE.Group();
  root.add(limb);
  history.capture([root, limb]);

  root.position.x = 1;
  limb.position.y = 2;
  limb.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  history.capture([root, limb]);
  history.apply(0.5);
  near(root.position.x, 0.5, 1e-6, "root midpoint");
  near(limb.position.y, 1, 1e-6, "child midpoint");
  const halfForward = new THREE.Vector3(0, 0, 1).applyQuaternion(limb.quaternion);
  near(halfForward.x, Math.SQRT1_2, 1e-6, "quaternion midpoint x");
  near(halfForward.z, Math.SQRT1_2, 1e-6, "quaternion midpoint z");

  history.restore();
  near(root.position.x, 1, 1e-6, "root restore");
  near(limb.position.y, 2, 1e-6, "child restore");

  // Periodic rebasing shifts both snapshots together, preserving interpolation
  // and local animation rather than sweeping a rider through a whole cell.
  history.apply(.5);
  history.translateWorldY(288);
  history.apply(.5);
  near(root.position.y,288,1e-6,"periodic root midpoint");
  near(root.position.x,.5,1e-6,"periodic forward midpoint");
  near(limb.position.y,1,1e-6,"periodic local limb midpoint");
  history.restore();
  near(root.position.y,288,1e-6,"periodic root restore");
  near(limb.position.y,2,1e-6,"periodic local limb restore");

  // Morph-only animation still participates in interpolation even though the
  // mesh's Object3D transform is unchanged.
  const face = new THREE.Mesh();
  face.morphTargetInfluences = [0, 1];
  const morphHistory = new RenderInterpolator();
  morphHistory.capture([face]);
  face.morphTargetInfluences[0] = 1;
  face.morphTargetInfluences[1] = 0.25;
  morphHistory.capture([face]);
  morphHistory.apply(0.25);
  near(face.morphTargetInfluences[0], 0.25, 1e-6, "morph midpoint 0");
  near(face.morphTargetInfluences[1], 0.8125, 1e-6, "morph midpoint 1");
  morphHistory.restore();
  near(face.morphTargetInfluences[0], 1, 1e-6, "morph restore 0");
  near(face.morphTargetInfluences[1], 0.25, 1e-6, "morph restore 1");

  // A geometry/morph-set replacement snaps the new array because its indices
  // cannot safely be paired with those from the old shape set.
  face.morphTargetInfluences = [0.2, 0.4, 0.6];
  morphHistory.capture([face]);
  morphHistory.apply(0.5);
  near(face.morphTargetInfluences[0], 0.2, 1e-6, "morph resize snap 0");
  near(face.morphTargetInfluences[2], 0.6, 1e-6, "morph resize snap 2");

  // Two fixed ticks completed in one RAF: rendering stays between the final
  // two authoritative poses instead of jumping the whole catch-up distance.
  root.position.x = 2;
  history.capture([root, limb]);
  root.position.x = 3;
  history.capture([root, limb]);
  history.apply(0.25);
  near(root.position.x, 2.25, 1e-6, "catch-up interpolation");
  history.restore();
  near(root.position.x, 3, 1e-6, "catch-up restore");

  // Shortest-path quaternion interpolation across the ±180° seam.
  const turn = new THREE.Group();
  const seam = new RenderInterpolator();
  turn.quaternion.setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    THREE.MathUtils.degToRad(179),
  );
  seam.capture([turn]);
  turn.quaternion.setFromAxisAngle(
    new THREE.Vector3(0, 1, 0),
    THREE.MathUtils.degToRad(-179),
  );
  seam.capture([turn]);
  seam.apply(0.5);
  const seamForward = new THREE.Vector3(0, 0, 1).applyQuaternion(turn.quaternion);
  assert.ok(seamForward.z < -0.999, "quaternion slerp took the long path");
  seam.restore();

  // A pooled hidden object reappears exactly at its new current transform.
  const pooled = new THREE.Group();
  const pooledHistory = new RenderInterpolator();
  pooled.visible = false;
  pooled.position.x = 10;
  pooledHistory.capture([pooled]);
  pooled.visible = true;
  pooled.position.x = 50;
  pooledHistory.capture([pooled]);
  pooledHistory.apply(0.2);
  near(pooled.position.x, 50, 1e-6, "visible-edge snap");

  // The same picture written another way round: a root turned half about, and
  // what it carries turned back under it. Each half turn drawn part-way can go
  // either way round, so the child is drawn up to half a turn from where both
  // steps have it. Held for the step that rewrites them, both are drawn where
  // that step has them; the step after is ordinary motion again.
  const flipped = new THREE.Group();
  const carried = new THREE.Group();
  flipped.add(carried);
  const rewrite = new RenderInterpolator();
  const up = new THREE.Vector3(0, 1, 0);
  const facing = () => {
    flipped.updateMatrixWorld(true);
    return new THREE.Vector3().setFromMatrixColumn(carried.matrixWorld, 2);
  };
  rewrite.capture([flipped, carried]);
  flipped.quaternion.setFromAxisAngle(up, Math.PI);
  carried.quaternion.setFromAxisAngle(up, Math.PI);
  carried.position.x = 1;
  rewrite.hold([flipped, carried]);
  rewrite.capture([flipped, carried]);
  for (const alpha of [0.25, 0.5, 0.75]) {
    rewrite.apply(alpha);
    assert.ok(facing().z > 0.999999, `held rewrite drawn part-way round at ${alpha}`);
    near(carried.position.x, 1, 1e-6, "held rewrite position");
    rewrite.restore();
  }
  carried.quaternion.setFromAxisAngle(up, Math.PI + 0.2);
  rewrite.capture([flipped, carried]);
  rewrite.apply(0.5);
  near(Math.atan2(facing().x, facing().z), 0.1, 1e-6, "motion after a held rewrite");
  rewrite.restore();

  // A prop can keep moving across a change of parent coordinates. Its
  // supplied origin is valid for one frame and the draw is reversible.
  flipped.quaternion.identity();
  carried.position.x = 3;
  carried.quaternion.identity();
  rewrite.hold([flipped, carried]);
  rewrite.blendFrom(carried, new THREE.Vector3(-1, 0, 0), new THREE.Quaternion(), carried.scale);
  rewrite.capture([flipped, carried]);
  rewrite.apply(.25);
  assert.equal(rewrite.isInterpolating(flipped), false);
  assert.equal(rewrite.isInterpolating(carried), true);
  near(carried.position.x, 0, 1e-6, "rebased prop");
  carried.position.x += .02;
  rewrite.restore();
  near(carried.position.x, 3, 1e-6, "prop after draw");
  carried.position.x = 4;
  rewrite.capture([flipped, carried]);
  rewrite.apply(.5);
  near(carried.position.x, 3.5, 1e-6, "prop following a rebase");
  rewrite.restore();

  // Semantic snap restores an installed presentation pose before discarding
  // history, then the next capture seeds both endpoints at the destination.
  root.position.x = 4;
  history.capture([root, limb]);
  history.apply(0.5);
  near(root.position.x, 3.5, 1e-6, "pre-snap presentation");
  history.snap();
  near(root.position.x, 4, 1e-6, "snap restored authoritative pose");
  root.position.x = 100;
  history.capture([root, limb]);
  history.apply(0.37);
  near(root.position.x, 100, 1e-6, "teleport collapsed history");
  history.restore();
  root.position.x = 110;
  history.capture([root, limb]);
  history.apply(0.4);
  near(root.position.x, 104, 1e-6, "pre-pause interpolation");
  history.collapse();
  near(root.position.x, 110, 1e-6, "pause collapse restore");
  history.apply(0.2);
  near(root.position.x, 110, 1e-6, "pause collapse remained ready");
  history.restore();
  root.position.x = 120; // legitimate mutation while no presentation is installed
  history.snap();
  near(root.position.x, 120, 1e-6, "idle snap overwrote a legitimate mutation");

  // Drawing recomputes every world matrix in the scene from the drawn pose,
  // and an attached skin's bind inverse with it. Simulation reads some of them
  // without recomputing them first (a joint's parent, a skin's bind inverse),
  // so after drawing they must be exactly as the last step left them: a still
  // joint under a moving one included, and even where the step left them
  // behind its own last local write.
  {
    const scene = new THREE.Scene();
    const body = new THREE.Group();
    const hips = new THREE.Bone();
    const shin = new THREE.Bone();
    const skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    scene.add(body);
    body.add(hips, skin);
    hips.add(shin);
    shin.position.y = -1;
    const parts = [body, hips, shin, skin];
    const matrices = new RenderInterpolator();
    const left = () => parts.map((part) => [
      ...part.matrix.elements, ...part.matrixWorld.elements,
      ...(part.isSkinnedMesh ? part.bindMatrixInverse.elements : []),
    ]);
    const asLeft = (expected, label) => assert.deepStrictEqual(left(), expected, label);
    scene.updateMatrixWorld(true);
    matrices.capture(parts);
    // One step: the body travels and the hips turn; the shin stays still in
    // its parent. The step updates world matrices, then writes one more local.
    body.position.set(2, 0, -1);
    hips.rotation.z = 0.5;
    body.updateMatrixWorld(true);
    shin.position.y = -1.25;
    matrices.capture(parts);
    const stepped = left();

    matrices.apply(0.5);
    scene.updateMatrixWorld(); // what the renderer does with the drawn pose
    assert.notDeepStrictEqual(left(), stepped, "drawing must move world matrices for this check to mean anything");
    matrices.restore();
    asLeft(stepped, "drawing left world matrices or a bind inverse behind");
    near(shin.position.y, -1.25, 0, "restore kept the step's own local write");

    // A frame with no step draws the same history again.
    matrices.apply(0.25);
    scene.updateMatrixWorld();
    matrices.restore();
    asLeft(stepped, "a second draw between steps left matrices behind");

    // A frame drawn without interpolation (a pause screen) still recomputes
    // everything from the pose; reinstate() before the next step undoes it.
    scene.updateMatrixWorld();
    assert.notDeepStrictEqual(left(), stepped, "an uninterpolated draw must recompute the stale shin");
    matrices.reinstate();
    asLeft(stepped, "reinstate() did not put back the last step's matrices");

    // Once a step is running its own writes stand: neither a restore() nor a
    // second reinstate() inside it reaches back to the captured matrices.
    body.updateMatrixWorld(true);
    shin.position.y = -1.5;
    const ownWrite = left();
    matrices.restore();
    matrices.reinstate();
    asLeft(ownWrite, "a restore inside a step undid the step's own matrix writes");
    matrices.capture(parts);
    matrices.apply(0.5);
    scene.updateMatrixWorld();
    matrices.restore();
    asLeft(ownWrite, "the next capture did not take the step's matrices");

    // A periodic rebase inside a step is a simulation write too: nothing drawn
    // after it may bring back the matrices from before it.
    matrices.reinstate(); // the next step begins
    matrices.translateWorldY(10);
    body.updateMatrixWorld(true);
    matrices.restore(); // a stray restore inside the step
    near(body.matrixWorld.elements[13], 10, 1e-12, "a restore inside a step undid a rebase");
    matrices.capture(parts);
    const rebased = left();
    matrices.apply(0.5);
    scene.updateMatrixWorld();
    matrices.restore();
    asLeft(rebased, "drawing after a rebase left matrices behind");
    matrices.translateWorldY(10); // outside a step, with matrices captured
    matrices.apply(0.5);
    scene.updateMatrixWorld();
    matrices.restore();
    near(body.matrixWorld.elements[13], 20, 1e-12, "a restore after a rebase put back pre-rebase matrices");
  }

  // Accumulator oracle: zero/one/multiple-step RAFs and long-run 120 Hz drift.
  const fixed = 1 / 60;
  let accumulator = 0;
  const pump = (delta) => {
    accumulator += delta;
    let steps = 0;
    while (accumulator + 1e-10 >= fixed) {
      accumulator = Math.max(0, accumulator - fixed);
      steps++;
    }
    return { steps, alpha: accumulator / fixed };
  };
  const sequence = [pump(0.5 * fixed), pump(0.5 * fixed), pump(2.5 * fixed), pump(0.5 * fixed)];
  assert.deepStrictEqual(sequence.map((sample) => sample.steps), [0, 1, 2, 1]);
  sequence.forEach((sample, index) =>
    near(sample.alpha, [0.5, 0, 0.5, 0][index], 1e-9, `alpha ${index}`),
  );
  accumulator = 0;
  const clampedStall = pump(0.1);
  assert.equal(clampedStall.steps, 6);
  near(clampedStall.alpha, 0, 1e-9, "100 ms catch-up alpha");
  accumulator = 0;
  let ticks = 0;
  for (let i = 0; i < 10_000; i++) ticks += pump(1 / 120).steps;
  assert.equal(ticks, 5_000);
  near(accumulator, 0, 1e-9, "120 Hz accumulator drift");

  console.log(
    "Validated render interpolation: hierarchy, morph targets, catch-up, slerp, restore, world matrices after drawing, visibility, held rewrites, teleports and accumulator cadence.",
  );
} finally {
  await server.close();
}

process.exit(0);
