import type { CustomComponent, CustomLevelData } from '../level';
import type { BonusCourse } from './bonus-course-kit';

/** Source-owned image allowlist; editor data cannot request arbitrary URLs. */
const NIGHTWORKS_ART: Record<string,{file:string;unlit?:boolean;cutout?:boolean;repeat?:boolean}> = {
  'night-quarry-slate': {file:'nightworks-bonus/slate.webp',repeat:true},
};
export const NIGHTWORKS_TEXTURE_KINDS=Object.keys(NIGHTWORKS_ART);
export const nightworksArt=(kind:string|undefined)=>kind&&Object.prototype.hasOwnProperty.call(NIGHTWORKS_ART,kind)?NIGHTWORKS_ART[kind]:undefined;

/** Retain the puzzle's exact supported route and switch groups, replacing the
 * thin rectangular floor with textured, faceted stone above the native kit. */
function quarryShelf(c:CustomComponent):CustomComponent {
  const [w,h,d]=c.s!,top=c.p[1]+h/2,vertices:number[]=[],uvs:number[]=[],indices:number[]=[];
  const n=Math.max(2,Math.ceil(w/2.2));
  for(let i=0;i<=n;i++) {
    const x=-w/2+w*i/n,world=x+c.p[0],front=d/2+Math.sin(world*2.7)*.24,back=-d/2+Math.cos(world*1.9)*.22;
    const bottom=-1.15-Math.abs(Math.sin(world*1.4))*.85;
    for(const [y,z] of [[0,front],[0,back],[bottom,front*.78],[bottom-.3,back*.72]]){
      vertices.push(x,y,z);uvs.push(world/4,(z-y*1.4)/4);
    }
    if(i<n){const a=i*4,b=a+4;indices.push(a,b+1,b,a,a+1,b+1, a,b,a+2,b,b+2,a+2, a+1,a+3,b+1,b+1,a+3,b+3, a+2,b+2,b+3,a+2,b+3,a+3);}
  }
  indices.push(0,2,3,0,3,1,n*4,n*4+3,n*4+2,n*4,n*4+1,n*4+3);
  for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
  return {...c,p:[c.p[0],top,c.p[2]],s:undefined,vertices,indices,uvs,tex:'night-quarry-slate',color:'#c7ced8',emissive:'#090e1b'};
}

export function rebuildNightworksBonus(data:CustomLevelData):void {
  // The room keeps no background scenery: the generic themed-bonus art (group
  // 90) is dropped, and no rock decor, braziers or image mattes are added.
  const gameplay=data.components.filter(c=>c.grp!==90);
  data.components=gameplay.map(c=>{
    if(c.t==='pit')return {...c,invisible:true};
    if(c.t!=='mesh'||!c.s||c.solid===false)return c;
    // The high reveal gallery must keep its exact collider and visibility
    // circuit. No decorative duplicate is allowed to give the puzzle away.
    if(c.outline)return {...c,tex:'night-quarry-slate',color:'#adb8ce'};
    return quarryShelf(c);
  });
  // Without textured night rock in the room the Nightworks theme overrides no
  // longer apply, so every lit value is set here. The plain fog backdrop
  // replaces the painted night sky with the same colours.
  data.sky='night';data.keepPlayFog=true;
  data.atmosphere={fogEnabled:true,fogColor:'#1d2b49',fogNear:38,fogFar:155,
    ambientSky:'#92b1ec',ambientGround:'#444255',ambientIntensity:1.4,
    sunColor:'#b9d4ff',sunIntensity:1.7,fillColor:'#e8b46f',fillIntensity:.6,
    shadowStrength:.68,drawDistance:340,backdrop:'fog',fallbackTop:'#111d36',fallbackBottom:'#304666'};
}

/** Single-tier deliveries cannot replace the fuse cap or retained arrow.
 * Keep both original elevated targets and their independent reveal circuit. */
export function arrangeNightworksBonusCrates(course:BonusCourse):void {
  const C=course.data.components;
  const row=(name:string,x:number,count:number)=>{
    for(let i=0;i<count;i++)C.push({t:'crate',kind:'wood',
      p:[x+i*.96,0,0],grp:2,nm:`Fuse Store cargo / ${name} / ${i+1}`});
  };
  row('arrival',-4.44,4);
  row('refuge',15.96,2);
  row('dispatch',54.04,3);
  row('exit',63.04,3);
  const parcel=C.find(c=>c.nm==='Room 2 return: upper parcel')!;
  parcel.p[0]=39.92;
  course.rooms[1].crates.find(c=>c.role==='upper parcel')!.x=39.92;
  const name='Room 2 return: upper wood';
  C.push({t:'crate',kind:'wood',p:[38.96,9.6,0],grp:21,outline:true,nm:name});
  course.rooms[1].crates.push({role:'upper wood',name,x:38.96,y:9.6,kind:'wood'});
}
