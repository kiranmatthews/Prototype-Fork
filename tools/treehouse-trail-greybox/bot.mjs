// Plays Treehouse Trail (Grey Box) with the real Player and Level, by input alone.
//   node tools/treehouse-trail-greybox/bot.mjs              beach to gate in one unbroken run (about a minute),
//                                                           and whether an edge he can grind runs into a wall
//   node tools/treehouse-trail-greybox/bot.mjs s07 s10      what these sections promise: other lines, late and early
//                                                           jumps, climbing out, gaps nobody can cross on foot
//   node tools/treehouse-trail-greybox/bot.mjs --checks     the same for all of them (about 6 minutes; name a few
//                                                           sections in each of several terminals to be done sooner)
//   node tools/treehouse-trail-greybox/bot.mjs --beginner   every section twelve times by a clumsy player (about 3 minutes)
// It plays the JSON in src/levels. The route it follows is the one in route.mjs and sections/, so a section stops
// matching once its ground has been moved by hand; then only that section's results mean nothing. The look at the
// edges goes by the level as it is and stays right however much has been moved.
import { readFile } from 'node:fs/promises';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';
import { assemble } from './build.mjs';
import { ROUTE } from './route.mjs';
import { pilot, Miss } from './pilot.mjs';
import { camdir } from './camdir.mjs';

const args = process.argv.slice(2), only = args.filter(a => !a.startsWith('--')), beginner = args.includes('--beginner'), promises = only.length || args.includes('--checks');
const level = JSON.parse(await readFile(new URL('../../src/levels/treehouse-trail-greybox.json', import.meta.url), 'utf8'));
await assemble(); // some sections work out their line while they draw themselves
const sections = [];
for (const q of ROUTE) if (!q.test && q.id !== 'world' && (!only.length || only.includes(q.id))) sections.push({ ...q, ...await import(`./sections/${q.id}.mjs`) });
if (!sections.length) throw new Error(`No such section: ${only.join(' ')}`);
let wrong = 0;
const told = e => { if (!(e instanceof Miss)) throw e; return e.message; };

/** Beach to gate without stopping, every section's main line in order. */
function wholeRun(ctx) {
  const { p, l, THREE } = ctx, B = pilot(ctx), F = sections[0].frame; let last = 0;
  l.reset?.(true); p.respawn(l, true, false, { position: new THREE.Vector3(...level.spawn), heading: new THREE.Vector3(F.sin, 0, -F.cos) });
  try {
    for (const q of sections) { B.in(q.frame, q.id); if (!last) B.wait(20); q.run(B, ctx); console.log(q.name.padEnd(20), `${((B.frames - last) / 60).toFixed(1)} s`.padStart(8)); last = B.frames; }
    for (let i = 0; i < 240 && p.state !== 'finished'; i++) B.step(B.dir(1, 0));
    if (p.state !== 'finished') B.fail('did not reach the gate');
    console.log(`Through the gate in ${(B.frames / 60).toFixed(1)} s, ${p.totalDeaths} deaths`);
  } catch (e) { wrong++; console.log('STOPPED:', told(e)); }
}

/** A grind follows its edge wherever that goes, also through the wall of a higher block, and inside the block nothing holds him up. So no edge he can grind may run into one. */
function edges(ctx) {
  const { l, THREE } = ctx, sides = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), ray = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0), index = m => m?.userData.editorIdx, name = i => level.components[i]?.nm ?? 'a rail';
  const solids = l.groundMeshes.map(m => { m.updateWorldMatrix(true, false); const q = new THREE.Mesh(m.geometry, sides); q.matrixAutoUpdate = false; q.matrixWorld.copy(m.matrixWorld); return { q, i: index(m), box: new THREE.Box3().setFromObject(m) }; });
  const odd = (q, x, y, z) => { const hits = []; ray.set(new THREE.Vector3(x, y, z), up); q.raycast(ray, hits); const ys = hits.map(h => h.point.y).sort((a, b) => a - b); return ys.filter((v, i) => !i || v - ys[i - 1] > .002).length % 2; }; // inside a closed solid a line straight up leaves it an odd number of times
  const inside = (P, own) => solids.find(({ q, i, box }) => i !== own && box.containsPoint(P) && odd(q, P.x + .0013, P.y, P.z + .0021) + odd(q, P.x - .0017, P.y, P.z + .0011) + odd(q, P.x + .0007, P.y, P.z - .0019) > 1), found = new Map();
  for (const rail of l.surfaceEdgeRails) { const own = index(l.edgeSupport(rail)), n = Math.ceil(rail.totalLength / .1); for (let i = 0; i <= n; i++) { const P = rail.pointAt(rail.totalLength * i / n).clone(); P.y += .55; const into = inside(P, own); if (into) { found.set(`the edge of "${name(own)}" runs into "${name(into.i)}"`, P); break; } } }
  for (const [what, P] of found) { wrong++; console.log('WRONG', what, `near ${P.x.toFixed(1)} ${P.y.toFixed(1)} ${P.z.toFixed(1)}`); }
  if (!found.size) console.log(`None of the ${l.surfaceEdgeRails.length} edges he can grind runs into a wall`);
}

/** What each section promises: other lines, late and early jumps, climbing out. A name that starts with ! has to fail (a gap only the board can make, tried on foot). */
function checks(ctx) {
  for (const q of sections) for (const [name, play] of Object.entries(q.plays ?? {})) {
    const B = pilot(ctx), must = !name.startsWith('!'); B.in(q.frame, q.id); let why = null;
    try { play(B, ctx); } catch (e) { why = told(e); }
    const ok = must === !why; if (!ok) wrong++;
    console.log(ok ? 'ok   ' : 'WRONG', q.id, name.replace(/^!/, 'cannot: '), why && !ok ? `(${why})` : '');
  }
}

/** Take-offs up to 1.4 m early or 0.2 m late, a different error every time. */
function clumsy(ctx) {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, error = () => Math.max(-1.4, Math.min(.2, -.25 + (rnd() + rnd() + rnd() + rnd() - 2) * .77));
  for (const q of sections) {
    const missed = []; for (let i = 0; i < 12; i++) { const B = pilot(ctx, { sloppy: error }); B.in(q.frame, q.id); B.place(...(q.start ?? [1, 0, q.frame.h])); if (q.board) B.mount({ keep: true }); try { q.run(B, ctx); } catch (e) { told(e); missed.push(Math.round(B.f)); } }
    console.log(q.name.padEnd(20), `${12 - missed.length} of 12 clean`, missed.length ? `missed near ${[...new Set(missed)].join(', ')} m` : '');
  }
}

await withBlockworksRuntime(async runtime => {
  const ctx = camdir(runtime);
  if (beginner) return clumsy(ctx);
  if (promises) checks(ctx); else { edges(ctx); wholeRun(ctx); }
}, { source: () => level, levelId: 'treehouse-trail-greybox', maxFrames: 1e6, trace: false });
if (!beginner) console.log(wrong ? `\n${wrong} wrong` : '\nAll as intended');
process.exit(wrong ? 1 : 0);
