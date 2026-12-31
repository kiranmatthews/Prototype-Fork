// Mined ground, both kinds of it, on small fixtures with the real Level and Player: pressure fields (one trap, as the Nightmare Grove
// greybox uses them), native Nitro hidden in the ground, and explosives buried one by one (src/buriedCharges.ts).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const floor = { t: 'platform', p: [0, -.5, -20], s: [40, 1, 90] }, gate = { t: 'gate', p: [0, 0, -60] };
const fixture = (minefields, more = []) => ({ v: 1, crateLayoutRevision: 1, name: 'Mined ground fixture', spawn: [0, .1, 8], killY: -12, startWarpPad: false, components: [floor, gate, ...more], minefields });

await withBlockworksRuntime(async r => {
  const { THREE } = r, load = file => r.server.ssrLoadModule(file);
  const { Level, normalizeCustomLevelData, setEditorBuild } = await load('/src/level.ts'), { Player } = await load('/src/player.ts');
  const { Minefields, minefieldSafe } = await load('/src/minefields.ts'), { onBlownBed } = await load('/src/buriedCharges.ts'), { puffs } = await load('/src/puffs.ts'), { CRATE_SIZE } = await load('/src/crateDimensions.ts');
  const v = (x, z, y = 0) => new THREE.Vector3(x, y, z), levels = [];
  const build = data => { assert.ok(normalizeCustomLevelData(structuredClone(data)), 'fixture must be a valid level'); const l = new Level(new THREE.Scene(), { id: 'mined-ground', name: data.name, data }); levels.push(l); l.update(0); l.scene.updateMatrixWorld(true); return l; };
  const idle = { moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false, spinHeld: false, spinPressed: false, grindHeld: false, grindPressed: false, grabHeld: false, grabPressed: false, transferHeld: false, transferPressed: false, restartPressed: false, consumeEdges() {} };
  /** Somebody at `x`, `z`; `drive(i, player)` gives the stick and jump of each step. */
  const play = (l, x, z, steps, drive, keep = false) => {
    const p = l.fixturePlayer ??= new Player(l.scene); p.endlessDeaths = true;
    if (!keep) { p.respawn(l, true, false, { position: v(x, z, .1), heading: v(0, -1) }); for (let i = 0; i < 12; i++) { p.beginFixedStep(); p.step(1 / 60, { ...idle }, l); l.update(1 / 60); } }
    let held = false;
    for (let i = 0; i < steps && p.state !== 'dead'; i++) {
      const wish = drive(i, p) ?? {}, jump = !!wish.jump; p.beginFixedStep();
      p.step(1 / 60, { ...idle, moveX: wish.x ?? 0, moveY: wish.y ?? 0, grindHeld: !!wish.grind, jumpHeld: jump, jumpPressed: jump && !held, jumpReleased: !jump && held }, l); l.update(1 / 60); held = jump;
    }
    return p;
  };
  try {
    // ---- the grey box still has the old kind of field: one trap, set off as a whole
    const greybox = JSON.parse(await readFile(new URL('../src/levels/nightmare-grove-greybox.json', import.meta.url), 'utf8')), old = (greybox.data ?? greybox).minefields;
    assert.equal(old.length, 10); assert.ok(old.every(f => !f.charges)); assert.ok(new Minefields(old).mineCount > 3000);
    const burst = puffs.burst, emitted = []; puffs.burst = (name, x, y, z, options) => emitted.push({ name, x, y, z, options });
    try {
      for (const f of old) {
        const runtime = new Minefields(old);
        for (const [x, z] of [...(f.spots ?? []), ...(f.rectangles ?? [])]) assert.equal(runtime.contact(v(x, z, f.p[1]), v(x, z, f.p[1]), true, null), false, `safe footing of field ${f.id}`);
        let unsafe; for (let x = f.p[0] - f.s[0] / 2 + .5; x < f.p[0] + f.s[0] / 2 && !unsafe; x += .5) if (!minefieldSafe(f, x, f.p[2])) unsafe = v(x, f.p[2], f.p[1]);
        emitted.length = 0; assert.equal(runtime.contact(unsafe, unsafe, true, null), true);
        assert.deepEqual(runtime.fields.filter(q => q.detonated).map(q => q.data.id), [f.id]);
        // (the shared pool of puffs is small: the blast he stands on comes first and fullest)
        assert.equal(emitted[0].x, unsafe.x); assert.ok(emitted[0].options.count > emitted[1].options.count); assert.ok(emitted.length <= 25);
        runtime.reset(); assert.ok(runtime.fields.every(q => !q.detonated));
      }
    } finally { puffs.burst = burst; }
    assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [-1, 4] }])), null);
    assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], fuse: 1 }])), null, 'one trap has no fuse');

    // ---- native Nitro hidden in the ground keeps its own rules
    {
      const make = (editor = false) => { setEditorBuild(editor); const l = build({ v: 1, name: 'Buried mine fixture', spawn: [0, .1, 3], killY: -12, components: [{ t: 'platform', p: [0, -.5, 0], s: [20, 1, 20] },
        { t: 'crate', kind: 'nitro', invisible: true, p: [0, -.88, 0] }, { t: 'crate', kind: 'nitro', invisible: true, p: [1.23, -.88, 0] }, { t: 'crate', kind: 'nitro', p: [-5, 0, 0] }, { t: 'checkpoint', p: [6, 0, 0] }, { t: 'gate', p: [0, 0, -8] }] }); return l; };
      const l = make(), [mine, neighbour, ordinary] = l.crates;
      assert.equal(mine.concealed, true); assert.equal(mine.mesh.visible, false); assert.ok(Math.abs(mine.box.max.y - .08) < 1e-6, 'its lid lies at ground level'); assert.ok(Math.abs(mine.box.min.y - (.08 - CRATE_SIZE)) < 1e-6);
      assert.equal(mine.explosiveBundle, undefined); assert.equal(mine.art, undefined, 'what nobody sees is not drawn'); assert.equal(ordinary.mesh.visible, true); assert.equal(ordinary.art?.kind, 'nitro');
      for (let i = 0; i < 60; i++) l.update(1 / 60);
      assert.equal(mine.mesh.visible, false); assert.ok(Math.abs(mine.mesh.position.y - (.08 - CRATE_SIZE / 2)) < 1e-6, 'it does not bob out of the ground');
      l.detonate(mine); assert.ok(l.explosions[0].center.y >= 0, 'the burst comes out above the ground'); for (let i = 0; i < 20; i++) l.update(1 / 60); assert.equal(neighbour.alive, false, 'its neighbour goes with it');
      l.activateCheckpoint(l.checkpoints[0], 2); l.reset(false); assert.equal(mine.alive, false); l.reset(true); assert.equal(mine.alive, true); assert.equal(mine.mesh.visible, false);
      assert.equal(play(l, 0, 0, 8, () => ({})).state, 'dead', 'standing on it is the end');
      const editor = make(true); assert.equal(editor.crates[0].mesh.visible, true, 'the editor shows it'); assert.ok(normalizeCustomLevelData(editor.captureData())); setEditorBuild(false);
    }

    // ---- explosives buried one by one
    const one = (charges, rules = {}, more = []) => build(fixture([{ id: 7, p: [0, 0, -10], s: [30, 60], charges, ...rules }], more)), on = l => l.minefields.buried;
    {
      const l = one([{ p: [0, 0, 0] }]), b = on(l);
      let p = play(l, 0, 4, 140, () => ({ y: 1 })); assert.notEqual(p.state, 'dead', 'who runs on over it is gone when it goes'); assert.equal(b.list[0].state, 'spent');
      p = play(l, 0, 3, 200, (_i, q) => ({ y: q.pos.z > .2 ? 1 : 0 })); assert.equal(p.state, 'dead', 'who stops on it is not');
      p.respawn(l, false); assert.equal(b.list[0].state, 'set', 'back to life, back in the ground'); assert.equal(b.list[0].found, true, 'and marked as the one he found'); assert.equal(b.falls.get(7), 1);
      l.reset(true); assert.equal(b.list[0].found, false); assert.equal(b.falls.size, 0);
    }
    {
      const l = one([{ p: [0, 0, 0], kind: 'nitro', show: .5 }, { p: [6, 0, 0] }, { p: [6, 0, -1.9] }, { p: [6, 0, -3.8] }, { p: [6, 0, -9] }], { ripple: .1, blast: 1.7 }), b = on(l);
      assert.equal(play(l, 0, 4, 60, () => ({ y: 1 })).state, 'dead', 'Nitro kills at the touch, at any speed'); l.reset(true);
      assert.notEqual(play(l, 1.3, 4, 60, () => ({ y: 1 })).state, 'dead', 'and not past its side'); l.reset(true);
      b.light(b.list[1], .1); for (let i = 0; i < 90; i++) l.update(1 / 60);
      assert.deepEqual(b.list.slice(1).map(c => c.state), ['spent', 'spent', 'spent', 'set'], 'a blast takes along what it reaches, and no more');
    }
    // Beds: two wrong rows and then a right one, side by side with right ones.
    const bed = (x, z, more) => ({ p: [x, 0, z], plate: [3.3, 3.8], ...more }), beds = { fuse: 1.8, stride: 5.5, land: .12, blast: 1.5, shove: 0 };
    {
      const l = one([bed(0, -2, { patch: 1 }), bed(0, -6, { patch: 1 }), bed(3.5, -2, { patch: 1 }), bed(3.5, -6, { patch: 1 }), bed(-3.5, -2, { kind: 'dud' }), bed(-3.5, -6, { kind: 'dud' }), bed(0, -14, { patch: 2 })], beds), b = on(l), lit = () => b.list.map(c => c.state === 'lit');
      let p = play(l, 0, 2, 45, () => ({ y: 1 })); assert.deepEqual(lit(), [true, true, true, true, false, false, false], 'a click lights all the wrong ground that hangs together, and nothing else');
      p = play(l, 0, 2, 160, () => ({ y: 1 })); assert.equal(p.state, 'dead', 'he may not simply run on over it');
      let turned = -1; p = play(l, 0, 2, 200, (i, q) => { if (turned < 0 && b.list[0].state === 'lit') turned = i; return turned < 0 || i < turned + 24 ? { y: 1 } : q.pos.z < 1.5 ? { y: -1 } : {}; });
      assert.notEqual(p.state, 'dead', 'who turns back within four tenths of a second lives'); assert.equal(b.list[0].state, 'spent');
      p = play(l, 1.75, 2, 160, () => ({ y: 1 })); assert.equal(p.state, 'dead', 'there is no seam to run along between two wrong beds');
      p = play(l, 0, 3.6, 120, (i, q) => ({ y: 1, jump: i > 20 && i < 24 })); assert.equal(p.state, 'dead', 'it does not stand a jump');
      l.reset(true); for (const [feet, standing, hit] of [[0, true, true], [.6, true, false], [.6, false, true], [-3, false, false], [2.4, false, false]]) assert.equal(onBlownBed({ center: v(0, -2, .2), bed: [2, 2] }, v(0, -2, feet), standing), hit, `feet ${feet} m over a bed, ${standing ? 'standing' : 'in the air'}`);
      p = play(l, -3.5, 2, 90, () => ({ y: 1 })); assert.notEqual(p.state, 'dead'); assert.deepEqual(b.list.filter(c => c.dud).map(c => c.state), ['spent', 'spent'], 'right beds light up under his feet'); assert.ok(b.list.filter(c => !c.dud).every(c => c.state === 'set'));
    }
    // A cord under the ground carries the fire of a box to another place; and what has blown stays blown behind a checkpoint.
    {
      const l = one([{ p: [0, 0, 0], deep: true, patch: 1 }, { p: [0, 0, -20], deep: true, patch: 1 }, { p: [2, 0, -20] }, { p: [8, 0, -20] }], {}, [{ t: 'crate', kind: 'tnt', p: [0, 0, 0] }, { t: 'checkpoint', p: [10, 0, 4] }]), b = on(l);
      assert.notEqual(play(l, 0, -20, 30, () => ({})).state, 'dead', 'nobody sets off what lies too deep'); l.reset(true);
      l.detonate(l.crates.find(c => c.tnt), true); for (let i = 0; i < 90; i++) l.update(1 / 60); assert.deepEqual(b.list.map(c => c.state), ['spent', 'spent', 'spent', 'set']); assert.equal(b.gone(7), false);
      l.activateCheckpoint(l.checkpoints[0], 0); b.light(b.list[3], .05); for (let i = 0; i < 20; i++) l.update(1 / 60); assert.equal(b.gone(7), true);
      l.reset(false); assert.deepEqual(b.list.map(c => c.state), ['spent', 'spent', 'spent', 'set']); l.reset(true); assert.ok(b.list.every(c => c.state === 'set'));
    }
    // Old user levels may still carry the soft flag. Opening and saving one
    // must preserve its charges without changing the normal mount or ride.
    {
      const source = fixture([{ id: 7, p: [0, 0, -24], s: [30, 24], charges: [bed(5, -24)], soft: true }]);
      const saved = normalizeCustomLevelData(JSON.parse(JSON.stringify(build(source).captureData())));
      assert.deepEqual(saved?.minefields, source.minefields);
      const l = build(saved);
      const push = () => ({ y: 1, jump: true });
      const rider = play(l, 0, -15, 60, push);
      assert.ok(rider.freeSkate && rider.pos.z < -15, 'a standing push inside the field mounts');
      let mountedOutside = false;
      const through = play(l, 0, 6, 180, (_, q) => {
        if (mountedOutside) assert.ok(q.freeSkate, 'crossing a field never forces a dismount');
        mountedOutside ||= q.freeSkate && q.pos.z > -12;
        return push();
      });
      assert.ok(mountedOutside && through.freeSkate && through.pos.z < -15, 'rode into the field');
      assert.equal(on(l).list[0].state, 'set');
      play(l, 5, -15, 120, push);
      assert.notEqual(on(l).list[0].state, 'set', 'the wheels still trigger pressure plates');
    }
    // Rotten wood: it breaks under him and nothing goes off. Broken it stays, for it is what he found, until the course begins anew.
    {
      const l = one([{ p: [0, 0, -2], kind: 'rotten', plate: [2, 2], cover: 'hatch' }]), b = on(l); let blasts = 0;
      const p = play(l, 0, 2, 60, () => { blasts = Math.max(blasts, l.explosions.length); return { y: 1 }; }); assert.notEqual(p.state, 'dead'); assert.equal(b.list[0].state, 'spent'); assert.equal(blasts, 0, 'nothing explodes');
      p.respawn(l, false); assert.equal(b.list[0].state, 'set'); assert.equal(b.list[0].found, true, 'it stays split'); l.reset(true); assert.equal(b.list[0].found, false);
      for (const more of [{ patch: 1 }, { wake: 8 }]) assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], charges: [{ p: [0, 0, 0], kind: 'rotten', plate: [2, 2], ...more }] }])), null, 'it hangs on no wire');
    }
    // Under a burning lamp no green is to be seen. The lamp goes out as he passes it, and burns again on the next try.
    {
      const { BuriedCharges } = await load('/src/buriedCharges.ts'), l = one([bed(6, -8, { kind: 'nitro', cover: 'hatch', veil: 1 }), bed(-6, -8, { kind: 'nitro' })], { lamps: [[0, 4, -3]] }), b = on(l), [veiled, open] = b.list;
      const p = play(l, 0, 2, 20, () => ({})); assert.ok(BuriedCharges.seen(veiled) < .12, 'its light drowns the green'); assert.equal(BuriedCharges.seen(open), 1); assert.equal(b.lamps[0].out < 0, true);
      play(l, 0, 0, 120, (_i, q) => ({ y: q.pos.z > -4.4 ? 1 : 0 }), true); assert.ok(b.lamps[0].out > .5); assert.equal(BuriedCharges.seen(veiled), 1, 'out: now it shows'); assert.notEqual(p.state, 'dead');
      play(l, 0, 0, 160, (_i, q) => ({ y: q.pos.z < 8 ? -1 : 0 }), true); assert.ok(b.lamps[0].out < 0, 'ten metres before it, it burns: he has been taken back, or has walked back'); play(l, 0, 0, 160, (_i, q) => ({ y: q.pos.z > -4.4 ? 1 : 0 }), true); assert.ok(b.lamps[0].out > .1, 'and goes out again');
      p.respawn(l, false); assert.ok(b.lamps[0].out < 0 && BuriedCharges.seen(veiled) < .12, 'and it burns again');
      assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], charges: [bed(0, 0, { kind: 'nitro', cover: 'hatch', veil: 1 })] }])), null, 'no veil without a lamp');
      assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], charges: [bed(0, 0, { kind: 'nitro', cover: 'hatch', veil: 2 })], lamps: [[0, 4, 0]] }])), null, 'nor under a lamp that is not there');
    }
    // Nitro that lies about unseen under a bed goes off where his foot met it, not in the middle of that.
    {
      const l = one([{ p: [0, 0, -8], kind: 'nitro', plate: [12, 12], drawn: false }], { blast: 1.5 }); let seen = null; const p = play(l, 4.5, 0, 80, () => { seen ??= l.explosions[0]?.center.clone() ?? null; return { y: 1 }; });
      seen ??= l.explosions[0]?.center; assert.equal(p.state, 'dead'); assert.ok(seen && Math.abs(seen.x - 4.5) < .8 && seen.z < -1 && seen.z > -4, `it goes off under him (${seen?.toArray().map(n => +n.toFixed(1))})`);
    }
    // A pipe wired to its field: what lies beside it clicks as he takes hold, and nothing else. In time off it, and he lives; so far on along it, and it goes.
    {
      const pipe = (x, wired) => ({ t: 'rail', p: [x, 0, 0], pts: [[0, 2, 0, .9], [0, -34, 0, .9]], drive: 9, settle: 10, ...(wired ? { minefieldTrap: 7 } : {}) }), lie = [-2, -5, -8, -11, -14].flatMap(z => [{ p: [1.2, 0, z] }, { p: [-1.2, 0, z] }, { p: [7, 0, z] }]);
      const make = wired => one(lie, { fuse: 1.6, stride: 7, blast: 2, land: 1 }, [pipe(0, wired)]), ride = l => { let on = 0, held = 0; const p = play(l, 0, 5, 150, (_i, q) => { if (q.grindRail) { on++; held = Math.max(held, 2 - q.pos.z); } return { y: 1, grind: true }; }); return { p, on, held }; };
      const hot = make(true), { p, on: steps, held } = ride(hot); assert.ok(steps > 10, 'he is on the pipe'); assert.equal(p.state, 'dead', 'whoever stays on it goes up with it'); assert.ok(held > 5 && held < 12, `after its stride (${held.toFixed(1)} m)`);
      assert.deepEqual(on(hot).list.filter(c => Math.abs(c.pos.x) > 5).map(c => c.state), Array(5).fill('set'), 'what lies further off has nothing to do with it');
      const cold = make(false), other = ride(cold); assert.ok(other.on > 30); assert.notEqual(other.p.state, 'dead', 'a pipe with no wire bears him'); assert.ok(on(cold).list.every(c => c.state === 'set'));
      // A bed ordinarily spares a player standing above it. The wire carries
      // the blast even when the walker stops well short of the stride limit.
      for (const wired of [false, true]) {
        const l = one([bed(0, -1), bed(7, -1)], { ...beds, fuse: .55 }, [pipe(0, wired)]);
        let caught = false;
        const walker = play(l, 0, 8, 130, (_, q) => {
          if (q.tightropeWalking) {
            caught = true;
            assert.equal(on(l).list[0].state === 'set', !wired);
            return {};
          }
          return { y: 1, jump: q.pos.z < 5.4 && q.pos.z > 4.9 };
        });
        assert.ok(caught && !walker.grindRail);
        assert.equal(walker.state === 'dead', wired);
        assert.equal(on(l).list[1].state, 'set', 'the distant bed stays quiet');
      }
    }
    // What goes off by itself does so when he comes near, once.
    { const l = one([{ p: [3, 0, -14], wake: 12 }]), b = on(l); play(l, 0, 6, 30, () => ({})); assert.equal(b.list[0].state, 'set'); play(l, 0, -4, 90, () => ({})); assert.equal(b.list[0].state, 'spent'); }
    // The same steps give the same end.
    {
      const run = () => { const l = one([bed(0, -2, { patch: 1 }), bed(0, -6, { patch: 1 }), { p: [1, 0, -10], kind: 'nitro' }, { p: [2.4, 0, -11] }], beds), p = play(l, .3, 3, 100, i => ({ x: Math.sin(i / 9) * .4, y: .8 })); return JSON.stringify([p.pos.toArray(), p.state, on(l).list.map(c => [c.state, c.t])]); };
      assert.equal(run(), run());
    }
    // Set pieces and lamps have causes of their own. An explosion sets off what waits for one and breaks what is there to be broken;
    // what a boulder would send away again it leaves alone. And a flame of the Fire Lab goes out with its lamp's cue.
    {
      const block = (x, cue) => ({ t: 'mesh', p: [x, 0, -14], tex: 'solid', solid: false, cue, vertices: [-1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 1, 1, -1, 0, -1, 1, 0, -1, 1, 1, -1, -1, 1, -1],
        indices: [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0] });
      const zone = [0, 2, 0, 20, 6, 4], comes = { by: 'runner', zone, from: { move: [0, 6, 0] }, seconds: .1, ease: 'linear' }, lamp = cue => ({ t: 'torch', p: [12, 0, 6], rise: 1, fire: 'torch', cue });
      const l = one([{ p: [0, 0, -14] }], { blast: 5 }, [block(-2.4, { by: 'blast', burst: 6 }), block(0, { ...comes, burst: 6 }), block(2.4, { ...comes, to: { move: [0, 6, 0] } }), lamp({ by: 'runner', zone })]);
      const phases = () => l.setPieces.bodies.map(body => body.phase), [flame] = l.labFires.list; assert.deepEqual(phases(), ['ready', 'ready', 'ready']); assert.equal(flame.on, true);
      play(l, 0, 6, 80, (_i, q) => ({ y: q.pos.z > .5 ? 1 : 0 })); for (let i = 0; i < 90; i++) l.update(1 / 60); assert.deepEqual(phases(), ['ready', 'done', 'done']); assert.equal(flame.on, false, 'blown out'); assert.ok(flame.burn < .05, 'and it died down first');
      on(l).light(on(l).list[0], .05); for (let i = 0; i < 30; i++) l.update(1 / 60); assert.deepEqual(phases(), ['broken', 'broken', 'done']);
      l.reset(true); l.playerPos.set(0, 0, 20); for (let i = 0; i < 30; i++) l.update(1 / 60); assert.deepEqual(phases(), ['ready', 'ready', 'ready'], 'whole again on a new try'); assert.equal(flame.on, true, 'and lit again');
      assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], charges: [] }], [lamp({ by: 'blast', zone })])), null, 'a lamp does not wait for an explosion');
      // What is kept for later tries has not happened yet on the first one, though a skip leaves alone what an explosion really did.
      const m = one([{ p: [0, 0, -14] }], { blast: 5 }, [block(-2.4, { by: 'runner', zone, visit: 'first', burst: 6 }), block(0, { by: 'blast', visit: 'again', burst: 6 }), block(2.4, { by: 'blast', burst: 6 })]), kept = () => m.setPieces.bodies.map(body => body.phase);
      play(m, 0, 6, 60, (_i, q) => ({ y: q.pos.z > .5 ? 1 : 0 })); on(m).light(on(m).list[0], .05); for (let i = 0; i < 30; i++) m.update(1 / 60); assert.deepEqual(m.setPieces.happened(), [true, false, true]);
      m.setPieces.visited = true; m.setPieces.reset(() => false, [], true); assert.deepEqual(kept(), ['broken', 'ready', 'broken']);
    }
    // Data that makes no sense is refused.
    for (const bad of [{ p: [0, 0] }, { p: [0, 0, 0], kind: 'dud' }, { p: [0, 0, 0], kind: 'dud', plate: [3, 3], patch: 1 }, { p: [0, 0, 0], kind: 'dud', plate: [3, 3], wake: 9 }, { p: [0, 0, 0], sign: 'moon' }, { p: [0, 0, 0], plate: [.2, 1] }, { p: [0, 0, 0], show: 2 }, { p: [0, 0, 0], deep: true, plate: [2, 2] }, { p: [0, 0, 0], unknown: 1 }, { p: [0, 0, NaN] }])
      assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], charges: [bad] }])), null, JSON.stringify(bad));
    assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], charges: [], spots: [[0, 0, 1]] }])), null, 'the two kinds do not mix');
    assert.ok(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8], charges: [{ p: [0, 0, 0], show: .5 }] }], [{ t: 'decor', dkind: 'groveload', p: [0, 0, 0], minefieldTrap: 1 }])));
    assert.equal(normalizeCustomLevelData(fixture([{ id: 1, p: [0, 0, 0], s: [8, 8] }], [{ t: 'decor', dkind: 'groveload', p: [0, 0, 0], minefieldTrap: 2 }])), null, 'a piece can only go up with a field that is there');
    console.log('PASS pressure fields, hidden Nitro, and charges buried one by one: clicks, patches, seams, jumps, cords, checkpoints, board access, rotten wood, lamps, wired pipes, blasts and set pieces, replay and validation.');
  } finally { setEditorBuild(false); for (const l of levels) l.dispose(); }
}, { modulePath: '/src/levels/codex-lab.ts' });
