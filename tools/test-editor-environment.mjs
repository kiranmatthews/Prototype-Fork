import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import * as THREE from 'three';

class Element {
  children = []; listeners = {}; value = ''; textContent = '';
  constructor(tag) { this.tagName = tag; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  attributes = {};
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  blur() {}
}
const exports = {};
const code = ts.transpileModule(await readFile(new URL('../src/editorEnvironment.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const atmosphereExports = {};
const atmosphereCode = ts.transpileModule(await readFile(new URL('../src/levelAtmosphere.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const nightworksShapes = JSON.parse(await readFile(new URL('../src/nightworksShapes.json', import.meta.url), 'utf8'));
new Function('exports', 'require', atmosphereCode)(atmosphereExports, name => {
  if (name === './nightworksRocks') return { isNightworksSurface: kind => !!kind && Object.hasOwn(nightworksShapes, kind) };
  assert.equal(name, 'three'); return THREE;
});
const modules = { three: THREE, './level': {},  './levelAtmosphere': atmosphereExports, './audio': {}, './puffs': {}, './tuning': {TUNING:{camDist:6,camHeight:4,camPitch:23,camFov:50,camAirLift:.15}} };
for (const file of ['buriedCharges', 'minefields', 'editorMinefields', 'editorCourseCamera', 'editorGoals', 'roadLight', 'boulderCameraRun', 'boulderChase', 'editorCoursePath', 'editorChase', 'kiteTow', 'kiteRoute', 'editorKite', 'crateDimensions',
    'downhill/course', 'downhill/traffic', 'downhill/road', 'editorDownhill','coursePath','editorPaths','editorRailForks']) {
  const compiled = ts.transpileModule(await readFile(new URL('../src/' + file + '.ts', import.meta.url), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = modules['./' + file] = {};
  new Function('exports', 'require', compiled)(mod, name => {
    if (file.startsWith('downhill/')) name = name.startsWith('../') ? name.slice(1) : './downhill/'+name.slice(2);
    assert.ok(name in modules, name);
    return modules[name];
  });
}
new Function('exports', 'document', 'require', code)(exports, { createElement: tag => new Element(tag) }, name => {
  if (name in modules) return modules[name];
  if (name === './campaign') return {defaultStartWarpPad: id => id === 'campaign-test',
    resolveMedalTimes: (_id, d) => d.medalTimes ?? {gold:60,silver:69,bronze:78}};
  assert.equal(name, './levelAtmosphere'); return atmosphereExports;
});
const { EditorEnvironment, straightenOceanShoreline, portableCourseCopy } = exports;
let data = { v: 1, name: 'Environment regression', spawn: [0, 1, 0], killY: -30, components: [{ t: 'gate', p: [0, 0, -20] }] };
const clone = value => JSON.parse(JSON.stringify(value));
const history = [];
let last = clone(data);
let env, selected=[];
let levelId = "environment-test";
const commits = () => { history.push(last); last = clone(data); env.sync(); };
env = new EditorEnvironment({
  data: () => data,
  levelId: () => levelId,
  cameraFocus: () => [12, 3, -25],
  forkActions: {
    selected: () => selected.slice(), show: ids => {selected=ids;},
    apply: change => {
      data=modules['./editorRailForks'].railForkDraft(data,change,()=>false);
      commits();
      return true;
    },
  },
  road: () => data.downhill ? new modules['./downhill/road'].DownhillRoad(
    data.components.filter(c=>c.t==='camnode').map(c=>({x:c.p[0],y:c.p[1],z:c.p[2]})),data.downhill) : null,
  addRoad: fromSelection => {
    const {downhillDraft,writeDownhill} = modules['./editorDownhill'];
    writeDownhill(data,downhillDraft(data,fromSelection ? {fromSelection:true} : {halfWidth:5},
      () => [[0,1,0],[0,0,-160]]));
    commits();
  },
  focus: point => assert.ok(point.every(Number.isFinite)),
  commit: commits,
  number(label, get, set) {
    const row = new Element('number'); row.textContent = label; row.get = get;
    row.edit = value => { set(value); commits(); }; return row;
  },
});
const button = label => {
  const found = env.element.children.find(e => e.tagName === 'button' && e.textContent === label);
  assert.ok(found, `button ${label}`); found.listeners.click();
};
const edit = (label, value) => {
  const row = env.element.children.find(e => e.tagName === 'number' && e.textContent === label);
  assert.ok(row, `field ${label}`); row.edit(value); assert.equal(row.get(), value);
};
button('add ocean at focus');
assert.equal(data.ocean.geometryVersion, 2, 'new oceans need canonical editor coordinates');
edit('ocean y', -2); edit('ocean yaw °', 45); edit('ocean width', 90);
assert.deepEqual(data.ocean.p, [12, -2, -25]);
button('add sand at focus');
edit('sand width', 22); edit('sand y', 8); edit('sand yaw °', 90);
button('add sand at focus');
edit('sand x', -10);
assert.equal(data.unitySand[0].p[0], 12, 'editing one patch must not move another');
button('remove sand patch');
assert.equal(data.unitySand.length, 1);
button('add foam at focus');
edit('foam y', -2); edit('foam half width', 9); edit('foam yaw °', 90);
assert.ok(Math.abs(data.shoreFoam[0].right[2] + 1) < 1e-8);
assert.ok(Math.abs(data.shoreFoam[0].forward[0] - 1) < 1e-8);
button('edit shoreline nodes');
edit('ocean length', 200);
assert.deepEqual(data.ocean.shore.map(p => p[1]), [100, -100]);
edit('shore local x', 3); edit('shore normal °', 90);
button('insert shore node'); assert.equal(data.ocean.shore.length, 3);
button('remove shore node'); assert.equal(data.ocean.shore.length, 2);
button('use straight shoreline'); assert.equal(data.ocean.shore, undefined);
const beforeRemove = clone(data);
button('remove ocean'); button('remove sand patch'); button('remove foam ring');
assert.equal(data.ocean, undefined); assert.equal(data.unitySand, undefined); assert.equal(data.shoreFoam, undefined);
assert.deepEqual(data.components, beforeRemove.components, 'environment edits must preserve gameplay components');
data = beforeRemove; env.render();
for (const row of env.element.children.filter(e => e.get)) assert.ok(Number.isFinite(row.get()), 'undo must bind fields to restored data');
data = clone(history[0]); env.sync();
assert.ok(!env.element.children.some(e => e.textContent === 'ocean width'), 'reset must remove stale fields');
// Scalar/select changes do not alter the form's structure, but must still
// follow restored or canonicalized data instead of retaining render defaults.
const select = label => env.element.children.flatMap(row => [row,...row.children]).find(input => input.attributes?.['aria-label'] === label);
const choose = (label, value) => {
  const field = select(label);
  assert.ok(field, label);
  field.value = value;
  field.listeners.change();
};
{
  const original = clone(data);
  data.components.push(...[-3,3,6,9].map(x=>({t:'rail',p:[x,2,-9],len:8})));
  selected=[1,2];
  button('fork selected rails');
  const read=()=>modules['./editorRailForks'].readRailForks(data);
  assert.deepEqual(read().forks[0].paths,[[1],[2]]);
  edit('split z',-1);
  edit('merge z',-19);
  assert.equal(read().forks[0].from[2],-1);
  assert.equal(read().forks[0].to[2],-19);
  selected=[3];
  button('add selected branch');
  assert.deepEqual(read().forks[0].paths,[[1],[2],[3]]);
  selected=[4,3];
  button('use selection for branch');
  assert.deepEqual(read().forks[0].paths[2],[4,3]);
  selected=[];
  button('show branch rails');
  assert.deepEqual(selected,[4,3]);
  button('fit fork to rails');
  assert.ok(read().forks[0].from[2]>-5 && read().forks[0].to[2]<-13);
  button('remove branch');
  assert.deepEqual(read().forks[0].paths,[[1],[2]]);
  button('unlink fork');
  assert.equal(read(),null);
  assert.equal(data.components.length,5);
  data=original;
  env.sync();
  console.log('PASS rail fork creation, junctions, branch order, refit and unlink without deleting rails');
}
{
  const original = clone(data);
  const {validDownhill}=modules['./downhill/road'];
  button('use selection for road');
  assert.equal(data.components.filter(c=>c.t==='camnode').length,3);
  edit('road half width (m)',6);
  choose('road surface','dirt');
  choose('earth colour','#a35926');
  choose('allow manuals','on');
  choose('fatal edges','on');
  choose('frame launches','on');
  choose('help on bends','on');
  edit('help ends (m)',120);
  edit('full help until (m)',30);
  button('add golf cart');
  edit('meet at (m)',80);
  edit('cart speed (m/s)',10);
  choose('cart direction','down');
  choose('cart lane','custom');
  edit('metres right',3);
  button('add rockfall');
  edit('meet at (m)',115);
  choose('fall from','left');
  button('add road cones');
  edit('meet at (m)',130);
  choose('close side','right');
  edit('cone stretch (m)',23);
  button('focus meeting');
  assert.deepEqual(data.downhill.traffic,[
    {kind:'cart',at:80,speed:10,way:'down',lane:3},
    {kind:'stones',at:115,from:-1},
    {kind:'cones',at:130,side:1,length:23}
  ]);
  assert.equal(data.downhill.earth,'#a35926');
  assert.deepEqual(data.downhill.forgiving,[30,120]);
  assert.ok(data.downhill.fatalEdges && data.downhill.frameLaunches && data.downhill.manuals);
  button('add free skate area');
  edit('area x',9);
  edit('area depth',10);
  assert.deepEqual(data.downhill.freeSkate,[[3,-30,15,-20]]);
  assert.ok(validDownhill(data.downhill));
  choose('traffic','0');
  button('place on road here');
  assert.equal(data.downhill.traffic[0].at,25);
  choose('obstacle','cones');
  assert.equal(data.downhill.traffic[0].kind,'cones');
  button('remove obstacle');
  button('remove free skate area');
  button('remove downhill road');
  assert.equal(data.downhill,undefined);
  assert.equal(data.components.filter(c=>c.t==='camnode').length,3);
  data=original;
  env.sync();
  console.log('PASS downhill lane creation, rules, cart lanes, cone stretches, rockfalls and free skate areas');
}
{
  const {validKiteRoute} = modules['./kiteRoute'];
  button('add kite route');
  assert.ok(data.kiteTow && validKiteRoute(data.kiteRoute));
  edit('pickup at (m)',4);
  edit('release at (m)',18);
  edit('kite wind',.15);
  edit('fall below (m)',10);
  choose('wait for beat','on');
  edit('beat interval (s)',3);
  edit('launch offset (s)',1);
  button('insert kite node');
  assert.equal(data.kiteRoute.path.length,3);
  edit('kite node x',1);
  button('focus kite node');
  button('remove kite node');
  assert.equal(data.kiteRoute.path.length,2);
  button('focus pickup');
  button('focus release');
  button('add flight');
  edit('flight from (m)',5);
  edit('flight to (m)',15);
  edit('flight rope (m)',12);
  edit('flight swing °',65);
  button('focus flight');
  edit('cruise (m/s)',18);
  button('add speed key');
  edit('speed at (m)',14);
  edit('cruise (m/s)',22);
  assert.deepEqual(data.kiteRoute.speeds,[[0,18],[14,22]]);
  assert.deepEqual(data.kiteRoute.flights,[{at:[5,15],rope:12,swing:65}]);
  assert.deepEqual(data.kiteRoute.pulse,[3,1]);
  assert.ok(validKiteRoute(data.kiteRoute));
  const kept=clone(data);
  button('remove flight');
  assert.equal(data.kiteRoute.flights,undefined);
  choose('speed key','0');
  button('remove speed key');
  assert.deepEqual(data.kiteRoute.speeds,[[14,22]]);
  button('remove speed key');
  assert.equal(data.kiteRoute.speeds,undefined);
  choose('kite start','spawn');
  assert.equal(data.kiteRoute.pulse,undefined);
  assert.equal(data.kiteRoute.pickup,undefined);
  data=clone(kept);
  env.sync();
  edit('flight rope (m)',9);
  assert.equal(data.kiteRoute.flights[0].rope,9);
  assert.equal(kept.kiteRoute.flights[0].rope,12);
  button('remove kite');
  assert.equal(data.kiteTow,undefined);
  button('straight tow from spawn');
  assert.ok(data.kiteTow && !data.kiteRoute);
  button('remove kite');
  console.log('PASS kite path, mooring, launch beat, flight sections, speed keys and document replacement');
}
button('add chase');
const {validBoulderChase} = modules['./boulderChase'];
assert.ok(validBoulderChase(data.boulderChase));
edit('rock radius (m)',3);
edit('chase speed (m/s)',7);
choose('opening drop','on');
assert.ok(data.boulderChase.openingDrop);
button('insert chase node');
assert.equal(data.boulderChase.path.length,3);
button('remove chase node');
assert.equal(data.boulderChase.path.length,2);
data.boulderChase.path[1][2] = -245;
env.sync();
choose('pace per run','on');
button('add refuge');
assert.equal(data.boulderChase.paces.length,2);
assert.ok(validBoulderChase(data.boulderChase));
choose('run','1');
edit('run speed (m/s)',11);
assert.deepEqual(data.boulderChase.paces,[7,11]);
button('remove refuge');
assert.equal(data.boulderChase.shelters,undefined);
assert.ok(validBoulderChase(data.boulderChase));
button('remove chase');
assert.equal(data.boulderChase,undefined);
assert.equal(select('beginner rules').value,'off');
choose('beginner rules','on');
assert.equal(data.gentle,true);
choose('beginner rules','off');
assert.equal(data.gentle,undefined);
assert.equal(select('exit goal').value,'standard');
choose('exit goal','archive');
assert.equal(data.crystalTrials,'archive');
data.components.push({t:'crystal',p:[0,0,-8]},{t:'crystal',p:[0,0,-10]});
env.sync();
assert.deepEqual(select('exit goal').children.map(o=>o.value),['challenge','archive']);
choose('exit goal','challenge');
assert.equal(data.crystalTrials,'challenge');
data.components.pop(); env.sync();
choose('exit goal','standard');
assert.equal(data.crystalTrials,undefined);
data.components.pop(); env.sync();
assert.equal(select('custom framing').value,'off');
assert.equal(select('hold takeoff height'),undefined);
assert.equal(data.cameraRig,undefined);
choose('custom framing','on');
assert.equal(data.cameraRig.camDist,6);
edit('camera height (m)',7.5);
edit('field of view °',60);
choose('hold takeoff height','on');
edit('look ahead (m)',4);
choose('custom jump follow','on');
edit('follow jump 0–1',0);
choose('trampoline view','on');
edit('side tilt °',27);
edit('minimum view 0–1',.5);
const framing = clone(data);
assert.deepEqual(data.cameraRig,{camDist:6,camHeight:7.5,camPitch:23,camFov:60,holdJumpHeight:true});
assert.deepEqual(data.trampolineCamera,{weight:.5,sideTilt:27});
assert.equal(data.cameraAirLift,0);
assert.equal(data.cameraLookAhead,4);
assert.equal(modules['./tuning'].TUNING.camHeight,4,'a course may not replace the global tuner');
const clearCamera = () => {
  for (const key of ['custom framing','trampoline view','custom jump follow']) choose(key,'off');
  edit('look ahead (m)',0);
  for (const key of ['cameraRig','trampolineCamera','cameraAirLift','cameraLookAhead']) assert.ok(!(key in data));
};
clearCamera();
data = framing; env.sync();
assert.equal(select('hold takeoff height').value,'on');
assert.equal(select('custom jump follow').value,'on');
clearCamera();
assert.equal(select('start on board').value, 'off');
assert.equal(select('arrival pad at spawn').value, 'off');
choose('arrival pad at spawn','on');
assert.equal(data.startWarpPad,true);
choose('arrival pad at spawn','off');
assert.equal(data.startWarpPad,undefined);
assert.equal(portableCourseCopy(data,levelId),data);
levelId='campaign-test'; env.sync();
assert.equal(select('arrival pad at spawn').value,'on');
const exported = portableCourseCopy(data,levelId);
assert.equal(exported.startWarpPad,true);
assert.equal(data.startWarpPad,undefined,'opening or exporting must leave the campaign source clean');
assert.equal(exports.courseSettings(exported,'personal-import').startWarpPad,true);
for(const excluded of [{hudMode:'hub'},{hudMode:'bonus'},{skatepark:true},{encounter:'hank'}])
  assert.equal(portableCourseCopy({...data,...excluded},levelId).startWarpPad,undefined);
choose('arrival pad at spawn','off');
assert.equal(data.startWarpPad,false);
assert.equal(portableCourseCopy(data,levelId).startWarpPad,false,'an explicit opt-out must travel with the copy');
choose('arrival pad at spawn','on');
assert.equal(data.startWarpPad,undefined);
levelId='environment-test'; env.sync();
choose('end void falls','on');
edit('fall limit (m)',15);
assert.equal(data.fallRecoveryDrop,15);
choose('end void falls','off');
assert.ok(!env.element.children.some(e => e.textContent === 'fall limit (m)'));
assert.equal(data.fallRecoveryDrop,undefined);
choose('soft landing marker','on');
assert.equal(data.landingMark,'pool');
choose('soft landing marker','off');
assert.equal(data.landingMark,undefined);
choose('repeat vertically','on');
edit('wrap height',64); edit('wrap bottom y',-28);
choose('spring camera','on');
choose('rotate copies','on');
edit('turn per copy °',-25); edit('turn centre x',10); edit('turn centre z',-15);
assert.deepEqual(data.verticalLoop,{minY:-28,height:64,launchCamera:true,twist:{degrees:-25,center:[10,-15]}});
assert.equal(select('end void falls'),undefined);
choose('rotate copies','off');
assert.equal(data.verticalLoop.twist,undefined);
data = clone(history.at(-1)); env.sync();
assert.equal(select('rotate copies').value,'on');
choose('repeat vertically','off');
assert.equal(data.verticalLoop,undefined);
assert.equal(select('end void falls').value,'off');
assert.equal(select('automatic ledge grabs').value, 'on');
assert.equal(select('wall plants').value, 'on');
choose('wall plants','off');
choose('automatic ledge grabs','off');
choose('start on board','on');
assert.equal(data.wallPlants,false);
assert.equal(data.ledgeGrabs,false);
assert.equal(data.alwaysSkate,true);
button('add board at focus');
assert.deepEqual(data.lostBoard,[12,3,-25]);
edit('board x',-5);
edit('board y',2);
edit('board z',-9);
assert.deepEqual(data.lostBoard,[-5,2,-9]);
button('focus board');
button('move board to focus');
assert.deepEqual(data.lostBoard,[12,3,-25]);
button('remove board pickup');
assert.equal(data.lostBoard,undefined);
assert.equal(select('start on board').value,'on');
choose('bail on huge spring drops','off');
assert.equal(data.hugeDropBail,false);
choose('bail on huge spring drops','on');
assert.equal(data.hugeDropBail,undefined);
choose('wall plants','on');
choose('automatic ledge grabs','on');
choose('start on board','off');
assert.equal(data.wallPlants,undefined);
assert.equal(data.ledgeGrabs,undefined);
assert.equal(data.alwaysSkate,undefined);
data.skatepark=true;
env.sync();
assert.equal(select('start on board').value,'on');
choose('start on board','off');
assert.equal(data.alwaysSkate,false);
delete data.skatepark;
delete data.alwaysSkate;
data.hudMode = 'bonus'; data.jungleAtmosphere = true; env.sync();
assert.equal(select('collection HUD').value, 'bonus');
assert.equal(select('jungle atmosphere').value, 'on');
data = { ...data, hudMode: 'standard', jungleAtmosphere: false }; env.sync();
assert.equal(select('collection HUD').value, 'standard');
assert.equal(select('jungle atmosphere').value, 'off');
data.components = [{ t: 'worldmap', p: [0, 0, 0] }]; env.sync();
assert.ok(!env.element.children.some(e => e.textContent === 'add ocean at focus'), 'map editor must not offer an invalid second ocean');
for (const shore of [[[0, 0, 1, 0], [2, 2, 1, 0], [0, 0, 1, 0]], [[0, 0, 1, 0], [0, .5, 1, 0]]]) {
  const ocean = { geometryVersion: 2, p: [1, 2, 3], length: 20, width: 20, seaward: 1, shore };
  const before = clone(ocean);
  assert.equal(straightenOceanShoreline(ocean), false, 'closed/short shoreline has no legal straight chord');
  assert.deepEqual(ocean, before, 'failed straightening must not mutate the ocean');
}
data = { v: 1, name: 'Atmosphere controls', spawn: [0, 1, 0], killY: -30, components: [{ t: 'gate', p: [0, 0, -20] }] };
env.render();
assert.equal(select('atmosphere settings').value, 'level defaults');
const beforeDefault = clone(data); env.sync(); assert.deepEqual(data, beforeDefault, 'inspection materialized atmosphere defaults');
choose('atmosphere settings', 'custom');
assert.ok(data.atmosphere);
const numberValues = { fogNear: 100, fogFar: 650, ambientIntensity: 1.125, sunIntensity: 2.25, fillIntensity: .75,
  shadowStrength: .4, drawDistance: 800, fallbackSunU: .321, fallbackSunV: .654 };
for (const [key, value] of Object.entries(numberValues)) {
  edit(atmosphereExports.ATMOSPHERE_NUMBERS[key].label, value);
  assert.equal(data.atmosphere[key], value, `numeric atmosphere control ${key} has no authored value`);
}
for (const [key, label] of Object.entries(atmosphereExports.ATMOSPHERE_COLORS)) {
  choose(label, '#123abc'); assert.equal(data.atmosphere[key], '#123abc', `color control ${key} has no authored value`);
}
choose('backdrop', 'fog'); assert.equal(data.atmosphere.backdrop, 'fog');
choose('scene fog', 'off'); assert.equal(data.atmosphere.fogEnabled, false);
choose('fallback stars', 'on'); assert.equal(data.atmosphere.fallbackStars, true);
choose('fallback sun', 'off'); assert.equal(data.atmosphere.fallbackSunColor, null);
assert.ok(!env.element.children.some(row => row.textContent === 'fallback sun vertical'), 'hidden sun left misleading numeric controls');
choose('fallback sun', 'on'); assert.ok(data.atmosphere.fallbackSunColor);
const rawIntensity = 1.7050000000000002;
data.atmosphere.sunIntensity = rawIntensity;
data.atmosphere.ambientSky = [.123456789012345, .456789012345678, .789012345678901];
const precise = clone(data), historyCount = history.length; env.render(); env.sync();
const intensity = env.element.children.find(row => row.textContent === 'sun intensity');
assert.equal(intensity.get(), 1.705, 'numeric atmosphere display exposes floating-point tails');
assert.deepEqual(data, precise, 'formatting mutated captured precision');
const sameColor = select('ambient sky'); sameColor.listeners.change();
assert.deepEqual(data, precise, 'opening the color picker quantized a captured linear color');
assert.equal(history.length, historyCount, 'no-op color/display inspection committed an edit');
choose('scene fog', 'on'); data = clone(history.at(-1)); env.sync();
assert.equal(select('scene fog').value, 'off', 'history restoration left a stale atmosphere selection');
choose('atmosphere settings', 'level defaults'); assert.equal(data.atmosphere, undefined);
assert.ok(!env.element.children.some(row => row.textContent === 'sun intensity'));
levelId = 'sky'; delete data.keepPlayFog; env.render();
assert.equal(select('keep authored fog').value, 'on', 'legacy Sky default is invisible in the inspector');
choose('keep authored fog', 'off'); assert.equal(data.keepPlayFog, false);
levelId = 'ordinary'; data.jungleAtmosphere = true; delete data.keepPlayFog; env.render();
assert.equal(select('keep authored fog').value, 'on', 'Jungle default is invisible in the inspector');
choose('keep authored fog', 'off'); assert.equal(data.keepPlayFog, false);
delete data.jungleAtmosphere; delete data.keepPlayFog;
data.sky = 'night'; data.components = [{t:'platform',dkind:'nightplateau',p:[0,-3,0],s:[8,6,8]},{t:'gate',p:[0,0,-20]}];
env.render();
assert.equal(select('keep authored fog').value, 'on', 'Nightworks inherited material fog is invisible in the inspector');
const nightBefore = clone(data);
choose('atmosphere settings', 'custom');
assert.equal(data.atmosphere.fogNear, 18); assert.equal(data.atmosphere.fogFar, 88);
assert.equal(data.atmosphere.ambientIntensity, .46); assert.equal(data.atmosphere.sunIntensity, .82 * .26);
assert.deepEqual(atmosphereExports.resolveDataAtmosphere(data), atmosphereExports.resolveDataAtmosphere(nightBefore),
  'enabling custom atmosphere changed inherited Nightworks appearance');
choose('keep authored fog', 'off'); assert.equal(data.keepPlayFog, false);
console.log('PASS atmosphere controls, effective defaults, bounded fields, fallback visibility, precise display and history rebinding');
const selectList = (label, index) => {
  const input = env.element.children.find(e => e.attributes['aria-label'] === label);
  assert.ok(input, label);
  input.value = String(index); input.listeners.change();
};
button('add pressure field');
button('add safe circle'); edit('circle radius', 1.5); edit('circle x', 14);
button('add safe circle'); edit('circle z', -26);
button('add safe rectangle'); edit('rectangle depth', 3);
edit('field x', 16); edit('field z', -20); edit('field width', 18);
const safety = clone(data.minefields[0]);
assert.deepEqual(safety.spots, [[18, -20, 1.5], [16, -21, 1]]);
assert.deepEqual(safety.rectangles, [[16,-20,2,3]]);
selectList('Safe circle',0);
button('remove circle');
assert.deepEqual(data.minefields[0].spots, [[16,-21,1]]);
data = clone(history.at(-1)); env.sync();
assert.deepEqual(data.minefields[0], safety);
button('add explosive plate');
choose('charge type','nitro');
choose('plate cover','leaves');
edit('field y', 5);
edit('plate depth', 4);
edit('patch ID · 0 off', 3); edit('wake m · 0 off', 2);
edit('fuse s', 2.2); edit('landing s', .25);
edit('chain delay s', .2); edit('blast radius', 3); edit('shove radius', 1); edit('stride m · 0 off', 4);
button('add charge here'); edit('charge z', -35);
choose('plate cover','point');
assert.equal(data.minefields[1].charges[1].plate, undefined);
choose('charge type','dud');
assert.ok(data.minefields[1].charges[1].plate);
selectList('Charge',0);
assert.equal(select('charge type').value,'nitro');
assert.deepEqual(data.minefields[1].charges[0], {
  p:[12,5,-25], kind:'nitro', plate:[2.4,4], cover:'leaves', show:.35, patch:3, wake:2,
});
choose('charge type','dud');
assert.equal(data.minefields[1].charges[0].patch,undefined);
assert.equal(data.minefields[1].charges[0].wake,undefined);
assert.ok(modules['./minefields'].validMinefields(data.minefields));
button('remove charge');
assert.equal(data.minefields[1].charges[0].p[2], -35);
selectList('Minefield',0);
assert.deepEqual(data.minefields[0], safety);
data.components.push({ t:'rail', p:[0,1,0], len:4, minefieldTrap: safety.id });
env.sync();
assert.ok(!env.element.children.some(e => e.textContent === 'remove field'));
data.components.pop(); env.sync();
button('remove field'); button('remove field');
assert.equal(data.minefields,undefined);
console.log('PASS pressure and buried field controls, safe areas, plates, charges, wiring and undo');
console.log('PASS environment add/move/resize/rotate/remove, independent patch selection, undo/reset bindings, live choices, map ownership and safe shoreline conversion');
