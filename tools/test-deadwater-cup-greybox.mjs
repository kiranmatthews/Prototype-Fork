// Deadwater Cup (Grey Box): its data, its ground, its lines and everything in it that breaks, without a browser.
//
//   npm run check:deadwater-cup-greybox                     everything (some minutes)
//   node tools/test-deadwater-cup-greybox.mjs --data         only what is measured
//   node tools/test-deadwater-cup-greybox.mjs --breaks       only what gives way, moves and hurts: a rider is put on each of them, or sent into it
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
  for (const file of [...sources, 'src/deadwaterLook.ts', 'src/toonWrecks.ts', 'src/toonSurface.ts']) check(!/shopify-park\/|skate\/assets\/|\.glb|\.webp|\.ktx2|\.png/.test(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')), `${file} names an asset file: everything here is drawn by code`);
  // (the owner: "Burnt long ago ... Not currently burning!")
  check(data.toonPark.burns?.length > 10, 'it is burnt');

  // ---- how it is built
  const { numbers, limits, lines, backs, coplanar, floating, traps, holes } = checkToonPark(data, {});
  check(!limits.length, `limits broken: ${limits.join('; ')}`);
  // What is meant. The coaster's guard boards come down on to its track beside every door and before the rotten spans, the two bars of the finals' run-up come up out of its boards, the banana train's edge out of the sand,
  // and the duck shoot's western edge goes down over its nose to where the gangway's railing begins: a metre or two each, laid so that one rolls on to them. The coping round the mast ends where its wall does.
  const MEANT = [/^Serpent\/Serpent, (left|right) edge/, /^Sea Circus\/Run-up rail/, /^Banana train\/Banana train$/, /^Midway\/Long counter, left/, /^Circuit\/Coping 2$/], strange = list => list.filter(q => !MEANT.some(m => m.test(q.name)));
  for (const [name, list] of Object.entries({ 'copings without a wall': lines.bare, 'trip wires on a bank': lines.trips, 'lips at an angle that behaves at random': lines.odd, 'copings over walls under a metre': lines.low, 'lines in the ground': lines.buried }))
    check(!strange(list).length, `${name}: ${JSON.stringify(strange(list).map(q => [q.name, q.at?.map(v => +v.toFixed(1))])).slice(0, 500)}`);
  const deep = traps.filter(q => q.area > 1.5); check(!deep.length, `places one cannot walk out of: ${JSON.stringify(deep).slice(0, 500)}`);
  check(!holes.length, `holes in the ground: ${JSON.stringify(holes).slice(0, 400)}`);
  // (the town, the coast and the horizon are only looked at, from far off. The rest that is listed was looked at from where a rider's eyes are, and is right: lids lie round the serpent's eyes and its uvula hangs in its
  // mouth, rags hang from the ship's yard and hoods stand out over her lanterns and gun ports, and whatever is painted on something lies two centimetres off it. Of all these a rider never sees the back)
  const FAR = /^(Town|Coast|Horizon)\//, near = (list, good) => list.filter(q => !FAR.test(q.name) && !good.some(m => m.test(q.name))), HANGS = [/^Serpent head\/Serpent (lid|uvula|scales)/, /^Dutchman\/(Rags|Stern lanterns|Stairs)/, /^Ballroom\/The clam has a face/, /\/Lettering /], TURNED = [/^Dutchman\/(Hull \d|Stairs|Caps)/, /^Ballroom\/(The clam has a face|Arch back)/, /^Skyway\/Gondola inside/, /^Serpent head\/Serpent scales/];
  check(!near(floating, HANGS).length, `pieces that stand on nothing: ${JSON.stringify(near(floating, HANGS).map(q => [q.name, q.at.map(v => +v.toFixed(1)), +q.gap?.toFixed(1), +q.area.toFixed(1)])).slice(0, 2500)}`);
  // (far from every line a fault counts by how large it looks from the nearest: twice as far off it may be four times as large)
  const wide = (list, least) => list.filter(q => q.area > least * Math.max(1, q.off / 60) ** 2).map(q => `${q.name} ${q.area.toFixed(1)} m2 at (${q.at.map(v => v.toFixed(1)).join(', ')})`);
  check(!wide(coplanar, 1).length, `two surfaces in one plane (they flicker): ${wide(coplanar, 1).slice(0, 8).join('; ')}`); const behind = wide(near(backs, TURNED), 4); check(!behind.length, `surfaces seen from behind (nothing is drawn there): ${behind.slice(0, 24).join('; ')}`);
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
    // (the storm drain's rounded banks are ridden: a wall is what they are to the board, up to where they stand upright)
    const walls = new Set(parts.filter(c => c.vert).map(c => `${c.grp ?? 0}:${c.nm}`)), taken = new Set(level.groundMeshes.filter(mesh => mesh.userData.authoredVertMesh && !walls.has(mesh.name) && !/:Drain$/.test(mesh.name)).map(mesh => mesh.name));
    check(!taken.size, `bodies the board takes for a ride wall that are none (put them down with \`rock: true\`): ${[...taken].slice(0, 12).join(', ')}`);
  }
  for (const part of only ?? []) check(ridden.some(line => line.name.toLowerCase().includes(part)), `no line is called "${part}"`); if (district && !ridden.length) check(false, `no district is called "${district}"`);
  for (const line of breaks ? [] : ridden) {
    const run = rideLine(park, line); if (film) seen.push(...frames(run, Number(film[1]) || 1.5));
    if (args.includes('--tell') || !run.clean) console.log(tell(run)); else console.log(`LINE ${line.name}: clean, ${run.log.metres.toFixed(0)} m in ${run.log.seconds.toFixed(0)} s`);
    check(run.clean, `the line "${line.name}" is not clean`);
  }
  if (film) writeFileSync(film[0], JSON.stringify(seen));

  // ---- everything that gives way, falls or moves: a rider is put on it (or into it), and whatever it does with him, some seconds later he stands on ground he can get away from, or swims
  if (whole || breaks) {
    const wrecks = level.toonPark.wrecks, down = new THREE.Raycaster(), kinds = new Map(), left = [], V = THREE.Vector3; down.ray.direction.set(0, -1, 0); let tried = 0;
    check(!!wrecks && new Set(wrecks.things.map(t => t.rule.does)).size >= 6, 'too little of it gives way, moves or hurts');
    const floor = (x, y, z) => { down.ray.origin.set(x, y, z); return down.intersectObjects(level.groundMeshes, false).find(h => !h.object.userData.outOfBounds) ?? null; };
    /** Does it burst when he comes at it a little faster than it wants, over the ground or, where it hangs, through the air? From whichever side there is room. */
    const bursts = thing => {
      const { box, rule } = thing, mid = box.getCenter(new V()), size = box.getSize(new V()), speed = (rule.speed ?? 7) + 1.5, ways = size.x < size.z ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 1], [0, -1], [1, 0], [-1, 0]];
      for (const air of [false, true]) for (const [x, z] of ways) for (const off of [5, 3.4]) {
        const half = (Math.abs(x) * size.x + Math.abs(z) * size.z) / 2, at = [mid.x - x * (half + off), 0, mid.z - z * (half + off)], on = air ? null : floor(at[0], box.min.y + 1.6, at[2]); if (!air && !(on?.distance < 3.2)) continue; at[1] = air ? mid.y + (air && size.y < 3 ? 0 : -.6) : on.point.y + .05;
        level.reset(true); const { rows } = ride(park, { pos: at, air, heading: [x, z], speed: air ? Math.max(speed, 16) : speed, seconds: air ? .8 : (off + half) / speed + .9, control: () => ({ world: [x, z] }), stop: () => thing.state !== 'whole' }); if (thing.state !== 'whole') return true; if (!rows.length) return false; } return false; };
    /** From where it leaves him he walks and jumps in one direction after another until he has come 6 metres, or swims. */
    const leaves = () => { for (let k = 0; k < 8; k++) { const a = k * 2.4, { x, z } = player.pos, go = ride(park, { seconds: 2.6, control: ({ t }) => ({ world: [Math.sin(a), Math.cos(a)], jump: t % 1.1 < .15 }) }); if (Math.hypot(go.end.x - x, go.end.z - z) > 6) return true; } return false; };
    for (const thing of wrecks.things) {
      const { does } = thing.rule; kinds.set(does, (kinds.get(does) ?? 0) + 1); level.reset(true); const { box } = thing, mid = box.getCenter(new V()); let pos = null, air = false;
      if (does === 'smashes') { tried++; check(bursts(thing), `${thing.name} (smashes) at (${mid.toArray().map(v => v.toFixed(0)).join(', ')}): he does not burst through it`); continue; }
      // (on its top where it has one; in the middle of the zone that sets it off; on the hole of a blowhole; in the bed of what comes down on it)
      if (does === 'topples') { const [x, y, z] = thing.rule.zone, at = new V(x, y, z).applyQuaternion(thing.turn).add(thing.pivot); pos = at.toArray(); air = !(floor(...pos)?.distance < 3); } // (a zone that hangs in the air over a wall is for whoever flies there)
      else if (does === 'blows') pos = [mid.x, box.max.y + .1, mid.z];
      else if (thing.solid) for (const [u, v] of [[.5, .5], [.3, .5], [.7, .5], [.5, .3], [.5, .7], [.2, .2], [.8, .8], [.2, .8], [.8, .2]]) { down.ray.origin.set(box.min.x + (box.max.x - box.min.x) * u, box.max.y + 1, box.min.z + (box.max.z - box.min.z) * v); const hit = down.intersectObject(thing.solid.mesh, false).find(h => h.face.normal.y > .6); if (hit) { pos = [hit.point.x, hit.point.y + .12, hit.point.z]; break; } }
      if (!pos && does === 'slams' && thing.solid) { const on = floor(mid.x, box.min.y + 1, mid.z); if (on?.distance < 4) pos = [mid.x, on.point.y + .1, mid.z]; }
      if (!pos) { left.push(thing.name); continue; } tried++;
      const { rows, end } = ride(park, { pos, air, heading: [0, -1], seconds: does === 'slams' ? thing.rule.beat.every + 1 : 6, control: () => ({}) }), low = Math.min(...rows.map(q => q.y)), says = `${thing.name} (${does}) at (${pos.map(v => v.toFixed(0)).join(', ')})`;
      check(rows.every(q => Number.isFinite(q.x + q.y + q.z)), `${says}: he is nowhere`); check(low > sea - 6, `${says}: he falls out of the world, to ${low.toFixed(1)}`); check(!rows.some(q => q.dead), `${says}: it kills him`);
      if (does === 'gives') { check(thing.state !== 'whole', `${says}: it holds whoever stands on it`); check(!end.grounded || end.y < pos[1] - .2 || end.ground !== thing.solid.mesh.name, `${says}: he still stands on it`); }
      if (does === 'topples') check(thing.state === 'lying', `${says}: it does not come down (${thing.state})`);
      check(Math.hypot(end.x - pos[0], end.z - pos[2]) > 12 || leaves(), `${says}: he does not get away from where it leaves him, (${player.pos.toArray().map(v => v.toFixed(1)).join(', ')})`);
    }
    console.log(`BREAKS ${wrecks.things.length} things: ${[...kinds].map(([k, n]) => `${n} ${k}`).join(', ')}. Tried: ${tried}. Nobody can be put on, or sent into: ${left.join(', ')}`); level.reset(true);
  }

  // ---- whoever falls into the sea gets out of it
  // (he swims, and does not hop: to the place under water where a way out begins, and on up it)
  if (whole) for (const [where, from, way, least] of [['the beach', [-70, sea - .1, -14], [[-70, 40]], sea + 1.2], ['the plank beside the ship', [44, sea - .1, -128], [[37.4, -136.6], [36.8, -130], [36.8, -108]], sea + 8.5], ['the western plank', [-34, sea - .1, -152], [[-34, -143], [-34, -136], [-34, -128], [-34, -108]], sea + 8.5]]) {
    level.reset(true); let k = 0; const { end } = ride(park, { pos: from, onFoot: true, seconds: 16, stop: ({ row }) => row.grounded && row.y > least, control: ({ p }) => { if (k + 1 < way.length && Math.hypot(way[k][0] - p.pos.x, way[k][1] - p.pos.z) < 1) k++; return { world: [way[k][0] - p.pos.x, way[k][1] - p.pos.z] }; } });
    check(end.grounded && end.y > least, `he does not get out of the sea at ${where}: he is at (${[end.x, end.y, end.z].map(v => v.toFixed(1)).join(', ')})`);
  }
}, ID);

if (problems.length) { console.error(problems.map(p => `  - ${p}`).join('\n')); assert.fail(`${problems.length} problem${problems.length > 1 ? 's' : ''} in the park`); }
console.log('DEADWATER CUP GREY BOX ok');
