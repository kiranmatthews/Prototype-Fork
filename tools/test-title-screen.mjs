// Focused authoring and timing checks. No browser, level load or GPU needed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false } });
const { TITLE, LOGO_LOOP_SECONDS, titleCamera, titleLighting } = await server
  .ssrLoadModule('/src/title/sequence.ts').finally(() => server.close());
const near = (a, b, tolerance = .00001) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const { keys, approachSeconds, loopSeconds } = TITLE.camera;
const { revealSeconds, texture } = TITLE.logo;

for (const aspect of [16/9, 4/3, 390/844, 844/390, 32/9]) {
  assert.equal(titleCamera(0, aspect, 0).visibility, 0);
  assert.equal(titleCamera(0, aspect).visibility, 1);
  // Check position and velocity on both sides of every knot, including
  // the periodic join. A 360-degree jump in an exported yaw would fail too.
  for (const { seconds } of [...keys, { seconds: loopSeconds }]) {
    const h = .0001, [a, b, c] = [-h, 0, h].map(t => titleCamera(seconds + t, aspect));
    for (const k of Object.keys(b)) near((b[k] - a[k]) / h, (c[k] - b[k]) / h, .001);
  }
  for (let t = 0; t <= loopSeconds; t += .1) {
    const a = titleCamera(t, aspect), b = titleCamera(t + loopSeconds, aspect);
    for (const k of Object.keys(a)) near(a[k] + (k === 'yaw' ? 360 : 0), b[k]);
    assert.ok(a.y > 5 && Math.hypot(a.x, a.z) > 65 && a.fov > 35 && a.fov < 75);
  }
}
const { blackSeconds, menuStart, faceStart, faceSeconds, glints } = TITLE.logo;
const { revealStart, fadeSeconds } = TITLE.camera;
assert.ok(blackSeconds > 0 && faceStart + faceSeconds <= revealStart && revealStart < menuStart);
near(revealStart + fadeSeconds, revealSeconds);
for (const t of [0, blackSeconds / 2, blackSeconds]) {
  const l = titleLighting(t, false);
  assert.deepEqual([l.beam, l.face, l.menu, l.shine], [0, 0, 0, -1]);
}
assert.ok(titleLighting(.8, false).beam > .99);
assert.equal(titleLighting(revealStart, false).face, 1);
assert.equal(titleLighting(menuStart, false).rise, 1);
assert.equal(titleLighting(menuStart, false).menu, 0);
assert.equal(titleLighting(revealSeconds, false).menu, 1);
assert.equal(titleLighting(revealSeconds, false).face, 1);
assert.equal(titleLighting(revealSeconds, false).beam, 0);
assert.deepEqual(titleLighting(0, true), titleLighting(55, true));
assert.deepEqual([titleLighting(0, true).face, titleLighting(0, true).shine], [1, -1]);
const { shineStart, shineSeconds, shinePeriod, returnStrength } = TITLE.logo;
const forward = titleLighting(shineStart + shineSeconds / 2, false);
const returning = titleLighting(shineStart + (shinePeriod + shineSeconds) / 2, false);
near(forward.shine, .5);
near(returning.shine, .5);
assert.equal(forward.strength, 1);
assert.ok(returnStrength > 0 && returnStrength < 1);
near(returning.strength, returnStrength);
for (const t of [0, shineStart, shineStart + shineSeconds, shineStart + shinePeriod])
  near(titleLighting(t, false).strength, 0);
for (const t of [revealSeconds, 4, 9, 17]) {
  const a = titleLighting(t, false), b = titleLighting(t + LOGO_LOOP_SECONDS, false);
  for (const k of Object.keys(a)) near(a[k], b[k]);
}

const out = await mkdtemp(join(tmpdir(), 'boneman-title-'));
const run = (name, ...args) => execFileSync(process.execPath, ['tools/' + name + '.mjs', ...args]);
try {
  // A tall replacement with empty borders and a counter checks cropping,
  // exact painted coverage, including the faintest antialiased pixels.
  const art = new PNG({ width: 80, height: 100 });
  for (let y=10; y<90; y++) for (let x=16; x<64; x++) {
    if (x > 31 && x < 48 && y > 40 && y < 60) continue;
    art.data.set([251, 129, 17, 255], 4 * (y * art.width + x));
  }
  const source = join(out, 'source.png'), packed = join(out, 'proof.png');
  art.data.set([255, 240, 116, 1], 4 * (9 * art.width + 16));
  art.data.set([255, 228, 112, 71], 4 * (10 * art.width + 16));
  await writeFile(source, PNG.sync.write(art));
  run('bake-title-logo', source, packed);
  const mark = PNG.sync.read(await readFile(packed));
  assert.deepEqual([mark.width, mark.height], [48, 81]);
  const sample = (x,y) => Array.from(mark.data.subarray(4*(y*mark.width+x), 4*(y*mark.width+x)+4));
  assert.deepEqual(sample(0,0), [255,240,116,1]);
  assert.deepEqual(sample(0,1), [255,228,112,71]);
  assert.deepEqual(sample(3,4), [251,129,17,255]);
  assert.deepEqual(sample(16,41), [251,129,17,0]);
  for (let y = 0; y < mark.height; y++) for (let x = 0; x < mark.width; x++) {
    const i = 4 * ((y + 9) * art.width + (x + 16));
    assert.equal(sample(x,y)[3], art.data[i + 3]);
  }

  run('export-title-screen', out);
  const { stillCamera } = JSON.parse(await readFile(join(out, 'sequence.json'), 'utf8'));
  const hold = titleCamera(0, 16/9);
  near(stillCamera.X, -100 * hold.z); near(stillCamera.Y, 100 * hold.x); near(stillCamera.Z, 100 * hold.y);
  assert.equal(stillCamera.WorldReveal, 1);
  assert.deepEqual(await readFile(join(out, texture)), await readFile('src/title/' + texture));
  const node = await readFile(join(out, 'BoneManTitle.hlsl'), 'utf8');
  assert.equal(glints.length, 4);
  assert.ok(node.includes('float3 titleColour(') && node.includes('ink.uGlints[3] = float2('));
  assert.doesNotMatch(node, /@shared-math|@art-settings|\b(?:vec[234]|mix|dFdx|dFdy|textureLod)\b/);
  // If installed, compile the Custom node inside a material-style pixel
  // shader with the same texture/sampler pair and dynamic inputs as Unreal.
  if (process.env.DXC) {
    const shader = join(out, 'proof.hlsl');
    await writeFile(shader, `
      Texture2D Art;
      SamplerState ArtSampler;
      float4 Heading, Actions, Transform, Light;
      float Time;
      float2 Size;
      float3 Material(Texture2D Mark, SamplerState MarkSampler, float2 ScreenUV,
        float2 ViewSize, float4 LogoBox, float4 ActionBox, float2 Pose,
        float4 Lighting, float TitleTime, float WorldReveal, float3 Background) {
        ${node}
      }
      float4 main(float2 uv : TEXCOORD0, float3 colour : COLOR0) : SV_Target {
        return float4(Material(Art, ArtSampler, uv, Size, Heading, Actions,
          Transform.xy, Light, Time, Transform.z, colour), 1.);
      }`);
    execFileSync(process.env.DXC, ['-WX', '-T', 'ps_6_0', '-E', 'main', shader, '-Fo', join(out, 'proof.dxil')]);
    console.log('PASS exported title material compiled with DXC.');
  }
  async function readTable(file) {
    const text = await readFile(join(out, file + '.csv'), 'utf8');
    const rows = Object.fromEntries(text.trim().split('\n').map(line => {
      const [name, ...values] = line.split(',');
      return [name, values.map(Number)];
    }));
    assert.ok(Object.values(rows).every(r => r.length === rows.Name.length && r.every(Number.isFinite)));
    assert.ok(rows.Name.every((t,i) => !i || t > rows.Name[i-1]));
    return rows;
  }
  for (const [track, start, period] of [['Camera', approachSeconds, loopSeconds], ['Logo', revealSeconds, LOGO_LOOP_SECONDS]]) {
    const entry = await readTable(track + 'Entry'), loop = await readTable(track + 'Loop');
    near(entry.Name.at(-1), start);
    near(loop.Name.at(-1), period);
    for (const k of Object.keys(entry).filter(k => k !== 'Name')) {
      near(entry[k].at(-1), loop[k][0]);
      near(loop[k][0] - (track === 'Camera' && k === 'Yaw' ? 360 : 0), loop[k].at(-1));
    }
    if (track === 'Camera') {
      assert.equal(entry.WorldReveal[0], 0);
      assert.equal(loop.WorldReveal[0], 1);
      const c = titleCamera(start, 16/9);
      near(loop.X[0], -100 * c.z); near(loop.Y[0], 100 * c.x); near(loop.Z[0], 100 * c.y);
      near(loop.Yaw[0], -c.yaw); near(loop.Pitch[0], -c.pitch);
      near(Math.tan(loop.HorizontalFOV[0] * Math.PI/360), (16/9) * Math.tan(c.fov * Math.PI/360));
    } else {
      assert.deepEqual([entry.Face[0], entry.Beam[0], entry.MenuOpacity[0]], [0, 0, 0]);
      assert.ok(entry.Name.includes(blackSeconds));
      for (const [i, time] of entry.Name.entries()) {
        if (time <= blackSeconds) assert.deepEqual([entry.Face[i],entry.Beam[i],entry.SweepStrength[i]], [0,0,0]);
        if (time <= menuStart) assert.equal(entry.MenuOpacity[i], 0);
      }
      assert.deepEqual([loop.Face[0], loop.Beam[0], loop.MenuOpacity[0], loop.Rise[0]], [1, 0, 1, 1]);
    }
  }
} finally { await rm(out, { recursive: true, force: true }); }
console.log('PASS title flight, lighting, reduced motion, replacement texture and Unreal curve exports.');
