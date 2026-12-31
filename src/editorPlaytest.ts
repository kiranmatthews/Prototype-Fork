import * as THREE from 'three';
import { CRATE_SIZE } from './crateDimensions';
import type { Crate, CustomComponent, CustomLevelData, Level } from './level';
import type { Player } from './player';

export type EditorTarget = number | 'selected' | 'here' | 'ahead' | 'pointer' | { x: number; y: number };
export type EditorValues = Record<string, string | number>;

export const liveCrates = {
  wood: 'Wood crate', tnt: 'TNT crate', nitro: 'Nitro crate', life: 'Extra life crate',
  multihit: '5-hit crate', bouncy: 'Arrow crate', metalbounce: 'Metal arrow crate',
  metal: 'Metal crate', empty: 'Empty crate',
};
export const placementPlatformThickness = 1;
export interface Placement {
  type: 'crate' | 'platform' | 'wall' | 'ramp';
  kind?: keyof typeof liveCrates;
  at?: 'near' | 'rider' | 'pointer';
  x?: number;
  y?: number;
  z?: number;
  snap?: boolean;
}
export type PointerSample = { x: number; y: number; overCanvas: boolean; canvas?: { x: number; y: number } };
type Point = CustomComponent['p'];

export function pieceLabel(c: CustomComponent): string {
  return c.t === 'crate' ? liveCrates[(c.kind ?? 'wood') as keyof typeof liveCrates] ?? c.kind + ' crate' : c.t;
}

/** Same arithmetic in the inspector and page API. Bare numbers (including
 * negatives) are absolute. No eval, arbitrary paths or partial parses. */
export function editorNumber(input: string | number, current: number): number {
  if (typeof input === 'number') return input;
  if (typeof input !== 'string') return NaN;
  const match = /^(\+=|-=|\*=|\/=)?\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(%)?$/i.exec(input.trim().replace(/−/g, '-'));
  if (!match) return NaN;
  const [, op, raw, percent] = match;
  let n = Number(raw);
  if (percent) {
    if (op === '*=' || op === '/=') return NaN;
    n *= current / 100;
    if (!op && /^[+-]/.test(raw)) return current + n;
  }
  switch (op) {
    case '+=': return current + n;
    case '-=': return current - n;
    case '*=': return current * n;
    case '/=': return current / n;
    default: return n;
  }
}

export function editorField(label: string): string {
  return label.replace(/ °$/, '').replace(/ (\w)/g, (_, c: string) => c.toUpperCase());
}

// These are existing inspector fields. A field may be exposed during play
// only when every owner of its transform can follow it without a level load.
const position = ['x', 'y', 'z'];
function supported(c: Readonly<CustomComponent>, mesh: THREE.Mesh, crate?: Crate): string[] | undefined {
  if (c.lk || c.invisible || c.cue || c.turning || c.seen || c.bridgeSpan || c.outline || c.dkind || c.copies || c.wreck ||
      c.cloudRoad || c.shoreProfile || c.shoreSeaLevel !== undefined || c.artProxy || c.loopKind ||
      c.swimDepth !== undefined || c.outOfBounds || c.lethal ||
      c.burns || c.breakable || c.cameraCutaway || c.tide || mesh.userData.editorGhost || mesh.userData.noWaterShore ||
      mesh.userData.outOfBounds || (!mesh.visible && !crate) || !mesh.matrixAutoUpdate || (mesh as THREE.InstancedMesh).isInstancedMesh)
    return;
  // Crate art is a child of its real, invisible-material collision box.
  // Only the native box is a target. Leave scripted and wired boxes alone.
  if (c.t === 'crate' && crate && !crate.wasOutline && !crate.cargo && !c.drift && !c.strapped &&
      !crate.concealed && !crate.chute && !crate.afloat && Object.prototype.hasOwnProperty.call(liveCrates, c.kind ?? 'wood')) return position;
  if (c.t === 'mover' && mesh.userData.moverId !== undefined && !c.orbit && !c.spin && !c.lit &&
      c.bounce === undefined && !mesh.children.length) return [...position, 'width', 'thickness', 'depth', 'travel', 'speed', 'phase'];
  if (mesh.userData.solidDynamic || mesh.children.length) return;
  if (c.t === 'platform' || c.t === 'wall') {
    if (mesh.geometry.type !== (c.pts ? 'ExtrudeGeometry' : 'BoxGeometry')) return;
    const fields = c.pts ? [c.t === 'wall' ? 'height' : 'thickness'] : ['width', 'height', 'depth', 'yaw'];
    if (c.t === 'wall') fields.push('collisionHeight');
    return [...position, ...fields];
  }
  if (c.t === 'ramp' && mesh.userData.nativeRampDeck) return [...position, 'width', 'length', 'rise', 'yaw'];
  if (c.t === 'mesh' && !c.vert && !c.gravityTrack && !c.ridgeGrinding && c.loopRadius === undefined &&
      c.tex !== 'rally-cloth' && c.tex !== 'treehouse-canvas') return [...position, 'scaleX', 'scaleY', 'scaleZ', 'yaw'];
}

// History contains only changed transforms and new pieces. Never serialize
// the whole course on the input thread.
const dimensions = ['yaw', 'rise', 'len', 'w', 'collisionHeight', 'amp', 'speed', 'phase'] as const;
type Transform = Pick<CustomComponent, 'p' | 's' | 'exactCrateY' | typeof dimensions[number]>;
function transform(c: Readonly<CustomComponent>): Transform {
  const out: Transform = { p: [...c.p] };
  if (c.s) out.s = [...c.s];
  if (c.exactCrateY) out.exactCrateY = true;
  for (const key of dimensions) if (c[key] !== undefined) out[key] = c[key];
  return out;
}

type Change = Transform & Partial<Pick<CustomComponent, 't' | 'kind'>>;
interface Target { mesh: THREE.Mesh; fields: string[]; bounds: THREE.Box3; crate?: Crate }

/** A lookup from the regular editor's component numbers to the running
 * simulation. The Editor owns selection, field setters, validation, saving
 * and undo in both modes. No extra scene, camera, data store or history. */
export class PlaytestTargets {
  private readonly targets = new Map<number, Target>();
  private readonly original = new Map<number, Transform>();
  private readonly changes = new Map<number, Change>();
  private readonly projection = new THREE.Matrix4();
  private readonly view = new THREE.Frustum();
  private readonly ray = new THREE.Raycaster();
  private readonly pickables: THREE.Object3D[] = [];
  private readonly added = new Set<number>();
  saved = '[]';
  constructor(readonly level: Level, private readonly player: Player, private readonly onAdd?: (mesh: THREE.Mesh) => void) {
    const crates = new Map(level.crates.map(crate => [crate.mesh, crate]));
    const seen = new Set<number>();
    for (const child of level.pickRoot.children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) continue;
      const c = level.playtestComponent(mesh);
      const crate = crates.get(mesh);
      const fields = c && supported(c, mesh, crate);
      if (!fields) continue;
      const index = mesh.userData.editorIdx;
      // A shared component cannot safely be changed through one of its meshes.
      if (seen.has(index)) { this.targets.delete(index); continue; }
      seen.add(index);
      this.targets.set(index, { mesh, fields, crate, bounds: crate?.box ?? new THREE.Box3().setFromObject(mesh) });
    }
  }

  fields(index: number) { return this.targets.get(index)?.fields ?? []; }

  /** A crate's authored Y is a seating hint. A live nudge must start at
   * the bottom the player sees, even after a stack has settled. */
  crateBottom(index: number) {
    const box = this.targets.get(index)?.crate?.box;
    return box && Number(box.min.y.toFixed(8));
  }

  box(index: number, out = new THREE.Box3()) {
    const target = this.targets.get(index);
    return target && out.copy(this.bounds(target));
  }

  get here(): number {
    const mesh = this.player.playtestSupport(this.level);
    const i = mesh?.userData.editorIdx;
    return mesh && this.targets.get(i)?.mesh === mesh ? i : -1;
  }

  /** Distinguish a separate collision proxy from the visible piece. Never
   * substitute a nearby surface for the one the player is actually using. */
  support(data: CustomLevelData) {
    const mesh = this.player.playtestSupport(this.level);
    if (!mesh) return null;
    const index = mesh.userData.editorIdx as number | undefined;
    const c = index === undefined ? undefined : data.components[index];
    const editable = index !== undefined && this.targets.get(index)?.mesh === mesh;
    const reason = editable ? undefined : c?.lk ? "Locked" : c?.invisible || mesh.userData.editorGhost ?
      "Separate invisible support" : "Not editable during play";
    return { index, name: c?.nm || (c?.t === 'crate' ? pieceLabel(c) : mesh.name), type: c?.t, editable, reason };
  }

  private bounds(t: Target): THREE.Box3 {
    if (t.mesh.userData.moverId !== undefined) t.bounds.setFromObject(t.mesh);
    return t.bounds;
  }

  /** A play cursor uses the same native boxes as contacts. Avoid traversing
   * the triangles in every crate sculpt, effect and instance cell on hover.
   * Keep other visible components in the way, including locked surfaces. */
  pointerHits(ray: THREE.Raycaster) {
    const candidates = this.pickables;
    candidates.length = 0;
    const include = (object: THREE.Object3D): void => {
      if (!object.visible || object.userData.editorGhost) return;
      if ((object as THREE.Mesh).isMesh) candidates.push(object);
      for (const child of object.children) include(child);
    };
    for (const object of this.level.pickRoot.children) {
      const index = object.userData.editorIdx;
      if (index === undefined || !object.visible) continue;
      const target = this.targets.get(index);
      if (target?.mesh === object) {
        if (ray.ray.intersectsBox(this.bounds(target))) candidates.push(object);
      } else include(object);
    }
    const hits = ray.intersectObjects(candidates, false);
    candidates.length = 0;
    return hits;
  }

  nearby(data: CustomLevelData, limit = 12, search = '') {
    const term = search.trim().toLowerCase();
    const candidates = [];
    for (const [index, t] of this.targets) {
      const c = data.components[index], name = c.nm || (t.crate ? pieceLabel(c) : '');
      if (term && !('#' + index + ' ' + c.t + ' ' + pieceLabel(c) + ' ' + name).toLowerCase().includes(term)) continue;
      if (t.crate && !t.crate.alive) continue;
      const distance = this.bounds(t).distanceToPoint(this.player.pos);
      candidates.push({ index, name, type: c.t, kind: c.kind ?? (t.crate ? 'wood' : undefined), position: [...c.p], distance });
    }
    return candidates.sort((a, b) => a.distance - b.distance).slice(0, Math.min(100, Math.max(1, limit)))
      .map(piece => ({ ...piece, distance: +piece.distance.toFixed(2) }));
  }

  /** Use the rider's course heading so a side camera also works. */
  get ahead(): number {
    return this.findAhead(this.here);
  }

  private findAhead(support: number): number {
    const pos = this.player.pos;
    const heading = new THREE.Vector3().copy(this.player.skateCameraHeading).setY(0).normalize();
    const ray = new THREE.Ray(pos.clone(), heading), point = new THREE.Vector3();
    let best = -1, score = Infinity;
    for (const [index, t] of this.targets) {
      if (index === support || t.mesh.userData.visualOnly || (t.crate && !t.crate.alive)) continue;
      const b = this.bounds(t), dy = b.max.y - pos.y;
      if (b.max.y - b.min.y < .05 || dy < -6 || dy > 14) continue;
      ray.origin.y = (b.min.y + b.max.y) / 2;
      if (b.containsPoint(ray.origin) || !ray.intersectBox(b, point)) continue;
      const d = point.distanceTo(ray.origin);
      if (d > 26) continue;
      // Prefer a landing across a gap over its safety floor.
      const weight = d + Math.abs(dy) * .25 + (dy < -.3 ? 12 : 0);
      if (weight < score) { best = index; score = weight; }
    }
    return best;
  }

  get suggested(): number {
    const here = this.here;
    if (this.player.state === 'hang' || this.player.state === 'grind') return here;
    const next = this.findAhead(here);
    return next < 0 ? here : next;
  }

  describe(data: CustomLevelData, index: number) {
    const support = this.support(data), here = support?.editable ? support.index! : -1;
    const box = this.box(index);
    return {
      support, here, ahead: this.findAhead(here),
      rider: { state: this.player.state, position: this.player.pos.toArray(), grounded: this.player.grounded,
        heading: this.player.skateCameraHeading.toArray() },
      alive: this.targets.get(index)?.crate?.alive,
      bounds: box && { min: box.min.toArray(), max: box.max.toArray() },
    };
  }

  /** The projected centre of a box isn't proof the object was drawn. Check
   * the gameplay render list, following the actual shell or instance cell. */
  renderState(index: number, camera: THREE.Camera, list: THREE.WebGLRenderList) {
    const target = this.targets.get(index);
    if (!target) return 'none';
    if (target.crate && !target.crate.alive) return 'broken';
    const draw = this.level.playtestDraw(target.mesh, target.crate);
    if (!draw) return 'not drawn';
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.view.setFromProjectionMatrix(this.projection).intersectsBox(this.bounds(target))) return 'off screen';
    const drawn = (item: {object: THREE.Object3D}) => item.object === draw;
    return list.opaque.some(drawn) || list.transparent.some(drawn) || list.transmissive.some(drawn) ? 'rendered' : 'not drawn';
  }

  /** An absolute placement is reproducible while the rider moves. In the UI
   * the first suggestion becomes an editable, stationary preview. */
  placement(spec: Placement, pointer?: Point): { piece: CustomComponent; origin: Point } {
    if (!spec || typeof spec !== 'object' || Array.isArray(spec) ||
        Object.keys(spec).some(key => !['type', 'kind', 'at', 'x', 'y', 'z', 'snap'].includes(key)) ||
        !['crate', 'platform', 'wall', 'ramp'].includes(spec.type) ||
        !['near', 'rider', 'pointer'].includes(spec.at ?? 'near') ||
        (spec.snap !== undefined && typeof spec.snap !== 'boolean') ||
        (spec.kind !== undefined && (spec.type !== 'crate' || typeof spec.kind !== 'string' ||
          !Object.prototype.hasOwnProperty.call(liveCrates, spec.kind)))) throw new Error('Invalid placement or crate kind');
    if (spec.at === 'pointer' && !pointer) throw new Error('Point at a surface in the game');
    for (const v of [spec.x, spec.y, spec.z])
      if (v !== undefined && (!Number.isFinite(v) || Math.abs(v) > 100000)) throw new Error('Invalid placement coordinates');
    const at = this.player.pos.clone();
    if (spec.at === 'pointer') at.fromArray(pointer!);
    else if (spec.at !== 'rider') {
      const heading = this.player.skateCameraHeading.clone().setY(0).normalize();
      at.addScaledVector(heading, spec.type === 'platform' || spec.type === 'ramp' ? 7 : 4);
    }
    const snap = (v: number) => spec.snap === false ? v : Math.round(v * 2) / 2;
    const x = spec.x ?? snap(at.x), z = spec.z ?? snap(at.z);
    let y = spec.y;
    if (y === undefined) {
      y = at.y;
      if (spec.at !== 'pointer') {
        this.ray.ray.origin.set(x, at.y + 1, z);
        this.ray.ray.direction.set(0, -1, 0);
        this.ray.far = 24;
        y = this.level.raycastGround(this.ray)[0]?.point.y ?? at.y;
      }
      if (spec.type === 'platform') y += placementPlatformThickness / 2;
      y = +y.toFixed(4);
    }
    if (![x,y,z].every(v => Number.isFinite(v) && Math.abs(v) <= 100000)) throw new Error('Invalid placement coordinates');
    const origin: Point = [spec.x ?? at.x, y, spec.z ?? at.z], p: Point = [x,y,z];
    switch (spec.type) {
      case 'crate': {
        const piece: CustomComponent = { t: 'crate', kind: spec.kind ?? 'wood', p };
        if (spec.snap === false && Math.abs(this.level.playtestCrateBase(p) - y) > 1e-5) piece.exactCrateY = true;
        return { piece, origin };
      }
      case 'platform': return { piece: { t: 'platform', p, s: [10,placementPlatformThickness,10] }, origin };
      case 'wall': return { piece: { t: 'wall', p, s: [8,4,1] }, origin };
      case 'ramp': return { piece: { t: 'ramp', p, len: 10, w: 8, rise: 4 }, origin };
    }
  }

  posePreview(mesh: THREE.Mesh, c: CustomComponent): void {
    mesh.position.fromArray(c.p);
    mesh.rotation.set(0,0,0);
    if (c.t === 'crate') {
      mesh.scale.setScalar(CRATE_SIZE);
      mesh.position.y = (c.exactCrateY ? c.p[1] : this.level.playtestCrateBase(c.p)) + CRATE_SIZE / 2;
    } else if (c.t === 'ramp') {
      mesh.rotation.x = Math.atan2(c.rise!, c.len!);
      mesh.position.y += c.rise! / 2;
      mesh.translateY(-.5);
      mesh.scale.set(c.w!, 1, Math.hypot(c.len!, c.rise!));
    } else {
      mesh.scale.fromArray(c.s!);
      if (c.t === 'wall') mesh.position.y += c.s![1] / 2;
    }
    mesh.updateMatrixWorld(true);
  }

  private mount(data: CustomLevelData, c: CustomComponent): number {
    const index = data.components.length;
    const mesh = this.level.appendPlaytestPiece(index, c);
    const crate = c.t === 'crate' ? this.level.crates.find(box => box.mesh === mesh) : undefined;
    const fields = supported(c, mesh, crate);
    if (!fields) {
      this.level.undoPlaytestPiece(mesh);
      throw new Error('That piece needs the full editor');
    }
    this.targets.set(index, { mesh, fields, crate, bounds: crate?.box ?? new THREE.Box3().setFromObject(mesh) });
    data.components.push(c);
    this.added.add(index);
    this.onAdd?.(mesh);
    return index;
  }

  create(data: CustomLevelData, c: CustomComponent) {
    const index = this.mount(data, c);
    this.changes.set(index, { ...c });
    return { index, json: JSON.stringify([...this.changes]) };
  }

  /** Called only for inspector setters. Capture the original before the
   * first edit, including absent fields on sparse levels. */
  apply(data: CustomLevelData, index: number): string | null {
    const target = this.targets.get(index);
    if (!target) return null;
    const c = this.level.playtestComponent(target.mesh)!;
    const next = data.components[index];
    if (!this.level.validPlaytestTransform(next) || (target.crate &&
        (!target.crate.alive || target.crate.chute || target.crate.afloat || target.crate.held))) return null;
    // A deliberate small lift must survive normal automatic floor seating,
    // including after a reload. Leave ordinary snapped components sparse.
    if (target.crate && (next.p[1] !== c.p[1] || next.exactCrateY !== c.exactCrateY)) {
      if (Math.abs(this.level.playtestCrateBase(next.p, target.crate) - next.p[1]) > 1e-5) next.exactCrateY = true;
      else delete next.exactCrateY;
    }
    const value = transform(next);
    const previous = transform(c), serialized = JSON.stringify(value);
    if (serialized === JSON.stringify(previous)) return JSON.stringify([...this.changes]);
    if (this.added.has(index)) this.changes.set(index, { ...next });
    else {
      if (!this.original.has(index)) this.original.set(index, previous);
      if (serialized === JSON.stringify(this.original.get(index))) this.changes.delete(index);
      else this.changes.set(index, value);
    }
    this.sync(target, next);
    return JSON.stringify([...this.changes]);
  }

  restore(data: CustomLevelData, json: string): number {
    const changes = new Map<number, Change>(JSON.parse(json));
    let changed = -1;
    // Structural history can only grow/shrink the tail. A single undo
    // never reindexes a surviving component or replays gameplay events.
    for (let i = data.components.length - 1; this.added.has(i) && !changes.has(i); i--) {
      this.level.undoPlaytestPiece(this.targets.get(i)!.mesh);
      this.targets.delete(i);
      this.added.delete(i);
      data.components.pop();
    }
    for (const [index, next] of changes) {
      if (!next.t || JSON.stringify(next) === JSON.stringify(this.changes.get(index))) continue;
      const piece = { ...next, t: next.t };
      if (!this.added.has(index)) this.mount(data, piece);
      else {
        data.components[index] = piece;
        this.sync(this.targets.get(index)!, piece);
      }
      changed = index;
    }
    for (const [index, original] of this.original) {
      const next = changes.get(index) ?? original;
      const previous = this.changes.get(index) ?? original;
      if (JSON.stringify(next) === JSON.stringify(previous)) continue;
      const c = data.components[index];
      this.replace(c, next);
      this.sync(this.targets.get(index)!, c);
      changed = index;
    }
    this.changes.clear();
    for (const [i, t] of changes) this.changes.set(i, t);
    return changed;
  }

  resetField(data: CustomLevelData, index: number): void {
    const t = this.targets.get(index);
    if (t) this.replace(data.components[index], transform(this.level.playtestComponent(t.mesh)!));
  }

  private replace(c: CustomComponent, next: Transform): void {
    c.p = [...next.p];
    if (next.s) c.s = [...next.s]; else delete c.s;
    if (next.exactCrateY) c.exactCrateY = true; else delete c.exactCrateY;
    for (const key of dimensions) {
      if (next[key] === undefined) delete c[key]; else c[key] = next[key];
    }
  }

  private sync(t: Target, next: CustomComponent): void {
    const carrying = this.player.playtestSupport(this.level) === t.mesh;
    const matrix = t.crate ? this.level.movePlaytestCrate(t.crate, next) : this.level.syncPlaytestSurface(t.mesh, next);
    if (carrying) this.player.carryPlaytestSupport(matrix);
    if (!t.crate) t.bounds.setFromObject(t.mesh);
  }
}
