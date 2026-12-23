import * as THREE from 'three';
import type { Level } from '../level';
import { Rail } from '../rails';
import { puffs } from '../puffs';
import { TUNING } from '../tuning';
import { litByGaze, type GazeLight } from './gorgonGaze';
import type { LookingGlass } from './gorgonGlass';
import { Dice, disposeTree, glowTexture, Kit, steady, wrap } from './gorgonKit';
import { LANE_GAP, LANES, laneX } from './gorgonLanes';
import { FLAT, LIP, OUTSIDE, sidesGeometry, sillGeometry, standing } from './gorgonSides';

// THE LINE: a ruined sea viaduct with three rails on it, made for as long as the chase lasts. Tiles of it
// are laid far ahead of the wagon, always whole. Her wagon runs over them some thirty metres ahead of the
// rider, and what it leaves behind it is what the rider gets: the deck and its rails, the rails on bare
// girders over the sea, or nothing but the piers. A rail he can grind is one long line per lane, which
// grows at the horizon and is cut where she breaks it, so no joint ever pops him off.
//
// Distance along the line is `s`, forward: a point is (origin + x, y, -s) in the level's space.

/** The rails lie nearly flush with the deck: a rolling board crosses them. */
export const RAIL_Y = .14;
export const DECK_HALF = 5.4;
/** Length of a tile of track. A lane with a tile's rail out is a lane to leave: a full hop at cruise falls short. */
export const TILE = 8;
const BEHIND = 5, AHEAD = 24, SLOTS = BEHIND + AHEAD;
const PIER_EVERY = 3;
/** The pace of a grind on the line: a slow one is drawn up to it, and a fast one settles back. */
const PACE = 13;
const GONE_Y = -900;

/** What her wagon leaves of a tile. */
export interface TileState { deck: boolean; rails: readonly [boolean, boolean, boolean]; frame: boolean; }
export const WHOLE: TileState = { deck: true, rails: [true, true, true], frame: true };
export const BARE: TileState = { deck: false, rails: [true, true, true], frame: true };
/** Ground to come down on and nothing to grind: for when what is to be ground is hers. */
export const PLANKS: TileState = { deck: true, rails: [false, false, false], frame: true };
export const RAZED: TileState = { deck: false, rails: [false, false, false], frame: false };

const STONE = 0x7f879f, STONE_DARK = 0x565d78, SLATE = 0x434a62, TIMBER = 0x54384a, STEEL = 0x3a4763;
const PALE = new THREE.Color(0xc9cfd6), WHITE = new THREE.Color(1, 1, 1);
const DOWN_SEA = -27;
/** The lamp posts stand this far out, and the lamp hangs this far in from the post. */
const POST_X = OUTSIDE + .5, LAMP_IN = .35, LAMP_Y = 3.05;

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

interface Span { rail: Rail; s0: number; s1: number; }

/** One lane's grindable line: the stretches of it that stand, nearest first. */
class RailLine {
  readonly spans: Span[] = [];
  private readonly free: Rail[] = [];
  readonly rails: Rail[] = [];
  origin = 0;

  constructor(readonly x: number, readonly y: number, count: number, name: string) {
    for (let i = 0; i < count; i++) {
      // (drawn by the tiles: the rail itself is only the line to ride)
      const rail = new Rail([new THREE.Vector3(x, GONE_Y, 0), new THREE.Vector3(x, GONE_Y, -1)], false);
      rail.grindable = false; rail.object.name = name; rail.drive = PACE; rail.settle = 1.6; steady(rail, .3); rail.flush = true;
      this.rails.push(rail); this.free.push(rail);
    }
  }

  private place(span: Span): void {
    const { rail } = span;
    rail.points[0].set(this.origin + this.x, this.y, -span.s0);
    rail.points[1].set(this.origin + this.x, this.y, -Math.max(span.s1, span.s0 + .5));
    rail.rebake();
  }

  clear(): void {
    for (const span of this.spans) this.retire(span);
    this.spans.length = 0;
  }

  private retire(span: Span): void {
    span.rail.grindable = false;
    span.rail.points[0].y = span.rail.points[1].y = GONE_Y; span.rail.rebake();
    this.free.push(span.rail);
  }

  /** The line stands from `s0` to `s1`: joined to the last stretch if it ends there, or a stretch of its own. */
  extend(s0: number, s1: number): void {
    const last = this.spans[this.spans.length - 1];
    if (last && last.s1 >= s0 - .01) { if (s1 > last.s1) { last.s1 = s1; this.place(last); } return; }
    const rail = this.free.shift();
    if (!rail) return;
    const span = { rail, s0, s1 };
    rail.grindable = true; this.spans.push(span); this.place(span);
  }

  /** Nothing of the line stands between s0 and s1. A stretch is cut at its far end, so a rider on what is left keeps
   * his place on it; what stands beyond the cut is a stretch of its own. */
  cut(s0: number, s1: number): void {
    for (let i = this.spans.length - 1; i >= 0; i--) {
      const span = this.spans[i];
      if (span.s1 <= s0 || span.s0 >= s1) continue;
      const beyond = span.s1 > s1 + .5 ? span.s1 : null;
      if (span.s0 >= s0 - .5) { this.retire(span); this.spans.splice(i, 1); }
      else { span.s1 = s0; this.place(span); }
      if (beyond !== null) {
        const rail = this.free.shift();
        if (rail) { const next = { rail, s0: s1, s1: beyond }; rail.grindable = true; this.spans.push(next); this.place(next); this.spans.sort((a, b) => a.s0 - b.s0); }
      }
    }
  }

  /** Nothing of the line is left behind `s`. (The stretch he is riding is cut to there when he is off it: his place on it is
   * measured from its near end.) */
  drop(s: number, ridden: Rail | null): void {
    while (this.spans.length && this.spans[0].s1 < s) this.retire(this.spans.shift()!);
    const first = this.spans[0];
    if (first && first.s0 < s && first.rail !== ridden) { first.s0 = s; this.place(first); }
  }

  at(s: number): Span | null { return this.spans.find(span => s >= span.s0 && s <= span.s1) ?? null; }
  owns(rail: Rail | null): boolean { return !!rail && this.spans.some(span => span.rail === rail); }
}

interface Debris { x: number; y: number; z: number; px: number; py: number; pz: number; vx: number; vy: number; vz: number;
  ax: number; ay: number; az: number; spin: number; turn: number; sx: number; sy: number; sz: number; life: number; }
const DEBRIS = 220;

export class GorgonTrack {
  readonly root = new THREE.Group();
  /** x of the middle lane in the level. */
  origin = 0;
  private readonly lanes: RailLine[];
  private readonly edges: RailLine[];
  private readonly floors: THREE.Mesh[] = [];
  private readonly walls: THREE.Mesh[] = [];
  private readonly state: TileState[] = [];
  private readonly tileOf = new Int32Array(SLOTS).fill(-999999);
  private readonly pale = new Float32Array(SLOTS * LANES);
  private nextTile = 0;
  /** The last tile her wagon has been over. */
  private passed = -1;
  /** There are no sides from here on: a quay is not a trough. */
  private sidesTo = 1e9;
  private readonly decks: THREE.InstancedMesh[];
  private readonly sides: THREE.InstancedMesh[];
  /** Across the line behind him where it starts, and where along it that is. */
  private readonly sill: THREE.Mesh; private sillS = 0;
  private readonly beams: THREE.InstancedMesh;
  private readonly bars: THREE.InstancedMesh;
  private readonly frames: THREE.InstancedMesh;
  private readonly piers: THREE.InstancedMesh;
  private readonly posts: THREE.InstancedMesh;
  private readonly lamps: THREE.InstancedMesh;
  private readonly halos: THREE.InstancedMesh;
  private readonly debrisMesh: THREE.InstancedMesh;
  private readonly debris: Debris[] = [];
  private nextDebris = 0;
  private readonly dice = new Dice(0x1b873593);
  private dirty = true;
  private barsDirty = true;
  /** The rail he is on, if he is on one. */
  ridden: Rail | null = null;
  private riderS = 0;
  /** What is to be torn out from under him. It goes as soon as he is off it, and not before: whoever finds `underFoot` true throws him off. */
  private readonly owed: { line: RailLine; s0: number; s1: number }[] = [];
  get underFoot(): boolean { return this.owed.length > 0; }
  /** What the wagon leaves of each tile; the encounter sets it round by round. */
  plan: (tile: number) => TileState = () => WHOLE;
  /** Told of a tile broken as her wagon passes. */
  onBreak: ((s: number, kind: 'deck' | 'raze') => void) | null = null;

  constructor(level: Level, parent: THREE.Object3D, light: GazeLight) {
    this.root.name = 'Gorgon line'; parent.add(this.root);
    this.lanes = [0, 1, 2].map(lane => new RailLine(laneX(lane), RAIL_Y, 9, `Gorgon rail ${lane}`));
    this.edges = [-1, 1].map(side => new RailLine(side * LIP.x, LIP.y, 6, 'Lip of the trough'));
    // (where she leaves a lane bare he runs on along it: from as far off the line as the ties he sees reach, at his own run)
    // On his board, a hop off it comes down on one of the three; where there is deck to come down on, wherever he likes.
    const lines = this.lanes.flatMap(line => line.rails), none: Rail[] = [];
    for (const rail of lines) { rail.runOn = { reach: 1, speed: TUNING.walkSpeed }; rail.hopsTo = ground => ground ? none : lines; }
    for (const line of this.edges) for (const rail of line.rails) { rail.coping = true; rail.walkable = false; }
    const slab = new THREE.BoxGeometry(DECK_HALF * 2, 1.2, TILE), trough = standing(TILE), laid: THREE.Mesh[] = [];
    const unseen = new THREE.MeshBasicMaterial({ visible: false }); slab.computeBoundingBox();
    for (let i = 0; i < SLOTS; i++) {
      for (const [list, geometry, name] of [[this.floors, slab, 'Viaduct deck'], [this.walls, trough, 'Sides of the trough']] as const) {
        const mesh = new THREE.Mesh(geometry, unseen); mesh.name = name; mesh.visible = false;
        // (ground, and nothing but: a tile that is carried to the horizon must not sweep up whoever is in between)
        Object.assign(mesh.userData, { smoothCollision: true, vert: false,
          edgeGrinding: false, ledgeGrab: false, authoredGround: true, noCameraBlock: true });
        // (steep enough to be flown into, and no box to climb on to; and whoever is knocked flat lies on all of it that is under him)
        Object.assign(mesh.userData, { trough: geometry === trough, laid: () => laid });
        mesh.position.y = GONE_Y; mesh.updateMatrixWorld(true); list.push(mesh); laid.push(mesh);
      }
      this.state.push(RAZED);
    }
    level.addCollisionSurfaces(laid, [...this.lanes, ...this.edges].flatMap(line => line.rails));

    const lit = litByGaze(new THREE.MeshLambertMaterial({ vertexColors: true }), light, 'masonry');
    const gold = litByGaze(railMaterial(), light, 'rail');
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number, name: string, cast = true): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = true;
      for (let i = 0; i < count; i++) mesh.setMatrixAt(i, ZERO);
      this.root.add(mesh);
      return mesh;
    };
    this.decks = [0, 1].map(v => instanced(deckGeometry(v), lit, SLOTS, `Viaduct deck ${v}`, false));
    this.sides = [0, 1].map(v => instanced(sidesGeometry(v, TILE), lit, SLOTS, `Sides of the trough ${v}`, false));
    this.sill = new THREE.Mesh(sillGeometry(), lit); this.sill.name = 'Head of the trough'; this.sill.receiveShadow = true; this.root.add(this.sill);
    this.beams = instanced(beamGeometry(), lit, SLOTS * LANES, 'Rail girders');
    this.bars = instanced(barGeometry(), gold, SLOTS * LANES, 'Rails');
    this.frames = instanced(frameGeometry(), lit, SLOTS, 'Girder bracing', false);
    this.piers = instanced(pierGeometry(), lit, Math.ceil(SLOTS / PIER_EVERY) + 1, 'Viaduct piers', false);
    this.posts = instanced(postGeometry(), lit, SLOTS, 'Lamp posts', false);
    this.lamps = instanced(new THREE.OctahedronGeometry(.17), new THREE.MeshBasicMaterial({ color: 0xffd98a }), SLOTS, 'Lamps', false);
    const glow = glowTexture();
    this.halos = instanced(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ color: 0xffa940, map: glow, transparent: true,
      opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), SLOTS, 'Lamp glow', false);
    this.halos.receiveShadow = false; this.halos.renderOrder = 3; this.halos.visible = !!glow;
    for (const mesh of [this.beams, this.bars]) for (let i = 0; i < SLOTS * LANES; i++) mesh.setColorAt(i, WHITE);
    this.debrisMesh = instanced(new Kit().block(1, 1, 1, .16, 0xffffff).build(), lit, DEBRIS, 'Falling masonry', false);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < DEBRIS; i++) {
      this.debris.push({ x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, ax: 1, ay: 0, az: 0, spin: 0, turn: 0, sx: 1, sy: 1, sz: 1, life: 0 });
      this.debrisMesh.setColorAt(i, WHITE);
    }
  }

  /** What stands behind the rider stands in her mirror too. */
  reflect(glass: LookingGlass): void {
    const lit = glass.seen(new THREE.MeshLambertMaterial({ vertexColors: true })), gold = glass.seen(railMaterial());
    for (const mesh of [...this.decks, ...this.sides, this.beams, this.frames, this.piers, this.posts]) glass.twin(mesh, lit);
    glass.twin(this.bars, gold); glass.twin(this.lamps, glass.seen(new THREE.MeshBasicMaterial({ color: 0xffd98a })));
  }

  // ------------------------------------------------------------ the line --

  /** Lay the line afresh along x = `origin` for a chase that starts at `s`, her wagon at `wagon`. */
  reset(origin: number, s: number, wagon: number): void {
    this.origin = origin;
    for (const line of [...this.lanes, ...this.edges]) { line.clear(); line.origin = origin; }
    for (const piece of this.debris) piece.life = 0;
    this.owed.length = 0; this.ridden = null; this.riderS = s;
    this.tileOf.fill(-999999); this.pale.fill(0); this.sidesTo = 1e9;
    const first = Math.floor(s / TILE) - BEHIND;
    for (let i = 0; i < SLOTS; i++) { this.state[i] = RAZED; this.sink(i); }
    // (far enough in that the lens, behind him, still has the trough under it)
    this.nextTile = first; this.sillS = (first + 2) * TILE; this.sill.position.set(origin, 0, -this.sillS);
    this.passed = first - 1;
    this.lay(first + SLOTS);
    const end = Math.floor(wagon / TILE) - 1;
    while (this.passed < end) this.leave(++this.passed, WHOLE, true);
    this.dirty = this.barsDirty = true;
  }

  private slot(tile: number): number { return wrap(tile, SLOTS); }
  private holds(tile: number): boolean { return this.tileOf[this.slot(tile)] === tile; }

  private lay(until: number): void {
    while (this.nextTile < until) {
      const tile = this.nextTile++, slot = this.slot(tile);
      this.tileOf[slot] = tile; this.state[slot] = WHOLE;
      for (let lane = 0; lane < LANES; lane++) { this.pale[slot * LANES + lane] = 0; this.lanes[lane].extend(tile * TILE, (tile + 1) * TILE); }
      const floor = this.floors[slot], wall = this.walls[slot];
      floor.position.set(this.origin, -.6, -(tile + .5) * TILE); floor.updateMatrixWorld(true);
      if (tile * TILE < this.sidesTo) {
        for (const edge of this.edges) edge.extend(tile * TILE, (tile + 1) * TILE);
        wall.position.set(this.origin, 0, floor.position.z); wall.updateMatrixWorld(true);
      }
      this.dirty = this.barsDirty = true;
    }
  }

  private sink(slot: number, whole = true): void {
    for (const mesh of whole ? [this.floors[slot], this.walls[slot]] : [this.walls[slot]]) { mesh.position.y = GONE_Y; mesh.updateMatrixWorld(true); }
  }

  /** From `s` (the start of a tile) on, the deck has no sides to it. */
  open(s: number): void {
    this.sidesTo = s; this.dirty = true;
    for (const edge of this.edges) edge.cut(s, 1e9);
    for (let slot = 0; slot < SLOTS; slot++) if (this.tileOf[slot] * TILE >= s) this.sink(slot, false);
  }

  /** Her wagon has been over this tile, and leaves it so. */
  private leave(tile: number, plan: TileState, quiet = false): void {
    if (!this.holds(tile)) return;
    const slot = this.slot(tile), was = this.state[slot], s0 = tile * TILE, s1 = s0 + TILE;
    // (a rail already broken there stays broken)
    const next: TileState = was.rails.every(Boolean) ? plan : { ...plan, rails: [plan.rails[0] && was.rails[0], plan.rails[1] && was.rails[1], plan.rails[2] && was.rails[2]] };
    this.state[slot] = next;
    this.dirty = this.barsDirty = true;
    if (was.deck && !next.deck) {
      this.sink(slot);
      if (!quiet) this.crumble(s0, next.frame ? 'deck' : 'raze');
    }
    if (!quiet) for (let lane = 0; lane < LANES; lane++) if (was.rails[lane] && !next.rails[lane]) this.throwRail(lane, s0);
    for (let lane = 0; lane < LANES; lane++) if (!next.rails[lane]) this.cut(this.lanes[lane], s0, s1);
    if (!next.deck) for (const edge of this.edges) this.cut(edge, s0, s1);
  }

  private cut(line: RailLine, s0: number, s1: number): void {
    if (this.ridden && line.at(this.riderS)?.rail === this.ridden && this.riderS > s0 - .5 && this.riderS < s1) this.owed.push({ line, s0, s1 }); else line.cut(s0, s1);
  }

  /** One step: lay what the horizon needs, and let the wagon, its rear at `wagon`, leave its mark. */
  update(dt: number, rider: number, wagon: number): void {
    this.riderS = rider;
    for (let i = this.owed.length - 1; i >= 0; i--) { const { line, s0, s1 } = this.owed[i]; if (!line.owns(this.ridden)) { this.owed.splice(i, 1); line.cut(s0, s1); } }
    this.lay(Math.floor(rider / TILE) - BEHIND + SLOTS);
    const end = Math.floor(wagon / TILE) - 1;
    while (this.passed < end) { const tile = ++this.passed; this.leave(tile, this.plan(tile)); }
    for (const line of [...this.lanes, ...this.edges]) line.drop(this.tail, this.ridden);
    this.stepDebris(dt);
  }

  /** Take a lane's rail out from s0 to s1 (whole tiles), where the wagon has passed. */
  breakLane(lane: number, s0: number, s1: number, stone = false): void {
    for (let tile = Math.floor(s0 / TILE); tile < Math.ceil(s1 / TILE); tile++) {
      if (!this.holds(tile)) continue;
      const slot = this.slot(tile), was = this.state[slot];
      if (!was.rails[lane]) continue;
      const rails: [boolean, boolean, boolean] = [...was.rails]; rails[lane] = false;
      this.state[slot] = { ...was, rails };
      this.throwRail(lane, tile * TILE, stone);
      this.barsDirty = true;
    }
    this.cut(this.lanes[lane], Math.floor(s0 / TILE) * TILE, Math.ceil(s1 / TILE) * TILE);
  }

  /** Something has been over the line, up to s, that nothing stands up to. (He is ahead of it: the lines he may be on are let be.) */
  wreck(s: number): void {
    for (let slot = 0; slot < SLOTS; slot++) {
      const tile = this.tileOf[slot], state = this.state[slot]; if (tile <= -999999 || (tile + 1) * TILE > s || (!state.deck && !state.frame)) continue;
      const deck = state.deck; this.state[slot] = RAZED; this.sink(slot); this.dirty = this.barsDirty = true;
      if (deck) this.crumble(tile * TILE, 'raze'); else for (let lane = 0; lane < LANES; lane++) if (state.rails[lane]) this.throwRail(lane, tile * TILE);
    }
  }

  /** Turn a lane to stone (0..1) from s0 to s1: how pale its rail and girder are drawn. */
  petrify(lane: number, s0: number, s1: number, amount: number): void {
    for (let tile = Math.floor(s0 / TILE); tile < Math.ceil(s1 / TILE); tile++)
      if (this.holds(tile)) this.pale[this.slot(tile) * LANES + lane] = Math.max(this.pale[this.slot(tile) * LANES + lane], amount);
    this.barsDirty = true;
  }

  deckAt(s: number): boolean { const tile = Math.floor(s / TILE); return this.holds(tile) && this.state[this.slot(tile)].deck; }
  /** Wherever the deck stands its sides stand, but for the quay's. */
  sidesAt(s: number): boolean { return s < this.sidesTo && this.deckAt(s); }
  /** The first stretch of the line from s0 to s1 that has sides: from and to, the same if there is none. */
  sidesAlong(s0: number, s1: number): [number, number] {
    let a = s0; while (a < s1 && !this.sidesAt(a)) a = (Math.floor(a / TILE) + 1) * TILE;
    let b = a; while (b < s1 && this.sidesAt(b)) b = (Math.floor(b / TILE) + 1) * TILE;
    return [Math.min(a, s1), Math.min(b, s1)];
  }
  /** How far back he can go: to the sill, or to where what is left of the line behind him ends. */
  get tail(): number { return Math.max(this.sillS, (this.nextTile - SLOTS) * TILE); }
  railAt(lane: number, s: number): boolean { return this.laneRail(lane, s) !== null; }
  laneRail(lane: number, s: number): Rail | null { return this.lanes[lane].at(s)?.rail ?? null; }
  /** How far a lane's rail stands on from s; s itself if it does not. */
  railEnd(lane: number, s: number): number { return this.lanes[lane].at(s)?.s1 ?? s; }
  /** The lane this rail is the line of, or -1. */
  laneOfRail(rail: Rail | null): number { return this.lanes.findIndex(line => line.owns(rail)); }
  isEdge(rail: Rail | null): boolean { return this.edges.some(line => line.owns(rail)); }
  /** How fast the needle goes on all there is of it to grind, of an ordinary bar's pace. */
  set needle(pace: number) { for (const line of [...this.lanes, ...this.edges]) for (const rail of line.rails) rail.needlePace = pace; }

  // ---------------------------------------------------------- the breaking --

  private piece(x: number, y: number, z: number, vx: number, vy: number, vz: number, sx: number, sy: number, sz: number, color: THREE.Color, life = 3): void {
    const i = this.nextDebris; this.nextDebris = (i + 1) % DEBRIS;
    const d = this.debris[i], dice = this.dice;
    d.x = d.px = x; d.y = d.py = y; d.z = d.pz = z; d.vx = vx; d.vy = vy; d.vz = vz;
    d.sx = sx; d.sy = sy; d.sz = sz; d.life = life; d.turn = 0; d.spin = dice.range(1.5, 6) * dice.sign();
    const a = dice.range(0, Math.PI * 2), b = dice.range(-1, 1), r = Math.sqrt(1 - b * b);
    d.ax = Math.cos(a) * r; d.ay = b; d.az = Math.sin(a) * r;
    this.debrisMesh.setColorAt(i, color); this.debrisMesh.instanceColor!.needsUpdate = true;
  }

  /** The deck of the tile at s0 falls into the sea. */
  private crumble(s0: number, kind: 'deck' | 'raze'): void {
    const dice = this.dice, x0 = this.origin;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x = -4 + i * 2.7 + dice.range(-.4, .4), z = s0 + 1.3 + j * 2.7;
      _c.set(dice.next() < .3 ? TIMBER : STONE_DARK).multiplyScalar(dice.range(.8, 1.25));
      this.piece(x0 + x, -.4, -z, x * dice.range(.1, .5), dice.range(0, 5), -dice.range(0, 7), dice.range(1.6, 2.6), dice.range(.35, .7), dice.range(1.6, 2.6), _c);
    }
    // (and its sides go over outward)
    if (s0 < this.sidesTo) for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      const up = dice.next();
      _c.set(STONE).multiplyScalar(dice.range(.8, 1.2));
      this.piece(x0 + side * (5.2 + up * 1.8), .1 + up * 1.4, -(s0 + .8 + i * 1.6), side * dice.range(1, 6), dice.range(0, 6), -dice.range(0, 7), dice.range(.6, 1.2), dice.range(.35, .6), dice.range(1.1, 2), _c);
    }
    for (const x of [-4, 0, 4]) puffs.burst('dustLandHeavy', x0 + x, -.2, -(s0 + 4), { strength: 1.1, count: 3, surface: 'stone', ambient: true });
    this.onBreak?.(s0 + TILE / 2, kind);
  }

  private throwRail(lane: number, s0: number, stone = false): void {
    const dice = this.dice, x = this.origin + laneX(lane);
    for (let i = 0; i < 3; i++) {
      _c.copy(stone ? PALE : _c.set(i ? 0x8a6a3a : STEEL)).multiplyScalar(dice.range(.8, 1.1));
      this.piece(x + dice.range(-.3, .3), 0, -(s0 + 1.4 + i * 2.6), dice.range(-3, 3), dice.range(2, 7), -dice.range(0, 5), stone ? .8 : .18, stone ? .5 : .18, dice.range(1.6, 2.8), _c, 2.4);
    }
    puffs.burst('dustLand', x, .1, -(s0 + TILE / 2), { strength: .9, surface: 'stone', ambient: true });
  }

  private stepDebris(dt: number): void {
    for (const d of this.debris) {
      if (d.life <= 0) continue;
      d.life -= dt; d.px = d.x; d.py = d.y; d.pz = d.z;
      d.vy -= 24 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.turn += d.spin * dt;
      if (d.y < DOWN_SEA) d.life = 0;
    }
  }

  // ------------------------------------------------------------ the picture --

  present(alpha: number): void {
    if (this.dirty) this.placeTiles();
    if (this.barsDirty) this.placeBars();
    let any = false;
    for (let i = 0; i < DEBRIS; i++) {
      const d = this.debris[i];
      if (d.life <= 0) { this.debrisMesh.setMatrixAt(i, ZERO); continue; }
      any = true;
      _p.set(d.px + (d.x - d.px) * alpha, d.py + (d.y - d.py) * alpha, d.pz + (d.z - d.pz) * alpha);
      _q.setFromAxisAngle(_s.set(d.ax, d.ay, d.az), d.turn);
      const shrink = Math.min(1, d.life * 3);
      this.debrisMesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(d.sx * shrink, d.sy * shrink, d.sz * shrink)));
    }
    this.debrisMesh.visible = any; this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  private placeTiles(): void {
    this.dirty = false;
    let pier = 0;
    for (let slot = 0; slot < SLOTS; slot++) {
      const tile = this.tileOf[slot], state = this.state[slot], z = -(tile + .5) * TILE;
      const variant = wrap(tile * 7 + (tile >> 2), 2), turned = wrap(tile, 3) === 0;
      _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, turned ? Math.PI : 0);
      for (let v = 0; v < 2; v++) {
        this.decks[v].setMatrixAt(slot, state.deck && v === variant ? _m.compose(_p.set(this.origin, 0, z), _q, _s.set(1, 1, 1)) : ZERO);
        this.sides[v].setMatrixAt(slot, state.deck && tile * TILE < this.sidesTo && v === variant ? _m.makeTranslation(this.origin, 0, z) : ZERO);
      }
      this.frames.setMatrixAt(slot, state.frame ? _m.makeTranslation(this.origin, 0, z) : ZERO);
      const stands = tile > -999999 && wrap(tile, PIER_EVERY) === 0, at = -tile * TILE, side = wrap(tile, PIER_EVERY * 2) ? -1 : 1, lamp = this.origin + side * (POST_X - LAMP_IN);
      this.posts.setMatrixAt(slot, stands ? _m.compose(_p.set(this.origin + side * POST_X, 0, at), _q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, side < 0 ? 0 : Math.PI), _s.set(1, 1, 1)) : ZERO);
      this.lamps.setMatrixAt(slot, stands ? _m.makeTranslation(lamp, LAMP_Y, at) : ZERO);
      this.halos.setMatrixAt(slot, stands ? _m.makeTranslation(lamp, LAMP_Y, at + .3) : ZERO);
      if (stands && pier < this.piers.count) this.piers.setMatrixAt(pier++, _m.makeTranslation(this.origin, 0, at));
    }
    while (pier < this.piers.count) this.piers.setMatrixAt(pier++, ZERO);
    this.sill.visible = this.deckAt(this.sillS);
    for (const mesh of [...this.decks, ...this.sides, this.frames, this.posts, this.lamps, this.halos, this.piers]) mesh.instanceMatrix.needsUpdate = true;
  }

  private placeBars(): void {
    this.barsDirty = false;
    for (let slot = 0; slot < SLOTS; slot++) {
      const tile = this.tileOf[slot], state = this.state[slot];
      for (let lane = 0; lane < LANES; lane++) {
        const i = slot * LANES + lane, on = state.rails[lane];
        if (on) _m.makeTranslation(this.origin + laneX(lane), 0, -(tile + .5) * TILE);
        this.bars.setMatrixAt(i, on ? _m : ZERO);
        this.beams.setMatrixAt(i, on ? _m : ZERO);
        const k = this.pale[i];
        this.bars.setColorAt(i, _c.copy(WHITE).lerp(PALE, k * .5)); this.beams.setColorAt(i, _c.copy(WHITE).lerp(_s2, k));
      }
    }
    for (const mesh of [this.bars, this.beams]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
  }

  dispose(): void { this.root.removeFromParent(); disposeTree(this.root); for (const mesh of [...this.floors, ...this.walls]) mesh.removeFromParent(); }

  get diagnostics() {
    return { tiles: [this.nextTile - SLOTS, this.nextTile], passed: this.passed,
      lanes: this.lanes.map(line => line.spans.map(span => [span.s0, span.s1])) };
  }
}
/** (pale beams are lifted past their own dark paint) */
const _s2 = new THREE.Color(2.6, 2.6, 2.4);

// ------------------------------------------------------------ the masonry --

function deckGeometry(variant: number): THREE.BufferGeometry {
  const dice = new Dice(0x9e3779b9 + variant * 7717), kit = new Kit(dice), w = DECK_HALF * 2;
  kit.box(w - .3, .7, TILE, SLATE, { y: -.43 });
  // Ballast: a scatter of stones half sunk in the bed, clear of the rails and of the sides.
  for (let i = 0; i < 46; i++) {
    const x = dice.range(-FLAT + .3, FLAT - .3), z = dice.range(-TILE / 2 + .2, TILE / 2 - .2), k = dice.range(.18, .42);
    kit.block(k, .2, k * dice.range(.7, 1.2), .05, 0x4d556e, { x, y: -.1, z, ry: dice.range(0, 3) }, .22);
  }
  for (let i = 0; i < 5; i++) kit.block(FLAT * 2 - .1 + dice.range(-.25, 0), .16, .56, .04, TIMBER, { x: dice.range(-.1, .1), y: -.075, z: -3.2 + i * 1.6, ry: dice.range(-.012, .012) }, .16);
  // Along its sides, the cornice and its brackets.
  for (const side of [-1, 1]) {
    kit.block(.5, .4, TILE, .1, STONE_DARK, { x: side * (DECK_HALF - .15), y: -.75 }, .08);
    for (const z of [-2, 2]) kit.block(.45, .8, .7, .12, STONE_DARK, { x: side * (DECK_HALF - .2), y: -1.2, z }, .1);
  }
  return kit.build();
}

/** Under each rail: a girder, its ties, and the iron that holds them. It stays when the deck has gone. */
function beamGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(77));
  kit.box(.62, .1, TILE, STEEL, { y: -.22 }).box(.15, .62, TILE, 0x2c374f, { y: -.55 }).box(.56, .1, TILE, STEEL, { y: -.88 });
  for (let i = 0; i < 5; i++) kit.block(1.75, .17, .5, .04, 0x6d4a52, { y: -.085, z: -3.2 + i * 1.6 }, .14);
  for (const z of [-2.4, 0, 2.4]) for (const x of [-.2, .2]) kit.box(.07, .6, .12, STEEL, { x, y: -.55, z });
  return kit.build();
}

/** Rust, but for the crest: that has been ground bright. (Its colours are how much of the material's gold is left.) */
function barGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(77)), rust = 0xab7189, dark = 0x855a70;
  kit.block(.17, .075, TILE + .02, .028, 0xffffff, { y: RAIL_Y + .055 }).block(.27, .12, TILE + .02, .04, rust, { y: RAIL_Y - .015 }).box(.1, .14, TILE, dark, { y: .05 }).box(.42, .05, TILE, dark, { y: .02 });
  // Where one length is bolted to the next.
  for (const k of [-1, 1]) for (const z of [-TILE / 2 + .42, TILE / 2 - .42]) {
    kit.block(.07, .13, .8, .02, dark, { x: k * .16, y: .1, z });
    for (const at of [-.24, .24]) kit.ball(.045, rust, { x: k * .2, y: .11, z: z + at }, [6, 5]);
  }
  return kit.build();
}

function railMaterial(): THREE.MeshPhongMaterial {
  const material = new THREE.MeshPhongMaterial({ vertexColors: true, color: 0xe9ad4c, emissive: 0xa8620f, emissiveIntensity: .85, specular: 0xfff0c0, shininess: 60 });
  // (rust neither glows nor shines)
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;')
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength *= smoothstep(0.3, 0.9, vColor.g);');
  };
  return material;
}

function frameGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(5)), dark = 0x2f3a53;
  for (const z of [-TILE / 2 + .3, TILE / 2 - .3]) kit.box(LANE_GAP * 2, .2, .22, dark, { y: -.72, z });
  const run = TILE - .6, slope = Math.atan2(run, LANE_GAP), length = Math.hypot(run, LANE_GAP);
  for (const x of [-LANE_GAP / 2, LANE_GAP / 2]) for (const s of [-1, 1]) kit.box(length, .09, .13, dark, { x, y: -.78, ry: s * slope });
  return kit.build();
}

function pierGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(991));
  kit.block(11.4, .7, 3.1, .16, STONE, { y: -1.32 }, .05).block(10.4, .8, 2.5, .16, STONE_DARK, { y: -2.05 });
  for (const x of [-3.3, 3.3]) {
    kit.block(3.1, 1, 2.7, .2, STONE, { x, y: -2.9 }, .06);
    for (let i = 0; i < 9; i++) kit.block(2.6 + i * .06, 2.7, 2.2 + i * .06, .16, i % 2 ? STONE_DARK : 0x656d88, { x: x + (i % 2 ? .05 : -.05), y: -4.7 - i * 2.68 }, .1);
  }
  // The arch between the legs.
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (i + .5) / 7;
    kit.block(1, .9, 2, .12, STONE, { x: Math.cos(a) * 2.2, y: -4.9 + Math.sin(a) * 2.1, rz: a - Math.PI / 2 }, .08);
  }
  return kit.build();
}

/** A lamp on an iron crook, on a bracket off the pier's head: it stands clear of the trough, and of whatever happens to that. */
function postGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(12)), iron = 0x2a3147, reach = POST_X - 5.4;
  kit.block(reach + .3, .3, .5, .06, iron, { x: reach / 2, y: -1.2 }).box(reach * 1.05, .14, .2, iron, { x: reach / 2, y: -1.75, rz: -.42 });
  kit.tube(.09, .14, 4.7, 7, iron, { y: 1.05 }).ball(.17, iron, { y: 3.45 }, [8, 6]);
  kit.tube(.05, .05, .5, 6, iron, { x: .22, y: 3.4, rz: Math.PI / 2 });
  for (const [x, z] of [[-.14, -.14], [.14, -.14], [-.14, .14], [.14, .14]]) kit.box(.035, .5, .035, iron, { x: LAMP_IN + x, y: LAMP_Y, z });
  kit.tube(.03, .27, .2, 4, iron, { x: LAMP_IN, y: 3.4, ry: Math.PI / 4 }).box(.36, .06, .36, iron, { x: LAMP_IN, y: 2.79 });
  return kit.build();
}
