import * as THREE from 'three';
import type {Level} from './level';
import type {Rail} from './rails';
import {adoptPackedPark, loadPackedPark} from './shopifyParkCollision';
import {ShopifyParkMotion, type ShopifyParkMotionDiagnostics} from './shopifyParkMotion';
import {loadShopifyParkVisual, type ShopifyParkVisual} from './shopifyParkVisual';

/** The parks of the archived Shopify skate build a level can be built from (`shopifyPark` in its data). */
export const SHOPIFY_PARKS: ReadonlySet<string> = new Set(['beach']);

/** A level's Shopify park: that build's own ground, rails and copings (shopifyParkCollision.ts) under its own
 * picture (shopifyParkVisual.ts), and what of it moves under its own simulation (shopifyParkMotion.ts), with none
 * of its goals, characters, menus or music. All arrive after the level is built: until then the level has no
 * ground, and `pending` holds its rider where he is (and no step is taken). */
export class ShopifyParkLevel {
  readonly ready: Promise<void>;
  /** The park has not been handed to the level yet. */
  pending = true;
  /** Why it never will be, where loading failed. */
  failed: string | null = null;
  /** Where a rider starts in it, and the way he faces: the archive's own start. */
  spawn: THREE.Vector3 | null = null;
  heading: THREE.Vector3 | null = null;
  private visual: ShopifyParkVisual | null = null;
  private motion: ShopifyParkMotion | null = null;
  private solids: THREE.Mesh[] = [];
  private arrived = false;
  private disposed = false;
  diagnostics: {colliders: number; faces: number; rails: number; drawn: number; triangles: number; casters: number} | null = null;

  constructor(private readonly level: Level, private readonly root: THREE.Object3D, readonly name: string) {
    this.ready = this.load().catch(error => {
      this.failed = error instanceof Error ? error.message : String(error);
      console.warn(`Shopify park "${name}" could not be loaded: ${this.failed}`);
    }).finally(() => { this.pending = false; });
  }

  private async load(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    // The ground matters more than its picture: a park whose picture cannot be had is still ridden.
    const [ground, picture] = await Promise.allSettled([loadPackedPark(`${base}shopify-park/${this.name}.park.gz`), loadShopifyParkVisual(this.name)]);
    const visual = picture.status === 'fulfilled' ? picture.value : null;
    if (this.disposed || ground.status === 'rejected') {
      visual?.dispose();
      if (ground.status === 'rejected') throw ground.reason;
      return;
    }
    const adopted = adoptPackedPark(this.level, ground.value);
    this.solids = adopted.solids;
    this.level.parkRideSources = {copings: adopted.copings, sea: adopted.sea};
    this.spawn = adopted.spawn; this.heading = adopted.heading;
    if (visual) { this.visual = visual; this.root.add(visual.root); }
    else console.warn(`Shopify park "${this.name}" has no picture: ${picture.status === 'rejected' ? picture.reason : ''}`);
    this.motion = new ShopifyParkMotion(this.level, {ropes: adopted.ropes, parts: adopted.parts, sea: adopted.sea}, visual);
    this.root.add(this.motion.group);
    // Increment after motion owns its rope map so BoardRideRules excludes rope rails from freestanding bars.
    this.level.parkRevision++;
    this.diagnostics = {colliders: adopted.colliders, faces: adopted.faces, rails: adopted.rails,
      drawn: visual?.drawn ?? 0, triangles: visual?.triangles ?? 0, casters: visual?.casters ?? 0};
    this.arrived = true;
  }

  /** True once, when the park has just been handed over: the level's rider is put at its start then. */
  consumeArrival(): boolean {
    const arrived = this.arrived;
    this.arrived = false;
    return arrived;
  }

  /** One of the level's fixed steps (Level.update, before its moving platforms are moved). */
  update(dt: number): void { this.visual?.update(dt); this.motion?.step(dt); }

  get hedgeEffects() { return this.visual?.hedgeEffects; }

  /** Whether a rail is one of the park's rope lines (sparkless, swinging: Level.isRopeRail). */
  isRopeRail(rail: Rail): boolean { return this.motion?.isRopeRail(rail) ?? false; }
  /** The rider grinds a rail this step (Level.grindRope): a rope line is swung by his landing on it and leaving it. */
  grindRope(rail: Rail): void { this.motion?.grindRope(rail); }
  /** On-foot tightrope walk on one of the park's rope lines. */
  pressTightropeRope(rail: Rail, position: THREE.Vector3, impactSpeed = 0): { isRope: boolean; moving: boolean; motion: number } | null {
    return this.motion?.pressTightropeRope(rail, position, impactSpeed) ?? null;
  }

  /** (for checks) What the park animates for the eye as last drawn, and what moves in its steps. */
  get scene(): {visual: ShopifyParkVisual['motion'] | null; motion: ShopifyParkMotionDiagnostics | null} {
    return {visual: this.visual?.motion ?? null, motion: this.motion?.diagnostics ?? null};
  }
  /** (for checks) Kicks one of its rope lines as a landing would. */
  kickRope(index: number, speed: number): boolean { return this.motion?.kickRope(index, speed) ?? false; }

  dispose(): void {
    this.disposed = true;
    this.motion?.dispose();
    this.motion = null;
    for (const mesh of this.solids) {
      mesh.geometry.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) material?.dispose();
    }
    this.solids = [];
    this.visual?.root.removeFromParent();
    this.visual?.dispose();
    this.visual = null;
  }
}
