import * as THREE from 'three';
import { LukeStage } from './lukeStage';
import { LukeIsland } from './lukeIsland';
import type { TitanRig } from './titanRig';
import { TITAN_END_X, TITAN_DECK_Y, TITAN_STAGE } from '../levels/caldera-vert';

// The pillar, landing and island live in the world frame. The stone halfpipe rides with
// the stage, along with the original front-facing marks. Only the level data and the
// encounter's solids provide actual support.
/** The shelf of rock under the stage that the beaten titan drops it onto (world): its flat top, and how far its top
 * runs either side of the middle. Deep enough to be out of a landscape shot until the stage falls to it, but a tall
 * (portrait) frame sees that far down, so it is shown only from his defeat on, in the flash of the rock that ends
 * him (showShelf). It is never shown with the first round's pillar, which stands and falls where it lies. */
export const TITAN_SHELF = { top: -24, half: 22 } as const;
const FRONT_Z = 3.04; // the stage's front face (the pipe and its slab are 6 m deep)
const TARGET_Z = -1.42; // keep airborne warnings behind the rider and the board
const MARK_HOT = new THREE.Color(0xffd36a), MARK_COLD = new THREE.Color(0xff4a1a);

export type MarkKind = 'strike' | 'beam' | 'sweep' | 'ring';

/** One telegraph: a glowing band on the stage's front face and a beam (or a ring) facing the lens. */
export class TitanMark {
  readonly group = new THREE.Group();
  private readonly band: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly beam: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  /** 0 hidden .. 1 about to land. */
  heat = 0;
  /** Drawn by a move this step (a mark no move draws goes out). */
  touched = false;
  private pulse = 0;

  constructor(gradient: THREE.Texture) {
    const material = (color: number, map: THREE.Texture | null): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({
      color, map, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    });
    this.band = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(0xff5a1f, null));
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), material(0xff7a2a, gradient));
    // A bright inner wire with a dark lip on each side. At the opening camera
    // distance the full stroke is only about five pixels across.
    const segments = 64;
    const intensity = [.16, .47, 1, 1, .76, .32, .082];
    const ring = new THREE.RingGeometry(.82, 1, segments, intensity.length - 1);
    const colors = new THREE.BufferAttribute(new Float32Array(ring.attributes.position.count * 3), 3);
    for (let i = 0; i < colors.count; ++i) {
      const value = intensity[Math.floor(i / (segments + 1))];
      colors.setXYZ(i, value, value * 1.65, value * 1.74);
    }
    ring.setAttribute('color', colors);
    this.ring = new THREE.Mesh(ring, material(0xff5a1f, null));
    this.ring.material.vertexColors = true;
    this.ring.material.forceSinglePass = true;
    for (const mesh of [this.band, this.beam, this.ring]) { mesh.renderOrder = 6; mesh.frustumCulled = false; this.group.add(mesh); }
    this.group.visible = false;
  }

  /** A mark over level x from x0 to x1, on a surface at `floor`, its beam `height` tall. */
  strike(x0: number, x1: number, floor: number, height: number, onDeck: boolean): void {
    const w = Math.max(.4, x1 - x0), cx = (x0 + x1) / 2;
    this.band.visible = onDeck;
    this.band.position.set(cx, TITAN_DECK_Y - .32, FRONT_Z); this.band.scale.set(w, .62, 1);
    this.beam.visible = true; this.ring.visible = false;
    this.beam.position.set(cx, floor, TARGET_Z); this.beam.scale.set(w, height, 1);
    this.group.visible = true; this.touched = true;
  }

  /** A streak along the stage from x0 to x1, between heights y0 and y1 (a sweep's path). */
  sweep(x0: number, x1: number, y0: number, y1: number): void {
    const w = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
    this.band.visible = true; this.beam.visible = false; this.ring.visible = false;
    this.band.position.set(cx, (y0 + y1) / 2, TARGET_Z); this.band.scale.set(w, Math.max(.1, y1 - y0), 1);
    this.group.visible = true; this.touched = true;
  }

  /** A ring facing the lens round level (x, y). */
  circle(x: number, y: number, radius: number): void {
    this.band.visible = false; this.beam.visible = false; this.ring.visible = true;
    this.ring.position.set(x, y, TARGET_Z + .02); this.ring.scale.setScalar(radius);
    this.group.visible = true; this.touched = true;
  }

  hide(): void { this.heat = 0; this.group.visible = false; }

  present(dt: number): void {
    if (!this.group.visible) return;
    this.pulse += dt * (6 + this.heat * 14);
    const flicker = .78 + .22 * Math.sin(this.pulse);
    const k = THREE.MathUtils.clamp(this.heat, 0, 1);
    this.band.material.opacity = (.35 + .6 * k) * flicker;
    this.beam.material.opacity = (.08 + .3 * k) * flicker;
    this.ring.material.opacity = (.62 + .38 * k) * (.35 + .65 * flicker);
    this.band.material.color.copy(MARK_COLD).lerp(MARK_HOT, k * k);
    this.ring.material.color.copy(this.band.material.color);
  }

  dispose(): void {
    for (const mesh of [this.band, this.beam, this.ring]) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
}

export class TitanArena {
  readonly ready: Promise<void>;
  private readonly stone: LukeStage;
  private readonly island: LukeIsland;
  private clock = 0;
  readonly world = new THREE.Group();
  readonly stage = new THREE.Group();
  /** The first round's pillar and the fulcrum it rocks the stage on (world). */
  readonly pillar = new THREE.Group();
  readonly marks: TitanMark[] = [];
  private readonly flingBands: THREE.Mesh[] = [];
  private readonly slickBands: THREE.Mesh[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];
  private pillarFall = -1;
  private readonly pillarHome = new THREE.Vector3();
  /** The rock shelf the stage is dropped onto at the end (world). */
  private readonly shelf = new THREE.Group();

  constructor(root: THREE.Object3D, rig: TitanRig) {
    this.world.name = 'Titan arena (world)';
    this.stage.name = 'Titan arena (stage marks)';
    this.shelf.visible = false;
    this.world.add(this.pillar, this.shelf);
    this.stone = new LukeStage(this.stage, this.pillar, this.shelf, TITAN_SHELF, rig.palmShadows);
    this.island = new LukeIsland(this.world, this.stage, {
      root, rig, pillar: this.pillar, shelf: this.shelf, shelfHalf: TITAN_SHELF.half,
    });
    this.ready = Promise.all([this.stone.ready,this.island.ready]).then(() => undefined);
    // Telegraph marks, pooled.
    const beam = verticalFade();
    this.textures.push(beam);
    for (let i = 0; i < 6; i++) {
      const mark = new TitanMark(beam);
      this.marks.push(mark);
      this.stage.add(mark.group);
    }
    // The first round's fling zones: hazard stripes on the front face of each deck's outer end.
    const stripes = stripeTexture();
    this.textures.push(stripes);
    const flingMaterial = new THREE.MeshBasicMaterial({ map: stripes, transparent: true, opacity: .92, depthWrite: false });
    this.materials.push(flingMaterial);
    const flingGeometry = new THREE.PlaneGeometry(4, .55);
    this.geometries.push(flingGeometry);
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(flingGeometry, flingMaterial);
      band.scale.x = side;
      band.position.set(side * (TITAN_END_X - 2), TITAN_DECK_Y - .3, FRONT_Z - .01);
      band.renderOrder = 5;
      this.stage.add(band);
      this.flingBands.push(band);
    }
    // Slick decks (rounds two and three): a cold sheen along the front of each deck.
    const sheen = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: .55, depthWrite: false, toneMapped: false });
    this.materials.push(sheen);
    const sheenGeometry = new THREE.PlaneGeometry(TITAN_STAGE.deck, .16);
    this.geometries.push(sheenGeometry);
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(sheenGeometry, sheen);
      band.position.set(side * (TITAN_END_X - TITAN_STAGE.deck / 2), TITAN_DECK_Y - .07, FRONT_Z - .005);
      band.renderOrder = 5;
      this.stage.add(band);
      this.slickBands.push(band);
    }
    this.pillarHome.copy(this.pillar.position);
  }

  /** Which round the stage is in: fling stripes in the first, slick sheen after it, the pillar gone. (The shelf is
   * hidden again: showShelf.) */
  setRound(round: number): void {
    for (const band of this.flingBands) band.visible = round === 1;
    for (const band of this.slickBands) band.visible = round > 1;
    this.island.leaves?.clear();
    this.pillarFall = -1;
    this.pillar.visible = round === 1;
    this.shelf.visible = false;
    this.pillar.position.copy(this.pillarHome);
    this.pillar.rotation.set(0, 0, 0);
  }

  /** The shelf below, for the stage he drops onto it. */
  showShelf(): void { this.shelf.visible = true; }

  /** The pillar breaks under the stage as he tears it away, and drops into the abyss. */
  dropPillar(): void { if (this.pillar.visible && this.pillarFall < 0) this.pillarFall = 0; }

  scatterLeaves(height: number, speed: number, gravity: number): void {
    this.island.leaves?.release(this.clock,height,speed,gravity);
  }

  update(dt: number, defeatTime: number): void {
    this.clock += dt;
    this.island.update(this.clock, defeatTime);
    if (this.pillarFall >= 0) {
      this.pillarFall += dt;
      const t = this.pillarFall;
      this.pillar.position.set(this.pillarHome.x + t * 1.6, this.pillarHome.y - 9 * t * t, this.pillarHome.z - t * 2);
      this.pillar.rotation.z = -.18 * t * t;
      if (t > 4) { this.pillar.visible = false; this.pillarFall = -1; }
    }
  }

  present(dt: number, rider?: THREE.Vector3, head?: THREE.Vector3, feet?: readonly THREE.Vector3[]): void {
    this.stone.contact(rider, head, feet);
    for (const mark of this.marks) mark.present(dt);
  }

  dispose(): void {
    this.world.removeFromParent(); this.stage.removeFromParent();
    this.island.dispose();
    this.stone.dispose();
    for (const mark of this.marks) mark.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}

/** Warning light just above a threatened deck. */
function verticalFade(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4; canvas.height = 128;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, '#fff');
    g.addColorStop(.25, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 4, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Gold in black jade. The chevrons point outwards on each end, over exactly the
// same launch zones and behind the same timed strike warning as the old stripes.
function stripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 72;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createLinearGradient(0, 0, 0, 72);
    g.addColorStop(0, '#ed8b18'); g.addColorStop(.25, '#fff59b');
    g.addColorStop(.59, '#ffcd38'); g.addColorStop(1, '#cf6909');
    c.fillStyle = g; c.fillRect(0,0,512,72);
    c.fillStyle = '#062425'; c.fillRect(4,5,504,62);
    c.fillStyle = g;
    for (let x = 10; x < 480; x += 70) {
      c.beginPath(); c.moveTo(x,10); c.lineTo(x+35,10); c.lineTo(x+61,36);
      c.lineTo(x+35,62); c.lineTo(x,62); c.lineTo(x+24,36); c.closePath(); c.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
