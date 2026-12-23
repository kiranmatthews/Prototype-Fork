// Water and boardwalk recipes: the pieces to build, and the scripted player that uses them. The numbers behind them are in water.md.
//
// BUILD: plain functions that give level components on a course that runs straight down -Z: `z0` is the near end, `z1` the far end (smaller z).
//   placeAt(components, x, z, yaw) sets them down anywhere on a course that turns: build the recipe round the origin and place it.
//   onCourse(k, s, components) does that with the level kit (tools/banana-bay-greybox/coast.mjs), and hullUnder(raft, SEA) mends its raft.
// PLAY: every move takes a bot { p, L, tick, aim }, as tools/banana-bay-greybox/bot.mjs and water/lab.mjs make them. tick({ x, y, jump, grab })
//   plays one sixtieth of a second, aim(x, z, pace) gives the stick for a place in the world. A move gives the seconds it took, or throws.

const r3 = v => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- build

/** Swimmable sea, unseen: put the drawn sea at the same height. Nothing lethal, no killY and no pit within 2 m under it (3 m for a pit). */
export const swimSea = (x0, z0, x1, z1, y, { depth = 8, unseen = true, ...more } = {}) => {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1), za = Math.min(z0, z1), zb = Math.max(z0, z1), cx = (xa + xb) / 2, cz = (za + zb) / 2;
  return { t: 'mesh', p: [r3(cx), r3(y), r3(cz)], vertices: [xa - cx, 0, za - cz, xb - cx, 0, za - cz, xa - cx, 0, zb - cz, xb - cx, 0, zb - cz].map(r3), indices: [0, 2, 1, 1, 2, 3],
    solid: false, materialStyle: 'water', swimDepth: depth, tex: 'solid', color: '#3b78a6', edgeGrinding: false, ...(unseen ? { invisible: true } : {}), nm: 'Sea: swim water', ...more };
};
/** A sand sheet whose height is given at each z of `profile` ([z, y] pairs). Wound to face up: a sheet that faces down is no ground at all. */
export const sand = (x0, x1, profile, more = {}) => {
  const q = [...profile].sort((a, b) => a[0] - b[0]), cx = (x0 + x1) / 2, cz = (q[0][0] + q.at(-1)[0]) / 2, v = [], ix = [];
  for (const [z, y] of q) v.push(r3(x0 - cx), r3(y), r3(z - cz), r3(x1 - cx), r3(y), r3(z - cz)); for (let i = 0; i + 1 < q.length; i++) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  return { t: 'mesh', p: [r3(cx), 0, r3(cz)], vertices: v, indices: ix, tex: 'solid', color: '#ead7a8', edgeGrinding: false, nm: 'Sand', ...more };
};
/** The timber bulkhead that makes a woodpath end behave: `z` is the deck's end, `inward` +1 or -1 the way the deck lies from it. `foot` is how far down it goes. */
export const bulkhead = (x, z, inward, top, foot, w = 6, more = {}) => ({ t: 'platform', p: [x, r3((top - .02 + foot) / 2), r3(z + inward * .2)], s: [w, r3(top - .02 - foot), .4], yaw: 0, tex: 'solid', color: '#8a5a34', nm: 'Boardwalk: bulkhead', ...more });
/** A straight boardwalk with a bulkhead at each end. `foot`: 1.5 m under the water, or .4 m into the sand. */
export const boardwalk = (x, z0, z1, top, foot, { w = 6, ends = [1, 1], ...more } = {}) => [
  { t: 'woodpath', p: [x, r3(top), z0], pts: [[0, 0], [0, r3(z1 - z0)]], w, structureStyle: 'beach', rails: false, supports: true, supportBaseY: foot, spacing: .72, baySpacing: 4.5, color: '#b98450', nm: 'Boardwalk', ...more },
  ...(ends[0] ? [bulkhead(x, z0, -1, top, foot, w)] : []), ...(ends[1] ? [bulkhead(x, z1, 1, top, foot, w)] : []),
];
/** A drift of sand in a gap, up to the far deck's lip (`far`), its crest level for the last .6 m. Give the ground's height. */
export const sandDrift = (x, near, far, top, ground = 0, { w = 6, deg = 32, ...more } = {}) => {
  const crest = far + .6, foot = Math.min(crest + (top - ground) / Math.tan(deg * Math.PI / 180), near + 6);
  return sand(x - w / 2, x + w / 2, [[foot, ground], [crest, top - .03], [far - .05, top - .03]], { nm: 'Sand drift', ...more });
};
/** A ladder off a deck's end at `z`, its foot 1.5 m under the water. The yaw is the course's: its rungs face the swimmer. */
export const swimLadder = (x, z, top, sea, more = {}) => ({ t: 'ladder', p: [x, top, r3(z + .46)], len: r3(top - sea + 1.5), yaw: 0, nm: 'Swim ladder', ...more });
/** A raft: `top` over the water, its hull .8 m under it (a thinner one snaps a swimmer up through it). `axis` is a world axis. */
export const raft = (x, z, sea, { top = .6, w = 4, d = 4, axis = 'x', amp = 3, speed = .8, phase = 0, ...more } = {}) => ({ t: 'mover', p: [x, r3(sea + top), z], s: [w, r3(top + .8), d], axis, amp, speed, phase, yaw: 0, tex: 'solid', color: '#a9743f', nm: 'Raft', ...more });
/** A cloth awning that throws him: its top at least .8 m under the edge he comes off. Up 3.7 m (5.9 m with Jump) at bounce 16. */
export const awning = (x, z, top, { bounce = 16, w = 6, d = 6, ...more } = {}) => ({ t: 'trampoline', p: [x, top, z], s: [w, .35, d], bounce, yaw: 0, tex: 'solid', color: '#e06a4e', nm: 'Awning', ...more });

/** Sets a recipe built round the origin down at (x, z), turned by the course's yaw there (degrees, a left turn positive). `y` raises it. */
export const placeAt = (components, x, z, yaw = 0, y = 0) => {
  const a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), turn = (px, pz) => [r3(px * c + pz * s), r3(-px * s + pz * c)];
  return [components].flat().map(o => {
    const [ox, oz] = turn(o.p[0], o.p[2]), q = { ...o, p: [r3(x + ox), r3(o.p[1] + y), r3(z + oz)] };
    if (o.t === 'mesh') { q.vertices = [...o.vertices]; for (let i = 0; i < q.vertices.length; i += 3) [q.vertices[i], q.vertices[i + 2]] = turn(o.vertices[i], o.vertices[i + 2]); }
    else if (o.t === 'woodpath') q.pts = o.pts.map(([dx, dz, ...rest]) => [...turn(dx, dz), ...rest]);
    else q.yaw = r3((o.yaw ?? 0) + yaw); // (a mover's axis is a world axis and does not turn: give it x or z yourself)
    return q;
  });
};

/** The same on the level kit's course (`k` is a Coast): the recipe's z 0 is the place `s` and its -Z runs on along the course. Adds the parts and gives them back.
 *  onCourse(k, 26, bulkhead(0, 0, 1, 2.4, -1.86, 6.4)) closes a deck that ends at s 26; onCourse(k, 30, bulkhead(0, 0, -1, 2.4, -1.86, 6.4)) one that begins at s 30. */
export const onCourse = (k, s, components) => { const [x, , z] = k.p(s, 0, 0); return placeAt(components, x, z, k.yaw(s)).map(c => k.add(c)); };
/** The unseen hull that the kit's thin raft needs to be climbed onto from the water: k.add(hullUnder(k.raft(...), SEA)). `deck` is how far its planks lie over the raft's p. */
export const hullUnder = (m, sea, { under = .8, deck = .25 } = {}) => {
  const top = m.p[1] + deck - .3, foot = sea - under, { vertices, indices, colors, grindTopTriangles, flatShading, ...rest } = m; void [vertices, indices, colors, grindTopTriangles, flatShading];
  return { ...rest, p: [m.p[0], r3((top + foot) / 2), m.p[2]], s: [r3(m.s[0] - .1), r3(top - foot), r3(m.s[2] - .1)], invisible: true, nm: `${m.nm ?? 'raft'} hull` };
};

// ---------------------------------------------------------------- play

const far = (p, x, z) => Math.hypot(x - p.pos.x, z - p.pos.z), up = (p, y) => p.grounded && p.state === 'ride' && p.pos.y > y - .15;
const play = (bot, most, what, step) => { for (let i = 0; i < most; i++) { const q = step(i); if (q === true) return i / 60; bot.tick(q); } throw new Error(`never ${what}`); };

/** Runs, rolls or steps off toward (x, z) until he swims. */
export const fallIn = (bot, x, z) => play(bot, 420, 'reached the water', () => bot.p.state === 'swim' || bot.aim(x, z));
/** Swims (or paddles) to a place. */
export const swimTo = (bot, x, z, { within = 1 } = {}) => play(bot, 1200, 'swam there', () => far(bot.p, x, z) < within || bot.aim(x, z));
/** Up a beach: swims at it until he stands on dry sand at (x, z) or `dry` metres up. No button. */
export const wadeOut = (bot, x, z, dry) => play(bot, 1200, 'reached dry sand', () => bot.p.grounded && (bot.p.pos.y > dry || far(bot.p, x, z) < 1) || bot.aim(x, z));
/** Out of the water over a bulkhead or a block whose top is `y`: swims at (x, z), a metre or more in from its edge, and taps Jump. `late` frames later than he could. */
export const climbOut = (bot, x, z, y, { reach = 3.4, late = 0, high = false } = {}) => {
  const { p } = bot; let wait = late, press = 0, twice = false;
  return play(bot, 900, 'got out', () => {
    if (up(p, y)) return true; const q = { ...bot.aim(x, z) };
    if (p.state === 'swim') { twice = false; if (press <= 0 && far(p, x, z) < reach + 1 && --wait < 0) { press = 4; wait = 50; } }
    if (press > 0) { q.jump = true; press--; } else if (high && !twice && p.state === 'air' && p.vVel < 1.5) { q.jump = true; twice = true; }
    return q;
  });
};
/** Up a swim ladder at (x, z) that faces `yaw`: comes at it square, taps, climbs to `y`. Works on the paddleboard too. */
export const ladderOut = (bot, x, z, y, { yaw = 0, late = 0 } = {}) => {
  const { p } = bot, a = yaw * Math.PI / 180, ox = Math.sin(a), oz = Math.cos(a); let lined = false, wait = late, press = 0;
  return play(bot, 1500, 'got up the ladder', () => {
    if (up(p, y)) return true; if (p.ladderGrip) return { y: 1 };
    const side = Math.abs((p.pos.x - x) * oz - (p.pos.z - z) * ox); lined ||= side < .3 && far(p, x, z) < 4;
    const q = { ...(lined ? bot.aim(x - ox * .4, z - oz * .4) : bot.aim(x + ox * 2.6, z + oz * 2.6)) };
    if (lined && press <= 0 && p.state === 'swim' && far(p, x, z) < 1.8 && --wait < 0) { press = 4; wait = 50; } if (press > 0) { q.jump = true; press--; }
    if (p.state === 'swim' && lined && side > .55) lined = false; return q;
  });
};
/** Back up from the sand under a gap, at a deck whose face reaches down to the sand: runs or stands at it and taps. (x, z) is `edge` metres in from its edge. On foot. */
export const upFromSand = (bot, x, z, y, { edge = 1.2, late = 0 } = {}) => {
  const { p } = bot; let wait = late, press = 0;
  return play(bot, 600, 'got back up', () => {
    if (up(p, y)) return true; const q = { ...bot.aim(x, z) };
    if (press <= 0 && p.grounded && far(p, x, z) - edge < 1.4 && --wait < 0) { press = 3; wait = 50; } if (press > 0) { q.jump = true; press--; } return q;
  });
};
/** Over a gap from the edge at (ex, ez) to (x, z) on a deck at `y`, with a tap (`hold` 3 frames; 9 is a full jump on foot, 14 on the board). A lip he catches he climbs. */
export const crossGap = (bot, ex, ez, x, z, y, { hold = 3, lead = .7, late = 0 } = {}) => {
  const { p } = bot; let press = 0, wait = late, stood = 0;
  return play(bot, 900, 'got over', i => {
    if (i > 5 && up(p, y) && far(p, x, z) < 1.4) return true; const q = { ...bot.aim(x, z) }; if (p.grounded) stood = i;
    if (!press && i - stood < 14 && far(p, ex, ez) < lead + (p.freeSkate ? p.speed * hold / 60 : .3) && --wait < 0) press = 1; if (press && press <= hold) { q.jump = true; press++; } return q; // (a press just past the edge still jumps)
  });
};
/** Onto a raft that crosses the lane, from the edge at (ex, ez) or from another raft (`from`): waits until it is about straight ahead, then runs and taps. */
export const ontoRaft = (bot, mover, ex, ez, { from = null, halfDepth = 2, late = 0 } = {}) => {
  const { p } = bot, m = mover.mesh.position, f = from?.mesh.position; let press = 0, wait = late, rest = 0;
  return play(bot, 1500, 'got onto the raft', () => {
    if (p.grounded && p.groundHit?.mesh === mover.mesh) return true; const edge = f ? f.z - halfDepth : ez, sx = f ? f.x : ex;
    if (!p.grounded) { press = press > 0 && press < 4 ? press + 1 : 0; const q = bot.aim(m.x, m.z, Math.min(1, far(p, m.x, m.z) / 1.1)); return press ? { ...q, jump: true } : q; }
    const lined = Math.abs(m.x - p.pos.x) < 1.3; rest++;
    if (lined && rest > 6) { const q = { ...bot.aim(m.x, m.z) }; if (p.pos.z < edge + .8 && --wait < 0) press ||= 1; if (press && press < 4) { q.jump = true; press++; } return q; }
    return far(p, sx, edge + 1.5) > .5 ? bot.aim(sx, edge + 1.5, .6) : {};
  });
};
/** Off a deck onto an awning and on to (x, z) at `y`; `held` keeps Jump down into the landing for the high throw. */
export const offAwning = (bot, x, z, y, { held = false } = {}) => {
  const { p } = bot; let hit = -1;
  return play(bot, 700, 'landed off the awning', i => {
    if (hit >= 0 && up(p, y) && p.vVel <= 0) return true; if (hit < 0 && p.vVel > 6 && !p.grounded) hit = i;
    return { ...bot.aim(x, z, hit >= 0 ? Math.min(1, far(p, x, z) / 1.2) : 1), jump: held && !p.grounded && (hit < 0 ? p.vVel < -2 : i - hit < 3) };
  });
};
