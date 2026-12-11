// Square and Circle take the direction held at their own press, as Shopify
// skate's BoneMan controls do (src/shopifySkate/controls.ts): a quick chord let
// go before the next poll keeps its diagonal, a direction pressed after the
// button cannot change the trick, and a take records a latched direction that
// differs from its frame's stick so playback runs the same trick.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
import { createServer } from 'vite';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const fixture = await readFile(new URL('./test-campaign-death-flow.mjs', import.meta.url), 'utf8');
const ast = ts.createSourceFile('fixture.mjs', fixture, ts.ScriptTarget.Latest, true);
const dom = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'installHeadlessDom');
new Function('noop', dom.getText(ast) + '; installHeadlessDom();')(() => {});
const events = new EventTarget();
window.addEventListener = events.addEventListener.bind(events);
let pads = [];
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
const key = (type, code) => {
  const event = new Event(type);
  Object.defineProperty(event, 'code', { value: code });
  events.dispatchEvent(event);
};
const near = (direction, x, y, label) =>
  assert.ok(direction && Math.abs(direction.x - x) < .011 && Math.abs(direction.y - y) < .011,
    `${label}: ${JSON.stringify(direction)} is not (${x}, ${y})`);

const server = await createServer({ configFile: false, appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
let replayModule;
try {
  const { Input } = await server.ssrLoadModule('/src/input.ts');
  replayModule = await server.ssrLoadModule('/src/replay.ts');
  const input = new Input();

  key('keydown', 'KeyA'); key('keydown', 'KeyW'); key('keydown', 'KeyF');
  key('keyup', 'KeyA'); key('keyup', 'KeyW'); key('keyup', 'KeyF');
  input.update();
  assert.equal(input.spinPressed, true);
  near(input.spinDirection, -.71, .71, 'a quick Hardflip keeps its diagonal');
  assert.equal(input.moveX, 0); assert.equal(input.moveY, 0, 'a finished chord does not keep steering');
  input.consumeEdges();
  assert.equal(input.spinDirection, undefined, 'one press, one direction');

  key('keydown', 'KeyQ'); key('keydown', 'KeyS'); input.update();
  assert.equal(input.grabPressed, true);
  near(input.grabDirection, 0, 0, 'a direction pressed after Circle does not change the grab');
  assert.equal(input.moveY, -1, 'that direction still steers');
  input.consumeEdges(); key('keyup', 'KeyQ'); key('keyup', 'KeyS'); input.update(); input.consumeEdges();

  key('keydown', 'KeyF'); input.update(); input.consumeEdges();
  key('keyup', 'KeyF'); key('keydown', 'KeyS'); key('keydown', 'KeyF'); key('keyup', 'KeyS'); input.update();
  assert.equal(input.spinPressed, true, 'a Square let go and pressed again between two polls reaches the step');
  near(input.spinDirection, 0, -1, 'the second tap keeps its own direction');
  input.consumeEdges(); key('keyup', 'KeyF'); input.update(); input.consumeEdges();

  // A pad's press is found by the poll and takes the stick it was polled with.
  const pad = { id: 'Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard',
    axes: [-.9, -.9, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0, touched: false })) };
  pads = [pad];
  input.update(); input.consumeEdges();
  pad.buttons[2].pressed = true; input.update();
  assert.equal(input.spinPressed, true);
  near(input.spinDirection, input.moveX, input.moveY, 'a pad press takes its poll\'s stick');
  assert.ok(input.spinDirection.x < -.6 && input.spinDirection.y > .6);
  input.consumeEdges();
  // A key pressed while that stick is held leaves the direction to the poll too.
  pad.buttons[2].pressed = false; input.update(); input.consumeEdges();
  key('keydown', 'KeyD'); key('keydown', 'KeyF'); input.update();
  near(input.spinDirection, input.moveX, input.moveY, 'the stick outranks the keys, as in the poll');
  input.consumeEdges(); key('keyup', 'KeyD'); key('keyup', 'KeyF');
  pad.axes[0] = pad.axes[1] = 0; input.update(); input.consumeEdges();

  // The touch stick outranks both when it is held.
  input.touch = { enabled: true, moveX: 1, moveY: 0, setMapMode() {}, beginFrame() {}, lookX: 0, lookY: 0,
    consumeButtonPress: () => false, consumeJumpRelease: () => false, consumeTransferPress: () => false,
    consumeJumpCancellation: () => false, consumeDirectionTap: () => null, transferActive: () => false,
    brakeActive: () => false };
  key('keydown', 'KeyW'); input.latchTrickDirection('grab');
  near(input.grabDirection, 1, 0, 'a touch press takes the touch stick held at that moment');
  input.consumeEdges(); key('keyup', 'KeyW'); input.touch = null;

  // A menu's release guard drops the press and its direction together.
  input.armMenuReleaseGuard();
  key('keydown', 'KeyA'); key('keydown', 'KeyF'); input.update();
  assert.equal(input.spinPressed, false); assert.equal(input.spinDirection, undefined);
  key('keyup', 'KeyA'); key('keyup', 'KeyF'); input.update(); input.consumeEdges();

  // Replays keep a latched direction only where it differs from the frame's stick.
  const { Recorder, Replayer, isReplayFile } = replayModule;
  const recorder = new Recorder();
  recorder.start('test-course');
  const frames = [
    makeInput({ moveX: 0, moveY: 0, spinPressed: true, spinDirection: { x: -.71, y: .71 } }),
    makeInput({ moveX: .5, moveY: .5 }),
    makeInput({ moveX: 0, moveY: -1, grabPressed: true, grabDirection: { x: 0, y: -1 } }),
    makeInput({ moveX: 1, moveY: 0, grabPressed: true, grabDirection: { x: 0, y: 1 } }),
  ];
  for (const frame of frames) recorder.record(frame);
  const take = recorder.export();
  assert.deepEqual(take.dirs, [[0, 0, -.71, .71], [3, 1, 0, 1]]);
  assert.ok(isReplayFile(JSON.parse(JSON.stringify(take))));
  const plain = new Recorder(); plain.start('test-course'); plain.record(makeInput({ spinPressed: true, spinDirection: { x: 0, y: 0 } }));
  assert.equal('dirs' in plain.export(), false, 'a take whose presses all used their stick has no direction list');
  for (const bad of [[[0, 2, 0, 0]], [[9, 0, 0, 0]], [[0, 0, 2, 0]], [[1, 0, 0, 0], [0, 0, 0, 0]], [[0, 0, 0]]])
    assert.equal(isReplayFile({ ...take, dirs: bad }), false, `a malformed direction list is refused: ${JSON.stringify(bad)}`);
  const replayer = new Replayer();
  replayer.begin(JSON.parse(JSON.stringify(take)));
  const fed = makeInput();
  const seen = [];
  while (replayer.feed(fed)) seen.push([fed.spinDirection, fed.grabDirection]);
  assert.deepEqual(seen, [[{ x: -.71, y: .71 }, undefined], [undefined, undefined], [undefined, undefined], [undefined, { x: 0, y: 1 }]]);
} finally {
  await server.close();
}

// The player's flip and grab come from the latched direction, not the stick.
await withSkateRuntime(async ({ player: p, level, server }) => {
  const { deckTrickFromInput, grabTrickFromInput } = await server.ssrLoadModule('/src/skateTricks.ts');
  assert.notEqual(deckTrickFromInput(-.71, .71), deckTrickFromInput(0, 0));
  assert.notEqual(grabTrickFromInput(0, -1), grabTrickFromInput(1, 0));
  const inAir = () => {
    p.freeSkate = true; p.state = 'air'; p.airFromSkate = true; p.grounded = false;
    p.vVel = 6; p.pos.y += 4; p.grabPhase = 'none'; p.flipT = 0; p.queuedFlip = null; p.queuedGrab = null;
  };
  inAir();
  p.step(1 / 60, makeInput({ spinPressed: true, spinHeld: true, spinDirection: { x: -.71, y: .71 } }), level);
  assert.ok(p.flipT > 0, 'Square in board air starts a flip');
  assert.equal(p.flipKind, deckTrickFromInput(-.71, .71), 'the flip is the latched direction\'s, not the centred stick\'s');
  p.flipT = 0;
  inAir();
  p.step(1 / 60, makeInput({ moveX: 1, grabPressed: true, grabHeld: true, grabDirection: { x: 0, y: -1 } }), level);
  assert.notEqual(p.grabPhase, 'none', 'Circle in board air starts a grab');
  assert.equal(p.grabKind, grabTrickFromInput(0, -1), 'the grab is the latched direction\'s, not the stick\'s');
});
console.log('PASS: Square and Circle keep the direction held at their press (keys, pad, touch), a menu guard drops both, and takes record and replay it');
