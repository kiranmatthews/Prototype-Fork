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
  readonly lookPosition = new THREE.Vector3();
  private chinSkin?: THREE.Mesh;
  private readonly chinVertices: number[] = [];
  private readonly collarSpace = new THREE.Matrix4();
  private readonly chinPoint = new THREE.Vector3();
  readonly channels = new Map<string, Array<{values: number[]; index: number}>>();

  constructor(readonly root: THREE.Group) {
    root.name = 'storm-head-surface';
    root.userData.characterPart = 'head-surface';
    root.userData.explodeWithParent = true;
    root.updateMatrixWorld(true);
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
      if (node.name === 'Storm-head') {
        this.chinSkin = node;
        const positions = node.geometry.attributes.position;
        const chinTop = box.min.y + (box.max.y - box.min.y) * .025;
        const halfWidth = (box.max.x - box.min.x) * .14;
        for (let i = 0; i < positions.count; i++) {
          if (positions.getY(i) <= chinTop && Math.abs(positions.getX(i)) < halfWidth) this.chinVertices.push(i);
        }
      }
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

  /** Lowest animated point on the underside of the chin in neck-joint space. */
  chinHeightIn(neck: THREE.Object3D): number {
    const skin = this.chinSkin;
    if (!skin) return Infinity;
    this.collarSpace.copy(neck.matrixWorld).invert().multiply(skin.matrixWorld);
    let lowest = Infinity;
    for (const vertex of this.chinVertices) {
      skin.getVertexPosition(vertex, this.chinPoint).applyMatrix4(this.collarSpace);
      lowest = Math.min(lowest, this.chinPoint.y);
    }
    return lowest;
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
