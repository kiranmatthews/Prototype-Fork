import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let template: Promise<THREE.Group> | undefined;

async function loadTemplate(): Promise<THREE.Group> {
  const response = await fetch(import.meta.env.BASE_URL + 'characters/storm-head/head.glb.gz');
  if (!response.ok) throw new Error(`Storm head download failed (${response.status})`);
  const bytes = await response.arrayBuffer();
  const header = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
  const glb = header[0] === 0x1f && header[1] === 0x8b
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : bytes;
  const {scene} = await new GLTFLoader().parseAsync(glb, '');
  return scene;
}

export class StormHead {
  readonly bounds = new THREE.Box3();
  readonly triangles: number;
  readonly channels = new Map<string, Array<{values: number[]; index: number}>>();

  constructor(readonly root: THREE.Group) {
    root.name = 'storm-head-surface';
    root.userData.characterPart = 'head-surface';
    root.userData.explodeWithParent = true;
    root.updateMatrixWorld(true);
    let triangles = 0;
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3;
      node.castShadow = true;
      node.receiveShadow = true;
      // Use the neutral fit for wearables. glTF morph envelopes include poses
      // that can never be active together, including opposing gaze directions.
      const box = new THREE.Box3().setFromBufferAttribute(node.geometry.attributes.position);
      this.bounds.union(box.applyMatrix4(node.matrixWorld));
      for (const [name, index] of Object.entries(node.morphTargetDictionary ?? {})) {
        const bindings = this.channels.get(name) ?? [];
        bindings.push({values: node.morphTargetInfluences!, index});
        this.channels.set(name, bindings);
      }
    });
    this.triangles = triangles;
  }

  apply(weights: Readonly<Record<string, number>>): void {
    for (const [name, bindings] of this.channels) {
      const value = THREE.MathUtils.clamp(weights[name] || 0, 0, 1);
      for (const {values, index} of bindings) values[index] = value;
    }
  }
}

export async function createStormHead(): Promise<StormHead> {
  template ??= loadTemplate().catch(error => { template = undefined; throw error; });
  // Mesh.clone shares immutable geometry and materials. Its morph influences
  // are independent, so a speaking player cannot animate another instance.
  return new StormHead((await template).clone(true));
}
