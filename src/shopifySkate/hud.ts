import {GameHudSurface,type GameHudFrameState} from '../gameHudSurface';
import {advanceComboCashInDisplay,advanceLiveComboTicker,COMBO_CASH_IN_EXTRA_HOLD_MS,createLiveComboTicker,
  sourceComboLabelLine,sourceLiveComboText,sourceComboPurseTarget} from '../comboHud';
import {setRooAtlasBase} from '../roo-type/atlas';
import type {Player} from '../player';
import {siteRoot} from './host';
import {drawParkBalanceMeter,loadParkBalanceMeter,parkBalanceMeterCel} from './balanceMeters';
import './hud.css';

const fruitSheet=new URL('./fruit-hud.webp',import.meta.url).href;

export function installParkHud(player:Player){
  setRooAtlasBase(siteRoot.href);
  const font=new FontFace('Roo',`url("${new URL('fonts/RooRegular.otf',siteRoot)}")`);
  document.fonts.add(font);void font.load().catch(()=>{});
  const root=document.createElement('section');root.id='boneman-hud';root.hidden=true;root.setAttribute('aria-label','BoneMan game HUD');
  const anchor=(name:string)=>{const el=document.createElement('span');el.className='bm-hud-'+name;root.append(el);return el;};
  const flying=new Image();flying.src=fruitSheet;
  const fruit=anchor('fruit');fruit.style.backgroundImage=`url("${fruitSheet}")`;
  const fruitValue=anchor('fruit-value'),lifeFace=anchor('life-face'),lifeValue=anchor('life-value');
  const trickLine=anchor('trick-line'),trickTotal=anchor('trick-total'),score=anchor('score');
  const accessible=document.createElement('output');accessible.id='boneman-trick';accessible.setAttribute('aria-live','polite');root.append(accessible);
  const counters=anchor('sr'),balance=anchor('sr');
  balance.setAttribute('role','meter');balance.setAttribute('aria-valuemin','-1');balance.setAttribute('aria-valuemax','1');balance.hidden=true;
  // Where each meter is drawn: a grind's lies across, a manual's stands.
  const grindMeter=anchor('balance'),manualMeter=anchor('vbalance');
  void loadParkBalanceMeter();
  const surface=new GameHudSurface({lifeFaceUrl:new URL('bone-head.png',siteRoot).href,
    elements:{viewport:root,fruitIcon:fruit,fruitValue,lifeFace,lifeValue,trickLine,trickTotal,scoreValue:score}});
  root.prepend(surface.displayCanvas);document.body.append(root);
  player.hudFruitAt=()=>{const r=fruit.getBoundingClientRect();return {x:(r.left+r.width*.5)/innerWidth,y:(r.top+r.height*.5)/innerHeight};};
  let outcome:'landed'|'bail'|null=null,labels='',purse=0,shownScore=0,hold=0,end=0,last=0,lastPaint=-1;
  let ticker=createLiveComboTicker(),revision=-1,previewSequence=-1;
  player.onComboBank=(amount,names)=>{outcome='landed';labels=names;purse=amount;hold=performance.now()+COMBO_CASH_IN_EXTRA_HOLD_MS;end=hold+2200;};
  player.onComboBail=(names,points,mult)=>{outcome='bail';labels=names;purse=points;end=performance.now()+700;ticker=createLiveComboTicker(points);lastTotal=sourceLiveComboText(points,mult);};
  let lastTotal='',lastState='';
  return (playing:boolean)=>{
    if(!playing){if(!root.hidden){root.hidden=true;accessible.hidden=true;lastState='';}
      last=0;return;}
    const now=performance.now(),dt=last?(now-last)/1000:1/60;last=now;
    root.hidden=false;
    const pre=player.comboHudPreview,active=!!pre||(player.comboHasTrick&&player.comboMult>0);
    let trick:GameHudFrameState['trick']=null,spoken='';
    if(active){
      outcome=null;labels=pre?.labels??sourceComboLabelLine(player.comboLabels);
      const target=sourceComboPurseTarget(pre?.points??player.comboPoints);
      const fixed=revision!==player.comboActionRevision||previewSequence!==(pre?.sequence??-1);
      ticker=fixed?createLiveComboTicker(target):advanceLiveComboTicker(ticker,target,dt);
      lastTotal=sourceLiveComboText(ticker.displayed,pre?.multiplier??player.comboMult);
      trick={line:labels,total:lastTotal};spoken=labels;
    }else if(outcome&&now<=end){
      if(outcome==='landed'){
        const cash=advanceComboCashInDisplay(purse,shownScore,player.points,now<hold);purse=cash.combo;shownScore=cash.score;lastTotal=String(Math.round(purse));
      }
      trick={line:labels,total:lastTotal,bailed:outcome==='bail'};spoken=(outcome==='landed'?'Landed · ':'Bail · ')+labels;
    }else{outcome=null;shownScore=player.points;}
    if(!outcome)shownScore=player.points;
    revision=player.comboActionRevision;previewSequence=pre?.sequence??-1;
    if(player.specialReady)spoken=[spoken,'SPECIAL ready'].filter(Boolean).join(' · ');
    if(accessible.textContent!==spoken)accessible.textContent=spoken;accessible.hidden=!spoken;
    const reading=`Lives ${player.lives}. Fruit ${player.fruit}. Score ${Math.round(shownScore)}.`;
    if(counters.textContent!==reading)counters.textContent=reading;
    const meter=player.balanceMeter, ratio=devicePixelRatio||1,w=Math.round(root.clientWidth*ratio),h=Math.round(root.clientHeight*ratio);
    balance.hidden=!meter;
    if(meter){balance.setAttribute('aria-label',meter.mode+' balance');balance.setAttribute('aria-valuenow',meter.bal.toFixed(2));}
    const frame:GameHudFrameState={life:{value:player.lives},fruit:{value:player.fruit},score:shownScore>0?{value:Math.round(shownScore)}:null,
      // The surface would ask for the meter's art beside this page, where it is not. It is drawn below.
      special:{value:player.specialMeter,ready:player.specialReady},trick,balance:null,
      death:player.state==='gameover'?{title:'GAME OVER',sub:'Press Share or R to retry'}:null};
    const flights:number[]=[];
    player.hudFruitFlights(w/h,(x,y)=>flights.push(x,y));
    const track=meter?(meter.mode==='grind'?grindMeter:manualMeter):null,cel=track?parkBalanceMeterCel(now):-1;
    for(const each of [grindMeter,manualMeter]){
      if(each===track&&cel>=0)each.dataset.artFrame=String(cel);else delete each.dataset.artFrame;
    }
    const box=track&&cel>=0?track.getBoundingClientRect():null,origin=box&&root.getBoundingClientRect();
    if((flights.length&&flying.naturalWidth)||box)frame.drawExtra=(ctx,size)=>{
      if(flights.length&&flying.naturalWidth){
        const cap=Math.min(size.width,size.height)*.052,cell=flying.naturalHeight,source=Math.floor(now*.00305)%32;
        for(let i=0;i<flights.length;i+=2)ctx.drawImage(flying,source*cell,0,cell,cell,flights[i]*size.width-cap/2,flights[i+1]*size.height-cap/2,cap,cap);
      }
      if(box&&origin&&meter)drawParkBalanceMeter(ctx,{x:(box.left-origin.left)*ratio,y:(box.top-origin.top)*ratio,width:box.width*ratio,height:box.height*ratio},
        {mode:meter.mode,value:meter.bal,critical:meter.crit,nowMs:now});
    };
    const state=[flights.join(','),w,h,fruit.offsetLeft,lifeFace.offsetLeft,score.offsetLeft,reading,spoken,lastTotal,meter?.mode,meter?.bal,meter?.crit,cel,box?.left,box?.top,box?.width,
      player.specialMeter,player.state==='gameover',surface.diagnostics.rooAtlasReady,surface.diagnostics.lifeFaceReady,surface.diagnostics.rooFontReady].join('|');
    if(state!==lastState||(player.specialReady&&now-lastPaint>50)){
      surface.draw({width:w,height:h},frame);lastPaint=now;lastState=state;
    }
  };
}
