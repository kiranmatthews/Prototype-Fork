import * as THREE from 'three';
import { enemySurfaceAt } from './enemies/landing';
import type { Halfpipe } from './halfpipe';
import type { Level } from './level';

const UP = new THREE.Vector3(0, 1, 0);
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const EPSILON = 1e-4;
type Support = 'grounded' | 'air' | 'attached';

/** A plumb line from the feet. Only completed simulation steps may change
 * the reference height carried over a gap, regardless of render frame rate. */
export class LandingIndicator {
  private readonly ray = new THREE.Raycaster();
  private readonly matrix = new THREE.Matrix3();
  private readonly fixedNormal = new THREE.Vector3();
  private readonly drawnNormal = new THREE.Vector3();
  private fixedY: number | null = null;
  private terrainY: number | null = null;
  private slam = false;
  private spin?: object;
  private overPad = false;
  private fixedPad = false;
  private outline?: THREE.Group;
  private gapY: number | null = null;
  private support: Support = 'grounded';
  private interpolated = false;
  /** In a level whose clues say "not here" with a cross, none may lie on the ground: a soft round pool of light shows the place. */
  private pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;

  constructor(private readonly marker: THREE.Group, private readonly material: THREE.MeshBasicMaterial) {
    this.ray.ray.direction.set(0, -1, 0);
  }

  private asPool(on: boolean): void {
    if (on && !this.pool) {
      const g = new THREE.RingGeometry(.001, .8, 28, 9), p = g.getAttribute('position'), colors = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const k = 1 - Math.min(1, Math.hypot(p.getX(i), p.getY(i)) / .8), v = .17 * k ** 2.6; colors.set([v, v * .84, v * .6], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      // (drawn a hand's breadth nearer than it lies: planks and leaves on the ground do not cover it)
      this.pool = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -5000 }));
      this.pool.renderOrder = 4; this.pool.userData.noShadow = true; this.marker.add(this.pool);
    }
    for (const child of this.marker.children) child.visible = (child === this.pool) === on;
  }

  /** Dark backing against a bright lid. Both layers use the normal depth
   * test. Never enlarge the pad itself or carry the border onto terrain. */
  private showBorder(visible: boolean): void {
    if (visible && !this.outline) {
      this.outline = new THREE.Group();
      const ink = new THREE.MeshBasicMaterial({ color: 0x101628, transparent: true, opacity: .9, depthWrite: false });
      const bar = new THREE.PlaneGeometry(.61, .14);
      for (const angle of [Math.PI / 4, -Math.PI / 4]) {
        const edge = new THREE.Mesh(bar, ink);
        edge.rotation.z = angle;
        edge.renderOrder = 1;
        edge.userData.noShadow = true;
        this.outline.add(edge);
      }
      this.marker.add(this.outline);
    }
    if (this.outline) this.outline.visible = visible;
  }

  reset(): void {
    this.marker.visible = this.interpolated = false;
    this.support = 'grounded';
    this.terrainY = this.fixedY = this.gapY = null;
  }

  translateY(dy: number): void {
    if (this.terrainY !== null) this.terrainY += dy;
    if (this.fixedY !== null) this.fixedY += dy;
    if (this.gapY !== null) this.gapY += dy;
  }

  /** Reuse the camera's sorted floor hits. The camera starts above the
   * rider and can follow a crate by sole overlap. The X needs the centre. */
  commit(level: Level, feet: THREE.Vector3, hits: THREE.Intersection[], support: Support, slam = false, spin?: object): void {
    this.spin = spin;
    this.slam = slam;
    this.support = support;
    this.interpolated = false;
    this.asPool(level.landingPool);
    this.gapY = this.terrainY;
    this.fixedY = this.surface(level, feet, hits, this.fixedNormal, true);
    this.fixedPad = this.overPad;
    this.draw(feet, this.fixedY, this.fixedNormal);
  }

  /** A frame between steps can be on either side of a lip. Re-sample at
   * the drawn root instead of blending two independent surface heights. */
  interpolate(level: Level, feet: THREE.Vector3): void {
    if (this.support === 'grounded') return;
    this.interpolated = true;
    this.ray.ray.origin.copy(feet).y += EPSILON;
    this.ray.far = Math.max(0, this.ray.ray.origin.y - level.killY);
    const hits = level.raycastGround(this.ray);
    this.draw(feet, this.surface(level, feet, hits, this.drawnNormal), this.drawnNormal);
  }

  restore(feet: THREE.Vector3): void {
    if (!this.interpolated) return;
    this.overPad = this.fixedPad;
    this.interpolated = false;
    this.draw(feet, this.fixedY, this.fixedNormal);
  }

  private surface(level: Level, feet: THREE.Vector3, hits: THREE.Intersection[], normal: THREE.Vector3, commit = false): number | null {
    const { x, y, z } = feet;
    this.overPad = false;
    const top = y + EPSILON;
    let floor = level.killY, fatal = false;
    for (const hit of hits) {
      if (hit.point.y > top || !hit.face) continue;
      if (hit.point.y <= floor) break;
      const data = hit.object.userData;
      // A kicker is a tilted box. Its end cap projects past the lip and
      // faces slightly upward in world space. Only local +Y is the deck.
      if (data.nativeRampDeck && hit.face.normal.y <= 0) continue;
      const crumble = level.crumbles[data.crumbleId];
      if (crumble?.state === 'fall' || crumble?.state === 'gone') continue;
      const pipe = data.halfpipe as Halfpipe | undefined;
      if (pipe) {
        if (!pipe.isRideSide(pipe.crossCoord(x, z), y)) continue;
        pipe.normalAt(pipe.pointToU(x, z), normal);
      } else {
        normal.copy(hit.face.normal).applyNormalMatrix(this.matrix.getNormalMatrix(hit.object.matrixWorld));
      }
      if (normal.y <= .05) continue;
      floor = hit.point.y;
      fatal = !!(data.lethal || data.outOfBounds);
      break;
    }
    for (const crate of level.crates) {
      if (!crate.alive || crate.pending) continue;
      const { min, max } = crate.box;
      if (max.y <= floor || max.y > top || x < min.x || x > max.x || z < min.z || z > max.z) continue;
      floor = max.y;
      normal.copy(UP);
      fatal = !!crate.nitro;
    }
    const body = level.boss?.landingAt?.(x, z);
    if (body != null && body <= top && body > floor) {
      floor = body;
      normal.copy(UP);
      fatal = false;
    }
    // An actor may cross a gap, stand under a bridge or be above a crate.
    // Keep only the terrain result for the next tick's gap reference.
    const pad = this.support === 'air' ? enemySurfaceAt(level.enemies, feet, floor, this.slam, this.spin) : undefined;
    const terrain = this.terrain(level, feet, floor, normal, fatal);
    if (commit) this.terrainY = terrain;
    if (pad === undefined) return terrain;
    if (pad === null || pad > top || this.inPit(level, feet, pad)) return null;
    this.overPad = true;
    normal.copy(UP);
    return pad;
  }

  private terrain(level: Level, feet: THREE.Vector3, floor: number, normal: THREE.Vector3, fatal: boolean): number | null {
    if (fatal) return null;
    const { x, y, z } = feet;
    const top = y + EPSILON;
    // Ground under a boss's sea is nowhere to land: out there is a gap like any other.
    const sea = level.boss?.seaAt?.(x, z) ?? -Infinity;
    if (floor < sea) floor = level.killY;
    if (floor === level.killY) {
      // With no ground, carry the last real height straight out from the
      // lip. A missed jump loses the reference as the feet sink past it.
      if (this.support !== 'air' || this.gapY === null || this.gapY > top) return null;
      floor = this.gapY;
      if (floor < sea) return null;
      normal.copy(UP);
    }
    return this.inPit(level, feet, floor) ? null : floor;
  }

  private inPit(level: Level, feet: THREE.Vector3, floor: number): boolean {
    const { x, y, z } = feet;
    for (const pit of level.pitBoxes) {
      if (pit.max.y >= floor && pit.min.y <= y && x >= pit.min.x && x <= pit.max.x &&
          z >= pit.min.z && z <= pit.max.z && !level.pitMissesPoly(pit, x, z)) return true;
    }
    return false;
  }

  private draw(feet: THREE.Vector3, floor: number | null, normal: THREE.Vector3): void {
    const marker = this.marker;
    marker.visible = false;
    if (floor === null || this.support === 'grounded') return;
    const height = Math.max(0, feet.y - floor);
    const plate = this.overPad && !this.pool?.visible;
    this.showBorder(plate);
    const fade = THREE.MathUtils.clamp((height - .3) / 1.5, 0, 1);
    this.material.opacity = plate ? 1 : .85 * (this.support === 'air' ? Math.max(.5, fade) : fade);
    if (this.pool) this.pool.material.opacity = this.material.opacity;
    marker.visible = this.material.opacity > .02;
    marker.position.set(feet.x, floor + .05, feet.z);
    marker.quaternion.setFromUnitVectors(UP, normal).multiply(FLAT);
    marker.scale.setScalar(plate ? 1 : Math.min(1.6, .9 + height * .06));
  }
}
