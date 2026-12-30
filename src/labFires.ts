import * as THREE from 'three';
import { ProceduralFire } from './fire-lab/procedural-fire';
import { EXHIBITS, type FireArrangement } from './fire-lab/exhibits';

export type { FireArrangement } from './fire-lab/exhibits';
export const LAB_FIRES: readonly FireArrangement[] = EXHIBITS.map(exhibit => exhibit.arrangement);

/** How far off (metres from the lens) a fire is still whole, and where it is no longer drawn at all. The flame shader
 * knows no fog, so it is dimmed as the air between would dim it. */
const WHOLE = 62, GONE = 112;
/** A fire that has been out of sight has a second of gas to make up when it comes back: no more than these at once. */
const WAKES = 2;

export interface LabFire {
  readonly fire: ProceduralFire; readonly kind: FireArrangement; readonly tint: THREE.Color; readonly glow: number;
  /** Where it burns. It may be carried about: the picture follows. */
  readonly at: THREE.Vector3;
  /** Whether it burns at all, and how high: 1 is all of it. */
  on: boolean; burn: number;
}

/** The living fires of the Fire Lab, burning in a level. One owner for all of them, so that a course with dozens keeps
 * only the near ones alive. A fire is a pure function of the level clock: it stops with a pause and replays the same. */
export class LabFires {
  readonly group = new THREE.Group();
  readonly list: LabFire[] = [];
  constructor(parent: THREE.Object3D) {
    this.group.name = 'Fire Lab flames';
    // (the volume a flame is drawn in is a box, and a box is what would cast its shadow)
    this.group.userData.noShadow = true;
    this.group.userData.solidSurface = 'none'; this.group.userData.shared = true;
    parent.add(this.group);
  }

  /** `at` is the mouth of the burner; `scale` 1 is the lab's own size: a torch 2.7 m tall, a bonfire of 3 m across. */
  add(kind: FireArrangement, at: THREE.Vector3, scale: number, turn = 0): LabFire {
    const fire = new ProceduralFire(kind, 40 + this.list.length * 7);
    fire.scale.setScalar(scale); fire.position.copy(at); fire.rotation.y = turn; fire.visible = false; fire.traverse(part => { part.raycast = () => {}; });
    const lab: LabFire = { fire, kind, on: true, burn: 1, at: at.clone(), tint: new THREE.Color(EXHIBITS.find(exhibit => exhibit.arrangement === kind)!.colour), glow: fire.uniforms.grade.value.y };
    this.group.add(fire); this.list.push(lab);
    return lab;
  }

  /** Called for every picture. `inspect`: the whole course is being looked over, with the air cleared. */
  view(time: number, camera: THREE.Camera, inspect = false): void {
    let woken = 0;
    // (where the lens reaches less far they have gone before it ends, or they would switch on at its end)
    const gone = Math.min(GONE, (camera as THREE.PerspectiveCamera).far - 2), whole = Math.min(WHOLE, gone * .62);
    for (const { fire, at, glow, on, burn } of this.list) {
      const near = !on ? 0 : inspect ? 1 : 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(at), whole, gone);
      if (near < .02) { fire.visible = false; continue; }
      if (!fire.visible) {
        if (woken >= WAKES && time > .2) continue;
        woken++; fire.visible = true;
      }
      fire.position.copy(at); fire.uniforms.grade.value.y = glow * near ** 2.2 * burn;
      fire.update(time);
    }
  }

  dispose(): void { this.group.removeFromParent(); for (const { fire } of this.list) fire.dispose(); this.list.length = 0; }
}
