import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "vite";
import * as THREE from "three";

// Real Editor transforms and Level construction/update/capture. Only the DOM
// drawing surface and registry persistence are replaced by deterministic
// fixtures; compare actual moving colliders, rail nodes, rope grips/velocity.
const domHarness = await readFile(new URL("./validate-editor-roundtrip.mjs", import.meta.url), "utf8");
new Function(domHarness.slice(domHarness.indexOf("function installHeadlessDom()"),
  domHarness.indexOf("\nfunction round(")) + "\ninstallHeadlessDom();")();
class Element {
  constructor(tag = "div") { this.tagName = tag.toUpperCase(); this.children = []; this.style = {}; this.dataset = {}; this.listeners = new Map(); this.textContent = ""; this.classList = { toggle() {} }; }
  set innerHTML(_value) { this.children = []; }
  appendChild(child) { this.children.push(child); return child; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) {
    this[name] = value;
    if (name === "data-property") this.dataset.property = value;
  }
  querySelectorAll(selector) {
    assert.equal(selector, "input[data-property]");
    return allElements(this).filter(el => el.tagName === "INPUT" && el.dataset.property);
  }
  addEventListener(type, fn) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
  dispatch(type) { for (const fn of this.listeners.get(type) ?? []) fn({ target: this, preventDefault() {} }); }
  blur() { this.dispatch("blur"); }
}
const makeElement = document.createElement.bind(document);
document.createElement = tag => tag === "canvas" ? makeElement(tag) : new Element(tag);
const allElements = root => [root, ...root.children.flatMap(allElements)];
const clone = value => JSON.parse(JSON.stringify(value));
const fixture = components => ({ v: 1, name: "Motion transform regression", spawn: [0, 2, 0], killY: -40,
  components: [...components, { t: "platform", p: [0, -1, 0], s: [4, 1, 4] }, { t: "gate", p: [0, 0, -2] }] });
const server = await createServer({ appType: "custom", logLevel: "silent", server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
let checks = 0, failures = 0;
const check = (name, callback) => {
  checks++;
  try { callback(); console.log(`PASS ${name}`); }
  catch (error) { failures++; console.error(`FAIL ${name}: ${error.stack}`); }
};
try {
  const { Editor, setComponentPosition, PALETTE_SECTIONS } = await server.ssrLoadModule("/src/editor.ts");
  const { elementPresets, elementType } = await server.ssrLoadModule("/src/editorElements.ts");
  const { platformGuide } = await server.ssrLoadModule("/src/editorPlatformGuide.ts");
  const { platformPresets, makePlatform } = await server.ssrLoadModule("/src/editorPlatforms.ts");
  check("ADD includes every live placement preset and produces native elements at the work focus", () => {
    const entries = PALETTE_SECTIONS.flatMap(s=>s.items);
    const at = new THREE.Vector3(15,4,-12);
    for (const key of [...Object.keys(elementPresets),...Object.keys(platformPresets)]) {
      const item = entries.find(e=>e.preview===key);
      assert.ok(item?.make, key+" missing from ADD");
      const piece = item.make(at.clone());
      const preset = elementPresets[key];
      if (preset) assert.deepEqual(piece,preset.make([at.x,at.y+preset.offset,at.z]),key);
      else assert.equal(piece.t,makePlatform(key,at.toArray()).t,key);
    }
  });
  const { Level, normalizeCustomLevelData, parseCustomLevelJson } = await server.ssrLoadModule("/src/level.ts");
  const editorFor = (data, count = 1) => {
    const editor = Object.create(Editor.prototype);
    Object.assign(editor, { data: clone(data), sel: Array.from({ length: count }, (_, i) => i),
      selVtxs: new Set(), resizeIdx: -1, panel: new Element(), propsEl: new Element(),
      numberGetters: new WeakMap(), numberSetters: new WeakMap(), commits: 0, targetId: "__motion_fixture", targetName: data.name,
      initialJson: JSON.stringify(data), initialTargetId: "__motion_fixture", lastCommitted: JSON.stringify(data),
      commit() { this.commits++; return true; }, renderProps() {},
      getLevel: () => ({ pickRoot: new THREE.Group() }), hooks: { rebuild() {}, resetPreview() {} },
    });
    return editor;
  };
  const build = data => new Level(new THREE.Scene(), { id: "__motion_fixture", name: data.name, data: clone(data) });
  const vectorNear = (actual, expected, message, tolerance = 1e-7) =>
    assert.ok(actual.distanceTo(expected) < tolerance,
      `${message}: actual ${actual.toArray()} expected ${expected.toArray()}`);
  const runtime = (level, t, index = 0) => t === "mover" ? level.movers[index] : t === "rail" ? level.movingRails[index] : level.ropeSwings[index];
  const offset = (item, t) => t === "mover" ? item.mesh.position.clone().sub(item.base)
    : t === "rail" ? item.object.position.clone() : item.anchor.clone().sub(item.travel.base);
  check("camera framing validation, source/runtime capture and editor world-anchor transforms", () => {
    const view={t:"camnode",cameraView:true,p:[3,4,5],s:[40,60,30],yaw:0,radius:10,
      cameraPosition:[0,9,39],cameraTarget:[0,6,-7],cameraFov:43,cameraFollowDistance:14.5,cameraIntroDistance:4};
    const data=fixture([view]);assert.ok(normalizeCustomLevelData(data));
    for(const patch of [{cameraPosition:[0,1]},{cameraPosition:[NaN,0,0]},{cameraTarget:undefined},
      {cameraFollowDistance:NaN},{cameraFollowDistance:1},{cameraFollowDistance:101},
      {cameraIntroDistance:-1},{cameraIntroDistance:"4"},{cameraFollowDistance:undefined},
      {cameraFov:"43"},{cameraFov:0},{cameraFov:121},{cameraTarget:view.cameraPosition},{t:"platform"},{cameraView:false}])
      assert.equal(normalizeCustomLevelData(fixture([{...view,...patch}])),null,`invalid framing accepted ${JSON.stringify(patch)}`);
    const native=build(data);
    try {
      for(const fromRuntime of [false,true]){
        if(fromRuntime)native.builtFromData=null;
        const captured=native.captureData().components.find(c=>c.cameraView);
        assert.deepEqual(captured.cameraPosition,view.cameraPosition);assert.deepEqual(captured.cameraTarget,view.cameraTarget);assert.equal(captured.cameraFov,43);
        assert.equal(captured.cameraFollowDistance,14.5);assert.equal(captured.cameraIntroDistance,4);
        const reopened=build(fixture([captured]));
        try {assert.deepEqual(reopened.cameraViews[0].cameraPosition,view.cameraPosition);assert.deepEqual(reopened.cameraViews[0].cameraTarget,view.cameraTarget);}
        finally {reopened.dispose();}
      }
    } finally {native.dispose();}
    const moved=clone(view);setComponentPosition(moved,[6,6,1]);
    assert.deepEqual(moved.cameraPosition,[3,11,35]);assert.deepEqual(moved.cameraTarget,[3,8,-11]);
    const editor=editorFor(data);editor.rotateSelection(90);
    const rotated=editor.data.components[0];assert.equal(rotated.yaw,90);
    assert.deepEqual(rotated.cameraPosition,[37,9,8]);assert.deepEqual(rotated.cameraTarget,[-9,6,8]);
    editor.rotateSelection(-90);assert.deepEqual(editor.data.components[0],view);
    editor.applyScaleNoCommit(2,3,4,new THREE.Vector3(1,2,3));
    const scaled=editor.data.components[0];
    assert.deepEqual(scaled.cameraPosition,[-1,23,147]);assert.deepEqual(scaled.cameraTarget,[-1,14,-37]);
    assert.deepEqual(scaled.s,[80,180,120]);assert.equal(scaled.cameraFov,43);
    assert.ok(normalizeCustomLevelData(editor.data));
  });
  const baseComponent = t => ({ t, p: [3, 8, -9], speed: 1.3, phase: .7,
    ...(t === "mover" ? { s: [6, .8, 3], amp: 3 }
      : t === "rail" ? { amp: 3, pts: [[-2, 4, 0, 0], [2, 0, 0, 1], [-1, -6, 0, 2]], invisible: true }
        : { len: 6, amp: .8, range: 3, cycle: .6, travelPhase: 1.2 }),
  });
  function compareMotion(sourceData, editedData, t, transform, linear, grips = true) {
    assert.ok(normalizeCustomLevelData(editedData), "transformed level no longer validates");
    const source = build(sourceData), edited = build(editedData);
    try {
      const a = runtime(source, t), b = runtime(edited, t);
      for (const dt of [0, .125, .375, .5, 1, .25]) {
        source.update(dt); edited.update(dt);
        vectorNear(offset(b, t), offset(a, t).applyMatrix3(linear), `${t} travel offset`);
        if (t === "mover") {
          vectorNear(b.mesh.position, a.mesh.position.clone().applyMatrix4(transform), "moving collider position");
          vectorNear(b.lastDelta, a.lastDelta.clone().applyMatrix3(linear), "platform rider delta");
          b.mesh.updateWorldMatrix(true, false);
          vectorNear(b.mesh.getWorldPosition(new THREE.Vector3()), b.mesh.position, "collider world matrix");
        } else if (t === "rail") {
          assert.equal(a.rail.points.length, b.rail.points.length);
          b.rail.points.forEach((point, i) => vectorNear(point, a.rail.points[i].clone().applyMatrix4(transform), `grind point ${i}`));
          assert.equal(b.rail.object.children.length, 0, "invisible moving rail became visible");
        } else {
          vectorNear(b.anchor, a.anchor.clone().applyMatrix4(transform), "rope anchor");
          vectorNear(b.anchorVel, a.anchorVel.clone().applyMatrix3(linear), "ferry release velocity");
          assert.equal(b.phase, a.phase, "rotation changed swing phase");
          assert.equal(b.travel.phase, a.travel.phase, "rotation changed travel phase");
          if (grips) {
            vectorNear(edited.ropePointAt(b, 4, new THREE.Vector3()),
              source.ropePointAt(a, 4, new THREE.Vector3()).applyMatrix4(transform), "moving rope grip");
            vectorNear(edited.ropeVelAt(b, 4, new THREE.Vector3()),
              source.ropeVelAt(a, 4, new THREE.Vector3()).applyMatrix3(linear), "rope rider release velocity");
            for (const [level, rope] of [[source, a], [edited, b]]) {
              rope.pivot.updateWorldMatrix(true, true);
              vectorNear(rope.visual.endKnot.getWorldPosition(new THREE.Vector3()),
                level.ropePointAt(rope, rope.len, new THREE.Vector3()), "braided knot/contact endpoint", 1e-5);
              const ring = Math.floor(rope.visual.segments * .57), center = new THREE.Vector3();
              const positions = rope.visual.mesh.geometry.attributes.position;
              const sides = rope.visual.radialSegments;
              for (let side = 0; side < sides; side++) center.add(new THREE.Vector3().fromBufferAttribute(positions, ring * (sides + 1) + side));
              center.multiplyScalar(1 / sides).applyMatrix4(rope.visual.mesh.matrixWorld);
              const distance = ring / rope.visual.segments * rope.len;
              vectorNear(center, level.ropePointAt(rope, distance, new THREE.Vector3()), "braid centre/contact grip", 1e-5);
              assert.ok(Math.abs(level.ropeClosestDistance(rope, center) - distance) < .006,
                "closest-curve grab no longer meets the visible braided rope");
            }
          }
        }
      }
    } finally { source.dispose(); edited.dispose(); }
  }
  for (const quality of ["?lite", ""]) {
    window.location.search = quality;
    const mode = quality ? "lite" : "full";
    for (const t of ["mover", "rail", "ropeswing"]) {
      check(`${mode}: ${t} default/explicit signed axes follow ±90° without changing clocks`, () => {
        for (const axis of [undefined, "x", "y", "z"]) for (const travelSign of [undefined, -1]) for (const turn of [90, -90]) {
          const c = { ...baseComponent(t), ...(axis ? { axis } : {}), ...(travelSign ? { travelSign } : {}) };
          const data = fixture([c]), editor = editorFor(data); editor.rotateSelection(turn);
          const r = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn));
          const pivot = new THREE.Vector3(c.p[0], 0, c.p[2]);
          const transform = new THREE.Matrix4().makeTranslation(...pivot.toArray()).multiply(r)
            .multiply(new THREE.Matrix4().makeTranslation(...pivot.clone().negate().toArray()));
          compareMotion(data, editor.data, t, transform, new THREE.Matrix3().setFromMatrix4(r));
          assert.equal(editor.data.components[0].phase, c.phase);
          assert.equal(editor.data.components[0].travelPhase, c.travelPhase);
        }
      });
      check(`${mode}: ${t} repeated quarter turns restore motion and opposite turns cancel`, () => {
        const data = fixture([baseComponent(t)]), editor = editorFor(data);
        for (let i = 0; i < 4; i++) editor.rotateSelection(90);
        compareMotion(data, editor.data, t, new THREE.Matrix4(), new THREE.Matrix3());
        assert.equal(editor.data.components[0].travelSign, undefined, "positive default sign was unnecessarily materialized");
        editor.rotateSelection(-90); editor.rotateSelection(90);
        compareMotion(data, editor.data, t, new THREE.Matrix4(), new THREE.Matrix3());
      });
      check(`${mode}: ${t} signed group travel follows translation, rotation and world-axis scaling`, () => {
        const c = baseComponent(t), other = { t: "platform", p: [-7, 3, -1], s: [2, 1, 4] };
        const data = fixture([c, other]), editor = editorFor(data, 2);
        const pivot = new THREE.Vector3((c.p[0] + other.p[0]) / 2, 0, (c.p[2] + other.p[2]) / 2);
        const r = new THREE.Matrix4().makeRotationY(Math.PI / 2);
        editor.rotateSelection(90);
        const scale = new THREE.Vector3(2, 1, 3), anchor = new THREE.Vector3(1, -2, 3);
        editor.applyScaleNoCommit(...scale.toArray(), anchor);
        const transform = new THREE.Matrix4().makeTranslation(...anchor.toArray())
          .multiply(new THREE.Matrix4().makeScale(...scale.toArray()))
          .multiply(new THREE.Matrix4().makeTranslation(...anchor.clone().negate().toArray()))
          .multiply(new THREE.Matrix4().makeTranslation(...pivot.toArray())).multiply(r)
          .multiply(new THREE.Matrix4().makeTranslation(...pivot.clone().negate().toArray()));
        // A circular rope swing is not an arbitrary affine deformable mesh;
        // here assert its anchor path/velocity, while rotations above assert grips.
        compareMotion(data, editor.data, t, transform, new THREE.Matrix3().setFromMatrix4(transform), false);
      });
    }
    // (the last of the three rope ferries Nightworks had until its new course of 29 December 2026: no level carries one now)
    check(`${mode}: a rope ferry retains independent clocks and flexible grips`, () => {
      const native = build(fixture([{ t: "ropeswing", dkind: "nightanchorrock", p: [-36, 34.6, -202], len: 7, amp: .75, speed: 0, phase: 0, yaw: 0, axis: "x", range: 5.5, cycle: .4, travelPhase: Math.PI / 2 }]));
      let edited;
      try {
        const source = native.ropeSwings.find(rope => rope.travel && Math.abs(rope.travel.phase - rope.phase) > .1);
        assert.ok(source, "native phase sentinel disappeared");
        const captured = native.captureData();
        const c = captured.components.find(component => component.t === "ropeswing" && component.p[0] === -36 && component.p[2] === -202);
        assert.ok(c && c.travelPhase === Math.PI / 2, "source capture merged independent clocks");
        assert.equal(c.speed, 0, "natural length-dependent frequency became a rounded fixed speed");
        const normalized = parseCustomLevelJson(JSON.stringify(fixture([c])));
        assert.ok(normalized); edited = build(normalized);
        const rebuilt = edited.ropeSwings[0];
        for (const dt of [0, .125, .5, 1, 1, 30, .1]) {
          native.update(dt); edited.update(dt);
          vectorNear(rebuilt.anchor, source.anchor, "native ferry position");
          vectorNear(edited.ropePointAt(rebuilt, 4, new THREE.Vector3()),
            native.ropePointAt(source, 4, new THREE.Vector3()), "native ferry grip");
        }
        const scaled = editorFor(normalized); scaled.applyScaleNoCommit(1, 2, 1, new THREE.Vector3(...c.p));
        const taller = build(scaled.data);
        try { assert.equal(taller.ropeSwings[0].speed, Math.sqrt(11 / (2 * c.len)), "length edit did not retain natural rope timing"); }
        finally { taller.dispose(); }
      } finally { native.dispose(); edited?.dispose(); }
    });
    check(`${mode}: captured negative travel and independent phases survive reopening`, () => {
      for (const t of ["mover", "rail", "ropeswing"]) {
        const c = { ...baseComponent(t), travelSign: -1, axis: "z" }, data = fixture([c]);
        const native = build(data);
        try {
          native.update(.7); native.update(.2); native.builtFromData = null;
          const captured = native.captureData(), capturedMotion = captured.components.find(component => component.t === t);
          assert.equal(capturedMotion.travelSign, -1);
          if (t === "ropeswing") assert.equal(capturedMotion.travelPhase, c.travelPhase);
          compareMotion(data, fixture([capturedMotion]), t, new THREE.Matrix4(), new THREE.Matrix3());
        } finally { native.dispose(); }
      }
    });
    check(`${mode}: legacy natural rope capture retains speed zero and independent anchor clock`, () => {
      const data = fixture([{ ...baseComponent("ropeswing"), speed: 0, travelSign: -1 }]), native = build(data);
      try {
        // The current Nightworks is data-backed. Exercise the legacy helper
        // capture seam separately so its provenance does not become untested.
        native.builtFromData = null;
        const c = native.captureData().components.find(component => component.t === "ropeswing");
        assert.equal(c.speed, 0); assert.equal(c.travelPhase, 1.2); assert.equal(c.travelSign, -1);
        compareMotion(data, fixture([c]), "ropeswing", new THREE.Matrix4(), new THREE.Matrix3());
      } finally { native.dispose(); }
    });
    for (const t of ["platform", "mover", "phasepad"]) {
      check(`${mode}: asymmetric Nightworks ${t} hulls, support and torches follow group turns`, () => {
        for (const yaw of [0, 37, 90]) for (const turn of [90, -90]) {
          const c = { t, dkind: t === "platform" ? "nightplateau" : t === "mover" ? "nightsteppingrock" : "nightphaserock",
            p: [3, 8, -9], s: [6, 4, 3], yaw,
            ...(t === "mover" ? { amp: 3, axis: "x", phase: .7, speed: 1.3, lit: true }
              : t === "phasepad" ? { cycle: 4, phase: .15, amp: .55 } : {}) };
          const data = fixture([c, { t: "platform", p: [-7, 3, -1], s: [2, 1, 4] }]), editor = editorFor(data, 2);
          editor.rotateSelection(turn);
          assert.deepEqual(editor.data.components[0].s, c.s, "rock yaw and size were both rotated");
          const pivot = new THREE.Vector3(-2, 0, -5);
          const transform = new THREE.Matrix4().makeTranslation(...pivot.toArray())
            .multiply(new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn)))
            .multiply(new THREE.Matrix4().makeTranslation(...pivot.clone().negate().toArray()));
          const a = build(data), b = build(editor.data);
          try {
            const source = a.nightworksRocks.solids[0].mesh, target = b.nightworksRocks.solids[0].mesh;
            for (const dt of [0, .25, .5, 2]) {
              a.update(dt); b.update(dt); a.root.updateMatrixWorld(true); b.root.updateMatrixWorld(true);
              const p = source.geometry.attributes.position, q = target.geometry.attributes.position;
              assert.equal(p.count, q.count);
              for (let i = 0; i < p.count; i++)
                vectorNear(new THREE.Vector3().fromBufferAttribute(q, i).applyMatrix4(target.matrixWorld),
                  new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(source.matrixWorld).applyMatrix4(transform),
                  `rock hull vertex ${i}`, .00005);
              assert.equal(a.groundMeshes.includes(source), b.groundMeshes.includes(target), "phase collision timing changed");
              const ray = new THREE.Raycaster(source.position.clone().add(new THREE.Vector3(0, 20, 0)), new THREE.Vector3(0, -1, 0));
              const before = ray.intersectObject(source, false)[0]; assert.ok(before, "source rock has no supported top");
              const expected = before.point.clone().applyMatrix4(transform);
              ray.set(expected.clone().add(new THREE.Vector3(0, 20, 0)), new THREE.Vector3(0, -1, 0));
              const after = ray.intersectObject(target, false)[0]; assert.ok(after, "rotated rock lost supported top");
              vectorNear(after.point, expected, "rotated support ray", .00005);
              assert.equal(a.torches.length, b.torches.length);
              a.torches.forEach((torch, i) => {
                vectorNear(b.torches[i].group.position, torch.group.position.clone().applyMatrix4(transform), "rock brazier");
                vectorNear(b.torches[i].lightAt, torch.lightAt.clone().applyMatrix4(transform), "rock moving light");
              });
            }
          } finally { a.dispose(); b.dispose(); }
        }
      });
      check(`${mode}: rotated Nightworks ${t} supports nonuniform world-axis scaling`, () => {
        const c = { t, dkind: t === "platform" ? "nightplateau" : t === "mover" ? "nightsteppingrock" : "nightphaserock",
          p: [3, 8, -9], s: [6, 4, 3], yaw: 0, ...(t === "mover" ? { amp: 3, phase: .7, speed: 1.3 } : {}) };
        const data = fixture([c]), rotated = editorFor(data); rotated.rotateSelection(90);
        const scaled = editorFor(rotated.data), anchor = new THREE.Vector3(...c.p), scale = new THREE.Vector3(2, 1.5, 3);
        scaled.applyScaleNoCommit(...scale.toArray(), anchor);
        const transform = new THREE.Matrix4().makeTranslation(...anchor.toArray())
          .multiply(new THREE.Matrix4().makeScale(...scale.toArray()))
          .multiply(new THREE.Matrix4().makeTranslation(...anchor.clone().negate().toArray()));
        const a = build(rotated.data), b = build(scaled.data);
        try {
          a.update(0); b.update(0);
          const source = a.nightworksRocks.solids[0].mesh, target = b.nightworksRocks.solids[0].mesh;
          source.updateWorldMatrix(true, false); target.updateWorldMatrix(true, false);
          const p = source.geometry.attributes.position, q = target.geometry.attributes.position;
          for (let i = 0; i < p.count; i++)
            vectorNear(new THREE.Vector3().fromBufferAttribute(q, i).applyMatrix4(target.matrixWorld),
              new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(source.matrixWorld).applyMatrix4(transform), "scaled rock hull", .00005);
        } finally { a.dispose(); b.dispose(); }
      });
    }
    check(`${mode}: diagonal moving rock ridge keeps its signed grind line over its collider`, () => {
      for (const yaw of [0, 45, 90, 137]) for (const travelSign of [1, -1]) {
        const c = { t: "rail", dkind: "nightrockridge", p: [3, 8, -9], len: 12, yaw, axis: "x", amp: 3, phase: .7, speed: 1.3, travelSign };
        const data = fixture([c]), editor = editorFor(data); editor.rotateSelection(90);
        const a = build(data), b = build(editor.data);
        try {
          const pivot = new THREE.Vector3(c.p[0], 0, c.p[2]);
          const transform = new THREE.Matrix4().makeTranslation(...pivot.toArray())
            .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))
            .multiply(new THREE.Matrix4().makeTranslation(...pivot.clone().negate().toArray()));
          for (const dt of [0, .25, .5, 1]) {
            a.update(dt); b.update(dt);
            for (const level of [a, b]) {
              const rail = level.movingRails[0], mover = level.movers[0], p = mover.mesh.geometry.attributes.position;
              vectorNear(mover.mesh.position.clone().sub(mover.base), rail.object.position, "ridge solid and grind travel separated");
              const along = rail.rail.points.at(-1).clone().sub(rail.rail.points[0]).normalize(), across = new THREE.Vector3(-along.z, 0, along.x);
              let crossMin = Infinity, crossMax = -Infinity, alongMin = Infinity, alongMax = -Infinity;
              for (let i = 0; i < p.count; i++) {
                const vertex = new THREE.Vector3().fromBufferAttribute(p, i), cross = vertex.dot(across), forward = vertex.dot(along);
                crossMin = Math.min(crossMin, cross); crossMax = Math.max(crossMax, cross);
                alongMin = Math.min(alongMin, forward); alongMax = Math.max(alongMax, forward);
              }
              assert.ok(crossMax - crossMin < 1 && alongMax - alongMin > 8, "rock hull crossed its grind line at edited yaw");
            }
            const source = a.movers[0].mesh, target = b.movers[0].mesh;
            source.updateWorldMatrix(true, false); target.updateWorldMatrix(true, false);
            const p = source.geometry.attributes.position, q = target.geometry.attributes.position;
            for (let i = 0; i < p.count; i++) vectorNear(new THREE.Vector3().fromBufferAttribute(q, i).applyMatrix4(target.matrixWorld),
              new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(source.matrixWorld).applyMatrix4(transform), "rotated ridge hull", .00005);
            b.movingRails[0].rail.points.forEach((point, i) => vectorNear(point,
              a.movingRails[0].rail.points[i].clone().applyMatrix4(transform), "rotated ridge grind point"));
          }
        } finally { a.dispose(); b.dispose(); }
      }
    });
  }
  check("travel schema rejects wrong types, excessive phase and unsupported component owners", () => {
    for (const travelSign of [0, 2, -2, true, "-1", null, [], {}])
      assert.equal(normalizeCustomLevelData(fixture([{ ...baseComponent("mover"), travelSign }])), null);
    for (const travelPhase of [100001, -100001, true, "1", null, [], {}])
      assert.equal(normalizeCustomLevelData(fixture([{ ...baseComponent("ropeswing"), travelPhase }])), null);
    assert.equal(normalizeCustomLevelData(fixture([{ t: "platform", p: [0, 0, 0], travelSign: -1 }])), null);
    assert.equal(normalizeCustomLevelData(fixture([{ ...baseComponent("mover"), travelPhase: 1 }])), null);
    for (const t of ["mover", "rail", "ropeswing"])
      assert.ok(normalizeCustomLevelData(fixture([{ ...baseComponent(t), travelSign: 1 }])));
  });
  check("sparse motion inspectors remain pure and expose effective travel direction/phase", () => {
    for (const t of ["mover", "rail", "ropeswing"]) {
      const c = t === "ropeswing" ? { t, p: [0, 8, 0], range: 3, phase: .7 } : { t, p: [0, 8, 0], amp: 3 };
      const data = fixture([c]), editor = editorFor(data);
      editor.renderProps = Editor.prototype.renderProps;
      const before = JSON.stringify(editor.data); editor.renderProps();
      assert.equal(JSON.stringify(editor.data), before);
      const nodes = allElements(editor.propsEl);
      const direction = nodes.find(node => node.tagName === "SELECT" && node["aria-label"] === "travel axis");
      assert.ok(direction,t);
      assert.equal(direction.value,"x");
      direction.value = "z"; direction.dispatch("change");
      assert.equal(editor.data.components[0].axis, "z");
      const reversal = allElements(editor.propsEl).find(node => node.children[0]?.textContent === "reverse travel").children[1];
      reversal.checked = true; reversal.dispatch("change"); assert.equal(editor.data.components[0].travelSign, -1);
      reversal.checked = false; reversal.dispatch("change"); assert.equal(editor.data.components[0].travelSign, undefined);
      if (t === "ropeswing") {
        const phase = allElements(editor.propsEl).find(node => node.children[0]?.textContent === "ferry phase").children[1];
        assert.equal(Number(phase.value), .7); phase.value = "1.2"; phase.dispatch("change");
        assert.equal(editor.data.components[0].phase, .7); assert.equal(editor.data.components[0].travelPhase, 1.2);
      }
    }
  });
  check("resizing a diagonal ferry preserves its route through scaled landings", () => {
    for (const axis of ["x", "z"]) {
      const c = { ...baseComponent("mover"), axis, pathYaw: 40, travelSign: -1 };
      const data = fixture([c]), editor = editorFor(data);
      const scale = new THREE.Matrix4().makeScale(2,1,3);
      editor.applyScaleNoCommit(2,1,3,new THREE.Vector3());
      compareMotion(data, editor.data, "mover", scale, new THREE.Matrix3().setFromMatrix4(scale));
    }
  });
  check("cyan motion handles edit real travel endpoints and both ellipse radii", () => {
    for (const axis of ["x", "y", "z"]) for (const orbit of [undefined, [4, 6]]) {
      const c = { t: "mover", p: [2,5,-8], s: [6,.8,4], amp: 3, yaw: 52, pathYaw: 30,
        axis, travelSign: -1, ...(orbit && { orbit }) };
      const editor = editorFor(fixture([c]));
      const handles = editor.handleDefsFor(c).filter(d => d.motion);
      assert.equal(handles.length, orbit ? 4 : 2);
      const before = clone(c);
      for (const [i, h] of handles.entries()) {
        const next = clone(c);
        h.apply(c, next, 1);
        h.apply(c, next, 2);
        assert.deepEqual(next.p, c.p);
        assert.deepEqual(next.s, c.s);
        if (orbit) assert.deepEqual(next.orbit, i < 2 ? [6,6] : [4,8]);
        else assert.equal(next.amp, 5);
        const changed = editor.handleDefsFor(next).filter(d => d.motion)[i];
        vectorNear(changed.pos, h.pos.clone().addScaledVector(h.dir, 2), "drag distance in world space");
        assert.ok(normalizeCustomLevelData(fixture([next])));
      }
      assert.deepEqual(c, before, "drag mutated grab snapshot");
    }
  });
  check("block conversion keeps tops, sizes, yaw, names and selection in one transaction", () => {
    const data = fixture([
      { t: "platform", p: [2, 5, -8], s: [7, 2, 4], yaw: 33, nm: "bank" },
      { t: "wall", p: [2, 4, -14], s: [4, 2, 6], walkableTop: true, nm: "post" },
    ]);
    const editor = editorFor(data, 2);
    editor.renderProps = Editor.prototype.renderProps;
    editor.renderProps();
    const choose = () => allElements(editor.propsEl).find(node => node["aria-label"] === "convert to");
    assert.deepEqual(editor.data, data);
    const select = choose();
    select.value = "phasepad";
    select.dispatch("change");
    assert.equal(editor.commits, 1);
    assert.ok(normalizeCustomLevelData(editor.data));
    assert.deepEqual(editor.sel, [0, 1]);
    for (const [i, c] of editor.data.components.slice(0,2).entries()) {
      assert.equal(c.t, "phasepad");
      assert.equal(c.p[1], 6);
      assert.equal(c.beat ?? 0, i);
      assert.equal(c.walkableTop, undefined);
      for (const key of ["nm", "s", "yaw"]) assert.deepEqual(c[key], data.components[i][key]);
    }
    const back = choose();
    back.value = "platform";
    back.dispatch("change");
    assert.equal(editor.commits, 2);
    assert.deepEqual(editor.data.components[0], data.components[0]);
    assert.equal(editor.data.components[1].p[1], 5);
    assert.equal(editor.data.components[1].beat, undefined);
    editor.data.components[0].emissive = "#112233";
    editor.renderProps();
    assert.ok(!allElements(choose()).some(node => node.value === "phasepad"), "can't keep emission on a timed pad");
    assert.ok(allElements(choose()).some(node => node.value === "crumble"), "crumbling blocks support emission");
    editor.data.components[0].pts = [[0,0],[4,0],[4,4]];
    editor.renderProps();
    assert.equal(choose(), undefined, "drawn geometry must not be flattened");
  });
  check("pickup lift travel anchors the loading floor and every handle respects its dimensions", () => {
    const c = { t: "mover", p: [3,3.5,-8], s: [5,.5,5], pickupLift: true, axis: "y", amp: 3 };
    const data = fixture([c]), editor = editorFor(data);
    const handles = editor.handleDefsFor(c);
    assert.equal(handles.filter(h => h.motion).length, 1);
    for (const h of handles) {
      const next = clone(c);
      h.apply(c, next, h.motion ? 4 : h.dir.y ? 12 : -12);
      if (h.motion) {
        assert.equal(next.amp, 5);
        assert.equal(next.p[1], 5.5);
      }
      assert.ok(normalizeCustomLevelData(fixture([next])));
    }
    editor.renderProps = Editor.prototype.renderProps;
    editor.renderProps();
    const nodes = () => allElements(editor.propsEl);
    const toggle = () => nodes().find(n => n["aria-label"] === "pickup panels");
    assert.equal(toggle().checked, true);
    assert.ok(nodes().some(n => n["aria-label"] === "pickup floor Y"));
    assert.ok(!nodes().some(n => n["aria-label"] === "orbit"));
    const panel = toggle();
    panel.checked = false;
    panel.dispatch("change");
    assert.equal(editor.data.components[0].pickupLift, undefined);
    assert.ok(nodes().some(n => n["aria-label"] === "orbit"));
    assert.equal(editor.commits, 1);
  });
  check("API switches and dependent values use the same inspector setters in either key order", () => {
    const edit = (source, values) => {
      const editor = editorFor(fixture([source]));
      editor.renderProps = Editor.prototype.renderProps;
      editor.renderProps();
      editor.editSelection(values);
      assert.equal(editor.commits, 1);
      assert.ok(normalizeCustomLevelData(editor.data));
      return editor.data.components[0];
    };
    for (const [source, values, expected] of [
      [{t:"mover"}, {axis:"z",orbit:true,radiusX:3,radiusY:2,speed:-.25,reverseTravel:true},
        {axis:"z",orbit:[3,2],speed:-.25,travelSign:-1}],
      [{t:"mover",axis:"y",pickupLift:true}, {axis:"x",pickupLift:false,orbit:true,radiusY:7,radiusZ:5},
        {axis:"x",orbit:[7,5]}],
      [{t:"mover",axis:"x"}, {travelAxis:"y",pickupPanels:true,travel:3,pickupFloorY:1},
        {axis:"y",pickupLift:true,amp:3,p:[0,4.5,0]}],
      [{t:"wallpath",pts:[[0,0],[1,-1]],solid:false}, {solid:true,walkableTop:true}, {pts:[[0,0],[1,-1]],walkableTop:true}],
      [{t:"wall",invisible:true}, {invisible:false,walkableTop:true}, {walkableTop:true}],
      [{t:"wall"}, {fullWallContact:true,noWallrides:true}, {invisible:true,fullWallContact:true,containment:true}],
      [{t:"wallpath",pts:[[0,0],[2,-4]]}, {glide:true}, {pts:[[0,0],[2,-4]],containment:true,glide:true}],
      [{t:"wallpath",pts:[[0,0],[2,-4]],containment:true,glide:true}, {containment:false}, {pts:[[0,0],[2,-4]]}],
      [{t:"conveyor"}, {speed:-4,travelAxis:"z",crateChutes:false}, {speed:-4,axis:"z",chutes:false}],
      [{t:"phasepad"}, {customLitShare:true,litShare:.73}, {amp:.73}],
      [{t:"phasepad"}, {turns:5,itsTurn:4}, {beats:5,beat:4}],
      [{t:"slotstep",slide:1}, {autoSlide:true,depth:8}, {s:[3,.5,8]}],
      [{t:"slotstep"}, {turns:4,itsTurn:3,cycle:8,slide:1.5}, {beats:4,beat:3,cycle:8,slide:1.5}],
      [{t:"slotstep"}, {slide:1}, {slide:1}],
    ]) {
      for (const keys of [values, Object.fromEntries(Object.entries(values).reverse())]) {
        const result = edit({ p:[0,2,0], ...source }, keys);
        assert.deepEqual(result,{t:source.t,p:[0,2,0],...expected});
      }
    }
  });
  check("guard extra crystals and required park tokens when changing exit goals", () => {
    const editor = editorFor(fixture([{t:"crystal",p:[0,1,-3]},{t:"crystal",p:[0,1,-7]}]));
    editor.requireLiveTools = () => ({});
    editor.showMessage = () => {};
    editor.data.crystalTrials = "archive";
    const source = JSON.stringify(editor.data);
    for (const objective of ["standard","tokens",true,"invalid"]) {
      assert.throws(()=>editor.editCourse({spawnX:9,objective}));
      assert.equal(JSON.stringify(editor.data),source);
    }
    editor.editCourse({objective:"challenge",gentle:true});
    assert.equal(editor.data.gentle,true);
    assert.equal(editor.data.crystalTrials,"challenge");
    assert.equal(editor.commits,1);
    editor.sel=[0,1];
    editor.deleteSelected();
    assert.equal(editor.commits,1);
    assert.equal(editor.data.components.filter(c=>c.t==="crystal").length,2);
    editor.data.components.splice(0,1);
    editor.editCourse({objective:"standard",gentle:false});
    assert.equal(editor.data.crystalTrials,undefined);
    assert.equal(editor.data.gentle,undefined);
    editor.data.skatepark=true;
    assert.throws(()=>editor.editCourse({objective:"tokens"}));
    editor.data.components.push({t:"wumpa",p:[4,1,-5]});
    editor.editCourse({objective:"tokens"});
    assert.equal(editor.data.skateCollectathon,true);
    editor.sel=[editor.data.components.length-1];
    editor.deleteSelected();
    assert.equal(editor.data.components.at(-1).t,"wumpa");
    assert.ok(!editor.addBatch([{t:"clock",p:[0,1,0]}]));
    assert.ok(!editor.addBatch([{t:"comboorb",p:[0,1,0]}]));
    editor.editCourse({objective:"archive"});
    assert.equal(editor.data.skateCollectathon,undefined);
    assert.equal(editor.data.crystalTrials,"archive");
  });
  check("trial targets, gas flames and sky commit together and conflicting times never overwrite a draft", () => {
    const editor=editorFor(fixture([elementPresets.torch.make([4,0,0])]));
    editor.requireLiveTools=()=>({});
    editor.data.relicTime=55;
    editor.editCourse({bronzeTime:48,silverTime:42,goldTime:36,sky:"sunset",gasTorches:true,keepPlayFog:false});
    assert.equal(editor.data.relicTime,undefined);
    assert.deepEqual(editor.data.medalTimes,{gold:36,silver:42,bronze:48});
    assert.ok(editor.data.gasTorches && !editor.data.keepPlayFog && editor.data.sky==="sunset");
    assert.equal(editor.commits,1);
    const before=JSON.stringify(editor.data);
    for (const patch of [{goldTime:44,bronzeTime:40},{goldTime:true},{silverTime:0},{bronzeTime:99999},
      {goldTime:30,customMedals:false},{customMedals:1},{sky:"no-preset"},{gasTorches:"false"}]) {
      assert.throws(()=>editor.editCourse({spawnX:5,...patch}));
      assert.equal(JSON.stringify(editor.data),before);
    }
    editor.editCourse({silverTime:"+=8"});
    assert.deepEqual(editor.data.medalTimes,{gold:36,silver:50,bronze:50});
    assert.ok(normalizeCustomLevelData(editor.data));
    editor.editCourse({customMedals:false,gasTorches:false});
    assert.equal(editor.data.medalTimes,undefined);
    assert.equal(editor.data.gasTorches,false);
  });
  check("camera overrides commit together, reset independently and leave old settings intact on errors", () => {
    const editor = editorFor(fixture([elementPresets.ladder.make([0,7,0])]));
    editor.requireLiveTools = () => ({});
    const patch = { camDist:7,camHeight:6,camPitch:22,camFov:54,holdJumpHeight:true,
      cameraLookAhead:5,cameraAirLift:0,trampolineSideTilt:32,trampolineWeight:.5 };
    editor.editCourse(patch);
    assert.equal(editor.commits,1);
    assert.deepEqual(editor.data.cameraRig,{camDist:7,camHeight:6,camPitch:22,camFov:54,holdJumpHeight:true});
    assert.deepEqual(editor.data.trampolineCamera,{weight:.5,sideTilt:32});
    assert.equal(editor.data.cameraAirLift,0);
    assert.equal(editor.data.cameraLookAhead,5);
    assert.ok(normalizeCustomLevelData(editor.data));
    const saved = structuredClone(editor.data);
    editor.editCourse(patch);
    for (const bad of [{camHeight:true},{camDist:19},{camPitch:"+=24"},{camFov:31},{holdJumpHeight:1},
      {cameraAirLift:-.01},{cameraLookAhead:31},{trampolineWeight:2},{trampolineSideTilt:61},
      {cameraRig:false,camPitch:0},{cameraAirLift:.2,airLiftOverride:false},
      {trampolineCamera:false,trampolineWeight:.5}]) {
      assert.throws(() => editor.editCourse({spawnX:9,camDist:4,...bad}));
      assert.deepEqual(editor.data,saved);
    }
    assert.equal(editor.commits,1);
    editor.editCourse({camHeight:"+=.5",trampolineSideTilt:"-=5",airLiftOverride:false});
    assert.equal(editor.data.cameraRig.camHeight,6.5);
    assert.equal(editor.data.trampolineCamera.sideTilt,27);
    assert.equal(editor.data.cameraAirLift,undefined);
    editor.editCourse({cameraRig:false,cameraLookAhead:0,trampolineCamera:false});
    for (const key of ["cameraRig","cameraLookAhead","trampolineCamera"]) assert.ok(!(key in editor.data));
    assert.equal(editor.commits,3);
  });
  check("course traversal settings validate atomically, preserve selection and ignore no-op edits", () => {
    const editor = editorFor(fixture([elementPresets.ladder.make([0,7,0])]));
    editor.playtest = {};
    editor.hooks.canInspect = () => true;
    const before = JSON.stringify(editor.data);
    editor.editCourse({startOnBoard:false,startWarpPad:false,ledgeGrabs:true,wallPlants:true,ledgeAssist:0});
    assert.equal(editor.commits,0);
    for (const bad of [{spawnY:10,ledgeGrabs:1},{startOnBoard:true,spawnZ:"bad"},{wallPlants:false,ledgeAssist:2},{fallRecoveryDrop:7},{fallRecoveryDrop:121},{foe:"carrier"}]) {
      assert.throws(()=>editor.editCourse(bad));
      assert.equal(JSON.stringify(editor.data),before);
      assert.equal(editor.commits,0);
    }
    const x = editor.data.spawn[0];
    editor.editCourse({spawnX:"+=2",killY:-25,fallRecoveryDrop:18,startOnBoard:true,startWarpPad:true,wallPlants:false,ledgeAssist:.4,perfectGrindBoost:true});
    assert.equal(editor.commits,1);
    assert.deepEqual(editor.sel,[0]);
    assert.equal(editor.data.spawn[0],x+2);
    assert.equal(editor.data.killY,-25);
    assert.equal(editor.data.alwaysSkate,true);
    assert.equal(editor.data.startWarpPad,true);
    assert.equal(editor.data.wallPlants,false);
    assert.equal(editor.data.ledgeAssist,.4);
    assert.equal(editor.data.fallRecoveryDrop,18);
    editor.editCourse({fallRecoveryDrop:0});
    assert.equal(editor.data.fallRecoveryDrop,undefined);
    assert.equal(editor.data.perfectGrindBoost,true);
    const mounted = structuredClone(editor.data);
    for (const v of [{boardX:3},{boardPickup:true},{boardX:"+=1",boardY:0,boardZ:2},
      {boardX:2,boardY:0,boardZ:5,startOnBoard:true},{boardPickup:false,boardY:4},{boardPickup:1}]) {
      assert.throws(()=>editor.editCourse(v));
      assert.deepEqual(editor.data,mounted);
    }
    editor.editCourse({boardZ:12,boardPickup:true,boardY:0,boardX:-2,hugeDropBail:false});
    const at = editor.data.lostBoard;
    assert.deepEqual(at,[-2,0,12]);
    assert.equal(editor.data.hugeDropBail,false);
    assert.throws(()=>editor.editCourse({boardX:4,startOnBoard:true}),/board pickup/);
    assert.throws(()=>editor.editCourse({boardX:4,boardZ:1e6}));
    editor.editCourse({boardX:"+=2",boardY:1});
    assert.deepEqual(at,[-2,0,12]);
    assert.deepEqual(editor.data.lostBoard,[0,1,12]);
    assert.ok(normalizeCustomLevelData(editor.data));
    editor.editCourse({startOnBoard:true,boardPickup:false,hugeDropBail:true});
    assert.deepEqual(editor.data,mounted);
    assert.ok(normalizeCustomLevelData(editor.data));
  });
  check("vertical wrap settings apply together independent of key order and clear without losing fall rules", () => {
    const editor = editorFor(fixture([elementPresets.rail.make([0,1,0])]));
    editor.playtest = {};
    editor.hooks.canInspect = () => true;
    editor.editCourse({wrapCenterX:2,wrapCamera:true,wrapBottom:-20,wrapCenterZ:4,wrapYaw:-18,
      wrapHeight:50,fallRecoveryDrop:42,landingPool:true});
    const saved = clone(editor.data);
    assert.deepEqual(saved.verticalLoop,{minY:-20,height:50,launchCamera:true,twist:{degrees:-18,center:[2,4]}});
    assert.equal(saved.landingMark,"pool");
    assert.ok(normalizeCustomLevelData(saved));
    for (const bad of [{wrapHeight:31},{wrapHeight:0,wrapYaw:12},{wrapBottom:-10001},{wrapCamera:0},
      {wrapYaw:-55,landingPool:false},{wrapCenterZ:10001},{wrapYaw:0,wrapCenterX:1}]) {
      assert.throws(()=>editor.editCourse(bad));
      assert.deepEqual(editor.data,saved);
    }
    assert.equal(editor.commits,1);
    editor.editCourse({wrapHeight:"*=2",wrapYaw:"+=3",wrapCenterZ:"+=2"});
    assert.equal(editor.data.verticalLoop.height,100);
    assert.deepEqual(editor.data.verticalLoop.twist,{degrees:-15,center:[2,6]});
    editor.editCourse({wrapYaw:0,wrapCamera:false});
    assert.deepEqual(editor.data.verticalLoop,{minY:-20,height:100});
    editor.editCourse({wrapHeight:0,landingPool:false});
    assert.equal(editor.data.verticalLoop,undefined);
    assert.equal(editor.data.fallRecoveryDrop,42);
    assert.equal(editor.data.landingMark,undefined);
    assert.throws(()=>editor.editCourse({wrapYaw:20}));
  });
  check("minefield transactions are atomic, move nested world coordinates and keep wired rail IDs valid", () => {
    const editor = editorFor(fixture([elementPresets.rail.make([0,1,0])]));
    editor.hooks.canInspect = () => true;
    const change = patch => {
      editor.playtest = {fields:()=>[], crateBottom:()=>undefined};
      try { return editor.editMinefield(patch); }
      finally { delete editor.playtest; }
    };
    const create = {p:[1,0,5],s:[8,6],spots:[[2,5,1]],rectangles:[[0,6,2,3]]};
    assert.throws(()=>editor.editMinefield(create),/Resume/);
    const id = change(create);
    create.p[0] = 7;
    const copy = editor.minefields();
    copy[0].p[0] = -5;
    assert.equal(editor.minefields()[0].p[0],1);
    change({id,p:[13,4,1]});
    assert.deepEqual(editor.minefields(),[{id,p:[13,4,1],s:[8,6],spots:[[14,1,1]],rectangles:[[12,2,2,3]]}]);
    change({id,p:[13,4,1]});
    assert.equal(editor.commits,2);
    const field = change({p:[1,0,5],s:[8,6],charges:[{p:[2,0,5],kind:"nitro",veil:1,plate:[2,2],cover:"hatch"}],
      lamps:[[0,0,5]],land:.2});
    change({id:field,p:[4,2,3],land:null});
    const moved = editor.minefields()[1];
    assert.deepEqual(moved.charges[0].p,[5,2,3]);
    assert.deepEqual(moved.lamps,[[3,2,3]]);
    assert.equal(moved.land,undefined);
    change({id:field,p:[-8,0,0],charges:[{p:[1,2,3],patch:12}]});
    assert.deepEqual(editor.minefields()[1].charges,[{p:[1,2,3],patch:12}]);
    const before = clone(editor.data), commits = editor.commits;
    for (const bad of [{},{id:600},{id,remove:true,s:[2,3]},{id,charges:[]},{id,s:[23,-1]},{id,p:[0,0]},
      {id:field,charges:[{p:[0,0,0],kind:"dud"}]},{id:field,fuse:.01},{id,p:[6,7,8],rectangles:[[2,3,4,0]]},
      {id,unknown:false},{id:field,charges:[{p:[0,0,0],cover:"snow"}]},{p:[0,0,0],s:[500,500]}])
      assert.throws(()=>change(bad));
    assert.equal(editor.commits,commits);
    assert.deepEqual(editor.data,before);
    editor.renderProps = Editor.prototype.renderProps;
    editor.renderProps();
    assert.throws(()=>editor.editSelection({minefieldTrap:777}));
    editor.editSelection({minefieldTrap:id});
    assert.equal(editor.data.components[0].minefieldTrap,id);
    assert.throws(()=>change({id,remove:true}),/Unlink/);
    editor.editSelection({minefieldTrap:String(field)});
    assert.equal(editor.data.components[0].minefieldTrap,field);
    assert.ok(normalizeCustomLevelData(editor.data));
    change({id,remove:true});
    assert.equal(editor.minefields()[0].id,field);
    editor.editSelection({minefieldTrap:"off"});
    assert.equal(editor.data.components[0].minefieldTrap,undefined);
    change({id:field,remove:true});
    assert.equal(editor.data.minefields,undefined);
  });
  check("path transaction rejects locks, active gestures and invalid shapes without mutating the source", () => {
    const editor = editorFor(fixture([{t:"rail",p:[12,3,4],len:8,yaw:90}]));
    const before = structuredClone(editor.data.components[0]);
    const nodes = [{x:8,y:3,z:4},{x:12,y:6,z:9,radius:2},{x:16,y:3,z:4}];
    editor.data.components[0].lk = true;
    assert.throws(() => editor.editPath({nodes}), /unlocked/);
    delete editor.data.components[0].lk;
    editor.editPointerId = 4;
    assert.throws(() => editor.editPath({nodes}), /gesture/);
    editor.editPointerId = null;
    assert.throws(() => editor.editPath({nodes:[...nodes,{}]}));
    assert.equal(editor.commits,0);
    assert.deepEqual(editor.data.components[0],before);
    editor.editPath({nodes});
    nodes[1].x = 1000;
    assert.equal(editor.commits,1);
    assert.deepEqual(editor.data.components[0].pts[1],[0,5,2,3]);
    assert.ok(normalizeCustomLevelData(editor.data));
  });
  check("float a crate, reshape the landings, re-link and remove the tide", () => {
    const pool = elementPresets.tidalPool.make([0,0,0]);
    const other = elementPresets.tidalPool.make([30,0,0]);
    other.tide.id = 17;
    const editor = editorFor(fixture([{t:"crate",kind:"wood",p:[0,0,0]},pool,other]));
    editor.renderProps = Editor.prototype.renderProps;
    editor.renderProps();
    const box = () => editor.data.components[0];
    for (const bad of [{tidePool:19},{landings:3},{tidePool:17,landings:9},{tidePool:17,stop3Z:2}]) {
      assert.throws(() => editor.editSelection(bad));
      assert.equal(editor.commits,0);
      assert.equal(box().drift,undefined);
    }
    editor.editSelection({stop3Z:1,stop2X:3,landings:3,tidePool:17});
    assert.equal(editor.commits,1);
    assert.deepEqual(box().drift,{pool:17,stops:[[3,0],[2,1]]});
    const handles = editor.handleDefsFor(box()).filter(h => h.motion), moved = clone(box());
    assert.equal(handles.length,4);
    handles[3].apply(box(),moved,2);
    assert.deepEqual(moved.drift.stops,[[3,0],[2,3]]);
    editor.editSelection({tidePool:String(pool.tide.id)});
    assert.deepEqual(box().drift,{pool:pool.tide.id,stops:[[3,0],[2,1]]});
    assert.ok(normalizeCustomLevelData(editor.data));
    editor.editSelection({landings:2});
    assert.deepEqual(box().drift.stops,[[3,0]]);
    editor.editSelection({tidePool:"off"});
    assert.equal(box().drift,undefined);
  });
  const traversalEditor = type => {
    const piece = elementPresets[type].make([0,4,0]);
    const course = fixture([piece]);
    if (type === 'gate') course.components.pop();
    const editor = editorFor(course);
    editor.renderProps = Editor.prototype.renderProps;
    editor.renderProps();
    return editor;
  };
  check("wiring uses complete unlocked groups, including nested and editor-only groups", () => {
    const editor = editorFor(fixture([elementPresets.switchCrate.make([0,0,0]),
      elementPresets.switchPlatform.make([0,4,-5]),{t:'crate',kind:'wood',p:[6,0,5]},
      {t:'crate',kind:'wood',p:[7,0,5],lk:true},{t:'crate',kind:'wood',p:[8,0,5],outline:true}]));
    const c = editor.data.components;
    editor.requireLiveTools = () => ({});
    editor.showMessage = () => {};
    editor.selectTarget = indices => {editor.sel = [...indices];};
    const links = i => editor.switchLinks(c[i]);
    const reject = (indices,remove=false) => {
      const before = JSON.stringify(editor.data), n = editor.commits;
      assert.throws(()=>editor.groupTargets(indices,remove));
      assert.equal(JSON.stringify(editor.data),before);
      assert.equal(editor.commits,n);
    };
    assert.deepEqual(links(0).targets,[1,4]);
    assert.deepEqual(links(1).switches,[0]);
    reject([0]); reject([0,0]); reject([0,3]); reject([0,99]); reject([0,1],true);
    editor.groupTargets([0,1]);
    assert.deepEqual(links(0).targets,[1]);
    assert.deepEqual(links(4).switches,[]);
    reject([0,1]); reject([1,2]); reject([0],true); reject([1,2],true);
    editor.groupTargets([0,1,2]);
    assert.deepEqual(links(0).targets,[1,2]);
    assert.deepEqual(links(2).switches,[0]);
    reject([0,1],true);
    c[1].lk = true; reject([0,1,2],true); delete c[1].lk;
    editor.groupTargets([0,1,2],true);
    assert.deepEqual(links(0).targets,[1]);
    assert.equal(links(2),undefined);
    assert.equal(editor.commits,3);
    assert.ok(normalizeCustomLevelData(editor.data));
    editor.data.groups[0].editorOnly = true;
    assert.deepEqual(links(0).targets,[1,4]);
    editor.groupTargets([0,1],true);
    assert.equal(editor.data.groups.length,0);
    assert.equal(editor.commits,4);
  });
  check("a routed stone has XYZ floor points and carries its trigger on translation", () => {
    const editor = traversalEditor("routedStone");
    editor.editPath({nodes:[{x:0,y:4,z:0},{x:2,y:5,z:0},{x:3,y:0,z:4}]});
    editor.editSelection({x:3,y:5,z:1,triggerYaw:30});
    const c=editor.data.components[0];
    assert.deepEqual(c.pts,[[3,5,1],[5,6,1],[6,1,5]]);
    assert.deepEqual(c.cue.zone,[8,6,7,6,5,4,30]);
    const knots=editor.handleDefsFor(c).filter(d=>d.vtx!==undefined);
    assert.equal(knots.length,3);
    assert.ok(Math.abs(knots[1].pos.y-6.1)<1e-6);
    assert.ok(normalizeCustomLevelData(editor.data));
  });
  check("a cue or camera switch drops only dependent fields", () => {
    const flash = traversalEditor("bolt");
    flash.editSelection({stayInZone:true,triggerWidth:5,delay:1.2,visit:"first"});
    flash.editSelection({trigger:"beat",phase:1,every:3,reach:50});
    flash.editSelection({trigger:"boulder"});
    let c=flash.data.components[0];
    assert.deepEqual(c.bolt,{mark:2.5});
    assert.equal(c.cue.by,"boulder");
    assert.ok(normalizeCustomLevelData(flash.data));
    const shot=traversalEditor("cameraView");
    shot.editSelection({cameraTelephoto:true,cameraFollowCourse:true,cameraKeepDistance:true});
    shot.editSelection({cameraKeepDistance:false,changeMovement:true});
    c=shot.data.components[0];
    assert.equal(c.cameraPresentationOnly,undefined);
    assert.equal(c.cameraFollowCourse,undefined);
    assert.equal(c.cameraTelephoto,undefined);
    assert.ok(normalizeCustomLevelData(shot.data));
  });
  check("triggered deck motion edits keep a valid native cue through action changes", () => {
    const ed=traversalEditor("arrivalPlatform");
    const piece=()=>ed.data.components[0];
    for(const values of [
      {deckAction:"withdraw",toY:-8,trigger:"checkpoint",ease:"linear"},
      {deckAction:"temporary",fromX:7,lasts:6,back:.5,leaves:"launch",hiddenUntilTriggered:false},
      {timedExit:false,trigger:"boulder"},
      {deckAction:"burst",trigger:"blast",burst:7,shake:.5,delay:1},
      {deckAction:"arrive",trigger:"runner",hiddenUntilTriggered:true,seconds:1.1},
    ]) {
      ed.editSelection(values);
      assert.ok(normalizeCustomLevelData(ed.data));
      if(values.deckAction) assert.equal(elementType(piece()),({
        arrive:"arrivalPlatform",withdraw:"withdrawWall",temporary:"temporaryPlatform",burst:"burstFloor",
      })[values.deckAction]);
      if(values.timedExit===false) assert.equal(piece().cue.lasts,undefined);
    }
    assert.equal(piece().cue.seconds,1.1);
    assert.equal(piece().cue.burst,undefined);
    const before=clone(piece());
    assert.throws(()=>ed.editSelection({deckAction:"burst",trigger:"runner",fromX:6}));
    assert.deepEqual(piece(),before);
  });
  for (const [type, values, expected] of [
    ["arrivalPlatform",{triggerX:9,triggerZ:1,yaw:90,x:4,delay:.6,shake:.4,fromX:1,fromY:-9,
       trigger:"checkpoint",seconds:2,hiddenUntilTriggered:false,ease:"launch",width:7,depth:12,height:2},
      {p:[4,4,0],s:[7,2,12],cue:{by:"checkpoint",zone:[9,4.5,1,7,5,5,90],delay:.6,shake:.4,seconds:2,ease:"launch",from:{move:[1,-9,0]}}}],
    ["temporaryPlatform",{lasts:4,toX:3,back:.6,leaves:"linear",trigger:"blast"},
      {cue:{by:"blast",zone:[0,4.5,6,7,5,5],seconds:.75,ease:"slide",from:{move:[0,-6,0]},to:{move:[3,-6,0]},
        hidden:true,gone:true,lasts:4,back:.6,leaves:"linear"}}],
    ["burstFloor",{delay:1.5,shake:1.2,burst:9},{cue:{by:"runner",zone:[0,5,0,6,1,6],delay:1.5,shake:1.2,burst:9}}],
    ["cameraView",{eyeY:11,targetY:1,blendDistance:3,cameraFov:35,cameraAspect:1.5,cameraTelephoto:true,
        cameraKeepDistance:true,cameraFollowDistance:32,cameraEaseSteps:true,cameraFollowAcross:.6,cameraFollowCourse:true},
      {cameraPosition:[0,11,12],cameraTarget:[0,1,0],radius:3,cameraFov:35,cameraAspect:1.5,cameraTelephoto:true,
       cameraKeepDistance:true,cameraFollowDistance:32,cameraEaseSteps:true,cameraFollowAcross:.6,cameraFollowCourse:true}],
    ["cameraTurn",{yaw:45,width:12,height:10,depth:11},{yaw:45,s:[12,10,11]}],
    ["bolt",{phase:1.5,warn:1.25,trigger:"beat",every:3,reach:40},{bolt:{mark:2.5,phase:1.5,warn:1.25,every:3,reach:40},cue:undefined}],
    ["stone",{axis:"x",range:8,speed:7},{axis:"x",range:8,speed:7}],
    ["torch",{delay:.5,triggerZ:-1,triggerHeight:3,cold:true,visit:"again",trigger:"runner"},
      {cold:true,cue:{by:"runner",zone:[0,5,-1,6,3,4],delay:.5,visit:"again"}}],
    ["routedStone",{triggerWidth:4,delay:.2,hiddenUntilTriggered:false},
      {cue:{by:"runner",zone:[5,5,6,4,5,4],hidden:false,delay:.2}}],
    ["deathFloor",{ridgeGrinding:true,sweptLanding:true,solidSides:true,edgeGrinding:true},
      {ridgeGrinding:true,sweptLanding:true,solidSides:true,edgeGrinding:undefined}],
    ["ladder",{length:8,yaw:45},{len:8,yaw:45}],
    ["ropeladder",{length:6,amplitude:.25,speed:2,phase:.2},{len:6,amp:.25,speed:2,phase:.2}],
    ["rigging",{width:8,swing:0},{w:8,amp:0}],
    ["suspensionBridge",{length:18,width:4,height:1,x:2,y:5,z:1,yaw:180},
      {s:[4,1,18],p:[2,5,1],yaw:180}],
    ["rope",{length:11,sag:1,breakSeconds:2.5},{len:11,amp:1,shake:2.5}],
    ["ropeswing",{swing:.6,length:5,ferryRange:4,travelAxis:"y",ferrySpeed:.8,ferryPhase:1,reverseTravel:true},
      {len:5,amp:.6,range:4,axis:"y",cycle:.8,travelPhase:1,travelSign:-1}],
    ["rail",{travel:4,axis:"z",speed:.9,reverseTravel:true,drive:10,settle:2,wobble:.35,trip:true},
      {amp:4,axis:"z",travelSign:-1,drive:10,settle:2,wobble:.35,trip:true}],
    ["turningRail",{turnSpeed:-24,turnAxis:"z"},{turning:{axis:[0,0,1],speed:-24}}],
    ["rail",{carvedLog:true,axis:"z",floating:true},{dkind:"carvedlog",axis:"z",floating:true}],
    ["slowFloor",{surface:"sticky",pace:1.75,ledgeGrab:false,feetOnly:true},
      {groundSpeedLimit:1.75,tex:"goo",ledgeGrab:false,feetOnly:true}],
    ["sticky",{surface:"ice",iceGrip:.4,slipGravity:.2},{tex:"ice",slip:true,iceGrip:.4,slipGravity:.2,groundSpeedLimit:undefined}],
    ["sticky",{surface:"normal"},{tex:undefined,groundSpeedLimit:undefined}],
    ["raisedStep",{stepDepth:1.5,height:3,yaw:90},{stepDepth:1.5,s:[6,3,5],yaw:90}],
    ["raisedStep",{stepBlock:false},{stepDepth:undefined}],
    ["raisedStep",{fullWallContact:true},{fullWallContact:true,invisible:true}],
    ["slopedWall",{glide:true,containment:true},{glide:true,containment:true}],
    ["sticky",{stepDepth:0},{stepDepth:0}],
    ["crawlRoof",{height:2,crawlUnder:false},{crawlUnder:undefined,s:[8,2,5]}],
    ["water",{waterMotion:"crest",flowX:2,tideRise:3,travel:1,high:4,low:5,wake:24},
      {tide:{id:1,start:"crest",rise:3,current:[2,0],wake:24,travel:1,low:5,high:4}}],
    ["tidalPool",{waterMotion:"still"},{tide:undefined}],
    ["water",{depth:7,width:18,length:24},{swimDepth:7,s:[1.5,1,2]}],
    ["water",{waterUse:"deadly",width:9},{swimDepth:undefined,lethal:true,s:[.75,1,1]}],
    ["deepWater",{waterUse:"swim",waterMotion:"crest",depth:8},{lethal:undefined,swimDepth:8}],
    ["tidalPool",{waterUse:"scenery"},{tide:undefined,swimDepth:undefined,lethal:undefined}],
    ["lava",{width:6,length:18,yaw:90},{s:[.5,1,1.5],yaw:90,burns:true}],
    ["deathFloor",{outOfBounds:true,fixedReturn:true,returnX:7,returnY:3,returnZ:9,returnYaw:90},
      {lethal:undefined,outOfBounds:true,to:[7,3,9],exitYaw:90}],
    ["returnFloor",{lethal:true},{lethal:true,outOfBounds:undefined}],
    ["slopedWall",{startHeight:0,endHeight:6,length:20,thickness:3},{wallHeights:[0,6],rise:6,w:3,pts:[[0,0],[0,-20]]}],
    ["slopedWall",{slopedTop:false,collisionHeight:3,height:4},{wallHeights:undefined,rise:4,collisionHeight:3}],
    ["glass",{width:12,height:4.5,breakable:"sign"},{breakable:"sign",s:[2,1.5,1]}],
    ["breakableSign",{width:6,height:9,breakable:"glass"},{breakable:"glass",s:[1,3,1],opacity:.55}],
    ["wallLoop",{profile:"side",offset:4,width:3,radius:7},{loopSide:true,loopOffset:4,w:3,loopRadius:7,yaw:-90}],
    ["sideLoop",{loopKind:"wall",offset:-6,radius:12},{loopKind:"wall",loopSide:undefined,loopOffset:-6,loopRadius:12}],
    ["zone",{sideOn:true,direction:"W"},{sideOn:true,dir:"W"}],
    ["halfpipe",{leftRadius:3,rightRadius:5,rightDeck:1.5,liftTravel:2.5,pipeLift:true,separateWalls:true,fatalOnFoot:true,sideOn:true},
      {sideOn:true,fatalOnFoot:true,wallRise:[3,5],wallDeck:[0,1.5],axis:"y",amp:2.5,rails:false}],
    ["liftPipe",{sideOn:false},{sideOn:undefined,axis:undefined,amp:undefined,speed:undefined}],
    ["quarterpipe",{arcSteps:48},{arcSteps:48}],
    ["sidePipe",{arcSteps:3},{arcSteps:8}],
    ["quarterpipe",{shape:"half",copingRails:false,radius:8,skateCamera:true},{vkind:"half",rails:false,rise:8,skateCamera:true}],
    ["tumblezone",{yaw:-90,checkpointTrip:true,width:8,height:5},{s:[8,5,6],checkpointTrip:true,yaw:-90}],
    ["boardTrip",{depth:9,checkpointTrip:false},{s:[6,4,9],checkpointTrip:undefined,yaw:undefined}],
    ["checkpoint",{boards:true},{boards:true}],
    ["grindosaurus",{range:5,speed:2,yaw:35,coverage:.7},{range:5,speed:2,yaw:35,coverage:.7}],
    ["enemy",{foe:"carrier",carry:"tnt",range:8,speed:3,yaw:90},{foe:"carrier",carry:"tnt",range:8,speed:3,yaw:90}],
    ["enemy",{foe:"sentry",omni:true,wake:12,fireRange:23.5},{foe:"sentry",omni:true,wake:12,fireRange:23.5}],
    ["colouredgem",{gemColor:"purple"},{gemColour:"purple"}],
    ["coastwall",{w:.65,rise:8},{w:.65,rise:8}],
    ["thorn",{width:5,height:3,depth:4,yaw:60,seed:-6,color:"#cc4444"},{s:[5,3,4],yaw:60,seed:-6,color:"#cc4444"}],
    ["bolt",{mark:2,flash:.8,seconds:1},{bolt:{mark:2,flash:.8,seconds:1}}],
    ["bonusplatform",{x:8,z:-1},{to:[8,4,3]}],
    ["returnportal",{exitX:2,exitY:1,exitZ:-4,x:8,y:3,z:-1,yaw:90},{to:[2,1,-4],p:[8,3,-1],yaw:90}],
    ["returnportal",{airOnly:true},{airOnly:true}],
    ["terrain",{berms:false},{berms:undefined}],
    ["switchPlatform",{width:9,height:2,depth:3,yaw:35,surface:"sticky",pace:1.3,feetOnly:true},{s:[9,2,3],yaw:35,tex:"goo",groundSpeedLimit:1.3,feetOnly:true,outline:true}],
    ["switchPlatform",{outline:false,surface:"ice",iceGrip:.36},{outline:undefined,tex:"ice",slip:true,iceGrip:.36}],
    ["switchPlatform",{solidCollision:false},{solid:false,scenerySolid:false,outline:undefined,solidSides:undefined,sweptLanding:undefined}],
    ["gate",{finishStyle:"doorway",width:10,yaw:45},{w:10,invisible:true,yaw:45}],
    ["gate",{finishStyle:"hiddenPad"},{invisible:true,w:undefined}],
    ["woodpath",{terrainSupports:true,supportBaseY:-6,structure:"beach",width:8},{terrainSupports:true,supportBaseY:-6,structureStyle:"beach",w:8}],
    ["returnFloor",{cameraCutaway:true,fog:false,beachSand:true,castShadow:false,doubleSided:false},
      {cameraCutaway:true,fog:false,beachSand:true,castShadow:false,doubleSided:false}],
    ["woodpath",{scaffold:false,supports:false,rails:false},{scaffold:false,supports:false,rails:false}],
  ]) check("traversal controls work in either order on " + type + " (" + Object.keys(values) + ")", () => {
    for (const keys of [values, Object.fromEntries(Object.entries(values).reverse())]) {
      const editor = traversalEditor(type);
      editor.editSelection(keys);
      const c = editor.data.components[0];
      assert.equal(editor.commits,1);
      assert.ok(normalizeCustomLevelData(editor.data),"changed component must be importable");
      for (const [key,value] of Object.entries(expected)) assert.deepEqual(c[key],value,key);
      if (type === "suspensionBridge") {
        vectorNear(new THREE.Vector3(...c.bridgeSpan[0]),new THREE.Vector3(2,5.5,10),"pin A");
        vectorNear(new THREE.Vector3(...c.bridgeSpan[1]),new THREE.Vector3(2,5.5,-8),"pin B");
      }
    }
  });
  check("the fitted tunnel and temple can omit their floors without suppressing other collision", () => {
    for (const prop of [{dkind:"hollowcavebore",pts:[[0,0],[0,-10]]},{dkind:"roofedtemple"}]) {
      const editor = editorFor(fixture([{t:"decor",p:[0,0,0],...prop}]));
      editor.renderProps = Editor.prototype.renderProps;
      editor.renderProps();
      editor.editSelection({openFloor:true});
      const c=editor.data.components[0];
      assert.equal(c.openFloor,true);
      assert.deepEqual(c.pts,prop.pts);
      assert.ok(normalizeCustomLevelData(editor.data));
      editor.editSelection({openFloor:false});
      assert.equal(editor.data.components[0].openFloor,undefined);
      assert.ok(normalizeCustomLevelData(editor.data));
    }
  });
  check("enemy edits keep corridor defaults, custom patrols and valid range settings", () => {
    const editor = traversalEditor("enemy");
    const c = () => editor.data.components[0];
    const lane = () => [c().range,c().speed];
    assert.deepEqual(lane(),[2,1.8]);
    editor.editSelection({foe:"carrier"});
    assert.deepEqual(lane(),[2.5,1.8]);
    editor.editSelection({range:3.25,speed:1.6});
    editor.editSelection({foe:"grunt"});
    assert.deepEqual(lane(),[3.25,1.6]);
    editor.editSelection({fireRange:37,omni:true,foe:"burst"});
    assert.equal(c().fireRange,32);
    editor.editSelection({fireRange:0});
    assert.equal(c().fireRange,undefined);
    editor.editSelection({fireRange:17});
    editor.editSelection({foe:"runner"});
    assert.equal(c().omni,undefined);
    assert.equal(c().fireRange,undefined);
    const before = structuredClone(c());
    assert.throws(() => editor.editSelection({fireRange:19,speed:3}));
    assert.deepEqual(c(),before);
    assert.ok(normalizeCustomLevelData(editor.data));
  });
  check("switch errors leave the selection, controls and history unchanged", () => {
    for (const [type,patch] of [
      ["returnFloor",{width:11,lethal:true,outOfBounds:true}],["deepWater",{waterUse:"deadly",depth:5}],
      ["raisedStep",{crawlUnder:true}],["raisedStep",{suspended:true}],["raisedStep",{stepBlock:false,stepDepth:1}],
      ["switchCrate",{outline:true}],["nitroSwitch",{outline:true}],["switchPlatform",{solidCollision:false,outline:true}],
      ["gate",{finishStyle:"hiddenPad",width:5}],["woodpath",{structureStyle:"bad"}],
      ["slopedWall",{glide:true,containment:false}],["raisedStep",{invisible:false,fullWallContact:true}],
      ["glass",{breakable:"concrete"}],["slopedWall",{collisionHeight:5}],
      ["sticky",{surface:"ice",pace:2}],["sticky",{surface:"normal",sticky:false}],
      ["ladder",{x:-10,swing:1}],["rope",{length:4,len:6}],["ropeswing",{travelAxis:"q"}],
      ["loop",{loopKind:"diagonal",radius:4}],["sideLoop",{loopKind:"wall",loopSide:true}],
      ["quarterpipe",{sideOn:true,fatalOnFoot:true}],["zone",{dir:"N",sideOn:true}],
      ["rail",{axis:"y",floating:true}],["turningRail",{travel:4}],
    ]) {
      const editor = traversalEditor(type), before = clone(editor.data);
      assert.throws(() => editor.editSelection(patch),undefined,type+" "+Object.keys(patch));
      assert.deepEqual(editor.data,before);
      assert.equal(editor.commits,0);
    }
  });
  check("return arrows use the gameplay heading at both the portal and the safe floor", () => {
    for (const type of ["returnportal","returnFloor"]) {
      const c = { ...elementPresets[type].make([0,0,0]), to:[4,2,-1], exitYaw:90 };
      const guide = platformGuide(c);
      const pos = guide.geometry.attributes.position;
      const direction = new THREE.Vector3().fromBufferAttribute(pos,3)
        .sub(new THREE.Vector3().fromBufferAttribute(pos,2)).normalize();
      vectorNear(direction,new THREE.Vector3(1,0,0),type + " exit");
      guide.geometry.dispose();
      guide.material.dispose();
    }
  });
  check("a boarding threshold turns its direction without swapping its width", () => {
    const editor = traversalEditor("boardTrip");
    editor.editSelection({width:11,yaw:30});
    const c = editor.data.components[0];
    editor.rotateSelection(90);
    assert.equal(c.yaw,120);
    assert.equal(c.s[0],11);
    assert.ok(!editor.selectionFields().has("depth"));
    assert.equal(editor.handleDefsFor(c).filter(h=>h.apply).length,4);
  });
  check("sloped wall endpoints rotate and scale with their cap", () => {
    const editor=traversalEditor("slopedWall");
    editor.editSelection({yaw:90,length:8,startHeight:1,endHeight:3});
    const c=editor.data.components[0];
    vectorNear(new THREE.Vector3(c.pts[1][0],0,c.pts[1][1]),new THREE.Vector3(-8,0,0),"sloped end");
    assert.deepEqual(c.wallHeights,[1,3]);
    editor.applyScaleNoCommit(1,2,1,new THREE.Vector3(...c.p));
    assert.deepEqual(c.wallHeights,[2,6]);
    editor.rotateSelection(90);
    assert.deepEqual(c.wallHeights,[2,6]);
    assert.ok(normalizeCustomLevelData(editor.data));
  });
  check("loop conversions keep the visible track and release every automatic ride field", () => {
    for (const type of ["loop","sideLoop","wallLoop"]) for (const outline of [true,false]) {
      const editor = traversalEditor(type), before = clone(editor.data.components[0]);
      editor.editSelection(outline ? {outline:true} : {solidCollision:false});
      const c = editor.data.components[0];
      for (const k of ["loopRadius","loopKind","loopOffset","loopSide"]) assert.equal(c[k],undefined,type+' '+k);
      for (const k of ["p","vertices","indices","yaw"]) assert.deepEqual(c[k],before[k],type+' '+k);
      assert.equal(!!c.outline,outline);
      assert.equal(c.solid,outline);
      assert.ok(normalizeCustomLevelData(editor.data));
    }
  });
  check("a switch deck can become scenery and regain its contact in one edit", () => {
    const editor = traversalEditor("switchPlatform");
    editor.editSelection({outline:false,solidCollision:false});
    const off = clone(editor.data);
    assert.equal(off.components[0].solid,false);
    assert.throws(()=>editor.editSelection({surface:"sticky",solidCollision:false}));
    assert.deepEqual(editor.data,off);
    editor.editSelection({surface:"ice",outline:true,iceGrip:.23,solidSides:true,solidCollision:true});
    const deck = editor.data.components[0];
    assert.ok(deck.solid && deck.scenerySolid && deck.outline && deck.slip && deck.solidSides);
    assert.equal(deck.iceGrip,.23);
    assert.ok(normalizeCustomLevelData(editor.data));
  });
  check("turned switch and cue decks resize each face independently and doorway edges keep the pad centred", () => {
    for (const type of ["switchPlatform","withdrawWall","arrivalPlatform","temporaryPlatform","burstFloor"]) {
      const editor = traversalEditor(type), c = editor.data.components[0];
      c.yaw = 33;
      const handles = editor.handleDefsFor(c).filter(h => h.apply);
      assert.equal(handles.length,6,type);
      for (const h of handles) {
        const before = clone(c), copy = clone(c);
        h.apply(c,copy,1);
        const moved = editor.handleDefsFor(copy);
        const near = moved.find(m=>m.dir.dot(h.dir)>.99);
        const far = moved.find(m=>m.dir.dot(h.dir)<-.99);
        vectorNear(near.pos,h.pos.clone().add(h.dir),type+" moved face");
        vectorNear(far.pos,handles.find(m=>m.dir.dot(h.dir)<-.99).pos,type+" opposite face");
        if (c.cue) vectorNear(new THREE.Vector3().fromArray(copy.cue.zone),
          new THREE.Vector3().fromArray(c.cue.zone).addScaledVector(h.dir,.5),type+" trigger offset");
        assert.deepEqual(c,before);
        assert.ok(normalizeCustomLevelData(fixture([copy])));
      }
    }
    const editor = traversalEditor("gate");
    editor.editSelection({finishStyle:"doorway",width:6,yaw:45});
    const c = editor.data.components[0], handles = editor.handleDefsFor(c);
    assert.equal(handles.length,2);
    for (const handle of handles) {
      const copy = clone(c);
      handle.apply(c,copy,1);
      assert.equal(copy.w,8);
      assert.deepEqual(copy.p,c.p);
    }
  });
  check("native traversal guides and resize handles use metres and preserve shape", () => {
    for (const type of ["ladder","rigging","ferryRope","pendulum","movingRail","rope","suspensionBridge","loop","sideLoop","wallLoop","sideZone","liftPipe","boardTrip"]) {
      const editor=traversalEditor(type), c=editor.data.components[0];
      const guide=platformGuide(c);
      assert.ok(guide && guide.geometry.attributes.position.array.every(Number.isFinite),type);
      guide.geometry.dispose();
      guide.material.dispose();
      for (const handle of editor.handleDefsFor(c)) {
        if (!handle.apply) continue;
        const copy=clone(c);
        handle.apply(c,copy,1);
        assert.ok(normalizeCustomLevelData(fixture([copy])),type);
        assert.equal(elementType(copy),type);
        if (c.loopRadius !== undefined) {
          assert.notDeepEqual(copy.vertices,c.vertices);
          assert.equal(copy.loopKind,c.loopKind);
          if (handle.motion) assert.equal(copy.loopOffset,c.loopOffset+1);
        }
      }
    }
    const pool = traversalEditor("water"), surface = pool.data.components[0], copy = clone(surface);
    pool.handleDefsFor(surface).find(h=>h.dir.x===1).apply(surface,copy,6);
    assert.equal(copy.p[0],surface.p[0]+3);
    assert.equal(copy.s[0],1.5);
  });
  check("invalid platform controls reject the whole edit before any write", () => {
    const data = fixture([{t:"mover",p:[0,1,0],axis:"x",s:[3,.5,5]}]);
    const editor = editorFor(data);
    editor.renderProps = Editor.prototype.renderProps;
    editor.renderProps();
    for (const values of [
      {x:8,axis:"diagonal"}, {speed:2,axis:"y",orbit:"true"}, {axis:"z",orbit:true,radiusZ:12},
      {axis:"y",orbit:true,radiusX:"=bad"}, {axis:"y",pickupLift:true,spin:20},
      {pickupLift:true}, {orbit:true,pickupLift:true}, {axis:"x",travelAxis:"z"},
      {lit:true,speed:false}, {walkableTop:true}, {axis:"y",constructor:"foo"},
    ]) {
      assert.throws(() => editor.editSelection(values));
      assert.deepEqual(editor.data,data);
      assert.equal(editor.commits,0);
    }
    editor.editSelection({travel:3});
    assert.equal(editor.data.components[0].amp,3,"old numeric setters still address the original piece");
  });
  check("movers sync or stagger their travel without changing routes or spin", () => {
    const data = fixture([
      { t: "mover", p: [0, 1, 0], axis: "x", amp: 3, speed: 1.2, phase: 5, spin: 10 },
      { t: "mover", p: [0, 1, 5], axis: "y", amp: 2, travelSign: -1, speed: .4 },
      { t: "mover", p: [0, 1, 10], axis: "y", amp: 0, orbit: [4, 6], speed: -.8, pathYaw: 32 },
    ]);
    for (const stagger of [false, true]) {
      const editor = editorFor(data, 3);
      editor.renderProps = Editor.prototype.renderProps;
      editor.renderProps();
      assert.deepEqual(editor.data, data);
      allElements(editor.propsEl).find(node => node.textContent === (stagger ? "Space phases" : "Sync travel")).dispatch("click");
      assert.equal(editor.commits, 1);
      assert.ok(normalizeCustomLevelData(editor.data));
      for (const [i, c] of editor.data.components.slice(0,3).entries()) {
        const expected = (5 + (stagger ? i * Math.PI * 2 / 3 : 0)) % (2*Math.PI);
        assert.ok(Math.abs(expected - c.phase) < 1e-7);
        assert.deepEqual(c, {...data.components[i], speed: 1.2, phase: c.phase});
      }
    }
  });
  check("clock actions reject incompatible routes and never truncate a long selection", () => {
    const mover = {t:"mover",p:[0,1,0],axis:"x",amp:3};
    const pad = {t:"phasepad",p:[0,1,5],cycle:4};
    for (const [pieces,mode] of [
      [[mover],"syncTravel"], [[mover,pad],"syncTravel"], [[pad,pad],"spacePhases"],
      [[{...mover,orbit:[3,3],speed:-.5},mover],"syncTravel"],
      [[mover,{...mover,amp:0,spin:25}],"spacePhases"], [[mover,{...mover,lk:true}],"syncTravel"],
      [[mover,{...mover,cue:{}}],"syncTravel"], [Array(9).fill(pad),"takeTurns"],
      [[pad,pad],"unknown"],
    ]) {
      const data = fixture(pieces), editor = editorFor(data,pieces.length);
      assert.throws(() => editor.editPlatforms("sequence",mode));
      assert.deepEqual(editor.data,data);
      assert.equal(editor.commits,0);
    }
  });
  check("a timed selection can share or alternate a clock in one edit", () => {
    const data = fixture([
      { t: "phasepad", p: [0, 1, 0], cycle: 5, beats: 4, beat: 2, phase: .25, amp: .65 },
      { t: "slotstep", p: [0, 1, 5], cycle: 8, slide: 3 },
      { t: "phasepad", p: [0, 1, 10] },
    ]);
    for (const together of [false, true]) {
      const editor = editorFor(data, 3);
      editor.renderProps = Editor.prototype.renderProps;
      editor.renderProps();
      assert.deepEqual(editor.data, data);
      allElements(editor.propsEl).find(node => node.textContent === (together ? "In sync" : "Take turns")).dispatch("click");
      assert.equal(editor.commits, 1);
      assert.ok(normalizeCustomLevelData(editor.data));
      for (const [i, c] of editor.data.components.slice(0, 3).entries()) {
        assert.equal(c.cycle, 5);
        assert.equal(c.phase, .25);
        assert.equal(c.beats, together ? 4 : 3);
        assert.equal(c.beat, together ? 2 : i);
        assert.equal(c.amp, undefined);
        assert.equal(c.slide, undefined);
      }
    }
  });
  check("sparse rock mover/phase inspectors expose actual dimensions and yaw without changing box defaults", () => {
    for (const t of ["platform", "mover", "phasepad"]) {
      const data = fixture([{ t, dkind: "nightsteppingrock", p: [0, 8, 0] }]), editor = editorFor(data);
      editor.renderProps = Editor.prototype.renderProps;
      const before = JSON.stringify(editor.data); editor.renderProps(); assert.equal(JSON.stringify(editor.data), before);
      assert.deepEqual(editor.defaultSizeFor(editor.data.components[0]), [5, 4, 5]);
      const fields = allElements(editor.propsEl);
      const width = fields.find(node => node.children[0]?.textContent === "width").children[1];
      const yaw = fields.find(node => node.children[0]?.textContent === "yaw °").children[1];
      assert.equal(Number(width.value), 5); assert.equal(Number(yaw.value), 0);
      width.value = "7"; width.dispatch("change"); assert.deepEqual(editor.data.components[0].s, [7, 4, 5]);
      yaw.value = "37"; yaw.dispatch("change"); assert.equal(editor.data.components[0].yaw, 37);
    }
    for (const t of ["mover", "phasepad"]) {
      const editor = editorFor(fixture([{ t, p: [0, 0, 0], s: [6, 2, 3] }]));
      editor.rotateSelection(90); assert.deepEqual(editor.data.components[0].s, [3, 2, 6]);
      assert.equal(editor.data.components[0].yaw, undefined, "ordinary box gained unsupported yaw");
    }
  });
} finally { await server.close(); }
console.log(`${checks - failures}/${checks} editor motion transform regressions passed`);
if (failures) process.exitCode = 1;
