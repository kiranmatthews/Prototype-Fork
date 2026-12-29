import { Body, n2, rad, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { frame, trigger, piece, beam, roundel, jade, cedar, clay, flax, ink, plum, enamel, cream } from './workshop.mjs';
import { C, sample } from './course.mjs';

// The two banks share the straight track through the cups. Gather the
// skater before the first pedal. Give the depth back on the answering
// curve, after the fast landing. The painted seam follows the guide.
export function guideWidth(s) {
  if (s > 1100)
    return sample([[1120, 4.8], [1129, 0.76], [1158, 0.84], [1175, 3.6], [1206, 5.55], [1224, 6.95]], s);
  if (s > 977) return sample([[977, 0.72], [994, 0.53], [1000, 0.53], [1014, 0.72]], s);
  return sample([[825, 8.75], [836, 7.15], [850, 5.9], [877, 3.42], [891, 3.71], [906, 3.45], [936, 0.72]], s);
}

// Keep the low point beyond the inside edge so a wide ollie still
// has a downslope to carry the board round. Give the outside an
// extra rise to turn a hard left carve back before it hits the guide.
const entryBank = u => 0.02 * u * u - 0.31 * u + 1.2 * smooth((-u - 0.5) / 3.5);
export const release = (s, u = 0) =>
  -18.8 - 0.2 * smooth((s - 837) / 9) +
  smooth((s - 837) / 7) * smooth((877 - s) / 7) * entryBank(u);
export const scoop = s => -18.5 + 2.5 * smooth((s - 903) / 19);
// The outer edge of the return is between the lens and the wheels.
// Keep the fall into the corner but ease it off towards that near rim.
const returnBank = u => u * (u < 0 ? 0.25 + 0.057 * u : 0.3 - 0.013 * u);
export const overlook = (s, u = 0) =>
  -15.26 + 2.26 * smooth((s - 1147) / 13) +
  smooth((s - 1163) / 8) * smooth((1210 - s) / 9) * returnBank(u);

// Lift a key onto its rest. The transverse seams follow the curve so a
// fast landing never meets a standing triangle at the bend.
export function lever(c, name, a, b, y, w, at, seconds, iceGrip) {
  const pivot = c.p(b, 0, 0, y),
    angle = rad(c.yaw(b));
  const axis = [Math.cos(angle), 0, -Math.sin(angle)].map(n2);
  const cue = { ...trigger(c, at), from: { turn: 51, axis, pivot }, seconds, ease: 'slide', dust: 1 };
  const plate = new Body(name);
  const under = new Body(name + ' · rocker');
  const stops = range(a, b, 2.2);
  const stripes = iceGrip === undefined ? ['#b7dbcc', '#cae0cb'] : [C.ice, '#a4e5db'];
  const face = (s, t, l, r) =>
    c.foot([
      [s, l],
      [s, r],
      [t, r],
      [t, l],
    ]);
  for (let i = 1; i < stops.length; i++) {
    const lo = stops[i - 1],
      hi = stops[i];
    plate.prism(face(lo, hi, -w, w), y - 1.25, y, stripes[i % 2], { capBottom: true });
    for (const sign of [-1, 1]) {
      beam(under, c.p(lo, sign * (w - 0.48), -1.54, y), c.p(hi, sign * (w - 0.48), -1.54, y), 0.77, 0.78, plum);
      under.prism(face(lo, hi, sign * w, sign * (w - 0.38)), y - 1.04, y + 0.045, flax);
    }
  }
  const f = frame(c, a, 0, y);
  f.box(under, 0, -0.76, 0.28, 2 * w + 0.2, 1.19, 0.65, jade);
  f.box(under, 0, -0.38, 0.28, 2 * w + 0.22, 0.42, 0.73, cream);
  const braces = new Body(name + ' · hinge');
  for (const e of [-1, 1]) {
    const f = frame(c, b, e * (w + 0.67), y);
    f.box(braces, 0, -7.66, 0, 2.11, 15.6, 3.23, enamel, { taper: 0.81 });
    f.box(braces, 0, -2.78, 0, 2.18, 0.7, 3.43, clay);
    roundel(braces, f, 0, -0.68, -1.6, 1.28, [
      [1, 0.35, ink],
      [0.71, 0.34, flax],
      [0.42, 0.21, cedar],
    ]);
  }
  piece(c, a, braces);
  const wet = iceGrip === undefined ? {} : { slip: true, iceGrip };
  piece(c, a, plate, { solid: true, edges: true, cue, ...wet });
  piece(c, a, under, { cue: { ...cue, dust: 0 }, castShadow: false });
}

export function gallery(c) {
  // The paired hammers give the cups opposing silhouettes. Each stroke
  // starts on the approach and finishes on the pump.
  for (const [s, sign] of [
    [966, 1], [1008, -1],
  ]) {
    const f = frame(c, s, -11.92, -16, 0);
    const mount = new Body('Bass house · bracket');
    const arm = new Body('Bass house · striking hammer');
    const at = sign * 10,
      up = 5.2;
    f.box(mount, at, -4, 0, 2.8, 22, 3.13, enamel, { taper: 0.72 });
    f.box(mount, at, up, 0, 3.8, 2.86, 4.7, plum);
    f.box(mount, at, -1, 0, 3.08, 0.68, 3.66, cedar);
    for (const e of [-1, 1]) {
      f.box(mount, e * 6.1, -9, 0, 2.1, 15, 4, enamel);
      f.box(mount, e * 6.1, -3.5, 0, 2.41, 0.74, 4.2, jade);
      beam(mount, f.at(e * 1.6, -8, 0), f.at(e * 5.9, -4, 0), 1.19, 0.82, plum);
    }
    f.box(mount, 0, -8.87, 0, 15.4, 2.83, 4.01, plum);
    f.box(mount, 0, -7.23, 0, 15.53, 0.54, 4.12, clay);
    roundel(mount, f, at, up, -2.54, 2.08, [
      [1, 0.54, ink],
      [0.81, 0.28, clay],
      [0.39, 0.52, flax],
    ]);
    const pivot = f.at(at, up, -2.52);
    beam(arm, pivot, f.at(0, 3.13, -2.56), 0.94, 1.25, cedar);
    roundel(arm, f, 0, 3.13, -1.41, 2.17, [
      [1, 2.53, plum],
      [0.89, 0.45, clay],
      [0.68, 0.33, flax],
      [0.33, 0.37, plum],
    ]);
    beam(arm, pivot, f.at(at + sign * 3, 5.8, -2.56), 1.18, 0.89, plum);
    f.box(arm, at + sign * 3.43, 5.87, -2.61, 2.23, 2.56, 2.39, jade, { roll: sign * 12 });
    piece(c, s, mount);
    piece(c, s, arm, {
      cue: { ...trigger(c, s - 13), from: { turn: -sign * 60, pivot, axis: [0, 0, 1] }, seconds: 0.62, ease: 'slide' },
    });
  }
  const bed = new Body('Bass house · footings');
  for (const [s, w, y] of [
    [941, 24, -16], [987, 20, -16], [1030, 26, -18.5], [1078, 17, -13], [1114, 31, -13],
  ]) {
    const f = frame(c, s, -4, y, 0);
    for (const k of [-1, 1]) {
      const at = w * 0.38 * k;
      f.box(bed, at, -11, 0, 2.64, 18, 4, enamel);
      f.box(bed, at, -5.01, 0, 3.28, 1.31, 5.1, jade);
      f.box(bed, at, -4.16, 0, 3.48, 0.53, 5.23, plum);
      beam(bed, f.at(at, -8), f.at(0, -3.91), 1.25, 0.91, cedar);
    }
    f.box(bed, 0, -3.24, 0, w, 0.99, 5.66, plum);
    f.box(bed, 0, -2.38, 0, w + 0.63, 0.8, 6, jade);
  }
  piece(c, 987, bed, { castShadow: false });
}
