// All distances use the original, tightly cropped PNG's height. The artwork
// stays parallel to the screen. Its alpha is the sole coverage for the paint.
uniform sampler2D uMark;
uniform vec2 uExtent;
uniform vec3 uLogo; // centre UV, height in screen heights
uniform vec2 uGlints[4];
uniform float uFace, uBeam, uShine, uStrength;

vec4 artwork(vec2 p, float mip) {
  return textureLod(uMark, .5 + p / uExtent, mip);
}
float markHeight() { return float(textureSize(uMark, 0).y); }

// The Unreal Custom node uses the same functions from here down.
float lightTrack(vec2 p) {
  // Keep the last corner fully lit even on a square or tall replacement.
  float slope = min(.38, .15 * uExtent.x);
  return .5 + (p.x - slope * p.y) / uExtent.x;
}

// Look back towards a light moving behind the mark. The spaces between the
// painted strokes break the fan into shafts. Filter in logo space to keep
// those shafts stable at different resolutions and as the centre moves.
vec3 backlight(vec2 p, float mip) {
  vec2 source = vec2((uFace - .5) * .13 * uExtent.x, -.035);
  vec2 q = p - source;
  vec2 axis = q / max(.0001, max(abs(q.x) / uExtent.x, abs(q.y)));
  float blur = max(mip, log2(max(1., markHeight() * .022)));
  float transmission = 0.;
  for (int i = 0; i < 16; i++) {
    vec2 probe = source + axis * (.065 + .026 * float(i));
    transmission += 1. - artwork(probe, blur).a;
  }
  transmission *= .0625;
  float aperture = smoothstep(.0,.96,uBeam);
  float a = atan(q.y, q.x) + .12 * uSeconds;
  float flutes = .5 + .5 * cos(23. * a + 2.7 * sin(9. * a - uSeconds));
  float detail = .5 + .5 * cos(53. * a - 2. * uSeconds);
  float rays = (.035 + transmission * transmission) * (.25 + 1.4 * flutes * flutes + .36 * detail);
  vec2 lens = q / vec2(max(1., uExtent.x * .53), .09 + .92 * aperture);
  float r = length(lens);
  float core = exp(-2.7 * dot(lens, lens));
  float falloff = 1. - smoothstep(.1, 2.75, r);
  float streak = exp(-abs(q.y) * 78. - 1.6 * abs(lens.x));
  vec3 gold = mix(vec3(1.,.63,.18), vec3(1.,.34,.055), smoothstep(.18,1.95,r));
  vec3 fan = gold * rays * falloff * falloff * 3.2;
  return uBeam * (1. - .77 * smoothstep(.25,1.,uFace)) * (fan + vec3(1.,.72,.32) * (core * 2.2 + falloff * falloff * .22)
    + vec3(1.,.95,.78) * (core * core * 2.6 + streak * 2.8));
}

// Let only a few actual painted highlights catch the travelling reflection.
float glint(vec2 p, vec2 spot, float sweep, float mip) {
  vec2 anchor = spot * uExtent;
  float time = sweep - lightTrack(anchor);
  if (abs(time) > .105 || artwork(anchor, mip).a < .12) return 0.;
  vec2 delta = p - anchor;
  float angle = .17 + 2.2 * time;
  vec2 v = abs(cos(angle) * delta + sin(angle) * vec2(-delta.y,delta.x));
  float crossLight = exp(-dot(v,vec2(172.,14.))) + exp(-dot(v,vec2(11.,180.)));
  float flash = (1. - smoothstep(.0,.105,abs(time))) * (1. - smoothstep(.21,.39,length(delta)));
  return flash * flash * (2.3 * crossLight + 1.7 * exp(-length(delta) * 28.));
}

vec3 logo(vec3 background) {
  if (uLogo.z <= 0. || (uBeam <= 0. && uFace <= 0.)) return background;
  vec2 p = (vUv - uLogo.xy) * vec2(uAspect,1.) / uLogo.z;
  float mip = log2(max(1., max(length(dFdx(p)), length(dFdy(p))) * markHeight()));
  vec3 bg = background;
  if (uBeam > 0.) bg += backlight(p, mip);
  vec2 outside = abs(p) - .5 * uExtent;
  if (max(outside.x,outside.y) > .42) return bg;

  vec4 paint = artwork(p, mip);
  float ink = max(outside.x,outside.y) > 0. ? 0. : paint.a;
  float x = lightTrack(p);
  float front = mix(-.32,1.32,uFace) - x;
  float face = smoothstep(-.24,.24,front);
  float hot = uBeam * exp(-abs(front) * 18.);
  vec3 light = vec3(1.,.83,.41) * hot;
  float points = 0.;
  if (uShine >= 0. && uShine <= 1. && uStrength > 0.) {
    float sweep = mix(-.16,1.16,uShine);
    float d = x - sweep;
    float band = .28 * exp(-abs(d) * 18.) + .87 * exp(-abs(d) * 103.);
    float echo = .16 * exp(-abs(d + .053) * 136.);
    // Follow the gold and ivory in the source. Keep the deep reds intact.
    float catchLight = .17 + 1.1 * paint.g + .75 * paint.b;
    float gloss = smoothstep(.12,.9,paint.g) * exp(-abs(d + .035) * 8.);
    light += vec3(1.,.68,.18) * gloss * .25 * uStrength;
    light += vec3(1.,.94,.72) * (band + echo) * catchLight * uStrength;
    for (int i = 0; i < 4; i++) points += glint(p, uGlints[i], sweep, mip);
  }
  vec3 result = mix(bg, paint.rgb * face + light, ink);
  return result + vec3(1.,.97,.81) * points * uStrength * uStrength;
}

vec3 titleColour(vec3 colour) {
  // Sky, sea and captured land come out of black together, from the centre.
  // The broad shade lives in the scene and never follows individual glyphs.
  if (uWorld > 0.) {
    vec2 edge = (vUv - .5) * 2.;
    float delay = .18 * length(edge);
    float reveal = smoothstep(delay, .74 + delay, uWorld);
    vec2 local = (vUv - uActions.xy) / max(uActions.zw,vec2(.0001,.0001));
    float distanceFromList = pow(dot(local * local,local * local), .25);
    float shade = 1. - smoothstep(.46,1.31,distanceFromList);
    // Keep the cool sky and open ocean bright around the headland.
    float blue = smoothstep(.08,.35,colour.b - colour.r);
    colour *= 1. - vec3(.942,.904,.76) * shade * (1. - .58 * blue);
    colour += vec3(.004,.008,.016) * shade;
    colour *= (1. - .085 * dot(edge,edge)) * reveal * reveal;
  } else colour = vec3(0.,0.,0.);
  return logo(colour);
}
