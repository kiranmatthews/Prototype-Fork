import type {CustomComponent,CustomLevelData} from '../level';
type P=[number,number,number];
/** Open-ended periodic architecture. No vault, floor matte or height fog can
 * reveal a top/bottom. The neighbouring cells use this exact native geometry. */
export function withSpaghettiCavern(source:CustomLevelData):CustomLevelData {
 const data=structuredClone(source),C=data.components,loop=data.verticalLoop!;
 for(const c of C)if(['platform','vertramp','ramp'].includes(c.t))c.emissive??='#24343c';
 const far=Math.min(...C.filter(c=>c.nm==='Periodic corridor end').map(c=>c.p[2]));
 const near=Math.max(42,...C.filter(c=>c.nm==='Periodic corridor end').map(c=>c.p[2]));
 const put=(c:CustomComponent)=>C.push({grp:90,solid:false,scenerySolid:false,castShadow:false,...c});
 const mesh=(nm:string,p:P,v:number[],indices:number[],color:string,tex='solid' as CustomComponent['tex'])=>
  put({t:'mesh',nm,p,vertices:v,indices,color,tex,doubleSided:true,emissive:nm.includes('amber')?'#b28a42':'#1c2b39'});
 // Broad textured wall panels retain vertical rhythm across the seam.
 for(const side of [-1,1]){
  const x=side*52;
  mesh('Endless cavern / basalt curtain',[0,0,0],[x,loop.minY,near,x,loop.minY,far,x,loop.minY+loop.height,far,x,loop.minY+loop.height,near],[0,1,2,0,2,3],'#594654','spaghetti-cavern');
  for(let z=24;z>far;z-=112){
   // Faceted pilasters, four repeating strata, no overhead cap.
   const halfStratum=loop.height/8;
   for(let y=loop.minY+halfStratum;y<loop.minY+loop.height;y+=halfStratum*2){
    const vertices=[-1.3,-halfStratum,-3,1.3,-halfStratum,-3,2,-halfStratum,0,1.3,-halfStratum,3,-1.3,-halfStratum,3,-2,-halfStratum,0,
     -1.3,halfStratum,-3,1.3,halfStratum,-3,2,halfStratum,0,1.3,halfStratum,3,-1.3,halfStratum,3,-2,halfStratum,0],indices:number[]=[];
    for(let j=0;j<6;j++){const k=(j+1)%6;indices.push(j,k,j+6,k,k+6,j+6);}
    mesh('Endless cavern / fluted iron pier',[side*50.4,y,z],vertices,indices,'#987a7a','spaghetti-basalt');
    mesh('Endless cavern / amber seam marker',[side*48.5,y,z],[-.1,-.9,-1,.1,-.9,-1,.1,.9,-1,-.1,.9,-1],[0,1,2,0,2,3],'#eac78a');
   }
  }
 }
 const markedRoute=C.some(c=>c.nm==='Lantern itinerary / direction');
 for(const c of [...C])if(!markedRoute&&c.t==='platform'&&c.s&&(/\/ step /.test(c.nm??'')||c.nm?.includes('reward balcony')||c.nm?.includes('high vault'))){
  const y=c.p[1]+c.s[1]/2+.018,x=c.p[0],z=c.p[2];
  // Small gilded landing marks make the deliberate jump route legible from
  // the much quieter recovery islands. They are ordinary authored meshes.
  mesh('Lanternworks / landing inlay',[x,y,z],[-2.4,0,1,0,0,-2,2.4,0,1,0,0,.1],[0,1,3,1,2,3],'#dfbf7b');
  if(c.nm?.endsWith('/ step 1')||c.nm?.includes('high vault'))for(const side of [-1,1]){
   const px=x+side*(c.s[0]/2-1.1);
   mesh('Lanternworks / amber lantern',[px,y+5,z],[-.65,0,0,0,0,.65,.65,0,0,0,0,-.65,0,1.1,0,0,-.8,0],
    [0,1,4,1,2,4,2,3,4,3,0,4,1,0,5,2,1,5,3,2,5,0,3,5],'#efbe69');
   mesh('Lanternworks / hanging stem',[px,y,z],[-.07,0,0,.07,0,0,.07,4.2,0,-.07,4.2,0],[0,1,2,0,2,3],'#8c6855');
  }
 }
 data.atmosphere={backdrop:'fog',fogEnabled:true,fogNear:80,fogFar:310,fogColor:'#382c42',drawDistance:640,
  ambientSky:'#dfcbd1',ambientGround:'#9e8375',ambientIntensity:1.45,
  sunColor:'#ffe3b7',sunIntensity:1.3,sunDirection:[.4,.85,.3],fillColor:'#cba7bd',fillIntensity:.7,shadowStrength:.45};
 return data;
}
