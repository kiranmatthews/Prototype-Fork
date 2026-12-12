import type {CustomComponent} from '../level';
import {cubeVertices,cubeIndices} from './unit-cube';
import type {P as Point} from './mayfield-source';

// Only the pieces used by Mayfield's warehouse wing. Plan coordinates run
// forward (u) and right (v) and are scaled once before the room transforms.
const WAREHOUSE_SIZE=1.5,WAREHOUSE_SCALE=.14;
const warehousePoint=(u:number,v:number,y=0):Point=>[(v-208)*WAREHOUSE_SCALE,y,(253-u)*WAREHOUSE_SCALE];
const WAREHOUSE_HALFPIPE={u:388,v0:208,v1:405,radius:2.8,flatHalf:3.5,height:2.8,bankRun:5,deck:.65};

export const MAYFIELD_WAREHOUSE=(()=>{
 const components:CustomComponent[]=[];
 const wood='#aa8458',concrete='#858983',steel='#858e87',dark='#363c3b';
 const add=(c:CustomComponent)=>components.push(c);
 const box=(nm:string,u:number,v:number,y:number,w:number,h:number,d:number,color=concrete,tex='pavement',grp=500,solid=true)=>{
  add({t:solid?'platform':'mesh',nm,p:warehousePoint(u,v,y),s:[w,h,d],color,tex,edgeGrinding:false,grp,
   ...(!solid?{solid:false,vertices:cubeVertices,indices:cubeIndices}: {})});
 };
 const mesh=(nm:string,points:Point[],indices:number[],color:string,grp=500,solid=true,tex='pavement',vert=false)=>{
  const p=points[0];add({t:'mesh',nm,p,vertices:points.flatMap(q=>q.map((n,i)=>n-p[i])),indices,color,tex,solid,...(solid?{vert}:grp===506?{castShadow:true}:{}),edgeGrinding:false,grp});
 };
 const line=(nm:string,points:number[][],grp=503)=>{
  const p=warehousePoint(points[0][0],points[0][1],points[0][2]);
  add({t:'rail',nm,p,pts:points.map(q=>{const w=warehousePoint(q[0],q[1],q[2]);return[w[0]-p[0],w[2]-p[2],0,w[1]-p[1]];}),color:steel,grp});
 };
 // Closed ruled prisms keep the riding triangles unchanged, then add the
 // two sides, end faces and underside. Their backing stays below wheel reach.
 const backing=(nm:string,x0:number,x1:number,z0:number,z1:number,top:number,base=-.3,grp=500)=>{
  if(top<=base+.02)return;
  add({t:'wall',nm:nm+' · buried backing',p:[(x0+x1)/2,base,(z0+z1)/2],
   s:[Math.abs(x1-x0),top-base,Math.abs(z1-z0)],invisible:true,edgeGrinding:false,grp});
 };
 const profile=(nm:string,u:number,v0:number,v1:number,knots:number[][],color=concrete,grp=500)=>{
  const vertices:Point[]=[],indices:number[]=[],shell:number[]=[],base=-.3;
  for(const [du,y]of knots)vertices.push(warehousePoint(u+du,v0,y),warehousePoint(u+du,v1,y));
  const bottom=vertices.length;
  for(const [du]of knots)vertices.push(warehousePoint(u+du,v0,base),warehousePoint(u+du,v1,base));
  for(let i=0;i<knots.length-1;i++){
   const a=i*2,b=bottom+a;
   indices.push(a,a+1,a+3,a,a+3,a+2);
   shell.push(b,b+3,b+1,b,b+2,b+3,
    a,a+2,b+2,a,b+2,b,a+1,b+3,a+3,a+1,b+1,b+3);
  }
  const end=bottom-2;
  shell.push(0,bottom,bottom+1,0,bottom+1,1,end,end+1,bottom+end+1,end,bottom+end+1,bottom+end);
  // Separate normal vertices at the hard edges; the top keeps its original
  // smooth normals, and the side panels cannot darken the riding surface.
  for(const index of shell){indices.push(vertices.length);vertices.push([...vertices[index]]);}
  mesh(nm,vertices,indices,color,grp,true);
  const height=(du:number)=>{
   if(du<=knots[0][0])return knots[0][1];
   for(let i=1;i<knots.length;i++)if(du<=knots[i][0]){
    const a=knots[i-1],b=knots[i];return a[1]+(b[1]-a[1])*(du-a[0])/(b[0]-a[0]);
   }
   return knots[knots.length-1][1];
  };
  // The min over the capsule's horizontal reach prevents a buried riser
  // catching a fast board on the visible slope or on a channel landing.
  const reach=.6/WAREHOUSE_SIZE/WAREHOUSE_SCALE,skin=.25/WAREHOUSE_SIZE;
  for(let i=0;i<knots.length-1;i++){
   const [du0]=knots[i],[du1]=knots[i+1];
   const n=Math.max(1,Math.ceil((du1-du0)*WAREHOUSE_SCALE*WAREHOUSE_SIZE/1.2));
   for(let j=0;j<n;j++){
    const lo=du0+(du1-du0)*j/n,hi=du0+(du1-du0)*(j+1)/n;
    if(hi<=lo)continue;
    const sample=[height(lo),height(hi),height(lo-reach),height(hi+reach),...knots.filter(k=>k[0]>lo-reach&&k[0]<hi+reach).map(k=>k[1])];
    const l=warehousePoint(u+lo,v0),r=warehousePoint(u+hi,v1);
    backing(nm,l[0],r[0],l[2],r[2],Math.min(...sample)-skin,base,grp);
   }
  }
 };
 const roll=Array.from({length:49},(_,i)=>{const t=i/48;return[137*t,6.3*(1-t*t*(3-2*t))];});
 profile('Left smooth roll-in',137,157,208,roll);
 const hp=WAREHOUSE_HALFPIPE,bankLip=hp.flatHalf+hp.radius+hp.deck,bankOuter=bankLip+hp.bankRun;
 add({t:'vertramp',nm:'Main halfpipe · bank-to-bank profile',p:warehousePoint(hp.u,(hp.v0+hp.v1)/2),
  len:(hp.v1-hp.v0)*WAREHOUSE_SCALE,yaw:90,vkind:'half',w:hp.flatHalf,rise:hp.radius,
  arc:90,arcSteps:40,deck:hp.deck,tex:'wood',color:wood,edgeGrinding:false,grp:501});
 // Exterior kickers are ordinary banks. Sharing the vert flag with the U
 // would turn their forward transfers into a wall air back toward the start.
 // A 7.5 m run / 4.2 m rise at final scale gives a 31 degree upper face.
 // The eased toe keeps the wheels down before the predictable straight takeoff.
 for(const side of [-1,1]){
  const verts:Point[]=[],indices:number[]=[],zc=warehousePoint(hp.u,0)[2];
  for(let i=0;i<=24;i++){
   const t=i/24,e=.14,f=t<e?t*t/(2*e):t-e/2,y=hp.radius*f/(1-e/2),lat=bankOuter-hp.bankRun*t;
   verts.push([0,y,zc+side*lat],[(hp.v1-hp.v0)*WAREHOUSE_SCALE,y,zc+side*lat]);
   if(i){const a=(i-1)*2;indices.push(...(side>0?[a,a+1,a+3,a,a+3,a+2]:[a,a+3,a+1,a,a+2,a+3]));}
  }
  // Preserve the tested deck overlap so the native vert component owns
  // coping support and re-entry on both sides of the U.
  mesh(side>0?'Halfpipe roll-in transfer bank':'Halfpipe taxi-side transfer bank',verts,indices,wood,501,true,'wood',false);
 }
 // The mouth's hips share EVERY arc/deck/bank station with their neighbours.
 // A short loft to the floor closes the old triangular holes while keeping
 // the flat centre of the U open for entering and leaving along its length.
 for(const side of [-1,1]){
  const section:number[][]=[];
  for(let i=0;i<=40;i++){const t=i/40*Math.PI/2;section.push([hp.flatHalf+hp.radius*Math.sin(t),hp.radius*(1-Math.cos(t))]);}
  const knife=.1/WAREHOUSE_SIZE;
  section.push([bankLip,hp.height],[bankLip+knife,hp.height],
   [bankLip+knife,hp.height*(1-knife/hp.bankRun-.14/2)/(1-.14/2)]);
  for(let i=23;i>=0;i--){const t=i/24,e=.14,f=t<e?t*t/(2*e):t-e/2;section.push([bankOuter-hp.bankRun*t,hp.height*f/(1-e/2)]);}
  const zc=warehousePoint(hp.u,0)[2],vertices:Point[]=[],indices:number[]=[],rows=12;
  for(let j=0;j<=rows;j++){
   const t=j/rows,x=-hp.radius*(1-t),h=t*t*(3-2*t);
   for(const [lat,y]of section)vertices.push([x,y*h,zc+side*lat]);
  }
  for(let j=0;j<rows;j++)for(let i=0;i<section.length-1;i++){
   const a=j*section.length+i,b=a+section.length;
   indices.push(...(side>0?[a,a+1,b,a+1,b+1,b]:[a,b,a+1,a+1,b,b+1]));
  }
  mesh('Halfpipe mouth · continuous hip',vertices,indices,wood,501,true,'wood');
  // The inaccessible rear end meets the masonry, but still gets a complete
  // cap so its volume is closed from every inspection and camera angle.
  const back:Point[]=[],caps:number[]=[],x=(hp.v1-hp.v0)*WAREHOUSE_SCALE;
  for(const [lat,y]of section)back.push([x,y,zc+side*lat],[x,-.3,zc+side*lat]);
  for(let i=0;i<section.length-1;i++){const a=i*2;caps.push(...(side>0?[a,a+3,a+1,a,a+2,a+3]:[a,a+1,a+3,a,a+3,a+2]));}
  mesh('Halfpipe rear · closed end',back,caps,wood,501,true,'wood');
 }
 // The suspended secret room is open along the bank-to-bank flight corridor.
 box('Secret room floor',388,378,6.21,7.56,.28,3.92,'#544f40','metal',501);
 box('Secret room roof',388,378,10.9,7.56,.28,4.48,'#343b38','metal',501);
 for(const v of [351,405])box('Secret room side panel',388,v,8.55,.18,4.4,3.92,dark,'metal',501);
 for(const u of [374,402])for(const v of [351,405])box('Secret room steel frame',u,v,8.55,.18,4.4,.18,'#303936','metal',501);
 line('Big Rail · straight to kink',[[330,148,.78],[442,148,.78],[469,170,.78]]);
 // Opposed kickers, 6.51 m clear gap at final scale, with solid back faces.
 profile('Kicker gap · launch',417,57,81,[[0,0],[24,1.05],[24.15,0]],wood,503);
 profile('Kicker gap · receiver',472,57,81,[[0,0],[.15,1.05],[26,0]],wood,503);
 profile('Taxi transfer · hood roof boot',502,269,288,[[0,0],[7,.65],[11,1.18],[24,1.18],[28,.65],[36,0]],'#b29b3f',503);
 box('Taxi yellow body',520,278.5,.38,2.65,.7,4.45,'#a89132','metal',504,false);
 for(const v of [268.5,288.5])for(const u of [509,530]){
  const centre=warehousePoint(u,v,.33),points:Point[]=[],indices:number[]=[];
  for(const x of [-.15,.15])for(let j=0;j<12;j++){const a=j*Math.PI/6;points.push([centre[0]+x,centre[1]+Math.sin(a)*.33,centre[2]+Math.cos(a)*.33]);}
  for(let j=0;j<12;j++){const n=(j+1)%12;indices.push(j,n,12+n,j,12+n,12+j);if(j>0&&j<11)indices.push(0,j,j+1,12,12+j+1,12+j);}
  mesh('Taxi rubber wheel',points,indices,'#252925',504,false,'solid');
  box('Taxi wheel hub',u,v,.33,.33,.28,.28,'#8c9185','metal',504,false);
 }
 for(const v of [269,288]){
  const points=[warehousePoint(509,v,.66),warehousePoint(513,v,1.16),warehousePoint(525,v,1.16),warehousePoint(530,v,.66)];
  mesh('Taxi side glazing',points,[0,1,2,0,2,3],'#263c3a',504,false,'solid');components[components.length-1].doubleSided=true;
  box('Taxi window pillar',520,v,.87,.045,.5,.13,'#bca346','solid',504,false);
 }
 for(const [u0,u1]of [[509,513],[526,530]]){
  const front=u0===509;
  mesh('Taxi windscreen',[warehousePoint(u0,270,front ? .67 : 1.19),warehousePoint(u0,287,front ? .67 : 1.19),warehousePoint(u1,287,front ? 1.19 : .67),warehousePoint(u1,270,front ? 1.19 : .67)],
   [0,1,2,0,2,3],'#314948',504,false,'solid');components[components.length-1].doubleSided=true;
 }
 box('Taxi roof sign',520,278.5,1.32,1.1,.25,.28,'#d8c477','solid',504,false);
 for(const u of [504,536])box('Taxi bumper',u,278.5,.42,2.7,.19,.14,'#8c9289','metal',504,false);
  for(const [du,dv,dy]of [[0,0,0],[7,0,0],[0,7,0],[7,7,0],[3.5,3.5,.96]])
   add({t:'crate',kind:'wood',p:warehousePoint(114+du/WAREHOUSE_SIZE,287+dv/WAREHOUSE_SIZE,6.3+dy/WAREHOUSE_SIZE),grp:505,nm:'Source Box 1'});
 const perimeter=[[9,157],[138,157],[138,58],[330,58],[330,8],[584,8],[584,157],[634,157],[634,407],[253,407],[253,306],[9,306]];
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i],b=perimeter[(i+1)%perimeter.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(length*WAREHOUSE_SCALE/6));
  const du=-(b[1]-a[1])/length*.34/WAREHOUSE_SCALE,dv=(b[0]-a[0])/length*.34/WAREHOUSE_SCALE;
  for(let j=0;j<n;j++){
   const t0=(j+.045)/n,t1=(j+.955)/n;
   const u0=a[0]+(b[0]-a[0])*t0+du,v0=a[1]+(b[1]-a[1])*t0+dv,u1=a[0]+(b[0]-a[0])*t1+du,v1=a[1]+(b[1]-a[1])*t1+dv;
   mesh('Weathered warehouse wall bay',[warehousePoint(u0,v0,3),warehousePoint(u1,v1,3),warehousePoint(u1,v1,14.7),warehousePoint(u0,v0,14.7)],
    [0,1,2,0,2,3],['#626b63','#7c8070','#697267'][j%3],504,false,'solid');components[components.length-1].doubleSided=true;
  }
 }
 // A pitched roof and open trusses enclose the chase view, with clearance
 // for the existing skater's full bank transfers and pumped halfpipe airs.
 const roofY=(v:number)=>17+7*(1-Math.min(1,Math.abs(v-208)/200));
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i],b=perimeter[(i+1)%perimeter.length];
  mesh('Warehouse roof · upper gable',[warehousePoint(a[0],a[1],14.9),warehousePoint(b[0],b[1],14.9),warehousePoint(b[0],b[1],roofY(b[1])),warehousePoint(a[0],a[1],roofY(a[1]))],
   [0,1,2,0,2,3],'#555c50',506,false,'solid');components[components.length-1].doubleSided=true;
 }
 for(const [u0,v0,u1,v1]of [[253,58,634,407],[330,8,584,58],[138,58,253,157],[9,157,253,306]]){
  const mid=Math.max(v0,Math.min(v1,208)),cuts=[v0,mid,v1].filter((v,i,a)=>i===0||v!==a[i-1]);
  for(let j=0;j<cuts.length-1;j++){
   const a=cuts[j],b=cuts[j+1];
   mesh('Warehouse roof · corrugated pitch',[warehousePoint(u0,a,roofY(a)),warehousePoint(u1,a,roofY(a)),warehousePoint(u1,b,roofY(b)),warehousePoint(u0,b,roofY(b))],
    [0,1,2,0,2,3],'#454942',506,false,'metal');
   components[components.length-1].doubleSided=true;
  }
 }
 for(let u=280;u<625;u+=58){
  const vertices:Point[]=[],indices:number[]=[];
  for(const [a,b]of [[58,208],[208,407]]){
   const i=vertices.length;vertices.push(warehousePoint(u,a,roofY(a)-.12),warehousePoint(u,b,roofY(b)-.12),warehousePoint(u,b,roofY(b)-.72),warehousePoint(u,a,roofY(a)-.72));indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  mesh('Warehouse roof · steel truss',vertices,indices,'#655b45',506,false,'metal');components[components.length-1].doubleSided=true;
 }
 // Mesh s is a multiplier; platform s and path fields are metre dimensions.
 // Native breakable crates keep their stock size and stacked spacing.
 for(const c of components){
  c.p=c.p.map(n=>n*WAREHOUSE_SIZE) as Point;
  if(c.s)c.s=c.s.map(n=>n*WAREHOUSE_SIZE) as Point;
  else if(c.t==='mesh')c.s=[WAREHOUSE_SIZE,WAREHOUSE_SIZE,WAREHOUSE_SIZE];
  if(c.pts)c.pts=c.pts.map(q=>q.map((n,i)=>i<4?n*WAREHOUSE_SIZE:n) as typeof q);
  for(const key of ['len','rise','w','deck'] as const)if(c[key]!==undefined)c[key]!*=WAREHOUSE_SIZE;
 }
 return {components};
})();
