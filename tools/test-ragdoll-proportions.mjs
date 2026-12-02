import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// A fall is drawn with his own proportions, whichever way up he is.
// The rider is drawn inside a frame that is taller than it is wide (the character's proportions are a
// scale on the node over him). A turn made inside that frame is a shear: laid flat he was a seventh
// shorter and as much thicker, and every limb changed length as it swung. This holds:
//  - the turn of the whole of him is rigid (his matrix in the world has square axes), in the fall and
//    in the get-up;
//  - each limb segment keeps close to the length it stands with, in the fall and in the get-up;
//  - what the pose he fell from had done to his hips (the skating stance sets them a third wider) is
//    gone a moment into the fall.
await withSkateRuntime(async ({ THREE, server, Player, Level, CONST }) => {
  const { BailTrial, yard } = await server.ssrLoadModule('/src/bailLab/trials.ts');
  const scene = new THREE.Scene(), level = new Level(scene, { id: 'bail-yard', name: yard.name, data: yard });
  const p = new Player(scene), trial = new BailTrial(p, level, 'rear');
  const input = makeInput({ inventoryHeld: true });
  p.rawInput = input;
  p.bailPhysics = 'active';
  const at = (bones, i) => bones[i].getWorldPosition(new THREE.Vector3());
  const LIMBS = { 'right upper arm': [2, 3], 'right forearm': [3, 4], 'left upper arm': [5, 6], 'left forearm': [6, 7],
    'right thigh': [8, 9], 'right shin': [9, 10], 'left thigh': [11, 12], 'left shin': [12, 13] };
  const measure = () => {
    p.group.updateWorldMatrix(true, true);
    const bones = p.ragdollPoseJoints(), out = {};
    for (const [name, [a, b]] of Object.entries(LIMBS)) out[name] = at(bones, a).distanceTo(at(bones, b));
    out.hips = at(bones, 8).distanceTo(at(bones, 11));
    return out;
  };
  // Standing lengths: stood still, nothing stretched.
  trial.reset('free');
  for (let i = 0; i < 40; i++) trial.tick(CONST.fixedStep, input);
  const rest = measure();
  const scale = p.riderG.parent.scale;
  assert.ok(Math.abs(scale.y / scale.x - 1) > 0.05, `fixture: the frame he is drawn in is not square (${scale.x.toFixed(2)} across, ${scale.y.toFixed(2)} up)`);
  const column = new THREE.Vector3(), other = new THREE.Vector3();
  // (a wall can leave him on a knee and a hand at the foot of it rather than flat: most of these lay him out)
  const turnedOver = [];
  let laidOut = 0;
  for (const name of ['rear', 'grind', 'rail', 'wall']) {
    trial.reset(name);
    let first = -1, fall = 0, rise = 0, skew = 0, laid = 1, hipsLate = 0;
    const span = { fall: [9, 0], rise: [9, 0] }, worst = { fall: '', rise: '' };
    for (let frame = 0; frame < 330; frame++) {
      trial.tick(CONST.fixedStep, input);
      if (!p.isBailing || !p.articulated?.active) continue;
      if (first < 0) first = frame;
      const rising = p.bailRecoverT >= 0, phase = rising ? 'rise' : 'fall';
      rising ? rise++ : fall++;
      const now = measure();
      for (const limb of Object.keys(LIMBS)) {
        const ratio = now[limb] / rest[limb];
        if (ratio < span[phase][0]) { span[phase][0] = ratio; if (ratio < 0.86) worst[phase] = `${limb} ${ratio.toFixed(2)} at step ${frame - first}`; }
        if (ratio > span[phase][1]) { span[phase][1] = ratio; if (ratio > 1.16) worst[phase] = `${limb} ${ratio.toFixed(2)} at step ${frame - first}`; }
      }
      // His axes in the world: square to each other, and each as long as the frame makes it.
      const m = p.riderG.matrixWorld;
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++)
        skew = Math.max(skew, Math.abs(column.setFromMatrixColumn(m, i).normalize().dot(other.setFromMatrixColumn(m, j).normalize())));
      laid = Math.min(laid, Math.abs(column.setFromMatrixColumn(m, 1).normalize().y));
      if (!rising && frame - first >= 24) hipsLate = Math.max(hipsLate, now.hips / rest.hips);
    }
    assert.ok(fall > 20 && rise > 20, `${name}: a fall and a get-up were drawn (${fall} and ${rise} steps)`);
    turnedOver.push(`${name} ${laid.toFixed(2)}`);
    if (laid < 0.6) laidOut++;
    assert.ok(skew < 1e-3, `${name}: the turn of the whole of him is rigid (his axes ${skew.toExponential(1)} off square)`);
    assert.ok(span.fall[0] > 0.86 && span.fall[1] < 1.16, `${name}: his limbs keep their lengths through the fall (${span.fall.map(v => v.toFixed(2)).join(' to ')} of standing; ${worst.fall})`);
    assert.ok(span.rise[0] > 0.8 && span.rise[1] < 1.22, `${name}: his limbs keep their lengths through the get-up (${span.rise.map(v => v.toFixed(2)).join(' to ')} of standing; ${worst.rise})`);
    assert.ok(hipsLate < 1.12, `${name}: his hips are in his pelvis a moment into the fall (${hipsLate.toFixed(2)} of their width apart at the most, 0.4 s in and after)`);
    console.log(`ragdoll proportions, ${name}: limbs ${span.fall.map(v => v.toFixed(2)).join(' to ')} of standing in the fall, ${span.rise.map(v => v.toFixed(2)).join(' to ')} in the get-up; hips ${hipsLate.toFixed(2)} apart; his axes ${skew.toExponential(1)} off square`);
  }
  assert.ok(laidOut >= 3, `fixture: he was turned well off upright in most of them (his up axis, of vertical, at the least: ${turnedOver.join(', ')})`);
}, { animationScheme: 'D' });
console.log('ragdoll proportions: pass');
