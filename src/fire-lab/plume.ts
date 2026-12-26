import type {FireArrangement} from './exhibits';

// Coordinates are fractions of the local burner length. A wick releases a
// core and five edge samples at 20 Hz. The basin has eleven separate inlets
// and a shorter residence time. Both fit the same WebGL uniform budget.
export const PARCELS=132;
export const GROUP=6;
const HZ=60, RELEASE_STEP=3, RELEASE_KEY=257;

// Velocities are burner lengths/s. The two gains weight the radial and axial
// contributions from the shear layer. A jet expands away from the nozzle.
// meanPower is the time average of ∑ heat·radius² used for light exposure.
const wick={
  acceleration:.556,launchSq:.236,entrainment:.428,lateral:.905,axial:.445,
  peakTime:.22,heatGain:.94,quenchHeight:.886,meanPower:.1804,
};
const broad={
  acceleration:.774,launchSq:.236,entrainment:.32,lateral:.583,axial:.445,
  peakTime:.171,heatGain:1.12,quenchHeight:1.008,meanPower:.2007,
};
const jet={
  acceleration:.23,launchSq:.482,entrainment:-.34,lateral:.815,axial:.49,
  peakTime:.182,heatGain:1.19,quenchHeight:.935,meanPower:.1901,
};
const basin={
  acceleration:2,launchSq:.063,entrainment:.294,lateral:.693,axial:.622,
  peakTime:.172,heatGain:.917,quenchHeight:.657,meanPower:.0839,
};

// X, Z, support radius, mean burn time (s). The outer coals burn out first.
export const COALS=[
  [-.093,.025,.094,.467],[-.071,-.063,.085,.438],[-.004,.116,.066,.414],
  [-.148,-.087,.067,.382],[.043,.016,.072,.452],[.108,-.163,.064,.366],
  [-.258,.076,.062,.304],[-.222,-.137,.064,.278],[.154,.159,.057,.259],
  [.318,-.056,.052,.218],[.205,.204,.048,.235],
] as const;

// Key the forcing to release numbers, including releases before time zero.
// A seek can then reconstruct just the parcels still alive at the new time.
function random(n:number){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/2147483648-1;
}
function clamp(x:number){return Math.max(0,Math.min(1,x));}
function smooth(x:number){
  const t=clamp(x);
  return t*t*(3-2*t);
}
function pair(x:number,y:number){
  return ((clamp(x)*65535+.5)|0)|((clamp(y)*65535+.5)<<16);
}
function axis(x:number,y:number,z:number){
  return Math.round(512+511*x)|(Math.round(512+511*y)<<10)|(Math.round(512+511*z)<<20);
}

/** A finite-memory Lagrangian flow model. Only floating point state advances
 * through the solver. Quantisation is confined to the renderer's input. */
export class Plume {
  readonly packed=new Uint32Array(PARCELS*4);
  readonly bounds=new Float32Array(PARCELS/GROUP*4);
  readonly lower=new Float32Array(3);
  readonly upper=new Float32Array(3);
  readonly contact?:Float32Array;
  readonly footprint?:{x:number;z:number;power:number};
  light=1;

  private readonly position=new Float32Array(PARCELS*3);
  private readonly velocity=new Float32Array(PARCELS*3);
  private readonly previous=new Float32Array(PARCELS*3);
  private readonly drift=new Float32Array(PARCELS*2);
  private readonly age=new Uint8Array(PARCELS);
  private readonly size=new Float32Array(PARCELS);
  private readonly mass=new Float32Array(PARCELS);
  private readonly heat=new Float32Array(PARCELS);
  private readonly lifetime=new Float32Array(PARCELS);
  private readonly support=new Float32Array(PARCELS*4);
  private readonly vortices=new Float32Array(24*8);
  private readonly bed:boolean;
  private readonly broad:boolean;
  private readonly flow:typeof wick;
  private readonly width:number;
  private readonly window:number;
  private last=NaN;
  private time=NaN;
  private count=0;

  constructor(private readonly seed:number,private readonly kind:FireArrangement){
    this.bed=kind==='bonfire';
    this.broad=kind==='wall'||kind==='embers';
    this.flow=this.bed ? basin : this.broad ? broad : kind==='jet' ? jet : wick;
    this.width=this.bed ? COALS.length : GROUP;
    this.window=PARCELS/this.width*RELEASE_STEP;
    if(this.bed){
      const contact=this.contact=new Float32Array(COALS.length*4);
      COALS.forEach(([x,z,size],i)=>contact.set([x,z,.64/(size*size+.0025),0],i*4));
    }else if(this.broad||kind==='vortex')this.footprint={x:0,z:0,power:0};
  }

  // Two shedding scales at the fuel/air interface. The prescribed trajectories
  // rise more slowly than the centreline, so hot gas overtakes the rolls.
  // A core spreads as a² = a₀² + 4νt. 3√3/2 normalises the peak speed of
  // r/(r²+a²)^(3/2) before the finite-range taper.
  private shed(time:number,hz:number,size:number,speed:number,period:number){
    const k=Math.floor(time*hz),offset=this.seed*1134097+hz*5731;
    const v=this.vortices;
    for(let j=0;j<=period;j++){
      const n=(k-j)*27+offset;
      const age=time-(k-j)/hz;
      const angle=random(n)*Math.PI;
      const c=Math.cos(angle),s=Math.sin(angle);
      const radius=(.13+.059*random(n+1))*(this.bed?1.5:1);
      const rise=this.bed ? .44+1.13*age : .5+.19*age;
      const core=size*(1+.25*random(n+3));
      const fade=smooth(age*.75*hz)*smooth(period-age*hz);
      const sign=random(n+8)>(size>.06 ? -.32 : 0)?1:-1;
      const gamma=2.598*core*core*speed*fade*(.77+.49*random(n+4))*sign;
      // Centre, softened radius squared, circulation vector, cutoff squared.
      const i=this.count;
      v[i]=c*radius+.075*age*random(n+5);
      v[i+1]=rise*age+.066*random(n+2);
      v[i+2]=s*radius+.075*age*random(n+6);
      v[i+3]=core*core+.0019*age;
      v[i+4]=s*gamma;
      v[i+5]=random(n+7)*gamma*.54;
      v[i+6]=-c*gamma;
      v[i+7]=core*core*25;
      this.count+=8;
    }
  }

  private sampleVelocity(i:number){
    const j=3*i,p=this.position;
    const x=p[j],y=p[j+1],z=p[j+2],h=Math.max(0,y);
    // u du/dy = a for buoyant rise. Above the region where the basin
    // inlets merge, the luminous tips also stretch in an axial strain
    // field. Add that term in squared speed, capping it at extinction.
    // Only the buoyant part drives radial entrainment.
    const flow=this.flow;
    const tip=this.bed ? 10*Math.max(0,Math.min(h,flow.quenchHeight)-.292) : 0;
    const lift=Math.sqrt(flow.launchSq+2*flow.acceleration*h+tip*tip);
    const entrain=flow.entrainment*flow.acceleration/lift;
    let u=0,w=0,b=0;
    const v=this.vortices;
    for(let k=0;k<this.count;k+=8){
      const rx=x-v[k],ry=y-v[k+1],rz=z-v[k+2];
      const r2=rx*rx+ry*ry+rz*rz;
      if(r2>=v[k+7])continue;
      // Regularised Biot–Savart velocity, Γ × r / (r² + a²)^(3/2).
      const d=r2+v[k+3],f=(1-r2/v[k+7])/(d*Math.sqrt(d));
      u+=f*(v[k+5]*rz-v[k+6]*ry);
      b+=f*(v[k+6]*rx-v[k+4]*rz);
      w+=f*(v[k+4]*ry-v[k+5]*rx);
    }
    // The fuel-rich centre leaves a wick in a coherent stream. It only
    // feels the full shear once the rolls have penetrated to its axis.
    const turbulence=this.bed||flow===jet ? 1
      : i%this.width===0 ? .265+.735*smooth(h/.36) : 1.04;
    u=u*turbulence-x*entrain;
    w=w*turbulence-z*entrain;
    b*=turbulence;
    // For the trap local Y points out of the nozzle, -X is world up.
    this.velocity[j]=flow.lateral*u-(flow===jet ? .406*h : 0)+this.drift[2*i];
    this.velocity[j+1]=lift+b*flow.axial;
    this.velocity[j+2]=flow.lateral*w+this.drift[2*i+1];
  }

  private release(step:number){
    const batch=Math.floor(step/RELEASE_STEP),rows=PARCELS/this.width;
    const row=((batch%rows)+rows)%rows;
    const n=this.seed*14897+batch*RELEASE_KEY,t=step/HZ,phase=this.seed*2.43;
    // Adjacent releases share a little pressure history. Re-sampling three
    // keyed pulses gives the same result after a seek as during playback.
    const pressure=.78*random(n+2)+.58*random(n+2-RELEASE_KEY)+.36*random(n+2-2*RELEASE_KEY);
    const shake=this.broad ? .655 : 1;
    const x=shake*(.025*Math.sin(6.4*t+phase)+.027*Math.cos(15.8*t-2*phase));
    const z=shake*(.028*Math.cos(8.4*t-phase)+.022*Math.sin(13.8*t+phase));
    // Stagger the eleven independent inlets over three ticks. Releasing
    // them together would impose a 20 Hz pulse on the entire bowl.
    const first=this.bed ? step-batch*RELEASE_STEP : 0;
    const stride=this.bed ? RELEASE_STEP : 1;
    for(let lane=first;lane<this.width;lane+=stride){
      // Group by coal in the basin and by release in a single column.
      const i=this.bed?lane*rows+row:row*this.width+lane;
      const j=3*i,r=n+lane*17+9;
      this.age[i]=0;
      if(this.bed){
        const [cx,cz,size,life]=COALS[lane];
        this.position[j]=cx+.014*random(r);
        this.position[j+1]=.065+.014*random(r+1);
        this.position[j+2]=cz+.014*random(r+2);
        this.size[i]=size*(.892+.065*random(r+3));
        this.mass[i]=.93+.38*random(r+4);
        this.heat[i]=this.flow.heatGain*Math.min(1,(size/.086)**2)*(1+.19*random(r+5));
        this.lifetime[i]=life+.058*random(r+6)-.009;
        this.drift[2*i]=.055*random(r+7)+.08;
        this.drift[2*i+1]=.062*random(r+8);
      }else{
        const core=lane===0;
        const angle=lane*2*Math.PI/(this.width-1)+random(n+3)*.87;
        const radius=core ? 0 : .085+.013*random(r)+.012*pressure;
        const size=(core ? .132 : .074)+(this.broad ? .009 : 0);
        this.position[j]=x+radius*Math.cos(angle);
        this.position[j+1]=-.026+.008*random(r+1);
        this.position[j+2]=z+radius*Math.sin(angle);
        this.size[i]=size*(1+(core ? .023 : .11)*pressure+(core ? .066 : .11)*random(r+2));
        this.mass[i]=(core ? 1.03 : .76)*(.96+.23*random(r+3));
        // Return each small fuel fluctuation three releases later. At
        // fixed flux, radiant power grows with the reacting perimeter,
        // so peak intensity per projected area scales as inverse radius.
        const flux=1+.116*(random(r+4)-random(r+4-3*RELEASE_KEY));
        this.heat[i]=(core ? 1.207 : .134)*flux*(size/this.size[i])*this.flow.heatGain;
        this.lifetime[i]=(core ? 1.033 : .973)+.033*random(r+5)+.028*pressure+(this.broad ? .07 : 0);
        this.drift[2*i]=.032*random(r+6);
        this.drift[2*i+1]=.032*random(r+7);
      }
    }
  }

  private tick(step:number){
    this.count=0;
    const t=step/HZ;
    if(this.bed){
      this.shed(t,13,.065,.58,9);
      this.shed(t,22,.044,.65,13);
    }else{
      this.shed(t,6,.085,.441,9);
      this.shed(t,11,.047,.607,13);
    }
    if(this.bed||step%RELEASE_STEP===0)this.release(step);
    const {position,velocity,previous,age}=this;
    for(let i=0;i<PARCELS;i++){
      if(age[i]>=this.window)continue;
      // Adams–Bashforth with an Euler start. The last two velocity samples
      // also give a continuous trajectory for frames between solver ticks.
      const first=age[i]===0;
      if(!first)for(let j=3*i;j<3*i+3;j++){
        position[j]+=(1.5*velocity[j]-.5*previous[j])/HZ;
        previous[j]=velocity[j];
      }
      this.sampleVelocity(i);
      if(first)for(let j=3*i;j<3*i+3;j++)previous[j]=velocity[j];
      age[i]++;
    }
  }

  private pack(f:number){
    const {support,packed,position,velocity,previous,contact,footprint}=this;
    if(contact)for(let i=3;i<contact.length;i+=4)contact[i]=0;
    let luminosity=0,flux=0,momentX=0,momentZ=0;
    for(let i=0;i<PARCELS;i++){
      const j=i*3,k=i*4;
      const age=(this.age[i]-1+f)/HZ;
      for(let n=0;n<3;n++){
        const v=velocity[j+n];
        support[k+n]=position[j+n]+f/HZ*(v+.5*f*(v-previous[j+n]));
      }
      const y=support[k+1];
      const remaining=Math.min(this.window/HZ,this.lifetime[i])-age;
      const fuel=smooth(remaining/(this.bed ? .105 : .255))*smooth((this.flow.quenchHeight-y)/.185);
      const burn=this.bed ? .532*smooth((y-.133)/.45)
        : this.broad ? .404*smooth((y-.28)/.77) : .411*smooth((y-.195)/.659);
      const r=this.size[i]*(1-burn)*(.8+.2*fuel);
      const soot=this.mass[i]*smooth(age/(this.bed ? .067 : .069))*fuel;
      // Normalised impulse response of successive first-order stages
      // (mixing, burning, cooling). The slow bed has an extra heating stage.
      const s=age/this.flow.peakTime,q=s*Math.exp(1-s);
      const heat=this.heat[i]*q*q*(this.bed ? q : 1)*fuel;
      // The input heat is a peak column intensity. Its projected integral
      // scales with area and is independent of elongation and camera angle.
      luminosity+=heat*r*r;
      if(contact)contact[Math.floor(i/(PARCELS/COALS.length))*4+3]+=.225*heat+.082*soot;

      // Prolate kernels follow the flow. Reduce the two transverse lengths
      // to conserve volume, and renormalise the projected column density.
      const u=previous[j]+f*(velocity[j]-previous[j]);
      const v=previous[j+1]+f*(velocity[j+1]-previous[j+1]);
      const w=previous[j+2]+f*(velocity[j+2]-previous[j+2]);
      const speed=Math.sqrt(u*u+v*v+w*w);
      const stretch=this.bed ? 1.6+1.327*smooth((speed-.25)/1.13) : 1+.45*smooth((speed-.47)/.73);
      const eccentricity=Math.sqrt(1-1/(stretch*stretch))/Math.max(.01,speed);
      const scale=1/Math.cbrt(stretch),radius=r*scale;
      if(this.kind==='vortex'){
        const distance=.297-.21*y;
        support[k]+=distance*Math.cos(3*y);
        support[k+2]+=distance*Math.sin(3*y);
      }
      if(footprint&&y<.215){
        // Project the near-surface heat back onto the solid fuel.
        const power=(1-y/.215)*heat*r*r;
        flux+=power;
        momentX+=power*support[k];
        momentZ+=power*support[k+2];
      }
      // A single uvec4 per parcel keeps the entire simulation below WebGL2's
      // minimum fragment uniform limit. The axis carries its eccentricity.
      packed[k]=pair(.5+.5*support[k],.5+.5*support[k+2]);
      packed[k+1]=pair(.125+.5*y,4*radius);
      packed[k+2]=pair(soot*.25*scale,heat*.25*scale);
      packed[k+3]=axis(eccentricity*u,eccentricity*v,eccentricity*w);
      support[k+3]=radius*stretch;
    }
    if(footprint){
      footprint.x=momentX/Math.max(flux,1e-6);
      footprint.z=momentZ/Math.max(flux,1e-6);
      footprint.power=flux;
    }
    // Compress around the steady-state power to keep the authored exposure.
    const deviation=luminosity/this.flow.meanPower-1;
    this.light=1+.124*Math.tanh((this.bed ? 4.8 : 14)*deviation);
  }

  private fitBounds(){
    const {support:p,packed,bounds,lower,upper}=this;
    // Sum of absolute coefficients in each rotated component of stir()
    // is at most .059. Allow for the displacement gain in currents().
    const margin=this.bed ? .053 : this.broad ? .074 : .106;
    lower.fill(2);upper.fill(-2);
    for(let i=0;i<PARCELS;i+=GROUP){
      const first=i*4,end=first+4*GROUP;
      let lx=2,ly=2,lz=2,hx=-2,hy=-2,hz=-2;
      for(let j=first;j<end;j+=4){
        if(!packed[j+2])continue;
        const x=p[j],y=p[j+1],z=p[j+2];
        lx=Math.min(lx,x);ly=Math.min(ly,y);lz=Math.min(lz,z);
        hx=Math.max(hx,x);hy=Math.max(hy,y);hz=Math.max(hz,z);
      }
      const cx=(lx+hx)*.5,cy=(ly+hy)*.5,cz=(lz+hz)*.5;
      let distance=0;
      for(let j=first;j<end;j+=4){
        if(!packed[j+2])continue;
        const x=p[j]-cx,y=p[j+1]-cy,z=p[j+2]-cz;
        // Bound the quantised major axis, then pad the raster extent for
        // the short-wavelength displacement applied before intersection.
        const r=p[j+3]*1.025+.0001;
        distance=Math.max(distance,Math.sqrt(x*x+y*y+z*z)+r);
        for(let n=0;n<3;n++){
          lower[n]=Math.min(lower[n],p[j+n]-r-margin);
          upper[n]=Math.max(upper[n],p[j+n]+r+margin);
        }
      }
      const k=first/GROUP;
      bounds[k]=cx;bounds[k+1]=cy;bounds[k+2]=cz;bounds[k+3]=distance*distance;
    }
  }

  update(t:number){
    if(t===this.time)return;
    const clock=t*HZ,tick=Math.floor(clock);
    if(!Number.isSafeInteger(tick-this.window)||!Number.isSafeInteger(tick))return;
    this.time=t;
    // There is no pressure grid to warm up. Each parcel only sees the
    // prescribed vortices, so older releases cannot affect a live one.
    if(!Number.isFinite(this.last)||tick<this.last||tick-this.last>=this.window){
      this.age.fill(this.window);
      this.last=tick-this.window;
    }
    while(this.last<tick)this.tick(++this.last);
    this.pack(clock-tick);
    this.fitBounds();
  }
}
