import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CarlisleMarineNet, marineFrameHeight, type MarineNetLayout } from './carlisleMarineNet';
import { plainSpring, trampolineFloorClearance } from './ropeTrampolines';
import { trampolineSurfacePresentations } from './trampolineSurface';
import type { CustomComponent, CustomLevelData } from './level';

/**
 * THE TOON TRAMPOLINE: the default spring in a park of the archived Shopify skate build
 * (a level with `shopifyPark` or `shopifySet`). An explicit wood finish keeps the
 * knotted rope bed and timber frame under the same toon light.
 *
 * A fat round cushion in the pad's own colour (the component's `color`), a dark bed with a pale ring and spot to aim
 * at, cream skirts and four stubby dark legs, each its own piece so that the park's toon light gives it a line of ink
 * of its own. All of it is lit paint: under the Shopify toon pipeline it takes the park's two tones and outlines, and
 * without it (a lite or no-toon view) it is the same colours in the game's ordinary light.
 *
 * Only the look changes, as with the rope trampoline: the pad's own box is still the floor, the wall and the spring,
 * and the whole of its top still throws a body that lands on it. The bed gives under a walker's weight and dips and
 * rings when it throws somebody, but no further than whatever lies under it.
 */

function cushionSpring(c: CustomComponent | undefined): boolean {
  return plainSpring(c) && c?.tex !== 'wood';
}

/** The cushion round the bed, as a share of the pad's shorter side, and its limits in metres. */
const RIM = { share: 0.06, min: 0.3, max: 0.8 };
/** How tall the cushion is, and how far it stands over the pad's top (where a walker stands). */
const CUSHION = { tall: 0.3, proud: 0.1 };
/** How far the bed runs in under the cushion, so that its edge never shows as it dips. */
const TUCK = 0.15;
/** The archive's own paint (its pennants and screen cards, shopifyParkMotion.ts and shopifyParkVisual.ts). */
const PAINT = { cushion: '#FB6B58', bed: '#2B0037', mark: '#F4E9C2', skirt: '#F4E9C2', legs: '#2B0037' };

interface Entry {
  mesh: THREE.Mesh;
  material: THREE.Material | THREE.Material[];
  mount: THREE.Group;
  net: CarlisleMarineNet;
  impact: number;
  thick: number;
  well: THREE.Mesh;
  measured: boolean;
}

class ShopifyTrampolines {
  readonly diagnostics = { pads: 0 };
  private readonly paints = new Map<string, THREE.MeshLambertMaterial>();
  private readonly entries: Entry[] = [];
  private readonly probe = new THREE.Raycaster();

  constructor(data: CustomLevelData, private readonly ground: THREE.Object3D[]) {
    for (const object of ground) {
      const pad = object as THREE.Mesh;
      if (!pad.isMesh || pad.userData.trampolineBounce === undefined || trampolineSurfacePresentations.has(pad)) continue;
      const c = data.components[pad.userData.editorIdx];
      if (!c || !cushionSpring(c)) continue;
      const [w, authored, d] = c.s ?? (c.t === 'mover' ? [6, 0.8, 6] : [5, 0.45, 5]);
      const thick = Math.max(0.08, authored), top = thick / 2;
      const rim = THREE.MathUtils.clamp(Math.min(w, d) * RIM.share, RIM.min, RIM.max), inset = rim - TUCK;
      const mount = new THREE.Group();
      mount.name = 'Toon trampoline';
      mount.userData.visualOnly = true;
      pad.add(mount);
      const layout: MarineNetLayout = { key: 'framed', bounds: [-w / 2 + inset, w / 2 - inset, -d / 2 + inset, d / 2 - inset], eyes: [], corners: [w / 2, d / 2] };
      const net = new CarlisleMarineNet(w, d, marineFrameHeight(w, d), 'toon', layout, { bed: PAINT.bed, mark: PAINT.mark });
      net.group.position.y = top + 0.02;
      mount.add(net.group);
      const cushion = c.color ?? PAINT.cushion;
      const well = this.frame(mount, w, thick, d, rim, cushion);
      this.entries.push({ mesh: pad, material: pad.material, mount, net, impact: pad.userData.trampolineVisualImpact?.id ?? 0, thick, well, measured: false });
      // The pad is not drawn, but it keeps a material that is its own in everything else: its colour and
      // its texture kind are what a level editor reads back off it.
      const unseen = (Array.isArray(pad.material) ? pad.material[0] : pad.material).clone();
      unseen.colorWrite = false; unseen.depthWrite = false;
      pad.material = unseen;
      trampolineSurfacePresentations.set(pad, net);
      pad.userData.toonTrampoline = net.diagnostics;
      this.diagnostics.pads++;
    }
  }

  private paint(color: string): THREE.MeshLambertMaterial {
    let material = this.paints.get(color);
    if (!material) this.paints.set(color, material = new THREE.MeshLambertMaterial({ color }));
    return material;
  }

  /** The cushion, skirts and legs round the bed, and the dark of the well under it. Returns the well. */
  private frame(mount: THREE.Group, w: number, thick: number, d: number, rim: number, cushionColor: string): THREE.Mesh {
    const top = thick / 2, under = top + CUSHION.proud - CUSHION.tall, round = Math.min(0.12, rim * 0.4);
    const add = (pieces: THREE.BufferGeometry[], color: string, name: string): void => {
      const mesh = new THREE.Mesh(mergeGeometries(pieces), this.paint(color));
      pieces.forEach(piece => piece.dispose());
      mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true;
      mount.add(mesh);
    };
    const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number, radius = round): THREE.BufferGeometry =>
      (radius > 0 ? new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(radius, sx / 2, sy / 2, sz / 2) - 0.001) : new THREE.BoxGeometry(sx, sy, sz)).translate(x, y, z);
    // The cushion: four fat rounded bolsters round the pad's own edge, the long ones over the short ones' ends.
    const cy = under + CUSHION.tall / 2;
    add([
      box(w, CUSHION.tall, rim, 0, cy, -(d / 2 - rim / 2)), box(w, CUSHION.tall, rim, 0, cy, d / 2 - rim / 2),
      box(rim, CUSHION.tall, d - rim * 1.5, -(w / 2 - rim / 2), cy, 0), box(rim, CUSHION.tall, d - rim * 1.5, w / 2 - rim / 2, cy, 0),
    ], cushionColor, 'Toon trampoline: cushion');
    // Under the cushion the pad is a wall, so it is skirted: the bed is not a roof that can be walked under.
    const tall = under + thick / 2, sy = -thick / 2 + tall / 2, skin = 0.1, back = rim * 0.35;
    if (tall > 0.05) {
      add([
        box(w - back * 2, tall, skin, 0, sy, -(d / 2 - back - skin / 2), 0), box(w - back * 2, tall, skin, 0, sy, d / 2 - back - skin / 2, 0),
        box(skin, tall, d - back * 2, -(w / 2 - back - skin / 2), sy, 0, 0), box(skin, tall, d - back * 2, w / 2 - back - skin / 2, sy, 0, 0),
      ], PAINT.skirt, 'Toon trampoline: skirts');
      // A stubby leg at each corner, standing just proud of the skirts.
      const leg = THREE.MathUtils.clamp(rim * 0.9, 0.3, 0.6), out = rim * 0.15;
      add([-1, 1].flatMap(sx => [-1, 1].map(sz =>
        box(leg, tall, leg, sx * (w / 2 - out - leg / 2), sy, sz * (d / 2 - out - leg / 2), Math.min(0.1, leg * 0.3)))), PAINT.legs, 'Toon trampoline: legs');
    }
    const well = new THREE.Mesh(new THREE.PlaneGeometry(w - back * 2, d - back * 2), this.paint(PAINT.bed));
    well.rotation.x = -Math.PI / 2;
    well.position.y = -thick / 2 + 0.02;
    well.name = 'Toon trampoline: the dark under the bed';
    mount.add(well);
    return well;
  }

  /** What lies under the bed, measured once the whole course (the park's ground with it) is built: see the rope trampoline's. */
  private measure(entry: Entry): void {
    entry.measured = true;
    const { mesh, thick, net, well } = entry;
    const clear = trampolineFloorClearance(mesh, thick, net.bounds, this.ground, this.probe);
    well.visible = clear > thick + 0.03;
    net.setFloor(Math.max(0, Math.min(clear, thick) - 0.05));
    mesh.userData.toonTrampolineClearance = Number.isFinite(clear) ? clear : null;
  }

  update(dt: number): void {
    for (const entry of this.entries) {
      if (!entry.measured) this.measure(entry);
      const impact = entry.mesh.userData.trampolineVisualImpact;
      if (impact && impact.id !== entry.impact) { entry.impact = impact.id; entry.net.impact(impact.x, impact.z, impact.speed); }
      entry.net.update(dt);
    }
  }

  dispose(): void {
    for (const { mesh, material, mount, net } of this.entries) {
      trampolineSurfacePresentations.delete(mesh);
      delete mesh.userData.toonTrampoline; delete mesh.userData.toonTrampolineClearance;
      net.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.material = material;
      mount.traverse(object => { const m = object as THREE.Mesh; if (m.isMesh && !m.geometry.userData.shared) m.geometry.dispose(); });
      mount.removeFromParent();
    }
    this.entries.length = 0;
    for (const material of this.paints.values()) material.dispose();
    this.paints.clear();
  }
}

/** Dress, in a Shopify park's toon look, every trampoline of the course that nothing else has dressed. */
export function createShopifyTrampolines(data: CustomLevelData, ground: THREE.Object3D[]): ShopifyTrampolines | null {
  if (!data.shopifyPark && !data.shopifySet) return null;
  const plain = ground.some(object => object.userData.trampolineBounce !== undefined && !trampolineSurfacePresentations.has(object)
    && cushionSpring(data.components[object.userData.editorIdx]));
  return plain ? new ShopifyTrampolines(data, ground) : null;
}
