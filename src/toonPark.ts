import * as THREE from 'three';
import type { CustomComponent, CustomLevelData, Level } from './level';
import { DEADWATER_LOOK } from './deadwaterLook';
import { MOTU_BEACH_LOOK, type ToonParkLook } from './motuBeachLook';
import { standing } from './parkKit/copies';
import { isParkGround, isParkLine, isParkWard, lineOf, packPark } from './parkKit/ride';
import { tube } from './parkKit/surfaces';
import { adoptPackedPark, type AdoptedPark, type PackedBox, type PackedWater } from './shopifyParkCollision';
import { bodyNormals } from './toonNormals';
import { ToonBatch, ToonPaints, type SurfaceId, type ToonLook, type ToonPart } from './toonPaint';
import { toonClumps, toonCloths, toonPalms, toonPond, toonSea, toonSky, toonTrees, type PlantPlace, type ToonCloth } from './toonScenery';
import { shoreOf } from './toonShore';
import { validBurns, type Burn } from './toonSurface';
import { ToonWrecks } from './toonWrecks';

/**
 * A SKATEPARK OF OUR OWN, RIDDEN AND DRAWN AS THE ARCHIVED SHOPIFY PARKS ARE (a level's `toonPark`).
 *
 * Its ground is the level's own: `mesh` parts with a `paint`, and `rail`s, sculpted with parkKit/ or by hand, saved,
 * copied and exported like any other part. The level does not build those itself. They are handed to the park rules
 * here (parkKit/ride.ts), so a board hangs from their copings, crosses their spines and lies over their curves as it does
 * in the archive's parks; and they are drawn here, in the toon light and ink of shopifyToon.ts, with sheets,
 * sky, sea and palms of our own: nothing of the archive's art is read. What shares a group, a name and a paint is one
 * shape to the ink. A paint may also be a cloth (a flat part of four corners then moves in the wind), and a `decor` palm,
 * tree, pine, fern, broadleaf or flowers is drawn as one of the look's own. A part may stand in many places (parkKit/copies.ts).
 * What gives way, moves or hurts (a part's `wreck`: parkKit/wreck.ts) is built and played by toonWrecks.ts. Everything else in the level
 * is built as it always is.
 */
export interface ToonParkData {
  /** Whose paints, sky and sea it wears. */
  look: string;
  /** Its sheets of water: a box on the map and its height (level metres). They are swum; the first is drawn, to the horizon. */
  water?: PackedWater[];
  /** Boxes on the map in which the land is hollow over that water. It is not swum there, and whoever comes in under the land,
   * through a gap or from the open sea, is taken back to where he last stood safely. */
  land?: PackedBox[];
  /** Where it once burnt: rounds on the map, [x, z, radius, how badly (1: coal in its middle)]. Whatever stands there, in whatever paint, is singed,
   * charred, or coal: cold, and washed silver in places by the years since. */
  burns?: Burn[];
}
/** (that deep under the water: a swimmer beside the land never touches it) */
const UNDER_LAND = 3;

const LOOKS: Readonly<Record<string, ToonParkLook>> = { 'motu-beach': MOTU_BEACH_LOOK, deadwater: DEADWATER_LOOK };

/** What a level asks of the park it wears. */
export interface WornPark {
  readonly ready: Promise<void>;
  readonly diagnostics: { colliders: number; faces: number; rails: number; copings: number; triangles: number; draws: number } | null;
  /** What of it gives way, moves or hurts. */
  readonly wrecks?: ToonWrecks | null;
  update(dt: number): void;
  dispose(): void;
}
type Wear = [level: Level, root: THREE.Object3D, data: CustomLevelData, park: ToonParkData, loose: boolean];
/** The looks of archived parks. Each is drawn by code of its own, which comes with its level (levels/motu-beach-volcano/) and
 * says so here. (A level imported from an export of one, and opened before the archive itself, is ridden as it should be, in this park's paints.) */
const KEPT_LOOKS: readonly string[] = ['motu-volcano'];
interface KeptLook { paints: readonly string[]; /** Its cloths and pictures. */ sheets: readonly string[]; wear: (...park: Wear) => WornPark }
const kept = new Map<string, KeptLook>();
export const keepToonLook = (name: string, look: KeptLook): void => { kept.set(name, look); };
/** The park a level's `toonPark` asks for. */
export const wearToonPark = (...park: Wear): WornPark => kept.get(park[3].look)?.wear(...park) ?? new ToonPark(...park);
const lookOf = (name: string): ToonParkLook => LOOKS[name] ?? MOTU_BEACH_LOOK;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e5;
export function validToonPark(value: unknown): value is ToonParkData {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const park = value as Record<string, unknown>;
  const boxes = (list: unknown, keys: readonly string[]): boolean => list === undefined || Array.isArray(list) && list.length <= 16 && list.every(w => !!w && typeof w === 'object' &&
    Object.keys(w).length === keys.length && keys.every(key => finite((w as Record<string, unknown>)[key])));
  return Object.keys(park).every(key => key === 'look' || key === 'water' || key === 'land' || key === 'burns') && typeof park.look === 'string' && [...Object.keys(LOOKS), ...KEPT_LOOKS].includes(park.look) &&
    boxes(park.water, ['minX', 'maxX', 'minZ', 'maxZ', 'y']) && boxes(park.land, ['minX', 'maxX', 'minZ', 'maxZ']) && (park.burns === undefined || validBurns(park.burns));
}
/** Whether a part of a toon park may wear this paint. */
export const validToonPaint = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(value);

/** What a look has to paint with: its paints and its cloths. */
export const toonPaintNames = ({ look }: ToonParkData): string[] => { const { paints, sheets } = named(look); return [paints, sheets].flatMap(list => [...list].sort()); };
const named = (look: string): Pick<KeptLook, 'paints' | 'sheets'> => kept.get(look) ?? { paints: Object.keys(lookOf(look).paints), sheets: Object.keys(lookOf(look).cloths) };
/** What these parts may be painted by, for the editor's list: a cloth only where a sheet is to wear it (its uv runs from 0 to 1). */
export const toonPaintsFor = ({ look }: ToonParkData, parts: readonly CustomComponent[]): string[] =>
  parts.every(c => c.uvs?.every(n => n >= 0 && n <= 1)) ? toonPaintNames({ look }) : [...named(look).paints].sort();

/** The parts a toon park builds for itself while it is played. (The level's editor builds the others in its own way.) */
export const toonParkTakes = (c: CustomComponent): boolean => c.t === 'mesh' && c.paint !== undefined && !isParkWard(c) || c.t === 'rail' && !c.amp || isPlant(c);
const PLANTS: ReadonlySet<string> = new Set(['palm', 'jungletree', 'tree', 'pine', 'fern', 'broadleaf', 'flowers']);
export const isPlant = (c: CustomComponent): boolean => c.t === 'decor' && c.dkind !== undefined && PLANTS.has(c.dkind);

/** A mesh part's surface where it stands in the level, its uv metres along and up it (over the map where it has none). */
function placed(c: CustomComponent): ToonPart {
  const { vertices: v = [], indices = [], p } = c, s = c.s ?? [1, 1, 1], a = (c.yaw ?? 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), at = new Float32Array(v.length), uvs = new Float32Array(v.length / 3 * 2);
  for (let i = 0, k = 0; i < v.length; i += 3, k += 2) {
    const x = v[i] * s[0], z = v[i + 2] * s[2];
    at[i] = p[0] + x * cos + z * sin; at[i + 1] = p[1] + v[i + 1] * s[1]; at[i + 2] = p[2] - x * sin + z * cos;
    uvs[k] = c.uvs?.[k] ?? at[i]; uvs[k + 1] = c.uvs?.[k + 1] ?? at[i + 2];
  }
  return { vertices: at, uvs, indices: indices.length ? indices : Array.from({ length: v.length / 3 }, (_, i) => i) };
}
/** A cloth from the four corners of a part, which go round against the clock as it is seen from its front: the edge that stands highest is its top. */
function hung(part: ToonPart, look: ToonParkLook['cloths'][string]): ToonCloth | null {
  const v = part.vertices; if (v.length !== 12) return null;
  const q = [0, 1, 2, 3].map(i => new THREE.Vector3(v[i * 3], v[i * 3 + 1], v[i * 3 + 2])), next = (i: number) => q[(i + 1) % 4], out = q[2].clone().sub(q[0]).cross(q[3].clone().sub(q[1])).normalize();
  const lies = Math.abs(out.y) > .7, twice = q.findIndex((p, i) => p.distanceTo(next(i)) < .05);
  if (lies && twice >= 0) { // (three corners, one of them listed twice: a sail, pulled tight)
    const [a, b, c] = q.filter((_, i) => i !== twice).map(p => p.toArray()); return { at: a, width: 1, height: 1, corners: [a, b, c], ...look };
  }
  const top = [0, 1, 2, 3].reduce((m, i) => q[i].y + next(i).y > q[m].y + next(m).y + 1e-6 ? i : m, 0), [tr, tl, bl, br] = [0, 1, 2, 3].map(k => q[(top + k) % 4]);
  const along = lies ? tr.clone().sub(tl).normalize() : new THREE.Vector3(0, 1, 0).cross(out).normalize(), rise = out.clone().cross(along); // (what hangs, hangs plumb, however its top edge runs)
  const shape = [tl, tr, br, bl].map((p): [number, number] => { const d = p.clone().sub(tl); return [d.dot(along), d.dot(rise)]; });
  return { at: tl.toArray(), frame: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, rise, out)), shape,
    width: Math.max(.1, (tl.distanceTo(tr) + bl.distanceTo(br)) / 2), height: Math.max(.1, (tl.distanceTo(bl) + tr.distanceTo(br)) / 2), ...look };
}

/** The cloths as paints, for the editor: each hangs there as a stiff sheet that can be picked. */
const stiff = (cloths: ToonParkLook['cloths']): Record<string, ToonLook> => Object.fromEntries(Object.entries(cloths).map(([name, { colour }]) => [name, { colour }]));

const CELL = 64; // (metres: what is drawn, and what throws a shadow, is chosen by squares this wide)

export class ToonPark implements WornPark {
  /** (nothing of it is loaded) */
  readonly ready: Promise<void> = Promise.resolve();
  private adopted: AdoptedPark | null = null;
  wrecks: ToonWrecks | null = null;
  private readonly look: ToonParkLook;
  private readonly paints: ToonPaints;
  private readonly made: THREE.Object3D[] = [];
  private readonly sky: ReturnType<typeof toonSky>;
  private triangles = 0;

  /** `loose`: the level editor's build. Every part is a mesh of its own there, to be picked and moved, and nobody rides it. */
  constructor(level: Level, private readonly root: THREE.Object3D, readonly data: CustomLevelData, park: ToonParkData, loose: boolean) {
    // (what may give way or move is no part of the ground that stands still. In the editor it is a part like any other; and so is, in play, whatever belongs to a thing whose rule nobody carries any more)
    const thing = (c: CustomComponent): string => `${c.grp ?? 0}|${c.wreck?.of}`, ruled = new Set(data.components.filter(c => c.wreck?.rule).map(thing));
    const wrecked = loose ? [] : data.components.filter(c => c.wreck && ruled.has(thing(c))), gone = new Set(wrecked), still = wrecked.length ? data.components.filter(c => !gone.has(c)) : data.components;
    const parts = still.flatMap(standing), look = this.look = lookOf(park.look), sun = new THREE.Vector3(...(data.atmosphere?.sunDirection ?? [-.4005, .4067, .8211])).normalize();
    if (!loose) {
      const adopted = this.adopted = adoptPackedPark(level, packPark(parts, park.water, park.land, paint => look.made[paint] ?? 'concrete'));
      level.parkRideSources = { copings: adopted.copings, sea: adopted.sea };
      level.parkRevision++;
      if (park.land?.length && park.water?.length) this.under(level, park.land, Math.min(...park.water.map(w => w.y)) - UNDER_LAND);
    }
    this.paints = new ToonPaints(loose ? { ...look.paints, ...stiff(look.cloths) } : look.paints, sun, { burns: park.burns, shade: look.light?.shade, sunlight: look.light?.sun });
    this.sky = toonSky(sun, look.sky, () => { this.paints.time.value = performance.now() / 1000; });
    this.show(this.sky.root);
    this.draw(data, level, loose, gone);
    if (wrecked.length) this.wrecks = new ToonWrecks(level, root, this.paints, wrecked, placed, { made: paint => look.made[paint] ?? 'concrete', sea: park.water?.[0]?.y ?? null });
    const sea = park.water?.[0];
    if (sea) this.show(toonSea(this.paints, { ...look.sea, y: sea.y, ...shoreOf(parts.filter(c => isParkGround(c) || isParkWard(c) && c.paint !== undefined && !c.invisible).map(placed), sea), horizon: this.sky.horizon }));
  }

  /** The unseen floor under the land that hands a rider back. */
  private under(level: Level, land: readonly PackedBox[], y: number): void {
    const positions = land.flatMap(b => [b.minX, y, b.minZ, b.minX, y, b.maxZ, b.maxX, y, b.maxZ, b.maxX, y, b.minZ]), geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(land.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k))); geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ visible: false })); mesh.name = 'Under the land';
    Object.assign(mesh.userData, { outOfBounds: true, edgeGrinding: false }); level.hasOutOfBoundsSurfaces = true;
    level.groundMeshes.push(mesh); this.show(mesh);
  }

  private show(object: THREE.Object3D | null): void { if (object) { this.root.add(object); this.made.push(object); } }

  /** (`gone`: what toonWrecks.ts draws) */
  private draw(data: CustomLevelData, level: Level, loose: boolean, gone: ReadonlySet<CustomComponent>): void {
    const { paints, look } = this, ids = new Map<string, SurfaceId>(), batches = new Map<string, ToonBatch>(), cloths: ToonCloth[] = [], plants = new Map<string, PlantPlace[]>();
    const drawn: { cell: string; part: ToonPart; paint: string; id: SurfaceId }[] = [], ponds: ToonPart[] = [], bodies = new Map<string, number[]>(); let ghost: THREE.Material | null = null;
    data.components.forEach((own, index) => (gone.has(own) ? [] : standing(own)).forEach((c, copy) => {
      if (isPlant(c)) {
        const place: PlantPlace = { at: c.p, yaw: c.yaw ?? index * 137.5, scale: c.dkind === 'palm' ? (c.rise ?? 4.8) / 9.9 : c.dkind === 'jungletree' ? (c.rise ?? 9) / 7.7 : c.w ?? 1 }; // (their sizes as the level reads them, and the editor sets them)
        if (loose) { for (const plant of this.grown(c.dkind!, [place])) { plant.userData.visualOnly = false; plant.userData.editorIdx = index; this.show(plant); } return; } // (one by one, to be picked and moved)
        const list = plants.get(c.dkind!) ?? []; plants.set(c.dkind!, list); list.push(place);
        return;
      }
      if (isParkLine(c) && !c.invisible && !loose) { // (one laid by hand in the editor: the kit hides its own, and lays a bar over each)
        const bar = tube({ points: lineOf(c), closed: c.closed === true }, c.coping ? .085 : .055, 6);
        drawn.push({ cell: `casts ${Math.floor(c.p[0] / CELL)} ${Math.floor(c.p[2] / CELL)}`, part: { vertices: bar.positions, normals: bar.normals, uvs: bar.uvs, indices: bar.indices }, paint: c.coping ? 'coping' : 'rail', id: paints.nextId() });
        return;
      }
      if (c.t !== 'mesh' || c.paint === undefined || c.invisible && !loose) return;
      const part = placed(c), casts = c.castShadow !== false, cloth = look.cloths[c.paint], hangs = cloth && hung(part, cloth);
      if (!loose && hangs) { cloths.push(hangs); return; }
      const asked = look.paints[c.paint];
      if (!loose && asked?.water) { ponds.push(part); return; }
      const key = `${c.grp ?? 0}|${c.nm ?? index}|${c.paint}|${copy}`, paint = cloth && !(loose && hangs) ? cloth.colour : c.paint; let id = ids.get(key);
      if (!id) ids.set(key, id = paints.nextId());
      if (loose) { // (picked, moved and measured one by one)
        const size = hangs?.corners ? [6, 6] : hangs ? [hangs.width, hangs.height] : [1, 1], own = { ...part, vertices: Array.from(part.vertices, (v, i) => v - c.p[i % 3]), uvs: Array.from(part.uvs ?? [], (n, i) => n * size[i % 2]) }, batch = new ToonBatch(paints); batch.add(own, paint, id);
        const mesh = batch.mesh(c.nm ?? c.paint, casts, true);
        if (!mesh) return;
        mesh.position.set(...c.p); mesh.userData.visualOnly = false; mesh.userData.editorIdx = index; mesh.userData.edgeGrinding = false; // (as in play: nothing here is ground by itself, and looking for edges took eleven of an edit's fifteen seconds)
        if (c.invisible) { // (only felt: it shows as a ghost while it is edited, as unseen walls do elsewhere)
          mesh.material = ghost ??= paints.own(new THREE.MeshBasicMaterial({ color: 0x64d8ff, transparent: true, opacity: .22, depthWrite: false })); mesh.visible = mesh.castShadow = false; mesh.userData.editorGhost = true;
        }
        if (isParkGround(c)) level.groundMeshes.push(mesh);
        this.show(mesh);
        return;
      }
      const body = `${c.grp ?? 0}|${c.nm ?? index}|${copy}`, pieces = bodies.get(body);
      if (pieces) pieces.push(drawn.length); else bodies.set(body, [drawn.length]);
      drawn.push({ cell: `${casts ? 'casts' : 'lies'} ${Math.floor(c.p[0] / CELL)} ${Math.floor(c.p[2] / CELL)}`, part, paint, id });
    }));
    // (a body's light is worked out over the whole of it, so its shade runs on across its bands and wherever it was cut)
    for (const body of bodies.values()) bodyNormals(body.map(i => drawn[i].part)).forEach((normals, k) => { drawn[body[k]].part.normals = normals; });
    for (const { cell, part, paint, id } of drawn) {
      let batch = batches.get(cell);
      if (!batch) batches.set(cell, batch = new ToonBatch(paints));
      batch.add(part, paint, id);
    }
    for (const [cell, batch] of batches) { this.triangles += batch.triangles; this.show(batch.mesh(`Toon park ${cell}`, cell.startsWith('casts'))); }
    this.show(toonPond(paints, ponds, { ...look.sea, horizon: this.sky.horizon }));
    this.show(toonCloths(paints, cloths));
    for (const [kind, places] of plants) for (const plant of this.grown(kind, places)) this.show(plant);
  }

  /** Plants of one kind, in the look's own shapes and paints. */
  private grown(kind: string, places: readonly PlantPlace[]): THREE.InstancedMesh[] {
    const { paints, look } = this;
    if (kind === 'palm') return toonPalms(paints, places, look.palm);
    const tree = kind === 'jungletree' ? toonTrees(paints, places, 'shade', look.tree) : kind === 'pine' ? toonTrees(paints, places, 'pine', look.pine) : kind === 'tree' ? toonTrees(paints, places, 'round', look.round) : null;
    const made = tree ?? (look.plants[kind] ? toonClumps(paints, places, look.plants[kind], `Toon ${kind}`) : null);
    return made ? [made] : [];
  }

  get diagnostics(): { colliders: number; faces: number; rails: number; copings: number; triangles: number; draws: number } | null {
    return this.adopted && { colliders: this.adopted.colliders, faces: this.adopted.faces, rails: this.adopted.rails, copings: this.adopted.copings.length, triangles: this.triangles, draws: this.made.length };
  }

  /** (what else moves of it, cloth, sea and clouds, moves with the picture, by the clock: the sky tells it when a frame is drawn) */
  update(dt: number): void { this.wrecks?.update(dt); }

  dispose(): void {
    for (const object of this.made) object.removeFromParent();
    this.wrecks?.dispose(); this.wrecks = null;
    for (const mesh of this.adopted?.solids ?? []) {
      mesh.removeFromParent(); mesh.geometry.dispose();
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material?.dispose();
    }
    this.sky.sky.dispose(); this.paints.dispose();
    this.made.length = 0; this.adopted = null;
  }
}
