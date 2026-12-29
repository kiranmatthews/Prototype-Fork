// Deadwater Cup (Grey Box): its data, its ground, its lines and everything in it that breaks, without a browser.
//
//   npm run check:deadwater-cup-greybox                     everything (some minutes)
//   node tools/test-deadwater-cup-greybox.mjs --data         only what is measured
//   node tools/test-deadwater-cup-greybox.mjs --breaks       only what gives way, moves and hurts: a rider is put on each of them
//   node tools/test-deadwater-cup-greybox.mjs --lines "ninth arm,serpent" --tell     these lines, and where he went
//   node tools/test-deadwater-cup-greybox.mjs --district bite                         the lines of one district (or `all`)
//   ... --film /tmp/film.json 1.5                              and what the chase camera saw every 1.5 seconds: [{ name, eye, target, fov }]
//
// The lines of the whole park are in tools/deadwater-cup-lines/main.mjs, each district's own beside it. They are ridden by a scripted player on the real Player and Level: a line passes when he keeps
// to it from end to end, stays on his board and does not fall, and a grind takes him where he asks for one. The park: docs/DEADWATER_CUP_PARK.md.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { checkToonPark, levelData } from './check-toon-park.mjs';
import { frames, ride, rideLine, tell, withPark } from './park-rider.mjs';
import { packLibrary } from '../src/levelLibraryText.ts';

const ID = 'deadwater-cup-greybox', args = process.argv.slice(2), value = name => args.includes(name) ? args[args.indexOf(name) + 1] : null, only = value('--lines')?.toLowerCase().split(','), district = value('--district'), breaks = args.includes('--breaks'), whole = !only && !district && !breaks;
const folder = new URL('./deadwater-cup-lines/', import.meta.url), names = readdirSync(folder).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)), sets = new Map();
for (const name of names) sets.set(name, (await import(new URL(`${name}.mjs`, folder).href)).LINES);
const ridden = [...sets].filter(([name]) => district ? district === 'all' || name === district : only ? true : name === 'main').flatMap(([name, lines]) => lines.map(line => name === 'main' ? line : { ...line, name: `${name}: ${line.name}` })).filter(line => !only || only.some(part => line.name.toLowerCase().includes(part)));
const data = await levelData(ID), text = JSON.stringify(data), parts = data.components, problems = [], check = (ok, message) => { if (!ok) problems.push(message); };

if (whole) {
  // ---- what it is
  check(data.skatepark === true && data.toonPark?.look === 'deadwater', 'it is a skatepark in its own toon look');
  check(!data.shopifyPark && !data.shopifySet, 'it uses neither an archived park nor its set');
  // (a browser gives the whole site about 5.2 million characters. A library of edited levels that does not fit is kept packed, src/levelLibraryText.ts: this park must leave room for others in there)
  const packed = packLibrary(JSON.stringify([{ id: ID, name: data.name, data }])).length; check(packed < 1.2e6, `an edited copy of it takes ${(packed / 1e6).toFixed(2)} million characters of the browser's 5.2, packed`);
  for (const t of ['crate', 'enemy', 'gem', 'crystal', 'gate', 'checkpoint', 'bonusplatform', 'fruit', 'wumpa']) check(!parts.some(c => c.t === t), `a free park has no ${t}`);
  const sources = ['src/levels/deadwater-cup-park', 'src/levels/deadwater-cup-park/props', 'src/parkKit'].flatMap(dir => readdirSync(new URL(`../${dir}/`, import.meta.url)).filter(f => f.endsWith('.ts')).map(f => `${dir}/${f}`));
  for (const file of [...sources, 'src/deadwaterLook.ts']) check(!/shopify-park\/|skate\/assets\/|\.glb|\.webp|\.ktx2|\.png/.test(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')), `${file} names an asset file: everything here is drawn by code`);
  // (the owner: "Burnt long ago ... Not currently burning!")
  check(data.toonPark.burns?.length > 10 && data.toonPark.burns.every(b => b.length === 4), 'it is burnt, and nothing of it still glows');

  // ---- how it is built
  const { numbers, limits, lines, backs, coplanar, floating, traps, holes } = checkToonPark(data, {});
  check(!limits.length, `limits broken: ${limits.join('; ')}`);
  for (const [name, list] of Object.entries({ 'copings without a wall': lines.bare, 'trip wires on a bank': lines.trips, 'lips at an angle that behaves at random': lines.odd, 'copings over walls under a metre': lines.low, 'lines in the ground': lines.buried }))
    check(!list.length, `${name}: ${JSON.stringify(list.map(q => [q.name, q.p?.map(v => +v.toFixed(1))])).slice(0, 500)}`);
  const deep = traps.filter(q => q.area > 1.5); check(!deep.length, `places one cannot walk out of: ${JSON.stringify(deep).slice(0, 500)}`);
  check(!holes.length, `holes in the ground: ${JSON.stringify(holes).slice(0, 400)}`); check(!floating.length, `pieces that stand on nothing: ${JSON.stringify(floating).slice(0, 500)}`);
  // (far from every line a fault counts by how large it looks from the nearest: twice as far off it may be four times as large)
  const wide = (list, least) => list.filter(q => q.area > least * Math.max(1, q.off / 60) ** 2).map(q => `${q.name} ${q.area.toFixed(1)} m2 at (${q.at.map(v => v.toFixed(1)).join(', ')})`);
  check(!wide(coplanar, 1).length, `two surfaces in one plane (they flicker): ${wide(coplanar, 1).slice(0, 8).join('; ')}`); check(!wide(backs, 4).length, `surfaces seen from behind (nothing is drawn there): ${wide(backs, 4).slice(0, 8).join('; ')}`);
  console.log(`PARK ${parts.length} parts, ${(text.length / 1e6).toFixed(2)} MB`, JSON.stringify(numbers));
}

const film = args.includes('--film') ? args.slice(args.indexOf('--film') + 1) : null, seen = [];
if (!args.includes('--data')) await withPark(data, async park => {
  const { level, player, server, THREE } = park, sea = data.toonPark.water[0].y; park.film = !!film;
  if (whole) {
    // ---- what the game says to it
    const [{ normalizeCustomLevelData }, { toonPaintNames }] = await Promise.all(['/src/level.ts', '/src/toonPark.ts'].map(file => server.ssrLoadModule(file)));
    check(!!normalizeCustomLevelData(JSON.parse(text)), 'the level format refuses it: no edit of it could be kept');
    const paints = new Set(toonPaintNames(data.toonPark)), unknown = new Set(parts.filter(c => c.paint !== undefined && !paints.has(c.paint)).map(c => c.paint)); check(!unknown.size, `paints its look does not have: ${[...unknown].join(', ')}`);
    check(![...paints].some(name => /fire|smoke|ember|flame/.test(name)), 'its look has a paint that burns');
    // ---- where he starts: on the ground, on his board, at rest
    check(player.grounded && player.freeSkate, 'he starts on the ground and on his board');
    check(!!level.parkSurfaces && !!level.parkRideSources && !!level.meshCopings, 'the board has the park\'s rules: its ground, its copings and its water');
    const walls = new Set(parts.filter(c => c.vert).map(c => `${c.grp ?? 0}:${c.nm}`)), taken = new Set(level.groundMeshes.filter(mesh => mesh.userData.authoredVertMesh && !walls.has(mesh.name)).map(mesh => mesh.name));
    check(!taken.size, `bodies the board takes for a ride wall that are none (put them down with \`rock: true\`): ${[...taken].slice(0, 12).join(', ')}`);
  }
  for (const part of only ?? []) check(ridden.some(line => line.name.toLowerCase().includes(part)), `no line is called "${part}"`); if (!ridden.length) check(false, `no district is called "${district}"`);
  for (const line of breaks ? [] : ridden) {
    const run = rideLine(park, line); if (film) seen.push(...frames(run, Number(film[1]) || 1.5));
    if (args.includes('--tell') || !run.clean) console.log(tell(run)); else console.log(`LINE ${line.name}: clean, ${run.log.metres.toFixed(0)} m in ${run.log.seconds.toFixed(0)} s`);
    check(run.clean, `the line "${line.name}" is not clean`);
  }
  if (film) writeFileSync(film[0], JSON.stringify(seen));

  // ---- everything that gives way, falls or moves: a rider is put on it (or into it), and whatever it does with him, some seconds later he stands on ground he can get away from, or swims
  if (whole || breaks) {
    const wrecks = level.toonPark.wrecks, down = new THREE.Raycaster(), kinds = new Map(); down.ray.direction.set(0, -1, 0);
    check(!!wrecks && new Set(wrecks.things.map(t => t.rule.does)).size >= 6, 'too little of it gives way, moves or hurts');
    for (const thing of wrecks.things) {
      const { does } = thing.rule; kinds.set(does, (kinds.get(does) ?? 0) + 1); level.reset(true); const { box } = thing, mid = box.getCenter(new THREE.Vector3()); let pos = null;
      // (on its top where it has one; in the middle of the zone that sets it off; on the hole of a blowhole)
      if (does === 'topples') { const [x, y, z] = thing.rule.zone, at = new THREE.Vector3(x, y, z).applyQuaternion(thing.turn).add(thing.pivot); pos = [at.x, at.y, at.z]; }
      else if (does === 'blows') pos = [mid.x, box.max.y + .1, mid.z];
      else for (const [u, v] of [[.5, .5], [.3, .5], [.7, .5], [.5, .3], [.5, .7], [.2, .2], [.8, .8], [.2, .8], [.8, .2]]) { down.ray.origin.set(box.min.x + (box.max.x - box.min.x) * u, box.max.y + 1, box.min.z + (box.max.z - box.min.z) * v); const hit = thing.solid && down.intersectObject(thing.solid.mesh, false).find(h => h.face.normal.y > .6); if (hit) { pos = [hit.point.x, hit.point.y + .12, hit.point.z]; break; } }
      if (!pos) continue;
      const { rows, end } = ride(park, { pos, heading: [0, -1], seconds: 6, control: () => ({}) }), low = Math.min(...rows.map(q => q.y)), says = `${thing.name} (${does}) at (${pos.map(v => v.toFixed(0)).join(', ')})`;
      check(rows.every(q => Number.isFinite(q.x + q.y + q.z)), `${says}: he is nowhere`); check(low > sea - 6, `${says}: he falls out of the world, to ${low.toFixed(1)}`); check(!rows.some(q => q.dead), `${says}: it kills him`);
      if (does === 'gives') { check(thing.state !== 'whole', `${says}: it holds whoever stands on it`); check(!end.grounded || end.y < pos[1] - .2 || end.ground !== thing.solid.mesh.name, `${says}: he still stands on it`); }
      if (does === 'topples') check(thing.state === 'lying', `${says}: it does not come down (${thing.state})`);
      // and away from there: he walks and jumps in one direction after another until he has come 6 metres, or swims
      let away = Math.hypot(end.x - pos[0], end.z - pos[2]) > 12; for (let k = 0; k < 8 && !away; k++) { const a = k * 2.4, from = [player.pos.x, player.pos.z]; const go = ride(park, { seconds: 2.6, control: ({ t }) => ({ world: [Math.sin(a), Math.cos(a)], jump: t % 1.1 < .15 }) }); away = Math.hypot(go.end.x - from[0], go.end.z - from[1]) > 6; }
      check(away, `${says}: he does not get away from where it leaves him, (${[player.pos.x, player.pos.y, player.pos.z].map(v => v.toFixed(1)).join(', ')})`);
    }
    console.log(`BREAKS ${wrecks.things.length} things: ${[...kinds].map(([k, n]) => `${n} ${k}`).join(', ')}`); level.reset(true);
  }

  // ---- whoever falls into the sea gets out of it, at the beach and at the ruin
  if (whole) for (const [where, from, to, least] of [['the beach', [-70, sea - .1, -14], [-70, 40], sea + 1.2], ['the Slab', [34, sea - .1, -70], [20, -84], sea + 1.5]]) {
    const { end } = ride(park, { pos: from, onFoot: true, seconds: 14, stop: ({ row }) => row.grounded && row.y > least, control: ({ t, p }) => ({ world: [to[0] - p.pos.x, to[1] - p.pos.z], jump: t % 1.2 < .12 }) });
    check(end.grounded && end.y > least, `he does not get out of the sea at ${where}: he is at (${[end.x, end.y, end.z].map(v => v.toFixed(1)).join(', ')})`);
  }
}, ID);

if (problems.length) { console.error(problems.map(p => `  - ${p}`).join('\n')); assert.fail(`${problems.length} problem${problems.length > 1 ? 's' : ''} in the park`); }
console.log('DEADWATER CUP GREY BOX ok');
