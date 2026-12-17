import {campaignTestModule} from './campaign-test-module.mjs';
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
const startup = new Function(
  "window", "location", "localStorage", "LITE_RENDER", "oceanReview",
  "oceanOverview", "coastPhysicsReview", "ui", "findLevel", "DEFAULT_LEVEL_ID", "requestedTool",
  "development", "isGreyboxLevel",
  // Vite supplies this module-only constant. Bind it explicitly when executing
  // the same startup code in a classic Function, and exercise both build modes.
  `${compile(source.slice(startupStart, startupEnd).replaceAll('import.meta.env.DEV', 'development'))}\nreturn { current, shellBypass, playtestUnlockAll, launchReview, startupGreyboxId };`,
);
const registry = new Map([
  ["jungle", { id: "jungle", name: "Jungle Ruins" }],
  ["warproom", { id: "warproom", name: "The Warp Room" }],
  ["waterpark", { id: "waterpark", name: "Deadwater Park" }],
  ["beachfront", { id: "beachfront", name: "Beachside Run" }],
  ["hollowwake-descent", { id: "hollowwake-descent", name: "Tunnelbore Tracks" }],
]);
function select(search, { saved = "waterpark", lite = false, ocean = false, coast = false, editor = false, hostname = "127.0.0.1", development = false } = {}) {
  const storage = new Map([
    ["solProtoLevelId", saved], ["solProtoEditorOpen", editor ? "1" : "0"],
  ]);
  return startup(
    { location: { search } }, { search, hash: "", hostname }, { getItem: (key) => storage.get(key) ?? null },
    lite, ocean, false, coast, { setLifeCheatEnabled() {} },
    (id) => registry.get(id) ?? null, "jungle", requestedTool, development,
    // A greybox copy is not in the launch registry; startup fetches it once the game is up.
    (id) => id === "jungle-ruins-greybox",
  );
}
assert.equal(select("?playtest&level=hollowwake-descent").current.id, "hollowwake-descent");
assert.equal(select("?playtest&level=hollowwake-descent").shellBypass, true);
assert.equal(select("?playtest&level=not-a-level").current.id, "waterpark");
assert.equal(select("?playtest&level=").current.id, "waterpark");
assert.equal(select("?playtest").current.id, "waterpark");
assert.equal(select("?playtest&level=not-a-level", { saved: "deleted" }).current.id, "jungle");
assert.equal(select("?level=hollowwake-descent").current.id, "warproom");
assert.equal(select("?level=hollowwake-descent").shellBypass, false);
assert.equal(select("?lite&level=hollowwake-descent", { lite: true }).current.id, "waterpark");
assert.equal(select("?level=hollowwake-descent", { editor: true }).current.id, "waterpark");
assert.equal(select("?playtest&level=%3Cscript%3E").current.id, "waterpark");
assert.equal(select("?playtest&level=jungle-ruins-greybox").startupGreyboxId, "jungle-ruins-greybox");
assert.equal(select("?playtest&level=jungle-ruins-greybox").current.id, "waterpark");
assert.equal(select("?level=jungle-ruins-greybox").startupGreyboxId, null);
assert.equal(select("?playtest&level=waterpark").startupGreyboxId, null);
assert.equal(select("?tool=tuning").shellBypass, true);
assert.equal(select("?tool=unknown").shellBypass, false);
assert.equal(select("?oceanreview", { ocean: true }).current.id, "beachfront");
assert.equal(select("?coastphysics", { coast: true }).current.id, "beachfront");

for (const hostname of ['localhost','127.0.0.1','[::1]'])
  assert.equal(select('?playtest&unlockAll&level=warproom',{hostname}).playtestUnlockAll,true);
for (const search of ['?unlockAll','?lite&unlockAll','?playtest&lockedProgression'])
  assert.equal(select(search).playtestUnlockAll,false);
assert.equal(select('?playtest&unlockAll',{hostname:'example.com'}).playtestUnlockAll,false);
assert.equal(select('?playtest&level=warproom').playtestUnlockAll,true);
assert.equal(select('?playtest').playtestUnlockAll,true);
assert.equal(select('?playtest',{hostname:'example.com'}).playtestUnlockAll,false);
assert.equal(select('?playtest&launchReview').launchReview, null, 'production build must not enable the development review loop');
assert.equal(select('?playtest&launchReview', {development:true}).launchReview.rate, 1);
assert.equal(select('?playtest', {development:true}).launchReview, null);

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
const trial = new Function('player','level','current','recordTT','campaign','campaignLevelById','presentCampaignResults','defaultMedalTimes','medalForTime','isGreyboxLevel','time',
  `${compile(functionSource('showTimeTrialResults'))}\nshowTimeTrialResults(time);`);
for (const time of [83.75,83.751]) {
  let award, result;
  trial({bankFlyingFruit(){},lives:4,fruit:0,cratesBroken:0}, {relicTime:83.75,totalCrates:0}, {id:'jungle',name:'Trial'},
    () => ({list:[]}), {levelProgress(){return null},commitTimeTrial(_id,rewards){award=rewards},updateInventory(){}},
    () => ({name:'Jungle Ruins',relicTime:60}), value => {result=value}, medalApi.defaultMedalTimes, medalApi.medalForTime, () => false, time);
  assert.equal(result.relicTarget,83.75,'trial results used the campaign fallback over level metadata');
  assert.equal(award.medal,time<=83.75?'gold':'silver','authored medal comparison is not inclusive and exact');
}
console.log("Playtest level flow checks passed: safe startup, normal results and authored medal thresholds.");
