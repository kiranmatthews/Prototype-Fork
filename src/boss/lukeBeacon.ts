import * as THREE from 'three';

// The target is planted on the hand. Only its sights face the lens, so a
// foreshortened wrist never flattens the circle. Keep normal depth testing
// for a rider dropping through the sights.
export class LukeBeacon extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  private since = -1;

  constructor(size: number, tint = 0x4bff38) {
    super(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { scale: { value: size }, ink: { value: new THREE.Color(tint) }, age: { value: 0 } },
      vertexShader: `
        uniform float scale;
        uniform float age;
        varying vec2 p;
        void main() {
          p = position.xy;
          vec4 centre = modelViewMatrix[3];
          float catchUp = 1. - exp(-28.*age)*cos(27.*age);
          centre.xy += scale*(p*catchUp+vec2(0., .76+.057*sin(age*9.4)));
          gl_Position = projectionMatrix*centre;
        }
      `,
      fragmentShader: `
        uniform float age;
        uniform vec3 ink;
        varying vec2 p;
        void main() {
          float d = length(p);
          float aa = max(fwidth(d)*.58,.003);
          vec2 q = abs(p);
          float t = fract(age*1.28);
          float radius = .43+.017*cos(age*9.4);
          float circle = abs(d-radius)-.073;
          vec2 crosshair = vec2(max(q.x,q.y),min(q.x,q.y));
          float ticks = max(abs(crosshair.x-radius)-.159,crosshair.y-.046);
          float pointer = max(abs(p.y+.883-abs(p.x)*.78)-.065,abs(p.x)-.193);
          float shape = min(min(circle,ticks),min(d-.137,pointer));
          float rim = 1.-smoothstep(.069-aa,.069+aa,shape);
          float edge = 1.-smoothstep(.009-aa,.009+aa,shape);
          float lit = 1.-smoothstep(-.048-aa,-.048+aa,shape);
          float ping = (1.-smoothstep(.009,.009+aa*2.,abs(d-.51-.43*t)))*(1.-t);
          float glow = max(.32*exp(-3.4*d*d),ping*.88);
          vec3 color = mix(ink, vec3(.002,.047,.015), rim);
          color = mix(color, ink, edge);
          color = mix(color, vec3(.92,1.,.67),lit*.87);
          gl_FragColor = vec4(color, max(rim,glow)*smoothstep(.0,.065,age));
          #include <colorspace_fragment>
        }
      `,
    }));
    this.name = 'Luke • stomp target';
    this.renderOrder = 7;
    this.visible = false;
    this.frustumCulled = false;
  }

  present(time: number, open: number): void {
    if (open <= 0) { this.visible = false; return; }
    if (!this.visible || time < this.since) this.since = time;
    this.visible = true;
    this.material.uniforms.age.value = time-this.since;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
