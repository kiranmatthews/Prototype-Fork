import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { createServer } from 'vite';

// The portrait sampler uses equal square cells. Don't silently
// ship a flattened preview, missing row or lower-resolution replacement.
for (const [id, cols, rows, size] of [['luke', 3, 3, 448], ['petra', 4, 2, 448], ['hank', 4, 3, 448], ['utu', 4, 3, 448], ['tide', 4, 2, 448], ['gauge']]) {
  const png = await readFile(new URL('../public/boss-hud/' + id + '.png', import.meta.url));
  assert.equal(png.toString('ascii', 1, 4), 'PNG', id);
  assert.ok(png[25] === 6 || (png[25] === 3 && png.includes('tRNS')), id + ' needs transparency');
  if (!rows) {
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [900, 216], 'gauge slice coordinates');
    const { data, width } = PNG.sync.read(png);
    const channel = (x, y, c) => data[(y * width + x) * 4 + c];
    for (let y = 16; y <= 199; y++) for (let x = 0; x < width; x++) {
      assert.ok(channel(x, y, 3) >= 245, 'the enamel must run through every join');
    }
    for (const x of [0, 179, 180, 359, 360, 539, 540, 719, 720, 899]) {
      for (const y of [8, 206]) assert.ok(channel(x, y, 3) < 10, 'open corner notches');
      for (let y = 25; y < 190; y++) assert.ok(channel(x, y, 0) < 80, 'inked source edges for exposed ends and chips');
    }
    for (const x of [90, 270, 450, 630, 810]) {
      for (const y of [8, 206]) assert.ok(channel(x, y, 3) >= 245, 'solid top and bottom bevels');
    }
  } else {
    const cell = png.readUInt32BE(16) / cols;
    assert.ok(cell >= size, id);
    assert.equal(png.readUInt32BE(20), rows * cell, id);
    const { data, width } = PNG.sync.read(png);
    for (let i = 0; i < cols * rows; i++) {
      const x = cell * (i % cols), y = cell * Math.floor(i / cols);
      const alpha = (u, v) => data[((y + v) * width + x + u) * 4 + 3];
      assert.ok(alpha(cell / 2, cell / 2) > 235, id + ' missing portrait ' + i);
      for (let j = 0; j < cell; j++) {
        assert.equal(alpha(j, 0) + alpha(0, j) + alpha(j, cell - 1) + alpha(cell - 1, j),
          0, id + ' needs transparent gutters around ' + i);
      }
    }
  }
}

const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } });
try {
  const { BossMeter } = await server.ssrLoadModule('/src/boss/meter.ts');
  const { BossPlate } = await server.ssrLoadModule('/src/boss/plate.ts');
  let out = false;
  const luke = new BossMeter(new BossPlate({ id: 'luke', knockedOut: () => out }), 9, 9);
  luke.update(9, 2.25);
  assert.equal(luke.portrait(true), 4, 'idle blink');
  assert.equal(luke.portrait(false), 0, 'reduced motion holds the expression');
  for (let hp = 8; hp >= 1; hp--) {
    luke.update(hp, 1 / 60);
    const recoil = hp === 1 ? 8 : hp <= 3 ? 6 : 1;
    assert.equal(luke.portrait(true), recoil, 'recoil keeps the damage on the hit frame');
    assert.equal(luke.impacts.length, 1);
    assert.equal(luke.impacts[0].pip, hp);
    const held = hp === 1 ? 7 : hp <= 3 ? 2 : hp <= 6 ? 5 : 0;
    assert.equal(luke.portrait(false), held);
    luke.update(hp, .4);
    assert.equal(luke.portrait(true), recoil, 'hold through the palm peeling off his face');
    luke.update(hp, .4);
    assert.equal(luke.portrait(true), held || 5, 'glare through the recovery');
    luke.update(hp, .68);
    assert.equal(luke.portrait(true), held, 'idle once his hand settles');
    assert.equal(luke.impacts.length, 0);
  }
  for (let rock = 1; rock <= 3; rock++) {
    const health = 1 - rock / 3;
    luke.update(health, 1 / 60);
    const loss = luke.impacts.at(-1);
    assert.equal(loss.pip, 0);
    assert.ok(Math.abs(loss.from - loss.to - 1 / 3) < 1e-6);
    assert.equal(loss.to, health);
    assert.equal(luke.portrait(true), 8, 'wall-eyed on the hit without regrowing teeth');
    luke.update(health, .35);
    assert.equal(luke.portrait(true), rock === 3 ? 8 : 7);
  }
  assert.equal(luke.health, 0);
  luke.update(0, 1.8);
  assert.equal(luke.down, false);
  assert.equal(luke.portrait(false), 8, 'even on reduced motion, keep the crossed eyes for the reveal');
  out = true;
  luke.update(0, 1 / 60);
  assert.equal(luke.down, true);
  assert.equal(luke.portrait(true), 3);
  assert.equal(luke.lastHit < luke.changed, true);
  assert.equal(luke.impacts.length, 0, 'the final drawing does not break another pip');
  luke.update(9, 0);
  luke.update(6, 0);
  assert.equal(luke.impacts.length, 0, 'reset and checkpoint jumps clear airborne pieces');
  assert.equal(luke.portrait(true), 5);
  luke.update(2, 1);
  luke.plate.restart++;
  luke.update(1, .01);
  assert.equal(luke.impacts.length, 0, 'skipping from two to the finale is not a hit');
  assert.equal(luke.portrait(true), 7);

  let glasses = true;
  const petra = new BossMeter(new BossPlate({ id: 'petra', glasses: () => glasses }), 10, 8);
  petra.update(7, .01);
  assert.equal(petra.portrait(true), 4, 'hit with glasses still on');
  petra.update(7, .5);
  assert.equal(petra.portrait(true), 0);
  glasses = false;
  petra.update(7, .4);
  assert.equal(petra.portrait(true), 1, 'the glasses fly off after the hit');
  for (const [hp, cel] of [[4, 2], [1, 7], [0, 3]]) {
    petra.update(hp, .01);
    if (hp === 0) assert.equal(petra.portrait(true), 7, 'the last hit cannot restore cut locks');
    petra.update(hp, .75);
    assert.equal(petra.portrait(true), cel);
  }

  // Three hits to a round. His hat goes with the sixth, and he is on the wire himself with the last.
  let laughing = false, fate = 'aloft';
  const hank = new BossMeter(new BossPlate({ id: 'hank', gloat: () => laughing, fate: () => fate }), 10, 10);
  assert.equal(hank.plate.name, 'Hank Haywire');
  hank.update(10, 2.25);
  assert.equal(hank.portrait(true), 1, 'a button blinks');
  assert.equal(hank.portrait(false), 0);
  for (const [hp, reaction, standing] of [[9, 3, 0], [8, 3, 0], [7, 3, 5], [6, 3, 5], [5, 3, 5], [4, 3, 4], [3, 9, 4], [2, 9, 6], [1, 9, 7]]) {
    hank.update(hp, .01);
    assert.equal(hank.portrait(true), reaction, 'impact at ' + hp);
    assert.equal(hank.portrait(false), standing, 'reduced motion at ' + hp);
    assert.equal(hank.impacts.length, 1);
    assert.equal(hank.impacts[0].pip, hp);
    hank.update(hp, .8);
    assert.equal(hank.portrait(true), standing, 'held at ' + hp);
    assert.equal(hank.tired, hp <= 4 && hp > 1, 'out of straw at ' + hp);
    laughing = true;
    hank.update(hp, .01);
    assert.equal(hank.portrait(true), hp === 1 ? 7 : hp <= 4 ? 8 : 2, 'gloats in the hat he has, at ' + hp);
    assert.equal(hank.antic, hp === 1 ? 'flutter' : 'laugh');
    assert.equal(hank.impacts.length, 0, 'a dead rider costs him nothing');
    laughing = false;
    hank.plate.restart++;
    hank.update(hp, .8);
    assert.equal(hank.portrait(true), standing, 'as he was, on a retry at ' + hp);
  }
  // Thrown, on his pole, and with company.
  hank.update(0, .01);
  assert.equal(hank.portrait(true), 7);
  hank.update(0, 1.9);
  assert.equal(hank.portrait(true), 7, 'he flies the whole way');
  assert.equal(hank.down, false, 'no stars before he lands');
  fate = 'landed';
  hank.update(0, 1);
  assert.equal(hank.portrait(true), 6);
  assert.equal(hank.down, false);
  fate = 'perched';
  hank.update(0, 1);
  assert.equal(hank.portrait(true), 11);
  assert.equal(hank.down, true);
  assert.equal(hank.impacts.length, 0);
  hank.plate.restart++;
  hank.update(4, .01);
  assert.equal(hank.impacts.length, 0, 'the third round is not a hit');
  assert.equal(hank.portrait(true), 4);
  hank.update(4, 100 * 6.7 + 2.25 - hank.time % 6.7);
  assert.equal(hank.portrait(true), 10, 'a worried blink has no hat on');
  // A fight that says nothing of all this has him laugh at nobody, and be out when he is out.
  const plain = new BossMeter(new BossPlate({ id: 'hank' }), 10, 1);
  assert.equal(plain.portrait(true), 7);
  plain.update(0, .4);
  assert.equal(plain.portrait(false), 11);

  const hurt = { b: 0, l: 0, r: 0 };
  let volley = ['l'];
  const gang = new BossMeter(new BossPlate({ id: 'utu', hurt, struck: side => volley.includes(side) }), 10, 10);
  assert.equal(gang.intro, true);
  gang.update(10, 2.25);
  assert.equal(gang.portrait(true), 1, 'group blink');
  const checkHit = (hp, reaction, standing) => {
    gang.update(hp, .01);
    assert.equal(gang.portrait(true), reaction, 'impact at ' + hp);
    assert.equal(gang.portrait(false), standing, 'reduced motion at ' + hp);
    assert.equal(gang.impacts.length, 1);
    gang.update(hp, .8);
    assert.equal(gang.portrait(true), standing, 'held group at ' + hp);
  };
  hurt.l = 1;
  checkHit(9, 4, 4);
  checkHit(8, 4, 4); // Same brother twice
  volley = ['l', 'r']; hurt.r = 1;
  checkHit(7, 2, 6);
  hurt.l = hurt.r = 2;
  checkHit(6, 2, 7);
  checkHit(5, 2, 7);
  checkHit(4, 2, 7);
  hurt.l = hurt.r = 3;
  gang.update(4, .01);
  assert.equal(gang.portrait(true), 8, 'the collision follows the launch');
  assert.equal(gang.impacts.length, 0, 'no second lost segment on collision');
  hurt.b = 1;
  checkHit(3, 3, 9);
  checkHit(2, 3, 9);
  hurt.b = 2;
  checkHit(1, 3, 10);
  hurt.b = 3;
  checkHit(0, 3, 11);
  volley = ['r']; hurt.r = 1; hurt.b = hurt.l = 0;
  gang.update(10, .01);
  checkHit(9, 5, 5);

  // King Tide: one face a round, and one for the five bounces that end it.
  const king = new BossMeter(new BossPlate({ id: 'tide' }), 14, 14);
  assert.equal(king.plate.name, 'King Tide');
  assert.equal(king.intro, true, 'his bar fills once he is on his feet');
  king.update(14, 2.25);
  assert.equal(king.portrait(true), 1, 'idle blink');
  assert.equal(king.portrait(false), 0, 'reduced motion holds the expression');
  king.update(14, .5);
  const strike = (health, reaction, standing) => {
    king.update(health, .01);
    assert.equal(king.portrait(true), reaction, 'flinch at ' + health);
    assert.equal(king.portrait(false), standing, 'reduced motion at ' + health);
    assert.equal(king.impacts.length, 1);
    king.update(health, .8);
    assert.equal(king.portrait(true), standing, 'held at ' + health);
  };
  for (let hp = 13; hp >= 5; hp--) strike(hp, hp < 8 ? 6 : 2, hp <= 5 ? 5 : hp <= 8 ? 4 : hp <= 11 ? 3 : 0);
  assert.equal(king.tired, true);
  for (let hp = 4; hp >= 0; hp--) strike(hp, 6, hp ? 5 : 7);
  king.plate.restart++;
  king.update(5, .01);
  assert.equal(king.impacts.length, 0, 'the finale again: five pips are back, and nothing breaks');
  console.log('PASS boss portraits, round boundaries, volleys, fractional breaks, restores and reduced motion');
} finally {
  await server.close();
}
