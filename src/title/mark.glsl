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

// Project a slit across the painted edge. The two ends subtend different
// angles as the lamp moves, so each fan opens, narrows to a line and turns.
float cross2(vec2 a, vec2 b) { return a.x*b.y - a.y*b.x; }

float stripe(float x, float width, float pixel) {
  return clamp((width - abs(x) + pixel) / (2.*pixel),0.,min(1.,width/pixel));
}

// The return channels are white, cyan and diffuse blue in linear light.
vec3 fan(vec2 p, vec2 lamp, vec2 a, vec2 b, float aa, float comb) {
  vec2 slit = b-a;
  vec2 axis = (a+b)*.5 - lamp;
  vec2 ray = p-lamp;
  float span = cross2(axis,slit);
  float projected = cross2(ray,slit);
  if (projected*span <= 0. || abs(span) < .00001) return vec3(0.,0.,0.);
  float scale = projected/span;
  float halfW = max(.5,.5*(uExtent.x-.125));
  float distanceOut = (scale-1.) * length(vec2(halfW*axis.x,axis.y));
  float along = max(0.,distanceOut);
  float x = cross2(axis,ray) / projected;
  float pixel = max(.001,aa * length(vec2(ray.x,ray.y/halfW)) / abs(projected));
  float open = smoothstep(-.036,.009,distanceOut) * smoothstep(.007,.090,abs(span)/length(slit));
  // Each strip has an oblique end. The far tips clear first on the
  // snap forward, while the short streaks linger close to the lettering.
  if (uBeam < 1.) {
    float reach = (1.94 + .73*comb + .6*clamp(x,-.7,.7)) * uBeam/max(.01,1.-uBeam);
    open *= 1. - smoothstep(reach-.028,reach+.028,along);
  }
  float panel = stripe(x,.5,pixel) * clamp(.64-.84*x,.06,1.);
  float hot = stripe(x+.43,.07,pixel);
  float threads = stripe(x+.78,.016,pixel) + stripe(x+.97,.006,pixel)
                + stripe(x-1.21,.026,pixel);
  float detail = comb * threads * smoothstep(.0,.115,along)*smoothstep(.25,.65,length(axis));
  float glow = 1. / (1. + 2.2*x*x);
  float beam = panel + .34*hot + detail;
  float cyan = beam / (1. + 1.42*along*along);
  float white = (2.1*panel + 1.16*hot + 1.9*detail) / (1. + 23.*along*along) + .22*detail;
  return vec3(white,cyan,(glow+.57*beam)/(1.+.56*along)) * open;
}

// A pair of stops on the outside of the mark cut through the scattered light.
float gap(vec2 p, vec2 source, vec2 opening, float width) {
  vec2 ray = p-source;
  float side = sign(opening.x);
  float dx = (opening.x-source.x)*side;
  if (dx <= 0. || (p.x-opening.x)*side <= 0.) return 0.;
  float t = dx / (side*ray.x);
  float projected = source.y + t*ray.y;
  float weight = smoothstep(.0,.16,dx)*smoothstep(.0,.049,(p.x-opening.x)*side);
  return weight * (1.-smoothstep(width-.003,width+.003,abs(projected-opening.y)));
}

vec3 shafts(vec2 p, float halfW, float aa, float mip, out vec3 spill) {
  float travel = mix(1.-2.*uSweep,cos(3.141593*uSweep),.83);
  vec2 lamp = vec2(1.24*travel, .035-.175*travel);
  vec2 xy = vec2(p.x/halfW,p.y);
  // The shafts use face-relative anchors and the same perspective as the art.
  vec3 r = vec3(0.,0.,0.);
  r += fan(xy,lamp,vec2(-.933,.273),vec2(-.840,.466),aa,.8);
  r += fan(xy,lamp,vec2(-.961,.052),vec2(-.844,.11),aa,1.);
  r += fan(xy,lamp,vec2(-.943,-.051),vec2(-.886,.012),aa,0.);
  r += fan(xy,lamp,vec2(-.816,-.138),vec2(-.809,-.151),aa,.0);
  r += fan(xy,lamp,vec2(-.982,-.329),vec2(-.821,-.405),aa,.34);
  r += fan(xy,lamp,vec2(-.687,.230),vec2(-.578,.415),aa,.4);
  r += fan(xy,lamp,vec2(-.630,-.385),vec2(-.535,-.270),aa,1.);
  r += fan(xy,lamp,vec2(-.334,.347),vec2(-.428,.254),aa,0.);
  r += fan(xy,lamp,vec2(-.200,-.314),vec2(-.228,-.413),aa,.92);
  r += fan(xy,lamp,vec2(-.050,.361),vec2(-.041,.344),aa,.05);
  r += fan(xy,lamp,vec2(-.024,-.353),vec2(-.012,-.385),aa,1.);
  r += fan(xy,lamp,vec2(.297,.359),vec2(.359,.412),aa,.62);
  r += fan(xy,lamp,vec2(.336,-.297),vec2(.380,-.417),aa,.93);
  r += fan(xy,lamp,vec2(.617,.394),vec2(.485,.259),aa,0.);
  r += fan(xy,lamp,vec2(.592,-.390),vec2(.551,-.347),aa,.3);
  r += fan(xy,lamp,vec2(.787,.368),vec2(.974,.322),aa,.93);
  r += fan(xy,lamp,vec2(.938,.152),vec2(.967,.135),aa,.3);
  r += fan(xy,lamp,vec2(.811,-.036),vec2(.935,-.091),aa,.78);
  r += fan(xy,lamp,vec2(.790,-.276),vec2(.911,-.404),aa,.95);

  // Fine openings on the top and bottom edges.
  r += fan(xy,lamp,vec2(-.262,.360),vec2(-.249,.381),aa,.6);
  r += fan(xy,lamp,vec2(.119,.339),vec2(.143,.358),aa,.6);
  r += fan(xy,lamp,vec2(.197,.364),vec2(.208,.329),aa,1.);
  r += fan(xy,lamp,vec2(.779,-.316),vec2(.797,-.337),aa,.8);
  r += fan(xy,lamp,vec2(-.419,-.354),vec2(-.407,-.384),aa,.9);
  r += fan(xy,lamp,vec2(-.130,-.339),vec2(-.112,-.377),aa,.6);
  r += fan(xy,lamp,vec2(.096,-.389),vec2(.103,-.386),aa,.9);
  r += fan(xy,lamp,vec2(.135,-.359),vec2(.149,-.358),aa,.86);

  // Gather the light that scatters around the real silhouette. The taps
  // stop short of the lamp so open gaps can stay completely black.
  vec2 delta = p - vec2(lamp.x*halfW,lamp.y);
  float haze = 0.;
  float lod = max(mip,log2(max(1.,length(delta)*markHeight()*.014)));
  for (int i=0; i<16; ++i) {
    float t = (float(i)+.5)/16.;
    vec2 sampleP = p - delta*(.67*t);
    vec2 bounds = abs(sampleP) - .5*uExtent;
    float mask = 1.-smoothstep(-.04,.09,max(bounds.x,bounds.y));
    haze += artwork(sampleP,lod).a * mask * (.19-.14*t);
  }
  float side = abs(xy.x);
  float rise = abs(p.y);
  float rim = length(vec2(max(0.,(side-.75)*2.4),xy.y+.054*sin(17.*xy.x)));
  float air = min(1.,haze) * smoothstep(-.072,.57,rim);
  float tail = max(0.,rise-.36);
  float centre = (1.-travel*travel) * exp(-1.15*xy.x*xy.x);
  air += centre * smoothstep(.12,.64,rise) * 1.045;
  vec3 diffuse = vec3(.258,.305,1.04)*air*air / (1.+3.7*tail*tail);
  diffuse += vec3(.001,.024,.77)*air;
  float fanGlow = exp(-.74*tail*tail) * smoothstep(-.41,.73,-travel*xy.x);
  diffuse += vec3(.003,.02,.71)*fanGlow*smoothstep(.10,.69,rim);
  vec3 direct = vec3(.001,.023,.61)*r.z + vec3(.008,1.22,2.3)*r.y + vec3(.89,.95,1.)*r.x;
  float gapL = gap(xy,lamp,vec2(-.86,.191),.060-.029*travel);
  float gapR = gap(xy,lamp,vec2(.923,-.176),.073+.041*travel);
  float stop = 1.-max(gapL,gapR)*.993;
  float falloff = length(vec2(.65*xy.x,p.y)) - .36;
  diffuse *= 1.-smoothstep(1.8*uBeam*uBeam-.39,1.8*uBeam*uBeam+.37,falloff);
  vec3 light = (diffuse + direct*smoothstep(-.015,.36,rim))*stop;
  float facing = travel*xy.x;
  float cap = .964 + .62*(1.-abs(travel)) - max(0.,p.y-.30)*.32
            + max(0.,-p.y-.4)*.14 - .12*max(0.,.31-abs(p.y));
  light *= 1.-smoothstep(cap-.003,cap+.003,facing);
  float edge = smoothstep(.16,.41,rim);
  float offset = xy.x-.763*travel;
  float sweep = exp(-18.*offset*offset)*travel*travel;
  float glint = (r.x+.28*r.y)*(.21+.79*edge)*(.18+.43*side*side+.67*sweep);
  float caustic = smoothstep(.14,.215,abs(p.y+.29*travel-.54*xy.x));
  float flare = sweep*(.06+.48*edge+.93*caustic);
  spill = (vec3(.95,1.,1.7)*glint + vec3(.62,.82,2.63)*flare) * uBeam*uStrength;
  return light*uBeam;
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

// A small glint follows the lit points on the paint.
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
  float bevel = 1. - smoothstep(.008-aa,.011+aa,d);
  float x = p.x / aspect;
  float sun = .87 - .33*x + .14*sin(8.*x - 2.8*rot.x);
  vec3 bronze = paint.rgb * vec3(.97,.41,.19) * sun;
  vec3 colour = mix(bronze,paint.rgb,uMenu);
  colour *= mix(vec3(1.,1.,1.),vec3(.57,.54,.70),uSkyTime.y);
  float track = x - p.y*.064 - mix(-.78,.78,uShine);
  float glimmer = exp(-abs(track)*34.) * (.24 + .58*paint.g + bevel);
  float chase = x - .56 + uSweep * 1.12 + p.y*.075;
  glimmer += uBeam * exp(-abs(chase)*16.) * (.12 + .94*bevel + .18*paint.g);
  colour += vec3(1.,.88,.63) * glimmer * uStrength * .74;
  float head = mix(1.12 - 2.24*uSweep,mix(-1.56,1.56,uShine),uMenu);
  float flash = 0.;
  if (uStrength > 0. && (uBeam > 0. || uMenu > 0.)) {
    flash = glint(p,vec2(-.866,.453),head,aspect*.5,mip)
      + glint(p,vec2(-.226,-.385),head,aspect*.5,mip)
      + glint(p,vec2(.348,.392),head,aspect*.5,mip)
      + glint(p,vec2(.959,.392),head,aspect*.5,mip);
  }
  vec3 shine = mix(vec3(.58,.81,1.),vec3(1.,.94,.75),uMenu);
  return mix(background,colour + spill,face)
    + shine * (flash*uStrength*(uBeam+.63*uMenu));
}

vec3 titleColour(vec3 colour) {
  vec2 screen = (vUv - .5) * vec2(min(uAspect,1.78),1.);
  return logo(colour * reveal(screen));
}
