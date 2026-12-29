import {PARCELS,GROUP} from './plume';

// Each band of small eddies has a slow intrinsic rotation and is carried
// by the flow. Drift is -k·up for each of the rotated wave vectors in stir().
// Reduce in double precision to avoid erasing fine detail on long playtests.
const spin=[3.1,-2.6,2.3, -8.8,6.5,7.4, 13,15,-13.6, 14.6,-17,-16.5];
const drift=[22.4,0,-22.8, 0,62,0, -116,0,108, 0,-330,0];
export function updatePhases(out:Float32Array,time:number,basin:boolean){
  const speed=basin ? .59*1.23*1.55 : .76;
  const t=basin ? time*1.67 : time;
  for(let i=0;i<spin.length;i++){
    out[i]=((spin[i]+drift[i]*speed)*t)%(2*Math.PI);
    // Incoming air curls back towards the coals. Faster, smaller rolls
    // here give way to upward transport above the merging flames.
    if(basin)out[i+spin.length]=((spin[i]*4.45-drift[i]*.54)*t)%(2*Math.PI);
  }
}

// Translate the colour field upwards in travel time. These are the Y
// coefficients after the axis permutations and rotations in fold(). Reduce
// each phase on the CPU so a long play session retains sub-frame precision.
const lift=2.06;
const foldDrift=[
  .8*5.3*lift+.91,-.36*5.3*lift-.27,.48*5.3*lift+.52,
  .6*9.37*lift+.58,.48*9.37*lift+.58,-.64*9.37*lift+.58,
  19.1*lift,0,0,
  .8*39.1*lift,-.36*39.1*lift,.48*39.1*lift,
  0,-79*lift,0,
];
export function updateFolds(out:Float32Array,time:number){
  for(let i=0;i<foldDrift.length;i++)out[i]=(foldDrift[i]*time)%(2*Math.PI);
}

// Screen compositing uses premultiplied emission in the destination colour
// space. This applies equally to the native back buffer and the LOOK target.
const output=/* glsl */`
    #include <colorspace_fragment>
    gl_FragColor.rgb*=gl_FragColor.a;
`;

// With SHARED many burners draw one plume (torchFire.ts). Each pair of instances,
// the front and the rear depth, reads one burner: the rows of its placement,
// which may lean, and how brightly it burns.
export const flameVertex=/* glsl */`
  uniform vec3 lower,upper;
  flat varying vec3 eye;
  varying vec3 ray;
  varying float exitDepth;
  flat varying float layer;
  #ifdef SHARED
  attribute vec4 rowX,rowY,rowZ;
  attribute float burn;
  flat varying float strength;
  #ifdef USE_FOG
  #ifdef FOG_EXP2
  uniform float fogDensity;
  #else
  uniform float fogNear,fogFar;
  #endif
  #endif
  #endif
  void main(){
    vec3 endPoint=mix(lower,upper,step(vec3(0.),position));
    #ifdef SHARED
    mat4 place=modelViewMatrix*transpose(mat4(rowX,rowY,rowZ,vec4(0.,0.,0.,1.)));
    #else
    mat4 place=modelViewMatrix;
    #endif
    vec4 end=place*vec4(endPoint,1.);
    eye=inverse(place)[3].xyz;
    ray=endPoint-eye;
    exitDepth=-end.z;
    layer=(gl_InstanceID&1)==0?-1.:1.;
    gl_Position=projectionMatrix*end;
    #ifdef SHARED
    strength=burn;
    #ifdef USE_FOG
    // A flame sinks into the same haze as the ground it stands on.
    float haze=-(place*vec4(0.,.4,0.,1.)).z;
    #ifdef FOG_EXP2
    strength*=exp(-fogDensity*fogDensity*haze*haze);
    #else
    strength*=1.-smoothstep(fogNear,fogFar,haze);
    #endif
    #endif
    if(strength<.004)gl_Position=vec4(0.,0.,2.,1.);
    #endif
  }
`;

export const flameFragment=/* glsl */`
  uniform mat4 projectionMatrix;
  #ifdef BASIN
  uniform vec3 phases[8];
  #else
  uniform vec3 phases[4];
  #endif
  uniform highp uvec4 packets[${PARCELS}];
  uniform vec4 bounds[${PARCELS/GROUP}];
  uniform vec3 inks[3];
  uniform vec2 grade;
  uniform vec3 folds[5];
  flat varying vec3 eye;
  varying vec3 ray;
  varying float exitDepth;
  flat varying float layer;
  #ifdef SHARED
  flat varying float strength;
  #endif

  // Transverse modes at successively smaller scales. Each velocity
  // component is independent of its own coordinate in that band's basis.
  vec3 stir(vec3 p,int band,out float air){
    const mat3 basis=mat3(.36,.8,.48,-.8,0.,.6,.48,-.6,.64);
    vec3 q=basis*p;
    vec3 v=sin(q*vec3(28.,34.,38.)+phases[band]);
    q+=vec3(.016,.012,.018)*v.yzx+vec3(.011,-.014,-.01)*v.zxy;
    vec3 b=basis*q;
    vec3 w=sin(b*vec3(75.,62.,80.)+phases[band+1]);
    b+=vec3(.006,.009,.007)*w.yzx+vec3(.005,.004,-.006)*w.zxy;
    vec3 c=basis*b;
    vec3 u=sin(c*vec3(145.,167.,180.)+phases[band+2]);
    c+=.0032*u.yzx+.0027*u.zxy;
    vec3 r=c*basis*basis*basis;
    vec3 f=sin(vec3(269.,330.,311.)*r+phases[band+3]);
    r+=.0011*f.yzx-.0014*f.zxy;
    air=dot(w,vec3(.48,-.44,.48))+dot(u,vec3(.21,.27,-.14))+.51*v.y+.45*v.z;
    return r-p;
  }

  // Invert y = u0*t + a*t²/2 so wrinkles accelerate with the plume.
  float travel(float y,float u0,float a){
    return 2.*y/(u0+sqrt(max(.08,u0*u0+2.*a*y)));
  }
  float travelTime(float y){
    #ifdef BASIN
    return travel(y,.27,3.22);
    #elif defined(BROAD)
    return travel(y,.53,.86);
    #elif defined(JET)
    return travel(y,.69,.23);
    #else
    return travel(y,.53,.717);
    #endif
  }
  vec3 currents(vec3 point,out float air){
    float y=point.y,tau=travelTime(y);
    #ifdef BASIN
    vec3 p=vec3(point.x,1.67*tau*.59,point.z)*1.23;
    #else
    vec3 p=vec3(point.x,tau*.76,point.z);
    #endif
    vec3 delta=stir(p,0,air);
    #ifdef BASIN
    float other;
    vec3 surface=stir(point*1.565,4,other);
    float h=smoothstep(.266,.36,y);
    air=mix(other,air,h);
    return mix(surface,delta,h)*(.394+.315*smoothstep(.083,.34,y));
    #elif defined(BROAD)
    return delta*(.101+.693*smoothstep(-.015,.265,y)+.408*smoothstep(.23,.69,y));
    #else
    return delta*(.086+.8*smoothstep(-.012,.137,y)+.35*smoothstep(.0,.27,y)+.505*smoothstep(.24,.62,y));
    #endif
  }

  // The five warped bands from the first procedural fire. They modulate
  // emission inside the gas. Only the plume determines coverage and depth.
  float fold(vec3 p,float scale){
    vec3 q=vec3(scale*p.x,${lift}*travelTime(p.y),scale*p.z);
    const mat3 spin=mat3(.0,.8,.6, -.8,.36,-.48, -.6,-.48,.64);
    vec3 a=sin(spin*q*5.3+folds[0]);
    vec3 b=sin(spin*(q.zxy*9.37+a.yzx*1.65)+folds[1]).yzx;
    vec3 c=sin((spin*spin)*(q.yzx*19.1+a.zxy*3.22+b.zxy*1.62)+folds[2]).zxy;
    vec3 d=sin(spin*(q*39.1+6.7*a+3.4*b+1.14*c)+folds[3]);
    vec3 e=sin(q*79.+13.*a+6.*b+2.6*c+1.5*d+folds[4]);
    float curl=.56*a.y+.64*b.y+.42*c.y+.219*d.y+.097*e.y;
    float crease=abs(.63*a.x+.51*b.x+.29*c.z+.23*d.z);
    return curl+.37*b.z+.53*c.x+.25*d.y-.83*(crease-.51);
  }

  vec3 paint(vec3 p,vec3 dir,float depth,float deviation,float density,float heat,float foot){
    // Column thickness controls the warm body. Local heat can push it
    // into the core. The basin has thinner tongues, while the jet keeps
    // a bright streak in the thick gas well beyond the nozzle.
    #ifdef BASIN
    const float scale=3.5;
    const float absorption=.66;
    float column=1.-exp(-1.42*max(0.,density-.35));
    float base=.021+(.49-.301*smoothstep(.10,.33,foot))*column+.334*(1.-exp(-1.40*heat));
    #elif defined(JET)
    const float scale=4.05;
    const float absorption=.21;
    float column=1.-exp(-.55*max(0.,density-.56));
    float base=.042+(.61-.12*smoothstep(.42,.73,foot))*column+.148*(1.-exp(-1.05*heat));
    #else
    const float scale=2.78;
    const float absorption=.34;
    float column=1.-exp(-.40*max(0.,density-.41));
    float base=.066+(.54-.19*smoothstep(-.035,.18,foot))*column+.318*(1.-exp(-.78*heat));
    #endif

    // Keep three sample sites anchored about closest approach. Weight
    // them with a Gaussian fitted to the gas depth moments. Moving a
    // single site with mean depth streaks when two sheets cross.
    const float stepSize=.075;
    vec3 wave=vec3(fold(p-dir*stepSize,scale),fold(p,scale),fold(p+dir*stepSize,scale));
    vec3 r=(vec3(-stepSize,0.,stepSize)-clamp(.68*depth,-.09,.09))/clamp(deviation,.05,.09);
    vec3 w=exp(-.5*r*r);
    w/=dot(w,vec3(1.));
    wave=mix(wave,vec3(dot(w,wave)),.31);

    // Apply the first pass's continuous fringe, body and core ramps at
    // each site before averaging in linear light. A thin layer of cooler
    // gas tints the core most where it shows through the orange body.
    vec3 t=grade.x*(base+(.12+.06*column)*wave);
    vec3 body=smoothstep(.12,.46,t);
    vec3 core=smoothstep(.406,.835,t);
    w*=grade.y*(.49+.51*smoothstep(-.13,.51,t));
    vec3 outer=w*(1.-core);
    float hot=dot(w,core);
    vec3 tint=clamp(4.5*inks[1],0.,1.);
    vec3 glow=inks[2]*mix(vec3(1.),tint,absorption*(1.-hot));
    return dot(outer,1.-body)*inks[0]+dot(outer,body)*inks[1]+hot*glow;
  }

  void main(){
    float len=length(ray);
    vec3 dir=ray/len;
    // Evaluate the fine displacement at closest approach to the plume's
    // long axis. Its slower, large-scale motion comes from the 3D parcels.
    vec3 centre=vec3(0.,.4,0.);
    vec3 metric=dir*vec3(1.,.37,1.);
    float t0=dot(centre-eye,metric)/dot(dir,metric);
    vec3 point=eye+t0*dir;
    float air;
    vec3 flow=currents(point,air);point+=flow;
    float density=0.,energy=0.,depth=0.,second=0.;
    for(int i=0;i<${PARCELS/GROUP};i++){
      vec3 c=bounds[i].xyz-point;
      vec3 test=c-dot(c,dir)*dir;
      if(dot(test,test)>bounds[i].w)continue;
      for(int j=0;j<${GROUP};j++){
        uvec4 a=packets[i*${GROUP}+j];
        vec2 xz=unpackUnorm2x16(a.x)*2.-1.;
        vec2 yr=unpackUnorm2x16(a.y);
        vec3 p=vec3(xz.x,yr.x*2.-.25,xz.y)-point;
        float r=yr.y*.25;
        // The ellipsoid metric is I - u uᵀ. Minimise the squared distance
        // in this metric along the ray. z is the centre of the chord.
        vec3 u=(vec3(uvec3(a.w,a.w>>10u,a.w>>20u)&1023u)-512.)/511.;
        float v=dot(u,dir),b=dot(p,u);
        float stretchSq=1./max(.05,1.-v*v);
        float z=(dot(p,dir)-b*v)*stretchSq;
        vec3 d=p-z*dir;
        float t=dot(d,u);
        float w=clamp(1.-(dot(d,d)-t*t)/(r*r),0.,1.);
        // For K(q) = max(0,1-q²)^(5/2), the normalised line integral is
        // w³ times the ray stretch, and the variance is halfChord²/8.
        vec2 weight=unpackUnorm2x16(a.z)*(4.*w*w*w*sqrt(stretchSq));
        weight*=smoothstep(-r,r,t0+z);
        density+=weight.x;
        energy+=weight.y;
        depth+=z*weight.x;
        second+=(z*z+.125*r*r*w*stretchSq)*weight.x;
      }
    }
    if(density<.12)discard;
    float centreDepth=depth/density;
    float y=point.y+dir.y*centreDepth;
    float foot=mix(y,point.y-flow.y,.86*(1.-abs(dir.y)));
    float deviation=sqrt(max(0.,second/density-centreDepth*centreDepth));
    #ifdef BASIN
    float dilution=smoothstep(.715,1.662,air);
    float loss=.754*dilution;
    density*=1.-loss;
    // The returning air sculpts the outline. Let the rising parcels carry
    // most of the light so the bright folds keep moving up through it.
    float eddy=max(0.,1.-.348*air)*(1.-loss)*max(.1,1.+7.2*flow.y+3.6*flow.x);
    energy*=smoothstep(-.032,.069,foot)*mix(eddy,1.,.84);
    float alpha=smoothstep(.191,.478,density)*smoothstep(-.008,.039,foot);
    #else
    float age=smoothstep(.05,.55,foot);
    float dilution=smoothstep(.49,1.54,air);
    density*=(1.+.08*air)*(1.-(.222+.687*age)*dilution);
    energy*=max(.0,1.-(.136+.129*age)*air)*(1.-.14*dilution);
    energy*=smoothstep(-.028,.061,foot)*max(.1,1.+4.66*flow.y+2.86*flow.x);
    #ifdef BROAD
    float edge=smoothstep(.21,.74,foot);
    float alpha=smoothstep(.246-.118*edge,.543+.178*edge,density)*smoothstep(-.036,-.016,foot);
    #else
    float edge=smoothstep(.21,.73,foot);
    float alpha=smoothstep(.248-.08*edge,.535+.096*edge,density)*smoothstep(-.063,-.045,foot);
    #endif
    #endif
    if(alpha<.002)discard;
    // Two equally weighted depths preserve the projected mean and variance.
    // Opaque objects can obscure the rear gas while leaving the front lit.
    float eyeZ=exitDepth*(t0+centreDepth+layer*deviation)/len;
    if(eyeZ<.01)discard;
    gl_FragDepth=.5*(1.-projectionMatrix[2][2]+projectionMatrix[3][2]/eyeZ);
    // Uniform source approximation along the ray. Average the Beer
    // transmittance exp(-s) from zero to the column's optical depth.
    // alpha already rejects empty columns.
    #ifdef BASIN
    float opticalDepth=.118*density;
    #else
    float opticalDepth=.092*density;
    #endif
    energy*=1.18*(1.-exp(-opticalDepth))/opticalDepth;
    // Only a fraction of the fine displacement reaches the interior.
    vec3 site=point-.88*flow;
    gl_FragColor=vec4(paint(site,dir,centreDepth,deviation,density,energy,foot),alpha);
    ${output}
    #ifdef JET
    // Match the two bright overlapping tongues at the outlet.
    gl_FragColor=1.-(1.-gl_FragColor)*(1.-.62*gl_FragColor);
    #endif
    #ifdef SHARED
    gl_FragColor*=strength;
    // Drawn over what lies behind it (torchFire.ts). Two depths that each cover
    // c let (1-c)^2 through, and their colours p+p*(1-c) make up the whole.
    float cover=1.-sqrt(max(0.,1.-gl_FragColor.a));
    gl_FragColor=vec4(gl_FragColor.rgb/(2.-cover),cover);
    #else
    // Screen blending multiplies the remaining headroom, so split it
    // geometrically between the two depths, after colour conversion.
    gl_FragColor=1.-sqrt(max(vec4(0.),1.-gl_FragColor));
    #endif
  }
`;

// A few incandescent flecks ride the updraft from the solid fuels. Each
// lifetime has a new path, with zero emission at both ends. No particle
// history is needed when the level clock is paused, reset or replayed.
export const sparkVertex=/* glsl */`
  uniform float time, phase, speed, strip;
  uniform vec3 extent;
  varying vec2 local;
  varying float intensity;
  vec3 random3(float n){
    vec3 v=fract(n*vec3(.1031,.1030,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.xxy+v.yzz)*v.zyx);
  }
  vec3 path(float age,vec3 s){
    float angle=s.x*6.283185;
    vec2 drift=vec2(cos(angle),sin(angle))*(.19+.44*s.y+.2*age);
    drift.x=mix(drift.x,(s.x-.5)*1.6,strip);
    drift+=.10*vec2(sin(9.*age+angle),cos(11.*age+angle))*(.5+age);
    return extent*vec3(drift.x,.1+age*(.71+.48*s.z),drift.y);
  }
  void main(){
    float id=float(gl_InstanceID)+phase*11.;
    vec3 start=random3(id);
    float clock=time*speed*(.52+.48*start.x)+start.y;
    float age=fract(clock);
    vec3 s=random3(id+floor(clock)*17.);
    vec4 centre=modelViewMatrix*vec4(path(age,s),1.);
    vec2 trail=(mat3(modelViewMatrix)*(path(age,s)-path(age-.024,s))).xy;
    vec2 axis=normalize(trail+vec2(0.,.00001));
    float size=(.009+.013*start.z)*length(modelViewMatrix[1].xyz);
    centre.xy+=vec2(axis.y,-axis.x)*position.x*size+
      axis*position.y*(size+.65*length(trail));
    gl_Position=projectionMatrix*centre;
    local=position.xy;
    intensity=smoothstep(0.,.18,age)*(1.-smoothstep(.56,1.,age))*(.6+.4*start.z);
  }
`;
export const sparkFragment=/* glsl */`
  uniform vec3 body, core;
  varying vec2 local;
  varying float intensity;
  void main(){
    float r=dot(local,local);
    float hot=1.-smoothstep(0.,.30,r);
    float alpha=intensity*(.78*hot+.22*(1.-smoothstep(0.,1.,r)));
    gl_FragColor=vec4(mix(body,core,hot*.7*intensity),alpha);
    ${output}
  }
`;
