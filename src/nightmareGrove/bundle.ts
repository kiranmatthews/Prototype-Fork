import * as THREE from 'three';
import { INK, Kit, Dice, fbm, clamp, join, put, sweep } from './model';

// AN ORDINARY BUNDLE, and what is left of it to be seen when it lies in the ground. There is one size of it in the whole
// grove, a pace across, and it carries no letters: nine sticks, a belt, a fuse. In the dark red paper is nearly black, so
// what says TNT is pale: the ends of the sticks, nine dots in a block, the belt, and the cotton of the fuse.

/** A bundle stands this high, and is this broad. */
export const TALL = 1.12, BROAD = 1.02;
const END = '#d8b48a', BELT = '#d9c49a', COTTON = '#efe4c8';

export function bundleGeometry(nitro: boolean): THREE.BufferGeometry {
  const dice = new Dice(nitro ? 77 : 41), kit = new Kit(dice), extra: THREE.BufferGeometry[] = [], paper = nitro ? INK.nitro : INK.tnt, deep = nitro ? INK.nitroDark : INK.tntDark, cap = nitro ? INK.nitroCap : END;
  for (let i = 0; i < 9; i++) {
    const x = (i % 3 - 1) * .325, z = (Math.floor(i / 3) - 1) * .325, high = TALL * (.9 + .1 * dice.next()), dark = new THREE.Color(deep);
    kit.tube(.165, .168, high, 10, paper, { x, y: high / 2, z, ry: dice.next() * 6 }, .07, true);
    // The rolled end of the paper, and the pale filling sunk in it.
    kit.add(new THREE.CylinderGeometry(.128, .165, .035, 10, 1, true), paper, { x, y: high + .0175, z }, .05);
    kit.add(new THREE.RingGeometry(.045, .128, 10, 1).rotateX(-Math.PI / 2), cap, { x, y: high + .02, z }, .08);
    kit.add(new THREE.CircleGeometry(.047, 7).rotateX(-Math.PI / 2), dark, { x, y: high + .021, z });
  }
  for (const y of [.36, .82]) {
    const belt = new THREE.Shape(), r = .505, k = .2;
    belt.moveTo(r, -r + k); belt.lineTo(r, r - k); belt.quadraticCurveTo(r, r, r - k, r); belt.lineTo(-r + k, r); belt.quadraticCurveTo(-r, r, -r, r - k);
    belt.lineTo(-r, -r + k); belt.quadraticCurveTo(-r, -r, -r + k, -r); belt.lineTo(r - k, -r); belt.quadraticCurveTo(r, -r, r, -r + k);
    const outline = belt.getSpacedPoints(nitro ? 32 : 24), position: number[] = [], colors: number[] = [], c = new THREE.Color();
    outline.slice(0, -1).forEach((a, i) => {
      const b = outline[i + 1], stripe = nitro && i % 4 < 2;
      for (const [p, h, lift] of [[a, -.095, 0], [b, -.095, 0], [a, .095, .012], [a, .095, .012], [b, -.095, 0], [b, .095, .012]] as const) {
        position.push(p.x * (1 + lift), y + h, p.y * (1 + lift));
        c.set(nitro ? stripe ? INK.hazardInk : INK.hazard : BELT).multiplyScalar(h > 0 ? 1.06 : .9).toArray(colors, colors.length);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    // (listed round the belt clockwise or not, it faces outward)
    g.computeVertexNormals();
    const n = g.getAttribute('normal'), p = g.getAttribute('position');
    if (n.getX(0) * p.getX(0) + n.getZ(0) * p.getZ(0) < 0) {
      for (let i = 0; i < p.count; i += 3) for (const at of [p, n, g.getAttribute('color')]) for (let q = 0; q < 3; q++) { const t = at.getComponent(i + 1, q); at.setComponent(i + 1, q, at.getComponent(i + 2, q)); at.setComponent(i + 2, q, t); }
      g.computeVertexNormals();
    }
    extra.push(g);
  }
  if (!nitro) extra.push(fuse(TALL + .01, .4));
  return join([kit.build(), ...extra]);
}
/** A fuse of pale cotton, its end charred. */
export function fuse(from: number, high: number, thick = .042): THREE.BufferGeometry {
  return sweep(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return { at: new THREE.Vector3(.15 * Math.sin(t * 3.4), from - .06 + high * t, .1 * Math.sin(t * 5)), radius: thick - .008 * t }; }), 5, COTTON,
    () => 1, (_p, t, _w, c) => { if (t > .94) c.multiplyScalar(.2); });
}
/** Four sticks standing a good hand out of the earth. */
export function tipsGeometry(nitro: boolean): THREE.BufferGeometry {
  const dice = new Dice(nitro ? 23 : 19), kit = new Kit(dice), paper = nitro ? INK.nitro : INK.tnt, cap = nitro ? INK.nitroCap : END;
  for (const [x, z, lean] of [[-.2, -.13, -.1], [.18, -.18, .09], [-.11, .2, .05], [.24, .17, -.06]]) {
    const high = dice.range(.32, .42), at = { x: x - lean * high * .5, z, rz: lean };
    kit.tube(.155, .16, high, 9, paper, { x, y: high / 2 - .04, z, rz: lean }, .08, true);
    kit.tube(.158, .162, .06, 9, nitro ? INK.hazard : BELT, { x: x - lean * high * .3, y: high * .62, z, rz: lean }, .05, true);
    kit.add(new THREE.RingGeometry(.05, .155, 9, 1).rotateX(-Math.PI / 2), cap, { ...at, y: high - .035 }, .08);
    kit.add(new THREE.CircleGeometry(.052, 7).rotateX(-Math.PI / 2), nitro ? INK.nitroDark : INK.tntDark, { ...at, y: high - .034 });
  }
  return nitro ? kit.build() : join([kit.build(), put(fuse(.3, .36), .03, 0, .02)]);
}
/** All that shows of one that lies deep: the end of a stick, and a good length of its fuse lying over the heap. (No rag tied
 * across it: on a mound of earth that is a cross.) */
export function fuseEnd(): THREE.BufferGeometry {
  const kit = new Kit(new Dice(5));
  kit.tube(.15, .155, .2, 9, INK.tnt, { x: -.2, y: .02, z: .1, rz: .3, rx: .2 }, .05, true);
  kit.add(new THREE.CircleGeometry(.15, 9).rotateX(-Math.PI / 2), END, { x: -.23, y: .118, z: .12, rz: .3, rx: .2 });
  kit.tube(.15, .155, .16, 9, INK.tnt, { x: -.02, y: -.02, z: -.24, rz: -.2, rx: -.35 }, .05, true);
  kit.add(new THREE.CircleGeometry(.15, 9).rotateX(-Math.PI / 2), END, { x: -.005, y: .056, z: -.268, rz: -.2, rx: -.35 }, .05);
  return join([sweep(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return { at: new THREE.Vector3(-.1 + .78 * t, .08 + .34 * Math.sin(t * 2.75) - .16 * t, .06 + .2 * Math.sin(t * 5.2)), radius: .058 - .012 * t }; }), 6, COTTON, () => 1, (_p, t, _w, c) => { if (t > .94) c.multiplyScalar(.2); }), kit.build()]);
}

/** Subsoil thrown up round what lies there: paler than the mud, in a ring of wet black earth, so that it is seen from thirty metres. */
export function heapGeometry(seed: number, high: number): THREE.BufferGeometry {
  const rings = [[0, high], [.34, high * .96], [.62, high * .52], [.84, high * .14], [.9, .02], [1.24, .012]], sides = 24, position: number[] = [], colors: number[] = [], index: number[] = [], c = new THREE.Color(), d = new THREE.Color();
  rings.forEach(([r, y], i) => {
    for (let j = 0; j < sides; j++) {
      const w = j / sides * Math.PI * 2, n = fbm(Math.cos(w) * 1.6 + seed, Math.sin(w) * 1.6, r * 2), wet = i > 3;
      position.push(Math.cos(w) * r * (1 + (wet ? .12 : .06) * n), Math.max(.012, y * (1 + .4 * n)), Math.sin(w) * r * (1 + (wet ? .12 : .06) * n));
      if (wet) c.set(i === 4 ? '#1d150e' : INK.mud).multiplyScalar(i === 4 ? 1 : .8); else c.set('#c39a5e').lerp(d.set(INK.laterite), clamp(.75 - y * 2.2 + .5 * n, 0, 1)).multiplyScalar(.86 + .3 * clamp(y / Math.max(.05, high), 0, 1));
      c.toArray(colors, colors.length);
      if (i < rings.length - 1) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index); g.computeVertexNormals();
  const dice = new Dice(seed * 17 + 3), clods = new Kit(new Dice(seed * 31 + 5));
  for (let i = 0; i < 8; i++) { const w = dice.next() * 6.283, r = dice.range(.5, .95), s = dice.range(.06, .13); clods.add(new THREE.IcosahedronGeometry(s, 0), i % 3 ? '#b98f58' : INK.laterite, { x: Math.cos(w) * r, y: s * .6 + high * .2 * (1.1 - r), z: Math.sin(w) * r, ry: w }, .2); }
  return join([g, clods.build()]);
}
