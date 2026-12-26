import * as THREE from 'three';
import type { EnemyKind } from './types';

/** Two inks per role. Retain the painted light, dark, wear, pattern and neutral
 * areas of the provider texture. The primary ink follows the source hue and the
 * trim picks up the other painted areas. Values stay linear through lighting. */
type Ink = readonly [source: number, primary: number, trim: number];
type Livery = EnemyKind | 'grindosaurus';
const inks: Partial<Record<Livery, Ink>> = {
  grindosaurus: [0x18753b, 0xd53726, 0xffb423],
  snapper:  [0xe21c28, 0x0095b6, 0xffb348],
  ironback: [0x18753b, 0x4365b4, 0xffab32],
  burrower: [0x8126bf, 0xff8c28, 0x6b284a],
  hunter:   [0xfba820, 0xe32943, 0x303da8],
  mortar:   [0xb6261b, 0x8bbc36, 0x8055bc],
  skimmer:  [0x264de1, 0xff3153, 0x06c5b9],
  shade:    [0x9b54cc, 0x00c497, 0xb1f3ff],
  diver:    [0x9b54cc, 0xff9c19, 0x087997],
  sweeper:  [0xc58923, 0xec2568, 0x44e6ff],
  pouncer:  [0x71c020, 0xffc020, 0x1ac8d1],
};

export function paintEnemy(material: THREE.Material, kind: Livery): void {
  const ink = inks[kind];
  if (!ink) return;
  const [key, primary, trim] = ink.map(hex => new THREE.Color(hex));
  const source = kind === 'skimmer' ? '#include <color_fragment>' : '#include <map_fragment>';
  const original = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.enemyCloth = { value: kind === 'hunter' };
    shader.uniforms.enemyKey = { value: key };
    shader.uniforms.enemyPrimary = { value: primary };
    shader.uniforms.enemyTrim = { value: trim };
    shader.fragmentShader = `uniform bool enemyCloth;
uniform vec3 enemyKey, enemyPrimary, enemyTrim;
${shader.fragmentShader}`.replace(source, `${source}
      vec3 pigment = diffuseColor.rgb;
      float peak = max(max(pigment.r, pigment.g), pigment.b);
      float base = min(min(pigment.r, pigment.g), pigment.b);
      float chroma = peak - base;
      vec3 hue = (pigment - base) / max(chroma, 0.0001);
      vec3 key = enemyKey - min(min(enemyKey.r, enemyKey.g), enemyKey.b);
      float mask = smoothstep(0.94, 0.999, dot(hue, normalize(key)) / max(length(hue), 0.01));
      vec3 dye = mix(enemyTrim, enemyPrimary, mask);
      float strength = smoothstep(0.08, 0.64, chroma / max(peak, 0.001));
      if (enemyCloth) {
        // Preserve the face, hair and skin. Pick out the woven sash, hem,
        // skirt and turquoise edging in their original painted channels.
        float sash = smoothstep(0.237, 0.315, hue.g) * smoothstep(0.77, 0.98, hue.r);
        float skirt = (1.0 - smoothstep(0.077, 0.145, hue.g)) *
          smoothstep(0.045, 0.11, peak) * smoothstep(0.93, 1.0, hue.r);
        float edging = smoothstep(0.63, 0.88, hue.b) * smoothstep(0.25, 0.49, hue.g);
        strength *= max(sash, max(skirt, edging));
        dye = mix(mix(enemyTrim, enemyPrimary, sash), vec3(1.0, 0.74, 0.09), edging);
      }
      float value = max(max(dye.r, dye.g), dye.b);
      vec3 painted = vec3(base) + dye * (chroma / sqrt(value));
      diffuseColor.rgb = mix(pigment, painted, strength);
    `);
  };
  // All treatments share one shader. Keep the imported maps immutable.
  material.customProgramCacheKey = () => cacheKey + '|enemy-ink-1|' + source;
}

/** Light the recesses of the original carving. Sampling in local space and
 * masking the depth keeps the eyebrows, teeth, sides and back unlit. */
export function lightIdol(material: THREE.Material, flame: THREE.Vector3): void {
  const original = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.idolFlame = { value: flame };
    shader.vertexShader = 'varying vec3 idolStone;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n idolStone = position;');
    shader.fragmentShader = 'uniform vec3 idolFlame; varying vec3 idolStone;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 block = vec3(abs(idolStone.x),idolStone.yz);
      vec2 hotEye = vec2(block.x-.182, block.y-.141-.24*(block.x-.18));
      float eyes = 1.0-smoothstep(.041,.093,length(hotEye*vec2(.83,1.25)));
      float breath = 1.0-smoothstep(.073,.137,length(vec2(.53*block.x,block.y+.144)));
      float depth = smoothstep(-.012,.032,block.z)*(1.0-smoothstep(.238,.314,block.z));
      float pulse = .93 + .05*sin(23.0*idolFlame.z+28.0*block.x)+.03*sin(49.0*idolFlame.z+22.0*block.y);
      float heat = depth*pulse*(eyes*idolFlame.x+breath*idolFlame.y);
      totalEmissiveRadiance += vec3(1.0,.128,.008)*heat + vec3(.65,.66,.24)*max(0.0,heat-1.12);`);
  };
  material.customProgramCacheKey = () => key + '|idol-fire';
}

/** Markings live in the original bind space and are shaded with the atlas.
 * The patterns can be read on a sunlit pier as well as in a dark corridor.
 * Repeated parts of a spinning blade use the same material and grain. */
const detail: Partial<Record<Livery, string>> = {
  ironback: `
    // Two brass chevrons follow the curve of the steel-blue carapace.
    float shell = smoothstep(.34,.47,q.y) * (1.-smoothstep(.215,.315,q.z));
    float line = abs(q.z + .042 + .49*q.x);
    float border = enemyStripe(line-.125,.048) * shell;
    float gold = enemyStripe(line-.125,.031) * shell;
    pattern = mix(pattern,vec3(.026,.039,.075),border);
    pattern = mix(pattern,vec3(1.,.58,.13)*grain,gold);
    float rim = enemyStripe(q.y-.428,.019)*(1.-smoothstep(.19,.30,q.z));
    pattern = mix(pattern,vec3(.55,.78,.96)*grain,rim);
    glowMark = vec3(.93,.47,.075)*gold*gesture.z;`,
  grindosaurus: `
    float shell = smoothstep(.36,.48,q.y) * (1.-smoothstep(.24,.34,q.z));
    float blaze = enemyStripe(q.x-.165,.055) + enemyStripe(q.x-.25,.013);
    pattern = mix(pattern,vec3(1.,.76,.32)*grain,blaze*shell);`,
  snapper: `
    // Two white arcs on the raised shield. Leave brow, eyes and mouth clear.
    float shell = smoothstep(.53,.72,q.y)*(1.-smoothstep(.24,.35,q.z));
    float rings = abs(length(vec2(q.x*.92,q.z+.06))-.30);
    pattern = mix(pattern,vec3(.01,.13,.21)*grain,enemyStripe(rings-.042,.039)*shell);
    pattern = mix(pattern,vec3(.87,.98,.9)*grain,enemyStripe(rings-.042,.022)*shell);
    float claw = smoothstep(.245,.335,q.z)*(1.-smoothstep(.315,.404,q.y));
    float cuff = enemyStripe(q.y+.45*q.x-.413,.03);
    pattern = mix(pattern,vec3(1.,.62,.11)*grain,claw*cuff);`,
  burrower: `
    float spine = smoothstep(.65,.72,q.y)*smoothstep(.20,.40,pigment.g);
    float stripe = enemyStripe(q.y+.14*q.z-.767,.046);
    pattern = mix(pattern,vec3(.20,.052,.079)*grain,spine*stripe);
    pattern = mix(pattern,vec3(1.,.81,.28)*grain,spine*smoothstep(.812,.94,q.y));`,
  pouncer: `
    float throat = smoothstep(.19,.255,q.z)*(1.-smoothstep(.19,.25,q.x));
    vec2 centre = vec2(q.x,q.y-.423);
    float ring = enemyStripe(length(centre)-.137,.022) + enemyStripe(length(centre)-.066,.018);
    pattern = mix(pattern,vec3(.01,.28,.31)*grain,ring*throat);
    glowMark = vec3(.3,.94,.85)*throat*ring*gesture.x;
    float stripe = enemyStripe(q.y-.53-.34*q.z,.025)*smoothstep(.29,.365,q.x);
    pattern = mix(pattern,vec3(.04,.48,.49)*grain,stripe);`,
  sweeper: `
    float blade = smoothstep(.447,.50,q.x);
    float cuts = enemyStripe(abs(q.x-.841)-.074,.038);
    pattern = mix(pattern,vec3(.12,.028,.13)*grain,blade*cuts);
    pattern = mix(pattern,vec3(.89,1.,.91)*grain,smoothstep(.936,.95,q.x));
    glowMark = vec3(.17,.94,1.)*blade*(1.-cuts)*gesture.x*.46;`,
  mortar: `
    float stripe = enemyStripe(q.z-.128,.018)+enemyStripe(q.z-.064,.011);
    pattern = mix(pattern,vec3(.96,.79,.21)*grain,stripe);
    glowMark = vec3(1.,.35,.09)*stripe*gesture.x;`,
};

const lens = `
  // The existing glass lies behind a sculpted brow. Draw the iris and
  // mechanical shutter only on the glass, leaving the brass rim in place.
  vec2 eye = vEnemyBind.xy-vec2(-.005,.034);
  float glass = (1.-smoothstep(.084,.108,length(eye*vec2(1.,1.21))))*
    smoothstep(.23,.26,q.z)*(1.-smoothstep(.275,.30,q.z));
  float iris = length((eye-vec2(gesture.y*.042,0.))*vec2(1.45,.87));
  float openEye = 1.-smoothstep(.021,.029,iris);
  float slit = 1.-smoothstep(.063-.058*gesture.z,.077-.058*gesture.z,abs(eye.y));
  float gleam = 1.-smoothstep(.005,.012,length(eye-vec2(gesture.y*.042-.015,.018)));
  vec3 glassColor = mix(LENS_TINT,vec3(1.,.165,.023),gesture.x);
  vec3 ring = mix(glassColor,vec3(.016,.007,.032),openEye)+vec3(.78)*gleam;
  pattern = mix(pattern,mix(vec3(.011,.02,.035),ring,slit),glass);
  glowMark = glass*slit*(1.-openEye)*glassColor*(.16+gesture.x*1.4);`;

/** Only the animated barrel and the eye have a material split. No textures
 * or model buffers are duplicated by the role-specific treatment. */
export function paintedPart(kind:Livery, name:string):boolean {
  if (kind==='mortar') return name==='barrelSurface';
  if (kind==='floater'||kind==='shade'||kind==='diver') return name==='headSurface';
  return !!detail[kind];
}

export function markEnemy(mat:THREE.Material, kind:Livery, gesture:THREE.Vector4):void {
  let lines = detail[kind];
  if (kind==='floater'||kind==='shade'||kind==='diver') {
    const colour = kind==='floater'?'vec3(1.,.66,.035)':kind==='shade'?'vec3(.15,.97,.85)':'vec3(.54,.78,1.)';
    lines = lens.replace('LENS_TINT',colour);
  }
  if (!lines) return;
  const patch = lines;
  const original = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = function(shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.enemyGesture = {value:gesture};
    const declaration = 'uniform vec4 enemyGesture; varying vec3 vEnemyBind;\n';
    // Separate the throat sac from the head nod. Expansion is local to
    // its pale underside. The four support joints and head stay in place.
    const throat = kind==='pouncer' ? `
      vec2 throatUV = (position.xy-vec2(0.,.412))*vec2(3.84,3.29);
      float throatLift = (1.-smoothstep(.24,1.,length(throatUV)))*smoothstep(.159,.265,position.z);
      transformed += vec3(throatUV.x*.052,-.034,.131)*throatLift*enemyGesture.w;` : '';
    shader.vertexShader = declaration + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvEnemyBind = position;\n'+throat);
    shader.fragmentShader = declaration + `
      float enemyStripe(float d,float width) {
        float aa = max(.0015, fwidth(d)*.6);
        return 1.0-smoothstep(width-aa,width+aa,abs(d));
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 glowMark = vec3(0.);
      {
        vec3 pigment = diffuseColor.rgb;
        vec3 pattern = pigment;
        float grain = .32 + min(.94,sqrt(max(max(pigment.r,pigment.g),pigment.b))*1.52);
        vec3 q = vec3(abs(vEnemyBind.x),vEnemyBind.yz);
        vec4 gesture = enemyGesture;
        ${patch}
        diffuseColor.rgb = pattern;
      }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowMark;');
  };
  mat.customProgramCacheKey = () => key+'|enemy-mark-'+kind;
}
