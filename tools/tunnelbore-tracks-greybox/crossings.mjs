// The three railway sections have different skylines. All the moving
// obstacles on the main line pass behind the rider on a clean run.
import { c, draw, scene, colours as C, SPAN, EXIT } from './survey.mjs';
import { hash, shade, rad } from '../ripcord-river-greybox/kit.mjs';

const zone = s => [...c.p(s, 0, 4), 21, 23, 3, c.yaw(s)];
const both = [-1, 1];

function uprights(s, top, w, tone) {
  scene(s);
  const beam = (b,u,y,a,h,d,col,roll=0) => b.box(c.p(s,u,y),[a,h,d],c.yaw(s),col,{roll});
  draw('Bearing piers', b => {
    for(const side of both) {
      const u = w * side;
      beam(b,u,top/2-15,3.8,top+30,4,tone);
      for(const y of [-4, 1.4, top-1.1]){
        beam(b,u,y,4.6,1.65,4.9,C.ink);
        beam(b,u,y+.56,4.74,.38,5.03,C.gold);
      }
      beam(b,u,top+.25,4.9,1.12,4.87,C.sand);
      beam(b,u*.78,top-1.84,1.24,7.43,2.85,C.sleeper,side*49);
    }
    beam(b,0,top+.24,2*w+6,1.6,3.1,C.wood);
    beam(b,0,top+1.13,2*w+6,.34,3.1,C.gold);
  });
}

// The locking bar drops in the interval between the board and the stone.
// The whole bar is physical from the moment it lands until the impact.
function portcullis(s, tint){
  uprights(s,17,11.7,tint);
  draw('Falling lock',b=>{
    for(let j=-4;j<=4;j++){
      const u=j*1.93;
      b.box(c.p(s,u,6.7),[1.71,13.4,1.7],c.yaw(s),tint);
      b.box(c.p(s,u,.83),[1.91,1.66,1.97],c.yaw(s),C.iron);
    }
    for(const y of [2.25,8.5,12.76]){
      b.box(c.p(s,0,y),[17.55,1.11,2],c.yaw(s),C.ink);
      b.box(c.p(s,0,y+.35),[17.65,.35,2.12],c.yaw(s),C.gold);
    }
    for(const u of [-5.78,0,5.78])
      b.box(c.p(s+.99,u,5.36),[2.3,2.3,.56],c.yaw(s),C.jade,{roll:45});
  },{solid:true,cue:{by:'runner',zone:zone(s+7),from:{move:[0,16,0]},seconds:.78,burst:14,quake:.44,dust:4}});
}

function waterfall(s, side, top, base, width, far=17.8){
  scene(s);
  const yaw=c.yaw(s), u=far*side;
  const tint=['#247e9d','#53c6d0','#4091a7','#126c8d','#72d6d9'];
  draw('Aqueduct',b=>{
    for(let i=0;i<4;i++){
      const y = top - i*7.8, taper = i ? 1.4 : 3.4;
      b.box(c.p(s,u+2.2*side,y),[taper+2,2.5,width+4],yaw,C.stone);
      for(const d of both){
        const x=s+d*(width/2+1.4);
        b.box(c.p(x,u+1.6*side,y-3.98),[5,8,3.3],c.yaw(x),C.stone);
        b.box(c.p(x,u+1.45*side,y-1.31),[5.8,.72,3.8],c.yaw(x),C.jade);
      }
    }
    for(let i=0;i<10;i++){
      const x=s+width*(i-4.5)/10, dy=c.y(x)+top+1.6+hash(x)-base;
      const w=width/10+.17, off=u-side*(1.3+.36*hash(s,i));
      b.box(c.p(x,off,0,base+dy/2),[1.12,dy,w],c.yaw(x),tint[i%5],{roll:-side*1.5});
      b.box(c.p(x,off-.44*side,top+1.45),[1.65,1.37,w],c.yaw(x),C.foam);
      const len=dy*(.12+.42*hash(x,side,i));
      b.box(c.p(x,off-side,0,base+len/2+(dy-len)*hash(i,x)),[.2,len,.19],c.yaw(x),C.foam);
      b.box(c.p(x,off-1.6*side,0,base+.64),[4,1.23,w],c.yaw(x),C.aqua,{roll:side*11});
    }
  },{castShadow:false});
}

function waterwheel(s, side, r){
  scene(s);
  const yaw=c.yaw(s)+90, axis=[Math.cos(rad(c.yaw(s))),0,-Math.sin(rad(c.yaw(s)))];
  const u=side*15.2, hub=c.p(s,u,3.7);
  function pt(x,y,z=0) {
    return [hub[0]+Math.cos(rad(yaw))*x+z*axis[0],hub[1]+y,hub[2]-Math.sin(rad(yaw))*x+z*axis[2]];
  }
  draw('Spillway wheel',b=>{
    for(let j=0;j<24;j++){
      const turn=j*15, x=Math.cos(rad(turn)), y=Math.sin(rad(turn));
      for(const z of [-1.44,1.44]) b.box(pt(r*x,r*y,z),[.86,.27*r,.6],yaw,C.iron,{roll:turn});
      b.box(pt(r*x,r*y),[1.52,.45,4.1],yaw,j%2?C.sleeper:C.wood,{roll:turn-22});
      if(j%3===0)b.box(pt(r*x*.52,r*y*.52),[r,.94,1.7],yaw,C.wood,{roll:turn});
    }
    b.box(hub,[r*.38,r*.38,4.32],yaw,C.ink);
    b.box(pt(0,0,-side*2.27),[r*.24,r*.24,.3],yaw,C.gold,{roll:45});
  }, {origin:hub,turning:{axis,speed:side*24}});
  draw('Wheel bearings',b=>{
    for (const z of [2.81,-2.81]){
      b.box(pt(0,-13,z),[1.9,26,.94],yaw,C.stone);
      b.box(pt(0,0,z),[2.4,2.4,1.19],yaw,C.jade,{roll:45});
    }
  });
}

// The cliffs give way to ranks of stepped masonry on the outside of a bend.
function terrace(s, side, u, y, steps, size) {
  scene(s);
  const yaw=c.yaw(s);
  draw('Stepped sanctuary',b=>{
    b.box(c.p(s,side*u,y-16),[size,28,size],yaw,C.stone);
    for(let j=0;j<steps;j++){
      const w=size-j*(size-13)/steps, h=y+j*4.6, col=shade(C.stone,.22*hash(j,s)-.1);
      b.box(c.p(s,side*u,h),[w,5.1,w],yaw,col,{taper:.96});
      b.box(c.p(s,side*u,h+2.4),[w+.2,.78,w+.2],yaw,j%3?C.jade:C.sand);
    }
    const h=y+steps*4.6;
    for(const a of both) for(const d of both) b.box(c.p(s+a*5,side*u+d*5,h+2),[2.3,10,2.3],yaw,C.ink);
    b.box(c.p(s,side*u,h+7),[15,1.6,15],yaw,C.gold);
    b.box(c.p(s,side*u,h+9),[13,3,13],yaw,C.stone,{taper:.54});
  });
}

function obelisk(s, side) {
  scene(s);
  const yaw=c.yaw(s), u=side*12.3, pivot=c.p(s,u,-.25);
  const axis=[Math.sin(rad(yaw)),0,Math.cos(rad(yaw))];
  draw('Foot of the sentinel',b=>{
    b.box(c.p(s,u,-10.6),[5.1,21,5.16],yaw,C.ink);
    b.box(c.p(s,u,-.72),[5.8,1,5.8],yaw,C.sand);
  });
  draw('Toppling sentinel',b=>{
    b.box(c.p(s,u,11),[4.9,22,4.9],yaw,'#934c34',{taper:.6});
    b.box(c.p(s,u,23.7),[3.16,3.45,3.16],yaw,C.gold,{taper:.04});
    for(const h of [2,9,20.6]){
      const w=5.5-h*.083;
      b.box(c.p(s,u,h),[w,1.7,w],yaw,C.ink);
      b.box(c.p(s,u,h+.6),[w+.12,.46,w+.12],yaw,C.gold);
    }
    for(const h of [4.4,6.8,12.4,15.4,18.4])
      b.box(c.p(s+2.39-h*.04,u,h),[1.38,1.38,.32],yaw,C.jade,{roll:45});
  },{cue:{by:'runner',zone:zone(s+4),shake:.21,delay:.21,seconds:1.18,
    to:{axis,turn:side*138,pivot,move:[0,-6,0]},gone:true,dust:3,quake:.48}});
}

export function crossings() {
  // A second, intact seal across the opening ram's path.
  portcullis(133,C.stone);
  terrace(217,1,57,-25,9,48);
  waterfall(276,-1,16,-1,11);
  // An aqueduct drains down both sides of the line in three steps.
  for(const args of [[539,1,18,15,19],[571,-1,24,15,13],[617,1,16,15,14],
    [659,-1,21,15,20],[678,1,22,15,14],[736,-1,15,15,19],[771,1,14,15,14],[803,-1,20,15,17]])
    waterfall(...args);
  waterwheel(562,1,9.3);waterwheel(653,-1,12.6);waterwheel(746,1,10.4);
  portcullis(691,C.jade);
  // A high chute, a colonnade coming down one side at a time, then open sky.
  uprights(SPAN-12,32,11.9,C.stone);
  for(const side of both)draw('Release chute',b=>{
    for(const h of [12,20,28]){
      b.box(c.p(SPAN-12,side*9,h),[2.8,7.93,14],-90,C.stone);
      b.box(c.p(SPAN-12,side*9,h+3.3),[3.4,1.25,15],-90,C.ink);
      b.box(c.p(SPAN-12,side*9,h+3.1),[3.55,.42,15.1],-90,C.gold);
    }
  });
  terrace(1118,-1,50,-33,11,50);
  for (const [s,k] of [[1117,1],[1151,-1],[1197,1],[1226,-1],[1264,1]]) obelisk(s,k);
  terrace(1290,1,47,-34,11,44);
  // The final arch is open. There is no jam to hide the free fall.
  for(const s of [1340,EXIT+19]) uprights(s,17,11.9,C.stone);
}
