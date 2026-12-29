import * as THREE from 'three';
import { clamp, Dice } from './gorgonKit';
import { HANDS, sideOf, v3, type Frame, type Hand } from './hankPoses';
import type { HankRig } from './hankRig';
import { Spring } from './utuKoala';

// HANK'S FACE: two buttons, two wisps of straw over them, a lid under each that comes up as a hen's does, and a mouth that is a tear in
// a sack. It has to be read from fifteen metres off, so there is very little of it and all of that goes a long way: what the brows
// do is what he feels, what the buttons do is what he has seen, and the mouth says how much.

const X = v3(1), Y = v3(0, 1), Z = v3(0, 0, 1), _d = v3(), _q = new THREE.Quaternion();
/** What is left of a brow that has gone; and how long it takes to go (s). */
const NONE = 1e-4, GOES = .12;

/** What is asked of it. */
export class Look {
  /** Each brow: in at the nose and out at the temple (1: in a rage, -1: pitiful); and how high it is (1: as high as it goes). */
  readonly slant: Record<Hand, number> = { l: 0, r: 0 }; readonly lift: Record<Hand, number> = { l: 0, r: 0 };
  /** How far his eyes are shut (0 wide, .3 as he is, 1 shut), and how far they stand out of his head. */
  readonly shut: Record<Hand, number> = { l: .25, r: .25 }; pop = 0;
  /** How wide his mouth is; how much that shakes with laughing, and how fast (Hz). */
  jaw = 0; ha = 0; haHz = 5.5;
  /** His buttons go round (turns a second), the one this way and the other that. */
  spin = 0;
  /** Where he looks, if that is not where his head is turned: so far to his left and so far down (rad); and how much that counts. */
  readonly aside = new THREE.Vector2(); own = 0;
  /** How quick all of it is (Hz). */
  hz = 6;
  set(slant: number, lift = 0, shut = .25, jaw = 0): this { this.slant.l = this.slant.r = slant; this.lift.l = this.lift.r = lift; this.shut.l = this.shut.r = shut; this.jaw = jaw; this.pop = this.ha = this.spin = this.own = 0; this.haHz = 5.5; this.hz = 6; this.aside.set(0, 0); return this; }
}

export class HankFace {
  readonly want = new Look();
  private readonly slant = { l: new Spring(), r: new Spring() }; private readonly lift = { l: new Spring(), r: new Spring() }; private readonly shut = { l: new Spring(.25), r: new Spring(.25) };
  private readonly jaw = new Spring(); private readonly gazeX = new Spring(); private readonly gazeY = new Spring(); private readonly pop = new Spring(); private readonly turned = { l: 0, r: 0 };
  /** How much of his left brow there is. */
  private brow = 1;
  private blink = 2; private time = 0; private readonly dice = new Dice(0x2d1); private fresh = true;
  constructor(private readonly rig: HankRig) {}

  cut(): void { this.fresh = true; this.time = 0; this.dice.reset(0x2d1); this.blink = 1.4; this.turned.l = this.turned.r = 0; }

  /** `at`: what his head is after (on the stage), `head`: where that is and how it is turned; `lost`: a brow goes with half of what was in it. */
  step(dt: number, at: THREE.Vector3 | null, head: Frame, lost: number, still: boolean): void {
    const { want: w, rig } = this, snap = this.fresh, go = (s: Spring, to: number, hz = w.hz, damping = .55): number => { if (snap) s.set(to); else s.step(to, hz, damping, dt); return s.x; }; this.fresh = false; this.time += dt;
    // The buttons are after what his head is after, and get there first.
    let gx = w.aside.x, gy = w.aside.y; if (at && w.own < 1) { const d = _d.copy(at).sub(head.p).applyQuaternion(_q.copy(head.q).conjugate()), l = Math.hypot(d.x, d.z), k = 1 - w.own; gx += (d.z > 0 ? Math.atan2(d.x, d.z) : Math.sign(d.x) * 1.2) * k; gy += -Math.atan2(d.y, l) * k; }
    this.brow = lost < 3 ? 1 : snap ? 0 : Math.max(0, this.brow - dt / GOES);
    const x = go(this.gazeX, clamp(gx, -.75, .75), 9, .7), y = go(this.gazeY, clamp(gy, -.6, .6), 9, .7), pop = go(this.pop, w.pop, 8, .35);
    if (!still && (this.blink -= dt) < -.11) this.blink = this.dice.range(1.1, 3.6); const blink = this.blink < 0 && w.shut.l < .8 && w.pop < .3 && !still ? 1 : 0;
    for (const h of HANDS) {
      const s = sideOf(h), eye = rig.bone(`eye_${h}`), re = rig.rest[rig.at(`eye_${h}`)], lid = rig.bone(`lid_${h}`), rl = rig.rest[rig.at(`lid_${h}`)], brow = rig.bone(`brow_${h}`), rb = rig.rest[rig.at(`brow_${h}`)];
      this.turned[h] += w.spin * s * dt * Math.PI * 2; if (!w.spin) this.turned[h] *= Math.exp(-dt * 7);
      // (sewn on to sacking, a button slides as well as turns)
      eye.position.copy(re.p); eye.position.x += x * .034; eye.position.y -= y * .03; eye.position.z += pop * .035;
      eye.quaternion.copy(re.q).multiply(_q.setFromAxisAngle(Z, x * .75)).multiply(_q.setFromAxisAngle(X, -y * .75)).multiply(_q.setFromAxisAngle(Y, this.turned[h] - s * x * .4));
      const shut = clamp(go(this.shut[h], Math.max(blink, w.shut[h]), blink ? 15 : w.hz * 1.4, .8), 0, 1.05); lid.position.copy(rl.p); lid.position.x += x * .02; lid.quaternion.copy(rl.q).multiply(_q.setFromAxisAngle(X, 1.5 * shut - .12));
      const slant = go(this.slant[h], w.slant[h]), lift = go(this.lift[h], w.lift[h]); brow.position.copy(rb.p); brow.position.y += lift * .075 - Math.max(0, slant) * .035 + Math.max(0, -slant) * .035 - blink * .008; brow.position.x += s * -.008 * Math.max(0, slant); brow.position.z += .008;
      brow.quaternion.copy(rb.q).multiply(_q.setFromAxisAngle(Z, s * slant * (slant > 0 ? .5 : .62))); rig.bone(`brow_vol_${h}`).scale.setScalar(h === 'l' ? Math.max(NONE, this.brow * (2 - this.brow)) : 1);
    }
    const ha = w.ha * Math.max(0, Math.sin(this.time * Math.PI * 2 * w.haHz)), open = clamp(go(this.jaw, w.jaw + ha, ha ? 16 : w.hz * 1.3, .5), -.04, 1.15), jaw = rig.bone('jaw'), rj = rig.rest[rig.at('jaw')]; jaw.position.copy(rj.p); jaw.position.y -= Math.max(0, open) * .03; jaw.quaternion.copy(rj.q).multiply(_q.setFromAxisAngle(X, open * .72));
  }
}
