import * as THREE from 'three';
import type {GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HedgeField} from './shopifyHedgeContact';

// The archive stores hedge templates and their placements together in an
// unreferenced buffer view. The visible bush_ meshes are just authoring guides.
interface Counts { cards: number; cardIdx: number; core: number; coreIdx: number }
interface HedgeData {
  v: number; view: number; puffs: number; chunks: number; presets: Counts[];
  q: Record<string, number[]>;
}
const STRIDE = 17;
const weights = [.22, .16, .11, .09, .14, .1, .09, .09];

function unpack(data: HedgeData, bytes: ArrayBuffer) {
  const placements = new Float32Array(bytes, 0, data.chunks * STRIDE);
  let cursor = placements.byteLength;
  const read = (n: number) => {
    const array = new Uint16Array(bytes, cursor, n);
    cursor += n * 2;
    return array;
  };
  const decode = (name: string, size: number, count: number) => {
    const ranges = data.q[name], encoded = read(count * size);
    return Float32Array.from(encoded, (word, i) => {
      const j = i % size;
      return ranges[j] + word * ((ranges[j + size] - ranges[j]) / 65535);
    });
  };
  const total = (key: keyof Counts) => data.presets.reduce((n, preset) => n + preset[key], 0);
  const cards = total('cards'), cores = total('core');
  const position = decode('cardPos', 3, cards), offset = decode('cardOffs', 3, cards);
  const normal = decode('cardNrm', 3, cards), uv = decode('cardUv', 2, cards), detail = decode('cardData', 4, cards);
  const faces = read(total('cardIdx')), core = decode('corePos', 3, cores), low = decode('coreLow', 1, cores);
  const interior = read(total('coreIdx'));
  let v = 0, i = 0, cv = 0, ci = 0;
  const presets = data.presets.map(count => {
    const result = {v, cv, faces: faces.subarray(i, i + count.cardIdx), interior: interior.subarray(ci, ci + count.coreIdx), count};
    v += count.cards; i += count.cardIdx; cv += count.core; ci += count.coreIdx;
    return result;
  });
  const chunks = Array.from({length: data.chunks}, (_, index) => {
    const row = placements.subarray(index * STRIDE, (index + 1) * STRIDE);
    return {row, preset: presets[row[0]], origin: new THREE.Vector3().fromArray(row, 1)};
  });
  return {chunks, position, offset, normal, uv, detail, core, low};
}

// The same spatial hash drives the planted groups, their seams and the
// dappled shade. Never consume simulation or rider randomness to draw a park.
function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = smooth(x - i), v = smooth(y - j), w = smooth(z - k);
  const lerp = THREE.MathUtils.lerp;
  const row = (b: number, c: number) => lerp(hash(i, b, c), hash(i + 1, b, c), u);
  return lerp(lerp(row(j, k), row(j + 1, k), v), lerp(row(j, k + 1), row(j + 1, k + 1), v), w);
}

interface Plant { x: number; z: number; half: number; width: number; height: number; seed: number; palette: number }
function groupPlants(chunks: ReturnType<typeof unpack>['chunks']): Plant[] {
  const plants: Plant[] = [];
  const near = (i: number, j: number) => chunks[i].origin.distanceTo(chunks[j].origin) < 1.8;
  for (let i = 0; i < chunks.length;) {
    const at = chunks[i].origin;
    const pick = (salt: number) => hash(Math.round(at.x * 100) + salt * 7919, Math.round(at.y * 100), Math.round(at.z * 100));
    const roll = pick(1), count = roll < .35 ? 1 : roll < .8 ? 2 : 3;
    let end = i + 1;
    while (end < chunks.length && end - i < count && near(i, end)) end++;
    let palette = 0;
    for (let salt = 2; salt <= 5; salt++) {
      let t = pick(salt);
      for (palette = 0; palette < weights.length - 1 && t >= weights[palette];) t -= weights[palette++];
      if (!i || !near(i - 1, i) || palette !== plants[i - 1].palette) break;
    }
    const group = chunks.slice(i, end);
    const x = group.reduce((s, c) => s + c.origin.x, 0) / group.length;
    const z = group.reduce((s, c) => s + c.origin.z, 0) / group.length;
    const half = .55 + Math.max(...group.map(c => Math.hypot(c.origin.x - x, c.origin.z - z)));
    const plant = {x, z, half, width: .9 + pick(12) * .25, height: .72 + pick(11) * .55, seed: pick(9), palette};
    while (i < end) { plants.push(plant); i++; }
  }
  return plants;
}

function closest(plants: Plant[], {x, y, z}: THREE.Vector3): Plant {
  let best = plants[0], score = Infinity;
  for (const p of plants) {
    const d = Math.hypot(x - p.x, z - p.z) / (p.half * p.width) +
      (noise(x * 1.6 + p.seed * 17, y * 1.6, z * 1.6) - .5) * .6;
    if (d < score) { best = p; score = d; }
  }
  return best;
}

function batch(vertices: number, faces: number, cards: boolean) {
  const geometry = new THREE.BufferGeometry();
  const attribute = (name: string, size: number) => {
    const a = new THREE.BufferAttribute(new Float32Array(vertices * size), size);
    geometry.setAttribute(name, a);
    return a;
  };
  const index = new THREE.BufferAttribute(vertices > 65535 ? new Uint32Array(faces) : new Uint16Array(faces), 1);
  geometry.setIndex(index);
  return {geometry, index, v: 0, i: 0, pos: attribute('position', 3), cap: attribute('aCap', 4),
    axis: attribute('aAxis', 4), plant: attribute('aPlant', 4), mask: attribute('aMask', 4),
    low: cards ? null : attribute('aLow', 1),
    leaf: cards ? {offset: attribute('aOffset', 3), normal: attribute('normal', 3), data: attribute('aData', 4)} : null};
}

export function buildHedges(data: HedgeData, bytes: ArrayBuffer, scene: THREE.Object3D) {
  const source = unpack(data, bytes), {chunks} = source, plants = groupPlants(chunks);
  const sum = (field: keyof Counts) => chunks.reduce((n, c) => n + c.preset.count[field], 0);
  const cards = batch(sum('cards'), sum('cardIdx'), true), cores = batch(sum('core'), sum('coreIdx'), false);
  const guides = new Set<THREE.Mesh>(), fields: HedgeField[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    let guide: THREE.Object3D | null = node;
    while (guide && !/^bush_/i.test(guide.userData.name ?? guide.name)) guide = guide.parent;
    if (!guide) return;
    guides.add(node);
    node.geometry.computeBoundingBox();
    const box = node.geometry.boundingBox!.clone().applyMatrix4(node.matrixWorld);
    // The archive explicitly puts this one planter in shade.
    fields.push(new HedgeField(box, !!node.userData.inShadow || guide.userData.name === 'bush_planter.005'));
  });

  const root = new THREE.Vector3(), offset = new THREE.Vector3(), normal = new THREE.Vector3();
  const center = new THREE.Vector3(), corner = new THREE.Vector3();
  chunks.forEach(({origin, preset, row}, index) => {
    const [, , , , yaw, sx, sy, sz, seed, ax, ay, az, half, dx, dz, radius, ry] = row;
    const rotation = new THREE.Matrix4().makeRotationY(yaw);
    const scale = new THREE.Vector3(sx, sy, sz);
    const candidates = [...new Set(plants.slice(Math.max(0, index - 2), index + 3))];
    const sun = +!fields.some(({box, shaded}) => shaded && ax >= box.min.x && ax <= box.max.x && az >= box.min.z && az <= box.max.z);
    const field = fields.find(f => f.owns(origin));
    for (const target of [cards, cores]) {
      const {leaf} = target, start = target.v, indices = leaf ? preset.faces : preset.interior;
      const count = leaf ? preset.count.cards : preset.count.core;
      for (let i = 0; i < count; i++) {
        const j = (leaf ? preset.v : preset.cv) + i, v = target.v++;
        root.fromArray(leaf ? source.position : source.core, j * 3).multiply(scale).applyMatrix4(rotation).add(origin);
        if (leaf) {
          offset.fromArray(source.offset, j * 3).multiply(scale).applyMatrix4(rotation);
          root.sub(offset);
        }
        const plant = closest(candidates, root);
        const {width, height} = plant;
        root.sub(origin);
        root.set(root.x * width, root.y * height, root.z * width).add(origin);
        if (leaf) {
          offset.multiplyScalar(width * (1 + height) * .5);
          normal.fromArray(source.normal, j * 3).divide(scale).applyMatrix4(rotation).normalize();
          leaf.normal.setXYZ(v, normal.x, normal.y, normal.z);
          leaf.offset.setXYZ(v, offset.x, offset.y, offset.z);
          const k = j * 4, a = source.detail;
          leaf.data.setXYZW(v, a[k], a[k+1], (a[k+2] + seed) % 1, a[k+3]);
          target.mask.setXY(v, source.uv[j * 2], source.uv[j * 2 + 1]);
          root.add(offset);
        }
        const {x, y, z} = root;
        const wobble = noise(x * 3.2, y * 3.2, z * 3.2) * .65 + noise(x * 7.36 + 7.1, y * 7.36 + 7.1, z * 7.36 + 7.1) * .35 - .5;
        target.pos.setXYZ(v, x, y, z);
        // The archive measures contact from the actual float buffers, after
        // the paired positions and offsets have each been rounded.
        if (leaf && field) {
          corner.fromBufferAttribute(leaf.offset, v);
          center.fromBufferAttribute(target.pos, v).sub(corner);
          field.addCard(center, corner.length(), plant.palette);
        }
        target.low?.setX(v, source.low[j] + (noise(x * 4.16 + 3.7, y * 4.16 + 3.7, z * 4.16 + 3.7) - .5) * .27);
        target.mask.setZ(v, wobble).setW(v, sun);
        target.cap.setXYZW(v, ax, origin.y + (ay - origin.y) * height, az, half);
        target.axis.setXYZW(v, dx, dz, radius * width, ry * height);
        target.plant.setXYZW(v, (plant.x - ax) * dx + (plant.z - az) * dz, plant.half * width, plant.seed, plant.palette);
      }
      const reverse = !leaf && sx * sz < 0;
      for (let i = 0; i < indices.length; i += 3) {
        const a = start + indices[i], b = start + indices[i + 1], c = start + indices[i + 2];
        target.index.setXYZ(target.i, a, reverse ? c : b, reverse ? b : c);
        target.i += 3;
        if (!leaf) field?.addTriangle(target.pos, a, b, c, target.plant.getW(a));
      }
    }
  });
  cores.geometry.computeVertexNormals();
  fields.forEach(field => field.finish());
  return {guides, fields, cards: cards.geometry, cores: cores.geometry};
}

export async function readShopifyHedges(gltf: GLTF) {
  const data = gltf.scene.userData.bfcm_hedges as HedgeData | undefined;
  if (data?.v !== 1) return null;
  const bytes = await gltf.parser.getDependency('bufferView', data.view);
  const geometry = buildHedges(data, bytes, gltf.scene);
  const puffs = await gltf.parser.loadImageSource(data.puffs, new THREE.TextureLoader());
  puffs.colorSpace = THREE.NoColorSpace;
  puffs.minFilter = THREE.LinearMipmapLinearFilter;
  puffs.needsUpdate = true;
  return {...geometry, puffs};
}

export type ShopifyHedges = NonNullable<Awaited<ReturnType<typeof readShopifyHedges>>>;
