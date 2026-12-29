import { getRooAppearance } from '../roo-type/settings';
import type { BossMeter, Impact } from './meter';
import type { BossCast } from './plate';

type Pen = CanvasRenderingContext2D;
const ink = '#200f1d';
const unit = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => unit(t) ** 2 * (3 - 2 * unit(t));
const pulse = (t: number, start: number, end: number) => t <= start || t >= end ? 0 : Math.sin(Math.PI * (t - start) / (end - start));
const TAU = Math.PI * 2;

/** How a portrait stands before the bar. `span`: the first bevel starts here, just behind the cheek. `lean`: how far it moves
 * for the last pip. `glint`: what shines on the first cel of its sheet, from the middle. */
interface Stand { span: number; size: number; x: number; lean: number; glint?: readonly [number, number]; }
// Keep every cut on a last panel that breaks in parts visible. Petra loses width as
// the locks disappear, so her final pose leans back into the bevel.
const stands: Record<BossCast['id'], Stand> = {
  luke: { span: 109, size: 130, x: 61, lean: -7, glint: [13, -26] },
  petra: { span: 107, size: 124, x: 61, lean: 3, glint: [-12, -1] },
  // (off his grin, at the end of it that is up)
  hank: { span: 112, size: 130, x: 61, lean: 3, glint: [33, 8] },
  utu: { span: 120, size: 133, x: 64, lean: 0 },
  tide: { span: 111, size: 130, x: 61, lean: 0, glint: [-18, 4] },
};
export const portraitWidth = (meter: BossMeter) => stands[meter.plate.cast.id].span;
/** In how many parts the last pip goes: Luke's is a volley of three rocks, King Tide's five bounces on his belly. */
const parts = ({ id }: BossCast) => id === 'luke' ? 3 : id === 'tide' ? 5 : 1;

function surface(w: number, h: number): Pen {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w); canvas.height = Math.ceil(h);
  return canvas.getContext('2d')!;
}

/** A hand-timed four-point flash. */
function glint(c: Pen, x: number, y: number, r: number, angle = 0): void {
  if (r <= .1) return;
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(r * .78, r);
  c.beginPath(); c.moveTo(0, -1);
  for (let i = 0; i < 4; i++) {
    c.bezierCurveTo(.105, -.13, .105, -.13, 1, 0);
    c.rotate(Math.PI / 2);
  }
  c.fillStyle = '#fffce3'; c.fill();
  c.restore();
}

/** Gold stars make a turn and a half over the brow before the knockout holds. */
function stars(c: Pen, x: number, y: number, size: number, age: number): void {
  const t = (age - .3) / 1.45;
  if (t <= 0 || t >= 1) return;
  const scale = size * .082 * ease(t * 6) * ease((1 - t) * 4);
  for (let i = 0; i < 3; i++) {
    const a = TAU * (i / 3 + 2 * t - .5 * t * t), depth = Math.sin(a);
    const r = scale * (.94 + .18 * depth);
    if (r < .5) continue;
    c.save();
    c.translate(x + size * .39 * Math.cos(a), y - size * (.38 - depth * .064));
    c.rotate(.38 * Math.sin(2 * a));
    c.beginPath();
    for (let n = 0; n < 5; n++) {
      c.lineTo(0, -r); c.lineTo(.29 * r, -.4 * r); c.rotate(TAU / 5);
    }
    c.closePath();
    c.lineJoin = 'round'; c.lineWidth = r * .32; c.strokeStyle = ink; c.stroke();
    const gold = c.createLinearGradient(0, -r, 0, r);
    gold.addColorStop(0, '#ffffba'); gold.addColorStop(.43, '#ffdf20'); gold.addColorStop(1, '#ff6314');
    c.fillStyle = gold; c.fill();
    c.restore();
  }
}

function face(c: Pen, meter: BossMeter, motion: boolean, shine: number): void {
  const { plate, time, tired, changed, lastHit } = meter, art = plate.portraits;
  if (!art?.naturalWidth) return;
  const { id } = plate.cast, stand = stands[id], { size } = stand, cel = meter.portrait(motion);
  const out = meter.down, age = motion ? time - lastHit : Infinity;
  const t = motion ? meter.breath : 0;
  // Hank is thrown before he is out. His last drawing starts the clock again.
  const since = id === 'hank' && motion ? time - changed : age;
  const settle = ease((since - .28) / .34);
  const breathe = Math.sin(t) * (out ? 1 - settle : 1);
  // Crunch on contact, spring clear, compress for the change of drawing, then settle.
  const crush = .145 * pulse(age, -.03, .11) - .105 * pulse(age, .11, .23) + .11 * pulse(age, .23, .38)
    - .065 * pulse(age, .38, .55) + .022 * pulse(age, .55, .68);
  const pop = pulse(age, 0, .36);
  const idle = .035 * Math.sin(t * .51) - (tired || out ? .055 : 0);
  const tilt = out ? idle + (.16 - idle) * settle : idle;
  const jab = -.15 * pulse(age, -.01, .19) + .08 * pulse(age, .19, .42);
  const finale = out ? 1 - settle : meter.health <= 1 ? (motion ? ease((time - changed) / .26) : 1) : 0;
  const x = stand.x + stand.lean * finale;
  const y = 65;
  const change = motion && changed > lastHit ? pulse(time - changed, 0, .38) : 0;
  const swell = 1 + .065 * pop + .075 * change;
  // He laughs with his whole head, and flaps like washing.
  const antic = motion ? meter.antic : null;
  const hop = antic === 'laugh' ? Math.abs(Math.sin(time * 10.5)) : 0;
  const flap = antic === 'flutter' ? .055 * Math.sin(time * 8.3) + .03 * Math.sin(time * 19.1) : 0;
  c.save();
  c.translate(x - 3 * pop + 40 * flap, y + 2.2 * breathe - 4 * pop - 3.6 * hop + (out ? 5 * settle : 0));
  c.rotate(tilt + jab + flap - .035 * hop);
  c.scale(swell * (1 + crush - .011 * breathe - .02 * hop + .3 * flap), swell * (1 - crush + .02 * breathe + .034 * hop - .3 * flap));
  c.save();
  const pixel = c.getTransform().a;
  c.shadowColor = '#12081bba'; c.shadowBlur = 3 * pixel; c.shadowOffsetY = 3 * pixel;
  // Luke's ninth drawing makes his sheet square. The old four-column
  // sheet can still be cached on a tab that was open during deployment.
  const cols = art.naturalWidth === art.naturalHeight ? 3 : 4;
  const src = art.naturalWidth / cols;
  const frame = Math.min(cel, cols * art.naturalHeight / src - 1);
  c.drawImage(art, frame % cols * src, Math.floor(frame / cols) * src, src, src, -size / 2, -size / 2, size, size);
  c.restore();
  if (stand.glint && cel === 0 && shine && age > .8) {
    const p = (time + .42) % 6.7;
    glint(c, ...stand.glint, 6 * shine * pulse(p, 1.64, 2.04), p * 2.1);
  }
  c.restore();
  if (out) stars(c, x, y, size, since);
}

/** Five adjacent panels cut from the complete painting, seam centre to seam centre. */
const pitch = 180, height = 216;
const bands = new WeakMap<HTMLImageElement, { layer: Pen; join: HTMLCanvasElement; end: number }>();

/** Carry the painted face through a join, leaving a short cut in each bevel. */
function paintJoin(art: HTMLImageElement): HTMLCanvasElement {
  const c = surface(140, height);
  c.translate(70, 0);
  c.clip(new Path2D('M-70 29 H-12 L-3 43 L0 61 L3 43 L12 29 H70 V184 H12 L3 171 L0 153 L-3 171 L-12 184 H-70 Z'));
  // Keep the grain and the colour ramp at their original height. Feather the
  // sides well beyond the ink so there's no vertical edge to the new paint.
  c.drawImage(art, -pitch / 2, 0);
  const fade = c.createLinearGradient(-70, 0, 70, 0);
  fade.addColorStop(0, '#0000'); fade.addColorStop(.38, '#000');
  fade.addColorStop(.62, '#000'); fade.addColorStop(1, '#0000');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = fade; c.fillRect(-70, 0, 140, height);
  c.globalCompositeOperation = 'source-atop';
  c.strokeStyle = '#ffca54ce'; c.lineWidth = 2;
  c.stroke(new Path2D('M12 29 L3 43 L0 61 M12 184 L3 171 L0 153'));
  return c.canvas;
}

/** Assemble at native resolution. Scaling a single strip keeps the joins
 * continuous even when a hit moves the HUD through a fractional pixel. */
function band(meter: BossMeter, end: number): HTMLCanvasElement | null {
  const { plate: { gauge: art, cast }, maxHealth: count } = meter;
  if (!art?.naturalWidth) return null;
  let cached = bands.get(art);
  if (!cached) {
    cached = { layer: surface(count * pitch, height), join: paintJoin(art), end: -1 };
    bands.set(art, cached);
  }
  const { layer, join } = cached;
  if (cached.end === end) return layer.canvas;
  // Only join live neighbours. Every newly exposed end and detached shard
  // keeps its original inked side. The intro reveal just crops this strip.
  cached.end = end;
  layer.clearRect(0, 0, layer.canvas.width, height);
  for (let x = 0; x < layer.canvas.width; x += art.naturalWidth) layer.drawImage(art, x, 0);
  for (let i = 1; i < end; i++) layer.drawImage(join, i * pitch - join.width / 2, 0);
  const n = parts(cast);
  if (end === 1 && n > 1) {
    // The last blows share one panel. Borrow just the two tips of a join, three quarters
    // as wide between three of them, so the centre still reads as one face.
    const depth = 63, wide = 72 / n;
    for (let i = 1; i < n; i++) {
      const x = pitch * i / n;
      for (const y of [0, height - depth]) {
        layer.clearRect(x - wide / 2, y, wide, depth);
        layer.drawImage(art, pitch - 16, y, 32, depth, x - wide / 2, y, wide, depth);
        layer.drawImage(join, join.width / 2 - 16, y, 32, depth, x - wide / 2, y, wide, depth);
      }
    }
  }
  // Temper the highlight at the fold. At play size the top facet is only
  // four pixels tall and a row of bright edges can merge into a stripe.
  layer.save();
  layer.globalCompositeOperation = 'source-atop';
  const shade = layer.createLinearGradient(0, 24, 0, 32);
  shade.addColorStop(0, '#81391100'); shade.addColorStop(.6, '#81391120'); shade.addColorStop(1, '#81391100');
  layer.fillStyle = shade; layer.fillRect(0, 24, layer.canvas.width, 8);
  layer.restore();
  return layer.canvas;
}

interface Chip {
  /** Pivot in tile space, launch velocity and final turn. */
  x: number; y: number; vx: number; vy: number; spin: number;
  /** Trace the broken edge first, then follow the painted outer bevel home. */
  cut: number; edge: number[];
}

// The four cuts meet at (.43, .49). Adjacent chips retrace the same contour.
const whole: Chip[] = [
  { x: .25, y: .26, vx: -22, vy: -154, spin: -3.5, cut: 5,
    edge: [.58,0, .54,.21, .4,.28, .43,.49, 0,.65, 0,.07, .09,0] },
  { x: .74, y: .18, vx: 64, vy: -110, spin: 6, cut: 6,
    edge: [1,.31, .69,.44, .43,.49, .4,.28, .54,.21, .58,0, .91,0, 1,.07] },
  { x: .72, y: .67, vx: 38, vy: -13, spin: -3, cut: 6,
    edge: [.57,1, .61,.84, .42,.70, .43,.49, .69,.44, 1,.31, 1,.93, .89,1] },
  { x: .26, y: .78, vx: -42, vy: -33, spin: 4.8, cut: 5,
    edge: [0,.65, .43,.49, .42,.70, .61,.84, .57,1, .11,1, 0,.93] },
];
const third: Chip[] = [
  { x: .5, y: .21, vx: 42, vy: -146, spin: 5, cut: 4, edge: [1,.37, .37,.52, .31,.48, 0,.53, 0,0, 1,0] },
  { x: .5, y: .73, vx: 58, vy: -28, spin: -5, cut: 4, edge: [0,.53, .31,.48, .37,.52, 1,.37, 1,1, 0,1] },
];

/** Each shard carries its own part of the painted bevel with it. */
function split(c: Pen, image: HTMLCanvasElement | null, loss: Impact, age: number, w: number, h: number): void {
  const start = loss.to * w, width = (loss.from - loss.to) * w;
  const heat = 1 - ease((age - .04) / .14);
  if (age <= .075) {
    // Flash inside the inked edge of the panel and its smaller notches.
    c.save(); c.globalCompositeOperation = 'source-atop';
    c.translate(start, 0); c.scale(w / pitch, h / height);
    const span = pitch * (loss.from - loss.to);
    c.fillStyle = '#fff0bd'; c.globalAlpha *= .7 * heat;
    c.fill(new Path2D(`M4 20 L18 7 H${span - 18} L${span - 4} 20 V196 L${span - 18} 209 H18 L4 196 Z`));
    c.restore();
  }
  const p = unit((age - .075) / .53);
  if (p > 0 && p < 1) {
    const k = 1 - ease((p - .34) / .66);
    for (const { x, y, vx, vy, spin, cut, edge } of width < w * .5 ? third : whole) {
      const cx = start + width * x, cy = h * y;
      const shape = new Path2D(), rim = new Path2D();
      for (let n = 0; n < edge.length; n += 2) {
        const u = start + width * edge[n], v = h * edge[n + 1];
        shape.lineTo(u, v);
        if (n < cut * 2) rim.lineTo(u, v);
      }
      shape.closePath();
      c.save();
      c.translate(cx + vx * p, cy + vy * p + 116 * p * p);
      c.rotate(p * spin); c.scale(k, k); c.translate(-cx, -cy);
      // The dark underside stays below the spinning face in screen space.
      c.save();
      c.translate(2.4 * Math.sin(p * spin), 2.4 * Math.cos(p * spin));
      c.lineWidth = 1.8; c.lineJoin = 'round'; c.strokeStyle = '#3e1717'; c.stroke(shape);
      c.fillStyle = '#81211b'; c.fill(shape);
      c.restore();
      c.strokeStyle = '#5c240f'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke(shape);
      c.clip(shape);
      if (image) c.drawImage(image, pitch * loss.pip, 0, pitch, height, 0, 0, w, h);
      else { c.fillStyle = '#ff8500'; c.fill(shape); }
      c.strokeStyle = '#ffdc84'; c.lineWidth = 2.2; c.stroke(rim);
      c.globalAlpha *= heat; c.fillStyle = '#fffde0'; c.fill(shape);
      c.restore();
    }
  }
  const mid = start + width * .5;
  const flash = pulse(age, 0, .21);
  if (flash) {
    c.save(); c.translate(mid, h / 2); c.rotate(.4 + age * 1.6);
    c.scale(flash, flash);
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      c.lineTo(i % 2 ? 24 : 36, 0);
      c.lineTo(10, 4); c.rotate(TAU / 8);
    }
    c.closePath();
    c.lineJoin = 'round'; c.fillStyle = '#ffefba'; c.strokeStyle = '#e79220'; c.lineWidth = 3;
    c.stroke(); c.fill(); c.restore();
  }
  for (let j = 0; j < 6; j++) {
    const a = j * TAU / 6 + loss.pip, distance = (j % 2 ? 38 : 56) * (1 - (1 - p) ** 3);
    glint(c, mid + Math.cos(a) * distance, h / 2 + Math.sin(a) * distance + 26 * p * p,
      (j % 2 ? 5 : 8) * pulse(p, 0, .9), p * 3 + a);
  }
}

/** Only the exposed end changes length. Shared edges stay welded even
 * through the entrance, the return wave and the last-panel pulse. */
function track(c: Pen, meter: BossMeter, width: number, motion: boolean, shine: number): void {
  const { plate, health, time, maxHealth: count } = meter;
  const pip = width / count, h = pip * height / pitch;
  const age = motion ? time - meter.lastHit : Infinity;
  const hit = motion ? meter.impacts[meter.impacts.length - 1] : undefined;
  const displayed = hit && age <= .075 ? hit.pip + hit.from : health;
  const painted = band(meter, Math.ceil(displayed));
  const fill = displayed * (motion && meter.intro ? ease(time / .47) : 1);
  const volleying = parts(plate.cast) > 1 && displayed > 0 && displayed <= 1;
  const panels = volleying ? 1 : fill;
  const end = fill * pip;

  c.translate(0, -h / 2);
  if (end > .1) {
    if (painted) c.drawImage(painted, 0, 0, pitch * panels, height, 0, 0, panels * pip, h);
    else { c.fillStyle = '#ed8625'; c.fillRect(0, 0, panels * pip, h); }
    // Keep both the idle light and the reflected impact inside the corner cuts.
    c.save(); c.globalCompositeOperation = 'source-atop';
    if (volleying && fill < 1) {
      c.fillStyle = '#2c0e21c9';
      c.fillRect(end, 0, pip - end, h);
    }
    if (motion && health <= 1) {
      c.fillStyle = '#ffd485'; c.globalAlpha = .065 + .06 * Math.sin(time * 7);
      c.fillRect(0, 0, end, h); c.globalAlpha = 1;
    }
    if (age < .6 || shine) {
      const sweep = ((time + .03) % 6.7 - 1.72) / 1.48;
      const wave = age < .6;
      const x = wave ? end + 65 - 900 * age : width * sweep;
      if (x > -56 && x < end + 56) {
        const light = c.createLinearGradient(x - 56, 0, x + 56, 0);
        light.addColorStop(0, '#fff9b800'); light.addColorStop(.5, '#fff9b8'); light.addColorStop(1, '#fff9b800');
        c.globalAlpha = wave ? .32 * pulse(age, .04, .6) : shine * .085;
        c.fillStyle = light; c.fillRect(0, 0, end, h); c.globalAlpha = 1;
      }
    }
    c.restore();
  }
  if (motion) for (const loss of meter.impacts) {
    c.save(); c.translate(loss.pip * pip, 0);
    split(c, painted, loss, time - loss.at, pip, h); c.restore();
  }
}

export function paintMeter(c: Pen, meter: BossMeter, width: number, motion: boolean): void {
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const { time, lastHit } = meter;
  const { shimmer, lightStrength } = getRooAppearance();
  const shine = motion && shimmer ? lightStrength : 0;
  const age = motion ? time - lastHit : Infinity;
  const left = portraitWidth(meter);
  const thud = pulse(age, -.01, .15) - .5 * pulse(age, .15, .32);
  c.save();
  c.translate(left - 3 * thud, 65 + 2 * thud);
  track(c, meter, width - left, motion, shine);
  c.restore();
  face(c, meter, motion, shine);
}
