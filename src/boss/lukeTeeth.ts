import * as THREE from 'three';
import type { LukePose } from './lukeActing';

// The detached enamel needs the same final displacement as the skin.
// Evaluate it in head space on both sides of the handoff. In flight the
// same functions run with the pose frozen at the instant the root lifts.
export const biteShader = /* glsl */`
  uniform float heel;
  float cheekLoad(vec3 q) {
    return abs(tissue.x)*smoothstep(.25,1.99,sign(tissue.x)*q.x)
         * (1.-smoothstep(.47,1.76,abs(q.y-.593+.628*heel)))*smoothstep(.21,1.78,q.z);
  }
  vec3 squashBite(vec3 q, float press, float soft) {
    float muzzle = smoothstep(1.36,2.96,q.z)*(1.-smoothstep(.72,1.62,abs(q.y-.34)));
    return vec3((.123*tissue.y + .118*tissue.w*q.x)*muzzle - .174*sign(tissue.x)*press,
      (.154*press + .096*tissue.y*q.x*muzzle)*(.84+.16*soft),
      -.146*press-.27*muzzle*tissue.w+.088*soft*muzzle*tissue.y*q.x);
  }
  // Continue the smile around the corner without pulling the rounded
  // cheek farther down than the end of the lip itself.
  float smileArc(float x) {
    float k = x*.588;
    float end = clamp(abs(k)-.84,0.,.32);
    return sign(k)*(min(.84,abs(k))+end*(1.-1.5625*end));
  }
  float biteHeight(vec3 q, float k, float part, float lower, float ripple) {
    float mouth = (.026-.297*k-.685*k*k)*smoothstep(.27,1.98,q.z)*part + ripple;
    float crease = smoothstep(.63,2.18,q.z)*part;
    float bowl = (-.14+.172*k+.817*k*k)*jawShape.y*lower;
    // Crook the bite on the bruised side, keeping the lower teeth
    // in the curve of the open jaw. Release the snarl for a laugh.
    mouth += .764*damage.z*(1.-damage.w)*bowl*crease;
    float snarl = (.137-.361*k-1.035*k*k+bowl)*crease;
    float smile = (.23*k*k-.137*k)*mood.y*crease;
    float lips = mix(wince.x*mouth,snarl,mood.x)+smile;
    float grimace = (.70*damage.x+damage.y)*(1.-mood.y)*(1.-damage.w);
    lips += grimace*crease*(.153-.195*k-.372*k*k)*(1.-.76*jawShape.y*lower)*(1.-.64*mood.z);
    lips += mood.z*crease*(.097-.217*k-.35*k*k)*(1.-.60*damage.y);
    return lips;
  }
`;

// The light on an incisor should not change just because it has
// switched from the skinned jaw to a tumbling piece.
export const enamelShader = /* glsl */`
  vec3 enamel(vec3 base, float light, float halfway) {
    vec3 ivory = base * (vec3(.792,.663,.599) + light*.712) + vec3(.062,.049,.058);
    return ivory + vec3(.179,.148,.123)*pow(halfway,18.);
  }
  vec3 backlight(vec3 n, vec3 v) {
    float wrap = 1.-clamp(dot(n,v),0.,1.);
    return vec3(.082,.281,.024)*(.311+1.196*wrap*(2.-wrap));
  }
`;

interface LooseTooth {
  loss: number;
  side: number;
  count: number;
}

interface Chip extends LooseTooth {
  start: number;
  joint: number;
  order: number;
  release: number;
  launch: THREE.Matrix4;
  velocity: THREE.Vector3;
  jet: THREE.Vector3;
  piece: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  since: number;
}

const rotation = new THREE.Euler();
const spin = new THREE.Matrix4();
const flight = new THREE.Vector3();
const directions = new THREE.Matrix3();
const deckToRig = new THREE.Matrix4();
const toHead = new THREE.Matrix4();

function enamel(centre: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'Luke · loose enamel',
    vertexColors: true,
    uniforms: {
      rest: { value: centre }, tumble: { value: new THREE.Matrix3() },
      socket: { value: new THREE.Matrix4() }, escape: { value: 0 }, heat: { value: new THREE.Vector4() },
      rigScale: { value: 1 }, lower: { value: 0 }, jawShape: { value: new THREE.Vector2() },
      heel: { value: 0 }, tissue: { value: new THREE.Vector4() }, wince: { value: new THREE.Vector3() },
      mood: { value: new THREE.Vector4() }, damage: { value: new THREE.Vector4() },
    },
    vertexShader: `
      uniform vec4 tissue, mood, damage;
      uniform vec3 rest, wince;
      uniform vec2 jawShape;
      uniform float rigScale, lower;
      uniform mat4 socket;
      uniform mat3 tumble;
      varying vec3 pigment, surface, toEye;
      ${biteShader}
      vec3 fitted(vec3 p) {
        vec3 q = (socket*vec4(p,1.)).xyz/rigScale;
        q += squashBite(q,cheekLoad(q),0.);
        q.y += biteHeight(q,smileArc(q.x),1.,lower,0.);
        return q*rigScale;
      }
      void main() {
        vec3 pivot = fitted(rest);
        vec3 p = pivot+tumble*(fitted(position)-pivot);
        surface = normalize(normalMatrix*tumble*mat3(socket)*normal);
        pigment = color.rgb;
        vec4 mv = modelViewMatrix*vec4(p,1.);
        toEye = -mv.xyz;
        gl_Position = projectionMatrix*mv;
      }
    `, fragmentShader: `
      varying vec3 pigment, surface, toEye;
      uniform float escape;
      uniform vec4 heat;
      ${enamelShader}
      void main() {
        vec3 n = normalize(surface), v = normalize(toEye);
        vec3 key = normalize(vec3(-.6,.68,.62));
        float light = smoothstep(-.44,.93,dot(n,key));
        float rim = pow(1.-clamp(dot(n,v),0.,1.),2.15);
        float halfway = clamp(dot(n,normalize(key+v)),0.,1.);
        vec3 base = enamel(pigment,light,halfway);
        // Leave the green reflected light behind as the tooth
        // clears the lip. A narrow glint tracks its rolling edge.
        vec3 spill = heat.y*backlight(n,v)
          + heat.x*(pigment*vec3(.343,.153,.042)+(.04+.287*rim)*vec3(.372,.741,.034));
        spill += heat.z*.138*(vec3(1.,.397,.106)*(.083+rim*1.32)+(base+spill)*.621);
        // Catch a sliver of the burst on the edge facing the mouth.
        // Preserve the warm colour of the enamel while it turns over.
        spill += vec3(.422,.716,.112)*rim*heat.y*1.213;
        float shine = pow(halfway,28.);
        vec3 sky = vec3(.341,.286,.318)*rim+vec3(.674,.486,.304)*shine;
        sky += vec3(.217,.177,.126)*(1.-light);
        gl_FragColor = vec4(base+mix(spill,sky,escape),1.);
        #include <colorspace_fragment>
      }
    `,
  });
}

// The last index ranges are the actual teeth, in order of loss. Withdraw
// each range from the smile on the frame it takes flight, never sooner.
export class LukeTeeth {
  private readonly chips: Chip[] = [];
  private last = -1;
  private restart = -1;

  constructor(private readonly face: THREE.SkinnedMesh, private readonly host: THREE.Object3D,
    private readonly head: THREE.Bone, private readonly skin: THREE.ShaderMaterial) {
    const g = face.geometry, attr = g.attributes;
    const index = g.index!;
    let start = index.count, loss = 0, order = 0;
    const corner = new THREE.Vector3();
    for (const tag of face.userData.teeth as LooseTooth[]) {
      if (tag.loss !== loss) { order = 0; loss = tag.loss; }
      start -= tag.count;
      const range = new THREE.BufferGeometry();
      for (const name of ['position','color','normal']) range.setAttribute(name,attr[name]);
      range.setIndex(index);
      range.setDrawRange(start,tag.count);
      const centre = new THREE.Vector3();
      for (let i=start; i<start+tag.count; ++i) centre.add(corner.fromBufferAttribute(attr.position,index.getX(i)));
      centre.divideScalar(tag.count);
      const piece = new THREE.Mesh(range,enamel(centre));
      piece.name = 'Luke • loose tooth';
      piece.matrixAutoUpdate = piece.frustumCulled = piece.visible = false;
      host.add(piece);
      this.chips.push({ ...tag, start, piece, order: order++, joint: attr.skinIndex.getX(index.getX(start)),
        velocity: new THREE.Vector3(), jet: new THREE.Vector3(), launch: new THREE.Matrix4(), since: -Infinity, release: -Infinity });
    }
  }

  private knockLoose(chip: Chip, pose: LukePose, toDeck: THREE.Matrix4): void {
    const { bones, boneInverses } = this.face.skeleton;
    const i = chip.joint, u = chip.piece.material.uniforms, skin = this.skin.uniforms;
    chip.since = chip.release;
    chip.launch.multiplyMatrices(toDeck,this.head.matrixWorld);
    toHead.copy(this.head.matrixWorld).invert();
    u.socket.value.multiplyMatrices(toHead,bones[i].matrixWorld).multiply(boneInverses[i]);
    u.lower.value = bones[i].name === 'jaw' ? 1 : 0;
    u.rigScale.value = skin.rigScale.value;
    u.heel.value = skin.heel.value;
    for (const key of ['mood','wince','tissue','damage','jawShape']) u[key].value.copy(skin[key].value);

    // Give the first incisors the sideways momentum of his hand.
    // The shots break the bite from the middle and fan it outwards.
    const n = chip.order, side = chip.side;
    if (chip.loss <= 2) {
      const hit = pose.hand === 'l' ? -1 : 1;
      // Throw the fang above the silhouette while the nearer
      // incisors tumble towards the pipe at two different depths.
      if (chip.loss === 2) chip.velocity.set(hit*18.8,12.4,19.2);
      else if (n === 0) chip.velocity.set(hit*28.2,.75,23.82);
      else if (n === 1) chip.velocity.set(hit*26.64,21.2,13.9);
      else chip.velocity.set(-hit*1.5,-13.9,21);
    } else {
      // The upper molar clears his brow. The lower fang drops towards
      // the skater and the last tooth spins out to the opposite side.
      const top = chip.loss === 5 && n === 0;
      if (chip.loss === 3) {
        // On the first return the two on his bruised side nearly
        // trade places. Drop the lower one clear of the incisor
        // and send its partner under the eye as his head turns.
        if (!n) chip.velocity.set(side*20.32,9.27,18.7);
        else if (n === 1) chip.velocity.set(side*15.43,4.84,20.36);
        else chip.velocity.set(side*22.57,13.34,22.02);
      } else {
        const lift = chip.loss === 5 ? (n === 0 ? 27.63 : n === 1 ? -3.16 : 12.86) : 16.9-4.5*n;
        chip.velocity.set(side*(top ? 34.47 : 11.8+4.5*n),lift,top ? 31.06 : 18.7+1.66*n);
      }
      // Blow the back teeth out through the bite first. A deck-space
      // launch alone sends the near molars through his cheek when
      // the blast turns his head. Keep the kick in the muzzle's own
      // frame on release. Let gravity and the sideways fan take over.
      const jet = chip.jet;
      const turn = THREE.MathUtils.smoothstep(-side*chip.launch.elements[8],-.21,.51);
      const rear = chip.loss === 4 || (chip.loss === 3 ? n === 1 : n < 2);
      const depth = top ? 2.446 : rear ? 1.263+1.061*turn : .754;
      const sweep = top ? 1.88 : rear ? .352+1.283*turn : .18*turn;
      const rise = u.lower.value ? .27+.271*turn : -.067+.918*turn;
      jet.set(-side*sweep,rise,depth+.283*n).multiplyScalar(u.rigScale.value);
      jet.applyMatrix3(directions.setFromMatrix4(chip.launch));
    }
  }

  present(pose: LukePose, toDeck: THREE.Matrix4): void {
    const { hp, restart } = pose;
    const time = pose.time+pose.impactLead;
    const lost = hp <= 1 ? 2+Math.round(3*(1-hp)) : hp <= 3 ? 1 : 0;
    const reset = this.restart !== restart;
    if (lost === 0 && this.last === 0 && !reset) return;
    const geometry = this.face.geometry;
    let count = geometry.index!.count;
    deckToRig.multiplyMatrices(toDeck,this.host.matrixWorld).invert();
    for (const chip of this.chips) {
      if (reset || lost < chip.loss) {
        chip.since = chip.release = -Infinity;
      } else if (this.last < chip.loss) {
        // For a slap, let the heel of the hand lift and the jaw unlock.
        // On a return they break loose almost together inside the blast.
        // Anchor the release to the hit. A dropped frame or a jump to
        // a later move must not knock out a whole earlier row again.
        const delay = chip.loss <= 2 ? .069+.022*chip.order : .036+.023*chip.order;
        chip.release = chip.loss === lost && (hp === 3 || hp <= 1) ? pose.hitAt+delay : -Infinity;
      }
      if (lost >= chip.loss && time >= chip.release) {
        count = chip.start;
        if (chip.since < chip.release && time-chip.release < .091) this.knockLoose(chip,pose,toDeck);
      }
      const t = time-chip.since;
      chip.piece.visible = t >= 0 && t < 1.33;
      if (!chip.piece.visible) continue;
      const s = chip.side, n = chip.order;
      flight.setFromMatrixPosition(chip.launch).addScaledVector(chip.velocity,t);
      // Finite impulse with a smooth handoff to free flight.
      const vent = Math.min(1,t/.148);
      flight.addScaledVector(chip.jet,1-(1-vent)**3);
      flight.y -= 26*t*t;
      if (chip.loss <= 2) rotation.set(t*(9.3-4.17*n),t*s*(6.17+3.7*n),t*s*(n === 0 ? 6.62 : -11.81));
      else {
        const pitch = n === 1 ? -12.38 : 8.51+2.86*n;
        rotation.set(t*pitch, t*s*(6.51+1.87*n), -s*t*(9.77-2.2*n));
      }
      const scale = 1-THREE.MathUtils.smoothstep(t,1.02,1.33);
      const u = chip.piece.material.uniforms;
      u.tumble.value.setFromMatrix4(spin.makeRotationFromEuler(rotation)).multiplyScalar(scale);
      u.heat.value.copy(this.skin.uniforms.heat.value);
      u.escape.value = THREE.MathUtils.smoothstep(t,0,.137);
      chip.piece.matrix.copy(chip.launch).setPosition(flight).premultiply(deckToRig);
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
      piece.material.dispose();
    }
  }
}
