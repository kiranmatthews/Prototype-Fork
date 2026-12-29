import { FALLS, MILL, UPPER, CROWN, LOCK, FOUNTAIN, aprons, stages, place, heading, cuts } from './course.mjs';

// A low, gently graded rail through the pools. The camera owns yaw only.
// Avoid pitching the steering lane at the apex of a trampoline flight: its
// nearest segment must still be under the player as the player falls back.
const elevation = [
  [-12, 1.8], [10, 1.8], [30, .35], [95, .6], [192, .6], [217, 5.5],
  [284, 5], [309, 11.8], [376, 11.3], [398, 18.4], [FALLS, 17.8],
  [FALLS + 47, 17], [FALLS + 100, 30], [FALLS + 174, 38],
  [FALLS + 199, 47.5], [FALLS + 241, 60.5], [FALLS + 277, 61],
  [MILL + 288, 61], [MILL + 310, 55], [MILL + 320, 55],
  [MILL + 342, 64], [MILL + 374, 65.6], [MILL + 401, 77],
  [UPPER + 27, 77], [UPPER + 60, 73.6], [UPPER + 98, 71.35],
  [UPPER + 145, 69.5], [UPPER + 210, 69], [UPPER + 237, 76.8],
  [UPPER + 335, 77], [UPPER + 363, 73.42], [UPPER + 379, 74],
  [UPPER + 403, 82.4], [CROWN + 52, 81], [CROWN + 84, 96.35],
  [CROWN + 112, 90], [CROWN + 165, 106.15], [LOCK + 192, 106.15],
  [LOCK + 216, 114], [LOCK + 240, 109.27], [LOCK + 248, 109.27],
  [LOCK + 264, 120.5], [FOUNTAIN + 275, 120.5],
  [FOUNTAIN + 324, 145.85], [FOUNTAIN + 360, 163], [FOUNTAIN + 412, 162.5],
];
export function height(d) {
  const n = elevation.findIndex(([a]) => a > d);
  if (n < 0) return elevation.at(-1)[1];
  if (n === 0) return elevation[0][1];
  const [a, y] = elevation[n - 1], [b, z] = elevation[n];
  return y + (d - a) * (z - y) / (b - a);
}

export function cameras(level) {
  const grp = 105;
  level.groups.push({ id: grp, nm: 'Camera · river and waterfall turns', editorOnly: true });
  const add = (t, nm, args) => level.components.push({ t, nm, grp, ...args });
  level.cameraLookAhead = 9;
  // Preserve straight sections on either side of a curve. Look-ahead is
  // for the eye; holding Up steers along the tangent at the player's feet.
  const stations = new Set(cuts(-12, FOUNTAIN + 412, 3.5));
  // Smooth the grade through shelf changes. A hard kink in Y would let
  // a high bounce pick up the yaw of a later segment in mid-flight.
  const railHeight = d => {
    let y = 0;
    for (let i = -16; i <= 16; i++) y += height(d + i * 1.5) * (17 - Math.abs(i));
    return y / 289;
  };
  let last = -Infinity;
  for (const d of [...stations].sort((a, b) => a - b)) {
    if (d - last < .4) continue;
    add('camnode', 'Flow · ' + Math.round(d) + ' m', { p: place(d, railHeight(d)) });
    last = d;
  }

  // The narrower zones have priority. Extend the walls just far enough
  // to catch lateral drift after a spring, and release them on dry stone.
  for (const [a, b, low, high] of stages) {
    const mid = (a + b) / 2;
    add('zone', 'Climb to the right', { p: place(mid, low), s: [b - a, 1, 12], dir: 'E', sideOn: true });
    for (const sign of [-1, 1]) {
      const p = place(a - 12, height(a) - .38, 0);
      const pts = [a - 12, a - 8, a - 4, a, a + 2].map((s, i) => {
        const q = place(s, 0, sign * [5.35, 3.65, 2.2, 1.08, 1.08][i]);
        return [q[0] - p[0], q[2] - p[2]];
      });
      add('wallpath', 'Guide into the climb', { p, pts, w: .44, rise: .66, collisionHeight: 14,
        tex: 'solid', color: '#cb9140', curve: 'corner', containment: true });
      add('wall', 'Climb · play plane', { p: place(mid, low - 24, sign * 1.24),
        s: [b - a, high - low + 60, .6], invisible: true, containment: true });
    }
  }
  for (const [a, b] of aprons) {
    const entering = heading(a) === 0;
    const [x,,z] = place(a, 0), [u,,v] = place(b, 0);
    const left = x - (entering ? 16 : 1), right = u + (entering ? 1 : 11);
    const front = z + (entering ? 0 : 9), back = v - (entering ? 8 : 0);
    add('zone', 'Roll round the rim', { p: [(left + right) / 2, height(a), (front + back) / 2],
      s: [right - left, 1, front - back], dir: 'S' });
  }
  // Angle and distance are independent of the control frame. Ease into
  // the wider view on dry ground. Keep the whole return to the crystal
  // in one shot, and all three steps of the fountain in another.
  function view(nm, a, b, bearing, distance, fov, feather, lead, lift, tilt) {
    const mid = (a + b) / 2, y = height(mid), p = place(mid, y);
    const angle = bearing * Math.PI / 180;
    add('camnode', nm, {
      p, s: [b - a, 128, 76], yaw: 90 - heading(mid), radius: feather,
      cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
      cameraTarget: p, cameraPosition: [p[0] - 28 * Math.sin(angle), y + tilt, p[2] + 28 * Math.cos(angle)],
      cameraFollowDistance: distance, cameraFollowTargetHeight: lift, cameraFov: fov,
      cameraAspect: 16 / 9, cameraFollowLead: lead,
    });
  }
  // Look across the feeder from the left bank. Separate the two rows of
  // steel in depth without changing Up or steering an ollie sideways.
  view('Kingfisher · crossing the current', 202, 266, 14, 18, 51, 16, 0, 5.6, 20);
  // Keep the eye on the approach side of the stone in all three
  // side views. Too much lead hides the hanging body behind the lip.
  view('Petals and the lip', FALLS + 5, FALLS + 285, 9, 33, 41, 20, .19, 3.6, 9);
  view('Window · see the far rim', MILL + 353, UPPER + 21, 88, 25, 51, 28, .11, 6.65, 13);
  // Look square at the play plane through the bars, the jump back to the
  // fuse and the climb. From the overlook the full cage fits above him.
  view('Eye · keep the balcony', CROWN + 5, CROWN + 174, 0, 53, 42, 20, 0, 1.3, 2.4);
  view('Two doors · falling slide', LOCK + 171, LOCK + 269, -11, 20.5, 54, 23, 0, 5.2, 16);
  view('Fountain · three flights', FOUNTAIN + 255, FOUNTAIN + 433, 7, 37, 39, 19, .16, 4.2, 8);
}
