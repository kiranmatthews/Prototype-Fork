import * as THREE from 'three';
import { Dice, INK, Kit, blockGeometry, clamp, contact, fbm, join, noise3, smooth, sweep, type GroveModel, type GroveModelSpec } from './model';

// WHAT THREE OF THE LATER FIELDS ARE MADE OF: the lamp that has to go out, the wall with four doors, and the foot of the giant that the
// lightning fells. Stone, iron and old timber: grey, black and brown, no sign on any of it.

const _c = new THREE.Color();
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const old = (seed: number) => (p: THREE.Vector3, c: THREE.Color): void => { c.lerp(_c.set(INK.timberDark), clamp(.45 + .7 * noise3(p.x * 5 + seed, p.y * .9, p.z * 5), 0, .9)).multiplyScalar(1 + .16 * noise3(p.x * 2.2, p.y * 9 + seed, p.z * 7)); contact(c, p.y, .9, .5); };
const damp = (seed: number) => (p: THREE.Vector3, c: THREE.Color): void => { c.multiplyScalar(1 + .3 * fbm(p.x * 1.2 + seed, p.y * 1.1, p.z * 1.2)).lerp(_c.set('#23241f'), clamp(.3 + .7 * fbm(p.x * .8 + seed, p.y * .35, p.z), 0, .75)).lerp(_c.set(INK.moss), .45 * smooth((1.1 - p.y) / 1.2) * clamp(.4 + noise3(p.x * 1.7, p.y, p.z * 2 + seed), 0, 1)); contact(c, p.y, .8, .5); };

/** The wall across the road: three piers of dressed stone, two half ones that run into the rock, beams over the four doorways and a course of
 * stone on them. Its middle is at the origin; the doors themselves are bodies of the level. */
function doors(): GroveModel {
  const dice = new Dice(1912), kit = new Kit(dice), PIER = .42, DEEP = 1.2, UNDER = 2.72;
  const courses = (x: number, wide: number, high: number, seed: number): void => { let y = -.2; for (let row = 0; y < high - .05; row++) { const h = Math.min(high - y, dice.range(.38, .5)), n = Math.max(1, Math.round(wide / 1.1)); for (let i = 0; i < n; i++) { const w = wide / n; kit.add(blockGeometry(w - .02, h - .02, DEEP * dice.range(.96, 1.02), .035), INK.stoneDark, { x: x - wide / 2 + w * (i + .5), y: y + h / 2, z: dice.range(-.02, .02), ry: dice.range(-.01, .01) }, .16, damp(seed + row)); } y += h; } };
  for (const [i, x] of [-2.625, 0, 2.625].entries()) courses(x, PIER, UNDER, i * 7);
  for (const s of [-1, 1]) courses(s * 6.15, 1.8, 3.6, 40 + s);
  // Two great beams, one before the other, hewn; the front one has been mended with a strap of iron. On them three courses of stone, gone at one end.
  for (const [z, seed] of [[.3, 1], [-.3, 2]] as const) kit.add(blockGeometry(10.7, .42, .5, .05), INK.timber, { y: UNDER + .2, z, rz: seed === 1 ? .004 : -.003 }, .1, old(seed));
  for (const x of [-1.32, 1.31, 3.95]) kit.box(.12, .48, .56, INK.ironDark, { x: x * .98, y: UNDER + .2, z: .31 });
  for (let i = 0; i < 11; i++) { const x = -4.9 + i * .97; if (i === 8) continue; kit.add(blockGeometry(.94, .44 - (i > 8 ? .14 : 0), DEEP * dice.range(.92, 1), .04), INK.stoneDark, { x, y: UNDER + .64, z: dice.range(-.03, .03), ry: dice.range(-.03, .03) }, .16, damp(70 + i)); }
  return { geometry: kit.build() };
}

/** The big lamp: two posts, a bar, and from it a storm lantern as large as a bucket. `glass` is apart: it is what goes dark. */
export const BIG_LAMP = { high: 4.15, power: 27, reach: 30, colour: '#ffcf86' } as const;
export function bigLamp(variant: number): { model: GroveModel; swinging: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  const dice = new Dice(811 + variant), kit = new Kit(dice), body = new Kit(new Dice(7)), glass = new Kit(new Dice(5)), top = 4.75;
  for (const s of [-1, 1]) {
    kit.add(blockGeometry(.2, top + .3, .2, .025), INK.timber, { x: s * 1.28, y: (top + .3) / 2 - .2, rz: s * -.012 }, .12, old(variant * 3 + s));
    kit.add(blockGeometry(.12, 1.25, .12, .02), INK.timber, { x: s * .92, y: top - .5, rz: s * .82 }, .12, old(variant * 5 + s)); for (const y of [.5, 3.1]) kit.box(.23, .06, .23, INK.ironDark, { x: s * 1.28, y });
  }
  kit.add(blockGeometry(3.1, .22, .22, .03), INK.timber, { y: top, rz: variant ? -.012 : .01 }, .12, old(9 + variant)); kit.ring(.16, .02, INK.ironDark, { y: top - .02, ry: Math.PI / 2 }, [5, 14]);
  // (hung on a hook: everything below turns about the point it hangs from, which is its origin)
  const drop = top - BIG_LAMP.high; body.tube(.012, .012, drop - .3, 5, INK.ironDark, { y: -(drop - .3) / 2 });
  body.turn([[.001, .34], [.05, .33], [.09, .27], [.24, .2], [.26, .16], [.12, .15], [.001, .15]], 16, INK.iron, { y: -drop }).turn([[.001, -.34], [.2, -.34], [.23, -.29], [.22, -.2], [.1, -.17], [.001, -.17]], 16, INK.ironDark, { y: -drop });
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; body.tube(.011, .011, .36, 4, INK.ironDark, { x: Math.cos(a) * .2, y: -drop, z: Math.sin(a) * .2 }); }
  glass.turn([[.001, -.17], [.1, -.17], [.165, -.07], [.16, .05], [.1, .15], [.001, .15]], 16, INK.bulb, { y: -drop });
  return { model: { geometry: kit.build() }, swinging: body.build(), glass: glass.build() };
}

/** What is left standing where the giant broke: his roots, and round them splinters as long as an arm. Low in the middle: there one runs over it. */
function foot(): GroveModel {
  const dice = new Dice(2203), parts: THREE.BufferGeometry[] = [], kit = new Kit(dice), bark = new THREE.Color(INK.barkDark), coal = new THREE.Color(INK.scorch);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + dice.range(-.2, .2), long = dice.range(1.6, 2.9), at = (t: number): THREE.Vector3 => V(Math.cos(a + .25 * t) * (.6 + long * t), .5 * (1 - t) ** 1.6 + .06 - .24 * t, Math.sin(a + .25 * t) * (.6 + long * t));
    parts.push(sweep([0, .3, .62, 1].map(t => ({ at: at(t), radius: .34 * (1 - t) ** .8 + .035 })), 7, INK.bark, undefined, (p, _t, _w, c) => { c.copy(bark).lerp(coal, clamp(.9 - Math.hypot(p.x, p.z) * .55 + .4 * noise3(p.x * 2, p.y * 2, p.z * 2), 0, .9)); }));
  }
  for (let i = 0; i < 22; i++) { const a = dice.range(0, 6.28), r = dice.range(.55, 1.05), side = Math.abs(Math.sin(a - Math.PI / 2)); kit.add(blockGeometry(dice.range(.08, .2), dice.range(.3, .55 + .75 * side), dice.range(.04, .1), .012), i % 3 ? INK.barkDark : INK.timberDark, { x: Math.cos(a) * r, y: .3, z: Math.sin(a) * r * .8, ry: -a, rx: dice.range(-.35, .35), rz: dice.range(-.5, .5) }, .2, (p, c) => { c.lerp(coal, clamp(.35 + .6 * noise3(p.x * 4, p.y * 3, i), 0, .9)); }); }
  parts.push(kit.build());
  // Embers in it, for as long as he looks.
  const glow = new Kit(new Dice(4)); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .3 + .06 * i; glow.ball(.035 + .02 * (i % 3), i % 2 ? '#c2410f' : '#7c240a', { x: Math.cos(a) * r, y: .16 + .03 * (i % 4), z: Math.sin(a) * r, sy: .5 }, [5, 4]); }
  return { geometry: join(parts), glow: glow.build(), lamps: [{ at: [0, .7, 0], colour: '#ff7a30', power: 1.6, reach: 8 }] };
}

export const GROVE_YARD: Record<string, GroveModelSpec> = {
  grovedoors: { label: 'Wall with four doorways', variants: 1, size: [14.1, 3.6, 1.2], build: doors },
  grovelamp: { label: 'Big lamp over a gap', variants: 2, size: [3.1, 5, .5], build: v => { const { model, swinging, glass } = bigLamp(v), at = 4.75; return { geometry: join([model.geometry!, swinging.translate(0, at, 0)]), glow: glass.translate(0, at, 0) }; } },
  grovegiantfoot: { label: 'Foot of a felled giant', variants: 1, size: [5.6, 1.4, 5.6], build: foot },
};
