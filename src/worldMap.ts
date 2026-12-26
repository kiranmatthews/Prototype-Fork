import * as THREE from "three";
import {
  CAMPAIGN_ISLANDS,
  CAMPAIGN_ISLAND_SLOTS,
  CAMPAIGN_LEVELS,
  CAMPAIGN_MAP_HUBS,
  campaignMapPointIndex,
  CAMPAIGN_START_LEVEL_KEY,
  CAMPAIGN_MAP_EDGES,
  CAMPAIGN_MAP_ROUTES,
  campaignLevelByKey,
  type CampaignLevelProgress,
  type CampaignMapDirection,
  type CampaignMapEdgeDefinition,
  type CampaignMapTravelStyle,
  type CampaignLevelDefinition,
  type CampaignIslandId,
} from "./campaign";
import { CoastWater } from "./water";
import { SURF_GLSL } from './coastalSurf';
import { createUnitySandMaterial, applyUnitySandMetricUvs } from "./unitySandMaterial";
import { createIslandShoreFoam, type IslandShoreFoam } from "./islandShoreFoam";
import { createMapOceanDefaults } from "./mapOceanPreset";
import { MAP_OUTLINE_BASE_WIDTH_METRES } from "./mapIslandOutline";
import { oceanTuning } from "./oceanTuning";
import { JungleAssetKit } from "./jungleAssets";
import { sceneryTerrainSupports, sceneryWorldPoint, MAP_SCENERY_LAYOUTS, MapScenery } from './mapDioramas';
import { MapSkySanctuary, shapeCloudIslandCore } from './mapSkySanctuary';
import { MAP_LANDSCAPES, mapReliefHeight } from "./mapTopography";
import { accelerateGroundMeshes, disposeGroundAcceleration, type GroundAcceleration } from "./groundAcceleration";
import { loadSceneryTexture, sceneryLoadsHeld } from "./sceneryLoadHold";
import { TITLE } from "./title/sequence";

export interface CampaignMapPose {
  position: THREE.Vector3;
  heading: THREE.Vector3;
}

export interface CampaignMapTravelSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  style: CampaignMapTravelStyle;
  duration: number;
}

interface MapNodeVisual {
  key: string;
  position: THREE.Vector3;
  padMaterial: THREE.MeshStandardMaterial;
  rimMaterial: THREE.MeshStandardMaterial;
  ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  beacon: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  cleared: boolean;
  unlocked: boolean;
  unlockReveal: number;
}

interface MapPath {
  definition: CampaignMapEdgeDefinition;
  curve: THREE.Curve<THREE.Vector3>;
  length: number;
}

interface MapEdgeVisual extends MapPath {
  route: CampaignMapEdgeDefinition;
  bedMaterial: THREE.MeshStandardMaterial;
  glowMaterial: THREE.MeshStandardMaterial;
  railMaterial: THREE.MeshStandardMaterial | null;
  supportMaterial: THREE.MeshStandardMaterial | null;
  unlocked: boolean;
}


export interface CampaignWorldMapBuild {
  runtime: CampaignWorldMapRuntime;
  water: CoastWater;
  groundMeshes: THREE.Mesh[];
}

const MAP_FORWARD = new THREE.Vector3(0, 0, -1);
const MAP_SEA_LEVEL = -1.15;
const MAP_COAST_SEGMENTS = 128;
const MAP_HUB_SCALE = 0.7;
const hubRadius = (level?: CampaignLevelDefinition | null): number =>
  (level?.boss || level?.largeHub ? 2.9 : 2.35) * MAP_HUB_SCALE;

function seeded(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function stableSeed(value: string): number {
  let seed = 0x811c9dc5;
  for (let index = 0; index < value.length; index++)
    seed = Math.imul(seed ^ value.charCodeAt(index), 0x01000193);
  return seed >>> 0;
}

function mixColor(a: number, b: number, t: number): THREE.Color {
  return new THREE.Color(a).lerp(new THREE.Color(b), t);
}

function organicIslandOutline(segments: number, seed: number): number[] {
  const random = seeded(seed ^ 0x6ac690c5);
  const phaseA = random() * Math.PI * 2;
  const phaseB = random() * Math.PI * 2;
  let noise = Array.from({ length: segments }, () => random() - 0.5);
  for (let pass = 0; pass < 3; pass++)
    noise = noise.map((value, index) =>
      value * 0.42 +
      noise[(index + segments - 1) % segments] * 0.29 +
      noise[(index + 1) % segments] * 0.29,
    );
  return noise.map((value, index) => {
    const angle = (index / segments) * Math.PI * 2;
    return 1 +
      Math.sin(angle + phaseA) * 0.105 +
      Math.cos(angle * 2 - phaseB) * 0.075 +
      Math.sin(angle * 4 + phaseB * 0.7) * 0.035 +
      value * 0.075;
  });
}

function islandGeometry(
  radiusX: number,
  radiusZ: number,
  seed: number,
  supports: readonly THREE.Vector3[] = [],
  landscape?: {id:CampaignIslandId;x:number;z:number;routes:readonly THREE.Vector3[]},
): THREE.BufferGeometry {
  const segments = landscape ? 256 : MAP_COAST_SEGMENTS;
  const rings = landscape ? 128 : 36;
  const outline = organicIslandOutline(segments, seed);
  const palette = MAP_LANDSCAPES[landscape?.id ?? 'island-1'];
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const sandBlend: number[] = [];
  for (let ring = 0; ring < rings; ring++) {
    const radius = 1.1 * (1 - ring / rings);
    for (let index = 0; index < segments; index++) {
      const angle = (index / segments) * Math.PI * 2;
      const x = Math.cos(angle) * radiusX * radius * outline[index];
      const z = Math.sin(angle) * radiusZ * radius * outline[index];
      const interior = 1 - THREE.MathUtils.smoothstep(radius, 0.72, 0.99);
      let y = radius > 1
        ? -0.36 - Math.pow((radius - 1) / 0.1, 1.35) * 3.1
        : -0.36 + THREE.MathUtils.smoothstep(1 - radius, 0, 0.3) * 1.25;
      const hills = Math.sin(x * 0.17 + 0.7) * Math.cos(z * 0.2 - 1.2) * 0.42 +
        Math.sin(x * 0.34 + z * 0.16) * 0.16;
      y += interior * (hills + 0.35);
      if (landscape) y += interior * mapReliefHeight(x+landscape.x,z+landscape.z,landscape.id);
      const supportInfluence = 1 - THREE.MathUtils.smoothstep(radius, 0.985, 1.075);
      let nearestDistance = Infinity;
      let nearestY = y;
      let supportWeight=0,supportHeight=0;
      for (const support of supports) {
        const distanceSq = (x - support.x) ** 2 + (z - support.z) ** 2;
        if(distanceSq<90.25){const weight=1/(distanceSq+.35);supportWeight+=weight;supportHeight+=(support.y-.38)*weight;}
        if (distanceSq < nearestDistance) {
          nearestDistance = distanceSq;
          nearestY = support.y - 0.38;
        }
      }
      if(supportWeight>0)nearestY=THREE.MathUtils.clamp(supportHeight/supportWeight,nearestY-.2,nearestY+.12);
      if (nearestDistance < 90.25)
        y = THREE.MathUtils.lerp(y, nearestY, (1 - THREE.MathUtils.smoothstep(Math.sqrt(nearestDistance), 2.8, 9.5)) * supportInfluence);
      const beachEdge = 0.91 + Math.sin(angle * 3 + 1) * 0.025;
      const coastGrass = 1 - THREE.MathUtils.smoothstep(radius, beachEdge - 0.055, beachEdge + 0.015);
      let trailDistance = Infinity;
      for(const point of landscape?.routes ?? [])
        trailDistance = Math.min(trailDistance, (x-point.x)**2 + (z-point.z)**2);
      const trailGrass = THREE.MathUtils.smoothstep(Math.sqrt(trailDistance), 1.8, 4.6);
      const grass = coastGrass * trailGrass;
      const sand = mixColor(palette.rock, palette.sand, THREE.MathUtils.smoothstep(y, -0.8, 0.25));
      const meadow = mixColor(palette.rock, palette.grass, 0.48 + hills * 0.6);
      const color = sand.lerp(meadow, grass);
      positions.push(x, y, z);
      colors.push(color.r, color.g, color.b);
      sandBlend.push(1 - grass);
    }
  }
  for (let ring = 0; ring < rings - 1; ring++) {
    for (let index = 0; index < segments; index++) {
      const next = (index + 1) % segments;
      const a = ring * segments + index;
      const b = ring * segments + next;
      const c = (ring + 1) * segments + index;
      const d = (ring + 1) * segments + next;
      indices.push(a, c, b, b, c, d);
    }
  }
  const centre = positions.length / 3;
  const lastRing = (rings - 1) * segments;
  let centreY=0;for(let i=0;i<segments;i++)centreY+=positions[(lastRing+i)*3+1]/segments;
  // The centre must use the already graded terrain, not an uncut peak that
  // would turn the final triangle fan into a spike beside a route.
  positions.push(0, centreY, 0);
  const top = new THREE.Color(palette.grass);
  colors.push(top.r, top.g, top.b);
  sandBlend.push(0);
  for (let index = 0; index < segments; index++) {
    indices.push(lastRing + index, centre, lastRing + ((index + 1) % segments));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("aSandBlend", new THREE.Float32BufferAttribute(sandBlend, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData.coastSegments=segments;
  const rockBlend=new Float32Array(geometry.attributes.position.count);
  if(landscape) {
    const normals=geometry.attributes.normal,position=geometry.attributes.position,color=geometry.attributes.color;
    for(let i=0;i<position.count;i++) {
      const y=position.getY(i),steep=1-THREE.MathUtils.smoothstep(normals.getY(i),.48,.82);
      if(y<2.5||steep<.001)continue;
      const stratum=THREE.MathUtils.clamp(.22+y*.013+normals.getX(i)*.08,0,1);
      rockBlend[i]=steep;
      const rock=mixColor(palette.rock,palette.sand,stratum*.45);
      const base=new THREE.Color().fromBufferAttribute(color,i).lerp(rock,steep*.88);
      color.setXYZ(i,base.r,base.g,base.b);
    }
  }
  geometry.setAttribute('aRockBlend',new THREE.BufferAttribute(rockBlend,1));
  geometry.computeBoundingSphere();
  return geometry;
}

function shallowShelfGeometry(
  radiusX: number,
  radiusZ: number,
  seed: number,
): THREE.BufferGeometry {
  const segments = MAP_COAST_SEGMENTS;
  // The exponential depth shader needs a long, gradual bed slope. The old
  // three-metre drop across the outer two rings made a hard turquoise edge.
  const rings = Array.from({length:65},(_,index)=>{
    const radius=THREE.MathUtils.lerp(4,1.01,index/64);
    const offshore=THREE.MathUtils.clamp((radius-1.3)/2.6,0,1);
    // Keep the long colour transition, with enough physical depth for the
    // swell troughs. The former 11 cm overlay was exposed by rolling water.
    const depth=0.35+1.0*THREE.MathUtils.smoothstep(radius,1.01,1.3)+6.8*Math.pow(offshore,2.05);
    const color=mixColor(0xf8dfa1,0x529da2,THREE.MathUtils.smoothstep(radius,1.15,2.4))
      .lerp(new THREE.Color(0x254e69),THREE.MathUtils.smoothstep(radius,2.2,4));
    return {radius,y:-depth,color};
  });
  const outline = organicIslandOutline(segments, seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring < rings.length; ring++) {
    const band = rings[ring];
    const color = band.color;
    for (let index = 0; index < segments; index++) {
      const angle = (index / segments) * Math.PI * 2;
      const radius = band.radius * outline[index];
      const x = Math.cos(angle) * radiusX * radius;
      const z = Math.sin(angle) * radiusZ * radius;
      positions.push(x, band.y, z);
      colors.push(color.r, color.g, color.b);
      uvs.push(x / 12, z / 12);
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let index = 0; index < segments; index++) {
      const next = (index + 1) % segments;
      const a = ring * segments + index;
      const b = ring * segments + next;
      const c = (ring + 1) * segments + index;
      const d = (ring + 1) * segments + next;
      indices.push(a, c, b, b, c, d);
    }
  }
  const centre = positions.length / 3;
  positions.push(0, -0.35, 0);
  const centreColor = new THREE.Color(0xf9e5ad);
  colors.push(centreColor.r, centreColor.g, centreColor.b);
  uvs.push(0, 0);
  const innerRing = (rings.length - 1) * segments;
  for (let index = 0; index < segments; index++)
    indices.push(innerRing + index, centre, innerRing + ((index + 1) % segments));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Derive every coast sample from the rendered terrain's sea-level crossing. */
function bindBeachCoordinates(
  geometry: THREE.BufferGeometry,
  localSeaLevel: number,
  worldX: number,
  worldZ: number,
): THREE.Vector3[] {
  const positions=geometry.getAttribute("position");
  const segments=geometry.userData.coastSegments??MAP_COAST_SEGMENTS;
  const rows=(positions.count-1)/segments;
  const coast:THREE.Vector3[]=[];
  for(let column=0;column<segments;column++){
    let below=new THREE.Vector3().fromBufferAttribute(positions,column);
    for(let row=1;row<rows;row++){
      const above=new THREE.Vector3().fromBufferAttribute(positions,row*segments+column);
      if(above.y>=localSeaLevel){
        const crossing=below.clone().lerp(above,(localSeaLevel-below.y)/(above.y-below.y));
        coast.push(crossing);
        break;
      }
      below=above;
    }
  }
  if(coast.length!==segments)throw new Error("Map island needs a closed submerged perimeter");
  const values=new Float32Array(positions.count*2);
  for(let i=0;i<positions.count;i++){
    const edge=coast[i%segments];
    values[i*2]=Math.hypot(edge.x,edge.z)-Math.hypot(positions.getX(i),positions.getZ(i));
    values[i*2+1]=(positions.getX(i)+worldX)*0.16+(positions.getZ(i)+worldZ)*0.11;
  }
  geometry.setAttribute("aMapBeach",new THREE.BufferAttribute(values,2));
  return coast;
}

/** One upload of the sand and moss maps, shared by the island and sky materials. */
interface MapSandTextures {sand:Map<string,THREE.Texture>;moss:THREE.Texture;ready:Promise<void>;users:number;disposed:boolean;}
function loadMapSandTextures():MapSandTextures {
  let resolveSurface:()=>void, rejectSurface:(error:unknown)=>void;
  const ready=new Promise<void>((resolve,reject)=>{resolveSurface=resolve;rejectSurface=reject;});
  ready.catch(()=>{});
  const textures:MapSandTextures={sand:new Map(),moss:null!,ready,users:0,disposed:false};
  textures.moss=loadSceneryTexture(import.meta.env.BASE_URL+'carlisle-coast/moss-albedo.webp',texture=>{
    if(textures.disposed)texture.dispose();resolveSurface();
  },error=>rejectSurface(error));
  textures.moss.colorSpace=THREE.SRGBColorSpace;textures.moss.wrapS=textures.moss.wrapT=THREE.RepeatWrapping;textures.moss.anisotropy=8;
  return textures;
}

function mapSandMaterial(beachTime:{value:number},water:CoastWater,textures:MapSandTextures,dry=false): {material:THREE.MeshStandardMaterial;ready:Promise<void>} {
  // The map sees its sand from far above, where one 5.4 m repeat covers a
  // few dozen pixels. It reads 512-pixel copies of the beach levels' 2048 maps.
  const owner = createUnitySandMaterial({name:"World map fine sand and pebbles",ownsTextures:false,loadTexture:source=>{
    const url=source.replace(/sand-(color|normal|mask)\.png$/,'map/sand-$1.webp');
    let texture=textures.sand.get(url);
    if(!texture){texture=loadSceneryTexture(url);textures.sand.set(url,texture);}
    return texture;
  }});
  const material = owner.material;
  const moss=textures.moss, ready=textures.ready;
  textures.users++;
  let released=false; // a shared material can be disposed by several owners
  material.addEventListener('dispose',()=>{
    if(released)return;released=true;
    if(--textures.users===0){textures.disposed=true;moss.dispose();}
  });
  material.vertexColors = true;
  material.normalScale.set(0.24, 0.24);
  material.aoMapIntensity = 0.3;
  material.userData.unitySandTileMetres = 2.7;
  material.userData.mapBeachClock = beachTime;
  for (const map of Object.values(owner.maps)) {
    map.anisotropy = 8;
    map.minFilter = THREE.LinearMipmapLinearFilter;
  }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMapBeachTime=water.surfUniforms.time;
    shader.uniforms.uSurf=water.surfUniforms.surf;
    shader.uniforms.uMapGroundMoss={value:moss};shader.uniforms.uMapDry={value:dry?1:0};
    shader.vertexShader='attribute float aRockBlend; varying float vMapRock;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMapRock=aRockBlend;');
    shader.vertexShader = "attribute float aSandBlend;\nattribute vec2 aMapBeach;\nvarying vec2 vMapBeach;\nvarying vec2 vMapBeachWorld;\nvarying float vMapSand;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvMapSand = aSandBlend;\nvMapBeach = aMapBeach;\nvMapBeachWorld=(modelMatrix*vec4(transformed,1.0)).xz;");
    shader.fragmentShader = "uniform sampler2D uMapGroundMoss; uniform float uMapDry;\nvarying float vMapRock;\nuniform float uMapBeachTime;\nvarying vec2 vMapBeach;\nvarying vec2 vMapBeachWorld;\nvarying float vMapSand;\n" + SURF_GLSL + shader.fragmentShader
      .replace("#include <map_fragment>", `
        float mapLapFront = surfRunup(vMapBeachWorld,uMapBeachTime);
        float mapFreshWet = 1.0 - smoothstep(mapLapFront - 0.2, mapLapFront + 0.4, vMapBeach.x);
        float mapDampSand = (1.0 - smoothstep(1.7, 3.6, vMapBeach.x)) * 0.42;
        float mapWetness = max(mapFreshWet, mapDampSand) * vMapSand * (1.0-uMapDry);
        #ifdef USE_MAP
          vec3 sandSample = texture2D(map, vMapUv).rgb;
          float sandDetail = dot(sandSample, vec3(0.2126, 0.7152, 0.0722)) * 1.72;
          diffuseColor.rgb *= mix(vec3(1.0), vec3(clamp(sandDetail, 0.66, 1.36)), vMapSand * 0.88);
        #endif
        vec3 groundMoss=texture2D(uMapGroundMoss,vMapBeachWorld*.16).rgb;
        float groundDetail=clamp(dot(groundMoss,vec3(.2126,.7152,.0722))*4.5,.38,1.42);
        diffuseColor.rgb*=mix(1.0,groundDetail,(1.0-vMapSand)*mix(.66,.48,uMapDry));
        diffuseColor.rgb=mix(diffuseColor.rgb,groundMoss*vec3(1.3,1.6,1.0),uMapDry*(1.0-vMapSand)*.3);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.52, 0.63, 0.68), mapWetness * 0.82);
      `)
      .replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.74, vMapRock);
        roughnessFactor = mix(roughnessFactor, 0.17, mapWetness);
      `)
      .replace("#include <normal_fragment_maps>", `
        vec3 sandBaseNormal = normal;
        #include <normal_fragment_maps>
        normal = normalize(mix(sandBaseNormal, normal, max(.24,vMapSand)));
      `)
      .replace("#include <aomap_fragment>", THREE.ShaderChunk.aomap_fragment.replace(
        "texture2D( aoMap, vAoMapUv ).r",
        "mix(1.0, texture2D( aoMap, vAoMapUv ).g, vMapSand)",
      ));
  };
  material.customProgramCacheKey = () => "world-map-coastal-sand-and-moss-v6";
  return {material,ready};
}


function edgeKey(from: string, to: string): string {
  return from < to ? `${from}|${to}` : `${to}|${from}`;
}

function makeEdgeCurve(
  definition: CampaignMapEdgeDefinition,
  levels: readonly CampaignLevelDefinition[] = CAMPAIGN_LEVELS,
): THREE.CatmullRomCurve3 {
  const from = levels.find((level) => level.progressKey === definition.from)!;
  const to = levels.find((level) => level.progressKey === definition.to)!;
  const a = new THREE.Vector3(...from.mapPosition);
  const b = new THREE.Vector3(...to.mapPosition);
  if (definition.waypoints?.length)
    return new THREE.CatmullRomCurve3(
      [a, ...definition.waypoints.map((point) => new THREE.Vector3(...point)), b],
      false,
      "catmullrom",
      0.42,
    );
  if (from.islandId === to.islandId) {
    const centre=new THREE.Vector3(...CAMPAIGN_ISLANDS.find(island=>island.id===from.islandId)!.centre);
    const midpoint=a.clone().lerp(b,.5), radial=midpoint.clone().sub(centre).setY(0);
    const radius=(Math.hypot(a.x-centre.x,a.z-centre.z)+Math.hypot(b.x-centre.x,b.z-centre.z))*.5;
    if(radial.lengthSq()>1)midpoint.copy(centre).addScaledVector(radial.normalize(),radius);
    midpoint.y=Math.max(a.y,b.y)+.35;
    return new THREE.CatmullRomCurve3([a,midpoint,b],false,'catmullrom',.42);
  }
  const delta = b.clone().sub(a);
  const lateral = new THREE.Vector3(-delta.z, 0, delta.x)
    .normalize()
    .multiplyScalar(Math.min(4, delta.length() * 0.08) * (definition.travel === "boardslide" ? 1 : -0.35));
  const midpoint = a.clone().lerp(b, 0.5).add(lateral);
  midpoint.y = Math.max(a.y, b.y) + (definition.lift ?? 0.45);
  return new THREE.CatmullRomCurve3([a, midpoint, b], false, "catmullrom", 0.42);
}

function pathRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const side = new THREE.Vector3();
  const length = curve.getLength();
  for (let index = 0; index <= segments; index++) {
    const u = index / segments;
    const point = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    side.set(-tangent.z, 0, tangent.x);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    else side.normalize();
    for (const direction of [-1, 1]) {
      positions.push(
        point.x + side.x * width * 0.5 * direction,
        point.y - 0.17,
        point.z + side.z * width * 0.5 * direction,
      );
      uvs.push(direction < 0 ? 0 : 1, u * length / 3);
    }
    if (index < segments) {
      const a = index * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Actual map artwork available to a presentation camera, without route
 * markers, locked islands or riders. The map retains all material leases. */
export interface TitleIsland {
  centre: readonly [number, number, number];
  seaLevel: number;
  roots: readonly THREE.Object3D[];
  planting: JungleAssetKit;
  ready: Promise<unknown>;
}

export class CampaignWorldMapRuntime {
  private elapsed = 0;
  private readonly nodeByKey = new Map<string, MapNodeVisual>();
  private readonly edgeByKey = new Map<string, MapEdgeVisual>();
  private readonly joinedPaths = new Map<string, MapPath>();
  private selectedKey = CAMPAIGN_START_LEVEL_KEY;

  constructor(
    nodes: MapNodeVisual[],
    edges: MapEdgeVisual[],
    readonly shoreline: IslandShoreFoam,
    readonly beachTime:{value:number},
    readonly scenery:JungleAssetKit,
    readonly levelScenery:MapScenery,
    readonly skySanctuary:MapSkySanctuary,
    private readonly landAcceleration:GroundAcceleration,
    readonly titleIsland: TitleIsland,
    private readonly frame?: THREE.Group,
    private readonly surfaceReady:Promise<void>=Promise.resolve(),
  ) {
    surfaceReady.catch(()=>{});
    for (const node of nodes) this.nodeByKey.set(node.key, node);
    for (const edge of edges)
      this.edgeByKey.set(edgeKey(edge.definition.from, edge.definition.to), edge);
    // Reuse the actual authored curves, including any saved map edits. A
    // single progress clock carries the skater over the pad without stopping.
    for (const route of CAMPAIGN_MAP_ROUTES) {
      if (route.segments.length < 2) continue;
      const curve = new THREE.CurvePath<THREE.Vector3>();
      for (const segment of route.segments)
        curve.add(this.edgeByKey.get(edgeKey(segment.from, segment.to))!.curve);
      this.joinedPaths.set(edgeKey(route.from, route.to), {definition:route, curve, length:curve.getLength()});
    }
  }

  keys(): readonly string[] {
    return CAMPAIGN_LEVELS.map((level) => level.progressKey);
  }

  has(key: string): boolean {
    return this.nodeByKey.has(key);
  }

  pose(key: string): CampaignMapPose | null {
    const node = this.nodeByKey.get(key);
    if (!node) return null;
    this.frame?.updateWorldMatrix(true, false);
    return {
      position: this.frame ? node.position.clone().applyMatrix4(this.frame.matrixWorld) : node.position.clone(),
      heading: this.frame ? MAP_FORWARD.clone().transformDirection(this.frame.matrixWorld) : MAP_FORWARD.clone(),
    };
  }

  route(from: string, to: string, progress: number): CampaignMapTravelSample | null {
    const key = edgeKey(from, to);
    const edge = this.edgeByKey.get(key) ?? this.joinedPaths.get(key);
    if (!edge) return null;
    const forward = edge.definition.from === from;
    const u = forward ? progress : 1 - progress;
    const tangent = edge.curve.getTangentAt(THREE.MathUtils.clamp(u, 0, 1));
    if (!forward) tangent.negate();
    if (tangent.lengthSq() < 1e-6) tangent.copy(MAP_FORWARD);
    else tangent.normalize();
    const speed = edge.definition.travel === "boardslide" ? 23 : 12;
    const position = edge.curve.getPointAt(THREE.MathUtils.clamp(u, 0, 1));
    if (this.frame) {
      this.frame.updateWorldMatrix(true, false);
      position.applyMatrix4(this.frame.matrixWorld);
      tangent.transformDirection(this.frame.matrixWorld);
    }
    return {
      position,
      tangent,
      style: edge.definition.travel,
      duration: THREE.MathUtils.clamp(edge.length / speed, 0.62, edge.curve instanceof THREE.CurvePath ? 3.3 : 1.65),
    };
  }

  islandCentre(key:string):THREE.Vector3|null {
    const id=campaignLevelByKey(key)?.islandId;
    const island=CAMPAIGN_ISLANDS.find(value=>value.id===id);
    if(!island)return null;
    const centre=new THREE.Vector3(...island.centre);
    if(this.frame){this.frame.updateWorldMatrix(true,false);centre.applyMatrix4(this.frame.matrixWorld);}
    return centre;
  }

  neighbor(
    key: string,
    screenX: number,
    screenY: number,
    unlockedAt: (key: string) => boolean,
  ): string | null {
    if (!this.nodeByKey.has(key)) return null;
    const intentLength = Math.hypot(screenX, screenY);
    if (intentLength < 0.25) return null;
    const ix = screenX / intentLength;
    const iy = screenY / intentLength;
    const direction: CampaignMapDirection = Math.abs(ix) >= Math.abs(iy)
      ? ix >= 0 ? "right" : "left"
      : iy >= 0 ? "up" : "down";
    for (const definition of CAMPAIGN_MAP_ROUTES) {
      const leavingFrom = definition.from === key;
      const leavingTo = definition.to === key;
      if (!leavingFrom && !leavingTo) continue;
      if ((leavingFrom ? definition.fromDirection : definition.toDirection) !== direction)
        continue;
      const candidateKey = leavingFrom ? definition.to : definition.from;
      if (!candidateKey || !unlockedAt(candidateKey)) continue;
      if (this.nodeByKey.has(candidateKey)) return candidateKey;
    }
    return null;
  }

  sync(
    selectedKey: string,
    progressAt: (levelId: string) => CampaignLevelProgress | null,
    unlockedAt: (key: string) => boolean,
  ): void {
    this.selectedKey = selectedKey;
    for (const definition of CAMPAIGN_LEVELS) {
      const node = this.nodeByKey.get(definition.progressKey);
      if (!node) continue;
      const progress = progressAt(definition.levelId);
      node.cleared = !definition.inactive && progress?.cleared === true;
      node.unlocked = !definition.inactive && unlockedAt(definition.progressKey);
      const selected = definition.progressKey === selectedKey;
      const color = !node.unlocked
        ? 0x56636a
        : selected
          ? 0x8cff62
          : node.cleared
            ? 0x3ed37b
            : 0x5ce66f;
      node.padMaterial.color.setHex(color);
      node.padMaterial.emissive.setHex(
        !node.unlocked ? 0x070a0c : selected ? 0x285c1d : 0x10391d,
      );
      node.padMaterial.emissiveIntensity = selected ? 1.35 : 0.75;
      node.rimMaterial.color.setHex(node.unlocked ? 0xf4ffff : 0x87979d);
      node.rimMaterial.emissive.setHex(
        !node.unlocked ? 0x263b42 : selected ? 0x79dfff : 0x326f7a,
      );
      node.rimMaterial.emissiveIntensity = selected ? 1.15 : node.unlocked ? 0.72 : 0.58;
      node.ring.material.color.setHex(node.unlocked ? 0xf8ffff : 0x9aacb2);
      node.ring.material.opacity = node.unlocked ? (selected ? 1 : 0.82) : 0.48;
      node.beacon.material.color.setHex(color);
      node.beacon.material.opacity = node.unlocked ? (selected ? 0.14 : 0.035) : 0;
    }
    for (const edge of this.edgeByKey.values()) {
      edge.unlocked =
        unlockedAt(edge.route.from) && unlockedAt(edge.route.to);
      const touchesSelection =
        edge.route.from === selectedKey || edge.route.to === selectedKey;
      edge.glowMaterial.color.setHex(
        !edge.unlocked ? 0x75848a : touchesSelection ? 0xffffff : 0xdffcff,
      );
      edge.glowMaterial.emissive.setHex(
        !edge.unlocked ? 0x1c3036 : touchesSelection ? 0x8fe9ff : 0x438c9a,
      );
      edge.glowMaterial.emissiveIntensity = touchesSelection ? 1.8 : 1.05;
      edge.glowMaterial.opacity = !edge.unlocked ? 0.36 : touchesSelection ? 1 : 0.8;
      edge.bedMaterial.color.setHex(edge.unlocked ? 0xaa8758 : 0x4b5357);
      edge.bedMaterial.opacity = edge.unlocked ? 0.3 : 0.06;
      if (edge.railMaterial) {
        edge.railMaterial.color.setHex(edge.unlocked ? 0xeaf7ff : 0x4b5660);
        edge.railMaterial.emissive.setHex(edge.unlocked ? (touchesSelection ? 0x356a72 : 0x182f36) : 0x07090b);
        edge.railMaterial.opacity = edge.unlocked ? 0.96 : 0.1;
      }
      if (edge.supportMaterial) {
        edge.supportMaterial.opacity = edge.unlocked ? 0.88 : 0.12;
        edge.supportMaterial.color.setHex(edge.unlocked ? 0x76513b : 0x40515a);
      }
    }
  }

  reveal(progressKeys: readonly string[]): void {
    for (const key of progressKeys) {
      const node = this.nodeByKey.get(key);
      if (node?.unlocked) node.unlockReveal = 2.4;
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.beachTime.value=this.elapsed;
    this.scenery.update(dt);
    this.skySanctuary.update(dt,this.nodeByKey.get(this.selectedKey)?.position);
    oceanTuning.applyOutline(this.shoreline);
    this.shoreline.update(dt);
    for (const node of this.nodeByKey.values()) {
      const selected = node.key === this.selectedKey;
      node.unlockReveal = Math.max(0, node.unlockReveal - dt);
      const revealProgress = node.unlockReveal > 0
        ? 1 - node.unlockReveal / 2.4
        : 1;
      const revealPulse = node.unlockReveal > 0
        ? Math.sin(revealProgress * Math.PI) * 0.34 +
          Math.sin(revealProgress * Math.PI * 7) * (1 - revealProgress) * 0.08
        : 0;
      const pulse = (selected ? 1 + Math.sin(this.elapsed * 4.2) * 0.08 : 1) + revealPulse;
      node.ring.scale.setScalar(pulse);
      node.ring.rotation.z += dt * (selected ? 0.72 : 0.18);
      node.beacon.scale.y = selected ? 1 + Math.sin(this.elapsed * 2.8) * 0.08 : 1;
      const beaconBase = !node.unlocked ? 0 : selected ? 0.14 : 0.035;
      node.beacon.material.opacity = node.unlockReveal > 0
        ? Math.max(beaconBase, 0.24 + (1 - revealProgress) * 0.38)
        : beaconBase;
    }
    for (const edge of this.edgeByKey.values()) {
      const selected =
        edge.route.from === this.selectedKey ||
        edge.route.to === this.selectedKey;
      const base = !edge.unlocked ? 0.36 : selected ? 0.96 : 0.78;
      edge.glowMaterial.opacity = base +
        (edge.unlocked ? Math.sin(this.elapsed * 3.1 + edge.length) * 0.055 : 0);
    }
  }

  dispose(): void {
    for (const edge of this.edgeByKey.values()) {
      if (campaignLevelByKey(edge.definition.from)?.islandId !== campaignLevelByKey(edge.definition.to)?.islandId) {
        edge.bedMaterial.dispose(); edge.glowMaterial.dispose();
      }
    }
    this.scenery.dispose();
    this.levelScenery.dispose();
    this.skySanctuary.dispose();
    disposeGroundAcceleration(this.landAcceleration.ownedGeometries,new Set());
    this.shoreline.group.removeFromParent();
    this.shoreline.dispose();
  }
  async prepareAssets():Promise<void>{await Promise.all([this.scenery.ready(),this.levelScenery.ready(),this.skySanctuary.ready,this.surfaceReady]);}
}

export interface CampaignWorldMapAuthoring {
  p: readonly [number, number, number];
  yaw?: number;
  hubs?: readonly (readonly [number, number, number])[];
}

export function createCampaignWorldMap(
  parentRoot: THREE.Group,
  authoring?: CampaignWorldMapAuthoring,
): CampaignWorldMapBuild {
  const frame = authoring ? new THREE.Group() : undefined;
  const root = frame ?? parentRoot;
  if (frame && authoring) {
    frame.name = "editable campaign world map";
    frame.position.set(...authoring.p);
    frame.rotation.y = THREE.MathUtils.degToRad(authoring.yaw ?? 0);
    frame.updateMatrix();
    parentRoot.add(frame);
  }
  const levels = CAMPAIGN_LEVELS.map((level) => ({
    ...level, mapPosition: authoring?.hubs?.[campaignMapPointIndex(level.progressKey)] ?? level.mapPosition,
  }));
  const byKey = (key: string) => levels.find((level) => level.progressKey === key) ?? null;
  const worldPoint = (x: number, y: number, z: number): THREE.Vector3 => {
    const point = new THREE.Vector3(x, y, z);
    return frame ? point.applyMatrix4(frame.matrix) : point;
  };
  const worldShore = (x: number, z: number) => {
    const point = worldPoint(x, 0, z);
    const direction = new THREE.Vector3(0, 0, -1);
    if (frame) direction.transformDirection(frame.matrix);
    return { x: point.x, z: point.z, sx: direction.x, sz: direction.z, beachSlope: 0, bedSlope: 0 };
  };
  const groundMeshes: THREE.Mesh[] = [];
  const landMeshes: THREE.Mesh[] = [];
  const titleRoots: THREE.Object3D[] = [];
  const seabedMeshes:THREE.Mesh[]=[];
  const propFootprints=levels.flatMap(level=>(MAP_SCENERY_LAYOUTS[level.progressKey]?.pieces??[]).map(piece=>({
    centre:sceneryWorldPoint(level,piece.p),radius:Math.min(8,(piece.size?Math.max(piece.size[0],piece.size[2]):piece.extent)*.28),
  })));
  const terrainSupports = levels.map((level) => new THREE.Vector3(...level.mapPosition));
  const edgeCurves = new Map(CAMPAIGN_MAP_EDGES.map((edge) => [edge, makeEdgeCurve(edge, levels)]));
  for (const [edge, curve] of edgeCurves) {
    if (byKey(edge.from)?.islandId !== byKey(edge.to)?.islandId) continue;
    const count = Math.max(1, Math.ceil(curve.getLength() / 2));
    for (let i = 0; i <= count; i++) terrainSupports.push(curve.getPointAt(i / count));
  }
  // Keep a lower neighbouring prop foundation from pulling the walking route
  // into a dip. Hubs and route samples take priority within the trail corridor.
  const routeSupports = terrainSupports.slice();
  terrainSupports.push(...levels.flatMap(sceneryTerrainSupports).filter(support =>
    !terrainSupports.some(route => Math.hypot(support.x-route.x,support.z-route.z)<3)));
  const mapXs=levels.map(level=>level.mapPosition[0]),mapZs=levels.map(level=>level.mapPosition[2]);
  const oceanFront=Math.max(...mapZs)+240;
  const water = new CoastWater({
    shore: [
      // Same ocean shader/preset; only extend its existing surface so the
      // enlarged island cannot expose the old lateral edge of the water mesh.
      worldShore(Math.max(...mapXs)+450, oceanFront),
      worldShore(Math.min(...mapXs)-450, oceanFront),
    ],
    seaLevel: -1.15 + (authoring?.p[1] ?? 0),
    shoreDirX: 0,
    shoreDirZ: -1,
    course: levels.map((level) => {
      const point = worldPoint(...level.mapPosition);
      return { x: point.x, z: point.z };
    }),
    terrainHeight: () => -4 + (authoring?.p[1] ?? 0),
    sourceCoordinates: "three",
    oceanWidth: Math.max(...mapZs)-Math.min(...mapZs)+650,
    shoreOverlap: 200,
    shoreSampleMetres: 2,
    lateralSegments: 128,
  });
  // Keep the audited shader/passes, but tune its public parameters for the
  // elevated map lens: broader colour separation and readable rolling glints
  // survive the high, toy-diorama camera better than the gameplay-coast preset.
  Object.assign(water.params, createMapOceanDefaults());
  water.reflectionScale = 0.42;
  water.setDistantFogWithSky(true);
  water.markWavesDirty();
  water.group.name = "world map ocean";
  parentRoot.add(water.group);

  const beachTime={value:0};
  const sandTextures = loadMapSandTextures();
  const islandSurface = mapSandMaterial(beachTime,water,sandTextures);
  const skySurface = mapSandMaterial(beachTime,water,sandTextures,true);
  skySurface.material.side=THREE.DoubleSide;
  const coastlines:THREE.Vector3[][]=[];
  const shelfMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0,
    emissive: 0x071713,
    emissiveIntensity: 0.24,
  });
  const playableIslandSpecs = CAMPAIGN_ISLANDS.map((island) => {
    // Fit every frozen slot, including the empty point a deleted course left,
    // so a deletion never shrinks or reshapes the coastline.
    const hubs = CAMPAIGN_ISLAND_SLOTS[island.id].map((key) => byKey(key) ?? {
      mapPosition: authoring?.hubs?.[campaignMapPointIndex(key)] ?? CAMPAIGN_MAP_HUBS[campaignMapPointIndex(key)].mapPosition,
    });
    const x = island.centre[0];
    const z = island.centre[2];
    const rx = Math.max(MAP_LANDSCAPES[island.id].minAxes[0], ...hubs.map(level => Math.abs(level.mapPosition[0] - x) + 5.5));
    const rz = Math.max(MAP_LANDSCAPES[island.id].minAxes[1], ...hubs.map(level => Math.abs(level.mapPosition[2] - z) + 5.5));
    const outline = organicIslandOutline(MAP_COAST_SEGMENTS, stableSeed(island.id));
    // Fit hubs inside the actual irregular outline, not just its rectangular
    // bounds. Side-path corner hubs otherwise overhang the beach.
    const fit = Math.max(1, ...hubs.map(level => {
      const dx = (level.mapPosition[0] - x) / rx, dz = (level.mapPosition[2] - z) / rz;
      const angle = (Math.atan2(dz, dx) + Math.PI * 2) % (Math.PI * 2);
      const index = Math.round(angle / (Math.PI * 2) * outline.length) % outline.length;
      return Math.hypot(dx, dz) / (outline[index] * 0.89);
    }));
    return {
      x,
      y:island.centre[1],
      z,
      rx: rx * fit,
      rz: rz * fit,
      seed: stableSeed(island.id),
      scenic: false,
      campaignIslandId: island.id,
    };
  });
  const scenicIslandSpecs = [
    { x:-270,z:55,rx:4.2,rz:3.5,seed:1009,y:0,scenic:true,campaignIslandId:null },
    { x:-70,z:-80,rx:4,rz:3.2,seed:1031,y:0,scenic:true,campaignIslandId:null },
    { x:230,z:-140,rx:4.5,rz:3.7,seed:1061,y:0,scenic:true,campaignIslandId:null },
    { x:190,z:230,rx:4,rz:3.3,seed:1091,y:0,scenic:true,campaignIslandId:null },
  ] as const;
  const islandSpecs = [...playableIslandSpecs, ...scenicIslandSpecs];
  for (const spec of islandSpecs) {
    if(spec.y===0){
    const shelf = new THREE.Mesh(
      shallowShelfGeometry(spec.rx, spec.rz, spec.seed),
      shelfMaterial,
    );
    shelf.position.set(spec.x, MAP_SEA_LEVEL, spec.z);
    shelf.name = "world map shallow caustic shelf";
    shelf.userData.edgeGrinding = false;
    shelf.userData.visualOnly = true;
    shelf.userData.oceanOpaqueBackdrop = true;
    shelf.receiveShadow = true;
    root.add(shelf);
    seabedMeshes.push(shelf);
    if (spec.campaignIslandId === TITLE.anchor) titleRoots.push(shelf);
    }
    const geometry = islandGeometry(spec.rx, spec.rz, spec.seed, spec.scenic ? [] :
      terrainSupports.filter(point=>Math.abs(point.y-spec.y)<45&&Math.abs(point.x-spec.x)<spec.rx*1.2&&Math.abs(point.z-spec.z)<spec.rz*1.2).map((point) => point.clone().sub(new THREE.Vector3(spec.x, spec.y, spec.z))),
      spec.campaignIslandId ? {id:spec.campaignIslandId,x:spec.x,z:spec.z,routes:routeSupports.filter(point=>Math.abs(point.y-spec.y)<45&&Math.abs(point.x-spec.x)<spec.rx*1.2&&Math.abs(point.z-spec.z)<spec.rz*1.2).map(point=>point.clone().sub(new THREE.Vector3(spec.x,spec.y,spec.z)))} : undefined);
    coastlines.push(bindBeachCoordinates(geometry,MAP_SEA_LEVEL+0.05,spec.x,spec.z));
    if(spec.campaignIslandId==='hidden-shores')shapeCloudIslandCore(geometry);
    applyUnitySandMetricUvs(geometry, {tileMetres:2.7,offsetMetres:[spec.x,-spec.z]});
    const mesh = new THREE.Mesh(geometry, spec.y>0?skySurface.material:islandSurface.material);
    mesh.position.set(spec.x, spec.y-0.05, spec.z);
    mesh.name = spec.scenic
      ? "world map offshore islet"
      : `world map campaign island ${spec.campaignIslandId}`;
    mesh.userData.edgeGrinding = false;
    mesh.userData.visualOnly = true;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    root.add(mesh);
    landMeshes.push(mesh);
    if (spec.campaignIslandId === TITLE.anchor) titleRoots.push(mesh);
  }

  const shoreSpecs=islandSpecs.filter(spec=>spec.y===0);
  const shoreline = createIslandShoreFoam(shoreSpecs.map((spec) => ({
    center:[spec.x,MAP_SEA_LEVEL,spec.z] as const,
    right:[1,0,0] as const, forward:[0,0,1] as const,
    axes:[spec.rx,spec.rz] as const, phase:spec.seed % 31,
  })), {segments:128,sourceZSign:1,color:[1,1,1,0.97],pulseSpeed:0.18,pulseAmount:0.18,edgePower:0.5});
  // Fade foam with the island it belongs to, including its alpha: otherwise
  // distant coastlines remain bright rings after the land has vanished in fog.
  const foamMaterial=shoreline.material;
  foamMaterial.fog=true;
  Object.assign(foamMaterial.uniforms,THREE.UniformsUtils.clone(THREE.UniformsLib.fog));
  foamMaterial.vertexShader='#include <fog_pars_vertex>\n'+foamMaterial.vertexShader.replace(
    'gl_Position = projectionMatrix * viewMatrix * worldPosition;',
    'vec4 mvPosition=viewMatrix*worldPosition; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>');
  foamMaterial.fragmentShader='#include <fog_pars_fragment>\n'+foamMaterial.fragmentShader.replace(/}\s*$/,
    '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.a*=1.0-fogFactor;\n#endif\n}');
  const shorePositions = shoreline.geometry.getAttribute("position");
  shoreSpecs.forEach((spec,islandIndex) => {
    // One world-space width: a fixed inward tuner offset must not swallow
    // a smaller islet's entire bright band while leaving mainland foam wide.
    const width = MAP_OUTLINE_BASE_WIDTH_METRES;
    for(let i=0;i<128;i++) {
      const edge=coastlines[islandSpecs.indexOf(spec)][i*coastlines[islandSpecs.indexOf(spec)].length/128];
      const length=Math.hypot(edge.x,edge.z);
      for(let band=0;band<2;band++) {
        const radial=1+(0.16+(band?width:0))/length;
        shorePositions.setXYZ(islandIndex*256+i*2+band,spec.x+edge.x*radial,MAP_SEA_LEVEL+0.09,spec.z+edge.z*radial);
      }
    }
  });
  shorePositions.needsUpdate=true;
  shoreline.geometry.computeBoundingSphere();
  shoreline.geometry.computeBoundingBox();
  shoreline.mesh.name="world map white shoreline";
  oceanTuning.applyOutline(shoreline);
  root.add(shoreline.group);
  shoreline.bindSurf(water.surfUniforms);
  parentRoot.updateMatrixWorld(true);
  water.setShoreGeometry([...landMeshes,...seabedMeshes]);

  const scenery = new JungleAssetKit(true,false,false);
  scenery.root.name='world map modular landscape kit';root.add(scenery.root);


  // Scatter against the actual sculpt so plants meet sand, hills and shelves.
  root.updateMatrixWorld(true);
  const landAcceleration=accelerateGroundMeshes(landMeshes);
  const landRay = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 80);
  const terrainY = (x: number, z: number, elevation=0): number => {
    landRay.ray.origin.set(x, elevation+60, z);
    return landRay.intersectObjects(landMeshes, false)[0]?.point.y ?? elevation;
  };
  const levelScenery=new MapScenery();root.add(levelScenery.root);
  // Request the opening island first. Its camera can start before the other
  // islands have arrived. The map's own readiness still includes every job.
  const opening = CAMPAIGN_ISLANDS.find(island => island.id === TITLE.anchor)!;
  levelScenery.addIsland(opening);
  for (const definition of levels) if (definition.islandId === opening.id) levelScenery.add(definition);
  const routeSamples = [...edgeCurves].filter(([edge]) => byKey(edge.from)?.islandId === byKey(edge.to)?.islandId)
    .flatMap(([,curve]) => curve.getSpacedPoints(45));
  const clearsRoute = (x: number, z: number, clearance: number): boolean =>
    !propFootprints.some(prop=>Math.hypot(prop.centre.x-x,prop.centre.z-z)<clearance+prop.radius) &&
    !routeSamples.some((point) => Math.hypot(point.x - x, point.z - z) < clearance) &&
    !levels.some((level) => Math.hypot(level.mapPosition[0] - x, level.mapPosition[2] - z) < clearance + 1.8);



  // The caldera is part of the island, with a small elevated crater pool. It
  // does not replace, retune or add a pass to the existing ocean renderer.
  const crater=MAP_LANDSCAPES['island-1'].crater, craterIsland=CAMPAIGN_ISLANDS[0].centre;
  const lake=new THREE.Mesh(new THREE.CircleGeometry(4.9,48),new THREE.MeshPhongMaterial({color:0x36aab0,emissive:0x06252a,shininess:65,specular:0xc4ffff,transparent:true,opacity:.91}));
  lake.rotation.x=-Math.PI/2;lake.position.set(craterIsland[0]+crater[0],crater[3],craterIsland[2]+crater[1]);lake.name='world map crater lake';root.add(lake);

  const random = seeded(7727);
  for (const island of islandSpecs) {
    const theme = MAP_LANDSCAPES[island.campaignIslandId ?? 'island-1'];
    const palmAttempts = island.scenic ? 2 : theme.palms;
    for (let index = 0; index < palmAttempts; index++) {
      const angle = random() * Math.PI * 2;
      const radius = 0.45 + random() * 0.42;
      const x = island.x + Math.cos(angle) * island.rx * radius;
      const z = island.z + Math.sin(angle) * island.rz * radius;
      const coversHub = levels.some((level) =>
        Math.abs(x - level.mapPosition[0]) < 4.3 &&
        z > level.mapPosition[2] - 1 && z < level.mapPosition[2] + 10,
      );
      if (coversHub || !clearsRoute(x, z, 4.2)) continue;
      const palmY=terrainY(x,z,island.y);
      if(palmY-island.y<.2||palmY-island.y>12||Math.abs(terrainY(x+1,z,island.y)-palmY)>1||Math.abs(terrainY(x,z+1,island.y)-palmY)>1)continue;
      const scale=0.78+random()*0.5;
      scenery.add({dkind:index%4===0?'trialsv2ferna':'crowntropicalpalm',p:[x,palmY-.12,z],s:[5.8*scale,index%4===0?3.8*scale:8.8*scale,5.8*scale],yaw:angle*180/Math.PI,color:'#a8ba9a'});
    }
    if(!island.scenic) {
      const treeCount=theme.trees;
      for(let i=0;i<treeCount;i++) {
        const angle=random()*Math.PI*2,radius=Math.sqrt(random())*.88;
        const x=island.x+Math.cos(angle)*island.rx*radius,z=island.z+Math.sin(angle)*island.rz*radius;
        const canopy=2.4+random()*2.6;
        if(!clearsRoute(x,z,canopy+2.6))continue;
        if(levels.some(level=>Math.abs(x-level.mapPosition[0])<canopy+3&&z>level.mapPosition[2]-1&&z<level.mapPosition[2]+14))continue;
        const y=terrainY(x,z,island.y);
        if(y-island.y<.35||y-island.y>29)continue;
        const slopeX=Math.abs(terrainY(x+1.2,z,island.y)-y),slopeZ=Math.abs(terrainY(x,z+1.2,island.y)-y);
        if(slopeX>2.2||slopeZ>2.2)continue;
        const tint=new THREE.Color(theme.foliage).multiplyScalar(.85+random()*.25);
        const rootEmbed=Math.min(1.8,.25+Math.max(slopeX,slopeZ)*canopy*.45);
        scenery.add({dkind:i%3===0?'junglecanopy':'trialsv3thicket',p:[x,y-rootEmbed,z],s:[canopy*2.25,canopy*(i%3===0?1.75:1.15),canopy*1.9],yaw:angle*180/Math.PI,color:'#'+tint.getHexString()});
      }
    }
    const understoryAttempts = island.scenic ? 4 : island.campaignIslandId==='island-5' ? 12 : 45;
    for(let i=0;i<understoryAttempts;i++){
      const a=random()*Math.PI*2,r=.3+random()*.52,x=island.x+Math.cos(a)*island.rx*r,z=island.z+Math.sin(a)*island.rz*r;
      if(!clearsRoute(x,z,2.5))continue;
      const y=terrainY(x,z,island.y);if(y-island.y<.3||y-island.y>26)continue;
      scenery.add({dkind:'trialsv2ferna',p:[x,y-.08,z],s:[2.1,1.2,2.1],yaw:a*180/Math.PI,color:'#a2b59a'});
    }
  }
  scenery.flush();
  titleRoots.push(...levelScenery.root.children, lake);
  const titleReady = Promise.allSettled([levelScenery.previewReady(), scenery.ready(), islandSurface.ready]);
  const addRemaining = () => {
    for (const island of CAMPAIGN_ISLANDS) if (island !== opening) levelScenery.addIsland(island);
    for (const definition of levels) if (definition.islandId !== opening.id) levelScenery.add(definition);
  };
  if (sceneryLoadsHeld()) levelScenery.addAfter(titleReady, addRemaining);
  else addRemaining();
  const skySanctuary=new MapSkySanctuary(levelScenery);root.add(skySanctuary.root);

  const edgeVisuals: MapEdgeVisual[] = [];
  for (const route of CAMPAIGN_MAP_ROUTES) for (const definition of route.segments) {
    const curve = edgeCurves.get(definition)!;
    const length = curve.getLength();
    const bedMaterial = new THREE.MeshStandardMaterial({
      color: 0x4b5357,
      roughness: 0.97,
      metalness: 0,
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
    });
    const glowMaterial = new THREE.MeshStandardMaterial({
      color: 0x59636c,
      emissive: 0x050708,
      emissiveIntensity: 0.4,
      roughness: 0.26,
      metalness: 0.02,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    if (byKey(definition.from)?.islandId !== byKey(definition.to)?.islandId) {
      // Navigation-only link. No sea route bed, dots, rail or support pylons.
      edgeVisuals.push({definition,route,curve,length,bedMaterial,glowMaterial,
        railMaterial:null,supportMaterial:null,unlocked:false});
      continue;
    }
    if (definition.travel === "trail") {
      const path = new THREE.Mesh(
        pathRibbonGeometry(curve, 1.42, Math.max(18, Math.ceil(length * 1.4))),
        bedMaterial,
      );
      path.name = "world map route bed";
      path.userData.noShadow = true;
      path.userData.visualOnly = true;
      root.add(path);
    } else {
      const underlay = new THREE.Mesh(
        new THREE.TubeGeometry(
          curve,
          Math.max(18, Math.ceil(length * 1.5)),
          0.12,
          7,
          false,
        ),
        bedMaterial,
      );
      underlay.name = "world map route bed";
      underlay.renderOrder = shoreline.mesh.renderOrder + 1;
      underlay.userData.noShadow = true;
      root.add(underlay);
    }
    const fromRadius = hubRadius(campaignLevelByKey(definition.from));
    const toRadius = hubRadius(campaignLevelByKey(definition.to));
    const startU = Math.min(0.22, (fromRadius + 0.55) / length);
    const endU = Math.min(0.22, (toRadius + 0.55) / length);
    const usableLength = length * Math.max(0.25, 1 - startU - endU);
    const dashCount = Math.max(3, Math.floor(usableLength / 2));
    const dashGeometry = new THREE.CapsuleGeometry(0.3, 0.66, 3, 8);
    dashGeometry.rotateX(Math.PI / 2);
    dashGeometry.scale(1.16, 0.34, 1.08);
    const glow = new THREE.InstancedMesh(
      dashGeometry,
      glowMaterial,
      dashCount,
    );
    for (let index = 0; index < dashCount; index++) {
      const u = THREE.MathUtils.lerp(
        startU,
        1 - endU,
        (index + 0.5) / dashCount,
      );
      const point = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u).normalize();
      glow.setMatrixAt(
        index,
        new THREE.Matrix4().compose(
          point.add(new THREE.Vector3(0, 0.12, 0)),
          new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            tangent,
          ),
          new THREE.Vector3(1, 1, 1),
        ),
      );
    }
    glow.instanceMatrix.needsUpdate = true;
    glow.computeBoundingSphere();
    glow.name = "world map glowing route";
    glow.userData.noShadow = true;
    root.add(glow);
    let railMaterial: THREE.MeshStandardMaterial | null = null;
    let supportMaterial: THREE.MeshStandardMaterial | null = null;
    if (definition.travel === "boardslide") {
      railMaterial = new THREE.MeshStandardMaterial({
        color: 0x53616c,
        emissive: 0x07090b,
        metalness: 0.72,
        roughness: 0.22,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
      });
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(24, Math.ceil(length * 1.8)), 0.09, 8, false),
        railMaterial,
      );
      rail.name = "world map boardslide rail";
      // Both are translucent/depth-write-free. Draw above the shoreline
      // accent (order 1), retaining depth tests against solid island scenery.
      rail.renderOrder = shoreline.mesh.renderOrder + 1;
      glow.renderOrder = rail.renderOrder;
      root.add(rail);
      // The heavenly crossing floats through cloud; sea-level pylons would
      // descend through every lower island beneath its route.
      const skyRoute = [definition.from, definition.to].some(key => byKey(key)?.islandId === "hidden-shores");
      if (!skyRoute) {
        const supportCount = Math.max(2, Math.floor(length / 6));
        supportMaterial = new THREE.MeshStandardMaterial({
          color: 0x40515a,
          roughness: 0.88,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
        });
        const supports = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.11, 0.18, 1, 7),
          supportMaterial,
          supportCount,
        );
        for (let index = 0; index < supportCount; index++) {
          const point = curve.getPointAt((index + 0.5) / supportCount);
          const height = Math.max(0.45, point.y - MAP_SEA_LEVEL - 0.08);
          supports.setMatrixAt(
            index,
            new THREE.Matrix4().compose(
              new THREE.Vector3(point.x, MAP_SEA_LEVEL + height * 0.5, point.z),
              new THREE.Quaternion(),
              new THREE.Vector3(1, height, 1),
            ),
          );
        }
        supports.instanceMatrix.needsUpdate = true;
        supports.computeBoundingSphere();
        supports.name = "world map boardslide supports";
        supports.renderOrder = rail.renderOrder;
        root.add(supports);
      }
    }
    edgeVisuals.push({
      definition,
      route,
      curve,
      length,
      bedMaterial,
      glowMaterial,
      railMaterial,
      supportMaterial,
      unlocked: false,
    });
  }

  const nodeVisuals: MapNodeVisual[] = [];
  for (const definition of levels) {
    const position = new THREE.Vector3(...definition.mapPosition);
    const group = new THREE.Group();
    // mapPosition is a feet pose. The pad top sits exactly 10 cm below it,
    // matching the campaign return-pose contract used by ordinary levels.
    group.position.copy(position).add(new THREE.Vector3(0, -0.1, 0));
    group.name = `world map hub ${definition.progressKey}`;
    root.add(group);
    const radius = hubRadius(definition);
    const islandElevation = CAMPAIGN_ISLANDS.find(island => island.id === definition.islandId)!.centre[1];
    const foundationHeight = Math.max(0.3, position.y - islandElevation - 1.05);
    const foundation = new THREE.Mesh(
      new THREE.CylinderGeometry(
        radius * 1.08,
        radius * 1.2,
        foundationHeight,
        20,
        2,
      ),
      new THREE.MeshStandardMaterial({
        color: 0x46544d,
        emissive: 0x08100d,
        roughness: 0.9,
      }),
    );
    foundation.position.y = -0.26 - foundationHeight * 0.5;
    foundation.name = "world map hub foundation";
    foundation.userData.edgeGrinding = false;
    foundation.userData.visualOnly = true;
    group.add(foundation);
    const turf = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.13, radius * 1.16, 0.12, 24),
      new THREE.MeshStandardMaterial({
        color: 0x365b47,
        roughness: 0.98,
      }),
    );
    turf.position.y = -0.27;
    turf.name = "world map hub turf terrace";
    turf.userData.visualOnly = true;
    group.add(turf);
    const rimMaterial = new THREE.MeshStandardMaterial({
      color: 0x68727a,
      emissive: 0x080b0d,
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.18,
    });
    const rimPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.03, radius * 1.09, 0.3, 32, 1),
      rimMaterial,
    );
    rimPlate.position.y = -0.17;
    rimPlate.name = "world map luminous marker rim";
    rimPlate.userData.edgeGrinding = false;
    group.add(rimPlate);
    const padMaterial = new THREE.MeshStandardMaterial({
      color: 0x59636b,
      emissive: 0x070a0c,
      emissiveIntensity: 0.7,
      roughness: 0.32,
      metalness: 0.02,
    });
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.73, radius * 0.76, 0.18, 32),
      padMaterial,
    );
    pad.position.y = -0.09;
    pad.name = "world map level hub";
    pad.userData.edgeGrinding = false;
    group.add(pad);
    groundMeshes.push(pad);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.87, 0.18 * MAP_HUB_SCALE, 12, 64),
      new THREE.MeshBasicMaterial({
        color: 0x68747d,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.075;
    ring.userData.noShadow = true;
    group.add(ring);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.54, radius * 0.7, 1.15, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x59636b,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beacon.position.y = 0.58;
    beacon.userData.noShadow = true;
    group.add(beacon);
    nodeVisuals.push({
      key: definition.progressKey,
      position,
      padMaterial,
      rimMaterial,
      ring,
      beacon,
      cleared: false,
      unlocked: false,
      unlockReveal: 0,
    });
  }

  return {
    runtime: new CampaignWorldMapRuntime(
      nodeVisuals,
      edgeVisuals,
      shoreline,
      beachTime,
      scenery,
      levelScenery,
      skySanctuary,
      landAcceleration,
      { centre: opening.centre, seaLevel: MAP_SEA_LEVEL, roots: titleRoots,
        planting: scenery, ready: titleReady },
      frame,
      Promise.all([islandSurface.ready,skySurface.ready]).then(()=>{}),
    ),
    water,
    groundMeshes,
  };
}
