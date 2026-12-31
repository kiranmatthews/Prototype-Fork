import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CarlisleMarineNet, type MarineNetLayout } from '../carlisleMarineNet';
import { KING } from '../levels/king-tide';
import { trampolineSurfacePresentations } from '../trampolineSurface';
import type { StoolState } from './tideTypes';

// A cork-bound hoop replaces the top of every second log in the race. Leave a full stroke
// of empty space under the web, with the dark inside of the float showing through the knots.
const R = KING.stool.r, OPEN = R - .35, WELL = 1;
const layout: MarineNetLayout = {
  key: 'tide', round: true, plainKnots: true, bounds: [-OPEN, OPEN, -OPEN, OPEN], corners: [0, 0],
  eyes: Array.from({ length: 8 }, (_, i) => [.47 * Math.cos(i * Math.PI / 4), .87, .47 * Math.sin(i * Math.PI / 4)]),
};

function hoop(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, paint: number) => {
    const color = new THREE.Color(paint), n = g.getAttribute('position').count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3)); parts.push(g);
  };
  const ring = (r: number, thick: number, y: number) => new THREE.TorusGeometry(r, thick, 8, 48).rotateX(-Math.PI / 2).translate(0, y, 0);
  add(new THREE.CylinderGeometry(R - .08, R - .24, KING.stool.tall, 48, 1, true).translate(0, -KING.stool.tall / 2 - .08, 0), 0x326560);
  add(new THREE.CylinderGeometry(OPEN, R, WELL, 48).translate(0, -WELL * 1.5, 0), 0x173636);
  add(new THREE.CylinderGeometry(OPEN, OPEN, WELL, 48, 1, true).translate(0, -WELL / 2 - .08, 0), 0x23433f);
  add(ring(R - .17, .18, -.14), 0x875334);
  add(ring(R - .08, .07, -.45), 0xd8a462);
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) * Math.PI / 4, r = R - .17;
    add(new THREE.CylinderGeometry(.19, .19, .48, 12).rotateX(Math.PI / 2).translate(r, -.12, 0).rotateY(a), 0xf3d193);
  }
  const geometry = mergeGeometries(parts); for (const part of parts) part.dispose(); return geometry;
}

/** Four nets share the frame and braid geometry. Their anchors follow the same interpolated poses as the warning rims. */
export class TideNets {
  private readonly frame = hoop();
  private readonly paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  readonly beds = Array.from({ length: 4 }, () => {
    const net = new CarlisleMarineNet(2 * R, 2 * R, .56, 'marine', layout), frame = new THREE.Mesh(this.frame, this.paint);
    frame.name = 'Fishing float'; frame.castShadow = frame.receiveShadow = true;
    net.setFloor(WELL - .05); net.group.add(frame); net.group.visible = false;
    return { net, id: -1, impact: 0 };
  });
  constructor(private readonly pads: readonly (THREE.Mesh | null)[]) {}

  private release(bed: typeof this.beds[number]): void {
    const pad = this.pads[bed.id];
    if (pad) trampolineSurfacePresentations.delete(pad);
    bed.id = -1; bed.net.group.visible = false;
  }

  step(dt: number, stools: readonly StoolState[], cut: boolean): void {
    for (const bed of this.beds) if (bed.id >= 0 && (cut || !stools[bed.id]?.bounce)) this.release(bed);
    for (const s of stools) if (s.bounce) {
      const bed = this.beds.find(b => b.id === s.id) ?? this.beds.find(b => b.id < 0)!;
      const pad = this.pads[s.id], hit = pad?.userData.trampolineVisualImpact;
      if (bed.id < 0) {
        bed.id = s.id; bed.impact = hit?.id ?? 0; bed.net.update(2); bed.net.group.visible = true;
        if (pad) trampolineSurfacePresentations.set(pad, bed.net);
      }
      if (hit && hit.id !== bed.impact) { bed.impact = hit.id; bed.net.impact(hit.x, hit.z, hit.speed); }
      bed.net.update(dt);
    }
  }

  dispose(): void {
    for (const bed of this.beds) { this.release(bed); bed.net.dispose(); }
    this.frame.dispose(); this.paint.dispose();
  }
}
