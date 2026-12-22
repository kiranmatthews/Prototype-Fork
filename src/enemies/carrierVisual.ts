import * as THREE from 'three';
import type { EnemyAnimationFrame, EnemyVisual, EnemyVisualDiagnostics } from './types';

/** Placeholder look of the cargo bot. */
export function createCarrierVisual(url = 'code:carrier'): EnemyVisual {
  const group = new THREE.Group(); group.name = 'Enemy_carrier';
  const body = new THREE.Group(); body.name = 'Enemy_carrier_Aim'; group.add(body);
  const paint = new THREE.MeshStandardMaterial({ color: 0xf2a13b, roughness: .8 }), dark = new THREE.MeshStandardMaterial({ color: 0x33465c, roughness: .8 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const part = (material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number): THREE.Mesh => {
    const m = new THREE.Mesh(box, material); m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = m.receiveShadow = true; body.add(m); return m;
  };
  part(dark, 0, .2, 0, .8, .4, .7); part(paint, 0, .75, 0, .8, .7, .55); part(paint, 0, 1.3, 0, .55, .35, .45); part(dark, 0, 1.32, .23, .4, .16, .04);
  const arms = [-1, 1].map(side => part(paint, side * .62, .8, .5, .14, .16, 1.1));
  const diagnostics: EnemyVisualDiagnostics = { kind: 'carrier', status: 'ready', url, clips: ['Roll'], activeClip: 'Roll', mappedNodes: { torso: body.name },
    skinnedMeshes: 0, meshes: 6, animationTime: 0, gaitPhase: 0, state: 'patrol' };
  group.userData.enemyVisual = diagnostics;
  let disposed = false;
  return {
    group, body, ready: Promise.resolve(), diagnostics,
    getMuzzlePosition: () => false,
    update(dt: number, frame: EnemyAnimationFrame): void {
      if (disposed) return;
      diagnostics.animationTime += dt; diagnostics.state = frame.state;
      for (const arm of arms) arm.rotation.x = frame.holding ? 0 : .9;
      body.rotation.x = frame.state === 'reel' ? -.25 * (1 - Math.min(1, frame.stateTime / .467)) : 0;
      body.rotation.z = frame.alive ? 0 : .4;
    },
    reset(): void { body.rotation.set(0, 0, 0); diagnostics.animationTime = 0; diagnostics.state = 'patrol'; },
    dispose(): void {
      if (disposed) return;
      disposed = true; group.removeFromParent(); group.clear(); box.dispose(); paint.dispose(); dark.dispose(); diagnostics.status = 'disposed';
    },
  };
}
