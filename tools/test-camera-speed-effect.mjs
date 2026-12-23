import assert from 'node:assert/strict';
import * as THREE from 'three';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const near = (actual, expected, message, tolerance = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message}: expected ${expected}, got ${actual}`,
  );
};

const server = await createServer({
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true },
});

try {
  const {
    cameraSkateSpeed,
    speedSkateFovTarget,
    stepSpeedSkateFov,
  } = await server.ssrLoadModule('/src/cameraSpeedEffect.ts');
  const { TUNING, TUNING_RANGES, TUNING_SECTIONS, TUNING_VERSION } =
    await server.ssrLoadModule('/src/tuning.ts');

  const state = (patch = {}) => ({
    state: 'ride',
    speed: 30,
    grindSpeed: 0,
    boardRolling: false,
    airFromSkate: false,
    wallriding: false,
    bailing: false,
    ...patch,
  });
  near(cameraSkateSpeed(state()), 0,
    'fast on-foot movement widened the skate lens');
  near(cameraSkateSpeed(state({ boardRolling: true })), 30,
    'grounded skating lost camera speed');
  near(cameraSkateSpeed(state({
    state: 'air',
    speed: -21,
    airFromSkate: true,
  })), 21, 'board air lost absolute camera speed');
  near(cameraSkateSpeed(state({
    state: 'grind',
    speed: 3,
    grindSpeed: 48,
  })), 48, 'grind camera did not use rail velocity');
  near(cameraSkateSpeed(state({
    state: 'air',
    speed: 17,
    wallriding: true,
  })), 17, 'wallride lost camera speed');
  for (const blocked of [
    { state: 'rope', boardRolling: true },
    { state: 'hang', boardRolling: true },
    { state: 'dead', boardRolling: true },
    { state: 'gameover', boardRolling: true },
    { boardRolling: true, bailing: true },
  ]) near(cameraSkateSpeed(state(blocked)), 0,
    `${blocked.state ?? 'bail'} retained the skate lens`);

  near(speedSkateFovTarget(30, false, 12, 23, 6), 0,
    'non-skating speed produced FOV boost');
  near(speedSkateFovTarget(9, true, 12, 23, 6), 0,
    'sub-cruise skating produced FOV boost');
  near(speedSkateFovTarget(12, true, 12, 23, 6), 0,
    'cruise speed did not remain at authored FOV');
  near(speedSkateFovTarget(17.5, true, 12, 23, 6), 3,
    'mid-speed smoothstep did not reach half boost');
  near(speedSkateFovTarget(23, true, 12, 23, 6), 6,
    'max speed did not reach full FOV boost');
  near(speedSkateFovTarget(48, true, 12, 23, 6), 6,
    'overspeed did not hold full FOV boost');
  near(speedSkateFovTarget(-23, true, 12, 23, 6), 6,
    'reverse skating did not use absolute speed');
  near(speedSkateFovTarget(12, true, 12, 10, 6), 0,
    'collapsed speed band boosted at its boundary');
  near(speedSkateFovTarget(12.01, true, 12, 10, 6), 6,
    'collapsed speed band did not step above its boundary');

  near(stepSpeedSkateFov(0, 6, 1 / 60, true), 6,
    'render snap did not settle the lens immediately');
  const once = stepSpeedSkateFov(0, 6, 1 / 30);
  const twice = stepSpeedSkateFov(
    stepSpeedSkateFov(0, 6, 1 / 60),
    6,
    1 / 60,
  );
  near(once, twice, 'FOV attack changed with frame subdivision');
  const attackDelta = stepSpeedSkateFov(0, 6, 0.1);
  const releaseDelta = 6 - stepSpeedSkateFov(6, 0, 0.1);
  assert.ok(attackDelta > releaseDelta,
    'FOV release was not gentler than its attack');

  assert.ok(TUNING_VERSION >= 17);
  assert.equal(TUNING.camSpeedFovBoost, 6);
  assert.deepEqual(TUNING_RANGES.camSpeedFovBoost, {
    min: 0,
    max: 25,
    step: 0.5,
  });
  assert.ok(TUNING_SECTIONS.find((section) => section.title === 'CAMERA')
    ?.keys.includes('camSpeedFovBoost'));

  const playerSource = await readFile(new URL('../src/player.ts', import.meta.url), 'utf8');
  const mainSource = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
  for (const declaration of ['authoredFov']) {
    const expression = mainSource.match(new RegExp(`const ${declaration} = ([^;]+);`))?.[1];
    assert.ok(expression, `missing ${declaration} camera path`);
    const resolve = new Function('TUNING', 'level', 'current', 'THREE', 'cameraValues', 'sideF', 'p2Side', `return ${expression}`);
    for (const lens of [35, 49, 75]) for (const id of ['beachfront', 'shared-beach-copy', 'flats']) {
      near(resolve({ camFov: lens }, { jungleAtmosphere: false }, { id }, THREE, {camFov:lens}, 0, 0), lens,
        `${declaration}: Beachfront or its copy retained a level-only lens adjustment`);
      near(resolve({ camFov: lens }, { jungleAtmosphere: true }, { id }, THREE, {camFov:lens}, 0, 0), lens,
        `${declaration}: Jungle retained the enhancement lens offset`);
    }
  }
  assert.doesNotMatch(mainSource, /if \(level\.jungleAtmosphere\) \{ framing\./,
    'Jungle retained the enhancement position/pitch offsets');
  const shadowSetup = ts.transpileModule(
    mainSource.slice(mainSource.indexOf('const sun ='), mainSource.indexOf('// Cool fill')),
    { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  const { DESERT_SHADOW_HALF, DESERT_SUN_DIRECTION, isDesertCanyonLevel, snapDesertShadowFocus } =
    await server.ssrLoadModule('/src/desertLighting.ts');
  for (const mode of ['default', 'jungle', 'coast', 'map', 'desert', 'desert-bonus']) {
    const scene = new THREE.Scene();
    const desert = mode.startsWith('desert');
    const current = { id: mode === 'desert' ? 'bryce-canyon' : mode === 'desert-bonus' ? 'bonus-bryce-canyon' : 'flats' };
    const level = { jungleAtmosphere: mode === 'jungle',
      ...(desert ? { atmosphere: { sunDirection: DESERT_SUN_DIRECTION } } : {}) };
    const { sun, updateSunShadow } = new Function('THREE', 'scene', 'document', 'level', 'activeSky',
      'current', 'isDesertCanyonLevel', 'DESERT_SHADOW_HALF', 'snapDesertShadowFocus',
      'const competition = null, TOUCH_PRESENTATION = false;\n' + shadowSetup + '; return { sun, updateSunShadow };')(
        THREE, scene, { body: { classList: { contains: () => mode === 'map' } } },
        level, mode === 'coast' ? 'coast' : 'day', current,
        isDesertCanyonLevel, DESERT_SHADOW_HALF, snapDesertShadowFocus);
    assert.equal(sun.shadow.mapSize.x, 4096);
    for (const focus of [new THREE.Vector3(), new THREE.Vector3(150, 65, -300)]) {
      updateSunShadow(focus.x, focus.y, focus.z);
      assert.equal(sun.shadow.camera.right, desert ? DESERT_SHADOW_HALF : mode === 'map' ? 116 : 96);
      assert.equal(sun.shadow.camera.far, desert ? 2600 : 600);
      near(sun.shadow.bias, desert ? -.000045 : -.0002, `${mode}: shadow bias`);
      scene.updateMatrixWorld(true);
      sun.shadow.updateMatrices(sun);
      for (const [x, y, z] of [[0,0,0], [70,0,0], [-70,0,0], [0,0,70], [0,0,-70], [0,70,0]]) {
        const clip = focus.clone().add(new THREE.Vector3(x,y,z))
          .applyMatrix4(sun.shadow.camera.matrixWorldInverse)
          .applyMatrix4(sun.shadow.camera.projectionMatrix);
        assert.ok(Math.max(Math.abs(clip.x), Math.abs(clip.y), Math.abs(clip.z)) < 1,
          `${mode}: distant caster clipped at ${x},${y},${z}`);
      }
    }
    if (desert) {
      current.id = 'beachfront';
      delete level.atmosphere;
      updateSunShadow(0, 0, 0);
      assert.equal(sun.shadow.camera.right, 96, 'desert shadow coverage leaked into another course');
      assert.equal(sun.shadow.camera.far, 600, 'desert shadow depth leaked into another course');
      near(sun.shadow.bias, -.0002, 'desert shadow bias leaked into another course');
    }
  }
  // A Shopify park keeps its archive's shadows: a box a third the width, in a map half the size, that moves a whole
  // texel at a time. All three go back when the level does.
  {
    const scene = new THREE.Scene();
    const level = { shopifyPark: 'beach', get shopifyLook() { return !!this.shopifyPark; }, atmosphere: { sunDirection: [-0.4005, 0.4067, 0.8211] } };
    const { sun, updateSunShadow } = new Function('THREE', 'scene', 'document', 'level', 'activeSky',
      'current', 'isDesertCanyonLevel', 'DESERT_SHADOW_HALF', 'snapDesertShadowFocus',
      'const competition = null, TOUCH_PRESENTATION = false;\n' + shadowSetup + '; return { sun, updateSunShadow };')(
        THREE, scene, { body: { classList: { contains: () => false } } }, level, 'day', { id: 'shopify-beach' },
        isDesertCanyonLevel, DESERT_SHADOW_HALF, snapDesertShadowFocus);
    const direction = new THREE.Vector3(...level.atmosphere.sunDirection).normalize();
    const right = new THREE.Vector3().crossVectors(THREE.Object3D.DEFAULT_UP, direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right).normalize();
    for (const focus of [new THREE.Vector3(-132.47, 50.08, 4.37), new THREE.Vector3(17.313, 3.2, -61.77)]) {
      updateSunShadow(focus.x, focus.y, focus.z);
      assert.equal(sun.shadow.camera.right, 32, 'a Shopify park lost its shadow box');
      assert.equal(sun.shadow.mapSize.x, 2048, 'a Shopify park lost its shadow map size');
      assert.equal(sun.shadow.map, null, 'the shadow map was not handed back to be made again at its new size');
      const texel = 64 / 2048;
      for (const axis of [right, up]) {
        const texels = sun.target.position.dot(axis) / texel;
        near(texels, Math.round(texels), 'a Shopify park\'s shadow box left its texel lattice');
      }
      assert.ok(sun.target.position.distanceTo(focus) < texel, 'a Shopify park\'s shadow box left its rider');
      near(sun.position.clone().sub(sun.target.position).normalize().dot(direction), 1, 'a Shopify park\'s sun moved');
    }
    delete level.shopifyPark;
    delete level.atmosphere;
    updateSunShadow(0, 0, 0);
    assert.equal(sun.shadow.camera.right, 96, 'a Shopify park\'s shadow box leaked into another course');
    assert.equal(sun.shadow.mapSize.x, 4096, 'a Shopify park\'s shadow map size leaked into another course');
  }
  assert.match(playerSource, /get cameraSkateSpeed\(\): number/,
    'Player does not expose deterministic board-owned camera speed');
  assert.match(mainSource, /const cameraSkateSpeed = player\.cameraSkateSpeed/,
    'the camera is not wired to board-owned speed');
  assert.match(mainSource,
    /authoredFov \+ camSpeedFovBoost,\s*BOULDER_FOV \+ TUNING.camFov - 49,\s*boulderF/s,
  'speed FOV is not composed below the authored boulder shot');
  assert.match(mainSource, /camSpeedFovBoost = 0;\s*prevPlayerPos\.copy\(subject\);/,
    'fixed review cameras do not clear the speed lens');
  assert.match(mainSource, /frameStats\.cameraSpeedFovBoost = camSpeedFovBoost/,
    'live frame diagnostics omit the speed lens');

  console.log('PASS board-owned high-speed camera FOV curve, easing, and UI schema');
} finally {
  await server.close();
}
