// Flat-to-flat drops and the three old offset loops. The contact normals
// and the riding surface come from the same curve, including the tangents
// at both ends. Preserve the editable dimensions and material of the mesh.
import { deg, rad } from '../ripcord-river-greybox/kit.mjs';

const round = v => Math.round(v * 1e5) / 1e5;

// The original rolled edges are short rectangular sections. At a
// change in grade their square ends leave a wedge on one side and
// overlap on the other. Mitre both to one shared cross section. Each
// corner has a separate vertex per face in the editor mesh.
export function joinCoping(parts) {
  const ends = new Map();
  for (const part of parts) {
    const { p } = part;
    const v = (part.vertices = [...part.vertices]);
    for (const sign of [-1, 1]) {
      const row = [];
      for (let i = 0; i < v.length; i += 3) if (v[i + 2] * sign > 0) row.push(i);
      row.sort((a, b) => v[a + 1] - v[b + 1]);
      const z = p[2] + (v[row[0] + 2] + v[row.at(-1) + 2]) / 2;
      const key = [p[0], z.toFixed(1)].join(',');
      const other = ends.get(key);
      if (!other) {
        ends.set(key, { row, p, v });
        continue;
      }
      for (let i = 0; i < row.length; i++) {
        for (const axis of [1, 2]) {
          const a = row[i] + axis,
            b = other.row[i] + axis;
          const world = (p[axis] + v[a] + other.p[axis] + other.v[b]) / 2;
          v[a] = round(world - p[axis]);
          other.v[b] = round(world - other.p[axis]);
        }
      }
      ends.delete(key);
    }
  }
}

// A straight plunge tangent to two equal arcs. This spreads the
// pitch change over both turns, especially the fast one at the foot.
// Paint, fruit, contact normals and the moving rims use the same section.
export function diveProfile(z, depth = 47, fall = 60) {
  const r = 15, dy = fall - 2 * r;
  // Let the wheels settle flat before the wall camera takes over.
  const run = depth - 1.75;
  if (z >= run) return { y: -fall, pitch: 0 };
  const angle = Math.atan2(dy, run) + Math.asin(2 * r / Math.hypot(run, dy));
  const d = Math.min(z, run - z), join = r * Math.sin(angle);
  const pitch = d < join ? Math.asin(d / r) : angle;
  const y = r * (1 - Math.cos(pitch)) + Math.max(0, d - join) * Math.tan(pitch);
  return { y: z > run / 2 ? y - fall : -y, pitch };
}

function surface(half, count, section) {
  const vertices = [], normals = [], indices = [];
  for (let i = 0; i <= count; i++) {
    const [y, z, pitch] = section(i / count);
    for (const x of [-half, half]) {
      vertices.push(x, round(y), round(z));
      normals.push(0, round(Math.cos(pitch)), round(Math.sin(pitch)));
    }
    const j = i * 2;
    if (i) indices.push(j - 2, j - 1, j, j - 1, j + 1, j);
  }
  return { vertices, normals, indices, doubleSided: true, smoothCollision: true, sweptLanding: true };
}

export function dropSurface(k) {
  const depth = -k.vertices.at(-1), fall = -k.vertices.at(-2), half = k.vertices[3];
  const mesh = surface(half, Math.ceil(depth * 3), t => {
    const { y, pitch } = diveProfile(depth * t, depth, fall);
    return [y, -depth * t, -pitch];
  });
  return { ...k, ...mesh };
}

// A course surface keeps ordinary carving through the catch. A separate
// halfpipe would change the turn rate just as the player countersteers.
export function quarterWall(half, radius, start, end) {
  return surface(half, Math.ceil(radius * rad(end - start) / 0.625), t => {
    const a = rad(start + t * (end - start));
    return [radius * (1 - Math.cos(a)), -radius * Math.sin(a), a];
  });
}

// A helix has a lateral component even at its foot. Turn the entire ride
// into that tangent so the wheels and camera leave it pointing down -Z.
// Solve for the pitch at the same 20 m *world* displacement between lanes.
const offset = 20,
  radius = 26;
const angle = Math.asin(offset / (2 * Math.PI * radius));
const skew = Math.tan(angle);
const pitch = offset / Math.cos(angle);
const yaw = round(deg(angle));

export function loopPoint(t, lift = 0) {
  const a = Math.PI * 2 * t,
    r = radius - lift;
  const x = pitch * t,
    z = -r * Math.sin(a);
  return [
    x * Math.cos(angle) + z * Math.sin(angle),
    radius - r * Math.cos(a),
    z * Math.cos(angle) - x * Math.sin(angle),
  ];
}

export function ring(k) {
  const vertices = [],
    normals = [];
  const steps = k.vertices.length / 6 - 1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      a = t * Math.PI * 2;
    for (const x of [-k.w / 2, k.w / 2]) {
      vertices.push(round(x + pitch * t), round(radius * (1 - Math.cos(a))), round(-radius * Math.sin(a)));
      normals.push(0, round(Math.cos(a)), round(Math.sin(a)));
    }
  }
  return { ...k, vertices, normals, yaw, loopOffset: round(pitch), edgeGrinding: false };
}

// Carry the truss with its own ring, only by the difference from the
// current orientation. A second export must not rotate it a second time.
export function turnSupport(k, p, origin) {
  const turn = rad(yaw - (k.yaw ?? 0)),
    c = Math.cos(turn),
    s = Math.sin(turn);
  const x = p[0] - origin[0],
    z = p[2] - origin[2];
  const position = [round(origin[0] + x * c + z * s), p[1], round(origin[2] - x * s + z * c)];
  return { ...k, p: position, yaw };
}

// Each seam belongs to the edges of two adjacent pieces, never to two
// complete sheets of concrete. A recovery crossing starts at the outside
// edge of the incoming deck, leaving the whole of its running line clear.
export function landing(k, relative, hoops) {
  const outgoing = hoops.includes(relative);
  const exit = outgoing && relative === hoops[2];
  const approach = hoops.find(s => s > relative && s - relative <= 14);
  const crossing = k.nm === 'Loop base recovery crossing';
  if (!outgoing && !approach && !crossing) return k;
  const vertices = [],
    indices = [];
  function quad(x0, x1, near, far) {
    const j = vertices.length / 3;
    for (const edge of [near, far]) for (const x of [x0, x1]) vertices.push(x, 0, round(-edge(x)));
    indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  }
  if (crossing) {
    // The two longitudinal decks are 18 m across, 20 m centre to centre.
    // A narrow bypass at the outside corner also joins the exit deck.
    quad(
      -1,
      19,
      () => 0,
      () => 8
    );
    quad(
      16,
      19,
      () => 8,
      x => 8 + (x + 10) * skew
    );
  } else if (outgoing) {
    const end = exit ? 69 : 4;
    quad(
      -9,
      9,
      x => (x + offset) * skew,
      () => end
    );
    if (exit)
      for (const [a, b] of [
        [-14, -9],
        [9, 14],
      ])
        quad(
          a,
          b,
          () => 5,
          () => end
        );
  } else {
    const length = approach - relative;
    quad(
      -9,
      9,
      () => 0,
      x => length + x * skew
    );
  }
  return { ...k, vertices, indices, edgeGrinding: false };
}
