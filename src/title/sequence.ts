// Engine-neutral timings and camera coordinates. The Unreal export samples
// these same curves. Units are metres, seconds and degrees (vertical FOV).
import sequence from './sequence.json';

export const TITLE = sequence;
// Four light passes close the idle pose exactly, including its velocity.
export const LOGO_LOOP_SECONDS = TITLE.logo.shinePeriod * 4;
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
  const radius = sample('radius') + portrait * 24 + interest * 38;
  const heading = sample('azimuth');
  return {
    x: radius * Math.sin(heading * radians),
    y: sample('height') + portrait * 4 + interest * 8,
    z: radius * Math.cos(heading * radians),
    yaw: heading + 360 * turn + sample('pan') * (1 - portrait * .8),
    pitch: sample('pitch') + portrait * 1.5 - interest * 3,
    fov: sample('fov') + portrait * 12,
    visibility: smooth(approach / TITLE.camera.fadeSeconds),
  };
}

export function titleLighting(seconds: number, still: boolean) {
  const { revealSeconds, shineStart, shinePeriod, shineSeconds } = TITLE.logo;
  const t = still ? 1 : saturate(seconds / revealSeconds);
  const arrival = 1 - (1 - t) ** 4;
  const flash = smooth(t / .32) * (1 - smooth((t - .34) / .66));
  const idle = seconds * Math.PI * 2 / LOGO_LOOP_SECONDS;
  const sweep = (seconds - shineStart) / shinePeriod;
  return {
    beam: flash,
    face: smooth((t - .24) / .4),
    scale: .73 + .27 * arrival + .048 * flash,
    yaw: (1 - arrival) * -33 + (still ? 0 : Math.sin(idle * 3) * 3.8),
    tilt: -8 - (1 - arrival) * 14 + (still ? 0 : Math.cos(idle * 4) * 2.2),
    lift: still ? 0 : Math.sin(idle * 5) * .018,
    shine: still || sweep < 0 ? -1 : (sweep - Math.floor(sweep)) * shinePeriod / shineSeconds,
  };
}
