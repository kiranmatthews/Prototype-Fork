import type { Enemy, Grindosaurus, Level } from '../level';
import type { LabLesson } from './types';
import { BOARD_OPPONENTS, ENEMY_ROSTER } from './catalog';
import { rigPortrait } from './portrait';
import { holdsBox } from './carrier';
import { droneActive } from './nest';
import { PULSE } from './pulse';
import { FUSE } from './fuse';
import { createEnemyVisual } from './runtime';
import { SPINE_RAIL } from './grindosaurus';

export type Opponent = Enemy | Grindosaurus;
type Wharf = Pick<Level,'enemies'|'grindosauri'|'projectiles'>;
const danger = new Set(['chase','swipe','strike','rush','wave','drop','flight','pass','cut','block','sealed','dive','fire','burst','pounce','close','closed','live','blast']);

type Shot=Level['projectiles'][number];
function showShot(shot:Shot,z:number,x:number):boolean{
  // Return trips and arcs have a destination worth seeing. A straight
  // volley stops owning the card once it has passed the player's body.
  if(shot.mode==='return'||shot.lob||shot.mode==='seeker')return true;
  const p=shot.mesh.position,v=shot.vel,dx=x-p.x,dz=z-p.z;
  return dx*dx+dz*dz<=1 || dx*v.x+dz*v.z>0;
}

export function closestShot(level:Pick<Level,'projectiles'>,enemy:Opponent|undefined,z:number,x:number){
  let best=Infinity,nearest:Shot|undefined;
  for(const shot of level.projectiles){
    if(shot.owner!==enemy||!showShot(shot,z,x))continue;
    const p=shot.mesh.position,d=(x-p.x)**2+(z-p.z)**2;
    if(d<best){best=d;nearest=shot;}
  }
  return nearest;
}

function threatening(e:Enemy){
  if(e.asleep||e.kind==='guard')return false;
  if((e.kind==='intercept'||e.kind==='sideswipe'||e.kind==='roadblock'||e.kind==='railRider')&&e.mind.spent)return false;
  if(e.kind==='jet')return e.mind.locked&&(e.state==='live'||e.state==='charge');
  if(e.kind==='antiAir')return e.state==='cut'||e.state==='lock';
  if(e.kind==='bounder'&&e.state==='vault')return true;
  return danger.has(e.state)||e.mind.warning>.02||e.mind.sweeping||
    !!e.attackBox&&!e.attackBox.isEmpty()||!e.mind.otherHand.isEmpty()||
    e.touchHurt&&e.kind==='intercept';
}

/** The wharf runs down -Z. A passing patrol shouldn't steal focus from an
 * imminent attack, or swap labels every frame when two lanes cross. */
export function wharfOpponent(level:Wharf,z:number,x=0,previous?:Opponent):Opponent|undefined {
  let best=Infinity, opponent:Opponent|undefined;
  function consider(enemy:Opponent,at:{x:number;z:number},threat=false,passing=false):void {
    const dz=z-at.z;
    if(dz < -(passing?6:enemy.kind==='grindosaurus'?4:2.8))return;
    const dx=Math.abs(x-at.x);
    let cost=Math.hypot(dx,dz)+Math.max(0,dx-1.7)*.7;
    if(dz<0)cost-=dz*1.5;
    if(threat)cost-=4;
    if(enemy===previous)cost-=1.5;
    if(cost<best){best=cost;opponent=enemy;}
  }
  for(const e of level.enemies){
    if(!e.alive&&!e.shell)continue;
    const hot=threatening(e);
    const at=e.group.position;
    // A patrol entering the player's path takes priority over a distant
    // wind-up. Use the live damage box, including for off-centre rigs.
    const body=e.mind.contactBox;
    if(e.alive&&!e.asleep&&e.touchHurt&&x>=body.min.x-.5&&x<=body.max.x+.5&&
       z>=body.min.z-.5&&z<=body.max.z+.5)consider(e,{x,z},true);
    const reach=e.kind==='pulse'&&(e.state==='brace'||e.state==='wave')?PULSE.radius:
      e.kind==='fuse'&&(e.state==='charge'||e.state==='burst')?FUSE.radius:0;
    if(reach&&(x-at.x)**2+(z-at.z)**2<=(reach+.5)**2)consider(e,at,true,true);
    // A distant wire charging behind the player cannot hit them. Follow
    // a mobile threat still giving chase or a shot crossing the camera.
    const chasing=e.state==='chase'||e.state==='rush'||e.state==='pass'||e.state==='swipe';
    consider(e,e.group.position,hot,chasing||!!e.omni&&hot);
    if(e.kind==='burst'&&hot&&e.omni&&z<at.z&&e.mind.locked){
      const to=e.mind.target, along=(z-at.z)/(to.z-at.z);
      if(along>0&&along<=1&&Math.abs(at.x+(to.x-at.x)*along-x)<1.8)consider(e,{x,z},true);
    }
    if(e.kind==='nest'&&droneActive(e.state))consider(e,e.mind.origin,true,true);
    if(e.kind==='mortar'&&(e.state==='flight'||e.state==='burst'))consider(e,e.mind.target,true);
  }
  for(const e of level.grindosauri)if(e.alive)consider(e,e.position);
  for(const shot of level.projectiles){
    if(shot.owner.alive&&showShot(shot,z,x))consider(shot.owner,shot.mesh.position,shot.mode!=='return',true);
  }
  return opponent;
}

const states:Record<string,string>={
  watch:'Watching',brace:'Winding up',gather:'Winding up',tuck:'Stopped',reel:'Off balance',
  charge:'Aiming',fire:'Firing',track:'Tracking',stagger:'Stunned',recover:'Recovering',cooldown:'Reloading',
  swim:'Circling',notice:'Alert',flank:'Flanking',pace:'Matching speed',coast:'Rolling out',
  sink:'Sinking',drop:'Falling',out:'Arms out',in:'Arms folded',lower:'Lowering',rise:'Rising',
  flare:'Taking aim',plant:'Landed',sprint:'Escaping',grounded:'Grounded',
};
/** The drawer retries the same encounter even when several lessons use
 * one rig. Classify a patrol by its home neighbours so pursuing, returning
 * or losing a teammate cannot change the selected start. */
export function wharfLesson(level:Wharf, enemy:Opponent):LabLesson {
  if(enemy.kind==='sentry'&&enemy.omni)return 'sentry360';
  if(enemy.kind==='burst'&&enemy.omni)return 'laser360';
  if(enemy.kind==='striker'&&enemy.homePosition&&level.enemies.some(other=>
    other!==enemy&&other.kind==='striker'&&other.homePosition&&
    other.homePosition.distanceToSquared(enemy.homePosition!)<100))return 'patrolGroup';
  return enemy.kind;
}

export function describeEncounter(e:Opponent|undefined,shot?:Shot,mounted=false){
  if(!e)return {name:'End of the wharf',action:'Route clear',moves:'Finish',hint:'Head through the gate or open the debug menu to practise another encounter.',hot:false};
  if(e.kind==='grindosaurus')return {name:BOARD_OPPONENTS.grindosaurus.name,action:e.state==='turn'?'Turning':'Patrol',
    moves:'Grind',hint:`Grind ${Math.round(e.requiredCoverage*100)}% of the spine. Stay clear of the body below the rail.`,hot:false};
  if(e.shell)return {name:'Mobile spring',action:'Spring ready',moves:'Bounce · Spin',hint:'Hold jump as you land for the high fruit. Spin again to launch the pad at the box.',hot:false};
  const {kind,state,mind:m}=e,role=ENEMY_ROSTER[kind];
  const hot=threatening(e)||!!shot&&shot.mode!=='return';
  const moves=[e.spinKill&&'Spin',e.stompKill&&'Stomp',!mounted&&e.meleeKill&&'Slide',!mounted&&e.slamKill&&'Slam'].filter(Boolean);
  let action=e.asleep?'Waiting':states[state]??state.replace(/([a-z])([A-Z])/g,'$1 $2');
  let counter=m.targetBox.isEmpty()?'Wait':moves.length===4?'Any attack':moves.join(' · ')||'Dodge';
  let hint=role.counter;
  if(m.locked&&['brace','charge','lock','gather','aim'].includes(state))action='Aim locked';
  if(kind==='guard')action='Blocking';
  if(kind==='shover'&&m.spent){action='Shove spent';hint='The push is over. Pass safely or hit the exposed body.';}
  if(kind==='carrier'){
    const box=e.cargo;
    if(holdsBox(e)&&box){
      if(box.tnt){
        const lit=box.fuse!==undefined;
        action=lit?'Fuse lit':'Carrying TNT';
        counter=lit?'Run':'Bounce · Evade';
        hint=lit?'It chases you until the TNT explodes. Keep moving and give it room.':
          'Land on the TNT to light the fuse, then get away. Spinning the crate sets it off immediately.';
      }else if(box.bouncy||box.metalBounce){
        counter='Bounce · Flank';
        hint='Land on the arrow for a high bounce. Hit the carrier from behind to drop the spring.';
      }else if(box.metal){
        counter='Ride · Flank';
        hint='Stand on the steel crate for a ride, or attack the carrier from behind.';
      }else{
        counter='Break box · Flank';
        hint='Spin the wood, then use a fresh spin after the pushback. You can also hit the back or stomp the top.';
      }
    }else{
      action=state==='reel'?'Shield broken':'Unshielded';
      hint=e.spinKill?'The box is gone. Spin the body now or land on top.':'Wait for the recoil, then spin again. The first spin only breaks the box.';
    }
  }
  if(kind==='striker'&&state==='flank')hint='It is making room for the next punch. Break away or hit it before it closes.';
  if(kind==='striker'&&state==='chase')hint='It spotted you. Cut behind cover, interrupt the approach or duck once it plants its feet.';
  if(kind==='striker'&&(state==='brace'||state==='strike')){
    action=state==='brace'?'Punch locked':'Punching';
    counter='Duck · Slide';
    hint='Stay low until the fist retracts. Slide under the glove to hit the body.';
  }
  if(kind==='spinner'){
    if(!e.touchHurt)action=m.warning>0?'Arming':state==='in'&&m.blades>0?'Folding arms':'Hub exposed';
    else counter='Jump or wait';
  }
  if(kind==='skimmer'){
    if(state==='flare'&&m.locked){action='Rush locked';counter='Spin · Stomp';hint='Spin in the water as it closes, or jump now and land on its back.';}
    if(state==='recover'||state==='return'){
      action=state==='recover'?'Recovering':'Swimming back';
      hint='The rush is over. Swim past safely or spin in the water to take it out.';
    }
  }
  if(kind==='sentry'||kind==='burst'){
    const beam=kind==='burst';
    if(state==='charge'&&m.locked){
      counter='Sidestep';
      hint=beam?'The beam is lined up. Leave the line now and wait until the light goes out.':
        'The aim is fixed. Move off the line, jump the shot or get behind cover. Spinning cannot block it.';
    }else if(state==='fire'&&beam){
      action='Beam live';counter='Stay clear';
      hint='The whole beam hurts. Hold your lane behind cover or approach from the side.';
    }else if(shot&&state!=='charge'){
      action='Shot in flight';
      counter='Jump · Sidestep';
      hint='Clear the shot before attacking the post. A spin leaves you exposed to this ammunition.';
    }else if(e.omni)hint='It can turn all the way around. Move off the line as soon as the aim locks.';
  }
  if(kind==='mortar'){
    if(state==='charge'&&m.locked){
      action='Target marked';counter='Leave the ring';
      hint='The target is fixed. Step away now or rush close before the shell launches.';
    }else if(state==='fire'||state==='flight'){
      action='Shell in flight';counter='Leave the ring';
      hint='Keep clear of the arc and the landing circle. The shrinking ring counts down to impact.';
    }else if(state==='burst'){action='Impact';counter='Stay clear';}
  }
  if(kind==='pulse'){
    if(state==='brace'){action='Compressing';hint='Hit before the stamp or time a jump. The entire lit floor will hurt.';}
    if(state==='wave'){action='Wave moving';counter='Jump';hint='Stay above the whole lit area. Land after the light goes out or outside the rim.';}
  }
  if(kind==='sweeper'&&(state==='high'||state==='low'))counter=state==='high'?'Crouch':'Jump';
  if(kind==='shutters'){
    if(state==='sealed'){action='Spikes out';counter='Keep clear';hint='All sides are dangerous. Wait for the spikes to fold or jump clear.';}
    else if(state==='brace'){action='Arming';hint='The plates are closing. Hit now or get clear before the spikes rise.';}
    else {action='Exposed';hint='The spikes are folded. Attack from any side before the armour seals.';}
  }
  if(kind==='bounder'&&state==='vault')hint='Run under the high arc. Keep clear of the landing ring or land on the top.';
  if(kind==='dropper'){
    if(state==='lock'||state==='drop'){action=state==='lock'?'Drop marked':'Falling';counter='Leave the ring';}
    if(state==='grounded')hint='The weight has landed. Hit the exposed body before it rises.';
    if(state==='lift'||state==='raised')counter='Pass under';
  }
  if(kind==='runner'&&state==='tired')hint='Catch it before it recovers. A direct hit earns double points.';
  if(kind==='railRider'){
    if(state==='recover'||m.spent&&state==='rush'){
      action='Returning';hint='The rail is clear. Press Grind again on the way down to catch it.';
    }else if(state==='lock'||state==='rush'){
      action=state==='rush'?'Closing in':'Rail locked';counter='Spin · Hop';
      hint='Spin to stay on the rail. Or hop over it and press Grind again as you descend.';
    }else{
      action='Perched';counter='Grind · Pass';
      hint='Catch the centre rail to wake it. Stay on either side for a clear route past.';
    }
  }
  if(kind==='roadblock'){
    if(!mounted){action='Waiting for a board';hint='Ride at it to trigger the bumper. On foot you can pass or take out the centre.';}
    else if(state==='block'||state==='lock'){
      action=state==='block'?'Bar extended':'Line locked';counter='Ollie · Carve';
      hint='Jump the low bar or steer around either end. Hitting it scrubs speed.';
    }else if(state==='recover'){action='Folding';hint='The bar is down. Ride through or attack the centre.';}
    else {action=state==='track'?'Tracking':'Watching';counter='Ollie · Carve';
      hint='Wait for the bar to lock, then carve around an end or ollie over it. A hit slows you down.';}
  }
  if(kind==='sideswipe'){
    if(state==='coast'||state==='rest'||m.spent){action='Pass complete';hint='The check is over. Pass safely, spin or land on top.';}
    else if(!mounted){action='Waiting for a board';hint='Ride alongside to trigger the shoulder check. It leaves runners alone.';}
    else if(state==='lock'||state==='cut'){
      action=state==='lock'?'Cut locked':'Checking';counter='Brake · Spin';
      hint='Brake behind the marked pass or spin into the rider. The shoulder pushes you sideways.';
    }else {action=state==='pace'?'Matching speed':'Watching';counter='Brake · Spin';
      hint='Watch the shoulder. Brake behind the stripe or spin as the rider crosses. Steer back after a hit.';}
  }
  if(kind==='press'){
    counter=state==='compress'?'Slam now':'Slam';
    if(state==='compress'){
      action='Rebound';
      hint='Tap crouch on the way up to slam back onto the plate. A regular bounce leaves it intact.';
    }
  }
  if(kind==='crossing'){
    counter='Jump · Wait';
    if(!e.asleep)action=state==='turn'?'Turning':state==='wait'?'Stopped':'Crossing';
  }
  if(kind==='antiAir'){
    if(state==='perch'){action='Watching above';counter='Run underneath';}
    if(state==='lock'||state==='cut'){
      action=state==='lock'?'Jump spotted':'Cutting across';
      counter='Drop · Spin';
      hint='It holds this height for one pass. Drop under it or spin in the air.';
    }
    if(state==='brake'){
      action='Turning back';
      hint='The pass is over. Run underneath or jump-spin while it turns.';
    }
  }
  if(kind==='jet'){
    if(state==='charge'||state==='live'){
      action=state==='charge'?'Jet priming':'Sweeping';
      if(!m.locked){action='Blocked';hint='Cover is stopping the jet. Hit the post before the path opens.';}
      else{counter='Jump · Flank';hint='Jump over the low stream or follow behind the sweep. Any hit breaks the post.';}
    }else if(state==='recover'){action='Nozzle down';hint='The stream is off. Close in now or watch for the return sweep.';}
  }
  if(kind==='cable'){
    if(state==='charge'){action='Line arming';counter='Duck · Jump';}
    if(state==='live'){action='Line live';counter='Duck · Jump';}
    if(state==='recover'){action='Power off';hint='The line is safe to cross. Hit the post to keep it off.';}
  }
  if(kind==='fuse'&&state==='charge'){action='Fuse lit';counter='Spin · Escape';}
  if(kind==='fuse'&&state==='burst'){action='Detonated';counter='Keep clear';}
  if(kind==='duelist'){
    if(state==='chamber'||state==='counter'){
      action=state==='chamber'?'Counter ready':'Punch';
      counter='Dodge · Slide';
      hint='Step off the marked line or slide under the mitt. Spin again once the arm drops.';
    }else if(state==='recover')hint='The guard is open. Use a fresh spin, slide or stomp.';
  }
  if(kind==='nest'&&droneActive(state)){
    counter='Spin the drone';
    if(state==='lock'||state==='dive')hint='Leave the marked spot or spin the drone. Break the launcher to stop the next one.';
  }
  if(kind==='intercept'){
    if(m.spent&&(state==='plant'||state==='cut'||state==='load'))action='Passed';
    else if(state==='plant')action='Blocking';
    else if(state==='load'||state==='cut')action='Lane locked';
  }
  if(kind==='pounce'&&state==='pounce')action='In the air';
  if(kind==='swoop'&&state==='pass')action='Low pass';
  if(kind==='disc'&&shot){
    if(shot.mode==='return'){
      action='Returning';
      hint='The disc is safe now. A clear path back to the post scores a takedown.';
    }else{action='Disc in flight';counter='Spin to return';}
  }
  if(kind==='seeker'){
    if(shot){
      action=shot.mode==='straight'?'Ring locked':'Ring tracking';
      counter='Spin or dodge';
      hint='Spin to break the ring, then hit the open post. You can also step off the line at the last moment.';
    }else if(e.spinKill){
      action='Core open';
      hint='The plates are apart. Attack the launcher before it closes.';
    }else{
      counter='Close in · Dodge';
      hint='Get within 6 m to open the plates. If it fires, spin the ring away or dodge once it flies straight.';
    }
  }
  // The board keeps spin and landing attacks. Teach a viable path through
  // the same pose when a low hit or a downward strike requires a dismount.
  if(mounted)switch(kind){
    case 'antiAir':
      hint='Ride low or use a single ollie. Spin through the crossing if you jump again.';
      break;
    case 'guard':
      hint='Land on top. Riding or spinning into the shield shoves you back. Watch the edge behind you.';
      break;
    case 'slider':
      counter='Jump · Pass';
      hint='Clear the whole body or ride around it. Only an on-foot hit to the legs works.';
      break;
    case 'spiker':
      hint='Spin from the side. A falling spin still loses to the spikes on top.';
      break;
    case 'airlane':
      counter='Ride under · Spin';
      hint='Stay low and ride underneath, or spin as you jump into its flight path.';
      break;
    case 'press':
      counter='Bounce · Pass';
      hint='Bounce off the plate or ride around it. Break it with a downward strike on foot.';
      break;
    case 'striker':
      if(state==='brace'||state==='strike')counter='Swerve';
      hint='Swerve out of reach, then hit the body as the fist pulls back.';
      break;
    case 'sweeper':
      if(state==='high')counter='Wait';
      hint='Jump the low pass. Wait out the high pass and hit the hub as the arms fold.';
      break;
    case 'duelist':
      if(state==='chamber'||state==='counter'){
        counter='Swerve';
        hint='Ride off the marked line. Spin again when the arm drops.';
      }else hint=state==='recover'?'The guard is open. Spin again or land on top.':
        'Stomp the top or bait a counter with a spin. Swerve out of the reply and strike again.';
      break;
    case 'intercept':
      hint='Draw the block to one side and cut back, or land on top. A spin deflects.';
      break;
    case 'cable':
      if(state==='charge'||state==='live')counter='Jump';
      if(state!=='recover')hint='Jump the wire or spin the post to cut the power.';
      break;
    case 'orbit':
      hint='Ride through the clear centre. Spin from the side or lead a stomp onto the inside pad.';
      break;
  }
  return {name:e.omni?role.name+' · 360°':role.name,action,moves:counter,hint,hot};
}

// In course practice the panel stays on the selected placement through
// a crossing, an approach from behind, a shell conversion and respawn.
// XZ is the actual horizontal distance, independent of the camera path.
export function practiceReadout(enemy:Opponent,x:number,y:number,z:number){
  const rail=enemy.kind==='grindosaurus';
  if(!enemy.alive&&(rail||!enemy.shell))return '';
  const at=rail?enemy.position:enemy.group.position;
  const distance=Math.hypot(x-at.x,z-at.z);
  const top=rail?at.y+SPINE_RAIL.height:(enemy.shell?.box??enemy.box).max.y;
  const delta=top-y;
  const gap=distance.toFixed(1)+' m away';
  if(!Number.isFinite(delta))return gap;
  return gap+'   ·   '+(rail?'Rail':'Top')+' '+Math.abs(delta).toFixed(1)+' m '+(delta<0?'below':'above')+' feet';
}

const cardWidth=500;
/** The DOM and the pre-CRT surface use the same pixels and layout. Debug
 * visibility only changes the room allowed for an open side drawer. */
export class EnemyLabHud {
  readonly canvas=document.createElement('canvas');
  private portraits=new Map<string,HTMLCanvasElement>();
  private last='';
  private previous?:Opponent;
  private left=0;
  private bottom=0;
  private width=0;
  private height=0;
  private viewport=document.getElementById('app');
  private vw=1;
  private vh=1;
  active=false;

  currentLesson?:LabLesson;

  constructor(layer:HTMLElement){
    this.canvas.id='enemy-lab-hud';
    this.canvas.lang='en';
    this.canvas.translate=false;
    this.canvas.setAttribute('role','img');
    this.canvas.style.cssText='display:none;position:fixed;pointer-events:none';
    layer.append(this.canvas);
  }

  update(level?:Wharf,z=0,x=0,mounted=false,focus?:Opponent,y=0):void {
    if(!level){
      if(this.active)this.canvas.style.display='none';
      this.previous=undefined;this.currentLesson=undefined;
      this.active=false;
      return;
    }
    const enemy=this.previous=focus??wharfOpponent(level,z,x,this.previous);
    const shot=closestShot(level,enemy,z,x);
    this.currentLesson=!focus&&enemy?wharfLesson(level,enemy):undefined;
    const card=describeEncounter(enemy,shot,mounted);
    const measure=focus?practiceReadout(focus,x,y,z):'';
    if(focus&&!measure){
      card.action='Cleared';
      card.moves='Continue';
      card.hot=false;
      card.hint='With debug controls open, press R to retry from the same start.';
    }else if(focus?.kind==='railRider'&&focus.state!=='lock'&&focus.state!=='rush'&&focus.state!=='recover'){
      card.hint='Grind the occupied rail to draw the rider. Spin on the rail or hop over it.';
    }else if(focus?.kind==='turtle'&&focus.shell){
      card.hint='Hold jump for a higher bounce. Spin again to launch the pad.';
    }
    const group=this.currentLesson==='patrolGroup';
    const name=group?'Patrol · group':card.name;
    const hint=group&&enemy&&(enemy.state==='patrol'||enemy.state==='notice')?
      'One closes in while the others flank. Keep moving and watch which fist winds up.':card.hint;
    const {action,moves,hot}=card;
    const home=document.documentElement.hasAttribute('data-home-screen');
    const w=this.vw=(home&&this.viewport?.clientWidth)||window.innerWidth;
    const h=this.vh=(home&&this.viewport?.clientHeight)||window.innerHeight;
    const classes=document.body.classList;
    const drawer=classes.contains('game-debug-visible')&&classes.contains('side-panel-left-open');
    const touch=classes.contains('tc-on'),portrait=h>w;
    // Leave the touch buttons and triggers at the bottom right unobstructed.
    const buttons=Math.min(176,Math.max(144,.4*h),(w-48)/2);
    const side=touch&&!portrait?buttons+28:0;
    const portraitTouch=touch&&portrait;
    const room=portraitTouch?w-buttons-32:portrait?w*.95:touch?Math.max(w-2*side,w*.5):w*.65;
    const width=Math.round(Math.min(cardWidth,room,h*.58+110));
    const compact=width<440||h<520, column=portraitTouch&&width<288;
    this.left=portraitTouch?8:touch||portrait?Math.min((w-width)/2,w-side-width):
      Math.min(w-width-10,drawer?375:Math.max(16,w*.022));
    this.bottom=portraitTouch?Math.max(12,h*.025):Math.max(touch?8:18,h*.034);
    this.width=width;
    if(!this.active)this.canvas.style.display='block';
    this.active=true;
    const text=[name,action,moves,hint,measure].filter(Boolean).join(' · ');
    const form=enemy?.kind==='turtle'&&enemy.shell?'spring':
      enemy?.kind==='shutters'&&enemy.state==='sealed'?'shutters-sealed':
      enemy?.kind==='carrier'&&!enemy.visual.body.children.length?'carrier-loading':enemy?.kind;
    const key=[form,text,hot,this.left,this.bottom,width,compact,column].join('|');
    if(this.last===key)return;
    this.last=key;
    Object.assign(this.canvas.style,{left:this.left+'px',bottom:this.bottom+'px',width:width+'px'});
    this.canvas.setAttribute('aria-label',text);
    // Narrow screens get their own typesetting. The hint uses the full
    // width under a smaller portrait instead of scaling the desktop type.
    const W=column?Math.max(158,width):compact?Math.max(304,width):cardWidth;
    const H=(column?169:compact?106:130)+(measure?column?32:22:0);
    const start=column?55:compact?65:123,right=W-(column?10:compact?13:17),span=right-start;
    const cx=column?28:compact?33:62,cy=column?27:compact?29:65,r=column?18:compact?22:47;
    this.height=width*H/W;
    if(this.canvas.width!==W*2||this.canvas.height!==H*2){
      this.canvas.width=W*2;
      this.canvas.height=H*2;
    }
    const c=this.canvas.getContext('2d')!;
    c.save();
    c.scale(2,2);
    c.clearRect(0,0,W,H);
    c.beginPath();c.roundRect(2,2,W-4,H-4,19);
    const bg=c.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,'rgba(25,41,58,.96)');bg.addColorStop(1,'rgba(12,20,34,.94)');
    c.fillStyle=bg;c.fill();c.strokeStyle='#060e1c';c.lineWidth=3;c.stroke();
    c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);
    c.fillStyle='#31526a';c.fill();c.lineWidth=2;c.strokeStyle=hot?'#ffad54':'#82c4cf';c.stroke();
    if(enemy&&form){
      let icon=this.portraits.get(form);
      if(!icon){
        // Capture stable poses even on a first sighting mid-transition.
        const preview=enemy.kind==='shutters'?createEnemyVisual(enemy.kind):undefined;
        preview?.update(0,{
          state:form==='shutters-sealed'?'sealed':'open',stateTime:.45,time:0,speed:0,verticalVelocity:0,
        });
        icon=rigPortrait(preview??enemy.visual);
        preview?.dispose();
        this.portraits.set(form,icon);
      }
      c.drawImage(icon,cx-r+1,cy-r+1,2*r-2,2*r-2);
    }else{
      c.fillStyle='#90f9c8';c.font='900 '+r+'px system-ui';c.fillText('✓',cx-r*.42,cy+r*.35);
    }
    c.font=compact?'900 11px system-ui':'900 13px system-ui';c.fillStyle=hot?'#ffb658':'#9ceecc';
    c.fillText(action.toUpperCase(),start,compact?20:25,column?span:span*.48);
    c.textAlign=column?'left':'right';c.fillStyle='#e1f4ff';
    c.fillText(moves.toUpperCase(),column?start:right,column?37:compact?20:25,column?span:span*.51);
    c.textAlign='left';c.fillStyle='#ffda81';
    c.font=column?'900 16px system-ui':compact?'900 18px system-ui':'900 23px system-ui';
    const left=column?10:compact?13:start, limit=right-left;
    c.fillText(name,column?left:start,column?65:compact?43:54,column?limit:span);
    c.fillStyle='#f0f5ff';
    let font=column?13:compact?14:15;
    const lines:string[]=[];
    do {
      c.font='600 '+font+'px system-ui';
      lines.length=0;
      let line='';
      for(const word of hint.split(' ')){
        const next=line?line+' '+word:word;
        if(line&&c.measureText(next).width>limit){lines.push(line);line=word;}
        else line=next;
      }
      lines.push(line);
      font--;
    }while(lines.length>(column?5:3)&&font>=10);
    const pitch=column?Math.min(16,78/Math.max(1,lines.length-1)):compact?16:19;
    lines.forEach((line,i)=>c.fillText(line,left,(column?85:compact?63:77)+pitch*i,limit));
    if(measure){
      c.fillStyle='#8fe1ed';
      c.font=compact?'700 12px system-ui':'700 14px system-ui';
      if(column){
        const parts=measure.split('   ·   ');
        parts.forEach((part,i)=>c.fillText(part,left,H-25+i*14,limit));
      }else c.fillText(measure,left,H-13,limit);
    }
    c.restore();
  }
  paint(ctx:CanvasRenderingContext2D,size:Readonly<{width:number;height:number}>):void{
    if(!this.active)return;
    const sx=size.width/Math.max(1,this.vw),sy=size.height/Math.max(1,this.vh);
    const height=this.height;
    ctx.drawImage(this.canvas,this.left*sx,size.height-(this.bottom+height)*sy,this.width*sx,height*sy);
  }
}
