import * as THREE from 'three';

// Both Meshy surfaces split the same position into several vertices at UV
// seams. Share those corners for lighting and connectivity only. The actual
// triangles, texture coordinates, morphs and skin weights stay as imported.
function sharedCorners(geometry: THREE.BufferGeometry): Uint32Array {
  const p = geometry.getAttribute('position'), first = new Map<string, number>();
  const corners = new Uint32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`;
    if (!first.has(key)) first.set(key, i);
    corners[i] = first.get(key)!;
  }
  return corners;
}

/** Average the skull's face normals by area, including across UV seams. */
export function toonSkull(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const copy = source.clone(), corners = sharedCorners(copy), index = copy.getIndex()!;
  copy.setIndex(new THREE.BufferAttribute(index.array.map(i => corners[i]), 1));
  copy.computeVertexNormals();
  copy.setIndex(index);
  const normal = copy.getAttribute('normal');
  for (let i = 0; i < corners.length; i++) {
    const j = corners[i];
    if (i !== j) normal.setXYZ(i, normal.getX(j), normal.getY(j), normal.getZ(j));
  }
  return copy;
}

/** The skeleton and tank top share one skinned mesh. The shirt is the
 * connected piece containing the hem. Each other piece gets its own ink
 * number, just like the separate parts of the arms. */
export function toonTorso(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const copy = source.clone(), parent = sharedCorners(copy), index = copy.getIndex()!;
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
  return copy;
}
