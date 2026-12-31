import * as THREE from 'three';
import type { CustomComponent } from './level';

type Block = THREE.Mesh & { boundingSphere?: THREE.Sphere };
interface Row {
  block: Block;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshPhongMaterial;
  size: THREE.Vector3;
  batched: boolean;
  /** The pose and colour its cell was last written with. */
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
  color: THREE.Color;
}
interface Cell { mesh: THREE.InstancedMesh; rows: Row[] }

/** Cell width in metres: wide, for a block is only twelve triangles, but near cells still draw first. */
const CELL = 64;
/** The settings of a plain block. One with any other setting may change its look in play and draws itself. */
const PLAIN = new Set(['t', 'p', 's', 'yaw', 'color', 'tex', 'nm', 'grp', 'edgeGrinding', 'solid']);
/** What two materials of the same look may differ in. */
const OWN = new Set(['uuid', 'name', 'color', 'version', 'userData', '_listeners']);
/** Three.js culls a mesh by its own bounding sphere if it has one, and no view reaches this one. */
const NOWHERE = new THREE.Sphere(new THREE.Vector3(), -Infinity);

const has = (object: object, key: string): boolean => Object.prototype.hasOwnProperty.call(object, key);

/** The size of a box that is the unit cube stretched, corner for corner, or null. */
function sizeOf(geometry: THREE.BufferGeometry, cube: THREE.BufferGeometry): THREE.Vector3 | null {
  const at = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const unit = cube.getAttribute('position'), facing = cube.getAttribute('normal');
  if (at?.count !== unit.count || normal?.count !== unit.count || geometry.index?.count !== cube.index!.count) return null;
  const size = new THREE.Vector3(Math.abs(at.getX(0)), Math.abs(at.getY(0)), Math.abs(at.getZ(0))).multiplyScalar(2);
  for (let i = 0; i < unit.count; i++)
    if (at.getX(i) !== unit.getX(i) * size.x || at.getY(i) !== unit.getY(i) * size.y || at.getZ(i) !== unit.getZ(i) * size.z ||
      normal.getX(i) !== facing.getX(i) || normal.getY(i) !== facing.getY(i) || normal.getZ(i) !== facing.getZ(i)) return null;
  return size;
}

/** Everything about a flat opaque material but its colour, or null for any other material. */
function lookOf(material: THREE.Material | THREE.Material[]): string | null {
  if (Array.isArray(material) || !(material as THREE.MeshPhongMaterial).isMeshPhongMaterial || material.transparent || !material.visible ||
    has(material, 'onBeforeCompile') || has(material, 'customProgramCacheKey')) return null;
  const look: unknown[] = [];
  for (const [key, value] of Object.entries(material)) {
    if (OWN.has(key)) continue;
    if ((value as THREE.Texture | null)?.isTexture) return null;
    look.push(key, (value as THREE.Color | null)?.isColor ? (value as THREE.Color).toArray() : value);
  }
  return JSON.stringify(look);
}

/**
 * Presentation-only instancing for the plain blocks of a grey box that asks for it (`batchedBlocks`).
 *
 * A grey box is made of hundreds of flat-coloured boxes that differ only in
 * size, place and colour, and each of them costs a draw of its own. Here they
 * are drawn by the cell, as instances of one cube. They come after everything
 * that draws itself, and no longer in the order of the list. Where depth cannot
 * decide, another colour may win: where two lie in one plane, and from far away
 * also where one lies a little in front of the other (5 cm from 290 m, 15 cm
 * from 500 m).
 *
 * Every block keeps its mesh and material, visible and in place: support, side
 * contact, grind edges, rays, the shoreline and shadow flags all read them. The
 * mesh is only culled from every view. A block that hides, moves, changes
 * colour or is given another material is followed at the next view update.
 */
export class PlainBlockBatch {
  readonly root = new THREE.Group();
  private readonly cells: Cell[] = [];
  private readonly drawCells = new WeakMap<THREE.Mesh, THREE.InstancedMesh>();
  private readonly cube = new THREE.BoxGeometry(1, 1, 1);
  private readonly materials = new Map<string, THREE.MeshPhongMaterial>();
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private disposed = false;

  constructor(private readonly owner: THREE.Object3D, components: readonly CustomComponent[]) {
    this.root.name = 'Batched plain blocks';
    this.root.userData.assetBatchRoot = true;
    this.root.userData.editorGhost = true;
    const uses = new Map<THREE.Material, number>();
    owner.traverse(object => {
      const material = (object as THREE.Mesh).material;
      if (material) for (const one of Array.isArray(material) ? material : [material]) uses.set(one, (uses.get(one) ?? 0) + 1);
    });
    const groups = new Map<string, { look: string; rows: Row[] }>();
    for (const block of owner.children as Block[]) {
      const component = block.isMesh ? components[block.userData.editorIdx] : undefined;
      if (!component || (component.t !== 'platform' && component.t !== 'wall') || component.tex !== 'solid' ||
        Object.keys(component).some(key => !PLAIN.has(key))) continue;
      if (!block.visible || !block.matrixAutoUpdate || block.boundingSphere || block.customDepthMaterial ||
        block.customDistanceMaterial || has(block, 'onBeforeRender')) continue;
      const look = lookOf(block.material), size = look && sizeOf(block.geometry, this.cube);
      if (!look || !size || uses.get(block.material as THREE.Material) !== 1) continue;
      const { noShadow, castShadow, receiveShadow } = block.userData;
      const key = [Math.floor(block.position.x / CELL), Math.floor(block.position.z / CELL), block.layers.mask, block.renderOrder,
        noShadow, castShadow, receiveShadow, look].join(':');
      const group = groups.get(key) ?? { look, rows: [] };
      group.rows.push({ block, geometry: block.geometry, material: block.material as THREE.MeshPhongMaterial, size, batched: false,
        position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(), color: new THREE.Color() });
      groups.set(key, group);
    }
    for (const { look, rows } of groups.values()) {
      if (rows.length < 2) continue; // a single block gains nothing
      const source = rows[0].block;
      let material = this.materials.get(look);
      if (!material) {
        material = rows[0].material.clone();
        material.color.setRGB(1, 1, 1); // every instance brings its own
        material.name = 'Plain blocks';
        this.materials.set(look, material);
      }
      const mesh = new THREE.InstancedMesh(this.cube, material, rows.length);
      for (const { block } of rows) mesh.position.addScaledVector(block.position, 1 / rows.length);
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      mesh.name = 'Batched plain blocks';
      mesh.userData.editorGhost = true;
      mesh.userData.noWaterShore = true;
      mesh.userData.visualOnly = true;
      mesh.raycast = () => {}; // rays meet the blocks themselves
      mesh.layers.mask = source.layers.mask;
      mesh.renderOrder = source.renderOrder;
      this.root.add(mesh);
      for (const row of rows) this.drawCells.set(row.block, mesh);
      this.cells.push({ mesh, rows });
    }
    owner.add(this.root);
    this.sync();
  }

  sync(): void {
    if (this.disposed) return;
    this.root.visible = true; // leaving the editor hides all its ghosts, and these are marked as such
    for (const cell of this.cells) {
      let stale = false;
      for (const row of cell.rows) {
        const { block, material } = row;
        const batched = block.visible && block.parent === this.owner && block.material === material &&
          block.geometry === row.geometry && material.visible && !material.transparent;
        if (batched !== row.batched) {
          row.batched = batched;
          if (batched) block.boundingSphere = NOWHERE; else delete block.boundingSphere;
          stale = true;
        } else if (batched && !(row.position.equals(block.position) && row.quaternion.equals(block.quaternion) &&
          row.scale.equals(block.scale) && row.color.equals(material.color))) stale = true;
      }
      if (stale) this.write(cell);
      cell.mesh.visible = cell.mesh.count > 0;
      // Follow the native flags after the app's shadow-policy pass.
      cell.mesh.castShadow = cell.rows[0].block.castShadow;
      cell.mesh.receiveShadow = cell.rows[0].block.receiveShadow;
    }
  }

  private write({ mesh, rows }: Cell): void {
    let count = 0;
    for (const row of rows) {
      if (!row.batched) continue;
      const { block } = row;
      row.position.copy(block.position);
      row.quaternion.copy(block.quaternion);
      row.scale.copy(block.scale);
      row.color.copy(row.material.color);
      this.matrix.compose(this.at.copy(block.position).sub(mesh.position), block.quaternion, this.size.copy(row.size).multiply(block.scale));
      mesh.setMatrixAt(count, this.matrix);
      mesh.setColorAt(count++, row.color);
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (count) mesh.computeBoundingSphere();
  }

  drawFor(block: THREE.Mesh): THREE.Mesh | undefined {
    if (this.disposed || (block as Block).boundingSphere !== NOWHERE) return;
    return this.drawCells.get(block);
  }

  /** One cell of each look, for the covered warm-up: every cell may lie outside the first view. */
  get samples(): THREE.InstancedMesh[] {
    return [...new Map(this.cells.map(({ mesh }) => [mesh.material, mesh])).values()];
  }

  get diagnostics(): { cells: number; capacity: number; visible: number } {
    return {
      cells: this.cells.length,
      capacity: this.cells.reduce((n, c) => n + c.rows.length, 0),
      visible: this.cells.reduce((n, c) => n + c.mesh.count, 0),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const { mesh, rows } of this.cells) {
      for (const { block, batched } of rows) if (batched) delete block.boundingSphere;
      mesh.dispose();
    }
    for (const material of this.materials.values()) material.dispose();
    this.cube.dispose();
    this.root.removeFromParent();
    this.root.clear();
    this.cells.length = 0;
  }
}
