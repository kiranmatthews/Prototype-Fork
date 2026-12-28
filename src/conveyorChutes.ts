import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Conveyor, Crate } from './level';

interface ChuteSize {
  depth: number;
  reach: number;
  left: number;
  right: number;
}

export interface ConveyorChutes extends ChuteSize {
  housing: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
}

/** Size the two wells to the actual load. A tilted belt still carries world-aligned
 * cubes. Allow for the overhang of an off-centre stack and keep the housing in
 * place after a box breaks. Empty belts need no openings. */
export function fitConveyorChutes(belt: Conveyor, columns: Map<Crate, Crate>): ConveyorChutes {
  const old = belt.chutes;
  let left = old?.left ?? Infinity, right = old?.right ?? -Infinity;
  let depth = old?.depth ?? 0, reach = old?.reach ?? 0;
  for (const [crate, base] of columns) {
    const p = crate.mesh.position, b = base.mesh.position;
    const dx = (crate.box.max.x - crate.box.min.x) / 2, dz = (crate.box.max.z - crate.box.min.z) / 2;
    const across = (p.x - belt.center.x) * belt.right.x + (p.z - belt.center.z) * belt.right.z;
    const width = dx * Math.abs(belt.right.x) + dz * Math.abs(belt.right.z);
    left = Math.min(left, across - width);
    right = Math.max(right, across + width);
    const offset = (p.x - b.x) * belt.dir.x + (p.z - b.z) * belt.dir.z;
    reach = Math.max(reach, Math.abs(offset) + dx * Math.abs(belt.dir.x) + dz * Math.abs(belt.dir.z));
    depth = Math.max(depth, crate.box.max.y + (crate.chute?.drop ?? 0) - belt.topY);
  }
  // Leave room for the rim, crate art and numerical drift. Only a new, larger
  // load (e.g. a released cargo box) can require another fitting.
  if (old && left >= old.left - .01 && right <= old.right + .01 &&
      reach <= old.reach + .01 && depth <= old.depth + .01) return old;
  const size = {depth, reach, left, right};
  const geometry = chuteGeometry(belt, size);
  if (old) {
    old.housing.geometry.dispose();
    old.housing.geometry = geometry;
    return Object.assign(old, size);
  }
  const housing = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({vertexColors: true}));
  housing.name = 'conveyor crate chutes';
  housing.position.y = belt.height / 2;
  housing.rotation.y = belt.axis === 'x' ? 0 : -Math.PI / 2;
  housing.userData.visualOnly = true;
  housing.raycast = () => {};
  housing.receiveShadow = housing.castShadow = true;
  belt.mesh.add(housing);
  belt.chutes = {...size, housing};
  return belt.chutes;
}

/** Distance from an end of the deck to the point where the lift is flush.
 * The entire column is below the lip before its leading edge leaves the belt. */
function liftRun(belt: Conveyor, chutes: ChuteSize): number {
  return Math.min(belt.halfLen * .77, chutes.reach + 1.4);
}

export function conveyorDrop(belt: Conveyor, chutes: ChuteSize, along: number): number {
  const edge = belt.halfLen - Math.abs(along);
  const run = liftRun(belt, chutes);
  const covered = Math.min(chutes.reach + .08, run * .6);
  return (chutes.depth + .32) * (1 - THREE.MathUtils.smoothstep(edge, covered, run));
}

/** One draw for both enclosed shafts. Local X runs along the belt, Z across.
 * The dark throat occludes the descending load, including from directly above.
 * Only the cheeks rise off the deck, leaving the walking line through the middle. */
function chuteGeometry(belt: Conveyor, chutes: ChuteSize): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  const box = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) => {
    const part = new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z);
    const tint = new THREE.Color(color), count = part.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(part);
  };
  const steel = 0x485765, trim = 0x8998a2, yellow = 0xffb52c, rubber = 0x161e28;
  const length = Math.min(belt.halfLen * .96, liftRun(belt, chutes) + chutes.reach + .13);
  const width = chutes.right - chutes.left + .32, mid = (chutes.left + chutes.right) / 2;
  const depth = chutes.depth + .54, apron = chutes.reach + .15;
  for (const end of [-1, 1]) {
    const x = end * (belt.halfLen - length / 2);
    const feed = end * belt.speed < 0;
    // A closed casing continues underneath the outer sill past the wrap point.
    const shaft = x + end * apron / 2;
    box(steel, shaft, -depth / 2 - .04, mid, length + apron, depth, width + .44);
    box(rubber, shaft, -depth, mid, length + apron + .1, .22, width + .54);
    box(yellow, shaft, -depth + .16, mid, length + apron + .05, .09, width + .49);
    box(0x090e16, x, -.02, mid, length, .074, width);
    for (const side of [-1, 1]) {
      for (const vent of [-.2, 0, .2])
        box(rubber, shaft, -depth * .56 + vent, mid + side * (width / 2 + .22), length * .62, .095, .06);
      box(trim, x + side * (length / 2 - .055), .025, mid, .11, .055, width);
      const z = mid + side * (width / 2 + .12);
      box(rubber, x, .08, z, length, .28, .24);
      box(steel, x, .23, z, length - .08, .19, .22);
      box(yellow, x, .34, z, length, .065, .255);
      // A pair of up/down chevrons on the outer wall identifies the lift.
      for (const dx of [-.23, .23]) for (const arm of [-1, 1]) {
        box(feed ? 0x64ffd5 : yellow, x + dx + arm * .078, .163, z + side * .122,
          .21, .066, .025, (feed ? -1 : 1) * arm * .64);
      }
      for (const sign of [-1, 1]) {
        const post = x + sign * (length / 2 - .14);
        box(trim, post, .17, z, .18, .47, .29);
        box(rubber, post, .19, z + side * .15, .09, .09, .024, Math.PI / 4);
      }
    }
  }
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return geometry;
}
