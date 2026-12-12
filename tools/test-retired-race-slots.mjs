import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createServer } from 'vite';

// Use the same in-memory storage and canvas shim as the map locomotion test.
const harness = await readFile(new URL('./test-crouch-jump-slam.mjs', import.meta.url), 'utf8');
const dom = harness.slice(harness.indexOf('function installHeadlessDom()'), harness.indexOf('\nconst held'));
new Function('noop', dom + '\ninstallHeadlessDom();')(() => {});
window.location = new URL('http://headless.invalid/');

const server = await createServer({ appType:'custom', logLevel:'silent', server:{ middlewareMode:true, hmr:false, ws:false } });
try {
  const c = await server.ssrLoadModule('/src/campaign.ts');
  const { CAMPAIGN_LEVELS: levels, CAMPAIGN_MAP_ROUTES: routes, CampaignStore, campaignLevelByKey: byKey } = c;
  // The physical row, serialized editor index and world position are independent.
  const slots = [
    ['slipstream',    'island-3',      5,  3, [ -7,   3, -215], 'hollowwake-descent', 'waterpark-cup'],
    ['country-club',  'island-4',      2, 32, [140, 2.3,   65], 'carlisle-coast',     'rooftop-relay'],
    ['quagmire-race', 'island-5',      6, 39, [ 42,   3,  237], 'nightworks',         'quagmire-boss'],
    ['secret-6',      'hidden-shores', 6, 46, [ 24, 129,  -33], 'secret-5',           'secret-7'],
  ];
  assert.deepEqual(levels.filter(d => d.inactive).map(d => d.progressKey), slots.map(([key]) => key));
  assert.deepEqual(routes.flatMap(route => route.segments), c.CAMPAIGN_MAP_EDGES);
  assert.equal(routes.length, levels.length - slots.length - 1);

  const inspection = new CampaignStore();
  inspection.startEphemeral({unlockAll:true});
  const { createCampaignWorldMap } = await server.ssrLoadModule('/src/worldMap.ts');
  const { runtime: map } = createCampaignWorldMap(new THREE.Group());
  const { WorldMapController } = await server.ssrLoadModule('/src/worldMapController.ts');
  const world = {
    campaignMapHas:key => map.has(key),
    campaignMapPose:key => map.pose(key),
    campaignMapTravel:(...args) => map.route(...args),
    setCampaignMapProgress:(...args) => map.sync(...args),
  };
  const player = {
    group:new THREE.Group(), setWorldMapPresentationScale() {}, stepWorldMapPresentation() {},
    snapRenderInterpolation() {}, async preparePresentationAssets() {},
  };
  const controller = new WorldMapController(inspection, player, {
    onSelection(key) { assert.ok(!byKey(key).inactive); },
    onEnterLevel() { assert.fail('unexpected level launch'); },
  });
  const tap = key => {
    const camera = new THREE.PerspectiveCamera(55, 16 / 9, .1, 900);
    const target = map.pose(key).position;
    camera.position.copy(target).add(new THREE.Vector3(0, 30, 35));
    camera.lookAt(target);
    return controller.touchMap(640, 360, 1280, 720, camera);
  };

  // Even an inspection override and a pre-existing clear cannot light a retired pad.
  map.sync(c.CAMPAIGN_START_LEVEL_KEY, () => ({cleared:true}), () => true);
  for (const [key, islandId, row, index, position, before, after] of slots) {
    const { levelId } = byKey(key);
    assert.equal(c.CAMPAIGN_ISLANDS.find(i => i.id === islandId).levelKeys[row - 1], key);
    assert.equal(c.campaignMapPointIndex(key), index);
    assert.deepEqual(map.pose(key).position.toArray(), position);
    const node = map.nodeByKey.get(key);
    assert.equal(node.padMaterial.color.getHex(), 0x56636a);
    assert.equal(node.beacon.material.opacity, 0);
    assert.equal(node.unlocked, false);
    assert.equal(inspection.levelStatus(key), 'Unavailable');
    assert.equal(inspection.levelUnlocked(key), false);
    assert.equal(inspection.levelRevealed(key), false);
    assert.equal(inspection.levelPlayable(levelId), false);
    assert.equal(c.isCampaignLevel(levelId), false);
    assert.equal(c.levelAllowsCrystal(levelId), false);
    assert.equal(c.levelAllowsBonus(levelId), false);
    assert.equal(c.campaignHasTimeTrial(byKey(key)), false);
    assert.equal(inspection.commitClear(levelId, {}), null);
    assert.equal(inspection.commitTimeTrial(levelId, {time:31, medal:'gold'}), null);
    assert.ok(!levels.some(d => d.unlockAfter.includes(key)));
    assert.ok(!c.CAMPAIGN_BOSSES.includes(byKey(key)));
    assert.deepEqual(byKey(after).unlockAfter, [before]);
    assert.equal(map.neighbor(before, 1, 0, () => true), after);
    assert.equal(map.neighbor(after, -1, 0, () => true), before);
    assert.equal(map.neighbor(before, 1, 0, () => false), null);
    assert.equal(map.neighbor(key, 1, 0, () => true), null);
    // The combined path must pass through the original pad, in both directions.
    let closest = Infinity;
    for (let i = 0; i <= 200; i++) {
      const forward = map.route(before, after, i / 200).position;
      const reverse = map.route(after, before, 1 - i / 200).position;
      assert.ok(forward.distanceTo(reverse) < 1e-6);
      closest = Math.min(closest, forward.distanceTo(map.pose(key).position));
    }
    assert.ok(closest < .5, key + ' trail bypass changed the island layout');

    controller.activate(world, before);
    assert.equal(tap(key), false);
    // An arrow tap and a held stick use opposite sides of the same route.
    controller.step(1 / 60, {mapDirectionX:1, mapDirectionY:0, moveX:0, moveY:0});
    assert.equal(controller.destinationKey, after);
    controller.step(4, {});
    assert.equal(inspection.active.mapFocus, after);
    controller.step(1 / 60, {mapDirectionX:0, mapDirectionY:0, moveX:-1, moveY:0});
    assert.equal(controller.destinationKey, before);
    controller.step(4, {});
    assert.equal(tap(after), true);
    controller.step(4, {});
    assert.equal(controller.selectedKey, after);
    controller.deactivate();
  }
  map.dispose();

  // Reach each island in order without any retired wins, including both former bosses.
  const store = new CampaignStore(), save = store.newGame(1);
  const rewards = {crystal:true, boxGem:true, comboGem:false};
  for (const level of levels.filter(d => d.islandId !== 'hidden-shores' && !d.inactive)) {
    assert.equal(store.levelUnlocked(level.progressKey), true, level.name);
    if (level.placeholder) continue;
    if (level.competition) store.commitCompetitionWin(level.levelId);
    else store.commitClear(level.levelId, rewards);
    if (c.campaignHasTimeTrial(level)) store.commitTimeTrial(level.levelId, {time:55, medal:'gold'});
  }
  assert.equal(c.secretIslandUnlocked(save), false, 'planned final boss gate was lost');
  save.levels['quagmire-boss'].cleared = true;
  assert.equal(c.secretIslandUnlocked(save), true);
  for (const level of levels.filter(d => d.islandId === 'hidden-shores' && !d.placeholder)) {
    assert.equal(store.levelPlayable(level.levelId), true, level.name);
    store.commitClear(level.levelId, rewards);
    store.commitTimeTrial(level.levelId, {time:55, medal:'gold'});
  }
  save.levels['bryce-canyon'].colouredGem = true;
  assert.equal(c.secretRequirementMet('secret-6', save), false);
  assert.equal(c.secretRequirementMet('secret-7', save), true);
  assert.equal(c.secretRequirementMet('secret-8', save), true);
  assert.equal(store.totals().percent, 100);

  // Late-game saves may lack a newer early course. Keep Continue on the
  // remembered island if either adjacent course is playable.
  save.levels['treehouse-trail'].cleared = false;
  for (const [key, , , , , before, after] of slots) {
    save.mapFocus = save.lastFinishedLevel = key;
    save.levels[key].cleared = true;
    store.saveActive();
    const resumed = new CampaignStore(), loaded = resumed.load(1);
    const expected = byKey(after).placeholder ? before : after;
    assert.equal(loaded.mapFocus, expected);
    assert.equal(resumed.recommendedMapLevelKey(), expected);
    assert.equal(resumed.levelPlayable(expected), true);
    assert.equal(loaded.lastFinishedLevel, undefined);
  }

  // If neither neighbour is playable, fall back to the ordinary frontier.
  // Keep old awards out of totals, unlocks and save thumbnails.
  const old = new CampaignStore(), original = old.newGame(2);
  old.commitClear('treehouse-trail', rewards);
  old.commitTimeTrial('treehouse-trail', {time:77, medal:'silver'});
  const totals = old.totals();
  for (const [key] of slots) {
    original.mapFocus = original.lastFinishedLevel = key;
    Object.assign(original.levels[key], {cleared:true, crystal:true, boxGem:true, timeRelic:true, bestTime:43});
    old.saveActive();
    const resumed = new CampaignStore(), loaded = resumed.load(2);
    assert.equal(loaded.mapFocus, 'beachside-run');
    assert.equal(resumed.recommendedMapLevelKey(), 'beachside-run');
    assert.equal(c.campaignSavePreviewLevel(loaded).progressKey, 'treehouse-trail');
    assert.equal(loaded.levels[key].bestTime, 43);
    assert.equal(resumed.runModesUnlocked(byKey(key).levelId), false);
    assert.equal(resumed.levelPlayable(key), false);
    assert.equal(resumed.levelProgress('treehouse-trail').timeMedal, 'silver');
    assert.deepEqual(resumed.totals(), totals);
  }
  // A saved editor override used to become a user-defined level when its
  // built-in disappeared. Neither a bookmark nor a debug menu can revive it.
  const registry = await server.ssrLoadModule('/src/level.ts');
  const retired = [...slots.map(([key]) => byKey(key).levelId),
    'slip', 'slipstream-2', 'astra-chimeworks', 'slipstream-continuous'];
  const data = { v:1, name:'Old save', spawn:[0,1,0], killY:-10, components:[
    {t:'platform', p:[0,0,0], s:[6,1,40]}, {t:'gate', p:[0,0,-12]},
  ] };
  assert.equal(registry.setUserLevels([...retired, 'u1'].map(id => ({id, name:data.name, data}))), true);
  for (const id of retired) assert.equal(registry.findLevel(id), null, id);
  assert.equal(registry.findLevel('u1').name, data.name);
  assert.ok(registry.findLevel('spaghetti-rails-platforming')?.data.railNavigation);

  console.log('PASS inactive slots, unchanged map trails, boss progression, reward totals and V1 saves.');
} finally {
  await server.close();
}
