// Local units are unpadded mark heights. RGB is the unmodified paint.
// Alpha .5 is the contour, with a quarter-height distance on either side.
uniform sampler2D uMark;
uniform vec2 uExtent;
uniform vec3 uLogo; // centre in viewport UV, projected height in screen heights
uniform mat3 uViewToLogo;
uniform vec3 uRelief; // shell width, extrusion, rim width
uniform vec2 uGlints[3];
uniform float uGold, uBeam, uShine, uStrength;

vec4 relief(vec2 p, float mip) {
  return textureLod(uMark, .5 + p / uExtent, mip);
}

vec3 toLogo(vec3 p) { return uViewToLogo * p; }
float markHeight() { return float(textureSize(uMark, 0).y); }

// The Unreal Custom node uses the same functions from here down.
float field(vec2 p, float mip) {
  return (relief(p, mip).a - .5) * .5;
}

// Tiny catches along the moving highlight. The points are in ink-relative
// coordinates so an artist can move or omit them for a replacement lockup.
float glint(vec2 face, vec2 location, float sweep, float mip) {
  vec2 anchor = location * vec2(uExtent.x - .5, 1.);
  float offset = abs((anchor.x - .46 * anchor.y) / uExtent.x + .5 - sweep);
  if (offset > .09 || field(anchor, mip) < -.02) return 0.;
  vec2 delta = face - anchor;
  vec2 v = abs(.98 * delta + .2 * vec2(-delta.y,delta.x));
  float rays = exp(-dot(v,vec2(224.,21.))) + exp(-dot(v,vec2(17.,213.)));
  return (rays + 1.7 * exp(-length(v) * 48.)) * (1. - smoothstep(0.,.09,offset));
}

// A fan of backlit shafts grows behind the silhouette, then collapses to
// a warm edge light. The source travels just below the lettering's centre.
vec3 backlight(vec2 p) {
  vec2 q = p - vec2(.43 * (uGold - .5), -.09);
  vec2 falloff = q * vec2(.53,1.3);
  float glow = exp(-.52 * dot(falloff, falloff));
  if (uBeam <= 0.) return vec3(.10,.064,.02) * glow;
  float radius = length(q);
  float a = atan(q.y,q.x);
  float sweep = .36 * uSeconds;
  float comb = .5 + .5 * cos(a * 21. + sin(a * 9. - sweep) * 3. + sweep);
  float narrow = .5 + .5 * sin(a * 49. - sweep * 2.3);
  float shafts = .18 + .39 * pow(comb, 4.) + .13 * narrow * narrow;
  float fade = 1. - smoothstep(1.1,4.8,radius);
  return vec3(1.,.64,.20) * (.10 * glow + uBeam * (1.4 * glow + 1.22 * shafts * fade))
        + vec3(.82,.9,1.) * uBeam * .58 * exp(-4.7 * abs(q.y)) * fade;
}

vec3 logo(vec3 background) {
  if (uLogo.z <= 0.) return background;
  vec2 screen = (vUv - uLogo.xy) * vec2(uAspect,1.) / uLogo.z;
  // Intersect the eye ray with the front and back of the extruded silhouette.
  // A real pitch and yaw change which walls are visible, also inside counters.
  vec3 eye = toLogo(vec3(0.,0.,9.));
  vec3 ray = toLogo(vec3(screen,-9.));
  vec2 slope = ray.xy / ray.z;
  vec2 face = eye.xy - slope * eye.z;
  vec2 travel = -slope * uRelief.y;
  // Establish the sampling footprint before branching at the bounds. An
  // implicit derivative outside that quad can leave stray ink in the sky.
  vec2 dx = dFdx(face), dy = dFdy(face);
  float texels = markHeight() / uExtent.y;
  float mip = log2(max(1., max(length(dx),length(dy)) * texels));
  float aa = max(.001, .68 * length(abs(dx) + abs(dy)));
  vec3 bg = background + backlight(screen);
  vec2 outside = abs(face + .5 * travel) - .5 * (uExtent + abs(travel));
  if (outside.x > 0. || outside.y > 0.) return bg;

  vec4 paint = relief(face, mip);
  float d = (paint.a - .5) * .5;
  float wall = d;
  if (d < 0.) {
    for (int i=1; i<=9; i++) wall = max(wall, field(face + travel * (float(i) / 9.), mip));
  }
  float ink = smoothstep(-aa,aa,d);
  float shell = smoothstep(-aa,aa,wall+uRelief.x);
  float bevel = smoothstep(-aa,aa,d+uRelief.z);
  float outline = smoothstep(-aa,aa,d+uRelief.x);
  float radius = max(.0035,aa);
  vec2 gradient = vec2(field(face + vec2(radius,0.),mip)-field(face-vec2(radius,0.),mip),
                       field(face + vec2(0.,radius),mip)-field(face-vec2(0.,radius),mip));
  vec2 normal = -gradient / max(.0001,length(gradient));
  float key = clamp(dot(normal,vec2(-.44,.90)) * .57 + .46,0.,1.);
  float ridge = exp(-78.*abs(d+.004));
  float spark = 0.;
  float points = 0.;
  if (uShine >= 0. && uShine <= 1. && uStrength > 0.) {
    float x = (face.x - face.y * .46) / uExtent.x + .5;
    float sweep = mix(-.15,1.15,uShine);
    float offset = abs(x - sweep);
    spark = (.33 * exp(-offset * 23.) + .78 * exp(-offset * 112.)) * uStrength;
    for (int i=0; i<3; i++) points += glint(face, uGlints[i], sweep, mip);
  }

  // Polished amber lip, copper return and a near-black outer shell.
  vec3 side = vec3(.001,.0003,.002) + vec3(.004,.001,.002) * outline;
  side += vec3(.15,.027,.009) * smoothstep(-.036,-.014,wall) * (1. - outline * .58) * (.09 + .91 * uGold);
  vec3 rim = mix(vec3(.32,.037,.008),vec3(1.,.82,.33),key);
  vec3 metal = mix(rim,paint.rgb,ink);
  metal += vec3(1.,.74,.31) * (.32 * key * ridge + .055 * smoothstep(.18,.42,face.y));
  metal += vec3(1.,.92,.62) * spark * (.43 + .95 * ridge + .42 * key);
  metal *= mix(.004,1.,uGold);
  vec3 emblem = mix(side,metal,bevel);
  float edge = exp(-abs(wall + uRelief.x)*85.);
  emblem += vec3(1.,.62,.26) * edge * (uBeam * 1.1 + .014 * key);
  float halo = exp(-max(0.,-wall-uRelief.x) * 23.) * smoothstep(-.245,-.17,wall);
  bg += vec3(1.,.56,.14) * halo * (.14 + .80 * uBeam + .4 * spark);
  return mix(bg,emblem,shell) + vec3(1.,.93,.73) * points * uGold * uStrength;
}

vec3 titleColour(vec3 colour) {
  // Shade only the compact region behind the unboxed actions, even when
  // Continue or Update Game changes the list.
  vec2 local = (vUv - uActions.xy) / uActions.zw;
  float shade = exp(-dot(local * local, local * local) * 1.65);
  colour *= 1. - vec3(.67,.64,.50) * shade;
  vec2 edge = (vUv - .5) * 2.;
  colour *= 1. - .16 * dot(edge,edge) * .5;
  colour *= 1. - .52 * uBeam;
  return logo(colour);
}
