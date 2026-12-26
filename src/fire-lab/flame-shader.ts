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

// Screen compositing uses premultiplied emission in the destination colour
// space. This applies equally to the native back buffer and the LOOK target.
const output=/* glsl */`
    #include <colorspace_fragment>
    gl_FragColor.rgb*=gl_FragColor.a;
`;

export const flameVertex=/* glsl */`
  uniform vec3 lower,upper;
  flat varying vec3 eye;
  varying vec3 ray;
  varying float exitDepth;
  flat varying float layer;
  void main(){
    vec3 endPoint=mix(lower,upper,step(vec3(0.),position));
    vec4 end=modelViewMatrix*vec4(endPoint,1.);
    eye=inverse(modelViewMatrix)[3].xyz;
    ray=endPoint-eye;
    exitDepth=-end.z;
    layer=gl_InstanceID==0?-1.:1.;
    gl_Position=projectionMatrix*end;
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
  uniform vec3 inks[6];
  flat varying vec3 eye;
  varying vec3 ray;
  varying float exitDepth;
  flat varying float layer;

  vec3 paint(float temperature){
    float a=clamp(temperature,0.,5.);
    a=floor(a)+smoothstep(.32,.68,fract(a));
    vec3 color=mix(inks[0],inks[1],clamp(a,0.,1.));
    for(int i=1;i<5;i++)color=mix(color,inks[i+1],clamp(a-float(i),0.,1.));
    return color;
  }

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
  vec3 currents(vec3 point,out float air){
    float y=point.y;
    #ifdef BASIN
    float tau=travel(y,.27,3.22);
    vec3 p=vec3(point.x,1.67*tau*.59,point.z)*1.23;
    #else
    #ifdef BROAD
    float tau=travel(y,.53,.86);
    #elif defined(JET)
    float tau=travel(y,.69,.23);
    #else
    float tau=travel(y,.53,.717);
    #endif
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
    energy*=max(0.,1.-.348*air)*(1.-loss);
    energy*=smoothstep(-.032,.069,foot)*max(.1,1.+7.2*flow.y+3.6*flow.x);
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
    // alpha already rejects empty columns. The inks set the exposure.
    #ifdef BASIN
    float opticalDepth=.118*density;
    #else
    float opticalDepth=.092*density;
    #endif
    energy*=1.18*(1.-exp(-opticalDepth))/opticalDepth;
    #ifdef BASIN
    float temperature=.36+1.66*smoothstep(.185,.68,density)+1.524*pow(energy/3.20,.792);
    #else
    float temperature=1.44*(1.-exp(-.486*max(0.,density-.71)))+3.99*pow(energy/3.03,.91);
    #endif
    gl_FragColor=vec4(paint(temperature),alpha);
    ${output}
    #ifdef JET
    // Match the two bright overlapping tongues at the outlet.
    gl_FragColor=1.-(1.-gl_FragColor)*(1.-.62*gl_FragColor);
    #endif
    // Screen blending multiplies the remaining headroom, so split it
    // geometrically between the two depths, after colour conversion.
    gl_FragColor=1.-sqrt(max(vec4(0.),1.-gl_FragColor));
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
