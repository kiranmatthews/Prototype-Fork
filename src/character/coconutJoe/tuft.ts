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
        const v = .715 + .155*sin(t*PI) - .266*t*t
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
          point.copy(center).addScaledVector(outward,size*.89*cos(angle)).addScaledVector(up,size*sin(angle)*(1-.10*side.wide));
          put(i,j,point.x,point.y,point.z,i/slices,t,.93+.07*sin(angle),sin(angle),sign);
        }
      }
    }, sign>0);
  }
}

/** Cubic centreline with a tapering elliptical cross section. Coir grain
 * goes along each lock. Bend is weighted to the ends, never to the pin. */
function lock(mesh: Surface, index: number, angle: number, dr: number, dy: number, a: number, b: number,
  c: number, d: number, radius: number, depth: number, y0: number, start=.067) {
  const steps = 22, slices = 10;
  const sx = sin(angle), sz = cos(angle), lockDepth = depth;
  const curve = (u: number,v: number,t: number, end: number) =>
    3*(1-t)*(1-t)*t*u + 3*(1-t)*t*t*v + t*t*t*end;
  const speed = (u: number,v: number,t: number,end: number) =>
    (1-t)*(1-t)*u + 2*t*(1-t)*(v-u) + t*t*(end-v);
  const frame = Array.from({length:steps+1}, (_,j) => {
    const t = j/steps, reach = speed(a,c,t,dr), rise = speed(b,d,t,dy);
    const r = start+curve(a,c,t,dr), y = y0+curve(b,d,t,dy);
    const w = radius * (1-t**1.95)**.98 * (.66+.47*sin(PI*t));
    const h = w/Math.hypot(reach,rise);
    return {r,y,width:w*lockDepth, lift:reach*h, slope:-rise*h,
      factor:t*t*(1+.15*sin(index*12))};
  });
  mesh.patch('plume '+index,slices,steps,Paint.Hair,(pose,put) => {
    for (let j=0; j<=steps; j++) {
      const t = j/steps, k = frame[j];
      const fx = pose.sway*k.factor;
      const fz = pose.bend*k.factor;
      const extension = pose.spring*k.factor;
      for (let i=0; i<=slices; i++) {
        const q = TAU*i/slices;
        const r = k.r+k.slope*cos(q);
        const side = k.width*sin(q);
        const x = r*sx+side*sz, y = k.y+k.lift*cos(q), z = r*sz-side*sx;
        const flex = (y-1.04)*.94;
        put(i,j,x+fx*flex+extension*x*.24,
          y - pose.squash + pose.face.knotLift*(1-.976*t) + extension*.42 - (fx*x+fz*z)*.58,
          z+fz*flex, i/slices,t,.62+.38*smooth(.02,.48,t),cos(q),index*.216);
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
          const radius = .238 + .082*strand*cos(b);
          const x = radius*sin(a), z = radius*cos(a);
          const y = KNOT + sy*.070 + .087*strand*sin(b) + .009*x;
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
    [.591,.139,.096,.655],[.601,.104,.08,.668],[.607,.074,.063,.667],
    [.610,.043,.044,.645],[.611,.023,.025,.623],[.6118,.010,.012,.614],
    [.612,0,0,.612],
  ];
  const half = sections.length-1, slices = 20;
  pinned('pin',slices,half*2,Paint.Bone,put => {
    for(let j=0; j<=2*half; j++) {
      const [length,h,d,edge] = sections[Math.abs(j-half)];
      for(let i=0;i<=slices;i++) {
        const a = TAU*i/slices;
        const x = Math.sign(j-half)*(mix(length,edge,cos(a)**2));
        const y = KNOT + .009*x + h*cos(a), z = d*sin(a)-.01;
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
  const chart = Array.from({length:n+1},(_,j)=>{
    const t = j/n, a = sin(.5*PI*t)+.027*sin(PI*t);
    const u = side*(start+sweep*(.30*t+.70*a));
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
  // thickness and breadth. Short front curls frame the taller crown.
  const locks = [
    [-2.763,.717,1.045,.044,.857,.282,1.079,.100,1.19],
    [2.591,.780,1.044,.021,.833,.336,1.108,.111,1.17],
    [-1.477,.756,.165,.073,.461,.675,.728,.105,1.23],
    [2.816,.896,.545,.075,.715,.68,.972,.154,1.21],
    [1.381,.823,.241,.054,.459,.744,.693,.096,1.29],
    [-1.921,1.076,.079,.10,.611,1.087,.904,.147,1.38],
    [1.959,1.097,.076,.177,.634,1.117,.868,.159,1.38],
    [-1.069,.916,.787,.003,.668,.476,1.121,.16,1.27],
    [-2.374,.899,.625,.034,.674,.71,.988,.138,1.26],
    [-.978,1.045,.529,.068,.474,.695,.886,.134,1.22],
    [1.067,1.036,.496,.068,.523,.79,.874,.141,1.16],
    [.915,1.052,.766,-.064,.574,.502,1.177,.165,1.17],
  ];
  locks.forEach(([angle,r,y,a,b,c,d,w,h],i) => lock(mesh,i,angle,r,y,a,b,c,d,w,h,1.156));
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
  ];
  fibres.forEach(([u,v,dx,dy,w,h], i)=>{
    for (const side of [1,-1]) {
      const k = i*2 + (side<0?1:0);
      wisp(mesh,husk,k,side,u+.044*sin(k*2.39),v+.054*cos(k*1.71),
        dx+.061*sin(k*2.13),dy+.055*cos(k*2.72),w,h);
    }
  });
}
