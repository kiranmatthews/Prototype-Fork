import * as THREE from 'three';

// Shade only the top of the existing coal bed, behind the gas and the rim.
const vertexShader=/* glsl */`
  varying vec2 site;
  void main(){
    site=position.xz;
    // Match the bed's project_vertex order exactly. Premultiplying the
    // matrices can round to a different depth on grazing camera moves.
    vec3 transformed=position;
    #include <project_vertex>
    if(normal.y<.99)gl_Position=vec4(0.,0.,2.,1.);
  }
`;
const fragmentShader=/* glsl */`
  uniform vec4 sources[SOURCE_COUNT];
  uniform float lengthScale,radius;
  uniform vec3 inks[3];
  varying vec2 site;

  vec2 seed(vec2 p){
    vec3 r=fract(p.xyx*vec3(.1031,.1030,.0973));
    r+=dot(r,r.yzx+33.33);
    return fract((r.xx+r.yz)*r.zy);
  }

  // Fixed clinker faces. Cracks expose more of the incandescent interior.
  vec2 clinker(vec2 p){
    vec2 cell=floor(p);
    float f=4.,g=4.,charge=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 a=cell+vec2(float(x),float(y));
      vec2 r=seed(a);
      vec2 d=a+.1+.8*r-p;
      float d2=dot(d,d);
      if(d2<f){g=f;f=d2;charge=r.y;}
      else g=min(g,d2);
    }
    return vec2(sqrt(g)-sqrt(f),charge);
  }

  void main(){
    // Same normalised floor coordinates and measured release strength as
    // the plumes. Heat spreads outwards a short distance through the coal.
    vec2 p=site/lengthScale;
    float flux=0.;
    for(int i=0;i<SOURCE_COUNT;i++){
      vec4 s=sources[i];
      vec2 d=p-s.xy;
      flux+=s.w*exp(-dot(d,d)*s.z);
    }
    float fade=radius>0. ? 1.-smoothstep(.78,1.,length(site)/radius) : 1.;
    float hot=(1.-exp(-flux))*fade;
    vec2 p1=site+.018*sin(site.yx*38.+sin(site.xy*17.))+.006*sin(site.yx*96.);
    vec2 lumps=clinker(p1*vec2(6.8,9.4)+vec2(.26,.81));
    vec2 chips=clinker(p1*18.2);
    float seam=1.-smoothstep(.02,.255,lumps.x+.09*chips.y);
    float grain=.56*lumps.y+.44*chips.y;
    float exposure=smoothstep(.34,.84,grain+.34*seam);
    float intensity=sqrt(hot)*(.10+.71*exposure+.23*seam+.12*chips.y);
    vec3 color=mix(inks[0],inks[1],smoothstep(.22,.82,intensity));
    color=mix(color,inks[2],smoothstep(.82,1.26,intensity));
    gl_FragColor=vec4(color,min(1.,intensity));
    #include <colorspace_fragment>
    gl_FragColor.rgb*=gl_FragColor.a;
  }
`;

export function coalGlow(bed:THREE.Mesh,sources:Float32Array,lengthScale:number,hue:number){
  const inks=[new THREE.Color(.56,.017,.003),new THREE.Color(1,.123,.009),new THREE.Color(1,.53,.086)];
  for(const ink of inks)ink.offsetHSL(hue,0,0);
  const radius=bed.geometry instanceof THREE.CylinderGeometry ? bed.geometry.parameters.radiusTop : 0;
  const material=new THREE.ShaderMaterial({
    name:'Heat in the coals',defines:{SOURCE_COUNT:sources.length/4},
    uniforms:{sources:{value:sources},lengthScale:{value:lengthScale},radius:{value:radius},inks:{value:inks}},
    vertexShader,fragmentShader,transparent:true,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:-.125,polygonOffsetUnits:-2,
    blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,
    blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcColorFactor,depthWrite:false,
  });
  bed.add(new THREE.Mesh(bed.geometry,material));
  return material;
}
