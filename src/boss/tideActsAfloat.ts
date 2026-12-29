import * as THREE from 'three';
import { drive, ease, hump, lerp, put, settle, type Act, type Stage } from './tideActsKit';
import { drums, ON, pats, winds } from './tideActsStand';
import { SIDES } from './tideKingRig';
import type { KingAct } from './tideTypes';

// Off his rock and into the race; and on his back in it, where he is everybody's drum.

/** On his face, as flat as he can make himself. He did not mean to. */
const topple: Act = a => {
  const { p, t, u, k, scene } = a, over = ease(.04, .5, u), star = ease(.3, .66, u), wheel = (1 - star) * Math.sin(t * 21), splat = k.at.y < scene.water.level + .1 && u > .6 ? 1 : 0;
  p.hips.set(0, lerp(.7, 1.72, over), lerp(.1, -.72, over)); p.pitch = lerp(.1, 1.46, over); p.bend = lerp(.35, -.2, over); p.stretch = 1 + .1 * star - .16 * splat; p.nod = lerp(.1, -.72, over); p.look = .3; p.gaze.copy(k.target);
  p.roll = .12 * wheel; p.brow = 1; p.worry = .9; p.lids = splat; p.jaw = 1.15; p.squint = splat; p.wilt = .4; p.haste = 1.35; p.deep = 1.08 - .4 * splat; p.wide = 1 + .26 * splat; p.tall = 1.04 + .1 * splat;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, q = t * 21 + (s > 0 ? 0 : Math.PI), h = put(p.hand[S], 'free', lerp(1.9, 2.75, star) * s, lerp(2.9 + 1.2 * Math.sin(q), 2.15 + .2 * Math.sin(t * 17 + s), star), lerp(.6 + 1.1 * Math.cos(q), 1.95, star)),
      f = p.foot[S]; h.aim.set(lerp(.4, .85, star) * s, .3, lerp(.4, .45, star)); h.back.set(0, 1, -.2); h.elbow.set(.6 * s, .4, -.5); h.fist = 0; h.hz = 3.4;
    f.on = 'air'; f.at.set(lerp(.9, 1.05, over) * s, lerp(.1, 2.0, over) + .28 * Math.sin(t * 19 + 2 * s) * star, lerp(1.5, -2.3, over)); f.pitch = lerp(-.8, 1.5, over); f.yaw = .3 * s; f.knee.set(.5 * s, lerp(1, -1, over), lerp(.2, .3, over));
  }
};

/** On his back, his middle on the waterline and his navel as high as it goes. All four in the air, and none of them any use. `lively`: how hard he tries. */
function lies(a: Stage, lively: number): void {
  const { p, clock: c } = a, w = c * 7.4 * (.75 + .25 * lively); p.low = -9; p.hips.set(0, -.22, .66); p.pitch = -1.5; p.bend = .14; p.deep = .93; p.wide = 1.1; p.tall = 1.05; p.rock = .11 * Math.sin(c * 1.9) + .03 * Math.sin(w);
  p.yaw = .05 * Math.sin(c * .9); p.nod = .42; p.look = .35; p.brow = .8; p.worry = .8; p.lids = .06; p.jaw = .3 + .18 * Math.sin(c * 5.3); p.puff = .25 * Math.max(0, Math.sin(c * 2.6)); p.wilt = .55; p.haste = 1.1;
  for (const S of SIDES) {
    const s = S === 'l' ? 1 : -1, q = w + (s > 0 ? 0 : 2.3), h = put(p.hand[S], 'free', (2.05 + .32 * Math.cos(q) * lively) * s, 1.25 + .72 * Math.sin(q) * lively, -1.75 + .4 * Math.cos(q * .7) * lively), f = p.foot[S],
      g = w * .94 + (s > 0 ? 1.4 : 4.4); h.aim.set(.35 * s, .9, -.1 + .3 * Math.cos(q)); h.back.set(.4 * s, 0, -.9); h.elbow.set(.7 * s, -.5, -.3); h.fist = .06; h.hz = 3;
    f.on = 'air'; f.at.set((.95 + .1 * Math.cos(g)) * s, .35 + .42 * Math.sin(g) * lively, 2.15 + .3 * Math.cos(g) * lively); f.pitch = -.9 + .25 * Math.cos(g); f.yaw = .3 * s; f.toes = .25 * Math.sin(g * 1.7); f.knee.set(.55 * s, 1, .25);
  }
}
const afloat: Act = a => { const { t, k, scene, p } = a; lies(a, .55 + .45 * ease(.2, 1, t)); if (scene.water.level - k.at.y > .4) { p.jaw = .1; p.puff = 1; p.lids = .8; } };
/** Up with both arms; it is for his tide, and he can still do that. */
const OVER = new THREE.Vector3(1.5, 3.75, -.75);
const floatUp: Act = a => { const { p } = a; lies(a, .5); const { x, y, z } = p.hips, { bend, wide } = p; winds(a, OVER, .9); p.hips.set(x, y, z); p.pitch = -1.5; p.bend = bend + p.bend * .4; p.wide = wide; p.nod = .42 + p.nod * .5; p.deep = .96; };
const floatBoom: Act = a => { const { p } = a; lies(a, .5); const { x, y, z } = p.hips, { wide } = p; drums(a, .3, 1.4); p.hips.set(x, y, z); p.pitch = -1.5; p.wide = wide; p.deep = .95; p.nod = .5; for (const S of SIDES) p.foot[S].at.y += .35 * hump(0, .4, a.t); };
/** Somebody has come down on it. It gives, he folds up round it, and it throws them off again; harder each time. */
const bounced: Act = a => {
  const { p, t, k, rig } = a, n = k.count, hit = Math.exp(-t * 7), open = settle(.05, .3, t); if (a.began) { rig.slap(3.4 + .5 * n); rig.jolt(-2 - .4 * n); } lies(a, .3 + .7 * open); a.clock += a.dt * 1.2;
  p.bend = .14 + .5 * hit; p.nod = .4 + .2 * hit - .3 * hump(.12, .6, t); p.brow = 1; p.lids = 0; p.worry = .5; p.jaw = 1.1 * Math.max(hit, 1 - ease(.5, .9, t)); p.wide = 1.1 + .16 * hit; p.haste = 2; p.dizzy = n > 1 ? ease(.3, .6, t) : 0; p.wilt = .8;
  for (const S of SIDES) { const s = S === 'l' ? 1 : -1, h = p.hand[S], f = p.foot[S]; h.at.lerp(_v.set(1.5 * s, 2.9, -1.2), hit); h.aim.lerp(_v.set(.2 * s, 1, .1), hit); h.fist = 0; h.hz = 4.6; f.at.lerp(_v.set(1.15 * s, 1.7, 1.5), hit); }
};
/** The sea goes home and takes him along. He is still telling it not to. */
const swept: Act = a => {
  const { p, t } = a; lies(a, 1); p.spin = 2.3 * ease(0, 2.2, t); p.rock = .22 * Math.sin(t * 5); p.brow = -.8; p.worry = .3; p.jaw = .9; p.nod = .55; p.haste = 1.4;
  for (const S of SIDES) { const s = S === 'l' ? 1 : -1, x = (t * 3.4 + (s > 0 ? 0 : .5)) % 1, off = x < .6 ? settle(0, .5, x) : 1 - drive(.6, 1, x, 1.6); if (x < a.dt * 3.4) a.rig.slap(.7); pats(a, S, ON.round, ON.up, .95 * off); p.hand[S].hz = 6; }
};
const _v = new THREE.Vector3();

export const AFLOAT: Partial<Record<KingAct, Act>> = { topple, afloat, floatUp, floatBoom, bounced, swept };
