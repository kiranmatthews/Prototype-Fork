import * as THREE from 'three';
import { SEA } from './lukeLagoon';
import type { TitanRig } from './titanRig';
import { TITAN_END_X as END, TITAN_LIP_X as LIP, TITAN_STAGE as S } from '../levels/caldera-vert';

// Temple stonework rides on the existing stage. No piece here enters the level's ground,
// rails or walls. In particular the inner edge of the cap follows the actual riding arc.
type Point = [number, number, number];
const R = S.wall, F = S.flatHalf, K = S.keel;
const SLAB = 0, OCHRE = 1, WAVE = 2, JADE = 3;
const IDOL = 0, SUN = 1;

class Masonry {
  private readonly xyz: number[] = [];
  private readonly tint: number[] = [];
  private readonly uv: number[] = [];
  private readonly indices: number[] = [];
  private sequence = 0;
  constructor(private readonly relief = false) {}

  panel(a: Point, b: Point, c: Point, d: Point, tile: number, brightness = 1, shade = 1,
    start = 0, end = 1, col = this.sequence++ % 4): void {
    const offset = this.xyz.length / 3;
    this.xyz.push(...a, ...b, ...c, ...d);
    this.indices.push(offset, offset+1, offset+2, offset, offset+2, offset+3);
    const left = this.relief ? tile * .5 : col * .25;
    const w = this.relief ? .5 : .25, h = this.relief ? 1 : .25;
    const u = left + .0025, bottom = this.relief ? .004 : 1 - h * (tile+1) + .004;
    const x = u + start * (w-.005), y = u + end * (w-.005), top = bottom + h - .008;
    this.uv.push(x, bottom, y, bottom, y, top, x, top);
    for (const intensity of [shade, shade, 1, 1]) {
      const v = intensity * brightness;
      this.tint.push(v, v, v);
    }
  }

  front(x: number, y: number, z: number, width: number, height: number, tile: number,
    brightness = 1, shade = 1): void {
    const l = x-width/2, r = x+width/2, b = y-height/2, t = y+height/2;
    this.panel([l,b,z], [r,b,z], [r,t,z], [l,t,z], tile, brightness, shade);
  }

  // A row of capstones with a narrow chamfer on the edge facing the lens.
  course(l: number, r: number, y: number, high: number, z: number, back: number,
    count: number, tile: number, light = 1, bevel = .055): void {
    const h = y-high, k = Math.min(bevel, high*.24);
    for (let i = 0; i < count; i++) {
      const x = l + (r-l)*i/count, u = l + (r-l)*(i+1)/count;
      this.front((x+u)/2, (y+h)/2, z, u-x, high-2*k, tile, light, .77);
      this.panel([x,y-k,z], [u,y-k,z], [u,y,z-k], [x,y,z-k], tile, 1.24*light);
      this.panel([x,h,z-k], [u,h,z-k], [u,h+k,z], [x,h+k,z], tile, .48*light);
      this.panel([x,y,z-k], [u,y,z-k], [u,y,back], [x,y,back], tile, light);
      this.panel([x,h,back], [u,h,back], [u,h,z-k], [x,h,z-k], tile, light*.36);
    }
    for (const x of [l,r]) this.panel([x,h,z-k], [x,h,back], [x,y,back], [x,y,z-k], tile, .68*light);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
}

function halfpipe(face: Masonry, cap: Masonry, carvings: Masonry): void {
  // The spine of the slab and the stepped foot under it.
  face.course(-END, END, -K+.38, .38, 2.84, -2.84, 11, JADE, .58);
  face.course(-END, END, -K+.56, .18, 2.91, -2.92, 9, OCHRE, .78);
  face.course(-END, END, -.36, K-.91, 2.56, -2.56, 12, JADE, .62);
  // End the coping trim at each upright. Extending it behind the reliefs leaves
  // only a millimetre of depth, close enough to flicker on the longer shots.
  face.course(-LIP, LIP, -.29, .38, 2.777, -2.79, 7, OCHRE, .84);
  for (const s of [-1, 1]) {
    const l = s < 0 ? -END : LIP, r = s < 0 ? -LIP : END;
    const centre = (l+r)/2;
    // The two upright wings, with the incised masks set back from the warning bands.
    for (let k = 0; k < 2; k++) face.course(l,r,R-1.28-k*1.85,1.85,2.59,-2.77,3,JADE,.77);
    face.course(l,r,R-1.05,.29,2.78,-2.79,4,OCHRE,.67);
    face.course(l,r,R-.5,.63,2.91,-2.9,4,WAVE,.83);
    face.course(l,r,-1.947,.523,2.935,-2.91,5,OCHRE,.82);
    for (const side of [-1,1]) {
      const x = centre+side*2.888;
      for (let k = 0; k < 4; k++) {
        face.course(x-.58,x+.58,3.16-1.28*k,1.28,2.947,-2.85,1,OCHRE,.65+.073*((k+side+1)%3));
      }
      face.course(x-.61,x+.61,3.22,.26,2.982,-2.86,1,SLAB,.87);
      face.course(x-.616,x+.616,-1.66,.315,2.976,-2.86,1,SLAB,.74);
    }
    carvings.front(centre,.611,2.891,4.661,5.17,IDOL,.88,.586);
    face.course(l,r,R-.042,.538,2.985,-2.92,3,JADE,.79);
    cap.course(l,r,R,.126,3,-3,3,SLAB,1,.034);
    // The same one-metre end stop as the collision wall.
    const kerb = s*(END-.25);
    cap.course(kerb-.25,kerb+.25,R+.875,.875,2.986,-3,1,JADE,.863);
    cap.course(kerb-.25,kerb+.25,R+1,.137,3,-3,1,SLAB,.96);
    // A limestone riding surface and two concentric borders. Texture coordinates follow
    // distance along the arc so neither the vertical ends nor the bottom smear.
    const curve = (a: number, out: number, z: number): Point =>
      [s*(F+(R+out)*Math.sin(a)), R-(R+out)*Math.cos(a), z];
    const divisions = 48;
    for (let i=0; i<divisions; i++) {
      const a = i/divisions*Math.PI*.5, b = (i+1)/divisions*Math.PI*.5;
      const start = (i%12)/12, end = start+1/12, col = Math.floor(i/12);
      const strip = (batch: Masonry, offset: number, z: number, out: number, front: number, tile: number, gain: number): void =>
        batch.panel(curve(a, out,front),curve(b,out,front),curve(b,offset,z),curve(a,offset,z),
          tile,gain,1,start,end,col);
      strip(cap,0,-3,0,2.962,SLAB,.93);
      strip(face,0,2.962,.075,3,SLAB,1.25);
      strip(face,.075,3,.226,3,SLAB,.93);
      strip(face,.226,3,.526,2.95,JADE,.81);
      strip(face,.526,2.95,.714,2.89,OCHRE,.93);
      const x0 = curve(a,.653,2.63)[0], x1 = curve(b,.653,2.63)[0];
      face.panel([x0,-2.213,2.63],[x1,-2.213,2.63],curve(b,.653,2.63),curve(a,.653,2.63),JADE,.606,.563,start,end,col);
    }
    const edge = (x: number) => s*x;
    for (let k=0; k<3; k++) {
      const x = edge(1.125 + (LIP-1.125)*(k+.5)/3);
      face.front(x,-1.55,2.809,(LIP-1.125)/3,1.79,WAVE,.77,.72);
    }
    // The thin stone backing of the bowl is also visible from the far lip.
    face.panel([s*LIP,-2.733,-2.88],[s*END,-2.733,-2.88],[s*END,R,-2.88],[s*LIP,R,-2.88],OCHRE,.49);
  }
  cap.course(-F,F,0,.226,3,-3,3,SLAB,.96);
  face.front(0,-.379,2.976,F*2,.313,JADE,.91);
  face.front(0,-.61,2.97,F*2,.181,OCHRE,.98);
  carvings.front(0,-1.638,2.992,2.292,2.25,SUN,1.097,.79);
}

function fulcrum(stone: Masonry, carving: Masonry): void {
  // The wedge is seated on the same pivot, so the cap rocks free of the column.
  for (const sign of [-1,1]) {
    const x = [3.381*sign,.42*sign];
    stone.panel([x[0],-5.4,1.931],[x[0],-5.4,-1.931],[x[1],-3,-.451],[x[1],-3,.451],JADE,.47);
    stone.panel([-3.381,-5.4,sign*1.931],[3.381,-5.4,sign*1.931],[.42,-3,sign*.451],[-.42,-3,sign*.451],OCHRE,.669);
  }
  stone.course(-3.6,3.6,-5.392,.389,2.851,-2.851,4,SLAB,.93);
  stone.course(-3.3,3.3,-5.761,.92,2.61,-2.61,3,WAVE,.81);
  for (let k = 0; k < 8; k++) {
    const y=-6.683-k*3.42;
    stone.course(-2.72,2.72,y,3.42,2.27,-2.3,3,JADE,.67);
    if (!(k%2)) carving.front(0,y-1.74,2.358,3.15,3.15,SUN,.8,.75);
    stone.course(-2.971,2.971,y,.4,2.47,-2.47,4,OCHRE,.84);
  }
}

export async function islandTexture(file: string): Promise<THREE.Texture> {
  const map = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}enemies/monkey-luke/${file}.webp`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export class LukeStage {
  readonly ready: Promise<void>;
  private readonly meshes: THREE.Mesh[] = [];
  private readonly maps: THREE.Texture[] = [];
  // Two warnings can be active at once, one on each deck.
  readonly warnings = [new THREE.Vector3(),new THREE.Vector3()];
  private readonly moisture = { value: new THREE.Vector3() };
  private moss?: THREE.Texture;
  private readonly foot = { value: new THREE.Vector3(0,-100,0) };
  private readonly slime = { value: Array.from({length: 4}, () => new THREE.Vector3(0,-100,0)) };
  private readonly rim = new THREE.DirectionalLight(0xc9f5ff, 10.76);
  private readonly bounce = new THREE.SpotLight(0x73deff, 0, 7.12, .436, .74);
  private dead = false;

  constructor(stage: THREE.Group, pillar: THREE.Group, shelf: THREE.Group, landing: { half: number; top: number },
    private readonly hands: TitanRig['palmShadows']) {
    if (typeof WebGL2RenderingContext === 'undefined') { this.ready = Promise.resolve(); return; }
    // A narrow, cool rim on the rider's right shoulder opposite the warm
    // sun. Set almost level to keep the pale limestone out of the light.
    this.rim.position.set(3.91,.52,-9);
    stage.add(this.rim, this.rim.target, this.bounce, this.bounce.target);
    this.ready = Promise.all(['masonry','reliefs','moss'].map(islandTexture)).then(([tiles, reliefs, moss]) => {
      if (this.dead) { tiles.dispose(); reliefs.dispose(); moss.dispose(); return; }
      this.maps.push(tiles,reliefs,moss);
      moss.wrapS = moss.wrapT = THREE.MirroredRepeatWrapping;
      this.moss = moss;
      const stone = new Masonry(), top = new Masonry(), carving = new Masonry(true);
      halfpipe(stone,top,carving);
      this.add(stage,stone,tiles,'Sun temple · stonework');
      this.add(stage,top,tiles,'Sun temple · ride','ride');
      this.add(stage,carving,reliefs,'Sun temple · guardians');
      const column = new Masonry(), faces = new Masonry(true);
      fulcrum(column,faces);
      this.add(pillar,column,tiles,'Pivot','base');
      this.add(pillar,faces,reliefs,'Column · inlays','base');
      const terrace = new Masonry();
      terrace.course(-landing.half,landing.half,landing.top-.022,.643,10.5,-10.5,16,SLAB,.844);
      terrace.course(-landing.half,landing.half,landing.top-.67,1.76,10.32,-10.32,12,WAVE,.69);
      terrace.course(-landing.half,landing.half,landing.top-2.43,3.81,10.1,-10.1,9,JADE,.611);
      this.add(shelf,terrace,tiles,'Temple dock','dock');
    });
  }

  wet(slick: boolean, time: number): void {
    this.moisture.value.set(slick ? 1 : 0, time, Math.abs(this.hands.press));
  }

  contact(rider?: THREE.Vector3, head?: THREE.Vector3, feet?: readonly THREE.Vector3[], closeUp = 0): void {
    // As the rider flies out of the stage light the hard rim breaks
    // up across individual facets of the skull. Let it fall away
    // smoothly and restore it behind the sliding gloves.
    this.rim.intensity = 10.76-9.43*closeUp;
    for (let i=0; i<this.slime.value.length; i++) {
      const foot = this.slime.value[i];
      if (feet?.[i]) foot.copy(feet[i]);
      else foot.y = -100;
    }
    if (rider) {
      this.foot.value.copy(rider);
      this.lightRider(head);
    } else {
      this.bounce.intensity = 0;
      this.foot.value.set(0,-100,0);
    }
  }

  /** Move a little lagoon light onto the jersey as the shot widens.
   * Start at the same point on every draw, even during a held frame. */
  lightRider(head?: THREE.Vector3, small = 0): void {
    const rider = this.foot.value;
    const centre = this.bounce.target.position.set(0,1.65,0).add(rider);
    if (head) centre.lerp(head,.884);
    centre.lerp(rider,.298*small);
    this.bounce.intensity = 637-286*small;
    this.bounce.position.set(-3-.328*small,1.05-.826*small,-1.81+2.958*small).add(centre);
  }

  private add(root: THREE.Group, batch: Masonry, map: THREE.Texture, name: string, surface?: 'ride' | 'dock' | 'base'): void {
    const options = { map, vertexColors: true, side: THREE.DoubleSide };
    const lit = surface === 'ride' || surface === 'dock';
    const material = lit ? new THREE.MeshStandardMaterial({ ...options, color: 0xe9e7e5, roughness: .93 }) :
      new THREE.MeshBasicMaterial(options);
    if (!surface || surface === 'ride') {
      // Follow the fingers around the coping onto the front relief, where
      // the shadow of the curled hand breaks into separate tapered strokes.
      material.onBeforeCompile = shader => {
        shader.uniforms.moss = { value: this.moss };
        shader.uniforms.moisture = this.moisture;
        shader.uniforms.warnings = { value: this.warnings };
        shader.uniforms.foot = this.foot;
        shader.uniforms.slime = this.slime;
        shader.uniforms.west = { value: this.hands.r };
        shader.uniforms.east = { value: this.hands.l };
        shader.uniforms.pads = { value: this.hands.fingers };
        shader.vertexShader = 'varying vec3 deckPoint;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\n deckPoint = position;');
        shader.fragmentShader = /* glsl */`
          varying vec3 deckPoint;
          uniform vec3 foot, west, east, pads[30], slime[4];
          uniform sampler2D moss;
          uniform vec3 moisture, warnings[2];
          float reflectedRed(vec3 zone) {
            float inset = min(deckPoint.x-zone.x,zone.y-deckPoint.x);
            return zone.z*smoothstep(-.33,.15,inset);
          }
          // Unroll the coping and continue the moss around its front edge.
          // Distance along the riding arc stays uniform even at the vertical.
          float overgrowth(inout vec3 stone, out float alarm) {
            vec3 p = deckPoint;
            float d = abs(p.x), flatEnd = ${F.toFixed(2)}, lip = ${LIP.toFixed(2)}, r = ${R.toFixed(2)};
            vec2 arm = vec2(max(0.,d-flatEnd),max(.001,r-p.y));
            float along = min(d,flatEnd)+r*atan(arm.x,arm.y)+max(0.,d-lip);
            float drop = d < lip ? length(arm)-r : r-p.y;
            // The blocks supporting each end finish behind the riding cap.
            float apron = smoothstep(2.66,2.939,p.z);
            float face = max(.0,drop)*apron;
            // Turn the moss up the raised end stops. A deck projection
            // alone stretches one row of texels up each vertical face.
            float up = max(0.,p.y-r);
            vec2 uv = vec2((along+up*(1.-apron))*sign(p.x),p.z+face*.96+up*apron);
            float wet = moisture.x;
            vec2 bend = .136*sin(uv.yx*1.61+uv*.874)+.072*cos(uv*2.373-uv.yx);
            vec3 carpet = texture2D(moss,(uv+bend)*.217).rgb;
            vec3 bloom = texture2D(moss,uv*.088+vec2(.584,.391)).rgb;
            float clump = carpet.g*.82+bloom.g*.63;
            float edge = smoothstep(.51,2.372,abs(p.z));
            float density = clump+.291*edge+.183*wet+.207+.106*sin(uv.x*2.8+uv.y) + .097*sin(uv.x*1.3-.814*uv.y);
            float height = (.181+.73*clump+.113*wet) * mix(.11,1.,apron);
            float fringe = smoothstep(-.047,.062,height-drop);
            float growth = smoothstep(.518,.829,density)*fringe;
            float crest = clamp(.233+.68*clump+.114*wet,.288,.825);
            growth *= 1.-smoothstep(crest-.134,crest+.039,up);
            float ridge = smoothstep(.105,.55,carpet.g);
            vec3 leaves = carpet*vec3(.535,.711,.608)+vec3(.008,.016,.023);
            leaves = mix(leaves,leaves*vec3(.71,.851,1.13),wet);
            leaves *= .571+.421*ridge+.141*edge;
            leaves *= mix(vec3(1.),vec3(.39,.5,.438),smoothstep(.067,.51,face));
            // The water catches a broken strip of reflected sky. Warm dry
            // lichen is confined to the banks, the slick track stays cool.
            float run = uv.y+.092*sin(uv.x*4.94+moisture.y*.77)+.037*sin(uv.x*11.4-1.13*moisture.y);
            float streak = abs(sin(run*6.87+clump*2.37));
            float shine = (1.-smoothstep(.022,.379,streak))*smoothstep(.315,.58,bloom.g+.202*carpet.g);
            leaves += wet*(1.-smoothstep(.02,.218,face+up))*vec3(.171,.302,.353)*(.084+.76*shine);
            // Restrain the strong side sunlight on the near-vertical arc.
            float upright = smoothstep(.56,.96,arm.x/r)*step(d,lip);
            leaves *= 1.-upright*mix(.39,.61,step(p.x,0.));
            stone *= 1.-.42*fringe*smoothstep(.261,.617,density)*(1.-growth);
            stone = mix(stone,leaves,growth);
            float light = max(reflectedRed(warnings[0]),reflectedRed(warnings[1]));
            alarm = light*(1.-smoothstep(.08,.41,abs(drop)))*(.83+.32*clump+.36*shine);
            stone *= 1.-vec3(.13,.87,.82)*min(1.,1.86*alarm);
            return wet*growth;
          }
          float shadePalm(vec3 hand) {
            vec3 d = hand - deckPoint;
            d.xz += vec2(.33,-.21)*max(0.,d.y-1.);
            return (1.-smoothstep(2.6,6.16,length(d*vec3(.98,.81,1.03))))*smoothstep(-2.8,.2,d.y);
          }
          float shadePad(vec3 a, vec3 b, float radius) {
            vec3 ab = b-a;
            vec3 d = a-deckPoint;
            vec3 closest = d-ab*clamp(dot(d,ab)/max(.001,dot(ab,ab)),0.,1.);
            float gap = max(0.,length(closest)-radius);
            float contact = (1.-smoothstep(2.1,5.,gap))/(1.+.49*gap*gap);
            // The closest point in sunlight can be several metres along
            // the finger from the one closest to the carved stone.
            vec3 sun = normalize(vec3(-.56,.71,.421));
            vec3 projected = ab-sun*dot(sun,ab);
            d -= ab*clamp(dot(d,projected)/max(.001,dot(projected,projected)),0.,1.);
            float reach = max(.0,dot(sun,d));
            float penumbra = length(d-sun*reach);
            float shadow = (1.-smoothstep(.49*radius,radius+.623+.31*reach,penumbra))
                           * (1.-smoothstep(1.86,7.3,reach));
            return max(contact,.79*shadow);
          }
          float fingers(int first) {
            float shade = 0.;
            for (int i = 0; i < 5; i++) {
              int k = first + 3*i;
              float r = i == 0 ? 1.13 : i == 4 ? .839 : .996;
              shade = max(shade,shadePad(pads[k],pads[k+1],r));
              shade = max(shade,shadePad(pads[k+1],pads[k+2],.78*r));
            }
            return shade;
          }
        ` + shader.fragmentShader.replace('#include <color_fragment>', /* glsl */`
          #include <color_fragment>
          float alarm;
          float damp = overgrowth(diffuseColor.rgb,alarm);
          vec3 offset = foot - deckPoint;
          float shade = .84*max(shadePalm(west),shadePalm(east));
          if (abs(deckPoint.x-east.x)<16.) shade = max(shade,fingers(0));
          if (abs(deckPoint.x-west.x)<16.) shade = max(shade,fingers(15));
          vec3 fist = deckPoint*vec3(.278,1.51,.419);
          float pressed = (1.-smoothstep(.68,1.23,length(fist)))*moisture.z;
          shade = max(shade,pressed);
          float shoe = 1.-smoothstep(.23,1.33,length(offset*vec3(.87,1.23,1.86)));
          float bounce = 1.-smoothstep(.26,2.1,length(offset*vec3(.94,.72,1.02)));
          float jelly = 0.;
          for (int i=0; i<4; ++i) {
            vec3 d = (slime[i]-deckPoint)*vec3(.936,1.16,1.33);
            jelly = max(jelly,1.-smoothstep(.186,.971,length(d)));
          }
          diffuseColor.rgb *= mix(vec3(1.),vec3(.213,.336,.317),jelly);
          diffuseColor.rgb *= (1.-.63*shoe-.19*bounce)*mix(vec3(1.),vec3(.178,.237,.359),shade)*(1.-.51*pressed);
        `).replace('#include <roughnessmap_fragment>', `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor,.485,damp);
        `).replace('#include <lights_fragment_end>', `
          #include <lights_fragment_end>
          // The steep left arc catches the skater's blue rim light at
          // grazing incidence. Roll its reflection off into wet glints.
          vec3 spec = reflectedLight.directSpecular;
          float peak = max(spec.r,max(spec.b,spec.g));
          reflectedLight.directSpecular = spec/(1.+7.6*peak);
          vec3 direct = reflectedLight.directDiffuse;
          float brightest = max(direct.r,max(direct.b,direct.g));
          reflectedLight.directDiffuse /= 1.+.95*max(0.,brightest-.55);
        `).replace('#include <opaque_fragment>', `
          // The wet highlight picks up the same scarlet as the strip,
          // even on the sunlit bank where the moss reflects yellow.
          outgoingLight.gb *= 1.-vec2(.904,.56)*min(1.,2.54*alarm);
          outgoingLight += vec3(1.16,.002,.048)*alarm;
          #include <opaque_fragment>
        `);
      };
    }
    // A high-water stain follows the stone when the pillar topples.
    // Both it and the dock darken just below the ochre trim. Project
    // the moving slab onto the landing using its displayed coordinates.
    if (surface === 'base' || surface === 'dock') {
      material.onBeforeCompile = shader => {
        shader.uniforms.dock = { value: surface === 'dock' };
        const varyings = 'varying vec3 masonry, platform;\n';
        shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */`
          #include <begin_vertex>
          masonry = position;
          platform = (modelMatrix * vec4(position,1.)).xyz;
        `);
        shader.fragmentShader = 'uniform bool dock;\n' + varyings +
          shader.fragmentShader.replace('#include <color_fragment>', /* glsl */`
            #include <color_fragment>
            float stripe = masonry.x + .64*masonry.z;
            float run = .49*sin(2.7*stripe+sin(1.23*stripe)) + .33*sin(7.2*stripe) + .18*sin(18.7*stripe);
            float water = masonry.y - ${SEA.toFixed(1)} + .279*run;
            float tide = 1.-smoothstep(.24,1.54,water);
            float algae = (1.-smoothstep(.087,.48,abs(water-.81)))*smoothstep(.26,.73,run);
            diffuseColor.rgb *= mix(vec3(1.),vec3(.195,.326,.46),tide);
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.041,.091,.014),.67*algae);
            if (dock) {
              vec2 xz = vec2(abs(masonry.x),masonry.z);
              float green = length((xz-vec2(18.8,4.81))*vec2(.76,1.));
              float pier = length(xz-vec2(18.34,-6.72));
              float edge = 1.-smoothstep(.43,3.74,min(green,pier-.77));
              vec3 d = vec3(max(abs(platform.x)-${END.toFixed(1)},0.),platform.y+${K.toFixed(2)},max(abs(platform.z)-2.872,0.));
              float shade = 1.-smoothstep(.021,1.49,length(d));
              diffuseColor.rgb *= mix(vec3(1.),vec3(.26,.214,.274),max(shade,edge));
            }
          `);
      };
    }
    const mesh = new THREE.Mesh(batch.geometry(), material);
    mesh.name = name;
    mesh.receiveShadow = lit;
    mesh.userData.castShadow = false;
    root.add(mesh);
    this.meshes.push(mesh);
  }

  dispose(): void {
    this.dead = true;
    for (const mesh of this.meshes) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    for (const map of this.maps) map.dispose();
  }
}
