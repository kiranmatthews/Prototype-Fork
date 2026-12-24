// Motu Beach Invitational (Grey Box): its data, its ground and its lines, without a browser.
//
//   npm run check:motu-greybox                      everything (about a minute)
//   node tools/test-motu-beach-greybox.mjs --data    only what is measured
//   node tools/test-motu-beach-greybox.mjs --board   only the rules the board has in a park of the kit, in a yard of their own
//   node tools/test-motu-beach-greybox.mjs --lines spillway,turtle --tell   these lines, and where he went
//   node tools/test-motu-beach-greybox.mjs --district pier            the lines of one district (or `all`: some minutes)
//   ... --lines Spillway --film /tmp/film.json 1.5      and what the chase camera saw every 1.5 seconds: [{ name, eye, target, fov }]
//
// The lines are named in tools/motu-beach-lines.mjs, the districts' own in tools/motu-beach-district-lines.mjs. They are ridden by a scripted player on the real Player and Level: a
// line passes when he keeps to it from end to end, stays on his board and does not fall, and a grind takes him where he asks for one.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { checkToonPark, levelData } from './check-toon-park.mjs';
import { DISTRICTS } from './motu-beach-district-lines.mjs';
import { LINES } from './motu-beach-lines.mjs';
import { frames, ride, rideLine, tell, withPark } from './park-rider.mjs';

const ID = 'motu-beach-invitational-greybox', args = process.argv.slice(2), value = name => args.includes(name) ? args[args.indexOf(name) + 1] : null, only = value('--lines')?.split(','), district = value('--district');
const ridden = district ? Object.entries(DISTRICTS).filter(([zone]) => district === 'all' || zone === district).flatMap(([zone, list]) => list.map(line => ({ ...line, name: `${zone}: ${line.name}` }))) : LINES, board = args.includes('--board'), whole = !only && !district && !board;
const data = await levelData(ID), text = JSON.stringify(data), parts = data.components, problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };

if (whole) {
  // ---- what it is
  check(data.skatepark === true && data.toonPark?.look === 'motu-beach', 'it is a skatepark in its own toon look');
  check(!data.shopifyPark && !data.shopifySet, 'it uses neither an archived park nor its set');
  // (a browser gives the whole site about 5.2 million characters, and an edited copy of a level is kept in there whole, among his other edits)
  check(text.length < 4.5e6, `its data is ${(text.length / 1e6).toFixed(2)} million characters: an edited copy of it could not be kept in the browser`);
  for (const t of ['crate', 'enemy', 'gem', 'crystal', 'gate', 'checkpoint', 'bonusplatform', 'fruit', 'wumpa']) check(!parts.some(c => c.t === t), `a free park has no ${t}`);
  // (the published park's crowd and festival attach to names that begin with its prefix)
  check(!parts.some(c => /^Motu \//.test(c.nm ?? '')), 'no part carries the published park\'s name prefix: its crowd would come');
  const own = ['src/levels/motu-beach-park', 'src/levels/motu-beach-park/props', 'src/parkKit'].flatMap(dir => readdirSync(new URL(`../${dir}/`, import.meta.url)).filter(f => f.endsWith('.ts')).map(f => `${dir}/${f}`));
  for (const file of [...own, 'src/motuBeachLook.ts']) {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    check(!/shopify-park\/|skate\/assets\/|\.glb|\.webp|\.ktx2|\.png/.test(source), `${file} names an asset file: everything here is drawn by code`);
  }

  // ---- how it is built
  const { numbers, limits, lines, backs, coplanar, floating, traps, holes } = checkToonPark(data, {});
  check(!limits.length, `limits broken: ${limits.join('; ')}`);
  // What is meant: the String is one grind that leaves its walls for the pier's edge and the ship's rail, and the rims of the
  // canoe, the log and the keel stand up out of round boards as grind lines of their own.
  const MEANT = [/^Pier\/The String$/, /^(East|West) beach\/.* edge$/, /^Pier\/Keel$/], strange = list => list.filter(q => !MEANT.some(m => m.test(q.name)));
  for (const [name, list] of Object.entries({ 'copings without a wall': lines.bare, 'trip wires on a bank': lines.trips, 'lips at an angle that behaves at random': lines.odd, 'copings over walls under a metre': lines.low, 'lines in the ground': lines.buried }))
    check(!strange(list).length, `${name}: ${JSON.stringify(strange(list)).slice(0, 400)}`);
  const deep = traps.filter(q => q.area > 1.5); check(!deep.length, `places one cannot walk out of: ${JSON.stringify(deep).slice(0, 400)}`);
  check(!holes.length, `holes in the ground: ${JSON.stringify(holes).slice(0, 400)}`);
  check(!floating.length, `pieces that stand on nothing: ${JSON.stringify(floating).slice(0, 400)}`);
  // (in the town a fault counts by how large it looks from the nearest rail: twice as far off it may be four times as large)
  const wide = (list, least) => list.filter(q => q.area > least * Math.max(1, q.off / 60) ** 2).map(q => `${q.name} ${q.area.toFixed(1)} m2 at (${q.at.map(v => v.toFixed(1)).join(', ')})`);
  check(!wide(coplanar, 1).length, `two surfaces in one plane (they flicker): ${wide(coplanar, 1).slice(0, 8).join('; ')}`);
  check(!wide(backs, 4).length, `surfaces seen from behind (nothing is drawn there): ${wide(backs, 4).slice(0, 8).join('; ')}`);
  console.log(`PARK ${parts.length} parts, ${(text.length / 1e6).toFixed(2)} MB`, JSON.stringify(numbers));
}

const film = args.includes('--film') ? args.slice(args.indexOf('--film') + 1) : null, seen = [];
if (!args.includes('--data')) await withPark(data, async park => {
  const { level, player, server } = park; park.film = !!film;
  // ---- what the game says to it
  if (whole) {
    const [{ normalizeCustomLevelData }, { toonPaintNames }] = await Promise.all(['/src/level.ts', '/src/toonPark.ts'].map(file => server.ssrLoadModule(file)));
    check(!!normalizeCustomLevelData(JSON.parse(text)), 'the level format refuses it: no edit of it could be kept');
    const paints = new Set(toonPaintNames(data.toonPark)), unknown = new Set(parts.filter(c => c.paint !== undefined && !paints.has(c.paint)).map(c => c.paint));
    check(!unknown.size, `paints its look does not have: ${[...unknown].join(', ')}`);
  }
  // ---- where he starts: on the ground, on his board, at rest
  check(player.grounded && player.freeSkate, 'he starts on the ground and on his board');
  check(!!level.parkSurfaces && !!level.parkRideSources && !!level.meshCopings, 'the board has the park\'s rules: its ground, its copings and its water');
  // (a hollow in the rock is measured as a wall to ride unless its part says it is rock, and stops a slow rider dead at its edge)
  const walls = new Set(parts.filter(c => c.vert).map(c => `${c.grp ?? 0}:${c.nm}`)), taken = new Set(level.groundMeshes.filter(mesh => mesh.userData.authoredVertMesh && !walls.has(mesh.name)).map(mesh => mesh.name));
  check(!taken.size, `bodies the board takes for a ride wall that are none (put them down with \`rock: true\`): ${[...taken].join(', ')}`);
  for (const name of only ?? []) check([...ridden.map(line => line.name), 'swim'].some(called => called.toLowerCase().includes(name.toLowerCase())), `no line is called "${name}"`);
  if (!ridden.length) check(false, `no district is called "${district}"`);
  for (const line of board ? [] : ridden) {
    if (only && !only.some(name => line.name.toLowerCase().includes(name.toLowerCase()))) continue;
    const run = rideLine(park, line); if (film) seen.push(...frames(run, Number(film[1]) || 1.5));
    if (args.includes('--tell') || !run.clean) console.log(tell(run)); else console.log(`LINE ${line.name}: clean, ${run.log?.metres ?? '?'} m`);
    check(run.clean, `the line "${line.name}" is not clean`);
  }
  if (film) writeFileSync(film[0], JSON.stringify(seen));
  // ---- whoever falls into the sea swims to a beach and walks up it
  if (whole || only?.includes('swim')) for (const [side, from, to] of [['west', [-125, -4.6, -20], [-94, -20]], ['east', [130, -4.6, 0], [98, 0]]]) {
    const { end } = ride(park, { pos: from, onFoot: true, seconds: 9, stop: ({ row }) => row.grounded && row.y > -2.5, control: ({ t, p }) => ({ world: [to[0] - p.pos.x, to[1] - p.pos.z], jump: t % 1.2 < .12 }) });
    check(end.grounded && end.y > -2.5, `he does not get out of the sea at the ${side} beach: he is at (${[end.x, end.y, end.z].map(v => v.toFixed(1)).join(', ')})`);
  }
  // ---- whoever gets under the land, or into the reservoir, is taken back up
  if (whole || only?.includes('swim')) for (const [name, pos] of [['under the terraces', [40, -1, 60]], ['under the forum', [10, -3.6, -55]], ['in the reservoir', [-8, 24, 91]]]) {
    ride(park, { pos: [-13, 22.5, 78.2], speed: 0, seconds: .5 });
    const { end } = ride(park, { pos, air: true, seconds: 3 }); check(end.grounded && end.y > -3.5 && Math.hypot(end.x - pos[0], end.z - pos[2]) > 5, `${name} he is not taken back: he is at (${[end.x, end.y, end.z].map(v => v.toFixed(1)).join(', ')})`);
  }
  // ---- a bank's side lets go of whoever rolls off over it (parkKit/ride.ts hands it to the board in strips as high as they look),
  // nobody flies through a slope between two steps (`swept` in shopifyParkCollision.ts), whoever rolls along the seam of two floors,
  // or of a floor and a wall's lip, does not fall through it (SEAM in player.ts), a wall ride ends in front of the wall across its end, whoever falls between two
  // walls closer together than he is wide does fall, and ground that is out of bounds has no edges to grind on
  if (whole || board) {
    const [C, P, { ParkPlan }] = await Promise.all(['curves', 'parts', 'plan'].map(file => server.ssrLoadModule(`/src/parkKit/${file}.ts`))), plan = new ParkPlan(), z = plan.zone('Yard');
    z.ground('Floor', 'terrace', C.plot([-60, 0, -60], [60, 0, -60], [60, 0, 60], [-60, 0, 60]), [], { spacing: 20 });
    P.ramp(z, 'Bank', 'trim', C.curve([[-26, 2.4, -6], [-14, 2.4, -6]]), { down: 'right', to: 0, steepest: 28, foot: 2, crown: 2, deck: 8 });
    for (const [x, back] of [[30, 1.19], [44, .7], [16, .36]]) { // (40, 55 and 70 degrees)
      const n = [0, back, 1].map(v => v / Math.hypot(back, 1));
      z.put('Rock', 'rock', { positions: [x, 0, -6, x + 9, 0, -6, x + 9, 9, -6 - 9 * back, x, 9, -6 - 9 * back], normals: [...n, ...n, ...n, ...n], uvs: [0, 0, 9, 0, 9, 9, 0, 9], indices: [0, 1, 2, 0, 2, 3] }, { rock: true });
    }
    for (const [name, from, to] of [['Slab west', -48, -40.003], ['Slab east', -39.997, -32]]) z.ground(name, 'terrace', C.plot([from, 3, 20], [to, 3, 20], [to, 3, 50], [from, 3, 50]), []); // (a seam open by 6 mm)
    // (and one between a floor and the lip of a wall, with nothing under it)
    z.ground('Lip floor', 'terrace', C.plot([70, 3, 20], [80, 3, 20], [80, 3, 50], [70, 3, 50]), []); z.wall('Lip wall', 'poured', C.curve([[80.006, 3, 50], [80.006, 3, 20]]), { down: 'right', to: 0, foot: 2.6 });
    z.box('Long wall', { top: 'trim', side: 'stone' }, [30, 41], [20, 1], 6, 0); z.box('End wall', { top: 'trim', side: 'stone' }, [40.5, 36], [1, 9], 6, 0);
    for (const q of [-30.86, -29.14]) z.box('Slot', { top: 'trim', side: 'stone' }, [-20, q], [6, 1], 16, 3);
    z.ground('Beyond', 'hill', C.plot([0, 1, 20], [8, 1, 20], [8, 1, 40], [0, 1, 40]), [], { ward: true });
    const yard = new park.Level(park.scene, { id: 'yard', name: 'Yard', data: { v: 1, name: 'Yard', spawn: [0, .1, 30], killY: -30, skatepark: true, atmosphere: data.atmosphere, toonPark: { look: 'motu-beach', water: data.toonPark.water.map(w => ({ ...w, y: -8 })) }, components: plan.components(), groups: plan.groups } });
    check(yard.groundMeshes.some(mesh => mesh.name.endsWith(':Floor') && mesh.userData.surfaceName === 'stone'), 'the ground does not say what it is made of: it throws the wrong dust');
    for (const speed of [6, 12, 20]) {
      const { rows, end } = ride({ ...park, level: yard }, { pos: [-17, 3, -2.6], heading: [1, -.25], speed, seconds: 1.6, control: () => ({ world: [1, -.25] }) }), slowest = Math.min(...rows.map(q => q.v));
      check(end.x > -11 && end.y < .1 && slowest > 3, `rolling off the side of a bank at ${speed} m/s he is held: he is at (${end.x.toFixed(1)}, ${end.y.toFixed(1)}, ${end.z.toFixed(1)}), slowest ${slowest.toFixed(1)} m/s`);
    }
    for (const [x, back] of [[30, 1.19], [44, .7], [16, .36]]) for (const from of [4, 4.2, 4.4]) {
      const { rows } = ride({ ...park, level: yard }, { pos: [x + 4.5, 5, from], heading: [0, -1], speed: 28, air: true, seconds: 1, control: () => ({ world: [0, -1] }) }), deep = Math.max(...rows.map(q => (-6 - q.y * back - q.z) / Math.hypot(back, 1)));
      check(deep < .3, `he flies into a slope at 28 m/s and is ${deep.toFixed(1)} m inside it`);
    }
    for (const [x, where] of [[-40, 'between two floors'], [80.003, "at a wall's lip"]]) for (const speed of [3, 6, 11]) {
      const { rows } = ride({ ...park, level: yard }, { pos: [x, 3.04, 48], heading: [0, -1], speed, seconds: 1.8, control: () => ({ world: [0, -1] }) }), low = Math.min(...rows.map(q => q.y));
      check(low > 2.9, `rolling along a seam ${where} at ${speed} m/s he falls through it, to ${low.toFixed(1)} m`);
      const down = ride({ ...park, level: yard }, { pos: [x, 5, 48], heading: [0, -1], speed, air: true, seconds: 1.8, control: () => ({ world: [0, -1] }) }), deep = Math.min(...down.rows.map(q => q.y));
      check(deep > 2.9 && down.end.grounded, `coming down on a seam ${where} at ${speed} m/s he falls through it, to ${deep.toFixed(1)} m`);
    }
    let rode = 0;
    const { rows: along } = ride({ ...park, level: yard }, { pos: [30, .1, 38.9], heading: [.766, .643], speed: 12, seconds: 3, camera: 'park', control: ({ t, p }) => { if (p.wallriding) rode++; return { world: [1, 0], jump: t < .1, grind: t > .12 }; } }), far = Math.max(...along.map(q => q.x));
    check(rode > 10, 'the ride along the wall is no wall ride: the test shows nothing'); check(far < 39.9, `a wall ride goes into the wall across its end, to x ${far.toFixed(1)}`);
    for (const speed of [0, 2]) {
      const { end } = ride({ ...park, level: yard }, { pos: [-20, 7, -30], heading: [1, 0], speed, air: true, seconds: 2, control: () => ({}) });
      check(end.grounded && end.y < .1, `between two walls closer together than he is wide he hangs in the air at ${end.y.toFixed(1)} m`);
    }
    check(!yard.surfaceEdgeRails.length, 'ground that is out of bounds has edges to grind on');
    yard.dispose();
  }
}, ID);

if (problems.length) { console.error(problems.map(p => `  - ${p}`).join('\n')); assert.fail(`${problems.length} problem${problems.length > 1 ? 's' : ''} in the park`); }
console.log('MOTU BEACH GREY BOX ok');
