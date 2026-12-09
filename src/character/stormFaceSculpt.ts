import * as THREE from 'three';

/** The exported Storm mesh uses metres, +Z forward, with the centre seam at X ≈ .0029. */
export type StormFaceDesign = 'original' | 'middle' | 'extreme';
type EditedDesign = Exclude<StormFaceDesign, 'original'>;

function smooth(lo: number, hi: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// One continuous sculpt through the skin, lids and oral cavity. Sampling it on
// each posed surface preserves contacts that travel through space during speech.
export function sculptStormPoint(x: number, y: number, z: number, amount: number, out: THREE.Vector3): THREE.Vector3 {
  const u = x - .0029, side = Math.sign(u), a = Math.abs(u);
  const front = smooth(-.055, .04, z);
  const mouth = front * (1 - smooth(.085, .163, y)) * (1 - smooth(.051, .185, a));
  const jaw = smooth(-.12, .015, z) * (1 - smooth(.047, .115, y));
  const chin = jaw * (1 - smooth(.040, .115, a));
  const jawCorner = smooth(.025, .091, a);
  const eyeX = a - .0542, eyeY = y - .1632;
  const nose = smooth(.069, .095, z) * (1 - smooth(.131, .161, y));
  const socket = smooth(-.055, .032, z) * smooth(.069, .153, y) * (1 - smooth(.224, .314, y)) *
    (1 - smooth(.041, .109, Math.abs(eyeX))) * smooth(.009, .034, a) * (1 - nose);
  const noseTip = smooth(.070, .102, z) * (1 - smooth(.018, .038, a)) *
    (1 - smooth(.014, .041, Math.abs(y - .124)));

  // Widen the dental arcade and its commissures. Drop the mandibular angle
  // below the cheek, and project a broader, flatter chin in front of the throat.
  const dx = .058 * Math.tanh(u / .067) * mouth + .037 * Math.tanh(u / .044) * jaw +
    side * (.022 * Math.tanh(eyeX / .037) + .010) * socket;
  const lipHeight = .027 - .013 * smooth(.075, .112, y);
  const dy = (lipHeight * Math.tanh((y - .080) / .037) - .002) * mouth -
    (.008 + .014 * jawCorner) * jaw - .006 * chin + (.024 * Math.tanh(eyeY / .026) + .002) * socket;
  const dz = .006 * mouth + .030 * chin + .011 * jawCorner * jaw +
    (.006 + .11 * (z - .058)) * socket + .009 * noseTip;
  return out.set(x + amount * dx, y + amount * dy, z + amount * dz);
}

const point = new THREE.Vector3(), dx = new THREE.Vector3(), dy = new THREE.Vector3(), dz = new THREE.Vector3();
const jacobian = new THREE.Matrix3(), normal = new THREE.Vector3(), delta = new THREE.Vector3();
const basePoint = new THREE.Vector3(), baseNormal = new THREE.Vector3();

function surface(x: number, y: number, z: number, amount: number, n: THREE.Vector3): void {
  sculptStormPoint(x, y, z, amount, point);
  // Inverse-transpose transports the source's split normals (including its dental creases).
  const h = .00001;
  sculptStormPoint(x + h, y, z, amount, dx).sub(point);
  sculptStormPoint(x, y + h, z, amount, dy).sub(point);
  sculptStormPoint(x, y, z + h, amount, dz).sub(point);
  jacobian.set(dx.x, dy.x, dz.x, dx.y, dy.y, dz.y, dx.z, dy.z, dz.z).multiplyScalar(1 / h);
  n.applyMatrix3(jacobian.invert().transpose()).normalize();
}

function sculptGeometry(source: THREE.BufferGeometry, amount: number, glintSide: number): THREE.BufferGeometry {
  const result = source.clone();
  const pos = source.getAttribute('position'), normals = source.getAttribute('normal');
  const resultPos = result.getAttribute('position'), resultNormal = result.getAttribute('normal');
  const positions = source.morphAttributes.position ?? [], normalTargets = source.morphAttributes.normal ?? [];
  // Shift the original catchlight off the centre of the black pupil, in material space.
  const gx = glintSide ? glintSide * .0035 - .0038 : 0, gy = glintSide ? .0055 : 0, gz = glintSide ? -.0008 : 0;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + gx, y = pos.getY(i) + gy, z = pos.getZ(i) + gz;
    normal.fromBufferAttribute(normals, i);
    surface(x, y, z, amount, normal);
    basePoint.copy(point); baseNormal.copy(normal);
    resultPos.setXYZ(i, point.x, point.y, point.z);
    resultNormal.setXYZ(i, normal.x, normal.y, normal.z);
    for (let k = 0; k < positions.length; k++) {
      delta.fromBufferAttribute(positions[k], i);
      const nd = normalTargets[k];
      normal.set(nd?.getX(i) ?? 0, nd?.getY(i) ?? 0, nd?.getZ(i) ?? 0);
      if (delta.lengthSq() === 0 && normal.lengthSq() === 0) continue;
      normal.x += normals.getX(i); normal.y += normals.getY(i); normal.z += normals.getZ(i);
      surface(x + delta.x, y + delta.y, z + delta.z, amount, normal);
      point.sub(basePoint); normal.sub(baseNormal);
      result.morphAttributes.position[k].setXYZ(i, point.x, point.y, point.z);
      result.morphAttributes.normal?.[k]?.setXYZ(i, normal.x, normal.y, normal.z);
    }
  }
  result.computeBoundingBox();
  result.computeBoundingSphere();
  return result;
}

let eyeMap: THREE.DataTexture | undefined;
function pupilMaterial(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  if (!eyeMap) {
    const size = 128, pixels = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const r = Math.hypot(((x + .5) / size - .5) * 4, ((y + .5) / size - .5) * 4);
      const w = smooth(.97, 1.03, r);
      const at = (y * size + x) * 4;
      pixels[at] = 12 + 232 * w; pixels[at + 1] = 11 + 230 * w;
      pixels[at + 2] = 14 + 220 * w; pixels[at + 3] = 255;
    }
    eyeMap = new THREE.DataTexture(pixels, size, size);
    eyeMap.name = 'Storm cartoon pupil';
    eyeMap.colorSpace = THREE.SRGBColorSpace;
    eyeMap.magFilter = THREE.LinearFilter;
    eyeMap.minFilter = THREE.LinearMipmapLinearFilter;
    eyeMap.generateMipmaps = true;
    eyeMap.needsUpdate = true;
  }
  const material = base.clone();
  material.name = 'Storm ink pupil and ivory sclera';
  material.vertexColors = false;
  material.map = eyeMap;
  material.roughness = .59;
  return material;
}

export function sculptStormTemplate(original: THREE.Group, design: EditedDesign): THREE.Group {
  const root = original.clone(true), amount = design === 'middle' ? .53 : 1;
  let eyes: THREE.MeshStandardMaterial | undefined;
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const source = node.geometry;
    const side = node.name.endsWith('L') ? 1 : -1;
    node.geometry = sculptGeometry(source, amount, node.name.startsWith('Storm-eye_dots') ? side : 0);
    if (!node.name.startsWith('Storm-eye_anim')) return;
    // Paint onto the original moving eyeball. Its four gaze targets carry the
    // pupil under the lids, including during a blink and at oblique angles.
    const centerX = .0029 + side * (.0542 + .0035);
    const positions = source.getAttribute('position');
    const uv = new THREE.Float32BufferAttribute(new Float32Array(positions.count * 2), 2);
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getZ(i) < .025 ? 0 : .5 + (positions.getX(i) - centerX) / .046;
      uv.setXY(i, u, .5 + (positions.getY(i) - .1632) / .069);
    }
    node.geometry.setAttribute('uv', uv);
    node.geometry.deleteAttribute('color');
    eyes ??= pupilMaterial(node.material as THREE.MeshStandardMaterial);
    node.material = eyes;
  });
  return root;
}
