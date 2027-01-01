// node tools/enemies/measure-contact.mjs [kind …]
// Offline diagnostic. Compare the ordinary body contact limit to Boneman's
// full movement hull and the posed triangles at the same height. A positive
// value is visible separation on a separating axis. A negative value is
// forgiveness. A convex outline bridges gaps between parts. This cannot
// certify individual fingers, attack arcs, spins or stomps.
import assert from 'node:assert/strict';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';
import { withEnemyModules } from './role-harness.mjs';

const kinds=process.argv.slice(2);
await withEnemyModules(async server=>{
  const {ENEMY_KINDS}=await server.ssrLoadModule('/src/enemies/types.ts');
  const {needsBodyFit}=await server.ssrLoadModule('/src/enemies/body.ts');
  if(!kinds.length)kinds.push(...ENEMY_KINDS.filter(needsBodyFit));
  for(const k of kinds)assert.ok(ENEMY_KINDS.includes(k),'Unknown enemy '+k);
});

function outline(points){
  const data=points.sort((a,b)=>a.x-b.x||a.z-b.z), result=[];
  for(let sign=0;sign<2;sign++){
    const floor=result.length;
    for(const c of data){
      while(result.length>floor+1){
        const b=result[result.length-1],a=result[result.length-2];
        if((b.x-a.x)*(c.z-a.z)>(c.x-a.x)*(b.z-a.z)+1e-10)break;
        result.pop();
      }
      result.push(c);
    }
    result.pop();
    data.reverse();
  }
  return result;
}

// Clip each triangle to the slab occupied by Boneman before projecting onto
// the floor. Otherwise a wide base can conceal a hit beside a tapered head.
function slice(vertices,indices,y,height,half){
  const points=vertices.filter(p=>p.y>=y-1e-6&&p.y<=y+height+1e-6);
  for(let i=0;i<indices.length;i++){
    const a=vertices[indices[i]],b=vertices[indices[i%3===2?i-2:i+1]];
    for(const plane of [y,y+height])if((a.y-plane)*(b.y-plane)<0)
      points.push(a.clone().lerp(b,(plane-a.y)/(b.y-a.y)));
  }
  if(points.length<3)return;
  const poly=outline(points);
  const axes=[];
  function add(nx,nz){
    const limit=Math.max(...poly.map(p=>nx*p.x+nz*p.z))+half.x*Math.abs(nx)+half.z*Math.abs(nz);
    axes.push({nx,nz,limit});
  }
  add(1,0);add(-1,0);add(0,1);add(0,-1);
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const length=Math.hypot(b.x-a.x,b.z-a.z);
    if(length>1e-8)add((b.z-a.z)/length,(a.x-b.x)/length);
  }
  return (x,z)=>{
    let gap=-Infinity;
    for(const a of axes)gap=Math.max(gap,x*a.nx+z*a.nz-a.limit);
    return gap;
  };
}

const id='body-contact';
const levelEntry={id,name:id,data:{v:1,name:id,killY:-10,spawn:[0,.03,9],components:[
  {t:'platform',p:[0,-.5,-6],s:[74,1,88]},
  ...kinds.map(foe=>({t:'enemy',foe,p:[0,0,0]})),
  {t:'gate',p:[0,0,-34]}
]}};
const vitePlugins=[{name:'contact-measure',config:()=>({cacheDir:'node_modules/.vite-contact-measure',
  server:{hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true,include:[]}})}];
const stats=()=>({samples:0,separated:0,over8cm:0,emptySlab:0,largestGap:0});
await withSkateRuntime(async({THREE:T,level,player,server,CONST})=>{
  const {enemyBodyHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const dt=CONST.fixedStep,hurt=new T.Box3(),point=new T.Vector3();
  const half=player.hitboxHalf,size=new T.Vector3(half.x,half.y,half.z).multiplyScalar(2),total=stats();
  const actors=level.enemies.slice();
  console.log('Player hull in metres',size.toArray());
  for(const e of actors){
    // Run one at a time to avoid occlusion or separation from another actor.
    level.enemies.splice(0,level.enemies.length,e);
    level.time=0;
    const {kind,group}=e,mesh=group.getObjectByName('Proxy');
    assert.ok(mesh?.isSkinnedMesh,kind+' needs a skinned proxy for this diagnostic');
    const vertices=Array.from({length:mesh.geometry.attributes.position.count},()=>new T.Vector3());
    const hit=(x,z,y)=>{
      point.set(x+group.position.x,y+half.y+group.position.y,z+group.position.z);
      hurt.setFromCenterAndSize(point,size);
      return enemyBodyHits(e,enemyHurtBox(hurt,hurt));
    };
    const row=stats(),states=new Set();
    let active=0;
    for(let tick=0;tick<288;tick++){
      const pp=level.playerPos;
      const x=tick<65?.4:tick<120?2:tick<186?-1:.4,z=tick<60?8:tick<109?5:tick<162?2:tick<195?.3:tick<215?-2:6;
      pp.set(x,0,z);
      level.enemyTargetLive=level.enemyTargetGrounded=true;
      if(kind==='antiAir'){
        pp.y=Math.min(2.2,Math.max(0,(tick%90-14)*.17));
        pp.z=0;level.enemyTargetGrounded=pp.y===0;
      }
      level.time+=dt;level.updateEnemies(dt);
      if(!e.touchHurt||!e.alive||active++%5)continue;
      group.updateMatrixWorld(true);
      states.add(e.state);
      for(let i=0;i<vertices.length;i++)
        mesh.getVertexPosition(i,vertices[i]).applyMatrix4(mesh.matrixWorld).sub(group.position);
      const height=e.box.max.y-group.position.y,c=e.mind.contactBox;
      const cx=(c.max.x+c.min.x)*.5-group.position.x,cz=(c.max.z+c.min.z)*.5-group.position.z;
      for(const [tier,y] of [['below',-size.y+.17],['base',0],['mid',height*.48],['top',height-.16]]){
        // Probe the same four heights even where no body is visible, and
        // report contacts with completely empty slabs separately.
        const gap=slice(vertices,mesh.geometry.index.array,y,size.y,half);
        for(let angle=0;angle<360;angle+=5){
          const phi=Math.PI*angle/180,dx=Math.sin(phi),dz=Math.cos(phi);
          let lo=0,hi=3;
          // This measures the boundary around the main contact. Separate
          // islands along a ray can be missed by binary subdivision.
          for(let step=0;step<17;step++){
            const r=(lo+hi)*.5;
            if(hit(cx+dx*r,cz+dz*r,y))lo=r;
            else hi=r;
          }
          if(!lo)continue;
          if(!gap){row.emptySlab++;continue;}
          const d=gap(cx+dx*lo,cz+dz*lo);
          row.samples++;
          if(d>1e-6)row.separated++;
          if(d>.08)row.over8cm++;
          if(d>row.largestGap){
            row.largestGap=d;
            row.worst={tick,state:e.state,tier,angle};
          }
        }
      }
    }
    for(const key of ['samples','separated','over8cm','emptySlab'])total[key]+=row[key];
    total.largestGap=Math.max(total.largestGap,row.largestGap);
    console.log(kind,JSON.stringify({...row,states:[...states]}));
  }
  level.enemies.splice(0,level.enemies.length,...actors);
  console.log('All',JSON.stringify(total));
},{levelEntry,vitePlugins});
