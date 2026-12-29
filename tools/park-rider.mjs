// A RIDER WHO FOLLOWS A LINE THROUGH A SKATEPARK, on the game's own player, level and chase camera, without a browser.
//
//   await withPark(data, park => {
//     const ride = rideLine(park, { name: 'Roll in and up the wave', path: [[x, z], ...], pump: true, cues: [{ at: [x, z], do: 'cross' }] });
//     console.log(tell(ride)); assert.ok(ride.clean, tell(ride));
//   });
//
// He steers for a point ahead of him on the path, further ahead the faster he goes. A path wants a point every 5 to 20 m,
// more of them in a bend, and a curve he can hold at his speed (3.4 m of radius at 12 m/s, 8 at 18, 22 at 23, 29 at 30).
// What his thumbs do on the way, each once, when he comes within `r` (2.5 m) of its place on the plan, in the path's order:
//   { at, do: 'pump', for: seconds | until: [x, z] }  holds X: he charges, and pumps the walls
//   { at, do: 'pop' }     lets X go (or taps it, where he does not hold it)      { at, do: 'double' }  a second jump in the air
//   { at, do: 'grind', for: seconds }  holds the grind button, and lets it go where the rail ends
//   { at, do: 'cross' }   taps X at the top of his next hang with the stick over the lip: over a spine, or out onto a deck
//   { at, do: 'brake', for: seconds }
// `pump: true` holds X all the way but at his pops. `calm: true` lets the stick go while he is in the air. `on: 'Baths'` names
// the zone he must have under him from where he first comes to it.
// `stands: 14` says that he stands still on the way for so many seconds, and means to (in a tub of a big wheel).
// `frames(ride)` are the chase camera's views along it, for pictures.
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const EMPTY = { v: 1, name: 'Nothing', spawn: [0, .2, 0], killY: -40, sky: 'day', skatepark: true, components: [{ t: 'platform', p: [0, -.5, 0], s: [20, 1, 20] }] };
const flat = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Builds a level's data as the game does and hands it over with a player in it. */
export async function withPark(data, run, id = 'park-under-test') {
  await withSkateRuntime(async runtime => {
    const { THREE, server, scene, Level, player, level: nothing } = runtime, { ParkChaseCamera } = await server.ssrLoadModule('/src/parkChaseCamera.ts');
    nothing.dispose(); const level = new Level(scene, { id, name: data.name, data }); await level.prepareJungleAssets?.(); scene.updateMatrixWorld(true);
    player.competitionMode = false; player.respawn(level, true);
    // (his body need not be posed at every step for his way to be the same)
    const pose = player.syncVisual.bind(player), a = new THREE.Vector3(), b = new THREE.Vector3();
    player.syncVisual = (input, dt) => { if (player.isBailing || player.state === 'dead') pose(input, dt); else player.group.position.copy(player.pos); };
    player.refreshCharacterBounds = () => { const h = player.hitboxHalf; player.characterBounds.setFromCenterAndSize(a.set(player.pos.x, player.pos.y + h.y, player.pos.z), b.set(h.x * 2, h.y * 2, h.z * 2)); player.interactionAt.copy(player.pos); player.measuredInteractionVersion = player.interactionVersion; };
    player.stepClothWind = () => {};
    try { await run({ ...runtime, level, player, ParkChaseCamera }); } finally { level.dispose(); }
  }, { levelEntry: { id: 'nothing', name: 'Nothing', data: EMPTY } });
}

/** Puts him down on the ground under `pos` (or in the air), rolling at `speed` along `heading` [x, z]. */
export function place({ THREE, player: p, level }, { pos, heading = [0, -1], speed = 0, onFoot = false, air = false }) {
  const position = new THREE.Vector3(...pos), h = new THREE.Vector3(heading[0], 0, heading.at(-1)).normalize();
  p.rawInput = makeInput(); p.respawn(level, true, true, { position, heading: h }); p.pos.copy(position); p.prevPos.copy(position);
  p.axisF.copy(h); p.axisL.set(h.z, 0, -h.x); p.camDir.copy(h); p.visualYaw = Math.atan2(-h.x, -h.z);
  p.speed = speed; p.freeSkate = !onFoot; p.invulnTimer = 0; p.standOnArrival = false;
  if (air) { p.state = 'air'; p.grounded = false; p.airFromSkate = true; p.airGrav = 'board'; p.airMomentum = true; return; }
  p.state = 'ride'; p.grounded = true; p.groundHit = p.queryGround(level);
  if (p.groundHit) { p.pos.y = p.groundHit.y; p.prevPos.copy(p.pos); p.rideNormal.copy(p.groundHit.normal); }
}

/** Rides for `seconds`: `control({ t, p, last })` says what the thumbs hold, `world: [x, z]` as a direction in the level. */
export function ride(park, { seconds = 5, control, stop, ...start }) {
  const { THREE, CONST, player: p, level, ParkChaseCamera } = park, dt = CONST.fixedStep, chase = new ParkChaseCamera(), lens = new THREE.PerspectiveCamera(), held = { jump: false, grind: false, grab: false, spin: false, transfer: false, brake: false }, rows = [], events = [];
  if (start.pos) place(park, start); const deaths = p.totalDeaths ?? 0; let was = {};
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    const t = i * dt, want = control?.({ t, p, last: rows.at(-1), rows }) ?? {}; p.balanceBoostT = 10; // (balance is the player's skill, not the park's)
    chase.beforeStep(p); let mx = want.x ?? 0, my = want.y ?? 0;
    if (want.world) { const [x, z] = want.world, n = Math.hypot(x, z) || 1, c = p.camDir; my = (x * c.x + z * c.z) / n; mx = (-x * c.z + z * c.x) / n; }
    const input = makeInput({ moveX: mx, moveY: my, brakeHeld: false, lookX: 0, lookY: 0 });
    for (const k of Object.keys(held)) { const on = !!want[k]; input[`${k}Held`] = on; if (on && !held[k]) input[`${k}Pressed`] = true; if (!on && held[k] && k === 'jump') input.jumpReleased = true; held[k] = on; }
    p.rawInput = input; p.step(dt, input, level); level.update(dt); input.consumeEdges();
    chase.afterStep(p); chase.update(lens, dt, p.pos, p, level, input, 1); p.camDir.copy(chase.heading);
    const row = { t: t + dt, x: p.pos.x, y: p.pos.y, z: p.pos.z, v: p.speed, vVel: p.vVel, grounded: p.grounded, foot: !p.freeSkate, vert: !!p.vertAir, manual: !!p.manualing, bail: !!p.isBailing, rail: p.grindRail ? level.rails.indexOf(p.grindRail) : -1, hx: p.axisF.x, hz: p.axisF.z, dead: (p.totalDeaths ?? 0) > deaths, ground: p.groundHit ? p.groundHit.mesh?.name ?? p.groundHit.name : null };
    if (park.film) { row.eye = lens.position.toArray(); row.aim = lens.getWorldDirection(new THREE.Vector3()).toArray(); row.fov = lens.fov; }
    rows.push(row); const say = what => events.push({ t: row.t, what, x: row.x, y: row.y, z: row.z, v: row.v });
    if (row.bail && !was.bail) say('bail'); if (row.dead && !was.dead) say('death'); if (row.foot && was.foot === false) say('on foot'); if (row.rail >= 0 && !(was.rail >= 0)) say('grind'); was = row;
    if (stop?.({ t, p, row, rows })) break;
  }
  return { rows, events, end: rows.at(-1) };
}

export function rideLine(park, line) {
  const pts = line.path.map(p => [p[0], p.at(-1)]), at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + flat(pts[i - 1], pts[i])); const total = at.at(-1);
  const point = s => { s = Math.min(total, Math.max(0, s)); let k = 1; while (k < at.length - 1 && at[k] < s) k++; const t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1); return [0, 1].map(j => pts[k - 1][j] + (pts[k][j] - pts[k - 1][j]) * t); };
  /** How far along the path a place is, looked for near where he was. */
  const along = (q, from) => { let best = from, d = Infinity; for (let s = Math.max(0, from - 6); s <= Math.min(total, from + 22); s += .5) { const e = flat(point(s), q) + Math.abs(s - from) * .02; if (e < d) { d = e; best = s; } } return [best, d]; };
  const cues = (line.cues ?? []).map(c => { let b = 0, d = Infinity; for (let s = 0; s <= total; s += .5) { const e = flat(point(s), c.at); if (e < d) { d = e; b = s; } } return { r: 2.5, ...c, s: b }; }).sort((a, b) => a.s - b.s);
  const log = { on: line.on, metres: 0, total, far: 0, slowest: Infinity, fastest: 0, stood: 0, cues: [] }, hold = { jump: 0, grind: 0, brake: 0 }; let s = 0, until = null, tap = 0, cross = false, rode = false, second = 0, up = 0, still = 0, held = false;
  const start = line.path[0], next = point(3), first = [start[0], (line.y ?? (start.length > 2 ? start[1] : 0)) + .15, start.at(-1)];
  const r = ride(park, { pos: first, heading: line.heading ?? [next[0] - start[0], next[1] - start.at(-1)], speed: line.speed ?? 0, seconds: line.seconds ?? 30, stop: () => s >= total - .8, control: ({ t, p, last: row }) => {
    const here = [p.pos.x, p.pos.z], v = Math.abs(p.speed), [now, off] = along(here, s), air = row && !row.grounded && row.rail < 0; if (now > s) s = now;
    if (off > log.far && !row?.vert) { log.far = off; log.farAt = here; } if (t > 1) log.slowest = Math.min(log.slowest, v); log.fastest = Math.max(log.fastest, v);
    if (v < 1.2 && t > 1.5 && !air) { log.stood += 1 / 60; log.stoodAt ??= here; }
    for (const c of cues) if (!c.fired && s >= c.s - c.r && (c.y === undefined || p.pos.y >= c.y)) { c.fired = true; c.t = t; log.cues.push(`${c.do} at ${here.map(n => n.toFixed(0))} going ${v.toFixed(0)}`);
      if (c.do === 'pump') { hold.jump = t + (c.for ?? 60); until = c.until ?? null; } else if (c.do === 'pop') { hold.jump = 0; until = null; tap = t + .04; second = 0; }
      else if (c.do === 'grind') hold.grind = t + (c.for ?? 2.5); else if (c.do === 'brake') hold.brake = t + (c.for ?? .6); else if (c.do === 'cross') cross = true; else if (c.do === 'double') second = t + (c.wait ?? .3); }
    if (until && flat(here, until) < 3) { hold.jump = 0; until = null; }
    const goal = point(s + Math.min(14, Math.max(4.5, v * .5))), out = { world: [goal[0] - here[0], goal[1] - here[1]] }; out.jump = t < hold.jump || !!line.pump && t > tap;
    // (a stick that points almost straight behind one who stands means nothing to the game: then he turns by way of his side)
    still = row?.grounded && v < .4 ? still + 1 / 60 : 0; if (still > .5) { const [x, z] = out.world, side = row.hx * z - row.hz * x, ahead = row.hx * x + row.hz * z; if (Math.atan2(Math.abs(side), ahead) > 2.1) { const a = side < 0 ? -2.1 : 2.1; out.world = [row.hx * Math.cos(a) - row.hz * Math.sin(a), row.hx * Math.sin(a) + row.hz * Math.cos(a)]; } }
    // (X held against a turn that is too tight stands him still: he lets go of it until he faces the way again)
    if (row?.grounded && !row.vert && (row.hx * out.world[0] + row.hz * out.world[1]) / (Math.hypot(...out.world) || 1) < .5) out.jump = false;
    if (tap && !line.pump && t < tap && !(row && held)) out.jump = true; if (second && t > second && t < second + .1) out.jump = true;
    out.grind = t < hold.grind || row?.rail >= 0 && hold.grind > 0; out.brake = t < hold.brake; if (row?.rail >= 0) rode = true; else if (rode) { rode = false; hold.grind = Math.min(hold.grind, t); }
    if (cross === true && row?.vert && row.vVel < 1.5 && up >= 0) cross = t; if (typeof cross === 'number') { out.jump = t < cross + .1; if (t > cross + .7) cross = false; }
    if (line.calm && air) delete out.world; up = row?.vVel ?? 0; held = out.jump; return out;
  } });
  Object.assign(log, { metres: s, reached: s / total, missed: cues.filter(c => !c.fired).length, bails: r.events.filter(e => e.what === 'bail'), deaths: r.events.filter(e => e.what === 'death'), seconds: r.end.t });
  // (he stays on his board from end to end; a grind counts when a rail took him, a crossing when he hung over the lip for it, and a line that is `on` a zone has nothing
  // else under him from where he first comes to it: a deck laid over a river would leave its lines as clean as before)
  // (several groups may bear the zone's name)
  const zones = line.on && (park.level.builtFromData?.groups ?? []).filter(g => g.nm === line.on).map(g => `${g.id}:`), on = name => zones.some(zone => name.startsWith(zone)), under = r.rows.filter(q => q.grounded && q.ground).map(q => q.ground), came = zones ? under.findIndex(on) : -1;
  log.afoot = r.rows.find(q => q.foot);
  log.idle = cues.filter(c => c.fired && c.do === 'grind' && !r.rows.some(q => q.rail >= 0 && q.t > c.t && q.t < c.t + (c.for ?? 2.5) + .2)).length + (cross === true ? 1 : 0);
  log.other = !zones ? [] : came < 0 ? ['nowhere on it'] : [...new Set(under.slice(came).filter(name => !on(name)))];
  return { ...r, name: line.name, log, clean: log.reached > .97 && !log.bails.length && !log.deaths.length && log.stood < (line.stands ?? .6) && !log.missed && !log.afoot && !log.idle && !log.other.length };
}
/** A ride in words: how it went, and where he was every half second. */
export function tell({ name, clean, log: l, rows }, every = 30) {
  const spot = q => `(${q.map(n => n.toFixed(0)).join(', ')})`;
  return `${clean ? 'clean' : 'LOOK '}  ${name}: ${(l.reached * 100).toFixed(0)}% of ${l.total.toFixed(0)} m in ${l.seconds.toFixed(1)} s, ${l.slowest.toFixed(0)} to ${l.fastest.toFixed(0)} m/s`
    + (clean ? '' : `, up to ${l.far.toFixed(1)} m off the line${l.farAt ? ` at ${spot(l.farAt)}` : ''}${l.stood > .3 ? `, stood ${l.stood.toFixed(1)} s at ${spot(l.stoodAt)}` : ''}${l.missed ? `, ${l.missed} cues missed` : ''}${l.afoot ? `, off his board at ${spot([l.afoot.x, l.afoot.y, l.afoot.z])}` : ''}${l.idle ? `, ${l.idle} grinds or crossings that never came` : ''}${l.other.length ? `, not on ${l.on ?? 'its own ground'}: ${l.other.join(', ')}` : ''}${l.bails.map(b => `, bailed at (${b.x.toFixed(0)}, ${b.y.toFixed(1)}, ${b.z.toFixed(0)}) going ${b.v.toFixed(0)}`).join('')}${l.deaths.length ? ', died' : ''}\n  ${l.cues.join('; ')}\n  `
      + rows.filter((_, i) => i % every === 0).map(q => `(${q.x.toFixed(0)},${q.y.toFixed(1)},${q.z.toFixed(0)})${q.v.toFixed(0)}${q.vert ? 'v' : ''}${q.rail >= 0 ? 'g' : ''}${q.bail ? '!' : ''}${q.foot ? 'f' : ''}`).join(' '));
}
/** What the chase camera saw every `every` seconds of a ride: [{ name, eye, target, fov, rider }]. (Set `park.film = true` before it.) */
export function frames({ name, rows }, every = 1.5) {
  const short = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), step = Math.max(1, Math.round(every * 60)), r2 = n => Math.round(n * 100) / 100;
  // (`rider`: where he is, and his bearing: 0 is north, 90 east)
  return rows.filter((q, i) => q.eye && i % step === 0).map((q, i) => ({ name: `${short}-${String(i).padStart(2, '0')}`, eye: q.eye.map(r2), target: q.eye.map((n, k) => r2(n + q.aim[k] * 20)), fov: r2(q.fov), rider: [q.x, q.y, q.z, Math.atan2(q.hx, -q.hz) * 180 / Math.PI].map(r2) }));
}
