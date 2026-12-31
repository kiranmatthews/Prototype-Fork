import type { CustomComponent } from '../level';
import { ANCIENT_NATIVE_SIZE, ANCIENT_CLIFF_CROWN } from '../ancientGatesAssetBounds';
import { shopifyParkDaylight } from './shopify-park';
import type { Section } from './ancient-gates-kit';
import type { ShopifySetData } from '../shopifySet';

export type Court = 'sun' | 'jade' | 'ember' | 'crown';

// Each court has a print for the cut ends of its bowls, a second for the
// steeper spines, and a matching pennant over the checkpoint boxes.
export const stone = {
  sun: { deck: 'tan|waves-coral|free', base: 'teal|dark|free', bowl: 'check-teal|big-weave-green|tan|yellow',
    ridge: 'check-gold|big-waves-coral|tan|mint', key: 'yellow', shade: 'teal', flag: 'scurve' },
  jade: { deck: 'teal|weave-green|free', base: 'mint|dark|free', bowl: 'check-gold|big-weave-green|teal|mint',
    ridge: 'check-teal|big-waves-blue|teal|yellow', key: 'mint', shade: 'blue', flag: 'wavycheck' },
  ember: { deck: 'salmon|slant-orange|free', base: 'pink|plum|free', bowl: 'check-coral|big-waves-plum|salmon|yellow',
    ridge: 'check-navy|big-slant-orange|salmon|cream', key: 'coral', shade: 'plum', flag: 'diagonal' },
  crown: { deck: 'lilac|waves-plum|free', base: 'lilac|plum|free', bowl: 'check-violet|big-waves-plum|lilac|yellow',
    ridge: 'check-gold|big-waves-plum|lilac|mint', key: 'yellow', shade: 'violet', flag: 'bricks' },
} as const;

type Point = [number, number, number];
type Kind = keyof typeof ANCIENT_NATIVE_SIZE;
const r = (n: number): number => Math.round(n * 1000) / 1000;
const seed = (i: number): number => { const v = Math.sin(i * 32.17 + 15.2) * 3495; return v - Math.floor(v); };

/** All of the carved work is the shipped Gates Tripo/Meshy kit, at a
 * single scale per piece. The painted courses and their frames use the
 * Shopify set so they share the rider's ink, light, haze and moving sky. */
export function dressAncientGates(components: CustomComponent[], sections: Section[], bonus: boolean) {
  const end = sections[sections.length - 1].b;
  const lowest = Math.min(...components.filter(c => c.t === 'vertramp').map(c => c.p[1] - (c.amp ?? 0)));
  const sea = Math.floor(lowest) - 8, bed = sea - 4;
  const beams: NonNullable<ShopifySetData['beams']> = [], columns: NonNullable<ShopifySetData['columns']> = [];
  const banners: NonNullable<ShopifySetData['banners']> = [];
  const scenery: CustomComponent[] = [];
  const prop = (dkind: Kind, x: number, y: number, z: number, h: number, nm: string, yaw = 0, color = '#ffffff'): void => {
    const s = ANCIENT_NATIVE_SIZE[dkind].map(v => v * h / ANCIENT_NATIVE_SIZE[dkind][1]) as Point;
    scenery.push({ t: 'decor', dkind, p: [r(x), r(y), r(z)], s, nm, yaw: r(yaw), color, grp: 90, solid: false, scenerySolid: false });
  };
  const beam = (paint: string, x: number, y: number, z: number, w: number, h: number, d: number, lean = 0): void => {
    beams.push([paint, r(x), r(y), r(z), r(w), r(h), r(d), 0, r(lean)]);
  };
  const column = (paint: string, x: number, y: number, z: number, radius: number, h: number, top = radius): void => {
    columns.push([paint, r(x), r(y), r(z), radius, r(h), top, 8]);
  };
  const courtAt = (x: number) => sections.find(s => x < s.b) ?? sections[sections.length - 1];
  const plinth = (x: number, y: number, z: number, width: number, depth: number): void => {
    const palette = stone[courtAt(x).court];
    beam(palette.shade + '|tan', x, (y + bed) / 2, z, width, y - bed, depth);
  };
  const torch = (x: number, y: number, z: number): void => {
    scenery.push({ t: 'torch', p: [r(x), r(y), z], rise: 2.2, w: .82, grp: 90, nm: 'Votive flame' });
  };

  const axles = new Set<number>();
  // Overlook and bowl supports are spaced to leave windows onto the valley.
  for (const c of components) {
    const [x, y] = c.p, palette = stone[courtAt(x).court];
    if (c.t === 'platform' && c.s) {
      const [w, h] = c.s, bottom = y - h / 2, top = y + h / 2;
      if (c.nm === 'Reliquary balcony') {
        for (const dx of [-2, 2]) {
          column('plum', x + dx, bed, -3.6, .46, bottom - bed);
          beam('yellow', x + dx, bottom - .25, -1.3, .62, .55, 5.7);
        }
        continue;
      }
      const n = Math.max(1, Math.round(w / 11));
      for (let i = 0; i < n; ++i) {
        const at = x - w / 2 + (i + .5) * w / n;
        const height = Math.min(10, bottom - bed, w / n * 1.75);
        if (bottom - height > bed) plinth(at, bottom - height + .2, 0, 3.4, 3.5);
        prop('ancienttikipier', at, bottom - height, 0, height + .08, 'Carved bearing');
        beam(palette.key, at, bottom - .14, 0, Math.min(w / n - .1, 4.6), .36, 5.1);
        if (c.edgeGrinding === false) {
          // Gold rivets along the base, below the moving silhouette.
          beam(palette.key, at, y, 3.03, .52, .52, .12, 45);
        }
      }
      if (c.edgeGrinding !== false) {
        for (const side of [-1, 1]) {
          prop('ancienttropicalplant', x + side * (w / 2 - 2), top - .12, -2.7,
            1.2 + seed(x * side) * .7, 'Flowering bromeliads', side * 16);
        }
      }
    }
    if (c.t === 'mover' && c.s) {
      // The inner piston retracts into this socket. The moving plinth and
      // both walls ride the same sine in the level's own component data.
      const socket = y - (c.amp ?? 0) - .85;
      for (const side of [-1, 1]) {
        const at = x + side * c.s[0] * .27;
        column('dark', at, bed, 0, 2, socket - bed, 1.45);
        column('yellow', at, socket - .65, 0, 1.8, .65);
      }
      // Striping along the stationary lift guides is a height reference
      // from the neighbouring bowl, including when the rider is airborne.
      for (const side of [-1, 1]) {
        const at = x + side * c.s[0] * .37, top = y + (c.amp ?? 0) + 6;
        column('dark', at, bed, -4.5, .34, top - bed);
        for (let i = 0; i < 3; ++i) column(palette.key, at, top - i - .45, -4.5, .42, .45);
      }
    }
    if (c.t === 'rail' && c.pts && c.turning && !axles.has(x)) {
      // Open dials leave the counter-moving spokes and the valley in
      // view. Two long gold marks show the catch and delivery heights.
      axles.add(x);
      const radius = Math.hypot(c.pts[0][0], c.pts[0][3] ?? 0);
      column('dark', x, bed, -5, .7, y - bed, .48);
      beam(palette.shade, x, y, -4, 3.5, 3.5, 2, 45);
      beam('gold', x, y, -2.8, 2.6, 2.6, .65, 45);
      beam('plum', x, y, -1.36, 1.6, 1.6, 2.3);
      beam('yellow', x, y, -.37, 1.12, 1.12, .58, 45);
      for (let j = 0; j < 24; ++j) {
        const a = j * Math.PI / 12, mark = j === 13 || j === 1;
        const length = mark ? 1.8 : j % 3 ? .38 : .82;
        const d = radius + .55 + length / 2;
        beam(mark ? 'yellow' : j % 3 ? 'cream' : palette.shade,
          x + d * Math.cos(a), y + d * Math.sin(a), -4, length, mark ? .66 : .32, .45, j * 15);
      }
    } else if (c.t === 'rail' && c.pts && c.amp) {
      // Travel limits and the high receiving mark stay still. The
      // banded tips move between them with the rail's real sine.
      for (const [dx, , , dy = 0] of [c.pts[0], c.pts[c.pts.length - 1]]) {
        const at = x + dx, mid = y + dy;
        beam('dark', at, mid, -2, .27, 2 * c.amp + 1.6, .54);
        for (const sign of [-1, 1]) {
          beam('gold', at, mid + sign * c.amp, -2, 1.25, .44, .8);
          const target = dx === 0 ? sign < 0 : sign > 0;
          beam(target ? 'mint' : 'coral', at, mid + sign * c.amp, -1.53, .94, .27, .16);
        }
      }
    } else if (c.t === 'rail' && c.pts && !c.turning) {
      for (const [dx, , , dy = 0] of c.pts.slice(1, -1)) {
        const at = x + dx, ht = y + dy;
        column('dark', at, bed, -3.6, .26, ht - bed - .26);
        beam('yellow', at, ht - .22, -1.7, .28, .28, 4);
      }
    }
    if (c.t === 'ropeswing' || c.t === 'rigging') {
      // Suspended yard and end stops. The negative-Z posts leave both
      // the catch and the dismount unobstructed in profile.
      const reach = c.t === 'rigging' ? (c.w ?? 6.4) / 2 : (c.range ?? 0) + .6;
      beam('post', x, y + .25, -1.3, reach * 2 + 1.65, .65, 3.2);
      beam(palette.key, x, y + .43, .39, reach * 2 + 1.84, .22, .24);
      for (const side of [-1, 1]) {
        const tip = x + side * (reach + .4);
        column(palette.shade, tip, bed, -5, .58, y - bed + .4, .4);
        beam('post', tip, y + .02, -2.64, .74, .57, 5.7);
        beam('gold', tip, y + .27, -.14, .44, .96, 1.6);
        beam(palette.shade, tip, y + .22, .73, .4, .4, .3, 45);
        beam(palette.key, tip, y + .15, -4.9, 1.4, 1.4, .8, 45);
      }
    }
    if (c.t === 'trampoline' && c.s) {
      for (const side of [-1, 1]) {
        const tip = x + side * (c.s[0] / 2 - .45);
        column('post', tip, bed, -1.94, .55, y - bed - .4);
        beam(palette.shade, tip, y - 1, 0, 1, 1.3, 5.1);
        beam('yellow', tip, y - .7, 0, 1.13, .3, 5.3);
      }
    }
    if (c.loopSide && c.loopRadius) {
      // Radial lintels behind the open ring leave the entire riding ribbon,
      // both lanes and the fruit inside it visible from the side.
      const radius = (c.loopRadius + 1.1) * 1.18;
      for (let j = -7; j <= 7; ++j) {
        const a = j * Math.PI / 12, reach = j % 2 ? 1.15 : 2.5;
        const distance = radius + reach * .5;
        beam(j % 2 ? palette.key : 'gold', x + Math.sin(a) * distance, y + c.loopRadius + Math.cos(a) * distance,
          -8, .65, reach, .8, -j * 15);
      }
    }
  }

  const standard = (x: number, top: number, z: number, court: Court, sign: number, size: number): void => {
    const clothX = x + sign * size * .5;
    column('post', x, bed, z, .21, top - bed + .55);
    column('yellow', x, top + .55, z, .4, .88, .06);
    beam(stone[court].key, clothX, top, z, size + .8, .2, .26);
    banners.push([stone[court].flag, r(clothX - size / 2), r(top), r(z + .17), 0, size, r(size * 1.75)]);
  };
  const arch = (x: number, y: number, h: number, court: Court, label: string): void => {
    const z = -h * .88 - 6, foot = y - h * .34;
    for (const sign of [-1, 1]) {
      const post = x + sign * h * .34;
      plinth(post, foot + 1, z, h * .26, h * .37);
      beam(stone[court].key, post, foot + .32, z, h * .29, .82, h * .42);
      // Keep the first return-wall boxes clear of the banner silhouette.
      standard(x + sign * h * (x === 0 ? .76 : .56), y + .39 * h, z + 3, court, sign, 3.2);
      prop('ancienttropicalplant', x + sign * h * .38, foot + .6, z + h * .18, 5.5, 'Gate gardens', sign * 32);
    }
    prop('ancienttikigate', x, foot, z, h, label);
  };

  for (const [i, s] of sections.entries()) {
    if (!i || s.court !== sections[i - 1].court) {
      arch(s.a, s.y, bonus ? 16 : 19 + i / 4, s.court, s.name);
    } else {
      // Between the great gates a pair of standards marks the checkpoint.
      // Leave a view through to the valley and the next climb.
      for (const side of [-1, 1]) {
        const post = s.a + side * 7;
        standard(post, s.y + 6.5, -8, s.court, side, 2.1);
        plinth(post, s.y - 3, -8, 3, 3);
        prop('ancienttikipier', post, s.y - 3.7, -8, 6, 'Wayside guardian', -side * 18);
      }
    }
    for (const side of [-1, 1]) torch(s.a + side * 3.6, s.y, -2.2);
    // Vary the depth of the valley. The shrine on the opposite bank is
    // at its tallest where the player has furthest to climb.
    const middle = (s.a + s.b) / 2;
    const height = s.y - bed + 27 + i % 4 * 5;
    prop('ancienttikishrine', middle, bed - 4, -76 - i % 3 * 11, height, 'Temple on the far bank',
      i % 2 ? -14 : 16, s.court === 'ember' ? '#ffb17d' : '#b4e1e4');
    if (s.court === 'crown') {
      for (const side of [-1, 1]) prop('ancienttikishrine', middle + side * height * .52, bed - 4, -90,
        height * .77, 'Heavenly court', side * -12, '#cec4ff');
    }
  }
  const finish = components.find(c => c.t === 'gate')!;
  arch(finish.p[0], finish.p[1], bonus ? 17 : 23, 'crown', 'Gate of the heavens');
  for (const side of [-1, 1]) torch(finish.p[0] + side * 4, finish.p[1], -2.2);

  // Tiered shelves with real depth between them. The tree roots meet the
  // measured crown of the cliff, a little below its bounding-box top.
  const tints = { sun: '#edd7b4', jade: '#90c5b5', ember: '#ffa17a', crown: '#bbb1ee' };
  for (let i = 0, x = -42; x <= end + 52; i++, x += 26 + seed(i) * 17) {
    const s = courtAt(x), z = -43 - seed(i + 36) * 14, top = s.y + seed(i + 7) * 15 - 5;
    const height = Math.min(47, top - bed + 5);
    const base = top - height;
    if (base > bed) plinth(x, base + 5, z, height * .54, height * .55);
    prop('ancientcanyonrock', x, base, z, height, 'Sandstone tooth', 0, tints[s.court]);
    const roots = base + ANCIENT_CLIFF_CROWN * height - 1.6;
    if (s.court === 'ember') {
      prop('ancienttikipier', x, roots, z, 12 + seed(i + 35) * 9, 'Sentinel of the fire court', i % 2 ? 16 : -12, '#ffb581');
    } else {
      prop(i % 2 ? 'trialsv2treea' : 'trialsv2treeb', x, roots, z, 9 + seed(i + 15) * 8,
        'Tree on the escarpment', 360 * seed(i + 55), s.court === 'crown' ? '#dad2ff' : '#caf4dc');
    }
    prop('ancienttropicalplant', x + 2, roots - .5, z + 1, 3.4, 'Wild ginger', i * 13);
  }
  components.push(...scenery);
  const look = shopifyParkDaylight();
  const set: ShopifySetData = { park: 'beach', at: [end / 2, sea + 2.88, -540], beams, columns, banners };
  return {
    killY: sea - 7,
    look: { ...look, shopifySet: set, atmosphere: { ...look.atmosphere,
      backdrop: 'painted sky' as const, hazeElevation: .055, fogNear: 53, fogFar: 178,
      fogColor: bonus ? '#c6b0dc' : '#b7e5ee', drawDistance: 470 } },
  };
}
