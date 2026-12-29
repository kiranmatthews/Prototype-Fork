import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createServer } from 'vite';
import * as THREE from 'three';
import { makeInput } from './jungle-cup-harness.mjs';

const fixture=await readFile(new URL('./test-crouch-jump-slam.mjs',import.meta.url),'utf8');
new Function('noop',fixture.slice(fixture.indexOf('function installHeadlessDom()'),fixture.indexOf('\nconst held'))+'\ninstallHeadlessDom();')(()=>{});
const server=await createServer({appType:'custom',logLevel:'silent',server:{middlewareMode:true,hmr:false,ws:false}});
const warn=console.warn,error=console.error;
console.warn=(...a)=>{if(!/failed|GLB|procedural skateboard/i.test(String(a[0])))warn(...a);};
console.error=(...a)=>{if(!/failed|GLB/i.test(String(a[0])))error(...a);};
const reports=[],failures=[];
const checkpointTripThresholds=new Map();
const referencePolicies=JSON.parse(await readFile(new URL('./fixtures/reference-edge-policies.json',import.meta.url),'utf8')).levels;
// Generated trig coordinates vary in their final bits across V8/platforms.
// Retain nanometre precision without making reviewed policies depend on libm.
const surfaceHash=c=>createHash('sha256').update(JSON.stringify(c,(_key,value)=>
  typeof value==='number'?Number(value.toFixed(9)):value)).digest('hex');
assert.equal(surfaceHash({p:[1.1,0,0]}),surfaceHash({p:[1.1+Number.EPSILON,0,0]}));
assert.notEqual(surfaceHash({p:[1.1,0,0]}),surfaceHash({p:[1.100001,0,0]}));
assert.notEqual(surfaceHash({edgeGrinding:false}),surfaceHash({edgeGrinding:true}));
const requested=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const ordinary=new Set(['platform','ramp','mesh','woodpath','mover','crumble','phasepad','spinbridge','trampoline','speedpad']);
// Concrete exceptions in the current authored courses, not blanket helper
// permissions. New disabled ordinary floors must fail this audit.
function reason(c,id){
  if(c.solid===false)return 'visual-only';
  if(c.groundSpeedLimit!==undefined)return 'authored soft ground: loose sand has no hard grindable coping';
  if(c.loopRadius!==undefined)return 'vertical loop owns its track';
  if(c.outOfBounds||c.lethal)return 'hazard / out-of-bounds surface';
  if(c.t==='trampoline'&&c.feetOnly===true)return 'a net for feet only: nobody gets here on his board';
  if(c.shoreProfile)return 'continuous beach/seabed shelf';
  if(c.t==='vertramp')return 'transition owns its explicit coping policy';
  if(c.t==='wall'||c.t==='wallpath')return 'architectural enclosure / containment';
  if(c.t==='rock')return 'scenic natural boulder';
  if(c.nm==='Showcase1ContinuousSandSeabed'||c.nm==='Jungle cove beach and seabed')return 'continuous beach/seabed';
  if(c.t==='platform'&&c.artProxy===true&&
    c.nm===checkpointTripThresholds.get(id+':'+c.grp)&&c.s?.join(',')===(id==='rumblewater-run'?'13.65,0.22,0.9':'10.5,0.22,0.9'))
    return 'mandatory checkpoint board-ejection ridge; the six entrance thresholds intentionally cannot be ground';
  if(id==='shore-thing'&&c.t==='mesh'&&/sand$/.test(c.tex)&&['Sand into the water','Floor of the cave','Little beach','Sand by the water','Foot of the bank','The other beach'].includes(c.nm))
    return 'loose sand running out into the water or up against a rock: it has no hard edge';
  if(id==='descent'&&c.nm==='oil slick')return 'traction/paint overlay on the road, not a separate lip';
  if(id==='codex-lab'&&c.nm==='Continuous ground stratum')return 'under the ground-floor reset volume';
  if(id==='hollowwake-descent'&&c.t==='mesh'&&c.invisible&&c.vert&&c.solidSides&&
    c.nm==='Seamless circular tunnel collision · no exposed coping')
    return 'continuous circular bore: invisible segment seams are not exposed grindable deck rims';
  if(id==='drowned-crown'&&c.t==='woodpath'&&c.artProxy===true&&
    c.nm==='Cargo jetty · continuous lower support beneath module turn')
    return 'buried joint support; the sampled Meshy deck surfaces retain their exposed grindable rims';
  if(id==='drowned-crown'&&c.nm==='Bilge bowl · continuous buried foundation')
    return 'buried support below the native transition; the exposed bowl lip uses its continuous coping';
  if(id==='dark'&&['The crescent: the horn to the right','Crossing 2','The gate stones: the quay'].includes(c.nm))
    return 'the islands before and behind a bar, whose rim his line meets at a slant: Grind, held for the bar, would take hold of the rim and carry him round it or along it into the night';
  if(id.startsWith('low-road-')){
    if(/^(The land|Ground (left|right) of the road)$/.test(c.nm))return 'hillside: earth and grass have no hard coping';
    if(/, what stops him$/.test(c.nm))return 'not drawn: it only stops a body';
    if(c.nm==='Guardrail contact')return 'the rail over it owns the grind';
  }
  if(id==='flats'&&['0,89.5,-75','0,89.5,-340'].includes(c.p.join(',')))return 'two explicitly authored legacy practice slabs';
  if(id==='jungle-minefield'){
    if(c.t==='platform'&&c.nm==='Continuous buried jungle soil'&&c.tex==='dirt')return 'continuous soil extends underneath the containment banks; no exposed coping';
    if(c.t==='mesh'&&c.nm==='Continuous enclosed tunnel collision'&&c.invisible)return 'continuous interior bore has no exposed edge';
    if(c.t==='mesh'&&((c.nm==='Waterlogged jungle floor'&&c.tex==='dirt')||
      (c.nm==='Worn root trail / safe footing'&&c.tex==='treehouse-loam')))
      return 'continuous mud/loam ground: the safe-trail surface is a soil overlay, not hard coping';
    if(c.t==='platform'&&c.nm==='Root-bound checkpoint clearing'&&c.tex==='treehouse-loam'&&c.s?.join(',')==='6.6,0.3,7.6')
      return 'buried loam clearing: its top is only 0.01m above the continuous soil';
  }
  if(id==='treehouse-trail'){
    if(['Opening safety foundation','Treehouse cabin floor support'].includes(c.nm))return 'buried/interior safety support';
    if(c.nm==='Treehouse stair flight support')return 'smooth collision proxy beneath stepped timber; visible handrails own the edge';
    if(/^(Seamless small beach|Continuous painted opening ground|Continuous sculpted planted|Visible shallow solid dirt bed|Opening ocean ·|Supported left forest shoulder|Supported distant forest bank|Sunlit forest earth beyond the finish|Climb summit · continuous buried stone berm)/.test(c.nm??''))
      return 'continuous natural ground, seabed or buried seam fill';
  }
  // Existing reference parks own explicit source grind networks. Permit only
  // their reviewed exact surfaces, never a blanket exception for new floors.
  if(referencePolicies[id]?.surfaceHashes.includes(surfaceHash(c)))return referencePolicies[id].reason;
  return null;
}
try{
  const {Level,BUILTIN_LEVELS}=await server.ssrLoadModule('/src/level.ts');
  const {RUMBLEWATER_REFUGES}=await server.ssrLoadModule('/src/levels/rumblewater-refuges.ts');
  const {RIPCORD_REFUGES}=await server.ssrLoadModule('/src/levels/ripcord-river.ts');
  for(const [id,rooms] of [['rolling-bones',RUMBLEWATER_REFUGES],['rumblewater-run',RIPCORD_REFUGES]])
    for(const room of rooms)checkpointTripThresholds.set(id+':'+room.grp,room.name+' board-catching threshold');
  const {Player}=await server.ssrLoadModule('/src/player.ts');
  const {CONST}=await server.ssrLoadModule('/src/tuning.ts');
  const {surfaceBoundaryEdges}=await server.ssrLoadModule('/src/surfaceEdges.ts');
  const player=new Player(new THREE.Scene());
  for(const entry of BUILTIN_LEVELS.filter(e=>e.id!=='warproom'&&(!requested.length||requested.includes(e.id)))){
    const start=performance.now(),level=new Level(new THREE.Scene(),entry);level.update(0);
    const data=level.builtFromData??level.captureData();
    const report={id:entry.id,components:data.components.length,disabled:[],meshes:0,boundaries:0,crosswise:0,activeRails:0,catches:0,uncaught:[],buildMs:Math.round(performance.now()-start)};
    try{
      for(const [index,c]of data.components.entries())if(c.edgeGrinding===false){
        const why=reason(c,entry.id);
        if(!why&&ordinary.has(c.t))failures.push({id:entry.id,index,name:c.nm,error:'unexplained disabled ordinary surface'});
        report.disabled.push({index,t:c.t,name:c.nm,reason:why??'non-floor scenery'});
      }
      const meshes=new Set([...level.groundMeshes,...level.obstacleEdgeMeshes,...level.dynamicSurfaceEdges.map(b=>b.mesh)]);
      const live=level.grindRails.filter(r=>r.grindable);
      for(const mesh of meshes){
        const c=level.builtFromData?.components[mesh.userData.editorIdx];
        if(c&&(!ordinary.has(c.t)||c.solid===false||c.edgeGrinding===false||c.loopRadius!==undefined||c.invisible&&c.edgeGrinding!==true))continue;
        if(mesh.userData.edgeGrinding===false||mesh.userData.finishPad||mesh.userData.startWarpPad)continue;
        // Native analytic transitions have their own authored copings.
        if(mesh.userData.vert===true)continue;
        const boundaries=surfaceBoundaryEdges(mesh);
        // (down a hill road the guardrail owns the edge it stands over)
        const edges=boundaries.filter(([a,b])=>level.edgeFollowsTravel(a,b)&&!level.edgeUnderGuardrail(a,b));
        report.crosswise+=boundaries.length-edges.length;
        const owned=level.surfaceEdgeRails.filter(r=>level.surfaceEdgeOwners.get(r)===mesh);
        const dynamic=level.dynamicSurfaceEdges.find(b=>b.mesh===mesh);
        if(dynamic&&!dynamic.active()){
          if((edges.length&&!owned.length)||owned.some(r=>r.grindable))failures.push({id:entry.id,name:c?.nm,error:'inactive platform rim missing or still catchable'});
          continue;
        }
        report.meshes++;
        if(!c?.ridgeGrinding)for(const rail of owned){
          // Generated paths sit 5 cm above the source surface.
          const points=rail.points.map(p=>p.clone().setY(p.y-.05));
          if(points.slice(1).some((end,i)=>!level.edgeFollowsTravel(points[i],end)))
            failures.push({id:entry.id,name:c?.nm??mesh.name,error:'crosswise edge generated a grind'});
        }
        for(const [a,b]of edges){
          const point=a.clone().lerp(b,.5);point.y+=.05;report.boundaries++;
          if(!live.some(r=>r.closest(point).distance<.211))failures.push({id:entry.id,name:c?.nm??mesh.name,error:'missing grind boundary',point:point.toArray()});
        }
        const rails=owned.filter(r=>r.grindable&&r.totalLength>3).sort((a,b)=>b.totalLength-a.totalLength);
        if(!rails.length)continue;
        let caught=false;
        attempts:for(const rail of rails.slice(0,3))for(const fraction of [.4,.2,.8])for(const side of [0,.35,-.35]){
          const t=rail.totalLength*fraction,position=rail.pointAt(t),heading=rail.tangentAt(t);
          position.y+=.15;const planar=Math.hypot(heading.x,heading.z);
          if(planar){position.x+=heading.z/planar*side;position.z-=heading.x/planar*side;}
          if(level.finishGlow.containsPoint(position))continue;
          player.pos.copy(position);player.settle(level,heading);player.pos.copy(position);player.prevPos.copy(position);
          player.camDir.copy(heading);player.state='air';player.grounded=false;
          player.freeSkate=player.airFromSkate=true;player.speed=8;player.vVel=0;
          player.step(CONST.fixedStep,makeInput({grindHeld:true,grindPressed:true}),level);
          if(player.state==='grind'){caught=true;report.catches++;break attempts;}
        }
        const lethal=player.state==='dead'&&(player.pos.y<level.killY||level.killBoxes.some(box=>box.intersectsBox(player.playerBox)));
        if(!caught&&!lethal)report.uncaught.push({name:c?.nm??mesh.name,index:mesh.userData.editorIdx,railLengths:rails.slice(0,3).map(r=>r.totalLength),state:player.state});
      }
      report.activeRails=live.length;reports.push(report);
      if(referencePolicies[entry.id]){
        const policy=referencePolicies[entry.id];
        assert.equal(data.components.filter(c=>c.edgeGrinding===false&&ordinary.has(c.t)).length,policy.disabledSurfaces,'reference surface policy changed; review explicit coping coverage');
        assert.equal(live.length,policy.activeRails,'reference grind network must remain intact');
      }
      console.log(`${entry.id}: ${report.meshes} surfaces / ${report.boundaries} eligible boundaries / ${report.crosswise} crosswise / ${report.catches} catches / ${report.uncaught.length} needs review (${report.buildMs}ms)`);
    }finally{level.dispose();}
  }
  const output=process.env.COURSE_EDGE_REPORT||join(tmpdir(),'course-edge-policy.json');
  await mkdir(dirname(output),{recursive:true});
  await writeFile(output,JSON.stringify({reports,failures},null,2));
  assert.deepEqual(failures,[],'ordinary surface policy/coverage failures');
  if(!process.argv.includes('--inspect'))assert.equal(reports.reduce((n,r)=>n+r.uncaught.length,0),0,'review uncaught physical edges');
  console.log(`PASS ${reports.length} course inventories; ${reports.reduce((n,r)=>n+r.boundaries,0)} boundary checks; ${reports.reduce((n,r)=>n+r.catches,0)} real catches.`);
}finally{await server.close();console.warn=warn;console.error=error;}
