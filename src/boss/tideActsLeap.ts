import * as THREE from 'three';
import { drive, ease, hump, lerp, put, type Act, type Stage } from './tideActsKit';
import { perched } from './tideActsSeat';
import { carries } from './tideActsStand';
import { SIDES } from './tideKingRig';
import type { KingAct } from './tideTypes';

// Down on them himself: gathered, in the air, down, and out of breath. And into the water, when what he stood on has gone.

/** A bath tub's worth of him on two short legs. */
const crouch: Act = a => {
  const { p, t, k, left, u } = a, down = ease(0, .5, u), hold = ease(.45, .6, u), go = drive(-.14, 0, -left, 1.7), shake = Math.sin(t * 52) * .012 * hold * (1 - go); carries(a); if (left < .14) a.rig.strike = true;
  p.hips.set(shake * 2, lerp(lerp(1.9, 1.02, down), 2.12, go), lerp(-.05, -.42, down) * (1 - go)); p.pitch = .3 * down * (1 - go) + .08 * go; p.bend = .42 * down * (1 - go) - .1 * go; p.stretch = lerp(1 - .12 * down, 1.12, go); p.nod = -.5 * down * (1 - go) - .1 * go; p.sway = shake * 2;
  p.wide = 1 + .13 * down * (1 - go) - .06 * go; p.deep = 1 + .06 * down * (1 - go); p.tall = 1 - .09 * down * (1 - go) + .1 * go; p.puff = .95 * hold * (1 - go); p.brow = -.95; p.lids = .18; p.squint = .55 * hold; p.jaw = -.05 + .7 * go;
  p.wilt = -.16 * hold; p.haste = 1.2 + .9 * go; p.gaze.copy(k.target).y += .6 * (1 - go);
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', lerp(1.55, 1.25, go) * s, lerp(1.45, 5.6, go), lerp(-1.35, .9, go) + 1.4 * hump(0, 1, go)); h.aim.set(.1 * s, lerp(-.55, .8, go), lerp(-.8, .5, go));
    h.back.set(.3 * s, lerp(.8, .3, go), lerp(-.5, -.8, go)); h.elbow.set(.8 * s, lerp(.35, -.4, go), -.6); h.fist = lerp(.75, .1, go); h.hz = 2.6 + 2 * go;
    p.foot[S].at.set(.92 * s, 0, .02); p.foot[S].yaw = .42 * s; p.foot[S].knee.set(.75 * s, .15, 1); p.foot[S].pitch = .55 * go;
  }
};

/** Up, long; at the top of it a ball, his knees in his arms and a look at the lens; and down with all he has. */
const leap: Act = a => {
  const { p, u, k } = a, tuck = ease(.14, .34, u) * (1 - ease(.62, .8, u)), open = ease(.62, .84, u), high = k.target.y > 6, show = ease(.32, .4, u) * (1 - ease(.54, .62, u)); if (high && u > .6) perched(a); const { x, y, z } = p.hips, sat = p.pitch;
  p.hips.set(0, lerp(lerp(2.1, 1.1, tuck), 1.86, open * (1 - tuck)), lerp(0, -.18, tuck)); p.pitch = lerp(.1, -.34, tuck) - .1 * open; p.bend = lerp(-.2, .62, tuck) - .05 * open; p.stretch = lerp(1.1, .9, tuck) + .06 * open;
  p.nod = lerp(-.15, .12, tuck) - .25 * open; if (high) { const k2 = ease(.7, .98, u); p.hips.set(x, lerp(p.hips.y, y, k2), lerp(p.hips.z, z, k2)); p.pitch = lerp(p.pitch, sat, k2); }
  p.tall = 1 + .06 * (1 - tuck); p.deep = 1 - .04 * tuck; p.puff = .95 * tuck; p.brow = lerp(-.4, .7, tuck) - 1.2 * open * (1 - tuck); p.lids = .12 + .1 * tuck; p.jaw = .75 * (1 - ease(0, .2, u)) + .9 * open * (1 - tuck); p.haste = 1.35; p.wilt = .25 * open;
  // (he knows where the lens is)
  if (show > .4) { p.gaze.copy(k.at); p.gaze.y += 14; p.gaze.z += 26; p.look = 1.15; p.nod = -.2; } else p.gaze.copy(k.target);
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, f = p.foot[S], h = p.hand[S]; f.on = 'air';
    if (!high || u < .66) { f.at.set(lerp(.7, .5, tuck) * s, lerp(-.1, .92, tuck) * (1 - open * .8), lerp(-.35, 1.2, tuck) * (1 - open)); f.pitch = lerp(.75, .1, tuck) * (1 - open) + .12 * open; f.yaw = .2 * s; f.knee.set(.65 * s, lerp(.1, .9, tuck), 1); }
    // Arms round his knees; then flung up in good time, to bring all of him down with them.
    if (tuck > .3 && u < .58) { put(h, 'free', .7 * s, 2.05, 1.75); h.aim.set(-.85 * s, -.1, .25); h.back.set(.2 * s, .2, 1); h.elbow.set(s, .1, -.1); h.fist = .55; h.hz = 3.2; }
    else { put(h, 'free', lerp(1.25, 2.0, open) * s, lerp(5.7, 5.5, open), lerp(.3, .1, open)); h.aim.set(.3 * s, .95, 0); h.back.set(.2 * s, .1, -1); h.elbow.set(s, -.1, -.2); h.fist = .1 + .7 * open; h.hz = 2.8; }
  }
};

/** Where his hips are then (his own space). */
const DOWN = { y: 1, z: -1.25 } as const;
/** What he looks like with all his breath gone: down on his backside at the back of a stool that has gone under with him, his legs before him, his arms anywhere, and his
 * chin on his chest, so that the top of his head is there for whoever is over him. 0..1. */
function slumps(a: Stage, k: number): void {
  const { p, clock: c } = a, w = Math.sin(c * 2.1), v = Math.cos(c * 1.37), to = (x: number, y: number): number => lerp(x, y, k); p.low = to(p.low, .5);
  p.hips.set(.06 * w * k, to(p.hips.y, DOWN.y), to(p.hips.z, DOWN.z)); p.pitch = to(p.pitch, .02); p.bend = to(p.bend, .16); p.sway = to(p.sway, .05 * v); p.roll = to(p.roll, .05 * w); p.nod = to(p.nod, .42 + .05 * v);
  p.tilt = to(p.tilt, .16 * w); p.wilt = to(p.wilt, 1); p.look = to(p.look, .1); p.dizzy = to(p.dizzy, .85); p.lids = to(p.lids, .42); p.worry = to(p.worry, .9); p.brow = to(p.brow, .2); p.squint = to(p.squint, 0); p.wide = to(p.wide, 1.05);
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, h = p.hand[S], f = p.foot[S]; put(h, 'free', to(h.at.x, (1.95 + .05 * w * s) * s), to(h.at.y, .36), to(h.at.z, .1 + .06 * v * s)); h.aim.lerp(_v.set(.5 * s, -.25, .8), k); h.back.lerp(_v.set(.35 * s, 1, 0), k); h.elbow.set(.9 * s, .1, -.5); h.fist = to(h.fist, .22);
    if (k > .02) { f.on = 'air'; f.at.set(to(.95, .95) * s, to(0, -.05), to(.12, .75)); f.yaw = .42 * s; f.pitch = -1.05 * k; f.knee.set(.55 * s, to(.3, 1), .4); }
  }
}
const _v = new THREE.Vector3();
const land: Act = a => {
  const { p, t, k, rig } = a, hit = Math.exp(-t * 9), last = k.count === 0; if (a.began) { rig.jolt(-4.5); rig.slap(1.7); }
  p.hips.set(0, 1.08 + .2 * ease(.1, .3, t), -.3); p.pitch = .22; p.bend = .26 + .3 * hit; p.stretch = 1 - .24 * hit; p.wide = 1.06 + .2 * hit; p.tall = 1 - .16 * hit; p.skull = 1 - .14 * hit; p.nod = -.1 + .3 * hit;
  p.jaw = .35 + .6 * hit; p.lids = .1 + .6 * hit; p.squint = hit; p.brow = -.6; p.wilt = .55 * hit; p.haste = 2;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', lerp(1.75, 2.35, hit) * s, 1.75 + 1.7 * hump(-.08, .3, t), .25); h.aim.set(.75 * s, .5 - 1.2 * ease(.06, .26, t), .2); h.back.set(.1 * s, .8, -.3);
    h.fist = .05; h.hz = 4; p.foot[S].at.set(.95 * s, 0, .12); p.foot[S].yaw = .42 * s; p.foot[S].knee.set(.8 * s, .3, 1);
  }
  // (after the last of them his legs will not have him any more)
  if (last) slumps(a, ease(.05, .2, t)); a.clock = last ? 0 : a.clock;
};
/** He breathes out at these: the voice does too. */
const winded: Act = a => {
  const { p, t } = a; slumps(a, 1); const s = ((t - .5) % 1.15 + 1.15) % 1.15, out = t < .3 ? 1 : s < .5 ? ease(0, .4, s) : 1 - ease(.55, 1.1, s);
  p.stretch = 1.03 - .07 * out; p.deep = 1.06 - .13 * out; p.wide = 1.07 - .05 * out; p.jaw = .35 + .42 * out; p.puff = .55 * out * (1 - ease(.25, .5, s)); p.bend += .06 * out; p.haste = .95;
};
/** Jumped on: his head goes down into his shoulders, and comes up out of them again. */
const crowned: Act = a => {
  const { p, t, rig } = a, hit = Math.exp(-t * 11), up = hump(.1, .42, t), reel = ease(.34, .6, t), w = Math.sin(t * 9.4); if (a.began) { rig.jolt(-3.6); rig.slap(1.2); }
  slumps(a, 1); p.look = 0; p.hips.set(.1 * w * reel, DOWN.y + .2 * up, DOWN.z + .25 * reel); p.pitch = -.06 * up; p.bend = .16 + .3 * hit - .32 * up; p.nod = lerp(.42, .05, ease(.04, .2, t)) - .3 * up;
  p.stretch = 1 - .26 * hit + .16 * up; p.skull = 1 - .42 * hit + .22 * up; p.neck = 1 - .85 * hit + .7 * up; p.wide = 1.05 + .2 * hit; p.sway = .16 * w * reel; p.tilt = .3 * w * reel; p.wilt = lerp(1, .35, ease(.1, .5, t));
  p.lids = lerp(.02, .4, reel); p.brow = 1 - .6 * reel; p.worry = .8; p.jaw = lerp(1.15, .45, reel); p.dizzy = ease(.2, .5, t); p.puff = 0; p.haste = 1.9;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', lerp(2.05, 2.15, reel) * s, lerp(2.4 - 1.2 * hit, 1.7 + .5 * w * s, reel), .3), f = p.foot[S]; h.aim.set(.8 * s, .5 + .3 * w * s * reel, .1);
    h.back.set(0, .9, -.3); h.fist = 0; h.hz = 3.4; f.at.y += .65 * hump(0, .5, t); f.at.z += .2 * hump(0, .5, t);
  }
};

/** He cannot swim. It is not deep, but nobody has told him. */
const flounder: Act = a => {
  const { p, t, u, k } = a, out = ease(.7, .84, u), stay = Math.hypot(k.target.x - k.from.x, k.target.z - k.from.z) < 1, w = t * 15.5, sink = hump(0, .34, t); a.rig.walks = true;
  p.hips.set(.12 * Math.sin(w * .5), 1.02 - .5 * sink + .1 * Math.sin(w), -.35); p.pitch = .42; p.roll = .12 * Math.sin(w * .5); p.bend = -.12; p.twist = .22 * Math.sin(w); p.nod = -.52; p.look = .5; p.gaze.copy(k.target).y += 2;
  p.brow = 1; p.worry = 1; p.lids = 0; p.jaw = .75 + .35 * Math.sin(w * .8); p.puff = .8 * Math.max(0, Math.sin(w * .4)); p.haste = 1.7; p.wilt = .3; p.neck = 1.25; p.tall = 1.08;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, q = w + (s > 0 ? 0 : Math.PI), h = put(p.hand[S], 'free', (1.35 + .3 * Math.sin(q)) * s, 2.75 + 1.25 * Math.sin(q), 1.55 + .85 * Math.cos(q)), f = p.foot[S];
    h.aim.set(.2 * s, .3 + .7 * Math.cos(q + .6), .75); h.back.set(.2 * s, .85, -.35); h.elbow.set(s, .15, -.3); h.fist = .05; h.hz = 3.6; f.on = 'air'; f.at.set(.6 * s, .25 + .3 * Math.sin(q), -.2 - .5 * Math.cos(q)); f.pitch = .5;
  }
  // Out of it, up on to the next one, all knees and elbows.
  if (out > 0 && !stay) {
    const down = ease(.9, 1, u); p.hips.set(0, lerp(1.2, 1.12, down), -.3); p.pitch = .3; p.bend = .5 * out; p.twist = 0; p.roll = 0; p.nod = -.4;
    for (const S of SIDES) {
      const s = S === 'l' ? 1 : -1, h = put(p.hand[S], 'free', 1.9 * s, lerp(3.6, 1.7, down), .9); h.aim.set(.6 * s, .2 - .6 * down, .5); h.fist = 0; h.hz = 3;
      p.foot[S].at.set(.9 * s, lerp(.4, 0, down), .2 * (1 - down)); p.foot[S].pitch = .3 * (1 - down); if (u > .985) p.foot[S].on = 'ground';
    }
    p.jaw = .5; p.puff = .5;
  }
};

export const LEAPING = { crouch, leap, land, winded, crowned, flounder } satisfies Partial<Record<KingAct, Act>>;
