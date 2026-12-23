import * as THREE from 'three';
import type { Ladder } from './ladder';
import type { CustomComponent } from './level';

// Extend each visible fragment's ray to the upright plane through the rider.
// This leaves a soft window only over his silhouette. Rungs behind his hands,
// ground beneath his feet and the rest of a broad landing stay solid.
const windowShader = `
  if (distance(cameraPosition, ladderEye) < .01) {
    vec3 rider = ladderFeet - cameraPosition;
    vec3 surface = -vViewPosition * mat3(viewMatrix);
    float t = dot(surface.xz, rider.xz) / max(.0001, dot(rider.xz, rider.xz));
    vec3 miss = surface / max(.0001, t) - rider;
    miss.y = max(0., abs(miss.y - 1.10) - .86);
    float foreground = smoothstep(.04, .55, (1. - t) * length(rider.xz));
    float above = smoothstep(0., .5, surface.y - rider.y);
    diffuseColor.a *= 1. - .9 * foreground * above * (1. - smoothstep(.84, 1.9, length(miss)));
  }
  #include <opaque_fragment>
`;

interface Part {
  mesh: THREE.Mesh;
  bounds: THREE.Box3;
  original: THREE.Mesh['material'];
  window: THREE.Mesh['material'];
}

/** Render-only foreground relief for a forward course passing under a
 * ladder or its landing. Never slide the camera through the next climb. */
export class LadderSightline {
  enabled = false;
  private readonly parts: Part[] = [];
  private readonly active: Part[] = [];
  private readonly copies = new Map<THREE.Material, THREE.Material>();
  private readonly eye = new THREE.Vector3();
  private readonly feet = new THREE.Vector3();
  private readonly corridor = new THREE.Box3();

  constructor(ladders: readonly Ladder[], roots: readonly THREE.Object3D[], components: readonly CustomComponent[],
      fruitBatch?: THREE.Group) {
    const frames: THREE.Box3[] = [];
    const lips = ladders.map(({ root, anchor, right, halfWidth, rope, len }) => {
      const span = (width: number) => new THREE.Box3().setFromPoints([
        anchor.clone().addScaledVector(right, -width), anchor.clone().addScaledVector(right, width),
      ]);
      // Include the full sideways excursion of moving cords in the broad phase.
      const bounds = span(halfWidth + .55 + (rope ? .4 * len : 0)).expandByScalar(.31);
      bounds.min.y = anchor.y - len - .2;
      bounds.max.y = anchor.y + .5;
      frames.push(bounds.clone().expandByScalar(1.1));
      root.traverse(o => { if (o instanceof THREE.Mesh) this.bind(o, bounds); });
      return span(halfWidth).expandByVector(new THREE.Vector3(1.1, .25, 1.1));
    });
    // Fruit marking a route across a net can eclipse the rider on the
    // walk behind it. Cover the actual draw, including instanced fruit.
    const fruit = (object: THREE.Object3D) => {
      if (!(object instanceof THREE.Mesh) || !object.visible) return;
      const bounds = new THREE.Box3().setFromObject(object).expandByScalar(.4);
      if (frames.some(frame => frame.intersectsBox(bounds))) this.bind(object, bounds);
    };
    fruitBatch?.traverse(fruit);
    for (const mesh of roots) {
      if (components[mesh.userData.editorIdx]?.t === 'wumpa') {
        mesh.traverse(fruit);
        continue;
      }
      if (!(mesh instanceof THREE.Mesh) || !mesh.visible) continue;
      const type = components[mesh.userData.editorIdx]?.t;
      if (type !== 'platform' && type !== 'wall') continue;
      const bounds = new THREE.Box3().setFromObject(mesh);
      if (lips.some(lip => lip.intersectsBox(bounds) && bounds.max.y <= lip.max.y)) this.bind(mesh, bounds);
    }
  }

  private bind(mesh: THREE.Mesh, bounds: THREE.Box3): void {
    const original = mesh.material;
    const copy = (material: THREE.Material) => {
      const existing = this.copies.get(material);
      if (existing) return existing;
      if (!(material instanceof THREE.MeshLambertMaterial || material instanceof THREE.MeshPhongMaterial ||
          material instanceof THREE.MeshPhysicalMaterial)) return material;
      const variant = material.clone();
      variant.transparent = true;
      variant.forceSinglePass = true;
      variant.customProgramCacheKey = () => material.customProgramCacheKey() + '|ladder-window';
      variant.onBeforeCompile = (shader, renderer) => {
        material.onBeforeCompile.call(variant, shader, renderer);
        shader.uniforms.ladderEye = { value: this.eye };
        shader.uniforms.ladderFeet = { value: this.feet };
        shader.fragmentShader = 'uniform vec3 ladderEye, ladderFeet;\n' +
          shader.fragmentShader.replace('#include <opaque_fragment>', windowShader);
      };
      this.copies.set(material, variant);
      return variant;
    };
    this.parts.push({ mesh, bounds, original, window: Array.isArray(original) ? original.map(copy) : copy(original) });
  }

  /** Whether this mesh may be redrawn see-through, and so needs a draw of its own. */
  covers(mesh: THREE.Mesh): boolean {
    return this.parts.some(part => part.mesh === mesh);
  }

  apply(eye: THREE.Vector3, feet: THREE.Vector3): void {
    if (!this.enabled) return;
    this.eye.copy(eye);
    this.feet.copy(feet);
    this.corridor.set(eye, eye).expandByPoint(feet).expandByScalar(2);
    this.corridor.max.y = Math.max(eye.y, feet.y + 4);
    const dx = eye.x - feet.x, dz = eye.z - feet.z;
    for (const part of this.parts) {
      const { min, max } = part.bounds;
      if (max.y <= feet.y || !this.corridor.intersectsBox(part.bounds) || part.mesh.material !== part.original) continue;
      // A frame entirely beyond the rider (normal approach and climb) keeps its opaque draw.
      if (((dx > 0 ? max.x : min.x) - feet.x) * dx + ((dz > 0 ? max.z : min.z) - feet.z) * dz <= 0) continue;
      part.mesh.material = part.window;
      this.active.push(part);
    }
  }

  restore(): void {
    for (const part of this.active) part.mesh.material = part.original;
    this.active.length = 0;
  }

  dispose(): void {
    this.restore();
    for (const material of this.copies.values()) material.dispose();
    this.copies.clear();
  }
}
