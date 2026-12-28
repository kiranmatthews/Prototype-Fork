import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Conveyor, Crate } from './level';

interface ChuteSize {
  straight: number; // half of the straight run
  radius: number;   // distance from the centre line to the curtains
  halfWidth: number;
  height: number;
  depth: number;
}

export interface ConveyorChutes extends ChuteSize {
  housing: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  solids: THREE.Mesh[];
}

export interface ConveyorLoad {
  belt: Conveyor;
  along: number; // unbent belt coordinate, including the enclosed run
  across: number;
  inside: boolean;
}

// Local +X follows the deck, -Z is the far edge. Use the very same bend for
// the moving slats, the gold edging and each stack. A quarter turn occupies
// one radius of belt feed, spreading touching, world-aligned boxes on the bend.
function track(size: ChuteSize, along: number, across: number) {
  const {straight, radius} = size;
  const turn = Math.abs(along) - straight;
  if (turn <= 0) return {x: along, z: across};
  const angle = Math.min(turn / radius, 1) * Math.PI / 2;
  return {
    x: Math.sign(along) * (straight + (radius + across) * Math.sin(angle)),
    z: (radius + across) * Math.cos(angle) - Math.max(turn, radius),
  };
}

export function conveyorTravel(belt: Conveyor, size: ChuteSize, base: Crate, dt: number) {
  const p = base.mesh.position, dx = p.x - belt.center.x, dz = p.z - belt.center.z;
  const previous = base.chute;
  const from = previous?.along ?? dx * belt.dir.x + dz * belt.dir.z;
  const across = previous?.across ?? dx * belt.right.x + dz * belt.right.z;
  const next = from + belt.speed * dt;
  const span = belt.halfLen * 2;
  const laps = Math.floor((next + belt.halfLen) / span);
  const along = next - laps * span;
  const {x, z} = track(size, along, across);
  const load = {belt, along, across, inside: z <= -size.radius};
  return {
    load,
    dx: x * belt.dir.x + z * belt.right.x - dx,
    dz: x * belt.dir.z + z * belt.right.z - dz,
    // Release a rider before their body reaches the lintel. Transfers happen
    // entirely inside the two closed cases and must never move the rider.
    carry: dt > 0 && !laps && z > -size.radius + .72,
  };
}

/** Fit once to the resting columns. Broken boxes leave the machinery intact.
 * An empty belt, or one with only suspended boxes, keeps its straight deck. */
export function fitConveyorChutes(belt: Conveyor, columns: Map<Crate, Crate>): ConveyorChutes | undefined {
  const old = belt.chutes;
  let halfWidth = old?.halfWidth ?? .91, height = old?.height ?? 0;
  for (const [crate, base] of columns) {
    const p = crate.mesh.position, b = base.mesh.position;
    const across = base.chute?.across ?? (b.x - belt.center.x) * belt.right.x + (b.z - belt.center.z) * belt.right.z;
    // Allow the corners of a world-aligned box to clear a yawed opening.
    const corner = Math.hypot(crate.box.max.x - crate.box.min.x, crate.box.max.z - crate.box.min.z) / 2;
    halfWidth = Math.max(halfWidth, Math.abs(across) + Math.hypot(p.x - b.x, p.z - b.z) + corner + .09);
    height = Math.max(height, crate.box.max.y - belt.topY + .19);
  }
  if (old && halfWidth <= old.halfWidth + .01 && height <= old.height + .01) return old;
  const radius = Math.max(1.5, halfWidth + .32);
  // The final straight section inside each curtain holds an entire box,
  // including the unseen part of a column as it crosses the return seam.
  const inset = halfWidth + .33;
  const straight = belt.halfLen - inset - radius;
  if (straight < .1 || belt.halfWidth < halfWidth + .29) return old;
  const size = {straight, radius, halfWidth, height, depth: inset + halfWidth + .06};
  const housing = old?.housing ?? new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({vertexColors: true}));
  housing.geometry.dispose();
  housing.geometry = chuteGeometry(size, belt.speed);
  housing.name = 'conveyor crate chutes';
  housing.position.y = belt.height / 2;
  housing.rotation.y = belt.axis === 'x' ? 0 : -Math.PI / 2;
  housing.userData.visualOnly = true;
  housing.receiveShadow = housing.castShadow = true;
  if (!old) belt.mesh.add(housing);
  const solids = old?.solids ?? [-1, 1].map(() => {
    const solid = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({visible: false}));
    solid.name = 'conveyor chute casing';
    solid.userData.collisionOnly = true;
    solid.userData.surfaceName = 'metal';
    housing.add(solid);
    return solid;
  });
  solids.forEach((solid, i) => {
    solid.scale.set(halfWidth * 2 + .52, height + .48, size.depth + .18);
    solid.position.set((i ? 1 : -1) * (straight + radius), solid.scale.y / 2, -radius - size.depth / 2 + .09);
    solid.updateWorldMatrix(true, false);
  });
  belt.top.geometry.dispose();
  belt.top.geometry = beltGeometry(belt, size);
  belt.top.rotation.y = housing.rotation.y;
  return belt.chutes = {...size, housing, solids};
}

// Order the stations left-to-right so the UV scroll runs into one doorway
// and out of the other. The player lane across the front stays straight.
function stations(size: ChuteSize) {
  const arc = Array.from({length: 25}, (_, i) => size.straight + size.radius * i / 24);
  arc.push(size.straight + size.radius + .08);
  return [...arc.map(x => -x).reverse(), ...arc];
}

function beltGeometry(belt: Conveyor, size: ChuteSize) {
  const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
  function strip(steps: number[], near: number, far: number, curved: boolean) {
    for (const [i, along] of steps.entries()) {
      const index = vertices.length / 3;
      for (const across of [near, far]) {
        const {x, z} = curved ? track(size, along, across) : {x: along, z: across};
        vertices.push(x, 0, z);
        const u = along * belt.uvRepeatPerMeter, v = (across - near) / (far - near);
        const repeat = belt.beltTexture.repeat;
        if (belt.axis === 'x') uv.push(u / repeat.x, -v / repeat.y);
        else uv.push(v / repeat.x, -u / repeat.y);
      }
      if (i) indices.push(index - 2, index - 1, index, index, index - 1, index + 1);
    }
  }
  const width = size.halfWidth;
  strip(stations(size), -width, width, true);
  if (belt.halfWidth > width + .55)
    strip([.008 - belt.halfLen, belt.halfLen - .008], width + .12, belt.halfWidth - .176, false);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Upright baggage doors with opaque rubber strips. The sides, back, floor
 * and roof close the return from every camera angle. One draw for both ends. */
function chuteGeometry(size: ChuteSize, speed: number): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  function part(shape: THREE.BufferGeometry, color: number) {
    const tint = new THREE.Color(color), count = shape.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(shape);
  }
  const box = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) =>
    part(new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), color);
  const steel = 0x485765, trim = 0x9caebb, yellow = 0xffb52c, rubber = 0x101620;
  const {halfWidth: w, height: h, depth: d, radius: r} = size;
  for (const end of [-1, 1]) {
    const x = end * (size.straight + r), z = -r - d / 2, feed = end * speed < 0;
    const signal = feed ? 0x57ffcd : yellow;
    box(steel, x, h / 2, z, w * 2 + .42, h, d);
    box(rubber, x, h / 2, -r + .012, w * 2, h, .036);
    // Dark, overlapping rubber flaps in front of the transfer point.
    for (let i = 0; i < 9; i++) {
      const cx = x + (i - 4) * w * 2 / 9;
      box(i % 2 ? 0x202936 : 0x2b3541, cx, h / 2 + .03, -r + .044, w * 2 / 9 - .018, h - .06, .034);
      box(steel, cx, .13, -r + .064, w * 2 / 9 - .035, .055, .014);
    }
    for (const side of [-1, 1]) {
      const post = x + side * (w + .12);
      box(trim, post, h / 2, -r + .07, .24, h, .19);
      box(yellow, post, h / 2, -r + .176, .12, h, .035);
      for (const y of [.16, h - .16]) {
        box(rubber, post, y, -r + .1, .28, .32, .23);
        box(trim, post, y, -r + .22, .105, .105, .03, Math.PI / 4);
      }
      for (const y of [-.16, 0, .16])
        box(rubber, x + side * (w + .21), h * .58 + y, z, .03, .074, d * .55);
    }
    box(rubber, x, h + .205, z + .09, w * 2 + .52, .41, d + .18);
    box(trim, x, h + .445, z + .09, w * 2 + .54, .07, d + .19);
    box(yellow, x, h + .035, -r + .188, w * 2 + .52, .07, .025);
    for (const side of [-1, 1])
      box(signal, x + side * (w - .02), h + .235, -r + .19, .33, .105, .03);
    for (const dx of [-.37, 0, .37]) for (const arm of [-1, 1])
      box(signal, x + dx + arm * .07, h + .235, -r + .19, .20, .065, .03, (feed ? 1 : -1) * arm * .68);
  }
  const steps = stations(size);
  for (const side of [-1, 1]) {
    const points = steps.map(s => track(size, s, side * (w + .045)));
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z;
      part(new THREE.BoxGeometry(Math.hypot(dx, dz) + .003, .065, .09)
        .rotateY(-Math.atan2(dz, dx)).translate((a.x + b.x) / 2, .008, (a.z + b.z) / 2), yellow);
    }
  }
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return geometry;
}
