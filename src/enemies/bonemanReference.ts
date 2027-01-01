import * as THREE from 'three';
import { createPlayerIdleClip, createProceduralMotionContext, RigBinding, sampleComposedClip } from '../animation';
import { createJakIdleClip } from '../animation/jakIdle';
import { CharacterInteractionBounds } from '../character/interactionBounds';
import { Player } from '../player';
import { disposeSpinModel } from '../spin-effects/smear';
import { createSkateboardPresentation } from '../skateboard/model';
import { loadSkateReviewCatalog, withSkatePresentationRig } from '../animation/skateCatalog';

export type ReferencePose = 'idle' | 'ride' | 'charge';

/** A +Z-facing scale reference on the review floor. Keep the live
 * sculpt's materials, skinning and world scale, including its taller Y axis. */
export async function createBonemanReference() {
  const actor = new Player('character-preview');
  let board: THREE.Group | undefined;
  const group = new THREE.Group();
  group.name = 'Boneman';
  group.add(actor.group);
  const dispose = () => {
    if (!group.children.length) return;
    group.removeFromParent();
    if (board) {
      // The truck prefab is shared by the board catalogue. Drop just the
      // review instance and prevent an outstanding load reattaching it.
      board.userData.buildToken++;
      board.getObjectByName('Hardware_Imported')?.removeFromParent();
    }
    actor.disposeDetachedActor();
    actor.group.traverse(node => {
      if (node instanceof THREE.SkinnedMesh) node.skeleton.dispose();
    });
    disposeSpinModel(actor.group, true);
  };
  try {
    await actor.preparePresentationAssets();
    const { root } = actor.enterAnimationPreview();
    const standing = RigBinding.fromSculptRuntime(root);
    let mounted: RigBinding | undefined;
    // Scheme D builds the idle from the onboard standing keys. No need to
    // load the gameplay motion banks or open a user's animation draft.
    const idle = createJakIdleClip(createPlayerIdleClip(standing.definition), standing.definition);
    const measure = new CharacterInteractionBounds(), bounds = new THREE.Box3(), size = new THREE.Vector3();
    const motion = createProceduralMotionContext();
    const sample = (key: ReferencePose, clip: typeof idle, binding: RigBinding) => {
      // Both captured skate loops have settled by their midpoints. Keep
      // the board and the rider in one reference frame, down to the wheels.
      const t = key === 'idle' ? clip.range.start : (clip.range.start + clip.range.end) * .5;
      actor.group.position.set(0, 0, 0);
      actor.resetAnimationPreview();
      actor.setCartoonGlovePreviewPose('relaxed');
      const pose = sampleComposedClip(clip, t, motion);
      binding.applyPose(pose, { resetUnspecified: key !== 'idle' });
      actor.applyAnimationDeformations(pose.scalars);
      actor.syncCharacterAppearance({ upperArmRestAngleWeight: 0 });
      if (board) board.visible = key !== 'idle';
      if (!measure.measureRelative(actor.group, group, bounds))
        throw new Error('Could not measure Boneman’s pose.');
      bounds.getSize(size);
      bounds.getCenter(actor.group.position).negate().setY(-bounds.min.y);
      group.updateMatrixWorld(true);
    };
    sample('idle', idle, standing);
    let version = 0;
    async function change(key: ReferencePose) {
      const request = ++version;
      if (key === 'idle') return sample(key, idle, standing);
      const source = await loadSkateReviewCatalog();
      if (request !== version || !group.children.length) return;
      const id = key === 'ride' ? 'basic:Rolling' : 'basic:Charge idle';
      const clip = source.clips.find(c => c.metadata?.skateReviewId === id);
      if (!clip) throw new Error('Missing skating reference');
      if (!mounted) {
        // A detached preview should never subscribe to live board edits.
        const frame = new THREE.Group();
        frame.name = 'skateboard-scale-compensation';
        board = createSkateboardPresentation();
        frame.add(board);
        root.add(frame);
        mounted = RigBinding.fromDefinition(root, withSkatePresentationRig(standing.definition));
      }
      sample(key, clip, mounted);
    }
    return { group, get height() { return size.y; }, get width() { return size.x; }, change, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
