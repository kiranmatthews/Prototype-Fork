import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { Vector3, Box3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createServer } from 'vite';

const assets = new URL('../../public/characters/storm-head/', import.meta.url);
const bytes = gunzipSync(await readFile(new URL('head.glb.gz', assets)));
const { scene: original } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
  const { sculptStormTemplate, sculptStormPoint } = await server.ssrLoadModule('/src/character/stormFaceSculpt.ts');
  const { StormHead } = await server.ssrLoadModule('/src/character/stormHead.ts');
  const { validateCutsceneSequence } = await server.ssrLoadModule('/src/cutscene/schema.ts');
  const study = JSON.parse(await readFile(new URL('sequence-face-study.json', assets), 'utf8'));
  assert.deepEqual(validateCutsceneSequence(study), []);
  assert.equal(study.faceComparison, true);
  assert.equal(study.actors[0].performanceFile, 'performance-avatar.json');
  assert.deepEqual(study.actors.slice(1).map(a => a.appearance.stormSculpt), ['middle', 'extreme']);
  assert.ok(study.actors.slice(1).every(a => a.sharePrimaryPerformance && !a.proceduralActing));
  assert.equal(study.audio.filter(a => a.masterClock).length, 1);

  const mesh = original.getObjectByName('Storm-head');
  const sourcePositions = mesh.geometry.attributes.position.array.slice();
  const heads = [new StormHead(original), ...['middle', 'extreme'].map(d => new StormHead(sculptStormTemplate(original, d)))];
  assert.deepEqual(mesh.geometry.attributes.position.array, sourcePositions, 'building either design must keep the original mesh intact');
  const metrics = [];
  for (const [i, head] of heads.entries()) {
    assert.equal(head.triangles, 28266);
    assert.equal(head.channels.size, 48);
    assert.deepEqual([...head.channels.keys()], [...heads[0].channels.keys()]);
    assert.deepEqual(head.earMidpoint.toArray(), heads[0].earMidpoint.toArray());
    const skin = head.root.getObjectByName('Storm-head');
    const eye = head.root.getObjectByName('Storm-eye_animL');
    assert.equal(Object.keys(eye.morphTargetDictionary).length, 4);
    if (i) {
      assert.notEqual(skin.geometry, mesh.geometry);
      assert.equal(eye.material.vertexColors, false);
      assert.ok(eye.material.map?.isDataTexture);
      assert.ok(!eye.geometry.getAttribute('color'));
    } else assert.ok(eye.geometry.getAttribute('color'));
    const point = (index, shape) => {
      const p = new Vector3().fromBufferAttribute(skin.geometry.attributes.position, index);
      if (shape) p.add(new Vector3().fromBufferAttribute(skin.geometry.morphAttributes.position[skin.morphTargetDictionary[shape]], index));
      return p;
    };
    // Pairs on the centreline of the lips, the upper/lower eyelid rim and the
    // mandibular angles in the shipped indexed head. Values are in metres.
    const lipGap = shape => Math.abs(point(1744, shape).y - point(1748, shape).y);
    assert.ok(lipGap('viseme_A') < .0015, 'bilabial closure');
    assert.ok(point(2100, 'eyeBlinkLeft').distanceTo(point(2115, 'eyeBlinkLeft')) < .0006, 'closed eyelid seam');
    const widths = ['Storm-teeth_top', 'Storm-teeth_bottom', 'Storm-gums_top', 'Storm-gums_bottom', 'Storm-tongue'].map(name =>
      new Box3().setFromBufferAttribute(head.root.getObjectByName(name).geometry.attributes.position).getSize(new Vector3()).x);
    metrics.push([lipGap('viseme_D'), point(2100).y - point(2115).y, point(128).x - point(2416).x, point(1282).z, ...widths]);
    const spare = new StormHead(head.root.clone(true));
    spare.apply({ viseme_D: 1 });
    assert.ok(head.channels.get('viseme_D').every(({ values, index }) => values[index] === 0), 'independent actor controls');
  }
  for (let k = 0; k < metrics[0].length; k++) {
    assert.ok(metrics[1][k] > 1.12 * metrics[0][k] && metrics[2][k] > 1.10 * metrics[1][k], 'progressive feature enlargement ' + k);
  }

  // A negative Jacobian turned the extreme cheek inside out under the lower
  // lid. Check every neutral and authored posed vertex through the full sculpt.
  const p = new Vector3(), pose = new Vector3(), source = new Vector3();
  const dx = new Vector3(), dy = new Vector3(), dz = new Vector3();
  const h = .00001;
  let minJacobian = Infinity;
  for (const target of [null, ...mesh.geometry.morphAttributes.position]) {
    for (let v = 0; v < mesh.geometry.attributes.position.count; v++) {
      p.fromBufferAttribute(mesh.geometry.attributes.position, v);
      if (target) {
        pose.fromBufferAttribute(target, v);
        if (pose.lengthSq() === 0) continue;
        p.add(pose);
      }
      const { x, y, z } = p;
      sculptStormPoint(x, y, z, 1, source);
      sculptStormPoint(x + h, y, z, 1, dx).sub(source);
      sculptStormPoint(x, y + h, z, 1, dy).sub(source);
      sculptStormPoint(x, y, z + h, 1, dz).sub(source);
      minJacobian = Math.min(minJacobian, dx.dot(dy.cross(dz)) / h ** 3);
    }
  }
  assert.ok(minJacobian > .12, 'no inverted or collapsed skin through any expression: ' + minJacobian);
  console.log('PASS Original, Middle and Extreme preserve the Storm rig. Millimetres [open mouth, eye aperture, jaw landmarks, chin projection, upper/lower teeth, upper/lower gums, tongue]:', metrics.map(row => row.map(m => Math.round(m * 1000))), 'min Jacobian', minJacobian.toFixed(3));
} finally {
  await server.close();
}
