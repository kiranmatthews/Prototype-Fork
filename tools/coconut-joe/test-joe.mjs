// Run from the repository root with node tools/coconut-joe/test-joe.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Box3, Ray, Texture, Triangle, Vector3 } from 'three';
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

  // Same spoken line and clock. The game also carries surf and the launch cue.
  const seq = JSON.parse(file('coconut-joe/one-little-pop.json'));
  assert.deepEqual(validateCutsceneSequence(seq), []);
  assert.equal(seq.metadata.duration, TAKES.dialogue.duration);
  assert.equal(seq.metadata.fps, 60);
  assert.ok(file(VOICE.replace(/^characters\//, '')).length);
  const master = seq.audio.find(a => a.masterClock);
  assert.equal(master.start, 0);
  assert.ok(file('coconut-joe/' + master.src).length);
  assert.deepEqual(seq.subtitles.map(c => [c.start, c.end, c.text]), CAPTIONS);
  for (const a of seq.actors.filter(a => a.appearance.head === 'coconut-joe')) {
    assert.equal(a.role, 'spawnable');
    assert.ok(a.appearance.joeTake in TAKES);
  }
  const { BUMBA_CAPTIONS, BUMBA_VOICE } = await load('bumbaMan');
  const challenge = JSON.parse(file('coconut-joe/bumba-man.json'));
  assert.deepEqual(validateCutsceneSequence(challenge), []);
  const speaking = challenge.actors.find(a => a.appearance.head==='coconut-joe');
  assert.equal(speaking.role, 'spawnable');
  assert.equal(speaking.appearance.joeTake, 'challenge');
  assert.equal(speaking.proceduralActing.pickupAt, undefined);
  assert.equal(challenge.metadata.duration, TAKES.challenge.duration);
  const mix = challenge.audio.find(a=>a.masterClock);
  assert.ok(file(BUMBA_VOICE.replace(/^characters\//, '')).length);
  assert.equal(mix.start, 0);
  assert.ok(file('coconut-joe/' + mix.src).length);
  assert.deepEqual(challenge.subtitles.map(c=>[c.start,c.end,c.text]), BUMBA_CAPTIONS);
  const skater = challenge.actors.find(a=>a.role==='primary-player');
  const strike = skater.proceduralActing.pickupAt;
  assert.ok(strike>0 && strike<challenge.metadata.duration);
  skater.proceduralActing.pickupAt = Infinity;
  assert.ok(validateCutsceneSequence(challenge).length);
  skater.proceduralActing.pickupAt = strike;
  speaking.proceduralActing.pickupAt = strike;
  assert.ok(validateCutsceneSequence(challenge).length);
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
  // On a compressed inward glance, the inner bulb of the raised brow
  // used to dip through the small bevel around the eye. Test the moving
  // triangles in both directions, including intersections inside a face.
  const triangles = r => {
    const faces = [];
    for (let i = r.indexOffset; i < r.indexOffset+r.indexCount; i += 3) {
      const point = k => new Vector3().fromArray(p, 3*indices[k]);
      const tri = new Triangle(point(i), point(i+1), point(i+2));
      const corners = [tri.a, tri.b, tri.c];
      faces.push({tri, corners, box: new Box3().setFromPoints(corners)});
    }
    return faces;
  };
  const ray = new Ray(), contact = new Vector3();
  function crosses({corners}, {tri}) {
    return corners.some((a,i) => {
      const b = corners[(i+1)%3];
      ray.origin.copy(a);
      ray.direction.subVectors(b,a).normalize();
      return ray.intersectTriangle(tri.a,tri.b,tri.c,false,contact) &&
        contact.distanceToSquared(a) < a.distanceToSquared(b);
    });
  }
  for (const side of ['Left', 'Right']) {
    const name = side.toLowerCase();
    for (const compression of [0,1]) for (const down of [0,1]) {
      joe.apply({['eyeLookIn'+side]: 1, ['browOuterUp'+side]: 1-down,
        ['browDown'+side]: down, mouthPucker: 1}, {compression});
      const brow = triangles(region(name+' brow'));
      for (const part of [' cut',' interior']) {
        for (const a of triangles(region(name+' socket'+part))) for (const b of brow) {
          if (a.box.intersectsBox(b.box)) assert.ok(!crosses(a,b) && !crosses(b,a), name+' brow collision');
        }
      }
    }
  }
  // Check the tapered ends against the whole of each neighbouring lock.
  // Below the pin the roots all grow together. On a hard reverse bend
  // the shorter curve used to cross a longer one for just three frames.
  function checkCrest(label) {
    const locks = regions.filter(r => r.name.startsWith('plume ')).map(r => {
      const faces = triangles(r);
      const bounds = new Box3();
      for (const face of faces) bounds.union(face.box);
      const ends = faces.slice(Math.floor(faces.length * .72));
      return { name: r.name, faces, bounds, ends };
    });
    for (const a of locks) for (const b of locks) {
      for (const end of a.ends) {
        if (!end.box.intersectsBox(b.bounds)) continue;
        for (const face of b.faces) {
          if (!end.box.intersectsBox(face.box)) continue;
          if (a === b && end.corners.some(p => face.corners.some(q => p.equals(q)))) continue;
          if (crosses(end, face) || crosses(face, end)) {
            assert.fail(label + ' crossed ' + a.name + ' and ' + b.name);
          }
        }
      }
    }
  }
  for (const sway of [-1,1]) for (const bend of [-1,1]) for (const recoil of [-1,1]) {
    for (const lift of [0,1]) {
      joe.apply({ eyeWideLeft: lift, eyeWideRight: lift, browInnerUp: lift,
        browOuterUpLeft: lift, browOuterUpRight: lift }, {sway,bend,recoil});
      checkCrest(JSON.stringify({sway,bend,recoil,lift}));
    }
  }
  for (const frame of [195,196,197,359]) {
    performJoe(joe, 'reactions', frame / 60);
    checkCrest('Reaction ' + frame);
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
  // Measure the cut itself. A smile or smirk used to close one side
  // even if both blink channels were zero.
  const sockets = ['left','right'].map(side => region(side + ' socket cut'));
  function aperture({ first, cols }) {
    let twice = 0, length = 0;
    for (let i=3*first, end=i+3*cols; i<end; i+=3) {
      twice += p[i] * p[i+4] - p[i+1] * p[i+3];
      length += Math.hypot(p[i+3]-p[i],p[i+4]-p[i+1]);
    }
    const area = Math.abs(twice)/2;
    return { area, circularity: 4 * Math.PI * area / (length*length) };
  }
  for (const weights of [{}, poses.Welcome, {Face_Smirk:.46,viseme_C:.75}]) {
    joe.apply(weights);
    for (const socket of sockets) {
      assert.ok(aperture(socket).circularity > .94, 'Resting coconut holes should be round');
    }
  }
  let winking = false, winks = 0;
  function checkWink(time) {
    const [a,b] = sockets.map(aperture);
    const balance = Math.min(a.area,b.area)/Math.max(a.area,b.area);
    if (time < BUMBA_CAPTIONS.at(-1)[1]) {
      assert.ok(balance > .6, 'One eye squeezed shut during speech at '+time);
    }
    const now = balance < .3;
    if (now && !winking) winks++;
    winking = now;
  }

  // A moving seal can turn the shading normal through a right angle
  // while the rolled edge itself travels just a few millimetres.
  const lip = region('lips');
  const lipNormals = normals.subarray(3 * lip.first, 3 * (lip.first + lip.count));
  const lastLipNormals = lipNormals.slice();
  let frames = 0;
  for (const [take, { duration }] of Object.entries(TAKES)) {
    const end = Math.round(duration * 60), sample = Math.floor(end * .381);
    let first, pose;
    const previous = p.slice();
    for (let frame = 0; frame <= end; frame++) {
      performJoe(joe, take, frame / 60);
      if (take === 'challenge') checkWink(frame/60);
      const label = take + ' frame ' + frame;
      check(label);
      if (!frame) first = p.slice();
      else for (let i = 0; i < p.length; i++) {
        if (Math.abs(p[i] - previous[i]) > .16) assert.fail(label + ' jumped at position ' + i);
      }
      if (frame) for (let i = 0; i < lipNormals.length; i += 3) {
        const dot = lastLipNormals[i] * lipNormals[i] + lastLipNormals[i+1] * lipNormals[i+1]
          + lastLipNormals[i+2] * lipNormals[i+2];
        if (dot < .5) assert.fail(label + ' lip normal turned over 60 degrees at vertex ' + i/3);
      }
      lastLipNormals.set(lipNormals);
      if (frame === sample) pose = p.slice();
      previous.set(p);
      frames++;
    }
    assert.deepEqual(p, first, take + ' did not settle back to its starting pose');
    performJoe(joe, take, sample / 60);
    assert.deepEqual(p, pose, take + ' depends on playback history');
  }
  assert.equal(winks, 1, 'Keep the single wink for the end of the line');
  const { readTake } = await server.ssrLoadModule('/src/coconutJoeLab/transfer.ts');
  const data = {
    character:'Coconut Joe', format:'take', version:1, frames:2, fps:60, label:'Turn',
    channels:{ Pose_Welcome:[0,1], jawOpen:[.4,.8], compression:[-.5,.5],
      qy:[0,1], qw:[1,0], x:[0,1] },
  };
  const imported = readTake(data);
  const midpoint = imported.apply(joe,.5/60,{mouthClose:.8});
  assert.ok(Math.abs(midpoint.jawOpen-(.6+poses.Welcome.jawOpen*.5))<1e-6);
  assert.equal(midpoint.mouthClose,.8);
  assert.equal(joe.pivot.position.x,.5);
  assert.ok(Math.abs(joe.pivot.quaternion.y-Math.SQRT1_2)<1e-6);
  imported.apply(joe,imported.duration+1);
  const end = p.slice();
  joe.apply({...poses.Welcome,jawOpen:.8+poses.Welcome.jawOpen},{compression:.5});
  for (let i=0;i<p.length;i++) assert.ok(Math.abs(end[i]-p[i])<1e-5);
  for (const bad of [{jawOpen:[.1,2]}, {nose:[1,0]}, {qx:[0,1]}, {x:[0,Infinity]}, {y:[1]}]) {
    assert.throws(()=>readTake({...data,channels:bad}));
  }
  assert.throws(()=>readTake({...data,pcm16:'AAAA'}));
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
  // Check the high, rolled edge of a round vowel under an asymmetric shrug.
  for (const side of ['Left','Right']) winding({
    ['jaw'+side]: 1, ['mouthUpperUp'+side]: 1, viseme_E: 1, viseme_G: 1, mouthPucker: 1,
    Face_Smirk: 1, Face_Scared: 1, mouthShrugUpper: 1, mouthShrugLower: 1,
  });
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
