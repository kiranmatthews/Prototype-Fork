// Rides the course with the real Player and Level, through the pad alone.
//   node tools/carlisle-coast-greybox/play.mjs                  the level file, every section from its own checkpoint
//   ... --chain                 in one go, from the start to the gate
//   ... --draft                 the drawing as it stands now, before it is written
//   ... --only=foam,scissor     these sections (with --chain in one go)
//   ... --boxes [--left]        with everything off the way; and what is still standing at the end
//   ... --crystal            by the way that leads to the crystal, in the section that has it
//   ... --late=8                every button eight steps late
//   ... --clock=2.5 | --clocks  started at another point of the machines' round | at eight of them
//   ... --hold | --board        Jump held on every net | on the board from each start
//   ... --events                every landing, throw and box (--trace=600,900: every step between those two)
//   ... --hands=12              twelve ordinary pairs of hands (late, unsteady, half of them on the keyboard): how many get through at the first try
//   ... --patterns              stick only forward, and Jump held on some of the nets and not on others: every combination of the first four throws
//   ... --clueless=6            six people who have no idea, a minute each: is there a place they cannot get out of?
//   ... --watch                 with the stopwatch running, as in a time trial: numbered boxes stop it for a while
//   ... --rhythm                how often something happens to him, and the longest pauses
//   ... --log=/tmp/x.json       the pad step by step, to play it back in the browser
import { readFileSync, writeFileSync } from 'node:fs';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';
import * as parts from './course-parts.mjs';

process.env.GAMEPLAY_ANIMATION_SCHEME ??= 'D'; // the body the player gets: what touches a box follows its pose
const args = process.argv.slice(2), has = k => args.includes('--' + k), opt = (k, d) => args.find(q => q.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const only = opt('only')?.split(','), drawn = parts.build({ only: has('draft') ? only : undefined, scenery: false });
const data = has('draft') ? JSON.parse(JSON.stringify(drawn.data)) : JSON.parse(readFileSync(new URL('../../src/levels/carlisle-coast-greybox.json', import.meta.url), 'utf8'));
const options = { only, chain: has('chain'), boxes: has('boxes'), crystal: has('crystal'), left: has('left'), late: Number(opt('late', 0)), hold: has('hold'), board: has('board'), events: has('events'), full: has('full'), rhythm: has('rhythm'), watch: has('watch'), trace: opt('trace')?.split(',').map(Number) }, lost = Number(opt('clueless', 0)), hands = Number(opt('hands', 0)), clocks = lost ? Array(lost).fill(0) : has('clocks') ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => i * 1.13) : [Number(opt('clock', 0))];
const warn = console.warn; console.warn = (...a) => { if (!/could not load|sculpt/.test(String(a[0]))) warn(...a); };
let failed = 0;
await withSkateRuntime(async env => {
  const { normalizeCustomLevelData } = await env.server.ssrLoadModule('/src/level.ts'), { player: p } = env;
  if (!normalizeCustomLevelData(structuredClone(data))) { console.log('REFUSED by the level check'); failed++; }
  p.enterLevel('carlisle-coast-greybox'); p.competitionMode = false; p.endlessDeaths = true; env.scene.updateMatrixWorld(true);
  if (has('patterns')) {
    const tally = new Map(); for (let bits = 0; bits < 16; bits++) for (const r of parts.trial({ ...env, makeInput }, { ...parts, marks: drawn.course.marks }, { ...options, pattern: bits, say: t => console.log(t.slice(0, 200)) })) { const t = tally.get(r.id) ?? tally.set(r.id, [0, 0]).get(r.id); t[1]++; if (r.ok) t[0]++; }
    for (const [id, [ok, n]] of tally) console.log(`${id}: ${ok} of ${n} combinations come through with the stick only forward`); return;
  }
  if (hands) { // every section from its own checkpoint, or the whole ride in one go with --chain
    const tally = new Map(); for (let seed = 1; seed <= hands; seed++) for (const r of parts.trial({ ...env, makeInput }, { ...parts, marks: drawn.course.marks }, { ...options, late: undefined, seed, say: t => { if (options.events || t.startsWith('FAIL')) console.log(t); } })) { const t = tally.get(r.id) ?? tally.set(r.id, { n: 0, ok: 0, time: 0, boxes: 0 }).get(r.id); t.n++; t.boxes += r.boxes; if (r.ok) { t.ok++; t.time += r.seconds; } }
    for (const [id, t] of tally) console.log(`${id}: ${t.ok} of ${t.n} ordinary hands through, ${(t.time / Math.max(1, t.ok)).toFixed(1)} s and ${(t.boxes / t.n).toFixed(1)} boxes on average`); return;
  }
  for (const [i, clock] of clocks.entries()) for (const r of parts.trial({ ...env, makeInput }, { ...parts, marks: drawn.course.marks }, { ...options, clock, ...(lost ? { clueless: i + 1 } : {}) })) { if (!r.ok) failed++; if (r.left?.length) console.log('left standing:', r.left.join(' | ')); if (r.passed?.length) console.log('checkpoints not touched:', r.passed.join(' | ')); if (opt('log')) writeFileSync(opt('log'), JSON.stringify(r.log)); }
}, { levelEntry: { id: 'carlisle-coast-greybox', name: data.name, data } });
process.exit(failed ? 1 : 0);
