// Run a short passage from several slightly different approaches. See the route
// guide for what each one exercises. Use play.mjs for continuous gate checks.
//   node tools/merchant-wreck-greybox/approaches.mjs --hawser
//   node tools/merchant-wreck-greybox/approaches.mjs --net
//   node tools/merchant-wreck-greybox/approaches.mjs --fruit
//   node tools/merchant-wreck-greybox/approaches.mjs --chain
//   node tools/merchant-wreck-greybox/approaches.mjs --lifts
//   node tools/merchant-wreck-greybox/approaches.mjs --splinters
//   node tools/merchant-wreck-greybox/approaches.mjs --yard
//   node tools/merchant-wreck-greybox/approaches.mjs --shields
//   node tools/merchant-wreck-greybox/approaches.mjs --spar
//   node tools/merchant-wreck-greybox/approaches.mjs --kicker
//   node tools/merchant-wreck-greybox/approaches.mjs --lighter
//   node tools/merchant-wreck-greybox/approaches.mjs --tally
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { normalizeGameInput } from '../blockworks-runner.mjs';
import { line as interpolate, pilot, slipwayPosition } from './pilot.mjs';

const id = 'merchant-wreck-greybox';
const data = JSON.parse(readFileSync(new URL('../../src/levels/' + id + '.json', import.meta.url)));
const tasks = {
  '--hawser': hawser, '--net': gunRun, '--fruit': followFruit, '--chain': chainLocker,
  '--lifts': boardLifts, '--splinters': splinters, '--yard': lastYard, '--shields': shields,
  '--spar': bowsprit, '--kicker': kicker, '--lighter': lighter, '--tally': treasury,
};
const mode = process.argv[2];
assert(Object.hasOwn(tasks, mode) && process.argv.length === 3, 'Choose one of ' + Object.keys(tasks).join(', '));

// Retain the travel axes for every test. Use the bell before each board run
// and local starting positions for the other passages.
if (mode === '--hawser') {
  data.components = data.components.filter(c => c.grp === 3 || ['camnode', 'zone', 'gate'].includes(c.t));
} else if (mode === '--fruit') {
  data.components = data.components.filter(c => c.grp === 4 || c.grp === 5 || c.nm === 'Pilot house' || ['camnode', 'zone', 'gate'].includes(c.t));
} else if (mode === '--kicker' || mode === '--spar') {
  data.components = data.components.filter(c => c.grp === 13 || c.nm === 'Poop deck'
    || ['camnode', 'zone', 'gate', 'mover'].includes(c.t));
} else if (mode === '--lifts') {
  const decks = new Set(['The weighbeam', 'Up sling', 'Mast foot', 'Royal hoist · full stroke', 'Last capstan', 'Yard lift']);
  data.components = data.components.filter(c => decks.has(c.nm) || ['camnode', 'zone', 'gate'].includes(c.t));
} else if (mode === '--yard') {
  // Keep the winch the side-view pilot checks on its way through the ship.
  data.components = data.components.filter(c => ['camnode', 'zone', 'gate', 'crusher'].includes(c.t)
    || (c.grp === 10 && ['platform', 'mover'].includes(c.t)));
} else if (mode === '--shields') {
  data.components = data.components.filter(c => ['camnode', 'zone', 'gate'].includes(c.t)
    || (['platform', 'enemy', 'crate'].includes(c.t) && ((c.p[2] > -657 && c.p[2] < -628) || c.p[2] < -1190)));
} else if (mode === '--splinters' || mode === '--lighter') {
  const group = mode === '--splinters' ? 8 : 14;
  data.components = data.components.filter(c => ['camnode', 'zone', 'gate'].includes(c.t)
    || (c.grp === group && (c.t === 'platform' || c.t === 'crumble')));
} else if (mode !== '--net') {
  const local = mode === '--chain'
    ? c => c.t === 'gate' || c.t === 'crusher' || (c.t === 'platform' && [6, 7].includes(c.grp))
    : c => ['platform', 'crate', 'enemy', 'gate'].includes(c.t) && c.grp === 14 && c.p[2] < -1185;
  data.components = data.components.filter(c => ['camnode', 'zone'].includes(c.t) || local(c));
}

// Count in once at the approach to the first splinter. From then on, play
// the four taps at one-second intervals without looking for the next edge.
function splinters({ reset, tick, p, dt }) {
  const second = Math.round(1 / dt);
  for (const hold of [3, 5, 8]) {
    let clean = 0;
    for (let offset = -4; offset <= 4; offset++) {
      reset([214, 5.34, -560.18], 0, true);
      for (let i = 0; i < 3; i++) tick({});
      assert(p.grounded);
      let first = Infinity, contacts = 0;
      const label = 'hold ' + hold + ', offset ' + offset;
      for (let i = 0; i < 420 && p.pos.x < 260; i++) {
        if (first === Infinity && p.pos.x >= 219) first = i + 26 + offset;
        const t = i - first;
        const jump = t >= -hold && t < 3 * second && (t + hold) % second < hold;
        if (t >= 0 && t <= 3 * second && t % second === 0) assert(p.grounded, label);
        const ground = p.grounded;
        tick({ x: 1, jump });
        assert(!p.isBailing && p.pos.y > 4.67 && p.state !== 'hang' && p.state !== 'dead', label);
        if (!ground && p.grounded) {
          contacts++;
          if (contacts <= 3) assert.equal(p.groundHit?.mesh?.name, 'Keel splinter ' + contacts, label);
        }
      }
      assert(contacts === 4 && p.pos.x > 259 && p.grounded && p.pos.y > 6.44, label);
      clean++;
    }
    console.log('Hold', hold, 'ticks,', clean, 'runs on all four beats');
  }
}

// One takeoff into the last loose load, then vary the second jump by
// four ticks in either direction. Turn diagonally in three short taps or
// one hold. All turns use only Forward and Left on the keyboard.
function lighter({ reset, tick, p }) {
  const deck = data.components.find(c => c.nm === 'Last lighter');
  const near = deck.p[2] + deck.s[2] / 2;
  const mark = -542.14 - 627.444; // first release on the keyboard line
  let start = -542.14 - 618, steps = 0;
  function stand() {
    reset([380.401, 3.94, start]);
    for (let i = 0; i < 3; i++) tick({});
    assert(p.grounded);
  }
  // Keep the fraction of a tick between the trace and the painted stripe.
  stand();
  while (p.pos.z > mark && steps < 110) { tick({ y: 1 }); steps++; }
  assert(steps >= 5 && steps < 110);
  start += mark - p.pos.z;
  for (const side of ['taps', 12, 18, 24]) {
    let count = 0, least = Infinity;
    for (const wait of [1, 5, 9]) for (let shift = -4; shift <= 4; shift++) {
      stand();
      for (let i = 0; i < steps; i++) tick({ y: 1, jump: i >= steps - 5 });
      assert(Math.abs(p.pos.z - mark) < .002 && p.grounded);
      const label = [side, wait, shift].join(' ');
      let contacts = 0;
      for (let i = 0; i < 146 && p.pos.z > -542.14 - 647; i++) {
        const t = i - 67 - shift, turn = t - wait;
        const left = turn >= 0 && (side === 'taps' ? turn < 30 && turn % 12 < 6 : turn < side);
        const ground = p.grounded;
        tick({ y: left ? Math.SQRT1_2 : 1, x: left ? -Math.SQRT1_2 : 0, jump: t >= -5 && t < 0 });
        assert(!p.isBailing && p.state !== 'hang' && p.state !== 'dead' && p.pos.y > 3.25, label);
        if (!ground && p.grounded) {
          contacts++;
          if (contacts === 1) assert.equal(p.groundHit?.mesh?.name, 'Last load · give way', label);
          if (contacts === 2) least = Math.min(least, near - p.pos.z);
        }
      }
      assert(contacts === 2 && p.grounded && Math.abs(p.pos.y - 4.8) < .01, label);
      count++;
    }
    console.log('Turn', side, count, 'clean landings, shallowest', least.toFixed(3), 'm onto the lighter');
    assert(least > 0);
  }
}

// Cross both red planks in a straight line. Vary the last jump, the point at
// which D joins W and how long the player holds it. A grind on the island's
// edge can look like a successful catch at first. Ride far enough to tell.
function hawser({ reset, tick, p, l }) {
  let runs = 0, caught = 0, clean = 0;
  for (const turn of [247.5, 249, 250.35]) {
    let grabs = 0;
    for (let held = 21; held <= 39; held += 3) {
      for (const early of [.75, 1.05, 1.5, 1.8]) {
        reset([0, 5.26, -220.04], 32);
        const entry = pilot({ rails: true });
        const last = pilot({ rails: true, early, hold: 6 });
        let right = 0, pulled = false, riding = false;
        for (let i = 0; i < 760 && !p.isBailing && p.state !== 'dead' && -p.pos.z < 319; i++) {
          const s = -p.pos.z;
          if (p.state === 'grind') {
            if (s >= 270 && p.pos.y > 6.2 && p.freeSkate) riding = true;
            const lean = p.balance + .06 * p.balanceVel;
            tick({ x: Math.abs(lean) < .11 ? 0 : -Math.sign(lean), y: 1, grind: true });
          } else if (s > 247.5) {
            tick({ x: s > turn && right++ < held ? 1 : 0, y: 1, grind: s > 251 && s < 313 });
          } else tick((s < 241.2 ? entry : last)(p, l));
          if (p.state === 'hang') pulled = true;
        }
        runs++;
        if (pulled) grabs++;
        if (riding && -p.pos.z >= 319 && p.grounded && !p.isBailing) {
          caught++;
          if (!pulled) clean++;
        } else console.log('Missed', turn, held, early, p.state, p.pos.toArray());
      }
    }
    console.log('Turn at', turn, 'pull-ups', grabs, '/ 28');
  }
  console.log('Standing hawser on keys, clean', clean, 'caught', caught, 'out of', runs);
  assert.equal(caught, runs);
  assert(clean >= 77);
}

// Vary the lengths of the two steering inputs by up to three ticks each.
// Travel straight from there, including on the way down to the boarding net.
function gunRun({ reset, tick, p, l }) {
  let atRamp = 0, onNet = 0;
  for (let left = 15; left <= 21; left++) {
    for (let right = 32; right <= 38; right++) {
      reset();
      for (let i = 0; i < 3; i++) assert(p.warpCheckpoint(l, 1));
      assert.equal(l.activeCheckpoint, l.checkpoints[2]);
      const steer = pilot();
      let a = 0, d = 0, ramp = false, landed = false;
      for (let i = 0; i < 950 && !p.isBailing && p.state !== 'dead'; i++) {
        const s = -p.pos.z, input = steer(p, l);
        let side = 0;
        if (p.freeSkate && s >= 329 && s < 355 && a++ < left) side = -1;
        if (p.freeSkate && s >= 355 && d++ < right) side = 1;
        tick({ ...input, x: side, y: 1 });
        if (-p.pos.z >= 516 && p.grounded) ramp = true;
        if (p.state === 'rope') { landed = true; break; }
        if (p.pos.y < 1) break;
      }
      if (ramp) atRamp++;
      if (landed) onNet++;
      if (!landed) console.log('A', left, 'D', right, ramp ? 'missed net' : 'before net', p.pos.toArray());
    }
    console.log('Left for up to', left, 'ticks. Net catches so far', onNet, '/', (left - 14) * 7);
  }
  console.log('Made the ramp', atRamp, '/ 49. Aboard', onNet, '/', atRamp);
  assert(atRamp >= 48 && onNet === atRamp);
}

// Ignore the pilot's list of targets. Pick the left or right fruit at each
// fork and follow that line. Keep steering in flight. If the fruit makes
// the player turn hard there, the board starts a spin instead of steering.
function followFruit({ reset, tick, p, l }) {
  const forks = new Map();
  for (const c of data.components) {
    if (c.grp !== 4 || c.t !== 'wumpa') continue;
    const s = -c.p[2];
    if (!forks.has(s)) forks.set(s, []);
    forks.get(s).push(c.p[0]);
  }
  for (const port of [false, true]) {
    const line = Array.from(forks, ([s, xs]) => [s, port ? Math.min(...xs) : Math.max(...xs)]);
    line.sort((a, b) => a[0] - b[0]);
    line.push([536, 0]); // aim at the centre of the net
    const target = s => {
      const i = line.findIndex(([at]) => at > s);
      if (i <= 0) return i === 0 ? line[0][1] : 0;
      const [a, x] = line[i - 1], [b, y] = line[i];
      return x + (y - x) * (s - a) / (b - a);
    };
    let runs = 0, aboard = 0, freight = 0;
    for (const ahead of [12, 16, 20]) for (const ticks of [6, 12, 18]) for (const release of [1.5, 2.5, 3.5]) {
      reset();
      // In this slice the bell is the only checkpoint.
      assert(p.warpCheckpoint(l, 1));
      let next = 0, x = 0;
      for (let i = 0; i < 1200 && !p.isBailing && p.state !== 'dead' && p.state !== 'rope'; i++) {
        const s = -p.pos.z;
        if (!p.freeSkate || s >= 517) x = 0;
        else if (--next <= 0) {
          next = ticks;
          x = Math.max(-.83, Math.min(.83, (target(s + ahead) - p.pos.x) * .105));
        }
        const jump = [401, 462].some(edge => s >= edge - 10.25 && s < edge - release);
        tick({ x, y: Math.sqrt(1 - x*x), jump });
      }
      runs++;
      if (p.state === 'rope') {
        aboard++;
        if (p.cratesBroken === 3) freight++;
      } else console.log('Missed', port, ahead, ticks, release, p.pos.toArray());
    }
    console.log(port ? 'Port' : 'Starboard', aboard, '/', runs, 'all three boxes', freight);
    assert.equal(aboard, runs);
    assert.equal(freight, port ? runs : 0);
  }
}

function chainLocker({ reset, tick, p, l, dt }) {
  const [first, second, third] = l.crushers;
  const cycle = Math.round(first.cycle / dt);
  const count = [0, 0, 0];
  for (let n = 0; n < cycle; n++) {
    reset([first.x - 12.85, 10.51, -560.18], 8 * first.cycle + n * dt);
    // A player held at the side of a weight has had to wait. End the run
    // there instead of crediting a later opening as a continuous crossing.
    for (let i = 0; i < 450 && !p.isBailing && p.state !== 'dead' && p.pos.x < third.x + 2.2; i++) {
      const x = p.pos.x;
      tick({ x: 1 });
      if (i > 25 && p.pos.x - x < .02) break;
    }
    for (const [j, c] of [first, second, third].entries()) {
      if (p.pos.x > c.x + 2.2) count[j]++;
    }
  }
  console.log('Straight through at full speed, out of', cycle, count);
  assert(count[0] > cycle / 2 && count[0] === count[1] && count[1] === count[2]);
}

// Stand on each of the three red stripes. Start moving and press Jump together.
// Sweep the same interval around the bottom of the stroke on all three lifts.
// Keep ledge grabs separate so they don't inflate the clean boarding window.
function boardLifts({ reset, tick, p, l, dt }) {
  const stops = [
    ['Up sling', [1.7, 1.40, -153.25]],
    ['Royal hoist', [310.75, 6.53, -560.18]],
    ['Yard lift', [448.4, 16.48, -673.75]],
  ];
  assert.equal(l.movers.length, stops.length);
  const windows = [];
  for (const [i, [name, at]] of stops.entries()) {
    const m = l.movers[i], side = i === 1;
    const bottom = (3.5 * Math.PI - m.phase) / m.speed;
    const forward = side ? { x: 1 } : { y: 1 };
    const progress = () => side ? p.pos.x - at[0] : at[2] - p.pos.z;
    const clean = [];
    let line = '';
    for (let n = -100; n <= 100; n++) {
      // Level.update poses the deck before advancing its clock. Settle for
      // eight ticks and match the pose visible at the start of the press.
      reset(at, bottom + (n - 7) * dt, side);
      for (let j = 0; j < 8; j++) tick({});
      assert(p.grounded && Math.abs(progress()) < .02);
      const y = m.base.y - m.amp * Math.cos(m.speed * n * dt);
      assert(Math.abs(m.mesh.position.y - y) < .001);
      let result = '-';
      for (let j = 0; j < 80; j++) {
        tick({ ...forward, jump: j < 5 });
        if (p.state === 'hang') { result = 'h'; break; }
        if (p.pos.y < at[1] - 2.3 || p.isBailing || p.state === 'dead') break;
        if (p.grounded && progress() > 1.7) {
          assert.equal(p.groundHit?.moverId, i);
          clean.push(n);
          result = 'o';
          break;
        }
      }
      line += result;
    }
    console.log(name, 'ticks around bottom', clean[0], 'to', clean.at(-1), 'of 201 starts', line);
    windows.push([name, clean]);
  }
  for (const [name, open] of windows) {
    assert(open.includes(0) && open.length >= 43, name + ' should be open as the deck turns');
    assert.equal(open.length, open.at(-1) - open[0] + 1, name + ' skipped a landing inside the window');
  }
}

// Double off the shot locker, then make the single jump off the moving yard.
// Test the two contacts together. The yard's height at the second release also
// depends on when the player lands on it and starts running again.
function lastYard({ reset, tick, p, l }) {
  assert.equal(l.movers.length, 1);
  const period = 2 * Math.PI / data.components.find(c => c.t === 'mover').speed;
  const phases = 44;
  for (const [early, hold, double] of [[1.1, 5, 22], [1.5, 3, 19], [1.65, 3, 19], [1.65, 6, 22], [1.8, 3, 19]]) {
    let clear = 0, through = 0;
    for (let n = 0; n < phases; n++) {
      reset([400.35, 18.52, -560.18], 8 * period + period * n / phases);
      const steer = pilot({ early, hold, double });
      let boarded = false, grabbed = false;
      for (let f = 0; f < 440 && p.pos.x < 429 && p.pos.y > 12 && p.state !== 'dead' && !p.isBailing; f++) {
        tick(steer(p, l));
        if (p.grounded && p.groundHit?.moverId === 0) boarded = true;
        if (p.state === 'hang') grabbed = true;
      }
      if (boarded && p.grounded && p.pos.x >= 429) {
        through++;
        if (!grabbed) clear++;
      }
    }
    console.log('Release', early, 'hold', hold, 'second press', double, 'clean', clear, 'through', through, '/', phases);
    assert.equal(through, phases);
    if (early <= 1.65) assert.equal(clear, phases);
  }
}

// Try both ways past a guard, both counters, and a bad spin. On a shield
// impact let go of everything. How much room is left at the end of the skid?
function shields({ reset, tick, p, l }) {
  const posts = data.components.filter(c => c.foe === 'guard');
  const guards = l.enemies.filter(e => e.kind === 'guard');
  assert.equal(posts.length, 2);
  assert.equal(guards.length, 2);
  for (const [i, post] of posts.entries()) {
    const [x, y, z] = post.p;
    const deck = data.components.find(c => c.t === 'platform' && Math.abs(c.p[2] - z) <= c.s[2] / 2);
    const guard = guards[i];
    let count = 0, pushes = 0, clearance = Infinity;
    function approach(action, offset, mark = 0, speed = 1) {
      reset([x + offset, y + .04, z + 7.4]);
      const label = [post.nm, action, offset, mark, speed].join(' ');
      const before = p.bumps;
      let hit = Infinity, start = Infinity;
      count++;
      for (let n = 0; n < 375; n++) {
        if (p.pos.z - z <= mark) start = Math.min(start, n);
        const t = n - start;
        const side = action === 'left' ? -1 : action === 'right' ? 1 : 0;
        const dodge = side && t >= 0 && (p.pos.x - x) * side < 2.87;
        tick(n > hit ? {} : {
          x: dodge ? .94 * side : 0, y: dodge ? .18 : speed,
          jump: action === 'stomp' && t >= 0 && t < 3,
          grab: action === 'slide' && t >= 0 && t < 6,
          spin: action === 'spin' && t >= 0 && t < 6,
        });
        assert(!p.isBailing && p.state !== 'dead' && p.state !== 'hang' && p.pos.y > y - .28, label);
        if (p.bumps > before) {
          assert(action === 'run' || action === 'spin', label);
          hit = Math.min(hit, n);
          clearance = Math.min(clearance, deck.s[0] / 2 - Math.abs(p.pos.x - deck.p[0]),
            deck.s[2] / 2 - Math.abs(p.pos.z - deck.p[2]));
          if (n >= hit + 55 && p.grounded) { pushes++; return; }
        } else if (p.pos.z - z < -3.6) {
          assert.equal(!guard.alive, action === 'slide' || action === 'stomp', label);
          return;
        }
      }
      assert.fail('Stalled at ' + label);
    }
    for (const speed of [1, .5]) for (const side of [-2.85, 2.85]) approach('pass', side, 0, speed);
    for (const side of ['left', 'right']) for (const mark of [4.4, 3.9]) approach(side, 0, mark);
    for (const mark of [4.85, 4.6, 4.35, 4.1]) approach('stomp', 0, mark);
    for (const mark of [3.7, 3.3, 2.9, 2.5]) approach('slide', 0, mark);
    for (let j = -16; j <= 16; j++) {
      approach('run', j * .2);
      for (const mark of [3.55, 2.65, 1.75]) approach('spin', j * .2, mark);
    }
    console.log(post.nm, count, 'approaches,', pushes, 'shoves, minimum room', clearance.toFixed(2), 'm');
    assert(pushes > 0 && clearance > .85);
  }
}

function treasury({ reset, tick, p, l }) {
  const button = l.crates.find(c => c.nitroBang);
  assert.equal(l.crates.length, 6);
  assert(button);
  // The sideways approach to the switch depends on the turn round the
  // guard. Try it first from that deck, then carry the jump into the turn.
  for (const lighter of [false, true]) {
    let clean = 0;
    const holds = lighter ? [[.4, 4, 24], [1.1, 5, 22], [1.65, 3, 19]] : [[1.1, 5, 22]];
    const lanes = lighter ? [-2.6, -.85] : [-1.4, -1.9, -.9];
    for (const [early, hold, double] of holds) {
      for (const x of lanes) for (const z of [0, .03, .06, .09, .12, .14]) {
        const y = lighter ? 4.84 : 5.24;
        reset([379.03 + x, y, (lighter ? -1188.25 : -1203.1) - z]);
        const steer = pilot({ boxes: true, early, hold, double });
        for (let i = 0; i < 410 && !p.isBailing && p.state !== 'dead' && -p.pos.z < 1222; i++) tick(steer(p, l));
        const boxes = l.crates.filter(c => !c.nitroBang && !c.alive && !c.pending).length;
        if (boxes === 5 && button.bangUsed && -p.pos.z >= 1222) clean++;
        else console.log('Start', x, z, early, 'boxes', boxes, 'switch', button.bangUsed, p.pos.toArray());
      }
    }
    const runs = holds.length * lanes.length * 6;
    console.log(lighter ? 'From the lighter' : 'From the deck', 'cleared all five and used the switch', clean, '/', runs);
    assert.equal(clean, runs);
  }

  // A player going straight past the guard can tag the switch with the
  // outside of a spin. Walking the very same line must still work. Keep
  // the spin marks fixed on the floor when moving the switch in the editor.
  let hits = 0;
  for (const lane of [-2.65, -2.5, -2.357, -2.2, -2.05]) {
    for (let mark = -1; mark < 14; mark++) {
      reset([379.03 + lane, 5.24, -1208.9]);
      const start = mark < 0 ? Infinity : 1214.62 + .15 * mark;
      let press = Infinity;
      for (let i = 0; i < 124 && -p.pos.z < 1221.48; i++) {
        if (-p.pos.z >= start) press = Math.min(i, press);
        tick({ y: 1, spin: i >= press && i < press + 6 });
        if (-p.pos.z >= 1214) assert(p.speed > 8.9, `Bumped the switch on lane ${lane} at mark ${mark}`);
      }
      assert(-p.pos.z >= 1221.48 && p.grounded && !p.isBailing);
      if (mark < 0) {
        assert(!button.bangUsed);
        assert(Math.abs(p.pos.x - 379.03 - lane) < .01, 'A straight run must stay straight');
      } else {
        // The last line is deliberately at the very tip of the swing.
        if (lane <= -2.2) assert(button.bangUsed, `Missed on lane ${lane} at mark ${mark}`);
        if (button.bangUsed) hits++;
      }
    }
  }
  console.log('Rolling spins on five lines past the switch', hits, '/ 70');
  assert(hits >= 66);
}

// Start at save 11. Hold Forward, steer right of the windlass, then left at
// the fourth hoop. Check the fast and coasting lines with just two key presses.
// The player has to ride the spar itself and pass the stump at the other end.
function bowsprit({ reset, tick, p, l }) {
  const spar = l.setPieces.bodies.find(body => body.physical && body.mesh.name === 'Falling bowsprit · load bearing');
  assert(spar);
  for (const charge of [false, true]) {
    const margins = [];
    for (const turn of [200, 208, 216]) for (const right of [18, 21]) {
      reset();
      assert(p.warpCheckpoint(l, 1));
      let solid, contact, rightUntil = 0, leftUntil = 0;
      for (let i = 0; i < 680; i++) {
        const s = -p.pos.z - 560;
        if (spar.solid) solid ??= i;
        if (p.grounded && p.groundHit?.mesh === spar.mesh) contact ??= i;
        if (s >= 326 && p.grounded) break;
        if (!rightUntil && p.freeSkate && s >= turn) rightUntil = i + right;
        if (!leftUntil && s >= 281) leftUntil = i + right + 8;
        const side = i < rightUntil ? 1 : i < leftUntil ? -1 : 0;
        tick({ x: side * Math.SQRT1_2, y: side ? Math.SQRT1_2 : 1, jump: charge && p.freeSkate });
        assert(!p.isBailing && p.state !== 'dead' && p.pos.y > 18, 'lost the launch at ' + s);
      }
      assert(contact > solid, 'the spar must settle before the first contact');
      assert(-p.pos.z >= 886 && p.grounded && p.freeSkate && p.speed > 14, 'stopped at the broken stump');
      margins.push(contact - solid);
    }
    console.log(charge ? 'Holding Jump' : 'Coasting', 'ticks solid before contact', ...margins);
  }

  // Follow the low fruit alone. Ignore the branch up to the tow on the outside
  // of the bank. Aim 12–20 metres ahead, adjusting every 0.1–0.3 seconds.
  const trail = data.components.filter(c => c.grp === 13 && c.t === 'wumpa').map(c => {
    const { s, u } = slipwayPosition(l, { x: c.p[0], z: c.p[2] });
    return [s, u];
  }).filter(([s, u]) => s <= 394 && u < 5).sort((a, b) => a[0] - b[0]);
  assert(trail[0][0] < 215 && trail.at(-1)[0] > 390);
  for (const charge of [false, true]) {
    const speeds = [];
    for (const ahead of [12, 16, 20]) for (const ticks of [6, 12, 18]) {
      reset();
      assert(p.warpCheckpoint(l, 1));
      let next = 0, x = 0, rode = false;
      for (let i = 0; i < 1050; i++) {
        const { s, u } = slipwayPosition(l, p.pos);
        assert(!p.isBailing && p.state !== 'dead' && p.pos.y > 9, 'lost the fruit trail at ' + s);
        if (p.grounded && p.groundHit?.mesh === spar.mesh) rode = true;
        if (s > 389 && p.grounded) break;
        if (!p.freeSkate) x = 0;
        else if (--next <= 0) {
          next = ticks;
          x = Math.max(-.83, Math.min(.83, (interpolate(trail, s + ahead) - u) * .105));
        }
        tick({ x, y: Math.sqrt(1 - x*x), jump: charge && p.freeSkate });
      }
      assert(rode && p.grounded && p.freeSkate && slipwayPosition(l, p.pos).s > 389, 'missed the bank');
      speeds.push(p.speed);
    }
    console.log(charge ? 'Holding Jump' : 'Coasting', speeds.length, 'to the bank, speed range',
      Math.min(...speeds).toFixed(1), Math.max(...speeds).toFixed(1));
  }
}

// Coast through the bank and break the six cases. Charge as the first
// painted bar passes under the wheels. Sweep the response to the last thin
// bar, including releases so late that the ramp itself launches the board.
function kicker({ reset, tick, p, l }) {
  const marks = data.components.filter(c => c.nm === 'Jump the wash').map(c => {
    const at = [];
    for (let i = 0; i < c.vertices.length; i += 3) {
      const x = c.p[0] + c.vertices[i], z = c.p[2] + c.vertices[i + 2];
      at.push(slipwayPosition(l, { x, z }).s);
    }
    return Math.min(...at);
  }).sort((a, b) => a - b);
  assert.equal(marks.length, 4);
  const [begin, , release] = marks;
  let clean = 0, airborne = 0;
  for (let delay = 0; delay <= 24; delay++) {
    reset();
    assert(p.warpCheckpoint(l, 1));
    const steer = pilot({ boxes: true });
    const before = clean;
    let pop = Infinity;
    for (let i = 0; i < 1300 && !p.isBailing && p.state !== 'dead'; i++) {
      const { s } = slipwayPosition(l, p.pos);
      if (s >= release && !Number.isFinite(pop)) pop = i + delay;
      if (i === pop && !p.grounded) airborne++;
      tick({ ...steer(p, l), jump: s >= begin && i < pop });
      if (s < 400) continue;
      if (p.state === 'hang' || p.pos.y < 10) break;
      if (s > 430 && p.grounded) {
        assert(i >= pop && p.freeSkate && p.state === 'ride' && p.cratesBroken === 6);
        clean++;
        break;
      }
    }
    if (clean === before) console.log('Check release', delay, 'ticks after the third bar', p.state, p.pos.toArray());
  }
  console.log('All six cases to the far deck', clean, '/ 25. Already in the air on release', airborne);
  assert.equal(clean, 25);
  assert(airborne > 0 && airborne < clean);
}

// Node has no asset server. The boxes still have their usual collider.
const warn = console.warn;
console.warn = (...args) => {
  if (!/sculpt could not load/.test(String(args[0])) || !String(args[1]).includes('fetch for ""')) warn(...args);
};

await withSkateRuntime(({ THREE, level: l, player: p, scene, CONST }) => {
  const dt = CONST.fixedStep;
  p.enterLevel(id);
  p.competitionMode = false;
  p.endlessDeaths = true;
  p.rawInput = makeInput();
  let prev;
  function reset(at, time = 0, side = mode === '--chain' || mode === '--yard') {
    prev = {};
    l.time = time;
    l.update(0);
    const heading = side ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, -1);
    p.respawn(l, true, false, at ? { position: new THREE.Vector3(...at), heading } : undefined);
    l.update(0);
    scene.updateMatrixWorld(true);
  }
  function tick(q) {
    prev = normalizeGameInput({
      moveX: q.x ?? 0, moveY: q.y ?? 0, jumpHeld: q.jump, spinHeld: q.spin, grabHeld: q.grab, grindHeld: q.grind,
    }, prev);
    p.rawInput = prev;
    p.beginFixedStep();
    p.step(dt, prev, l);
    l.update(dt);
    p.flushLevelCrateRewards(l);
    p.commitRenderStep(l);
    prev.consumeEdges();
  }
  tasks[mode]({ reset, tick, p, l, dt });
}, { animationScheme: 'D', levelEntry: { id, name: data.name, data } });
