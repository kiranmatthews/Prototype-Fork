// Sea caves. Broad colour planes and daylight openings, all off the riding
// surfaces. The ceiling rises from the head of the sluice to the broken masts.
import { Body, C, shade } from './dockyard.mjs';
import { hash, pick } from '../ripcord-river-greybox/kit.mjs';

const dark = '#19334a', cold = '#224158', blue = '#336074';
const foam = '#b5f4e8';

// Build the folded wall a band at a time. The first and last columns
// give the actual edges, even where a face cuts across the bay at an angle.
function band(b, a, z, tones, i) {
  for (let j=1; j<a.length; j++) {
    const ink = i<=2 && j<=3 ? null : tones[j-1];
    if (ink) b.quad(a[j-1],a[j],z[j],z[j-1],shade(ink,.24*hash(i,j)-.12));
  }
}

function fall(b,x,z,w,h) {
  for (let i=0;i<9;i++) {
    const u = x + w*(i/9-.5), d=1.3*hash(x,i);
    const q = u + w*(.084+hash(z,i)*.046);
    const color = pick(['#55b7bd','#45a5b6','#7cdbd9','#3095ac'],x,i);
    b.quad([u,-4,z+2+d],[q,-4,z+2+d],[q,h,z+d],[u,h,z+d],color);
    const y= h*(.21+.72*hash(i,x));
    b.add([[u,-3.83,z+2.2+d],[q,-3.83,z+2.21+d],[q,y,z+2.17+d-2*y/h]],[0,1,2],foam);
    b.drum([u,-4.2,z+d+1.6],w*.18,.3,1.55+w*.15*hash(i,z),6,i%2?foam:C.foam);
  }
  for (const [i,r] of [1.28,1.11,1,.87].entries()) {
    b.drum([x,-4.15+i*.08,z+1], w*r,w*r,.06,10,[C.water,'#48b8b8','#62dace',foam][i]);
  }
}

function stack(b,x,z,w,base,h,k=0) {
  const a = hash(x,k), lift = base+h*.47, x1=x+(.5-a)*w*.65;
  b.drum([x,base,z],w,.66*w,lift-base,6,blue,{turn:a*2,dx:x1-x});
  b.drum([x1,lift-.04,z],.67*w,.37*w,base+h-lift,6,shade(cold,.19*a),{turn:a*2,dx:(.6-a)*w*.37});
  if (base< -4 && lift>0) b.drum([x,-4.12,z],1.15*w,1.27*w,.08,8,'#38a9a7',{turn:a});
}

function throat(d) {
  const b = new Body('Powder bridge · headland');
  // The two chambers share this partition. The pass under the bell
  // frames the bridge, with open clearance above the jump for the cables.
  b.box([-166,60,-365],[218,66,35],0,blue,{taper:1.03});
  b.box([-211,7,-362],[126,56,35],0,cold);
  b.box([-102,7,-356],[20,56,28],0,cold);
  stack(b,-169,-342,20,-10,72);
  stack(b,-99,-344,12,-12,66);
  stack(b,-105,-353,7,-12,50);
  b.box([-219,30,-404],[69,96,110],0,dark);
  b.box([-152,84,-415],[196,68,100],0,dark);
  b.box([-128,28,-456],[144,94,28],0,cold);
  b.box([-54,21,-409],[9,90,119],0,dark);
  for (const [x,z,r,h] of [[-163,-408,13,73],[-140,-441,19,72],[-124,-432,10,54],
    [-82,-442,19,71],[-63,-426,16,80],[-70,-450,26,46],[-59,-410,5,48]])
    stack(b,x,z,r,-11,h);
  for(let i=0;i<15;i++){
    const r=hash(i,110),x=-146+6.1*i;
    b.drum([x,21-r*11,-427+r*8],.48,3+r*5,31+r*12,5,dark,{dx:r*6});
  }
  fall(b,-102,-433,12.1,52);
  d.body(b,{doubleSided:true,castShadow:false});
}

function easternBay(d) {
  const b=new Body('Lantern lagoon · the great roof');
  // Top of the cave in cross section. The slot behind the canted foremast
  // is daylight on the sea side. Leave a clear channel over the gun road.
  let prev;
  for(const [i,[z,x,y,width]] of [
    [-230,-15,29,117],[-255,-14,28,109],[-281,-8,35,95],[-312,3,52,78],
    [-340,8,58,93],[-369,9,72,105],[-409,27,103,135],[-443,31,119,164],
    [-486,38,138,188],[-515,40,153,193],[-573,52,157,226],[-620,59,139,238],
  ].entries()) {
    const q=[[-1.12,-.34],[-.98,.23],[-1,.66],[-.73,.89],[-.23,.98],[.19,1.04],
      [.68,.88],[1,.7],[.89,.29],[1,-.4]].map(([l,h],j)=> {
        const wander=hash(i,j,18)-.5, u=x+l*width+11*wander;
        return [l<-.85 && z>-445 ? (z>=-255 ? -107 : -54) : u,y*h+11*wander,z+17*(hash(j,19,i)-.5)];
      });
    // The wreck breaks out of the east wall. Continue the high ceiling
    // but leave its foot open between the last two buttresses. Filling
    // the opening puts solid rock between the gun ports and the flying jib.
    if (prev) band(b,prev,q,[cold,blue,cold,dark,'#173449',cold,blue,'#38697a',i===10 ? null : '#2c5668'],i);
    prev=q;
  }
  // A dark return behind the mainmast and a bright slit behind the fore.
  b.box([198,57,-631],[277,203,23],0,cold);
  b.box([-138,53,-630],[211,212,24],0,dark);
  for(const x of [-47,91,118,163,201])stack(b,x,-615,18+hash(x)*29,-15,113+hash(x,80)*61);
  const wet = new Body('Lantern lagoon · skylight');
  // Break up the daylight edge behind the hoist. Leave a dark patch
  // behind the perch, with open water in the direction of the fallen mast.
  for (const [x,z,w,h] of [[328,-615,18,92], [307,-611,13,36], [339,-624,13,57],
    [323,-602,8,51], [277,-606,16,85], [263,-607,12,41]]) stack(b,x,z,w,-10,h);
  fall(wet,331,-597,6,72);
  fall(wet,89,-587,31,115);
  fall(wet,72,-586,9,93);
  fall(wet,-45,-585,21,122);
  for (const [x,z,w,h] of [[-89,-493,15,94],[-85,-461,14,124],[-52,-390,11,79],
    [-51,-352,11,74],[-51,-314,11,48],[72,-307,18,62],[77,-345,16,59],
    [119,-379,33,88],[99,-432,21,102],[132,-474,31,116],[177,-459,23,85]]) {
    stack(b,x,z,w,-12,h);
    for (let i=0;i<4;i++){
      const r=hash(x,i);
      stack(b,x-Math.sign(x)*w*(x<0 ? .15+.22*r : .42+.45*r),z+13-11*i,w*(.19+.36*hash(i,z)),-9,h*(.21+.19*r),i);
    }
  }
  fall(wet,75,-380,14,76);
  fall(wet,-46,-393,16,92);
  for(const [x,y,z,w,h] of [[-40,40,-277,30,19],[52,53,-332,48,26],[-39,66,-348,22,31],
    [92,102,-409,66,35],[19,142,-470,137,19],[-35,122,-449,61,57],[144,123,-495,38,62]]) {
    for (let i=0;i<11;i++){
      const f=i/10, u=x+w*(f-.5),v=z+18*(hash(i,z)-.5), r=hash(x,i);
      const height=h*(.38+.93*r), bottom=Math.max(y-height,Math.abs(u)<18?22:14);
      b.drum([u,bottom,v],.47,w*(.063+.095*r),y+16-bottom,6,
        pick([blue,dark,cold,'#102940'],i,z),{dx:4.4*(r-.5),turn:1.9*r});
    }
  }
  d.body(b,{doubleSided:true,castShadow:false});
  d.body(wet,{doubleSided:true,castShadow:false});
}

export function caves(d) {
  d.scene(31, 'The hidden lagoon');
  throat(d);
  easternBay(d);
}
