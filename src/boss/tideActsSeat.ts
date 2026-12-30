import * as THREE from 'three';
import { clamp, drive, ease, hump, lerp, put, settle, type Act, type Stage } from './tideActsKit';
import { drums, falls, ON, pats, winds } from './tideActsStand';
import type { Side } from './tideBones';
import { SIDES } from './tideKingRig';
import { AT } from './tideTimes';
import type { KingAct, NutState } from './tideTypes';

// On his seat: asleep under his heap, drumming in the sand, and up on his throne.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();

const _c = new THREE.Vector3();
/** How far a foot sticks out beyond its ankle, its toes in the air (m). */
const TOES = .45;
/** A foot, so far to its side and so far out before him. Where there is a log he spreads his legs round it, and draws them in for what is left. */
function legroom(a: Stage, S: Side, out: number, far: number, at: THREE.Vector3): void {
  const s = S === 'l' ? 1 : -1, long = Math.hypot(out, far), rest = Math.atan2(out, far), into = (turn: number): number => {
    let most = 0; for (const o of a.scene.stools) if (o.state === 'whole' && o.at.y > a.k.at.y + .5) { const p = a.here(o.at, _c); most = Math.max(most, o.r - Math.hypot(p.x - Math.sin(turn) * (long + TOES) * s, p.z - Math.cos(turn) * (long + TOES))); } return most;
  }, turn = rest + Math.min(.8, .6 * into(rest)), reach = long - into(turn); at.x = Math.sin(turn) * reach * s; at.z = Math.cos(turn) * reach;
}

/** On his backside, his legs out before him as a baby has them. */
export function seat(a: Stage): void {
  const { p } = a; p.low = -9; p.hips.set(0, .56, 0); p.pitch = -.06; p.bend = .1; p.deep = 1.03; p.wide = 1.05; p.tall = .96;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, f = p.foot[S], h = put(p.hand[S], 'free', 1.62 * s, .36, .42); f.on = 'air'; f.at.y = -.05; legroom(a, S, .92, 1.98, f.at); f.yaw = Math.atan2(f.at.x, f.at.z) - .1 * s; f.pitch = -1.12; f.toes = -.1;
    f.knee.set(.55 * s, 1, .15); h.aim.set(.45 * s, -.12, .85); h.back.set(.1 * s, 1, .15); h.elbow.set(.9 * s, .15, -.6); h.fist = .1;
  }
}

/** How full of air he is, asleep: in with a rattle, and out with a whistle. The voice does the same. */
export function snore(t: number): number { const s = ((t - .1) % 2.4 + 2.4) % 2.4; return s < .95 ? ease(0, .95, s) : 1 - ease(1.05, 1.85, s); }
/** On his back in the sand, his head up the screen, and so far down in it that the heap has all of him under it but his crown. */
const UNDER = -.62;
/** His knees are apart, and his feet drawn up to here: there is a log on every side of him. */
const FEET = { x: .7, z: 1.75 } as const;
function sleeps(a: Stage, breath: number): void {
  const { p } = a; p.low = -9; p.hips.set(0, UNDER, .85); p.pitch = -1.5; p.bend = .06; p.deep = .84 + .12 * breath; p.wide = 1.12 - .02 * breath; p.tall = 1.04; p.nod = -.16 - .08 * breath; p.look = p.eyes = 0; p.lids = 1; p.squint = .3;
  p.brow = .15; p.jaw = .1 + .4 * breath; p.puff = .5 * (1 - breath); p.wilt = .1;
  for (const S of SIDES) { const s = S === 'l' ? 1 : -1, f = p.foot[S], h = put(p.hand[S], 'belly', .75 * s, .3, 0); f.on = 'air'; f.at.set(FEET.x * s, UNDER - .5, FEET.z); f.yaw = .45 * s; f.pitch = -1.25; f.knee.set(s, .4, .1); h.aim.set(-.8 * s, .1, .3); h.elbow.set(.55 * s, -.8, .1); h.fist = .1; }
}
const heap: Act = a => sleeps(a, snore(a.t));

/** Up out of it. He shakes the sand off, and yawns at whoever has woken him. */
const wake: Act = a => {
  const { p, t, k } = a, s = Math.max(.9, k.span), up = ease(0, .3 * s, t), wide = ease(.2 * s, .48 * s, t) * (1 - ease(.62 * s, .78 * s, t)), shake = hump(.7 * s, .97 * s, t), quick = Math.sin(t * 44) * shake, sees = ease(.86 * s, .95 * s, t);
  seat(a); p.hips.set(0, lerp(UNDER, .56, up), lerp(.85, 0, up)); p.pitch = lerp(-1.5, -.02, up) - .14 * wide; p.bend = .3 * hump(.04 * s, .34 * s, t) - .22 * wide + .1 * up; p.stretch = 1 + .13 * wide; p.deep = lerp(.9, 1.03, up) + .06 * wide; p.haste = 1.5;
  for (const S of SIDES) {
    const m = S === 'l' ? 1 : -1, h = p.hand[S], f = p.foot[S]; f.at.set(lerp(FEET.x * m, f.at.x, up), lerp(UNDER - .5, f.at.y, up), lerp(FEET.z, f.at.z, up)); f.knee.x = lerp(m, f.knee.x, up);
    // (his arms go up with it, as far as they will, and his fists to his eyes on the way down)
    if (wide > .02) { put(h, 'free', lerp(1.62, 1.85, wide) * m, lerp(.36, 4.55, wide), lerp(.42, -.2, wide)); h.aim.set(.25 * m, lerp(-.12, 1, wide), .2); h.back.set(.6 * m, .2, lerp(.4, -.6, wide)); h.fist = .9 * wide; } h.elbow.set(m, .1, -.35); h.hz = 2.6;
  }
  p.lids = lerp(1, .04, ease(.02, .16 * s, t)) + wide - .02; p.squint = wide; p.jaw = 1.3 * wide + .25 * hump(.62 * s, .86 * s, t) * Math.abs(Math.sin(t * 15)); p.nod = -.34 * wide + .1 * (1 - up); p.brow = .5 * (1 - wide) * (1 - sees) - .9 * sees; p.puff = .2 * wide;
  p.look = sees; p.eyes = 1 - wide; p.twist = .42 * quick; p.face = -.5 * quick; p.tilt = .26 * quick; p.wilt = .2 * shake; if (shake > .1) p.lids = Math.max(p.lids, .8 * shake);
};

/** Down on it, hard. On a log, on the sand, on his throne: wherever he is. */
const sit: Act = a => {
  const { p, t, rig, prev, k } = a, high = k.at.y > 6, down = prev === 'leap' ? 1 : drive(0, .24, t, 1.7), hit = prev === 'leap' ? 0 : .24, after = Math.exp(-Math.max(0, t - hit) * 5); if (high) perched(a); else seat(a); const { y, z } = p.hips, sat = p.pitch;
  if (t >= hit && t - a.dt < hit || (hit === 0 && a.began)) { rig.jolt(-2.8); rig.slap(1); }
  p.hips.y = lerp(1.9, y, down) - .1 * after * down; p.hips.z = lerp(-.05, z, down); p.pitch = lerp(.15, sat, down); p.bend = .1 + .34 * after * down; p.stretch = 1 - .15 * after * down; p.wide = 1.05 + .14 * after * down; p.haste = 1.7;
  for (const S of SIDES) { const s = S === 'l' ? 1 : -1, h = p.hand[S]; if (down < 1 || after > .55) { put(h, 'free', 2.3 * s, lerp(4.2, 2.9, down), .2); h.aim.set(.9 * s, .4, .1); h.back.set(0, .8, -.5); h.fist = 0; h.hz = 3.4; } if (!high) p.foot[S].at.y += .55 * hump(.05, .5, t); }
  p.brow = lerp(1, -.8, ease(hit + .2, hit + .42, t)); p.lids = t < hit ? .02 : lerp(.95, .3, ease(hit + .05, hit + .25, t)); p.squint = after * down; p.jaw = .6 * after * down + .3 * (1 - down); p.wilt = .3 * after * down; p.look = ease(.2, .5, t);
};
const LOW = new THREE.Vector3(1.5, 4.75, .7);
const sitUp: Act = a => { if (a.k.at.y > 6) perched(a); else seat(a); const z = a.p.hips.z, y = a.p.hips.y; winds(a, _a.set(LOW.x, LOW.y, LOW.z + z), 1.1); a.p.hips.set(0, y + .06 * ease(.1, .4, a.t), z); };
const sitBoom: Act = a => { if (a.k.at.y > 6) perched(a); else seat(a); const { y, z } = a.p.hips; drums(a, .34); a.p.hips.set(0, y - .06 * Math.exp(-a.t * 7), z); for (const S of SIDES) a.p.foot[S].at.y += .3 * hump(0, .3, a.t); };

// ---- the throne

/** On the front edge of a log, his heels over the edge of it, kicking. Its edge is so far out. */
const EDGE = 2.2;
export function perched(a: Stage): void {
  const { p, clock: c } = a; seat(a); p.hips.set(0, .56, 1.02);
  for (const [S, s] of [['l', 1], ['r', -1]] as const) { const f = p.foot[S], kick = Math.max(0, Math.sin(c * 3.1 + (s > 0 ? 0 : 2.4))); f.at.set(.8 * s, -.93 + .16 * kick, EDGE + .26 + .3 * kick); f.pitch = -.12 - .3 * kick; f.yaw = .16 * s; f.knee.set(.3 * s, .6, 1); }
}
/** He leans back on one hand, drums on his belly with the other, and is pleased with the view. */
const throne: Act = a => {
  const { p, clock: c } = a, b = Math.sin(c * 1.9), tap = Math.max(0, Math.sin(c * 9.5)) * (Math.sin(c * .9) > -.2 ? 1 : 0), yawn = ease(8, 8.5, c % 13) * (1 - ease(9.6, 10.2, c % 13)); perched(a);
  p.pitch = -.16; p.bend = .05 + .02 * b; p.sway = .05 * Math.sin(c * .8); p.roll = -.04; p.deep = 1.03 + .025 * b; p.nod = -.08 - .3 * yawn; p.brow = -.25 + .6 * yawn; p.lids = .42 + .6 * yawn; p.squint = .25 + .5 * yawn; p.jaw = 1.1 * yawn; p.stretch = 1 + .015 * b + .06 * yawn;
  const r = put(p.hand.r, 'free', -1.78, .3, .28); r.aim.set(-.5, -.1, -.8); r.back.set(-.1, 1, 0); r.elbow.set(-.8, .1, -.8); r.fist = .05; pats(a, 'l', .3, .3, .09 * tap);
  if (yawn > .4) { const l = put(p.hand.l, 'head', .1, .3, 1.35); l.aim.set(-.75, .5, 0); l.back.set(0, .1, 1); l.elbow.set(1, -.2, .2); }
  if (a.prev === 'lobUp') tosses(a);
};
/** There was nobody to throw it at. Over his shoulder with it, and he does not so much as look where it goes. */
function tosses(a: Stage): void {
  const { p, t } = a, off = settle(0, .17, t, 1.7), done = ease(.2, .42, t), two = a.scene.nuts.filter(n => n.state === 'air').length > 1, k = 1 - done; if (t < .17) a.rig.strike = true; if (done >= 1) return;
  p.pitch -= .06 * off * k; p.bend -= .3 * off * k; p.stretch += .06 * off * k; p.nod -= .12 * off * k; p.haste = 1.7; p.jaw = .25 * k; p.brow = lerp(p.brow, .5, k); p.lids = lerp(p.lids, .6, k);
  if (done < .5) for (const S of SIDES) { const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', (two ? 1.35 : .5) * s, lerp(5, 4.5, off), lerp(.95, -1.05, off)); h.aim.set(.1 * s, lerp(.75, .05, off), lerp(-.6, -1, off)); h.back.set(.1 * s, -1, lerp(-.4, 0, off)); h.elbow.set(s, .3, .4); h.fist = .05; h.hz = 5; }
}

/** The coconut in this hand: the only one he has up there, or of two the one on that side of him. */
function nut(a: Stage, S: Side): NutState | null {
  let best: NutState | null = null, most = -Infinity; for (const n of a.scene.nuts) if (n.state === 'held') { const x = a.here(n.at, _n).x * (S === 'l' ? 1 : -1); if (x > most) { most = x; best = n; } } return best;
}
/** How far beside him they are when he takes them up (m); and how long it is before the one has come so far that both his hands are on it (s). */
const BESIDE = 1.95, MEETS = .3;
/** This hand has it: from its side, if the other one has it too; or on the flat of it, a little behind. */
function has(a: Stage, S: Side, n: NutState, both: boolean): void {
  const s = S === 'l' ? 1 : -1, h = a.p.hand[S], { x, y, z } = a.here(n.at, _n), P = both ? a.there(_n.set(x + .45 * s, y - .06, z + .02), _n) : a.there(_n.set(x + .05 * s, y - .4, z - .26), _n); put(h, 'level', P.x, P.y, P.z);
  // (as long as it is on the other side of him, his elbow goes before him and not through him)
  if (both) { const over = Math.max(0, -x * s) / BESIDE; h.aim.set(-.12 * s, .92, .1); h.back.set(s, .1, -.12); h.elbow.set(s * (1 - over), -.2, .1 + 1.4 * over); h.fist = .22; } else { h.aim.set(.2 * s, .62, -.72); h.back.set(.1 * s, -.8, -.6); h.elbow.set(s, -.35, .35); h.fist = .3; } h.hz = 4.5;
}
/** From beside him, where he leans over for it, and up over his head; or one from either side of him, and there they are. Then a little further back with all of him, for a run at it. */
const lobUp: Act = a => {
  const { p, t, left, k } = a, two = k.count > 1, up = ease(.05, .5, t), low = 1 - ease(.06, .4, t), last = ease(-.26, -.05, -left), n = nut(a, 'r'); perched(a);
  // (they come up quicker than he could follow them: his hands go with them)
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, own = nut(a, S); if (!own) continue; a.rig.strike = true;
    // (one that comes up on the other side of him: that hand is there for it when it is past his belly)
    if (!two && t < MEETS && a.here(own.at, _n).x * s < -.6) { const h = put(p.hand[S], 'free', 1.45 * s, 4.15, 1.5); h.aim.set(-.35 * s, .9, .2); h.back.set(.5 * s, .2, -.8); h.elbow.set(s, -.2, .1); h.fist = .1; h.hz = 5; } else has(a, S, own, !two);
  }
  p.pitch = -.1 - .1 * last; p.bend = .16 * low - .16 * up - .14 * last; p.stretch = 1 + .07 * up; p.brow = -.8; p.lids = .2; p.squint = .5; p.jaw = .25 + .2 * last; p.wilt = -.16 * up; p.nod = -.12 * up; p.haste = 1.6; p.deep = 1 + .05 * last;
  if (!two) {
    // (it comes by close to his face: he has that out of the way of it)
    const by = hump(.06, .4, t); p.twist = -.7 * low; p.sway = .1 * low - .2 * by; p.roll = .04 * low - .05 * by; p.bend -= .2 * by; p.nod -= .12 * by;
  } else { p.wide = 1 + .06 * up; p.jaw += .3 * hump(.3, .7, t); p.brow = -.8 + .9 * hump(.28, .66, t); }
  if (n && t < .13) p.gaze.copy(n.at); else p.gaze.copy(k.target).y += .5;
};
/** With both arms, or with one of them and all the shoulder behind it, while the other still has its own up there. */
const lob: Act = a => {
  const { p, t, k, prev } = a, thrown = settle(0, .16, t, 1.6), glee = ease(.26, .42, t), one = k.count > 0 || prev === 'lob', way = k.side; perched(a); if (a.began) a.rig.jolt(-.6); if (t < .13) a.rig.strike = a.blow || one;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, own = one && s !== way ? nut(a, S) : null; if (own) { has(a, S, own, false); continue; }
    // (the arm that has thrown already is down by then, and stays there)
    const idle = one && s !== way, h = put(p.hand[S], 'free', lerp(.75, 1.5, idle ? 1 : thrown) * s, lerp(4.4, 1.55, idle ? 1 : thrown) + .6 * glee, lerp(1.7, 3.0, idle ? .3 : thrown) - 1 * glee); h.aim.set(.15 * s, lerp(.5, -.55, thrown), .8);
    h.back.set(.2 * s, .8, lerp(-.4, .5, thrown)); h.elbow.set(s, .2, -.2); h.fist = 0; h.hz = 5;
  }
  const out = 1 - glee; p.pitch = .2 * out; p.bend = (one ? .24 : .42) * out; p.haste = 2; p.jaw = .9 - .6 * glee; p.brow = -.9 + .7 * glee; p.lids = .1 + .3 * glee; p.squint = .7 * glee; p.stretch = .95; p.gaze.copy(k.target).y += .3; for (const S of SIDES) p.foot[S].at.z += .25 * hump(0, .4, t);
  if (one) { p.twist = -way * .5 * thrown * out; p.sway = way * .12 * thrown * out; p.roll = way * .05 * thrown * out; p.nod = -.1 * out; }
};
/** He is down there somewhere. Over to one side, holding on to the log with one hand and to his crown with the other; his belly is in the way. */
const peek: Act = a => {
  const { p, t, k, u } = a, s = k.side, out = ease(.02, .3, u) * (1 - ease(.88, 1, u)), S = s > 0 ? 'l' : 'r', O = s > 0 ? 'r' : 'l', look = Math.sin(t * 7) * out; perched(a);
  p.hips.x = .2 * s * out; p.roll = -.2 * s * out; p.sway = -.4 * s * out; p.pitch = .16 * out; p.bend = .2 * out; p.twist = -.1 * s * out; p.nod = .3 * out + .07 * look; p.tilt = -.2 * s * out; p.look = 1.2; p.face = .16 * look;
  p.brow = .75 * out - .2; p.lids = .06; p.squint = .1; p.jaw = .22 * out; p.neck = 1 + .7 * out; p.haste = 1.15;
  const h = p.hand[S], at = a.there(_a.set(1.95 * s, .02, .95), _a); put(h, 'level', at.x, at.y, at.z); h.aim.set(.6 * s, -.25, .75); h.back.set(.1 * s, 1, .1); h.elbow.set(s, .3, -.6); h.fist = .35;
  if (out > .1) { const o = put(p.hand[O], 'head', -.6 * s, 1.06, -.05); o.aim.set(.7 * s, .6, .1); o.back.set(-.6 * s, .75, 0); o.elbow.set(-s, .35, -.2); o.fist = .25; o.hz = 2.6; }
  if (a.prev === 'lobUp') tosses(a);
};

/** It has gone from under him, and for a moment he has not noticed. */
const LATE = AT.falls;
const dropped: Act = a => {
  const { p, t, k, dt } = a, knows = ease(LATE - .06, LATE + .05, t), n = k.count, air = ease(LATE, k.span, t); if (t < LATE - .05) { throne(a); p.lids = .5; } else perched(a);
  if (t > LATE - .18) { p.look = 1.2; a.there(_a.set(0, -3, 2.6), p.gaze); } if (knows <= 0) return; if (t - dt < LATE) a.rig.jolt(1.5);
  // He stays up there a little longer than what he sat on.
  p.hips.y = lerp(.56, n === 1 ? 2.15 - .5 * ease(-.2, -.05, -a.left) : 1.02, air); p.hips.z = lerp(1.02, n === 1 ? .1 : .6, air); p.pitch = -.12 * air; p.bend = -.15 * air; p.stretch = 1 + .12 * air; p.brow = 1; p.worry = .7; p.lids = 0;
  p.jaw = .9; p.wilt = .5 * air; p.haste = 1.8; p.deep = 1.05; p.tall = 1.12;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', 2.35 * s, lerp(2.6, 4.9 + (n === 1 ? 1 : 0), knows), .1 + .5 * Math.sin(t * 26 + s)); h.aim.set(.5 * s, .8, 0); h.back.set(0, .2, -1); h.fist = 0;
    h.hz = 4; const f = p.foot[S], run = Math.sin(t * 20) * s, down = ease(-.2, -.05, -a.left);
    if (n === 1) { f.at.set(lerp(.72, .9, down) * s, lerp(-.55, .3, ease(LATE, LATE + .16, t)) * (1 - down), lerp(1.5, .3, air) * (1 - down) + .26 * run * (1 - down)); f.pitch = (.3 + .4 * run) * (1 - down); } else { f.at.set(1.05 * s, lerp(-.7, .75, air) + .2 * run, 2.35); f.pitch = -.7; }
  }
};
/** The first time he comes down on his feet, and wonders how. The second on his seat, and holds on to it. The third there is nothing left to hold. */
const thud: Act = a => {
  const { p, t, k, rig } = a, n = k.count, hit = Math.exp(-t * 6), after = ease(.3, .6, t); if (a.began) { rig.jolt(-3.4); rig.slap(1.4); }
  p.haste = 1.9; p.wilt = .5 * hit; p.stretch = 1 - .2 * hit; p.wide = 1 + .16 * hit; p.skull = 1 - .12 * hit; p.nod = .3 * hit; p.jaw = .8 * hit + .2; p.lids = .05 + .9 * (t < .16 ? 1 : 0); p.squint = t < .16 ? 1 : 0; p.brow = lerp(1, .7, after);
  if (n === 1) {
    rig.lands = rig.strike = false; // (his feet are down: his arms are not in such a hurry)
    // (down on what he sat on; round at one side of it, round at the other; and at whoever that was)
    const w = Math.sin((t - .5) * 5.4) * ease(.45, .65, t) * (1 - ease(1.2, 1.4, t)); p.hips.set(.1 * w, 1.9 - .72 * hit, -.12 - .1 * hit); p.bend = .5 * hit + .3 * after * (1 - ease(1.2, 1.4, t)); p.pitch = .2 * hit; p.twist = .3 * w;
    p.look = 1.25; p.tilt = .16 * w; p.worry = .5; p.foot.l.at.x = .9; p.foot.r.at.x = -.9; if (t < 1.22) a.there(_a.set(2.6 * w, -1, 2.2), p.gaze);
    for (const S of SIDES) {
      const s = S === 'l' ? 1 : -1; put(p.hand[S], 'free', lerp(2.5, 1.9, after) * s, lerp(2.2, 2.3, after) + 1.4 * hump(0, .4, t), .4); p.hand[S].fist = 0; p.hand[S].aim.set(.6 * s, -.6, .3);
    } if (t > .5) { const r = put(p.hand.r, 'head', -.52, 1.02 + .05 * Math.sin(t * 21), .45); r.aim.set(.5, .8, -.1); r.back.set(-.6, .5, .4); r.elbow.set(-1, .1, .2); r.fist = .45; }
    return;
  }
  if (n === 2) perched(a); else seat(a); const y = p.hips.y, z = p.hips.z; p.hips.set(0, y - .1 * hit, z); p.bend = .1 + .4 * hit; p.stretch = 1 - .2 * hit;
  if (n === 2) {
    // (his weight is down first, and his hands a moment after it: they were over his head)
    const grip = .02 * Math.sin(t * 50) * (1 - after); rig.lands = false; if (t < .25) rig.strike = true;
    for (const S of SIDES) {
      const s = S === 'l' ? 1 : -1, h = p.hand[S], at = a.there(_a.set(1.82 * s + grip, .02, .95), _a); put(h, 'level', at.x, at.y, at.z); h.aim.set(.35 * s, -.3, .8); h.back.set(.2 * s, 1, .1);
      h.elbow.set(s, .5, -.3); h.fist = .5; h.hz = 4; p.foot[S].at.y += .7 * hump(.02, .5, t); p.foot[S].at.z += .3 * hump(.02, .5, t);
    } p.worry = 1; p.jaw = .3 + .5 * hit; p.look = 1.2; if (t < .9) a.there(_a.set(0, -2, 2.4), p.gaze); p.neck = 1 - .3 * after; return;
  }
  // The bare rock, and a bare head: he feels for what was on it.
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, f = p.foot[S], h = p.hand[S]; f.at.set(1.3 * s, -.05 + .6 * hump(0, .4, t), 1.75); f.yaw = .6 * s;
    if (t > .5) { put(h, 'head', .5 * s, 1.0 + .06 * Math.sin(t * 15) * s, .1); h.aim.set(-.6 * s, .7, 0); h.back.set(.7 * s, .6, 0); h.elbow.set(s, .1, 0); h.fist = .1; h.hz = 2.6; }
  }
  p.brow = 1; p.worry = after; p.jaw = .35 + .5 * hit; p.lids = t < .16 ? .95 : .02; p.look = .7; p.nod = .1 * after;
};

/** Far out, on a sandbank. He sits up, he slaps it, and nothing happens. He looks at it. */
const SLAP = 1;
/** And there he sits. Every so often he heaves a sigh, looks out to sea, and tries it once more with one finger: how long until it begins, and how long it takes (s). */
const SULKS = { after: 3.6, every: 5.6 } as const;
const marooned: Act = a => {
  const { p, t, rig, clock: c } = a, up = ease(.05, .75, t), hit = t - SLAP, once = settle(SLAP + .06, SLAP + .3, t), down = ease(1.6, 1.85, t), b = Math.sin(c * 1.9) * ease(SLAP + .4, SLAP + 1, t); seat(a);
  p.hips.set(0, lerp(.2, .56, up), lerp(.75, 0, up)); p.pitch = lerp(-1.5, -.04, up); p.haste = 1.1; if (hit >= 0 && hit - a.dt < 0) { rig.slap(1.5); rig.jolt(-1); } p.deep += .025 * b; p.bend += .02 * b; p.stretch = 1 + .014 * b;
  if (t < SLAP) { const left = SLAP - t; _a.set(LOW.x, LOW.y, LOW.z); const was = a.left; a.left = left; if (up > .4) for (const S of SIDES) { falls(a, S, ON.round, ON.up, _a, .17); p.hand[S].hz = 2.6; } a.left = was; p.brow = -.4; p.jaw = .3 * up; }
  else for (const S of SIDES) { pats(a, S, ON.round + .2 * once, ON.up + .2 * once, .7 * once * (1 - .6 * down)); }
  if (t <= SLAP + .15) return;
  // (he waits for it; he looks for it; he looks at what should have brought it)
  const wait = clamp((t - SLAP - .15) / .5, 0, 1), s = t > SULKS.after ? (t - SULKS.after) % SULKS.every : -1, pokes = (at: number): boolean => s < 0 ? t > 2.6 && t < 3.6 : s > at && s < at + 1,
    looks = s < 0 ? t > 1.6 && t < SULKS.after : s > 2.9 && s < 4.9; p.brow = .8; p.worry = .8 * down; p.lids = .05; p.jaw = .15 + .15 * wait; p.look = 1.2;
  if (t < 1.6) a.there(_a.set(6 * Math.sin(t * 6), 1.5, 14), p.gaze); else if (looks) { rig.onBelly(0, 0, 0, _b, _n); p.gaze.copy(_b); p.nod = .3 * down; } else { p.brow = .9; p.nod = -.1; }
  if (pokes(3.5)) { const l = put(p.hand.l, 'belly', .12, .05, 0); l.gap = .05 + .12 * Math.max(0, Math.sin((s < 0 ? t - 2.6 : s - 3.5) * 13)); l.aim.set(-.7, .1, -.5); l.fist = .95; l.count = 1; }
  if (s < 0) return;
  // The sigh: all of him goes up with it, and further down after it than he was.
  const in_ = ease(1, 1.75, s) * (1 - ease(1.8, 2.2, s)), out = ease(1.8, 2.2, s) * (1 - ease(2.4, 3.2, s)); p.stretch += .06 * in_ - .05 * out; p.deep += .05 * in_ - .05 * out; p.bend += .14 * out - .06 * in_; p.puff = .5 * out; p.jaw = .15 + .3 * out; p.lids = lerp(.12, .6, out); p.brow = lerp(.6, .2, in_); p.wilt = .3 * out;
  if (s < 2.6) a.there(_a.set(9 * Math.sin(s * 1.1 - .4), 1, 16), p.gaze); p.tilt = .12 * Math.sin(c * .7);
};

export const SEATED = { heap, wake, sit, sitUp, sitBoom, throne, lobUp, lob, peek, dropped, thud, marooned } satisfies Partial<Record<KingAct, Act>>;
