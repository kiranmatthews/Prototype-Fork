import * as THREE from 'three';
import { clamp, type Act, type Stage } from './tideActsKit';
import { AFLOAT } from './tideActsAfloat';
import { LEAPING } from './tideActsLeap';
import { SEATED, perched, seat } from './tideActsSeat';
import { AWAY, WITH_STAFF, lies } from './tideActsStaff';
import { STANDING, carries, laughs } from './tideActsStand';
import { stand, wrap, type KingRig } from './tideKingRig';
import { ACT } from './tideTimes';
import type { KingAct, KingState, TideScene } from './tideTypes';

// HOW THE KING ACTS. The fight says what he is doing and since when; what that looks like is said here, once a step, as a pose
// for his rig (tideKingRig.ts): where the hands go, how the back bends, what his face makes of it. He is vain, lazy and a big
// baby, and everything he does shows it.
//
// An act is a function of the time that has gone by in it. What has to happen at a moment (a palm on his belly, his staff on a
// stool) is worked out back from the end of the act before, for a blow lands as its own act begins. Everything else is only a
// place to be: the springs in the rig do the ways between, and any act may be broken off for any other.

/** His staff thrown out of the log it was stuck in: how long it is in the air (s), and how high it goes (m). */
const TOSS = { time: .8, up: 5.6 };
/** So deep under water nothing is seen of him (m). */
const DEEP = 3;
/** Where he carries it: so far from its butt (m). */
const HOLD = 2.7;
/** What lands as it begins, and what it is the end of: then nothing is held back in that step. */
const BLOWS: Partial<Record<KingAct, KingAct>> = { slam: 'slamUp', sweep: 'sweepUp', boom: 'boomUp', sitBoom: 'sitUp', floatBoom: 'floatUp', pat: 'pat', lob: 'lobUp', land: 'leap', thud: 'dropped' };
/** He laughs as he is: standing, or where he sits. */
const laugh: Act = a => {
  const { p, k, rests } = a; if (rests === 'feet') { carries(a); p.hips.y = 1.86; p.pitch = -.05; } else if (k.at.y > 6) perched(a); else seat(a);
  laughs(a);
};
/** All of them. One that nobody has written does not compile. */
const ACTS: Readonly<Record<KingAct, Act>> = { ...STANDING, ...WITH_STAFF, ...LEAPING, ...SEATED, ...AFLOAT, laugh };

export class KingActor {
  private serial = -1; private yaw = 0; private last: KingAct = 'idle';
  // His staff, when it comes back to him by itself: how long it has been on its way, and where it set out from.
  private held: KingState['staff'] = 'hand'; private toss = TOSS.time; private readonly from = new THREE.Vector3(); private pitch = 0; private bearing = 0;
  private readonly stage: Stage;
  constructor(readonly rig: KingRig) {
    this.stage = { rig, p: rig.pose, t: 0, left: 1, u: 0, dt: 1 / 60, began: false, prev: 'idle', clock: 0, armed: true, rests: 'feet', turning: 0, wetness: 0, beaten: 0, blow: false, stands: undefined, adrift: 0, lay: { butt: new THREE.Vector3(), pitch: 0, yaw: 0 }, k: null!, scene: null!,
      here: (p, out) => out.copy(p).sub(this.stage.k.at).applyAxisAngle(_Y, -this.yaw), there: (p, out) => out.copy(p).applyAxisAngle(_Y, this.yaw).add(this.stage.k.at) };
  }

  /** The tide has his staff, and has not got out of sight with it yet. */
  get adrift(): boolean { return this.stage.adrift < AWAY; }

  /** `first`: a cut. He is as the scene says, and nothing led up to it. It says whether it was one. */
  step(dt: number, scene: TideScene, first: boolean): boolean {
    const { stage: a, rig } = this, k = scene.king, p = stand(rig.pose);
    a.k = k; a.scene = scene; a.dt = dt; a.began = first || k.serial !== this.serial; a.t = k.t; a.left = Math.max(0, k.span - k.t); a.u = clamp(k.t / Math.max(.05, k.span), 0, 1);
    this.serial = k.serial; if (first) { this.yaw = k.yaw; a.clock = a.turning = a.wetness = a.beaten = 0; a.adrift = AWAY; a.stands = undefined; a.prev = this.last = k.act; } if (a.began) a.prev = this.last; a.clock += dt; a.turning += (wrap(k.yaw - this.yaw) / dt - a.turning) * .3; this.yaw = k.yaw;
    if (a.began) this.lay(); if (first) this.toss = TOSS.time; else if (this.held === 'wedged' && k.staff === 'hand' && k.act !== 'freed') this.thrown(); this.held = k.staff;
    a.armed = k.staff === 'hand' && this.toss >= TOSS.time; if (a.armed) a.stands = undefined; p.gaze.copy(k.look); rig.fresh = a.began; if (a.began) a.blow = !first && BLOWS[k.act] === a.prev; rig.lands = rig.strike = a.began && a.blow; rig.stamp = rig.strike && (k.act === 'land' || k.act === 'thud'); lies(a);
    if (k.act !== 'laugh') a.rests = k.act === 'thud' && k.count < 2 ? 'feet' : ACT[k.act].rests; // (he laughs as he is)
    ACTS[k.act](a); if (this.toss < TOSS.time) this.comes(dt);
    rig.hold = k.open === 'no' ? null : k.open; rig.holdAt.copy(k.openAt);
    // (down there he turns over, and nobody sees how)
    const cut = first || (a.began && k.act === 'afloat' && scene.water.level - k.at.y > DEEP);
    this.footing(scene); if (cut) rig.cut(k.at, k.yaw); else rig.step(dt, k.at, k.yaw);
    this.last = k.act; return cut;
  }

  /** His staff as an act finds it. */
  private lay(): void {
    const { rig: { staff }, stage: { lay, here } } = this; here(staff.butt, lay.butt); _on.set(0, 1, 0).applyQuaternion(staff.turn).applyAxisAngle(_Y, -this.yaw); lay.pitch = Math.asin(THREE.MathUtils.clamp(_on.y, -1, 1)); lay.yaw = Math.atan2(_on.x, _on.z);
  }
  /** He has not pulled it out: he has been spun off it, and the log comes up like a cork and throws it. */
  private thrown(): void { const { rig } = this, on = rig.head(_on).sub(rig.staff.butt).normalize(); this.toss = 0; rig.onStaff(HOLD, this.from); this.pitch = Math.asin(on.y); this.bearing = Math.atan2(on.x, on.z); }
  /** Over it goes, its head up first, and down on its end beside him, where he would have it. */
  private comes(dt: number): void {
    const { rig, stage: a } = this, { staff } = rig.pose, u = Math.min(1, (this.toss += dt) / TOSS.time), to = a.there(staff.at, _on);
    staff.stuck = staff.flies = true; staff.along = HOLD; staff.at.lerpVectors(this.from, to, u).y += 4 * TOSS.up * u * (1 - u); staff.pitch = this.pitch + (staff.pitch - this.pitch) * u; staff.yaw = this.bearing; staff.hz = 9; if (u >= 1) rig.twang(1);
  }

  /** The stool he stands on may lean. */
  private footing(scene: TideScene): void {
    const { at } = scene.king, { slope } = this.rig; slope.set(0, 0);
    for (const s of scene.stools) if (s.state === 'whole' && Math.abs(s.at.y - at.y) < .3 && Math.hypot(s.at.x - at.x, s.at.z - at.z) < .6) slope.set(Math.tan(s.tiltZ), -Math.tan(s.tiltX));
  }
}
const _Y = new THREE.Vector3(0, 1, 0), _on = new THREE.Vector3();
