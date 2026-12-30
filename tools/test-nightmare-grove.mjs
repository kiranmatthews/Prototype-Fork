// Nightmare Grove, played: the clues tell the truth, who reads them gets across, who does not is blown up, and one wrong step is
// forgiven. Real Level and Player, stick and jump only. (The rule of the charges by itself: test-minefields.mjs.)
//   node tools/test-nightmare-grove.mjs            everything (some eight minutes: better by parts, a few side by side)
//   node tools/test-nightmare-grove.mjs 4 5        only these fields (11: the lost load, the dig and the way out; 12: what the lens sees of the clues; 13: the landing ground)
import assert from 'node:assert/strict';
import { normalizeGameInput, withBlockworksRuntime } from './blockworks-runner.mjs';

const wanted = process.argv.slice(2).map(Number).filter(Number.isFinite), asked = id => !wanted.length || wanted.includes(id);

await withBlockworksRuntime(async r => {
  const { p, l, THREE, sourceModule: m } = r, { FIELDS, CORD_CRATES, BELT_TNT } = await r.server.ssrLoadModule('/src/levels/nightmare-grove/fields.ts');
  const { normalizeCustomLevelData } = await r.server.ssrLoadModule('/src/level.ts'), { LOAD } = await r.server.ssrLoadModule('/src/nightmareGrove/air.ts'), { SHEETS } = await r.server.ssrLoadModule('/src/nightmareGrove/prints.ts');
  // (the road winds: here as in the level x is measured from its middle, and only these few lines know where that lies)
  const bend = m.bendAt, px = () => p.pos.x - bend(-p.pos.z), cx = c => c.pos.x - bend(-c.pos.z), across = c => c.p[0] - bend(-c.p[2]);
  const data = m.JUNGLE_MINEFIELD_LEVEL, buried = l.minefields.buried, near = (x, s) => Math.hypot(p.pos.x - x - bend(s), p.pos.z + s), dead = () => p.state === 'dead' || p.state === 'gameover';
  const idle = { moveX: 0, moveY: 0 }; let last = {};
  // (the runner's own step keeps a full trace; these runs are long and need none)
  const step = sample => { const input = normalizeGameInput(sample, last); last = { ...input }; p.beginFixedStep(); p.step(1 / 60, input, l); l.update(1 / 60); p.flushLevelCrateRewards(l); p.commitRenderStep(l); };
  const start = (x, s, y = m.floorAt(s)) => { p.endlessDeaths = true; p.respawn(l, true, false, { position: new THREE.Vector3(x + bend(s), y + .1, -s), heading: new THREE.Vector3(0, 0, -1) }); for (let i = 0; i < 12; i++) step(idle); };
  const toward = (x, s, pace = 1) => { const dx = x + bend(s) - p.pos.x, dz = -s - p.pos.z, n = Math.hypot(dx, dz) || 1; return { moveX: dx / n * pace, moveY: -dz / n * pace }; };
  /** Runs to a point (stops there if `stay`); false if he dies or does not get there. */
  const go = (x, s, { stay = false, max = 900 } = {}) => { for (let i = 0; i < max; i++) { if (dead()) return false; const d = near(x, s); if (d < (stay ? .25 : .45)) return true; step(toward(x, s, stay ? Math.min(1, Math.max(.3, d / 2.2)) : 1)); } return false; };
  /** Along the middle of the road, wherever it winds. */
  const along = (from, to, x = 0) => { for (let s = from; s < to; s += 3) if (!go(x, s)) return false; return go(x, to); };
  const hop = (x, s, hold = 3) => { for (let i = 0; i < hold; i++) step({ ...toward(x, s), jumpHeld: true }); for (let i = 0; i < 200; i++) { step(near(x, s) > .3 ? toward(x, s, Math.min(1, near(x, s) / .5)) : idle); if (i > 4 && p.grounded || dead()) break; } return !dead() && near(x, s) < 1; };
  const wrong = id => buried.list.filter(c => c.field === id && c.stepped && !c.dud);

  // ---- the level as data
  assert.ok(normalizeCustomLevelData(structuredClone(data))); assert.equal(FIELDS.length, 10); assert.equal(data.name, 'Nightmare Grove');
  assert.equal(data.components.filter(c => c.t === 'gate').length, 1); assert.equal(data.components.filter(c => c.t === 'crystal').length, 1); assert.equal(data.components.filter(c => c.t === 'bonusplatform').length, 1);
  // Its light is written along the course, every key at a place, and one after the other.
  for (const light of [[{}], [{ at: [0, 0, 'x'] }], [{ at: [0, 0, -9] }, { at: [0, 0, 5] }]]) assert.equal(normalizeCustomLevelData({ ...structuredClone(data), light }), null);
  // A copy of the course of that morning still opens, without its trees and its printed signs.
  { const old = normalizeCustomLevelData({ v: 1, name: 'Old', spawn: [0, 1, 0], killY: -20, components: [{ t: 'platform', p: [0, -1, 0], s: [40, 2, 40] }, { t: 'decor', dkind: 'grovebigone', p: [0, 0, -9], minefieldTrap: 3 }, { t: 'decor', dkind: 'grovetree', p: [0, 0, -9] }, { t: 'mesh', p: [0, 0, 0], vertices: [0, 0, 0, 1, 0, 0, 0, 0, 1], uvs: [0, 1, 0, 1, 0, 1], tex: 'grove-earth' }, { t: 'gate', p: [0, 0, -15] }],
    minefields: [{ id: 3, p: [0, 0, -9], s: [8, 8], charges: [{ p: [0, 0, -9], plate: [2, 2], sign: 'moon' }] }] }); assert.ok(old); assert.deepEqual(old.components.map(c => c.t).filter(t => t !== 'clock'), ['platform', 'mesh', 'gate']); assert.equal(old.components[1].uvs[1], 2); }
  // Made in code: no picture and no model file is asked for by any of its own scenery, and every flame is one of the Fire Lab's.
  assert.ok(data.components.every(c => c.t !== 'decor' || c.dkind.startsWith('grove') && !c.dkind.startsWith('groveclue') && c.dkind !== 'grovecamp')); assert.ok(data.components.filter(c => c.t === 'torch').every(c => c.fire));
  // Clues hang, ground is things. Every field has a sheet of paper of its own: upright, beside the lane and not over it, higher than
  // his head, within a few metres of its first log. And nothing else in the level is drawn on, least of all what he walks on.
  const papers = data.components.filter(c => c.dkind === 'grovesheet').map(c => ({ ...SHEETS[c.vr], x: across(c), s: -c.p[2], low: c.p[1] - SHEETS[c.vr].size[1] / 2 - m.floorAt(-c.p[2]), lean: c.amp ?? 0 }));
  for (const f of FIELDS) assert.ok(papers.some(q => q.field === f.id && q.s > f.from && q.s < f.from + 7.5), `${f.name}: its clue hangs by the first log`);
  for (const q of papers) assert.ok(q.x + q.size[0] / 2 < -5 && q.low > 2.9 && q.lean <= 20, `a clue hangs beside the lane, not on it (field ${q.field})`);
  const things = new Set(['grovecorduroy', 'grovejar', 'groveroller', 'grovelamppost', 'grovefrangipani', 'groveraft']);
  for (const f of FIELDS) for (const c of data.components) {
    const s = -c.p[2], up = c.p[1] - f.floor; if (s < f.from + .2 || s > f.to - .2 || Math.abs(across(c)) > 5.2 || up > 2.5) continue;
    if (c.t === 'decor') assert.ok(things.has(c.dkind), `${f.name}: ${c.dkind} lies in the field at ${across(c)}, ${(s - f.from).toFixed(1)}`);
    if (c.t === 'mesh' && c.solid === false && !c.cue) { const high = c.vertices.filter((_, i) => i % 3 === 1 && c.vertices[i] + up > 1); assert.ok(high.length > c.vertices.length / 3 * .55, `${f.name}: ${c.nm} lies on the ground`); }
  }
  for (const c of buried.list) assert.ok(!('sign' in c.data));
  // The dark: what lights the course is what burns on it. (How dark the picture is: test-nightmare-grove-browser.mjs.)
  assert.ok(data.atmosphere.ambientIntensity <= .35 && data.atmosphere.sunIntensity <= .1 && data.atmosphere.fogFar <= 70);
  // Early on he sees what buried means: a whole box, one half in, tips, a heap; and the same of Nitro.
  const early = data.minefields.flatMap(f => f.charges ?? []).filter(c => -c.p[2] < FIELDS[0].hall); for (const nitro of [false, true]) for (const [low, high] of [[.4, .8], [.1, .39], [0, .01]]) assert.ok(early.some(c => (c.kind === 'nitro') === nitro && !c.plate && (c.show ?? 0) >= low && (c.show ?? 0) <= high), `buried ${nitro ? 'Nitro' : 'TNT'} shown ${low}-${high}`);
  // The hall is of one width up to the top of the bank, and no two lifted views reach into one another.
  for (const f of FIELDS) for (let s = f.hall; s <= f.top; s += .5) assert.equal(m.halfAt(s).toFixed(3), m.halfAt(f.from + 1).toFixed(3), `${f.name}: the floor widens at ${s}`);
  for (let i = 1; i < m.VIEWS.length; i++) assert.ok(m.VIEWS[i].from - 10 >= m.VIEWS[i - 1].to + 10, `views ${i} and ${i + 1} overlap`);
  // They are skipped through in the order of the course.
  for (let i = 1; i < l.checkpoints.length; i++) assert.ok(l.checkpoints[i].spawnPos.z < l.checkpoints[i - 1].spawnPos.z, `checkpoint ${i + 1} comes after the one before it`);
  // From the first step to the last there is something in the ground that has not gone off. (Not before the pagoda, not at anybody's door
  // in the street, where it lies under the covers of the field, and not on the bridge.)
  { const lies = data.minefields.flatMap(f => f.charges ?? []).filter(c => c.wake === undefined && !c.deep && c.drawn !== false && (c.show ?? 0) > .2).map(c => -c.p[2]); for (let s = 20; s < m.END - 34; s += 5) if (s < FIELDS[7].hall - 34 || s > FIELDS[7].to - 6 && s < m.DESCENT - 36 || s > m.DESCENT) assert.ok(lies.some(at => at > s && at < s + 46), `nothing in the ground ahead of ${s}`);
    const doors = data.components.filter(c => ['grovefront', 'grovehall', 'grovegate', 'grovehut'].includes(c.dkind)), open = data.minefields.flatMap(f => f.charges ?? []).filter(c => !c.deep && c.drawn !== false && (c.show ?? 0) > 0); for (const c of open) for (const d of doors) assert.ok(Math.hypot(c.p[0] - d.p[0], c.p[2] - d.p[2]) > (d.dkind === 'grovefront' ? 5.6 : 9), `what lies at ${c.p[0]}, ${-c.p[2]} is at the door of the ${d.dkind} at ${d.p[0]}, ${-d.p[2]}`); }
  // Nobody comes back to life in reach of anything.
  for (const cp of l.checkpoints) { const at = cp.spawnPos; for (const c of buried.list) if (!c.dud && !c.data.deep) assert.ok(Math.hypot(c.pos.x - at.x, c.pos.z - at.z) > (c.data.plate ? Math.hypot(...c.data.plate) / 2 : 0) + c.rules.blast + .5, `checkpoint at ${-at.z} and charge ${c.index}`); for (const c of l.crates) if (c.tnt || c.nitro) assert.ok(c.mesh.position.distanceTo(at) > 3.4, `checkpoint at ${-at.z} and a TNT box`); }

  // ---- what is drawn is what is buried
  for (const f of FIELDS) {
    const own = buried.list.filter(c => c.field === f.id), at = (x, v) => own.find(c => c.data.plate && Math.abs(cx(c) - x) <= c.data.plate[0] / 2 + .09 && Math.abs(-c.pos.z - f.from - v) <= c.data.plate[1] / 2 + .09);
    for (const b of f.plan.beds ?? []) { assert.equal(at(b.x, b.v).dud, b.right, `${f.name}: bed at ${b.x}, ${b.v}`); assert.equal(at(b.x, b.v).data.cover, b.cover); }
    for (const c of f.plan.charges ?? []) assert.ok(own.some(q => q.nitro === c.nitro && Math.hypot(cx(q) - c.x, -q.pos.z - f.from - c.v) < .01), `${f.name}: a charge on the clue is in the ground`);
    if (['weave', 'rows', 'covers', 'map', 'list'].includes(f.glyph)) for (let i = 1; i < f.plan.route.length; i++) { // (the drawn way never leaves good ground)
      const [ax, av] = f.plan.route[i - 1], [bx, bv] = f.plan.route[i];
      for (let k = 0; k <= 40; k++) { const x = ax + (bx - ax) * k / 40, v = av + (bv - av) * k / 40; if (v < 0 || v > f.to - f.from) continue; const bed = at(x, v); if (bed) assert.ok(bed.dud, `${f.name}: the way crosses a wrong bed at ${x.toFixed(1)}, ${v.toFixed(1)}`); for (const c of own) if (!c.dud && !c.data.plate) assert.ok(Math.hypot(cx(c) - x, -c.pos.z - f.from - v) > .9, `${f.name}: the way passes over a charge`); }
    }
  }
  // Every straight line over a clue field has more wrong ground on it in one piece than the longest double jump (9.5 m): what a
  // foot sets off is what counts, so the edges that are forgiven are not in it.
  for (const f of FIELDS.filter(f => ['rows', 'covers', 'map', 'list'].includes(f.glyph))) {
    const own = buried.list.filter(c => c.field === f.id && !c.dud);
    for (let x = -5.05; x <= 5.051; x += .05) {
      const rows = own.filter(c => x >= cx(c) - c.live[0] && x <= cx(c) + c.live[1]).map(c => [-c.pos.z - c.live[3], -c.pos.z + c.live[2]]).sort((a, b) => a[0] - b[0]); let from = 0, to = -1, most = 0;
      for (const [a, b] of rows) { if (a > to + .3) from = a; to = Math.max(to, b); most = Math.max(most, to - from); } assert.ok(most > 9.8, `${f.name}: only ${most.toFixed(1)} m of wrong ground on the line x ${x.toFixed(2)}`);
    }
  }
  console.log('clues and ground agree');

  // ---- played
  const RUN = { 7: [[0, 2], [2.2, 18], [2.6, 25], [-1.4, 32.5], [-2.6, 38.5], [1.6, 46], [2.6, 52.5], [0, 65]], 10: [[0, 2], [-1.8, 8], [-2, 14], [1.8, 20], [2, 26], [0, 33]] };
  for (const f of FIELDS) {
    if (!asked(f.id)) continue;
    const S = v => f.from + v, begin = f.hall - 1;
    if (['weave', 'rows', 'covers', 'map', 'list'].includes(f.glyph)) {
      start(f.plan.route[0][0], begin); for (const [x, v] of f.plan.route) assert.ok(go(x, S(v)), `${f.name}: the way on the clue leads across`); assert.deepEqual(wrong(f.id), [], `${f.name}: and nothing clicks on it`);
    }
    if (['rows', 'covers', 'map', 'list'].includes(f.glyph)) {
      for (const x of [-5.07, -4.5, -3.75, -3, -2.25, -1.75, -1, 0, 1, 1.75, 2.25, 3, 3.75, 4.5, 5.07]) { start(x, Math.abs(x) > 5 ? f.from - .4 : begin); /* (against the kerb: from beyond the brazier) */ let i = 0; for (; i < 700 && !dead() && -p.pos.z < f.to + 1; i++) step({ moveX: Math.max(-1, Math.min(1, (x - px()) * (Math.abs(x) > 5 ? 4 : 1.5))), moveY: 1 }); assert.ok(dead(), `${f.name}: running straight on at x ${x} must not get across`); }
      // Nor does a leap help who has heard the click: on for a little, and then as far as two jumps go, is running on all the same.
      for (const x of [-3.5, 0, 3.5]) for (const late of [1.4, 2.8]) {
        start(x, begin); let mark = null, jump = 0, air = 0, top = 0, second = false;
        for (let i = 0; i < 900 && !dead() && -p.pos.z < f.to + 1; i++) {
          if (!wrong(f.id).some(c => c.state === 'lit')) mark = null; else mark ??= -p.pos.z;
          if (p.grounded) { air = 0; second = false; if (mark !== null && -p.pos.z - mark >= late && jump <= 0) jump = 24; } else if (++air > 3 && !second && jump <= 0 && p.pos.y <= top) { jump = 24; second = true; }
          top = p.pos.y; jump--; step({ moveX: Math.max(-1, Math.min(1, (x - px()) * 1.5)), moveY: 1, jumpHeld: jump > 0 });
        }
        assert.ok(dead(), `${f.name}: leaping on at x ${x}, ${late} m after the click, must not get across`);
      }
      // Right beside the red he is safe: what kills is what was red.
      { const own = buried.list.filter(c => c.field === f.id && c.data.plate), good = own.find(c => c.dud && own.some(q => !q.dud && Math.abs(q.pos.z - c.pos.z) < .1 && Math.abs(Math.abs(q.pos.x - c.pos.x) - (q.data.plate[0] + c.data.plate[0]) / 2) < .3)), bad = own.find(q => !q.dud && Math.abs(q.pos.z - good.pos.z) < .1 && Math.abs(Math.abs(q.pos.x - good.pos.x) - (q.data.plate[0] + good.data.plate[0]) / 2) < .3);
        const side = Math.sign(bad.pos.x - good.pos.x); start(cx(good) + side * (good.data.plate[0] / 2 - .25), -good.pos.z); buried.light(bad, .2); for (let i = 0; i < 60; i++) step(idle); assert.equal(bad.state, 'spent'); assert.ok(!dead(), `${f.name}: a hand's breadth beside the red he lives`); }
      // One step onto the first wrong bed beside the way, six tenths of a second to notice, and back.
      const good = [f.plan.route[0][0], 5], own = buried.list.filter(c => c.field === f.id), here = own.filter(c => c.dud).sort((a, b) => Math.hypot(cx(a) - good[0], -a.pos.z - S(good[1])) - Math.hypot(cx(b) - good[0], -b.pos.z - S(good[1])))[0];
      const slip = own.filter(c => !c.dud && Math.abs(c.pos.z - here.pos.z) < .1).sort((a, b) => Math.abs(a.pos.x - here.pos.x) - Math.abs(b.pos.x - here.pos.x))[0]; start(cx(here), -here.pos.z);
      let clicked = -1; for (let i = 0; i < 240 && !dead(); i++) { if (clicked < 0 && wrong(f.id).length) clicked = i; step(clicked < 0 || i < clicked + 36 ? toward(cx(slip), -slip.pos.z) : near(cx(here), -here.pos.z) > .4 ? toward(cx(here), -here.pos.z) : idle); }
      assert.ok(clicked >= 0 && !dead(), `${f.name}: one wrong step and back again is survived`); assert.ok(own.some(c => c.state === 'spent' && !c.dud));
    }
    if (f.glyph === 'light' || f.glyph === 'cord') {
      for (let x = -5; x <= 5; x += .5) { start(x, f.from + (f.glyph === 'light' ? 3.6 : 3.4)); for (let i = 0; i < 240 && !dead() && -p.pos.z < f.to; i++) step({ moveX: Math.max(-1, Math.min(1, (x - px()) * 1.5)), moveY: 1 }); assert.ok(dead(), `${f.name}: nobody walks through standing Nitro at x ${x}`); }
      const boxes = f.glyph === 'light' ? [{ x: 0, v: BELT_TNT, right: true }] : CORD_CRATES, green = () => buried.list.filter(c => c.field === f.id && c.nitro);
      const pile = f.glyph === 'cord' ? l.crates.filter(c => !c.tnt && c.kind !== 'checkpoint' && c.mesh.position.z < -f.from && c.mesh.position.z > -f.to) : [];
      for (const box of boxes) {
        start(box.x, f.from - .4); const crate = l.crates.filter(c => c.tnt).sort((a, b) => Math.hypot(a.mesh.position.x - bend(S(box.v)) - box.x, a.mesh.position.z + S(box.v)) - Math.hypot(b.mesh.position.x - bend(S(box.v)) - box.x, b.mesh.position.z + S(box.v)))[0];
        for (let i = 0; i < 2; i++) step({ ...toward(box.x, S(box.v)), jumpHeld: true }); for (let i = 0; i < 90 && crate.fuse === undefined; i++) step(toward(box.x, S(box.v), Math.min(1, near(box.x, S(box.v)) / .6)));
        assert.notEqual(crate.fuse, undefined, 'a jump on the box lights it'); assert.ok(go(box.x * .4, f.from - 1) && go(0, f.hall + 1.5) && go(0, f.hall - 1.5, { stay: true })); for (let i = 0; i < 400; i++) step(idle);
        assert.ok(!dead(), `${f.name}: before the hall he is out of its reach`); assert.equal(green().every(c => c.state === 'spent'), box.right, `${f.name}: the box at x ${box.x} ${box.right ? 'clears' : 'does not clear'} the belt`); assert.equal(green().some(c => c.state === 'spent'), box.right); for (const c of pile) assert.equal(c.alive, box !== CORD_CRATES[0], `the boxes at the end of a cord answer to that cord alone (box at x ${box.x})`); if (f.glyph === 'cord') assert.equal(pile.length, 2);
        // He may break his checkpoint box at any moment of it: he never comes back to a belt that nothing is left to clear.
        if (box.right) {
          const cp = [...l.checkpoints].sort((a, b) => Math.abs(a.spawnPos.z + f.hall) - Math.abs(b.spawnPos.z + f.hall))[0];
          for (let after = 0; after < 360; after += 20) { l.reset(true); l.activeCheckpoint = null; start(0, f.hall - 1.5); crate.fuse = undefined; l.lightFuse(crate); for (let i = 0; i < after; i++) step(idle); l.activateCheckpoint(cp, 0); for (let i = 0; i < 400; i++) step(idle); l.reset(false); assert.ok(crate.alive || green().every(c => c.state === 'spent'), `${f.name}: checkpoint taken ${(after / 60).toFixed(1)} s after the box was lit`); }
          l.reset(true); start(0, f.hall - 1.5); l.detonate(crate, true); for (let i = 0; i < 400; i++) step(idle);
        }
        if (box.right) assert.ok(go(1.8, f.from) && go(1.8, f.from + 4) && go(0, f.to + 1), `${f.name}: over the craters`);
      }
    }
    if (f.glyph === 'rafts') {
      const [a, b, c] = f.plan.rafts, walk = () => (start(a.x, f.from - 3), go(a.x, S(3)) && go(a.x, S(16)) && hop(b.x, S(17.5)) && go(b.x, S(31)) && hop(c.x, S(32.5)) && go(c.x, S(47)) && go(c.x, f.to + 1)); assert.ok(walk(), 'from raft to raft'); assert.deepEqual(wrong(f.id), []);
      // The wood is a dry way all across its back: whatever goes up beside it, he is not on that ground.
      for (const raft of f.plan.rafts) for (const off of [-1.35, -1, 0, 1, 1.35]) { start(raft.x + off, S((raft.from + raft.to) / 2), f.floor + .75); for (let i = 0; i < 20; i++) step(idle); if (p.pos.y < f.floor + .4) continue; for (const c of buried.list) if (c.field === f.id && !c.dud) buried.light(c, .1); for (let i = 0; i < 60; i++) step(idle); assert.ok(!dead(), `on the raft at ${raft.x}, ${off} m off its middle, he lives`); }
      // Whoever falls off has time to get back up.
      start(a.x, S(8), f.floor + .7); for (let i = 0; i < 4; i++) step(idle); for (let i = 0; i < 60 && !wrong(f.id).length; i++) step({ moveX: 1, moveY: 0 }); assert.ok(wrong(f.id).length); for (let i = 0; i < 16; i++) step(idle); assert.ok(hop(a.x, S(8.6))); for (let i = 0; i < 150; i++) step(idle); assert.ok(!dead(), 'back up on the raft in time');
    }
    if (RUN[f.id]) {
      for (let x = -5; x <= 5; x += Math.abs(x) < 1.2 ? .25 : .75) { start(x, begin); for (let i = 0; i < 900 && !dead() && -p.pos.z < f.to; i++) step({ moveX: Math.max(-1, Math.min(1, (x - px()) * 1.5)), moveY: 1 }); assert.ok(dead(), `${f.name}: nobody runs straight through at x ${x}`); }
      start(0, begin); for (const [x, v] of RUN[f.id]) assert.ok(go(x, S(v)), `${f.name}: who keeps running gets across`); assert.ok(wrong(f.id).length >= Math.floor((f.to - f.from) / 3.5) - 2, 'every row clicks under him');
      start(0, begin); go(0, S(8)); for (let i = 0; i < 30; i++) step(idle); assert.ok(go(0, S(10.4)), `${f.name}: a moment of doubt is forgiven`);
      start(0, begin); go(0, S(4.2)); for (let i = 0; i < 150 && !dead(); i++) step(idle); assert.ok(dead(), `${f.name}: who stops does not`);
    }
    console.log(`${f.id} ${f.name}: played`);
  }

  // ---- the lost load, the dig, the way out
  if (asked(11)) {
    // It is a pile of ordinary bundles, no higher than his chest: one jump, and he stands on it under the crystal.
    const { x, s } = m.LOST, floor = m.floorAt(s), name = 'The lost load · wood'; assert.ok(LOAD.top < 1.4 && LOAD.half < 1.2);
    for (const [fx, fs] of [[x - 3.4, s - 1], [x, s - 3.6], [x - 2, s + 3.4]]) {
      p.hasCrystal = false; start(fx, fs); assert.ok(hop(x, s, 6) && Math.abs(p.pos.y - floor - LOAD.top) < .25, 'it bears him'); for (let i = 0; i < 20; i++) step(idle);
      assert.equal(l.crystalPickup.collected, true, 'the crystal hangs over it'); assert.ok(buried.fuse(m.LOST_FIELD) > .8); assert.ok(go(2, s - 7)); assert.ok(buried.fuse(m.LOST_FIELD) > .2, 'he has time to get clear');
      for (let i = 0; i < 420; i++) step(idle); assert.ok(!dead()); assert.equal(buried.gone(m.LOST_FIELD), true); assert.ok(!l.groundMeshes.some(g => g.name === name), 'and then there is nothing left to stand on'); l.reset(true); assert.ok(l.groundMeshes.some(g => g.name === name));
    }
    start(x, s - 3.6); assert.ok(hop(x, s, 6)); for (let i = 0; i < 420 && !dead(); i++) step(idle); assert.ok(dead(), 'who stays on it goes with it');
    // Wherever on it he comes down, he has lit it; beside it he may stand as long as he likes.
    for (const [dx, ds] of [[.8, 0], [-.8, .2], [.1, .8], [0, -.8], [.6, -.6]]) { start(x + dx, s + ds, floor + LOAD.top + .3); for (let i = 0; i < 10; i++) step(idle); assert.ok(p.pos.y > floor + .8 && buried.fuse(m.LOST_FIELD) !== null, `a foot on it at ${dx}, ${ds} lights it`); }
    start(x - 1.9, s); for (let i = 0; i < 40; i++) step(idle); assert.equal(buried.fuse(m.LOST_FIELD), null);
    // The earth is too soft for wheels from the first step to the last bank, on top of the boxes as well; then the hill is his.
    for (const [x, s, ups] of [...[2, 57.8, ...FIELDS.slice(0, 8).map(f => f.top + 9)].map(s => [0, s, [0, 1.2, 2.4]]), ...[9, 13].flatMap(x => [-7, 0, 7].map(d => [x + (d ? 0 : 1), m.LOST.s + d, [0]])), [m.LOST.x, m.LOST.s, [LOAD.top]]]) for (const up of ups) { start(x, s, m.floorAt(s) + up); for (let i = 0; i < 40; i++) step({ moveX: 0, moveY: 1, jumpHeld: i < 30 }); assert.ok(!p.freeSkate, `no board at ${x.toFixed(0)}, ${s.toFixed(0)}, ${up.toFixed(1)} m up`); }
    start(0, m.DESCENT + 6); for (let i = 0; i < 60; i++) step({ moveX: 0, moveY: 1, jumpHeld: i < 45 }); assert.ok(p.freeSkate, 'the way down is ridden');
    // Along the middle of the dig nothing bites who keeps going, though it clicks once; and one plain jump does not carry him over it.
    for (let s = 45; s < 48.4; s += .3) { start(0, 44); let up = 0; for (let i = 0; i < 160 && -p.pos.z < 55 && !dead(); i++) { if (-p.pos.z >= s) up++; step({ ...toward(0, 60), jumpHeld: up > 0 && up < 4 }); } assert.ok(buried.list.some(c => c.field === m.PINCH_FIELD && c.stepped) && !dead(), `a hop at ${s.toFixed(1)} is heard`); }
    start(0, 0); assert.ok(along(2, 60)); assert.ok(buried.list.some(c => c.field === m.PINCH_FIELD && c.stepped), 'everybody hears the click once'); for (let i = 0; i < 90; i++) step(idle); assert.ok(!dead());
    // What lies beside the way down stays where it is while the last of what was buried goes up behind it.
    start(0, m.DESCENT - 4); assert.ok(along(m.DESCENT - 2, m.FOOT)); { const beside = buried.list.filter(c => c.field === 25 && -c.pos.z > m.DESCENT - 4); assert.ok(beside.length > 10 && beside.every(c => c.state === 'set')); assert.ok(buried.list.filter(c => c.field === m.END_FIELD && c.state === 'spent').length > 12); } for (let i = 0; i < 700 && p.state !== 'finished' && !dead(); i++) step(toward(0, m.GATE)); assert.equal(p.state, 'finished', 'up the ramp and out by air');
  }

  // ---- the landing ground
  if (asked(13)) {
    const { edgeAt } = await r.server.ssrLoadModule('/src/levels/nightmare-grove/land.ts');
    // Beside the helicopter and behind it the unseen wall holds: there is no step that he could catch hold of.
    for (const side of [-1, 1]) for (let at = m.FOOT + 4; at < m.LAND_END - 6; at += 3) { start(side * (edgeAt(side, at) - 1.6), at); for (let i = 0; i < 84; i++) step({ moveX: side, moveY: 0, jumpHeld: i % 40 < 14 }); assert.ok(Math.abs(px()) < edgeAt(side, -p.pos.z) + .5 && p.pos.y > -.5 && !dead(), `he stays on the landing ground at ${at.toFixed(0)} (${px().toFixed(1)})`); }
    // And whoever comes a little beside the ramp gets in, though he pushes straight on.
    for (const at of [-2.5, -1.8, -1.2, 0, 1.2, 1.8, 2.5]) { start(at, m.RAMP - 9); for (let i = 0; i < 260 && -p.pos.z < m.GATE - 1; i++) step({ moveX: 0, moveY: 1 }); assert.ok(-p.pos.z > m.GATE - 1.4 && Math.abs(px()) < 1.6, `from ${at} beside the middle he runs up into it (${px().toFixed(1)}, ${(-p.pos.z - m.RAMP).toFixed(1)})`); }
    console.log('13 nobody walks off the landing ground, and everybody gets into the helicopter');
  }

  // ---- what the lens sees of the clues: the game's own camera, and the real shape of everything that stands about
  if (asked(12)) {
    const { cameraViewAt, CameraViewFraming } = await r.server.ssrLoadModule('/src/cameraViews.ts'), { clueAt, GROVE_MODELS } = await r.server.ssrLoadModule('/src/nightmareGrove/kit.ts'), { sheetPlace } = await r.server.ssrLoadModule('/src/nightmareGrove/prints.ts'), framing = new CameraViewFraming(), D = Math.PI / 180, V = (...a) => new THREE.Vector3(...a);
    const lens = (x, s) => { const at = V(x + bend(s), m.floorAt(s), -s), view = cameraViewAt(l.cameraPresentationViews, at.x, at.y, at.z), camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 1400); camera.position.set(at.x, at.y + 6, at.z + 9); framing.apply(camera, view, at, true); camera.updateMatrixWorld(true); return camera; };
    const turned = c => new THREE.Matrix4().compose(V(...c.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(-(c.amp ?? 0) * D, (c.yaw ?? 0) * D, 0, 'YXZ')), V(1, 1, 1));
    const sheets = data.components.filter(c => c.dkind === 'grovesheet').map(c => ({ ...SHEETS[c.vr], index: c.vr, s: -c.p[2], face: turned(c) }));
    const whole = (sheet, camera) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, j]) => { const q = V(i * sheet.size[0] / 2, j * sheet.size[1] / 2, 0).applyMatrix4(sheet.face).project(camera); return Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z < 1; });
    // Whichever side of the lane he is on, the clue he needs is whole in the picture: from the first log, and wherever the next
    // step is another one than straight on, with the ground of that step on it.
    for (const f of FIELDS) {
      const see = (x, v, on) => { const s = f.from + v, [sheet, much] = clueAt(sheets, s) ?? []; assert.ok(cameraViewAt(l.cameraPresentationViews, x + bend(s), m.floorAt(s), -s)?.weight > .999, `${f.name}: the lens of the field holds it at ${v}`); assert.ok(sheet?.field === f.id && much === 1, `${f.name}: a clue is lit for him at ${v}`); assert.ok(whole(sheet, lens(x, s)), `${f.name}: from ${x}, ${v} his clue is whole in the picture`); if (on !== undefined) assert.ok(sheet.part[0] <= on && sheet.part[1] >= on, `${f.name}: at ${v} the lit clue shows him the ground at ${on}`); };
      for (const x of [-4, 0, 4]) for (const v of [-8, -4, -1.4]) see(x, v);
      const route = ['rows', 'covers', 'map', 'list'].includes(f.glyph) ? f.plan.route : []; let turns = 0;
      for (let i = 1; i < route.length; i++) if (Math.abs(route[i][0] - route[i - 1][0]) > .1) { turns++; const [x, v] = route[i - 1]; for (const before of [4, 2.6]) see(x, v - before, v + 1); }
      if (route.length) assert.ok(turns, `${f.name}: he has to turn somewhere`);
    }
    // The foot of a lit map is where he stands: it does not begin ahead of him, and a firefly on it says where he is.
    for (const f of FIELDS) for (let v = -6; v < f.to - f.from; v += .25) { const [sheet, much] = clueAt(sheets, f.from + v) ?? []; if (much !== 1 || !['weave', 'plan', 'way', 'rafts', 'list'].includes(sheet.kind)) continue; assert.ok(sheet.part[0] <= Math.max(0, v) + 1e-6 && sheet.part[1] >= v, `${f.name}: at ${v} he is on the lit map (${sheet.part})`); assert.ok(sheetPlace(sheet.index, 0, v), `${f.name}: at ${v} a firefly is on it`); }
    // And nothing comes between: rays to all parts of the paper, for as long as it is lit for him.
    const made = new Map(), shape = (kind, vr) => { const key = kind + vr; if (!made.has(key)) { const g = GROVE_MODELS[kind].build(vr), list = [g.geometry, g.leaf, g.glow].filter(Boolean); for (const q of list) q.computeBoundingSphere(); made.set(key, list); } return made.get(key); };
    const pieces = data.components.filter(c => c.t === 'decor' && GROVE_MODELS[c.dkind]).map(c => { const at = new THREE.Matrix4().compose(V(...c.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (c.yaw ?? 0) * D, (c.amp ?? 0) * D, 'YXZ')), V(1, 1, 1).multiplyScalar(c.w ?? 1)); return { c, at, back: at.clone().invert(), k: c.w ?? 1 }; });
    const ray = new THREE.Ray(), own = new THREE.Ray(), ball = new THREE.Sphere(), hit = V(), corner = [V(), V(), V()];
    const stopped = (p, far) => shape(p.c.dkind, p.c.vr ?? 0).some(g => { if (!ray.intersectsSphere(ball.copy(g.boundingSphere).applyMatrix4(p.at))) return false; own.copy(ray).applyMatrix4(p.back); const at = g.attributes.position, ix = g.index, n = ix ? ix.count : at.count; for (let t = 0; t < n; t += 3) { for (let e = 0; e < 3; e++) corner[e].fromBufferAttribute(at, ix ? ix.getX(t + e) : t + e); if (own.intersectTriangle(...corner, false, hit) && hit.distanceTo(own.origin) < far / p.k - .15) return true; } return false; });
    for (const sheet of sheets) {
      const near = pieces.filter(p => p.c.dkind !== 'grovesheet' && Math.abs(-p.c.p[2] - sheet.s + 9) < 34), [w, h] = sheet.size, spots = [], in_the_way = new Map(); let looks = 0, hidden = 0;
      for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) spots.push(V((i + .5) / 7 * w - w / 2, (j + .5) / 5 * h - h / 2, .06).applyMatrix4(sheet.face));
      for (let s = sheet.s - 18; s < sheet.s; s += 2.8) for (const x of [-3.4, 3.4]) { const [now] = clueAt(sheets, s) ?? []; if (now !== sheet) continue; const eye = lens(x, s).position; for (const spot of spots) { looks++; ray.origin.copy(eye); ray.direction.subVectors(spot, eye); const far = ray.direction.length(); ray.direction.normalize(); const p = near.find(q => stopped(q, far)); if (p) { hidden++; const key = `${p.c.dkind} at ${p.c.p[0]}, ${-p.c.p[2]}`; in_the_way.set(key, (in_the_way.get(key) ?? 0) + 1); } } }
      assert.ok(looks > 100 && hidden < looks * .01, `a clue of field ${sheet.field} at ${sheet.s}: ${hidden} of ${looks} looks end on ${[...in_the_way].map(([k, n]) => `${k} (${n})`).join(', ')}`);
    }
    console.log(`12 ${sheets.length} clues are whole in the picture, and nothing hangs before them`);
  }
  console.log(`PASS Nightmare Grove${wanted.length ? ` fields ${wanted.join(', ')}` : ''}: ${buried.list.length} charges, ${l.checkpoints.length} checkpoints.`);
}, { modulePath: '/src/levels/jungle-minefield.ts', source: m => m.JUNGLE_MINEFIELD_LEVEL, levelId: 'jungle-minefield', maxFrames: 1e6 });
