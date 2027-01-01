import { Vector3 } from 'three';
import { clamp, mix, smooth, type Face } from './controls';
import { Paint, Surface, type Deformation } from './surface';

const {cos, sin, PI, abs} = Math;
const TAU = 2*PI;
const NX = 96, NY = 49;
const FRONT = 1.08;
const CROWN = .97, CHIN = -1.21;
export const EYE_TOP = 10, EYE_BOTTOM = 6, EYE_WIDTH = 20;
export const EYE_START = 3, TOP = 30;
const BACK = 42;
const EYE_SIDE = EYE_TOP+EYE_BOTTOM, MOUTH_SIDE = 20;
export const MOUTH_QUARTER = TOP + MOUTH_SIDE/2;

/** Vertical flow around each socket. Columns continue through the crown
 * and meet the lip loops on the upper cheek. The lateral corners stay
 * registered even as the upper and lower arcs roll past the lid crease. */
export function frontU(face: Face, column: number) {
  const k = abs(column), sign = column < 0 ? -1 : 1;
  const p = sign>0 ? face.left : face.right;
  const wide = p.wide*(1-p.blink);
  const shut = mix(p.squint*.88,1,p.blink);
  const cx = .339 + .05*p.lookX + .02*wide - .029*face.knit + .033*p.crescent;
  // Width measured on the curved shell. Keep the pair clear of the bridge.
  const rx = Math.min(cx-.035,.18 + .024*wide + .004*shut + .049*p.crescent);
  if (k<EYE_START) return sign*(cx-rx)*k/EYE_START;
  if (k>EYE_START+EYE_WIDTH) return sign*mix(cx+rx,FRONT,(k-EYE_START-EYE_WIDTH)/(TOP-EYE_START-EYE_WIDTH));
  return sign*(cx-rx*cos((k-EYE_START)*PI/EYE_WIDTH));
}

export function divider(face: Face, u: number) {
  return .047 + .134*(abs(u)/FRONT)**1.51 + .074*face.round
    + .015*smooth(.39,.71,abs(u))*(1-face.round);
}

export function wall(eyes: boolean, face: Face, u: number, j: number) {
  const edge = divider(face, u);
  if (eyes) return j < EYE_TOP ? mix(CROWN,.262,j/EYE_TOP) : mix(.262,edge,(j-EYE_TOP)/EYE_BOTTOM);
  return j < 10 ? mix(edge, -.214, j/10) : mix(-.214, CHIN, (j-10)/10);
}

/** Perimeter of the entire mouth patch running clockwise from the top. */
export function boundary(out: Vector3, face: Face, index: number) {
  const k = Math.min(index, 4*MOUTH_QUARTER-index);
  const dir = index < 2*MOUTH_QUARTER ? 1 : -1;
  const col = dir*Math.min(k, TOP, 2*MOUTH_QUARTER-k);
  const u = frontU(face,col);
  return out.set(u, wall(false,face,u,clamp(k-TOP,0,MOUTH_SIDE)),0);
}

/** Round the retopologized Tripo pod. Keep its broad planes on the back
 * and flanks. Relax the ridges at the lips and orbital rims. */
export class Husk {
  constructor(private readonly radii: Int8Array) {
    if (radii.length !== NX*NY) throw new Error('Incomplete Coconut Joe shell.');
  }

  private radius(u: number, v: number) {
    const x = (u/TAU+1)*NX, y = clamp((v/PI+.5)*(NY-1),0,NY-1);
    const a = Math.floor(x)%NX, b = (a+1)%NX, c = Math.min(NY-2, Math.floor(y));
    const j = c*NX, i = x-Math.floor(x), r = this.radii;
    return 1+mix(mix(r[j+a],r[j+b],i), mix(r[j+NX+a],r[j+NX+b],i), y-c)
      * mix(.08,.57,smooth(.65,1.85,abs(u)))/640;
  }

  point(out: Vector3, pose: Deformation, u: number, v: number, relief=0, lip=false) {
    const {face, squash} = pose;
    const radius = this.radius(u,v), cv = cos(v), sv = sin(v), cu = cos(u), su = sin(u);
    const side = u>0 ? face.left : face.right;
    const flank = smooth(.27,.77,abs(u))*(1-smooth(1.05,1.55,abs(u)));
    const cheek = flank * (1-smooth(.05,.60,abs(v))) * (.108*face.puff+.029*side.cheek);
    const under = smooth(.16,1.19,-v);
    const jaw = face.jaw*under*(.60+.40*cu*cv);
    const bridge = smooth(.24,.80,cu)*(1-smooth(.07,.85,abs(v)));
    // Keep the rounded cheek and chin rolling behind the corner of a grin.
    // Both falloffs cross the patch boundaries, including the lower lip.
    let support = 0;
    if (v < -.04 && abs(u) < 1.21) {
      const pad = smooth(.04,.33+.08*face.jaw,-v)*(1-smooth(.37+.09*face.jaw,.59+.35*face.jaw,-v));
      const lateral = smooth(.09,.55,abs(u))*(1-smooth(.68,1.21,abs(u)));
      const chin = smooth(.18,.46,-v)*(1-smooth(.45+.19*face.jaw,.92+.21*face.jaw,-v));
      support = .056*lateral*pad*(1-face.round) +
        (.057+.095*face.jaw)*chin*(1-smooth(.4,1.11,abs(u)))*(1-.42*face.round);
    }
    const roundness = .125*sv*sv;
    const r = radius+cheek;
    // A hanging lower jaw and a resilient upper shell have different
    // centres of compression. The knot is pinned at the north pole.
    const sideScale = 1 + squash*(.56-.26*sv) - jaw*.058;
    out.x = (1.109*(r+roundness)*cv*su + .42*relief*su)*sideScale + .42*face.shove*under;
    // The lips roll forward in a flatter plane. Bending the whole
    // cushion along the jaw produces a pointed lower edge in profile.
    const vertical = .43*relief - (lip ? .348*Math.max(0,relief-.014) : 0);
    const crown = smooth(.838,1,sv)*(.045+face.knotLift*.77);
    out.y = (r*sv + vertical*sv)*(1 - squash) + crown
      - .133*jaw - .091*face.jaw*smooth(.72,1.4,-v) + .022*side.cheek*flank*bridge;
    out.z = (.969*(r+roundness)*cv*cu + .032*bridge + support + relief + .12*face.push*under*bridge)*(1+.32*squash);
    return out;
  }

  addShell(mesh: Surface) {
    const p = new Vector3();
    const around = 2*TOP+BACK;
    const longitude = (face: Face, i:number) => i<=2*TOP
      ? frontU(face,i-TOP)
      : FRONT + (TAU-2*FRONT)*(i-2*TOP)/BACK;
    for (const top of [true,false]) {
      const h = top ? 6 : 4;
      mesh.patch(top ? 'crown' : 'chin', around, h, Paint.Coir, (pose, put) => {
        for (let j=0; j<=h; j++) {
          const v = top ? mix(CROWN,PI/2,j/h) : mix(-PI/2,CHIN,j/h);
          for (let i=0; i<=around; i++) {
            const u = longitude(pose.face,i);
            this.point(p,pose,u>PI?u-TAU:u,v);
            put(i,j,p.x,p.y,p.z,u,v,top ? 1-.66*(j/h)**2 : .86+.14*j/h);
          }
        }
      });
    }
    for (const eye of [true,false]) {
      const height = eye ? EYE_SIDE : MOUTH_SIDE;
      mesh.patch(eye ? 'temples' : 'jaw', BACK,height,Paint.Coir,(pose,put) => {
        for (let j=0; j<=height; j++) {
          const v = wall(eye, pose.face, FRONT, j);
          for (let i=0; i<=BACK; i++) {
            const u = longitude(pose.face,i+TOP*2);
            this.point(p,pose,u>PI?u-TAU:u,v);
            put(i,j,p.x,p.y,p.z,u,v);
          }
        }
      },true);
    }
  }
}
