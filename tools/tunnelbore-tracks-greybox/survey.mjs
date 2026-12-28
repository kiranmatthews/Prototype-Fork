// Distances throughout the drawing are metres along the track. Positive u is to
// the runner's right, towards the lens in the galleries. Only the maths and
// plain shape helpers are shared with Ripcord. No course is read by the drawing.
import { Plan, Relief, Course, Body, range, rollBall, slim, smooth, lerp } from '../ripcord-river-greybox/kit.mjs';

import { START, BEND, WINCH_DOOR, WINCH, CUT, WELL_DOOR, WELL, SPAN, TRUSS, BRINK, LAND, BANK, ESCAPE, END, bends, runs } from './route.mjs';

// Each downhill run arrives southbound (+Z). Turn the *line* east to
// cross a gallery, then south again. The camera looks north over both legs.
const plan = new Plan({ x: -START, heading: 90 })
  .go(139).go(168, 90).go(68, -22).go(66, 22);
for (const { at, entering } of bends) {
  plan.go(at - plan.length + 6).go(BEND - 12, entering ? -90 : 90).go(6);
  if (!entering && at < CUT) plan.go(CUT + 52 - plan.length).go(98, -29).go(103, 45).go(104, -16);
  if (!entering && at > CUT) plan.go(SPAN + 36 - plan.length).go(112, -36).go(121, 36);
}
plan.go(END - plan.length);
const relief = new Relief(57).start(0)
  .to(74).to(173, -8).drop(2.6).to(256, -6).drop(2.4).to(450, -13).to(WINCH)
  .to(WINCH + 60).to(WINCH + 69, 16.1, null, true).to(WINCH + 92)
  .to(WINCH + 106, 16.8, null, true).to(CUT + 8)
  .to(883, -6).drop(2.3).to(1007, -7).to(1110, -6).drop(3.6).to(1216, -5).to(WELL)
  .to(WELL + 39).to(WELL + 46, 9.8, null, true).to(WELL + 96)
  .to(WELL + 115, 23.8, null, true).to(SPAN + 8)
  .to(1683, -8).drop(2.8).to(1799, -7).to(1885, -6).drop(3.2).to(TRUSS, -5).to(ESCAPE + 35)
  .to(ESCAPE + 42, 9.8, null, true).to(END);

export const c = new Course(plan, relief);
export const colours = {
  sand: '#e9b77e', limestone: '#ffe1ac', red: '#ea4b32', gold: '#ffbd32', light: '#fff2c5',
  jade: '#319e97', aqua: '#69d7c0', water: '#127494', foam: '#a1f4e3', ink: '#193b46',
  stone: '#42606a', cliff: '#49666b', iron: '#303942', rust: '#a65434', wood: '#895031', sleeper: '#bf7646',
};
const chapters = [
  [0, 'The buried sun'], [120, 'The runaway line'], [WINCH_DOOR, 'The winding house'],
  [WINCH + 77, 'The broken hoist'], [CUT, 'The flooded cutting'], [984, 'The sluice'],
  [WELL_DOOR, 'The hanging stair'], [WELL + 85, 'The sun well'], [WELL + 128, 'The split bridge'],
  [SPAN, 'The last train'], [1799, 'The falling viaduct'], [TRUSS + 39, 'The ore sink'], [BANK, 'Daybreak'],
];
export function scene(s) {
  c.group = chapters.findLastIndex(([start]) => s >= start) + 1;
}

export function draw(name, fn, options = {}) {
  const body = new Body(name);
  fn(body);
  c.put(body.emit(options));
}
// Each shot starts at a station. In the shafts a following side view takes
// over so that climbing 14 m in the same place never loses the next hold.
const shots = [], courseCamera = [];
export function lens(...keys) {
  for (const [s, distance, height, fov, lead, lift, orbit = 0] of keys) {
    shots.push({ s, at: c.p(s), distance, height, fov, lead, lift, orbit });
  }
}
export function sideCamera(a, b, distance, name) {
  const from = c.p(a), to = c.p(b), p = from.map((v, i) => (v + to[i]) / 2);
  courseCamera.push({ from, to });
  // Daybreak ends facing east. Allow the full width of the outer
  // shoulder inside the view before its eight-metre feather starts.
  const shoulder = b === END ? 8 : 0;
  p[2] += shoulder / 2;
  // One translating composition from straight track to straight track.
  // The screen axes stay +X/right and +Z/down throughout both curves.
  c.put({ t: 'camnode', nm: name, p, s: [to[0] - from[0] + 34, 130, to[2] - from[2] + 18 + shoulder], cameraView: true, radius: 8,
    cameraPresentationOnly: true, cameraTelephoto: true, cameraKeepDistance: true,
    cameraPosition: [p[0], p[1] + 10, p[2] + 27], cameraTarget: p, cameraFollowLead: .17,
    cameraFollowDistance: distance, cameraFollowTargetHeight: 1.3, cameraAspect: 16 / 9, cameraFov: 39 });
}

export function course() {
  c.finish();
  const at = s => c.p(s);
  const radius = 6.6;
  // Take the upper surface at a terrace edge. The next samples follow
  // the stone's free arc until the lower track catches it.
  const tracks = runs.map(({ from, end, pace, change: [a, b, fast] }) =>
    rollBall(s => c.y(s, 0, true), from, end, { radius, step: .25,
      pace: s => lerp(pace, fast, smooth(Math.min(1, Math.max(0, (s - a) / (b - a))))) }));
  // Spend the path samples on curves and rolling contacts. The three
  // straight climbing floors need only a few points to track elevation.
  const pins = [...new Set([0, END, 173, 256, 883, 1110, 1683, 1885, LAND,
    ...bends.flatMap(({ at }) => [at, at + BEND]), ...runs.flatMap(r => [r.from, r.at, r.end])])].sort((a,b) => a-b);
  const samples = pins.flatMap((s, i) => {
    if (!i) return [s];
    const a = pins[i-1], arc = bends.find(k => k.at === a);
    const pitch = arc ? 1.35 : [WINCH, WELL, ESCAPE].includes(a) ? 5 : 2.3;
    return range(a, s, pitch).slice(1);
  });
  const path = samples.map(s => {
    const i = runs.findIndex(r => s >= r.from && s <= r.end);
    if (i < 0) return at(s);
    // The final ball rides up onto the pair of iron beams, then runs
    // off their square ends. Only the gold rails carry on round the hole.
    const beam = i === 2 ? .42 * smooth((s - (BRINK - 62)) / 16) : 0;
    return c.p(s, 0, 0, tracks[i](s) + .035 + beam);
  });
  const cameraPath = samples.map(s => {
    let y = 0;
    for (let j = -9; j <= 9; j++) y += (10 - Math.abs(j)) * c.y(s + j);
    return c.p(s, 0, 0, y / 100);
  });
  // The pursuit is played towards the camera (Down). Up the rails go in
  // reverse order, with eastbound line zones taking priority in the shafts.
  for (const s of range(0, END, 5).reverse()) {
    scene(s);
    c.put({ t: 'camnode', p: at(s), radius: 0, nm: 'Track centre' });
  }
  // A fast line can open up more than 160 m before the last drop.
  // Keep the stones in the shot all the way into the distance fog.
  const drawDistance = 370;
  const boulderChase = {
    path, cameraPath, radius, drawDistance, speed: runs[0].pace, headStart: 48,
    look: { color: '#352d39', band: '#ffc553' },
    paces: runs.map(r => r.pace),
    paceKeys: runs.flatMap(({ pace, change: [a, b, fast] }) =>
      [{ at: at(a), pace }, { at: at(b), pace: fast }]),
    releases: runs.map(({ from, at: cue, drop }) =>
      ({ from: at(from), at: at(cue), drop, quake: .75 })),
    shelters: [{ entry: at(WINCH_DOOR), exit: at(CUT) }, { entry: at(WELL_DOOR), exit: at(SPAN) }],
    brink: at(BRINK), courseCamera,
    shots: shots.sort((a, b) => a.s - b.s).map(({ s, ...shot }) => shot),
  };
  return {
    v: 1, crateLayoutRevision: 1, name: 'Tunnelbore Tracks (Grey Box)', spawn: c.p(START, 0, .15),
    startWarpPad: false, killY: -12, sky: 'day', keepPlayFog: true, jungleStyle: 'greybox',
    greyboxColours: true, jungleDepthFade: false, cameraAirLift: .7,
    medalTimes: { gold: 175, silver: 215, bronze: 280 },
    atmosphere: {
      backdrop: 'fog', fallbackRidges: false, fallbackTop: '#7cbdd0', fallbackBottom: '#ffe6bb',
      fallbackFog: '#dcc7ae', fogEnabled: true, fogNear: 57, fogFar: 295, fogColor: '#b2d1cb',
      ambientSky: '#ffeacb', ambientGround: '#9ba9b7', ambientIntensity: 1.12,
      sunColor: '#fff0cd', sunIntensity: 2.15, sunDirection: [-.4, .68, .58],
      fillColor: '#d4efff', fillIntensity: .57, shadowStrength: .65, drawDistance,
    },
    groups: chapters.map(([, name], i) => ({ id: i + 1, nm: String(i + 1).padStart(2, '0') + ' · ' + name, editorOnly: true })),
    boulderChase, components: c.out.map(slim),
  };
}
