import { Box3, MathUtils, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { solveTwoBoneIk } from '../animation/ik';
import { track } from '../character/coconutJoe/curves';

const smooth = (t:number, a:number, b:number) => MathUtils.smoothstep(t,a,b);
const xAxis = new Vector3(1,0,0);
const zAxis = new Vector3(0,0,1);
const up = new Vector3(0,1,0);
const one = new Vector3(1,1,1);
const radians = MathUtils.degToRad;
// Seconds relative to the impact. Reach ahead, catch 404 ms later,
// then let the weight of the board pull the arm through an overshoot.
const rise = track([[0,0],[.222,.024],[.399,.042],[.539,0],[.786,.172],
  [1.002,.143],[1.345,.17],[2.088,.116],[2.699,.144],[2.962,.104],[3.278,.238],
  [3.527,.16],[3.785,.129],[4.066,.185],[4.42,.17]]);
const angle = track([[-.126,0],[0,1],[.219,1.847],[.407,2.34],[.561,2.437],
  [.807,2.272],[1.07,2.31],[2.037,2.43],[2.855,2.41],[3.296,2.265],[3.8,2.379],[4.42,2.34]]);
const swing = track([[.4,0],[.588,2],[.9,-5],[1.538,-4],[2.237,-11],[3.02,-10],
  [3.298,-4],[3.676,-8],[4.012,-6],[4.42,-6]]);
// The sole rolls over the tail on the way down. These keys follow the
// support height of the pitched kick, then lift clear of the rising grip.
const lift = track([[-.535,0],[-.249,.264],[-.131,.21766],[-.122,.21738],
  [-.113,.21401],[-.103,.20534],[-.09,.1875],[-.071,.16172],[-.055,.1384],
  [-.03,.10531],[-.014,.09038],[-.001,.08586],[.005,.08785],
  [.014,.09291],[.02,.09587],[.123,.181],[.24,.124],[.457,0],[4.42,0]]);

/** A tail tap into a one-handed catch. Solve in metres in the actor's
 * banked frame, outside the non-uniform proportions of the skater. */
export class BoardPickup {
  private readonly rigHand;
  private readonly hand;
  private readonly shoulder;
  private readonly elbow;
  private readonly wrist;
  private readonly fingers;
  private readonly initial;
  private readonly thumb;
  private readonly opposition;
  private readonly autoUpdate;
  private readonly localBoard = new Matrix4();
  private readonly deckRotation = new Quaternion();
  private readonly deckCenter = new Vector3();
  private readonly local = new Matrix4();
  private readonly inverse = new Matrix4();
  private readonly target = new Vector3();
  private readonly pole = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly path = new Quaternion();
  private readonly tip = new Vector3();
  private readonly rail = new Vector3();
  private readonly rear;
  private readonly radius;
  private readonly cross;
  private readonly start;
  private readonly pin = new Vector3();
  private readonly kick:Vector3[] = [];
  private contact = 0;
  private tipZ = 0;

  constructor(private readonly rig:Object3D, private readonly group:Object3D, private readonly board:Object3D, private readonly strike:number) {
    const get = (name:string) => rig.getObjectByName(name+'-left')!;
    this.shoulder = get('shoulder');
    this.elbow = get('elbow');
    this.wrist = get('wrist');
    this.hand = get('cartoon-glove');
    this.rigHand = get('hand-rest-orientation');
    this.fingers = ['index','middle','outer'].map(digit => ['proximal','middle','distal'].map(n=>get('finger-'+digit+'-'+n)));
    this.thumb = ['metacarpal','proximal','distal'].map(n=>get('thumb-'+n));
    this.opposition = this.thumb.map(n=>n.quaternion.clone());
    this.initial = this.fingers.map(chain=>chain.map(n=>n.quaternion.clone()));
    this.autoUpdate = board.matrixAutoUpdate;
    const s = board.userData.settings;
    const scale = s.overallScale;
    this.rear = s.rearTruckLocalZ * scale;
    this.radius = s.wheelRadius * scale;
    this.cross = .296 + s.deckHalfWidth*scale;
    this.start = .283 + s.deckTailLength*scale;
    this.rail.set(0,board.userData.gripTop-.014,s.deckNoseLength*scale);
  }

  /** Measure the exact nose and the point where the kick first touches
   * the sand. Designers can change the length, kick and wheel radius. */
  plant(breakover:number) {
    const {board,rotation,pin,local,inverse,rail,target} = this;
    this.contact = breakover;
    rotation.setFromAxisAngle(xAxis,-breakover);
    const bounds = new Box3();
    inverse.copy(board.matrixWorld).invert();
    this.kick.length = 0;
    let low = Infinity;
    board.traverseVisible(n => {
      if (!(n instanceof Mesh)) return;
      local.multiplyMatrices(inverse,n.matrixWorld);
      const p = n.geometry.attributes.position;
      for (let i=0;i<p.count;i++) {
        target.fromBufferAttribute(p,i).applyMatrix4(local);
        if (target.z>rail.z-.011) bounds.expandByPoint(target);
        const h = target.y*Math.cos(breakover) + target.z*Math.sin(breakover);
        if (target.z>=this.rear-.02 || target.y<this.radius) continue;
        this.kick.push(target.clone());
        if (h<low) {
          pin.copy(target).setX(0);
          low = h;
        }
      }
    });
    if (!bounds.isEmpty()) {
      bounds.getCenter(rail);
      rail.x = 0;
      rail.z = bounds.max.z;
    }
    this.tipZ = this.rear-this.rear*Math.cos(breakover)+this.radius*Math.sin(breakover)
      + target.copy(pin).applyQuaternion(rotation).z;
  }

  apply(time:number) {
    const t = time-this.strike;
    const {target,deckRotation,deckCenter,board,localBoard,group,rotation,contact,pin} = this;
    const key = angle(t);
    const pitch = key<=1 ? key*contact : contact + (key-1)*(radians(87)-contact)/1.34;
    deckRotation.setFromAxisAngle(xAxis,-pitch);
    if(key<1) {
      target.set(0,this.radius,this.rear).applyQuaternion(deckRotation);
      deckCenter.set(this.cross,this.radius-target.y,this.start+this.rear-target.z);
    } else {
      const lean = radians(swing(t));
      deckRotation.premultiply(rotation.setFromAxisAngle(zAxis,lean));
      target.copy(pin).applyQuaternion(deckRotation);
      deckCenter.set(this.cross+1.26*Math.sin(lean),0,this.start+this.tipZ).sub(target);
      // The point of contact moves to the rear rail as
      // Bone Man catches the deck at an angle. Measure in board space.
      target.copy(up).applyQuaternion(rotation.copy(deckRotation).invert());
      let bottom = pin.dot(target);
      for (const v of this.kick) bottom = Math.min(bottom,v.dot(target));
      deckCenter.y = rise(t)-bottom;
      // Sweep the grip past the wide denim cuff before the catch.
      deckCenter.z += .157*smooth(t,.048,.364);
    }
    localBoard.compose(deckCenter,deckRotation,one);
    board.matrixAutoUpdate = false;
    board.matrix.copy(board.parent!.matrixWorld).invert().multiply(group.matrixWorld).multiply(localBoard);
    board.matrixWorldNeedsUpdate = true;
    board.updateWorldMatrix(false,true);
    this.tip.copy(this.rail).applyMatrix4(localBoard);
    this.catchNose(t,pitch);
  }

  foot(time:number, sign:number, target:Vector3, toe:Quaternion) {
    const t = time-this.strike;
    if (sign<0) {
      target.set(-.223,0,-.047);
      toe.setFromAxisAngle(up,-.14);
    } else {
      const step = smooth(t,-.39,-.147)*(1-smooth(t,-.006,.226));
      const tap = smooth(t,-.116,.001)*(1-smooth(t,.016,.169));
      target.set(.181+.213*step,lift(t),.021+.217*step-.074*smooth(t,0,.155)*(1-smooth(t,.18,.42)));
      toe.setFromAxisAngle(up,.203+.15*step)
        .multiply(this.rotation.setFromAxisAngle(xAxis,.16*step-.34*tap));
    }
    target.applyMatrix4(this.group.matrixWorld);
  }

  private catchNose(t:number, pitch:number) {
    const {rig,group,shoulder,elbow,wrist,rotation,path,target,pole,hand,rigHand} = this;
    const reach = smooth(t,-.3,.271);
    if (!reach) {
      this.relax();
      return;
    }
    // The skinned glove has a slimmer palm and longer thumb than the
    // procedural fallback. It can finish loading after the preview opens.
    const artist = !!hand.getObjectByName('artist-hand-left');
    const gather = smooth(t,.328,.485);
    const raise = smooth(t,-.15,.254)*(1-smooth(t,.253,.404));
    const seat = smooth(t,.368,.435)*(1-smooth(t,.442,.524));
    const meet = smooth(t,.155,.363);
    target.copy(this.tip);
    target.x += .136*raise;
    target.z = MathUtils.lerp(.294+.082*raise,target.z-(artist ? .188 : .185),meet);
    const palm = artist ? .046+.0005*gather+.0029*seat : .1001+.0159*gather;
    target.y = MathUtils.lerp(1.46+.278*raise,target.y+palm+.148*raise,meet);
    target.applyMatrix4(group.matrixWorld);
    pole.set(.753,.823,-.416).applyMatrix4(rig.matrixWorld);
    solveTwoBoneIk({root:shoulder,mid:elbow,end:wrist,target,pole,
      solveSpace:rig,chainOnly:true,weight:reach});
    path.identity();
    for (let joint:Object3D|null=elbow; joint && joint!==rig; joint=joint.parent) {
      path.premultiply(joint.quaternion);
    }
    // Counter-rotate the wrist's rest orientation. Extend, catch on the
    // palm, then wrap the fingers at three slightly different speeds.
    rotation.setFromAxisAngle(xAxis,-Math.PI*.5+.08*gather);
    path.invert().multiply(rotation).multiply(rotation.copy(hand.quaternion).invert())
      .multiply(rotation.copy(rigHand.quaternion).invert());
    wrist.quaternion.slerp(path,reach);
    // Let the fingertips ride the underside as the board swings. The
    // foreshortening through the nonuniform wrist differs for each digit.
    const tilt = MathUtils.clamp(MathUtils.radToDeg(pitch)-87,-5,5);
    const lean = swing(t);
    const flex = artist
      ? [.955-.01421*tilt+.00169*lean, .89323-.01297*tilt-.00011*lean, .824-.01117*tilt-.00359*lean]
      : [.77143-.00648*tilt+.00051*lean, .8621-.00728*tilt, .7057-.00561*tilt-.006104*lean];
    this.fingers.forEach((joints,k)=>{
      const curl = smooth(t,.35+k*.011,.51+k*.011);
      joints.forEach((joint,i) => {
        joint.quaternion.copy(this.initial[k][i]);
        joint.quaternion.multiply(rotation.setFromAxisAngle(xAxis,
          (i===0?flex[k]:i===1?[.98,1.08,.981][k]:.54)*curl - .081*reach));
      });
    });
    const hook = smooth(t,-.287,.264);
    const pinch = artist ? .9807-.03106*tilt+.00313*lean+.084*(1-gather)+.056*(1-smooth(t,.39,.49))
      : 1.264-.00818*tilt-.00194*lean+.139*(1-gather);
    this.thumb.forEach((joint,i) => {
      path.setFromAxisAngle(xAxis,[pinch,.091,.027][i])
        .multiply(rotation.setFromAxisAngle(zAxis,[-.21,.42,.39][i]));
      joint.quaternion.copy(this.opposition[i]).slerp(path,hook);
    });
    shoulder.updateWorldMatrix(false,true);
  }

  private relax() {
    this.fingers.forEach((chain,i)=>chain.forEach((joint,j)=>joint.quaternion.copy(this.initial[i][j])));
    this.thumb.forEach((joint,i)=>joint.quaternion.copy(this.opposition[i]));
  }

  restore() {
    this.relax();
    this.board.matrixAutoUpdate = this.autoUpdate;
    this.board.updateMatrix();
  }
}
