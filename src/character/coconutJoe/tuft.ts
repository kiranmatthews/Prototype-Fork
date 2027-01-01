import { Vector3 } from 'three';
import { clamp, mix, smooth } from './controls';
import { Husk } from './husk';
import { Paint, Surface, type Deformation, type Put } from './surface';

const {PI, sin, cos, sqrt} = Math;
const TAU = 2*PI;
const KNOT = 1.228;

function addBrows(mesh: Surface, husk: Husk) {
  for (const sign of [-1,1]) {
    const name = sign>0 ? 'left brow' : 'right brow';
    const frames = 24, slices = 12;
    const centers = Array.from({length:frames+1},() => new Vector3());
    const along = new Vector3(), outward = new Vector3(), up = new Vector3(), point = new Vector3();
    mesh.patch(name, slices, frames, Paint.Brow, (pose,put) => {
      const f = pose.face, side = sign>0 ? f.left : f.right;
      for(let j=0; j<=frames; j++) {
        const t = .5-.5*cos(PI*j/frames);
        const u = sign*(.144 - .05*f.knit + .84*t + .017*side.lookX);
        const v = .728 + .14*sin(t*PI) - .266*t*t
          + mix(.111*side.inner,.189*side.outer,smooth(0,1,t))
          + .035*side.wide - .07*side.down*(1-t) + .025*side.lookY;
        husk.point(centers[j],pose,u,v,.027*(1-smooth(.57,1,t))+.005);
      }
      for(let j=0; j<=frames; j++) {
        const t = .5-.5*cos(PI*j/frames);
        const center = centers[j];
        along.subVectors(centers[Math.min(frames,j+1)],centers[Math.max(0,j-1)]).normalize();
        up.crossVectors(center,along).normalize().multiplyScalar(sign);
        outward.crossVectors(along,up).multiplyScalar(sign);
        const front = clamp(t/.142);
        const size = .137*sqrt(front*(2-front)*(1-t**11))*(1-.19*t)*(1-.78*t**3.5);
        for (let i=0; i<=slices; i++) {
          const angle = TAU*i/slices;
          point.copy(center).addScaledVector(outward,size*.89*cos(angle)).addScaledVector(up,size*sin(angle)*(1-.10*side.wide)*(1-pose.squash));
          put(i,j,point.x,point.y,point.z,i/slices,t,.93+.07*sin(angle),sin(angle),sign);
        }
      }
    }, sign>0);
  }
}

/** Cubic centreline with a tapering elliptical cross section. Coir grain
 * goes along each lock. Bend is weighted to the ends, never to the pin. */
function lock(mesh: Surface, index: number, angle: number, dr: number, dy: number, a: number, b: number,
  c: number, d: number, radius: number, depth: number, left: number, right: number, tip: number) {
  const steps = 22, slices = 10;
  const sx = sin(angle), sz = cos(angle), start = .067, y0 = 1.156;
  const curve = (u: number,v: number,t: number, end: number) =>
    3*(1-t)*(1-t)*t*u + 3*(1-t)*t*t*v + t*t*t*end;
  const speed = (u: number,v: number,t: number,end: number) =>
    (1-t)*(1-t)*u + 2*t*(1-t)*(v-u) + t*t*(end-v);
  const frame = Array.from({length:steps+1}, (_,j) => {
    const t = j/steps, reach = speed(a,c,t,dr), rise = speed(b,d,t,dy);
    const r = start+curve(a,c,t,dr), y = y0+curve(b,d,t,dy);
    const w = radius * (1-t**1.95)**.98 * (.66+.47*sin(PI*t));
    // Orthonormal frame along a swept lock. The height vector stays in
    // the radial plane. Bank the breadth along the transverse tangent.
    const s = curve(left,right,t,tip), across = speed(left,right,t,tip);
    const along = Math.hypot(reach,rise), length = Math.hypot(along,across);
    const h = w/along, bank = -depth*h*across/length;
    const factor = t*t*(1+.15*sin(index*12));
    const points = Array.from({length:slices+1},(_,i)=>{
      const q = TAU*i/slices;
      const radial = r - rise*h*cos(q) + bank*reach*sin(q);
      const side = s+w*depth*along/length*sin(q);
      const x = radial*sx+side*sz, z = radial*sz-side*sx;
      const height = y+reach*h*cos(q)+bank*rise*sin(q);
      // Loose ends can slide independently. In a hard bend a pair
      // touching at the same point must move together, even if that
      // point lies further down the shorter of the two curves.
      const distance = sqrt(.811*(x*x+z*z)+(height-1.125)**2);
      const shared = 0.88*smooth(0.19,1.31,distance);
      return {x, y:height, z, flex:(height-1.04)*.94, delta:shared-factor, normal:cos(q)};
    });
    return {t,factor,points};
  });
  mesh.patch('plume '+index,slices,steps,Paint.Hair,(pose,put) => {
    const load = 0.78*smooth(0.12,0.3,Math.hypot(pose.sway,pose.bend));
    for (let j=0; j<=steps; j++) {
      const {t,factor,points} = frame[j];
      for (let i=0; i<=slices; i++) {
        const {x,y,z,flex,delta,normal} = points[i];
        const weight = factor + load*delta;
        const fx = pose.sway*weight;
        const fz = pose.bend*weight;
        const extension = pose.spring*weight;
        put(i,j,x+fx*flex+extension*x*.24,
          y - pose.squash + pose.face.knotLift*(1-.976*t) + extension*.42 - (fx*x+fz*z)*.58,
          z+fz*flex, i/slices,t,(.62+.38*smooth(.02,.48,t))*(index<2?.74:1),normal,index*.216);
      }
    }
  },true);
}

function tie(mesh: Surface) {
  const point = new Vector3();
  function mount(pose: Deformation,x: number,y: number,z: number) {
    point.set(x, y-pose.squash+pose.face.knotLift, z);
    return point;
  }
  // Both turns of rope and the pin ride the same anchor. Construct
  // their profiles once. Only the height changes during a performance.
  function pinned(name:string, cols:number, rows:number, ink:Paint, build:(put:Put)=>void) {
    const heights = new Float64Array((cols+1)*(rows+1));
    let built = false;
    const first = mesh.patch(name,cols,rows,ink,(pose,put)=>{
      if (!built) {
        built = true;
        build((i,j,x,y,z,u,v,light,detail,accent)=>{
          heights[i+j*(cols+1)] = y;
          put(i,j,x,y,z,u,v,light,detail,accent);
        });
      }
      const buffer = mesh.geometry.attributes.position.array;
      for (let i=0; i<heights.length; i++) {
        buffer[3*(first+i)+1] = heights[i]-pose.squash+pose.face.knotLift;
      }
    });
  }
  // Spun fibres draw the husk into the centre of the knot. Both caps
  // are buried, keeping the assembly continuous in low side views.
  const stalk = [[0,.91],[.303,.939],[.248,1.014],[.204,1.066],[.198,1.16],[.178,1.237],[0,1.247]];
  mesh.patch('gather',24,stalk.length-1,Paint.Hair,(pose,put) => {
    for (let j=0; j<stalk.length; j++) {
      const [radius,y] = stalk[j];
      for (let i=0; i<=24; i++) {
        const u = i/24, angle = u*TAU;
        const p = mount(pose,radius*sin(angle),y-pose.face.knotLift*(1-smooth(.942,1.17,y)),radius*cos(angle));
        put(i,j,p.x,p.y,p.z,u,j/6,.74,0,-1);
      }
    }
  });
  // The pair of twisted ropes embraces the root. The ivory pin slips
  // through the bundle at their middle, behind the front strands.
  for (const upper of [false,true]) {
    const n = 90, m = 13;
    pinned(upper ? 'upper rope' : 'lower rope',n,m,Paint.Twist,put => {
      for(let i=0; i<=n; i++) {
        const a = TAU*i/n, sy = upper ? 1 : -1;
        for(let j=0; j<=m; j++) {
          const b = TAU*j/m;
          const twist = 10*a - 2*b + sy*1.9;
          const strand = 1-.041*(1-cos(twist))**2;
          const radius = .238 + (.084+.012*sin(3*a+sy*.53))*strand*cos(b);
          const x = radius*sin(a), z = radius*cos(a);
          const y = KNOT + sy*.065 + .091*strand*sin(b) + .009*x + .01*sy*sin(a+.23)*sin(a);
          put(i,j,x,y,z,i/n,j/m,1,cos(twist),sy);
        }
      }
    });
  }
  // Station profiles give one continuous dog-bone silhouette with a
  // small cleft between the lobes, including on the reverse side.
  // Centreline, half-height, depth and the X of the outer edge.
  // The lobes curl back in towards a saddle at the centre of each end.
  const sections = [
    [0,.052,.057,0],[.257,.054,.057,.257],[.333,.061,.066,.333],
    [.4,.073,.077,.398],[.432,.086,.084,.427],[.451,.11,.093,.452],
    [.470,.140,.102,.472],[.495,.164,.109,.492],[.52,.18,.113,.524],
    [.543,.185,.115,.561],[.562,.18,.113,.6],[.579,.163,.105,.63],
    [.591,.139,.096,.654],[.601,.110,.083,.671],[.607,.081,.067,.669],
    [.610,.048,.046,.653],[.611,.023,.025,.626],[.6118,.010,.012,.614],
    [.612,0,0,.612],
  ];
  const half = sections.length-1, slices = 20;
  pinned('pin',slices,half*2,Paint.Bone,put => {
    for(let j=0; j<=2*half; j++) {
      const [length,h,d,edge] = sections[Math.abs(j-half)];
      for(let i=0;i<=slices;i++) {
        const a = TAU*i/slices;
        const x = 1.105*Math.sign(j-half)*mix(length,edge,cos(a)**2);
        const y = KNOT + .009*x + .007*sin(7*x)*smooth(.32,.55,length) + h*cos(a), z = d*sin(a)-.01;
        put(i,j,x,y,z,x,i/slices,.45+.55*smooth(.24,.43,length),cos(a),h*cos(a));
      }
    }
  });
}

// The broken contour is a second layer of short swept husk fibres.
// Each root follows the shell it grows out of, including during squash.
function wisp(mesh:Surface,husk:Husk,k:number,side:number,
  start:number, lat:number, sweep:number, span:number, width:number, lift:number) {
  const n = 7, m = 5;
  const point = new Vector3();
  // Each fibre grows across the sphere from a buried base. Keep
  // the curl from becoming a ridge along the longitude of a seam.
  // Stop following the shell's meridians as the tip lifts free.
  // Carry the fibres at the root down the taper of the same blade.
  const chart = Array.from({length:n+1},(_,j)=>{
    const t = j/n, a = sin(.5*PI*t)+.027*sin(PI*t);
    const along = .30*t+.70*a;
    const u = side*(start+sweep*along);
    const v = lat-span*(.78*t+.22*t*t);
    const w = .745*width*(1-t**1.58);
    const height = -.073*(1-smooth(.029,.612,t)) + .69*lift*t**2.52;
    return Array.from({length:m+1},(_,i)=>{
      const q = TAU*i/m;
      return {lon:u+sin(q)*w/cos(v), v, radius:1+height + w*.29*cos(q)};
    });
  });
  mesh.patch('coir tip '+k,m,n,Paint.Tuft,(pose,put) => {
    for(let j=0; j<=n; j++) {
      for (let i=0; i<=m; i++) {
        const {lon, v, radius} = chart[j][i];
        husk.point(point,pose,lon,v);
        point.multiplyScalar(radius);
        put(i,j,point.x,point.y,point.z,lon,v,1,i/m,j/n);
      }
    }
  },true);
}

export function addTuft(mesh: Surface,husk: Husk) {
  addBrows(mesh,husk);
  tie(mesh);
  // Azimuth, tip and two Bezier handles in the lock's radial plane,
  // thickness, breadth, then two transverse handles and the tip.
  const locks = [
    [-2.718,.504,1.089,.011,.681,.256,1.221,.088,1.27, -.068,-.16,.08],
    [2.897,.889,1.146,-.115,.719,.415,1.19,.116,1.144, .012,.099,-.069],
    [-1.378,.799,.339,.121,.448,.686,.717,.092,1.21, -.062,.012,.04],
    [2.816,.896,.545,.075,.715,.68,.972,.154,1.21, .035,.10,-.069],
    [1.218,.733,.318,.047,.431,.681,.709,.091,1.23, -.043,.042,.069],
    [-1.903,1.129,.451,.045,.634,.866,.976,.148,1.34, -.142,-.07,-.03],
    [1.967,1.228,.123,.176,.607,1.289,.924,.157,1.22, -.068,.063,.021],
    [-1.176,.903,.908,.014,.697,.479,1.217,.146,1.23, .052,-.161,.039],
    [-2.362,.849,.712,.056,.691,.619,1.012,.123,1.29, .017,-.197,.146],
    [-1.034,1.165,.205,-.049,.737,.871,.927,.142,1.32, .142,-.01,.077],
    [1.071,.991,.428,.068,.616,.824,.914,.136,1.22, -.032,.009,-.082],
    [.896,1.136,.785,-.085,.612,.644,1.35,.164,1.19, -.24,.033,.115],
  ];
  locks.forEach(([angle,r,y,a,b,c,d,w,h,l,m,t],i) => lock(mesh,i,angle,r,y,a,b,c,d,w,h,l,m,t));
  // Short, fanned temple strokes, then progressively longer curls
  // on the flanks. The same outline breaks differently on either side.
  const fibres = [
    [.76,1.34,.55,.544,.116,.082],
    [.915,1.15,.47,.61,.181,.076],
    [.92,.942,.425,.714,.14,.075],
    [1.16,.857,.39,.912,.156,.069],
    [1.28,.498,.34,.846,.138,.062],
    [1.22,1.316,.43,.617,.154,.083],
    [1.476,1.175,.47,.71,.194,.077],
    [1.53,.912,.42,.848,.151,.081],
    [1.68,.674,.56,.925,.176,.064],
    [1.76,.446,.36,.903,.141,.062],
    [2.12,1.21,.49,.72,.164,.066],
    [2.29,.96,.50,.83,.186,.078],
    [2.24,.77,.45,.89,.152,.057],
    [2.57,.67,.26,.99,.149,.059],
    [1.19,.591,.267,.48,.116,.089],
    [1.62,.268,.225,.52,.091,.063],
  ];
  fibres.forEach(([u,v,dx,dy,w,h], i)=>{
    for (const side of [1,-1]) {
      const k = i*2 + (side<0?1:0);
      wisp(mesh,husk,k,side,u+.044*sin(k*2.39),v+.054*cos(k*1.71),
        dx+.061*sin(k*2.13),dy+.055*cos(k*2.72),w,h);
    }
  });
}
