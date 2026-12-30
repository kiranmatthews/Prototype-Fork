import { mix, type Point3 } from '../downhill/course';
import { dice, round, shade, tint, type RoadKit } from './low-road-kit';
import { RoadScenery } from './low-road-scenery';
import { SLIPSTREAM_JUMPS as jumps, SLIPSTREAM_ROAD as road } from './slipstream-route';

const shale = tint('#756f66'), slate = tint('#535961'), clay = tint('#976342');
const bark = tint('#694635'), wood = tint('#daac6f');

// Trigger across the width of this pass only. Heights distinguish the
// lower bore from the rider crossing overhead on the way into a loop.
const zone = (s: number) => [...road.place(s, 0, 2), 15, 13, 6, road.yaw(s)].map(round);
const forward = (s: number): Point3 => [Math.sin(road.at(s).heading), 0, -Math.cos(road.at(s).heading)];

export function breakaways(kit: RoadKit, sun: Point3) {
  const scene = new RoadScenery(kit, { sun, grp: 11, stretch: 24 });
  // A single pile is one moving body. Flush it before laying the next.
  function body(name: string, s: number) {
    const pile = scene.facets(s, 0, 0);
    pile.extra = { nm: name, flatShading: true };
    return pile;
  }

  // The broken end leaves the other side open. A rider in this lane
  // has time to see the crown come down and ollie the trunk.
  function timber(s: number, side: number, lead: number) {
    const pile = body('Falling cedar', s), pivot = kit.point(s, side * 7.5, .48);
    const limb = (t: number, along = 0, lift = 0): Point3 => {
      const p = road.place(s + along, side * (7.5 - 8.1 * t));
      p[1] = mix(pivot[1], road.at(s).y + .38, t) + lift;
      return p;
    };
    scene.limb(pile, [pivot, limb(.55), limb(1)], t => .68 - .32 * t, 8,
      (t, up) => t === 1 ? wood : shade(bark, 1 + up * .28));
    for (const [t, way] of [[.22, 1], [.48, -1], [.71, 1], [.81, -1]]) {
      scene.limb(pile, [limb(t), limb(t + .15, way * .95, .51)], a => .22 - .09 * a, 5, a => a ? wood : bark);
    }
    pile.extra = { ...pile.extra,
      solid: true, solidSides: true, edgeGrinding: false, vert: false,
      cue: { by: 'runner', zone: zone(s - lead), delay: .18, shake: .18,
        from: { pivot, axis: forward(s), turn: side * 84 }, seconds: .86, sound: 'knock', dust: 1.55, quake: .38 },
    };
    scene.flush();
  }
  timber(132, 1, 47);
  timber(2430, 1, 48);

  // A seam in the roof opens in stages. The falling teeth form a wedge
  // on the inside of the bend and leave the outside line open.
  for (let i = 0; i < 3; i++) {
    const s = 588 + 6 * i, pile = body('Splitting roof', s);
    const at = road.place(s, 4.7 - i * 1.12, .9);
    const f = scene.facing(at, road.at(s).heading);
    scene.lump(pile, f, [0, 0, 0], [1.7, 3.6 - i * .38, 2.35], 1, .27, s, up => shade(shale, .8 + up * .34));
    scene.lump(pile, f, [-1.1, -.55, 1.2], [1, .95, 1.05], 0, .34, s + 1, up => shade(slate, 1 + up * .3));
    pile.extra = { ...pile.extra,
      solid: true, solidSides: true, edgeGrinding: false, vert: false,
      cue: { by: 'runner', zone: zone(550), delay: .22 + .33 * i, shake: .22,
        from: { move: [0, 9, 0], turn: 50 - i * 47, axis: forward(s), pivot: at },
        seconds: .77, sound: 'groan', dust: 1.7, quake: i === 2 ? .51 : .2 },
    };
    scene.flush();
  }

  function roll(name: string, trigger: number, speed: number, radius: number, route: Point3[], delay = 0) {
    const pts = route.map(([s, u, y]) => road.place(s, u, y));
    kit.add({ t: 'stone', p: pts[0], pts, speed, radius, nm: name, grp: 11,
      cue: { by: 'runner', zone: zone(trigger), delay, quake: radius * .12, dust: 1.3 } });
  }

  // A rock drops into the left lane alongside the loose scree, then
  // runs off the takeoff under its own momentum and plunges into the cut.
  roll('Runaway boulder', 984, 5, 2.55, [
    [1003, -12, 10], [1006, -8, 4.6], [1012, -4.6, 0], [1017, -3.3, .86], [1024, -2.6, 0],
    [1039, -2.9, 0], [1056, -3, 0], [1063, -3.3, -.1], [1072, -3.6, 0], [1078, -3.9, 0],
    [1087, -5, 2], [1094, -7, -1], [1102, -11, -21],
  ]);

  // At the sluice the remains of the old shelf peel away in sequence.
  // Everything under the wheels up to the lip is permanent dirt.
  const { lip, bank } = jumps[3];
  const random = dice(32);
  for (let i = 0; i < 5; i++) {
    const s = mix(lip, bank, (i + .5) / 5), pile = body('Crumbling shelf', s);
    const f = scene.facing(road.place(s, 0, -2), road.at(s).heading);
    for (let j = -1; j <= 1; j++) {
      const r = 2.55 + random() * .9;
      scene.lump(pile, f, [j * 3.6, -1.4, 0], [r, 3, 4.6], 1, .21, s + j, up => up > .52 ? clay : shale);
    }
    const side = i % 2 ? -1 : 1;
    pile.extra.cue = { by: 'runner', zone: zone(lip - 29), delay: .17 + i * .15, shake: .16,
      to: { move: [side * 4, -32, 0], turn: side * 73, axis: forward(s), pivot: f.at }, seconds: 1.28,
      gone: true, sound: i % 2 ? 'groan' : undefined, dust: 1.2, quake: i === 0 ? .45 : .14 };
    scene.flush();
  }

  // A cascade of stones follows the water into the gorge. The biggest
  // one bursts the rock below the rider's flight and scatters its pieces.
  const falls = jumps[4].lip;
  for (const [d, size, delay] of [[14, 1.35, 0], [24, 3.5, .12], [31, 1.9, .3], [19, 1.1, .57]]) {
    const s = falls + d;
    roll('Cascade rockfall', falls - 25, 7, size, [
      [s, -21, 24], [s, -14, 14], [s, -8, -1], [s, -4, -10], [s, 0, -22],
    ], delay);
  }
  const split = body('Rock spur', falls);
  const f = scene.facing(road.place(falls + 24, -5, -10), road.at(falls).heading);
  for (let i = 0; i < 9; i++) {
    scene.lump(split, f, [-3 * random(), -3 * random(), i - 4], [3.4, 5, 2], 0, .3, i,
      up => shade(slate, 1 + .45 * up));
  }
  split.extra.cue = { by: 'boulder', burst: 13, dust: 2, quake: .48, sound: 'groan' };
  scene.flush();

  // The returning sweep of the spiral brings the rider alongside a
  // second rolling mass. It ploughs through a slab and goes over the edge.
  const sweep: Point3[] = [[2727, 11, 9], [2733, 7, 4.5], [2740, 3.4, 0], [2746, 2.5, .62]];
  for (let s = 2752; s <= 2800; s += 4) sweep.push([s, 2.65, 0]);
  sweep.push([2806, 4.1, .16], [2811, 7, 0], [2818, 13, -12]);
  roll('Spiral boulder', 2720, 8, 2.85, sweep);
  const pile = body('Fractured slab', 2811);
  const ledge = scene.facing(road.place(2811, 7.8), road.at(2811).heading);
  for (let i = 0; i < 7; i++) scene.lump(pile, ledge, [random(), random() * 2, i - 3], [1.8, 2.7, 1.6], 0,
    .25, i + 10, up => shade(shale, .86 + .46 * up));
  pile.extra.cue = { by: 'boulder', burst: 8, dust: 2, quake: .58, sound: 'groan' };
  scene.flush();
}
