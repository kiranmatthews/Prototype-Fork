import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { runInThisContext } from 'node:vm';
import { createServer } from 'vite';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Gameplay regression only. Deliberate 404 responses exercise a pending/failed
// art load without making model availability, appearance or animation QA claims.
const harness = await readFile(new URL('./validate-editor-roundtrip.mjs', import.meta.url), 'utf8');
runInThisContext(harness.slice(harness.indexOf('function installHeadlessDom()'),
  harness.indexOf('\nfunction round(')) + '\ninstallHeadlessDom();');
const server = await createServer({ logLevel: 'silent', appType: 'custom', server: { middlewareMode: true, watch: null } });
const levels = [];
const originalLoadAsync = GLTFLoader.prototype.loadAsync;
const realAssets = process.argv.includes('--assets');
const availableKinds = new Set(realAssets ? (await readdir(new URL('../public/enemies/', import.meta.url)))
  .filter(name => name.endsWith('.glb')).map(name => name.slice(0, -4)) : []);
if (realAssets) {
  availableKinds.add('../temple-night/tiki-head');
  for (const kind of ['hopper', 'floater', 'sentry', 'spinner']) assert.ok(availableKinds.has(kind), `missing actual ${kind} fixture`);
  GLTFLoader.prototype.loadAsync = async function (url, ...args) {
    const kind = String(url).match(/(?:^|\/)enemies\/([a-z-]+|\.\.\/temple-night\/tiki-head)\.glb(?:\?.*)?$/)?.[1];
    if (!kind || !availableKinds.has(kind)) return originalLoadAsync.call(this, url, ...args);
    const path = fileURLToPath(new URL(`../public/enemies/${kind}.glb`, import.meta.url));
    const bytes = await readFile(path);
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
      .register(() => ({ name: 'GameplayWithoutEnemyPixels', loadTexture: () => Promise.resolve(null) }))
      .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  };
}
const originalWarn = console.warn;
console.warn = (...args) => {
  // Player accessories share this deliberate offline fixture. Suppress only
  // the exact empty-URL 404 created above, never unrelated runtime warnings.
  if (args.some(value => value?.response?.status === 404 && value.response.url === '')) return;
  originalWarn(...args);
};
const near = (actual, expected, label, epsilon = 1e-7) =>
  assert.ok(Math.abs(actual - expected) < epsilon, `${label}: ${actual} != ${expected}`);
const flags = enemy => [enemy.spinKill, enemy.stompKill, enemy.meleeKill, enemy.touchHurt, enemy.spinRecoil];
const starts = { grunt: 'patrol', spiker: 'patrol', turtle: 'patrol', charger: 'patrol',
  hopper: 'crouch', floater: 'hover', sentry: 'track', spinner: 'out', moa: 'patrol', carrier: 'patrol', leaper: 'under',
  snapper: 'watch', ironback: 'patrol', burrower: 'buried', hunter: 'watch', mortar: 'track',
  diver: 'perch', sweeper: 'low', pouncer: 'watch', skimmer: 'swim', shade: 'roost', keeper: 'watch' };

try {
  const { TAKEDOWNS } = await server.ssrLoadModule('/src/enemies/deaths.ts');
  const { Level } = await server.ssrLoadModule('/src/level.ts');
  const { Player } = await server.ssrLoadModule('/src/player.ts');
  const { ENEMY_KINDS } = await server.ssrLoadModule('/src/enemies/types.ts');
  const { ENEMY_ROSTER } = await server.ssrLoadModule('/src/enemies/catalog.ts');
  assert.deepEqual([...ENEMY_KINDS].sort(), Object.keys(starts).sort(), 'complete enemy fixture');
  const scene = new THREE.Scene();
  const level = new Level(scene, { id: 'enemy-gameplay', name: 'Enemy gameplay', data: {
    v: 1, name: 'Enemy gameplay', spawn: [0, 1, 8], killY: -30,
    components: [
      { t: 'platform', p: [0, -.5, -135], s: [100, 1, 320] },
      ...ENEMY_KINDS.map((foe, i) => ({ t: 'enemy', foe, p: [0, 0, -i * 12], range: 15, speed: 4 })),
      { t: 'enemy', foe: 'grunt', p: [30, 0, -30], range: 10, speed: 4, yaw: 90 },
      { t: 'gate', p: [0, 0, -100] },
    ],
  } });
  levels.push(level);
  await level.prepareJungleAssets();
  for (const enemy of level.enemies) {
    if (enemy.kind === 'carrier' || enemy.kind === 'leaper') continue; // (dressed by carrierVisual.ts and leaperVisual.ts, with their own checks)
    const rig=ENEMY_ROSTER[enemy.kind].rig;
    assert.equal(enemy.visual.diagnostics.status, availableKinds.has(rig) ? 'ready' : 'error',
      `${enemy.kind}: level readiness must include its real or deliberately missing model`);
    if (availableKinds.has(rig)) assert.ok(enemy.visual.diagnostics.meshes > 0, `${enemy.kind} model did not attach`);
  }
  const byKind = Object.fromEntries(level.enemies.slice(0, ENEMY_KINDS.length).map(e => [e.kind, e]));
  const tick = (dt = 1 / 60) => { level.time += dt; level.updateEnemies(dt); };
  const reset = () => { level.reset(true); level.playerPos.set(1000, 0, 1000); tick(0); };
  reset();

  for (const [kind, expected] of Object.entries({
    grunt: [true, true, true, true, false], spiker: [true, false, true, true, false],
    turtle: [true, true, true, true, false], charger: [true, true, true, true, false],
    hopper: [true, true, true, true, false], floater: [true, false, true, true, false],
    sentry: [true, true, true, true, false], spinner: [false, false, false, true, false],
    moa: [true, true, true, true, false], carrier: [true, true, true, true, false],
    leaper: [false, false, false, false, false], snapper: [false, true, false, true, true],
    ironback: [false, true, false, true, true], burrower: [false, false, false, false, false],
    hunter: [true, true, true, true, false], mortar: [true, true, true, true, false],
    diver: [true, false, true, true, false], sweeper: [true, true, true, false, false],
    pouncer: [true, true, true, true, false],
    skimmer: [true, true, true, true, false],
    shade: [true, false, true, false, false],
    keeper: [false, false, false, true, true],
  })) assert.deepEqual(flags(byKind[kind]), expected, `${kind} initial attack identity`);

  // Root movement, patrol endpoints and gameplay boxes do not depend on artwork.
  tick(.1);
  near(byKind.grunt.group.position.x, .4, 'grunt patrol');
  near(byKind.spiker.group.position.x, .4, 'spiker patrol');
  near(byKind.turtle.group.position.x, .28, 'turtle slower patrol');
  near(byKind.charger.group.position.x, .1, 'bull patrol is half its previous speed');
  assert.deepEqual(byKind.charger.group.getObjectByName('Enemy_charger_Artwork').scale.toArray(),[3.6,3.6,3.6], 'bull artwork is 80% larger without scaling its gameplay root');
  near(byKind.floater.group.position.x, .4, 'floater patrol');
  near(byKind.sentry.group.position.x, 0, 'sentry stationary');
  near(byKind.spinner.group.position.x, 0, 'spinner stationary');
  const zPatrol = level.enemies[ENEMY_KINDS.length];
  near(zPatrol.group.position.z, -29.6, 'rotated patrol uses Z');
  near(zPatrol.group.position.x, 30, 'rotated patrol preserves cross coordinate');
  for (const enemy of [byKind.grunt, zPatrol]) {
    const axis = enemy.axis;
    enemy.group.position[axis] = enemy.x1 - .02; enemy.dir = 1;
    tick(.02); near(enemy.group.position[axis], enemy.x1, 'patrol clamps endpoint');
    assert.equal(enemy.dir, -1, 'patrol reverses at endpoint');
  }
  const expectedBoxes = { grunt: [1.3, 1.1], spiker: [1.3, 1.1], turtle: [1.3, .9],
    charger: [2.61, 1.98], hopper: [1.3, 1.1], floater: [1.3, 1.1],
    sentry: [1.05, 1.15], spinner: [2.1, 1.1] };
  for (const [kind, [width, height]] of Object.entries(expectedBoxes)) {
    const size = byKind[kind].box.getSize(new THREE.Vector3());
    near(size.x, width, `${kind} collision width`); near(size.y, height, `${kind} collision height`);
    assert.deepEqual(byKind[kind].group.scale.toArray(), [1, 1, 1], `${kind} root must remain unscaled`);
  }

  reset();
  const charger = byKind.charger;
  level.playerPos.copy(charger.group.position).add(new THREE.Vector3(10, 0, 0));
  tick(.01); assert.equal(charger.state, 'telegraph');
  tick(.56); assert.equal(charger.state, 'telegraph', 'bull holds its grounded warning');
  tick(.15); assert.equal(charger.state, 'dash');
  const chargeStart = charger.group.position.x;
  tick(.1); near(charger.group.position.x - chargeStart, 1.36, 'charger dash speed');
  assert.deepEqual(flags(charger), [false, false, false, true, false], 'dash rejects all attacks');
  charger.group.position.x = charger.x1 - .01; tick(.01); assert.equal(charger.state, 'recover');
  tick(.01); assert.deepEqual(flags(charger), [true, true, true, false, false], 'recovery safe/vulnerable');
  level.playerPos.set(1000, 0, 1000); tick(1.11); assert.equal(charger.state, 'patrol');

  reset();
  near(charger.box.min.y,charger.baseY,'enlarged bull collision remains on the floor');
  const hopper = byKind.hopper;
  tick(.46); assert.equal(hopper.state, 'leap'); near(hopper.vy, 8.6, 'hopper launch');
  tick(.1); assert.ok(hopper.group.position.y > hopper.baseY + .5); assert.equal(hopper.stompKill, false);
  let hopperFrames = 0;
  while (hopper.state === 'leap' && hopperFrames++ < 120) tick(1 / 60);
  assert.equal(hopper.state, 'crouch'); near(hopper.group.position.y, hopper.baseY, 'hopper lands on deck');
  assert.equal(hopper.stompKill, true, 'grounded hopper can be stomped');

  reset();
  const floater = byKind.floater;
  level.playerPos.copy(floater.group.position);
  for (let i = 0; i < 158; i++) tick(1 / 60);
  assert.equal(floater.state, 'swoop');
  floater.stateT = .39; tick(.01); near(floater.group.position.y - floater.baseY, .35, 'swoop low point');
  tick(.41); assert.equal(floater.state, 'hover'); assert.equal(floater.stompKill, false);

  reset();
  const spinner = byKind.spinner;
  tick(2.21); assert.equal(spinner.state, 'in'); tick(0);
  assert.deepEqual(flags(spinner), [true, true, true, false, false], 'retracted blades safe/vulnerable');
  near(spinner.box.getSize(new THREE.Vector3()).x, .8, 'retracted collision width');
  tick(1.36); assert.equal(spinner.state, 'out'); tick(0);
  assert.deepEqual(flags(spinner), [true, true, true, false, false], 'still fully folded on the opening frame');
  tick(.14);
  assert.deepEqual(flags(spinner), [false, false, false, true, false], 'blades are active once visibly deployed');

  reset();
  const sentry = byKind.sentry;
  level.playerPos.copy(sentry.group.position).add(new THREE.Vector3(6, 0, 8));
  tick(1.31); assert.equal(sentry.state, 'charge'); assert.ok(sentry.body.rotation.y > .5, 'sentry aims head');
  tick(.56); assert.equal(sentry.state, 'fire'); assert.equal(level.projectiles.length, 1);
  const shot = level.projectiles[0];
  near(shot.vel.length(), 10.5, 'projectile velocity: globally 30% slower'); assert.equal(shot.owner, sentry);
  const liveMuzzle = new THREE.Vector3();
  if (sentry.visual.getMuzzlePosition(liveMuzzle)) {
    near(shot.mesh.position.distanceTo(liveMuzzle), 0, 'shot did not start at visible barrel tip');
    near(shot.mesh.position.y - sentry.group.position.y, 1.0248, 'doubled model muzzle height', .02);
  } else near(shot.mesh.position.y - sentry.group.position.y, .72, 'missing asset keeps fallback muzzle');
  const shotOrigin = shot.mesh.position.clone();
  const corePositions = shot.mesh.geometry.getAttribute('position');
  const originalCore = Array.from(corePositions.array);
  const coreBuffer = corePositions.array;
  const disposedShot = { geometry: 0, material: 0 };
  shot.mesh.traverse(mesh => {
    if (mesh.geometry) mesh.geometry.addEventListener('dispose', () => disposedShot.geometry++);
    if (mesh.material) mesh.material.addEventListener('dispose', () => disposedShot.material++);
  });
  level.updateProjectiles(.1);
  near(shot.mesh.position.distanceTo(shotOrigin), 1.05, 'slower fireball integrates distance');
  near(shot.box.getSize(new THREE.Vector3()).x, .7, 'flames do not enlarge the damage box');
  assert.equal(corePositions.array, coreBuffer, 'animation reallocated its vertex buffer');
  assert.notDeepEqual(Array.from(coreBuffer), originalCore, 'fireball surface did not animate');
  assert.equal(shot.mesh.children.length, 2, 'bounded flame/ember and halo batches');
  tick(.16); assert.equal(sentry.state, 'cooldown'); tick(.71); assert.equal(sentry.state, 'track');
  level.killEnemy(sentry); assert.equal(level.projectiles.length, 0, 'defeated sentry clears its shots');
  assert.deepEqual(disposedShot, { geometry: 3, material: 3 }, 'fireball leaked attached effects');

  const shotFrom = new THREE.Vector3(20, 2, -80), shotTarget = new THREE.Vector3(20, 2, -48);
  level.spawnProjectile(sentry, shotFrom, shotTarget);
  level.updateProjectiles(32 / 10.5);
  assert.equal(level.projectiles.length, 1, 'slower projectile expires before the full sentry attack range');
  near(level.projectiles[0].mesh.position.distanceTo(shotTarget), 0, 'maximum-range target');
  level.updateProjectiles(.36);
  assert.equal(level.projectiles.length, 0, 'expired fireball retained its effects');
  level.spawnProjectile(sentry, shotFrom, shotTarget);
  level.walls.push(new THREE.Box3(new THREE.Vector3(19, 0, -79), new THREE.Vector3(21, 4, -78.9)));
  level.updateProjectiles(.2);
  level.walls.pop();
  assert.equal(level.projectiles.length, 0, 'fireball crossed a wall between frames');

  // Real Player collision consumes the per-kind flags. Ordinary turtles
  // become reusable trampolines, while other spin takedowns retain their fling.
  const player = new Player(scene);
  player.rawInput = { moveX: 0, moveY: 0, consumeEdges() {} };
  for (const kind of ENEMY_KINDS) {
    reset(); const enemy = byKind[kind];
    if (kind === 'keeper') { enemy.state = 'stunned'; enemy.stateT = .3; }
    if (kind === 'snapper') { enemy.state = 'recover'; enemy.stateT = .3; }
    if (kind === 'burrower') { enemy.state = 'exposed'; enemy.stateT = .3; }
    if (kind === 'spinner') { enemy.state = 'in'; enemy.stateT = .2; }
    if (kind === 'leaper') { enemy.fish.t = .6; } // (out of the water: under it there is nothing to hit)
    if (kind === 'carrier') level.playerPos.copy(enemy.group.position).x -= 2; // (he comes from behind it, where it has no box to hold up)
    tick(0);
    player.pos.copy(enemy.group.position).add(new THREE.Vector3(-.7, 0, 0));
    player.prevPos.copy(player.pos); player.spinTimer = .3; player.invulnTimer = 10;
    player.spinBox.copy(enemy.box); player.playerBox.copy(enemy.box); player.state = 'ride';
    player.collide(level);
    if (kind === 'ironback' || kind === 'burrower') {
      assert.ok(enemy.alive, `${kind} resists a spin`);
      player.spinTimer=0;
      if (kind === 'ironback') {
        assert.equal(enemy.state,'tuck');
        player.state='air';player.vVel=-8;player.prevPos.y=enemy.box.max.y+.1;player.pos.y=enemy.box.max.y-.01;
      } else { player.grounded=true;player.slideTimer=.25; }
      player.collide(level);
      assert.equal(enemy.alive,false,`${kind} correct counter`);
      if(kind==='ironback')assert.ok(enemy.shell,'armoured turtle also leaves a bounce shell');
      player.slideTimer=0;
    } else if (kind === 'turtle') {
      assert.equal(enemy.alive, false, 'turtle dies to spin');
      assert.ok(enemy.shell, 'first spin preserves a bounce shell');
      assert.equal(enemy.flungT, undefined, 'killing spin cannot fling the shell');
    } else {
      assert.equal(enemy.alive, false, `${kind} actual Player spin takedown`);
      if(kind==='moa'){assert.equal(enemy.state,'roast');assert.ok(enemy.roast);assert.equal(enemy.flungT,undefined);}
      else{assert.equal(enemy.flungT, 0, `${kind} starts ballistic fling`);near(enemy.flungVel.y, 10, `${kind} fling vertical velocity`);}
    }
  }

  // Pin the onset to the *current* flight or swim pose. The hovering ring's
  // centre is above its belly. The tail is partway through a stroke, and can
  // be almost a metre away from the first frame of a reset oscillator.
  if(realAssets)for(const kind of ['floater','diver','shade','skimmer']){
    reset();
    const e=byKind[kind];
    const bounds=()=>{
      const result=new THREE.Box3();
      e.visual.group.updateWorldMatrix(true,true);
      e.visual.group.traverseVisible(part=>{
        // The rotor machines articulate individual rigid meshes. Ripplefin
        // uses a continuous weighted skin over its seven spine segments.
        if(part.isMesh)result.union(new THREE.Box3().setFromObject(part,true));
      });
      assert.ok(!result.isEmpty(),kind+' missing animated surface');
      return result;
    };
    for(let i=0;i<10;i++)tick();
    const start=bounds();
    level.killEnemy(e);
    const first=bounds();tick(0);
    assert.ok(first.min.distanceTo(start.min)<.04&&first.max.distanceTo(start.max)<.04,
      kind+' jumps on impact');
    assert.ok(first.min.distanceTo(bounds().min)<1e-5,kind+' drifts while paused');
    const count=Math.ceil(TAKEDOWNS[kind].seconds*60)-1;
    for(let i=0;i<count;i++){
      tick();
      const box=bounds();
      assert.ok(Number.isFinite(box.min.length()+box.max.length()),kind+' nonfinite on frame '+i);
      if(kind!=='skimmer'){
        const gap=box.min.y-e.baseY;
        assert.ok(gap>-.035,kind+' passes through the floor on frame '+i);
        if(i===count-1)assert.ok(gap<.04,kind+' still hovering when removed');
      }
    }
  }

  // Normal takedown and spin fling retain separate visibility/lifetime paths;
  // both soft/hard resets restore the complete home and clear all transient state.
  for (const kind of ENEMY_KINDS) {
    reset(); const enemy = byKind[kind], home = enemy.homePosition.clone();
    if(kind==='turtle'||kind==='ironback'){
      level.killEnemy(enemy);
      if(realAssets)for(let frame=0;frame<24;frame++){
        tick(1/60);
        const rollingBounds=new THREE.Box3().setFromObject(enemy.group,true);
        assert.ok(rollingBounds.min.y>=enemy.baseY-.04,`turtle flip crosses floor at frame ${frame}: ${rollingBounds.min.y-enemy.baseY}`);
      }
      tick(3);assert.ok(enemy.shell&&enemy.group.visible);
      if(realAssets){
        near(enemy.body.rotation.z,Math.PI,'turtle upside down');
        const bounds=new THREE.Box3().setFromObject(enemy.group,true);
        assert.ok(bounds.min.y>=enemy.baseY-.04,'flipped shell buried in floor');
        const belly=new THREE.Raycaster(enemy.group.position.clone().add(new THREE.Vector3(0,4,0)),new THREE.Vector3(0,-1,0)).intersectObject(enemy.group,true)[0];
        assert.ok(belly&&Math.abs(belly.point.y-enemy.shell.box.max.y)<.06,'bounce lid must match the actual inverted belly');
        assert.ok(bounds.max.y<enemy.baseY+1.7,`flipped shell floats above its bounce box: ${bounds.min.toArray()} to ${bounds.max.toArray()}, base ${enemy.baseY}`);
      }
      level.flingTurtleShell(enemy,new THREE.Vector3(6,10,3));
      level.update(.1);near(enemy.group.position.x-home.x,.6,'shell fling X');
      assert.equal(enemy.shell,undefined);assert.equal(level.killEnemy(enemy),false);
      for(let i=0;i<15;i++)level.update(.1);
      assert.equal(enemy.group.visible,false);
      for(const hard of [false,true]){
        level.reset(hard);assert.equal(enemy.alive,true);assert.equal(enemy.shell,undefined);
        assert.equal(enemy.body.rotation.z,0);assert.equal(enemy.body.position.y,0);
        assert.ok(enemy.group.position.distanceTo(home)<1e-9);
        level.killEnemy(enemy);tick(.4);
      }
      continue;
    }
    if(kind==='moa'){
      level.killEnemy(enemy);tick(3);assert.ok(enemy.roast&&enemy.group.visible);
      level.clearMoaRoast(enemy);assert.equal(enemy.group.visible,false);
      level.reset(false);assert.equal(enemy.alive,true);assert.equal(enemy.roast,undefined);assert.ok(enemy.group.position.distanceTo(home)<1e-9);
      level.killEnemy(enemy,new THREE.Vector3(6,10,3));tick(.3);assert.equal(enemy.flungT,undefined);assert.equal(enemy.state,'roast');
      level.reset(true);assert.equal(enemy.alive,true);assert.equal(enemy.state,'patrol');assert.equal(enemy.roast,undefined);continue;
    }
    level.killEnemy(enemy); assert.equal(enemy.alive, false); assert.equal(enemy.group.visible, true);
    assert.ok(enemy.box.isEmpty() && enemy.mind.contactBox.isEmpty() && enemy.mind.targetBox.isEmpty());
    assert.ok(!enemy.touchHurt && !enemy.spinKill && !enemy.stompKill && !enemy.meleeKill);
    tick(TAKEDOWNS[kind].seconds-.005); assert.equal(enemy.group.visible, true,kind+' ends too early');
    tick(.006); assert.equal(enemy.group.visible, false,kind+' did not retire');
    level.reset(false); assert.equal(enemy.alive, true); assert.equal(enemy.group.visible, true);
    assert.equal(enemy.defeatedT, undefined); assert.ok(enemy.group.position.distanceTo(home) < 1e-9);
    level.killEnemy(enemy, new THREE.Vector3(6, 10, 3));
    level.update(.1);
    near(enemy.group.position.x - home.x, .6, `${kind} fling X`);
    near(enemy.group.position.y - home.y, .7, `${kind} fling gravity`);
    near(enemy.group.position.z - home.z, .3, `${kind} fling Z`);
    assert.equal(enemy.group.visible, true, 'fling is not hidden by stomp timer');
    for (let i = 0; i < 15; i++) level.update(.1);
    assert.equal(enemy.group.visible, false); assert.equal(enemy.flungT, undefined);
    level.reset(true);
    assert.ok(enemy.group.position.distanceTo(home) < 1e-9);
    assert.equal(enemy.state, starts[kind]); assert.equal(enemy.stateT, 0);
    assert.equal(enemy.vy, 0); assert.equal(enemy.flungVel, undefined); assert.equal(enemy.defeatedT, undefined);
    assert.deepEqual(enemy.group.scale.toArray(), [1, 1, 1]);
  }
  // Hit each real body in its dangerous state, then route selected weapons
  // through the full collision loop. Include a protected pass first.
  const setupImpact=()=>{
    reset();player.respawn(level,true);player.lives=3;
    player.state='ride';player.grounded=true;player.vVel=0;
    player.spinTimer=player.slideTimer=player.invulnTimer=player.uberTimer=0;
    player.endlessDeaths=player.competitionMode=false;
    player.rawInput = { moveX:0, moveY:0, consumeEdges() {} };
  };
  const contact=(at,hit)=>{
    player.pos.copy(at);player.pos.y-=.32;
    player.prevPos.copy(player.pos);
    player.playerBox.setFromCenterAndSize(at,new THREE.Vector3(.36,.66,.36));
    player.invulnTimer=1;player.collide(level);
    assert.ok(player.state!=='dead'&&!player.enemyDeath,hit+' bypassed protection');
    player.invulnTimer=0;
    player.collide(level);
    assert.equal(player.enemyDeath?.hit,hit,hit+' routed to the wrong reaction');
    assert.equal(player.lives,2,hit+' should charge one life');
  };
  for(const kind of ENEMY_KINDS){
    setupImpact();
    const e=byKind[kind];
    if(kind==='leaper')e.fish.t=.96;
    if(kind==='shade'){ e.state='follow';level.playerPos.copy(e.group.position).z+=2; }
    if(kind==='burrower'){e.state='exposed';e.stateT=.08;}
    if(kind==='sweeper'){e.state='low';e.stateT=.5;e.mind.blades=1;}
    tick(0);
    if(kind==='sweeper'||kind==='shade'){
      // Isolate the dangerous portion of the cycle from the gaze and
      // phase controls. Those transitions are exercised in the tactics run.
      e.state=kind==='shade'?'follow':'low';e.touchHurt=true;
    }
    assert.ok(!e.mind.contactBox.isEmpty(),kind+' missing body');
    contact(e.mind.contactBox.getCenter(new THREE.Vector3()),kind);
  }
  console.log('PASS every regular body selects its own fatal reaction, blocked by temporary protection.');
  for(const [kind,hit] of [['keeper','return-fire'],['sentry','ember'],['mortar','lob']]){
    for(const hanging of [false,true]){
      setupImpact();
      const at=new THREE.Vector3(21,1,5);
      player.pos.copy(at).y-=.46;player.prevPos.copy(player.pos);
      player.playerBox.setFromCenterAndSize(at,new THREE.Vector3(1,.92,1));
      level.spawnProjectile(byKind[kind],at,at.clone().setZ(-8),kind==='mortar'?1:undefined);
      level.updateProjectiles(0);
      if(hanging){player.state='hang';assert.ok(player.hangHazards(level));}
      else player.collide(level);
      assert.equal(player.enemyDeath?.hit,hit,hit+' lost projectile owner on '+(hanging?'ledge':'floor'));
      assert.equal(player.lives,2);
    }
  }
  console.log('PASS fatal projectiles retain their attack identity on the ground and while hanging.');
  level.dispose(); levels.splice(levels.indexOf(level), 1);
  for (const enemy of level.enemies) {
    assert.equal(enemy.visual.diagnostics.status, 'disposed', 'Level did not release visual ownership');
    assert.equal(enemy.group.parent, null, 'disposed enemy remained in Level traversal');
  }
  console.log(`PASS enemy gameplay: all ${ENEMY_KINDS.length} combat identities, patrol/FSM/projectile transitions, real Player spin/shell bounces, collision extents, death/fling, reset and disposal. ${realAssets ? `Real models loaded: ${[...availableKinds].sort().join(', ')}; source muzzle aligned.` : 'Assets deliberately unavailable; rendering not tested.'}`);
} finally {
  for (const level of levels) level.dispose();
  await server.close();
  await new Promise(resolve => setImmediate(resolve));
  console.warn = originalWarn;
  GLTFLoader.prototype.loadAsync = originalLoadAsync;
}
