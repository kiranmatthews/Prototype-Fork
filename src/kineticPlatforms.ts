import * as THREE from 'three';
export function kineticPose(base: THREE.Vector3, axis: THREE.Vector3, amp: number,
  speed: number, phase: number, time: number, orbit: readonly [number, number] | undefined,
  out: THREE.Vector3, pathYaw = 0): void {
  const angle = time * speed + phase;
  const distance = Math.sin(angle) * amp;
  let x = axis.x * distance, y = axis.y * distance, z = axis.z * distance;
  if (orbit) {
    const a = Math.cos(angle) * orbit[0], b = Math.sin(angle) * orbit[1];
    if (Math.abs(axis.y) > .5) { x += a; z += b; }
    else if (Math.abs(axis.x) > .5) { y += a; z += b; }
    else { x += a; y += b; }
  }
  // Rotate the trajectory around its centre, independently of deck yaw/spin.
  if (pathYaw) {
    const cos = Math.cos(pathYaw), sin = Math.sin(pathYaw);
    const rotatedX = cos * x + sin * z;
    z = cos * z - sin * x;
    x = rotatedX;
  }
  out.set(base.x + x, base.y + y, base.z + z);
}
