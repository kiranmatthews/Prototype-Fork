// A hook in the route does the reverse shot. The player runs right across
// the bridge, towards the lens out of the rock and right again round the pool.
// The camera never overtakes the runner or turns the controls in his hands.
import { Body, C, components, group, range, slim, n2, lerp, shade } from './dockyard.mjs';
import { Course, Relief, hash } from '../ripcord-river-greybox/kit.mjs';
import { grotto } from './chart.mjs';
import { bounce } from './limestone.mjs';
import { chalk, sand, stone, wet } from './shoal.mjs';

export function passage() {
  const grade = new Relief(6.6).start(0).to(40,3.4,null,true).to(154)
    .to(314,-6.8,null,true).to(391).to(395,3.4).to(421).to(425.08,.5)
    .to(434.5).to(438.94,-.5).to(grotto.length);
  const c = new Course(grotto,grade);
  c.group = group(15,'03b · Behind the falls');
  const way = (s,u=0,h=1) => c.p(s,u,h);
  const line = pts => c.fruit(pts.map(v => way(...v)));
  const deck = (name,a,z,w,color,detail={}) => c.ground(name,a,z,{
    w, color, depth:()=>-6.5, sideColor:wet, y:s => c.y(s), cols:2, ds:1.65, caps:false, ...detail,
  });
  const arrow = (s,u=0,size=1,col=C.sole) => {
    const d = (a,b)=>[s+a*size,u+b*size];
    c.decal('Follow the tide',[[d(-1.6, -1.65),d(-.8,-1.65),d(.74,0),d(-.8,1.65),d(-1.6,1.65),d(-.05,0)]],col,{lift:.075});
  };
  // Screen up stays north from the last few metres before the bridge to
  // the reveal. The *road* turns round to face us. The compass never flips.
  // The tangent and the eight-metre look-ahead agree at the end of
  // the beach curve (Z -502). Hand over there, after the hawser.
  for (const [x,z,w,d] of [[-197,-534.25,106,64.5],[-149,-426,75,261],[-73,-271,185,81]])
    c.put({ t:'zone', nm:'Behind the falls · keep the compass', p:[x,0,z], s:[w,1,d],dir:'S' });
  for (const s of range(2,grotto.length,3)) c.put({ t:'camnode', p:way(s,0,0), radius:0, nm:'Cove survey' });
  // Ease away to show the rock before it falls. A long view carries the
  // floor warnings and both shoulders even as he races towards the lens.
  c.put({
    t:'camnode',nm:'The chute · pull out for the rock',p:[-145,10,-407],s:[98,92,310],
    cameraPresentationOnly:true,cameraView:true,radius:29,
    cameraPosition:[-145,22.4,-380], cameraTarget:[-145,10,-407],
    cameraFollowDistance:31, cameraKeepDistance:true,cameraTelephoto:true,
    cameraFollowTargetHeight:.42,cameraFov:60,
  });

  const curb = (a,b,u,h=1) => {
    const pts = range(a,b,2).map(s => c.p(s,u,-2));
    const [x,y,z] = pts[0];
    c.put({t:'wallpath',nm:'Rock cut · bank',p:[x,y,z],
      pts:pts.map(([xp,yp,zp])=>[n2(xp-x),n2(zp-z),0,n2(yp-y)]),w:.84,rise:2+h,
      color:wet,tex:'solid',containment:true});
    c.paint('Waterline',range(a,b,1.45).map(s=>[s,u-Math.sign(u)*.7]),.23,C.foam,{lift:.044});
  };
  bounce(deck('Behind the curtain',0,40,12,chalk),[
    [way(2),14,[.22,.25,.16]],[way(38,-4),17,[.61,.23,.04]],
  ],[.35,.49,.63]);
  for (const s of [4,15,26,36.5]) arrow(s);
  line([[7],[10],[19],[22],[30],[33],[39]]);
  curb(0,39.7,-5.92);
  suspension(c,40,66,6.6,'The high crossing');
  bounce(deck('Dust bowl',66,113,14,stone),[
    [way(67,-4),18,[.12,.36,.45]],[way(94,-4),21,[.42,.25,.08]],
  ],[.64,.72,.79]);
  curb(66,112.9,-6.93);
  for (const s of [70,81,91,101]) arrow(s);
  line([[69],[74],[78],[84],[88],[94],[99],[106]]);
  deck('The run-up',113,154,17,'#add1bc');
  c.put({t:'checkpoint',nm:'The hanging rock',p:c.p(114),yaw:c.yaw(114)});
  // Leave space to hold X and turn onto the board, both from a standing
  // start and at a run. The boost comes before the lashings give way.
  for(const s of [119,123.6,128.2,142]) arrow(s,0,1.46,s<131?C.light:C.brass);
  for(const e of [-1,1]) curb(113,154,e*8.57,.62);
  c.put({t:'speedpad',nm:'Outrun it',p:c.p(134,0,.04),s:[15,.28,6],yaw:180,speed:23,cycle:1.18});
  line([[118],[124],[130],[135],[140],[145],[150]]);

  c.group=group(16,'03c · The runaway');
  const chute=deck('Water-worn chute',154,314,17,'#97bcae');
  for(const e of [-1,1]) curb(154,314,e*8.57,.56);
  // Each shoulder is passed before aiming at the next curve. The
  // open side of one cut sets up the carve through the next.
  for(const [s,e,w] of [[182,1,8.31],[249,-1,7.47],[299,1,8.21]]) {
    const mid = e * (8.46 - w / 2);
    const wall = new Body('Low rock · hurdle or carve '+s);
    c.block(wall,s,mid,[w,1.24,2.1],{color:wet});
    c.put(wall.emit({solid:true,edges:true}));
    const lip = new Body('Slipped seam');
    c.block(lip,s,mid,[w+.04,.25,2.15],{color:C.brass,y:c.y(s)+.78,sink:0});
    c.put(lip.emit());
    for(const t of [s-14,s-9,s-4])
      c.paint('Broken seam ahead',[[t,e*(8.73-w)],[t,e*7.92]],.48,C.cue,{lift:.07});
    arrow(s-16,-e*2.45,1.24);
    arrow(s-8,-e*2.45,1.24);
  }
  // Gold on the inside bank marks the hold. Release when it ends.
  // As the camera faces the skater, local positive offsets read left.
  for (const [a,b,e] of [[185.7,202.58,1],[252.56,272.12,-1],[332.5,365.6,-1]]) {
    const edge = b>314 ? 7.36 : 7.26;
    const color = '#ffbb3a';
    c.paint('Carve on the gold',range(a,b,1.4).map(s=>[s,e*edge]),.83,color,{lift:.085});
    for (const t of [a+.51,b-.5])
      c.paint('End binding',[[t,e*(edge-1.38)],[t,e*(edge+.44)]],.49,C.light,{lift:.095});
    const signs=[];
    for(const t of range(a+1,b-1,5.7)){
      const v=(s,u)=>[t+s,e*u];
      signs.push([v(-1.52,4.68),v(-1.46,5.43),v(0,6.61),v(0,5.9)],
        [v(1.52,4.68),v(1.46,5.43),v(0,6.61),v(0,5.9)]);
    }
    c.decal('Inside of the turn',signs,color,{lift:.1});
  }
  line([[155],[161],[167],[173,-.55],[180,-1.38],[186,-2.34],[192,-2.64],[198,-2.61],[204,-2.17],
    [210,-1.46],[216,-.4],[222,.68],[228,1.51],[235,2.28],[241,2.82],[247,2.87],[253,2.85],[259,2.31],
    [265,1.32],[271,.12],[277,-1.14],[283,-1.98],[289,-2.6],[295,-2.94],[301,-3.09],[307,-3.14],[313,-3]]);
  arrow(158);
  arrow(311,-3);
  avalanche(c);
  bore(c,chute);

  // Carry the board round the bend while the loose rock punches
  // straight through the spit. Then the sand shortens the roll-out.
  c.group=group(17,'03d · The drowned chapel');
  deck('Rounding the plunge pool',314,365,18,'#a5cbb6',{edge:s=>[-8.5,8.5+Math.min(3,(s-314)*.094)]});
  curb(314,365,-8.64,.62);
  curb(333,365,11.43,.64);
  deck('Deep sand under the falls',365,391,18,sand,{caps:true,edge:s=>[-8.5,11.5-(s-365)*.17],
    extra:{groundSpeedLimit:8.6}});
  curb(365,390.94,-8.64,.65);
  for(const s of [320,330,340,350,360,370,383]) arrow(s,s<340?-2.45:0,1.41,C.light);
  line([[319,-2.85],[325,-2.44],[331,-2.17],[337,-1.76],[343,-.96],[349,-.5],
    [355],[361],[367],[373],[377],[384],[387],[390,0,1.65]]);
  c.put({t:'checkpoint',nm:'The plunge pool',p:c.p(379),yaw:c.yaw(379)});

  // Angle the ratlines towards both a straight approach from the pool and
  // a diagonal climb. Set the rock behind the spar. A short gap here
  // lets hands catch the web before they find a ledge behind it.
  const net=c.p(395),yaw=-76,width=12.8;
  const c0=Math.cos(yaw*Math.PI/180), s0=Math.sin(yaw*Math.PI/180);
  const at=(x,y,z=0)=>[net[0]+x*c0+z*s0,y,net[2]-x*s0+z*c0];
  // Coming round the falls early carries the board to the inside of
  // the mouth. Set the web two cells along the yard to meet that line.
  const offset = -1.6;
  c.put({t:'rigging',nm:'Climb the fore shrouds',p:at(offset,net[1]),w:width,len:6.4,yaw,amp:0});
  const yard=new Body('Fore shrouds · foot of the wreck');
  yard.box(at(offset,6.48,-.31),[width+.74,.4,.58],yaw,C.oak);
  for (const x of [offset-width/2,offset+width/2]) {
    yard.box(at(x,6.5,-.31),[.49,.65,.72],yaw,C.brass);
    if(x<0) yard.box(at(x,14.5,-.31),[.15,16,.14],yaw,C.tar);
  }
  c.put(yard.emit());
  c.fruit([-4.7,-2.42,0,2.42,4.7].map(x=>at(offset+x,5.9+x*.27,.64)));
  const lower=at(-9.85,0,-.58),upper=at(9.85,0,-.58);
  const [mouth,,z]=c.p(421),lipZ=lower[2],toeZ=upper[2];
  const outline=[[lower[0],lipZ],[mouth,lipZ],[mouth,z+6.88],[upper[0]+6,toeZ],[upper[0],toeZ]];
  const midX=(mouth+net[0])/2;
  c.put({t:'platform',nm:'Receiver behind the net',p:[midX,6.06,z],s:[33,1.08,20],
    pts:outline.map(([x,h])=>[n2(x-midX),n2(h-z)]),color:chalk,tex:'solid'});
  c.put({t:'wall',nm:'Channel the landing',p:[midX,5.52,lipZ+.04],
    s:[26,2.24,.94],color:wet,tex:'solid',containment:true});
  deck('Shard of the mast',425.08,434.5,8.52,C.plank,{depth:1.08,caps:true});
  // The sun reaches the inside of the bend from above the pool, and
  // washes back into the throat from the ragged opening at the far end.
  // Paint that light into the same vertices the wheels are riding on.
  const passage = [
    ...deck('Last light from the pool',438.94,471,15,chalk,{caps:true}),
    ...deck('Through the keyhole',471,grotto.length,15.4,chalk,{caps:true}),
  ];
  for (const {vertices:v,p,colors} of passage) for(let j=0;j<v.length;j+=3) {
    const x=p[0]+v[j],z=p[2]+v[j+2];
    const light=Math.min(1,Math.max(0,(-x-41)/18));
    const exit=Math.min(1,Math.max(0,(-z-291+x*.59)/17));
    const pool=Math.max(0,1-Math.hypot((x+38)*.75,z+277)/16);
    for (let k=0;k<3;k++) {
      const rock=lerp([.057,.122,.213][k],[.106,.179,.287][k],exit);
      const tint=lerp(rock,.84,light*light*(3-2*light))+pool*pool*[.22,.61,.48][k];
      colors[j+k]=Math.min(1,colors[j+k]*tint);
    }
  }
  spring(c);
  for(const [s,w] of [[391,11.2],[421,12],[434.5,8.48]]) {
    const t=c.p(s-.29);
    c.put(new Body('Enter the bay').box([t[0],t[1]-.02,t[2]],[w,.105,.52],c.yaw(s),C.cue).emit());
  }
  // The sagging jib stay bypasses both surfaces above the falls.
  // A slow catch from the side has very little forward speed on a
  // diagonal line. Even the first segment must feed the grind.
  const pts=[[409,4.39,1.02],[417,4.75,.68],[428,6.4,.13],[437,5.78,.24],[446,4.62,.38]];
  const rail=pts.map(q=>c.p(...q)), origin=rail[0];
  c.put({t:'rail',nm:'The jib stay',p:origin,
    pts:rail.map(([x,y,z])=>[n2(x-origin[0]),n2(z-origin[2]),0,n2(y-origin[1])]),
    tex:'solid',wobble:.44,color:C.rail});
  c.fruit(rail.map(([x,y,z])=>[x,y+1,z]));
  for(const s of [416,430,480]) arrow(s,0,1.1);
  line([[404],[409],[414],[420,0,1.6],[422.86,0,3.36],[425.52,0,1.74],[428],[431],
    [433.6,0,1.81],[436.4,0,3.3],[439.38,0,1.6],[444],[449],[456],[463],[469],[474],[482],[488],[494],[501],[507],[516],[521]]);
  for(const [u,h] of [[-.576,0],[.576,0],[.576,1.152]])
    c.put({t:'crate',nm:'Salvage in the wash',p:c.p(508,u,h),kind:'wood'});
  // Stay down on the line for the whole crossing. As daylight reaches
  // the wheels, lift the gaze from the floor to the top of the mainmast.
  // Hold the view to the centre of the green strip. As the rider
  // accelerates, ease back out to see both steering lines on the reef.
  c.put({
    t:'camnode',nm:'Out of the dark',p:[0,9,-322],s:[94,84,94],
    cameraPresentationOnly:true,cameraView:true,radius:35,
    cameraPosition:[-1.65,8.78,-304],cameraTarget:[0,9,-322],
    cameraFollowDistance:17.9,cameraKeepDistance:true,cameraFollowTargetHeight:4.8,cameraFov:60,
  });
  components.push(...c.out.map(slim));
}

// The spring is optional. Both mouths meet the old floor flush. The
// little rise takes you round the back of the water to look into the cleft.
// Cutting across the shallows, even halfway round, is safe.
function spring(c) {
  const bend = [ // outer x,z / inner x,z / height above the main way
    [-51,-272.8,-44,-272.8,0],
    [-50.6,-276.1,-43.5,-274.6,.08],
    [-48.3,-280,-42,-276.2,.48],
    [-44,-282.7,-40,-277.3,1.08],
    [-39.2,-284.3,-38.2,-277.8,1.46],
    [-34.8,-283.8,-35,-278,1.46],
    [-30,-282,-32,-276.7,1.01],
    [-25.8,-279.9,-30.1,-275.5,.41],
    [-23.6,-277.2,-29,-274.6,.1],
    [-21.2,-274,-28.5,-273,0],
  ];
  const rock=new Body('The wishing spring · far bank'), reward=[];
  let last;
  for(const [i,[x,z,u,v,h]] of bend.entries()) {
    const y=6.6+h, outer=[x,y,z], inner=[u,y,v];
    const floor=p=>[p[0],-6.5,p[2]];
    if(last) {
      const [a,b]=last;
      rock.quad(a,b,inner,outer,['#526973','#547777','#759d94','#abbf9b','#e9d69a',
        '#ccae7c','#908775','#626e6d','#445e65'][i-1]);
      rock.quad(a,outer,floor(outer),floor(a),wet);
      rock.quad(inner,b,floor(b),floor(inner),'#236978');
    }
    reward.push([lerp(x,u,.48),y+.97,lerp(z,v,.48)]);
    last=[outer,inner];
  }
  c.put(rock.emit({solid:true,edges:true}));
  // Let the player push right up to the spray. The dark sill is the
  // foot of the cliff and the collision continues up the rock behind it.
  c.put({t:'wallpath',nm:'The wishing spring · lip of the cleft',p:[-37,5.25,-280],
    pts:bend.map(([x,z,,,h])=>[n2(x+37),n2(z+280),0,h]),
    w:.72,rise:2.46,collisionHeight:12.6,containment:true,tex:'solid',color:'#37505a'});
  c.fruit(reward,'Round the spring');
  c.fruit([[-37.2,9,-282.9],[-37,9.91,-280.9],[-36.7,9,-278.9]],'Coins in the well');
  c.put({t:'platform',nm:'Wading pool',p:[-37,6,-275.5],s:[18.4,.84,6.8],tex:'solid',
    pts:[[-9.2,3.4],[-8.3,-1.7],[-3,-3.4],[4,-3.4],[9,-1.5],[9.2,3.4]],color:'#229fa6'});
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
      const high = e>0 ? 1.24 : 1.86;
      frame.box(p(t,e*(w/2+.17),(high-1.07)/2),[.56,high+1.07,.57],yaw,C.oak);
      frame.box(p(t,e*(w/2+.17),high-.2),[.61,.31,.64],yaw,C.brass);
    }
  }
  c.put(frame.emit());
  c.fruit([.1,.29,.5,.71,.9].map(t=>p(t,0,.99)));
}

// A boulder is present in its cradle from the start. The approach sheds
// gravel, then the lashings fail. The collision belongs to the very same
// stone and only comes alive on release.
function avalanche(c) {
  const zone=[...c.p(142,0,2),26,30,8,180];
  const perch=[-141,14.64,-532.75];
  const path=[perch,[-141.2,14.59,-530.5],[-142,13.87,-526.5],[-143.8,11.43,-521],
    [-145.91,10.21,-515],...range(118,314,2.5).map(s=>c.p(s))];
  const [x,y,z]=c.p(314);
  // Head straight for the shallow shelf while the board takes the bend.
  for(const [u,run,drop] of [[0,10,0],[.9,19,0],[3.1,26,.3],[5.65,33,1.45],
    [8.8,39,4.15],[12.5,45,8.47],[15.4,49,13],[19,53,20]])
    path.push([x-u,y-drop,z+run]);
  c.put({t:'stone',nm:'The hanging rock · all the way to the plunge pool',p:perch,pts:path,
    radius:5.53,speed:27.1,cue:{by:'runner',zone,hidden:false,delay:.17,quake:.18,dust:3}});
  const [i,j,k]=perch;
  const ledge=new Body('A stone in the cleft');
  ledge.box([i,j-6,k-4.75],[16,12,15.5],0,'#506677',{taper:.85});
  ledge.box([i,j-.43,k],[13.45,.85,7.1],0,chalk);
  for(const e of [-1,1]){
    ledge.box([i+e*7.22,j+1.37,k-2],[2.7,8.34,11],e*8,wet,{roll:e*8,taper:.72});
    ledge.box([i+e*7.19,j+5.6,k-2],[2.76,.72,11.1],e*8,stone,{roll:e*8});
  }
  c.put(ledge.emit());
  // A visibly cracked timber under the stone. The rocks immediately
  // under it break early, giving a runner time to get up to speed.
  const stanchion=new Body('Last two lashings');
  for(const e of [-1,1]){
    stanchion.box([i+e*3.91,j+1.48,k+3.43],[.67,5.17,1.24],0,C.oak,{roll:-e*16});
    stanchion.box([i+e*3.43,j+3.19,k+3.43],[.73,.71,1.36],0,C.flag,{roll:-e*16});
    stanchion.box([i+e*2.92,j+1.83,k+4.26],[6.23,.68,1.02],0,C.plank,{roll:e*9});
  }
  c.put(stanchion.emit({cue:{by:'runner',zone,delay:.16,shake:.16,burst:15,dust:2,quake:.09}}));
  const gravel=new Body('Stone chips down the chute');
  for(let q=0;q<13;q++)gravel.box([i+9*hash(1,q)-4.45,j-.26,k+3.69+hash(4,q)],
    [1.25,1.3*hash(q,4)+.33,1.18],q*32,q%2?stone:chalk);
  c.put(gravel.emit({cue:{by:'runner',zone:[...c.p(105,0,2),20,24,9,c.yaw(105)],
    delay:.59,shake:.57,burst:6.5,quake:.07,dust:2.8}}));

  // The travelling stone, never a timer, punches out the fallen
  // foreyards one by one. Keep their centres out of the lens.
  for(const [q,s] of [157,189,241,311].entries()) {
    const truss=new Body('Burst yard · '+(q+1));
    for(const e of [-1,1]){
      c.block(truss,s,e*8.47,[.8,7.37,.95],{color:C.oak,roll:-e*4});
      c.block(truss,s,e*8.37,[1.13,1.18,1.21],{y:c.y(s)+2.14,color:C.brass});
      c.block(truss,s,e*7.25,[.7,4.7,.88],{y:c.y(s)+2.28,color:C.plank,roll:e*38});
      c.block(truss,s,e*5.67,[1.77,.6,.94],{y:c.y(s)+5.75,sink:0,color:C.flag,roll:e*8});
    }
    c.put(truss.emit({cue:{by:'boulder',zone:[...c.p(s,0,4),13,8,1,c.yaw(s)],burst:12,dust:1.59,quake:.05}}));
  }
  const spill=new Body('Step above the falls');
  for(let q=0;q<13;q++)spill.box([x-5.64-q*.39,y-.38,z+18+q*1.28],
    [11.45,.67,1.28],0,q%2?C.oak:C.plank);
  c.put(spill.emit({cue:{by:'boulder',zone:[x-5,6,z+33,3,11,4],burst:8.4,dust:1.38}}));
  const foam=new Body('Water breaks over the pool');
  for(let q=0;q<24;q++){
    const u=hash(q,6.11)*8,t=hash(13,q)*6.24;
    foam.box([x-13+u*Math.cos(t),-4.04,z+46+u*Math.sin(t)],[1.94,.92,1.53],q*57,q%3?C.foam:C.light);
  }
  c.put(foam.emit({cue:{by:'boulder',zone:[x-14,-6.1,z+49,6,1,8],hidden:true,burst:13,dust:3.18,quake:.09}}));
}

function bore(c,chute) {
  // The eye runs ahead, in world +Z. Broaden the rock at its height
  // over the outside of the bends. Leave the last chamber open to the pool.
  const shell=new Body('Salt cave · vault');
  let prev;
  for(const [i,s] of range(121,333,4.6).entries()) {
    const mouth=Math.max(0,1-(s-121)/47)**2;
    const out=Math.max(0,(s-294)/39)**1.5;
    const splay=mouth*45+out*35;
    const ebb=1.4*hash(s,67),bias=hash(s,1)*1.87;
    const q=[[-9.3-ebb,-16],[-9.59,1],[-10.8-bias,4.12],[-16.1-ebb,8],[-19.62,16.18],
      [-15.8,21+ebb],[-7.55,24+ebb],[3.15,25+bias],[13.3,23.04+ebb],[18.94,18.6],
      [19.8+ebb,12.98],[16.67+bias,8.2],[11.51+ebb,4.2],[9.61,1],[9.41+ebb,-16]]
      .map(([u,h])=>c.p(s,u+Math.sign(u)*splay,h+splay*.12));
    const tint=['#234254','#345862','#2c5162','#2a4255','#18304a','#152840','#182c46',
      '#203957','#152840','#193448','#24425d','#255069','#375967','#234254'];
    if(prev) for(let j=0;j<q.length-1;j++)
      shell.quad(prev[j],prev[j+1],q[j+1],q[j],shade(tint[j],(hash(i,j)-.51)*.21));
    prev=q;
  }
  // Alternating deep cuts and warm seams rush past the player, well
  // outside the gold bands. Each returns light to that side of the road.
  const wells=[[175,-1,7],[212,1,11],[241,1,5],[268,-1,10],[303,1,9]];
  const lights=wells.map(([s,e,r])=>[c.p(s,e*11,3),r+10,
    e>0?[.053,.205,.23]:[.26,.1,.036]]);
  const cuts=new Body('Salt cave · tide cuts');
  for(const [s,e,r] of wells) {
    const rim=e>0?'#7fd8cb':'#c68962',lower=e>0?'#397c83':'#87593e';
    const lines=[[-1,.68,1.8],[-.72,.3,2.3],[-.53,1,3.1],[-.4,1.3,4],
      [.08,.9,3.3],[.25,.52,2.2],[.53,.42,2.12],[.78,.34,1.45],[1,.65,1]];
    let last;
    for(const [along,lip,y] of lines) {
      const at=(u,h,ds=0)=>c.p(s+along*r+ds,e*(u+lip),h);
      const row=[at(9.54,-1),at(9.14,y*.7),at(9.31,y),at(9.47,y+.14),
        at(10.2,y+.52,.7),at(14.4,y+3.2,1),at(17.5,y+6,1.8)];
      if(last)['#18394a',lower,rim,lower,'#102837','#274156'].forEach((color,j)=>
        cuts.quad(last[j],last[j+1],row[j+1],row[j],color));
      last=row;
    }
  }
  bounce(chute,lights,[.56,.72,.8]);
  c.put(bounce(shell.emit({doubleSided:true,castShadow:false}),lights,[.47,.64,.75]));
  c.put(bounce(cuts.emit({doubleSided:true,castShadow:false}),lights));
}
