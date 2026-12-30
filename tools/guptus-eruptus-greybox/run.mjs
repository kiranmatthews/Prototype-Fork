// One ride over the course, by stick and buttons alone: asks the hands of each verse for the next input, listens to what happens, and says how it
// went. Nothing here places him, pushes him or skips anything. The same code rides in Node (play.mjs) and in the real page (browser.mjs).
import { DT, hands, reflex } from './hands.mjs';
import { BEAT } from './parts.mjs';

const HELD = ['jump', 'spin', 'grind', 'grab', 'transfer'], STOMPS = [15.6, 19.2, 19.56, 21, 24];
/** What tells a listener where the beat is. */
const ACCENTS = new Set(['bounce', 'catch', 'letgo', 'rail', 'offrail', 'land', 'kick', 'hop', 'out', 'stomp', 'foe', 'box', 'air']);

/** Sets him down at the start of scene `scene` (on its checkpoint), with the level's clock at `clock`. */
export function enter({ player: p, level: l, scene: world }, plan, { scene = 0, cp = 0, clock = 0 } = {}) {
  p.competitionMode = false; p.endlessDeaths = true; p.setCampaignRelics?.({ crystal: false, gem: false, combo: false }); l.time = clock; l.update(0); world.updateMatrixWorld(true); p.respawn(l, true); l.setRunModesEnabled(true);
  const k = plan.scenes[scene], n = scene === 0 && !cp ? 0 : k.first + cp; if (n) { l.activateCheckpoint(l.checkpoints[n - 1], 0, 0, 0, 'silent'); p.respawn(l, false); } l.time = clock; l.update(0); world.updateMatrixWorld(true);
}

export class Run {
  /** `from` and `to`: the first and last scene, by index. `all`: every box of them. */
  constructor({ player, level }, plan, { from = 0, cp = 0, to = plan.scenes.length - 1, all = false, trial = false, late = 0, shaky = 0, seed = 1, trace = 0, log = () => {} } = {}) {
    Object.assign(this, { p: player, l: level, plan, to, all, trial, trace, log, index: from - 1, cp, frame: 0, settle: 20, held: {}, mind: {}, events: [], out: [], done: false, failed: null, died: 'nothing' });
    if (!player.diesOf) { const die = player.die, run = () => player.diesOf; player.diesOf = 'nothing yet'; player.die = function (cause, ...rest) { this.diesOf = cause ?? 'a hit'; return die.call(this, cause, ...rest); }; void run; }
    this.b = hands(player, level, { late, shaky, seed }); this.b.mark = what => this.event(what); this.began = player.cratesBroken; this.path = []; this.was = this.seen(); this.top = 0;
  }
  time() { return Math.max(0, this.frame - this.settle) * DT; }
  boxes() { return this.p.cratesBroken - this.began; }
  where() { const { p } = this, k = this.plan.scenes[Math.max(0, this.index)], at = k.kite ? (q => `s${(q.s - k.s0).toFixed(1)} u${q.u.toFixed(1)} v${q.v.toFixed(1)}`)(this.plan.path.locate(p.pos)) : `x${(p.pos.x - k.x0).toFixed(2)} y${(p.pos.y - k.y0).toFixed(2)}${Math.abs(p.pos.z - k.z0) > .1 ? ` z${(p.pos.z - k.z0).toFixed(2)}` : ''}`; return `${k.key} ${at} ${Math.abs(p.speed).toFixed(1)} m/s up ${p.vVel.toFixed(1)} ${p.kiteFlying ? 'kite' : p.vertAir ? 'hang' : p.state}${p.freeSkate ? ' B' : ''}${p.grounded ? '' : ' air'}`; }
  event(what, name) { const e = { what, name, t: this.time(), at: this.where() }; this.events.push(e); this.out.at(-1)?.events.push(e); if (this.trace) this.log(`${e.t.toFixed(2).padStart(7)}  ${(name ?? what).padEnd(8)} ${e.at}`); }
  /** The next scene's hands. */
  begin() {
    if (this.out.length) { const k = this.out.at(-1); k.time = this.time() - k.from; k.boxes = this.boxes() - k.box; } if (this.index >= this.to) { this.done = true; return false; }
    const k = this.plan.scenes[++this.index]; if (!k.ride) throw Error(`${k.key} has no ride`); this.out.push({ key: k.key, name: k.name, from: this.time(), box: this.boxes(), events: [] }); this.event('scene', k.key);
    this.hands = k.ride(this.b, k.marks, { all: this.all, trial: this.trial, cp: this.cp, path: this.plan.path, scene: k }); this.cp = 0; return true;
  }
  end(why) { const k = this.out.at(-1); if (k && k.time === undefined) { k.time = this.time() - k.from; k.boxes = this.boxes() - k.box; } if (why) this.failed = { why, where: this.where(), key: this.plan.scenes[Math.max(0, this.index)].key }; this.done = true; }
  /** The pad for the next step, or null when it is over. */
  input() {
    const { p } = this; if (p.state === 'finished') { this.end(); return null; } if (this.done) return null; if (this.frame < this.settle) return this.press({});
    try { for (let k = 0; ; k++) { if (!this.hands && !this.begin()) return null; const { value, done } = this.hands.next(); if (!done) return this.press(p.kiteTowing ? value : reflex(p, this.l, value, this.mind)); this.hands = null; if (k > 60) throw Error('scenes without a step'); } }
    catch (error) { if (!/: x-?\d/.test(error.message) && !/^\S+ has no ride/.test(error.message)) throw error; this.end(error.message.replace(/: x-?\d.*$/, '')); return null; }
  }
  press(want) { const out = { moveX: Math.round((want.x ?? 0) * 100) / 100, moveY: Math.round((want.y ?? 0) * 100) / 100 }; for (const k of HELD) { const now = !!want[k], was = !!this.held[k]; out[`${k}Held`] = now; out[`${k}Pressed`] = now && !was; out[`${k}Released`] = !now && was; } this.held = want; return out; }
  seen() { const { p, l } = this; return { state: p.state, ground: p.grounded, vert: p.vertAir, board: p.freeSkate, kite: !!p.kiteTowing, net: p.trampolineLaunchId, up: p.vVel, boxes: p.cratesBroken, foes: l.enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0), cp: l.checkpoints.reduce((n, c) => n + (c.active ? 1 : 0), 0) }; }
  /** To be called when the step is over. */
  after() {
    this.frame++; const { p } = this, was = this.was, now = this.was = this.seen(); if (this.frame <= this.settle || this.done) return;
    this.path.push({ key: this.out.at(-1)?.key, x: p.pos.x, y: p.pos.y, z: p.pos.z, how: now.kite ? 'kite' : now.state !== 'ride' ? now.state : now.vert ? 'hang' : now.ground ? 'floor' : 'air' });
    if (now.state === 'dead') { this.event('fall'); this.end(`died of ${p.diesOf}`); return; } if (p.isBailing) { this.event('fall'); this.end('thrown off the board'); return; }
    if (now.net !== was.net) this.event('bounce'); if (now.kite !== was.kite) this.event(now.kite ? 'kite' : 'lets go');
    if (now.state !== was.state) this.event({ rope: 'catch', grind: 'rail', hang: 'ledge', finished: 'gate' }[now.state] ?? ({ grind: 'offrail', rope: 'letgo' }[was.state] ?? (now.ground ? 'land' : 'air')));
    else if (now.ground !== was.ground) this.event(now.ground ? 'land' : 'air'); if (now.vert && !was.vert) this.event('hang');
    if (now.foes < was.foes) this.event('foe'); if (now.boxes > was.boxes) this.event('box'); if (now.cp > was.cp) this.event('checkpoint'); if (!now.vert && now.up > was.up + 1 && STOMPS.some(v => Math.abs(now.up - v) < .02)) this.event('stomp');
    if (this.trace > 1 && this.frame % this.trace === 0) this.log(`${this.time().toFixed(2).padStart(7)}  ${this.where()}`);
  }
  /**
   * Where the fruit of this ride hangs: on his own line, chest high, one to every half beat he is in the air (so that it ticks while he flies and draws
   * the way he flies), and under the kite one to every beat, and to every half beat while he swings across. None in a box, at an enemy, or in another fruit. By scene, in its own coordinates.
   */
  fruit() {
    const { plan, l, path } = this, out = {}, all = l.pickups.map(q => q.mesh?.position ?? q.pos ?? q.group?.position).filter(Boolean).map(q => ({ x: q.x, y: q.y, z: q.z })), half = 14, solid = [...l.crates.map(c => c.mesh?.position).filter(Boolean), ...l.enemies.map(e => e.group.position), ...l.checkpoints.map(c => c.spawnPos)];
    const aside = (a, b) => Math.abs(plan.path.locate(a).u - plan.path.locate(b).u); // (so that the curve of a swing is drawn, and the hang after it is not crowded)
    const free = (q, wide) => !solid.some(o => Math.abs(o.x - q.x) < 1.15 && o.y - .5 < q.y && q.y < o.y + 1.7 && Math.abs(o.z - q.z) < 2) && !all.some(o => Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) < wide);
    for (let i = 0, since = 0; i < path.length; i++) { const e = path[i], was = path[i - 1]; since = was && was.how === e.how ? since + 1 : 0; const k = plan.scenes.find(k => k.key === e.key), flying = e.how === 'kite'; if (!k || !(flying ? since > 30 && since % half === 0 && (since % (2 * half) === 0 || aside(e, path[i - half]) > 1.2) : e.how === 'air' && since > 2 && since % half === 7)) continue;
      const q = { x: e.x, y: e.y + 1.1, z: e.z }; if (!free(q, flying ? 3.4 : 1.6)) continue; all.push(q); const at = flying ? (w => [w.s - k.s0, w.u, w.v])(plan.path.locate(q)) : [q.x - k.x0, q.y - k.y0]; (out[k.key] ??= []).push(at.map(v => Math.round(v * 100) / 100)); }
    return out;
  }
  /** A scene's accents as beats, each counted from the one before. */
  beats(k) { let last = null; const out = []; for (const e of k.events) { if (!ACCENTS.has(e.what)) continue; if ((e.what === 'box' || e.what === 'air') && last !== null && e.t - last < .1) continue; out.push(last === null ? e.what : `${((e.t - last) / BEAT).toFixed(2)} ${e.what}`); last = e.t; } return out.join('  '); }
  report({ beats = false } = {}) { return this.out.map((k, i) => `${this.failed && i === this.out.length - 1 ? 'FAIL' : ' ok '} ${k.key.padEnd(24)} ${(k.time ?? 0).toFixed(2).padStart(6)} s ${((k.time ?? 0) / BEAT).toFixed(1).padStart(6)} beats  ${String(k.boxes ?? 0).padStart(2)} boxes${beats ? `\n       ${this.beats(k)}` : ''}`).join('\n') + (this.failed ? `\n     ${this.failed.why}\n     at ${this.failed.where}` : ''); }
}
