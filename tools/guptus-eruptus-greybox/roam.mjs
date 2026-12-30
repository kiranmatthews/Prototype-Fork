// Players who do not know the course: from every checkpoint a few of them run, jump, stop, turn back and press what comes to hand, in Node with the
// real game. What is wanted of a course is that nothing they do leaves them stuck, falling for ever, or off the line.
//   node tools/guptus-eruptus-greybox/roam.mjs [--from=03 --to=05] [--seconds=25] [--players=6] [--budget=55] [--verses=folder] [--trace]
// (`budget`: it stops after that many seconds and says how far it came; run several stretches side by side)
import { assemble } from './course.mjs';
import { flags, openVerses, sceneOf } from './folder.mjs';
import { LEVEL_ID, bonusRoom, withGame } from './game.mjs';
import { DT } from './hands.mjs';
import { enter } from './run.mjs';

const { has, text, num } = flags(), { level: data, plan } = assemble(await openVerses(text('verses'))), from = sceneOf(plan, text('from'), 0), to = sceneOf(plan, text('to'), text('from') ? from : plan.scenes.length - 1), seconds = num('seconds', 25), players = num('players', 6), budget = num('budget', 55), began = performance.now(); let asked = 0, played = 0;
/** What each of them is like: how often he jumps, how long he holds it, how often he turns round or stands still, and whether he spins, grinds or climbs. */
const KINDS = [{ name: 'runs on', jump: .035, hold: [2, 18], turn: .002, stop: .004 }, { name: 'dawdles', jump: .02, hold: [2, 20], turn: .02, stop: .03 }, { name: 'mashes', jump: .12, hold: [1, 10], turn: .01, stop: .01, spin: .05, grind: .05 }, { name: 'turns back', jump: .03, hold: [2, 18], turn: .03, stop: .01, back: .6 }, { name: 'never jumps', jump: 0, hold: [2, 2], turn: .004, stop: .01 }, { name: 'holds Jump', jump: .06, hold: [20, 60], turn: .006, stop: .004, grind: .02 }];
const rng = seed => { let t = seed * 0x9E3779B1 | 0; return () => { t = t + 0x6D2B79F5 | 0; let q = Math.imul(t ^ t >>> 15, 1 | t); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };
const found = new Map(), tell = (what, where, who) => { const key = `${what}  ${where}`, e = found.get(key) ?? { n: 0, who }; e.n++; found.set(key, e); }; let deaths = 0, slow = 0, furthest = {};
await withGame(data, async env => {
  const { player: p, level: l, CONST } = env, hips = p.animationRig?.jointsById.get('hips')?.node, belt = hips?.position.clone(); p.enterLevel(LEVEL_ID); let cause = ''; const die = p.die; p.die = function (why, ...rest) { cause = why ?? 'a hit'; return die.call(this, why, ...rest); };
  const place = () => { const k = plan.scenes.findLast(k => !k.kite && Math.abs(p.pos.z - k.z0) < 8 && p.pos.x >= k.x0 - .5) ?? plan.scenes.find(k => k.kite); return k.kite ? `${k.key} s${plan.path.locate(p.pos).s.toFixed(0)}` : `${k.key} x${Math.round(p.pos.x - k.x0)} y${Math.round(p.pos.y - k.y0)}`; };
  for (let i = from; i <= to; i++) for (let cp = 0; cp < Math.max(1, plan.scenes[i].cps); cp++) for (let q = 0; q < players; q++) {
    asked++; if (performance.now() - began > budget * 1000) continue; played++;
    const kind = KINDS[q % KINDS.length], dice = rng(1 + q + 31 * i + 977 * cp), who = `${kind.name}, from ${plan.scenes[i].key}`; if (hips) hips.position.copy(belt); enter(env, plan, { scene: i, cp, clock: q * .7 }); let x = 1, stand = 0, hold = 0, was = {}, air = 0, still = 0, dead = 0, best = p.pos.x, idle = 0, key = '';
    for (let n = 0; n < seconds / DT; n++) {
      if (stand > 0) stand--; else if (dice() < kind.stop) stand = 20 + dice() * 60 | 0; if (dice() < kind.turn) x = x > 0 && dice() < (kind.back ?? .5) ? -1 : 1; if (hold > 0) hold--; else if (dice() < kind.jump) hold = kind.hold[0] + dice() * (kind.hold[1] - kind.hold[0]) | 0; if (kind.spin && dice() < kind.spin) was.s = 3; if (kind.grind && dice() < kind.grind) was.g = 25;
      const now = { jump: hold > 0, spin: (was.s = (was.s ?? 0) - 1) > 0, grind: (was.g = (was.g ?? 0) - 1) > 0, grab: false, transfer: false }, input = { moveX: stand ? 0 : x, moveY: p.state === 'rope' ? (dice() < .5 ? 1 : 0) : 0, consumeEdges() { for (const k of Object.keys(this)) if (/Pressed|Released/.test(k)) this[k] = false; } }; for (const k of Object.keys(now)) { input[`${k}Held`] = now[k]; input[`${k}Pressed`] = now[k] && !was[k]; input[`${k}Released`] = !now[k] && !!was[k]; } Object.assign(was, now);
      if (hips) hips.position.copy(belt); p.beginFixedStep(); p.camDir.set(0, 0, -1); p.rawInput = input; const before = p.pos.clone(), alive = p.state !== 'dead'; p.step(CONST.fixedStep, input, l); l.update(CONST.fixedStep); p.flushLevelCrateRewards(l); p.commitRenderStep(l); input.consumeEdges();
      if (p.state === 'dead') { if (alive) { deaths++; tell(`dies of ${cause}`, place(), who); } dead++; air = still = 0; best = p.pos.x; idle = 0; continue; } if (dead) { if (dead > 60 * 4) slow++; dead = 0; best = p.pos.x; } if (p.state === 'finished') break;
      air = p.grounded || p.state !== 'ride' || p.vertAir || p.kiteTowing || p.trampolineAir ? 0 : air + 1; if (air === 170) tell('FALLS for more than 2.8 s', place(), who);
      const line = plan.scenes.find(k => !k.kite && Math.abs(p.pos.x - (k.x0 + k.x1) / 2) <= Math.abs(k.x1 - k.x0) / 2 + 2 && Math.abs(p.pos.z - k.z0) < 9); if (line && Math.abs(p.pos.z - line.z0) > .75 && !p.kiteTowing && !(line.key.startsWith('30') && p.pos.x < line.x0 + 6)) tell('OFF THE LINE', place(), who);
      still = before.distanceTo(p.pos) < .004 && (input.moveX || input.jumpHeld) && !p.dropInPerch ? still + 1 : 0; if (still === 60 * 5) tell('STANDS STILL for 5 s though he wants to go', place(), who);
      if (p.pos.x > best + .5) { best = p.pos.x; idle = 0; } else if (++idle === 60 * 20) tell('NO FURTHER in 20 s without a death', place(), who); furthest[i] = Math.max(furthest[i] ?? -1e9, p.pos.x); void key;
    }
  }
}, { bonus: bonusRoom() });
const bad = [...found].filter(([k]) => /^[A-Z]{2}/.test(k)), died = [...found].filter(([k]) => !/^[A-Z]{2}/.test(k)); console.log(`${played} of ${asked} players in ${((performance.now() - began) / 1000).toFixed(0)} s: ${deaths} deaths in ${died.length} places${slow ? `, ${slow} of them slower than 4 s to come back from` : ''}`); if (has('trace')) for (const [k, e] of died.sort((a, b) => b[1].n - a[1].n).slice(0, 60)) console.log(`  ${String(e.n).padStart(3)} x  ${k}   (${e.who})`);
console.log(bad.length ? `${bad.length} things to look at:` : 'Nobody got stuck, fell for ever or left the line.'); for (const [k, e] of bad.sort((a, b) => b[1].n - a[1].n)) console.log(`  ${String(e.n).padStart(3)} x  ${k}   (${e.who})`); process.exit(bad.length ? 1 : 0);
