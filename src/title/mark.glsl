uniform sampler2D uMark;
uniform vec2 uExtent;
uniform vec4 uPose; // face height, centre Y, yaw and roll in degrees
uniform vec4 uBox;  // measured launch heading, bottom-up UV
uniform float uBeam, uSweep, uShine, uMenu, uStrength;

vec4 artwork(vec2 p, float mip) {
  return textureLod(uMark, .5 + p / uExtent, mip);
}
float markHeight() { return float(textureSize(uMark, 0).y); }

// The Unreal Custom node uses the same functions from here down.
float inkDistance(vec2 p, float mip) {
  return (artwork(p,mip).a - .5) * .125;
}

// A slit at the edge of a letter casts a widening plane of light away
// from the lamp. Keep a defined edge, a narrow hot caustic and a soft skirt.
// Distances here are fractions of the face's half-width.
vec3 shaft(vec2 p, vec2 lamp, vec2 root, float width, float aa) {
  vec2 delta = p - root;
  vec2 v = root - lamp;
  float len = max(length(v),.05);
  v /= len;
  float along = dot(delta,v);
  float across = dot(delta,vec2(-v.y,v.x));
  float w = width * (1. + max(0.,along)/len);
  float plane = 1. - smoothstep(w-aa,w+aa,abs(across));
  float filament = 1. - smoothstep(-aa,aa,abs(across+.71*w) - w * .074);
  float skirt = w / (w + 4. * abs(across));
  float exposure = smoothstep(-.028,.019,along) / (1. + 4.7 * max(0.,along));
  return exposure * vec3(plane,filament,skirt*skirt);
}

vec3 shafts(vec2 p, float halfW, float aa, float mip, out vec3 spill) {
  vec2 xy = p / halfW;
  float travel = cos(3.141593 * uSweep + .1 * sin(3.141593 * uSweep));
  vec2 lamp = vec2(1.16 * travel, (.05 - .285 * travel) / halfW);
  vec2 q = xy - lamp;
  float pixel = aa / halfW;
  // Trace from the fragment back through the actual logo. Filter wider
  // along the ray to integrate the intervening letter silhouettes.
  float fog = 0.;
  float fill = 0.;
  float stepSize = length(q) * halfW * markHeight() * .035;
  for (int i = 0; i < 18; i++) {
    float t = (float(i)+.5)/18.;
    vec2 sampleP = p - q * halfW * t * t;
    float level = max(mip,log2(max(1.,stepSize * t * 1.35)));
    vec2 outside = abs(sampleP) - .5 * uExtent;
    float clipMask = 1. - smoothstep(-.03,.09,max(outside.x,outside.y));
    float coverage = artwork(sampleP,level).a * clipMask;
    fog += coverage * (.11 - .05*t);
    fill = max(fill,coverage);
  }

  // The wide and narrow openings sit at different heights on the rim.
  // Moving the lamp changes each plane's heading and apparent width.
  vec3 rays = vec3(0.,0.,0.);
  rays += shaft(xy,lamp,vec2(-.993, .094/halfW),.014,pixel);
  rays += shaft(xy,lamp,vec2(-.947, .315/halfW),.044,pixel);
  rays += shaft(xy,lamp,vec2(-.853, .414/halfW),.009,pixel);
  rays += shaft(xy,lamp,vec2(-.687, .236/halfW),.021,pixel);
  rays += shaft(xy,lamp,vec2(-.577, .400/halfW),.070,pixel);
  rays += shaft(xy,lamp,vec2(-.398, .277/halfW),.007,pixel);
  rays += shaft(xy,lamp,vec2(-.192, .380/halfW),.022,pixel);
  rays += shaft(xy,lamp,vec2( .006, .279/halfW),.043,pixel);
  rays += shaft(xy,lamp,vec2( .098, .371/halfW),.009,pixel);
  rays += shaft(xy,lamp,vec2( .252, .326/halfW),.011,pixel);
  rays += shaft(xy,lamp,vec2( .350, .379/halfW),.054,pixel);
  rays += shaft(xy,lamp,vec2( .612, .347/halfW),.017,pixel);
  rays += shaft(xy,lamp,vec2( .772, .288/halfW),.046,pixel);
  rays += shaft(xy,lamp,vec2( .983,-.358/halfW),.019,pixel);
  rays += shaft(xy,lamp,vec2( .953, .365/halfW),.026,pixel);
  rays += shaft(xy,lamp,vec2(-.969,-.369/halfW),.042,pixel);
  rays += shaft(xy,lamp,vec2(-.872,-.395/halfW),.030,pixel);
  rays += shaft(xy,lamp,vec2(-.623,-.330/halfW),.010,pixel);
  rays += shaft(xy,lamp,vec2(-.735,-.294/halfW),.012,pixel);
  rays += shaft(xy,lamp,vec2(-.445,-.376/halfW),.046,pixel);
  rays += shaft(xy,lamp,vec2(-.311,-.399/halfW),.012,pixel);
  rays += shaft(xy,lamp,vec2(-.126,-.374/halfW),.044,pixel);
  rays += shaft(xy,lamp,vec2( .040,-.399/halfW),.019,pixel);
  rays += shaft(xy,lamp,vec2( .156,-.416/halfW),.007,pixel);
  rays += shaft(xy,lamp,vec2( .385,-.358/halfW),.055,pixel);
  rays += shaft(xy,lamp,vec2( .624,-.403/halfW),.036,pixel);
  rays += shaft(xy,lamp,vec2( .905,-.266/halfW),.018,pixel);

  float nearFace = exp(-5.4 * max(0.,abs(xy.y) - .118)) * (1. - smoothstep(.94,1.36,abs(xy.x)));
  float diffuse = clamp(fog * 1.18 + .09 * fill,0.,1.);
  float shaftLight = rays.x + .97*rays.y;
  float energy = .93 * diffuse + 1.72 * rays.z;
  vec3 blue = vec3(.0012,.027,1.29) * energy;
  vec3 cyan = vec3(.003,.92,2.95) * shaftLight;
  vec3 white = vec3(.89,.92,1.) * nearFace * nearFace * (energy*.61 + shaftLight*2.15);
  white += vec3(.65,.57,.8) * max(0.,shaftLight - .66);
  vec3 light = blue + cyan + white;
  // Soft blue scatter stays close to the departing edge. The larger
  // blue envelope peaks as the source crosses the middle of the mark.
  float halo = exp(-3.9 * dot(xy,xy)) * (1. - travel*travel);
  light += vec3(.078,.176,.88) * halo;
  // Contact glow moves across the painted rim, not across the ray origin.
  float crest = xy.x + .061*p.y - .94 * travel;
  float band = exp(-10. * crest*crest) * (.08 + .92 * travel*travel);
  float edge = smoothstep(.02,.39,abs(p.y));
  float sparks = band * (.14 + .73 * edge + .64 * shaftLight);
  // The opposite edge catches a narrow reflection of the departing lamp.
  sparks += .44 * smoothstep(.62,.99,abs(xy.x)) * edge * min(1.,shaftLight);
  spill = (vec3(.085,.32,1.4) * sparks + vec3(1.,.87,1.) * max(0.,sparks-.42)*1.6)
    * uBeam * uStrength;
  return light * uBeam;
}

// Unequal pieces of the dark backing pass between the camera and the
// scenery. A piece accelerates out along its own axis as its near edge turns.
float flake(vec2 p, vec2 axis, float lengthAlong, float width, float bend, float t) {
  vec2 normal = vec2(-axis.y,axis.x);
  float x = dot(p,axis) - lengthAlong;
  float y = dot(p,normal) + x * (bend + .45*t);
  float border = min(x,min(width + .34*x - y, .12*width + 1.22*x + y));
  return smoothstep(-.0014,.0014,border);
}

float reveal(vec2 p) {
  if (uWorld <= 0. || uWorld >= 1.) return uWorld;
  float t = uWorld;
  float spread = t * (1. + 1.03*t);
  float cut = max(abs(p.y + .26*p.x)*.87,abs(p.x - .48*p.y)*.57);
  float opening = smoothstep(cut-.002,cut+.002,spread*5.25);
  float cover = flake(p,vec2(-.78,.63),spread*1.14-.14,.32,.29,t);
  cover = max(cover,flake(p,vec2(-.54,-.84),spread*.88-.16,.23,-.39,t));
  cover = max(cover,flake(p,vec2(.89,-.46),spread*1.24-.05,.19,.43,t));
  cover = max(cover,flake(p,vec2(.81,.59),spread*2.15-.028,.41,-.42,t));
  cover = max(cover,flake(p,vec2(.06,.998),spread*1.17-.02,.20,.03,t));
  cover = max(cover,flake(p,vec2(.999,-.035),spread*1.72+.10,.037,-.24,t));
  cover = max(cover,flake(p,vec2(-.988,.155),spread*1.41+.25,.025,.16,t));
  cover = max(cover,flake(p,vec2(.36,-.933),spread*1.01+.18,.026,-.22,t));
  return opening * (1. - cover);
}

// The glint is anchored to the paint. Its core is occluded outside the
// face while its small bloom can extend over the black silhouette.
float glint(vec2 p, vec2 anchor, float head, float halfW, float mip) {
  vec2 tip = vec2(anchor.x * halfW,anchor.y);
  float pass = 1. - smoothstep(.0,.154,abs(head - anchor.x));
  if (pass <= 0. || inkDistance(tip,mip) < -.012) return 0.;
  vec2 delta = p - tip;
  vec2 q = abs(delta + .24 * vec2(-delta.y,delta.x));
  float crossRay = exp(-dot(q,vec2(9.,135.))) + exp(-dot(q,vec2(98.,14.)));
  return pass * pass * (crossRay * 1.3 + .64 * exp(-length(delta) * 14.));
}

vec3 logo(vec3 background) {
  float aspect = uExtent.x - .125;
  float fit = min(1., .81 * min(1.92,uAspect) / (.78 * aspect));
  float menuHeight = min(uBox.w, uBox.z * uAspect / aspect);
  float h = mix(uPose.x * fit, menuHeight, uMenu);
  if (h <= .0001) return background;
  vec2 centre = mix(vec2(.5,uPose.y), uBox.xy, uMenu);
  vec2 screen = (vUv - centre) * vec2(uAspect,1.) / h;
  vec2 rot = uPose.zw * .017453293;
  vec2 q = cos(rot.y) * screen + sin(rot.y) * vec2(screen.y,-screen.x);
  float depth = 1. / max(.26,cos(rot.x) - q.x * sin(rot.x) * .52 / max(1.,aspect*.5));
  vec2 p = vec2(q.x * depth,q.y * cos(rot.x) * depth);
  float aa = max(.00031,.61 * max(length(dFdx(p)),length(dFdy(p))));
  float mip = log2(max(1.,aa * markHeight() * 1.46));
  vec3 spill = vec3(0.,0.,0.);
  if (uBeam > 0.) background += shafts(p,max(.5,aspect*.5),aa,mip,spill);
  vec4 paint = artwork(p,mip);
  float d = (paint.a - .5) * .125;
  float face = smoothstep(-aa,aa,d);
  // Sample parallel sections through the extruded black silhouette. Even at
  // an oblique angle the back recedes toward the same perspective centre.
  vec2 offset = vec2(.28 * sin(rot.x) - .010,-.028) - p * .018;
  float shell = max(d,inkDistance(p-offset,mip));
  for (int j=1; j<4; j++) shell = max(shell,inkDistance(p-offset*(.25*float(j)),mip));
  float ink = smoothstep(-.043-aa,-.043+aa,shell);
  float bevel = 1. - smoothstep(.008-aa,.011+aa,d);
  float edge = smoothstep(-.50,.64,(dFdy(d) - dFdx(d)) / aa);
  float x = p.x / aspect;
  float sun = .87 - .33*x + .14*sin(8.*x - 2.8*rot.x);
  vec3 bronze = paint.rgb * vec3(.97,.41,.19) * sun;
  vec3 faceColour = mix(bronze,paint.rgb,uMenu*.83);
  vec3 highlight = mix(vec3(.36,.087,.018),vec3(1.15,.97,.71),edge);
  vec3 colour = mix(faceColour,highlight,bevel);
  colour *= mix(vec3(1.,1.,1.),vec3(.57,.54,.70),uSkyTime.y);
  float track = x - p.y*.064 - mix(-.78,.78,uShine);
  float glimmer = exp(-abs(track)*34.) * (.24 + .58*paint.g + bevel);
  float chase = x - .56 + uSweep * 1.12 + p.y*.075;
  glimmer += uBeam * exp(-abs(chase)*16.) * (.12 + .94*bevel + .18*paint.g);
  colour += vec3(1.,.88,.63) * glimmer * uStrength * .74;
  vec3 result = mix(background,vec3(0.,0.,0.),ink);
  float head = mix(1.12 - 2.24*uSweep,mix(-1.56,1.56,uShine),uMenu);
  float flash = 0.;
  if (uStrength > 0. && (uBeam > 0. || uMenu > 0.)) {
    flash = glint(p,vec2(-.866,.453),head,aspect*.5,mip)
      + glint(p,vec2(-.226,-.385),head,aspect*.5,mip)
      + glint(p,vec2(.348,.392),head,aspect*.5,mip)
      + glint(p,vec2(.959,.392),head,aspect*.5,mip);
  }
  vec3 shine = mix(vec3(.58,.81,1.),vec3(1.,.94,.75),uMenu);
  return mix(result,colour,face) + spill * ink
    + shine * (flash*uStrength*(uBeam+.63*uMenu));
}

vec3 titleColour(vec3 colour) {
  vec2 screen = (vUv - .5) * vec2(min(uAspect,1.78),1.);
  colour *= reveal(screen);
  if (uMenu > 0.) {
    vec2 local = (vUv - uActions.xy) / max(uActions.zw,vec2(.0001,.0001));
    float shade = 1. - smoothstep(.46,1.31,pow(dot(local*local,local*local),.25));
    float blue = smoothstep(.08,.35,colour.b - colour.r);
    colour *= 1. - uMenu * vec3(.942,.904,.76) * shade * (1. - .58 * blue);
  }
  return logo(colour);
}
