import * as THREE from 'three';
import { createPlayerIdleClip, createProceduralMotionContext, RigBinding, sampleComposedClip } from '../animation';
import { createJakIdleClip } from '../animation/jakIdle';
import { CharacterInteractionBounds } from '../character/interactionBounds';
import { Player } from '../player';
import { disposeSpinModel } from '../spin-effects/smear';

/** A standing, +Z-facing scale reference on the review floor. Keep the live
 * sculpt's materials, skinning and world scale, including its taller Y axis. */
export async function createBonemanReference() {
  const actor = new Player('character-preview');
  const group = new THREE.Group();
  group.name = 'Boneman';
  group.add(actor.group);
  const dispose = () => {
    if (!group.children.length) return;
    group.removeFromParent();
    actor.disposeDetachedActor();
    actor.group.traverse(node => {
      if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
    });
    disposeSpinModel(actor.group, true);
  };
  try {
    await actor.preparePresentationAssets();
    const binding = RigBinding.fromSculptRuntime(actor.enterAnimationPreview().root);
    // Scheme D builds the idle from the onboard standing keys. No need to
    // load the gameplay motion banks or open a user's animation draft.
    const idle = createJakIdleClip(createPlayerIdleClip(binding.definition), binding.definition);
    const pose = sampleComposedClip(idle, idle.range.start, createProceduralMotionContext());
    // On foot, relaxed fingers sit underneath any authored finger tracks.
    actor.setCartoonGlovePreviewPose('relaxed');
    binding.applyPose(pose, { resetUnspecified: false });
    actor.applyAnimationDeformations(pose.scalars);
    actor.syncCharacterAppearance({ upperArmRestAngleWeight: 0 });

    const bounds = new THREE.Box3();
    if (!new CharacterInteractionBounds().measureRelative(actor.group, group, bounds))
      throw new Error('Could not measure Boneman’s standing pose.');
    const size = bounds.getSize(new THREE.Vector3());
    bounds.getCenter(actor.group.position).negate().setY(-bounds.min.y);
    group.updateMatrixWorld(true);
    return { group, height: size.y, width: size.x, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
