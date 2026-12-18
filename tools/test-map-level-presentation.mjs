import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/mapLevelPresentation.ts', import.meta.url), 'utf8');
// Exercise the dependency-free transition and clock without constructing the
// renderer-owned presentation (its actual GPU path is browser-smoke-tested).
const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2020 } }).outputText.replace(/^import .*;\n/gm, '');
const { MapDeckFlip, MapLevelPresentation, MAP_DECK_FLIP_SECONDS: duration, mapTrialTime } = await import(`data:text/javascript;base64,${Buffer.from(output).toString('base64')}`);
// Match the default English catalog for keys and labels in this canvas fixture.
globalThis.t = globalThis.label = text => text;
globalThis.getLanguage = () => 'en';
globalThis.TIME_MEDALS = ['gold', 'silver', 'bronze'];
globalThis.TIME_MEDAL_COLORS = {gold: 0xf8c64e, silver: 0xc6d5e2, bronze: 0xc98246};
globalThis.setTimeMedalTier = () => {};
globalThis.COLOURED_GEMS = {yellow:{tint:0xffff00}};
for(const earned of [false,true]){
  const sockets=[],tints=[];
  const ctx=new Proxy({ellipse:(x,y)=>sockets.push([x,y])},{get:(obj,key)=>obj[key]??(()=>{})});
  MapLevelPresentation.prototype.paint.call({rewards:[{},{},{},{traverse:fn=>fn({material:{userData:{collectibleProfile:'colouredCrystal'},color:{setHex:value=>tints.push(value)}}})}],faceTexture:{image:{getContext:()=>ctx}},boardSettings:{value:{}},rooAtlas:{draw:()=>true},paintTrial:()=>{}},
    {name:'Dusty Road',earned:[false,false,false,earned],colouredGem:'yellow'});
  assert.equal(sockets.length,4,'Dusty Road needs a fourth socket even before discovery');
  assert.equal(sockets[0][0]+sockets[3][0],1536,'Four rewards must remain centred');
  assert.ok(sockets.every(([x])=>x>109&&x<1536-109),'Reward wells escape the board');
  assert.deepEqual(tints,[0xffff00]);
}
for(const allowsCrystal of [true,false]){
  const sockets=[];
  const ctx=new Proxy({ellipse:(x,y)=>sockets.push([x,y])},{get:(obj,key)=>obj[key]??(()=>{})});
  MapLevelPresentation.prototype.paint.call({rewards:[{},{},{}],faceTexture:{image:{getContext:()=>ctx}},boardSettings:{value:{}},rooAtlas:{draw:()=>true},paintTrial:()=>{}},
    {name:'Secret course',earned:[false,false,false],allowsCrystal});
  assert.equal(sockets.length,allowsCrystal?3:2,'Secret map card must have no crystal socket');
  if(!allowsCrystal)assert.ok(Math.abs(sockets[0][0]+sockets[1][0]-1536)<.01,'Gem and medal sockets must remain centred');
}
// Boss, cup and planned cards print their status or cup line and no reward sockets, even with
// every reward flag set; their raised reward models stay hidden too.
for (const card of [{status:'BOSS FIGHT'},{status:'BOSS DEFEATED'},{status:'COMING SOON'},{competition:true,cup:false},{competition:true,cup:true}]) {
  const sockets=[],texts=[];
  const ctx=new Proxy({ellipse:(x,y)=>sockets.push([x,y]),fillText:text=>texts.push(text)},{get:(obj,key)=>obj[key]??(()=>{})});
  MapLevelPresentation.prototype.paint.call({rewards:[{},{},{}],faceTexture:{image:{getContext:()=>ctx}},boardSettings:{value:{}},rooAtlas:{draw:()=>true},paintTrial:()=>{}},
    {name:'Boss slot',earned:[true,true,true],allowsCrystal:false,...card});
  assert.equal(sockets.length,0,`boss, cup and planned cards print no reward sockets: ${JSON.stringify(card)}`);
  assert.deepEqual(texts,[card.status ?? (card.cup ? '🏆 {cup} EARNED' : '3 RUNS · FINISH 1ST')],'the card prints its status or cup line instead');
}
assert.match(source,/pivot\.visible = !data\.status && !data\.competition/,'raised reward models must stay hidden on boss, cup and planned cards');
for (const [medal, expected] of [[null, 0], ['bronze', 1], ['silver', 2], ['gold', 3]]) for (const times of [[], [59.12], [59.12, 62.34, 70.56]]) {
  const labels = [];
  const ctx = new Proxy({ fillText: text => labels.push(text) }, {get: (obj, key) => obj[key] ?? (() => {})});
  const trialTexture = {image: {width: 768, height: 800, getContext: () => ctx}};
  MapLevelPresentation.prototype.paintTrial.call({trialTexture}, {medal, times, targets: {gold:60, silver:69, bronze:78}});
  assert.deepEqual(labels.filter(label => ['GOLD','SILVER','BRONZE'].includes(label)), ['GOLD','SILVER','BRONZE']);
  assert.equal(labels.filter(label => label === 'EARNED').length, expected);
  assert.deepEqual(labels.slice(0, 8), ['TIME TRIAL', 'YOUR BEST TIMES', '1ST', mapTrialTime(times[0]), '2ND', mapTrialTime(times[1]), '3RD', mapTrialTime(times[2])], 'medals hid or replaced personal records');
  assert.equal(labels.length, 15, 'three ranked records plus three medal rows');
}
const data = key => ({ key, name: key, earned: [false, false, false], trialUnlocked: false, times: [], target: 60 });
const flip = new MapDeckFlip();
flip.select(data('a')); assert.equal(flip.active, false);
flip.select(data('b')); assert.equal(flip.active, true);
flip.step(duration * .49); assert.equal(flip.shown.key, 'a', 'printing changed while still facing the player');
flip.step(duration * .02); assert.equal(flip.shown.key, 'b', 'hidden-face swap missed');
flip.select(data('c')); flip.step(duration * .5);
assert.equal(flip.shown.key, 'b', 'late input snapped the visible printing');
assert.equal(flip.active, true, 'late input needs its own reveal');
flip.step(duration); assert.equal(flip.shown.key, 'c'); assert.equal(flip.active, false);
flip.select({ ...data('c'), earned: [true, false, false] });
assert.equal(flip.active, false, 'progress refresh restarted the selection animation');
assert.equal(flip.shown.earned[0], true);
flip.select(data('d')); flip.step(-1); assert.equal(flip.phase, 0);
flip.select(data('a'), true); assert.equal(flip.active, false); assert.equal(flip.shown.key, 'a');
assert.equal(mapTrialTime(65.8), '1:05.80');
assert.equal(mapTrialTime(59.999), '0:59.99');
assert.equal(mapTrialTime(undefined), '—:——.——');
assert.equal(mapTrialTime(NaN), '—:——.——');
for (const factory of ['createSkateboardPresentation(', 'Level.crystalMesh()', 'Level.gemMesh()', 'Level.timeRelicMesh()']) assert.ok(source.includes(factory), `missing game-owned asset: ${factory}`);
assert.doesNotMatch(source, /COMBO_GEM_TINT/, 'retired compulsory combo slot returned to the map');
assert.doesNotMatch(source, /new THREE.WebGLRenderer/, 'map cards must share the existing renderer');
const ui = await readFile(new URL('../src/worldMapUI.ts', import.meta.url), 'utf8');
assert.match(ui, /Your best times:.*mapTrialTime\(times\[i\]\)/, 'accessible map records omitted personal times');
assert.match(ui, /this\.presentation\.select\(\{[^}]*\bstatus\b/, 'boss and planned map decks lost their BOSS FIGHT / COMING SOON status');
assert.match(ui, /if \(status\) \{\s*this\.collectibleRow\.replaceChildren\(\);/, 'the accessible map row lists sockets on a boss or planned slot');
assert.match(source, /earned \? t\('EARNED'\) : mapTrialTime\(targets\[tier\]\)/, 'earned medals replace obsolete target times');
assert.match(source, /renderer\.setRenderTarget\(oldTarget, oldFace, oldMip\)/);
assert.match(source, /renderer\.setScissorTest\(scissorTest\); renderer\.autoClear = autoClear/);
const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
assert.match(main, /worldMapUI\?\.draw\(context.renderer, dt, size, context.target\);\s*gameInterface.draw/, '3D cards must be before CRT and touch/cursor ink');
assert.match(main, /worldMapUI\?\.draw\(renderer, dt\);\s*if \(!showHud\) return/, 'lite needs map geometry even with gameplay HUD hidden');
console.log('Validated map deck hidden-face swaps, queued navigation, clock formatting, asset reuse and CRT routing.');
