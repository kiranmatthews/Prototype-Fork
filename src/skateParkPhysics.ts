import * as THREE from 'three';

/** Rotate a flat board frame onto its support plane, without foreshortening
 * the approach angle as the wall steepens. In particular, a 90-degree wall
 * still has a well-defined uphill tangent. */
export function skateSurfaceDirection(out: THREE.Vector3, heading: Readonly<THREE.Vector3>, normal: Readonly<THREE.Vector3>): THREE.Vector3 {
  const slope = Math.hypot(normal.x, normal.z);
  if (slope < 1e-7) return out.set(heading.x, 0, heading.z).normalize();
  const nx = normal.x / slope, nz = normal.z / slope;
  const down = heading.x * nx + heading.z * nz;
  return out.set(heading.x + nx * (normal.y - 1) * down,
    -slope * down, heading.z + nz * (normal.y - 1) * down).normalize();
}

/** The inverse frame transform, used after a new surface contact or landing. */
export function skateSurfaceHeading(out: THREE.Vector3, velocity: Readonly<THREE.Vector3>, normal: Readonly<THREE.Vector3>): THREE.Vector3 {
  const slope = Math.hypot(normal.x, normal.z);
  if (slope < 1e-7) return out.set(velocity.x, 0, velocity.z).normalize();
  const nx = normal.x / slope, nz = normal.z / slope;
  const along = velocity.x * nx + velocity.z * nz;
  const shift = (normal.y - 1) * along - slope * velocity.y;
  return out.set(velocity.x + nx * shift, 0, velocity.z + nz * shift).normalize();
}

/** Redirect a moving vector onto a new plane while preserving its speed.
 * Landing uses ordinary projection instead, so impact energy is not minted. */
export function redirectSkateVelocity(velocity: THREE.Vector3, normal: Readonly<THREE.Vector3>, fallback: Readonly<THREE.Vector3>): THREE.Vector3 {
  const speed = velocity.length();
  velocity.addScaledVector(normal, -velocity.dot(normal));
  if (velocity.lengthSq() < 1e-10) velocity.copy(fallback).addScaledVector(normal, -fallback.dot(normal));
  return velocity.lengthSq() < 1e-10 ? velocity.set(0, 0, 0) : velocity.normalize().multiplyScalar(speed);
}

export function frameBlend(perSixtieth: number, dt: number): number {
  return 1 - Math.pow(1 - perSixtieth, Math.max(0, dt) * 60);
}
