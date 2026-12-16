// The sweep after a level change (src/graphicsResidency.ts): which shader
// programs and shared textures it lets go of, against Three's real materials
// and textures and a renderer that keeps programs and uploads the way Three's does.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import * as THREE from 'three';

// The module leans on these Three internals. A Three upgrade that changes one
// must fail here, not quietly stop freeing memory or free a program in use.
const three = file => readFile(new URL(`../node_modules/three/src/renderers/${file}`, import.meta.url), 'utf8');
const rendererSource = await three('WebGLRenderer.js');
for (const [text, why] of [
  ['info.programs = programCache.programs;', 'renderer.info.programs is no longer the program cache itself'],
  ['_this.renderBufferDirect( camera, scene, geometry, material, object, group );', 'objects are no longer drawn through renderer.renderBufferDirect'],
  ['let program = programs.get( programCacheKey );', 'a material no longer keeps its programs in properties.programs'],
  ['programs.set( programCacheKey, program );', 'a material no longer keeps its programs in properties.programs'],
  ['materialProperties.currentProgram = program;', 'properties.currentProgram is no longer the program a material is on'],
  ['if ( material.version === materialProperties.__version ) {', 'clearing properties.__version no longer makes the next draw pick a program'],
  ['let program = materialProperties.currentProgram;', 'setProgram no longer starts from properties.currentProgram'],
]) assert.ok(rendererSource.includes(text), why);
assert.ok((await three('webgl/WebGLPrograms.js')).includes(`function releaseProgram( program ) {

		if ( -- program.usedTimes === 0 ) {

			// Remove from unordered set
			const i = programs.indexOf( program );
			programs[ i ] = programs[ programs.length - 1 ];
			programs.pop();

			// Free WebGL resources
			program.destroy();

		}

	}`), 'WebGLPrograms.releaseProgram changed: the sweep repeats it');
const programSource = await three('webgl/WebGLProgram.js');
assert.ok(programSource.includes('this.id = programIdCount ++;'), 'program ids no longer count up');
assert.ok(/this\.destroy = function \(\) \{\s+bindingStates\.releaseStatesOfProgram\( this \);\s+gl\.deleteProgram\( program \);/.test(programSource),
  'program.destroy no longer frees the program and its vertex arrays');
const textureSource = await three('webgl/WebGLTextures.js');
assert.ok(textureSource.includes('state.bindTexture( _gl.TEXTURE_2D, textureProperties.__webglTexture, _gl.TEXTURE0 + slot );'),
  'textures are no longer bound through state.bindTexture with their handle');
assert.ok(/function onTextureDispose\( event \) \{\s+const texture = event\.target;\s+texture\.removeEventListener\( 'dispose', onTextureDispose \);\s+deallocateTexture\( texture \);/.test(textureSource),
  'a texture dispose event no longer frees only Three\'s copy');
assert.ok(textureSource.includes('textureProperties.__webglInit = true;'), 'Three no longer marks an uploaded texture');
assert.ok((await three('webgl/WebGLShadowMap.js')).includes('renderer.renderBufferDirect( shadowCamera, null, geometry, depthMaterial, object, null );'), 'shadows are no longer drawn through renderBufferDirect');

// ---- a renderer that keeps programs and uploads the way Three's does ----
function makeRenderer() {
  const properties = new WeakMap(), programs = [], log = { binds: 0, deleted: [] };
  let nextId = 0, lost = false;
  const record = object => { let entry = properties.get(object); if (!entry) properties.set(object, entry = {}); return entry; };
  const acquire = key => {
    const existing = programs.find(program => program.cacheKey === key);
    if (existing) { existing.usedTimes++; return existing; }
    const program = { id: nextId++, cacheKey: key, usedTimes: 1, destroyed: false, destroy() { this.destroyed = true; log.deleted.push(this.cacheKey); } };
    programs.push(program);
    return program;
  };
  const onTextureDispose = event => {
    const texture = event.target;
    texture.removeEventListener('dispose', onTextureDispose);
    properties.delete(texture);
  };
  const state = { bindTexture(type, handle) { log.binds++; state.bound = handle; } };
  const renderer = {
    environment: 'A',
    properties: { get: record },
    info: { programs },
    state,
    getContext: () => ({ isContextLost: () => lost }),
    lose(value) { lost = value; },
    /** getProgram: one program per material kind and environment, shared like Three's cache keys. */
    program(material, variant = '') {
      const entry = record(material);
      entry.programs ??= new Map();
      const key = `${material.type}:${material.name}${variant}|${material.userData.anyLevel ? '*' : renderer.environment}`;
      let program = entry.programs.get(key);
      if (!program) { program = acquire(key); entry.programs.set(key, program); entry.uniforms = { injected: { value: material.userData.injected ?? null } }; }
      entry.currentProgram = program;
      entry.__version = material.version;
      return program;
    },
    upload(texture) {
      const entry = record(texture);
      if (!entry.__webglInit) { entry.__webglInit = true; entry.__webglTexture = { texture: texture.name }; texture.addEventListener('dispose', onTextureDispose); }
      renderer.state.bindTexture(3553, entry.__webglTexture, 0);
    },
    renderBufferDirect(camera, scene, geometry, material, object, variant = '') {
      renderer.program(material, variant);
      for (const value of Object.values(material)) if (value?.isTexture) renderer.upload(value);
      for (const uniform of Object.values(record(material).uniforms ?? {})) if (uniform?.value?.isTexture) renderer.upload(uniform.value);
    },
    draw(material, variant) { renderer.renderBufferDirect(null, null, null, material, null, variant); },
  };
  return { renderer, programs, log, record };
}

const picture = (name, { shared = true, size = 4 } = {}) => {
  const texture = new THREE.DataTexture(new Uint8Array(size * size * 4), size, size);
  texture.name = name; texture.needsUpdate = true;
  if (shared) texture.userData.shared = true;
  return texture;
};
const mesh = (material, parent) => { const object = new THREE.Mesh(new THREE.BufferGeometry(), material); parent?.add(object); return object; };
const material = (name, options = {}) => Object.assign(new THREE.MeshStandardMaterial(options), { name });

const server = await createServer({ logLevel: 'silent', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { GraphicsResidency, canReuploadTexture } = await server.ssrLoadModule('/src/graphicsResidency.ts');
  const { isGraphicsReset } = await server.ssrLoadModule('/src/lostGraphicsResources.ts');

  // ---- what can be uploaded again ----
  assert.equal(canReuploadTexture(picture('data')), true);
  assert.equal(canReuploadTexture(new THREE.DataTexture(new Uint8Array(4), 1, 1)), false, 'a texture never marked for upload has nothing to send');
  const closed = new THREE.Texture({ width: 0, height: 0 }); closed.needsUpdate = true;
  assert.equal(canReuploadTexture(closed), false, 'a closed picture cannot be sent again');
  assert.equal(canReuploadTexture(Object.assign(new THREE.Texture(), { isRenderTargetTexture: true, version: 1 })), false);
  const compressed = new THREE.CompressedTexture([{ data: new Uint8Array(16), width: 4, height: 4 }], 4, 4); compressed.needsUpdate = true;
  assert.equal(canReuploadTexture(compressed), true);
  const emptied = new THREE.CompressedTexture([{ data: null, width: 4, height: 4 }], 4, 4); emptied.needsUpdate = true;
  assert.equal(canReuploadTexture(emptied), false, 'compressed levels whose bytes were let go cannot be sent again');

  // ---- the first level, then a change to the second ----
  const { renderer, programs, log, record } = makeRenderer();
  const nativeDraw = renderer.renderBufferDirect, nativeBind = renderer.state.bindTexture;
  const scene = new THREE.Scene();
  let now = 0;
  const residency = new GraphicsResidency(renderer, { roots: () => [scene], frames: 3, settleMs: 100, now: () => now });

  // Lives across levels: in the scene in both, drawn in both, a second variant (skinned) in both.
  const rider = material('rider');
  mesh(rider, scene);
  // Lives across levels but is not drawn in the window: keeps the program it is
  // on, and its shared picture, which a retired material also used.
  const skyMap = picture('sky map');
  const backdrop = material('backdrop', { map: skyMap });
  mesh(backdrop, scene);
  // A pass outside the scene, drawn every frame.
  const pass = material('pass');
  // A HUD material whose programs do not depend on the level: both variants
  // were compiled before the change and both are drawn after it.
  const hud = material('hud'); hud.userData.anyLevel = true;
  // Shared art of the first level only: gone from the scene after the change.
  const crateMap = picture('crate map'), crateMark = picture('crate mark'), crateOwn = picture('crate own', { shared: false });
  // Shared, uploaded, but its picture is gone (a closed bitmap): it cannot be sent again.
  const crateGlow = new THREE.Texture({ width: 0, height: 0 }); crateGlow.needsUpdate = true; crateGlow.userData.shared = true;
  const crate = material('crate', { map: crateMap, roughnessMap: crateOwn, emissiveMap: crateGlow });
  crate.userData.injected = crateMark; // onBeforeCompile's uniform
  crate.userData.shared = true;
  // A shared texture both levels use, through different materials.
  const fruitMap = picture('fruit map');
  const fruitOld = material('fruit old', { map: fruitMap }), fruitNew = material('fruit new', { map: fruitMap });
  // Shared art the second level only uploads in its warm-up (a spawn pool outside the scene).
  const poolMap = picture('pool map'), poolOld = material('pool', { map: poolMap });
  // Shares its program and picture with the backdrop.
  const twin = material('backdrop', { map: skyMap });
  const firstLevel = new THREE.Group(); scene.add(firstLevel);
  for (const value of [crate, fruitOld, poolOld, twin]) mesh(value, firstLevel);
  for (const value of [rider, backdrop, pass, crate, fruitOld, poolOld, twin]) renderer.draw(value);
  renderer.draw(rider, '+skinned');
  renderer.draw(hud, '+alt'); renderer.draw(hud);
  const crateProgram = record(crate).currentProgram, backdropProgram = record(backdrop).currentProgram;
  assert.equal(record(twin).currentProgram, backdropProgram, 'the same kind and environment share one program, as in Three');
  assert.equal(backdropProgram.usedTimes, 2);
  const listened = [];
  crateMap.addEventListener('dispose', event => listened.push(isGraphicsReset(event)));

  residency.levelChanged();
  assert.notEqual(renderer.renderBufferDirect, nativeDraw, 'draws are watched until the sweep');
  assert.notEqual(renderer.state.bindTexture, nativeBind, 'binds are watched until the sweep');
  // The previous level is disposed: its own material goes, its shared art stays.
  firstLevel.removeFromParent();
  const secondLevel = new THREE.Group(); scene.add(secondLevel);
  mesh(fruitNew, secondLevel);
  renderer.environment = 'B';
  // Loading: a warm-up upload of the pool's art and a compile the level asked
  // for ahead of use, both without the pool being in the scene.
  renderer.upload(poolMap);
  const precompiled = material('precompiled'); renderer.program(precompiled);
  renderer.program(rider, '+warm'); // compiled ahead of use, not drawn yet
  const frame = () => { renderer.draw(rider); renderer.draw(rider, '+skinned'); renderer.draw(pass); renderer.draw(fruitNew); renderer.draw(hud); renderer.draw(hud, '+alt'); };
  for (let i = 0; i < 10; i++) { frame(); now += 50; residency.frameDrawn(true); }
  assert.equal(residency.diagnostics().pending, true, 'loading frames do not count');
  frame(); residency.frameDrawn(false);
  frame(); now += 150; residency.frameDrawn(false);
  frame(); residency.frameDrawn(true); // loading again: the count starts over
  frame(); residency.frameDrawn(false);
  frame(); now += 60; residency.frameDrawn(false);
  frame(); now += 30; residency.frameDrawn(false);
  assert.equal(residency.diagnostics().pending, true, 'three frames but not yet the settle time');
  renderer.lose(true);
  frame(); now += 30; residency.frameDrawn(false);
  assert.equal(residency.diagnostics().pending, true, 'no sweep while the context is lost');
  renderer.lose(false);
  frame(); residency.frameDrawn(false);
  const diagnostics = residency.diagnostics();
  assert.equal(diagnostics.pending, false, 'the sweep ran');
  assert.equal(renderer.renderBufferDirect, nativeDraw, 'draws are no longer watched');
  assert.equal(renderer.state.bindTexture, nativeBind, 'binds are no longer watched');

  // Programs.
  const keys = value => [...record(value).programs.keys()];
  assert.deepEqual(keys(rider), ['MeshStandardMaterial:rider+warm|B', 'MeshStandardMaterial:rider|B', 'MeshStandardMaterial:rider+skinned|B'],
    'the rider keeps the variants it draws here and the one compiled for here, and only those');
  assert.deepEqual(keys(hud), ['MeshStandardMaterial:hud+alt|*', 'MeshStandardMaterial:hud|*'], 'programs compiled before the change but drawn since stay');
  assert.deepEqual(keys(pass), ['MeshStandardMaterial:pass|B'], 'a pass keeps the program it draws');
  assert.deepEqual(keys(backdrop), ['MeshStandardMaterial:backdrop|A'], 'a material still in the scene keeps the program it is on');
  assert.deepEqual(keys(precompiled), ['MeshStandardMaterial:precompiled|B'], 'a program made after the change stays');
  assert.deepEqual(keys(crate), [], 'shared art the level left behind gives up its programs');
  assert.equal(record(crate).currentProgram, undefined);
  assert.equal(record(crate).__version, undefined, 'its next draw picks a program again');
  assert.equal(crateProgram.destroyed, true);
  assert.deepEqual(keys(twin), [], 'the retired twin gives up its share');
  assert.equal(backdropProgram.destroyed, false, 'a program another material is on stays');
  assert.equal(backdropProgram.usedTimes, 1);
  assert.ok(programs.includes(backdropProgram));
  for (const program of programs) assert.equal(program.destroyed, false, `${program.cacheKey} was deleted but is still listed`);
  assert.deepEqual(new Set(programs.map(program => program.cacheKey)), new Set([
    'MeshStandardMaterial:rider|B', 'MeshStandardMaterial:rider+skinned|B', 'MeshStandardMaterial:rider+warm|B', 'MeshStandardMaterial:pass|B',
    'MeshStandardMaterial:backdrop|A', 'MeshStandardMaterial:fruit new|B', 'MeshStandardMaterial:precompiled|B',
    'MeshStandardMaterial:hud|*', 'MeshStandardMaterial:hud+alt|*',
  ]));
  assert.deepEqual(new Set(log.deleted), new Set([
    'MeshStandardMaterial:rider|A', 'MeshStandardMaterial:rider+skinned|A', 'MeshStandardMaterial:pass|A',
    'MeshStandardMaterial:crate|A', 'MeshStandardMaterial:fruit old|A', 'MeshStandardMaterial:pool|A',
  ]));

  // Textures.
  assert.equal(record(crateMap).__webglInit, undefined, 'the crate picture left the chip');
  assert.equal(record(crateMark).__webglInit, undefined, 'and so did the one its shader was handed');
  assert.deepEqual(listened, [true], 'through a graphics-reset dispose, which the game ignores');
  assert.equal(record(crateOwn).__webglInit, true, 'a texture that is not shared is the level\'s to dispose');
  assert.equal(record(crateGlow).__webglInit, true, 'a texture that cannot be uploaded again keeps its chip copy');
  assert.equal(record(fruitMap).__webglInit, true, 'a shared texture the new level uses stays');
  assert.equal(record(skyMap).__webglInit, true, 'a shared texture of a material still in the scene stays, drawn or not');
  assert.equal(record(poolMap).__webglInit, true, 'a shared texture uploaded since the change stays');
  assert.equal(crateMap.image.data.byteLength, 64, 'the texture keeps its picture');
  assert.deepEqual({ ...diagnostics, last: null }, {
    pending: false, sweeps: 1, programsReleased: 7, programsDeleted: 6, texturesReleased: 2,
    texturesReleasedBytes: 2 * 64, last: null, disabled: null,
  });
  assert.equal(diagnostics.last.retiredMaterials, 4);

  // Coming back draws them again: a new program, and the picture uploads again.
  renderer.environment = 'A';
  residency.levelChanged();
  secondLevel.removeFromParent();
  const thirdLevel = new THREE.Group(); scene.add(thirdLevel); mesh(crate, thirdLevel);
  renderer.draw(crate);
  assert.notEqual(record(crate).currentProgram, crateProgram);
  assert.equal(record(crate).currentProgram.destroyed, false);
  assert.equal(record(crateMap).__webglInit, true, 'the picture is back on the chip');

  // A second change before the sweep: what the middle level drew is retired too.
  const middle = material('middle', { map: picture('middle map') }); const middleLevel = new THREE.Group(); mesh(middle, middleLevel);
  scene.add(middleLevel); renderer.draw(middle);
  residency.levelChanged();
  middleLevel.removeFromParent();
  // A restored context brings Three a new state object: binds are watched there.
  const restoredBind = renderer.state.bindTexture;
  renderer.state = { bindTexture() {} };
  const freshBind = renderer.state.bindTexture;
  residency.frameDrawn(true);
  assert.notEqual(renderer.state.bindTexture, freshBind, 'the new state is watched');
  assert.notEqual(restoredBind, nativeBind);
  for (let i = 0; i < 4; i++) { now += 100; renderer.draw(crate); residency.frameDrawn(false); }
  assert.equal(residency.diagnostics().pending, false);
  assert.equal(renderer.state.bindTexture, freshBind, 'and released after the sweep');
  assert.deepEqual(keys(middle), [], 'the middle level is retired with the first');
  assert.deepEqual(keys(fruitNew), [], 'and so is the level left before the sweep could run');
  assert.deepEqual(keys(crate), ['MeshStandardMaterial:crate|A'], 'the crate is in use again');

  // Deletions on the chip are spread over the frames after the sweep; until
  // the last one the sweep still counts as pending.
  {
    const { renderer: slow, programs: list, log: slowLog } = makeRenderer();
    const world = new THREE.Scene(), lasting = material('lasting');
    mesh(lasting, world);
    let clock = 0;
    const spread = new GraphicsResidency(slow, { roots: () => [world], frames: 1, settleMs: 0, deletesPerFrame: 2, now: () => clock });
    for (const environment of ['A', 'B', 'C', 'D', 'E']) { slow.environment = environment; slow.draw(lasting); }
    spread.levelChanged();
    slow.environment = 'F'; slow.draw(lasting);
    spread.frameDrawn(false);
    assert.equal(spread.diagnostics().last.programsDeleted, 5);
    assert.equal(slowLog.deleted.length, 2, 'the sweep\'s frame deletes two');
    assert.equal(list.length, 1, 'all five are out of Three\'s cache at once');
    assert.equal(spread.diagnostics().pending, true);
    spread.frameDrawn(false);
    assert.equal(slowLog.deleted.length, 4);
    spread.frameDrawn(false);
    assert.equal(slowLog.deleted.length, 5);
    assert.equal(spread.diagnostics().pending, false);
  }

  // A sweep with more to check than a frame has time for carries on over the
  // next frames. What is drawn or bound before it ends is still spared.
  {
    const { renderer: busy, record: busyRecord, log: busyLog } = makeRenderer();
    const nativeDraw = busy.renderBufferDirect, keysOf = value => [...busyRecord(value).programs.keys()];
    const world = new THREE.Scene(), lasting = material('lasting');
    mesh(lasting, world);
    const oldLevel = new THREE.Group(); world.add(oldLevel);
    const common = picture('common'), back = picture('back'), warm = picture('warm'), late = picture('late');
    const gone = picture('gone'), sky = picture('sky');
    const maps = { 0: back, 5: gone, 10: sky, 46: back, 60: warm, 149: late };
    const old = Array.from({ length: 150 }, (_, i) => material(`old ${i}`, { map: maps[i] ?? common }));
    for (const value of old) { mesh(value, oldLevel); busy.draw(value); }
    busy.draw(lasting);
    world.background = sky; // in use by the scene itself, drawn this frame or not
    // A program Three's cache does not list: not the sweep's to release.
    const foreign = { id: 0, usedTimes: 1, destroyed: false, destroy() { this.destroyed = true; } };
    busyRecord(old[7]).programs.set('elsewhere', foreign);
    // No time to spare: one step of 48 materials a frame.
    const spread = new GraphicsResidency(busy, { roots: () => [world], frames: 1, settleMs: 0, frameBudgetMs: 0, now: () => 0 });
    spread.levelChanged();
    oldLevel.removeFromParent();
    busy.environment = 'B';
    busy.draw(lasting);
    spread.frameDrawn(false); // the lasting material, old 0 to 45
    assert.equal(spread.diagnostics().pending, true, 'a frame does its share');
    assert.equal(spread.diagnostics().last, null);
    assert.deepEqual(keysOf(old[0]), [], 'old 0 had its turn in the first frame');
    assert.equal(keysOf(old[60]).length, 1, 'old 60 waits for its turn');
    busy.draw(old[0]); // drawn again after its turn: compiles again and binds its picture
    busy.draw(old[46]); // the one the frame stopped at, drawn before the next
    busy.draw(old[149]); // drawn again before its turn
    gone.dispose(); // let go of for good by its owner
    spread.frameDrawn(false); // old 46 to 93
    busy.upload(warm); // bound after old 60's turn, by nothing in the scene
    spread.frameDrawn(false); // old 94 to 141
    assert.notEqual(busy.renderBufferDirect, nativeDraw, 'draws are watched until it ends');
    spread.frameDrawn(false); // old 142 to 149, the materials in use, the textures
    const last = spread.diagnostics().last;
    assert.deepEqual({ ...last, ms: 0 }, {
      programsReleased: 151, programsDeleted: 151, texturesReleased: 1, texturesReleasedBytes: 64,
      retiredMaterials: 148, activeMaterials: 4, ms: 0, frames: 4,
    }, 'old 46 and old 149 count as in use; they and the lasting material give up their first programs');
    assert.equal(busy.renderBufferDirect, nativeDraw, 'and no longer watched after');
    assert.deepEqual(keysOf(old[0]), ['MeshStandardMaterial:old 0|B']);
    assert.deepEqual(keysOf(old[149]), ['MeshStandardMaterial:old 149|B'], 'drawn before its turn: keeps what it drew');
    assert.deepEqual(keysOf(lasting), ['MeshStandardMaterial:lasting|B']);
    assert.deepEqual(keysOf(old[7]), ['elsewhere'], 'a program the cache does not list stays');
    assert.equal(foreign.destroyed, false);
    assert.equal(busyRecord(sky).__webglInit, true, 'the scene\'s background stays');
    assert.equal(busyRecord(common).__webglInit, undefined, 'the shared picture nothing used again is dropped');
    assert.equal(busyRecord(back).__webglInit, true, 'a picture drawn again after its material\'s turn stays');
    assert.equal(busyRecord(warm).__webglInit, true, 'a picture bound again after its material\'s turn stays');
    assert.equal(busyRecord(late).__webglInit, true, 'the picture of a material drawn before its turn stays');
    for (let i = 0; i < 40 && spread.diagnostics().pending; i++) spread.frameDrawn(false);
    assert.equal(spread.diagnostics().pending, false);
    assert.equal(busyLog.deleted.length, 151, 'every first-level program');

    // A transition before it ends finishes it at once, behind the loading
    // screen. So does the next level change.
    const many = name => {
      const level = new THREE.Group(); world.add(level);
      for (let i = 0; i < 100; i++) { const value = material(`${name} ${i}`); mesh(value, level); busy.draw(value); }
      return level;
    };
    const second = many('second');
    spread.levelChanged();
    second.removeFromParent();
    spread.frameDrawn(false);
    assert.equal(spread.diagnostics().sweeps, 1, 'the second sweep is under way');
    spread.frameDrawn(true);
    assert.equal(spread.diagnostics().sweeps, 2, 'a loading frame finishes it');
    assert.equal(spread.diagnostics().last.retiredMaterials, 100);
    assert.equal(spread.diagnostics().last.frames, 2);
    const third = many('third');
    spread.levelChanged();
    third.removeFromParent();
    spread.frameDrawn(false);
    many('fourth');
    spread.levelChanged();
    assert.equal(spread.diagnostics().sweeps, 3, 'a level change finishes the sweep under way first');
    assert.equal(spread.diagnostics().last.retiredMaterials, 100);
    assert.equal(spread.diagnostics().pending, true, 'and then waits for its own');
  }

  // A graphics reset while a sweep is spread out: Three starts over with new
  // caches, so the sweep stops and the lost context's programs are not deleted.
  {
    const { renderer: restored, log: restoredLog } = makeRenderer();
    const world = new THREE.Scene(), level = new THREE.Group(); world.add(level);
    for (let i = 0; i < 100; i++) { const value = material(`gone ${i}`); mesh(value, level); restored.draw(value); }
    const sweeper = new GraphicsResidency(restored, { roots: () => [world], frames: 1, settleMs: 0, frameBudgetMs: 0, deletesPerFrame: 1, now: () => 0 });
    sweeper.levelChanged();
    level.removeFromParent();
    sweeper.frameDrawn(false);
    assert.equal(restoredLog.deleted.length, 1, '47 released, one deleted');
    restored.lose(true);
    sweeper.frameDrawn(false);
    assert.equal(restoredLog.deleted.length, 1, 'nothing while the context is lost');
    const fresh = new WeakMap();
    restored.properties = { get: object => { let entry = fresh.get(object); if (!entry) fresh.set(object, entry = {}); return entry; } };
    restored.info = { programs: [] };
    restored.state = { bindTexture() {} };
    restored.lose(false);
    sweeper.frameDrawn(false);
    for (let i = 0; i < 5; i++) sweeper.frameDrawn(false);
    assert.equal(restoredLog.deleted.length, 1, 'the lost context\'s programs are not deleted');
    assert.deepEqual({ ...sweeper.diagnostics(), last: null }, {
      pending: false, sweeps: 0, programsReleased: 0, programsDeleted: 0, texturesReleased: 0,
      texturesReleasedBytes: 0, last: null, disabled: null,
    }, 'the sweep stopped');
  }

  // A failure inside the sweep turns it off instead of breaking the frame.
  {
    const { renderer: broken } = makeRenderer();
    const nativeDraw = broken.renderBufferDirect;
    const world = new THREE.Scene(), level = new THREE.Group(); world.add(level);
    const trap = material('trap'); mesh(trap, level); broken.draw(trap);
    const sweeper = new GraphicsResidency(broken, { roots: () => [world], frames: 1, settleMs: 0, now: () => 0 });
    sweeper.levelChanged();
    level.removeFromParent();
    Object.defineProperty(trap, 'trap', { enumerable: true, get() { throw new Error('trap sprung'); } });
    const warn = console.warn, warned = [];
    console.warn = (...args) => warned.push(args);
    try { sweeper.frameDrawn(false); } finally { console.warn = warn; }
    assert.match(sweeper.diagnostics().disabled, /^sweep failed: trap sprung$/);
    assert.equal(warned.length, 1, 'said once');
    assert.equal(sweeper.diagnostics().pending, false);
    assert.equal(broken.renderBufferDirect, nativeDraw, 'draws are no longer watched');
    sweeper.levelChanged();
    assert.equal(sweeper.diagnostics().pending, false, 'and stays off');
  }
  // A failure while a level change finishes the sweep under way: off as well.
  {
    const { renderer: broken } = makeRenderer();
    const nativeDraw = broken.renderBufferDirect;
    const world = new THREE.Scene(), level = new THREE.Group(); world.add(level);
    const values = Array.from({ length: 60 }, (_, i) => material(`late trap ${i}`));
    for (const value of values) { mesh(value, level); broken.draw(value); }
    const sweeper = new GraphicsResidency(broken, { roots: () => [world], frames: 1, settleMs: 0, frameBudgetMs: 0, now: () => 0 });
    sweeper.levelChanged();
    level.removeFromParent();
    sweeper.frameDrawn(false); // under way, not done
    Object.defineProperty(values[59], 'trap', { enumerable: true, get() { throw new Error('trap sprung later'); } });
    const warn = console.warn, warned = [];
    console.warn = (...args) => warned.push(args);
    try { sweeper.levelChanged(); } finally { console.warn = warn; }
    assert.match(sweeper.diagnostics().disabled, /trap sprung later/);
    assert.equal(warned.length, 1);
    assert.equal(broken.renderBufferDirect, nativeDraw, 'the change does not watch draws');
    for (let i = 0; i < 20; i++) sweeper.frameDrawn(false); // the released programs are deleted
    assert.equal(sweeper.diagnostics().pending, false);
    assert.equal(sweeper.diagnostics().sweeps, 0, 'nor start another sweep');
  }

  // A renderer whose program list is not Three's: nothing is freed.
  const odd = new GraphicsResidency({ ...makeRenderer().renderer, info: { programs: null } }, { roots: () => [], frames: 0, settleMs: 0 });
  odd.levelChanged();
  assert.equal(odd.sweep(), null);
  assert.match(odd.diagnostics().disabled, /program cache/);
  odd.levelChanged();
  assert.equal(odd.diagnostics().pending, false, 'a disabled sweep stops watching for changes');
} finally {
  await server.close();
}
console.log('graphics residency: stale programs and unused shared textures are released, in-use ones kept');
