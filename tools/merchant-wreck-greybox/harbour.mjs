import { wreck } from './wreck.mjs';
// Sightlines off the road. Large planes, timber sections and silhouettes.
// Each is a drawing in the editor. None of these shapes can carry a rider.
import { caves } from './cavern.mjs';
import { stern, port, sweep, portPoint } from './chart.mjs';
import { Body, C, leg, range, group, weights, components } from './dockyard.mjs';
import { hash, pick, lerp } from '../ripcord-river-greybox/kit.mjs';

const salt = '#ecddbd', tile = '#ae5a49', wall = '#ca9b7c', sail = '#f7e5bd';
const tide = -4.32;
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
  d.put('pit', 'Harbour water', [215, -4.7, -510], { s: [1100, 1, 1580], invisible: true });
  const sheet = new Body('Tide table');
  sheet.quad([-790,tide,570], [1210,tide,570], [1210,tide,-1950], [-790,tide,-1950], '#1b809d');
  d.body(sheet, { castShadow: false });
  function ripple(b, x, z, w, depth, y, color, slant = 0) {
    b.quad([x-w,y,z+depth], [x+w,y,z+depth], [x+w+slant,y,z-depth], [x-w+slant,y,z-depth], color);
  }
  for (const [x, z, w, depth] of [[-154,-149,112,108],[-72,-338,168,125],[192,-553,323,116],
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
        k ? '#248fa7' : '#2089a2');
      for (const e of pair) {
        if (hash(z,i,e)<.37) continue;
        const u = r(e,2)*.69, long = 1.5+hash(z,i)*4.8;
        b.quad(at(s,u-.12,.16), at(s,u+.02,.16), at(s+long,u+.87,.16), at(s+long,u+.8,.16), '#72c6ce');
        b.quad(at(s+long,u+.8,.16),at(s+long,u+.87,.16),at(s+long+.89,u+.49,.16),at(s+long+.44,u+.52,.16),'#72c6ce');
      }
      last = row;
    }
    d.body(b, { castShadow: false });
  }
}

// A headland reads as three overlapping planes at skating speed. Leave the
// approaches to both big gates clear right up to the horizon.
function coast(d) {
  d.scene(22, 'Breakwaters');
  for (const [x, z, w, h] of [
    [-192,42,116,47],[129,-35,151,81],[-260,-203,82,56],[119,-241,92,63],
    [138,-374,67,31],[-214,-445,114,67],[-111,-641,133,62],[49,-671,125,44],
    [183,-735,138,63],[307,-726,102,41],[590,-673,122,71],[540,-808,90,39],
    [339,-866,111,55],[284,-974,96,65],[498,-1052,100,70],[525,-1193,96,58],
    [291,-1211,84,55],[396,-1362,176,72],
  ]) {
    const b = new Body('Headland');
    for (const e of pair) {
      const phi = hash(x,z,e);
      b.drum([x+e*w*.19, -12, z+e*14], w*.39, w*(.07+phi*.14),
        12+h*(.66+phi*.47), 7, e<0 ? C.rock : '#738797', { turn: phi*6, dx: -e*4 });
    }
    for (let j = 0; j < 7; j++) {
      const phi = hash(x,z,j+21), r = w*(.07 + phi*.14);
      const u = x + w*.4*Math.cos(j*2.5), v = z + w*.45*Math.sin(j*2.5);
      b.drum([u,-9,v], r, r*.52, 10+h*(.12+phi*.23), 6, pick([C.slate,C.rock,'#506779'],z,j), { turn: phi*5 });
    }
    d.body(b, { castShadow: false });
  }
  // The stripe and the little pitched roof are recognisable from the other side of the ship.
  for (const [x,z,y] of [[186,-714,66],[493,-1050,66],[308,-1225,50]]) {
    const b = new Body('Harbour light');
    for (const i of [0,1,2,3]) b.drum([x,y-22+i*11,z], 8-i, 7-i, 11, 9, i%2 ? tile : salt);
    b.drum([x,y+22,z], 6.6, 6.6, 1.6, 9, C.hull);
    b.drum([x,y+23.6,z], 3.6, 3.6, 6.6, 9, C.light);
    b.drum([x,y+30,z], 6.7, .3, 5.8, 9, C.hull);
    b.box([x,y+36,z],[.5,7,.5],0,C.iron);
    d.body(b, { castShadow: false });
  }
}

function pennant(b, x, y, z, size, color = C.flag) {
  b.add([[x,y,z],[x+size*.5,y+size*.03,z-.55],[x+size,y-size*.06,z],
    [x+size*.5,y-size*.24,z-.55],[x,y-size*.25,z]], [0,4,3,0,3,1,1,3,2],color);
}

// Rectangular yards and panels. The red seam distinguishes the Crown
// from the two pale little sails that will fire on the causeway.
function rig(b, x, z, base, h, w, stripe) {
  const y = base+h, r = h*.016;
  b.drum([x,base,z], r, .51*r, h+1, 7, C.oak);
  for (const [k, a, scale] of [[.16,.53,1],[.56,.85,.68]]) {
    const span = w*scale, low = base+h*k, high = base+h*a;
    b.box([x,high,z],[span*1.15,r*.68,r*.9],0,C.hull);
    // Three broad folds are enough to read a sail in profile.
    for (const [u,v,col] of [[-1,-.76,salt],[-.76,-.67,stripe],[-.67,.67,sail],[.67,.76,stripe],[.76,1,salt]]) {
      const P = (u,k) => [x+u*span*(.5-.04*k), lerp(low,high,k), z+1+span*.08*(1-Math.abs(u))*(1-k)];
      b.quad(P(u,0),P(v,0),P(v,1),P(u,1),col);
    }
  }
  for (const e of pair) beam(b, [x,y-r,z],[x+w*e*.67,base,z-1.2], r*.24,C.tar);
  pennant(b,x,y,z,w*.54,stripe);
}

function fleet(d) {
  d.scene(23, 'The roadstead');
  for (const [x,z,h,a] of [[-64,-131,34,46],[-221,-155,56,-29],[-212,-291,40,23],
    [214,-640,55,-10],[251,-676,48,46],
    [531,-730,62,15],[510,-931,53,-14],[307,-1077,55,23],[329,-1196,36,45]]) {
    const b = new Body('Fleet · profile');
    b.box([x,-2,z], [h*.93,h*.22,h*.27], 0, C.hull, { taper: 1.28 });
    b.box([x,h*.11-1.4,z], [h*1.21,1.4,h*.35], 0, wall);
    b.box([x-h*.43,h*.11+1,z],[h*.29,4.3,h*.31],0,C.oak);
    rig(b,x,z,h*.11-1,h,h*.72,C.blue);
    b.turn(a,[0,1,0],[x,0,z]);
    d.body(b, { doubleSided: true });
  }
}

export function harbour() {
  const d = leg('quay');
  water(d);
  coast(d);
  fleet(d);
  // The three parts of the harbour are separate from the playable editor groups.
  const market = components.length;
  customs(d);
  sweep(port, components.slice(market));
  caves(d);
  broadside(d);
  interior(leg('hold'));
  const transom = components.length;
  shipyard(leg('quay'));
  sweep(stern, components.slice(transom));
}

function customs(d) {
  d.scene(24, 'The fish market');
  const { block, body, point } = d;
  // Open the view through the first pair of dark uprights. The broad plinths
  // stop under the road. The dry inner edge of each quay catches the light.
  const bay = new Body('Weigh house · windows');
  for (const e of pair) {
    for (const s of [-10, -4, 2, 8.4]) {
      block(bay, s-.42, s+.42, e*5.48, .45, 0, 10.5, C.oak);
      for (const y of [.35,1.48,7.45]) block(bay, s-.5, s+.5, e*5.47, .64, y, y+.3, C.brass);
    }
    for (const s of [-1,5.2]) {
      block(bay, s-2.42, s+2.42, e*5.5, .1, 2, 6.7, C.blue);
      for (const k of [-1.15,0,1.15]) block(bay, s+k-.084, s+k+.084, e*5.34, .23, 2, 6.7, C.iron);
      for (const y of [2,4.43,6.6]) block(bay, s-2.58, s+2.58, e*5.34, .27, y, y+.18, C.oak);
    }
    for (const y of [1.65,7]) block(bay,-12,9,e*5.33,.38,y,y+.28,wall);
    block(bay,-10,10,e*4.23,.42,-.16,.014,C.plank);
  }
  body(bay);

  // Two staggered rows. Keep white or brighter surfaces off the water
  // beside a landing. Gaps between sheds give glimpses of the next sail.
  const sheds = [
    [17, -19, 19, 17],[30, 22, 19, 12],[51, -23, 24, 11],[56, 22, 23, 18],
    [79, -25, 24, 20],[108, 28, 36, 13],[142, -24, 36, 16],[166, 30, 21, 13],
    [190, -26, 37, 17],[204, 30, 28, 22],
  ];
  for (const [i,[s,u,length,height]] of sheds.entries()) {
    const e = Math.sign(u), edge = u - e*6;
    const a = s - length/2, z = s + length/2, y = s > 160 ? 5.1 : .25;
    const b = new Body('Stall ' + (i+1));
    const accent = pick([tile,C.blue,'#466a76','#bf8757'],s+1);
    block(b,a-.6,z+.6,u,13.9,-7,y-.6,C.slate);
    block(b,a-1,z+1,u,14.2,y-.6,y,C.oak);
    block(b,a,z,u,12,y,y+height,i%2 ? wall : '#ac7767');
    block(b,a-.45,z+.45,u,13.5,y+height,y+height+3.5,accent,0,{taper:.66});
    block(b,a-.5,z+.5,u,13.6,y+height-.48,y+height+.02,C.iron);
    block(b,a+.2,a+.65,u,12.12,y,y+height,C.oak);
    for (const t of range(a+2.4,z-2.4,5)) {
      block(b,t-1.37,t+1.37,edge,.21,y,y+4.9,C.hull);
      block(b,t-1.3,t+1.3,edge,.23,y+7,y+9,C.slate);
      block(b,t-1.54,t+1.54,edge,.38,y+6.85,y+7.25,C.plank);
      if (height>14) block(b,t-1.3,t+1.3,edge,.24,y+11,y+13,C.slate);
    }
    for (const v of [-3,0,3]) {
      block(b,a-.1,a+.28,u+v,1.62,y+7,y+10.3,C.hull);
      block(b,a-.24,a,u+v,2.13,y+6.8,y+7.28,C.sole);
    }
    // Sloped cloth over the auction stalls.
    const count = Math.round(length/2.6);
    for (let j=0;j<count;j++) {
      const s0 = lerp(a,z,j/count), s1 = lerp(a,z,(j+1)/count);
      const c = j%2 ? salt : accent;
      block(b,s0,s1,edge-e*2.68,5.7,y+5.25,y+5.43,c,0,{roll: e*16});
      block(b,s0,s1,edge-e*5.4,.17,y+3.85,y+4.6,c);
    }
    for (const t of [a+.6,z-.6]) {
      block(b,t-.24,t+.24,edge-e*5,.49,-7,y+4.52,C.oak);
      block(b,t-.4,t+.4,edge-e*4.99,.7,y+2.89,y+3.43,C.brass);
    }
    body(b);
  }
  // The breakwater becomes a bonded warehouse. First red pair between
  // the bays, brief daylight, then the zigzag through its missing floor.
  d.scene(25, 'The bonded stores');
  for (const [a,z] of [[208,250],[266,317]]) {
    const b = new Body('Salt shed · ribs');
    for (const e of pair) {
      const u = e*14;
      block(b,a,z,u,3,-9,4.34,C.slate);
      block(b,a,z,u,3.26,4.32,5,C.oak);
      block(b,a,z,u,.97,13.9,22,C.oak);
      block(b,a,z,u,1.96,14,14.75,C.plank);
      for (const s of range(a,z,10)) {
        block(b,s-.73,s+.73,u,1.63,-8,23.2,C.hull);
        block(b,s-.28,s+.28,u,1.99,4.9,5.67,C.brass);
        block(b,s-.55,s+.55,u,1.91,12.2,12.7,C.brass);
        beam(b,point(s,u,14),point(s,u*.51,21.2),.93,C.hull);
      }
      for (const s of range(a+3,z-3,8)) {
        const h = 2 + Math.floor(4*hash(a,s,e));
        block(b,s-2.7,s+2.7,u+e*1.2,5.6,5,5+h,C.oak);
        block(b,s-2.78,s+2.78,u+e*1.2,5.75,5+h-.65,5+h-.23,C.plank);
      }
    }
    for (const s of range(a,z,10)) block(b,s-.51,s+.51,0,31,20.3,21.5,C.oak);
    body(b);
  }
  // The bell tears loose and drops away on both sides of the ravine.
  for (const e of pair) {
    const wing = new Body('Pilot house · tear the awning');
    const u = e*9.6;
    block(wing,318.1,319,u,7.6,8,21,wall);
    block(wing,318.15,319,u,7.67,13,13.72,C.hull);
    block(wing,317.98,319.23,u,7.8,20,21.21,C.hull);
    block(wing,317.88,318,u,3.46,15,18.45,salt,0,{roll:45});
    block(wing,317.7,318,u,1.9,15.8,17.68,C.flag,0,{roll:45});
    body(wing,{cue:d.cue(297,{ delay:.33,shake:.3,seconds:1.56,gone:true,dust:1,
      to:{turn:-87*e,pivot:point(318,e*13.6,7),axis:[0,0,1],move:[e*9,-18,1]} })});
  }
}

function broadside(d) {
  d.scene(26, 'The Crown · port battery');
  const { block, body, point } = d;
  // The ship reads as a single broadside from the mole. Its cutaway is
  // 46 m beyond the near skin, enough room for the widest side camera.
  for (const [a,z,top] of [[-62,-38,18],[-38,-12,25],[12,53,25],[53,108,19.5],
    [108,183,18],[183,277,12],[277,368,21],[368,429,25.5],[429,475,32]]) {
    const w = z-a, u = (z+a)/2;
    const b = new Body('Broadside · ' + a);
    const row = (y,h,color,depth=6,s=512) => block(b,s,s+depth,u,w,y,y+h,color);
    row(-8,top+8,C.hull);
    row(-2.1,5.5,tile,7,511.73);
    row(3.55,top-4.3,C.oak,7,511.7);
    row(3.4,.74,C.brass,7,511.47);
    row(top-2.5,.96,C.brass,7,511.43);
    row(top-.62,1.41,C.hull,8,511);
    for (const x of range(a+3.9,z-3.9,10)) {
      block(b,511.21,514,x,4.55,top-7.45,top-3.46,C.hull);
      block(b,510.9,511.29,x,3.82,top-6.97,top-3.88,C.tar);
      block(b,510.75,511.94,x,4.42,top-3.82,top-3.53,wall);
      block(b,511.1,518,x,4.6,top+.2,top+2.1,C.hull);
    }
    for (const x of [a+1,z-1]) block(b,510.75,518,x,1.82,-6,top+1.78,C.hull);
    body(b);
  }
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

function shipyard(d) {
  const {point, block, body} = d;
  d.scene(28, 'The stern');
  // A recess behind the two dead ends. The centre axis and both skiffs
  // must fit between the galleries at the reveal.
  const gallery = new Body('Quarter galleries');
  for(const e of pair) {
    const u = 27*e;
    block(gallery,9,61,u,10,-7,19,C.hull);
    block(gallery,9,61,u,10.41,14,15.16,C.brass);
    block(gallery,9,61,u,10.1,20.8,33,C.oak);
    block(gallery,9,61,u,10.41,29,30,C.brass);
    block(gallery,9,61,u,11,32,36,C.hull,0,{taper:.78});
    for(const t of range(11,59,7)) {
      block(gallery,t-.8,t+.8,u-e*4.98,1.2,17,33.6,C.hull);
      block(gallery,t+.85,t+5.13,u-e*4.96,.53,22.72,27.88,C.slate);
      block(gallery,t+2.76,t+3.21,u-e*5.36,.25,22.72,27.88,C.hull);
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

export function countingHouse(d) {
  const {point,block,body} = d;
  d.scene(30, 'The Crown · customs seal');
  // Long before the gate, the roof and the paired flags show where the last bank leads.
  for (const e of pair) {
    const port = new Body('End of the harbour');
    for (const [s, u, w, h] of [[563,38,24,15],[591,47,29,21],[640,35,19,12],[663,41,28,22],[684,56,25,29]]) {
      block(port,s-13,s+13,u*e,w+5,-8,1,C.hull);
      block(port,s-13,s+13,u*e,w+6,.51,1.61,C.plank);
      block(port,s-11,s+11,u*e,w,1.61,h,wall);
      block(port,s-12,s+12,u*e,w+2,h,h+4,tile,0,{taper:.73});
      for (const k of [-1,0,1]) {
        block(port,s-11.22,s,(u+w*k*.3)*e,3.1,h-8,h-3,C.hull);
        block(port,s+7*k-1.51,s+7*k+1.51,(u-w*.5)*e,.41,h-8,h-3,C.hull);
      }
      block(port,s-11.41,s+11.41,u*e,w+.84,h-9,h-8.36,C.oak);
    }
    for (const s of [533,559,578,613,624,648,665]) {
      const u = e*(s<580?13.6:11.4), y=s<590?6.1:7.8;
      block(port,s-1.15,s+1.15,u,2.3,-8,y,C.hull);
      block(port,s-1.29,s+1.29,u,2.58,y-.9,y-.34,C.brass);
      if ([559,624,665].includes(s)) {
        block(port,s-.19,s+.19,u,.38,y,y+7,C.oak);
        const [x,h,z] = point(s,u,y+7);
        pennant(port,x,h,z,4.8);
      }
    }
    body(port,{doubleSided:true});

    const side = new Body('Vault · steps and columns');
    for (let i=0; i<4; i++) block(side,672.3+i*1.53,716,19.1*e,20.5,-8,1.46+i*1.46,C.oak);
    block(side,681.32,714,19.1*e,20.5,-8,25.4,wall);
    for (const u of [9.36,17.78,26.2]) {
      block(side,679,683,u*e,4.3,5.1,8.11,C.hull);
      block(side,679.28,683,u*e,3.66,8.11,21.3,salt);
      for (const v of [8,18.5,20.75]) block(side,678.96,683,u*e,4.34,v,v+.75,C.brass);
    }
    for (const u of [13.57,21.99]) {
      block(side,680.32,682,u*e,5.23,7.24,21.2,C.hull);
      block(side,680,681,u*e,3.36,10.1,21.3,C.flag);
      block(side,679.82,680.3,u*e,2.1,13.7,15.8,C.brass,0,{roll:45});
    }
    block(side,681.32,704,26.2*e,11,21,36,C.hull);
    block(side,680.93,705,26.2*e,12.3,33,34,C.brass);
    block(side,680.32,706,26.2*e,13.16,35,43,tile,0,{taper:.38});
    block(side,691.5,692.4,26.2*e,.95,41.5,54,C.iron);
    pennant(side,...point(692,26.2*e,54),12.2);
    body(side,{doubleSided:true});
  }
  const face = new Body('Vault · crest');
  block(face,681,715,0,58,20,26.5,wall);
  block(face,678.62,687,0,61,21,23,C.hull);
  block(face,678.4,687,0,61.5,21.36,22.13,C.brass);
  block(face,678.44,714,0,47,25,34,tile,0,{taper:.48});
  block(face,677.95,681,0,10.2,21,31,C.hull,0,{roll:45});
  block(face,677.55,681,0,8.3,21.88,30.18,C.brass,0,{roll:45});
  block(face,677.24,681,0,5.5,23.25,28.75,C.flag,0,{roll:45});
  block(face,676.91,681,0,2.22,24.89,27.11,salt,0,{roll:45});
  body(face);
  // The bright centre stripe runs under the opening doors. It stops short
  // of the live exit, leaving the green pad the only mark on its floor.
  const room = new Body('Counting house · final aisle');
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
