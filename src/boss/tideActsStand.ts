import * as THREE from 'three';
import { clamp, drive, ease, hump, lerp, put, settle, type Act, type Stage } from './tideActsKit';
import type { Side } from './tideBones';
import { SIDES } from './tideKingRig';
import type { GromAct, KingAct } from './tideTypes';

// On his feet: at ease, on his way between two stools, and at his drum.

/** His staff stands beside him, and he leans on it; when he turns he takes it up. Without it, that hand is on his hip. */
export function carries(a: Stage): void {
  const { p, armed } = a, r = p.hand.r;
  if (!armed) { put(r, 'free', -1.84, 2.3, .06); r.aim.set(.5, -.5, .62); r.back.set(-.7, .2, .7); r.elbow.set(-1, .1, -.3); r.fist = .55; return; }
  const lift = Math.min(.32, Math.abs(a.turning) * .14); p.staff.at.set(-1.78, 2.7 + lift, .72); p.staff.along = 2.7; holds(a, 'r', 2.7, -1, 0, .3); p.hand.r.elbow.set(-.75, -.6, -.45);
}
/** A hand on the staff, so far from its butt; which way the back of it is. */
export function holds(a: Stage, S: Side, along: number, x: number, y: number, z: number): void { const h = a.p.hand[S]; h.on = 'staff'; h.along = along; h.back.set(x, y, z); h.fist = .85; }
/** Its palm on his belly, or `gap` off it. */
export function pats(a: Stage, S: Side, round: number, up: number, gap: number): void { const s = S === 'l' ? 1 : -1, h = put(a.p.hand[S], 'belly', round * s, up, 0); h.gap = gap; h.aim.set(-.75 * s, .1, .3); h.elbow.set(s, .05, -.35); h.fist = .06; }

const _up = new THREE.Vector3(), _on = new THREE.Vector3(), _n = new THREE.Vector3();
/** A hand that comes down on his belly from a place in the air as the act ends: `down` seconds before that it sets out. It lands where `pats` has it. */
export function falls(a: Stage, S: Side, round: number, up: number, from: THREE.Vector3, down = .15): void {
  const s = S === 'l' ? 1 : -1, h = a.p.hand[S], k = drive(-down, 0, -a.left, 1.8), at = a.there(_up.set(from.x * s, from.y, from.z), _up); if (a.left < down + .02) a.rig.strike = true;
  a.rig.onBelly(round * s, up, 0, _on, _n); h.on = 'level'; h.at.lerpVectors(at, _on, k); a.there(_on.set(.5 * s * hump(0, 1, k), 0, 0), _on).sub(a.k.at); h.at.add(_on);
  // (the palm is to the front when it is up, and flat on him when it is down)
  _n.applyAxisAngle(_Y, -a.k.yaw); h.back.set(0, .1, -1).lerp(_n, ease(.1, .8, k)); h.aim.set(-.1 * s, 1, .1).lerp(_on.set(-.75 * s, .1, .3), ease(.2, .9, k)); h.elbow.set(s, -.1, -.2); h.fist = .04;
}
const _Y = new THREE.Vector3(0, 1, 0);

/** What a grom does that is after somebody. */
const AT_IT: ReadonlySet<GromAct> = new Set<GromAct>(['climb', 'idle', 'hop', 'crouch', 'lunge']);
/** His groms are at it, and he sees to it that they are: at him! And a fist after it. */
function eggs(a: Stage): void {
  const { p, t, scene: { groms, rider } } = a; if (t < .5 || !rider.alive || !groms.some(g => AT_IT.has(g.act))) return;
  const at = (t - .5) % 2.7, fist = at > 1.2, l = p.hand.l, shout = fist ? hump(1.35, 2.45, at) : hump(.1, .62, at), shake = Math.sin(at * 20);
  if (fist) { put(l, 'free', 1.66, 4.55 + .3 * shake, 1.05); l.aim.set(.08, 1, .1); l.back.set(0, .05, -1); l.elbow.set(.9, -.7, -.1); l.fist = 1; l.hz = 4.2; }
  else { put(l, 'free', 1.25, 3.7, 1.9 + .12 * shout); l.aim.set(.1, -.08, 1); l.back.set(.2, 1, 0); l.elbow.set(1, -.3, -.2); l.fist = .95; l.count = 1; l.hz = 3.4; }
  p.jaw = .15 + .6 * shout; p.brow = -.75; p.lids = .2; p.tilt = 0; p.bend += .08 * shout; p.stretch += .035 * shout; p.nod = -.06 * shout; p.wilt = -.1; p.haste = 1.25;
}

const idle: Act = a => {
  const { p, clock: c, prev } = a, w = Math.sin(c * 1.15), b = Math.sin(c * 2.05); carries(a);
  p.hips.x = .08 * w; p.roll = .035 * w; p.sway = -.055 * w; p.bend = .03 + .02 * b; p.pitch = -.03; p.stretch = 1 + .014 * b; p.deep = 1 + .025 * b; p.nod = -.1; p.brow = -.3; p.lids = .34;
  // A hand on his belly; now and then he scratches it, or puts his crown straight.
  const on = c % 9.4, itch = ease(2.6, 2.9, on) * (1 - ease(4, 4.3, on)), vain = ease(6.2, 6.5, on) * (1 - ease(7.7, 8, on)), l = p.hand.l;
  pats(a, 'l', .58, -.12 + .12 * itch * Math.sin(c * 17), 0); l.fist = .12 + .5 * itch;
  if (vain > .5) { put(l, 'head', .74, .98, .1); l.aim.set(-.5, .75, .1); l.back.set(.75, .4, 0); l.elbow.set(1, .2, -.1); l.fist = .3; l.hz = 1.8; } p.lids += .3 * vain; p.tilt = -.12 * vain * Math.sin(c * 9); p.jaw = .12 * itch;
  eggs(a);
  // Out of the water he shakes himself like a wet dog.
  if (prev === 'flounder' || a.wetness > 0) {
    const k = a.wetness = Math.max(0, prev === 'flounder' && a.began ? 1 : a.wetness - a.dt / .95), go = hump(0, 1, k) * Math.sin(c * 43); p.twist = .5 * go; p.face = -.55 * go; p.tilt = .3 * go;
    p.lids = lerp(p.lids, 1, ease(0, .3, k)); p.squint = k > .1 ? 1 : 0; p.haste = 1 + 1.6 * ease(0, .2, k); p.bend += .18 * ease(0, .4, k); p.worry = k;
  }
};

/** Between two stools. They stand closer together than he is wide. */
const squeeze: Act = a => {
  const { p, u, k, rig } = a, stuck = ease(.3, .36, u) * (1 - ease(.66, .69, u)), out = settle(.68, .82, u), over = ease(.84, 1, u), work = Math.sin(a.t * 24), trot = a.t * 22 / Math.max(.6, k.span); rig.walks = true; carries(a);
  const waddle = (1 - stuck) * (1 - over); p.roll = .09 * Math.sin(trot) * waddle; p.sway = -p.roll * 1.3; p.hips.y = 1.84 + .05 * Math.abs(Math.sin(trot)) * waddle; p.gaze.set(k.target.x * 2 - k.from.x, 3.4, k.target.z * 2 - k.from.z); p.brow = -.5;
  // He goes at it with a run, as such a man runs: from one foot to the other, and no longer steps for it.
  if (u < .27) for (const S of SIDES) { const s = S === 'l' ? 1 : -1, f = p.foot[S], step = Math.sin(trot) * s; f.on = 'air'; f.at.set(.66 * s, .2 * Math.max(0, step), .3 * Math.cos(trot) * s); f.pitch = .3 * Math.max(0, -step); }
  // Stuck: he takes a breath, pushes off from both of them, and works his hips to and fro.
  p.wide = 1 - .24 * stuck + .16 * hump(.68, .95, u); p.tall = 1 + .16 * stuck; p.deep = 1 + .05 * stuck; p.stretch = 1 + .09 * stuck; p.hips.x = .13 * work * stuck; p.yaw = .16 * work * stuck; p.hips.y += .1 * stuck; p.bend = .22 * stuck;
  p.puff = stuck; p.squint = stuck; p.lids = .3 + .5 * stuck; p.worry = .7 * stuck; p.nod = -.2 * stuck; p.jaw = -.05 * stuck;
  if (stuck > .5) for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1; if (S === 'r' && a.armed) continue; const h = p.hand[S], at = a.there(_up.set(1.72 * s, 0, .35), _up); let top = 1.6;
    for (const o of a.scene.stools) if (o.state === 'whole' && Math.hypot(o.at.x - at.x, o.at.z - at.z) < o.r) top = o.at.y; put(h, 'level', at.x, top + .02, at.z); h.aim.set(.25 * s, 0, 1); h.back.set(0, 1, 0); h.elbow.set(s, .5, -.5); h.fist = 0; h.hz = 3;
  }
  // And through, with a pop: his belly first, and his arms after it.
  if (out > 0) {
    p.pitch = -.16 * (1 - over); p.bend = .3 * hump(.68, 1, u); p.lids = .05 + .3 * over; p.brow = .9 - 1.2 * over; p.jaw = .7 * (1 - over);
    for (const S of SIDES) { if (S === 'r' && a.armed) continue; const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', lerp(2.7, 1.9, over) * s, lerp(4.4, 2.6, over), lerp(-.3, .2, over)); h.aim.set(.8 * s, .5 - over, -.2); h.back.set(0, .6, -.7); h.fist = .1; h.hz = 3; }
  }
  // (he shoots out of it like a cork: it is a step or two before his feet have caught up with him)
  if (u > .66 && u < .9) for (const S of SIDES) { const s = S === 'l' ? 1 : -1, f = p.foot[S], fly = hump(.66, .9, u); f.on = 'air'; f.at.set(.7 * s, .22 * fly, -.75 * fly * (1 - ease(.8, .9, u)) + .15 * s * fly); f.pitch = .6 * fly; f.knee.set(.35 * s, .3, 1); }
  if (a.armed) { p.staff.at.set(-1.85, 3.1 + .5 * stuck, .7 - .2 * stuck); p.staff.pitch = 1.5 + .25 * out * (1 - over); }
  if (u >= .68 && u - a.dt / Math.max(.05, k.span) < .68) { rig.slap(.9); rig.jolt(2.4); }
};

// ---- the drum. Standing, sitting or on his back: his arms go up, and come down on it as the next act begins

const HIGH = new THREE.Vector3(1.85, 6.7, .6);
export const ON = { round: .52, up: .08 } as const;
/** Breath in, and up with them. */
export function winds(a: Stage, high = HIGH, quick = 1): void {
  const { p, t, left } = a, up = ease(0, Math.min(.5, a.k.span * .5), t), fall = drive(-.16, 0, -left, 1.8), last = ease(-.32, -.17, -left);
  p.stretch = 1 + .1 * up - .16 * fall; p.deep = 1 - .16 * up; p.tall = 1 + .1 * up; p.wide = 1 - .05 * up; p.pitch = -.1 * up - .05 * last + .1 * fall; p.bend = -.2 * up - .1 * last + .3 * fall; p.nod = -.22 * up + .3 * fall; p.haste = 1.15 * quick + .6 * fall;
  p.puff = .8 * up; p.brow = .75 * up - .6 * last; p.lids = .3 - .25 * up; p.jaw = .3 * up * (1 - last) - .1 * last; p.wilt = -.14 * up; p.look = 1 - .4 * up;
  for (const S of SIDES) { falls(a, S, ON.round, ON.up, high); p.hand[S].hz = 2.6; }
}
/** Both palms on it; it throws them off again; and he waits for it to have done. `proud`: when he looks up from it (s). */
export function drums(a: Stage, proud = .42, hard = 2.1): void {
  const { p, t, rig } = a; if (a.began) { rig.slap(hard); rig.jolt(-1.5); }
  const off = settle(.07, .24, t, 2) * (1 - .5 * ease(.35, .75, t)), look = 1 - ease(proud, proud + .16, t);
  for (const S of SIDES) { pats(a, S, ON.round + .25 * off, ON.up + .25 * off, .5 * off); p.hand[S].fist = .04 + .1 * off; }
  p.bend = .16 * Math.exp(-t * 7) + .1 * look; p.pitch = -.06; p.stretch = 1 - .09 * Math.exp(-t * 6); p.jaw = .95 * Math.exp(-t * 6) + .12; p.lids = t < .1 ? .9 : .12 + .2 * (1 - look); p.squint = t < .12 ? 1 : .35 * (1 - look); p.brow = .55 * look - .45 * (1 - look);
  // (down at it, with some pride; and then up at whoever that was meant for)
  if (look > .5) { rig.onBelly(0, 0, 0, _on, _n); p.gaze.copy(_on); p.nod = .16; p.look = 1.5; } p.haste = 1.3;
}
/** With his staff in his hand he sticks it in the sand beside him first; it stands there by itself. */
function planted(a: Stage): void { if (!a.armed) return; const { staff } = a.p; staff.at.set(-2.05, 2.5, .3); staff.pitch = 1.53; staff.along = 2.7; }
const boomUp: Act = a => {
  const { p, t } = a; winds(a); planted(a); p.hips.y = 1.9 + .1 * ease(.1, .5, t) - .22 * drive(-.16, 0, -a.left); for (const S of SIDES) p.foot[S].pitch = .3 * ease(.1, .5, t) * (1 - ease(-.2, 0, -a.left));
};
const boom: Act = a => { const { p, t, k } = a; drums(a); planted(a); p.hips.y = 1.72 + .18 * settle(0, .3, t); p.hips.z = -.12 * Math.exp(-t * 5); if (t > k.span - .16) carries(a); };

/** One slap for each leap to come. With the other hand he counts them out for anybody who cannot hear. */
const pat: Act = a => {
  // (nothing led up to the first of them: the hand is there as quick as it can be)
  const { p, t, k, rig, left } = a, again = k.count > 1, late = a.prev === 'pat' ? 0 : .09, comes = late > 0 && t < .12, off = settle(late + .05, late + .2, t, 2) * (1 - (again ? drive(-.13, 0, -left, 1.6) : 0)); if (late ? t >= late && t - a.dt < late : a.began) { rig.slap(.85); rig.jolt(-.5); }
  if (comes || (again && left < .15)) rig.strike = true; pats(a, 'l', .4 + .8 * off, .1 + .55 * off, .8 * off); p.hand.l.fist = .05; p.hand.l.hz = comes ? 12 : 4.5;
  const r = put(p.hand.r, 'free', -2.1, 4.95, .75); r.aim.set(-.12, 1, .05); r.back.set(0, .05, -1); r.elbow.set(-.9, -.7, -.1); r.fist = 1; r.count = clamp(k.count, 1, 4); r.hz = 3.2;
  p.hips.y = 1.84 - .06 * Math.exp(-t * 9); p.sway = -.07; p.bend = .06 * Math.exp(-t * 8); p.brow = -.7; p.lids = .2; p.squint = .4; p.jaw = .35 * Math.exp(-t * 7); p.wilt = -.1; p.haste = 1.3;
};

/** Two slaps and the bell: ba-dum, ting. And then he laughs, all of him, and holds his belly for it. */
export function laughs(a: Stage): void {
  const { p, t, rig, armed } = a, at = (when: number): boolean => t >= when && t - a.dt < when, off = t < .1 ? 1 - drive(0, .1, t, 1.5) : t < .29 ? settle(.1, .19, t, 2) * (1 - drive(.2, .29, t, 1.5)) : settle(.29, .4, t, 2),
    ha = ease(.84, 1.02, t), tail = Math.exp(-Math.max(0, t - 1.7) * .5), h = Math.sin((t - .9) * 27) * ha * tail;
  if (at(.1) || at(.29)) { rig.slap(1); rig.jolt(-.7); } if (t < .3) rig.strike = true;
  pats(a, 'l', .42 + .85 * off, .1 + .6 * off, .75 * off); p.hand.l.hz = 6; p.brow = .3; p.lids = .25; p.jaw = .15; p.haste = 1.7;
  const ring = hump(.44, .74, t);
  if (t > .4 && t < .84) {
    // (the bell: he holds it up and shakes it; or, without one, he points at whom it was about)
    if (armed) { const jog = hump(.52, .6, t) - hump(.6, .7, t); p.staff.at.y += .5 * ring; p.staff.at.x -= .34 * jog; p.staff.pitch += .12 * jog; if (at(.56)) rig.jolt(.4); p.gaze.copy(a.there(_up.set(-1.8, 5.2, .7), _up)); pats(a, 'l', .55, .15, .35); }
    else {
      // (from his shoulder, wherever that is as he sits)
      _up.set(1.05, p.hips.y + 1.9, p.hips.z + .1); a.here(a.k.look, _on).sub(_up); _on.z = Math.max(_on.z, 2 * Math.abs(_on.x), 1); _on.normalize();
      const l = put(p.hand.l, 'free', _up.x + _on.x * 1.8, _up.y + _on.y * 1.8, _up.z + _on.z * 1.8); l.aim.copy(_on); l.back.set(.2, 1, 0); l.elbow.set(1, -.3, -.2); l.fist = .95; l.count = 1; l.hz = 3.6;
    }
  }
  if (t < .84) return;
  // (his head goes back, his shoulders go, and his belly goes the other way)
  for (const S of SIDES) { if (S === 'r' && armed) continue; pats(a, S, .5, .12, .1 * Math.max(0, h)); p.hand[S].hz = 3.4; }
  p.squint = .95 * ha; p.lids = lerp(.25, .8, ha); p.brow = .5 * ha; p.nod = -.42 * ha + .09 * h; p.jaw = lerp(.15, .85 + .38 * h, ha); p.pitch -= .1 * ha; p.bend += -.2 * ha + .09 * h; p.stretch = 1 + .06 * h; p.tall = 1 + .12 * h; p.deep = 1 + .04 * ha - .09 * h; p.hips.y += .035 * h; p.look = .7;
}
/** Spun in the belly. It goes off by itself, he goes round with it, and when he has stopped the rest goes on. */
const spun: Act = a => {
  const { p, t, k, rig } = a, round = settle(0, .95, t, 2), after = ease(.5, .8, t), way = k.side; if (a.began) { rig.slap(2.6); rig.jolt(1.2); }
  p.spin = way * Math.PI * 2 * round; const fast = 1 - round, reel = Math.sin((t - .5) * 9.4) * after;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', lerp(3.05, 2.5, after) * s, lerp(3.75, 3.3, after) + .95 * reel * s, -.25 * way * s * fast + .3); h.aim.set(.95 * s, .05 + .45 * reel * s, 0);
    h.back.set(0, 1, -.15 * s * way); h.elbow.set(.2 * s, -.6, -.8); h.fist = 0; h.hz = 3.2;
  }
  p.hips.y = 1.86 - .12 * after; p.hips.x = .3 * reel; p.roll = .12 * way * fast + .2 * reel; p.sway = -.36 * reel; p.bend = -.22 * fast + .16 * after; p.twist = -.4 * way * fast; p.look = p.eyes = 0; p.dizzy = ease(.1, .5, t);
  p.brow = .9; p.worry = .7 * after; p.lids = .1 + .35 * after; p.jaw = .95 * fast + .4 * after; p.tilt = .3 * reel; p.nod = -.2 * fast + .15 * after; p.wide = 1 + .1 * fast; p.wilt = .35 * fast; p.haste = 1.3; pivots(a, way, ease(0, .1, t) * (1 - ease(.62, .8, t)));
};

/** Up out of the sand, and his staff with him. */
const rise: Act = a => {
  const { p, t, k } = a, span = Math.max(.6, k.span), pop = .31 * span, up = ease(.06 * span, .32 * span, t), out = ease(pop, pop + .16, t), blow = ease(.4 * span, .52 * span, t) * (1 - ease(.86 * span, span, t));
  p.hips.set(-.3 * hump(.05, .5, t / span), lerp(.52, 1.9, up), lerp(.05, -.05, up)); p.pitch = .55 * hump(.02, .36, t / span); p.bend = .7 * hump(0, .38, t / span) - .2 * blow; p.twist = -.35 * hump(.04, .42, t / span);
  // The staff stands where it was stuck, and will not come; and then it does.
  const { staff } = p; staff.along = 1.7; staff.at.set(-1.9, 1.55 + 1.75 * ease(pop - .01, pop + .36, t) - .55 * ease(.76 * span, span, t), lerp(.8, .65, out)); staff.pitch = 1.48 - .25 * hump(pop, pop + .4, t);
  if (t > .84 * span) carries(a); else { holds(a, 'r', 1.7, -1, 0, .3); p.hand.r.hz = 5; }
  const l = p.hand.l; put(l, 'free', lerp(1.55, 1.9, up), lerp(.35, 2.5, up) + 1.6 * hump(pop - .05, pop + .4, t), lerp(.5, .2, up)); l.aim.set(.4, -.5 + up, .6); l.back.set(.2, 1, -.3); l.fist = .1;
  // (his feet are drawn in under him as he comes up off them)
  const under = ease(.12 * span, .44 * span, t); if (under < 1) for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, f = p.foot[S]; f.on = 'air';
    f.at.set(lerp(.92, .72, under) * s, .1 * hump(0, 1, under) - .05 * (1 - under), lerp(1.7, 0, under)); f.pitch = -1.05 * (1 - ease(0, .5, under)); f.knee.set(.55 * s, lerp(1, .3, under), .6);
  }
  // And everybody is told so.
  p.jaw = .5 * up * (1 - out) + 1.15 * blow; p.nod = -.34 * blow; p.stretch = 1 + .1 * blow; p.deep = 1 - .1 * blow; p.brow = -.6 - .3 * blow; p.lids = .3 + .35 * blow; p.squint = up * (1 - out); p.wilt = -.12 * blow; p.look = 1 - .5 * blow;
};

/** Turning on one foot, with the other out behind him. `on`: how far he is into it (0..1). */
export function pivots(a: Stage, way: number, on: number): void {
  const { p } = a, S = way > 0 ? 'l' : 'r', O = way > 0 ? 'r' : 'l', s = way > 0 ? 1 : -1; if (on < .02) return;
  const f = p.foot[S], g = p.foot[O]; f.on = g.on = 'air'; f.at.set(lerp(.72, .16, on) * s, 0, 0); f.pitch = 0; g.at.set(lerp(-.72, -.98, on) * s, .3 * on, -.28 * on); g.pitch = .45 * on; g.yaw = -.5 * s; p.hips.x += .1 * s * on;
}

export const STANDING = { idle, squeeze, boomUp, boom, pat, spun, rise } satisfies Partial<Record<KingAct, Act>>;
