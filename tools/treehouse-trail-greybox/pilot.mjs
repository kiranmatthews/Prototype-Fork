// Hands for playing a course with the real player, in the route frame of each section (f forward, r right, h world height).
import { Frame, spline, roadAt, roadPath } from './kit.mjs';
import { frameAt } from './spine.mjs';
export class Miss extends Error {}
export function pilot(ctx, { shift = 0, speed = 1, log = () => {}, sloppy = null } = {}) {
  const { p, l, tick, worldDirectionInput, THREE } = ctx;
  let F = new Frame(0, 0, 0, 0), sect = '';
  const B = {
    get shift() { return sloppy ? sloppy() : shift; }, ctx, inputs: null, frames: 0,
    /** Work in this section's frame from now on. */
    in(frame, name = '') { F = frame; B.base = null; sect = name; return B; },
    /** Road coordinates (s along the section's centre line, r right of it) to f, r; and knots for B.along. */
    at(s, r = 0) { return roadAt(F, s, r); }, path(knots, gap = 3) { return roadPath(F, knots, gap); },
    /** Work from here on in a straight frame laid at s on the centre line (f counts from s). B.home() goes back. */
    sub(s) { B.base ??= F; F = frameAt(B.base.walk, s, B.base.h); return B; }, home() { if (B.base) F = B.base; B.base = null; return B; },
    get f() { return (p.pos.x - F.x) * F.sin - (p.pos.z - F.z) * F.cos; },
    get r() { return (p.pos.x - F.x) * F.cos + (p.pos.z - F.z) * F.sin; },
    get h() { return p.pos.y; },
    where() { return `${sect} f${B.f.toFixed(2)} r${B.r.toFixed(2)} h${B.h.toFixed(2)} v${p.speed.toFixed(1)} vy${p.vVel.toFixed(1)} ${p.state}${p.grounded ? ' ground' : ' air'}${p.freeSkate ? ' board' : ''}${p.isBailing ? ' BAIL' : ''} deaths ${p.totalDeaths}`; },
    fail(why) { throw new Miss(`${why}: ${B.where()}`); },
    dir(df, dr, pace = 1) { const x = df * F.sin + dr * F.cos, z = -df * F.cos + dr * F.sin; return Math.hypot(x, z) < 1e-6 ? { moveX: 0, moveY: 0 } : worldDirectionInput({ x, z }, pace * speed); },
    step(s = {}) { const d = p.totalDeaths; if (B.inputs) for (const q of ['moveX', 'moveY']) s[q] = Math.round((s[q] ?? 0) * 1000) / 1000; tick(s); B.frames++; if (B.inputs) { const n = ctx.lastInput, o = {}; for (const q in n) if (n[q] !== 0 && n[q] !== false && (typeof n[q] === 'number' || n[q] === true)) o[q] = n[q]; B.inputs.push(o); } if (p.totalDeaths > d || p.state === 'dead') B.fail('died'); if (B.watch) B.watch(B); },
    wait(n, s = {}) { for (let i = 0; i < n; i++) B.step(s); return B; },
    place(f, r, h, face = 0) { const [x, z] = F.at(f, r), a = (F.heading + face) * Math.PI / 180; const start = [x, h + .06, z], heading = [Math.sin(a), 0, -Math.cos(a)]; if (B.film) l.reset?.(true); p.respawn(l, true, false, { position: new THREE.Vector3(...start), heading: new THREE.Vector3(...heading) }); if (B.film) { B.inputs = []; B.start = { start, heading }; } B.frames = 0; for (let i = 0; i < 14; i++) B.step({}); return B; },
    /** On foot or on the board: steer through a point; done when its f is passed (or within tol when stop is set). */
    to(f, r = 0, o = {}) {
      const s0 = Math.sign(f - B.f) || 1, most = o.most ?? 1500; let i = 0;
      while (i++ < most) {
        const df = f - B.f, dr = r - B.r, d = Math.hypot(df, dr);
        if (o.stop ? d < (o.tol ?? .25) : df * s0 <= 0) break;
        const ahead = o.stop ? df : Math.max(Math.abs(df), o.look ?? (p.freeSkate ? 6 : 2.5)) * s0; // carry on past the plane while closing on r
        const hold = o.hold ?? {}; B.step({ ...B.dir(ahead, dr, o.stop ? Math.min(1, d / 1.2 + .12) : (o.pace ?? 1)), ...(typeof hold === 'function' ? hold(B) : hold) });
        if (o.floor !== undefined && B.h < o.floor) B.fail('fell');
      }
      if (i >= most) B.fail(`never reached f${f} r${r}`);
      return B;
    },
    /** Follow a curved line through knots [[f, r, h], ...] of this frame (the same ones given to S.road or S.line) until its end, or until o.end metres along it. hold: { jumpHeld: true } charges. */
    along(knots, o = {}) {
      const L = spline(F, knots, 1), end = o.end ?? L[L.length - 1].s; let i = 0, at = 0, off = 0, air = 0, still = 0; o = { ...o };
      while (i++ < (o.most ?? 3000)) {
        let best = 1e9; for (let k = Math.max(0, at - 3); k < Math.min(L.length, at + 40); k++) { const d = Math.hypot(L[k].x - p.pos.x, L[k].z - p.pos.z); if (d < best) { best = d; at = k; } } off = Math.max(off, best); if (!p.grounded) air++;
        if (L[at].s >= end - .6) break; const look = o.look ?? (p.freeSkate ? Math.max(5, p.speed * .42) : 2.5), q = L[Math.min(L.length - 1, at + Math.round(look))], n = L[L.length - 1], ex = at + look > L.length - 1 ? at + look - L.length + 1 : 0, side = o.side ?? 0;
        const x = q.x + n.tx * ex - q.tz * side - p.pos.x, z = q.z + n.tz * ex + q.tx * side - p.pos.z; if (i % 8 === 0) { still = Math.hypot(p.pos.x - (o._x ?? 1e9), p.pos.z - (o._z ?? 1e9)) < .25 ? still + 8 : 0; o._x = p.pos.x; o._z = p.pos.z; } const stuck = !p.freeSkate && still > 6 && i % 30 < 3; B.step({ ...worldDirectionInput({ x, z }, (o.pace ?? 1) * speed), ...(o.hold ?? {}), ...(stuck ? { spinHeld: true } : {}) }); if (o.floor !== undefined && B.h < o.floor) B.fail('fell off the line'); // stands before a crate or a checkpoint: spin
      }
      if (i >= (o.most ?? 3000)) B.fail('never reached the end of the line'); B.off = off; B.air = air; return B;
    },
    /** Leave the ground at f = lip (minus `early`), Jump held for `hold` steps before it (it leaves on the release: 2 steps 2.1 m high, 26 steps 2.85 m), and come down on the target.
     *  double: press again that many steps into the air. stand: jump from where he is. */
    leap(lip, tf, tr, o = {}) {
      const hold = Math.max(1, o.hold ?? 2), pace = o.pace ?? 1, at = o.stand ? B.f : lip - (o.early ?? .25) + B.shift, r0 = B.r, f0 = B.f;
      const goal = () => { const df = tf - B.f, dr = tr - B.r, d = Math.hypot(df, dr); return B.dir(df, dr, o.fly ? 1 : Math.min(1, Math.max(0, d / (o.soft ?? 1.1)))); };
      const via = o.via ?? (f => r0 + (tr - r0) * Math.min(1, Math.max(0, (f - f0) / Math.max(.1, tf - f0)))), rv = typeof via === 'function' ? via : () => via;
      if (o.stand) { for (let i = 0; i < hold; i++) B.step({ jumpHeld: true }); }
      else { let n = 0, held = 0; while (B.f < at - .001 && n++ < 1500) { const left = (at - B.f) / (Math.max(2.5, Math.abs(p.speed)) / 60), press = held > 0 || left <= hold; if (press) held++; const look = Math.min(at + .5, B.f + 2.5); B.step({ ...B.dir(Math.max(.4, look - B.f), rv(look) - B.r, pace), jumpHeld: press }); if (!p.grounded && p.vVel < 0 && B.h < (o.floor ?? -1e9)) B.fail('ran off before the jump'); } if (n >= 1500) B.fail(`never reached the take-off at f${at.toFixed(2)}`); while (held++ < 2) B.step({ ...goal(), jumpHeld: true }); }
      B.step(goal()); let t = 1, apex = B.h; B.left = B.f;
      for (; t < 260; t++) {
        const s = goal(); if (o.double !== undefined && t >= o.double && t < o.double + (o.hold2 ?? 3)) s.jumpHeld = true; if (o.glide && (o.double === undefined ? p.vVel < 0 : t > o.double + 14)) s.spinHeld = true; if (o.spin && t >= o.spin && t < o.spin + 3) s.spinHeld = true;
        B.step(s); apex = Math.max(apex, B.h);
        if (p.state === 'hang') { if (o.grab === false) B.fail('hung on the lip'); B.wait(16); B.step({ jumpHeld: true }); for (let k = 0; k < 90 && !(p.grounded && p.state === 'ride'); k++) B.step({}); B.grabs = (B.grabs ?? 0) + 1; break; }
        if (p.grounded && t > 2) break; if (B.h < (o.floor ?? -1e9)) B.fail(`fell short of f${tf} r${tr}`);
      }
      if (!p.grounded) B.fail('no landing'); if (o.top !== undefined && Math.abs(B.h - o.top) > .35) B.fail(`landed at h${B.h.toFixed(2)}, wanted ${o.top}`);
      B.apex = apex; return B;
    },
    tap(lip, tf, tr = 0, top, o = {}) { return B.leap(lip, tf, tr, { hold: 2, top, floor: top - 3.5, ...o }); },
    full(lip, tf, tr = 0, top, o = {}) { return B.leap(lip, tf, tr, { hold: 26, top, floor: top - 3.5, ...o }); },
    double(lip, tf, tr = 0, top, o = {}) { return B.leap(lip, tf, tr, { hold: 26, double: o.second ?? 26, top, floor: top - 4.5, ...o }); },
    /** Where a moving slab (S.raft, by part of its name) is now, in f, r of this section. */
    raft(name) { const m = l.movers.find(q => q.mesh.name.includes(name)); if (!m) B.fail('no raft ' + name); return [(m.mesh.position.x - F.x) * F.sin - (m.mesh.position.z - F.z) * F.cos, (m.mesh.position.x - F.x) * F.cos + (m.mesh.position.z - F.z) * F.sin]; },
    /** Jump onto something that moves: at = () => [f, r]. Runs at it until the edge under him ends (edge(f, r) true = still ground), jumps, steers onto it. */
    hop(at, edge, o = {}) {
      const go = pace => { const [f, r] = at(), df = f - B.f, dr = r - B.r, d = Math.hypot(df, dr); return [B.dir(df, dr, pace ?? Math.min(1, d / .9)), df / (d || 1), dr / (d || 1)]; };
      for (let i = 0; i < 300; i++) { const [d, x, y] = go(1); if (!edge(B.f + x * (o.near ?? .5), B.r + y * (o.near ?? .5))) break; B.step(d); if (i === 299) B.fail('never came to the edge'); }
      for (let i = 0; i < (o.hold ?? 2); i++) B.step({ ...go(1)[0], jumpHeld: true }); B.step(go(1)[0]); let t = 0; for (; t < 200; t++) { B.step(go()[0]); if (p.state === 'hang') { B.wait(16); B.step({ jumpHeld: true }); for (let k = 0; k < 90 && !(p.grounded && p.state === 'ride'); k++) B.step({}); B.grabs = (B.grabs ?? 0) + 1; break; } if (p.grounded && t > 2) break; if (B.h < (o.floor ?? -1e9)) B.fail('missed it'); } return B; },
    /** Step on the board while moving forward (hold Jump), then let go. */
    mount(o = {}) { for (let i = 0; i < 90 && !p.freeSkate; i++) B.step({ ...B.dir(1, (o.r ?? B.r) - B.r), jumpHeld: true }); if (!p.freeSkate) B.fail('did not mount'); if (!o.keep) B.step(B.dir(1, 0)); for (let i = 0; i < 80 && !p.grounded; i++) B.step({ ...B.dir(1, 0), jumpHeld: !!o.keep }); return B; },
    /** Ride to f holding Jump (charging), and pop there. */
    launch(lip, r = 0, o = {}) { B.to(lip - (o.early ?? .6) + B.shift, r, { hold: o.tap ? {} : { jumpHeld: true }, look: 9 }); const v = p.speed; if (o.tap) B.step({ ...B.dir(1, 0), jumpHeld: true }); B.step(B.dir(1, 0)); B.lipSpeed = v; let apex = B.h, t = 0;
      for (; t < 320; t++) { const s = B.dir(9, (o.tr ?? r) - B.r); if (o.double && t >= o.double && t < o.double + 6) s.jumpHeld = true; B.step(s); apex = Math.max(apex, B.h); if (p.grounded && t > 3) break; if (p.state === 'grind') break; if (B.h < (o.floor ?? -1e9)) B.fail('fell'); }
      if (!p.grounded && p.state !== 'grind') B.fail('no landing'); if (p.isBailing) B.fail('bailed'); B.apex = apex; B.landed = B.f; if (o.top !== undefined && Math.abs(B.h - o.top) > .5) B.fail(`landed at h${B.h.toFixed(2)}, wanted ${o.top}`); return B; },
    /** Hold Grind from here until he is on a rail, ride it past f = off, then let go; `pop` leaves with a jump. */
    grind(off, o = {}) { const T = ctx.THREE; for (let i = 0; i < 200 && p.state !== 'grind'; i++) { B.step({ ...B.dir(9, (o.r ?? B.r) - B.r), grindHeld: true, ...(o.hop && i < 1 ? { jumpHeld: true } : {}) }); if (o.floor !== undefined && B.h < o.floor) B.fail('fell before the rail'); } if (p.state !== 'grind') B.fail('no grind'); B.rail0 = B.f;
      for (let i = 0; i < 1200 && p.state === 'grind' && B.f < off; i++) { const c = T.MathUtils.clamp(-p.balance * 5 - p.balanceVel * .7, -1, 1), ahead = B.dir(1, 0); B.step(o.raw ? { moveX: c, moveY: 1, grindHeld: true } : { moveX: ahead.moveX * .6 + (Math.abs(ahead.moveY) > .5 ? c : 0), moveY: ahead.moveY * .6 + (Math.abs(ahead.moveX) > .5 ? c : 0), grindHeld: true }); }
      B.rail1 = B.f; if (o.pop) B.step({ ...B.dir(1, 0), jumpHeld: true }); for (let i = 0; i < 200 && !(p.grounded && p.state === 'ride'); i++) { B.step(B.dir(9, (o.tr ?? B.r) - B.r)); if (o.floor !== undefined && B.h < o.floor) B.fail('fell off the rail'); } if (p.isBailing) B.fail('bailed off the rail'); return B; },
    /** Run on through to f; spins at crates (and jumps over them when that does not help: in the fast test mode a spin breaks nothing) and checkpoints when he stops in front of them, and at any enemy that comes within three metres ahead. */
    through(f, r = B.r, o = {}) { let n = 0, spin = 0, rest = 0, was = B.f, still = 0; while (B.f < f && n++ < (o.most ?? 900)) { if (n % 8 === 0) { still = B.f - was < .25 ? still + 8 : 0; was = B.f; } if (still > 60) { B.leap(B.f, B.f + 3, r, { stand: true, hold: 26, double: 26 }); still = 0; continue; } const near = l.enemies.some(e => e.alive && Math.hypot(e.group.position.x - p.pos.x, e.group.position.z - p.pos.z) < 3 && Math.abs(e.group.position.y - p.pos.y) < 2), stuck = still > 6; if (spin <= 0 && rest <= 0 && (near || stuck)) { spin = 3; rest = 30; } B.step({ ...B.dir(2.5, r - B.r), spinHeld: spin > 0 }); spin--; rest--; if (o.floor !== undefined && B.h < o.floor) B.fail('fell'); } if (B.f < f) B.fail(`never got through to f${f}`); return B; },
    /** Brake to a stop, then hold Circle (grab): the only way off a stopped board. */
    stepOff() { for (let i = 0, held = 0; i < 500 && p.freeSkate; i++) { if (Math.abs(p.speed) > .3 && !held) B.step(B.dir(-1, 0)); else { held++; B.step({ grabHeld: true }); } } if (p.freeSkate) B.fail('still on the board'); return B; },
    stop() { for (let i = 0; i < 60 && Math.abs(p.speed) > .3; i++) B.step({}); return B; },
    spin(n = 12, s = {}) { for (let i = 0; i < n; i++) B.step({ ...s, spinHeld: i < 3 }); return B; },
  };
  return B;
}
/** Runs a phrase many times with the take-off shifted; returns a row of results. */
export function tolerance(ctx, name, run, shifts = [-1.2, -.8, -.5, -.25, 0, .15], log = () => {}) {
  const out = []; for (const s of shifts) { const B = pilot(ctx, { shift: s }); try { run(B); out.push(`${s}:ok${B.grabs ? 'g' : ''}`); } catch (e) { if (!(e instanceof Miss)) throw e; out.push(`${s}:MISS`); B.last = e.message; if (s === 0) log('   ', e.message); } } log(name.padEnd(28), out.join(' ')); return out;
}
