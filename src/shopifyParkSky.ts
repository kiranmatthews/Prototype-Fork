import * as THREE from 'three';

// The archived Shopify skate build's painted sky (its VirtualShadows chunk, `bP`): a dome that goes from a pale
// horizon to a deep zenith with a small hot sun in it, and a ring of painted cloud cards out at 820 m, all of it
// following the camera. Here it is two draws, laid down before the park as its background: they write no depth,
// no surface and no line flags, so the park's ink and fog treat it as the sky the level's haze stood for.
// Distances are the archive's park metres: the dome hangs in the park's own root.

const DOME_RADIUS = 1000, CLOUD_DISTANCE = 820;
/** The sun's disc, as the chord the archive measures it by: 3.5 degrees across. */
const SUN_CHORD = 2 * Math.sin(THREE.MathUtils.degToRad(3.5 / 2) / 2);
export const SKY_HORIZON = '#b3e1e4';
const SKY_ZENITH = '#45b2cc', SKY_SUN = '#fff6dc', SKY_SPREAD = .42;
/** A cloud: [azimuth, elevation (degrees), size, sheet of the six, flipped]. */
export type CloudCard = readonly [number, number, number, number, boolean];
/** The archive's own list of its cards. */
const CARDS: readonly CloudCard[] = [
  [-178, 14, 300, 0, false], [-158, 5, 210, 3, false], [-136, 19, 200, 1, false], [-112, 9, 320, 4, true],
  [-90, 23, 200, 5, false], [-70, 6, 260, 2, true], [-48, 15, 330, 0, true], [-14, 23, 170, 1, true],
  [-8, 4, 240, 3, false], [11, 10, 280, 3, true], [30, 18, 300, 4, false], [42.5, 6.2, 200, 2, false],
  [54.5, 13.5, 200, 5, true], [78, 13, 340, 2, false], [103.5, 12.8, 220, 0, false], [110, 4, 250, 5, false],
  [130, 10, 290, 4, true], [150, 17, 210, 1, false], [165, 6, 210, 3, true],
];

const DOME_VERTEX = /* glsl */`
varying vec3 vDirection;
void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const DOME_FRAGMENT = /* glsl */`
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uSun;
uniform vec3 uSunDirection;
uniform float uSpread;
uniform float uChord;
varying vec3 vDirection;
void main() {
  vec3 direction = normalize(vDirection);
  float up = pow(smoothstep(0., uSpread, max(direction.y, 0.)), .8);
  vec3 sky = mix(uHorizon, uZenith, up);
  float off = distance(direction, uSunDirection), soft = max(fwidth(off) * .75, 1e-6), inside = uChord - off;
  sky = mix(sky, uSun, smoothstep(-soft, soft, inside)) + uSun * 15. * smoothstep(soft, 3. * soft, inside);
  gl_FragColor = vec4(sky, 1.);
  #include <colorspace_fragment>
}`;
const CLOUD_VERTEX = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const CLOUD_FRAGMENT = /* glsl */`
uniform sampler2D uClouds;
varying vec2 vUv;
void main() {
  vec4 texel = texture2D(uClouds, vUv);
  if (texel.a < .004) discard;
  gl_FragColor = texel;
  #include <colorspace_fragment>
}`;

function cloudCards(cards: readonly CloudCard[]): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  for (const [azimuth, elevation, size, sheet, flip] of cards) {
    const l = THREE.MathUtils.degToRad(azimuth), u = THREE.MathUtils.degToRad(elevation);
    matrix.makeRotationY(l + Math.PI).setPosition(Math.sin(l) * Math.cos(u) * CLOUD_DISTANCE, Math.sin(u) * CLOUD_DISTANCE,
      Math.cos(l) * Math.cos(u) * CLOUD_DISTANCE);
    const first = positions.length / 3, column = (sheet % 3) / 3, row = sheet < 3 ? .5 : 0;
    for (const [x, y] of [[0, 1], [1, 1], [0, 0], [1, 0]]) {
      point.set((x - .5) * size, (y - .5) * size, 0).applyMatrix4(matrix);
      positions.push(point.x, point.y, point.z);
      uvs.push(column + (flip ? 1 - x : x) / 3, row + y / 2);
    }
    index.push(first, first + 2, first + 1, first + 2, first + 3, first + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

export interface ShopifyParkSky {
  group: THREE.Group;
  /** Whether the cloud cards were drawn the last time the sky was. */
  readonly drawn: {dome: number; clouds: number};
  dispose(): void;
}

/** The sky, its sun along `sun`. `frame` is told each time the sky is drawn (once a frame the park is seen in), with
 * the camera it is drawn for. `ring` says where its clouds stand. */
export function createShopifyParkSky(clouds: THREE.Texture | null, sun: THREE.Vector3,
  frame: (camera: THREE.Camera) => void, ring: readonly CloudCard[] = CARDS): ShopifyParkSky {
  const group = new THREE.Group();
  group.name = 'Shopify park sky';
  const drawn = {dome: 0, clouds: 0};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS, 48, 24), new THREE.ShaderMaterial({
    name: 'Shopify park sky', vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, side: THREE.BackSide,
    depthTest: false, depthWrite: false, fog: false,
    uniforms: {uHorizon: {value: new THREE.Color(SKY_HORIZON)}, uZenith: {value: new THREE.Color(SKY_ZENITH)},
      uSun: {value: new THREE.Color(SKY_SUN)}, uSunDirection: {value: sun.clone().normalize()},
      uSpread: {value: SKY_SPREAD}, uChord: {value: SUN_CHORD}},
  }));
  dome.name = 'Shopify park sky dome';
  dome.renderOrder = -10; dome.frustumCulled = false;
  dome.castShadow = dome.receiveShadow = false;
  const local = new THREE.Vector3(), inverse = new THREE.Matrix4();
  dome.onBeforeRender = (_renderer, _scene, camera) => {
    // (it stands about the camera, wherever that is in the park)
    inverse.copy((group.parent ?? group).matrixWorld).invert();
    local.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
    if (!group.position.equals(local)) { group.position.copy(local); group.updateMatrixWorld(true); }
    drawn.dome++;
    frame(camera);
  };
  group.add(dome);
  let cards: THREE.Mesh | null = null;
  if (clouds) {
    clouds.colorSpace = THREE.SRGBColorSpace; clouds.anisotropy = 8; clouds.needsUpdate = true;
    cards = new THREE.Mesh(cloudCards(ring), new THREE.ShaderMaterial({
      name: 'Shopify park clouds', vertexShader: CLOUD_VERTEX, fragmentShader: CLOUD_FRAGMENT, side: THREE.DoubleSide,
      depthTest: false, depthWrite: false, fog: false, blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: {uClouds: {value: clouds}},
    }));
    cards.name = 'Shopify park clouds';
    cards.renderOrder = -5; cards.frustumCulled = false;
    cards.castShadow = cards.receiveShadow = false;
    cards.onBeforeRender = () => { drawn.clouds++; };
    group.add(cards);
  }
  return {group, drawn, dispose() {
    for (const mesh of [dome, cards]) if (mesh) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
    clouds?.dispose();
  }};
}
