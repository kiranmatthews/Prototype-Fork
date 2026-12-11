import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const replay = JSON.parse(await readFile(new URL('./fixtures/treehouse-skate-audio-replay.json', import.meta.url), 'utf8'));
// This recording belongs to the old beach-start layout. Keep its geometry
// immutable while running the current player/audio code. The intact ragdoll
// intentionally diverges after frame 2229; audio's movement proof ends there.
const recordedLevel = JSON.parse(gunzipSync(await readFile(new URL('./fixtures/treehouse-skate-audio-level.json.gz', import.meta.url))).toString('utf8'));
await withBlockworksRuntime(async r => {
  const { Replayer } = await r.server.ssrLoadModule('/src/replay.ts');
  const { sfx } = await r.server.ssrLoadModule('/src/audio.ts');
  const replayer = new Replayer(), input = {}, sounds = [], samples = [], movement = createHash('sha256');
  const originalPlay = sfx.play;
  sfx.play = name => sounds.push({ frame: replayer.frame, name });
  replayer.begin(replay);
  try {
    for (let frame = 1; frame <= replay.frames; frame++) {
      assert.ok(replayer.feed(input, r.p.camDir)); r.tick(input);
      const p = r.p;
      if(frame<2229)movement.update(JSON.stringify([p.state, p.grounded, p.boardRolling, p.sliding, p.speed, p.vVel, p.pos.y]));
      samples.push({ frame, rolling: p.skateSoundRolling,
        raw: p.state === 'ride' && p.grounded && p.boardRolling && !p.sliding && Math.abs(p.speed) > .3 });
      if (input.jumpReleased && p.state === 'air' && p.vVel > 2)
        assert.equal(p.skateSoundRolling, false, `jump ${frame}: wheels must stop immediately`);
      if (!p.boardRolling || p.sliding || Math.abs(p.speed) <= .3 || p.isBailing)
        assert.equal(p.skateSoundRolling, false, `frame ${frame}: inactive wheels must stay silent`);
    }
    const windows = [[1299, 1302, 3], [1980, 2022, 5]];
    for (const [first, last, gaps] of windows) {
      const section = samples.slice(first - 1, last);
      assert.ok(section.filter(s => !s.raw).length >= gaps, 'fixture must still exercise contact chatter');
      assert.ok(section.every(s => s.rolling), `wheel loop restarted at contact gaps ${first}-${last}`);
      assert.deepEqual(sounds.filter(s => s.name === 'skateTransition' && s.frame >= first && s.frame <= last), [],
        'tiny ground gaps must not stack landing sounds');
    }
    const landings = sounds.filter(s => s.name === 'skateTransition').map(s => s.frame);
    assert.deepEqual(landings.filter(frame=>frame<2229), [682, 778, 819], 'original pre-bail landing sounds must survive');
    assert.ok(landings.includes(3285),'landing sounds must resume after bail recovery');
    // Replayed against unmodified controller 95bf6924 before integrating material audio:
    // every movement sample before the first bail is still byte-identical.
    assert.equal(movement.digest('hex'), 'd2d88636147f6cb816c9181d6b68538051d1feed203797a07acff5f83350d91c',
      'audio filtering must preserve the original pre-bail movement');

    // Exercise exits not covered by this recording, including low-speed
    // jumps (coyote is closed), long shallow falls, rails and respawns.
    const getter = Object.getOwnPropertyDescriptor(r.Player.prototype, 'skateSoundRolling').get;
    const contact = Object.getOwnPropertyDescriptor(r.Player.prototype, 'skateSoundContact').get;
    const sample = { state: 'air', grounded: false, freeSkate: true, sliding: false,
      isBailing: false, speed: 12, coyoteTimer: .1, airborneT: 1 / 60, vVel: 0,
      get skateSoundContact() { return contact.call(this); } };
    assert.equal(getter.call(sample), true);
    for (const patch of [{ coyoteTimer: 0 }, { airborneT: .1 }, { vVel: 3 }, { vVel: -3 },
      { state: 'grind' }, { state: 'dead' }, { state: 'hang' }, { freeSkate: false },
      { sliding: true }, { isBailing: true }, { speed: .3 }])
      assert.equal(getter.call({ ...sample, ...patch, get skateSoundContact() { return contact.call(this); } }), false,
        `audio must stop for ${JSON.stringify(patch)}`);
    console.log(`PASS ${replay.frames} replay frames: both pre-bail contact gaps remain uninterrupted, real landing sounds survive recovery, and all 2228 pre-bail movement samples match the published controller.`);
  } finally { replayer.end(); sfx.play = originalPlay; }
}, { modulePath: '/src/levels/treehouse-trail.ts', source: () => recordedLevel,
  levelId: 'treehouse-trail', endlessDeaths: true });
