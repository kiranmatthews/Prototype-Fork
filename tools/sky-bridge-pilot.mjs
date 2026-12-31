const clamp=(n,limit=1)=>Math.max(-limit,Math.min(limit,n));
/** Ordinary controls for the bridge, both on foot and on the board. */
export function createSkyBridgePilot(source,{east=false,ice=false,skateDescent=false}={}){
 const data=source.SKY_BRIDGE_LEVEL;
 const depth=c=>Math.abs(Math.cos((c.yaw??0)*Math.PI/180))*c.s[2]+Math.abs(Math.sin((c.yaw??0)*Math.PI/180))*c.s[0];
 const supports=data.components.filter(c=>['platform','crumble','mover'].includes(c.t)&&c.solid!==false)
   .map(c=>({x:c.p[0],near:c.p[2]+depth(c)/2,far:c.p[2]-depth(c)/2}));
 const crossings=[...source.SKY_BRIDGE_GRIND_CROSSINGS,...(source.SKY_HEIGHTS_RAILS??[]).filter(c=>c.group!==21||c.x*(east?1:-1)>0)];
 const fork=crossings.find(c=>c.group===21);
 const flights=[...source.SKY_BRIDGE_SKATE_GAPS,...(source.SKY_HEIGHTS_FLIGHTS??[])];
 const descent=supports.filter(c=>c.near<flights.at(-1).landing&&c.far>source.SKY_BRIDGE_FINISH[2]);
 const lanes=[
  [-9,-36,-1.25],[-104,-132,1.25],[-176,-198,-1.25],[-523,-551,1.15],
  [-564,-578,-1.6],[-578,-588,-3.4],[-588,-598,-1.6],
  [-609,-620,1.6],[-620,-632,3.4],
  [-645,-677,ice?2.5:-3.6],[-683,-715,ice?3.6:-2.5],
  [-852,-879,-1.2],
 ];
 let hold=0,rest=0,air=null;
 const evidence={jumps:0,ice:[],falling:[],grindFrames:crossings.map(()=>0),gaps:[],checkpoints:[],bails:0};
 function cascade(p,l,tap,spin){
  const {x,z}=p.pos;
  if(l.zoneAt(x,z)?.dir==='E'){
   // Release the stored ollie earlier on a fast approach to the ravine.
   const step=skateDescent ? x<12.5||x>46&&x<47.9 : x>16.65&&x<17.4||x>47.25&&x<48;
   const crate=l.crates.some(c=>c.alive&&c.mesh.position.distanceTo(p.pos)<2.3);
   return {moveX:1,jumpHeld:step,spinHeld:tap&&crate};
  }
  if(skateDescent)return {moveY:1,jumpHeld:p.grounded||p.rawInput.jumpHeld,spinHeld:spin};
  // Lateral input in a board jump would start an air trick. Keep the
  // deck straight through touchdown and steer onto the footpath after braking.
  if(p.freeSkate)return {moveY:1,grabHeld:p.grounded,spinHeld:spin};
  const next=descent.find(s=>z>s.far+6);
  const lane=next?.x??0;
  const ahead=descent.find(s=>z>s.far);
  const jump=ahead&&z-ahead.far<1.8&&z-ahead.far>1;
  return {moveY:1,moveX:clamp((lane-x)*.85-p.walkVelocity.x*.055,.58),jumpHeld:!!jump,spinHeld:spin};
 }
 function foundry(p,l){
  const {x,z}=p.pos;
  const toward=target=>clamp((target-x)*.85-p.walkVelocity.x*.05,.78);
  const jump=start=>z<start&&z>start-.76;
  if(z>-774){
   // Run off the first spring onto the switch. Follow the fruit down
   // the steel staircase. Slam only when over the near edge of the seal.
   const lane=z>-732.2?0:z>-738.5?-1.1:z>-743?1.1:0;
   const step=p.grounded&&z<-737&&z>-745&&!p.rawInput.jumpHeld;
   return {moveY:1,moveX:toward(lane),jumpHeld:jump(-721.5)||step||jump(-758.85),
    grabHeld:z<-763.8&&z>-764.1};
  }
  const fired=l.crates.some(c=>c.bang&&c.groupIds?.includes(29)&&c.bangUsed);
  if(!fired){
   // Stomp the first TNT, bounce backwards into the yard, and keep clear
   // until the blast reaches the switch outside the left edge.
   const lit=l.crates.some(c=>c.tnt&&c.mesh.position.z<-780&&c.mesh.position.z>-788&&(c.fuse!==undefined||!c.alive));
   return lit?{moveY:clamp((z+778)*1.7),moveX:toward(-.5)}:
    {moveY:clamp((z+782.5)*1.7),moveX:toward(1.4),jumpHeld:jump(-777.15)};
  }
  return {moveY:1,moveX:toward(z>-792.45?-.9:z>-799?1.6:0),jumpHeld:jump(-786.1)};
 }
 return {evidence,sample(p,l){
  const z=p.pos.z;
  // After spinning past a patrol, the first checkpoint tap can fall inside
  // the cooldown. Release and tap again until the next spin actually starts.
  const tap=p.spinning||!p.rawInput.spinHeld;
  const spin=tap&&l.checkpoints.some(c=>!c.active&&Math.abs(c.spawnPos.z-z)<2);
  if(z<flights.at(-1).landing-1)return cascade(p,l,tap,spin);
  if(z<-721.25&&z>-802)return foundry(p,l);
  if(z>-235||(z<-469&&z>-968)){
   // Keep braking through the high-speed slide until the rider steps off.
   if(z<-470&&p.grounded&&p.freeSkate)return {moveY:1,grabHeld:true,spinHeld:spin};
   const lane=lanes.find(([a,b])=>z<a&&z>b)?.[2]??0,dx=lane-p.pos.x;
   const moveX=p.grounded&&p.groundHit?.slippy?clamp(dx*.5-p.walkVelocity.x*.3,.6):clamp(dx*.85-p.walkVelocity.x*.055,.7);
   const ground=supports.find(c=>z<=c.near+.12&&z>=c.far-.12&&Math.abs(c.x-p.pos.x)<6);
   const step=ground&&!supports.some(c=>Math.abs(c.near-ground.far)<.2);
   if(hold>0)hold--;else if(rest>0)rest--;
   else if(p.grounded&&step&&z-ground.far<1.8){hold=5;rest=12;evidence.jumps++;}
   const enemy=l.enemies.some(e=>e.alive&&Math.hypot(e.group.position.x-p.pos.x,e.group.position.z-z)<3.2);
   const bomb=l.crates.some(c=>c.alive&&(c.tnt||c.nitro)&&c.mesh.position.distanceTo(p.pos)<3);
   return {moveY:1,moveX,jumpHeld:hold>0,spinHeld:spin||enemy&&!bomb};
  }
  if(p.state==='grind')return {moveY:1,moveX:clamp(-p.balance*8-p.balanceVel*.8),grindHeld:true,spinHeld:spin};
  const crossing=crossings.find(c=>z<c.near+1.3&&z>c.far);
  const jumping=flights.some(g=>z<g.takeoff+.7&&z>g.landing);
  const target=fork&&z<fork.near+20&&z>fork.far?fork.x:0;
  // Re-press on support, not during the landing buffer: an early airborne
  // press would intentionally queue another jump on touching down.
  const straight=z<flights.at(-1).runup&&Math.abs(p.pos.x)<.1;
  const steer=p.grounded&&!straight?clamp((target-p.pos.x)*.65-p.lastVelX*.13,.4):0;
  return {moveY:1,moveX:steer,jumpHeld:p.grounded&&!crossing&&!jumping,grindHeld:!!crossing,spinHeld:spin};
 },observe(p,l){
  const hit=p.groundHit,id=hit?.mesh?.userData.editorIdx;
  if(hit?.slippy&&!evidence.ice.includes(id))evidence.ice.push(id);
  if(hit?.crumbleId!==undefined&&!evidence.falling.includes(hit.crumbleId))evidence.falling.push(hit.crumbleId);
  l.checkpoints.forEach((c,i)=>{if(c.active&&!evidence.checkpoints.includes(i))evidence.checkpoints.push(i);});
  if(p.isBailing)evidence.bails++;
  if(p.state==='grind')crossings.forEach((c,i)=>{if(p.pos.z<=c.near+1&&p.pos.z>=c.far-1)evidence.grindFrames[i]++;});
  for(const [i,g]of flights.entries()){
   if(!air&&p.state==='air'&&p.pos.z<g.takeoff+2&&p.pos.z>g.landing)air={index:i,from:p.pos.toArray(),speed:p.speed,board:p.airFromSkate};
   if(air?.index===i&&p.grounded&&p.pos.z<g.landing+.2){evidence.gaps.push({...air,to:p.pos.toArray()});air=null;}
  }
 }};
}
