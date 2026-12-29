import { Body, lerp, shade, slim } from './dockyard.mjs';
import { hash, mix } from '../ripcord-river-greybox/kit.mjs';
import { tide } from './shoal.mjs';

const stone = { doubleSided:true, castShadow:false };

// Bake small pools of reflected colour into existing mesh vertices.
// Each source has a world point, radius and three linear light values.
export function bounce(parts,sources,ambient=[1,1,1]) {
  for(const {colors,vertices:v,p} of parts) {
    if(!colors)continue;
    for(let j=0;j<v.length;j+=3) {
      const x=v[j]+p[0], y=v[j+1]+p[1], z=v[j+2]+p[2];
      for(let k=0;k<3;k++)colors[j+k]*=ambient[k];
      for(const [[u,h,w],radius,light] of sources) {
        const f=Math.max(0,1-Math.hypot(x-u,y-h,z-w)/radius)**2;
        for(let k=0;k<3;k++)colors[j+k]=Math.min(1,colors[j+k]+f*light[k]);
      }
    }
  }
  return parts;
}

function litRock(d,b,lights) {
  for(const part of bounce(b.emit(stone),lights))d.put('mesh',part.nm,part.p,slim(part));
}

// Fold the same irregular contour back into the rock. Each row is an
// absolute offset from the lip. A thin rim catches light off the water,
// the deeper folds give it thickness as the player looks underneath.
function fold(b, lip, rows, seed=0) {
  let from=lip;
  for(const [row,[dx,dy,dz,color,rough=.19]] of rows.entries()) {
    const to=lip.map(([x,y,z],i)=>{
      const k=1+rough*(hash(i,seed,row)-.5);
      return [x+dx*k,y+dy*k,z+dz*k];
    });
    for(let i=1;i<to.length;i++) {
      b.quad(from[i-1],from[i],to[i],to[i-1],
        shade(color,.15*hash(i,row,seed)-.09));
    }
    from=to;
  }
}

// Thin curtains of flowstone below a projecting shelf. Share a dark
// root and alternate long and short ridges so that the openings change
// shape as the viewpoint moves sideways.
function flutes(b,[x,y,z],step,drops,[dark,mid,light]) {
  for(const [i,h] of drops.entries()){
    const u=x+i*step, k=hash(i,z), w=step*(.65+k*.59), v=z-step*k;
    const toe=[u+.33*w,y-h,v-.72*w];
    const a=[u-w*.51,y-h*.56,v], c=[u+.41*w,y-h*.8,v-.37*w];
    const ridge=[u+.17*w,y-.84*h,v+.4*w], root=[u-w*.6,y,v+1.4*w];
    const top=[u-.84*w,y,v-.28*w], end=[u+.71*w,y,v+.6*w];
    b.quad(top,a,ridge,root,dark);
    b.quad(root,ridge,c,end,mid);
    b.add([a,toe,ridge,c],[0,1,2,2,1,3],light);
    b.quad(end,c,a,top,dark);
  }
}

// Water in a cleft tapers at the source. A single body of falling water
// divides into separate streams at the foot. The fringes and the churn
// are kept off the riding surfaces.
function cataract(b,x,foot,z,w,h,drift,reach) {
  const point=(u,f,front=0)=>[x+w*u*(1-.31*f)+drift*f,foot+h*f,z+reach*(1-f)**2+front];
  const bars=[[-.55,'#44969e'],[-.46,'#64c6cc'],[-.31,'#9ae6ed'],[-.18,'#d5fdff'],
    [.01,'#b3f1f4'],[.17,'#81d4de'],[.31,'#62aabb'],[.43,'#3b8098'],[.5]];
  for(let j=1;j<bars.length;j++){
    const [a,col]=bars[j-1], [c]=bars[j];
    for(const [lo,hi] of [[0,.18],[.18,.69],[.69,1]]) {
      b.quad(point(a,lo),point(c,lo),point(c,hi),point(a,hi),mix(col,'#ecffff',lo === 0 ? .47 : .13));
    }
  }
  for(let j=0;j<16;j++) {
    const u=hash(j,x)-.5,f=.13+.85*hash(j,w);
    const start=point(u+.053,f,w*.048);
    const end=point(u-(u<0?.1:-.08),.018,w*.1);
    b.add([start,end,[end[0]+w*(.017+.09*hash(j,z)),foot,end[2]]],[0,1,2],
      j%4?'#dffefa':'#84e4ed');
  }
  for(let j=0;j<12;j++) {
    const r=w*(.1+.14*hash(j,z)),u=-.59+j*.11;
    b.blob([x+w*u,foot+r*.23,z+reach+w*.08*hash(x,j)],
      [r,r*(1.31-Math.abs(u)),r*.78],j%3?'#cdf5ed':'#f6ffff',j+x);
  }
}

// Broken bars of light reflected on the water. Every glint is a thin,
// opaque facet on the surface. The longest ones stay close to the fall.
function reflections(b,x,y,z,span,length,count,col) {
  for(let i=0;i<count;i++) {
    const s=hash(i,x),u=hash(z,i)-.5, w=span*(.03+hash(i,y)*.29)*(1-s*.68);
    const a=x+span*u*(1+.5*s), v=z+length*s, h=y+.011*(i%8);
    const depth=.011*span*(.5+hash(i,v));
    b.quad([a-w,h,v],[a+w*.2,h,v-depth],[a+w,h,v],[a-.25*w,h,v+depth],col[i%col.length]);
  }
}

// These are separate overhangs, each at a different depth. From the
// crest of the path the slots line up as two amber eyes over a cleft.
// On the direct route the two planes slide past one another.
function cleft(b) {
  const crown=[[-46,10,-289],[-44,14,-290],[-43.6,14.4,-290],[-42,14,-289],
    [-41.5,13.5,-289],[-40.4,14.1,-290],[-38.9,14.6,-291],[-38,13.1,-291],[-37.5,10,-290]];
  fold(b,crown,[[.12,.19,.2,'#c07234'],[0,.54,.52,'#754131'],
    [-.1,1.24,.8,'#3b2630'],[-1,7,1.8,'#2f2430']],14);
  const left=[[-44.5,15,-289.5],[-44.2,13.6,-289.4],[-44.4,12.7,-289.3],
    [-43.9,12.1,-289],[-42.6,12,-289],[-41.8,12.5,-289],[-41.33,11.39,-288.4],
    [-42,10.9,-288],[-42.9,8.7,-288]];
  const right=[[-38.3,15,-291],[-38.5,13.9,-291.4],[-38.3,12.8,-291.6],
    [-38.74,12.1,-291],[-40,11.9,-290.6],[-41,12.4,-290],[-41.29,11.4,-289.3],
    [-40.84,11,-289],[-40.3,8.3,-289.4]];
  for(const [i,lip] of [left,right].entries()) {
    const s=i?1:-1;
    fold(b,lip,[[.17*s,-.12,.23,'#f6b453'],[.5*s,-.61,.55,'#8c4d30'],
      [1.44*s,-1.2,.88,'#4b2e2f'],[3*s,-1.4,1.3,'#202334']],i);
  }
  fold(b,[[-41.2,11.1,-286.6],[-41.05,12.4,-286.6],[-40.83,13.5,-286.9],
    [-40.5,14.5,-287.1]],[[0,0,.22,'#965032'],[-.43,.1,.29,'#4a2e2d'],
      [-.72,.68,.13,'#492c2c'],[-1.26,1.2,-.4,'#713e2e']],16);
  b.quad([-47,7,-296],[-37,7,-296],[-36,16,-296],[-47,16,-296],'#ffb641');
}

function wishingSpring(d) {
  const b=new Body('The wishing spring · a shaft to the surface');
  // Seen through the missing section of the left wall. From the main
  // path only the foot of the shaft shows. On the high bank it opens up.
  const cut=[[-54,4,-285],[-49,9,-288],[-47,12,-287],[-43,15.3,-289],
    [-40,16,-288],[-38,15.4,-288],[-34,21,-289],[-30,23,-286],[-24,17,-284]];
  fold(b,cut,[[.33,.58,.51,'#b16835'],[.15,1.7,1.4,'#6d4236'],
    [-.35,4,2.4,'#3d3040'],[-1,16,2.1,'#102537']]);
  // The top of the fissure is pale blue. Lower down, warm reflected
  // light picks out the two separated planes behind the falling water.
  for(const [x,dx,w,col] of [[-55,5,8,'#60433a'],[-47,6,4,'#be6830'],[-43,6,2,'#f8aa44'],
    [-41,6,4,'#ffe28c'],[-37,6,3,'#fcffff'],[-34,6,2,'#b8f5ff'],[-32,6,5,'#7ba8b0'],[-27,6,7,'#3d5969']]) {
    b.quad([x,-6,-298],[x+w,-6,-298],[x+dx+w,29,-298],[x+dx,29,-298],col);
  }
  fold(b,[[-33,-5,-287],[-33,6,-287],[-32,7,-288],[-32.6,10,-288],[-30,13,-289],
    [-30.5,17,-288],[-34,24,-289]],[[.33,.12,.4,'#82d2cc'],[1.8,.24,1.4,'#467685'],
    [3.6,.7,2.8,'#2a4758'],[10,.07,2,'#15283e']],18);
  fold(b,[[-54,5,-281],[-49,8,-284],[-47,8.9,-286],[-42,9.1,-288],
    [-40,8.4,-288],[-37,8.5,-291],[-35,5,-291],[-28,4.5,-286]],
    [[.07,-.31,.52,'#ffbf5c'],[.17,-1.4,1.53,'#b07046'],[-.3,-3,2,'#39555e'],[0,-13,2,'#203b50']],4);
  cleft(b);
  flutes(b,[-46.6,19.5,-286.5],.89,[7,5.8,4.6,3.8,3.7,3,4.5,3.9,2.1],['#3a2c30','#794135','#b25d2d']);
  cataract(b,-35.8,6,-289.4,3.8,23,1.7,2.55);
  b.quad([-51,6,-272],[-25,6,-272],[-25,6,-298],[-51,6,-298],'#327882');
  reflections(b,-37,6.46,-277.2,7.1,4,34,['#a3ece0','#64d7d1','#e0ffec','#ffdf96']);
  litRock(d,b,[[[-40,8,-286],5,[.21,.085,.022]],[[-35,13,-289],7,[.07,.22,.26]]]);
}

// An elbow surveyed across the passage. The large return on the south
// bank leaves space for the live camera even on the outside rail. The
// final throat is low on the left, rising towards the waterfall on the right.
export function keyhole(d) {
  const b=new Body('The sea tunnel');
  // Inside x,z / outside x,z / crown / cross slope.
  const rings=[
    [-72,-282,-73,-226,26,1], [-62,-282,-63,-225,22.4,-2],
    [-54,-280,-53,-229,20.5,1], [-51,-285,-47,-228,21,1],
    [-42,-290,-37,-231,20.4,-1], [-34,-289,-25,-229,21.3,2],
    [-28,-284,-9,-229,19.2,1], [-22,-281,1,-232,20.3,-1],
    [-17,-283,14,-241,19.6,-2], [-14,-285,15,-257,20.8,2],
    [-11.9,-288,12.2,-271,18.4,1], [-11.6,-292,12.3,-281,18.7,-1],
    [-12.7,-296,11.7,-290,19.2,-2], [-11.7,-300,12.6,-296.6,18.9,-.5],
    [-12,-304,11.6,-302,17.1,1.6], [-11.3,-308.5,12.6,-307.6,17.5,1.9],
    [-14,-314,17.4,-312,23.8,2],
  ];
  const tints=['#215a66','#183e51','#113046','#19364c','#0e233a','#0b182b',
    '#101f32','#0c1c30','#15283e','#183449','#21495e','#153b51','#24606a'];
  let previous;
  for(const [i,[x,z,u,v,h,slope]] of rings.entries()) {
    const distance=Math.hypot(u-x,v-z);
    const arch=[[0,-7],[.02,1.6],[0,4.6],[.034,9.5],[.012,12.8],[.108,h-2],
      [.33,h+.2],[.49,h-.3],[.65,h+.9],[.84,h-1.4],[.96,13],[1,9],[.956,2],[1,-7]];
    const ring=arch.map(([f,y],k)=>{
      const q=f+1.17*(hash(i,k,66)-.5)/distance;
      const lean=k>=5&&k<=9 ? slope*(f-.5)*2 : 0;
      return [lerp(x,u,q),y+lean+1.2*(hash(k,i,38)-.5),lerp(z,v,q)];
    });
    if (previous) for(let k=0;k<tints.length;k++){
      const shaft=i>=4&&i<=6;
      if(shaft && k<5)continue;
      const col=shaft&&k===5?'#534241':tints[k];
      b.quad(previous[k],previous[k+1],ring[k+1],ring[k],
        shade(col,(i===rings.length-1?.21:0)+.15*(hash(i,k)-.57)));
    }
    previous=ring;
  }
  // A single folded abutment around the inside of the bend. It hides
  // the ship across the spring and finishes just outside the left edge.
  const shoulder=[[-27,1,-282],[-22,3,-280],[-20,6,-279.1],[-17,7,-279.7],
    [-14.3,10,-280.8],[-11,11,-282.4],[-10.5,12,-285.9],[-9.7,14,-287],
    [-10.7,14.3,-293],[-10.2,12,-299],[-12,12,-304]];
  fold(b,shoulder,[[.3,-.73,.46,'#244757'],[.17,-1.05,.54,'#37717b'],
    [-.1,-3.1,.26,'#172f41'],[-.4,-4.6,-.8,'#113044'],[.3,-11,.5,'#195266'],
    [0,-22,-1,'#1e3c53']],8);
  fold(b,shoulder,[[-1,2,-1.4,'#102537'],[-1.4,14,-2,'#102235']],5);
  // An oblique rock lip, then a second edge five metres further out.
  // The player can see below it. The pennant stays behind it until the
  // eye, some eighteen metres behind the player, has passed the point.
  const point=[[-14,1,-308],[-10.4,5,-307],[-9.8,10.3,-308],[-9,11.7,-308],
    [-8.7,14.1,-309],[-6.3,14.4,-309],[-4.1,15.5,-308],[-2.6,15.3,-308],
    [1,16.7,-309],[2,16.6,-309],[5.7,19.4,-308],[8.5,16.9,-307],
    [10,14.4,-308],[9.7,12.7,-309],[11,10.8,-310],[12,6,-309],[14,-1,-309]];
  fold(b,point,[[0,.64,.85,'#254252'],[-.3,1.3,1.7,'#152d40'],[.2,4,3.8,'#0f2034'],
    [.65,18,3,'#0c1a2b']],51);
  fold(b,point,[[0,1.3,-1.7,'#193846'],[0,6,-4.4,'#2d4b54'],[0,14,-5.4,'#143145']],7);
  // A thin hollow on the far side makes the lower arch read in silhouette.
  fold(b,[[9.8,-8,-292],[10.6,6,-295],[9.6,9,-296],[11,9.5,-300],
    [10.3,13,-306],[8.4,15.5,-308],[6.3,16.8,-312],[1.6,19,-314],[-3,21,-314]],
    [[.45,.2,.28,'#295e6a'],[1.1,.81,1.6,'#173849'],[3.2,3.5,.4,'#101f30'],
      [11,19,-3,'#162333']],4);
  flutes(b,[-13,21,-303],.82,[9,10,8.4,9.5,6.7,6.5,4.8,5.2],['#0a1626','#142536','#213541']);
  flutes(b,[6.8,20,-307],.71,[3,3.6,4.9,5.6,8,6],['#0e1e2c','#132735','#244250']);
  litRock(d,b,[[[-43,12,-285],12,[.093,.038,.013]],[[-9,7,-309],12,[.028,.085,.106]],
    [[10,6,-305],12,[.021,.067,.083]]]);
  wishingSpring(d);
}

// The lagoon is a lopsided bell. The ceiling sweeps up from the left
// almost at water level. A much taller split on the right feeds the
// white water. Behind the last section the original high vault continues
// over the wreck, so all the stays, spars and sails have their old space.
function chamber(b) {
  let last;
  // z, left and right at the waterline, x and y of the high point,
  // height of the undercut on each wall
  for(const [i,[z,l,r,m,h,a,c]] of [
    [-309,-14,15,6,23,7,10],[-317,-20,23,4,27,8,7],
    [-329,-35,39,4,34,7,12],[-341,-43,54,9,45,10,9],
    [-352,-52,67,11,54,7,13],[-371,-58,74,9,62,8,20],
    [-385,-59,88,15,76,13,15],[-404,-66,101,14,84,9,19],
    [-422,-78,111,26,96,16,27],[-438,-91,123,35,112,21,48],
    [-456,-99,139,38,128,14,24],[-475,-118,145,26,138,8,13],
    [-494,-124,160,18,146,11,14],
  ].entries()) {
    const ring=[[l-3,-10],[l,-3.5],[l+2,-1.6],[l-1,1],[l+1,a*.68],[l+3,a],
      [l-1,a*1.19],[l+4,a+(h-a)*.22],[lerp(l,m,.19),h*.55],
      [lerp(l,m,.43),h*.78],[lerp(l,m,.76),h*.95],[m,h],
      [lerp(m,r,.54),h*.93],[lerp(m,r,.72),h*.78],[r-5,c+.33*(h-c)],
      [r-1,c],[r+4,c*.71],[r+1,5],[r-1,2],[r+1,-3.7],[r,-11]]
      .map(([x,y],j)=>[x+2.8*(hash(i,j,38)-.5),y,z+Math.min(11,4+i)*(hash(j,i,4)-.5)]);
    const tints=['#398481','#34696a','#1a3942','#16313a','#254049','#122230',
      '#122233','#122a36','#102030','#0e1a2a','#0b1928','#13273a','#193048','#243f50',
      '#152b38','#173a48','#1d3d4b','#2f525b','#234854','#347d80'];
    if(last)for(let j=0;j<tints.length;j++){
      let color=tints[j];
      if(i>=7&&i<=10&&j>=12) color=mix(color,'#8bccdf',i===9?.75:i===8?.49:.21);
      if(i===5&&j>=3&&j<=8) color=mix(color,'#8e5a3e',.42);
      b.quad(last[j],last[j+1],ring[j+1],ring[j],shade(color,.15*hash(i,j,78)-.087));
    }
    last=ring;
  }
  // Diagonal seams, each visible at a different point in the opening.
  // They wrap right down to the tide rather than ending in mid-air.
  fold(b,[[-24,-7,-323],[-21,1,-325],[-21,3,-325],[-22,6,-324],
    [-23,8,-324],[-22,12,-324],[-20,14,-323],[-16,16,-324],
    [-11,18,-324],[-7,23,-324],[2,25,-323],[10,29,-326],[17,29,-333]],
    [[-.5,.6,.8,'#30515b'],[-2,2,1.2,'#162a39'],[-6,4,-1.2,'#0e1e2f'],
      [-16,13,2,'#0a1727']],15);
  fold(b,[[-48,-8,-351],[-44,2,-350],[-44,7,-351],[-42,9,-352],[-40,10,-353],
    [-39,16,-350],[-34,22,-354],[-31,19,-354],[-23,25,-357],
    [-19,31,-356],[-9,37,-361],[3,45,-364],[21,53,-369]],
    [[-.7,.8,-1.5,'#55504a'],[-2,2.4,.2,'#242936'],[-9,9,4,'#111c2c'],
      [-23,15,3,'#0d1d2d']],52);
  fold(b,[[39,-8,-343],[41,1,-345],[37,4,-346],[40,10,-346],[39,11,-348],
    [41,13,-347],[42,21,-352],[39,22,-351],[32,27,-353],[23,34,-348],[3,42,-348]],
    [[1.1,.8,-1,'#275364'],[2,1.7,.6,'#183440'],[5,4,3,'#122737'],[19,12,4,'#0b1e31']],9);
}

// Low broken shelves step out into the lagoon, leaving a strip of
// bright water against the black foot of the cliff.
function banks(b) {
  const faces=[
    [-1,[[-16,1,-315],[-17,1,-324],[-23,4,-330],[-30,5,-337],
      [-32,1,-341],[-32,0,-346],[-37,1,-348],[-41,3,-352],[-43,8,-358],[-47,5,-366],
      [-48,5,-378],[-41,2,-389],[-39,4,-395],[-54,2,-409],[-60,7,-425],
      [-53,6,-438],[-51,2,-440],[-59,6,-451],[-80,14,-460]]],
    [1,[[21,3,-311],[18,1,-318],[23,4,-323],[26,4,-329],[35,3,-338],
      [44,0,-347],[50,2,-353],[52,4,-364],[50,2,-368],[56,2.7,-374],[58,5,-382],
      [67,1,-391],[69,4,-405],[76,5,-416],[84,2,-424],[96,1,-437],[94,6,-450],[106,11,-461]]],
  ];
  for(const [sign,lip] of faces) {
    fold(b,lip,[[sign*.75,.51,-.6,'#467176'],[sign*4,1.6,2.4,'#2d5359'],
      [sign*12,3,-1,'#213a45'],[sign*36,17,4,'#112530']],1+sign);
    fold(b,lip,[[-sign,.28,-.1,'#3f6a70'],[-1.4*sign,-.24,-.5,'#26444a'],
      [1.1*sign,-3.5,-1.6,'#142d3b'],[1.6*sign,-19,-2.7,'#0f313b']],6+sign);
  }
  for(const [i,[x,z,r,h]] of [[-22,-341,4,2.2],[-27,-364,5.7,6],
    [-38,-381,9.5,5],[-35,-376,4,3],[-26,-434,7,4.5],[34,-378,6.5,8.1],
    [28,-376,3.8,3.3],[52,-402,8.5,7.8],[48,-397,3,2.9],[50,-443,9,9.5],[37,-453,4,6]].entries()) {
    b.blob([x,-3.65,z],[r,h,r*.68],i%3?'#1a3740':'#2e515b',i+4,.31);
  }
}

export function lagoon(d) {
  const b=new Body('The hidden lagoon · the bell');
  chamber(b);
  banks(b);
  // The only high opening in the near chamber. Light has a source,
  // a bright edge on the neighbouring wall and a trail across the water.
  fold(b,[[11,97,-459],[22,89,-454],[34,91,-452],[46,81,-448],[57,78,-447],
    [66,69,-445],[76,65,-445],[84,70,-449],[89,61,-447],[106,58,-446]],
    [[.9,1.8,1.2,'#7dbdcc'],[2,3.2,.55,'#4a839b'],[1,8,3,'#2e505f'],
      [5,54,-6,'#20394e']],11);
  const lip=[[64,60,-438],[68,64,-435],[75,63,-434],[77,68,-433],[81,70,-432],
    [83,67,-434],[89,62,-434],[94,64,-435],[107,53,-438]];
  fold(b,lip,[[0,1,-2,'#5ca4b7'],[0,7,-3,'#77bcca'],[-1,12,-5,'#539bae'],
    [0,21,-9,'#3e7184']],2);
  fold(b,lip,[[.8,-1,.23,'#7bafbf'],[2,-6,-2,'#396679'],[28,-55,-6,'#153449']],6);
  fold(b,[[99,-9,-401],[97,-1,-404],[94,4,-406],[92,11,-410],[87,15,-412],
    [90,19,-415],[85,31,-421],[89,34,-422],[86,39,-421],[92,48,-421],
    [91,55,-421],[83,62,-423],[84,69,-425],[71,73,-430],[66,90,-428],[42,101,-422]],
    [[1,1,.74,'#7bbac9'],[1.8,2.4,2,'#397189'],[6,4,6,'#224052'],
      [14,11,8,'#132936'],[24,21,9,'#10243a']],3);
  // A cleft between the source and the viewer hides the upper edge
  // where the water still runs horizontally in the gallery above.
  fold(b,[[54,91,-428],[62,76,-426],[68,75,-427],[70,68,-426],
    [75,72,-426],[83,69,-424],[86,70,-426],[93,60,-427],[108,58,-425]],
    [[.43,1,2,'#45677a'],[-.85,3,2.6,'#2d526c'],[-2,7,5,'#234158'],
      [-15,37,7,'#172e42']],56);
  flutes(b,[-41,45,-351],2.26,[32,35,28,27,34,25,26,19,17,23,14,13,17,11,8],
    ['#0b1c29','#15242e','#29323b']);
  flutes(b,[61,82,-421],2.5,[12,15,16,17,9,9,8,11,13,16,19,25],
    ['#162637','#2d485e','#417688']);
  litRock(d,b,[[[74,20,-429],38,[.12,.26,.31]],[[78,68,-431],16,[.29,.47,.56]],
    [[-21,0,-353],22,[.015,.045,.057]],[[19,0,-349],39,[.03,.09,.12]]]);

  const water=new Body('The hidden lagoon · the white fall');
  const pool=tide+.2;
  water.quad([-100,pool,-307],[118,pool,-307],[118,pool,-481],[-100,pool,-481],'#124455');
  // A diagonal run of light from the fall across the pool. Give it
  // broken edges, fading out as it runs under the arch.
  const strip=[[77,-450,9],[72,-425,20],[64,-406,24],[41,-384,29],[36,-377,23],
    [29,-356,16],[20,-345,15],[15,-336,8],[8,-313,3]];
  for(const [i,color] of ['#185565','#1d6776','#277b86','#40969d'].entries()){
    let last;
    for(const [j,[x,z,w]] of strip.entries()) {
      const y=pool+.022*(i+1), span=w*(1.17-i*.24);
      const a=[x-span,y,z-6*hash(i,j,3)], b=[x+span,y,z+3*hash(j,i,5)];
      if(last)water.quad(...last,b,a,mix(color,'#124455',j/10));
      last=[a,b];
    }
  }
  cataract(water,76,pool+.17,-432,14,83,4.5,9.2);
  for(const [x,z,r,len,n] of [[73,-430,26,38,58],[48,-404,22,28,29],[32,-382,19,34,39],
    [18,-359,12,29,37],[-23,-420,21,37,32],[-19,-382,15,52,40]]) {
    reflections(water,x,pool+.18,z,r,len,n,x>0?['#e2ffef','#60c2cd','#59b1c6','#f1fffa']:['#51a3ae','#387680','#4d9aa5']);
  }
  d.body(water,stone);
}

// The gorge foreshadows the two levels of the sea cave. First see the
// light under the hanging bridge, then look down into it from the ropes.
// Leave the far end open towards the perched boulder.
export function crossing(d) {
  const b=new Body('Salt gorge · ribs under the bridge');
  const arch=[[-244,-8,-517],[-239,4,-521],[-236,10,-524],[-237,13,-528],
    [-231,16,-532],[-225,14,-535],[-219,15.2,-538],[-216,15.1,-544],
    [-213,12,-544],[-212,15,-542],[-207,18,-541],[-205,18,-542],
    [-201,21,-544],[-192,23,-545],[-188,21,-546],[-183,18,-546],
    [-179,13,-547],[-175,12,-548],[-167,16,-551],[-159,26,-552]];
  fold(b,arch,[[.5,.6,-.24,'#345565'],[-1,1.65,1.54,'#192e41'],
    [-2,6.2,2.5,'#102031'],[-3,29,3.1,'#14283f']],3);
  fold(b,arch,[[-1,1.3,-2.3,'#557377'],[-3,6,-5,'#223747'],[1,15,-11,'#142436']],21);
  // Amber pocket under the overhang. Its second rim sits well behind
  // the first. The parallax separates them as you approach the bridge.
  const shelf=[[-237,3,-532],[-225,5,-541],[-220,10,-546],[-212,10,-548],[-207,9,-549],
    [-202,7,-549],[-199,4,-550],[-196,6,-552],[-193,2,-552],[-188,3,-551],[-177,6,-548],
    [-172,10,-550],[-164,10,-553]];
  fold(b,shelf,[[.4,.39,.7,'#5b7d7e'],[.11,-.71,1.4,'#30515e'],
    [.41,-3,1.9,'#182f42'],[1,-16,-1.2,'#165361']],11);
  fold(b,shelf,[[.16,2,-.5,'#243943'],[0,3,-1.2,'#172a38'],[1,25,-6,'#112336']],3);
  const lip=[[-221,6,-543],[-217,9,-547],[-211,11,-547],[-207,11,-548],
    [-204,9,-548],[-203.5,9.6,-548],[-201,8,-547],[-198,6,-547],[-195,3,-547]];
  fold(b,lip,[[.09,.45,-.04,'#ffcd6e'],[.52,1.7,-.6,'#d79042'],
    [.32,2.1,-.56,'#92503a'],[-.7,3.7,-.74,'#603b35'],[-1,6.2,-1.8,'#392d35'],
    [1,16.4,-2,'#192636']],7);
  fold(b,lip,[[.6,-.72,.92,'#c78e55'],[1,-1.3,1.1,'#764538'],
    [2.7,-4,1.36,'#35333f'],[1,-14,1,'#214455']],3);
  // Curved mineral fins growing from the two banks. All of the tips on
  // the near side are below the sagging boards, even at maximum load.
  for(const [i,[x,z,h,lean,r]] of [[-206,-529,9,1.3,1.4],[-202,-529,11.2,2.7,1.34],
    [-197,-530,9.7,2.4,1.07],[-192,-531,6.5,1.4,.84],
    [-203,-540,12.3,2.6,1.57],[-197,-542,11.2,2,1.22],[-190,-544,10.4,2.7,1.14]].entries()) {
    const y=-4;
    b.drum([x,y,z],r*1.7,r,h*.56,6,'#636b68',{turn:i,dx:.1*lean});
    b.drum([x+.1*lean,y+h*.56,z],r,r*.58,h*.29,6,'#a0a288',{turn:i,dx:.43*lean});
    b.drum([x+.53*lean,y+h*.85,z],r*.58,r*.11,h*.15,6,'#e1d4ab',{turn:i,dx:.47*lean});
  }
  flutes(b,[-218,23,-541.5],1.22,[11,10,9.2,6.5,8,9,7,6.6,4.3,5],
    ['#211f2a','#402e36','#704439']);
  cataract(b,-189,-4,-550,10.7,35,1.52,3.6);
  reflections(b,-192,-4,-546,15,17,54,['#84ddd6','#58b9c0','#c1fde6']);
  litRock(d,b,[[[-212,10,-546],12,[.49,.18,.04]],[[-191,13,-551],16,[.044,.153,.175]],
    [[-199,2,-532],18,[.027,.087,.09]]]);
}

// Beyond the chase the spray comes from one crack, above the far end of
// the grind. Down at the web leave a quiet recess behind the orange ropes.
export function chapel(d) {
  const b=new Body('The drowned chapel · broken ceiling');
  const rim=[[-122,16,-281],[-117,17,-280],[-107,12,-280],[-103,13,-281],
    [-101,11,-282],[-97,15,-281],[-89,17,-279],[-86,15,-280],[-84,16,-280],
    [-78,18,-279],[-75,13,-280],[-72,13,-281],[-70,11,-281],[-66,14,-280],
    [-64,17,-279],[-59,18,-279],[-55,16,-277],[-52,11,-280],[-50,13,-283]];
  fold(b,rim,[[.36,.55,-.6,'#47818a'],[.5,1.7,1.2,'#1d4250'],
    [-.6,4,2.6,'#102539'],[.4,14,1.7,'#0d1b2c']],6);
  fold(b,rim,[[.67,5,-3,'#163349'],[.7,12,-11,'#153146']],4);
  const edge=[[-120,2,-282],[-106,5,-279],[-99,1,-280],[-95,3,-281],[-92,2,-280],
    [-85,3,-283],[-78,6,-284],[-73,6,-281],[-71,8,-282],[-67,5,-281],[-65,1,-280.4],
    [-59,-1,-287],[-52,3,-281],[-50,4,-281]];
  fold(b,edge,[[.27,-.52,1.1,'#305764'],[.18,-2,1.25,'#163548'],
    [-1,-13,2.8,'#0f4954']],8);
  fold(b,edge,[[.12,1.1,-2,'#24434c'],[.41,5.4,-4,'#163044'],[-1,14,-5,'#0f2132']],3);
  // The crack leans out under the low brow. Both the source and the
  // spray at the foot stay behind the last timber.
  flutes(b,[-87,23,-278],1.16,[9,8,10,7,5,3,6,5,8,11,10,13,8,8,9],
    ['#0a1725','#183342','#254a54']);
  cataract(b,-60,-4,-275.1,7.8,30,.64,3.25);
  reflections(b,-60,-4,-279,12,20,56,['#a6eddf','#5ab8b5','#bdf8ef']);
  litRock(d,b,[[[-61,9,-276],16,[.06,.21,.22]],[[-103,4,-279],12,[.014,.071,.09]]]);
}

// Trace the actual two sides of the reef, in matching station order.
// Paint the same wet edge on both shelves. Its light comes across from
// the right, slanting left before the first tooth. The platform beneath
// owns every collision, including the grind lines.
export function spillLight(d,floor) {
  const {pts,p,s}=floor, b=new Body(floor.nm+' · reflected light');
  // Level vertices round to centimetres. The takeoff and arrows sit
  // 2 cm above the platform, the colour wash belongs at exactly 1 cm.
  let last;
  for(let i=0;i<pts.length/2;i++) {
    const [u,dz]=pts[i], [v]=pts[pts.length-i-1],z=p[2]+dz;
    const row=[0,.094+.12*hash(z,2),.44+.08*hash(z,5),.88-.09*hash(z,7),1]
      .map(t=>[p[0]+lerp(u,v,t),p[1]+s[1]/2+.01,z]);
    if(last)['#375563','#49616a','#49616a','#3d6469'].forEach((ink,j)=>
      b.quad(last[j],last[j+1],row[j+1],row[j],ink));
    last=row;
  }
  litRock(d,b,[
    [[7,7,-317],11,[.034,.077,.077]],[[-5,7,-328],18,[.24,.137,.054]],
    [[7,7,-342],22,[.22,.37,.31]],[[-5,7,-350],24,[.28,.29,.15]],
    [[6,7,-373],27,[.16,.32,.27]],[[-6,7,-387],23,[.23,.22,.15]],
    [[3,7,-404],19,[.5,.37,.16]],
  ]);
}
