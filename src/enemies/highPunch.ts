import { Matrix4, Vector3, type Bone, type Group } from 'three';
import { enemyElasticPulse, flex } from './elasticity';
import { ease } from './motion';
import type { EnemyAnimationFrame } from './types';

export const MELEE_WINDOW = { start:.055, end:.26 } as const;
export function isMeleeLive(state:string,time:number):boolean {
  return (state==='strike'||state==='swipe') && time>=MELEE_WINDOW.start && time<=MELEE_WINDOW.end;
}

type Side = 'Left'|'Right';

/** Sample the simulation's brace, strike and recovery clocks. The raised glove
 * is the actual attack socket, even while the body coils underneath it. */
export function createHighPunch(group:Group,j:Readonly<Record<string,Bone>>) {
  const toChest=new Matrix4(), wrist=new Vector3(), elbow=new Vector3();
  const {Pelvis,Spine,Chest,Neck}=j;
  let lift=0, drive=0, release=0, swing=0;

  function pose(f:EnemyAnimationFrame) {
    const t=f.stateTime, strike=f.state==='strike', recover=f.state==='recover';
    const settle=recover?t/Math.min(f.recovery??.84,.62):0;
    const load=f.state==='brace'?(f.warning??ease(t/.48)):strike||recover?1-ease(settle):0;
    lift=recover?load:load*(2-load);
    if(!lift)return;

    // Cock the elbow first. Uncoil into a short arc, then draw the glove
    // back at shoulder height before letting the arms drop in recovery.
    const {start,end}=MELEE_WINDOW;
    swing=f.state==='brace'?1-ease(t/.09):1;
    drive=strike?ease(t/(2*start))*(1-ease((t-end+.09)/.15)):0;
    release=strike?ease((t-end)/.08):recover?1:0;
    const rebound=enemyElasticPulse(settle,1);
    const pitch=(-.15+.26*release)*load+.32*drive;
    const twist=-.39*load*(1-release)+.84*drive;
    const stretch=flex.impulse[0]*(-.58*load+.96*drive+.52*rebound);
    Pelvis.position.y+=-.13*load+.10*drive+.055*rebound;
    Spine.scale.y+=stretch;
    Spine.scale.x-=.45*stretch;
    Spine.scale.z-=.45*stretch;
    Spine.rotation.x+=pitch;
    Chest.rotation.y+=twist;
    Neck.rotation.x-=pitch;
    Neck.rotation.y=Neck.rotation.y*(1-lift)-twist;

    Chest.updateWorldMatrix(true,false);
    toChest.copy(Chest.matrixWorld).invert().multiply(group.matrixWorld);
    elbow.set(-1,-1+(1.12-.65*release)*lift,-.35-.28*lift);
  }

  function arm(side:Side,target:Vector3):number {
    if(!lift)return 0;
    if(side==='Right'){
      const arc=4*drive*(1-drive);
      wrist.set(-.67+.75*drive+.07*release,1.64-.14*drive+.08*arc-.31*release,.37+1.12*drive+.10*release);
    }else{
      // The other glove tucks as the punching shoulder passes it.
      wrist.set(.5+.09*drive,1.29-.13*drive,.47-.31*drive);
    }
    // The wrist is kept upright by the two-link solve in chest space.
    // Undo the full posed transform and the glove's own bind offset.
    wrist.applyMatrix4(toChest).sub(j[side+'Hand'].position);
    target.z*=swing;
    target.lerp(wrist,lift);
    return lift;
  }

  return {pose,arm,pole:(side:Side)=>side==='Right'&&lift?elbow:undefined};
}
