import {CONST, TUNING} from '../tuning';
import {RIDER_SCALE} from './riderScale';

/** Shopify's skater turns back down a rail below 0.25 m/s, in his metres. */
const STALL = .25 / RIDER_SCALE;
/** A rail sloped more steeply than this (the sine of its slope) can stall a
 * climb and slide him back. */
const CLIMB = .02;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** A grind that runs out of speed up a rail slides back down it, backwards.
 *
 * The engine holds a grind at no less than its grind floor, 3.5 of his metres
 * a second, so a climb crawled on at that speed to the rail's end. Shopify's
 * skater slows to a stall on a climb and slides back down riding fakie. While
 * he grinds a sloped stretch, the floor is lowered to Shopify's stall, so a
 * climb can bleed his speed and the slide back gathers it from rest; at the
 * stall the grind reverses, and his stance turns with it the way the engine
 * turns it for a fakie drop-in, so he rides back down facing the way he was.
 * Flat rail, and every catch, keep the engine's floor.
 *
 * The main game asks for `slowEntryOnly`: its rails carry him up climbs no
 * grind's speed would last (10 m between the Temple of Embers' terraces), so
 * there only a grind caught slower than the tuner's slide-back entry speed,
 * measured along the ground, is let stall and slide back. */
export class GrindSlideBack {
  private readonly floor = CONST.grindMinSpeed;
  /** Slides back made, for the browser checks. */
  count = 0;

  constructor(private readonly player: unknown, private readonly options: {slowEntryOnly?: boolean} = {}) {}

  /** The rail's slope where he grinds, positive as he climbs; null off a rail, or on one caught too fast to stall. */
  private slope(): number | null {
    const p = this.player as any, rail = p.grindRail;
    if (p.state !== 'grind' || !rail) return null;
    if (this.options.slowEntryOnly && !(p.grindEntryPlanar < TUNING.grindSlideBackEntry)) return null;
    return rail.tangentAt(p.grindT).y * p.grindDir;
  }

  beforeStep(): void {
    const slope = this.slope();
    (CONST as {grindMinSpeed: number}).grindMinSpeed = slope !== null && Math.abs(slope) > CLIMB ? STALL : this.floor;
  }

  afterStep(): boolean {
    const p = this.player as any, slope = this.slope();
    if (slope === null || slope <= CLIMB || p.grindVel > STALL * 1.5) return false;
    p.grindDir = -p.grindDir;
    const stance = p.stance;
    p.stance = -stance;
    p.visualYaw = wrap(p.visualYaw + stance * Math.PI * p.sidePose);
    this.count++;
    return true;
  }
}
