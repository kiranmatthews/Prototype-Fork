import type {LevelEntry} from '../level';

// Only unchanged published snapshots follow the current source version.
// Fingerprints cover normalized data, including names and every component:
// Test Course and published Carlisle city snapshots, including the final box overhaul.
// Any local edit, including a renamed copy, retains its authored data.
const published = {
 'Test Course': [{length:31264,a:0x43b5749b,b:0x74039a85},{length:31233,a:0x55c65ad1,b:0xccd03e69},
  // Exact stock snapshot after combo retirement and the crate-size migration.
  // Do not strip the revision or approximate coordinates on edited copies.
  {length:31325,a:0xbf794e49,b:0x7775da73},
  // The same course with retired rewards converted to ordinary wood,
  // before and after combo and crate layout migration.
  {length:31228,a:0x8db06f6c,b:0xb8ae5e42},{length:31320,a:0x91bf6afa,b:0xf360fd94},
  {length:31197,a:0xf66d7ece,b:0xa2d4bb5e},{length:31289,a:0xf802f280,b:0x7488b448}],
 'Carlisle Coast': [{length:43404,a:0x0b964f30,b:0xda10f6d0},{length:512065,a:0xb9fcc40e,b:0x46790602},{length:6608581,a:0x561ad32d,b:0x0b52c33f},{length:6609364,a:0x175bba59,b:0x275d6919},{length:2206424,a:0x87923f0a,b:0x1dd4f258},{length:299391,a:0x7a75368f,b:0x3e171a3f},{length:2197562,a:0xb7369587,b:0x23c6c391},
  {length:2206370,a:0x20f109ec,b:0x5c885b28},{length:2197508,a:0x583ddc25,b:0x04685239},{length:299353,a:0xf3e388db,b:0x9c49c21d},
  {length:6609544,a:0xc4d5d8f3,b:0x337b52b1},
  {length:6605649,a:0x970e1027,b:0xe4faa4dd},
  {length:6605829,a:0xa85cab15,b:0x1fb411c5}],
} as const;
const checked=new WeakMap<object,boolean>();
export function isOriginalTestCourse(entry:LevelEntry):boolean {
 if(entry.id!=='test'||!entry.data||entry.data.edgeGrindingRevision===1||entry.data.name!==entry.name)return false;
 const signatures=entry.name==='Test Course'?published['Test Course']:
  entry.name==='Carlisle Coast'?published['Carlisle Coast']:undefined;
 if(!signatures)return false;
 // Registry entries are deeply frozen. Editable caller-owned copies must be
 // rechecked so an in-place edit cannot reuse a previously matching result.
 const cacheable=Object.isFrozen(entry.data);
 const previous=cacheable?checked.get(entry.data):undefined;
 if(previous!==undefined)return previous;
 const json=JSON.stringify(entry.data);let a=2166136261,b=2246822519;
 if(signatures.some(signature=>json.length===signature.length))for(let i=0;i<json.length;i++){const c=json.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,3266489917);}
 const match=signatures.some(signature=>json.length===signature.length&&(a>>>0)===signature.a&&(b>>>0)===signature.b);
 if(cacheable)checked.set(entry.data,match);
 return match;
}
