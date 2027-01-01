import * as THREE from 'three';
import { rectCorners, type CustomComponent } from './level';

type Piece = CustomComponent;
type Points = NonNullable<Piece['pts']>;
type Node = { x: number; z: number; y?: number; radius?: number; bank?: number; width?: number };
export type EditorPath = { nodes: Node[]; closed?: boolean; curve?: 'corner' | 'spline' };

// The inspector and Skydive both show world metres. Only these generators
// still rotate the offsets after a drawn path has replaced the straight line.
function localYaw(c: Piece): number {
  return c.t === 'vertramp' || c.t === 'worldmap' || c.t === 'terrain' ? THREE.MathUtils.degToRad(c.yaw ?? 0) : 0;
}
const up = new THREE.Vector3(0, 1, 0);
export function nodeWorldPosition(c: Piece, p: number[]): THREE.Vector3 {
  if (c.t === 'stone') return new THREE.Vector3().fromArray(p);
  return new THREE.Vector3(p[0], p[3] ?? 0, p[1]).applyAxisAngle(up, localYaw(c)).add(new THREE.Vector3(...c.p));
}
export function nodeLocalOffset(c: Piece, world: THREE.Vector3): THREE.Vector3 {
  return world.clone().sub(new THREE.Vector3(...c.p)).applyAxisAngle(up, -localYaw(c));
}

export function defaultPathPoints(c: Piece): Points | undefined {
  if (c.t === 'terrain') return [[0, 0], [0, -40]];
  if (c.t === 'woodpath') return [[0, 0], [0, -24]];
  if (c.t === 'coastwall') return [[0, 0], [0, -12]];
}

function polygon(c: Piece) {
  return c.t === 'platform' || c.t === 'wall' || c.t === 'pit';
}

// Materialize a primitive using exactly the generator's winding, endpoints,
// and centre. Keep the component's pivot (including on an orbiting rail).
function pathPoints(c: Piece): Points | undefined {
  if (c.t === 'stone' && c.cue) return c.pts;
  if (c.bridgeSpan || c.crawlUnder || c.stepDepth !== undefined || c.artProxy || c.cloudRoad || c.shoreProfile || c.sideOn !== undefined ||
      c.dkind || c.copies || c.cue || c.wreck) return;
  if (polygon(c)) {
    if (c.pts) return c.pts;
    const [w, , d] = c.s ?? (c.t === 'wall' ? [8, 4, 1] : c.t === 'pit' ? [6, 1, 6] : [8, 1, 8]);
    return rectCorners(w, d, c.yaw ?? 0);
  }
  if (c.t === 'terrain' || c.t === 'woodpath' || c.t === 'coastwall') return c.pts ?? defaultPathPoints(c);
  if (c.t !== 'wallpath' && c.t !== 'rail' && c.t !== 'trickrail' && c.t !== 'vertramp') return;
  if (c.pts) return c.pts;
  const half = (c.len ?? (c.t === 'rail' || c.t === 'trickrail' ? 12 : 30)) / 2;
  const yaw = c.t === 'vertramp' ? 0 : THREE.MathUtils.degToRad(c.yaw ?? 0);
  const dx = Math.sin(yaw) * half, dz = Math.cos(yaw) * half;
  return [[-dx, -dz], [dx, dz]];
}

export function inspectPath(c: Piece): EditorPath | undefined {
  const points = pathPoints(c);
  if (!points) return;
  const path: EditorPath = { nodes: points.map((p, i) => {
    const { x, y, z } = nodeWorldPosition(c, p);
    const node: Node = { x, z };
    if (!polygon(c) && c.t !== 'coastwall') node.y = y;
    if (c.t !== 'terrain' && c.t !== 'woodpath' && c.t !== 'stone' && !c.wallHeights) node.radius = p[2] ?? 0;
    if (c.t === 'woodpath' || c.t === 'vertramp') node.bank = p[4] ?? 0;
    if (c.t === 'woodpath') node.width = c.widths?.[i] ?? c.w ?? 6;
    return node;
  }) };
  if (!c.wallHeights && ['wallpath', 'rail', 'vertramp'].includes(c.t)) path.closed = !!c.closed;
  if (!c.wallHeights && ['wallpath', 'woodpath', 'terrain', 'vertramp'].includes(c.t)) path.curve = c.curve ?? 'corner';
  return path;
}

function materialize(c: Piece, pts: Points): Piece {
  const draft = { ...c, pts };
  if (!c.pts) {
    if (c.t === 'wall' && c.walkableTop === undefined) draft.walkableTop = false;
    if (c.t !== 'vertramp' && c.t !== 'terrain') delete draft.yaw;
    delete draft.len;
  }
  return draft;
}

export function drawPath(c: Piece): Piece | undefined {
  const points = !c.pts && pathPoints(c);
  return points ? materialize(c, points) : undefined;
}

function checkKeys(value: object, template: object) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !Object.prototype.hasOwnProperty.call(template, key)))
    throw new Error('Use only the fields shown in path');
}

// Whole-route transaction. No caller-owned arrays and no partial writes even
// if the last node is malformed. File validation still checks the whole course
// (polygon intersections, aggregate path length, tessellation budget, etc.).
export function planPath(c: Piece, value: Partial<EditorPath>): Piece {
  const original = inspectPath(c);
  if (!original) throw new Error('Select an editable path or outline');
  checkKeys(value, original);
  if (!Object.keys(value).length) throw new Error('Provide nodes or path settings');
  const path = { ...original, ...value };
  if ('closed' in path && typeof path.closed !== 'boolean') throw new Error('closed must be true or false');
  if ('curve' in path && path.curve !== 'corner' && path.curve !== 'spline') throw new Error('Choose corner or spline');
  const { nodes } = path, closed = polygon(c) || path.closed;
  const min = closed ? 3 : 2, max = c.wallHeights ? 2 : c.t === 'platform' || c.t === 'wall' ? 512 : 4096;
  if (!Array.isArray(nodes) || nodes.length < min || nodes.length > max)
    throw new Error('Supply ' + min + ' to ' + max + ' nodes');
  const previous = pathPoints(c)!;
  const pts: Points = [];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    checkKeys(node, original.nodes[0]);
    if (!Number.isFinite(node.x) || !Number.isFinite(node.z) ||
        Object.values(node).some(n => !Number.isFinite(n) || Math.abs(n) > 100000) ||
        (node.radius ?? 0) < 0 || (node.width !== undefined && node.width < .8))
      throw new Error('Invalid path node ' + (i + 1));
    const old = original.nodes[i];
    // A boulder uses XYZ world points. A vertical drop is a valid segment.
    if (c.t === 'stone') {
      if (node.y === undefined) throw new Error('Supply the floor height of each boulder node');
      pts.push([node.x, node.y, node.z]);
      continue;
    }
    // Leave untouched coordinates bit-exact even after reversing a yaw.
    const local = nodeLocalOffset(c, new THREE.Vector3(node.x, node.y ?? c.p[1], node.z));
    const [x, z] = node.x === old?.x && node.z === old.z ? previous[i] : [local.x, local.z];
    const r = node.radius ?? 0, y = old && node.y === old.y ? previous[i][3] ?? 0 : local.y;
    pts.push(node.bank ? [x, z, r, y, node.bank] : y ? [x, z, r, y] : r ? [x, z, r] : [x, z]);
  }
  for (let i = closed ? 0 : 1; i < pts.length; i++) {
    const a = pts[i], b = pts[(i || pts.length) - 1];
    if (c.t === 'stone') {
      if (Math.hypot(a[0]-b[0], a[1]-b[1], a[2]!-b[2]!) < .01) throw new Error('Separate boulder nodes by at least 1 cm');
    } else if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-5) throw new Error('Separate consecutive nodes in X or Z');
  }
  const draft = materialize(c, pts);
  if (c.t === 'stone') draft.p = [pts[0][0], pts[0][1], pts[0][2]!];
  if (path.closed !== original.closed) draft.closed = path.closed;
  if (path.curve !== original.curve) draft.curve = path.curve;
  if (c.t === 'woodpath') {
    const widths = nodes.map(n => n.width ?? c.w ?? 6);
    if (c.widths || widths.some(w => w !== (c.w ?? 6))) draft.widths = widths;
  }
  return JSON.stringify(inspectPath(draft)) === JSON.stringify(original) ? c : draft;
}
