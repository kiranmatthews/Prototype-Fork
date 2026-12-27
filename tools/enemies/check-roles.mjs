// Optional, one fresh process at a time. Each real level/player test owns
// browser globals and the full set of built-in level sources.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withEnemyModules } from './role-harness.mjs';

const aliases={striker:'high-punch',carrier:'carrier-grip',turtle:'spring',stompOnly:'stomp-only'};
let roles;
await withEnemyModules(async server=>{
  const {ENEMY_KINDS}=await server.ssrLoadModule('/src/enemies/types.ts');
  roles=[...ENEMY_KINDS,'grindosaurus'];
});
const requested=process.argv.slice(2);
for(const key of requested){
  if(!roles.includes(key))throw new Error('Unknown enemy '+key+'. Choose from '+roles.join(', '));
}
const selected=requested.length?[...new Set(requested)]:roles;
const failed=[];
for(const key of selected){
  const file=fileURLToPath(new URL('./check-'+(aliases[key]??key)+'.mjs',import.meta.url));
  const start=performance.now();
  const {status,error}=spawnSync(process.execPath,[file],{stdio:'inherit'});
  if(error)throw error;
  if(status!==0)failed.push(key);
  console.log(status===0?'PASS':'FAIL',key,((performance.now()-start)*.001).toFixed(1)+'s');
}
if(failed.length)throw new Error('Failed role checks for '+failed.join(', '));
console.log('Passed all '+selected.length+' selected enemy checks.');
