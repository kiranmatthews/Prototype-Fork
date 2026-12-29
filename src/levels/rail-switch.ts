import { BoxGeometry } from 'three';
import type { CustomComponent } from '../level';

// Crates stay square to the world. A diagonal rail passes the corner
// of the footprint. On a straight bar leave the shelf within spin
// reach from either stance, including the rider's shorter side.
export const SWITCH_OFFSET = { straight: 1.3, diagonal: 1.65 } as const;

export function switchPedestal(
  name: string,
  [x, top, z]: [number, number, number],
  foot: number,
  yaw = 0,
  gold = '#ffc539',
  post = '#433e55',
): CustomComponent[] {
  const round = (n: number) => Math.round(n * 10000) / 10000;
  function block(width: number, bottom: number, height: number, color: string): CustomComponent {
    const box = new BoxGeometry(width, height, width);
    const part: CustomComponent = {
      t: 'mesh', nm: name + ' · switch pedestal', p: [x, round(bottom + height / 2), z], yaw,
      vertices: Array.from(box.getAttribute('position').array, round),
      indices: Array.from(box.index!.array), normals: Array.from(box.getAttribute('normal').array),
      tex: 'solid', color, solid: false, scenerySolid: false,
    };
    box.dispose();
    return part;
  }
  return [block(1.74, top - .3, .3, gold), block(.38, foot, top - .3 - foot, post)];
}
