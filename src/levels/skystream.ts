import * as THREE from 'three';
import type { CustomComponent, CustomLevelData } from '../level';
import { SAVED_SLIPSTREAM_LEVEL } from './skystream-source';
import { SKY_BRIDGE_LEVEL } from './sky-bridge';
import { finishChequers } from './finish-chequers';
import { createLoopMeshData, sampleLoop, type LoopShape } from '../loopRide';

type P = [number, number, number];
const C: CustomComponent[] = [];
const lane: P[] = [];
const widths = new Map<P, number>();
const IVORY = '#fff9e9';
const add = (c: CustomComponent) => C.push(c);
const round = (n: number) => Math.round(n * 1e5) / 1e5;
const tuple = (v: THREE.Vector3): P => v.toArray().map(round) as P;

// The exact user-exported Saved: The Slipstream is pinned in
// tools/fixtures/skystream/saved-slipstream.json. It preserves the saved
// surface geometry. Skystream omits its separate rails and rope swings.
// Reflect both local path X and roll, and negate yaw: reflecting only the
// component origin leaves the turns and their banking facing the wrong way.
export function mirrorSlipstreamComponent(original: CustomComponent): CustomComponent {
  const c: CustomComponent = JSON.parse(JSON.stringify(original));
  c.p[0] = -c.p[0];
  if (c.yaw !== undefined) c.yaw = -c.yaw;
  if (c.to) c.to[0] = -c.to[0];
  if (c.pts) c.pts = c.pts.map(q => {
    const mirrored = [...q] as typeof q;
    mirrored[0] = -mirrored[0];
    if (mirrored.length === 5) mirrored[4] = -mirrored[4];
    return mirrored;
  });
  return c;
}

for (const original of SAVED_SLIPSTREAM_LEVEL.components) {
  if (['gate','crystal','crate','rail','rope','ropeswing'].includes(original.t)) continue;
  const c = mirrorSlipstreamComponent(original);
  c.grp = 1;
  if (c.t === 'camnode') { lane.push(c.p); continue; }
  if (c.t === 'platform' || c.t === 'vertramp') {
    c.tex = 'skystream-marble'; c.color = IVORY;
    // The old finish apron is now an ordinary mid-course landing.
    if (c.t === 'platform') delete c.edgeGrinding;
  }
  add(c);
}
// The old lane extended beyond its gate. Keep it up to the new connection.
lane.pop();
lane.push([0, .2, -866]);
// Match the wide courts. Between them the inherited ribbon has 5.6 m of
// flat on either side and a 3 m radius bank swept through 53° (8 m total).
for (const p of lane) if (p[2] >= -4 || p[2] <= -816) widths.set(p, 22);

interface RoutePart { name: string; points: P[]; width: number; group: number; }
export const SKYSTREAM_PARTS: RoutePart[] = [];
const roadCurves = new Map<string, THREE.CatmullRomCurve3>();
export const SKYSTREAM_CRATE_LINES: { name: string; positions: P[]; group: number }[] = [];
export const SKYSTREAM_SHORTCUTS: { name: string; entry: P; exit: P; drop: number; aim: P; trail: P[]; }[] = [];
export const SKYSTREAM_GAPS: { name: string; takeoff: P; landing: P; }[] = [
  { name: 'Mirrored original leap', takeoff: [-6, 7.5, -738], landing: [-7, .8, -756] },
];

function route(name: string, points: P[], group: number, width = 6.2, roll = 0) {
  const origin = points[0];
  add({ t: 'vertramp', p: [...origin], pts: points.map((p,i) => [p[0] - origin[0], p[2] - origin[2], 0, p[1] - origin[1], roll * Math.min(1, i / 2, (points.length - 1 - i) / 2)]),
    curve: 'spline', vkind: 'half', w: width, rise: 2.4, arc: 48, arcSteps: 12,
    bank: 20, vert: false, tex: 'skystream-marble', color: IVORY, grp: group, nm: name });
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  roadCurves.set(name, curve);
  const n = Math.ceil(curve.getLength() / 5);
  const samples = Array.from({ length: n + 1 }, (_, i) => tuple(curve.getPointAt(i / n)));
  const fullWidth = 2 * (width + 2.4 * Math.sin(48 * Math.PI / 180));
  for (const p of samples) if (!lane.length || new THREE.Vector3(...p).distanceTo(new THREE.Vector3(...lane[lane.length - 1])) > .1) {
    lane.push(p);
    widths.set(p, fullWidth);
  }
  SKYSTREAM_PARTS.push({ name, points: samples, width, group });
  return points[points.length - 1];
}

function halo(name: string, start: P, forward: P, rx: number, rz: number, degrees: number, drop: number, turn: number, group: number) {
  const right: P = [-forward[2], 0, forward[0]];
  const count = Math.ceil(degrees / 25), angle = degrees * Math.PI / 180;
  const points: P[] = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, a = angle * t;
    return [start[0] + right[0] * turn * rx * (1 - Math.cos(a)) + forward[0] * rz * Math.sin(a),
      start[1] - drop * t,
      start[2] + right[2] * turn * rx * (1 - Math.cos(a)) + forward[2] * rz * Math.sin(a)];
  });
  const end = route(name, points, group, 9, turn * 20);
  SKYSTREAM_SHORTCUTS.push({ name, entry: start, exit: end, drop, aim: end, trail: [] });
  return end;
}

route('Cloudhead approach', [[0, .2, -866], [-5, -1, -890], [-32, -7, -916], [-48, -12, -940]], 2);
const pearl = halo('Pearl halo · round right-hand descent', [-48, -12, -940], [0, 0, -1], 30, 30, 400, 32, 1, 2);
route('Crosswind S', [pearl, [-12, -48, -990], [38, -51, -1010], [95, -56, -1070], [120, -62, -1120]], 3);
const eye = halo('Cloud eye · wide left oval', [120, -62, -1120], [0, 0, -1], 40, 34, 400, 38, -1, 3);
route('Broken constellation launch', [eye, [72, -104, -1166], [42, -108, -1192], [30, -108, -1220]], 4);
SKYSTREAM_GAPS.push({ name: 'Broken constellation', takeoff: [30, -108, -1220], landing: [21, -114, -1234] });
route('Broken constellation catch', [[21, -114, -1234], [3, -115, -1262], [-50, -116, -1300], [-90, -118, -1320]], 4, 8);
const cork = halo('Seraph coil · tall oval quarter-turn exit', [-90, -118, -1320], [-1, 0, 0], 32, 40, 450, 42, 1, 4);
route('Falling feather switchbacks', [cork, [-136, -162, -1400], [-105, -169, -1440], [-50, -176, -1490], [8, -184, -1520], [36, -190, -1560]], 5);
const finalHalo = halo('Last halo · oblique return', [36, -190, -1560], [0, 0, -1], 30, 32, 400, 30, 1, 5);
route('Sanctuary leap launch', [finalHalo, [63, -221, -1604], [80, -222, -1620]], 5);
SKYSTREAM_GAPS.push({ name: 'Sanctuary leap', takeoff: [80, -222, -1620], landing: [80, -225, -1634] });
route('Loop summit landing', [[80, -225, -1634], [80, -225, -1645]], 6, 8);

export const SKYSTREAM_LOOP = { entry: [80, -330, -1760] as P, radius: 34, width: 12, offset: 48,
  exit: [128, -330, -1760] as P };

// Cosine descent has horizontal tangents at both ends. It supplies all loop
// energy through the existing gravity-track physics; there is no speed pad.
const dropFrom: P = [80, -225, -1645], dropTo: P = [80, -330, -1748];
const dropVertices: number[] = [], dropIndices: number[] = [], dropUV: number[] = [], dropNormals: number[] = [];
for (let i = 0; i <= 64; i++) {
  const t = i / 64, y = (dropTo[1] - dropFrom[1]) * (1 - Math.cos(Math.PI * t)) / 2, z = (dropTo[2] - dropFrom[2]) * t;
  const slope = (dropTo[1] - dropFrom[1]) * Math.PI * Math.sin(Math.PI * t) / (2 * (dropTo[2] - dropFrom[2]));
  const normal = new THREE.Vector3(0, 1, -slope).normalize();
  for (const side of [-1, 1]) { dropVertices.push(side * 8, y, z); dropUV.push(side * 8 / 6, t * 23); dropNormals.push(...normal.toArray()); }
  if (i < 64) { const a = i * 2; dropIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  lane.push([80, dropFrom[1] + y, dropFrom[2] + z]);
}
add({ t: 'mesh', p: dropFrom, vertices: dropVertices, indices: dropIndices, uvs: dropUV, normals: dropNormals,
  smoothCollision: true, gravityTrack: true, vert: false, doubleSided: true,
  tex: 'skystream-marble', color: IVORY, grp: 6, nm: 'Heavenfall · 105 metre gravity descent' });
add({ t: 'mesh', p: [80, -330, -1747], vertices: [-8,0,0,8,0,0,-8,0,-14,8,0,-14], indices:[0,1,2,1,3,2],
  uvs:[0,0,16/6,0,16/6,14/6,0,14/6], gravityTrack:true, vert:false, tex:'skystream-marble',color:IVORY,grp:6,nm:'Aureole flat approach' });
lane.push([...SKYSTREAM_LOOP.entry]);
add({ t: 'mesh', p: SKYSTREAM_LOOP.entry, ...createLoopMeshData(34, 12, 48, 192), loopRadius: 34, loopOffset: 48, w: 12,
  doubleSided: true, edgeGrinding: false,
  tex: 'skystream-marble', color: IVORY, grp: 6, nm: 'The Aureole · 68 metre vertical loop' });
for (let i = 1; i <= 96; i++) {
  const q = sampleLoop(SKYSTREAM_LOOP, i / 96 * Math.PI * 2).point;
  lane.push(q.map((v, k) => v + SKYSTREAM_LOOP.entry[k]) as P);
}
// Two further rings extend the finale: upright / wall ride / upright.
export const SKYSTREAM_LOOPS: (LoopShape & { entry: P; exit: P; name: string })[] = [
  { ...SKYSTREAM_LOOP, kind: 'vertical', name: 'The Aureole' },
  { entry: [128,-330,-1848], exit: [128,-354,-1848], radius: 34, width: 14, offset: -24, kind: 'wall', name: 'The Wedding Band' },
  { entry: [128,-414,-1952], exit: [164,-414,-1952], radius: 26, width: 12, offset: 36, kind: 'vertical', name: 'The Afterglow' },
];
export const SKYSTREAM_LOOP_EXITS: number[] = [lane.length-1];
function gravityRun(name: string, from: P, to: P, group = 6) {
  const vertices: number[] = [], normals: number[] = [], indices: number[] = [];
  for(let i=0;i<=80;i++) {
    const t=i/80, y=(to[1]-from[1])*(1-Math.cos(Math.PI*t))/2, z=(to[2]-from[2])*t;
    const slope=(to[1]-from[1])*Math.PI*Math.sin(Math.PI*t)/(2*(to[2]-from[2]));
    const normal=new THREE.Vector3(0,1,-slope).normalize();
    for(const side of [-1,1]) { vertices.push(side*8,y,z);normals.push(...normal.toArray()); }
    if(i<80){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
    lane.push([from[0],from[1]+y,from[2]+z]);
  }
  add({t:'mesh',p:from,vertices,normals,indices,smoothCollision:true,gravityTrack:true,vert:false,doubleSided:true,grp:group,nm:name});
}
gravityRun('Aureole to wedding band', SKYSTREAM_LOOP.exit, SKYSTREAM_LOOPS[1].entry);
for(const [i,loop] of SKYSTREAM_LOOPS.entries()) {
  if(i===0)continue;
  add({t:'mesh',p:loop.entry,...createLoopMeshData(loop.radius,loop.width,loop.offset,256,loop.kind),
    loopRadius:loop.radius,loopOffset:loop.offset,loopKind:loop.kind,w:loop.width,
    doubleSided:true,edgeGrinding:false,grp:6,nm:loop.name});
  for(let j=1;j<=128;j++)lane.push(sampleLoop(loop,j/128*Math.PI*2).point.map((v,k)=>v+loop.entry[k]) as P);
  SKYSTREAM_LOOP_EXITS.push(lane.length-1);
  if(i===1)gravityRun('Wedding band to Afterglow descent',loop.exit,SKYSTREAM_LOOPS[2].entry);
}
route('Aureole runout', [[164,-414,-1952],[164,-414,-1990],[164,-414,-2012],[164,-412,-2030]],7,8);
SKYSTREAM_GAPS.push({name:'Last flight',takeoff:[164,-412,-2030],landing:[164,-422,-2050]});
route('Last flight catch',[[164,-422,-2050],[164,-425,-2080],[148,-430,-2110],[132,-432,-2128]],7,8);
export const SKYSTREAM_FINISH: P = [132,-432,-2160];
// Room behind the line for the downhill finish slide.
add({t:'platform',p:[132,-433,-2178],s:[26,2,130],grp:7,nm:'Cloud sanctuary finish court'});
for (const z of [-2146, -2160, -2240]) {
  const p: P = [132, -432, z];
  lane.push(p);
  widths.set(p, 26);
}
add({t:'gate',p:SKYSTREAM_FINISH,w:26,invisible:true,grp:7});
// A final half-ring frames the entire court without painting the cloud or
// putting a raised pad in the middle of the finish slide.
add(finishChequers(SKYSTREAM_FINISH,7,40,(across,row)=>{
  const a=across*Math.PI/2;
  return [(15.5+.84*row)*Math.sin(a),(7.6+.84*row)*Math.cos(a)-.6,0];
}));

const partPoint = (name: string, t: number): P => { const p = SKYSTREAM_PARTS.find(part => part.name === name)!.points; return [...p[Math.round((p.length - 1) * t)]]; };
export const SKYSTREAM_CHECKPOINTS: P[] = [[0, .2, -854], partPoint('Broken constellation launch', .3), partPoint('Falling feather switchbacks', .13), [80, -225, -1640], [164, -414, -1994]];
for (const [i, p] of SKYSTREAM_CHECKPOINTS.entries()) add({ t: 'checkpoint', p, grp: 8, nm: `Cloud sanctuary ${i + 1}` });

// Short, single-file runs follow the deck centre through the actual spline.
// Their metre-based spacing leaves time to recover speed between boxes, and
// clear road between runs lets the rider read the next turn. The inherited
// two-abreast grids and explosives do not belong on this narrow skating line.
function crateLine(name: string, curve: THREE.CatmullRomCurve3, start: number, spacing: number, group: number) {
  const positions = [0, 1, 2].map(i => tuple(curve.getPointAt((start + i * spacing) / curve.getLength())));
  SKYSTREAM_CRATE_LINES.push({ name, positions, group });
  for (const [i, p] of positions.entries()) add({ t: 'crate', p, kind: 'wood', grp: group, nm: `${name} · ${i + 1}` });
}
const inheritedRoads = C.filter(c => c.t === 'vertramp' && c.grp === 1).map(c =>
  new THREE.CatmullRomCurve3(c.pts!.map(q => new THREE.Vector3(c.p[0] + q[0], c.p[1] + (q[3] ?? 0), c.p[2] + q[1])), false, 'centripetal'));
// Give the opening roll-in time to reach smash speed. Keep the tight spiral
// entrances, checkpoint approaches and the first jump's final 70 m clear.
for (const [name, start, spacing] of [
  ['Opening carve', 60, 14], ['First return', 174, 16],
  ['Spiral approach', 295, 15], ['Spiral sweep', 410, 15],
  ['Long ribbon exit', 620, 18], ['Open downhill', 810, 18],
  ['Last downhill rhythm', 974, 18],
] as const) crateLine(name, inheritedRoads[0], start, spacing, 1);
crateLine('First leap runout', inheritedRoads[1], 30, 14, 1);

for (const [road, name, start, spacing] of [
  ['Cloudhead approach', 'Cloudhead carve', 22, 14],
  ['Pearl halo · round right-hand descent', 'Pearl sweep', 114, 14],
  ['Crosswind S', 'Crosswind entry', 80, 18],
  ['Crosswind S', 'Crosswind exit', 170, 18],
  ['Cloud eye · wide left oval', 'Cloud eye sweep', 120, 18],
  ['Cloud eye · wide left oval', 'Cloud eye exit', 200, 18],
  ['Broken constellation catch', 'Constellation runout', 36, 16],
  ['Seraph coil · tall oval quarter-turn exit', 'Seraph sweep', 140, 18],
  ['Falling feather switchbacks', 'Feather entry', 80, 18],
  ['Falling feather switchbacks', 'Feather exit', 204, 18],
  ['Last halo · oblique return', 'Last halo sweep', 100, 16],
  ['Last flight catch', 'Final runout', 32, 14],
] as const) {
  const part = SKYSTREAM_PARTS.find(part => part.name === road)!;
  crateLine(name, roadCurves.get(road)!, start, spacing, part.group);
}
// The flat Constellation launch, Sanctuary Leap, Heavenfall, the loop and its
// short exit need carried speed. Leave them open; crate hits spend momentum.

for (const part of SKYSTREAM_PARTS) {
  // Fruit follows the main route. Every halo also has a shorter airborne
  // trail, making the optional edge cut legible through the cloud fog.
  for (let i=5;i<part.points.length-3;i+=7) {
    const p=part.points[i];add({t:'wumpa',p:[p[0],p[1]+1,p[2]],grp:part.group});
  }
}
// Fruit marks actual input-only edge-jump flights, including the final cut
// across Sanctuary Leap. The lower exits are ordinary grindable road.
const shortcutLines: {entry:P;exit:P;aim:P;trail:P[]}[] = [
  { entry:[-20.07,-14.14,-976.46], exit:[17.55,-50.13,-1003.31], aim:[25.04,-49.78,-1001.52],
    trail:[[-12.55,-10.24,-981.83],[-5.03,-11.15,-987.2],[2.5,-18.09,-992.57],[10.03,-31.43,-997.94]] },
  { entry:[89.81,-64.53,-1159.71], exit:[50.92,-108.2,-1187.4], aim:[41.29,-107.34,-1189.61],
    trail:[[81.97,-61.28,-1165.29],[74.13,-63.3,-1170.87],[66.6,-71.6,-1176.23],[58.76,-87.04,-1181.82]] },
  { entry:[-126.24,-125.66,-1374.95], exit:[-121.66,-165.73,-1423.1], aim:[-112.1,-167.51,-1430.28],
    trail:[[-125.31,-121.22,-1384.8],[-124.4,-122.3,-1394.28],[-123.5,-129.95,-1403.76],[-122.6,-144.55,-1413.24]] },
  { entry:[51.7,-190.24,-1595.46], exit:[75.68,-225,-1634.96], aim:[85.75,-225,-1634.98],
    trail:[[56.49,-186.07,-1603.35],[61.29,-186.71,-1611.25],[66.08,-193.32,-1619.15],[70.88,-206.33,-1627.05]] },
];
shortcutLines.forEach((line,i)=>Object.assign(SKYSTREAM_SHORTCUTS[i],line,{drop:line.entry[1]-line.exit[1]}));
for (const cut of SKYSTREAM_SHORTCUTS) for(const p of cut.trail)
  add({t:'wumpa',p:[p[0],p[1]+.9,p[2]],grp:8});
for(const p of lane)add({t:'camnode',p,w:widths.get(p)});

for (let i=0;i<C.length;i++) {
  let c=C[i];
  if(c.t==='platform') {
    const [w,h,d]=c.s!;
    c=C[i]={t:'mesh',p:[c.p[0],c.p[1]+h/2,c.p[2]],yaw:c.yaw,grp:c.grp,nm:c.nm,
      vertices:[-w/2,0,d/2,w/2,0,d/2,-w/2,0,-d/2,w/2,0,-d/2],indices:[0,1,2,1,3,2],
      normals:[0,1,0,0,1,0,0,1,0,0,1,0],smoothCollision:true};
  }
  if(c.t==='vertramp'||c.t==='mesh'&&c.solid!==false) {
    c.cloudRoad=true;c.tex='solid';c.color='#f7fcff';
  }
}

export const SKYSTREAM_LEVEL: CustomLevelData = {
  v:1,name:'The Skystream',spawn:[-SAVED_SLIPSTREAM_LEVEL.spawn[0],SAVED_SLIPSTREAM_LEVEL.spawn[1],SAVED_SLIPSTREAM_LEVEL.spawn[2]],
  alwaysSkate:true,startWarpPad:false,
  // Hand off just past the summit checkpoint. The gravity dive and all three
  // rings keep their pressure and camera until the straight runout.
  downhill:{halfWidth:8,surface:'cloud',earth:'#daf5ff',manuals:true,fatalEdges:true,forgiving:[190,430],
    freeSkate:[[-20,-1980,240,-1643]]},
  killY:-530,fallRecoveryDrop:24,sky:'clouds',keepPlayFog:true,jungleDepthFade:false,hugeDropBail:false,ledgeGrabs:false,
  cameraAirLift:.65,cameraLookAhead:13,
  atmosphere:{...SKY_BRIDGE_LEVEL.atmosphere!,fogNear:90,fogFar:440,fogColor:'#eef4f6',drawDistance:680,sunDirection:[-.34,.38,-.86],ambientIntensity:.85,sunIntensity:2.1},relicTime:180,medalTimes:{gold:180,silver:210,bronze:250},
  groups:[{id:1,nm:'I · mirrored Saved Slipstream'},{id:2,nm:'II · pearl halo'},{id:3,nm:'III · cloud eye'},
    {id:4,nm:'IV · broken constellation and seraph coil'},{id:5,nm:'V · falling feathers'},
    {id:6,nm:'VI · three cloud rings'},{id:7,nm:'VII · last flight'},{id:8,nm:'Sanctuaries and shortcuts'}],
  components:C,
};
