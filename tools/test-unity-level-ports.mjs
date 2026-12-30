import assert from "node:assert/strict";
import { assertBeachStreetShore } from './beach-street-shore-contract.mjs';
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createServer } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const server = await createServer({appType:'custom',logLevel:'silent',server:{middlewareMode:true,hmr:false,ws:false}});
async function loadLevel(relativeFile, exportName) {
  return (await server.ssrLoadModule('/' + relativeFile))[exportName];
}

const specs = [
  ["src/levels/beachfront-run.ts", "BEACHFRONT_RUN_LEVEL"],
  ["src/levels/coastal-street-run.ts", "COASTAL_STREET_RUN_LEVEL"],
  ["src/levels/island-hopper.ts", "ISLAND_HOPPER_LEVEL"],
  ["src/levels/jungle-gate-run.ts", "JUNGLE_GATE_RUN_LEVEL"],
];

const levels = new Map();
let kiteBeats, gateDecks, gateCheckpoints;
({BEACH_KITE_BEATS:kiteBeats}=await server.ssrLoadModule('/src/levels/beach-street-gameplay.ts'));
({ANCIENT_GATES_DECKS:gateDecks,ANCIENT_GATES_CHECKPOINTS:gateCheckpoints}=await server.ssrLoadModule('/src/levels/ancient-gates-route.ts'));
try {
for (const [file, exportName] of specs) {
  const level = await loadLevel(file, exportName);
  assert.equal(level.v, 1, `${file} must use CustomLevelData v1`);
  assert.ok(level.name && level.name.length > 2, `${file} needs a menu name`);
  assert.ok(level.spawn.length === 3 && level.spawn.every(Number.isFinite));
  assert.ok(Number.isFinite(level.killY));
  // Full authored scenery now accompanies the port. Use the importer ceiling,
  // while the checks below independently verify its traversal geometry.
  const componentBudget = 10_000;
  assert.ok(
    level.components.length < componentBudget,
    `${file} exceeds the component budget`,
  );
  assert.equal(
    level.components.filter((component) => component.t === "gate").length,
    1,
    `${file} needs exactly one finish gate`,
  );
  assert.ok(
    level.components.filter((component) => component.t === "camnode").length >= 2 ||
      (exportName === "JUNGLE_GATE_RUN_LEVEL" && level.components.some(c => c.t === 'zone' && c.sideOn && c.dir === 'E')),
    `${file} needs an ordered camera route`,
  );
  levels.set(exportName, level);
}
} finally { await server.close(); }

const count = (level, type) =>
  level.components.filter((component) => component.t === type).length;

const beach = levels.get("BEACHFRONT_RUN_LEVEL");
assert.equal(count(beach, "woodpath"), 7);
assert.equal(count(beach, "checkpoint"), 4);
assert.equal(count(beach, "wumpa"), 84);
assert.equal(count(beach, "crate"), 16);
for (const type of ["terrain", "platform", "pit", "rock"])
  assert.equal(
    count(beach, type),
    0,
    `Beachside overlay must not retain approximate ${type} components`,
  );
for (let sequence = 0; sequence < 7; sequence++) {
  const paths = beach.components.filter(
    (component) => component.t === "woodpath" && component.grp === 10 + sequence,
  );
  assert.equal(paths.length, 1, `Beach boardwalk sequence ${sequence + 1}`);
  const path = paths[0];
  assert.equal(path.pts.length, 16, "joined path must retain all source knots");
  assert.equal(path.widths.length, path.pts.length);
  assert.equal(path.structureStyle, "beach");
  assert.equal(path.scaffold, true);
  assert.equal(path.supports, true);
  assert.equal(path.rails, true);
  assert.notEqual(path.edgeGrinding, false);
  assert.equal(path.terrainSupports, true);
  assert.ok(Number.isFinite(path.supportBaseY));
  assert.equal(path.supportBaseY, Math.round((path.p[1] + path.pts[4][3] - 4) * 100) / 100);
  for (const [beforeIndex, afterIndex] of [
    [4, 5],
    [7, 8],
    [10, 11],
  ]) {
    const before = path.pts[beforeIndex];
    const after = path.pts[afterIndex];
    const bridgeLength = Math.hypot(
      after[0] - before[0],
      after[1] - before[1],
    );
    assert.ok(
      bridgeLength >= 2.75 && bridgeLength <= 5.25,
      `Beach boardwalk ${sequence + 1} internal bridge ${bridgeLength.toFixed(2)}m`,
    );
    assert.ok(
      Math.abs(after[3] - before[3]) <= 0.011,
      "internal bridge must remain level",
    );
  }
  assert.ok(path.p[1] < 0.8, "Beach boardwalk entry must meet the sand");
  const finalNode = path.pts.at(-1);
  assert.ok(
    path.p[1] + finalNode[3] < 0.8,
    "Beach boardwalk exit must meet the sand",
  );
}

const coastal = levels.get("COASTAL_STREET_RUN_LEVEL");
assert.equal(
  coastal.components.filter(
    (component) =>
      (component.t === "platform" || component.t === "ramp") &&
      component.grp === 1 &&
      (component.s?.[0] === 12 || component.w === 12),
  ).length,
  23,
);
assert.equal(
  coastal.components.filter(
    (component) =>
      (component.t === "platform" || component.t === "ramp") &&
      component.grp === 1 &&
      (component.s?.[0] === 1.3 || component.w === 1.3),
  ).length,
  46,
);
assert.ok(
  coastal.components
    .filter(
      (component) =>
        (component.t === "platform" || component.t === "ramp") &&
        component.grp === 1,
    )
    .every(
      (component) =>
        component.tex === "bay-paving" &&
        component.color !== "#59636b",
    ),
  "Coastal road/shoulders must retain the authored bay paving",
);
assert.ok(coastal.components.filter(c=>c.grp===1&&c.nm?.startsWith('water shoulder ')).every(c=>c.edgeGrinding===false),
  'the buried beach-side shoulder must not generate a grind line');
assert.equal(coastal.components.filter(c=>c.t==='rail'&&c.nm?.startsWith('Bahia retained road edges:')).length,23,
  'the exposed road edges must retain their explicitly authored rails');
// This port now owns the authored kite course. Assert each playable phrase,
// rather than reinstating the retired regular scatter/stair layout.
assert.equal(coastal.kiteTow, true);
assert.equal(count(coastal, "speedpad"), 0);
// Crate-bible refresh (90f7af18, docs/crate-bible/campaign-refresh/coastal-street-run):
// crabs and turtles each debut alone on a broad shoulder, then repeat in
// pairs. Eight enemies of two kinds replace the retired pair on every patrol
// beat (ten of four kinds), so the count follows the debuts, not 2 per beat.
const kiteFoes = coastal.components.filter(c => c.t === 'enemy');
const debutedFoes = new Set();
let patrolFoes = 0;
for (const beat of kiteBeats.filter(b => b.kind === 'patrol')) {
  const squad = kiteFoes.filter(c => c.nm?.startsWith(`Kite ${beat.name} / `));
  assert.ok(squad.length > 0, `${beat.name} lost its obstacle`);
  const [foe] = squad.map(c => c.foe);
  assert.ok(squad.every(c => c.foe === foe), `${beat.name} mixes enemy silhouettes`);
  const roles = debutedFoes.has(foe) ? ['TEST / outer patrol', 'TEST / inner patrol'] : ['TEACH / single patrol'];
  assert.deepEqual(squad.map(c => c.nm), roles.map(role => `Kite ${beat.name} / ${role}`),
    `${beat.name}: a ${foe} ${debutedFoes.has(foe) ? 'repeat arrives as a pair' : 'debut stands alone'}`);
  debutedFoes.add(foe);
  patrolFoes += squad.length;
}
assert.deepEqual([...debutedFoes].sort(), ['grunt', 'turtle']);
assert.equal(kiteFoes.length, 8);
assert.equal(patrolFoes, kiteFoes.length, 'every kite enemy belongs to an authored patrol beat');
const kiteCheckpointZ = coastal.components.filter(c => c.t === 'checkpoint').map(c => -c.p[2]).sort((a, b) => a - b);
assert.equal(kiteCheckpointZ.length, kiteBeats.filter(b => b.kind === 'checkpoint').length);
// The same refresh turned 14 isolated exit rewards into 94 cargo boxes in 29
// formations: ten in each of the seven long checkpoint sections and six in
// each of the four short canal sections, whose launch and landing stay clear.
const kiteCargo = coastal.components.filter(c => c.t === 'crate');
assert.equal(kiteCargo.length, 94);
const cargoSections = [-Infinity, ...kiteCheckpointZ, Infinity];
assert.deepEqual(
  cargoSections.slice(1).map((end, i) => kiteCargo.filter(c => -c.p[2] >= cargoSections[i] && -c.p[2] < end).length),
  [10, 6, 10, 6, 10, 10, 6, 10, 10, 6, 10],
);
const cargoFormations = new Map();
for (const crate of kiteCargo) cargoFormations.set(crate.nm, (cargoFormations.get(crate.nm) ?? 0) + 1);
assert.deepEqual([...cargoFormations.values()].sort(), [...Array(22).fill(3), ...Array(7).fill(4)],
  'cargo rides in 22 three-high columns and 7 two-column walls, never as single boxes');
assert.equal(count(coastal, "wumpa"), 374);
for (const beat of kiteBeats) {
  const suffix = {weave:'planter',hop:'hurdle',freight:'load',checkpoint:'checkpoint'}[beat.kind];
  if (suffix) assert.ok(coastal.components.some(c => c.nm === `Kite ${beat.name} ${suffix}`), `${beat.name} lost its obstacle`);
}
for (const [prefix, expected] of [['street stair approach ',4],['street stair terrace ',4],['street stair step ',28]])
  assert.equal(coastal.components.filter(c => c.nm?.startsWith(prefix)).length, expected);
assert.equal(coastal.components.filter(c => c.nm?.startsWith('climb ')).length, 0);
assert.equal(coastal.components.filter(c => c.nm?.startsWith('stair handrail ')).length, 0);
// Each formation is named for its job on the ride. Ordinary kite contact has
// to smash all of it: no explosives, and no mask that implies crash protection.
assert.ok(kiteCargo.every(c => /^Kite (TEACH|TEST|LANDING|COUNT|REST) \/ \S/.test(c.nm ?? '')));
assert.ok(kiteCargo.every(c => c.kind === 'wood'));
assert.equal(
  coastal.components.filter((component) => component.dkind === "roadarrow").length,
  99,
);
assertBeachStreetShore(coastal);
assert.equal(
  coastal.components.some(
    (component) =>
      component.nm === "screen-right ocean" ||
      component.nm === "screen-right deep water",
  ),
  false,
);
assert.equal(
  coastal.components.filter((component) => component.nm?.startsWith("town wall ")).length,
  23,
);
assert.ok(
  coastal.components
    .filter((component) => component.t === "rail" && component.nm?.includes("boundary"))
    .every((component) => Math.abs(component.p[0]) === 7.2),
);

const island = levels.get("ISLAND_HOPPER_LEVEL");
assert.equal(count(island, "woodpath"), 11);
assert.equal(count(island, "rope"), 2);
assert.equal(count(island, "crate"), 20);
assert.equal(count(island, "checkpoint"), 3);
assert.equal(count(island, "wumpa"), 49);
assert.equal(
  island.components.filter((component) => component.nm?.startsWith("Sand island ")).length,
  5,
);
assert.deepEqual(island.ocean, {
  p: [106, -0.36, -168],
  length: 500,
  yaw: 0,
  seaward: -1,
  width: 220,
  overlap: 6,
  longitudinalSegments: 128,
  lateralSegments: 128,
  sourceCoordinates: "unity",
});
assert.equal(island.shoreFoam.length, 5);
assert.deepEqual(
  island.shoreFoam.map((oval) => oval.axes),
  [[17.5, 23], [18.25, 26.55], [17.25, 27], [18, 25.035], [19, 32]],
);
assert.equal(
  island.components.filter((component) => component.shoreProfile).length,
  5,
);
assert.ok(
  island.components
    .filter((component) => component.shoreProfile)
    .every((component) => component.edgeGrinding === false),
);
assert.ok(
  island.components
    .filter((component) => component.t === "woodpath")
    .every(
      (component) =>
        component.structureStyle === "island" &&
        component.baySpacing === 4.5 &&
        component.supportBaseY === -3.6 &&
        component.edgeGrinding !== false,
    ),
);
assert.equal(
  island.components.some(
    (component) =>
      component.nm === "shallow tropical ocean" ||
      component.nm === "deep water death",
  ),
  false,
);

const jungle = levels.get("JUNGLE_GATE_RUN_LEVEL");
assert.equal(
  jungle.ledgeAssist,
  1,
  "Jungle Gate must opt into the full level-local ledge recovery envelope",
);
assert.equal(count(jungle, "checkpoint"), 15);
assert.deepEqual(jungle.components.filter(c=>c.t==='checkpoint').map(c=>c.p),gateCheckpoints.map(p=>[...p]));
assert.equal(count(jungle, 'rail'), 8);
assert.equal(count(jungle, 'vertramp'), 55);
assert.ok(jungle.components.filter(c => c.t === 'vertramp').every(c => c.sideOn && c.vkind === 'half'));
assert.ok(jungle.components.some(c => c.t === 'camnode' && c.cameraView && c.cameraTelephoto));
for (const deck of gateDecks) {
  const platform=jungle.components.find(c=>c.t==='platform'&&c.nm===deck.name);
  assert.ok(platform, `Missing Ancient Gates receiver ${deck.name}`);
  const [a, b, y] = [platform.p[0] - platform.s[0] / 2, platform.p[0] + platform.s[0] / 2, platform.p[1] + platform.s[1] / 2];
  assert.ok(Math.abs(a - deck.a) < 1e-6 && Math.abs(b - deck.b) < 1e-6 && Math.abs(y - deck.y) < 1e-6,
    `Receiving geometry changed: ${deck.name}`);
  assert.notEqual(platform.edgeGrinding,false);
}
assert.equal(jungle.components.find(c => c.t === 'gate').p[0], 2355.2);

const thornSource = readFileSync(path.join(root, "src/proceduralThorns.ts"), "utf8");
for (const literal of [
  "createProceduralThornCluster",
  "new THREE.TubeGeometry",
  "THREE.AdditiveBlending",
  "TAU * timeSeconds) / 2.4",
  "core.emissiveIntensity = 1 + wave",
]) {
  assert.ok(thornSource.includes(literal), `procedural thorn contract missing: ${literal}`);
}

const registry = readFileSync(path.join(root, "src/levels/unity-ports.ts"), "utf8");
for (const id of [
  "coastal-street-run",
  "jungle-gate-run",
]) {
  assert.ok(registry.includes(`id: "${id}"`), `Unity port registry missing ${id}`);
}
assert.equal(
  registry.includes('id: "beachside-run"'),
  false,
  "Beachside must merge into the exact Unity Beachfront menu level",
);
assert.equal(registry.includes('id: "island-hopper"'),false,'Island Hopper must only be registered through the combined beach');

console.log(
  "Validated four Unity ports: source boardwalks, Coastal road/town/ocean/actors, Island ocean/foam/shelves, Jungle Gate and shared procedural thorns.",
);
