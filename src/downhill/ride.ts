import { clamp, mix, smooth } from './course';

/** The tuck and the slide are shared with the free board at speed. Only a road supplies bends,
 * grip at the edges and automatic following. Metres, seconds, m/s and m/s².
 *
 * Three things a rider can be: up on the board (room to lean, the wind holds him back), folded in a
 * tuck (hardly any wind, hardly any lean: in a hard bend the wheels let go) or thrown sideways in a
 * slide (the most hold there is, and it burns speed). A road is a string of choices between them. */
export const DOWNHILL = Object.freeze({
  /** Between these speeds the ordinary board handling hands over to the road's. */
  blend: [6, 10] as const,
  /** Metres a second gained each second on a road falling one metre per metre. */
  pull: 28.45,
  /** Air resistance, for each (m/s)²: up on the board, and tucked. */
  wind: [.0068, .0028] as const,
  /** Sideways grip: up, and tucked. A bend asking for more than this takes him wide. */
  hold: [9, 6.4] as const,
  /** What is left of a tuck's grip in a hard bend: it begins to go at the first number, and at the second only the
   * third remains. */
  letGo: [5, 9, 3.2] as const,
  /** Full lock: up, tucked, sliding. */
  lock: [9.4, 6.2, 9.5] as const,
  /** How much of a bend he follows with nothing held: up, tucked, sliding. */
  follow: [.82, .70, .95] as const,
  /** How soon a sideways drift dies: rolling, sliding. */
  settle: [1.5, 2.2] as const,
  slideHold: 15,
  /** What a slide costs: so much a second, and so much more for every m/s. */
  scrub: [1.2, .30] as const,
  /** And a second or two into one held on, at least this much a second, on any hill. */
  stop: 4,
  /** Over the finish line he throws it across the road for good: this much a second, and then so long at a stand before
   * anything takes him away. */
  halt: 24,
  stand: .35,
  /** Leaning hard costs a little. */
  leanCost: .5,
  /** A brake let go of sooner than this was a tap: the slide runs on to `flick` and pulls the line in, for this much
   * of what a slide costs. The light touch is the cheap one. */
  tap: .24,
  flick: .40,
  light: .25,
  tighten: 8,
  /** Near the edge the wheels bite harder for someone sliding, or up on the board and steering back in. */
  edgeZone: [1.5, 3.3] as const,
  edgeBite: [7.5, 3.75] as const,
  /** Seconds to throw the board out, and to bring it back. */
  throwTime: .58,
  returnTime: .46,
  tuckIn: 4.5,
  tuckOut: 3.4,
  /** The slide begins above this speed. Below it a brake is only a brake. */
  slideFrom: 8.5,
  slideUntil: 6.5,
  /** Put back on the road after a fall he is already rolling this fast. */
  again: 14,
});

export interface DownhillControls {
  /** -1 left .. 1 right. */
  steer: number;
  /** 0 up .. 1 folded right down. */
  tuck: number;
  /** Any of the board's brakes. */
  brake: boolean;
}

/** Where he is and what the road is doing under him. */
export interface DownhillPlace {
  /** Along his own heading. */
  readonly speed: number;
  /** Across the road, + to the right. */
  readonly drift: number;
  /** Metres to the right of the middle. */
  readonly u: number;
  /** Half the road's width. */
  readonly halfWidth: number;
  /** The bend so many metres further on, 1/m, + to the right. */
  bend(ahead: number): number;
  /** Metres down per metre along, the way he is heading. */
  readonly slope: number;
  /** 0..1, see DownhillRoad.forgiven. */
  readonly forgiven: number;
}

export interface DownhillPush {
  /** How fast his heading turns, rad/s, + to the right. */
  turn: number;
  /** m/s². */
  gain: number;
}

/** The half road the edge distances above were measured on. A wider road is felt the same from its own edge. */
const MEASURED_HALF = 3.75;

export class DownhillRide {
  /** 0 up on the board .. 1 folded in the tuck. */
  tuck = 0;
  /** 0 rolling .. 1 fully across the road. */
  depth = 0;
  /** The hand that is down: 1 right, -1 left. Kept while a slide comes back. */
  side: 1 | -1 = 1;
  /** Seconds this slide has been held or has run on. 0 when there is none. */
  slideTime = 0;
  /** 0 rolling easily .. 1 about to slip. The pose, the camera and the sound all show it. */
  strain = 0;
  /** The force across the board right now, m/s², + to the right: what he leans against. */
  across = 0;
  /** A slide is being asked for or still running on. */
  sliding = false;
  private phase = 0;
  private braked = false;
  private flick = 0;
  /** This slide was only a tap of the brake. */
  private tapped = false;
  private lastSteer: 1 | -1 = 1;
  private readonly push: DownhillPush = { turn: 0, gain: 0 };

  reset(): void {
    this.tuck = this.depth = this.slideTime = this.strain = this.across = this.phase = this.flick = 0;
    this.sliding = this.braked = this.tapped = false;
    this.side = this.lastSteer = 1;
  }

  /** Off the road rules: in the air, on a rail, off the board. Whatever he was doing eases away. */
  release(dt: number): void {
    this.ease(dt, 0, false);
    this.strain = Math.max(0, this.strain - dt * 4);
    this.across *= Math.exp(-6 * dt);
    this.braked = false; this.flick = 0; this.slideTime = 0; this.sliding = false;
  }

  private ease(dt: number, tuck: number, slide: boolean): void {
    this.tuck += (tuck - this.tuck) * (1 - Math.exp(-(tuck > this.tuck ? DOWNHILL.tuckIn : DOWNHILL.tuckOut) * dt));
    this.phase = clamp(this.phase + (slide ? dt / DOWNHILL.throwTime : -dt / DOWNHILL.returnTime));
    // (the shoulders go first: for the first moment of a throw the board has not begun to turn)
    this.depth = smooth(.14, 1, this.phase);
  }

  /** What the wheels hold in a bend asking for `need`. Where he is forgiven they hold a tuck as they hold a slide. */
  private hold(need: number, forgiven: number): number {
    const [from, to, left] = DOWNHILL.letGo;
    const tucked = mix(mix(DOWNHILL.hold[1], left, smooth(from, to, Math.abs(need))), DOWNHILL.slideHold, forgiven);
    return mix(DOWNHILL.hold[0], tucked, this.tuck);
  }

  /** One brake gesture for both motors. The side is set at entry so steering back out
   * of a slide doesn't swap the planted hand. Only roads can suggest an upcoming bend. */
  gesture(dt: number, controls: DownhillControls, v: number, road?: DownhillPlace): void {
    const steer = clamp(controls.steer, -1, 1);
    if (Math.abs(steer) > .35) this.lastSteer = steer > 0 ? 1 : -1;

    // THE BRAKE IS THE SLIDE. Let go within `tap` seconds it was a flick, which runs on by itself and turns him in.
    // Held longer it takes the speed off.
    let slide = controls.brake && v > (this.sliding ? DOWNHILL.slideUntil : DOWNHILL.slideFrom);
    if (slide) {
      if (!this.sliding) {
        const bend = road?.bend(9) ?? 0;
        this.side = Math.abs(steer) > .35 ? (steer > 0 ? 1 : -1) : Math.abs(bend) > .004 ? (bend > 0 ? 1 : -1) : this.lastSteer;
        this.slideTime = 0; this.tapped = false;
      }
      if (!this.braked) this.tapped = false; // (held on after a tap it costs what a slide costs)
      this.braked = true;
    } else {
      if (this.braked && this.slideTime < DOWNHILL.tap && v > DOWNHILL.slideUntil) { this.flick = DOWNHILL.flick - this.slideTime; this.tapped = true; }
      this.braked = false;
      if (this.flick > 0) { this.flick -= dt; slide = v > DOWNHILL.slideUntil; }
    }
    this.sliding = slide;
    this.slideTime = slide ? this.slideTime + dt : 0;
    this.ease(dt, slide ? 0 : clamp(controls.tuck), slide);
  }

  /** How far into the brief turn-in impulse he is, and speed lost to dragging the wheels. */
  get bite(): number {
    return this.sliding && this.slideTime < DOWNHILL.flick
      ? smooth(0, .09, this.slideTime) * (1 - smooth(DOWNHILL.tap, DOWNHILL.flick, this.slideTime)) : 0;
  }

  scrub(speed: number): number {
    return this.depth * (DOWNHILL.scrub[0] + DOWNHILL.scrub[1] * speed) * (this.tapped ? DOWNHILL.light : 1);
  }

  step(dt: number, controls: DownhillControls, place: DownhillPlace): DownhillPush {
    const { speed: v } = place, steer = clamp(controls.steer, -1, 1);
    this.gesture(dt, controls, v, place);
    const d = this.depth, t = this.tuck, bend = place.bend(0), need = v * v * bend;
    const grip = mix(this.hold(need, place.forgiven), DOWNHILL.slideHold, d);
    let across = need * mix(mix(DOWNHILL.follow[0], DOWNHILL.follow[1], t), DOWNHILL.follow[2], d)
      + steer * mix(mix(DOWNHILL.lock[0], DOWNHILL.lock[1], t), DOWNHILL.lock[2], d)
      - place.drift * mix(DOWNHILL.settle[0], DOWNHILL.settle[1], d);
    across = clamp(across, -grip, grip);
    // a slide turns him in as it starts
    across += this.side * DOWNHILL.tighten * this.bite;
    // the edge helps whoever slides there, or stands up and steers for the middle
    const out = place.u < 0 ? -1 : 1, edge = Math.abs(place.u) - place.halfWidth + MEASURED_HALF;
    if (place.drift * out > -.4) {
      const carving = steer * out < -.2 ? mix(DOWNHILL.edgeBite[1], DOWNHILL.edgeBite[0] * place.forgiven, t) : 0;
      across -= out * smooth(DOWNHILL.edgeZone[0], DOWNHILL.edgeZone[1], edge) * Math.max(DOWNHILL.edgeBite[0] * d, carving);
    }
    this.across = across;

    // Read .6 s down the road, so that the shake comes while he can still do something. Where he is forgiven it comes
    // too, or he would learn nothing by it.
    let ahead = 0;
    for (const later of [0, .3, .6]) ahead = Math.max(ahead, v * v * Math.abs(place.bend(v * later)));
    const up = .6 * smooth(DOWNHILL.hold[0] * .85, DOWNHILL.hold[0] * 1.25, ahead);
    const down = smooth(DOWNHILL.letGo[0] * .8, DOWNHILL.letGo[1] * .85, ahead);
    this.strain = mix(up, down, t) * (1 - d);

    this.push.turn = across / Math.max(1, v);
    this.push.gain = DOWNHILL.pull * place.slope - mix(DOWNHILL.wind[0], DOWNHILL.wind[1], t) * v * v
      - this.scrub(v) - (Math.abs(across) > 5 ? DOWNHILL.leanCost : 0);
    return this.push;
  }
}
