import * as THREE from 'three';
import type { KoalaBuild } from './utuKoala';

// THE GANG'S PATCH, AND WHAT IS DRAWN ON THEM. A koala is painted point by point (utuPaint.ts), which is right for fur
// and leather and far too coarse for a letter. So everything fine is a drawing: the patch on the back of a cut, its
// lacing and its studs, the net of a singlet, the ink in his arms. The drawings are plain outlines
// (public/enemies/utu-boys/art.json: made by tools/utu-boys/art, no pictures and no fonts), painted once onto a sheet per
// koala, and laid on his body by where a point is in the pose he was modelled in: his arms rolled out flat, his trunk
// rolled out from the middle of the back, his chest and belly seen from the front, a leg rolled out from its outer seam.

/** One outline of a drawing, on a sheet of its own size. */
export interface Layer { group?: string; d: string; fill?: string; stroke?: string; width?: number; rule?: CanvasFillRule; join?: CanvasLineJoin; cap?: CanvasLineCap; }
export interface Drawing { view: [number, number]; layers: Layer[]; /** Where each group of it lies: left, top, width, height. */ boxes?: Record<string, [number, number, number, number]>; }
export type Sheet = 'vest' | 'armL' | 'armR' | 'chest' | 'leg';
export interface GangArt { patch: Drawing; /** The gang's colour: what borders the patch. */ edge: string; Torch: Partial<Record<Sheet, Drawing>>; Lash: Partial<Record<Sheet, Drawing>>; Brute: Partial<Record<Sheet, Drawing>>; }

/** Where each sheet lies on the whole of them: left, top, width, height (0..1). */
export const SHEETS: Record<Sheet, readonly [number, number, number, number]> = {
  vest: [0, 0, 1, .25], armL: [0, .25, .5, .35], armR: [.5, .25, .5, .35], chest: [0, .6, .5, .4], leg: [.5, .6, .5, .4],
};

/** What part of a body, in its bind pose, each sheet is laid on (m). The trunk's goes all the way round him, from under his
 * belt to his neck (the middle of it is the middle of his back, its two edges meet down his front); the patch is `patch` (half its width, half its height) about the height `at`. */
export function bodyMap(b: KoalaBuild): { arm: THREE.Vector4; trunk: THREE.Vector4; chest: THREE.Vector4; leg: THREE.Vector4; patch: THREE.Vector4 } {
  const R = b.skull, W = b.barrel, neck = b.waist + b.chest + b.neck, belt = b.waist * .28;
  const hem = b.waist * (b.name === 'Torch' ? .5 : .6), wide = Math.min(.95 * W, .44 * (neck - .1 * b.neck - hem)), tall = wide * 1.12; // (as big as his back will take)
  return {
    arm: new THREE.Vector4(b.shoulders, neck - b.drop, -.02 * R, b.arm[0] + b.arm[1]),
    trunk: new THREE.Vector4(belt - .36 * W, neck, Math.PI * Math.max(b.belly, W) * 1.12, 0),
    chest: new THREE.Vector4(b.belly * 1.08, b.waist * .2, neck, W),
    leg: new THREE.Vector4(b.hips, -.1, -.1 - b.leg[0] - b.leg[1], 0),
    patch: new THREE.Vector4(wide, tall, (neck - .1 * b.neck + hem) / 2, 0),
  };
}
/** How a sheet's own drawing should be shaped, width over height, so that nothing on the body is stretched. */
export function sheetShape(b: KoalaBuild, sheet: Sheet): number {
  const m = bodyMap(b), arm = (b.name === 'Lash' ? .285 : .4) * b.barrel;
  switch (sheet) {
    case 'vest': return m.trunk.z * 2 / (m.trunk.y - m.trunk.x);
    case 'armL': case 'armR': return m.arm.w / (Math.PI * 2 * arm);
    case 'chest': return m.chest.x * 2 / (m.chest.z - m.chest.y);
    case 'leg': return (Math.PI * 2 * .4 * b.belly) / (m.leg.y - m.leg.z);
  }
}

/** Draw it into this box of the sheet; `only`, these groups of it. */
export function draw(g: CanvasRenderingContext2D, d: Drawing, x: number, y: number, w: number, h: number, only?: readonly string[]): void {
  g.save(); g.translate(x, y); g.scale(w / d.view[0], h / d.view[1]);
  for (const l of d.layers) {
    if (only && !only.includes(l.group ?? '')) continue;
    const p = new Path2D(l.d); g.lineJoin = l.join ?? 'round'; g.lineCap = l.cap ?? 'round';
    if (l.fill) { g.fillStyle = l.fill; g.fill(p, l.rule ?? 'nonzero'); }
    if (l.stroke) { g.strokeStyle = l.stroke; g.lineWidth = l.width ?? 1; g.stroke(p); }
  }
  g.restore();
}

/** What of the patch goes where: with the tag in his ear on their backs, where one stands right before it, and without it on
 * what flies. Where it is small, a simpler head is drawn in its place: `mark` says which, and the box that lies in. */
const WORN = ['top', 'mascot', 'bottom', 'tab'], FLOWN = ['top', 'mascot', 'bottom'];
export function mark({ patch }: GangArt): { only: string[]; box: readonly [number, number, number, number] } {
  const name = patch.boxes?.small ? 'small' : 'mascot'; return { only: [name], box: patch.boxes?.[name] ?? [0, 0, ...patch.view] };
}

function sheetOf(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = true; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
/** The patch by itself, sewn on: every piece of it casts a little shadow on what is under it. */
export function patchSheet(art: GangArt, height = 1024): THREE.CanvasTexture {
  const c = document.createElement('canvas'), d = art.patch; c.height = height; c.width = Math.round(height * d.view[0] / d.view[1]);
  const g = c.getContext('2d')!; g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = height * .008; g.shadowOffsetY = height * .008; draw(g, d, 0, 0, c.width, c.height, WORN); g.restore(); draw(g, d, 0, 0, c.width, c.height, WORN);
  return sheetOf(c);
}
/** Everything that is drawn on one of them. */
export function inkSheet(art: GangArt, name: KoalaBuild['name'], size: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!;
  for (const [sheet, box] of Object.entries(SHEETS) as [Sheet, readonly [number, number, number, number]][]) {
    const d = art[name][sheet]; if (!d) continue;
    const [x, y, w, h] = box.map(v => v * size); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); draw(g, d, x, y, w, h); g.restore();
  }
  return sheetOf(c);
}

/** The gang's flag: black cloth, bound in their colour, torn at the fly; the patch fills it. */
export function flagSheet(art: GangArt): THREE.CanvasTexture {
  const W = 960, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  g.fillStyle = '#15121a'; g.beginPath(); g.moveTo(W, 0); g.lineTo(60, 12); for (let i = 0; i <= 12; i++) g.lineTo(i % 2 ? 66 + (i * 67) % 58 : 4 + (i * 53) % 34, 14 + i * (H - 28) / 12); g.lineTo(W, H); g.fill();
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = art.edge; g.fillRect(0, 20, W, 13); g.fillRect(0, H - 33, W, 13);
  const h = H * .86, w = h * art.patch.view[0] / art.patch.view[1]; draw(g, art.patch, W * .54 - w / 2, (H - h) / 2, w, h, FLOWN); return sheetOf(c);
}
/** What the gang goes by: the mascot, on nothing. */
export function emblemSheet(art: GangArt, height = 512): THREE.CanvasTexture {
  const { only, box: [x, y, w, h] } = mark(art), c = document.createElement('canvas'), k = height / h; c.height = height; c.width = Math.round(w * k);
  draw(c.getContext('2d')!, art.patch, -x * k, -y * k, art.patch.view[0] * k, art.patch.view[1] * k, only); return sheetOf(c);
}
/** His cut as one sees it from behind, hung up: 1 wide, 1.12 high. The back of the sheet's alpha is the front's. */
export function cutSheet(art: GangArt): THREE.CanvasTexture {
  const W = 1024, H = 1147, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const half = 'M512 40C470 40 440 30 404 12L236 62C216 170 196 300 84 372L104 1096Q300 1140 512 1136', whole = new Path2D(`${half}Z`), other = new Path2D('M512 40C554 40 584 30 620 12L788 62C808 170 828 300 940 372L920 1096Q724 1140 512 1136Z');
  const leather = g.createLinearGradient(0, 0, 0, H); leather.addColorStop(0, '#453a40'); leather.addColorStop(1, '#2c2428'); g.fillStyle = leather; g.fill(whole); g.fill(other);
  // Whipped along its edges with the gang's thong.
  g.strokeStyle = art.edge; g.lineWidth = 15; g.lineCap = 'round';
  const stitch = (x0: number, y0: number, x1: number, y1: number, n: number, dx: number, dy: number): void => { for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke(); } };
  for (const s of [-1, 1]) { const X = (x: number): number => 512 + s * (512 - x); stitch(X(98), 400, X(114), 1080, 13, s * -20, 12); stitch(X(396), 26, X(250), 70, 4, 8, 16); }
  stitch(130, 1104, 894, 1104, 17, 12, 18);
  const w = W * .7, h = w * art.patch.view[1] / art.patch.view[0]; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10; g.shadowOffsetY = 9; draw(g, art.patch, (W - w) / 2, 190, w, h, WORN); return sheetOf(c);
}

let asked: Promise<GangArt> | null = null;
/** The drawings, fetched once, and by three's own loader: that is what the loading screen waits for. */
export function gangArt(): Promise<GangArt> {
  return asked ??= (new THREE.FileLoader().setResponseType('json').loadAsync(`${import.meta.env.BASE_URL}enemies/utu-boys/art.json`) as unknown as Promise<GangArt>).catch(e => { asked = null; throw e; });
}

let sewn: THREE.CanvasTexture | null = null;
/** The patch as a picture: one for all three of them. */
export const gangPatch = (art: GangArt): THREE.CanvasTexture => sewn ??= patchSheet(art);
/** (the fight is over, and nobody wears it any more) */
export function unpick(): void { sewn?.dispose(); sewn = null; }

/** What the paint needs to know to lay the drawings on a body. */
export interface ArtUniforms { utuInk: THREE.IUniform; utuPatch: THREE.IUniform; utuArm: THREE.IUniform; utuTrunk: THREE.IUniform; utuChest: THREE.IUniform; utuLeg: THREE.IUniform; utuSewn: THREE.IUniform; utuInked: THREE.IUniform; }
export function artUniforms(b: KoalaBuild): ArtUniforms {
  const m = bodyMap(b), none = blank();
  return { utuInk: { value: none }, utuPatch: { value: none }, utuArm: { value: m.arm }, utuTrunk: { value: m.trunk }, utuChest: { value: m.chest }, utuLeg: { value: m.leg }, utuSewn: { value: m.patch }, utuInked: { value: 0 } };
}
let nothing: THREE.DataTexture | null = null;
function blank(): THREE.DataTexture { if (!nothing) { nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1); nothing.needsUpdate = true; } return nothing; }

const box = (s: Sheet): string => `vec4(${SHEETS[s].map(v => v.toFixed(4)).join(', ')})`;
export const inkDeclared = /* glsl */`
#ifdef UTU_ART
uniform sampler2D utuInk; uniform sampler2D utuPatch; uniform vec4 utuArm; uniform vec4 utuTrunk; uniform vec4 utuChest; uniform vec4 utuLeg; uniform vec4 utuSewn; uniform float utuInked;
// (how fine a sheet has to be is asked of the body, not of the sheet: where a sheet's two edges meet there is no seam)
float utuFine; vec4 utuSheet(vec4 box, vec2 k, float dots) { vec2 at = box.xy + box.zw * clamp(k, .003, .997); return textureLod(utuInk, vec2(at.x, 1. - at.y), log2(max(utuFine * dots, 1e-4))); }
#endif`;
/** After the colour of the point is known, and its grain (g). Leather holds a drawing as it is; fur takes ink. */
export const inkLaid = /* glsl */`
#ifdef UTU_ART
if (utuInked > .5) {
  vec3 p = vRest; float s = vColor.a, side = p.x < 0. ? -1. : 1.; vec4 art = vec4(0.); float size = float(textureSize(utuInk, 0).x);
  utuFine = max(length(dFdx(p)), length(dFdy(p)));
  bool arm = abs(p.x) > utuArm.x && distance(p.yz, utuArm.yz) < .6 * utuChest.w, leather = s > .5 && s < .7;
  if (arm) { if (s > .75 && abs(p.x) < utuArm.x + utuArm.w) {
    float a = atan(p.z - utuArm.z, p.y - utuArm.y) - .7854; a -= 6.28319 * floor(a / 6.28319 + .5); float t = (abs(p.x) - utuArm.x) / utuArm.w;
    art = utuSheet(side > 0. ? ${box('armL')} : ${box('armR')}, vec2(side > 0. ? t : 1. - t, a / 6.28319 + .5), .5 * size / utuArm.w);
  } } else if (p.y < utuLeg.y) { if (leather || s > .9) {
    float a = atan(p.z, side * p.x - utuLeg.x), t = (utuLeg.y - p.y) / (utuLeg.y - utuLeg.z); if (t < 1.) art = utuSheet(${box('leg')}, vec2(.5 - side * a / 6.28319, t), .4 * size / (utuLeg.y - utuLeg.z));
  } } else if (leather && p.y > utuTrunk.x && p.y < utuTrunk.y) {
    float a = atan(-p.x, utuTrunk.w - p.z); vec2 k = vec2(a * length(vec2(p.x, p.z - utuTrunk.w)), p.y - utuSewn.z) / utuSewn.xy;
    art = utuSheet(${box('vest')}, vec2(a / 6.28319 + .5, (utuTrunk.y - p.y) / (utuTrunk.y - utuTrunk.x)), .5 * size / utuTrunk.z);
    if (max(abs(k.x), abs(k.y)) < 1. && p.z < utuTrunk.w) { vec4 sewn = textureLod(utuPatch, k * .5 + .5, log2(max(utuFine * float(textureSize(utuPatch, 0).y) * .5 / utuSewn.y, 1e-4))); art = art * (1. - sewn.a) + sewn; }
  } else if ((s > .985 || s > .75 && s < .9) && p.z > 0. && p.y < utuChest.z) art = utuSheet(${box('chest')}, vec2(p.x / utuChest.x * .5 + .5, (utuChest.z - p.y) / (utuChest.z - utuChest.y)), .25 * size / utuChest.x);
  // (what is drawn lies in the same creases as what it is drawn on)
  float worn = leather ? clamp(dot(vColor.rgb, vec3(.333)) * 70., .4, 1.15) : .62 + .38 * g;
  diffuseColor.rgb = diffuseColor.rgb * (1. - art.a) + art.rgb * worn;
}
#endif`;
