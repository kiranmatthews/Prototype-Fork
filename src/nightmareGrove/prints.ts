import type { ChargeSign } from '../buriedCharges';
import { CORD_CRATES, FIELDS, LANE, ROW_ORDER, type GroveField, type Landmark } from '../levels/nightmare-grove/fields';

// THE PRINTED SHEETS. Safety notices of a crew that spoke no common language: pictures only, three inks on canvas, no
// words and no numbers. Each is drawn from the table its field is made of (levels/nightmare-grove/fields.ts), at the
// field's own width: a column on the sheet runs straight on into the same column of the ground beyond it. The bottom
// of the sheet is where he stands, the top is where he is going.
//
//   dark earth          as on the ground
//   pale boots          tread here
//   a red cross         not here
//   red sticks, a burst TNT; it goes off
//   a pale star         Nitro shines

const INK = { cloth: '#efe5cb', worn: '#d8c9a4', line: '#2a2320', earth: '#54392a', earthLight: '#6d4c38', chalk: '#fbf3dc', red: '#d8321c', deep: '#8f1f12', green: '#3fae3a', greenDark: '#1f5f28', wood: '#b88a5a', woodDark: '#6f4d31', gold: '#f0b23c', sack: '#b39c70' };
type Ctx = CanvasRenderingContext2D;
/** One for each field, and after them the notice about what one does not do on a bed. */
export const NOTICE = FIELDS.length, PRINT_COUNT = NOTICE + 1;
export const PRINT_SIZE: readonly [number, number] = [1024, 652];

const seeded = (seed: number): (() => number) => { let n = seed | 0 || 1; return () => { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; return (n >>> 0) / 4294967296; }; };

function shape(c: Ctx, points: readonly (readonly [number, number])[]): void { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }
/** One boot sole, heel down, `s` long. */
function sole(c: Ctx, x: number, y: number, s: number, turn: number, right: boolean, colour: string): void {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(right ? s : -s, s); c.fillStyle = colour;
  c.beginPath(); c.moveTo(-.13, -.5); c.bezierCurveTo(.13, -.58, .24, -.34, .19, -.08); c.bezierCurveTo(.17, .02, .1, .04, .1, .12); c.lineTo(-.12, .12); c.bezierCurveTo(-.14, 0, -.2, -.04, -.21, -.16); c.bezierCurveTo(-.24, -.34, -.22, -.46, -.13, -.5); c.fill();
  c.beginPath(); c.moveTo(-.13, .2); c.lineTo(.11, .2); c.bezierCurveTo(.13, .44, .06, .5, -.01, .5); c.bezierCurveTo(-.1, .5, -.14, .42, -.13, .2); c.fill();
  c.restore();
}
function boots(c: Ctx, x: number, y: number, s: number, turn = 0, colour = INK.chalk): void {
  const dx = Math.cos(turn) * s * .27, dy = Math.sin(turn) * s * .27, fx = Math.sin(turn) * s * .13, fy = -Math.cos(turn) * s * .13;
  sole(c, x - dx + fx, y - dy + fy, s, turn, false, colour); sole(c, x + dx - fx, y + dy - fy, s, turn, true, colour);
}
/** Boot after boot along a line of points. */
function trail(c: Ctx, points: readonly (readonly [number, number])[], s: number, gap: number, colour = INK.chalk): void {
  let left = gap * .4, foot = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], long = Math.hypot(bx - ax, by - ay), turn = Math.atan2(bx - ax, -(by - ay)); let at = left;
    for (; at < long; at += gap) { const k = at / long, off = (foot % 2 ? 1 : -1) * s * .24; sole(c, ax + (bx - ax) * k + Math.cos(turn) * off, ay + (by - ay) * k + Math.sin(turn) * off, s, turn, foot % 2 > 0, colour); foot++; }
    left = at - long;
  }
}
function cross(c: Ctx, x: number, y: number, s: number, colour = INK.red): void {
  c.save(); c.translate(x, y); c.lineCap = 'butt';
  for (const turn of [.72, -.8]) { c.save(); c.rotate(turn); c.fillStyle = colour; shape(c, [[-s * .56, -s * .1], [s * .52, -s * .135], [s * .56, s * .11], [-s * .52, s * .135]]); c.fill(); c.restore(); }
  c.restore();
}
function burst(c: Ctx, x: number, y: number, r: number, colour: string, core?: string, points = 11, turn = 0): void {
  const star = (k: number, fill: string): void => { shape(c, Array.from({ length: points * 2 }, (_, i) => { const w = i / points * Math.PI + turn, q = r * k * (i % 2 ? .52 : 1 - .16 * (i % 3)); return [x + Math.cos(w) * q, y + Math.sin(w) * q] as const; })); c.fillStyle = fill; c.fill(); };
  star(1, colour); if (core) star(.52, core);
}
/** Three sticks in a belt, seen from the front. */
function sticks(c: Ctx, x: number, y: number, s: number, green = false, count = 3): void {
  const w = s / count;
  // (Nitro shines, on the sheet as on the ground: it is known by its star, not by its colour alone)
  if (green) burst(c, x, y - s * .5, s * .98, '#c4f59a', undefined, 9, .3);
  for (let i = 0; i < count; i++) {
    const at = x - s / 2 + w * i, high = s * (i % 2 ? 1.04 : .96);
    c.fillStyle = green ? INK.green : INK.red; c.beginPath(); c.roundRect(at + w * .05, y - high, w * .9, high, [w * .3, w * .3, 0, 0]); c.fill();
    c.fillStyle = green ? INK.greenDark : INK.deep; c.fillRect(at + w * .68, y - high * .92, w * .2, high * .92);
  }
  c.fillStyle = green ? INK.gold : INK.wood; c.fillRect(x - s * .54, y - s * .62, s * 1.08, s * .22);
  if (green) { c.fillStyle = INK.line; for (let i = 0; i < 4; i++) shape(c, [[x - s * .5 + i * s * .28, y - s * .62], [x - s * .38 + i * s * .28, y - s * .62], [x - s * .46 + i * s * .28, y - s * .4], [x - s * .54 + i * s * .28 + (i ? 0 : s * .02), y - s * .4]]), c.fill(); }
  else { c.strokeStyle = INK.line; c.lineWidth = s * .07; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - s * 1.02); c.bezierCurveTo(x, y - s * 1.3, x + s * .34, y - s * 1.12, x + s * .3, y - s * 1.42); c.stroke(); }
}
function drawSign(c: Ctx, sign: ChargeSign, x: number, y: number, r: number, colour = INK.chalk): void {
  c.fillStyle = colour;
  if (sign === 'ring') { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.moveTo(x + r * .57, y); c.arc(x, y, r * .57, 0, Math.PI * 2, true); c.closePath(); c.fill(); }
  else if (sign === 'peak') { shape(c, [[x, y - r * 1.05], [x - r * 1.05, y + r * .78], [x + r * 1.05, y + r * .78]]); c.fill(); }
  else { c.beginPath(); c.arc(x, y, r, .32 * Math.PI, 1.68 * Math.PI, false); c.arc(x + r * .44, y, r * .78, 1.6 * Math.PI, .4 * Math.PI, true); c.closePath(); c.fill(); }
}
function bed(c: Ctx, x: number, y: number, w: number, h: number, seed = 1): void {
  c.fillStyle = INK.earth; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) * .06); c.fill();
  const dice = seeded(seed * 977 + 13); c.strokeStyle = INK.earthLight; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < w * h / 2600; i++) { const px = x - w * .44 + dice() * w * .84, py = y - h * .42 + dice() * h * .84; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + 9, py - 5, px + 18, py); c.stroke(); }
}
function arrow(c: Ctx, points: readonly (readonly [number, number])[], wide: number, colour: string, bend?: readonly [number, number]): void {
  const [tail, tip] = [points[0], points[points.length - 1]], from = bend ?? points[points.length - 2], turn = Math.atan2(tip[1] - from[1], tip[0] - from[0]), head = wide * 1.5;
  c.strokeStyle = c.fillStyle = colour; c.lineWidth = wide; c.lineCap = 'butt'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(tail[0], tail[1]);
  const end = [tip[0] - Math.cos(turn) * head * .9, tip[1] - Math.sin(turn) * head * .9];
  if (bend) c.quadraticCurveTo(bend[0], bend[1], end[0], end[1]); else { for (const p of points.slice(1, -1)) c.lineTo(p[0], p[1]); c.lineTo(end[0], end[1]); }
  c.stroke();
  c.save(); c.translate(tip[0], tip[1]); c.rotate(turn); shape(c, [[0, 0], [-head, -head * .8], [-head, head * .8]]); c.fill(); c.restore();
}
/** Himself: a skull and a few bones. `pose` is where hands and feet are, from the hip, in heads. */
function boneman(c: Ctx, x: number, y: number, s: number, pose: { lean: number; hands: [number, number][]; feet: [number, number][]; knees: [number, number][]; elbows: [number, number][] }, colour = INK.line): void {
  c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = c.fillStyle = colour; c.lineCap = c.lineJoin = 'round';
  const neck: [number, number] = [pose.lean, -1.15];
  c.lineWidth = .24; for (const [i, foot] of pose.feet.entries()) { c.beginPath(); c.moveTo(0, 0); c.lineTo(...pose.knees[i]); c.lineTo(...foot); c.stroke(); c.lineWidth = .24; c.beginPath(); c.moveTo(...foot); c.lineTo(foot[0] + .3, foot[1] + .02); c.lineWidth = .3; c.stroke(); c.lineWidth = .24; }
  c.lineWidth = .3; c.beginPath(); c.moveTo(0, 0); c.lineTo(...neck); c.stroke();
  c.lineWidth = .15; for (const k of [.38, .6, .82]) { const px = neck[0] * k, py = neck[1] * k; c.beginPath(); c.moveTo(px - .4, py + .06); c.quadraticCurveTo(px, py - .14, px + .42, py + .06); c.stroke(); }
  c.lineWidth = .2; for (const [i, hand] of pose.hands.entries()) { c.beginPath(); c.moveTo(neck[0], neck[1] + .08); c.lineTo(...pose.elbows[i]); c.lineTo(...hand); c.stroke(); c.beginPath(); c.arc(hand[0], hand[1], .15, 0, 7); c.fill(); }
  const hx = neck[0] + .1, hy = neck[1] - .62; c.beginPath(); c.arc(hx, hy, .56, 0, 7); c.fill(); c.beginPath(); c.roundRect(hx - .24, hy + .3, .56, .36, .1); c.fill();
  // The spikes of his skull, and two holes to see out of.
  shape(c, [[hx - .56, hy - .1], [hx - .8, hy - .62], [hx - .34, hy - .42], [hx - .3, hy - .95], [hx + .04, hy - .52], [hx + .28, hy - .96], [hx + .4, hy - .4], [hx + .82, hy - .56], [hx + .56, hy - .04]]); c.fill();
  c.fillStyle = INK.chalk; for (const dx of [-.12, .3]) { c.beginPath(); c.ellipse(hx + dx, hy + .04, .15, .19, 0, 0, Math.PI * 2); c.fill(); }
  c.restore();
}
const RUNNING = { lean: .42, hands: [[1.02, -.72], [-.56, -.28]], elbows: [[.72, -.42], [-.12, -.5]], feet: [[1.02, .78], [-.98, .34]], knees: [[.72, .02], [-.2, .66]] } as { lean: number; hands: [number, number][]; elbows: [number, number][]; feet: [number, number][]; knees: [number, number][] };
const CROUCHED = { lean: .3, hands: [[.5, -1.95], [-.05, -1.95]], elbows: [[.86, -1.35], [-.3, -1.3]], feet: [[.5, .45], [-.35, .45]], knees: [[.75, -.18], [.2, -.1]] } as typeof RUNNING;
const STOMPING = { lean: .02, hands: [[.95, -1.5], [-.9, -1.5]], elbows: [[.6, -.95], [-.58, -.95]], feet: [[.18, .82], [-.24, .82]], knees: [[.42, .32], [-.46, .32]] } as typeof RUNNING;

function sandbags(c: Ctx, x: number, y: number, w: number): void {
  const h = w * .17; c.strokeStyle = INK.line; c.lineWidth = 4;
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row === 2 ? 1 : 0); i++) { c.fillStyle = INK.sack; c.beginPath(); c.roundRect(x - w / 2 + (i + (row % 2 ? .28 : row === 2 ? .5 : 0)) * w * .33, y - (row + 1) * h, w * .34, h * 1.04, h * .45); c.fill(); c.stroke(); }
}
function landmark(c: Ctx, kind: Landmark, x: number, y: number, s: number): void {
  c.strokeStyle = INK.line; c.lineWidth = s * .09; c.lineJoin = c.lineCap = 'round'; c.fillStyle = INK.cloth;
  if (kind === 'stump') { c.beginPath(); c.ellipse(x, y, s * .62, s * .5, 0, 0, 7); c.fill(); c.stroke(); for (const k of [.62, .3]) { c.beginPath(); c.ellipse(x, y, s * .62 * k, s * .5 * k, 0, 0, 7); c.stroke(); } for (const w of [.5, 2.4, 4.2]) { c.beginPath(); c.moveTo(x + Math.cos(w) * s * .6, y + Math.sin(w) * s * .48); c.lineTo(x + Math.cos(w) * s * .95, y + Math.sin(w) * s * .8); c.stroke(); } }
  else if (kind === 'stone') { shape(c, [[x - s * .6, y + s * .5], [x - s * .5, y - s * .3], [x - s * .05, y - s * .75], [x + s * .5, y - s * .35], [x + s * .6, y + s * .5]]); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - s * .1, y - s * .5); c.lineTo(x + s * .05, y - s * .05); c.lineTo(x - s * .1, y + s * .2); c.stroke(); }
  else if (kind === 'snag') { c.lineWidth = s * .2; c.strokeStyle = INK.cloth; const draw = (): void => { c.beginPath(); c.moveTo(x, y + s * .7); c.lineTo(x - s * .04, y - s * .8); c.moveTo(x - s * .02, y); c.lineTo(x + s * .5, y - s * .5); c.moveTo(x - s * .02, y - s * .25); c.lineTo(x - s * .45, y - s * .62); c.stroke(); }; c.lineWidth = s * .34; c.strokeStyle = INK.line; draw(); c.lineWidth = s * .18; c.strokeStyle = INK.cloth; draw(); }
  else { // a lantern on a crook, and a little light
    const pole = (): void => { c.beginPath(); c.moveTo(x - s * .5, y + s * .8); c.lineTo(x - s * .44, y - s * .6); c.quadraticCurveTo(x - s * .3, y - s * 1.05, x + s * .2, y - s * .8); c.lineTo(x + s * .2, y - s * .5); c.stroke(); };
    c.lineWidth = s * .3; pole(); c.lineWidth = s * .13; c.strokeStyle = INK.cloth; pole(); c.strokeStyle = INK.line; c.lineWidth = s * .09;
    c.fillStyle = INK.gold; c.beginPath(); c.roundRect(x - s * .04, y - s * .5, s * .48, s * .62, s * .1); c.fill(); c.stroke();
    c.strokeStyle = INK.gold; for (const w of [-.5, .15, .8]) { c.beginPath(); c.moveTo(x + s * .2 + Math.cos(w) * s * .42, y - s * .18 + Math.sin(w) * s * .42); c.lineTo(x + s * .2 + Math.cos(w) * s * .78, y - s * .18 + Math.sin(w) * s * .78); c.stroke(); } c.strokeStyle = INK.line; }
}

/** The cloth: canvas with a hem, folds, eyelets and wear. The picture goes inside. */
function cloth(c: Ctx, w: number, h: number, seed: number): void {
  const dice = seeded(seed * 7919 + 3);
  c.fillStyle = INK.cloth; c.fillRect(0, 0, w, h);
  c.globalAlpha = .5; for (let i = 0; i < 26; i++) { const x = dice() * w, y = dice() * h, r = 40 + dice() * 150, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 3 ? INK.worn : '#f8f0da'); g.addColorStop(1, 'rgba(230,217,180,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.globalAlpha = .05; c.fillStyle = '#000'; for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); c.globalAlpha = 1;
}
function finish(c: Ctx, w: number, h: number, seed: number, folded = true): void {
  const dice = seeded(seed * 104729 + 11);
  // Where it was folded the ink has gone; and it has been walked on.
  c.globalAlpha = .2; c.fillStyle = INK.cloth; if (folded) for (const x of [w / 3, w * 2 / 3]) c.fillRect(x - 2, 0, 4, h); c.fillRect(0, h / 2 - 2, w, 4);
  c.globalAlpha = .32; for (let i = 0; i < 150; i++) { const x = dice() * w, y = dice() * h; c.fillStyle = dice() < .6 ? INK.cloth : INK.worn; c.fillRect(x, y, 2 + dice() * 7, 1 + dice() * 3); } c.globalAlpha = 1;
  c.strokeStyle = INK.line; c.lineWidth = 15; c.strokeRect(13, 13, w - 26, h - 26); c.lineWidth = 3; c.strokeRect(29, 29, w - 58, h - 58);
  c.fillStyle = INK.line; for (const x of [13, w / 2, w - 13]) for (const y of [13, h - 13]) { c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); c.fillStyle = INK.gold; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = INK.line; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
}

/** The notice that hangs where the first bed is, and again before the first dug field: off what is red, and no jumping on beds. */
function notice(c: Ctx, w: number, h: number): void {
  c.save(); cloth(c, w, h, 77); c.lineJoin = 'round'; c.strokeStyle = INK.line; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, 60); c.lineTo(w / 2, h - 60); c.stroke();
  // Red under him, as it looks on the ground: off it.
  const x = w * .15, y = h * .56, a = 214; c.fillStyle = INK.earth; c.beginPath(); c.roundRect(x - a / 2 - 16, y - a / 2 - 16, a + 32, a + 32, 14); c.fill(); c.fillStyle = '#f0412a'; c.fillRect(x - a / 2, y - a / 2, a, a); cross(c, x, y, a * .98, INK.line);
  for (const [w0, w1] of [[-2.5, 12], [-1.9, 16], [-1.25, 16], [-.62, 12]]) { c.strokeStyle = '#f0412a'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + Math.cos(w0) * 168, y + Math.sin(w0) * 168); c.lineTo(x + Math.cos(w0) * (168 + w1 * 3), y + Math.sin(w0) * (168 + w1 * 3)); c.stroke(); }
  boneman(c, w * .355, h * .47, 84, RUNNING); arrow(c, [[w * .275, h * .82], [w * .455, h * .82]], 34, INK.line);
  // Down on one from above: at once.
  const bx = w * .75; cross(c, bx, h * .5, h * .72); bed(c, bx, h - 128, 330, 104, 5); burst(c, bx, h - 196, 138, INK.line, INK.gold, 13, .2); burst(c, bx, h - 196, 118, INK.deep, INK.gold, 13, .2);
  boneman(c, bx - 4, h * .4, 92, STOMPING); arrow(c, [[bx + 168, 96], [bx + 168, 270]], 30, INK.line);
  finish(c, w, h, 78); c.restore();
}

/** Draws sheet `index` onto a canvas of PRINT_SIZE: that of field `index` (0-based), or the notice. */
export function paintPrint(c: Ctx, index: number, w = PRINT_SIZE[0], h = PRINT_SIZE[1]): void {
  if (index >= NOTICE) { notice(c, w, h); return; }
  const f: GroveField = FIELDS[index], long = f.to - f.from, { plan } = f;
  const X = (x: number): number => (x + LANE / 2) / LANE * w, Y = (v: number, pad = 52): number => h - pad - v / long * (h - 2 * pad), unit = w / LANE;
  c.save(); cloth(c, w, h, index + 1); c.lineJoin = 'round';
  switch (f.glyph) {
    case 'weave': {
      const line = plan.route!.map(([x, v]) => [X(x), Y(v)] as const);
      c.strokeStyle = '#fffaf0'; c.lineWidth = unit * 1.15; c.lineCap = 'butt'; c.beginPath(); line.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
      for (const { x, v, nitro } of plan.charges ?? []) { c.fillStyle = INK.earth; c.beginPath(); c.ellipse(X(x), Y(v), unit * .86, unit * .52, 0, 0, 7); c.fill(); sticks(c, X(x), Y(v) + unit * .26, unit * .74, nitro); }
      trail(c, line, unit * .7, unit * .56, INK.line);
      break;
    }
    case 'rows': {
      const wide = unit * 3.3, high = (h - 84) * 3 / plan.beds!.length - 10;
      for (const { x, v, right, show } of plan.beds!) { const px = X(x), py = Y(v, 42); bed(c, px, py, wide, high, v + x); if (right) boots(c, px, py, high * .74); else { if (show) sticks(c, px, py + high * .34, high * .5); cross(c, px, py, high * .94); } }
      break;
    }
    case 'moon': {
      // A key, not a map: one sign is right, wherever it lies.
      const big = h - 130; bed(c, w * .345, h / 2, w * .57, big, 3); drawSign(c, 'moon', w * .235, h / 2, big * .35); boots(c, w * .475, h / 2, big * .58);
      for (const [i, sign] of (['ring', 'peak'] as const).entries()) { const y = h / 2 + (i ? 1 : -1) * big * .262; bed(c, w * .81, y, w * .3, big * .475, 5 + i); drawSign(c, sign, w * .765, y, big * .185); cross(c, w * .89, y, big * .24); }
      break;
    }
    case 'map': {
      c.fillStyle = INK.earth; c.fillRect(38, 38, w - 76, h - 76); bed(c, w / 2, h / 2, w - 76, h - 76, 9);
      // The way is as wide on the sheet as on the ground, tile for tile.
      const line = plan.route!.map(([x, v]) => [X(x), Y(Math.max(-1.2, Math.min(long + 1.2, v)), 60)] as const);
      for (const [colour, more] of [[INK.line, 7], [INK.cloth, 1]] as const) { c.fillStyle = colour; for (const { x, v, w: wide, h: high } of plan.way!) { const y0 = v < .1 ? h - 36 : Y(v, 60), y1 = v + high > long - .1 ? 36 : Y(v + high, 60); c.fillRect(X(x) - more, y1 - more, wide * unit + more * 2, y0 - y1 + more * 2); } }
      // The squares of white cord, as they are pegged out on the ground: he can count them.
      const good = (x: number, v: number): boolean => plan.way!.some(q => x > q.x - .01 && x < q.x + q.w + .01 && v > q.v - .01 && v < q.v + q.h + .01), dash = (x: number, y: number, wide: number, high: number, pale: boolean): void => { c.fillStyle = pale ? INK.line : '#d9c3a0'; c.globalAlpha = pale ? .3 : .6; c.fillRect(x, y, wide, high); };
      for (let i = 1; i < 5; i++) for (let v = 0; v < long; v += 2) dash(i * w / 5 - 2, Y(v + 2, 60), 4, Y(v, 60) - Y(v + 2, 60), good((i - 2.5) * LANE / 5, v + 1));
      for (let v = 0; v <= long + .01; v += 2) for (let i = 0; i < 5; i++) dash(i * w / 5 + (i ? 0 : 40), Y(v, 60) - 2, w / 5 - (i % 4 ? 0 : 40), 4, good((i - 2) * LANE / 5, Math.min(long - .5, Math.max(.5, v))));
      c.globalAlpha = 1;
      for (const mark of plan.marks!) landmark(c, mark.kind, X(mark.x), Y(mark.v, 60), unit * .72);
      trail(c, line, unit * .74, unit * .6, INK.line);
      // A few of the wrong squares are crossed out, as far from the landmarks and from one another as there is room.
      const taken = plan.marks!.map(mark => [X(mark.x), Y(mark.v, 60)] as const), bad = Array.from({ length: long / 2 * 5 }, (_, i) => [(i % 5 - 2) * LANE / 5, (Math.floor(i / 5) + .5) * 2] as const).filter(([x, v]) => !good(x, v) && !good(x, v - 1.1) && !good(x, v + 1.1)).map(([x, v]) => [X(x), Y(v, 60)] as const);
      const room = ([x, y]: readonly [number, number]): number => Math.min(...taken.map(([a, b]) => Math.hypot(a - x, (b - y) * 1.6)));
      for (let i = 0; i < 6; i++) { const [x, y] = bad.reduce((best, at) => room(at) > room(best) + .01 ? at : best); cross(c, x, y, unit * .8); taken.push([x, y]); }
      break;
    }
    case 'logs': {
      c.fillStyle = INK.earth; c.fillRect(38, 38, w - 76, h - 76); bed(c, w / 2, h / 2, w - 76, h - 76, 11);
      const at = (v: number): number => Y(Math.max(0, Math.min(long, v)), 44);
      for (const log of plan.logs!) { const px = X(log.x), wide = unit * 2.6, y0 = at(log.from), y1 = at(log.to); c.fillStyle = INK.line; c.beginPath(); c.roundRect(px - wide / 2 - 5, y1 - 5, wide + 10, y0 - y1 + 10, 26); c.fill(); c.fillStyle = INK.wood; c.beginPath(); c.roundRect(px - wide / 2, y1, wide, y0 - y1, 22); c.fill(); c.strokeStyle = INK.woodDark; c.lineWidth = 4; for (const k of [-.34, .36]) { c.beginPath(); c.moveTo(px + wide * k, y0 - 18); c.lineTo(px + wide * k * .96, y1 + 18); c.stroke(); } }
      const [a, b, d] = plan.logs!, hop = (from: number, to: number, v: number): void => arrow(c, [[X(from), at(v)], [X(to), at(v + 1.4)]], 20, INK.chalk, [X((from + to) / 2), at(v + 7.5)]);
      trail(c, [[X(a.x), at(.5)], [X(a.x), at(12)]], unit * .74, unit * .62, INK.line); hop(a.x + .5, b.x - .5, 14.2);
      trail(c, [[X(b.x), at(19)], [X(b.x), at(27)]], unit * .74, unit * .62, INK.line); hop(b.x - .5, d.x + .5, 29.2);
      trail(c, [[X(d.x), at(35)], [X(d.x), at(47)]], unit * .74, unit * .62, INK.line);
      for (const [x, v] of [[3.4, 5], [0, 7], [-4.2, 24], [4.4, 42], [1.6, 41]] as const) cross(c, X(x), at(v), unit * .9);
      break;
    }
    case 'light': {
      // Three pictures: on it, behind it, over it.
      const y = h - 150, at = [w * .19, w * .5, w * .81];
      c.strokeStyle = INK.line; c.lineWidth = 6; for (const x of [w * .345, w * .655]) { c.beginPath(); c.moveTo(x, 60); c.lineTo(x, h - 60); c.stroke(); }
      sticks(c, at[0], y + 60, 150); boneman(c, at[0] - 4, y - 190, 88, STOMPING); arrow(c, [[at[0] + 118, 130], [at[0] + 118, 300]], 26, INK.red);
      burst(c, at[1] + 74, 178, 118, INK.red, INK.gold, 12, .2); burst(c, at[1] - 76, 128, 66, INK.red, INK.gold, 10, .7);
      boneman(c, at[1] - 26, y - 6, 74, CROUCHED); sandbags(c, at[1], y + 66, 258);
      for (const [dx, cy, r] of [[-50, 470, 74], [48, 330, 66], [-40, 190, 58]] as const) { c.fillStyle = INK.line; c.beginPath(); c.ellipse(at[2] + dx, cy, r, r * .56, 0, 0, 7); c.fill(); c.strokeStyle = INK.earthLight; c.lineWidth = 9; c.beginPath(); c.ellipse(at[2] + dx, cy, r + 6, r * .56 + 6, 0, 0, 7); c.stroke(); }
      for (const [size, colour] of [[112, INK.line], [88, INK.chalk]] as const) trail(c, [[at[2] - 10, h - 58], [at[2] + 6, 330], [at[2] - 6, 74]], size, 68, colour);
      break;
    }
    case 'run': case 'dash': {
      // One way, never still: past the green on its open side, and everything goes up behind him.
      c.fillStyle = INK.earth; c.fillRect(38, 38, w - 76, h - 76); bed(c, w / 2, h / 2, w - 76, h - 76, 17);
      const rows = [...new Set(plan.charges!.map(q => q.v))].sort((p, q) => p - q), y = (v: number): number => h - 236 - (rows.indexOf(v) + (rows.length > 2 ? 0 : .35)) * (h - 420) / (rows.length > 2 ? rows.length - 1 : 1.7);
      const way: [number, number][] = [[w / 2, h - 96], ...rows.map((v): [number, number] => [X(plan.charges!.some(q => q.v === v && q.x < -2) ? 2.5 : -2.5), y(v)]), [w / 2, 158]];
      const wind = (width: number, colour: string): void => { c.strokeStyle = colour; c.lineWidth = width; c.lineCap = 'butt'; c.beginPath(); c.moveTo(...way[0]); for (let i = 1; i < way.length; i++) { const [px, py] = way[i - 1], [qx, qy] = way[i], k = (py - qy) * .5; c.bezierCurveTo(px, py - k, qx, qy + k, qx, qy); } c.stroke(); };
      wind(rows.length > 2 ? 36 : 46, INK.chalk); c.fillStyle = INK.chalk; shape(c, [[w / 2, 44], [w / 2 - 92, 162], [w / 2 + 92, 162]]); c.fill();
      for (const q of plan.charges!) sticks(c, X(q.x), y(q.v) + unit * .27, unit * .52, true); // (none of them touches the way)
      for (const [x, at, r] of [[.1, .9, 84], [.24, .95, 70], [.38, .92, 78], [.63, .93, 82], [.77, .95, 66], [.91, .9, 86]] as const) burst(c, w * x, h * at, r, INK.red, INK.gold, 11, x * 9);
      boneman(c, w / 2 - 6, h - 142, 62, RUNNING, INK.line);
      break;
    }
    case 'signs': {
      // A list, not a plan: for each row the sign that is right in it, as on the sheet of the moon. The lowest comes first.
      const rows = ROW_ORDER.length, high = (h - 84) / rows - 10;
      ROW_ORDER.forEach((sign, row) => { const y = Y((row + .5) * long / rows, 42); bed(c, w / 2, y, w * .4, high, 21 + row); drawSign(c, sign, w * .428, y, high * .42); boots(c, w * .57, y, high * .76); });
      for (const x of [.15, .85]) arrow(c, [[w * x, h * .84], [w * x, h * .16]], 40, INK.line);
      break;
    }
    case 'cord': {
      // Looked at through the earth: three boxes, three cords in a tangle, and only one of them gets there.
      const [left, mid, right] = CORD_CRATES.map(crate => X(crate.x)), foot = h - 60, belt = 122, end = [w * .505, w * .2, w * .84];
      c.fillStyle = INK.earth; c.fillRect(38, 38, w - 76, h - 214); bed(c, w / 2, 38 + (h - 214) / 2, w - 76, h - 214, 31);
      for (let i = 0; i < 7; i++) sticks(c, 84 + i * 62, belt, 46, true);
      for (const [dx, dy] of [[-34, 0], [34, 0], [0, -56]]) { c.fillStyle = INK.wood; c.strokeStyle = INK.line; c.lineWidth = 6; c.beginPath(); c.rect(end[2] + dx - 28, 128 + dy, 56, 54); c.fill(); c.stroke(); c.beginPath(); c.moveTo(end[2] + dx - 24, 132 + dy); c.lineTo(end[2] + dx + 24, 178 + dy); c.stroke(); }
      const top = h - 190, lines: [number, number, number, number[]][] = [[left, end[2], 192, [185, 361, 486, 419, 727, 293, w * .84 - 6, 268]], [mid, end[0], 250, [528, 410, 585, 420, 850, 460, 866, 219]], [right, end[1], 146, [839, 369, 650, 393, 540, 314, 116, 363]]];
      for (const [from, to, y, k] of lines) for (const [colour, width] of [[INK.line, 27], [INK.chalk, 14]] as const) { c.strokeStyle = colour; c.lineWidth = width; c.lineCap = width > 20 ? 'butt' : 'round'; c.beginPath(); c.moveTo(from, top); c.bezierCurveTo(k[0], k[1], k[2], k[3], (k[2] + k[4]) / 2, (k[3] + k[5]) / 2); c.bezierCurveTo(k[4], k[5], k[6], k[7], to, y); c.stroke(); }
      cross(c, end[0], 246, 74); // (one was cut)
      for (const x of [left, mid, right]) sticks(c, x, foot, 104);
      break;
    }
  }
  finish(c, w, h, index + 1, f.glyph !== 'signs');
  c.restore();
}
