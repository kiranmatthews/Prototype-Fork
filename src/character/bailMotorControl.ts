// Behaviour sees world-space measurements from the last solved substep. Its
// outputs are muscle targets and effort. Only the rigid-body solver moves bones.
export type FallDirection = 'forward' | 'back' | 'side' | 'air';
export type MotorState = 'balance' | 'flight' | 'brace' | 'roll' | 'rest';
export interface BodySense {
  age: number;
  supported: boolean;
  footLoad: number;
  bodyLoad: number;
  upperLoad: number;
  upright: number;
  speed: number;
  turning: number;
  height: number;
  timeToHit: number;
  outsideSupport: number;
  floorSpeed: number;
}
const saturate = (v: number) => Math.max(0, Math.min(1, v));

export class BailMotorControl {
  state: MotorState = 'balance';
  ready = false;
  canPush = false;
  quiet = 0;
  brace = 0;
  tuck = 0;
  extend = 0;
  step = 0;
  guard = 0;
  private fell = false;
  private wasFlying = false;

  reset(): void {
    this.state = 'balance';
    this.brace = this.tuck = this.extend = this.step = this.guard = this.quiet = 0;
    this.canPush = this.ready = this.wasFlying = this.fell = false;
  }

  evaluate(s: BodySense, dt: number): void {
    this.fell ||= s.bodyLoad > 0.045 || s.upright < 0.48;
    this.wasFlying ||= !s.supported && s.timeToHit > 0.34;
    const slipping = saturate(s.outsideSupport * 2.4 + (1 - s.upright) * 0.9);
    const approaching = saturate((0.4 - s.timeToHit) / 0.27);
    // Knees striking the floor initiate an arm catch. The arms should only
    // yield once the upper body takes weight or the trunk has rotated over.
    const rolling = this.fell && s.bodyLoad > 0.035 && (s.upperLoad > 0.024 || s.upright < 0.18);
    // A wrist spinning about its own long axis cannot veto a stable seat.
    // A moving trunk still delays the rise, even if its centre is over a foot.
    const still = s.speed < 0.92 && s.bodyLoad > 0.15;
    const stopping = rolling && s.height < 0.6 && (still || (s.floorSpeed < 1.85 && s.turning < 3.6));
    this.quiet = stopping ? this.quiet + dt : Math.max(0, this.quiet - 2 * dt);
    this.ready = this.quiet > 0.095;
    this.canPush =
      this.fell &&
      s.bodyLoad > 0.14 &&
      s.height < 0.52 &&
      s.floorSpeed < 2.9 &&
      s.supported &&
      (s.turning < 4.6 || still);
    if (this.ready) this.state = 'rest';
    else if (rolling) this.state = 'roll';
    else if (!s.supported && s.timeToHit > 0.36) this.state = 'flight';
    else if (this.fell || (this.wasFlying && approaching > 0.15) || slipping > 0.54) this.state = 'brace';
    else this.state = 'balance';

    const airborne = this.state === 'flight';
    const yielding = this.state === 'roll' || this.state === 'rest';
    // Receiving weight on a palm keeps that arm available as the trunk
    // follows. Its brace fades with the slide and the settled support.
    const slidingBrace = saturate((s.floorSpeed - 0.7) / 3.2) * saturate(s.upright + 0.40);
    const brace = yielding ? slidingBrace : approaching * (this.wasFlying ? 1 : slipping);
    const tuck = airborne ? saturate(0.3 + s.turning * 0.095) : yielding ? 0.5 : 0.16 + brace * 0.33;
    const step = !this.fell && s.footLoad > 0.015 ? slipping : 0;
    const guard = yielding ? saturate(0.3 + s.speed / 9) : approaching * slipping;
    const respond = 1 - Math.exp(-dt * 17);
    this.brace += (brace - this.brace) * respond;
    this.tuck += (tuck - this.tuck) * respond;
    this.extend += ((this.wasFlying && !yielding ? approaching : 0) - this.extend) * respond;
    this.step += (step - this.step) * respond;
    this.guard += (guard - this.guard) * respond;
  }
}
