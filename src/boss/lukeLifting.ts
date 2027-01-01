import * as THREE from 'three';
import { DROP_LETGO, DROP_SLIP, pulse, stroke } from './lukeRecoil';
import type { LukeMove } from './titanEncounter';
import type { LukePose } from './lukeActing';

const ease = THREE.MathUtils.smoothstep;

// The hands separate on the rise. Have the heel above the deck by
// the time the two palms clap, even as the fingers trail the wrist.
const heels = stroke([.32,0],[.503,1.217],[.569,2.372],[.601,2.811],[.619,2.746],[.659,1.789],
  [.73,1.927],[.854,1.827],[.969,1.87],[1.064,2.663],[1.101,2.838],[1.21,1.173],[1.292,0]);
const outside = stroke([.128,0],[.292,.658],[.427,.174],[.511,0]);
// Trace one arc around the stop. A straight blend to the grip would
// put most of the descent in six frames, then leave the hands waiting.
const homeX = stroke([1.009,10.634],[1.064,11.712],[1.157,19.428],[1.213,20.749],
  [1.313,18.594],[1.403,16.347],[1.555,15.037]);
const homeY = stroke([1.031,7.146],[1.087,7.732],[1.126,7.016],[1.214,1.63],
  [1.305,-6.12],[1.371,-7.801],[1.43,-7.145],[1.567,-5.431]);
const homeZ = stroke([1.058,-.5],[1.166,-.739],[1.29,-3.736],[1.395,-4.421]);

// A pull against the pillar, a short check as it splits, and then the
// weight comes free. Keep the far shoulder working against the near one.
const wrench = stroke([.173,0],[.687,.27],[1.081,.731],[1.317,1],[1.427,.72],[1.591,-.43],
  [1.734,-.131],[1.913,-.283],[2.292,.115],[2.724,0]);
const balance = stroke([.232,0],[.887,.482],[1.424,.737],[1.781,1],[2.013,.741],
  [2.28,.37],[2.516,-.321],[2.857,-.123],[3.316,0]);

// Normal toss, from the bottom of the dip. The stage leaves at
// +.22 s and lands at +1.675 s. Keep the knees bent into the load.
const thrust = stroke([-.531,0],[-.309,-.516],[-.043,-1],[.053,-.736],[.209,.926],
  [.284,1.027],[.457,.481],[.633,.616],[.938,.26],[1.353,0]);
const clap = stroke([.298,0],[.471,-.418],[.612,.711],[.703,1],[.833,-.331],[.971,.273],
  [1.117,.091],[1.383,0]);
// More than twice as long under load on the high throw. He tests
// the weight with one shoulder, then gets both arms under it.
const squat = stroke([.29,0],[.67,-.379],[.918,-.312],[1.29,-.917],[1.432,-1],
  [1.563,-.863],[1.736,.733],[1.831,1],[1.994,.729],[2.339,.401],[2.637,.092],[3.014,0]);
const brace = stroke([-.423,0],[-.194,.59],[-.063,.784],[.023,.487],[.173,-1],
  [.259,-.88],[.412,.41],[.562,-.163],[.723,.041],[.837,0]);
const bob = stroke([-.359,0],[-.09,-.488],[.021,.109],[.119,1],[.253,-.54],
  [.367,.311],[.487,-.114],[.612,0]);

/** Lift and release the stone. A negative grip leaves the fit to the
 * corner proximity test, for example as he first reaches for a deck.
 * Fast throws need a lead in time before the wrist leaves that corner. */
export class LukeLifting {
  readonly grip = { l: -1, r: -1 };
  clap = 0;
  spread = 0;
  clapTime = -1;
  strain = 0;
  scoop = -1;
  airborne = -1;
  homeWeight = 0;
  readonly home = new THREE.Vector3();
  peel = 0;

  sample(p: LukePose, m: LukeMove, time: number, weight: number): void {
    const grip = this.grip;
    grip.l = grip.r = -1;
    this.strain = this.clap = this.spread = this.peel = this.homeWeight = 0;
    this.airborne = this.clapTime = this.scoop = -1;
    switch (m.kind) {
      case 'tear':
      case 'shift':
        if (m.kind === 'tear') {
          // Pick up the slab from outside in. The thumb circles the
          // far side first, the knuckles closing around the near edge.
          this.scoop = time;
          grip.r = ease(time,.338,1.059);
          this.peel = 1;
        }
        this.wrest(p,time,m.kind === 'tear',weight);
        break;
      case 'toss': {
        if (m.beat >= 3) {
          const age = time-m.since;
          grip[m.side] = m.beat === 6 ? ease(age,.996,1.356) : 1-ease(age,0,.227);
          this.peel = m.beat === 6 ? -1 : 1;
        } else {
          this.throwStage(p,time-m.windup,false,m.extra,weight*ease(time,0,.226));
          if (!m.extra) break;
          const t = time-m.windup;
          grip.l = grip.r = 1-pulse(t,.047,.402,1.241,1.677);
          this.peel = t < .8 ? 1 : -1;
          this.clapTime = t;
          this.clap = heels(t);
          this.spread = outside(t);
          this.homeWeight = pulse(t,1.03,1.106,1.402,1.568);
          if (this.homeWeight) this.home.set(homeX(t),homeY(t),homeZ(t));
        }
        break;
      }
      case 'heave':
        this.airborne = time-1.8;
        // Keep the stone in the crook of the fingers for the last
        // shove. The palm takes the catch before the tips close.
        grip.l = grip.r = 1-pulse(time,1.767,2.213,4.057,4.467);
        this.peel = time < 3 ? 1 : -1;
        this.throwStage(p,time,true,false,weight);
        break;
      case 'defeat':
        this.peel = 1;
        grip.l = 1-ease(time-DROP_SLIP,-.066,.142);
        grip.r = 1-ease(time-DROP_SLIP-DROP_LETGO,-.066,.142);
        break;
    }
  }

  private wrest(p: LukePose, t: number, tear: boolean, weight: number): void {
    const { gesture: g, recoil: r } = p;
    const side = tear ? -1 : 1;
    const effort = wrench(t)*weight;
    this.strain = Math.max(0,effort);
    const lean = side*balance(tear ? t : 1.174*t)*weight;
    const eyes = pulse(t,.287,.729,1.359,1.893)*weight;
    const snap = bob(t-1.445)*weight;
    const lift = pulse(t,1.394,1.833,2.21,tear ? 3.412 : 2.81)*weight;
    r.chest.x += .151*effort-.042*lift;
    r.chest.y += .117*side*effort;
    r.chest.z -= .113*lean;
    r.shoulder += side*(.749*effort-.821*lift);
    r.neck.x += .061*snap;
    g.shift += .448*lean;
    g.arch -= .398*effort;
    p.pitch += .039*effort+.047*snap+.051*lift;
    p.roll += side*(.11*effort-.064*snap)+.103*lean;
    p.yaw += side*(.176*eyes-.154*lift);
    p.shoulders += .711*lift+.294*effort;
    p.flare += .296*effort;
    p.gape = Math.max(p.gape,.283*lift-.097*effort);
    r.chin += .38*lean;
    r.brows.x += .261*lift-.249*effort;
    r.brows.y -= .124*lift+.194*side*effort;
    g.eyes.x += -.174*effort+.078*lift;
    g.eyes.w = Math.max(g.eyes.w,pulse(t,1.347,1.424,1.485,1.609)*weight);
    g.glance.set(side*.396,-.287,eyes);
    g.track = .942*lift;
    g.hair.set(.436*snap*side,.522*snap,.933*(wrench(t-.104)-wrench(t))*weight);
  }

  private throwStage(p: LukePose, t: number, high: boolean, extra: boolean, weight: number): void {
    const { gesture: g, recoil: r } = p;
    const drive = high ? squat : thrust;
    const air = t-(high ? 1.8 : .22);
    const landing = t-(high ? 4.367 : 1.675);
    const load = drive(t)*weight;
    const trail = drive(t-.094)*weight;
    const brake = extra ? clap(t)*weight : 0;
    const twist = (high ? pulse(t,.401,.846,1.013,1.593) : pulse(t,-.507,-.16,-.03,.279))*weight;
    const float = pulse(air,-.191,.103,.27,.677)*weight;
    const rise = (high ? pulse(air,-.151,.377,.58,.973) : pulse(air,-.184,.16,.216,.393))*weight;
    const track = pulse(air,-.269,-.04,.153,.521)*weight;
    const lookUp = high ? pulse(air,.155,.826,1.868,2.487)*weight : 0;
    const heavy = high ? 1.36 : 1;
    const settle = high ? weight : weight*(1-ease(landing,.437,.752));
    const catchUp = brace(landing)*heavy*settle;
    const nod = bob(landing)*heavy*settle;
    // Let the knuckles pale through the exertion and then flush again
    // after the impulse, even as the hard contact is already over.
    this.strain = Math.max(-load,.887*pulse(landing,-.007,.084,.171,.449)*settle);
    g.arch += .637*load+.395*catchUp;
    g.shift += .349*twist;
    r.chest.x += -.172*load+.112*brake-.157*catchUp;
    r.chest.y += .078*twist-.066*brake;
    r.chest.z -= .122*twist-.078*catchUp;
    r.neck.x += .078*(trail-load)+.107*nod;
    r.shoulder += .663*twist+.34*nod;
    p.shoulders += .711*load-.467*trail+.88*rise+1.347*catchUp;
    p.pitch += -.087*load+.102*brake+.049*nod;
    p.roll += -.098*twist+.078*brake+.071*nod;
    p.yaw -= .089*twist-.095*catchUp;
    p.flare += .29*twist+.31*float+.18*nod;
    p.gape = Math.max(p.gape,.196*twist,.25*brake,-.243*catchUp);
    g.pressure += .414*twist-.221*float;
    r.chin += .316*twist-.171*brake;
    r.brows.x += .232*float-.371*twist-.128*nod;
    r.brows.y += .318*rise-.211*brake-.273*twist;
    // Keep his good eye on the stage above the muzzle. Release
    // the neck before the chin tucks down into the catch.
    g.steady += .544*lookUp;
    p.pitch += .217*lookUp;
    p.roll += .088*lookUp;
    p.shoulders += 1.224*lookUp;
    g.glance.set(.017,.214+.112*lookUp,Math.max(track,lookUp));
    g.eyes.x += .417*lookUp;
    r.brows.x += .563*lookUp;
    g.eyes.x += .152*rise-.147*twist-.168*brake;
    g.eyes.z += .091*float-.038*twist;
    const clench = pulse(air,high ? -.716 : -.42,-.293,-.241,-.088)*weight;
    const flinch = pulse(landing,-.014,.078,.119,.242)*settle;
    g.eyes.w = Math.max(g.eyes.w*(1-track),.62*clench,flinch);
    g.hair.set(.51*brake-.271*nod,(trail-load)*.562+.579*nod,
      .77*(trail-load)+.871*(bob(landing-.081)-bob(landing))*settle);
  }
}
