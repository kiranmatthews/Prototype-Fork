import { Euler, MathUtils, Quaternion, Scene, Vector3 } from 'three';
import { createCoconutJoe, type CoconutJoe } from '../character/coconutJoe';
import { performJoe } from '../character/coconutJoe/performance';
import { sampleProceduralBeat, sampleTransformKeys } from './actorRig';
import type { StageFrame } from './cameraEvaluator';
import type { CutsceneActorSpec } from './schema';

const up = new Vector3(0,1,0);

/** This actor owns only a head. Don't allocate a hidden skater, board,
 * animation binding or a replacement head on the primary player. */
export class CoconutJoeActor {
  readonly id: string;
  private readonly turn = new Quaternion();
  private readonly gaze = new Euler();
  private readonly head = new Vector3();
  private readonly center = new Vector3();

  private constructor(readonly spec:CutsceneActorSpec, private readonly joe:CoconutJoe) {
    this.id = spec.id;
    joe.root.scale.setScalar(spec.scale??1);
  }

  static async spawn(spec:CutsceneActorSpec, scene:Scene) {
    const joe = await createCoconutJoe();
    const actor = new CoconutJoeActor(spec,joe);
    scene.add(joe.root);
    return actor;
  }

  sample(time:number, stage:StageFrame) {
    const {spec,joe} = this;
    const key = sampleTransformKeys(spec.offset,spec.yawDeg,spec.transformKeys,time);
    this.turn.setFromAxisAngle(up,MathUtils.degToRad(key.yawDeg));
    joe.root.position.fromArray(key.offset).applyQuaternion(stage.quaternion).add(stage.origin);
    joe.root.quaternion.copy(stage.quaternion).multiply(this.turn);
    performJoe(joe,spec.appearance.joeTake??'dialogue',time);
    if (spec.proceduralActing) {
      // Aim the take in actor space. Keep the nod and the vertical travel
      // independent, including when a director scrubs backwards.
      const beat = sampleProceduralBeat(spec.proceduralActing,time);
      this.gaze.set(MathUtils.degToRad(beat.headPitchDeg),MathUtils.degToRad(beat.headYawDeg),
        MathUtils.degToRad(beat.headRollDeg),'YXZ');
      joe.pivot.quaternion.premultiply(this.turn.setFromEuler(this.gaze));
    }
    joe.root.updateWorldMatrix(true,true);
  }

  writeAnchors(anchors:Map<string,Vector3>) {
    // The live head socket tracks the bob. The group framing socket stays
    // on the performer's mark, so the framing doesn't cancel his acting.
    anchors.set('actor:'+this.id+':head',this.joe.pivot.getWorldPosition(this.head));
    anchors.set('actor:'+this.id+':chest',this.joe.root.getWorldPosition(this.center));
  }

  dispose() {
    this.joe.dispose();
  }
}
