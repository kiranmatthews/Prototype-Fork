import * as THREE from 'three';
import { LOOP_TURN, sampleLoop, type LoopShape } from './loopRide';

/**
 * THE BODY OF A SIDE LOOP. Its riding ribbon is a surface with no thickness, and a side loop is seen from the
 * side: wherever the ribbon is level (its crown, its feet) it is edge-on, a hairline. This gives the loop a
 * body that reads from there: a shell outside the ribbon, a striped rim down each edge of it standing a little
 * proud of the riding surface (the stripes are what the eye follows round), and a frame behind it.
 *
 * All of it hangs off the ribbon's own mesh, in the ribbon's frame (the ring stands in local YZ with its entry
 * foot at the origin; the ribbon winds across local X, from its entry lane at 0 to its exit lane at `offset`).
 * None of it is solid. The frame stands in one plane behind the whole ribbon (beyond its farthest edge, on the
 * side away from the lens), so no lane and no way round the loop ever passes through any of it; ties reach
 * forward from it to the shell at the ring's shoulders and flanks.
 */

const SEGMENTS = 120;
/** Stripes round the whole ring, on each rim. */
const STRIPES = 24;
const STRIPE_A = new THREE.Color('#e8432e');
const STRIPE_B = new THREE.Color('#f4ead2');
const SHELL = new THREE.Color('#2e3f52');
const FRAME = '#34465a';

export interface SideLoopLook {
  /** Shell thickness outside the ribbon, metres. */
  thickness: number;
  /** How far each rim stands in over the riding surface, metres. */
  kerb: number;
}

export function sideLoopLook(radius: number): SideLoopLook {
  return { thickness: THREE.MathUtils.clamp(radius * 0.075, 0.3, 0.6), kerb: 0.12 };
}

/** Hang the loop's body on a side loop's ribbon. The ribbon's rotation must already be set: the frame goes on the side of it away from the lens (world -Z). */
export function dressSideLoop(ribbon: THREE.Mesh, shape: LoopShape): THREE.Group {
  const { radius: r, width: w, offset } = shape, { thickness: t, kerb } = sideLoopLook(r);
  const body = new THREE.Group();
  body.name = 'Side loop: shell, rims and frame';
  const position: number[] = [], color: number[] = [], normal: number[] = [];
  /** A quad that faces `n`, whichever way round its corners were given. */
  const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], tint: THREE.Color): void => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    for (const p of facing >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) {
      position.push(p[0], p[1], p[2]); normal.push(n[0], n[1], n[2]); color.push(tint.r, tint.g, tint.b);
    }
  };
  // A point of the ribbon at `angle`, `out` metres outside the riding surface (negative: inside it), `x` across it from its middle.
  const at = (angle: number, out: number, x: number): number[] => {
    const s = sampleLoop(shape, angle, x);
    return [s.point[0], s.point[1] - s.normal[1] * out, s.point[2] - s.normal[2] * out];
  };
  for (let i = 0; i < SEGMENTS; i++) {
    const a0 = i / SEGMENTS * LOOP_TURN, a1 = (i + 1) / SEGMENTS * LOOP_TURN, mid = (a0 + a1) / 2;
    const n = sampleLoop(shape, mid).normal, outward = [0, -n[1], -n[2]];
    const stripe = Math.floor(i / (SEGMENTS / STRIPES)) % 2 ? STRIPE_A : STRIPE_B;
    // the shell's back, facing out of the ring
    quad(at(a0, t, -w / 2), at(a1, t, -w / 2), at(a1, t, w / 2), at(a0, t, w / 2), outward, SHELL);
    for (const side of [-1, 1]) {
      const x = side * w / 2, inner = side * (w / 2 - 0.08);
      // the rim: from a kerb's height inside the riding surface out to the shell's back
      quad(at(a0, -kerb, x), at(a1, -kerb, x), at(a1, t, x), at(a0, t, x), [side, 0, 0], stripe);
      // the kerb's top and its inner face, so the rim is a solid thing from inside the ring too
      quad(at(a0, -kerb, x), at(a1, -kerb, x), at(a1, -kerb, inner), at(a0, -kerb, inner), n, stripe);
      quad(at(a0, -kerb, inner), at(a1, -kerb, inner), at(a1, 0, inner), at(a0, 0, inner), [-side, 0, 0], stripe);
    }
  }
  const ring = new THREE.BufferGeometry();
  ring.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  ring.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  ring.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  const shell = new THREE.Mesh(ring, new THREE.MeshLambertMaterial({ vertexColors: true }));
  shell.name = 'Side loop: shell and striped rims';
  body.add(shell);

  // The frame. Which way along local X is away from the lens (world -Z)? It stands just beyond the ribbon's
  // farthest edge that way: two raking struts up to the ring's shoulders, a post outside each of its flanks,
  // and a sole plate along the floor, all in that one plane; ties come forward from it to the shell.
  const away = new THREE.Vector3(1, 0, 0).applyQuaternion(ribbon.quaternion).z > 0 ? -1 : 1;
  const nearest = Math.min(0, offset) - w / 2, farthest = Math.max(0, offset) + w / 2;
  const section = THREE.MathUtils.clamp(r * 0.05, 0.2, 0.34);
  const plane = away < 0 ? nearest - 0.12 - section / 2 : farthest + 0.12 + section / 2;
  const steel = new THREE.MeshLambertMaterial({ color: FRAME });
  const beam = new THREE.BoxGeometry(1, 1, 1);
  /** A member in the frame's plane, from (y0, z0) to (y1, z1). */
  const strut = (y0: number, z0: number, y1: number, z1: number): void => {
    const length = Math.hypot(y1 - y0, z1 - z0);
    const mesh = new THREE.Mesh(beam, steel);
    mesh.scale.set(section, length, section);
    mesh.position.set(plane, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.rotation.x = Math.atan2(z1 - z0, y1 - y0);
    body.add(mesh);
  };
  /** A tie from the frame's plane forward to the shell's far edge at `angle`. */
  const tie = (angle: number): void => {
    const edge = at(angle, t * 0.5, away * w / 2);
    const length = Math.abs(edge[0] - plane);
    if (length < 0.05) return;
    const mesh = new THREE.Mesh(beam, steel);
    mesh.scale.set(length, section * 0.8, section * 0.8);
    mesh.position.set((edge[0] + plane) / 2, edge[1], edge[2]);
    body.add(mesh);
  };
  const reach = r + t;
  for (const side of [-1, 1]) {
    // (a shoulder: 40 degrees off the crown; a flank: the ring's widest point. Round from the entry foot,
    // the crown is half a turn, and `side` is which way along the line from it)
    strut(0, side * reach * 1.42, r + reach * Math.cos(0.7), side * reach * Math.sin(0.7));
    strut(0, side * (reach + section * 0.6), r, side * (reach + section * 0.6));
    tie(Math.PI + side * 0.7); tie(Math.PI + side * Math.PI / 2);
  }
  tie(Math.PI);
  strut(section / 2, -reach * 1.42, section / 2, reach * 1.42); // (the sole plate, between the struts' feet)
  // (the ring's crown, held from the frame by a cross member between the struts' heads)
  const head = r + reach * Math.cos(0.7);
  strut(head, -reach * Math.sin(0.7), head, reach * Math.sin(0.7));

  body.traverse(object => {
    object.userData.visualOnly = true; object.userData.solidSurface = 'none';
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
  });
  ribbon.add(body);
  return body;
}
