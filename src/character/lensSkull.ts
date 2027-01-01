import * as THREE from 'three';
import type { MeshyHeadComponent } from './meshyHead';

const ease = THREE.MathUtils.smoothstep;

function blink(t: number): number {
  return ease(t, -.047, -.003) * (1 - ease(t, .112, .262))
    + .925 * ease(t, .308, .394) * (1 - ease(t, .438, .568));
}

/** The lens gag uses the same crowned skull, with a private draw material.
 * The mouth follows the tooth line on the actual surface. The crown and
 * nose stay rigid, including while the head mount squashes on the glass. */
export class LensExpression {
  private readonly face = new THREE.Uniform(new THREE.Vector4());
  private readonly material: THREE.MeshStandardMaterial;
  private readonly original: THREE.MeshStandardMaterial;

  constructor(private readonly mesh: MeshyHeadComponent['mesh']) {
    this.original = mesh.material;
    this.material = this.original.clone();
    this.material.side = THREE.DoubleSide;
    this.material.name = 'Bone Man · glass impact';
    this.material.customProgramCacheKey = () => 'bone-man-glass';
    this.material.onBeforeCompile = shader => {
      shader.uniforms.lensFace = this.face;
      const common = 'uniform vec4 lensFace; varying vec4 vSkull;\n';
      shader.vertexShader = common + shader.vertexShader.replace('#include <begin_vertex>', hinge);
      shader.fragmentShader = common + shader.fragmentShader
        .replace('#include <emissivemap_fragment>', sockets)
        .replace('#include <tonemapping_fragment>', mouth);
    };
  }

  /** Seconds either side of the crack. The jaw claps shut on the
   * glass. A smaller, loose double bounce gives way under gravity. */
  show(t: number, duration: number): void {
    const approach = ease(t / duration, -.779, -.174) * (1 - ease(t, -.089, .006));
    const slack = ease(t, .034, .161) * (1 - ease(t, .163, .279));
    const shiver = ease(t, .216, .354) * (1 - ease(t, .368, .502));
    const sag = ease(t, .355, .822);
    const slip = ease(t, .69, .912) * (1 - ease(t, .951, 1.172));
    const left = blink(t - .004) + .872 * sag - .305 * slip;
    const right = blink(t + .004) + .645 * sag + .325 * slip;
    const flash = ease(t, -.389, -.159) * (1 - ease(t, -.041, .026));
    const jaw = .681 * approach + .251 * slack + .158 * shiver + .312 * sag + .111 * slip;
    this.face.value.set(jaw, left, right, flash);
    this.mesh.material = this.material;
  }

  restore(): void {
    if (this.mesh.material === this.material) this.mesh.material = this.original;
  }

  dispose(): void { this.restore(); this.material.dispose(); }
}

const hinge = /* glsl */`
  #include <begin_vertex>
  float seam = .204 - .639*position.x*position.x;
  float lower = (1.-smoothstep(-.009,.011,position.y-seam))*smoothstep(-.071,.159,position.z);
  float theta = .524*lensFace.x;
  vec2 jaw = position.yz-vec2(.226,.036);
  mat2 drop = mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
  transformed.yz += (drop*jaw-jaw)*lower;
  float x = abs(position.x);
  float mask = (1.-smoothstep(.021,.211,x))*smoothstep(.345,.492,position.y)
             * (1.-smoothstep(.62,.741,position.y))*smoothstep(.083,.184,position.z);
  float brow = lensFace.w*(.085-.022*smoothstep(-.05,.05,position.x))-.017*min(lensFace.y,lensFace.z);
  transformed.y += brow*mask;
  vSkull = vec4(position,transformed.y);
  // Pull in the corners as he gasps, preserving the painted seam.
  float lip = lensFace.x*smoothstep(.109,.244,position.z)*(1.-smoothstep(.244,.361,position.y));
  transformed.x *= 1.-.264*lip;
  transformed.y += lip*(.012-.064*smoothstep(.004,.227,x))*(1.-.795*lower);
  transformed.x += .056*lower*(lensFace.y-lensFace.z);
`;

const sockets = /* glsl */`
  #include <emissivemap_fragment>
  // Isolate just the painted coals inside the eye sockets.
  float eye = smoothstep(.024,.119,diffuseColor.r-2.31*diffuseColor.b)
            * smoothstep(.083,.179,vSkull.z)*(1.-smoothstep(.117,.161,abs(vSkull.y-.454)));
  float squeeze = vSkull.x < 0. ? lensFace.y : lensFace.z;
  float centre = vSkull.y-.445-.09*(abs(vSkull.x)-.126)+1.5*pow(abs(abs(vSkull.x)-.127),2.);
  float rim = smoothstep(-.001,.01,abs(centre)-.106*(1.-squeeze)-.002);
  float lit = .094+.924*lensFace.w;
  totalEmissiveRadiance += diffuseColor.rgb*eye*(1.-rim)*lit;
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.011,.003,.002),rim*eye);
`;

const mouth = /* glsl */`
  float seam = .204-.639*vSkull.x*vSkull.x;
  float theta = .524*lensFace.x;
  float shift = (1.-cos(theta))*(seam-.226)+sin(theta)*(vSkull.z-.036);
  float s = seam-vSkull.w;
  float split = min(s,shift-s);
  float edge = .0015+.424*min(.01,fwidth(s));
  float bite = smoothstep(-edge,edge,split)*smoothstep(.013,.073,lensFace.x)
             *smoothstep(.125,.212,vSkull.z);
  vec3 cavity = vec3(.008,.002,.003)+vec3(.088,.01,.016)
      *smoothstep(.67,.996,s/max(.001,shift))*(1.-smoothstep(.082,.196,abs(vSkull.x)));
  gl_FragColor.rgb = mix(gl_FragColor.rgb,cavity,gl_FrontFacing ? bite : 1.);
  #include <tonemapping_fragment>
`;
