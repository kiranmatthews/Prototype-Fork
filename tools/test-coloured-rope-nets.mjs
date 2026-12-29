// A coloured grey box that does not ask for the plain grey look keeps the game's rope nets: hung in the orange rope of
// Carlisle, in a frame of the pad's own colour, with a pale ring woven into the middle to aim at from high above.
import assert from 'node:assert/strict';
import { withSkateRuntime } from './jungle-cup-harness.mjs';
import { normalizeGameInput } from './blockworks-runner.mjs';

const PADS = ['Still net', 'Travelling net', 'Palette net']; // (parts 1 to 3 of the course)
const course = extra => ({ v: 1, name: 'Coloured nets', spawn: [0, .1, 0], killY: -80, hugeDropBail: false, ...extra, components: [
  { t: 'platform', p: [0, -3.5, 0], s: [90, 1, 90] },
  { t: 'trampoline', nm: 'Still net', p: [0, .02, 0], s: [11, 2.2, 11], bounce: 40, amp: 1.25, tex: 'solid', color: '#ff7339' },
  { t: 'mover', nm: 'Travelling net', p: [24, .02, 0], s: [9, 2.2, 9], axis: 'x', amp: 2, speed: 1, bounce: 40, tex: 'solid', color: '#3366cc' },
  { t: 'trampoline', nm: 'Palette net', p: [-24, .02, 0], s: [5, .45, 5], bounce: 14 }, // (as the editor's palette makes it: without a colour)
  { t: 'gate', p: [0, -3, -40] },
] });
await withSkateRuntime(async ({ player: p, level, scene, CONST, THREE, server }) => {
  const { trampolineSurfacePresentations: surfaces } = await server.ssrLoadModule('/src/trampolineSurface.ts'), { Level } = await server.ssrLoadModule('/src/level.ts');
  const PALE = new THREE.Color(0xfff1c9), pad = (l, nm) => l.groundMeshes.find(m => m.userData.editorIdx === PADS.indexOf(nm) + 1);
  const look = (l, nm) => { const mesh = pad(l, nm), net = surfaces.get(mesh); let frame; mesh.traverse(o => { if (o.name === 'Rope trampoline: timber frame and posts') frame = o; }); return { mesh, net, frame }; };
  const ring = net => { const c = net.mesh.geometry.attributes.color, m = net.mesh.geometry.attributes.netMobility, at = net.mesh.geometry.attributes.position, found = [];
    for (let i = 0; i < c.count; i++) { const k = c.getX(i) / PALE.r; if (k > .85 && k < 1.02 && Math.abs(c.getY(i) - PALE.g * k) < .01 && Math.abs(c.getZ(i) - PALE.b * k) < .01) found.push([Math.hypot(at.getX(i), at.getZ(i)), m.getX(i)]); } return found; };
  for (const [nm, colour, half] of [['Still net', '#ff7339', 5.5], ['Travelling net', '#3366cc', 4.5], ['Palette net', '#ff8a2b', 2.5]]) {
    const { net, frame } = look(level, nm); assert.ok(net, `${nm}: no rope net`);
    assert.equal(`#${frame.material.color.getHexString()}`, colour, `${nm}: the frame is not in the pad's own colour`);
    const turns = ring(net), out = turns.map(q => q[0]); assert.ok(turns.length > 2000, `${nm}: no ring in the net`);
    assert.ok(Math.min(...out) > half * .3 && Math.max(...out) < half * .62, `${nm}: the ring lies ${Math.min(...out).toFixed(2)} to ${Math.max(...out).toFixed(2)} m out`);
    assert.ok(turns.every(q => q[1] === 1), `${nm}: the ring does not give with the ropes`);
  }
  assert.ok(look(level, 'Still net').net.mesh.geometry.boundingSphere.radius > 0);
  // He falls on it: it throws him as any net does, and the ropes give.
  const { net } = look(level, 'Still net'); p.competitionMode = false; let before = {}, low = 0; const thrown = p.trampolineLaunchId;
  p.respawn(level, true, true, { position: new THREE.Vector3(0, 6, 0), heading: new THREE.Vector3(0, 0, -1) });
  for (let f = 0; f < 90; f++) { const input = normalizeGameInput({}, before); before = { ...input }; p.rawInput = input; p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.commitRenderStep(level); low = Math.max(low, net.diagnostics.depth); }
  assert.equal(p.trampolineLaunchId, thrown + 1, 'the net did not throw him'); assert.equal(net.diagnostics.impacts, 1); assert.ok(low > .8, `the ropes gave only ${low.toFixed(2)} m`);
  // Everybody else's nets stay as they were.
  const plain = new Level(scene, { id: 'plain-nets', name: 'Plain nets', data: course({}) }), grey = new Level(scene, { id: 'grey-nets', name: 'Grey nets', data: course({ jungleStyle: 'greybox', greyboxColours: true }) });
  const old = look(plain, 'Still net'); assert.ok(old.net && !ring(old.net).length && `#${old.frame.material.color.getHexString()}` !== '#ff7339', 'a course without colours got the coloured net');
  assert.ok(!surfaces.get(pad(grey, 'Still net')), 'a plain grey box got a rope net');
  plain.dispose(); grey.dispose();
  console.log('PASS coloured rope nets: still and travelling, framed in their own colour, a ring that gives with the ropes, an ordinary throw; plain and grey courses unchanged.');
}, { levelEntry: { id: 'coloured-nets', name: 'Coloured nets', data: course({ greyboxColours: true }) } });
