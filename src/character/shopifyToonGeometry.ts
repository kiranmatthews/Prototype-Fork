import * as THREE from 'three';

// Imported surfaces split the same position into several vertices at UV
// seams. Share those corners for lighting and connectivity only. The limbs
// in a rigid batch each occupy their own local space, often at identical XYZ.
function sharedCorners(geometry: THREE.BufferGeometry): Uint32Array {
  const p = geometry.getAttribute('position'), first = new Map<string, number>();
  const part = geometry.getAttribute('rigidPart'), corners = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const key = `${part?.getX(i) ?? 0}:${p.getX(i)},${p.getY(i)},${p.getZ(i)}`;
    if (!first.has(key)) first.set(key, i);
    corners[i] = first.get(key)!;
  }
  return corners;
}

/** Smooth the base shape and each deformation, leaving the source mesh and
 * all its UVs, triangle indices and skin weights alone. */
export function smoothToonGeometry(source: THREE.BufferGeometry, corners = sharedCorners(source)): THREE.BufferGeometry {
  const copy = source.clone(), index = copy.getIndex()!, position = copy.getAttribute('position');
  const faces = new THREE.BufferGeometry(), indices = index.array.map(i => corners[i]);
  const part = copy.getAttribute('rigidPart'), mirrored = copy.userData.rigidMirrored;
  // The palette reversed mirrored triangles for culling. Its normal matrix
  // already reflects the light, so compute normals in the original winding.
  if (part && mirrored) {
    for (let i = 0; i < indices.length; i += 3) {
      if (mirrored[part.getX(indices[i])]) {
        const b = indices[i + 1]; indices[i + 1] = indices[i + 2]; indices[i + 2] = b;
      }
    }
  }
  faces.setIndex(new THREE.BufferAttribute(indices, 1));
  const normals = (points: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
    faces.setAttribute('position', points);
    faces.deleteAttribute('normal');
    faces.computeVertexNormals();
    const normal = faces.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < corners.length; i++) {
      const j = corners[i];
      if (i !== j) normal.copyAt(i, normal, j);
    }
    return normal;
  };
  const base = normals(position);
  copy.setAttribute('normal', base);
  // The garments and the limb palette both store changes from the rest pose.
  const normalDelta = (delta: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
    const target = position.clone();
    for (let i = 0; i < target.array.length; i++) target.array[i] += delta.array[i];
    const result = normals(target);
    for (let i = 0; i < result.array.length; i++) result.array[i] -= base.array[i];
    return result;
  };
  if (copy.morphAttributes.position && copy.morphTargetsRelative)
    copy.morphAttributes.normal = copy.morphAttributes.position.map(normalDelta);
  if (part) copy.setAttribute('shopifyNormalDelta', normalDelta(copy.getAttribute('rigidMorphDelta')));
  return copy;
}

/** Texture sampling at the edge of the shirt can spill onto a few ribs.
 * Pin just the skeleton on this copy. Keep every painted fabric weight. */
export function pinTorsoBones(geometry: THREE.BufferGeometry): void {
  const part = geometry.getAttribute('shopifyBonePart'), weight = geometry.getAttribute('clothWeight');
  if (!part || !weight) return;
  for (let i = 0; i < part.count; i++) if (part.getX(i)) weight.setX(i, 0);
}

/** The skeleton and tank top share one skinned mesh. The shirt is the
 * connected piece containing the hem. Each other piece gets its own ink
 * number, just like the separate parts of the arms. */
export function toonTorso(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const parent = sharedCorners(source), copy = smoothToonGeometry(source, parent), index = copy.getIndex()!;
  const position = copy.getAttribute('position');
  const root = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (let i = 0; i < index.count; i += 3) {
    const a = root(index.getX(i));
    parent[root(index.getX(i + 1))] = a;
    parent[root(index.getX(i + 2))] = a;
  }
  let hem = 0;
  for (let i = 1; i < position.count; i++) if (position.getY(i) < position.getY(hem)) hem = i;
  const parts = new Map([[root(hem), 0]]), part = new Uint8Array(position.count);
  for (let i = 0; i < part.length; i++) {
    const piece = root(i);
    if (!parts.has(piece)) parts.set(piece, parts.size);
    part[i] = parts.get(piece)!;
  }
  copy.setAttribute('shopifyBonePart', new THREE.BufferAttribute(part, 1));
  pinTorsoBones(copy);
  return copy;
}
