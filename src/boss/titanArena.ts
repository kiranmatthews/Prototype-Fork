import * as THREE from 'three';
import { TITAN_END_X, TITAN_DECK_Y, TITAN_STAGE } from '../levels/caldera-vert';

// THE ARENA, in grey box. Two groups:
//
// `world` is drawn in the world (the encounter carries it round the stage): the pillar the stage
// rocks on in the first round, the rock shelf it is dropped onto at the end, the caldera's walls, a
// glow from the abyss and the mist the titan stands in. Plain blocks in the house greys; nothing here
// is collision (the dropped stage lands on the shelf's top, TITAN_SHELF, in the encounter's own sum).
//
// `stage` is drawn in the level's own space, on the stage: the telegraphs. The fight is read from
// the side, so a mark on a deck is drawn on the deck's FRONT face and as an upright beam, never as
// a decal the lens would see edge on.

const GREYS = { pillar: 0x8f8f8f, rock: 0x7a7a7a, far: 0x9a9fa4, mist: 0x2c2a2e } as const;
/** The shelf of rock under the stage that the beaten titan drops it onto (world): its flat top, and how far its top
 * runs either side of the middle. Deep enough to be out of a landscape shot until the stage falls to it, but a tall
 * (portrait) frame sees that far down, so it is shown only from his defeat on, in the flash of the rock that ends
 * him (showShelf). It is never shown with the first round's pillar, which stands and falls where it lies. */
export const TITAN_SHELF = { top: -24, half: 22 } as const;
const FRONT_Z = 3.04; // the stage's front face (the pipe and its slab are 6 m deep)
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
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40), material(0xff5a1f, null));
    for (const mesh of [this.band, this.beam, this.ring]) { mesh.renderOrder = 6; mesh.frustumCulled = false; this.group.add(mesh); }
    this.group.visible = false;
  }

  /** A mark over level x from x0 to x1, on a surface at `floor`, its beam `height` tall. */
  strike(x0: number, x1: number, floor: number, height: number, onDeck: boolean): void {
    const w = Math.max(.4, x1 - x0), cx = (x0 + x1) / 2;
    this.band.visible = onDeck;
    this.band.position.set(cx, TITAN_DECK_Y - .32, FRONT_Z); this.band.scale.set(w, .62, 1);
    this.beam.visible = true; this.ring.visible = false;
    this.beam.position.set(cx, floor, .6); this.beam.scale.set(w, height, 1);
    this.group.visible = true; this.touched = true;
  }

  /** A streak along the stage from x0 to x1, between heights y0 and y1 (a sweep's path). */
  sweep(x0: number, x1: number, y0: number, y1: number): void {
    const w = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
    this.band.visible = true; this.beam.visible = false; this.ring.visible = false;
    this.band.position.set(cx, (y0 + y1) / 2, .6); this.band.scale.set(w, Math.max(.1, y1 - y0), 1);
    this.group.visible = true; this.touched = true;
  }

  /** A ring facing the lens round level (x, y). */
  circle(x: number, y: number, radius: number): void {
    this.band.visible = false; this.beam.visible = false; this.ring.visible = true;
    this.ring.position.set(x, y, .8); this.ring.scale.setScalar(radius);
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
    this.ring.material.opacity = (.4 + .55 * k) * flicker;
    this.band.material.color.copy(MARK_COLD).lerp(MARK_HOT, k * k);
    this.ring.material.color.copy(this.band.material.color);
  }

  dispose(): void {
    for (const mesh of [this.band, this.beam, this.ring]) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
}

export class TitanArena {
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

  constructor() {
    this.world.name = 'Titan arena (world)';
    this.stage.name = 'Titan arena (stage marks)';
    const solid = (color: number): THREE.MeshStandardMaterial => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: .9, metalness: 0 });
      this.materials.push(m);
      return m;
    };
    const box = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number,
      parent: THREE.Object3D = this.world, rz = 0): THREE.Mesh => {
      const g = new THREE.BoxGeometry(w, h, d);
      this.geometries.push(g);
      const mesh = new THREE.Mesh(g, material);
      mesh.position.set(x, y, z); mesh.rotation.z = rz;
      mesh.castShadow = false; mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    // The pillar: a tapered column out of the abyss, a fulcrum on top under the stage's slab.
    const pillarMaterial = solid(GREYS.pillar);
    const column = new THREE.CylinderGeometry(3.2, 5.6, 110, 6, 1);
    column.translate(0, -55 - 5.4, 0);
    this.geometries.push(column);
    const columnMesh = new THREE.Mesh(column, pillarMaterial);
    columnMesh.receiveShadow = true;
    this.pillar.add(columnMesh);
    const fulcrum = new THREE.CylinderGeometry(.45, 3.2, 2.4, 3, 1);
    fulcrum.rotateY(Math.PI / 6);
    fulcrum.translate(0, -3 - 1.2, 0);
    this.geometries.push(fulcrum);
    this.pillar.add(new THREE.Mesh(fulcrum, pillarMaterial));
    this.world.add(this.pillar);
    // The caldera: walls of grey blocks behind and to the sides, a far rim.
    const rock = solid(GREYS.rock), far = solid(GREYS.far);
    let seed = 0x2f6e1b;
    const rand = (): number => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % 10000) / 10000; };
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI * .92 + (i / 25) * Math.PI * .84;
      const r = 150 + rand() * 40;
      const w = 34 + rand() * 30, h = 70 + rand() * 90, d = 30 + rand() * 20;
      const mesh = box(w, h, d, i % 3 === 0 ? far : rock, Math.cos(a) * r, -60 + h / 2 - rand() * 30, Math.sin(a) * r - 40);
      mesh.rotation.y = -a + Math.PI / 2;
    }
    // The shelf: a block of rock, flat on top where the stage comes down, its front broken by a lower lip and its
    // shoulders falling away either side. (Its top sits a hair under the stage's landing so their faces never fight.)
    const shelfTop = solid(GREYS.far);
    box(2 * TITAN_SHELF.half, 46, 24, rock, 0, TITAN_SHELF.top - .02 - 23, 0, this.shelf);
    box(2 * TITAN_SHELF.half - 1, .5, 23, shelfTop, 0, TITAN_SHELF.top - .27, 0, this.shelf);
    box(30, 4, 5, rock, -2, TITAN_SHELF.top - 3.4, 12.6, this.shelf, .03);
    for (const side of [-1, 1]) {
      box(12, 30, 22, rock, side * (TITAN_SHELF.half + 4), TITAN_SHELF.top - 18, -1, this.shelf, side * .2);
      box(9, 12, 16, far, side * (TITAN_SHELF.half + 9), TITAN_SHELF.top - 13, 3, this.shelf, -side * .14);
    }
    this.shelf.visible = false;
    this.world.add(this.shelf);
    // Ledges and broken slabs nearer, at the sides of the shot, for scale.
    for (const side of [-1, 1]) {
      box(24, 60, 30, rock, side * 66, -44, -30);
      box(16, 34, 18, rock, side * 52, -52, 4, this.world, side * .06);
      box(10, 8, 12, far, side * 58, -20, -12, this.world, -side * .12);
    }
    // The abyss: a warm glow far below, and the mist the titan stands in (it hides where he ends).
    const glow = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: .55, depthWrite: false, toneMapped: false });
    this.materials.push(glow);
    const glowGeometry = new THREE.CircleGeometry(120, 32).rotateX(-Math.PI / 2);
    this.geometries.push(glowGeometry);
    const glowDisc = new THREE.Mesh(glowGeometry, glow);
    glowDisc.position.set(0, -95, -30);
    this.world.add(glowDisc);
    const mist = verticalFade(0x2c2a2e, 0x2c2a2e);
    this.textures.push(mist);
    const mistMaterial = new THREE.MeshBasicMaterial({ map: mist, transparent: true, depthWrite: false, fog: true });
    this.materials.push(mistMaterial);
    const mistGeometry = new THREE.PlaneGeometry(260, 48);
    this.geometries.push(mistGeometry);
    for (const [z, y] of [[-9, -26], [-24, -28], [-48, -30]] as const) {
      const sheet = new THREE.Mesh(mistGeometry, mistMaterial);
      sheet.position.set(0, y, z);
      sheet.renderOrder = 2;
      this.world.add(sheet);
    }
    // Telegraph marks, pooled.
    const beam = verticalFade(0xffffff, 0xffffff, true);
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

  update(dt: number): void {
    if (this.pillarFall >= 0) {
      this.pillarFall += dt;
      const t = this.pillarFall;
      this.pillar.position.set(this.pillarHome.x + t * 1.6, this.pillarHome.y - 9 * t * t, this.pillarHome.z - t * 2);
      this.pillar.rotation.z = -.18 * t * t;
      if (t > 4) { this.pillar.visible = false; this.pillarFall = -1; }
    }
  }

  present(dt: number): void { for (const mark of this.marks) mark.present(dt); }

  dispose(): void {
    this.world.removeFromParent(); this.stage.removeFromParent();
    for (const mark of this.marks) mark.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}

/** A texture that fades from opaque at the bottom to clear at the top (or the other way). */
function verticalFade(bottom: number, top: number, up = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4; canvas.height = 128;
  const c = canvas.getContext('2d');
  if (c) {
    const g = c.createLinearGradient(0, 128, 0, 0);
    const b = new THREE.Color(bottom), t = new THREE.Color(top);
    const css = (col: THREE.Color, a: number): string => `rgba(${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)},${a})`;
    if (up) { g.addColorStop(0, css(b, 1)); g.addColorStop(.25, css(b, .55)); g.addColorStop(1, css(t, 0)); }
    else { g.addColorStop(0, css(b, 1)); g.addColorStop(.55, css(b, .92)); g.addColorStop(1, css(t, 0)); }
    c.fillStyle = g; c.fillRect(0, 0, 4, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function stripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 16;
  const c = canvas.getContext('2d');
  if (c) {
    c.fillStyle = '#f2c230'; c.fillRect(0, 0, 128, 16);
    c.fillStyle = '#1c1c1c';
    for (let x = -16; x < 128; x += 16) { c.beginPath(); c.moveTo(x, 16); c.lineTo(x + 8, 0); c.lineTo(x + 16, 0); c.lineTo(x + 8, 16); c.closePath(); c.fill(); }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
