import { Vector3 } from 'three';
import type { Input } from '../input';
import type { CustomLevelData, Level } from '../level';
import type { Player } from '../player';
import type { Rail, RailSample } from '../rails';
import { PARK_SMACK_SPEED } from '../shopifySkate/parkImpacts';
import { RIDER_SCALE } from '../shopifySkate/riderScale';
import { TUNING } from '../tuning';

export const yardTrials = {
  rear: 'Rear manual',
  nose: 'Nose manual',
  runout: 'Slow step-off',
  rolling: 'Rolling release',
  flick: 'Airborne flip release',
  stairs: 'Fall down steps',
  grind: 'Grind slip',
  rail: 'Low rail trip',
  wall: 'Wall impact',
  drop: 'On-foot high drop',
  fling: 'Bridge fling',
  free: 'Free skate',
};
export const trials = { ...yardTrials, boardwalk: 'Beachside rope rail' };
export type Trial = keyof typeof trials;
// The line the 7 December study drove into the seaward rope, turned 2° to the right. From 9 December,
// with the board drawn at 0.74 of its old size, the study's own line tripped him flat onto the planks;
// turned anywhere from half a degree to two and a half, the rope holds him again as it did.
const boardwalkHeading = new Vector3(.90, 0, -.615).normalize().applyAxisAngle(new Vector3(0, 1, 0), -2 * Math.PI / 180);
export const yard: CustomLevelData = {
  v: 1,
  name: 'Bail yard',
  spawn: [0, 0.04, 5],
  killY: -16,
  components: [
    {
      t: 'platform',
      p: [0, -0.55, -6],
      s: [64, 1.1, 86],
      color: '#769b96',
      tex: 'solid',
      edgeGrinding: false,
    },
    { t: 'rail', p: [-8, 0.82, -7], len: 15, yaw: 0 },
    { t: 'rail', p: [8, 0.43, -5], len: 6, yaw: 90, trip: true },
    { t: 'wall', p: [-18, 0, -5], s: [7, 2.7, 0.7], color: '#c96843' },
    { t: 'platform', p: [20, 25.65, 1], s: [5, 0.7, 5], color: '#e5ae5f', edgeGrinding: false },
    { t: 'spinbridge', p: [-2, 0.12, 18], s: [7, 0.32, 4], cycle: 1.2, hold: 0.5 },
    ...[1.8, 1.44, 1.08, 0.72, 0.36].map((height, i) => ({
      t: 'platform' as const,
      p: [14, height / 2, 8 - i * 1.55] as [number, number, number],
      s: [4.5, height, 1.55] as [number, number, number],
      color: '#a68169',
      edgeGrinding: false,
    })),
    { t: 'checkpoint', p: [-24, 0.04, -22] },
    { t: 'gate', p: [0, 0, -39] },
  ],
};

// Only the repeatable approach is staged. Crashes, collision, recovery and
// free riding all advance via the same Player.step used by the game.
interface TrialControls {
  balance: number;
  balanceVel: number;
  balanceCritT: number;
  invulnTimer: number;
  enterManual(direction: number): void;
  bail(masked: boolean, speed: number, cause: 'contact', impact: number, spin?: Vector3): void;
  enterGrind(rail: Rail, sample: RailSample, level: Level): void;
}
const forward = new Vector3(0, 0, -1);
// Capture inputs only. The rider and scenery solve the entire fall from here.
const rollingSpin = new Vector3(-.122, -.068, .338);
const airborneSpin = new Vector3(4.006, -.806, -1.480);
const start = new Vector3();
export class BailTrial {
  frame = 0;
  private random = 0;
  private controls: TrialControls;
  constructor(
    readonly player: Player,
    readonly level: Level,
    public name: Trial,
  ) {
    this.controls = player as unknown as TrialControls;
  }
  reset(name: Trial): void {
    this.name = name;
    this.frame = 0;
    this.random = 82139;
    const p = this.player,
      level = this.level;
    level.discardedBoards.clear();
    p.enterLevel(name === 'boardwalk' ? 'beachfront' : 'bail-yard');
    p.respawn(level, true);
    start.set(0, 0.04, 5);
    if (name === 'rail') start.set(8, 0.04, 2);
    if (name === 'wall') start.set(-18, 0.04, 3);
    if (name === 'grind') start.set(-8, 0.04, -1);
    if (name === 'stairs') start.set(14, 1.82, 8.67);
    if (name === 'drop') start.set(20, 26.02, 1);
    if (name === 'fling') {
      const bridge = level.spinBridges[0];
      bridge.trigger(bridge.hitBox);
      level.update(bridge.foldSeconds);
      start.set(2, 0.16, 18);
    }
    if (name === 'boardwalk') start.set(-13.48, 2.152, -61.1);
    p.resetRacePosition(level, start, name === 'boardwalk' ? boardwalkHeading : forward, name === 'drop');
    if (name === 'boardwalk') p.speed = 17;
    p.endlessDeaths = true;
    p.masks = 0;
    this.controls.invulnTimer = 0;
  }
  // Local to a synchronous trial tick. The classic solver uses Math.random
  // for fall axes, so restarting the gameplay seed alone cannot match takes.
  tick(dt: number, input: Input): void {
    if (this.name === 'free') {
      this.step(dt, input);
      return;
    }
    const previous = Math.random;
    Math.random = () => {
      this.random = (Math.imul(1664525, this.random) + 1013904223) >>> 0;
      return this.random / 4294967296;
    };
    try {
      this.step(dt, input);
    } finally {
      Math.random = previous;
    }
  }
  private step(dt: number, input: Input): void {
    const p = this.player,
      c = this.controls,
      name = this.name;
    this.frame++;
    if (name === 'boardwalk' && this.frame <= 4 && p.bailTimeLeft <= 0) {
      // This line into the recording's seaward rope leaves the torso
      // supported above the planks. The collision itself starts the bail.
      // (Under the board rules this hit glances him off below their smack speed, and at that speed the
      // fall carries him on into the pier's explosive crates. The lab stages this one contact under the
      // engine's own wall rule, as it was recorded; the fall and the get-up run under the board rules.)
      const x = input.moveX, held = input.jumpHeld, hosted = p.hostRideRules;
      input.moveX = 1;
      input.jumpHeld = true;
      p.hostRideRules = true;
      p.camDir.set(-.119, 0, -.993).normalize();
      try {
        p.step(dt, input, this.level);
        this.level.update(dt);
      } finally {
        input.moveX = x;
        input.jumpHeld = held;
        p.hostRideRules = hosted;
      }
      return;
    }
    // As in the reference study, release a neutral moving rider on demand.
    if (name === 'flick' && this.frame <= 26) {
      // Charge, pop and flick through the real controls. Release the rider
      // while the trick is still rotating and the board is travelling upward.
      // Playroom's 7.1 m/s figure is the magnitude of the release vector.
      // Its first quarter-second covers about one metre along the deck line.
      p.speed = 3.984;
      if (this.frame === 26) {
        p.vVel = 5.903;
        c.bail(false, p.speed, 'contact', Math.hypot(p.speed, p.vVel), airborneSpin);
      } else {
        const previous = [input.jumpPressed, input.jumpHeld, input.jumpReleased, input.spinPressed];
        input.jumpPressed = this.frame === 4;
        input.jumpHeld = this.frame >= 4 && this.frame < 23;
        input.jumpReleased = this.frame === 23;
        input.spinPressed = this.frame === 24;
        try {
          p.step(dt, input, this.level);
          this.level.update(dt);
        } finally {
          [input.jumpPressed, input.jumpHeld, input.jumpReleased, input.spinPressed] = previous;
        }
        return;
      }
    }
    if (name === 'stairs' && this.frame <= 14) {
      p.speed = 6;
      if (this.frame === 14) c.bail(false, p.speed, 'contact', p.speed);
    }
    if (name === 'rolling' && this.frame <= 30) {
      p.speed = 5.811;
      if (this.frame === 30) c.bail(false, p.speed, 'contact', p.speed, rollingSpin);
    }
    if (this.frame === 2 && name === 'grind') {
      const rail = this.level.rails[0];
      p.speed = 12;
      c.enterGrind(rail, rail.closest(p.pos), this.level);
    }
    if (name === 'rear' || name === 'nose' || name === 'runout') {
      const sign = name === 'nose' ? -1 : 1;
      if (this.frame === 8) c.enterManual(sign);
      if (this.frame >= 8 && this.frame <= 30) {
        p.speed = name === 'runout' ? 4.5 : 12;
        c.balance = this.frame === 30 ? sign : sign * 0.73;
        c.balanceVel = sign * (this.frame === 30 ? 6 : 0);
        c.balanceCritT = this.frame === 30 ? TUNING.bailGrace + 0.05 : 0;
      }
    }
    if (name === 'grind' && this.frame === 30) {
      c.balance = 1;
      c.balanceVel = 6;
      c.balanceCritT = TUNING.bailGrace + 0.05;
    }
    // (under the board rules a wall wipes him out only square on and at their own speed; slower, it glances him off)
    if ((name === 'rail' || name === 'wall') && this.frame <= 60 && !p.bailTimeLeft)
      p.speed =
        name === 'wall'
          ? Math.max(19, TUNING.wallBailSpeed + 1, this.level.boardRules ? PARK_SMACK_SPEED / RIDER_SCALE + 1 : 0)
          : Math.max(12, TUNING.railTripSpeed + 1);
    p.step(dt, input, this.level);
    this.level.update(dt);
  }
}
