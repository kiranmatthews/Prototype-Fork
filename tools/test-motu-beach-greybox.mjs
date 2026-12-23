// Motu Beach Invitational (Grey Box): its data, its ground and its lines, without a browser.
//
//   npm run check:motu-greybox                      everything (about a minute)
//   node tools/test-motu-beach-greybox.mjs --data    only what is measured
//   node tools/test-motu-beach-greybox.mjs --lines Fire,River --tell    these lines, and where he went
//   ... --lines Fire --film /tmp/film.json 1.5      and what the chase camera saw every 1.5 seconds: [{ name, eye, target, fov }]
//
// The lines are named in tools/motu-beach-lines.mjs. They are ridden by a scripted player on the real Player and Level: a
// line passes when he keeps to it from end to end, stays on his board and does not fall.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { checkToonPark, levelData } from './check-toon-park.mjs';
import { LINES } from './motu-beach-lines.mjs';
import { frames, ride, rideLine, tell, withPark } from './park-rider.mjs';

const ID = 'motu-beach-invitational-greybox', args = process.argv.slice(2), only = args.includes('--lines') ? args[args.indexOf('--lines') + 1].split(',') : null;
const data = await levelData(ID), text = JSON.stringify(data), parts = data.components, problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };

if (!only) {
  // ---- what it is
  check(data.skatepark === true && data.toonPark?.look === 'motu-beach', 'it is a skatepark in its own toon look');
  check(!data.shopifyPark && !data.shopifySet, 'it uses neither an archived park nor its set');
  check(text.length < 6.5 * 1024 * 1024, `its data is ${(text.length / 1048576).toFixed(2)} MB: more than a level file may hold`);
  for (const t of ['crate', 'enemy', 'gem', 'crystal', 'gate', 'checkpoint', 'bonusplatform', 'fruit', 'wumpa']) check(!parts.some(c => c.t === t), `a free park has no ${t}`);
  // (the published park's crowd and festival attach to names that begin with its prefix)
  check(!parts.some(c => /^Motu \//.test(c.nm ?? '')), 'no part carries the published park\'s name prefix: its crowd would come');
  const own = ['src/levels/motu-beach-park', 'src/levels/motu-beach-park/props', 'src/parkKit'].flatMap(dir => readdirSync(new URL(`../${dir}/`, import.meta.url)).filter(f => f.endsWith('.ts')).map(f => `${dir}/${f}`));
  for (const file of [...own, 'src/motuBeachLook.ts', 'src/motuBeachPictures.ts']) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    check(!/shopify-park\/|skate\/assets\/|\.glb|\.webp|\.ktx2|\.png/.test(source), `${file} names an asset file: everything here is drawn by code`);
  }

  // ---- how it is built
  const { numbers, limits, lines, backs, coplanar, floating, traps, holes } = checkToonPark(data, {});
  check(!limits.length, `limits broken: ${limits.join('; ')}`);
  for (const [name, list] of Object.entries({ 'copings without a wall': lines.bare, 'trip wires on a bank': lines.trips, 'lips at an angle that behaves at random': lines.odd, 'copings over walls under a metre': lines.low, 'lines in the ground': lines.buried }))
    check(!list.length, `${name}: ${JSON.stringify(list).slice(0, 400)}`);
  check(!traps.length, `places one cannot walk out of: ${JSON.stringify(traps).slice(0, 400)}`);
  check(!holes.length, `holes in the ground: ${JSON.stringify(holes).slice(0, 400)}`);
  const loose = floating.filter(q => !/\/Smoke/.test(q.name)); // (smoke is the one thing that may hang in the air)
  check(!loose.length, `pieces that stand on nothing: ${JSON.stringify(loose).slice(0, 400)}`);
  void backs; void coplanar;
  console.log(`PARK ${parts.length} parts, ${(text.length / 1048576).toFixed(2)} MB`, JSON.stringify(numbers));
}

const film = args.includes('--film') ? args.slice(args.indexOf('--film') + 1) : null, seen = [];
if (!args.includes('--data')) await withPark(data, park => {
  const { level, player } = park; park.film = !!film;
  // ---- where he starts: on the ground, on his board, at rest
  check(player.grounded && player.freeSkate, 'he starts on the ground and on his board');
  check(!!level.parkSurfaces && !!level.parkRideSources && !!level.meshCopings, 'the board has the park\'s rules: its ground, its copings and its water');
  // (a hollow in the rock is measured as a wall to ride unless its part says it is rock, and stops a slow rider dead at its edge)
  const walls = new Set(parts.filter(c => c.vert).map(c => `${c.grp ?? 0}:${c.nm}`)), taken = new Set(level.groundMeshes.filter(mesh => mesh.userData.authoredVertMesh && !walls.has(mesh.name)).map(mesh => mesh.name));
  check(!taken.size, `bodies the board takes for a ride wall that are none (put them down with \`rock: true\`): ${[...taken].join(', ')}`);
  for (const line of LINES) {
    if (only && !only.some(name => line.name.toLowerCase().includes(name.toLowerCase()))) continue;
    const run = rideLine(park, line); if (film) seen.push(...frames(run, Number(film[1]) || 1.5));
    if (args.includes('--tell') || !run.clean) console.log(tell(run)); else console.log(`LINE ${line.name}: clean, ${run.log?.metres ?? '?'} m`);
    check(run.clean, `the line "${line.name}" is not clean`);
  }
  if (film) writeFileSync(film[0], JSON.stringify(seen));
  // ---- whoever falls into the sea swims to a beach and walks up it
  if (!only || only.includes('swim')) for (const [side, from, to] of [['west', [-125, -4.6, -20], [-94, -20]], ['east', [130, -4.6, 0], [98, 0]]]) {
    const { end } = ride(park, { pos: from, onFoot: true, seconds: 9, stop: ({ row }) => row.grounded && row.y > -2.5, control: ({ t, p }) => ({ world: [to[0] - p.pos.x, to[1] - p.pos.z], jump: t % 1.2 < .12 }) });
    check(end.grounded && end.y > -2.5, `he does not get out of the sea at the ${side} beach: he is at (${[end.x, end.y, end.z].map(v => v.toFixed(1)).join(', ')})`);
  }
  // ---- whoever gets under the land, or into the crater's fire, is taken back up
  if (!only || only.includes('swim')) for (const [name, pos] of [['under the terraces', [40, -1, 60]], ['under the court', [10, -3.6, -55]], ['in the fire', [-8, 24, 91]]]) {
    ride(park, { pos: [-13, 22.5, 78.2], speed: 0, seconds: .5 });
    const { end } = ride(park, { pos, air: true, seconds: 3 }); check(end.grounded && end.y > -3.5 && Math.hypot(end.x - pos[0], end.z - pos[2]) > 5, `${name} he is not taken back: he is at (${[end.x, end.y, end.z].map(v => v.toFixed(1)).join(', ')})`);
  }
}, ID);

if (problems.length) { console.error(problems.map(p => `  - ${p}`).join('\n')); assert.fail(`${problems.length} problem${problems.length > 1 ? 's' : ''} in the park`); }
console.log('MOTU BEACH GREY BOX ok');
