// A hook in the route does the reverse shot. The player runs right across
// the bridge, towards the lens out of the rock and right again round the pool.
// The camera never overtakes the runner or turns the controls in his hands.
import { Body, C, components, group, range, slim, n2, lerp, shade } from './dockyard.mjs';
import { Course, Relief, hash } from '../ripcord-river-greybox/kit.mjs';
import { grotto } from './chart.mjs';

export function passage() {
  const grade = new Relief(6.6).start(0).to(30,3.4,null,true).to(54).to(82).to(174,-6.8).to(218)
    .to(226.5,3.4).to(251.4).to(254.95,.9).to(263.72).to(268.1,-.9).to(297);
  const c = new Course(grotto,grade);
  c.group = group(15,'03b · The smugglers’ cut');
  const way = (s,u=0,h=1) => c.p(s,u,h);
  const line = pts => c.fruit(pts.map(v => way(...v)));
  const deck = (name,a,z,w,color,detail={}) => c.ground(name,a,z,{
    w, color, depth:2.4, sideColor:C.hull, y:s => c.y(s), cols:2, ds:1.65, caps:false, ...detail,
  });
  const arrow = (s,u=0,size=1,col=C.sole) => {
    const d = (a,b)=>[s+a*size,u+b*size];
    c.decal('Follow the tide',[[d(-1.6, -1.65),d(-.8,-1.65),d(.74,0),d(-.8,1.65),d(-1.6,1.65),d(-.05,0)]],col,{lift:.075});
  };
  // Only the hooks have a fixed compass frame. Put the entire S under it,
  // including both lips. An excursion to either side must stay in that frame.
  for (const [x,z,w,d] of [[-130,-409,65,56],[-74,-335,80,192],[-19,-269,67,72]])
    c.put({ t:'zone', nm:'Smugglers’ cut · face the far wall', p:[x,0,z], s:[w,1,d],dir:'S' });
  for (const s of range(2,297,3)) c.put({ t:'camnode', p:way(s,0,0), radius:0, nm:'Cove survey' });
  c.put({
    t:'camnode',nm:'The runaway shot · see the ground in front',p:[-86.5,9,-332],s:[67,82,243],
    cameraPresentationOnly:true,cameraView:true,radius:21,
    cameraPosition:[-75,21.34,-310], cameraTarget:[-75,9,-332],
    cameraFollowDistance:22.4, cameraKeepDistance:true,cameraTelephoto:true,
    cameraFollowTargetHeight:.64,cameraFov:54,
  });

  deck('Cut round the salt stack',0,30,12,C.pier);
  for (const s of [3,12,21,28]) arrow(s);
  line([[6],[9],[16],[19],[24],[27]]);
  // Back rail at each bend. Only the landward side gets a curb.
  const curb = (a,b,u,h=1) => {
    const pts = range(a,b,2).map(s => c.p(s,u,-2));
    const [x,y,z] = pts[0];
    c.put({t:'wallpath',nm:'Rock cut · outboard stop',p:[x,y,z],
      pts:pts.map(([xp,yp,zp])=>[n2(xp-x),n2(zp-z),0,n2(yp-y)]),w:.84,rise:2+h,
      color:C.slate,tex:'solid',containment:true});
    c.paint('Rim of the cut',range(a,b,1.45).map(s=>[s,u-Math.sign(u)*.7]),.29,C.brass,{lift:.044});
  };
  curb(0,29.7,-5.92);
  suspension(c,30,54,5.6,'Powder bridge');
  deck('Mouth of the fuse',54,82,12,C.pier);
  curb(54.5,81,-5.92);
  for (const s of [56,63.5,71,80]) arrow(s);
  line([[56],[60],[66],[70],[76],[81]]);
  c.put({ t:'checkpoint',nm:'The powder fuse',p:c.p(71),yaw:c.yaw(71) });

  // A bright shoulder crosses the floor before each piece of fallen roof.
  // Round each in one short diagonal or hurdle it. No stop in the chase.
  c.group = group(16,'03c · The shot down the fuse');
  deck('Sluice · water worn',82,177,11.8,'#92bea8');
  for (const e of [-1,1]) curb(81.75,177,e*5.98,.36);
  for (const [s,e] of [[111,1],[137,-1],[159,1]]) {
    const wall = new Body('Bore · broken tooth '+s);
    c.block(wall,s,e*3.46,[5.3,1.19,1.45],{color:C.iron});
    c.put(wall.emit({solid:true,edges:true}));
    const lip = new Body('Bore · copper seam');
    c.block(lip,s,e*3.46,[5.34,.22,1.5],{color:C.brass,y:c.y(s)+.69,sink:0});
    c.put(lip.emit());
    for(const t of [s-6,s-3]) c.paint('Tooth ahead',[[t,e*.82],[t,e*5.32]],.33,C.cue,{lift:.07});
    arrow(s-8,-e*2.08,.76);
  }
  line([[87],[91],[96,-.65],[101,-1.94],[106,-2.1],[111,-2.1],[116,-1.9],[122,-.54],
    [127,1.3],[132,2],[137,2],[142,1.76],[145,.62],[149,-.55],[153,-1.95],[159,-2.22],[165,-2.13],[172,-1.32]]);
  arrow(90);
  arrow(171,-1.3);
  avalanche(c);
  bore(c);

  // Turn round the sump as the ball goes over the waterfall. The inside
  // stays open to show the destination well before the acceleration pad.
  c.group = group(17,'03d · Lantern lagoon');
  deck('The lip of the waterfall',177,212,13,C.cargo);
  curb(190,212,6.46,.71);
  for (const s of [179,187.5,196,204,210]) arrow(s,-.42);
  line([[176,-1.47],[181,-1.24],[190,-.3],[198],[203],[209]]);
  // The first ratline is static. Its foot reaches well below the ledge
  // so that walking off the lip and catching a low rung also works.
  deck('Lantern spit · under the fall',212,218,12,C.pier,{
    edge:s=>[-6.5+.93*(s-212), 6.5-.75*(s-212)],caps:true,
  });
  c.put({t:'checkpoint',nm:'Lantern lagoon',p:c.p(206),yaw:c.yaw(206)});
  const net = [-43.14,6.6,-265.15], yaw = -40, width = 12;
  const c0 = Math.cos(yaw*Math.PI/180), s0 = Math.sin(yaw*Math.PI/180);
  const at = (x,y,z=0) => [net[0]+x*c0+z*s0,y,net[2]-x*s0+z*c0];
  c.put({t:'rigging',nm:'Climb the fore shrouds',p:net,w:width,len:6.4,yaw,amp:0});
  const yard = new Body('Fore shrouds · from the sump');
  yard.box(at(0,6.48,-.24),[width+.74,.4,.45],yaw,C.oak);
  for (const x of [-6,6]) {
    yard.box(at(x,6.5,-.24),[.49,.65,.63],yaw,C.brass);
    if (x<0) yard.box(at(x,14.5,-.24),[.15,16,.14],yaw,C.tar);
  }
  c.put(yard.emit());
  arrow(214,.03,.64);
  line([[213],[215],[217,.1]]);
  c.fruit([-4.3,-2.1,0,2.1,4.3].map(x=>at(x,5.89+x*.34,.64)));
  deck('Lantern spit · the lookout',226.5,251.4,11.6,C.pier,{caps:true});
  // One wide, safe landing to take in the wreck. Two off-axis hops
  // through a broken yardarm turn the runner into the cannon road.
  deck('Fore top · severed',254.95,263.72,7.75,C.cargo,{depth:.96,caps:true});
  deck('Lantern spit · out to the guns',268.1,297,14.5,C.pier,{caps:true});
  for(const [s,w] of [[251.4,11.5],[263.72,7.63]]) {
    const t=c.p(s-.29);
    c.put(new Body('Enter the bay').box([t[0],t[1]-.02,t[2]],[w,.105,.52],c.yaw(s),C.cue).emit());
  }
  curb(268.5,288,7.22,.6);
  for (const s of [231,241,247.6,261,273,291]) arrow(s,0,1.2);
  line([[231],[234],[238],[244],[248],[250,0,1.95],[252,0,3],[254,0,2.4],[258],
    [261],[263.2,0,2.25],[265.22,0,3.63],[267.42,0,2.84],[269.6,0,1.74],[272],[277],[287],[294]]);
  for (const [u,h] of [[-.576,0],[.576,0],[.576,1.152]])
    c.put({t:'crate',nm:'Salvage · fruit and shot',p:c.p(282,u,h),kind:'wood'});
  c.put({
    t:'camnode',nm:'Light off the sails',p:[1,9,-300],s:[108,84,136],
    cameraPresentationOnly:true,cameraView:true,radius:27,
    cameraPosition:[-1.47,11.08,-282],cameraTarget:[1,9,-300],
    cameraFollowDistance:17.6,cameraKeepDistance:true,cameraFollowTargetHeight:3.8,cameraFov:60,
  });
  components.push(...c.out.map(slim));
}

// Each board pivots where it lies on the loaded span. A hand line on
// either side can be ridden and shares both anchors with all the planks.
function suspension(c,a,z,w,nm) {
  const start = c.p(a), end = c.p(z), bridgeSpan = [start,end];
  const dx=end[0]-start[0], dz=end[2]-start[2], len=Math.hypot(dx,dz);
  const yaw=Math.atan2(-dx,-dz)*180/Math.PI;
  const p=(t,u=0,h=0)=>[lerp(start[0],end[0],t)-dz*u/len,lerp(start[1],end[1],t)+h,
    lerp(start[2],end[2],t)+dx*u/len].map(n2);
  const count=Math.round(len/1.14);
  for(let i=0;i<count;i++){
    c.put({t:'platform',nm:nm+' · board '+(i+1),p:p((i+.5)/count,0,-.17),s:[w,.34,len/count+.02],
      color:i%2?C.pier:'#d8ab7a',tex:'solid',yaw,bridgeSpan});
  }
  const frame = new Body(nm+' · bitts');
  for(const e of [-1,1]) {
    c.put({t:'rope',nm:nm+' · hand line',p:p(.5,e*(w/2-.14),1.16),len,yaw,bridgeSpan,amp:.36,shake:4.6});
    for (const t of [0,1]){
      frame.box(p(t,e*(w/2+.17),.4),[.56,2.93,.57],yaw,C.oak);
      frame.box(p(t,e*(w/2+.17),1.25),[.61,.37,.64],yaw,C.brass);
    }
  }
  c.put(frame.emit());
  c.fruit([.1,.29,.5,.71,.9].map(t=>p(t,0,.99)));
}

function avalanche(c) {
  const zone = [...c.p(92,0,2),20,24,7,c.yaw(92)];
  // The shot cannot follow the tight right turn. Give it a crumbling
  // apron over the sump and let it carry on into clear water beside us.
  const path = range(70,171,2.6).map(s=>c.p(s));
  const [x,y,z] = c.p(171);
  for (const [u,run,drop] of [[.43,4,0],[2.21,9,0],[5.51,14,0],
    [9.5,18,.4],[12.8,21,2.64],[15.8,23.4,8],[18.4,24.9,17]])
    path.push([x-u,y-drop,z+run]);
  const spill = new Body('Shot · through the spillway');
  for (const [i,r] of [0,1,2,3,4,5,6].entries())
    spill.box([x-5.12-r*.96,3.02,z+7.9+r*1.18],[10.27,.34,1.36],-36,i%2?C.oak:C.plank);
  c.put(spill.emit({cue:{by:'boulder',zone:[x-14,6,z+18,2,11,4],burst:8.4,dust:1.38}}));
  const foam = new Body('Shot · foam');
  for(let i=0;i<19;i++) {
    const u=hash(i,6.11)*9, j=hash(13,i)*6.24;
    foam.box([x-16+u*Math.cos(j),-4.15,z+22+u*Math.sin(j)],[1.63,.95,1.22],i*57,i%3?C.foam:C.light);
  }
  c.put(foam.emit({cue:{by:'boulder',zone:[x-17,-6.1,z+24,6,1,8],hidden:true,burst:12,dust:2.8,quake:.09}}));
  c.put({t:'stone',nm:'Loose shot · down to the sump',p:path[0],pts:path,radius:4.66,speed:9.4,
    cue:{by:'runner',zone,quake:.23,dust:3}});
  const gate = new Body('Sluice · blow the gate');
  for(let i=-4;i<=4;i++)c.block(gate,74,i*1.31,[1.28,10.3,.68],{color:i%2?C.oak:C.hull});
  c.put(gate.emit({cue:{by:'runner',zone,hidden:true,delay:.02,burst:12,dust:3}}));
  for (const s of [96,122,148,171]) {
    const truss = new Body('Bore · carried away at '+s);
    // The old lintel swept across the player before the shot reached it.
    // Keep the tie above the dolly and break the braces at the shoulders.
    for (const e of [-1,1]) {
      c.block(truss,s,e*5.97,[.68,16.9,.84],{color:C.oak});
      c.block(truss,s,e*5.97,[.77,.7,1.02],{y:c.y(s)+1.18,color:C.brass});
      c.block(truss,s,e*5.48,[.55,3.9,.73],{y:c.y(s)+5.2,color:C.plank,roll:-e*32});
    }
    c.block(truss,s,0,[12.68,.75,.86],{y:c.y(s)+16.05,sink:0,color:C.plank});
    c.put(truss.emit({cue:{by:'boulder',zone:[...c.p(s,0,3),14,8,1,c.yaw(s)],burst:12,dust:1.85,quake:.05}}));
  }
}

function bore(c) {
  // Keep a clear channel for the dolly above the runner, even on a double.
  // The rings are continuous, and bent in plan and section with the sluice.
  const shell = new Body('Smugglers’ cut · vault');
  let prev;
  for (const [i,s] of range(86,184,4.9).entries()) {
    const radius=1.45*hash(s,67);
    // Splay the left wall into the bridge chamber. The camera travels
    // inside this bell mouth on the way from the bridge into the bore.
    const mouth= Math.max(0,1-(s-86)/23)**2;
    const out= Math.max(0,(s-163)/21)**1.5;
    const q=[[-6.4,-6],[-6.47,5],[-7.6-radius,14],[-4.8,19+radius],
      [4.3,18.6+radius],[7.6+radius,14.6],[6.5,5.6],[6.5,-6]].map(([u,h])=>{
        const [x,y,z]=c.p(s,u,h);
        return [x + (u>0 ? -42*mouth-8*out : 6*mouth+7*out), y+7*mouth+9*out, z];
      });
    if (prev) for(let j=0;j<q.length-1;j++) {
      const pigment = ['#284c5e','#2a4255','#1d344c','#172c42','#23425b','#2c5162','#39606b'][j];
      shell.quad(prev[j],prev[j+1],q[j+1],q[j],shade(pigment,(hash(i,j)-.53)*.14));
    }
    prev=q;
  }
  c.put(shell.emit({doubleSided:true,castShadow:false}));
}
