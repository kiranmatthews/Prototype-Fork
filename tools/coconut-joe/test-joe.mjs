// Run from the repository root with node tools/coconut-joe/test-joe.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Texture } from 'three';
import { createServer } from 'vite';

const file = path => readFileSync(new URL('../../public/characters/' + path, import.meta.url));
const server = await createServer({
  appType: 'custom', configFile: false, logLevel: 'silent',
  optimizeDeps: {noDiscovery: true}, server: { middlewareMode: true, watch: null },
});
const load = name => server.ssrLoadModule('/src/character/coconutJoe/' + name + '.ts');
try {
  const { CoconutJoe, CONTROLS, poses } = await load('index');
  const { performJoe, TAKES } = await load('performance');
  const { CAPTIONS, VOICE } = await load('oneLittlePop');
  const { resolveFace } = await load('controls');
  const { validateCutsceneSequence } = await server.ssrLoadModule('/src/cutscene/schema.ts');

  // The game's cutscene and the face lab share the exact line and clock.
  const seq = JSON.parse(file('coconut-joe/one-little-pop.json'));
  assert.deepEqual(validateCutsceneSequence(seq), []);
  assert.equal(seq.metadata.duration, TAKES.dialogue.duration);
  assert.equal(seq.metadata.fps, 60);
  assert.equal('characters/coconut-joe/' + seq.audio.find(a => a.masterClock).src, VOICE);
  assert.deepEqual(seq.subtitles.map(c => [c.start, c.end, c.text]), CAPTIONS);
  for (const a of seq.actors.filter(a => a.appearance.head === 'coconut-joe')) {
    assert.equal(a.role, 'spawnable');
    assert.ok(a.appearance.joeTake in TAKES);
  }
  const invalid = structuredClone(seq);
  const npc = invalid.actors.find(a => a.appearance.head === 'coconut-joe');
  npc.appearance.joeTake = 'missing';
  assert.ok(validateCutsceneSequence(invalid).length, 'A missing Joe take must fail before playback');
  npc.appearance.joeTake = 'reactions';
  assert.deepEqual(validateCutsceneSequence(invalid), []);
  invalid.actors.find(a => a.role === 'primary-player').appearance = npc.appearance;
  assert.ok(validateCutsceneSequence(invalid).length, 'The skater cannot use the floating actor');
  // Use the supplied head as the channel contract instead of repeating it here.
  const glb = gunzipSync(file('storm-head/head.glb.gz'));
  const storm = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
  const names = storm.meshes.find(m => m.name === 'Storm-head').extras.targetNames;
  assert.equal(new Set(CONTROLS).size, CONTROLS.length);
  for (const name of names) assert.ok(CONTROLS.includes(name), 'Unmapped Storm control ' + name);

  const radii = new Int8Array(file('coconut-joe/husk.bin'));
  const joe = new CoconutJoe(radii, new Texture());
  const { geometry, regions } = joe.skin;
  const p = geometry.attributes.position.array;
  const rest = p.slice();
  const indices = geometry.index.array;
  const normals = geometry.attributes.normal.array;
  const pin = regions.find(r => r.name === 'pin');
  const region = name => regions.find(r => r.name === name);
  assert.ok(joe.triangles <= 30_000);
  assert.equal(joe.triangles * 3, indices.length);
  assert.ok(Math.max(...indices) < p.length / 3);
  assert.equal(joe.pivot.children[0].geometry, joe.pivot.children[1].geometry);
  assert.equal(joe.material.transparent, false);

  // Detect daylight through UV splits, including between different materials.
  const seams = [], ids = new Map(), vertex = [];
  for (let i = 0; i < p.length; i += 3) {
    const key = [0,1,2].map(j => Math.round(p[i + j] * 1e5)).join(',');
    if (!ids.has(key)) ids.set(key, i);
    const same = ids.get(key);
    if (i !== same) seams.push([i, same]);
    vertex.push(same);
  }
  // Every edge of the head, down to the floor of each hole, is matched
  // with an oppositely wound edge. Hair roots end inside the tie or husk.
  const edges = new Map();
  for (const part of regions) {
    for (let i = part.indexOffset; i < part.indexOffset + part.indexCount; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = vertex[indices[i + j]], b = vertex[indices[i + (j+1)%3]];
        assert.notEqual(a, b, 'Collapsed triangle in ' + part.name);
        if (/^(plume |coir tip )/.test(part.name)) continue;
        const key = Math.min(a,b) * p.length + Math.max(a,b);
        const edge = edges.get(key) ?? { count: 0, winding: 0, name: part.name };
        edge.count++;
        edge.winding += a > b ? 1 : -1;
        edges.set(key, edge);
      }
    }
  }
  for (const { count, winding, name } of edges.values()) {
    assert.ok(count === 2 && winding === 0, 'Broken edge at ' + name);
  }
  function check(label) {
    for (const [a,b] of seams) {
      if (Math.abs(p[a]-p[b]) + Math.abs(p[a+1]-p[b+1]) + Math.abs(p[a+2]-p[b+2]) > 1e-6) {
        assert.fail(label + ' separated seam ' + a/3 + ' / ' + b/3);
      }
    }
    const rise = p[3*pin.first+1] - rest[3*pin.first+1];
    for (let i = 0; i < p.length; i += 3) {
      const n = normals[i]**2 + normals[i+1]**2 + normals[i+2]**2;
      const d = p[i]**2 + (p[i+1]-.5)**2 + p[i+2]**2;
      if (!(Math.abs(n-1) < .001 && d < geometry.boundingSphere.radius**2)) {
        assert.fail(label + ' bad normal or vertex ' + i/3);
      }
      if (i >= 3*pin.first && i < 3*(pin.first+pin.count)) {
        assert.ok(p[i] === rest[i] && p[i+2] === rest[i+2] &&
          Math.abs(p[i+1]-rest[i+1]-rise) < 1e-6, 'Bent pin in ' + label);
      }
    }
  }
  for (const name of CONTROLS) {
    joe.apply({ [name]: 1 });
    check(name);
    assert.ok(p.some((v,i) => Math.abs(v-rest[i]) > .001), 'Inactive control ' + name);
  }
  for (const [name, pose] of Object.entries(poses)) {
    joe.apply(pose);
    check(name);
  }
  // The lip seal overrides even an open laugh. Look at the actual row of
  // vertices surrounding the black cavity, not only the channel value.
  const cavity = region('mouth interior');
  for (const key of ['viseme_A', 'mouthClose']) {
    const weights = { ...poses.Laugh, jawOpen: 1, mouthLowerDownLeft: 1, [key]: 1 };
    assert.equal(resolveFace(weights).jaw, 0);
    joe.apply(weights);
    const center = 3 * (cavity.first + cavity.cols/2);
    const upper = center + 3 * cavity.rows * (cavity.cols + 1);
    assert.ok(Math.abs(p[center+1]-p[upper+1]) < .02, 'Unclosed ' + key);
  }
  let frames = 0;
  for (const [take, { duration }] of Object.entries(TAKES)) {
    const end = Math.round(duration * 60), sample = Math.floor(end * .381);
    let first, pose;
    const previous = p.slice();
    for (let frame = 0; frame <= end; frame++) {
      performJoe(joe, take, frame / 60);
      const label = take + ' frame ' + frame;
      check(label);
      if (!frame) first = p.slice();
      else for (let i = 0; i < p.length; i++) {
        if (Math.abs(p[i] - previous[i]) > .16) assert.fail(label + ' jumped at position ' + i);
      }
      if (frame === sample) pose = p.slice();
      previous.set(p);
      frames++;
    }
    assert.deepEqual(p, first, take + ' did not settle back to its starting pose');
    performJoe(joe, take, sample / 60);
    assert.deepEqual(p, pose, take + ' depends on playback history');
  }
  joe.dispose();

  // Foldovers are easier to catch before wrapping the chart onto the shell.
  // Test all pairs at full weight, and simultaneous asymmetric overrides.
  const { Surface } = await load('surface');
  const { addFeatures } = await load('features');
  const chart = new Surface();
  addFeatures(chart, { point: (out, _, u, v, relief = 0) => out.set(u,v,relief) });
  const deform = weights => ({face: resolveFace(weights), squash: 0, spring: 0, bend: 0, sway: 0});
  chart.finish(deform({}));
  const xy = chart.geometry.attributes.position.array;
  const cells = chart.geometry.index.array;
  let tests = 0;
  function winding(weights) {
    chart.apply(deform(weights));
    for (let i=0; i<cells.length; i+=3) {
      const a=3*cells[i], b=3*cells[i+1], c=3*cells[i+2];
      const det = (xy[b]-xy[a])*(xy[c+1]-xy[a+1]) - (xy[b+1]-xy[a+1])*(xy[c]-xy[a]);
      if (!(det >= -1e-9)) assert.fail('Inverted facial patch ' + JSON.stringify(weights));
    }
    tests++;
  }
  for (const a of CONTROLS) for (const b of CONTROLS) if (a < b) winding({ [a]: 1, [b]: 1 });
  // A near-closed asymmetric smile can compress the first lip ring
  // against the cheek ceiling. Sweep through it in both directions.
  for (const side of ['Left', 'Right']) {
    for (let i = 0; i <= 16; i++) {
      winding({
        ['mouthPress' + side]: .84, [side === 'Left' ? 'mouthPressRight' : 'mouthPressLeft']: .05,
        ['mouthSmile' + side]: .99, mouthRollLower: .75, mouthFunnel: .15,
        Face_Smirk: .11, cheekPuff: .91, viseme_A: .03 * i,
      });
    }
  }
  let state = 73141;
  const random = () => ((state = Math.imul(state, 1664525)+1013904223) >>> 0) / 4294967296;
  for (let j = 0; j < Number(process.env.JOE_RANDOM_POSES ?? 256); j++) {
    const weights = {};
    for (let i = 0; i < 9; i++) weights[CONTROLS[Math.floor(random()*CONTROLS.length)]] = random();
    winding(weights);
  }
  chart.geometry.dispose();
  console.log('Coconut Joe passed', joe.triangles, 'triangles,', CONTROLS.length, 'controls,',
    names.length, 'Storm channels,', frames, 'frame samples and', tests, 'mixed poses.');
} finally {
  await server.close();
}
