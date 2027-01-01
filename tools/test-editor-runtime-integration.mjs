import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createServer } from "vite";
import * as THREE from "three";

// Exercise the real editor host transitions with constructed Levels. Renderer,
// player and UI endpoints only record effects; the transition policy is source.
const harness = await readFile(new URL("./validate-editor-roundtrip.mjs", import.meta.url), "utf8");
new Function(harness.slice(harness.indexOf("function installHeadlessDom()"),
  harness.indexOf("\nfunction round(")) + "\ninstallHeadlessDom();")();
const source = await readFile(new URL("../src/main.ts", import.meta.url), "utf8");
const ast = ts.createSourceFile("main.ts", source, ts.ScriptTarget.Latest, true);
const fn = name => {
  const node = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name);
  assert.ok(node, `missing production ${name}`);
  return node.getText(ast);
};
// The editor loads on first open; main.ts passes it this hooks object.
const hooksDeclaration = ast.statements.flatMap(node => ts.isVariableStatement(node) ? [...node.declarationList.declarations] : [])
  .find(node => node.name.getText(ast) === "editorHooks");
assert.ok(hooksDeclaration && ts.isObjectLiteralExpression(hooksDeclaration.initializer));
const editorHooks = hooksDeclaration.initializer;
const code = ts.transpileModule([...["rebuildLevel", "closeEditorToPlay", "syncCompetitionLevel", "setEditorView", "updateSceneryForCurrentView",
  "rememberLevel", "inspectorCourse", "canInspectInPlay"].map(fn),
  `globalThis.editorHooks = ${editorHooks.getText(ast)};`].join("\n"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const server = await createServer({ appType: "custom", logLevel: "silent",
  server: { middlewareMode: true, hmr: false, ws: false } });
let checks = 0;
try {
  const api = await server.ssrLoadModule("/src/level.ts");
  const { isCompetitionLevel, competitionCourse } = await server.ssrLoadModule("/src/competition/courses.ts");
  const { JungleCupEvent } = await server.ssrLoadModule("/src/competition/event.ts");
  const contexts = [];
  const entry = id => ({ id, name: `Editor ${id}`, data: {
    v: 1, name: `Editor ${id}`, spawn: [0, 1.1, 0], killY: -30,
    components: [{ t: "platform", p: [0, 0, -6], s: [20, 2, 40] }, { t: "gate", p: [0, 1, -20] }],
  } });
  const environment = (from, to = from) => {
    const original = entry(from), target = entry(to), scene = new THREE.Scene();
    api.setEditorBuild(false);
    const level = new api.Level(scene, original), events = [];
    const mark = name => (...args) => events.push([name, ...args]);
    const context = {
      THREE, scene, level, current: target, loadedLevelId: from, playPointers: new WeakMap(),
      camera: new THREE.PerspectiveCamera(60, 1, 0.1, 12000),
      roadLight: null, themedForEditor: false, editorViewActive: true, editorPlayFog: new THREE.Fog(0x777777, 50, 180), syncSkyBackdropVisibility() {},
      localStorage, findLevel: id => id === target.id ? target : original,
      editorPreviewLevel: null, editorSavedAcc: 9, editorSavedMessage: { title: "Retained message" }, acc: 0,
      replayer: { active: false }, restoreReplayRunRule() {},
      worldMapController: { deactivate: mark("map.deactivate") }, worldMapUI: { hide: mark("map.hide") },
      player: { pos: new THREE.Vector3(), hubMode: false, competitionMode: isCompetitionLevel(from),
        fruitCollectionRevision: 0, enterLevel: mark("player.enter"),
        rebindPlaytestDecks: mark("player.rebind"),
        respawn(candidate) { this.pos.copy(candidate.spawnPos); mark("player.respawn")(this.competitionMode); } },
      input: { inventoryHeld: false },
      ui: { setLevel: mark("ui.level"), setHUD: mark("ui.hud"), restoreMessage: mark("message.restore"),
        refreshLevels: mark("ui.refresh") },
      competitionUI: { render: mark("competition.render") }, isCompetitionLevel, competitionCourse, JungleCupEvent,
      competition: isCompetitionLevel(from) ? new JungleCupEvent(() => 0.5, () => {}, competitionCourse(from)) : null,
      sfx: { countdownBeep() {} },
      puffs: { clear() {}, attach() {} }, swirls: { clear() {} }, fieldSwirls: { clear() {} },
      gameFlow: { blocksGameplay: false, setWarpRoom: mark("flow.warp") },
      campaign: { recommendedMapLevelKey: () => "flats" },
      adoptCommittedCampaignProgress: mark("campaign.adopt"), applyRunModes: mark("modes"),
      applyTheme: mark("theme"), applyShadowFlags: mark("shadows"), currentHudState: () => ({}),
      recorder: { start: mark("record.start") }, endlessDeathsOn: false, window: { __game: { level } }, events,
    };
    context.editor = { active: true, changedThisSession: true, targetId: to,
      workingEntry: () => context.editor.active ? target : null, onLevelRebuilt: mark("editor.rebuilt"),
      exit() { this.active = false; api.setEditorBuild(false); } };
    context.tryBuildEditorLevel = candidate => new api.Level(scene, candidate, context.level);
    context.rebuildEditorPreview = mark("editor.preview");
    runInNewContext(code, context); contexts.push(context);
    return context;
  };

  const copiedCup = environment("jungle-cup", "editor-cup-copy");
  assert.equal(copiedCup.closeEditorToPlay(), false);
  assert.equal(copiedCup.current.id, "editor-cup-copy");
  assert.equal(copiedCup.competition, null, "a copied course retained the old Cup event and blocked ordinary play");
  assert.equal(copiedCup.player.competitionMode, false, "the copied course retained competition movement rules");
  assert.equal(copiedCup.events.find(event => event[0] === "player.respawn")[1], false);
  assert.equal(copiedCup.events.at(-1)[0], "competition.render"); checks++;

  const editedCup = environment("jungle-cup"), previousEvent = editedCup.competition;
  editedCup.rebuildLevel();
  assert.equal(editedCup.competition, null, "a committed editor preview retained the live competition event");
  assert.equal(editedCup.player.competitionMode, false);
  editedCup.closeEditorToPlay();
  assert.ok(editedCup.competition instanceof JungleCupEvent);
  assert.notEqual(editedCup.competition, previousEvent, "TEST reused an event whose rider/course had been reset");
  assert.equal(editedCup.player.competitionMode, true);
  assert.ok(editedCup.events.some(event => event[0] === "ui.level" && event[2] === "competition")); checks++;

  const noOpCup = environment("jungle-cup"), retainedLevel = noOpCup.level, retainedEvent = noOpCup.competition;
  noOpCup.editor.changedThisSession = false;
  noOpCup.editorPreviewLevel = new api.Level(noOpCup.scene, noOpCup.current, noOpCup.level);
  assert.equal(noOpCup.closeEditorToPlay(), true);
  assert.equal(noOpCup.level, retainedLevel); assert.equal(noOpCup.competition, retainedEvent);
  assert.equal(noOpCup.acc, 9);
  assert.equal(noOpCup.events.some(event => event[0] === "player.respawn"), false); checks++;

  const quota = environment("editor-quota");
  quota.localStorage = { setItem() { throw new Error("QuotaExceededError"); } };
  assert.doesNotThrow(() => quota.closeEditorToPlay(), "session-only geometry could not finish rebuilding after storage refusal");
  assert.equal(quota.window.__game.level, quota.level);
  assert.ok(quota.events.some(event => event[0] === "player.respawn"));
  assert.ok(quota.events.some(event => event[0] === "record.start"));
  assert.ok(quota.events.some(event => event[0] === "editor.rebuilt")); checks++;

  const retargetQuota = environment("jungle-cup", "editor-session-copy");
  retargetQuota.current = entry("jungle-cup");
  retargetQuota.localStorage = { setItem() { throw new Error("QuotaExceededError"); } };
  assert.doesNotThrow(() => retargetQuota.editorHooks.levelsChanged("editor-session-copy"),
    "a session-only duplicate/import could not finish retargeting after storage refusal");
  assert.equal(retargetQuota.current.id, "editor-session-copy");
  assert.ok(retargetQuota.events.some(event => event[0] === "editor.preview"));
  assert.ok(retargetQuota.events.some(event => event[0] === "ui.refresh")); checks++;

  const live = environment("editor-live");
  live.editor.inspectingPlaytest = true;
  live.editor.finishEdits = () => true;
  live.player.pos.set(1, 3, -11);
  const activeLevel = live.level;
  live.playPointers.set(activeLevel, { x: 50, y: 80 });
  live.rebuildLevel();
  assert.notEqual(live.level, activeLevel);
  const rebinds = live.events.filter(([event]) => event === "player.rebind");
  assert.equal(rebinds.length, 1);
  assert.equal(rebinds[0][1], activeLevel);
  assert.equal(rebinds[0][2], live.level);
  assert.ok(rebinds[0][3] instanceof Map);
  assert.deepEqual(live.playPointers.get(live.level), { x: 50, y: 80 });
  assert.deepEqual(live.player.pos.toArray(), [1, 3, -11]);
  assert.equal(live.events.some(event => event[0] === "player.respawn" || event[0] === "record.start"), false);
  const rebuilt = live.level;
  live.editor.finishEdits = () => false;
  assert.equal(live.closeEditorToPlay(), false);
  assert.ok(live.editor.active, "A rejected save must keep the draft open");
  live.editor.finishEdits = () => true;
  assert.ok(live.closeEditorToPlay());
  assert.equal(live.level, rebuilt);
  assert.deepEqual(live.player.pos.toArray(), [1, 3, -11]); checks++;

  const scenery = environment("editor-scenery"), streamedViews = [], proxyViews = [];
  scenery.level.updateSceneryView = (...args) => streamedViews.push(args);
  scenery.editorPreviewLevel = { updateSceneryView: (...args) => proxyViews.push(args) };
  scenery.camera.position.set(300, 40, -650);
  scenery.updateSceneryForCurrentView();
  assert.deepEqual(streamedViews.at(-1), [scenery.camera, true],
    "the retained world did not follow the clear full-canvas editor lens");
  assert.deepEqual(proxyViews.at(-1), [scenery.camera, true],
    "the working preview did not receive the editor view");
  scenery.editor.active = false;
  scenery.camera.far = 300;
  scenery.setEditorView(false, false);
  assert.deepEqual(streamedViews.at(-1), [scenery.camera],
    "leaving the editor did not restore the retained play streaming view");
  scenery.updateSceneryForCurrentView();
  assert.deepEqual(streamedViews.at(-1), [scenery.camera, false]);
  assert.equal(proxyViews.length, 1, "gameplay updated an inactive editor proxy"); checks++;

  const assetViews = [], streamed = { keepPlayFog: true, storm: { face() {} }, groveClock: { value: 0 }, theme: { fogFar: 180 },
    jungleAssets: { setView: (...args) => assetViews.push(args), setWeatherWind() {} } };
  scenery.camera.far = 12000;
  api.Level.prototype.updateSceneryView.call(streamed, scenery.camera);
  assert.equal(assetViews.at(-1)[1], 180, "play no longer used its authored scenery distance");
  api.Level.prototype.updateSceneryView.call(streamed, scenery.camera, true);
  assert.equal(assetViews.at(-1)[1], 12000, "the clear editor lens still culled scenery at play fog distance"); checks++;

  const play = {
    level: {}, current: { id: "playtest-fixture" }, FIRST_LEVEL_ID: "shore-thing",
    editor: { active: false }, player: { state: "air" }, replayer: { active: false }, gameFlow: { blocksGameplay: false },
    paused: false, characterLab: null, animationStudio: null, stormCutscene: null, stormCutsceneOpening: false,
    bonusSession: null, bonusDeparture: null, bonusArrival: null,
  };
  runInNewContext(code, play);
  assert.equal(play.editorHooks.canInspect(), true, "airborne edits must remain available");
  play.editor = { active: true, inspectingPlaytest: true };
  assert.equal(play.editorHooks.canInspect(), true, "an open live editor must still allow API calls");
  for (const override of [{level:{isBossLevel:true}}, {level:{boss:{}}}, {level:{gentle:true}}, {current:{id:"shore-thing"}},
    {stormCutscene:{}}, {stormCutsceneOpening:true}, {gameFlow:{blocksGameplay:true}}, {paused:true}, {replayer:{active:true}},
    {level:{isCampaignMap:true}}, {editor:{active:true}}, {player:{state:"dead"}}, {player:{state:"finished"}}]) {
    const blocked = { ...play, ...override };
    runInNewContext(code, blocked);
    assert.equal(blocked.editorHooks.canInspect(), false, JSON.stringify(override)); checks++;
  }
  for (const context of contexts) context.level.dispose();
  api.setEditorBuild(false);
  console.log(`Editor runtime integration: ${checks} competition, no-op, storage-refusal and scenery-view transitions passed.`);
} finally { await server.close(); }
