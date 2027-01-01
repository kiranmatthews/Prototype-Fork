import { Vector3 } from 'three';
import { clamp, mix, smooth, type Face, type Side } from './controls';
import { boundary, divider, Husk, EYE_TOP, EYE_BOTTOM, EYE_WIDTH, EYE_START, TOP, MOUTH_QUARTER, frontU, wall } from './husk';
import { Paint, Surface, type Deformation } from './surface';

const {abs, sin, cos, PI, pow, sqrt} = Math;

/** At rest, carve two round holes. The lower lid only lifts into an arch
 * with a deliberate squeeze. Move both rims to one crease on a blink. */
function eyelid(p: Side, f: Face, u: number, s: number, c: number) {
  const wide = p.wide*(1-p.blink), shut = mix(p.squint*(.88-.108*p.crescent), 1, p.blink);
  const tilt = (.106*p.down + .027*p.outer - .024*p.inner + .035*p.lookX)*s;
  const base = .245 - .092*p.crescent + .036*wide - .009*shut + .048*p.lookY + .047*f.round;
  const low = divider(f,u) + .014;
  const center = Math.max(low+.016,base+tilt+(1-shut)*Math.max(0,low+.043-base-tilt));
  const cheek = clamp(.57 + .7*p.cheek + .62*p.squint - .99*wide - .33*p.down);
  const single = ((.115+.023*p.squint)*cheek - .129*p.blink*(1-smooth(.046,.32,p.cheek)) - .028*p.down)*(1-s*s);
  const paired = Math.min(f.left.blink,f.right.blink);
  const crease = .008 + .054*(f.left.cheek+f.right.cheek);
  const pinch = mix(single, crease*(1-s*s), paired);
  const lid = Math.max(low+.021,center+pinch*shut);
  // Correct for the slope of the spherical shell. A speaking smile
  // moves the cheek without taking the whole bottom out of the hole.
  const tension = Math.max(smooth(.185,.87,p.squint), smooth(.14,.96,p.wide),
    smooth(.23,.84,p.down));
  const origin = .374 + .016*s + .03*p.lookY + .024*f.round;
  const radial = .226 + .022*wide - .027*p.squint;
  // A slight taper on the inner edge and a flatter lower lip of the cut.
  // Keep the unevenness in shell space so the grain never swims.
  const rim = .009*s*c + .018*(s*s-.52)*c + .01*c*c*(1-.6*s);
  const tick = origin + .32*tilt + radial*c + rim;
  const hole = mix(tick, lid + (c>0 ? .015 : .02)*c, p.blink);
  if (c>0) {
    // Ease the upper arc into the space below the physical brow. Limit
    // its reach before drawing the arc so wide eyes keep a round top.
    const limit = .644 + .086*p.inner + .014*wide + .024*p.lookY
      + .007*p.outer - .088*p.down - .024*Math.max(0,-p.lookX)
      + (.036+.034*p.outer)*s + .071*s*s;
    const lift = .463 + .015*wide - .075*p.down - .04*f.round - .018*s*(1-wide);
    const reach = clamp(limit-lid,.046,lift);
    return mix(Math.min(Math.max(limit,lid+.015),hole), Math.min(.81, lid + mix(reach*pow(c,1.059), .015*c, shut)), tension);
  }
  const reach = .253-.058*wide;
  const lower = reach*pow(-c,.65+.35*wide);
  const curl = .253*cheek*pow(-c,2.33);
  const depth = clamp((center-low-.007)/Math.max(.132,reach-.195*cheek));
  return Math.max(low,mix(hole,lid + mix(depth*(curl-lower),.02*c,shut), tension));
}

function arc(p: Side, f: Face, u: number, s: number, c: number) {
  const pivot = .371 + .027*p.lookY + .022*f.round;
  return mix(pivot, eyelid(p,f,u,s,c), .8);
}

/** Distance to the curved cut measured across its local chart.
 * A bevel extruded along columns would flip at the corner of a blink. */
function rimDistance(u: number,v: number, ab: Float64Array) {
  let closest = .15*.15;
  for (let i=0; i<ab.length; i+=4) {
    const x = u-ab[i], y = v-ab[i+1];
    const a = ab[i+2], b = ab[i+3];
    if (x*x>closest && x*(x-a)>=0 && (x-a)*(x-a)>closest) continue;
    const t = clamp((x*a+y*b)/(a*a+b*b));
    const dx = x-t*a, dy = y-t*b;
    closest = Math.min(closest,dx*dx+dy*dy);
  }
  return sqrt(closest);
}

function eyes(mesh: Surface, shell: Husk, sign: number) {
  const name = (sign>0 ? 'left' : 'right') + ' socket';
  const point = new Vector3();
  const ab = new Float64Array(8*EYE_WIDTH);
  const xs = new Float64Array(EYE_WIDTH+1);
  const lows = xs.slice(), highs = xs.slice();
  function arcs(f: Face) {
    const p = sign>0 ? f.left : f.right;
    for (let i=0; i<=EYE_WIDTH; i++) {
      const t = PI*i/EYE_WIDTH, s = -cos(t), c = i===EYE_WIDTH ? 0 : sin(t);
      const u = xs[i] = frontU(f,sign*(EYE_START+i));
      lows[i] = arc(p,f,u,s,-c);
      highs[i] = arc(p,f,u,s,c);
      if (i===0) continue;
      for (let b=0; b<2; b++) {
        const vs = b===0 ? lows : highs;
        const k = (i-1)*8+b*4;
        ab[k] = xs[i-1]; ab[k+1] = vs[i-1];
        ab[k+2] = u-ab[k]; ab[k+3] = vs[i]-ab[k+1];
      }
    }
  }
  for (const upper of [true,false]) {
    const rows = upper ? EYE_TOP : EYE_BOTTOM;
    mesh.patch(name+(upper ? ' brow ridge' : ' cheek'), TOP, rows, Paint.Coir, (pose,put) => {
      const f = pose.face;
      if (upper) arcs(f);
      for (let i=0; i<=TOP; i++) {
        const u = frontU(f,sign*i);
        const k = clamp(i-EYE_START,0,EYE_WIDTH);
        const onArc = (upper ? highs : lows)[k];
        const blend = i<EYE_START ? 1-i/EYE_START : clamp((i-EYE_START-EYE_WIDTH)/(TOP-EYE_START-EYE_WIDTH));
        const v0 = mix(onArc,.262,blend);
        const v1 = upper ? wall(true,f,u,0) : divider(f,u);
        for(let j=0; j<=rows; j++) {
          const a = j/rows;
          const r = mix(.29*a+.71*a*a,a,blend);
          const v = mix(v0,v1,r);
          const dist = rimDistance(u,v,ab);
          // At the bridge the opposite socket may be moving independently.
          // The last column belongs to both cheeks, so taper relief to zero.
          const bevel = .012*sin(PI*clamp(dist/.074))*(1-blend*blend);
          const z = (1-r)*(.006*(1-blend)+bevel);
          shell.point(point,pose,u,v,z);
          const ao = mix(.93,1,smooth(.001,.028,dist));
          const trim = (1-dist/.15)*(1-r*r)*smooth(0,3,Math.min(k,EYE_WIDTH-k));
          put(i,j,point.x,point.y,point.z,u,v,mix(ao,1,r),trim,upper ? 1 : -1);
        }
      }
    },upper !== (sign>0));
  }
  const inside = xs.slice(), floor = xs.slice(), roof = xs.slice();
  const bands = 4;
  mesh.patch(name+' cut', 2*EYE_WIDTH, bands, Paint.Cut,(pose,put) => {
    const f = pose.face, p = sign>0 ? f.left : f.right;
    const shut = mix(p.squint*.88,1,p.blink);
    for (let i=0; i<=2*EYE_WIDTH; i++) {
      const k = Math.min(i,2*EYE_WIDTH-i);
      const u = xs[k], low = lows[k], high = highs[k];
      const top = i<EYE_WIDTH;
      const a = sin(PI*k/EYE_WIDTH);
      // Keep the walls in each aperture column. At the corners step
      // partway along the median of the neighbouring wedge. The bevel
      // stays inside even a pinched, steeply tilted eyelid.
      const neighbour = k===0 ? 1 : k===EYE_WIDTH ? k-1 : k;
      const inset = Math.min(.42*(high-low),(.023-.016*shut)*pow(a,.83));
      const x = inside[k] = mix(u,xs[neighbour],.55);
      const shift = neighbour===k ? 0 : .55*((lows[neighbour]+highs[neighbour])*.5-low);
      const y0 = floor[k] = low + shift + inset*.74;
      const y1 = roof[k] = high + shift - inset;
      for (let j=0; j<=bands; j++) {
        const r = j/bands;
        const v = top ? mix(high,y1,r) : mix(low,y0,r);
        const bevel = .006 - .021*r*r + .004*sin(PI*r);
        shell.point(point,pose,mix(u,x,r),v,bevel);
        put(i,j,point.x,point.y,point.z,i/EYE_WIDTH,r,1,(top?1:-1)*a);
      }
    }
  },sign>0);
  const lining = 4;
  mesh.patch(name+' interior', EYE_WIDTH, lining, Paint.Void,(pose,put) => {
    for (let i=0; i<=EYE_WIDTH; i++) {
      const u = inside[i], low = floor[i], high = roof[i];
      for(let j=0; j<=lining; j++) {
        const a = j/lining, recess = sin(PI*a);
        const v = mix(low,high,a);
        shell.point(point,pose,u,v,-.015 - Math.min(.09,(high-low)*.48)*recess);
        put(i,j,point.x,point.y,point.z,i/EYE_WIDTH,a,1,recess);
      }
    }
  },sign<0);
}

const n = MOUTH_QUARTER, ring = 4*n, steps = 14, loops = 8;
const across = Array.from({length:steps+1},(_,j) => {
  const r = .5-.5*cos(j/steps*PI);
  const cushion = sqrt(Math.max(0,1-(r*(1+.93)-.93)**2));
  return {r, bulb:cushion*(.86+.14*smooth(0,.32,r))};
});
const around = Array.from({length:ring},(_,i) => {
  const t = i*2*PI/ring;
  const s = sin(t);
  const c = (i+n)%(2*n)===0 ? 0 : cos(t);
  // A hook carved into the outside of the roll. One continuous ribbon
  // runs through the crease and back into the cheek, even on a wink.
  const curl = across.map(({r}) => {
    const fold = r-.304+.46*c-(c>=0?.65:1.59)*c*c;
    const hood = .070*Math.exp(-9*(fold-.294)**2-6*(c-.041)**2)
      -.022*Math.exp(-39*fold*fold-3*c*c);
    return hood*smooth(0,.18,r)*(1-smooth(.72,1,r));
  });
  return {s,c,curl};
});

/** The two lips meet at row zero. The final row meets the eyes, chin
 * and sides of the head. Work on one unwrapped chart to keep contact
 * exact across all three material boundaries. */
class LipChart {
  readonly x = new Float64Array((steps+loops+1)*ring);
  readonly y = new Float64Array(this.x.length);
  readonly z = new Float64Array(this.x.length);
  readonly hook = new Float64Array(ring);
  private readonly edge = new Vector3();

  sample(pose: Deformation, shell: Husk) {
    const {face} = pose;
    const pucker = smooth(.095,.59,face.round);
    const seal = face.seal;
    const { x, y, edge } = this;
    for (let i=0; i<ring; i++) {
      this.section(face,i);
      if (pucker > 0) this.pucker(pose,shell,i,pucker);
      boundary(edge,face,i);
      const k = steps*ring+i;
      const inside = y[k]-divider(face,x[k]), outside = edge.y-divider(face,edge.x);
      for (let j=1; j<=loops; j++) {
        const a = j/loops, r = .28*a + .72*a*a, b = k+j*ring;
        x[b] = mix(x[k],edge.x,r);
        y[b] = divider(face,x[b])+mix(inside,outside,r);
      }
    }
    if (seal) {
      // The top and bottom pads roll out to a shared line of contact.
      // At each commissure the two arches are already joined. Taper
      // the roll away so that the fine crease keeps its orientation.
      const row = steps/2*ring;
      for (let i=0; i<ring; i++) {
        const other = (3*ring/2-i)%ring;
        const a = this.z[row+i], b = this.z[row+other];
        const crest = .5*(a+b)-.37*(sqrt((a-b)**2+.0001)-.01);
        const weight = .807*seal*(1-smooth(.44,.977,abs(around[i].s)));
        for (let j=0; j<steps/2; j++) {
          const k = j*ring+i, r = across[j].r;
          this.z[k] = mix(this.z[k],crest, weight*(1-smooth(0,.52,r)));
        }
      }
    }
    this.keepWinding();
  }

  // Bring the corners forward around a rounded vowel. The lower lip
  // rides over the chin and the upper over the brow of the shell. Measure
  // both at the centre of the roll, then wrap them onto one rounded rim.
  private pucker(pose: Deformation, shell: Husk, i:number, amount:number) {
    const {face} = pose;
    const {s,c} = around[i];
    const k = i + steps/2*ring;
    const center = this.edge;
    shell.point(center,pose,this.x[k],this.y[k],this.z[k],true);
    const press = mix(face.right.press,face.left.press,smooth(-1,1,s));
    const roll = (c>0 ? face.rollTop : face.rollBot)*abs(c);
    const depth = 1.159 + .46*face.push + .016*face.round - .04*press
      - .026*face.seal - .028*roll - .094*s*s*(1+.2*c*c) + .026*c;
    const adjust = Math.max(.082-this.z[k],depth-center.z/(1+.32*pose.squash));
    for (let j=0; j<=steps; j++) this.z[i+j*ring] += amount*adjust*across[j].bulb;
  }

  // At a fully rolled lip a strong one-sided smile can reverse a very
  // thin triangle. Project just that cell along the area gradient and
  // share its correction with neighbouring rows. Never move the seal or
  // the edge welded to the shell. No state carries across frames.
  private keepWinding() {
    const {x,y} = this;
    const last = (steps+loops)*ring;
    for (let pass=0; pass<200; pass++) {
      let stable = true;
      for (let a=0; a<last; a++) {
        const b = (a+1)%ring===0 ? a+1-ring : a+1;
        const c = b+ring, d = a+ring;
        if ((x[b]-x[a])*(y[d]-y[a])-(y[b]-y[a])*(x[d]-x[a]) < 8e-8) {
          this.relax(a,b,d,last);
          stable = false;
        }
        if ((x[c]-x[b])*(y[d]-y[b])-(y[c]-y[b])*(x[d]-x[b]) < 8e-8) {
          this.relax(b,c,d,last);
          stable = false;
        }
      }
      if (stable) break;
    }
  }

  private relax(a:number,b:number,c:number,last:number) {
    const {x,y} = this;
    const ax=y[b]-y[c], ay=x[c]-x[b], bx=y[c]-y[a], by=x[a]-x[c], cx=y[a]-y[b], cy=x[b]-x[a];
    const area = bx*cy-by*cx;
    const ga=a>=ring && a<last, gb=b>=ring && b<last, gc=c>=ring && c<last;
    const sum = (ga?ax*ax+ay*ay:0)+(gb?bx*bx+by*by:0)+(gc?cx*cx+cy*cy:0);
    const f = (1e-7-area)/Math.max(sum,1e-12);
    if (ga) { x[a]+=f*ax; y[a]+=f*ay; }
    if (gb) { x[b]+=f*bx; y[b]+=f*by; }
    if (gc) { x[c]+=f*cx; y[c]+=f*cy; }
  }

  private section(face: Face, i: number) {
    const {s,c,curl} = around[i];
    const {left, right, jaw, shove, round, aperture} = face;
    const side = s>0 ? left : right;
    const u = s*side.width + shove*(1-.36*round)*(1-s*s)**1.66*(.61-.19*c*aperture) + .027*(left.dimple-right.dimple);
    const core = smooth(-1,1,s), upper = c>=0;
    const curve = s*s;
    const press = mix(right.press,left.press,core);
    const ease = 1-curve;
    const distance = abs(c);
    const lift = mix(right.lift,left.lift,core);
    const joy = smooth(.122,.259,lift);
    const bowl = curve*mix(1,curve,.29*jaw*(upper?0:1));
    const shrug = .037*face.shrugUpper + .035*face.shrugLower + .026*face.bite;
    // Reserve extra corner lift for an open grin. A closed mouth needs
    // this clearance when the jaw shifts into a one-sided smile.
    const grin = .012*smooth(.24,.53,jaw);
    const seam = -.269 + lift*bowl + joy*curve*aperture*(.012*curve**4+grin)
      - .014*joy*ease + shrug*(1-.86*curve) - .031*jaw*curve - .018*press*ease;
    const height = .016*aperture + (.521-.048*jaw+.458*round*(1-jaw))*jaw*(1-.59*press);
    const open = .455*round+.286*(1-round);
    const shape = pow(distance, mix(upper?1.44:1.02,.96,round));
    const sideOpen = aperture*shape*(upper ? mix(right.upper,left.upper,core) : mix(right.lower,left.lower,core));
    const desired = seam + (height*shape+.011*distance)*(upper ? open : open-1)
      + (upper ? .085 : -.121)*sideOpen
      - (upper ? .032*ease**4*joy*smooth(.11,.52,jaw)*(1-round)*aperture : 0);
    const roof = divider(face,u)-.024-.076*distance;
    const clearance = clamp(1-abs(roof-desired)/.052);
    const inner = upper ? Math.min(roof,desired)-.013*clearance*clearance : desired;
    // Volumes are swept from the seal outwards. At the corners both use
    // exactly the same profile. Rolling a lip in affects only its arc.
    const roll = (upper ? face.rollTop : face.rollBot)*distance;
    const scale = (1 - .19*jaw - .28*roll - .16*press)*(.98+.12*round);
    const fat = upper ? .251+.025*(1-round) : .325-.037*round;
    // As the corners stretch toward the ears there is less room for
    // the rolled seam. Keep the last cheek rows clear of the temples.
    const reach = 1-smooth(.679,.817,side.width);
    const corner = .126 + .085*round + .014*side.dimple + .077*round*curve*(1-curve)*smooth(0,.39,-c) +
      (.021+.052*Math.exp(-14*(c+.136)**2))*joy*(1-round)*reach;
    // Two soft peaks and a central notch stay legible at rest. The
    // upper cushion loses the notch as it rolls into an O or a whistle.
    const cupid = upper ? Math.exp(-37*(abs(s)-.22)**2) : 0;
    const bow = upper ? (.019 - .068*Math.exp(-s*s*38) + .064*cupid
      - .021*Math.exp(-47*(abs(s)-.49)**2))*ease*(1-round) : 0;
    const hook = (1-round)*smooth(.029,.175,side.lift+.062*side.dimple);
    const dimple = (.064*curve**4+(upper?.496:.34)*hook*curve**5*ease + .097*hook*curve**7)*(1-round)*(1+.12*side.dimple-.32*face.rollTop-.13*press);
    // Start tangent to the seal. A fixed corner tilt crumples the first
    // loop of a closed, asymmetrical frown. Ease off at the outer cheek.
    const slope = 2*curve*(lift+joy*(.014+grin*aperture)-.031*jaw-.86*shrug+.018*press)
      + .75*s*ease*(curve*(left.lift-right.lift)-.018*ease*(left.press-right.press));
    const push = face.push*(.24+.76*ease) + .018*face.trill*distance;
    const tuck = .062*pow(curve,2.1)*(1-round);
    // As the jaw opens, the lower arc travels down a convex shell. Roll
    // the cushion out with it so the chin doesn't swallow the lower lip.
    const carry = upper ? (.049*cupid-.02)*ease*(1-round) : (.014+.063*jaw)*ease**1.45*(1-.72*roll)*(1-.34*round);
    const bevel = .027*joy*(1-round)*smooth(.14,.56,jaw)*ease*ease;
    const protrude = .094 + .072*ease + .044*round - .052*roll - .024*face.seal - tuck + carry - bevel;
    // On an O, keep an elliptical top. Set the thickness from the
    // available room at the centre, then carry it around the rim.
    // Flattening each column at its limit would square both corners.
    const arc = .276+.074*round+.014*joy-shrug+.018*press-(height+.011)*open;
    const rim = upper
      ? mix(fat*scale + bow + dimple, clamp(arc,.064,fat*scale),smooth(.18,.68,round))
      : fat*scale+dimple;
    this.hook[i] = hook;
    const volume = (1-.093*curve*(1-round))*(protrude+push)*(1-.18*press);
    for (let j=0; j<=steps; j++) {
      const {r,bulb} = across[j], k = i+j*ring;
      const x = this.x[k] = u + r*s*corner;
      // In a circle the corner fans out radially. A smile's tangent
      // here would curl a pinched O back over itself on a high shrug.
      const tilt = mix(slope,(.67-.54*hook)*curve*(lift-.031*jaw),r);
      const offset = tilt*(1-.87*round*smooth(.14,.55,c)*smooth(.22,.68,jaw))*corner/side.width;
      const target = inner + offset + rim*c;
      const cap = divider(face,x)-.022-.013*distance*distance;
      const blend = clamp(1-abs(cap-target)/.046);
      const outside = Math.max(-1.098,Math.min(cap,target)-.0115*blend*blend);
      // A high, tightly pressed smile can run into the cheek ceiling.
      // Keep the seal tangent and ease towards the limit over the roll.
      // Capping the whole section also flattens the first row at contact.
      let t = r;
      if (target > outside && outside > inner && curve > .74) {
        const excess = target-outside;
        t += smooth(.74,.98,curve)*r*(1-r)*excess / (outside-inner+r*excess);
      }
      this.y[k] = mix(inner,outside,t);
      this.z[k] = .014 + bulb*volume + hook*curl[j];
    }
  }
}

/** Three opaque blind cavities. Recess depth tapers to zero at contact
 * so the lining cannot cut through the lips during a consonant. */
export function addFeatures(mesh: Surface, shell: Husk) {
  eyes(mesh,shell,-1);
  eyes(mesh,shell,1);
  const point = new Vector3();
  const lining = 3;
  const chart = new LipChart();
  const {x,y,z} = chart;
  mesh.patch('mouth interior',2*n,lining,Paint.Void,(pose,put) => {
    chart.sample(pose,shell);
    for (let i=0; i<=2*n; i++) {
      const hi = (3*n+i)%ring, lo = 3*n-i;
      const depth = Math.min(.20,(y[hi]-y[lo])*.82);
      for (let j=0; j<=lining; j++) {
        const v = j/lining, falloff = sin(PI*v);
        shell.point(point,pose,mix(x[lo],x[hi],v),mix(y[lo],y[hi],v),mix(z[lo],z[hi],v)-depth*falloff,true);
        put(i,j,point.x,point.y,point.z,i/(2*n),v,1,falloff);
      }
    }
  });
  mesh.patch('lips',ring,steps,Paint.Lip,(pose,put) => {
    for (let j=0; j<=steps; j++) {
      for (let i=0; i<=ring; i++) {
        const column=i%ring, k=j*ring+column;
        shell.point(point,pose,x[k],y[k],z[k],true);
        put(i,j,point.x,point.y,point.z,i/ring,across[j].r,1,chart.hook[column],around[column].c);
      }
    }
  });
  mesh.patch('mouth surround',ring,loops,Paint.Coir,(pose,put) => {
    for (let i=0; i<=ring; i++) {
      const edge = steps*ring+i%ring, s = around[i%ring].s;
      for (let j=0; j<=loops; j++) {
        const a = j/loops, r = .28*a+.72*a*a, k=edge+j*ring;
        const dx = x[k]-x[edge], dy = y[k]-y[edge];
        const dist = sqrt(dx*dx+dy*dy);
        const bevel = .025*sin(PI*clamp(dist/.11))*s*s;
        shell.point(point,pose,x[k],y[k],(1-r)*(bevel+z[edge]*(1-smooth(0,.076,dist))));
        const light = mix(.31,1,smooth(0,.105,dist));
        put(i,j,point.x,point.y,point.z,x[k],y[k],mix(light,1,r));
      }
    }
  });
}
