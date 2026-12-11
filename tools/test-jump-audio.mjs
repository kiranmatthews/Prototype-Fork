import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const url = new URL('../src/audio.ts', import.meta.url);
const bank = JSON.parse(await readFile(new URL('../src/playerFoley.json',import.meta.url),'utf8'));
async function compile(dev) {
  return (await build({entryPoints:[fileURLToPath(url)],bundle:true,write:false,format:'esm',
    define:{'import.meta.url':JSON.stringify(url.href),'import.meta.env':JSON.stringify({DEV:dev,VITE_JAK_REFERENCE_AUDIO:false})},
  })).outputFiles[0].text;
}
const code = await compile(true);
const nodes = [], fetched = [];
const manifest = {jump: ['jump-1.wav', 'jump-2.wav', 'jump-3.wav'],
  doubleJump: ['jump-double-1.wav', 'jump-double-2.wav', 'jump-double-3.wav']};
let failedFile = '';
globalThis.window = {addEventListener() {}};
Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {}});
globalThis.AudioContext = class {
  state = 'running'; currentTime = 1; destination = {};
  createGain() {return {gain: {value: 1}, connect() {}, disconnect() {}};}
  createBufferSource() {
    const node = {playbackRate: {value: 1}, connect() {}, disconnect() {}, start(when,offset,duration) {this.started = true;this.slice=[offset,duration];}, stop() {}};
    nodes.push(node); return node;
  }
  async decodeAudioData(bytes) {return {bytes, duration: .3};}
};
globalThis.fetch = async url => {
  fetched.push(String(url));
  return {ok: !String(url).endsWith(failedFile || '\0'), json: async () => manifest,
    arrayBuffer: async () => new ArrayBuffer(8)};
};
const {sfx} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
await sfx.prepare();
sfx.playJump();
assert.equal(nodes.at(-1).buffer, sfx.buffers.get('player/actions'));
assert.deepEqual(nodes.at(-1).slice,bank.actions.jump.slice(0,2));
assert.ok(Math.abs(nodes.at(-1).playbackRate.value - 1) <= .036);
sfx.ctx.currentTime += .1; sfx.playJump(true);
assert.deepEqual(nodes.at(-1).slice,bank.actions.doubleJump.slice(0,2));
assert.notEqual(bank.actions.jump[0],bank.actions.doubleJump[0]);
assert.ok(Math.abs(nodes.at(-1).playbackRate.value - 1) <= .036);
assert.ok(!fetched.some(url => url.includes('__jak-reference')), 'local audio requested without the dev opt-in');

failedFile = 'jump-double-2.wav'; await sfx.loadLocalJumpReferences();
assert.equal(sfx.jumpAudioSource, 'Project sounds');
assert.equal(sfx.jumpReferences, null, 'partial bank replaced the reliable fallback');
failedFile = ''; await sfx.loadLocalJumpReferences();
assert.equal(sfx.jumpAudioSource, 'Jak placeholders · local');
for (const second of [false, true]) {
  let previous;
  for (let i = 0; i < 12; i++) {
    sfx.ctx.currentTime += .1; sfx.playJump(second);
    const node = nodes.at(-1), key = second ? 'doubleJump' : 'jump';
    assert.ok(node.started && sfx.jumpReferences[key].some(name => sfx.buffers.get(name) === node.buffer));
    assert.notEqual(node.buffer, previous, 'source variation repeated immediately');
    assert.equal(node.playbackRate.value, 1, 'source pitch was randomized twice');
    previous = node.buffer;
  }
}
assert.deepEqual(sfx.jumpAudioPlays, {jump: 13, doubleJump: 13});

const productionCode = await compile(false);
const {sfx: production} = await import(`data:text/javascript;base64,${Buffer.from(productionCode).toString('base64')}`);
await production.prepare();
const beforeOptIn = fetched.length;
await production.loadLocalJumpReferences();
assert.equal(fetched.length, beforeOptIn, 'production requested the private development endpoint');
assert.equal(production.jumpAudioSource, 'Project sounds');
await Promise.all([
  production.loadJumpReferenceAudio('./motion-study/jak/audio/'),
  production.loadJumpReferenceAudio('./motion-study/jak/audio/'),
]);
assert.equal(production.jumpAudioSource, 'Jak placeholders');
assert.equal(fetched.length - beforeOptIn, 7, 'concurrent playtest opt-ins duplicated the bank load');
assert.ok(fetched.slice(beforeOptIn).every(url => url.startsWith('./motion-study/jak/audio/')));
production.playJump(true);
assert.ok(production.jumpReferences.doubleJump.some(name => production.buffers.get(name) === nodes.at(-1).buffer));
console.log('PASS semantic launch cues, original fallback, atomic local and published opt-in banks, non-repeating variants, source pitch and shared loading.');
