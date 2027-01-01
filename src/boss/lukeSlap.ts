import * as THREE from 'three';
import type { LukePose } from './lukeActing';

/** Time from the board leaving the hand to the palm reaching his face.
 * Shared with the rig's beacon, which also loads in the offline skin fitter. */
export const SLAP_DELAY = .5;

// A few pairs of brush strokes at the contact point. Negative offsets
// mark the three stars that tumble out of the spray a little later.
// Angle, reach, half width (in model units), offset in seconds.
const STROKES = [
  [.044,4.6,.17,0], [.212,3.77,.065,.007], [.63,4.23,.194,0],
  [.891,2.72,.074,.014], [1.41,3.36,.121,.006], [1.761,3.82,.065,.012],
  [2.166,3.7,.088,0], [2.364,3.23,.152,.008],
  [3.653,3.82,.154,0], [3.81,3.41,.073,.016], [4.312,3.05,.102,.012],
  [5.945,3.51,.096,.006],
  [.125,4.177,.349,-.045], [.53,3.749,.516,-.089], [.911,3.517,.279,-.058],
];

// On the deck the hand hides the impact. Put a short, solid burst
// over the contact instead of sending stars around his temple.
const CRUSH = [
  ...STROKES.filter(cue => cue[3] >= 0),
  [2.939,3.16,.135,0], [3.324,3.81,.19,.003],
  [4.922,3.23,.133,.006], [5.682,3.141,.187,.003],
  [0,0,1.97,-2],
];

// A sharper, smaller spark behind the rider at the instant the flick
// catches. The long pair of strokes traces the line of the finger.
const FLICK = [
  [.126,4.38,.186,0], [.421,3.06,.121,.013],
  [1.954,3.86,.159,0], [2.264,4.39,.249,.003],
  [3.266,3.87,.182,0], [3.522,3.06,.099,.008],
  [5.154,3.43,.149,0], [5.431,4.68,.263,0],
  [0,0,1.64,-2],
];

/** One camera-facing batch. On a cheek the wrist, the skater and
 * the flying teeth all pass in front of the strokes. */
export class LukeSlap extends THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial> {
  constructor(private readonly size: number, kind: 'palm' | 'deck' | 'flick' = 'palm') {
    const geometry = new THREE.BufferGeometry();
    const quad: number[] = [], cue: number[] = [], indices: number[] = [];
    for (const stroke of kind === 'flick' ? FLICK : kind === 'deck' ? CRUSH : STROKES) {
      const i = quad.length/3;
      quad.push(-1,-1,0, 1,-1,0, 1,1,0, -1,1,0);
      for (let v=0;v<4;v++) cue.push(...stroke);
      indices.push(i,i+1,i+2, i,i+2,i+3);
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(quad,3));
    geometry.setAttribute('cue',new THREE.Float32BufferAttribute(cue,4));
    geometry.setIndex(indices);
    super(geometry,new THREE.ShaderMaterial({
      name: 'Luke · seeing stars', transparent: true, depthWrite: false, toneMapped: false,
      side: THREE.DoubleSide, depthTest: kind !== 'deck',
      uniforms: { age: { value: 0 }, hand: { value: 1 }, unit: { value: size }, tuck: { value: 0 }, heel: { value: 0 } },
      vertexShader: `
        uniform float age, hand, unit, tuck, heel;
        attribute vec4 cue;
        varying vec2 p;
        varying float star;
        void main() {
          p = position.xy;
          // A low hit sprays up the cheek. A high slap bends the
          // short strokes back down. Keep each pair together as it
          // opens and keep the stars curling above his ear.
          float angle = cue.x + heel*(.22+.085*cos(3.*cue.x));
          vec2 aim = vec2(cos(angle),sin(angle));
          vec2 offset;
          star = step(cue.w,-.001);
          if (cue.w < -1.) {
            star = 2.;
            float r = cue.z*(.42+.58*smoothstep(0.,.032,age))*(1.-smoothstep(.091,.147,age));
            offset = p*r*vec2(1.32,.947);
          } else if (star > .5) {
            float t = clamp((age+cue.w)/.53,0.,1.);
            float r = cue.z*smoothstep(0.,.23,t)*(1.-smoothstep(.66,1.,t));
            float turn = cue.x*6.+t*(cue.z>.4 ? -3.2 : 4.6);
            vec2 axis = vec2(cos(turn),sin(turn));
            offset = aim*mix(1.82,cue.y,t*(2.-t));
            // Curl back over the temple as the palm peels away.
            offset.x -= smoothstep(.313,1.,t)*1.83;
            offset.y += t*(4.865-4.86*t);
            offset += r*mat2(axis,-axis.y,axis.x)*p;
          } else {
            // The outside of the stroke accelerates first. The heel
            // of the brush catches up and erases it from the inside.
            float flare = .034*smoothstep(0.,.032,age)*(1.-smoothstep(.04,.17,age));
            float t = clamp((age+flare-cue.w)/.194,0.,1.);
            float end = cue.y*(.965+.241*t*(2.-t))*(1.+heel*(.062+.141*sin(cue.x*5.)));
            float start = mix(1.24,end,smoothstep(.063,1.,t));
            float width = cue.z*(1.-smoothstep(.095,.926,t));
            offset = aim*mix(start,end,.5+.5*p.x)+vec2(-aim.y,aim.x)*p.y*width;
            if (aim.x < 0. && aim.y < 0.) {
              float down = aim.y*aim.y;
              offset.x += tuck*offset.y*down*down;
            }
          }
          vec4 at = modelViewMatrix[3];
          at.xy += offset*vec2(hand,1.)*unit;
          if (star < .5) at.z -= 1.24*abs(heel)*unit;
          gl_Position = projectionMatrix*at;
        }
      `,
      fragmentShader: `
        varying vec2 p;
        varying float star;
        void main() {
          float g = abs(p.y)+max(-.804*p.x-.196,1.45*p.x-.45)-.866;
          float bevel = .242;
          float light = .75;
          if (star > 1.5) {
            float a = atan(p.x,p.y);
            g = length(p) - .66 - .211*cos(9.*a) - .057*sin(5.*a);
            bevel = .143;
            light = 1.;
          } else if (star > .5) {
            float a = mod(atan(p.x,p.y)+.628319,1.256637)-.628319;
            vec2 q = vec2(abs(sin(a)),cos(a))*length(p);
            g = dot(q,vec2(.927,.376))-.344;
            bevel = .082;
            light = .47+.35*p.y+.18*sin(5.*a);
          }
          float aa = max(.001,.66*fwidth(g));
          vec3 edge = vec3(.814,.157,.006);
          vec3 face = mix(vec3(1.,.438,.007),vec3(1.,1.,.423),clamp(light,0.,1.));
          vec3 c = mix(face,edge,smoothstep(-bevel-aa,-bevel+aa,g));
          if (star < .5) c += vec3(.11,.32,.574)*(1.-smoothstep(.147,.52,abs(p.y)));
          gl_FragColor = vec4(c,1.-smoothstep(-aa,aa,g));
          #include <colorspace_fragment>
        }
      `,
    }));
    this.name = `Luke · ${kind} impact`;
    this.frustumCulled = false;
    this.renderOrder = 4;
    this.visible = false;
  }

  present(pose?: LukePose): void {
    this.visible = !!pose && pose.slap >= 0 && pose.slap < .62;
    if (!this.visible || !pose) return;
    const hand = pose.hand === 'l' ? 1 : -1;
    const heel = pose.recoil.heel;
    this.position.set(1.83*hand,1.02-.572*heel,3.397).multiplyScalar(this.size);
    this.material.uniforms.heel.value = heel;
    this.material.uniforms.hand.value = hand;
    this.material.uniforms.age.value = pose.slap;
    // On the two grabs before a flick and the last two throws, the board
    // crosses under the chin. Fan the lower strokes along the jaw so
    // their tips don't appear to come out of the skater's head.
    this.material.uniforms.tuck.value = pose.recovery === 'flick' || pose.hp < 3 ? .86 : Math.max(0,heel);
  }

  presentBurst(age: number): void {
    this.visible = age >= 0 && age < .214;
    this.material.uniforms.age.value = age;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
