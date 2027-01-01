import {campaignTestModule} from './campaign-test-module.mjs';
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../src/main.ts", import.meta.url), "utf8");
const sourceFile = ts.createSourceFile("main.ts", source, ts.ScriptTarget.Latest, true);
const compile = (code) => ts.transpileModule(code, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText;
const functionSource = (name) => {
  const node = sourceFile.statements.find((statement) =>
    ts.isFunctionDeclaration(statement) && statement.name?.text === name);
  assert.ok(node?.body, `Missing actual host function ${name}`);
  return node.getText(sourceFile);
};

// Execute the actual startup branch: no copied level-selection policy in the
// test and no WebGL/browser machinery needed to check the URL trust boundary.
const toolSource = await readFile(new URL("../src/toolRoutes.ts", import.meta.url), "utf8");
const toolModule = ts.transpileModule(toolSource, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
const { requestedTool } = await import(`data:text/javascript;base64,${Buffer.from(toolModule).toString('base64')}`);
const startupStart = source.indexOf("const linkedTool =");
const startupEnd = source.indexOf("let level: Level;", startupStart);
assert.ok(startupStart >= 0 && startupEnd > startupStart);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const startup = new AsyncFunction(
  "window", "location", "localStorage", "LITE_RENDER", "oceanReview",
  "oceanOverview", "coastPhysicsReview", "ui", "findLevel", "DEFAULT_LEVEL_ID", "requestedTool",
  "development", "isGreyboxLevel", "downloadGreyboxLevel", "defaultLevel", "console",
  // Vite supplies this module-only constant. Bind it explicitly when executing
  // the same startup code in an async function, and exercise both build modes.
  `${compile(source.slice(startupStart, startupEnd).replaceAll('import.meta.env.DEV', 'development'))}\nreturn { current, shellBypass, playtestUnlockAll, launchReview };`,
);
const registry = new Map([
  ["jungle", { id: "jungle", name: "Jungle Ruins" }],
  ["warproom", { id: "warproom", name: "The Warp Room" }],
  ["waterpark", { id: "waterpark", name: "Deadwater Park" }],
  ["beachfront", { id: "beachfront", name: "Beachside Run" }],
  ["hollowwake-descent", { id: "hollowwake-descent", name: "Tunnelbore Tracks" }],
]);
const course = "jungle-ruins-greybox";
const room = "bonus-uga-ambush-greybox";
async function select(search, { saved = "waterpark", lite = false, ocean = false, coast = false,
  editor = false, target = null, edited, offline = false, hostname = "127.0.0.1", development = false } = {}) {
  const storage = new Map([
    ["solProtoLevelId", saved], ["solProtoEditorOpen", editor ? "1" : "0"], ["solProtoEditorTarget", target],
  ]);
  const levels = new Map(registry);
  if (edited) levels.set(edited.id, edited);
  const downloads = [], errors = [];
  const result = await startup(
    { location: { search } }, { search, hash: "", hostname }, { getItem: (key) => storage.get(key) ?? null },
    lite, ocean, false, coast, { setLifeCheatEnabled() {} },
    (id) => levels.get(id) ?? null, "warproom", requestedTool, development,
    (id) => id === course || id === room,
    async (id) => {
      downloads.push(id);
      await new Promise(resolve => setImmediate(resolve));
      if (offline) throw new Error("offline");
      if (!levels.has(id)) levels.set(id, { id, name: "Downloaded level" });
    },
    () => registry.get("warproom"), { error: message => errors.push(message) },
  );
  assert.equal(errors.length, offline ? 1 : 0);
  return { ...result, downloads };
}

for (const [query, options, expected, downloads = []] of [
  ["?playtest&level=hollowwake-descent", {}, "hollowwake-descent"],
  ["?playtest&level=not-a-level", {}, "waterpark"],
  ["?playtest&level=", {}, "waterpark"],
  ["?playtest", {}, "waterpark"],
  ["?playtest&level=not-a-level", { saved: "deleted" }, "warproom"],
  ["?level=hollowwake-descent", {}, "warproom"],
  ["?lite&level=hollowwake-descent", { lite: true }, "waterpark"],
  ["?level=hollowwake-descent", { editor: true }, "waterpark"],
  ["?playtest&level=%3Cscript%3E", {}, "waterpark"],
  ["?oceanreview", { ocean: true }, "beachfront"],
  ["?coastphysics", { coast: true }, "beachfront"],
  [`?playtest&level=${course}`, {}, course, [course]],
  [`?playtest&level=${room}`, { saved: null }, room, [room]],
  [`?playtest&level=${room}`, { saved: course, editor: true, target: course }, room, [room]],
  [`?playtest&level=${room}`, { ocean: true }, room, [room]],
  ["?playtest", { saved: course }, course, [course]],
  ["", { editor: true, target: room }, room, [room]],
  [`?level=${course}`, { saved: room }, "warproom"],
  ["?playtest&level=waterpark", { saved: course }, "waterpark"],
  ["?playtest&level=missing", { saved: course }, course, [course]],
  [`?playtest&level=${room}`, { offline: true }, "warproom", [room]],
]) {
  const result = await select(query, options);
  assert.equal(result.current.id, expected, query);
  assert.deepEqual(result.downloads, downloads, query);
}
for (const offline of [false, true]) {
  const edited = { id: room, name: "My edit" };
  const result = await select(`?playtest&level=${room}`, { edited, offline });
  assert.equal(result.current, edited);
  assert.deepEqual(result.downloads, [room]);
}
assert.equal((await select("?playtest&level=hollowwake-descent")).shellBypass, true);
assert.equal((await select("?level=hollowwake-descent")).shellBypass, false);
assert.equal((await select("?tool=tuning")).shellBypass, true);
assert.equal((await select("?tool=unknown")).shellBypass, false);

for (const hostname of ['localhost','127.0.0.1','[::1]'])
  assert.equal((await select('?playtest&unlockAll&level=warproom',{hostname})).playtestUnlockAll,true);
for (const search of ['?unlockAll','?lite&unlockAll','?playtest&lockedProgression'])
  assert.equal((await select(search)).playtestUnlockAll,false);
assert.equal((await select('?playtest&unlockAll',{hostname:'example.com'})).playtestUnlockAll,false);
assert.equal((await select('?playtest&level=warproom')).playtestUnlockAll,true);
assert.equal((await select('?playtest')).playtestUnlockAll,true);
assert.equal((await select('?playtest',{hostname:'example.com'})).playtestUnlockAll,false);
assert.equal((await select('?playtest&launchReview')).launchReview, null, 'production build must not enable the development review loop');
assert.equal((await select('?playtest&launchReview', {development:true})).launchReview.rate, 1);
assert.equal((await select('?playtest', {development:true})).launchReview, null);

const clear = new Function(
  "player", "level", "current", "campaignLevelById", "campaign", "runStartRewards",
  "presentCampaignResults", "ui", "CAMPAIGN_LEVELS", "pendingMapUnlockReveal",
  `${compile(functionSource("showCampaignResults"))}\nshowCampaignResults();`,
);
function finish({ canonical = false, before = null, runMode = false, totalBoxes = 12,
  crates = 9, bonus = 3, collected = true, starting = {}, relicTime = 60, clock = true, crystals = true } = {}) {
  const calls = { bank: 0, progress: [], commits: [], inventory: [], results: [] };
  const current = registry.get(canonical ? "jungle" : "hollowwake-descent");
  const player = {
    cratesBroken: crates, bonusCrates: bonus, hasCrystal: collected,
    gemEarned: false, comboGemEarned: collected, lives: 6, fruit: 28,
    bankFlyingFruit() { calls.bank++; this.fruit += 2; },
  };
  let secured = before?.cleared === true && before?.crystal === true;
  clear(
    player, { allowsCrystal: crystals, runMode, totalCrates: totalBoxes, relicTime, clockPickup: clock ? {} : null }, current,
    (id) => canonical && id === "jungle"
      ? { name: "Canonical Jungle Name", relicTime: 60 }
      : null,
    {
      levelProgress(id) { calls.progress.push(id); return before; },
      levelUnlocked() { return true; },
      runModesUnlocked() { return canonical && secured; },
      commitClear(id, rewards) { calls.commits.push({ id, rewards }); secured ||= rewards.crystal; },
      updateInventory(lives, fruit) { calls.inventory.push({ lives, fruit }); },
    },
    { crystal: false, boxGem: false, comboGem: false, ...starting },
    (result) => calls.results.push(result),
    { showDebugMessage() { assert.fail("Noncanonical finishes must not fall back to a full-screen text popup"); } },
    [{ progressKey: "jungle" }],
    [],
  );
  assert.equal(calls.bank, 1);
  assert.deepEqual(calls.inventory, [{ lives: 6, fruit: 30 }]);
  assert.equal(calls.results.length, 1);
  return { calls, player, result: calls.results[0] };
}

const lab = finish();
assert.equal(finish({canonical:true,crystals:false}).result.crystal,false,'Secret course results must omit crystals');
assert.deepEqual(lab.calls.progress, []);
assert.deepEqual(lab.calls.commits, [], "A debug clear must not create/modify canonical progress");
assert.deepEqual(lab.result, {
  kind: "normal", levelName: "Tunnelbore Tracks", boxes: 12, totalBoxes: 12,
  crystal: true, boxGem: true, comboGem: true, firstClear: false,
});
assert.equal(lab.player.gemEarned, true, "A complete noncanonical box tally still earns its run gem");
const incomplete = finish({ crates: 8, collected: false });
assert.equal(incomplete.result.boxes, 11);
assert.equal(incomplete.result.boxGem, false);
assert.equal(incomplete.result.crystal, false);
assert.equal(finish({ crates: 0, bonus: 0, totalBoxes: 0 }).result.boxGem, false);
const alternate = finish({ runMode: true });
assert.equal(alternate.result.boxes, 9, "Alternate runs do not count a suspended bonus tally");
assert.equal(alternate.result.boxGem, false);
const canonical = finish({ canonical: true });
assert.equal(canonical.result.levelName, "Canonical Jungle Name");
assert.equal(canonical.result.firstClear, true);
assert.equal(canonical.result.timeTrialUnlocked, true);
assert.equal(finish({ canonical: true, collected: false }).result.timeTrialUnlocked, false,
  "a crystal-free clear must not announce time trial");
assert.equal(finish({ canonical: true, before: { cleared: true, crystal: false } }).result.timeTrialUnlocked, true,
  "a later finish that secures the crystal must announce time trial");
assert.equal(finish({ canonical: true, clock: false }).result.timeTrialUnlocked, false,
  "a canonical editor override without an authored clock must not announce time-trial unlocking");
assert.equal(canonical.result.relicTarget, 60);
assert.equal(finish({ canonical:true, relicTime:83.75 }).result.relicTarget,83.75,'normal-clear UI ignored the authored target');
assert.deepEqual(canonical.calls.progress, ["jungle"]);
assert.deepEqual(canonical.calls.commits, [{
  id: "jungle", rewards: { crystal: true, boxGem: true, comboGem: true },
}]);
const repeat = finish({
  canonical: true, before: { cleared: true, crystal: true },
  starting: { crystal: true, boxGem: true, comboGem: true },
});
assert.equal(repeat.result.firstClear, false);
assert.equal(repeat.result.crystal, false);
assert.equal(repeat.result.boxGem, false);
assert.equal(repeat.result.comboGem, false);
assert.equal(
  repeat.result.timeTrialUnlocked,
  false,
  "repeat clears must not re-announce the time-trial unlock",
);

const medalApi = await import(`data:text/javascript;base64,${Buffer.from(await campaignTestModule()).toString('base64')}`);
// Use the real New Game, exit and gate handlers with an isolated first-visit
// ledger. Quitting the tutorial must leave the second stop locked.
const introSource = await readFile(new URL('../src/firstSteps.ts', import.meta.url), 'utf8');
const introModule = ts.transpileModule(introSource, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const intro = await import(`data:text/javascript;base64,${Buffer.from(introModule).toString('base64')}`);
const campaign = new medalApi.CampaignStore();
const host = {
  ...intro, campaign, CAMPAIGN_LEVELS: medalApi.CAMPAIGN_LEVELS, campaignLevelById: medalApi.campaignLevelById,
  current: { id: 'warproom' }, player: { bankFlyingFruit() {} }, shellBypass: false, bonusSession: null,
  gameFlow: { hide() {}, transition(next) { return host.transition = next(); } },
  guardGameplayFromMenu() {}, restoreCommittedRunRewards() {}, async prepareActivePresentationAssets() {},
  findLevel: () => true, switchLevel(id) { host.current.id = id; return true; },
};
runInNewContext(compile(['startFirstAdventure', 'startNewCampaign', 'finishFirstAdventure',
  'quitCurrentLevel', 'returnToWarpRoom'].map(functionSource).join('\n')), host);
host.startFirstAdventure(1); await host.transition;
assert.equal(host.current.id, 'shore-thing');
host.quitCurrentLevel(); await host.transition;
assert.equal(host.current.id, 'warproom');
assert.equal(campaign.levelPlayable('treehouse-trail'), false);
assert.equal(intro.firstSteps.done, false);
host.startFirstAdventure(1); await host.transition;
host.finishFirstAdventure(); await host.transition;
assert.equal(host.current.id, 'warproom');
assert.equal(campaign.recommendedMapLevelKey(), 'treehouse-trail');
assert.equal(campaign.levelPlayable('treehouse-trail'), true);
assert.equal(campaign.levelPlayable('beachside-run'), false);
assert.equal(campaign.totals().cleared, 1);
assert.equal(campaign.totals().crystals + campaign.totals().gems, 0);
host.startFirstAdventure(2); await host.transition;
assert.equal(host.current.id, 'warproom');
assert.equal(campaign.recommendedMapLevelKey(), 'shore-thing');
assert.equal(campaign.levelPlayable('treehouse-trail'), false);

const trial = new Function('player','level','current','recordTT','campaign','campaignLevelById','presentCampaignResults','defaultMedalTimes','medalForTime','isGreyboxLevel','time','editedPlaytests',
  `${compile(functionSource('showTimeTrialResults'))}\nshowTimeTrialResults(time);`);
for (const time of [83.75,83.751]) {
  let award, result, recorded;
  trial({bankFlyingFruit(){},lives:4,fruit:0,cratesBroken:0}, {relicTime:83.75,totalCrates:0}, {id:course,name:'Trial'},
    (id, seconds) => { recorded = [id, seconds]; return {list:[seconds]}; },
    {levelProgress(){return null},commitTimeTrial(id,rewards){assert.equal(id,course);award=rewards},updateInventory(){}},
    medalApi.campaignLevelById, value => {result=value}, medalApi.defaultMedalTimes, medalApi.medalForTime, id => id === course, time, new WeakSet());
  assert.deepEqual(recorded,[course,time],'the current on-demand course lost its time-trial record');
  assert.equal(result.relicTarget,83.75,'trial results used the campaign fallback over level metadata');
  assert.equal(award.medal,time<=83.75?'gold':'silver','authored medal comparison is not inclusive and exact');
}
console.log("PASS startup, tutorial progression, normal results and time trials on promoted courses.");
