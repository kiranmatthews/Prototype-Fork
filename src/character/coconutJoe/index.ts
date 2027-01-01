import { Group, Mesh, MirroredRepeatWrapping, Texture, TextureLoader } from 'three';
import { characterElasticityAmplitudes } from '../../animation/elasticity';
import { clamp, resolveFace, type Side, type Weights } from './controls';
import { Husk } from './husk';
import { addFeatures } from './features';
import { addTuft } from './tuft';
import { Surface } from './surface';
import { coconutInk, contour } from './ink';

export { CONTROLS, CONTROL_GROUPS, poses, type Weights, type Control } from './controls';
export type Flex = { compression?: number; sway?: number; bend?: number; recoil?: number };

/** One floating cast member. Authored +Z forward, Y up. Place the root in
 * the shot. The child pivot plays the acting without moving that anchor. */
export class CoconutJoe {
  readonly root = new Group();
  readonly pivot = new Group();
  readonly skin = new Surface();
  readonly material;
  readonly triangles: number;
  readonly outline = contour();
  readonly elasticity = [...characterElasticityAmplitudes('coconut-joe')];

  constructor(radii: Int8Array, readonly texture: Texture) {
    this.root.name = 'Coconut Joe';
    this.pivot.name = 'Joe • performance';
    this.root.add(this.pivot);
    const shell = new Husk(radii);
    shell.addShell(this.skin);
    addFeatures(this.skin,shell);
    addTuft(this.skin,shell);
    this.skin.finish({face:resolveFace({}),squash:0,bend:0,sway:0,spring:0});
    texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
    texture.anisotropy = 4;
    this.material = coconutInk(texture);
    this.triangles = this.skin.geometry.index!.count/3;
    const mesh = new Mesh(this.skin.geometry,this.material);
    mesh.name = 'Joe • carved shell';
    mesh.castShadow = true;
    const stroke = new Mesh(this.skin.geometry,this.outline);
    stroke.name = 'Joe • linework';
    this.pivot.add(mesh,stroke);
  }

  apply(weights: Weights, flex: Flex = {}) {
    const face = resolveFace(weights);
    const [shell,side,forward,plume] = this.elasticity;
    const sway = side*clamp(flex.sway??0,-1,1);
    const bend = forward*clamp(flex.bend??0,-1,1);
    const squash = shell*clamp((flex.compression??0)+face.tense*.79,-1,1);
    this.skin.apply({face,squash,sway,bend,spring:plume*clamp(flex.recoil??0,-1,1)});
    const shade = (which:string, p:Side) => this.material.uniforms[which].value.set(
      p.inner,p.outer,.035*p.wide-.07*p.down+.025*p.lookY,face.knit);
    shade('leftBrow',face.left);
    shade('rightBrow',face.right);
  }

  dispose() {
    this.root.removeFromParent();
    this.skin.geometry.dispose();
    this.material.dispose();
    this.outline.dispose();
    this.texture.dispose();
  }
}

export async function createCoconutJoe() {
  const base = import.meta.env.BASE_URL+'characters/coconut-joe/';
  const [field,texture] = await Promise.all([
    fetch(base+'husk.bin').then(response => {
      if (!response.ok) throw new Error('Could not load the Coconut Joe mesh');
      return response.arrayBuffer();
    }),
    new TextureLoader().loadAsync(base+'coir.webp'),
  ]);
  return new CoconutJoe(new Int8Array(field), texture);
}
