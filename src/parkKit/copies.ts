import type { CustomComponent } from '../level';

// PARK KIT: things that stand in many places.
//
// A painted part of a toon park may list where else it stands (`copies`). A lamp, a boat or a house is then kept in the level
// once, and every other one costs a few dozen characters. Whoever reads a park's parts (how it is drawn, what is ridden, where its
// shore runs) reads them unfolded: a copy is a part like any other, turned and moved.

/** Where a part stands again: metres east, up and south of its own place, the degrees it is turned by (as `yaw` turns), and how many
 * times its size it has (its own, if left out). */
export type PartCopy = [east: number, up: number, south: number, turn: number, size?: number];

const COPIES = 1000;
export const validCopies = (value: unknown): value is PartCopy[] => Array.isArray(value) && value.length > 0 && value.length <= COPIES &&
  value.every(c => Array.isArray(c) && (c.length === 4 || c.length === 5) && c.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e5) && (c.length === 4 || c[4] >= .01 && c[4] <= 100));

/** A part wherever it stands: itself, then a part for each of its copies. */
export function standing(c: CustomComponent): CustomComponent[] {
  const { copies, ...one } = c; if (!copies?.length) return [c];
  const { p, yaw = 0, s = [1, 1, 1] } = one;
  return [one, ...copies.map(([x, y, z, turn, size = 1]): CustomComponent => ({ ...one, p: [p[0] + x, p[1] + y, p[2] + z], yaw: yaw + turn, ...(size === 1 ? {} : { s: [s[0] * size, s[1] * size, s[2] * size] }) }))];
}
