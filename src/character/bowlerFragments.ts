import * as THREE from 'three';
import { fragmentScale, type SetPieceBody } from '../setPieces';
import type { BowlerSkull } from './bowlerSkull';

/** At the door the skull itself breaks. The set piece owns the impact, the
 * delay of each fragment, collisions, spin, bounce, and retirement. Bind
 * each triangle rigidly to its nearest authored fragment in the last pose.
 * One draw preserves the original texture, jaw and every crown triangle. */
export class BowlerFragments {
  readonly skin: THREE.SkinnedMesh;
  private readonly joints: THREE.BufferAttribute;

  constructor(private readonly body: SetPieceBody, private readonly skull: BowlerSkull) {
    body.mesh.layers.disableAll();
    // Adjacent triangles must be able to part, even at a shared vertex.
    const geometry = skull.mesh.geometry.toNonIndexed(), count = geometry.getAttribute('position').count;
    const weights = new Uint8Array(count * 4);
    for (let i = 0; i < count; ++i) weights[4 * i] = 255;
    this.joints = new THREE.BufferAttribute(new Uint16Array(count * 4), 4);
    geometry.setAttribute('skinIndex', this.joints);
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
    const skin = this.skin = new THREE.SkinnedMesh(geometry, skull.mesh.material);
    skin.name = 'The crown in pieces';
    skin.raycast = () => {};
    skin.userData.visualOnly = skin.userData.noShadow = true;
    skin.visible = skin.frustumCulled = skin.matrixAutoUpdate = false;
    // Compile the skinned variant with the other storm surfaces at load.
    skin.bind(new THREE.Skeleton([new THREE.Bone()]));
  }

  private bind(pieces: THREE.Mesh, blocks: NonNullable<SetPieceBody['blocks']>): void {
    const head = this.skull.mesh, skin = this.skin;
    head.updateWorldMatrix(true, false);
    skin.matrix.copy(head.matrixWorld);
    skin.matrixWorldNeedsUpdate = true;
    skin.morphTargetInfluences![0] = head.morphTargetInfluences![0];
    const positions = skin.geometry.getAttribute('position');
    const centre = new THREE.Vector3(), vertex = new THREE.Vector3();
    for (let i = 0; i < positions.count; i += 3) {
      centre.fromBufferAttribute(positions, i).add(vertex.fromBufferAttribute(positions, i + 1))
        .add(vertex.fromBufferAttribute(positions, i + 2)).multiplyScalar(1 / 3).applyMatrix4(skin.matrix);
      let nearest = 0, best = Infinity;
      for (let j = 0; j < blocks.length; ++j) {
        const d = blocks[j].centre.distanceToSquared(centre);
        if (d < best) { best = d; nearest = j; }
      }
      for (let k = i; k < i + 3; ++k) this.joints.setX(k, nearest);
    }
    this.joints.needsUpdate = true;
    pieces.add(skin);
    const bones = blocks.map(block => {
      const bone = new THREE.Bone();
      bone.position.copy(block.centre);
      pieces.add(bone);
      bone.updateWorldMatrix(true, false);
      return bone;
    });
    skin.skeleton.dispose();
    skin.bind(new THREE.Skeleton(bones), skin.matrix);
  }

  update(): void {
    const { pieces, blocks, time } = this.body;
    const skin = this.skin;
    if (!pieces || !blocks?.length) {
      if (skin.visible) {
        skin.visible = false;
        skin.removeFromParent();
        // The pieces are removed on a retry. Do not retain their parent,
        // geometry or bone texture until a second visit to the last room.
        for (const bone of skin.skeleton.bones) bone.removeFromParent();
        skin.skeleton.dispose();
      }
      return;
    }
    pieces.layers.disableAll();
    if (this.skull.mesh.parent?.visible) return;
    if (skin.parent !== pieces) this.bind(pieces, blocks);
    skin.visible = true;
    const scale = fragmentScale(time);
    for (let i = 0; i < blocks.length; ++i) {
      const bone = skin.skeleton.bones[i], block = blocks[i];
      bone.position.copy(block.position);
      bone.quaternion.setFromAxisAngle(block.axis, block.angle);
      bone.scale.setScalar(scale);
    }
  }

  dispose(): void {
    this.skin.removeFromParent();
    this.skin.skeleton.dispose();
    this.skin.geometry.dispose();
  }
}
