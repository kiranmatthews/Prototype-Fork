import { Box3, Matrix4, MathUtils, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { solveTwoBoneIk } from '../animation/ik';

const up = new Vector3(0,1,0);
const deckYaw = 1.19;
const axle = new Vector3(1,0,0).applyAxisAngle(up,deckYaw);
const forward = new Vector3(0,0,1).applyAxisAngle(up,deckYaw);

// A nose-up pop pivots about the rear axle until the first point on the
// underside of the kick meets the ground. Solve that angle from the deck
// actually fitted to the character, including a custom tail or wheel size.
function tailContact(board:Object3D, rear:number, radius:number) {
  const inverse = board.matrixWorld.clone().invert();
  const transform = new Matrix4(), point = new Vector3();
  let limit = Math.PI/2;
  board.traverseVisible(node => {
    if (!(node instanceof Mesh)) return;
    const vertices = node.geometry.getAttribute('position');
    transform.multiplyMatrices(inverse, node.matrixWorld);
    for (let i=0; i<vertices.count; i++) {
      point.fromBufferAttribute(vertices,i).applyMatrix4(transform);
      const run = rear-point.z, height = point.y-radius;
      if (run <= radius || height < 0) continue;
      limit = Math.min(limit,Math.atan2(height,run)+Math.asin(radius/Math.hypot(run,height)));
    }
  });
  return Math.min(limit,MathUtils.degToRad(42));
}

/** Measure once, after Character Lab's proportions and shoe meshes have
 * been applied. This is in the ankle's own frame, before the leg bends. */
function shoeContact(ankle:Object3D):Vector3 {
  const box = new Box3(), point = new Vector3(), relative = new Matrix4();
  const inverse = ankle.matrixWorld.clone().invert();
  ankle.traverseVisible(node => {
    if (!(node instanceof Mesh)) return;
    const vertices = node.geometry.getAttribute('position');
    relative.multiplyMatrices(inverse, node.matrixWorld);
    for (let i=0; i<vertices.count; i++) {
      box.expandByPoint(point.fromBufferAttribute(vertices,i).applyMatrix4(relative));
    }
  });
  if (box.isEmpty()) return new Vector3(0,-.05,.064);
  return box.getCenter(point).setY(box.min.y);
}

/** A preview-only skate mark. The actor's transform keys move the whole
 * board. The two ankle targets ride with the grip, independent of the
 * idle clip's weight shift and the compression of the torso. */
export class DeckStance {
  private readonly board;
  private readonly rider;
  private readonly legs;
  private readonly deckRotation;
  private readonly deckPosition;
  private readonly hips;
  private readonly shoulders;
  private readonly neck;
  private readonly skull;
  private readonly hinge = new Vector3();
  private maxPitch = 0;
  private readonly orientation = new Quaternion();
  private readonly offset = new Vector3();
  private readonly target = new Vector3();
  private readonly pole = new Vector3();
  private readonly bank = new Quaternion();
  private floor = 0;

  constructor(private readonly rig:Object3D, private readonly group:Object3D) {
    this.board = rig.getObjectByName('board')!;
    this.rider = rig.getObjectByName('procedural-rider')!;
    this.hips = rig.getObjectByName('hips')!;
    this.skull = rig.getObjectByName('head')!;
    this.neck = this.skull.parent!;
    this.shoulders = [rig.getObjectByName('shoulder-left'), rig.getObjectByName('shoulder-right')];
    this.deckRotation = this.board.quaternion.clone();
    this.deckPosition = this.board.position.clone();
    this.legs = (['left','right'] as const).map(side => {
      const cuff = rig.getObjectByName('shorts-leg-length-'+side);
      return {
        cuff, rest: cuff && { position: cuff.position.clone(), rotation: cuff.quaternion.clone() },
        root: rig.getObjectByName('hip-'+side)!,
        mid: rig.getObjectByName('knee-'+side)!,
        end: rig.getObjectByName('ankle-'+side)!,
        sign: side === 'left' ? 1 : -1,
        toe: new Quaternion().setFromAxisAngle(up, side === 'left' ? .32 : -.08),
        contact: null as Vector3 | null,
      };
    });
  }

  /** Fit a plane to the four contact patches at the first mark. The
   * framing pose already includes Character Lab's scale and deck yaw.
   * Work from those transforms so a different board still lands cleanly. */
  plant(group:Object3D, mark:Vector3, yaw:number,
    sample:(x:number,z:number,reference:number)=>number) {
    const settings = this.board.userData.settings;
    if (!settings) return;
    const {wheelTrackHalfWidth,frontTruckLocalZ,rearTruckLocalZ,overallScale} = settings;
    this.board.updateWorldMatrix(true,true);
    const rear = rearTruckLocalZ*overallScale, radius = settings.wheelRadius*overallScale;
    group.worldToLocal(this.hinge.set(0,radius,rear).applyMatrix4(this.board.matrixWorld));
    this.maxPitch = tailContact(this.board,rear,radius);
    const contact = (side:number, z:number) => {
      const p = new Vector3(side*wheelTrackHalfWidth,0,z).multiplyScalar(overallScale)
        .applyMatrix4(this.board.matrixWorld).sub(group.position).applyAxisAngle(up, yaw);
      p.y = sample(mark.x+p.x,mark.z+p.z,mark.y)-mark.y;
      return p;
    };
    const fl = contact(-1,frontTruckLocalZ), fr = contact(1,frontTruckLocalZ);
    const rl = contact(-1,rearTruckLocalZ), rr = contact(1,rearTruckLocalZ);
    const front = fl.clone().add(fr).sub(rl).sub(rr);
    const across = fr.clone().add(rr).sub(fl).sub(rl);
    const normal = front.cross(across).normalize();
    if (normal.y < 0) normal.negate();
    // Don't bank the skater over the edge of a step.
    if (normal.y < .96) return;
    this.bank.setFromUnitVectors(up,normal);
    this.floor = fl.add(fr).add(rl).add(rr).dot(normal)/normal.y*.25;
  }

  align(group:Object3D, lift:number) {
    const contact = 1-MathUtils.smoothstep(lift,0,.95);
    group.quaternion.premultiply(this.orientation.identity().slerp(this.bank,contact));
    group.position.y += contact*this.floor;
  }

  apply(bend:number, pop:number) {
    const amount = MathUtils.clamp(bend,0,1);
    const {board,rider,rig,offset,orientation,target,pole,group} = this;
    board.visible = true;
    board.position.set(0,0,0);
    board.quaternion.setFromAxisAngle(up,deckYaw);
    rider.position.set(.017*(.4-amount), -.094-.194*amount, -.02-.105*amount);
    rider.quaternion.identity();
    const angle = this.maxPitch*MathUtils.clamp(pop,0,1);
    if (angle > 0) {
      // Rotate outside the nonuniform proportion layer. Counterbalance
      // around the hips in local space so the feet stay flat on the grip.
      orientation.setFromAxisAngle(axle,-angle);
      offset.copy(this.hinge).applyQuaternion(orientation).sub(this.hinge)
        .multiply(group.scale).applyQuaternion(group.quaternion);
      group.position.sub(offset);
      group.quaternion.multiply(orientation);
      const lift = Math.sin(angle);
      rider.quaternion.setFromAxisAngle(axle,.94*Math.atan2(lift*rig.scale.y,Math.cos(angle)*rig.scale.x));
      offset.copy(this.hips.position).applyQuaternion(rider.quaternion).sub(this.hips.position);
      rider.position.sub(offset).addScaledVector(forward,.39*lift);
      rider.position.y -= .145*lift;
    }
    // On close-ups the centre of the humeral head, slightly below
    // its pivot, must stay seated on the clavicle as the arms rise.
    this.shoulders.forEach((shoulder, i) => {
      if (!shoulder) return;
      offset.set(0,-.039,0).applyQuaternion(shoulder.quaternion);
      shoulder.position.x = shoulder.position.x*.82 - offset.x;
      shoulder.position.y -= .011 + offset.y;
      shoulder.position.z -= .049 + offset.z;
    });
    // Meet the base of the skull with the last cervical vertebra.
    this.neck.position.y += .061;
    this.neck.position.z += .022;
    this.skull.position.y -= .094;
    this.skull.position.z -= .016;
    rig.updateWorldMatrix(true,true);
    // These flat soles span the deck from rail to rail in its straight
    // section. gripTop is the centreline at the bottom of the concave.
    const settings = board.userData.settings;
    const contactY = board.userData.gripTop + (settings ? settings.concaveDepth*settings.overallScale : 0);
    for (const leg of this.legs) {
      const {root,mid,end,sign,toe} = leg;
      leg.contact ??= shoeContact(end);
      // The nonuniform visual scale lives above both joints. Keep the
      // ankle's orientation and the shoe offset in that common space.
      offset.copy(leg.contact).multiply(end.scale).applyQuaternion(toe);
      target.set(0,contactY,sign*.302).applyMatrix4(board.matrixWorld);
      rig.worldToLocal(target).sub(offset);
      rig.localToWorld(target);
      pole.set(sign*.44,.5,1).applyMatrix4(rig.matrixWorld);
      solveTwoBoneIk({root,mid,end,target,pole,solveSpace:root.parent!,chainOnly:true});
      orientation.identity();
      for (let joint:Object3D | null=mid; joint && joint!==rig; joint=joint.parent) {
        orientation.premultiply(joint.quaternion);
      }
      end.quaternion.copy(orientation.invert()).multiply(toe);

      // Let the denim ride up around the knee as it bends. The hem
      // follows part of the shin rotation about the knee, so the shin
      // stays inside the opening even on the raised side of a tail pop.
      const { cuff, rest } = leg;
      if (cuff && rest) {
        pole.copy(mid.position).normalize();
        offset.copy(end.position).normalize().applyQuaternion(mid.quaternion);
        orientation.setFromUnitVectors(pole,offset);
        const bend = 2*Math.acos(MathUtils.clamp(orientation.w,0,1));
        cuff.quaternion.identity().slerp(orientation,.35*MathUtils.smoothstep(bend,.99,1.96));
        cuff.position.copy(rest.position).sub(mid.position).applyQuaternion(cuff.quaternion).add(mid.position);
        cuff.quaternion.multiply(rest.rotation);
      }
    }
  }

  restore() {
    this.board.position.copy(this.deckPosition);
    this.board.quaternion.copy(this.deckRotation);
    for (const {cuff,rest} of this.legs) {
      if (!cuff || !rest) continue;
      cuff.position.copy(rest.position);
      cuff.quaternion.copy(rest.rotation);
    }
  }
}
