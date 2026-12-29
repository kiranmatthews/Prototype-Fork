import { sfx } from '../audio';

// THE SOUND OF A MOUNTAIN. Nothing here is a recording: a blow is a falling
// sine under a burst of filtered noise, his voice is two sawtooths growling
// through a moving formant, fire is noise with a flutter. Every sound goes out
// through the game's effects bus, so the player's volume and mute own it.

let noiseOwner: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function noise(ctx: AudioContext): AudioBuffer {
  if (noiseOwner === ctx && noiseBuffer) return noiseBuffer;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
  let s = 0x1f3d5b79;
  for (let i = 0; i < data.length; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    data[i] = ((s >>> 0) / 4294967295) * 2 - 1;
  }
  noiseOwner = ctx; noiseBuffer = buffer;
  return buffer;
}

export interface Hiss {
  type: BiquadFilterType;
  /** Filter frequency at the start and the end, Hz. */
  from: number; to: number;
  q?: number;
  gain: number;
  attack: number;
  /** Seconds the sound holds before it decays. */
  hold?: number;
  decay: number;
  at?: number;
}

/** A band of noise with a swept filter and one envelope. */
export function hiss(ctx: AudioContext, out: AudioNode, now: number, h: Hiss): AudioParam {
  const start = now + (h.at ?? 0), hold = h.hold ?? 0, end = start + h.attack + hold + h.decay;
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  source.buffer = noise(ctx); source.loop = true;
  source.loopStart = Math.random() * 1.2;
  filter.type = h.type; filter.Q.value = h.q ?? 0.8;
  filter.frequency.setValueAtTime(Math.max(20, h.from), start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, h.to), end);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(h.gain, start + h.attack);
  gain.gain.setValueAtTime(h.gain, start + h.attack + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  source.connect(filter); filter.connect(gain); gain.connect(out);
  source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  source.start(start, Math.random()); source.stop(end + 0.02);
  return gain.gain;
}

export interface Tone {
  type?: OscillatorType;
  from: number; to: number;
  gain: number;
  attack?: number;
  decay: number;
  at?: number;
  /** Seconds the pitch takes to fall; defaults to the whole length. */
  glide?: number;
}

export function tone(ctx: AudioContext, out: AudioNode, now: number, t: Tone): OscillatorNode {
  const start = now + (t.at ?? 0), attack = t.attack ?? 0.006, end = start + attack + t.decay;
  const oscillator = ctx.createOscillator(), gain = ctx.createGain();
  oscillator.type = t.type ?? 'sine';
  oscillator.frequency.setValueAtTime(Math.max(1, t.from), start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, t.to), start + (t.glide ?? attack + t.decay));
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(t.gain, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(gain); gain.connect(out);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  oscillator.start(start); oscillator.stop(end + 0.02);
  return oscillator;
}

/** His throat: two sawtooths and a sub through a formant that opens and closes, shaken by a growl. */
export function throat(ctx: AudioContext, out: AudioNode, now: number, seconds: number, pitch: number, gain: number, fall: number): void {
  const end = now + seconds;
  const body = ctx.createGain(), formant = ctx.createBiquadFilter(), lid = ctx.createBiquadFilter(), growl = ctx.createGain();
  formant.type = 'bandpass'; formant.Q.value = 1.6;
  formant.frequency.setValueAtTime(260, now);
  formant.frequency.linearRampToValueAtTime(760, now + seconds * 0.28);
  formant.frequency.linearRampToValueAtTime(330, end);
  lid.type = 'lowpass'; lid.Q.value = 0.5;
  lid.frequency.setValueAtTime(500, now);
  lid.frequency.linearRampToValueAtTime(2100, now + seconds * 0.3);
  lid.frequency.linearRampToValueAtTime(380, end);
  body.gain.setValueAtTime(0.0001, now);
  body.gain.linearRampToValueAtTime(gain, now + Math.min(0.22, seconds * 0.2));
  body.gain.setValueAtTime(gain, now + seconds * 0.62);
  body.gain.exponentialRampToValueAtTime(0.0001, end);
  // The growl: the whole voice chopped at a rate that rises with effort.
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.type = 'sawtooth'; lfo.frequency.setValueAtTime(17, now); lfo.frequency.linearRampToValueAtTime(31, now + seconds * 0.4);
  lfo.frequency.linearRampToValueAtTime(14, end);
  depth.gain.value = 0.42; growl.gain.value = 0.58;
  lfo.connect(depth); depth.connect(growl.gain);
  const voices: OscillatorNode[] = [lfo];
  for (const [ratio, level, type] of [[1, 0.5, 'sawtooth'], [1.503, 0.34, 'sawtooth'], [0.5, 0.6, 'sine'], [2.02, 0.16, 'square']] as const) {
    const oscillator = ctx.createOscillator(), level_ = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(pitch * ratio * 0.86, now);
    oscillator.frequency.linearRampToValueAtTime(pitch * ratio * 1.12, now + seconds * 0.24);
    oscillator.frequency.exponentialRampToValueAtTime(pitch * ratio * fall, end);
    level_.gain.value = level;
    oscillator.connect(level_);
    level_.connect(ratio === 0.5 ? body : formant);
    if (ratio !== 0.5) level_.connect(lid);
    voices.push(oscillator);
  }
  formant.connect(growl); lid.connect(growl); growl.connect(body); body.connect(out);
  for (const oscillator of voices) { oscillator.start(now); oscillator.stop(end + 0.05); }
  voices[0].onended = () => {
    for (const node of [formant, lid, growl, body, depth]) node.disconnect();
    for (const oscillator of voices) oscillator.disconnect();
  };
  hiss(ctx, out, now, { type: 'bandpass', from: 500, to: 1300, q: 0.7, gain: gain * 0.34, attack: seconds * 0.2, hold: seconds * 0.3, decay: seconds * 0.5 });
}

export const colossusVoice = {
  /** A palm on the hull. */
  slam(strength = 1): void {
    sfx.synth('colossusSlam', (ctx, out, now) => {
      tone(ctx, out, now, { from: 96, to: 24, gain: 1.15, decay: 1.05, glide: 0.5 });
      tone(ctx, out, now, { type: 'triangle', from: 210, to: 46, gain: 0.5, decay: 0.34 });
      hiss(ctx, out, now, { type: 'lowpass', from: 1700, to: 90, gain: 0.95, attack: 0.004, decay: 0.75 });
      hiss(ctx, out, now, { type: 'highpass', from: 2600, to: 5200, gain: 0.3, attack: 0.002, decay: 0.09 });
      return 1.3;
    }, 0.9 * strength);
  },
  /** Lava thrown up: a hot hiss over a wet thump. */
  splash(strength = 1): void {
    sfx.synth('colossusSplash', (ctx, out, now) => {
      tone(ctx, out, now, { from: 150, to: 44, gain: 0.55, decay: 0.5 });
      hiss(ctx, out, now, { type: 'bandpass', from: 900, to: 2400, q: 0.6, gain: 0.5, attack: 0.03, decay: 1.2 });
      hiss(ctx, out, now, { type: 'highpass', from: 4200, to: 6800, gain: 0.26, attack: 0.08, hold: 0.3, decay: 1.5 });
      return 2;
    }, 0.6 * strength);
  },
  roar(seconds = 2.1): void {
    sfx.synth('colossusRoar', (ctx, out, now) => { throat(ctx, out, now, seconds, 62, 0.72, 0.6); return seconds + 0.2; }, 0.85);
  },
  /** Beaten: his long howl as he sinks. */
  howl(seconds = 1.5): void {
    sfx.synth('colossusHowl', (ctx, out, now) => { throat(ctx, out, now, seconds, 104, 0.7, 0.42); return seconds + 0.2; }, 0.8);
  },
  /** He has the rider: four slow heaves out of his chest. */
  laugh(): void {
    sfx.synth('colossusLaugh', (ctx, out, now) => {
      for (let i = 0; i < 4; i++) throat(ctx, out, now + i * 0.34, 0.27, 60 - i * 4, 0.5 - i * 0.05, 0.72);
      return 1.6;
    }, 0.7);
  },
  /** A short warning from deep in his chest as he winds up. */
  grunt(): void {
    sfx.synth('colossusGrunt', (ctx, out, now) => { throat(ctx, out, now, 0.6, 50, 0.5, 0.8); return 0.8; }, 0.6);
  },
  /** Stone dragged along stone. */
  scrape(seconds: number): void {
    sfx.synth('colossusScrape', (ctx, out, now) => {
      const level = hiss(ctx, out, now, { type: 'bandpass', from: 520, to: 1900, q: 1.4, gain: 0.5, attack: 0.12, hold: Math.max(0, seconds - 0.5), decay: 0.4 });
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.type = 'square'; lfo.frequency.value = 41; depth.gain.value = 0.22;
      lfo.connect(depth); depth.connect(level);
      lfo.start(now); lfo.stop(now + seconds + 0.1);
      lfo.onended = () => { lfo.disconnect(); depth.disconnect(); };
      tone(ctx, out, now, { type: 'sawtooth', from: 44, to: 38, gain: 0.22, attack: 0.15, decay: seconds });
      return seconds + 0.3;
    }, 0.7);
  },
  /** He draws breath: the air goes his way. */
  inhale(seconds: number): void {
    sfx.synth('colossusInhale', (ctx, out, now) => {
      hiss(ctx, out, now, { type: 'bandpass', from: 220, to: 1700, q: 2.2, gain: 0.55, attack: seconds * 0.85, decay: 0.12 });
      tone(ctx, out, now, { from: 38, to: 70, gain: 0.3, attack: seconds * 0.8, decay: 0.2, glide: seconds });
      return seconds + 0.3;
    }, 0.7);
  },
  fire(seconds: number): void {
    sfx.synth('colossusFire', (ctx, out, now) => {
      const level = hiss(ctx, out, now, { type: 'lowpass', from: 2400, to: 900, gain: 0.8, attack: 0.07, hold: Math.max(0, seconds - 0.2), decay: 0.6 });
      const lfo = ctx.createOscillator(), depth = ctx.createGain();
      lfo.type = 'triangle'; lfo.frequency.value = 12.5; depth.gain.value = 0.2;
      lfo.connect(depth); depth.connect(level);
      lfo.start(now); lfo.stop(now + seconds + 0.7);
      lfo.onended = () => { lfo.disconnect(); depth.disconnect(); };
      hiss(ctx, out, now, { type: 'bandpass', from: 240, to: 170, q: 1.1, gain: 0.7, attack: 0.1, hold: Math.max(0, seconds - 0.2), decay: 0.7 });
      tone(ctx, out, now, { type: 'sawtooth', from: 58, to: 46, gain: 0.3, attack: 0.1, decay: seconds + 0.4 });
      return seconds + 0.9;
    }, 0.8);
  },
  /** The hull throws its rider. */
  kick(): void {
    sfx.synth('colossusKick', (ctx, out, now) => {
      tone(ctx, out, now, { from: 58, to: 190, gain: 0.55, decay: 0.42, glide: 0.3 });
      hiss(ctx, out, now, { type: 'bandpass', from: 500, to: 3600, q: 1.2, gain: 0.34, attack: 0.05, decay: 0.5 });
      return 0.7;
    }, 0.7);
  },
  /** A stomp on the back of his hand. */
  stung(): void {
    sfx.synth('colossusStung', (ctx, out, now) => {
      for (const [pitch, level, at] of [[1318, 0.3, 0], [1976, 0.22, 0.012], [2637, 0.2, 0.02], [3951, 0.12, 0.035], [988, 0.2, 0.05]] as const)
        tone(ctx, out, now, { type: 'triangle', from: pitch, to: pitch * 0.94, gain: level, decay: 0.9, at });
      hiss(ctx, out, now, { type: 'highpass', from: 3000, to: 7000, gain: 0.55, attack: 0.002, decay: 0.22 });
      tone(ctx, out, now, { from: 170, to: 40, gain: 0.9, decay: 0.5 });
      return 1.1;
    }, 0.85);
  },
  /** The heel of the palm lands first. The fingers follow in a tight
   * cluster of slaps. Leave space for the yelp on the way back up. */
  slap(): void {
    sfx.synth('colossusSlap', (ctx, out, now) => {
      tone(ctx, out, now, { from: 281, to: 64, gain: .72, glide: .073, decay: .245 });
      hiss(ctx, out, now, { type: 'bandpass', from: 984, to: 302, q: .83, gain: 1.16, attack: .002, decay: .103 });
      for (const at of [.009, .018, .033])
        hiss(ctx, out, now, { type: 'bandpass', from: 3760, to: 1040, q: .93, gain: .65, attack: .001, decay: .055, at });
      return .37;
    }, .82);
  },
  /** The sight over a flat hand lights: the moment to strike. */
  opening(): void {
    sfx.synth('colossusOpening', (ctx, out, now) => {
      tone(ctx, out, now, { type: 'triangle', from: 660, to: 1320, gain: 0.2, attack: 0.03, decay: 0.5, glide: 0.2 });
      tone(ctx, out, now, { type: 'sine', from: 990, to: 1980, gain: 0.12, attack: 0.03, decay: 0.6, glide: 0.2, at: 0.05 });
      return 0.8;
    }, 0.6);
  },
  /** Stone giving way. */
  crack(): void {
    sfx.synth('colossusCrack', (ctx, out, now) => {
      for (let i = 0; i < 6; i++) {
        const at = i * 0.07 + Math.random() * 0.05;
        hiss(ctx, out, now, { type: 'highpass', from: 1500 + Math.random() * 1500, to: 900, gain: 0.5 - i * 0.05, attack: 0.002, decay: 0.07, at });
      }
      tone(ctx, out, now, { from: 120, to: 36, gain: 0.7, decay: 0.7 });
      return 1;
    }, 0.8);
  },
  /** A long way down, and all of him. */
  collapse(seconds = 4): void {
    sfx.synth('colossusCollapse', (ctx, out, now) => {
      hiss(ctx, out, now, { type: 'lowpass', from: 420, to: 70, gain: 1, attack: 0.5, hold: seconds * 0.4, decay: seconds * 0.6 });
      tone(ctx, out, now, { type: 'sawtooth', from: 60, to: 21, gain: 0.5, attack: 0.3, decay: seconds, glide: seconds });
      for (let i = 0; i < 5; i++) hiss(ctx, out, now, { type: 'bandpass', from: 700, to: 200, q: 0.9, gain: 0.5, attack: 0.01, decay: 0.5, at: 0.4 + i * seconds * 0.16 });
      return seconds + 1;
    }, 0.9);
  },
  /** The hull dropping through the air. */
  fall(seconds: number): void {
    sfx.synth('colossusFall', (ctx, out, now) => {
      hiss(ctx, out, now, { type: 'bandpass', from: 380, to: 1900, q: 1.5, gain: 0.5, attack: seconds * 0.9, decay: 0.15 });
      return seconds + 0.3;
    }, 0.6);
  },
};
