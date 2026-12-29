// A scripted player for Torchlight Trouble (src/levels/nightworks.ts): the real Player on the real Level, headless, driven by nothing but
// a stick and four buttons, and one hand for every phrase of the course.
//
//   node tools/torchlight-trouble-bot.mjs                      the clean way, spawn to gate, as beats between its accents
//   node tools/torchlight-trouble-bot.mjs --all                the same with every box and the crystal, and what it has left standing
//   node tools/torchlight-trouble-bot.mjs zipper+nave --rounds those phrases, each from its own checkpoint and from eight points of the level's clock
//   node tools/torchlight-trouble-bot.mjs --clocks             eight whole rides: at which beat of the round they come to each checkpoint, and where they wait (for LATE in the level)
//   ... --clock=3.1      the level's clock at the start          ... --late=6   every button that many steps late (he does not know of it)
//   ... --keys           the stick as arrow keys give it         ... --events   everything that happens, with its place
//   ... --exact          with the body of the drawn figure, as the game has it (slower): a box that hangs at the height of his head knocks him over
//
// A move is a generator that yields what the hands do for ONE step of 1/60 s: { x, y, jump, spin, grab, grind }, x and y being the STICK. Everything
// that moves is a function of the level's clock, so before he jumps he works out whether he will land: the rock's real outline, where it will be
// then, and what lies in between (`forecast`). He waits at a brink until that says yes, and with `stride` he does not stop at all.
//
// The moves, as the game has them: a jump leaves the ground when Jump is LET GO; it is held up to 24 steps for a higher one; a second one at the
// top; Grind takes hold of a bar in reach and leaves him on the board, and Circle, held, puts that away; on a rope the stick climbs, Jump lets go.
import { pathToFileURL } from 'node:url';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

export const DT = 1 / 60;
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100;
const xyz = v => Array.isArray(v) ? { x: v[0], y: v.length > 2 ? v[1] : NaN, z: v[v.length - 1] } : v;
/** The game's classes and tables, once they are loaded. */
let game = null;

/**
 * Loads the game and the course and hands over { course, list, source, game }: `list` is the phrases [{ id, from, run, all }], and
 * course.play(list, options) plays them. `exact` poses and skins him every step, as the game does: the body that meets boxes comes from it, and so does
 * the head that a hanging box knocks over. Without it a body measured for each state stands in, and a ride is about six times as fast.
 */
export async function withTorchlightBot(run, { exact = false } = {}) {
  const quiet = { id: 'torchlight-bot', name: 'Quiet', data: { v: 1, name: 'Quiet', spawn: [0, .1, 0], killY: -20, components: [{ t: 'platform', p: [0, -.5, 0], s: [4, 1, 4] }, { t: 'gate', p: [0, 0, -1] }] } };
  await withSkateRuntime(async ({ THREE, server, Level, Player, CONST, TUNING }) => {
    game = { THREE, Level, Player, CONST, TUNING };
    // (every model, texture and sound is a 404 here, and says so; nothing of the course's floor or walls comes from one)
    for (const k of ['warn', 'error']) { const say = console[k]; console[k] = (...a) => { if (!/could not load|failed|procedural|texture/i.test(String(a[0]))) say(...a); }; }
    const source = await server.ssrLoadModule('/src/levels/nightworks.ts'), course = load(source.NIGHTWORKS_LEVEL, exact);
    try { await run({ course, list: route(course, source), source, game }); } finally { course.level.dispose(); }
  }, { levelEntry: quiet });
}

/** Builds the course. (The id stays 'dark', so that it gets what the campaign adds to that level: the arrival pad and the bonus stone.) */
function load(data, exact) {
  const { THREE, Level, Player } = game, scene = new THREE.Scene(), level = new Level(scene, { id: 'dark', name: data.name, data });
  level.update(0); scene.updateMatrixWorld(true);
  const p = new Player(scene);
  p.enterLevel('dark'); p.endlessDeaths = true; p.rawInput = makeInput();
  // (the half of the game's default animation scheme that is not a picture: how a ledge climb ends, how a stride drops off a step)
  p.onFootJumpStudy = { nativePhysics: true, direct: true, nativeLocomotion: true, flip: true };
  if (!exact) lighten(level, p);
  return makeCourse({ level, p, data, exact });
}

/** Takes out of a step what only the eye needs. */
function lighten(level, p) {
  const nothing = () => {}, none = [];
  for (const rope of level.ropeSwings) rope.visual.update = nothing;
  level.torches.length = 0; for (const l of level.torchLights) l.intensity = 0; level.torchLights.length = 0;
  level.updateVfx = nothing; level.scrollTexes = none;
  // The grind edges of what moves are laid again every step. Which of them lie along the way only has to be asked again when the rock has
  // moved a little, and none of it for rocks far from him.
  const edges = level.syncSurfaceEdgeRails, last = new WeakMap();
  level.syncSurfaceEdgeRails = function () {
    const all = this.dynamicSurfaceEdges, held = [];
    this.dynamicSurfaceEdges = all.filter(e => e.mesh.position.distanceToSquared(this.playerPos) < 900);
    for (const e of this.dynamicSurfaceEdges) {
      const at = last.get(e);
      if (at && at.distanceToSquared(e.mesh.position) < .25) { held.push([e, e.boundaries]); e.boundaries = none; } else last.set(e, e.mesh.position.clone());
    }
    edges.call(this);
    for (const [e, b] of held) e.boundaries = b;
    this.dynamicSurfaceEdges = all;
  };
  // The body that touches boxes and fruit: its box by state, measured on the posed character. (Posing and skinning him every step takes six times as long; feet, floors and timing are the same.)
  const finish = p.finishVisualStep;
  p.finishVisualStep = function (input, dt) {
    if (this.isBailing || this.state === 'dead' || this.state === 'finished') return finish.call(this, input, dt);
    const [x0, x1, y0, y1, z0, z1] = BODY[this.state === 'ride' ? (this.freeSkate ? 'board' : this.crawling ? 'crawl' : 'foot') : this.state === 'air' && this.airJumpUsed ? 'double' : this.state] ?? BODY.foot;
    this.group.position.copy(this.pos);
    this.characterBounds.min.set(this.pos.x + x0, this.pos.y + y0, this.pos.z + z0); this.characterBounds.max.set(this.pos.x + x1, this.pos.y + y1, this.pos.z + z1);
    this.interactionAt.copy(this.pos); this.interactionVersion++; this.measuredInteractionVersion = this.interactionVersion;
    if (!this.teetering) this.teeterPose = this.teeterPhase = 0;
  };
  const commit = p.commitRenderStep;
  p.commitRenderStep = function (lv) { if (this.isBailing || this.state === 'dead' || lv.ropeBridges.bearerRopes.length || lv.pickupLifts.length) commit.call(this, lv); };
}
/** Feet to box: [x0, x1, y0, y1, z0, z1], medians over a posed run. */
const BODY = { foot: [-.75, .65, 0, 2.83, -.75, .7], air: [-.6, .55, .19, 3, -.55, .57], double: [-.85, .75, .3, 3, -.7, .57], board: [-.7, .7, 0, 2.6, -.7, .7], grind: [-.7, .7, 0, 2.6, -.7, .7],
  rope: [-.6, .6, 0, 3, -.6, .6], hang: [-.6, .6, 0, 3, -.6, .6], crawl: [-.6, .6, 0, 1.2, -.8, .8] };

// ------------------------------------------------------------------------------------------------------- the jump, as numbers
/**
 * Where his feet are on every step after Jump was let go, from the ground he left (metres; index 1 is the step that lets go), on foot:
 * `hold` steps of Jump (24 is a full one), `double` the step on which Jump is let go the second time, or 'apex'. The stick drives him at
 * 9 m/s x stick from the first of them on, whatever his speed was: the reach is .15 m a step. `to`: ends where he comes down to that height.
 */
function arc({ hold = 2, double = null, v0 = null, to = null, most = 240 } = {}) {
  const T = game.TUNING, C = game.CONST;
  let v = v0 ?? T.jumpMinVelocity + (T.jumpVelocity - T.jumpMinVelocity) * Math.min(1, hold * DT / T.jumpChargeTime), y = 0;
  const ys = [0, 0]; // (on the step that lets go he is in the air already and has not risen yet)
  let at = typeof double === 'number' ? double : null;
  for (let n = 2; n < most; n++) {
    if (n === at) v = T.doubleJumpVelocity;
    v = Math.max(-C.maxFallSpeed, v - (v > 0 ? T.riseGravity : T.fallGravity) * DT); y += v * DT; ys.push(y);
    if (double === 'apex' && at === null && v <= .6) at = n + 2; // (one step to press, one to let go)
    if (to !== null && v < 0 && y <= to && (double === null || at !== null && n >= at)) break;
  }
  ys.pop2 = double === null ? 0 : at; // (the step the second jump goes off on)
  return { ys, steps: ys.length - 1, apex: Math.max(...ys), reach: (ys.length - 2) * DT * T.walkSpeed };
}

// ------------------------------------------------------------------------------------------------------------- the course
const BREAKS = c => !c.metal && !c.metalBounce && !c.bang && !c.nitroBang;
function makeCourse({ level, p, data, exact }) {
  const { THREE } = game, V = () => new THREE.Vector3(), scratch = V(), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const parts = level.builtFromData?.components ?? data.components;
  const indexOf = o => { for (let at = o; at; at = at.parent) if (Number.isInteger(at.userData?.editorIdx)) return at.userData.editorIdx; return -1; };
  const part = o => parts[indexOf(o)];
  // ---- names
  const labels = new Map();
  const label = (o, kind, i) => { const q = part(o); const text = q?.nm ?? `${kind} ${i}`; labels.set(o, text); return text; };
  // ---- what moves. `ahead` is seconds from the step he is about to take: 0 is where it stands now.
  const now = () => level.time - DT;
  const cells = new Map(); // (rock by rock, which twentieths of a metre of it have its top over them: asked of the real mesh once)
  const covers = (mesh, off, x, z, top, margin) => {
    let seen = cells.get(mesh.geometry); if (!seen) cells.set(mesh.geometry, seen = new Map());
    const px = x - off.x - mesh.position.x, pz = z - off.z - mesh.position.z;
    for (const [dx, dz] of margin ? [[0, 0], [margin, 0], [-margin, 0], [0, margin], [0, -margin]] : [[0, 0]]) {
      const i = Math.round((px + dx) * 20), j = Math.round((pz + dz) * 20), key = i * 4096 + j; let hit = seen.get(key);
      if (hit === undefined) { ray.set(scratch.set(mesh.position.x + i / 20, top - off.y + 1, mesh.position.z + j / 20), down); ray.near = 0; ray.far = 1.2; mesh.updateWorldMatrix(true, false); seen.set(key, hit = ray.intersectObject(mesh, false).length > 0); }
      if (!hit) return false;
    }
    return true;
  };
  const surface = (mesh, name, kind, spec, at, on = () => true) => {
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox, topAt = bb.max.y, here = V();
    const s = { name, kind, mesh, spec, still: kind === 'platform', w: bb.max.x - bb.min.x, d: bb.max.z - bb.min.z,
      /** Its top's middle, `ahead` seconds from now. */
      at(ahead = 0) { const q = at(ahead, here); return { x: q.x, y: q.y + topAt, z: q.z }; },
      top: (ahead = 0) => at(ahead, here).y + topAt,
      /** Metres a second it is moving, up being y. */
      moves(ahead = 0) { const a = s.at(ahead - DT), b = s.at(ahead + DT); return { x: (b.x - a.x) * 30, y: (b.y - a.y) * 30, z: (b.z - a.z) * 30 }; },
      on, left: () => Infinity,
      /** The furthest place to stand on it toward a place (or a thing, or a way 'E', 'N'...), `inset` metres of rock left round his feet; `across`: metres to the right of the straight line there. */
      brink(target, { inset = .35, ahead = 0, across = 0 } = {}) {
        const q = s.at(ahead), t = typeof target === 'string' ? { x: q.x + WAYS[target][0], z: q.z + WAYS[target][1] } : Array.isArray(target) ? xyz(target) : target.kind === 'rope' || target.kind === 'rail' ? target.at(undefined, ahead) : target.at(ahead), dx = t.x - q.x, dz = t.z - q.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
        for (let r = Math.hypot(s.w, s.d) / 2; r > -2; r -= .1) { const x = q.x + ux * r - uz * across, z = q.z + uz * r + ux * across; if (s.under(x, z, ahead, inset)) return [x, z]; } return [q.x, q.z];
      },
      /** Would his feet at x, z find its top then (with `margin` metres to spare all round)? The rock's real outline, not its box. */
      under(x, z, ahead = 0, margin = .3) { const q = at(ahead, here), off = { x: q.x - mesh.position.x, y: q.y - mesh.position.y, z: q.z - mesh.position.z }; return covers(mesh, off, x, z, q.y + topAt, margin); } };
    return s;
  };
  const everyMover = level.movers.map((m, i) => {
    const pose = (ahead, out) => { const a = (now() + ahead) * m.speed + m.phase; out.copy(m.base).addScaledVector(m.axisV, Math.sin(a) * m.amp);
      if (m.orbit) { const c = Math.cos(a) * m.orbit[0], s = Math.sin(a) * m.orbit[1]; if (Math.abs(m.axisV.y) > .5) { out.x += c; out.z += s; } else if (Math.abs(m.axisV.x) > .5) { out.y += c; out.z += s; } else { out.x += c; out.y += s; } } return out; };
    const s = surface(m.mesh, label(m.mesh, 'mover', i), 'mover', m, pose);
    return Object.assign(s, { index: i, period: 2 * Math.PI / m.speed, amp: m.amp, axis: Math.abs(m.axisV.y) > .5 ? 'y' : Math.abs(m.axisV.x) > .5 ? 'x' : 'z' });
  });
  // (a rail on a rock ridge is a mover too: half a metre of rock under the line, which can be stood on. It is found as rail.ridge.)
  const movers = everyMover.filter(q => part(q.mesh)?.t !== 'rail'); movers.forEach((q, i) => { q.index = i; if (!part(q.mesh)?.nm) labels.set(q.mesh, q.name = `mover ${i}`); });
  const pads = level.phasePads.map((m, i) => {
    const turn = ahead => { const t = (now() + ahead) / m.cycle + m.phase; return t - Math.floor(t); };
    const s = surface(m.mesh, label(m.mesh, 'pad', i), 'pad', m, (ahead, out) => out.copy(m.mesh.position), (ahead = 0) => turn(ahead) < m.duty);
    return Object.assign(s, { index: i, period: m.cycle, /** Seconds until it goes (when it is there) or comes (when it is not). */ left: (ahead = 0) => { const k = turn(ahead); return ((k < m.duty ? m.duty : 1) - k) * m.cycle; } });
  });
  const moving = new Set([...level.movers.map(m => m.mesh), ...level.phasePads.map(m => m.mesh)]);
  const platforms = level.groundMeshes.filter(m => !moving.has(m) && part(m)?.t === 'platform').map((m, i) => surface(m, label(m, 'platform', i), 'platform', part(m), (ahead, out) => out.copy(m.position)));
  const rails = level.rails.filter(r => part(r.object)?.t === 'rail').map((r, i) => {
    const m = level.movingRails.find(q => q.rail === r), name = label(r.object, 'rail', i);
    const off = ahead => m ? Math.sin((now() + ahead) * m.speed + m.phase) * m.amp : 0;
    /** The point `along` metres from its first end; `ahead` seconds from now. */
    const at = (along, ahead = 0) => { along ??= r.totalLength / 2; const q = r.pointAt(clamp(along, 0, r.totalLength)).clone(); if (m) q.addScaledVector(m.axisV, off(ahead)).sub(m.object.position); return q; };
    const a = r.pointAt(0).clone(), z = r.pointAt(r.totalLength).clone();
    const ridge = everyMover.find(q => indexOf(q.mesh) === indexOf(r.object)) ?? null; if (ridge) labels.set(ridge.mesh, ridge.name = `the ridge of ${name}`);
    return { name, kind: 'rail', index: i, rail: r, ridge, len: r.totalLength, period: m ? 2 * Math.PI / m.speed : Infinity, amp: m?.amp ?? 0, at, dir: z.sub(a).normalize(), off, moves: (ahead = 0) => m ? { x: m.axisV.x, y: m.axisV.y, z: m.axisV.z, v: Math.cos((now() + ahead) * m.speed + m.phase) * m.amp * m.speed } : { x: 0, y: 0, z: 0, v: 0 } };
  });
  const ropes = level.ropeSwings.map((q, i) => {
    const state = { anchor: V(), anchorVel: V(), len: q.len, yaw: q.yaw, theta: 0, thetaV: 0, bend: 0, bendV: 0, sway: 0, swayV: 0 };
    /** Its whole shape `ahead` seconds from now, by the game's own formulas (level.ts, "TRAVELLING SWING ROPES" and "Swing ropes"). */
    const pose = ahead => {
      const t = now() + ahead, a = t * q.speed + q.phase, flex = q.len * .045 * q.amp;
      state.theta = Math.sin(a) * q.amp; state.thetaV = Math.cos(a) * q.amp * q.speed; state.bend = Math.sin(a * 2 - .7) * flex; state.bendV = Math.cos(a * 2 - .7) * flex * q.speed * 2;
      state.sway = Math.sin(a * 1.6 + 1.1) * flex * .24; state.swayV = Math.cos(a * 1.6 + 1.1) * flex * .24 * q.speed * 1.6;
      state.anchorVel.set(0, 0, 0);
      if (q.travel) { const k = t * q.travel.speed + q.travel.phase; state.anchor.copy(q.travel.base).addScaledVector(q.travel.axisV, Math.sin(k) * q.travel.amp); state.anchorVel.copy(q.travel.axisV).multiplyScalar(Math.cos(k) * q.travel.amp * q.travel.speed); }
      else state.anchor.copy(q.anchor);
      return state;
    };
    return { name: label(q.pivot, 'rope', i), kind: 'rope', index: i, rope: q, len: q.len, amp: q.amp, period: 2 * Math.PI / q.speed, travels: q.travel ? 2 * Math.PI / q.travel.speed : 0, pose,
      angle: (ahead = 0) => pose(ahead).theta,
      /** The place `d` metres down it (its end when not given), and how fast that place moves. */
      at: (d = q.len, ahead = 0) => level.ropePointAt(pose(ahead), d, V()), moves: (d = q.len, ahead = 0) => level.ropeVelAt(pose(ahead), d, V()),
      /** How near his hands (a metre over his feet at x, y, z) would be to it then: he catches it at 1.1 m. */
      off: (x, y, z, ahead = 0) => { const s = pose(ahead), c = V().set(x, y + 1, z), d = level.ropeClosestDistance(s, c); return level.ropePointAt(s, d, V()).distanceTo(c); } };
  });
  const boxes = level.crates.map((c, i) => ({ name: label(c.mesh, 'box', i), kind: 'box', index: i, crate: c, at: () => c.mesh.position, get alive() { return c.alive && !c.pending; }, top: () => c.box.max.y, counts: BREAKS(c) }));
  const foes = level.enemies.map((e, i) => ({ name: label(e.group, e.kind, i), kind: 'enemy', index: i, enemy: e, at: () => e.group.position, get alive() { return e.alive; }, top: () => e.box.max.y }));
  const points = level.checkpoints.map((c, i) => ({ name: label(c.mesh, 'checkpoint', i), kind: 'checkpoint', index: i, cp: c, at: () => c.spawnPos, get alive() { return !c.active; } }));
  const lists = { mover: movers, pad: pads, rail: rails, rope: ropes, box: boxes, enemy: foes, checkpoint: points, platform: platforms };
  /** By its name (whole, or the only one that has it in it), its number, or the nearest to a place [x, y, z]. */
  const find = kind => ref => {
    const list = lists[kind];
    if (typeof ref === 'number') { if (!list[ref]) throw new Error(`there is no ${kind} ${ref}: there are ${list.length}`); return list[ref]; }
    if (typeof ref === 'string') { const hit = list.filter(q => q.name === ref), part = hit.length ? hit : list.filter(q => q.name.includes(ref)); if (part.length !== 1) throw new Error(`${part.length} ${kind}s are called "${ref}"`); return part[0]; }
    if (Array.isArray(ref)) { const q = xyz(ref); return list.reduce((best, o) => { const a = o.at(o.kind === 'rail' ? undefined : 0), d = Math.hypot(a.x - q.x, Number.isNaN(q.y) ? 0 : a.y - q.y, a.z - q.z); return !best || d < best.d ? { o, d } : best; }, null).o; }
    return ref;
  };
  const supportName = () => { const g = p.groundHit; if (!g) return null; if (g.crate) return labels.get(g.crate.mesh) ?? 'box'; if (g.mesh) return labels.get(g.mesh) ?? part(g.mesh)?.nm ?? g.mesh.name ?? '?'; return g.name ?? '?'; };
  const surfaceOf = new Map([...everyMover, ...pads, ...platforms].map(q => [q.mesh, q]));
  const course = { surfaceUnder: () => surfaceOf.get(p.groundHit?.mesh) ?? null, level, p, data, exact, everyMover, movers, pads, rails, ropes, boxes, foes, checkpoints: points, platforms,
    mover: find('mover'), pad: find('pad'), rail: find('rail'), rope: find('rope'), box: find('box'), enemy: find('enemy'), checkpoint: find('checkpoint'), platform: find('platform'),
    supportName, part, indexOf, labels, now };
  course.play = (route, options) => play(course, route, options);
  return course;
}

// ------------------------------------------------------------------------------------------------------------- the hands
const WAYS = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1], NE: [1, -1], NW: [-1, -1], SE: [1, 1], SW: [-1, 1] };
const RUN = 9 / 60, REACH = .97; // metres a step at full stick; how much of it a plan may count on
const told = p => `x${p.pos.x.toFixed(2)} y${p.pos.y.toFixed(2)} z${p.pos.z.toFixed(2)} v${p.speed.toFixed(1)} up${p.vVel.toFixed(1)} ${p.state}${p.freeSkate ? ' on the board' : ''}${p.grounded ? '' : ' in the air'}${p.isBailing ? ' BAILING' : ''}`;

/** Everything a route can ask for. Each move is a generator: `yield* b.to([4, -12])`. */
function hands(course, o) {
  const { p, level } = course;
  const fail = text => { throw new Error(`${text}: ${told(p)} on ${course.supportName() ?? 'nothing'}`); };
  // ---- the stick
  /** The way "up" on the stick points in the world on the next step, if the stick is then held toward (dx, dz). */
  const frame = (dx, dz) => {
    const { x, y, z } = p.pos;
    if (!level.cameraViews.length) return level.zoneAt(x, z) ? { x: 0, z: -1 } : level.laneDirAt(x, y, z, { ...p.laneCursor }) ?? { x: 0, z: -1 };
    const cam = level.cameraDirAt(x, y, z) ?? { x: 0, z: -1 }, v = p.viewInput;
    if (!v.held) return cam;
    // (a stick that is held keeps the frame it was pushed in, whatever the picture has turned to since)
    const held = f => { const s = into(f, dx, dz); return (s.x * v.stickX + s.y * v.stickY) / (Math.hypot(s.x, s.y) || 1) >= .7; };
    return held(v.forward) ? v.forward : held(cam) ? null : cam; // (null: the new way is the same push as the old one was; he has to let go of the stick for it)
  };
  const into = (f, dx, dz) => ({ x: -dx * f.z + dz * f.x, y: dx * f.x + dz * f.z });
  const stick = (dx, dz, pace = 1) => { const l = Math.hypot(dx, dz), f = l < 1e-6 || !pace ? null : frame(dx, dz); return f ? into(f, dx / l * pace, dz / l * pace) : { x: 0, y: 0 }; };
  const where = t => { const q = typeof t === 'function' ? t() : t; return Array.isArray(q) || !q.at ? xyz(q) : q.at(); };
  const toward = (target, { pace = 1, near = .08 } = {}) => { const q = where(target), dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); return d < near ? { x: 0, y: 0 } : stick(dx, dz, p.grounded ? pace : Math.min(pace, d / RUN)); };
  /** What the stick does: 'E' 'W' 'N' 'S' (and between), a place [x, z], a thing, a function of the step (or of none), or { x, y } as it is. */
  const want = (aim, i = 0) => {
    if (typeof aim === 'function') aim = aim(i);
    if (aim === null || aim === undefined) return {};
    if (typeof aim === 'string') return stick(...WAYS[aim]);
    if (Array.isArray(aim) || aim.at) return toward(aim);
    if ('dx' in aim) { const { dx, dz, pace, ...rest } = aim; return { ...stick(dx, dz, pace), ...rest }; }
    return aim;
  };
  const planar = () => { const v = p.freeSkate || p.state === 'grind' ? [p.axisF.x * p.speed, p.axisF.z * p.speed] : [p.walkVelocity.x, p.walkVelocity.z]; return { x: v[0], z: v[1], v: Math.hypot(...v) }; };

  const b = {
    course, p, level, want, stick, toward, where, planar, fail, DT, /** Steps by which he knows his buttons to come late and allows for it. */ late: o.late,
    mover: course.mover, pad: course.pad, rail: course.rail, rope: course.rope, box: course.box, enemy: course.enemy, checkpoint: course.checkpoint, platform: course.platform,
    get t() { return b._step * DT; }, _step: 0,
    /** Marks a section of the ride (its beats are counted under this name), or a moment in it. */
    section(name) { b._event('section', name); }, mark(name) { b._event('mark', name); },
    // ---------------------------------------------------------------- waiting and running
    *hold(aim = null, steps = 1) { for (let i = 0; i < steps; i++) yield want(aim, i); },
    *until(met, aim = null, most = 600, what = 'it') { for (let i = 0; i < most; i++) { if (met(i)) return i; yield want(aim, i); } fail(`${what} never came in ${(most / 60).toFixed(1)} s`); },
    /** Stands (or holds on) until `met`: this is what the report counts as waiting. */
    *wait(met, { most = 1200, what = 'what he waits for', aim = null } = {}) { return yield* b.until(typeof met === 'number' ? i => i >= met * 60 : met, aim, most, what); },
    /** Runs to a place and past it: `within` metres of it is there. */
    *to(target, { within = .4, pace = 1, most = 600, jump = false } = {}) { return yield* b.until(() => { const q = where(target); return Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < within; }, () => ({ ...toward(target, { pace }), ...(jump ? { jump } : {}) }), most, `the place ${JSON.stringify(where(target))}`); },
    /** Runs to a place and stops on it. */
    *stand(target, { within = .3, most = 600 } = {}) {
      return yield* b.until(() => { const q = where(target); return Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < within && planar().v < .4; }, () => standing(target, within), most, `a stand at ${JSON.stringify(where(target))}`); },
    // ---------------------------------------------------------------- jumps
    /** Jump, held for `hold` steps: it is letting go that lifts him. (2 a tap, 24 the highest. Not over 30 with the stick pushed: that is the board.) */
    *jump({ hold = 2, aim = null, still = false } = {}) { for (let i = 0; i < hold; i++) yield { ...(still ? {} : want(aim, i)), jump: true }; for (let i = 0; i <= b.late; i++) yield i < b.late && still ? {} : want(aim, hold + i);
      for (let i = 0; i < 14 && p.grounded; i++) yield still ? {} : want(aim, hold + b.late + 1 + i); }, // (his thumb was slower than he thought)
    /** One more in the air: `when` 'apex', 'late' (when he would otherwise be under what he aims at), or a function. */
    *double({ when = 'apex', aim = null, most = 60 } = {}) { yield* b.until(typeof when === 'function' ? when : () => p.vVel <= .6 + b.late * .55 || p.grounded, aim, most, 'the top of the jump'); if (p.grounded) return; yield { ...want(aim), jump: true }; for (let i = 0; i <= b.late; i++) yield want(aim); },
    /** Until he stands. A lip caught with his hands he climbs (`ledge: false`: that is a failure). `on`: what it has to be. */
    *land({ aim = null, most = 300, on = null, ledge = true } = {}) {
      for (let i = 0; i < most; i++) {
        if (p.grounded && course.supportName() === null && i < most - 1) { yield {}; continue; } // (the step a ledge climb ends on)
        if (p.grounded) { if (on && course.supportName() !== on.name) fail(`landed on ${course.supportName()} and not on ${on.name}`); return; }
        if (p.state === 'hang') { if (!ledge) fail('hangs by his hands'); const n = p.ledgeNormal; yield p.ledgePhase === 'climb' ? stick(-n.x, -n.z) : i % 8 < 4 ? stick(-n.x, -n.z) : {}; continue; }
        yield want(aim, i);
      }
      fail('a landing never came');
    },
    /** The stick in the air that has him over a thing (or a place) as he comes down to its height. */
    over: (target, spot) => over(target, spot),
    /**
     * Would a jump begun now land on it? `from` where he is let go from (his place, carried by what he stands on), `hold`, `double`.
     * Returns { n: steps of flight, x, y, z: where, spare: steps his legs have over } or null. The rock's own outline and its place then are asked.
     */
    forecast: (target, options) => forecast(target, options),
    /** The same jump, begun at once. */
    *go(target, { hold = 2, double = null, spot = null, still = true, aim = null, plan = null, back = null } = {}) {
      const down = plan && double !== null ? b._step + plan.after + plan.n : 0; // (until the second jump is out his fall tells nothing yet)
      // (he keeps to the place on it that the plan was made for)
      const c = plan ? target.at((plan.after + plan.n - 1) * DT) : null, to = spot ?? (c ? [plan.x - c.x, plan.z - c.z] : null);
      const air = () => over(target, to, down && !p.airJumpUsed ? down - b._step : 0);
      { const t = target.at((plan?.after ?? hold) * DT), g = Math.hypot(t.x - p.pos.x, t.z - p.pos.z); b._event('plan', target.name, { hold, ...(double !== null ? { double } : {}), far: r2(g), up: r2(t.y - p.pos.y) }); }
      yield* b.jump({ hold, aim: i => i < hold ? want(aim) : air(), still });
      if (double !== null) yield* b.double({ when: double === 'apex' ? 'apex' : (k => () => ++k >= double - 1)(0), aim: air });
      yield* b.land({ aim: air, on: back ? null : target }); const at = course.surfaceUnder(); if (back && at !== target && at !== back) fail(`landed on ${course.supportName()} and not on ${target.name}`); return at;
    },
    /**
     * THE move from one rock to the next: makes for the brink nearest to it (`edge`: another place to jump from), and goes as soon as a jump lands on it, running or
     * standing, with the smallest jump that does it (a tap, a held one, a full one, with a second one at the top; `double: false` never that one). Waits at the brink if it has to.
     * `then`: the rock after this one: he does not go before he knows that there will be a jump on from this one while it is there (for pads).
     */
    *cross(target, { hold = null, double = null, margin = .45, spot = null, edge = null, steady = 2, spare = 1, most = 1800, ready = null, inset = .4, ledge = false, then = null, tries = 3 } = {}) {
      const on = course.surfaceUnder(), ways = waysOf(hold, double), good = ways.map(() => 0), plans = []; let pick = -1, run = null;
      if (!edge && !on) fail('stands on nothing with a brink');
      const brink = edge ?? (() => on.brink(target, { inset })), fixed = !edge && on.still && target.still ? on.brink(target, { inset }) : null;
      yield* b.until(() => {
        if (!p.grounded) return false;
        const v = planar(); run = v.v > 1.5 ? v : null;
        ways.forEach(([h, d], i) => {
          const f = plans[i] = (!ready || ready()) && forecast(target, { hold: h, double: d, margin, spot, ledge, lead: run });
          good[i] = f && f.spare >= spare && (!on || on.on(0) && on.on((h + b.late + 2) * DT) || on.still) && (!then || good[i] > 0 || b.goesOn(target, then, (f.after + f.n) * DT, f)) && (!run || !on || on.under(p.pos.x + run.x * (h + 2) * DT, p.pos.z + run.z * (h + 2) * DT, 0, .1)) ? good[i] + 1 : 0;
        });
        pick = good.findIndex(n => n >= steady); return pick >= 0;
      }, () => standing(fixed ?? brink), most, `a way to ${target.name}`);
      const at = yield* b.go(target, { hold: ways[pick][0], double: ways[pick][1], spot, plan: plans[pick], still: !run, aim: run ? { dx: run.x, dz: run.z, pace: Math.min(1, run.v / 9) } : null, back: tries > 0 ? on : null });
      if (at !== target) { b._event('retry', target.name); yield* b.cross(target, { hold, double, margin, spot, edge, steady, spare, most, ready, inset, ledge, then, tries: tries - 1 }); }
    },
    /**
     * The runner: from rock to rock at full stick, on the ground and in the air. Jump is let go at the brink (`short` metres before it), with the shortest hold that comes down on the next one. Only
     * where none does he use his second jump, and only where that does not either does he stop there and wait (`cross`).
     */
    *stride(list, { short = .35, holds = [2, 6, 10, 14, 18, 22], margin = .3 } = {}) {
      /** Where a jump begun `go` steps from now, at `place`, comes down if the stick stays pushed toward the middle of the next rock. */
      const full = (target, place, dir, hold, double, go) => { const ys = flight(hold, double);
        for (let n = 3; n < ys.length; n++) { if (ys[n] >= ys[n - 1] || n <= ys.pop2) continue; const t = (go + n - 1) * DT, y = place.y + ys[n], top = target.top(t); if (y > top) continue; if (place.y + ys[n - 1] < target.top(t - DT) - .05) return null;
          const d = (n - 1) * RUN, x = place.x + dir.x * d, z = place.z + dir.z * d;
          return target.on(t) && target.on(t + 4 * DT) && target.under(x, z, t, margin) ? { n, x, z, y: top } : null; } return null; };
      for (let i = 0; i < list.length; i++) {
        const target = list[i], on = course.surfaceUnder(); if (!on) fail('stands on nothing with a brink');
        if (target.kind === 'rope') { yield* b.catchRope(target); continue; }
        const aimAt = () => target.at(.62), dirTo = () => { const q = aimAt(), l = Math.hypot(q.x - p.pos.x, q.z - p.pos.z) || 1; return { x: (q.x - p.pos.x) / l, z: (q.z - p.pos.z) / l }; };
        const left = () => { const q = aimAt(), [x, z] = on.brink([q.x, q.z], { inset: .02 }), d = dirTo(); return (x - p.pos.x) * d.x + (z - p.pos.z) * d.z; };
        let plan = null, stopped = false;
        for (let k = 0; k < 900 && !plan; k++) {
          if (!p.grounded) { if (p.state === 'hang') { yield* b.land({}); continue; } fail('ran off before he could jump'); }
          const v = planar(), way = left(), pace = Math.max(v.v, 1) * DT, d = dirTo();
          const place = go => { const c = carried(go * DT); return { x: c.x + d.x * pace * go, y: c.y, z: c.z + d.z * pace * go }; };
          for (const h of v.v > 7 ? holds : []) { const go = h + 1 + b.late; if (Math.abs(way - short - go * pace) > pace * .55) continue; const f = full(target, place(go), d, h, null, go); if (f && on.on(go * DT)) { plan = { hold: h, double: null, ...f, after: go }; break; } }
          if (!plan && way - short < pace * (3.6 + b.late)) { const go = 3 + b.late, f = v.v > 5 && forecast(target, { hold: 2, double: 'apex', margin, lead: v }); if (f && f.spare >= 1 && on.on(go * DT)) plan = { ...f, hold: 2, double: 'apex' }; else { stopped = true; break; } }
          if (!plan) yield stick(d.x, d.z);
        }
        if (stopped || !plan) { b._event('retry', target.name); yield* b.cross(target, { ...(list[i + 1]?.kind === 'pad' ? { then: [list[i + 1]] } : {}) }); continue; }
        const d = dirTo(); b._event('plan', target.name, { hold: plan.hold, ...(plan.double ? { double: 'apex' } : {}) });
        for (let k = 0; k < plan.hold; k++) yield { ...stick(d.x, d.z), jump: true };
        for (let k = 0; k <= b.late; k++) yield stick(d.x, d.z);
        for (let k = 0; k < 14 && p.grounded; k++) yield stick(d.x, d.z);
        if (plan.double) { const down = b._step + plan.n - 2; yield* b.double({ when: 'apex', aim: () => over(target, [plan.x - target.at((plan.after + plan.n) * DT).x, plan.z - target.at((plan.after + plan.n) * DT).z], Math.max(1, down - b._step)) }); yield* b.land({ aim: () => over(target) }); }
        else yield* b.land({ aim: () => stick(d.x, d.z) });
        const at = course.surfaceUnder(); if (at !== target) { b._event('retry', target.name); if (at !== on) fail(`landed on ${course.supportName()} and not on ${target.name}`); i--; }
      }
    },
    /**
     * A row of rocks that take turns, on the beat: he picks the moment of the first leap from the brink so that a runner who then never stops finds each of them there, and runs. `floor`: steps on
     * each rock between the landing and the leap; `flight`: a tap's.
     */
    *onTheBeat(list, { floor = 21, flight = 36, slack = 6, most = 1200, back = 5.5, step = 56 } = {}) {
      const on = course.surfaceUnder(), edge = on.brink(list[0], { inset: .02 }), t0 = list[0].at(), l = Math.hypot(t0.x - edge[0], t0.z - edge[1]), from = [edge[0] - (t0.x - edge[0]) / l * back, edge[1] - (t0.z - edge[1]) / l * back];
      const run = 45 + (back - .35 - 2.5) / RUN; // (steps from a stand to the brink)
      const right = () => list.every((q, k) => { if (q.kind !== "pad") return true; const land = run + b.late + flight + k * step; return [-slack, 0, slack, floor].every(d => q.on((land + d) * DT)); });
      yield* b.stand(from); yield* b.until(right, null, most, `the beat of ${list[0].name}`); b._event('mark', 'in time');
      yield* b.stride(list, { short: .3 });
    },
    /** From rock to rock, each with an eye on the next ones where it does not stay. */
    *path(list, options = {}) { // (a rope in it is caught; what comes after that is the route's)
      for (let i = 0; i < list.length; i++) { let j = i; while (list[j]?.kind === 'pad') j++; const then = list.slice(i + 1, j + 1); if (list[i].kind === 'rope') yield* b.catchRope(list[i]); else yield* b.cross(list[i], { ...(then.length ? { then } : {}), ...options }); }
    },
    /** Is there a jump from one to the next (and from that to the one after it, if it does not stay either) in the time the first is there, for one who comes to it in `at` seconds? */
    goesOn(on, then, at, come = null, { most = 12 } = {}) {
      const [next, ...rest] = [].concat(then), until = Math.min(at + most, at + on.left(at) - .12);
      for (let t = at + .15; t < until; t += .12) {
        const [x, z] = on.brink(next, { ahead: t, inset: .4 }), y = on.top(t); if (come && t - at < .25 + Math.hypot(x - come.x, z - come.z) / 6) continue; // (the time it takes him to walk to that brink)
        for (const [h, d] of waysOf(null, null)) { if (t + (h + 1) * DT > until) continue; const f = next.kind === 'rope' ? toRope(next, { hold: h, double: d, from: { x, y, z }, after: Math.round(t / DT) + h }) : forecast(next, { hold: h, double: d, from: { x, y, z }, after: Math.round(t / DT) + h }); if (f && (!rest.length || b.goesOn(next, rest, (f.after + f.n) * DT, f))) return true; }
      }
      return false;
    },
    // ---------------------------------------------------------------- spin, stomp
    *spin(aim = null, steps = 3) { for (let i = 0; i < steps; i++) yield { ...want(aim, i), spin: true }; yield want(aim, steps); },
    // ---------------------------------------------------------------- rails
    /**
     * From a stand (or on the run, with `run` an aim): waits until a jump puts him on it, and holds Grind for it. `way`: 'E', 'N'... the way he is to ride it (away
     * from its nearer end if not told); `ready(plan)`: something more to wait for, plan.v being the speed he will ride at and plan.end the seconds until he is at its end; `along`: [from, to] metres from the end he comes from between which he may come on to it; `angle`: how much of his way must lie along it.
     */
    *catchRail(rail, { way = null, along = [.6, rail.len - 4], hold = null, double = null, most = 1500, run = null, steady = 2, angle = .35, ready = null, press = 9 } = {}) {
      const sign = way ? Math.sign(WAYS[way][0] * rail.dir.x + WAYS[way][1] * rail.dir.z) : near(rail) ? -1 : 1, ways = waysOf(hold, double), good = ways.map(() => 0), plans = []; let pick = -1;
      yield* b.until(() => { ways.forEach(([h, d], i) => { const f = plans[i] = toRail(rail, { hold: h, double: d, sign, along, angle, lead: run ? planar() : null, ready }); good[i] = f ? good[i] + 1 : 0; }); pick = good.findIndex(n => n >= steady); return pick >= 0; }, run, most, `a way on to ${rail.name}`);
      const f = plans[pick], [h, d] = ways[pick], down = b._step + f.after + f.n; b._event('plan', rail.name, { hold: h, ...(d ? { double: d } : {}), along: r2(f.s), v: r2(f.v), end: r2(f.end) });
      const air = () => { const n = Math.max(1, down - b._step), q = rail.at(sign > 0 ? f.s : rail.len - f.s, n * DT), on = ((q.x - p.pos.x) * rail.dir.x + (q.z - p.pos.z) * rail.dir.z) * sign, more = Math.max(0, .15 - on) * sign, dx = q.x - p.pos.x + rail.dir.x * more, dz = q.z - p.pos.z + rail.dir.z * more; return { ...stick(dx, dz, o.keys ? 1 : Math.min(1, Math.hypot(dx, dz) / (n * RUN))), grind: n <= press + b.late }; }; // (Grind pressed sooner takes hold of the rim of the rock he leaves)
      yield* b.jump({ hold: h, aim: i => i < h ? want(run) : air(), still: !run });
      if (d) yield* b.double({ aim: air });
      yield* b.until(() => p.state === 'grind', () => { if (p.grounded) fail(`missed ${rail.name}`); return air(); }, 120, `${rail.name} under him`);
      if (p.grindRail !== rail.rail) fail(`caught another rail than ${rail.name}`);
      if (p.grindDir !== sign) fail(`rides ${rail.name} the wrong way`);
    },
    /** Rides it with the needle kept in the middle, until `met` or `left` metres before its end; off the end when neither is given. */
    *grind({ met = null, left = null, most = 1200 } = {}) {
      for (let i = 0; i < most && p.state === 'grind'; i++) {
        if (met?.(i) || left !== null && b.toGo() <= left) return;
        yield { ...b.lean(), grind: true };
      }
      if (p.state === 'grind') fail('the end of the rail never came');
      if (met || left !== null) fail('the rail ended first');
    },
    toGo: () => p.grindDir > 0 ? p.grindRail.totalLength - p.grindT : p.grindT,
    lean: () => { const n = p.balance + p.balanceVel * .12; return { x: Math.abs(n) < .05 ? 0 : -Math.sign(n), y: 0 }; },
    /**
     * From rail to rock: which way off this one lands on it, with `ahead` seconds to go until the moment asked about and v metres a second along the rail: just off its end
     * (hold 0) or with a hop, straight or to a side. Returns { hold, side, n } or null. `roll`: 1 if he has to be able to brake the board to a stand on it, 0 if he will ride on.
     */
    offFits(rail, target, ahead, v, { left = 0, margin = .5, roll = 1, sign = near(rail) ? -1 : 1, holds = [0, 2, 24] } = {}) {
      for (const hold of holds) for (const side of hold ? [0, 1, -1] : [0]) {
        if (!hold && left > .3) continue;
        const f = fromRail(rail.at(sign > 0 ? rail.len - left : left, ahead), rail, sign, v, hold, side, target, ahead, margin, roll); if (f) return { hold, side: side ? { dx: -rail.dir.z * sign * side, dz: rail.dir.x * sign * side } : null, n: f };
      }
      return null;
    },
    /** For `ready` of catchRail: he only gets on when it will bring him to that rock, `slack` seconds sooner or later too, with room there to stop. After `patience` seconds he takes what just does. */
    leadsTo(rail, target, { least = 5, slack = .16, patience = 6, roll = 1, sign = undefined } = {}) {
      const fits = (f, slack, roll) => [...new Set([-slack, 0, slack])].every(q => b.offFits(rail, target, f.end + q, f.v, { roll, holds: [0], ...(sign ? { sign } : {}) }) ?? [.06, .2, .45].map(k => b.offFits(rail, target, f.end + q - k, f.v, { left: k * f.v, holds: [2, 14, 24], roll, ...(sign ? { sign } : {}) })).find(Boolean));
      let from = null; return f => { from ??= b._step; return f.v >= least && (fits(f, slack, roll) || (b._step - from) * DT > patience && fits(f, 0, roll * .6)); };
    },
    /** Off the board: Circle held, which brakes it to a stand and then puts it away. (Nothing else does; he comes off a rail on it.) */
    *stepOff({ most = 300 } = {}) { yield* b.until(() => !p.freeSkate, { grab: true }, most, 'his feet on the ground'); yield {}; },
    // ---------------------------------------------------------------- ropes
    /** Makes for the brink nearest to the rope (`edge`: another place, or null to stay where he is), waits until a jump takes him into it, jumps and holds on. */
    *catchRope(rope, { hold = null, double = null, most = 1500, steady = 2, within = .75, ready = null, edge = undefined } = {}) {
      const on = course.surfaceUnder(), ways = waysOf(hold, double), good = ways.map(() => 0), brink = edge !== undefined ? edge : on ? on.still ? on.brink([rope.rope.travel ? rope.rope.travel.base.x : rope.rope.anchor.x, rope.rope.anchor.z], { inset: .4 }) : () => on.brink(rope, { inset: .4 }) : null; let pick = -1, run = null;
      yield* b.until(() => { if (!p.grounded) return false; const v = planar(); run = v.v > 1.5 ? v : null; ways.forEach(([h, d], i) => { const f = toRope(rope, { hold: h, double: d, within, lead: run }); const go = (h + b.late + 7) * DT; good[i] = f && (!ready || ready(f)) && (!on || on.on((h + b.late + 2) * DT)) && (!on || !run || on.under(p.pos.x + run.x * go, p.pos.z + run.z * go, 0, .05)) ? good[i] + 1 : 0; }); pick = good.findIndex(n => n >= steady); return pick >= 0; }, brink ? () => standing(brink) : null, most, `a way to ${rope.name}`);
      const [h, d] = ways[pick], air = () => reachRope(rope, d && !p.airJumpUsed); b._event('plan', rope.name, { hold: h, ...(d ? { double: d } : {}) });
      yield* b.jump({ hold: h, aim: i => i < h ? run && { dx: run.x, dz: run.z, pace: Math.min(1, run.v / 9) } : air(), still: !run });
      if (d) yield* b.double({ when: 'apex', aim: air });
      yield* b.gripped(rope);
    },
    /** Steers for a rope in the air until his hands close on it. */
    *gripped(rope = null, { aim = null, most = 150 } = {}) { yield* b.until(() => p.state === 'rope', () => { if (p.grounded) fail(`missed ${rope?.name ?? 'the rope'}`); return aim ? want(aim) : reachRope(rope); }, most, `${rope?.name ?? 'a rope'} in his hands`); if (rope && p.ropeObj !== rope.rope) fail(`caught another rope than ${rope.name}`); },
    /** Lets go of it (Jump, braced for `hold` steps) and does what `aim` says in the air. */
    *letGo({ hold = 3, aim = null } = {}) { yield {}; for (let i = 0; i < hold; i++) yield { ...want(aim, i), jump: true }; for (let i = 0; i <= b.late; i++) yield want(aim, hold + i); for (let i = 0; i < 14 && p.state === 'rope'; i++) yield want(aim, hold + b.late + 1 + i); if (p.state === 'rope') fail('still on the rope'); },
    /** Hangs on (`d`: climbing or sliding meanwhile to a hold that many metres down it, the lower the further it swings) until a leap lands on it (a rock), or takes hold of it (the next rope), and leaps. */
    *swingTo(target, { hold = 3, double = null, most = 1500, margin = .5, spot = null, steady = 2, within = .75, ready = null, d = null } = {}) {
      let good = 0; const rope = target.kind === 'rope', from = () => fromRope(hold);
      yield* b.until(() => { const s = from(), f = rope ? toRope(target, { ...s, double, within }) : forecast(target, { ...s, double, margin, spot }); if (f && !rope && !clearOf(s.leaving, s.from, flight(hold, double, s.v0), f)) { good = 0; return false; } good = f && (!ready || ready()) ? good + 1 : 0; return good >= steady; }, () => d === null || Math.abs(p.ropeD - d) < .06 ? {} : { y: Math.sign(p.ropeD - d) }, most, `a leap to ${target.name}`);
      const air = () => rope ? reachRope(target) : over(target, spot);
      yield* b.letGo({ hold, aim: air }); if (double !== null) yield* b.double({ when: 'apex', aim: air });
      if (rope) yield* b.gripped(target); else yield* b.land({ aim: air, on: target });
    },
  };

  /** The stick that brings him to a stand there. (Let go, he runs on for v²/40 metres: .45 s from a full run.) */
  function standing(target, within = .3) {
    const q = where(target), dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz), { x, z } = planar(), on = d > 1e-6 ? (x * dx + z * dz) / d : 0;
    if (d < within * .7 || on > 0 && on * on / 40 + on * DT > d - within * .3) return {};
    return stick(dx, dz, clamp(.3 + d / 2, .3, 1));
  }
  const waysOf = (hold, double) => hold !== null ? [[hold, double || null]] : double ? [[2, double], [24, double]] : double === false ? [[2, null], [12, null], [24, null]] : [[2, null], [12, null], [24, null], [24, 'apex']];
  // ---- the plans
  /** How far over he pushes the stick to be there in n steps. (An arrow key is all or nothing: he goes up first, and across as late as he can.) */
  const push = (d, n) => { const k = d / (n * RUN); return o.keys ? (k > .85 ? 1 : 0) : Math.min(1, k); };
  const span = (dx, dz) => { const a = Math.abs(dx), c = Math.abs(dz); return o.keys ? Math.max(a, c) + .4142 * Math.min(a, c) : Math.hypot(a, c); }; // (arrow keys go eight ways: the way round by them)
  const carried = ahead => { // where what he stands on takes him by then
    const id = p.grounded ? p.groundHit?.moverId : undefined, m = id === undefined ? null : course.everyMover[id];
    if (!m) return { x: p.pos.x, y: p.pos.y, z: p.pos.z }; const a = m.at(0), c = m.at(ahead); return { x: p.pos.x + c.x - a.x, y: p.pos.y + c.y - a.y, z: p.pos.z + c.z - a.z };
  };
  const flight = (hold, double, v0) => { const key = `${hold} ${double} ${v0 === undefined ? '' : v0.toFixed(2)}`; if (!flights.has(key)) { if (flights.size > 4000) flights.clear(); flights.set(key, arc({ hold, double, v0: v0 ?? null, most: 130 }).ys); } return flights.get(key); };
  function forecast(target, { hold = 2, double = null, margin = .5, spot = null, from = null, after = hold + b.late, charge = hold, v0, lead = null, ledge = false } = {}) {
    const at0 = from ?? carried(after * DT), ys = flight(charge, double, v0), s = { ...at0 };
    if (lead) { s.x += lead.x * after * DT; s.z += lead.z * after * DT; }
    const others = around(s, target);
    for (let n = 2; n < ys.length; n++) {
      const t = (after + n - 1) * DT, y = s.y + ys[n], top = target.top(t), was = s.y + ys[n - 1], before = target.top(t - DT);
      if (ys[n] >= ys[n - 1] || n <= ys.pop2 || y > top) continue;
      if (was < before - .05) return ledge && y > top - 2.2 ? lip(target, s, n, t, top, y) : null; // (he was under it all the way)
      if (!target.on(t) || !target.on(t + 4 * DT)) return null;
      if (s.y + Math.max(...ys.slice(0, n)) < top + .12) return null; // (over it with a hand's breadth to spare)
      const can = (n - 1) * RUN * REACH;
      places: for (const q of landings(target, s, t, margin, spot)) {
        const d = span(q.x - s.x, q.z - s.z); if (d > can) continue;
        for (let k = 2; k < n; k++) { // on the way there he must not run into its side, nor come down on another rock first
          const f = (k - 1) / (n - 1), tk = (after + k - 1) * DT, yk = s.y + ys[k], x = s.x + (q.x - s.x) * f, z = s.z + (q.z - s.z) * f;
          if (yk < target.top(tk) - .15 && target.under(x, z, tk, 0)) continue places;
          if (ys[k] < ys[k - 1]) for (const o of others) { const h = o.top(tk); if (yk <= h && s.y + ys[k - 1] > h - .3 && o.on(tk) && o.under(x, z, tk, 0)) continue places; }
        }
        for (const o of others) { const h = o.top(t); if (h > top - .1 && h < y + 1 && o.on(t) && o.under(q.x, q.z, t, .1)) continue places; } // (nor stand on another that lies over it there)
        return { n, after, x: q.x, y: top, z: q.z, spare: (can - d) / RUN };
      }
      return null;
    }
    return null;
  }
  const lip = (target, s, n, t, top) => { const q = target.at(t), d = Math.hypot(q.x - s.x, q.z - s.z) - Math.min(target.w, target.d) * .5; return target.on(t + .5) && d < n * RUN * REACH ? { n, x: q.x, y: top, z: q.z, spare: n - d / RUN, ledge: true } : null; };
  /** The places on it he can make for, the nearest to him that has the margin first; or the one asked for. */
  function landings(target, s, t, margin, spot) {
    const c = target.at(t), out = []; if (spot) { const q = { x: c.x + spot[0], z: c.z + spot[1] }; return target.under(q.x, q.z, t, margin) ? [q] : out; }
    const dx = s.x - c.x, dz = s.z - c.z, d = Math.hypot(dx, dz) || 1, most = Math.min(d, Math.hypot(target.w, target.d) / 2);
    for (let r = most; r > 0; r -= .35) { const q = { x: c.x + dx / d * r, z: c.z + dz / d * r }; if (target.under(q.x, q.z, t, margin)) out.push(q); }
    if (target.under(c.x, c.z, t, margin * .5)) out.push(c); return out;
  }
  const landing = (...a) => landings(...a)[0] ?? null;
  /** The other rocks he could come down on instead. (Asked again only when he has moved on.) */
  let round = null;
  function around(s, target) {
    if (!round || Math.hypot(round.x - s.x, round.z - s.z) > 1) round = { x: s.x, z: s.z, list: [...course.movers, ...course.pads, ...course.platforms].filter(q => { const c = q.at(0), a = q.kind === 'mover' ? q.amp : 0; return Math.hypot(c.x - s.x, c.z - s.z) < 11 + a * 2 + Math.hypot(q.w, q.d) / 2; }) };
    return round.list.filter(q => q !== target);
  }
  /** Steps until his feet come down to a height that moves (as he is falling or rising now). */
  function fallTo(top) { let v = p.vVel, y = p.pos.y; for (let n = 1; n < 150; n++) { v = Math.max(-52, v - (v > 0 ? 33 : 119) * DT); y += v * DT; if (v < 0 && y <= top(n * DT)) return n; } return 1; }
  function over(target, spot = null, left = 0) {
    if (!target.top) return toward(target);
    if (p.state === 'hang') return {};
    const n = left || fallTo(target.top), t = n * DT, c = target.at(t), q = spot ? { x: c.x + spot[0], z: c.z + spot[1] } : landing(target, p.pos, t, .5, null) ?? c, dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz);
    return d < .05 ? { x: 0, y: 0 } : stick(dx, dz, push(span(dx, dz), n));
  }
  const near = rail => { const a = rail.at(0), z = rail.at(rail.len), d = q => Math.hypot(q.x - p.pos.x, q.z - p.pos.z); return d(z) < d(a); };
  /** The way that is forward on foot there: a travel zone's, or up in the picture. */
  const forward = ({ x, y, z }) => { if (!level.cameraViews.length) { const zone = level.zoneAt(x, z); if (zone) { const [a, c] = WAYS[zone.dir]; return { x: a, z: c }; } } return (level.cameraViews.length ? level.cameraDirAt(x, y ?? p.pos.y, z) : level.laneDirAt(x, y ?? p.pos.y, z, { ...p.laneCursor })) ?? { x: 0, z: -1 }; };
  function toRail(rail, { hold = 2, double = null, sign = 1, along = [.6, rail.len - 4], angle = .35, lead = null, from = null, after = hold + b.late + 1, v0, ready = null }) {
    const s = from ? { ...from } : carried((after - 1) * DT), ys = flight(hold, double, v0), F = forward(s); if (lead) { s.x += lead.x * after * DT; s.z += lead.z * after * DT; }
    for (let n = 3; n < ys.length; n++) {
      const t = (after + n - 1) * DT, y = s.y + ys[n]; if (ys[n] < -2.5) return null;
      if (ys[n] >= ys[n - 1]) continue; // (on the way down on to it)
      for (let m = along[1]; m >= along[0]; m -= .4) { // (as far along it as he gets: the more of his way lies along it, the faster he rides it)
        const q = rail.at(sign > 0 ? m : rail.len - m, t); if (y > q.y + .6 || y < q.y - .5) break;
        const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz); if (span(dx, dz) > (n - 1) * RUN * REACH) continue;
        const on = (dx * rail.dir.x + dz * rail.dir.z) * sign; if (on / (d || 1) < angle) continue;
        // (what a rail takes over of a runner is only his way FORWARD, along the axis his stick goes up on, or right in a travel zone 'E': of a sidestep it knows neither speed nor side)
        const along = (dx * F.x + dz * F.z) * (F.x * rail.dir.x + F.z * rail.dir.z) * sign; if (along < 0 || along < 1e-3 && sign < 0) continue;
        const v = Math.max(3.5, o.keys ? 9 * along / d : along / (n * DT)), f = { n, after, s: m, v, /** seconds from now until he is at its far end */ end: t + .03 + (rail.len - m) / v };
        if (!ready || ready(f)) return f;
      }
    }
    return null;
  }
  function fromRail(s, rail, sign, v, hold, side, target, ahead, margin, roll) {
    const k = Math.min(1, hold * DT / .4), ys = boardArc(hold ? 9 + 3.5 * k : 2.5), lat = side * 4.8 * (.8 + .2 * k), dx = rail.dir.x * sign, dz = rail.dir.z * sign;
    for (let n = 3; n < ys.length; n++) {
      if (ys[n] >= ys[n - 1]) continue; const t = ahead + n * DT, y = s.y + .15 + ys[n], top = target.top(t); if (y > top) continue; if (s.y + .15 + ys[n - 1] < target.top(t - DT) - .1) return 0;
      const x = s.x + (dx * v - dz * lat) * n * DT, z = s.z + (dz * v + dx * lat) * n * DT; const way = Math.hypot(v, lat), room = roll * way * way / 17, ux = (dx * v - dz * lat) / way, uz = (dz * v + dx * lat) / way; // (and with the length on it that the board takes to stop: 2.9 m from 7 m/s, 4.5 from 8.7)
      return target.on(t) && target.under(x, z, t, margin) && target.under(x + ux * room, z + uz * room, t + .4, .1) ? n : 0;
    }
    return 0;
  }
  /** The hold on a rope at the height of his hands then. */
  const holdAt = (rope, y, t) => { const s = rope.pose(t), d = clamp((s.anchor.y - y - 1) / Math.max(.2, Math.cos(s.theta)), 1, rope.len - .1); return rope.at(d, t); };
  /** (A rope he leaves does not take him back for half a second, nor does one that is within a metre and a half of him then.) */
  function toRope(rope, { hold = 2, double = null, within = .75, from = null, after = hold + b.late, v0, lead = null, leaving = null }) {
    const s = from ?? carried(after * DT), ys = flight(hold, double, v0), o = { ...s }; if (lead) { o.x += lead.x * after * DT; o.z += lead.z * after * DT; }
    const shy = leaving && rope.off(o.x, o.y, o.z, after * DT) < 1.1 + NEIGHBOUR ? 32 : 3;
    for (let n = 3; n < ys.length; n++) {
      if (ys[n] < -4) return null; const t = (after + n) * DT, y = o.y + ys[n], q = holdAt(rope, y, t), d = Math.hypot(q.x - o.x, q.z - o.z);
      if (Math.abs(q.y - y - 1) > within * .7 || d > n * RUN * REACH + within * .6) continue;
      const f = { n, after, x: q.x, z: q.z }; if (n < shy || leaving && !clearOf(leaving, o, ys, f, 1.5)) return null;
      return f;
    }
    return null;
  }
  /** From half a second after a leap the rope he left would take him again: is he out of its reach on the way? */
  const clearOf = (rope, s, ys, f, wide = 1.25) => { for (let k = 29; k <= f.n; k++) { const u = Math.min(1, (k - 1) / (f.n - 1)); if (rope.off(s.x + (f.x - s.x) * u, s.y + ys[k], s.z + (f.z - s.z) * u, (f.after + k) * DT) < wide) return false; } return true; };
  function reachRope(rope, twice = false) {
    let v = p.vVel, y = p.pos.y, best = null; // (`twice`: with the second jump to come at the top)
    for (let n = 1; n < 75; n++) { if (twice && v < .1) { v = 11; twice = false; } v = Math.max(-52, v - (v > 0 ? 33 : 119) * DT); y += v * DT; const q = holdAt(rope, y, n * DT), dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz), miss = Math.hypot(Math.max(0, d - n * RUN), q.y - y - 1); if (!best || miss < best.miss) best = { miss, dx, dz, d, n }; if (miss < .3) break; }
    return best.d < .05 ? { x: 0, y: 0 } : stick(best.dx, best.dz, push(best.d, best.n));
  }
  /** Where he will be when he lets go of what he hangs on, and what it throws him up with. */
  function fromRope(hold) {
    const r = course.ropes.find(q => q.rope === p.ropeObj); if (!r) fail('has no rope in his hands');
    const after = hold + 1 + b.late, t = after * DT, q = r.at(p.ropeD, t), v = r.moves(p.ropeD, t), T = game.TUNING;
    return { leaving: r, from: { x: q.x, y: q.y - 1.85, z: q.z }, after, v0: T.jumpMinVelocity + (T.jumpVelocity - T.jumpMinVelocity) * Math.min(1, hold * DT / T.jumpChargeTime) + Math.max(0, v.y * .9) };
  }
  return b;
}
const flights = new Map(), NEIGHBOUR = .45;
/** Off a rail he is in a board's air: slower to come down, floating at the top, and no steering. Index 1 is the step that lets go. */
function boardArc(v, most = 130) { const T = game.TUNING, ys = [0, 0]; let y = 0; for (let n = 2; n < most; n++) { const g = (v > 0 ? T.boardRiseGravity : T.boardFallGravity) * (1 - T.boardApexFloat * (1 - Math.min(1, Math.abs(v) / T.boardApexBand))); v -= g * DT; y += v * DT; ys.push(y); } return ys; }

// ------------------------------------------------------------------------------------------------------------ the ride
/** What a listener hears the beat in. */
const ACCENTS = new Set(['leap', 'land', 'double', 'catch', 'letgo', 'grind', 'offrail', 'stomp', 'spin', 'box', 'foe', 'ledge', 'slam', 'kick']);

/**
 * Plays a route and writes down what happened. `route`: a generator function of the hands, or a list of sections [{ id, from, run }].
 *   from      where he starts: 'spawn', the number (or name) of a checkpoint (as after a death there: it and those before it taken), or [x, y, z]
 *   clock     the level's clock, in seconds, at the first step he can act on: everything that moves is a function of it
 *   late      steps by which every BUTTON comes late (6 is a tenth of a second). He does not know of it, so that everything is pressed that much after it should have been
 *   keys      the stick as arrow keys give it: eight ways, all or nothing
 *   seconds   when to give up; watch: called after every step with the hands and what they did
 */
function play(course, route, { from = 'spawn', clock = 0, late = 0, keys = false, seconds = 400, watch = null } = {}) {
  const { level, p } = course, { THREE } = game, LEAD = 20;
  p.respawn(level, true);
  level.time = clock - LEAD * DT; level.update(0); level.update(0);
  if (Array.isArray(from)) p.respawn(level, true, false, { position: new THREE.Vector3(...from), heading: new THREE.Vector3(0, 0, -1) });
  else if (from !== 'spawn') {
    const last = course.checkpoint(from).index;
    for (let i = 0; i <= last; i++) level.activateCheckpoint(level.checkpoints[i], 0, 0, 0, 'silent');
    p.respawn(level, false);
  }
  level.time = clock - LEAD * DT; level.update(0); level.update(0);
  const log = [], stands = [], was = {}, slow = [];
  let step = 0, section = null, still = null, support = null, lastFoot = null, airSteps = 0, airTop = -Infinity, let_go = false, nameless = null; // (nameless: a landing off a climbed lip, whose rock is known a step later)
  const event = (what, name, more) => { if (what === 'section') section = name; log.push({ what, ...(name ? { name } : {}), step, t: r2(step * DT), x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z), section, ...more }); };
  const b = hands(course, { late: 0, keys }); b._event = event;
  const hips = course.exact ? p.animationRig?.jointsById.get('hips')?.node : null, belt = hips?.position.clone(); // (the clips add to where it lies)
  const live = { boxes: level.crates.map(c => c.alive), foes: level.enemies.map(() => true), fruit: level.pickups.map(() => true), cps: level.checkpoints.map(c => c.active) };
  const tick = w => {
    let x = w.x ?? 0, y = w.y ?? 0; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (keys) { const q = l < .3 ? [0, 0] : [Math.abs(x) > .38 * l ? Math.sign(x) : 0, Math.abs(y) > .38 * l ? Math.sign(y) : 0], n = Math.hypot(...q) || 1; x = q[0] / n; y = q[1] / n; }
    const input = makeInput(); input.moveX = Math.round(x * 100) / 100; input.moveY = Math.round(y * 100) / 100;
    for (const k of ['jump', 'spin', 'grab', 'grind']) { const held = !!w[k]; input[`${k}Held`] = held; input[`${k}Pressed`] = held && !was[k]; if (k === 'jump') let_go = input.jumpReleased = !held && !!was.jump; was[k] = held; }
    if (hips) hips.position.copy(belt);
    if (level.cameraViews.length) { const c = level.cameraDirAt(p.pos.x, p.pos.y, p.pos.z); if (c) p.camDir.set(c.x, 0, c.z); } // (the picture's own turning is left out: it stands where the view has it)
    p.beginFixedStep(); p.step(DT, input, level); level.update(DT); p.flushLevelCrateRewards(level); p.commitRenderStep(level); input.consumeEdges();
  };
  for (let i = 0; i < LEAD; i++) tick({});
  const seen = () => ({ state: p.state, ground: p.grounded, up: p.vVel, board: p.freeSkate, twice: p.airJumpUsed, spin: p.spinTimer > 0, slam: p.slamActive, mesh: p.groundHit?.mesh });
  let now = seen(), fail = null, done = false;
  const heard = last => {
    if (now.board !== last.board) event(now.board ? 'board' : 'foot');
    if (now.state !== last.state) {
      if (now.state === 'rope') event('catch', course.labels.get(p.ropeObj?.pivot));
      else if (now.state === 'grind') event('grind', course.rails.find(r => r.rail === p.grindRail)?.name ?? (level.isSurfaceEdgeRail(p.grindRail) ? `the edge of ${course.labels.get(level.edgeSupport(p.grindRail)) ?? '?'}` : 'a line of boxes'));
      else if (now.state === 'hang') event('ledge');
      else if (last.state === 'rope') event('letgo'); else if (last.state === 'grind') event('offrail');
    }
    if (!now.ground && last.ground && now.state === 'air') { if (now.up > 5) event('leap', lastFoot); else event('off', lastFoot); airTop = p.pos.y; }
    if (!now.ground) { airSteps++; airTop = Math.max(airTop, p.pos.y); }
    if (now.twice && !last.twice) event('double');
    else if (now.state === 'air' && last.state === 'air' && now.up > last.up + 5 && !last.ground && last.up < 1) { if (let_go) event('leap', lastFoot, { late: true }); else event('stomp', null, { v: r2(now.up) }); }
    if (now.spin && !last.spin) event('spin');
    if (now.ground && now.state === 'ride') { support = course.supportName(); if (nameless && support) { nameless.name = support; nameless = null; } if (!last.ground && airSteps > 3) event(last.slam ? 'slam' : 'land', support, { fell: r2(airTop - p.pos.y) }); airSteps = 0; if (support) lastFoot = support; else if (log.at(-1)?.what === 'land') nameless = log.at(-1); }
    level.crates.forEach((c, i) => { if (live.boxes[i] !== c.alive) { live.boxes[i] = c.alive; if (!c.alive) event('box', course.boxes[i].name); } });
    level.enemies.forEach((e, i) => { if (live.foes[i] !== e.alive) { live.foes[i] = e.alive; if (!e.alive) event('foe', course.foes[i].name); } });
    level.pickups.forEach((q, i) => { const on = q.alive && !q.magnetOwner; if (live.fruit[i] !== on) { live.fruit[i] = on; if (!on) event('fruit'); } });
    level.checkpoints.forEach((c, i) => { if (live.cps[i] !== c.active) { live.cps[i] = c.active; if (c.active) event('checkpoint', course.checkpoints[i].name); } });
    // standing about: his feet (or hands) going nowhere of themselves
    const idle = now.ground && now.state === 'ride' && !p.freeSkate && b.planar().v < .5 ? 'stands on ' + support : now.state === 'hang' && p.ledgePhase === 'grip' ? 'hangs from a lip' : now.state === 'rope' ? 'hangs on ' + course.labels.get(p.ropeObj?.pivot) : null;
    if (still && still.what !== idle) { still.seconds = r2((step - still.step) * DT); if (still.seconds >= .25) stands.push(still); still = null; }
    if (idle && !still) still = { what: idle, step, t: r2(step * DT), x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z), section };
  };
  const script = function* () { if (!Array.isArray(route)) { yield* route(b); return; } for (const s of route) { event('section', s.id); yield* s.run(b); } }, hand = script();
  while (!done && step * DT < seconds) {
    let next; b._step = step;
    try { next = hand.next(); } catch (error) { if (!(error instanceof Error)) throw error; if (!/ on /.test(error.message)) throw error; fail = error.message; break; }
    if (next.done) break;
    let w = next.value ?? {};
    if (late) { slow.push(w); const { jump, grind, spin, grab } = slow.length > late ? slow.shift() : {}; w = { ...w, jump, grind, spin, grab }; }
    tick(w); step++; b._step = step;
    const last = now; now = seen(); heard(last); watch?.(b, w);
    if (now.state === 'finished') { event('finished'); done = true; }
    if (now.state === 'dead' || now.state === 'gameover' || p.isBailing && !p.checkpointTripActive) { fail = `${p.isBailing && now.state !== 'dead' ? 'thrown' : 'killed'}: ${told(p)}, last on ${lastFoot}`; event('fall', fail); break; }
  }
  if (still) { still.seconds = r2((step - still.step) * DT); if (still.seconds >= .25) stands.push(still); }
  if (!done && !fail && step * DT >= seconds) fail = `out of time: ${told(p)}`;
  const counted = course.boxes.filter(q => q.counts);
  return { ok: !fail, fail, finished: p.state === 'finished', seconds: r2(step * DT), log, stands: stands.sort((a, c) => c.seconds - a.seconds),
    boxes: { broken: counted.filter(q => !q.crate.alive).map(q => q.name), left: counted.filter(q => q.crate.alive).map(q => q.name) },
    foes: { beaten: course.foes.filter(q => !q.alive).map(q => q.name), left: course.foes.filter(q => q.alive).map(q => q.name) },
    fruit: { taken: level.pickups.filter(q => !q.alive).length, of: level.pickups.length, counter: p.fruit }, crystal: !!p.hasCrystal, end: { x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z), on: course.supportName() } };
}

// ---------------------------------------------------------------------------------------------------- reading a ride
/** Its accents as beats, section by section: [[id, [[what, beats since the last one, name], ...]], ...]. A stroke's box within six steps of its Spin or landing is part of it. */
export function beats(ride) {
  const out = [['', []]]; let last = null;
  for (const e of ride.log) {
    if (e.what === 'section') { out.push([e.name, []]); continue; }
    if (!ACCENTS.has(e.what) || (e.what === 'box' || e.what === 'foe') && last !== null && e.step - last < 6) continue;
    out.at(-1)[1].push([e.what, last === null ? 0 : r2((e.step - last) / 28), e.name]); last = e.step;
  }
  return out.filter(([, l]) => l.length);
}
/** A ride in a few lines. `show`: any of 'beats', 'events', 'left'. */
export function tell(ride, show = ['beats']) {
  const l = [`${ride.fail ? `FAILED ${ride.fail}` : ride.finished ? 'finished' : 'done'} | ${ride.seconds} s | boxes ${ride.boxes.broken.length}/${ride.boxes.broken.length + ride.boxes.left.length} | foes ${ride.foes.beaten.length}/${ride.foes.beaten.length + ride.foes.left.length} | fruit ${ride.fruit.taken}/${ride.fruit.of}`];
  const at = ride.stands.filter(s => s.what.startsWith('stands')), sum = at.reduce((n, s) => n + s.seconds, 0);
  l.push(`  stood still ${r2(sum)} s in all; longest: ${ride.stands.slice(0, 4).map(s => `${s.seconds} s ${s.what} (${s.section ?? ''} ${s.t} s)`).join('; ')}`);
  if (show.includes('beats')) for (const [id, list] of beats(ride)) l.push(`  ${id.padEnd(10)} ${list.map(([w, n]) => `${n} ${w}`).join('  ')}`);
  if (show.includes('events')) for (const e of ride.log) l.push(`  ${String(e.t).padStart(7)}  ${e.what.padEnd(10)} ${e.x}, ${e.y}, ${e.z}  ${e.name ?? ''}${e.v ? ` ${e.v} m/s` : ''}${e.hold ? ` (hold ${e.hold}${e.double ? ', double ' + e.double : ''}${e.window ? `, window ${e.window} steps` : ''})` : ''}${e.fell ? ` fell ${e.fell}` : ''}`);
  if (show.includes('left')) for (const n of ride.boxes.left) l.push(`  left: ${n}`);
  return l.join('\n');
}

// ------------------------------------------------------------------------------------------------------------ the phrases
/**
 * How the course is played: for every phrase `run`, the clean way from one checkpoint to the next, and `all`, the same with every box, the crystal and the way back
 * into the ride. Written against the names and places of src/levels/nightworks.ts.
 */
function route(course, { PHRASES, PLACES: P, WHEEL }) {
  const c = course, { L1, L3, L5, L7, L9, X3, X5, X7, X9, XC, FIVE } = P;
  const rock = name => { const q = c.platforms.find(q => q.name === name); if (!q) throw new Error(`there is no rock called "${name}"`); return q; };
  const moving = (name, ...ns) => ns.map(n => c.mover(`${name} ${n}`)), turning = (name, ...ns) => ns.map(n => c.pads.find(q => q.name === `${name} ${n}`) ?? rock(`${name} ${n}`)); // (some of a row take turns, some stay)
  const boxes = name => c.boxes.filter(q => q.name === name || q.name.startsWith(`${name}:`)), standing = name => boxes(name).filter(q => q.alive);
  const flat = (b, q) => Math.hypot(q.x - b.p.pos.x, q.z - b.p.pos.z);

  // ---------------------------------------------------------------------------------------------------------------- moves
  const walk = (b, x, z, within = 1) => b.to([x, z], { within });
  /** A move with a Spin in it at each of these moments, once each (or for as long as it lasts, if it is one to be met `again`) and never two within a beat. */
  const spinning = function* (b, move, ...moments) {
    const due = [...moments]; let left = 0, rest = 0;
    for (const w of move) { rest--; const i = rest <= 0 ? due.findIndex(met => met(b.p.pos)) : -1; if (i >= 0) { if (!due[i].again) due.splice(i, 1); left = 3; rest = 30; } yield left-- > 0 ? { ...w, spin: true } : w; }
  };
  const again = moment => Object.assign(moment, { again: true });
  const met = (b, name) => () => { const q = c.enemy(name); return q.alive && flat(b, q.at()) < 1.2 + .25 * b.planar().v; }; // (a Spin lasts .45 s: it begins as far off as he runs in half of that)
  const near = (b, name, d = 2.1, low = -.5, high = 2.1) => () => standing(name).some(q => flat(b, q.at()) < d && q.at().y - b.p.pos.y > low && q.at().y - b.p.pos.y < high); // (as far up and down as a Spin reaches)
  const past = (axis, value) => pos => axis === 'north' ? pos.z < value : pos.x > value;
  /** On to the next checkpoint and through it: a Spin when it comes in reach. */
  const bank = function* (b, where, ...also) {
    if (c.level.timeTrial) return; // (against the stopwatch there are none)
    const q = c.checkpoints.find(q => q.name.endsWith(`: ${where}`)), o = q.at(), way = [o.x - b.p.pos.x, o.z - b.p.pos.z], east = Math.abs(way[0]) > Math.abs(way[1]), k = east ? 0 : 1, to = [o.x, o.z]; to[k] += 2.2 * Math.sign(way[k]);
    yield* spinning(b, b.until(() => !q.alive && (b.p.pos[east ? 'x' : 'z'] - to[k]) * Math.sign(way[k]) > -1.4, () => to, 400, q.name), ...also, again(() => q.alive && Math.max(Math.abs(o.x - b.p.pos.x), Math.abs(o.z - b.p.pos.z)) < 1.5 + .06 * b.planar().v));
  };
  /** Spins where he stands, and waits for it to be over. */
  const spin = function* (b) { yield* b.spin(); yield* b.hold(null, 24); };
  /** Runs at a box and jumps on to its lid. `take`: how far before its middle he leaves the ground. */
  const onTo = function* (b, box, { take = 4.7, hold = 2 } = {}) {
    const at = () => [box.at().x, box.at().z]; yield* b.until(() => flat(b, box.at()) < take + (hold + 1) * RUN, at, 300, 'the run at the box'); yield* b.jump({ hold, aim: at }); yield* thrown(b, box);
  };
  /** In the air: comes down on a lid and is thrown up again. */
  const thrown = function* (b, box) {
    let was = b.p.vVel; yield* b.until(() => { const hit = b.p.vVel > was + 5 && was < 0; was = b.p.vVel; if (b.p.grounded) b.fail(`stands beside ${box.name}`); return hit; }, () => [box.at().x, box.at().z], 150, `the lid of ${box.name}`);
  };
  /** Bars end to end, as a hand does it: Jump let go in the last two metres, Grind pressed again for the next one. He is in the air already when this begins. */
  const bars = function* (b, ...names) {
    const p = b.p; let k = 0; yield* b.until(() => p.state === 'grind', () => ({ ...b.want('E'), grind: k++ > 3 }), 120, names[0]);
    for (const name of names.slice(1)) {
      yield* b.until(() => p.state !== 'grind' || b.toGo() < 1.9, () => ({ ...b.lean(), grind: true }), 300, 'the end of the bar'); for (let i = 0; i < 4; i++) yield { ...b.lean(), jump: true, grind: true }; yield* b.until(() => p.state !== 'grind', null, 30, 'the hop');
      yield* b.until(() => p.state === 'grind' || p.grounded, i => ({ grind: i % 8 < 5 }), 90, name); if (p.state !== 'grind') b.fail(`missed ${name}`);
    }
  };
  /** Holds Grind until he is on the ground again, along whatever takes it on the way. */
  const grindOn = b => b.until(() => b.p.grounded && b.p.state === 'ride', () => b.p.state === 'grind' ? { ...b.lean(), grind: true } : { grind: true }, 500, 'the ground');
  /** Two rocks side by side, row after row: on to the one that is there when he comes down and stays long enough for the next hop. */
  const zip = function* (b, rows) {
    for (const row of rows) {
      let plan = null, pick = null;
      for (let n = 0; n < 700 && !plan; n++) {
        const here = c.surfaceUnder(); if (!here) { if (b.p.state === 'hang') { yield* b.land({}); continue; } b.fail('fell between the rocks'); }
        const v = b.planar(), run = v.v > 1.5 ? v : null;
        if (n > 4 && (!run || v.v > 7.2)) for (const q of row) for (const hold of [2, 12, 24]) {
          if (plan) continue; const f = b.forecast(q, { hold, margin: .3, lead: run }), leave = (hold + b.late + 1) * DT;
          if (f && (here.still || here.on(leave)) && (q.still || q.left((f.after + f.n) * DT) > .95) && (!run || here.under(b.p.pos.x + run.x * (leave + .04), b.p.pos.z + run.z * (leave + .04), 0, .05))) { plan = { ...f, hold }; pick = q; }
        }
        if (plan) break;
        const soon = row.length > 1 ? row.find(q => q.on(.8)) : row[0], [x, z] = here.brink([(soon.at().x + here.at().x * 2) / 3, soon.at().z], { inset: .3 }), d = Math.hypot(x - b.p.pos.x, z - b.p.pos.z);
        yield d < .3 || v.v * v.v / 40 > d - .25 ? {} : b.want([x, z]);
      }
      if (!plan) b.fail('no rock of the row came'); const v = b.planar(), run = v.v > 1.5 ? v : null;
      yield* b.go(pick, { hold: plan.hold, plan, still: !run, aim: run ? { dx: run.x, dz: run.z, pace: Math.min(1, run.v / 9) } : null });
    }
  };
  /** Straight on along the middle of the pairs, a tap at each brink: it is there under his feet whatever the two do. `brinks`: where each floor ends. */
  const straightOn = function* (b, brinks) {
    const p = b.p, north = () => [X3, p.pos.z - 4];
    for (const z of brinks) { yield* b.until(() => p.grounded && p.pos.z - z < .4 + 3 * RUN, north, 200, 'the next brink'); yield* b.jump({ hold: 2, aim: north }); yield* b.land({ aim: north }); }
  };
  /** The robot: one Spin for the box in its arms. It staggers back three metres, and when he gets there one for itself. */
  const robot = function* (b, name, line, way) {
    const bot = c.enemy(name), on = way === 'east' ? () => [9999, line] : () => [line, b.p.pos.z - 4], there = met(b, name); // (going north he lines up with it on the way: it flies just as he hits it)
    yield* b.until(() => flat(b, bot.at()) < 2.6 + .33 * b.planar().v, on, 300, 'the robot'); yield* b.spin(on()); yield* b.hold(on, 24); yield* b.until(() => there() || !bot.alive, on, 60, 'the robot once more'); yield* b.spin(on()); yield* b.until(() => !bot.alive, on, 30, 'his Spin at the robot');
  };
  /** Where he comes down on a scale, from its middle: his line runs over the far side of the stone. */
  const ON_THE_LINE = [-1.6, L7 - c.mover('Scale 1').spec.base.z];
  /** One of the scales: up on it, a Spin at each box behind his back as it comes by; tells when it is at its top. */
  const scale = function* (b, n) {
    const q = c.mover(`Scale ${n}`), mine = () => standing(`Scale ${n}`).find(o => o.at().y + .58 > b.p.pos.y - .2 && o.at().y - .58 < b.p.pos.y + 1.6), top = q.spec.base.y + q.mesh.geometry.boundingBox.max.y + 1.6; let busy = 0;
    yield* b.until(() => q.moves().y < .6 && q.top() > top, () => {
      const box = mine(), at = [q.at().x + (standing(`Scale ${n}`).length ? -.1 : 1.5), L7]; busy--; if (box && busy <= 0 && Math.max(Math.abs(box.at().x - b.p.pos.x), Math.abs(box.at().z - b.p.pos.z)) < 1.6) busy = 24;
      const w = Math.hypot(at[0] - b.p.pos.x, at[1] - b.p.pos.z) > .25 ? b.want(at) : {}; return busy > 21 ? { ...w, spin: true } : w; }, 400, 'its top');
  };
  /** From where he stands: waits for a stone of the wheel that comes up within a jump, and gets on; if his hands find another lip instead, once more. */
  const onTheWheel = function* (b, side = () => true) {
    const stones = moving('Wheel', 1, 2, 3, 4);
    for (let i = 0; i < 5; i++) {
      let next = null, hold = 2; yield* b.until(() => { for (const q of stones) if (side(q) && q.moves(.4).y > .8) for (const h of [2, 12, 24]) if (!next && b.forecast(q, { hold: h, margin: .35 })) { next = q; hold = h; } return !!next; }, null, 900, 'a stone of the wheel');
      const air = () => { const at = next.at(), dx = at.x - b.p.pos.x, dz = at.z - b.p.pos.z; return Math.hypot(dx, dz) < .3 ? {} : b.stick(dx, dz, Math.min(1, Math.hypot(dx, dz))); };
      yield* b.jump({ hold, aim: k => k < hold ? null : air(), still: true }); yield* b.land({ aim: air }); const at = c.surfaceUnder(); if (at?.name.startsWith('Wheel')) return at; yield* b.hold(null, 12);
    }
    b.fail('never got on the wheel');
  };
  const crossing = function* (b) {
    yield* b.to([X5, P.court.n + 1.4], { within: .8 }); yield* b.stride(moving('Crossing', 1, 2)); yield* b.stand(() => c.mover('Crossing 2').brink('N', { inset: .5 }));
    yield* b.catchRail(c.rail('The bar that sways'), { way: 'N', ready: b.leadsTo(c.rail('The bar that sways'), rock('The foot')) }); yield* b.grind(); yield* b.land({ on: rock('The foot') }); yield* b.stepOff();
  };
  const nave = b => b.onTheBeat([...turning('Nave', 1, 2, 3, 4), rock('The nave: the stone that stays'), ...moving('Nave lift', 1, 2), rock('The great wall: the court')], { back: 4.8, floor: 30 });
  /** From the court of the great wall round the corner on to its spit. */
  const roundTheCorner = function* (b) { yield* walk(b, X7 + 4.4, P.wallIn.s - 8.6); yield* walk(b, X7 + 8, L7, 1.2); };
  const noteSpins = function* (b) {
    const p = b.p, start = P.lantern.n - .8, buffer = c.enemy('The buffer at the end of the note'); yield* b.until(() => p.pos.z - P.lantern.n < 1.9, 'N', 200, 'the brink'); yield* b.jump({ hold: 6, aim: 'N' });
    yield* b.until(() => p.state === 'grind', i => ({ ...b.want('N'), grind: i > 3 }), 90, 'the long note'); const beats = [4.5, 8.9, 13.2, 17.4]; let i = 0, left = 0;
    yield* b.until(() => p.state !== 'grind', () => { if (i < beats.length && start - p.pos.z > beats[i] - .3) { i++; left = 3; } if (buffer.alive && p.pos.z - buffer.at().z < 4.4 && left <= -26) left = 3; return { ...b.lean(), grind: true, spin: left-- > 0 }; }, 400, 'the end of it');
    yield* b.land({ on: rock('The plank: the court') }); yield* b.stepOff();
  };
  const ropes = function* (b, last) { yield* b.catchRope(c.rope('Rope 1')); yield* b.swingTo(c.rope('Rope 2')); yield* b.swingTo(c.rope('Rope 3')); yield* b.swingTo(last); };
  /** On a rope: slides down to its lower half if he has caught it high up, and spins when it is as far out as it goes, at what is there. */
  const atTheFarEnd = function* (b, name, thing) {
    const q = c.rope(name), out = () => b.p.pos.x - q.rope.anchor.x; yield* b.until(() => b.p.ropeD > 4.4, () => ({ y: -1 }), 200, 'the lower half of the rope'); yield* b.until(() => b.p.ropeD < 6.4, () => ({ y: 1 }), 200, 'a hold above the knot');
    for (let i = 0; i < 3 && thing().some(o => o.alive); i++) { yield* b.until(() => out() > 1.9 && thing().every(o => Math.hypot(b.p.pos.x - o.at().x, b.p.pos.y + .9 - o.at().y, b.p.pos.z - o.at().z) < 1.8), null, 500, `the far end of ${name}`); yield* b.spin(); yield* b.hold(null, 26); }
  };
  const upTheCrown = function* (b) {
    yield* b.cross(rock('The crown: a step')); yield* b.cross(rock('The crown')); yield* b.until(() => b.p.state === 'finished', [XC, P.gateZ], 600, 'the gate');
  };

  // -------------------------------------------------------------------------------------------------------------- phrases
  const ways = {
    snake: {
      *run(b) {
        yield* spinning(b, walk(b, 0, -11.5), past('north', 1.2), past('north', -3.2), past('north', -7.4)); yield* b.stride([...moving('Snake', 1, 2, 3, 4), rock('The cliff: the way in')]);
        yield* walk(b, 0, P.cliffIn.s - 2.6, .5); yield* spinning(b, walk(b, 0, L1 + 1), met(b, 'The crab that is a ball'), near(b, 'The wall of six where the road ends')); yield* bank(b, 'the cliff');
      },
      *all(b) {
        for (const [q, s, rim] of [[c.pad('Drum 1'), -1, P.jetty.w], [c.pad('Drum 2'), 1, P.jetty.e]]) { yield* b.stand([rim - .4 * s, q.at().z]); const hop = () => b.forecast(q, { hold: 2, margin: .4 }) ?? b.forecast(q, { hold: 12, margin: .4 }); yield* b.until(() => { const f = hop(); return f && q.on((f.after + f.n) * DT) && q.left((f.after + f.n) * DT) > 1.4; }, null, 600, q.name); const f = hop(); yield* b.go(q, { hold: f.after > 6 ? 12 : 2, plan: f }); yield* b.spin(); yield* b.cross(rock('The jetty'), { edge: [q.at().x - 2.1 * s, q.at().z] }); }
        yield* b.stand([0, 1]);
        yield* spinning(b, walk(b, 0, -11.5), past('north', 0), past('north', -3.6), past('north', -7.8)); yield* b.stride(moving('Snake', 1, 2));
        for (const [n, side, name] of [[2, 1, 'How far the stones go: east'], [3, -1, 'How far the stones go: west']]) { const q = c.mover(`Snake ${n}`), box = c.box(name); if (n === 3) yield* b.cross(q); const place = () => [q.at().x + side * .9, q.at().z]; yield* b.until(() => Math.abs(box.at().x - b.p.pos.x) < 1.5, () => Math.hypot(place()[0] - b.p.pos.x, place()[1] - b.p.pos.z) < .3 ? {} : b.want(place()), 700, 'the end of its way'); yield* b.spin(); yield* b.hold(null, 10); }
        yield* b.cross(c.mover('Snake 4')); yield* b.cross(rock('The cliff: the way in')); yield* b.stand([0, P.cliffIn.s - 2.2]); yield* spinning(b, walk(b, 0, L1 + 2.6), met(b, 'The crab that is a ball'), near(b, 'The wall of six where the road ends'));
        if (standing('The wall of six where the road ends').length) { yield* walk(b, 0, P.cliffIn.s - 8, .5); yield* spin(b); }
        yield* b.stand([-3, L1 - .6]); yield* b.cross(rock('The cliff: a step at its foot')); const road = boxes('The road on the cliff'); yield* b.stand([-6.8, L1 + .2]); yield* spin(b); yield* b.jump({ hold: 12, aim: 'N' }); yield* b.until(() => b.p.grounded && b.p.pos.y > 5.3, () => [-7.4, L1 - 5], 300, 'the top of the cliff'); // (from the second step he pulls himself up as he runs)
        for (const box of road.slice(1)) yield* through(b, box, () => [99, box.at().z - 1]);
        yield* b.until(() => b.p.grounded && b.p.pos.y < 1, 'S', 200, 'the spit'); yield* bank(b, 'the cliff');
      },
    },
    swell: {
      *run(b) {
        yield* walk(b, 10, L1); yield* b.stride([...moving('Swell', 1, 2, 3, 4, 5), rock('The runway: the quay')]); yield* spinning(b, walk(b, X3, L1), met(b, 'Not from above')); yield* startingGun(b);
      },
      *all(b) {
        yield* walk(b, 10, L1); yield* b.stride(moving('Swell', 1, 2, 3)); const top = c.mover('Swell 3'), over = () => [top.at().x, L1]; yield* b.until(() => top.top() > 5.9 && top.moves().y > -.2, over, 400, 'the crest');
        yield* b.jump({ hold: 24, aim: over }); yield* b.double({ aim: over }); yield* b.land({ aim: over }); yield* b.path([...moving('Swell', 4, 5), rock('The runway: the quay')]); yield* spinning(b, walk(b, X3, L1), met(b, 'Not from above')); yield* startingGun(b, true);
      },
    },
    zipper: {
      *run(b) { yield* zipper(b); yield* bank(b, 'the crescent'); },
      *all(b) {
        yield* zipper(b, true); yield* bank(b, 'the crescent');
      },
    },
    drawbridge: {
      *run(b) { yield* drawbridge(b); yield* walk(b, X5, L3); yield* bank(b, 'the gate stones'); },
      *all(b) {
        yield* drawbridge(b); const right = rock('The gate stone on the right'), bang = c.box('The lintel: the !'); yield* b.stand([X5 + 5.2, L3 - 4.4]); yield* b.jump({ hold: 24, still: true }); yield* b.double({}); yield* b.land({ aim: () => [X5 + 4.6, L3 - 9.6] }); yield {}; if (b.p.pos.y < right.top() - .2) b.fail('is not on the right post');
        yield* b.stand([X5 + 5, L3 - 9.5]); yield* spin(b); if (!bang.crate.bangUsed && standing('The lintel').some(q => q.crate.pending)) b.fail('the lintel is still an outline'); yield* b.stand([X5 + 4.8, L3 - 9.6]);
        for (const box of standing('The lintel').sort((a, e) => e.at().x - a.at().x)) if (box.alive) yield* onTo(b, box);
        yield* b.land({ aim: () => [X5 - 5.3, L3 - 9.6] }); yield* b.until(() => b.p.grounded && b.p.pos.y < P.gateY + 1, 'S', 300, 'the court');
        yield* b.stand([X5, L3 - 8.4]); yield* bank(b, 'the gate stones');
      },
    },
    crossing: {
      *run(b) { yield* crossing(b); const all = boxes('For the board to burst').sort((a, e) => flat(b, a.at()) - flat(b, e.at())), line = all[0].at().x; yield* walk(b, line, all[0].at().z + 3, .8); yield* through(b, all[0], () => [line, -99999]); yield* b.cross(rock('The foot: a step up')); yield* bank(b, 'the foot'); },
      *all(b) {
        yield* crossing(b); for (let i = 0; i < 3 && standing('For the board to burst').length; i++) { const q = standing('For the board to burst')[0].at(); yield* b.stand([q.x + .1, q.z + 1.35], { within: .25 }); yield* spin(b); }
        yield* b.cross(rock('The foot: a step up')); yield* bank(b, 'the foot');
      },
    },
    five: {
      *run(b) {
        yield* b.stride([...moving('Slow lift', 1, 2), rock('The balcony: the way in')]); yield* walk(b, X5, L5); yield* bank(b, 'the balcony');
      },
      *all(b) {
        const p = b.p, match = c.box('The match'), five = c.box('Count five'); yield* b.stand([FIVE, P.foot.n + 2]); yield* b.until(() => p.pos.z - P.foot.n < .75, 'N', 100, 'the brink'); yield* b.jump({ hold: 2, aim: 'N' }); yield* thrown(b, match);
        for (let i = 0; i < 5; i++) yield* thrown(b, five); if (standing('The bridge that five bounces count in').some(q => q.crate.pending)) b.fail('five bounces, and no bridge');
        yield* b.until(() => p.state === 'grind' || p.grounded, i => ({ ...b.want('N'), grind: i > 12 }), 120, 'the bridge'); yield* grindOn(b); yield* b.stepOff(); yield* walk(b, X5, L5); yield* bank(b, 'the balcony');
      },
    },
    ropes: {
      *run(b) { yield* robot(b, 'Goods outwards: the robot', L5, 'east'); yield* b.hold(null, 4); yield* ropes(b, rock('The yard: the quay')); yield* walk(b, X7, L5); yield* bank(b, 'the yard'); },
      *all(b) {
        yield* robot(b, 'Goods outwards: the robot', L5, 'east'); yield* b.hold(null, 4); yield* b.catchRope(c.rope('Rope 1')); const mark = boxes('Where to let go');
        yield* atTheFarEnd(b, 'Rope 1', () => [mark[0]]); yield* b.swingTo(c.rope('Rope 2')); yield* atTheFarEnd(b, 'Rope 2', () => [mark[1]]); yield* b.swingTo(c.rope('Rope 3')); yield* atTheFarEnd(b, 'Rope 3', () => [c.enemy('Where to let go, with teeth')]);
        yield* b.swingTo(rock('The yard: the quay')); yield* walk(b, X7, L5); yield* bank(b, 'the yard');
      },
    },
    nave: {
      *run(b) { yield* b.to([X7, P.yard.n + 7], { within: .8 }); yield* nave(b); yield* bank(b, 'the great wall'); },
      *all(b) {
        const tower = boxes('Eat it from the top'), at = tower[0].at(), fuse = c.box('The head of the fuse'); yield* b.stand([at.x + 4.6, at.z]); yield* b.jump({ hold: 24, still: true }); yield* b.double({});
        for (const box of [...tower].reverse()) yield* thrown(b, box); yield* b.land({ aim: () => [at.x + 5.4, at.z] }); yield* b.stand([X7 + 2, P.yard.n + 12]); yield* b.wait(() => !tower[0].alive, { what: 'the end of the tower' });
        yield* b.to([fuse.at().x - 5, fuse.at().z + 2.5], { within: .5 }); yield* onTo(b, fuse, { take: 4.4 }); yield* b.land({ aim: () => [X7 + 1, P.yard.n + 2] });
        yield* b.onTheBeat([...turning('Nave', 1, 2, 3, 4), rock('The nave: the stone that stays')], { back: 4.6 }); yield* b.stand([X7, P.naveRest.z]); yield* b.wait(() => boxes('What the fuse fills in: a gate of four').every(q => !q.crate.pending), { what: 'the gate' }); yield* spin(b);
        yield* b.path([...moving('Nave lift', 1, 2), rock('The great wall: the court')]); yield* bank(b, 'the great wall');
      },
    },
    scales: {
      *run(b, every = false) {
        if (every) { const ring = c.enemy('The ring of fire'), o = ring.at().clone(); yield* b.stand([o.x + 4.6, o.z + 3.4]); yield* ringOfFire(b, ring, o); } // (`o`: where it stands. Spun, it flies)
        yield* roundTheCorner(b); const first = c.mover('Scale 1'), hop = () => b.forecast(first, { hold: 2, margin: .4, spot: ON_THE_LINE }); yield* b.stand([P.wallSpit.e - .5, L7]); yield* b.until(() => { const f = hop(); return f && first.moves(.8).y > .3 && first.top(f.n * DT) < P.wallY + .7; }, null, 400, 'the first scale'); yield* b.go(first, { hold: 2, spot: ON_THE_LINE, plan: hop() });
        for (const [n, next] of [[1, c.mover('Scale 2')], [2, c.mover('Scale 3')], [3, rock('The hearth')]]) { yield* scale(b, n); yield* b.cross(next, n < 3 ? { spot: ON_THE_LINE } : {}); } yield* bank(b, 'the hearth');
      },
      *all(b) { yield* ways.scales.run(b, true); },
    },
    wheel: {
      *run(b) { yield* b.stand(() => rock('The hearth').brink([WHEEL.x, L7])); yield* onTheWheel(b); yield* b.cross(rock('The lantern: the quay')); yield* whirlers(b); },
      *all(b) {
        const eye = c.pad('The eye of the wheel'); for (const s of [-1, 1]) { yield* b.stand([P.fireX + 2.3 * s, L7 - 1.2]); yield* spin(b); }
        yield* b.stand(() => rock('The hearth').brink([WHEEL.x, L7])); yield* onTheWheel(b, () => eye.on(1.7) && eye.left(1.7) > 1); // (every second stone comes by while the eye is a ghost)
        yield* b.until(() => { const f = b.forecast(eye, { hold: 2, margin: .35 }); return f && eye.left((f.after + f.n) * DT) > .8; }, null, 120, 'the hop into the eye'); yield* b.go(eye, { hold: 2, plan: b.forecast(eye, { hold: 2, margin: .35 }) }); yield* b.spin(); yield* b.hold(null, 20);
        if (standing('Two in the eye').length) yield* spin(b); yield* onTheWheel(b, q => q.at().x < WHEEL.x + 1); yield* b.cross(rock('The lantern: the quay')); yield* whirlers(b);
      },
    },
    note: {
      *run(b) { yield* noteSpins(b); yield* spinning(b, walk(b, X9, L9 + 3.4, .9), near(b, 'Three abreast for the board to burst', 1.8)); yield* bank(b, 'the plank'); },
      *all(b) {
        yield* noteSpins(b); for (let i = 0; i < 3 && standing('Three abreast for the board to burst').length; i++) { const q = standing('Three abreast for the board to burst')[0].at(); yield* b.stand([q.x + .1, q.z + 1.35], { within: .25 }); yield* spin(b); }
        yield* walk(b, X9, L9 + 3.4, .8); yield* bank(b, 'the plank');
      },
    },
    encore: {
      *run(b) { yield* encore(b); },
      *all(b) { yield* encore(b, true); },
    },
    crown: {
      *run(b) {
        if (Math.abs(b.p.pos.x - XC) > 1) yield* b.stand([XC, L9 - .8]); yield* robot(b, 'The last match: a robot with a life', XC, 'north'); yield* b.stride([rock('The avenue')]);
        yield* spinning(b, b.to([XC, P.avenue.n + 4], { within: 1 }), near(b, 'Over the last fuse', 2.3)); yield* upTheCrown(b);
      },
      *all(b) {
        if (Math.abs(b.p.pos.x - XC) > 1) yield* b.stand([XC, L9 - .8]); yield* robot(b, 'The last match: a robot with a life', XC, 'north'); yield* b.stride([rock('The avenue')]);
        yield* spinning(b, b.to([XC, P.avenue.n + 4], { within: 1 }), near(b, 'Over the last fuse', 2.3)); yield* b.hold(null, 40);
        yield* b.cross(rock('The crown: a step')); yield* b.cross(rock('The crown')); const green = c.box('The green !'); yield* b.to([green.at().x + 1.4, green.at().z], { within: .5 }); yield* spin(b); yield* b.hold(null, 90);
        yield* b.until(() => b.p.state === 'finished', [XC, P.gateZ], 600, 'the gate');
      },
    },
  };
  // (what a clean run and a full one do alike)
  function* startingGun(b, every = false) { if (every) { yield* b.to([X3 - 1.4, L1 - 1.6], { within: .4 }); yield* onTo(b, c.box('The first TNT'), { take: 4.4 }); yield* b.land({ aim: () => [X3, L1 - 13] }); } yield* bank(b, 'the runway'); }
  function* zipper(b, every = false) {
    yield* straightOn(b, [P.runway.n, ...[1, 2, 3].map(n => c.pad(`Zipper ${n} left`)).map(q => q.at().z - q.d / 2)]); if (every) { yield* b.stand([X3, P.zipRest.z + .6]); for (let i = 0; i < 5 && standing('Five hits to watch the rocks by').length; i++) yield* spin(b); } else yield* b.spin([X3 + .3, P.zipRest.z]);
    yield* zip(b, [[c.pad('Zipper 4')], [rock('Zipper 5')], [rock('The crescent: the way in')]]); yield* walk(b, X3, L3);
  }
  function* drawbridge(b) { yield* b.to([P.horn.e - 7, L3], { within: .6 }); const tnt = c.box('Light it as you leave').at().x; yield* onTo(b, c.box('Light it as you leave')); yield* b.until(() => b.p.pos.x > tnt + 1.1, 'E', 30, 'the air behind the TNT'); yield* bars(b, 'Bridge 1', 'Bridge 2', 'Bridge 3'); yield* grindOn(b); yield* b.stepOff(); }
  function* whirlers(b) { yield* walk(b, X9, L7); yield* spinning(b, walk(b, X9, L7 - 13), met(b, 'Whirler 1'), met(b, 'Whirler 2')); yield* bank(b, 'the lantern'); }
  /** A box in his way: a Spin at it, going on toward `aim`, and one more if that came too early or too late. */
  function* through(b, q, aim) {
    for (let i = 0; i < 4 && q.alive; i++) { yield* b.until(() => flat(b, q.at()) < 1.3 + .16 * b.planar().v, aim, 200, q.name); yield* b.spin(aim()); let n = 0; yield* b.until(() => !q.alive || ++n > 28, i ? null : aim, 40, 'it to break'); }
  }
  function* encore(b, every = false) {
    yield* walk(b, X9 + 2, L9, .8); yield* spinning(b, walk(b, P.plank.w + 3, L9, .6), met(b, 'The crab on the plank')); if (every) for (let i = 0; i < 3 && standing('Pins on the plank').length; i++) { yield* b.to([standing('Pins on the plank')[0].at().x - 1.6, L9], { within: .5 }); yield* spin(b); }
    yield* walk(b, P.plank.e - 7, L9, .5); const flight = () => near(b, 'A Spin in the flight', 2.1, -2, 4); yield* b.stride(moving('Encore', 1, 2)); yield* spinning(b, b.path(turning('Encore', 3, 4)), flight()); // (from the lift he sees when the quick rock comes)
    yield* b.catchRail(c.rail('Encore 5'), { way: 'E', run: 'E' }); yield* b.grind(); yield* b.land({ on: rock('The last stone') }); yield* b.stepOff(); const [low, high] = boxes('On the last stone').sort((a, e) => a.at().x - e.at().x); yield* through(b, low, () => [99999, L9]); yield* b.cross(rock('The last stone: a step up')); yield* through(b, high, () => [99999, L9]); yield* b.catchRope(c.rope('The last rope'));
    if (every) yield* atTheFarEnd(b, 'The last rope', () => boxes('The last place to let go')); yield* b.swingTo(rock('The terrace')); yield* bank(b, 'the terrace');
  }
  /** Between two rings: in when the disc has gone out, once round the post with a Spin at each box, and the last Spin is for the post. */
  function* ringOfFire(b, ring, o) {
    const e = ring.enemy; yield* b.until(() => e.state === 'wave', null, 400, 'a ring'); yield* b.until(() => e.state === 'recover', null, 60, 'its end');
    for (const [dx, dz] of [[1.55, 1.55], [-1.55, 1.55], [-1.55, -1.55], [1.55, -1.55]]) { if (!standing('Inside the ring').length) break; yield* b.to([o.x + dx, o.z + dz], { within: .5 }); yield* b.spin(); yield* b.hold(null, 12); }
  }
  return PHRASES.map(({ id, name, from }) => ({ id, name, from, ...ways[id] }));
}

// ------------------------------------------------------------------------------------------------------- from the command line
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), flag = n => args.includes(`--${n}`), value = (n, or) => +(args.find(a => a.startsWith(`--${n}=`))?.split('=')[1] ?? or), only = args.find(a => !a.startsWith('--'))?.split('+');
  let failed = 0;
  await withTorchlightBot(async ({ course, list, source }) => {
    const every = flag('all'), show = flag('events') ? ['events'] : ['beats', ...(every ? ['left'] : [])], options = { late: value('late', 0), keys: flag('keys') }, hand = q => ({ ...q, run: every ? q.all : q.run });
    if (!only && !flag('rounds') && !flag('clocks')) { const ride = course.play(list.map(hand), { ...options, clock: value('clock', 0) }); console.log(tell(ride, show)); failed = +!ride.ok; return; }
    if (flag('clocks')) {
      const at = new Map(), waits = new Map(), note = (map, key, value) => map.set(key, [...map.get(key) ?? [], value.toFixed(1)]), seconds = [];
      for (let k = 0; k < 8; k++) { const clock = k * 2.125 * source.BEAT, ride = course.play(list.map(hand), { ...options, clock }); failed += +!ride.ok; if (!ride.ok) console.log(ride.fail); seconds.push(ride.seconds.toFixed(1));
        for (const e of ride.log) if (e.what === 'checkpoint') note(at, e.name, (clock + e.t) / source.BEAT % 8); for (const s of ride.stands) if (s.seconds > .5) note(waits, s.what, s.seconds); }
      console.log('the beat of the eight at which each ride comes to'); for (const [name, beats] of at) console.log(`  ${name.padEnd(34)} ${beats.join('  ')}`);
      console.log('seconds it stands or hangs still'); for (const [what, list] of waits) console.log(`  ${what.padEnd(50)} ${list.join('  ')}`); console.log(`whole rides: ${seconds.join('  ')} s`); return;
    }
    for (const q of list) {
      if (only && !only.includes(q.id)) continue; const N = flag('rounds') ? 8 : 1, rides = [];
      for (let k = 0; k < N; k++) rides.push(course.play([hand(q)], { ...options, from: q.from, clock: value('clock', 20) + k * 2.125 * source.BEAT, seconds: 90 })); // (two beats and an eighth on, so that each falls on another part of the beat)
      if (N === 1) { console.log(tell(rides[0], show)); failed += +!rides[0].ok; continue; }
      const good = rides.filter(ride => ride.ok), times = good.map(ride => ride.seconds).sort((a, c) => a - c); failed += N - good.length;
      console.log(`${q.id.padEnd(11)} ${good.length} of ${N}  ${times.length ? `${times[0]} to ${times.at(-1)} s, stands still at most ${Math.max(...good.map(ride => ride.stands.filter(s => s.what.startsWith('stands')).reduce((n, s) => n + s.seconds, 0))).toFixed(1)} s` : ''}`);
      for (const ride of rides) if (!ride.ok) console.log(`            ${ride.fail}`);
    }
  }, { exact: flag('exact') });
  process.exit(failed ? 1 : 0);
}
