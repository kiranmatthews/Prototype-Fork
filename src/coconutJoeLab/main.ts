import './style.css';
import { performJoe, TAKES, type Take } from '../character/coconutJoe/performance';
import { BUMBA_CAPTIONS, BUMBA_VOICE } from '../character/coconutJoe/bumbaMan';
import { CAPTIONS, VOICE } from '../character/coconutJoe/oneLittlePop';
import { clamp } from '../character/coconutJoe/controls';
import { makeStage } from './stage';
import { rigPanel } from './controls';
import { faceHandles } from './handles';
import type { ArtistTake } from './transfer';

type Clip = Take | 'custom';

const element = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T;
const button = (id:string) => element<HTMLButtonElement>(id);
const timeLabel = (t:number) => Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0')+
  '.'+String(Math.floor(t*100+.00001)%100).padStart(2,'0');

async function start() {
  const canvas = element<HTMLCanvasElement>('model');
  const play = button('play'), loop = button('loop'), captions = button('captions');
  const speed = element<HTMLSelectElement>('speed');
  const line = element<HTMLOutputElement>('line'), time = element<HTMLOutputElement>('time');
  const scrub = element<HTMLInputElement>('scrub');
  const tabs = document.querySelectorAll<HTMLButtonElement>('[data-take]');
  const scene = element<HTMLAnchorElement>('scene');
  const args = new URLSearchParams(location.search);
  const dialogue = new Audio(import.meta.env.BASE_URL+VOICE);
  const challenge = new Audio(import.meta.env.BASE_URL+BUMBA_VOICE);
  const requested = args.get('take');
  const lines = { dialogue:CAPTIONS, challenge:BUMBA_CAPTIONS };
  const voices = { dialogue, challenge };
  for (const sound of Object.values(voices)) {
    sound.preload = 'auto';
    sound.onended = ended;
  }
  let custom:ArtistTake | undefined;
  let customAudio:HTMLAudioElement | undefined;
  let clip:Clip = requested==='reactions' || requested==='challenge' ? requested : 'dialogue';
  const audioFor = () => clip==='custom' ? customAudio : clip==='reactions' ? undefined : voices[clip];
  let t = 0, last = 0, painted = -1;
  let playing = false, looping = false, showCaptions = true;
  let scheduled = false, revision = 0;
  let message = '';
  const current = () => clip==='custom' ? custom! : TAKES[clip];
  const length = () => current().duration;
  function request() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(tick);
  }

  const stage = await makeStage(canvas,request);
  const panel = rigPanel(request,pause,()=>{
    // Capture in the same task as the WebGL draw. Keep the regular
    // interactive canvas free of preserveDrawingBuffer overhead.
    draw();
    return canvas;
  },openTake);
  const {joe} = stage;
  const placeHandles = faceHandles(joe,stage.camera,canvas,panel,request);
  function draw() {
    const isolated = panel.isolated;
    if (isolated) {
      joe.pivot.rotation.set(0,0,0);
      joe.pivot.position.set(0,0,0);
      joe.apply(isolated);
      panel.sync(isolated);
    } else if (clip==='custom') {
      panel.sync(custom!.apply(joe,t,panel.pinned));
    } else {
      joe.pivot.position.set(0,0,0);
      panel.sync(performJoe(joe,clip,t,panel.pinned).weights);
    }
    stage.draw();
    placeHandles();
    const frame = Math.round(t*60);
    scrub.value = String(frame);
    scrub.style.setProperty('--value', (100*t/length())+'%');
    time.value = timeLabel(t)+'  ·  F'+String(frame).padStart(3,'0');
    scrub.setAttribute('aria-valuetext', 'Frame '+frame+' at '+timeLabel(t));
    const cue = showCaptions && !isolated && (clip==='challenge' || clip==='dialogue')
      ? lines[clip].find(([start,end])=>t>=start&&t<end)?.[2] : '';
    const text = message || cue || '';
    if (line.value!==text) line.value = text;
    line.hidden = !text;
    painted = t;
  }

  function status(value:boolean) {
    playing = value;
    const text = playing?'Pause':'Play';
    play.setAttribute('aria-label',text);
    play.title = text+' (Space)';
    document.body.classList.toggle('playing',playing);
    request();
  }
  function pause() {
    revision++;
    audioFor()?.pause();
    if (playing) status(false);
  }
  function seek(seconds:number) {
    pause();
    panel.resume();
    t = clamp(seconds,0,length());
    request();
  }
  async function startPlaying() {
    if (playing) return;
    panel.resume();
    message = '';
    if (t>=length()-.0001) t=0;
    const id = ++revision;
    last = performance.now();
    status(true);
    const audio = audioFor();
    if (!audio) return;
    audio.currentTime = t;
    audio.playbackRate = Number(speed.value);
    try {
      await audio.play();
    } catch {
      if (id!==revision) return;
      pause();
      message = 'Could not play the voice. Press Play to retry.';
    }
  }
  function complete() {
    pause();
    t=length();
    if (looping) void startPlaying();
  }
  function ended(e:Event) {
    if (playing && e.currentTarget===audioFor()) complete();
  }
  function releaseVoice() {
    if (!customAudio) return;
    customAudio.pause();
    customAudio.onended = null;
    URL.revokeObjectURL(customAudio.src);
    customAudio = undefined;
  }
  function openTake(take:ArtistTake) {
    pause();
    releaseVoice();
    custom = take;
    if (take.sound) {
      customAudio = new Audio(URL.createObjectURL(take.sound));
      customAudio.onended = ended;
    }
    const tab = document.querySelector<HTMLButtonElement>('[data-take="custom"]')!;
    tab.hidden = false;
    tab.title = take.label;
    select('custom');
  }
  function togglePlay() {
    if (playing) pause();
    else void startPlaying();
  }

  function tick(now:number) {
    scheduled = false;
    if (playing) {
      const dt = Math.max(0,(now-last)*.001)*Number(speed.value);
      last = now;
      const audio = audioFor();
      if (audio) {
        // Keep the voice as master. Absorb the small staircase in media
        // time between audio buffers but never run ahead through a stall.
        const voice = audio.currentTime;
        const error = voice-(t+dt);
        if (audio.readyState>=3 && !audio.seeking && !audio.paused) {
          t = Math.abs(error)>.04 ? voice : t+dt+.32*error;
        }
      } else {
        t += dt;
        if (t>=length()) complete();
      }
      t = clamp(t,0,length());
      if (playing) request();
    }
    if (!playing || painted!==t) draw();
  }
  const select = (take:Clip) => {
    if (take==='custom' ? !custom : !Object.hasOwnProperty.call(TAKES,take)) return;
    pause();
    message = '';
    clip = take;
    const link = new URL(scene.href);
    link.searchParams.set('level',clip==='challenge' ? 'utu-boys' : 'beachfront');
    link.searchParams.set('cutscene',clip==='challenge' ? 'bumba-man' : 'coconut-joe');
    scene.href = link.href;
    seek(0);
    scrub.max = String(Math.round(length()*60));
    element('title').textContent = current().label;
    captions.disabled = clip!=='dialogue' && clip!=='challenge';
    for (const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.take===take));
  };
  const step = (delta:number) => seek((Math.round(t*60)+delta)/60);
  const clean = (value = !document.body.classList.contains('clean')) => {
    document.body.classList.toggle('clean',value);
    request();
  };
  for (const tab of tabs) tab.onclick = () => {
    const resume = playing;
    select(tab.dataset.take as Clip);
    if (resume) void startPlaying();
  };
  button('prev').onclick = () => step(-1);
  button('next').onclick = () => step(1);
  button('clean').onclick = () => clean();
  canvas.ondblclick = () => {
    if (document.body.classList.contains('clean')) clean(false);
    else stage.fit();
  };
  play.onclick = togglePlay;
  loop.onclick = () => {
    looping = !looping;
    loop.setAttribute('aria-pressed',String(looping));
  };
  captions.onclick = () => {
    showCaptions = !showCaptions;
    captions.setAttribute('aria-pressed',String(showCaptions));
    request();
  };
  speed.onchange = () => {
    const audio = audioFor();
    if (audio) audio.playbackRate = Number(speed.value);
  };
  scrub.onpointerdown = pause;
  scrub.oninput = () => seek(scrub.valueAsNumber/60);

  window.addEventListener('keydown',e=>{
    if (e.metaKey || e.altKey || e.ctrlKey || e.target instanceof HTMLSelectElement) return;
    if (e.target instanceof HTMLInputElement && e.key!=='Escape' && e.key!==' ') return;
    const action = ({
      ' ':togglePlay, ArrowLeft:()=>step(-1), ArrowRight:()=>step(1),
      '0':stage.fit, '1':()=>stage.view(0), '2':()=>stage.view(40), '3':()=>stage.view(90),
      '+':()=>stage.zoomBy(1.25), '=':()=>stage.zoomBy(1.25), '-':()=>stage.zoomBy(.8),
      h:()=>clean(), c:()=>captions.click(), l:()=>loop.click(),
      Escape:()=>document.body.classList.contains('clean')?clean(false):panel.close(),
    } as Record<string,()=>void>)[e.key];
    if (!action) return;
    e.preventDefault();
    if (!e.repeat || e.key.startsWith('Arrow')) action();
  });
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) pause(); });
  window.addEventListener('pagehide',e=>{
    pause();
    if (!e.persisted) {
      releaseVoice();
      stage.dispose();
    }
  });
  element('loading').hidden = true;
  play.disabled = false;
  select(clip);
  if (args.has('clean')) clean(true);
  const number = (key:string,fallback:number) => {
    const n = parseFloat(args.get(key)??'');
    return Number.isFinite(n) ? n : fallback;
  };
  stage.view(number('yaw',0),number('pitch',0),number('zoom',1));
  seek(number('t',0));
  draw();
  // Browser regression and frame capture use the very same timeline.
  Object.assign(window,{__coconutJoe:{
    get clip() {return clip;}, get time() {return t;}, get playing() {return playing;},
    get triangles() {return joe.triangles;},
    select, seek, view:stage.view, play:startPlaying, pause,
    renderFrame(frame:number) {
      pause();
      panel.resume();
      t = clamp(frame/60,0,length());
      draw();
    },
  }});
}
void start().catch(error=>{
  element('loading').textContent='Unable to load Coconut Joe. Check WebGL and reload.';
  console.error(error);
});
