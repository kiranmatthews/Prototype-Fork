import { Quaternion } from 'three';
import { clamp, CONTROLS, poses, type Control, type Weights } from '../character/coconutJoe/controls';
import type { CoconutJoe, Flex } from '../character/coconutJoe';

const elastic = ['compression','recoil','sway','bend'] as const;
const rotation = ['qx','qy','qz','qw'];
const position = ['x','y','z'];
const sliders = new Set<string>(CONTROLS);
const gestures = Object.entries(poses).map(([key,w]) => ({
  name:'Pose_'+key, weights:Object.entries(w) as [Control,number][],
}));

/** The file contains only values. Rebuild a canonical 48 kHz mono WAV
 * locally so a shared take never requests a remote soundtrack. */
function voice(pcm:unknown, samples:number) {
  if (pcm===undefined) return null;
  if (typeof pcm!=='string') throw new Error('Invalid voice');
  const data = atob(pcm);
  if (data.length!==samples*2) throw new Error('Mismatched voice length');
  const wav = new Uint8Array(44+data.length);
  const header = new DataView(wav.buffer);
  const put = (at:number,text:string) => wav.set(new TextEncoder().encode(text),at);
  put(0,'RIFF');
  header.setUint32(4,wav.length-8,true);
  put(8,'WAVEfmt ');
  header.setUint32(16,16,true);
  header.setUint16(20,1,true);
  header.setUint16(22,1,true);
  header.setUint32(24,48000,true);
  header.setUint32(28,96000,true);
  header.setUint16(32,2,true);
  header.setUint16(34,16,true);
  put(36,'data');
  header.setUint32(40,data.length,true);
  for (let i=0; i<data.length; i++) wav[i+44] = data.charCodeAt(i);
  return new Blob([wav], {type:'audio/wav'});
}

export type ArtistTake = ReturnType<typeof readTake>;

export function readTake(value:unknown) {
  const track = value as Record<string,unknown>;
  const {frames,channels,label} = track;
  if (track.character!=='Coconut Joe' || track.format!=='take' || track.version!==1 || track.fps!==60 ||
    typeof frames!=='number' || !Number.isInteger(frames) || frames<2 || frames>3601 ||
    typeof label!=='string' || !label.trim() || label.length>64 ||
    !channels || typeof channels!=='object' || Array.isArray(channels)) throw new Error('Invalid take');

  const ranges = new Map<string,number>();
  for (const key of [...CONTROLS,...gestures.map(g=>g.name)]) ranges.set(key,0);
  for (const key of [...rotation,...elastic]) ranges.set(key,1);
  for (const key of position) ranges.set(key,8);
  const curves = new Map<string,Float32Array>();
  for (const [key,curve] of Object.entries(channels)) {
    const limit = ranges.get(key);
    if (limit===undefined || !Array.isArray(curve) || curve.length!==frames ||
      !curve.every(n => Number.isFinite(n) && n>=-limit && n<=Math.max(limit,1))) throw new Error('Invalid curve');
    curves.set(key, Float32Array.from(curve));
  }
  const read = (key:string,i:number) => curves.get(key)?.[i] ?? (key==='qw'?1:0);
  const angles = Array.from({length:frames},(_,i)=>{
    const q = new Quaternion(read('qx',i),read('qy',i),read('qz',i),read('qw',i));
    if (Math.abs(q.lengthSq()-1)>.001) throw new Error('Invalid rotation');
    return q.normalize();
  });
  const animated = [...curves.keys()].filter(key=>sliders.has(key)) as Control[];
  const active = gestures.filter(g=>curves.has(g.name));
  return {
    label:label.trim(), duration:(frames-1)/60, sound:voice(track.pcm16,(frames-1)*800),
    apply(joe:CoconutJoe, seconds:number, overrides:Weights = {}) {
      const frame = clamp(seconds*60,0,frames-1);
      const a = Math.floor(frame), b = Math.min(a+1,frames-1), t = frame-a;
      const sample = (key:string) => read(key,a)*(1-t)+read(key,b)*t;
      const weights:Weights = {}, flex:Flex = {};
      for (const key of animated) weights[key] = sample(key);
      for (const {name,weights:pose} of active) {
        const gain = sample(name);
        for (const [key,v] of pose) weights[key] = clamp((weights[key]??0)+v*gain);
      }
      Object.assign(weights,overrides);
      for (const key of elastic) flex[key] = sample(key);
      joe.pivot.quaternion.slerpQuaternions(angles[a],angles[b],t);
      joe.pivot.position.set(sample('x'),sample('y'),sample('z'));
      joe.apply(weights,flex);
      return weights;
    },
  };
}
