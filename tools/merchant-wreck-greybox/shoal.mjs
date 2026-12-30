// Tide-cut shelves. The same surveyed contour carries the player's feet,
// the grind edges, the undercut and the pale high-water line.
import { Body, C, range, shade } from './dockyard.mjs';
import { hash } from '../ripcord-river-greybox/kit.mjs';

export const sand = '#f4d599', chalk = '#ced5bc', stone = '#8da597', wet = '#40536a';
export const tide = -4.32;

export function shelf(d, name, a, b, y, w, u = 0, color = sand, approach = []) {
  const mid = (a+b)*.5, half = w*.5, h = .58, stations = range(a,b,3.2);
  // Keep each takeoff square to the local tangent. For a fork the
  // incoming edge can have an angled landing on one side.
  const side = e => stations.map((s,i) => {
    const end = i === 0 || i === stations.length-1;
    return [e*(half + (end ? -.27 : .12 + hash(a,i,e)*.94)), mid-s];
  });
  const pts = [...side(-1), ...side(1).reverse()];
  for (const [x,s] of approach) pts.push([x-u,mid-s]);
  const floor=d.put('platform',name,d.point(mid,u,y-h/2),{s:[w,h,b-a],pts,color,tex:'solid'});
  const strata = new Body(name + ' · wave cut');
  // Split the skirts along the route so the faces do not chord across
  // a bend. Nothing extends onto the playable surface.
  const bands = [[-.12,y-h+.02],[.25,y-h-.24],[.48,y-h-.35],
    [.72,Math.max(y-3.1,-3.5)],[.39,-3.77],[-.48,-4.16],[-.68,-6.5]];
  const tints = [shade(color,-.19),chalk,'#647a79',wet,'#396d72','#245763'];
  for (let j=1;j<bands.length;j++) {
    const rim = k => pts.map(([x,z],i) => {
      const [inset,high]=bands[k], depth=high + (k>=3 ? .37*(hash(i,a)-.5) : 0);
      return [u+x-Math.sign(x)*inset,depth,z-mid-Math.sign(z)*Math.max(0,inset)*.41];
    });
    const lo = rim(j), hi = rim(j-1);
    for (let i=0;i<lo.length;i++) {
      const t=(i+1)%lo.length;
      strata.quad(lo[i],hi[i],hi[t],lo[t],shade(tints[j-1],(hash(a,i,j)-.5)*.17));
    }
  }
  d.body(strata,{doubleSided:true});
  return floor;
}

// Fallen spar, banded at both ends and wedged in the cliff. Let the
// silhouette of each hanging timber point to the next piece of wreckage.
export function spar(d, name, a, b, diameter, ash = C.oak) {
  const beam = new Body(name);
  const [x,y,z]=d.point(...a), [i,j,k]=d.point(...b);
  const length=Math.hypot(i-x,j-y,k-z);
  const roll=Math.atan2(j-y,Math.hypot(i-x,k-z))*180/Math.PI;
  const yaw=Math.atan2(z-k,i-x)*180/Math.PI;
  const cut=(t,size,r,tint)=>beam.box([x+(i-x)*t,y+(j-y)*t,z+(k-z)*t],[size,r,r],yaw,tint,{roll});
  cut(.5,length,diameter,ash);
  for(const t of [.07,.11,.74,.78,.815,.955]) cut(t,.18,diameter+.12,C.tar);
  cut(.91,.43,diameter+.16,C.flag);
  d.body(beam);
}

// Low faceted outcrops shape the channel. Their
// collision is the flat-face wall the player reads on the approach.
export function spur(d,name,a,b,u,w,y,h) {
  d.wall(name,a,b,y-.04,h+.04,w,u,stone);
  const cut=new Body(name+' · seams');
  for(const [t,r,ink] of [[.04,.24,wet],[.58,.13,'#657368'],[.88,.22,'#abc4a1']])
    d.block(cut,a-.023,b+.023,u,w+.06,y+h*t,Math.min(y+h,y+h*t+r),ink);
  d.body(cut);
}
