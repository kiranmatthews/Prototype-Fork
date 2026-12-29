import * as THREE from 'three';
import { INK } from './model';

/** The colour the ground fades into, and the sky's own colour where the two meet. */
export function groveSkyColour(): THREE.Color { return new THREE.Color(INK.fog); }

/** Toward the moon: low, a little left of straight down the course. */
const MOON = new THREE.Vector3(-.18, .16, -.97).normalize();

const VERTEX = /* glsl */`
uniform mat4 cameraWorld;
varying vec3 ray;
void main() {
  // The view ray of each corner, from the projection itself (so an off-centre view stays right). A parallel view has one ray.
  vec3 v = projectionMatrix[2][3] < -.5
    ? vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0)
    : vec3(0.0, 0.0, -1.0);
  ray = mat3(cameraWorld) * v;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

const FRAGMENT = /* glsl */`
uniform vec3 fogInk, zenithInk, moonInk, moonDir, moonX, moonY;
uniform float time;
varying vec3 ray;

const float DEG = 57.29578;
const float MOON_SIZE = .0785; // radians, middle to rim: nine degrees across

// smoothstep that may also run downward, which the language itself leaves open.
float ease(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }

// ---- chance and noise: whole-number hashes, the same on every machine
vec3 dice(float a, float b, float c) {
  uvec3 q = uvec3(ivec3(int(a), int(b), int(c))) * uvec3(1597334673u, 3812015801u, 2798796415u);
  q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u);
  return vec3(q) * (1.0 / 4294967295.0);
}
// Gradient noise, about -.7 to .7, that closes on itself every "lap" cells: no seam behind the player.
float grain(vec2 p, float lap) {
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float l = mod(i.x, lap), r = mod(i.x + 1.0, lap);
  vec2 a = dice(l, i.y, 7.0).xy * 2.0 - 1.0, b = dice(r, i.y, 7.0).xy * 2.0 - 1.0;
  vec2 c = dice(l, i.y + 1.0, 7.0).xy * 2.0 - 1.0, d = dice(r, i.y + 1.0, 7.0).xy * 2.0 - 1.0;
  return mix(mix(dot(a, f), dot(b, f - vec2(1, 0)), u.x), mix(dot(c, f - vec2(0, 1)), dot(d, f - vec2(1, 1)), u.x), u.y);
}

// ---- the far wood. Everything is measured in degrees across the sky, and each shape gives its distance.
// A limb that curls in on itself: from "a", leaving at angle "from", "turn" radians round (its sign says which way), tapering
// to nothing. "fingers" long thorns stand on its outer side and lean toward its tip.
float limb(vec2 p, vec2 a, float from, float r, float turn, float w, float fingers, float curl, float chance) {
  float s = turn < 0.0 ? -1.0 : 1.0, sweep = abs(turn);
  vec2 back = vec2(sin(from), -cos(from)) * s;        // from the middle of the curl to its start
  vec2 q = p - a;
  if (dot(q, q) > 7.8 * r * r) return 9.0;            // out of its reach
  q += back * r;
  float along = atan((back.x * q.y - back.y * q.x) * s, dot(back, q));
  along = (along < -.6 ? along + 6.2831853 : along) / sweep;
  if (along > 1.0) return 9.0;
  if (along < 0.0) return length(p - a) - w;   // a round shoulder, inside the trunk
  float v = length(q) - r * (1.0 - curl * along);
  float d = abs(v) - w * (1.0 - .92 * along);
  if (fingers > 0.0 && v > 0.0) {
    float n = along * fingers, i = floor(n), pick = fract(sin(i * 12.99 + chance * 78.2) * 437.5);
    float tall = r * (.36 + .46 * pick) * (1.0 - .45 * along), u = (n - i - .22) / fingers * sweep * (r + v);
    float c = v / tall;
    if (c < 1.0) d = min(d, (abs(u - v * .30 - v * c * .32) - w * .74 * (1.0 - .7 * along) * (1.0 - c)) * .85);
  }
  return d;
}
// Each tree is one unit tall and stands on 0.
float bare(vec2 p, vec3 k, float id, float seed) {
  if (abs(p.x) > .8 || p.y > 1.15) return 9.0;
  if (k.z < .5) p.x = -p.x;
  float ph = k.y * 6.28, y = clamp(p.y, 0.0, 1.0), lean = .06 + .20 * k.x;
  #define SPINE(h) (lean * (h) * (h) + .042 * (sin((h) * 6.0 + ph) - sin(ph)))
  float top = .70, d = (abs(p.x - SPINE(y)) - (.070 - .054 * y + .085 * exp(-max(p.y, 0.0) * 13.0))) * .92;
  d = max(d, p.y - top);
  // The head bows over and curls up; arms reach out and up under it, and droop at the wrist.
  float bow = atan(1.0, 2.0 * lean * top + .25 * cos(top * 6.0 + ph));
  d = min(d, limb(p, vec2(SPINE(top - .01), top - .01), bow, .15 + .05 * k.y, -(2.3 + 2.0 * k.x), .034, 2.0, .40, k.x));
  for (int i = 0; i < 5; i++) {
    float n = float(i), s = mod(n, 2.0) < .5 ? -1.0 : 1.0; vec3 q = dice(id, seed, 31.0 + n);
    float h = .27 + n * .095 + q.x * .05, r = (.40 - .055 * n) * (.70 + .5 * q.y);
    float from = s > 0.0 ? .95 + .45 * q.z : 2.19 - .45 * q.z;
    d = min(d, limb(p, vec2(SPINE(h), h), from, r, (q.x > .80 ? .8 : -1.0) * s * (1.0 + .9 * q.x), .044 - .005 * n, 2.0 + floor(q.y * 1.6), .28, q.z));
  }
  return d;
}
// Fir and cypress are one drawing: tiers of ragged boughs that hang, or tongues that lick upward, on a spine whose tip hooks over.
float spire(vec2 p, vec3 k, float soft, bool flame) {
  if (abs(p.x) > .6 || p.y > 1.05) return 9.0;
  float y = clamp(p.y, 0.0, 1.0), y3 = y * y * y, at = (k.x - .5) * (.42 * y3 + .5 * y3 * y3) + .03 * sin(y * 8.0 + k.y * 6.28);
  float x = p.x - at, side = x < 0.0 ? 0.0 : .43, tiers = 4.0 + floor(k.z * 3.0);
  float climb = (y + abs(x) * (flame ? -1.5 : .85)) * tiers + side + k.y, saw = fract(climb), edge = soft * tiers * 2.0 + .05, w;
  if (flame) w = (.125 + .05 * k.y) * pow(max(0.0, sin(3.1416 * pow(y, .60))), .8) * mix(.55, 1.15, saw * ease(1.0, 1.0 - edge, saw));
  else w = (.20 + .11 * k.y) * pow(1.0 - y, .8) * mix(.40, 1.0, (1.0 - saw) * ease(0.0, edge, saw));
  return max((abs(x) - w - .010 - .035 * exp(-y * 9.0)) * .72, p.y - 1.0);
}
// A willow: a heavy bowed head whose torn hem hangs to different lengths.
float willow(vec2 p, vec3 k, float id, float seed) {
  float lean = (k.x - .5) * .3, x = (p.x - lean) * (1.15 + .5 * k.y);
  if (abs(x) > .6 || p.y > 1.05) return 9.0;
  float trunk = abs(p.x - lean * p.y - .03 * sin(p.y * 7.0 + k.y * 6.0)) - .045 - .08 * exp(-max(p.y, 0.0) * 11.0);
  float n = x * 12.0 + sin(p.y * 5.0) * .3, i = floor(n), f = abs(n - i - .5) * 2.0; vec3 q = dice(i + 40.0, id, seed);
  float dome = .97 - 1.3 * x * x - 14.0 * x * x * x * x + .016 * sin(x * 21.0 + k.z * 6.0) + .008 * sin(x * 47.0 + k.x * 6.0);
  float hem = mix(.30 + .32 * q.x, .70, f * f * .7) + .1 * x * x;
  return min(max(trunk, p.y - .8) * .95, max((p.y - dome) * .5, (hem - p.y) * .28));
}
// A whole row: "count" places round the sky, "foot" and "tall" in degrees, "mixOf" how many are bare, then fir, then cypress, and how many places are taken.
float row(float az, float el, float count, float seed, float foot, float tall, float px, float spikes, vec4 mixOf) {
  float wide = 360.0 / count, x = az / wide, cell = floor(x), d = 9.0;
  // The brush at their feet, ragged, closes the row where no tree stands.
  float brush = foot + tall * (.19 + .20 * grain(vec2(x * 1.5, seed), count * 1.5) + .16 * grain(vec2(x * 6.0, seed + 5.0), count * 6.0));
  float n = x * spikes, at = floor(n), f = abs(n - at - .5) * 2.0;   // small far crowns, point by point
  if (spikes > 0.0) brush = max(brush, foot + tall * (.26 + .36 * dice(mod(at, count * spikes), seed, 3.0).x) * (1.0 - pow(f, .85)));
  d = (el - brush) * .7;
  if (d < -.3) return d;                              // deep in it: no need to look for trees
  for (int i = -1; i <= 1; i++) {
    float id = mod(cell + float(i), count); vec3 k = dice(id, seed, 1.0), l = dice(id, seed, 2.0);
    if (l.x > mixOf.w) continue;                      // a gap
    float h = tall * (.58 + .42 * l.y * l.y + .12 * sin(id * .9));
    vec2 p = vec2(az - (cell + float(i) + .5 + (l.z - .5) * .6) * wide, el - foot) / h;
    float kind = fract(l.x * 17.3);
    if (kind < mixOf.x) { p /= 1.2; h *= 1.2; }
    d = min(d, h * (kind < mixOf.x ? bare(p, k, id, seed) : kind < mixOf.z ? spire(p, k, px / h, kind > mixOf.y) : willow(p, k, id, seed)));
  }
  return d;
}

// ---- cloud: long torn bands. x runs round the sky, y climbs, both in cells.
float cloud(vec2 p, int octaves) {
  float sum = 0.0, by = .60, lap = 16.0;
  vec2 pull = vec2(grain(p * vec2(1.0, 1.4) + vec2(0.0, 40.0), lap), grain(p * vec2(1.0, .7) + vec2(0.0, 80.0), lap));
  p += pull * vec2(.9, .45);
  for (int i = 0; i < octaves; i++) {
    sum += by * grain(p, lap);
    p = vec2(p.x * 2.0 + time * .005, p.y * 2.0 + 17.0); lap *= 2.0; by *= .55;
  }
  return sum;
}

vec3 stars(vec3 d, float px, float cells, float share, float size, float seed) {
  vec3 a = abs(d); float face; vec2 uv;
  if (a.x > a.y && a.x > a.z) { face = d.x > 0.0 ? 0.0 : 1.0; uv = d.yz / a.x; }
  else if (a.y > a.z) { face = d.y > 0.0 ? 2.0 : 3.0; uv = d.xz / a.y; }
  else { face = d.z > 0.0 ? 4.0 : 5.0; uv = d.xy / a.z; }
  vec2 cell = floor((uv * .5 + .5) * cells);
  vec3 r = dice(cell.x, cell.y, seed + face), q = dice(cell.x, cell.y, seed + face + 10.0);
  if (r.z > share) return vec3(0);
  vec2 at = ((cell + .2 + .6 * r.xy) / cells) * 2.0 - 1.0;
  vec3 s = normalize(face < 1.5 ? vec3(face < .5 ? 1.0 : -1.0, at) : face < 3.5 ? vec3(at.x, face < 2.5 ? 1.0 : -1.0, at.y) : vec3(at, face < 4.5 ? 1.0 : -1.0));
  // Never smaller than a pixel and a bit: it dims instead, and does not flicker as the camera moves.
  float want = size * (.55 + .9 * q.x * q.x), rad = max(want, px * 1.1), off = length(d - s) / rad;
  float twinkle = .8 + .2 * sin(time * (.7 + 1.6 * q.y) + q.z * 40.0);
  float shine = exp(-off * off * 1.6) * min(1.0, want * want / (rad * rad));
  // The largest few throw a small four-pointed glint, level with the horizon.
  if (size > .001 && q.x > .86) {
    vec3 level = normalize(vec3(-s.z, 0.0, s.x)), v = (d - s) / (size * 1.5);
    float a1 = abs(dot(v, level)), a2 = abs(dot(v, cross(level, s)));
    shine += .55 * max(0.0, 1.0 - (a1 + a2) * .22) * exp(-min(a1, a2) * 3.2) * ease(4.5, 1.0, max(a1, a2));
  }
  return mix(vec3(.72, .82, 1.0), vec3(1.0, .93, .82), q.y * q.y) * shine * twinkle;
}

void main() {
  vec3 d = normalize(ray);
  float px = max(length(dFdx(ray)), length(dFdy(ray))) / length(ray) + 1e-6;
  float el = asin(clamp(d.y, -1.0, 1.0)) * DEG, az = atan(d.x, -d.z) * DEG;
  vec3 colour = vec3(0);
  float clear = 1.0;
  if (el < -3.0) { gl_FragColor = vec4(fogInk, 1.0); }
  else {
    float a = acos(clamp(dot(d, moonDir), -1.0, 1.0)), rim = max(0.0, a - MOON_SIZE);
    float low = ease(-2.6, 2.5, el);            // all light dies toward the ground's own fog
    // Light in the haze round the moon.
    vec3 glow = (vec3(.34, .42, .56) * .62 * exp(-rim * 26.0) + vec3(.17, .25, .46) * .42 * exp(-rim * 7.5) + vec3(.13, .15, .36) * .22 * exp(-rim * 2.6)) * low;
    float pxd = px * DEG;

    // Three rows of trees, the nearest first: what they hide is not worked out.
    if (el < 12.0) {
      float mist = el + .9 * grain(vec2(az / 9.0 + time * .012, 3.0), 40.0);
      for (int i = 0; i < 3; i++) {
        float n = float(i);
        if (el > (i == 0 ? 12.0 : i == 1 ? 8.3 : 6.3)) continue; // over the tallest of this row
        float e = i == 0 ? row(az, el, 40.0, 10.0, -1.6, 10.4, pxd, 0.0, vec4(.56, .74, .92, .80))
          : i == 1 ? row(az, el, 80.0, 24.0, -.9, 7.0, pxd, 0.0, vec4(.22, .68, .94, .90)) : row(az, el, 144.0, 37.0, -.3, 4.8, pxd, 3.0, vec4(.06, .74, .97, .95));
        float cover = ease(pxd * .75, -pxd * .75, e);
        if (cover > 0.0) {
          vec3 dark = mix(zenithInk * .75, fogInk, .10 + .27 * n) + glow * (.05 + .13 * n);
          vec3 veil = fogInk + glow * .5;
          vec3 ink = mix(veil, dark, ease(-1.4 + n * .5, 2.6 + n * .7, mist));
          ink += glow * (.6 - .2 * n) * ease(-.11, .0, e) * ease(0.0, 2.5, mist);   // a hair of moonlight round every edge
          colour += clear * cover * ink; clear *= 1.0 - cover;
          if (clear < .004) break;
        }
      }
    }

    if (clear >= .004) {
      float up = max(0.0, d.y);
      vec3 violet = vec3(.0140, .0125, .0620);
      vec3 sky = mix(fogInk, violet, ease(.02, .30, up)); sky = mix(sky, zenithInk, ease(.22, .85, up));
      vec3 lit = stars(d, px, 26.0, .30, .0016, 100.0) + stars(d, px, 64.0, .34, .0008, 200.0) * .6;
      sky += lit * ease(.03, .22, up) * ease(.02, .22, rim);
      sky += glow;

      // The moon: a pale ball with soft seas and a few round craters.
      if (a < MOON_SIZE * 1.1) {
        vec2 m = vec2(dot(d, moonX), dot(d, moonY)) / sin(MOON_SIZE); float r = length(m), z = sqrt(max(0.0, 1.0 - r * r));
        vec3 face = moonInk;
        float wobble = grain(m * 5.0 + 3.0, 64.0), sea = grain(m * 1.25 + vec2(5.3, 2.2), 64.0) + .45 * grain(m * 2.9 + 9.0, 64.0) + .12 * wobble;
        face *= mix(vec3(1), vec3(.66, .73, .86), ease(-.10, .22, sea) * .62);
        for (int i = 0; i < 9; i++) {
          vec3 k = i == 0 ? vec3(-.36, .26, .27) : i == 1 ? vec3(.42, -.14, .18) : i == 2 ? vec3(-.16, -.50, .15) : i == 3 ? vec3(.34, .52, .12)
            : i == 4 ? vec3(-.70, -.20, .10) : i == 5 ? vec3(.06, .02, .075) : i == 6 ? vec3(.72, .26, .07) : i == 7 ? vec3(.30, -.70, .09) : vec3(-.02, .76, .06);
          // Foreshortened toward the rim, a little out of round, lit from the upper left.
          vec2 v = m - k.xy, out2 = normalize(k.xy); v += out2 * dot(v, out2) * dot(k.xy, k.xy) * .8; v /= k.z;
          float t = length(v) + .22 * wobble;
          if (t < 1.6) {
            float side = dot(v, vec2(-.6, .8)) / max(length(v), .001), wall = ease(.45, .92, t) * ease(1.08, .94, t);
            face *= 1.0 - .11 * ease(1.04, .84, t) - .17 * wall * ease(-.3, .9, side);
            face += vec3(.09, .09, .08) * (wall * ease(.1, -.9, side) + .5 * ease(.96, 1.06, t) * ease(1.5, 1.06, t) * ease(-.2, 1.0, side));
          }
        }
        float ball = dot(vec3(m, z), normalize(vec3(-.45, .5, .74)));
        face *= mix(vec3(.60, .68, .86), vec3(1), ease(-.15, .75, ball));
        sky = mix(sky, face, ease(1.0 + px / MOON_SIZE, 1.0 - px / MOON_SIZE, r));
      }

      // Cloud, in front of the moon.
      vec2 p = vec2((az / 360.0) * 16.0 + time * .003, 3.0 * log(1.0 + max(el, -2.0) / 9.0));
      float bias = -.04 + .11 * sin(p.y * 3.6 - 4.77) - .8 * ease(34.0, 78.0, el);
      float body = cloud(p, 5) + bias;
      if (body > 0.0) {
        vec2 toMoon = vec2(sin(atan(moonDir.x, -moonDir.z) - az / DEG), asin(moonDir.y) - el / DEG) * DEG; toMoon /= length(toMoon) + 1.0;
        float ahead = cloud(p + toMoon * vec2(.06, .20), 4) + bias;
        float thick = ease(0.0, .13, body), near = exp(-rim * 4.5), face = clamp((body - ahead) * 3.5 + .35, 0.0, 1.0), torn = 1.0 - ease(.0, .17, body);
        vec3 ink = mix(vec3(.016, .018, .066), vec3(.056, .068, .200), face) + vec3(.40, .51, .74) * near * (.02 + .26 * face * face + .85 * torn * near);
        ink = mix(ink, fogInk + glow * .6, ease(7.0, 0.0, el) * .7);
        sky = mix(sky, ink, thick * .94 * low);
      }
      colour += clear * sky;
    }
    colour = mix(fogInk, colour, ease(-3.0, -1.8, el));
    // Under one step of fixed grain: long dark slopes of colour would show their steps in eight bits. (Weighed for the
    // eye's curve here, so that it is as fine when the frame is kept linear for a later pass.)
    colour += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) * sqrt(max(colour, 0.0)) * (1.5 / 255.0);
    gl_FragColor = vec4(colour, 1.0);
  }
  #include <colorspace_fragment>
}`;

/** The whole night behind the grove: one picture worked out for each pixel from where it looks, drawn before everything else.
 * It stands at infinity, meets the ground's fog at the horizon, and only its clouds, mist and stars stir. */
export class GroveSky {
  private readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(parent: THREE.Object3D) {
    const across = new THREE.Vector3(0, 1, 0).cross(MOON).normalize().negate();
    const material = new THREE.ShaderMaterial({
      name: 'Nightmare Grove · sky', vertexShader: VERTEX, fragmentShader: FRAGMENT, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
      uniforms: {
        cameraWorld: { value: new THREE.Matrix4() }, time: { value: 0 },
        fogInk: { value: groveSkyColour() }, zenithInk: { value: new THREE.Color(INK.zenith) }, moonInk: { value: new THREE.Color(INK.moon) },
        moonDir: { value: MOON.clone() }, moonX: { value: across }, moonY: { value: new THREE.Vector3().crossVectors(across, MOON).normalize() },
      },
    });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.sheet.name = 'Nightmare Grove · sky';
    this.sheet.renderOrder = -100; this.sheet.frustumCulled = false;
    this.sheet.userData.noShadow = true; this.sheet.userData.solidSurface = 'none'; this.sheet.raycast = () => {};
    // Asked for at the draw itself, so that a mirror or an editor's second camera gets its own rays.
    this.sheet.onBeforeRender = (_renderer, _scene, camera) => {
      (material.uniforms.cameraWorld.value as THREE.Matrix4).copy(camera.matrixWorld); material.uniformsNeedUpdate = true;
    };
    parent.add(this.sheet);
  }

  view(time: number, camera: THREE.Camera): void {
    this.sheet.material.uniforms.time.value = time;
    (this.sheet.material.uniforms.cameraWorld.value as THREE.Matrix4).copy(camera.matrixWorld);
  }

  dispose(): void { this.sheet.removeFromParent(); this.sheet.geometry.dispose(); this.sheet.material.dispose(); }
}
