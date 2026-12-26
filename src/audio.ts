import { TRASHCAN_FILES, TRASHCAN_SOUNDS } from './trashcanSounds';
import { attackOffset, cues, resolveSound } from './soundRoutes';

export type SoundEvent = { request: string; sound: string | null; channel: string; at: number; status: 'play' | 'loop' | 'planned' | 'unavailable' };

export const FILES: Record<string, string> = {
  ...TRASHCAN_FILES,
  bridgeStepLeft:'rope-bridge/step-left.wav',bridgeStepRight:'rope-bridge/step-right.wav',bridgeLand:'rope-bridge/land.wav',
  ollie: 'ollie.wav',
  railLand: 'rail-land.wav',
  grindLoop: 'grinding-loop.wav',
  skateLoop: 'skating-loop.wav',
  wallrideLoop: 'skating-loop-5.wav',
  skateHalt: 'skate-halt.wav',
  skateTransition: 'skate-transition.wav',
  crunch: 'crunch.wav',
  boulderCameraRush: 'boulder-camera/rolling-rush.wav',
  boulderCameraHit1: 'boulder-camera/camera-hit-1.wav',
  boulderCameraHit2: 'boulder-camera/camera-hit-2.wav',
  boulderCameraHit3: 'boulder-camera/camera-hit-3.wav',
  footstep1: 'foot-step.wav',
  footstep2: 'foot-step-2.wav',
  footstep3: 'foot-step-3.wav',
  spin1: 'spin-1.wav',
  spin2: 'spin-3.wav',
  spin3: 'spin-4.wav',
  // Generated placeholders: tools/make-slide-sounds.py
  slide: 'slide.wav',
  slideJump: 'slide-jump.wav',
  woosh: 'woosh.wav',
  woosh2: 'woosh-2.wav',
  woosh3: 'woosh-3.wav',
  ledgeGrab: 'ledge-grab.wav',
  crateBreak1: 'crate-break-1.wav',
  crateBreak2: 'crate-break-2.wav',
  crateBounce: 'crate-bounce.wav',
  bouncyBounce: 'bouncy-box-bounce.wav',
  wumpa1: 'wumpa-get.wav',
  wumpa2: 'wumpa-get-2.wav',
  wumpa3: 'fruit-get.wav',
  crystalGet: 'crystal-collect.mp3', // Crash crystal pickup jingle
  lifeGet: 'life-get.wav',
  takeDamage: 'take-damage.wav',
  death: 'death.wav',
  tntCount: 'tnt-count.wav',
  tntCount2: 'tnt-count-2.wav',
  tntBoom: 'explosion.mp3', // the real nitro/TNT detonation
  moaSquawk: 'moa-caw.wav', // CC0 crow recording fitted to the original two mouth beats
  moaPeck: 'moa-caw-peck.wav',
  enemyDown: 'unsure.wav',
  hedgeRustle: '../skate/assets/hedge-SWLp1Qh9.m4a',
  rooftopRain: 'weather/rooftop-rain.wav',
  rooftopThunder: 'weather/rooftop-thunder.wav',
  carlisleWater: 'carlisle/harbour-water.wav',
  carlisleWind: 'carlisle/coastal-wind.wav',
  utuTwin: 'utu-boys/twin.wav', // the Utu Boys' engines, and the slab they drag (tools/utu-boys/engines.mjs)
  utuEight: 'utu-boys/eight.wav',
  utuDrag: 'utu-boys/drag.wav',
  enemyCrabStep: 'enemies/crab-step.wav',
  enemyCrabClack: 'enemies/crab-clack.wav',
  enemySpikerStep: 'enemies/spiker-step.wav',
  enemySpikerSnuffle: 'enemies/spiker-snuffle.wav',
  enemyTurtleStep: 'enemies/turtle-step.wav',
  enemyTurtleGrumble: 'enemies/turtle-grumble.wav',
  enemyBullStep: 'enemies/bull-step.wav',
  enemyBullSnort: 'enemies/bull-snort.wav',
  enemyBullCharge: 'enemies/bull-charge.wav',
  enemyBullBrake: 'enemies/bull-brake.wav',
  enemyFrogCroak: 'enemies/frog-croak.wav',
  enemyFrogHop: 'enemies/frog-hop.wav',
  enemyFrogLand: 'enemies/frog-land.wav',
  enemyDroneHover: 'enemies/drone-hover.wav',
  enemyDroneSwoop: 'enemies/drone-swoop.wav',
  enemySentryCharge: 'enemies/sentry-charge.wav',
  enemySentryFire: 'enemies/sentry-fire.wav',
  enemySentryCool: 'enemies/sentry-cool.wav',
  enemySpinnerOpen: 'enemies/spinner-open.wav',
  enemySpinnerClose: 'enemies/spinner-close.wav',
  enemyOrganicDown: 'enemies/organic-down.wav',
  enemyMachineDown: 'enemies/machine-down.wav',
  // Original Sound effects for the roster, requested by the owners in a level.
  enemyClawRattle: 'enemies/actions/claw-rattle.wav',
  enemyQuills: 'enemies/actions/quills.wav',
  enemyShellTuck: 'enemies/actions/shell-tuck.wav',
  enemyBullBreath: 'enemies/actions/bull-breath.wav',
  enemyArmour: 'enemies/actions/armour.wav',
  enemyHeavyCroak: 'enemies/actions/heavy-croak.wav',
  enemyBubbles: 'enemies/actions/bubbles.wav',
  enemyBreach: 'enemies/actions/breach.wav',
  enemyBrace: 'enemies/actions/brace.wav',
  enemySwipe: 'enemies/actions/swipe.wav',
  enemyClockwork: 'enemies/actions/clockwork.wav',
  enemyDive: 'enemies/actions/dive.wav',
  enemyOpenBlades: 'enemies/actions/open-blades.wav',
  enemySand: 'enemies/actions/sand.wav',
  enemyLob: 'enemies/actions/lob.wav',
  enemyBurst: 'enemies/actions/burst.wav',
  enemyGroundPound: 'enemies/actions/ground-pound.wav',
  fruitSpun: 'spin-away.wav', // spun a wumpa away instead of collecting it
  uberMusic: 'uber-music.mp3', // invincibility theme
  specialTrick: 'special-trick.mp3', // supplied SPECIAL-trick sting
  // Shopify skate's own one-shots for the board (its sfx/oneshots sprite, cut a slice to a file):
  // placeholders until the board's sounds are remade. A foot pushing off, the deck set down on
  // its tail or its wheels, and a shoe scuffing the griptape round as the board pivots.
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap(i => [
    [`boardPush${i}`, `shopify/push-${i}.m4a`],
    [`boardDown${i}`, `shopify/board-down-${i}.m4a`],
    [`boardScuff${i}`, `shopify/flick-${i}.m4a`],
  ])),
};

/** Avoid consecutive repeats when choosing a board take. */
const BOARD_TAKES = { boardPush: 6, boardDown: 6, boardScuff: 6 } as const;
const lastBoardTake = new Map<string, number>();
export function boardTake(kind: keyof typeof BOARD_TAKES): string {
  let take = 1 + Math.floor(Math.random() * BOARD_TAKES[kind]);
  if (take === lastBoardTake.get(kind)) take = take % BOARD_TAKES[kind] + 1;
  lastBoardTake.set(kind, take);
  return kind + take;
}

// Long environment beds are requested by their owning scenery, rather than
// adding several megabytes to every level's initial sound bank.
const ENEMY_ACTIONS = Object.keys(FILES).filter(name => FILES[name].startsWith('enemies/actions/'));
const DEFERRED = new Set([...ENEMY_ACTIONS, ...TRASHCAN_SOUNDS, 'hedgeRustle', 'carlisleWater', 'carlisleWind', 'utuTwin', 'utuEight', 'utuDrag', 'bridgeStepLeft','bridgeStepRight','bridgeLand']);

interface LoopChannel {
  src: AudioBufferSourceNode;
  gain: GainNode;
  name: string;
  volume: number;
  rate: number;
}

// iOS AUDIO SESSION: this game is a polite guest. The old build played a
// silent <audio> element once to flip the session to "playback" so the game
// stayed audible with the mute switch on — but "playback" also STOPS whatever
// the phone was already playing (a podcast, a YouTube video) the moment the
// first sound fires. That trade is backwards for a pick-up-and-play game:
// we now ask for the "ambient" session instead (Audio Session API, iOS 17+),
// which MIXES game audio over the user's own listening and never interrupts
// it. The flip side — and it is inherent, iOS offers no mix-without-switch
// category — is that the ambient session obeys the ringer/mute switch, so a
// muted iPhone plays a silent game. That is how native mobile games behave.
// Desktop browsers have no audio session and ignore all of this.
function requestAmbientSession(): void {
  try {
    const sess = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (sess && sess.type !== 'ambient') sess.type = 'ambient';
  } catch {
    /* older Safari / other browsers: no session control, nothing to do */
  }
}

class SfxEngine {
  // The lab subscribes only while open. Report actual starts and deliberate
  // gaps separately, and never let a diagnostic interrupt playback.
  onSound?: (event: SoundEvent) => void;
  private report(request: string, sound: string | null, channel: string, status: SoundEvent['status']): void {
    try { this.onSound?.({ request, sound, channel, status, at: this.ctx?.currentTime ?? 0 }); }
    catch { /* Diagnostics cannot interrupt playback. */ }
  }
  private readonly observedLoops = new Map<string, string>();
  volume = 0.5; // master
  jumpAudioSource = 'Project sounds';
  readonly jumpAudioPlays = { jump: 0, doubleJump: 0 };
  private jumpReferences: { jump: string[]; doubleJump: string[] } | null = null;
  private jumpReferenceLoad: Promise<void> | null = null;
  private previousJumpReference = new Map<string, number>();

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxDuck: GainNode | null = null;
  private musicDuck: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private sfxVolume = 1;
  private musicVolume = 1;
  private buffers = new Map<string, AudioBuffer>();
  private loops = new Map<string, LoopChannel>();
  private managedShots = new Map<string,()=>void>();
  private synthSerial = 0;
  private lastPlay = new Map<string, number>();
  private emitterGain = 1;
  private emitterChannel = "";
  // Short voices have a reserved slot. A crate chain or contact storm
  // cannot grow the graph indefinitely or choke a vocal reaction.
  private readonly attacks = new Set<()=>void>();
  private reaction?: ()=>void;
  private reactionTime = -1;
  private loading = false;
  private requested = new Set<string>();
  private loadController: AbortController | null = null;
  private preparation: Promise<void>;

  constructor() {
    // Warm up at PAGE LOAD: create the (suspended) context and start decoding
    // ordinary effects right away, so sound is ready the instant something resumes
    // the context — instead of only starting the async load on the first gesture
    // (which left the opening seconds silent). unlock() then just resumes.
    this.preparation = this.init();
    if (import.meta.env?.DEV && import.meta.env.VITE_JAK_REFERENCE_AUDIO) {
      void this.preparation.then(() => this.loadLocalJumpReferences());
    }
    const unlock = (): void => this.unlock();
    // keydown/pointer/touch are real user gestures; gamepadconnected + the
    // per-frame poll (see main.ts) cover controller-only players, who fire none
    // of the DOM gesture events. touchend is the one OLD iOS Safari counts.
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('touchend', unlock, { passive: true });
    window.addEventListener('gamepadconnected', unlock);
    window.addEventListener('pagehide', () => {
      // A bounded queue must not start its remaining fetches in a detached
      // document when navigating to the update page.
      this.loadController?.abort();this.stopLoops();
      void this.ctx?.suspend().catch(()=>{});
    });
    window.addEventListener('pageshow', event => {
      if(event.persisted)this.preparation=this.preparation.then(()=>this.init());
    });
  }

  // Resume the context on any interaction (cheap no-op once it's running). Safe
  // to call every frame from the input loop — the browser only actually resumes
  // it inside a user gesture, but the extra attempts are harmless.
  unlock(): void {
    try {
      // Mix with the user's own audio, never interrupt it — re-asserted at
      // every resume because iOS re-activates the session then (cheap no-op
      // once set; see requestAmbientSession above for the mute-switch trade).
      requestAmbientSession();
      if (!this.ctx) {
        this.preparation = this.init();
        return;
      }
      // Device availability can reject asynchronously. Keep play alive; a
      // later gesture/frame can retry without throwing an unhandled rejection.
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    } catch {
      /* no audio — fine */
    }
  }

  /** Includes fetch and decode, without waiting for user-gesture playback. */
  prepare(names: readonly string[] = []): Promise<void> {
    let added=false;
    for(const name of names)if(DEFERRED.has(name)&&!this.requested.has(name)){
      this.requested.add(name);added=true;
    }
    // Serialize behind the existing two-worker decoder queue. Page hide may
    // cancel that queue before this request starts; pageshow can resume it.
    if(added)this.preparation=this.preparation.then(()=>{
      if(!this.loadController?.signal.aborted)return this.init();
    });
    return this.preparation;
  }

  /** Settle in-flight requests while the document is still active (WebKit). */
  async prepareToLeave(): Promise<void> {
    this.loadController?.abort();this.stopLoops();
    await this.preparation;
    // Safari can leave suspend() pending on an already gesture-blocked context.
    // Asset cancellation, not audio-session activation, gates navigation.
    void this.ctx?.suspend().catch(()=>{});
  }

  private async init(): Promise<void> {
    try {
      if (!this.ctx) {
        // declare the polite session BEFORE the context exists, so its very
        // first activation is already "mix with others"
        requestAmbientSession();
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.volume;
        this.sfxBus = this.ctx.createGain();
        this.musicBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.sfxVolume;
        this.musicBus.gain.value = this.musicVolume;
        // The ducks sit after the user-volume buses: a spoken line lowers the
        // world without touching either setting. The voice has its own way out.
        this.sfxDuck = this.ctx.createGain();
        this.musicDuck = this.ctx.createGain();
        this.voiceBus = this.ctx.createGain();
        this.voiceBus.gain.value = this.sfxVolume;
        this.sfxBus.connect(this.sfxDuck);
        this.musicBus.connect(this.musicDuck);
        this.sfxDuck.connect(this.master);
        this.musicDuck.connect(this.master);
        this.voiceBus.connect(this.master);
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      if (this.loading) return;
      this.loading = true;
      const controller=this.loadController=new AbortController();
      const context=this.ctx;
      // The packed single-file build injects data URIs; the site fetches the original files.
      const embedded = (window as unknown as Record<string, unknown>).__SFX_DATA as
        | Record<string, string>
        | undefined;
      const pending = Object.entries(FILES).filter(([name])=>!this.buffers.has(name)&&(!DEFERRED.has(name)||this.requested.has(name)));
      await Promise.all(Array.from({length:2},async()=>{
        while(pending.length&&!controller.signal.aborted){
          const [name,file]=pending.shift()!;
          try {
            // Both src/audio.ts and the built assets/*.js live one directory
            // below the app root; nested review tools share the same bank.
            const moduleUrl = import.meta.url;
            const url = embedded?.[file] ?? new URL('../sfx/' + file, moduleUrl).href;
            const res = await fetch(url,{signal:controller.signal});
            const data = await res.arrayBuffer();
            if(controller.signal.aborted)break;
            const buffer=await context.decodeAudioData(data);
            if(!controller.signal.aborted)this.buffers.set(name,buffer);
          } catch {
            if(!controller.signal.aborted)console.warn('sfx: failed to load', file);
          }
        }
      }));
      this.loading=false;
    } catch {
      /* no audio — fine */
    }
  }

  /** Scope synchronous actor one-shots without changing user volume or loop channels. */
  withGain<T>(gain:number,work:()=>T,channel=''):T {
    const previous=this.emitterGain,previousChannel=this.emitterChannel;
    this.emitterGain=Number.isFinite(gain)?previous*Math.max(0,Math.min(1,gain)):0;this.emitterChannel=channel;
    try{return work();}finally{this.emitterGain=previous;this.emitterChannel=previousChannel;}
  }

  play(name: string, vol = 1, rate = 1, pitchVariance = 0.04): (()=>void)|undefined {
    try {
      const ctx = this.ctx;
      const request = name;
      const target = resolveSound(request);
      if (target === null) { this.report(request, null, this.emitterChannel, 'planned'); return; }
      name = target;
      const cue = cues.get(name);
      const buf = this.buffers.get(cue?.bank ?? name);
      const music=this.isMusic(name),bus=music?this.musicBus:this.sfxBus;
      if(!music)vol*=this.emitterGain;
      if (!ctx || !bus || !buf || ctx.state !== 'running') {
        this.report(request, name, this.emitterChannel, 'unavailable');
        return;
      }
      if (vol <= .001 || cue?.loop) return;
      const vocal = name === 'takeDamage' || name === 'death' || /^((grunt|yelp)[1-3])$/.test(request);
      if (vocal && name !== 'death' && ctx.currentTime - this.reactionTime < .36) return;
      // debounce: a blast breaking 6 crates shouldn't stack 6 full-gain hits
      const now = ctx.currentTime;
      const key=!music&&this.emitterChannel?`${this.emitterChannel}:${name}`:name;
      if (now - (this.lastPlay.get(key) ?? -1) < 0.04) return;
      if (this.lastPlay.size >= 512) {
        for (const [id, time] of this.lastPlay) if (now - time >= .04) this.lastPlay.delete(id);
      }
      this.lastPlay.set(key, now);
      if (vocal) {
        this.reaction?.();
        this.reactionTime = now;
      } else if (!music && this.attacks.size >= 16) {
        this.attacks.values().next().value?.();
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const jitter = Math.max(0, pitchVariance);
      src.playbackRate.value = rate * (1 - jitter + Math.random() * jitter * 2);
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(bus);
      let ended=false;
      const release = () => {
        if (ended) return;
        ended = true;
        this.attacks.delete(cancel);
        if (this.reaction === cancel) this.reaction = undefined;
        src.disconnect(); gain.disconnect();
      };
      const cancel = () => {
        if (ended) return;
        try { src.stop(); } catch { /* already finished */ }
        release();
      };
      src.onended = release;
      if (cue) src.start(0, cue.start, cue.duration);
      else if (attackOffset[name]) src.start(0, attackOffset[name]);
      else src.start();
      if (vocal) this.reaction = cancel;
      else if (!music) this.attacks.add(cancel);
      this.report(request, name, this.emitterChannel, 'play');
      return cancel;
    } catch {
      /* ignore */
    }
  }

  /** Ordinary launches use the original pitched second shoe recording. */
  playJump(second = false): void {
    const key = second ? 'doubleJump' : 'jump';
    const choices = this.jumpReferences?.[key];
    let stop: (() => void) | undefined;
    if (choices?.length) {
      let index = Math.floor(Math.random() * choices.length);
      if (index === this.previousJumpReference.get(key)) index = (index + 1) % choices.length;
      this.previousJumpReference.set(key, index);
      stop = this.play(choices[index], second ? .6 : .55, 1, 0);
    } else {
      stop = this.play('footstep2', second ? .6 : .55, second ? 1.8 : 1.5);
    }
    if (stop) this.jumpAudioPlays[key]++;
  }

  private async loadLocalJumpReferences(): Promise<void> {
    if (!import.meta.env?.DEV) return;
    await this.loadJumpReferenceAudio('/__jak-reference-audio/');
  }

  /** The comparison page opts in; ordinary gameplay keeps its sound bank. */
  async loadJumpReferenceAudio(base: string): Promise<void> {
    await this.preparation;
    if (this.jumpReferences || !this.ctx) return;
    this.jumpReferenceLoad ??= this.decodeJumpReferenceAudio(base).finally(() => {
      this.jumpReferenceLoad = null;
    });
    await this.jumpReferenceLoad;
  }

  private async decodeJumpReferenceAudio(base: string): Promise<void> {
    if (!this.ctx) return;
    try {
      const response = await fetch(base + 'manifest.json');
      if (!response.ok) return;
      const manifest = await response.json();
      const references = { jump: [] as string[], doubleJump: [] as string[] };
      // Install only after all six buffers decode, keeping fallback atomic.
      const decoded = new Map<string, AudioBuffer>();
      for (const key of ['jump', 'doubleJump'] as const) {
        const files: unknown = manifest[key];
        if (!Array.isArray(files) || files.length !== 3) return;
        for (const file of files) {
          if (typeof file !== 'string' || !/^jump(?:-double)?-[1-3]\.wav$/.test(file)) return;
          const sound = await fetch(base + file);
          if (!sound.ok) return;
          const name = 'local-reference:' + file;
          decoded.set(name, await this.ctx.decodeAudioData(await sound.arrayBuffer()));
          references[key].push(name);
        }
      }
      for (const [name, buffer] of decoded) this.buffers.set(name, buffer);
      this.jumpReferences = references;
      this.jumpAudioSource = base.startsWith('/__') ? 'Jak placeholders · local' : 'Jak placeholders';
    } catch { /* The regular project sounds remain available. */ }
  }

  /** Finite ambience shares loop cancellation on pause, navigation and hide. */
  playManaged(id:string,name:string,vol:number,rate=1):(()=>void)|undefined {
    this.managedShots.get(id)?.();
    if(this.ctx?.state!=='running')return;
    const stop=this.play(name,vol,rate,0);if(!stop)return;
    const cancel=()=>{stop();if(this.managedShots.get(id)===cancel)this.managedShots.delete(id);};
    this.managedShots.set(id,cancel);return cancel;
  }

  /**
   * A procedural one-shot through the SFX bus. `build` wires its own nodes into `out` and returns
   * the seconds until it has fallen silent; the bus connection is let go then.
   */
  synth(name:string,build:(ctx:AudioContext,out:GainNode,now:number)=>number,vol=1):void {
    try{
      const ctx=this.ctx,scale=vol*this.emitterGain;
      if(!ctx||!this.sfxBus||ctx.state!=='running'){this.report(name,name,this.emitterChannel,'unavailable');return;}
      if(scale<=.001)return;
      const out=ctx.createGain();out.gain.value=scale;out.connect(this.sfxBus);
      const seconds=build(ctx,out,ctx.currentTime);
      // A managed shot: a pause, a quit or a hidden tab silences it with the loops, mid-sound.
      const id=`synth:${name}:${++this.synthSerial}`;
      const release=()=>{if(this.managedShots.get(id)===cancel)this.managedShots.delete(id);try{out.disconnect();}catch{/* already gone */}};
      const cancel=()=>{
        try{out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setTargetAtTime(0,ctx.currentTime,.015);}catch{/* already gone */}
        if(this.managedShots.get(id)===cancel)this.managedShots.delete(id);
        window.setTimeout(release,90);
      };
      this.managedShots.set(id,cancel);
      window.setTimeout(release,Math.max(.05,seconds)*1000+150);
      this.report(name,name,this.emitterChannel,'play');
    }catch{/* Audio availability never owns the fight. */}
  }

  /** A short descending water impact and spray through the existing SFX bus. */
  waterPlop():void {
    try{
      if(!this.ctx||!this.sfxBus||this.emitterGain<=.001)return;
      const scale=this.emitterGain;
      const ctx=this.ctx,now=ctx.currentTime,gain=ctx.createGain(),tone=ctx.createOscillator();
      tone.type='sine';tone.frequency.setValueAtTime(420,now);tone.frequency.exponentialRampToValueAtTime(72,now+.19);
      gain.gain.setValueAtTime(.001*scale,now);gain.gain.linearRampToValueAtTime(.55*scale,now+.012);gain.gain.exponentialRampToValueAtTime(.001*scale,now+.3);
      tone.connect(gain);gain.connect(this.sfxBus);tone.onended=()=>{tone.disconnect();gain.disconnect();};tone.start(now);tone.stop(now+.32);
      const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.24),ctx.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2);
      const spray=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),wet=ctx.createGain();
      spray.buffer=buffer;filter.type='lowpass';filter.frequency.value=1700;wet.gain.value=.17*scale;
      spray.connect(filter);filter.connect(wet);wet.connect(this.sfxBus);
      spray.onended=()=>{spray.disconnect();filter.disconnect();wet.disconnect();};spray.start(now);
      this.report('waterPlop','waterPlop',this.emitterChannel,'play');
    }catch{/* Audio availability never owns the water contact. */}
  }

  /** A short, exact-pitch clock cue through the existing SFX mute/volume bus. */
  countdownBeep(): void {
    try {
      if (!this.ctx || !this.sfxBus) return;
      const now = this.ctx.currentTime, tone = this.ctx.createOscillator(), gain = this.ctx.createGain();
      tone.type = 'sine'; tone.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      tone.connect(gain); gain.connect(this.sfxBus);
      tone.onended = () => { tone.disconnect(); gain.disconnect(); };
      tone.start(now); tone.stop(now + 0.15);
      this.report('countdownBeep','countdownBeep',this.emitterChannel,'play');
    } catch { /* Audio availability never owns the run lifecycle. */ }
  }

  // Retire the outgoing texture under the next one. Pause/navigation uses
  // stopLoops instead, which tears down even the tails immediately.
  private tails = new Set<LoopChannel>();
  private retire(loop: LoopChannel): void {
    const now = this.ctx?.currentTime ?? 0;
    if (this.tails.size < 6 && loop.gain.gain.setTargetAtTime) {
      this.tails.add(loop);
      loop.gain.gain.setTargetAtTime(0, now, .012);
      loop.src.stop(now + .065);
    } else {
      loop.src.stop();
      loop.src.disconnect(); loop.gain.disconnect();
    }
  }

  // Managed loop channel: call every frame with the desired state.
  setLoop(id: string, name: string, active: boolean, vol: number, rate = 1): void {
    try {
      const ctx = this.ctx;
      const existing = this.loops.get(id);
      if (!active) this.observedLoops.delete(id);
      if (!active && !existing) return;
      const request = name;
      const target = resolveSound(request, id);
      const changed = active && this.onSound && this.observedLoops.get(id) !== request;
      if (target === null) {
        if (existing) { this.loops.delete(id); this.retire(existing); }
        if (changed) {
          this.observedLoops.set(id, request);
          this.report(request, null, id, 'planned');
        }
        return;
      }
      name = target;
      const bus = this.isMusic(name) ? this.musicBus : this.sfxBus;
      const cue = cues.get(name);
      const buf = this.buffers.get(cue?.bank ?? name);
      if (!active || !ctx || !bus || !buf || (cue && (!cue.loop || ctx.state !== 'running'))) {
        if (changed && !existing && this.observedLoops.get(id) !== '?' + request) {
          this.observedLoops.set(id, '?' + request);
          this.report(request, name, id, 'unavailable');
        }
        if (existing) {
          this.loops.delete(id);
          this.retire(existing);
        }
        return;
      }
      if (changed) {
        this.observedLoops.set(id, request);
        this.report(request, name, id, 'loop');
      }
      if (existing && existing.name === name) {
        if (existing.gain.gain.setTargetAtTime) {
          if (Math.abs(existing.volume - vol) > .001) {
            existing.gain.gain.setTargetAtTime(vol, ctx.currentTime, .024);
            existing.volume = vol;
          }
          if (Math.abs(existing.rate - rate) > .001) {
            existing.src.playbackRate.setTargetAtTime(rate, ctx.currentTime, .045);
            existing.rate = rate;
          }
        } else {
          existing.gain.gain.value = vol;
          existing.src.playbackRate.value = rate;
        }
        return;
      }
      if (existing) this.retire(existing);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = cue?.start ?? 0;
      // Some browser full-buffer loop paths repeat the final 128-frame render
      // block after the first pass. An explicit end at duration still hits
      // that path. Wrap one decoded sample earlier (about 23us at 44.1kHz).
      // Use the decoded buffer rate, not the WAV's original sample rate.
      src.loopEnd = cue ? cue.start + cue.duration : (buf.length > 1 ? buf.length - 1 : buf.length) / buf.sampleRate;
      src.playbackRate.value = rate;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(bus);
      const loop = { src, gain, name, volume: vol, rate };
      src.onended = () => { this.tails.delete(loop); src.disconnect(); gain.disconnect(); };
      if (gain.gain.setTargetAtTime) {
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(vol, ctx.currentTime, .013);
      }
      src.start(0, src.loopStart);
      this.loops.set(id, loop);
    } catch {
      /* ignore */
    }
  }

  setVolumes(options: { sfxVolume: number; musicVolume: number }): void {
    this.sfxVolume = options.sfxVolume;
    this.musicVolume = options.musicVolume;
    if (this.sfxBus) this.sfxBus.gain.value = this.sfxVolume;
    if (this.musicBus) this.musicBus.gain.value = this.musicVolume;
    if (this.voiceBus) this.voiceBus.gain.value = this.sfxVolume;
  }

  /** The spoken-line output: outside the one-shot cap, stopLoops() and the ducks. */
  get voice(): { ctx: AudioContext; bus: GainNode; volume: number } | null {
    return this.ctx && this.voiceBus ? { ctx: this.ctx, bus: this.voiceBus, volume: this.sfxVolume } : null;
  }

  /** Lower the world under speech; 1 restores it. Call on a change, not every frame. */
  duck(effects = 1, music = effects, seconds = .07): void {
    const now = this.ctx?.currentTime ?? 0;
    for (const [node, level] of [[this.sfxDuck, effects], [this.musicDuck, music]] as const) {
      if (!node) continue;
      if (node.gain.setTargetAtTime) {
        node.gain.cancelScheduledValues(now);
        node.gain.setTargetAtTime(level, now, seconds);
      } else node.gain.value = level;
    }
  }

  stopLoops(): void {
    for(const stop of this.managedShots.values())stop();
    this.managedShots.clear();
    this.observedLoops.clear();
    for (const loop of this.tails) {
      try { loop.src.stop(); loop.src.disconnect(); loop.gain.disconnect(); } catch { /* already ended */ }
    }
    this.tails.clear();
    for (const loop of this.loops.values()) {
      try {
        loop.src.stop();
        loop.src.disconnect();loop.gain.disconnect();
      } catch {
        // It may already have stopped between frames.
      }
    }
    this.loops.clear();
  }

  private isMusic(name: string): boolean {
    return name === 'uberMusic';
  }
}

export const sfx = new SfxEngine();
