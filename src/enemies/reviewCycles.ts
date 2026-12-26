import type {EnemyKind} from './types';
import {BULL} from './bull';
import {FIN, SHADE, IDOL} from './specialists';
import {BEATS} from './tactics';
import {TRIBAL_GUARDIAN} from './tribalGuardian';
import {SPINE_TURN,BALL_WAKE,BALL_BRAKE} from './board';

function segment(state:string,seconds:number,speed=0):Segment {
  return {state,frames:Math.round(seconds*60),speed};
}
const {snapper,ironback,burrower,hunter,mortar,diver,sweeper,pouncer}=BEATS;

/** Shared inspection fixtures; these are not gameplay AI. */
export interface Segment {state:string;frames:number;speed:number;}
export type BoardKey='angryball'|'grindosaurus';
export type ReviewKey=EnemyKind|'guardian'|BoardKey;
export const ENEMY_REVIEW_CYCLES:Record<ReviewKey,readonly Segment[]>={
  guardian:[segment('patrol',2,2.4),segment('turn',TRIBAL_GUARDIAN.turnSeconds)],
  grindosaurus:[segment('patrol',1,1.5),segment('turn',SPINE_TURN),segment('patrol',2,1.5),segment('turn',SPINE_TURN)],
  angryball:[segment('sleep',.6),segment('wake',BALL_WAKE),segment('roll',.6,7),segment('brake',BALL_BRAKE),
    {state:'roll',frames:35,speed:7},segment('wait',.58)],
  grunt:[segment('patrol',2.45,2.4),segment('clack',BEATS.clack,2.4)],
  spiker:[segment('patrol',2.33,2.2),segment('bristle',BEATS.bristle,2.2)],
  turtle:[segment('patrol',2.18,1.5),segment('peek',BEATS.peek,1.5)],
  charger:[{state:'patrol',frames:96,speed:1.1},{state:'telegraph',frames:Math.round(BULL.windupSeconds*60),speed:0},{state:'dash',frames:60,speed:8},{state:'recover',frames:66,speed:0}],
  hopper:[{state:'crouch',frames:27,speed:0},{state:'leap',frames:43,speed:3.4}],
  floater:[{state:'hover',frames:130,speed:3.2},segment('bank',.42),{state:'swoop',frames:48,speed:3.2}],
  sentry:[{state:'track',frames:78,speed:0},{state:'charge',frames:33,speed:0},{state:'fire',frames:9,speed:0},{state:'cooldown',frames:42,speed:0}],
  spinner:[{state:'out',frames:132,speed:0},{state:'in',frames:81,speed:0}],
  carrier:[{state:'patrol',frames:112,speed:2},{state:'turn',frames:28,speed:0},{state:'patrol',frames:56,speed:2},{state:'reel',frames:42,speed:5},{state:'patrol',frames:112,speed:2.7},{state:'turn',frames:28,speed:0},{state:'chase',frames:72,speed:4.8}],
  leaper:[{state:'under',frames:24,speed:0},{state:'spout',frames:28,speed:0},{state:'leap',frames:60,speed:6},{state:'under',frames:24,speed:0},{state:'spout',frames:28,speed:0},{state:'leap',frames:34,speed:6},{state:'bonk',frames:34,speed:0}],
  snapper:[segment('watch',1),segment('raise',snapper.raise),segment('snap',snapper.snap),segment('recover',snapper.recover)],
  ironback:[segment('patrol',2,1.6),segment('tuck',ironback.tuck)],
  burrower:[segment('buried',.32),segment('tremor',burrower.tremor),segment('erupt',burrower.erupt),
    segment('exposed',burrower.expose),segment('sink',burrower.sink)],
  hunter:[segment('watch',1),segment('notice',hunter.notice),segment('chase',1.3,3.6),
    segment('gather',hunter.gather),segment('swipe',hunter.swipe),segment('recover',hunter.recover),segment('return',1,2.2)],
  mortar:[segment('track',mortar.track),segment('charge',mortar.charge),segment('fire',.15),
    segment('flight',.85),segment('burst',mortar.blast),segment('cooldown',mortar.rest)],
  diver:[segment('perch',1),segment('lock',diver.lock),segment('drop',diver.drop),segment('impact',diver.impact),segment('lift',diver.lift)],
  sweeper:[segment('low',sweeper.cycle*.32,2.1),segment('rise',sweeper.cycle*.18),
    segment('high',sweeper.cycle*.32,2.1),segment('lower',sweeper.cycle*.18)],
  pouncer:[segment('watch',1),segment('crouch',pouncer.gather),segment('leap',pouncer.air,7.5),
    segment('impact',pouncer.impact),segment('recover',pouncer.rest)],
  skimmer:[segment('swim',1.8,2.5),segment('flare',FIN.warning),segment('rush',FIN.rush,7.1),segment('recover',FIN.recovery),segment('return',1.55,2.5)],
  shade:[segment('roost',1),segment('stir',SHADE.stir),segment('follow',1.56,5.5),segment('frozen',1.72),segment('return',.88,3.5)],
  keeper:[segment('watch',IDOL.acquire),segment('charge',IDOL.windup),segment('fire',IDOL.recoil),
    segment('flight',1.24),segment('stunned',IDOL.stun),segment('recover',IDOL.rest)],
  moa:[{state:'patrol',frames:180,speed:1.45},{state:'idle',frames:36,speed:0},{state:'squawk',frames:99,speed:0},{state:'windup',frames:38,speed:0},{state:'peck',frames:22,speed:0},{state:'recover',frames:54,speed:0}],
};
