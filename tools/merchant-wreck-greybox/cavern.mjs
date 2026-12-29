// Sea caves. Broad colour planes and daylight openings, all off the riding
// surfaces. The ceiling rises from the head of the sluice to the broken masts.
import { Body, C, lerp, shade } from './dockyard.mjs';
import { wet } from './shoal.mjs';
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
  // Sheltering rock divides the daylight strand, the chamber above the
  // bridge, the chute and the lagoon. Leave a complete sightline from the
  // bridge to the chock under the boulder and no view through to a sail.
  const b=new Body('Daylight ends here');
  b.box([-203,31,-389],[29,110,205],0,cold);
  b.box([-215,55,-488],[116,53,35],0,blue,{taper:1.14});
  b.box([-259,15,-487],[34,78,68],0,wet);
  // Looking back along the chute puts the lens on the near bank.
  // Keep it clear even when the player hugs the edge of the bridge.
  b.box([-193,12,-482],[42,88,36],0,cold);
  b.box([-190,70,-540],[173,33,126],0,dark,{taper:1.09});
  b.box([-187,12,-586],[169,94,25],0,cold);
  b.box([-264,9,-535],[28,110,83],0,cold);
  const mouths=[[-244,-500,7,52],[-213,-483,9,48],[-211,-495,10,38],
    [-207,-473,9,56],[-244,-479,7,33],[-254,-534,16,67],
    [-228,-565,20,85],[-202,-561,12,75],[-160,-564,16,70],
    [-142,-576,24,93],[-126,-547,9,64]];
  for(const [x,z,r,h] of mouths)stack(b,x,z,r,-12,h);
  for(let i=0;i<27;i++){
    const f=hash(i,411),x=-254+4.65*i,z=-556+hash(i,7)*20;
    const bottom=29+14*f;
    b.drum([x,bottom,z],.25,3.6+f*6.72,61-bottom,6,pick([cold,dark,blue],i,28),{dx:3*f,turn:2*f});
  }
  // The sea wall is solid all the way back, so no houses or distant
  // scenery intrude through the pocket of daylight behind the bridge.
  b.box([-117,36,-449],[18,129,294],0,dark);
  for (let j=0;j<12;j++){
    const z=-303-j*24;
    stack(b,-113+hash(j,22)*3,z,13+hash(j,74)*6,-11,87+hash(j,81)*34);
  }
  b.box([-151,35,-295],[64,20,89],0,cold);
  b.box([-114,36,-258],[112,20,60],0,cold);
  b.box([-86,31,-302],[81,105,37],0,cold);
  b.box([-82,63,-310],[82,84,99],0,dark);
  // Keep the wall beyond the rail until the player turns the corner.
  // Its short tooth on the right acts as the edge of the reveal.
  for(const [x,z,r,h] of [[-105,-291,14,81],[-86,-298,17,75],[-55,-294,13,71],
    [-46,-286,8,61],[-41,-288,5,62],[-36,-304,8,56],[-58,-322,15,82],
    [-175,-244,18,61],[-137,-215,31,58],[-189,-202,22,46]])stack(b,x,z,r,-10,h);
  for(let i=0;i<32;i++) {
    const u=hash(i,125),x=-150+3.58*i,y=14+hash(i,313)*9;
    b.drum([x,y,-282-u*3],.34,3.5+u*3.15,36-y,5,pick([dark,cold,blue],i,2),{dx:u*6});
  }
  d.body(b,{doubleSided:true,castShadow:false});
  const water=new Body('Behind the curtain');
  for (const q of [[-218,-489,6.3,37],[-235,-552,14.8,49],[-177,-562,19,56],
    [-101,-283,9.3,26],[-76,-282,8.1,33],[-56.5,-276.8,6.85,24]])
    fall(water,...q);
  d.body(water,{doubleSided:true,castShadow:false});
  for (const [x,y,z,r] of [[-241,31,-486,18],[-219,33,-485,18],[-214,35,-487,16],[-208,37,-479,14],
    [-226,32,-542,18],[-200,35,-548,22],[-161,39,-551,15],[-166,36,-552,14],
    [-112,28,-278,13],[-87,27,-280,12],[-63,32,-275,21],[-42,28,-280,18]])
    d.put('decor','Thirsty roots',[x,y,z],{dkind:'vines',rise:r,n:4});
}

// An elbow of solid limestone between the plunge pool and the sea.
// Each survey gives the inside bank, outside bank, and the soffit height.
// The south side bows out round the actual following camera at the turn.
// As the lens follows the rider under the last rib the horizon opens
// from waterline, to hull, to yards, to pennant. Nothing fades or cuts.
function keyhole(d) {
  const b=new Body('The sea tunnel');
  const rings=[
    [-72,-282,-73,-226,26], [-62,-279,-63,-225,22.4],
    [-53,-280,-52,-229,21.5], [-45,-277,-41,-228,20.1],
    [-38,-278,-28,-231,21.4], [-32,-276.8,-14,-229,20.6],
    [-25,-278,1,-232,19.9], [-20,-280,14,-242,21.3],
    [-16.6,-284,15,-258,20.8], [-14,-288,13,-272,20],
    [-12.8,-292,12.3,-281,19.3], [-12.6,-296,11.7,-290,19.8],
    [-12.3,-300,12.6,-296.6,18.9], [-12.8,-304,11.6,-302,18.7],
    [-12.25,-308.5,12.6,-307.6,18.1], [-17,-312,17.4,-311,23.8],
  ];
  const tints=['#215a66','#183e51','#113046','#19364c','#0e233a','#0b182b',
    '#101f32','#0c1c30','#15283e','#183449','#21495e','#153b51','#24606a'];
  let previous;
  for(const [i,[x,z,u,v,h]] of rings.entries()) {
    const distance=Math.hypot(u-x,v-z);
    const arch=[[0,-7],[.044,1.6],[0,4.6],[.042,10.5],[.018,14.2],[.136,h-2],
      [.35,h+.35],[.52,h-.3],[.71,h+1.1],[.85,h-1.2],[.96,14],[1,9],[.956,2],[1,-7]];
    const ring=arch.map(([f,y],k)=>{
      const q=f+1.4*(hash(i,k,66)-.5)/distance;
      return [lerp(x,u,q),y+1.85*(hash(k,i,38)-.5),lerp(z,v,q)];
    });
    if (previous) for(let k=0;k<tints.length;k++){
      const col=shade(tints[k],(i===rings.length-1?.27:0)+.22*(hash(i,k)-.5));
      b.quad(previous[k],previous[k+1],ring[k+1],ring[k],col);
    }
    previous=ring;
  }
  // Sloped facets below the inner lip throw the close wall into relief.
  // Only the thin edge catches light reflected up off the water.
  for(const [i,[x,z]] of rings.entries()) {
    if(i<2||i>=12)continue;
    const r=1.25+hash(2,i)*1.66;
    b.drum([x,-7,z],r*1.49,r*.79,14,6,cold,{turn:i,dx:-.4});
    b.drum([x-.4,7,z],r*.84,r*1.24,14,6,'#10283b',{turn:i,dx:-.74});
    b.drum([x,-4.1,z],r*1.96,r*2.12,.1,8,'#237685',{turn:i});
    for (let j=0;j<3;j++){
      const a=hash(j,i,72), top=12.3+4.5*a, w=.68+.94*hash(i,j,32);
      b.drum([x-2+j*1.8,top,z+2.1],.065,w,22-top,5,
        pick(['#16344a','#22445a','#1c4055'],i,j),{turn:a*2,dx:-w*.4,dz:-.8});
    }
  }
  // The final rock lip is a broken arch, high in the centre over the
  // jump line. Keep both springings clear of a grind on either rim.
  for (const [i,[x,y,r]] of [[-14,9,3.6],[-11.6,14,2.2],[-9.4,16.9,2],
    [-7,18.1,2.9],[-4.3,19,1.3],[.8,18.4,4.1],[5.1,17,2.3],[6.7,17.8,2.4],
    [9.1,14.3,1.42],[11.8,11,3.12],[14,6,2.9]].entries()){
    const z=-308.5+1.3*hash(x,i);
    b.drum([x,y,z],.17*r,r,25-y,5,i%3===0?'#18394a':'#10273a',{dx:x*.07,turn:i});
  }
  // Broken ledges just outside the riding surface. The rim faces the
  // water, so that the inside of the bend reads in the deep shade.
  for(const [i,[x,z,w,h]] of [[-46,-277,4.4,9.2],[-34,-277.2,2.71,7.9],
    [-24,-278.9,3.4,8.2],[-17.9,-282.6,2.81,10.5],[-12.4,-293,1.93,11.4],
    [12,-277,3.4,8.8],[12,-288,2.11,11.6],[11.6,-297,2.3,8.2],[-12.9,-304,2.2,8.6]].entries()){
    b.drum([x,-6,z],w*1.21,w,h+6,6,'#1a4a56',{turn:i});
    b.drum([x,h-.06,z],w*1.04,w*.94,.38,6,'#38737a',{turn:i});
    b.drum([x,h+.3,z],w*.93,w*.39,.84,6,'#255467',{turn:i});
    b.drum([x,h+1.1,z],w*.4,w*.77,.6,6,'#10344b',{turn:i});
  }
  for (const [x,y,z,r] of [[-48,20,-274,6],[-27,19,-277,5],[-16,19,-281,6],
    [10,17,-283,6],[-10.6,18,-303,6],[9.9,18,-307,7]])
    d.put('decor','Roots over the tide',[x,y,z],{dkind:'vines',rise:r,n:5});
  d.body(b,{castShadow:false,doubleSided:true});
  const water=new Body('Sunlight on the tidal pools');
  fall(water,-16.8,-314,5.9,29);
  fall(water,17.4,-315,7.7,31);
  d.body(water,{castShadow:false,doubleSided:true});
}

function easternBay(d) {
  const b=new Body('The hidden lagoon · the great roof');
  // Top of the cave in cross section. The slot behind the canted foremast
  // is daylight on the sea side. Leave a clear channel over the gun road.
  let prev;
  for(const [i,[z,x,y,width]] of [
    [-230,-15,29,117],[-255,-14,28,109],[-281,-8,35,95],[-312,3,52,78],
    [-340,8,58,93],[-369,9,72,105],[-409,27,105,135],[-443,31,121,151],
    [-486,38,138,161],[-515,40,153,157],[-573,52,157,170],[-620,59,139,238],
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
  const spray = new Body('The slit of daylight');
  // Break up the daylight edge behind the hoist. Leave a dark patch
  // behind the perch, with open water in the direction of the fallen mast.
  for (const [x,z,w,h] of [[328,-615,18,92], [307,-611,13,36], [339,-624,13,57],
    [323,-602,8,51], [277,-606,16,85], [263,-607,12,41]]) stack(b,x,z,w,-10,h);
  // A split behind the fore shrouds lets a strip of direct sun down the
  // far wall. The stone on either side stays cold behind the pale sails.
  const sun=new Body('The sunlit face of the cleft');
  const cracks=[[-55,-26],[-39,-8],[-30,2],[-17,11],[8,35],[29,56],[45,69],[63,83]];
  const rim=['#396177','#649597','#ccc499','#fff4c7','#f7e5ad','#a6c6b5','#6b9091'];
  for (let j=0;j<rim.length;j++){
    const corner=(i,t)=>{
      const [a,q]=cracks[i];
      return [lerp(a,q,t)+4*hash(i,t),14+t*123,-611+8*hash(t,i)];
    };
    sun.quad(corner(j,0),corner(j+1,0),corner(j+1,1),corner(j,1),rim[j]);
  }
  // Shadow teeth of the nearer roof overlap the upper edge of the split.
  for(let j=0;j<15;j++){
    const x=-51+9.73*j,r=hash(j,21);
    sun.drum([x,108+r*26,-591+4*r],.28,6.87+5*r,51,6,
      pick([cold,blue,dark],j,1),{dx:5*r,turn:r});
  }
  d.body(sun,{castShadow:false,doubleSided:true});
  fall(spray,331,-597,6,72);
  fall(spray,89,-587,31,115);
  fall(spray,72,-586,9,93);
  fall(spray,-45,-585,21,122);
  for (const [x,z,w,h] of [[-89,-493,15,94],[-85,-461,14,124],[-52,-390,11,79],
    [-51,-352,11,74],[-51,-314,11,48],[72,-307,18,62],[77,-345,16,59],
    [119,-379,33,88],[99,-432,21,102],[132,-474,31,116],[177,-459,23,85]]) {
    stack(b,x,z,w,-12,h);
    for (let i=0;i<4;i++){
      const r=hash(x,i);
      stack(b,x-Math.sign(x)*w*(x<0 ? .15+.22*r : .42+.45*r),z+13-11*i,w*(.19+.36*hash(i,z)),-9,h*(.21+.19*r),i);
    }
  }
  fall(spray,75,-380,14,76);
  fall(spray,-46,-393,16,92);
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
  d.body(spray,{doubleSided:true,castShadow:false});
}

export function caves(d) {
  d.scene(31, 'The hidden lagoon');
  throat(d);
  keyhole(d);
  easternBay(d);
}
