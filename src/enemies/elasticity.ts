import { characterElasticityAmplitudes } from '../animation/elasticity';
import {ease as smooth} from './motion';
export const flex = {
  idle:characterElasticityAmplitudes('idle'),
  walk:characterElasticityAmplitudes('walk'),
  impulse:characterElasticityAmplitudes('jump'),
};
// Original tracked carrier. Each channel is a local deformation, in
// addition to its mechanism and contact constraints.
export const carrierElasticity = {
  idle:.7, walk:.9, anticipation:1, rebound:1.4, landing:1, defeat:1,
};
const keys:readonly (readonly [number,number])[]=[[0,0],[.24,-1],[.55,.55],[.78,-.15],[1,0]];
/** Finite compression, rebound and settle. Exactly zero at and past duration. */
export function enemyElasticPulse(time:number,duration:number):number {
  if(time<=0||time>=duration)return 0;
  const t=time/duration;
  for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){
    const a=keys[i-1],b=keys[i],u=smooth((t-a[0])/(b[0]-a[0]));
    return a[1]+(b[1]-a[1])*u;
  }
  return 0;
}
