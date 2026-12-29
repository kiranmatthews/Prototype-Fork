import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const audioUrl = new URL('../src/audio.ts', import.meta.url);
const bundle = await build({
  entryPoints: [fileURLToPath(audioUrl)], bundle: true, write: false, format: 'esm', target: 'es2020',
  define: { 'import.meta.url': JSON.stringify(audioUrl.href) },
});
const code = bundle.outputFiles[0].text;
const sources=[],tones=[];let decoding=0,peakDecoding=0,rejectResume=false,initialState='running';
class BufferSource {
  playbackRate={value:1}; loop=false; loopStart=0; loopEnd=0;
  starts=0; stops=0;
  connect(node){this.output=node}
  disconnect(){this.disconnected=true}
  start(){this.starts++}
  stop(){this.stops++}
}
const listeners=new Map();globalThis.window={addEventListener(type,fn){const list=listeners.get(type)??[];list.push(fn);listeners.set(type,list);}};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{}});
globalThis.AudioContext=class {
  state=initialState; currentTime=1; destination={};
  async suspend(){this.state='suspended'}
  async resume(){if(rejectResume)throw Error('audio output unavailable');this.state='running'}
  createGain(){return{gain:{value:1,setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}},connect(node){this.output=node},disconnect(){this.disconnected=true}}}
  createOscillator(){const tone={frequency:{setValueAtTime(v){this.value=v}},connect(node){this.output=node},start(at){this.started=at},stop(at){this.stopped=at},disconnect(){this.disconnected=true}};tones.push(tone);return tone}
  createBufferSource(){const node=new BufferSource();sources.push(node);return node}
  async decodeAudioData(){peakDecoding=Math.max(peakDecoding,++decoding);await Promise.resolve();decoding--;return{length:57932,sampleRate:44100,duration:57932/44100}}
};
const fetched=[];
globalThis.fetch=async url=>{fetched.push(url);return{arrayBuffer:async()=>new ArrayBuffer(0)};};
const {sfx}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
await sfx.prepare();
assert.ok(peakDecoding<=2,'startup audio decoder concurrency is bounded');
assert.equal(sfx.buffers.has('carlisleWater'),false,'long water bed loaded before its level requested it');
assert.equal(sfx.buffers.has('carlisleWind'),false,'long wind bed loaded before its level requested it');
const initialRequests=fetched.length;
await Promise.all([sfx.prepare(['carlisleWater','carlisleWind']),sfx.prepare(['carlisleWater'])]);
assert.equal(fetched.length,initialRequests+2,'repeated level preparation duplicated its downloads');
assert.ok(sfx.buffers.has('carlisleWater')&&sfx.buffers.has('carlisleWind'));
assert.ok(peakDecoding<=2,'deferred ambience exceeded the decoder limit');
const trashcanCues = ['trashcanCrush', 'trashcanFall', 'trashcanLid'];
assert.ok(trashcanCues.every(cue => !sfx.buffers.has(cue)), 'other courses skip the trashcan recordings');
await sfx.prepare(trashcanCues);
assert.ok(trashcanCues.every(cue => sfx.buffers.has(cue)), 'a trashcan course decodes all three recordings');

sfx.countdownBeep();
assert.equal(tones[0].type,'sine');assert.equal(tones[0].frequency.value,880);
assert.ok(Math.abs(tones[0].stopped-tones[0].started-.15)<1e-9);
sfx.setVolumes({sfxVolume:0,musicVolume:1});sfx.countdownBeep();
assert.equal(tones[1].output.output.gain.value,0,'clock cue bypassed SFX mute');
tones[0].onended();assert.equal(tones[0].disconnected,true);assert.equal(tones[0].output.disconnected,true);
sfx.setVolumes({sfxVolume:1,musicVolume:1});
// User volume scales both ongoing loops and new cues without changing their
// authored mix, playback rate or phase. Music and SFX stay independent.
sfx.setLoop('volume-test-sfx','skateLoop',true,.5,1);
sfx.setLoop('volume-test-music','uberMusic',true,.65,1);
const sfxLoop=sfx.loops.get('volume-test-sfx'),musicLoop=sfx.loops.get('volume-test-music');
for(let step=0;step<=10;step++){
  sfx.setVolumes({sfxVolume:step/10,musicVolume:(10-step)/10});
  assert.equal(sfxLoop.gain.output.gain.value,step/10);
  assert.equal(musicLoop.gain.output.gain.value,(10-step)/10);
  assert.equal(sfxLoop.gain.gain.value,.5);
  assert.equal(musicLoop.gain.gain.value,.65);
  assert.equal(sfxLoop.src.starts,1);assert.equal(sfxLoop.src.stops,0);
  assert.equal(musicLoop.src.starts,1);assert.equal(musicLoop.src.stops,0);
  sfx.countdownBeep();assert.equal(tones.at(-1).output.output.gain.value,step/10);
}
sfx.stopLoops();sfx.setVolumes({sfxVolume:1,musicVolume:1});
for(const [length,sampleRate] of [[15764,12000],[57932,44100],[63056,48000],[2,48000],[1,48000]]){
  const buffer={length,sampleRate,duration:length/sampleRate};sfx.buffers.set('grindLoop',buffer);
  sfx.setLoop('grind','grindLoop',true,.55,1);
  const channel=sfx.loops.get('grind'),node=channel.src;
  assert.equal(node.buffer,buffer);assert.equal(node.loop,true);assert.equal(node.loopStart,0);
  assert.equal(node.loopEnd,(length>1?length-1:length)/sampleRate);
  assert.ok(node.loopEnd>0&&node.loopEnd<=buffer.duration);
  if(length>1)assert.ok(node.loopEnd<buffer.duration,'full-buffer end can stall on one render block');
  for(let frame=0;frame<500;frame++)sfx.setLoop('grind','grindLoop',true,.55,1);
  assert.equal(sfx.loops.get('grind').src,node,'steady grind restarted the sound');
  assert.equal(node.starts,1);assert.equal(node.playbackRate.value,1);assert.equal(channel.gain.gain.value,.55);
  sfx.setLoop('grind','grindLoop',true,.4,.3);
  assert.equal(node.playbackRate.value,.3,'rate updates accumulated instead of assigning');
  assert.equal(node.loopEnd,(length>1?length-1:length)/sampleRate,'rate update changed the source-time loop boundary');
  sfx.setLoop('grind','grindLoop',false,.55,1);
  assert.equal(node.stops,1);assert.equal(sfx.loops.has('grind'),false);
  assert.equal(node.disconnected,true);assert.equal(channel.gain.disconnected,true,'stopped loop gain must leave the audio graph');
}
// All managed channels share this guard, including pitched rumble and music.
for(const [id,name,rate] of [['skate','skateLoop',1.1],['wallride','wallrideLoop',1.15],['boulder','grindLoop',.3],['uber','uberMusic',1]]){
  sfx.setLoop(id,name,true,.5,rate);
  const node=sfx.loops.get(id).src;
  assert.equal(node.playbackRate.value,rate);assert.ok(node.loopEnd>0);
  if(node.buffer.length>1)assert.ok(node.loopEnd<node.buffer.duration);
}
sfx.stopLoops();assert.equal(sfx.loops.size,0);
const count=sources.length;
sfx.play('railLand',.7,1,0);
assert.equal(sources.length,count+1);assert.equal(sources.at(-1).loop,false,'one-shot impacts must remain full-length');
assert.equal(sources.at(-1).loopEnd,0);
sources.at(-1).onended();assert.equal(sources.at(-1).disconnected,true);assert.equal(sources.at(-1).output.disconnected,true,'completed one-shot gain must leave the graph');
// Distant thunder is a finite source, cancelled by the existing pause/hide path.
sfx.ctx.currentTime+=.1;const cancelThunder=sfx.playManaged('storm','rooftopThunder',.3,.96),thunder=sources.at(-1);
assert.equal(typeof cancelThunder,'function');assert.equal(thunder.loop,false);assert.equal(thunder.playbackRate.value,.96);
sfx.stopLoops();assert.equal(thunder.stops,1);assert.equal(sfx.managedShots.size,0);assert.equal(thunder.disconnected,true);
cancelThunder();assert.equal(thunder.stops,1,'Repeated storm teardown must not stop an ended source twice');
sfx.ctx.state='suspended';const beforeSuspendedStorm=sources.length;
assert.equal(sfx.playManaged('storm','rooftopThunder',.3),undefined);assert.equal(sources.length,beforeSuspendedStorm,'Autoplay suspension must not queue old thunder');sfx.ctx.state='running';
// Rival one-shots are quieter without stealing the hero's matching cue or changing settings.
sfx.ctx.currentTime+=.1;const beforeScoped=sources.length;
sfx.withGain(0,()=>sfx.play('railLand',.7,1,0),'test-source');assert.equal(sources.length,beforeScoped);
sfx.withGain(.2,()=>sfx.play('railLand',.7,1,0),'test-source');assert.ok(Math.abs(sources.at(-1).output.gain.value-.14)<1e-9);
sfx.play('railLand',.7,1,0);assert.equal(sources.length,beforeScoped+2);assert.equal(sources.at(-1).output.gain.value,.7);
assert.throws(()=>sfx.withGain(.1,()=>{throw new Error('scope exit');},'test-source'));
sfx.ctx.currentTime+=.1;sfx.play('railLand',.7,1,0);assert.equal(sources.at(-1).output.gain.value,.7);
// Of two of the same sound within 40 ms the second is one too many, unless it is clearly the louder: hammers on one clock
// strike together all over a course, and the one beside him must be heard whichever of them comes first.
sfx.ctx.currentTime+=.1;const beforeTwins=sources.length;
sfx.play('railLand',.002,1,0);sfx.play('railLand',.2,1,0);
assert.equal(sources.length,beforeTwins+2,'a far twin silenced the near one');assert.equal(sources.at(-1).output.gain.value,.2);
for(const vol of [.2,.15,.27,.002])sfx.play('railLand',vol,1,0);
assert.equal(sources.length,beforeTwins+2,'equal sounds of one blast must stay a single one');
sfx.ctx.currentTime+=.05;sfx.play('railLand',.15,1,0);assert.equal(sources.length,beforeTwins+3);
let requests=0;
globalThis.fetch=async(_url,{signal})=>{requests++;return new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true});});};
const interrupted=new sfx.constructor();await Promise.resolve();assert.equal(requests,2);
interrupted.prepare(['carlisleWater','carlisleWind']);
for(const listener of listeners.get('pagehide'))listener({persisted:false});await interrupted.prepare();
assert.equal(requests,2,'leaving the game cancels queued fetches before a detached document can start them');assert.equal(interrupted.buffers.size,0);
globalThis.fetch=async()=>({arrayBuffer:async()=>new ArrayBuffer(0)});
for(const listener of listeners.get('pageshow'))listener({persisted:true});await interrupted.prepare();assert.ok(interrupted.buffers.size>30,'back-forward restoration resumes missing sounds');
assert.ok(interrupted.buffers.has('carlisleWater')&&interrupted.buffers.has('carlisleWind'),'back-forward restoration lost queued ambience requests');
interrupted.ctx.suspend=()=>new Promise(()=>{});
assert.equal(await Promise.race([interrupted.prepareToLeave().then(()=>true),new Promise(resolve=>setTimeout(()=>resolve(false),100))]),true,'gesture-blocked Safari audio suspension must not block navigation');
const resumeRejections=[];
const onRejected=error=>resumeRejections.push(error.message);
process.on('unhandledRejection',onRejected);
try {
  initialState='suspended';rejectResume=true;
  const unavailable=new sfx.constructor();await unavailable.prepare();
  await new Promise(resolve=>setImmediate(resolve));
  unavailable.unlock();await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(resumeRejections,[],'device failures in startup and gesture resume must be handled');
  assert.equal(unavailable.ctx.state,'suspended');
  rejectResume=false;unavailable.unlock();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(unavailable.ctx.state,'running','a later unlock retries after the device returns');
  const count=sources.length;unavailable.play('railLand',.7,1,0);
  assert.equal(sources.length,count+1,'recovery must retain decoded sound buffers');
} finally {process.off('unhandledRejection',onRejected);initialState='running';rejectResume=false;}
console.log('Validated audio loops, bounded decoding, navigation, asynchronous device failure handling and successful retry.');
