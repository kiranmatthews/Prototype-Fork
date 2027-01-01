// Timed steps: phase pads that take turns on one clock, and slot steps that
// recede into the wall behind them. The REAL Level and Player.
//
//   node tools/test-timed-steps.mjs        (npm run check:timed-steps)
//
// What is asserted:
//   · every station of timed steps in every level source (two or more of one
//     kind a body moves between directly) takes exact whole turns on one clock.
//     A custom on-share (`amp`) is for a lone pad or a single-turn set. Such
//     sets may form an overlapping wave with deliberately staggered phases.
//   · the normaliser accepts turns and slot steps and refuses broken ones;
//   · in the running level a pair and a three-turn chase hand over in ONE frame,
//     every frame, for many rounds and at any frame rate: never two turns solid
//     at once, never a frame with neither;
//   · no timed step carries a torch any more; a pad that is off shows its ghost
//     (a translucent fill and its outline) in every art variant — plain, a
//     Nightworks rock, an Ancient Gates timber —; the pad due next fills in
//     before it arrives and a solid pad's outline gathers over its last
//     moments, both as smooth ramps: nothing strobes;
//   · a slot step: the depth out of the wall between two turns' steps never
//     changes; it is a floor only while some of it is out; it never carries a
//     rider; a body standing near the wall keeps its footing well after a body
//     at the front has fallen, and lands on the sliver of an emerging step that
//     a body at the front drops past; its edge is caught like a ledge, and the
//     step going in carries the hang into the wall, which knocks it off.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ server, THREE, Level, player: p, level: stock, CONST }) => {
  const { BUILTIN_LEVELS, normalizeCustomLevelData, slotStepMaxSlide } = await server.ssrLoadModule('/src/level.ts');
  const { NIGHTWORKS_LEVEL } = await server.ssrLoadModule('/src/levels/nightworks.ts');
  stock.dispose();
  const dt = CONST.fixedStep;

  // ---- the data contract, over every level source ---------------------------
  const sources = [...BUILTIN_LEVELS.filter(l => l.data).map(l => [l.id, l.data]), ['nightworks', NIGHTWORKS_LEVEL]];
  let multiTurnStations = 0, checkedSteps = 0;
  for (const [id, data] of sources) for (const kind of ['phasepad', 'slotstep']) {
    const steps = data.components.filter(c => c.t === kind);
    checkedSteps += steps.length;
    const root = steps.map((_, i) => i), find = i => root[i] === i ? i : (root[i] = find(root[i]));
    // A station is steps a body moves between directly: footprints within a
    // double jump of each other (10 m edge to edge) and centres within 30 m.
    const near = (a, b) => {
      const dx = Math.abs(a.p[0] - b.p[0]), dz = Math.abs(a.p[2] - b.p[2]), sa = a.s ?? [5, 0.6, 5], sb = b.s ?? [5, 0.6, 5];
      return Math.hypot(dx, dz) < 30 && Math.hypot(Math.max(0, dx - (sa[0] + sb[0]) / 2), Math.max(0, dz - (sa[2] + sb[2]) / 2)) < 10;
    };
    for (let a = 0; a < steps.length; a++) for (let b = a + 1; b < steps.length; b++)
      if (near(steps[a], steps[b])) root[find(b)] = find(a);
    const stations = new Map();
    steps.forEach((c, i) => { const r = find(i); if (!stations.has(r)) stations.set(r, []); stations.get(r).push(c); });
    for (const station of stations.values()) {
      if (station.length < 2) continue;
      const name = `${id}: ${kind}s ${station.map(c => c.nm ?? `@${c.p.map(v => +v.toFixed(1))}`).join(', ')}`;
      // Custom shares can be staggered to keep successive landings open
      // together. Only exempt a phase offset when the entire set has a
      // common solid interval. Mixed duty and turn patterns still fail.
      const first = station[0];
      const phase = c => c.phase ?? 0;
      const wave = kind === 'phasepad' && first.amp !== undefined &&
        station.every(c => c.amp === first.amp && (c.beat ?? 0) === (first.beat ?? 0)) &&
        station.some(start => station.every(c => {
          const elapsed = phase(c) - phase(start);
          return elapsed - Math.floor(elapsed) < c.amp;
        }));
      const clock = c => JSON.stringify([c.cycle ?? 4, wave ? 0 : phase(c), c.beats ?? 2]);
      assert.ok(station.every(c => clock(c) === clock(station[0])), `${name}: one station runs on one clock (cycle, phase, turns)`);
      const turns = new Set(station.map(c => c.beat ?? 0));
      if (turns.size > 1) multiTurnStations++;
      if (station.some(c => c.amp !== undefined))
        assert.ok(turns.size === 1 && station.every(c => c.amp === station[0].amp),
          `${name}: a custom on-share would overlap or gap the next turn; it is only for steps that never hand over`);
    }
  }
  // Prototype courses come and go. Verify coverage against the loaded
  // sources, without fixing a minimum roster of particular stations.
  const authored = sources.flatMap(([, data]) => data.components.filter(c => c.t === 'slotstep' || c.t === 'phasepad'));
  assert.equal(checkedSteps, authored.length, 'all authored timed steps were checked');
  assert.ok(multiTurnStations > 0 && authored.some(c => c.t === 'slotstep') && authored.some(c => c.t === 'phasepad'),
    'loaded the source set with both mechanisms and whole-turn handovers');

  const level = (name, components, extra = {}) => {
    const data = { v: 1, name, spawn: [-30, 0.1, 0], killY: -30, components: [
      { t: 'platform', p: [-30, -0.5, 0], s: [10, 1, 10] }, ...components, { t: 'gate', p: [-30, 0, -4] }], ...extra };
    assert.ok(normalizeCustomLevelData(JSON.parse(JSON.stringify(data))), `${name}: passes the import normaliser`);
    return new Level(new THREE.Scene(), { id: `__${name.replace(/\W+/g, '-')}`, name, data });
  };
  const accepts = c => !!normalizeCustomLevelData({ v: 1, name: 'n', spawn: [0, 1, 0], killY: -30,
    components: [{ t: 'platform', p: [0, 0, 0], s: [4, 1, 4] }, c, { t: 'gate', p: [0, 0, -4] }] });
  const pad = { t: 'phasepad', p: [0, 2, -10], s: [4, 0.6, 4] }, slot = { t: 'slotstep', p: [0, 2, -10], s: [3, 0.5, 5] };
  for (const good of [{ ...pad, beats: 3, beat: 2 }, { ...pad, amp: 0.7 }, { ...slot, beat: 1 }, { ...slot, beats: 4, beat: 3, slide: 1 }, { ...slot, cycle: 6, slide: 3 }])
    assert.ok(accepts(good), `the normaliser accepts ${JSON.stringify(good)}`);
  for (const bad of [{ ...pad, beats: 1 }, { ...pad, beats: 9 }, { ...pad, beat: 2 }, { ...pad, beat: 0.5 }, { ...slot, beat: -1 },
    { ...slot, slide: 3.01 }, { ...slot, slide: 0 }, { ...slot, amp: 0.6 }, { ...slot, s: [3, 0.5, 0] }])
    assert.ok(!accepts(bad), `the normaliser refuses ${JSON.stringify(bad)}`);
  assert.equal(slotStepMaxSlide(4, 2), 2);

  // ---- exact handover in the running level ------------------------------------
  {
    const l = level('Timed step handover', [
      { t: 'phasepad', p: [0, 0, -10], s: [4, 0.6, 4], cycle: 2.3, phase: 0.37, nm: 'pair A' },
      { t: 'phasepad', p: [0, 0, -16], s: [4, 0.6, 4], cycle: 2.3, phase: 0.37, beat: 1, nm: 'pair B' },
      ...[0, 1, 2].map(beat => ({ t: 'phasepad', p: [10, beat, -10 - 6 * beat], s: [4, 0.6, 4], cycle: 3.1, phase: 0.9, beats: 3, ...(beat ? { beat } : {}) })),
      { t: 'phasepad', p: [-12, 0, -40], s: [4, 0.6, 4], cycle: 3, amp: 0.7, nm: 'lone' },
    ]);
    try {
      assert.equal(l.torches.length, 0, 'a timed step carries no torch');
      assert.equal(l.phasePads.length, 6);
      const [a, b, ...rest] = l.phasePads, chase = rest.slice(0, 3), lone = rest[3];
      const solid = q => l.groundMeshes.includes(q.mesh);
      const state = q => {
        assert.equal(solid(q), q.on, 'a pad is a floor exactly while it is on');
        assert.equal(q.mesh.material, q.on ? q.litMat : q.ghostMat);
        assert.ok(q.mesh.visible && q.outline.visible, 'the pad and its ghost outline are always drawn');
        return q.on;
      };
      let flips = 0, loneOn = 0, frames = 0, previous = [a, b, ...chase].map(q => q.on);
      const ramps = new Map(); // pad -> opacities over its current warning
      for (const step of [dt, 1 / 30, 1 / 144, 1 / 50]) for (let i = 0; i < Math.round(12 / step); i++) {
        l.update(step); frames++;
        assert.equal([a, b].filter(state).length, 1, 'the pair: exactly one solid, every frame');
        assert.equal(chase.filter(state).length, 1, 'the chase: exactly one solid, every frame');
        if (state(lone)) loneOn++;
        const now = [a, b, ...chase].map(q => q.on);
        const changed = now.map((on, k) => on !== previous[k]);
        if (changed.some(Boolean)) {
          flips++;
          // one turn hands over to the next: the pad going and the pad arriving flip in the same frame
          assert.ok((changed[0] === changed[1]) && changed.slice(2).filter(Boolean).length % 2 === 0,
            'every flip is a handover in one frame: one pad goes as another arrives');
        }
        previous = now;
        // the warning ramps are smooth: never a strobe
        for (const q of [a, b]) {
          const key = q.on ? 'going' : 'due', value = q.on ? q.outlineMat.opacity : q.ghostMat.opacity;
          const r = ramps.get(q);
          if (!r || r.key !== key) ramps.set(q, { key, last: value, peak: value });
          else {
            assert.ok(value >= r.last - 1e-9, `the ${key} ramp only rises until the flip (no strobe)`);
            r.last = value; r.peak = Math.max(r.peak, value);
          }
          if (!q.on) assert.ok(q.ghostMat.opacity >= 0.2 && q.outlineMat.opacity >= 0.75, 'an off pad shows its ghost: fill and outline');
          if (q.on && q.outlineMat.opacity > 0) assert.ok(q.outlineMat.opacity <= 0.85 + 1e-9);
        }
      }
      assert.ok(flips > 20, `many handovers were watched (${flips} over ${frames} frames)`);
      assert.ok(Math.abs(loneOn / frames - 0.7) < 0.03, 'a lone pad keeps its own on-share');
      // In its last moments a solid pad's outline has gathered, and the due ghost has filled in.
      for (let i = 0; i < 400 && !(a.on && l.phasePadState(a, l.time).untilFlip < 0.05); i++) l.update(dt);
      assert.ok(a.outlineMat.opacity > 0.75 && b.ghostMat.opacity > 0.38 && b.outlineMat.opacity > 0.95,
        'just before the swap: the going pad is outlined, the arriving ghost is bright');
      l.update(0.1); l.update(dt); // (a frame reads the clock as it starts)
      assert.ok(!a.on && b.on && a.ghostMat.opacity < 0.25, `after it, the pad that went is a plain ghost again (${JSON.stringify({aOn: a.on, bOn: b.on, fill: a.ghostMat.opacity, until: l.phasePadState(a, l.time)})})`);
    } finally { l.dispose(); }
  }

  // ---- art variants: no torches, a ghost while off ----------------------------
  for (const [id, entry] of [['nightworks', BUILTIN_LEVELS.find(x => x.id === 'dark')], ['jungle-gate-run', BUILTIN_LEVELS.find(x => x.id === 'jungle-gate-run')]]) {
    const l = new Level(new THREE.Scene(), entry);
    try {
      const data = id === 'nightworks' ? NIGHTWORKS_LEVEL : entry.data;
      const expectedTorches = data.components.filter(c => c.t === 'torch' || c.t === 'firetiki' || (c.t === 'mover' && c.lit)).length;
      assert.equal(l.torches.length, expectedTorches, `${id}: every torch is a torch, a fire tiki's or a lit mover's — none rides a timed step`);
      assert.ok(l.phasePads.length >= 3);
      for (let i = 0; i < 1200 && !l.phasePads.some(q => !q.on); i++) l.update(dt);
      const off = l.phasePads.find(q => !q.on);
      assert.ok(off, `${id}: a pad goes off`);
      assert.equal(off.mesh.material, off.ghostMat, `${id}: an off pad is drawn as its ghost`);
      assert.ok(off.mesh.visible && off.outline.visible && off.outlineMat.opacity >= 0.75, `${id}: with its outline`);
      for (const child of off.mesh.children) if (child !== off.outline) assert.equal(child.visible, false, `${id}: its dressing waits for it to come back`);
      if (id === 'nightworks') {
        assert.ok(off.mesh.userData.nightworksRock, 'the Nightworks pads are rock islands');
        assert.ok(off.outline.geometry.getAttribute('position').count > 24, 'a rock pad\'s ghost outline is the rock\'s own shape, not a box');
      }
    } finally { l.dispose(); }
  }

  // ---- slot steps --------------------------------------------------------------
  {
    // Two steps 6 m deep out of a wall whose face is at z = -3, over a drop.
    const steps = [{ x: 0, beat: 0 }, { x: 5, beat: 1 }];
    const l = level('Slot steps', [
      { t: 'platform', p: [-7, -0.5, 0], s: [8, 1, 6] },
      ...steps.map(s => ({ t: 'slotstep', p: [s.x, 0, 0], s: [3, 0.5, 6], cycle: 4, ...(s.beat ? { beat: s.beat } : {}) })),
      { t: 'wall', p: [0, 0.08, -6.3], s: [30, 6, 6.6] },
      { t: 'wall', p: [0, -10, -6.3], s: [30, 9.42, 6.6] },
      { t: 'pit', p: [2.5, -12, 0], s: [30, 1, 12] },
      // (played as a side-scroller travelling east, as slot steps are)
      { t: 'zone', p: [0, 0, 0], s: [40, 1, 20], dir: 'E' },
    ]);
    try {
      const [A, B] = l.slotSteps;
      assert.equal(l.slotSteps.length, 2);
      assert.equal(l.torches.length, 0);
      assert.equal(A.slide, 1, 'the default slide is half a turn');
      assert.equal(A.mesh.userData.edgeGrinding, false, 'a slot step has no edge to grind');
      assert.equal(l.surfaceEdgeRails.filter(r => l.surfaceEdgeOwners.get(r) === A.mesh).length, 0);
      for (let i = 0; i < Math.round(8 / dt); i++) {
        l.update(dt);
        assert.ok(Math.abs(A.out + B.out - 1) < 1e-9, 'one step comes out exactly as the other goes in: the depth out never changes');
        for (const s of [A, B]) {
          assert.equal(l.groundMeshes.includes(s.mesh), s.out > 0.02, 'a floor only while some of it is out');
          if (s.out > .02) {
            const bounds = new THREE.Box3().setFromObject(s.mesh);
            const { uv, normal, position } = s.mesh.geometry.attributes;
            for (let j=0; j<uv.count; j++) if (normal.getY(j) > .9) {
              const fromLip = position.getZ(j) > 3 ? 0 : s.out;
              assert.ok(Math.abs(uv.getY(j)-fromLip)<1e-6,'wood grain must slide with the leading edge');
            }
            assert.ok(Math.abs(bounds.min.z + 3) < 1e-6, 'the floor ends at the wall, never behind it');
            assert.ok(Math.abs(bounds.max.z + 3 - s.out * 6) < 1e-6, 'leading lip travels by the full slide');
          }
        }
      }
      // The clock: A is out for the first half of each round, recedes over the first second of the second half.
      const at = t => { l.time = t; l.update(0); };
      const stand = (x, z, t) => {
        at(t);
        const position = new THREE.Vector3(x, 0.02, z);
        p.respawn(l, true, false, { position, heading: new THREE.Vector3(1, 0, 0) });
        p.pos.copy(position); p.prevPos.copy(position);
        p.step(dt, makeInput({}), l); l.update(dt);
        assert.ok(p.grounded && p.surfaceName === 'slot step', `standing on the step at z = ${z}`);
      };
      const fallTime = (z) => {
        stand(0, z, 8 + 1.6); // 0.4 s before A starts to recede
        const from = p.pos.clone(), start = l.time;
        for (let i = 0; i < Math.round(2 / dt); i++) {
          p.step(dt, makeInput({}), l); l.update(dt);
          if (!p.grounded || p.surfaceName !== 'slot step') return { t: l.time - start - 0.4, drift: Math.hypot(p.pos.x - from.x, p.pos.z - from.z) };
          assert.ok(Math.hypot(p.pos.x - from.x, p.pos.z - from.z) < 0.01, 'the step slides out from under him: it never carries him');
        }
        return { t: Infinity, drift: 0 };
      };
      const front = fallTime(1.5), wall = fallTime(-2.4);
      console.log(`slot step 6 m deep, 1 s slide: footing lost ${front.t.toFixed(2)} s into the slide 4.5 m out from the wall, ${wall.t.toFixed(2)} s at 0.6 m`);
      assert.ok(front.t > 0 && front.t < 0.6, `at the front he loses the step early in its slide (${front.t.toFixed(2)} s)`);
      assert.ok(wall.t > front.t + 0.3 && wall.t < 1.01, `by the wall he keeps the last sliver (${wall.t.toFixed(2)} s against ${front.t.toFixed(2)} s)`);
      // Landing on the sliver of the step coming out.
      const land = (z) => {
        at(8 + 2 + 0.3); // B is 0.3 s into coming out: about 1.3 m of it shows
        const position = new THREE.Vector3(5, 1.2, z);
        p.respawn(l, true, false, { position, heading: new THREE.Vector3(1, 0, 0) });
        p.pos.copy(position); p.prevPos.copy(position); p.state = 'air'; p.grounded = false; p.vVel = -2;
        for (let i = 0; i < 60; i++) {
          p.step(dt, makeInput({}), l); l.update(dt);
          if (p.grounded) return p.surfaceName;
          if (p.pos.y < -0.6) return 'fell past';
        }
        return 'still falling';
      };
      assert.equal(land(-2.4), 'slot step', 'close to the wall he lands on the sliver of the step coming out');
      assert.equal(land(1.5), 'fell past', 'at the front, at the same moment, there is nothing under him');
      // Its edge is a ledge: caught, ridden as the step goes in, and knocked off by the wall at the slot.
      const hang = z => {
        at(8 + 1); // A is out for another second
        const position = new THREE.Vector3(-1.5 - 0.55, -1, z);
        p.respawn(l, true, false, { position, heading: new THREE.Vector3(1, 0, 0) });
        p.pos.copy(position); p.prevPos.copy(position); p.state = 'air'; p.grounded = false; p.vVel = -1;
        p.walkVelocity.set(2, 0, 0); p.lastVelX = 2; p.lastVelZ = 0;
        let caught = null;
        for (let i = 0; i < 240; i++) {
          p.step(dt, makeInput({}), l); l.update(dt);
          if (p.state === 'hang' && !caught) caught = p.pos.clone();
          if (caught && p.state !== 'hang') return { caught, off: p.pos.clone(), at: l.time - 10, gap: l.slotStepWallGap(0, p.pos) };
        }
        return { caught, off: null };
      };
      for (const z of [0, 2]) {
        const { caught, off, at: when, gap } = hang(z);
        assert.ok(caught && Math.abs(caught.z - z) < 0.05, `a slot step's edge is caught like a ledge (z ${z})`);
        assert.ok(off && when > 0 && when < 1 && off.z < -3 + 0.6 && gap >= 0.5 - 1e-6,
          `...the step going in carries the hang into the wall, which knocks it off (${when?.toFixed(2)} s into the slide, z ${off?.z.toFixed(2)})`);
      }
    } finally { l.dispose(); }
  }
  console.log('timed steps: exact handovers, ghosts in every variant, no torches, and slot steps that leave a sliver by the wall');
});
