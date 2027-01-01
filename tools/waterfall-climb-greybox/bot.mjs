// Run from the repository root. See docs/WATERFALL_CLIMB_GREYBOX.md for the lines.
// The course and the bonus room use their own source data and can be checked separately.
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';
import { runSpillway } from './bonus.mjs';
import { checkSpillwayContacts } from './bonus-contacts.mjs';
import { inputs } from './line.mjs';
import { project, frame, FOUNTAIN } from './course.mjs';
import { checkCrystalCage, checkPools, checkTurns, watchCurrent } from './survey.mjs';
import { checkContacts } from './contacts.mjs';
import { checkShore } from './shoreline.mjs';

const args = process.argv.slice(2);
const number = (name, fallback) => Number(args.find(a => a.startsWith('--' + name + '='))?.split('=')[1] ?? fallback);
const from = number('from', 1), to = number('to', 19), late = number('late', 0), clock = number('clock', 0);
const entry = number('entry', 0);
const all = args.includes('--all'), bonus = args.includes('--bonus'), trial = args.includes('--trial');
const board = trial || args.includes('--board');
const keys = args.includes('--keys'), high = args.includes('--high'), trace = args.includes('--trace');
assert(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && from <= to && to <= 19);
assert(Number.isInteger(entry) && Math.abs(entry) <= 75);
assert(Number.isFinite(clock) && Number.isInteger(late) && late >= -4 && late <= 5);
if (trial) assert(!bonus && !all && from === 1 && to === 19, 'Use --trial for a full race from spawn');
const id = 'waterfall-climb-greybox';

// The runner's DOM stub deliberately gives every model request an empty 404.
// Report that once instead of printing a stack for each missing model.
const warn = console.warn;
let fallback = false;
console.warn = (...args) => {
  const response = args[1]?.response;
  if (response?.url === '' && response.status === 404 &&
      /^(?:(Crate|Metal|Explosive) sculpt could not load|Limewire log art unavailable)/.test(args[0])) {
    if (!fallback) warn('Headless fixture using fallback model visuals.');
    fallback = true;
  } else warn(...args);
};

await withBlockworksRuntime(async r => {
  const { p, l, source, server } = r;
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  assert.ok(normalizeCustomLevelData(structuredClone(source)), 'Must survive the level editor');
  assert.equal(source.components.filter(c => c.t === 'gate').length, 1);
  if (args.includes('--shore')) {
    await checkShore(r);
    return;
  }
  if (args.includes('--contacts')) {
    assert.ok(!trial);
    const contacts = bonus ? checkSpillwayContacts : checkContacts;
    await contacts(r);
    // The shipped character plants its feet at the end of a climb. Also
    // exercise this landing path alongside the runner's short pop.
    const { JAK_DIRECT_PHYSICS } = await server.ssrLoadModule('/src/animation/jakDirectMotion.ts');
    p.onFootJumpStudy = { ...JAK_DIRECT_PHYSICS, flip: true };
    await contacts(r);
    console.log('PASS', source.name, bonus
      ? 'banks, overhead clearance, ledge climbs, moving pads and lock'
      : 'pad recoveries, open water, stone faces, moss, camera and rope Nitro');
    return;
  }
  if (args.includes('--sealed')) {
    assert.ok(!bonus && !trial);
    checkCrystalCage(r);
    console.log('PASS', source.name, 'Nitro blocked the crystal from all four directions');
    return;
  }
  if (!bonus) {
    const { kineticPose } = await server.ssrLoadModule('/src/kineticPlatforms.ts');
    const { cameraViewAt } = await server.ssrLoadModule('/src/cameraViews.ts');
    checkPools(l, r.THREE, kineticPose);
    checkTurns(l, r.THREE, cameraViewAt);
  }
  r.report = { actions: [], evidence: [] };
  const position = () => p.pos.toArray().map(n => n.toFixed(2)).join(' ');
  const log = (...a) => console.log((r.frame * r.dt).toFixed(2), ...a);
  let stage = from;
  const mark = n => {
    stage = n;
    if (stage <= to) log(source.groups.find(g => g.id === stage).nm, position(), p.cratesBroken, 'boxes');
  };
  if (from > 1 && !bonus) {
    const start = source.components.find(c => c.t === 'checkpoint' && c.grp === from);
    assert.ok(start, 'No checkpoint for scene ' + from);
    const { d } = project(start.p[0], start.p[2], 0, -12, FOUNTAIN + 412);
    const { tx, tz } = frame(d);
    const position = new r.THREE.Vector3(...start.p);
    position.y += .1;
    p.respawn(l, true, false, { position, heading: new r.THREE.Vector3(tx, 0, tz) });
  }
  // The only optional placement and clock change are before the first input.
  l.time = clock;
  l.update(0);
  if (!bonus) {
    r.stepFor(20);
    assert.ok(p.grounded, 'Unsupported start');
  }
  if (trial) {
    // Run back to the stopwatch. The game swaps in the numbered boxes and
    // removes the bonus and checkpoints when the player touches it.
    const target = l.clockPickup.box.getCenter(new r.THREE.Vector3());
    for (let i = 0; i < 120 && !p.ttActive; i++) {
      r.tick({ moveX: target.x - p.pos.x, moveY: p.pos.z - target.z });
    }
    assert.ok(p.ttActive && l.timeTrial, 'Missed the stopwatch');
  }
  const direct = bonus && args.includes('--direct');
  const rush = bonus && args.includes('--rush');
  assert.ok(!rush || !direct, 'Choose the rushed crossing or the direct exit');
  const samples = bonus
    ? runSpillway(r, { board, direct, rush, retry: args.includes('--retry'), bellFirst: args.includes('--bell-first') })
    : inputs(p, l, { from, all, board, keys, high, late, entry, mark });
  const cargo = () => p.cratesBroken - l.checkpoints.filter(cp => cp.active).length;
  const checkCurrent = bonus ? null : watchCurrent(l, source);
  let mounted = false, boardBoxes = 0;
  for (const sample of samples) {
    if (stage > to || p.state === 'finished') break;
    const carving = board && stage === 11;
    const before = carving ? cargo() : 0;
    const pose = r.tick(sample);
    checkCurrent?.();
    if (carving && p.freeSkate) {
      mounted = true;
      boardBoxes += cargo() - before;
    }
    if (trace && r.frame % 10 === 0) log(position(), pose.state, pose.ground, p.cratesBroken);
    assert.ok(!pose.bailing && pose.state !== 'dead' && pose.state !== 'gameover', 'Lost at ' + position());
    if (trial) assert.ok(p.ttActive || pose.state === 'finished', 'Lost the time trial');
  }
  if (board && !bonus && from <= 11 && to >= 11) {
    assert.ok(mounted, 'Missed the board descent');
    const count = source.components.filter(c => c.grp === 11 && c.t === 'crate').length;
    if (all) assert.equal(boardBoxes, count, 'Missed a cluster on the board');
    log(boardBoxes + '/' + count, 'downhill boxes taken on the board');
  }
  if (!bonus && to < 19) assert.equal(stage, to + 1, 'Did not reach the next scene');
  const total = l.totalCrates - l.bonusCrateTotal;
  if (bonus || to === 19) {
    assert.equal(p.state, 'finished', 'Did not enter the gate');
    if (bonus ? !direct && !rush : from === 1 && all) assert.equal(p.cratesBroken, total, 'Missed a box');
    if (!bonus && from <= 16) assert.equal(p.hasCrystal, all, 'Check the crystal detour');
  }
  if (trial) {
    assert.ok(p.ttTime > 0 && p.ttTime <= l.medalTimes.gold, 'Missed gold at ' + p.ttTime.toFixed(2));
    log('PASS', source.name, 'gold in', p.ttTime.toFixed(2), 'seconds');
  } else log('PASS', source.name, p.cratesBroken + '/' + total, 'boxes', p.hasCrystal ? 'and crystal' : '');
}, {
  modulePath: '/src/levels/waterfall-climb-greybox.ts',
  levelId: bonus ? 'bonus-' + id : id,
  source: levels => bonus ? levels.WATERFALL_CLIMB_GREYBOX_BONUS : levels.WATERFALL_CLIMB_GREYBOX_LEVEL,
}).finally(() => { console.warn = warn; });
