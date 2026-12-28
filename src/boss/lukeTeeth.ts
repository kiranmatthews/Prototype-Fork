import * as THREE from 'three';

interface LooseTooth {
  loss: number;
  side: number;
  count: number;
}

interface Chip extends LooseTooth {
  start: number;
  joint: number;
  centre: THREE.Vector3;
  offset: THREE.Matrix4;
  origin: THREE.Vector3;
  piece: THREE.Mesh;
  since: number;
}

const rotation = new THREE.Euler();
const flight = new THREE.Vector3();
const deckToRig = new THREE.Matrix4();

// The last index ranges of the face are the actual teeth, ordered by
// when they come loose. On a hit, take their articulated transforms once.
// Each range belongs to either the jaw or the flying tooth, never both.
export class LukeTeeth {
  private readonly chips: Chip[] = [];
  private readonly enamel = new THREE.ShaderMaterial({
    vertexColors: true,
    vertexShader: `
      varying vec3 pigment, n;
      void main() {
        n = normalMatrix*normal;
        pigment = color.rgb;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `, fragmentShader: `
      varying vec3 pigment, n;
      void main() {
        vec3 normal = normalize(n);
        float sun = max(0.,dot(normal,normalize(vec3(-.4,.8,.55))));
        float rim = pow(1.-abs(normal.z),2.);
        vec3 base = mix(vec3(.86,.64,.44),pigment,.63);
        gl_FragColor = vec4(base*(.66+.74*sun)+vec3(.09,.065,.06)+rim*vec3(.41,.47,.51),1.);
        #include <colorspace_fragment>
      }
    `,
  });
  private last = -1;
  private restart = -1;

  constructor(private readonly face: THREE.SkinnedMesh, private readonly host: THREE.Object3D) {
    const g = face.geometry, attr = g.attributes;
    const index = g.index!;
    let start = index.count;
    const corner = new THREE.Vector3();
    for (const tag of face.userData.teeth as LooseTooth[]) {
      start -= tag.count;
      const range = new THREE.BufferGeometry();
      for (const name of ['position','color','normal']) range.setAttribute(name,attr[name]);
      range.setIndex(index);
      range.setDrawRange(start,tag.count);
      const piece = new THREE.Mesh(range,this.enamel);
      piece.name = 'Luke • loose tooth';
      piece.matrixAutoUpdate = piece.frustumCulled = piece.visible = false;
      host.add(piece);
      const centre = new THREE.Vector3();
      for (let i=start; i<start+tag.count; ++i) centre.add(corner.fromBufferAttribute(attr.position,index.getX(i)));
      centre.divideScalar(tag.count);
      this.chips.push({ ...tag, start, piece, centre, joint: attr.skinIndex.getX(index.getX(start)),
        origin: new THREE.Vector3(), offset: new THREE.Matrix4(), since: -Infinity });
    }
  }

  present(time: number, hp: number, restart: number, toDeck: THREE.Matrix4): void {
    const lost = hp <= 1 ? 2+Math.round(3*(1-hp)) : hp <= 3 ? 1 : 0;
    const reset = this.restart !== restart;
    if (lost === 0 && this.last === 0 && !reset) return;
    const palette = this.face.skeleton;
    const geometry = this.face.geometry;
    let count = geometry.index!.count;
    deckToRig.multiplyMatrices(toDeck,this.host.matrixWorld).invert();
    for (const chip of this.chips) {
      if (reset || lost < chip.loss) chip.since = -Infinity;
      if (lost >= chip.loss) {
        count = chip.start;
        if (!reset && chip.loss > this.last) {
          const i = chip.joint;
          chip.since = time;
          chip.offset.multiplyMatrices(toDeck,palette.bones[i].matrixWorld).multiply(palette.boneInverses[i]);
          chip.origin.copy(chip.centre).applyMatrix4(chip.offset);
          const e = chip.offset.elements;
          chip.offset.setPosition(e[12]-chip.origin.x,e[13]-chip.origin.y,e[14]-chip.origin.z);
        }
      }
      const t = time-chip.since;
      chip.piece.visible = t >= 0 && t < 1.32;
      if (!chip.piece.visible) continue;
      const s = chip.side, v = chip.start%11;
      flight.set(s*(10.6+v*.72)*t, t*(10.4+v*.86-26*t), t*(8.4+v*.71)).add(chip.origin);
      rotation.set(t*(6.8+v*.38), t*s*(5+v*.68), -s*t*(7.43-v*.26));
      const scale = 1-THREE.MathUtils.smoothstep(t,1.02,1.33);
      chip.piece.matrix.makeRotationFromEuler(rotation).scale(cornerScale.setScalar(scale))
        .setPosition(flight).multiply(chip.offset).premultiply(deckToRig);
      chip.piece.matrixWorldNeedsUpdate = true;
    }
    geometry.setDrawRange(0,count);
    this.last = lost;
    this.restart = restart;
  }

  dispose(): void {
    for (const { piece } of this.chips) {
      piece.removeFromParent();
      piece.geometry.dispose();
    }
    this.enamel.dispose();
  }
}
const cornerScale = new THREE.Vector3();
