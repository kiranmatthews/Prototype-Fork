import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as THREE from 'three';
import { createServer } from 'vite';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';

// King Tide's small bodies, without a screen: his groms and their hats, the logs, the throne, the coconuts and the rock.
//
// `rigs`: every grey body is bound where it was written, each point of it belongs to somebody, and its faces look outward.
// `acts`: every act of a grom's cut short by every other, at four moments of it: no number that is none; and wherever the fight can
// make that cut, nothing jumps.
// `soak`: the real groms on logs that bob, lean, sink and are kicked up, eight at a time: a foot that is down stays where it is on
// its log, nothing jumps. (All of them together ought to be stepped in under half a millisecond.)
// `props`: the logs through everything that happens to them; what is stood on is where the fight says; few draws; all given back.
// `fight`: the whole of the real fight, played to its end by tools/king-tide/pilot.mjs: nothing jumps in it, and every log lies exactly
// as the thing that is stood on does.
// What a step of it all costs is only told: on a busy machine it says more of that than of this. With --cost it has to be under what is said here.
//   node tools/king-tide/check-small.mjs [rigs,acts,soak,props,fight] [--cost]
const PARTS = ['rigs', 'acts', 'soak', 'props', 'fight'], cost = process.argv.includes('--cost'), only = process.argv.slice(2).find(a => !a.startsWith('--'))?.split(',') ?? PARTS;
assert.ok(only.every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);

const DT = 1 / 60, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const dice = seed => { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
/** How far a turn is from another (rad). (`acos` of nearly one is mostly noise.) */
const between = (a, b) => { const d = a.clone().invert().multiply(b); return 2 * Math.atan2(Math.hypot(d.x, d.y, d.z), Math.abs(d.w)); };
/** How far a joint may turn, and go, in a step; one that is flung round, or trodden flat, further. */
const MOST = { turn: .3, go: .3 }, FLUNG = new Set(['spun', 'yelp', 'gulped']), told = [];

// (there is nothing here to load a crate's sculpture from)
const { warn, error } = console; console.warn = (...a) => { if (!/Crate sculpt/.test(String(a[0]))) warn(...a); }; console.error = (...a) => { if (!/Crate sculpt/.test(String(a[0]))) error(...a); };
const server = await createServer({ appType: 'custom', logLevel: 'silent', cacheDir: join(tmpdir(), 'king-tide-small'), server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const load = file => server.ssrLoadModule(`/src/boss/${file}.ts`);
  const [{ KING, STOOL_NAMES }, { TideGromView, RIGS: BEASTS }, { TideProps, RIGS: THINGS }, { TideGroms }, { greyBody }, { rigPlan }, { BoneSet }] = await Promise.all([server.ssrLoadModule('/src/levels/king-tide.ts'), load('tideGromView'), load('tideProps'), load('tideGroms'), load('tideSkin'), load('tideProxy'), load('tideBones')]);

  const makeStools = () => [...KING.ring, [-22, -8], [22, -9]].map(([x, z], id) => ({ id, name: STOOL_NAMES[id], kind: 'log', r: KING.stool.r, tall: KING.stool.tall, at: V(x, KING.stool.out, z), tiltX: 0, tiltZ: 0, turn: id * 2.399 % (Math.PI * 2), rim: 'plain', heat: 0, arcs: 0, cracked: 0, state: 'whole', t: 0 }))
    .concat(Array.from({ length: 3 }, (_, i) => ({ id: 9 + i, name: `throne ${i + 1}`, kind: 'throne', r: KING.throne.r, tall: KING.throne.tall, at: V(KING.rock.x, KING.rock.top + KING.throne.tall * (i + 1), KING.rock.z), tiltX: 0, tiltZ: 0, turn: i, rim: 'plain', heat: 0, arcs: 0, cracked: 0, state: 'whole', t: 0 })));
  const makeScene = () => ({ time: 0, round: 1, king: {}, groms: Array.from({ length: 8 }, (_, id) => ({ id, kind: 'grom', act: 'off', t: 0, span: 1, serial: 0, at: V(), yaw: 0, heat: 0 })), stools: makeStools(), nuts: Array.from({ length: 3 }, (_, id) => ({ id, state: 'off', t: 0, at: V(), to: V(), spin: 0 })), waves: [], marks: [], events: [],
    water: { level: KING.sea.low, before: KING.sea.low, race: 0, deep: 0, fins: 0, front: null }, rider: { at: V(4.2, 1.6, 5.8), v: V(), alive: true, supported: true }, band: { state: 'off', at: V(), lean: 0, turn: 0 } });

  if (only.includes('rigs')) for (const spec of [...BEASTS, ...THINGS]) {
    const build = greyBody(spec), plan = rigPlan(spec), g = build.geometry(), P = g.getAttribute('position'), N = g.getAttribute('normal'), J = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), F = g.index.array, set = new BoneSet(plan), used = new Set(), p = V(), q = V();
    const mats = plan.table.map((_, i) => { const m = new THREE.Matrix4().compose(set.p[i], set.q[i], set.s[i]); return m.multiply(plan.inverses[i]); }); let off = 0;
    for (let i = 0; i < P.count; i++) {
      let sum = 0; q.set(0, 0, 0); const at = V().fromBufferAttribute(P, i);
      for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k), j = J.getComponent(i, k); if (w <= 0) continue; sum += w; used.add(plan.table[j].id); assert.ok(!['socket', 'root'].includes(plan.table[j].kind), `${spec.id}: ${plan.table[j].id} carries skin`); q.addScaledVector(p.copy(at).applyMatrix4(mats[j]), w); }
      assert.ok(Math.abs(sum - 1) < 1e-5, `${spec.id}: a point of ${sum}`); off = Math.max(off, q.distanceTo(at));
    }
    assert.ok(off < 1e-5, `${spec.id}: bound ${off} m from where it was written`);
    // Faces look the way their points say; and what they shut in is more than nothing.
    let whole = 0; const wrong = new Map(), piece = i => build.pieces.find(o => i >= o.from && i < o.to)?.part; const a = V(), b = V(), c = V(), n = V(); for (let i = 0; i < F.length; i += 3) { a.fromBufferAttribute(P, F[i]); b.fromBufferAttribute(P, F[i + 1]); c.fromBufferAttribute(P, F[i + 2]); whole += a.dot(p.crossVectors(b, c)) / 6; n.crossVectors(b.sub(a), c.sub(a)); if (n.length() < 1e-9) continue; q.set(0, 0, 0); for (let k = 0; k < 3; k++) q.add(p.fromBufferAttribute(N, F[i + k])); if (q.dot(n) < 0) wrong.set(piece(i), (wrong.get(piece(i)) ?? 0) + 1); }
    assert.deepEqual([...wrong], [], `${spec.id}: faces that look the other way`); assert.ok(whole > 0, `${spec.id}: inside out`);
    const idle = plan.table.filter(s => s.kind === 'vol' && !used.has(s.id)).map(s => s.id); assert.deepEqual(idle, [], `${spec.id}: nothing is on ${idle}`);
    assert.ok(build.triangles <= 4000, `${spec.id}: ${build.triangles} triangles`); told.push(`${spec.id}: ${plan.table.length} joints, ${build.triangles} triangles, bound to ${off.toExponential(1)} m`); set.dispose(); g.dispose();
  }

  /** Watches a body between steps. */
  class Watch {
    constructor() { this.turn = 0; this.go = 0; this.was = new Map(); }
    look(puppet, g, note, free = false) {
      const { set } = puppet.body, key = puppet.id, was = this.was.get(key); let bad = '';
      set.p.forEach((p, i) => { if (![p.x, p.y, p.z, set.q[i].x, set.q[i].w, set.s[i].x].every(Number.isFinite)) assert.fail(`${set.plan.table[i].id} is nowhere: ${note}`); });
      if (was && was.on && g.act !== 'off' && !free) set.p.forEach((p, i) => {
        const { id, kind } = set.plan.table[i]; if (kind === 'socket' || /^(eye|lid)_/.test(id)) return; // (eyes and lids flick)
        const turn = between(was.q[i], set.q[i]), go = V().copy(p).sub(g.at).distanceTo(V().copy(was.p[i]).sub(was.at)), most = FLUNG.has(g.act) ? .4 : MOST.turn, far = g.act === 'flat' || FLUNG.has(g.act) ? .42 : MOST.go;
        if (turn > this.turn) { this.turn = turn; this.turnIn = `${id} ${note}`; } if (go > this.go) { this.go = go; this.goIn = `${id} ${note}`; }
        if (turn > most || go > far) bad = `${id} turned ${turn.toFixed(2)} rad and went ${go.toFixed(2)} m: ${note}`;
      });
      this.was.set(key, { on: g.act !== 'off', at: g.at.clone(), p: set.p.map(p => p.clone()), q: set.q.map(q => q.clone()) });
      if (bad) assert.fail(`it jumps: ${bad}`);
    }
  }
  /** What may follow on what, before it is over. */
  const NEXT = { perch: 'hop', climb: 'idle tossed flat spun', idle: 'hop crouch tossed flat spun cheer heir gulped', hop: 'idle tossed flat spun yelp gulped cheer', crouch: 'lunge idle tossed flat spun cheer', lunge: 'dizzy tossed flat spun', dizzy: 'idle tossed flat spun cheer', tossed: 'flat spun', cheer: 'idle tossed flat spun', heir: '', gulped: '' };
  const SPAN = { perch: 2, climb: .95, idle: 1.2, hop: .95, crouch: .7, lunge: .5, dizzy: 1, tossed: .96, spun: 1.4, flat: .55, cheer: 1.4, gulped: .9, yelp: 1.2, heir: 2.7 };

  if (only.includes('acts')) {
    const view = new TideGromView(), scene = makeScene(), g = scene.groms[0], watch = new Watch(), acts = Object.keys(SPAN); let pairs = 0;
    const start = act => { g.act = act; g.t = 0; g.span = SPAN[act]; g.serial++; g.heat = act === 'lunge' ? 1 : 0; };
    const run = (act, seconds, note, free) => { for (let i = Math.round(seconds / DT); i > 0; i--) { g.t += DT; if (act === 'crouch') g.heat = Math.min(1, g.t / g.span); if (act === 'cheer') g.at.y = 1.6 + .3 * Math.abs(Math.sin(g.t * 7)); scene.time += DT; view.update(DT, scene); watch.look(view.pool[0], g, `${note} at ${g.t.toFixed(2)} s`, free); } };
    for (const kind of ['grom', 'urchin']) for (const from of acts) for (const to of acts) for (const part of [.12, .4, .7, .95]) {
      if (from === 'flat' || from === 'spun' || from === 'yelp') continue; // (nothing comes after those)
      g.act = 'off'; g.serial++; g.at.set(-.6, 1.6, .5); g.yaw = .3; g.kind = kind; view.update(DT, scene); watch.was.clear();
      start(from); run(from, SPAN[from] * part, from); g.at.y = Math.max(1.6, g.at.y); start(to); run(to, .5, `${from} ${part} > ${to}`, !NEXT[from].split(' ').includes(to)); pairs++;
    }
    told.push(`acts: ${pairs} cuts, at most ${watch.turn.toFixed(2)} rad (${watch.turnIn}) and ${watch.go.toFixed(3)} m (${watch.goIn}) in a step`); view.dispose();
  }

  if (only.includes('soak')) {
    const roll = dice(17), scene = makeScene(), groms = new TideGroms(5), view = new TideGromView(), watch = new Watch(); scene.groms = groms.states;
    const world = { stools: scene.stools, sand: 0, sea: KING.sea.low, rider: { at: scene.rider.at, v: scene.rider.v, alive: true, guarded: false }, hold: false, events: scene.events, taken: null }, dip = scene.stools.map(() => 0), to = dip.slice(), sole = V(), n = V(), up = V(), feet = new Map(), lie = Q(), seen = new Set();
    let slid = 0, pivots = 0, over = 0, stood = 0, spent = 0, steps = 0, late = 0, sent = 0, hash = 0;
    for (const flood of [false, true]) {
      groms.clear(); world.sand = flood ? null : 0; world.sea = scene.water.level = flood ? KING.sea.flood : KING.sea.low; view.cut(scene); feet.clear(); watch.was.clear();
      for (let i = 0; i < 100 * 60; i++) {
        scene.time += DT; scene.events.length = 0; const t = scene.time;
        if (roll() < .012) { const k = Math.floor(roll() * 7); to[k] = roll() < .5 ? -.9 : 1.3; if (to[k] < 0) groms.toss(k); }
        for (const s of scene.stools.slice(0, 9)) { const k = s.id; dip[k] += THREE.MathUtils.clamp(to[k] - dip[k], -7 * DT, 9 * DT); if (Math.abs(dip[k] - to[k]) < .01) to[k] = 0; if (k > 6) { s.state = 'away'; continue; } s.at.y = Math.max(0, world.sea) + KING.stool.out - dip[k] + .06 * Math.sin(t * 1.7 + k); s.tiltX = .09 * Math.sin(t * 1.3 + k * 2); s.tiltZ = .09 * Math.cos(t * 1.1 + k); }
        const a = t * .35, { rider } = scene; rider.at.set(Math.sin(a) * 6.5, Math.max(0, world.sea) + KING.stool.out, Math.cos(a * 1.3) * 5);
        if (groms.states.filter(g => g.act !== 'off').length < 7 && roll() < .06) groms.send(sent++ % 3 ? 'grom' : 'urchin', Math.floor(roll() * 7));
        const { pool } = groms; for (const g of pool) if (['idle', 'dizzy', 'climb'].includes(g.act) && roll() < .0009) roll() < .5 ? g.flatten(groms.f) : g.fling('spun', 14, 12, 6);
        groms.update(DT, world); const from = performance.now(); view.update(DT, scene); const took = performance.now() - from; if (steps++ > 900) { spent += took; if (took > 2) late++; }
        for (const [k, p] of view.pool.entries()) {
          const g = scene.groms[k]; if (g.act === 'off') { watch.was.delete(p.id); feet.delete(k); continue; } seen.add(g.act); watch.look(p, g, `${g.act} at ${g.t.toFixed(2)} s, ${scene.time.toFixed(2)} s in`); hash = (hash * 31 + p.body.set.p[5].x * 1e4) % 1e9;
          for (const S of ['l', 'r']) {
            const f = p.body.feet[S], { ground } = p, key = `${k}${S}`; if (!f.down || f.step < 1 || f.slip.lengthSq() > 1e-8 || ground.stool < 0) { feet.delete(key); continue; }
            // Its sole in the log's own frame: the same place as a step ago, and on the wood.
            const { set } = p.body; set.socket(`socket_sole_${S}`, sole); lie.copy(ground.turn).invert(); n.copy(sole).sub(ground.at).applyQuaternion(lie); const ankle = V().copy(f.ankle).sub(ground.at).applyQuaternion(lie), was = feet.get(key), slack = g.slack?.length() ?? 0;
            if (was && was.stool === ground.stool && slack < 1e-3) { const d = Math.hypot(n.x - was.x, n.z - was.z); if (d > slid) slid = d; over = Math.max(over, Math.abs(n.y)); stood++; const turned = Math.hypot(ankle.x - was.ax, ankle.z - was.az); pivots = Math.max(pivots, turned); assert.ok(turned < 1e-4 && d < .006, `a foot slides ${(d * 1000).toFixed(2)} mm (its ankle ${(turned * 1000).toFixed(2)}): ${g.act} at ${g.t.toFixed(2)}`); assert.ok(Math.abs(n.y) < .012 || g.act === 'hop' || g.act === 'climb', `a foot ${n.y.toFixed(3)} m over the wood: ${g.act} at ${g.t.toFixed(2)}`); }
            feet.set(key, { stool: ground.stool, x: n.x, z: n.z, ax: ankle.x, az: ankle.z });
          }
        }
        if (i % 5 === 0) view.present(roll(), scene);
      }
    }
    const mean = spent / (steps - 900); if (cost) assert.ok(mean < .5, `a step takes ${mean.toFixed(2)} ms`);
    told.push(`soak: ${steps} steps, ${sent} sent, acts seen ${[...seen].join(' ')}; feet down ${stood} steps, an ankle slid at most ${(pivots * 1000).toFixed(4)} mm and a sole ${(slid * 1000).toFixed(2)} mm in a step, off the wood at most ${(over * 1000).toFixed(1)} mm; at most ${watch.turn.toFixed(2)} rad (${watch.turnIn}), ${watch.go.toFixed(3)} m (${watch.goIn}); ${mean.toFixed(3)} ms a step, ${late} over 2 ms; sum ${hash.toFixed(0)}`);
    view.dispose();
  }

  if (only.includes('props')) {
    const parts = [new TideProps(), new TideGromView()], [props] = parts, scene = makeScene(), roll = dice(3), top = V(), given = new Set(), owed = new Set(); let draws = 0, most = 0, triangles = 0, spent = 0, steps = 0;
    for (const part of parts) part.root.traverse(o => { if (!o.isMesh) return; draws++; for (const what of [o.geometry, o.material].flat()) if (!owed.has(what)) { owed.add(what); what.addEventListener('dispose', () => given.add(what)); } });
    // Each of four pooled nets has a web and a float. Its log is hidden while it is up.
    const beds = props.nets.beds;
    assert.equal(beds.length, 4);
    assert.ok(beds.every(b => b.net.mesh.geometry === beds[0].net.mesh.geometry), 'all four webs share the braid');
    let netTriangles = 0;
    beds[0].net.group.traverse(o => { if (o.isMesh) netTriangles += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; });
    assert.ok(netTriangles <= 30000, `fishing net with its float: ${netTriangles} triangles`);
    assert.ok(draws <= 54 + 2 * beds.length, `${draws} meshes`); for (const p of parts) p.cut(scene);
    const shown = () => { let n = 0, tris = 0; for (const p of parts) p.root.traverseVisible(o => { if (!o.isMesh || o.geometry.instanceCount === 0) return; n += [o.material].flat().filter(m => m.visible).length; tris += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; }); most = Math.max(most, n); triangles = Math.max(triangles, tris); };
    const kinds = ['plain', 'danger', 'chance', 'call'], acts = Object.keys(SPAN);
    for (let i = 0; i < 60 * 60; i++) {
      scene.time += DT; scene.water.level = scene.time < 20 ? KING.sea.low : scene.time < 40 ? KING.sea.flood : KING.sea.race; scene.water.deep = scene.time < 20 ? 0 : 1;
      for (const s of scene.stools) {
        s.t += DT; if (roll() < .004) { s.state = ['whole', 'broken', 'flying', 'away'][s.kind === 'log' ? Math.floor(roll() * 2) : Math.floor(roll() * 4)]; s.t = 0; } if (roll() < .02) s.rim = kinds[Math.floor(roll() * 4)]; s.heat = roll(); s.arcs = s.id % 5 === 0 ? 1 : 0; s.cracked = roll() < .5 ? 0 : s.cracked;
        s.bounce = scene.time >= 40 && s.state === 'whole' && s.id > 0 && s.id < 9 && s.id % 2 === 0 ? KING.nets[s.id < 5 ? 'near' : 'far'] : 0;
        if (s.kind === 'log') { s.at.y = Math.max(0, scene.water.level) + KING.stool.out + .4 * Math.sin(scene.time * 2 + s.id); if (s.state !== 'flying') { s.tiltX = .15 * Math.sin(scene.time + s.id); s.tiltZ = .15 * Math.cos(scene.time * 1.3 + s.id); } }
        else if (s.state === 'flying') { s.at.x += .2; s.tiltZ -= .07; } else { s.at.x = 0; s.tiltZ = 0; }
      }
      for (const n of scene.nuts) { n.t += DT; n.spin += .15; if (n.state === 'off' && roll() < .02) { n.state = 'held'; n.t = 0; n.at.set(0, 14, -14); n.to.set(3, 4.6, 0); } else if (n.state === 'held' && n.t > .5) { n.state = 'air'; n.t = 0; } else if (n.state === 'air') { n.at.lerpVectors(V(0, 14, -14), n.to, Math.min(1, n.t)); if (n.t >= 1) { n.state = 'burst'; n.t = 0; } } else if (n.state === 'burst' && n.t > .8) n.state = 'off'; }
      for (const g of scene.groms) { g.t += DT; if (g.act === 'off' || g.t > g.span) { g.act = acts[Math.floor(roll() * acts.length)]; g.t = 0; g.span = SPAN[g.act]; g.serial++; g.kind = roll() < .5 ? 'grom' : 'urchin'; g.at.copy(scene.stools[g.id % 7].at); } g.heat = g.act === 'crouch' ? g.t / g.span : g.act === 'lunge' ? 1 : 0; }
      const from = performance.now(); props.update(DT, scene); spent += performance.now() - from; steps++; parts[1].update(DT, scene); const alpha = roll(); for (const p of parts) p.present(alpha, scene); shown();
      for (const [k, l] of props.logs.entries()) {
        const s = scene.stools[k], { set } = l.thing; if (!l.thing.shown) continue; set.p.forEach((p, j) => assert.ok(Number.isFinite(p.x + p.y + p.z + set.q[j].w + set.s[j].x), `log ${k} is nowhere: ${s.state}`));
        if (s.state !== 'whole') continue; // (the middle of its top, by the first of its pieces)
        const j = 1, home = l.thing.pieces[0].home; top.set(0, -home.y, 0).multiply(set.s[j]).applyQuaternion(l.thing.pieces[0].way); top.add(set.p[j]).sub(s.at).applyQuaternion(l.thing.pieces[0].way.clone().invert());
        assert.ok(Math.abs(top.y) < 1e-6, `log ${k}: its top is ${top.y} m from where he stands`);
      }
    }
    for (const p of parts) p.dispose(); for (const p of parts) assert.equal(p.root.parent, null); const kept = [...owed].filter(o => !given.has(o)); assert.deepEqual(kept.map(o => o.name || o.type), [], 'not given back');
    assert.ok(most <= 50, `${most} draws`); // (eight for the beach, and two for each log in pieces)
     told.push(`props: ${draws} meshes, at most ${most} drawn at once and ${Math.round(triangles)} triangles, ${(spent / steps).toFixed(3)} ms a step, ${owed.size} geometries and materials given back`);
  }

  if (only.includes('fight')) await withBlockworksRuntime(async ({ p, l, tick, server: own }) => {
    const { makePilot } = await import('./pilot.mjs'), [{ TideGromView: View }, { TideProps: Props }] = await Promise.all(['tideGromView', 'tideProps'].map(file => own.ssrLoadModule(`/src/boss/${file}.ts`)));
    const { boss } = l, { scene } = boss, view = new View(), props = new Props(), watch = new Watch(), pilot = makePilot({}), up = V(), way = Q(), seen = {}, wrong = []; let off = 0, turned = 0, most = 0, leaps = 0, frames = 0;
    boss.parts.push(props, view); for (const part of [props, view]) part.cut(scene);
    for (; frames < 420 * 60 && !boss.canFinish; frames++) {
      tick(pilot(p, boss.diagnostics)); props.present(frames % 7 / 7, scene); view.present(frames % 7 / 7, scene);
      for (const [k, body] of view.pool.entries()) { const g = scene.groms[k]; if (g.act !== 'off') seen[g.act] = (seen[g.act] ?? 0) + 1; watch.look(body, g, `${g.act} at ${g.t.toFixed(2)} s, ${(frames / 60).toFixed(2)} s in (${boss.beat})`); if (g.act !== 'off') most = Math.max(most, view.pool.filter(o => o.shown).length); }
      for (const [k, body] of props.logs.entries()) {
        const s = scene.stools[k], { mesh } = boss.stools.all[k]; if (s.state !== 'whole' || !mesh) continue; const { set } = body.thing;
        if (s.bounce) {
          const { net } = props.nets.beds.find(b => b.id === k), light = props.lights[k], a = frames % 7 / 7;
          assert.ok(!body.thing.shown && net.group.visible, 'the web replaces the timber top');
          off = Math.max(off, net.group.position.distanceTo(up.lerpVectors(light.atWas, light.at, a)));
          turned = Math.max(turned, net.group.quaternion.angleTo(way.slerpQuaternions(light.wayWas, light.way, a)));
          continue;
        }
        // The solid log hangs from the middle of its top too. (A mover goes to where it is put in the level's own next step: ask where that is.)
        up.set(0, s.tall / 2, 0).applyQuaternion(way.setFromEuler(mesh.rotation)).add(boss.stools.all[k].mover.base); off = Math.max(off, up.distanceTo(set.p[0])); up.set(0, 1, 0).applyQuaternion(way); turned = Math.max(turned, up.angleTo(V(0, 1, 0).applyQuaternion(set.q[0]))); set.p.forEach((o, i) => assert.ok(Number.isFinite(o.x + o.y + o.z + set.q[i].w + set.s[i].x)));
      }
    }
    assert.ok(boss.canFinish, `the pilot does not get to the end of it: ${boss.beat}`); assert.ok(off < 1e-4 && turned < 1e-3, `a log is drawn ${off} m and ${turned} rad from where it is`);
    told.push(`fight: ${(frames / 60).toFixed(0)} s, ${p.totalDeaths} deaths, ${most} groms at once, steps of ${Object.entries(seen).map(o => o.join(' ')).join(', ')}; at most ${watch.turn.toFixed(2)} rad (${watch.turnIn}), ${watch.go.toFixed(3)} m (${watch.goIn}); logs within ${off.toExponential(1)} m and ${turned.toExponential(1)} rad`);
    l.dispose();
  }, { levelId: 'king-tide', modulePath: '/src/levels/king-tide.ts', source: m => m.KING_TIDE_LEVEL, maxFrames: 1e6 });
  console.log(told.join('\n')); console.log('small bodies: ok');
} finally { await server.close(); }
