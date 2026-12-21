import * as THREE from 'three';
import type { Crate } from './level';
import { skateboardSettings } from './skateboard/settings';

/** Find space on the actual support. A pair of aligned steel lids is
 * one continuous lip, so straddling the seam needn't pull the skater
 * towards whichever crate happened to be authored first. */
export function metalLidContact(crate: Crate, crates: readonly Crate[], nx: number, nz: number,
  lipX: number, lipZ: number, fx: number, fz: number, stance: number, handUp: number) {
  const box = crate.box, top = box.max.y;
  const across = (v: THREE.Vector3) => nx * v.z - nz * v.x;
  const a = across(box.min), b = across(box.max);
  let lo = Math.min(a, b), hi = Math.max(a, b);
  for (const next of crates) {
    if (next === crate || !next.alive || next.pending || next.fallVel || !(next.metal || next.bangUsed)) continue;
    const lid = next.box;
    if (Math.abs(lid.max.y - top) > .02 || Math.abs(nx * (lid.max.x - box.max.x) + nz * (lid.max.z - box.max.z)) > .02) continue;
    const x = across(lid.min), y = across(lid.max);
    if (Math.min(x, y) <= hi + .02 && Math.max(x, y) >= lo - .02) {
      lo = Math.min(lo, x, y); hi = Math.max(hi, x, y);
    }
  }
  // Positive is to the left along the edge. Room for the palm on
  // that side, and for the sole and a wheel on the other.
  const at = nx * lipZ - nz * lipX;
  const shift = THREE.MathUtils.clamp(at, lo + .32, hi - .48) - at;
  const onTop = (ahead: number, left: number, above: number) => new THREE.Vector3(
    lipX - nx * ahead - nz * (left + shift), top + above, lipZ - nz * ahead + nx * (left + shift));
  return { crate, shift, hold: onTop(.16 + .36 * Math.max(0, fx * nz - fz * nx), .34, handUp - .008),
    plant: onTop(.22, stance > 0 ? -.12 : -.01, .004) };
}

interface Lip {
  nx: number; nz: number;
  fx: number; fz: number;
  lipX: number; lipZ: number; top: number;
  fromX: number; fromY: number; fromZ: number;
  ground: number;
  deckSign: number;
}

const axis = new THREE.Vector3(), corner = new THREE.Vector3(), nose = new THREE.Vector3();
const source = new THREE.Vector3(), roll = new THREE.Quaternion();

/** Follow the leading truck out from under the boots and lift the nose
 * over the near rim. The roll onto the board's edge comes after the pop,
 * leaving room for the trailing heel before the wrist takes the weight. */
export function scoopMetalDeck(
  b: Lip, u: number, from: THREE.Vector3, start: THREE.Quaternion,
  grip: THREE.Vector3, rail: THREE.Vector3, rotation: THREE.Quaternion, centre: THREE.Vector3,
): void {
  const S = THREE.MathUtils.smoothstep;
  const spec = skateboardSettings.value, size = spec.overallScale;
  const half = Math.max(spec.deckNoseLength, spec.deckTailLength) * size;
  const wheelEnd = (Math.max(Math.abs(spec.frontTruckLocalZ), Math.abs(spec.rearTruckLocalZ)) + spec.wheelRadius) * size;
  const rx = -b.fz, rz = b.fx;
  source.copy(from);
  source.x += b.fromX; source.y += b.fromY; source.z += b.fromZ;
  centre.copy(grip).sub(corner.copy(rail).applyQuaternion(rotation)).sub(source);
  const run = Math.max(0, (b.fromX - b.lipX) * b.nx + (b.fromZ - b.lipZ) * b.nz - half);
  const pop = Math.sin(u * Math.PI) ** 2;
  const ahead = (b.fx * centre.x + b.fz * centre.z) * S(u, .17, 1)
    + run * (1 - (1 - Math.min(1, u / .31)) ** 2) * (1 - S(u, .33, 1));
  const side = (rx * centre.x + rz * centre.z) * S(u, 0, .59) + .115 * pop;
  centre.set(b.fx * ahead + rx * side, centre.y * S(u, .17, 1), b.fz * ahead + rz * side).add(source);
  rotation.slerp(start, 1 - S(u, .09, 1));
  nose.set(0, 0, b.deckSign).applyQuaternion(rotation);
  const tip = (.28 + .24 * Math.max(0, b.top - b.fromY)) * pop * S(u, .13, .53);
  rotation.premultiply(roll.setFromAxisAngle(axis.set(-nose.z, 0, nose.x).normalize(), tip));

  // A separating plane rotates about the corner of the lid. Start
  // parallel to the wall. As the nose goes over, follow the length of
  // the deck, allowing the tail to stay below the rim outside the box.
  // This keeps a single continuous route around the corner instead of
  // switching between a backwards correction and a vertical one.
  nose.set(0, 0, b.deckSign).applyQuaternion(rotation);
  const angle = S(u, .23, .72) * Math.atan2(Math.max(0, -b.nx * nose.x - b.nz * nose.z), Math.max(0, nose.y));
  const out = Math.cos(angle), up = Math.sin(angle);
  // A late take-off rotates about the rider between ticks. Leave a
  // little extra clearance for that swept nose at the wall.
  const room = .014 + .022 * (1 - S(u, .22, .53));
  let back = 0, floor = 0;
  for (let i = 0; i < 8; i++) {
    const wheel = i >= 4;
    corner.set((i & 1 ? 1 : -1) * (wheel ? spec.wheelTrackHalfWidth : spec.deckHalfWidth) * size,
      wheel ? 0 : rail.y - spec.deckThickness * size,
      (i & 2 ? 1 : -1) * (wheel ? wheelEnd : half)).applyQuaternion(rotation).add(centre);
    const gap = (corner.x - b.lipX) * b.nx + (corner.z - b.lipZ) * b.nz;
    back = Math.max(back, room - out * gap - up * (corner.y - b.top));
    floor = Math.max(floor, b.ground - corner.y);
  }
  centre.x += b.nx * out * back;
  centre.z += b.nz * out * back;
  centre.y += Math.max(floor, up * back);
}
