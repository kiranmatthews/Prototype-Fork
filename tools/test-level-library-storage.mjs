// An edited level must outlive a reload, even one whose text alone is longer than what a browser stores.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';

const KEY='solProtoUserLevels',ROOM=5*1024*1024,store=new Map();
const used=()=>[...store].reduce((n,[k,v])=>n+k.length+v.length,0);
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem(k,v){v=String(v);if(used()-(store.has(k)?k.length+store.get(k).length:0)+k.length+v.length>ROOM)throw new DOMException('full','QuotaExceededError');store.set(k,v);},removeItem:k=>store.delete(k),key:i=>[...store.keys()][i]??null,get length(){return store.size;}};
globalThis.window={location:{search:'?lite'},addEventListener(){}};
const {packLibrary}=await import('../src/levelLibraryText.ts');
const server=await createServer({configFile:false,appType:'custom',logLevel:'silent',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false,watch:null}});
try{
 let loads=0;const load=()=>server.ssrLoadModule(`/src/level.ts?library=${loads++}`);
 const grey=async name=>JSON.parse(await readFile(new URL(`../src/levels/${name}-greybox.json`,import.meta.url),'utf8'));
 const plain=(id,more)=>({id,name:id,data:{v:1,name:id,spawn:[0,1,0],killY:-20,components:[{t:'platform',p:[0,-.5,0],s:[20,1,20]},{t:'gate',p:[0,0,-8]}],...more}});
 const small={id:'small',name:'Klein – 小さい 🥭 "é"',data:{v:1,name:'Klein – 小さい 🥭 "é"',spawn:[0,1,0],killY:-20,components:[{t:'platform',p:[0,-.5,0],s:[20,1,20]},{t:'gate',p:[0,0,-8]}]}};
 let api=await load();
 assert.equal(api.setUserLevels([small]),true);
 assert.equal(store.get(KEY),JSON.stringify(api.getUserLevels()),'a library that fits is plain JSON');
 for(const name of ['ripcord-river','uga-ambush']){
  const big={id:`${name}-copy`,name:`${name} copy`,data:await grey(name)};
  assert.equal(api.setUserLevels([small,big]),true,`an edited copy of ${name} was not kept`);
  assert.equal(api.userLevelStorageHealthy(),true);
  const before=api.getUserLevels(),text=JSON.stringify(before),kept=store.get(KEY).length;
  api=await load(); // the page is opened again
  assert.deepEqual(api.getUserLevels(),before,`${name}: another level came back than was stored`);
  console.log(`${name}: ${(text.length/1e6).toFixed(2)} million characters, stored in ${(kept/1e6).toFixed(2)}`);
 }
 // Too much even so: this session keeps the edit for an export, the store keeps what it had.
 const had=store.get(KEY),big=api.getUserLevels();store.set('else','x'.repeat(ROOM-used()-4));
 assert.equal(api.setUserLevels([...big,{id:'tribal-copy',name:'one more',data:await grey('tribal-run')}]),false);assert.equal(api.userLevelStorageHealthy(),false);
 assert.equal(store.get(KEY),had);assert.equal(api.getUserLevels().length,3);store.delete('else');
 // Back to a library that fits: plain JSON again.
 api=await load();assert.equal(api.setUserLevels([small]),true);assert.equal(JSON.parse(store.get(KEY))[0].name,small.name);
 // More than getUserLevels accepts, though packed it would fit: refused as well, or it would be gone after a reload.
 const crowd=Array.from({length:21},(_,i)=>plain(`crowd-${i}`,{components:Array.from({length:10_000},()=>({t:'platform',p:[0,-.5,0],s:[20,1,20]}))}));
 assert.equal(api.setUserLevels([small,...crowd]),false);assert.equal(api.userLevelStorageHealthy(),false);
 api=await load();assert.deepEqual(api.getUserLevels().map(level=>level.id),['small'],'what was stored before is still there');

 // A page from before packing (a rolled back release) cannot read a packed library. With its first save it moves the text aside.
 const course=await grey('ripcord-river'),aside=()=>[...store.keys()].filter(key=>key!==KEY&&key!=='else');
 store.clear();api=await load();assert.equal(api.setUserLevels([small,plain('mine'),{id:'river',name:'river',data:course}]),true);
 const packed=store.get(KEY),kept=api.getUserLevels();assert.notEqual(packed[0],'[');
 const olderPage=(...levels)=>{store.clear();store.set(`${KEY}Recovery.v1:${packed.length}:1:2`,packed);store.set(KEY,JSON.stringify(levels));};
 olderPage(plain('mine',{killY:-31}),plain('new-there'));
 api=await load();let back=api.getUserLevels();
 assert.deepEqual(back.map(level=>[level.id,level.name,level.data.killY]),[['mine','mine',-31],['new-there','new-there',-20],['small',small.name,-20],['u1','Recovered: mine',-20],['river','river',course.killY]],'its levels come back, beside what the older page saved');
 assert.deepEqual(back[4],kept[2]);assert.equal(aside().length,1,'nothing is removed before it is stored');
 assert.deepEqual((api=await load()).getUserLevels(),back,'and they come back again until then');
 assert.equal(api.setUserLevels(api.getUserLevels()),true);assert.equal(aside().length,0);
 assert.deepEqual((api=await load()).getUserLevels(),back,'afterwards they are part of the library, once');
 // No room for both texts: the new one takes the place of the old one. No room at all: everything stays as it was.
 olderPage(plain('new-there'));store.set('else','x'.repeat(ROOM-used()-5000));api=await load();
 assert.equal(api.setUserLevels(api.getUserLevels()),true);assert.equal(aside().length,0);assert.equal((await load()).getUserLevels().length,4);
 olderPage(plain('new-there'));store.set('else','x'.repeat(ROOM-used()-5000));api=await load();const both=new Map(store);
 assert.equal(api.setUserLevels([...api.getUserLevels(),{id:'one-more',name:'one more',data:await grey('tribal-run')}]),false);assert.deepEqual(store,both);
 // A text that is damaged, or holds a level this page cannot read, stays where it is.
 for(const [why,text] of [['half of it is missing',packed.slice(0,packed.length>>1)],['one level is not readable',packLibrary(JSON.stringify([small,{id:'odd',name:'odd',data:{v:99}}]))],['another kind of text','[{"id":"x"}]']]){
  store.clear();store.set(`${KEY}Recovery.v1:7:1:2`,text);store.set(KEY,JSON.stringify([plain('mine')]));api=await load();
  assert.equal(api.setUserLevels([...api.getUserLevels(),plain('more')]),true);assert.equal(api.getUserLevels().length,2,why);assert.equal(store.get(`${KEY}Recovery.v1:7:1:2`),text,why);
 }
 store.clear();store.set(KEY,packed.slice(0,-1000));api=await load();assert.equal(api.getUserLevels().length,0);
 assert.equal(api.setUserLevels([small]),true);assert.equal(store.get(aside()[0]),packed.slice(0,-1000),'a damaged library is moved aside, not lost');
 console.log('PASS edited levels: plain JSON while it fits, packed when it does not, unchanged after a reload, and back after an older page');
}finally{await server.close();}
