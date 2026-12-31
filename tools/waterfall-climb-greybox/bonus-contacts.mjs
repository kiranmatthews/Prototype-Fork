import assert from 'node:assert/strict';

// Each fixture starts just before an impact. Use the same switched geometry
// as the playthrough, but remove the wood so we hit the decks themselves.
export function checkSpillwayContacts({ p, l, source, THREE, tick, dt }) {
  const parts = source.components;
  const decks = parts.filter(c => c.t === 'mesh' && c.outline && !c.solidSides);
  const pads = parts.filter(c => c.t === 'mover');
  const ferry = pads.find(c => !c.bounce);
  const left = c => c.p[0] - c.s[0] / 2, right = c => c.p[0] + c.s[0] / 2;
  const banks = parts.filter(c => c.t === 'platform');
  const heading = new THREE.Vector3(1, 0, 0);
  function flight(x, y, vy, speed = 0, board = false, time = 0) {
    p.respawn(l, true, false, { position: new THREE.Vector3(x, y, 0), heading });
    p.camDir.set(0, 0, -1);
    l.time = time;
    l.update(0);
    for (const c of l.crates) if (c.bang) l.triggerBang(c);
    for (const c of l.crates) if (!c.metal && !c.bang && !c.metalBounce) l.breakCrate(c);
    l.update(dt);
    p.state = 'air';
    p.grounded = false;
    p.freeSkate = p.airFromSkate = board;
    p.walkVelocity.set(board ? 0 : speed, 0, 0);
    p.axisF.copy(heading);
    p.speed = speed;
    p.vVel = vy;
  }
  function drop(x, y, name, board) {
    flight(x, y + .85, -32, 0, board);
    for (let i = 0; i < 6; i++) {
      tick({});
      assert.ok(p.pos.y >= y - .01, 'Fell through ' + name + ' at ' + x);
    }
    assert.ok(p.grounded && Math.abs(p.pos.y - y) < .01, 'No support on ' + name + ' at ' + x);
  }

  assert.ok(decks.length, 'No upper crossing');
  for (const c of [...banks, ...decks]) {
    const y = c.p[1] + c.s[1] / 2;
    for (const board of [false, true]) {
      for (const offset of [-.4, 0, .4]) drop(c.p[0] + offset * c.s[0], y, c.nm, board);
    }
    if (!c.outline) continue;
    const bottom = y - c.s[1];
    flight(c.p[0], bottom - 3, 18);
    for (let i = 0; i < 14; i++) {
      tick({});
      assert.ok(p.pos.y + 2 * p.hitboxHalf.y <= bottom + .01, 'Passed up through ' + c.nm);
    }
    assert.ok(p.vVel < 0, 'Did not stop under ' + c.nm);

    // A charged double jump below the solid landing must clear the visible
    // head as well as the smaller physics hull. Start on the higher bank
    // where the balcony overhangs it, or ride the leaf under the short decks.
    const bank = banks.find(b => left(b) < right(c) && right(b) > left(c));
    const x = bank ? (Math.max(left(c), left(bank)) + Math.min(right(c), right(bank))) / 2 : c.p[0];
    const floor = bank ? bank.p[1] + bank.s[1] / 2 : ferry.p[1];
    const middle = (Math.PI * (x > ferry.p[0] ? 3 : 2) - ferry.phase) / ferry.speed;
    flight(x, floor + .03, -3, 0, false, middle - 1.1);
    let apex = floor;
    for (let i = 0; i < 86; i++) {
      tick({ moveX: bank ? 0 : Math.max(-1, Math.min(1, (x - p.pos.x) * 1.6)),
        jumpHeld: (i >= 6 && i < 31) || (i >= 49 && i < 56) });
      apex = Math.max(apex, p.pos.y);
      assert.ok(p.pos.x > left(c) && p.pos.x < right(c), 'Drifted clear of ' + c.nm);
      assert.ok(p.interactionBoundsDiagnostics.max[1] < bottom, 'Head in ' + c.nm);
    }
    assert.ok(apex > floor + 4, 'Missed the double jump under ' + c.nm);

    // Test each exposed lip. The steel pier closes the two inside edges.
    for (const dir of [-1, 1]) {
      const lip = c.p[0] - dir * c.s[0] / 2;
      if (l.crates.some(k => k.metal && k.box.min.x <= lip + .01 && k.box.max.x >= lip - .01)) continue;
      flight(lip - dir * .98, y - 1.1, 2, dir * 9);
      for (let i = 0; i < 12 && p.state === 'air'; i++) {
        tick({ moveX: dir });
        assert.ok((p.pos.x - lip) * dir <= 0, 'Crossed the side of ' + c.nm);
      }
      assert.equal(p.state, 'hang', 'Missed the lip of ' + c.nm + ' at ' + lip);
      for (let i = 0; i < 75 && !p.grounded; i++) tick({ moveX: dir, jumpHeld: i >= 4 && i < 10 });
      assert.ok(p.grounded && Math.abs(p.pos.y - y) < .01, 'Could not climb onto ' + c.nm);
    }
  }
  for (const pad of pads) {
    flight(pad.p[0], pad.p[1] + .85, -32);
    const launch = p.trampolineLaunchId;
    for (let i = 0; i < 5; i++) {
      tick({});
      assert.ok(p.pos.y >= pad.p[1] - .01, 'Fell through ' + pad.nm);
    }
    assert.equal(Boolean(pad.bounce), p.trampolineLaunchId !== launch, 'Wrong response on ' + pad.nm);
    if (!pad.bounce) assert.equal(p.groundHit?.name, pad.nm);
  }

  const bridge = l.spinBridges[0], hinge = bridge.pivot.position;
  const bank = banks.find(c => Math.abs(right(c) - hinge.x) < .5);
  const top = bank.p[1] + bank.s[1] / 2;
  assert.ok(hinge.y > top + .01, 'Bridge and bank share a top face');
  flight(hinge.x - 1.1, top + .05, -5);
  for (let i = 0; i < 24; i++) tick({ moveX: 1 });
  assert.ok(p.pos.x < hinge.x && !bridge.activated, 'Walked through the upright lock');
  for (let i = 0; i < 120 && p.pos.x < hinge.x + bridge.span * .8; i++) {
    tick({ moveX: 1, spinHeld: i < 6 });
    assert.ok(p.grounded && p.pos.y >= top - .01, 'Lost the bank or bridge during opening');
  }
  assert.ok(bridge.deployed && p.groundHit?.mesh === bridge.mesh, 'Did not cross the open bridge');
}
