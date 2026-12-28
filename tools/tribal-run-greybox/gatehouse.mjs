// The first crossing and the last are the same building. Enter through the
// mouth as the shutters jump. Ride home across its brow between the horns.
import { Body, rad } from '../ripcord-river-greybox/kit.mjs';
import {
  frame,
  piece,
  trigger,
  roundel,
  ink,
  plum,
  bark,
  cedar,
  clay,
  flax,
  cream,
  jade,
  enamel,
  sun,
  mint,
} from './workshop.mjs';

export function gatehouse(c) {
  const s = 142,
    f = frame(c, s, 0, 0),
    { at, box } = f;
  const mask = new Body('The gate of the sleeping sun');
  // The underside of the road on his forehead is at 30 m. His collar
  // narrows the view behind the mouth but leaves the sky above his teeth.
  box(mask, 0, 21, 5, 57, 16, 20, enamel, { taper: 0.91 });
  box(mask, 0, 26.8, 3, 57, 4.6, 22, jade);
  box(mask, 0, 29.1, 4, 60, 1.7, 23, ink);
  box(mask, 0, 29.7, 4, 61, 0.8, 23.6, flax);
  box(mask, 0, 14.25, -2.9, 28, 2.1, 7.4, plum);
  box(mask, 0, 13.52, -3.7, 23, 0.9, 6.6, cedar);
  box(mask, 0, 17, -5.6, 4.9, 8.5, 5.9, jade, { taper: 0.4 });
  box(mask, 0, 15, -6, 6.4, 3, 6.6, enamel, { taper: 0.67 });
  box(mask, 0, 26, -6.7, 4.9, 4.9, 3.2, flax, { roll: 45 });
  box(mask, 0, 26, -6.96, 3.2, 3.2, 3.5, clay, { roll: 45 });
  for (const side of [-1, 1]) {
    box(mask, side * 18.7, 8, 4, 16, 38, 23, enamel, { taper: 0.91 });
    box(mask, side * 20.9, 6, -1.6, 14, 28, 13, jade, { taper: 0.92 });
    box(mask, side * 25, 12, 2.7, 7, 35, 21, ink);
    box(mask, side * 25, 10, -1.6, 6, 13, 14, cedar, { roll: side * -8 });
    box(mask, side * 18.8, 7, -6, 10, 2.5, 6, plum, { roll: side * 14 });
    for (let i = 0; i < 4; i++) {
      box(mask, side * (17.2 + 1.45 * i), 9 - i * 2.6, -8.55, 6.8, 1.25, 1.6, i % 2 ? mint : cream, { roll: -side * 22 });
    }
    // Cheek gongs. The little rays keep turning after the eyes are open.
    const ear = new Body('Halo · flywheel');
    const axle = at(side * 27, 19, -6.9);
    roundel(ear, f, side * 27, 19, -6.9, 7, [
      [1, 1.6, ink],
      [0.91, 0.35, cedar],
      [0.8, 0.6, clay],
      [0.61, 0.82, enamel],
      [0.43, 0.74, sun],
      [0.26, 0.22, cream],
    ]);
    for (let i = 0; i < 12; i++) {
      const a = i * 30;
      box(ear, side * 27 + Math.sin(rad(a)) * 6.8, 19 + Math.cos(rad(a)) * 6.8, -8.6, 0.96, 2.75, 1, flax, { roll: -a });
    }
    piece(c, 131, ear, { origin: axle, turning: { axis: [0, 0, 1], speed: side * 14 } });
    // A closed, solid tooth slides away from the centre, and the lid uncovers
    // a circular opening. The portal is deep enough to frame the next turn.
    const tooth = new Body('The sun yawns · ' + (side < 0 ? 'left' : 'right') + ' door');
    box(tooth, side * 5.5, 5.7, 8, 11, 14.6, 2.1, plum);
    for (let k = 0; k < 4; k++) {
      const i = side * (1.41 + 2.71 * k);
      box(tooth, i, 7, 6.78, 2.54, 11.75, 1.25, k % 2 ? cedar : bark);
      box(tooth, i, 10.4, 5.86, 2.37, 5.7 - (k % 2) * 1.5, 0.83, cream, { taper: 1.18 });
      box(tooth, i, 0.48, 5.86, 2.59, 3.7, 0.83, flax, { taper: 0.69 });
    }
    piece(c, s, tooth, {
      solid: true,
      cue: {
        ...trigger(c, 128, { len: 5 }),
        to: { move: [side * 12.25, 0, 0] },
        seconds: 0.55,
        ease: 'launch',
        quake: 0.21,
        dust: 2,
      },
    });
    const eye = side * 10.5;
    roundel(mask, f, eye, 20.2, -6.3, 6.52, [
      [1, 1.4, ink],
      [0.91, 0.4, clay],
      [0.77, 0.4, sun],
      [0.58, 0.26, cream],
    ]);
    roundel(mask, f, eye - side * 0.65, 19.86, -8.9, 2.68, [
      [1, 0.49, enamel],
      [0.68, 0.07, ink],
    ]);
    roundel(mask, f, eye - 1.42, 20.9, -9.48, 0.67, [[1, 0.2, cream]], 8);
    // An asymmetric double take, ten metres apart. The lowered lids read as
    // two long quiet slits in the first picture. Their backs become brows.
    for (const sign of [-1, 1]) {
      const b = new Body(sign > 0 ? 'Brow lifts' : 'Lower lid drops');
      box(b, eye, 20.2 + sign * 2.94, -10.36, 11.15, 5.86, 1.32, jade, { taper: sign > 0 ? 0.91 : 1.12 });
      box(b, eye, 20.2 + sign * 0.47, -11.2, 11.98, 0.88, 1.1, ink);
      if (sign > 0) {
        box(b, eye + side * 1.2, 22.9, -11.67, 14.52, 2.15, 1.4, plum, { roll: side * 12 });
        box(b, eye + side * 1.2, 23.9, -11.77, 14.4, 0.55, 1.65, flax, { roll: side * 12 });
      }
      piece(c, 109, b, {
        cue: {
          ...trigger(c, side < 0 ? 42 : 56),
          to: { move: [0, sign * 5.42, 0] },
          shake: 0.13,
          delay: 0.15,
          seconds: 0.46,
          ease: 'launch',
        },
      });
    }
    // Tangible cheeks at deck height. The path through the moving door
    // rejoins dry stone under the arch. No invisible lip across the way.
    c.object('wall', 'Jaw · cheek', 152, side * 11.75, -9, { s: [3.6, 22, 23], color: enamel, tex: 'solid' });
    for (let i = 0; i < 5; i++) {
      const x = side * (25.6 + i * 3.35),
        y = 25.1 - i * 0.21;
      box(mask, x, y, 5, 4.95, 7.8 - i * 0.83, 14, i % 2 ? jade : enamel, { roll: side * (7 + i * 7), taper: 0.75 });
    }
    // Crest at the far edge of the last crossing. Never put any of the
    // upright fins on the side which the approach camera looks through.
    for (let i = 0; i < 6; i++) {
      const x = side * (2.85 + i * 4.72),
        h = 16 - 1.6 * i,
        tilt = -side * (5 + i * 4);
      box(mask, x, 30 + h / 2, 10, 4.68, h + 0.9, 3.7, i % 2 ? cedar : clay, { taper: 0.64, roll: tilt });
      box(mask, x + side * 0.59, 30 + h * 0.63, 9.25, 2.5, h * 0.79, 2.71, flax, { roll: tilt });
    }
  }
  piece(c, 130, mask);
}
