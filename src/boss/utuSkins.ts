import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { touchControlsRequested } from '../touch';
import type { UtuKoala } from './utuKoala';
import { artUniforms, gangArt, gangPatch, inkSheet } from './utuInk';
import { UtuKit, utuMaterial, type UtuMaterial } from './utuPaint';

// THE UTU BOYS' SKINS. Each is one skinned mesh, sculpted by tools/utu-boys/sculpt.mjs on the bones of utuKoala.ts
// (public/enemies/utu-boys/<name>.glb); a modelled character with the same bone names can take a file's place. The eyes,
// their lids and the brows are drawn here, because they act.

const LOOK = {
  Torch: { iris: '#ff9d1e', lid: '#6b5f5c', brow: '#2e2524', brows: .22, patch: false },
  Lash: { iris: '#f4315c', lid: '#566581', brow: '#a3163a', brows: .3, patch: true },
  Brute: { iris: '#ffc21f', lid: '#565055', brow: '#4a2412', brows: .2, patch: false },
} as const;

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

/** One eye, looking out along +Z: white, a hot iris and a pinprick pupil. */
function eyeball(r: number, iris: string): THREE.BufferGeometry {
  const white = new THREE.Color('#fff2cf'), hot = new THREE.Color(iris), rim = hot.clone().multiplyScalar(.42), dark = new THREE.Color('#120a0c'), red = new THREE.Color('#e39a86');
  return new UtuKit().add(new THREE.SphereGeometry(r, 26, 22).rotateX(Math.PI / 2), (x, y, z, out) => {
    const a = Math.acos(clamp(z / Math.hypot(x, y, z), -1, 1));
    if (a < .2) out.copy(dark); else if (a < .43) out.copy(hot); else if (a < .54) out.copy(rim); else out.copy(white).lerp(red, clamp((a - .7) * .7, 0, .8));
  }, 'gloss').build();
}
/** An eyelid: the upper half of a slightly bigger ball. */
const lidShell = (r: number, color: string, brim: string): THREE.BufferGeometry => {
  const c = new THREE.Color(color), e = new THREE.Color(brim);
  return new UtuKit().add(new THREE.SphereGeometry(r, 20, 9, 0, Math.PI * 2, 0, Math.PI / 2), (_x, y, _z, out) => { out.copy(c).lerp(e, y < r * .14 ? .75 : 0); }, 'skin').build();
};

export class UtuFace {
  private readonly group = new THREE.Group();
  private readonly eyes: { s: number; ball: THREE.Mesh; upper: THREE.Mesh; lower: THREE.Mesh; brow: THREE.Mesh; blind: boolean }[] = [];
  private readonly made: THREE.BufferGeometry[] = [];
  private readonly shine: UtuMaterial;
  private t = 0;

  constructor(private readonly k: UtuKoala, skin: UtuMaterial) {
    const R = k.build.skull, look = LOOK[k.build.name], r = .235 * R;
    this.shine = utuMaterial();
    const ball = eyeball(r, look.iris), lid = lidShell(r * 1.1, look.lid, look.brow);
    // A brow: a ridge of tufts, thick at the nose and swept up and out.
    const tuft = new UtuKit().add(new THREE.CapsuleGeometry(.06 * R, .26 * R, 4, 8).rotateZ(Math.PI / 2), look.brow, 'fur');
    for (let i = 0; i < 6; i++) { const u = -.17 + i * .075, l = (.24 + .05 * i) * R; tuft.add(new THREE.ConeGeometry((.085 - .006 * i) * R, l, 7).translate(0, l * .38, 0), look.brow, 'fur', [u * R, (.0 - Math.abs(i - 2) * .006) * R, (i % 2 ? .02 : -.015) * R], [.25, 0, -1.02 - i * .07]); }
    const brow = tuft.build();
    this.made.push(ball, lid, brow);
    for (const s of [1, -1]) {
      const at = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => { const mesh = new THREE.Mesh(g, m); mesh.position.set(s * .42 * R, .16 * R, .69 * R); mesh.receiveShadow = true; this.group.add(mesh); return mesh; };
      const eye = { s, ball: at(ball, this.shine), upper: at(lid, skin), lower: at(lid, skin), brow: at(brow, skin), blind: look.patch && s > 0 };
      eye.brow.castShadow = true; eye.brow.scale.x = s;
      if (eye.blind) eye.ball.visible = eye.upper.visible = eye.lower.visible = false;
      this.eyes.push(eye);
    }
    k.bones.headVol.add(this.group);
  }

  /** His face as it stands: called at the fixed step's end, or drawn between steps, either is quick enough. */
  present(dt: number): void {
    const { face, build, headAt } = this.k, R = build.skull, look = LOOK[build.name];
    this.t += dt;
    // Where the rider is from here, in his own head's terms.
    const to = this.k.pose.look;
    let gx = 0, gy = 0;
    if (to) {
      _v.copy(to).sub(headAt); this.k.bones.head.getWorldQuaternion(_q).invert(); _v.applyQuaternion(_q);
      const far = Math.max(.01, Math.hypot(_v.x, _v.z)); gx = clamp(Math.atan2(_v.x, Math.max(.2, _v.z)), -.62, .62); gy = clamp(Math.atan2(_v.y, far), -.5, .4);
    }
    const daze = clamp(face.dizzy, 0, 1), rage = clamp(face.rage, 0, 1.2), shut = clamp(face.wince, 0, 1);
    const blink = Math.max(0, 1 - Math.abs(((this.t + build.pace * 3) % 3.7) - .1) / .09) * (1 - rage * .4);
    for (const e of this.eyes) {
      const spin = this.t * 9 * e.s;
      e.ball.rotation.set(lerp(-gy, .5 * Math.cos(spin), daze), lerp(gx, .5 * Math.sin(spin), daze), 0);
      // Where each lid's edge stands over the middle of the eye (radians): the upper one comes down over a glare and
      // slants in to the nose; in fright it is gone.
      const angry = Math.min(1, rage), swollen = e.blind || (e.s < 0 && build.name !== 'Lash') ? 0 : clamp(face.bruise * 1.5 - .5, 0, 1) * (build.name === 'Lash' ? .45 : .8), close = Math.max(shut, blink, swollen), upper = lerp(lerp(.95, .3, angry) - daze * .35, -.14, close), lower = lerp(lerp(-.95, -.42, angry) + swollen * .2, -.1, Math.max(shut, blink * .4));
      const slant = e.s * lerp(-.2, .46, angry) * (1 - daze * .8);
      e.upper.rotation.set(-upper, 0, slant, 'ZXY');
      e.lower.rotation.set(Math.PI - lower, 0, slant * -.35, 'ZXY');
      const lift = lerp(.13, 0, angry) - shut * .05 + daze * .06;
      e.brow.position.set(e.s * (.43 - .03 * angry) * R, (.16 + look.brows + lift - .05 * angry) * R, (.92 + .06 * angry) * R);
      e.brow.rotation.set(-.15, e.s * .42, e.s * (lerp(-.3, .4, angry) - daze * .3));
    }
    this.shine.flash.set(1, .75, .35, clamp(face.glow * .5, 0, 1));
  }

  dispose(): void { this.group.removeFromParent(); for (const g of this.made) g.dispose(); this.shine.dispose(); }
}
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

const loads = new Map<string, Promise<THREE.BufferGeometry>>();
function sculpt(name: string): Promise<THREE.BufferGeometry> {
  let load = loads.get(name);
  if (!load) {
    load = new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}enemies/utu-boys/${name.toLowerCase()}.glb`).then(gltf => {
      let found: THREE.BufferGeometry | null = null;
      gltf.scene.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) found = (o as THREE.SkinnedMesh).geometry; });
      if (!found) throw new Error(`${name} has no skinned mesh`);
      return found;
    });
    loads.set(name, load); load.catch(() => loads.delete(name));
  }
  return load;
}

export class KoalaSkin {
  readonly material: UtuMaterial;
  private readonly bare: UtuMaterial;
  readonly face: UtuFace;
  private mesh: THREE.SkinnedMesh | null = null;
  private ink: THREE.Texture | null = null;
  private gone = false;

  constructor(private readonly k: UtuKoala) {
    const b = k.build, art = artUniforms(b);
    // (seen from the inside as well: where a bent arm parts from the shoulder of his cut, there is the lining of it and not the sky)
    this.material = utuMaterial({ side: THREE.DoubleSide, shadowSide: THREE.BackSide }, art);
    this.material.lie.set(b.shoulders * 1.05, b.waist + b.chest + b.neck - b.drop, b.barrel, b.skull);
    // (his brows and lids are coats of the same paint, lit up and hazed with the rest of him, and nothing is drawn on them)
    const m = this.material, bare = this.bare = utuMaterial(); bare.flash = m.flash; bare.haze = m.haze; bare.dust = m.dust; bare.lie = m.lie;
    this.face = new UtuFace(k, bare);
    // (A test has no page to draw on, and needs none.)
    if (typeof document === 'undefined') return;
    // The patch on his back, and what is drawn on him: a big man's sheet is a big one (and a phone's is as fine as a phone's picture).
    void gangArt().then(drawn => {
      if (this.gone) return;
      art.utuPatch.value = gangPatch(drawn); art.utuInk.value = this.ink = inkSheet(drawn, b.name, touchControlsRequested() ? 1024 : b.name === 'Brute' ? 2048 : 1536); art.utuInked.value = 1;
    }, error => console.warn(`Utu Boys: ${error}`));
    void sculpt(b.name).then(geometry => {
      if (this.gone) return;
      const mesh = this.mesh = new THREE.SkinnedMesh(geometry, this.material);
      mesh.name = `${b.name} skin`; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      k.root.add(mesh);
      mesh.bind(new THREE.Skeleton(k.skeletonBones, k.bindInverses()), new THREE.Matrix4());
    }, error => console.warn(`Utu Boys: ${error}`));
  }

  present(dt: number): void {
    const f = this.k.face;
    this.material.flash.set(1, .93, .82, clamp(f.glow, 0, .85));
    this.face.present(dt);
  }

  dispose(): void { this.gone = true; this.mesh?.removeFromParent(); this.mesh?.skeleton.dispose(); if (this.ink) { this.ink.dispose(); const sheet = this.ink.image as HTMLCanvasElement; sheet.width = sheet.height = 1; } this.face.dispose(); this.bare.dispose(); this.material.dispose(); }
}
