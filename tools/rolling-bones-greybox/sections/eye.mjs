// 10. Refuge 4: the eye of the storm (2224 to 2280). Verb: wait.
// The bridge has gone down with the stone. He trips on the sill as always, slides, waits for the slam, and it does not come. No rain, no wind, no thunder: a round floor, wet and still,
// the full rack round it that nobody was ever allowed to touch, and the moon looking over the edge of the clouds. Nothing happens until he moves. Then three flashes without a sound.
import { boardTrip, pins, coals, loc } from '../bones.mjs';
import { gateZone } from '../parts.mjs';
import { strike, cast, SKULL } from '../storm.mjs';
import { from as joint } from '../giant.mjs';
import { Q } from '../poses.mjs';
import { Body, hash, n2, rad } from '../kit.mjs';
import { unit } from './spare-parts.mjs';

const MID = 2246, R = 20.5, FLOOR = '#aebccf', STONE = '#8494aa';
/** The box that ends his slide and that he starts from again; where he has moved for the first time; where he can hardly be stopped any more. */
export const EYE = { box: 2234, moves: 2235.5, goes: 2262, apart: 1.26 };
export const eye = {
  key: 'eye', name: 'The eye of the storm',
  layout({ plan, relief }) { plan.go(2280 - plan.length); relief.to(2225, 0); relief.drop(.35); relief.to(2280, 0); },
  build(ctx) {
    const { c, shots, shelters, light, guide } = ctx, Y = c.y(MID), gate = (s, o = {}) => gateZone(c, s, 60, 60, 1, c.y(s) + 20), still = { seconds: .05, ease: 'linear', quake: 0, dust: 0 };
    boardTrip(c, 2224, 'The eye', 8);
    c.ground('Eye sill', 2224, 2225, { w: 8, color: STONE, depth: 20 });
    c.ground('Threshing floor', 2225, 2280, { edge: s => { const d = Math.min(1, Math.abs(s - MID) / R), w = Math.max(s > MID ? 9 : 4.5, R * Math.sqrt(1 - d * d)); return [-w, w]; }, color: FLOOR, depth: 20, cols: 2, ds: 2.75, front: false }); c.bound(2224, 2280, {});
    // The place where the stones stand: a wider round of dark ground, and rings worn into the floor.
    { const b = new Body('Ground round the floor', { color: '#2b3654' }), ring = (r0, r1, y0, y1, col, n = 40) => { const v = [], i = []; for (let k = 0; k <= n; k++) { const a = k / n * 2 * Math.PI; for (const [r, y] of [[r0, y0], [r1, y1]]) v.push(loc(c, MID, Math.sin(a) * r, y, -Math.cos(a) * r)); if (k) { const m = k * 2 - 2; i.push(m, m + 1, m + 3, m, m + 3, m + 2); } } b.add(v, i, col); }; void ring;
      const v = [], i = [], n = 26; for (let k = 0; k <= n; k++) { const a = rad(27 + k / n * 306); for (const [r, y] of [[R - .6, -.25], [R + 8, -.5], [R + 34, -3.5]]) v.push(loc(c, MID, Math.sin(a) * r, Y + y, Math.max(-21.6, -Math.cos(a) * r))); if (k && !(Math.abs(27 + (k - .5) / n * 306 - 180) < 24)) { const m = k * 3 - 3; i.push(m, m + 1, m + 4, m, m + 4, m + 3, m + 1, m + 2, m + 5, m + 1, m + 5, m + 4); } } b.add(v, i, '#2b3654'); c.put(b.emit({ solid: false, castShadow: false, doubleSided: true }));
      const d = new Body('Rings in the floor', { color: '#8fa0bb' }); for (const r of [7, 14]) { const w = [], q = [], m = 32; for (let k = 0; k <= m; k++) { const a = k / m * 2 * Math.PI; for (const e of [-.22, .22]) w.push(loc(c, MID, Math.sin(a) * (r + e), Y + .04, -Math.cos(a) * (r + e))); if (k) { const p = k * 2 - 2; q.push(p, p + 1, p + 3, p, p + 3, p + 2); } } d.add(w, q, '#8fa0bb'); } c.put(d.emit({ solid: false, castShadow: false, doubleSided: true, depthBias: -1 })); }
    // The full rack. No stone stands between the lens and him. When his head comes down behind the rider all ten fly.
    pins(c, 'The rack nobody may touch', [40, 64, 88, 112, 136].flatMap(a => [-1, 1].map(e => [MID - Math.cos(rad(a)) * (R + 3), e * Math.sin(rad(a)) * (R + 3)])), { h: 9.5, color: STONE, ring: '#46557c', solid: false, y: () => Y - .3, cue: { by: 'boulder', zone: gateZone(c, 2240, 24, 26, 2, Y + 8), burst: 24, quake: .5, dust: 4 } });
    c.put({ t: 'checkpoint', p: c.p(EYE.box, 0), yaw: c.yaw(EYE.box), nm: 'Eye checkpoint' }, { t: 'crate', kind: 'life', p: c.p(MID, -12.5), yaw: 20, nm: 'The only box in the eye' }); shelters.push({ entry: 2218, exit: 2280 }); // (the stone, 8.5 m to its rim, comes to rest at the brink)

    // --- the hole in the clouds -------------------------------------------------------------------------------------------
    // It opens when he slides in, and shuts at the moment the head leaves the hand (a speck beside that hand belongs to each of these bodies: there the thrown stone touches them). After a fall it is open again.
    const heavens = hand => { const from = loc(c, MID, 0, Y, 0), far = (az, el, d) => { const a = rad(az), e = rad(el); return [from[0] + Math.sin(a) * Math.cos(e) * d, from[1] + Math.sin(e) * d, from[2] - Math.cos(a) * Math.cos(e) * d]; }, speck = b => b.add([hand, [hand[0] + .02, hand[1], hand[2]], [hand[0], hand[1] + .02, hand[2]]], [0, 1, 2]);
      const shows = again => ({ by: 'runner', zone: gate(again ? EYE.box : 2225), ...(again ? { visit: 'again' } : { delay: .5 }), ...still, hidden: true, from: { move: [0, -.05, 0] }, to: { move: [0, -.05, 0] }, lasts: 14, back: .05, leaves: 'linear', gone: true });
      const disc = (name, d, r, col, extra) => { const o = far(-25, 33.4, d), n = unit(o.map((v, i) => from[i] - v)), u = unit([n[2], 0, -n[0]]), w = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]], m = 26, b = new Body(name, { color: col }); b.add(Array.from({ length: m }, (_, k) => { const a = k / m * 2 * Math.PI; return o.map((v, i) => v + (Math.cos(a) * u[i] + Math.sin(a) * w[i]) * r); }), Array.from({ length: m - 2 }, (_, k) => [0, k + 1, k + 2]).flat(), col); speck(b); for (const again of [false, true]) c.put(b.emit({ solid: false, castShadow: false, fog: false, doubleSided: true, ...extra, cue: shows(again) })); };
      disc('The moon', 560, 27, '#f4f7ff', { emissive: '#e6ecff' }); disc('Light round the moon', 572, 46, '#5a74c4', { opacity: .3, emissive: '#3a4f96' }); disc('Light round the moon', 580, 82, '#4a62b0', { opacity: .16, emissive: '#2f428a' });
      const s = new Body('Stars', { color: '#dfe8ff' }); for (let k = 0; k < 44; k++) { const p = far(-62 + 124 * hash('az', k), 9 + 40 * hash('el', k) ** .8, 555), r = .8 + 1.3 * hash('sr', k) ** 3; s.add([[p[0] - r, p[1], p[2]], [p[0] + r, p[1], p[2]], [p[0], p[1] + r * 1.7, p[2]]], [0, 1, 2], '#dfe8ff'); } speck(s); c.put(s.emit({ solid: false, castShadow: false, fog: false, doubleSided: true, emissive: '#c9d6ff', cue: shows(false) })); };

    // --- three flashes without a sound ----------------------------------------------------------------------------------
    // All he has left to throw is in his ribs, and that is nothing. He scratches his head. He holds it out to us. The arm goes back.
    const him = (name, s, back, side, pose, o = {}) => { o = { color: '#fff8e2', ...o }; const [x, , z] = loc(c, s, side, 0, -back), J = cast(ctx, name, pose, [x, z, Y + (o.up ?? 0), 180 + (o.turn ?? 0)], o), q = J.head, e = k => joint({ scale: SKULL / 12.4, head: q }, 'head', [k * 4.4, 11.3, 12.2]); return { J, eyes: [e(-1), e(1)], middle: joint({ scale: SKULL / 12.4, head: q }, 'head', [0, 11.4, -.6]) }; };
    const one = him('puzzled', 2236, 82, 4, Q.Puzzled, { up: -16 }), two = him('offer', 2248, 86, 2, Q.Offer, { up: -30 }), three = him('his arm', 2269, 86, -8, Q.HeadBack2, { up: -20 });
    for (const k of c.out) if (['puzzled', 'offer', 'his arm'].includes(k.seen) && !k.nm.includes('hollows')) k.emissive = '#787365'; // (the moon stands behind him: without it his face would be as grey as the sky)
    const cloud = [c.p(MID)[0] + 110, Y + 60, c.p(MID)[2] + 240], quiet = { thunder: 0, quake: 0, flash: 1, high: 260 }, // (behind the lens: nobody sees the stroke, and his face is in the light)
      
      // The gate of the first two lies askew: he crosses it as soon as he moves, but its middle is behind the box he starts from again, so that after a fall only the last one comes back.
      first = (() => { const back = 16, side = 38, [x, , z] = loc(c, EYE.moves, -side, 0, -back); return [x, Y + 20, z, 110, 60, 1, c.yaw(MID) + Math.atan2(back, side) * 180 / Math.PI].map(n2); })();
    strike(ctx, EYE.moves, cloud, { ...quiet, shows: 'puzzled', seconds: 1.15, zone: first, nm: 'Shows the bowler: nothing left' });
    strike(ctx, EYE.moves, [cloud[0] - 160, cloud[1], cloud[2]], { ...quiet, shows: 'offer', seconds: 2, zone: first, delay: EYE.apart, nm: 'Shows the bowler: would you?' });
    strike(ctx, EYE.goes, [cloud[0] + 40, cloud[1], cloud[2]], { ...quiet, shows: 'his arm', seconds: .78, delay: .34, nm: 'Shows the bowler: he would' });
    // His eyes in the dark between them: on his neck, on his palm, over his shoulder. They leave with the head, when it is thrown.
    const go = { move: [0, -.05, 0] };
    coals(c, 'His eyes', one.eyes, 1.5, { by: 'runner', zone: first, delay: EYE.apart, to: go, gone: true });
    coals(c, 'His eyes, on his palm', two.eyes, 1.5, { by: 'runner', zone: first, delay: EYE.apart, hidden: true, from: go, to: go, lasts: 1.1, back: .05, gone: true });
    coals(c, 'His eyes, behind his shoulder', three.eyes, 1.5, { by: 'runner', zone: gate(EYE.goes), delay: .2, hidden: true, from: go, to: go, lasts: 6, back: .05, gone: true });
    eye.hand = three.middle.map(n2); heavens(eye.hand); // from here his head flies: the next scene's stone (`thrown.hand`)
    for (const [d, k] of [[0, 1], [.16, .8], [.42, 1]]) strike(ctx, 2277, [cloud[0] - 200 + 200 * k, Y + 20, cloud[2] + 60], { flash: 0, thunder: k, quake: .5 * k, delay: d, nm: 'All the thunder at once' });

    light.push({ s: 2222, fogColor: '#2a2036', fogNear: 90, fogFar: 380, rain: .2, distant: 0, ambientSky: '#8a7aa0', ambientGround: '#5a3a3a' }, { s: 2236, fogColor: '#1b2c5e', fogNear: 140, fogFar: 460, rain: 0, distant: 0, sky: 1.4, ambientSky: '#8fa6e0', sunIntensity: 1.7 }, { s: 2282, fogColor: '#1b2c5e', fogNear: 140, fogFar: 460, rain: 0, distant: 0, sky: 1.4, ambientSky: '#8fa6e0', sunIntensity: 1.7 });
shots.push({ s: 2232, distance: 30, height: 4, fov: 58, lead: 0, lift: 12.5 }, { s: 2276, distance: 30, height: 4, fov: 58, lead: 0, lift: 12.5 }); guide([[2224, 0], [2280, 0]], { fruit: false });
  },
};
