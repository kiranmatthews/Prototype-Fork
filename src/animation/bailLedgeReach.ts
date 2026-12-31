import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { throughKeys } from '../vertRunUp';
import type { PlayerAnimationRig } from './bridge';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './elasticity';
import { solveTwoBoneIk } from './ik';
import { poseLimb, reaches } from './ladderReach';

const step = MathUtils.smoothstep;
const beats = [0, .22, .32, .48, .63, .73, .86, 1];
const elasticity = characterElasticityAmplitudes('bail-ledge-reach');
const up = new Vector3(0, 1, 0);
const inverse = new Matrix4(), turn = new Quaternion(), identity = new Quaternion();
const at = new Vector3(), pole = new Vector3(), target = new Vector3();

/** A late catch gets a wall kick and a one-two reach. All times are
 * fractions of the existing catch, and contacts follow the live lip. */
export class BailLedgeReach {
  readonly left = new Vector3();
  readonly right = new Vector3();
  private readonly across = new Vector3();
  private readonly foot = new Vector3();
  private readonly centre = new Vector3();

  private constructor(private readonly leftFirst: boolean, private readonly footDepth: number,
    private readonly face: number | null) {}

  static plan(rig: PlayerAnimationRig, edge: Vector3, normal: Vector3,
    wall: (from: Vector3, to: Vector3) => Vector3 | null): BailLedgeReach | null {
    const joints = rig.jointsById;
    const hips = joints.get('hips')!.node.getWorldPosition(new Vector3());
    const hands = ['Left', 'Right'].map(side => {
      const shoulder = joints.get('shoulder' + side)!.node.getWorldPosition(new Vector3());
      const elbow = joints.get('elbow' + side)!.node.getWorldPosition(new Vector3());
      const wrist = joints.get('wrist' + side)!.node;
      const grip = wrist.getObjectByName('socket-grip-' + side.toLowerCase()) ?? wrist;
      const point = grip.getWorldPosition(new Vector3());
      wrist.getWorldPosition(at);
      return { height: point.y, reach: hips.distanceTo(shoulder) + shoulder.distanceTo(elbow)
        + elbow.distanceTo(at) + at.distanceTo(point) };
    });
    // Leave a tumble already in reach on the short, continuous catch.
    if (hands.some(hand => edge.y - hips.y < hand.reach + .08 || edge.y - hand.height < .18)) return null;
    const leftFirst = hands[0].height > hands[1].height;
    const boot = edge.clone().addScaledVector(at.crossVectors(normal, up), leftFirst ? -.26 : .26);
    boot.y = hips.y - .32;
    // The opposite foot drives the reach. A thin overhang can have
    // empty air here, in which case he only tucks the knee.
    const hit = wall(boot.clone().addScaledVector(normal, .7), boot.clone().addScaledVector(normal, -.25));
    return new BailLedgeReach(leftFirst, edge.y - boot.y, hit ? at.subVectors(hit, boot).dot(normal) : null);
  }

  /** Leave room for the knee as it swings in past the wall after the kick.
   * The ordinary hand solve accommodates the shoulder setback. */
  clearance(seconds: number, climb: number): number {
    return this.face === null ? 0 : .18 * (1 - step(seconds, .42, .77)) * (1 - step(climb, 0, .26));
  }

  /** Coil, extend off the shoe, then give through the arms under load. */
  stretch(k: number, lengths: Record<string, number>): void {
    const drive = throughKeys(beats, [0, -1, -.35, 1, .28, -.29, .14, 0], k);
    for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
      const arm = part === 1 || part === 2;
      const lead = id.includes('.left.') === this.leftFirst;
      const amount = arm
        ? throughKeys([0, .22, lead ? .53 : .64, .73, .86, 1], [0, -.22, 1, .06, .33, 0], k)
        : drive;
      lengths[id] *= 1 + elasticity[part] * amount;
    }
  }

  /** The pelvis stays low through the gather. The boot straightens
   * before either glove closes, then the chest drops below the hands. */
  place(k: number, from: Vector3, placed: Vector3, normal: Vector3, vy: number): void {
    const rise = throughKeys(beats, [0, 0, .1, .7, 1, 1, 1, 1], k);
    const dip = MathUtils.clamp(-vy * .027, .09, .23);
    const load = dip * (1 - Math.max(0, 1 - k / .23) ** 3) * (1 - rise);
    const height = MathUtils.lerp(from.y, placed.y, rise) - load
      + throughKeys(beats, [0, 0, 0, .02, .14, .16, -.025, 0], k);
    placed.lerp(from, 1 - step(k, 0, .74));
    placed.addScaledVector(normal, throughKeys(beats, [0, -.06, -.04, .04, .025, .005, 0, 0], k));
    placed.y = height;
  }

  pose(k: number, rig: PlayerAnimationRig, normal: Vector3): void {
    if (k <= 0 || k >= 1) return;
    this.across.crossVectors(normal, up);
    this.centre.lerpVectors(this.left, this.right, .5);
    const joints = rig.jointsById;
    // Look up before the kick. Release the gaze as the weight comes on.
    const head = joints.get('head')!.node;
    const look = step(k, 0, .26) * (1 - step(k, .46, .9));
    head.updateWorldMatrix(true, false);
    const gaze = target.copy(this.leftFirst ? this.left : this.right)
      .sub(head.getWorldPosition(at)).transformDirection(inverse.copy(head.matrixWorld).invert());
    turn.setFromUnitVectors(at.set(0, 0, 1), gaze);
    head.quaternion.multiply(turn.slerp(identity, 1 - .65 * look));

    const shoe = reaches[this.leftFirst ? 3 : 2];
    this.foot.copy(this.centre).addScaledVector(this.across, this.leftFirst ? -.26 : .26)
      .addScaledVector(normal, (this.face ?? .33) + .025);
    this.foot.y -= this.footDepth + .025;
    const ankle = joints.get(shoe.ids[2])!.node;
    const sole = ankle.getObjectByName(shoe.socketName)!;
    sole.getWorldPosition(shoe.target).lerp(this.foot, step(k, 0, .26));
    shoe.up.copy(normal);
    shoe.forward.copy(up);
    shoe.pole.copy(this.foot).addScaledVector(this.across, this.leftFirst ? -.47 : .47).addScaledVector(normal, .15);
    shoe.pole.y += .75;
    poseLimb(shoe, rig, step(k, 0, .19) * (1 - step(k, .41, .79)));

    // Sweep the trailing glove out past the ear. The first hand hooks
    // over the rim and stays fixed while the second finishes its arc.
    for (const side of ['Left', 'Right'] as const) {
      const left = side === 'Left', lead = left === this.leftFirst;
      const root = joints.get('shoulder' + side)!.node;
      const mid = joints.get('elbow' + side)!.node;
      const end = joints.get('wrist' + side)!.node;
      const effector = end.getObjectByName('socket-grip-' + side.toLowerCase());
      if (!effector) continue;
      const reach = step(k, lead ? .17 : .255, lead ? .59 : .74);
      const sweep = Math.sin(Math.PI * reach);
      const start = root.getWorldPosition(at);
      target.copy(start).addScaledVector(this.across, (left ? 1 : -1) * (lead ? .15 : .49))
        .addScaledVector(normal, lead ? -.19 : .17);
      target.y += lead ? .38 : .02;
      target.lerp(left ? this.left : this.right, reach);
      target.addScaledVector(this.across, (left ? 1 : -1) * sweep * (lead ? .08 : .23));
      target.addScaledVector(normal, (lead ? .13 : .26) * sweep);
      target.y += (lead ? .17 : .03) * sweep;
      const weight = step(k, 0, .24);
      pole.copy(start).addScaledVector(this.across, left ? .37 : -.37).addScaledVector(normal, .28);
      pole.y -= .27;
      // Return the elbows to the clip without relaxing the grip.
      pole.lerp(mid.getWorldPosition(at), step(k, .73, 1));
      solveTwoBoneIk({ root, mid, end, effector, target, pole, weight, solveSpace: root.parent!, chainOnly: true });
    }
  }
}
