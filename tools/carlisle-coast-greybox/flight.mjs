// The spring flight as the game flies it, step by step at 60 Hz, so that a net can be put where a rider comes down.
// On foot he travels at a run (9 m/s) for as long as the stick is held forward; on the board a net this strong lets
// him keep about 12. Below a bounce of 39 the game slows the flight down (trampolineTiming): keep every net above it.
const RISE = 33, FALL = 119, FASTEST = 52, STEP = 1 / 60;
export const RUN = 9, HELD = 1.25;

/** Height over the net and metres flown at every step, from the throw until `depth` metres below the net. */
export function flight(bounce, { held = false, pace = RUN, depth = 60 } = {}) {
  const path = [{ t: 0, x: 0, y: 0 }];
  for (let v = bounce * (held ? HELD : 1), x = 0, y = 0, i = 1; y > -depth; i++) {
    v = Math.max(-FASTEST, v - (v > 0 ? RISE : FALL) * STEP);
    y += v * STEP; x += pace * STEP;
    path.push({ t: i * STEP, x, y });
  }
  return path;
}

/** Where he comes down on something `rise` metres above the net he left, and when. Null when he never gets that high. */
export function landing(bounce, rise = 0, options = {}) {
  const path = flight(bounce, { ...options, depth: Math.max(1, -rise) + 60 });
  for (let i = 2; i < path.length; i++) if (path[i].y < path[i - 1].y && path[i - 1].y >= rise && path[i].y < rise) return { time: path[i].t, reach: path[i].x };
  return null;
}

/** The top of the throw. */
export const apex = (bounce, options) => flight(bounce, options).reduce((a, q) => q.y > a.y ? q : a);

/** The bounce that carries a runner `reach` metres on to something `rise` metres higher. */
export function bounceFor(reach, rise = 0, options = {}) {
  let low = Math.sqrt(2 * RISE * Math.max(.5, rise + 1.5)) / (options.held ? HELD : 1), high = 110;
  for (let i = 0; i < 30; i++) { const mid = (low + high) / 2, at = landing(mid, rise, options); if (at && at.reach >= reach) high = mid; else low = mid; }
  return Math.round(high * 10) / 10;
}
