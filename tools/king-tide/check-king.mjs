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
//   node tools/king-tide/check-king.mjs [rigs,acts,pairs,rest] [--loud] [--act=slam]
const PARTS = ['rigs', 'acts', 'pairs', 'rest'], only = process.argv[2]?.startsWith('--') || !process.argv[2] ? PARTS : process.argv[2].split(','), loud = process.argv.includes('--loud'), one = process.argv.find(a => a.startsWith('--act='))?.slice(6);
assert.ok(only.every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);

const DT = 1 / 60, JOINT = .3, PLACE = .35, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const server = await createServer({ appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const { TideKing, RIGS } = await server.ssrLoadModule('/src/boss/tideKing.ts'), { ReviewFight, KING_SHEETS } = await server.ssrLoadModule('/src/boss/tideReviewScenes.ts'), { rigPlan } = await server.ssrLoadModule('/src/boss/tideProxy.ts'), { exportRig, fitSkin, greyBody, readSkin } = await server.ssrLoadModule('/src/boss/tideSkin.ts');
// (an exporter wants one)
globalThis.FileReader ??= class { readAsArrayBuffer(blob) { void blob.arrayBuffer().then(b => { this.result = b; this.onloadend?.(); }); } readAsDataURL(blob) { void blob.arrayBuffer().then(b => { this.result = `data:application/octet-stream;base64,${Buffer.from(b).toString('base64')}`; this.onloadend?.(); }); } };
const failures = [], fail = (what, how = '') => { failures.push(`${what} ${how}`); };
const smooth = x => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** His staff as the fight has it in each act. */
const staffOf = (act, t, was, round) => act === 'heap' || act === 'wake' ? 'heap' : ['rise', 'slamUp', 'sweepUp', 'sweep'].includes(act) ? 'hand' : ['slam', 'wedged', 'spun'].includes(act) ? 'wedged' : act === 'freed' ? t < .3 ? 'wedged' : 'hand' : act === 'giveUp' || was === 'left' ? 'left' : was === 'heap' && act !== 'rise' ? 'heap' : round > 1 ? 'gone' : 'hand';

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

/** What is open of him, and where, as the fight has it (tideEncounter.ts): his belly a little before him, his navel high over the water, his crown as soon as he is down. */
function opens(k, sea, scene) {
  // (the stool under him goes down as a log does: at once, a little too far, and back)
  if (k.act === 'land') { if (k.log?.serial !== k.serial) k.log = { y: 0, v: -15, serial: k.serial }; } else if (k.act !== 'winded' && k.act !== 'crowned') k.log = null; const { log } = k; if (log) { log.v += (90 * (-2.5 - log.y) - 13 * log.v) * DT; log.y += log.v * DT; k.at.y = sea + 1.6 + log.y; for (const s of scene.stools) if (Math.hypot(s.at.x - k.at.x, s.at.z - k.at.z) < .1) s.at.y = k.at.y; }
  if (k.act === 'wedged' || (k.act === 'spun' && k.t < 0)) k.openAt.set(k.at.x + Math.sin(k.yaw) * .9, k.at.y + 2.7, k.at.z + Math.cos(k.yaw) * .9);
  if (k.act === 'land' && k.count === 0) { k.open = 'crown'; k.openAt.set(k.at.x, sea + 3.6, k.at.z); } if (k.open === 'navel') k.openAt.set(k.at.x, k.at.y + 1.72, k.at.z); if (k.act === 'bounced' && k.t > .3) { k.open = 'navel'; k.openAt.set(k.at.x, k.at.y + 1.72, k.at.z); }
}
/** What leads up to some of them, with the times the fight gives it. */
const DOWN = [['pat', .45], ['crouch', 1.05], ['leap', .9], ['land', .26]], STUCK = [['idle', .3], ['slamUp', 1.45], ['slam', .2], ['wedged', 1.3]];
const BEFORE = { wedged: STUCK.slice(0, 3), spun: STUCK, giveUp: STUCK, freed: STUCK, land: DOWN.slice(0, 3), winded: DOWN, crowned: [...DOWN, ['winded', 1.1]], sweep: [['idle', .5], ['sweepUp', 1.1]] };
/** One act of his after what leads up to it, as the review page makes it up; with the staff the fight would give him. */
function* played(king, act, o = {}) {
  const fight = new ReviewFight({ part: 'king', act, ...o }), k = fight.scene.king, before = BEFORE[act]; if (before) { fight.acts.length = 0; for (const [name, span] of [...before, [act, KING_SHEETS[act].span]]) fight.acts.push({ act: name, span }); fight.t = -before.reduce((s, [, span]) => s + span, 0); fight.phase = fight.inAct = 0; fight.begin(); fight.write(0); } let was = act === 'heap' || act === 'wake' || act === 'rise' ? 'heap' : 'hand';
  Object.defineProperty(k, 'staff', { configurable: true, get: () => staffOf(k.act, k.t, was, fight.scene.round), set() { /* the fight's */ } }); king.cut(fight.scene);
  if (act === 'winded' || act === 'crowned') k.count = 0; for (;;) { was = k.staff; fight.step(DT); opens(k, fight.scene.water.level, fight.scene);
    king.update(DT, fight.scene); yield fight; }
}
const ACTS = Object.keys(KING_SHEETS), THESE = one ? one.split(',') : ACTS;

if (only.includes('acts')) {
  const king = new TideKing(), table = [];
  for (const act of THESE) for (const count of act === 'dropped' || act === 'thud' || act === 'bounced' ? [1, 2, 3] : act === 'land' ? [0, 1] : [1]) for (const side of act === 'sweep' || act === 'peek' || act === 'spun' || act === 'sweepUp' ? [1, -1] : [1]) {
    const watch = new Watch(king), name = `${act}${count > 1 || act === 'land' ? ` ${count}` : ''}${side < 0 ? ' other side' : ''}`, seen = { joint: 0, place: 0, feet: 0, sole: 0, grip: 0, open: 0 }; let which = '', where = '', stood = {}, began = null, n = 0;
    for (const f of played(king, act, { count, side })) {
      const { scene, t } = f, k = scene.king, { rig } = king, step = watch.step(k.at, `${k.act} ${k.t.toFixed(2)}`); if (++n === 1) continue;
      if (step.joint > seen.joint) { seen.joint = step.joint; which = `${step.which} in ${k.act} ${k.t.toFixed(2)}`; } if (step.place > seen.place) { seen.place = step.place; where = `${step.where} in ${k.act} ${k.t.toFixed(2)}`; }
      for (const S of ['l', 'r']) {
        // A foot that is down is where it was put, and on what he stands on.
        const down = rig.standing(S), at = rig.sole(S, V()); if (down) seen.sole = Math.max(seen.sole, rig.offPrint(S)); if (down && stood[S]) seen.feet = Math.max(seen.feet, Math.hypot(at.x - stood[S].x, at.z - stood[S].z)); stood[S] = down ? at.clone() : null;
        const off = rig.offStaff(S); if (off !== null && off > seen.grip) { seen.grip = off; seen.held = `${S} in ${k.act} ${k.t.toFixed(2)}`; }
      }
      const held = k.open !== 'no' && act !== 'swept' && !(k.act === 'land' && k.t < .33) && !(k.act === 'bounced' && k.t < .3) && !(k.act === 'winded' && k.t < .08) && !(k.act === 'wedged' && k.t < .3); if (held) { const d = socket(king, { crown: 'socket_crown', belly: 'socket_belly', navel: 'socket_navel' }[k.open]).distanceTo(k.openAt); if (d > seen.open) { seen.open = d; seen.when = `${k.act} ${k.t.toFixed(2)}`; } }
      if (t >= -1e-6 && began === null) {
        // The blow: in the very step its act begins.
        began = t; const palm = S => rig.offBelly(S), head = rig.head(V());
        if (act === 'slam' && head.distanceTo(k.target) > .15) fail(name, `its head is ${head.distanceTo(k.target).toFixed(2)} m from the stool as it lands`);
        if (['boom', 'sitBoom', 'floatBoom'].includes(act)) for (const S of ['l', 'r']) if (palm(S) > .1) fail(name, `a palm is ${palm(S).toFixed(2)} m off his belly`);
        if (act === 'pat' && palm('l') > .16) fail(name, `the palm is ${palm('l').toFixed(2)} m off his belly`);
        if (act === 'land' || (act === 'thud' && count === 1)) for (const S of ['l', 'r']) { const y = rig.sole(S, V()).y - k.at.y; if (Math.abs(y) > .12) fail(name, `a sole is ${y.toFixed(2)} m off the stool`); }
      }
      if (act === 'sweep' && t > 0 && t < .79) { const head = rig.head(V()).sub(k.at), bearing = Math.atan2(head.x, head.z), off = Math.abs(Math.atan2(Math.sin(bearing - k.swing), Math.cos(bearing - k.swing))); if (off > .05) fail(name, `the staff is ${off.toFixed(2)} rad behind`); if (Math.abs(head.y - 2.2) > .15) fail(name, `the staff is ${head.y.toFixed(2)} m up`); }
      if (act === 'wedged' && t > .05 && rig.head(V()).distanceTo(k.staffHead) > .12) fail(name, `its head has come ${rig.head(V()).distanceTo(k.staffHead).toFixed(2)} m out`);
      if (t > k.span + (act === 'idle' ? 6 : .3)) break;
    }
    table.push([name, seen.joint.toFixed(2), seen.place.toFixed(2), (seen.sole * 100).toFixed(1), (seen.grip * 100).toFixed(1), seen.open.toFixed(2), which, where]);
    if (seen.joint > JOINT) fail(name, `${which}: ${seen.joint.toFixed(2)} rad in a step`); if (seen.place > PLACE) fail(name, `${where}: ${seen.place.toFixed(2)} m in a step`); if (seen.feet > .001) fail(name, `a foot that stands slips ${(seen.feet * 1000).toFixed(1)} mm in a step`); if (seen.sole > .02) fail(name, `a foot that stands is ${(seen.sole * 100).toFixed(1)} cm off its print`); if (seen.grip > .02) fail(name, `a hand is ${(seen.grip * 100).toFixed(1)} cm off his staff: ${seen.held}`); if (seen.open > .15) fail(name, `what is open is ${seen.open.toFixed(2)} m from where it is said to be in ${seen.when}`);
  }
  if (loud) for (const row of table) console.log('  ', row[0].padEnd(20), ...row.slice(1, 6).map(v => v.padStart(6)), row[6], '|', row[7]);
  console.log(`acts: ${table.length}; most a joint turns in a step ${Math.max(...table.map(r => +r[1]))} rad, most a place goes ${Math.max(...table.map(r => +r[2]))} m`); king.dispose();
}

/** A king who does whatever he is told where he stands: any act may follow any other. */
class Puppet {
  constructor() {
    this.f = new ReviewFight({ part: 'king', act: 'idle' }); const { scene } = this.f; this.scene = scene; this.k = scene.king; this.was = 'hand'; const me = this; Object.defineProperty(this.k, 'staff', { configurable: true, get: () => me.staff, set() { /* ours */ } }); this.staff = 'hand'; this.home = V(0, 0, -4.42); this.k.at.copy(this.home); this.k.yaw = 0;
  }
  play(act) {
    const { k } = this; k.act = act; k.t = 0; k.serial++; k.span = KING_SHEETS[act].span; k.from.copy(k.at); k.open = 'no'; k.count = act === 'thud' || act === 'dropped' ? 1 + k.serial % 3 : 1; k.side = k.serial % 2 ? 1 : -1;
    const round = KING_SHEETS[act].round; this.staff = staffOf(act, 0, this.staff, round); const to = act === 'squeeze' ? [3.5, 0, 3] : act === 'leap' ? [4.2, 0, 5.8] : act === 'flounder' ? [4.2, 0, 5.8] : act === 'topple' ? [0, -1.8, 13.6] : act === 'swept' ? [14, 0, -30] : ['slamUp', 'slam', 'wedged', 'freed', 'giveUp'].includes(act) ? [0, act === 'slamUp' || act === 'slam' ? 1.6 : .06, 4.42] : [0, 0, 0]; k.target.copy(k.at).add(V(...to)); k.staffHead.copy(k.target).setY(k.at.y + .1); if (act === 'sweepUp' || act === 'sweep') k.swing = k.yaw - k.side * 2.4;
  }
  step() {
    const { k } = this, u = Math.min(1, (k.t += DT) / k.span); this.staff = staffOf(k.act, k.t, this.staff, KING_SHEETS[k.act].round); this.scene.events.length = 0; this.scene.time += DT;
    if (k.act === 'squeeze' || k.act === 'flounder' || k.act === 'swept') k.at.lerpVectors(k.from, k.target, smooth(u)); else if (k.act === 'leap' || k.act === 'topple') { k.at.lerpVectors(k.from, k.target, u); k.at.y += 4 * (k.act === 'leap' ? 5.4 : 3.6) * u * (1 - u); }
    if (k.act === 'sweep') k.swing = k.yaw - k.side * 2.4 + k.side * Math.PI * 2 / .8 * Math.min(.8, k.t);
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
    const p = new Puppet(), { k } = p, stood = {}; p.play(a); king.cut(p.scene); const watch = new Watch(king);
    const step = act => {
      king.update(DT, p.scene); steps++; const at = `${a} ${Math.round(cut * 100)}% > ${act} ${k.t.toFixed(2)}`, s = watch.step(k.at, at);
      note('turn', s.joint, JOINT, 'rad', `${act}: ${s.which}`, at); note('way', s.place, PLACE, 'm', `${act}: ${s.where}`, at);
      for (const S of ['l', 'r']) {
        const down = rig.standing(S), sole = rig.sole(S, V()); if (down && stood[S]) note('slip', Math.hypot(sole.x - stood[S].x, sole.z - stood[S].z), .001, 'm', `${act}: a foot that stands slips`, at); if (down) note('sole', rig.offPrint(S), .03, 'm', `${act}: a foot that stands is off its print`, at); stood[S] = down ? sole : null;
        note('grip', rig.offStaff(S) ?? 0, .05, 'm', `${act}: a hand is off his staff`, at);
      }
      if (k.open !== 'no' && k.t > .9) note('open', socket(king, { crown: 'socket_crown', belly: 'socket_belly', navel: 'socket_navel' }[k.open]).distanceTo(k.openAt), .15, 'm', `${act}: what is open is somewhere else`, at);
    };
    for (let t = 0; t < Math.min(1.4, KING_SHEETS[a].span) * cut; t += DT) { p.step(); step(a); } p.play(b); step(b); for (let t = 0; t < (OPEN.has(b) ? .95 : .6); t += DT) { p.step(); step(b); } runs++;
  }
  const list = [...bad].sort((x, y) => y[1].how - x[1].how); if (loud) for (const [key, o] of list) console.log(`   ${key.padEnd(44)} ${o.how.toFixed(3)} ${o.unit}  ${String(o.n).padStart(5)} times, worst in ${o.at}`);
  for (const [key, o] of list.slice(0, 12)) fail(`pairs ${key}`, `${o.how.toFixed(3)} ${o.unit}, ${o.n} times (${o.at})`);
  console.log(`pairs: ${runs} runs, ${steps} steps in ${((performance.now() - from) / 1000).toFixed(1)} s; at the most a joint turns ${worst.turn.toFixed(2)} rad in a step and a place goes ${worst.way.toFixed(2)} m, a hand is ${(worst.grip * 100).toFixed(1)} cm off his staff, a sole ${(worst.sole * 1000).toFixed(1)} mm off its print, and what is open ${(worst.open * 100).toFixed(0)} cm from where it is said to be`); king.dispose();
}

if (only.includes('rest')) {
  const from = performance.now(), king = new TideKing(), built = performance.now() - from, times = [], prints = [];
  // The same fight twice over: the same king.
  for (let pass = 0; pass < 2; pass++) { const p = new Puppet(), out = []; p.play('idle'); king.cut(p.scene); for (const act of ACTS) { p.play(act); for (let i = 0; i < 24; i++) { p.step(); const t = performance.now(); king.update(DT, p.scene); times.push(performance.now() - t); } for (const s of ['socket_crown', 'palm_l', 'palm_r', 'sole_l']) out.push(...socket(king, s).toArray()); } prints.push(out); }
  { const i = prints[0].findIndex((x, i) => x !== prints[1][i]); if (i >= 0) fail('rest', `the same fight twice, and another king from ${ACTS[Math.floor(i / 12)]} on`); }
  // Whatever he has been doing, four seconds later he stands and breathes.
  let least = 0, which = ''; for (const act of ACTS) { const p = new Puppet(); p.play(act); king.cut(p.scene); for (let i = 0; i < 40; i++) { p.step(); king.update(DT, p.scene); } p.play('idle'); const watch = new Watch(king); for (let i = 0; i < 240; i++) { p.step(); king.update(DT, p.scene); watch.step(p.k.at, act); } for (let i = 0; i < 30; i++) { p.step(); king.update(DT, p.scene); const s = watch.step(p.k.at, act); if (s.place > least) { least = s.place; which = `${s.where} after ${act}`; } } }
  if (least > .02) fail('rest', `${which} still goes ${(least * 1000).toFixed(0)} mm a step`);
  // Half way between two steps he is half way between them.
  { const p = new Puppet(); p.play('slamUp'); king.cut(p.scene); for (let i = 0; i < 88; i++) { p.step(); king.update(DT, p.scene); } const bone = king.rig.set.bones[king.rig.set.id('hand_r')], where = a => { king.present(a, p.scene); king.root.updateMatrixWorld(true); return bone.getWorldPosition(V()); }, a = where(0), b = where(1), c = where(.5); if (c.distanceTo(a.clone().lerp(b, .5)) > .05 || where(1).distanceTo(socket(king, 'hand_r')) > 1e-6) fail('present', 'between two steps he is somewhere else'); }
  times.sort((x, y) => x - y); const mean = times.reduce((s, t) => s + t, 0) / times.length; console.log(`rest: built in ${built.toFixed(0)} ms (once warm), a step ${mean.toFixed(3)} ms on average, ${times[Math.floor(times.length * .99)].toFixed(2)} ms at the most of 99 in 100; at rest he moves ${(least * 1000).toFixed(1)} mm a step (${which})`);
  if (mean > .5) fail('cost', `${mean.toFixed(2)} ms a step`); const freed = new Set(); king.root.traverse(o => { if (o.isMesh) { o.geometry.addEventListener('dispose', () => freed.add(o.geometry.uuid)); for (const m of [o.material].flat()) m.addEventListener('dispose', () => freed.add(m.uuid)); } }); const all = new Set(); king.root.traverse(o => { if (o.isMesh) { all.add(o.geometry.uuid); for (const m of [o.material].flat()) all.add(m.uuid); } }); king.dispose(); if (freed.size !== all.size) fail('dispose', `${all.size - freed.size} of ${all.size} things are left behind`);
}

await server.close();
if (failures.length) { console.log(`\n${failures.length} not as it should be:`); for (const f of failures) console.log(`  ${f}`); process.exit(1); } console.log('the king is all right');
