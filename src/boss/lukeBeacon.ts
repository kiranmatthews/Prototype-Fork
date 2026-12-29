import * as THREE from 'three';
import type { LukePose } from './lukeActing';
import { SLAP_DELAY } from './lukeSlap';

// The sight floats a finger's width above the hand, with an air gap
// even at the bottom of its bounce. Keep normal depth testing for a
// rider dropping through it.
export class LukeBeacon extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  private since = -1;

  constructor(size: number, tint = 0x4bff38) {
    super(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        scale: { value: size }, ink: { value: new THREE.Color(tint) }, age: { value: 0 },
        pop: { value: -1 }, contact: { value: new THREE.Vector3() },
      },
      vertexShader: `
        uniform float scale, age, pop;
        uniform vec3 contact;
        varying vec2 p;
        void main() {
          p = position.xy;
          vec4 centre = modelViewMatrix[3];
          if (pop >= 0.) {
            // Open at the actual landing point, even on the far
            // edge of the palm. Take the last sparks with the wrist.
            centre.y += .28*scale;
            centre = mix(viewMatrix*vec4(contact,1.),centre,smoothstep(.012,.177,pop));
            p = p*vec2(1.95,1.13)+vec2(0.,.524);
            centre.xy += p*scale;
          } else {
            float catchUp = 1. - exp(-28.*age)*cos(27.*age);
            centre.xy += scale*(p*catchUp+vec2(0., 1.265+.079*sin(age*9.4)));
          }
          gl_Position = projectionMatrix*centre;
        }
      `,
      fragmentShader: `
        uniform float age, pop;
        uniform vec3 ink;
        varying vec2 p;
        // Reuse the sight's ink and outline for a squash ring and
        // two pairs of tapered strokes. There is no target after a pop.
        float dash(vec2 q, vec2 direction, float distance, float size) {
          float along = dot(q,direction)-distance;
          float across = abs(dot(q,vec2(direction.y,-direction.x)));
          return across+abs(along)*.28-.078*size;
        }
        vec4 burst() {
          float t = clamp(pop/.183,0.,1.);
          float u = t*(2.-t);
          vec2 q = vec2(abs(p.x),p.y);
          vec2 arc = q*vec2(1.,4.5);
          float rim = (length(arc)-(.73+.85*u))/length(normalize(arc+vec2(.0001,0.))*vec2(1.,4.5));
          float ring = abs(rim)-.051*(1.-t);
          float stroke = min(dash(q,vec2(.872,.49),.85+.88*u,1.06-.51*t),
                             dash(q,vec2(.538,.843),.607+.953*u,.824-.55*t));
          float d = min(ring+.107*smoothstep(.27,.69,t),stroke);
          float aa = max(.001,.64*fwidth(d));
          vec3 c = mix(vec3(.001,.203,.026),ink,1.-smoothstep(-aa,aa,d));
          c = mix(c,vec3(.914,1.,.644),1.-smoothstep(-.031-aa,-.031+aa,d));
          return vec4(c,(1.-smoothstep(.028-aa,.028+aa,d))*(1.-smoothstep(.47,1.,t)));
        }
        vec4 sight() {
          float d = length(p);
          float aa = max(fwidth(d)*.58,.003);
          vec2 q = abs(p);
          float t = fract(age*1.28);
          float radius = .43+.017*cos(age*9.4);
          float circle = abs(d-radius)-.073;
          vec2 crosshair = vec2(max(q.x,q.y),min(q.x,q.y));
          float ticks = max(abs(crosshair.x-radius)-.159,crosshair.y-.046);
          float pointer = max(abs(p.y+.843-abs(p.x)*.78)-.085,abs(p.x)-.229);
          float shape = min(min(circle,ticks),min(d-.137,pointer));
          float rim = 1.-smoothstep(.069-aa,.069+aa,shape);
          float edge = 1.-smoothstep(.009-aa,.009+aa,shape);
          float lit = 1.-smoothstep(-.048-aa,-.048+aa,shape);
          float ping = (1.-smoothstep(.009,.009+aa*2.,abs(d-.51-.43*t)))*(1.-t);
          float glow = max(.46*exp(-3.2*d*d),ping*.94);
          vec3 color = mix(ink, vec3(.002,.047,.015), rim);
          color = mix(color, ink, edge);
          color = mix(color, vec3(.92,1.,.67),lit*.87);
          return vec4(color, max(rim,glow)*smoothstep(.0,.065,age));
        }
        void main() {
          gl_FragColor = pop >= 0. ? burst() : sight();
          #include <colorspace_fragment>
        }
      `,
    }));
    this.name = 'Luke • stomp target';
    this.renderOrder = 7;
    this.visible = false;
    this.frustumCulled = false;
  }

  present(time: number, open: number, pose?: LukePose): void {
    const pop = pose && open <= 0 ? Math.max(0,pose.slap+SLAP_DELAY) : -1;
    this.visible = open > 0 || (pop >= 0 && pop < .183);
    if (!this.visible) { this.since = -1; return; }
    if (this.since < 0 || time < this.since) this.since = time;
    const u = this.material.uniforms;
    u.age.value = time-this.since;
    u.pop.value = pop;
    if (pose && pop >= 0) u.contact.value.copy(pose.stomp);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
