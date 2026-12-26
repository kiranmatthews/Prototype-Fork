// Both the WebGL player and the Unreal exporter evaluate these tracks.
// Metres relative to the island, seconds, degrees and bottom-up screen UV.
import sequence from './sequence.json';

export const TITLE = sequence;
export const LOGO_LOOP_SECONDS = TITLE.logo.shinePeriod;
const { keys, loopSeconds, approachSeconds } = TITLE.camera;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
type Field = keyof typeof keys[number];

// Periodic cubic Hermite. Unwrap seconds AND heading at the join, so neither
// the position nor its velocity snaps when the tour comes round again.
function read(i: number, field: Field): number {
  const turn = Math.floor(i / keys.length);
  const span = field === 'seconds' ? loopSeconds : field === 'yaw' ? -360 : 0;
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
  return {
    x: sample('x'), y: sample('y'), z: sample('z'),
    yaw: sample('yaw') - 360 * turn, pitch: sample('pitch'), roll: sample('roll'),
    fov: sample('fov') + portrait * 12,
    visibility: clamp(approach / approachSeconds),
    dusk: smooth((t - 3) / 4.3) * (1 - smooth((t - 7.3) / 3.1)),
    night: smooth((t - 6.6) / 3.5) * (1 - smooth((t - 17) / 5.6)),
    dawn: smooth((t - 13.7) / 4.4) * (1 - smooth((t - 18.1) / 4.8)),
  };
}

export function titleLighting(seconds: number, still: boolean) {
  const { keys, lightStart, lightEnd, menuStart, revealSeconds, shinePeriod } = TITLE.logo;
  const t = still ? revealSeconds : seconds;
  let i = 0;
  while (i + 2 < keys.length && keys[i+1].seconds < t) i++;
  const a = keys[i], b = keys[i+1];
  const dt = b.seconds - a.seconds;
  const u = clamp((t - a.seconds) / dt);
  // Match the velocity through intermediate poses. Stop only at a real
  // reversal, so the rush toward the lens and the retreat stay continuous.
  function sample(field: keyof typeof a) {
    function velocity(j: number) {
      if (!j || j + 1 >= keys.length) return 0;
      const l = keys[j-1], c = keys[j], r = keys[j+1];
      const incoming = (c[field] - l[field]) / (c.seconds - l.seconds);
      const outgoing = (r[field] - c[field]) / (r.seconds - c.seconds);
      return incoming * outgoing <= 0 ? 0 : 2 * incoming * outgoing / (incoming + outgoing);
    }
    return a[field] + (b[field] - a[field])*smooth(u)
      + dt*u*(1-u)*((1-u)*velocity(i) - u*velocity(i+1));
  }
  const phase = Math.max(0,t - revealSeconds) % shinePeriod;
  return {
    scale: sample('height'), centreY: sample('centreY'), yaw: sample('yaw'), roll: sample('roll'),
    beam: smooth((t - lightStart) / .047) * smooth((lightEnd - t) / .043),
    sweep: clamp((t - lightStart) / (lightEnd - lightStart)),
    menu: smooth((t - menuStart) / (revealSeconds - menuStart)),
    shine: still ? 0 : smooth(Math.min(phase / 2.35, (shinePeriod - phase) / (shinePeriod - 2.35))),
  };
}
