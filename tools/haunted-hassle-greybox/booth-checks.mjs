// Exercise the unlit room with the real collision meshes and ordinary inputs.
// Every case starts from a fresh placement on the approach, with no switches set.
import assert from 'node:assert/strict';
import { normalizeGameInput } from '../blockworks-runner.mjs';

export function checkBooth({ THREE, p, room, bonus, scene }, step) {
  const decks = new Map();
  const ray = new THREE.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  ray.far = .1;
  scene.updateMatrixWorld(true);
  for (const [i, c] of room.components.entries()) {
    if (c.t !== 'platform') continue;
    const [x, y, z] = c.p, [w, h, d] = c.s;
    const top = y + h / 2, left = x - w / 2, right = x + w / 2;
    decks.set(c.nm, { left, right, top });
    // Check each deck by itself, including the supports below the TNT and the
    // beams tucked under the awnings. A higher floor mustn't mask a missing one.
    const mesh = bonus.groundMeshes.find(m => m.userData.editorIdx === i);
    assert(mesh, c.nm + ' has no collision mesh');
    for (const dx of [-.46, 0, .46]) for (const dz of [-.46, 0, .46]) {
      ray.ray.origin.set(x + dx * w, top + .05, z + dz * d);
      const hit = ray.intersectObject(mesh, false)[0];
      assert(hit && Math.abs(hit.point.y - top) < .001, c.nm + ' has a hole');
    }
    const side = bonus.walls.find(b => Math.abs(b.min.x - left) < .001 &&
      Math.abs(b.max.x - right) < .001 && Math.abs(b.min.y - (top - h)) < .001 &&
      Math.abs(b.min.z - (z - d / 2)) < .001 && Math.abs(b.max.z - (z + d / 2)) < .001);
    assert(side && side.max.y > side.min.y, c.nm + ' has no solid side');
    // A late jump off the last car can still be rising as the feet cross
    // the gallery edge. Check the strip above the ordinary platform side.
    if (c.nm === 'Big prize · upper gallery') {
      for (const edge of [left, right]) {
        assert(bonus.walls.some(b => b.min.x <= edge && b.max.x >= edge && b.min.z <= z && b.max.z >= z &&
          b.min.y <= side.max.y + .001 && b.max.y >= top - .002 && b.max.y < top),
          'Open gallery rim at ' + edge);
      }
    }
    if (c.crawlUnder) assert(bonus.crawlRoofs.includes(side), c.nm + ' lost its crawl clearance');
  }

  let previous;
  function tick(sample) {
    previous = normalizeGameInput(sample, previous);
    step(previous, bonus);
    previous.consumeEdges();
    assert(!p.totalDeaths && p.state !== 'dead', 'Fell off the approach');
  }
  function start(x, top, dir) {
    const position = new THREE.Vector3(x, top + .12, 0);
    const heading = new THREE.Vector3(dir, 0, 0);
    p.respawn(bonus, true, false, { position, heading });
    bonus.update(0);
    scene.updateMatrixWorld(true);
    previous = {};
    for (let i = 0; i < 6; i++) tick({});
    assert(p.grounded && Math.abs(p.pos.y - top) < .01, 'Unsupported start');
  }

  // A gap under a riser can admit the small movement hull even though the
  // rider's head and shoulders appear to run through the step.
  function blocked(edge, top, dir, modes) {
    for (const mode of modes) {
      start(edge - dir * 3, top, dir);
      let attempted = false;
      for (let i = 0; i < (mode === 'crawl' ? 190 : 100); i++) {
        tick({ moveX: dir, grabHeld: mode === 'crawl' || (mode === 'slide' && i >= 26 && i < 40),
          jumpHeld: mode === 'board', spinHeld: mode === 'spin' && i % 30 < 5 });
        attempted ||= { walk: true, slide: p.sliding, crawl: p.crawling, board: p.freeSkate, spin: p.spinning }[mode];
        assert((edge - p.pos.x) * dir > 0, mode + ' went through the face at ' + edge);
      }
      assert(attempted && Math.abs(p.pos.x - edge) < 1.5, mode + ' did not test the face at ' + edge);
    }
  }
  for (const name of ['Ticket booth · well', 'Rubber step']) {
    const deck = decks.get(name);
    blocked(deck.right, deck.top, 1, ['walk', 'slide', 'crawl', 'spin', 'board']);
  }

  const gallery = decks.get('Big prize · upper gallery'), track = decks.get('Under the gallery');
  const mat = decks.get('High striker · mat'), roof = decks.get('Lost property · striped awning');
  const entrances = [[decks.get('Ticket booth · striped awning').right, decks.get('Ticket booth · well').top, -1],
    [gallery.left, track.top, 1], [gallery.right, roof.top, -1], [roof.right, decks.get('Last train home').top, -1]];
  for (const [edge, top, dir] of entrances) blocked(edge, top, dir, ['walk', 'spin', 'board']);

  // Crouch launches much higher than a running jump. Try the spin from
  // below and a delayed approach to catch the back edge of the gallery.
  const bell = room.components.find(c => c.nm === 'High bell');
  const launches = [[bell.p[0], mat.top, 0, 0], [gallery.left - 1, track.top, 1, 0],
    [gallery.right + 1, roof.top, -1, 0], [gallery.right + 1, roof.top, -1, 34]];
  for (const [x, top, dir, delay] of launches) {
    start(x, top, dir || 1);
    let peak = top;
    for (let i = 0; i < 120; i++) {
      tick({ grabHeld: i <= 26, jumpHeld: i < 26 || i === 60,
        moveX: i >= 26 + delay ? dir : 0, spinHeld: i >= 62 && i < 72 });
      peak = Math.max(peak, p.pos.y);
      assert(p.state !== 'hang' && p.pos.y < gallery.top && !p.cratesBroken && !bonus.crates.some(b => b.bangUsed),
        'Reached a prize or switch without its support');
    }
    assert(peak > top + 6, 'Did not attempt a crouch double jump');
  }
  console.log(decks.size, 'solid platforms, two risers, four low entrances and', launches.length, 'blocked shortcuts');
}
