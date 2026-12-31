import assert from 'node:assert/strict';
import { courses, sources } from './ancient-gates-sources.mjs';

const close = (a, b) => Math.abs(a - b) < .001;
const [main, hoard] = courses;
const results = [];
for (const level of courses) {
  const { components, spawn, killY } = level;
  const of = t => components.filter(c => c.t === t);
  const pipes = of('vertramp'), platforms = of('platform'), gates = of('gate'), stops = of('checkpoint');
  const [zone] = of('zone'), groups = new Map(level.groups.map(g => [g.id, g]));
  assert.equal(groups.size, level.groups.length);
  assert.ok(components.every(c => groups.has(c.grp)));
  assert.equal(gates.length, 1);
  assert.equal(of('zone').length, 1);
  assert.ok(zone.sideOn && zone.dir === 'E');
  assert.ok(level.alwaysSkate && of('crystal').length === 0);
  const supports = ([x, y, z]) => platforms.some(c => c.edgeGrinding !== false &&
    Math.abs(x - c.p[0]) < c.s[0] / 2 - 1 && Math.abs(z - c.p[2]) < c.s[2] / 2 - 1 &&
    Math.abs(y - c.p[1] - c.s[1] / 2) < .2);
  assert.ok(supports(spawn));
  for (const c of [...stops, ...gates, ...of('clock'), ...of('bonusplatform')]) {
    assert.ok(supports(c.p), c.nm + ' must have a stable floor');
    if (c.to) assert.ok(supports(c.to), c.nm + ' return must be supported');
  }
  assert.ok(stops.every((c, i) => c.boards && (!i || c.p[0] > stops[i - 1].p[0])));
  for (const c of [...pipes, ...platforms, ...of('rail'), ...gates]) {
    assert.equal(c.p[2], 0, c.nm);
    assert.ok(Math.abs(zone.p[0] - c.p[0]) < zone.s[0] / 2, c.nm);
    if (c.t === 'rail') assert.ok(c.pts.every(p => !p[1]), c.nm + ' runs along the line');
    if (c.t === 'platform' && c.edgeGrinding === false) assert.ok(c.nm.endsWith(' · plinth'));
  }

  let spines = 0;
  for (const [i, pipe] of pipes.entries()) {
    assert.ok(pipe.sideOn && pipe.vkind === 'half' && pipe.yaw === 0);
    const [x, y] = pipe.p;
    const [left, right] = pipe.wallRise, [lead, trail] = pipe.wallDeck;
    const a = x - pipe.w - left - lead, b = x + pipe.w + right + trail;
    assert.ok(killY < y - (pipe.amp ?? 0) - 6);
    const base = components.find(c => c.nm === pipe.nm + ' · plinth');
    assert.ok(base && close(base.p[0] - base.s[0] / 2, a) && close(base.p[0] + base.s[0] / 2, b), pipe.nm);
    const top = base.p[1] + (base.t === 'mover' ? 0 : base.s[1] / 2);
    assert.ok(close(top, y - .06) && base.edgeGrinding === false, pipe.nm + ' clear underside');
    const motion = c => [c.axis, c.speed, c.amp, c.phase];
    assert.deepEqual(motion(base), motion(pipe), pipe.nm + ' plinth follows its pipe');
    const next = pipes[i + 1];
    if (trail || !next || next.wallDeck[0] || next.wallRise[0] < 2) continue;
    const start = next.p[0] - next.w - next.wallRise[0];
    if (!close(b, start)) {
      assert.ok(start > b && of('pit').some(c => c.p[0] > b && c.p[0] < start),
        pipe.nm + ' leads to an explicit crossing');
      continue;
    }
    assert.ok(close(y + right, next.p[1] + next.wallRise[0]), pipe.nm + ' shared lip Y');
    assert.deepEqual(motion(pipe), motion(next), pipe.nm + ' shared lips must move together');
    ++spines;
  }
  const keys = of('crate').filter(c => c.kind === 'bang');
  for (const key of keys) {
    const bridge = of('mesh').find(c => c.grp === key.grp && c.outline);
    assert.ok(bridge && !groups.get(key.grp).editorOnly && bridge.p[0] > key.p[0]);
    assert.ok(of('pit').some(c => Math.abs(c.p[0] - bridge.p[0]) < 1));
  }
  const switches = of('crate').filter(c => c.kind === 'nitrobang');
  assert.equal(switches.length, +of('crate').some(c => c.kind === 'nitro'));
  for (const c of switches) {
    assert.ok(c.p[2] === 0 && supports(c.p), 'the green switch must be in the playable lane');
    assert.ok(gates[0].p[0] - c.p[0] >= 6 && gates[0].p[0] - c.p[0] <= 12, 'room to pay out before the gate');
  }
  const boxes = stops.length + of('crate').length - keys.length - switches.length;
  const metrics = { bowls: pipes.length, spines, stops: stops.length, keys: keys.length, bars: of('rail').length, boxes };
  assert.ok(spines && keys.length && of('trampoline').length, level.name);
  for (const c of of('trampoline')) {
    assert.equal(c.tex, 'wood', c.nm + ' keeps its timber frame and knotted rope bed');
    assert.ok(c.bounce > 0 && c.amp > 1 && c.s[2] > 1, c.nm + ' supports charged bounces');
    assert.ok(of('pit').some(p => Math.abs(p.p[0] - c.p[0]) < p.s[0] / 2 && p.p[1] < c.p[1]), c.nm);
  }
  for (const net of of('rigging')) {
    const charges = of('crate').filter(c => c.grp === net.grp);
    assert.ok(!groups.get(net.grp).editorOnly && net.amp && net.speed);
    assert.ok(charges.some(c => c.kind === 'tnt') && charges.some(c => c.kind === 'nitro'));
    for (const charge of charges) {
      assert.ok(Math.abs(charge.p[0] - net.p[0]) < net.w / 2 && charge.p[1] >= net.p[1] - net.len &&
        charge.p[1] < net.p[1], 'charge outside ' + net.nm);
    }
  }
  for (const swing of of('ropeswing')) assert.ok(swing.range && swing.cycle && swing.axis === 'x');
  for (const rail of of('rail').filter(c => c.turning)) {
    assert.deepEqual(rail.turning.axis, [0, 0, 1]);
    assert.ok(!rail.amp && rail.turning.speed && rail.drive && rail.pts.length === 2, rail.nm);
    assert.ok(rail.pts[0].every((n, i) => close(n, -rail.pts[1][i])), 'bar must turn about its middle');
  }
  results.push({ level: level.name, metres: gates[0].p[0], ...metrics });
}
assert.equal(hoard.hudMode, 'bonus');
assert.ok(!hoard.components.some(c => c.t === 'clock' || c.t === 'bonusplatform'));
assert.equal(main.components.filter(c => c.t === 'bonusplatform').length, 1);
const many = t => main.components.filter(c => c.t === t);
for (const type of ['rigging', 'ropeswing', 'enemy', 'trampoline'])
  assert.ok(many(type).length > 1, type + ' must recur');
assert.ok(many('rail').some(c => c.amp) && many('rail').some(c => c.turning));
// The lifting ends pass below as well as above the sill. Their low
// position must clear the fascia, including the painted end bands.
for (const [bar, deck] of [
  ['Second strand', 'Thread the eye'], ['Rattle', 'Bronze landing'], ['Escapement', 'Clock face'],
]) {
  const rail = many('rail').find(c => c.nm === bar), landing = many('platform').find(c => c.nm === deck);
  const [dx, , , dy] = rail.pts.at(-1);
  const x = rail.p[0] + dx, y = rail.p[1] + dy, top = landing.p[1] + landing.s[1] / 2;
  const flight = landing.p[0] - landing.s[0] / 2 - x;
  assert.ok(rail.axis === 'y' && flight > 1 && flight < 2, bar + ' exits clear of its receiver');
  assert.ok(y - rail.amp < top && y + rail.amp > top, bar + ' changes the landing');
  assert.ok(many('pit').some(c => c.nm === bar + ' · abyss' && c.p[0] + c.s[0] / 2 > x + 12 &&
    c.p[1] < y - rail.amp), bar + ' catches a fall at speed');
}
assert.ok(many('vertramp').some(c => c.amp));
assert.ok(many('phasepad').length && many('crumble').length && main.components.some(c => c.loopSide));
const cameras = main.components.filter(c => c.t === 'camnode');
assert.equal(cameras.length, 1);
const [view] = cameras;
assert.ok(view.cameraView && view.cameraPosition[0] === view.cameraTarget[0] && view.cameraPosition[2] > 0);
assert.ok(view.s[0] > sources.ANCIENT_GATES_LENGTH && sources.ANCIENT_GATES_LENGTH > 2300);
assert.deepEqual(sources.ANCIENT_GATES_SECTIONS.map(s => s.court),
  ['sun', 'jade', 'ember', 'crown'].flatMap(court => Array(4).fill(court)));
console.log(results);
