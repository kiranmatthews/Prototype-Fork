import { Body, C, beam, shade } from './dockyard.mjs';

// Simple timber sections. None of the binding, ironwork or paint adds another contact.
export function stack(d, name, a, b, u, w, y, h) {
  d.wall(name, a, b, y - .06, h + .06, w, u, C.hull);
  const ties = new Body(name + ' · strapping');
  for (const e of [-1, 1]) d.block(ties, a - .04, b + .04, u + e * w * .32, .26, y, y + h + .04, C.brass);
  for (const t of [.16, .78]) d.block(ties, a - .025, b + .025, u, w + .05, y + t * h, y + t * h + .18, C.oak);
  d.body(ties);
}

export function lintel(d, s, y, w, h, name) {
  const frame = new Body(name + ' · tide mark');
  for (const e of [-1, 1]) {
    const u = e * (w / 2 + .75);
    d.block(frame, s - 1, s + 1, u, 1.5, -9, y + h + 2.8, C.hull);
    for (const k of [0, 1, h - .5, h + 1.4])
      d.block(frame, s - 1.12, s + 1.12, u, 1.66, y + k, y + k + .34, C.brass);
  }
  d.block(frame, s - .9, s + .9, 0, w + 5.8, y + h, y + h + 1.2, C.oak);
  d.block(frame, s - .98, s + .98, 0, w + 6, y + h + 1, y + h + 1.3, C.sole);
  d.block(frame, s - 1.2, s + 1.2, 0, 2, y + h - .3, y + h + 1.7, C.brass, 0, { roll: 45 });
  d.body(frame);
}

// The gust that squares the mainyard reaches a pair of torn headsails.
// They pivot into the wind on the surviving stumps, exposing open water
// and the two fruit arcs. Both stay out in the lagoon after the passage.
export function makeWay(d) {
  for(const e of [-1,1]) {
    const left=e<0, x=e*(left?15:13), z=left?-405:-410;
    const h=left?20.6:16.7, w=left?15.8:11.6;
    const pivot=[x,h,z], top=[x,h+9,z];
    const root=new Body('Headsail · foot of the mast');
    root.drum([x,-9,z],1.72,.64,h+20,8,C.oak);
    for(const y of [1,2.5,h-1,h+1,h+8]) root.drum([x,y,z],1.24,1.23,.56,7,C.brass);
    root.drum([x,-4.12,z],4.6,4.3,.13,8,'#48b8b8');
    for(const j of [0,1,2])beam(root,top,[x+e*(10+j*2),-6,z+7-j*9],.21,C.tar);
    d.body(root);

    const cloth=new Body('Headsail · '+(left?'port':'starboard'));
    const point=(f,q=0)=>[x-e*w*f, h-f*(left?7:3.6)-q, z+q*.14];
    beam(cloth,pivot,point(1),.62,C.hull);
    beam(cloth,top,point(.95),.22,C.tar);
    beam(cloth,top,point(.52),.16,C.tar);
    for (const t of [.18,.75,.86])beam(cloth,point(t),point(t+.04),.76,C.brass);
    // Leave an irregular V of open air between the remnants. Small
    // gaps in the hem let the rider read the empty channel from afar.
    const lengths=left?[13,14,11,13,9,4,7,5,2,3]:[12,10,8,4,7,3,5,2,3,1];
    for(const [i,len] of lengths.entries()){
      const f=i/10, g=f+.098;
      cloth.quad(point(f),point(g),point(g,len*.69),point(f,len),
        i===1||i===6?'#b73338':i%2?C.pier:C.light);
    }
    for(const i of [3,5,8])beam(cloth,point((i+1)/10),point((i+1)/10,lengths[i]+1.6),.16,C.tar);
    d.body(cloth,{doubleSided:true,cue:d.cue(left?342:349,{
      seconds:left?1.84:1.51,ease:'slide',to:{turn:-e*86,pivot,axis:[0,1,0]},
    })});
  }
}

// One broken section of deck is still carried by its yard and four
// slings. The last sweep is a landing, not another obstruction. A player
// can watch the deck swing into the bite in the reef during the first air.
export function flyingDeck(d) {
  const pivot=[12.2,23,-487.4];
  const motion=d.cue(399,{seconds:1.91,ease:'slide',
    from:{turn:88,pivot,axis:[0,1,0]}});
  const mast=new Body('Flying deck · heel');
  mast.drum([12.2,-9,-487.4],2.45,.82,46.6,9,C.oak);
  mast.drum([12.2,-4.07,-487.4],5.8,5.55,.1,9,'#48b8b8');
  for(const y of [1.1,4,5.2,19.5,21,24,32,34])
    mast.drum([12.2,y,-487.4],1.8-y*.013,1.8-y*.013,.68,9,C.brass);
  for (const s of [469,475,501,512])beam(mast,[12.2,34,-487.4],[30,-5,-s],.28,C.tar);
  d.body(mast);

  // Keep the tongue on the port-to-starboard diagonal. A single plank
  // collider carries both routes, with no catches between the painted boards.
  const floor=new Body('Flying deck · landing');
  floor.prism([[-8.16,-487.42],[-8.16,-473.9],[-4.9,-473.9],[-.74,-472.69],
    [3.12,-472.56],[4.47,-473.9],[8.16,-473.9],[8.16,-487.42]],
    2.8,3.9,C.plank,{capBottom:true});
  d.body(floor,{solid:true,edges:true,cue:{...motion,dust:.22}});

  const girder=new Body('Flying deck · four slings');
  const peak=[12.2,35,-487.4], head=[-10.02,22,-480.3];
  beam(girder,pivot,head,1.42,C.hull);
  for(const s of [475,486]) {
    const cap=[-9.1,22,-s];
    beam(girder,cap,[9.1,22,-s],.72,C.oak);
    beam(girder,cap,peak,.27,C.tar);
    d.block(girder,s-.61,s+.6,0,18.4,2.04,2.8,C.hull);
    for(const e of [-1,1]){
      const up=[e*8.86,22,-s], foot=[e*8.58,2.5,-s];
      beam(girder,up,foot,.28,C.hull);
      for(const y of [2.25,3.2,19.84,21.45])girder.drum([e*8.7,y,-s],.54,.54,.75,7,C.brass);
    }
  }
  for(const e of [-1,1]){
    const u=e*8.86;
    beam(girder,[u,22,-474],[u,22,-487],.82,C.hull);
    d.block(girder,473.9,487.42,7.72*e,.86,3.81,3.925,C.brass);
  }
  for(let j=0;j<8;j++)d.block(girder,474.16+j*1.68,475.66+j*1.68,0,14.64,3.8,3.922,j%2?C.pier:'#dbab7a');
  d.block(girder,473.87,474.42,0,16.31,2.83,3.93,C.light);
  // The high red stripe travels with the empty landing. Keep the centre
  // of the hem well above the player's view through to the broken bow.
  const hem=[8.4,6.7,7.1,5.2,4.2,3.3,5.4,4,5.6,3.6,6.7,7.7,6.5];
  const corner=(k,f)=>[-8.46+k*1.41,21.94-hem[k]*f,-475+1.8*f*(2-f)];
  for(let k=0;k<hem.length-1;k++){
    const q=(f,g,col)=>girder.quad(corner(k,f),corner(k+1,f),corner(k+1,g),corner(k,g),col);
    q(0,.15,C.pier);
    q(.15,.69,C.flag);
    q(.69,1,k%2 ? C.sole:C.light);
  }
  d.body(girder,{doubleSided:true,cue:motion});
}

export function wayRail(d, name, path, trail = path) {
  const [o, ...rest] = path.map(k => d.point(...k));
  d.put('rail', name, o, { pts: [[0, 0], ...rest.map(p => [p[0] - o[0], p[2] - o[2], 0, p[1] - o[1]])],
    wobble: .38, tex: 'solid', color: C.rail });
  const pins = new Body(name + ' · anchor plates');
  for (const [s, u, y] of [path[0], path.at(-1)]) {
    d.block(pins, s - .28, s + .28, u, .56, y - .68, y + .04, C.rail);
    d.block(pins, s - .53, s + .53, u, 1.06, y - .68, y - .27, C.brass);
  }
  d.body(pins, { castShadow: false });
  for (const [s, u, y] of trail) d.fruit(s, u, y + 1);
}

export function holdFracture(d) {
  // One hit on the outside, then a tear travelling along the inner skin.
  for (let i = 0; i < 9; i++) {
    const a = 212 + i * 7;
    const bay = new Body('Gun deck · tear ' + (i + 1));
    for (let j = 0; j < 5; j++) d.block(bay, a, a + 6.94, -6.6, 1.22, -5 + 3.85*j, -1.23 + 3.85*j, shade(C.oak, j % 2 ? .08 : 0));
    d.block(bay, a + .45, a + 1.65, -5.64, .85, -5, 15.3, C.hull);
    d.body(bay, { cue: d.cue(a - 8.2, { delay: .58, shake: .52, seconds: 1.4, dust: 2, gone: true,
      to: { move: [2 + i % 3, -15, -8], turn: -113, axis: [1, .17, .12], pivot: d.point(a + 3, -6.6, 1) } }) });
    const surge = new Body('Gun deck · surge ' + (i + 1));
    for (let j = 0; j < 5; j++) {
      const h = (j * 7 + i * 5) % 4, u = -7.25 - .35 * (j % 3);
      d.block(surge, a + j * 1.39, a + (j + 1) * 1.39, u, 3.15, -5, h + 5.1, C.water);
      d.block(surge, a + j * 1.39, a + (j + 1) * 1.39, u, 3.22, h + 5.1, h + 6, C.foam);
    }
    d.body(surge, { cue: d.cue(a - 8.2, { delay: 1.1, seconds: 1.7, hidden: true, gone: true,
      to: { move: [2, -15, 1.8] }, dust: 0 }) });
  }
}

export function crownHoist(d) {
  const frame = new Body('Queenpost · royal hoist');
  for (const s of [286.38, 318.25]) {
    d.block(frame, s - 1.42, s + 1.42, -6, 2.85, -7, 36, C.oak);
    for (const y of [4, 12, 18, 24, 29.5, 34]) d.block(frame, s - 1.6, s + 1.6, -6, 3.15, y, y + .6, C.brass);
  }
  d.block(frame, 282, 325, -6, 1.6, 35.55, 37.35, C.hull);
  for (const [s, y] of [[291.7, 33.8], [314.08, 35.3]]) {
    d.block(frame, s - .58, s + .58, -2.65, 6.25, y, 36.72, C.oak);
    d.block(frame, s - .71, s + .71, 0, .85, y - .16, 36.82, C.brass);
  }
  for (const [s, y] of [[288.9,21.1], [299.95,23.2], [308.32,21.2], [298.5,28.74], [306.68,28.74]]) {
    d.block(frame, s - .29, s + .29, -4.3, .52, y - 1.35, 35.6, C.iron);
    d.block(frame, s - .43, s + .43, -2.1, 4.9, y - 1.45, y - .7, C.brass);
  }
  // Hang the purchases on the beam, clear of the jump to the pennant.
  // The bright edge below marks where the long return lands.
  d.block(frame, 322.32, 329.92, 0, 5.41, 18.28, 18.427, C.sole);
  for (const s of [313.32,321.1]) {
    d.block(frame, s - .14, s + .14, -2.98, .25, -6, 36, C.iron);
    d.block(frame, s - .52, s + .52, -4.22, 4.2, 35.55, 37.16, C.oak);
    const pivot = d.point(s, -2.14, 36.36);
    const drum = new Body('Crown · purchase');
    for (let i = 0; i < 5; i++) drum.box(pivot, [.3, 2.55, .61], 0, C.brass, { roll: i * 36 });
    drum.box(pivot, [.8, .8, 1], 0, C.iron);
    d.body(drum, { origin: pivot, turning: { axis: [0,0,1], speed: s < 317 ? -42 : 42 } });
  }
  d.body(frame);
}

export function mastFall(d) {
  const pivot = d.point(384, 0, 18.4);
  const fall = d.cue(341.8, { from: { turn: -86, axis: [0,0,1], pivot }, delay: .18, shake: .17, seconds: .88, dust: 4, quake: .38 });
  for (const [a, b] of [[358, 369.45], [372.95, 384]]) {
    const spar = new Body('Mainmast · broken yard');
    d.block(spar, a, b, 0, 4, 16.23, 18.4, C.lift);
    d.body(spar, { solid: true, cue: fall });
    const hoops = new Body('Mainmast · hoops');
    for (const s of [a + 1, b - 2]) d.block(hoops, s, s + .66, 0, 4.1, 16.17, 18.41, C.oak);
    if (a === 358) d.block(hoops, b - .51, b, 0, 4.05, 16.21, 18.43, C.cue);
    d.body(hoops, { cue: { ...fall, dust: 0 } });
  }
  // A loose middle section stays in the socket just long enough to say what broke.
  const middle = new Body('Mainmast · split');
  d.block(middle, 383, 385, 0, 4, 29.6, 33, C.oak);
  d.body(middle, { cue: d.cue(341.8, { delay: .55, shake: .4, burst: 7, dust: 3 }) });
}

// A second mast falls away from the rider. The first was seen broadside, here he aims down its length.
export function launch(d) {
  const pivot = d.point(251, 0, 21);
  const cue = d.cue(201, { from: { turn: 88, axis: [1, 0, 0], pivot }, delay: .29, shake: .25, seconds: 1.31, dust: 7 });
  const spar = new Body('Falling bowsprit · load bearing');
  d.block(spar, 251, 296, 0, 11.6, 16.6, 21, C.lift);
  d.body(spar, { solid: true, edges: true, cue });
  const bindings = new Body('Bowsprit · banded length');
  for (const s of [252, 261, 271, 281, 294]) d.block(bindings, s, s + .9, 0, 11.67, 16.52, 21.03, C.oak);
  for (const e of [-1, 1]) d.block(bindings, 251, 296, e * 5.32, .26, 19.1, 21.05, C.light);
  d.body(bindings, { cue: { ...cue, dust: 0 } });
  // The stays part at the same instant as the mast starts forward.
  for (const e of [-1, 1]) {
    const rope = new Body('Cut stay');
    d.block(rope, 250, 250.48, e * 11.8, .48, 17, 57, C.hull, 0, { roll: e * 26 });
    d.body(rope, { cue: d.cue(201, { delay: .26, shake: .24, seconds: 1.7, gone: true, dust: 0,
      to: { turn: -e * 152, axis: [0,0,1], pivot: d.point(250, e * 20, 17), move: [e*11, -46, -12] } }) });
  }
}

export function breakwater(c) {
  // The overloaded piles let go one after another, first on one side of the bank and then the other.
  for (let i = 0; i < 12; i++) {
    const s = i < 6 ? 334 + i * 11 : 451 + (i - 6) * 12;
    const e = i < 6 ? 1 : -1;
    const zone = [...c.p(s - 29), 14, 42, 49, c.yaw(s - 29) - 90];
    const pier = new Body('Piles · collapse ' + (i + 1));
    for (let r = 0; r < 3; r++) {
      const bottom = r === 0 ? -7 : c.y(s) + (r - 1) * 3.3;
      c.block(pier, s, 12.7 * e, [3.6, c.y(s) + 3.3 * r - bottom, 4.48],
        { y: bottom, sink: 0, color: r === 1 ? C.brass : C.oak });
    }
    c.put(pier.emit({ cue: { by: 'runner', zone, delay: .64, shake: .5, seconds: 1.3, gone: true,
      to: { move: [e * 8, -19, -8], turn: -e * 127, axis: [.35,0,1], pivot: c.p(s, 12.7 * e) }, dust: 2 } }));
    const spout = new Body('Spray · collapse ' + (i + 1));
    for (let j = 0; j < 6; j++) {
      const v = (j * 5 + i * 3) % 7, u = e * (12 + j * .9), t = s + j * 1.1;
      const top = c.y(s) + 2.6 + v;
      c.block(spout, t, u, [2.8, 26, 1.6], { color: C.water, y: top - 26, sink: 0 });
      c.block(spout, t, u, [3, 1.52, 1.85], { color: C.foam, y: top, sink: 0 });
    }
    c.put(spout.emit({ cue: { by: 'runner', zone, delay: .93, seconds: 1.26, hidden: true, gone: true,
      to: { move: [e * 6, -32, 2] }, dust: 0 } }));
  }
}

export function crownDoor(d) {
  for (const e of [-1, 1]) {
    const door = new Body('The vault · unbar');
    d.block(door, 684, 686, e * 3, 5.99, 5.2, 20, C.hull);
    for (const y of [6, 9, 14.5, 18]) d.block(door, 683.84, 686.16, e * 3, 6, y, y + .54, C.brass);
    d.block(door, 683.54, 684, e * .76, 1.46, 9.65, 14.32, C.brass);
    d.body(door, { solid: true, edges: true, cue: d.cue(666, {
      delay: .28, shake: .26, ease: 'slide', seconds: 1.12, dust: 3, to: { move: [e * 7, 0, 0] },
    }) });
    d.wall('Vault cheek', 681, 711, 4, 18, 7, e * 9.4, C.oak);
  }
  lintel(d, 685, 5.2, 12, 14.8, 'Vault lock');
  d.wall('Beyond the crown', 710, 713, -6, 32, 40, 0);
}
