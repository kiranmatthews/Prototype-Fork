// Dedicated fixed-step checks for the pools. Run with play.mjs --tides.
import assert from 'node:assert/strict';
import { BufferGeometry, EdgesGeometry, Float32BufferAttribute, Matrix4, Raycaster, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { driver } from './driver.mjs';
import { bearing } from './kit.mjs';
import { checkpoints, floodSkates, route, stepOff } from './ride.mjs';

// Trace the perimeter of each flat water mesh against the collision
// geometry. Every pool has one low notch leading into the river.
function checkBanks(level, water) {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const a = new Vector3(), b = new Vector3(), point = ray.ray.origin;
  for (const c of water) {
    const pool = new BufferGeometry();
    pool.setAttribute('position', new Float32BufferAttribute(c.vertices, 3));
    pool.setIndex(c.indices);
    const edges = new EdgesGeometry(pool);
    const ends = edges.getAttribute('position');
    const low = c.p[1] + c.vertices[1], crest = low + c.tide.rise;
    const { outlet } = level.tides.find(t => t.spec.id === c.tide.id).flow;
    const width = Math.hypot(outlet.z, outlet.w);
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
        const distance = Math.hypot(point.x - outlet.x, point.z - outlet.y);
        assert(distance < width + 4.25 && ground >= low - .02,
          c.nm + ' leaks at ' + point.x.toFixed(2) + ', ' + point.z.toFixed(2));
        sill = Math.min(sill, ground);
      }
    }
    assert(Math.abs(sill - low) < .02 && c.tide.spill === 0, 'Spillway height disagrees with the bank');
    edges.dispose();
    pool.dispose();
  }
}

// The lifts and hippos have their own clocks. Check the swept footprint
// of a whole crossing against the whole moving deck, even when a player
// waits several cycles to enter. Each straight sweep adds one edge normal
// to the rectangle's separating axes. The decks travel on world axes.
function checkClearance(tides, movers) {
  for (const tide of tides) for (const box of tide.crates) {
    const stops = [[0, 0], ...box.drift.stops, [0, 0]];
    const half = box.box.getSize(new Vector3()).multiplyScalar(.5);
    for (const m of movers) {
      const a = (m.yaw ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const x = box.homeX - m.p[0], z = box.homeZ - m.p[2];
      for (let i = 1; i < stops.length; i++) {
        const [u, v] = stops[i - 1], [r, t] = stops[i];
        const axes = [[1, 0], [0, 1], [c, -s], [s, c], [t - v, u - r]];
        const clear = axes.some(([dx, dz]) => {
          const deck = (Math.abs(c * dx - s * dz) * m.s[0] + Math.abs(s * dx + c * dz) * m.s[2]) / 2;
          const swing = m.amp * Math.abs(m.axis === 'x' ? dx : m.axis === 'z' ? dz : 0);
          const extent = deck + swing + half.x * Math.abs(dx) + half.z * Math.abs(dz);
          const from = (x + u) * dx + (z + v) * dz, to = (x + r) * dx + (z + t) * dz;
          return Math.min(from, to) > extent || Math.max(from, to) < -extent;
        });
        assert(clear, 'Drift into ' + m.nm + ' in pool ' + tide.spec.id + ', crossing ' + i);
      }
    }
  }
}

// A non-solid support can hide a fuse or the switch and still pass
// every collision test. Check the boxes against the visible scenery
// as they rise and drift. Group 29 is surface paint, including ripples.
function sceneryProbe(components) {
  const vertices = [], indices = [];
  for (const c of components) {
    if (c.t !== 'mesh' || c.solid !== false || c.grp === 29 || c.materialStyle === 'water') continue;
    const base = vertices.length / 3;
    c.vertices.forEach((v, i) => vertices.push(v + c.p[i % 3]));
    c.indices.forEach(i => indices.push(base + i));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  const scenery = new MeshBVH(geometry), world = new Matrix4();
  return c => assert(!scenery.intersectsBox(c.box, world),
    'Scenery through crate at ' + c.mesh.position.toArray().join(', '));
}

// Only count exposed wood in swimming depth. Check each stop at
// low tide and the two quiet pools, which don't have moving crates.
function checkPoolBoxes(level, components) {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const pools = components.filter(c => c.swimDepth);
  assert.equal(pools.length, 11);
  for (const pool of pools) {
    const low = pool.p[1] + pool.vertices[1];
    const wood = components.filter(c => c.t === 'crate' && c.kind === 'wood' && !c.outline &&
      c.drift?.pool === pool.tide?.id && Math.abs(c.p[1] + .29 - low) < .01);
    assert(wood.length, 'No wooden crate afloat at low water in ' + pool.nm);
    for (const c of wood) {
      const [x, , z] = c.p;
      for (const [dx, dz] of [[0, 0], ...(c.drift?.stops ?? [])]) {
        const height = level.swimmingSurfaceAt(x + dx, z + dz);
        ray.ray.origin.set(x + dx, low + 14, z + dz);
        const floor = level.raycastGround(ray)[0]?.point.y;
        assert(height !== null && height >= low - .01 && floor < low - 1.75,
          'Wood out of swimming depth in ' + pool.nm);
      }
    }
  }
}

function cycle(level, tide, dt, point, checkScenery) {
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
  const ground = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  const feeds = new Set();
  const layouts = [];
  for (let frame = 0; frame < Math.ceil(length * 3 / dt); frame++) {
    tide.step(dt, probe);
    const y = level.swimmingSurfaceAt(...point, undefined, volume);
    assert(Math.abs(y - tide.bounds.max.y) < 1e-5, 'Raycast surface disagrees with the tide');
    if (y <= bottom + 1e-7) assert(tide.overflow.z < 1e-6, 'Dry spillway is flowing');
    if (y >= bottom + .25) assert.equal(tide.overflow.z, 1, 'Flood stopped above the spillway');
    const feed = tide.flow.power;
    if (feed.x || feed.y) {
      assert(!(feed.x && feed.y), 'Opposing falls open together');
      if (volume.current.lengthSq() > .01) {
        const along = volume.current.x * current[0] + volume.current.z * current[1];
        assert.equal(along > 0, feed.x > 0, 'Water runs towards the active waterfall');
        feeds.add(Math.sign(along));
      }
    }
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
        ground.ray.origin.set(sample.x, bottom + rise + 4, sample.z);
        const bank = level.raycastGround(ground)[0]?.point.y;
        assert(c.box.min.y < bottom ? bank < bottom - .28 : Math.abs(c.box.min.y - bank) < .05,
          'Bad landing in pool ' + tide.spec.id + ', layout ' + layout);
      }
    }
    lowBefore = dry;
    for (const [i, c] of boxes.entries()) {
      assert(c.box.getCenter(sample).distanceTo(c.mesh.position) < 1e-5, 'Collision left the crate');
      assert(c.lastDelta.length() < .16, 'A box skipped between stops');
      const d = c.lastDelta, speed = Math.hypot(d.x, d.z);
      if (speed > .0001) {
        const stream = tide.currentAt(sample.x, sample.z);
        assert(d.dot(stream) > .7 * speed * stream.length(), 'Crate moving against its local current');
      }
      if (frame % 20 === 0) {
        checkScenery(c);
        assert.notEqual(level.swimmingSurfaceAt(sample.x, sample.z), null);
        ground.ray.origin.set(sample.x, bottom + rise + 4, sample.z);
        const hit = level.raycastGround(ground)[0];
        assert(hit?.point.y <= c.box.min.y + .05,
          'Pool ' + tide.spec.id + ', box ' + i + ' overlaps ' + hit?.object.name + ' at frame ' + frame);
      }
      for (let j = 0; j < i; j++) assert(!c.box.intersectsBox(boxes[j].box), 'Drift paths collide');
    }
  }
  assert.equal(feeds.size, 2);
  assert.equal(new Set(layouts).size, 3);
  assert(Math.abs(highSpeed - Math.hypot(...current)) < 1e-5);
}

export function testTides(level, p, dt, play, normalize, camera) {
  const plan = bearing(), data = level.captureData(), { components } = data;
  const water = components.filter(c => c.tide), crates = components.filter(c => c.drift);
  const pool = id => level.tides.find(t => t.spec.id === id);
  assert.equal(water.length, 9);
  assert.equal(crates.length, 37);
  assert.equal(level.tides.length, water.length);
  checkPoolBoxes(level, components);
  checkBanks(level, water);
  checkClearance(level.tides, components.filter(c => c.t === 'mover'));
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
  for (const [key, bad] of [['waves', [1, 0, 1]], ['outlet', [0, 0, 0, 0]], ['falls', []]]) {
    const test = structuredClone(small);
    test.components[0].tide.channels[key] = bad;
    assert.equal(normalize(test), null, 'Accepted invalid ' + key);
  }
  const stations = {1:55, 2:1192, 3:1432, 4:310, 5:972, 6:501, 7:747, 8:1717, 9:1300};
  const checkScenery = sceneryProbe(components);
  for (const c of level.crates) if (c.bang || c.nitroBang) checkScenery(c);
  for (const t of level.tides) cycle(level, t, dt, plan.world(stations[t.spec.id], 0), checkScenery);

  level.reset(true);
  const first = pool(1), [banked, fresh] = first.crates;
  const point = first.bounds.getCenter(p.pos.clone());
  level.breakCrate(banked);
  level.activateCheckpoint(level.checkpoints[0], 1, 0, 0, 'silent');
  level.breakCrate(fresh);
  for (let f = 0; f < 14 / dt; f++) first.step(dt, point);
  assert(!banked.alive && !fresh.alive, 'A wave recreated a broken crate');
  level.reset(false);
  assert(!banked.alive && fresh.alive && fresh.lastDelta.length() === 0);
  assert.deepEqual(level.captureData().components.filter(c => c.drift), crates);

  function restart(n) {
    p.respawn(level, true);
    for (let i = 0; i < n; i++) assert(p.warpCheckpoint(level, 1));
    p.respawn(level);
  }
  // Wade onto each bank with no jump and no help from a rising tide.
  // A steep face can look like a ramp but leave the swimmer underneath.
  for (const [n, id, s, u, end, aim] of [
    [3, 4, 313.8, -1.4, 325, 1.4],
    [5, 6, 507.5, -9.4, 520.75, -9.1],
    [6, 7, 751.25, -7.45, 762.35, -6.3],
    [9, 5, 963.2, -3.2, 969.45, -3.9],
    [9, 5, 963.2, -9.25, 969.45, -9.5],
    [12, 9, 1299, 2.6, 1312, 2.15],
    [12, 9, 1335, 1.9, 1348, 1.5],
    [13, 3, 1438.4, -8.5, 1446.1, -8.7],
    [13, 3, 1440, 1.9, 1452, 2.65],
    [16, 8, 1720, -.35, 1734.1, -.2],
  ]) {
    restart(n);
    const tide = pool(id), [x, z] = plan.world(s, u);
    p.pos.set(x, tide.lowY - 1.55, z);
    tide.step(-tide.elapsed, p.pos);
    level.playerPos.copy(p.pos);
    p.grounded = false;
    p.state = 'air';
    p.vVel = -2;
    const pilot = driver(p, level, {line: [[s, u], [end, aim]]}, s);
    let wet = false;
    function* climb() {
      for (let i = 0; i < Math.floor(tide.spec.low / dt); i++) {
        wet ||= p.swimming;
        const t = pilot.record();
        if (t.s >= end) return;
        yield pilot.next(t);
      }
    }
    play(level, climb());
    assert(wet && p.grounded && pilot.record().s >= end && tide.bounds.max.y === tide.lowY,
      'No way out at low water from ' + s);
  }
  // Prove both exits from the opening grind with the same steering.
  // The later brake should come to rest on the bank, outside the old
  // edge. Finish on foot and still collect both checkpoints.
  p.respawn(level, true);
  const ankle = driver(p, level, stepOff);
  let stopped = false;
  function* dismount() {
    for (let i = 0; i < 1050 && !level.checkpoints[1].active; i++) {
      const track = ankle.record();
      if (p.grounded && !p.freeSkate && track.s > 90 && track.u > 8 && p.speed < 1) stopped = true;
      yield ankle.next(track);
    }
  }
  play(level, dismount());
  assert(stopped && !p.freeSkate && level.checkpoints[0].active && level.checkpoints[1].active,
    'Could not brake on the bank and cross the stamping feet on foot');
  for (const line of floodSkates) {
    restart(line.start);
    const pilot = driver(p, level, line, checkpoints[line.start - 1] ?? 0);
    const targets = level.checkpoints.slice(line.start, line.end ?? line.start + 1);
    let board = false;
    function* skate() {
      for (let i = 0; i < 450 * targets.length && !targets.at(-1).active; i++) {
        const track = pilot.record();
        board ||= p.freeSkate;
        assert(!p.swimming && (!board || p.freeSkate), 'Lost the dry board line at ' + track.s);
        if (track.s >= 1338 && track.s < 1356) assert(p.speed > 10, 'Lost speed coming off the raft');
        yield pilot.next(track);
      }
    }
    play(level, skate());
    assert(board && targets.every(cp => cp.active), 'Missed a board checkpoint after ' + line.start);
  }
  // Light the fuse on the bar and check both the explosion centre and
  // the neighbouring crates after the flood has moved the lit box.
  restart(9);
  const lock = pool(5), fuse = lock.crates.find(c => c.tnt);
  const start = fuse.mesh.position.clone();
  level.playerPos.copy(start);
  lock.step(lock.spec.low + lock.spec.travel - 1.12, start);
  level.lightFuse(fuse);
  for (let i = 0; i < 3.2 / dt && fuse.alive; i++) level.update(dt);
  assert(fuse.afloat && !fuse.alive && fuse.mesh.position.distanceTo(start) > 4);
  assert(level.explosions.some(e => e.center.distanceTo(fuse.mesh.position) < .001), 'Blast left the moving TNT');
  for (let i = 0; i < .5 / dt; i++) level.update(dt);
  assert(lock.crates.filter(c => c.homeY > lock.lowY + 1).every(c => !c.alive), 'The powder train broke up');
  assert.equal(lock.crates.filter(c => c.alive).length, 2, 'The fuse cleared the upstream swim');

  // Reach the jet and all its boxes from each landing. Three seconds
  // late on the first bar, the blast can still trip the switch in motion.
  // After one flood the TNT is too far away. Bounce back across the
  // channel and hit the switch by hand. Two floods bring it back in range.
  const period = lock.spec.low + lock.spec.high + 2 * lock.spec.travel;
  for (const [layout, wait] of [3, period, 2 * period].entries()) {
    restart(9);
    const path = route(10, 10, true, .52);
    if (layout === 1) {
      path.line.splice(1, 6, [960,-6.3], [963,-8.25], [966.8,-9.7], [971.4,-9.3],
        [973.4,-9.4], [975.2,-1.7], [978,-.8]);
      path.jumps[0] = [968.9,7];
      path.mute = path.pause = [];
      path.spin.splice(2, 0, [973,976]);
    } else if (layout === 2) {
      path.line.splice(1, 5, [960,-5.65], [963,-5.55], [966,-4.25], [969,-3.4], [973,-3.4]);
    }
    const pilot = driver(p, level, path, checkpoints[8]);
    let lit = false, drifting = false;
    function* powder() {
      for (let i = 0; i < Math.round(wait / dt); i++) yield {};
      for (let i = 0; i < 1000 && !level.checkpoints[9].active; i++) {
        const burning = lock.crates.find(c => c.alive && c.tnt && c.fuse > 0);
        if (burning) {
          lit = true;
          drifting ||= Math.hypot(burning.lastDelta.x, burning.lastDelta.z) > .001;
        }
        yield pilot.next(pilot.record(), (w, {s}) => {
          if (layout === 1 && lit && s < 974.3) { w.x = 1; w.y = .23; }
        });
      }
    }
    play(level, powder());
    assert(lit && (layout !== 0 || drifting) && level.checkpoints[9].active && p.cratesBroken === 13,
      'Missed the powder cache in layout ' + layout);
  }

  // Probe the same two distances from each lip at the crest. A swimmer
  // who starts fighting outside the funnel must be able to gain ground.
  for (const [n, id] of [[0,1], [3,4], [5,6], [6,7], [9,5], [11,2], [12,9], [13,3], [16,8]]) for (const escape of [false, true]) {
    restart(n);
    const tide = pool(id), { outlet, normal } = tide.flow;
    const edge = new Vector3(outlet.x, tide.lowY + tide.spec.rise, outlet.y);
    tide.step(tide.spec.low + tide.spec.travel - tide.elapsed + .15, edge);
    const distance = escape ? 6 : 2.85;
    p.pos.copy(edge).addScaledVector(normal, -distance);
    p.pos.y -= 1.54;
    p.grounded = false;
    p.state = 'air';
    p.vVel = -2;
    p.speed = 0;
    level.playerPos.copy(p.pos);
    let wet = false;
    function* strokes() {
      for (let f = 0; f < 175; f++) {
        const lane = level.laneDirAt(p.pos.x, p.pos.y, p.pos.z);
        wet ||= p.swimming;
        yield escape ? { x: normal.x * lane.z - normal.z * lane.x, y: -normal.x * lane.x - normal.z * lane.z } : {};
      }
    }
    play(level, strokes(), !escape);
    const back = edge.sub(p.pos).dot(normal);
    assert(wet && (escape ? back > distance : p.state === 'dead' && back < 0), 'Bad outlet in pool ' + id);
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
        if (!swim) camera.sample(p.pos, t.s, dt, p);
        if (p.swimming) wet++;
        if (t.s > 1487.1) return;
        yield pilot.next(t, (w, {s, u}) => {
          const time = pool(3).elapsed;
          if (s < 1434.7 || swim && time > 8.9) return;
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
  const driftwood = pool(3).crates.filter(c => !c.nitro && c.homeY > pool(3).lowY + 1);
  assert.equal(pool(3).crates.filter(c => !c.nitro && c.alive).length, 2, 'Eddy boxes left the water');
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
  assert.equal(p.cratesBroken, 16);
  p.respawn(level);
  assert(clear(), 'Checkpoint restored the floating charges');

  // Enter the crossing as the near charge is moving. An earlier start
  // allows time to flank it and reach the switch or take the far bank.
  const approach = [[1155, 0], [1164, -4.25], [1172, -6.5], [1178, -6.5]];
  const channels = {
    near: [...approach, [1188, 1.5], [1195, 1.5]],
    left: [...approach, [1187, -11.8], [1192, -11.8], [1197, -8.1], [1200, -9.95], [1206, -10.6], [1212, -10],
      [1219, -8], [1225, -6.6], [1230, -4.3], [1235, 0]],
    right: [[1155, 0], [1164, 4.5], [1172, 6.8], [1177, 9.45], [1184, 11.2], [1191, 11.55],
      [1197, 9.5], [1203, 9.65], [1209, 9], [1214, 9.5], [1219, 8.65], [1225.45, 8.5],
      [1230, 3.25], [1232.5, 0], [1235, 0]],
  };
  for (const [lane, line] of Object.entries(channels)) {
    restart(11);
    const moves = lane === 'left' ? { jumps: [1197.05, 1199.2], spin: [[1198.6, 1201]] } :
      { jumps: lane === 'right' ? [1164] : [] };
    // The switchback into the pool starts the clock just beyond
    // the checkpoint. Wait on the dry snout with the flood in view.
    const pause = [[1160, lane === 'near' ? 168 : 105]];
    const pilot = driver(p, level, { line, ...moves, pause }, checkpoints[10]);
    let swimming = false;
    function* channel() {
      for (let i = 0; i < 1250 && !level.checkpoints[11].active; i++) {
        swimming = p.swimming;
        yield pilot.next(pilot.record());
      }
    }
    play(level, channel(), lane === 'near');
    const hit = pool(2).crates.find(c => c.nitro && !c.alive);
    if (lane === 'near') assert(p.state === 'dead' && swimming && hit?.afloat, 'The floating Nitro missed the swimmer');
    if (lane === 'left') assert(level.checkpoints[11].active && clear(), 'Swim to the switch blocked');
    if (lane === 'right') assert(level.checkpoints[11].active && !hit, 'Outside swim lane blocked');
  }
  console.log('PASS opening brake and skate routes, wood in all eleven pools, nine spillways, three layouts per pool, swimming, washout, drifting TNT, Nitro hit and escape, switch, collision and checkpoint state');
}
