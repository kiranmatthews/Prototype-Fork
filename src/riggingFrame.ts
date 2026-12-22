import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ladder } from './ladder';
import { BraidedRope } from './ropeGeometry';

function paint(geometry: THREE.BufferGeometry, tint: number): THREE.BufferGeometry {
  const color = new THREE.Color(tint);
  const rgb = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
  for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, color.r, color.g, color.b);
  return geometry.setAttribute('color', rgb);
}

// A timber yard behind the top grip, with brass hoops and two little
// swallowtails hanging clear of the outer ropes.
function yard(halfWidth: number): THREE.BufferGeometry {
  const timber = (r: number, len: number) => new THREE.CylinderGeometry(r, r, len, 10).rotateZ(Math.PI / 2);
  const parts = [paint(timber(.115, halfWidth * 2 + 1.08), 0x853827)];
  for (const sign of [-1, 1]) {
    const x = sign * (halfWidth + .305);
    const flag = new THREE.PlaneGeometry(.29, .51, 4, 2);
    const p = flag.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / .145, v = .5 - p.getY(i) / .51;
      p.setXYZ(i, x + p.getX(i) + sign * .085 * v,
        -.51 * v + .155 * (1 - Math.abs(u)) * v, .08 + .035 * Math.cos(4 * u) * v);
    }
    flag.computeVertexNormals();
    parts.push(paint(flag, 0xd62831));
    for (const [offset, radius, length, tint] of [
      [0, .144, .19, 0x283448], [.31, .122, .29, 0xb6192d], [.49, .139, .073, 0xffbb40],
    ]) parts.push(paint(timber(radius, length).translate(sign * (halfWidth + offset), 0, 0), tint));
    parts.push(paint(timber(.15, .06).translate(sign * halfWidth, 0, 0), 0xffc452));
  }
  return mergeGeometries(parts).translate(0, .02, -.147);
}

/** Each row is a single taut ratline with diagonal rope seizings. The
 * outer knots carry two extra turns in red and gold to mark the edges. */
function ratline({ halfWidth, columns, cellWidth }: Ladder): THREE.BufferGeometry {
  const width = 2 * halfWidth;
  const rope = new THREE.CylinderGeometry(.061, .061, width, 8, 1, true).rotateZ(Math.PI / 2);
  // The shared braid shader expects axial UVs measured in metres.
  const uv = rope.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * width);
  const knots: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= columns; i++) {
    const x = -halfWidth + cellWidth * i;
    const turn = (r: number, length: number, angle: number, tint: number) =>
      paint(new THREE.CylinderGeometry(r, r, length, 6, 1, true).rotateZ(angle).translate(x, 0, 0), tint);
    const edge = i === 0 || i === columns;
    const angle = (i % 2 ? -1 : 1) * .73;
    knots.push(turn(.079, .09, angle, edge ? 0x54242a : 0x854731));
    if (edge) {
      knots.push(turn(.086, .106, -angle, 0xc42428), turn(.091, .034, -angle, 0xffc553));
    }
  }
  return mergeGeometries([paint(rope, 0xffffff), mergeGeometries(knots)], true);
}

/** One deforming strand for the entire set of vertical shrouds. Only the
 * strand and the per-row translations change when the ship rolls. */
export function riggingFrame(ladder: Ladder) {
  const { len, count, columns, cellWidth, halfWidth } = ladder;
  const cord = new BraidedRope(len, .064, false);
  const hemp = cord.mesh.material as THREE.MeshLambertMaterial;
  hemp.color.setHex(0xffdf98);
  const trim = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const spar = new THREE.Mesh(yard(halfWidth), trim);
  spar.name = 'Banded yard';
  // Tie the foot closed too, even when suspended over open air.
  const rungs = new THREE.InstancedMesh(ratline(ladder), [hemp, trim], count + 1);
  rungs.name = 'Ratlines';
  rungs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const shrouds = new THREE.InstancedMesh(cord.mesh.geometry, hemp, columns + 1);
  shrouds.name = 'Shrouds';
  const offset = new THREE.Matrix4();
  for (let i = 0; i <= columns; i++) {
    shrouds.setMatrixAt(i, offset.makeTranslation(-halfWidth + cellWidth * i, 0, 0));
    shrouds.setColorAt(i, new THREE.Color(i === 0 || i === columns ? 0x9b7261 : 0xdab898));
  }
  for (const mesh of [spar, rungs, shrouds]) mesh.castShadow = mesh.receiveShadow = true;
  return { spar, rungs, shrouds, cord };
}
