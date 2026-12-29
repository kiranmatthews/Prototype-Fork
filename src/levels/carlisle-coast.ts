import type {CustomComponent,CustomLevelData} from '../level';
import {buildAmbushTrail} from './ambush-trail';
import {buildCarlisleArt,CARLISLE_ART_GROUPS} from './carlisle-coast-art';
import {buildCarlisleRockTerrain} from './carlisle-rock-terrain';
import {buildCarlisleChannelRock} from './carlisle-channel-rock';
import {buildAmbushCargo} from './ambush-crate-arrangement';
import {buildAmbushCrossing} from './ambush-crossing';
import originalEntry from '../../tools/carlisle-coast/original-course.json';

// Cut the route and place its cargo before sculpting. The rock edges,
// collision, overhanging turf and dressing all see the same footprints.
const original=originalEntry.data as unknown as CustomLevelData;
const range=(a:number,b:number)=>Array.from({length:b-a+1},(_,i)=>a+i);
export const CARLISLE_REMOVED_PARK_INDICES=[1,...range(20,30),...range(71,86),...range(121,123),175,176,...range(242,253),276,490,493,499,502];
// The old invisible beams followed the edges of the uncut rectangular
// streets. Use the actual grindable edges of the new terrain instead.
const removed=new Set([...CARLISLE_REMOVED_PARK_INDICES,376,377,378,382,383,...range(394,397),401,498]);
export const CARLISLE_ORIGINAL_INDICES=original.components.flatMap((c,i)=>
  removed.has(i)||['crate','comboorb','wumpa'].includes(c.t)||(c.t==='rail'&&c.invisible)?[]:[i]);
const C:CustomComponent[]=CARLISLE_ORIGINAL_INDICES.map(index=>{
 const c=JSON.parse(JSON.stringify(original.components[index])) as CustomComponent;
 c.nm=`Test Course ${index}`;
 if(index===92)c.cameraCutaway=true;
 // Native analytic halfpipe floor shares its support plane with the sculpt.
 // The presentation helper biases only the flat floor behind that solid.
 if(index===95)c.rise=4.5;
 if(index===69){c.p[0]=0;c.s![0]=22;}
 if(c.t==='platform'||c.t==='ramp'||c.t==='wall'||c.t==='vertramp'){
  if(c.tex!=='wood'){c.tex='coast-bedrock';c.color='#ddd3ba';}
 }
 if(c.t==='wall')c.invisible=true;
 if(c.t==='rail')c.color='#b9ad8d';
 return c;
});

const at=(index:number)=>C[CARLISLE_ORIGINAL_INDICES.indexOf(index)];
const crossing=buildAmbushCrossing(at);
const {terrain,extra}=buildAmbushTrail(at);
const nativeIndices=[...CARLISLE_ORIGINAL_INDICES,...terrain.map((_,i)=>original.components.length+i)];
C.push(...terrain);
const boxLayout=buildAmbushCargo([...C,...extra]);
export const CARLISLE_CRATE_SECTIONS=boxLayout.sections;
export const CARLISLE_CRATES=boxLayout.components;
export const CARLISLE_NATIVE_TERRAIN=C.map(c=>JSON.parse(JSON.stringify(c)) as CustomComponent);
const protectedPoints: [number,number,number][]=[...boxLayout.components,...[...C,...extra,...crossing].filter(c=>
 ['enemy','checkpoint','gate','crystal','clock','stone','crusher','wumpa'].includes(c.t))].flatMap(c=>{
 const points: [number,number,number][]=[c.p];
 if(c.t==='enemy')for(const side of [-1,1])points.push([c.p[0]+side*(c.range??2.5),c.p[1],c.p[2]]);
 // Follow the full patrol. A protected centre alone still leaves a
 // rolling stone going through air at the scallops on either end.
 if(c.t==='stone'&&c.range)for(let z=-c.range;z<=c.range;z+=3)
  points.push([c.p[0],c.p[1],c.p[2]+z]);
 // Respawn resolves the checkpoint crate by stepping one metre to its left.
 if(c.t==='checkpoint')points.push([c.p[0]-1.05,c.p[1],c.p[2]]);
 return points;
});
// A broad left shelf holds the complete Quayside stone and its approach.
protectedPoints.push([-4.95,-22,-1187], [-4.95,-22,-1191.5]);
// Preserve the straight start from the checkpoint to the lift approach.
protectedPoints.push([-4,-13,-1542], [-4,-12,-1548], [-4,-11,-1553],
 [-4,-19,-1567], [-4,-19,-1573], [-4,-19,-1579]);
// A runner can turn towards the elevator or spring as soon as the
// landing starts. Keep both paths open past the guard's shoulders.
protectedPoints.push([4.9,-19,-1603], [4.9,-19,-1608], [4.9,-19,-1613]);
// Keep the full width of the bowl under both carved gateposts.
for(const side of [-1,1])protectedPoints.push([side*8.2,-26.4,-1662]);
// Keep the natural cliff edge outside the approach to the spur rail.
protectedPoints.push([-4.9,-13,-1484], [-4.9,-13,-1489], [-4.9,-13,-1494]);
// Leave the whole S through the presses open to a runner who makes the
// lane change immediately. The slower line reaches the edge much earlier.
protectedPoints.push([149,-26,-1817], [149,-26,-1822], [155,-26,-1852], [155,-26,-1858]);
// A long diagonal ollie off the right stall still carries left after
// the timber ends. Keep that run-out continuous into the left pier.
protectedPoints.push([146,-26,-2037], [146,-26,-2043], [146,-26,-2049], [146,-26,-2054]);
// The gem spawns beside the pad. Keep the stone flat all the way
// through that line, including the braking distance beyond the gate.
for(const d of [2293,2298,2303,2308,2311])protectedPoints.push([156.7,-26,-d]);
const sculpted:CustomComponent[]=[];
const floorAtNative=(c:CustomComponent,x:number,z:number):number|null=>{
 if(c.t==='platform'&&c.s&&Math.abs(x-c.p[0])<=c.s[0]/2+.01&&Math.abs(z-c.p[2])<=c.s[2]/2+.01)return c.p[1]+c.s[1]/2;
 if(c.t==='ramp'&&Math.abs(x-c.p[0])<=(c.w??12)/2+.01&&Math.abs(z-c.p[2])<=(c.len??12)/2+.01)
  return c.p[1]+(c.rise??0)*((c.p[2]+(c.len??12)/2-z)/(c.len??12));
 return null;
};
const joinedEnds=(c:CustomComponent,index:number)=>{
 if(c.t!=='platform'&&c.t!=='ramp')return {near:true,far:true};
 const east=index>=49&&index<=56,half=east?c.s![0]/2:c.t==='ramp'?(c.len??12)/2:c.s![2]/2;
 const joined=(side:number)=>{
  const x=c.p[0]+(east?side*(half+.08):0),z=c.p[2]+(east?0:side*(half+.08));
  const ownY=c.t==='ramp'?c.p[1]+(c.rise??0)*(.5-side*.5):c.p[1]+c.s![1]/2;
  return CARLISLE_NATIVE_TERRAIN.some(other=>other.nm!==c.nm&&floorAtNative(other,x,z)!==null&&Math.abs(floorAtNative(other,x,z)!-ownY)<.8);
 };
 return {near:joined(1),far:joined(-1)};
};
for(let i=0;i<C.length;i++){
 const native=C[i],built=buildCarlisleRockTerrain(native,nativeIndices[i],protectedPoints,joinedEnds(native,nativeIndices[i]));
 C[i]=built.surfaces[0];C[i].nm=native.nm;
 for(const d of built.dressing){d.tex=d.tex==='coast-moss'?'coast-turf':'coast-bedrock';sculpted.push(d);}
 C[i].tex=C[i].t==='mesh'?'coast-terrain':C[i].tex;
 // The reusable worn-board kit follows each native timber collider. Keep the
 // original wood marker during sculpting so these never become rock solids.
 if(native.tex==='wood'||native.t==='mover'||native.t==='pendulum')C[i].tex='coast-timber';
 // The bridge kit leaves the playable low route clear of foreground stilts.
 if(nativeIndices[i]===53)C[i].tex='bridge-timber';
}
export const CARLISLE_SCULPTED_SURFACES=C.filter(c=>c.t==='mesh');
export const CARLISLE_SCULPTED_DRESSING=sculpted;
const art=buildCarlisleArt(CARLISLE_NATIVE_TERRAIN,nativeIndices,sculpted);
art.push(...CARLISLE_NATIVE_TERRAIN.filter(c=>c.t==='vertramp').flatMap(buildCarlisleChannelRock));
// The solid rock carries the grass/stone blend. Retain only the genuinely
// overhanging tongues from the authoring cap; no flat duplicated paint plane.
const renderedDress=sculpted.flatMap(c=>{
 if(!c.nm?.startsWith('Carlisle moss cap'))return [c];
 const i=Number(c.nm.match(/\d+$/)?.[0]);
 const solid=C[nativeIndices.indexOf(i)];if(!solid.vertices||!c.vertices||!c.indices)return [];
 let shared=0;for(;shared<c.vertices.length/3;shared++){
  const n=shared*3;if(Math.abs(solid.vertices[n]-c.vertices[n])>.00002||Math.abs(solid.vertices[n+2]-c.vertices[n+2])>.00002||Math.abs(solid.vertices[n+1]+.003-c.vertices[n+1])>.00002)break;
 }
 const selected:number[]=[];for(let n=0;n<c.indices.length;n+=3)if(c.indices.slice(n,n+3).some(k=>k>=shared))selected.push(...c.indices.slice(n,n+3));
 if(!selected.length)return [];
 const map=new Map<number,number>(),ids:number[]=[],vertices:number[]=[],normals:number[]=[],uvs:number[]=[],colors:number[]=[];
 for(const k of selected){let id=map.get(k);if(id===undefined){id=map.size;map.set(k,id);vertices.push(...c.vertices.slice(k*3,k*3+3));normals.push(...c.normals!.slice(k*3,k*3+3));uvs.push(...c.uvs!.slice(k*2,k*2+2));colors.push(...c.colors!.slice(k*3,k*3+3));}ids.push(id);}
 return [{...c,vertices,normals,uvs,colors,indices:ids,nm:`Carlisle torn turf lip ${i}`}];
});
C.push(...crossing,...extra,...boxLayout.components,...boxLayout.pedestal,...renderedDress,...art);

export const CARLISLE_COAST_LEVEL:CustomLevelData={
 ...JSON.parse(JSON.stringify(original)),name:'Carlisle Coast',crateLayoutRevision:1,
 // A wider trail view keeps the far lip of a drop and the next rail
 // together. The crossing's long lens takes over at the two bends.
 cameraRig:{camDist:8.4,camHeight:5.8,camPitch:19,camFov:56},cameraAirLift:.5,
 sky:'day',jungleAtmosphere:true,jungleDepthFade:false,jungleStyle:'painterly',keepPlayFog:true,
 atmosphere:{fogEnabled:true,fogNear:24,fogFar:102,fogColor:'#aea99a',
  ambientSky:'#d7daca',ambientGround:'#6d624d',ambientIntensity:1.3,
  sunColor:'#ffdfad',sunIntensity:1.55,fillColor:'#c3cebd',fillIntensity:.36,
  shadowStrength:.78,drawDistance:160,backdrop:'fog',fallbackTop:'#819588',fallbackBottom:'#c2c1a0'},
 medalTimes:{gold:180,silver:210,bronze:255},
 groups:[...(original.groups??[]),...boxLayout.groups,...CARLISLE_ART_GROUPS],components:C,
};
