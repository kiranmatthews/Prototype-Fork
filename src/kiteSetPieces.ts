import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { puffs } from './puffs';
import { sfx } from './audio';
import type { KiteSetPiece, KiteSetPieceKey } from './kiteRoute';

const ease = (k: KiteSetPieceKey, t: number): number =>
  k.ease === 'linear' ? t : k.ease === 'in' ? t * t : k.ease === 'out' ? 1 - (1 - t) ** 2 : t * t * (3 - 2 * t);

/**
 * ONE-SHOT MOVING SCENERY on a kite route: a tower that topples, a boom that swings.
 *
 * The piece is a named pivot (`set piece: <id>`) with its greybox meshes parented under it, and only that
 * pivot is animated. To dress one, give it an `asset`: the model's origin goes on the pivot, it inherits the
 * same motion and the greybox is hidden. The pieces are PICTURE ONLY. Whatever the finished pose is ridden
 * on or blocked by is an ordinary (usually invisible) component standing there from the start, so a respawn,
 * a slow rider and a swapped model all meet the same collision.
 */
export class KiteSetPieces {
  readonly pieces: { data: KiteSetPiece; pivot: THREE.Group; age: number; next: number }[] = [];
  /** Falling camera knock, 0..1. */
  shake = 0;
  constructor(root: THREE.Object3D, data: readonly KiteSetPiece[], groupOf: (object: THREE.Object3D) => number | undefined, disposed: () => boolean) {
    const byGroup = new Map<number, THREE.Object3D[]>();
    for (const child of [...root.children]) {
      const group = groupOf(child);
      if (group === undefined) continue;
      const list = byGroup.get(group); if (list) list.push(child); else byGroup.set(group, [child]);
    }
    for (const piece of data) {
      const pivot = new THREE.Group();
      pivot.name = `set piece: ${piece.id}`; pivot.position.fromArray(piece.pivot);
      root.add(pivot); pivot.updateMatrixWorld(true);
      const meshes = byGroup.get(piece.grp) ?? [];
      for (const mesh of meshes) { mesh.updateMatrixWorld(true); pivot.attach(mesh); mesh.traverse(o => { o.matrixAutoUpdate = true; o.frustumCulled = false; }); }
      this.pieces.push({ data: piece, pivot, age: -1, next: 0 });
      if (piece.asset) void new GLTFLoader().loadAsync(import.meta.env.BASE_URL + piece.asset).then(({ scene }) => {
        if (disposed()) return;
        for (const mesh of meshes) mesh.visible = false;
        pivot.add(scene);
      }).catch(error => console.warn(`[set piece] ${piece.id}: ${piece.asset} did not load, keeping its greybox`, error));
    }
  }

  private pose(piece: KiteSetPieces['pieces'][number]): void {
    const { keys, pivot: base } = piece.data;
    const age = Math.max(0, piece.age);
    let from: KiteSetPieceKey = { t: 0 }, to = keys[0];
    for (const k of keys) { if (k.t > age) { to = k; break; } from = to = k; }
    const t = to === from || to.t <= from.t ? 1 : ease(to, (age - from.t) / (to.t - from.t));
    const mix = (key: 'p' | 'r', i: number): number => THREE.MathUtils.lerp(from[key]?.[i] ?? 0, to[key]?.[i] ?? 0, t);
    piece.pivot.position.set(base[0] + mix('p', 0), base[1] + mix('p', 1), base[2] + mix('p', 2));
    const r = THREE.MathUtils.DEG2RAD;
    piece.pivot.rotation.set(mix('r', 0) * r, mix('r', 1) * r, mix('r', 2) * r);
    piece.pivot.updateMatrixWorld(true);
  }

  /** Carry the point reached in a keyed animation, including which
   * impacts have fired. Repose the new pivot without firing them again. */
  inheritPlaytestState(old: KiteSetPieces | null, distance: number): void {
    this.reset(distance);
    if (!old) return;
    this.shake = old.shake;
    const before = new Map(old.pieces.map(piece => [JSON.stringify(piece.data),piece]));
    for (const piece of this.pieces) {
      const match = before.get(JSON.stringify(piece.data));
      if (!match) continue;
      piece.age = match.age;
      piece.next = match.next;
      this.pose(piece);
    }
  }

  /** Pieces behind a restart stand finished; the ones ahead wait again. */
  reset(distance: number): void {
    this.shake = 0;
    for (const piece of this.pieces) {
      const done = distance > piece.data.trigger + 1;
      piece.age = done ? 1e3 : -1; piece.next = done ? piece.data.keys.length : 0;
      this.pose(piece);
    }
  }

  update(dt: number, distance: number): void {
    this.shake = Math.max(0, this.shake - dt * 1.7);
    for (const piece of this.pieces) {
      const { keys, trigger } = piece.data;
      if (piece.age < 0) { if (distance < trigger) continue; piece.age = 0; }
      if (piece.next >= keys.length && piece.age > keys[keys.length - 1].t) continue;
      piece.age += dt; this.pose(piece);
      while (piece.next < keys.length && piece.age >= keys[piece.next].t) {
        const hit = keys[piece.next++].hit;
        if (!hit) continue;
        this.shake = Math.min(1, Math.max(this.shake, hit * .7));
        const box = new THREE.Box3().setFromObject(piece.pivot), size = box.getSize(new THREE.Vector3());
        for (let i = 0; i < 5; i++) puffs.burst('dustLandHeavy', box.min.x + size.x * (i + .5) / 5, box.min.y + .2, box.min.z + size.z * (i + .5) / 5,
          { strength: 1 + hit, count: 7, groundY: box.min.y, surface: 'stone', ambient: true });
        sfx.play('tntBoom', .32 * hit, .5);
      }
    }
  }
}
