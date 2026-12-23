import { campaignLevelById } from '../campaign';

/** Who a fight is with, as the health bar has it: a name, a face, and how its pips fall into rounds. */
export interface BossPlate {
  /** In English: the bar puts it in the player's language. */
  readonly name: string;
  /** The face, on a medallion, drawn once at this size. */
  paint(size: number): HTMLCanvasElement;
  /** How wide the picture is, in its own heights (1, if it does not say). */
  readonly wide?: number;
  /** Changes whenever the picture does, and has it drawn again. */
  readonly state?: string;
  /** Pips to a round, first round first. What is over goes with the last. */
  readonly rounds: readonly number[];
}

function medallion(size: number, colours: readonly [string, string, string], draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  c.save(); c.scale(size / 100, size / 100);
  const disc = c.createRadialGradient(50, 44, 8, 50, 50, 50);
  disc.addColorStop(0, colours[0]); disc.addColorStop(0.6, colours[1]); disc.addColorStop(1, colours[2]);
  c.fillStyle = disc; c.beginPath(); c.arc(50, 50, 47, 0, Math.PI * 2); c.fill();
  c.lineWidth = 4; c.strokeStyle = '#15181b'; c.stroke();
  c.save(); c.beginPath(); c.arc(50, 50, 45, 0, Math.PI * 2); c.clip();
  c.strokeStyle = '#15181b'; c.lineWidth = 1.6; c.lineJoin = 'round';
  draw(c);
  c.restore(); c.restore();
  return canvas;
}

/** The titan's face, drawn once in the greybox's own greys: a block skull, a brow shelf over two
 * amber eyes, a jaw with tusks. No image file. */
export const CHIEF_PLATE: BossPlate = {
  get name() { return campaignLevelById('caldera-vert')?.name ?? 'High Chief Uga Ha ku'; },
  rounds: [3, 3, 3],
  paint: size => medallion(size, ['#c9d2da', '#79838c', '#2b3036'], c => {
    const block = (x: number, y: number, w: number, h: number, fill: string): void => {
      c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 3); c.fill(); c.stroke();
    };
    // Crown, temples and skull.
    block(31, 10, 38, 14, '#4b545c');
    block(13, 32, 10, 26, '#4b545c'); block(77, 32, 10, 26, '#4b545c');
    block(20, 18, 60, 50, '#5f6973');
    // The face: a flat mask under a heavy brow.
    block(24, 46, 52, 22, '#6e7882');
    block(17, 36, 66, 11, '#3c444b');
    block(45, 44, 10, 16, '#4b545c');
    // Eyes in the hollow under the brow.
    for (const side of [-1, 1]) {
      const ex = 50 + side * 14, ey = 51;
      const eye = c.createRadialGradient(ex, ey, 0.5, ex, ey, 8);
      eye.addColorStop(0, '#fff6d8'); eye.addColorStop(0.45, '#ffb04a'); eye.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = eye; c.beginPath(); c.ellipse(ex, ey, 8, 5.6, 0, 0, Math.PI * 2); c.fill();
    }
    // Jaw, teeth and tusks.
    block(27, 68, 46, 22, '#525b64');
    c.fillStyle = '#d3d7db';
    for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(34 + i * 8.4, 66, 5.4, 6, 1.2); c.fill(); c.stroke(); }
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(50 + side * 21, 74); c.lineTo(50 + side * 27, 60); c.lineTo(50 + side * 17, 70); c.closePath(); c.fill(); c.stroke();
    }
  }),
};

/** The gorgon as she would have herself drawn: the glasses, the mouth, the hoops, and the hair very much alive. And as she
 * would not, once they are off her nose. */
const gorgon = (glasses: boolean): BossPlate => ({
  name: 'Madame Petra Fye',
  rounds: [3, 3, 3, 1],
  paint: size => medallion(size, ['#e79ad2', '#7d3a86', '#2a1238'], c => {
    const shape = (fill: string, path: () => void, line = true): void => { c.beginPath(); path(); c.fillStyle = fill; c.fill(); if (line) c.stroke(); };
    // Nine of them, each with a mind of its own: a neck out from the crown, and a head on the end that looks at you.
    const snakes: readonly (readonly [number, number, number, number, number])[] = [
      [30, 42, 10, 44, 8], [70, 42, 90, 44, -8], [32, 34, 14, 26, 14], [68, 34, 86, 26, -14], [38, 28, 26, 11, 20], [62, 28, 74, 11, -20], [46, 25, 43, 8, 10], [55, 25, 59, 8, -10],
    ];
    c.lineCap = 'round';
    for (const [x0, y0, x1, y1, bow] of snakes) {
      const mx = (x0 + x1) / 2 + (y1 - y0) * bow * 0.02, my = (y0 + y1) / 2 + bow * 0.5;
      const stroke = (width: number, colour: string): void => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.lineWidth = width; c.strokeStyle = colour; c.stroke(); };
      stroke(10, '#15181b'); stroke(7, '#2c9b63'); stroke(1.8, '#f2c257');
      c.lineWidth = 1.6; c.strokeStyle = '#15181b';
      shape('#3fc27d', () => c.ellipse(x1, y1, 6.6, 5.2, Math.atan2(y1 - my, x1 - mx), 0, Math.PI * 2));
      for (const side of [-1, 1]) shape('#ffe36b', () => c.arc(x1 + side * 2.6, y1 - 0.6, 1.7, 0, Math.PI * 2), false);
    }
    // Hoops.
    for (const side of [-1, 1]) {
      c.beginPath(); c.arc(50 + side * 26, 70, 7.5, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = '#15181b'; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#f0b64a'; c.stroke();
    }
    c.lineWidth = 1.6; c.strokeStyle = '#15181b';
    // A long face that has never once been told no.
    shape('#8fdcb4', () => { c.moveTo(27, 42); c.bezierCurveTo(27, 22, 73, 22, 73, 42); c.bezierCurveTo(74, 62, 64, 78, 50, 92); c.bezierCurveTo(36, 78, 26, 62, 27, 42); c.closePath(); });
    shape('rgba(240,138,168,.75)', () => { c.ellipse(34, 63, 5, 4, 0, 0, Math.PI * 2); c.ellipse(66, 63, 5, 4, 0, 0, Math.PI * 2); }, false);
    // Cat's-eye glasses.
    if (glasses) for (const side of [-1, 1]) {
      const at = (x: number, y: number): [number, number] => [50 + side * x, y];
      shape('#f5efe4', () => { c.moveTo(...at(3, 46)); c.quadraticCurveTo(...at(16, 38), ...at(30, 34)); c.quadraticCurveTo(...at(28, 58), ...at(14, 59)); c.quadraticCurveTo(...at(4, 58), ...at(3, 46)); c.closePath(); });
      shape('#120f22', () => { c.moveTo(...at(6, 47)); c.quadraticCurveTo(...at(16, 42), ...at(25, 39)); c.quadraticCurveTo(...at(24, 55), ...at(14, 56)); c.quadraticCurveTo(...at(7, 55), ...at(6, 47)); c.closePath(); }, false);
      c.beginPath(); c.moveTo(...at(11, 52)); c.lineTo(...at(17, 44)); c.lineWidth = 1.8; c.strokeStyle = '#9b8be0'; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#15181b';
    }
    if (glasses) shape('#f5efe4', () => c.roundRect(46.5, 46, 7, 3.4, 1.5));
    // Or what they were for: a cat's own eyes, under a good deal of purple.
    else for (const side of [-1, 1]) {
      const at = (x: number, y: number): [number, number] => [50 + side * x, y];
      shape('#8b45b8', () => { c.moveTo(...at(3.5, 51)); c.quadraticCurveTo(...at(12, 35), ...at(29, 40)); c.quadraticCurveTo(...at(24, 50), ...at(14, 54)); c.closePath(); });
      shape('#fff3ae', () => { c.moveTo(...at(4.5, 52)); c.quadraticCurveTo(...at(13, 40.5), ...at(25.5, 46)); c.quadraticCurveTo(...at(18, 60), ...at(4.5, 52)); c.closePath(); });
      shape('#17122b', () => c.ellipse(...at(14.6, 49.8), 1.7, 4.7, 0, 0, Math.PI * 2), false);
      // (lashes, and a brow that has heard that one before)
      c.beginPath(); c.moveTo(...at(4.5, 52)); c.quadraticCurveTo(...at(13, 40.5), ...at(25.5, 46)); c.lineTo(...at(30, 42.5)); c.lineWidth = 2.8; c.stroke();
      c.beginPath(); c.moveTo(...at(5.5, 38.5)); c.quadraticCurveTo(...at(15, 26.5), ...at(28, 34)); c.lineWidth = 3; c.stroke(); c.lineWidth = 1.6;
    }
    // The nose, the mouth, the beauty spot.
    c.beginPath(); c.moveTo(50, 52); c.quadraticCurveTo(53.5, 64, 47.5, 66); c.stroke();
    shape('#d01f6d', () => { c.moveTo(40, 74); c.quadraticCurveTo(46, 68.5, 50, 71.5); c.quadraticCurveTo(54, 68.5, 60, 74); c.quadraticCurveTo(50, 84, 40, 74); c.closePath(); });
    c.beginPath(); c.moveTo(42, 74); c.quadraticCurveTo(50, 77, 58, 74); c.stroke();
    shape('#17122b', () => c.arc(61, 69, 1.3, 0, Math.PI * 2), false);
  }),
});
export const GORGON_PLATE = gorgon(true), GORGON_BARE_PLATE = gorgon(false);
