// An edited level must outlive a reload, even one whose text alone is longer than what a browser stores.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';

const KEY='solProtoUserLevels',ROOM=5*1024*1024,store=new Map();
const used=()=>[...store].reduce((n,[k,v])=>n+k.length+v.length,0);
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem(k,v){v=String(v);if(used()-(store.has(k)?k.length+store.get(k).length:0)+k.length+v.length>ROOM)throw new DOMException('full','QuotaExceededError');store.set(k,v);}};
globalThis.window={location:{search:'?lite'},addEventListener(){}};
const server=await createServer({configFile:false,appType:'custom',logLevel:'silent',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false,watch:null}});
try{
 let loads=0;const load=()=>server.ssrLoadModule(`/src/level.ts?library=${loads++}`);
 const grey=async name=>JSON.parse(await readFile(new URL(`../src/levels/${name}-greybox.json`,import.meta.url),'utf8'));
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
 console.log('PASS edited levels: plain JSON while it fits, packed when it does not, unchanged after a reload');
}finally{await server.close();}
