import * as THREE from 'three';
import { LEAPER, leaperPitch } from './leaper';
import type { EnemyAnimationFrame, EnemyVisual, EnemyVisualDiagnostics } from './types';

/** Placeholder look of the marlin and of the spout that warns of it. */
export function createLeaperVisual(url = 'code:leaper'): EnemyVisual {
  const group = new THREE.Group(); group.name = 'Enemy_leaper';
  const body = new THREE.Group(); body.name = 'Enemy_leaper_Aim'; group.add(body);
  const blue = new THREE.MeshStandardMaterial({ color: 0x4f9fd2, roughness: .6 }), white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const ball = new THREE.SphereGeometry(.5, 14, 10), cone = new THREE.ConeGeometry(.5, 1, 10);
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number): THREE.Mesh => {
    const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = true; body.add(m); return m;
  };
  part(ball, blue, 0, 0, -.1, .5, .7, 1.7);
  part(cone, blue, 0, 0, 1.05, .14, .7, .14).rotation.x = Math.PI / 2;
  part(cone, blue, 0, .45, 0, .08, .6, .7); part(cone, blue, 0, 0, -1, .08, 1, .4);
  const spout = new THREE.Mesh(cone, white); spout.name = 'Spout'; spout.visible = false; group.add(spout);
  const diagnostics: EnemyVisualDiagnostics = { kind: 'leaper', status: 'ready', url, clips: ['Leap'], activeClip: 'Leap', mappedNodes: { torso: body.name },
    skinnedMeshes: 0, meshes: 5, animationTime: 0, gaitPhase: 0, state: 'under' };
  group.userData.enemyVisual = diagnostics;
  let disposed = false;
  const show = (frame: EnemyAnimationFrame): void => {
    const under = frame.state === 'under' || frame.state === 'spout';
    body.visible = !under;
    body.rotation.x = -leaperPitch(frame.verticalVelocity);
    spout.visible = frame.alive && frame.state === 'spout';
    if (spout.visible) {
      const high = (frame.leapHeight ?? LEAPER.depth) * Math.sin(Math.min(1, frame.stateTime / LEAPER.warn) * Math.PI / 2), over = frame.overWater ?? 0;
      spout.scale.set(1.2, Math.max(.01, high), 1.2); spout.position.set(0, -over + high / 2, 0);
    }
  };
  return {
    group, body, ready: Promise.resolve(), diagnostics,
    getMuzzlePosition: () => false,
    update(dt: number, frame: EnemyAnimationFrame): void {
      if (disposed) return;
      diagnostics.animationTime += dt; diagnostics.state = frame.state; show(frame);
    },
    reset(): void { body.visible = false; spout.visible = false; diagnostics.animationTime = 0; diagnostics.state = 'under'; },
    dispose(): void {
      if (disposed) return;
      disposed = true; group.removeFromParent(); group.clear(); ball.dispose(); cone.dispose(); blue.dispose(); white.dispose(); diagnostics.status = 'disposed';
    },
  };
}
