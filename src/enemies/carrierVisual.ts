import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { AssetCache } from '../assetLifetime';
import { sceneryLoads } from '../assetLoadQueue';
import { CRATE_SIZE } from '../crateDimensions';
import { CARRIER } from './carrier';
import { carrierElasticity, enemyElasticPulse } from './elasticity';
import { ease } from './motion';
import type { EnemyAnimationFrame, EnemyVisual } from './types';

const BREATH_HZ=.42;
interface EnemyVisualDiagnostics {
  kind: 'carrier';
  status: 'loading'|'ready'|'error'|'disposed';
  url: string;
  error?: string;
  clips: string[];
  activeClip: string|null;
  mappedNodes: Record<string,string>;
  skinnedMeshes: number;
  meshes: number;
  animationTime: number;
  gaitPhase: number;
  gaitHz?: number;
  state: string;
}

/**
 * THE LOOK OF THE CARGO BOT (carrier.ts has its rules): the dock robot that stands about in the beach park, put to work.
 *
 * - THE SHELLS are the park's own model, read from the same small file and painted in the colours the park's screens use.
 *   What moves in a way that model cannot was made for it here: hoses for arms, a neck like a concertina, treads and hubs
 *   that go round, an aerial, a face, and A KEY IN ITS BACK. The key is what the back looks like: from the side it says
 *   which way the bot is open, and how it feels by how fast it turns.
 * - ONE MESH, one material, one draw. Every piece hangs on a bone of its own, and every bone is set from here, straight in
 *   the group's own space: nothing inherits a stretch from its parent, so a squashed chest never shears an arm. Pieces
 *   have a number each (`rigidPart`), which is what the park's pen draws its lines between (shopifyToon.ts).
 * - THE POSE is some forty numbers (`REST`), written anew in every step from the state it is in. Going from one state to
 *   the next they are blended first and the arms are solved after that: while it holds its box, its palms lie on the box
 *   in every step, whatever the rest of it does.
 */
const FILE = 'skate/assets/GroundCargoBot-DSmrdwhB.glb';
/** Its lamp and its screen flash so often in a second while its box burns, and its alarm sounds with them. More than three is hard on the eyes. */
export const CARGO_ALARM_HZ = 3;

// ---- the model ----------------------------------------------------------------------------------------------------------

/** Who is who among the bones. `L` is its own left, which is +x. */
const NAMES = [
  'trackL', 'trackR', 'chest', 'neckLow', 'neckHigh', 'head', 'mast', 'whip', 'bulb', 'bulbLit', 'key', 'tailLit',
  'hoseL0', 'hoseL1', 'hoseL2', 'hoseL3', 'cuffL', 'handL', 'fingerL', 'thumbL',
  'hoseR0', 'hoseR1', 'hoseR2', 'hoseR3', 'cuffR', 'handR', 'fingerR', 'thumbR',
  'hubL0', 'hubL1', 'hubR0', 'hubR1',
  'alarm', 'happyL', 'happyR', 'wideL', 'wideR', 'pupilL', 'pupilR', 'squintL', 'squintR', 'angryL', 'angryR', 'sadL', 'sadR',
  'spiralL', 'spiralR', 'crossL', 'crossR', 'smile', 'oh', 'wave', 'frown', 'wail',
  'star0', 'star1', 'star2', 'drop0', 'drop1', 'drop2',
  'puff0', 'puff1', 'puff2', 'puff3', 'puff4', 'puff5', 'puff6', 'puff7', 'crate', 'lug0',
] as const;
type Bone = typeof NAMES[number];
const B = Object.fromEntries(NAMES.map((name, i) => [name, i])) as Record<Bone, number>;
/** So many lugs on the belt of each track: one bone apiece, from `lug0` on. */
const LUGS = 9, BONES = B.lug0 + 2 * LUGS;
/** The surfaces a line is drawn between. */
const P = { chest: 0, neck: 1, head: 2, screen: 3, mast: 4, bulb: 5, key: 6, plate: 7, shoulder: 8, hoseL: 9, hoseR: 10, cuffL: 11, cuffR: 12,
  handL: 13, handR: 14, pad: 15, trackL: 16, trackR: 17, lug: 18, hub: 19, star: 20, drop: 21, puff: 22, lamp: 23, crate: 24, board: 25 } as const;

/** Where the pieces sit in the model as it is shipped, in metres off the floor. */
const HIP = .32, NECK = .88, CHIN = .985, SHOULDER: readonly number[] = [.545, .715, .02], WRIST: readonly number[] = [.885, .321, .094];
const TRACK = { x: .2285, y: .17, half: .2, r: .1675 } as const;
/** A bigger head, bigger hands: seen from fifty metres off they are what it has to say. */
const HEAD = 1.12, CUFF = 1.12, CLAW = 1.3;
/** The screen is a piece of an upright drum this large, tipped back a little: its middle, from the chin. */
const SCREEN = { r: 1.14 * HEAD, y: (1.2276 - CHIN) * HEAD, z: .3469 * HEAD, tip: -.101 } as const;
/** The palm: this far in front of the wrist, and this far from the plane of the claw to the box. */
const PALM = { z: .215, x: .118 } as const;
const HOSE = .42, FOLDS = 5;
/** Its middle is so high off the floor. */
const MIDDLE = .85;

const PAINT = {
  cream: '#f4e9c2', coral: '#fb6b58', ink: '#3a4154', rubber: '#2b3142', screen: '#1d2438', brass: '#ffc542', sea: '#1893c6',
  pink: '#ffbee5', white: '#fff6e6', amber: '#ff9a2e', sky: '#9be0ff', lilac: '#d9b0ff', red: '#ff3b30', dust: '#f7efdc', wood: '#f08a35', board: '#cf5f22',
} as const;
const colour = (hex: string, shade = 1): THREE.Color => new THREE.Color(hex).multiplyScalar(shade);

/** Collects the pieces of the one mesh. */
class Shell {
  private readonly at: number[] = []; private readonly normal: number[] = []; private readonly rgb: number[] = []; private readonly glow: number[] = [];
  private readonly part: number[] = []; private readonly bone: number[] = []; private readonly weight: number[] = []; readonly index: number[] = [];
  get count(): number { return this.part.length; }
  vertex(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color, part: number, bone: number, glow = 0, other = 0, share = 0): number {
    this.at.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.rgb.push(c.r, c.g, c.b); this.glow.push(glow); this.part.push(part);
    this.bone.push(bone, other, 0, 0); this.weight.push(1 - share, share, 0, 0);
    return this.part.length - 1;
  }
  /** A ready-made shape, moved to its place on its bone. Turned inside out by a mirror, its faces are turned back. */
  add(shape: THREE.BufferGeometry, bone: number, part: number, c: THREE.Color, place = new THREE.Matrix4(), glow = 0): void {
    const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), v = new THREE.Vector3(), w = new THREE.Vector3();
    const turn = new THREE.Matrix3().getNormalMatrix(place), flip = place.determinant() < 0, once = new Map<string, number>(), made: number[] = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i); const key = [v.x, v.y, v.z, w.x, w.y, w.z].map(a => Math.round(a * 1e4)).join(); let at = once.get(key);
      if (at === undefined) once.set(key, at = this.vertex(v.applyMatrix4(place), w.applyMatrix3(turn).normalize(), c, part, bone, glow));
      made.push(at);
    }
    const index = shape.index, count = index ? index.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const [a, b, d] = [0, 1, 2].map(k => made[index ? index.getX(i + k) : i + k]);
      this.index.push(a, flip ? d : b, flip ? b : d);
    }
    shape.dispose();
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), set = (name: string, array: THREE.TypedArray, size: number): void => { g.setAttribute(name, new THREE.BufferAttribute(array, size)); };
    set('position', new Float32Array(this.at), 3); set('normal', new Float32Array(this.normal), 3); set('color', new Float32Array(this.rgb), 3);
    set('glow', new Float32Array(this.glow), 1); set('rigidPart', new Float32Array(this.part), 1);
    set('skinIndex', new Uint8Array(this.bone), 4); set('skinWeight', new Float32Array(this.weight), 4);
    g.setIndex(this.index);
    // (its bones carry the pieces about, and each piece lies round its own bone: what is drawn is never this box)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, .3), 3.4);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-2, -.5, -2), new THREE.Vector3(2, 3, 2));
    g.userData.shared = true;
    return g;
  }
}

const place = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** The shipped shells, sorted by where they are, each hung on its bone. Throws if it is not that model. */
function dressShells(shell: Shell, mesh: THREE.SkinnedMesh): void {
  const g = mesh.geometry, at = g.getAttribute('position'), normal = g.getAttribute('normal'), uv = g.getAttribute('uv'), mark = g.getAttribute('color_1');
  const joint = g.getAttribute('skinIndex'), weight = g.getAttribute('skinWeight'), index = g.index;
  if (!at || !normal || !uv || !joint || !weight || !index) throw new Error('Cargo bot: the model lacks its paint or its skin');
  // Pieces that touch are one shell.
  const parent = Array.from({ length: at.count }, (_, i) => i), seen = new Map<string, number>();
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < at.count; i++) {
    const key = `${at.getX(i).toFixed(4)},${at.getY(i).toFixed(4)},${at.getZ(i).toFixed(4)}`, other = seen.get(key);
    if (other === undefined) seen.set(key, i); else parent[find(i)] = find(other);
  }
  for (let i = 0; i < index.count; i += 3) { parent[find(index.getX(i))] = find(index.getX(i + 1)); parent[find(index.getX(i + 1))] = find(index.getX(i + 2)); }
  const boxes = new Map<number, THREE.Box3>(), p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { const root = find(i); let box = boxes.get(root); if (!box) boxes.set(root, box = new THREE.Box3()); box.expandByPoint(p.fromBufferAttribute(at, i)); }
  type Kind = 'head' | 'chest' | 'track' | 'claw' | 'cuff' | 'shoulder' | 'none';
  const PLACES: readonly (readonly [Kind, number, number, number])[] = [['head', 0, 1.244, -.009], ['chest', 0, .505, .009], ['track', .2285, .17, 0], ['claw', .816, .175, .118],
    ['cuff', .896, .447, .067], ['cuff', .885, .323, .085], ['shoulder', .497, .7, .03], ['none', .75, .56, .034], ['none', .14, 1.587, -.084], ['none', 0, .98, -.005]];
  const kinds = new Map<number, Kind>(), found = new Set<Kind>();
  for (const [root, box] of boxes) {
    box.getCenter(p); p.x = Math.abs(p.x);
    let kind: Kind = 'none', least = .06;
    for (const [name, x, y, z] of PLACES) { const d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d < least) { least = d; kind = name; } }
    kinds.set(root, kind); found.add(kind);
  }
  for (const kind of ['head', 'chest', 'track', 'claw', 'cuff', 'shoulder'] as const) if (!found.has(kind)) throw new Error(`Cargo bot: the model has no ${kind}`);
  const hand = HAND, wrist = new THREE.Vector3(...WRIST);
  // The forearm's: along it to the wrist, and out of the shield on its outer side.
  const along = new THREE.Vector3(.123, -.944, .308).normalize(), out = new THREE.Vector3(1, 0, 0);
  out.addScaledVector(along, -out.dot(along)).normalize();
  const cuff = new THREE.Matrix4().makeBasis(out, new THREE.Vector3().crossVectors(along, out), along).setPosition(wrist).invert().premultiply(new THREE.Matrix4().makeScale(CUFF, CUFF, CUFF));
  const bones = mesh.skeleton.bones.map(bone => bone.name);
  const made = new Map<number, number>(), turn = new THREE.Matrix3(), c = new THREE.Color(), cream = new THREE.Color(PAINT.cream), coral = new THREE.Color(PAINT.coral), ink = new THREE.Color(PAINT.ink);
  const put = (i: number): number => {
    const known = made.get(i); if (known !== undefined) return known;
    const kind = kinds.get(find(i))!, right = p.fromBufferAttribute(at, i).x < 0, side = right ? -1 : 1;
    n.fromBufferAttribute(normal, i);
    let most = 0, name = '';
    for (let k = 0; k < 4; k++) if (weight.getComponent(i, k) > most) { most = weight.getComponent(i, k); name = bones[joint.getComponent(i, k)]; }
    // Its paint is packed into two sixteen-bit numbers, red and green in the first: enough to tell which of its paints it is, and how dark.
    const packed = Math.round(uv.getX(i) * 65535), r = packed >> 8, green = packed & 255, screen = !!mark && mark.getW(i) > .75;
    if (screen) c.set(PAINT.screen);
    else if (r > green * 1.3) c.copy(coral).multiplyScalar(Math.min(1.15, (r / 0xd8) ** 1.5));
    else if (r < 0x60) c.copy(ink).multiplyScalar((green / 0x47) ** 1.4);
    else c.copy(cream).multiplyScalar(Math.min(1.06, (green / 0xae) ** 1.5));
    let bone = B.chest as number, part: number = P.chest;
    if (kind === 'head') { bone = B.head; part = screen ? P.screen : P.head; p.y -= CHIN; p.multiplyScalar(HEAD); }
    else if (kind === 'track') { bone = right ? B.trackR : B.trackL; part = right ? P.trackR : P.trackL; p.x -= side * TRACK.x; p.y -= TRACK.y; }
    else if (kind === 'claw' || kind === 'cuff') {
      // (the right one is the left one in a mirror, there and back)
      const to = kind === 'claw' ? hand : cuff;
      p.x *= side; n.x *= side; p.applyMatrix4(to); n.applyMatrix3(turn.getNormalMatrix(to)).normalize();
      if (kind === 'claw') {
        // (the thumb is the shorter one)
        const finger = /Finger1/.test(name), thumb = /Finger2/.test(name);
        if (finger || thumb) p.sub(KNUCKLE);
        bone = finger ? right ? B.fingerR : B.fingerL : thumb ? right ? B.thumbR : B.thumbL : right ? B.handR : B.handL; part = right ? P.handR : P.handL;
      } else { bone = right ? B.cuffR : B.cuffL; part = right ? P.cuffR : P.cuffL; }
      p.x *= side; n.x *= side;
    } else { if (kind === 'shoulder') part = P.shoulder; p.y -= HIP; }
    const v = shell.vertex(p, n, c, part, bone);
    made.set(i, v); return v;
  };
  for (let i = 0; i < index.count; i += 3) if (kinds.get(find(index.getX(i))) !== 'none') shell.index.push(put(index.getX(i)), put(index.getX(i + 1)), put(index.getX(i + 2)));
}
// The wrist and knuckle axes are authored constants. Bind exports and
// fallback poses must agree even before the model has finished loading.
const HAND = (() => {
  // The hand's own axes in the model: the fingers' way, and across the flat of the claw. Its copy lies with the fingers
  // along +z and the flat of the claw across x, the longer finger below.
  const wrist = new THREE.Vector3(...WRIST), fingers = new THREE.Vector3(-.446, -.866, .225).normalize(), across = new THREE.Vector3(-.037, .269, .962);
  across.addScaledVector(fingers, -across.dot(fingers)).normalize();
  return new THREE.Matrix4().makeBasis(across, new THREE.Vector3().crossVectors(fingers, across), fingers).setPosition(wrist).invert().premultiply(new THREE.Matrix4().makeScale(CLAW, CLAW, CLAW));
})();
const KNUCKLE = new THREE.Vector3(.857, .268, .116).applyMatrix4(HAND);

/** The same bot out of plain boxes, for when its file does not arrive: it goes on working, and looks it. */
function dressBoxes(shell: Shell): void {
  const cream = colour(PAINT.cream), coral = colour(PAINT.coral), ink = colour(PAINT.ink), box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
  shell.add(box(.92, .52, .78), B.chest, P.chest, cream, place(0, .32, 0)); shell.add(box(.9, .12, .76), B.chest, P.chest, coral, place(0, .02, 0));
  shell.add(box(.84, .5, .7), B.head, P.head, cream, place(0, .29, 0, 0, 0, 0, HEAD)); shell.add(box(.6, .32, .04), B.head, P.screen, colour(PAINT.screen), place(0, .29, .4));
  for (const [side, track, cuff, hand, finger, thumb, partT, partC, partH] of [[1, B.trackL, B.cuffL, B.handL, B.fingerL, B.thumbL, P.trackL, P.cuffL, P.handL],
    [-1, B.trackR, B.cuffR, B.handR, B.fingerR, B.thumbR, P.trackR, P.cuffR, P.handR]] as const) {
    shell.add(box(.38, .33, .72), track, partT, ink); shell.add(box(.02, .16, .5), track, partT, coral, place(side * .2, 0, 0));
    shell.add(box(.1, .22, .22), B.chest, P.shoulder, ink, place(side * .5, SHOULDER[1] - HIP, SHOULDER[2]));
    shell.add(box(.24, .26, .36), cuff, partC, cream, place(side * .02, 0, -.17)); shell.add(box(.16, .2, .14), hand, partH, ink, place(0, 0, .05));
    shell.add(box(.16, .1, .26), finger, partH, ink, place(0, -.16, .12)); shell.add(box(.16, .1, .26), thumb, partH, ink, place(0, .16, .12));
  }
}

type Point = readonly [number, number];
/** How far the drum of the screen has fallen away, so far to the side of the middle of a feature. */
const sag = (x: number): number => x * x / (2 * SCREEN.r);
/** A line of light on the screen, with round ends. */
function stroke(shell: Shell, bone: number, points: readonly Point[], width: number, c: THREE.Color, glow: number, lift = 0): void {
  const n = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), r = width / 2, dot = (x: number, y: number): number => shell.vertex(v.set(x, y, lift - sag(x)), n, c, P.screen, bone, glow);
  points.forEach(([x, y], i) => {
    const middle = dot(x, y), ring = Array.from({ length: 8 }, (_, k) => dot(x + r * Math.cos(k * Math.PI / 4), y + r * Math.sin(k * Math.PI / 4)));
    ring.forEach((a, k) => shell.index.push(middle, a, ring[(k + 1) % 8]));
    if (!i) return;
    const [px, py] = points[i - 1], l = Math.hypot(x - px, y - py) || 1, nx = -(y - py) / l * r, ny = (x - px) / l * r;
    const a = dot(px - nx, py - ny), b = dot(x - nx, y - ny), d = dot(x + nx, y + ny), e = dot(px + nx, py + ny);
    shell.index.push(a, b, d, a, d, e);
  });
}
/** A patch of light: any outline that its middle sees all of, counter-clockwise. */
function patch(shell: Shell, bone: number, outline: readonly Point[], c: THREE.Color, glow: number, lift = 0, part: number = P.screen): void {
  const n = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), mx = outline.reduce((s, q) => s + q[0], 0) / outline.length, my = outline.reduce((s, q) => s + q[1], 0) / outline.length;
  const middle = shell.vertex(v.set(mx, my, lift - sag(mx)), n, c, part, bone, glow), ring = outline.map(([x, y]) => shell.vertex(v.set(x, y, lift - sag(x)), n, c, part, bone, glow));
  ring.forEach((a, k) => shell.index.push(middle, a, ring[(k + 1) % ring.length]));
}
const oval = (rx: number, ry: number, n = 18, from = 0, to = Math.PI * 2, x = 0, y = 0): Point[] =>
  Array.from({ length: n }, (_, i) => { const a = from + (to - from) * i / (to - from > 6.28 ? n : n - 1); return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; });

/** Everything it can look like: each feature round its own middle, on a bone that puts it on the screen or takes it off. */
function drawFace(shell: Shell): void {
  const pink = colour(PAINT.pink), white = colour(PAINT.white), dark = colour('#141a2a'), amber = colour(PAINT.amber), sky = colour(PAINT.sky), lilac = colour(PAINT.lilac), red = colour(PAINT.red);
  // The screen itself, lit up: laid over the dark one while its box burns.
  const across = [-.326, -.27, -.18, -.09, 0, .09, .18, .27, .326], n = new THREE.Vector3(0, 0, 1), flare = colour('#e0242c');
  const column = across.map(x => [-1, 1].map(k => shell.vertex(new THREE.Vector3(x, k * (Math.abs(x) > .3 ? .11 : .172), -sag(x)), n, flare, P.screen, B.alarm, -1.3)));
  column.forEach(([a, b], i) => { if (i) { const [c, d] = column[i - 1]; shell.index.push(c, a, b, c, b, d); } });
  for (const [s, happy, wide, pupil, squint, angry, sad, spiral, cross] of [[1, B.happyL, B.wideL, B.pupilL, B.squintL, B.angryL, B.sadL, B.spiralL, B.crossL],
    [-1, B.happyR, B.wideR, B.pupilR, B.squintR, B.angryR, B.sadR, B.spiralR, B.crossR]] as const) {
    stroke(shell, happy, oval(.082, .105, 9, Math.PI * .97, Math.PI * .03, 0, -.05), .054, pink, -1.5);
    patch(shell, wide, oval(.09, .122), white, -.95, .001); patch(shell, pupil, oval(.028, .035, 12), dark, -1, .004);
    stroke(shell, squint, [[s * .07, .078], [s * -.058, 0], [s * .07, -.078]], .05, pink, -1.5);
    // A half moon with a slanted lid: down to the nose it is angry, down to the ear it is sad.
    const moon = (lid: number): Point[] => { const m = [...oval(.09, .1, 12, Math.PI * 1.04, Math.PI * 1.96, 0, .02), [s * .09, .02 + lid * .055], [s * -.09, .02 - lid * .055]] as Point[]; return s > 0 ? m : [...m.slice(0, 12), m[13], m[12]]; };
    patch(shell, angry, moon(1), amber, -1.25); patch(shell, sad, moon(-1), sky, -1.05);
    stroke(shell, spiral, Array.from({ length: 19 }, (_, i): Point => { const a = i / 18 * Math.PI * 4.2, r = .012 + .082 * i / 18; return [r * Math.cos(a) * s, r * Math.sin(a)]; }), .026, lilac, -1.35);
    stroke(shell, cross, [[-.066, -.074], [.066, .074]], .048, white, -1); stroke(shell, cross, [[-.066, .074], [.066, -.074]], .048, white, -1);
  }
  stroke(shell, B.smile, oval(.066, .036, 7, Math.PI * 1.06, Math.PI * 1.94, 0, .016), .032, pink, -1.5);
  patch(shell, B.oh, oval(.036, .046, 14), white, -.95, .001);
  stroke(shell, B.wave, Array.from({ length: 9 }, (_, i): Point => [-.076 + .019 * i, .018 * Math.sin(i * Math.PI / 2)]), .028, lilac, -1.35);
  stroke(shell, B.frown, oval(.06, .034, 7, Math.PI * .94, Math.PI * .06, 0, -.02), .03, amber, -1.25);
  patch(shell, B.wail, [...oval(.082, .03, 7, Math.PI, 0, 0, .008).reverse(), ...oval(.082, .056, 9, Math.PI, Math.PI * 2, 0, .008)], white, -.95, .001);
  patch(shell, B.wail, oval(.05, .024, 10, 0, Math.PI * 2, 0, -.022), red, -.9, .003);
}

/** A tube with folds in it, one metre of `length` to a metre: its rings follow the bones beside them. */
function concertina(shell: Shell, bones: readonly number[], part: number, length: number, folds: number, thick: number, thin: number, wide: number, sides: number, c: THREE.Color, valley: THREE.Color): void {
  const rings = folds * 2 + 1, last = bones.length - 1, n = new THREE.Vector3(), p = new THREE.Vector3(), from = shell.count;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1), r = i % 2 ? thick : thin, at = last ? THREE.MathUtils.clamp(t * bones.length - .5, 0, last) : 0, k = Math.min(last - 1, Math.floor(at)), share = at - k;
    for (let j = 0; j < sides; j++) {
      const a = (j + .5) / sides * Math.PI * 2; n.set(Math.cos(a), Math.sin(a), 0);
      shell.vertex(p.set(n.x * r * wide, n.y * r, t * length), n, i % 2 ? c : valley, part, bones[k], 0, bones[k + 1], share);
    }
  }
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) {
    const a = from + i * sides + j, b = from + i * sides + (j + 1) % sides;
    shell.index.push(a, b, b + sides, a, b + sides, a + sides);
  }
}

function dressExtras(shell: Shell, chassisOnly = false): void {
  const cream = colour(PAINT.cream), coral = colour(PAINT.coral), ink = colour(PAINT.ink), rubber = colour(PAINT.rubber), brass = colour(PAINT.brass), dark = colour(PAINT.rubber, .8);
  const disc = (r: number, d: number, sides: number, top = r): THREE.BufferGeometry => new THREE.CylinderGeometry(top, r, d, sides), X = Math.PI / 2;
  concertina(shell, [B.neckLow, B.neckHigh], P.neck, 1, 3, .175, .135, 1.3, 10, ink, dark);
  // THE KEY, on a round plate between two tail lights.
  shell.add(disc(.2, .05, 16, .18), B.chest, P.plate, coral, place(0, .27, -.42, -X)); shell.add(disc(.1, .07, 12), B.chest, P.lamp, ink, place(0, .27, -.44, -X));
  shell.add(disc(.036, .24, 8), B.key, P.key, colour(PAINT.brass, .8), place(0, 0, -.1, X));
  for (const s of [-1, 1]) shell.add(new THREE.TorusGeometry(.1, .036, 6, 14), B.key, P.key, brass, place(s * .125, 0, -.25, 0, 0, 0, 1, 1.12, .85));
  shell.add(new THREE.BoxGeometry(.1, .09, .055), B.key, P.key, brass, place(0, 0, -.25));
  for (const s of [-1, 1]) {
    shell.add(disc(.05, .03, 10), B.chest, P.lamp, colour('#a02a2e'), place(s * .33, .12, -.415, -X));
    if (!chassisOnly) shell.add(disc(.056, .02, 10), B.tailLit, P.lamp, colour(PAINT.red), place(s * .33, .12, -.435, -X), 1.6);
  }
  // THE AERIAL, off to one side.
  shell.add(disc(.07, .05, 10, .05), B.head, P.mast, ink, place(.15, .555 * HEAD, -.07));
  shell.add(disc(.02, .13, 6, .016), B.mast, P.mast, ink, place(0, .065, 0)); shell.add(disc(.016, .13, 6, .013), B.whip, P.mast, ink, place(0, .065, 0));
  shell.add(new THREE.SphereGeometry(.06, 12, 8), B.bulb, P.bulb, brass, undefined, .25);
  if (!chassisOnly) shell.add(new THREE.SphereGeometry(.082, 12, 8), B.bulbLit, P.bulb, colour(PAINT.red), undefined, 1.8);
  for (const side of [1, -1]) {
    const left = side > 0, hub = left ? [B.hubL0, B.hubL1] : [B.hubR0, B.hubR1], hose = left ? B.hoseL0 : B.hoseR0;
    concertina(shell, [0, 1, 2, 3].map(k => hose + k), left ? P.hoseL : P.hoseR, HOSE, FOLDS, .072, .05, 1, 8, ink, dark);
    // The palm: a rubber pad that meets the box.
    shell.add(disc(.082, .06, 14, .092), left ? B.handL : B.handR, P.pad, coral, place(-side * (PALM.x - .03), 0, PALM.z, 0, 0, side * X));
    // A wheel with three holes at either end of a track, to see it go round by.
    for (const bone of hub) {
      shell.add(disc(.118, .05, 14), bone, P.hub, cream, place(0, 0, 0, 0, 0, X));
      for (let k = 0; k < 3; k++) shell.add(disc(.036, .02, 8), bone, P.hub, rubber, place(side * .022, .067 * Math.cos(k * 2.0944), .067 * Math.sin(k * 2.0944), 0, 0, X));
      shell.add(disc(.03, .03, 8), bone, P.hub, coral, place(side * .025, 0, 0, 0, 0, X));
    }
    for (let k = 0; k < LUGS; k++) shell.add(new THREE.BoxGeometry(.3, .05, .085), B.lug0 + (left ? 0 : LUGS) + k, P.lug, rubber);
  }
  if (chassisOnly) return;
  const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .052 : .115, a = Math.PI / 2 + i * Math.PI / 5; return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a)); }));
  for (const k of [0, 1, 2]) {
    shell.add(new THREE.ExtrudeGeometry(star, { depth: .05, bevelEnabled: false }), B.star0 + k, P.star, brass, place(0, 0, -.025), .45);
    shell.add(new THREE.ConeGeometry(.034, .1, 7), B.drop0 + k, P.drop, colour(PAINT.sky), place(0, .06, 0), .3); shell.add(new THREE.SphereGeometry(.038, 7, 5), B.drop0 + k, P.drop, colour(PAINT.sky), undefined, .3);
  }
  // (a puff is three balls that share one outline: a low cloud, longer than it is high from wherever it is seen)
  for (let k = B.puff0; k <= B.puff7; k++) for (const [px, py, pz, r] of [[0, .16, 0, .72], [.56, -.2, .74, .5], [-.52, -.12, -.78, .56]])
    shell.add(new THREE.IcosahedronGeometry(r, 1), k, P.puff, colour(PAINT.dust), place(k % 2 ? px : -px, py, pz));
  // A box of its own, for where no level puts a real one into its arms: on the roster page.
  const S = CRATE_SIZE, edge = .13, wood = colour(PAINT.wood), board = colour(PAINT.board), stick = (w: number, h: number, d: number, at: THREE.Matrix4, c = wood, part: number = P.crate): void => shell.add(new THREE.BoxGeometry(w, h, d), B.crate, part, c, at);
  stick(S - .16, S - .16, S - .16, place(0, 0, 0), board, P.board);
  for (const u of [-1, 1]) for (const w of [-1, 1]) { const m = (S - edge) / 2; stick(S, edge, edge, place(0, u * m, w * m)); stick(edge, S - 2 * edge, edge, place(u * m, 0, w * m)); stick(edge, edge, S - 2 * edge, place(u * m, w * m, 0)); }
  for (const u of [-1, 1]) { stick(.05, 1.2, edge, place(u * (S / 2 - .045), 0, 0, u * Math.PI / 4)); stick(edge, 1.2, .05, place(0, 0, u * (S / 2 - .045), 0, 0, u * Math.PI / 4)); }
  drawFace(shell);
}

interface Model { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }
/** `glow` is how much of its own colour a piece gives off besides what the sun makes of it. Below nothing it gives off that
 * much and the sun makes nothing of it: a picture on a screen looks the same from either side of it. Each `rigidPart` is a
 * surface of its own to the park's pen. */
function paint(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ name: 'Cargo bot', vertexColors: true, roughness: .72, metalness: 0 });
  material.userData.shared = true;
  material.onBeforeCompile = shader => {
    shader.vertexShader = `attribute float rigidPart;\nattribute float glow;\nvarying float vGlow;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    shader.fragmentShader = `varying float vGlow;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * abs(vGlow);\nif (vGlow < 0.) diffuseColor.rgb = vec3(0.);');
  };
  material.customProgramCacheKey = () => 'cargo-bot-v2';
  return material;
}
/** One geometry and one material for all of them. The empty address is the bot made of boxes. */
const models = new AssetCache<string, Model>(async (url, _dependency, wanted) => {
  const shell = new Shell();
  if (url) {
    const gltf = await sceneryLoads.run(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), wanted);
    let source: THREE.SkinnedMesh | undefined;
    gltf.scene.traverse(node => { if ((node as THREE.SkinnedMesh).isSkinnedMesh) source ??= node as THREE.SkinnedMesh; });
    try {
      if (!source) throw new Error('Cargo bot: the model has no skin');
      dressShells(shell, source);
    } finally {
      source?.geometry.dispose(); source?.skeleton.dispose();
      for (const material of source ? [source.material].flat() : []) material.dispose();
    }
  } else dressBoxes(shell);
  dressExtras(shell);
  return { geometry: shell.geometry(), material: paint() };
}, model => { model.geometry.dispose(); model.material.dispose(); });

// ---- the pose -----------------------------------------------------------------------------------------------------------

/** All of its pose, in metres and radians. A pitch is forward, a hand's `out` away from its middle line. */
const REST = {
  /** All of it: off the floor, back from its place, nose down, about its middle, over to one side; its tracks' height, and how far they do the splits. */
  up: 0, back: 0, tip: 0, slew: 0, cant: 0, squat: 1, splay: 0,
  /** Its chest on them, and how tall that is. */
  lean: 0, twist: 0, sway: 0, body: 1,
  /** Its neck, and its head: that is turned from where the whole bot faces, not from its chest. */
  neck: .1, peek: 0, crane: 0, nod: 0, look: 0, tilt: 0, skull: 1,
  /** Its hands: out, up and forward; then pitch, yaw, roll, and how wide the claw is open. */
  lx: .72, ly: .5, lz: .3, lp: .5, lw: 0, lr: 0, lg: 0, rx: .72, ry: .5, rz: .3, rp: .5, rw: 0, rr: 0, rg: 0,
};
type Pose = typeof REST;
const KEYS = Object.keys(REST) as (keyof Pose)[];

/** Where the hands are on the box, in the bot's own space: on the lower rail of its frame, a finger under its edge. Every
 * box has something to hold there, a few centimetres behind the plane of the face; further up most have a sunken panel. A
 * bundle that burns it takes by the strap above: that is as far from it as its arms go. */
const HOLD = { x: CRATE_SIZE / 2 - .026 + PALM.x, y: .53, z: .66, strap: { y: .7, z: .76 } } as const;

/** So far it turns its face from where it is going to whoever watches it from the side. */
const GLANCE = 1;

type Mood = 'content' | 'strain' | 'shock' | 'dizzy' | 'sad' | 'angry' | 'alarm' | 'out';
const EYES = .158, MOUTH = -.112;
/** What is lit in each mood: the feature, and where on the screen. */
const FACES: Record<Mood, readonly (readonly [bone: number, u: number, v: number])[]> = {
  content: [[B.happyL, EYES, .045], [B.happyR, -EYES, .045], [B.smile, 0, MOUTH + .01]],
  strain: [[B.squintL, EYES, .035], [B.squintR, -EYES, .035], [B.wave, 0, MOUTH]],
  shock: [[B.wideL, EYES, .035], [B.wideR, -EYES, .035], [B.pupilL, EYES, .035], [B.pupilR, -EYES, .035], [B.oh, 0, MOUTH + .005]],
  dizzy: [[B.spiralL, EYES, .03], [B.spiralR, -EYES, .03], [B.wave, 0, MOUTH - .005]],
  sad: [[B.sadL, EYES, .02], [B.sadR, -EYES, .02], [B.frown, 0, MOUTH]],
  angry: [[B.angryL, EYES - .01, .035], [B.angryR, .01 - EYES, .035], [B.frown, 0, MOUTH]],
  alarm: [[B.alarm, 0, 0], [B.wideL, EYES, .045], [B.wideR, -EYES, .045], [B.pupilL, EYES, .045], [B.pupilR, -EYES, .045], [B.wail, 0, MOUTH + .015]],
  out: [[B.crossL, EYES, .03], [B.crossR, -EYES, .03], [B.wave, 0, MOUTH]],
};
const CLIPS = ['Carry', 'Turn', 'Reel', 'Dizzy', 'Empty hands', 'Hurry', 'Panic', 'Squashed', 'Flung', 'Overboard'];

interface Puff { life: number; age: number; size: number; at: THREE.Vector3; by: THREE.Vector3 }
const { clamp, lerp } = THREE.MathUtils, TAU = Math.PI * 2;
/** Its left and its right; and the two of anything that comes in twos. */
const SIDES = [1, -1] as const, TWO = [0, 1] as const;
/** Up over the first `rise` seconds of a time from `from` to `to`, down over its last `fall`. */
const window01 = (t: number, from: number, to: number, rise: number, fall = rise): number => ease((t - from) / rise) * (1 - ease((t - to + fall) / fall));
export function createCarrierVisual(url?: string, ordinal = 0): EnemyVisual {
  return carrierDriver(url, false, ordinal);
}

function carrierDriver(url?: string, bindOnly = false, ordinal = 0): EnemyVisual {
  const group = new THREE.Group(); group.name = 'Enemy_carrier';
  const body = new THREE.Group(); body.name = 'Enemy_carrier_Aim'; group.add(body);
  const source = url ?? `${import.meta.env.BASE_URL}${FILE}`;
  const diagnostics: EnemyVisualDiagnostics = { kind: 'carrier', status: 'loading', url: source, clips: [...CLIPS], activeClip: null, mappedNodes: {}, skinnedMeshes: 0, meshes: 0, animationTime: 0, gaitPhase: 0, state: 'patrol' };
  group.userData.enemyVisual = diagnostics;
  const bones = Array.from({ length: BONES }, (_, i) => { const bone = new THREE.Bone(); bone.name = NAMES[i] ?? `lug${i - B.lug0}`; bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false; return bone; });
  // (a hose and the neck are bent between bones along them; every other piece lies round its own)
  const skeleton = new THREE.Skeleton(bones, bones.map((_, i) => {
    const hose = i >= B.hoseL0 && i <= B.hoseL3 ? i - B.hoseL0 : i >= B.hoseR0 && i <= B.hoseR3 ? i - B.hoseR0 : -1;
    return new THREE.Matrix4().makeTranslation(0, 0, hose >= 0 ? -HOSE * (hose + .5) / 4 : i === B.neckHigh ? -1 : 0);
  }));
  // Simulation-only fixtures have no browser asset base. The shared
  // procedural chassis keeps the same joints and contacts in that case.
  let mesh: THREE.SkinnedMesh | null = null, disposed = false,
    lease = bindOnly ? undefined : models.acquire(!url && import.meta.env.SSR ? '' : source);

  // What it remembers from step to step.
  // Stagger nearby actors without letting a previously opened course or
  // an editor rebuild change this carrier's initial blink or strut.
  const seed = (ordinal * .377) % 1, now = { ...REST }, to = { ...REST }, from = { ...REST };
  const puffs: Puff[] = Array.from({ length: 8 }, () => ({ life: 0, age: 0, size: 0, at: new THREE.Vector3(), by: new THREE.Vector3() }));
  const aerial = { at: new THREE.Vector3(), by: new THREE.Vector3(), off: new THREE.Vector3() }, nape = { at: new THREE.Vector3(), by: new THREE.Vector3(), off: new THREE.Vector3() };
  const ends = [0, 0].map(() => ({ known: false, x: 0, z: 0, yaw: 0 }));
  const eye = new THREE.Vector3(); let watched = false;
  let state = '', mix = 1, clock = 0, phase = 0, keyed = 0, cheat = 0, ahead = 0, yaw = 0, way = 1, bare = 0, lost = false, down = 0, wasAlive = true, fresh = true, hot = false, quick = false, whirl = 0;
  let mood: Mood = 'content', lit = 1, puffed = 0, treadL = 0, treadR = 0, brake = 0, moving = 0;

  // Room to work in: nothing is made anew in a step.
  const M = { base: new THREE.Matrix4(), chest: new THREE.Matrix4(), head: new THREE.Matrix4(), a: new THREE.Matrix4(), b: new THREE.Matrix4() }, W = new THREE.Matrix4();
  const v = new THREE.Vector3(), w = new THREE.Vector3(), s = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  /** A joint: at a place in `parent`, turned by yaw, then pitch, then roll. */
  const joint = (out: THREE.Matrix4, parent: THREE.Matrix4 | null, px: number, py: number, pz: number, pitch = 0, turn = 0, roll = 0): THREE.Matrix4 => {
    out.compose(v.set(px, py, pz), q.setFromEuler(e.set(pitch, turn, roll, 'YXZ')), ONE);
    return parent ? out.premultiply(parent) : out;
  };
  /** Puts a bone there, stretched along its own axes. */
  const skin = (bone: number, at: THREE.Matrix4, sx = 1, sy = 1, sz = 1): void => { bones[bone].matrixWorld.copy(at).scale(s.set(sx, sy, sz)); };
  const hide = (bone: number): void => { bones[bone].matrixWorld.makeScale(0, 0, 0); };
  /** As much wider as it is flatter. */
  const wide = (tall: number): number => 1 / Math.sqrt(Math.max(.2, tall));

  function hands(p: Pose, out: number, up: number, ahead: number, pitch: number, turn = 0, roll = 0, grip = 0): void {
    p.lx = p.rx = out; p.ly = p.ry = up; p.lz = p.rz = ahead; p.lp = p.rp = pitch; p.lw = p.rw = turn; p.lr = p.rr = roll; p.lg = p.rg = grip;
  }

  /** Its palms are on a box. */
  const carries = (frame: EnemyAnimationFrame): boolean => frame.alive !== false && (frame.holding ?? !lost) && frame.state !== 'reel' && frame.state !== 'overboard';
  /** It has a fire in its arms, and at this moment its lamp is on. (The roster page tells it of neither: there its state has to do.) */
  const alight = (frame: EnemyAnimationFrame): boolean => frame.alive !== false && (frame.holding ?? !lost) && (frame.burning ?? frame.state === 'chase');
  const flash = (frame: EnemyAnimationFrame): boolean => alight(frame) && (frame.stateTime * CARGO_ALARM_HZ) % 1 < .5;

  /** What it does in this step, in numbers. */
  function act(frame: EnemyAnimationFrame, dt: number): void {
    const p = to, t = frame.stateTime, soft = carrierElasticity, holding = frame.holding ?? !lost, burning = alight(frame);
    for (const k of KEYS) p[k] = REST[k];
    // Its bounce over the planks: it lands at every whole number of `phase`.
    const beat = phase - Math.floor(phase), air = 4 * beat * (1 - beat), wave = -Math.cos(TAU * beat), late = -Math.cos(TAU * (beat - .17)), rock = Math.sin(Math.PI * phase), go = moving;
    const breath = Math.sin(TAU * BREATH_HZ * clock);
    const bob = lerp(breath * .4 * soft.idle, wave * soft.walk, go), lag = lerp(Math.sin(TAU * BREATH_HZ * clock - .7) * .4 * soft.idle, late * soft.walk, go), hop = air * go * soft.walk;
    let next: Mood = 'content', clip = 'Carry';
    if (frame.alive === false) { defeat(p, frame, dt); return; }
    if (frame.state === 'overboard') { hands(p, .8, 1.5, .1, -1.3, .4); p.neck = .3; p.lean = -.3; next = 'shock'; clip = 'Overboard'; }
    else if (frame.state === 'reel') {
      // THE BOX IS GONE. Flattened by the blow, then drawn out long: arms up, off its front rollers, sliding backwards.
      const hit = window01(t, 0, .1, .02, .05), slide = window01(t, .05, CARRIER.shove + .05, .07, .1), stop = t - CARRIER.shove + .02;
      const mill = t * 27, topple = ease((t - .1) / (CARRIER.shove - .16)), rebound = enemyElasticPulse(stop, .3) * soft.rebound;
      p.body = 1 - .26 * hit + .16 * slide + .12 * rebound; p.neck = .1 - .07 * hit + .2 * slide + .05 * rebound; p.skull = 1 - .14 * hit + .1 * slide + .06 * rebound; p.squat = 1 - .12 * hit + .05 * rebound;
      p.lean = -.1 * hit - (.42 - .14 * topple) * slide - .2 * rebound; p.tip = -(.14 + .34 * topple) * slide - .16 * rebound; p.nod = .2 * hit - .24 * slide - .12 * rebound; p.up = .03 * slide; p.back = -.05 * slide;
      // (they fly up, and come down when it stands, in a wide arc before its face: whoever watches from the side sees that all the time)
      const fly = ease((t - .01) / .1), fall = ease((t - CARRIER.shove + .03) / .12), arc = Math.sin(Math.PI * fly) + Math.sin(Math.PI * fall);
      hands(p, .76 + .16 * slide, lerp(lerp(.8, 1.86, fly), .52, fall), lerp(lerp(.72, .64, fly), .3, fall) + .4 * arc, lerp(lerp(.1, -1.15, fly), 1.1, fall), .3 * slide, 0, .55 * slide);
      // (rowing with them against the fall)
      p.ly += .15 * slide * Math.sin(mill); p.ry -= .15 * slide * Math.sin(mill); p.lz += .17 * slide * Math.cos(mill); p.rz -= .17 * slide * Math.cos(mill);
      p.lp += .35 * slide * Math.sin(mill); p.rp -= .35 * slide * Math.sin(mill); p.twist = .1 * slide * Math.cos(mill); p.sway = .06 * slide * Math.sin(mill);
      next = 'shock'; clip = 'Reel';
      if (stop > 0) {
        // Dizzy: its head goes round one way and the rest of it the other.
        const round = window01(stop, 0, CARRIER.reel - CARRIER.shove + .06, .08, .1), at = stop * 17;
        p.look = .34 * round * Math.sin(at); p.tilt = .3 * round * Math.cos(at); p.peek = .09 * round * Math.sin(at); p.crane = .07 * round * Math.cos(at); p.sway -= .13 * round * Math.cos(at); p.lean -= .1 * round * Math.sin(at);
        p.lx += .1 * round * Math.sin(at); p.rx -= .1 * round * Math.sin(at); p.lz += .12 * round * Math.cos(at); p.rz -= .12 * round * Math.cos(at);
        if (stop > .05) { next = 'dizzy'; clip = 'Dizzy'; }
      }
    } else if (frame.state === 'turn') {
      const whole = quick ? CARRIER.spinRound : CARRIER.turn, u = clamp(t / whole, 0, 1), swing = Math.sin(Math.PI * u), hard = burning ? 1.5 : 1;
      // It has stopped dead: everything that was not bolted down goes on for a moment. Then round, and down again.
      const stop = enemyElasticPulse(t, quick ? .16 : .3) * soft.anticipation, land = enemyElasticPulse(t - whole * .74, whole * .5) * soft.landing;
      const lead = Math.sin(Math.PI * Math.min(1, u * 1.7)), trail = window01(u, .55, 1.2, .2, .2);
      p.lean = (holding ? -.17 : .12) - .3 * stop - .08 * swing; p.tip = -.13 * Math.min(0, stop) - .05 * swing; p.body = 1 + .16 * stop + .1 * swing + .16 * land; p.squat = 1 + .08 * stop + .1 * land;
      p.slew = way * (.3 * lead - .2 * trail) * hard; p.cant = way * .13 * swing * hard; p.sway = way * .08 * swing * hard; p.up = .05 * swing;
      // It cannot see over its box, so it cranes its neck on the way past.
      p.neck = .1 + (holding ? .24 : .1) * window01(u, .12, .9, .3, .3) + .06 * land; p.nod = .06 - .2 * stop + (holding ? .1 : 0) * swing; p.look = way * .4 * window01(u, .02, .8, .2, .5); p.tilt = -way * .12 * swing; p.skull = 1 + .08 * stop + .07 * land;
      if (!holding) hands(p, .76 + .22 * swing, .62 + .2 * swing, .22, .5 - .5 * swing, .8 * swing, 0, -.2);
      next = burning ? 'alarm' : !holding ? 'angry' : u < .86 ? 'strain' : 'content'; clip = 'Turn';
    } else if (burning) {
      // ITS BOX BURNS. As far from it as its arms are long, and after him: he can have it.
      const shake = Math.sin(clock * 61) * .5 + Math.sin(clock * 47 + 1) * .5, look = Math.sin(clock * 7.3);
      p.back = -.16; p.lean = -.4 + .05 * bob; p.tip = -.05 + .1 * rock * go; p.up = .14 * hop; p.body = 1.05 + .07 * bob; p.squat = 1 + .05 * bob; p.sway = .08 * rock * go; p.twist = .09 * rock * go;
      p.neck = .15 + .05 * lag; p.crane = -.05; p.nod = -.2 + .07 * lag; p.look = .22 * look; p.tilt = .13 * rock + .02 * shake; p.peek = .012 * shake; p.skull = 1 + .05 * lag;
      if (go < 1) { const urge = (1 - go) * Math.sin(clock * 21); p.lean += .1 * urge; p.back += .05 * urge; p.up += .04 * Math.abs(urge); p.nod -= .08 * urge; }
      next = 'alarm'; clip = 'Panic';
    } else if (holding) {
      // AT WORK: leaning back against the weight, looking past it, and rather pleased with itself. While it waits it heaves at it.
      const off = enemyElasticPulse(t, .42) * soft.rebound * go, heave = enemyElasticPulse(clock % 3.1 - 1.6, .62) * soft.anticipation * (1 - go);
      // (now and then it has to look at its box, and nods: it is a fine one)
      const proud = window01((clock + seed * 4) % 4.4, 2.2, 3.15, .18, .24) * go * (1 - brake) * (1 - ahead), yes = proud * Math.sin(((clock + seed * 4) % 4.4 - 2.3) * 15);
      p.lean = -.17 + .045 * bob + .16 * off + .34 * brake - .1 * heave; p.tip = .055 * rock * go + .06 * off + .07 * brake; p.up = .085 * hop; p.body = 1 + .075 * bob + .07 * off - .06 * brake + .13 * heave; p.squat = 1 + .05 * bob + .08 * heave;
      p.neck = .1 + .04 * lag - .02 * brake + .05 * proud + .04 * heave; p.nod = .03 + .08 * lag + .1 * brake + .06 * proud + .13 * yes - .14 * heave; p.look = -.8 * cheat * proud; p.tilt = .06 * rock * go; p.skull = 1 + .055 * lag + .05 * heave; p.sway = .045 * rock * go;
      next = brake > .35 || heave < -.35 ? 'strain' : 'content';
    } else {
      // WITHOUT A BOX. First it looks at its empty hands; then it knows who that was.
      const look = 1 - ease((bare - .62) / .16), run = 1 - look, s1 = Math.sin(Math.PI * phase) * go, down1 = Math.cos(clock * 9) * .5 + .5;
      p.up = .075 * hop; p.squat = 1 + .05 * bob; p.body = 1 + .06 * bob; p.tip = .045 * run + .03 * rock * go;
      p.lean = lerp(.1, .4, run) + .05 * bob; p.sway = .05 * rock * go * run; p.twist = -.16 * s1 * run;
      p.neck = lerp(.08, .13, run) + .03 * lag; p.crane = .05 * run; p.nod = lerp(.42, .03, run) + .05 * lag; p.look = look * .3 * Math.sin(clock * 8); p.tilt = .05 * rock * go; p.skull = 1 + .045 * lag;
      hands(p, lerp(.34, .72, run), lerp(.9, .72, run) + .03 * lag, lerp(.62, .3, run), lerp(-.45, -.2, run), lerp(-.12, .05, run), lerp(-1.5, 0, run), lerp(.35 * down1, -.42, run));
      // (one hand and then the other, back and palm: nothing there)
      const turned = Math.sin(clock * 8), which = .15 * look * turned; p.lr = lerp(0, -.85 + .6 * turned, look); p.rr = lerp(0, -.85 - .6 * turned, look); p.ly += which; p.ry -= which; p.lz += .1 * Math.sign(cheat) * look; p.rz -= .1 * Math.sign(cheat) * look;
      p.lz += (s1 > 0 ? .62 : .78) * s1 * run; p.rz -= (s1 < 0 ? .62 : .78) * s1 * run; p.ly += (s1 > 0 ? .3 : .1) * s1 * run; p.ry -= (s1 < 0 ? .3 : .1) * s1 * run; p.lp -= (s1 > 0 ? .5 : 2) * s1 * run; p.rp += (s1 < 0 ? .5 : 2) * s1 * run;
      next = look > .5 ? 'sad' : 'angry'; clip = look > .5 ? 'Empty hands' : 'Hurry';
    }
    if (carries(frame)) hands(p, HOLD.x, burning ? HOLD.strap.y : HOLD.y, burning ? HOLD.strap.z : HOLD.z, -.04, 0, 0, .1);
    // It turns its face to whoever watches, and over its box to whoever comes towards it.
    p.look += cheat; if (holding && frame.state !== 'reel') p.neck += .3 * ahead;
    p.peek += cheat * (holding ? .12 : .03); p.tilt -= cheat * (holding ? .16 : .06);
    feel(next, clip, dt);
  }

  /** The end of it, by its own clock: the rules leave a beaten one's state where it was. */
  function defeat(p: Pose, frame: EnemyAnimationFrame, dt: number): void {
    const t = down, k = carrierElasticity.defeat; p.look = cheat;
    if (frame.flung) {
      // Head over heels, everything it has spread out, wheels in the air.
      const out = ease(t / .1), flutter = Math.sin(t * 19) * (1 - ease((t - .6) / .8)), pull = enemyElasticPulse(t, .5) * k;
      p.body = 1 + .14 * out + .25 * pull; p.neck = .1 + .26 * out + .12 * flutter; p.skull = 1 + .1 * pull; p.splay = .5 * out + .08 * flutter; p.squat = 1 - .08 * pull; p.lean = -.12 * out; p.nod = -.25 * out + .2 * flutter; p.tilt = .3 * flutter; p.look += .3 * flutter;
      hands(p, lerp(.75, 1.12, out), lerp(.8, 1.32, out), .1, lerp(.2, -.75, out), lerp(0, .95, out), 0, .5 * out);
      p.ly += .16 * flutter; p.ry -= .16 * flutter; p.lp -= .4 * flutter; p.rp += .4 * flutter;
      feel(frame.state === 'overboard' && t < .55 ? 'shock' : 'out', frame.state === 'overboard' ? 'Overboard' : 'Flung', dt);
      return;
    }
    // Pressed flat like a spring, and up again: two steps down, and the most of it is gone in seven.
    const flat = window01(t, 0, .075, .022, .035) * k, spring = window01(t, .05, .36, .05, .2) * k, slump = ease((t - .22) / .3), wobble = enemyElasticPulse(t - .24, .5) * k;
    p.body = 1 - .7 * flat + .42 * spring - .1 * slump + .14 * wobble; p.squat = 1 - .48 * flat + .1 * spring; p.neck = .1 - .1 * flat + .5 * spring - .08 * slump + .1 * wobble; p.skull = 1 - .55 * flat + .28 * spring + .1 * wobble;
    p.up = .16 * spring; p.lean = .3 * slump; p.nod = .5 * slump; p.tilt = .3 * slump + .2 * wobble; p.splay = .35 * flat + .12 * slump;
    hands(p, .78 + .34 * flat, .55 - .22 * flat + 1.15 * spring - .2 * slump, .2 + .22 * flat - .15 * spring, .5 - .5 * flat - 1.7 * spring + .5 * slump, 1.1 * flat + .5 * spring, 1.2 * flat, .3 * flat + .5 * spring);
    // (it comes up facing whoever watches, arms wide)
    const up = Math.min(1, spring), spread = 1.05 * up * Math.sin(cheat); p.twist = .7 * up * cheat; p.lz -= spread; p.rz += spread;
    feel('out', 'Squashed', dt);
  }

  function feel(next: Mood, clip: string, dt: number): void {
    diagnostics.activeClip = clip;
    if (next !== mood) { mood = next; lit = 0; }
    lit = Math.min(1, lit + dt / .13);
  }

  /** A soft point that follows a hard one through the world. Ends at rest exactly, and does not follow a jump. */
  function follow(it: typeof aerial, aim: THREE.Vector3, dt: number, hz: number, damp: number, most: number): void {
    if (fresh || it.at.distanceToSquared(aim) > 9) { it.at.copy(aim); it.by.set(0, 0, 0); it.off.set(0, 0, 0); return; }
    const k = (TAU * hz) ** 2, r = 2 * damp * TAU * hz;
    for (let left = dt; left > 1e-9; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      a.subVectors(aim, it.at).multiplyScalar(k).addScaledVector(it.by, -r); it.by.addScaledVector(a, h); it.at.addScaledVector(it.by, h);
    }
    it.off.subVectors(it.at, aim);
    if (it.off.lengthSq() < 1e-8 && it.by.lengthSq() < 1e-4) { it.at.copy(aim); it.by.set(0, 0, 0); it.off.set(0, 0, 0); }
    const l = it.off.length(); if (l > most) { it.off.multiplyScalar(most / l); it.at.addVectors(aim, it.off); }
  }

  function puff(px: number, pz: number, size: number, bx = 0, by = .8, bz = 0): void {
    const it = puffs[puffed = (puffed + 1) % puffs.length];
    it.age = 0; it.life = .34 + .1 * ((puffed * .618) % 1); it.size = size; it.at.set(px, .06, pz).applyMatrix4(body.matrixWorld); it.by.set(bx, by, bz).applyQuaternion(group.quaternion);
  }

  /** Every bone to its place. */
  function set(p: Pose, frame: EnemyAnimationFrame): void {
    // The rules turn a flung one about the spot it stood on. Seen from outside it goes head over heels about its middle.
    body.position.set(0, 0, 0); body.rotation.y = whirl;
    if (frame.alive === false && frame.flung) { v.set(0, MIDDLE, 0).applyQuaternion(q.copy(group.quaternion).invert()); v.y -= MIDDLE; body.position.copy(v).multiplyScalar(ease(down / .12)); }
    body.updateMatrixWorld(true);
    // (with its nose or its tail in the air it stands on the rollers at the other end, and leaning over on the edge of one track)
    joint(M.base, null, 0, p.up + .02 + TRACK.half * Math.abs(Math.sin(p.tip)) + (TRACK.x + .15) * Math.abs(Math.sin(p.cant)), p.back, p.tip, p.slew, p.cant);
    const fat = wide(p.squat), broad = wide(p.body);
    for (const side of SIDES) {
      const left = side > 0; joint(M.a, M.base, side * (TRACK.x + .16 * p.splay), TRACK.y * p.squat - .03 * p.splay, 0, 0, 0, side * p.splay);
      skin(left ? B.trackL : B.trackR, M.a, 1, p.squat, fat);
      const roll = left ? treadL : treadR;
      for (let k = 0; k < 2; k++) { joint(M.b, M.a, side * .2, 0, (k ? -1 : 1) * TRACK.half * fat, roll / TRACK.r); skin((left ? B.hubL0 : B.hubR0) + k, M.b, 1, p.squat, 1); }
      const round = 2 * Math.PI * (TRACK.r + .006), straight = 2 * TRACK.half, whole = 2 * straight + round;
      for (let k = 0; k < LUGS; k++) {
        // Along the top forwards, round the front, back underneath, round the back.
        let l = (roll + k * whole / LUGS) % whole; if (l < 0) l += whole;
        const r = TRACK.r + .006; let ly = r, lz = l - TRACK.half, turn = 0;
        if (l > 2 * straight + round / 2) { turn = (l - 2 * straight - round / 2) / r + Math.PI; lz = -TRACK.half + r * Math.sin(turn); ly = r * Math.cos(turn); }
        else if (l > straight + round / 2) { turn = Math.PI; lz = TRACK.half - (l - straight - round / 2); ly = -r; }
        else if (l > straight) { turn = (l - straight) / r; lz = TRACK.half + r * Math.sin(turn); ly = r * Math.cos(turn); }
        joint(M.b, M.a, 0, ly * p.squat, lz * fat, turn); skin(B.lug0 + (left ? 0 : LUGS) + k, M.b);
      }
    }
    joint(M.chest, M.base, 0, HIP * p.squat, 0, p.lean, p.twist, p.sway); skin(B.chest, M.chest, broad, p.body, broad);
    skin(B.tailLit, M.chest, broad, p.body, broad); if (!(frame.alive !== false && (frame.state === 'turn' && frame.stateTime < .3 || brake > .2 || frame.state === 'reel'))) hide(B.tailLit);
    joint(M.a, M.chest, 0, .27 * p.body, -.445 * broad, 0, 0, keyed); skin(B.key, M.a, 1, 1, 1 + .12 * (p.body - 1));
    // The head: on its neck, softly. It keeps its own bearing.
    const top = (NECK - HIP) * p.body; v.set(0, top - .015, 0).applyMatrix4(M.chest); a.copy(v);
    b.set(0, 1, 0).transformDirection(M.chest).lerp(y.set(0, 1, 0), .35).normalize();
    c.copy(a).addScaledVector(b, p.neck + .015); c.x += p.peek + nape.off.x; c.y += nape.off.y * .5; c.z += p.crane + nape.off.z;
    // (thrown forward it bumps against its box, unless it is up above that)
    if (carries(frame)) { const room = CARRIER.lead - CRATE_SIZE / 2 - .5 * Math.abs(Math.sin(p.look)) - .43 * Math.cos(p.look); if (c.z > room) c.z = lerp(room, c.z, ease((c.y - CARRIER.lift - CRATE_SIZE + .04) / .1)); }
    joint(M.head, null, c.x, c.y, c.z, p.nod + nape.off.z * 1.4, p.look, p.tilt - nape.off.x * 1.4);
    const H = wide(p.skull); skin(B.head, M.head, H, p.skull, H);
    d.subVectors(c, a); const reach = Math.max(.02, d.length());
    basis(M.a, d, x.set(1, 0, 0), a); skin(B.neckLow, M.a, wide(reach / .12) * .3 + .7, wide(reach / .12) * .3 + .7, reach);
    v.set(0, .02, 0).applyMatrix4(M.head); M.b.copy(M.head).setPosition(v); M.b.multiply(M.a.makeRotationX(-Math.PI / 2)); skin(B.neckHigh, M.b, 1, 1, reach);
    // The aerial and its lamp.
    const bend = clamp(Math.hypot(aerial.off.x, aerial.off.z) * 3.4, 0, 1.1), side = Math.atan2(aerial.off.x, aerial.off.z);
    v.set(.15 * H, .575 * HEAD * p.skull, -.07 * H).applyMatrix4(M.head); M.b.copy(M.head).setPosition(v); M.b.multiply(M.a.makeRotationAxis(w.set(Math.cos(side - p.look), 0, -Math.sin(side - p.look)), bend * .5));
    skin(B.mast, M.b); M.b.multiply(M.a.makeTranslation(0, .12, 0)); M.b.multiply(M.a.makeRotationAxis(w, bend * .7)); skin(B.whip, M.b); M.b.multiply(M.a.makeTranslation(0, .15, 0));
    skin(B.bulb, M.b); if (flash(frame)) skin(B.bulbLit, M.b); else hide(B.bulbLit);
    arm(1, B.hoseL0, B.cuffL, p.lx, p.ly, p.lz, p.lp, p.lw, p.lr, p.lg, p, broad); arm(-1, B.hoseR0, B.cuffR, p.rx, p.ry, p.rz, p.rp, p.rw, p.rr, p.rg, p, broad);
    face(p, frame, H);
    extras(frame);
  }

  /** A frame whose z runs along `along`, with x as near to `out` as that allows. */
  function basis(m: THREE.Matrix4, along: THREE.Vector3, out: THREE.Vector3, at: THREE.Vector3): THREE.Matrix4 {
    z.copy(along).normalize(); y.crossVectors(z, out); if (y.lengthSq() < 1e-6) y.set(0, 1, 0); y.normalize(); x.crossVectors(y, z);
    return m.makeBasis(x, y, z).setPosition(at);
  }

  function arm(side: number, hose: number, cuff: number, hx: number, hy: number, hz: number, pitch: number, turn: number, roll: number, grip: number, p: Pose, broad: number): void {
    joint(M.a, null, side * hx, hy, hz, pitch, side * turn, side * roll);
    skin(cuff + 1, M.a);
    for (const k of TWO) { joint(M.b, M.a, side * KNUCKLE.x, KNUCKLE.y, KNUCKLE.z, (k ? -1 : 1) * grip); skin(cuff + 2 + k, M.b); }
    // From the shoulder a hose goes out, hangs, and comes into the forearm from behind; that points nearly where the hand does.
    a.set(side * SHOULDER[0] * broad, (SHOULDER[1] - HIP) * p.body, SHOULDER[2] * broad).applyMatrix4(M.chest); c.set(side * hx, hy, hz);
    d.set(0, 0, 1).transformDirection(M.a); w.subVectors(c, a).normalize(); d.multiplyScalar(.62).addScaledVector(w, .38).normalize();
    // (its shield is on the outside; with the arm straight out, on top)
    const flat = Math.abs(d.x); w.set(side * (1 - flat * .8), flat, -.1 * flat);
    basis(M.b, d, w, c); if (side < 0) M.b.multiply(M.a.makeRotationZ(Math.PI)); skin(cuff, M.b);
    b.copy(c).addScaledVector(d, -.34);
    const far = a.distanceTo(b), slack = Math.max(.06, .3 - far * .42);
    // The four handles of its curve: a, x, w, b.
    x.set(side, -.25, .1).transformDirection(M.chest).multiplyScalar(far * .3 + slack * .5).add(a); w.copy(b).addScaledVector(d, -(far * .3 + slack * .35));
    let l = 0; v.copy(a); for (let i = 1; i <= 8; i++) { curve(c, i / 8, x, w); l += c.distanceTo(v); v.copy(c); }
    const long = l / HOSE, thin = clamp(wide(long), .72, 1.18);
    for (let i = 0; i < 4; i++) {
      const u = (i + .5) / 4; curve(c, u, x, w); slope(d, u, x, w);
      y.set(0, 1, 0); if (Math.abs(d.y) > .95) y.set(0, 0, 1); s.crossVectors(y, d).normalize(); y.crossVectors(d, s).normalize();
      M.b.makeBasis(s, y, d).setPosition(c); skin(hose + i, M.b, thin, thin, long);
    }
  }
  const curve = (out: THREE.Vector3, t: number, h1: THREE.Vector3, h2: THREE.Vector3): THREE.Vector3 => {
    const i = 1 - t; return out.set(0, 0, 0).addScaledVector(a, i * i * i).addScaledVector(h1, 3 * i * i * t).addScaledVector(h2, 3 * i * t * t).addScaledVector(b, t * t * t);
  };
  const slope = (out: THREE.Vector3, t: number, h1: THREE.Vector3, h2: THREE.Vector3): THREE.Vector3 => {
    const i = 1 - t; return out.set(0, 0, 0).addScaledVector(a, -i * i).addScaledVector(h1, i * i - 2 * i * t).addScaledVector(h2, 2 * i * t - t * t).addScaledVector(b, t * t).normalize();
  };

  function face(p: Pose, frame: EnemyAnimationFrame, H: number): void {
    for (let i = B.alarm; i <= B.wail; i++) hide(i);
    // It comes on with a pop: small, too large, right.
    const pop = lit >= 1 ? 1 : lit < .5 ? lerp(.35, 1.28, ease(lit * 2)) : lerp(1.28, 1, ease(lit * 2 - 1));
    const every = (clock + seed * 3.5) % 3.4, shut = mood === 'content' && every < .15 ? .14 + .86 * Math.abs(every / .075 - 1) : 1;
    const jump = mood === 'alarm' ? Math.sin(clock * 57) * .006 : 0, away = mood === 'sad' ? -.03 : 0, over = cheat * .035;
    M.a.copy(M.head).scale(s.set(H, p.skull, H));
    const lights = FACES[mood];
    for (let i = 0; i < lights.length; i++) {
      const bone = lights[i][0], u = lights[i][1], up = lights[i][2];
      const spin = bone === B.spiralL ? -clock * 9 : bone === B.spiralR ? clock * 9 : 0, pupil = bone === B.pupilL || bone === B.pupilR, eyes = up > 0;
      const across = (u + (eyes ? over : over * .6) + jump) / SCREEN.r, high = up + away * (pupil || eyes ? 1 : .5), lift = bone === B.alarm ? .003 : .008;
      joint(M.b, M.a, 0, SCREEN.y, SCREEN.z, SCREEN.tip); M.b.multiply(W.makeTranslation(SCREEN.r * Math.sin(across), high, SCREEN.r * (Math.cos(across) - 1))); M.b.multiply(W.makeRotationY(across)); M.b.multiply(W.makeTranslation(0, 0, lift));
      if (spin) M.b.multiply(W.makeRotationZ(spin));
      const show = bone === B.alarm ? flash(frame) ? 1 : 0 : pop, small = pupil && mood === 'alarm' ? .7 : 1, open = bone === B.wail ? 1 + .22 * Math.sin(clock * 23) : 1;
      if (show) skin(bone, M.b, show * small, show * small * (eyes ? shut : 1) * open, 1);
    }
  }

  function extras(frame: EnemyAnimationFrame): void {
    // Stars, round and round over its head, until it has got over it.
    const t = frame.stateTime - CARRIER.shove, starry = frame.alive !== false && frame.state === 'reel' ? window01(t, 0, CARRIER.reel - CARRIER.shove + .02, .07, .06) : 0;
    v.set(0, .72 * HEAD, 0).applyMatrix4(M.head); a.copy(v);
    for (let k = 0; k < 3; k++) {
      if (starry <= 0) { hide(B.star0 + k); continue; }
      const at = clock * 9 + k * TAU / 3; joint(M.a, null, a.x + .42 * Math.cos(at), a.y + .05 * Math.sin(at * 2), a.z + .42 * Math.sin(at), 0, cheat, Math.sin(at) * .5); skin(B.star0 + k, M.a, starry * 1.25, starry * 1.25, starry * 1.25);
    }
    // Beads of sweat, thrown off behind it while it runs with a fire in its arms.
    const panic = alight(frame);
    for (let k = 0; k < 3; k++) {
      const u = (clock * 2.6 + k / 3) % 1; if (!panic) { hide(B.drop0 + k); continue; }
      v.set((k - 1) * .3, .5 * HEAD + 1.1 * u - 2 * u * u, -.35 - .75 * u).applyMatrix4(M.head); joint(M.a, null, v.x, v.y, v.z, -1.1 + 2 * u); const size = 1.5 * Math.min(1, u * 8) * (1 - ease((u - .7) / .3)); if (size > 0) skin(B.drop0 + k, M.a, size, size, size); else hide(B.drop0 + k);
    }
    if (frame.holding === undefined && frame.alive !== false && !lost) { joint(M.a, null, 0, CARRIER.lift + CRATE_SIZE / 2, CARRIER.lead); skin(B.crate, M.a); } else hide(B.crate);
    // Dust stays where it was raised.
    M.b.copy(body.matrixWorld).invert();
    for (let k = 0; k < puffs.length; k++) {
      const it = puffs[k]; if (it.life <= 0) { hide(B.puff0 + k); continue; }
      const u = it.age / it.life, size = it.size * (u < .3 ? .45 + .55 * ease(u / .3) : 1 - ease((u - .3) / .7)); v.copy(it.at).applyMatrix4(M.b); M.a.makeTranslation(v.x, v.y, v.z); skin(B.puff0 + k, M.a, size, size * .9, size);
    }
  }

  function update(dt: number, frame: EnemyAnimationFrame): void {
    if (disposed) return;
    const step = clamp(dt, 0, .1), speed = Math.max(0, frame.speed), holding = frame.holding ?? !lost, burning = alight(frame);
    group.updateMatrixWorld(true); clock += step; diagnostics.animationTime += dt; diagnostics.state = frame.state;
    if (frame.state === 'reel') lost = true; else if (frame.state === 'turn') lost = false;
    const turned = Math.atan2(Math.sin(group.rotation.y - yaw), Math.cos(group.rotation.y - yaw)); if (frame.state === 'turn' && Math.abs(turned) > 1e-6 && !fresh) way = Math.sign(turned);
    const rate = step > 0 && !fresh && frame.alive !== false ? clamp(turned / step, -20, 20) : 0; yaw = group.rotation.y;
    // A new state takes over from the pose the last one left. (So does a fuse that is lit while it turns: that goes on as slowly as it began.)
    if (frame.state !== state || (frame.alive !== false) !== wasAlive || burning !== hot) {
      if (state && !fresh) { Object.assign(from, now); mix = 0; }
      hot = burning;
    }
    if (frame.state !== state || (frame.alive !== false) !== wasAlive) {
      quick = burning;
      if (frame.state === 'turn' && state === 'patrol' && !fresh) { const at = ends[Math.abs(Math.sin(yaw)) > .5 ? Math.sin(yaw) > 0 ? 0 : 1 : Math.cos(yaw) > 0 ? 0 : 1]; at.known = true; at.x = group.position.x; at.z = group.position.z; at.yaw = yaw; }
      if (frame.state === 'turn' && !fresh) for (const k of SIDES) puff(k * .3, .2, .13, k * .5, .7, .9);
      // (hit in the middle of a turn it faces the way it came from at once, says the rule: seen from outside the blow whirls it round to there)
      if (frame.state === 'reel' && !fresh) { phase = Math.floor(phase); whirl = -turned; }
      state = frame.state; wasAlive = frame.alive !== false;
    }
    mix = Math.min(1, mix + step / (frame.alive !== false ? frame.state === 'reel' ? .035 : .1 : .02));
    whirl *= Math.exp(-step * 14); if (Math.abs(whirl) < 1e-3) whirl = 0;
    // (if it has to turn round first, it has got over its empty hands by the time it has)
    bare = holding || frame.state === 'reel' ? 0 : frame.state === 'turn' ? Math.max(1, bare) : bare + step; down = frame.alive !== false ? 0 : down + step;
    const roll = frame.alive !== false && (frame.state === 'patrol' || frame.state === 'chase' || frame.state === 'idle');
    moving += ((roll ? ease(speed / 1.2) : 0) - moving) * (1 - Math.exp(-step * 14)); if (moving < 1e-3) moving = 0;
    // It knows where it has to stop from the last time it was there, and brakes for it.
    let near = 0; if (roll && holding && !burning && speed > .3) for (const at of ends) if (at.known && Math.abs(Math.sin((yaw - at.yaw) / 2)) < .1) { const gone = (at.x - group.position.x) * Math.sin(yaw) + (at.z - group.position.z) * Math.cos(yaw); if (gone > 0) near = 1 - clamp(gone / (.2 * speed), 0, 1); }
    brake += (near - brake) * (1 - Math.exp(-step * 22)); if (brake < 1e-3) brake = 0;
    // Wheels: with the ground when it rolls, against each other when it turns, and stuck when it is shoved.
    if (roll) { phase += step * (1.05 + .52 * speed) * Math.min(1, speed / .6); treadL += speed * step; treadR += speed * step; }
    else if (frame.alive !== false && frame.state === 'turn') { treadL -= rate * TRACK.x * step; treadR += rate * TRACK.x * step; }
    else if (frame.alive === false && frame.flung) { treadL += 5 * step; treadR += 6 * step; }
    keyed = (keyed + step * (frame.alive === false ? 16 : frame.state === 'reel' ? -26 * (1 - ease(frame.stateTime / CARRIER.reel)) : burning ? 17 : frame.state === 'turn' ? 2.5 : .5 + 1.5 * speed)) % TAU;
    // Whoever watches: from straight behind it, it is not aware of them.
    if (watched) {
      const at = Math.atan2(eye.x - group.position.x, eye.z - group.position.z) - group.rotation.y - whirl, side = Math.atan2(Math.sin(at), Math.cos(at)), soon = fresh ? 1 : 1 - Math.exp(-step * (frame.state === 'turn' ? 40 : 10));
      cheat += (clamp(side, -GLANCE, GLANCE) * (1 - ease((Math.abs(side) - 1.95) / .7)) - cheat) * soon; ahead += (1 - ease((Math.abs(side) - .3) / .7) - ahead) * soon;
    }
    act(frame, step);
    const k = ease(mix); for (const key of KEYS) now[key] = lerp(from[key], to[key], k);
    if (mix >= 1) for (const key of KEYS) now[key] = to[key];
    if (carries(frame)) { now.lx = now.rx = HOLD.x; now.ly = now.ry = clamp(now.ly, HOLD.y, HOLD.strap.y); now.lz = now.rz = clamp(now.lz, HOLD.z, HOLD.strap.z); now.lw = now.rw = now.lr = now.rr = 0; }
    // What hangs loose is a little late for everything.
    for (const it of puffs) if (it.life > 0) { it.age += step; it.at.addScaledVector(it.by, step); it.by.multiplyScalar(Math.exp(-step * 5)); if (it.age >= it.life) it.life = 0; }
    if (roll && !fresh) { const every = burning ? 1 : 2; if (Math.floor(phase / every) !== Math.floor((phase - step * (1.05 + .52 * speed)) / every) && speed > 2.4) for (const k of SIDES) puff(k * TRACK.x, -.42 - .12 * (k > 0 ? 1 : 0), (burning ? .15 : .11) + (k > 0 ? .03 : 0), k * .3, .6, -.7 - .5 * k); }
    if (frame.alive !== false && frame.state === 'reel' && !fresh && frame.stateTime < CARRIER.shove && Math.floor(clock * 20) !== Math.floor((clock - step) * 20)) puff((puffed % 2 ? 1 : -1) * .26, .15, .2, 0, .9, 1.2);
    set(now, frame);
    // (they pull at it from the next step on)
    q.copy(group.quaternion).invert();
    v.set(0, 1.7, 0).applyMatrix4(group.matrixWorld); follow(aerial, v, step, 4.2, .2, .34); aerial.off.applyQuaternion(q);
    v.set(0, 1.1, 0).applyMatrix4(group.matrixWorld); follow(nape, v, step, 5, .42, .1); nape.off.applyQuaternion(q);
    diagnostics.gaitPhase = phase / 2; diagnostics.gaitHz = moving ? (1.05 + .52 * speed) / 2 : 0;
    fresh = false;
  }

  function reset(): void {
    Object.assign(now, REST); Object.assign(from, REST); state = ''; mix = 1; clock = phase = keyed = bare = down = brake = moving = treadL = treadR = 0; lost = false; wasAlive = true; fresh = true; hot = quick = false; whirl = 0; mood = 'content'; lit = 1; way = 1; puffed = 0;
    for (const at of ends) at.known = false; for (const it of puffs) it.life = 0;
    diagnostics.animationTime = 0; diagnostics.gaitPhase = 0; diagnostics.state = 'patrol'; diagnostics.activeClip = mesh ? 'Carry' : null;
    aerial.off.setScalar(0); nape.off.setScalar(0);
    if (!disposed) update(0, STILL); fresh = true; state = '';
  }

  function install(model: Model): void {
    mesh = new THREE.SkinnedMesh(model.geometry, model.material); mesh.name = 'Enemy_carrier_Bot'; mesh.castShadow = mesh.receiveShadow = true;
    mesh.bindMode = THREE.DetachedBindMode; mesh.bind(skeleton, new THREE.Matrix4()); mesh.boundingSphere = model.geometry.boundingSphere!.clone(); mesh.boundingBox = model.geometry.boundingBox!.clone();
    mesh.onBeforeRender = (_renderer, _scene, camera) => { eye.setFromMatrixPosition(camera.matrixWorld); watched = true; };
    body.add(mesh); diagnostics.skinnedMeshes = diagnostics.meshes = 1; diagnostics.mappedNodes = { torso: 'chest', head: 'head' };
    reset();
  }

  if (bindOnly) set({ ...REST, lx: HOLD.x, rx: HOLD.x, ly: HOLD.y, ry: HOLD.y, lz: HOLD.z, rz: HOLD.z, lp: 0, rp: 0 }, STILL);
  const ready = !lease ? Promise.resolve() : lease.promise.then(model => { if (disposed) return; install(model); diagnostics.status = 'ready'; }, async (error: unknown) => {
    if (disposed) return;
    diagnostics.status = 'error'; diagnostics.error = error instanceof Error ? error.message : String(error); group.userData.assetError = true;
    const response = (error as { response?: { url?: string } })?.response;
    if (typeof window !== 'undefined' && response?.url !== '') console.warn('Enemy carrier asset failed to load', error);
    lease?.release(); lease = models.acquire('');
    const model = await lease.promise; if (!disposed) install(model);
  });
  return {
    group, body, ready, skeleton, planted: {},
    joints:Object.fromEntries(bones.map(b=>[b.name,b])),
    getMuzzlePosition: () => false, getAttackPosition: () => false, update, reset,
    dispose(): void {
      if (disposed) return;
      disposed = true; group.removeFromParent(); group.clear(); body.clear(); skeleton.dispose(); lease?.release(); mesh = null; diagnostics.status = 'disposed';
    },
  };
}
const STILL: EnemyAnimationFrame = { state: 'patrol', stateTime: 0, time: 0, speed: 0, verticalVelocity: 0, alive: true, flung: false, holding: true, burning: false };

/** The gameplay bot drives independent, body-local matrices. An editable
 * skin needs ordinary bones with invertible rest transforms. Bake its
 * carrying pose into the proxy, keeping both weights on the flexible
 * hoses. Lamps, screen expressions, cargo and particles belong to the
 * runtime and are deliberately absent from the mechanical skeleton. */
const restStretch = new WeakMap<THREE.Bone, THREE.Vector3>();
export function carrierBindGeometry(root: THREE.Bone, joint: (name: string, parent: THREE.Bone) => THREE.Bone): THREE.BufferGeometry {
  const shell = new Shell();
  dressBoxes(shell);
  dressExtras(shell, true);
  const geometry = shell.geometry();
  delete geometry.userData.shared;
  geometry.deleteAttribute('glow');
  geometry.deleteAttribute('rigidPart');
  const { position, normal, skinIndex, skinWeight } = geometry.attributes;
  const driver = carrierDriver(undefined, true);
  const { bones, boneInverses } = driver.skeleton;
  const id = new Map<number, number>();
  const matrices = bones.map((b,i) => {
    if ((i < B.alarm && i !== B.bulbLit && i !== B.tailLit) || i >= B.lug0) {
      const socket = joint(b.name, root);
      const stretch = new THREE.Vector3();
      b.matrixWorld.decompose(socket.position, socket.quaternion, stretch);
      restStretch.set(socket, stretch);
      id.set(i, id.size + 1); // Root occupies index zero.
    }
    return new THREE.Matrix4().multiplyMatrices(b.matrixWorld, boneInverses[i]);
  });
  const normals = matrices.map(m => new THREE.Matrix3().getNormalMatrix(m));
  const p = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.setScalar(0);
    n.setScalar(0);
    for (let slot = 0; slot < 2; slot++) {
      const src = skinIndex.getComponent(i, slot), weight = skinWeight.getComponent(i, slot);
      if (weight && !id.has(src)) throw new Error('Missing carrier socket ' + bones[src].name);
      skinIndex.setComponent(i, slot, weight ? id.get(src)! : 0);
      if (weight) {
        p.addScaledVector(v.fromBufferAttribute(position, i).applyMatrix4(matrices[src]), weight);
        n.addScaledVector(v.fromBufferAttribute(normal, i).applyMatrix3(normals[src]), weight);
      }
    }
    position.setXYZ(i, p.x, p.y, p.z);
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  driver.dispose();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Drive an inspection/export rig without reparenting the live bot's
 * detached bones or changing the physics actor's transform. */
export function sampleCarrierPose(rig: Pick<EnemyVisual, 'group' | 'body' | 'skeleton'>, source: EnemyVisual): void {
  for (const part of ['group','body'] as const) {
    rig[part].position.copy(source[part].position);
    rig[part].quaternion.copy(source[part].quaternion);
  }
  for (const b of rig.skeleton.bones) {
    const stretch = restStretch.get(b);
    if (!stretch) continue; // Root
    source.joints[b.name].matrixWorld.decompose(b.position, b.quaternion, b.scale);
    b.scale.divide(stretch);
  }
  rig.group.updateMatrixWorld(true);
}
