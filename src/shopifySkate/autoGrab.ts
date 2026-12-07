import {TUNING} from '../tuning';
import type {Input} from '../input';
import type {GrabTrickKind} from '../skateTricks';

/** Shopify's skater grabs by itself in a vert air with this much air in it
 * (seconds, all told)... */
const LONG = .85;
/** ...judged this far into the air, once his launch has settled... */
const JUDGE = .1;
/** ...and lets go this long before it lands. */
const LET_GO = .45;
/** Any of BoneMan's grabs, picked at random as Shopify picks its own. */
const KINDS: readonly GrabTrickKind[] = ['indy', 'melon', 'method', 'mute', 'nose', 'stalefish', 'japan', 'tail'];
/** The stick this far out is his own hang-time spin. */
const STILL = .3;
const PICK_SEED = 0x2545f491;

/** Shopify's automatic grab, for BoneMan in Shopify's parks.
 *
 * Shopify's skater, left alone in a vert air of 0.85 s or more, grabs its
 * board by itself, a grab picked at random, and lets go 0.45 s before it
 * lands; over a spine it grabs through its somersault. The grab is only its
 * look: it scores nothing. BoneMan held still through a vert air did nothing.
 * Here, left alone in such an air, he reaches into one of his own grabs and
 * lets go in time to land; it scores nothing, and it is his own the moment the
 * player does anything: a grab, a spin, a jump or a flip. */
export class AutoGrabs {
  /** An unasked grab on show this air. */
  private holding = false;
  /** This air has been judged. */
  private judged = false;
  private airTime = 0;
  /** His feet when the air began, the height it comes back down to. */
  private launchY = 0;
  /** The player's own Grab, kept for after the step while his hand is held. */
  private kept: boolean | null = null;
  /** Unasked grabs begun, and the last one's kind, for the browser checks. */
  count = 0;
  kind = '';
  /** The pick's own seeded stream: a replay of the run picks the same grabs. */
  private seed = PICK_SEED;

  constructor(private readonly player: unknown) {
    const p = player as any, own = p.awardHeldScore;
    // (an unasked grab's hold pays nothing, as its start does not)
    if (typeof own === 'function') p.awardHeldScore = (kind: string, ...rest: unknown[]) => {
      if (kind === 'grab' && this.holding) return;
      return own.call(p, kind, ...rest);
    };
  }

  /** Start the pick's stream and the air's judgement again: the runtime calls
   * this wherever it places him, so a take starts from the same state. */
  restart(): void {
    this.seed = PICK_SEED;
    this.holding = this.judged = false;
    this.airTime = this.launchY = 0;
  }

  /** The next pick in [0, 1), from mulberry32 as the engine's own sim stream. */
  private pick(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = this.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Seconds until he is back down to the height he left from. */
  private airLeft(): number {
    const p = this.player as any, g = TUNING.pipeAirGravity, drop = Math.max(0, p.pos.y - this.launchY);
    return (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * drop))) / g;
  }

  private letGo(): void {
    this.holding = false;
  }

  /** Run before the engine's step. */
  beforeStep(input: Input, dt: number): void {
    const p = this.player as any;
    const air = p.vertAir && !p.grounded && p.airFromSkate && !p.isBailing && p.state === 'air';
    if (!air) { this.holding = this.judged = false; this.airTime = 0; return; }
    if (this.airTime === 0) this.launchY = p.pos.y;
    this.airTime += dt;
    const own = input.grabHeld || input.grabPressed || input.jumpPressed || Math.abs(input.moveX) > STILL || Math.abs(input.moveY) > STILL ||
      p.flipT > 0 || !!p.specialGrab || (!this.holding && p.grabPhase !== 'none');
    if (own) { this.letGo(); this.judged = true; return; }
    if (!this.judged && this.airTime >= JUDGE) {
      this.judged = true;
      if (this.airTime + this.airLeft() >= LONG && this.airLeft() > LET_GO + .2) {
        const kind = KINDS[Math.floor(this.pick() * KINDS.length)], score = p.score;
        p.score = () => ({shown: undefined, pay: 0});
        try { p.startGrab(kind); } finally { p.score = score; }
        this.holding = true;
        this.kind = kind;
        this.count++;
      }
    }
    if (!this.holding) return;
    if (this.airLeft() < LET_GO) { this.letGo(); return; }
    this.kept = input.grabHeld;
    input.grabHeld = true;
  }

  /** Run after the engine's step. */
  afterStep(input: Input): void {
    if (this.kept === null) return;
    input.grabHeld = this.kept;
    this.kept = null;
  }

  /** An unasked grab is held now. */
  get grabbing(): boolean { return this.holding; }
}
