import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

// The king of King Tide, without a fight and without a screen: every act of his for the whole of its span, every act broken
// off for every other, and at each step what the fight takes for granted.
//
// `rigs`: what he and his things are made of, and that a skin modelled on it would fit. `acts`: each act after what leads up to it: no number that is none, no joint
// and no place on him that goes too far in one step, feet that stand still, hands that are on what they hold, a blow that
// lands as its act begins, and whatever the fight says is open at the place where it says it is. `pairs`: every act cut short
// by every other, a fifth, half and nine tenths of the way through it. `rest`: that he comes to rest, that the same fight gives the
// same king twice, and what he costs.
//   node tools/king-tide/check-king.mjs [rigs,acts,pairs,rest] [--loud] [--act=slam] [--cost]
const PARTS = ['rigs', 'acts', 'pairs', 'rest'], only = process.argv[2]?.startsWith('--') || !process.argv[2] ? PARTS : process.argv[2].split(','), loud = process.argv.includes('--loud'), one = process.argv.find(a => a.startsWith('--act='))?.slice(6);
assert.ok(only.every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);

const DT = 1 / 60, JOINT = .3, PLACE = .35, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const server = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const { TideKing, RIGS } = await server.ssrLoadModule('/src/boss/tideKing.ts'), { ReviewFight, KING_SHEETS, staffOf } = await server.ssrLoadModule('/src/boss/tideReviewScenes.ts'), { KING_MEASURES } = await server.ssrLoadModule('/src/boss/tideKingRig.ts'), { ACT, AT, BOUNCES, LEAD, ROUND, SETS } = await server.ssrLoadModule('/src/boss/tideTimes.ts'), { rigPlan, tideGrey, tidePaint } = await server.ssrLoadModule('/src/boss/tideProxy.ts'), { exportRig, fitSkin, greyBody, readSkin } = await server.ssrLoadModule('/src/boss/tideSkin.ts');
// (an exporter wants one)
globalThis.FileReader ??= class { readAsArrayBuffer(blob) { void blob.arrayBuffer().then(b => { this.result = b; this.onloadend?.(); }); } readAsDataURL(blob) { void blob.arrayBuffer().then(b => { this.result = `data:application/octet-stream;base64,${Buffer.from(b).toString('base64')}`; this.onloadend?.(); }); } };
const failures = [], fail = (what, how = '') => { failures.push(`${what} ${how}`); };
const smooth = x => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

const HELD = { crown: 'socket_crown', belly: 'socket_belly', navel: 'socket_navel' };

/** What of him is watched: each joint's turn under its parent, and each socket's place in his own space. */
class Watch {
  constructor(king) { this.king = king; this.set = king.rig.set; this.table = this.set.plan.table; this.turns = this.table.map(() => new THREE.Quaternion()); this.places = this.table.map(() => V()); this.at = V(); this.fresh = true; this.worst = { joint: 0, place: 0 }; }
  /** The most a joint turned and a place went in the last step. (A blow is let off its hands, and a landing its feet.) */
  step(at, act) {
    const { set, table, turns, places } = this, q = new THREE.Quaternion(), p = V(), out = { joint: 0, which: '', place: 0, where: '' }, { struck, stamped } = this.king.rig, arm = /^(hand|lowerarm|upperarm|clavicle|elbow|grip|palm|index|middle|ring|thumb)/, leg = /^(thigh|calf|foot|ball|knee|sole)/;
    table.forEach((s, i) => {
      const up = set.plan.parent[i]; q.copy(set.q[i]); if (up >= 0) q.premultiply(set.q[up].clone().invert()); p.copy(set.p[i]).sub(at).applyAxisAngle(UP, -this.king.rig.facing);
      assert.ok([p.x, p.y, p.z, q.x, q.y, q.z, q.w, set.s[i].x, set.s[i].y].every(Number.isFinite), `${act}: ${s.id} is nowhere`);
      if (!this.fresh && !(struck && arm.test(s.id)) && !(stamped && leg.test(s.id))) {
        const turn = 2 * Math.acos(Math.min(1, Math.abs(q.dot(turns[i])))), go = p.distanceTo(places[i]);
        if (turn > out.joint && s.kind !== 'vol') { out.joint = turn; out.which = s.id; } if (s.kind === 'socket' && go > out.place) { out.place = go; out.where = s.id; }
      }
      turns[i].copy(q); places[i].copy(p);
    });
    this.fresh = false; this.worst.joint = Math.max(this.worst.joint, out.joint); this.worst.place = Math.max(this.worst.place, out.place); return out;
  }
}
const socket = (king, name) => king.rig.set.socket(name, V());

if (only.includes('rigs')) {
  // Both the proxy and a fitted skin keep their full silhouette when the king flashes.
  const flash = new THREE.Vector4(1, 1, 1, .3);
  for (const [material, source] of [
    [tideGrey(flash), THREE.ShaderLib.lambert],
    [tidePaint(new THREE.MeshStandardMaterial(), flash), THREE.ShaderLib.standard],
  ]) {
    const shader = { ...source, uniforms: {} };
    material.onBeforeCompile(shader);
    assert.ok(material.depthTest && material.depthWrite && !material.transparent && material.opacity === 1);
    assert.doesNotMatch(shader.fragmentShader, /\b(?:discard|gl_FragDepth(?:EXT)?)\b/, 'the king must stay solid');
    material.dispose();
  }
  const hue = {}, colours = new Map();
  for (const spec of RIGS) {
    const plan = rigPlan(spec), body = greyBody(spec), g = body.geometry(), C = g.getAttribute('color').array, used = new Set(); let open = 0, inward = 0;
    const J = g.getAttribute('skinIndex').array, W = g.getAttribute('skinWeight').array; for (let i = 0; i < J.length; i++) if (W[i] > .001) used.add(plan.table[J[i]].id);
    for (const s of plan.table) if (s.kind === 'vol' && !used.has(s.id)) fail(spec.id, `nothing is painted to ${s.id}`);
    for (const s of plan.table) if (/_l(_|$)/.test(s.id)) { const o = plan.table[plan.index.get(s.id.replace(/_l(?=_|$)/, '_r'))]; if (!o) fail(spec.id, `${s.id} has no other side`); else if (V(...s.head).setX(-s.head[0]).distanceTo(V(...o.head)) > 1e-6) fail(spec.id, `${s.id} and ${o.id} do not mirror`); }
    // Each piece of it closed, and the right side out.
    const P = g.getAttribute('position').array, F = g.index.array, key = i => [0, 1, 2].map(k => Math.round(P[i * 3 + k] * 2e4)).join();
    for (const piece of body.pieces) { let vol = 0; const edges = new Map(); for (let i = piece.from; i < piece.to; i += 3) { const t = [F[i], F[i + 1], F[i + 2]], [a, b, c] = t.map(k => V().fromArray(P, k * 3)); vol += a.dot(b.cross(c)) / 6; for (let k = 0; k < 3; k++) { const u = key(t[k]), v = key(t[(k + 1) % 3]); if (u === v) continue; const back = edges.get(`${v}|${u}`); if (back) { if (back === 1) edges.delete(`${v}|${u}`); else edges.set(`${v}|${u}`, back - 1); } else edges.set(`${u}|${v}`, (edges.get(`${u}|${v}`) ?? 0) + 1); } } if (edges.size) { open++; if (loud) console.log(`   ${spec.id}: ${piece.part} is open`); } if (vol <= 0) { inward++; if (loud) console.log(`   ${spec.id}: ${piece.part} is inside out`); } }
    if (open || inward) fail(spec.id, `${open} pieces open, ${inward} inside out`);
    const most = spec.id === 'king' ? 14000 : spec.id === 'heap' ? 6000 : 1600; if (body.triangles > most) fail(spec.id, `${body.triangles} triangles`);
    // Nothing on him is orange or cyan: those are what the fight says "danger" and "now" in.
    const c = new THREE.Color(), hsl = {}; for (let i = 0; i < C.length; i += 3) { c.setRGB(C[i], C[i + 1], C[i + 2]).getHSL(hsl, THREE.SRGBColorSpace); const h = hsl.h * 360, vivid = hsl.s * (1 - Math.abs(2 * hsl.l - 1)); if (vivid > .3 && ((h > 8 && h < 48) || (h > 165 && h < 205))) colours.set(`${spec.id} #${c.getHexString()}`, vivid.toFixed(2)); }
    hue[spec.id] = body.triangles; g.dispose();
    // What a modeller is given of it fits it again as it is: nothing in it is lost, moved or renamed on the way.
    const { report, meshes } = fitSkin(plan, await readSkin(await exportRig(spec))); if (!report.ok || report.missing.length || report.extra.length || report.triangles !== body.triangles) fail(spec.id, `its own bind pose does not fit it: ${[...report.errors, ...report.warnings].join('; ')}`); else if (loud && report.warnings.length) console.log(`   ${spec.id}: ${report.warnings.join('; ')}`); for (const m of meshes) m.geometry.dispose();
  }
  if (colours.size) fail('colours', [...colours].slice(0, 6).join(' | ')); console.log(`rigs: ${RIGS.length}, triangles ${JSON.stringify(hue)}`);
}

/** How far the middle of a shaft or a point is inside his belly, and his head (m; below 0 it is not). */
const inBelly = (king, p) => { const { set } = king.rig, [a, b, c] = KING_MEASURES.belly, i = set.id('belly_vol'), k = set.s[i], q = p.clone().sub(set.p[i]).applyQuaternion(set.q[i].clone().invert()); return (1 - Math.hypot(q.x / (a * k.x), q.y / (b * k.y), q.z / (c * k.z))) * 1.3; };
const inHead = (king, p) => .62 - p.distanceTo(king.rig.set.at('head_vol').clone().lerp(king.rig.set.at('socket_crown'), .5));
/** What has to be so in the very step in which a blow lands. */
const palms = (most, sides = ['l', 'r']) => (king, _k, bad) => { for (const S of sides) if (king.rig.offBelly(S) > most) bad(`a palm is ${king.rig.offBelly(S).toFixed(2)} m off his belly`); };
const soles = (king, k, bad) => { for (const S of ['l', 'r']) { const y = king.rig.sole(S, V()).y - k.at.y; if (Math.abs(y) > .12) bad(`a sole is ${y.toFixed(2)} m off the stool`); } };
const LANDS = { boom: palms(.1), sitBoom: palms(.1), floatBoom: palms(.1), pat: palms(.16, ['l']), land: soles, thud: (king, k, bad) => { if (k.count === 1) soles(king, k, bad); },
  // (the stool has begun to go down under it by then)
  slam: (king, k, bad, { stools }) => { const d = king.rig.head(V()).distanceTo(stools.find(s => Math.hypot(s.at.x - k.target.x, s.at.z - k.target.z) < .5)?.at ?? k.target); if (d > .15) bad(`its head is ${d.toFixed(2)} m from the stool as it lands`); },
  // (whatever he throws is in the hand it goes from)
  lob: (king, k, bad, { nuts }) => { const n = nuts[k.side < 0 ? 0 : 1], S = k.side < 0 ? 'r' : 'l', d = king.rig.set.at(`palm_${S}`).distanceTo(n.at); if (d > .75) bad(`the coconut is ${d.toFixed(2)} m from the palm it leaves`); } };
/** Each act as the review page makes it up, once for each kind of it there is; and rows of them, as the fight has them one after the other. `lasts`: so much of each is seen (s). */
const COUNTS = { dropped: [1, 2, 3], thud: [1, 2, 3], bounced: Array.from({ length: BOUNCES }, (_, i) => i + 1), land: [0, 1], pat: [1, 4], lobUp: [1, 2], lob: [1, 2] }, SIDES = { sweep: [-1], sweepUp: [-1], peek: [1, -1], spun: [1, -1] };
const CASES = [...Object.keys(KING_SHEETS).flatMap(act => (COUNTS[act] ?? [undefined]).flatMap(count => (SIDES[act] ?? [1]).map(side => ({ name: `${act}${count === undefined ? '' : ` ${count}`}${side < 0 ? ' other side' : ''}`, act, count, side })))),
  { name: 'there and back', act: 'sweep', then: ['sweep'], side: -1 },
  { name: 'a blow on the heels of another', act: 'slam', then: ['slamUp', 'slam', 'wedged'] },
  { name: 'a chain', act: 'pat', count: 2, then: ['pat', 'crouch', 'leap', 'land', 'crouch', 'leap', 'land', 'winded'], counts: [2, 1, 1, 1, 1, 0, 0, 0, 0], places: { crouch: 'C', leap: 'C' } },
  { name: 'getting the hang of it', act: 'squeeze', span: ACT.squeeze.span * .62 },
  ...[1, 2].map(count => ({ name: `nobody to throw ${count > 1 ? 'them' : 'it'} at`, act: 'lobUp', count, then: ['throne'], lasts: [ACT.lobUp.span - LEAD] })),
  { name: 'two swells', act: 'boom', then: ['boomUp', 'boom'], lasts: [.1] },
  { name: 'drumming', act: 'sitUp', then: ['sitBoom', 'sitUp', 'sitBoom'] }];
/** A case, step by step: a king who is in it, and the fight he is in. */
function* played(king, { act, count, side, span, then, lasts = [], counts = [] }) {
  const fight = new ReviewFight({ part: 'king', act, count, side, span, then }), first = fight.turns.length - 1 - (then?.length ?? 0); lasts.forEach((s, i) => { fight.length += s - fight.turns[first + i].lasts; fight.turns[first + i].lasts = s; }); counts.forEach((n, i) => { fight.turns[first + i].count = n; });
  king.cut(fight.scene); for (;;) { fight.step(DT); if (fight.cut) king.cut(fight.scene); else king.update(DT, fight.scene); yield fight; }
}
const ACTS = Object.keys(KING_SHEETS), THESE = one ? one.split(',') : ACTS;

if (only.includes('acts')) {
  const king = new TideKing(), table = [];
  for (const c of CASES) {
    if (one && !THESE.includes(c.act)) continue;
    const watch = new Watch(king), seen = { joint: 0, place: 0, feet: 0, sole: 0, grip: 0, open: 0, late: 0, belly: 0, head: 0 }, at = {}, { rig } = king; let stood = {}, serial = null, n = 0, told = new Set();
    const most = (what, how, where) => { if (how > seen[what]) { seen[what] = how; at[what] = where; } }, bad = what => { if (!told.has(what.slice(0, 20))) { told.add(what.slice(0, 20)); fail(c.name, what); } };
    for (const f of played(king, c)) {
      const { scene, t } = f, k = scene.king, now = `${k.act} ${k.t.toFixed(2)}`; if (f.cut) watch.fresh = true; const step = watch.step(k.at, now); if (++n === 1) { serial = k.serial; continue; }
      most('joint', step.joint, `${step.which} in ${now}`); most('place', step.place, `${step.where} in ${now}`);
      for (const S of ['l', 'r']) {
        // A foot that is down is where it was put, and on what he stands on.
        const down = rig.standing(S), sole = rig.sole(S, V()); if (down) most('sole', rig.offPrint(S), now); if (down && stood[S] && !f.cut) most('feet', Math.hypot(sole.x - stood[S].x, sole.z - stood[S].z), now); stood[S] = down ? sole : null; most('grip', rig.offStaff(S) ?? 0, `${S} in ${now}`);
      }
      // What is open of him is where the fight says it is. (He is a moment on his way there.)
      const wait = { land: .33, bounced: .5, wedged: .3, winded: .08, spun: Infinity }[k.act] ?? 0; if (k.open !== 'no' && k.t >= wait) most('open', socket(king, HELD[k.open]).distanceTo(k.openAt), now);
      if (k.serial !== serial) { serial = k.serial; LANDS[k.act]?.(king, k, what => bad(`${what} (${now})`), scene); }
      // (the pole bends as it is torn round from where it hung: for the first tenth of a second its head is behind)
      if (k.act === 'sweep' && k.t > .1) { const head = rig.head(V()).sub(k.at), off = Math.atan2(head.x, head.z) - k.swing; most('late', Math.abs(Math.atan2(Math.sin(off), Math.cos(off))), now); if (Math.abs(head.y - 2.2) > .15) bad(`the staff is ${head.y.toFixed(2)} m up (${now})`); }
      if (k.act === 'wedged' && k.t > .05) { const d = rig.head(V()).distanceTo(k.staffHead); if (d > .12) bad(`its head has come ${d.toFixed(2)} m out (${now})`); }
      if (king.staff.shown && k.staff !== 'heap') for (let s = .1; s < 5; s += .2) { const p = rig.onStaff(s, V()); most('belly', inBelly(king, p), now); most('head', inHead(king, p), now); }
      if (t > f.length + (c.act === 'idle' ? 6 : .3)) break;
    }
    table.push([c.name, seen, at]);
    for (const [what, limit, how] of [['joint', JOINT, x => `${x.toFixed(2)} rad in a step: ${at.joint}`], ['place', PLACE, x => `${x.toFixed(2)} m in a step: ${at.place}`], ['feet', .001, x => `a foot that stands slips ${(x * 1000).toFixed(1)} mm in a step: ${at.feet}`], ['sole', .02, x => `a foot that stands is ${(x * 100).toFixed(1)} cm off its print: ${at.sole}`],
      ['grip', .02, x => `a hand is ${(x * 100).toFixed(1)} cm off his staff: ${at.grip}`], ['open', .15, x => `what is open is ${x.toFixed(2)} m from where it is said to be in ${at.open}`], ['late', .07, x => `the staff that is seen is ${x.toFixed(2)} rad behind the one that hits, in ${at.late}`],
      ['belly', .18, x => `his staff is ${x.toFixed(2)} m inside his belly in ${at.belly}`], ['head', .1, x => `his staff is ${x.toFixed(2)} m inside his head in ${at.head}`]]) if (seen[what] > limit) fail(c.name, how(seen[what]));
  }
  if (loud) { console.log('  ', ''.padEnd(32), ...['joint', 'place', 'sole', 'grip', 'open', 'late', 'belly', 'head'].map(w => w.padStart(6))); for (const [name, o, at] of table) console.log('  ', name.padEnd(32), ...[o.joint, o.place, o.sole * 100, o.grip * 100, o.open, o.late, o.belly, o.head].map(v => v.toFixed(2).padStart(6)), at.joint, '|', at.place); }
  const worst = what => Math.max(...table.map(([, o]) => o[what])).toFixed(2); console.log(`acts: ${table.length}; most a joint turns in a step ${worst('joint')} rad, most a place goes ${worst('place')} m; his staff is at the most ${worst('late')} rad behind its blow, and ${worst('belly')} m in his belly`); king.dispose();
}

/** What he does in more than one round, wherever it is shown on the page. */
const ALWAYS = new Set(['idle', 'boomUp', 'boom', 'sit', 'sitUp', 'sitBoom', 'laugh']);
/** A king who does whatever he is told where he stands: any act may follow any other of its own round and of those next to it. */
class Puppet {
  constructor() {
    this.f = new ReviewFight({ part: 'king', act: 'idle' }); const { scene } = this.f; this.scene = scene; this.k = scene.king; this.was = 'hand'; const me = this; Object.defineProperty(this.k, 'staff', { configurable: true, get: () => me.staff, set() { /* ours */ } }); this.staff = 'hand'; this.home = V(0, 0, -4.42); this.k.at.copy(this.home); this.k.yaw = 0;
  }
  play(act) {
    const { k } = this; k.act = act; k.t = 0; k.serial++; k.span = ACT[act].span; k.from.copy(k.at); k.open = 'no'; k.count = act === 'thud' || act === 'dropped' ? 1 + k.serial % 3 : act === 'bounced' ? 1 + k.serial % BOUNCES : 1; k.side = /^sweep/.test(act) ? -1 : k.serial % 2 ? 1 : -1;
    const round = KING_SHEETS[act].round; this.staff = staffOf(act, 0, this.staff, round); const to = act === 'squeeze' ? [3.5, 0, 3] : act === 'leap' ? [4.2, 0, 5.8] : act === 'flounder' ? [4.2, 0, 5.8] : act === 'topple' ? [0, -1.8, 13.6] : act === 'swept' ? [14, 0, -30] : ['slamUp', 'slam', 'wedged', 'freed', 'giveUp'].includes(act) ? [0, act === 'slamUp' || act === 'slam' ? 1.6 : .06, 4.42] : [0, 0, 0]; k.target.copy(k.at).add(V(...to)); k.staffHead.copy(k.target).setY(k.at.y + .1); if (act === 'sweepUp' || act === 'sweep') k.swing = k.yaw - k.side * 2.4;
  }
  step() {
    const { k } = this, u = Math.min(1, (k.t += DT) / k.span); this.staff = staffOf(k.act, k.t, this.staff, KING_SHEETS[k.act].round); this.scene.events.length = 0; this.scene.time += DT;
    if (k.act === 'squeeze' || k.act === 'flounder' || k.act === 'swept') k.at.lerpVectors(k.from, k.target, smooth(u)); else if (k.act === 'leap' || k.act === 'topple') { k.at.lerpVectors(k.from, k.target, u); k.at.y += 4 * (k.act === 'leap' ? 5.4 : 3.6) * u * (1 - u); }
    if (k.act === 'sweep') k.swing = k.yaw - k.side * SETS + k.side * Math.PI * 2 / ROUND * Math.min(ROUND, k.t);
    // (what is open in it is where the fight has it, over what he stands on)
    k.open = k.act === 'wedged' ? 'belly' : k.act === 'winded' ? 'crown' : k.act === 'afloat' ? 'navel' : 'no'; if (k.open !== 'no') k.openAt.copy(k.at).add(V(Math.sin(k.yaw) * (k.open === 'belly' ? .9 : 0), k.open === 'belly' ? 2.7 : k.open === 'crown' ? 4.5 : 1.72, Math.cos(k.yaw) * (k.open === 'belly' ? .9 : 0)));
  }
}
/** Those in which something of him is open: it has to be where it is said to be before they are a second old. */
const OPEN = new Set(['wedged', 'winded', 'afloat']);
if (only.includes('pairs')) {
  const king = new TideKing(), { rig } = king, bad = new Map(), worst = {}, from = performance.now(); let runs = 0, steps = 0;
  /** Too much of something, and in which act; told once for each, with the worst of it. */
  const note = (what, how, most, unit, key, at) => { worst[what] = Math.max(worst[what] ?? 0, how); if (how <= most) return; const was = bad.get(key); if (!was || how > was.how) bad.set(key, { how, unit, at, n: (was?.n ?? 0) + 1 }); else was.n++; };
  for (const a of THESE) for (const cut of [.2, .5, .9]) for (const b of ACTS) {
    if (Math.abs(KING_SHEETS[b].round - KING_SHEETS[a].round) > 1 && !ALWAYS.has(a) && !ALWAYS.has(b)) continue; // (he never gets there in one step: K, L and a death put him there, and that is a cut)
    const p = new Puppet(), { k } = p, stood = {}; p.play(a); king.cut(p.scene); const watch = new Watch(king);
    const step = act => {
      king.update(DT, p.scene); steps++; const at = `${a} ${Math.round(cut * 100)}% > ${act} ${k.t.toFixed(2)}`, s = watch.step(k.at, at);
      note('turn', s.joint, JOINT, 'rad', `${act}: ${s.which}`, at); note('way', s.place, PLACE, 'm', `${act}: ${s.where}`, at);
      for (const S of ['l', 'r']) {
        const down = rig.standing(S), sole = rig.sole(S, V()); if (down && stood[S]) note('slip', Math.hypot(sole.x - stood[S].x, sole.z - stood[S].z), .001, 'm', `${act}: a foot that stands slips`, at); if (down) note('sole', rig.offPrint(S), .03, 'm', `${act}: a foot that stands is off its print`, at); stood[S] = down ? sole : null;
        note('grip', rig.offStaff(S) ?? 0, .05, 'm', `${act}: a hand is off his staff`, at);
      }
      if (k.open !== 'no' && k.t > .9) note('open', socket(king, HELD[k.open]).distanceTo(k.openAt), .15, 'm', `${act}: what is open is somewhere else`, at);
    };
    for (let t = 0; t < Math.min(1.4, ACT[a].span) * cut; t += DT) { p.step(); step(a); } p.play(b); step(b); for (let t = 0; t < (OPEN.has(b) ? .95 : .6); t += DT) { p.step(); step(b); } runs++;
  }
  const list = [...bad].sort((x, y) => y[1].how - x[1].how); if (loud) for (const [key, o] of list) console.log(`   ${key.padEnd(44)} ${o.how.toFixed(3)} ${o.unit}  ${String(o.n).padStart(5)} times, worst in ${o.at}`);
  for (const [key, o] of list.slice(0, 12)) fail(`pairs ${key}`, `${o.how.toFixed(3)} ${o.unit}, ${o.n} times (${o.at})`);
  console.log(`pairs: ${runs} runs, ${steps} steps in ${((performance.now() - from) / 1000).toFixed(1)} s; at the most a joint turns ${worst.turn.toFixed(2)} rad in a step and a place goes ${worst.way.toFixed(2)} m, a hand is ${(worst.grip * 100).toFixed(1)} cm off his staff, a sole ${(worst.sole * 1000).toFixed(1)} mm off its print, and what is open ${(worst.open * 100).toFixed(0)} cm from where it is said to be`); king.dispose();
}

if (only.includes('rest')) {
  const from = performance.now(), king = new TideKing(), built = performance.now() - from, times = [], prints = [];
  // A stationary rider on the sand needs a real sightline past the crown, including on a phone.
  const { TideShot } = await server.ssrLoadModule('/src/boss/tideShot.ts');
  const { scene } = new ReviewFight({ part: 'king', act: 'idle' });
  const feet = scene.rider.at, eye = V(), aim = V(), ray = new THREE.Raycaster(), solids = [];
  king.cut(scene); king.present(1); king.root.updateMatrixWorld(true);
  king.root.traverseVisible(o => { if (o.isMesh) solids.push(o); });
  assert.ok(solids.length);
  for (const aspect of [16 / 9, 428 / 926]) for (const behind of [2, 3.5, 5]) {
    feet.copy(scene.king.at).add(V(0, 0, -behind));
    const lens = new TideShot(aspect < 1);
    lens.cut(scene); lens.solve(scene, feet, eye, aim, aspect);
    assert.ok(eye.z > aim.z && eye.x === aim.x, 'the shot still faces north');
    const toHead = V(0, 2.25, 0).add(feet).sub(eye);
    ray.far = toHead.length(); ray.set(eye, toHead.normalize());
    assert.equal(ray.intersectObjects(solids, false).length, 0, `king covers the rider ${behind} m behind him at aspect ${aspect}`);
  }
  // The same fight twice over: the same king.
  for (let pass = 0; pass < 2; pass++) { const p = new Puppet(), out = []; p.play('idle'); king.cut(p.scene); for (const act of ACTS) { p.play(act); for (let i = 0; i < 24; i++) { p.step(); const t = performance.now(); king.update(DT, p.scene); times.push(performance.now() - t); } for (const s of ['socket_crown', 'palm_l', 'palm_r', 'sole_l']) out.push(...socket(king, s).toArray()); } prints.push(out); }
  { const i = prints[0].findIndex((x, i) => x !== prints[1][i]); if (i >= 0) fail('rest', `the same fight twice, and another king from ${ACTS[Math.floor(i / 12)]} on`); }
  // Whatever he has been doing, four seconds later he stands and breathes.
  let least = 0, which = ''; for (const act of ACTS) { const p = new Puppet(); p.play(act); king.cut(p.scene); for (let i = 0; i < 40; i++) { p.step(); king.update(DT, p.scene); } p.play('idle'); const watch = new Watch(king); for (let i = 0; i < 240; i++) { p.step(); king.update(DT, p.scene); watch.step(p.k.at, act); } for (let i = 0; i < 30; i++) { p.step(); king.update(DT, p.scene); const s = watch.step(p.k.at, act); if (s.place > least) { least = s.place; which = `${s.where} after ${act}`; } } }
  if (least > .02) fail('rest', `${which} still goes ${(least * 1000).toFixed(0)} mm a step`);
  // Half way between two steps he is half way between them.
  { const p = new Puppet(); p.play('slamUp'); king.cut(p.scene); for (let i = 0; i < 88; i++) { p.step(); king.update(DT, p.scene); } const bone = king.rig.set.bones[king.rig.set.id('hand_r')], where = a => { king.present(a, p.scene); king.root.updateMatrixWorld(true); return bone.getWorldPosition(V()); }, a = where(0), b = where(1), c = where(.5); if (c.distanceTo(a.clone().lerp(b, .5)) > .05 || where(1).distanceTo(socket(king, 'hand_r')) > 1e-6) fail('present', 'between two steps he is somewhere else'); }
  times.sort((x, y) => x - y); const mean = times.reduce((s, t) => s + t, 0) / times.length; console.log(`rest: built in ${built.toFixed(0)} ms (once warm), a step ${mean.toFixed(3)} ms on average, ${times[Math.floor(times.length * .99)].toFixed(2)} ms at the most of 99 in 100; at rest he moves ${(least * 1000).toFixed(1)} mm a step (${which})`);
  if (mean > .5 && process.argv.includes('--cost')) fail('cost', `${mean.toFixed(2)} ms a step`); const freed = new Set(); king.root.traverse(o => { if (o.isMesh) { o.geometry.addEventListener('dispose', () => freed.add(o.geometry.uuid)); for (const m of [o.material].flat()) m.addEventListener('dispose', () => freed.add(m.uuid)); } }); const all = new Set(); king.root.traverse(o => { if (o.isMesh) { all.add(o.geometry.uuid); for (const m of [o.material].flat()) all.add(m.uuid); } }); king.dispose(); if (freed.size !== all.size) fail('dispose', `${all.size - freed.size} of ${all.size} things are left behind`);
}

await server.close();
if (failures.length) { console.log(`\n${failures.length} not as it should be:`); for (const f of failures) console.log(`  ${f}`); process.exit(1); } console.log('the king is all right');
