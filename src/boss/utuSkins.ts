import * as THREE from 'three';
import type { UtuKoala, KoalaBone } from './utuKoala';

/** Stand-in bodies: simple shapes on the same bones. */
export function dressKoala(k: UtuKoala): { dispose(): void } {
  const b = k.build, made: (THREE.BufferGeometry | THREE.Material)[] = [];
  const mat = (color: string, roughness = .8): THREE.MeshStandardMaterial => { const m = new THREE.MeshStandardMaterial({ color, roughness }); made.push(m); return m; };
  const fur = mat(b.name === 'Torch' ? '#9a938c' : b.name === 'Lash' ? '#7f8894' : '#75706e'), light = mat('#e6dfd4'), dark = mat('#1d1a1c', .4), leather = mat('#2a2326', .5), denim = mat('#3c5674');
  const hot = mat(b.name === 'Torch' ? '#e0662a' : b.name === 'Lash' ? '#d8283a' : '#7a4a28', .6);
  const ball = (bone: KoalaBone, m: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx): THREE.Mesh => {
    const g = new THREE.SphereGeometry(1, 24, 16); made.push(g);
    const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true; mesh.receiveShadow = true;
    k.bones[bone].add(mesh); return mesh;
  };
  const limb = (bone: KoalaBone, m: THREE.Material, length: number, r0: number, r1: number): void => {
    const g = new THREE.CapsuleGeometry(1, 1, 6, 14); made.push(g);
    const mesh = new THREE.Mesh(g, m), r = (r0 + r1) / 2; mesh.position.set(0, -length / 2, 0); mesh.scale.set(r, (length + r) / 3, r); mesh.castShadow = true; k.bones[bone].add(mesh);
  };
  const R = b.skull;
  ball('hipsVol', denim, 0, 0, 0, b.belly * .92, b.waist * .8, b.belly * .85);
  ball('spineVol', light, 0, 0, .1 * b.belly, b.belly, b.waist * 1.05, b.belly * .98);
  ball('chestVol', leather, 0, .1, 0, b.barrel * 1.08, b.chest * .95, b.barrel * .9);
  ball('headVol', fur, 0, 0, 0, R * 1.06, R * .92, R * .95);
  ball('headVol', light, 0, -.34 * R, .3 * R, R * .72, R * .5, R * .66);
  ball('headVol', dark, 0, -.02 * R, .92 * R, R * .24, R * .38, R * .22);
  for (const s of [-1, 1]) { ball('headVol', light, s * .42 * R, .2 * R, .78 * R, R * .16); ball('headVol', dark, s * .42 * R, .2 * R, .88 * R, R * .1);
    ball('headVol', dark, s * .42 * R, .4 * R, .82 * R, R * .24, R * .07, R * .12); }
  ball('jaw', light, 0, -.1 * R, .3 * R, R * .46, R * .2, R * .4);
  ball('earL', fur, .35 * R, .1 * R, 0, R * .5, R * .5, R * .2); ball('earR', fur, -.35 * R, .1 * R, 0, R * .5, R * .5, R * .2);
  if (b.name === 'Brute') { ball('hair', hot, 0, -.2 * R, 0, R * .5, R * .5, R * .34); ball('hair2', hot, 0, -.2 * R, 0, R * .32, R * .5, R * .24); }
  else if (b.name === 'Lash') { ball('hair', hot, 0, .1 * R, 0, R * .12, R * .5, R * .7); ball('hair2', hot, 0, .1 * R, 0, R * .08, R * .4, R * .5); }
  else ball('headVol', hot, 0, .38 * R, -.08 * R, R * 1.1, R * .66, R * 1.04);
  for (const s of ['L', 'R'] as const) {
    limb(`arm${s}`, fur, b.arm[0], b.barrel * .4, b.barrel * .34); limb(`fore${s}`, fur, b.arm[1], b.barrel * .34, b.barrel * .28);
    ball(`hand${s}`, dark, 0, -b.arm[2] * .5, 0, b.arm[2] * .62);
    limb(`leg${s}`, denim, b.leg[0], b.belly * .42, b.belly * .36); limb(`shin${s}`, denim, b.leg[1], b.belly * .34, b.belly * .28);
    ball(`foot${s}`, dark, 0, -.1, b.leg[2] * .35, b.leg[2] * .42, b.leg[2] * .34, b.leg[2] * .72);
  }
  return { dispose: () => { for (const m of made) m.dispose(); } };
}
