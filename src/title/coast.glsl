// The opaque map is captured once at the physical game resolution. The
// camera ray has view-space Z = -1, so hardware depth gives a world position
// for both the submerged shelf and the foam line. All lighting is linear.
uniform highp sampler2D uLand, uDepth;
uniform sampler2D uSky, uNoise;
uniform vec3 uEye;
uniform vec2 uClip;
uniform float uIsland;
varying vec3 vRay;

// Distant silhouettes in angular sky coordinates. Each wing beats from its
// root, with independent glides, banking and lift. The terrain occludes them.
float bird(vec2 p, float size, float seed, float pixel) {
  if (abs(p.x) > size + pixel) return 0.;
  p /= size;
  float phase = seed * 5. + uSeconds * (7.3 + .56 * seed);
  float flap = sin(phase) * smoothstep(-.45,.42,sin(phase*.16));
  float x = abs(p.x);
  float wing = .23 * sin(3.4 * x) + (.09 + .38 * flap) * x + .22 * p.x * sin(.21 * phase);
  float feather = abs(p.y - wing) - (.031 + .074 * (1. - x));
  float body = length(p * vec2(1.,.56)) - .104;
  float d = min(body, max(feather,x - 1.));
  return 1. - smoothstep(-pixel / size,pixel / size,d);
}

float flock(float longitude, float altitude, float pixel) {
  float lane = (longitude - .008 * uSeconds) * 2.5 + .84;
  float id = mod(floor(lane),5.);
  vec2 p = vec2((fract(lane) - .5) * 1.256637,
    altitude - .198 - .085 * sin(2.51 * id + uSeconds * .22));
  if (abs(p.x) > .24 || abs(p.y) > .14) return 0.;
  float lift = .022 * sin(uSeconds * .62 + id);
  float ink = bird(p, .019, id, pixel);
  ink += bird(p - vec2(.074,.037 + lift), .013, 1.84, pixel);
  ink += bird(p - vec2(.157,.012 - lift), .009, 3.71, pixel);
  ink += bird(p - vec2(-.038,-.058 + lift), .010, 1.23, pixel);
  ink += bird(p - vec2(-.171,.063 - lift), .012, 2.95, pixel);
  return min(ink,1.);
}

vec3 skyColour(vec3 dir) {
  float longitude = atan(dir.z, -dir.x) / 3.14159265;
  // Frame the map's sea panorama with a distant mountain band and plenty of sky.
  float altitude = max(0., dir.y);
  vec2 uv = vec2(longitude + .25, .006 + .89 * (1. - exp(-3.35 * altitude)));
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= 2. * round(dx.x * .5);
  dy.x -= 2. * round(dy.x * .5);
  vec3 painting = textureGrad(uSky, uv, dx, dy).rgb;
  vec3 blue = mix(vec3(.31,.72,1.), vec3(.017,.14,.79), smoothstep(.04,.52,altitude));
  vec3 cloud = mix(painting, blue, .36 * smoothstep(.02,.42,altitude));
  vec3 sky = mix(vec3(.38,.68,.94), cloud, .51 + .49 * smoothstep(.0,.16,altitude));
  sky = mix(vec3(.21,.53,.74),sky,smoothstep(0.,.009,altitude));
  return mix(sky,vec3(.003,.012,.029),flock(longitude,dir.y,length(fwidth(dir)) * .49));
}

float swell(vec2 p) {
  return texture2D(uNoise, p / 128.).r;
}

vec3 coast() {
  vec3 dir = normalize(vRay);
  vec3 sky = skyColour(dir);
  float z = texture2D(uDepth, vUv).r;
  float distanceZ = uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
  float ground = uEye.y + distanceZ * vRay.y;
  vec3 land = texture2D(uLand, vUv).rgb;
  float coverage = z < .999999 ? uIsland : 0.;
  float light = dot(land, vec3(.2126, .7152, .0722));
  land = max(vec3(0.), mix(vec3(light), land, 1.19)) * vec3(1.07,1.08,1.11);
  land += vec3(.008,.014,.04) * (1. - smoothstep(.0,.19,light));
  if (dir.y >= 0.) return mix(sky,land,coverage);
  if (coverage == 1. && ground > .5) return land;

  // World-anchored, crossing wave trains. Fade high frequencies before the
  // horizon so a long lens and a narrow phone have the same calm waterline.
  vec2 p = uEye.xz + dir.xz * min(1450., uEye.y / max(.001,-dir.y));
  float t = uSeconds;
  vec2 drift = vec2(t * .57, t * -.33);
  float broad = swell(p * .18 + drift * .28);
  float water = swell(p * vec2(.74,1.38) + drift + broad * 2.);
  float small = swell(p.yx * vec2(3.6,2.1) - drift * 2.5 + water);
  float waves = .33 * broad + .42 * water + .25 * small;
  float grazing = 1. - smoothstep(.0,.32,-dir.y);
  vec3 sea = mix(vec3(.005,.16,.40),vec3(.006,.53,.60),waves);
  sea = mix(sea, vec3(.038,.31,.58), .74 * grazing);
  sea = mix(sea,vec3(.21,.53,.74),1. - smoothstep(0.,.058,-dir.y));

  float bed = -ground - .21 * (water-.5) - .105 * sin(broad * 9. + t * 1.7);
  float shallows = 1. - smoothstep(.15,4.8,bed);
  vec3 reef = mix(sea, mix(vec3(.009,.59,.64), vec3(.055,.99,.78), waves), shallows);
  reef = mix(reef,land * vec3(.70,.97,.93),.60 * (1. - smoothstep(0.,1.26,bed)));
  float breaker = 1. - smoothstep(.0,.21,abs(bed - .07 - small * .09));
  float lace = 1. - smoothstep(.02,.13,abs(bed - .58 + .17 * sin(broad * 15. + t * 1.5)));
  float foam = (breaker + .53 * lace) * smoothstep(.16,.7,small + .18 * water);
  reef = mix(reef,vec3(.85,1.,1.),foam);
  vec3 wet = mix(land,reef,smoothstep(-.13,.015,bed));
  float glitter = smoothstep(.735,.875,waves) * smoothstep(.0,.08,-dir.y);
  vec3 ocean = mix(sea,wet,coverage) + vec3(1.05,1.08,.95) * glitter *
    mix(1., smoothstep(.0,.25,bed),coverage);
  return mix(ocean, mix(sky,land,coverage), smoothstep(-.002,0.,dir.y));
}
