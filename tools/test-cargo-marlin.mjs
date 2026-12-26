// The cargo bot and the marlin (src/enemies/carrier.ts, leaper.ts), and the four fields that put any enemy in time with him
// (`wake`, `phase`, `cycle`, `aloft`), played with the real Player in the real Level.
//
//   node tools/test-cargo-marlin.mjs        (part of npm run check:enemies)
//
// What is asserted:
//   · THE FIELDS: an enemy with `wake` stands at the start of its round until he is that near, in every attempt; `phase` is
//     that much of its round already gone; `cycle` is how long the round is; `aloft` leaves it where it was put; the level
//     normaliser refuses them where they mean nothing, and a level read back out of the game still has them;
//   · THE CARGO BOT keeps its beat; what it holds is one of the level's own boxes; from the front one Spin takes the box and
//     only a second one the bot; between the two it hurts nobody; from behind one is enough; close to an edge the first one
//     sends it overboard, a wall behind it stops it, and hit late in a turn it does not jump; an arrow in its arms throws him and goes on throwing; steel carries him along; a burning TNT comes
//     after him; and a death gives everything back;
//   · THE MARLIN gives a beat's warning; it kills on the way up; from the top on its back throws him, pays once and only sends
//     it home for a round; a Spin is the end of it, and three rounds later another one leaps in its time.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const BEAT = 28;
await withSkateRuntime(async ({ THREE, server, Level, player: p, level: stock, CONST }) => {
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { CARRIER } = await server.ssrLoadModule('/src/enemies/carrier.ts');
  const { LEAPER } = await server.ssrLoadModule('/src/enemies/leaper.ts');
  const DT = CONST.fixedStep, made = [];
  stock.dispose(); p.competitionMode = false;
  const deck = (z0, z1) => ({ t: 'platform', p: [0, -.5, (z0 + z1) / 2], s: [40, 1, Math.abs(z1 - z0)] });
  const data = (parts, floor) => ({ v: 1, name: 'lab', spawn: [0, .1, 0], killY: -40, crateLayoutRevision: 1, components: [floor, { t: 'gate', p: [0, 0, -150] }, ...parts] });
  const build = (parts, floor = deck(40, -160)) => { for (const old of made.splice(0)) old.dispose(); const scene = new THREE.Scene(), level = new Level(scene, { id: '__lab', name: 'lab', data: data(parts, floor) }); scene.updateMatrixWorld(true); made.push(level); return level; };
  let was = {};
  const step = (level, hand = {}) => {
    const key = name => ({ [`${name}Held`]: !!hand[name], [`${name}Pressed`]: !!hand[name] && !was[name], [`${name}Released`]: !hand[name] && !!was[name] });
    p.step(DT, makeInput({ moveX: hand.x ?? 0, moveY: hand.y ?? 0, ...key('jump'), ...key('spin'), ...key('grind') }), level); was = hand; level.update(DT);
  };
  const start = (level, z, { board = false, run = true } = {}) => {
    was = {}; level.reset(true); p.respawn(level, true); p.pos.set(0, .01, z); p.prevPos.copy(p.pos); p.grounded = true; p.state = 'ride'; p.freeSkate = board; p.speed = run ? board ? 12 : 9 : 0;
    for (let i = 0; i < 3; i++) step(level, { y: run ? 1 : 0 });
    deaths = p.totalDeaths;
  };
  let deaths = 0;
  const dead = () => p.totalDeaths > deaths || p.state === 'dead';
  const drop = (z, y, vVel = 0) => { p.pos.set(0, y, z); p.prevPos.copy(p.pos); p.state = 'air'; p.grounded = false; p.vVel = vVel; };
  const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);

  // ---- the fields -----------------------------------------------------------
  {
    const level = build([
      { t: 'enemy', foe: 'grunt', p: [0, 0, -40], range: 3, speed: 3, yaw: 90, wake: 12 },
      { t: 'enemy', foe: 'spiker', p: [14, 0, -40], range: 9, speed: 3, yaw: 90, wake: 20 },
      { t: 'enemy', foe: 'spinner', p: [-14, 0, -40], wake: 20, phase: 1, cycle: 4 * BEAT / 60 },
      { t: 'enemy', foe: 'grunt', p: [8, 0, -90], range: 3, speed: 3, yaw: 90, phase: .5 },
      { t: 'enemy', foe: 'airlane', p: [-8, 6, -90], range: 0, speed: 0, aloft: true },
      { t: 'enemy', foe: 'grunt', p: [-8, 6, -100], range: 0, speed: 0 },
    ]), [crab, patrol, whirler, ahead, high, seated] = level.enemies;
    near(ahead.group.position.z, -88.5, 1e-6, 'half a second of its round is gone before it begins');
    near(high.baseY, 6, 1e-6, 'an aerial crossing that is aloft stays there'); near(seated.baseY, 0, 1e-6, '...and what is not is seated on the floor');
    const arrivals = [];
    for (const wait of [0, 37, 90]) {
      start(level, 0, { run: false });
      for (let i = 0; i < wait; i++) step(level);
      near(crab.group.position.z, -40, 1e-6, 'a crab he has not come near to stands at its post'); assert.equal(patrol.state, 'patrol', '...and a patrol has not seen him');
      let woke = 0;
      for (let n = 1; p.pos.z > -41 && n < 500 && !dead(); n++) { step(level, { y: 1, x: p.pos.z < -20 && p.pos.x < 3.4 ? .5 : 0 }); if (!woke && !crab.asleep) woke = n; }
      assert.ok(!dead() && woke > 0, 'it wakes'); arrivals.push([crab.group.position.z, patrol.state, patrol.group.position.z, whirler.state, whirler.stateT].map(v => typeof v === 'number' ? v.toFixed(3) : v).join(' '));
    }
    assert.equal(new Set(arrivals).size, 1, `whenever he comes, they are where they were the last time: ${arrivals.join(' | ')}`);
    start(level, 30, { run: false });
    const turns = [];
    p.pos.set(-14, .01, -26); p.prevPos.copy(p.pos);
    for (let n = 0, last = whirler.state; n < 400; n++) { step(level); if (whirler.state !== last) { turns.push(n); last = whirler.state; } }
    near(turns[2] - turns[0], 4 * BEAT, 0, 'a whirler keeps the round it was given'); near(turns[1] - turns[0], 43, 1, '...with its blades in for three eighths of it');
    const ok = part => normalizeCustomLevelData(data([part], deck(40, -160))) !== null, foe = { t: 'enemy', foe: 'grunt', p: [0, 0, -40] };
    assert.ok(ok({ ...foe, wake: 8, phase: 1, cycle: 2, aloft: true }) && ok({ ...foe, foe: 'carrier', carry: 'tnt' }));
    for (const bad of [{ wake: 0 }, { wake: -3 }, { cycle: 0 }, { phase: -1 }, { phase: 61 }, { carry: 'wood' }, { foe: 'carrier', carry: 'nitro' }, { foe: 'carrier', carry: 'bang' }, { aloft: 'yes' }]) assert.ok(!ok({ ...foe, ...bad }), `refused: ${JSON.stringify(bad)}`);
    assert.ok(!ok({ t: 'crate', p: [0, 0, -40], kind: 'wood', wake: 8 }), 'only an enemy wakes');
  }

  // ---- the cargo bot --------------------------------------------------------
  const V = 8 / (4 * BEAT / 60), bot = extra => ({ t: 'enemy', foe: 'carrier', p: [0, 0, -30], range: 4, speed: V, yaw: 90, ...extra });
  {
    const level = build([bot({ carry: 'multihit', phase: .5, wake: 30 }), { t: 'crate', p: [6, 0, -10], kind: 'wood' }, { t: 'enemy', foe: 'leaper', p: [0, 2, -80], range: 3, amp: 9, cycle: 2 }]), [e] = level.enemies;
    assert.equal(level.crates.length, 2); assert.equal(level.totalCrates, 2, 'the box in its arms is one of the level\'s'); assert.equal(e.cargo, level.crates.find(c => c.multiHit));
    const back = level.captureData();
    { const foes = back.components.filter(c => c.t === 'enemy'); assert.equal(back.components.filter(c => c.t === 'crate').length, 1, 'read back out of the game its box is part of the bot');
      assert.deepEqual([foes[0].foe, foes[0].carry, foes[0].phase, foes[0].wake, foes[1].foe, foes[1].amp, foes[1].cycle], ['carrier', 'multihit', .5, 30, 'leaper', 9, 2]); }
  }
  {
    const level = build([bot()]), [e] = level.enemies, marks = [];
    start(level, 30, { run: false });
    for (let n = 0, last = e.state; n < 600; n++) { step(level); if (e.state !== last) { marks.push(n); last = e.state; } near(e.cargo.box.min.y, CARRIER.lift, 1e-6, 'its box is carried level'); near(Math.hypot(e.cargo.mesh.position.x - e.group.position.x, e.cargo.mesh.position.z - e.group.position.z), CARRIER.lead, 1e-6, '...and out in front of it'); }
    assert.deepEqual(marks.slice(1).map((n, i) => n - marks[i]).slice(0, 6), [BEAT, 4 * BEAT, BEAT, 4 * BEAT, BEAT, 4 * BEAT], 'four beats to roll, one to turn');
  }
  for (const board of [false, true]) {
    const level = build([bot({ range: 14 })]), [e] = level.enemies, who = board ? 'riding' : 'running';
    /** On at it from the front, a Spin `gap` before its box and another one `later` steps on. */
    const meet = (gap, later) => {
      start(level, -4, { board }); let hit = -1, box = -1;
      for (let n = 0; n < 400; n++) {
        if (hit < 0 && p.pos.z - e.cargo.mesh.position.z < gap) hit = n;
        const k = n - hit, spin = hit >= 0 && (k < 3 || later > 0 && k >= later && k < later + 3);
        step(level, { y: 1, spin }); if (box < 0 && !e.cargo.alive) box = n - hit;
        if (!e.alive) return { end: 'down', at: n - hit, box }; if (dead()) return { end: 'dead', at: n - hit, box };
        if (hit >= 0 && p.pos.z < e.group.position.z - 3) return { end: 'past', at: n - hit, box };
      }
      return { end: 'nothing', box };
    };
    for (const later of [28, 31, 34, 38]) { const r = meet(2.2, later); assert.deepEqual([r.end, r.box >= 0 && r.box < 6], ['down', true], `${who}: one Spin for the box, one ${later} steps later for the bot (${JSON.stringify(r)})`); near(r.at, later, 2, `${who}: it falls to the second one`); }
    assert.notEqual(meet(2.2, 0).end, 'down', `${who}: one Spin from the front is not enough`);
    start(level, -4, { board }); for (let n = 0; n < 400 && !dead() && e.alive; n++) step(level, { y: 1 });
    assert.ok(e.alive && dead() || board, `${who}: without a Spin it is no use to run at it`);
  }
  {
    // From behind it has no shield, and what it held falls.
    const level = build([bot({ p: [0, 0, -40], range: 12, phase: 12 / V + .5 })]), [e] = level.enemies;
    for (const board of [false, true]) {
      start(level, -16, { board });
      for (let n = 0, hit = -1; n < 300 && e.alive && !dead(); n++) { if (hit < 0 && p.pos.z - e.group.position.z < 1.9) hit = n; step(level, { y: 1, spin: hit >= 0 && n - hit < 3 }); }
      assert.ok(!e.alive && !dead(), 'one Spin from behind is the end of it');
      for (let n = 0; n < 40; n++) step(level);
      assert.ok(!e.cargo.alive || Math.abs(e.cargo.box.min.y) < .02, 'the box it held is broken or down on the floor');
    }
    level.reset(true); assert.ok(e.alive && e.cargo.alive && e.cargo.held, 'and a new attempt has both of them again');
    // Beaten with a TNT in its arms, it drops it burning: landed on beside its box or hit from behind, that goes off all the same.
    const [bomber] = build([bot({ p: [0, 0, -40], range: 3, carry: 'tnt' })]).enemies, field = made[0];
    start(field, 0, { run: false }); step(field); field.killEnemy(bomber, undefined, undefined, undefined, 'stomp'); let gone = -1;
    for (let n = 0; n < 260 && gone < 0; n++) { step(field); if (!bomber.cargo.alive) gone = n; }
    near(gone, 179, 2, 'a TNT it drops burns, and goes off');
    // At the edge of a deck its box is out over the water: beaten there, it lets go of it over the deck.
    const edge = build([bot({ p: [0, 0, -32], range: 3 })], deck(22, -35.4)), [last] = edge.enemies; start(edge, -10, { run: false });
    for (let n = 0; n < 600 && !(last.state === 'patrol' && last.dir < 0 && last.group.position.z < -34.8); n++) step(edge);
    assert.ok(last.cargo.mesh.position.z < -35.6, '(its box is over the edge)'); edge.killEnemy(last); for (let n = 0; n < 60; n++) step(edge);
    assert.ok(last.cargo.alive && last.cargo.box.min.z < -34.2 && last.cargo.mesh.position.z > -35.4 && Math.abs(last.cargo.box.min.y) < .02, `beaten at the edge it leaves its box on the deck (${last.cargo.mesh.position.z.toFixed(2)})`);
  }
  {
    // Whatever part of its round is over when it begins, it begins alike wherever he has fallen before.
    const level = build([{ t: 'enemy', foe: 'spiker', p: [0, 0, -40], range: 8, speed: 4, phase: 3 }, { t: 'enemy', foe: 'sentry', p: [6, 0, -40], phase: 2, cycle: 3 }]), marks = [];
    for (const z of [0, -34, -46]) { start(level, 0, { run: false }); p.pos.set(0, 0, z); level.playerPos.copy(p.pos); level.reset(false); marks.push(level.enemies.map(e => `${e.state} ${e.stateT.toFixed(3)} ${e.group.position.z.toFixed(3)} ${e.dir}`).join(' | ')); }
    assert.equal(new Set(marks).size, 1, `a head start does not depend on where he fell: ${marks.join('  //  ')}`);
  }
  {
    // Close to an edge the first Spin sends it overboard.
    const level = build([bot({ p: [0, 0, -32], range: 3 })], deck(22, -36)), [e] = level.enemies;
    start(level, -20, { run: false });
    for (let n = 0; n < 600 && !(e.state === 'patrol' && e.dir > 0 && e.group.position.z > -34.6 && e.group.position.z < -34); n++) step(level);
    p.pos.z = e.cargo.mesh.position.z + 2.1; p.prevPos.copy(p.pos); p.speed = 9;
    let over = false;
    for (let n = 0; n < 60; n++) { step(level, { y: n < 4 ? 1 : 0, spin: n < 3 }); over ||= !e.alive && e.flungT !== undefined; }
    assert.ok(over && !dead(), 'shoved over the edge it goes overboard');
  }
  {
    // A wall, a box or a higher floor behind it stops it.
    for (const [what, part] of [['a wall', { t: 'wall', p: [0, 0, -36.25], s: [8, 4, .5] }], ['a box', { t: 'crate', p: [0, 0, -36.5], kind: 'metal' }], ['a higher floor', { t: 'platform', p: [0, .5, -38], s: [8, 1, 4] }]]) {
      const level = build([bot({ p: [0, 0, -32], range: 3 }), part]), [e] = level.enemies;
      start(level, -20, { run: false });
      for (let n = 0; n < 600 && !(e.state === 'patrol' && e.dir > 0 && e.group.position.z > -34.6 && e.group.position.z < -34); n++) step(level);
      p.pos.z = e.cargo.mesh.position.z + 2.1; p.prevPos.copy(p.pos); p.speed = 9; let back = 0;
      for (let n = 0; n < 60; n++) { step(level, { y: n < 4 ? 1 : 0, spin: n < 3 }); back = Math.min(back, e.group.position.z); }
      assert.ok(e.alive && !e.cargo.alive, `${what} behind it: it only loses its box`); assert.ok(back > -35.55 && back < -35.2, `${what} behind it stops it (${back.toFixed(2)})`);
    }
    // Its box gone while it turns: it is shoved from where it stands, however far round it is.
    const level = build([bot({ p: [0, 0, -40], range: 6 })]), [e] = level.enemies;
    for (const at of [4, 12, 18, 25]) {
      start(level, -10, { run: false }); for (let n = 0; n < 900 && !(e.state === 'turn' && Math.round(e.stateT * 60) === at); n++) step(level);
      // (he is over the middle of its lane: it is shoved out beyond the end of it)
      e.cargo.alive = false; let far = 0; for (let n = 0, z = e.group.position.z; n < 200; n++) { p.pos.set(0, 5, e.x0 + 6); step(level); far = Math.max(far, Math.abs(e.group.position.z - z)); z = e.group.position.z; }
      assert.ok(far < .45, `hit ${at} steps into its turn it is never moved further than a shove (${far.toFixed(2)} m in one step)`); assert.ok(e.group.position.z > e.x0 - .5 && e.group.position.z < e.x1 + .5, '...and is back on its lane');
    }
  }
  {
    const on = (carry, extra) => { const level = build([bot({ carry, ...extra })]), [e] = level.enemies; start(level, 0, { run: false }); for (let n = 0; n < 30; n++) step(level); drop(e.cargo.mesh.position.z + e.dir * .5, 5); return [level, e]; };
    let [level, e] = on('metalbounce', { range: 15 }); const throws = [];
    for (let n = 0; n < 200 && throws.length < 4 && !dead(); n++) { const v = p.vVel; const to = e.cargo.mesh.position.z - p.pos.z; step(level, { y: Math.max(-1, Math.min(1, -to * 1.5 - e.dir * .45)) }); if (v < 0 && p.vVel > 3) throws.push(p.vVel); }
    assert.ok(throws.length > 3 && throws.slice(0, 4).every(v => Math.abs(v - 16) < .6), `an arrow in its arms throws him and goes on throwing (${throws.map(v => v.toFixed(1))})`); assert.ok(e.alive && e.cargo.alive);
    [level, e] = on('metal');
    for (let n = 0; n < 60; n++) step(level);
    const from = p.pos.z, box = e.cargo.mesh.position.z;
    assert.ok(p.grounded && Math.abs(p.pos.y - e.cargo.box.max.y) < .05, 'steel is a step'); for (let n = 0; n < 40; n++) step(level);
    near(p.pos.z - from, e.cargo.mesh.position.z - box, .06, '...that carries him along'); assert.ok(Math.abs(e.cargo.mesh.position.z - box) > .5 && !dead());
    [level, e] = on('tnt');
    let lit = -1, blown = -1, ran = 0;
    for (let n = 0; n < 420 && blown < 0; n++) {
      const z = e.group.position.z; step(level, { y: lit >= 0 && n < lit + 120 ? -1 : 0 });
      if (lit < 0 && e.cargo.fuse !== undefined) lit = n; if (e.state === 'chase') ran = Math.max(ran, Math.abs(e.group.position.z - z) / DT); if (lit >= 0 && !e.cargo.alive) blown = n;
    }
    assert.ok(lit >= 0, 'landed on, its TNT burns'); near(ran, V * CARRIER.chase, .05, 'it comes after him with it'); near(blown - lit, 179, 2, 'until it goes off');
    for (let n = 0; n < 30; n++) step(level); assert.ok(!e.alive, '...and takes the bot with it');
  }

  // ---- the marlin -----------------------------------------------------------
  {
    const level = build([{ t: 'enemy', foe: 'leaper', p: [0, 2.2, -30], range: 0, amp: 11, yaw: 90, cycle: 4 * BEAT / 60 }], deck(40, -26)), [e] = level.enemies;
    start(level, 6, { run: false });
    const marks = []; let top = -99;
    for (let n = 0, last = e.state; n < 500; n++) { step(level); top = Math.max(top, e.group.position.y); if (e.state !== last) { marks.push([e.state, n]); last = e.state; } }
    const spouts = marks.filter(m => m[0] === 'spout').map(m => m[1]), leaps = marks.filter(m => m[0] === 'leap').map(m => m[1]);
    near(top, 2.2, .01, 'it leaps as high as it was told to'); near(leaps[1] - leaps[0], 4 * BEAT, 0, 'once a round'); near(leaps[1] - spouts.filter(n => n < leaps[1]).pop(), BEAT, 0, 'a beat after its spout');
    /** He is there at step `at` of its leap: falling on it, in its way, or spinning. */
    const meet = (how, at) => {
      start(level, 6, { run: false }); for (let n = 0; n < 400 && !(e.state === 'leap' && Math.round(e.stateT * 60) === at); n++) step(level);
      drop(e.group.position.z + (how === 'fall' ? .3 : how === 'touch' ? 1.2 : 1.7), how === 'fall' ? e.box.max.y + .25 : e.group.position.y - .5, how === 'fall' ? -8 : 0);
      for (let k = 0; k < 40; k++) { step(level, { y: how === 'touch' ? 1 : 0, spin: how === 'spin' && k < 3 }); if (dead()) return 'dead'; if (e.state === 'bonk') return p.vVel > 12 ? 'thrown' : 'bonk'; if (!e.alive) return 'down'; }
      return 'nothing';
    };
    for (const at of [2, 8, 14, 20]) assert.equal(meet('fall', at), 'dead', `on the way up it is all bill (${at})`);
    for (const at of [26, 30, 34, 38]) assert.equal(meet('fall', at), 'thrown', `from the top on its back throws him (${at})`);
    for (const at of [5, 20, 32, 44]) { assert.equal(meet('touch', at), 'dead', `in its way he dies (${at})`); assert.equal(meet('spin', at), 'down', `a Spin beats it (${at})`); }
    meet('fall', 30); assert.ok(e.alive, 'landed on, it is only sent home'); const was = [];
    for (let n = 0, last = e.state; n < 5 * 112; n++) { step(level); p.pos.set(0, 1, 6); if (e.state !== last) { was.push([e.state, n]); last = e.state; } }
    const next = was.find(m => m[0] === 'leap')[1]; assert.ok(next > 4 * BEAT && next < 9 * BEAT, `and is back after a round's rest (${next})`);
    assert.equal(meet('spin', 20), 'down'); { const begun = Math.round((e.fish.t - LEAPER.warn) * 60); let n = 0;
      for (; n < 9 * 4 * BEAT && !(e.alive && e.state === 'leap'); n++) { step(level); p.pos.set(0, 1, 6); }
      near(n + begun, 3 * 4 * BEAT, 1, 'after a Spin another one leaps three rounds later, in time'); near(e.group.rotation.x, 0, 1e-9, '(and does not tumble)'); assert.ok(e.group.visible); }
    level.reset(true); assert.equal(level.killEnemy(e, undefined, undefined, undefined, 'stomp'), true, 'the first landing pays'); assert.equal(level.killEnemy(e, undefined, undefined, undefined, 'stomp'), false, '...and no other');
  }
  for (const old of made) old.dispose();
  console.log('PASS cargo bot and marlin: shield, one-two, overboard, spring, step, burning TNT; spout, leap, back and Spin; wake, phase, cycle, aloft and their limits.');
});
