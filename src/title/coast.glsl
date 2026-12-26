// The opaque map is captured once at the physical game resolution. The
// camera ray has view-space Z = -1, so hardware depth gives a world position
// for both the submerged shelf and the foam line. All lighting is linear.
uniform highp sampler2D uLand, uDepth;
uniform sampler2D uSky, uNoise;
uniform vec3 uEye;
uniform vec2 uClip;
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

// Twilight, night and morning share angular coordinates with the live
// horizon. Clouds scroll slowly in world space as the camera banks.
vec3 skyColour(vec3 dir) {
  float longitude = atan(dir.z, -dir.x) / 3.14159265;
  float altitude = max(0., dir.y);
  vec2 uv = vec2(longitude + .25, .006 + .89 * (1. - exp(-3.35 * altitude)));
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= 2. * round(dx.x * .5);
  dy.x -= 2. * round(dy.x * .5);
  vec3 painting = textureGrad(uSky, uv, dx, dy).rgb;
  vec2 cloudUV = vec2(longitude + uSeconds * .00048, .12 * log(.11 + altitude));
  float bands = textureLod(uNoise, cloudUV, 2.4).r + .42 * textureLod(uNoise,cloudUV*2.,1.8).r;
  float a = smoothstep(.01,.43,altitude);
  float low = exp(-altitude * 13.);
  float haze = clamp(.58 + .71 * (bands-.7),.08,1.);
  vec3 day = mix(vec3(.057,.36,1.),vec3(.007,.079,.98),a);
  day += vec3(.49,.44,.20) * low + vec3(.071,.13,.19) * haze;
  vec3 dusk = mix(vec3(.64,.45,.94),vec3(.115,.095,.62),a);
  dusk = mix(dusk, vec3(1.,.68,.31),low);
  vec3 moon = mix(vec3(.032,.06,.21),vec3(.002,.005,.034),a);
  moon += vec3(.17,.044,.12) * low;
  vec3 dawn = mix(vec3(.045,.26,.34),vec3(.021,.093,.24),a) + vec3(.13,.38,.15) * low;
  vec3 sky = mix(day,dusk,uSkyTime.x);
  sky = mix(sky,moon,uSkyTime.y);
  sky = mix(sky,dawn,uSkyTime.z);
  float firstSun = smoothstep(.0,.32,uSkyTime.z) * (1. - smoothstep(.33,.87,uSkyTime.z)) * (1. - uSkyTime.y);
  sky = mix(sky,vec3(.37,.24,.88) + .36 * low,firstSun * .69);
  sky *= .69 + .54 * haze;
  sky += painting * .14 * (1. - uSkyTime.y);
  // Low layered ridges stay on the horizon through the full turn.
  float ridge = .012 + .045 * textureLod(uNoise,vec2(longitude * 4.,.7),1.).r
    + .011 * textureLod(uNoise,vec2(longitude * 16.,.4),0.).r;
  vec3 ridges = mix(vec3(.21,.36,.62),vec3(.018,.024,.063),uSkyTime.y);
  ridges += .15 * uSkyTime.x * vec3(1.,.27,.14);
  sky = mix(ridges * (.70 + 4. * altitude),sky,smoothstep(ridge,ridge+.003,altitude));
  vec2 star = vec2(longitude * 153., altitude * 51.);
  float bright = textureLod(uNoise,(floor(star)+.5)/128.,0.).r;
  vec2 point = fract(star) - .5 - .25 * sin(bright * vec2(863.,211.));
  float radius = length(point);
  float stars = smoothstep(.959,.995,bright) * exp(-radius*radius*164.) * smoothstep(.06,.15,altitude);
  sky += vec3(.56,.73,.94) * stars * (uSkyTime.y + .71 * uSkyTime.z);
  return mix(sky,vec3(.003,.012,.029),flock(longitude,dir.y,length(fwidth(dir)) * .49));
}

vec3 environmentLight(vec3 colour) {
  vec3 sunset = vec3(1.05,.73,.66);
  vec3 moon = vec3(.10,.123,.34);
  vec3 morning = vec3(.24,.57,.53);
  vec3 light = mix(vec3(1.),sunset,uSkyTime.x);
  light = mix(light,moon,uSkyTime.y);
  light = mix(light,morning,uSkyTime.z);
  return colour * light;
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
  float coverage = z < .999999 ? 1. : 0.;
  float light = dot(land, vec3(.2126, .7152, .0722));
  land = max(vec3(0.), mix(vec3(light), land, 1.19)) * vec3(1.07,1.08,1.11);
  land += vec3(.008,.014,.04) * (1. - smoothstep(.0,.19,light));
  land = environmentLight(land);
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
  vec3 sea = mix(vec3(.006,.119,.185),vec3(.014,.33,.39),waves);
  sea = mix(sea, vec3(.013,.16,.26), .74 * grazing);
  sea = mix(sea,vec3(.07,.21,.37),1. - smoothstep(0.,.058,-dir.y));

  sea = environmentLight(sea);
  sea += vec3(.009,.011,.072) * uSkyTime.y;
  float bed = -ground - .21 * (water-.5) - .105 * sin(broad * 9. + t * 1.7);
  float shallows = 1. - smoothstep(.15,4.8,bed);
  vec3 reef = mix(sea, environmentLight(mix(vec3(.008,.22,.32), vec3(.024,.53,.55), waves)), shallows);
  reef = mix(reef,land * vec3(.70,.97,.93),.60 * (1. - smoothstep(0.,1.26,bed)));
  float breaker = 1. - smoothstep(.0,.21,abs(bed - .07 - small * .09));
  float lace = 1. - smoothstep(.02,.13,abs(bed - .58 + .17 * sin(broad * 15. + t * 1.5)));
  float foam = (breaker + .53 * lace) * smoothstep(.16,.7,small + .18 * water);
  reef = mix(reef,environmentLight(vec3(.85,1.,1.)),foam * .53);
  vec3 wet = mix(land,reef,smoothstep(-.13,.015,bed));
  float glitter = smoothstep(.735,.875,waves) * smoothstep(.0,.08,-dir.y);
  vec3 ocean = mix(sea,wet,coverage) + environmentLight(vec3(.78,.85,.89)) * glitter *
    mix(1., smoothstep(.0,.25,bed),coverage);
  return mix(ocean, mix(sky,land,coverage), smoothstep(-.002,0.,dir.y));
}
