// The whole course: sections in order, then what belongs to all of them (the boulder's track, the lanes, the shots).
import { Plan, Relief, Course, range, clamp, n2, rollBall, smooth, lerp, slim } from './kit.mjs';
import { throat, SPAWN } from './sections/throat.mjs';
import { stair } from './sections/stair.mjs';
import { keystone } from './sections/keystone.mjs';
import { cistern } from './sections/cistern.mjs';
import { spillway } from './sections/spillway.mjs';
import { mill } from './sections/mill.mjs';
import { aqueduct } from './sections/aqueduct.mjs';
import { sluice } from './sections/sluice.mjs';
import { gorge } from './sections/gorge.mjs';
import { brink } from './sections/brink.mjs';
import { grove } from './sections/grove.mjs';

export const SECTIONS = [throat, stair, keystone, cistern, spillway, mill, aqueduct, sluice, gorge, brink, grove];
export const RADIUS = 8.2;

export function buildCourse(sections = SECTIONS, { tail = sections.at(-1)?.key === 'grove' ? 0 : 90 } = {}) {
  const plan = new Plan({ x: 0, z: 140, heading: 0 }), relief = new Relief(118), S = {}; relief.start(0);
  for (const sec of sections) { S[sec.key] = plan.length; sec.layout({ plan, relief, S }); }
  S.end = plan.length;
  if (tail) { plan.go(tail); relief.to(plan.length, -tail * .06); }
  const c = Object.assign(new Course(plan, relief), { start: SPAWN }), ctx = { c, S, shots: [], shelters: [], releases: [null], paces: [21], paceKeys: [], courseCamera: [], bridges: [], trackEnd: plan.length, track: {}, line: [], acts: [], walks: [] };
  // The safe line: fruit shows it, and the test rider follows it. Sparse in a chase, so that what flies to the counter never hides the rider.
  const between = (P, x) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return lerp(P[i - 1][1], P[i][1], smooth((x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]))); return P[P.length - 1][1]; };
  ctx.guide = (P, { fruit = true, step = 9, lift = .9, from = P[0][0], to = P[P.length - 1][0], skip = () => false } = {}) => { ctx.line.push(...P); if (fruit) c.fruit(range(from, to, step).filter(s => !skip(s)).map(s => c.p(s, between(P, s), typeof lift === 'function' ? lift(s) : lift))); return x => between(P, x); };
  ctx.act = (s, kind, o = {}) => ctx.acts.push({ s, kind, ...o });
  // What a walker does in profile, in order: { x: metres into the section, kind, … }.
  ctx.walk = (...steps) => { for (const k of steps) ctx.walks.push({ ...k, s: ctx.origin + k.x }); };
  sections.forEach((sec, i) => { ctx.origin = S[sec.key]; c.group = i + 1; ctx.group = i + 1; sec.build(ctx); });
  c.finish();
  if (tail) c.ground('Test run-out', S.end, plan.length, { w: 18, color: '#cfcabd' });
  const end = ctx.brink ?? ctx.trackEnd, N = ctx.shelters.length + 1;
  // One rolling track per run, each at its own pace; inside a refuge nothing rolls.
  const top = s => { const b = ctx.bridges.find(k => s >= k.a && s <= k.b); return b ? b.y(s) : c.y(s, 0); }, starts = [0, ...ctx.shelters.map(r => r.exit)], ends = [...ctx.shelters.map(r => r.entry), end];
  // The pace of run i at station s, exactly as the game reads it: keys belong to the run they lie in, with a smooth change from one to the next.
  const paceAt = i => { const K = ctx.paceKeys.filter(k => k.s >= (ctx.shelters[i - 1]?.entry ?? -Infinity) && k.s < (ctx.shelters[i]?.entry ?? Infinity)).sort((a, b) => a.s - b.s); return K.length ? s => { if (s <= K[0].s) return K[0].pace; for (let j = 1; j < K.length; j++) if (s <= K[j].s) return lerp(K[j - 1].pace, K[j].pace, smooth((s - K[j - 1].s) / (K[j].s - K[j - 1].s))); return K.at(-1).pace; } : ctx.paces[i] ?? 22; };
  const balls = starts.map((a, i) => rollBall(top, Math.max(0, a), ends[i], { radius: RADIUS, pace: paceAt(i), gravity: 24 }));
  const trackY = s => { for (let i = 0; i < starts.length; i++) if (s >= starts[i] && s <= ends[i]) return balls[i](s); return top(s); };
  const S1 = range(0, ctx.trackEnd, Math.max(2.4, ctx.trackEnd / 1000)), path = S1.map(s => { const [x, z] = plan.world(s); return [n2(x), n2(ctx.trackY?.(s, trackY) ?? trackY(s)), n2(z)]; });
  const soft = s => { let t = 0, w = 0; for (let d = -10; d <= 10; d += 1.25) { const k = 1 - Math.abs(d) / 11.5; t += c.y(clamp(s + d, 0, plan.length)) * k; w += k; } return t / w; };
  const cameraPath = S1.map(s => { const [x, z] = plan.world(s); return [n2(x), n2(soft(s)), n2(z)]; });
  const at = s => { const [x, z] = plan.world(s); return [n2(x), n2(c.y(clamp(s, 0, plan.length))), n2(z)]; };
  const shots = ctx.shots.sort((a, b) => a.s - b.s).map(({ s, ...o }) => ({ at: at(s), ...o }));
  const releases = Array.from({ length: N }, (_, i) => ctx.releases[i] ? { ...ctx.releases[i], from: at(ctx.releases[i].from), at: at(ctx.releases[i].at) } : null);
  const boulderChase = { path, cameraPath, radius: RADIUS, speed: 22, look: { color: '#3d4149', band: '#efe3c6' }, paces: Array.from({ length: N }, (_, i) => ctx.paces[i] ?? 22), headStart: 27, shelters: ctx.shelters.map(r => ({ entry: at(r.entry), exit: at(r.exit) })), ...(ctx.brink ? { brink: at(ctx.brink) } : {}), releases, ...(ctx.paceKeys.length ? { paceKeys: ctx.paceKeys.sort((a, b) => a.s - b.s).map(({ s, pace }) => ({ at: at(s), pace })) } : {}), shots, ...(ctx.courseCamera.length ? { courseCamera: ctx.courseCamera.map(k => ({ from: at(k.from), to: at(k.to) })) } : {}) };
  const lane = ctx.laneEnd ?? end, scene = s => sections.reduce((n, sec, i) => s >= S[sec.key] ? i + 1 : n, 1); for (const s of range(0, lane, 6).reverse()) c.put({ t: 'camnode', p: at(s), radius: 0, grp: scene(s), nm: 'Travel line' });
  if (!c.out.some(k => k.t === 'gate')) c.put({ t: 'gate', p: at(plan.length - 8), yaw: c.yaw(plan.length - 8) });
  const lowest = Math.min(...range(0, plan.length, 5).map(s => c.y(s)));
  const level = { v: 1, crateLayoutRevision: 1, name: 'Ripcord River (Grey Box)', spawn: c.p(SPAWN, 0, .15), startWarpPad: false, killY: Math.floor(lowest - 26), sky: 'day', keepPlayFog: true, cameraAirLift: 1, jungleStyle: 'greybox', jungleDepthFade: false,
    medalTimes: { gold: 150, silver: 175, bronze: 215 },
    groups: sections.map((s, i) => ({ id: i + 1, nm: `${i + 1}. ${s.name}`, editorOnly: true })),
    atmosphere: { backdrop: 'fog', fallbackRidges: false, fallbackTop: '#9fc3dc', fallbackBottom: '#e9e4d6', fallbackFog: '#d9dfdf', fogEnabled: true, fogNear: 120, fogFar: 430, fogColor: '#cfdde2', ambientSky: '#e6eef6', ambientGround: '#a3947e', ambientIntensity: 1.25, sunColor: '#fff0d6', sunIntensity: 2.3, sunDirection: [.55, .7, -.45], fillColor: '#c5d6e8', fillIntensity: .45, drawDistance: 470, shadowStrength: .62 },
    boulderChase, components: c.out.map(slim) };
  ctx.line.sort((a, b) => a[0] - b[0]); ctx.acts.sort((a, b) => a.s - b.s); ctx.walks.sort((a, b) => a.s - b.s);
  return { level, c, ctx, S, plan, relief, trackY, lineAt: x => between(ctx.line, x) };
}
