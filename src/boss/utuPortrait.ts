import type { BossPlate } from './plate';

// THE GANG'S PLATE: three faces beside the meter. They take the beating the meter counts: a black eye, a swollen one, and
// then out cold. Drawn, no picture file.

const INK = '#140907', GANG = '#84d20f';
type Who = 'lash' | 'torch' | 'brute';
/** 0 spoiling for it, 1 bruised, 2 battered, 3 out. */
export type Hurt = 0 | 1 | 2 | 3;
const FUR: Record<Who, { coat: string; deep: string; pale: string; ear: string; iris: string; brow: string }> = {
  lash: { coat: '#7d8fb4', deep: '#526186', pale: '#b6c2dc', ear: '#c78fa6', iris: '#f4315c', brow: '#a3163a' },
  torch: { coat: '#a89a92', deep: '#75665f', pale: '#ddd2c6', ear: '#d39a8c', iris: '#ff9d1e', brow: '#3a2b28' },
  brute: { coat: '#79727a', deep: '#4b454d', pale: '#c5bbb5', ear: '#a8767a', iris: '#ffc21f', brow: '#33181a' },
};
type C = CanvasRenderingContext2D;
type P = readonly [number, number];

/** A round thing with fur on it. */
function shag(c: C, x: number, y: number, rx: number, ry: number, n: number, deep: number, turn = 0): void {
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2 + turn, b = a - Math.PI / n, k = 1 + deep * (i % 3 === 0 ? 1.5 : 1);
    if (!i) c.moveTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
    else c.quadraticCurveTo(x + Math.cos(b) * rx * (1 - deep), y + Math.sin(b) * ry * (1 - deep), x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k);
  }
  c.closePath();
}
function shape(c: C, points: readonly P[], fill: string | null, line = true): void {
  c.beginPath(); for (const [i, [x, y]] of points.entries()) if (i) c.lineTo(x, y); else c.moveTo(x, y); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); } if (line) c.stroke();
}
const oval = (c: C, x: number, y: number, rx: number, ry: number, fill: string | null, line = true): void => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (line) c.stroke(); };

function head(c: C, who: Who, x: number, y: number, r: number, hurt: Hurt, raging: boolean): void {
  const f = FUR[who], out = hurt === 3;
  c.save(); c.translate(x, y); c.scale(r, r); if (out) c.rotate(who === 'torch' ? .2 : -.16);
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = .1;
  // Ears; Lash has lost a piece of one.
  for (const s of [-1, 1]) {
    c.fillStyle = f.coat; shag(c, s * .98, -.52, .5, .52, 11, .09, s); c.fill(); c.stroke();
    shag(c, s * 1, -.47, .27, .3, 9, .1, s); c.fillStyle = f.ear; c.fill();
    if (who === 'lash' && s < 0) shape(c, [[-1.62, -.62], [-1.12, -.66], [-1.5, -.3]], INK, false);
    if (who === 'lash' && s > 0) { c.lineWidth = .16; c.beginPath(); c.arc(1.32, -.06, .15, 0, 7); c.stroke(); c.strokeStyle = '#ffc83a'; c.lineWidth = .075; c.stroke(); c.strokeStyle = INK; c.lineWidth = .1; }
  }
  if (who === 'lash') for (let i = -3; i <= 3; i++) { const a = i * .23, l = 1.72 - Math.abs(i) * .09, w = .15; shape(c, [[Math.sin(a - w) * .8, -Math.cos(a - w) * .8], [Math.sin(a) * l, -Math.cos(a) * l], [Math.sin(a + w) * .8, -Math.cos(a + w) * .8]], i % 2 ? '#d61f4c' : '#f2436a'); }
  if (who === 'brute') shape(c, [[-.62, .55], [-.5, 1.12], [-.3, .98], [-.12, 1.3], [.06, 1.04], [.26, 1.26], [.4, .98], [.56, 1.08], [.64, .55]], '#6a3b22');
  // The head, lit from above.
  const skin = c.createLinearGradient(0, -.9, 0, .95); skin.addColorStop(0, f.coat); skin.addColorStop(.55, f.coat); skin.addColorStop(1, f.deep);
  c.fillStyle = skin; shag(c, 0, .02, 1.02, .93, 26, .035); c.fill(); c.stroke();
  oval(c, 0, .47, .56, .36, f.pale, false);
  // A mouth full of teeth, or a tongue.
  if (out) { shape(c, [[-.3, .6], [.3, .6], [.24, .76], [-.24, .76]], '#4a1620'); c.beginPath(); c.moveTo(.02, .68); c.quadraticCurveTo(.0, 1.1, .2, 1.06); c.quadraticCurveTo(.38, 1.02, .3, .68); c.closePath(); c.fillStyle = '#ee7f92'; c.fill(); c.stroke(); }
  else {
    c.beginPath(); c.moveTo(-.46, .52); c.quadraticCurveTo(0, .66, .46, .52); c.quadraticCurveTo(.36, .9, 0, .86); c.quadraticCurveTo(-.36, .9, -.46, .52); c.closePath(); c.fillStyle = '#3d0f18'; c.fill(); c.stroke();
    c.lineWidth = .045; for (const [i, tx] of [-.3, -.13, .05, .22].entries()) if (!(hurt >= 1 && i === 2) && !(hurt >= 2 && i === 1)) shape(c, [[tx, .585], [tx + .13, .59], [tx + .065, .73]], '#fff3dc'); c.lineWidth = .1;
    if (who === 'brute') for (const s of [-1, 1]) if (!(hurt >= 2 && s > 0)) shape(c, [[s * .4, .76], [s * .54, .34], [s * .26, .7]], '#fff0cf');
  }
  // Eyes.
  const patch = who === 'lash';
  for (const s of [-1, 1]) {
    const ex = s * .42, ey = -.1;
    if (patch && s > 0) continue;
    const shut = hurt >= 2 && s < 0, black = hurt >= 1 && s < 0;
    if (black) { c.globalAlpha = .75; oval(c, ex, ey + .03, .3, .27, '#5a2b63', false); c.globalAlpha = 1; }
    if (out) { c.lineWidth = .13; c.beginPath(); c.moveTo(ex - .15, ey - .14); c.lineTo(ex + .15, ey + .14); c.moveTo(ex + .15, ey - .14); c.lineTo(ex - .15, ey + .14); c.stroke(); c.lineWidth = .1; continue; }
    if (shut) { oval(c, ex, ey + .02, .23, .19, '#8a5686'); c.beginPath(); c.moveTo(ex - .2, ey + .06); c.quadraticCurveTo(ex, ey + .13, ex + .2, ey + .01); c.stroke(); continue; }
    c.save(); c.beginPath(); c.ellipse(ex, ey, .21, .19, 0, 0, Math.PI * 2); c.save(); c.clip();
    c.fillStyle = raging ? '#ffd9b0' : '#fff2cf'; c.fillRect(ex - .3, ey - .3, .6, .6); oval(c, ex - s * .03, ey + .03, .115, .115, raging ? '#ff3b1e' : f.iris, false); oval(c, ex - s * .03, ey + .03, .05, .05, INK, false);
    // (the lid comes down to the nose)
    shape(c, [[ex - .3, ey - .3], [ex + .3, ey - .3], [ex + .3, ey + (s < 0 ? .06 : -.16)], [ex - .3, ey + (s < 0 ? -.16 : .06)]], f.deep, false); c.restore(); c.lineWidth = .075; c.stroke(); c.restore();
  }
  for (const s of [-1, 1]) { if (patch && s > 0) continue; const up = out ? -.12 : 0, tilt = out ? -.16 : 1; shape(c, [[s * .1, -.14 + up], [s * .4, -.32 * tilt + (out ? -.3 : 0) + up], [s * .78, -.56 * tilt + (out ? -.36 : 0) + up], [s * .7, -.36 * tilt + (out ? -.22 : 0) + up], [s * .42, -.15 * tilt + (out ? -.14 : 0) + up]], f.brow, false); }
  if (patch) { c.lineWidth = .13; c.beginPath(); c.moveTo(-.72, -.7); c.lineTo(.98, .06); c.stroke(); c.lineWidth = .1; shape(c, [[.16, -.3], [.7, -.28], [.72, .02], [.46, .2], [.2, .04]], '#221a22'); }
  // The nose.
  c.beginPath(); c.moveTo(-.12, -.16); c.bezierCurveTo(-.3, .1, -.3, .46, 0, .46); c.bezierCurveTo(.3, .46, .3, .1, .12, -.16); c.closePath(); c.fillStyle = '#1b1519'; c.fill(); c.stroke();
  c.globalAlpha = .8; oval(c, -.07, .04, .05, .12, '#7a727f', false); c.globalAlpha = 1;
  if (who === 'brute') { c.lineWidth = .17; c.beginPath(); c.arc(0, .45, .14, -.35, Math.PI + .35); c.stroke(); c.lineWidth = .085; c.strokeStyle = '#ffc83a'; c.stroke(); c.strokeStyle = INK; c.lineWidth = .1; }
  // What they wear on their heads.
  if (who === 'brute') {
    shape(c, [[.86, -.42], [1.42, -.3], [1.5, .06], [1.18, -.06], [1.16, .22], [.86, -.18]], '#3f7a16');
    c.beginPath(); c.moveTo(-1.01, -.27); c.bezierCurveTo(-1, -1.22, 1, -1.22, 1.01, -.27); c.quadraticCurveTo(.5, -.5, 0, -.5); c.quadraticCurveTo(-.5, -.5, -1.01, -.27); c.closePath(); const rag = c.createLinearGradient(0, -1, 0, -.3); rag.addColorStop(0, '#76bd22'); rag.addColorStop(1, '#3f7a16'); c.fillStyle = rag; c.fill(); c.stroke();
    for (const [px, py] of [[-.62, -.6], [-.3, -.78], [.02, -.64], [.34, -.8], [.64, -.58], [0, -.9]] as const) oval(c, px, py, .06, .05, '#fff0dc', false);
  } else if (who === 'torch') {
    c.beginPath(); c.moveTo(-1, -.22); c.bezierCurveTo(-1.06, -1.24, 1.06, -1.24, 1, -.22); c.quadraticCurveTo(0, -.56, -1, -.22); c.closePath(); const shell = c.createLinearGradient(0, -1.05, 0, -.3); shell.addColorStop(0, '#5b2a24'); shell.addColorStop(1, '#3a1a1c'); c.fillStyle = shell; c.fill(); c.stroke();
    c.save(); c.clip(); shape(c, [[-1, -.2], [-.86, -.86], [-.66, -.6], [-.44, -1.02], [-.22, -.68], [0, -1.08], [.22, -.68], [.44, -1.02], [.66, -.6], [.86, -.86], [1, -.2]], '#ff8a1c', false); shape(c, [[-1, -.2], [-.8, -.62], [-.6, -.46], [-.42, -.76], [-.2, -.5], [0, -.8], [.2, -.5], [.42, -.76], [.6, -.46], [.8, -.62], [1, -.2]], '#ffd34d', false); c.restore(); c.stroke();
    c.lineWidth = .22; c.beginPath(); c.moveTo(-.98, -.38); c.quadraticCurveTo(0, -.72, .98, -.38); c.stroke(); c.lineWidth = .1;
    for (const s of [-1, 1]) { oval(c, s * .3, -.56, .25, .2, '#b9a06a'); oval(c, s * .3, -.56, .15, .12, hurt >= 2 && s > 0 ? '#39424c' : '#a9d3d6', false); if (hurt >= 2 && s > 0) { c.lineWidth = .04; c.strokeStyle = '#dfe9ea'; c.beginPath(); c.moveTo(.17, -.62); c.lineTo(.26, -.6); c.lineTo(.27, -.53); c.lineTo(.36, -.52); c.lineTo(.41, -.46); c.moveTo(.27, -.53); c.lineTo(.22, -.47); c.stroke(); c.strokeStyle = INK; c.lineWidth = .1; } }
  }
  if (who === 'brute') for (const s of [-1, 1]) { // (dark glasses, pushed up)
    c.lineWidth = .06; c.beginPath(); c.moveTo(s * .52, -.66); c.lineTo(s * .96, -.5); c.stroke(); c.save(); c.translate(s * .3, -.66); c.rotate(s * .12); oval(c, 0, 0, .27, .15, '#17131a'); c.globalAlpha = .55; oval(c, -.08, -.05, .09, .035, '#d9d3e6', false); c.restore(); c.lineWidth = .1;
  }
  // A plaster, once there is something to put it on.
  if (hurt >= 1) { c.save(); c.translate(.6, .3); c.rotate(-.6); c.lineWidth = .06; c.beginPath(); c.roundRect(-.24, -.08, .48, .16, .07); c.fillStyle = '#f2c79a'; c.fill(); c.stroke(); oval(c, 0, 0, .06, .05, '#d99f70', false); c.restore(); }
  if (hurt >= 2 && who === 'brute') { oval(c, .3, -1.02, .24, .22, '#e8808a'); oval(c, .24, -1.08, .07, .05, '#ffd9d4', false); }
  c.restore();
}

export interface GangHurt { l: Hurt; r: Hurt; b: Hurt; }

/** The three of them, for the boss meter's end. */
export class GangPlate implements BossPlate {
  readonly name = 'The Utu Boys';
  readonly wide = 1.42;
  readonly rounds = [4, 3, 3];
  constructor(private readonly hurt: Readonly<GangHurt>) {}
  /** (the big one is beside himself once he is on his own) */
  private get raging(): boolean { return this.hurt.l === 3 && this.hurt.r === 3; }
  get state(): string { const { l, r, b } = this.hurt; return `${l}${r}${b}`; }
  paint(size: number): HTMLCanvasElement {
    const { l, r, b } = this.hurt, canvas = document.createElement('canvas');
    canvas.width = Math.round(size * this.wide); canvas.height = size;
    const c = canvas.getContext('2d');
    if (!c) return canvas;
    c.save(); c.scale(size / 100, size / 100);
    // A round of black leather with the gang's colour sewn round it, like everything else they wear.
    const disc = c.createRadialGradient(71, 38, 4, 71, 52, 48); disc.addColorStop(0, '#6a5560'); disc.addColorStop(.6, '#3a2c35'); disc.addColorStop(1, '#1d161b');
    c.beginPath(); c.arc(71, 51, 45, 0, Math.PI * 2); c.fillStyle = disc; c.fill(); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5.6; c.strokeStyle = GANG; c.stroke();
    c.lineWidth = 1.1; c.strokeStyle = '#2a5a0d'; c.setLineDash([3.2, 2.4]); c.stroke(); c.setLineDash([]);
    head(c, 'brute', 71, 47, 30, b, this.raging && b < 3);
    head(c, 'lash', 27, 71, 19.5, l, false); head(c, 'torch', 115, 71, 19.5, r, false);
    c.restore();
    return canvas;
  }
}
