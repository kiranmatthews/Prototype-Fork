import type {Vector3} from 'three';
import type {Input} from './input';
import type {Level} from './level';
import type {Rail} from './rails';
import {CONST, TUNING} from './tuning';
import {legacySkateMotionReplay} from './boardRulesPolicy';
import {AirAttitude} from './shopifySkate/airAttitude';
import {AirProjector} from './shopifySkate/airProjection';
import {AirTurn} from './shopifySkate/airTurn';
import {claimBoardPlant} from './shopifySkate/boardPlant';
import {BoxClambers} from './shopifySkate/boxClamber';
import {GrindSlideBack} from './shopifySkate/grindSlideBack';
import {installParkImpacts} from './shopifySkate/parkImpacts';
import {RailHops, standRailsFree} from './shopifySkate/railBars';
import {SpineTransfers} from './shopifySkate/spineTransfer';
import {WallRollBack} from './shopifySkate/wallRollBack';

/** What a level built from a Shopify park hands the ride rules: its copings
 * as Shopify lists them (park metres, Unity's axes), and its sea. */
export interface ParkRideSources {
  copings: readonly unknown[];
  sea?: (x: number, z: number) => number | null;
}

/** The engine's own methods the rules stand in front of. */
const RULED = [
  'softSkateImpact', 'wallSmack', 'resolveBailWallImpact', 'railLandSmack', 'railWipeout', 'railBlock',
  'updateSurfaceAlignment', 'tryAdjacentSpineTransfer',
] as const;
/** The rules among them that only a Shopify park's own geometry has a use for. */
const PARK_ONLY: ReadonlySet<string> = new Set(['tryAdjacentSpineTransfer']);

/** The rails that stand free in each Shopify park, found once for each park the level is handed: finding
 * them teaches the level's rails and their colliders to yield to the rider. */
const freeRails = new WeakMap<Level, {revision: number; rails: Rail[]; rider: {current: unknown}}>();

/** The board rules BoneMan learned in Shopify's skate park, for every level.
 *
 * The Shopify page wraps the engine's step with them from outside. Here the
 * player owns one set and runs it round its own step, in the page's order:
 * a wall glances him off instead of stopping him dead; a climb that runs out
 * of speed, on a transition or up a hill, rolls back down it fakie (unless the
 * stick held on is pushing him up a slope a board can be stood on); a grind
 * caught pathetically slowly up a sloped rail stalls and slides back down it
 * (any faster, the engine's grind floor carries him up, so rail lifts stay
 * lifts); a board air is lined up with its flight and its landing; an unspun
 * vert air comes round to ride out forwards; a press in a board air reaches
 * for a wall from further out; and on foot he clambers up a box too high to
 * step onto and too low to hang from. A level built from a Shopify park
 * (`parkSurfaces`) adds what only its meshes can give: crossings and exits
 * over its copings (other levels cross by the engine's own spine transfer)
 * and its freestanding rails, whose tube colliders become bars (other
 * levels' rails carry no colliders, and are bars where authored so).
 *
 * A take recorded before these rules plays back without them: every method
 * the rules stand in front of is the engine's own again while the level has
 * no board rules, and none of the steps below is run. */
export class BoardRideRules {
  private readonly projector = new AirProjector();
  readonly spine: SpineTransfers;
  readonly slideBack: GrindSlideBack;
  readonly rollBack: WallRollBack;
  readonly railHops: RailHops;
  readonly airTurn: AirTurn;
  readonly airAttitude: AirAttitude;
  readonly clamber: BoxClambers;
  private readonly grindFloor = CONST.grindMinSpeed;
  private level: Level | null = null;
  /** The level's count of parks handed to it when it was last read (a park that arrives late is read again). */
  private revision = 0;
  private snap = -1;
  /** This step is run under the rules, and in a Shopify park. */
  private on = false;
  private park = false;
  /** The steps wrapped round the engine's are under way: `end` has work to undo. */
  private stepping = false;

  constructor(private readonly player: unknown) {
    const p = player as any;
    const own: Record<string, (...args: unknown[]) => unknown> = {};
    for (const name of RULED) if (typeof p[name] === 'function') own[name] = p[name];
    installParkImpacts(p);
    this.spine = new SpineTransfers(p, this.projector); this.spine.install();
    this.slideBack = new GrindSlideBack(p, {slowEntryOnly: true});
    this.rollBack = new WallRollBack(p, {hills: true});
    this.railHops = new RailHops(p);
    this.airTurn = new AirTurn(p, this.spine, () => this.level, this.projector);
    this.spine.onFly = () => this.airTurn.flyBegan();
    // A straight forecast cuts across a curved bowl and sees its flat
    // floor. Use the contact below the actual skater. Only hand a hang
    // to the landing solver when descending clear of the wall.
    const holdVertPlane = () => {
      if (legacySkateMotionReplay() || !p.vertAir || p.grounded) return false;
      const floor = p.groundHit;
      if (p.vVel >= 0 || floor?.vert || floor?.halfpipe || floor?.mesh?.userData.pipeTransition) return true;
      if (!floor) return Boolean(p.lockedCoping || p.parkWallGlue);
      // A real deck underneath a drifting hang needs only the final
      // fraction of the descent to get wheels down. Leave the apex alone.
      const catchTime = .32;
      return p.pos.y - floor.y > catchTime * (.5 * TUNING.pipeAirGravity * catchTime - p.vVel);
    };
    this.airTurn.holdVertPlane = holdVertPlane;
    this.airAttitude = new AirAttitude(p, () => this.level, this.projector, {
      crossingActive: () => this.spine.crossingActive,
      holdVertPlane,
      yawOwned: () => this.airTurn.active,
      sea: (x, z) => this.sources()?.sea?.(x, z) ?? null,
    });
    this.airAttitude.install();
    this.airTurn.upOwned = () => holdVertPlane() || this.airAttitude.levelling;
    this.airTurn.landingIn = () => this.airAttitude.landsWithin;
    // (after the spine tilt and air attitude hooks: the turn's runs last before the engine's facing)
    this.airTurn.install();
    this.clamber = new BoxClambers(p);
    for (const name of RULED) {
      const ruled = p[name], plain = own[name];
      if (!plain || ruled === plain) continue;
      p[name] = (...args: unknown[]) =>
        (this.on && (this.park || !PARK_ONLY.has(name)) ? ruled : plain).apply(p, args);
    }
  }

  private sources(): ParkRideSources | null {
    return this.level?.parkRideSources ?? null;
  }

  /** Let go of everything under way: a new level, a respawn, a warp. */
  private restart(): void {
    this.spine.restart(); this.rollBack.restart(); this.railHops.restart(); this.airTurn.restart(); this.airAttitude.restart(); this.clamber.restart();
  }

  private load(level: Level): void {
    this.level = level;
    this.revision = level.parkRevision;
    this.park = level.parkSurfaces !== undefined;
    const sources = this.sources();
    this.spine.load(this.park ? sources?.copings ?? [] : [], level, sources?.sea ?? (() => null));
    let free = freeRails.get(level);
    if (!free || free.revision !== level.parkRevision) {
      const rider = {current: this.player as unknown};
      const nonRopeRails = level.rails.filter(r => !level.isRopeRail(r));
      free = {revision: level.parkRevision, rails: this.park ? standRailsFree(level, nonRopeRails, rider) : [], rider};
      freeRails.set(level, free);
    } else {
      free.rider.current = this.player;
    }
    this.railHops.load(free.rails);
    this.restart();
  }

  /** Let go of the level the rules were last read for, unless it is `level`: a rider placed on another level,
   * or parked with none, keeps nothing of the one he left. His next step reads the level it is run on. */
  release(level: Level | null = null): void {
    if (this.level === null || this.level === level) return;
    const free = freeRails.get(this.level);
    if (free && free.rider.current === this.player) free.rider.current = null;
    this.level = null;
    this.revision = 0;
    this.on = false;
    this.park = false;
    this.spine.release();
    this.railHops.load([]);
    this.restart();
  }

  /** The level has no board rules for this step (a take from before them). */
  idle(): void { this.on = false; }

  /** Before the engine's step and before the brake is held. */
  begin(input: Input, level: Level): void {
    const p = this.player as any;
    this.on = true;
    if (level !== this.level || level.parkRevision !== this.revision) this.load(level);
    if (this.snap !== p.renderSnapVersion) { this.snap = p.renderSnapVersion; this.restart(); }
    this.stepping = true;
    if (this.park) this.spine.beforeStep(input);
    claimBoardPlant(p, level, input);
    this.slideBack.beforeStep();
    this.rollBack.beforeStep(input);
    if (this.park) this.railHops.beforeStep();
  }

  /** With the brake held, right before the engine's step. `frame` is up on a walker's stick. */
  beforeEngine(input: Input, level: Level, frame: {x: number; z: number}): void {
    this.airTurn.beforeStep(input);
    this.clamber.beforeStep(input, level, frame);
  }

  /** Right after the engine's step, before the brake is let go. */
  afterEngine(input: Input, frame: {x: number; z: number}): void {
    this.airTurn.afterStep();
    this.clamber.afterStep(input, frame);
  }

  /** After the brake is let go. Safe to call when `begin` never ran. */
  end(): void {
    if (!this.stepping) return;
    this.stepping = false;
    if (this.park) this.railHops.afterStep();
    this.rollBack.afterStep();
    this.slideBack.afterStep();
    // (the grind floor is the engine's own again for every other rider's step)
    (CONST as {grindMinSpeed: number}).grindMinSpeed = this.grindFloor;
  }

  /** The rules draw this step's lie: a board air lined up with its flight and its landing. */
  get liningUp(): boolean { return this.on && this.airAttitude.owning; }
  /** He is going over or balancing on a freestanding rail, or has just left one: the camera sees through it. */
  get clear(): boolean { return this.railHops.clear; }
  /** Climbing a box now: the camera reads him as on the ground. */
  get climbing(): boolean { return this.clamber.active; }
  /** The wall a spine crossing left, kept by the vert camera until he lands. */
  get crossingNormal(): Vector3 | null { return this.spine.crossingNormal; }
}
