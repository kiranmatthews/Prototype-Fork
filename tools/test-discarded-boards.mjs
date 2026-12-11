import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { createServer } from 'vite';
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
const near = (a, b, message, tolerance = 1e-8) => assert.ok(Math.abs(a - b) <= tolerance, `${message}: ${a} != ${b}`);
try {
    const { DiscardedBoards, MAX_LITTERED_BOARDS } = await server.ssrLoadModule('/src/skateboard/discarded.ts');
    const { sliceBoardGeometry } = await server.ssrLoadModule('/src/skateboard/fracture.ts');
    const { buildSkateboardDeckGeometry } = await server.ssrLoadModule('/src/skateboard/model.ts');
    const { DEFAULT_SKATEBOARD_SETTINGS: settings } = await server.ssrLoadModule('/src/skateboard/settings.ts');
    const geometry = buildSkateboardDeckGeometry(settings);
    const hash = g => createHash('sha256').update(Buffer.from(g.attributes.position.array.buffer))
        .update(Buffer.from(g.attributes.uv.array.buffer)).update(Buffer.from(g.index.array.buffer)).digest('hex');
    const before = hash(geometry);
    for (const side of [-1, 1]) {
        const half = sliceBoardGeometry(geometry, side);
        assert.ok(side > 0 ? half.boundingBox.min.z >= -1e-7 : half.boundingBox.max.z <= 1e-7);
        assert.equal(half.attributes.uv.count, half.attributes.position.count);
        assert.equal(half.attributes.wearUv.count, half.attributes.position.count);
        assert.ok(half.groups.some(g => g.materialIndex === 0) && half.groups.some(g => g.materialIndex === 1));
        assert.ok([...half.attributes.position.array].every(Number.isFinite));
        half.dispose();
    }
    assert.equal(hash(geometry), before, 'fracturing mutated the original deck');
    // Original textured clipper's exact vertex order on two crossing faces,
    // including a vertex on the cut and a normalized wear-texture channel.
    const seam = new THREE.BufferGeometry();
    seam.setAttribute('position', new THREE.Float32BufferAttribute([-1,0,-1, 1,0,1, 0,1,1, 2,-1,-1, 3,1,0], 3));
    seam.setAttribute('uv', new THREE.Float32BufferAttribute([0,0, 1,0, .5,1, .125,.25, .2,.6], 2));
    seam.setAttribute('wearUv', new THREE.Uint8BufferAttribute([0,6, 255,64, 127,32, 192,16, 12,96], 2, true));
    seam.setIndex([0,1,2, 1,3,4]); seam.addGroup(0, 3, 3); seam.addGroup(3, 3, 5);
    for (const [side, firstCount, expected] of [
        [-1, 3, '88b1213cb926794b3002ba5c68910deba5e8bb3d81bbeefaa1a363bff392cf31'],
        [1, 6, 'f4e81a48397dfa85103b7a32bcd91ee7f99a8644444e2931c2632eb24f6f471d'],
    ]) {
        const half = sliceBoardGeometry(seam, side), digest = createHash('sha256');
        for (const name of ['position', 'normal', 'uv', 'wearUv'])
            digest.update(Buffer.from(half.attributes[name].array.buffer));
        assert.equal(digest.digest('hex'), expected);
        assert.deepEqual(half.groups, [{ start: 0, count: firstCount, materialIndex: 3 },
            { start: firstCount, count: 6, materialIndex: 5 }]);
        half.dispose();
    }
    seam.dispose();
    const materials = Array.from({ length: 7 }, (_, i) => new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf0a536 : 0x303030 }));
    const source = new THREE.Group();
    source.position.set(12, 2, 12);
    source.userData.settings = settings;
    source.userData.gripTop = settings.boardToGroundDistance;
    const deck = new THREE.Mesh(geometry, materials);
    deck.name = 'Deck_ContinuousRoundedKick';
    deck.position.y = settings.boardToGroundDistance;
    source.add(deck);
    const wheelGeometry = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10);
    const wheelMaterial = new THREE.MeshBasicMaterial({ color: 0x806090 });
    for (const z of [-0.3, 0.3])
        for (const x of [-0.17, 0.17]) {
            const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
            wheel.position.set(x, 0.055, z);
            wheel.rotation.z = Math.PI / 2;
            source.add(wheel);
        }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(100, 1, 100), new THREE.MeshBasicMaterial());
    floor.position.y = -0.5;
    floor.updateMatrixWorld(true);
    const world = { groundMeshes: [floor], crumbles: [], killY: -20 };
    const advance = (pile, n = 600) => { for (let i = 0; i < n; i++)
        pile.update(1 / 60, world); };
    let borrowedDisposals = 0;
    for (const resource of [geometry, wheelGeometry, ...materials, wheelMaterial])
        resource.addEventListener('dispose', () => borrowedDisposals++);
    // The batching below is measured on piles far past the game's litter limit (see LITTER LIMIT further down),
    // so these piles are built without one.
    const persistent = new DiscardedBoards(() => 0.9, Infinity);
    const contacts = [];
    persistent.onImpact = (broken, speed, support) => contacts.push({ broken, speed, support });
    for (let i = 0; i < 120; i++) {
        source.position.set(10 + (i % 10) * 0.3, 2, 10 + Math.floor(i / 10) * 0.3);
        const body = persistent.spawn(source);
        persistent.release(body);
    }
    advance(persistent);
    assert.equal(persistent.diagnostics.active, 0, 'settled boards still run physics');
    assert.equal(persistent.diagnostics.settledPieces, 120, 'boards did not accumulate');
    assert.ok(persistent.diagnostics.batches <= 2, 'resting boards added individual draws');
    const impacts = contacts.length;
    assert.ok(impacts > 0 && impacts < 120, 'missing or unbounded impacts');
    assert.ok(contacts.every(({support, speed}) => support?.mesh === floor && speed >= 1.8));
    const stable = persistent.diagnostics;
    advance(persistent, 60 * 40);
    assert.equal(contacts.length, impacts, 'sleeping boards repeated an impact');
    assert.deepEqual(persistent.diagnostics, stable, 'resting boards expired after 30 seconds');
    for (const batch of persistent.root.children) {
        assert.ok(batch.isInstancedMesh);
        assert.ok([...batch.instanceMatrix.array].every(Number.isFinite));
    }
    const broken = [];
    for (const [style, roll, pieces] of [['snap', 0.05, 2], ['fold', 0.2, 1]]) {
        source.position.set(12, 3, 12);
        const pile = new DiscardedBoards(() => roll, Infinity);
        pile.spawn(source);
        advance(pile);
        assert.equal(pile.diagnostics[style === 'snap' ? 'snapped' : 'folded'], 1);
        assert.equal(pile.diagnostics.settledPieces, pieces);
        const batches = pile.diagnostics.batches;
        for (let i = 0; i < 8; i++)
            pile.spawn(source);
        advance(pile);
        assert.equal(pile.diagnostics.settledPieces, pieces * 9);
        assert.equal(pile.diagnostics.batches, batches, 'fractured boards did not reuse batches/resources');
        broken.push({ style, ...pile.diagnostics });
        pile.dispose();
    }
    const handoff = new DiscardedBoards(() => 0.9);
    // Exercise batched records after growth/compaction: remove a middle board,
    // then hit the board whose GPU slots moved into the holes.
    const attackPile = new DiscardedBoards(() => 0.9, Infinity);
    const attackBoards = [];
    for (let i = 0; i < 24; i++) {
        source.position.set(-24 + i * 2, 2, 0);
        attackBoards.push(attackPile.spawn(source));
    }
    advance(attackPile);
    const around = body => new THREE.Box3().setFromCenterAndSize(body.root.position.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(1.6, 2, 2));
    const token = {};
    assert.equal(attackPile.spinAttack(around(attackBoards[7]), token), 1);
    assert.equal(attackPile.diagnostics.snapped, 1);
    assert.equal(attackPile.diagnostics.active, 2);
    assert.equal(attackPile.diagnostics.settledPieces, 23);
    assert.equal(attackPile.spinAttack(around(attackBoards[7]), token), 0, 'one spin broke and deleted the same deck');
    assert.equal(attackPile.spinAttack(around(attackBoards[23]), {}), 1, 'batch compaction lost another board');
    advance(attackPile);
    assert.equal(attackPile.diagnostics.settledPieces, 26);
    assert.ok(attackPile.spinAttack(new THREE.Box3(new THREE.Vector3(-50, -2, -50), new THREE.Vector3(50, 3, 50)), {}).valueOf() >= 24);
    assert.equal(attackPile.diagnostics.poofed, 4, 'pre-existing pieces did not poof');
    const awakeToken = {};
    assert.ok(attackPile.spinAttack(new THREE.Box3(new THREE.Vector3(-50, -2, -50), new THREE.Vector3(50, 3, 50)), awakeToken) > 0);
    assert.equal(attackPile.diagnostics.active, 0);
    assert.equal(attackPile.diagnostics.settledPieces, 0);
    assert.equal(attackPile.diagnostics.batches, 0);
    attackPile.dispose();
    source.position.set(12, 8, 12);
    const body = handoff.spawn(source);
    handoff.update(0, world);
    const initial = body.root.position.clone();
    handoff.step(body, 1 / 60, world);
    const stepped = body.root.position.clone();
    handoff.release(body);
    handoff.update(1 / 60, world);
    near(body.root.position.distanceTo(stepped), 0, 'remount double-stepped the discarded board');
    near(body.remaining, 30 - 1 / 60, 'legacy loose-board handoff timer changed');
    handoff.applyRenderInterpolation(0.5);
    near(body.root.position.distanceTo(initial.clone().lerp(stepped, 0.5)), 0, 'debris interpolation');
    handoff.restoreRenderPose();
    near(body.root.position.distanceTo(stepped), 0, 'debris pose restore');
    advance(handoff);
    assert.equal(handoff.diagnostics.settledPieces, 1);
    const inactive = new DiscardedBoards(() => 0.9);
    inactive.spawn(source);
    advance(inactive);
    assert.equal(inactive.diagnostics.settledPieces, 1, 'an inactive player froze its last board');
    const resettable = new DiscardedBoards(() => 0.05);
    const host = new THREE.Group();
    host.add(resettable.root);
    source.position.set(12, 3, 12);
    resettable.spawn(source);
    advance(resettable);
    assert.equal(resettable.diagnostics.settledPieces, 2);
    source.position.y = 8;
    const stale = resettable.spawn(source);
    resettable.update(0, world);
    resettable.update(1 / 60, world);
    resettable.applyRenderInterpolation(0.5);
    resettable.clear();
    assert.deepEqual(resettable.diagnostics, { thrown: 0, snapped: 0, folded: 0, active: 0, settledPieces: 0, batches: 0, lost: 0, poofed: 0, purged: 0, fading: 0 });
    assert.equal(resettable.root.parent, host, 'respawn detached the reusable pile owner');
    assert.equal(stale.root.visible, false);
    resettable.step(stale, 1 / 60, world);
    resettable.applyRenderInterpolation(0.5);
    resettable.restoreRenderPose();
    assert.equal(resettable.root.children.length, 0, 'stale handles/interpolation resurrected debris');
    assert.ok(resettable.spawn(source), 'cleared pile cannot accept a fresh discard');
    advance(resettable);
    assert.equal(resettable.diagnostics.settledPieces, 2, 'breakage no longer works after clearing');
    resettable.clear(); resettable.clear();
    resettable.dispose();
    // A copy of the rider's board leaves behind what is the live board's alone (`riderOnly`: the goo coat on its
    // wheels), and an instanced part rests as its instances, never as its bare shape at its own origin (which drew
    // the coat's unit sphere as a pink ball as big as a board wherever a coated board came to rest).
    {
        const { stripRiderOnlyParts } = await server.ssrLoadModule('/src/skateboard/discarded.ts');
        const ball = new THREE.SphereGeometry(1, 8, 6), pink = new THREE.MeshBasicMaterial({ color: 0xff7cc0 }), grey = new THREE.MeshBasicMaterial({ color: 0x777777 });
        const coat = new THREE.InstancedMesh(ball, pink, 4); coat.name = 'Goo on the wheels'; coat.userData.riderOnly = true;
        const bolts = new THREE.InstancedMesh(ball, grey, 3); bolts.name = 'Truck bolts';
        const small = (x, y, z, r) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(r, r, r));
        [[-0.17, -0.3], [0.17, -0.3], [-0.17, 0.3], [0.17, 0.3]].forEach(([x, z], i) => coat.setMatrixAt(i, small(x, 0.055, z, 0.03)));
        for (let i = 0; i < 3; i++) bolts.setMatrixAt(i, small(-0.1 + 0.1 * i, 0.12, 0, 0.012));
        source.add(coat, bolts);
        source.position.set(30, 2, 30);
        const pile = new DiscardedBoards(() => 0.9);
        const thrown = pile.spawn(source);
        let carried = 0; thrown.root.traverse(object => { if (object.userData.riderOnly) carried++; });
        assert.equal(carried, 0, 'a thrown board leaves the rider-only parts (the goo coat) behind');
        advance(pile);
        assert.equal(pile.diagnostics.settledPieces, 1, 'the coated board comes to rest');
        // (a resting batch hangs under what it rests on: the floor here)
        const batched = [...pile.root.children, ...floor.children].filter(child => child.isInstancedMesh && child.name === 'resting-board-pieces');
        assert.ok(!batched.some(batch => batch.material === pink), 'nothing rests drawn in the coat');
        const boltBatch = batched.find(batch => batch.material === grey);
        assert.ok(boltBatch && boltBatch.count === 3, 'an instanced part rests as its instances');
        const scale = new THREE.Vector3(), m = new THREE.Matrix4();
        for (let i = 0; i < boltBatch.count; i++) {
            boltBatch.getMatrixAt(i, m); m.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
            assert.ok(scale.x < 0.05, `...each at its own size, not its bare shape (bolt ${i}: ${scale.x.toFixed(3)})`);
        }
        const parked = source.clone(true); stripRiderOnlyParts(parked);
        let kept = 0; parked.traverse(object => { if (object.userData.riderOnly) kept++; });
        assert.equal(kept, 0, '...and so does any other copy of the board (the competition\'s parked one)');
        source.remove(coat, bolts);
        pile.dispose();
    }
    // LITTER LIMIT: a level keeps its newest two thrown boards. A third throw sends the oldest away, fading out
    // in see-through copies of its own materials (the borrowed ones are the rider's live board's, and every other
    // discard's), and then it is gone: its meshes, its batch slots and its physics.
    {
        assert.equal(MAX_LITTERED_BOARDS, 2, 'a level keeps two thrown boards');
        const borrowed = [...materials, wheelMaterial];
        const throwAt = (pile, x, y = 2) => { source.position.set(x, y, 40); return pile.spawn(source); };
        const meshesOf = body => { const found = []; body.root.traverse(object => { if (object.isMesh) found.push(object); }); return found; };
        const drawnWith = body => meshesOf(body).flatMap(mesh => mesh.material);
        const restingAt = () => { // where the resting batches still draw a deck (along this block's own row, z = 40)
            const xs = [], m = new THREE.Matrix4(), at = new THREE.Vector3();
            for (const batch of floor.children) {
                if (!batch.isInstancedMesh || batch.geometry !== geometry) continue;
                for (let i = 0; i < batch.count; i++) {
                    batch.getMatrixAt(i, m); at.setFromMatrixPosition(m);
                    if (Math.abs(at.z - 40) < 2) xs.push(Math.round(at.x));
                }
            }
            return xs.sort((a, b) => a - b);
        };
        const pile = new DiscardedBoards(() => 0.9);
        const first = throwAt(pile, 40); advance(pile);
        const second = throwAt(pile, 44); advance(pile);
        assert.equal(pile.diagnostics.settledPieces, 2, 'two boards lie about');
        assert.equal(pile.diagnostics.purged, 0, '...and neither is sent away');
        assert.deepEqual(restingAt(), [40, 44]);
        const third = throwAt(pile, 48);
        assert.deepEqual({ purged: pile.diagnostics.purged, fading: pile.diagnostics.fading }, { purged: 1, fading: 1 }, 'a third throw sends one away');
        assert.ok(first.fade && !second.fade && !third.fade, '...the oldest, not a newer one');
        assert.deepEqual(restingAt(), [44], 'the fading board is out of its resting batch (which draws solid)');
        assert.ok(first.root.visible && meshesOf(first).length > 0, '...and has meshes of its own back to fade');
        assert.ok(drawnWith(first).every(material => material.transparent && !borrowed.includes(material)), 'it fades in copies of its materials');
        assert.ok(borrowed.every(material => !material.transparent && material.opacity === 1), '...and never in the borrowed ones');
        advance(pile, 21); // half of the 0.7 s fade
        assert.ok(drawnWith(first).every(material => Math.abs(material.opacity - 0.5) < 1e-6), 'half way through it is half there');
        assert.equal(pile.diagnostics.fading, 1);
        assert.ok(pile.root.children.includes(first.root), '...still in the level, awake rather than back in a batch');
        advance(pile, 22);
        assert.equal(pile.diagnostics.fading, 0, 'the fade ends');
        assert.ok(!first.root.visible && first.root.children.length === 0 && !first.root.parent, '...and the board is gone');
        assert.ok(first.remaining <= 0, 'a rider still holding it as their loose deck lets go');
        advance(pile);
        assert.deepEqual({ active: pile.diagnostics.active, settledPieces: pile.diagnostics.settledPieces }, { active: 0, settledPieces: 2 }, 'the newest two stay, at rest');
        assert.deepEqual(restingAt(), [44, 48]);
        const stable = pile.diagnostics;
        advance(pile, 60 * 40);
        assert.deepEqual(pile.diagnostics, stable, 'the boards that stay never expire');
        // Throw after throw, the level never holds more than two; a second fade reuses the first one's copies.
        const copies = new Set(drawnWith(first));
        for (let i = 0; i < 6; i++) { const body = throwAt(pile, 16 + i * 4); if (i === 0) { for (const material of drawnWith(second)) copies.add(material); } pile.release(body); advance(pile); }
        assert.deepEqual({ thrown: pile.diagnostics.thrown, purged: pile.diagnostics.purged, settledPieces: pile.diagnostics.settledPieces }, { thrown: 9, purged: 7, settledPieces: 2 });
        assert.deepEqual(restingAt(), [32, 36]);
        // Three thrown in a breath: the first goes while it is still tumbling, and never comes to rest.
        const quick = new DiscardedBoards(() => 0.9);
        const tumbling = throwAt(quick, 40, 6); throwAt(quick, 44, 6); throwAt(quick, 48, 6);
        assert.ok(tumbling.fade && !tumbling.rest, 'a board in the air fades where it is');
        advance(quick);
        assert.deepEqual({ settledPieces: quick.diagnostics.settledPieces, purged: quick.diagnostics.purged, lost: quick.diagnostics.lost }, { settledPieces: 2, purged: 1, lost: 0 });
        // A snapped board is one board: both halves go together, and two snapped boards (four halves) may stay.
        const snapping = new DiscardedBoards(() => 0.05);
        throwAt(snapping, 40, 3); advance(snapping);
        throwAt(snapping, 44, 3); advance(snapping);
        assert.deepEqual({ snapped: snapping.diagnostics.snapped, settledPieces: snapping.diagnostics.settledPieces, purged: snapping.diagnostics.purged }, { snapped: 2, settledPieces: 4, purged: 0 });
        throwAt(snapping, 48, 3);
        assert.deepEqual({ settledPieces: snapping.diagnostics.settledPieces, fading: snapping.diagnostics.fading, active: snapping.diagnostics.active }, { settledPieces: 2, fading: 1, active: 3 }, 'both halves of the oldest fade as one board');
        advance(snapping);
        assert.deepEqual({ snapped: snapping.diagnostics.snapped, settledPieces: snapping.diagnostics.settledPieces, purged: snapping.diagnostics.purged }, { snapped: 3, settledPieces: 4, purged: 1 });
        // A board on its way out neither breaks nor comes back: a spin clears it, and a respawn clears the fade too.
        const spun = new DiscardedBoards(() => 0.9);
        const goner = throwAt(spun, 40); advance(spun); throwAt(spun, 44); advance(spun); throwAt(spun, 48);
        const reach = new THREE.Box3().setFromCenterAndSize(goner.root.position.clone(), new THREE.Vector3(1.6, 2, 2));
        assert.equal(spun.spinAttack(reach, {}), 1);
        assert.deepEqual({ snapped: spun.diagnostics.snapped, poofed: spun.diagnostics.poofed }, { snapped: 0, poofed: 1 }, 'a spin clears a fading board whole');
        advance(spun);
        assert.equal(spun.diagnostics.settledPieces, 2);
        throwAt(spun, 36);
        assert.equal(spun.diagnostics.fading, 1);
        spun.clear();
        assert.deepEqual(spun.diagnostics, { thrown: 0, snapped: 0, folded: 0, active: 0, settledPieces: 0, batches: 0, lost: 0, poofed: 0, purged: 0, fading: 0 });
        advance(spun, 60);
        assert.equal(spun.root.children.length, 0, 'a cleared fade resurrected its board');
        let copyDisposals = 0;
        for (const material of copies) material.addEventListener('dispose', () => copyDisposals++);
        assert.ok(copies.size > 0 && copies.size <= borrowed.length, 'one copy a material, shared by fade after fade');
        for (const each of [pile, quick, snapping, spun]) each.dispose();
        assert.equal(copyDisposals, copies.size, 'the level takes its fade copies with it');
    }
    persistent.dispose();
    handoff.dispose();
    inactive.dispose();
    assert.equal(persistent.root.children.length, 0);
    assert.equal(persistent.spawn(source), null, 'disposed level accepted another board');
    assert.equal(borrowedDisposals, 0, 'level cleanup disposed a live board resource');
    assert.equal(hash(geometry), before, 'debris changed the mounted deck geometry');
    console.log(JSON.stringify({ persistent: stable, broken, borrowedDisposals }, null, 2));
    console.log('PASS board piles, the two-board litter limit and its fade, split/fold breakage, batching (instanced parts by instance; rider-only parts left behind), single stepping, interpolation and resource ownership');
}
finally {
    await server.close();
}
