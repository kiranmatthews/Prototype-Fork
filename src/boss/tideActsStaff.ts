import * as THREE from 'three';
import { drive, ease, hump, lerp, put, settle, type Act, type Stage } from './tideActsKit';
import { carries, holds, pivots } from './tideActsStand';
import { STAFF_HEAD, STAFF_LONG, wrap } from './tideKingRig';
import { AT, REACH, ROUND } from './tideTimes';
import type { KingAct } from './tideTypes';

// With his staff: down on a stool with it, and all the trouble he has to get it out again; and once round with it.

const _t = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _v = new THREE.Vector3();
const way = (pitch: number, yaw: number): THREE.Vector3 => _d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

/** As it comes down: how it lies in the air then, so that the end of it goes by his right shoulder; and where his hands are on it. */
const CHOP = { pitch: -.62, aside: .24, right: .55, left: 1.4 } as const;
/** Stuck: how it leans toward him, idle and with all of him hanging on it, and how it stands when nobody has hold of it: clear of his belly. */
const STUCK = { slack: -.95, taut: -.81, alone: -1.3, aside: .13, right: .4, left: .95 } as const;

/** Which way the back of a hand is that has hold of it when it points down in front of him: from below, each on its own side, so that there is arm enough. */
const UNDER = [.6, -.55, -.6] as const;
/** Both hands on it so, the right so far from its butt and the left; and which way the elbows go: out, and up. */
function grips(a: Stage, on: readonly [number, number], out = .95, up = -.2): void {
  for (const [S, s, at] of [['r', -1, on[0]], ['l', 1, on[1]]] as const) { holds(a, S, at, UNDER[0] * s, UNDER[1], UNDER[2]); a.p.hand[S].elbow.set(out * s, up, -.4); }
}

/** Where he is to put it, as he has it. */
const aim = (a: Stage): number => { const t = a.here(a.k.target, _t); return Math.atan2(t.x, t.z); };
/** How high the stool stands now that it is stuck in. */
function top(a: Stage): number { const { x, z } = a.k.target; for (const s of a.scene.stools) if (s.state === 'whole' && Math.hypot(s.at.x - x, s.at.z - z) < .5) return s.at.y; return a.k.target.y; }

/** Whatever has become of it, when he has it not in his hand. */
export function lies(a: Stage): void {
  const { k, p: { staff }, scene } = a; if (k.staff === 'hand') return;
  if (k.staff === 'heap') { staff.along = 1.7; staff.at.set(-1.9, 1.55, .8); staff.pitch = 1.48; return; }
  staff.stuck = true; staff.along = STAFF_HEAD; if (k.staffHead.lengthSq() > 0) staff.at.copy(k.staffHead); else staff.at.copy(k.target).setY(top(a));
  if (k.staff === 'wedged') { a.stands ??= Math.atan2(staff.at.x - k.at.x, staff.at.z - k.at.z) + STUCK.aside; staff.yaw = a.stands; staff.pitch = STUCK.alone; staff.hz = 3; return; }
  // Let go of for good: flat on the sand, until there is water to lift the free end of it; and then away with that.
  const sea = scene.water.level; a.stands ??= k.yaw + LAID; staff.yaw = a.stands; staff.pitch = -Math.asin(THREE.MathUtils.clamp((Math.max(.13, sea) - staff.at.y) / STAFF_HEAD, -.9, .9));
  if (k.staff !== 'gone') { a.adrift = 0; return; } if (a.adrift >= AWAY) return;
  // (the log it is stuck in comes up and throws it off; and out it goes between two of the others, for they stand in a ring)
  const t = a.adrift += a.dt, out = Math.round(Math.atan2(staff.at.x, staff.at.z) / (Math.PI / 3)) * Math.PI / 3, far = 3.3 * settle(0, .5, t, 2) + 2.4 * t;
  staff.at.x += Math.sin(out) * far; staff.at.z += Math.cos(out) * far; staff.at.y = lerp(staff.at.y, sea + 1.8 * hump(0, .6, t) + .05 * Math.sin(t * 2.3), ease(0, .3, t)) - .5 * Math.max(0, t - AWAY + 2) ** 2; staff.yaw += .3 * t; staff.pitch = lerp(staff.pitch, .05 * Math.sin(t * 1.9), ease(0, .3, t));
}
/** After so long it is out of sight (s). */
export const AWAY = 9;
/** Which way it falls when he lets it be. */
const LAID = .42;

/** A hand waits where the shaft is going to come down into it. `at`: that place, as he has it. */
function awaits(a: Stage, S: 'l' | 'r', at: THREE.Vector3, along: THREE.Vector3): void {
  const s = S === 'l' ? 1 : -1, h = a.p.hand[S], P = a.there(at, _q); h.back.set(UNDER[0] * s, UNDER[1], UNDER[2]); h.back.addScaledVector(along, -h.back.dot(along)).normalize(); h.aim.crossVectors(h.back, _v.copy(along).multiplyScalar(s)); h.on = 'level'; h.at.copy(P); h.fist = .5;
}
const slamUp: Act = a => {
  const { p, t, left, k, rig, prev, lay } = a, again = prev === 'slam', to = aim(a), half = again ? .5 : Math.min(.72, k.span * .5), up = ease(again ? 0 : .05, half, t), back = ease(-.56, -.3, -left), go = drive(-.27, 0, -left, 1.9), shake = Math.sin(t * 47) * up * (1 - back) * .02, { staff } = p;
  rig.strike = left < .28; _t.y = top(a) - k.at.y; // (thrown by the blow before this one, it was in the air when he chose it)
  // Up beside his head with one hand, letting it slide until he has it by the end; further back than is good for him; and over. Or, if it has only just come down and did not stick, straight up
  // out of that with both, over his right shoulder, as if it had been hot.
  const hold = again ? CHOP.right : lerp(2.7, CHOP.right, ease(.06, half * .85, t)), pitch = lerp(lerp(again ? lay.pitch : Math.PI / 2, 2.12, up) + .52 * back, CHOP.pitch, go), yaw = again ? lerp(lay.yaw * (1 - ease(0, .7, up)), to + CHOP.aside, go) : (to + CHOP.aside) * go,
    hit = _p.copy(_t).addScaledVector(way(CHOP.pitch, to + CHOP.aside), -(STAFF_HEAD - CHOP.right)), b = 1 - go, cx = -1.6, cy = 5.7, cz = 1.7;
  let x = lerp(-1.78, -2.05, up), y = lerp(2.7, 5.55, up) + .4 * back, z = lerp(.72, -.1, up) + .4 * hump(0, 1, up) - .55 * back;
  if (again) { const from = _q.copy(lay.butt).addScaledVector(way(lay.pitch, lay.yaw), CHOP.right), m = 1 - up; x = m * m * from.x - 2 * m * up * 1.9 - up * up * 2.05; y = m * m * from.y + 2 * m * up * 4.4 + up * up * 5.55 + .4 * back; z = m * m * from.z + 2 * m * up * 1.7 - up * up * .1 - .55 * back; }
  staff.along = CHOP.right; staff.at.set(b * b * x + 2 * b * go * cx + go * go * hit.x, b * b * y + 2 * b * go * cy + go * go * hit.y, b * b * z + 2 * b * go * cz + go * go * hit.z).addScaledVector(way(pitch, yaw), CHOP.right - hold);
  staff.at.y += shake; staff.pitch = pitch; staff.yaw = yaw; staff.hz = again ? 4.5 : 3;
  holds(a, 'r', hold, lerp(again ? lerp(-UNDER[0], -1, up) : -1, -UNDER[0], go), again ? UNDER[1] * Math.max(1 - up, go) : UNDER[1] * go, lerp(again ? lerp(UNDER[2], .15, up) : .15, UNDER[2], go)); p.hand.r.elbow.set(-1, -.15 + .5 * go, -.3); p.hand.r.hz = 3.4;
  // With the other he shows whom it is for, and then holds it out for the shaft to come down into.
  const l = p.hand.l;
  if (again && up < .55) { holds(a, 'l', CHOP.left, UNDER[0], UNDER[1], UNDER[2]); l.elbow.set(.95, -.1, -.4); }
  else if (left > .34) { _q.set(1.05, 4.05, .35); _v.copy(_t).setY(_t.y + .2).sub(_q).normalize(); put(l, 'free', _q.x + _v.x * 1.95, _q.y + _v.y * 1.95, _q.z + _v.z * 1.95); l.aim.copy(_v); l.back.set(.2, 1, 0); l.elbow.set(1, -.35, -.2); l.fist = .95; l.count = 1; l.hz = 2.4; }
  else { const d = way(CHOP.pitch, to + CHOP.aside); awaits(a, 'l', _p.addScaledVector(d, CHOP.left - CHOP.right), d); l.hz = 3.4; l.elbow.set(.9, .1, -.3); }
  p.hips.set(-.16 * up + .1 * go, 1.9 + .06 * back - .42 * go, -.05 - .12 * back - .1 * go); p.pitch = -.08 * up - .17 * back + .41 * go; p.roll = .09 * up * (1 - go); p.bend = -.18 * up - .3 * back + .92 * go;
  p.twist = -.3 * up - .2 * back + .66 * go + to * .3 * (1 - go); p.stretch = 1 + .08 * up + .06 * back - .14 * go; p.haste = 1 + 1.1 * go;
  p.foot.l.pitch = .3 * back * (1 - go); p.foot.r.pitch = .3 * go; p.nod = .1 * up - .5 * go; p.wilt = -.2 * up; p.brow = -1 * up; p.lids = .3 - .22 * up; p.jaw = .3 * up + .25 * back + .6 * go; p.puff = .5 * back * (1 - go); p.deep = 1 + .05 * back;
  if (again) {
    // (down in his knees with it; then all of him goes into the heave, up on to his toes, and the breath he held with it)
    const low = 1 - ease(0, .16, t), heave = hump(.06, .5, t); p.hips.y -= .5 * low - .1 * heave; p.hips.z -= .3 * low; p.pitch += .3 * low - .14 * heave; p.bend += .55 * low - .3 * heave; p.stretch += .09 * heave - .08 * low; p.haste = Math.max(p.haste, 1.9 - t);
    p.foot.l.pitch += .4 * heave; p.foot.r.pitch += .4 * heave; p.jaw = Math.max(p.jaw, .95 * heave); p.puff = Math.max(p.puff, low); p.nod -= .3 * low; rings(a, t + .2);
  }
  // (at the stool, and then for a moment at him)
  const peek = ease(.52, .6, t / k.span) * (1 - ease(-.42, -.32, -left)); if (peek < .5) p.gaze.copy(k.target);
};

const slam: Act = a => {
  const { p, t, k, rig } = a, in_ = settle(0, .13, t, 1.6), { staff } = p, sticks = k.staff !== 'hand', yaw = k.yaw + aim(a) + CHOP.aside; rig.strike = a.blow; if (a.began) { rig.jolt(-2.6); rig.slap(.5); }
  if (sticks) a.stands = yaw; lies(a); staff.stuck = true; staff.along = STAFF_HEAD; staff.at.copy(k.target).setY(top(a)); staff.yaw = yaw; staff.pitch = lerp(CHOP.pitch, sticks ? STUCK.slack - .04 : CHOP.pitch - .1, in_);
  grips(a, [CHOP.right, CHOP.left], .9, .25);
  p.hips.set(.08, 1.46 - .16 * in_, -.22 - .16 * in_); p.pitch = .32; p.bend = .72; p.twist = .12; p.stretch = .9; p.nod = -.42; p.gaze.copy(k.target); p.brow = -1; p.jaw = .9 - .5 * ease(0, .2, t); p.squint = .8; p.foot.r.pitch = .3; p.wilt = .2; p.haste = 2;
  // One that does not stick runs back up the shaft and into his arms, and from there all through him.
  if (!sticks) { if (a.began) rig.twang(1.7); rings(a, t); }
};
/** What he feels of it, so long after: his teeth shut, his eyes shut, and everything on him hums (it does until he has it in the air again). */
function rings(a: Stage, since: number): void {
  const { p } = a, k = Math.exp(-since * 6.5), hum = Math.sin(since * 88) * k; p.sway += .05 * hum; p.face = .09 * hum; p.tilt = .07 * hum; p.jaw = lerp(p.jaw, .02, k); p.squint = Math.max(p.squint, k); p.lids = Math.max(p.lids, .95 * Math.min(1, k * 1.6)); p.brow = lerp(p.brow, .5, k); p.skull = 1 - .07 * k; p.neck = 1 - .35 * k; p.wilt -= .2 * k;
}

/** Three pulls a second apart, and after those one when he can bring himself to it: each harder and harder until it slips. 0..1, and how long ago the last one gave (s). */
function pulls(t: number): { hard: number; gave: number; n: number } {
  let from = .4, n = 0; while (true) { const next = from + (n < 3 ? 1 : 1.8); if (t < next || n > 60) break; from = next; n++; }
  const k = (t - from) / .56; return { hard: k < 0 ? 0 : k < 1 ? ease(0, .5, k) * (.78 + .22 * k) : 1 - ease(1, 1.22, k), gave: k >= 1 ? t - from - .56 : 9, n };
}
const wedged: Act = a => {
  const { p, t, k } = a, { hard, gave, n } = pulls(t), slip = Math.exp(-gave * 6) * Math.sin(gave * 19), shake = Math.sin(t * 61) * .011 * hard, { staff } = p, grown = ease(0, .3, t);
  lies(a); a.stands = wrap((a.stands ?? 0) - k.yaw - aim(a) - STUCK.aside) * (1 - ease(0, .4, t)) + k.yaw + aim(a) + STUCK.aside; staff.yaw = a.stands; staff.pitch = lerp(STUCK.slack, STUCK.taut, hard) + .06 * slip + shake; staff.bend = -.13 * hard; staff.hz = 3.6;
  // He leans back on it, his heels in and his belly out; when it slips he sits back into himself, and looks who is coming.
  grips(a, [STUCK.right, STUCK.left], .95, -.35 + .2 * hard); p.hand.l.fist = p.hand.r.fist = 1;
  p.pitch = lerp(-.1, -.46, hard) - .09 * slip; p.bend = lerp(.08, .02, hard) + .12 * slip; p.twist = lerp(-.24, -.12, hard); p.roll = .05 * Math.sin(t * 3.3) * (1 - hard); p.hips.set(.04, lerp(1.8, 1.66, hard), lerp(0, .2, hard)); p.stretch = 1 + .06 * hard - .05 * slip;
  p.deep = 1 + .06 * hard; p.tall = 1 + .05 * hard; for (const [S, s] of [['l', 1], ['r', -1]] as const) { p.foot[S].at.set(.82 * s, 0, s > 0 ? .42 : -.02); p.foot[S].pitch = 0; p.foot[S].toes = .35 * hard; }
  p.haste = lerp(.8, 1.25, ease(.1, .5, t)); p.wilt = .3; const pant = (1 - hard) * (.5 + .5 * Math.sin(t * 11)); p.jaw = lerp(.3 + .22 * pant, .02, ease(.05, .3, hard)); p.puff = .9 * hard; p.squint = ease(.1, .5, hard);
  p.lids = lerp(.12, .72, ease(.2, .7, hard)); p.brow = lerp(.5, -.8, ease(.1, .5, hard)); p.worry = (1 - hard) * grown * .95; p.nod = lerp(.04, -.12, hard) + shake * 4; p.tilt = shake * 5;
  // (at the thing itself, before he tries again)
  if (hard > 0 || (n === 0 && t < .42) || gave > .3 && gave < .36) p.gaze.copy(staff.at);
};

/** It comes. He was not ready for that. */
const freed: Act = a => {
  const { p, t, k, rig } = a, pop = AT.out, out = ease(pop - .06, pop + .42, t), home = ease(.68, 1, t), reel = hump(pop, .86, t), { staff } = p;
  if (k.staff === 'hand') {
    const low = lerp(STUCK.right, 2.7, ease(.6, .95, t)); staff.along = low; staff.at.set(lerp(-.55, -1.9, out), lerp(3.7, 5.1, out) - 2.3 * home, lerp(1.6, .35, out) + .35 * home); staff.pitch = lerp(-.5, 1.95, out) - .38 * home; staff.hz = 2.8;
    holds(a, 'r', low, -1, 0, .15); p.hand.r.hz = 3.6; if (t > .86) carries(a); const l = put(p.hand.l, 'free', lerp(1.9, 2.6, reel), lerp(2.6, 4.5, reel), lerp(.6, -.5, reel)); l.aim.set(.8, .4, -.2); l.back.set(.1, .6, -.7); l.fist = 0; l.hz = 3;
  } else { lies(a); const hard = ease(0, pop, t); staff.pitch = lerp(STUCK.slack, STUCK.taut - .03, hard); staff.bend = -.14 * hard; grips(a, [STUCK.right, STUCK.left], .95, -.15); }
  const pull = ease(0, pop, t) * (1 - ease(pop, pop + .06, t)); if (t >= pop && t - a.dt < pop) { rig.jolt(1.6); rig.slap(.4); }
  p.pitch = -.22 * pull - .16 * reel; p.bend = -.14 * pull - .26 * reel; p.hips.set(.1 * reel, 1.72 + .16 * out - .1 * reel, .05 - .3 * reel); p.roll = .1 * Math.sin(t * 15) * reel; p.jaw = .85 * reel; p.puff = pull; p.squint = pull;
  p.lids = lerp(.7 * pull, .02, ease(pop, pop + .05, t)) + .3 * home; p.brow = -.8 * pull + 1 * reel - .4 * home; p.worry = .6 * reel; p.haste = 1.5; p.wilt = .2 * reel; p.nod = -.15 * reel;
  p.foot.l.pitch = -.45 * reel; p.foot.r.pitch = -.2 * reel; if (t > pop) p.gaze.copy(k.look); else p.gaze.copy(k.staffHead);
};

/** When his toe meets it (s). */
const TOE = AT.toe;
const giveUp: Act = a => {
  const { p, t, k, rig } = a, drop = drive(.1, .42, t, 2), hop = .5 * Math.abs(Math.sin((t - 1.16) * 10.2)) * ease(1.16, 1.24, t), hurt = ease(TOE + .02, TOE + .16, t), { staff } = p; if (a.began) a.stands = undefined;
  // He throws it down, and will have nothing more to do with it.
  lies(a); staff.yaw = lerp(k.yaw + aim(a) + STUCK.aside, k.yaw + LAID, ease(.05, .42, t)) + .05 * ease(TOE, TOE + .08, t); staff.pitch = lerp(STUCK.slack, staff.pitch, drop) - .07 * hump(.42, .62, t); staff.hz = 5; a.stands = staff.yaw;
  if (t >= TOE && t - a.dt < TOE) { rig.twang(1.9); rig.jolt(.8); }
  const huff = ease(.1, .3, t) * (1 - ease(.72, .84, t)), back = ease(.62, .86, t) * (1 - drive(.89, TOE, t, 1.5)), kick = drive(.89, TOE, t, 1.5) * (1 - ease(TOE + .06, TOE + .26, t)), l = p.hand.l, r = p.hand.r;
  for (const [h, s] of [[l, 1], [r, -1]] as const) {
    const flung = 1 - ease(.16, .42, t); put(h, 'free', lerp(1.84, 2.3, flung) * s, lerp(2.3, 4.3, flung), lerp(.06, .7, flung));
    h.aim.set(-.5 * s * (1 - flung) + .4 * s * flung, -.4 + flung, .62); h.back.set(.7 * s, .2, .7); h.elbow.set(s, .1, -.3); h.fist = .5; h.hz = 3.2;
  }
  p.nod = -.32 * huff; p.face = .55 * huff; p.lids = .3 + .6 * huff; p.brow = -.4 + .8 * huff; p.jaw = .05; p.look = 1 - huff; p.bend = -.12 * huff + .34 * back - .3 * kick; p.hips.set(.26 * ease(.62, .8, t), 1.86, 0);
  p.pitch = .16 * back - .14 * kick; p.twist = -.35 * back + .3 * kick; p.haste = 1.5; rig.stamp = t > .89 && t < TOE + .02;
  const f = p.foot.r; if (t > .62) {
    f.on = 'air'; f.at.set(-.76 - .06 * back - .32 * kick, .1 + .75 * back + .08 * kick, -1.1 * back + .85 * kick); f.pitch = 1.1 * back - .25 * kick; f.yaw = -.3; f.knee.set(-.3, -.2 * back, 1); a.there(_p.set(-1.4, 0, 1.3), p.gaze); p.brow = -1;
  }
  // And it is as hard as it looks.
  if (hurt > 0) {
    const s = Math.sin((t - 1.16) * 10.2); f.at.set(lerp(-1.05, -.95, hurt), lerp(.15, 1.35, hurt) + hop, lerp(.3, 1.15, hurt)); f.pitch = -.75 * hurt; f.yaw = -.35; f.knee.set(-1, .6, .4); f.toes = .3; p.sore = 1.15 * hurt * (.8 + .2 * Math.sin(t * 19));
    const g = p.foot.l; if (t > 1.16) { g.on = 'air'; g.at.set(.4, hop, .05); g.pitch = .25 * Math.min(1, hop * 4); g.yaw = .1; } p.hips.set(.2, 1.72 + hop, -.12); p.roll = -.12; p.bend = .5; p.pitch = .1; p.sway = .12 * s;
    put(l, 'free', -.05, 1.8 + hop, 1.95).aim.set(-.8, -.4, 0); l.back.set(.2, .5, .9); put(r, 'free', -1.42, 1.85 + hop, 1.3).aim.set(.7, -.5, .3); r.back.set(-.7, .4, .6); l.fist = r.fist = .7; l.hz = r.hz = 3.6; l.elbow.set(.8, 0, .2); r.elbow.set(-1, .1, -.1);
    p.face = 0; p.look = .5; p.nod = -.32 + .1 * s; p.brow = 1; p.worry = 1; p.lids = 0; p.squint = t > 1.5 ? 1 : 0; p.lids = t > 1.5 ? .85 : 0; p.jaw = 1.05 - .3 * Math.abs(s); p.wilt = .3; p.puff = .2; a.there(_p.set(-.95, 1.2, 2), p.gaze);
  }
};

/** Swung round: how high it goes, where on it the hand is whose shoulder comes forward as he winds himself up on it, and where the other; and how far he is ahead of it (radians). */
const SWING = { y: 2.2, far: .78, near: .16, lead: .74 } as const;
/** How far its butt is from the middle of him then (m). */
const BUTT = REACH - STAFF_LONG;
/** How long it takes him to get going, and how fast it is then (s, rad/s). */
const STARTS = .18, FAST = Math.PI * 2 / ROUND;
function level(a: Stage, bearing: number, right: number): void {
  const { p: { staff }, k } = a, r = BUTT + right; staff.stuck = true; staff.along = right; staff.at.set(k.at.x + Math.sin(bearing) * r, k.at.y + SWING.y + .02, k.at.z + Math.cos(bearing) * r); staff.pitch = -.012; staff.yaw = bearing;
  holds(a, 'r', right, -.9, .45, .1); holds(a, 'l', SWING.far + SWING.near - right, .9, .45, .1); for (const [S, s] of [['r', -1], ['l', 1]] as const) { a.p.hand[S].elbow.set(.8 * s, -.6, -.2); a.p.hand[S].fist = 1; a.p.hand[S].hz = 3.4; }
}
const right = (way: number): number => way > 0 ? SWING.near : SWING.far;
const sweepUp: Act = a => {
  const { p, t, k, left } = a, far = wrap(k.swing - k.yaw), way = k.side, turn = ease(.02, .74, t), low = ease(.1, .72, t), home = -1.2;
  // He carries it round over his head to where it is to set out from, and winds himself up on it a little further than that; then lets go, and is at full speed when it is there again.
  const spare = left < STARTS ? FAST * (left - left * left / (2 * STARTS)) : FAST * STARTS / 2 * (1 - ease(STARTS, .42, left)), over = way > 0 ? far : far > 0 ? far : far + Math.PI * 2, at = lerp(home, over, turn),
    // (the long way round is before his belly: he has it by the very end until that is past)
    on = way > 0 ? right(way) : lerp(.2, right(way), ease(.7, .98, t));
  p.spin = (far + way * SWING.lead) * turn - way * spare * .75; level(a, k.yaw + at - way * spare, on);
  const { staff } = p, lift = way > 0 ? .55 * hump(0, 1, turn) : hump(.05, .84, t), r = lerp(1.9, BUTT + on, turn) + (way > 0 ? 0 : .35 * lift), b = k.yaw + at - way * spare;
  staff.at.set(k.at.x + Math.sin(b) * r, k.at.y + lerp(2.35, SWING.y, turn) + 1.5 * lift, k.at.z + Math.cos(b) * r); staff.pitch = lerp(Math.PI / 2, -.012, ease(0, .85, turn)) + .25 * lift; staff.hz = way > 0 ? 2.2 : 3.6; a.rig.strike = left < STARTS + .02;
  if (t < .3) p.hand.r.along = lerp(2.4, on, ease(0, .3, t));
  if (t < (way > 0 ? .6 : .78)) { const l = put(p.hand.l, 'free', 1.1, 3.2, 1.7); l.aim.set(-.6, .2, .7); l.back.set(.4, .6, .6); l.fist = .3; }
  p.hips.y = lerp(1.9, 1.4, low); p.hips.z = -.1; p.pitch = .18 * low; p.bend = .3 * low; p.twist = -way * (.55 * low + .2 * ease(-.5, -.2, -left)); p.roll = way * .06 * low; p.stretch = 1 - .06 * low; p.deep = 1 + .05 * low; p.brow = -1;
  p.lids = .15; p.squint = .4; p.jaw = .1 + .2 * low; p.look = 1; p.wilt = -.15 * low; p.haste = 1.1;
  for (const [S, s] of [['l', 1], ['r', -1]] as const) p.foot[S].at.x = .88 * s;
};
/** Once round, and he before it. If it is to come back, it hangs there first, and he throws himself round to be before it that way too; his hands stay where they are on it. */
const sweep: Act = a => {
  const { p, t, k, rig, prev } = a, back = prev === 'sweep', way = k.side, on = 1 - 2 * ease(ROUND, ROUND + .26, t), go = ease(0, .1, t) * Math.max(0, on), rush = hump(0, ROUND, t); rig.strike = true; level(a, k.swing, right(back ? -way : way)); if (a.began) rig.jolt(.6);
  p.spin = k.swing - k.yaw + way * lerp(SWING.lead, .5, rush) * on; p.twist = -way * .5 * on; p.hips.y = 1.42 + .08 * rush; p.hips.z = lerp(-.3, .22, 1 - Math.abs(on)); p.pitch = .02 + .1 * (1 - Math.abs(on)); p.bend = .3; p.roll = way * .1 * on; p.wide = 1.08; p.deep = 1.1; p.brow = .5; p.worry = .5 * ease(.2, .6, t); p.lids = .05; p.jaw = .9; p.look = .2; p.eyes = .4;
  p.haste = 1.6; p.nod = -.25; p.stretch = 1.04; p.wilt = .3; p.hand.r.elbow.y = p.hand.l.elbow.y = -.2; pivots(a, way, go);
};

export const WITH_STAFF = { slamUp, slam, wedged, freed, giveUp, sweepUp, sweep } satisfies Partial<Record<KingAct, Act>>;
