import { BackSide, ShaderMaterial, Texture, Vector4 } from 'three';
import { Paint } from './surface';

// Three's colour-space chunk expects linear sRGB. Work in the illustrator's
// palette for the ink, then give the render target linear scene colour.
export function coconutInk(grain: Texture) {
  return new ShaderMaterial({
    name: 'Coconut Joe • coir and ink',
    uniforms: {
      grain: {value: grain},
      leftBrow: {value: new Vector4()},
      rightBrow: {value: new Vector4()},
    },
    vertexShader: /* glsl */ `
      attribute vec4 paint;
      centroid varying vec4 brush;
      centroid varying vec2 st;
      centroid varying vec3 eye, n, chart;
      void main() {
        st=uv;
        chart=vec3(sin(uv.x)*cos(uv.y),sin(uv.y),cos(uv.x)*cos(uv.y));
        brush=paint;
        // A fibre emerges from the husk with a smooth root. Carry
        // the rounded shell normal up its first few millimetres.
        vec3 local=normal;
        vec3 radial=normalize(position*vec3(.86,1.,1.066));
        if (int(paint.x+.5)==${Paint.Tuft}) {
          local=mix(radial,normal,smoothstep(.464,.876,paint.w));
        } else if (int(paint.x+.5)==${Paint.Coir}) {
          float outer=smoothstep(.79,1.11,abs(mod(uv.x+3.14159265,6.2831853)-3.14159265));
          local=mix(normal,radial,.98*max(outer,smoothstep(.704,1.,uv.y)));
        }
        n=normalMatrix*local;
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=-view.xyz;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D grain;
      uniform vec4 leftBrow, rightBrow;
      centroid varying vec4 brush;
      centroid varying vec2 st;
      centroid varying vec3 eye, n, chart;
      const float tau=6.2831853;
      const vec3 ink=vec3(.067,.018,.032);
      float sat(float x) {return clamp(x,0.,1.);}
      float strand(vec2 uv) {
        vec3 p=texture2D(grain,uv).rgb;
        return dot(p,vec3(.63,.44,.25));
      }
      // Ink nibs, anchored to the strand chart. Vary both ends of
      // each stroke. Filter before taking the repeat, so a one-pixel
      // hatch blends into its paper instead of shimmering at a distance.
      float hatch(vec2 uv,float count) {
        vec2 scale=fwidth(uv);
        float column=mod(floor(uv.x),count);
        float v=uv.y+fract(column*.381966)*1.43;
        float k=fract(52.982*fract(column*.06711+floor(v)*.005837));
        float t=fract(v), bow=4.*t*(1.-t);
        float x=fract(uv.x)-.5+(k-.5)*(.54*bow+.24*t);
        float width=(.029+.077*fract(k*4.91))*bow;
        float aa=.56*scale.x+.27*scale.y+.009;
        float nib=1.-smoothstep(width-aa,width+aa,abs(x));
        return nib*smoothstep(.06,.53,bow)*(1.-smoothstep(.15,.43,aa));
      }
      float browShade(float u,float v) {
        vec4 b=u>0.?leftBrow:rightBrow;
        float t=sat((abs(u)-.144+.05*b.w)/.84);
        float y=.728+.14*sin(t*3.14159265)-.266*t*t
          +mix(.111*b.x,.189*b.y,smoothstep(0.,1.,t))+b.z;
        float h=.119*(1.-.19*t)*(1.-.78*pow(t,3.5));
        vec2 q=vec2((abs(u)-.144+.05*b.w-.84*t)/.089,(v-y+.039)/(h+.047));
        return 1.-.84*smoothstep(0.,.14,t)*(1.-smoothstep(.74,1.,t))*(1.-smoothstep(.48,1.20,length(q)));
      }
      void main() {
        int kind=int(brush.x+.5);
        vec3 N=normalize(n), V=normalize(eye);
        vec3 L=normalize(vec3(-.66,.8,.72));
        vec3 H=normalize(L+V);
        float facing=sat(dot(N,V));
        float diffuse=dot(L,N);
        float halfLight=sat(.51+.49*diffuse);
        float shine=sat(dot(H,N));
        float rim=1.-facing;
        float edge=smoothstep(.56,.8,rim);
        float thick=.85;
        float strength=brush.y;
        vec3 col=ink;
        float accent=0.;
        float glint=0.;
        if(kind==${Paint.Void}) {
          // A closed mouth has subpixel lining triangles. With MSAA the
          // pixel centre can lie outside a covered sample, extrapolating
          // the rim gradient. Bound it before the power, even on a seal.
          col=vec3(.006,.001,.006)+vec3(.064,.01,.006)*pow(sat(1.-brush.z),11.);
        } else if (kind==${Paint.Cut}) {
          float light=smoothstep(-.1,.5,-brush.z);
          float etch=strand(vec2(st.x,.4+st.y*.038));
          vec3 lower=mix(vec3(.51,.22,.054),vec3(1.18,.76,.23),etch);
          col=mix(vec3(.19,.042,.016)+vec3(.25,.095,.02)*(etch-.66),lower,light);
          col=mix(col,ink,smoothstep(.34,.95,st.y));
        } else {
          float paint=.28+.88*halfLight;
          bool fibreTip=kind==${Paint.Tuft};
          if (kind==${Paint.Coir} || fibreTip) {
            float longitude=mod(st.s+3.14159265,tau)-3.14159265;
            strength*=browShade(longitude,st.t);
            // Long woodcut strokes crossed by the shorter, finer fibres
            // of a husk. Even repeats return the mirrored grain to its
            // original orientation across the temple and back seams.
            // Interpolate across the spherical shell in 3D. Polar UVs
            // alone shear the pattern where a tuft emerges from a
            // coarser crown triangle. Unwrap about the local column.
            float angle=atan(chart.x,chart.z);
            float u=angle/tau+floor(.5+(st.s-angle)/tau);
            float v=atan(chart.y,length(chart.xz));
            vec3 tex=texture2D(grain,vec2(.41+u*4.,.43+v*.265)).rgb;
            vec3 lint=texture2D(grain,vec2(.17+u*10.+.048*v,.63-v*.672)).rgb;
            vec3 fleck=texture2D(grain,vec2(.56+u*26.-.44*v,.5+v*2.17)).rgb;
            float fiber=dot(vec3(tex.r,lint.r,fleck.r)-.67,vec3(.41,.287,.171));
            float sweep=sin(2.*u*tau)*v*2.94+sin(11.*u*tau+v*5.)*.35+.28*sin(17.*u*tau-8.*v);
            float line=hatch(vec2(137.*u+sweep,v*2.41),137.);
            float thorn=hatch(vec2(247.*u+7.76*v+sweep,6.32*v),247.);
            float blade=78.*u+.22*v+.36*sweep+.16*sin(5.94*v+u*tau*8.);
            float cut=hatch(vec2(blade,1.81*v),78.);
            col=vec3(.76,.32,.088) + vec3(1.,.81,.38)*fiber;
            col+=vec3(.04,.15,.23)*(tex.g-.25);
            col*=.31+.77*halfLight+.06*smoothstep(.61,.71,halfLight);
            col*=.78+.22*facing+.23*min(0.,N.y);
            col*=vec3(1.,.64+.46*halfLight,.70+.37*halfLight);
            accent=sat(.61+fiber*1.6);
            // A second row of cuts runs along the split fibres. Catch
            // sunlight on one bank of each groove.
            float sliver=hatch(vec2(blade+.14,1.81*v),78.);
            float lobe=hatch(vec2(61.*u+.205*sweep+.49*sin(v*2.92+tau*3.*u),1.74*v+1.1),61.);
            col*=1.14-.625*line-.46*thorn-.545*cut-.62*lobe;
            col*=vec3(.959,.914,.93);
            col+=vec3(.14,.10,.061)*sliver*halfLight;
            float trim=fibreTip?0.:sat(brush.z);
            float deep=smoothstep(.859,.985,trim)*smoothstep(0.,.82,brush.w);
            col=mix(col,vec3(.255,.064,.014)*(.91+.23*tex.r),.98*deep);
            float glancing=smoothstep(.846,.977,trim)*smoothstep(0.,.82,-brush.w);
            col+=vec3(.63,.391,.159)*glancing*sat(.81+fiber*.63);
            col+=vec3(.04,.017,.004)*cut;
            glint=pow(shine,18.)*.066*accent;
            thick=.93;
            if(fibreTip) {
              // The root follows the same texture as the shell. Switch
              // over to the curl's own stroke direction along the blade.
              float tip=smoothstep(.317,.657,brush.w);
              float root=sat((v-.97)/.601);
              strength*=1.-.66*root*root;
              float fibre=strand(vec2(brush.z*.65+.17*brush.w,brush.w*.51));
              float nib=hatch(vec2(17.*brush.z+.41*sin(7.*brush.w),brush.w*2.94),17.);
              float line=hatch(vec2(37.*brush.z+.22*sin(9.*brush.w),brush.w*3.25),37.);
              vec3 point=vec3(.965,.435,.121)*(.226+.82*halfLight)*(.47+.81*fibre);
              point*=1.138-.79*nib-.56*line;
              point+=vec3(.119,.069,.026)*sat(.57+N.y)*fibre;
              col=mix(col,point,tip*mix(.66,.94,smoothstep(.451,.798,brush.w)));
              glint*=.55;
            }
          } else if (kind==${Paint.Lip}) {
            // Furrows across the cushion. Slow down towards the narrow
            // corners and fade into the mip-filtered grain at a distance.
            float t=st.s*tau;
            float r=st.t;
            float drift=.084*sin(27.*t)+.071*sin(13.*t+2.*r)+.22*r*sin(7.*t);
            float lateral=sin(t);
            float bow=lateral*inversesqrt(.003+lateral*lateral)*smoothstep(.79,1.,cos(t));
            float phase=st.s*74.+1.48*sin(2.*t)+drift-(1.19*bow+.32*sin(2.*t))*r;
            float arch=4.*r*(1.-r);
            phase+=.28*arch*sin(4.*t+.18)+.029*sin(56.*t+.18);
            float aa=fwidth(phase);
            float line=abs(fract(phase+.5)-.5);
            float fold=1.-smoothstep(.017,.053+aa*.22,line);
            fold*=1.-smoothstep(.18,.47,aa);
            float grainValue=strand(vec2(st.s*6.+.018*drift,.11+.18*st.t));
            float etch=strand(vec2(.48+.15*r+.085*drift,st.s*4.));
            float tint=.13*(grainValue-.57)+.28*(etch-.59);
            float c=sat(paint*.95+tint*.76-.391);
            col=mix(vec3(.341,.047,.014),vec3(.963,.345,.102),c);
            col*=1.054+.23*tint-fold*(.218+.229*etch);
            // Keep a steady advance along the lip even where the main
            // grooves turn sharply. Sharing the full drift would pool
            // these finer strokes into a spot at the edge of the grin.
            float stroke=.68*phase+98.*st.s+.257*sin(t*19.+.3*r)+.14*sin(11.*t-2.*r);
            float grainInk=hatch(vec2(stroke+.33,2.46*r),148.);
            float crossInk=hatch(vec2(21.*r+.44*drift+.425*sin(t*8.)+.38*sin(t*29.+r),st.s*56.),21.);
            crossInk*=smoothstep(0.,.02,min(st.s,1.-st.s));
            float nick=hatch(vec2(37.*r+.31*drift+.213*sin(16.*t)+.121*sin(t*25.+r),st.s*73.),37.);
            nick*=smoothstep(0.,.021,min(st.s,1.-st.s));
            col*=1.053-.38*grainInk-.42*crossInk-.23*nick;
            float pad=sin(clamp(r,0.,1.)*3.14159265);
            float gleam=pow(sat(1.-abs(r-.50-.171*brush.w+.05*bow*lateral)),9.);
            col*=.75+.29*pad;
            float pearl=1.-smoothstep(.02,.12,abs(fract(phase+.397)-.5));
            col+=vec3(.212,.133,.068)*pearl*pad*sat(.207+etch)*(1.-smoothstep(.11,.36,aa));
            col+=vec3(.194,.131,.065)*gleam*etch;
            float hook=brush.z*(1.-smoothstep(.25,.504,abs(brush.w)));
            float crease=r-.304+.46*brush.w-(brush.w>=0.?.65:1.59)*brush.w*brush.w;
            float rolled=hook*smoothstep(-.05,.07,crease);
            float arc=strand(vec2(.37*crease+.33,t));
            col=mix(col,col*(.78+arc*.36),rolled);
            col*=1.-hook*.935*(1.-smoothstep(.018,.128,abs(crease)));
            col+=vec3(.42,.212,.084)*hook*exp(-19.*pow(abs(crease-.30),2.));
            col*=1.-.26*hook*(1.-smoothstep(.16,.54,abs(brush.w)))*smoothstep(.77,.919,r);
            strength*=mix(.29,1.,smoothstep(.0,.14,r))*(1.-.69*smoothstep(.933,1.,r));
            glint=(pow(shine,23.)*.134+pow(shine,127.)*.24)*smoothstep(.18,.99,grainValue);
            thick=.84;
          } else if (kind==${Paint.Bone}) {
            float fib=strand(vec2(st.t*2.,st.s*.33));
            float bone=sat(.853*diffuse+.068*fib+.582);
            col=mix(vec3(.484,.209,.031),vec3(1.086,.917,.67),bone);
            float ends=smoothstep(.37,.52,abs(st.s));
            col*=.893+.116*fib+.052*ends;
            float streak=strand(vec2(st.s*1.63-.3*st.t,st.t*.65));
            col*=1.-.34*(1.-smoothstep(.17,.4,streak))*(1.-smoothstep(.32,.66,diffuse));
            float chisel=hatch(vec2(41.*st.s-4.2*st.t,st.t*19.),41.);
            float score=hatch(vec2(64.*st.s+3.21*st.t,st.t*7.75-st.s*2.15),64.);
            col*=1.-(.38*chisel+.27*score)*(.875-.61*halfLight);
            float bulb=abs(st.s)-.571;
            float lobe=min(length(vec2(.947*bulb,.92*abs(brush.w)-.082)),.221);
            float roll=smoothstep(.004,.086,abs(brush.w));
            float trace=abs(lobe-.078)+.009*(fib-.7);
            float bank=(1.-smoothstep(.002,.006+fwidth(trace),trace))*smoothstep(.064,.113,abs(brush.w));
            float cleft=1.-smoothstep(.003,.017,abs(brush.w));
            float edge=smoothstep(.572,.637,abs(st.s));
            col*=1.-.42*cleft*edge;
            float carved=hatch(vec2(55.*st.s+24.*brush.w+.12*sin(81.*st.s),st.t*32.),55.);
            col*=1.-.16*carved*ends*(1.14-halfLight)-.51*bank*ends*roll*(1.11-.67*halfLight);
            col+=vec3(.12,.105,.072)*max(0.,1.-lobe*15.)*roll;
            float thread=abs(brush.w+.049+.108*smoothstep(.378,.578,abs(st.s)));
            float aa=fwidth(thread);
            float line=1.-smoothstep(.002,.005+aa*.8,thread);
            col*=1.-.42*line*smoothstep(.286,.396,abs(st.s))*(1.-smoothstep(.493,.551,abs(st.s)));
            float fleck=pow(shine,29.);
            col+=vec3(.26,.18,.108)*smoothstep(.34,.5,fleck);
            glint=.31*fleck;
          } else if (kind==${Paint.Twist}) {
            float phase=(st.s*10.-st.t*2.)*tau+1.9*brush.w;
            float groove=.5+.5*cos(phase);
            float fib=strand(vec2(phase/tau,.42+st.t));
            float thread=hatch(vec2(phase/tau*14.+.88*st.t,st.t*7.),140.);
            col=mix(vec3(.003,.083,.097),vec3(.015,.834,.771),pow(paint,2.23));
            // Work a dark seam into the underside of both strands,
            // including the returning contour of the twisted groove.
            float join=-brush.w*sin(tau*st.t);
            strength*=1.-.67*smoothstep(.48,.94,join);
            strength*=(.065+.935*smoothstep(.01,.36,groove))*(.69+.48*fib);
            float cut=pow(1.-groove,5.);
            col*=1.08-.79*thread-.3*cut;
            float body=1.-smoothstep(.78,1.,groove);
            float seam=hatch(vec2(phase/tau*7.+.19*st.t+.34,st.t*4.),70.);
            col*=1.-.68*seam*(.42+.63*body);
            col+=vec3(.135,.095,.061)*sat(.56+.63*sin(phase))*smoothstep(.57,.97,paint);
            glint=pow(shine,39.)*.48;
            thick=.72;
          } else {
            bool brow=kind==${Paint.Brow};
            float fibre=strand(vec2(st.s*2.+brush.w,.39+st.t*.55));
            float lint=strand(vec2(st.s*4.-brush.w,.76-st.t*.84));
            fibre=.72*fibre+.43*lint-.019;
            vec3 dark=brow?vec3(.123,.032,.022):vec3(.16,.031,.022);
            vec3 light=brow?vec3(1.04,.421,.121):vec3(1.11,.57,.192);
            col=mix(dark,light,paint*(fibre-.095));
            float etch=hatch(vec2(39.*st.s+1.11*st.t+.43*sin(st.t*12.)+brush.w,st.t*3.4),39.);
            float split=hatch(vec2(21.*st.s+.82*sin(st.t*6.+brush.w),1.73*st.t),21.);
            col*=.69+.45*halfLight;
            if(brow) col*=.77+.348*smoothstep(-.86,.232,brush.z);
            float rake=hatch(vec2(17.*st.s+.56*sin(st.t*5.13+brush.w),st.t*1.24),17.);
            col*=1.144-.84*etch-.85*split-.53*rake;
            float spine=hatch(vec2(12.*st.s-.38*sin(st.t*6.+brush.w),.987*st.t+.84),12.);
            col*=1.-.743*spine;
            glint=pow(shine,20.)*.36*smoothstep(.27,1.,fibre);
            thick=brow?.89:1.;
            accent=.4*fibre;
          }
          col+=vec3(1.,.81,.48)*glint;
          col=mix(ink,col,sat(strength));
          // Paired coloured contour lights, broad honey on the sunny side
          // and a finer cold edge on the lee side. A dark keyline sits
          // outside each one and also outlines occluding silhouettes.
          float sun=sat(.02-N.x+.43*N.y);
          float lee=sat(N.x+.52*N.y);
          bool outer=kind==${Paint.Coir} || fibreTip;
          bool lock=kind==${Paint.Brow}||kind==${Paint.Hair};
          float gold=smoothstep(outer?.523:.245,.80,rim+accent*.169)*sun;
          float blue=smoothstep(outer?.526:.373,.809,rim+accent*.126)*lee;
          float keyline=smoothstep(.035,.24,facing);
          float tint=outer?smoothstep(.34,.92,strength):(lock?1.:.40);
          if(kind==${Paint.Coir}) tint*=1.-.67*sat(brush.z);
          if(kind==${Paint.Lip}) blue*=.19;
          if(fibreTip) tint*=1.-.17*smoothstep(.57,.96,brush.w);
          if(outer) {
            // The crown tucks under the knot. Its shadow keeps both
            // bands of reflected light from joining across the part.
            float occlusion=smoothstep(.885,1.415,st.t);
            tint*=1.-.93*occlusion;
            col*=1.-.263*occlusion;
          }
          col+=vec3(1.144,.696,.161)*gold*(.68+.48*accent)*tint;
          col=mix(col,vec3(.15,.91,1.04),blue*(.51+.56*accent)*tint);
          if(lock) {
            float edgeLight=smoothstep(.51,.83,dot(N,normalize(vec3(-.8,1.,.05))));
            col+=vec3(.95,.54,.12)*edgeLight*(.46+accent)*tint;
            col+=vec3(.01,.32,.39)*lee*pow(1.-facing,2.);
          }
          col=mix(ink,col,1.-thick*(1.-keyline)*edge);
          // The gathered fibres are in the shadow of both ropes.
          if(kind==${Paint.Hair} && brush.w<-.5) {
            col=mix(col,ink,.18+.731*smoothstep(.26,.59,st.t));
          }

        }
        col=max(col,0.);
        vec3 linear=mix(pow((col+.055)/1.055,vec3(2.4)),col/12.92,lessThanEqual(col,vec3(.04045)));
        gl_FragColor=vec4(linear,1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** A second colour pass on the same mesh gives the cel silhouette a
 * pressure-weighted line. No post stack or screen-space edge detector. */
export function contour() {
  return new ShaderMaterial({
    name: 'Coconut Joe • keyline',
    side: BackSide,
    vertexShader: /* glsl */ `
      attribute vec4 paint;
      void main() {
        int kind=int(paint.x+.5);
        float width=kind==${Paint.Void}||kind==${Paint.Cut}?0.:
          kind==${Paint.Tuft}?.0057*smoothstep(.54,.865,paint.w):kind==${Paint.Coir}?.0085:
          kind==${Paint.Brow}?.009:kind==${Paint.Lip}?.012:.013;
        // The sculpted saddle at each end of the pin is narrower
        // than the full outline. Ease off at its point of inflection.
        if(kind==${Paint.Bone}) width*=mix(.31,1.,smoothstep(.0,.082,abs(paint.w)));
        // The lips and socket rims carry their own ink. Fade the husk
        // outline according to the broad shell, so tightly curved patches
        // beside the mouth can't print a false silhouette on the face.
        if(kind==${Paint.Coir}) {
          vec3 radial=normalize(normalMatrix*(position*vec3(.86,1.,1.066)));
          vec3 view=normalize(-(modelViewMatrix*vec4(position,1.)).xyz);
          width*=1.-smoothstep(.27,.68,dot(radial,view));
        }
        if(kind==${Paint.Lip}) width*=smoothstep(.10,.33,uv.y);
        vec3 point=position+width*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
      }`,
    fragmentShader: /* glsl */ `
      void main() {
        gl_FragColor=vec4(.0045,.0007,.0013,1.);
        #include <colorspace_fragment>
      }`,
  });
}
