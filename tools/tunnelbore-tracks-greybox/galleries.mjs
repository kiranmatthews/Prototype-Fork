// The shafts run in front of the old workings. All vertical offsets below
// are measured from the sill, just as they are in shafts.mjs.
import { c, draw, scene, colours as C } from './survey.mjs';
import { WINCH, WELL, ESCAPE } from './route.mjs';
import { sun } from './bore.mjs';
import { range, hash, shade, rad } from '../ripcord-river-greybox/kit.mjs';

function workings(s, end, high, wall) {
  // The works continue along the bank after the rails turn away.
  const [x0,y0,z0] = c.p(s);
  const p = (x,y,z=0) => [x0+x,y0+y,z0+z];
  const trigger = (x,y,w=3,h=8) => [...p(x,y,0),w,h,10];
  const beam = (b,x,y,z,w,h,d,tint,roll=0) => b.box(p(x,y,z),[w,h,d],0,tint,{roll});
  // Keep the water below the catch ledges, even at the widest camera angle.
  scene(s);
  draw('Tailwater', b => {
    // The last pool begins beyond the open ore sink.
    beam(b,end/2+20,-14.6,wall?0:-2,end+204,4,wall?196:76,C.water);
    for (const z of [-29,-24,-17,-11,-5]) for(const x of range(6,end-6,11))
      beam(b,x,-12.58,z+hash(x,z)*3,2+6*hash(z,x),.08,.47,'#4899aa');
  },{castShadow:false});
  // The roof holds the stirrups and spars.
  for (const [i,x] of (wall ? range(7,end-5,18) : []).entries()) {
    scene(s+x);
    draw('Back wall · bay ' + (i+1), b => {
      const color = shade(wall,.06*hash(s,x)-.025);
      beam(b,x,high/2-8,-42,20,high+65,4,color);
      beam(b,x,high/2-8,-37.5,3.9,high+64,5,shade(color,-.23));
      beam(b,x+9,high/2-9,-39.4,10,high+10,.6,shade(color,-.4));
      for (let y=-10; y < high+6; y+=14) {
        beam(b,x,y,-35,5,1.35,5.3,shade(color,.06));
        beam(b,x+9,y-1.5,-38,12,.58,3,shade(color,.02));
      }
      const v = high-7*(i%3);
      beam(b,x,v,-13,2,3,22, C.iron);
      beam(b,x+9,v,-23,21,1,1.4,C.wood);
      for (const d of [-1,1]) {
        beam(b,x+4*d,v-3,-22,.82,11,1.57,C.wood,-d*48);
        beam(b,x+d*1.3, v-6, -19,.22,14,1.1,C.rust);
      }
    });
  }
  function piles(x1,x2,y,bottom=-17) {
    scene(s+x1);
    draw('Landing piles',b=>{
      const span=x2-x1;
      beam(b,x1+span/2,y-1.09,0,span,.27,4.92,C.wood);
      beam(b,x1+span/2,y-.27,2.405,span,.13,.03,C.gold);
      for(const x of range(x1+1,x2-1,8.5)){
        beam(b,x,(y+bottom-1)/2,-.14,1.3,y-bottom-1,3.4,C.stone);
        beam(b,x,y-1.58,-.14,2.08,.86,3.97,C.ink);
        beam(b,x,y-2.05,-.14,1.85,.22,3.84,C.gold);
        if (y-bottom > 6) for(const side of [-1,1]) {
          const dx=Math.min(1.65,side<0?(x-x1)/2:(x2-x)/2);
          if (dx>.65) beam(b,x+dx*side,y-3.05,.08,.57,5,2.74,C.stone,-side*41);
        }
      }
    });
  }
  function bracket(x,top,base){
    scene(s+x);
    const w=1.5;
    draw('Hoist upright',b=>{
      beam(b,x,(top+base)/2,-5.8,w,top-base,2.55,C.ink);
      beam(b,x,top-.8,-5.7,w+.51,1.65,2.81,C.iron);
      beam(b,x,top-.28,-5.66,w+.66,.34,3.04,C.gold);
      beam(b,x,top-1.7,-4.52,.59,3.3,.62,C.stone);
      for (let y=base+4;y<top-3;y+=6.6) beam(b,x,y,-5.8,w+.22,.64,2.81,C.iron);
    });
  }
  function gallows(x,y){
    // Keep a dark, quiet patch behind a pale, moving cable.
    scene(s+x);
    draw('Suspended crossbar',b=>{
      beam(b,x,y,-11,1,1,11,C.wood);
      for (const d of [-1,1]) {
        beam(b,x+3*d,y+3,-9,.61,9,.73,C.iron,-d*45);
        beam(b,x+d*6,(y+7+high)/2,-9,.49,Math.abs(high-y-7)+1,.66,C.stone);
      }
      beam(b,x,y+6,-9,14,1,1.25,C.wood);
      beam(b,x,y+.3,-6,1.5,1.5,2,C.iron);
    });
  }
  function wheel(x,y,z,r,velocity,lit=false){
    scene(s+x);
    const pivot=p(x,y,z);
    draw('Sun wheel',b=>{
      // Two rims and four pairs of spokes, turning about the bearing.
      for (let i=0;i<24;i++) {
        const a=i*15, cos=Math.cos(rad(a)), sin=Math.sin(rad(a));
        beam(b,x+r*cos,y+r*sin,z,.082*r,.265*r,.15*r,i%3?C.iron:C.wood,a);
        if (i%3===0) {
          beam(b,x+r*.54*cos,y+r*.54*sin,z,.88*r,.066*r,.11*r,C.wood,a);
          beam(b,x+r*1.07*cos,y+r*1.07*sin,z,.12*r,.12*r,.24*r,lit?C.sleeper:C.stone,a);
        }
      }
      sun(b,p(x,y,z+r*.145),r*.54,0,lit);
    },{ origin:pivot, turning:{axis:[0,0,1],speed:velocity} });
  }
  function fall(x,top,bottom,z,w,phase=0) {
    scene(s+x);
    draw('Water spilling into the well',b=>{
      for (let k=0;k<7;k++){
        const yy=top+hash(x,k), dy=yy-bottom;
        const colour=[C.water,'#4299ab','#55b5be',C.water,'#3789a8'][k%5];
        beam(b,x+(k-3)*w/7,yy-dy/2,z+hash(k),w/7+.04,dy,1,colour);
        beam(b,x+(k-3)*w/7,yy-1.2,z+.4,w/7+.05,2,1.1,C.foam);
        const length=dy*(.09+.29*hash(x,k,phase));
        beam(b,x+(k-3)*w/7,yy-(dy-length)*hash(k,x)-length/2,z+1.65,.19,length,.15,C.foam);
      }
    }, { castShadow:false });
  }
  if (wall) {
    // As the track sweeps away from the gallery the camera can see
    // right along the far bank, through the arch of the next hopper.
    scene(s+end);
    const sluice = s===WINCH, roof = sluice ? 32.9 : 33.6;
    const tone = sluice ? C.cliff : '#71534a';
    draw('Far bank of the cutting', b=>{
      for (let i=0;i<8;i++) {
        const x=end+7+18*i, h=roof+[4,11,-1,6,15,-3,9,17][i], z=-78+7*hash(s,i);
        beam(b,x,(h-20)/2,z,22,h+20,26,shade(tone,.15*hash(i,s)-.08));
        beam(b,x,h,z,22.4,1.4,26.4,shade(C.jade,-.37));
      }
      for (let i=0;i<6;i++) {
        const x=end+76+10*i, h=roof-8+14*hash(s,i,2), z=-42+14*i;
        beam(b,x,(h-20)/2,z,24,h+20,27,tone);
        beam(b,x,h,z,24.5,1.4,27.5,C.stone);
      }
    });
    if (sluice) {
      // The open bays feed the flooded cutting below.
      draw('Sluice head', b=>{
        beam(b,end+36,roof-22,-46,74,47,9,C.stone);
        beam(b,end+36,roof+1.4,-46,75,1.6,10.5,C.sand);
        for (let i=0;i<5;i++) {
          const x=end+18*i;
          beam(b,x,roof-21,-41,5.5,52,8,C.ink);
          beam(b,x,roof+4,-41,6.6,1,8.7,C.jade);
          beam(b,x,roof-7,-37,3,3,1,C.sleeper,45);
        }
      });
      for (const x of [9,27,45,63]) fall(end+x,roof+1.52,-15,-41,11);
    } else {
      // A terraced sun shrine marks the turn onto the last railway.
      draw('Sun steps across the well', b=>{
        const x=end+36;
        beam(b,x,1,-52,78,35,33,tone);
        for (let i=0;i<6;i++) {
          const w=72-i*10, y=roof-14+i*3.2;
          beam(b,x,y,-49,w,3.4,w*.47,i%2?tone:C.rust);
          beam(b,x,y+1.44,-49,w+.6,.58,w*.47+.6,C.sand);
        }
        // The rider sees the shrine from below its lintel. Set the sun on
        // the near face, above the highest tread of the central stair.
        for (let i=0;i<12;i++) {
          const z=-31.1-i*.66, top=roof-12.3+i*.8;
          beam(b,x,top-2,z,10,4,3,C.wood);
          beam(b,x,top-.1,z+1.24,10.1,.2,.78,C.sand);
        }
        beam(b,x,roof+.7,-42,14,12.8,5,C.ink);
        for (const side of [-1,1]) {
          beam(b,x+side*7,roof+.7,-43,1.8,12.8,10,C.stone);
          for (const y of [-4,5.8]) beam(b,x+side*7,roof+y,-43,2.3,.64,10.6,C.gold);
        }
        beam(b,x,roof+7.6,-44,21,1.4,13,C.gold);
        sun(b,p(x,roof+1.3,-38.2),5.2,0,true);
      });
    }
  }
  // Chevron pairs at the last useful rung indicate a sideways launch.
  function leap(x,y,sign=1){
    scene(s+x);
    draw('Leave the ladder here', b=>{
      for(const dx of [1.28,2.12]) for(const dy of [-1,1])
        beam(b,x+sign*dx,y+dy*.23,-.93,.74,.22,.23,C.gold,-sign*dy*40);
    });
  }
  function drop(x,highY,lowY,when,delay=0) {
    const d=highY-lowY;
    draw('Released counterweight',b=>{
      beam(b,x,highY+14,-10,.45,28,.45,C.iron);
      beam(b,x,highY,-10,3.7,6,4.3,C.stone);
      for(const m of [-2.7,2.7]) beam(b,x,highY+m,-10,4.15,.72,4.7,C.iron);
      beam(b,x,highY,-7.78,1.62,1.62,.31,C.gold,45);
    },{ cue:{by:'runner', zone:when, delay:.26+delay, shake:.26,
      to:{move:[0,-d,0]}, seconds:Math.sqrt(d/13), quake:.42,dust:3} });
  }
  return { p, beam, trigger, piles, bracket, gallows, wheel, fall, leap, drop };
}

function winchHouse() {
  const { p,beam,trigger,piles,bracket,gallows,wheel,fall,leap,drop }=workings(WINCH,153,41,'#45626c');
  piles(13,34,0); piles(42.3,68.15,0); piles(68.15,105.35,16.1);
  piles(105.35,123,32.9); piles(136,153,32.9);
  for (const [x,top] of [[63,11.2],[67.4,16.1],[94,25.9],[104.6,32.9]]) bracket(x,top,-15);
  gallows(36.9,8.35);gallows(98.2,33.5);
  leap(63,10); leap(94,24.6);
  wheel(28,1.5,-18,10.8,-13);
  wheel(72.8,19,-19,10.2,17);
  wheel(93.6,14.9,-15,6.3,-21);
  fall(48,28,-19,-29,9);
  fall(130,48,-14,-24,16);
  scene(WINCH);
  drop(30,13,-16,trigger(27,1));
  drop(58.6,21,-9,trigger(63,6,3,2));
  drop(75,29,-8,trigger(67.4,13,4,2));
  // As the second swing comes into view a crane folds down behind it.
  scene(WINCH+77);
  draw('Failing derrick',b=>{
    beam(b,111,28,-13,2,29,2,C.wood);
    beam(b,108.5,42.5,-13,22,1.3,1.72,C.iron);
    beam(b,106.6,38,-13,.82,12.7,1.36,C.sleeper,45);
    for(const x of [99,116])beam(b,x,41,-13,2,2,2,C.gold,45);
  },{cue:{by:'runner',zone:trigger(94,21,3,3),shake:.48,delay:.48,seconds:2.6,
      to:{turn:-99,axis:[0,0,1],pivot:p(111,13.5,-13)},quake:.45,dust:3}});
  drop(120,43,11,trigger(109,33));
}

function deepWell(){
  const { p,beam,trigger,piles,bracket,gallows,wheel,fall,leap,drop }=workings(WELL,186,52,'#24485b');
  piles(13,34,0); piles(44.25,62,9.8); piles(76,114.25,9.8);
  piles(114.25,143,33.6); piles(157.8,164,33.6); piles(176,186,33.6);
  for(const [x,top] of [[43.5,9.8],[99,23.8],[103.3,28.7],[113.5,33.6],[108.9,39.9]]) bracket(x,top,-15);
  for(const [x,y] of [[36.9,9.75],[107.6,35.5],[145.9,43.3],[152.9,43.5]]) gallows(x,y);
  leap(99,22.5); leap(103.3,27.35); leap(113.5,34.25,-1);
  wheel(46,10,-20,9.2,-25);
  wheel(103.4,35.8,-25,16.8,5.5,true);
  wheel(149,25,-21,9.5,-13.5);
  fall(27,32,-24,-24,6); fall(69,40,-15,-27,14); fall(126,53,-18,-26,8); fall(171,53,-15,-24,11);
  scene(WELL);
  // The rolling load crosses on a separate line in deep space. It opens
  // the lower gate just as the player takes the first drawbridge.
  // The one-shot gallery stone starts inside a covered chute, hidden
  // from the climbing camera. The incline ends over open tailwater.
  draw('Feed to the floodgate', b => {
    for (const z of [-17.2, -6.8]) {
      beam(b,11,19,z,20,14,1.7,C.stone);
      beam(b,11,25,z,21,1.3,2.1,C.ink);
      beam(b,11,14,z,20.5,.6,2.04,C.gold);
      for (const x of [3,20]) beam(b,x,6,z,1.9,38,2.4,C.ink);
    }
    beam(b,11,26.3,-12,21,1.6,13,C.sand);
    beam(b,2,19,-12,1.8,14,10,C.stone);
    beam(b,5,16.73,-12,6,1.22,8,C.stone,-6.58);
    sun(b,p(11,19.3,-5.73),4.1,0,true);
  });
  const line=[[8,17],[34,14],[52,12],[60,10],[65,6],[69,1],[74,-9],[78,-22]];
  const path=line.map(([x,y])=>p(x,y,-12));
  c.put({t:'stone',nm:'Runaway on the gallery behind',p:path[0],pts:path,radius:3.7,speed:17,
    cue:{by:'runner',zone:trigger(43.5,6,4,3),quake:.22,dust:2}});
  draw('Overhead incline',b=>{
    for (let i=1;i<=3;i++){
      const [x,y]=line[i-1],[x2,y2]=line[i];
      beam(b,(x+x2)/2,(y+y2)/2-.6,-12,Math.hypot(x2-x,y-y2)+.12,1.3,6,C.stone,Math.atan2(y2-y,x2-x)*180/Math.PI);
    }
  });
  draw('Floodgate masonry',b=>{
    for(let i=0;i<5;i++)for(let j=0;j<3;j++) beam(b,58,11+2*i,-15+3*j,1.9,1.96,2.94,i%2?C.stone:C.ink);
  },{cue:{by:'boulder',zone:[...p(58,12,-12),2,7,6],burst:9,dust:4,quake:.45}});
  scene(WELL+85);
  // The climb, not a clock, draws the two halves of the sun well apart.
  for(const side of [-1,1])draw('Sun shutters',b=>{
    const x=104+side*9;
    beam(b,x,30,-17,18,44,1.34,C.stone);
    for(const n of [1,4,7])beam(b,104+n*side,30,-16.2,.65,44,.51,n===1?C.gold:C.ink);
    for(const y of [18,26,34,42]) beam(b,x,y,-16.2,3.5,3.5,.55,C.jade,45);
  },{cue:{by:'runner',zone:trigger(99,18,4,2),seconds:2.6,ease:'slide',
    to:{move:[side*18.5,0,0]},quake:.25,dust:1}});
  draw('Cantilevered crown',b=>{
    beam(b,104.55,38.74,-.28,7.28,.49,4.5,C.iron);
    beam(b,104.55,38.39,-.28,6.55,.29,4.1,C.gold);
    for(const x of [101.8,107.28])beam(b,x,38.65,-4.2,.65,1,8,C.iron);
  });
  scene(WELL+128);
  // The centre of the suspended bridge goes first. The two ropes stay.
  for (let i=0;i<5;i++){
    const x=144.5+i*2.95;
    draw('Breaking span '+(i+1),b=>{
      for(const dx of [-.95,0,.95])beam(b,x+dx,33.28,0,.91,.64,4.6,C.sleeper);
      for(const z of [-1.5,1.5])beam(b,x,32.81,z,2.92,.43,.58,C.wood);
    },{cue:{by:'runner',zone:trigger(129.5,34),delay:.3+.12*Math.abs(i-2),shake:.3,
       to:{move:[i-2,-26,-5],turn:(i-2)*83,axis:[0,0,1],pivot:p(x,33.28,0)},seconds:1.34,gone:true,quake:i===2?.45:0,dust:1}});
  }
  drop(160,46,9,trigger(144,34,4,13));
}

function outside(){
  const { p,beam,trigger,piles,bracket,gallows,wheel,fall }=workings(ESCAPE,77,28);
  scene(ESCAPE);
  piles(13,33,0); piles(42.45,77,9.8);
  gallows(35.9,10.8);bracket(41.7,9.8,-15);
  // The hoist breaks out into daylight. The stepped ridge continues into
  // the mist behind the sun, well outside the narrow playable gallery.
  for(const [x,y,z] of [[-4,19,-46],[24,11,-66],[42,2,-57],[92,7,-63],[129,24,-87]]){
    draw('Sun terraces', b=>{
      beam(b,x,y-32,z,36,33,33,C.stone);
      for(let i=0;i<5;i++) {
        const yy=y-14+i*3.35,w=34-5*i;
        beam(b,x,yy,z,w,3.5,w, i%2?C.stone:'#517674');
        beam(b,x,yy+1.52,z,w+.45,.73,w+.45,C.jade);
      }
      for(const d of [-1,1])beam(b,x+d*4,y+4.3,z,1.62,6,2.4,C.ink);
      beam(b,x,y+7.7,z,11.6,1.2,6.2,C.sand);
    });
  }
  draw('Daylight spillway',b=>{
    beam(b,24,-6,-29,25,57,8,C.stone);
    beam(b,24,22,-29,27,3,10,C.ink);
    beam(b,24,23.4,-29,27.5,.85,10.4,C.sand);
    for(const d of [-1,1])beam(b,24+d*10,-5,-24,4,60,4,C.ink);
    beam(b,35.9,28,-9,16,1.6,2,C.wood);
    for(const x of [29.9,41.9]){
      beam(b,x,28,-20,2,1.6,22,C.wood);
      beam(b,x,23,-29,2,11.5,2,C.ink);
    }
  });
  fall(24,24,-15,-23,14);
  wheel(68,14,-19,12.5,9,true);
  draw('The sun gate · lintel',b=>{
    for(const d of [-1,1]){
      beam(b,68+d*3.8,13,-3.3,1.24,9,1.24,C.ink);
      for(const y of [10.4,16.6])beam(b,68+d*3.8,y,-3.3,1.51,.58,1.52,C.gold);
    }
    beam(b,68,17.5,-3.3,10,1.14,2,C.stone);
    beam(b,68,18.12,-3.3,11,.46,2.4,C.gold);
    sun(b,p(68,17.6,-2),1.69,0,true);
  });
  // The last masonry screen opens on the climb, revealing the exit.
  for(const sign of [-1,1]){
    const x=61+sign*12;
    draw('Sanctuary face',b=>{
      beam(b,x,14,-10,24,34,2.6,C.stone);
      for(const k of [1,6,11])beam(b,61+k*sign,14,-8.6,1.12,33,1.4,k===1?C.gold:C.ink);
      beam(b,x,13,-8.3,5,5,1,C.jade,45);
    },{cue:{by:'runner',zone:trigger(41.7,5,4,2.2),seconds:2,ease:'slide',to:{move:[sign*26,0,-1]},dust:3,quake:.25}});
  }
}
export function galleries(){winchHouse();deepWell();outside();}
