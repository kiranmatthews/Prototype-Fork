import { wreck } from './wreck.mjs';
// Sightlines off the road. Large planes, timber sections and silhouettes.
// Each is a drawing in the editor. None of these shapes can carry a rider.
import { caves } from './cavern.mjs';
import { stern, sweep, portPoint } from './chart.mjs';
import { Body, C, leg, range, group, weights, components } from './dockyard.mjs';
import { hash, pick, lerp } from '../ripcord-river-greybox/kit.mjs';

import { tide, wet, stone, chalk } from './shoal.mjs';
import { strand, islands } from './island.mjs';

const salt = '#ecddbd', tile = '#9f5949', wall = '#b58c6f';
const pair = [-1, 1];

function beam(b, a, z, w, color) {
  const [x, y, h] = z.map((v, i) => v - a[i]);
  b.box(a.map((v, i) => (v + z[i]) / 2), [Math.hypot(x, y, h), w, w],
    Math.atan2(-h, x) * 180 / Math.PI, color, { roll: Math.atan2(y, Math.hypot(x, h)) * 180 / Math.PI });
}

// Pale ripples sit on top of a continuous blue sea. Give the edges of piers
// a shallower band so a change of height still reads against the same water.
function water(d) {
  d.scene(21, 'The tide');
  d.put('pit', 'The undertow', [215, -4.7, -510], { s: [1100, 1, 1580], invisible: true });
  const sheet = new Body('Tide table');
  sheet.quad([-790,tide,570], [1210,tide,570], [1210,tide,-1950], [-790,tide,-1950], '#146e90');
  d.body(sheet, { castShadow: false });
  function ripple(b, x, z, w, depth, y, color, slant = 0) {
    b.quad([x-w,y,z+depth], [x+w,y,z+depth], [x+w+slant,y,z-depth], [x-w+slant,y,z-depth], color);
  }
  for (const [x, z, w, depth] of [[-253,-276,135,121],[-268,-453,101,103],[-88,-366,159,134],[192,-553,323,116],
    [448,-768,160,98],[403,-1012,157,146],[379,-1278,147,117]]) {
    const b = new Body('Tide · sun on the chop');
    for (let i = 0; i < 74; i++) {
      const rnd = k => hash(x,z,i,k);
      const sx = x + (2*rnd(1)-1)*w, sz = z + (2*rnd(2)-1)*depth;
      ripple(b, sx, sz, 2+11*rnd(3), .04+rnd(4)*.31, tide+.09+((i%5)*.02),
        pick(['#349db6','#4daabe','#1f738f','#83ced8'],x,z,i), 2.5);
    }
    d.body(b, { castShadow: false });
  }
  // Continuous shallows under the piers. The outer contour varies between
  // stations to keep a bright cross-line from reading as another take-off.
  for (const [x, z, w, a, end, side, quay] of [[0,0,15,245,540], [0,0,15,-24,323,false,true], [0,-560,13,-42,458,true],
    [450,-560,17,2,333], [450,-560,17,478,702]]) {
    const b = new Body('Shoals');
    const at = (s, u, lift) => {
      if(x===450) {
        const [a,b]=stern.world(s,u);
        return [a,tide+lift,b];
      }
      return quay ? portPoint(s,u,tide+lift) : side ? [x+s,tide+lift+.014,z+u] : [x+u,tide+lift,z-s];
    };
    let last;
    for (const [i, s] of range(a,end,9).entries()) {
      const r = (e,k) => e*w*(.89+.39*hash(z,i,e,k));
      const row = [
        [at(s,r(-1,0),.022),at(s,r(1,0),.022)],
        [at(s,r(-1,1)*.62,.05),at(s,r(1,1)*.62,.05)],
      ];
      if (last) for (const k of [0,1]) b.quad(last[k][0],last[k][1],row[k][1],row[k][0],
        k ? '#37c2bb' : '#229baf');
      for (const e of pair) {
        if (hash(z,i,e)<.37) continue;
        const u = r(e,2)*.69, long = 1.5+hash(z,i)*4.8;
        b.quad(at(s,u-.12,.16), at(s,u+.02,.16), at(s+long,u+.87,.16), at(s+long,u+.8,.16), '#bbf5de');
        b.quad(at(s+long,u+.8,.16),at(s+long,u+.87,.16),at(s+long+.89,u+.49,.16),at(s+long+.44,u+.52,.16),'#bbf5de');
      }
      last = row;
    }
    d.body(b, { castShadow: false });
  }
}

function pennant(b, x, y, z, size, color = C.flag) {
  b.add([[x,y,z],[x+size*.5,y+size*.03,z-.55],[x+size,y-size*.06,z],
    [x+size*.5,y-size*.24,z-.55],[x,y-size*.25,z]], [0,4,3,0,3,1,1,3,2],color);
}

export function harbour() {
  const d=leg('quay');
  water(d);
  strand(d);
  caves(d);
  broadside(d);
  interior(leg('hold'));
  const transom=components.length;
  quarterdeck(leg('quay'));
  sweep(stern,components.slice(transom));
  islands(d);
}

function broadside(d) {
  d.scene(26, 'The Crown · port battery');
  const { block, body, point } = d;
  // The ship has run bow first into the rock and broken its back.
  // The side camera runs inside the hull on the far side of this skin.
  // Strakes climb to the stem. Split them individually around the two
  // tears, exposing bent ribs, the mouth of the hold and open water.
  const run = (lo,hi,top,rake,open,seed) => {
    const b=new Body('The Crown · frame '+seed);
    const point=(t,h,d=0)=>{
      const bottom=top+rake*(t-.5);
      const camber=1-(h-.57)**2*3.2;
      return [lerp(lo,hi,t),-7+h*(bottom+7),
        -516+6.2*camber+(seed<=2 ? -Math.max(0,(-lerp(lo,hi,t)-32)*.39) : 0)+d];
    };
    const board=(q,r,h,k,d,col)=>{
      const a=point(q,h,d),b0=point(r,h,d),c=point(r,k,d),z=point(q,k,d);
      const back=([x,y,v])=>[x,y,v-3.28];
      b.quad(a,b0,c,z,col);
      b.quad(z,c,back(c),back(z),C.oak);
      b.quad(a,z,back(z),back(a),C.hull);
      b.quad(c,b0,back(b0),back(c),C.hull);
    };
    for (let i=0;i<10;i++){
      let start=0,end=1;
      if(open){
        const r=.19+hash(seed,i)*.65;
        if(open===1) end=i<3?1:i<7?.19+.7*r:.1;
        if(open===2) start=i<2?0:i<7?.46*r:Math.min(.81,.37+.44*r);
        if(open===3) end=i<2?1:i<6?.7:hash(seed,i)*.51;
      }
      board(start,end,i*.1,(i+1)*.1,.23*(i%2),i<=2?tile:i<=4?C.hull:i%3?C.oak:'#935f49');
      if(i===4 || i===9) board(start,end,i*.1+.038,i*.1+.075,.51,i===4?'#bd7e49':C.brass);
      if(i===9) beam(b,point(start,1,.4),point(end,1,.4),1.39,C.hull);
    }
    const n=Math.ceil((hi-lo)/8.5);
    for(let j=0;j<=n;j++) {
      const q=j/n,w=1.1+.34*hash(seed,j);
      const top=open ? .47+.74*hash(j,seed,2) : 1.035;
      let a=point(q,.03,1.14);
      for(const y of [.26,.55,.81,1.05,1.24]){
        const end=point(q,Math.min(top,y),1.12);
        end[0]+=y*y*(open ? (hash(seed,j)-.5)*8 : .17);
        beam(b,a,end,w,C.hull);
        a=end;
        if(y>=top)break;
      }
      if(j===n||open||hi-lo<12)continue;
      const mid=(j+.5)/n;
      beam(b,point(mid-.24/n,.694,1.7),point(mid+.24/n,.694,1.7),3.34,C.tar);
      beam(b,point(mid-.29/n,.765,1.7),point(mid+.29/n,.765,1.7),.56,C.plank);
    }
    body(b,{doubleSided:true});
  };
  for (const [i,v] of [[-73,-54,28,-11],[-54,-37,23,-2],[-37,-20,19,-6,1],
    [-20,-11,20,5,2],[11,33,22,-3],[33,49,18,-6,1],[49,66,16,-4,2],
    [66,110,13,-5],[110,153,12,4],[153,186,17,5,3],
    [203,250,8,7,2],[250,310,18,6],[310,369,22,4],[369,416,21,-6,1],
    [420,450,26,9,2],[450,478,31,5]].entries()) run(v[0],v[1],v[2],v[3],v[4],i);
  wreck(d,beam);
  const b = new Body('Broken gun port');
  for (const e of pair) {
    const u = e*11.8;
    block(b,512,e<0?539:526,u,5.4,-7,21.8,C.hull);
    if (e>0) block(b,526,539,u,5.4,-7,8.3,C.hull);
    block(b,511,513,u,3.7,-6,22.6,C.oak);
    for (const y of [4,8.5,16.35,19]) block(b,510.61,514,u,4,y,y+.73,C.brass);
    beam(b, point(512,u,12.8), point(512,e*5,21.6),1.75,C.oak);
    block(b,537.8,547,e*7.6,2.37,-6,e<0?17.3:8.3,C.oak);
    for (const y of (e<0?[6.14,11.8,16.2]:[6.14])) block(b,537.5,547,e*7.6,2.69,y,y+.82,C.brass);
  }
  // As the shutter rises, the starboard casing gives way. By the time
  // the runner steps into the cutaway there is a real hole for the eye.
  const casing = new Body('Gun port · lose the cheek');
  block(casing,526,539,11.8,5.4,8.3,21.8,C.hull);
  block(casing,537.8,547,7.6,2.37,8.3,17.3,C.oak);
  for (const y of [11.8,16.2]) block(casing,537.5,547,7.6,2.69,y,y+.82,C.brass);
  body(casing,{cue:d.cue(542.85,{delay:.26,shake:.24,seconds:.92,gone:true,dust:2,
    to:{move:[4.5,-25.3,0],turn:-28,axis:[0,0,1],pivot:point(535,13,9)}},9)});
  block(b,510.5,515,0,32.2,20,24.4,C.hull);
  block(b,510,515,0,32.85,23.4,24.3,C.brass);
  block(b,509.36,510.55,0,6.8,18.8,25.6,C.brass,0,{roll:45});
  block(b,508.62,510.34,0,4.9,19.75,24.65,C.flag,0,{roll:45});
  block(b,508.45,509.26,0,2.2,21.1,23.3,salt,0,{roll:45});
  body(b);
}

function interior(d) {
  const { point, block, body } = d;
  d.scene(27, 'Inside the Crown');
  const back = new Body('Bow · follow the gold');
  // Two right-pointing heads are visible before the handover to side-on controls.
  for (const x of [-.6,1.8]) for (const sign of pair)
    back.box([x,12.8+sign*.83,-564.82],[.54,2.88,.18],0,C.lift,{roll:sign*45});
  for (const y of [9,16,18]) back.box([1,y,-564.65], [14,.6,.65],0,C.oak);
  body(back);

  // A cutaway of the far skin. Gaps between pairs of ribs are real windows.
  // Leave the nine breakaway panels to the gun crew. No backing behind them.
  const bays = (a, z, y, n) => {
    const b = new Body('Hull · gun ports ' + a);
    block(b, a, z, -10.5, 2.4, -8, y+.36, C.hull);
    block(b, a, z, -10.5, 2.6, y+.09, y+.68, C.oak);
    block(b, a, z, -10.5, 3.1, y+.63, y+.92, wall);
    block(b, a, z, -10.5, 2.4, y+7.81, y+12.23, C.hull);
    block(b, a, z, -10.5, 2.9, y+7.35, y+8.3, C.oak);
    block(b, a, z, -10.5, 3.3, y+11.4, y+11.91, C.brass);
    for (let k = 0; k <= n; k++) {
      const x = lerp(a+.55,z-.55,k/n);
      block(b, x-2.6, x+2.6, -10.51, 2.53, y+.82, y+7.36, '#855c54');
      block(b, x-1, x+1, -8.37, 1.7, -8, y+13.16, C.hull);
      block(b, x-1.21, x+1.21, -8.34, 1.92, y+7.26, y+8.16, C.oak);
      block(b, x-.71, x+.71, -7.58, .31, -6, y+9.85, C.oak);
      for (const v of [y-4.8, y+1.46, y+7.38]) block(b,x-1.13,x+1.13,-8.37,2.17,v,v+.39,C.brass);
      beam(b,point(x,-8.4,y-8),point(x,-1.15,y-1.7),1.29,C.oak);
      for (const e of pair) beam(b,point(x,-8.75,y+4),point(x+3.82*e,-8.75,y+8.31),.92,C.oak);
    }
    body(b);
  };
  // Leave a single torn port behind the tackles. With regular ribs, a
  // swinging rope passes over a dark upright just as the rider lets go.
  bays(8,55,9,4);
  const window = new Body('Sail loft · view through the missing ribs');
  block(window,55,85,-10.5,2.4,-8,3.95,C.hull);
  block(window,55,85,-10.5,2.8,3.9,4.49,C.oak);
  block(window,55,85,-10.5,2.4,19.73,21.23,C.hull);
  block(window,55,85,-10.5,3.3,20.4,20.91,C.brass);
  body(window);
  bays(85,94,9,1);
  bays(94,154,10.4,5);
  // A missing section of the far skin puts the full air against the lagoon.
  // Keep the crosspiece above the head of a rider on the highest backstay.
  bays(154,165.6,7.5,1);
  const breach = new Body('Bilge · torn away above the water');
  block(breach,165,212,-10.4,2.4,-8,-1.35,C.hull);
  block(breach,165,212,-10.4,2.68,-1.38,-.74,C.oak);
  block(breach,165,212,-10.4,2.47,18.65,21.22,C.hull);
  block(breach,165,212,-10.4,2.7,18.22,18.86,C.oak);
  for (const x of [166,174.5,187.4,200.3,211.5]) {
    block(breach,x-.77,x+.77,-9.15,1.4,17.13,21.9,C.oak);
    block(breach,x-.9,x+.9,-9.15,1.6,17.35,17.75,C.brass);
  }
  for (const x of [166,211.5]) {
    const towards = x === 166 ? 1 : -1;
    block(breach,x-.92,x+.92,-9.52,2,-8,19.2,C.hull);
    beam(breach,point(x,-9.38,13.65),point(x+5.4*towards,-9.38,18.91),1.24,C.oak);
  }
  body(breach);
  bays(276,280,6.45,1);
  bays(330,356,18.4,2);
  // The player can turn back toward port from the chart room. Stop the last
  // rib before it can get between that crossing and the chase camera.
  bays(389,430,18.4,3);
  // Chain guides between the weights. The square slot is dark against bright open water.
  const winch = new Body('Cable bed · overhead guides');
  for (const x of weights) {
    block(winch,x-3.5,x+3.5,-4.14,2.42,18.6,21.55,C.iron);
    block(winch,x-2.06,x+2.06,-3.6,3.6,19.5,20.7,C.brass);
    for(const e of pair) block(winch,x+e*2.35-.41,x+e*2.35+.41,-4.54,.7,8,22.48,C.hull);
    const gear = new Body('Wind the cable');
    const pivot = point(x,-4.4,21.65);
    for(let j=0;j<5;j++) gear.box(pivot,[.49,5.65,.59],0,C.oak,{roll:j*36});
    gear.box(pivot,[1.8,1.8,.8],0,C.brass,{roll:45});
    body(gear,{origin:pivot,turning:{speed:x===134.5?-63:63,axis:[0,0,1]}});
  }
  body(winch);
  const keel = new Body('Keel · edge on');
  for (const [a,z,y] of [[8,31,9],[43,62,9],[80,105,10.4],[105,154,10.4],[154,165.6,7.5],
    [214,237,5.3],[267,281,6.45],[294,311,6.45],[326,358,18.4],[384,406,18.4],[424,430.5,19.35]]) {
    for (const x of range(a+1.23,z-1.23,10)) {
      block(keel,x-.95,x+.95,0,5.1,y-1.84,y-1,C.oak);
      block(keel,x-.62,x+.62,0,5.28,y-1.73,y-1.41,C.brass);
      block(keel,x-.66,x+.66,-.67,2.16,-7,y-1.8,C.hull);
    }
  }
  body(keel);

  // Frame the full climb against a clear opening, down to the waterline.
  const high = new Body('High stays · open sky');
  for (const s of [282,329]) {
    const u=-10;
    beam(high,point(s,u,4),point(s,u,36),1.38,C.hull);
    beam(high,point(s,u,31),point(s+(s<300?9:-9),-6,36.5),1.15,C.oak);
    block(high,s-.8,s+.8,u,1.6,22,22.6,C.brass);
  }
  block(high,280,330,-10.5,2, -8,3.55,C.hull);
  block(high,280,330,-10.5,2.7,3.5,4.3,C.oak);
  body(high);
  const roof = new Body('Stern · far rail');
  // The far gunwale used to look like a continuous step under the break
  // in the fallen mast. Carry each end separately with open water between.
  for (const [a, b, s, end] of [[354, 364, 358, 358], [388, 396, 391, 384]]) {
    block(roof,a,b,-14,3,-8,10,C.hull);
    block(roof,a,b,-14,3.2,10,10.72,C.brass);
    block(roof,s-1.7,s+1.7,-14,3.5,8,17.3,C.oak);
    block(roof,s-1.9,s+1.9,-14,3.8,15,15.72,C.brass);
    beam(roof,point(s,-14,13),point(end,0,17.4),1.74,C.hull);
  }
  body(roof);
}

function quarterdeck(d) {
  const {point, block, body} = d;
  d.scene(28, 'The stern');
  // Little survives of the stern above the chain plates. The rock
  // presses through the lower planks. Leave the centre open to the sky.
  const gallery = new Body('Quarter galleries · empty ribs');
  for(const e of pair) {
    for(let j=0;j<9;j++){
      const s=8.5+6.2*j;
      const h=[28,31,25,20,17,8,11,6,8][j]+hash(j,e)*5;
      const foot=point(s,27*e,-8),knee=point(s,23.4*e,h*.54);
      const head=point(s+hash(j,e)*4, (21+hash(e,j)*5.4)*e,h+3.04);
      beam(gallery,foot,knee,2,C.hull);
      beam(gallery,knee,head,1.63,C.oak);
      if(j<4 || j===6) {
        const a=point(s+2.51,25.31*e,h-3.94);
        const piece=new Body('Stern · broken wale');
        for(let i=0;i<5;i++) {
          piece.box([a[0],a[1]-2.1*i,a[2]], [.9,2.06,8.25+hash(i,j)*4],0,i===1?C.brass:C.hull);
        }
        piece.turn(28*hash(e,j)-14,[1,0,0],a);
        body(piece);
      }
    }
    // The near point stays behind the dangling yard on the way out.
    for(const [t,u,w,h] of [[16,38,11,32],[40,42,15,18],[58,33,12,13],[84,35,13,15]]){
      gallery.drum(point(t,e*u,-9),w,w*.67,h+9,7,wet,{dx:4*e});
      gallery.drum(point(t,e*(u+4),h-.41),w*.69,w*.56,.93,7,'#739355');
      // Carry the windward shore around the ribs. These grow from the
      // caps outside the two gunwales, clear of the jump from either.
      if (t > 16) {
        for (const i of [-1,1]) {
          d.put('decor','Palms above the stern',point(t+i*3.2,e*(u+1.85),h+.44),
            {dkind:'palm',rise:10+hash(t,i,e)*6,amp:.32*i,yaw:hash(i,t,e)*320});
        }
        d.put('decor','Fern ledge',point(t,e*u,h+.42),{dkind:'fanpalm',w:2.63,yaw:hash(t,e)*300});
      }
    }
    for(const t of [68,97,132,170,189]) {
      const x = (t===68 ? 15.3 : 12.7)*e, top = t<130 ? 18.6 : 24;
      block(gallery,t-.9,t+.9,x,1.8,-7,top,C.oak);
      block(gallery,t-1,t+1,x,2,top-1.72,top-1.07,C.brass);
      beam(gallery,point(t,x,top-12),point(t,4.75*e,top-(t===170 ? 6 : 4)),.74,C.hull);
    }
  }
  body(gallery);
  // The base of each cut stay remains in place when it goes.
  const stakes = new Body('Last pair of chain plates');
  for(const e of pair) {
    block(stakes,246.4,254,e*20,6,-8,17.35,C.hull);
    block(stakes,245.5,255,e*20,7,16.6,18,C.oak);
    block(stakes,247.1,253.6,e*20,2.2,18,18.7,C.brass);
  }
  body(stakes);
}

// The high road is the yard's old launch ramp. All of its fittings sit below
// the bank or off the track. Even the paint follows the curve of the decking.
export function slipway(c, bank, reverse, cable) {
  c.group = group(29, '29 · Slipway trestles');
  const height = (s,u) => s>=324 && s<=397 ? bank(s,u) : s>=443 && s<=523 ? reverse(s,u) : c.y(s,u);
  for (const [a,z,step,u] of [[208,244,12,4.2],[300,312,12,4.2],[322,406,14,6.8],
    [408,419,11,6.8],[435,522,13,6.8]]) {
    const rack = new Body('Slip · cradle ' + a);
    for (const s of range(a,z,step)) {
      const y = height(s,0)-3.19;
      const at = (x,h) => c.p(s,x,0,height(s,x)-h);
      for (const e of pair) {
        const top = height(s,e*u)-2.14;
        c.block(rack, s, e*u, [1.47,top+8,1.47], { y:-8, color:C.hull });
        c.block(rack, s, e*u, [1.6,.56,1.6], { y:top-2.1, sink:0, color:C.brass });
        beam(rack,at(e*u,9),at(-e*u*.78,2.72),.84,C.oak);
      }
      beam(rack,at(-u-1.15,2.38),at(u+1.15,2.38),1.28,C.oak);
      if (y>8) c.block(rack,s,0,[2.22,y+6,2.22],{ y:-6,color:C.hull });
    }
    c.put(rack.emit());
  }
  for (const e of pair) for (const [a,z] of [[320,419.5],[433.6,521]]) {
    // A pale outside line, with a brass tally every three lengths. Never across a real cut.
    const ticks = [];
    for (const s of range(a+1,z-1,7.5)) {
      const u = e*8.19;
      ticks.push([[s-.82,u], [s-.82,u+e*.58], [s+.82,u+e*.58], [s+.82,u]]);
    }
    c.paint('Outer board',range(a,z,1.8).map(s => [s,e*8.08]),.24,C.light,{ y:height, lift:.065 });
    c.decal('Slip · brass ends',ticks,C.brass,{ y:height,lift:.07 });
  }
  for (const [s,side] of [[365,-1],[489,1]]) {
    const topple = new Body('Sheared capstan');
    const u = side*5.85, y = height(s, u) + 2.05;
    const pivot = c.p(s,side*8.82,0,y);
    c.block(topple,s,u,[6,3.4,4.49],{ y,sink:0,color:C.hull });
    c.block(topple,s,u,[6.1,.48,4.59],{ y:y+2.48,sink:0,color:C.brass });
    const zone = [...c.p(s-34),32,52,14,c.yaw(s-34)];
    c.put(topple.emit({ cue:{ by:'runner',zone,delay:.59,shake:.46,seconds:1.1,dust:2,gone:true,
      to:{turn:-side*112,axis:[0,0,1],pivot,move:[side*8,-20,3]} } }));
    const gantry = new Body('Headland · bend');
    for (const t of [s-8, s+3]) {
      const x = side*12.85, h=height(t,side*7);
      c.block(gantry,t,x,[2.5,h+11,2.5],{ y:-8, color:C.hull });
      c.block(gantry,t,x,[2.66,.49,2.66],{ y:h+1.96,sink:0,color:C.brass });
      // A pair of arrows facing the approach on the inside of each cut.
      c.block(gantry,t,x,[6.3,4.9,.58],{ y:h+2.92,sink:0,color:C.iron });
      for (const k of [-1,1]) for(const sign of pair) {
        const pos = c.p(t-.45,x+k*1.24,0,h+5.37+sign*.88);
        gantry.box(pos,[.72,2.84,.26],c.yaw(t),C.lift,{roll:-side*sign*43});
      }
    }
    c.put(gantry.emit());
  }
  const stay = new Body('High line · anchor plates');
  for (const [start,side] of [[372,1],[472,-1]]) {
    const [x,y,z] = cable(start);
    const u = side === 1 ? 5.15 : -4.3;
    const bands = [0,1,2].map(j => {
      const s = start - side*(2.3+j*2);
      return [[s-.17,u-1.36],[s-.17,u+1.36],[s+.17,u+1.36],[s+.17,u-1.36]];
    });
    c.decal('High line · brass bands',bands,C.brass,{ y:height,lift:.06 });
    stay.box([x,y-.45,z],[.62,1.04,.62],c.yaw(start),C.rail);
  }
  c.put(stay.emit({ castShadow:false }));
  const cleft = new Body('Break in the road');
  for (const e of pair) {
    const t = 426, u = e*22;
    const [x,,z] = c.p(t,u);
    cleft.drum([x,-9,z],9,3.8,22,7,C.slate,{dx:1.6});
    cleft.drum([x+e*6,-7,z-7],8,4.2,30,6,C.rock,{dx:e*3});
    const base=c.p(419,e*12,0,-6);
    cleft.drum(base,2.6,2.34,20,7,C.hull);
    cleft.drum(c.p(419,e*12,0,13),2.59,2.58,1.35,7,C.brass);
    cleft.drum(c.p(419,e*12,0,14.36),.38,.35,6,7,C.iron);
    pennant(cleft,base[0],20,base[2],3.25);
  }
  c.put(cleft.emit({doubleSided:true}));
}

// The same stolen crest that marked the gun port survives above the
// doors. Most of the shrine is under the rock. A gap in the island
// makes the gold visible between the last two jumps.
export function treasury(d) {
  const {point,block,body} = d;
  d.scene(30,'The Crown · lost treasury');
  for (const e of pair) {
    const b = new Body('The way into the cliff');
    for (const [i,[s,u,w,h]] of [[566,21,7,9],[582,18,7,6],[616,23,9,14],
        [642,26,12,24],[667,31,14,29],[686,28,17,38],[706,41,24,54]].entries()) {
      const rise=h*(.84+hash(e,i)*.53);
      const p=point(s,e*u,-8);
      b.drum(p,w,w*.9,rise+8,7,wet,{dx:e*3,turn:i*1.67});
      b.drum(point(s,e*(u+3),rise-.4),w*.92,w*.87,1.43,7,'#587e61',{turn:i*1.67});
      for(let j=0;j<4;j++) {
        const x=e*(u+1)+w*(hash(e,j,i)-.5),t=s+(hash(i,j,e)-.5)*w;
        b.blob(point(t,x,rise+1.21),[w*.49,2.56,w*.32],pick(['#5f9155','#397362','#81a55a'],i,j),t,.14);
      }
      if (s>607) d.put('decor','Trailing leaves',point(s-w*.84,e*(u+2),rise-.15),{dkind:'vines',rise:10.4,n:6});
    }
    // Chipped steps run down into the tide. Two remaining blocks of
    // the arch hold the key stone. The playable width is the door width.
    for (let i=0;i<4;i++) block(b,671.3+i*1.68,716,e*(22.4+.66*i),20.62,-8,1.4+i*1.26,stone);
    for (const [j,u] of [9.9,15,20].entries()) {
      const v=681+1.65*j+e*j,y=21.54+hash(e,j)*7;
      block(b,v,715,e*u,5.26,-8,y,wet);
      block(b,v-.6,v+2,e*u,4.05,4.8,8.33,stone);
      block(b,v-.4,v+2,e*u,3.7,8.33,y-1.26,j===0 ? chalk : stone,0,{taper:.8});
      for(const h of [8.03,15.48,y-2.68]) block(b,v-.84,v+2,e*u,4.27,h,h+.57,j ? wet : C.brass);
      block(b,v-1.1,v+3,e*u,4.35,y-1.88,y+1,stone,0,{roll:e*j*6});
      b.blob(point(v-1.27,e*(u+1.61),y),[3,2,3],'#527957',u+e,.17);
    }
    d.put('decor','Over the door',point(679.44,e*11.7,21.32),{dkind:'vines',rise:9,n:4});
    body(b);
  }
  const face=new Body('Buried vault · crest');
  block(face,682.1,715,0,29,19.9,23.6,wet);
  block(face,679.46,686.55,0,21.7,20.25,22.64,stone);
  block(face,679.17,686.47,0,22.18,20.59,21.13,C.brass);
  for(const [u,w,y,h] of [[0,25,23,8],[8,29,24,12],[-13,16,23,19],[-6,22,29,13],[3,26,37,6]]){
    block(face,684,716,u,w,y,y+h,wet,0,{roll:u*.8,taper:.77});
    block(face,683.63,716,u,w*.82,y+h-1.37,y+h+.22,'#578658',0,{roll:u*.8});
  }
  for(const [q,w,col] of [[0,9.9,C.tar],[1,8.32,C.brass],[2,5.42,C.flag],[3,2.18,salt]])
    block(face,678.72-.35*q,682,0,w,24.78-w/2,24.78+w/2,col,0,{roll:45});
  body(face);
  // The bright centre stripe runs under the opening doors. It stops short
  // of the live exit, leaving the green pad the only mark on its floor.
  const room = new Body('Buried vault · final aisle');
  for (const e of pair) {
    block(room,683,709,e*5.94,.48,5.2,5.98,C.brass);
    block(room,683,709,e*5.96,.32,9,9.46,C.brass);
    for (const s of [688,697,706]) {
      block(room,s-.7,s+.7,e*5.86,.46,5.2,19.4,C.hull);
      block(room,s-.85,s+.85,e*5.83,.63,8.81,9.61,C.brass);
    }
    block(room,683,694.15,e*1.46,.17,5.12,5.23,C.brass);
    block(room,709.21,710.4,e*3.85,2.09,4.85,19.4,C.oak);
    block(room,709.05,710.3,e*3.86,2.26,8.81,9.61,C.brass);
  }
  block(room,683,694.15,0,2.76,5.12,5.224,C.blue);
  block(room,709.21,710.28,0,3.6,5.2,19.4,C.flag);
  block(room,708.9,710.03,0,3.3,9.3,12.6,C.brass,0,{roll:45});
  block(room,708.74,710,0,1.9,10,11.9,salt,0,{roll:45});
  body(room);
}
