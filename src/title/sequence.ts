// Engine-neutral timings and camera coordinates. The Unreal export samples
// these same curves. Units are metres, seconds and degrees (vertical FOV).
import sequence from './sequence.json';

export const TITLE = sequence;
export const LOGO_LOOP_SECONDS = TITLE.logo.shinePeriod;
const { keys, loopSeconds, approachSeconds } = TITLE.camera;
const radians = Math.PI / 180;
const saturate = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { x = saturate(x); return x * x * (3 - 2 * x); };
type Field = keyof typeof keys[number];

// Periodic cubic Hermite. Unwrap seconds AND heading at the join, so neither
// the position nor its velocity snaps when the tour comes round again.
function read(i: number, field: Field): number {
  const turn = Math.floor(i / keys.length);
  const span = field === 'seconds' ? loopSeconds : field === 'azimuth' ? 360 : 0;
  return keys[i - turn * keys.length][field] + turn * span;
}

export function titleCamera(seconds: number, aspect: number, approach = approachSeconds) {
  const turn = Math.floor(seconds / loopSeconds);
  const t = seconds - turn * loopSeconds;
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].seconds <= t) i++;
  const start = keys[i].seconds, end = read(i + 1, 'seconds');
  const u = (t - start) / (end - start);
  function sample(field: Field) {
    const a = read(i, field), b = read(i + 1, field);
    const m = (b - read(i - 1, field)) / (end - read(i - 1, 'seconds'));
    const n = (read(i + 2, field) - a) / (read(i + 2, 'seconds') - start);
    return a + (b - a) * smooth(u) + (end - start) * u * (1 - u) * ((1 - u) * m - u * n);
  }
  const portrait = smooth((1.4 - aspect) / .95);
  const interest = 1 - smooth(approach / approachSeconds);
  const radius = sample('radius') + portrait * 24 + interest * 12;
  const heading = sample('azimuth');
  return {
    x: radius * Math.sin(heading * radians),
    y: sample('height') + portrait * 4 + interest * 3,
    z: radius * Math.cos(heading * radians),
    yaw: heading + 360 * turn + sample('pan') * (1 - portrait * .8),
    pitch: sample('pitch') + portrait * 1.5 - interest * 1.3,
    fov: sample('fov') + portrait * 12,
    visibility: smooth(approach / TITLE.camera.fadeSeconds),
  };
}

export function titleLighting(seconds: number, still: boolean) {
  const { blackSeconds, faceStart, faceSeconds, riseStart, riseSeconds,
    menuStart, revealSeconds, shineStart, shinePeriod, shineSeconds, returnStrength } = TITLE.logo;
  const t = still ? revealSeconds : seconds;
  const beam = smooth((t - blackSeconds) / .58) * (1 - smooth((t - .94) / 1.45));
  // A bright pass follows the painted ridges, then a much softer reflection
  // drifts back. Both turnarounds happen beyond the ends of the lettering.
  const phase = (t - shineStart) % shinePeriod;
  const forward = phase < shineSeconds;
  const shine = still || phase < 0 ? -1 : forward ? phase / shineSeconds
    : (shinePeriod - phase) / (shinePeriod - shineSeconds);
  return {
    beam,
    face: saturate((t - faceStart) / faceSeconds),
    scale: .94 + .06 * smooth((t - blackSeconds) / 1.25),
    rise: smooth((t - riseStart) / riseSeconds),
    menu: smooth((t - menuStart) / (revealSeconds - menuStart)),
    shine,
    strength: (forward ? 1 : returnStrength) * smooth(shine / .08) * smooth((1 - shine) / .08),
  };
}
