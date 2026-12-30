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
    assert.ok(close(b, next.p[0] - next.w - next.wallRise[0]), pipe.nm + ' shared lip X');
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
  const boxes = stops.length + of('crate').length - keys.length;
  const metrics = { bowls: pipes.length, spines, stops: stops.length, keys: keys.length, bars: of('rail').length, boxes };
  assert.deepEqual(metrics, level === main
    ? { bowls: 55, spines: 23, stops: 15, keys: 2, bars: 8, boxes: 163 }
    : { bowls: 8, spines: 4, stops: 0, keys: 1, bars: 1, boxes: 46 });
  results.push({ level: level.name, metres: gates[0].p[0], ...metrics });
}
assert.equal(hoard.hudMode, 'bonus');
assert.ok(!hoard.components.some(c => c.t === 'clock' || c.t === 'bonusplatform'));
assert.equal(main.components.filter(c => c.t === 'bonusplatform').length, 1);
assert.equal(main.components.filter(c => c.t === 'vertramp' && c.amp).length, 6);
assert.equal(main.components.filter(c => c.t === 'phasepad').length, 3);
assert.equal(main.components.filter(c => c.t === 'crumble').length, 5);
assert.deepEqual(main.components.filter(c => c.loopSide).map(c => c.loopRadius), [4, 5.5, 7]);
const cameras = main.components.filter(c => c.t === 'camnode');
assert.equal(cameras.length, 1);
const [view] = cameras;
assert.ok(view.cameraView && view.cameraPosition[0] === view.cameraTarget[0] && view.cameraPosition[2] > 0);
assert.ok(view.s[0] > sources.ANCIENT_GATES_LENGTH && sources.ANCIENT_GATES_LENGTH > 2300);
assert.deepEqual(sources.ANCIENT_GATES_SECTIONS.map(s => s.court),
  ['sun', 'jade', 'ember', 'crown'].flatMap(court => Array(4).fill(court)));
console.log(results);
