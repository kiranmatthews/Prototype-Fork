// Lightning a level places (src/storm.ts), the light of its road (src/roadLight.ts), and boulders that are thrown, have a size of their own or a face.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ server, scene, player, level: stock, THREE }) => {
  const { Level, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts'), { flashCurve, FLASH_SPACING, validBolt } = await server.ssrLoadModule('/src/storm.ts');
  const { RoadLight, validLightKey } = await server.ssrLoadModule('/src/roadLight.ts'), { resolveDataAtmosphere } = await server.ssrLoadModule('/src/levelAtmosphere.ts');
  const { BoulderChase, validBoulderChase } = await server.ssrLoadModule('/src/boulderChase.ts'), { createSkullGeometry } = await server.ssrLoadModule('/src/skullBoulder.ts');
  stock.dispose(); player.endlessDeaths = true;
  const box = (nm, [x, y, z], [w, h, d], extra = {}) => { const v = []; for (const [i, j, k] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) v.push(i * w / 2, j * h / 2, k * d / 2);
    return { t: 'mesh', p: [x, y, z], vertices: v, indices: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 3, 7, 6, 3, 6, 2, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3], tex: 'solid', color: '#c9c2b4', nm, ...extra }; };
  const zone = z => [0, 10, z, 40, 40, 1], cue = (z, o = {}) => ({ by: 'runner', zone: zone(z), ...o }), road = { t: 'platform', p: [0, -.5, -200], s: [20, 1, 460] }, gate = { t: 'gate', p: [0, 0, -420] };
  const data = components => ({ v: 1, name: 'Storm', spawn: [0, .1, 6], killY: -40, components: [road, gate, ...components] }), accepted = components => normalizeCustomLevelData(data(components)) !== null;

  // --- what a file may say ---
  const bolt = (extra = {}, rest = {}) => ({ t: 'bolt', p: [0, 0, -30], bolt: {}, cue: cue(-30), ...rest, bolt: extra });
  assert.ok(accepted([bolt()]) && accepted([bolt({ mark: 3, flash: .5, seconds: 1, shows: 'giant 1', high: 200, lean: [10, -20], thunder: .4 })]));
  assert.ok(accepted([bolt({ every: 3, phase: 1, mark: 2, warn: .8 }, { cue: undefined })]) && !accepted([bolt({ every: 3 })]) && !accepted([bolt({}, { cue: undefined })]), 'a cue or a beat, one of them');
  for (const bad of [{ mark: 0 }, { flash: 2 }, { seconds: 9 }, { every: 1 }, { shows: '' }, { lean: [1] }, { warn: 1 }, { colour: 'red' }, { wire: [[0, 0, 0], [1, 0, 1]] }, { mark: 2, wire: [[0, 0]] }]) assert.ok(!validBolt(bad, bad.every === undefined), JSON.stringify(bad));
  assert.ok(!accepted([{ t: 'bolt', p: [0, 0, -30], cue: cue(-30) }]) && !accepted([bolt({}, { cue: { by: 'boulder' } })]) && !accepted([{ ...box('x', [0, 1, -9], [1, 1, 1]), bolt: {} }]), 'only a bolt has a bolt, and a boulder needs a place to set it off');
  const ghost = extra => box('Ghost', [0, 20, -90], [9, 9, 9], { solid: false, seen: 'giant 1', ...extra });
  assert.ok(accepted([ghost()]) && !accepted([ghost({ solid: undefined })]) && !accepted([ghost({ turning: { axis: [0, 1, 0], speed: 9 } })]) && !accepted([ghost({ seen: '!' })]), 'only scenery that nothing else moves lives in a flash');

  // --- the light of one stroke ---
  { let pulses = 0, last = 0, rising = false; for (let i = 0; i <= 120; i++) { const now = flashCurve(i / 60, .62); if (now > last + .02 && !rising) { rising = true; pulses++; } if (now < last) rising = false; last = now; } assert.equal(pulses, 2, 'a stroke and one echo, no flicker'); assert.equal(last, 0); assert.ok(flashCurve(0, 1) === 1 && flashCurve(.3, 1) < .3); }

  // --- a road with everything on it ---
  const level = data([bolt({ mark: 2.5 }, { p: [3, 0, -30], cue: cue(-30, { quake: .4 }) }), bolt({ shows: 'giant 1', seconds: 1 }, { p: [40, 0, -60], cue: cue(-60, { delay: .2 }) }), bolt({}, { p: [-9, 0, -66], cue: cue(-66) }), bolt({ mark: 2, every: 3, phase: 1 }, { p: [8, 0, -150], cue: undefined }), bolt({ mark: 3, warn: .5, wire: [[0, .1, -90], [.5, .1, -96], [0, .1, -100]] }, { p: [0, 0, -104], cue: cue(-90, { delay: 2 }) }), ghost(), box('Bank', [3, .2, -30], [30, .8, 12])]);
  const l = new Level(scene, { id: 'storm', name: 'Storm', data: level }), S = l.storm; player.respawn(l, true); scene.updateMatrixWorld(true);
  const [mark, shows, near, beat, late] = S.bolts, body = l.root.children.find(c => c.name === 'Ghost' || c.userData.nm === 'Ghost') ?? l.root.getObjectByName('Ghost'); assert.ok(body, 'the ghost is there');
  const step = (z, x = 0) => { l.playerPos.set(x, .1, z); l.update(1 / 60); }, run = (z, seconds, x) => { for (let i = 0; i < Math.round(seconds * 60); i++) step(z, x); };
  assert.equal(body.visible, false, 'nobody sees it in the dark'); assert.ok(mark.mark.mesh.geometry.getAttribute('position').getY(3) > .55, 'the ring lies on the bank, not in it');
  run(0, .1); assert.ok(mark.heat > .5 && mark.mark.mesh.visible, 'the ring burns before he is there'); assert.equal(S.flash, 0);
  step(-30, 0); assert.equal(mark.phase, 'lit'); assert.ok(S.flash > .1 && S.flash < .3 && mark.mark.glow.visible && S.lamp.intensity > 50 && Math.abs(S.lamp.position.z + 30) < .1, 'a ring lights the road around itself, and the night only a little'); assert.equal(S.takeHit(), null, 'three metres from the middle of a ring of two and a half: missed'); assert.ok(l.takeCameraQuake() > .39);
  run(-31, .7); assert.ok(S.flash === 0 && !mark.mark.glow.visible && S.lamp.intensity === 0, 'and dark again'); assert.equal(mark.phase, 'done'); assert.ok(mark.mark.mesh.visible && mark.cooled < 1, 'a scorch cools where it struck');
  run(-60, .1); assert.equal(shows.phase, 'waiting'); assert.equal(body.visible, false); run(-60, .2); assert.equal(shows.phase, 'lit'); assert.equal(body.visible, true, 'there he stands');
  const before = S.flash; run(-66, .1); assert.equal(near.phase, 'lit', 'a second bolt a moment later strikes'); assert.equal(near.lights, false, `but does not light the picture again within ${FLASH_SPACING} s`); assert.ok(S.flash <= before + 1e-6); assert.equal(near.view.mesh.visible, true);
  run(-70, 1.1); assert.equal(body.visible, false, 'and is gone with the light');
  // Never more than three pulses of the whole picture in any second, whatever a level does.
  { const wild = new Level(scene, { id: 'wild', name: 'Wild', data: data(Array.from({ length: 30 }, (_, i) => bolt(i % 3 ? {} : { shows: 'nobody' }, { p: [0, 0, -20 - i * 4], cue: cue(-20 - i * 4) }))) }), rises = []; let last = 0, up = false; for (let i = 0; i < 420; i++) { wild.playerPos.set(0, .1, -i * 23 / 60); wild.update(1 / 60); const now = wild.storm.flash; if (now > last + .02 && !up) { up = true; rises.push(i); } if (now < last) up = false; last = now; }
    assert.ok(rises.length > 6); for (const at of rises) assert.ok(rises.filter(r => r >= at && r < at + 60).length <= 3, `${rises}`); wild.dispose(); }
  // On a beat.
  { let struck = 0, warned = 0, was = beat.strikes; for (let i = 0; i < 600; i++) { step(-100); if (beat.strikes > was) { struck++; was = beat.strikes; assert.ok(warned > .95, 'its ring burns up before it strikes'); } warned = beat.heat; } assert.ok(struck >= 3 && struck <= 4, `every three seconds: ${struck} in ten`); }

  // A ring with a delay of its own is out of sight until its last moments: it can close round somebody who stands there.
  S.reset(null); run(-90, 1.4); assert.ok(late.phase === 'waiting' && late.heat === 0 && !late.mark.mesh.visible); run(-104, .5); assert.ok(late.heat > .7 && late.mark.mesh.visible); run(-104, .2); assert.equal(S.takeHit(), late, 'and he is in it');

  // --- a retry ---
  S.reset(point => point.z > -50); assert.deepEqual([mark.phase, shows.phase, near.phase], ['done', 'ready', 'ready'], 'what struck behind the restart has struck, what lies ahead waits again');
  l.stageSetPieces(true); assert.ok(body.visible && mark.mark.mesh.visible, 'the editor shows everything'); step(-60); assert.equal(shows.phase, 'ready', 'and nothing strikes there'); l.stageSetPieces(false); assert.equal(body.visible, false);
  l.reset(true); assert.equal(mark.phase, 'ready');

  // --- the rider ---
  const ride = (x, seconds = 3.4) => { player.respawn(l, true); player.pos.set(x, .7, 6); let thrown = null; for (let i = 0; i < seconds * 60; i++) { player.step(1 / 60, makeInput({ moveY: 1, jumpHeld: true }), l); l.update(1 / 60); if (player.isBailing && thrown === null) thrown = player.pos.z; } return thrown; };
  const inside = ride(3), outside = ride(-3); assert.ok(inside !== null && Math.abs(inside + 30) < 5, `in the ring he is thrown where it strikes (${inside})`); assert.equal(outside, null, 'beside it nothing happens to him');

  // --- the light of the road ---
  assert.ok(validLightKey({ at: [0, 0, 0], fogColor: '#102030', sunIntensity: 2, rain: 0, sky: 2, distant: 1 }) && !validLightKey({ at: [0, 0, 0], rain: 2 }) && !validLightKey({ at: [0, 0, 0], fogNear: 90, fogFar: 40 }) && !validLightKey({ at: [0, 0, 0], moon: 1 }));
  { const rig = { hemi: new THREE.HemisphereLight(), sun: new THREE.DirectionalLight(), fill: new THREE.DirectionalLight(), fog: new THREE.Fog(0), background: new THREE.Color(), haze: new THREE.Color(), said: null, sky(b, colour, amount) { this.said = [b, colour.getHexString(), amount]; }, thunder() {} }, base = resolveDataAtmosphere({ ...level, sky: 'night' }), lens = new THREE.PerspectiveCamera();
    const light = new RoadLight(rig, base, [{ at: 0, key: { at: [0, 0, 0], sunIntensity: 1, rain: 1 } }, { at: 100, key: { at: [0, 0, -100], sunIntensity: 3, rain: 0 } }]);
    light.update(-20, 0, lens, 0); assert.equal(rig.sun.intensity, 1); light.update(50, 0, lens, 0); assert.ok(Math.abs(rig.sun.intensity - 2) < 1e-6 && Math.abs(light.rain - .5) < 1e-6, 'half-way between two keys'); light.update(900, 0, lens, 0); assert.equal(rig.sun.intensity, 3); assert.equal(light.rain, 0);
    const dark = [rig.hemi.intensity, rig.fog.color.getHex(), rig.said]; light.update(900, 1, lens, 0); assert.ok(dark[2][2] === 0 && rig.said[2] > .9 && rig.said[1] === '6c70c6' && rig.hemi.intensity > dark[0] && rig.fog.color.b > rig.fog.color.r * 1.8, 'a stroke gives sky and haze its lilac, and never white'); light.update(900, 0, lens, 0); assert.deepEqual([rig.hemi.intensity, rig.fog.color.getHex(), rig.said], dark, 'and leaves nothing behind'); }

  // --- boulders ---
  const stone = r => ({ mesh: new THREE.Mesh(), r, box: new THREE.Box3(), speed: 0 }), path = Array.from({ length: 61 }, (_, i) => [0, 0, 20 - i * 10]), at = z => [0, 0, z], skull = { color: '#e9dfc8', band: '#101010', face: 'skull', glow: '#ff7a1c' };
  const chase = { path, radius: 6, speed: 20, headStart: 27, shelters: [{ entry: at(-200), exit: at(-230) }], releases: [{ from: at(0), at: at(-30), thrown: { hand: [40, 90, 200], seconds: 2 }, quake: .5 }, { from: at(-250), at: at(-290), drop: 10, radius: 11, look: skull }] };
  assert.ok(validBoulderChase(chase)); for (const bad of [{ thrown: { hand: [0, 0, 0], seconds: 2 }, drop: 3 }, { thrown: { hand: [0, 0], seconds: 2 } }, { radius: 20 }, { look: { color: '#ffffff', glow: '#ffffff' } }, { look: { color: '#ffffff', face: 'cat' } }, { breaks: -1 }, { roll: 900 }]) assert.ok(!validBoulderChase({ ...chase, releases: [{ from: at(0), at: at(-30), ...bad }, null] }), JSON.stringify(bad));
  { const pool = [stone(6), stone(11)], c = new BoulderChase(chase, pool, new THREE.Vector3(0, 0, -10)), ball = c.actors[0], where = new THREE.Vector3(0, 0, -10); c.update(1 / 60, where); assert.equal(pool[0].mesh.visible, false, 'nobody sees it before it is thrown');
    where.z = -31; c.update(1 / 60, where); assert.equal(ball.phase, 'dropping'); c.update(1 / 60, where); assert.ok(pool[0].mesh.visible && pool[0].mesh.position.distanceTo(new THREE.Vector3(40, 90, 200)) < 6, 'it leaves the hand'); assert.ok(pool[0].box.isEmpty(), 'and hurts nobody in the air');
    let high = 0, landed = 0, events = []; for (let i = 0; i < 180 && !landed; i++) { c.update(1 / 60, where); high = Math.max(high, pool[0].mesh.position.y); if (c.events.length) events.push(...c.events.map(e => e.kind)); if (ball.phase === 'chasing') landed = i; }
    assert.ok(Math.abs(landed - 118) < 4, `on the road two seconds later (${landed} steps)`); assert.deepEqual(events, ['land']); assert.ok(pool[0].mesh.position.distanceTo(new THREE.Vector3(0, 6, 0)) < 1 && ball.speed > 19);
    // Into the refuge: the first one jams; the second has its own size, and comes to rest upright with its face down the road.
    c.reset(new THREE.Vector3(0, 0, -120)); assert.ok(ball.trigger > ball.cue); c.update(1 / 60, new THREE.Vector3(0, 0, -120)); assert.ok(pool[0].mesh.visible && ball.phase === 'waiting', 'after a retry beyond its cue it waits on the road');
    c.reset(new THREE.Vector3(0, 0, -240)); const head = c.actors[1]; assert.equal(head.start - 270, 0); assert.ok(Math.abs(pool[1].mesh.position.y - 21) < .01, 'its own radius carries it'); const face = new THREE.Vector3(0, 0, 1).applyQuaternion(pool[1].mesh.quaternion); assert.ok(face.z < -.99, 'it looks down the road'); }
  { const bend = { ...chase, shelters: [{ entry: at(-200), exit: at(-230) }], releases: [{ from: at(0), at: at(-30), drop: 0, look: skull }, null] }, pool = [stone(6), stone(6)], c = new BoulderChase(bend, pool, new THREE.Vector3(0, 0, -10)); for (let z = -10, i = 0; i < 900; i++) { z = Math.max(-215, z - .4); c.update(1 / 60, new THREE.Vector3(0, 0, z)); } assert.equal(c.actors[0].phase, 'jammed');
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(pool[0].mesh.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(pool[0].mesh.quaternion); assert.ok(face.z < -.999 && up.y > .999, 'stuck in the door, face to face'); }
  { const g = createSkullGeometry(skull), p = g.getAttribute('position'), v = new THREE.Vector3(); let far = 0, deep = 1; for (let i = 0; i < p.count; i++) { const r = v.fromBufferAttribute(p, i).length(); far = Math.max(far, r); deep = Math.min(deep, r); } assert.ok(far <= 1.0001 && deep < .8, 'hollows are pressed in, nothing stands out'); assert.ok(g.index.count / 3 <= 30000, `${g.index.count / 3} triangles`); }
  // --- a piece that stands for a while and breaks by itself, and the boulder it stands for ---
  { const m = new Level(scene, { id: 'lasts', name: 'Lasts', data: data([box('Wall', [0, 3, -60], [6, 6, 2], { cue: { by: 'runner', zone: zone(-40), seconds: .2, from: { move: [0, 20, 0] }, burst: 9, lasts: 1 } })]) }), wall = m.setPieces.bodies[0], go = (z, seconds) => { for (let i = 0; i < seconds * 60; i++) { m.playerPos.set(0, .1, z); m.update(1 / 60); } };
    go(-40, .8); assert.ok(wall.phase === 'done' && wall.solid); go(-40, 1.2); assert.equal(wall.phase, 'broken', 'a second after it has arrived it breaks'); m.setPieces.reset(() => true); assert.equal(wall.phase, 'broken', 'and stays broken behind him'); m.dispose(); }
  // --- the opening plays once a visit; every later try has a shorter one ---
  { const once = visit => ({ by: 'runner', zone: zone(0), delay: visit === 'first' ? 2 : .3, visit }); assert.ok(accepted([bolt({ shows: 'a' }, { cue: once('first') })]) && !accepted([bolt({}, { cue: cue(0, { visit: 'often' }) })]));
    const m = new Level(scene, { id: 'once', name: 'Once', data: data([bolt({ shows: 'a' }, { p: [0, 0, 90], cue: once('first') }), bolt({ shows: 'a' }, { p: [0, 0, 90], cue: once('again') }), box('Roof', [0, 8, 0], [8, 1, 8], { cue: { ...once('first'), seconds: .3, to: { move: [0, 60, 0] }, gone: true } }), box('Unseen fence', [0, 2, -4], [8, 4, 1], { invisible: true, cue: { ...once('first'), seconds: .1, to: { move: [0, -40, 0] }, gone: true } })]) }), [first, again] = m.storm.bolts, [roof, fence] = m.setPieces.bodies, go = seconds => { for (let i = 0; i < seconds * 60; i++) { m.playerPos.set(0, .1, 0); m.update(1 / 60); } };
    assert.ok(!accepted([box('Unseen', [0, 2, -4], [8, 4, 1], { invisible: true, cue: { ...once('first'), from: { move: [0, 9, 0] } } })]), 'an unseen wall may only go');
    go(1); assert.ok(first.phase === 'waiting' && again.phase === 'done' && roof.solid && roof.mesh.visible && fence.solid && !fence.mesh.visible); go(1.8); assert.ok(first.phase === 'done' && again.strikes === 0 && !roof.solid && !roof.mesh.visible && !fence.solid);
    m.resetSetPieces(false); assert.ok(first.phase === 'done' && again.phase === 'ready' && !roof.solid && !roof.mesh.visible, 'the second try: the roof is long gone'); go(1); assert.ok(again.strikes === 1 && first.strikes === 1);
    m.resetSetPieces(true); assert.ok(first.phase === 'done' && !roof.solid, 'also when he starts the level over'); m.dispose(); }
  // --- lamps that the stone blows out, and lamps that light up for him ---
  { const lamp = (z, by, more = {}) => ({ t: 'torch', p: [8, 0, z], rise: 1, cue: { by, zone: [0, 5, z, 30, 20, 2] }, ...more }); assert.ok(accepted([lamp(-40, 'boulder'), lamp(-40, 'runner', { cold: true })]) && !accepted([{ t: 'torch', p: [8, 0, 0], cold: true }]) && !accepted([{ t: 'torch', p: [8, 0, 0], cue: { by: 'runner', zone: zone(0), seconds: 1 } }]));
    const m = new Level(scene, { id: 'lamps', name: 'Lamps', data: data([lamp(-40, 'runner'), lamp(-60, 'runner', { cold: true })]) }), [out, on] = m.torches, go = z => { for (let i = 0; i < 40; i++) { m.playerPos.set(0, .1, z); m.update(1 / 60); } };
    go(0); assert.ok(out.burn > .95 && on.burn < .05); go(-40); assert.ok(out.burn < .05 && on.burn < .05, 'blown out as he passes'); go(-60); assert.ok(on.burn > .95, 'lit as he passes'); m.resetSetPieces(true); assert.ok(out.burn === 1 && on.burn === 0, 'a new start sets them as they were'); m.dispose(); }
  // --- a piece that comes, stands for a while and goes again: a hand on the road ---
  { const hand = (nm, z, more) => box(nm, [0, 1, z], [8, 2, 8], { cue: { by: 'runner', zone: zone(z + 20), seconds: .25, from: { move: [0, 30, 0] }, to: { move: [0, 40, 10] }, back: .5, leaves: 'launch', gone: true, ...more } });
    const m = new Level(scene, { id: 'hand', name: 'Hand', data: data([hand('Hand', -60, { lasts: 1 }), hand('Hand under the stone', -100, {})]) }), [a, b] = m.setPieces.bodies, step = (z, seconds, balls = []) => { for (let i = 0; i < seconds * 60; i++) { m.playerPos.set(0, .1, z); m.setPieces.update(1 / 60, m.playerPos, balls, 0); } }, ball = z => ({ position: new THREE.Vector3(0, 6, z), radius: 6, velocity: new THREE.Vector3(0, 0, -25) });
    step(-40, .8); assert.ok(a.phase === 'done' && a.solid && a.mesh.position.y < 1.1, `it is down and carries him (${a.phase} ${a.solid} ${a.mesh.position.y})`); step(-40, 1); assert.ok(a.phase === 'leaving' && !a.solid && a.mesh.position.y > 5, 'then it lifts off'); step(-40, .6); assert.ok(a.phase === 'left' && !a.mesh.visible && !a.solid);
    step(-80, 3); assert.ok(b.phase === 'done' && b.solid, 'without a time of its own it waits for the stone'); step(-90, .1, [ball(-98)]); assert.equal(b.phase, 'leaving'); step(-90, .6); assert.equal(b.phase, 'left');
    m.setPieces.reset(at => at.z > -70); assert.ok(a.phase === 'left' && b.phase === 'ready' && !b.solid && b.mesh.position.y > 30, 'a retry keeps what is behind him and sets up what lies ahead'); step(-80, .8); assert.ok(b.phase === 'done' && b.solid && b.mesh.position.y < 1.1); m.dispose(); }
  { const pool = [stone(6), stone(6)], c = new BoulderChase({ ...chase, releases: [{ from: at(0), at: at(-30), drop: 0, breaks: 2, look: skull, roll: 90 }, null] }, pool, new THREE.Vector3(0, 0, -10)), up = new THREE.Vector3(0, 0, 1).applyQuaternion(pool[0].mesh.quaternion); assert.ok(up.y < -.99, 'a quarter turn on: it looks at the road');
    let z = -10, stuck = 0, gone = 0; for (let i = 0; i < 1500 && !gone; i++) { z = Math.max(-215, z - .4); c.update(1 / 60, new THREE.Vector3(0, 0, z)); if (c.actors[0].phase === 'jammed' && !stuck) stuck = i; if (c.actors[0].phase === 'gone') gone = i; } assert.ok(Math.abs(gone - stuck - 120) < 3, `it breaks two seconds after it got stuck (${gone - stuck})`); assert.ok(!pool[0].mesh.visible && c.actors[0].jamBox.isEmpty()); }
  l.dispose(); console.log('storm: data rules, strokes, rings, beats, flash spacing, what only a flash shows, retries, the editor, the road\'s light, thrown boulders and the skull hold');
});
