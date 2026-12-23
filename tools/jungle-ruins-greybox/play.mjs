// Plays Jungle Ruins (Grey Box) with the real Player and Level, move by move, off the route its layout records.
//   node tools/jungle-ruins-greybox/play.mjs [place[,place]] [options]
//     --early=.5            how far before an edge he leaves it (m); without it .15, .5 and .85 are played in turn
//     --runs=6 --clumsy=1   that many players with an ordinary hand instead, each with other slips: which moves cost them something
//     --trace               where he is and what he presses, ten times a second
//     --check               no play: loose crates, faces that flicker, wall tops within reach, names and sizes
// A move that fails is told, and he is put down at its end to go on, so one run tries the whole course. Places are the files in places/.
import * as THREE from 'three';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';
import { audit } from './audit.mjs';
import { makePlayer, playRoute } from './bot.mjs';
import { buildLayout } from './layout.mjs';

const args = process.argv.slice(2), only = args[0] && !args[0].startsWith('--') ? args[0].split(',') : null, flag = k => args.includes(`--${k}`);
const num = k => { const a = args.find(q => q.startsWith(`--${k}=`)); return a ? Number(a.slice(k.length + 3)) : undefined; };
const { data, course } = await buildLayout({ only, loose: !!only }); let bad = 0;
if (flag('check')) {
  const found = audit(data.components, { only: only ? new Set(course.sections.map((s, i) => only.includes(s.id) ? 100 + i : -1)) : null }); bad = found.length;
  for (const line of found) console.log(line);
  console.log(`${bad ? `${bad} to look at` : 'clean'} · ${data.components.length} components${only ? '' : ` · ${course.length().toFixed(0)} m of course`}`); process.exit(bad ? 1 : 0);
}
// no models are loaded here, and the game says so for every crate
for (const k of ['warn', 'error']) { const say = console[k].bind(console); console[k] = (...a) => { if (!/could not load|HttpError|failed to parse url|GLB/i.test(a.map(String).join(' '))) say(...a); }; }
await withSkateRuntime(async ({ server, level: stock, CONST }) => {
  stock.dispose(); const { Level } = await server.ssrLoadModule('/src/level.ts'), { Player } = await server.ssrLoadModule('/src/player.ts'), engine = { THREE, Level, Player, CONST };
  if (num('runs')) {
    const runs = num('runs'), route = course.route.filter(m => !only || only.includes(m.in)), fails = new Map(); let seconds = 0;
    for (let run = 0; run < runs; run++) {
      const bot = makePlayer(engine, data, { log: () => {}, clumsy: num('clumsy') ?? 1, seed: run + 1 });
      if (only) { const s = course.sections.find(q => q.id === only[0]); bot.place(s.start, s.heading); }
      const r = bot.play(route); seconds += r.seconds; for (const line of r.lines) { const k = line.replace(/; he is at.*/, ''); fails.set(k, (fails.get(k) ?? 0) + 1); } bot.dispose();
    }
    console.log(`${runs} players, ${route.length} moves each, ${[...fails.values()].reduce((a, n) => a + n, 0)} mistakes that cost something, ${(seconds / runs).toFixed(0)} s on average`);
    for (const [k, n] of [...fails].sort((a, b) => b[1] - a[1])) console.log(`  ${n} of ${runs}  ${k}`); return;
  }
  for (const early of num('early') !== undefined ? [num('early')] : [.15, .5, .85]) {
    const r = await playRoute(engine, course, data, { only, early, trace: flag('trace') }); bad += r.failed;
    console.log(`leaving ${early} m before the edge: ${r.moves} moves, ${r.failed} failed, ${r.seconds} s`, JSON.stringify(r.times));
  }
});
process.exit(bad ? 1 : 0);
