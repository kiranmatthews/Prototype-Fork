// Plays Treehouse Trail (Grey Box) with the real Player and Level, by input alone.
//   node tools/treehouse-trail-greybox/bot.mjs              beach to gate in one unbroken run (about a minute)
//   node tools/treehouse-trail-greybox/bot.mjs s07 s10      what these sections promise: other lines, late and early
//                                                           jumps, climbing out, gaps nobody can cross on foot
//   node tools/treehouse-trail-greybox/bot.mjs --checks     the same for all of them (about 6 minutes; name a few
//                                                           sections in each of several terminals to be done sooner)
//   node tools/treehouse-trail-greybox/bot.mjs --beginner   every section twelve times by a clumsy player (about 3 minutes)
// It plays the JSON in src/levels. The route it follows is the one in route.mjs and sections/, so a section stops
// matching once its ground has been moved by hand; then only that section's results mean nothing.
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
  if (promises) checks(ctx); else wholeRun(ctx);
}, { source: () => level, levelId: 'treehouse-trail-greybox', maxFrames: 1e6, trace: false });
if (!beginner) console.log(wrong ? `\n${wrong} wrong` : '\nAll as intended');
process.exit(wrong ? 1 : 0);
