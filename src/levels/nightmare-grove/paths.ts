import { GROVE_PAINTED } from '../../nightmareGrove/ground';
import { railSkin } from '../../nightmareGrove/mine';
import type { BambooRun, Landing } from './crossings';
import { PATHS } from './fields';
import { floorAt, halfAt, landAt, noise } from './land';
import type { Tools } from './second';

type Kit = Pick<Tools, 'add' | 'set' | 'shine' | 'fruit'>;
const cm = (v: number): number => Math.round(v * 100) / 100;
const SIDES = [-1, 1] as const;

// One painted mesh per cut. The bank faces, sills, joists and piles keep
// the same silhouette down to the bottom, but give no foothold on a miss.
function timber() {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  function beam(x: number, bottom: number, s: number, width: number, top: number, depth: number, tone = 1): void {
    const first = vertices.length / 3;
    for (const end of [-1, 1]) for (const [side, y] of [[-1, bottom], [1, bottom], [1, top], [-1, top]]) {
      vertices.push(cm(x + side * width / 2), cm(y), cm(-s - end * depth / 2));
      const light = (y === top ? 1 : bottom < -4 ? .06 : .48) * (side === end ? .9 : 1) * tone;
      colors.push(cm(.24 * light), cm(.145 * light), cm(.073 * light));
    }
    for (const [a, b, c, d] of [[0, 1, 2, 3], [5, 4, 7, 6], [3, 2, 6, 7], [4, 5, 1, 0], [1, 5, 6, 2], [4, 0, 3, 7]])
      indices.push(first + a, first + b, first + c, first + a, first + c, first + d);
  }
  // Rows of pointed timber below the poles. The cut ends take the light
  // while the same piles that support the bridge disappear into the dark.
  function stakes(length: number, half: number): void {
    const rows = Math.ceil(length / 2.6);
    for (let i = 0; i < rows; i++) for (let j = 0; j < 10; j++) {
      const x = (j - 4.5 + (i % 2 ? .15 : -.15)) * half / 5, s = (i + .5) * length / rows;
      const lean = .25 * noise(i + 4, j), tip = -2.6 + .25 * noise(j + 7, i), first = vertices.length / 3;
      for (const high of [false, true]) for (const [dx, dz] of [[1, 0], [0, -1], [-1, 0], [0, 1]]) {
        vertices.push(cm(x + .35 * dx + (high ? lean : 0)), high ? cm(tip - 1.15) : -7.1, cm(-s + .35 * dz));
        colors.push(...(high ? [.43, .17, .055] : [.04, .02, .01]));
      }
      vertices.push(cm(x + lean * 1.4), cm(tip), cm(-s + .1)); colors.push(1, .76, .36);
      for (let k = 0; k < 4; k++) {
        const a = first + k, b = first + (k + 1) % 4;
        indices.push(a, b, a + 4, b, b + 4, a + 4, a + 4, b + 4, first + 8);
      }
    }
  }
  return { beam, stakes, mesh: { vertices, colors, indices } };
}
type Beam = ReturnType<typeof timber>['beam'];

function landing({ add, set, shine, fruit }: Kit, beam: Beam, grp: number, start: number, deck: Landing): void {
  const { x, rise, width, boards, from, to } = deck, depth = cm(to - from), middle = (from + to) / 2;
  const top = cm(floorAt(start) + rise), scale = width / 2;
  add({ t: 'platform', p: [x, cm(top - .36), cm(-start - middle)], s: [width, .72, depth],
    invisible: true, edgeGrinding: true, grp, nm: 'Footbridge · wood' });
  for (let k = 0; k < boards; k++) set('groveduck', x, start + from + (k + .5) * depth / boards,
    { w: scale, yaw: k % 2 * 180, y: cm(top - .12 * scale), grp });
  for (const side of SIDES) {
    const s = middle + side * (depth / 2 - .55), through = x + side * (width / 2 - .55);
    beam(through, rise - .85, middle, .34, rise - .33, depth, 1.2);
    beam(x, rise - .96, s, width - .5, rise - .38, .46);
    for (const edge of SIDES) beam(x + edge * (width / 2 - .55), -7, s, .42, rise - .58, .42, .72);
  }
  // Pick out the high steps from below. Keep the lamp at the outside
  // corner, away from the landing line and the fruit.
  if (rise >= 1.5) set('grovelantern', x + Math.sign(x) * (width / 2 - .45), start + from + .5,
    { vr: 1, w: 1.5, y: top, grp });
  shine(x, rise + 4.4, start + from + .4, 9.2, '#ffd08b', 12);
  fruit(x, start + from + 1.8, rise + 1);
}

const OVERHANG = 3;
function cane({ add, set, shine, fruit }: Kit, beam: Beam, grp: number, start: number, run: BambooRun): void {
  const floor = floorAt(start), extent = run.length + OVERHANG * 2;
  for (const [i, line] of run.lines.entries()) {
    // Sample the same arched pole for the player's rail, the bark and
    // the props. Both ends overlap firm ground so a walk can catch it.
    const on = (d: number): [number, number, number] => {
      const u = Math.max(0, Math.min(1, d / run.length)), v = u * (line.length - 1);
      const j = Math.min(line.length - 2, Math.floor(v)), t = (1 - Math.cos((v - j) * Math.PI)) / 2;
      return [cm(line[j] + (line[j + 1] - line[j]) * t), cm(floor + .82 + run.crest * Math.sin(u * Math.PI) ** 2), cm(-start - d)];
    };
    const n = Math.ceil(extent / 1.5), points = Array.from({ length: n + 1 }, (_, k) => on(extent * k / n - OVERHANG));
    const [x, y, z] = points[0];
    add({ t: 'rail', p: [x, y, z], pts: points.map(([a, b, c]) => [cm(a - x), cm(c - z), 0, cm(b - y)]),
      invisible: true, drive: 11, wobble: .25, grp, nm: 'Bamboo crossing' });
    const skin = railSkin(points, { look: 'bamboo', every: 1.7, thick: .44, soft: false, seed: Math.round(start) + i });
    add({ t: 'mesh', ...skin, tex: GROVE_PAINTED, solid: false, castShadow: false, grp, nm: 'Bamboo · wood' });
    for (const d of [-2, run.length + 2]) {
      const [a, b] = on(d);
      set('grovesaddle', a, start + d, { y: b - .8, grp });
    }
    const bays = Math.ceil(run.length / 10);
    for (let k = 1; k < bays; k++) {
      const d = run.length * k / bays, [a, b] = on(d), high = b - floor;
      beam(a, -7, d, .4, high - .24, .45);
      beam(a, high - .56, d, 1.25, high - .18, .6, 1.45);
    }
    for (let d = 2; d < run.length; d += i ? 3.5 : 6.5) {
      const [a, b] = on(d);
      fruit(a, start + d, b - floor + 1);
    }
    for (let k = 0; k <= bays; k++) {
      const d = k * run.length / bays, [a, b] = on(d);
      shine(a, b - floor + 3.5, start + d, 7, '#ffdc94', 12);
    }
  }
  for (let d = 3, i = 0; d < run.length; d += 5.5, i++) shine(i % 2 ? 4 : -4, 1, start + d, 4.5, '#ee532e', 9);
}

// The taller trees withdraw from the lip. Beside the plantations they
// stand in rows, in the water on either side of the dyke, then give way
// to the dead wood and finally to rock on the way up to the quarry.
function banks({ set }: Kit, grp: number, after: number, start: number, end: number): void {
  const early = after < 10, wet = [5, 7, 11, 13, 15].includes(after);
  for (const side of SIDES) {
    for (let i = 0, s = start + (side > 0 ? 3 : 7); s < end; i++, s += 9.5) {
      const n = noise(i + after, side), out = halfAt(s), x = side * (out + 4.4 + n);
      const kind = after === 1 ? (i % 3 ? 'grovebamboo' : 'grovetall')
        : after < 5 ? 'groverubber' : after < 10 ? (i % 3 ? 'groveareca' : 'grovebamboo')
        : after === 17 || after === 12 && i % 2 ? 'grovebasalt' : after >= 14 || i % 3 ? 'grovedead' : 'grovetall';
      set(kind, x, s, { vr: i % 2, yaw: Math.round(n * 90 - side * 90), y: cm(landAt(x, s) - .18), w: cm(1 + n * .17), grp });
      if (i % 2) continue;
      const by = s + 2.5, near = side * (out + (wet ? 3 : 1.45));
      set(wet ? 'groverush' : early ? 'grovefern' : 'groverock', near, by,
        { vr: i % 3, yaw: Math.round(n * 180), w: cm(1.25 - n * .3), y: cm(landAt(near, by) - .15), grp });
    }
  }
}

export function buildCrossings(kit: Kit): void {
  const { add, set, shine, fruit } = kit;
  for (const { after, start, end, name, spans, patrols } of PATHS) {
    const grp = 200 + after, floor = floorAt(start);
    add({ t: 'checkpoint', p: [-2, floor, cm(-start - 1)], grp, nm: name });
    banks(kit, grp, after, start, end);
    for (const { x, s, foe } of patrols) {
      add({ t: 'enemy', p: [x, floor, cm(-start - s)], foe, speed: foe === 'turtle' ? 1.8 : 2.5,
        range: 2.7, wake: 17, grp, nm: 'Bridge patrol' });
      shine(x, 4, start + s - 1, 9, '#ffc88b', 12);
      if (foe === 'turtle') for (const a of [-1.2, 0, 1.2]) fruit(x + a, start + s, 3.9);
    }
    for (const { from, to, run } of spans) {
      const a = cm(start + from), b = cm(start + to), half = halfAt(a), { length } = run, { beam, stakes, mesh } = timber();
      const rail = run.kind === 'bamboo';
      // Extend under both lips. A rider can already be beyond the cut in
      // plan view by the time their feet reach the kill plane.
      add({ t: 'pit', p: [0, cm(floor - (rail ? 2.8 : 4.5)), cm(-(a + b) / 2)], s: [2 * half + 2, 1, cm(length + 14)],
        invisible: true, grp, nm: rail ? 'Spike pit' : 'Washout' });
      for (const side of SIDES) {
        const d = side < 0 ? 0 : length, s = side < 0 ? a - 1.5 : b + 1.5;
        beam(0, -7.1, d + side * .3, 2 * half + 1, -.02, .6, .65);
        beam(side * (half + .55), -7.1, length / 2, .5, 0, length, .48);
        for (let k = 2; k < length; k += 5) beam(side * (half + .2), -7.1, k, .38, .22, .38);
        beam(0, -.42, d, 2 * half + .5, .04, .38, 1.55);
        set('grovelantern', side * (half - 1.6), s, { vr: 1, y: floor, w: 1.4, grp });
        shine(0, 4, s, 9, '#ffcb85', 13);
      }
      beam(0, -7.5, length / 2, 2 * half + 1, -7, length, .09);
      if (rail) {
        stakes(length, half);
        cane(kit, beam, grp, a, run);
      }
      const bridge = rail ? run.footbridge : run;
      if (bridge) {
        let x = 0, rise = 0, lip = 0;
        for (const deck of bridge.decks) {
          fruit((x + deck.x) / 2, a + (lip + deck.from) / 2, Math.max(rise, deck.rise) + (deck.from - lip > 5 ? 2.6 : 1.6));
          landing(kit, beam, grp, a, deck);
          x = deck.x; rise = deck.rise; lip = deck.to;
        }
        fruit(x * .6, a + (lip + length) / 2, rise + (length - lip > 5 ? 2.6 : 1.6));
      }
      add({ t: 'mesh', p: [0, floor, -a], ...mesh, tex: GROVE_PAINTED, solid: false, castShadow: false, grp, nm: 'Timbers · wood' });
    }
  }
}
