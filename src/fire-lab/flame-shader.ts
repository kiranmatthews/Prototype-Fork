// The back of the box supplies the ray exit even when the camera is inside.
// Split the path into depth-tested intervals in the same instanced draw so
// solid objects (logs, bowl lip, player) can cut through the luminous gas.
export const INTERVALS=3;
// Screen compositing uses premultiplied emission in the destination colour
// space. This applies equally to the native back buffer and the LOOK target.
const output=/* glsl */`
    #include <colorspace_fragment>
    gl_FragColor.rgb*=gl_FragColor.a;
`;

export const flameVertex=/* glsl */`
  flat varying vec3 eye;
  flat varying float segment, seed;
  varying vec3 ray;
  varying float exitDepth;
  void main(){
    mat4 mv=modelViewMatrix*instanceMatrix;
    vec4 end=mv*vec4(position,1.);
    eye=inverse(mv)[3].xyz;
    ray=position-eye;
    exitDepth=-end.z;
    segment=float(gl_InstanceID%${INTERVALS});
    seed=float(gl_InstanceID/${INTERVALS});
    gl_Position=projectionMatrix*end;
  }
`;

export const flameFragment=/* glsl */`
  uniform mat4 projectionMatrix;
  uniform float time, phase, speed, pressure;
  uniform vec2 eddies;
  uniform vec3 fringe, body, core;
  uniform float strip, jet, spiral, bed;
  flat varying vec3 eye;
  flat varying float segment, seed;
  varying vec3 ray;
  varying float exitDepth;
  const int SAMPLES=11;
  const float INTERVALS=${INTERVALS.toFixed(1)};

  const mat3 spin=mat3(.0,.8,.6, -.8,.36,-.48, -.6,-.48,.64);

  mat2 turn(float angle){
    float c=cos(angle),s=sin(angle);
    return mat2(c,-s,s,c);
  }

  // In burner space Y is always the direction of flow, including the jet.
  // Return the burning front and a softer envelope of glowing gas.
  vec2 field(vec3 p,float t){
    float y=p.y;
    vec2 r=p.xz;
    r.x+=jet*.43*y*y;
    // A gentle twist carries the turbulence with the spiral. The tighter
    // winding below is applied only to the fuel, avoiding streaked eddies.
    if(spiral>.5)r=turn(.5*t-1.62*y)*r;

    // Lift accelerates with height. Advect the whole field together so the
    // fine folds travel with the larger rolls that create them.
    float lift=y*(2.86-.74*y);
    vec3 q=vec3(r.x*eddies.x,lift-t*1.72,r.y*eddies.y);
    q.xz*=1.+jet*.54;
    q+=vec3(1.25,2.39,3.13)*(phase+seed*1.73);
    vec3 a=sin(spin*q*5.3+vec3(t*.91,-t*.27,t*.52));
    vec3 b=sin(spin*(q.zxy*9.37+a.yzx*1.65)+t*.58).yzx;
    vec3 c=sin((spin*spin)*(q.yzx*19.1+a.zxy*3.22+b.zxy*1.62)).zxy;
    vec3 d=sin(spin*(q*39.1+6.7*a+3.4*b+1.14*c));
    vec3 e=sin(q*79.+13.*a+6.*b+2.6*c+1.5*d);
    vec3 flow=a+.59*b+.28*c+.149*d+.065*e;
    vec2 pos=r+(.05+.30*y)*flow.xz/eddies*(1.-.55*jet-.52*spiral);
    pos.x*=1.-strip*.77;
    float spread=mix(.625,.29+.68*y,jet);
    float radius=length(pos)/spread;
    float base=1.-radius;
    if(spiral>.5){
      // Nearest of five points on a contracting helix. Reflect across the
      // X axis to evaluate just three distinct angular distances.
      vec2 x=turn(.75*t-2.98*y)*pos;
      x.y=abs(x.y);
      float z=max(x.x,max(dot(x,vec2(.309,.951)),dot(x,vec2(-.809,.588))));
      float h=.46-.23*y;
      base=1.03-sqrt(max(0.,dot(x,x)+h*(h-2.*z)))/.265;
    }
    base+=bed*(.32*smoothstep(.1,.85,radius)-.13);
    if(strip>.5)base-=smoothstep(.55,.93,abs(r.x));
    float fuel=base-1.34*y+(.151+.245*y)*flow.y+.09*b.z+.089*c.x+.052*d.y;
    fuel-=.18*abs(.63*a.x+.51*b.x+.29*c.z+.23*d.z);
    fuel+=jet*((.23*sin(3.14*y)+.15*(1.-y))*(1.-smoothstep(.03,.5,radius))-.04*y);
    fuel+=.42*(pressure-1.);
    float edge=smoothstep(.0,.046,y)*(1.-smoothstep(.66,.93,y));
    edge*=1.-smoothstep(.73,.96,max(abs(p.x),abs(p.z)));
    return vec2(mix(-1.,fuel,edge),max(0.,base*.85-.96*y+.36)*edge);
  }

  void main(){
    // Centre the sampling lattice on the closest approach to the fire.
    // Using the box entry would make the field crawl when the view turns.
    vec3 centre=vec3(0.,.445,0.);
    vec3 dims=vec3(1.,1.46,1.);
    float rayLength=length(ray*dims);
    vec3 dir=ray*dims/rayLength;
    float middle=dot((centre-eye)*dims,dir);
    vec3 delta=dir/dims;
    vec3 crossing=eye+middle*delta;
    float stepSize=2./(INTERVALS*float(SAMPLES));
    float from=-1.+segment*float(SAMPLES)*stepSize;
    // Reject whole empty intervals before evaluating any turbulence.
    vec3 mid=crossing+delta*(from+1./INTERVALS);
    vec3 edge=abs(mid-vec3(0.,.465,0.))-abs(delta)/INTERVALS;
    if(any(greaterThanEqual(edge,vec3(.96,.465,.96))))discard;
    float peak=-1., total=0., glow=0., moment=0., heat=0.;
    float t=time*speed+phase+.87*seed;
    for(int i=0;i<SAMPLES;i++){
      float f=from+(float(i)+.5)*stepSize;
      vec3 p=crossing+delta*f;
      if(p.y<=0.||p.y>=.93||max(abs(p.x),abs(p.z))>=.96||middle+f<=0.)continue;
      vec2 data=field(p,t);
      float fuel=data.x;
      glow+=data.y;
      peak=max(peak,fuel);
      float burn=smoothstep(-.08,.24,fuel);
      total+=burn;
      heat+=max(fuel,0.)*burn;
      moment+=f*(burn+.09*data.y);
    }
    // Preserve the sharp edge of a thin sheet while deeper gas burns hot.
    float energy=peak*.652+stepSize*(.19*total+.47*heat);
    float opacity=.22*smoothstep(-.21,.2,energy)+.61*smoothstep(.038,.122,energy);
    opacity+=.18*glow*stepSize;
    if(opacity<.003)discard;
    // Test each interval at its emission-weighted depth in the game camera.
    float depth=exitDepth*max(.01,middle+moment/max(total+.09*glow,.0001))/rayLength;
    gl_FragDepth=.5*(1.-projectionMatrix[2][2]+projectionMatrix[3][2]/depth);
    vec3 light=mix(fringe,body,smoothstep(.12,.46,energy));
    light=mix(light,core,smoothstep(.406,.835,energy));
    gl_FragColor=vec4(light,min(1.,opacity));
    ${output}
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
