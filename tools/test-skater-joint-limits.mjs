import assert from 'node:assert/strict';
import { Body, Quaternion, Vec3 } from 'cannon-es';
import { createServer } from 'vite';

const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
const rad = Math.PI / 180, deg = a => a / rad;
const X = new Vec3(1, 0, 0), Y = new Vec3(0, 1, 0), Z = new Vec3(0, 0, 1);
const zero = new Vec3(), down = new Vec3(0, -1, 0);
const turn = (axis, degrees) => new Quaternion().setFromAxisAngle(axis, degrees * rad);
const h = 1 / 120;
try {
  const { SkaterRagdoll } = await server.ssrLoadModule('/src/character/skaterRagdoll.ts');
  // Build a standing rider with independent known rotations, then rotate the whole fixture.
  // The production initialize path gets exactly the world bone axes that the live rig supplies.
  const facing = turn(Y, 73);
  function release(role, side, axis, angle, segment) {
    const body = new SkaterRagdoll(), q = Array.from({ length: 16 }, () => facing.clone());
    const pose = new Float64Array(45), ends = new Float64Array(12);
    const put = (v, index, a = pose) => { a.set(v.toArray(), 3 * index); return v; };
    const spine = role === 'spine' && segment === 0 ? turn(axis, angle) : new Quaternion();
    q[0] = facing.mult(spine);
    q[14] = q[0].mult(role === 'spine' && segment === 1 ? turn(axis, angle) : new Quaternion());
    q[1] = q[14].mult(role === 'neck' ? turn(axis, angle) : new Quaternion());
    const hip = put(new Vec3(0, 1.15, 0), 0);
    const chest = hip.vadd(q[0].vmult(new Vec3(0, .50, 0)));
    put(chest.vadd(q[1].vmult(new Vec3(0, .32, 0))), 1);
    put(hip.vadd(facing.vmult(new Vec3(0, 0, .20))), 14);
    for (const [i, k, sign, e] of [[2, 8, 1, 0], [5, 11, -1, 1]]) {
      for (const [index, parent, kind] of [[i, 14, 'arm'], [i + 1, i, 'elbow'], [i + 2, i + 1, 'hand'],
        [k, -1, 'leg'], [k + 1, k, 'knee'], [k + 2, k + 1, 'foot']]) {
        const p = parent === -1 ? facing : q[parent];
        q[index] = role === kind && sign === side ? p.mult(turn(axis, angle)) : p.clone();
      }
      const arm = put(chest.vadd(q[14].vmult(new Vec3(-sign * .28, 0, 0))), i);
      const elbow = put(arm.vadd(q[i].vmult(down.scale(.34))), i + 1);
      const wrist = put(elbow.vadd(q[i + 1].vmult(down.scale(.32))), e, ends);
      put(wrist.vadd(q[i + 2].vmult(down.scale(.13))), i + 2);
      const thigh = put(hip.vadd(facing.vmult(new Vec3(-sign * .16, 0, 0))), k);
      const knee = put(thigh.vadd(q[k].vmult(down.scale(.49))), k + 1);
      const ankle = put(knee.vadd(q[k + 1].vmult(down.scale(.47))), e + 2, ends);
      put(ankle.vadd(q[k + 2].vmult(new Vec3(0, -.08, .08))), k + 2);
    }
    body.begin(pose, zero, zero, 'air', 0, 1, undefined, ends, undefined, undefined,
      { x: q.map(v => v.vmult(X)), y: q.map(v => v.vmult(Y)) });
    const motor = body.motors.filter(m => m.role === role && m.side === side)[segment];
    const joint = body.world.constraints.find(c => c.bodyA === motor.parent && c.bodyB === motor.child);
    // Keep the actual bodies, inertias, pivots, equations and drives. Isolate external load
    // from unrelated limb contacts and fix the parent to make each rotation independently measurable.
    for (const item of [...body.world.constraints]) if (item !== joint) body.world.removeConstraint(item);
    for (const item of [...body.world.bodies]) if (item !== motor.parent && item !== motor.child) body.world.removeBody(item);
    motor.parent.type = Body.STATIC;
    motor.parent.mass = 0;
    motor.parent.updateMassProperties();
    body.world.gravity.setZero();
    body.activity = 0;
    const initial = facing.mult(turn(axis, angle));
    return { body, motor, joint, initial };
  }

  // Signed anatomical angles, measured independently from the integrated orientation by
  // rotating a transverse marker on the body and reading its projection about the loaded axis.
  const ranges = [
    ['knee', 'fold', X, -2, 144], ['elbow', 'fold', X.negate(), -3, 148],
    ['leg', 'pitch', X, -120, 20], ['leg', 'twist', Y, -38, 38], ['leg', 'spread', Z, -29, 50],
    ['arm', 'twist', Y, -81, 81],
    ['spine', 'swing', X, -19, 19], ['spine', 'twist', Y, -13, 13],
    ['spine', 'swing', X, -22, 22, 1], ['spine', 'twist', Y, -19, 19, 1],
    ['neck', 'pitch', X, -55, 55], ['neck', 'side', Z, -41, 41], ['neck', 'twist', Y, -66, 66],
    ['hand', 'flexion', Z, -76, 76], ['hand', 'deviation', X, -25, 35], ['hand', 'twist', Y, -38, 38],
    ['foot', 'pitch', X, -30, 53], ['foot', 'yaw', Y, -23, 23], ['foot', 'roll', Z, -26, 26],
  ];
  const summary = {};
  let pairs = 0;
  for (const [role, motion, axis, lo, hi, segment = 0] of ranges) {
    const readings = [];
    for (const side of role === 'spine' || role === 'neck' ? [0] : [-1, 1]) {
      for (const angle of motion === 'fold' ? [-50, 5, 65, 125] : [0, Math.min(hi * .68, 40)]) {
        for (const sign of [-1, 1]) {
          const loadAxis = motion === 'spread' ? axis.scale(-side) : axis;
          const { body, motor, initial } = release(role, side, loadAxis, angle, segment);
          const worldAxis = facing.vmult(loadAxis);
          const tangent = role === 'foot' ? Z : role === 'neck' || role === 'spine' ? Y : down;
          const sideways = loadAxis.cross(tangent);
          let settled = 0;
          for (let step = 0; step < 260; step++) {
            for (const c of body.closing) c.joint.angle = Math.max(c.angle, c.joint.angle - 5.5 * h);
            // Repeated rotational loads plus a single stronger knock near the stop.
            motor.child.angularVelocity.addScaledVector(sign * (step === 170 ? 18 : 1.25), worldAxis, motor.child.angularVelocity);
            body.drive(motor, h);
            body.world.step(h);
            const orientation = facing.conjugate().mult(motor.child.quaternion).mult(initial);
            const marker = orientation.vmult(tangent);
            const projected = marker.dot(sideways);
            let measured;
            if (motion === 'twist' || motion === 'roll') {
              // Strip the shortest swing of the longitudinal axis before reading the transverse marker.
              const transverse = X;
              const unwound = new Quaternion().setFromVectors(marker, tangent).vmult(orientation.vmult(transverse));
              measured = deg(Math.atan2(unwound.dot(axis.cross(transverse)), unwound.dot(transverse)));
            } else if (['side', 'deviation', 'yaw', 'spread'].includes(motion))
              measured = deg(Math.asin(Math.min(1, Math.max(-1, projected))));
            else measured = deg(Math.atan2(projected, marker.dot(tangent)));
            assert.ok(Number.isFinite(measured), role + ' orientation diverged');
            if (step >= 130) readings.push(measured);
            settled = measured;
          }
          // Stops must leave the joint enough range for its ordinary motion.
          assert.ok(sign > 0 ? settled > hi * .58 - 5 : settled < lo * .58 + 5,
            JSON.stringify({ role, motion, side, angle, sign, settled, lo, hi }));
          pairs++;
        }
      }
    }
    const min = Math.min(...readings), max = Math.max(...readings);
    summary[[role, segment || '', motion].filter(Boolean).join(' ')] = [min.toFixed(1), max.toFixed(1)].join(' to ');
    const tolerance = 3;
    assert.ok(min >= lo - tolerance && max <= hi + tolerance, JSON.stringify({ role, motion, min, max, lo, hi, tolerance }));
  }
  for (const role of ['elbow', 'knee']) {
    const hinge = role === 'elbow' ? X.negate() : X, expected = facing.vmult(hinge);
    let worst = 0;
    for (const side of [-1, 1]) for (const angle of [0, 75, 130]) {
      const { body, motor } = release(role, side, hinge, angle, 0);
      for (let step = 0; step < 180; step++) {
        const load = step % 30 ? 1.5 : 18;
        // Combined twist and sideways bend at three different flexions.
        motor.child.angularVelocity.addScaledVector(load, facing.vmult(Y), motor.child.angularVelocity);
        motor.child.angularVelocity.addScaledVector(-load, facing.vmult(Z), motor.child.angularVelocity);
        body.drive(motor, h);
        body.world.step(h);
        const axis = motor.child.quaternion.vmult(expected);
        worst = Math.max(worst, deg(Math.acos(Math.min(1, axis.dot(expected)))));
      }
      pairs++;
    }
    assert.ok(worst < 5, role + ' hinge yielded laterally by ' + worst + ' degrees');
    summary[role + ' off-axis'] = worst.toFixed(1);
  }
  for (const role of ['leg', 'arm']) {
    let peak = 0;
    for (const side of [-1, 1]) for (const angle of [0, role === 'arm' ? -145 : -85]) {
      const { body, motor, initial, joint } = release(role, side, X, angle, 0);
      const centre = facing.vmult(role === 'arm' ? new Vec3(-side * .71, -.55, .43) : new Vec3(-side * .12, -.643, .766));
      centre.normalize();
      let settled = 0;
      for (let step = 0; step < 240; step++) {
        for (const c of body.closing) c.joint.angle = Math.max(c.angle, c.joint.angle - 5.5 * h);
        const dir = motor.child.quaternion.vmult(initial.vmult(down));
        const away = centre.cross(dir); away.normalize();
        motor.child.angularVelocity.addScaledVector(step === 180 ? 18 : 1.25, away, motor.child.angularVelocity);
        body.drive(motor, h); body.world.step(h);
        const after = motor.child.quaternion.vmult(initial.vmult(down));
        settled = deg(Math.acos(Math.min(1, centre.dot(after))));
        if (step > 80) peak = Math.max(peak, settled);
      }
      assert.ok(settled >= deg(joint.angle) - 12, role + ' range ended prematurely at ' + settled);
      pairs++;
    }
    assert.ok(peak <= (role === 'arm' ? 121 : 75), role + ' swing escaped to ' + peak);
    summary[role + ' socket swing'] = peak.toFixed(1);
  }
  console.table(summary);
  console.log(pairs + ' loaded joint trials at 120 Hz');
} finally { await server.close(); }
