// Low Road: the downhill rules on their own, and then the REAL Player and Level ridden from top to bottom.
//
//   node tools/test-low-road.mjs        (npm run check:low-road)
//
// What is asserted:
//   · THE ROAD read back from a level's camera nodes is the road that was laid out: place, bend and slope;
//   · THE RIDE: a tuck is faster than standing and a slide is slower; in a hard bend a slide holds, standing nearly
//     holds and a tuck lets go, and the shake that warns of it comes first; a tap is a short slide and a hold a long
//     one;
//   · THE FALL: up the bank he gets up, down the drop it is one attempt;
//   · THE TRAFFIC: carts are met where the level puts them, with the horn first; what is close, what is struck and what
//     a spin sends flying; a cart waits for whoever is down or stands about until he is past it, keeps its distance,
//     from him and from the next cart, goes round roadworks and the ends of rails, and stays on the road at both ends
//     of it; stones lie still in good time and leave a way through; the same run meets the same things;
//   · EACH ROAD: the level survives the import normaliser; a careful rider and a fast one both reach the gate from
//     where they start, on the controls alone and inside the edges, in the time a run should take; all the way down the
//     game's own camera goes through no cart, has no cone between it and him and keeps his head in the picture, in a
//     jump off a rail as well; no cart drives through another, a crate or a rail; over the line he slides to a stand in
//     his own lane, on the road and not over it, and nothing
//     behind it takes the run from him; a grind along the broken edge runs on over every joint of the road; every
//     checkpoint puts him back on the board facing down the road, and he gets away from it;
//   · THE GAME AROUND IT: both kinds of fall, a combo carried from one slide to the next by a tuck, a cart struck and
//     not flown through, batted away, rolled up to and leaned on, a walk down the road after a fall; and no other level
//     is ridden by any of this.
//
// Every road is a run of its own beside the others: `rules`, `coast`, `canyon` or `forest` runs that one alone.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const PARTS = ['rules', 'coast', 'canyon', 'forest'], part = process.argv[2], started = Date.now();
const took = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;
if (!part) {
  const run = name => new Promise(done => spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }).on('exit', code => done(code ?? 1)));
  process.exit(Math.max(...await Promise.all(PARTS.map(run))));
}
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} should be within ${by} of ${b}`);
const DT = 1 / 60;

if (part === 'rules') await rules(); else await road(part);
console.log(`Low Road, ${part}: ok (${took()})`);

async function rules() {
  const entry = `export * from './src/downhill/course'; export * from './src/downhill/road'; export * from './src/downhill/ride';
    export * from './src/downhill/fall'; export * from './src/downhill/traffic';`;
  const { outputFiles } = await build({ stdin: { contents: entry, resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const m = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

  // ---- the road -------------------------------------------------------------
  const course = new m.DownhillCourse([[80, 0, .14], [70, 1 / 45, .16], [60, 0, .2], [90, -1 / 40, .12], [120, 0, .17]], { at: [3, 90, -4], heading: .2 });
  const nodes = [];
  for (let s = 0; s < course.length; s += 6) { const [x, y, z] = course.place(s, 0); nodes.push({ x, y, z }); }
  { const [x, y, z] = course.place(course.length, 0); nodes.push({ x, y, z }); }
  const road = new m.DownhillRoad(nodes, { halfWidth: 3.75, forgiving: [40, 90] });
  near(road.length, course.length, .5, 'the length of the road');
  const out = { x: 0, y: 0, z: 0 }, spot = { s: -1, u: 0 };
  for (let s = 10; s < course.length - 10; s += 7) for (const u of [-3.6, 0, 3.6]) {
    const [x, y, z] = course.place(s, u);
    road.place(s, u, out);
    assert.ok(Math.hypot(out.x - x, out.z - z) < .12, `the road read back at ${s} m lies ${Math.hypot(out.x - x, out.z - z).toFixed(3)} m from where it was laid`);
    if (!u) near(out.y, y, .06, `its height at ${s} m`);
    road.locate(x, z, s, spot);
    near(spot.s, s, .4, `finding ${s} m again`); near(spot.u, u, .12, `and how far across at ${s} m`);
  }
  for (const s of [40, 115, 130, 180, 255, 340]) { near(road.bend(s), course.at(s).bend, .0015, `the bend at ${s} m`); near(road.fall(s), course.at(s).fall, .012, `the slope at ${s} m`); }
  assert.equal(road.forgiven(20), 1); assert.equal(road.forgiven(95), 0);
  assert.ok(m.validDownhill({ halfWidth: 4 }) && !m.validDownhill({ halfWidth: 4, wings: true }) && !m.validDownhill({ halfWidth: NaN }) &&
    !m.validDownhill({ halfWidth: 4, forgiving: [9, 2] }) && !m.validDownhill({ halfWidth: 4, traffic: [{ kind: 'cart', at: 5, way: 'over', speed: 9 }] }), 'only a road is taken for a road');
  assert.ok(m.validDownhill({ halfWidth: 4, earth: '#b4603a' }) && !m.validDownhill({ halfWidth: 4, earth: 'red' }) && !m.validDownhill({ halfWidth: 4, earth: 7 }), 'its earth has a colour');
  assert.ok(new m.DownhillRoad(nodes, { halfWidth: 4, earth: '#b4603a' }).earth === '#b4603a' && /^#[0-9a-f]{6}$/.test(road.earth), 'or the usual one');

  // ---- the ride: a point on wheels down a road of one bend and one slope ------
  const roll = ({ v, bend = 0, slope = .16, tuck = 0, brake = 0, steer = 0, seconds, forgiven = 0 }) => {
    const ride = new m.DownhillRide(), at = { speed: v, drift: 0, u: 0, halfWidth: 3.75, slope, forgiven, bend: () => bend };
    const log = { ride, at, strained: null, out: null, most: 0, slide: 0 };
    for (let t = 0; t < seconds; t += DT) {
      const push = ride.step(DT, { steer: typeof steer === 'function' ? steer(at) : steer, tuck, brake: t < brake }, at);
      at.speed = Math.max(0, at.speed + push.gain * DT);
      at.drift += (push.turn * at.speed - at.speed * at.speed * bend) * DT;
      at.u += at.drift * DT;
      if (ride.depth > .5) log.slide += DT;
      log.most = Math.max(log.most, Math.abs(at.u));
      if (log.strained === null && ride.strain > .3) log.strained = t;
      if (log.out === null && Math.abs(at.u) > 3.95) log.out = t;
    }
    return log;
  };
  const up = roll({ v: 24, seconds: 12 }).at.speed, tucked = roll({ v: 24, tuck: 1, seconds: 12 }).at.speed;
  assert.ok(tucked > up + 6, `a tuck is faster: ${tucked.toFixed(1)} against ${up.toFixed(1)} m/s`);
  assert.ok(tucked < 42, `but not without end: ${tucked.toFixed(1)} m/s`);
  const slid = roll({ v: 30, brake: 1.5, seconds: 1.5 });
  assert.ok(slid.at.speed < 24, `a slide of a second and a half takes the speed off: ${slid.at.speed.toFixed(1)} m/s`);
  assert.ok(slid.ride.depth === 1, 'with the board right across');
  const tap = roll({ v: 26, brake: .1, seconds: 2 }), hold = roll({ v: 26, brake: 1, seconds: 2 });
  assert.ok(tap.slide > .05 && tap.slide < .5 && hold.slide > tap.slide + .3, `a tap is a short slide (${tap.slide.toFixed(2)} s), a hold a long one (${hold.slide.toFixed(2)} s)`);
  assert.equal(tap.ride.depth, 0, 'and both come back');
  // 24 m/s round 43 m asks for 13.4 m/s²: more than anybody holds standing up (9), less than a slide does (15)
  const hard = 1 / 43, into = at => Math.max(-1, Math.min(1, .5 - at.u * .4 - at.drift * .3));
  const stood = roll({ v: 24, bend: hard, slope: .14, steer: into, seconds: 2.2 }), folded = roll({ v: 24, bend: hard, slope: .14, tuck: 1, steer: into, seconds: 2.2 });
  const across = roll({ v: 24, bend: hard, slope: .14, brake: 2.2, steer: into, seconds: 2.2 });
  assert.equal(across.out, null, `sliding, he stays on: ${across.most.toFixed(2)} m from the middle`);
  assert.ok(folded.out !== null && folded.out < 1.6, 'tucked, he is carried off');
  assert.ok(stood.out === null || stood.out > folded.out + .3, 'standing up he lasts longer');
  assert.ok(folded.strained !== null && folded.out - folded.strained > .5, `the wheels shake first: ${(folded.out - folded.strained).toFixed(2)} s before he is over the edge`);
  assert.equal(roll({ v: 24, bend: 1 / 70, slope: .06, tuck: 1, steer: into, seconds: 2.2, forgiven: 1 }).out, null, 'where the road forgives, a tuck holds');
  const twice = [0, 1].map(() => roll({ v: 25, bend: hard, brake: .7, steer: .3, seconds: 3 }).at);
  assert.deepEqual([twice[0].speed, twice[0].u], [twice[1].speed, twice[1].u], 'the same hands ride the same line');
  const steered = [1, -1].map(steer => roll({ v: 24, brake: .5, steer, seconds: .5 }).ride.side);
  assert.deepEqual(steered, [1, -1], 'the hand goes down on the side he steers to');

  // ---- the fall -------------------------------------------------------------
  const fallen = (drop, out, rises, steep = false) => { const fall = new m.RoadFall(); fall.begin(1); let lost = null; for (let t = 0; t < 6; t += DT) { const now = fall.step(DT, drop(t), out(t), steep, false, t > rises); if (now === 'losing') lost = t; if (now === 'gone') return { lost, gone: t }; } return { lost, gone: null }; };
  assert.deepEqual(fallen(() => .5, t => Math.min(3, t * 2), 2), { lost: null, gone: null }, 'beside the road he gets up');
  const deep = fallen(t => t * 9, t => t * 6, 9);
  assert.ok(deep.lost > 1.5 && deep.lost < 2 && deep.gone - deep.lost < .6, `down the drop he is watched a moment and gone: ${JSON.stringify(deep)}`);
  const bank = t => Math.min(3, t * 4), stopped = fallen(bank, bank, 1.1, true);
  assert.ok(stopped.lost > 1 && stopped.lost < 1.3, `on a steep bank he does not climb back: ${JSON.stringify(stopped)}`);
  assert.deepEqual(fallen(bank, bank, 1.1), { lost: null, gone: null }, 'on a gentle one he does');
  assert.ok(m.roadFallLaunch(34).turn <= m.ROAD_FALL.turnMost && m.roadFallLaunch(34).out > m.roadFallLaunch(12).out, 'faster is farther, and never a blur');

  // ---- the traffic ------------------------------------------------------------
  const meetings = [{ kind: 'cart', at: 200, way: 'up', speed: 14 }, { kind: 'cart', at: 330, way: 'down', speed: 7.5 },
    { kind: 'stones', at: 470, from: 1 }, { kind: 'cones', at: 560, side: 1, length: 42 }];
  assert.ok(m.validMeetings(meetings) && !m.validMeetings([{ kind: 'stones', at: 4, from: 0 }]) && !m.validMeetings([{ kind: 'cones', at: 4, side: 1, length: 1e6 }]) && !m.validMeetings([{ ...meetings[0], speed: 26 }]), 'what a level may put on its road');
  const drive = (u, { v = 26, swinging = false, from = 0, traffic = new m.RoadTraffic(meetings, 800, 3.75) } = {}) => {
    const seen = [], rider = { s: from, u, v, lift: 0, up: true, afoot: false, swinging };
    traffic.reset(from);
    for (let t = 0; rider.s < 680; t += DT) {
      rider.s += v * DT; rider.u = typeof u === 'function' ? u(rider.s) : u;
      for (const event of traffic.step(DT, rider)) seen.push({ ...event, phase: event.cart?.phase, s: rider.s, t });
    }
    return seen;
  };
  const kinds = seen => seen.map(e => e.kind);
  const wide = s => s < 270 ? 2.4 : -2.6; // right of the one coming up, left of everything else
  assert.deepEqual(kinds(drive(wide)).filter(k => k !== 'horn' && k !== 'stone'), [], 'there is a way past all of it');
  const close = drive(s => s < 270 ? .1 : s < 420 ? -.2 : -2.6), shaves = close.filter(e => e.kind === 'close');
  assert.equal(shaves.length, 2, `going by close is noticed, both ways: ${kinds(close)}`);
  near(shaves[0].s, 200, 6, 'the first cart is met where the level puts it'); near(shaves[1].s, 330, 8, 'and so is the slow one');
  const horn = close.find(e => e.kind === 'horn');
  assert.ok(shaves[0].t - horn.t > .8, `the horn comes first, by ${(shaves[0].t - horn.t).toFixed(2)} s`);
  const struck = drive(s => s < 270 ? -1.9 : -2.6).find(e => e.kind === 'hit');
  assert.ok(struck?.square && struck.phase === 'hit', 'in its lane he is struck square on');
  const beside = drive(s => s < 270 ? -1 : -2.6).find(e => e.kind === 'hit'), rail = drive(s => s < 270 ? -2.85 : -2.6).find(e => e.kind === 'hit');
  assert.ok(beside && !beside.square && beside.side === 1, 'caught by its side he is spun off it, away from it');
  assert.ok(rail?.square && rail.side === 1, 'between it and the edge there is no room for that: he goes back over it, and toward the middle');
  assert.equal(drive(s => s < 270 ? -1.9 : -2.6, { swinging: true }).find(e => e.kind === 'swung')?.phase, 'flung', 'mid-spin it is the cart that goes');
  // On a road as wide as the levels' own it is the same: nobody is thrown off the road by the outer side of a cart, whether it
  // drives in its lane or close to the middle, and nobody slips through the slant of the roadworks.
  for (const half of [3.75, 5.25]) for (const lane of [half * m.ROAD_TRAFFIC.lane, 2.1]) {
    const hits = [{ ...meetings[0], lane: -lane }, ...meetings.slice(1)], hit = off => drive(s => s < 270 ? off - lane : 1.15 - half, { traffic: new m.RoadTraffic(hits, 800, half) }).find(e => e.kind === 'hit');
    for (const off of [-.95, -.7, -.5]) assert.ok(hit(off)?.square && hit(off).side === 1, `on a road ${half * 2} m wide, struck ${-off} m outside the middle of a cart at ${lane.toFixed(2)} m, he goes back over it: ${JSON.stringify([hit(off)?.square, hit(off)?.side])}`);
    assert.ok(hit(.95) && !hit(.95).square && hit(.95).side === 1, 'and off its inner side he is spun, with a lane to land in');
  }
  for (const half of [3.75, 5.25]) for (let u = .5; u < half; u += .06)
    assert.ok(drive(s => s < 500 ? 1.15 - half : u, { traffic: new m.RoadTraffic([meetings[3]], 800, half) }).some(e => e.kind === 'cone'), `into the closed lane ${u.toFixed(2)} m from the middle of a road ${half * 2} m wide he goes through no cone`);
  assert.ok(m.shaveWorth(0, 30) > m.shaveWorth(1, 30) && m.shaveWorth(1, 30) > 0, 'closer is worth more');
  const pile = new m.RoadTraffic(meetings, 800, 3.75), { stones } = pile.stones[0];
  let still = null; pile.reset(0);
  for (let s = 0, t = 0; s < 470; s += 26 * DT, t += DT) { pile.step(DT, { s, u: -2.6, v: 26, lift: 0, up: true, afoot: false, swinging: false }); if (still === null && stones.every(stone => stone.rolled === 1)) still = (470 - s) / 26; }
  assert.ok(still > 1, `the stones lie still ${still?.toFixed(2)} s before he is there`);
  assert.ok(stones.filter(stone => stone.r >= m.ROAD_TRAFFIC.trip).every(stone => stone.u - stone.r > -1.6), 'and none that would trip him is in the far lane');
  const short = new m.RoadTraffic([meetings[2]], 800, 3.75), hurry = { s: 436, u: 1.2, v: 26, lift: 0, up: true, afoot: false, down: false, swinging: false };
  for (short.reset(430); hurry.s < 500; hurry.s += 26 * DT) assert.ok(!short.step(DT, hurry).length && short.stones[0].rolling < 0, 'put down close before the place he meets none of them: they would still be rolling');
  assert.ok(pile.cones.filter((_, i) => i < 5).every((cone, i, all) => !i || cone.u0 < all[i - 1].u0) && pile.cones.every(cone => cone.u0 > .5), 'the cones turn him over to the open side');
  assert.deepEqual(drive(close => close < 270 ? .1 : -2.6).map(e => [e.kind, e.s]), drive(close => close < 270 ? .1 : -2.6).map(e => [e.kind, e.s]), 'the same run meets the same things');
  const kept = new m.RoadTraffic(meetings, 800, 3.75); kept.reset(250);
  assert.deepEqual(kept.carts.map(cart => cart.phase), ['gone', 'waiting'], 'after a fall, what was met already is not met again');

  // Whoever has hit him waits until he is out of the way, and then drives on. Nobody walks through a cart, and none
  // runs into the back of somebody standing on his board.
  const one = (meeting, him) => { const traffic = new m.RoadTraffic([meeting], 800, 3.75); traffic.reset(0); return { cart: traffic.carts[0], him: { s: 100, u: -1.95, v: 26, lift: 0, up: true, afoot: false, swinging: false, ...him }, step() { this.him.s += this.him.v * DT; return traffic.step(DT, this.him).map(e => e.kind); } }; };
  const met = one({ kind: 'cart', at: 200, way: 'up', speed: 14 }), { cart, him } = met;
  while (!met.step().includes('hit')) assert.ok(him.s < 260, 'in its lane he is struck');
  // (thrown a long way down the bank he is still the one it hit, for as long as he lies there)
  Object.assign(him, { s: cart.s + 2, u: -9, v: 0, up: false });
  for (let t = 0; t < 9; t += DT) met.step();
  assert.ok(cart.phase === 'hit' && cart.v === 0, 'it stays where it struck him until he is on his feet');
  Object.assign(him, { s: cart.s - 9, u: -1.95, afoot: true });
  for (let t = 0; t < 9; t += DT) assert.ok(!met.step().includes('against') && cart.s - him.s > 4, `it waits for him to get out of the way: ${(cart.s - him.s).toFixed(1)} m off`);
  Object.assign(him, { s: cart.s - 1.2 });
  assert.ok(met.step().includes('against'), 'he cannot walk through it');
  Object.assign(him, { s: cart.s - 5, u: 2.4 });
  for (let t = 0; t < 9; t += DT) met.step();
  assert.equal(cart.phase, 'gone', 'and then it drives on');
  const behind = one({ kind: 'cart', at: 200, way: 'down', speed: 7.5 }, { u: -2.4 });
  while (behind.him.s < 215) behind.step();
  Object.assign(behind.him, { u: 1.95, v: 0 });
  const told = []; for (let t = 0; t < 9; t += DT) told.push(...behind.step());
  assert.ok(behind.him.s - behind.cart.s > m.ROAD_TRAFFIC.apart - 1 && told[0] === 'horn' && !told.includes('hit') && !told.includes('against'), `a cart he has overtaken stops behind him: ${told.join(' ')} ${(behind.him.s - behind.cart.s).toFixed(1)} m`);
  behind.him.v = 4.5; let closest = 99; for (let t = 0; t < 9; t += DT) { behind.step(); closest = Math.min(closest, behind.him.s - behind.cart.s); }
  assert.ok(closest > m.ROAD_TRAFFIC.apart - 1.5 && behind.him.s - behind.cart.s < 16, `and follows him at a distance: ${closest.toFixed(1)} m`);
  const last = one({ kind: 'cart', at: 740, way: 'down', speed: 12.5 }, { s: 640, u: -2.6 });
  while (last.him.s < 760) last.step();
  last.him.v = 0; for (let t = 0; t < 9; t += DT) last.step();
  assert.ok(last.cart.phase === 'driving' && last.cart.v < .05 && last.cart.s > 788 && last.cart.s < 796, `where the road ends it stops: ${last.cart.s.toFixed(1)} of 800 m`);
  const other = one({ kind: 'cart', at: 200, way: 'up', speed: 14 }, { u: -2.4 });
  while (other.him.s < 160) other.step();
  Object.assign(other.him, { u: -6.5, v: 0, up: false });
  for (let t = 0; t < 9; t += DT) { other.step(); assert.ok(other.cart.s - other.him.s > 5, `nobody drives on past a man lying beside the road: ${(other.cart.s - other.him.s).toFixed(1)} m`); }
  Object.assign(other.him, { afoot: true }); for (let t = 0; t < 9; t += DT) other.step();
  assert.equal(other.cart.phase, 'gone', 'until he gets up');

  // Three behind one another, and he stands in their lane: they wait one behind the other. Roadworks in its own lane a cart
  // goes round, and is back in it when he meets it.
  const size = m.ROAD_TRAFFIC.cart, coming = (at, speed = 14) => ({ kind: 'cart', at, way: 'up', speed });
  const queue = new m.RoadTraffic([coming(200), coming(225), coming(250, 10)], 800, 3.75), stander = { s: 186, u: -1.95, v: 0, lift: 0, up: true, afoot: false, swinging: false };
  queue.reset(0); let least = 99;
  for (let t = 0; t < 30; t += DT) { queue.step(DT, stander); const [a, b, c] = queue.carts.map(cart => cart.phase === 'driving' ? cart.s : NaN); for (const gap of [b - a, c - b]) if (gap - size.long < least) least = gap - size.long; }
  assert.ok(queue.carts.every(cart => cart.phase === 'driving' && Math.abs(cart.v) < .01) && least > 1.5, `they wait two metres apart: ${queue.carts.map(cart => `${cart.phase} at ${cart.s.toFixed(1)}`)}, ${least.toFixed(1)} m between them`);
  const works = new m.RoadTraffic([coming(260), { kind: 'cones', at: 296, side: -1, length: 42 }], 800, 3.75), driver = works.carts[0], comer = { ...stander, s: 40, u: 2.4, v: 26 };
  works.reset(0); let round = -9, back = null, turned = 0;
  for (let t = 0; t < 9; t += DT) {
    const was = driver.u; comer.s += comer.v * DT; works.step(DT, comer); if (driver.phase !== 'driving') continue;
    if (driver.u - was > 2 * DT && round > -9) { turned++; assert.ok(driver.turn < .02, `it is drawn turned the way it goes: ${driver.turn.toFixed(2)} on its way to the left of its driver`); }
    assert.ok(!works.cones.some(cone => cone.flung < 0 && Math.abs(cone.s0 - driver.s) < size.long / 2 && Math.abs(cone.u0 - driver.u) < size.wide / 2), `it drives through no cone: ${driver.s.toFixed(0)} m, ${driver.u.toFixed(1)} m across`);
    round = Math.max(round, driver.u); if (back === null && driver.s <= comer.s + 6) back = driver.u;
  }
  assert.ok(round > .4 && back < -1.6, `round the roadworks and back into its own lane: ${round.toFixed(1)} and ${back?.toFixed(1)} m across`);
  assert.ok(turned > 20, 'and it was seen to turn'); driver.turn = .3; works.reset(0); assert.equal(driver.turn, 0, 'a new attempt starts with it straight');

  // Neither end of the road is driven over, and the end of a rail that comes in over the asphalt is gone round.
  const brow = new m.RoadTraffic([coming(60, 13)], 800, 3.75), waiter = { ...stander, s: 30, u: 2 }; brow.reset(0);
  for (let t = 0; t < 30; t += DT) brow.step(DT, waiter);
  assert.ok(brow.carts[0].phase === 'driving' && Math.abs(brow.carts[0].s - 7) < .5 && Math.abs(brow.carts[0].v) < .1, `past him it stops before the start of the road: ${brow.carts[0].phase} at ${brow.carts[0].s.toFixed(1)} m`);
  // (one reaches into its lane, the other only to where it would drive to give him room)
  for (const end of [{ s: 150, u: -3.24, half: .47, along: 2 }, { s: 150, u: -3.65, half: .3, along: 2 }]) for (const u of [-.4, .2, 1.5, 3]) for (const v of [9, 20, 30]) {
    const by = new m.RoadTraffic([coming(150)], 800, 3.75, [end]), [it] = by.carts, him = { ...stander, s: 150 - 8 * v, u, v }; by.reset(0);
    for (let t = 0; t < 14; t += DT) { him.s += v * DT; by.step(DT, him); assert.ok(it.phase !== 'driving' || Math.abs(it.s - end.s) > size.long / 2 + end.along || Math.abs(it.u - end.u) > size.wide / 2 + end.half, `it goes round the end of a rail, and gives him no room there that it has not got: ${it.u.toFixed(2)} m across at ${it.s.toFixed(0)} m`); }
  }

  // One that comes up behind a cart he has just run into stops clear of it. Two that come to roadworks from both ends go
  // through one after the other, and the one that would go round waits for him as well if he stands on the open side.
  const heap = new m.RoadTraffic([{ kind: 'cart', at: 300, way: 'down', speed: 12.5 }, { kind: 'cart', at: 310, way: 'down', speed: 8 }], 800, 3.75), [late, slow] = heap.carts, wild = { ...stander, s: 290, u: 1.2, v: 25 };
  heap.reset(0); Object.assign(slow, { phase: 'driving', s: 297, u: 1.95, v: 8 }); Object.assign(late, { phase: 'driving', s: 287.3, u: 1.95, v: 12.5, passed: true });
  let thrown = false, gap = 99;
  for (let t = 0; t < 7; t += DT) { // (he goes off to the side and lies behind them both: there is nothing but the first for the second to stop for)
    wild.s += wild.v * DT; if (heap.step(DT, wild).some(e => e.kind === 'hit')) { thrown = true; Object.assign(wild, { s: 262, u: -6, v: 0, up: false, down: true }); }
    gap = Math.min(gap, slow.s - late.s - size.long);
  }
  assert.ok(thrown && gap > .15 && Math.abs(late.v) < .05, `the one behind stops short of the one he struck: ${gap.toFixed(2)} m`);
  // None comes out where another is.
  const top = new m.RoadTraffic([{ kind: 'cart', at: 300, way: 'down', speed: 8 }, { kind: 'cart', at: 340, way: 'down', speed: 12.5 }], 800, 3.75), [there, due] = top.carts, seen = { ...stander, s: 200, u: -2.6, v: 26 };
  top.reset(150); Object.assign(there, { phase: 'driving', s: 273.5, u: 1.95, v: 8 });
  for (let t = 0; t < 3; t += DT) { seen.s += seen.v * DT; top.step(DT, seen); if (!t) assert.equal(due.phase, 'waiting', 'the second is due where the first is just driving, and waits'); assert.ok(due.phase !== 'driving' || Math.abs(there.s - due.s) > size.long, `it comes out clear of it: ${there.s.toFixed(1)} and ${due.s.toFixed(1)} m`); }
  assert.equal(due.phase, 'driving', 'a little later');
  // It holds its line until he is past its tail. Whoever was told he got by is not struck by it after all, and whoever
  // stands or creeps beside it is waited for.
  for (const [cart, side, speeds] of [[coming(200), -1, [3, 8, 16, 26]], [{ kind: 'cart', at: 200, way: 'down', speed: 7.5 }, 1, [12, 18, 26, 34]]]) for (const v of speeds) for (let u = 0; u < 3.6; u += .03) {
    const by = new m.RoadTraffic([cart], 800, 3.75), him = { ...stander, s: 200 - 8 * v, u: u * side, v }; by.reset(0); let told = false;
    for (let t = 0; t < 12 && by.carts[0].phase !== 'gone'; t += DT) { him.s += v * DT; for (const { kind } of by.step(DT, him)) { assert.ok(!told || kind !== 'hit', `told he got by at ${v} m/s, ${u.toFixed(2)} m across, and struck by the same cart`); if (kind === 'hit') t = 99; told ||= kind === 'close'; } }
  }
  for (let past = -1; past < 1.9; past += .2) for (let u = -.9; u <= -.2; u += .1) {
    const by = new m.RoadTraffic([coming(200)], 800, 3.75), [it] = by.carts, him = { ...stander, s: 150, u, v: 12 }; by.reset(him.s); let still = 0;
    for (let t = 0; t < 20; t += DT) {
      const want = it.phase === 'driving' && him.s > it.s + past ? 0 : t < 1 ? 12 : 2; him.v += Math.max(-9 * DT, Math.min(5 * DT, want - him.v)); him.s += him.v * DT; still = him.v < .01 ? still + DT : 0;
      for (const { kind } of by.step(DT, him)) { assert.notEqual(kind, 'hit', `he stands ${past.toFixed(1)} m past the middle of a cart that has stopped for him, ${u.toFixed(1)} m across, and is run over`); if (kind === 'against') him.u += .02; }
    }
    assert.ok(still > 5 && it.phase === 'driving' && Math.abs(it.v) < .01, `he did stand there, and it with him: ${still.toFixed(1)} s`);
    him.s = it.s + 2.4; for (let t = 0; t < 4; t += DT) by.step(DT, him); assert.ok(it.v < -3, `once he is past its tail it drives on: ${it.v.toFixed(1)} m/s`);
  }
  const lane = { kind: 'cones', at: 296, side: -1, length: 42 };
  for (const [from, to] of [[262, 372], [280, 360], [240, 400], [300, 366]]) {
    const both = new m.RoadTraffic([lane, { kind: 'cart', at: 500, way: 'down', speed: 7.5 }, { kind: 'cart', at: 500, way: 'up', speed: 15 }], 800, 3.75), [down, up] = both.carts;
    both.reset(0); Object.assign(down, { phase: 'driving', s: from, u: 1.95, v: 7.5 }); Object.assign(up, { phase: 'driving', s: to, u: -1.95, v: -15 });
    for (let t = 0; t < 30; t += DT) { both.step(DT, { ...stander, s: 150, u: 3.2 }); assert.ok(Math.abs(down.s - up.s) > size.long || Math.abs(down.u - up.u) > size.wide - .02, `one at a time: ${down.s.toFixed(0)} and ${up.s.toFixed(0)} m`); }
    assert.ok(down.s > 360 && up.s < 280, `and neither keeps the other waiting for good: ${down.s.toFixed(0)} and ${up.s.toFixed(0)} m`);
  }
  // On a wide road a crate between the lanes is in nobody's way: two that meet there go by it at their own pace, each in its lane.
  const broad = new m.RoadTraffic([{ kind: 'cart', at: 600, way: 'down', speed: 7.5 }, { kind: 'cart', at: 600, way: 'up', speed: 14 }], 800, 5.25, [{ s: 300, u: .7, half: .55 }]), [along, against] = broad.carts, middle = 5.25 * m.ROAD_TRAFFIC.lane;
  broad.reset(0); Object.assign(along, { phase: 'driving', s: 250, u: middle, v: 7.5 }); Object.assign(against, { phase: 'driving', s: 400, u: -middle, v: -14 });
  for (let t = 0; t < 12; t += DT) { broad.step(DT, { ...stander, s: 60, u: 3.2 }); assert.ok(along.v > 7.4 && against.v < -13.9 && Math.abs(along.u - middle) < .1 && Math.abs(against.u + middle) < .1, `past a crate between the lanes nobody waits or swerves: ${along.s.toFixed(0)} m at ${along.v.toFixed(1)} m/s, ${along.u.toFixed(1)} m across, and ${against.s.toFixed(0)} m at ${against.v.toFixed(1)}`); }
  assert.ok(along.s > 330 && against.s < 270, 'and they did meet there');
  // Of two such places it waits before the one it comes to first. The shortest roadworks are as long as their slant.
  const tandem = new m.RoadTraffic([{ ...lane, at: 200, length: 14 }, { ...lane, at: 222, length: 10 }, { kind: 'cart', at: 600, way: 'down', speed: 10 }, { kind: 'cart', at: 600, way: 'up', speed: 14 }], 800, 3.75), [d, w] = tandem.carts;
  tandem.reset(0); Object.assign(d, { phase: 'driving', s: 150, u: 1.95, v: 10 }); Object.assign(w, { phase: 'driving', s: 340, u: -1.95, v: -14 });
  for (let t = 0; t < 30; t += DT) { tandem.step(DT, { ...stander, s: 60, u: 3.2 }); for (const cart of [d, w]) for (const cone of tandem.cones) assert.ok(Math.abs(cone.s0 - cart.s) > size.long / 2 || Math.abs(cone.u0 - cart.u) > size.wide / 2, `through a cone at ${cone.s0.toFixed(1)} m`); }
  assert.ok(d.s > 300 && w.s < 150, `both are through: ${d.s.toFixed(0)} and ${w.s.toFixed(0)} m`);
  const stub = new m.RoadTraffic([{ ...lane, side: 1, length: 10 }, { kind: 'cart', at: 500, way: 'down', speed: 12 }], 800, 3.75), [by] = stub.carts;
  stub.reset(0); Object.assign(by, { phase: 'driving', s: 240, u: 1.95, v: 12 });
  for (let t = 0; t < 8; t += DT) { stub.step(DT, { ...stander, s: 60, u: -3 }); for (const cone of stub.cones) assert.ok(Math.abs(cone.s0 - by.s) > size.long / 2 || Math.abs(cone.u0 - by.u) > size.wide / 2, `back in its lane too early, through the last cone of the slant: ${by.s.toFixed(1)} m, ${by.u.toFixed(2)} m across`); }
  assert.ok(by.s > 320 && Math.abs(by.u - 1.95) < .05, 'and then it is back in its lane');
  for (const [s, u] of [[330, 1.95], [340, 1.2], [345, 1.95], [350, 1.6], [354, .4]]) {
    const alone = new m.RoadTraffic([lane, coming(380, 15)], 800, 3.75), him = { ...stander, s: 250, u, v: 16 }; alone.reset(200); let near = 99;
    for (let t = 0; t < 25; t += DT) { if (him.s > s) him.v = 0; him.s += him.v * DT; assert.ok(!alone.step(DT, him).some(e => e.kind === 'hit' || e.kind === 'against'), `nobody is run down where a cart comes round roadworks: ${s} m, ${u} m across`); near = Math.min(near, alone.carts[0].phase === 'driving' ? alone.carts[0].s - him.s : 99); }
    assert.ok(near > 4 && near < 60, `it stops before him: ${near.toFixed(1)} m`);
  }
}

/** How far across the road he may be by the time he is there: what is coming, creeping or lying within sight of him. */
function wayPast(rules, s, v, half) {
  let from = -half + .8, to = half - .8; const past = (u, clear) => { if (u < 0) from = Math.max(from, u + clear); else to = Math.min(to, u - clear); };
  for (const cart of rules?.carts ?? []) {
    const gap = cart.s - s, closing = v - cart.v;
    if ((cart.phase === 'driving' || cart.phase === 'hit') && gap > -3 && gap < Math.max(14, closing * 2.4)) past(cart.u, 1.8);
  }
  for (const fall of rules?.stones ?? []) if (fall.rolling >= 0 && fall.at - s > -8 && fall.at - s < v * 2.4)
    for (const stone of fall.stones) if (stone.r >= .3) { if (stone.from > 0) to = Math.min(to, stone.to - stone.r - 1); else from = Math.max(from, stone.to + stone.r + 1); }
  for (const cone of rules?.cones ?? []) if (cone.flung < 0 && cone.s0 - s > -1 && cone.s0 - s < v * 1.5) past(cone.u0, .8);
  return { from, to, narrow: from > -half + .8 || to < half - .8 };
}

/** Hands for a downhill road. They see the road ahead as a player does and hold nothing a player could not. */
function makePilot({ road, player: p, spot, traffic = () => null }) {
  return ({ grip, tucks }) => {
    const { s, u } = road.locate(p.pos.x, p.pos.z, spot.s, spot), v = p.speed, half = road.halfWidth;
    let late = 0, sharp = 0;
    for (let a = 4; a < 12 + v * 1.5; a += 4) {
      const bend = road.bend(s + a), room = Math.max(0, a - v * .5), holds = Math.sqrt(grip / Math.max(1e-4, Math.abs(bend)));
      late = Math.max(late, v - Math.sqrt(holds * holds + 14 * room));
      if (Math.abs(bend) > Math.abs(sharp)) sharp = bend;
    }
    const way = wayPast(traffic(), s, v, half), here = road.bend(s + v * .25), line = Math.max(-half + 1, Math.min(half - 1, sharp * 45));
    const aim = way.from > way.to ? (way.from + way.to) / 2 : Math.max(way.from, Math.min(way.to, line)), firm = way.narrow ? 2 : 1;
    const drift = v * Math.sin(Math.atan2(p.axisF.x, -p.axisF.z) - road.heading(s));
    // (too fast for the bend, or being carried out of the line he wants)
    const slide = p.grounded && (late > .4 || v * v * Math.abs(here) > 12.5 || v * v * Math.abs(here) > 7.5 && (aim - u) * Math.sign(here) > 1.2);
    let ahead = 0; for (const later of [0, .3, .6, .9]) ahead = Math.max(ahead, v * v * Math.abs(road.bend(s + v * later)));
    const over = Math.max(-1, Math.min(1, (aim - u) * .28 * firm - drift * .22 * firm));
    return { moveX: slide ? way.narrow ? Math.max(-1, Math.min(1, Math.sign(here || sharp) * .35 + over)) : Math.sign(here || sharp) * .6 : over,
      moveY: !slide && (tucks ? ahead < 5.2 : v < 12) ? 1 : 0, grabHeld: slide };
  };
}

async function road(name) {
  const { withSkateRuntime, makeInput } = await import('./jungle-cup-harness.mjs');
  // How long a run should take, careful and fast, and what the fast one must have done on the way.
  const wants = { coast: { careful: [40, 62], fast: [34, 50], slides: 5 }, canyon: { careful: [45, 90], fast: [38, 80], slides: 4 }, forest: { careful: [48, 95], fast: [40, 85], slides: 3 } }[name];
  await withSkateRuntime(async ({ THREE, server, scene, level: stock, player: p, TUNING }) => {
    const { Level, findLevel, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
    const { isCampaignLevel } = await server.ssrLoadModule('/src/campaign.ts');
    const { ROAD_FALL } = await server.ssrLoadModule('/src/downhill/fall.ts');
    const { ROAD_TRAFFIC, RoadTraffic, obstaclesOn } = await server.ssrLoadModule('/src/downhill/traffic.ts');
    const { DownhillCamera } = await server.ssrLoadModule('/src/downhill/camera.ts');
    const tuning = JSON.stringify(TUNING);
    for (let i = 0; i < 30; i++) { p.step(DT, makeInput({ moveY: 1 }), stock); stock.update(DT); }
    assert.equal(stock.downhillRoad, null, 'another level has no such road');
    assert.equal(p.downhill, null, 'and is not ridden by its rules');
    stock.dispose();

    const entry = findLevel(`low-road-${name}`), { data } = entry ?? {};
    assert.ok(data, `Low Road: ${name} is a registered, data-built level`);
    assert.equal(isCampaignLevel(entry.id), false, 'it stays out of the campaign');
    const back = normalizeCustomLevelData(JSON.parse(JSON.stringify(data)));
    assert.ok(back, 'the level data passes the import normaliser');
    assert.deepEqual(back.downhill, data.downhill, '...with its road');
    const all = t => data.components.filter(c => c.t === t);
    assert.equal(all('gate').length, 1, 'one finish gate');
    assert.ok(all('checkpoint').length >= 3, 'checkpoints down the hill');
    assert.ok(all('crystal').length <= 1, 'at most one crystal');
    const lowest = Math.min(...data.components.filter(c => c.t === 'camnode').map(c => c.p[1]));
    assert.ok(data.killY < lowest - 8, 'the kill plane is under the whole road');

    const level = new Level(scene, entry); scene.updateMatrixWorld(true); level.prepareWorldSolids?.();
    p.competitionMode = false; p.endlessDeaths = false;
    const line = level.downhillRoad, spot = { s: -1, u: 0 }, where = () => line.locate(p.pos.x, p.pos.z, spot.s, spot);
    const HALF = line.halfWidth, LANE = HALF * ROAD_TRAFFIC.lane; // to the edge, and to the middle of a lane
    const step = input => { p.step(DT, input, level); level.update(DT); input.consumeEdges(); };
    const pilot = makePilot({ road: line, player: p, spot, traffic: () => level.roadTraffic?.rules });
    p.respawn(level, true); assert.equal(p.downhill?.road, line, 'the road has him from the first step, on foot too');
    /** Put on the road, rolling. */
    const place = (s, u, speed, turned = 0) => {
      const at = line.place(s, u, { x: 0, y: 0, z: 0 }), h = line.heading(s) + turned, heading = new THREE.Vector3(Math.sin(h), 0, -Math.cos(h));
      p.respawn(level, true, false, { position: new THREE.Vector3(at.x, at.y + .1, at.z), heading });
      for (let i = 0; i < 8; i++) step(makeInput());
      p.axisF.copy(heading); p.axisL.set(heading.z, 0, -heading.x); p.speed = speed; p.freeSkate = true; spot.s = -1;
    };
    const facing = () => { const { s } = where(), h = line.heading(s); return p.axisF.x * Math.sin(h) - p.axisF.z * Math.cos(h); };

    // ---- the ground beside it ---------------------------------------------------
    // Near the road the ground is swept along its bends, and the wide grid of the land lies under that. Within seven metres of the
    // asphalt it nowhere comes up through it.
    { const down = new THREE.Raycaster(), from = new THREE.Vector3(), way = new THREE.Vector3(0, -1, 0); let looked = 0;
      for (let s = 6; s < line.length - 6; s += 4) for (const side of [-1, 1]) for (let out = .6; out < 7; out += 1.2) {
        line.place(s, side * (HALF + .35 + out), from); from.y += 40; down.set(from, way); const hits = level.raycastGround(down), at = name => hits.find(hit => hit.object.name.startsWith(name))?.point.y;
        const ground = at('Ground '), land = at('The land'); if (ground === undefined) continue; looked++;
        assert.ok(land === undefined || land < ground + .05, `the wide grid stands ${(land - ground).toFixed(1)} m out of the ground ${out.toFixed(1)} m ${side < 0 ? 'left' : 'right'} of the road at ${s} m`);
      }
      assert.ok(looked > 3000, `the ground was looked at: ${looked} places`); }

    // ---- the camera -------------------------------------------------------------
    const shot = new DownhillCamera(), lens = new THREE.PerspectiveCamera(55, 16 / 9, .1, 2000), eye = { s: -1, u: 0 }, crown = new THREE.Vector3();
    /** Films this step as the game does, and looks at what the lens is near. */
    const film = snap => {
      const rules = level.roadTraffic?.rules ?? null; if (snap) eye.s = -1;
      shot.update(lens, line, p.downhill, { at: p.pos, speed: p.cameraSkateSpeed, grounded: p.grounded, rail: p.state === 'grind', down: p.bailTimeLeft > 0, bounds: null, traffic: rules }, DT, snap, ray => level.raycastGround(ray));
      line.locate(lens.position.x, lens.position.z, eye.s, eye);
      const { s, u } = where(), { long, wide } = ROAD_TRAFFIC.cart, what = `at ${s.toFixed(0)} m, ${u.toFixed(1)} m across, filmed from ${eye.s.toFixed(0)} m, ${eye.u.toFixed(1)} m across`;
      for (const cart of rules?.carts ?? []) if (cart.phase === 'driving' || cart.phase === 'hit')
        assert.ok(Math.max(Math.abs(cart.s - eye.s) - long / 2, Math.abs(cart.u - eye.u) - wide / 2) > .1, `the camera goes through a cart ${what}`);
      if (!p.isBailing) for (const cone of rules?.cones ?? []) if (cone.flung < 0 && cone.s0 > eye.s + .4 && cone.s0 < s)
        assert.ok(Math.abs(eye.u + (u - eye.u) * (cone.s0 - eye.s) / (s - eye.s) - cone.u0) > .3, `a cone stands between the camera and him ${what}`);
      assert.ok(p.isBailing || Math.abs(eye.u) < line.halfWidth + .1, `the camera leaves the road ${what}`);
      p.animationRig.jointsById.get('head').node.getWorldPosition(crown).y += .42; lens.updateMatrixWorld(true); crown.project(lens);
      assert.ok(p.isBailing || Math.max(Math.abs(crown.x), Math.abs(crown.y)) < 1, `his head is out of the picture ${what}, ${(p.pos.y - line.height(s)).toFixed(1)} m up: ${crown.x.toFixed(2)}, ${crown.y.toFixed(2)}`);
    };

    // A cart that comes up beside him is not hidden behind his own back for long: he rides near the middle, it comes in its lane.
    { const first = data.downhill.traffic.find(m => m.kind === 'cart' && m.way === 'up'), rules = new RoadTraffic([first], line.length, HALF), [cart] = rules.carts, own = level.roadTraffic, lane = -.1 * HALF; let hidden = 0, seen = 0;
      level.roadTraffic = { rules, step: (dt, him) => rules.step(dt, him), update() {}, reset() {}, dispose() {} }; place(Math.max(12, first.at - 48), lane, 14); film(true);
      for (let t = 0; t < 6 && !cart.passed; t += DT) {
        step(makeInput({ moveX: Math.max(-1, Math.min(1, (lane - where().u) * .5)) })); film(false); const { s, u } = where(), left = cart.phase === 'driving' ? (cart.s - s) / (p.speed - cart.v) : 9;
        if (left < 3 && left > 0) { seen += DT; if (Math.abs(eye.u + (cart.u - eye.u) * (s - eye.s) / (cart.s - eye.s) - u) < .5) hidden += DT; }
      }
      assert.ok(cart.passed && seen > 2 && hidden < .9, `the cart at ${first.at} m is hidden behind his back for ${hidden.toFixed(2)} of the last ${seen.toFixed(2)} s`); level.roadTraffic = own; }

    // ---- from the top to the gate ---------------------------------------------
    const ride = (style, wanted, begin) => {
      begin(); spot.s = -1; film(true);
      const log = { t: 0, top: 0, wide: 0, slides: 0, tuck: 0, met: [] }; let was = false, held = false;
      for (; log.t < 120 && p.state !== 'finished'; log.t += DT) {
        const hands = pilot(style);
        step(makeInput({ ...hands, grabPressed: hands.grabHeld && !held })); held = hands.grabHeld;
        film(false);
        const { s, u } = where(), { ride } = p.downhill ?? {};
        assert.ok(!p.isBailing && p.state !== 'dead', `${wanted.what} fell at ${s.toFixed(0)} m, ${u.toFixed(1)} m across, at ${p.speed.toFixed(0)} m/s`);
        log.top = Math.max(log.top, p.speed); if (p.grounded) log.wide = Math.max(log.wide, Math.abs(u));
        if (ride?.sliding && !was) log.slides++; was = !!ride?.sliding;
        if (ride?.tuck > .6) log.tuck += DT;
        for (const event of level.roadTraffic?.rules.events ?? []) log.met.push(event.stone?.r < .3 ? 'gravel' : event.kind);
      }
      assert.equal(p.state, 'finished', `${wanted.what} reaches the gate`);
      for (let i = 0; i < 120; i++) step(makeInput());
      assert.ok(p.downhill.ride.tuck < .02 && p.downhill.ride.depth < .02, 'past it he stands up out of whatever he crossed it in');
      assert.ok(log.t > wanted.time[0] && log.t < wanted.time[1], `${wanted.what} takes ${log.t.toFixed(1)} s, and should take ${wanted.time.join(' to ')}`);
      assert.ok(log.wide < line.halfWidth + .2, 'inside the edges');
      assert.ok(!log.met.some(kind => kind === 'hit' || kind === 'stone'), `${wanted.what} finds the way past everything: ${log.met.join(' ')}`);
      return log;
    };
    const careful = ride({ grip: 9.5, tucks: false }, { what: 'a careful rider', time: wants.careful }, () => p.respawn(level, true));
    const quick = ride({ grip: 12.5, tucks: true }, { what: 'a fast rider', time: wants.fast }, () => place(60, .6, 20));
    assert.ok(quick.slides >= wants.slides && quick.tuck > 5 && quick.top > careful.top, `the fast one tucked for ${quick.tuck.toFixed(1)} s and slid ${quick.slides} times`);

    const traffic = level.roadTraffic, [gate] = all('gate'), end = line.locate(gate.p[0], gate.p[2], -1, { s: 0, u: 0 }).s; level.roadTraffic = null;
    // ---- who else is on it ----------------------------------------------------------
    // However he rides, stands about and falls, no cart drives through another, through a crate, the end of a rail, a cone or a
    // stone that has come down, or into him. Ridden at every steady pace, and by two dozen who do a bit of everything.
    const things = obstaclesOn(line, data.components), { long, wide } = ROAD_TRAFFIC.cart, body = ROAD_TRAFFIC.rider;
    assert.equal(things.filter(thing => !thing.along).length, all('crate').length + all('checkpoint').length, 'every crate stands on the road, and the carts know of it');
    assert.equal(things.filter(thing => thing.along).length, { coast: 4, canyon: 1, forest: 1 }[name], 'and of the rails that come in over it');
    const within = (a, b, along, across) => Math.abs(a.s - b.s) < along && Math.abs(a.u - b.u) < across;
    const meet = (who, from, seconds, hands) => {
      const rules = new RoadTraffic(data.downhill.traffic, line.length, line.halfWidth, things), him = { s: from, u: 0, v: 0, lift: 0, up: true, afoot: false, down: false, swinging: false };
      rules.reset(from); let still = 0;
      for (let t = 0; t < seconds && him.s < end; t += DT) {
        hands(him, t); him.s += him.v * DT;
        still = him.v < 3 ? still + DT : 0;
        for (const { kind, cart } of rules.step(DT, him)) {
          if (kind === 'hit') { assert.ok(still < 1.5, `the ${cart.meeting.way} cart at ${cart.s.toFixed(1)} m runs down somebody who has stood or crept for ${still.toFixed(1)} s (${who}, at ${him.s.toFixed(0)} m)`); hands.struck?.(him, cart); him.v *= .4; }
          else if (kind === 'against') { // (as the game does it: out at its nearest side)
            const ds = him.s - cart.s, du = him.u - cart.u, along = long / 2 + body - Math.abs(ds), across = wide / 2 + body - Math.abs(du);
            if (along < across) { him.s += Math.sign(ds || -1) * along; him.v = 0; } else him.u += Math.sign(du || 1) * across;
          }
        }
        const out = rules.carts.filter(cart => cart.phase === 'driving' || cart.phase === 'hit');
        for (const cart of out) {
          const what = `the ${cart.meeting.way} cart at ${cart.s.toFixed(1)} m, ${cart.u.toFixed(1)} m across, drives through`, whom = `(${who}, now at ${him.s.toFixed(0)} m)`;
          const thing = things.find(({ s, u, half, along = half }) => s > him.s - 60 && within(cart, { s, u }, long / 2 + along - .03, wide / 2 + half - .03));
          assert.ok(!thing, `${what} the ${thing?.along ? 'rail' : 'crate'} at ${thing?.s.toFixed(0)} m ${whom}`);
          assert.ok(!rules.cones.some(cone => cone.flung < 0 && within(cart, { s: cone.s0, u: cone.u0 }, long / 2, wide / 2)), `${what} a cone ${whom}`);
          assert.ok(!rules.stones.some(fall => fall.rolling >= 0 && fall.stones.some(stone => stone.r >= ROAD_TRAFFIC.trip && stone.hop < .1 && within(cart, stone, long / 2 + stone.r * .7, wide / 2 + stone.r * .7))), `${what} a stone ${whom}`);
          assert.ok(!out.some(other => other !== cart && within(cart, other, long - .02, wide - .02)), `${what} another ${whom}`);
          assert.ok(him.lift > 2 || cart.phase === 'hit' && cart.shaken > .5 || !within(cart, him, long / 2 - .1, wide / 2 - .1), `${what} him, ${him.up ? 'riding' : him.down ? 'lying' : 'on foot'} ${whom}`);
        }
      }
    };
    for (let v = 8; v <= 36; v += 2) meet(`a rider at ${v} m/s`, 10, 240, him => { him.v = v; him.lift = 9; });
    for (let n = 0; n < 24; n++) {
      let seed = n * 7919 + 5, want = 22, aim = 0, until = 0, down = -1;
      const roll = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ seed >>> 15, seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const hands = (him, t) => {
        if (down >= 0) { // thrown and sliding, then on his feet, then off again
          down += DT; him.v = Math.max(0, him.v - 9 * DT); if (down > 5.5) { down = -1; until = t; }
        } else {
          if (t >= until) { until = t + 1 + roll() * (n % 3 ? 5 : 12); want = roll() < .3 ? roll() * 6 * (n % 3 ? 1 : 0) : 12 + roll() * 22; aim = (roll() - .5) * 2 * (line.halfWidth - .4); if (roll() < .12) down = 0; }
          him.v += Math.max(-9 * DT, Math.min(5 * DT, want - him.v)); if (him.v > 1) him.u += Math.max(-4 * DT, Math.min(4 * DT, aim - him.u));
        }
        him.down = down >= 0 && down < 2.5; him.afoot = down >= 2.5 || down < 0 && him.v < .05 && want < .05; him.up = !him.down && !him.afoot;
      };
      hands.struck = (him, cart) => { down = 0; him.s = cart.s + Math.sign(him.s - cart.s || -1) * (long / 2 + .8); };
      meet(`rider ${n}`, [10, ...all('checkpoint').map(c => line.locate(c.p[0], c.p[2], -1, { s: 0, u: 0 }).s)][n % 5], 240, hands);
    }

    // ---- over the line ------------------------------------------------------------
    // The clock stops as he crosses it. A jump lands, a fall gets up, he slides to a stand in his own lane, and then the
    // game is told, once.
    const { onFinish, onTTFinish } = p, high = () => p.grounded && !p.isBailing && Math.abs(where().u) < line.halfWidth ? Math.abs(p.pos.y - line.height(where().s)) : 0;
    for (const [lane, how, trial] of [[0, ''], [-LANE, '', true], [LANE, ''], [0, 'turned'], [0, 'in the air', true], [-LANE * .6, 'tumbling', true]]) {
      const what = `over the line at ${lane} m across${how && ', '}${how}`, told = [];
      p.onFinish = () => told.push('run'); p.onTTFinish = time => told.push(time);
      place(end - 26, lane, 30, how === 'turned' ? .12 : 0); p.ttActive = !!trial; p.ttTime = p.ttFreeze = 0; let up = false, was = p.speed;
      for (let t = 0; t < 3 && !p.downhill.over; t += DT) {
        const jump = how === 'in the air' && where().s > end - 9;
        if (how === 'tumbling' && where().s > end - 6 && !p.isBailing) p.bail(p.speed, 'trip', p.speed);
        was = p.speed; step(makeInput({ moveY: 1, jumpHeld: jump && !up, jumpPressed: jump && !up, jumpReleased: up })); up = jump;
        assert.ok(high() < .1, `${what} nothing lifts him off the road: ${high().toFixed(2)} m over it, ${(where().s - end).toFixed(1)} m from the line`);
      }
      const from = where().u, clock = p.ttTime; let still = 0, slid = 0, t = 0;
      assert.ok(p.downhill.over && (how === 'tumbling' ? p.isBailing : p.speed > 24 && p.grounded === (how !== 'in the air')), `${what} he keeps his speed: ${p.state}, ${p.speed.toFixed(1)} m/s`);
      for (; t < 12 && !told.length; t += DT) {
        if (how !== 'tumbling') assert.ok(was - p.speed < 1, `${what} nothing stops him dead: ${was.toFixed(1)} to ${p.speed.toFixed(1)} m/s`);
        was = p.speed; step(makeInput()); if (how !== 'tumbling') film(false); if (p.speed > .01 || p.isBailing) still = 0; else still += DT;
        slid = Math.max(slid, p.downhill.ride.depth);
        if (how !== 'tumbling') assert.ok(Math.abs(where().u - from) < 1 && Math.abs(where().u) < line.halfWidth, `${what} he stays in his lane: ${from.toFixed(1)} to ${where().u.toFixed(1)} m across`);
        assert.ok(p.ttTime === clock && p.state !== 'dead', `${what} the clock stands`);
        assert.ok(high() < .1, `${what} he stays down on the road: ${high().toFixed(2)} m over it`);
      }
      for (let i = 0; i < 30; i++) step(makeInput());
      assert.deepEqual(told, [trial ? clock : 'run'], `${what} the game is told once`);
      assert.ok(p.state === 'finished' && p.speed === 0 && p.grounded && !p.isBailing, `${what} he has come to a stand: ${p.state}, ${p.speed.toFixed(1)} m/s`);
      assert.ok(still > .3, `${what} he stands a moment: ${still.toFixed(2)} s`);
      if (how === 'tumbling') continue;
      assert.ok(slid > .8 && t < 3, `${what} he slides to a stop: ${slid.toFixed(2)} across, ${t.toFixed(1)} s in all`);
      assert.ok(where().s > end + 8 && where().s < end + 45 && facing() > .97, `${what} he stops ${(where().s - end).toFixed(0)} m on, facing ${facing().toFixed(2)}`);
    }
    p.ttActive = false;

    // Nothing behind it takes the run from him: no drop, no edge he is grinding, no cart. Walking over it counts as well.
    const ending = (begin, hands, watch = () => {}) => {
      const told = [], ended = { lost: 0 }, { onRoadLost } = p; p.onFinish = () => told.push('run'); p.onRoadLost = () => { ended.lost++; };
      begin(); p.lives = 4; let over = false;
      for (let t = 0; t < 16 && !told.length && (over || t < 5); t += DT) { step(makeInput(hands(over, t))); over ||= p.downhill.over; watch(over); }
      p.onRoadLost = onRoadLost;
      return { ...ended, over, told: told.length, state: p.state, lives: p.lives, u: +where().u.toFixed(1), on: +(where().s - end).toFixed(1), high: +high().toFixed(2) };
    };
    const kept = (end, what) => assert.ok(end.told === 1 && end.state === 'finished' && end.lives === 4 && end.high < .1, `${what} the run is his: ${JSON.stringify(end)}`);
    let gone = 0;
    for (const side of [-1, 1]) for (const [from, v, turned] of [[4, 18, .9], [8, 18, .9], [8, 24, .6], [8, 30, .9]]) {
      const what = `off the ${side < 0 ? 'left' : 'right'} edge at ${v} m/s, ${from} m before the line,`;
      const end2 = ending(() => place(end - from, side * (line.halfWidth - 1.4), v, side * turned), () => ({ moveX: p.isBailing ? 0 : side }));
      if (!end2.over) continue; // (down before he was there)
      kept(end2, what); if (end2.lost) { gone++; assert.ok(Math.abs(end2.u) < line.halfWidth && end2.on > 0, `${what} he is put back on the road behind it: ${JSON.stringify(end2)}`); }
    }
    if (name !== 'coast') assert.ok(gone > 0, 'one of them went down the drop behind the line');
    kept(ending(() => { place(end - 5, 0, 0); p.freeSkate = false; }, () => ({ moveY: 1 })), 'on foot too');
    for (const [way, lane] of [['down', LANE], ['up', -LANE]]) {
      const rules = new RoadTraffic([{ kind: 'cart', at: end + (way === 'down' ? 6 : 12), way, speed: way === 'down' ? 7.5 : 14 }], line.length, line.halfWidth), [cart] = rules.carts;
      level.roadTraffic = { rules, step: (dt, him) => rules.step(dt, him), update() {}, reset: s => rules.reset(s), dispose() {} };
      kept(ending(() => { place(end - 26, lane, 28); rules.reset(end - 26); }, () => ({ moveY: 1 }), over => {
        if (over && cart.phase === 'driving') assert.ok(!within(cart, where(), long / 2, wide / 2), `behind the line he slides into no cart going ${way}: he is at ${where().s.toFixed(1)}, it at ${cart.s.toFixed(1)}`);
        assert.ok(!p.isBailing, `and none strikes him there: ${(where().s - end).toFixed(1)} m on, going ${way}`);
      }), `with a cart going ${way} just behind it`);
      const { s } = cart; for (let i = 0; i < 240; i++) step(makeInput());
      assert.ok(cart.phase === 'gone' || Math.abs(cart.s - s) > 4 || Math.abs(cart.s - where().s) < 12, `it drives on, or waits for him: ${cart.phase}, ${s.toFixed(1)} to ${cart.s.toFixed(1)} m`);
    }
    level.roadTraffic = null;

    // ---- the broken edge -----------------------------------------------------------
    // The asphalt is laid in pieces of 84 m. Whoever grinds its edge notices nothing of that, and over the line the grind
    // ends on the road.
    const edges = level.surfaceEdgeRails.map(rail => rail.points.map(q => line.locate(q.x, q.z, -1, { s: 0, u: 0 }))).map(spots => ({ side: Math.sign(spots[0].u), from: Math.min(spots[0].s, spots.at(-1).s), to: Math.max(spots[0].s, spots.at(-1).s) }));
    const onto = () => { // hands that hop onto it and keep their balance, a fifth of a second late
      const sway = []; return t => {
        sway.push([p.balance, p.balanceVel ?? 0]); const [b, v] = sway.at(-Math.min(13, sway.length));
        return { jumpHeld: t < .1, jumpPressed: !t, jumpReleased: t >= .1 && t < .1 + DT, grindHeld: t > .1, grindPressed: t > .11 && t < .13, moveX: p.state === 'grind' ? Math.max(-1, Math.min(1, -b * 3 - v * .8)) : 0 };
      };
    };
    const beside = (s, side) => place(s, side * (line.halfWidth - .7), 18, side * .1), named = side => side < 0 ? 'left' : 'right';
    let crossed = 0;
    for (let joint = 84; joint < end - 30; joint += 84) for (const side of [-1, 1]) {
      if (!edges.some(edge => edge.side === side && edge.from < joint - 20 && edge.to > joint + 20)) continue;
      beside(joint - 16, side); const hands = onto(); let before = false, after = false;
      for (let t = 0; t < 2.6 && where().s < joint + 14; t += DT) {
        step(makeInput(hands(t))); const at = where().s - joint;
        assert.ok(!p.isBailing, `grinding the ${named(side)} edge he is not thrown at the joint at ${joint} m: ${at.toFixed(1)} m on`);
        if (p.state === 'grind') { before ||= at < -2; after ||= at > 2; }
      }
      if (before) { crossed++; assert.ok(after, `the ${named(side)} edge runs on over the joint at ${joint} m`); }
    }
    assert.ok(crossed > 6, `he ground the edge over ${crossed} joints`);
    for (const side of [-1, 1]) if (edges.some(edge => edge.side === side && edge.from < end - 30 && edge.to > end + 5)) {
      const hands = onto(); let ground = false;
      const over = ending(() => beside(end - 24, side), (_, t) => hands(t), done => { ground ||= !done && p.state === 'grind'; });
      kept(over, `grinding the ${named(side)} edge over the line`); assert.ok(ground && Math.abs(over.u) < line.halfWidth, `he was on it, and ends on the road: ${JSON.stringify(over)}`);
    }
    Object.assign(p, { onFinish, onTTFinish });

    // ---- every checkpoint -------------------------------------------------------
    p.respawn(level, true);
    for (const cp of level.checkpoints ?? []) {
      const box = cp.box.getCenter(new THREE.Vector3()), at = line.locate(box.x, box.z, -1, { s: 0, u: 0 });
      place(at.s - 14, at.u, 12);
      for (let t = 0; t < 2.5 && level.activeCheckpoint !== cp; t += DT) step(makeInput());
      assert.equal(level.activeCheckpoint, cp, `the checkpoint at ${at.s.toFixed(0)} m is taken by riding through it`);
      p.respawn(level); spot.s = -1; const from = where().s;
      for (let i = 0; i < 10; i++) step(makeInput());
      assert.ok(p.freeSkate && facing() > .95, 'he comes back on the board, facing down the road');
      for (let t = 0; t < 5; t += DT) { const hands = pilot({ grip: 10, tucks: true }); step(makeInput(hands)); assert.ok(!p.isBailing && p.state !== 'dead', `he gets away from the checkpoint at ${at.s.toFixed(0)} m`); }
      assert.ok(where().s > from + 35, 'and is on his way');
    }

    // ---- the brake --------------------------------------------------------------
    for (const s of [100, line.length * .3, line.length * .52, line.length * .7]) for (const jumpHeld of [false, true]) {
      place(s, 0, 22); let t = 0;
      for (; t < 9 && p.speed > .3; t += DT) {
        const was = p.speed; step(makeInput({ ...pilot({ grip: 9, tucks: false }), moveY: 0, grabHeld: true, grabPressed: !t, jumpHeld, jumpPressed: jumpHeld && !t }));
        assert.ok(!p.isBailing && p.state !== 'dead' && (t < .5 || p.speed < was + .02), `the brake never speeds him up: ${was.toFixed(1)} to ${p.speed.toFixed(1)} m/s at ${where().s.toFixed(0)} m${jumpHeld ? ', X held' : ''}`);
      }
      assert.ok(t < 7 && where().s - s < 90, `a brake held on stops him on this hill too, at ${s.toFixed(0)} m${jumpHeld ? ' with X held' : ''}: ${t.toFixed(1)} s, ${(where().s - s).toFixed(0)} m, ${p.speed.toFixed(1)} m/s`);
    }

    const ends = offEveryEdge();
    if (name === 'coast') theGameAroundIt();
    level.roadTraffic = traffic;
    assert.equal(JSON.stringify(TUNING), tuning, 'the shared movement tuning is untouched');
    console.log(`  ${name}: careful ${careful.t.toFixed(1)} s, fast ${quick.t.toFixed(1)} s (top ${quick.top.toFixed(0)} m/s, ${quick.slides} slides, ${quick.tuck.toFixed(0)} s tucked); on the way ${quick.met.length ? quick.met.join(', ') : 'nobody'}; off the edge ${ends.gone} times gone, ${ends.up} times up again, ${ends.held} times held`);
    level.dispose();

    // ---- off the edge -----------------------------------------------------------
    /** Over the edge from where he is put: when the wheels caught, whether the picture went, and how it ended. */
    function off(s, u, v, turned) {
      place(s, u, v, turned); p.lives = 4; let lost = false; const told = p.onRoadLost; p.onRoadLost = () => { lost = true; };
      let caught = null, t = 0, up = null;
      for (; t < 14 && p.state !== 'dead' && !(up !== null && t > up + .6); t += DT) {
        step(makeInput({ moveX: caught === null ? Math.sign(turned) : 0 }));
        if (p.isBailing) { caught ??= t; up = null; } else if (caught !== null) up ??= t;
      }
      p.onRoadLost = told;
      const at = where();
      return { caught, lost, state: p.state, lives: p.lives, t: +((up ?? t) - (caught ?? t)).toFixed(2), down: +(line.height(at.s) - p.pos.y).toFixed(1), steep: (p.groundHit?.normal.y ?? 1) < ROAD_FALL.steep };
    }
    function offEveryEdge() {
      const ends = { gone: 0, up: 0, held: 0 };
      for (let s = 90, i = 0; s < line.length - 130; s += 95, i++) for (const side of [-1, 1]) {
        const v = [15, 27, 21][i % 3], turned = [.45, .22][i % 2], end = off(s, side * (line.halfWidth - 1.4), v, side * turned);
        const what = `${v} m/s off the ${side < 0 ? 'left' : 'right'} at ${s} m: ${JSON.stringify(end)}`;
        if (end.caught === null) { ends.held++; continue; } // (a rail, a wall, or a bank he rode along)
        assert.equal(end.state === 'dead', end.lost, `when the picture goes he is gone, and only then: ${what}`);
        assert.ok(end.t < 7, `it does not take long: ${what}`);
        if (end.lost) { ends.gone++; assert.equal(end.lives, 3, `it costs one attempt: ${what}`); continue; }
        ends.up++;
        assert.ok(end.down <= ROAD_FALL.deep + .1 && !(end.steep && end.down > ROAD_FALL.bank + .6), `he only gets up where he could walk back: ${what}`);
      }
      assert.ok(ends.up > 2, `not every fall costs an attempt: ${JSON.stringify(ends)}`);
      return ends;
    }

    function theGameAroundIt() {
      // (an open edge with a straight behind it: one that falls away, and one with a bank to land on)
      const ray = new THREE.Raycaster(), edges = [];
      for (let s = 150; s < line.length - 160; s += 10) for (const side of [-1, 1]) {
        const over = line.place(s + 12, side * (line.halfWidth + 13), { x: 0, y: 0, z: 0 }), lip = line.place(s + 12, side * (line.halfWidth + .6), { x: 0, y: 0, z: 0 });
        ray.set(new THREE.Vector3(over.x, over.y + 60, over.z), new THREE.Vector3(0, -1, 0));
        const under = level.raycastGround(ray)[0]?.point.y ?? -1e9, railed = level.rails.some(rail => [0, 14, -14].some(d => rail.closestXZ(line.place(s + 12 + d, side * line.halfWidth, new THREE.Vector3())).distXZ < 2));
        const bend = Math.max(...[0, 10, 20, 30].map(d => Math.abs(line.bend(s + d))));
        if (!railed && bend < .004) edges.push({ s, side, drop: lip.y - under });
      }
      const steepest = edges.reduce((a, b) => b.drop > a.drop ? b : a), bankside = edges.filter(e => e.drop < 2).reduce((a, b) => Math.abs(b.drop + 1) < Math.abs(a.drop + 1) ? b : a);
      assert.ok(steepest.drop > 9, `somewhere the edge is open over a real drop: ${JSON.stringify(steepest)}`);
      const sea = off(steepest.s, steepest.side * (HALF - 1.75), 28, steepest.side * .4);
      assert.ok(sea.caught !== null && sea.lost && sea.state === 'dead', `over the drop at ${steepest.s} m he is gone: ${JSON.stringify(sea)}`);
      assert.ok(sea.t < 4, 'and it does not take long');
      for (let t = 0; t < 4 && p.state === 'dead'; t += DT) step(makeInput());
      place(steepest.s, steepest.side * (line.halfWidth - .5), 0, steepest.side * Math.PI / 2); p.freeSkate = false; p.lives = 4;
      for (let t = 0; t < 12 && p.state !== 'dead'; t += DT) step(makeInput({ moveX: steepest.side }));
      assert.ok(p.state === 'dead' && p.lives === 3, `whoever walks down there is fetched back: ${p.state} at ${JSON.stringify(where())}`);
      for (let t = 0; t < 4 && p.state === 'dead'; t += DT) step(makeInput());
      assert.ok(p.state !== 'dead' && p.freeSkate && p.lives === 3, `one attempt, and back on the board: ${p.state}, ${p.lives} lives`);
      const bank = off(bankside.s, bankside.side * (HALF - 1.75), 24, bankside.side * .3);
      assert.ok(bank.caught !== null && !bank.lost && bank.state !== 'dead' && bank.lives === 4, `beside the road at ${bankside.s} m he tumbles and gets up: ${JSON.stringify(bank)}`);
      // On foot beside the road he gets on again (X and the stick) and rides back to it. Out there no edge catches him.
      const verge = edges.filter(e => Math.abs(e.drop) < 1.5)[0], beside = line.place(verge.s, verge.side * (line.halfWidth + 3), { x: 0, y: 0, z: 0 });
      place(verge.s, 0, 0); ray.set(new THREE.Vector3(beside.x, beside.y + 6, beside.z), new THREE.Vector3(0, -1, 0));
      p.pos.set(beside.x, level.raycastGround(ray)[0].point.y + .05, beside.z); p.freeSkate = false; p.speed = 0;
      let rode = false, t = 0;
      for (; t < 12 && !(rode && Math.abs(where().u) < line.halfWidth - 1); t += DT) {
        rode ||= p.freeSkate && p.speed > ROAD_FALL.from + 1 && Math.abs(where().u) > line.halfWidth + ROAD_FALL.past;
        step(makeInput({ jumpPressed: t === 0, jumpHeld: true, moveY: 1, moveX: rode ? -verge.side * .4 : 0 }));
        assert.ok(!p.isBailing && p.state !== 'dead', `getting back on beside the road he is not thrown again: ${JSON.stringify(where())} at ${p.speed.toFixed(1)} m/s`);
      }
      assert.ok(rode && p.freeSkate && t < 12, `he rides back onto the road: ${JSON.stringify(where())}, on the board ${p.freeSkate}, fast enough out there ${rode}`);

      // ---- back up the road, and a warp ---------------------------------------------
      for (const way of [-1, 1]) for (const jumpHeld of [false, true]) {
        place(366, 0, 12, Math.PI); for (let t = 0; t < .35; t += DT) step(makeInput({ moveX: way, jumpHeld }));
        assert.ok(where().u * way > .4 && !p.isBailing, `going up it too he goes where the stick points: stick ${way}, ${where().u.toFixed(1)} m across`);
      }
      level.roadTraffic = traffic; const { carts } = traffic.rules, due = () => carts.map(cart => cart.phase === 'waiting' || cart.meeting.at);
      place(400, 1.6, 20); for (let t = 0; t < 1.5; t += DT) step(makeInput(pilot({ grip: 9, tucks: false })));
      for (let i = 0; i < 3; i++) p.warpCheckpoint(level, -1);
      spot.s = -1; const from = where().s; assert.ok(from < 200 && carts.every(cart => (cart.phase === 'waiting') === (cart.meeting.at > from + 20)), `after a warp back up the road everybody is still to come: ${due()}, from ${from.toFixed(0)} m`);
      level.roadTraffic = { step: () => [{ kind: 'cone' }], update() {}, reset() {}, dispose() {} };
      place(300, 0, 0); p.speed = 2.5; step(makeInput()); assert.ok(p.speed < 2.8, `a cone does not push him along: ${p.speed.toFixed(1)} m/s`);
      level.roadTraffic = null;

      // ---- a line of tricks -------------------------------------------------------
      const run = (from, u, v, until, hands) => { // hands: given where he is and the seconds, what they hold besides steering
        place(from, u, v); let most = 0, t = 0; const before = p.points;
        for (; t < 14 && where().s < until; t += DT) { step(makeInput({ moveX: pilot({ grip: 40, tucks: false }).moveX, ...hands(where().s, t) })); most = Math.max(most, p.comboMult); }
        assert.ok(!p.isBailing && p.state !== 'dead', `he stays on: ${JSON.stringify(where())}`);
        return { most, paid: p.points - before };
      };
      const slideTwice = tuck => run(692, 0, 26, 812, s => s < 726 || s > 786 ? { grabHeld: true } : { moveY: tuck }).most;
      assert.equal(slideTwice(1), 2, 'a tuck carries the combo from a slide in one bend to a slide in the next');
      assert.equal(slideTwice(0), 1, 'standing up lets it go');
      assert.equal(run(270, 0, 24, 390, (s, t) => ({ grabHeld: t % .3 < .1, moveY: t % .3 < .1 ? 0 : .6 })).most, 0, 'tapping the brake all the way down is no trick');

      // ---- the ways a rider found round the rules ------------------------------------
      const cps = level.checkpoints.map(cp => { const at = cp.box.getCenter(new THREE.Vector3()); return { cp, ...line.locate(at.x, at.z, -1, { s: 0, u: 0 }) }; });
      const other = -Math.sign(cps[1].u) * (HALF - 1.75); place(cps[1].s - 12, other, 18); for (let i = 0; i < 90; i++) step(makeInput({ moveX: Math.max(-1, Math.min(1, (other - where().u) * .4)) }));
      assert.equal(level.activeCheckpoint, cps[1].cp, 'going by a checkpoint on the far side of the road counts');
      const outside = verge.side * (line.halfWidth + 2.2), out = line.place(verge.s, outside, { x: 0, y: 0, z: 0 });
      place(verge.s, 0, 0); ray.set(new THREE.Vector3(out.x, out.y + 6, out.z), new THREE.Vector3(0, -1, 0)); p.pos.set(out.x, level.raycastGround(ray)[0].point.y + .05, out.z);
      p.freeSkate = true; p.speed = 20; spot.s = -1; let grounded = 0;
      for (let i = 0; i < 200; i++) { step(makeInput({ moveX: Math.max(-1, Math.min(1, (outside - where().u) * .5)) })); if (p.grounded) grounded++; }
      assert.ok(!p.isBailing && grounded > 60 && p.speed < 15, `beside the road the dirt takes his speed: ${p.speed.toFixed(1)} m/s`);
      place(verge.s, verge.side * (HALF - .75), 5, verge.side * .5); for (let i = 0; i < 150; i++) { step(makeInput({ moveX: i < 40 ? verge.side * .4 : 0 })); assert.ok(!p.isBailing, `rolling off it slowly is no fall, and picking up speed out there is none either: ${JSON.stringify(where())} at ${p.speed.toFixed(1)} m/s`); }
      place(366, 1.5, 11, Math.PI * .86); for (let i = 0; i < 60; i++) { step(makeInput()); assert.ok(!p.isBailing, 'going up the road its edge does not throw him'); }
      for (const s of [178, 856]) { place(s, 0, 0); for (let i = 0; i < 300; i++) { step(makeInput({ moveY: -1 })); assert.ok(Math.abs(where().s - s) < 4 && !p.isBailing, `with the stick back he stays where he stands: ${(where().s - s).toFixed(1)} m on`); } }
      for (const early of [2, 8, 16]) for (const brakes of [true, false]) { // steps before the wheels touch
        place(300, 0, 22); let air = 0, pressed = false, landed = -1;
        for (let i = 0; i < 150 && landed < 12; i++) {
          if (i > 12 && !p.grounded) air++;
          const near = air > 6 && p.vVel < 0 && p.pos.y - line.height(where().s) < -p.vVel * early * DT, first = near && !pressed; pressed ||= near;
          step(makeInput({ jumpPressed: i === 0, jumpHeld: i < 12, jumpReleased: i === 12, ...(brakes ? { grabHeld: pressed, grabPressed: first } : { moveX: pressed && landed < 0 ? 1 : 0 }) })); if (pressed && p.grounded) landed++;
        }
        assert.ok(landed >= 12 && !p.isBailing && p.downhill.ride.sliding === brakes, `${early} steps before he lands ${brakes ? 'Circle is the brake' : 'the stick steers'}: landed ${landed}, bailing ${p.isBailing}, sliding ${p.downhill.ride.sliding}`);
      }

      // ---- the guardrail ------------------------------------------------------------
      const into = (v, turned) => { place(526, 2.15 - HALF, v, turned); let over = 0; for (let i = 0; i < 100; i++) { step(makeInput()); over = Math.max(over, -where().u - line.halfWidth); if (p.isBailing && over > 1.5) return 'over'; } return p.isBailing ? 'inside' : 'on'; };
      assert.equal(into(28, -.36), 'over', 'thrown hard at the guardrail he goes over it');
      assert.equal(into(20, -.16), 'on', 'leaned against it he is turned along it');
      for (const [pop, long] of [[20, .1], [44, .1], [44, .3]]) { // metres along it before he jumps, and how long he holds that
        place(84, 1.15 - HALF, 16, -.16); film(true); let grind = 0, hop = null, down = null, was = {}; const sway = [];
        for (let t = 0; t < 5 && down === null && !p.isBailing; t += DT) {
          const on = p.state === 'grind'; sway.push([p.balance, p.balanceVel ?? 0]); const [b, v] = sway.at(-Math.min(13, sway.length));
          if (on) { grind++; if (where().s > 84 + pop) hop ??= t; } else if (hop !== null && t > hop + .2 && p.grounded) down = where().u;
          const keys = { jumpHeld: t < .15 || hop !== null && t < hop + long, grindHeld: t > .16 && hop === null };
          step(makeInput({ ...keys, moveX: on && hop === null ? Math.max(-1, Math.min(1, -b * 3 - v * .8)) : 0, jumpPressed: keys.jumpHeld && !was.jumpHeld, jumpReleased: !keys.jumpHeld && !!was.jumpHeld, grindPressed: keys.grindHeld && !was.grindHeld }));
          film(false); was = keys;
        }
        assert.ok(grind > 20 && down !== null && Math.abs(down) < line.halfWidth - .8 && !p.isBailing, `an ollie off the guardrail comes down on the road: ${grind} steps on it, ${down?.toFixed(1)} m across, bailing ${p.isBailing}`);
      }

      // ---- back on the road ------------------------------------------------------------
      off(steepest.s, steepest.side * (HALF - 1.75), 28, steepest.side * .4); for (let t = 0; t < 4 && p.state === 'dead'; t += DT) step(makeInput()); spot.s = -1;
      assert.ok(p.freeSkate && p.speed > 10 && facing() > .95, `after a fall he is rolling down the road again at once: ${p.speed.toFixed(1)} m/s, on the board ${p.freeSkate}, facing ${facing().toFixed(2)}, ${JSON.stringify(where())}`);
      place(4, 0, 0, Math.PI); p.freeSkate = false; p.lives = 4; for (let t = 0; t < 4; t += DT) step(makeInput({ moveY: -1 }));
      assert.ok(where().s > 1.5 && where().s < 4 && p.state !== 'dead', `behind the start the road is shut: ${p.state} at ${JSON.stringify(where())}`);
      place(4, 0, 0, Math.PI); p.freeSkate = false; const [gx, gy, gz] = data.spawn, back = line.heading(4); p.pos.set(gx - Math.sin(back) * 20, gy + 2, gz + Math.cos(back) * 20);
      for (let t = 0; t < 9 && p.state !== 'dead'; t += DT) step(makeInput({ moveY: -1 }));
      assert.equal(p.state, 'dead', `whoever gets round it is fetched back: ${JSON.stringify(where())}`);
      for (let t = 0; t < 4 && p.state === 'dead'; t += DT) step(makeInput()); spot.s = -1;

      // ---- a cart -------------------------------------------------------------------
      const meet = (u, more = () => ({})) => {
        const own = level.roadTraffic; p.respawn(level, true); place(290, u, 25);
        const events = []; let gap = 1e9;
        const cart = { meeting: { kind: 'cart', at: 380, way: 'up', speed: 14 }, s: 380 };
        level.roadTraffic = { step: (dt, rider) => { cart.s -= 14 * dt; const before = gap; gap = cart.s - rider.s; if (before > 2.1 && gap <= 2.1 && rider.up) { const event = rider.swinging ? { kind: 'swung', cart } : Math.abs(rider.u + LANE) < 1.45 ? { kind: 'hit', cart, square: true, side: 1 } : { kind: 'close', cart, room: .4 }; events.push(event.kind); return [event]; } return []; }, update() {}, reset() {}, dispose() {} };
        const points = p.points; let wiped = false, paid = 0;
        for (let t = 0; t < 4.5; t += DT) { step(makeInput(more(gap))); wiped ||= p.isBailing; paid = Math.max(paid, p.points - points); }
        level.roadTraffic = own;
        return { events, wiped, paid, state: p.state };
      };
      assert.deepEqual([meet(0)].map(({ events, wiped, paid }) => [events, wiped, paid > 0]), [[['close'], false, true]], 'a close shave pays');
      const hit = meet(-LANE);
      assert.ok(hit.wiped && hit.state !== 'dead', `a cart wipes him out and leaves him alive: ${JSON.stringify(hit)}`);
      let swung = false; const batted = meet(-LANE, gap => { if (swung || gap > 9) return {}; swung = true; return { spinHeld: true, spinPressed: true }; });
      assert.ok(batted.events[0] === 'swung' && !batted.wiped && batted.paid >= 300, `a spin sends it flying: ${JSON.stringify(batted)}`);
      // On foot he cannot walk through one either.
      const parked = { meeting: { kind: 'cart', at: 380, way: 'up', speed: 14 }, s: 380, u: -LANE, v: 0 }; let least = 1e9;
      place(374, .05 - LANE, 0); p.freeSkate = false;
      level.roadTraffic = { step: (_, rider) => Math.abs(rider.s - 380) < 2.15 && Math.abs(rider.u + LANE) < 1.45 ? [{ kind: 'against', cart: parked }] : [], update() {}, reset() {}, dispose() {} };
      for (let i = 0; i < 90; i++) { step(makeInput({ moveY: 1 })); const at = where(); if (Math.abs(at.u + LANE) < 1.1) least = Math.min(least, Math.abs(at.s - 380)); }
      level.roadTraffic = null; assert.ok(least > 1.7 && least < 3, `he walks up to a cart and no farther: ${least.toFixed(2)} m from its middle`);
      // Struck once and on his feet again he counts as on foot: the next one stops for him, wherever he walks.
      const alone = (meetings, s, u, v, turned = 0) => { // (carts of its own on this road, each as it is put)
        const rules = new RoadTraffic(meetings, line.length, line.halfWidth); level.roadTraffic = { rules, step: (dt, him) => rules.step(dt, him), update() {}, reset() {}, dispose() {} };
        place(s, u, v, turned); return rules.carts;
      }, driving = (cart, more) => Object.assign(cart, { phase: 'driving', u: cart.meeting.way === 'up' ? -LANE : LANE, v: cart.meeting.speed * (cart.meeting.way === 'up' ? -1 : 1), gap: 9, passed: false }, more);
      const upward = { kind: 'cart', at: 700, way: 'up', speed: 14 }, onward = { kind: 'cart', at: 700, way: 'down', speed: 7.5 };
      for (const how of ['struck', 'over the edge']) {
        const [one, two] = alone([upward, upward], 540, how === 'struck' ? -LANE : HALF - 1.75, 22, how === 'struck' ? 0 : .3); one.phase = two.phase = 'gone'; if (how === 'struck') driving(one, { s: 556 });
        let t = 0; for (let was = false; t < 14 && !(was && !p.isBailing && p.grounded); t += DT) { was ||= p.isBailing; step(makeInput({ moveX: how === 'struck' || was ? 0 : 1 })); }
        assert.ok(t < 14 && !p.freeSkate && p.state === 'ride', `${how} he gets up on foot: ${p.state}`); one.phase = 'gone';
        for (let i = 0; i < 90; i++) step(makeInput());
        const at = where(); driving(two, { s: at.s + 60 }); p.pos.copy(line.place(at.s, -LANE, new THREE.Vector3())).y += .05; p.invulnTimer = 0;
        for (let i = 0; i < 420; i++) { step(makeInput({ moveY: 1 })); assert.ok(!p.isBailing && p.state !== 'dead', `${how}, and walking on, he is not run over: ${JSON.stringify(where())}, it at ${two.s.toFixed(1)}`); }
        assert.ok(two.s - at.s < 40, `it did come: ${(two.s - at.s).toFixed(0)} m`);
      }
      // Whoever it strikes it takes with it, or drops behind it: what he holds does not draw him back through it.
      for (const [name2, way, u, v, gap, turned, held] of [['tucked, into one coming up', 'up', -LANE, 22, 16, 0, { moveY: 1 }], ['into the corner of one, steering at it', 'up', .45 - LANE, 14, 16, 0, { moveX: -1 }],
        ['tucked, into the back of one', 'down', LANE, 22, 9, 0, { moveY: 1 }], ['riding up the hill into one', 'down', LANE, 8, -14, Math.PI, { moveY: -1 }]]) {
        const [cart] = alone([way === 'up' ? upward : onward], 420, u, v, turned); driving(cart, { s: where().s + gap }); let struck = 0, inside = 0;
        for (let t = 0; t < 4 && (!struck || t < struck + 1); t += DT) {
          step(makeInput(struck ? held : {})); const at = where(); if (!struck && p.isBailing) struck = t;
          if (struck && t > struck + .04 && within(cart, at, long / 2, wide / 2) && p.pos.y - line.height(at.s) < 1.7) inside++;
        }
        assert.ok(struck && !inside, `${name2}, he ${struck ? `is ${inside} steps inside it` : 'never meets it'}`);
      }
      // Rolling up behind a slower one he drops to its pace, and leaned against its side he rolls on beside it.
      for (const [name2, back, u, v, turned, stick] of [['behind', 3.4, LANE, 10.5, 0, 0], ['beside', 0, LANE - 1.65, 7.6, .1, 1]]) {
        const [cart] = alone([onward], 420, u, v, turned); driving(cart, { s: where().s + back }); let low = 99, met = false; const { step: on } = level.roadTraffic;
        level.roadTraffic.step = (dt, him) => { const events = on(dt, him); met ||= events.some(e => e.kind === 'against'); return events; };
        for (let i = 0; i < 100; i++) { step(makeInput({ moveX: stick })); if (met) low = Math.min(low, p.speed); assert.ok(!p.isBailing, `rolling up ${name2} a cart does not throw him: ${p.speed.toFixed(1)} m/s, it ${cart.v.toFixed(1)}`); }
        assert.ok(met && low > 5, `${name2} it he keeps rolling: ${met ? low.toFixed(1) : 'they never met'} m/s`);
      }
      // Come down into the middle of one, he slides off it: he is not snatched to its side.
      const [below] = alone([upward], 420, .05 - LANE, 0); driving(below, { s: where().s, v: 0 }); p.freeSkate = false; p.pos.y += 2.7; p.state = 'air'; p.grounded = false; p.airGrav = 'foot';
      let far = 0, last = where().u; for (let i = 0; i < 90; i++) { below.s = where().s; below.v = 0; step(makeInput()); far = Math.max(far, Math.abs(where().u - last)); last = where().u; }
      assert.ok(far > .05 && far < .3 && Math.abs(last + LANE) > 1.3, `over its side he goes, ${far.toFixed(2)} m a step at the most: ${last.toFixed(1)} m across`);
      // Whoever trips in front of one slides up to its bumper at the most. It does not drive over him or stop on him.
      for (const [v, before] of [[12, 15], [22, 15], [22, 25], [30, 18]]) {
        level.roadTraffic = traffic; place(540, -LANE, v); const { carts } = traffic.rules, cart = carts.find(cart => cart.meeting.way === 'up');
        for (const other of carts) other.phase = 'gone';
        Object.assign(cart, { phase: 'driving', s: where().s + before, u: -LANE, v: -15, passed: false, shaken: 0, gap: before }); p.bail(v, 'trip', v);
        for (let t = 0; t < 5; t += DT) { step(makeInput()); const at = where(); if (p.isBailing && cart.phase === 'driving') assert.ok(!within(cart, at, long / 2 - .1, wide / 2 - .1), `tripped at ${v} m/s ${before} m before it he ends up under a cart: ${at.s.toFixed(1)}, and it at ${cart.s.toFixed(1)}`); }
        assert.ok(p.state !== 'dead' && Math.abs(where().s - 540) < 60, 'and it costs him nothing more');
      }
      level.roadTraffic = null;
    }
  }, {});
}
