// Read the salvage target at the far end of the bay. Keep the loose ends,
// spars and the torn silhouette clear of the arc through the gun port.
import { Body, C, lerp } from './dockyard.mjs';
import { hash } from '../ripcord-river-greybox/kit.mjs';

const night = '#141c32', sun = '#fff0bf', blood = '#cd3536';

// The black sail carries the stolen Crown. This signal is repeated over
// the broken gun port in the same gold as the tally-house seal.
function colours(b,x,y,z,r) {
  const at = (u,h,d=0) => [x+u*r,y+h*r,z+d*r];
  const bar = (u,h,w,l,col,roll=0,d=0) => b.box(at(u,h,d),[w*r,l*r,.012*r],0,col,{roll});
  for (const e of [-1,1]) {
    bar(0,-.61,1.83,.086,sun,e*22);
    for (const k of [-1,1]) for (const j of [-1,1])
      bar(k*.84,-.61+e*k*.34+j*.052,.111,.111,sun,45);
  }
  const points=[[-.65,.22],[-.53,.61],[-.29,.76],[.29,.76],[.53,.61],[.65,.22],
    [.61,-.12],[.28,-.23],[-.28,-.23],[-.61,-.12]];
  for(let i=0;i<points.length;i++) b.add([at(0,.27,.02),at(...points[i],.02),
    at(...points[(i+1)%points.length],.02)],[0,2,1],sun);
  for (const e of [-1,1]) {
    bar(e*.275,.22,.32,.26,night,e*15,.051);
    bar(e*.205,-.302,.148,.26,sun,0,.03);
    bar(e*.27,.897,.51,.18,C.brass,23*e,.04);
  }
  bar(0,-.31,.142,.254,sun,0,.03);
  bar(0,-.064,.145,.145,night,45,.051);
  bar(0,.97,.22,.22,C.brass,45,.04);
}

// A frayed bottom edge. The tops are held to an actual yard, even on
// the snapped mast. Split the canvas at the rip and leave daylight.
function sail(b,x,z,low,high,w,black=false) {
  const y=high-low;
  const n=16;
  const paint=i=>black ? night : [1,13].includes(i) ? blood : i%3===0 ? '#e2c79d' : sun;
  const pt=(i,q) => {
    const f=i/n-.5;
    return [x+w*f*(1.09-.17*q),low+q*y,z+1+w*.086*(1-q)*(1-2.1*f*f)];
  };
  b.box([x,high,z],[w*1.14,1.16,1.4],0,C.hull);
  for(let i=0;i<n;i++) {
    const edge = i===2 || i===13;
    const notch = edge ? .48 : .06*hash(x,i);
    const rag = edge ? notch+.24 : -.14*hash(31,x,i);
    b.quad(pt(i,rag),pt(i+1,notch),pt(i+1,1),pt(i,1),paint(i));
  }
  if (black) colours(b,x,low+y*.51,z+w*.094+1.65,Math.min(w*.24,y*.444));
}

export function wreck(d,beam) {
  for(const [i,[x,base,rise,w,lean]] of [[-32,18,64,46,21],[26,20,100,73,9],
    [94,16,73,48,-16],[176,16,50,64,-44],[303,16,91,86,-12],[411,22,74,66,16]].entries()){
    const z=-517,top=base+rise;
    const b=new Body('Crown · '+['Fore','Main','Mizzen','Broken','After','Stern'][i]+' mast');
    const full=i===1 || i===4;
    b.drum([x,base-3,z],1.85,.83,rise+3,8,C.oak);
    b.drum([x,base+rise*.66,z],2,4.44,3,8,C.hull);
    b.drum([x,base+rise*.66+3,z],4.6,4.6,.93,8,C.brass);
    if (i!==3) sail(b,x,z,base+rise*.205,base+rise*.632,w,i===1);
    else b.box([x,base+rise*.54,z],[w*.69,1.7,2],0,C.oak,{roll:-17});
    if (i!==3) sail(b,x,z,base+rise*.711,base+rise*.889,w*.53);
    b.add([[x,top,z],[x,top-7,z],[x+w*.49,top-7.5,z-.5],[x+w*.31,top-4,z],
      [x+w*.58,top-1.56,z]],[0,1,3,3,1,2,3,4,0],blood);
    for(const e of [-1,1]) {
      // Fan the standing rigging out to the rail. Climbing lines in the
      // playable foreground always have the game's thick, braided profile.
      const cleat=(t,side)=>[x+e*w*(lerp(.43+.18*side,.025+.048*side,t)),
        base+rise*.91*t,z-(side*1.61+2)];
      beam(b,[x+w*e*.57,base+rise*.63,z],[x,top,z],.34,night);
      for (let k=0;k<=3;k++)beam(b,cleat(0,k/3),cleat(1,k/3),.34,C.tar);
      for (let j=1;j<=(full?16:11);j++) {
        const t=j/(full?18:13);
        beam(b,cleat(t,0),cleat(t,1),.31,C.hull);
      }
    }
    b.turn(lean,[0,0,1],[x,base,z]);
    d.body(b,{doubleSided:true});
  }
  // Broken bowsprit, three unequal stays and the caved-in stem.
  const b=new Body('Crown · broken bow');
  for(const [y,h,col] of [[-5,8,C.hull],[3,1.25,C.brass],[4.25,11,C.oak],[15.25,2.3,C.hull]]){
    const a=-65-y*.7;
    b.prism([[a,-515],[-53,-511],[-43,-542],[a-4,-528]],y,y+h,col,{dx:-.7*h});
  }
  beam(b,[-54,14,-521],[-107,37,-516],2.35,C.oak);
  for (const [x,y] of [[-106,36],[-94,31],[-82,25]]) beam(b,[x,y,-516],[-54,76,-517],.42,night);
  beam(b,[-54,76,-517],[10,117,-517],.49,night);
  beam(b,[10,117,-517],[114,85,-517],.48,night);
  beam(b,[12,115,-518],[99,34,-523],.43,night);
  beam(b,[-48,76,-518],[20,34,-523],.38,C.iron);
  d.body(b,{doubleSided:true});
}
