import * as THREE from 'three';
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';

/** The dry version of Atlantis. Both the collision extractor and the renderer use the
 * same source pieces. The visible triangles are also baked into two merged draws. */
export function prepareAtlantis({scene, parser}: GLTF): void {
  const portal = new THREE.Box3();
  const coral = (name: string) => /^coral [12]$/.test(name);
  const remove: THREE.Object3D[] = [];
  for (const node of scene.children) {
    if (/^(portal_door|portal|EXIT)$/.test(node.name)) {
      portal.expandByObject(node);
      remove.push(node);
    } else if (node.userData.bfcm_sway || node.name.startsWith('seaweed')) {
      // The entire sway batch here is seaweed. Its tiny source meshes also cast shadows.
      remove.push(node);
    } else {
      // Coral shares nodes with the rideable rock quarters and ship.
      node.traverse(part => {
        if (part instanceof THREE.Mesh && coral(part.material.name)) remove.push(part);
      });
    }
  }
  for (const node of remove) node.removeFromParent();

  const merged = scene.children.find(node => node.userData.bfcm_uber)!;
  const slots: number[] = merged.userData.bfcm_uber.concrete;
  const dropSlot = slots.map(index => coral(parser.json.materials[index].name));
  // The exit frame shares the pillars' concrete. Only omit faces entirely within the
  // door and sign, allowing a centimetre for the packed model's position precision.
  portal.expandByScalar(.01);
  const point = new THREE.Vector3();
  merged.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const geometry: THREE.BufferGeometry = mesh.geometry;
    const position = geometry.getAttribute('position'), look = geometry.getAttribute('_uber_emissive');
    const index = geometry.index!.array;
    const inPortal = (i: number) => portal.containsPoint(point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    let kept = 0;
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2];
      if (dropSlot[look.getW(a)] || (inPortal(a) && inPortal(b) && inPortal(c))) continue;
      index[kept++] = a; index[kept++] = b; index[kept++] = c;
    }
    geometry.setIndex(new THREE.BufferAttribute(index.subarray(0, kept), 1));
  });
}
