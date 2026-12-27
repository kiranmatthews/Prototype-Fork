import type { Enemy, Grindosaurus, Level } from '../level';
import { BOARD_OPPONENTS, ENEMY_ROSTER } from './catalog';
import { rigPortrait } from './portrait';
import { createEnemyVisual } from './runtime';

type Opponent = Enemy | Grindosaurus;
type Wharf = Pick<Level,'enemies'|'grindosauri'|'projectiles'>;
const danger = new Set(['chase','swipe','strike','rush','wave','drop','flight','pass','dive','fire','burst','pounce','close','closed','live','blast']);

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
    const hot=!e.asleep&&(e.mind.warning>.05||danger.has(e.state)||e.mind.sweeping);
    // A distant wire charging behind the player cannot hit them. Follow
    // a mobile threat still giving chase or a shot crossing the camera.
    const chasing=e.state==='chase'||e.state==='rush'||e.state==='pass'||e.state==='swipe';
    // During a rear chase the leading edge of the visible strip can be
    // the closest threat even after the driver has left the camera.
    if(e.kind==='pursuer'&&(e.state==='brace'||chasing)&&z>=e.mind.target.z-.5&&
        Math.abs(e.group.position.x-x)<2.3)consider(e,{z,x:e.group.position.x},true);
    else consider(e,e.fish&&e.homePosition?e.homePosition:e.group.position,hot,chasing);
    if(e.kind==='nest'&&['pursue','orbit','lock','dive'].includes(e.state))consider(e,e.mind.origin,true,true);
    if(e.kind==='mortar'&&(e.state==='flight'||e.state==='burst'))consider(e,e.mind.target,true);
  }
  for(const e of level.grindosauri)if(e.alive)consider(e,e.position);
  for(const shot of level.projectiles){
    if(shot.owner.alive)consider(shot.owner,shot.mesh.position,true,true);
  }
  return opponent;
}

const states:Record<string,string>={
  watch:'Watching',brace:'Winding up',gather:'Winding up',tuck:'Stopped',reel:'Off balance',
  charge:'Aiming',fire:'Firing',track:'Tracking',stagger:'Stunned',recover:'Recovering',cooldown:'Reloading',
  tremor:'Rising soon',exposed:'Exposed',swim:'Circling',spout:'About to breach',under:'Underwater',
  sink:'Sinking',drop:'Falling',out:'Arms out',in:'Arms folded',lower:'Lowering',rise:'Rising',
  flare:'Taking aim',plant:'Landed',pad:'Pad open',feet:'Legs open',sprint:'Escaping',grounded:'Grounded',
};
function describe(e:Opponent|undefined,shot?:Level['projectiles'][number]){
  if(!e)return {name:'End of the wharf',action:'Route clear',moves:'Finish',hint:'Head through the gate or open the debug menu to practise another encounter.',hot:false};
  if(e.kind==='grindosaurus')return {name:BOARD_OPPONENTS.grindosaurus.name,action:e.state==='turn'?'Turning':'Patrol',
    moves:'Grind',hint:`Grind ${Math.round(e.requiredCoverage*100)}% of the spine. Stay clear of the body below the rail.`,hot:false};
  if(e.shell)return {name:'Mobile spring',action:'Spring ready',moves:'Bounce · Spin',hint:'Hold jump as you land for the high fruit. Spin again to launch the pad at the box.',hot:false};
  const {kind,state,mind:m}=e,role=ENEMY_ROSTER[kind];
  const hot=!e.asleep&&(m.warning>.02||!!e.attackBox&&!e.attackBox.isEmpty()||!m.otherHand.isEmpty()||!!shot&&shot.mode!=='return'||danger.has(state));
  const moves=[e.spinKill&&'Spin',e.stompKill&&'Stomp',e.meleeKill&&'Slide',e.slamKill&&'Slam'].filter(Boolean);
  let action=e.asleep?'Waiting':states[state]??state.replace(/([a-z])([A-Z])/g,'$1 $2');
  let counter=m.targetBox.isEmpty()?'Wait':moves.length===4?'Any attack':moves.join(' · ')||'Dodge';
  let hint=role.counter;
  if(m.locked&&['brace','charge','lock','gather','aim'].includes(state))action='Aim locked';
  if(kind==='guard'&&!e.spinKill&&state!=='recover')hint='The shield blocks front hits. Stomp the top or sidestep the thrust and hit the back.';
  if(kind==='shover'&&m.spent){action='Shove spent';hint='The push is over. Pass safely or hit the exposed body.';}
  if(kind==='carrier'&&e.cargo?.held)counter='Flank · Stomp';
  if(kind==='spinner'){
    if(!e.touchHurt)action=m.warning>0?'Arming':state==='in'&&m.blades>0?'Folding arms':'Hub exposed';
    else counter='Jump or wait';
  }
  if(kind==='leaper'){
    if(state==='leap'){
      action=e.stompKill?'Back open':'Rising';
      hint=e.stompKill?'The back is level. Land on the pad now or spin from the side.':'The nose is dangerous. Spin from the side or wait for the back to open.';
    }else if(state==='bonk')action='Diving';
    else if(state==='spout')counter='Watch the spray';
  }
  if(kind==='skimmer'){
    if(state==='flare'&&m.locked){action='Rush locked';counter='Swim aside';}
    if(state==='recover'||state==='return'){
      action=state==='recover'?'Recovering':'Swimming back';
      hint='The rush is over. Swim past safely or jump and spin to take it out.';
    }
  }
  if(kind==='sentry'||kind==='burst'){
    const triple=kind==='burst';
    if(state==='charge'&&m.locked){
      counter='Sidestep';
      hint=triple?'Three shots will follow the same line. Step aside and stay out until the last one passes.':
        'The aim is fixed. Move off the line, jump the shot or get behind cover. Spinning cannot block it.';
    }else if(state==='fire'&&!m.spent&&triple&&m.pathPhase<3){
      action=m.pathPhase===1?'First shot':'Second beat';
      counter='Stay clear';
      hint='The barrel holds this line for all three beats. Take cover or approach from the side.';
    }else if(shot&&state!=='charge'){
      action=triple?'Volley out':'Shot in flight';
      counter='Jump · Sidestep';
      hint='Clear the shot before attacking the post. A spin leaves you exposed to this ammunition.';
    }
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
    if(state==='brace'){action='Compressing';hint='Hit before the stamp or wait to jump the ring. The gap behind it is safe.';}
    if(state==='wave'){action='Wave moving';counter='Jump';hint='Clear the bright rim. Land inside the ring and attack once the hub opens.';}
  }
  if(kind==='sweeper'&&(state==='high'||state==='low'))counter=state==='high'?'Crouch':'Jump';
  if(kind==='shutters'){
    if(state==='pad')hint='The top is open. Land on the pad before the armour rises.';
    else if(state==='feet')hint='The top is covered. Slide into the exposed legs.';
    else {action='Switching';hint='Both openings count while the plates move.';}
  }
  if(kind==='bounder'&&state==='vault')hint='Run under the high arc. Keep clear of the landing ring or land on the top.';
  if(kind==='ram'&&state==='stagger')hint='The collision stunned it. Attack before it turns back.';
  if(kind==='burrower'){
    if(state==='tremor'||state==='erupt')counter='Move aside';
    if(state==='exposed')hint='Slide through the base now. Keep off the spikes.';
  }
  if(kind==='dropper'){
    if(state==='lock'||state==='drop'){action=state==='lock'?'Drop marked':'Falling';counter='Leave the ring';}
    if(state==='grounded')hint='The weight has landed. Hit the exposed body before it rises.';
    if(state==='lift'||state==='raised')counter='Pass under';
  }
  if(kind==='hunter'&&m.locked){
    action=state==='gather'?'Swing locked':'Low swing';
    hint='The club can no longer turn. Jump over it or sidestep and strike from the flank.';
  }
  if(kind==='runner'&&state==='tired')hint='Catch it before it recovers. A direct hit earns double points.';
  if(kind==='pursuer'){
    if(state==='brace'||state==='chase'){
      action=state==='brace'?'Behind you':'Closing in';
      counter='Run · Sidestep';
      hint='Stay ahead of the chase or step out of the marked lane. The roof takes a stomp.';
    }else if(state==='brake'||state==='recover'){
      action='Braking';
      hint='The chase is over. Attack the exposed body or keep moving.';
    }else if(state==='return'){
      action='Resetting';hint='It is harmless on the way back. Cross the start again to repeat the chase.';
    }
  }
  if(kind==='heavy'){
    if(state==='crack'||state==='expose'){
      action='Armour broken';counter=e.spinKill?'Spin':'Wait';
      hint='The plate is gone. Use a fresh spin on the core once it opens.';
    }else if(m.volley){
      action=state==='hoist'||state==='pound'?'Staggered hits':'Core exposed';
      counter='Spin';
      hint='The weights now land one after the other. Leave both rings or spin through the core.';
    }else if(state==='hoist'||state==='pound'){
      action='Paired impact';
      hint='Both weights land together. Jump the rings and land on the top plate.';
    }
  }
  if(kind==='press')counter='Slam';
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
  if(kind==='clamps'){
    if(state==='open'){
      counter='Pass then spin';
      hint='Run between the open jaws and spin the post. Stomp its pad or pass on the outside.';
    }
    if(state==='brace'||state==='close'){action='Closing';counter='Jump · Flank';}
    if(state==='closed')counter='Jump · Flank';
  }
  if(kind==='nest'&&['pursue','orbit','lock','dive'].includes(state)){
    counter='Spin the drone';
    if(state==='lock'||state==='dive')hint='Leave the marked spot or spin the drone. Break the launcher to stop the next one.';
  }
  if(kind==='intercept'){
    if(state==='plant')action=m.spent?'Passed':'Blocking';
    if(state==='load'||state==='cut')action='Lane locked';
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
      counter='Dodge late';
      hint='Wait for the ring to leave. Spin it away or sidestep once it flies straight.';
    }
  }
  return {name:role.name,action,moves:counter,hint,hot};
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

  get currentKind(){return this.previous?.kind;}

  constructor(layer:HTMLElement){
    this.canvas.id='enemy-lab-hud';
    this.canvas.lang='en';
    this.canvas.translate=false;
    this.canvas.setAttribute('role','img');
    this.canvas.style.cssText='display:none;position:fixed;pointer-events:none';
    layer.append(this.canvas);
  }

  update(level?:Wharf,z=0,x=0):void {
    if(!level){
      if(this.active)this.canvas.style.display='none';
      this.previous=undefined;
      this.active=false;
      return;
    }
    const enemy=this.previous=wharfOpponent(level,z,x,this.previous);
    const shot=level.projectiles.find(s=>s.owner===enemy);
    const {name,hint,action,moves,hot}=describe(enemy,shot);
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
    const text=[name,action,moves,hint].join(' · ');
    const key=[text,hot,this.left,this.bottom,width,compact,column].join('|');
    if(this.last===key)return;
    this.last=key;
    Object.assign(this.canvas.style,{left:this.left+'px',bottom:this.bottom+'px',width:width+'px'});
    this.canvas.setAttribute('aria-label',text);
    // Narrow screens get their own typesetting. The hint uses the full
    // width under a smaller portrait instead of scaling the desktop type.
    const W=column?Math.max(158,width):compact?Math.max(304,width):cardWidth;
    const H=column?169:compact?106:130;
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
    if(enemy){
      const form=enemy.kind==='turtle'&&enemy.shell?'spring':
        enemy.kind==='heavy'&&enemy.mind.volley&&enemy.spinKill?'core':enemy.kind;
      let icon=this.portraits.get(form);
      if(!icon){
        // Hidden ambushes need a recognisable preview before they surface.
        const preview=enemy.kind==='burrower'?createEnemyVisual(enemy.kind):undefined;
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
    c.restore();
  }
  paint(ctx:CanvasRenderingContext2D,size:Readonly<{width:number;height:number}>):void{
    if(!this.active)return;
    const sx=size.width/Math.max(1,this.vw),sy=size.height/Math.max(1,this.vh);
    const height=this.height;
    ctx.drawImage(this.canvas,this.left*sx,size.height-(this.bottom+height)*sy,this.width*sx,height*sy);
  }
}
