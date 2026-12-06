import assert from 'node:assert/strict';

/** Exercise real archived colliders/paths with the shared player. Fixtures are
 * approach points on the unmodified beach map, not replacement geometry. */
export async function checkShopifyMap(page){
 const result=await page.evaluate(()=>{
  const n=shopifyBoneMan.native,p=n.player,l=n.level,V=p.pos.constructor;
  // BoneMan moves in rider space, the park enlarged to his size. The fixtures
  // below are park coordinates; K takes them to his, and a launch that has to
  // climb the same wall needs sqrt(K) times the speed under his own gravity.
  const K=1/n.diagnostics.riderScale,climb=Math.sqrt(K),park=(x,y,z)=>new V(x,y,z).multiplyScalar(K);
  const blank=()=>({moveAnalog:false,moveX:0,moveY:0,lookX:0,lookY:0,jumpHeld:false,jumpPressed:false,jumpReleased:false,jumpCancelled:false,
   grindHeld:false,grindPressed:false,spinHeld:false,spinPressed:false,grabHeld:false,grabPressed:false,transferHeld:false,transferPressed:false,restartPressed:false,consumeEdges(){}});
  const place=(position,heading,speed)=>{
   p.respawn(l,true,true,{position,heading});p.pos.copy(position);p.prevPos.copy(position);
   p.axisF.copy(heading).setY(0).normalize();p.axisL.set(p.axisF.z,0,-p.axisF.x);p.camDir.copy(p.axisF);
   p.speed=speed;p.freeSkate=true;p.state='ride';p.grounded=true;
   p.groundHit=p.queryGround(l,0,0,position.y+.5);if(p.groundHit){p.pos.y=p.groundHit.y;p.rideNormal.copy(p.groundHit.normal);}
  };
  const step=(input=blank())=>{l.update(1/60);p.step(1/60,input,l);};
  const rails=[];
  for(const rail of l.rails.filter(r=>!r.coping&&r.totalLength>5*K).slice(0,3)){
   const at=rail.pointAt(rail.totalLength*.4),heading=rail.tangentAt(rail.totalLength*.4);
   place(at.clone().add(new V(0,.25,0)),heading,8);p.pos.copy(at);p.pos.y+=.18;
   p.grounded=false;p.state='air';p.airFromSkate=true;p.airGrav='board';p.vVel=-1;
   let first=null,last=null;
   for(let f=0;f<12;f++){step({...blank(),grindHeld:true,grindPressed:f===0});if(p.state==='grind'){first??=p.grindT;last=p.grindT;}}
   rails.push({at:at.toArray(),caught:first!==null,travel:Math.abs((last??0)-(first??0)),bail:p.isBailing});
  }
  const approaches=[
   [[42.8148706442,7.0101424011,48.5344340225],[-.01904416464,0,.99981864345]],
   [[19.7874839304,8.7071424637,44.3613328462],[.19529959727,0,.98074362976]],
   [[47.0442067488,7.1093177995,24.1862738729],[-.61634736438,0,-.78747439731]],
  ];
  const verts=[],lips=[];
  for(const [position,heading] of approaches){
   place(park(...position),new V(...heading),19*climb);let hang=false,returned=false;
   for(let f=0;f<260;f++){step();hang||=p.vertAir;if(hang&&!p.vertAir&&p.grounded){returned=true;break;}}
   verts.push({position,hang,returned,bail:p.isBailing});
   place(park(...position),new V(...heading),24*climb);let stall=false;
   for(let f=0;f<180;f++){step({...blank(),grindHeld:true,grindPressed:f===0});if(p.lipStallT>0){stall=true;break;}}
   const at=p.pos.toArray(),meter=p.balanceMeter;
   if(stall)step({...blank(),transferPressed:true});
   lips.push({position,stall,at,meter,exited:stall&&p.lipStallT===0&&p.state==='air'&&!p.isBailing});
  }
  place(park(65,7,-10),new V(1,0,0),6);let peak=7;
  for(let f=0;f<100;f++){step({...blank(),jumpHeld:f<16,jumpPressed:f===0,jumpReleased:f===16});peak=Math.max(peak,p.pos.y/K);}
  const jump={peak,landed:p.grounded};
  step({...blank(),restartPressed:true});const reset=p.pos.distanceTo(l.currentSpawn)<1;
  const marker=sim.marker,expected=park(marker.foot.x,marker.foot.y,-marker.foot.z);
  p.pos.copy(park(400,-20,400));n.syncSource();n.disable();
  const markerKept=sim.marker===marker;n.enable();
  const nativeCheckpoint=l.currentSpawn.distanceTo(expected)<1e-5;
  step({...blank(),restartPressed:true});
  const checkpoint=markerKept&&nativeCheckpoint&&p.pos.distanceTo(expected)<1;
  sim.teleported({x:65,y:7.58,z:-10,yawDeg:90});
  return {rails,verts,lips,jump,reset,checkpoint};
 });
 assert.equal(result.rails.length,3);assert.ok(result.rails.every(r=>r.caught&&r.travel>.1&&!r.bail));
 assert.ok(result.verts.filter(r=>r.hang&&r.returned&&!r.bail).length>=2,'real transition launches return to the map');
 assert.ok(result.lips.every(r=>r.stall&&r.meter&&r.exited),'real coping approaches produce balanced stalls and native R2 exits');
 assert.ok(result.jump.peak>7.5&&result.jump.landed);assert.equal(result.reset,true);
 assert.equal(result.checkpoint,true,'switching in midair preserves a recoverable checkpoint in both modes');
 return result;
}
