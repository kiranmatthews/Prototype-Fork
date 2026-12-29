// The whole course: sections in order, then what belongs to all of them (the boulder's track, the lanes, the shots).
import { Plan, Relief, Course, range, clamp, n2, rollBall, smooth, lerp, slim } from './kit.mjs';
import { resetShown } from './storm.mjs';
import { SECTIONS, SPAWN, START } from './sections/index.mjs';

export { SECTIONS };
export const RADIUS = 8.2; // an ordinary boulder; a chase may have one of its own size (`ctx.releases[i].radius`)

/** What the set pieces sound like, by name: bone and wood knock, what is heavy groans, two bells toll. (Of the big bell only every other swing is heard.) */
const VOICES = [
  [/^(Nine pins|Flying pin \d|Head pin|Head pin, coming down|Pin (left|right) of it|Middle pin|Outer pin (left|right)|Back pin (left|right)|Outermost pin left|Tenth pin|Pin in the pipe|Old fallen pin|Row of pins|Nine little pins|The tenth little pin)$/, 'knock'],
  [/^(Drumming finger|Finger \d of the stair|His hand: (finger \d|thumb)|Slap \d|His fist|Rib \d+[LR]|Floor board|The door comes down|A tooth)$/, 'knock'],
  [/^(The hand that puts him down|The biggest stone|Backbone: what drops|A sole passes over|The lid|Floor of the stair|Hole \d: the piece that goes|Plank bridge)$/, 'groan'],
  [/^(The bell of the chapel)$/, 'bell'],
];
const voice = components => { let swing = 0; for (const c of components) if (c.cue && !c.cue.sound) { const v = VOICES.find(([name]) => name.test(c.nm ?? '')); if (v) c.cue.sound = v[1]; else if (c.nm === 'The bell' && swing++ % 2 === 0) c.cue.sound = 'bell'; } return components; };

/** Times and sizes as somebody would write them who edits the file by hand. */
const tidy = c => { const o = { ...c }; if (o.s) o.s = o.s.map(v => +v.toFixed(3)); if (o.cue) { o.cue = { ...o.cue }; for (const k of ['delay', 'seconds', 'shake', 'back', 'lasts', 'quake', 'dust', 'burst']) if (typeof o.cue[k] === 'number') o.cue[k] = n2(o.cue[k]); if (o.cue.zone) o.cue.zone = o.cue.zone.map(n2); } return o; };

export function buildCourse(sections = SECTIONS, { tail = sections.at(-1) === SECTIONS.at(-1) ? 0 : 90 } = {}) {
  const plan = new Plan({ x: START.x, z: START.z, heading: START.heading }), relief = new Relief(START.y), S = {}; relief.start(0); resetShown();
  for (const sec of sections) { S[sec.key] = plan.length; sec.layout({ plan, relief, S }); }
  S.end = plan.length;
  if (tail) { plan.go(tail); relief.to(plan.length, -tail * .06); }
  const c = Object.assign(new Course(plan, relief), { start: SPAWN }), ctx = { c, S, shots: [], shelters: [], releases: [null], paces: [21], paceKeys: [], courseCamera: [], bridges: [], light: [], marks: [], flashes: [], trackEnd: plan.length, track: {}, line: [], acts: [], walks: [] };
  // The safe line: fruit shows it, and the test rider follows it. Sparse in a chase, so that what flies to the counter never hides the rider.
  const between = (P, x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return lerp(P[i - 1][1], P[i][1], smooth((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]))); return P[P.length - 1][1]; };
  ctx.guide = (P, { fruit = true, step = 9, lift = .9, from = P[0][0], to = P[P.length - 1][0], skip = () => false } = {}) => { ctx.line.push(...P); if (fruit) c.fruit(range(from, to, step).filter(s => !skip(s)).map(s => c.p(s, between(P, s), typeof lift === 'function' ? lift(s) : lift))); return x => between(P, x); };
  ctx.shows = {}; ctx.sceneAt = s => sections.reduce((n, sec, i) => s >= S[sec.key] ? i + 1 : n, 1);
  ctx.act = (s, kind, o = {}) => ctx.acts.push({ s, kind, ...o });
  // What a walker does in profile, in order: { x: metres into the section, kind, … }.
  ctx.walk = (...steps) => { for (const k of steps) ctx.walks.push({ ...k, s: ctx.origin + k.x }); };
  sections.forEach((sec, i) => { ctx.origin = S[sec.key]; c.group = i + 1; ctx.group = i + 1; sec.build(ctx); });
  // Whatever has to be jumped on the safe line, the test rider jumps: he lets go of Jump at the last bar.
  for (const j of c.jumps ?? []) { const u = between([...ctx.line].sort((a, b) => a[0] - b[0]), j.s); if (u > j.u0 - .4 && u < j.u1 + .4) ctx.act(j.s - (j.gap ? 4 : 7), 'ollie'); }
  c.finish();
  if (tail) c.ground('Test run-out', S.end, plan.length, { w: 18, color: '#cfcabd' });
  // Two keys at one station would be two orders at once: the game refuses such a file.
  for (const list of ['shots', 'light', 'paceKeys']) { const K = [...ctx[list]].sort((a, b) => a.s - b.s); for (let i = 1; i < K.length; i++) if (K[i].s - K[i - 1].s < .5) throw new Error(`${list}: two keys at station ${K[i].s}`); }
  const end = ctx.brink ?? ctx.trackEnd, N = ctx.shelters.length + 1;
  // One rolling track per run, each at its own pace; inside a refuge nothing rolls.
  const top = s => { const b = ctx.bridges.find(k => s >= k.a && s <= k.b); return b ? b.y(s) : c.y(s, 0); }, starts = [0, ...ctx.shelters.map(r => r.exit)], ends = [...ctx.shelters.map(r => r.entry), end];
  // The pace of run i at station s, exactly as the game reads it: keys belong to the run they lie in, with a smooth change from one to the next.
  const paceAt = i => { const K = ctx.paceKeys.filter(k => k.s >= (ctx.shelters[i - 1]?.entry ?? -Infinity) && k.s < (ctx.shelters[i]?.entry ?? Infinity)).sort((a, b) => a.s - b.s); return K.length ? s => { if (s <= K[0].s) return K[0].pace; for (let j = 1; j < K.length; j++) if (s <= K[j].s) return lerp(K[j - 1].pace, K[j].pace, smooth((s - K[j - 1].s) / (K[j].s - K[j - 1].s))); return K.at(-1).pace; } : ctx.paces[i] ?? 22; };
  const balls = starts.map((a, i) => rollBall(top, Math.max(0, a), ends[i], { radius: ctx.releases[i]?.radius ?? RADIUS, pace: paceAt(i), gravity: 24 }));
  const trackY = s => { for (let i = 0; i < starts.length; i++) if (s >= starts[i] && s <= ends[i]) return balls[i](s); return top(s); };
  const S1 = range(0, ctx.trackEnd, Math.max(2.4, ctx.trackEnd / 1000)), path = S1.map(s => { const [x, z] = plan.world(s); return [n2(x), n2(ctx.trackY?.(s, trackY) ?? trackY(s)), n2(z)]; });
  const soft = s => { let t = 0, w = 0; for (let d = -10; d <= 10; d += 1.25) { const k = 1 - Math.abs(d) / 11.5; t += c.y(clamp(s + d, 0, plan.length)) * k; w += k; } return t / w; };
  const cameraPath = S1.map(s => { const [x, z] = plan.world(s); return [n2(x), n2(soft(s)), n2(z)]; });
  const at = s => { const [x, z] = plan.world(s); return [n2(x), n2(c.y(clamp(s, 0, plan.length))), n2(z)]; };
  const shots = ctx.shots.sort((a, b) => a.s - b.s).map(({ s, ...o }) => ({ at: at(s), ...o }));
  // `faces`: the station at which a stone with a face looks straight down the road. It rolls once every 2πr metres, so it does that again and again.
  const faces = ({ faces, ...r }) => { if (faces === undefined) return r; const R = r.radius ?? RADIUS, turned = (faces - r.from) / R + (r.thrown ? paceAt(ctx.releases.findIndex(k => k?.from === r.from))(r.from) * r.thrown.seconds / R : 0); return { ...r, roll: n2(-(turned * 180 / Math.PI) % 360) }; };
  const releases = Array.from({ length: N }, (_, i) => ctx.releases[i] ? { ...faces(ctx.releases[i]), from: at(ctx.releases[i].from), at: at(ctx.releases[i].at) } : null);
  const boulderChase = { facing: 'road', path, cameraPath, radius: RADIUS, speed: 22, drawDistance: 420, look: { color: '#4a4660', band: '#e9dfc8' }, paces: Array.from({ length: N }, (_, i) => ctx.paces[i] ?? 22), headStart: 27, shelters: ctx.shelters.map(r => ({ entry: at(r.entry), exit: at(r.exit) })), ...(ctx.brink ? { brink: at(ctx.brink) } : {}), releases, ...(ctx.paceKeys.length ? { paceKeys: ctx.paceKeys.sort((a, b) => a.s - b.s).map(({ s, pace }) => ({ at: at(s), pace })) } : {}), shots, ...(ctx.courseCamera.length ? { courseCamera: ctx.courseCamera.map(k => ({ from: at(k.from), to: at(k.to) })) } : {}), light: ctx.light.sort((a, b) => a.s - b.s).map(({ s, ...o }) => ({ at: at(s), ...o })) };
  const lane = ctx.laneEnd ?? end, scene = s => sections.reduce((n, sec, i) => s >= S[sec.key] ? i + 1 : n, 1); for (const s of range(0, lane, 6).reverse()) c.put({ t: 'camnode', p: at(s), radius: 0, grp: scene(s), nm: 'Travel line' });
  if (!c.out.some(k => k.t === 'gate')) c.put({ t: 'gate', p: at(plan.length - 8), yaw: c.yaw(plan.length - 8) });
  const lowest = Math.min(...range(0, plan.length, 5).map(s => c.y(s)));
  const level = { v: 1, crateLayoutRevision: 1, name: 'Rolling Bones (Grey Box)', spawn: c.p(SPAWN, 0, .15), startWarpPad: false, killY: Math.floor(lowest - 26), fallRecoveryDrop: 22, sky: 'night', keepPlayFog: true, cameraAirLift: 1, jungleStyle: 'greybox', jungleDepthFade: false,
    medalTimes: { gold: 195, silver: 225, bronze: 270 },
    groups: sections.map((s, i) => ({ id: i + 1, nm: `${i + 1}. ${s.name}`, editorOnly: true })),
    atmosphere: { backdrop: 'sky', fallbackRidges: false, fallbackTop: '#0b1230', fallbackBottom: '#26305c', fallbackFog: '#1a2140', fogEnabled: true, fogNear: 70, fogFar: 420, fogColor: '#1a2140', ambientSky: '#6f7fc0', ambientGround: '#2a2440', ambientIntensity: 1.05, sunColor: '#c3d2ff', sunIntensity: 1.35, sunDirection: [-.45, .75, -.35], fillColor: '#7a6bd0', fillIntensity: .5, drawDistance: 700, shadowStrength: .85, rain: { intensity: .8, wind: [5, 2], lens: .1 } },
    boulderChase, components: voice(c.out.map(slim).map(tidy)) };
  ctx.line.sort((a, b) => a[0] - b[0]); ctx.acts.sort((a, b) => a.s - b.s); ctx.walks.sort((a, b) => a.s - b.s);
  return { level, c, ctx, S, plan, relief, trackY, lineAt: x => between(ctx.line, x) };
}
