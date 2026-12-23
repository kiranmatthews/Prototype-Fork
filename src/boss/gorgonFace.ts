import * as THREE from 'three';
import { clamp, Kit, lerp, smooth } from './gorgonKit';

// Her face: a ball pushed about, a jaw that drops, and a mouth laid over it wherever the two of them have put it.
// In her head's own space: +z out of her face, the middle of her skull at the origin.

export const MINT = 0x8fdcb4, MINT_DARK = 0x4fa58b, LIP = 0xd01f6d, SHADOW = 0x7a3fb0, GOLD = 0xf0b64a, INK = 0x17122b;
export const EYE = { x: .56, y: .16, z: 1.02, r: .37 } as const;

const bump = (x: number, y: number, cx: number, cy: number, sx: number, sy: number): number => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

/** Where a point of a ball of radius 1 is on her face, with her jaw down by `drop` (0..1). */
function shape(x: number, y: number, z: number, drop: number, out: THREE.Vector3): THREE.Vector3 {
  const front = smooth((z + .1) / .5), ax = Math.abs(x);
  let X = x * 1.32, Y = y * 1.75, Z = z * 1.34;
  // A narrow jaw under wide cheeks, a proud chin, a high crown.
  const jaw = smooth(-y / .95); X *= 1 - .5 * jaw; Z *= 1 - .16 * jaw; Z += front * .2 * bump(x, y, 0, -.94, .4, .2);
  if (y > .1) { X *= 1 + .05 * smooth(y); Z *= 1 + .06 * smooth(y); }
  Z += front * .11 * bump(ax, y, .56, -.2, .2, .17); X += Math.sign(x) * front * .1 * bump(ax, y, .62, -.2, .22, .17);
  Z -= front * .27 * bump(ax, y, .43, .1, .2, .15);
  Z += front * .1 * bump(ax, y, .42, .34, .3, .09);
  // The nose: long, thin, with an opinion of itself.
  const ridge = Math.exp(-((x / .085) ** 2)) * smooth((.24 - y) / .3) * smooth((y + .36) / .06);
  Z += front * ridge * lerp(.16, .46, smooth((.2 - y) / .5));
  Z += front * .12 * bump(ax, y, .09, -.3, .05, .05);
  Z += front * .1 * bump(x, y, 0, -.5, .3, .12);
  // The jaw goes down, and back a little, and draws her cheeks in after it.
  const low = drop * smooth((-y - .34) / .36); Y -= .72 * low; Z -= .1 * low; X *= 1 - .1 * drop * bump(0, y, 0, -.55, 1, .3);
  return out.set(X, Y, Z);
}

const _p = new THREE.Vector3();
/** How far out her face is at (X, Y), seen from the front. */
function outAt(X: number, Y: number, drop: number): number {
  let x = X / 1.1, y = Y / 1.75;
  for (let i = 0; i < 12; i++) {
    const r = x * x + y * y; if (r > .98) { const k = Math.sqrt(.98 / r); x *= k; y *= k; }
    shape(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)), drop, _p); x += (X - _p.x) * .8; y += (Y - _p.y) * (drop > .3 ? .34 : .5);
  }
  return _p.z;
}

export function faceGeometry(): THREE.BufferGeometry {
  const ball = new THREE.SphereGeometry(1, 56, 44), p = ball.getAttribute('position'), v = new THREE.Vector3(), c = new THREE.Color();
  const colors = new Float32Array(p.count * 3), slack = new Float32Array(p.count * 3);
  const base = new THREE.Color(MINT), low = new THREE.Color(MINT_DARK), blush = new THREE.Color(0xf08aa8), shadow = new THREE.Color(SHADOW), scale = new THREE.Color(0x2f9a78);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p as THREE.BufferAttribute, i);
    const { x, y, z } = v, front = smooth((z + .1) / .5), ax = Math.abs(x);
    shape(x, y, z, 1, _p).toArray(slack, i * 3); shape(x, y, z, 0, _p); p.setXYZ(i, _p.x, _p.y, _p.z);
    c.copy(base).lerp(low, smooth((-z + .2) / .9) * .75).lerp(low, .35 * smooth((-y - .75) / .3));
    c.lerp(blush, front * .5 * bump(ax, y, .6, -.24, .17, .12)).lerp(shadow, front * .75 * bump(ax, y, .43, .25, .23, .1));
    // Scales where another woman's hair would start.
    if (y > .5) c.lerp(scale, smooth((y - .5) / .18) * (.65 + .35 * Math.sin(x * 26) * Math.sin(z * 26 + y * 20)));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  ball.setAttribute('color', new THREE.BufferAttribute(colors, 3)); ball.computeVertexNormals();
  const open = ball.clone(); open.setAttribute('position', new THREE.BufferAttribute(slack, 3)); open.computeVertexNormals();
  // Earrings the size of cartwheels, and a beauty spot.
  const extras = new Kit();
  for (const k of [-1, 1]) {
    extras.ball(.2, MINT_DARK, { x: k * 1.24, y: -.2, z: .05, sx: .5 }, [10, 8]).ring(.62, .085, GOLD, { x: k * 1.36, y: -1.05, z: .1, ry: Math.PI / 2 - k * .3 }, [8, 28]).ball(.15, 0xff4f9e, { x: k * 1.36, y: -1.72, z: .1 }, [8, 6]);
  }
  extras.ball(.06, INK, { x: .6, y: -.5, z: outAt(.6, -.5, 0) + .01 }, [8, 6]);
  const face = join([ball.toNonIndexed(), extras.build()]), slackFace = join([open.toNonIndexed(), extras.build()]);
  face.morphAttributes.position = [slackFace.getAttribute('position')]; face.morphAttributes.normal = [slackFace.getAttribute('normal')];
  ball.dispose(); open.dispose();
  return face;
}

/** Join vertex-coloured geometries (position, normal, colour), dropping whatever else they carry. */
function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arrays = parts.map(part => part.getAttribute(name).array), out = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    let at = 0; for (const a of arrays) { out.set(a as Float32Array, at); at += a.length; }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  for (const part of parts) part.dispose();
  g.computeBoundingSphere();
  return g;
}

/** A tapered roll through points laid over her face. */
function roll(points: readonly (readonly [number, number, number])[], radius: (t: number) => number, sides = 8): THREE.BufferGeometry {
  const n = points.length, position: number[] = [], normal: number[] = [], index: number[] = [], t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    t.fromArray(points[Math.min(n - 1, i + 1)]).sub(a.fromArray(points[Math.max(0, i - 1)])).normalize(); b.set(0, 0, 1).addScaledVector(t, -t.z).normalize(); a.crossVectors(b, t); const r = radius(i / (n - 1));
    for (let j = 0; j < sides; j++) { const f = j / sides * Math.PI * 2, c = Math.cos(f), s = Math.sin(f), nx = a.x * c + b.x * s, ny = a.y * c + b.y * s, nz = a.z * c + b.z * s; position.push(points[i][0] + nx * r, points[i][1] + ny * r, points[i][2] + nz * r); normal.push(nx, ny, nz); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const p = i * sides + j, q = i * sides + (j + 1) % sides; index.push(p, q, p + sides, q, q + sides, p + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index); return g;
}

/** Drawn on in one stroke, and higher than nature intended. About `at`. */
export function browGeometry(k: number, at: THREE.Vector3): THREE.BufferGeometry {
  const points: [number, number, number][] = [], n = 15;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = lerp(-.4, .64, t), y = .27 * Math.sin(Math.PI * (.12 + t * .8)) - .14 - .2 * t * t * t;
    points.push([k * x, y, outAt(at.x + k * x, at.y + y, 0) - at.z + .07]);
  }
  return new Kit().add(roll(points, t => .105 * Math.pow(1 - t, .55) * smooth(.35 + t * 5) + .014), INK).build();
}

export function irisGeometry(): THREE.BufferGeometry {
  // (a slit for a pupil, cut in a shallow dish of light)
  // (flatter than the eye is, so that it stays on top of it however small it is drawn)
  const dish = (r: number, z: number, tall = 1): THREE.BufferGeometry => { const g = new THREE.CircleGeometry(r, 26), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) * tall; p.setXYZ(i, x, y, EYE.r + .02 + z - .85 * (x * x + y * y)); } return g; };
  return new Kit().add(dish(.215, 0), 0x3a2a10).add(dish(.195, .004), 0xffffff).add(dish(.05, .01, 3.3), 0x120818).build();
}

/** An upper lid: a shell over the eye that swings down over it, painted, lashed. */
export function lidGeometry(k: number): THREE.BufferGeometry {
  const kit = new Kit();
  kit.add(new THREE.SphereGeometry(.43, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5), SHADOW, { rx: Math.PI / 2 - .15 });
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) / 3 * 1.0;
    kit.tube(.004, .035, .4 + .1 * Math.max(0, k * a), 4, INK, { x: Math.sin(a) * .42, y: -.07, z: Math.cos(a) * .47, rx: 1.15, rz: -a * .75 - k * .12 });
  }
  return kit.build();
}
/** How far a lid is swung for `shut`: closed at 1, half over the eye at .45, over the top of it at 0, gone up into her brow at -.7. */
export const lidSwing = (shut: number): number => shut >= 0 ? lerp(-1.62, .05, Math.pow(Math.min(1, shut), 1.5)) : lerp(-1.62, -2.35, Math.min(1, -shut / .7));

const LIPS = 40, SIDES = 8, ROWS = 6, COLS = 21;
/** What colour, and what colour of stone. */
const INSIDE = [[.045, .004, .02], [.09, .1, .13]], TOOTH = [[.93, .84, .66], [.42, .45, .53]], TONGUE = [[.52, .055, .14], [.22, .24, .29]];

/** Her mouth: lips round a hole, laid over her face and drawn afresh whenever it changes. `gape` 0..1; `smile` -1..1. */
export class Mouth {
  readonly group = new THREE.Group();
  readonly lips: THREE.Mesh;
  readonly inside: THREE.Mesh;
  private gape = NaN; private smile = NaN; private stone = NaN;
  private readonly rim = new Float32Array(LIPS * 3);

  constructor(flesh: THREE.Material, throat: THREE.Material) {
    const lips = new THREE.BufferGeometry(), index: number[] = [], n = LIPS * SIDES, paint = new THREE.Color(LIP), colours = new Float32Array(n * 3);
    for (let i = 0; i < LIPS; i++) for (let j = 0; j < SIDES; j++) {
      const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES, c = (i + 1) % LIPS * SIDES + j, d = (i + 1) % LIPS * SIDES + (j + 1) % SIDES; index.push(a, c, b, b, c, d); paint.toArray(colours, a * 3);
    }
    lips.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); lips.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); lips.setAttribute('color', new THREE.BufferAttribute(colours, 3)); lips.setIndex(index);
    // The hole (a grid), the teeth and the tongue (a strip each), and two fangs.
    const inside = new THREE.BufferGeometry(), total = COLS * ROWS + COLS * 4 + 6, order: number[] = [];
    const strip = (at: number, rows: number): void => { for (let r = 0; r < rows - 1; r++) for (let i = 0; i < COLS - 1; i++) { const a = at + r * COLS + i; order.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); } };
    strip(0, ROWS); strip(COLS * ROWS, 2); strip(COLS * (ROWS + 2), 2); const f = COLS * (ROWS + 4); order.push(f, f + 2, f + 1, f + 3, f + 5, f + 4);
    inside.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3)); inside.setAttribute('color', new THREE.BufferAttribute(new Float32Array(total * 3), 3)); inside.setIndex(order);
    for (const g of [lips, inside]) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1.1, 1.2), 1.3);
    this.lips = new THREE.Mesh(lips, flesh); this.lips.name = 'Lips'; this.lips.castShadow = this.lips.receiveShadow = true; this.inside = new THREE.Mesh(inside, throat); this.inside.name = 'Mouth';
    this.group.add(this.lips, this.inside); this.draw(0, 0, 0);
  }

  draw(gape: number, smile: number, stone: number): void {
    if (Math.abs(gape - this.gape) + Math.abs(smile - this.smile) + Math.abs(stone - this.stone) < 1e-3) return;
    this.gape = gape; this.smile = smile; this.stone = stone;
    const g = clamp(gape, 0, 1.1), up = Math.max(0, smile), down = Math.max(0, -smile);
    const w = lerp(.53, .4, g) + up * (.12 + .1 * g) - down * .03, corner = lerp(-.8, -.95, g) + smile * lerp(.13, .2, g), top = lerp(-.74, -.62, g) - up * .04, foot = lerp(-.9, -1.68, g) - up * .03 * (1 - g) + down * .05 * (1 - g);
    // Along the upper lip and the lower, by how far across she is (-1..1): the bow is hers, and stays put however she shouts.
    const gum = (u: number): number => corner + (top - corner) * Math.sqrt(Math.max(0, 1 - u * u));
    const upper = (u: number): number => gum(u) - .055 * Math.exp(-((u * w / .07) ** 2)) + .03 * Math.exp(-(((Math.abs(u * w) - .14) / .07) ** 2));
    const lower = (u: number): number => corner + (foot - corner) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), lerp(2, 2.6, g))), .62);
    const { rim } = this, half = LIPS / 2;
    for (let i = 0; i < LIPS; i++) {
      const a = i / half * Math.PI, u = Math.cos(a), y = i <= half ? upper(u) : lower(u); rim[i * 3] = u * w; rim[i * 3 + 1] = y; rim[i * 3 + 2] = outAt(u * w, y, g) + .02;
    }
    const at = this.lips.geometry.getAttribute('position') as THREE.BufferAttribute, out = this.lips.geometry.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < LIPS; i++) {
      const p = (i + LIPS - 1) % LIPS * 3, q = (i + 1) % LIPS * 3; let tx = rim[q] - rim[p], ty = rim[q + 1] - rim[p + 1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const fat = Math.pow(Math.abs(Math.sin(i / half * Math.PI)), .7), r = (i <= half ? .078 : .105) * lerp(.34, 1, fat) * lerp(1, 1.12, g);
      for (let j = 0; j < SIDES; j++) {
        const f = j / SIDES * Math.PI * 2, c = Math.cos(f), s = Math.sin(f), nx = ty * c, ny = -tx * c; at.setXYZ(i * SIDES + j, rim[i * 3] + nx * r, rim[i * 3 + 1] + ny * r, rim[i * 3 + 2] + s * r * .95); out.setXYZ(i * SIDES + j, nx, ny, s);
      }
    }
    at.needsUpdate = out.needsUpdate = true;
    const spot = this.inside.geometry.getAttribute('position') as THREE.BufferAttribute, tint = this.inside.geometry.getAttribute('color') as THREE.BufferAttribute;
    const put = (i: number, x: number, y: number, z: number, colour: readonly (readonly number[])[], dim = 1): void => { spot.setXYZ(i, x, y, z); tint.setXYZ(i, lerp(colour[0][0], colour[1][0], stone) * dim, lerp(colour[0][1], colour[1][1], stone) * dim, lerp(colour[0][2], colour[1][2], stone) * dim); };
    for (let i = 0; i < COLS; i++) {
      const u = -1 + i / (COLS - 1) * 2, x = u * w, y0 = Math.max(upper(u), lower(u)), y1 = lower(u), gap = y0 - y1;
      for (let r = 0; r < ROWS; r++) { const y = lerp(y0, y1, r / (ROWS - 1)); put(r * COLS + i, x, y, outAt(x, y, g) + .022, INSIDE); }
      const bite = Math.max(y1, Math.min(y0, gum(u) - Math.min(.2, gap * .5))), k = COLS * ROWS; put(k + i, x, y0, outAt(x, y0, g) + .034, TOOTH); put(k + COLS + i, x, bite, outAt(x, bite, g) + .034, TOOTH, .82);
      const v = u / .68, high = Math.abs(v) < 1 ? Math.sqrt(1 - v * v) * .42 * smooth((g - .15) / .6) : 0; put(k + COLS * 2 + i, x, y1 + Math.min(high, gap * .45), outAt(x, y1 + high, g) + .032, TONGUE, 1.25); put(k + COLS * 3 + i, x, y1, outAt(x, y1, g) + .032, TONGUE, .7);
    }
    const fang = COLS * (ROWS + 4);
    [-1, 1].forEach((side, n) => { const x = side * w * .52, gap = upper(x / w) - lower(x / w), y = gum(x / w) - Math.min(.18, gap * .45), z = outAt(x, y, g) + .045, long = Math.min(.24, gap * .42); put(fang + n * 3, x - .075, y + .03, z, TOOTH); put(fang + n * 3 + 1, x + .075, y + .03, z, TOOTH); put(fang + n * 3 + 2, x, y - long, z + .02, TOOTH); });
    spot.needsUpdate = tint.needsUpdate = true;
  }
}
