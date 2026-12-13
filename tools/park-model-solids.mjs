import {readFile, readdir} from 'node:fs/promises';
import {MeshBasicMaterial} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export async function readParkGeometry(map) {
  const assets = new URL('../public/skate/assets/', import.meta.url);
  const file = (await readdir(assets)).find(name => name.startsWith(map + '-') && name.endsWith('.glb'));
  if (!file) return null;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(parser => ({
    name: 'geometry-only',
    async loadMaterial(i) { return new MeshBasicMaterial({name: parser.json.materials[i].name}); },
  }));
  const bytes = await readFile(new URL(file, assets));
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
}

// Retain the old guide facets in newly packed parks for geometryPolicy 1
// recordings. Live play only uses the archive's authored skating proxies.
export async function parkModelSolids(map) {
  const model = await readParkGeometry(map);
  if (!model) return [];
  const {scene} = model;
  scene.updateMatrixWorld(true);
  const solids = [];
  scene.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.material.name !== 'bush') return;
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const indices = Array.from(g.index.array);
    if (mesh.matrixWorld.determinant() < 0) {
      for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
    }
    solids.push({name: mesh.name, vertices: Array.from(g.attributes.position.array, v => +v.toFixed(5)), indices});
  });
  return solids;
}
