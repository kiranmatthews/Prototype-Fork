import type { CustomComponent } from '../../level';
import type { MinefieldData } from '../../minefields';
import { GROVE_PAINTED } from '../../nightmareGrove/ground';
import { FIELDS, SUMMIT } from './fields';
import { after, campAt, DESCENT, edgeAt, END, floorAt, FOOT, halfAt, LAND_END, landAt, lieOf, LOST, PADDIES, PLACE, placeAt } from './land';

// WHAT STANDS ALONG THE ROAD TO SAIGON. The jungle closes over it from the first metre to the bridge; what sticks out of the
// jungle belongs to the road: its last houses, its poles and wires, its kilometre stones, what was left standing on it. Then
// a plantation, a pagoda, a planter's yard, paddies, a dyke, a market street, the bridge, the far bank, and the way out.
//
// It is empty because of curfew, not because everyone is dead: lamps behind shutters, a pot still steaming, incense that still
// smokes. Nobody is to be seen and nobody is named. Nothing with a roof is ever hit. Nothing stands on mined ground.

type Extra = Partial<CustomComponent> & { y?: number };
export interface Dressing {
  add(c: CustomComponent): unknown;
  set(dkind: string, x: number, s: number, more?: Extra): void;
  stop(x: number, s: number, w: number, d: number, h?: number, yaw?: number, grp?: number): unknown;
  fire(kind: 'torch' | 'short' | 'drum' | 'camp' | 'pot', x: number, s: number, w?: number): void;
  roll(a?: number, b?: number): number;
  components: CustomComponent[]; extra: MinefieldData[]; groups: { wood: number; camp: number; end: number };
}
const r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000;

export function dress({ add, set, stop, fire, roll, components, extra, groups: G }: Dressing): void {
  const any = (): number => Math.round(roll(0, 360)), pick = (n: number): number => Math.floor(roll(0, n)) % n, camp = { grp: G.camp };
  /** Turned from beside the road toward him: its front looks across the lane and back up it. */
  const toHim = (side: number, more = 0): number => side < 0 ? 58 + more : -58 - more, toLane = (side: number): number => side < 0 ? 90 : -90;
  // What he has to see is never hidden: the lane, and the way from the lens to each clue.
  const clues = components.filter(c => c.dkind === 'grovesheet').map(c => [c.p[0], -c.p[2]] as const);
  // (the lens looks down on a clue from as far as 28 m: what stands before it, bank and plant together, stays under that line)
  const free = (x: number, s: number, r: number, high = 9): boolean => clues.every(([cx, cs]) => x > cx + 2.8 + r || x < cx - 3.4 - r || s < cs - 17 - r || s > cs + 1.2 + r || landAt(x, s) - floorAt(s) + high * 1.15 < 2.95 + .14 * Math.max(0, cs - s));
  const taken: [number, number, number][] = [];
  const room = (x: number, s: number, r: number): boolean => taken.every(([tx, ts, tr]) => Math.hypot(tx - x, ts - s) > tr + r);
  const hold = (x: number, s: number, r: number): void => { taken.push([x, s, r]); };
  /** A thing with a place of its own: nothing is planted into it. */
  const put = (dkind: string, x: number, s: number, r: number, more: Extra = {}): void => { set(dkind, x, s, more); hold(x, s, r); };

  // ------------------------------------------------------------------------------------------------ the road's own things
  // Poles along his right hand all the way into town, a wire's length apart; three in five carry a lamp.
  const poles: { x: number; y: number; s: number }[] = [];
  for (let s = -14, i = 0; s < SUMMIT - 6; s += 26, i++) {
    const half = edgeAt(1, s), x = Math.max(9.4, half + 1.5), y = r2(landAt(x, s) - .1);
    if (Math.abs(s - LOST.s) < 14) continue;
    put('grovepole', x, s, 1.2, { vr: i % 3 === 1 ? 2 : i % 5 === 3 ? 1 : 0, y, grp: G.camp }); poles.push({ x, y, s });
  }
  {
    const at = [[-.62, 7.72], [.26, 7.72], [.62, 7.7], [-.62, 7.06], [.62, 7.04]] as const, sides = 4;
    for (let k = 0; k < poles.length - 1; k += 4) {
      const vertices: number[] = [], indices: number[] = [], colors: number[] = [], o = poles[k];
      for (let i = k; i < Math.min(k + 4, poles.length - 1); i++) {
        const a = poles[i], b = poles[i + 1], long = Math.hypot(b.x - a.x, b.s - a.s);
        if (a.s < LOST.s && b.s > LOST.s) continue; // (what came down here tore the wires down with it)
        for (const [w, [dx, dy]] of at.entries()) {
          const n = 9, sag = (.55 + .12 * w) * (long / 26) ** 2, first = vertices.length / 3;
          for (let j = 0; j <= n; j++) for (let q = 0; q < sides; q++) { const t = j / n, h = q / sides * Math.PI * 2 + .78, x = a.x + (b.x - a.x) * t + dx, y = a.y + (b.y - a.y) * t + dy - 4 * sag * t * (1 - t); vertices.push(r3(x - o.x + .022 * Math.cos(h)), r3(y - o.y + .022 * Math.sin(h)), r3(-(a.s + (b.s - a.s) * t - o.s))); colors.push(.012, .012, .013); if (j < n) { const p = first + j * sides + q, r = first + j * sides + (q + 1) % sides; indices.push(p, r, p + sides, r, r + sides, p + sides); } }
        }
      }
      add({ t: 'mesh', p: [o.x, o.y, r3(-o.s)], vertices, indices, colors, tex: GROVE_PAINTED, solid: false, doubleSided: true, castShadow: false, grp: G.camp, nm: 'Wires along the road' });
    }
  }
  // Kilometre stones, white with a red head as on any road of the country, each with a lantern on a stake beside it: SÀI GÒN 18, 14, 11, 8, 5, 3, 1.
  for (const [i, s, x] of [[0, 6.5, 6.9], [1, after(1, 6.4), 6.7], [2, after(2, 5.2), 6.6], [3, after(3, 5.4), 6.7], [4, after(5, 14.2), -6.4], [5, after(7, 3.4), -7], [6, SUMMIT + 3.5, -6.9]] as const) { put('grovekm', x, s, .8, { vr: i, y: floorAt(s) - .04, yaw: x > 0 ? -16 : 16, ...camp }); stop(x, s, .7, .5, 1.4); set('grovelantern', x + (x > 0 ? 1.15 : -1.15), s + .7, { vr: 0, y: r2(landAt(x + (x > 0 ? 1.15 : -1.15), s + .7) - .05), yaw: x > 0 ? 200 : -20, ...camp }); }

  // ------------------------------------------------------------------------------------------------ 0. the last houses, swallowed
  for (const [vr, x, s] of [[3, -11.6, 9.5], [0, -11.6, 22.5], [2, -11.8, 32.6], [1, 11.8, -2], [2, 12, 27], [3, 12, 40]] as const) { put('grovefront', x, s, 4.6, { vr, y: -.04, yaw: toLane(x), ...camp }); for (const by of [-2, 2.1]) set('grovekerb', (x > 0 ? 1 : -1) * (halfAt(s + by) + .3), s + by, { y: .02, yaw: toLane(x), ...camp }); }
  put('groveroots', -11.3, 7.2, 1, { vr: 0, y: .1, yaw: 90 }); put('groveroots', -11.5, 30.8, 1, { vr: 1, y: .1, yaw: 90 }); put('groveroots', 11.7, 25.4, 1, { vr: 1, y: .1, yaw: -90 });
  put('grovebanyan', -15.5, 1.5, 3, { vr: 0, w: .86, y: .2, yaw: 40 }); put('grovebanyan', 15.5, 14.5, 3, { vr: 1, w: .9, y: .2, yaw: 200 }); put('grovebanyan', -16, 27.6, 3, { vr: 2, w: .8, yaw: 80 });
  // The taxi, nose out of the ditch: its one lamp lies across the lane, over what is half in the ground.
  put('grovetaxi', 8.5, 16.6, 2.6, { vr: 1, y: -.12, yaw: -118, amp: -5, ...camp }); stop(8.5, 16.6, 4.4, 2, 2, 28);
  put('grovecyclo', -7.6, 16.2, 1.4, { y: 0, yaw: 152, ...camp }); stop(-7.6, 16.2, 1.4, 2.5, 1.7, -28); put('grovealtar', -8.5, 12, .8, { y: 0, yaw: 76, ...camp }); stop(-8.5, 12, .8, .8, 1.6);
  fire('drum', -6.6, 6.2); set('groveword', -10.4, 14.6, { vr: 3, y: 3.6, yaw: 4, ...camp }); set('grovetube', -11.35, 18.2, { vr: 2, y: 4.3, yaw: 90, ...camp }); set('grovewashing', -9, 27.6, { y: 4.7, yaw: 96, ...camp });
  set('grovelantern', -9.7, 13.2, { vr: 3, y: 3.5, yaw: 20, ...camp }); // (on the balcony of the first house: it is by this that he sees where he is)
  set('grovestools', -6.9, 9.4, { y: 0, yaw: 30, ...camp }); stop(-6.9, 9.4, 1.3, 1.2, .8); set('groveawning', -11.4, 23, { vr: 0, y: 0, yaw: 90, ...camp }); set('grovelantern', 6.1, 30.2, { vr: 1, y: 0, yaw: 20, ...camp }); set('grovelantern', -6.2, 33.8, { vr: 0, y: 0, yaw: 60, ...camp });
  put('grovebaskets', 7.4, 22.6, .8, { vr: 0, y: 0, yaw: 60, ...camp }); set('grovelantern', 3.1, 45.8, { vr: 1, y: 0, ...camp }); set('grovelantern', -5.1, 55.2, { vr: 2, y: 0, yaw: 90, ...camp }); set('grovetrestle', 7.4, 57.6, { y: 0, yaw: 70, ...camp });

  // ------------------------------------------------------------------------------------------------ the camps
  // 1: a noodle seller's cart, the pot still on.
  put('grovecart', -5.6, after(1, 8.6), 1.6, { y: floorAt(after(1, 8.6)), yaw: 62, ...camp }); stop(-5.6, after(1, 8.6), 1.6, 2.4, 2.2, -28); set('grovestools', -3.9, after(1, 11.2), { y: floorAt(after(1, 11)), yaw: 20, ...camp }); stop(-3.9, after(1, 11.2), 1.2, 1.1, .8); set('grovehat', -6.6, after(1, 12.2), { y: floorAt(after(1, 12)), ...camp });
  // 2: a lambro at the edge of the plantation, and the drums the milk of the trees is fetched in.
  put('grovelambro', 6.2, after(2, 9.4), 2.4, { y: floorAt(after(2, 9)), yaw: -152, ...camp }); stop(6.2, after(2, 9.4), 2.1, 3.9, 2.3, 28); for (const [x, s, vr] of [[-6.9, after(2, 10.6), 3], [-7.3, after(2, 12.2), 0], [5.2, after(2, 13.2), 1]]) { set('grovedrum', x, s, { vr, y: floorAt(s), yaw: any(), ...camp }); stop(x, s, vr === 3 ? 1.5 : .8, .8, 1.1); } set('grovelantern', 4.5, after(2, 6.9), { vr: 1, y: floorAt(after(2, 7)), ...camp });
  // 3: a moped against a tree.
  put('grovemoped', 6.4, after(3, 9.2), 1, { vr: 1, y: floorAt(after(3, 9)), yaw: -132, ...camp }); stop(6.4, after(3, 9.2), 1.2, 1.9, 1.3, 40); fire('camp', 5, after(3, 13.4), .8); set('groveponcho', 7.2, after(3, 17), { y: floorAt(after(3, 17)), yaw: -70, ...camp }); stop(7.3, after(3, 17), 2, 3, 1.4);
  // 4: the pagoda. It is whole, its lamps are lit, and nothing here is mined.
  put('grovepagoda', -20.5, after(4, 23), 9, { y: r2(landAt(-19, after(4, 23)) - .05), yaw: 74, ...camp }); put('grovegate', -14.2, after(4, 7.4), 4, { y: r2(landAt(-14, after(4, 7.4)) - .05), yaw: 52, ...camp });
  // (lamps under its eaves and one in the gate: it is the one place on the road that is as it always was)
  for (const [x, s] of [[-14.6, 24.9], [-16.4, 18.4]]) set('grovelantern', x, after(4, s), { vr: 3, y: r2(landAt(-15, after(4, s)) + 3.1), yaw: 74, ...camp }); set('grovelantern', -14, after(4, 7.6), { vr: 3, y: r2(landAt(-14, after(4, 7.6)) + 2.7), yaw: 52, ...camp });
  for (const [x, up, s, w, rise] of [[-13.4, 2.6, 21.2, 5.5, 13], [-12.6, 4.6, 26, 3, 12], [-12.4, 2.4, 9.6, 3.4, 9]]) set('groveshine', x, after(4, s), { y: r2(landAt(x, after(4, s)) + up), w, rise, color: '#ffb060', ...camp });
  put('groveincense', -8.2, after(4, 21.2), .9, { y: floorAt(after(4, 21)), yaw: 70, ...camp }); stop(-8.2, after(4, 21.2), 1.2, 1.2, 1.6); for (const s of [15.4, 27.4]) { put('grovelotusjar', -8.6, after(4, s), .9, { y: floorAt(after(4, s)), yaw: any(), ...camp }); stop(-8.6, after(4, s), 1, 1, 1.4); }
  put('grovebanyan', -22, after(4, 37), 3.4, { vr: 1, yaw: 120 }); put('grovebanyan', 15.5, after(4, 13), 3.2, { vr: 2, yaw: 210 }); set('grovelantern', 5, after(4, 16.2), { vr: 1, y: floorAt(after(4, 16)), ...camp }); set('grovelantern', -5.6, after(4, 11), { vr: 1, y: floorAt(after(4, 11)), ...camp });
  // 5: before the water.
  put('grovesampan', -7, after(5, 9.4), 1.6, { y: r2(floorAt(after(5, 9)) + .02), yaw: 66, ...camp }); stop(-7, after(5, 9.4), 1.5, 5.4, 1.2, -24); put('grovenets', 7, after(5, 11.4), 1.4, { vr: 0, y: floorAt(after(5, 11)), yaw: -40, ...camp }); stop(7, after(5, 11.4), 2, 1.6, 1.4); put('grovejar', 6.7, after(5, 14.6), 1.1, { vr: 1, y: floorAt(after(5, 14)), ...camp }); stop(6.7, after(5, 14.6), 2, 1.4, 1.2);
  // 6: a cooking fire opposite the load, and a lantern somebody has set down by it.
  fire('camp', -5.6, after(6, 14.5), .9); set('grovelantern', LOST.x - 2.9, LOST.s - 1.2, { vr: 1, y: floorAt(LOST.s), ...camp }); set('grovelantern', LOST.x - .6, LOST.s + 3.6, { vr: 0, y: floorAt(LOST.s), yaw: 200, ...camp }); set('groveplunger', LOST.x - 4.6, LOST.s - 5.4, { y: floorAt(LOST.s), yaw: 30, ...camp }); stop(LOST.x - 4.6, LOST.s - 5.4, 1, .9, 1); set('groveammo', -7.2, after(6, 20.6), { vr: 3, yaw: 70, y: floorAt(after(6, 20)), ...camp }); stop(-7.2, after(6, 20.6), 1.3, 1.6, 1.2); set('groveammo', 7.6, after(6, 33.6), { vr: 1, yaw: 20, ...camp });
  // 7: where the street begins.
  set('grovebarrier', 7, after(7, 3), { y: floorAt(after(7, 3)), yaw: 180, ...camp }); for (const [x, s, yaw] of [[-6.4, after(7, 19.4), 20], [6.9, after(7, 16.6), -30]]) { set('grovetrestle', x, s, { y: floorAt(s), yaw, ...camp }); stop(x, s, 3, 1, 1.3, yaw); } fire('drum', 5.4, after(7, 25.6)); put('grovecyclo', -6.3, after(7, 24.4), 1.4, { y: floorAt(after(7, 24)), yaw: 150, ...camp }); stop(-6.3, after(7, 24.4), 1.4, 2.5, 1.7, -30);

  // ------------------------------------------------------------------------------------------------ the planter's yard
  put('grovevilla', 14.8, FIELDS[4].from + 15, 7.4, { y: r2(landAt(14, FIELDS[4].from + 15) - .1), yaw: -82, ...camp }); set('grovelantern', 7.6, FIELDS[4].from + 16.5, { vr: 0, yaw: 240, ...camp }); set('grovelantern', -7.1, FIELDS[4].from + 30, { vr: 0, yaw: 60, ...camp }); set('grovelantern', -6.7, FIELDS[4].from + 11, { vr: 1, ...camp });
  // ------------------------------------------------------------------------------------------------ paddies, and the dyke
  const wet = FIELDS[5], dyke = FIELDS[6];
  put('grovehut', 19, wet.from + 25, 5, { vr: 1, y: wet.floor - .1, yaw: -70, ...camp }); put('grovefootbridge', -16.5, wet.from + 40, 6, { y: wet.floor - .1, yaw: 74, ...camp }); put('grovenets', 12.5, wet.from + 7, 2.2, { vr: 1, y: wet.floor - .1, yaw: 30, ...camp }); put('grovesampan', -11.4, wet.from + 27, 2.4, { y: wet.floor - .14, yaw: 100, ...camp });
  for (const [x, v] of [[-7.6, 13], [7.7, 30], [-7.6, 45]]) set('grovelantern', x, wet.from + v, { vr: 2, y: wet.floor - .1, yaw: x < 0 ? 0 : 180, ...camp });
  for (let s = wet.hall - 4; s < wet.top + 4; s += 1.6) for (const side of [-1, 1]) for (let row = 0; row < 5; row++) { const x = side * (halfAt(s) + 2.6 + row * 1.5 + roll(-.2, .2)); if (roll() < .84 && room(x, s, .8)) set('groverice', x, s + roll(-.3, .3), { vr: pick(3), y: r2(floorAt(Math.min(wet.to, Math.max(wet.hall, s))) - .12), yaw: 90 + Math.round(roll(-8, 8)) }); }
  for (const [x, s, yaw] of [[-20, dyke.from + 14, 62], [20.5, dyke.from + 36, -66], [-21, dyke.from + 53, 70]]) put('grovehut', x, s, 6.4, { vr: 0, y: r2(dyke.floor - 1.5), yaw, ...camp });
  put('grovesampan', 9.4, dyke.from + 20, 2.6, { y: r2(dyke.floor - 1.62), yaw: 96, ...camp });
  for (let i = 0; i < 26; i++) { const s = roll(PLACE.dyke[0], PLACE.dyke[1]), side = i % 2 ? 1 : -1, x = side * (halfAt(s) + roll(3.6, 7)); if (room(x, s, 1)) set('grovelotus', x, s, { vr: pick(2), y: r2(floorAt(s) - 1.72), yaw: any() }); }

  // ------------------------------------------------------------------------------------------------ the street, and the ramp of the bridge
  const street = FIELDS[7], ground = street.floor - .04;
  for (let s = 606; s < 668; s += 4.06) for (const side of [-1, 1]) set('grovekerb', side * (halfAt(s) + .3), s, { y: r2(street.floor + .02), yaw: toLane(side), ...camp });
  for (const [vr, x, s] of [[2, -12.4, 611], [1, 12.4, 609.5], [0, -12.2, 620], [3, 12.2, 618.6], [1, -12.4, 630], [0, 11.6, 629], [0, -12.4, 639.4], [2, 11.6, 638.2], [2, -12.4, 648.6], [1, 11.6, 647.6], [3, -12, 658], [0, 11.6, 657], [1, -11, 667.4], [2, 11.2, 666.4], [0, -12.3, 677], [3, 10.6, 676], [2, -10.6, 686.6], [0, 10.6, 685.6], [1, -10.6, 696.4], [2, 10.6, 695.4], [3, -12, 706], [1, 10.6, 705], [0, -13.6, 716.6], [0, 10.6, 715], [2, -10.8, 726], [3, 10.8, 725]] as const) put('grovefront', x, s, 4.4, { vr, y: r2(ground), yaw: toLane(x), ...camp });
  for (const [vr, x, s, up] of [[0, 10.5, 634, 4.6], [4, -10.8, 624.6, 4.4], [2, 10, 643.2, 4.1], [1, -10.3, 662.6, 4.4], [3, 10.8, 614, 4]] as const) set('groveword', x, s, { vr, y: r2(ground + up), yaw: x > 0 ? -8 : 8, ...camp });
  for (const [x, s] of [[9.2, 615.4], [7.5, 646], [-7.4, 661.4], [7.4, 688.6], [-7.4, 704.6], [7.4, 733]]) put('grovestreetlamp', x, s, .8, { y: r2(landAt(x, s)), yaw: x > 0 ? 0 : 180, ...camp });
  for (const [x, s, vr] of [[-8.7, 627.4, 0], [8, 624, 1], [8.1, 650.2, 0]]) put('grovestall', x, s, 1.7, { vr, y: r2(ground + .16), yaw: toLane(x), ...camp }); set('grovewashing', 10.2, 639, { y: r2(ground + 5.1), yaw: 90, ...camp }); set('grovetube', 11.45, 651.6, { vr: 0, y: r2(ground + 3), yaw: -90, ...camp }); set('grovetube', -11.2, 655.4, { vr: 1, y: r2(ground + 3), yaw: 90, ...camp });
  for (let s = 672; s < SUMMIT - 2; s += 4) for (const side of [-1, 1]) set('groverail', side * 6.05, s, { y: r2(floorAt(s) - .02), yaw: 90, ...camp });

  // ------------------------------------------------------------------------------------------------ the bridge, the far bank, the landing ground
  const deck = floorAt(SUMMIT + 13), end = { grp: G.end };
  for (const side of [-1, 1]) { set('grovetruss', side * 9.1, SUMMIT + 13, { y: r2(deck - .1), yaw: 90, ...end }); for (const s of [SUMMIT - 1.5, SUMMIT + 27]) set('grovepier', side * 8, s, { y: r2(deck - .3), ...end }); }
  set('grovelantern', -7.6, SUMMIT + 9, { vr: 0, y: deck, ...end }); set('grovelantern', 7.7, SUMMIT + 17.4, { vr: 0, y: deck, yaw: 180, ...end }); put('grovemoped', 7, SUMMIT + 22, 1, { vr: 0, y: deck, yaw: 200, ...end }); stop(7, SUMMIT + 22, 1, 2, 1.2);
  for (let s = DESCENT + 5, i = 0; s < FOOT - 2; s += 11, i++) for (const side of [-1, 1]) put('grovelimed', side * (halfAt(s) + 1.9), s + (side > 0 ? 4 : 0), 1, { vr: (i + (side > 0 ? 1 : 0)) % 2, y: r2(landAt(side * (halfAt(s) + 1.9), s + (side > 0 ? 4 : 0)) - .3), yaw: any(), ...end });
  for (let s = DESCENT + 15, i = 0; s < FOOT; s += 13.4, i++) fire('drum', i % 2 ? 6.35 : -6.35, s); for (let s = DESCENT + 1; s < DESCENT + 24; s += 4) for (const side of [-1, 1]) set('groverail', side * (halfAt(s) + .45), s, { y: r2(floorAt(s) - .05), yaw: 90, ...end });
  // Flooded fields below the embankment, with their rice, and here and there the lamp of somebody who looks after his nets.
  for (let s = DESCENT + 24; s < FOOT - 8; s += 1.8) for (const side of [-1, 1]) for (let row = 0; row < 4; row++) { const x = side * (edgeAt(side, s) + 2.6 + (floorAt(s) - PADDIES) / .62 + row * 1.7 + roll(-.2, .2)); if (Math.abs(x) < 27 && roll() < .8) set('groverice', x, s + roll(-.3, .3), { vr: pick(3), y: r2(PADDIES - .08), yaw: 90 + Math.round(roll(-8, 8)), ...end }); }
  for (const [x, s] of [[-21, DESCENT + 36], [20.5, DESCENT + 48], [-19.5, DESCENT + 66], [20, DESCENT + 80], [-19, DESCENT + 92]]) { set('grovelantern', x, s, { vr: 2, y: PADDIES - .1, yaw: any(), ...end }); set('groveshine', x * .82, s + 3, { y: PADDIES + 3.4, w: 2.6, rise: 13, color: '#c9b48c', ...end }); }
  put('grovejeep', -10.4, END - 22, 2.4, { y: r2(landAt(-10, END - 22)), yaw: 62, ...end }); stop(-10.4, END - 22, 2.2, 4, 2, -28); for (const [x, s, vr] of [[10.6, END - 15, 3], [-11.2, END - 12, 1], [11.4, END - 9, 0]]) { set('grovedrum', x, s, { vr, yaw: any(), ...end }); stop(x, s, 1.4, 1, 1.2); } set('groveammo', -11, END - 7.4, { vr: 3, yaw: 40, ...end });
  for (let s = END - 25; s < END + 26; s += 1.22) for (const x of [-6.2, -3.1, 0, 3.1, 6.2]) if (roll() < .94) set('groveplanking', x + roll(-.05, .05), s, { vr: pick(2), y: .015, yaw: Math.round(roll(-1, 1)), ...end });
  for (const side of [-1, 1]) for (const s of [END - 26, END - 14, END - 2, END + 11]) fire('pot', side * 12.2, s);
  for (const [x, s] of [[-7, END - 18], [7, END - 18], [0, END - 28.5], [0, END - 33]]) set('grovemarker', x, s, { y: .02, ...end });

  // ------------------------------------------------------------------------------------------------ and it is full of it
  // Half-buried bundles all along both banks, out of his reach, from the first field to the foot of the hill, each near enough to
  // a lamp to be seen.
  const lamps = components.filter(c => c.t === 'torch' || ['grovelantern', 'grovestreetlamp', 'grovecart'].includes(c.dkind as string)).map(c => [c.p[0], -c.p[2]] as const);
  const charges: NonNullable<MinefieldData['charges']> = [], bury = (side: number, s: number, out: number, show: number, nitro = false): void => {
    let best: [number, number] | null = null, most = 9e9;
    for (const more of [0, .6, 1.2]) for (const by of [0, .8, -.8, 1.6, -1.6, 2.6, -2.6]) { const x = side * (edgeAt(side, s + by) + out + more); if (!room(x, s + by, .9) || !free(x, s + by, .8, 1.1)) continue; // (none at the corner of a clue: what shines there would be read with it)
      const far = Math.min(...lamps.map(([lx, ls]) => Math.hypot(lx - x, ls - s - by))) + Math.abs(by) * .3; if (far > 1.5 && far < most) { most = far; best = [x, s + by]; } }
    if (!best || most > 9.5) return;
    const [x, at] = best; hold(x, at, .9);
    charges.push({ p: [r2(x), r2(landAt(x, at) + .07), r2(-at)], show: r2(show), tilt: lieOf(x, at), ...(nitro ? { kind: 'nitro' as const } : {}) });
  };
  // (none so near to the lane that what goes up there could set it off, or it him; and none before the pagoda)
  for (let s = 68, i = 0; s < SUMMIT - 6; s += roll(5, 8.4), i++) { const place = placeAt(s); if (place !== 'pagoda' && place !== 'street' && place !== 'ramp') bury(i % 2 ? 1 : -1, s, roll(2.4, 3.2), roll(.38, .64), i % 5 === 3); }
  bury(1, PLACE.yard[0] + 1.5, 2.6, .55); bury(-1, PLACE.yard[0] + 2, 2.6, .5); // (and as soon as he has left the pagoda, on both hands)
  // Close beside the way down, all along it: these do not go off.
  for (let s = DESCENT + 24, i = 0; s < END - 26; s += 8.6, i++) { const x = (i % 2 ? 1 : -1) * (halfAt(s) + 1.7); charges.push({ p: [r2(x), r2(landAt(x, s) + .07), r2(-s)], show: r2(.56 + .1 * (i % 3)), tilt: lieOf(x, s), ...(i % 5 === 3 ? { kind: 'nitro' as const } : {}) }); }
  extra.push({ id: 25, p: [0, 0, -(70 + END) / 2], s: [36, 500], charges, fuse: 1, ripple: .25, blast: 1.6, shove: 0 });

  // ------------------------------------------------------------------------------------------------ what grows
  const plant = (dkind: string, of: number, side: number, s: number, out: number, r: number, high: number, more: Extra = {}, sunk = .15): void => {
    const x = side * (edgeAt(side, s) + out); if (!free(x, s, r * .5, high) || !room(x, s, r) || swept(side, s)) return;
    set(dkind, x, s, { vr: pick(of), w: r2(roll(.85, 1.15)), yaw: any(), y: r2(landAt(x, s) - sunk), ...more });
  };
  /** The yard of the pagoda, from its gate to the far end of its steps: somebody sweeps it. */
  const swept = (side: number, s: number): boolean => side < 0 && s > after(4, 3) && s < after(4, 28);
  for (const side of [-1, 1]) {
    // The roof of leaves, over the lane and to both sides of it, as far as the bridge; thinner over the street.
    for (let s = -26; s < SUMMIT - 8; s += 7) {
      // (over the street there are only washing and wires, and above them it is as black as under the leaves; and where the load came
      // down it has torn a hole)
      const place = placeAt(s), up = floorAt(Math.min(SUMMIT - 10, Math.max(0, s))) + (place === 'dyke' || place === 'paddy' ? 10.1 : 9.3);
      if (s > PLACE.street[0] + 6 || side > 0 && Math.abs(s - LOST.s) < 10) continue;
      if (side < 0) set('groveroof', roll(-2.4, 2.4), s + roll(-1.4, 1.4), { vr: pick(4), y: r2(up + roll(0, .8)), yaw: pick(2) * 180 + Math.round(roll(-14, 14)) });
      // (over a clue it hangs higher: no leaf of it comes between the lens and the paper)
      const at = s + roll(-2, 2), high = side < 0 && clues.some(([, cs]) => at > cs - 22 && at < cs + 6); set('groveroof', side * roll(9.4, 11.4), at, { vr: pick(4), y: r2(up + (high ? 1.9 : roll(-1.1, .6))), yaw: any() });
    }
    // Limbs that hang into the upper corners of the picture.
    for (let s = -8; s < PLACE.dyke[1]; s += roll(8, 12)) { const x = side * roll(8.4, 9.4); if (free(x, s, 4) && !swept(side, s)) set('grovecorner', x, s, { vr: pick(2), y: r2(floorAt(s) + roll(6.6, 7.8)), yaw: side < 0 ? Math.round(roll(-20, 20)) : Math.round(180 + roll(-20, 20)) }); }
    for (let s = -20; s < PLACE.yard[1]; s += roll(6, 11)) { const x = side * roll(7.6, 11); if (placeAt(s) !== 'plantation' && free(x, s, 3) && !swept(side, s)) set('groveliana', x, s, { vr: pick(3), y: r2(floorAt(s) + roll(8.6, 9.6)), yaw: toHim(side, Math.round(roll(-30, 30))) }); }
    for (let s = -28; s < LAND_END; s += roll(6, 9)) {
      const place = placeAt(s), deep = place === 'plantation' || place === 'street' || place === 'ramp' || place === 'bridge' || place === 'bank' ? 0 : place === 'paddy' || place === 'dyke' ? roll(12.5, 15) : place === 'field' ? roll(9, 12) : place === 'pagoda' && side < 0 ? 19 : roll(7.4, 10);
      if (deep) { const x = side * (edgeAt(side, s) + deep); if (room(x, s, 2.5)) set('grovewall', x, s, { vr: pick(3), w: r2(roll(.9, 1.15)), y: r2(landAt(x, s) - .4), yaw: toHim(side, Math.round(roll(-22, 14))) }); }
    }
    // Giants, banyans and bamboo along the top of the banks.
    for (let s = 44, i = 0; s < PLACE.dyke[0] + 4; s += roll(5.5, 8.5), i++) {
      const place = placeAt(s); if (place === 'plantation' || place === 'pagoda' && side < 0) continue;
      if (place === 'paddy') { plant('grovebamboo', 4, side, s, roll(4, 6.5), 1.6, 9, { yaw: side < 0 ? Math.round(roll(-25, 25)) : Math.round(180 + roll(-25, 25)), y: r2(floorAt(s) - .3) }); continue; }
      if (i % 5 === 2) plant('grovebanyan', 3, side, s, roll(7, 9), 3, 12, { w: r2(roll(.78, .95)) });
      else if (i % 2) plant('grovetall', 3, side, s, roll(3.2, 6), 1.8, 12);
      else plant('grovebamboo', 4, side, s, roll(2.6, 4.6), 1.6, 9, { yaw: side < 0 ? Math.round(roll(-30, 30)) : Math.round(180 + roll(-30, 30)) });
    }
    // The plantation: pale stems in rows, as exact as only people plant.
    for (let s = PLACE.plantation[0] - 4; s < PLACE.plantation[1] + 2; s += 5) for (const [k, x] of [7.6, 13.4, 19.2, 25].entries()) { const at = side * Math.max(x, edgeAt(side, s) + 1.4 + k * 5.8); if (free(at, s, .3, 5) && room(at, s, .9)) set('groverubber', at, s, { vr: (k + Math.round(s)) % 2, w: r2(roll(.94, 1.06)), yaw: Math.round(roll(-18, 18)), y: r2(landAt(at, s) - .2) }); }
    // Banana, nipa, elephant ears: the big leaves nearest to him, that the torches light.
    for (let s = -18; s < PLACE.dyke[1]; s += roll(2.6, 4.6)) {
      const place = placeAt(s);
      if (place === 'plantation') { if (roll() < .3) plant('grovebanana', 4, side, s, roll(3, 8), 1.2, 4); continue; }
      if (place === 'paddy') { if (roll() < .5) plant('grovenipa', 3, side, s, roll(7.4, 11), 1.6, 5, { y: r2(floorAt(s) - .4) }); continue; }
      if (place === 'dyke') { plant('grovenipa', 3, side, s, roll(2.6, 6), 1.1, 5, { y: r2(floorAt(s) - 2), w: r2(roll(1, 1.3)) }); continue; }
      plant('grovebanana', 4, side, s, roll(1.7, 4.4), 1.1, 4.2); if (roll() < .5) plant('grovebanana', 4, side, s + 1.4, roll(4.6, 7.4), 1.4, 4.2);
    }
    for (let s = -20; s < PLACE.dyke[1]; s += roll(1.5, 2.9)) { const place = placeAt(s); if (place === 'paddy' || place === 'dyke' && roll() < .6) continue; plant('grovetaro', 4, side, s, place === 'houses' ? roll(.6, 6) : roll(.7, 3.2), .5, 1.6); if (roll() < .6) plant('grovefern', 4, side, s + .7, roll(.5, 3.6), .4, 1); }
    for (let s = -20; s < LAND_END; s += roll(1.1, 2.3)) { const place = placeAt(s); if (place === 'street' || place === 'ramp' || place === 'bridge') continue; const kind = roll(); if (kind < .5) plant('grovereed', 4, side, s, place === 'field' ? roll(.6, 8) : place === 'bank' ? roll(3, 12) : place === 'paddy' ? roll(.5, 1.7) : roll(1, 8), .3, 2.2); else if (kind < .8) plant('groveshoot', 4, side, s, roll(.15, 1.6), .2, .4); else plant('grovelitter', 4, side, s, roll(.2, 3), .3, .1); }
    // The face of the bank: roots, stones, creepers down it and out over the road.
    for (let s = 46; s < PLACE.yard[1]; s += roll(3, 5.6)) { if (placeAt(s) === 'plantation') continue; const kind = roll(); if (kind < .3) { const x = side * (edgeAt(side, s) + 1.1); if (room(x, s, .8) && landAt(x, s) - floorAt(s) > .7) set('grovesnarl', x, s, { vr: pick(4), y: r2(landAt(x, s) - .55), yaw: toLane(side) + Math.round(roll(-12, 12)) }); } else if (kind < .7) plant('groverock', 3, side, s, roll(.9, 3), .9, 1.2, { w: r2(roll(.5, 1)) }, .42); else plant('grovecreeper', 3, side, s, roll(.2, 1.4), .6, .3); }
    for (let s = -16; s < SUMMIT; s += roll(2.2, 4.4)) { if (campAt(s) < .95 || placeAt(s) === 'street') continue; const half = halfAt(s), x = side * roll(Math.min(4.6, half - .8), half - .1), kind = roll(); if (!room(x, s, .6)) continue; if (kind < .4) set('groveshoot', x, s, { vr: pick(4), yaw: any(), y: r2(floorAt(s) - .02) }); else if (kind < .7) set('grovelitter', x, s, { vr: pick(4), yaw: any(), y: r2(floorAt(s) + .01) }); else set('grovecreeper', x, s, { vr: pick(3), yaw: any(), w: .8, y: r2(floorAt(s) - .02) }); }
    // Palms, straight and thin, against the last of the light over the water.
    for (const [a, b] of [PLACE.paddy, PLACE.dyke]) for (let s = a + 4; s < b - 2; s += roll(8, 14)) { plant(roll() < .55 ? 'groveareca' : 'grovecoconut', 2, side, s, roll(9, 15), 1, 11, { y: r2(floorAt(s) - (a === PLACE.dyke[0] ? 1.9 : .3)) }); }
  }
  for (const [x, s, w] of [[LOST.x + 1.5, LOST.s + 11.5, .9], [LOST.x + 6.4, LOST.s + 5, 1], [LOST.x + 6.6, LOST.s - 5, .95]]) set('grovewall', x, s, { vr: pick(3), w, yaw: -30 + Math.round(roll(-14, 14)) }); set('grovebough', LOST.x + 3.4, LOST.s - 3.6, { vr: 0, yaw: 50 }); set('grovebough', LOST.x - 3.8, LOST.s + 5.6, { vr: 1, yaw: 160 });
  // What is as wide as a banyan or a thicket reaches far: beside the way from the lens to a clue it stands further back, or one leaf
  // of it hangs before a corner of the paper.
  for (const c of components) {
    const s = -c.p[2]; if (c.dkind !== 'grovebanyan' && c.dkind !== 'grovewall' || !clues.some(([cx, cs]) => c.p[0] < cx && c.p[0] > cx - 9 && s > cs - 12 && s < cs + 2)) continue;
    const x = c.p[0] - 2.8; c.p = [r2(x), r2(landAt(x, s) - (c.dkind === 'grovewall' ? .4 : .15)), c.p[2]];
  }
}
