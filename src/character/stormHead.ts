import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let template: Promise<THREE.Group> | undefined;

async function loadTemplate(): Promise<THREE.Group> {
  const response = await fetch(import.meta.env.BASE_URL + 'characters/storm-head/head.glb.gz?mount=ears-v1');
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
  readonly lookPosition = new THREE.Vector3();
  readonly earMidpoint = new THREE.Vector3();
  readonly channels = new Map<string, Array<{values: number[]; index: number}>>();

  constructor(readonly root: THREE.Group) {
    root.name = 'storm-head-surface';
    root.userData.characterPart = 'head-surface';
    root.userData.explodeWithParent = true;
    root.updateMatrixWorld(true);
    const leftEar = root.getObjectByName('Storm-ear-L');
    const rightEar = root.getObjectByName('Storm-ear-R');
    if (!leftEar || !rightEar) throw new Error('Storm head is missing its ear-base sockets.');
    leftEar.getWorldPosition(this.earMidpoint);
    this.earMidpoint.lerp(rightEar.getWorldPosition(new THREE.Vector3()), .5);
    root.worldToLocal(this.earMidpoint);
    let triangles = 0;
    const eyes = new THREE.Box3();
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3;
      node.castShadow = true;
      node.receiveShadow = true;
      // Use the neutral fit for wearables. glTF morph envelopes include poses
      // that can never be active together, including opposing gaze directions.
      const box = new THREE.Box3().setFromBufferAttribute(node.geometry.attributes.position);
      box.applyMatrix4(node.matrixWorld);
      this.bounds.union(box);
      if (node.name.startsWith('Storm-eye_dots')) eyes.union(box);
      for (const [name, index] of Object.entries(node.morphTargetDictionary ?? {})) {
        const bindings = this.channels.get(name) ?? [];
        bindings.push({values: node.morphTargetInfluences!, index});
        this.channels.set(name, bindings);
      }
    });
    this.triangles = triangles;
    eyes.getCenter(this.lookPosition);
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
