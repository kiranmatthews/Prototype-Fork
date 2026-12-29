// A scripted player for the course: he presses the pad and nothing else. The real Player and Level do the rest.
// Every section keeps its own ride beside its own geometry (sections/*.mjs), written with the moves below. A move is a
// generator that gives one step's input at a time and throws, with where he is, when what it waits for never comes.
import { rad } from '../ripcord-river-greybox/kit.mjs';

const clamp1 = v => Math.max(-1, Math.min(1, v));

export function hands(p, level, plan, options = {}) {
  const place = q => q.mesh?.position ?? q.group?.position ?? q.box.getCenter(p.pos.clone());
  let steps = 0, spun = -99;
  const M = {
    p, level, plan, late: 0, ...options, s: options.s ?? 0, u: 0,
    /** How far an ordinary hand is out, in metres (or whatever `size` is in). Nothing at all unless the trial asks for such a hand. */
    miss: size => options.hand ? options.hand.gauss() * size : 0,
    /** The other thumb: one Spin at a box, a checkpoint or a foe he is about to run into, unless the move says something about Spin itself. */
    reflex(want) {
      steps++; if ('spin' in want) { if (want.spin) spun = steps; return want; } if (steps - spun < 4) return { ...want, spin: true }; if (steps - spun < 30) return want;
      const vx = p.lastVelX ?? 0, vz = p.lastVelZ ?? 0, v = Math.hypot(vx, vz), f = p.axisF, hx = v > 2 ? vx / v : f.x, hz = v > 2 ? vz / v : f.z, far = 1.9 + v * .13;
      const ahead = q => { const o = place(q), dx = o.x - p.pos.x, dz = o.z - p.pos.z, dy = o.y - p.pos.y, on = dx * hx + dz * hz; return on > -.3 && on < far && Math.abs(dx * hz - dz * hx) < 1.25 && dy > -1.2 && dy < 2.2; };
      if (level.crates.some(q => q.alive && (q.nitro || q.tnt) && Math.hypot(place(q).x - p.pos.x, place(q).z - p.pos.z) < 3.4 && Math.abs(place(q).y - p.pos.y) < 3)) return want;
      if ((want.x || want.y) && (level.checkpoints.some(q => !q.active && ahead(q)) || level.crates.some(q => q.alive && !q.pending && !q.metal && !q.metalBounce && ahead(q)) || level.enemies.some(q => q.alive && q.spinKill !== false && ahead(q)))) { spun = steps; return { ...want, spin: true }; }
      return want;
    },
    /** Where he is on the course: metres along it and metres to its right. */
    look(guess = M.s) {
      const i = plan.station(p.pos.x, p.pos.z, guess), { x, z, h } = plan.at(i), a = rad(h), dx = p.pos.x - x, dz = p.pos.z - z;
      M.s = i + dx * Math.sin(a) - dz * Math.cos(a); M.u = dx * Math.cos(a) + dz * Math.sin(a); return M;
    },
    at: () => `s ${M.s.toFixed(1)} u ${M.u.toFixed(1)} y ${p.pos.y.toFixed(1)} · ${Math.hypot(p.lastVelX ?? 0, p.lastVelZ ?? 0).toFixed(1)} m/s, up ${p.vVel.toFixed(1)} · ${p.state}${p.freeSkate ? ' on the board' : ''}${p.grounded ? '' : ' in the air'}${p.isBailing ? ' BAILING' : ''} · ${p.surfaceName}`,
    /** The stick that takes him to a place. On his feet or in the air he goes where it points, at the pace it is pushed. */
    toward(x, z, { full = 1.2, dead = .12, pace = 1 } = {}) {
      const f = level.laneDirAt(p.pos.x, p.pos.y, p.pos.z) ?? { x: 0, z: -1 }, g = p.grounded || p.freeSkate ? f : p.axisF, dx = x - p.pos.x, dz = z - p.pos.z;
      const along = dx * g.x + dz * g.z, side = -dx * g.z + dz * g.x, far = Math.hypot(along, side);
      if (far < dead) return { x: 0, y: 0 };
      const push = pace * Math.min(1, far / full); return { x: clamp1(side / far * push), y: clamp1(along / far * push) };
    },
    /** ... to a station of the course; `drift` leads the aim by his sideways speed, for ice. */
    to(s, u, o = {}) { const [x, z] = plan.world(s, u); return M.toward(x, z, o); },
    *hold(input, steps) { for (let i = 0; i < steps; i++) yield typeof input === 'function' ? input(i) : input; },
    *until(met, input = {}, most = 420, what = 'it') { for (let i = 0; i < most; i++) { if (met(i)) return i; yield typeof input === 'function' ? input(i) : input; } throw new Error(`${what} never came: ${M.at()}`); },
    /** Run, fly or slide along a line `u(s)` until station `end`. On ice the stick is held over until his drift points at the line; anywhere else he simply goes there. */
    *go(end, u = 0, { spin, y = 1, ahead = 9, most = 900 } = {}) {
      const out = M.miss(.45), line = typeof u === 'function' ? q => u(q) + out : () => u + out;
      let stood = 0; yield* M.until(() => M.s >= end, () => {
        const v = Math.hypot(p.lastVelX ?? 0, p.lastVelZ ?? 0); let w;
        if (p.freeSkate && p.grounded && v < .3) { if (++stood > 15) { if (stood > 24) stood = 0; return { x: 0, y: 0 }; } } else stood = 0; // (a board that has come to rest moves again when the stick has been let go and pushed once more)
        if (p.grounded && p.groundHit?.slippy || p.freeSkate) {
          const look = Math.max(4, Math.min(ahead * 1.6, v * .7)), f = level.laneDirAt(p.pos.x, p.pos.y, p.pos.z) ?? { x: 0, z: -1 }, drift = v > .5 ? -p.lastVelX * f.z + p.lastVelZ * f.x : 0, off = line(M.s + look) - M.u - drift * (look / Math.max(v, 6));
          const x = Math.abs(off) < .25 ? 0 : clamp1(off / (v > 11 ? 1.5 : 3)); w = { x, y: Math.min(y, Math.sqrt(Math.max(.05, 1 - x * x))) };
        } else w = M.to(M.s + 4.5, line(M.s + 4.5));
        return spin?.(M) ? { ...w, spin: true } : w;
      }, most, `station ${end}`);
    },
    /** Run off a floor's end without a button. */
    *off(end, u = 0, o) { yield* M.go(end - .5, u, o); yield* M.until(() => !p.grounded || p.trampolineAir, () => M.to(M.s + 4, typeof u === 'function' ? u(M.s) : u), 90, `the end of the floor at ${end}`); },
    /** A running jump: the button is let go `short` metres before the edge. `aim()` is the stick. */
    *hop(edge, aim, { steps = 3, short = .5 } = {}) {
      const w = typeof aim === 'function' ? aim : () => aim, pace = () => Math.hypot(p.lastVelX ?? 0, p.lastVelZ ?? 0);
      const early = Math.abs(M.miss(.5)); yield* M.until(() => M.s >= edge - short - early - (steps + 1 + (options.hand?.late ?? 0)) * pace() / 60, w, 500, `the edge at ${edge}`); yield* M.jump(w, steps);
    },
    *jump(aim = { y: 1 }, steps = 3) { const w = typeof aim === 'function' ? aim : () => aim; for (let i = 0; i < steps; i++) yield { ...w(), jump: true }; for (let i = 0; i <= M.late; i++) yield w(); }, // (late hands: the press has to have come before he goes on)
    /** Until his feet are on something. */
    *land(aim = { y: 1 }, most = 300) { yield* M.until(i => i > 2 && p.grounded, aim, most, 'a landing'); },
    /** The stick in the air. On his feet it is simply the way; on the board the speed he has is the speed he keeps, so he looks how long he will still be
     * in the air, brakes to the pace that takes him there, and has that pace for the next throw as well. `floor`: how high the place lies that he wants to come down on. */
    fly(x, z, floor) {
      if (!p.freeSkate || p.grounded || floor === undefined) return M.toward(x, z, { full: .9 });
      const f = p.axisF, dx = x - p.pos.x, dz = z - p.pos.z, along = dx * f.x + dz * f.z, side = -dx * f.z + dz * f.x, pace = Math.max(0, (p.lastVelX ?? 0) * f.x + (p.lastVelZ ?? 0) * f.z); let v = p.vVel, y = p.pos.y - floor, t = 0;
      while ((y > 0 || v > 0) && t < 6) { v = Math.max(-52, v - (v > 0 ? 33 : 119) / 60); y += v / 60; t += 1 / 60; }
      const want = Math.max(0, along) / Math.max(t, .05); return { x: clamp1(side / 1.2), y: pace > want * 1.05 + .3 ? -1 : pace < want - .3 ? 1 : 0 };
    },
    /** How high the floor or net is at a place, seen from up here. */
    floorAt: (x, z) => p.queryGround(level, x - p.pos.x, z - p.pos.z, p.pos.y + 90)?.y,
    /** Come down on a net, wherever it is by then, and be thrown. `target()` is a world place [x, z]. */
    *net(target, { held = false, most = 420, plain = false, spin, spinAt } = {}) {
      const last = p.trampolineLaunchId, ox = M.miss(.8), oz = M.miss(.8); let begun = -1, floor; yield* M.until(() => p.trampolineLaunchId !== last, i => { const q = target(), x = q[0] + ox, z = q[1] + oz; if (p.freeSkate && i % 12 === 0) floor = M.floorAt(x, z);
        // (`spinAt`: a Spin on the way down, begun as his feet pass that height: for a column of boxes)
        if (spinAt !== undefined && begun < 0 && p.vVel < 0 && p.pos.y < spinAt) begun = i; if (begun >= 0) spin = begun / 60; return M.also({ ...(plain ? { x: M.toward(x, z).x, y: 1 } : M.fly(x, z, floor)), jump: held }, i, spin); }, most, 'the net');
      M.record?.(target());
    },
    /** Steer for a floor and stand on it. */
    *down(target, { held = false, most = 420, spin } = {}) { const ox = M.miss(.8), oz = M.miss(.8); let floor; yield* M.until(i => i > 2 && p.grounded, i => { const [x, z] = target(); if (p.freeSkate && i % 12 === 0) floor = M.floorAt(x + ox, z + oz); return M.also({ ...M.fly(x + ox, z + oz, floor), jump: held && p.vVel > 0 }, i, spin); }, most, 'the floor'); },
    /** The same stick with a Spin in it, begun `at` seconds (one or several) into the move. */
    also: (want, i, at) => at === undefined ? want : [at].flat().some(t => i >= t * 60 && i < t * 60 + 4) ? { ...want, spin: true } : { ...want, spin: false },
    /** A Spin while he goes on with something else. */
    *spinning(move, when, steps = 4) { let left = 0, done = 0; for (const w of move) { if (!left && when(M) && done < 1) { left = steps; done++; } yield left-- > 0 ? { ...w, spin: true } : w; if (left < 0) left = 0; if (!when(M)) done = 0; } },
    /** The moving part of that name, and where a spot fixed to it is now. */
    mover(nm, at) { // (the game gives a net that travels no name of its own: `at`, the world place it swings about, finds it)
      const far = q => Math.hypot(q.base.x - at[0], q.base.z - at[1]), m = level.movers.find(q => q.mesh.name === nm) ?? (at && level.movers.filter(q => q.mesh.name === 'moving platform').sort((q, r) => far(q) - far(r))[0]); if (!m) throw Error(`No machine called ${nm}`); return m; },
    spot(m, x = 0, z = 0, ahead = 0) { // (`ahead` seconds: a guess from how it moves now)
      const a = m.mesh.rotation.y + (m.spin ?? 0) * Math.PI / 180 * ahead, c = Math.cos(a), q = Math.sin(a), d = m.lastDelta, k = ahead * 60;
      return [m.mesh.position.x + (m.spin && !m.orbit ? 0 : d.x * k) + x * c + z * q, m.mesh.position.z + (m.spin && !m.orbit ? 0 : d.z * k) - x * q + z * c];
    },
    /** Where the arms of a wheel point. Bearings are the course's: 0 on down the way, 90 to its right, 180 back at him. */
    bearing(m, i, n, ahead = 0) { const [x, z] = M.spot(m, 0, 0), q = M.spot(m, Math.sin(2 * Math.PI * i / n) * 10, -Math.cos(2 * Math.PI * i / n) * 10, ahead), a = rad(plan.at(plan.station(x, z, M.s)).h), dx = q[0] - x, dz = q[1] - z; return Math.atan2(dx * Math.cos(a) + dz * Math.sin(a), dx * Math.sin(a) - dz * Math.cos(a)) * 180 / Math.PI; },
    /** The arm that will come nearest to a bearing `ahead` seconds from now, and how many degrees it will be off it then. */
    armFor(m, n, to, ahead = 0) { let best = { i: 0, off: 360 }; for (let i = 0; i < n; i++) { const off = ((M.bearing(m, i, n, ahead) - to + 540) % 360 + 360) % 360 - 180; if (Math.abs(off) < Math.abs(best.off)) best = { i, off }; } return best; },
    /** Is it time to go: in `ahead` seconds an arm will stand at that bearing, with at most `early` degrees still to come or `late` degrees past it. */
    inTime(m, n, to, ahead, early = 5, late = 8) { const left = M.armFor(m, n, to, ahead).off * Math.sign(m.spin ?? 1); return left < early && left > -late; },
    /** Out along an arm (or in, to a small radius), staying on it while it swings. Ends at radius `r` of the wheel. */
    *alongArm(m, i, n, r, { pace = 1 } = {}) {
      const a = 2 * Math.PI * i / n, far = () => { const [x, z] = M.spot(m, 0, 0); return Math.hypot(p.pos.x - x, p.pos.z - z); }, out = far() < r;
      yield* M.until(() => out ? far() >= r : far() <= r, () => { const q = Math.max(.1, far() + (out ? 2.2 : -2.2)), [x, z] = M.spot(m, Math.sin(a) * q, -Math.cos(a) * q, .12); return M.toward(x, z, { pace }); }, 400, `radius ${r}`);
    },
    /** Stand on a turning thing and look: no stick at all until it is time. */
    *wait(met, most = 480, what = 'its turn') { yield* M.until(met, {}, most, what); },
    top: m => m.mesh.position.y + (m.mesh.geometry.boundingBox ?? (m.mesh.geometry.computeBoundingBox(), m.mesh.geometry.boundingBox)).max.y,
    /** Fly on for a rail with Grind held from `after` seconds into the move. True when he is on it; false when something underneath has caught or thrown him instead. */
    *rail(target, { after = .5, most = 420 } = {}) {
      const last = p.trampolineLaunchId, ox = M.miss(.8), oz = M.miss(.8); let on = false;
      yield* M.until(i => (on = p.state === 'grind') || i > 10 && (p.grounded || p.trampolineLaunchId !== last), i => { const [x, z] = target(); return { ...M.toward(x + ox, z + oz, { full: .9 }), grind: i > after * 60, spin: false }; } /* (a Spin on the board is a flip, and with that he catches nothing) */, most, 'the rail'); return on;
    },
    /** Balance on a rail for as long as `on` says. */
    *balance(on = () => true, extra = {}) { for (let i = 1; p.state === 'grind' && on(); i++) { const lean = p.balance + p.balanceVel * .12; yield { x: i < 4 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean), grind: true, ...extra }; } },
  };
  return M;
}
