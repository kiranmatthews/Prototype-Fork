import { bendAt, turnAt } from './fields';
import { after, floorAt } from './land';
import type { Tools } from './second';

// Each stretch starts at the top of the bank behind a puzzle. Keep both the way
// off the bank and the approach to the next checkpoint and its clue clear.
export function campPaths({ add, set, fruit, shine, groups }: Pick<Tools, 'add' | 'set' | 'fruit' | 'shine' | 'groups'>): void {
  const grp = groups.camp;
  const warm = (x: number, s: number, up = 0): void => { shine(x, 3.5 + up, s - 1.4, 7.4, '#ffcb8e', 11); };

  // Delay the first crossing until the patrol is in view.
  function patrol(foe: 'grunt' | 'turtle' | 'spiker', x: number, s: number, range: number, speed: number, up = 0): void {
    add({ t: 'enemy', foe, p: [x, floorAt(s) + up, -s], range, speed, wake: 16, grp, nm: 'Camp patrol' });
    if (up === 0) warm(x, s);
  }

  // The road bends under each straight run of sandbags or pipe. Transform the
  // boards and their supports together, then give the whole one solid top.
  function footing(x: number, s: number, wide: number, high: number, deep: number, nm: string) {
    const yaw = turnAt(s), a = yaw * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), y = floorAt(s);
    add({ t: 'platform', p: [x, y + high / 2, -s], s: [wide, high, deep], yaw, invisible: true, edgeGrinding: true, grp, nm });
    warm(x, s, high);
    return (kind: string, across: number, along: number, up: number, { yaw: turn = 0, ...options }: { yaw?: number; w?: number; vr?: number } = {}): void => {
      const at = s + across * sin + along * cos;
      set(kind, x + bendAt(s) + across * cos - along * sin - bendAt(at), at, { y: y + up, yaw: yaw + turn, grp, ...options });
    };
  }

  function hurdle(s: number, pipe = false): void {
    const place = footing(0, s, 11.9, 1.08, pipe ? 1.04 : .74, pipe ? 'Water main · iron' : 'Sandbag wall · earth');
    if (pipe) {
      for (const side of [-1, 1]) {
        place('grovepipe', side * 3, 0, 0, { yaw: 90 });
        place('grovelantern', side * 4.7, -1, 0, { vr: 1, w: 1.35 });
      }
      shine(0, 1.8, s - 2, 4.8, '#ffce91', 8);
    } else for (const x of [-4.5, -1.5, 1.5, 4.5]) place('grovebags', x, 0, -.04);
    fruit(0, s - 2.2, 1.6); fruit(0, s, 2.5); fruit(0, s + 2.2, 1.6);
  }

  // Duckboards on sandbags in the flooded fields, on the water mains at
  // the mine. A second course of sandbags lifts the higher landing.
  function deck(x: number, s: number, support: 'bags' | 'pipe', tier: 1 | 2, guard = false): void {
    const base = tier === 2 ? 1.06 : 0, top = base + 1.2;
    const place = footing(x, s, 5.96, top, 3.56, 'Duckboards · wood');
    const bags = (up: number): void => {
      for (const side of [-1, 1]) {
        for (const x of [-1.5, 1.5]) place('grovebags', x, side * 1.4, up, { yaw: side > 0 ? 0 : 180 });
        place('grovebags', side * 2.6, 0, up, { yaw: side * 90 });
      }
    };
    if (tier === 2) bags(-.04);
    if (support === 'pipe') for (const z of [-1.1, 0, 1.1]) place('grovepipe', 0, z, base, { yaw: 90 });
    else bags(base - .04);
    // One six-metre boardwalk spans the supports.
    place('groveduck', 0, 0, top - .36, { w: 3 });
    if (guard) patrol('grunt', x, s, 1.5, 1.9, top);
    else fruit(x, s, top + 1);
  }

  // A walker in the first clearing, then a clean hop. The turtle offers a
  // higher bounce for the fruit in the plantation. The bonus hall stays quiet.
  patrol('grunt', -.35, after(1, 12.8), 2.25, 2.6);
  hurdle(after(2, 16));
  const spring = after(3, 13);
  patrol('turtle', 0, spring, 1.9, 1.8);
  for (const x of [-1.25, 0, 1.25]) fruit(x, spring, 3.9);

  // Two steps up before the rafts. The piles on both sides remain reachable
  // from below. Leave the lost load and its approach to themselves.
  const low = after(5, 12), high = after(5, 17.8);
  deck(.7, low, 'bags', 1);
  deck(-.6, high, 'bags', 2);
  fruit(-.6, high + 2.6, 3.5);
  patrol('spiker', 0, after(7, 15), 2.8, 2.4);

  // Beyond the rail puzzle, hurdle the water main. A walker guards the
  // pair off to the left. The burning page gets the next clearing to itself.
  hurdle(after(11, 13.6), true);
  patrol('grunt', -2.6, after(11, 23.5), 1.8, 2);
  patrol('grunt', 1.3, after(13, 10.5), 2, 2.5);
  patrol('grunt', -1.6, after(13, 22), 2, 2.8);

  // Up and over the pipes in the burnt wood. A spring in the next clearing
  // offers a shortcut to the upper deck. The store before the lamps is quiet.
  deck(-.35, after(14, 10.6), 'pipe', 1);
  deck(1.15, after(14, 16.4), 'pipe', 2);
  deck(-.55, after(14, 22.2), 'pipe', 1);
  patrol('turtle', -.3, after(15, 13.5), 1.8, 1.9);
  deck(-1.25, after(15, 19.6), 'pipe', 2);

  // One last low hurdle, then a walker on the boards. Plenty of flat road
  // beyond it to line up with the checkpoint and take out the board.
  hurdle(after(17, 10.5), true);
  deck(0, after(17, 22.5), 'pipe', 1, true);
}
