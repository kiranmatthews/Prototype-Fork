import * as THREE from 'three';
import type { TitleIsland } from '../worldMap';
import type { titleCamera } from './sequence';

/**
 * A camera on the actual campaign diorama. Borrow its complete geometry,
 * materials and wind clocks. Only transforms, instance buffers and lighting
 * belong to this view. The live map, its riders and its camera are untouched.
 */
export class IslandShot {
  private readonly world = new THREE.Scene();
  private readonly sun = new THREE.DirectionalLight(0xffedc7, 2.85);
  private readonly centre: THREE.Vector3;
  private disposed = false;
  private dirty = true;
  readonly camera = new THREE.PerspectiveCamera(46, 1, 1, 450);
  readonly target = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  ready = false;
  frames = 0;
  meshes = 0;

  constructor(private readonly island: TitleIsland) {
    this.centre = new THREE.Vector3(...island.centre);
    this.target.texture.name = 'Title.Motu.Colour';
    this.target.depthTexture!.name = 'Title.Motu.Depth';
    const fill = new THREE.DirectionalLight(0xfff1db, 1.0);
    fill.position.set(24, 18, -40);
    this.sun.position.copy(this.centre).add(new THREE.Vector3(-64, 124, 78));
    this.sun.target.position.copy(this.centre);
    this.sun.castShadow = true;
    // The sun is fixed in the world. One island-sized shadow map stays valid
    // for the entire orbit, including when the camera rounds the headland.
    const shadow = this.sun.shadow;
    Object.assign(shadow.camera, { left: -76, right: 76, bottom: -76, top: 76, near: 1, far: 300 });
    shadow.camera.updateProjectionMatrix();
    shadow.mapSize.set(2048, 2048);
    shadow.bias = -.00032;
    shadow.normalBias = .065;
    shadow.autoUpdate = false;
    this.world.add(new THREE.HemisphereLight(0xdcedff, 0xc59a68, 1.35), this.sun, this.sun.target, fill);

    // Streaming never owns the input lock. A failed optional landmark leaves
    // the rest of the island usable. A retired title cannot attach late loads.
    void island.ready.then(() => {
      if (this.disposed) return;
      for (const root of island.roots) this.world.add(root.clone());
      for (const cell of island.planting.root.children) {
        if (cell.position.distanceToSquared(this.centre) < 80 * 80) this.world.add(cell.clone());
      }
      this.world.traverseVisible(item => { if (item instanceof THREE.Mesh) this.meshes++; });
      this.world.updateMatrixWorld(true);
      this.world.matrixWorldAutoUpdate = false;
      this.ready = true;
      this.invalidate();
    });
  }

  invalidate() {
    this.dirty = true;
    this.sun.shadow.needsUpdate = true;
  }

  render(renderer: THREE.WebGLRenderer, size: THREE.Vector2, pose: ReturnType<typeof titleCamera>, dt: number) {
    const { camera, target } = this;
    camera.aspect = size.x / size.y;
    camera.fov = pose.fov;
    camera.position.set(pose.x, pose.y, pose.z).add(this.centre);
    camera.rotation.set(-pose.pitch * Math.PI / 180, pose.yaw * Math.PI / 180, -pose.roll * Math.PI / 180, 'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (!this.ready) return;
    if (!this.dirty && dt === 0 && target.width === size.x && target.height === size.y) return;
    this.island.planting.update(dt);
    target.setSize(size.x, size.y);
    renderer.setRenderTarget(target);
    renderer.autoClear = true;
    renderer.render(this.world, camera);
    this.dirty = false;
    this.frames++;
  }

  dispose() {
    this.disposed = true;
    this.target.dispose();
    this.sun.shadow.dispose();
    this.world.traverse(item => { if (item instanceof THREE.InstancedMesh) item.dispose(); });
    this.world.clear();
  }
}
