import * as THREE from 'three';
import { ProceduralFire } from '../fire-lab/procedural-fire';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createJungleAssetScope, JUNGLE_ASSETS, jungleAssetMatrix, type JungleAssetKind, type Template,
} from '../jungleAssets';
import { LukeSun, sunlight } from './lukeSun';
import { islandTexture } from './lukeStage';
import { stroke } from './lukeRecoil';
import { islandNoise, LukeLagoon, SEA, SPLASH_AT, type Cascade, type Waterline } from './lukeLagoon';

type Placement = { matrix: THREE.Matrix4; tint: THREE.Color; attached?: boolean; summit?: THREE.Matrix4 };
type Point = [number, number, number];
const foliage = new Set<JungleAssetKind>([
  'crowntropicalpalm', 'ancienttropicalplant', 'coastfoliage', 'trialsv2crownb', 'treehousebush', 'trialsv2ferna', 'trialsv2fernb', 'junglevine',
  'trialsv2treeb', 'trialsv3bough', 'sunnyhibiscus', 'bayvine',
]);
const rocks = new Set<JungleAssetKind>(['coastcliff', 'treehousemossrock', 'ancientcanyonrock']);

// Air displaced by the leading hand, followed by a much shorter
// gust as the splash hits the dock. Leave the far braziers alone.
const backwash = stroke([-.267,0],[-.12,.689],[-.044,1],[.089,.869],[.198,.773],
  [.363,.927],[.642,.827],[.737,.74],[.915,-.169],[1.118,.076],[1.398,0]);

/** The islands are fixed in the boss's world. Each shore curves around the open water.
 * A seeded pass scatters understory, lianas and palms on the actual stone surfaces.
 * Only the encounter advances the wind and water clock. */
export class LukeIsland {
  readonly ready: Promise<void>;
  private readonly sun = new LukeSun();
  private readonly templates = createJungleAssetScope();
  private readonly groups = new Map<THREE.Group, Map<JungleAssetKind, Placement[]>>();
  private readonly scenery: THREE.InstancedMesh[] = [];
  private readonly surfaces = new Map<JungleAssetKind, THREE.ShaderMaterial>();
  private readonly clock = { value: 0 };
  private readonly dawn = new THREE.Group();
  private readonly draft = { value: new THREE.Vector2() };
  private readonly flutter = { value: 0 };
  readonly leaves?: LooseLeaves;
  private readonly falls: Cascade[] = [];
  private readonly fires: ProceduralFire[] = [];
  private fronds?: THREE.BufferGeometry;
  private water?: LukeLagoon;
  private noise?: THREE.DataTexture;
  private sky?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private rope?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private seed = 0x47d5e37;
  private dead = false;

  constructor(world: THREE.Group, stage: THREE.Group, private readonly waterline: Waterline) {
    if (typeof WebGL2RenderingContext === 'undefined') { this.ready = Promise.resolve(); return; }
    this.noise = islandNoise();
    this.dawn.name = 'Monkey Luke · sun temple islands';
    this.dawn.userData.noShadow = true;
    world.add(this.dawn);
    this.populate(stage, waterline.shelf);
    this.leaves = new LooseLeaves(world,this.next.bind(this));
    this.bloom();
    this.riverbank();
    this.outcrops();
    this.ready = Promise.all([this.build(world), this.paintSky()]).then(() => undefined);
  }

  private next(min = 0, max = 1): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return min + (max - min) * (this.seed / 4294967296);
  }

  private put(kind: JungleAssetKind, x: number, y: number, z: number, width: number,
    height: number, depth: number, yaw = 0, lean = 0, tint = 0xffffff, parent = this.dawn, attached = false): Placement {
    let group = this.groups.get(parent);
    if (!group) { group = new Map(); this.groups.set(parent, group); }
    let list = group.get(kind);
    if (!list) { list = []; group.set(kind, list); }
    const placement = {
      matrix: jungleAssetMatrix({ dkind: kind, p: [x,y,z], s: [width,height,depth], yaw, amp: lean }),
      tint: new THREE.Color(tint).multiplyScalar(this.next(.823, 1.13)), attached,
    };
    list.push(placement);
    return placement;
  }

  private palm(x: number, y: number, z: number, high: number, lean: number, yaw: number): void {
    const w = high * this.next(.54, .708);
    this.put('crowntropicalpalm', x,y,z, w,high,w*.97, yaw,lean, this.next() > .5 ? 0xfff3b6 : 0xcfffea);
  }

  private grove(x: number, y: number, z: number, w: number, count: number, parent = this.dawn): void {
    for (let i = 0; i < count; i++) {
      const k = i % 6, a = (i + this.next(.03, .97)) / count - .5;
      const size = w * this.next(.31, .56);
      const kind = k === 5 ? 'trialsv2fernb' : k === 1 ? 'ancienttropicalplant' : k === 3 ? 'trialsv2ferna' : 'coastfoliage';
      this.put(kind, x+w*a, y+this.next(-.069,.007)*w, z+this.next(-.131,.131)*w,
        size, size*(k % 2 ? .667 : .439), size*.868, this.next(-135,132),this.next(-14,14),
        k % 2 ? 0xc4ffdd : 0xfff4c9, parent);
    }
  }

  private cliff(x: number, z: number, top: number, width: number, depth: number, yaw: number,
    trees: number, palms: number, colour = 0xffd8ab, palmOffset = 0): void {
    const a = yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const edge = (u: number, v: number) => [x + c*u + s*v, z + c*v - s*u];
    // The coast outcrop is horseshoe shaped. Lay the trees along its curved crest.
    this.put('coastcliff', x,SEA-3,z, width,top-SEA+3,depth, yaw+180,0,colour);
    const crest = (u: number) => edge(width*u, depth*(.318-1.692*u*u+this.next(-.057,.046)));
    for (let i = 0; i < trees; i++) {
      const t = (i + this.next(.17,.83)) / trees - .5;
      const [cx, cz] = crest(.749*t);
      const w = this.next(.212,.374) * width;
      this.put(i % 3 ? 'trialsv2crownb' : 'treehousebush', cx,top,cz, w,w*this.next(.36,.513),w*.891,
        this.next(-170,170),this.next(-9,9),[0x98eb93,0xfff4b5,0x74dbcc,0xccffbc][i%4]);
    }
    for (let i = 0; i < palms; i++) {
      const [px,pz] = crest(this.next(-.363,.364));
      this.palm(px+palmOffset,top,pz,width*this.next(.167,.333),this.next(-21,21),this.next(-180,180));
    }
  }

  private populate(stage: THREE.Group, shelf: THREE.Group): void {
    // Long, misty silhouettes seen through the centre of the channel.
    this.cliff(-134,-332,22,102,78,17,7,3);

    this.cliff(111,-349,24,96,59,-8,6,2);
    this.cliff(176,-328,45,97,62,-37,6,3);
    for (const [x,z,y,w] of [[-99,-225,43,49],[-97,-249,32,35],[76,-261,30,36],[119,-233,46,51]]) {
      const crag = this.put('ancientcanyonrock', x,SEA-5,z, w,y-SEA+5,w, this.next(-139,161),0,0xffdabc);
      this.put('trialsv2crownb', x,y,z, w*.261,w*.128,w*.24, this.next(-80,80),0,0xceff94,this.dawn,true).summit = crag.matrix;
    }
    // The shrine sits apart from the gardens, reached by the old suspended walkway.
    this.cliff(-71,-160,25,47,36,22,11,3);
    this.cliff(-24,-186,13,37,31,-17,7,2);
    this.cliff(-64,-121,-2,36,27,9,6,2);
    this.put('ancientcanyonrock', -17.7,SEA-6,-174, 22.6,47.3,22, 17,3,0xe6d5b9);
    this.put('ancientcanyonrock', -26,SEA-5,-169, 17,27,15, -49,5,0xe0c59d);
    this.put('stonebase', -61.2,17.29,-154, 20.12,6.59,16.4, 21);
    this.put('ancienttikishrine', -61,22,-155, 17.8,21.9,16.1, 21);
    this.put('ancienttikipier', -72,21,-146, 5.32,15.9,5.03, 21,-4);
    this.put('ancienttikipier', -53.2,21,-158, 4.04,11.3,4.19, 21,5);
    // Inside the bridge landing so the flame clears the skater on
    // the west lip during the low opening shot.
    this.put('ancienttikipier', -25.87,8.71,-181.8, 4.51,12.7,4.64, -11,-11);
    this.causeway([-56,23.18,-156],[-33,11.75,-178]);
    this.grove(-62,24,-145,15,5);
    // A river spills through the arch. The downstream spur breaks the fall into two fans.
    this.cliff(53,-159,26,54,56,-10,13,4);
    this.cliff(92,-123,8,48,31,-28,7,2);
    for (let i = -1; i <= 1; i++) {
      this.put('stonebase', 51+i*8.7,18.71,-140+i*1.53, 9.73,5.09,11.3, -10);
    }
    this.put('ancienttikigate', 51.2,22.76,-140, 22.6,19,9.65,-10);
    this.put('ancienttikipier', 65.8,19.71,-143, 5.23,15.2,5.36,13,-13,0xc5ebdf);
    this.put('ancientcanyonrock', 62,SEA-6,-128, 23,39,21, 34,-6,0xffd4ad);
    this.put('ancientcanyonrock', 44,SEA-4,-123, 12,18,15, 191,3,0xe9caab);
    this.falls.push({ x:51.26, y:23.23, z:-126.74, width:9.16 }, { x:44.91, y:23.15, z:-126.85, width:2.53 });
    this.grove(39,24,-147,10,5);
    this.grove(67,25,-145,12,6);
    // Low, overlapping ledges at the near shore. Vary the distance, lean and scale of
    // the foreground trees so each has a distinct silhouette in the moving camera.
    this.cliff(-48,-61,1.8,33,23,19,5,1,0xf9d6a6,7.9);
    this.put('ancientcanyonrock', -34,SEA-4,-51, 18,24.5,20, -29,-6,0xe2c4a3);
    this.put('ancienttikipier', -47.9,-3.12,-54, 7.5,20,7.37, 17,-9);
    this.palm(-42,1,-55,24.61,11,158);
    this.grove(-42,1,-55,15,8);
    this.grove(-35,-4,-48,8.5,4);
    this.cliff(54,-76,-4,31,21,-12,4,1,0xebcd99,5.9);
    this.put('ancienttikipier', 46.1,-8.64,-74, 6.41,18.8,6.43,-45,2,0xe7eee2);
    this.palm(50.64,-3,-69.3,21.8,1,54);
    this.palm(40.9,-3,-74.4,13.96,11,-22);
    this.grove(49,-4,-70,16,9);
    this.put('treehousemossrock', -37,SEA-3,-18, 28,19.7,26, 38);
    this.put('treehousemossrock', -32,SEA-4,-19, 23,24.8,21.4, -13);
    this.put('treehousemossrock', -32,SEA-4,-18, 18,29.3,15, 14);
    this.put('ancientcanyonrock', -25.4,SEA-5,-17, 12,23.54,16.1,-24,3,0xb0c39c);
    this.grove(-31,-2,-16,18,9);
    this.put('treehousemossrock', 37,SEA-4,-36, 24,18,23, -11);
    this.put('treehousemossrock', 42,SEA-4,-39, 24,28,18, -38);
    this.put('ancientcanyonrock', 32,SEA-5,-35, 14,21,16,13,-6,0xd2be93);
    this.grove(38,-5,-38,19.4,10);
    // Broken rock aprons catch the light below the taller, sheer walls.
    for (const [x,z,w,h,yaw] of [[-44,-43,17,27,-21],[-79,-130,32,39,184],
      [-51,-143,14,29,69],[62,-60,22,23,19],[63,-119,19,34,14],[37,-152,24,26,-29]]) {
      this.put('ancientcanyonrock',x,SEA-4,z, w,h,w, yaw,0,0xf3cb94);
      this.grove(x,SEA-4+h,z,w*.72,4);
    }
    this.grove(-25,-10,-17,9.5,6);
    this.grove(33,-13,-35,12,7);
    this.grove(-16,12,-174,18,6);
    this.grove(-27,-7,-168,10,4);
    this.put('trialsv2treeb',-79,20,-142,22,20,18,11,7);
    this.put('trialsv2treeb',35,24,-151,15.2,12.1,14,143,14);
    this.put('trialsv2treeb',72,24,-156,24,21,18,-1,-4);
    this.put('trialsv2treeb',-57,0,-60,21,23,18,7,10);
    this.put('trialsv2treeb',58,-6,-70,19,23,17,-22,1);
    this.palm(-76,24,-146,14.1,-13,37);
    this.palm(65,23,-147,12.3,-17,-34);
    for (const s of [-1,1]) {
      this.grove(s*13.18,-2.66,2.84,2.65,4,stage);
      this.grove(s*6.93,-2.62,2.83,1.87,3,stage);
      this.put('junglevine',s*12.9,-3.85,3.01,2.18,1.47,.87,0,s*4,0xdaffae,stage);
      this.put('junglevine',s*9.72,-3.29,3.048,5.64,.77,1.1,0,s*3,0xadf7a2,stage);
      this.grove(s*18.8,-24.19,4.81,6.59,5,shelf);
      this.put('ancienttikipier',s*18.34,s<0?-27.6:-26,-6.72,4.5,11,4.3,s<0?33:-9,s<0?6:0,0xfff7e7,shelf);
    }
    this.put('ancientcanyonrock',-16.6,SEA-5,-188,23,45.6,22,0,0,0xe4c9a9);
    this.grove(-18,12,-184,9,4);
    // The leeward side of the shrine is visible below the walkway.
    this.put('ancientcanyonrock',-50.7,SEA-4,-157,15,25,17,-24,-4,0xd0bfa8);
    this.grove(-49,-9,-158,11,5);
    this.put('ancientcanyonrock',-59,SEA-4,-153,13,36,14,15,5,0xd4bb99);
    this.grove(-58,3,-149,10,4);
  }

  /** Bright accents belong on the side ledges, clear of the rider's path.
   * Keep this spray of flowers independent of the browning on the stone. */
  private bloom(): void {
    const saved = this.seed;
    this.seed = 315;
    this.put('ancientcanyonrock',-62,SEA-4,-161,18,44,21,-31,3,0xf1cd97);
    for (const [x,y,z,w,yaw] of [
      [-31.3,-2.6,-13.7,11.75,-8],[-42,-1,-51,7.1,26],[-35.7,-5,-48,5.1,-21],
      [34,-11,-29,11.1,-31],[42.4,-5,-67,9.8,21],[52.8,-5,-67,5.7,-9],
    ]) {
      this.put('sunnyhibiscus',x,y,z,w,w*.483,w*.97,yaw,this.next(-8,8),0xfff4ea);
    }
    for (const [x,y,z,w,h,yaw] of [
      [-48,-7.1,-49.6,4.3,8.9,13],[-33.8,-8.8,-47.7,3.2,5.2,-23],
      [-27.3,-10.8,-12.7,4.1,10,-21],[43.4,-11.3,-65.9,4.3,9.3,17],
      [61.4,11.14,-132.2,4.25,12.69,12],[-65.3,12.7,-146.22,4.41,11.7,41],
    ]) {
      this.put('bayvine',x,y,z,w,h,w*.772,yaw,this.next(-12,16),0xffe79b,this.dawn,true);
    }
    this.seed = saved;
  }

  /** The river comes out of a cleft behind the gate, crosses a sunken stone
   * spillway, then splits around a wet sandstone spur. The projecting buttresses
   * also break up the horizontal bedding of the neighbouring cliffs. */
  private riverbank(): void {
    const saved = this.seed;
    this.seed = 291;
    this.put('coastcliff',57.2,SEA-4,-165,42.5,64.7,32,169,0,0xd0d296);
    for (const [x,z,w,h,d,yaw,tilt] of [
      [56,-162,21,66,19,11,-4], [66,-157,19,64,17,57,3],
      [47,-139,12,53,16,13,5], [58,-136,14,50,17,46,-3],
      [41.2,-133,12.7,41,11,106,-2], [34.6,-140,16.3,34.6,18,-16,-3],
      [-72,-140,13,52,14,236,3], [-50.8,-152,18.7,34,16,142,2],
      [-30,-169,11.2,42.4,12,34,5], [-61,-110,17,32,11,-157,2],
    ]) this.put('ancientcanyonrock',x,SEA-4,z,w,h,d,yaw,tilt,0xe5ca9d);
    this.put('stonebase',50.47,19.83,-134.4,14.42,4.338,7.82,-3,0,0x8bc2b4);
    this.put('stonebase',50.08,18.42,-135,15.22,2.83,7.72,0,0,0x668b88);
    this.put('stonebase',43.3,21.65,-134.7,2.36,3.54,8.16,4,-3,0xede2ca);
    this.put('stonebase',57.3,21.64,-134.6,2.11,3.63,8.16,-6,3,0xdbebcc);
    for (const [x,y,z,w] of [[52,28,-158,9],[60,31,-157,13],[68,28,-157,11],[43,19,-137,7]]) {
      this.put('trialsv2crownb',x,y,z,w,w*.51,w*.89,this.next(-166,174),this.next(-9,9),0xaeecbc,this.dawn,true);
    }
    this.put('trialsv2fernb',56,23.47,-134.6,4.26,2.49,4.13,22,-10,0xb5e692,this.dawn,true);
    this.put('junglevine',44.2,17.73,-129.73,3.33,6.63,1.51,11,-6,0xb1cf63,this.dawn,true);
    this.put('junglevine',44.54,6.78,-70.63,4.6,3.6,3.57,22,-3,0x9eea76,this.dawn,true);
    this.seed = saved;
  }

  private causeway(from: Point, to: Point): void {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a); dir.y = 0;
    const n = Math.ceil(dir.length() / 1.37);
    const yaw = Math.atan2(-dir.x,-dir.z) * 180 / Math.PI;
    const right = new THREE.Vector3(-dir.z,0,dir.x).normalize();
    const at = (u: number, offset: number, h: number) => {
      const p = a.clone().lerp(b,u).addScaledVector(right,offset);
      p.y += h - 25*u*(1-u);
      return p;
    };
    for (let i=0; i<n; i++) {
      const p = at((i+.5)/n,0,.01);
      this.put('trialsv2plank', p.x,p.y,p.z, this.next(4.81,5.56),.42,1.36,
        yaw+this.next(-2,2),this.next(-3,3),0xffc389);
    }
    const ropes: THREE.BufferGeometry[] = [];
    const line = (points: THREE.Vector3[], radius: number) => {
      const rope = new THREE.CatmullRomCurve3(points);
      ropes.push(new THREE.TubeGeometry(rope,points.length-1,radius,5,false));
    };
    for (const side of [-2.1,2.1]) {
      for (const h of [0,3.68]) line(Array.from({length:n+1}, (_,i) => at(i/n,side,h)),.154);
      for (let i=0; i<=n; i+=3) line([at(i/n,side,-.245),at(i/n,side,3.92)],.093);
    }
    this.rope = new THREE.Mesh(mergeGeometries(ropes),new THREE.MeshBasicMaterial({ color:0x7f897c, fog:false }));
    this.rope.name = 'Timber bridge · bindings';
    this.dawn.add(this.rope);
    for (const g of ropes) g.dispose();
  }

  /** The headland below the bridge and the two sides of the landing cove
   * are exposed as Luke rises and sinks. Break their long faces into spurs
   * and smaller, interlocking rocks with a few damp shelves for ferns. */
  private outcrops(): void {
    const saved = this.seed;
    this.seed = 739;
    for (const [x,z,w,h,d,yaw,tilt] of [
      [-9.8,-180,11.37,40.3,13.9,134,-3], [-5.9,-178.2,9.9,25.3,12,-7,5],
      [-17.3,-170,11,17,15,21,-3], [-36,-174,10.2,34,13,83,1],
      [-28.7,-10.6,7.4,17,7.1,72,-6], [-23.5,-13.9,8.1,10.1,9,123,6],
      [32.3,-26.6,7.7,14.8,7.8,178,4], [28.7,-29.8,7.3,9.3,8.6,-5,-2],
    ]) {
      this.put('ancientcanyonrock',x,SEA-4,z,w,h,d,yaw,tilt,0xeacc9e);
      this.grove(x,SEA-4+h,z,w*.93,4);
    }
    this.put('bayvine',-9.4,-4.1,-174.2,3.84,11.92,3.68,-16,6,0xbbea9c,this.dawn,true);
    this.put('bayvine',33.43,-22.3,-23.9,2.94,5.88,2.41,31,4,0xf8dd81,this.dawn,true);
    this.seed = saved;
  }

  /** Find the actual front of the cliff at the selected ledge. Each bough takes
   * root in the wall and carries trailing loops matched to its span and lean. */
  private drape(terrain: THREE.Mesh[]): void {
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,0,-1),0,56);
    const ledges = [
      [-63,17,-145,19], [-51,13,-148,11], [-72,5,-148,21], [-49,-9,-139,12],
      [-28,9,-177,13], [-12,4,-179,11], [-19,-7,-170,12], [-32,-17,-170,11],
      // Leave the two channels of the waterfall clear below the spillway.
      [36,19,-136,13], [32,13,-137,13], [36,6,-135,12], [31,-8,-136,13], [36.4,-11,-134,8],
      [62,18,-136,14], [64,12,-135,15], [60.4,-3,-129,8.6], [67,-14,-125,12],
      [-45,-3,-56,12], [-35,-6,-54,13], [-42,-14,-49,14], [-25,-10,-17,9],
      [48,-7,-69,13], [43,-12,-69,10], [37,-10,-36,11], [31,-16,-36,8],
      [-55,16,-149,14], [-62,6,-145,13], [-47,1,-149,16],
      [-16,13,-166,13], [-31,6,-171,11], [-13,-11,-168,7],
      [35,23,-147,12], [41,15,-138,9], [60,10,-138,11],
      [-61,3,-147,14], [-58,-5,-146,11], [-34,-16,-53,9], [-25,-14,-22,7], [40,-1,-68,10], [34,-7,-38,8],
      [-7,-5,-181,9], [-11,-15,-174,10], [-35,3,-176,7],
      [-29,-15,-12,7], [-26,-20,-12,5], [32,-17,-26,7], [27,-23,-33,5],
      [-99,28,-225,24], [-109,20,-225,21], [-92,14,-224,15],
      [113,32,-233,25], [105,23,-233,16], [78,16,-261,18],
    ];
    for (const [x,y,z,w] of ledges) {
      ray.ray.origin.set(x,y,z+28);
      const hit = ray.intersectObjects(terrain,false)[0];
      if (!hit) continue;
      const h = w*this.next(.374,.56), face = hit.point.z;
      const lean = this.next(-11,11), shade = this.next() < .5 ? 0xb7fb9f : 0x8ef5e7;
      this.put('trialsv3bough',x,y-h*.52,face,w,h,w*.47,this.next(-22,22),lean,shade,this.dawn,true);
      for (let i=-1; i<=1; i++) {
        const width = w*this.next(.237,.587);
        const x0 = x + w*(i*.291+this.next(-.082,.083));
        const y0 = y+h*this.next(-.162,.198);
        this.put('treehousebush',x0,y0,face,w*.385,width*.707,width*.831,
          this.next(-120,120),lean+this.next(-15,15),i===0 ? 0xbbf992 : shade,this.dawn,true);
      }
      for (let i=0; i<2; i++) {
        const span = this.next(.23,.57)*w, sag = span*this.next(.317,1.13);
        this.put('junglevine',x+w*this.next(-.21,.21),y+h*.055-sag,face+.096*w,
          span,sag,span*.72,this.next(-14,16),lean+this.next(-13,10),shade,this.dawn,true);
      }
    }
  }

  /** The tapered spires don't have a flat top. Trace the upper profile of
   * the rotated rock and grow smaller stands down each side of the ridge. */
  private capCrags(rock: THREE.BufferGeometry): void {
    const points = rock.getAttribute('position');
    for (const { matrix, summit } of this.groups.get(this.dawn)?.get('trialsv2crownb') ?? []) {
      if (!summit) continue;
      const width = new THREE.Vector3().setFromMatrixColumn(summit,0).length();
      const ledges: THREE.Vector3[] = [], roots: THREE.Vector3[] = [];
      for (let i = 0; i < points.count; i++) {
        if (points.getY(i) < .812) continue;
        ledges.push(new THREE.Vector3().fromBufferAttribute(points,i).applyMatrix4(summit));
      }
      ledges.sort((a,b) => b.y-a.y);
      for (const p of ledges) {
        if (roots.some(q => Math.abs(q.x-p.x) < .127*width && q.y-p.y < .108*width)) continue;
        if (!roots.length) {
          matrix.setPosition(p.x,p.y-.43*matrix.elements[5],p.z);
        } else {
          const w = width*this.next(.172,.291), h = w*this.next(.452,.64);
          const tint = this.next() < .43 ? 0xfff49a : 0x8fefbf;
          this.put('treehousebush',p.x,p.y-h*.334,p.z,w,h,w*.84,
            this.next(-166,174),this.next(-14,14),tint,this.dawn,true);
        }
        roots.push(p);
        if (roots.length === 8) break;
      }
    }
  }

  private async paintSky(): Promise<void> {
    const map = await islandTexture('horizon');
    if (this.dead) { map.dispose(); return; }
    // The low reveal looks well above the painted clouds. Continue the
    // blue to the zenith and put the whole sky behind the farthest island.
    const plane = new THREE.PlaneGeometry(5480,3100);
    map.wrapS = THREE.MirroredRepeatWrapping;
    const pos = plane.getAttribute('position'), uv = plane.getAttribute('uv');
    for(let i=0; i<pos.count; i++) uv.setXY(i, .5+pos.getX(i)/931, .068+pos.getY(i)/316);
    this.sky = new THREE.Mesh(plane,new THREE.MeshBasicMaterial({ map, fog:false, depthWrite:false, transparent:false }));
    // A little salt haze over the most distant mountains.
    this.sky.material.onBeforeCompile = shader => {
      shader.uniforms.windClock = this.clock;
      shader.uniforms.cloudNoise = { value:this.noise };
      // At 16:9 the 931 m painting already spans the lens. Fit it to the wider
      // frustum on phones, including the pull-in just after rotating out of portrait.
      // Keep a fixed span through the fight so stage motion can't pump the skyline.
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vMapUv.x = .5 + (vMapUv.x - .5) * .947;
      `).replace('#include <project_vertex>', `
        #include <project_vertex>
        gl_Position.z = gl_Position.w * .99999;
      `);
      shader.fragmentShader = skyBirds + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        diffuseColor.rgb *= mix(vec3(1.),vec3(.688,.841,.788),smoothstep(.366,.934,vMapUv.y));
        float upper = smoothstep(.817,1.141,vMapUv.y);
        vec3 blue = mix(vec3(.0,.121,.647),vec3(.006,.043,.338),smoothstep(1.,2.93,vMapUv.y));
        diffuseColor.rgb = mix(diffuseColor.rgb,cirrus(vMapUv,blue),upper);
        float veil = 1. - smoothstep(.076,.504,vMapUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.211,.711,.875),.536*veil);
        diffuseColor.rgb = mix(vec3(.264,.763,.86),diffuseColor.rgb,smoothstep(.073,.108,vMapUv.y));
        float wing = terns((vMapUv-vec2(.5,.068))*vec2(931.,316.));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.04,.988,.891),.917*wing);
      `);
    };
    this.sky.name = 'Trade wind sky';
    this.sky.position.set(0, SEA, -1040);
    this.sky.renderOrder = 20;
    this.sky.frustumCulled = false;
    this.dawn.add(this.sky);
  }

  private async build(world: THREE.Group): Promise<void> {
    const kinds = new Set([...this.groups.values()].flatMap(group => [...group.keys()]));
    kinds.add('trialsv3bough');
    const models = new Map<JungleAssetKind, Template>();
    try {
      await Promise.all([...kinds].map(async kind => models.set(kind, await this.templates.load(kind))));
    } catch (error) {
      // Changing levels releases the template leases and cancels queued downloads.
      if (this.dead) return;
      throw error;
    }
    if (this.dead) return;
    // The highest rock beneath the seed, not the extent of its bounding box, holds
    // the roots. Cast once at load. Only scenery is consulted, never the playable level.
    const terrain: THREE.Mesh[] = [];
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    for (const kind of rocks) {
      const items = this.groups.get(this.dawn)?.get(kind);
      if (!items) continue;
      for (const item of items) {
        const stone = new THREE.Mesh(models.get(kind)!.geometry,material);
        stone.matrixWorld.copy(item.matrix);
        terrain.push(stone);
      }
    }
    this.drape(terrain);
    this.capCrags(models.get('ancientcanyonrock')!.geometry);
    const ray = new THREE.Raycaster();
    ray.ray.direction.set(0,-1,0);
    const root = (kind: JungleAssetKind, item: Placement): boolean => {
      const e = item.matrix.elements;
      // Clear the centre of the river and the steps up the shrine.
      if (e[14] < -123 && e[14] > -179 && (Math.abs(e[12]-51) < 10 || Math.abs(e[12]+61) < 7)) return false;
      ray.ray.origin.set(e[12],e[13]+12,e[14]);
      const highest = ray.intersectObjects(terrain,false)[0]?.point.y;
      if (highest === undefined || highest < Math.max(SEA + 1, e[13] - 11)) return false;
      e[13] = highest - e[5]*(kind === 'crowntropicalpalm' ? .092 : kind === 'trialsv2crownb' ? .34 : .209);
      return true;
    };
    // Set each flame on the actual cap of its carved pier. The piers lean
    // independently and the two by the landing are hidden until the fall.
    const pier = new THREE.Mesh(models.get('ancienttikipier')!.geometry,material);
    for (const [parent,group] of this.groups) for (const item of group.get('ancienttikipier') ?? []) {
      pier.matrixWorld.copy(item.matrix);
      ray.ray.origin.set(0,1,0).applyMatrix4(item.matrix).y += 4;
      const top = ray.intersectObject(pier,false)[0];
      if (!top) continue;
      const s = new THREE.Vector3().setFromMatrixScale(item.matrix).x;
      const fire = new ProceduralFire('torch',128+19*this.fires.length);
      fire.scale.setScalar(s*.326);
      fire.position.copy(top.point).y -= s*.036;
      parent.add(fire);
      this.fires.push(fire);
    }
    const projection = new THREE.Matrix4(), view = new THREE.Frustum();
    for (const [parent,group] of this.groups) for (const [kind, entries] of group) {
      const source = models.get(kind)!;
      const items = parent === this.dawn && foliage.has(kind)
        ? entries.filter(entry => entry.attached || root(kind,entry)) : entries;
      if (!items.length) continue;
      let mat = this.surfaces.get(kind);
      if (!mat) {
        mat = this.surface(kind,source);
        this.surfaces.set(kind,mat);
      }
      const geometry = kind === 'crowntropicalpalm'
        ? (this.fronds ??= palmFronds(source.geometry)) : source.geometry;
      const mesh = new THREE.InstancedMesh(geometry,mat,items.length);
      mesh.name = `Island · ${kind}`;
      mesh.userData.noShadow = true;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      // Order the fixed scenery by its approximate angle above the lagoon.
      // Both cameras can skip the high canopy, particularly the reflection.
      // Keep clearance for the largest gust and palm bend.
      const placed = items.map(item => {
        const box = geometry.boundingBox!.clone().applyMatrix4(item.matrix);
        const crown = kind === 'crowntropicalpalm';
        box.expandByScalar(crown ? item.matrix.getMaxScaleOnAxis()*.23 : foliage.has(kind) ? 2.1 : .13);
        const slope = (box.min.y-2*SEA+14)/(73-box.min.z);
        return { item, box, slope };
      });
      if (parent === this.dawn) placed.sort((a,b) => a.slope-b.slope);
      placed.forEach(({ item }, i) => {
        mesh.setMatrixAt(i,item.matrix);
        mesh.setColorAt(i,item.tint);
      });
      mesh.computeBoundingSphere();
      // Shorten just this draw, only over a contiguous run of fully
      // out-of-frame instances. Never change a buffer or the sun's view.
      const bounds = placed.map(p => p.box);
      mesh.onBeforeRender = (renderer, _scene, camera) => {
        this.sun.expose(renderer,this.dawn);
        projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
        view.setFromProjectionMatrix(projection);
        let count = bounds.length;
        while (count && !view.intersectsBox(bounds[count-1])) count--;
        mesh.count = count;
      };
      mesh.onAfterRender = () => { mesh.count = bounds.length; };
      parent.add(mesh);
      this.scenery.push(mesh);
    }
    this.water = new LukeLagoon(world, this.dawn, this.falls, this.clock, terrain, this.sun, this.noise!, this.waterline);
    material.dispose();
    this.groups.clear();
  }

  private surface(kind: JungleAssetKind, source: Template): THREE.ShaderMaterial {
    const leaf = foliage.has(kind);
    return new THREE.ShaderMaterial({
      name: 'Luke · tropical sunlight',
      uniforms: { ...this.sun.uniforms, clock: this.clock, flutter: this.flutter, draft: this.draft, weathering: {value:this.noise}, atlas: { value: source.map }, foliage: {value: leaf ? 1 : 0},
        breeze: { value: leaf && JUNGLE_ASSETS[kind].wind ? (kind==='crowntropicalpalm' ? .022:.043) : 0 },
        rockDetail: {value:source.normalMap}, stone: { value: rocks.has(kind) ? 1 : 0 } },
      defines: {
        ...(!source.map ? { VINE: 1 } : source.normalMap ? { DETAIL:1 } : {}),
        ...(kind === 'crowntropicalpalm' ? { PALM: 1 } : {}),
        ...(kind === 'sunnyhibiscus' || kind === 'bayvine' ? { BLOOM: 1 } : {}),
      },
      vertexColors: !source.map, side: leaf ? THREE.DoubleSide : THREE.FrontSide,
      // Coverage punches the fine splits into the frond. Keep the covered
      // samples opaque when resolving into a canvas with an alpha channel,
      // otherwise each blade cuts pale pinholes in the finished picture.
      ...(kind === 'crowntropicalpalm' ? {
        alphaToCoverage: true, blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
        blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      } : {}),
      vertexShader: islandVertex, fragmentShader: islandFragment,
    });
  }

  update(time: number, defeatTime: number): void {
    this.clock.value = time;
    this.flutter.value = this.leaves?.update(time) ?? 0;
    this.water?.splashdown(defeatTime);
    const air = defeatTime - SPLASH_AT;
    this.draft.value.set(backwash(air+.043),backwash(air-.144));
    for (const fire of this.fires) if (fire.parent?.visible) {
      if (fire.parent === this.waterline.shelf) {
        const side = Math.sign(fire.position.x);
        const t = air + (side < 0 ? .162 : .012);
        const gust = backwash(t);
        fire.rotation.z = -1.248*side*gust;
        fire.scale.y = fire.scale.x*(1-.68*backwash(t-.097));
      }
      fire.update(time);
    }
  }

  dispose(): void {
    this.dead = true;
    this.water?.dispose();
    for (const fire of this.fires) fire.dispose();
    this.leaves?.dispose();
    this.noise?.dispose();
    this.sun.dispose();
    this.rope?.geometry.dispose();
    this.rope?.material.dispose();
    this.dawn.removeFromParent();
    for(const mesh of this.scenery) { mesh.removeFromParent(); mesh.dispose(); }
    for(const mat of this.surfaces.values()) mat.dispose();
    this.sky?.geometry.dispose();
    this.sky?.material.map?.dispose();
    this.sky?.material.dispose();
    this.fronds?.dispose();
    this.templates.dispose();
  }
}

/** The Meshy crown has a shared colour atlas, cut into hundreds of tiny UV
 * islands. Trace the midribs in the sculpt's original coordinates instead,
 * so the splits on a blade line up across its seams and on its underside. */
function palmFronds(source: THREE.BufferGeometry): THREE.BufferGeometry {
  // Tip relative to the crown, height at midspan and lateral bow.
  const tips = [
    [-.305,-.009,-.07,.136,-.00396],[-.177,.075,-.274,.113,-.00088],[.337,.024,-.005,.121,-.00132],
    [.144,.062,.279,.098,-.00352],[-.204,.119,.19,.111,-.00088],[.126,.238,-.155,.083,.00264],
    [.055,.0,-.295,.103,-.00528],[.197,.088,-.229,.129,.00176],
    [-.062,-.14,.29,.098,.00132],[-.236,-.205,.081,.117,-.00484],[.247,-.211,.111,.134,.00352],
    [.158,-.199,-.15,.106,-.00088],[-.088,-.209,-.152,.117,.00044],[.111,-.234,.089,.101,-.00044],
  ];
  const geometry = source.clone();
  const pos = geometry.getAttribute('position');
  const ribs = new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
  const curves = tips.flatMap(([dx,dy,dz,lift,bow],i) => {
    const r = Math.hypot(dx,dz);
    return Array.from({ length:25 }, (_,j) => {
      const t = j/24;
      const offset = bow * THREE.MathUtils.smoothstep(t,.21,.574);
      return { x:t*dx, y:t*(dy+4.*lift*(1.-t)), z:t*dz, a:dz/r, b:-dx/r, t, i, offset };
    });
  });
  for(let i=0; i<pos.count; i++) {
    const x = pos.getX(i)*.64145+.01587, y = pos.getY(i)-.747, z = pos.getZ(i)*.59319+.00051;
    if (y < -.26 || Math.hypot(x,z) < .068) continue;
    let best = .103*.103;
    for(const v of curves) {
      const d = (x-v.x)**2 + (y-v.y)**2 + (z-v.z)**2;
      if (d >= best) continue;
      ribs.setXYZ(i,v.t,(x*v.a+z*v.b-v.offset)/.057,v.i+1);
      best = d;
    }
  }
  geometry.setAttribute('aMidrib',ribs);
  return geometry;
}

// Distant terns. Like the coast on the title screen each silhouette has
// a flapping stroke, a gliding stroke and a slower independent bank.
const skyBirds = /* glsl */`
  uniform float windClock;
  uniform sampler2D cloudNoise;
  // Carry the high wisps in the painted sky through the low-angle
  // shots. Shear the fibres under a much slower bank of cirrus.
  vec3 cirrus(vec2 uv, vec3 blue) {
    if (uv.y < .81) return blue;
    vec2 sky = uv-vec2(.5+.00092*windClock,0.);
    vec4 bank = texture2D(cloudNoise,sky*vec2(.423,.182));
    vec2 p = vec2(sky.x,uv.y-.561*sky.x+.17*bank.r+.014*bank.g);
    vec4 mass = texture2D(cloudNoise,p*vec2(.664,.841));
    vec4 wisp = texture2D(cloudNoise,p*vec2(.631,1.867)+vec2(.00043*windClock,.051*mass.r));
    float fibre = dot(wisp,vec4(.38,.31,.217,.093));
    float veil = dot(mass,vec4(.45,.33,.17,.05));
    float crest = .17*bank.g+.31*bank.r+.36*veil+.16*fibre;
    float streak = smoothstep(.517,.817,crest+.21*(fibre-.5));
    vec2 sun = uv-vec2(-.27,1.31);
    float light = exp(-2.8*dot(sun,sun));
    return blue+light*vec3(.027,.097,.103)+streak*(.035+.104*fibre)*vec3(.571,.919,.801);
  }
  float tern(vec2 p, float span, float phase, float pixel) {
    p /= span;
    float beat = windClock*(6.36+.52*sin(phase))+phase;
    float flap = sin(beat)*smoothstep(-.41,.63,sin(beat*.124));
    float x = abs(p.x);
    float arc = .343*sin(3.12*x)+(.133+.429*flap)*x+.217*p.x*sin(.19*beat);
    float feather = abs(p.y-arc) - (.041+.116*(1.-x));
    float d = min(length(p*vec2(1.,.89))-.132,max(feather,x-1.));
    return 1.-smoothstep(-pixel/span,pixel/span,d);
  }
  float terns(vec2 uv) {
    float pixel = max(.1,.536*fwidth(uv.x));
    float lane = (uv.x - windClock*10.4+202.)/374.;
    float id = floor(lane);
    vec2 p = vec2((fract(lane)-.5)*374.,uv.y-121.-13.*cos(id*1.67+.14*windClock));
    if (abs(p.x)>48. || abs(p.y)>25.) return 0.;
    float dy = 4.*sin(windClock*.578+id*.916);
    return tern(p,3.61,id*6.37,pixel)
      + tern(p-vec2(9.,6.+dy),3.,id*8.4+1.61,pixel)
      + tern(p-vec2(-13.,3.-dy),2.647,id*11.+3.18,pixel)
      + tern(p-vec2(-23.,-4.-.7*dy),2.142,id*7.73+5.32,pixel);
  }
`;

const islandVertex = /* glsl */`
  attribute float aJungleAO, aJungleFlex;
  uniform float clock, breeze;
  #ifdef PALM
    attribute vec3 aMidrib;
    varying vec3 blade;
  #endif
  uniform float flutter;
  uniform vec2 draft;
  varying vec3 point, tint, facing, rest;
  varying vec2 st;
  varying float elevation;
  void main() {
    st = uv;
    tint = instanceColor * aJungleAO;
    #ifdef VINE
      tint *= color.rgb;
    #endif
    elevation = position.y;
    mat3 basis = mat3(instanceMatrix);
    vec3 lengths = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    facing = normalize(basis * (normal / lengths));
    point = (instanceMatrix*vec4(position,1.)).xyz;
    rest = point;
    float gust = dot(point,vec3(.213,.117,.156)) - clock * 1.56;
    float weight = min(sqrt(lengths.y),22.) * aJungleFlex * breeze;
    point.x += weight*(sin(gust)*.78 + sin(gust*2.13 - .4*clock)*.22);
    point.y += weight*.33*cos(gust*1.69);
    // A second, delayed movement in the broad leaves at his feet.
    vec3 root = instanceMatrix[3].xyz;
    if (root.z > 1. && root.y < -16. && abs(root.x) < 27.) {
      float air = (root.x < 0. ? draft.x : draft.y)*aJungleFlex;
      point.xyz += vec3(.46*sign(root.x),-.433,.665)*air;
    }
    #ifdef VINE
      if (point.z>2.5 && point.y>-6.) {
        point.y -= flutter*aJungleFlex*.401;
        point.x += flutter*aJungleFlex*point.x*.027;
      }
    #endif
    #ifdef PALM
      float phase = dot(instanceMatrix[3].xz,vec2(.172,.617));
      blade = vec3(aMidrib.xy,aMidrib.z*1.87+phase);
      // The trunk bends into the prevailing wind. A longer frond folds
      // under its own weight before the last third catches a gust.
      float size = sqrt(lengths.y);
      float bend = smoothstep(.08,.73,elevation);
      point.xz += size*bend*vec2(.067*sin(phase),.042*cos(phase*2.17));
      float tip = smoothstep(.38,1.,blade.x);
      float twist = .017*clamp(blade.y,-1.,1.)*sin(blade.z*2.137);
      float sag = .065*sin(blade.z)-.026+.014*cos(phase*2.617);
      point.y += size*tip*(sag+twist+.012*cos(gust*1.62+blade.z));
      point.xz += size*tip*vec2(.025*sin(blade.z*1.23),.019*cos(blade.z));
      facing = normalize(facing+tip*vec3(.136*sin(blade.z),.037,twist*6.));
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(point,1.);
  }
`;

const islandFragment = /* glsl */`
  ${sunlight}
  uniform sampler2D atlas, rockDetail, weathering;
  uniform float foliage, stone;
  #ifdef PALM
    varying vec3 blade;
  #endif
  varying vec3 point, tint, facing, rest;
  varying vec2 st;
  varying float elevation;
  void main() {
    float coverage = 1.;
    #ifdef VINE
      vec4 sampleColor = vec4(1.);
    #else
      vec4 sampleColor = texture2D(atlas,st);
    #endif
    // Let the water clip the real rock facets. Clamping all submerged
    // vertices to one height would leave a coplanar cap on the lagoon.
    if (stone > .5 && point.y < -28.) discard;
    #ifdef PALM
      float wing = abs(blade.y);
      float fan = smoothstep(.216,.506,blade.x);
      float count = 10.48+1.47*sin(blade.z*.63);
      float sweep = .791+.351*smoothstep(.41,.98,blade.x);
      float tooth = blade.x*count - wing*sweep + .114*sin(blade.z+blade.x*14.) + .17*sign(blade.y);
      float notch = .5-abs(fract(tooth)-.5);
      float interval = floor(tooth+.5)*3.621+blade.z;
      float depth = .428+.194*cos(interval);
      float missing = smoothstep(.69,.963,sin(interval*.635-3.1));
      float split = min(.22+.117*missing,(min(wing,1.1)-depth)*(.391+.29*missing));
      float aa = clamp(.52*fwidth(tooth),.012,.21);
      // Leave the rib unbroken. Shorten the free ends towards the tip
      // and let each open split turn into a curved, tapering lobe.
      float rib = floor(tooth)*2.793+blade.z*1.56;
      float reach = 1.084+.089*cos(rib)+.063*sin(rib*1.475);
      float tip = smoothstep(.81,1.067,blade.x);
      float gap = .58-notch;
      float edge = wing + 1.146*gap*gap;
      float feather = 1.-smoothstep(reach-.096,reach+.064,edge);
      feather *= 1.-smoothstep(.836,.989,wing+tip*.798);
      float bladeMask = feather*smoothstep(split-aa,split+aa,notch);
      coverage = mix(1.,bladeMask,fan*smoothstep(.121,.364,wing));
      if (coverage < .21) discard;
      sampleColor.rgb *= (1.043+.112*sin(blade.z)+.053*cos(tooth*6.2832)) *
        mix(vec3(.873,.981,.899),vec3(1.083,1.052,.901),.5+.5*sin(blade.z));
    #endif
    vec3 n = normalize(facing) * (gl_FrontFacing ? 1. : -1.);
    vec3 baseNormal = n;
    #ifdef DETAIL
      // Mapped in the same islands' space as the light. Texture derivatives
      // keep the striae in broad palm leaves visible as the wind bends them.
      vec3 d = texture2D(rockDetail,st).xyz*2.-1.;
      vec2 u = dFdx(st), v = dFdy(st);
      vec3 x = cross(dFdy(point),n), y = cross(n,dFdx(point));
      vec3 tangent = x*u.x + y*v.x, bitangent = x*u.y + y*v.y;
      float len = max(dot(tangent,tangent),dot(bitangent,bitangent));
      float bump = .217+.268*stone-.039*foliage;
      n = normalize(n+bump*(tangent*d.x+bitangent*d.y)*inversesqrt(max(.00000000001,len)));
    #endif
    vec3 sun = normalize(vec3(-.686,.774,.498));
    float diffuse = dot(n,sun);
    float sunlit = rest.z < -7. ? sunAt(rest,baseNormal) : 1.;
    float soft = smoothstep(-.29,.87,diffuse) * (.071+.929*sunlit);
    float height = smoothstep(.036,1.,elevation);
    float weather = dot(sin(point*.46),vec3(.5,.2,.3));
    vec3 c = sampleColor.rgb * tint;
    vec3 sky = mix(vec3(.181,.145,.179),vec3(.511,.643,.821),.5+.5*n.y);
    vec3 light = sky * (.79+.21*sunlit) + vec3(1.443,1.187,.717)*soft;
    if (foliage>.5) {
      float fresh = smoothstep(-.012,.053,c.g-c.r*.76);
      vec3 back = vec3(.142,.198,.039)*pow(max(0.,-diffuse),2.)*height*(.34+.66*sunlit);
      c *= mix(vec3(.813,.821,.729),vec3(.786,1.058,.938),fresh);
      c = c * light + (back + .054*soft*vec3(1.,.698,.123))*fresh;
      c *= mix(vec3(.121,.206,.197), vec3(1.092,1.162,.981),smoothstep(.14,.93,elevation+.092*weather));
      c *= mix(vec3(1.),vec3(.667,1.014,.814),fresh);
      c += fresh*vec3(.072,.038,.019)*pow(soft,8.)*height;
      c = c / (1. + max(vec3(0.),c-.542)*.674);
      vec4 dapples = texture2D(weathering,(rest.xy+rest.z*vec2(.769,.337))*.027);
      float mottled = dot(dapples,vec4(.41,.28,.19,.12));
      // Amber backlight through the upper leaves and blue bounce from the lagoon.
      vec3 transmitted = vec3(.353,.428,.081)*height*height*height;
      c += fresh*transmitted*pow(max(.0,-diffuse),2.)*(.029+.713*sunlit);
      c *= .699+.676*mottled;
      c += fresh*vec3(.005,.034,.037)*max(.0,-n.y);
      #ifdef PALM
        c *= mix(vec3(.486,.668,.574),vec3(1.531,1.327,.791),smoothstep(.09,.76,blade.x));
        c += vec3(.088,.136,.008)*smoothstep(.363,.971,wing)*fresh*sunlit;
      #endif
      c += vec3(.001,.011,.021)*fresh;
      #ifdef BLOOM
        float red = smoothstep(.026,.36,sampleColor.r - sampleColor.g);
        c = mix(c,c*vec3(1.36,1.26,1.08)+vec3(.348,.032,.014),red);
      #endif
    } else {
      c *= light * mix(.796,1.026,height);
      if(stone>.5) {
        // Wind-borne salt, warm seams in the escarpment, and broken moss
        // on the upper side of ledges. Locked in space, including in the water.
        vec2 chart = point.xy+point.z*vec2(.702,.196);
        vec4 grain = texture2D(weathering,chart*vec2(.017,.036));
        vec4 veins = texture2D(weathering,chart*.0067+grain.r*.026);
        float mineral = dot(grain,vec4(.33,.37,.21,.09));
        float damp = dot(veins,vec4(.39,.25,.21,.15))+.59*(mineral-.5);
        float ledge = n.y*.416 + weather*.036 + .17*height;
        float moss = smoothstep(.644,.957,damp+ledge)*smoothstep(.126,.642,elevation);
        vec3 rock = c * vec3(.913,1.033,1.109) * (.732+.561*mineral);
        rock += sunlit*soft*max(.0,veins.r-.58)*vec3(.332,.182,.052);
        vec3 mat = mix(vec3(.007,.056,.034),vec3(.201,.336,.029),sunlit*max(.0,n.y));
        c = mix(rock,mat*(.52+mineral*1.29),moss*.831);
        // Broken vertical seams and runoff across the sedimentary layers.
        // Run the wet edge of the channel down behind the falling sheets.
        vec2 seep = vec2((point.x+.447*point.z)*.032,point.y*.0057);
        vec4 groove = texture2D(weathering,seep+.0062*grain.rg+.024*veins.rg);
        float striation = groove.r*.63+groove.g*.24+grain.g*.13;
        float vertical = (1.-smoothstep(.24,.81,abs(n.y)))*smoothstep(.154,.56,damp);
        float seam = 1.-smoothstep(.004,.059,abs(striation-.253));
        c *= 1.-vertical*(.218*seam+.238*(.774-striation));
        float channel = length((point.xz-vec2(50.,-131.))*vec2(.082,.066));
        float wetRock = 1.-smoothstep(.398,1.312,channel+.359*(striation-.5));
        wetRock *= 1.-smoothstep(17.,24.,point.y);
        c *= mix(vec3(1.),vec3(.236,.469,.536),wetRock);
        c += wetRock*vec3(.073,.134,.12)*smoothstep(.543,.883,groove.g)*sunlit;
        c *= mix(vec3(.196,.315,.481),vec3(.997,1.,.956),smoothstep(.066,.985,elevation+.133*weather));
        c += vec3(.0,.017,.033);
        c = mix(c, vec3(.017,.067,.051), smoothstep(.793,1.,elevation+weather*.082)*.47);
      }
    }
    float sea = 1. - smoothstep(0.,10.,point.y - ${SEA.toFixed(1)});
    float far = max(0.,-point.z);
    float veil = (1.-exp(-.00253*far))*(.684+.33*(1.-height));
    float scatter = clamp(veil+sea*.209,0.,.93);
    vec3 air = mix(vec3(.017,.231,.344),vec3(.202,.631,.794),smoothstep(86.,358.,far));
    c = mix(c,air,scatter);
    float diagonal = rest.x+.779*rest.y+.15*rest.z;
    float rays = pow(max(0.,sin(diagonal*.087+3.83)*.669+.316*sin(diagonal*.214)),4.);
    c += vec3(.17,.106,.037)*rays*smoothstep(62.,218.,far)*(.375+.625*height);
    float west = smoothstep(22.,159.,-point.x)*height*height*(.22+.78*sunlit);
    c += vec3(.158,.078,.021)*west*(1.-.64*smoothstep(179.,317.,far));
    gl_FragColor = vec4(c,coverage);
    #include <colorspace_fragment>
  }
`;

/** A few leaves break off the vines when Luke flings the pipe. Each inherits
 * the velocity of its edge, then flutters independently in the island frame.
 * The trajectory is analytic so pauses and slow-motion impact frames are free. */
class LooseLeaves {
  private readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly stem = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly particles: {
    x: number; y: number; drift: number; spin: number; phase: number;
    size: number; drag: number; loft: number; colour: number;
  }[] = [];
  private start = -Infinity;
  private y = 0;
  private speed = 0;
  private pull = 0;

  constructor(world: THREE.Group, random: (lo: number, hi: number) => number) {
    // A folded blade and its convex midrib pick up light on alternate sides
    // as the leaves roll. Centre the hinge at the base of the broad end.
    const blade = new THREE.BufferGeometry();
    blade.setAttribute('position',new THREE.Float32BufferAttribute([
      0,-.472,0, -.21,-.132,.01, 0,-.149,.11, .21,-.132,.01,
      -.186,.212,-.052, 0,.218,.045, .186,.212,-.052, 0,.554,-.173,
    ],3));
    blade.setIndex([0,2,1,0,3,2,1,2,4,4,2,5,2,3,5,3,6,5,4,5,7,5,6,7]);
    blade.setAttribute('color',new THREE.Float32BufferAttribute([
      .33,.42,.43,.47,.62,.74,1,1,.91,.79,.87,.71,
      .52,.82,.75,1,1,.89,.94,.98,.76,1.,.96,.61,
    ],3));
    const colours = [0xd4e538,0x7abf23,0xb7cf3a,0x41a343,0xffbf32,0x98d137];
    for (let i=0; i<36; i++) {
      const s = i%2 ? 1 : -1;
      const x = (i%5 < 3 ? 12.89 : 7.29)+random(-.69,.72);
      this.particles.push({
        x: s*x, y: random(-3.46,-2.71), drift: s*random(-2.16,4.22),
        spin: random(3.42,8.69)*s, phase: random(-3.14,3.14),
        size: random(.359,1.139), drag: random(.16,.378), loft: random(.573,1.033),
        colour: colours[i%colours.length],
      });
    }
    this.mesh = new THREE.InstancedMesh(blade,new THREE.MeshBasicMaterial({
      vertexColors:true, side:THREE.DoubleSide, toneMapped:false,
    }),this.particles.length);
    this.mesh.name = 'Temple vine · falling leaves';
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.userData.noShadow = true;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    world.add(this.mesh);
  }

  release(time: number, height: number, speed: number, gravity: number): void {
    this.start = time;
    this.y = height;
    this.speed = speed;
    this.pull = gravity;
  }

  clear(): void { this.start = -Infinity; this.mesh.visible = false; }

  update(now: number): number {
    const t = now-this.start;
    if (t < 0 || t > 3.12) { this.mesh.visible = false; return 0; }
    this.mesh.visible = true;
    const w = this.stem;
    for (const [i,p] of this.particles.entries()) {
      const flutter = p.spin*t + p.phase;
      const terminal = this.pull*p.loft/p.drag;
      const fall = (1-Math.exp(-p.drag*t))/p.drag;
      const rise = (this.speed+2.48+p.spin*.393+terminal)*fall - terminal*t;
      // The gust carries the leaf first. Its blade then rocks
      // around its stem, turning edge-on just once per half roll.
      const spread = .983*(1-Math.exp(-t*4.84));
      const sweep = Math.sin(flutter*.786+p.phase);
      w.position.set(p.x+p.drift*fall+Math.sin(flutter)*spread,
        this.y+p.y+rise+.37*Math.cos(flutter)*spread,3.11+(1.88+1.364*Math.sin(p.phase))*t+.317*sweep*spread);
      w.rotation.set(.745*sweep,p.phase+.372*flutter+.317*Math.sin(flutter),
        p.phase+.567*flutter+.392*sweep,'ZXY');
      w.scale.setScalar(p.size*THREE.MathUtils.smoothstep(t,0,.106)*(1-THREE.MathUtils.smoothstep(t,2.51,3.12)));
      w.updateMatrix();
      this.mesh.setMatrixAt(i,w.matrix);
      // The warmer top and the cooler underside trade places with
      // the actual roll. A grazing silhouette still transmits light.
      const normal = w.matrix.elements;
      const facing = (normal[10]*.48+normal[9]*.712-normal[8]*.512)/p.size;
      const light = .796+.231*facing+.147*Math.abs(facing);
      this.mesh.setColorAt(i,this.tint.setHex(p.colour).multiplyScalar(light));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    return Math.sin(t*9.8)*Math.exp(-t*2.8);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
