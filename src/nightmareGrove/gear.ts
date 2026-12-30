import * as THREE from 'three';
import { Dice, INK, blockGeometry, clamp, contact, join, lerp, noise3, put, smooth, sway, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT STANDS ALONG THE ROAD AND IN THE CAMPS: poles and their wires, kilometre stones, sandbags, drums, crates, torches and
// lanterns, wire, and the four things a player steers by in the villa's yard. Rough, heavy, a little crooked, and each with
// an outline of its own: at night that is most of what is seen of it. Nothing here is red but the sticks in the open crate
// and, dull as old brick, the heads of the stones; and no letter stands on anything but those.

/** The wires of one span end this far on (toward -Z), at the next pole. */
export const WIRE_SPAN = 26;
/** Where a fire burns, over the middle of the piece: in the drum that is cut down (variant 2), at the top of each torch, in the ring of stones. */
export const DRUM_MOUTH = .62;
export const TORCH_MOUTH: readonly number[] = [3.42, 1.42];
export const CAMP_MOUTH = .2;

// ---------------------------------------------------------------------------------------------------------- the workshop
type Ink = THREE.ColorRepresentation;
type Part = THREE.BufferGeometry;
const TAU = Math.PI * 2, RAD = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);
/** Browner than fresh rust, so that by firelight nothing of iron looks red. */
const RUST = '#774a30', STEEL = '#8d8f8b';
const v = (x: number, y: number, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const mix = (a: Ink, b: Ink, k: number, times = 1): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), clamp(k, 0, 1)).multiplyScalar(times);
const wrapped = (variant: number, of: number): number => ((Math.floor(variant) % of) + of) % of;

/** Goes over every corner of a finished solid once more. */
function tint(g: Part, paint: (p: THREE.Vector3, c: THREE.Color, n: THREE.Vector3) => void): Part {
  const at = g.getAttribute('position') as THREE.BufferAttribute, colour = g.getAttribute('color') as THREE.BufferAttribute, normal = g.getAttribute('normal') as THREE.BufferAttribute;
  const p = v(0, 0), n = v(0, 0), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); n.fromBufferAttribute(normal, i); c.setRGB(colour.getX(i), colour.getY(i), colour.getZ(i)); paint(p, c, n); colour.setXYZ(i, c.r, c.g, c.b); }
  return g;
}
function inked(g: Part, ink: Ink): Part {
  const c = new THREE.Color(ink), n = g.getAttribute('position').count, data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(data, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return g;
}
/** Years out of doors: blotches, damp and dirt from below, moss where it lies level or low. */
function aged(g: Part, seed: number, o: { reach?: number; by?: number; moss?: number; blotch?: number } = {}): Part {
  const moss = new THREE.Color(INK.moss), { reach = .5, by = .5, blotch = .12 } = o;
  return tint(g, (p, c, n) => {
    c.multiplyScalar(1 + blotch * noise3(p.x * 3.1 + seed * 7, p.y * 3.1, p.z * 3.1) + blotch * .6 * noise3(p.x * 8 + seed, p.y * 8, p.z * 8));
    if (o.moss) c.lerp(moss, o.moss * smooth(.55 - p.y / (reach * 2.4) + .5 * noise3(p.x * 2.6 + seed, p.y * 2.6, p.z * 2.6) + .3 * Math.max(0, n.y)));
    contact(c, p.y, reach, by);
  });
}

/** A flat round spot of `n` corners that faces up. */
function spot(r: number, n: number, ink: Ink): Part {
  const at: number[] = []; for (let i = 1; i < n - 1; i++) for (const k of [0, i + 1, i]) at.push(Math.cos(k / n * TAU) * r, 0, Math.sin(k / n * TAU) * r);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals();
  return inked(g, ink);
}
const box = (w: number, h: number, d: number, ink: Ink): Part => inked(new THREE.BoxGeometry(w, h, d), ink);
/** Its edges are cut, and rubbed pale. */
function block(w: number, h: number, d: number, ink: Ink, bevel = .015, rubbed = .3): Part {
  return tint(inked(blockGeometry(w, h, d, bevel), ink), (_p, c, n) => { if (Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)) < .95) c.multiplyScalar(1 + rubbed); });
}

interface Turning { sides?: number; paint?: (p: THREE.Vector3, step: number, c: THREE.Color) => void; crease?: number; from?: number }
/** A profile [radius, height] turned about the y axis: smooth all round, and hard wherever the profile turns sharply. It is
 * listed from below, up the outside, and over the top inward. */
function turned(profile: readonly (readonly [number, number])[], ink: Ink, o: Turning = {}): Part {
  const { sides = 10, crease = .72, from = 0 } = o, position: number[] = [], normal: number[] = [], colour: number[] = [], base = new THREE.Color(ink), c = new THREE.Color(), p = v(0, 0);
  const steps = profile.slice(1).map((b, i) => { const [r, y] = [b[0] - profile[i][0], b[1] - profile[i][1]], l = Math.hypot(r, y) || 1; return [y / l, -r / l] as const; });
  const facing = (step: number, end: number): readonly [number, number] => {
    const a = steps[step], b = steps[step + (end ? 1 : -1)]; if (!b || a[0] * b[0] + a[1] * b[1] < crease) return a;
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  steps.forEach((_, i) => {
    const n = [facing(i, 0), facing(i, 1)];
    for (let j = 0; j < sides; j++) {
      const quad: [number, number][] = [];
      if (profile[i][0] > 1e-5) quad.push([0, j], [1, j], [0, j + 1]);
      if (profile[i + 1][0] > 1e-5) quad.push([0, j + 1], [1, j], [1, j + 1]);
      for (const [end, q] of quad) {
        const w = from + q / sides * TAU, [r, y] = profile[i + end];
        p.set(Math.cos(w) * r, y, Math.sin(w) * r); c.copy(base); o.paint?.(p, i, c);
        position.push(p.x, p.y, p.z); normal.push(Math.cos(w) * n[end][0], n[end][1], Math.sin(w) * n[end][0]); colour.push(c.r, c.g, c.b);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return g;
}
/** From the y axis to a line from `a` to `b`. */
function along(g: Part, a: THREE.Vector3, b: THREE.Vector3): Part {
  return g.applyMatrix4(new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), v(1, 1, 1)));
}
interface Rod { to?: number; sides?: number; caps?: boolean; steps?: number; paint?: Turning['paint'] }
/** A round bar from `a` to `b`; `steps` lengths of it, for what is painted along it. */
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, ink: Ink, o: Rod = {}): Part {
  const long = a.distanceTo(b), { to = r, sides = 6, caps = true, steps = 1 } = o, profile: [number, number][] = Array.from({ length: steps + 1 }, (_, i) => [lerp(r, to, i / steps), long * i / steps]);
  if (caps) { profile.unshift([0, 0]); profile.push([0, long]); }
  return along(turned(profile, ink, { sides, paint: o.paint && ((p, step, c) => o.paint!(p, caps ? clamp(step - 1, 0, steps - 1) : step, c)) }), a, b);
}
/** `n` points along a soft line through those given. */
const line = (points: readonly THREE.Vector3[], n: number, closed = false): THREE.Vector3[] => new THREE.CatmullRomCurve3([...points], closed, 'centripetal').getPoints(n - 1);
/** Cord, cable, thin iron: its ends are left open, since they go into something. */
function wire(points: readonly THREE.Vector3[], r: number, ink: Ink, sides = 3, paint?: Parameters<typeof sweep>[4]): Part {
  const g = sweep(points.map(at => ({ at, radius: r })), sides, ink, undefined, paint), index = g.getIndex()!;
  g.setIndex(Array.from(index.array).slice(0, -6 * sides)); g.computeVertexNormals();
  return g;
}
/** Bamboo: a pale swollen joint with a dark line over it, `joints` times; `bends` are places (0..1) where it needs one ring more. */
function cane(points: readonly THREE.Vector3[], from: number, to: number, joints: number, ink: Ink, bends: readonly number[] = []): Part {
  const curve = new THREE.CatmullRomCurve3([...points], false, 'centripetal'), spots: [number, number][] = [[0, 0]], green = new THREE.Color(INK.bambooDark), pale = new THREE.Color('#d6c48e'), node = new THREE.Color('#4b3b22');
  for (let i = 0; i < joints; i++) { const t = (i + .62 + .12 * Math.sin(i * 2.7)) / joints, d = .035 / curve.getLength(); spots.push([t - d, 0], [t, 1], [t + d, 2]); }
  spots.push([1, 0], ...bends.map((t): [number, number] => [t, 0])); spots.sort((a, b) => a[0] - b[0]);
  return sweep(spots.map(([t, k]) => ({ at: curve.getPointAt(Math.min(1, t)), radius: lerp(from, to, t) * (k === 1 ? 1.26 : 1) })), 5, ink, () => 1, (p, t, w, c) => {
    const k = spots[Math.round(t * (spots.length - 1))][1]; if (k === 1) c.lerp(pale, .7); else if (k === 2) c.copy(node); else c.lerp(green, .3 + .35 * noise3(p.y * 1.7, w));
  });
}
/** Thin stuff: `at` gives a point for u, w in 0..1. */
function cloth(nu: number, nw: number, at: (u: number, w: number) => THREE.Vector3, paint: (u: number, w: number, c: THREE.Color) => void): Part {
  const position: number[] = [], colour: number[] = [], index: number[] = [], c = new THREE.Color();
  for (let j = 0; j <= nw; j++) for (let i = 0; i <= nu; i++) {
    const p = at(i / nu, j / nw); position.push(p.x, p.y, p.z); paint(i / nu, j / nw, c); colour.push(c.r, c.g, c.b);
    if (i < nu && j < nw) { const a = j * (nu + 1) + i; index.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
const barb = (p: THREE.Vector3, dice: Dice, ink: Ink, long = .055): Part => put(inked(new THREE.TetrahedronGeometry(1), ink), p.x, p.y, p.z, dice.range(0, TAU), [long, .011, .014], dice.range(0, TAU), dice.range(0, TAU));

// --------------------------------------------------------------------------------------------------- poles and their wires
const LEAN = 3 * RAD, POLE = 8;
/** The two arms: how far up the pole, how much each hangs, and where along it the wires go. */
const ARMS = [{ up: 7.62, tilt: 1.4 * RAD, wires: [-.62, .26, .62] }, { up: 6.98, tilt: -2.2 * RAD, wires: [-.62, .62] }] as const;
/** The pole leans toward -X; its head is in the same place on all three. */
const onPole = (h: number): THREE.Vector3 => v(-Math.sin(LEAN) * h, Math.cos(LEAN) * h);
function onArm(arm: (typeof ARMS)[number], x: number, up = 0): THREE.Vector3 {
  const a = arm.tilt + LEAN, m = onPole(arm.up);
  return v(m.x + Math.cos(a) * x - Math.sin(a) * up, m.y + Math.sin(a) * x + Math.cos(a) * up, .15);
}
const NECK = .24, ENDS = ARMS.flatMap(arm => arm.wires.map(x => onArm(arm, x, NECK)));

function pole(variant: number): GroveModel {
  const parts: Part[] = [], dice = new Dice(601 + variant), bow = [.1, -.07, .05][variant], sag = [-.05, .06, .04][variant], old = mix(INK.barkPale, INK.timberDark, .35), dark = new THREE.Color(INK.barkDark), pale = new THREE.Color('#a89a80');
  const axis = (h: number): THREE.Vector3 => { const k = clamp(h / 6.9, 0, 1), p = onPole(h); p.x += bow * Math.sin(k * Math.PI); p.z += sag * Math.sin(k * Math.PI); return p; };
  const heights = [-.4, .02, .5, 1.3, 2.7, 4.3, 5.9, POLE];
  parts.push(sweep(heights.map((h, i) => ({ at: axis(h), radius: lerp(.135, .088, clamp(h / POLE, 0, 1)) * (i < 2 ? 1.12 : 1 + .03 * noise3(h, variant)) })), 8, old, () => 1, (p, _t, w, c) => {
    const split = noise3(w * 2.2 + variant * 9, p.y * .35);
    c.lerp(split > .25 ? dark : pale, .5 * Math.abs(split)); contact(c, p.y, 1.1, .5);
  }));
  // Two arms, let into its front, each with a pair of flat stays under it.
  const iron = mix(INK.iron, RUST, .45);
  for (const [i, arm] of ARMS.entries()) {
    parts.push(put(block(1.42, .125, .115, mix(INK.timber, INK.barkPale, .5, i ? .86 : 1), .018), onArm(arm, 0).x, onArm(arm, 0).y, .15, 0, 1, 0, arm.tilt + LEAN));
    for (const s of [-1, 1]) parts.push(bar(onArm(arm, s * .4, -.04), onPole(arm.up - .4).setZ(.1), .017, iron, { sides: 4, caps: false }));
    for (const x of arm.wires) {
      const tilt = arm.tilt + LEAN, foot = onArm(arm, x, .06), white = mix('#e4e2d6', '#a9b2a6', dice.range(0, .45));
      parts.push(put(turned([[.02, 0], [.02, .06]], iron, { sides: 4 }), foot.x, foot.y, .15, 0, 1, 0, tilt),
        put(turned([[.084, .045], [.05, .13], [.074, .15], [.034, .22], [0, .225]], white, { sides: 6, paint: (_p, step, c) => { if (step === 1) c.multiplyScalar(.72); } }), foot.x, foot.y, .15, dice.next(), 1, 0, tilt));
    }
  }
  const glow: Part[] = [];
  if (variant === 1) {
    // A grey pot of oil, its fins, three white necks, and a wire from each of two up to the arm. It is why the pole leans.
    const at = axis(5.55).add(v(-.385, 0, .02)), grey = '#7f8886', tank: Part[] = [turned([[0, -.4], [.23, -.4], [.255, -.36], [.255, .3], [.285, .31], [.285, .36], [.2, .42], [0, .44]], grey, { sides: 12, paint: (p, step, c) => {
      if (step < 4) c.lerp(new THREE.Color(RUST), .5 * smooth((-.05 - p.y + .35 * noise3(p.x * 6, p.y * 1.4, p.z * 6)) / .4)); } })];
    for (let i = 0; i < 5; i++) { const w = (i + .5) / 5 * Math.PI; tank.push(put(box(.13, .5, .032, i % 2 ? '#98a19e' : '#6f7775'), -Math.sin(w) * .275, -.04, Math.cos(w) * .275, -Math.PI / 2 - w)); }
    for (const [x, z] of [[-.12, .09], [.1, .1], [0, -.11]]) tank.push(put(turned([[.055, 0], [.035, .07], [.05, .09], [.022, .2], [0, .2]], '#d9d6c8', { sides: 5 }), x, .41, z));
    parts.push(put(join(tank), at.x, at.y, at.z, 0, 1, 0, LEAN));
    for (const y of [-.25, .2]) parts.push(put(box(.34, .06, .12, iron), at.x + .3, at.y + y, at.z));
    parts.push(wire(line([v(at.x - .12, at.y + .6, .11), v(at.x - .42, at.y + .85, .2), onArm(ARMS[1], -.55, -.02)], 6), .013, INK.ironDark), wire(line([v(at.x + .1, at.y + .6, .12), v(at.x + .02, at.y + .95, .26), onArm(ARMS[1], -.2, -.02)], 6), .013, INK.ironDark));
  } else if (variant === 2) {
    // A bent pipe out over the road, a tin shade, a bulb.
    const from = axis(5.1).setZ(.08), out = v(-1.3, 5.78, 0);
    parts.push(wire(line([from, v(-.55, 5.62, .07), v(-.98, 5.9, .03), v(-1.24, 5.88, 0), out], 9), .026, iron, 5), bar(axis(5.75).setZ(.06), v(-.78, 5.79, .05), .014, iron, { sides: 3, caps: false }));
    parts.push(put(turned([[0, .16], [.1, .13], [.31, .0], [.33, .0], [.12, .17], [.07, .27], [0, .28]], '#7c857f', { sides: 12, paint: (p, step, c) => { if (step < 2) c.set('#d8d6c4'); else if (step > 2) c.lerp(new THREE.Color(RUST), .55 * smooth(.5 + noise3(p.x * 9, p.z * 9, 4))); } }), -1.3, 5.46, 0, 0, 1, .05, .07));
    parts.push(wire(line([v(-1.0, 5.93, .06), v(-.85, 6.4, .12), onArm(ARMS[1], -.42, -.03)], 6), .012, INK.ironDark));
    glow.push(put(turned([[0, -.1], [.062, -.07], [.075, -.01], [.045, .07], [.03, .1]], INK.bulb, { sides: 8, paint: (p, _s, c) => { if (p.y < 0) c.lerp(new THREE.Color('#fff6da'), .7); } }), -1.3, 5.43, 0));
  } else {
    // Rungs of bent iron, for him who mends the wires.
    for (let i = 0; i < 6; i++) { const p = axis(2.6 + i * .52), s = i % 2 ? 1 : -1; parts.push(bar(v(p.x + s * .06, p.y, p.z + .03), v(p.x + s * .27, p.y + .035, p.z + .05), .017, iron, { sides: 4 })); }
  }
  return { geometry: join(parts), glow: glow.length ? join(glow) : undefined, lamps: variant === 2 ? [{ at: [-1.3, 5.36, 0], colour: '#ffc27a', power: 5 }] : undefined };
}

/** Five wires of one span, neck to neck; no tangle: that came decades later. */
function wires(): GroveModel {
  const sag = [.62, .55, .74, .8, .5], drift = [.05, -.04, .06, -.05, .03];
  return { geometry: join(ENDS.map((p, i) => wire(Array.from({ length: 11 }, (_, k) => { const t = k / 10, hang = 4 * t * (1 - t); return v(p.x + drift[i] * hang, p.y - sag[i] * hang, p.z - WIRE_SPAN * t); }), .0175, i % 2 ? '#4d4a44' : '#5a5349'))) };
}

// --------------------------------------------------------------------------------------------------------- kilometre stones
/** A raised stroke along flat points, `wide` across: its face at `z + high`, its walls down to `z`. The corners are mitred. */
function stroke(points: readonly (readonly [number, number])[], wide: number, z: number, high: number, ink: Ink, closed = false): Part {
  const n = points.length, position: number[] = [], colour: number[] = [], face = new THREE.Color(ink), wall = face.clone().multiplyScalar(.6), left: [number, number][] = [], right: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = points[i], a = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let [ax, ay, bx, by] = [x - a[0], y - a[1], b[0] - x, b[1] - y]; const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (la < 1e-9) [ax, ay] = [bx / lb, by / lb]; else { ax /= la; ay /= la; } if (lb < 1e-9) [bx, by] = [ax, ay]; else { bx /= lb; by /= lb; }
    let nx = -(ay + by), ny = ax + bx; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    const k = wide / 2 / Math.max(.55, nx * -ay + ny * ax);
    left.push([x + nx * k, y + ny * k]); right.push([x - nx * k, y - ny * k]);
  }
  const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], tone: THREE.Color): void => { for (const p of [a, b, c, a, c, d]) { position.push(p[0], p[1], p[2]); colour.push(tone.r, tone.g, tone.b); } };
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, [l0, l1, r0, r1] = [left[i], left[j], right[i], right[j]];
    quad([...r0, z + high], [...r1, z + high], [...l1, z + high], [...l0, z + high], face);
    quad([...l0, z + high], [...l1, z + high], [...l1, z], [...l0, z], wall); quad([...r1, z + high], [...r0, z + high], [...r0, z], [...r1, z], wall);
  }
  if (!closed) for (const [a, b] of [[left[0], right[0]], [right[n - 1], left[n - 1]]]) quad([...a, z + high], [...a, z], [...b, z], [...b, z + high], wall);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.computeVertexNormals();
  return g;
}
type Glyph = { wide: number; lines: readonly (readonly (readonly [number, number])[])[]; rings?: readonly (readonly (readonly [number, number])[])[] };
/** A grave falls from the left down to the right. It stands clear over its letter. */
const GRAVE = [[.18, 1.74], [.68, 1.4]] as const;
const ROUND = [[.27, 1], [.73, 1], [1, .77], [1, .23], [.73, 0], [.27, 0], [0, .23], [0, .77]] as const;
const GLYPHS: Record<string, Glyph> = {
  S: { wide: .86, lines: [[[1, .82], [.8, 1], [.22, 1], [0, .86], [0, .66], [.2, .54], [.8, .46], [1, .34], [1, .14], [.78, 0], [.2, 0], [0, .18]]] },
  À: { wide: 1, lines: [[[0, 0], [.5, 1]], [[1, 0], [.5, 1]], [[.2, .32], [.8, .32]], GRAVE] },
  I: { wide: 0, lines: [[[0, 0], [0, 1]]] },
  G: { wide: .92, lines: [[[1, .82], [.77, 1], [.25, 1], [0, .78], [0, .22], [.25, 0], [.77, 0], [1, .18], [1, .47], [.56, .47]]] },
  Ò: { wide: .92, lines: [GRAVE], rings: [ROUND] },
  N: { wide: .9, lines: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 0]]] },
  '1': { wide: .3, lines: [[[0, .74], [1, 1], [1, 0]]] },
  '3': { wide: .56, lines: [[[.02, .86], [.26, 1], [.7, 1], [.94, .86], [.94, .67], [.68, .53], [.36, .53]], [[.68, .53], [1, .37], [1, .15], [.74, 0], [.24, 0], [0, .15]]] },
  '4': { wide: .62, lines: [[[.74, 0], [.74, 1]], [[.74, 1], [0, .3]], [[0, .3], [1, .3]]] },
  '5': { wide: .56, lines: [[[.94, 1], [.12, 1], [.05, .55], [.7, .6], [1, .43], [1, .17], [.74, 0], [.24, 0], [0, .14]]] },
  '8': { wide: .56, lines: [], rings: [[[.28, 1], [.72, 1], [.93, .87], [.93, .66], [.72, .53], [.28, .53], [.07, .66], [.07, .87]], [[.27, .53], [.73, .53], [1, .37], [1, .15], [.73, 0], [.27, 0], [0, .15], [0, .37]]] },
};
/** A line of letters about x = 0, its foot at `y`, `high` tall: it returns how wide it came out. */
function letters(text: string, y: number, high: number, wide: number, gap: number, z: number, ink: Ink, out: Part[]): number {
  const h = high - wide, across = [...text].map(ch => GLYPHS[ch].wide * h), total = across.reduce((s, w) => s + w + wide, 0) + gap * (text.length - 1); let x = -total / 2 + wide / 2;
  [...text].forEach((ch, i) => {
    const g = GLYPHS[ch], at = (points: readonly (readonly [number, number])[]): [number, number][] => points.map(([a, b]) => [x + a * across[i], y + wide / 2 + b * h]);
    for (const points of g.lines) out.push(stroke(at(points), points === GRAVE ? wide * .86 : wide, z, .016, ink));
    for (const points of g.rings ?? []) out.push(stroke(at(points), wide, z, .016, ink, true));
    x += across[i] + wide + gap;
  });
  return total;
}
const KILOMETRES = [18, 14, 11, 8, 5, 3, 1] as const;
function kilometre(variant: number): GroveModel {
  const dice = new Dice(311 + variant * 7), W = .3, D = .165, top = 1.2, round = 1.2 - W * .92, lime = new THREE.Color('#e9e4d4'), band = new THREE.Color('#7c3b2f'), green = new THREE.Color(INK.moss), mould = new THREE.Color(INK.damp);
  // Its outline, from the ground up over the round top; four rings of it from the back to the front, the edges cut.
  const half = (y: number): number => y <= round ? W : W * Math.sqrt(Math.max(0, 1 - ((y - round) / (top - round)) ** 2));
  const rows = [-.3, 0, .12, .3, .5, .72, .9, .998, .998, 1.06, 1.12, 1.165, 1.2], position: number[] = [], colour: number[] = [], c = new THREE.Color();
  const push = (x: number, y: number, z: number, dark: boolean): void => {
    const chip = noise3(x * 7 + variant * 11, y * 7, z * 9), low = clamp(1 - y / .34 + .5 * noise3(x * 5 + variant * 3, y * 5, z), 0, 1);
    position.push(x * (1 + .025 * chip), y, z * (1 + .05 * chip));
    c.copy(dark ? band : lime).multiplyScalar(.96 + .07 * chip).lerp(mould, .55 * smooth(low)).lerp(green, .5 * smooth(low * 1.2 - .5)); contact(c, y, .3, .5);
    // (rain has run down from the band)
    if (!dark && y > .8) c.lerp(mould, .22 * smooth(noise3(x * 13 + variant * 5, 3) * 1.4));
    colour.push(c.r, c.g, c.b);
  };
  const cut = .032;
  for (let i = 0; i < rows.length - 1; i++) {
    const [y0, y1] = [rows[i], rows[i + 1]]; if (y1 - y0 < 1e-6) continue; const dark = y0 >= .99, w = (y: number, k: number): number => Math.max(0, half(y) - k);
    // Front, back, the cut edges and the sides of this row.
    const strip = (a: [number, number], b: [number, number], ax: [number, number]): void => { // (a: x, z below; b: x, z above; ax: the other end)
      push(a[0], y0, a[1], dark); push(ax[0], y0, ax[1], dark); push(b[0], y1, b[1], dark);
    };
    for (const s of [1, -1]) {
      const f = [[w(y0, cut) * s, D], [w(y0, 0) * s, D - cut], [w(y0, 0) * s, -D + cut], [w(y0, cut) * s, -D]] as [number, number][], g = [[w(y1, cut) * s, D], [w(y1, 0) * s, D - cut], [w(y1, 0) * s, -D + cut], [w(y1, cut) * s, -D]] as [number, number][];
      for (let k = 0; k < 3; k++) if (s > 0) { strip(f[k], g[k], f[k + 1]); push(f[k + 1][0], y0, f[k + 1][1], dark); push(g[k + 1][0], y1, g[k + 1][1], dark); push(g[k][0], y1, g[k][1], dark); }
        else { strip(f[k + 1], g[k + 1], f[k]); push(f[k][0], y0, f[k][1], dark); push(g[k][0], y1, g[k][1], dark); push(g[k + 1][0], y1, g[k + 1][1], dark); }
      // (each half of the front and of the back)
      for (const z of [D, -D]) { const [p, q, r, t] = [[0, y0], [w(y0, cut) * s, y0], [w(y1, cut) * s, y1], [0, y1]]; for (const m of s * z > 0 ? [p, q, r, p, r, t] : [p, r, q, p, t, r]) push(m[0], m[1], z, dark); }
    }
  }
  // (at the very top the rows run together: what has no width is left out)
  const area = (i: number): number => { const [a, b, d] = [0, 3, 6].map(k => v(position[i + k], position[i + k + 1], position[i + k + 2])); return b.sub(a).cross(d.sub(a)).length(); };
  for (let i = position.length - 9; i >= 0; i -= 9) if (area(i) < 1e-8) { position.splice(i, 9); colour.splice(i, 9); }
  const stone = new THREE.BufferGeometry(); stone.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); stone.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); stone.computeVertexNormals();
  const parts = [stone];
  letters('SÀI', .745, .152, .035, .036, D, '#1f2226', parts); letters('GÒN', .468, .152, .035, .034, D, '#1f2226', parts);
  letters(String(KILOMETRES[variant]), .105, .29, .062, .052, D, '#1f2226', parts);
  return { geometry: put(join(parts), 0, 0, 0, 0, 1, dice.range(-.07, -.02), dice.range(.02, .06) * (variant % 2 ? -1 : 1)) };
}

// ---------------------------------------------------------------------------------------------------------------- sandbags
const SACKS = [INK.sack, '#8f8160', '#77765a', '#a08d66', '#85805e'];
/** A filled bag lying along x, `long` by `high` by `deep`, or only that half of it which can be seen from the front; `end` is the end (-1, 1; 2: both) that closes a wall. */
function bag(long: number, high: number, deep: number, seed: number, shape: 'whole' | 'front' | 'crest', end = 0): Part {
  const section: [number, number][] = shape === 'whole' ? [[.0, .2], [.44, .52], [.97, .27], [1, -.2], [.5, -.52], [0, -.25]] : shape === 'front' ? [[.02, end ? -.02 : .16], [.26, .5], [.72, .48], [.99, end ? -.02 : .1]] : [[.02, end ? -.02 : .16], [.26, .5], [.72, .48], [1, .2], [.97, -.02]];
  const rings = [[-.5, end < 0 || end > 1 ? .78 : .5], [-.4, .95], [.03, 1.02], [.4, .95], [.5, end > 0 ? .78 : .5]].filter((_, i) => shape === 'whole' || i !== 2), m = section.length, whole = shape === 'whole', position: number[] = [], colour: number[] = [], index: number[] = [];
  const base = mix(SACKS[Math.abs(Math.floor(seed * 13.7)) % SACKS.length], INK.sackDark, .12 + .2 * noise3(seed, 4)), c = new THREE.Color(), seam = new THREE.Color(INK.sackDark);
  rings.forEach(([x, k], i) => section.forEach(([y, z], j) => {
    const q = 1 + .09 * noise3(x * 3 + seed * 5, y * 2.2, z * 3 + seed);
    position.push(x * long, (.45 + (y - .45) * (k * .5 + .5) * q) * high, z * deep * k * q);
    c.copy(base).multiplyScalar(.62 + .5 * y); if (k < .8) c.lerp(seam, .6); c.multiplyScalar(1 + .1 * noise3(x * 9 + seed, y * 6, z * 6)); colour.push(c.r, c.g, c.b);
    if (i < rings.length - 1 && (whole || j < m - 1)) { const a = i * m + j, b = i * m + (j + 1) % m; index.push(a, a + m, b, b, a + m, b + m); }
  }));
  for (const e of whole || end > 1 ? [0, rings.length - 1] : end ? [end < 0 ? 0 : rings.length - 1] : []) for (let j = 1; j < m - 1; j++) { const a = e * m; index.push(...(e ? [a, a + j + 1, a + j] : [a, a + j, a + j + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
const COURSE = .225;
/** A wall of bags along `path` (metres along it -> where, and which way it runs), laid like bricks; each side of it only where it shows. */
function bagWall(path: (s: number) => { x: number; z: number; yaw: number }, from: number, to: number, courses: number, seed: number, step = 0): Part[] {
  const parts: Part[] = [], dice = new Dice(seed);
  for (let i = 0; i < courses; i++) {
    const a = from + (i ? step * i * dice.range(.7, 1.2) : 0), b = to - (i ? step * i * dice.range(.7, 1.2) : 0), n = Math.max(1, Math.round((b - a) / .76)), top = i === courses - 1, deep = .8 - i * .035;
    for (const side of [1, -1]) {
      const shift = (i + (side > 0 ? 0 : 1)) % 2 ? .3 : .02, cuts = Array.from({ length: n + 1 }, (_, k) => k === 0 ? a : k === n ? b : a + (b - a) * (k + shift - .16 + dice.range(-.07, .07)) / n);
      for (let k = 0; k < n; k++) {
        // (measured on its own face of the wall, so that the bags still meet where it turns)
        const face = [cuts[k], cuts[k + 1]].map(s => { const { x, z, yaw } = path(s); return v(x + Math.sin(yaw) * .3 * side, 0, z + Math.cos(yaw) * .3 * side); }), [p, q] = face, yaw = Math.atan2(p.z - q.z, q.x - p.x), m = p.clone().add(q).multiplyScalar(.5);
        const g = bag(p.distanceTo(q) * 1.06, COURSE * (top ? 1.14 : 1.07), deep, dice.range(1, 50), top ? 'crest' : 'front', n === 1 ? 2 : k === 0 ? -side : k === n - 1 ? side : 0);
        parts.push(put(g, m.x - Math.sin(yaw) * .3 * side, i * COURSE + .016 * noise3(m.x * 1.7, i + seed, m.z), m.z - Math.cos(yaw) * .3 * side, yaw + (side > 0 ? 0 : Math.PI) + dice.range(-.035, .035), 1, 0, dice.range(-.035, .035)));
      }
    }
  }
  return parts;
}
function bags(variant: number): GroveModel {
  const parts: Part[] = [], straight = (s: number): { x: number; z: number; yaw: number } => ({ x: s, z: .03 * Math.sin(s * 2.2), yaw: 0 });
  if (variant === 0) parts.push(...bagWall(straight, -1.5, 1.5, 5, 71, .02), put(box(2.8, .86, .42, '#3a3226'), 0, .45, 0));
  else if (variant === 1) {
    parts.push(...bagWall(straight, -1.5, -.3, 3, 131, .05), ...bagWall(straight, .52, 1.5, 3, 132, .07), put(box(1.05, .5, .42, '#3a3226'), -.9, .27, 0), put(box(.8, .5, .42, '#3a3226'), 1.01, .27, 0));
    // One has slid off into the gap.
    parts.push(put(bag(.62, .24, .42, 8.3, 'whole'), .13, -.01, .16, .7, 1, 0, .05), put(bag(.6, .23, .4, 11, 'whole'), -.86, .66, .0, .16, 1, 0, .06), put(bag(.58, .22, .4, 23, 'whole'), .3, .2, .1, 1.3, 1, 0, -.42));
  } else if (variant === 2) {
    // A quarter turn with a short straight at either end; it bulges toward +Z and +X.
    const r = 1.05, arc = r * Math.PI / 2, ends = .62, path = (s: number): { x: number; z: number; yaw: number } => {
      if (s < -arc / 2) return { x: -r - .1 + (s + arc / 2) + .55, z: r - .4, yaw: 0 };
      if (s > arc / 2) return { x: .45, z: -.4 - (s - arc / 2), yaw: Math.PI / 2 };
      const w = Math.PI / 2 - (s + arc / 2) / r; return { x: -r - .1 + .55 + Math.cos(w) * r, z: -.4 + Math.sin(w) * r, yaw: Math.PI / 2 - w };
    };
    parts.push(...bagWall(path, -arc / 2 - ends, arc / 2 + ends, 4, 209, .03));
    for (let i = 0; i < 6; i++) { const at = path(lerp(-arc / 2 - ends + .42, arc / 2 + ends - .42, i / 5)); parts.push(put(box(.5, .7, .36, '#3a3226'), at.x, .36, at.z, at.yaw)); }
  } else {
    const dice = new Dice(517), pile: [number, number, number, number, number][] = [
      [-.72, 0, .12, .2, .02], [-.1, 0, .36, -.12, .02], [.58, 0, .2, .35, 0], [-.42, 0, -.36, .1, 0], [.3, 0, -.38, -.2, .03], [.98, 0, -.2, 1.2, .02], [-1.12, 0, -.24, 1.35, 0],
      [-.42, .2, .06, .5, .05], [.24, .2, .1, -.32, -.04], [.62, .19, -.22, .9, -.1], [-.62, .19, -.3, -.3, .1], [-.05, .39, -.06, .15, .06], [.02, .59, -.1, -.5, .12], [-.2, 0, .9, .5, .0]];
    for (const [x, y, z, yaw, roll] of pile) parts.push(put(bag(dice.range(.6, .7), dice.range(.2, .235), dice.range(.4, .46), dice.range(1, 60), 'whole'), x, y - .01, z, yaw, 1, 0, roll));
    // (one has burst)
    parts.push(put(turned([[.46, 0], [.2, .1], [0, .16]], '#c8ae78', { sides: 9 }), .74, -.01, .56, 0, [1.1, 1, .8]));
  }
  return { geometry: aged(join(parts), variant + 3, { reach: .42, by: .55, moss: .28, blotch: .08 }) };
}

// ------------------------------------------------------------------------------------------------------- drums and crates
/** An oil drum .7 m across, 1.05 m high, its foot at the origin. `paint`: olive, blue-grey, or white to the middle. */
function drum(sides: number, ink: Ink, seed: number, o: { white?: number; foot?: boolean } = {}): Part {
  const rust = new THREE.Color(RUST), dark = new THREE.Color(INK.tileDark).lerp(new THREE.Color(INK.ironDark), .5), lime = new THREE.Color('#dcd7c6');
  const profile: [number, number][] = [[.352, .0], [.336, .045], [.336, .335], [.357, .365], [.336, .395], [.336, .655], [.357, .685], [.336, .715], [.336, 1.0], [.352, 1.05], [.32, 1.05], [.318, 1.0], [0, 1.0]]; if (o.foot) profile.unshift([0, .02], [.318, .02], [.32, 0]);
  const skip = o.foot ? 3 : 0;
  return turned(profile, ink, { sides, crease: .97, paint: (p, step, c) => {
    if (o.white && p.y < o.white && step - skip < 8) c.copy(lime);
    const w = Math.atan2(p.z, p.x), run = noise3(w * 2.4 + seed * 9, p.y * .9), lid = step - skip >= 11;
    c.lerp(rust, clamp(.12 + .75 * smooth(run * 1.6 - .22 + (step - skip === 2 || step - skip === 3 || step - skip === 5 || step - skip === 6 ? .35 : 0) + (p.y < .12 ? .4 : 0)), 0, .85));
    if (lid) c.lerp(dark, .4); if (step - skip === 9 || step - skip === 8 && p.y > 1.02) c.multiplyScalar(1.25);
  } });
}
function drums(variant: number): GroveModel {
  const parts: Part[] = [], olive = INK.olive; let glow: Part | undefined;
  const bung = (x: number, z: number): Part => put(turned([[.05, 0], [.045, .03], [0, .03]], INK.ironDark, { sides: 6 }), x, 1.0, z);
  if (variant === 0) parts.push(aged(join([drum(16, olive, 1), bung(.2, .06), bung(-.21, -.05)]), 1, { reach: .4 }));
  else if (variant === 1) parts.push(aged(put(put(drum(16, '#5c7078', 2, { foot: true }), 0, -.525, 0, .6), 0, .335, 0, .22, 1, 0, Math.PI / 2), 2, { reach: .4, moss: .35 }), aged(put(join([put(inked(new THREE.IcosahedronGeometry(.1, 0), INK.stone), -.28, .04, .33), put(inked(new THREE.IcosahedronGeometry(.085, 0), INK.stone), .3, .03, .36)]), 0, 0, 0, .1), 3));
  else if (variant === 2) {
    // Cut down, its rim left ragged; what burns in it is seen as a ring of holes round the foot.
    const high = .75, soot = new THREE.Color('#1b1715'), rust = new THREE.Color(RUST), sides = 16;
    const can = turned([[.352, 0], [.336, .045], [.336, .335], [.357, .365], [.336, .395], [.338, high], [.318, high], [.314, .5]], mix(INK.iron, RUST, .55), { sides, crease: .97, paint: (p, step, c) => {
      const w = Math.atan2(p.z, p.x); if (step > 4 && p.y > .7) p.y += .035 * noise3(w * 3.1, 2) + .02 * noise3(w * 9, 5);
      c.lerp(rust, .6 * smooth(.5 + noise3(w * 2.6, p.y * 3))); c.lerp(soot, step >= 6 ? .85 : .75 * smooth((p.y - .42 + .16 * noise3(w * 3, 7)) / .3)); if (step === 5) c.lerp(new THREE.Color('#a59a8c'), .5);
    } });
    parts.push(aged(can, 4, { reach: .3, by: .4 }));
    const holes: Part[] = [];
    for (let i = 0; i < 8; i++) { const w = (i + .5) / 8 * TAU, y = .17 + .03 * (i % 2), g = put(spot(.055, 6, INK.ember), 0, y, .3395 * Math.cos(Math.PI / sides) + .006, 0, 1, Math.PI / 2); holes.push(put(g, 0, 0, 0, w)); parts.push(put(put(spot(.082, 7, '#241712'), 0, y, .3395 * Math.cos(Math.PI / sides) + .003, 0, 1, Math.PI / 2), 0, 0, 0, w)); }
    // Coals, and the ends of what is burning.
    holes.push(put(inked(new THREE.CircleGeometry(.3, 8), '#8e2c0c'), 0, .5, 0, 0, 1, -Math.PI / 2));
    tint(holes[holes.length - 1], (p, c) => { if (Math.hypot(p.x, p.z) < .1) c.set(INK.ember); });
    for (const [x, z, w, r] of [[-.04, .03, .3, .24], [.05, -.03, 2.2, -.3], [.02, .05, 1.2, .5]]) parts.push(put(bar(v(-.2, 0), v(.23, .05), .042, '#2a201a', { sides: 5 }), x, .56, z, w, 1, 0, r));
    glow = join(holes);
  } else parts.push(aged(put(drum(11, olive, 5, { white: .5 }), -.4, 0, -.1, .4, 1, 0, .015), 5, { reach: .4 }), aged(put(drum(10, mix(INK.iron, INK.shutterBlue, .35), 7), .4, 0, .12, 1.5, 1, .05, -.03), 6, { reach: .4 }));
  return { geometry: join(parts), glow };
}

/** An ammunition crate, .98 m long, plain boards, its foot at the origin. */
function crate(dice: Dice, o: { lid?: boolean; open?: boolean; clasps?: boolean; cleats?: number } = {}): Part {
  const { lid = true, clasps = lid, cleats = 2 } = o, W = .98, H = .32, D = .4, wood = mix(INK.timber, INK.timberPale, dice.range(.1, .75)), dark = mix(INK.timberDark, INK.timber, .3), parts: Part[] = [];
  const board = (w: number, h: number, d: number, x: number, y: number, z: number): void => { parts.push(put(block(w, h, d, wood.clone().multiplyScalar(dice.range(.86, 1.1)), .012), x, y, z)); };
  if (o.open) { for (const s of [-1, 1]) { board(W, H - .02, .035, 0, H / 2, s * (D / 2 - .018)); parts.push(put(box(.035, H - .03, D - .06, wood), s * (W / 2 - .02), H / 2, 0)); } parts.push(put(box(W - .06, .02, D - .06, dark), 0, .07, 0)); }
  else { parts.push(put(box(W - .03, H - .02, D - .03, dark), 0, H / 2, 0)); for (const s of [-1, 1]) board(W, H / 2 - .008, D, 0, H / 2 + s * H / 4, 0); }
  if (lid) board(W + .03, .035, D + .03, 0, H + .02, 0);
  // Cleats at either end, and a loop of rope through each.
  for (const s of [-1, 1]) {
    for (let i = 0; i < cleats; i++) parts.push(put(box(.035, .07, D + .012, dark), s * (W / 2 + .014), H * (i ? .2 : .74), 0));
    parts.push(wire([v(s * (W / 2 + .03), H * .74, -.12), v(s * (W / 2 + .09), H * .52, -.1), v(s * (W / 2 + .11), H * .44, 0), v(s * (W / 2 + .09), H * .52, .1), v(s * (W / 2 + .03), H * .74, .12)], .02, INK.rope));
    if (clasps) parts.push(put(box(.05, .11, .02, INK.ironDark), s * .3, H - .035, D / 2 + .008));
  }
  return join(parts);
}
function ammo(variant: number): GroveModel {
  const dice = new Dice(809 + variant), parts: Part[] = []; let leaf: Part | undefined;
  if (variant === 0) parts.push(crate(dice));
  else if (variant === 1) parts.push(put(crate(dice, { clasps: false, cleats: 1 }), 0, 0, 0, .04), put(crate(dice, { clasps: false, cleats: 1 }), .05, .36, .02, -.1), put(crate(dice, { cleats: 1 }), -.04, .72, 0, .3));
  else if (variant === 2) {
    // Its lid stands behind it. The sticks are short and fat like those in the ground, and show their pale ends.
    const paper = new THREE.Color(INK.tnt), pale = '#d8b48a';
    parts.push(crate(dice, { lid: false, open: true }), put(block(.96, .42, .035, INK.timberPale, .012), .06, .2, -.32, .06, 1, -.3));
    for (const x of [-.3, .34]) parts.push(put(box(.07, .4, .03, INK.timberDark), .06 + x, .225, -.288, .06, 1, -.3));
    let i = 0;
    for (const z of [-.085, .085]) for (let k = 0; k < 5; k++) {
      i++; if (i === 8) continue; const x = (k - 2) * .175 + (z > 0 ? .02 : -.02), h = dice.range(.42, .5), stick = turned([[.074, .2], [.074, h], [.056, h + .012], [0, h + .008]], paper, { sides: 6, paint: (_p, step, c) => { if (step === 1) c.multiplyScalar(.7); if (step > 1) c.set(pale); } });
      parts.push(put(stick, x, 0, z, dice.next() * 6, 1, dice.range(-.09, .09), dice.range(-.12, .12)), put(spot(.022, 5, INK.tntDark), x, h + .013, z));
    }
    parts.push(put(turned([[0, -.2], [.074, -.2], [.074, .16], [.056, .172], [0, .168]], paper, { sides: 6, paint: (_p, step, c) => { if (step === 2) c.multiplyScalar(.7); if (step === 0 || step > 2) c.set(pale); } }), .16, .075, .36, .5, 1, Math.PI / 2, 0));
    // Straw between them and over the rim: thin blades, one triangle each.
    const position: number[] = [], colour: number[] = [], c = new THREE.Color(), bed = inked(new THREE.PlaneGeometry(.92, .34, 6, 2), INK.straw);
    for (let n = 0; n < 34; n++) { const x = dice.range(-.45, .45), z = dice.range(-.17, .17) * (n % 3 ? 1 : 1.15), w = dice.range(0, TAU), l = dice.range(.1, .2), y = .3 + dice.range(-.02, .03), t = .018; c.set(n % 3 ? INK.straw : INK.strawDark);
      position.push(x - Math.sin(w) * t, y, z + Math.cos(w) * t, x + Math.sin(w) * t, y, z - Math.cos(w) * t, x + Math.cos(w) * l, y + dice.range(-.06, .1), z + Math.sin(w) * l); for (let q = 0; q < 3; q++) colour.push(c.r, c.g, c.b); }
    const blades = new THREE.BufferGeometry(); blades.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); blades.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); blades.computeVertexNormals();
    tint(put(bed, 0, .275, 0, 0, 1, -Math.PI / 2), (p, k) => k.multiplyScalar(.8 + .35 * noise3(p.x * 9, p.z * 9)));
    leaf = sway(join([bed, blades]), () => 0);
  } else {
    // A tarpaulin over two stacks of them, one higher, roped down; at one corner a crate looks out.
    const n = 28, position: number[] = [], colour: number[] = [], index: number[] = [], c = new THREE.Color(), sheet = new THREE.Color('#a39a72'), deep = new THREE.Color(INK.canvasDark), roped = [-.33, .34];
    const high = (x: number): number => lerp(1.06, .7, smooth((x + .06) / .2 + .5));
    // Rings of it: down the sides from the edge to the hem (`drop` 0..1), and in over the top (`inward` 0..1).
    const ring = (w: number, inward: number, drop: number): THREE.Vector3 => {
      const cs = Math.cos(w), sn = Math.sin(w), sq = (Math.abs(cs) ** 7 + Math.abs(sn) ** 7) ** (-1 / 7), k = 1 - inward, x = cs * sq * .6 * k, z = sn * sq * .44 * k, front = Math.abs(sn * .6) > Math.abs(cs * .44), tied = front ? Math.min(...roped.map(r => clamp(Math.abs(x - r) / .16, 0, 1))) : 1;
      const fold = (Math.sin(w * 11 + 1.3) * .6 + Math.sin(w * 6 + .4) * .5) * tied, out = 1 + (.05 + .13 * tied + .1 * fold) * drop ** 1.3, up = .46 * smooth(1.25 - Math.abs(w - .62) / .5) * drop, top = high(x) + .035 * noise3(x * 4, z * 4, 2) - (inward === 0 ? .035 : 0) - (inward > .3 ? .03 : 0);
      return v(x * out, lerp(top, .05 + .03 * fold + up, drop), z * out);
    };
    const rows: [number, number][] = [[0, 1], [0, .72], [0, .36], [0, 0], [.1, 0], [.45, 0], [.75, 0]];
    rows.forEach(([inward, drop], i) => { for (let j = 0; j < n; j++) {
      const w = (j + .5) / n * TAU, p = ring(w, inward, drop), fold = Math.sin(w * 11 + 1.3) * .6 + Math.sin(w * 6 + .4) * .5; position.push(p.x, p.y, p.z);
      c.copy(sheet).lerp(deep, clamp(.3 - .6 * fold * drop + .35 * noise3(w * 2, i * 1.7), 0, .95)); if (i === 0) c.multiplyScalar(.8); if (i === 3 || i === 4) c.multiplyScalar(1.16); colour.push(c.r, c.g, c.b);
      if (i < rows.length - 1) { const a = i * n + j, b = i * n + (j + 1) % n; index.push(a, a + n, b, b, a + n, b + n); }
    } });
    const hub = position.length / 3, last = (rows.length - 1) * n; position.push(0, high(0) - .03, 0); c.copy(sheet).toArray(colour, colour.length); for (let j = 0; j < n; j++) index.push(last + j, hub, last + (j + 1) % n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setIndex(index); g.computeVertexNormals(); parts.push(g);
    for (const x of roped) { const h = high(x); parts.push(wire([[.1, .5], [.55, .475], [h - .05, .46], [h + .03, .38], [h + .02, 0], [h + .03, -.38], [h - .05, -.46], [.55, -.475], [.1, -.5]].map(([y, z], i) => v(x + .02 * Math.sin(i * 2), y, z)), .026, INK.rope)); }
    parts.push(put(crate(dice, { cleats: 1, clasps: false }), .25, 0, .22, -.05), put(box(.9, .3, .34, INK.timberDark), .02, .5, .1));
  }
  return { geometry: aged(join(parts), variant + 21, { reach: .3, by: .4, blotch: .1 }), leaf };
}
function jerry(variant: number): GroveModel {
  const can = (ink: Ink, seed: number, sides: readonly number[]): Part => {
    const rib = mix(ink, '#d8d2b8', .1), parts: Part[] = [block(.42, .5, .2, ink, .035, .18), put(turned([[.055, 0], [.05, .1], [0, .1]], INK.ironDark, { sides: 4 }), -.16, .22, 0, 0, 1, 0, .6)];
    for (const s of sides) for (const t of [-1, 1]) parts.push(put(box(.44, .04, .024, rib), 0, -.02, s * .1, 0, 1, 0, t * .72));
    for (const z of [-.064, 0, .064]) parts.push(put(box(.22, .075, .032, rib), .05, .285, z)); parts.push(put(box(.1, .03, .17, ink), .05, .262, 0));
    return tint(join(parts), (p, c) => c.lerp(new THREE.Color(RUST), .55 * smooth(noise3(p.x * 6 + seed, p.y * 5, p.z * 6) * 1.5 - .2)));
  };
  const g = variant === 0 ? put(can(INK.olive, 2, [-1, 1]), 0, .25, 0, .1) : join([put(can(mix(INK.olivePale, INK.canvas, .3), 3, [1]), -.22, .25, .02, .5), put(can(INK.olive, 9, [-1]), .28, .1, .12, -.35, 1, Math.PI / 2, 0)]);
  return { geometry: aged(g, variant + 41, { reach: .22 }) };
}

// ------------------------------------------------------------------------------------------------------- fires and lanterns
/** A bamboo pole, an oil tin wired to its top, a wick of rag. */
function torch(variant: number): GroveModel {
  const high = TORCH_MOUTH[variant], dice = new Dice(97 + variant), b = variant ? .03 : .07, tin = high - .3, soot = new THREE.Color('#1c1815');
  const parts: Part[] = [cane([v(variant ? .05 : .14, -.35, 0), v(b + .02, high * .4, .03), v(0, high * .75, 0), v(0, tin + .06, 0)], variant ? .05 : .062, .043, variant ? 3 : 5, mix(INK.bambooDry, INK.bamboo, .25))];
  parts.push(put(turned([[0, 0], [.1, 0], [.106, .2], [.122, .21], [.09, .23], [0, .2]], mix(INK.iron, RUST, .5), { sides: 7, paint: (p, step, c) => { c.lerp(soot, step > 3 ? .85 : .6 * smooth((p.y - .06) / .16)); if (step === 2 || step === 3) c.set('#8d8476'); } }), 0, tin, 0, dice.next()));
  // (the wick: twisted rag, burnt black at its end)
  parts.push(sweep([v(0, tin + .19), v(.012, tin + .25), v(0, high)].map((at, i) => ({ at, radius: [.05, .066, .03][i] })), 4, '#6b5b46', () => 1, (_p, t, _w, c) => c.lerp(soot, .45 + .5 * t)));
  parts.push(put(turned([[.06, 0], [.064, .04]], INK.ironDark, { sides: 5 }), 0, tin - .06, 0));
  return { geometry: aged(join(parts), variant + 51, { reach: .7, by: .55, blotch: .08 }) };
}
function campfire(): GroveModel {
  const dice = new Dice(1201), parts: Part[] = [], black = new THREE.Color('#171311');
  // Ash and burnt earth, stones round it, sooty on the side of the fire.
  parts.push(turned([[.56, 0], [.36, .04], [0, .06]], INK.ash, { sides: 9, paint: (p, _s, c) => { const r = Math.hypot(p.x, p.z); c.lerp(black, r > .45 ? .9 : .35 + .3 * noise3(p.x * 9, p.z * 9)); } }));
  for (let i = 0; i < 8; i++) {
    const w = i / 8 * TAU + dice.range(-.14, .14), s = dice.range(.115, .185), r = .56 + dice.range(-.03, .04), g = new THREE.IcosahedronGeometry(s, 0);
    parts.push(tint(put(inked(g, i % 3 ? INK.stoneDark : INK.stone), Math.cos(w) * r, s * .5, Math.sin(w) * r, dice.range(0, 6), [1.15, .85, 1], dice.range(-.3, .3)), (p, c) => c.lerp(black, .75 * smooth((r - Math.hypot(p.x, p.z)) / .12 + .2))));
  }
  for (const [w, up] of [[.3, .3], [1.9, .26], [3.1, .33], [4.6, .3]]) parts.push(bar(v(Math.cos(w) * .42, .05, Math.sin(w) * .42), v(Math.cos(w) * -.02, up, Math.sin(w) * -.02), .05, '#4a3626', { to: .036, sides: 5, paint: (p, _s, c) => c.lerp(black, smooth(p.y / .5 + .1)) }));
  // An iron stuck in the ground and bent over, and a pot on its hook.
  const hook = v(.02, 1.02, .02), iron = mix(INK.iron, '#2a2320', .45);
  parts.push(wire(line([v(.72, -.1, -.22), v(.72, .55, -.22), v(.66, 1.15, -.2), v(.36, 1.31, -.09), v(.08, 1.22, .01), v(.0, 1.08, .02), hook], 9), .026, iron, 4));
  parts.push(wire([v(-.17, .9, .02), v(-.13, 1.0, .02), hook, v(.17, 1.0, .02), v(.21, .9, .02)], .014, iron, 3));
  parts.push(put(turned([[0, 0], [.16, .02], [.215, .12], [.185, .24], [.21, .258], [.17, .278], [0, .305]], '#3b3532', { sides: 9, crease: .5, paint: (p, step, c) => { c.lerp(black, p.y < .12 ? .7 : .25); if (step === 4) c.set('#8b8378'); if (step === 5) c.set('#5f5951'); } }), .02, .66, .02), put(box(.06, .04, .03, '#6e665c'), .02, .965, .02));
  const coals = Array.from({ length: 5 }, (_, i) => { const w = i * 2.4, r = .05 + .035 * i; return put(inked(new THREE.TetrahedronGeometry(dice.range(.03, .055)), i % 2 ? INK.ember : '#c2410f'), Math.cos(w) * r, .07, Math.sin(w) * r, w); });
  return { geometry: join(parts), glow: join(coals) };
}

/** A hurricane lantern, .45 m high, its foot at the origin; `bail` its handle: up where it hangs, fallen to one side where it stands. */
function hurricane(bail: 'up' | 'down', ink: Ink = '#6d7a78'): { body: Part; glass: Part } {
  const dark = mix(ink, INK.ironDark, .5), rust = new THREE.Color(RUST), parts: Part[] = [
    turned([[.1, 0], [.122, .015], [.122, .075], [.075, .105], [.058, .125]], ink, { sides: 8, paint: (p, step, c) => { c.lerp(rust, .5 * smooth(.45 + noise3(p.x * 14, p.y * 14, p.z * 14))); if (step === 2) c.multiplyScalar(1.2); } }),
    turned([[.066, .3], [.086, .315], [.06, .355], [.056, .395], [.072, .4], [.04, .44], [0, .45]], ink, { sides: 8, paint: (_p, step, c) => { if (step === 0 || step === 4) c.multiplyScalar(1.25); else c.lerp(rust, .25); } }),
    turned([[.094, .195], [.094, .211]], dark, { sides: 8 })];
  for (const s of [-1, 1]) parts.push(wire(line([v(s * .1, .05), v(s * .142, .1), v(s * .148, .25), v(s * .13, .35), v(s * .05, .385)], 5), .016, ink));
  parts.push(bail === 'up' ? wire(line([v(-.145, .3), v(-.11, .44), v(0, .54), v(.11, .44), v(.145, .3)], 7), .0105, dark) : wire(line([v(-.145, .3), v(-.12, .25, .1), v(0, .2, .165), v(.12, .25, .1), v(.145, .3)], 7), .0105, dark));
  const glass = turned([[.056, .118], [.087, .178], [.082, .245], [.056, .305]], INK.bulb, { sides: 8, paint: (p, _s, c) => { const k = Math.abs(p.y - .19) / .11; c.set('#fff0c2').lerp(new THREE.Color('#ffb045'), clamp(k, 0, 1)); if (p.y > .29) c.multiplyScalar(.7); } });
  return { body: join(parts), glass };
}
const LANTERN = '#ffb45a';
/** The lantern on the end of its handle: `x y z` is where the handle hangs, `roll` how far it has swung. */
function hung(x: number, y: number, z: number, yaw: number, roll: number, ink?: Ink): { body: Part; glass: Part; at: readonly [number, number, number] } {
  const { body, glass } = hurricane('up', ink), place = (g: Part): Part => put(put(g, 0, -.54, 0), x, y, z, yaw, 1, 0, roll), p = v(0, -.33).applyEuler(new THREE.Euler(0, yaw, roll, 'YXZ'));
  return { body: place(body), glass: place(glass), at: [x + p.x, y + p.y, z + p.z] };
}
function lantern(variant: number): GroveModel {
  const parts: Part[] = [], power = 3;
  if (variant === 1) { const { body, glass } = hurricane('down', '#7a7f6a'); return { geometry: put(body, 0, 0, 0, .5), glow: put(glass, 0, 0, 0, .5), lamps: [{ at: [0, .24, 0], colour: LANTERN, power }] }; }
  let light: ReturnType<typeof hung>;
  if (variant === 0) {
    // A stake with a peg through its head.
    parts.push(sweep([v(-.02, -.3), v(-.03, .4, .02), v(-.09, 1.1), v(-.12, 1.93)].map((at, i) => ({ at, radius: [.058, .056, .05, .046][i] })), 6, INK.barkPale, () => 1, (p, _t, w, c) => { c.lerp(new THREE.Color(INK.barkDark), .35 + .4 * noise3(w * 2, p.y * 2)); contact(c, p.y, .5, .5); }), bar(v(-.2, 1.79, -.02), v(.14, 1.84, .06), .02, INK.timberPale, { sides: 5 }));
    light = hung(.11, 1.86, .055, .35, .05);
  } else if (variant === 2) {
    parts.push(aged(cane([v(-.5, -.35), v(-.47, .9, .02), v(-.36, 1.9), v(-.1, 2.62), v(.32, 2.93), v(.56, 2.86, .02)], .052, .024, 3, mix(INK.bambooDry, INK.bamboo, .35), [.69, .78, .94]), 61, { reach: .5, blotch: .06 }));
    parts.push(wire([v(.52, 2.9, .01), v(.53, 2.6, .02)], .016, INK.rope));
    light = hung(.53, 2.62, .02, .5, -.06);
  } else { parts.push(wire([v(0, 0), v(.006, -.12), v(0, -.24)], .014, INK.rope, 4), put(turned([[0, -.03], [.03, 0], [0, .03]], INK.rope, { sides: 5 }), 0, -.02, 0)); light = hung(0, -.22, 0, .2, .04); }
  parts.push(light.body);
  return { geometry: join(parts), glow: light.glass, lamps: [{ at: light.at, colour: LANTERN, power }] };
}

// -------------------------------------------------------------------------------------------------------------- underfoot
/** Round poles side by side across the lane, their bark worn off where they are trodden, and lashed together. */
function corduroy(): GroveModel {
  const parts: Part[] = [], dice = new Dice(4013), radii = [.122, .131, .116, .128], sunk = .03, pale = new THREE.Color('#f0deb6'), wood = new THREE.Color('#cfab74'), bark = new THREE.Color(INK.bark), dark = new THREE.Color(INK.barkDark); let z = .5;
  const middle: number[] = [];
  radii.forEach((r, i) => {
    z -= r; const mid = z; middle.push(mid); z -= r * .99;
    const long = 10.7 - dice.range(0, .3), off = dice.range(-.1, .1), n = 6, position: number[] = [], normal: number[] = [], colour: number[] = [], index: number[] = [], c = new THREE.Color(), arcs = 7;
    for (let a = 0; a <= n; a++) for (let j = 0; j <= arcs; j++) {
      const x = (a / n - .5) * long + off, w = lerp(-.12, Math.PI + .12, j / arcs), q = r * (1 + .05 * noise3(x * .9, i * 7, 2) + (a === 0 || a === n ? -.06 : 0)), up = .008 * noise3(x * .5, i * 3), side = .012 * noise3(x * .6, i * 5 + 40);
      position.push(x, q * .93 - sunk + up + Math.sin(w) * q * .93, mid + side + Math.cos(w) * q); normal.push(0, Math.sin(w), Math.cos(w));
      const top = Math.sin(w), bare = smooth((top - .3 + .2 * noise3(x * 1.4 + i * 9, j)) / .5);
      c.copy(dark).lerp(bark, smooth((top + .3) / .7)).lerp(wood, bare * .95).lerp(pale, bare * smooth(1.25 - Math.abs(x) / 4.9) * .8).multiplyScalar(1 + .1 * noise3(x * 2.3, i * 4, j)); colour.push(c.r, c.g, c.b);
      if (a < n && j < arcs) { const p = a * (arcs + 1) + j; index.push(p, p + arcs + 2, p + 1, p, p + arcs + 1, p + arcs + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setIndex(index);
    parts.push(g.toNonIndexed()); g.dispose();
    // (the sawn ends)
    for (const s of [-1, 1]) parts.push(put(spot(r * .93, 7, i % 2 ? '#d9b679' : '#c79f63'), off + s * long / 2, r * .93 - sunk, mid, 0, 1, 0, -s * Math.PI / 2));
  });
  // Rope over and under, at four places; it is drawn down between them.
  for (const x of [-4.45, -1.6, 1.75, 4.5]) {
    const over = [v(x, .01, middle[0] + radii[0] * 1.14)];
    radii.forEach((r, i) => { const m = middle[i], k = x + .035 * noise3(i, x), top = r * 1.86 - sunk + .022 + .008 * noise3(x * .5, i * 3); over.push(v(k + .014, top, m + r * .5), v(k, top, m - r * .5), v(k - .012, r * 1.2 - sunk, m - r)); }); over[over.length - 1].set(x, .01, over[over.length - 1].z - .03);
    parts.push(wire(over, .034, '#8d6f42'));
  }
  return { geometry: join(parts) };
}
function duck(variant: number): GroveModel {
  const dice = new Dice(233 + variant), parts: Part[] = [], n = 9;
  for (const z of [-.4, .4]) parts.push(put(box(1.98, .075, .1, INK.timberDark), 0, .035, z, dice.range(-.01, .01)));
  for (let i = 0; i < n; i++) {
    if (variant && i === 6) continue; const broken = variant && i === 3, wide = broken ? .62 : 1.2 * dice.range(.96, 1.02);
    const slat = put(box(.165, .042, wide, mix(INK.timber, INK.timberPale, dice.range(.2, .9), dice.range(.85, 1.05))), 0, 0, broken ? .28 : dice.range(-.02, .02));
    parts.push(put(slat, (i - (n - 1) / 2) * .222, .094 + dice.range(-.004, .008), 0, dice.range(-.035, .035) + (broken ? .16 : 0), 1, broken ? .06 : 0, dice.range(-.03, .03)));
    if (!broken) for (const z of [-.4, .4]) parts.push(put(spot(.019, 4, INK.ironDark), (i - (n - 1) / 2) * .222, .121, z));
  }
  if (variant) parts.push(put(box(.165, .04, .5, INK.timber), .72, .02, .72, 1.1));
  return { geometry: aged(join(parts), variant + 71, { reach: .1, by: .35, blotch: .16 }) };
}
/** Three pierced panels hooked into one another: round holes in rows, a channel pressed between them. */
function planking(variant: number): GroveModel {
  const parts: Part[] = [], dice = new Dice(911 + variant), W = 3.05, D = .384, holes = 12;
  for (let k = 0; k < 3; k++) {
    const own: Part[] = [], section: [number, number][] = [[-.19, 0], [-.19, .045], [-.088, .045], [-.066, .02], [-.044, .045], [.044, .045], [.066, .02], [.088, .045], [.19, .045], [.19, 0]], bent = variant === 1 && k === 2;
    const position: number[] = [], colour: number[] = [], c = new THREE.Color(), brown = new THREE.Color('#6a4830'), iron = mix(INK.iron, '#85745a', .6), cuts = bent ? 6 : 3, knee = (a: number): number => bent ? .3 * smooth(((a / cuts - .5) * W - .55) / 1) ** 1.4 : .014 * noise3(a * 1.7, k * 5 + variant);
    // (straight from one cut to the next, so that the holes lie on it)
    const bend = (x: number): number => { const a = clamp((x / W + .5) * cuts, 0, cuts - 1e-6), i = Math.floor(a); return lerp(knee(i), knee(i + 1), a - i); };
    for (let a = 0; a < cuts; a++) for (let j = 0; j < section.length - 1; j++) for (const [p, q] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = ((a + p) / cuts - .5) * W, [z, y] = section[j + q]; position.push(x, y + bend(x), z);
      c.copy(iron).lerp(brown, clamp(.55 + .8 * noise3(x * 1.7 + variant * 5, z * 6, k * 4), .1, 1)).multiplyScalar(y < .03 ? .5 : 1.05); colour.push(c.r, c.g, c.b);
    }
    const plate = new THREE.BufferGeometry(); plate.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); plate.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); plate.computeVertexNormals(); own.push(plate);
    for (const [r, z] of [-.139, 0, .139].entries()) for (let i = 0; i < holes; i++) { const x = ((i + .5 + (r === 1 ? .5 : 0)) / (holes + .5) - .5) * (W - .1); own.push(put(spot(.04, 6, '#15100c'), x, .049 + bend(x), z)); }
    parts.push(put(join(own), dice.range(-.05, .05) + (variant ? (k - 1) * .16 : 0), 0, (1 - k) * D, dice.range(-.008, .008) + (variant && k === 0 ? .05 : 0)));
  }
  return { geometry: join(parts) };
}

// ------------------------------------------------------------------------------------------------------------ wire and bars
const tin = (p: THREE.Vector3, dice: Dice, ink: Ink): Part => put(put(turned([[0, 0], [.055, 0], [.055, .13], [.045, .13], [0, .06]], ink, { sides: 6, paint: (_p, step, c) => { if (step > 2) c.multiplyScalar(.35); if (step === 2) c.multiplyScalar(1.3); } }), 0, -.13, 0), p.x, p.y, p.z, dice.range(0, 6), 1, 0, dice.range(-.35, .35));
function coil(variant: number): GroveModel {
  const parts: Part[] = [], dice = new Dice(1709 + variant), rusty = mix(STEEL, RUST, .4), stake = (x: number, z: number, high: number, lean: number): void => { parts.push(bar(v(x, -.3, z), v(x + lean, high, z), .042, mix(INK.barkPale, INK.timberPale, .4), { to: .034, sides: 6, steps: 2, paint: (p, _s, c) => contact(c, p.y - .3, .4, .5) })); };
  if (variant === 0) {
    const turns = 8.5, per = 11, n = Math.round(turns * per), points = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, w = u * turns * TAU + .4, r = .435 * (1 + .06 * noise3(u * 9, 3)); return v(lerp(-1.08, 1.06, u) + (.2 + .05 * noise3(u * 7, 9)) * Math.cos(w), .445 + Math.sin(w) * r, Math.cos(w) * r); });
    parts.push(wire(points, .0125, rusty, 3));
    for (let i = 4; i < n - 2; i += 4) parts.push(barb(points[i], dice, STEEL));
    stake(-1.34, .02, 1.12, -.05); stake(1.33, -.03, 1.2, .07);
    // One strand from head to head, with tins on it that knock together.
    const strand = line([v(-1.38, 1.04, .03), v(-.5, .97, .06), v(.4, .96, .05), v(1.39, 1.1, -.01)], 8); parts.push(wire(strand, .0125, rusty, 3));
    for (const [i, x] of [2, 3, 5].entries()) parts.push(tin(strand[x].clone().add(v(.04, -.035, .02)), dice, i % 2 ? '#a9a493' : INK.ironPale));
  } else {
    // Its last few turns, trodden flat, the end sprung loose.
    const turns = 5.5, per = 11, n = Math.round(turns * per), points = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, w = u * turns * TAU, low = lerp(1, .3, smooth(u * 1.2)), r = .4 * (1 + .1 * noise3(u * 9, 7)); return v(lerp(-.8, .75, u) + (.2 + .12 * u) * Math.cos(w) + (1 - low) * Math.sin(w) * .22, .03 + (.42 + Math.sin(w) * r) * low, Math.cos(w) * r * (1 + .25 * (1 - low))); }).map(p => p.setY(Math.max(.02, p.y)));
    parts.push(wire([...points, ...line([points[n].clone().add(v(.08, .06, .08)), v(1.05, .32, .3), v(1.28, .42, .12), v(1.36, .22, -.08)], 6)], .0125, rusty, 3));
    for (let i = 3; i < n; i += 3) parts.push(barb(points[i], dice, STEEL));
    stake(-1.02, 0, .98, -.2); stake(.62, -.36, .42, .2); parts.push(tin(v(.2, .1, .42), dice, '#a9a493'));
  }
  return { geometry: join(parts) };
}
/** Two crosses of poles and a beam through them, wound with wire. */
function trestle(): GroveModel {
  const parts: Part[] = [], dice = new Dice(1907), wood = mix(INK.barkPale, INK.timberPale, .35), rusty = mix(STEEL, RUST, .4), rough = (a: THREE.Vector3, b: THREE.Vector3, r: number): void => { parts.push(bar(a, b, r, mix(wood, INK.barkDark, dice.range(0, .35)), { to: r * .86, sides: 7, steps: 2, paint: (p, _s, c) => c.multiplyScalar(.92 + .2 * noise3(p.x * 20, p.y * 3, p.z * 20)) })); };
  rough(v(-1.52, .66, 0), v(1.5, .72, .02), .062);
  // (each cross is turned a little, so that it is one from every side)
  for (const [x, yaw] of [[-1.12, .62], [1.1, -.52]]) { const spun = (z: number, y: number, o = 0): THREE.Vector3 => v(x + Math.sin(yaw) * z + o, y, Math.cos(yaw) * z); rough(spun(-.52, -.04), spun(.5, 1.22), .055); rough(spun(.53, -.04, .06), spun(-.5, 1.18, .06), .052); parts.push(put(turned([[.09, -.05], [.1, 0], [.09, .05]], INK.rope, { sides: 7 }), x, .67, .01, 0, 1, 0, Math.PI / 2)); }
  const turns = 6.5, per = 9, n = Math.round(turns * per), points = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, w = u * turns * TAU, x = lerp(-1.22, 1.22, u) + .17 * Math.cos(w), near = Math.min(Math.abs(x + 1.12), Math.abs(x - 1.1)), r = lerp(.45, .33, clamp(near / .7, 0, 1)) * (1 + .1 * noise3(u * 11, 2)); return v(x, .67 + Math.sin(w) * r, Math.cos(w) * r); });
  parts.push(wire(points, .0125, rusty, 3)); for (let i = 2; i < n; i += 3) parts.push(barb(points[i], dice, STEEL));
  return { geometry: aged(join(parts), 81, { reach: .3, by: .45, blotch: .08 }) };
}
/** Half raised: whoever kept it went away in the middle of something. */
function barrier(): GroveModel {
  const parts: Part[] = [], up = 33 * RAD, hub = v(0, 1.08, 0), dir = v(Math.cos(up), Math.sin(up)), at = (s: number): THREE.Vector3 => hub.clone().addScaledVector(dir, s), black = new THREE.Color('#25272a'), white = new THREE.Color('#e9e6da');
  parts.push(bar(at(-.85), at(4.15), .074, white, { to: .052, sides: 7, steps: 10, paint: (p, step, c) => { if (step % 2 === 0) c.copy(black); c.multiplyScalar(.95 + .1 * noise3(p.x * 20, p.y * 3, p.z * 20)); } }));
  const wood = mix(INK.timber, INK.timberDark, .25);
  for (const z of [-.15, .15]) parts.push(put(block(.17, 1.75, .1, wood, .018), 0, .55, z, 0, 1, 0, z * .1));
  parts.push(put(box(.2, .08, .44, mix(wood, INK.timberPale, .3)), 0, 1.44, 0), bar(v(0, 1.08, -.26), v(0, 1.08, .26), .034, INK.ironDark, { sides: 5 }), bar(v(-.75, -.2, -.15), v(-.02, .72, -.15), .05, wood, { sides: 5 }));
  // The weight: a tin poured full of concrete.
  const weight = at(-.82); parts.push(put(turned([[0, -.2], [.2, -.2], [.2, .2], [0, .2]], INK.concrete, { sides: 9, paint: (p, step, c) => { if (step === 1) c.set(INK.iron).lerp(new THREE.Color(RUST), .5 + .4 * noise3(p.x * 9, p.y * 7, p.z * 9)); } }), weight.x, weight.y - .02, 0, 0, 1, 0, up - Math.PI / 2));
  parts.push(wire(line([at(4.05), at(3.95).add(v(.02, -.5, .03)), at(3.95).add(v(-.03, -1.05, .0))], 5), .018, INK.rope));
  return { geometry: aged(join(parts), 91, { reach: .4, by: .5, blotch: .05 }) };
}

// ---------------------------------------------------------------------------------------------------------------- the camp
/** One sheet over a cord between two sticks: pegged down behind, a short brow in front. */
function poncho(): GroveModel {
  const parts: Part[] = [], half = 1.12, ridge = (u: number): number => 1.2 - .13 * Math.sin(u * Math.PI), sheet = new THREE.Color(INK.olivePale), deep = new THREE.Color(INK.olive);
  const at = (u: number, w: number): THREE.Vector3 => { // w: 0 at the brow, .24 over the cord, 1 at the pegs
    const x = (u - .5) * 2 * half, back = clamp((w - .24) / .76, 0, 1), brow = clamp((.24 - w) / .24, 0, 1), scallop = Math.sin(u * Math.PI * 3) ** 2;
    return v(x * (1 - .06 * Math.sin(back * Math.PI) + .03 * back), ridge(u) - back * (ridge(u) - .06) - .1 * Math.sin(back * Math.PI) * Math.sin(u * Math.PI) * 1.1 - brow * (.17 + .06 * scallop) + .014 * noise3(u * 9, w * 7) + .05 * scallop * smooth(back * 1.4 - .4) * (back < .999 ? 1 : .8), .16 + brow * .42 - back * 1.36 + .02 * noise3(u * 5, w * 9, 3));
  };
  const leaf = sway(cloth(12, 11, at, (u, w, c) => { c.copy(sheet).lerp(deep, clamp(.4 + .8 * noise3(u * 5, w * 6, 2), 0, 1)); if (w < .02 || w > .98 || u < .02 || u > .98) c.multiplyScalar(1.15); if (Math.abs(w - .24) < .05) c.multiplyScalar(1.18); if (Math.abs(u - .5) < .03) c.multiplyScalar(.8); }), p => .035 * smooth((p.y - .1) / .6) * smooth(1.3 - Math.abs(p.x)));
  for (const s of [-1, 1]) {
    const x = s * (half + .05); parts.push(sweep([v(x + s * .06, -.25, .18), v(x + s * .02, .6, .17), v(x, 1.36, .16)].map((q, i) => ({ at: q, radius: [.038, .034, .028][i] })), 6, INK.bambooDry, () => 1, (p, _t, _w, c) => contact(c, p.y, .4, .5)));
    parts.push(wire([v(x, 1.24, .16), v(x + s * .34, .62, .34), v(x + s * .66, .02, .52)], .012, INK.rope), bar(v(x + s * .6, .13, .48), v(x + s * .7, -.1, .54), .024, INK.timberPale, { sides: 3 }));
  }
  for (const u of [.02, .34, .66, .98]) { const p = at(u, 1); parts.push(bar(v(p.x, .14, p.z - .09), v(p.x, -.1, p.z + .03), .024, INK.timberPale, { sides: 3 })); }
  // On the ground under it a mat, half rolled up.
  parts.push(put(box(1.5, .025, .62, '#a08c5e'), .08, .013, -.38, .05), put(turned([[0, -.31], [.1, -.31], [.1, .31], [0, .31]], '#b9a470', { sides: 7, paint: (_p, step, c) => { if (step !== 1) c.multiplyScalar(.6); } }), .8, .1, -.38, .05, 1, Math.PI / 2, 0));
  return { geometry: join(parts), leaf };
}
function hat(): GroveModel {
  const parts: Part[] = [], pale = new THREE.Color('#d9c99a'), dark = new THREE.Color(INK.strawDark), brown = new THREE.Color(INK.timberDark), n = 12;
  // The basket, mouth down: canes round it, over and under.
  parts.push(turned([[.35, 0], [.35, .05], [.325, .06], [.315, .16], [.29, .26], [.255, .36]], INK.bambooDry, { sides: 12, paint: (p, step, c) => { const w = Math.round(Math.atan2(p.z, p.x) / TAU * 12); if (step > 1) c.lerp(brown, (w + Math.round(p.y * 10)) % 2 ? .85 : .05); else c.multiplyScalar(1.15); } }));
  // The hat has slid to one side. Rings of leaf sewn on hoops; a rim of split cane.
  const cone = turned([[0, .06], [.335, -.004], [.345, .018], [.225, .115], [.115, .21], [0, .305]], pale, { sides: n, crease: .8, paint: (p, step, c) => { if (step === 0) c.copy(dark); else if (step < 2) c.lerp(dark, .5); else { const w = Math.round(Math.atan2(p.z, p.x) / TAU * n); c.multiplyScalar(w % 2 ? 1.07 : .88).lerp(dark, step === 3 && p.y < .12 || step === 4 && p.y < .22 ? .35 : 0); } } });
  parts.push(put(cone, .13, .3, .07, .3, 1, .2, -.36));
  parts.push(wire(line([v(-.17, .44, .12), v(-.33, .3, .22), v(-.35, .07, .3), v(-.44, .012, .4)], 5), .013, INK.canvasDark));
  return { geometry: aged(join(parts), 101, { reach: .2, by: .4, blotch: .06 }) };
}
function plunger(): GroveModel {
  const parts: Part[] = [], wood = mix(INK.timber, INK.timberPale, .3), iron = INK.ironDark;
  parts.push(put(block(.52, .5, .4, wood, .022), 0, .26, 0), put(box(.58, .06, .46, mix(wood, INK.timberDark, .4)), 0, .03, 0), put(block(.57, .055, .45, mix(wood, INK.timberPale, .5), .016), 0, .53, 0));
  for (const y of [.17, .4]) parts.push(put(box(.545, .045, .425, iron), 0, y, 0));
  // Rack and handle, drawn right up.
  parts.push(put(box(.06, .52, .04, STEEL), 0, .8, 0), put(turned([[.075, 0], [.06, .035], [0, .035]], INK.brass, { sides: 7 }), 0, .558, 0), bar(v(-.25, 1.06), v(.25, 1.09), .045, INK.timberPale, { sides: 7 }), put(box(.09, .1, .1, iron), 0, 1.07, 0));
  for (let i = 0; i < 5; i++) parts.push(put(box(.024, .034, .036, iron), .036, .64 + i * .074, 0));
  // Two posts of brass and what is wired to them.
  for (const s of [-1, 1]) { parts.push(put(turned([[.03, 0], [.045, .05], [.045, .08], [0, .085]], INK.brass, { sides: 6 }), s * .17, .555, .12)); parts.push(wire(line([v(s * .17, .6, .12), v(s * .19, .56, .24), v(s * .13, .25, .27), v(s * .1 + .06, .02, .36), v(s * .05 + .3, .015, .52), v(s * .04 + .62, .012, .46)], 8), .015, s > 0 ? '#c9b98a' : '#6a655c')); }
  parts.push(wire(line([v(-.27, .44, -.1), v(-.36, .36, -.04), v(-.36, .34, .06), v(-.27, .44, .1)], 5), .02, INK.rope));
  return { geometry: aged(join(parts), 111, { reach: .25, by: .4, blotch: .08 }) };
}
function reel(): GroveModel {
  const parts: Part[] = [], R = .36, cable = new THREE.Color('#57524a');
  const flange = (x: number, seed: number): Part => put(turned([[0, -.024], [R, -.024], [R, .024], [0, .024]], INK.timberPale, { sides: 14, paint: (p, step, c) => { c.multiplyScalar(.86 + .2 * noise3(Math.floor((p.x + .4) / .17) * 3 + seed, 2)); if (step === 1) c.multiplyScalar(1.14); } }), x, R, 0, 0, 1, 0, Math.PI / 2);
  parts.push(flange(-.24, 1), flange(.24, 5));
  parts.push(put(turned(Array.from({ length: 6 }, (_, i): [number, number] => [.25 + (i % 2 ? .016 : 0), -.215 + i * .086]), cable, { sides: 11, crease: .99, paint: (_p, step, c) => { if (step % 2) c.multiplyScalar(1.45); } }), 0, R, 0, 0, 1, 0, Math.PI / 2));
  for (const x of [-.268, .268]) { parts.push(put(turned([[.075, -.012], [.075, .012], [0, .014]], INK.ironDark, { sides: 7 }), x, R, 0, 0, 1, 0, x > 0 ? -Math.PI / 2 : Math.PI / 2)); parts.push(put(box(.018, .6, .07, INK.timberDark), x, R, 0, 0, 1, .7)); }
  parts.push(wire(line([v(.08, R + .26, .04), v(.1, R + .1, .29), v(.12, .14, .33), v(.2, .02, .5), v(.46, .018, .62), v(.68, .018, .44), v(.56, .018, .3)], 11), .02, cable.clone().multiplyScalar(1.3)));
  parts.push(put(box(.12, .07, .1, INK.timberDark), -.02, .03, .2, .3));
  return { geometry: aged(join(parts), 121, { reach: .25, by: .45, blotch: .1 }) };
}

// ------------------------------------------------------------------------------------------------- what a player steers by
/** A water jar: brown glaze that has run, ringed at the shoulder, a lid of boards. 1 = 1.2 m to its lip. */
function jarOf(size: number, seed: number, sides: number, ladle: boolean): Part {
  const parts: Part[] = [], brown = new THREE.Color('#8a5630'), dark = new THREE.Color('#4a2c1a'), honey = new THREE.Color('#b9803f');
  const fine = sides > 14, profile: [number, number][] = fine ? [[.25, -.04], [.3, .04], [.42, .24], [.515, .47], [.55, .68], [.525, .84], [.43, .98], [.33, 1.06], [.305, 1.11], [.35, 1.15], [.35, 1.19], [.3, 1.2]] : [[.25, -.04], [.4, .2], [.53, .52], [.54, .74], [.44, .97], [.31, 1.08], [.35, 1.15], [.35, 1.19], [.3, 1.2]];
  parts.push(turned(profile, brown, { sides, crease: .55, paint: (p, _s, c) => {
    const w = Math.atan2(p.z, p.x), y = p.y, run = noise3(w * 2.6 + seed * 3, 1.5) * .16 + noise3(w * 6 + seed, 4) * .07;
    // (the glaze was poured over its shoulders and stopped where it liked)
    c.lerp(dark, smooth((y - .62 + run) / .1) * .72); if (Math.abs(y - .6 + run) < .09) c.lerp(honey, .55); if (y > 1.1) c.lerp(honey, .4); c.multiplyScalar(1 + .08 * noise3(w * 3, y * 5, seed));
  } }));
  if (fine) for (const [r, y] of [[.528, .82]]) parts.push(turned([[r, y - .018], [r + .018, y], [r - .006, y + .018]], dark, { sides, crease: .2 }));
  const wood = mix(INK.timberPale, INK.timber, .4); parts.push(put(turned([[.37, 0], [.39, .04], [.37, .06], [0, .06]], wood, { sides: fine ? 14 : 9, paint: (p, step, c) => { if (step === 2) c.multiplyScalar(.8 + .3 * noise3(Math.floor((p.x + 1) / .16) * 3, seed)); } }), 0, 1.2, 0, .3, 1, .02, -.03), put(box(.1, .045, .6, INK.timberDark), 0, 1.275, 0, .3, 1, .02, -.03));
  // Half a coconut on a stick, to drink from.
  if (ladle) parts.push(put(turned([[0, 0], [.07, .015], [.1, .07], [.088, .07], [0, .03]], INK.barkDark, { sides: 7, paint: (_p, step, c) => { if (step > 1) c.set(INK.timber); } }), .14, 1.262, .13), bar(v(.21, 1.32, .15), v(.52, 1.4, .3), .017, INK.bambooDry, { sides: 4 }));
  return put(join(parts), 0, 0, 0, seed, size);
}
function jar(variant: number): GroveModel {
  const g = variant === 0 ? jarOf(1.04, 1, 18, true) : put(join([put(jarOf(.74, 2, 11, false), -.24, 0, -.14, 0, 1, 0, .02), put(jarOf(.6, 3, 10, false), .3, 0, .02, 0, 1, .02, -.03), put(jarOf(.47, 4, 10, false), -.12, 0, .33, 0, 1, .05, .03)]), 0, 0, 0, 0, [.93, 1.12, .95]);
  return { geometry: aged(g, variant + 131, { reach: .4, by: .5, moss: .4, blotch: .06 }) };
}
/** For a yard where rice is dried: a drum of iron, and the bow it is drawn by standing up over it. */
function roller(): GroveModel {
  const parts: Part[] = [], rust = new THREE.Color(RUST), iron = mix(INK.iron, RUST, .5), R = .43, H = .41, across = (g: Part): Part => put(g, 0, R - .02, 0, 0, 1, 0, Math.PI / 2);
  parts.push(across(turned([[0, -H + .06], [R - .07, -H + .06], [R - .055, -H], [R - .012, -H], [R, -H + .02], [R, H - .02], [R - .012, H], [R - .055, H], [R - .07, H - .06], [0, H - .06]], iron, { sides: 18, crease: .9, paint: (p, step, c) => { const w = Math.atan2(p.z, p.x); c.lerp(rust, clamp(.35 + .8 * noise3(w * 2.1, p.y * 3), 0, .9)); if (step < 2 || step > 6) c.multiplyScalar(.55); if (step === 2 || step === 6 || step === 3 || step === 5) c.lerp(new THREE.Color('#a8917a'), .5); } })));
  for (const s of [-1, 1]) for (const w of [.35, .35 + TAU / 3, .35 + TAU * 2 / 3]) parts.push(across(put(put(box(.7 * R, .03, .055, iron), R * .43, s * (H - .035), 0), 0, 0, 0, w)));
  parts.push(bar(v(-.53, R - .02), v(.53, R - .02), .042, INK.ironDark, { sides: 7 }));
  // The bow: up from the axle on either hand, bent in, and a grip across, worn bright.
  const bow = line([v(-.5, R - .1, .01), v(-.5, .7, -.02), v(-.485, 1.1, -.1), v(-.4, 1.43, -.17), v(-.2, 1.56, -.2), v(.2, 1.56, -.2), v(.4, 1.43, -.17), v(.485, 1.1, -.1), v(.5, .7, -.02), v(.5, R - .1, .01)], 19);
  parts.push(wire(bow, .036, iron, 6, (p, _t, _w, c) => { c.lerp(rust, .5 + .4 * noise3(p.x * 4, p.y * 4)); }), bar(v(-.24, 1.565, -.2), v(.24, 1.565, -.2), .05, '#b8916a', { sides: 8 }), bar(v(-.47, 1.06, -.095), v(.47, 1.06, -.095), .024, iron, { sides: 5 }));
  return { geometry: aged(join(parts), 141, { reach: .5, by: .4, moss: .3, blotch: .1 }) };
}
function lamppost(): GroveModel {
  const parts: Part[] = [], wood = mix(INK.barkPale, INK.timberPale, .45), top = v(-.17, 1.93, .02), foot = v(.1, -.35, 0);
  const n = 6, heights = Array.from({ length: n + 1 }, (_, i) => i / n);
  parts.push(sweep(heights.map(t => ({ at: foot.clone().lerp(top, t).add(v(.025 * Math.sin(t * 5), 0, .02 * Math.sin(t * 4))), radius: lerp(.098, .078, t) * (1 + .06 * noise3(t * 8, 3)) })), 7, wood, () => 1, (p, _t, w, c) => { c.lerp(new THREE.Color(noise3(w * 2.4, p.y * .6) > 0 ? INK.barkDark : '#c9bb9a'), .5 * Math.abs(noise3(w * 2.4, p.y * .6)) + .05); contact(c, p.y, .5, .55); }));
  // A short arm nailed on it and stayed, the nail, and the lantern on that.
  parts.push(put(block(.52, .09, .075, INK.timber, .012), .06, 1.76, .085, 0, 1, 0, .1), bar(v(-.1, 1.42, .06), v(.17, 1.74, .085), .025, INK.timberDark, { sides: 4 }), bar(v(.26, 1.77, .1), v(.265, 1.79, .2), .013, INK.ironPale, { sides: 4 }));
  const light = hung(.262, 1.785, .17, .3, -.05, '#7f8a80'); parts.push(light.body);
  return { geometry: join(parts), glow: light.glass, lamps: [{ at: light.at, colour: LANTERN, power: 2.5 }] };
}

// ------------------------------------------------------------------------------------------------------------- the register
const kind = (label: string, variants: number, size: readonly [number, number, number], build: (variant: number) => GroveModel, castShadow?: boolean): GroveModelSpec => ({ label, variants, size, build: variant => build(wrapped(variant, variants)), ...castShadow === undefined ? {} : { castShadow } });
export const GROVE_GEAR: Record<string, GroveModelSpec> = {
  grovepole: kind('Utility pole', 3, [1.5, 8.5, .4], pole),
  grovewires: kind('Wires of one span', 1, [1.5, 1.6, WIRE_SPAN], wires),
  grovekm: kind('Kilometre stone', 7, [.62, 1.5, .36], kilometre),
  grovebags: kind('Sandbags', 4, [3, 1.13, .82], bags),
  grovedrum: kind('Oil drum', 4, [.71, 1.05, .71], drums),
  groveammo: kind('Ammunition crate', 4, [1.2, .36, .44], ammo),
  grovejerry: kind('Jerrycan', 2, [.43, .6, .24], jerry),
  grovetorch: kind('Torch', 2, [.3, 3.8, .24], torch),
  grovecampfire: kind('Cooking fire', 1, [1.5, 1.4, 1.4], campfire),
  grovelantern: kind('Hurricane lantern', 4, [.47, 2.25, .24], lantern),
  grovecorduroy: kind('Round poles across the lane', 1, [10.7, .28, 1.08], corduroy, false),
  groveduck: kind('Duckboard', 2, [2, .12, 1.2], duck, false),
  groveplanking: kind('Pierced planking', 2, [3.12, .065, 1.15], planking, false),
  grovewire: kind('Coil of wire', 2, [2.85, 1.5, .9], coil),
  grovetrestle: kind('Trestle with wire', 1, [3, 1.26, 1], trestle),
  grovebarrier: kind('Barrier pole', 1, [4.4, 3.6, .55], barrier),
  groveponcho: kind('Poncho shelter', 1, [3.6, 1.6, 1.9], poncho),
  grovehat: kind('Straw hat on a basket', 1, [.9, .58, .76], hat),
  groveplunger: kind('Blasting box', 1, [.95, 1.12, .75], plunger),
  grovereel: kind('Cable reel', 1, [.95, .72, .98], reel),
  grovejar: kind('Water jar', 2, [1.14, 1.4, 1.14], jar),
  groveroller: kind('Yard roller', 1, [1.07, 1.62, .86], roller),
  grovelamppost: kind('Lantern post', 1, [.7, 2.3, .4], lamppost),
};
