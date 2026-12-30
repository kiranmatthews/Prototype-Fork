import * as THREE from 'three';
import type { CustomComponent, CustomLevelData, Level } from './level';
import type { Player } from './player';

export type EditorTarget = number | 'selected' | 'here' | 'ahead' | { x: number; y: number };
export type EditorValues = Record<string, string | number>;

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
function supported(c: Readonly<CustomComponent>, mesh: THREE.Mesh): string[] | undefined {
  if (c.lk || c.invisible || c.cue || c.turning || c.seen || c.bridgeSpan || c.outline || c.dkind || c.copies || c.wreck ||
      c.cloudRoad || c.shoreProfile || c.shoreSeaLevel !== undefined || c.artProxy || c.loopKind ||
      c.swimDepth !== undefined || c.outOfBounds || c.lethal ||
      c.burns || c.breakable || c.cameraCutaway || c.tide || mesh.userData.editorGhost || mesh.userData.noWaterShore ||
      mesh.userData.outOfBounds || !mesh.visible || !mesh.matrixAutoUpdate || (mesh as THREE.InstancedMesh).isInstancedMesh)
    return;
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

// History in the running game contains just the numeric properties that
// can change here. Never serialize the whole course on the input thread.
const dimensions = ['yaw', 'rise', 'len', 'w', 'collisionHeight', 'amp', 'speed', 'phase'] as const;
type Transform = Pick<CustomComponent, 'p' | 's' | typeof dimensions[number]>;
function transform(c: Readonly<CustomComponent>): Transform {
  const out: Transform = { p: [...c.p] };
  if (c.s) out.s = [...c.s];
  for (const key of dimensions) if (c[key] !== undefined) out[key] = c[key];
  return out;
}

interface Target { mesh: THREE.Mesh; fields: string[]; bounds: THREE.Box3 }

/** A lookup from the regular editor's component numbers to the running
 * simulation. The Editor owns selection, field setters, validation, saving
 * and undo in both modes. No extra scene, camera, data store or history. */
export class PlaytestTargets {
  private readonly targets = new Map<number, Target>();
  private readonly original = new Map<number, Transform>();
  private readonly changes = new Map<number, Transform>();
  saved = '[]';
  constructor(readonly level: Level, private readonly player: Player) {
    const seen = new Set<number>();
    for (const child of level.pickRoot.children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) continue;
      const c = level.playtestComponent(mesh);
      const fields = c && supported(c, mesh);
      if (!fields) continue;
      const index = mesh.userData.editorIdx;
      // A shared component cannot safely be changed through one of its meshes.
      if (seen.has(index)) { this.targets.delete(index); continue; }
      seen.add(index);
      this.targets.set(index, { mesh, fields, bounds: new THREE.Box3().setFromObject(mesh) });
    }
  }

  fields(index: number) { return this.targets.get(index)?.fields ?? []; }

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
    return { index, name: c?.nm || mesh.name, type: c?.t, editable, reason };
  }

  private bounds(t: Target): THREE.Box3 {
    if (t.mesh.userData.moverId !== undefined) t.bounds.setFromObject(t.mesh);
    return t.bounds;
  }

  nearby(data: CustomLevelData, limit = 12, search = '') {
    const term = search.toLowerCase();
    const candidates = [];
    for (const [index, t] of this.targets) {
      const c = data.components[index], name = c.nm ?? '';
      if (term && !('#' + index + ' ' + c.t + ' ' + name).toLowerCase().includes(term)) continue;
      const distance = this.bounds(t).distanceToPoint(this.player.pos);
      candidates.push({ index, name, type: c.t, distance });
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
      if (index === support || t.mesh.userData.visualOnly) continue;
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
      rider: { state: this.player.state, position: this.player.pos.toArray(), grounded: this.player.grounded },
      bounds: box && { min: box.min.toArray(), max: box.max.toArray() },
    };
  }

  /** Called only for inspector setters. Capture the original before the
   * first edit, including absent fields on sparse levels. */
  apply(data: CustomLevelData, index: number): string | null {
    const target = this.targets.get(index);
    if (!target) return null;
    const c = this.level.playtestComponent(target.mesh)!;
    const next = data.components[index];
    if (!this.level.validPlaytestTransform(next)) return null;
    const value = transform(next);
    const previous = transform(c), serialized = JSON.stringify(value);
    if (serialized === JSON.stringify(previous)) return JSON.stringify([...this.changes]);
    if (!this.original.has(index)) this.original.set(index, previous);
    if (serialized === JSON.stringify(this.original.get(index))) this.changes.delete(index);
    else this.changes.set(index, value);
    this.sync(target, next);
    return JSON.stringify([...this.changes]);
  }

  restore(data: CustomLevelData, json: string): number {
    const changes = new Map<number, Transform>(JSON.parse(json));
    let changed = -1;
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
    for (const key of dimensions) {
      if (next[key] === undefined) delete c[key]; else c[key] = next[key];
    }
  }

  private sync(t: Target, next: CustomComponent): void {
    const carrying = this.player.playtestSupport(this.level) === t.mesh;
    const matrix = this.level.syncPlaytestSurface(t.mesh, next);
    if (carrying) this.player.carryPlaytestSupport(matrix);
    t.bounds.setFromObject(t.mesh);
  }
}
