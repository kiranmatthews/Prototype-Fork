// Dedicated fixed-step checks for the three pools. Run with play.mjs --tides.
import assert from 'node:assert/strict';
import { BufferGeometry, EdgesGeometry, Float32BufferAttribute, Raycaster, Vector3 } from 'three';
import { driver, measure } from './driver.mjs';
import { bearing } from './kit.mjs';
import { checkpoints, route } from './ride.mjs';

// Trace the perimeter of each flat water mesh against the collision
// geometry. At high water only the outer bend can drain into the gorge.
function checkBanks(level, plan, water) {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const a = new Vector3(), b = new Vector3(), point = ray.ray.origin;
  let spill = false;
  for (const c of water) {
    const pool = new BufferGeometry();
    pool.setAttribute('position', new Float32BufferAttribute(c.vertices, 3));
    pool.setIndex(c.indices);
    const edges = new EdgesGeometry(pool);
    const ends = edges.getAttribute('position');
    const low = c.p[1] + c.vertices[1], crest = low + c.tide.rise;
    let sill = Infinity;
    for (let i = 0; i < ends.count; i += 2) {
      a.fromBufferAttribute(ends, i);
      b.fromBufferAttribute(ends, i + 1);
      const steps = Math.ceil(a.distanceTo(b) / .25);
      for (let j = 0; j <= steps; j++) {
        point.lerpVectors(a, b, j / steps);
        point.set(point.x + c.p[0], crest + 10, point.z + c.p[2]);
        const ground = level.raycastGround(ray)[0]?.point.y;
        if (ground >= crest) continue;
        const { s, u } = measure(plan, point, 1425);
        assert(c.tide.id === 3 && s > 1418 && s < 1432 && u < -16 && ground > low,
          c.nm + ' leaks at ' + point.x.toFixed(2) + ', ' + point.z.toFixed(2));
        sill = Math.min(sill, ground);
        spill = true;
      }
    }
    if (Number.isFinite(sill)) assert(Math.abs(sill - low - c.tide.spill) < .02, 'Spillway height disagrees with the bank');
    else assert.equal(c.tide.spill, undefined);
    edges.dispose();
    pool.dispose();
  }
  assert(spill, 'The flood has no outlet on the outside bend');
}

function cycle(level, tide, dt, point) {
  level.reset(true);
  const { low, high, travel, rise, current, start } = tide.spec;
  const probe = tide.bounds.getCenter(tide.current.clone());
  const sample = probe.clone(), initial = tide.bounds.max.y;
  const bottom = initial - (start ? rise : 0);
  const length = low + high + 2 * travel;
  const volume = {};
  const boxes = tide.crates;
  assert(boxes.every(c => c.drift.stops.length === 2));
  let lowBefore = false, highSpeed = 0;
  const layouts = [];
  for (let frame = 0; frame < Math.ceil(length * 3 / dt); frame++) {
    tide.step(dt, probe);
    const y = level.swimmingSurfaceAt(...point, undefined, volume);
    assert(Math.abs(y - tide.bounds.max.y) < 1e-5, 'Raycast surface disagrees with the tide');
    const lip = tide.spec.spill;
    if (lip !== undefined) {
      if (y <= bottom + lip) assert.equal(tide.overflow.z, 0, 'Dry spillway is flowing');
      if (y >= bottom + lip + .25) assert.equal(tide.overflow.z, 1, 'Flood stopped above the spillway');
    } else assert.equal(tide.overflow, undefined);
    highSpeed = Math.max(highSpeed, volume.current.length());
    const dry = Math.abs(y - bottom) < 1e-5;
    if (dry && !lowBefore) {
      const layout = (layouts.length + Number(start === 'crest')) % 3;
      layouts.push(layout);
      assert.equal(volume.current.length(), 0);
      for (const c of boxes) {
        const [dx, dz] = c.drift.stops[layout - 1] ?? [0, 0];
        sample.set(c.homeX + dx, c.homeY, c.homeZ + dz);
        assert(c.mesh.position.distanceTo(sample) < 1e-5, 'Wrong stop in layout ' + layout);
      }
    }
    lowBefore = dry;
    for (const [i, c] of boxes.entries()) {
      assert(c.box.getCenter(sample).distanceTo(c.mesh.position) < 1e-5, 'Collision left the crate');
      assert(c.lastDelta.length() < .16, 'A box skipped between stops');
      if (frame % 20 === 0) assert.notEqual(level.swimmingSurfaceAt(sample.x, sample.z), null);
      for (let j = 0; j < i; j++) assert(!c.box.intersectsBox(boxes[j].box), 'Drift paths collide');
    }
  }
  assert.equal(new Set(layouts).size, 3);
  assert(Math.abs(highSpeed - Math.hypot(...current)) < 1e-5);
}

export function testTides(level, p, dt, play, normalize, camera) {
  const plan = bearing(), data = level.captureData(), { components } = data;
  const water = components.filter(c => c.tide), crates = components.filter(c => c.drift);
  assert.equal(water.length, 3);
  assert.equal(crates.length, 13);
  assert.equal(level.tides.length, 3);
  checkBanks(level, plan, water);
  // Test the same strict importer used for edits, on a small subset.
  const small = { v: 1, name: 'Pool', spawn: [0, 1, 0], killY: -50,
    components: [water[0], crates[0], components.find(c => c.t === 'gate')].map(({grp, ...c}) => c) };
  assert(normalize(small));
  for (const [i, key, bad] of [[0, 'current', [8, 0]], [0, 'travel', 0], [0, 'spill', -1], [0, 'spill', Infinity],
    [1, 'pool', 77], [1, 'stops', []]]) {
    const test = structuredClone(small);
    test.components[i][i ? 'drift' : 'tide'][key] = bad;
    assert.equal(normalize(test), null, 'Accepted invalid ' + key);
  }
  level.tides.forEach((tide, i) => cycle(level, tide, dt, plan.world([55, 1192, 1432][i], 0)));

  level.reset(true);
  const first = level.tides[0], [banked, fresh] = first.crates;
  const point = first.bounds.getCenter(p.pos.clone());
  level.breakCrate(banked);
  level.activateCheckpoint(level.checkpoints[0], 1, 0, 0, 'silent');
  level.breakCrate(fresh);
  for (let f = 0; f < 14 / dt; f++) first.step(dt, point);
  assert(!banked.alive && !fresh.alive, 'A wave recreated a broken crate');
  level.reset(false);
  assert(!banked.alive && fresh.alive && fresh.lastDelta.length() === 0);
  assert.deepEqual(level.captureData().components.filter(c => c.drift), crates);

  // Approach the bend identically and wait on the outside rim. On the
  // second visit, swim back against the current until the shelf returns.
  function restart(n) {
    p.respawn(level, true);
    for (let i = 0; i < n; i++) assert(p.warpCheckpoint(level, 1));
    p.respawn(level);
  }
  for (const swim of [false, true]) {
    restart(13);
    const pilot = driver(p, level, route(14, 14, false, .52), checkpoints[12]);
    let wet = 0;
    function* crossing() {
      for (let i = 0; i < 1600; i++) {
        const t = pilot.record();
        // The camera drops below the ridge just before a washout.
        // Follow the entire fall, including the last step above the gorge.
        if (!swim) camera.sample(p.pos, t.s, dt);
        if (p.swimming) wet++;
        if (t.s > 1487.1) return;
        yield pilot.next(t, (w, {s, u}) => {
          const time = level.tides[2].elapsed;
          if (s < 1422 || time > 11.8) return;
          const stroke = swim && time >= 7.2;
          w.x = stroke ? (u <= -10.6 ? 1 : .65) : 0;
          w.y = stroke ? .18 : 0;
        });
      }
    }
    play(level, crossing(), !swim);
    assert(wet > 70, 'Rim failed to submerge');
    if (swim) assert(level.checkpoints[13].active && p.grounded, 'Could not swim to safety');
    else {
      assert(p.state === 'dead' && pilot.record().u < -18, 'Current did not wash out the idle player');
      assert.deepEqual(camera.blocked.slice(0, 2), [], 'The bank hides the fall over the spillway');
    }
  }

  // Arrive a cycle later. The same three wooden boxes that the fast
  // route breaks on the first toe must now be collectible on the rim.
  restart(13);
  const rim = driver(p, level, route(14, 14, false, .52), checkpoints[12]);
  function* afterFlood() {
    for (let i = 0; i < 1850 && !level.checkpoints[13].active; i++) {
      yield rim.next(rim.record(), (w, {s, f}) => {
        if (s >= 1393 && f < 826) w.x = w.y = 0;
      });
    }
  }
  play(level, afterFlood());
  const driftwood = level.tides[2].crates.filter(c => !c.nitro);
  assert(level.checkpoints[13].active && driftwood.length === 3 && driftwood.every(c => !c.alive),
    'The second layout cannot be collected along the rim');

  restart(11);
  const detour = driver(p, level, route(12, 12, true, .52), checkpoints[10]);
  function* toSwitch() {
    for (let i = 0; i < 900 && !level.checkpoints[11].active; i++) yield detour.next(detour.record());
  }
  play(level, toSwitch());
  const clear = () => level.crates.every(c => !c.nitro || !c.alive);
  assert(level.checkpoints[11].active && clear(), 'Missed the green switch');
  assert.equal(p.cratesBroken, 14);
  p.respawn(level);
  assert(clear(), 'Checkpoint restored the floating charges');

  // Start on the same wave. Swim in line with the near charge or pull
  // left around it to reach the switch. The opposite bank bypasses both.
  const approach = [[1155, 0], [1164, -4.25], [1172, -6.5], [1178, -6.5]];
  const channels = {
    near: [...approach, [1188, -6.5], [1195, -6.5]],
    left: [...approach, [1187, -11.8], [1196, -11.8], [1203, -11.8], [1212, -10],
      [1219, -8], [1225, -6.6], [1230, -4.3], [1235, 0]],
    right: [[1155, 0], [1164, 4.5], [1172, 6.8], [1177, 8.8], [1184, 9.15], [1195, 9],
      [1200, 10.65], [1209, 10.35], [1214, 9.8], [1219, 8.65], [1225.45, 8.5],
      [1230, 3.25], [1232.5, 0], [1235, 0]],
  };
  for (const [lane, line] of Object.entries(channels)) {
    restart(11);
    const jumps = lane === 'right' ? [1164] : [];
    const pilot = driver(p, level, { line, jumps }, checkpoints[10]);
    let swimming = false;
    function* channel() {
      for (let i = 0; i < 105; i++) yield {};
      for (let i = 0; i < 1250 && !level.checkpoints[11].active; i++) {
        swimming = p.swimming;
        yield pilot.next(pilot.record());
      }
    }
    play(level, channel(), lane === 'near');
    const hit = level.tides[1].crates.find(c => c.nitro && !c.alive);
    if (lane === 'near') assert(p.state === 'dead' && swimming && hit?.afloat, 'The floating Nitro missed the swimmer');
    if (lane === 'left') assert(level.checkpoints[11].active && clear(), 'Swim to the switch blocked');
    if (lane === 'right') assert(level.checkpoints[11].active && !hit, 'Outside swim lane blocked');
  }
  console.log('PASS high-water banks and spillway, three layouts per pool, swimming, washout, Nitro hit and escape, switch, collision and checkpoint state');
}
