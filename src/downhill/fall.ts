import { clamp, smooth } from './course';

/** Going off the edge of a downhill road. The wheels catch where the riding surface ends, his feet stop with
 * them and the rest of him carries on: over his own front foot, outward, and down whatever is there.
 *
 * It begins as the game's ordinary wipeout, so beside the road it stays one: he rolls, stops and gets up. Where
 * the ground falls away there is no climbing back. The picture goes while he is still rolling, and that is one
 * attempt spent, the same as a pit. */
export const ROAD_FALL = Object.freeze({
  /** Metres past the end of the riding surface. */
  past: .2,
  /** Slower than this the board only rolls off onto the dirt. */
  from: 8,
  /** Carried into a guardrail faster than this, m/s across the road, he goes over it, and this much higher. A gentler
   * touch only turns him along it. */
  rail: [6, 4] as const,
  /** Beside the road he can roll about this fast, m/s, and loses the rest at this rate: loose ground is no short cut. */
  dirt: [7, 2.4] as const,
  /** What the catch leaves of his speed. */
  keep: .84,
  /** How fast he is thrown outward: this much at least, and a share of his speed on top. */
  out: [4.6, .10] as const,
  up: [2.3, .055] as const,
  /** How fast he goes over himself, rad/s, and the most. */
  turn: [2.4, .16] as const,
  turnMost: 6.4,
  /** Which way he pitches: 0 straight down the road, 1 straight off it. */
  across: .5,
  /** Metres the point under his feet may still be above the bank when the first of him is on it. */
  reach: 1.6,
  /** Metres below the road, or away from its edge, that nobody climbs back from. */
  deep: 5.5,
  wide: 22,
  /** The same on a bank as steep as this (the upward part of its normal). */
  bank: 2.2,
  steep: .85,
  /** The roll is watched at least this long: untouched, and with a button pressed. If he comes to rest sooner,
   * until then. */
  watch: 1.75,
  hurried: .8,
  /** On foot, or rolling slowly, he may go down there and look. This far below the road, away from it, or behind its
   * start, he is fetched. */
  astray: [14, 34, 30] as const,
  /** A body still going after this long is gone, wherever it is. */
  longest: 4.4,
  /** Seconds for the picture to go. */
  dark: .42,
});

export class RoadFall {
  /** Seconds since the wheels caught. Below zero he is not falling. */
  age = -1;
  /** The side he went off: 1 right, -1 left. */
  side: 1 | -1 = 1;
  /** There is no coming back from this one: the picture is going. */
  lost = false;
  private dark = 0;
  private hurried = false;

  get active(): boolean { return this.age >= 0; }

  begin(side: 1 | -1): void {
    this.age = this.dark = 0; this.side = side; this.lost = this.hurried = false;
  }
  end(): void { this.age = -1; this.dark = 0; this.lost = this.hurried = false; }
  /** No fall, and still no way back: the picture goes at once. */
  lose(side: 1 | -1): void { this.begin(side); this.lost = true; }

  /** `drop` metres below the road and `out` metres past its edge, on a bank that is `steep` or not; `rising` once he
   * has begun to get up. Says when the picture should start to go, and when it has gone. */
  step(dt: number, drop: number, out: number, steep: boolean, pressed: boolean, rising: boolean, fatal = false): 'falling' | 'losing' | 'gone' {
    if (this.age < 0) return 'falling';
    this.age += dt;
    this.hurried ||= pressed && this.age > .25;
    if (this.lost) {
      this.dark += dt;
      return this.dark >= ROAD_FALL.dark ? 'gone' : 'falling';
    }
    const away = fatal || drop > ROAD_FALL.deep || out > ROAD_FALL.wide || steep && drop > ROAD_FALL.bank;
    if (away && (rising || this.age >= (this.hurried ? ROAD_FALL.hurried : ROAD_FALL.watch)) || this.age >= ROAD_FALL.longest && !rising) {
      this.lost = true;
      return 'losing';
    }
    return 'falling';
  }
}

/** How he leaves the road at `speed`: outward and upward velocity, and how fast he turns over. */
export function roadFallLaunch(speed: number): { out: number; up: number; turn: number } {
  const v = Math.max(0, speed), hard = smooth(8, 16, v);
  return {
    out: ROAD_FALL.out[0] + ROAD_FALL.out[1] * v,
    up: ROAD_FALL.up[0] + ROAD_FALL.up[1] * v,
    turn: clamp(ROAD_FALL.turn[0] + ROAD_FALL.turn[1] * v, 0, ROAD_FALL.turnMost) * (.7 + .3 * hard),
  };
}
